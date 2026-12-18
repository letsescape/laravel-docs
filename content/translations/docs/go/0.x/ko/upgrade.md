<!-- # Upgrade guide -->
# Upgrade guide

<!-- This guide records breaking API changes, default behavior changes, and notable migrations between releases of Laravel for Go (`go.laravel.com`). -->
이 가이드는 Laravel for Go(`go.laravel.com`) 릴리스 간의 호환성을 깨뜨리는 API 변경 사항, 기본 동작 변경 사항, 주요 마이그레이션을 기록합니다.

<!-- When upgrading across multiple versions, apply each version section between your previous version and your target version in order from oldest to newest. -->
여러 버전에 걸쳐 업그레이드할 때는 이전 버전과 대상 버전 사이의 각 버전 섹션을 오래된 버전부터 최신 버전 순서로 적용하세요.

---

<a name="v0-3-0"></a>
<!-- ## v0.3.0 -->
## v0.3.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### CSRF token mismatches return `403` with `middleware.ErrCSRFTokenMismatch` -->
#### CSRF token mismatches return `403` with `middleware.ErrCSRFTokenMismatch`

<!-- `middleware.ValidateCSRFToken` now rejects missing or mismatched CSRF tokens with `403 Forbidden`, `middleware.ErrCSRFTokenMismatch`, and an `X-CSRF-Error: token-mismatch` response header instead of the non-standard `419 Page Expired` status code. The built-in `419` "Page Expired" reason phrase override has also been removed because IETF `draft-ietf-httpbis-pre-denied` assigns `419` to `Purpose Declined`. -->
이제 `middleware.ValidateCSRFToken`는 CSRF 토큰이 없거나 일치하지 않으면 비표준 상태 코드인 `419 Page Expired` 대신 `403 Forbidden`, `middleware.ErrCSRFTokenMismatch`, `X-CSRF-Error: token-mismatch` 응답 헤더를 반환하며 요청을 거부합니다. IETF의 `draft-ietf-httpbis-pre-denied`가 `419`을 `Purpose Declined`에 할당하므로 기본 제공되는 `419` "Page Expired" 사유 구문 재정의도 제거되었습니다.

<!-- **What to search for:** `419` and `Page Expired` across `bootstrap/`, `handlers/`, and `tests/`. -->
**검색할 항목:** `bootstrap/`, `handlers/`, `tests/` 전체에서 `419` 및 `Page Expired`.

<!-- If you handle expired Inertia forms in `bootstrap/app.go`, match `middleware.ErrCSRFTokenMismatch` with `errors.Is` in `Errors.Render` (or `Errors.Respond`) instead of checking `res.Status == 419` so other `403` responses, such as authorization denials, are not redirected: -->
`bootstrap/app.go`에서 만료된 Inertia 폼을 처리한다면, 인가 거부와 같은 다른 `403` 응답이 리디렉션되지 않도록 `res.Status == 419`를 확인하는 대신 `Errors.Render`(또는 `Errors.Respond`)에서 `errors.Is`를 사용해 `middleware.ErrCSRFTokenMismatch`과 일치하는지 확인합니다:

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
`status === 419`을 확인하던 프런트엔드 코드(Inertia `httpException` 리스너 또는 `fetch` 핸들러 등)는 대신 `X-CSRF-Error` 응답 헤더(`headers["x-csrf-error"] === "token-mismatch"`)를 확인해야 합니다.

---

<!-- #### Maintenance mode has been removed -->
#### Maintenance mode has been removed

<!-- Laravel no longer has a maintenance mode. The `down` and `up` commands, `laravel.IsDownForMaintenance`, and `middleware.PreventRequestsDuringMaintenance` have been removed, and the default global middleware no longer reads the down file on every request. -->
Laravel에 더 이상 유지보수 모드가 없습니다. `down` 및 `up` 명령어, `laravel.IsDownForMaintenance`, `middleware.PreventRequestsDuringMaintenance`이 제거되었으며, 기본 전역 미들웨어는 더 이상 요청마다 down 파일을 읽지 않습니다.

<!-- **What to search for:** `IsDownForMaintenance`, `PreventRequestsDuringMaintenance`, and `down` or `up` commands in deploy scripts and CI. -->
**검색할 항목:** `IsDownForMaintenance`, `PreventRequestsDuringMaintenance` 및 배포 스크립트와 CI의 `down` 또는 `up` 명령어.

<!-- Remove `middleware.PreventRequestsDuringMaintenance{}` if you listed it in your own middleware stack, and remove `down` and `up` from your deploy scripts. To take an application offline during a deploy, use your load balancer or hosting platform instead. -->
직접 구성한 미들웨어 스택에 `middleware.PreventRequestsDuringMaintenance{}`을 추가했다면 이를 제거하고, 배포 스크립트에서 `down` 및 `up`를 제거합니다. 배포 중에 애플리케이션을 오프라인으로 전환하려면 대신 로드 밸런서나 호스팅 플랫폼을 사용합니다.

---

<!-- #### Your user type implements `auth.Authenticatable` -->
#### Your user type implements `auth.Authenticatable`

<!-- Authentication no longer reads your user type's `ID`, `Password`, `RememberToken`, `Email`, and `EmailVerifiedAt` fields by name. Your user type implements `auth.Authenticatable` instead, and `auth.MustVerifyEmail` if it uses [email verification](verification.md). The compiler now checks these methods wherever authentication logs a user in, so a user type that lacks one stops the build rather than panicking at the first login. `auth.RequireVerifiedEmail` is the exception: it checks for `auth.MustVerifyEmail` when a logged-in user reaches it, and panics if the type lacks it. -->
인증은 더 이상 사용자 타입의 `ID`, `Password`, `RememberToken`, `Email`, `EmailVerifiedAt` 필드를 이름으로 읽지 않습니다. 대신 사용자 타입은 `auth.Authenticatable`를 구현하고, [email verification](verification.md)을 사용하는 경우 `auth.MustVerifyEmail`도 구현합니다. 이제 컴파일러가 인증 과정에서 사용자를 로그인시키는 모든 위치에서 이 메서드들을 검사하므로, 메서드가 하나라도 없는 사용자 타입은 첫 로그인 시 패닉을 일으키는 대신 빌드를 중단시킵니다. `auth.RequireVerifiedEmail`은 예외입니다. 로그인한 사용자가 여기에 도달하면 `auth.MustVerifyEmail`의 존재를 확인하고, 타입에 해당 항목이 없으면 패닉을 일으킵니다.

<!-- **What to search for:** the user type passed to `auth.Session`, `auth.ModelUsers`, and `laravel.Users`, usually `models.User`. -->
**검색 대상:** `auth.Session`, `auth.ModelUsers`, `laravel.Users`에 전달되는 사용자 타입으로, 보통 `models.User`입니다.

<!-- Add these methods to `models/user.go`, and import `strconv`: -->
`models/user.go`에 다음 메서드를 추가하고 `strconv`을 임포트합니다:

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
애플리케이션에서 이메일 인증을 사용하는 경우 `User`에 `auth.MustVerifyEmail`도 구현합니다:

```go
func (u User) HasVerifiedEmail() bool {
	return u.EmailVerifiedAt != nil
}

func (u User) EmailForVerification() string {
	return u.Email
}
```

<!-- Keep the value receivers. A pointer receiver doesn't satisfy the interface. If your `Password` is a `*string`, as it is for [social login](social-login.md), return `""` when it's nil. -->
값 리시버를 그대로 유지합니다. 포인터 리시버는 인터페이스를 충족하지 않습니다. [social login](social-login.md)에서와 같이 `Password`이 `*string`인 경우, nil이면 `""`을 반환합니다.

<!-- `AuthIdentifier` must return the same text for an ID as before, `fmt.Sprint` of the `ID` field, or existing sessions and remember cookies stop matching their users. `strconv.FormatInt` gives that text for an `int64` ID. -->
`AuthIdentifier`은 ID에 대해 이전과 동일한 텍스트인 `ID` 필드의 `fmt.Sprint`을 반환해야 합니다. 그렇지 않으면 기존 세션과 로그인 유지 쿠키가 해당 사용자와 더 이상 일치하지 않습니다. `strconv.FormatInt`은 `int64` ID에 대해 해당 텍스트를 반환합니다.

<!-- Laravel also no longer recognizes an `EmailVerified` bool field, or an `EmailVerifiedAt` of type `time.Time` or `sql.NullTime`. Whatever your fields are, `HasVerifiedEmail` now decides. -->
Laravel은 `EmailVerified` bool 필드나 `time.Time` 또는 `sql.NullTime` 타입의 `EmailVerifiedAt`도 더 이상 인식하지 않습니다. 어떤 필드를 사용하든 이제 `HasVerifiedEmail`이 결정합니다.

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **Fallbacks handle only `GET` and `HEAD`.** Any other request to an unknown path, such as a form posted to a page that doesn't exist, now gets a `404` without running the fallback or its middleware, so it no longer gets a `403` from `ValidateCSRFToken`. Under the API prefix, that `404` is JSON. If a fallback must accept other methods, such as one that forwards requests to another application, register it with `route.Any("/{path...}", ..)` instead.
- **Mounted storage disks are regular routes.** `route:list` now shows each mounted local disk as `GET|HEAD|PUT /storage/{path...}` instead of an `ANY` fallback. The route names, such as `storage.public`, don't change.
- **Remove the CSRF workaround on the web fallback (optional).** If you added `.Without(middleware.ValidateCSRFToken{})` to the fallback in `routes/web.go`, remove it:
-->
- **폴백은 `GET`과 `HEAD`만 처리합니다.** 존재하지 않는 페이지에 폼을 전송하는 경우처럼 알 수 없는 경로에 대한 그 밖의 요청은 이제 폴백이나 그 미들웨어를 실행하지 않고 `404`를 반환하므로, 더 이상 `ValidateCSRFToken`에서 `403`을 받지 않습니다. API 접두사 아래에서는 해당 `404`가 JSON입니다. 요청을 다른 애플리케이션으로 전달하는 폴백처럼 다른 메서드도 허용해야 한다면 대신 `route.Any("/{path...}", ..)`으로 등록합니다.
- **마운트된 스토리지 디스크는 일반 라우트입니다.** 이제 `route:list`은 마운트된 각 로컬 디스크를 `ANY` 폴백이 아닌 `GET|HEAD|PUT /storage/{path...}`로 표시합니다. `storage.public`과 같은 라우트 이름은 변경되지 않습니다.
- **웹 폴백의 CSRF 우회 방법을 제거합니다(선택 사항).** `routes/web.go`의 폴백에 `.Without(middleware.ValidateCSRFToken{})`을 추가했다면 제거합니다:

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
`go.laravel.com/auth`의 `auth.Ability[U]` 및 `auth.GuestAbility[U]`은 이제 첫 번째 매개변수로 `ctx context.Context`을 받습니다. `auth.Allows` 및 `auth.AuthorizeFor`도 첫 번째 인수로 `ctx`을 받습니다.

<!-- **What to search for:** `auth.Ability`, `auth.GuestAbility`, `auth.Allows(`, `auth.AuthorizeFor(`. -->
**검색할 항목:** `auth.Ability`, `auth.GuestAbility`, `auth.Allows(`, `auth.AuthorizeFor(`.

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
모든 정책 래퍼(예: `orAdmin`), 테스트에서의 직접적인 ability 호출(`policies.UpdatePost(&post)(t.Context(), &user)`), `.agents/skills/auth-and-authorization/SKILL.md`의 정책 코드 조각을 업데이트하세요.

---

<!-- #### `channel.Private` and `channel.Presence` are typed to a user and reject guests automatically -->
#### `channel.Private` and `channel.Presence` are typed to a user and reject guests automatically

<!-- In `go.laravel.com/routing`, `channel.Private` and `channel.Presence` now accept callbacks that receive the authenticated user pointer (`*U`). Unauthenticated guests are rejected with `403 Forbidden` before the callback runs, so `user` is never `nil`. -->
`go.laravel.com/routing`에서 `channel.Private` 및 `channel.Presence`는 이제 인증된 사용자 포인터(`*U`)를 받는 콜백을 허용합니다. 인증되지 않은 게스트는 콜백이 실행되기 전에 `403 Forbidden`으로 거부되므로 `user`는 절대 `nil`이 아닙니다.

<!-- **What to search for:** `.Private(`, `.Presence(` in `routes/channels.go` and any packages calling `app.Channels`. -->
**검색할 항목:** `routes/channels.go` 및 `app.Channels`을 호출하는 모든 패키지의 `.Private(`, `.Presence(`.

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
채널이 타입이 지정된 사용자 모델 없이 인증하는 경우(예: 애플리케이션의 사용자 타입을 모르는 재사용 가능한 패키지 또는 서명된 토큰), `channel.PrivateRequest` 또는 `channel.PresenceRequest`로 전환하세요. 이들은 `func(r *web.Request)` 시그니처를 유지하고 게스트 확인을 콜백에 맡깁니다.

---

<!-- #### Lazy `cache.Use`, `cache.Memo`, `cache.Lock`, and `cache.RestoreLock` -->
#### Lazy `cache.Use`, `cache.Memo`, `cache.Lock`, and `cache.RestoreLock`

<!-- In `go.laravel.com/cache`, store and lock selectors no longer take `ctx` up front, eliminating redundant context arguments: -->
`go.laravel.com/cache`에서 저장소 및 잠금 선택자는 더 이상 `ctx`를 미리 받지 않으므로 중복 컨텍스트 인수가 제거됩니다:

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
**검색할 항목:** `cache.Named(`, `cache.Memo(`, `cache.Lock(`, `cache.RestoreLock(`, `s.UseCache(`.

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
`go.laravel.com/storage`에서 `Disk.Metadata`의 이름이 `Disk.Stat`로 변경되었으며, 최상위 `storage.Stat` 및 `storage.Build` 헬퍼가 추가되었습니다.

<!-- **What to search for:** `.Metadata(`, `storage.From(`, `storage.Build`. -->
**검색할 항목:** `.Metadata(`, `storage.From(`, `storage.Build`.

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
`go.laravel.com/db`에서 `db.Writer(ctx)`는 이제 `*db.DB` 대신 연결의 기본 writer에 바인딩된 `context.Context`를 반환합니다(`db.Connection` 및 `db.Outside`와 동일).

<!-- **What to search for:** `db.Writer(`. -->
**검색할 항목:** `db.Writer(`.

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
`*db.DB` writer 핸들이 직접 필요하면 `db.From(r).Writer()`를 호출하세요.

---

<!-- #### `redis.From` returns the default client; `redis.Manager` replaces the registry getter -->
#### `redis.From` returns the default client; `redis.Manager` replaces the registry getter

<!-- In `go.laravel.com/redis`, `redis.Default(ctx)` has been removed and `redis.From(ctx)` now returns the default `redis.Client`. Dynamic connection registration (`Add` and `Remove`) moved to `redis.Manager(ctx)`. -->
`go.laravel.com/redis`에서 `redis.Default(ctx)`이 제거되었으며, 이제 `redis.From(ctx)`는 기본 `redis.Client`를 반환합니다. 동적 연결 등록(`Add` 및 `Remove`)은 `redis.Manager(ctx)`로 이동했습니다.

<!-- **What to search for:** `redis.Default(`, `redis.From(`. -->
**검색할 항목:** `redis.Default(`, `redis.From(`.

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
- **고정 데이터베이스 연결의 기본값은 `true`입니다.** 읽기 복제본이 있는 데이터베이스 연결에 쓰기를 수행하는 요청, 콘솔 명령, 작업은 이제 해당 작업 단위의 나머지 기간 동안 자동으로 프라이머리에서 읽습니다. 애플리케이션이 의도적으로 비고정 읽기에 의존하는 경우 `DB_STICKY=false`(또는 이름이 지정된 `config.Connection`의 `Sticky: config.NeverSticky`)을 설정하세요.
- **신뢰할 수 있는 프록시 `"*"`는 바로 앞에서 호출하는 프록시만 신뢰합니다.** 이제 `TRUSTED_PROXIES="*"`는 `X-Forwarded-For`의 모든 홉이 아닌 직접 연결된 피어(`RemoteAddr`)만 신뢰합니다. 애플리케이션이 여러 프록시 뒤에 있는 경우 해당 프록시의 IP 또는 CIDR을 명시적으로 구성하세요.
- **`r.ValidateInto`, `r.ValidateInInto` 및 `r.QueryInto`의 인라인 규칙(선택 사항).** 이제 `rule.Field(...)` 인수를 `r.ValidateInto(&form, rules...)`, `r.ValidateInInto(bag, &form, rules...)` 및 `r.QueryInto(&q, rules...)`에 직접 전달할 수 있으므로, 핸들러에서 로드한 상태를 유효성 검사 규칙에 전달할 때 비공개 필드가 있는 일회용 폼 구조체가 필요하지 않습니다.
