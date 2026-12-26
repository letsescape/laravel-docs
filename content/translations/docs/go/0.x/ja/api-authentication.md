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
Laravelは、`routes/api.go`内のルートを認証するために、組み込みのパーソナルアクセストークンとCookieベースのセッション認証を提供します。モバイルアプリケーション、スクリプト、サードパーティの連携、または独自のシングルページアプリのいずれから呼び出される場合でも、既存のユーザープロバイダと`auth.Authenticate`ミドルウェアを使用します。

<!-- Inspired by GitHub's personal access tokens, Laravel lets each user generate multiple API tokens for their account from an account settings screen without the complexity of OAuth. You may grant each token specific scopes that restrict what it can do, and revoke individual tokens at any time. Tokens are stored hashed in a single database table and authenticate incoming requests through the `Authorization: Bearer` header. -->
GitHubのパーソナルアクセストークンに着想を得たLaravelでは、OAuthの複雑さを伴うことなく、各ユーザーがアカウント設定画面から自分のアカウント用に複数のAPIトークンを生成できます。各トークンに特定のスコープを付与して実行できる操作を制限し、個々のトークンをいつでも取り消すことができます。トークンはハッシュ化された状態で単一のデータベーステーブルに保存され、`Authorization: Bearer`ヘッダを通じて受信リクエストを認証します。

<!--
> [!NOTE]
> You are not required to use Laravel's built-in personal access tokens. If you prefer your own API token format, key header, or signed credential scheme, you may register a custom [request guard](authentication.md#stateless-authentication) to authenticate incoming API requests however your application requires.
-->
> [!NOTE]
> Laravelの組み込みパーソナルアクセストークンを使用する必要はありません。独自のAPIトークン形式、キーヘッダ、または署名付き認証情報の方式を使用したい場合は、カスタムの[request guard](authentication.md#stateless-authentication)を登録して、アプリケーションの要件に合わせた方法で受信APIリクエストを認証できます。

<a name="getting-started"></a>
<!-- ## Getting started -->
## Getting started

<!-- To enable personal access tokens, set `m.Tokens` to `true` inside the `Middleware` function in `bootstrap/app.go` alongside your [session middleware](authentication.md#the-session-middleware). Tokens automatically reuse your existing [database connection](database.md#configuration) and user provider: -->
パーソナルアクセストークンを有効にするには、`bootstrap/app.go`の`Middleware`関数内で、[session middleware](authentication.md#the-session-middleware)とともに`m.Tokens`を`true`に設定します。トークンは既存の[database connection](database.md#configuration)とユーザープロバイダを自動的に再利用します。

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Web.Append(auth.Session[models.User]{})
	m.Tokens = true
	m.TokenPrefix = "acme_"
},
```

<!-- The `TokenPrefix` field is optional. A distinctive prefix lets you configure a secret scanner to recognize tokens that someone accidentally commits to a repository. Changing the prefix only affects new tokens. -->
`TokenPrefix`フィールドは任意です。識別しやすいプレフィックスを使用すると、誰かが誤ってリポジトリにコミットしたトークンを検出するようにシークレットスキャナを設定できます。プレフィックスの変更は新しいトークンにのみ影響します。

<a name="the-tokens-table"></a>
<!-- ### The tokens table -->
### The tokens table

<!-- Next, create a [migration](migrations.md) for the `personal_access_tokens` table: -->
次に、`personal_access_tokens`テーブルの[migration](migrations.md)を作成します。

```shell
laravel make:migration create_personal_access_tokens_table
```

<!-- Replace the contents of the generated file in `database/migrations` with the following code, then run `laravel migrate`: -->
`database/migrations`に生成されたファイルの内容を次のコードに置き換えてから、`laravel migrate`を実行します。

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
このマイグレーションは、ユーザーのIDが整数であることを前提としています。UUIDや別のテーブル名を使用している場合は、代わりにマイグレーションを自分で記述し、`user_id`カラムとその外部キーをユーザーに合わせて調整できます。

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
ユーザーがアカウント設定ページから API トークンを作成できるようにするには、`routes/web.go`に`POST`ルートを登録し、トークンの作成にブラウザセッションを必須にします。ハンドラでは、ログイン中のユーザーとトークンの名前を`auth.CreateToken`に渡します。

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
`auth.CreateToken`を呼び出すと、`auth.NewAccessToken`へのポインタが返されます。その`PlainText()`メソッドはトークン文字列を返し、`Token`フィールドには保存された`auth.PersonalAccessToken`が格納されます。[`inertia.Flash`](inertia.md#flash-data)を使って平文のトークンをフラッシュすると、ブラウザの履歴に保存せずに、設定ページのモーダルやバナーに一度だけ表示できます。

<!-- Laravel stores a SHA-256 hash of the credential. Only `auth.NewAccessToken` gives you the plain text, so ask the user to copy it somewhere safe before leaving the page. -->
Laravel は認証情報の SHA-256ハッシュを保存します。平文を取得できるのは`auth.NewAccessToken`からだけなので、ページを離れる前に安全な場所へコピーするようユーザーに伝えてください。

<a name="token-scopes"></a>
<!-- ### Token scopes -->
### Token scopes

<!-- By default, a personal access token is granted every scope. If you want to restrict what a token is allowed to do, pass `auth.WithScopes(...)` when creating it: -->
デフォルトでは、パーソナルアクセストークンにすべてのスコープが付与されます。トークンで実行できる操作を制限するには、作成時に`auth.WithScopes(...)`を渡します。

```go
token, err := auth.CreateToken(r, models.CurrentUser(r), form.Name,
	auth.WithScopes("orders:read"),
)
if err != nil {
	return web.Fail(err)
}
```

<!-- You choose the names of your scopes and [check them](#checking-scopes) on the routes or inside the handlers and policies that require them. -->
スコープの名前は自分で決め、そのスコープが必要なルート、ハンドラ、ポリシーでスコープを確認します（[check them](#checking-scopes)）。

<!-- In an account settings UI, you'll typically display the available scopes as checkboxes and let the user choose which permissions to grant the new token. Validate the submitted list against your application's allowed scopes before passing it to `auth.WithScopes`: -->
アカウント設定の UI では通常、利用可能なスコープをチェックボックスで表示し、新しいトークンに付与する権限をユーザーが選択できるようにします。送信されたリストを`auth.WithScopes`に渡す前に、アプリケーションで許可されているスコープに照らしてバリデーションします。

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
トークンは、ユーザーがパスワードを変更またはリセットした場合でも、取り消すまで有効です。一時的な連携の場合は、トークンの作成時に有効期間を設定できます。たとえば、次のトークンを使うと、ユーザーは30日間注文をインポートできます。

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
`routes/api.go`内のルートを保護するには、Web ルートで使用するものと同じ`auth.Authenticate`ミドルウェアを使用します。

```go
func API(route *routing.Router, cfg *config.Config) {
	route.Get("/user", me).Middleware(auth.Authenticate{})
}

func me(r *web.Request) *web.Response {
	return web.JSON(models.CurrentUser(r))
}
```

<!-- The client sends its token in the `Authorization` header with each request over HTTPS: -->
クライアントは HTTPS 経由の各リクエストで、`Authorization` ヘッダにトークンを含めて送信します。

```shell
curl https://example.com/api/user -H "Authorization: Bearer $TOKEN"
```

<!-- Laravel looks up the token and asks the user provider for its owner. A valid token makes the user available through `models.CurrentUser(r)`, `auth.User[models.User](ctx)`, and `r.User[models.User]()` without starting a session. A bearer token doesn't log the user in to your `web` routes. -->
Laravel はトークンを検索し、ユーザプロバイダにその所有者を問い合わせます。有効なトークンがあれば、セッションを開始せずに `models.CurrentUser(r)`、`auth.User[models.User](ctx)`、`r.User[models.User]()` を通じてユーザにアクセスできます。Bearer トークンによって、`web` ルートにユーザがログインすることはありません。

<!-- When Laravel returns a `401` response, your client can check the `WWW-Authenticate` header to decide what to do next. A value of `Bearer` asks the client to send a token. If the client sent an invalid, expired, or revoked token, the header reads `Bearer error="invalid_token"`. Ask the user for a new token before retrying the request. -->
Laravel が `401` レスポンスを返した場合、クライアントは `WWW-Authenticate` ヘッダを確認して次の処理を決められます。値が `Bearer` の場合は、クライアントにトークンの送信を要求しています。クライアントが無効、期限切れ、または取り消されたトークンを送信した場合、ヘッダの値は `Bearer error="invalid_token"` になります。リクエストを再試行する前に、ユーザに新しいトークンを要求してください。

<a name="checking-scopes"></a>
<!-- ### Checking scopes -->
### Checking scopes

<!-- When you assign [scopes](#token-scopes) to a token, you can enforce them directly on your routes using the `auth.RequireScopes` middleware. For example, you might allow a read-only integration to list orders while preventing it from creating new ones. Use `auth.RequireScopes` to require every scope in a list, or `auth.RequireAnyScope` to require at least one of them: -->
トークンに [scopes](#token-scopes) を割り当てると、`auth.RequireScopes` ミドルウェアを使用してルート上で直接スコープを強制できます。たとえば、読み取り専用の連携には注文の一覧表示を許可し、新しい注文の作成を禁止できます。リスト内のすべてのスコープを必須にするには `auth.RequireScopes` を、少なくとも一つを必須にするには `auth.RequireAnyScope` を使用します。

```go
route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/orders", orders.Index).
		Middleware(auth.RequireScopes("orders:read"))

	route.Post("/orders", orders.Store).
		Middleware(auth.RequireAnyScope("orders:create", "orders:admin"))
})
```

<!-- If the token lacks a required scope, Laravel returns a `403` response whose `WWW-Authenticate` header tells the client which scopes the route needs, such as `Bearer error="insufficient_scope", scope="orders:read"`. Guests hitting a scoped route receive a `401` response whose `WWW-Authenticate` header names those same scopes. -->
トークンに必要なスコープがない場合、Laravelは`403`レスポンスを返します。その`WWW-Authenticate`ヘッダは、`Bearer error="insufficient_scope", scope="orders:read"`のように、ルートが必要とするスコープをクライアントに伝えます。スコープが設定されたルートにアクセスしたゲストには、同じスコープを`WWW-Authenticate`ヘッダに含む`401`レスポンスが返されます。

<!-- You may also check an individual scope for the authenticated user with `auth.TokenCan(r, ...)` (or for a specific user with `auth.TokenCanFor(ctx, user, ...)`), and inspect the current token with `auth.CurrentToken(r)`: -->
また、`auth.TokenCan(r, ...)`を使用して認証済みユーザーの個々のスコープを確認し（特定のユーザーの場合は`auth.TokenCanFor(ctx, user, ...)`を使用）、`auth.CurrentToken(r)`で現在のトークンを確認することもできます。

```go
if auth.TokenCan(r, "orders:create") {
	// ...
}
```

<!-- Scopes limit what a token can do on behalf of its owner, so you should still use a [policy](authorization.md) to verify the user's own permissions. For requests authenticated by a browser session, `auth.TokenCanFor(ctx, user, ...)` always returns `true`, allowing the same policy to protect both your web UI and your API routes: -->
スコープはトークンが所有者に代わって実行できる操作を制限するため、ユーザ自身の権限を確認するには引き続き [policy](authorization.md) を使用すべきです。ブラウザのセッションで認証されたリクエストでは、`auth.TokenCanFor(ctx, user, ...)` は常に `true` を返すため、同じポリシーで Web UI と API ルートの両方を保護できます。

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
`auth.Tokens` を使用して、ユーザの設定ページにそのユーザのトークンを一覧表示できます。

```go
tokens, err := auth.Tokens(r, models.CurrentUser(r))
if err != nil {
	return web.Fail(err)
}
```

<!-- You can pass these records to an Inertia page or JSON response without exposing the credentials or their hashes. Each record includes the token's ID, name, scopes, and `created_at`, `last_used_at`, and `expires_at` timestamps. Laravel updates `last_used_at` at most once a minute so a user can see which devices are still active. -->
認証情報やそのハッシュを公開せずに、これらのレコードを Inertia ページや JSON レスポンスに渡せます。各レコードには、トークンの ID、名前、スコープ、および `created_at`、`last_used_at`、`expires_at` のタイムスタンプが含まれます。Laravel は、まだアクティブなデバイスをユーザが確認できるように、`last_used_at` を1分間に最大1回更新します。

<!-- To revoke a single token, look it up through the logged-in user. For example, the handler for `DELETE /tokens/{id}` on your `web` routes might look like this: -->
単一のトークンを取り消すには、ログイン中のユーザーを通じて検索します。例えば、`web`ルートの`DELETE /tokens/{id}`ハンドラは次のようになります。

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
その ID が別のユーザーに発行されたものである場合、`auth.FindToken`は`nil, nil`を返し、ハンドラは`404`を返します。ユーザーに属するすべてのトークンを一度に取り消すには、`auth.RevokeAllTokens`を呼び出します。

```go
if _, err := auth.RevokeAllTokens(r, models.CurrentUser(r)); err != nil {
	return web.Fail(err)
}
```

<a name="pruning-expired-tokens"></a>
<!-- ### Pruning expired tokens -->
### Pruning expired tokens

<!-- An expired token stops working immediately, but stays in the database until you delete it. The `auth:prune-tokens` command deletes tokens that expired more than 24 hours ago. You may change the retention period with `--hours`, or [schedule](scheduling.md) the command to run daily in `commands/schedule.go`: -->
期限切れのトークンは直ちに使用できなくなりますが、削除するまでデータベースに残ります。`auth:prune-tokens`コマンドは、24時間より前に期限切れになったトークンを削除します。`--hours`で保持期間を変更するか、`commands/schedule.go`でコマンドを毎日実行するようにスケジュールを設定できます（[schedule](scheduling.md)）。

```go
func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Command("auth:prune-tokens").Daily()
}
```

<a name="mobile-apps"></a>
<!-- ## Authenticating mobile apps -->
## Authenticating mobile apps

<!-- Instead of asking users to copy a token to their phone, you may let them sign in with their email address and password. Register a login route in `routes/api.go`, outside the routes protected by `auth.Authenticate`; Laravel [limits password attempts](authentication.md#throttling-login-attempts) for you: -->
ユーザーにトークンをスマートフォンにコピーするよう求める代わりに、メールアドレスとパスワードでサインインできるようにすることもできます。`auth.Authenticate`で保護されたルートの外側で、`routes/api.go`にログインルートを登録します。Laravelがパスワードの試行回数を制限します（[limits password attempts](authentication.md#throttling-login-attempts)）。

```go
route.Post("/tokens", tokens.Store)
```

<!-- The app should also send a name the user will recognize on their settings page, such as "Taylor's iPhone". -->
アプリは、"Taylor's iPhone"のように、ユーザーが設定ページで見て分かる名前も送信する必要があります。

<!-- Because `auth.Validate` only checks the email address and password, include an optional `Code` field when your application supports [two-factor authentication](two-factor-authentication.md). If the user has enabled two-factor authentication and the request didn't include a code, respond with `{"two_factor": true}` so the app can prompt for an authenticator or recovery code and re-submit the request with `code`, which you verify using `auth.VerifyTwoFactor(r, user, form.Code)`: -->
`auth.Validate`はメールアドレスとパスワードのみを確認するため、アプリケーションが[two-factor authentication](two-factor-authentication.md)をサポートしている場合は、オプションの`Code`フィールドを含めます。ユーザーが二要素認証を有効にしていて、リクエストにコードが含まれていなかった場合は、`{"two_factor": true}`を返します。これにより、アプリは認証コードまたはリカバリコードの入力を求め、`code`を含めてリクエストを再送信できます。このコードは`auth.VerifyTwoFactor(r, user, form.Code)`を使用して検証します。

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
`auth.VerifyTwoFactor`は認証コードとリカバリコードの両方を確認し、コードを使用済みとしてマークし、Webチャレンジと同じ1分あたり5回の試行制限を適用します。認証情報またはコードが無効な場合は`422`バリデーションエラーが返され、試行回数が多すぎる場合は`429`が返されます。アプリがトークンを受け取ったら、デバイスのセキュアストレージに保存し、以降のリクエストで[bearer token](#protecting-routes)として送信します。

<a name="logging-out"></a>
<!-- ### Logging out -->
### Logging out

<!-- When a user logs out on their phone, revoke only the token the phone sent. In the handler for a protected `DELETE /tokens/current` API route, retrieve the current token with `auth.CurrentToken(r)`: -->
ユーザーが携帯電話でログアウトするときは、その携帯電話が送信したトークンだけを取り消します。保護された`DELETE /tokens/current` API ルートのハンドラで、`auth.CurrentToken(r)`を使って現在のトークンを取得します。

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
アプリはこれで、保持しているトークンを破棄できます。`auth.Logout(r)`の呼び出しはブラウザセッションを終了し、セッションを必要とするため、Web のログアウトルートで使用してください。

<a name="single-page-apps"></a>
<!-- ## Authenticating single-page apps -->
## Authenticating single-page apps

<!-- If you are building a single-page app, such as a Next.js, Nuxt.js, React, or Vue frontend, that communicates with a Laravel API, you don't need personal access tokens. Instead, you may authenticate your frontend using Laravel's built-in cookie-based session authentication, which provides [CSRF protection](csrf.md) and keeps authentication credentials out of browser storage. -->
Next.js、Nuxt.js、React、Vueなどのフロントエンドを使用し、Laravel APIと通信するシングルページアプリケーションを構築する場合、パーソナルアクセストークンは不要です。代わりに、Laravelに組み込まれたCookieベースのセッション認証を使ってフロントエンドを認証できます。この認証は[CSRF protection](csrf.md)を提供し、認証情報をブラウザのストレージに保存せずに済みます。

<!-- To allow your frontend's session cookies to authenticate requests to `routes/api.go`, set `m.StatefulAPI` to `true` in the `Middleware` function in `bootstrap/app.go`. If only your own frontend calls the API, you don't need to set `m.Tokens` or create the `personal_access_tokens` table: -->
フロントエンドのセッションCookieを使って`routes/api.go`へのリクエストを認証できるようにするには、`bootstrap/app.go`の`Middleware`関数で`m.StatefulAPI`を`true`に設定します。自分のフロントエンドだけがAPIを呼び出す場合、`m.Tokens`の設定や`personal_access_tokens`テーブルの作成は不要です。

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Web.Append(auth.Session[models.User]{})
	m.StatefulAPI = true
},
```

<!-- Sign users in through your usual [login route](authentication.md#attempting-a-login) and protect your API routes with `auth.Authenticate`. If a user's session expires, protected API routes return a `401` response so your frontend can redirect them to your login page. -->
通常の[login route](authentication.md#attempting-a-login)を通じてユーザーをログインさせ、APIルートを`auth.Authenticate`で保護します。ユーザーのセッションが期限切れになると、保護されたAPIルートは`401`レスポンスを返すため、フロントエンドでユーザーをログインページにリダイレクトできます。

<a name="spa-logging-in"></a>
<!-- ### Logging in and CSRF protection -->
### Logging in and CSRF protection

<!-- If your frontend is served separately from Laravel rather than rendered by a Laravel `web` route, the browser won't have a CSRF cookie yet when it posts to your login route. Add a `GET` route in `routes/web.go` that your frontend can call first to receive the `XSRF-TOKEN` cookie: -->
フロントエンドがLaravelの`web`ルートでレンダリングされるのではなく、Laravelとは別に提供されている場合、ログインルートにPOSTする時点では、ブラウザはまだCSRF Cookieを持っていません。フロントエンドが最初に呼び出して`XSRF-TOKEN` Cookieを受け取れるように、`routes/web.go`に`GET`ルートを追加します。

```go
route.Get("/csrf-cookie", func(*web.Request) *web.Response {
	return web.NoContent()
})
```

<!-- Configure your HTTP client to include cookies and send the URL-decoded `XSRF-TOKEN` cookie value in the `X-XSRF-TOKEN` header on state-changing requests. Using `fetch`, request the CSRF cookie before posting your login credentials, then include `credentials: 'include'` on your API requests: -->
HTTPクライアントがCookieを含め、状態を変更するリクエストの`X-XSRF-TOKEN`ヘッダにURLデコードした`XSRF-TOKEN` Cookieの値を送信するように設定します。`fetch`を使い、ログイン認証情報をPOSTする前にCSRF Cookieをリクエストしてから、APIリクエストに`credentials: 'include'`を含めます。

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
フロントエンドとAPIが同じオリジンを共有する場合、セッションCookieのドメインは未設定のままにできます。`app.example.com`から`api.example.com`を呼び出す場合など、フロントエンドが別のサブドメインにある場合は、`.env`で`SESSION_DOMAIN=.example.com`を設定してサブドメイン間でCookieを共有します。

<!-- In `bootstrap/app.go`, allow the exact frontend origin, set `AllowCredentials` to `true`, and include your login, logout, and `/csrf-cookie` routes in your [CORS paths](routing.md#cors) along with `api/*`: -->
`bootstrap/app.go`でフロントエンドの正確なオリジンを許可し、`AllowCredentials`を`true`に設定して、ログイン、ログアウト、`/csrf-cookie`の各ルートを`api/*`とともに[CORS paths](routing.md#cors)に含めます。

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
> Cookieは、自分が管理するサブドメイン間でのみ共有してください。該当するすべてのサブドメインがセッションCookieを受け取ります。共有ホスティングでは、所有するドメインを使用するか、アプリケーションとAPIの両方を同じホストから提供してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test which routes a token with specific scopes may call, use `ActingAs` with `WithScopes` in a [feature test](testing.md). The test doesn't need to create a token: -->
特定のスコープを持つトークンで呼び出せるルートをテストするには、[feature test](testing.md)内で`ActingAs`と`WithScopes`を使用します。テストでトークンを作成する必要はありません。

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
`WithScopes`がない場合、ユーザーにはすべてのスコープが付与されます。
