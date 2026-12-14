<!-- # Resetting passwords -->
# Resetting passwords

<!--
- [Introduction](#introduction)
- [Preparing your application](#preparing-your-application)
- [Routing](#routing)
- [Sending reset links](#sending-reset-links)
    - [Changing Laravel's email](#changing-laravels-email)
    - [Sending your own email](#sending-your-own-email)
- [Resetting the password](#resetting-the-password)
    - [Logging the user in after a reset](#logging-the-user-in-after-a-reset)
    - [Checking a link before showing the form](#checking-a-link-before-showing-the-form)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Preparing your application](#preparing-your-application)
- [Routing](#routing)
- [Sending reset links](#sending-reset-links)
    - [Changing Laravel's email](#changing-laravels-email)
    - [Sending your own email](#sending-your-own-email)
- [Resetting the password](#resetting-the-password)
    - [Logging the user in after a reset](#logging-the-user-in-after-a-reset)
    - [Checking a link before showing the form](#checking-a-link-before-showing-the-form)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most web applications let users reset a forgotten password. For example, a user who can't remember their password asks for a reset link on your forgot password page, opens the email that Laravel sends them, and picks a new password. Laravel creates and checks the reset tokens, sends the email, and saves the new password, so your application only provides the routes and the forms. -->
ほとんどのWebアプリケーションでは、ユーザーが忘れたパスワードをリセットできます。たとえば、パスワードを思い出せないユーザーは、パスワードを忘れた場合のページでリセットリンクを要求し、Laravelから届いたメールを開いて、新しいパスワードを選びます。Laravelがリセットトークンの作成と検証、メールの送信、新しいパスワードの保存を行うため、アプリケーションではルートとフォームを用意するだけです。

<!-- Before you start, set up [authentication](authentication.md), so users can log in. -->
始める前に、ユーザーがログインできるように[authentication](authentication.md)を設定してください。

<a name="preparing-your-application"></a>
<!-- ## Preparing your application -->
## Preparing your application

<!-- Laravel keeps reset tokens in your [cache](cache.md). When you run more than one server, use a store that every server shares, such as `database`, not `memory`. -->
Laravelはリセットトークンを[cache](cache.md)に保存します。複数のサーバーを運用する場合は、`memory`ではなく、`database`などのすべてのサーバーで共有するストアを使用してください。

<!-- Reset links start with the request's host. The [`TrustHosts`](middleware.md#trusting-hosts) middleware, which runs by default, rejects requests for hosts other than your `APP_URL`'s host and its subdomains. Set `APP_URL` to your production URL, so a forged `Host` header can't point a reset link at another site. -->
リセットリンクはリクエストのホストで始まります。デフォルトで実行される[`TrustHosts`](middleware.md#trusting-hosts)ミドルウェアは、`APP_URL`のホストとそのサブドメイン以外のホストへのリクエストを拒否します。偽装された`Host`ヘッダーによってリセットリンクが別のサイトを指すことがないように、`APP_URL`を本番環境のURLに設定してください。

<a name="routing"></a>
<!-- ## Routing -->
## Routing

<!-- A reset needs four routes: two to show the forgot password form and send the link, and two to show the reset form and save the new password. Add them to your `routes/web.go`, behind `RedirectIfAuthenticated`, which sends a user who is already logged in to their home page instead. Name the reset form's route `password.reset`, since the links point to it: -->
リセットには4つのルートが必要です。パスワードを忘れた場合のフォームの表示とリンクの送信に2つ、リセットフォームの表示と新しいパスワードの保存に2つです。これらを`routes/web.go`に追加し、すでにログインしているユーザーを代わりにホームページへ移動させる`RedirectIfAuthenticated`を経由するようにしてください。リンクの参照先になるため、リセットフォームのルートには`password.reset`という名前を付けてください。

```go
import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/middleware"
	"github.com/laravel/go-framework/rate"
	"github.com/laravel/go-framework/routing"

	"app/handlers/passwords"
)

route.Middleware(auth.RedirectIfAuthenticated{}).Group(func(route *routing.Router) {
	route.Get("/forgot-password", passwords.ShowForgotPassword)
	route.Post("/forgot-password", passwords.SendResetLink).
		Middleware(middleware.Throttle{Limit: rate.PerMinute(6)})
	route.Get("/reset-password/{token}", passwords.ShowResetPassword).Name("password.reset")
	route.Post("/reset-password", passwords.ResetPassword)
})
```

<!-- The throttle on `POST /forgot-password` matters. Laravel ignores repeat requests for the same user, but without a limit one client could send reset emails to thousands of addresses. -->
`POST /forgot-password`のスロットリングは重要です。Laravelは同じユーザーに対する繰り返しのリクエストを無視しますが、制限がなければ、1つのクライアントが何千ものアドレスにリセットメールを送信できてしまいます。

<!-- The rest of this page writes the four handlers in a `passwords` package of your own. -->
このページの残りの部分では、独自の`passwords`パッケージに4つのハンドラーを記述します。

<a name="sending-reset-links"></a>
<!-- ## Sending reset links -->
## Sending reset links

<!-- The forgot password page shows a form with an `email` field. When the user submits it, validate the email and pass it to `auth.SendResetLink`, which emails the user their link: -->
パスワードを忘れた場合のページには、`email`フィールドを持つフォームが表示されます。ユーザーがフォームを送信したら、メールアドレスを検証して`auth.SendResetLink`に渡します。これにより、ユーザーにリンクがメールで送信されます。

```go
package passwords

import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type ForgotPassword struct {
	Email string `json:"email"`
}

func (ForgotPassword) Rules() validation.Rules {
	return validation.Rules{"email": {rule.Required, rule.Email}}
}

func ShowForgotPassword(r *web.Request) *web.Response {
	return inertia.Render("auth/ForgotPassword", nil)
}

func SendResetLink(r *web.Request) *web.Response {
	var form ForgotPassword
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	if err := auth.SendResetLink[models.User](r, form.Email); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "If that email has an account, we've sent it a reset link.")

	return web.Back()
}
```

<!-- Inertia pages receive flashed messages in their `flash` field, as [Flash data](inertia.md#flash-data) describes, so the handler flashes its status with `inertia.Flash` before it redirects. -->
[Flash data](inertia.md#flash-data)で説明されているように、Inertiaのページは`flash`フィールドでフラッシュメッセージを受け取るため、ハンドラーはリダイレクトする前に`inertia.Flash`でステータスをフラッシュします。

<!-- `SendResetLink` sends Laravel's reset email through your [mailer](mail.md), so set up a mailer before you go to production. The email has your application's name, a **Reset password** button, and the link for mail clients where the button doesn't work. It goes to the address that your `User` model's `MailAddress` method returns. The `User` model in new applications already has this method. `SendResetLink` [queues](queues.md) the email, so the request doesn't wait for your mail provider, and a worker sends it. -->
`SendResetLink`は[mailer](mail.md)を通じてLaravelのリセットメールを送信するため、本番環境に移行する前にメーラーを設定してください。メールには、アプリケーション名、**パスワードをリセット**ボタン、およびボタンが機能しないメールクライアント用のリンクが含まれます。送信先は、`User`モデルの`MailAddress`メソッドが返すアドレスです。新しいアプリケーションの`User`モデルには、このメソッドがすでに用意されています。`SendResetLink`はメールを[queues](queues.md)するため、リクエストはメールプロバイダーを待たず、ワーカーがメールを送信します。

<!-- The link opens your `password.reset` route. The reset token arrives in the route's `{token}` parameter, and the email address arrives in the query string, as in `https://acme.test/reset-password/4Fq…?email=taylor%40laravel.com`. Each link works once, for 60 minutes. -->
リンクは`password.reset`ルートを開きます。リセットトークンはルートの`{token}`パラメーターで渡され、メールアドレスは`https://acme.test/reset-password/4Fq…?email=taylor%40laravel.com`のようにクエリ文字列で渡されます。各リンクは60分間有効で、1回だけ使用できます。

<!-- When no user has the email, `SendResetLink` sends nothing and returns `nil`, so the response doesn't tell anyone who has an account. Keep your status message the same whether or not the account exists, as the handler above does. If the user asks again within a minute of their last link, `SendResetLink` sends nothing. Otherwise, the new link replaces their previous one. -->
そのメールアドレスを持つユーザーがいない場合、`SendResetLink`は何も送信せずに`nil`を返すため、レスポンスから誰がアカウントを持っているかがわかることはありません。上記のハンドラーと同様に、アカウントの有無にかかわらず、同じステータスメッセージを使用してください。前回のリンクから1分以内にユーザーが再度リクエストした場合、`SendResetLink`は何も送信しません。それ以外の場合は、新しいリンクが前のリンクを置き換えます。

<!-- Anyone with the reset link can change the user's password, so keep reset links out of your logs. -->
リセットリンクを持つ人は誰でもユーザーのパスワードを変更できるため、リセットリンクをログに記録しないでください。

<a name="changing-laravels-email"></a>
<!-- ### Changing Laravel's email -->
### Changing Laravel's email

<!-- You may want the reset email to sound like the rest of your application, such as a line that tells the user who to contact if they didn't ask for a reset. Laravel renders the email from its `auth::reset-password` view, and your application may replace that view with its own. Run `vendor:publish` with the `auth` namespace and the view's name to copy Laravel's view into your application: -->
リセットをリクエストしていない場合の問い合わせ先をユーザーに伝える一文を加えるなど、リセットメールの文体をアプリケーションの他の部分に合わせたいこともあるでしょう。Laravelは`auth::reset-password`ビューからメールをレンダリングします。アプリケーションでは、このビューを独自のビューに置き換えることができます。`vendor:publish`に`auth`名前空間とビュー名を指定して実行すると、Laravelのビューがアプリケーションにコピーされます。

```shell
go run . vendor:publish auth reset-password
```

<!-- The command writes `resources/views/vendor/auth/reset-password.html`. Edit that file, and Laravel renders your copy whenever it sends a reset email. The view receives the reset link as `.URL` and how many minutes the link works as `.Minutes`: -->
このコマンドは`resources/views/vendor/auth/reset-password.html`を書き込みます。そのファイルを編集すると、Laravelはリセットメールを送信するたびに、コピーしたビューをレンダリングします。ビューは、リセットリンクを`.URL`として、リンクの有効期間を分単位で`.Minutes`として受け取ります。

```html
{{template "mail::layout" .}}

{{define "content"}}
<h1>Reset your password</h1>
<p>Someone asked to reset the password for your {{config.App.Name}} account.</p>
{{template "mail::button" (dict "Label" "Choose a new password" "URL" .URL)}}
<p>This link expires in {{.Minutes}} minutes. If you didn't ask for it, write to security@example.com.</p>
{{end}}
```

<!-- The email keeps the subject "Reset your password". To change the subject too, or to send the email through another mailable, send [your own email](#sending-your-own-email) instead. To change the buttons and layout that every email shares, check out the mail guide's section on [customizing the layout](mail.md#customizing-the-layout). -->
メールの件名は「パスワードをリセット」のままです。件名も変更する場合や、別の mailable を通じてメールを送信する場合は、代わりに [your own email](#sending-your-own-email) を送信してください。すべてのメールで共通のボタンやレイアウトを変更するには、メールガイドの [customizing the layout](mail.md#customizing-the-layout) のセクションを参照してください。

<a name="sending-your-own-email"></a>
<!-- ### Sending your own email -->
### Sending your own email

<!-- You may want to send a reset email of your own, such as one that greets the user by name in your application's style. To do so, call `auth.SendResetLinkWith` in place of `SendResetLink`. It takes a function that receives the user and their reset link. Like `SendResetLink`, it calls your function only when the email belongs to a user who hasn't asked for a link within the last minute: -->
アプリケーションのスタイルに合わせてユーザーの名前で挨拶するメールなど、独自のリセットメールを送信したい場合があります。その場合は、`SendResetLink` の代わりに `auth.SendResetLinkWith` を呼び出してください。これは、ユーザーとそのリセットリンクを受け取る関数を引数に取ります。`SendResetLink` と同様に、そのメールアドレスが、過去1分以内にリンクをリクエストしていないユーザーのものである場合にのみ、指定した関数を呼び出します。

```go
err := auth.SendResetLinkWith(r, form.Email, func(ctx context.Context, user *models.User, link string) error {
	return mail.To(user).Send(ctx, mails.ResetPassword{Link: link})
})
```

<!-- In this example, `mails.ResetPassword` is a [mailable](mail.md#writing-mailables) of your own that holds the link in a `Link` field. -->
この例では、`mails.ResetPassword` は独自の [mailable](mail.md#writing-mailables) で、`Link` フィールドにリンクを保持します。

<a name="resetting-the-password"></a>
<!-- ## Resetting the password -->
## Resetting the password

<!-- The reset page shows a form with the email, a new password and its confirmation, and the token in a hidden field. When the user submits it, pass the form's values to `auth.ResetPassword`: -->
リセットページには、メールアドレス、新しいパスワードとその確認入力、および隠しフィールド内のトークンを含むフォームが表示されます。ユーザーがフォームを送信したら、その値を `auth.ResetPassword` に渡してください。

```go
type NewPassword struct {
	Token    string `json:"token"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (NewPassword) Rules() validation.Rules {
	return validation.Rules{
		"token":    {rule.Required},
		"email":    {rule.Required, rule.Email},
		"password": {rule.Required, rule.Min(8), rule.Max(72), rule.Confirmed},
	}
}

func ShowResetPassword(r *web.Request) *web.Response {
	return inertia.Render("auth/ResetPassword", inertia.Props{
		"token": r.PathValue("token"),
		"email": r.Query("email"),
	})
}

func ResetPassword(r *web.Request) *web.Response {
	var form NewPassword
	if err := r.Validate(&form); err != nil {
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
パスワードマネージャーがそのアカウントの新しいパスワードを保存できるように、メールアドレスのフィールドを読み取り専用にし、`autocomplete="username"` を指定してください。

<!-- `ResetPassword` checks the reset token, stores the new password, and returns the user. When the reset token is wrong, has expired, or was used already, `ResetPassword` returns a validation error that puts "This password reset token is invalid." on the `email` field, so show that field's errors on your reset page. Like [changing a password](authentication.md#changing-a-password), a reset logs the user out on every device. -->
`ResetPassword` はリセットトークンを確認し、新しいパスワードを保存して、ユーザーを返します。リセットトークンが間違っている場合、有効期限が切れている場合、またはすでに使用されている場合、`ResetPassword` は `email` フィールドに「This password reset token is invalid.」を設定するバリデーションエラーを返すため、リセットページにそのフィールドのエラーを表示してください。[changing a password](authentication.md#changing-a-password) と同様に、リセットするとユーザーはすべてのデバイスでログアウトされます。

<a name="logging-the-user-in-after-a-reset"></a>
<!-- ### Logging the user in after a reset -->
### Logging the user in after a reset

<!-- `ResetPassword` doesn't log the user in. To log them in instead of sending them to the login page, pass the user it returns to `auth.Login`: -->
`ResetPassword` はユーザーをログインさせません。ユーザーをログインページへ送る代わりにログインさせるには、返されたユーザーを `auth.Login` に渡してください。

```go
user, err := auth.ResetPassword[models.User](r, form.Email, form.Token, form.Password)
if err != nil {
	return web.Fail(err)
}

if err := auth.Login(r, user, false); err != nil {
	return web.Fail(err)
}

return web.RedirectRoute("dashboard")
```

<a name="checking-a-link-before-showing-the-form"></a>
<!-- ### Checking a link before showing the form -->
### Checking a link before showing the form

<!-- A user may open a link that has expired, or one they already used. To tell them before they type a new password, check the link with `auth.ValidateResetToken` in the reset page's handler. It returns the user whose reset token the link holds, or nil, and leaves the reset token working: -->
ユーザーは、有効期限が切れたリンクや、すでに使用したリンクを開くことがあります。新しいパスワードを入力する前にそのことを知らせるには、リセットページのハンドラーで `auth.ValidateResetToken` を使ってリンクを確認してください。これは、リンクに含まれるリセットトークンに対応するユーザー、または nil を返し、リセットトークンは引き続き使用可能なままにします。

```go
func ShowResetPassword(r *web.Request) *web.Response {
	token, email := r.PathValue("token"), r.Query("email")

	user, err := auth.ValidateResetToken[models.User](r, email, token)
	if err != nil {
		return web.Fail(err)
	}
	if user == nil {
		return inertia.Render("auth/ResetLinkExpired", nil)
	}

	return inertia.Render("auth/ResetPassword", inertia.Props{"token": token, "email": email})
}
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- A test of your reset flow shouldn't send real email, but it does need the link from that email. Give your application a [mail fake](mail.md#testing), which records each email instead of sending it. Then post the email address to `/forgot-password`, read the link from the `auth.ResetPasswordEmail` that the fake recorded as queued, and post the reset form with the reset token from that link: -->
リセットフローのテストでは実際のメールを送信すべきではありませんが、そのメールに含まれるリンクは必要です。アプリケーションに [mail fake](mail.md#testing) を用意すると、各メールは送信されずに記録されます。次に、メールアドレスを `/forgot-password` に POST し、フェイクがキューに登録されたものとして記録した `auth.ResetPasswordEmail` からリンクを読み取り、そのリンクに含まれるリセットトークンを使ってリセットフォームを POST します。

```go
package feature_test

import (
	"net/url"
	"strings"
	"testing"

	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/hash"
	"github.com/laravel/go-framework/mailtest"
	"github.com/laravel/go-framework/model"

	"app/models"
	"app/tests"
)

func TestUsersResetTheirPasswordFromTheEmail(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)

	hashed, _ := hash.Make(client.Context(), "old-password")
	user := models.User{Name: "Taylor", Email: "taylor@laravel.com", Password: hashed}
	if err := model.Create(client.Context(), &user); err != nil {
		t.Fatal(err)
	}

	client.Post("/forgot-password", url.Values{"email": {"taylor@laravel.com"}}).AssertRedirect("/")

	sent := emails.Queued[auth.ResetPasswordEmail]()
	if len(sent) != 1 || !sent[0].HasTo("taylor@laravel.com") {
		t.Fatalf("queued %d reset emails, want one to taylor@laravel.com", len(sent))
	}
	link, _ := url.Parse(sent[0].Mailable.URL)
	token := strings.TrimPrefix(link.Path, "/reset-password/")

	client.Post("/reset-password", url.Values{
		"token":                 {token},
		"email":                 {"taylor@laravel.com"},
		"password":              {"new-password"},
		"password_confirmation": {"new-password"},
	}).AssertRedirect("/login")
}
```
