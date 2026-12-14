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
많은 애플리케이션은 새 사용자가 사이트 전체를 이용하기 전에 이메일 주소가 본인 소유임을 증명하도록 요구합니다. 예를 들어, 쇼핑몰에서는 새 사용자가 바로 상품을 둘러볼 수 있지만, 결제는 이메일 주소를 인증한 후에만 할 수 있도록 할 수 있습니다. Laravel은 사용자에게 서명된 인증 링크를 이메일로 보내고, 사용자가 링크를 열면 이를 확인하며, 인증하지 않은 사용자가 지정된 라우트에 접근하지 못하도록 합니다. 라우트와 페이지는 애플리케이션에서 제공합니다.

<!-- Before you start, set up [authentication](authentication.md), so users can log in. -->
시작하기 전에 사용자가 로그인할 수 있도록 [authentication](authentication.md)을 설정하세요.

<a name="setting-up-verification"></a>
<!-- ## Setting up verification -->
## Setting up verification

<!-- Laravel reads the user's `Email` and `EmailVerifiedAt` fields, and sets the `email_verified_at` column when a user verifies. New applications already have both fields on `User`, and their `users` migration creates the nullable `email_verified_at` column. If you [wrote your own users](authentication.md#choosing-who-can-log-in) by embedding `auth.ModelUsers`, your users store verifications already. -->
Laravel은 사용자의 `Email` 및 `EmailVerifiedAt` 필드를 읽고, 사용자가 인증하면 `email_verified_at` 컬럼을 설정합니다. 새 애플리케이션의 `User`에는 이미 두 필드가 모두 있으며, `users` 마이그레이션은 null을 허용하는 `email_verified_at` 컬럼을 생성합니다. `auth.ModelUsers`을 임베딩하여 [wrote your own users](authentication.md#choosing-who-can-log-in) 경우, 사용자 모델은 이미 인증 정보를 저장합니다.

<!-- Verification needs three routes, in your `routes/web.go`. Name the notice page `verification.notice` and the link's handler `verification.verify`, since Laravel sends users to them, and put them behind `Authenticate`, since only a logged-in user can verify: -->
인증에는 `routes/web.go`에 세 개의 라우트가 필요합니다. Laravel이 사용자를 안내 페이지와 링크 핸들러로 보내므로 각각의 이름을 `verification.notice` 및 `verification.verify`로 지정하세요. 로그인한 사용자만 인증할 수 있으므로 `Authenticate`의 보호를 받도록 설정하세요:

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
각 링크에는 사용자 ID와 이메일 주소의 해시가 포함되므로, `verification.verify` 라우트에는 `{id}` 및 `{hash}` 매개변수가 필요합니다. 재전송 라우트의 요청 제한은 한 사용자가 자신에게 수천 통의 이메일을 보내는 것을 막고, 링크 라우트의 요청 제한은 누군가가 링크를 추측하는 것을 막습니다. 각 요청 제한에는 별도의 [bucket](rate-limiting.md#throttling-routes)가 있으므로, 새 링크를 여섯 번 요청한 사용자도 가장 최근 링크를 열 수 있습니다.

<a name="sending-verification-links"></a>
<!-- ## Sending verification links -->
## Sending verification links

<!-- Send the first link right after a user signs up. Emails get lost and links expire, so let the user ask for another link from the notice page too. `auth.SendVerificationLink` emails the user a signed link, unless they have verified already. These handlers render the notice page and send a new link when the user asks for one. A user who has verified since the page loaded, such as in another tab, has nothing left to do here, so both handlers send them on to the page they wanted: -->
사용자가 가입한 직후에 첫 번째 링크를 보내세요. 이메일이 유실되거나 링크가 만료될 수 있으므로, 사용자가 안내 페이지에서도 다른 링크를 요청할 수 있도록 하세요. `auth.SendVerificationLink`은 사용자가 이미 인증한 경우가 아니라면 서명된 링크를 이메일로 보냅니다. 다음 핸들러는 안내 페이지를 렌더링하고 사용자가 요청하면 새 링크를 보냅니다. 페이지가 로드된 이후 다른 탭 등에서 인증을 마친 사용자는 여기서 더 할 일이 없으므로, 두 핸들러 모두 사용자가 원래 방문하려던 페이지로 보냅니다:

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
[Flash data](inertia.md#flash-data)에 설명된 대로 Inertia 페이지는 `flash` 필드로 플래시 메시지를 받으므로, 핸들러는 리디렉션하기 전에 `inertia.Flash`로 상태를 플래시 메시지에 저장합니다.

<!-- `SendVerificationLink` sends Laravel's verification email through your [mailer](mail.md). The email has your application's name, a **Verify email address** button, and the link for mail clients where the button doesn't work. It goes to the address that your `User` model's `MailAddress` method returns. The `User` model in new applications already has this method. `SendVerificationLink` [queues](queues.md) the email, so the request doesn't wait for your mail provider, and a worker sends it. -->
`SendVerificationLink`는 [mailer](mail.md)를 통해 Laravel의 인증 이메일을 보냅니다. 이메일에는 애플리케이션 이름, **이메일 주소 인증** 버튼, 버튼이 작동하지 않는 메일 클라이언트를 위한 링크가 포함됩니다. 이메일은 `User` 모델의 `MailAddress` 메서드가 반환하는 주소로 전송됩니다. 새 애플리케이션의 `User` 모델에는 이미 이 메서드가 있습니다. `SendVerificationLink`는 이메일을 [queues](queues.md)에 추가하므로 요청은 메일 제공업체를 기다리지 않고, 워커가 이메일을 보냅니다.

<!-- The link works for 60 minutes, and stops working if the user changes their email address. -->
링크는 60분 동안 유효하며, 사용자가 이메일 주소를 변경하면 더 이상 작동하지 않습니다.

<a name="changing-laravels-email"></a>
<!-- ### Changing Laravel's email -->
### Changing Laravel's email

<!-- You may want the verification email to match your brand's wording, such as a friendlier greeting or a line about what verifying unlocks. Laravel renders the email from its `auth::verify-email` view, and your application may replace that view with its own. Run `vendor:publish` with the `auth` namespace and the view's name to copy Laravel's view into your application: -->
더 친근한 인사말이나 인증을 통해 이용할 수 있는 기능에 대한 문구처럼, 인증 이메일의 표현을 브랜드에 맞추고 싶을 수 있습니다. Laravel은 `auth::verify-email` 뷰로 이메일을 렌더링하며, 애플리케이션에서 이 뷰를 자체 뷰로 대체할 수 있습니다. `auth` 네임스페이스와 뷰 이름을 지정하여 `vendor:publish`를 실행하면 Laravel의 뷰가 애플리케이션에 복사됩니다:

```shell
go run . vendor:publish auth verify-email
```

<!-- The command writes `resources/views/vendor/auth/verify-email.html`. Edit that file, and Laravel renders your copy whenever it sends a verification email. The view receives the signed link as `.URL` and how many minutes the link works as `.Minutes`: -->
이 명령은 `resources/views/vendor/auth/verify-email.html` 파일을 작성합니다. 이 파일을 수정하면 Laravel은 인증 이메일을 보낼 때마다 이 사본을 렌더링합니다. 뷰는 서명된 링크를 `.URL`로, 링크가 유효한 시간(분)을 `.Minutes`로 받습니다:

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
이메일 제목은 "이메일 주소를 인증하세요"로 유지됩니다. 제목도 변경하거나 다른 mailable을 통해 이메일을 보내려면 대신 [your own email](#sending-your-own-email)를 보내세요. 모든 이메일이 공유하는 버튼과 레이아웃을 변경하려면 메일 가이드의 [customizing the layout](mail.md#customizing-the-layout) 섹션을 참고하세요.

<a name="sending-your-own-email"></a>
<!-- ### Sending your own email -->
### Sending your own email

<!-- You may want to send a verification email of your own, such as one that greets the user by name. To do so, call `auth.SendVerificationLinkWith` in place of `SendVerificationLink`. It takes a function that receives the user and their link. Like `SendVerificationLink`, it skips a user who has verified already: -->
사용자의 이름으로 인사하는 이메일처럼 자체 인증 이메일을 보내고 싶을 수 있습니다. 이렇게 하려면 `SendVerificationLink` 대신 `auth.SendVerificationLinkWith`를 호출하세요. 이 함수는 사용자와 해당 사용자의 링크를 받는 함수를 인수로 받습니다. `SendVerificationLink`와 마찬가지로 이미 인증한 사용자는 건너뜁니다:

```go
err := auth.SendVerificationLinkWith(r, user, func(ctx context.Context, user *models.User, link string) error {
	return mail.To(user).Send(ctx, mails.VerifyEmail{Link: link})
})
```

<!-- In this example, `mails.VerifyEmail` is a [mailable](mail.md#writing-mailables) of your own that holds the link in a `Link` field. To put the link in another email without checking whether the user has verified, such as a welcome email, call `auth.VerificationLink(r, user)`, which returns the link. -->
이 예제에서 `mails.VerifyEmail`는 `Link` 필드에 링크를 담는 자체 [mailable](mail.md#writing-mailables)입니다. 사용자가 인증했는지 확인하지 않고 환영 이메일과 같은 다른 이메일에 링크를 넣으려면 링크를 반환하는 `auth.VerificationLink(r, user)`를 호출하세요.

<a name="verifying-the-email"></a>
<!-- ## Verifying the email -->
## Verifying the email

<!-- When the user opens the link, it runs the handler of your `verification.verify` route. Call `auth.VerifyEmail` there. It checks the link's signature, checks that Laravel sent the link to the logged-in user at their current address, marks the email as verified, and returns the user: -->
사용자가 링크를 열면 `verification.verify` 라우트의 핸들러가 실행됩니다. 여기에서 `auth.VerifyEmail`를 호출하세요. 이 함수는 링크의 서명을 확인하고, Laravel이 로그인한 사용자의 현재 주소로 링크를 보냈는지 확인한 다음, 이메일을 인증된 것으로 표시하고 사용자를 반환합니다:

```go
func Verify(r *web.Request) *web.Response {
	if _, err := auth.VerifyEmail[models.User](r); err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntended("/dashboard")
}
```

<!-- A user who opens the same link twice gets the same redirect, since `VerifyEmail` returns a user who has verified already as they are. `VerifyEmail` turns other requests away: -->
`VerifyEmail`는 이미 인증을 마친 사용자를 그대로 반환하므로, 같은 링크를 두 번 여는 사용자는 동일하게 리디렉션됩니다. `VerifyEmail`는 다른 요청을 거부합니다:

<!--
- A guest who opens the link goes to the login page first, and [`RedirectIntended`](authentication.md#attempting-a-login) brings them back to the link once they log in.
- A link that has expired, or that someone changed, gets a `403` that wraps [`urls.ErrExpired` or `urls.ErrInvalidSignature`](urls.md#responding-to-invalid-signed-routes).
- A link that Laravel sent to another user, or to an address the user no longer has, gets `auth.ErrInvalidVerificationLink`, a `403` with "This verification link is invalid."
-->
- 게스트가 링크를 열면 먼저 로그인 페이지로 이동하고, 로그인하면 [`RedirectIntended`](authentication.md#attempting-a-login)가 해당 링크로 다시 이동시킵니다.
- 만료되었거나 누군가 변경한 링크에는 [`urls.ErrExpired` or `urls.ErrInvalidSignature`](urls.md#responding-to-invalid-signed-routes)를 감싸는 `403`가 반환됩니다.
- Laravel이 다른 사용자에게 보냈거나 사용자가 더 이상 사용하지 않는 주소로 보낸 링크에는 "This verification link is invalid."라는 메시지가 있는 `403`인 `auth.ErrInvalidVerificationLink`가 반환됩니다.

<!-- A bare `403` page leaves a user with an old link stuck. To offer them a new link instead, check the error with `errors.Is` and send them to your notice page: -->
`403` 페이지만 표시하면 오래된 링크를 가진 사용자는 더 이상 진행할 수 없습니다. 대신 새 링크를 제공하려면 `errors.Is`로 오류를 확인하고 안내 페이지로 이동시키세요:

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
결제 페이지와 같은 일부 페이지는 사용자가 이메일 인증을 마친 후에 접근할 수 있어야 합니다. `auth.EnsureEmailIsVerified` 미들웨어는 이러한 사용자만 통과시킵니다. 로그인한 사용자가 필요하므로 `Authenticate` 뒤에 배치하세요:

```go
route.Middleware(auth.Authenticate{}, auth.EnsureEmailIsVerified{}).Group(func(route *routing.Router) {
	route.Get("/billing", billing.Show)
})
```

<!-- `EnsureEmailIsVerified` sends an unverified user to your `verification.notice` page and stores the page they asked for in the session. Once they open the link, `RedirectIntended` in your `Verify` handler sends them back to that page. A request that expects JSON gets a `403` with "Your email address is not verified." -->
`EnsureEmailIsVerified`는 인증하지 않은 사용자를 `verification.notice` 페이지로 보내고 사용자가 요청한 페이지를 세션에 저장합니다. 사용자가 링크를 열면 `Verify` 핸들러의 `RedirectIntended`가 해당 페이지로 다시 이동시킵니다. JSON을 기대하는 요청에는 "Your email address is not verified."라는 메시지가 있는 `403`가 반환됩니다.

<a name="changing-the-email"></a>
<!-- ## Changing a user's email -->
## Changing a user's email

<!-- A new address needs verifying too. When a user changes their email address on your profile page, clear `email_verified_at` in the same update, then send a link to the new address: -->
새 주소도 인증해야 합니다. 사용자가 프로필 페이지에서 이메일 주소를 변경하면 동일한 업데이트에서 `email_verified_at`를 지운 다음 새 주소로 링크를 보내세요:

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
`model.Update`는 사용자의 `Email` 및 `EmailVerifiedAt` 필드를 저장한 값으로 설정하므로, `SendVerificationLink`는 사용자가 인증하지 않은 상태임을 확인하고 새 주소로 링크를 보냅니다. 각 링크는 사용자가 Laravel이 링크를 보낸 주소를 여전히 가지고 있는 동안에만 작동하므로, Laravel이 이전 주소로 보낸 링크는 더 이상 작동하지 않습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- The [`User` factory](factories.md) in new applications creates users who have verified their email, and its `factories.Unverified` state creates a user who hasn't. To test a page for verified users, create one of each and send their requests with [`ActingAs`](authentication.md#testing). To test the link itself, give your application a [mail fake](mail.md#testing), ask for a link, and request the URL of the `auth.VerificationEmail` that the fake recorded as queued, as the same user: -->
새 애플리케이션의 [`User` factory](factories.md)는 이메일 인증을 마친 사용자를 생성하고, `factories.Unverified` 상태는 인증하지 않은 사용자를 생성합니다. 인증한 사용자용 페이지를 테스트하려면 각각 한 명씩 생성하고 [`ActingAs`](authentication.md#testing)로 각 사용자의 요청을 보내세요. 링크 자체를 테스트하려면 애플리케이션에 [mail fake](mail.md#testing)를 제공하고 링크를 요청한 다음, 페이크가 큐에 추가된 것으로 기록한 `auth.VerificationEmail`의 URL을 동일한 사용자로 요청하세요:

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
