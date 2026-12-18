<!-- # Upgrade guide -->
# Upgrade guide

<!-- This guide records breaking API changes, default behavior changes, and notable migrations between releases of Laravel for Go (`go.laravel.com`). -->
このガイドでは、Laravel for Go (`go.laravel.com`) のリリース間における破壊的なAPI変更、デフォルト動作の変更、および主な移行事項を記録しています。

<!-- When upgrading across multiple versions, apply each version section between your previous version and your target version in order from oldest to newest. -->
複数のバージョンをまたいでアップグレードする場合は、以前のバージョンから対象のバージョンまでの各バージョンのセクションを、古いものから新しいものへ順に適用してください。

---

<a name="v0-3-0"></a>
<!-- ## v0.3.0 -->
## v0.3.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### CSRF token mismatches return `403` with `middleware.ErrCSRFTokenMismatch` -->
#### CSRF token mismatches return `403` with `middleware.ErrCSRFTokenMismatch`

<!-- `middleware.ValidateCSRFToken` now rejects missing or mismatched CSRF tokens with `403 Forbidden`, `middleware.ErrCSRFTokenMismatch`, and an `X-CSRF-Error: token-mismatch` response header instead of the non-standard `419 Page Expired` status code. The built-in `419` "Page Expired" reason phrase override has also been removed because IETF `draft-ietf-httpbis-pre-denied` assigns `419` to `Purpose Declined`. -->
`middleware.ValidateCSRFToken`は、CSRFトークンが存在しないか一致しない場合、非標準のステータスコード`419 Page Expired`ではなく、`403 Forbidden`、`middleware.ErrCSRFTokenMismatch`、および`X-CSRF-Error: token-mismatch`レスポンスヘッダを返してリクエストを拒否するようになりました。また、IETFの`draft-ietf-httpbis-pre-denied`では`419`が`Purpose Declined`に割り当てられているため、組み込みの`419`「Page Expired」理由フレーズのオーバーライドも削除されました。

<!-- **What to search for:** `419` and `Page Expired` across `bootstrap/`, `handlers/`, and `tests/`. -->
**検索対象:** `bootstrap/`、`handlers/`、`tests/`内の`419`と`Page Expired`。

<!-- If you handle expired Inertia forms in `bootstrap/app.go`, match `middleware.ErrCSRFTokenMismatch` with `errors.Is` in `Errors.Render` (or `Errors.Respond`) instead of checking `res.Status == 419` so other `403` responses, such as authorization denials, are not redirected: -->
`bootstrap/app.go`で期限切れのInertiaフォームを処理している場合は、`res.Status == 419`を確認する代わりに、`Errors.Render`（または`Errors.Respond`）内で`errors.Is`を使って`middleware.ErrCSRFTokenMismatch`に一致するかを確認してください。これにより、認可の拒否など、他の`403`レスポンスがリダイレクトされなくなります。

```go
func renderError(r *web.Request, err error) *web.Response {
	if errors.Is(err, middleware.ErrCSRFTokenMismatch) && r.Header.Get("X-Inertia") != "" {
		return web.Back().
			WithStatus(http.StatusSeeOther).
			With("status", "The page expired. Please try again.")
	}

	return nil
}
```

<!-- Frontend code that checked for `status === 419` (such as an Inertia `httpException` listener or `fetch` handler) should check the `X-CSRF-Error` response header (`headers["x-csrf-error"] === "token-mismatch"`) instead. -->
`status === 419`を確認していたフロントエンドコード（Inertiaの`httpException`リスナや`fetch`ハンドラなど）では、代わりに`X-CSRF-Error`レスポンスヘッダ（`headers["x-csrf-error"] === "token-mismatch"`）を確認してください。

---

<!-- #### Maintenance mode has been removed -->
#### Maintenance mode has been removed

<!-- Laravel no longer has a maintenance mode. The `down` and `up` commands, `laravel.IsDownForMaintenance`, and `middleware.PreventRequestsDuringMaintenance` have been removed, and the default global middleware no longer reads the down file on every request. -->
Laravelのメンテナンスモードは廃止されました。`down`および`up`コマンド、`laravel.IsDownForMaintenance`、`middleware.PreventRequestsDuringMaintenance`が削除され、デフォルトのグローバルミドルウェアはリクエストごとにdownファイルを読み取らなくなりました。

<!-- **What to search for:** `IsDownForMaintenance`, `PreventRequestsDuringMaintenance`, and `down` or `up` commands in deploy scripts and CI. -->
**検索対象:** `IsDownForMaintenance`、`PreventRequestsDuringMaintenance`、およびデプロイスクリプトとCI内の`down`または`up`コマンド。

<!-- Remove `middleware.PreventRequestsDuringMaintenance{}` if you listed it in your own middleware stack, and remove `down` and `up` from your deploy scripts. To take an application offline during a deploy, use your load balancer or hosting platform instead. -->
独自のミドルウェアスタックに`middleware.PreventRequestsDuringMaintenance{}`を登録している場合は削除し、デプロイスクリプトから`down`と`up`を削除してください。デプロイ中にアプリケーションをオフラインにするには、代わりにロードバランサまたはホスティングプラットフォームを使用してください。

---

<!-- #### Your user type implements `auth.Authenticatable` -->
#### Your user type implements `auth.Authenticatable`

<!-- Authentication no longer reads your user type's `ID`, `Password`, `RememberToken`, `Email`, and `EmailVerifiedAt` fields by name. Your user type implements `auth.Authenticatable` instead, and `auth.MustVerifyEmail` if it uses [email verification](verification.md). The compiler now checks these methods wherever authentication logs a user in, so a user type that lacks one stops the build rather than panicking at the first login. `auth.RequireVerifiedEmail` is the exception: it checks for `auth.MustVerifyEmail` when a logged-in user reaches it, and panics if the type lacks it. -->
認証処理では、ユーザー型の`ID`、`Password`、`RememberToken`、`Email`、`EmailVerifiedAt`フィールドを名前で読み取らなくなりました。代わりに、ユーザー型は`auth.Authenticatable`を実装し、[email verification](verification.md)を使用する場合は`auth.MustVerifyEmail`も実装します。コンパイラは、認証処理でユーザーをログインさせるすべての箇所でこれらのメソッドをチェックするようになりました。そのため、いずれかのメソッドがないユーザー型では、最初のログイン時にパニックになるのではなく、ビルドが停止します。`auth.RequireVerifiedEmail`は例外です。ログイン済みのユーザーがそこに到達したときに`auth.MustVerifyEmail`をチェックし、型にそれがなければパニックになります。

<!-- **What to search for:** the user type passed to `auth.Session`, `auth.ModelUsers`, and `laravel.Users`, usually `models.User`. -->
**検索対象:** `auth.Session`、`auth.ModelUsers`、`laravel.Users`に渡されるユーザー型。通常は`models.User`です。

<!-- Add these methods to `models/user.go`, and import `strconv`: -->
`models/user.go`に次のメソッドを追加し、`strconv`をインポートします。

```go
func (u User) AuthIdentifier() string {
	return strconv.FormatInt(u.ID, 10)
}

func (u User) AuthPassword() string {
	return u.Password
}

func (u User) AuthRememberToken() string {
	if u.RememberToken == nil {
		return ""
	}

	return *u.RememberToken
}
```

<!-- If your application uses email verification, also implement `auth.MustVerifyEmail` on `User`: -->
アプリケーションでメールアドレスの確認を使用している場合は、`User`に`auth.MustVerifyEmail`も実装します。

```go
func (u User) HasVerifiedEmail() bool {
	return u.EmailVerifiedAt != nil
}

func (u User) EmailForVerification() string {
	return u.Email
}
```

<!-- Keep the value receivers. A pointer receiver doesn't satisfy the interface. If your `Password` is a `*string`, as it is for [social login](social-login.md), return `""` when it's nil. -->
値レシーバをそのまま使用してください。ポインタレシーバはインターフェースを満たしません。[social login](social-login.md)の場合のように`Password`が`*string`である場合は、nilのときに`""`を返します。

<!-- `AuthIdentifier` must return the same text for an ID as before, `fmt.Sprint` of the `ID` field, or existing sessions and remember cookies stop matching their users. `strconv.FormatInt` gives that text for an `int64` ID. -->
`AuthIdentifier`は、IDに対して従来と同じテキスト、つまり`ID`フィールドの`fmt.Sprint`を返す必要があります。そうしないと、既存のセッションとログイン状態を記憶するCookieがユーザーと一致しなくなります。`strconv.FormatInt`は、`int64`のIDに対してそのテキストを返します。

<!-- Laravel also no longer recognizes an `EmailVerified` bool field, or an `EmailVerifiedAt` of type `time.Time` or `sql.NullTime`. Whatever your fields are, `HasVerifiedEmail` now decides. -->
Laravelは、`EmailVerified`というboolフィールドや、`time.Time`型または`sql.NullTime`型の`EmailVerifiedAt`も認識しなくなりました。フィールドがどのようなものであっても、現在は`HasVerifiedEmail`が判定します。

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **Fallbacks handle only `GET` and `HEAD`.** Any other request to an unknown path, such as a form posted to a page that doesn't exist, now gets a `404` without running the fallback or its middleware, so it no longer gets a `403` from `ValidateCSRFToken`. Under the API prefix, that `404` is JSON. If a fallback must accept other methods, such as one that forwards requests to another application, register it with `route.Any("/{path...}", ..)` instead.
- **Mounted storage disks are regular routes.** `route:list` now shows each mounted local disk as `GET|HEAD|PUT /storage/{path...}` instead of an `ANY` fallback. The route names, such as `storage.public`, don't change.
- **Remove the CSRF workaround on the web fallback (optional).** If you added `.Without(middleware.ValidateCSRFToken{})` to the fallback in `routes/web.go`, remove it:
-->
- **フォールバックは`GET`と`HEAD`のみを処理します。** 存在しないページへのフォーム送信など、不明なパスへのその他のリクエストには、フォールバックやそのミドルウェアを実行せずに`404`が返されるようになりました。そのため、`ValidateCSRFToken`から`403`が返されることはなくなりました。APIプレフィックス以下では、その`404`はJSONです。リクエストを別のアプリケーションに転送するフォールバックなど、他のメソッドを受け付ける必要がある場合は、代わりに`route.Any("/{path...}", ..)`で登録してください。
- **マウントされたストレージディスクは通常のルートです。** `route:list`には、マウントされた各ローカルディスクが`ANY`フォールバックではなく`GET|HEAD|PUT /storage/{path...}`として表示されるようになりました。`storage.public`などのルート名は変わりません。
- **WebフォールバックのCSRF回避策を削除します（任意）。** `routes/web.go`のフォールバックに`.Without(middleware.ValidateCSRFToken{})`を追加していた場合は、削除してください。

```go
// Before
route.Fallback(func(*web.Request) *web.Response {
	return web.Abort(http.StatusNotFound)
}).Without(middleware.ValidateCSRFToken{})

// After
route.Fallback(func(*web.Request) *web.Response {
	return web.Abort(http.StatusNotFound)
})
```

---

<a name="v0-2-0"></a>
<!-- ## v0.2.0 -->
## v0.2.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### `auth.Ability` and `auth.GuestAbility` receive `context.Context` -->
#### `auth.Ability` and `auth.GuestAbility` receive `context.Context`

<!-- `auth.Ability[U]` and `auth.GuestAbility[U]` in `go.laravel.com/auth` now receive `ctx context.Context` as their first parameter. `auth.Allows` and `auth.AuthorizeFor` also take `ctx` as their first argument. -->
`go.laravel.com/auth`の`auth.Ability[U]`と`auth.GuestAbility[U]`は、第1パラメータとして`ctx context.Context`を受け取るようになりました。`auth.Allows`と`auth.AuthorizeFor`も、第1引数として`ctx`を取ります。

<!-- **What to search for:** `auth.Ability`, `auth.GuestAbility`, `auth.Allows(`, `auth.AuthorizeFor(`. -->
**検索対象:** `auth.Ability`、`auth.GuestAbility`、`auth.Allows(`、`auth.AuthorizeFor(`。

```go
// Before
func UpdatePost(post *models.Post) auth.Ability[models.User] {
	return func(user *models.User) error {
		return auth.Allow(user.ID == post.UserID)
	}
}

func DeletePost(ctx context.Context, post *models.Post) auth.Ability[models.User] {
	return func(user *models.User) error {
		commented, err := model.Query[models.Comment]().WhereEq("post_id", post.ID).Exists(ctx)
		if err != nil {
			return err
		}

		return auth.Allow(user.ID == post.UserID && !commented)
	}
}

// Handlers and callers
auth.Authorize(r, policies.DeletePost(r, &post))
auth.AuthorizeFor(&team, policies.CreateProject())
auth.Allows(&team, policies.CreateProject())
```

```go
// After
func UpdatePost(post *models.Post) auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		return auth.Allow(user.ID == post.UserID)
	}
}

func DeletePost(post *models.Post) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		commented, err := model.Query[models.Comment]().WhereEq("post_id", post.ID).Exists(ctx)
		if err != nil {
			return err
		}

		return auth.Allow(user.ID == post.UserID && !commented)
	}
}

// Handlers and callers
auth.Authorize(r, policies.DeletePost(&post))
auth.AuthorizeFor(r, &team, policies.CreateProject())
auth.Allows(r, &team, policies.CreateProject())
```

<!-- Update any policy wrappers (such as `orAdmin`), direct ability invocations in tests (`policies.UpdatePost(&post)(t.Context(), &user)`), and policy snippets in `.agents/skills/auth-and-authorization/SKILL.md`. -->
ポリシーラッパー（`orAdmin`など）、テスト内でのアビリティの直接呼び出し（`policies.UpdatePost(&post)(t.Context(), &user)`）、および`.agents/skills/auth-and-authorization/SKILL.md`内のポリシースニペットを更新してください。

---

<!-- #### `channel.Private` and `channel.Presence` are typed to a user and reject guests automatically -->
#### `channel.Private` and `channel.Presence` are typed to a user and reject guests automatically

<!-- In `go.laravel.com/routing`, `channel.Private` and `channel.Presence` now accept callbacks that receive the authenticated user pointer (`*U`). Unauthenticated guests are rejected with `403 Forbidden` before the callback runs, so `user` is never `nil`. -->
`go.laravel.com/routing`では、`channel.Private`と`channel.Presence`が、認証済みユーザーのポインタ（`*U`）を受け取るコールバックを受け付けるようになりました。未認証のゲストはコールバックが実行される前に`403 Forbidden`で拒否されるため、`user`が`nil`になることはありません。

<!-- **What to search for:** `.Private(`, `.Presence(` in `routes/channels.go` and any packages calling `app.Channels`. -->
**検索対象:** `routes/channels.go`および`app.Channels`を呼び出すすべてのパッケージ内の`.Private(`、`.Presence(`。

```go
// Before
func Channels(channel *routing.Channels) {
	channel.Private("orders.{order}", func(r *web.Request) (bool, error) {
		user := r.User[models.User]()
		if user == nil {
			return false, nil
		}
		order, err := model.FromRoute[models.Order](r, "order")
		if err != nil {
			return false, err
		}

		return order.UserID == user.ID, nil
	})

	channel.Presence("teams.{team}", func(r *web.Request) (*broadcast.Member, error) {
		user := r.User[models.User]()
		if user == nil || strconv.FormatInt(user.TeamID, 10) != r.PathValue("team") {
			return nil, nil
		}

		return &broadcast.Member{ID: strconv.FormatInt(user.ID, 10)}, nil
	})
}
```

```go
// After
func Channels(channel *routing.Channels) {
	channel.Private("orders.{order}", func(r *web.Request, user *models.User) (bool, error) {
		order, err := model.FromRoute[models.Order](r, "order")
		if err != nil {
			return false, err
		}

		return order.UserID == user.ID, nil
	})

	channel.Presence("teams.{team}", func(r *web.Request, user *models.User) (*broadcast.Member, error) {
		if strconv.FormatInt(user.TeamID, 10) != r.PathValue("team") {
			return nil, nil
		}

		return &broadcast.Member{ID: strconv.FormatInt(user.ID, 10)}, nil
	})
}
```

<!-- If a channel authenticates without a typed user model (for example, a reusable package that doesn't know the application's user type, or a signed token), switch to `channel.PrivateRequest` or `channel.PresenceRequest`, which keep the `func(r *web.Request)` signature and leave guest checks to the callback. -->
チャネルが型付きユーザーモデルなしで認証する場合（たとえば、アプリケーションのユーザー型を知らない再利用可能なパッケージや、署名付きトークンの場合）は、`channel.PrivateRequest`または`channel.PresenceRequest`に切り替えてください。これらは`func(r *web.Request)`のシグネチャを維持し、ゲストのチェックをコールバックに委ねます。

---

<!-- #### Lazy `cache.Use`, `cache.Memo`, `cache.Lock`, and `cache.RestoreLock` -->
#### Lazy `cache.Use`, `cache.Memo`, `cache.Lock`, and `cache.RestoreLock`

<!-- In `go.laravel.com/cache`, store and lock selectors no longer take `ctx` up front, eliminating redundant context arguments: -->
`go.laravel.com/cache` では、ストアとロックのセレクターが最初に `ctx` を受け取らなくなり、冗長なコンテキスト引数が不要になりました:

<!--
- `cache.Named(ctx, name)` → `cache.Use(name)`
- `cache.Memo(ctx)` → `cache.Memo()`
- `cache.Lock(ctx, name, ttl)` → `cache.Lock(name, ttl)`
- `cache.RestoreLock(ctx, name, owner)` → `cache.RestoreLock(name, owner)`
- `cache.RestoreLock(ctx, name, "").ForceRelease(ctx)` → `cache.ForceReleaseLock(ctx, name)`
-->
- `cache.Named(ctx, name)` → `cache.Use(name)`
- `cache.Memo(ctx)` → `cache.Memo()`
- `cache.Lock(ctx, name, ttl)` → `cache.Lock(name, ttl)`
- `cache.RestoreLock(ctx, name, owner)` → `cache.RestoreLock(name, owner)`
- `cache.RestoreLock(ctx, name, "").ForceRelease(ctx)` → `cache.ForceReleaseLock(ctx, name)`

<!-- **What to search for:** `cache.Named(`, `cache.Memo(`, `cache.Lock(`, `cache.RestoreLock(`, `s.UseCache(`. -->
**検索対象:** `cache.Named(`, `cache.Memo(`, `cache.Lock(`, `cache.RestoreLock(`, `s.UseCache(`。

```go
// Before
reports := cache.Named(r, "database")
total, err := reports.Remember[int](r, "reports:total", time.Hour, countOrders)

theme, ok, err := cache.Memo(r).Get[string](r, "settings:theme")
acquired, err := cache.Lock(r, "reports", 10*time.Second).Run(r, generateReport)
_, err = cache.RestoreLock(ctx, "processing", j.Owner).Release(ctx)
err = cache.RestoreLock(r, "processing", "").ForceRelease(r)
s.UseCache(cache.Named(ctx, "database"))
```

```go
// After
reports := cache.Use("database")
total, err := reports.Remember(r, "reports:total", time.Hour, countOrders)

theme, ok, err := cache.Memo().Get[string](r, "settings:theme")
acquired, err := cache.Lock("reports", 10*time.Second).Run(r, generateReport)
_, err = cache.RestoreLock("processing", j.Owner).Release(ctx)
err = cache.ForceReleaseLock(r, "processing")
s.UseCache(cache.Use("database"))
```

---

<!-- #### `storage.Stat` replaces `Disk.Metadata`, plus top-level `storage.Build` -->
#### `storage.Stat` replaces `Disk.Metadata`, plus top-level `storage.Build`

<!-- In `go.laravel.com/storage`, `Disk.Metadata` has been renamed to `Disk.Stat`, and top-level `storage.Stat` and `storage.Build` helpers have been added. -->
`go.laravel.com/storage` では、`Disk.Metadata` が `Disk.Stat` に名前変更され、トップレベルのヘルパー `storage.Stat` と `storage.Build` が追加されました。

<!-- **What to search for:** `.Metadata(`, `storage.From(`, `storage.Build`. -->
**検索対象:** `.Metadata(`, `storage.From(`, `storage.Build`。

```go
// Before
meta, err := storage.From(r).Metadata(r, "reports/monthly.csv")
diskMeta, err := storage.Use("s3").Metadata(r, "reports/monthly.csv")
imports, err := storage.From(ctx).Build(config.LocalDisk{Root: "/var/imports"})
```

```go
// After
meta, err := storage.Stat(r, "reports/monthly.csv")
diskMeta, err := storage.Use("s3").Stat(r, "reports/monthly.csv")
imports, err := storage.Build(ctx, config.LocalDisk{Root: "/var/imports"})
```

---

<!-- #### `db.Writer` returns `context.Context` -->
#### `db.Writer` returns `context.Context`

<!-- In `go.laravel.com/db`, `db.Writer(ctx)` now returns a `context.Context` bound to the connection's primary writer (matching `db.Connection` and `db.Outside`) instead of `*db.DB`. -->
`go.laravel.com/db` では、`db.Writer(ctx)` が `*db.DB` の代わりに、接続のプライマリライターに紐づいた `context.Context` を返すようになりました（`db.Connection` および `db.Outside` と同様）。

<!-- **What to search for:** `db.Writer(`. -->
**検索対象:** `db.Writer(`。

```go
// Before
post, err := db.Table("posts").On(db.Writer(r)).Find[models.Post](r, id)
```

```go
// After
post, err := db.Table("posts").Find[models.Post](db.Writer(r), id)
// Also works with models and raw queries:
post, err := model.Find[models.Post](db.Writer(r), id)
```

<!-- If you need the `*db.DB` writer handle directly, call `db.From(r).Writer()`. -->
`*db.DB` のライターハンドルが直接必要な場合は、`db.From(r).Writer()` を呼び出してください。

---

<!-- #### `redis.From` returns the default client; `redis.Manager` replaces the registry getter -->
#### `redis.From` returns the default client; `redis.Manager` replaces the registry getter

<!-- In `go.laravel.com/redis`, `redis.Default(ctx)` has been removed and `redis.From(ctx)` now returns the default `redis.Client`. Dynamic connection registration (`Add` and `Remove`) moved to `redis.Manager(ctx)`. -->
`go.laravel.com/redis`では、`redis.Default(ctx)`が削除され、`redis.From(ctx)`はデフォルトの`redis.Client`を返すようになりました。動的な接続登録（`Add`と`Remove`）は`redis.Manager(ctx)`に移動しました。

<!-- **What to search for:** `redis.Default(`, `redis.From(`. -->
**検索対象:** `redis.Default(`, `redis.From(`.

```go
// Before
views, err := redis.Default(r).Incr(r, "post:42:views").Result()
redis.From(ctx).Add("team:"+team.Slug, config.RedisConnection{URL: team.RedisURL})
err = redis.From(ctx).Remove("team:" + team.Slug)
```

```go
// After
views, err := redis.From(r).Incr(r, "post:42:views").Result()
redis.Manager(ctx).Add("team:"+team.Slug, config.RedisConnection{URL: team.RedisURL})
err = redis.Manager(ctx).Remove("team:" + team.Slug)
```

---

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **Sticky database connections default to `true`.** Requests, console commands, and jobs that write to a database connection with read replicas now automatically read from the primary for the rest of that unit of work. Set `DB_STICKY=false` (or `Sticky: config.NeverSticky` on a named `config.Connection`) if your application intentionally relies on non-sticky reads.
- **Trusted proxies `"*"` trusts only the immediate calling proxy.** `TRUSTED_PROXIES="*"` now trusts only the direct peer (`RemoteAddr`) rather than every hop in `X-Forwarded-For`. If your application sits behind multiple proxies, configure their IPs or CIDRs explicitly.
- **Inline rules on `r.ValidateInto`, `r.ValidateInInto`, and `r.QueryInto` (optional).** You may now pass `rule.Field(...)` arguments directly to `r.ValidateInto(&form, rules...)`, `r.ValidateInInto(bag, &form, rules...)`, and `r.QueryInto(&q, rules...)`, removing the need for single-use form structs with unexported fields when passing handler-loaded state into validation rules.
-->
- **データベース接続のスティッキー設定のデフォルトは`true`です。** リードレプリカを持つデータベース接続に書き込みを行うリクエスト、コンソールコマンド、ジョブは、その作業単位の残りの処理で、自動的にプライマリから読み取るようになりました。アプリケーションが意図的に非スティッキーな読み取りに依存している場合は、`DB_STICKY=false`（または名前付きの`config.Connection`で`Sticky: config.NeverSticky`）を設定してください。
- **信頼済みプロキシの`"*"`は、直接呼び出してきたプロキシのみを信頼します。** `TRUSTED_PROXIES="*"`は、`X-Forwarded-For`内のすべてのホップではなく、直接の接続相手（`RemoteAddr`）のみを信頼するようになりました。アプリケーションが複数のプロキシの背後にある場合は、それらのIPアドレスまたはCIDRを明示的に設定してください。
- **`r.ValidateInto`、`r.ValidateInInto`、`r.QueryInto`でのインラインルール（任意）。** `rule.Field(...)`引数を`r.ValidateInto(&form, rules...)`、`r.ValidateInInto(bag, &form, rules...)`、`r.QueryInto(&q, rules...)`に直接渡せるようになり、ハンドラーで読み込んだ状態をバリデーションルールに渡す際に、非公開フィールドを持つ使い捨てのフォーム構造体を用意する必要がなくなりました。
