<!-- # API Authentication -->
# API Authentication

- [Introduction](#introduction)
- [Getting started](#getting-started)
    - [The tokens table](#the-tokens-table)
- [Issuing tokens](#issuing-tokens)
    - [Token scopes](#token-scopes)
    - [Token expiration](#token-expiration)
- [Protecting routes](#protecting-routes)
    - [Checking scopes](#checking-scopes)
- [Revoking tokens](#revoking-tokens)
    - [Pruning expired tokens](#pruning-expired-tokens)
- [Authenticating mobile apps](#mobile-apps)
    - [Logging out](#logging-out)
- [Authenticating single-page apps](#single-page-apps)
    - [Logging in and CSRF protection](#spa-logging-in)
    - [Sharing a session across subdomains](#sharing-the-session)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel provides built-in personal access tokens and cookie-based session authentication for authenticating routes in `routes/api.go`, whether they are called by mobile applications, scripts, third-party integrations, or your own single-page app, all using your existing user provider and `auth.Authenticate` middleware. -->
Laravel은 `routes/api.go`의 라우트를 인증하기 위해 내장된 개인 액세스 토큰과 쿠키 기반 세션 인증을 제공합니다. 모바일 애플리케이션, 스크립트, 서드파티 연동 또는 자체 단일 페이지 앱 중 어디에서 라우트를 호출하든 기존 사용자 프로바이더와 `auth.Authenticate` 미들웨어를 그대로 사용합니다.

<!-- Inspired by GitHub's personal access tokens, Laravel lets each user generate multiple API tokens for their account from an account settings screen without the complexity of OAuth. You may grant each token specific scopes that restrict what it can do, and revoke individual tokens at any time. Tokens are stored hashed in a single database table and authenticate incoming requests through the `Authorization: Bearer` header. -->
Laravel은 GitHub의 개인 액세스 토큰에서 영감을 받아, 각 사용자가 OAuth의 복잡한 절차 없이 계정 설정 화면에서 자신의 계정에 사용할 API 토큰을 여러 개 생성할 수 있도록 합니다. 각 토큰에 특정 스코프를 부여하여 수행할 수 있는 작업을 제한하고, 개별 토큰을 언제든지 취소할 수 있습니다. 토큰은 하나의 데이터베이스 테이블에 해시된 상태로 저장되며, `Authorization: Bearer` 헤더를 통해 들어오는 요청을 인증합니다.

<!--
> [!NOTE]
> You are not required to use Laravel's built-in personal access tokens. If you prefer your own API token format, key header, or signed credential scheme, you may register a custom [request guard](authentication.md#stateless-authentication) to authenticate incoming API requests however your application requires.
-->
> [!NOTE]
> Laravel에 내장된 개인 액세스 토큰을 반드시 사용할 필요는 없습니다. 자체 API 토큰 형식, 키 헤더 또는 서명된 자격 증명 방식을 사용하려면 커스텀 [request guard](authentication.md#stateless-authentication)를 등록하여 애플리케이션에 필요한 방식으로 들어오는 API 요청을 인증할 수 있습니다.

<a name="getting-started"></a>
<!-- ## Getting started -->
## Getting started

<!-- To enable personal access tokens, set `m.Tokens` to `true` inside the `Middleware` function in `bootstrap/app.go` alongside your [session middleware](authentication.md#the-session-middleware). Tokens automatically reuse your existing [database connection](database.md#configuration) and user provider: -->
개인 액세스 토큰을 활성화하려면 `bootstrap/app.go`의 `Middleware` 함수에서 [session middleware](authentication.md#the-session-middleware)와 함께 `m.Tokens`를 `true`로 설정합니다. 토큰은 기존 [database connection](database.md#configuration)과 사용자 프로바이더를 자동으로 재사용합니다:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Web.Append(auth.Session[models.User]{})
	m.Tokens = true
	m.TokenPrefix = "acme_"
},
```

<!-- The `TokenPrefix` field is optional. A distinctive prefix lets you configure a secret scanner to recognize tokens that someone accidentally commits to a repository. Changing the prefix only affects new tokens. -->
`TokenPrefix` 필드는 선택 사항입니다. 구별되는 접두사를 사용하면 누군가 실수로 저장소에 커밋한 토큰을 시크릿 스캐너가 인식하도록 설정할 수 있습니다. 접두사를 변경해도 새 토큰에만 영향을 줍니다.

<a name="the-tokens-table"></a>
<!-- ### The tokens table -->
### The tokens table

<!-- Next, create a [migration](migrations.md) for the `personal_access_tokens` table: -->
다음으로 `personal_access_tokens` 테이블의 [migration](migrations.md)을 생성합니다:

```shell
laravel make:migration create_personal_access_tokens_table
```

<!-- Replace the contents of the generated file in `database/migrations` with the following code, then run `laravel migrate`: -->
`database/migrations`에 생성된 파일의 내용을 다음 코드로 바꾼 다음 `laravel migrate`를 실행합니다:

```go
package migrations

import (
	"context"

	"go.laravel.com/auth"
)

func createPersonalAccessTokensTable(ctx context.Context) error {
	return auth.CreateTokensTable(ctx)
}
```

<!-- The migration assumes your users have integer IDs. If you use UUIDs or a different table name, you may write out the migration instead and adjust the `user_id` column and its foreign key to match your users: -->
이 마이그레이션은 사용자의 ID가 정수라고 가정합니다. UUID 또는 다른 테이블 이름을 사용하는 경우, 마이그레이션을 직접 작성하고 사용자에 맞게 `user_id` 컬럼과 해당 외래 키를 조정할 수 있습니다:

```go
package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createPersonalAccessTokensTable(ctx context.Context) error {
	return schema.Create(ctx, "personal_access_tokens", func(table *schema.Blueprint) {
		table.ID()

		table.ForeignID("user_id").Index().Constrained().CascadeOnDelete()

		table.String("name")
		table.Char("token").Length(64)
		table.Text("scopes")
		table.Timestamp("last_used_at").Nullable()
		table.Timestamp("expires_at").Nullable().Index()
		table.Timestamp("created_at")
	})
}
```

<a name="issuing-tokens"></a>
<!-- ## Issuing tokens -->
## Issuing tokens

<!-- To let users create API tokens from their account settings page, register a `POST` route in `routes/web.go` so creating a token requires a browser session. In your handler, pass the logged-in user and a name for the token to `auth.CreateToken`: -->
사용자가 계정 설정 페이지에서 API 토큰을 생성할 수 있도록 `routes/web.go`에 `POST` 라우트를 등록하여 토큰 생성 시 브라우저 세션이 필요하도록 합니다. 핸들러에서 로그인한 사용자와 토큰 이름을 `auth.CreateToken`에 전달합니다:

```go
type CreateToken struct {
	Name string `json:"name"`
}

func (CreateToken) Authorize(r *web.Request) error {
	return auth.Authenticated(r)
}

func (f *CreateToken) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[CreateToken]()
	if err != nil {
		return web.Fail(err)
	}

	token, err := auth.CreateToken(r, models.CurrentUser(r), form.Name)
	if err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "plain_text_token", token.PlainText())

	return web.Back()
}
```

<!-- Calling `auth.CreateToken` gives you a pointer to an `auth.NewAccessToken`, whose `PlainText()` method returns the token string and whose `Token` field holds the stored `auth.PersonalAccessToken`. Flashing the plain-text token with [`inertia.Flash`](inertia.md#flash-data) lets your settings page display it once in a modal or banner without storing it in browser history. -->
`auth.CreateToken`을 호출하면 `auth.NewAccessToken`에 대한 포인터가 반환됩니다. 이 객체의 `PlainText()` 메서드는 토큰 문자열을 반환하고, `Token` 필드는 저장된 `auth.PersonalAccessToken`을 보유합니다. [`inertia.Flash`](inertia.md#flash-data)를 사용하여 평문 토큰을 플래시하면 브라우저 기록에 저장하지 않고도 설정 페이지의 모달이나 배너에 한 번 표시할 수 있습니다.

<!-- Laravel stores a SHA-256 hash of the credential. Only `auth.NewAccessToken` gives you the plain text, so ask the user to copy it somewhere safe before leaving the page. -->
Laravel은 자격 증명의 SHA-256 해시를 저장합니다. 평문은 `auth.NewAccessToken`을 통해서만 얻을 수 있으므로, 사용자에게 페이지를 떠나기 전에 안전한 곳에 복사해 두도록 안내합니다.

<a name="token-scopes"></a>
<!-- ### Token scopes -->
### Token scopes

<!-- By default, a personal access token is granted every scope. If you want to restrict what a token is allowed to do, pass `auth.WithScopes(...)` when creating it: -->
기본적으로 개인 액세스 토큰에는 모든 스코프가 부여됩니다. 토큰이 수행할 수 있는 작업을 제한하려면 토큰을 생성할 때 `auth.WithScopes(...)`를 전달합니다:

```go
token, err := auth.CreateToken(r, models.CurrentUser(r), form.Name,
	auth.WithScopes("orders:read"),
)
if err != nil {
	return web.Fail(err)
}
```

<!-- You choose the names of your scopes and [check them](#checking-scopes) on the routes or inside the handlers and policies that require them. -->
스코프의 이름을 직접 정하고, 해당 스코프가 필요한 라우트, 핸들러 또는 폴리시에서 스코프를 확인합니다([check them](#checking-scopes)).

<!-- In an account settings UI, you'll typically display the available scopes as checkboxes and let the user choose which permissions to grant the new token. Validate the submitted list against your application's allowed scopes before passing it to `auth.WithScopes`: -->
계정 설정 UI에서는 일반적으로 사용 가능한 스코프를 체크박스로 표시하고, 사용자가 새 토큰에 부여할 권한을 선택하도록 합니다. 제출된 목록을 `auth.WithScopes`에 전달하기 전에 애플리케이션에서 허용하는 스코프에 해당하는지 유효성을 검증합니다:

```go
type CreateToken struct {
	Name   string   `json:"name"`
	Scopes []string `json:"scopes"`
}

func (CreateToken) Authorize(r *web.Request) error {
	return auth.Authenticated(r)
}

func (f *CreateToken) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Scopes, rule.Required, rule.Min(1),
			rule.Each(rule.Required, rule.Distinct,
				rule.In("orders:read", "orders:create", "orders:delete"))),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[CreateToken]()
	if err != nil {
		return web.Fail(err)
	}

	token, err := auth.CreateToken(r, models.CurrentUser(r), form.Name,
		auth.WithScopes(form.Scopes...),
	)
	if err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "plain_text_token", token.PlainText())

	return web.Back()
}
```

<a name="token-expiration"></a>
<!-- ### Token expiration -->
### Token expiration

<!-- Tokens work until you revoke them, even if the user changes or resets their password. For a temporary integration, you may give its token a lifetime when you create it. For example, the following token lets a user import orders for 30 days: -->
토큰은 사용자가 비밀번호를 변경하거나 재설정하더라도 직접 폐기할 때까지 유효합니다. 임시 연동을 위해 토큰을 생성할 때 유효 기간을 지정할 수 있습니다. 예를 들어 다음 토큰은 사용자가 30일 동안 주문을 가져올 수 있도록 합니다:

```go
token, err := auth.CreateToken(r, models.CurrentUser(r), "Trial import",
	auth.WithScopes("orders:create"),
	auth.ExpiresIn(30*24*time.Hour),
)
if err != nil {
	return web.Fail(err)
}
```

<a name="protecting-routes"></a>
<!-- ## Protecting routes -->
## Protecting routes

<!-- To protect a route in `routes/api.go`, use the same `auth.Authenticate` middleware you use for your web routes: -->
`routes/api.go`의 라우트를 보호하려면 웹 라우트에서 사용하는 것과 동일한 `auth.Authenticate` 미들웨어를 사용합니다:

```go
func API(route *routing.Router, cfg *config.Config) {
	route.Get("/user", me).Middleware(auth.Authenticate{})
}

func me(r *web.Request) *web.Response {
	return web.JSON(models.CurrentUser(r))
}
```

<!-- The client sends its token in the `Authorization` header with each request over HTTPS: -->
클라이언트는 HTTPS를 통한 각 요청의 `Authorization` 헤더에 토큰을 담아 전송합니다:

```shell
curl https://example.com/api/user -H "Authorization: Bearer $TOKEN"
```

<!-- Laravel looks up the token and asks the user provider for its owner. A valid token makes the user available through `models.CurrentUser(r)`, `auth.User[models.User](ctx)`, and `r.User[models.User]()` without starting a session. A bearer token doesn't log the user in to your `web` routes. -->
Laravel은 토큰을 조회하고 사용자 프로바이더에 토큰 소유자를 요청합니다. 유효한 토큰이 있으면 세션을 시작하지 않고도 `models.CurrentUser(r)`, `auth.User[models.User](ctx)`, `r.User[models.User]()`를 통해 사용자에 접근할 수 있습니다. Bearer 토큰은 사용자를 `web` 라우트에 로그인시키지 않습니다.

<!-- When Laravel returns a `401` response, your client can check the `WWW-Authenticate` header to decide what to do next. A value of `Bearer` asks the client to send a token. If the client sent an invalid, expired, or revoked token, the header reads `Bearer error="invalid_token"`. Ask the user for a new token before retrying the request. -->
Laravel이 `401` 응답을 반환하면 클라이언트는 `WWW-Authenticate` 헤더를 확인하여 다음에 수행할 작업을 결정할 수 있습니다. 값이 `Bearer`이면 클라이언트에 토큰을 보내도록 요청하는 것입니다. 클라이언트가 유효하지 않거나 만료 또는 폐기된 토큰을 보낸 경우 헤더 값은 `Bearer error="invalid_token"`입니다. 요청을 다시 시도하기 전에 사용자에게 새 토큰을 요청하세요.

<a name="checking-scopes"></a>
<!-- ### Checking scopes -->
### Checking scopes

<!-- When you assign [scopes](#token-scopes) to a token, you can enforce them directly on your routes using the `auth.RequireScopes` middleware. For example, you might allow a read-only integration to list orders while preventing it from creating new ones. Use `auth.RequireScopes` to require every scope in a list, or `auth.RequireAnyScope` to require at least one of them: -->
토큰에 [scopes](#token-scopes)를 할당하면 `auth.RequireScopes` 미들웨어를 사용하여 라우트에서 직접 이를 적용할 수 있습니다. 예를 들어 읽기 전용 연동에서 주문 목록은 조회할 수 있지만 새 주문은 생성하지 못하도록 할 수 있습니다. 목록의 모든 스코프를 요구하려면 `auth.RequireScopes`를 사용하고, 적어도 하나의 스코프를 요구하려면 `auth.RequireAnyScope`를 사용하세요:

```go
route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/orders", orders.Index).
		Middleware(auth.RequireScopes("orders:read"))

	route.Post("/orders", orders.Store).
		Middleware(auth.RequireAnyScope("orders:create", "orders:admin"))
})
```

<!-- If the token lacks a required scope, Laravel returns a `403` response whose `WWW-Authenticate` header tells the client which scopes the route needs, such as `Bearer error="insufficient_scope", scope="orders:read"`. Guests hitting a scoped route receive a `401` response whose `WWW-Authenticate` header names those same scopes. -->
토큰에 필수 스코프가 없으면 Laravel은 `403` 응답을 반환합니다. 이 응답의 `WWW-Authenticate` 헤더는 `Bearer error="insufficient_scope", scope="orders:read"`와 같이 라우트에 필요한 스코프를 클라이언트에 알려줍니다. 스코프가 지정된 라우트에 접근하는 게스트는 동일한 스코프가 `WWW-Authenticate` 헤더에 명시된 `401` 응답을 받습니다.

<!-- You may also check an individual scope for the authenticated user with `auth.TokenCan(r, ...)` (or for a specific user with `auth.TokenCanFor(ctx, user, ...)`), and inspect the current token with `auth.CurrentToken(r)`: -->
인증된 사용자의 개별 스코프는 `auth.TokenCan(r, ...)`으로 확인할 수도 있고, 특정 사용자의 개별 스코프는 `auth.TokenCanFor(ctx, user, ...)`로 확인할 수도 있습니다. 또한 `auth.CurrentToken(r)`으로 현재 토큰을 확인할 수 있습니다:

```go
if auth.TokenCan(r, "orders:create") {
	// ...
}
```

<!-- Scopes limit what a token can do on behalf of its owner, so you should still use a [policy](authorization.md) to verify the user's own permissions. For requests authenticated by a browser session, `auth.TokenCanFor(ctx, user, ...)` always returns `true`, allowing the same policy to protect both your web UI and your API routes: -->
스코프는 토큰이 소유자를 대신하여 수행할 수 있는 작업을 제한하므로, 사용자의 권한 자체를 확인하려면 여전히 [policy](authorization.md)를 사용해야 합니다. 브라우저 세션으로 인증된 요청의 경우 `auth.TokenCanFor(ctx, user, ...)`는 항상 `true`를 반환하므로, 동일한 폴리시로 웹 UI와 API 라우트를 모두 보호할 수 있습니다:

```go
func UpdateOrder(order *models.Order) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		return auth.Allow(user.ID == order.UserID && auth.TokenCanFor(ctx, user, "orders:update"))
	}
}
```

<a name="revoking-tokens"></a>
<!-- ## Revoking tokens -->
## Revoking tokens

<!-- You may list a user's tokens on their settings page with `auth.Tokens`: -->
`auth.Tokens`를 사용하여 사용자의 설정 페이지에 해당 사용자의 토큰 목록을 표시할 수 있습니다:

```go
tokens, err := auth.Tokens(r, models.CurrentUser(r))
if err != nil {
	return web.Fail(err)
}
```

<!-- You can pass these records to an Inertia page or JSON response without exposing the credentials or their hashes. Each record includes the token's ID, name, scopes, and `created_at`, `last_used_at`, and `expires_at` timestamps. Laravel updates `last_used_at` at most once a minute so a user can see which devices are still active. -->
자격 증명이나 그 해시를 노출하지 않고 이 레코드들을 Inertia 페이지나 JSON 응답에 전달할 수 있습니다. 각 레코드에는 토큰의 ID, 이름, 스코프와 `created_at`, `last_used_at`, `expires_at` 타임스탬프가 포함됩니다. Laravel은 사용자가 아직 활성 상태인 기기를 확인할 수 있도록 `last_used_at`을 분당 최대 한 번 업데이트합니다.

<!-- To revoke a single token, look it up through the logged-in user. For example, the handler for `DELETE /tokens/{id}` on your `web` routes might look like this: -->
토큰 하나를 폐기하려면 로그인한 사용자를 통해 해당 토큰을 조회합니다. 예를 들어 `web` 라우트에서 `DELETE /tokens/{id}`를 처리하는 핸들러는 다음과 같이 작성할 수 있습니다:

```go
func Destroy(r *web.Request) *web.Response {
	if err := auth.Authenticated(r); err != nil {
		return web.Fail(err)
	}

	id, err := r.PathInt("id")
	if err != nil {
		return web.Fail(err)
	}

	token, err := auth.FindToken(r, models.CurrentUser(r), id)
	if err != nil {
		return web.Fail(err)
	}
	if token == nil {
		return web.Abort(404)
	}

	if err := token.Revoke(r); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- If the ID was issued to another user, `auth.FindToken` returns `nil, nil` and the handler responds with a `404`. To revoke every token belonging to a user at once, call `auth.RevokeAllTokens`: -->
해당 ID가 다른 사용자에게 발급된 토큰의 ID인 경우 `auth.FindToken`은 `nil, nil`을 반환하고 핸들러는 `404`로 응답합니다. 사용자에게 속한 모든 토큰을 한 번에 폐기하려면 `auth.RevokeAllTokens`를 호출합니다:

```go
if _, err := auth.RevokeAllTokens(r, models.CurrentUser(r)); err != nil {
	return web.Fail(err)
}
```

<a name="pruning-expired-tokens"></a>
<!-- ### Pruning expired tokens -->
### Pruning expired tokens

<!-- An expired token stops working immediately, but stays in the database until you delete it. The `auth:prune-tokens` command deletes tokens that expired more than 24 hours ago. You may change the retention period with `--hours`, or [schedule](scheduling.md) the command to run daily in `commands/schedule.go`: -->
만료된 토큰은 즉시 작동을 멈추지만 삭제하기 전까지는 데이터베이스에 남아 있습니다. `auth:prune-tokens` 명령어는 만료된 지 24시간이 넘은 토큰을 삭제합니다. `--hours`로 보존 기간을 변경하거나, `commands/schedule.go`에서 명령어가 매일 실행되도록 예약할 수 있습니다([schedule](scheduling.md)):

```go
func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Command("auth:prune-tokens").Daily()
}
```

<a name="mobile-apps"></a>
<!-- ## Authenticating mobile apps -->
## Authenticating mobile apps

<!-- Instead of asking users to copy a token to their phone, you may let them sign in with their email address and password. Register a login route in `routes/api.go`, outside the routes protected by `auth.Authenticate`; Laravel [limits password attempts](authentication.md#throttling-login-attempts) for you: -->
사용자에게 토큰을 휴대폰으로 복사하도록 요청하는 대신 이메일 주소와 비밀번호로 로그인하도록 할 수 있습니다. `routes/api.go`에서 `auth.Authenticate`으로 보호되는 라우트 바깥에 로그인 라우트를 등록합니다. Laravel이 비밀번호 입력 시도 횟수를 제한합니다([limits password attempts](authentication.md#throttling-login-attempts)):

```go
route.Post("/tokens", tokens.Store)
```

<!-- The app should also send a name the user will recognize on their settings page, such as "Taylor's iPhone". -->
앱은 "Taylor's iPhone"처럼 사용자가 설정 페이지에서 알아볼 수 있는 이름도 전송해야 합니다.

<!-- Because `auth.Validate` only checks the email address and password, include an optional `Code` field when your application supports [two-factor authentication](two-factor-authentication.md). If the user has enabled two-factor authentication and the request didn't include a code, respond with `{"two_factor": true}` so the app can prompt for an authenticator or recovery code and re-submit the request with `code`, which you verify using `auth.VerifyTwoFactor(r, user, form.Code)`: -->
`auth.Validate`는 이메일 주소와 비밀번호만 확인하므로 애플리케이션이 [two-factor authentication](two-factor-authentication.md) 기능을 지원하는 경우 선택 사항인 `Code` 필드를 포함합니다. 사용자가 2단계 인증을 활성화했고 요청에 코드가 포함되지 않았다면 `{"two_factor": true}`로 응답하여 앱이 인증기 코드 또는 복구 코드를 요청하고 `code`를 포함하여 요청을 다시 제출할 수 있도록 합니다. 코드는 `auth.VerifyTwoFactor(r, user, form.Code)`를 사용하여 검증합니다:

```go
type Login struct {
	Email      string `json:"email" transform:"lowercase"`
	Password   string `json:"password"`
	DeviceName string `json:"device_name"`
	Code       string `json:"code"`
}

func (f *Login) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required, rule.Email),
		rule.Field(&f.Password, rule.Required),
		rule.Field(&f.DeviceName, rule.Required, rule.Max(255)),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[Login]()
	if err != nil {
		return web.Fail(err)
	}

	user, err := auth.Validate[models.User](r, form.Email, form.Password)
	if err != nil {
		return web.Fail(err)
	}
	if user == nil {
		return web.Invalid("email", "These credentials do not match our records.")
	}

	if auth.HasTwoFactor(user) {
		if form.Code == "" {
			return web.JSON(map[string]bool{"two_factor": true})
		}

		if _, err := auth.VerifyTwoFactor(r, user, form.Code); err != nil {
			return web.Fail(err)
		}
	}

	token, err := auth.CreateToken(r, user, form.DeviceName)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]string{"token": token.PlainText()})
}
```

<!-- `auth.VerifyTwoFactor` checks both authenticator and recovery codes, marks the code as used, and enforces the same five-attempts-per-minute limit as web challenges. Invalid credentials or codes return a `422` validation error, and too many attempts return a `429`. Once the app receives a token, save it in the device's secure storage and send it as a [bearer token](#protecting-routes) on subsequent requests. -->
`auth.VerifyTwoFactor`는 인증기 코드와 복구 코드를 모두 확인하고, 코드를 사용된 것으로 표시하며, 웹 인증과 동일하게 분당 다섯 번의 시도 제한을 적용합니다. 자격 증명이나 코드가 유효하지 않으면 `422` 유효성 검증 오류를 반환하고, 시도 횟수가 너무 많으면 `429`를 반환합니다. 앱이 토큰을 받으면 기기의 보안 저장소에 저장하고 이후 요청에서 [bearer token](#protecting-routes)으로 전송합니다.

<a name="logging-out"></a>
<!-- ### Logging out -->
### Logging out

<!-- When a user logs out on their phone, revoke only the token the phone sent. In the handler for a protected `DELETE /tokens/current` API route, retrieve the current token with `auth.CurrentToken(r)`: -->
사용자가 휴대폰에서 로그아웃하면 휴대폰이 전송한 토큰만 폐기합니다. 보호된 `DELETE /tokens/current` API 라우트의 핸들러에서 `auth.CurrentToken(r)`으로 현재 토큰을 가져옵니다:

```go
func Destroy(r *web.Request) *web.Response {
	token := auth.CurrentToken(r)
	if token == nil {
		return web.Abort(401)
	}

	if err := token.Revoke(r); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
```

<!-- The app may now discard its copy of the token. Calling `auth.Logout(r)` ends a browser session and requires a session, so reserve it for your web logout route. -->
이제 앱은 보관 중인 토큰을 삭제할 수 있습니다. `auth.Logout(r)`을 호출하면 브라우저 세션이 종료되며 세션이 필요하므로, 웹 로그아웃 라우트에서만 사용합니다.

<a name="single-page-apps"></a>
<!-- ## Authenticating single-page apps -->
## Authenticating single-page apps

<!-- If you are building a single-page app, such as a Next.js, Nuxt.js, React, or Vue frontend, that communicates with a Laravel API, you don't need personal access tokens. Instead, you may authenticate your frontend using Laravel's built-in cookie-based session authentication, which provides [CSRF protection](csrf.md) and keeps authentication credentials out of browser storage. -->
Laravel API와 통신하는 Next.js, Nuxt.js, React, Vue 프런트엔드와 같은 단일 페이지 애플리케이션을 구축하는 경우 개인 액세스 토큰이 필요하지 않습니다. 대신 Laravel에 내장된 쿠키 기반 세션 인증을 사용하여 프런트엔드를 인증할 수 있습니다. 이 방식은 [CSRF protection](csrf.md)을 제공하며 인증 자격 증명이 브라우저 스토리지에 저장되지 않도록 합니다.

<!-- To allow your frontend's session cookies to authenticate requests to `routes/api.go`, set `m.StatefulAPI` to `true` in the `Middleware` function in `bootstrap/app.go`. If only your own frontend calls the API, you don't need to set `m.Tokens` or create the `personal_access_tokens` table: -->
프런트엔드의 세션 쿠키로 `routes/api.go`에 대한 요청을 인증하려면 `bootstrap/app.go`의 `Middleware` 함수에서 `m.StatefulAPI`를 `true`로 설정합니다. 자체 프런트엔드에서만 API를 호출한다면 `m.Tokens`를 설정하거나 `personal_access_tokens` 테이블을 만들 필요가 없습니다:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Web.Append(auth.Session[models.User]{})
	m.StatefulAPI = true
},
```

<!-- Sign users in through your usual [login route](authentication.md#attempting-a-login) and protect your API routes with `auth.Authenticate`. If a user's session expires, protected API routes return a `401` response so your frontend can redirect them to your login page. -->
평소 사용하는 [login route](authentication.md#attempting-a-login)를 통해 사용자를 로그인시키고 `auth.Authenticate`로 API 라우트를 보호합니다. 사용자의 세션이 만료되면 보호된 API 라우트는 `401` 응답을 반환하므로 프런트엔드에서 사용자를 로그인 페이지로 리디렉션할 수 있습니다.

<a name="spa-logging-in"></a>
<!-- ### Logging in and CSRF protection -->
### Logging in and CSRF protection

<!-- If your frontend is served separately from Laravel rather than rendered by a Laravel `web` route, the browser won't have a CSRF cookie yet when it posts to your login route. Add a `GET` route in `routes/web.go` that your frontend can call first to receive the `XSRF-TOKEN` cookie: -->
프런트엔드가 Laravel `web` 라우트에서 렌더링되지 않고 Laravel과 별도로 제공되는 경우, 로그인 라우트에 POST 요청을 보낼 때 브라우저에 아직 CSRF 쿠키가 없습니다. 프런트엔드가 `XSRF-TOKEN` 쿠키를 받기 위해 먼저 호출할 수 있도록 `routes/web.go`에 `GET` 라우트를 추가합니다:

```go
route.Get("/csrf-cookie", func(*web.Request) *web.Response {
	return web.NoContent()
})
```

<!-- Configure your HTTP client to include cookies and send the URL-decoded `XSRF-TOKEN` cookie value in the `X-XSRF-TOKEN` header on state-changing requests. Using `fetch`, request the CSRF cookie before posting your login credentials, then include `credentials: 'include'` on your API requests: -->
HTTP 클라이언트가 쿠키를 포함하고, 상태를 변경하는 요청의 `X-XSRF-TOKEN` 헤더에 URL 디코딩된 `XSRF-TOKEN` 쿠키 값을 전송하도록 설정합니다. `fetch`를 사용하여 로그인 자격 증명을 POST하기 전에 CSRF 쿠키를 요청한 다음, API 요청에 `credentials: 'include'`를 포함합니다:

```js
await fetch('https://api.example.com/csrf-cookie', {
	credentials: 'include',
});

const xsrfToken = decodeURIComponent(
	document.cookie
		.split('; ')
		.find((row) => row.startsWith('XSRF-TOKEN='))
		?.split('=')[1] ?? '',
);

await fetch('https://api.example.com/login', {
	method: 'POST',
	credentials: 'include',
	headers: {
		'Content-Type': 'application/json',
		'X-XSRF-TOKEN': xsrfToken,
	},
	body: JSON.stringify({ email, password }),
});

const orders = await fetch('https://api.example.com/api/orders', {
	credentials: 'include',
}).then((response) => response.json());
```

<a name="sharing-the-session"></a>
<!-- ### Sharing a session across subdomains -->
### Sharing a session across subdomains

<!-- If your frontend and API share an origin, you can leave the session cookie's domain unset. For a frontend on a separate subdomain, such as `app.example.com` calling `api.example.com`, share cookies across subdomains by setting `SESSION_DOMAIN=.example.com` in `.env`. -->
프런트엔드와 API가 같은 오리진을 공유한다면 세션 쿠키의 도메인을 설정하지 않아도 됩니다. `app.example.com`에서 `api.example.com`을 호출하는 경우처럼 프런트엔드가 별도의 서브도메인에 있다면, `.env`에서 `SESSION_DOMAIN=.example.com`을 설정하여 서브도메인 간에 쿠키를 공유합니다.

<!-- In `bootstrap/app.go`, allow the exact frontend origin, set `AllowCredentials` to `true`, and include your login, logout, and `/csrf-cookie` routes in your [CORS paths](routing.md#cors) along with `api/*`: -->
`bootstrap/app.go`에서 프런트엔드의 정확한 오리진을 허용하고, `AllowCredentials`를 `true`로 설정한 다음, [CORS paths](routing.md#cors)에 `api/*`와 함께 로그인, 로그아웃, `/csrf-cookie` 라우트를 포함합니다:

```go
m.Replace(middleware.HandleCORS{
	Paths:            []string{"api/*", "csrf-cookie", "login", "logout"},
	AllowedOrigins:   []string{"https://app.example.com"},
	AllowCredentials: true,
})
```

<!--
> [!WARNING]
> Only share cookies across subdomains you control. Every matching subdomain receives the session cookie. On shared hosting, use a domain you own or serve both the app and the API from the same host.
-->
> [!WARNING]
> 관리하는 서브도메인 간에만 쿠키를 공유합니다. 일치하는 모든 서브도메인이 세션 쿠키를 받습니다. 공유 호스팅에서는 소유한 도메인을 사용하거나 애플리케이션과 API를 모두 같은 호스트에서 제공하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test which routes a token with specific scopes may call, use `ActingAs` with `WithScopes` in a [feature test](testing.md). The test doesn't need to create a token: -->
특정 스코프를 가진 토큰이 호출할 수 있는 라우트를 테스트하려면 [feature test](testing.md)에서 `ActingAs`와 `WithScopes`를 함께 사용합니다. 테스트에서 토큰을 생성할 필요는 없습니다:

```go
func TestTheExportCannotCreateOrders(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).
		WithScopes("orders:read").
		PostJSON("/api/orders", nil).
		AssertForbidden()
}
```

<!-- Without `WithScopes`, the user is granted every scope. -->
`WithScopes`가 없으면 사용자에게 모든 스코프가 부여됩니다.
