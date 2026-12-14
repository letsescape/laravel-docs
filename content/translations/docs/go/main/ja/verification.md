<!-- # Email verification -->
# Email verification

<!--
- [Introduction](#introduction)
- [Setting up verification](#setting-up-verification)
- [Sending verification links](#sending-verification-links)
    - [Changing Laravel's email](#changing-laravels-email)
    - [Sending your own email](#sending-your-own-email)
- [Verifying the email](#verifying-the-email)
- [Requiring a verified email](#requiring-a-verified-email)
- [Changing a user's email](#changing-the-email)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Setting up verification](#setting-up-verification)
- [Sending verification links](#sending-verification-links)
    - [Changing Laravel's email](#changing-laravels-email)
    - [Sending your own email](#sending-your-own-email)
- [Verifying the email](#verifying-the-email)
- [Requiring a verified email](#requiring-a-verified-email)
- [Changing a user's email](#changing-the-email)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Many applications ask new users to prove that their email address is theirs before they use the whole site. For example, a store might let a new user browse right away, but wait until they've verified their address before they may pay. Laravel emails users a signed verification link, checks the link when they open it, and keeps unverified users out of the routes you choose. Your application provides the routes and the pages. -->
多くのアプリケーションでは、新規ユーザーがサイト全体を利用する前に、メールアドレスが本人のものであることの確認を求めます。たとえば、ストアでは新規ユーザーがすぐに商品を閲覧できても、支払いができるようになるにはアドレスの確認が必要な場合があります。Laravelは署名付きの確認リンクをユーザーにメールで送信し、ユーザーがリンクを開くとそのリンクを検証して、指定したルートに未確認のユーザーがアクセスできないようにします。ルートとページはアプリケーション側で用意します。

<!-- Before you start, set up [authentication](authentication.md), so users can log in. -->
始める前に、ユーザーがログインできるように [authentication](authentication.md) を設定してください。

<a name="setting-up-verification"></a>
<!-- ## Setting up verification -->
## Setting up verification

<!-- Laravel reads the user's `Email` and `EmailVerifiedAt` fields, and sets the `email_verified_at` column when a user verifies. New applications already have both fields on `User`, and their `users` migration creates the nullable `email_verified_at` column. If you [wrote your own users](authentication.md#choosing-who-can-log-in) by embedding `auth.ModelUsers`, your users store verifications already. -->
Laravelはユーザーの`Email`フィールドと`EmailVerifiedAt`フィールドを読み取り、ユーザーが確認を完了すると`email_verified_at`カラムを設定します。新規アプリケーションでは、`User`に両方のフィールドがすでにあり、`users`マイグレーションによってNULLを許容する`email_verified_at`カラムが作成されます。`auth.ModelUsers`を埋め込んで[wrote your own users](authentication.md#choosing-who-can-log-in)場合、ユーザーには確認情報がすでに保存されるようになっています。

<!-- Verification needs three routes, in your `routes/web.go`. Name the notice page `verification.notice` and the link's handler `verification.verify`, since Laravel sends users to them, and put them behind `Authenticate`, since only a logged-in user can verify: -->
確認には、`routes/web.go`内に3つのルートが必要です。Laravelがユーザーを誘導するため、案内ページには`verification.notice`、リンクのハンドラーには`verification.verify`という名前を付けてください。また、ログイン済みのユーザーだけが確認を行えるように、これらに`Authenticate`を適用してください。

```go
import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/middleware"
	"github.com/laravel/go-framework/rate"
	"github.com/laravel/go-framework/routing"

	"app/handlers/verification"
)

route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/email/verify", verification.Notice).Name("verification.notice")

	route.Get("/email/verify/{id}/{hash}", verification.Verify).Name("verification.verify").
		Middleware(middleware.Throttle{Limit: rate.PerMinute(6), Bucket: "verification-verify"})

	route.Post("/email/verification-notification", verification.Send).
		Middleware(middleware.Throttle{Limit: rate.PerMinute(6), Bucket: "verification-resend"})
})
```

<!-- Each link carries the user's ID and a hash of their email address, so the `verification.verify` route needs the `{id}` and `{hash}` parameters. The throttle on the resend route keeps one user from sending themselves thousands of emails, and the throttle on the link's route stops someone from guessing links. Each throttle has a [bucket](rate-limiting.md#throttling-routes) of its own, so a user who has asked for six new links may still open the latest one. -->
各リンクにはユーザーのIDとメールアドレスのハッシュが含まれるため、`verification.verify`ルートには`{id}`パラメーターと`{hash}`パラメーターが必要です。再送信ルートのスロットルは、1人のユーザーが自分宛てに何千通ものメールを送信するのを防ぎ、リンクのルートのスロットルは、誰かがリンクを推測するのを防ぎます。各スロットルにはそれぞれ独自の[bucket](rate-limiting.md#throttling-routes)があるため、新しいリンクを6回リクエストしたユーザーでも、最新のリンクを開くことができます。

<a name="sending-verification-links"></a>
<!-- ## Sending verification links -->
## Sending verification links

<!-- Send the first link right after a user signs up. Emails get lost and links expire, so let the user ask for another link from the notice page too. `auth.SendVerificationLink` emails the user a signed link, unless they have verified already. These handlers render the notice page and send a new link when the user asks for one. A user who has verified since the page loaded, such as in another tab, has nothing left to do here, so both handlers send them on to the page they wanted: -->
ユーザーが登録した直後に最初のリンクを送信してください。メールが届かなかったりリンクの有効期限が切れたりすることがあるため、案内ページからも別のリンクをリクエストできるようにしてください。`auth.SendVerificationLink`は、ユーザーがまだ確認を完了していない場合に、署名付きリンクをメールで送信します。これらのハンドラーは案内ページを表示し、ユーザーがリクエストすると新しいリンクを送信します。ページの読み込み後に別のタブなどで確認を完了したユーザーは、ここで行うことがもうないため、どちらのハンドラーもユーザーがアクセスしようとしていたページへ誘導します。

```go
package verification

import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Notice(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if user.EmailVerifiedAt != nil {
		return auth.RedirectIntended("/dashboard")
	}

	return inertia.Render("auth/VerifyEmail", inertia.Props{"email": user.Email})
}

func Send(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if user.EmailVerifiedAt != nil {
		return auth.RedirectIntended("/dashboard")
	}

	if err := auth.SendVerificationLink(r, user); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "We've sent you a new verification link.")

	return web.Back()
}
```

<!-- Inertia pages receive flashed messages in their `flash` field, as [Flash data](inertia.md#flash-data) describes, so the handler flashes its status with `inertia.Flash` before it redirects. -->
[Flash data](inertia.md#flash-data)で説明されているように、Inertiaページは`flash`フィールドでフラッシュメッセージを受け取るため、ハンドラーはリダイレクトする前に`inertia.Flash`を使ってステータスをフラッシュします。

<!-- `SendVerificationLink` sends Laravel's verification email through your [mailer](mail.md). The email has your application's name, a **Verify email address** button, and the link for mail clients where the button doesn't work. It goes to the address that your `User` model's `MailAddress` method returns. The `User` model in new applications already has this method. `SendVerificationLink` [queues](queues.md) the email, so the request doesn't wait for your mail provider, and a worker sends it. -->
`SendVerificationLink` は、[mailer](mail.md) を通じて Laravel の確認メールを送信します。メールには、アプリケーション名、**メールアドレスを確認**ボタン、およびボタンが機能しないメールクライアント用のリンクが含まれます。送信先は、`User` モデルの `MailAddress` メソッドが返すアドレスです。新しいアプリケーションの `User` モデルには、このメソッドがすでに用意されています。`SendVerificationLink` はメールを [queues](queues.md) するため、リクエストはメールプロバイダーを待たず、ワーカーがメールを送信します。

<!-- The link works for 60 minutes, and stops working if the user changes their email address. -->
リンクは 60 分間有効で、ユーザーがメールアドレスを変更すると無効になります。

<a name="changing-laravels-email"></a>
<!-- ### Changing Laravel's email -->
### Changing Laravel's email

<!-- You may want the verification email to match your brand's wording, such as a friendlier greeting or a line about what verifying unlocks. Laravel renders the email from its `auth::verify-email` view, and your application may replace that view with its own. Run `vendor:publish` with the `auth` namespace and the view's name to copy Laravel's view into your application: -->
より親しみやすい挨拶や、確認によって何が利用できるようになるかを説明する一文など、確認メールの文面をブランドに合わせたい場合があります。Laravel は `auth::verify-email` ビューからメールをレンダリングしますが、アプリケーション独自のビューで置き換えることができます。`auth` 名前空間とビュー名を指定して `vendor:publish` を実行すると、Laravel のビューがアプリケーションにコピーされます。

```shell
go run . vendor:publish auth verify-email
```

<!-- The command writes `resources/views/vendor/auth/verify-email.html`. Edit that file, and Laravel renders your copy whenever it sends a verification email. The view receives the signed link as `.URL` and how many minutes the link works as `.Minutes`: -->
このコマンドは `resources/views/vendor/auth/verify-email.html` を書き込みます。そのファイルを編集すると、Laravel は確認メールを送信するたびに、そのコピーをレンダリングします。ビューは、署名付きリンクを `.URL` として、リンクが有効な分数を `.Minutes` として受け取ります。

```html
{{template "mail::layout" .}}

{{define "content"}}
<h1>Welcome to {{config.App.Name}}!</h1>
<p>Confirm your email address to start your free trial.</p>
{{template "mail::button" (dict "Label" "Confirm my email" "URL" .URL)}}
<p>This link expires in {{.Minutes}} minutes.</p>
{{end}}
```

<!-- The email keeps the subject "Verify your email address". To change the subject too, or to send the email through another mailable, send [your own email](#sending-your-own-email) instead. To change the buttons and layout that every email shares, check out the mail guide's section on [customizing the layout](mail.md#customizing-the-layout). -->
メールの件名は「メールアドレスを確認してください」のままです。件名も変更する場合や、別の mailable を通じてメールを送信する場合は、代わりに [your own email](#sending-your-own-email) を送信してください。すべてのメールで共通のボタンやレイアウトを変更するには、メールガイドの [customizing the layout](mail.md#customizing-the-layout) に関するセクションを参照してください。

<a name="sending-your-own-email"></a>
<!-- ### Sending your own email -->
### Sending your own email

<!-- You may want to send a verification email of your own, such as one that greets the user by name. To do so, call `auth.SendVerificationLinkWith` in place of `SendVerificationLink`. It takes a function that receives the user and their link. Like `SendVerificationLink`, it skips a user who has verified already: -->
ユーザーの名前を使って挨拶するメールなど、独自の確認メールを送信したい場合があります。その場合は、`SendVerificationLink` の代わりに `auth.SendVerificationLinkWith` を呼び出します。ユーザーとそのリンクを受け取る関数を引数に取ります。`SendVerificationLink` と同様に、すでに確認済みのユーザーはスキップします。

```go
err := auth.SendVerificationLinkWith(r, user, func(ctx context.Context, user *models.User, link string) error {
	return mail.To(user).Send(ctx, mails.VerifyEmail{Link: link})
})
```

<!-- In this example, `mails.VerifyEmail` is a [mailable](mail.md#writing-mailables) of your own that holds the link in a `Link` field. To put the link in another email without checking whether the user has verified, such as a welcome email, call `auth.VerificationLink(r, user)`, which returns the link. -->
この例では、`mails.VerifyEmail` は `Link` フィールドにリンクを保持する独自の [mailable](mail.md#writing-mailables) です。ユーザーが確認済みかどうかをチェックせずに、ウェルカムメールなどの別のメールにリンクを含めるには、リンクを返す `auth.VerificationLink(r, user)` を呼び出します。

<a name="verifying-the-email"></a>
<!-- ## Verifying the email -->
## Verifying the email

<!-- When the user opens the link, it runs the handler of your `verification.verify` route. Call `auth.VerifyEmail` there. It checks the link's signature, checks that Laravel sent the link to the logged-in user at their current address, marks the email as verified, and returns the user: -->
ユーザーがリンクを開くと、`verification.verify` ルートのハンドラーが実行されます。そこで `auth.VerifyEmail` を呼び出してください。リンクの署名をチェックし、Laravel がログイン中のユーザーの現在のアドレスにそのリンクを送信したことを確認し、メールアドレスを確認済みにして、ユーザーを返します。

```go
func Verify(r *web.Request) *web.Response {
	if _, err := auth.VerifyEmail[models.User](r); err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntended("/dashboard")
}
```

<!-- A user who opens the same link twice gets the same redirect, since `VerifyEmail` returns a user who has verified already as they are. `VerifyEmail` turns other requests away: -->
同じリンクを2回開いたユーザーには、同じリダイレクトが行われます。`VerifyEmail` は、すでに確認済みのユーザーをそのまま返すためです。`VerifyEmail` は、その他のリクエストを拒否します。

<!--
- A guest who opens the link goes to the login page first, and [`RedirectIntended`](authentication.md#attempting-a-login) brings them back to the link once they log in.
- A link that has expired, or that someone changed, gets a `403` that wraps [`urls.ErrExpired` or `urls.ErrInvalidSignature`](urls.md#responding-to-invalid-signed-routes).
- A link that Laravel sent to another user, or to an address the user no longer has, gets `auth.ErrInvalidVerificationLink`, a `403` with "This verification link is invalid."
-->
- ゲストがリンクを開くと、まずログインページに移動し、ログイン後に [`RedirectIntended`](authentication.md#attempting-a-login) によってそのリンクに戻ります。
- 有効期限が切れたリンクや、誰かが変更したリンクでは、[`urls.ErrExpired` or `urls.ErrInvalidSignature`](urls.md#responding-to-invalid-signed-routes) をラップした `403` が返されます。
- Laravel が別のユーザーに送信したリンクや、ユーザーが現在使用していないアドレスに送信したリンクでは、`auth.ErrInvalidVerificationLink`、つまり「This verification link is invalid.」というメッセージを含む `403` が返されます。

<!-- A bare `403` page leaves a user with an old link stuck. To offer them a new link instead, check the error with `errors.Is` and send them to your notice page: -->
単なる `403` ページでは、古いリンクを持つユーザーは先に進めません。代わりに新しいリンクを案内するには、`errors.Is` でエラーを確認し、通知ページに移動させます。

```go
import (
	"errors"

	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/urls"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Verify(r *web.Request) *web.Response {
	_, err := auth.VerifyEmail[models.User](r)
	switch {
	case errors.Is(err, urls.ErrExpired), errors.Is(err, auth.ErrInvalidVerificationLink):
		inertia.Flash(r, "status", "That link no longer works. We can send you a new one.")

		return web.RedirectRoute("verification.notice")
	case err != nil:
		return web.Fail(err)
	}

	return auth.RedirectIntended("/dashboard")
}
```

<a name="requiring-a-verified-email"></a>
<!-- ## Requiring a verified email -->
## Requiring a verified email

<!-- Some pages, such as billing, should wait until the user has verified their email. The `auth.EnsureEmailIsVerified` middleware lets only those users through. Put it after `Authenticate`, since it needs a logged-in user: -->
請求ページなど、一部のページは、ユーザーがメールアドレスを確認するまでアクセスを待たせる必要があります。`auth.EnsureEmailIsVerified` ミドルウェアは、確認済みのユーザーだけを通します。ログイン済みのユーザーが必要なため、`Authenticate` の後に配置してください。

```go
route.Middleware(auth.Authenticate{}, auth.EnsureEmailIsVerified{}).Group(func(route *routing.Router) {
	route.Get("/billing", billing.Show)
})
```

<!-- `EnsureEmailIsVerified` sends an unverified user to your `verification.notice` page and stores the page they asked for in the session. Once they open the link, `RedirectIntended` in your `Verify` handler sends them back to that page. A request that expects JSON gets a `403` with "Your email address is not verified." -->
`EnsureEmailIsVerified` は、未確認のユーザーを `verification.notice` ページに移動させ、要求されたページをセッションに保存します。ユーザーがリンクを開くと、`Verify` ハンドラー内の `RedirectIntended` がそのページに戻します。JSON を期待するリクエストには、「Your email address is not verified.」というメッセージを含む `403` が返されます。

<a name="changing-the-email"></a>
<!-- ## Changing a user's email -->
## Changing a user's email

<!-- A new address needs verifying too. When a user changes their email address on your profile page, clear `email_verified_at` in the same update, then send a link to the new address: -->
新しいアドレスも確認が必要です。ユーザーがプロフィールページでメールアドレスを変更したら、同じ更新処理で `email_verified_at` をクリアし、新しいアドレスにリンクを送信します。

```go
package profile

import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type UpdateEmail struct {
	Email string `json:"email"`
}

func (UpdateEmail) Rules(r *web.Request) (validation.Rules, error) {
	return validation.Rules{
		"email": {rule.Required, rule.Email, rule.Unique("users", "email").Ignore(r.User[models.User]().ID)},
	}, nil
}

func UpdateEmailAddress(r *web.Request) *web.Response {
	var form UpdateEmail
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{"email": form.Email, "email_verified_at": nil}); err != nil {
		return web.Fail(err)
	}
	if err := auth.SendVerificationLink(r, user); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- `model.Update` sets the user's `Email` and `EmailVerifiedAt` fields to what it stored, so `SendVerificationLink` sees an unverified user and sends the link to the new address. Links that Laravel sent to the old address stop working, because each link works only while the user still has the address Laravel sent it to. -->
`model.Update` は、ユーザーの `Email` フィールドと `EmailVerifiedAt` フィールドに保存した値を設定するため、`SendVerificationLink` はユーザーを未確認と判断し、新しいアドレスにリンクを送信します。Laravel が古いアドレスに送信したリンクは機能しなくなります。各リンクは、Laravel が送信先として使用したアドレスをユーザーが保持している間だけ機能するためです。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- The [`User` factory](factories.md) in new applications creates users who have verified their email, and its `factories.Unverified` state creates a user who hasn't. To test a page for verified users, create one of each and send their requests with [`ActingAs`](authentication.md#testing). To test the link itself, give your application a [mail fake](mail.md#testing), ask for a link, and request the URL of the `auth.VerificationEmail` that the fake recorded as queued, as the same user: -->
新しいアプリケーションの [`User` factory](factories.md) はメールアドレスを確認済みのユーザーを作成し、その `factories.Unverified` ステートは未確認のユーザーを作成します。確認済みユーザー向けのページをテストするには、それぞれ1人ずつ作成し、[`ActingAs`](authentication.md#testing) で各ユーザーのリクエストを送信します。リンク自体をテストするには、アプリケーションに [mail fake](mail.md#testing) を設定し、リンクの発行を要求して、フェイクがキューに登録済みとして記録した `auth.VerificationEmail` の URL に、同じユーザーとしてリクエストを送信します。

```go
package feature_test

import (
	"net/url"
	"testing"

	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/mailtest"

	"app/database/factories"
	"app/tests"
)

func TestOnlyVerifiedUsersSeeBilling(t *testing.T) {
	client := tests.New(t)
	verified := client.Create(factories.User)
	unverified := client.Create(factories.User.State(factories.Unverified))

	client.ActingAs(&verified).Get("/billing").AssertOK()
	client.ActingAs(&unverified).Get("/billing").AssertRedirect("/email/verify")
}

func TestUsersVerifyTheirEmailFromTheLink(t *testing.T) {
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
