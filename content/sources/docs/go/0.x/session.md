# Sessions

- [Introduction](#introduction)
    - [Configuration](#configuration)
    - [The database session table](#the-database-session-table)
    - [Redis sessions](#redis-sessions)
- [Interacting with the session](#interacting-with-the-session)
    - [Retrieving data](#retrieving-data)
    - [Storing data](#storing-data)
    - [Flash data](#flash-data)
    - [Deleting data](#deleting-data)
    - [Regenerating the session ID](#regenerating-the-session-id)
- [Session stores of your own](#session-stores-of-your-own)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Since HTTP is stateless, sessions provide a way to store information about a user across multiple requests. For example, sessions keep track of who is logged in, store the color theme a user selected, or carry a status message across a redirect.

Laravel's `StartSession` middleware loads the session at the beginning of each request and saves it when the response is sent. Because the `web` [middleware group](middleware.md#middleware-groups) includes `StartSession`, every route in `routes/web.go` automatically has access to the session. Routes in `routes/api.go` are stateless by default.

<a name="configuration"></a>
### Configuration

The `SESSION_DRIVER` environment variable configures where Laravel stores session data. New applications use the `database` driver, which is the right choice for most applications because every server shares the same sessions and sessions survive deploys.

Laravel includes several built-in session drivers:

- `database` stores sessions in a [table](#the-database-session-table) in your database.
- `redis` stores sessions in [Redis / Valkey](#redis-sessions).
- `file` stores sessions on disk in `storage/framework/sessions`.
- `cookie` stores the session in an encrypted cookie, requiring no server-side storage. It's the default when `SESSION_DRIVER` isn't set.
- `memory` stores sessions in memory and clears them when the server restarts, making it ideal for tests.

Sessions expire after `SESSION_LIFETIME` minutes of inactivity (120 minutes by default). The `cookie` driver always encrypts session data. To encrypt session data stored by the other drivers as well, set `SESSION_ENCRYPT=true`:

```ini
SESSION_DRIVER=database
SESSION_LIFETIME=120
SESSION_ENCRYPT=false
```

You may customize the session cookie itself using these environment variables, though the defaults work well for most applications:

| Variable | Sets | Default |
| --- | --- | --- |
| `SESSION_COOKIE` | The cookie's name | the app's name, as `laravel_session` |
| `SESSION_DOMAIN` | The cookie's `Domain` | none |
| `SESSION_SECURE_COOKIE` | Whether the cookie is sent only over HTTPS | when the request arrived over HTTPS |
| `SESSION_SAME_SITE` | The cookie's `SameSite` | `lax` |
| `SESSION_EXPIRE_ON_CLOSE` | Whether the session ends when the browser closes | `false` |

The `cookie` driver works well as long as your sessions stay small. Browsers ignore cookies larger than 4 KB, and that limit includes any old input and validation errors flashed after a failed form submission, so a single long text field can overflow the cookie. In debug mode and in tests, a session that exceeds the cookie size limit fails the request. If you run into this limit, store less in the session or switch to the `database` or `redis` driver.

<a name="the-database-session-table"></a>
### The database session table

The `database` driver stores sessions in a `sessions` table. New applications include a migration that creates this table. If your application doesn't have it yet, generate a [migration](migrations.md), which `make:migration` also adds to the `All` list in `database/migrations/migrations.go`:

```shell
laravel make:migration create_sessions_table
```

Then call `session.CreateTable(ctx)` in the migration to create the `sessions` table with the columns the `database` driver expects:

```go
// database/migrations/2026_01_01_000000_create_sessions_table.go
package migrations

import (
	"context"

	"go.laravel.com/session"
)

func createSessionsTable(ctx context.Context) error {
	return session.CreateTable(ctx)
}
```

The helper defines `user_id` with `table.ForeignID("user_id").Nullable().Index()`, matching the default `users.id` type without adding a foreign key constraint. If your users use UUIDs as primary keys, create the table with `schema.Create` and define `user_id` with `table.UUID("user_id")` instead. Each row records the signed-in user's ID, IP address, and user agent from the session's most recent request, which makes it possible to display a list of active devices to your users.

By default, the `database` driver uses your default [database connection](database.md#configuration) and a table named `sessions`. To use a [different connection](database.md#using-more-than-one-database) or table name, set `SESSION_CONNECTION` or `SESSION_TABLE`.

You don't need to schedule a cleanup job, because Laravel automatically deletes expired rows on 2 out of every 100 requests using a [lottery](lottery.md). To customize these cleanup odds, set `cfg.Session.Lottery` in your options' [`Configure` function](configuration.md#changing-laravels-configuration) in `bootstrap/app.go`:

```go
import (
	"go.laravel.com/config"
	"go.laravel.com/lottery"
)

func configure(cfg *config.Config, env *config.Env) {
	cfg.Session.Lottery = lottery.Odds(1, 50)
}
```

<a name="redis-sessions"></a>
### Redis sessions

To store sessions in Redis, select the `redis` driver in your `.env` file:

```ini
SESSION_DRIVER=redis
```

The driver uses your `default` [Redis connection](redis.md#configuration), which reads `REDIS_URL`, or the connection named by `SESSION_CONNECTION`. Redis expires idle sessions automatically, and sessions use a separate Redis database from your [cache](cache.md#the-redis-store) by default so clearing your cache doesn't sign users out.

<a name="interacting-with-the-session"></a>
## Interacting with the session

To read or write session data in a handler, call `r.Session()` on the request. The `Value` method reads an item as the type you name in brackets and tells you whether it succeeded. For example, this handler reads the user's preferred theme as a string and uses the light theme if `ok` is `false`:

```go
package settings

import (
	"fmt"

	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	theme, ok := r.Session().Value[string]("theme")
	if !ok {
		theme = "light"
	}

	return web.Text(fmt.Sprintf("You're using the %s theme", theme))
}
```

Route middleware may call `r.Session()` as well. Calling `r.Session()` on a route that doesn't run `StartSession` (like an `api` route) panics, and the request fails with a server error. If your middleware runs on routes that might not have a session, check `r.HasSession()` first.

> [!NOTE]
> Laravel saves the session after your handler returns and before it sends the response. If you return a [streamed response](responses.md#streamed-responses), make any session changes in the handler before returning `web.Stream`, because Laravel calls the stream's function after the session is saved.

<a name="retrieving-data"></a>
### Retrieving data

The second result of `Value` is `false` if the key is missing, holds `nil`, or can't be converted to the requested type. You may use "dot" notation to read a nested value:

```go
locale, ok := r.Session().Value[string]("settings.locale")
```

If you only check `ok` to supply a default, use `ValueOr` instead. Go infers the type from the default, so you can shorten the theme example above to one line:

```go
theme := r.Session().ValueOr("theme", "light")
```

`ValueOr` returns the default only when `Value` would report `false` for `ok`. For example, if the user turned off compact mode, this call returns the stored `false` even though the default is `true`:

```go
compact := r.Session().ValueOr("settings.compact", true)
```

The session stores its data as JSON. The `Get` method returns the item as JSON decoded it, or `nil` when it's missing. A number you stored as an `int` comes back from `Get` as a `float64`, and a struct comes back as a `map[string]any`:

```go
status := r.Session().Get("status")
```

To check whether an item is present and not `nil`, use `Has`. To check whether a key exists even if its value is `nil`, use `Exists`:

```go
if r.Session().Has("settings") {
	// ...
}

if r.Session().Exists("settings") {
	// ...
}
```

To retrieve a typed item and remove it from the session in one step, use `Pull`. Like `Value`, it converts the stored value into the type you name in brackets and returns `false` if the key is missing or doesn't fit. To retrieve a copy of every item in the session as a map, use `All`:

```go
coupon, ok := r.Session().Pull[string]("coupon")

data := r.Session().All()
```

<a name="storing-data"></a>
### Storing data

To store an item in the session, call `Put` with a key and any value that JSON can encode, such as a string, a number, a slice, a map, or a struct with exported fields:

```go
r.Session().Put("theme", "dark")
```

You may also use "dot" notation to store nested values. Laravel creates the nested JSON object automatically, so you may later read it back into a struct with `Value`:

```go
type Settings struct {
	Theme  string `json:"theme"`
	Locale string `json:"locale"`
}

r.Session().Put("settings.theme", "dark")
r.Session().Put("settings.locale", "fr")

settings, ok := r.Session().Value[Settings]("settings")
```

<a name="flash-data"></a>
### Flash data

Sometimes you only want to store an item in the session for the next request, like a confirmation banner after a form submission. The `Flash` method stores a value for the current request and the next request, after which Laravel deletes it:

```go
package posts

import "go.laravel.com/web"

func Store(r *web.Request) *web.Response {
	// Create the post...

	r.Session().Flash("status", "Post published!")

	return web.Redirect("/posts")
}
```

On the next request, read the flashed value with `r.Session().Value[string]("status")`. You may also flash data directly on a redirect with [`With`](responses.md#redirecting-with-flashed-session-data):

```go
return web.Redirect("/posts").With("status", "Post published!")
```

If you need to keep flash data around for an additional request, call `Reflash` to keep all flashed items, or `Keep` to preserve only specific keys:

```go
r.Session().Reflash()
r.Session().Keep("status", "error")
```

To flash an item for the current request only, use `Now`:

```go
r.Session().Now("status", "Post published!")
```

<a name="deleting-data"></a>
### Deleting data

To remove items from the session, pass their keys to `Forget`. To clear all data from the session at once, call `Flush`. Calling `Flush` preserves the session's [CSRF token](csrf.md), so forms the user already has open can still be submitted:

```go
r.Session().Forget("coupon")

r.Session().Flush()
```

<a name="regenerating-the-session-id"></a>
### Regenerating the session ID

Regenerating the session ID prevents attackers from exploiting a session fixation attack by planting a known session ID in a user's browser before they log in. Laravel's [authentication](authentication.md) regenerates the session ID automatically when a user logs in, but if you build a custom login flow, call `Regenerate`. Your existing session data is preserved under the new ID:

```go
r.Session().Regenerate()
```

When a user logs out, call `Invalidate` to clear all session data and generate a new session ID in one step. If you're using Laravel's built-in authentication, [`auth.Logout`](authentication.md#logging-out) already calls `Invalidate` for you:

```go
r.Session().Invalidate()
```

Both `Regenerate` and `Invalidate` also generate a new CSRF token. With a server-side driver like `database` or `redis`, the old session ID stops working immediately. Because the `cookie` driver stores no state on the server, a copy of an old session cookie remains valid until it expires, so use a server-side driver when logging out must revoke the session everywhere.

<a name="session-stores-of-your-own"></a>
## Session stores of your own

If you need to store sessions in a backend that Laravel's built-in drivers don't cover (Memcached, for example), implement the `session.Store` interface:

```go
package sessions

import (
	"context"
	"time"

	"go.laravel.com/session"
)

type MemcachedStore struct {
	Addr     string
	Lifetime time.Duration
	// Your Memcached client...
}

func (s *MemcachedStore) Read(ctx context.Context, id string) ([]byte, error) {
	// Return the payload stored under the ID...
	return nil, nil
}

func (s *MemcachedStore) Write(
	ctx context.Context,
	id string,
	payload []byte,
	write session.Write,
) error {
	// Store the payload under the ID, and expire it after the lifetime...
	return nil
}

func (s *MemcachedStore) Destroy(ctx context.Context, id string) error {
	// Delete the payload stored under the ID...
	return nil
}
```

Laravel encodes the session for you, and encrypts it when `SESSION_ENCRYPT` is `true`, so your store saves each payload and returns it unchanged:

- `Read` returns the payload stored under the ID, or `nil` and no error when no session exists or when the session has been idle longer than its lifetime.
- `Write` stores the payload. When `write.Existing` is `true`, update the record only if the session still exists so a session destroyed by a logout while the request ran stays destroyed. `write` also holds the user's ID, IP address, and user agent for stores that record them.
- `Destroy` deletes a session (for example, after its ID is regenerated or invalidated).

Each method receives the request's context, so your store may reach a client in your [services](services.md#in-jobs-commands-and-domain-packages) with `services.From(ctx)`.

Two additional interfaces are optional. Implement `session.GarbageCollector` to delete expired sessions when your backend doesn't expire keys automatically, and implement `session.UserSessions` to delete a user's other sessions when they change their password if your store can look up sessions by user ID.

Once you've implemented the store, register it under a name in your options' `Register` function in `bootstrap/app.go`, then select it with `SESSION_DRIVER=memcached`:

```go
Register: func(app *laravel.Registrar) error {
	app.SessionStore("memcached", &sessions.MemcachedStore{
		Addr:     app.Env().String("MEMCACHED_ADDR", "127.0.0.1:11211"),
		Lifetime: 2 * time.Hour,
	})

	return nil
},
```

Because `SESSION_DRIVER` chooses the store, your tests stay on the `memory` driver they select for you. A package registers a custom driver the same way with `app.SessionStore("memcached", store)` inside its `Register` method. To learn more, check out the packages guide's section on [what a package can add](packages.md#what-a-package-can-add).

<a name="testing"></a>
## Testing

Tests use the `memory` session driver by default. To seed a request with session data, call `WithSession`. To assert what the request left in the session (including flash data), use `AssertSessionHas` and `AssertSessionMissing`:

```go
package feature_test

import (
	"net/url"
	"testing"

	"app/tests"
)

func TestPlacingAnOrderUsesTheCoupon(t *testing.T) {
	client := tests.New(t)

	client.WithSession(map[string]any{"coupon": "WELCOME10"}).
		Post("/orders", url.Values{"product": {"42"}}).
		AssertSessionHas("status", "Order placed!").
		AssertSessionMissing("coupon")
}
```

To verify only that a key exists in the session without asserting its exact value, use `AssertSessionPresent`. To learn more about carrying a session across multiple requests or following a second browser, check out the testing guide's section on [cookies and sessions](testing.md#cookies-and-sessions).
