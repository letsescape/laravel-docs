<!-- # Upgrade guide -->
# Upgrade guide

<!-- This guide records breaking API changes, default behavior changes, and notable migrations between releases of Laravel for Go (`go.laravel.com`). -->
이 가이드는 Laravel for Go(`go.laravel.com`) 릴리스 간의 호환성을 깨뜨리는 API 변경 사항, 기본 동작 변경 사항, 주요 마이그레이션을 기록합니다.

<!-- When upgrading across multiple versions, apply each version section between your previous version and your target version in order from oldest to newest. -->
여러 버전에 걸쳐 업그레이드할 때는 이전 버전과 대상 버전 사이의 각 버전 섹션을 오래된 버전부터 최신 버전 순서로 적용하세요.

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
