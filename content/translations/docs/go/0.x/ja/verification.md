<!-- # Email Verification -->
# Email Verification

- [Introduction](#introduction)
- [Setting up verification](#setting-up-verification)
- [Sending verification links](#sending-verification-links)
- [Verifying the email](#verifying-the-email)
- [Requiring a verified email](#requiring-a-verified-email)
- [Changing a user's email](#changing-the-email)
- [Customizing the verification email](#customizing-the-verification-email)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Many web applications require users to confirm their email address before they use sensitive features or receive transactional mail. For example, a store might let a new user browse right away, but wait until they've verified their address before they may pay. Laravel can email the user a signed verification link, check the link when they open it, and keep unverified users out of the routes you choose, while your application stays in charge of the routes and the pages. -->
多くのWebアプリケーションでは、機密性の高い機能の利用やトランザクションメールの受信前に、ユーザーにメールアドレスの確認を求めます。たとえばストアでは、新規ユーザーがすぐに商品を閲覧できても、支払いはアドレスの確認後にのみ許可できます。Laravelは署名付き確認リンクをメールで送り、ユーザーが開いた際にリンクを検査し、選択したルートへの未確認ユーザーのアクセスを制限できます。ルートとページの管理はアプリケーションが引き続き行います。

<!-- Before you start, set up [authentication](authentication.md), so users can log in. -->
始める前に、ユーザーがログインできるように [authentication](authentication.md) を設定してください。

<a name="setting-up-verification"></a>
<!-- ## Setting up verification -->
## Setting up verification

<!-- To enable email verification, implement `auth.MustVerifyEmail` on your `User` model on top of [`auth.Authenticatable`](authentication.md#your-user-type). `HasVerifiedEmail` reports whether the user has verified their address, and `EmailForVerification` returns the address to verify. -->
メール認証を有効にするには、`User`モデルで[`auth.Authenticatable`](authentication.md#your-user-type)に加えて`auth.MustVerifyEmail`を実装します。`HasVerifiedEmail`はユーザーがメールアドレスを認証済みかどうかを示し、`EmailForVerification`は認証するアドレスを返します。

<!-- New applications already include the `Email` and `EmailVerifiedAt` fields on `User` in `models/user.go` and create the nullable `email_verified_at` column in the `users` migration. If your application doesn't have these methods, add both to `models/user.go`: -->
新しいアプリケーションでは、`models/user.go`の`User`に`Email`フィールドと`EmailVerifiedAt`フィールドがすでに含まれており、`users`マイグレーションでnull許容の`email_verified_at`カラムが作成されます。アプリケーションにこれらのメソッドがない場合は、両方を`models/user.go`に追加してください。

```go
package models

import "time"

type User struct {
	ID              int64      `json:"id"`
	Email           string     `json:"email"`
	EmailVerifiedAt *time.Time `json:"email_verified_at"`
	// ...
}

func (u User) HasVerifiedEmail() bool {
	return u.EmailVerifiedAt != nil
}

func (u User) EmailForVerification() string {
	return u.Email
}
```

<!-- Laravel sends verification links with the [mail](mail.md) system, to the address that your `User` model's `MailAddress` method returns. Add this method to your `User` model in `models/user.go`, as the mail guide's section on [recipients](mail.md#recipients) describes: -->
Laravelは[mail](mail.md)システムを使用して、`User`モデルの`MailAddress`メソッドが返すアドレスに認証リンクを送信します。メールガイドの[recipients](mail.md#recipients)のセクションで説明しているように、`models/user.go`の`User`モデルにこのメソッドを追加してください。

```go
func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.Name, Email: u.Email}
}
```

<!-- Email verification needs three routes behind `Authenticate`, in your `routes/web.go`: a notice page that asks the user to check their inbox, a route that sends a new verification email, and the route that handles the link the user clicks. Throttle the resend and verify routes, so one user can't flood their inbox and no one can guess links. Give each throttle a [bucket](rate-limiting.md#throttling-routes) of its own, so a user who has asked for six new links may still open the latest one: -->
メール確認には、`routes/web.go` で `Authenticate` によって保護された3つのルートが必要です。受信箱の確認を促す案内ページ、新しい確認メールを送るルート、ユーザーがクリックしたリンクを処理するルートです。1人のユーザーが受信箱をメールであふれさせたり、誰かがリンクを推測したりできないよう、再送信と確認のルートをレート制限してください。新しいリンクを6回要求したユーザーも最新のリンクを開けるように、各制限に専用の [bucket](rate-limiting.md#throttling-routes) を割り当ててください。

```go
import (
	"go.laravel.com/auth"
	"go.laravel.com/middleware"
	"go.laravel.com/routing"

	"app/handlers/verification"
)

route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/email/verify", verification.Notice).Name("verification.notice")

	route.Post("/email/verification-notification", verification.Resend).
		Middleware(middleware.ThrottlePerMinute(6).WithBucket("verification-resend"))

	route.Get("/email/verify/{id}/{hash}", verification.Verify).Name("verification.verify").
		Middleware(middleware.ThrottlePerMinute(6).WithBucket("verification-verify"))
})
```

<!-- Laravel finds the notice page and the verification route by their [names](authentication.md#naming-pages), so name them `verification.notice` and `verification.verify`. Each verification link carries the user's ID and a hash of their email address in the `{id}` and `{hash}` parameters, so the `verification.verify` route needs both. If it lacks either one, the application refuses to start and reports the missing parameter. -->
Laravelは [names](authentication.md#naming-pages) で案内ページと確認ルートを見つけるため、それぞれ `verification.notice` と `verification.verify` という名前を付けてください。各確認リンクは `{id}` と `{hash}` パラメータにユーザーIDとメールアドレスのハッシュを含むため、`verification.verify` ルートには両方が必要です。いずれかがない場合、アプリケーションは起動を拒否し、不足しているパラメータを報告します。

<a name="sending-verification-links"></a>
<!-- ## Sending verification links -->
## Sending verification links

<!-- Send the first link as soon as a user signs up, by passing the new user to `auth.SendVerificationLink`. This sign-up handler creates the user, logs them in, and sends the link: -->
ユーザーが登録したら、新しいユーザーを `auth.SendVerificationLink` に渡し、最初のリンクをすぐに送ってください。この登録ハンドラはユーザーを作成してログインさせ、リンクを送信します。

```go
package registrations

import (
	"go.laravel.com/auth"
	"go.laravel.com/hash"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type SignUp struct {
	Name     string `json:"name"`
	Email    string `json:"email" transform:"lowercase"`
	Password string `json:"password"`
}

func (f *SignUp) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Email, rule.Required, rule.Email, model.Unique[models.User]()),
		rule.Field(&f.Password, rule.Required, rule.Min(8), hash.Password, rule.Confirmed),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[SignUp]()
	if err != nil {
		return web.Fail(err)
	}

	hashed, err := hash.Make(r, form.Password)
	if err != nil {
		return web.Fail(err)
	}

	user := models.User{Name: form.Name, Email: form.Email, Password: hashed}
	if err := model.Create(r, &user); err != nil {
		return web.Fail(err)
	}

	if err := auth.Login(r, &user, false); err != nil {
		return web.Fail(err)
	}

	if err := auth.SendVerificationLink(r, &user); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("dashboard")
}
```

<!-- `SendVerificationLink` [queues](mail.md#queueing-mail) an `auth.VerificationEmail` with a signed link that works for 60 minutes, so the request doesn't wait for your mail provider, and a worker sends it. It does nothing if the user's email is already verified. -->
`SendVerificationLink` は、60分間有効な署名付きリンクを含む `auth.VerificationEmail` を [queues](mail.md#queueing-mail) に入れます。そのためリクエストはメールプロバイダを待たず、ワーカーが送信します。ユーザーのメールが確認済みなら何もしません。

<!-- Emails get lost and links expire, so the notice page has a form that asks for a new link, which posts to the `Resend` handler. Both handlers send a user who has already verified their email, such as in another tab, on to the page they wanted: -->
メールが届かなかったりリンクの有効期限が切れたりすることがあるため、通知ページには新しいリンクを要求するフォームがあり、`Resend`ハンドラにPOSTします。どちらのハンドラも、別のタブなどですでにメールアドレスを認証済みのユーザーを、アクセスしようとしていたページに進めます。

```go
package verification

import (
	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"app/models"
)

func Notice(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if user.HasVerifiedEmail() {
		return auth.RedirectIntended("/dashboard")
	}

	return inertia.Render("auth/VerifyEmail", inertia.Props{"email": user.Email})
}

func Resend(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if user.HasVerifiedEmail() {
		return auth.RedirectIntended("/dashboard")
	}

	if err := auth.SendVerificationLink(r, user); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "We've sent you a new verification link.")

	return web.Back()
}
```

<!-- Inertia pages receive flashed messages in their `flash` field, so `Resend` flashes its status with [`inertia.Flash`](inertia.md#flash-data) before it redirects. -->
Inertiaページは`flash`フィールドでフラッシュメッセージを受け取るため、`Resend`はリダイレクトする前に[`inertia.Flash`](inertia.md#flash-data)でステータスをフラッシュします。

<a name="verifying-the-email"></a>
<!-- ## Verifying the email -->
## Verifying the email

<!-- When the user opens the link, it runs the handler of your `verification.verify` route. Call `auth.VerifyEmail` there: -->
ユーザーがリンクを開くと、`verification.verify` ルートのハンドラが実行されます。そこで `auth.VerifyEmail` を呼び出してください。

```go
func Verify(r *web.Request) *web.Response {
	if _, err := auth.VerifyEmail[models.User](r); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Your email is verified.")

	return auth.RedirectIntended("/dashboard")
}
```

<!-- `VerifyEmail` checks that the link hasn't been changed or expired, and that Laravel sent it to the logged-in user at their current address. Then it sets the user's `email_verified_at` to now, and returns the user. A user who opens the same link twice gets the same result. -->
`VerifyEmail` は、リンクが変更も期限切れもしておらず、Laravelがログイン中のユーザーの現在のアドレスに送ったリンクであることを確認します。その後、ユーザーの `email_verified_at` を現在時刻に設定し、ユーザーを返します。同じリンクを2回開いても、ユーザーは同じ結果を得ます。

<!-- `VerifyEmail` turns invalid requests away in three cases: -->
`VerifyEmail` は、次の3つの場合に無効なリクエストを拒否します。

<!--
- A guest goes to the login page first, and [`RedirectIntended`](authentication.md#attempting-a-login) brings them back to the link once they log in.
- A link that has expired or that someone changed gets a `403` that wraps [`urls.ErrExpired` or `urls.ErrInvalidSignature`](urls.md#responding-to-invalid-signed-routes).
- A link that Laravel sent to another user, or to an address the user no longer has, gets `auth.ErrInvalidVerificationLink`, a `403` that says "This verification link is invalid."
-->
- ゲストはまずログインページへ移動し、ログインすると [`RedirectIntended`](authentication.md#attempting-a-login) がリンクへ戻します。
- 期限切れ、または誰かが変更したリンクには、[`urls.ErrExpired` or `urls.ErrInvalidSignature`](urls.md#responding-to-invalid-signed-routes) をラップした `403` が返されます。
- Laravelが別のユーザー、またはユーザーが現在使っていないアドレスに送ったリンクには、"This verification link is invalid." というメッセージの `403` である `auth.ErrInvalidVerificationLink` が返されます。

<!-- Rather than show a `403` error page for an expired or invalid link, you may check the error with `errors.Is` right inside the handler, and send the user back to the notice page with a status message: -->
期限切れや無効なリンクで `403` エラーページを表示する代わりに、ハンドラ内で `errors.Is` によりエラーを確認し、ステータスメッセージとともにユーザーを案内ページへ戻せます。

```go
import (
	"errors"

	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/urls"
	"go.laravel.com/web"

	"app/models"
)

func Verify(r *web.Request) *web.Response {
	_, err := auth.VerifyEmail[models.User](r)
	switch {
	case errors.Is(err, urls.ErrExpired), errors.Is(err, urls.ErrInvalidSignature),
		errors.Is(err, auth.ErrInvalidVerificationLink):
		inertia.Flash(
			r,
			"status",
			"That verification link has expired or is invalid. Please request a new one.",
		)

		return web.RedirectRoute("verification.notice")
	case err != nil:
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Your email is verified.")

	return auth.RedirectIntended("/dashboard")
}
```

<!-- You may also handle these errors for every route by [rendering errors yourself](errors.md#rendering-errors). -->
[rendering errors yourself](errors.md#rendering-errors) のようにエラーを自分でレンダリングすることで、すべてのルートでこれらのエラーを処理することもできます。

<a name="requiring-a-verified-email"></a>
<!-- ## Requiring a verified email -->
## Requiring a verified email

<!-- Some pages, such as billing, should wait until the user has verified their email. The `auth.RequireVerifiedEmail` middleware lets only those users through. Put it after `Authenticate`, since it needs a logged-in user: -->
請求などの一部のページは、ユーザーがメールを確認してから利用できるようにするべきです。`auth.RequireVerifiedEmail` ミドルウェアは、確認済みのユーザーだけを通します。ログイン済みのユーザーが必要なため、`Authenticate` の後に配置してください。

```go
route.Middleware(auth.Authenticate{}, auth.RequireVerifiedEmail{}).Group(func(route *routing.Router) {
	route.Get("/billing", billing.Show)
})
```

<!-- `RequireVerifiedEmail` redirects an unverified user to your `verification.notice` page. Once they open the link, `RedirectIntended` in your `Verify` handler sends them back to the page they originally requested. A request that expects JSON gets a `403` instead. -->
`RequireVerifiedEmail`は未認証のユーザーを`verification.notice`ページにリダイレクトします。ユーザーがリンクを開くと、`Verify`ハンドラ内の`RedirectIntended`が、最初にリクエストしたページにユーザーを戻します。JSONを期待するリクエストには、代わりに`403`が返されます。

<!-- To check whether a user has verified their email in your own code, call `HasVerifiedEmail`: -->
独自のコードでユーザーがメールアドレスを認証済みかどうかを確認するには、`HasVerifiedEmail`を呼び出します。

```go
if !user.HasVerifiedEmail() {
	// ...
}
```

<a name="changing-the-email"></a>
<!-- ## Changing a user's email -->
## Changing a user's email

<!-- Whenever a user changes their email address, clear `email_verified_at` in the same update, and send a new verification link to the new address: -->
ユーザーがメールアドレスを変更するたびに、同じ更新で `email_verified_at` をクリアし、新しいアドレスに新しい確認リンクを送ってください。

```go
package profile

import (
	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type UpdateEmail struct {
	Email string `json:"email" transform:"lowercase"`
}

func (f *UpdateEmail) Rules(r *web.Request) (validation.Rules, error) {
	return validation.For(f,
		rule.Field(&f.Email,
			rule.Required,
			rule.Email,
			model.Unique[models.User]().Ignore(r.User[models.User]()),
		),
	), nil
}

func UpdateEmailAddress(r *web.Request) *web.Response {
	form, err := r.Validate[UpdateEmail]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{
		"email":             form.Email,
		"email_verified_at": nil,
	}); err != nil {
		return web.Fail(err)
	}

	if err := auth.SendVerificationLink(r, user); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- `model.Update` also sets the user's `Email` and `EmailVerifiedAt` fields, so `SendVerificationLink` sees an unverified user and sends the link to the new address. Any link sent to the previous address stops working immediately, because each link is hashed against the user's current email address. -->
`model.Update` はユーザーの `Email` と `EmailVerifiedAt` フィールドも設定するため、`SendVerificationLink` はユーザーを未確認と判断し、新しいアドレスにリンクを送ります。各リンクはユーザーの現在のメールアドレスに基づいてハッシュ化されるため、以前のアドレスに送ったリンクはすぐに使えなくなります。

<a name="customizing-the-verification-email"></a>
<!-- ## Customizing the verification email -->
## Customizing the verification email

<!-- By default, Laravel sends verification links with the `auth.VerificationEmail` mailable, which uses the subject "Verify your email address" and renders with Laravel's [mail components](mail.md#mail-components). -->
Laravelはデフォルトで `auth.VerificationEmail` メイラブルを使って確認リンクを送ります。件名は "Verify your email address" で、Laravelの [mail components](mail.md#mail-components) によってレンダリングされます。

<!-- To change the email's wording without writing a mailable of your own, such as a line about what verifying unlocks, copy Laravel's `auth::verify-email` view into your application with `vendor:publish`: -->
確認後に使える機能を説明する一文など、独自のメイラブルを作らずにメールの文面を変更するには、`vendor:publish` でLaravelの `auth::verify-email` ビューをアプリケーションにコピーしてください。

```shell
laravel vendor:publish auth verify-email
```

<!-- The command writes `resources/views/vendor/auth/verify-email.html`. Edit that file to fit your brand, and Laravel renders your copy whenever it sends a verification email. The view receives the signed link as `.URL` and how many minutes the link works as `.Minutes`: -->
このコマンドは `resources/views/vendor/auth/verify-email.html` を作成します。ブランドに合わせて編集すると、Laravelは確認メールを送るたびにそのコピーをレンダリングします。ビューは署名付きリンクを `.URL`、リンクの有効期間を分単位で `.Minutes` として受け取ります。

```html
{{template "mail::layout" .}}

{{define "content"}}
<h1>Welcome to {{config.App.Name}}!</h1>
<p>Confirm your email address to start your free trial.</p>
{{template "mail::button" (dict "Label" "Confirm my email" "URL" .URL)}}
<p>This link expires in {{.Minutes}} minutes.</p>
{{end}}
```

<!-- To send a [mailable](mail.md#writing-mailables) of your own, such as one with another subject, call `auth.SendVerificationLinkWith` wherever you would call `SendVerificationLink`. It takes a function that receives the user and their signed link. This `VerifyYourEmail` mailable greets the user by name, and renders `resources/views/mails/verify-your-email.html`: -->
件名が異なるものなど、独自の[mailable](mail.md#writing-mailables)を送信するには、`SendVerificationLink`を呼び出す箇所で`auth.SendVerificationLinkWith`を呼び出します。このメソッドは、ユーザーとその署名付きリンクを受け取る関数を引数に取ります。この`VerifyYourEmail` Mailableはユーザーの名前を使って挨拶し、`resources/views/mails/verify-your-email.html`をレンダリングします。

```go
import (
	"context"

	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/mail"
	"go.laravel.com/web"

	"app/models"
)

type VerifyYourEmail struct {
	Name string
	URL  string
}

func (m VerifyYourEmail) Build(ctx context.Context) mail.Message {
	return mail.Message{
		Subject: "Confirm your email address",
		View:    "mails.verify-your-email",
		Data:    m,
	}
}

func Resend(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if user.HasVerifiedEmail() {
		return auth.RedirectIntended("/dashboard")
	}

	err := auth.SendVerificationLinkWith(
		r,
		user,
		func(ctx context.Context, user *models.User, link string) error {
			return mail.To(user).Queue(ctx, VerifyYourEmail{Name: user.Name, URL: link})
		},
	)
	if err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "We've sent you a new verification link.")

	return web.Back()
}
```

<!-- Like `SendVerificationLink`, `SendVerificationLinkWith` calls your function only for a user who hasn't verified their email yet. To put the link in another email regardless, such as a welcome email, call `auth.VerificationLink(r, user)`, which returns the link. -->
`SendVerificationLink`と同様に、`SendVerificationLinkWith`はメールアドレスをまだ確認していないユーザーに対してのみ関数を呼び出します。確認状況にかかわらず、ウェルカムメールなど別のメールにリンクを含めるには、リンクを返す`auth.VerificationLink(r, user)`を呼び出してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test email verification, give your application a [mail fake](mail.md#testing), read the signed `URL` from the queued `auth.VerificationEmail`, and visit it as the user: -->
メール確認をテストするには、アプリケーションに [mail fake](mail.md#testing) を設定し、キューに入った `auth.VerificationEmail` から署名付きの `URL` を読み取り、そのユーザーとしてアクセスしてください。

```go
package feature_test

import (
	"net/url"
	"testing"

	"go.laravel.com/auth"
	"go.laravel.com/mailtest"

	"app/database/factories"
	"app/tests"
)

func TestUsersCanVerifyTheirEmail(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	user := client.Create(factories.User.State(factories.Unverified))

	client.ActingAs(&user).Post("/email/verification-notification", nil)

	sent := emails.Queued[auth.VerificationEmail]()
	if len(sent) != 1 {
		t.Fatalf("queued %d verification emails, want one", len(sent))
	}
	link, _ := url.Parse(sent[0].Mailable.URL)

	client.ActingAs(&user).Get(link.RequestURI()).AssertRedirect("/dashboard")
}
```

<!-- The `User` [factory](factories.md) in new applications creates users who have verified their email, so use `client.Create(factories.User)` for a verified user, and the `factories.Unverified` state when you test an unverified account. -->
新しいアプリケーションの `User` [factory](factories.md) はメール確認済みのユーザーを作成します。確認済みユーザーには `client.Create(factories.User)` を使い、未確認アカウントをテストする場合は `factories.Unverified` 状態を使ってください。
