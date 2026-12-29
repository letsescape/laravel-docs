<!-- # Resetting Passwords -->
# Resetting Passwords

- [Introduction](#introduction)
- [Preparing your application](#preparing-your-application)
- [Routing](#routing)
- [Sending reset links](#sending-reset-links)
- [Resetting the password](#resetting-the-password)
    - [Logging the user in after a reset](#logging-the-user-in-after-a-reset)
    - [Checking a link before showing the form](#checking-a-link-before-showing-the-form)
- [Customizing the reset email](#customizing-the-reset-email)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel includes password reset support for creating and verifying reset tokens, emailing reset links, and updating hashed passwords while leaving the routes and forms under your application's control. -->
Laravel はリセットトークンの生成と検証、リンクのメール送信、ハッシュ済みパスワードの更新を提供し、ルートとフォームはアプリケーション側で管理できます。

<!-- Before getting started, set up [authentication](authentication.md) so users can log in. -->
始める前に、ユーザーがログインできるよう [authentication](authentication.md) を設定してください。

<a name="preparing-your-application"></a>
<!-- ## Preparing your application -->
## Preparing your application

<!-- Laravel sends password reset emails through your [mailer](mail.md), to the address that your `User` model's `MailAddress` method returns. Add this method to your `User` model in `models/user.go`, as the mail guide's section on [recipients](mail.md#recipients) describes: -->
Laravel は [mailer](mail.md) を通じて、`User` モデルの `MailAddress` が返すアドレスへリセットメールを送ります。メールガイドの [recipients](mail.md#recipients) に従い、`models/user.go` の `User` モデルへこのメソッドを追加します。

```go
func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.Name, Email: u.Email}
}
```

<!-- Reset emails are [queued](mail.md#queueing-mail) so the response doesn't wait for your mail provider, which means a [queue worker](queues.md#running-the-worker) must be running to deliver them. -->
レスポンスがメールプロバイダを待たずに済むよう、リセットメールは [queued](mail.md#queueing-mail) として処理されます。そのため、配送には [queue worker](queues.md#running-the-worker) が動作している必要があります。

<!-- Laravel keeps reset tokens in your default [cache](cache.md) store. When you run more than one server, use a store that every server shares, such as `database` or `redis`, not `memory`. -->
Laravel は既定の [cache](cache.md) ストアにリセットトークンを保存します。複数のサーバーで運用する場合は、`memory` ではなく `database` や `redis` など、すべてのサーバーが共有するストアを使用してください。

<!-- Reset links start with the request's host. In production, Laravel answers only requests for the host in your `APP_URL` and its subdomains, so a forged `Host` header can't point a link at another site. If you serve other domains too, add them to your [trusted hosts](middleware.md#trusting-hosts). -->
リセットリンクはリクエストのホストで始まります。本番環境では、Laravel は `APP_URL` のホストとそのサブドメインへのリクエストにのみ応答するため、偽造した `Host` ヘッダーで別のサイトへのリンクを作ることはできません。ほかのドメインも提供する場合は、[trusted hosts](middleware.md#trusting-hosts) に追加してください。

<a name="routing"></a>
<!-- ## Routing -->
## Routing

<!-- A reset needs four routes: two to show the forgot password form and send the link, and two to show the reset form and save the new password. Add them to `routes/web.go`, pointing at handlers in a `passwords` package of your own, behind `RedirectIfAuthenticated`, which sends a user who is already logged in to their home page instead. -->
リセットには四つのルートが必要です。パスワードを忘れた場合のフォーム表示とリンク送信、リセットフォーム表示と新しいパスワードの保存です。独自の `passwords` パッケージのハンドラーを参照するよう `routes/web.go` に追加し、ログイン済みユーザーをホームへ送る `RedirectIfAuthenticated` を適用します。

<!-- Name the reset form's route `password.reset`, because the links in reset emails [point to it](authentication.md#naming-pages). Each link carries its reset token in the route's `{token}` parameter, so if the `password.reset` route lacks that parameter, the application refuses to start: -->
メール内のリンクが [point to it](authentication.md#naming-pages) の規則で参照するため、フォームのルート名を `password.reset` にします。リンクは `{token}` パラメータにリセットトークンを持つため、`password.reset` ルートにこれがないとアプリケーションは起動を拒否します。

```go
import (
	"go.laravel.com/auth"
	"go.laravel.com/routing"

	"app/handlers/passwords"
)

route.Middleware(auth.RedirectIfAuthenticated{}).Group(func(route *routing.Router) {
	route.Get("/forgot-password", passwords.ShowForgotPassword)
	route.Post("/forgot-password", passwords.SendResetLink)
	route.Get("/reset-password/{token}", passwords.ShowResetPassword).Name("password.reset")
	route.Post("/reset-password", passwords.ResetPassword)
})
```

<a name="sending-reset-links"></a>
<!-- ## Sending reset links -->
## Sending reset links

<!-- Your forgot password page should show a form with an `email` field. When the user submits it, validate the email and pass it to `auth.SendResetLink`, which emails the user a link to your reset page: -->
パスワードを忘れた場合のページには `email` フィールドを持つフォームを表示します。送信されたメールアドレスを検証して `auth.SendResetLink` に渡すと、リセットページへのリンクをメールで送ります。

```go
package passwords

import (
	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type ForgotPassword struct {
	Email string `json:"email"`
}

func (f *ForgotPassword) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Email, rule.Required, rule.Email))
}

func ShowForgotPassword(r *web.Request) *web.Response {
	return inertia.Render("auth/ForgotPassword")
}

func SendResetLink(r *web.Request) *web.Response {
	form, err := r.Validate[ForgotPassword]()
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.SendResetLink[models.User](r, form.Email); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "If that email has an account, we've sent it a reset link.")

	return web.Back()
}
```

<!-- The handler flashes its status with `inertia.Flash` before it redirects, so the forgot password page receives the message in its `flash` field. To learn more, check out the Inertia guide's section on [flash data](inertia.md#flash-data). -->
ハンドラーはリダイレクト前に `inertia.Flash` で状態を一時保存するため、ページは `flash` フィールドでメッセージを受け取ります。詳しくは Inertia ガイドの [flash data](inertia.md#flash-data) を参照してください。

<!-- When no user matches the email, `SendResetLink` sends nothing and returns `nil`, so the response never reveals whether an account exists. Keep your status message identical in both cases. If the user requests another link within 60 seconds, `SendResetLink` skips sending; otherwise, the new link replaces the previous one. -->
メールアドレスに一致するユーザーがなければ、`SendResetLink` は何も送らず `nil` を返すため、レスポンスからアカウントの有無は分かりません。どちらの場合も同じメッセージを返してください。60 秒以内の再要求では `SendResetLink` は送信を省略し、それ以降の新しいリンクは前のリンクを置き換えます。

<a name="resetting-the-password"></a>
<!-- ## Resetting the password -->
## Resetting the password

<!-- The link in the email opens your `password.reset` route. The reset token arrives in the `{token}` route parameter and the email address arrives in the query string, as in `https://acme.test/reset-password/4Fq…?email=taylor%40laravel.com`. -->
メール内のリンクは `password.reset` ルートを開きます。`https://acme.test/reset-password/4Fq…?email=taylor%40laravel.com` のように、トークンは `{token}` ルートパラメータ、メールアドレスはクエリ文字列で渡されます。

<!-- Your reset page should show a form with the email, a new password and its confirmation, and the token in a hidden field. When the user submits it, pass the form's values to `auth.ResetPassword`: -->
リセットページには、メールアドレス、新しいパスワードと確認欄、非表示フィールドのトークンを持つフォームを表示します。送信時に値を `auth.ResetPassword` へ渡します。

```go
package passwords

import (
	"go.laravel.com/auth"
	"go.laravel.com/hash"
	"go.laravel.com/inertia"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type NewPassword struct {
	Token    string `json:"token"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (f *NewPassword) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Token, rule.Required),
		rule.Field(&f.Email, rule.Required, rule.Email),
		rule.Field(&f.Password, rule.Required, rule.Min(8), hash.Password, rule.Confirmed),
	)
}

func ShowResetPassword(r *web.Request) *web.Response {
	return inertia.Render("auth/ResetPassword", inertia.Props{
		"token": r.PathValue("token"),
		"email": r.URL.Query().Get("email"),
	})
}

func ResetPassword(r *web.Request) *web.Response {
	form, err := r.Validate[NewPassword]()
	if err != nil {
		return web.Fail(err)
	}

	if _, err := auth.ResetPassword[models.User](r, form.Email, form.Token, form.Password); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Your password has been reset.")

	return web.RedirectRoute("login")
}
```

<!-- Make the email field read-only, with `autocomplete="username"`, so a password manager saves the new password for that account. -->
パスワードマネージャーがそのアカウントの新しいパスワードを保存できるように、メールアドレスのフィールドを読み取り専用にして `autocomplete="username"` を指定してください。

<!-- `ResetPassword` verifies the reset token, stores the new password, and returns the user. Each reset token is single-use and valid for 60 minutes. If a reset token is invalid or expired, `ResetPassword` returns a validation error on the `email` field with the message "This password reset token is invalid.", so display errors for that field. Like [changing a password](authentication.md#changing-a-password), a reset logs the user out on every device. -->
`ResetPassword` はトークンを検証し、新しいパスワードを保存してユーザーを返します。トークンは一回限りで 60 分間有効です。無効または期限切れなら、`ResetPassword` は `email` フィールドに "This password reset token is invalid." のバリデーションエラーを返すため、そのフィールドのエラーを表示してください。[changing a password](authentication.md#changing-a-password) と同じく、リセットするとすべての端末からログアウトします。

<a name="logging-the-user-in-after-a-reset"></a>
<!-- ### Logging the user in after a reset -->
### Logging the user in after a reset

<!-- `ResetPassword` doesn't log the user in. To log them in instead of sending them to the login page, pass the user that `ResetPassword` returns to `auth.LoginWithTwoFactor` so users who have enabled [two-factor authentication](two-factor-authentication.md) still need to enter a code: -->
`ResetPassword`はユーザーをログインさせません。ログインページに送る代わりにログインさせるには、`ResetPassword`が返すユーザーを`auth.LoginWithTwoFactor`に渡します。これにより、[two-factor authentication](two-factor-authentication.md)を有効にしているユーザーは引き続きコードを入力する必要があります。

```go
func ResetPassword(r *web.Request) *web.Response {
	form, err := r.Validate[NewPassword]()
	if err != nil {
		return web.Fail(err)
	}

	user, err := auth.ResetPassword[models.User](r, form.Email, form.Token, form.Password)
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.LoginWithTwoFactor(r, user, false); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("dashboard")
}
```

<a name="checking-a-link-before-showing-the-form"></a>
<!-- ### Checking a link before showing the form -->
### Checking a link before showing the form

<!-- A user may open an expired or already-used link. To notify them before they enter a new password, call `auth.ValidateResetToken` in the reset page's handler. It returns the matching user without consuming the token. If the link is invalid, check for `auth.ErrInvalidResetToken` with `errors.Is`: -->
ユーザーが期限切れまたは使用済みのリンクを開くことがあります。新しいパスワードを入力する前にユーザーに通知するには、リセットページのハンドラで`auth.ValidateResetToken`を呼び出します。このメソッドはトークンを消費せずに、該当するユーザーを返します。リンクが無効な場合は、`errors.Is`で`auth.ErrInvalidResetToken`を確認します。

```go
import "errors"

func ShowResetPassword(r *web.Request) *web.Response {
	token, email := r.PathValue("token"), r.URL.Query().Get("email")

	_, err := auth.ValidateResetToken[models.User](r, email, token)
	if errors.Is(err, auth.ErrInvalidResetToken) {
		return inertia.Render("auth/ResetLinkExpired")
	}
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("auth/ResetPassword", inertia.Props{"token": token, "email": email})
}
```

<a name="customizing-the-reset-email"></a>
<!-- ## Customizing the reset email -->
## Customizing the reset email

<!-- By default, Laravel sends password reset links with the built-in `auth.ResetPasswordEmail` mailable, which uses the subject "Reset your password" and renders with Laravel's [mail layout](mail.md#customizing-the-layout). -->
デフォルトでは、Laravel は件名 "Reset your password" と [mail layout](mail.md#customizing-the-layout) を使う組み込みの `auth.ResetPasswordEmail` Mailable でリンクを送ります。

<!-- To customize the email's wording without writing a mailable of your own, run `vendor:publish` with the `auth` namespace and the view's name: -->
独自の Mailable を書かずに文面を変更するには、`auth` 名前空間とビュー名を指定して `vendor:publish` を実行します。

```shell
laravel vendor:publish auth reset-password
```

<!-- The command copies Laravel's view to `resources/views/vendor/auth/reset-password.html`. Edit that file to fit your brand, and Laravel renders your copy whenever it sends a reset email. The view receives `.URL` for the reset link and `.Minutes` for the expiration window. -->
コマンドはビューを `resources/views/vendor/auth/reset-password.html` へコピーします。ブランドに合わせて編集すると、リセットメールはそのビューでレンダリングされます。ビューにはリンクの `.URL` と有効期間の `.Minutes` が渡されます。

<!-- To change the subject, or to send a [mailable](mail.md#writing-mailables) of your own, such as a `mails.ResetPassword` email that greets the user by name, call `auth.SendResetLinkWith` in place of `SendResetLink`. It generates a reset token and passes the user and their reset link to your function, so you can queue the email. Like `SendResetLink`, it calls your function only when the email belongs to a user who hasn't requested a link within the last minute: -->
件名の変更や、名前で挨拶する `mails.ResetPassword` など独自の [mailable](mail.md#writing-mailables) を送るには、`SendResetLink` の代わりに `auth.SendResetLinkWith` を呼びます。トークンを生成してユーザーとリンクを関数に渡すため、メールをキューに入れられます。`SendResetLink` と同様、直近 1 分間にリンクを要求していないユーザーのメールである場合だけ関数を呼び出します。

```go
err := auth.SendResetLinkWith(
	r,
	form.Email,
	func(ctx context.Context, user *models.User, link string) error {
		return mail.To(user).Queue(ctx, mails.ResetPassword{Name: user.Name, Link: link})
	},
)
```

<!-- Because a reset link allows changing the user's password, keep it out of your logs and unencrypted storage. Queue the email with `mail.To(..).Queue(..)`, which encrypts queued mail, rather than placing the link in a plain [queued job](queues.md). -->
リセットリンクはパスワードを変更できるため、ログや暗号化されていないストレージに残さないでください。通常の [queued job](queues.md) に入れず、キューのメールを暗号化する `mail.To(..).Queue(..)` を使います。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test a password reset, give your application a [mail fake](mail.md#testing), read the reset token from the link in the queued `auth.ResetPasswordEmail`, and submit the reset form with it: -->
リセットをテストするには [mail fake](mail.md#testing) を設定し、キューに入った `auth.ResetPasswordEmail` のリンクからトークンを読み取り、フォームへ送信します。

```go
package feature_test

import (
	"net/url"
	"strings"
	"testing"

	"go.laravel.com/auth"
	"go.laravel.com/mailtest"

	"app/database/factories"
	"app/tests"
)

func TestUsersCanResetTheirPassword(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	user := client.Create(factories.User)

	client.Post("/forgot-password", url.Values{"email": {user.Email}}).AssertRedirect("/")

	sent := emails.Queued[auth.ResetPasswordEmail]()
	link, _ := url.Parse(sent[0].Mailable.URL)
	token := strings.TrimPrefix(link.Path, "/reset-password/")

	client.Post("/reset-password", url.Values{
		"token":                 {token},
		"email":                 {user.Email},
		"password":              {"new-password"},
		"password_confirmation": {"new-password"},
	}).AssertRedirect("/login")
}
```
