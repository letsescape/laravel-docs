# Upgrade guide

This guide records breaking API changes, default behavior changes, and notable migrations between releases of Laravel for Go (`go.laravel.com`).

When upgrading across multiple versions, apply each version section between your previous version and your target version in order from oldest to newest.

---

<a name="v0-2-0"></a>
## v0.2.0

### Breaking API changes

#### `auth.Ability` and `auth.GuestAbility` receive `context.Context`

`auth.Ability[U]` and `auth.GuestAbility[U]` in `go.laravel.com/auth` now receive `ctx context.Context` as their first parameter. `auth.Allows` and `auth.AuthorizeFor` also take `ctx` as their first argument.

**What to search for:** `auth.Ability`, `auth.GuestAbility`, `auth.Allows(`, `auth.AuthorizeFor(`.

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

Update any policy wrappers (such as `orAdmin`), direct ability invocations in tests (`policies.UpdatePost(&post)(t.Context(), &user)`), and policy snippets in `.agents/skills/auth-and-authorization/SKILL.md`.

---

#### `channel.Private` and `channel.Presence` are typed to a user and reject guests automatically

In `go.laravel.com/routing`, `channel.Private` and `channel.Presence` now accept callbacks that receive the authenticated user pointer (`*U`). Unauthenticated guests are rejected with `403 Forbidden` before the callback runs, so `user` is never `nil`.

**What to search for:** `.Private(`, `.Presence(` in `routes/channels.go` and any packages calling `app.Channels`.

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

If a channel authenticates without a typed user model (for example, a reusable package that doesn't know the application's user type, or a signed token), switch to `channel.PrivateRequest` or `channel.PresenceRequest`, which keep the `func(r *web.Request)` signature and leave guest checks to the callback.

---

#### Lazy `cache.Use`, `cache.Memo`, `cache.Lock`, and `cache.RestoreLock`

In `go.laravel.com/cache`, store and lock selectors no longer take `ctx` up front, eliminating redundant context arguments:

- `cache.Named(ctx, name)` → `cache.Use(name)`
- `cache.Memo(ctx)` → `cache.Memo()`
- `cache.Lock(ctx, name, ttl)` → `cache.Lock(name, ttl)`
- `cache.RestoreLock(ctx, name, owner)` → `cache.RestoreLock(name, owner)`
- `cache.RestoreLock(ctx, name, "").ForceRelease(ctx)` → `cache.ForceReleaseLock(ctx, name)`

**What to search for:** `cache.Named(`, `cache.Memo(`, `cache.Lock(`, `cache.RestoreLock(`, `s.UseCache(`.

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

#### `storage.Stat` replaces `Disk.Metadata`, plus top-level `storage.Build`

In `go.laravel.com/storage`, `Disk.Metadata` has been renamed to `Disk.Stat`, and top-level `storage.Stat` and `storage.Build` helpers have been added.

**What to search for:** `.Metadata(`, `storage.From(`, `storage.Build`.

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

#### `db.Writer` returns `context.Context`

In `go.laravel.com/db`, `db.Writer(ctx)` now returns a `context.Context` bound to the connection's primary writer (matching `db.Connection` and `db.Outside`) instead of `*db.DB`.

**What to search for:** `db.Writer(`.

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

If you need the `*db.DB` writer handle directly, call `db.From(r).Writer()`.

---

#### `redis.From` returns the default client; `redis.Manager` replaces the registry getter

In `go.laravel.com/redis`, `redis.Default(ctx)` has been removed and `redis.From(ctx)` now returns the default `redis.Client`. Dynamic connection registration (`Add` and `Remove`) moved to `redis.Manager(ctx)`.

**What to search for:** `redis.Default(`, `redis.From(`.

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

### Behavioral changes and optional cleanups

- **Sticky database connections default to `true`.** Requests, console commands, and jobs that write to a database connection with read replicas now automatically read from the primary for the rest of that unit of work. Set `DB_STICKY=false` (or `Sticky: config.NeverSticky` on a named `config.Connection`) if your application intentionally relies on non-sticky reads.
- **Trusted proxies `"*"` trusts only the immediate calling proxy.** `TRUSTED_PROXIES="*"` now trusts only the direct peer (`RemoteAddr`) rather than every hop in `X-Forwarded-For`. If your application sits behind multiple proxies, configure their IPs or CIDRs explicitly.
- **Inline rules on `r.ValidateInto`, `r.ValidateInInto`, and `r.QueryInto` (optional).** You may now pass `rule.Field(...)` arguments directly to `r.ValidateInto(&form, rules...)`, `r.ValidateInInto(bag, &form, rules...)`, and `r.QueryInto(&q, rules...)`, removing the need for single-use form structs with unexported fields when passing handler-loaded state into validation rules.
