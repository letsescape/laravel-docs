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
- [Concurrent requests](#concurrent-requests)
- [Session stores of your own](#session-stores-of-your-own)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Since HTTP is stateless, sessions provide a way to store information about a user across multiple requests. For example, a session keeps track of who is logged in, stores what is in a shopping cart, or carries a status message across a redirect.

Laravel's `StartSession` middleware loads the session before your handler runs and saves it afterward. Because the `web` [middleware group](middleware.md#middleware-groups) includes `StartSession`, every route in `routes/web.go` has a session. Routes in the `api` group don't start a session, because API clients identify themselves with each request.

<a name="configuration"></a>
### Configuration

The `SESSION_DRIVER` environment variable configures where Laravel stores session data. New applications use the `database` driver, which is the right choice for most applications, because every server shares the same sessions and sessions survive deploys. Laravel includes these drivers:

| Driver | Where the data is kept |
| --- | --- |
| `cookie` | In an encrypted cookie in the user's browser. It needs no storage on the server, and it's the default when `SESSION_DRIVER` isn't set. |
| `file` | In files under `storage/framework/sessions`. |
| `database` | In a [table](#the-database-session-table) in the database that `DATABASE_URL` names. New applications select this driver in `.env.example`. |
| `redis` | In [Redis](#redis-sessions). |
| `memory` | In the process's memory, which Laravel clears when the server restarts. Tests use this driver. |

The `cookie` driver works well as long as your sessions stay small. Browsers ignore cookies larger than 4 KB, and that limit includes any old input and validation errors flashed after a failed form, so a single long text field can overflow the cookie. A session past the limit fails the request. Use the `database` or `redis` driver if your sessions grow larger, if your application must be able to end a session from the server, or if your application runs on several servers, which can't share the `file` driver's disk.

You may configure the session with these environment variables. Laravel reads them once at startup into [`cfg.Session`](configuration.md#the-built-in-settings):

| Variable | Default | Purpose |
| --- | --- | --- |
| `SESSION_DRIVER` | `cookie` | Where session data is kept. |
| `SESSION_LIFETIME` | `120` | How many minutes an idle session lasts. |
| `SESSION_ENCRYPT` | `false` | Encrypt the data before it is stored. The `cookie` driver always encrypts. |
| `SESSION_DOMAIN` | none | The domain the cookie is sent to. Set it to `.example.com` to share a session across subdomains. |
| `SESSION_CONNECTION` | none | The `database` driver's [connection](database.md#using-more-than-one-database), or the `redis` driver's [connection](redis.md#connections), when it isn't the default one. |
| `SESSION_TABLE` | `sessions` | The `database` driver's table. |

The other `SESSION_` variables set the cookie's name and attributes, such as `SESSION_SECURE_COOKIE` and `SESSION_SAME_SITE`. Their defaults work for most applications, and the `config.Session` documentation describes each one.

<a name="the-database-session-table"></a>
### The database session table

The `database` driver stores sessions in a `sessions` table. New applications create this table in their first migration, alongside the `users` table. If your application doesn't have it yet, generate a migration:

```shell
go run . make:migration create_sessions_table
```

Then replace the columns the migration starts with by the ones the driver reads and writes:

```go
// database/migrations/2026_11_10_000000_create_sessions_table.go
package migrations

import (
	"context"

	"github.com/laravel/go-framework/schema"
)

func createSessionsTable(ctx context.Context) error {
	return schema.Create(ctx, "sessions", func(table *schema.Blueprint) {
		table.String("id").Primary()
		table.BigInteger("user_id").Nullable().Index()
		table.String("ip_address").Length(45).Nullable()
		table.Text("user_agent").Nullable()
		table.LongText("payload")
		table.Integer("last_activity").Index()
	})
}
```

Run `go run . migrate` to create the table, then select the driver:

```ini
SESSION_DRIVER=database
```

Each row also records the logged-in user's ID, and the time, IP address, and user agent of the session's latest request, so you may use the table to show users the devices they're logged in on. When a user [changes their password](authentication.md#changing-a-password), Laravel deletes their other sessions. Laravel also deletes sessions that have been idle longer than `SESSION_LIFETIME`, on about 1 request in 50 that a [lottery](lottery.md) picks, so you don't need to schedule a cleanup.

<a name="redis-sessions"></a>
### Redis sessions

The `redis` driver keeps each session in Redis, which every server shares, and Redis expires the sessions that go idle, so nothing has to clean them up. Set the driver:

```ini
SESSION_DRIVER=redis
```

Sessions go on the `default` [Redis connection](redis.md#connections). The cache's [Redis store](cache.md#the-redis-store) uses another Redis database, so clearing the cache keeps your visitors signed in.

<a name="interacting-with-the-session"></a>
## Interacting with the session

A handler reads the session from the request. This one stores the language a visitor picks, and the next request reads it back:

```go
package locale

import (
	"github.com/laravel/go-framework/session"
	"github.com/laravel/go-framework/web"
)

func Update(r *web.Request) *web.Response {
	r.Session().Put("locale", r.String("locale"))

	return web.Back()
}

func Show(r *web.Request) *web.Response {
	locale, ok := session.Value[string](r.Session(), "locale")
	if !ok {
		locale = "en"
	}

	return web.JSON(map[string]string{"locale": locale})
}
```

`r.Session()` panics on a route outside the `web` group, which has no session. Middleware that runs on both kinds of routes may check `r.HasSession()` first.

<a name="retrieving-data"></a>
### Retrieving data

The session keeps its data as JSON, so a value you read has the type JSON gave it: a number you stored as an `int` comes back as a `float64`, and a struct comes back as a map. `session.Value` converts the value back to the type you ask for, and reports `false` when the key is missing or holds something else:

```go
visits, ok := session.Value[int](r.Session(), "visits")

cart, ok := session.Value[store.Cart](r.Session(), "cart")
```

`Get` returns the value with its JSON type, or `nil` when there is none, which is enough for a string you only print:

```go
s := r.Session()

s.Get("status")    // any
s.Has("status")    // true when the key holds a value other than nil
s.Exists("status") // true when the key is present, even when its value is nil
s.All()            // a copy of everything in the session
```

You may use "dot" notation to read nested values, so `"cart.items"` reads the `items` key of the `cart` map.

To retrieve a value and remove it from the session in one step, such as a value you only use once, call `Pull`:

```go
intended, _ := r.Session().Pull("url.intended").(string)
```

<a name="storing-data"></a>
### Storing data

To store a value in the session, call `Put` with a key and the value. The value stays until you remove it or the session expires:

```go
r.Session().Put("locale", "fr")
r.Session().Put("cart.items", []string{"keyboard", "mouse"})
```

The session stores values as JSON, so store strings, numbers, booleans, slices, maps, and structs with exported fields. `Put` stores a copy, so changing a slice after you store it leaves the session alone until you `Put` it again.

Keep the session small. Laravel loads and saves the whole session with every request, so data that belongs in your database should stay there.

<a name="flash-data"></a>
### Flash data

Sometimes you only want to store a value for the next request, such as a confirmation banner after a form submission. The `Flash` method stores a value for the current request and the next one, after which Laravel deletes it:

```go
package posts

import "github.com/laravel/go-framework/web"

func Store(r *web.Request) *web.Response {
	// Create the post...

	r.Session().Flash("status", "Post published!")

	return web.Redirect("/posts")
}
```

On the next request, read the flashed message with `Get` or `session.Value`, as you would read a value you stored with `Put`. You may also flash data as part of the redirect, with [`With`](responses.md#redirecting-with-flashed-session-data):

```go
return web.Redirect("/posts").With("status", "Post published!")
```

To keep all of the flash data for another request, use `Reflash`. To keep only some of it, use `Keep`. To flash data for the current request only, use `Now`:

```go
s := r.Session()

s.Reflash()
s.Keep("status", "error")

s.Now("status", "Post published!")
```

The input that a failed form [flashes](responses.md#redirecting-with-flashed-session-data) is flash data too. The [requests guide](requests.md#old-input) shows how the next page reads it.

<a name="deleting-data"></a>
### Deleting data

`Forget` removes the keys you name, and `Flush` removes all of the session's data. `Flush` keeps the [CSRF token](csrf.md), so the forms the visitor has open still submit:

```go
r.Session().Forget("coupon", "cart.items")

r.Session().Flush()
```

<a name="regenerating-the-session-id"></a>
### Regenerating the session ID

Give the session a new ID when a visitor signs in, so that an attacker who planted a session ID in the visitor's browser can't use it. [Authentication](authentication.md) does this for you when users log in. If you write your own login, call `Regenerate`. It keeps the session's data under the new ID:

```go
r.Session().Regenerate()
```

When a visitor signs out, `Invalidate` removes the session's data and gives it a new ID. Authentication's `auth.Logout` calls it for you:

```go
r.Session().Invalidate()
```

Both methods also give the session a new CSRF token. With a server-side driver, such as `database`, the old ID stops working. The `cookie` driver keeps no data on the server, so a copy of an old session cookie keeps working until it expires. Use a server-side store when signing out must end the session everywhere.

<a name="concurrent-requests"></a>
## Concurrent requests

Each request reads the session when it starts and saves the whole session when it finishes. When two requests for the same session overlap, such as a page's parallel API calls, the request that finishes last overwrites the other's changes. Keep data that overlapping requests change, such as a shopping cart, in your database.

<a name="session-stores-of-your-own"></a>
## Session stores of your own

To keep sessions somewhere the built-in drivers don't cover, such as DynamoDB, implement `session.Store`. A store reads, writes, and removes one session's data by its ID, and never needs to understand the data:

```go
package sessions

import (
	"context"
	"time"

	"github.com/laravel/go-framework/session"

	"app/store"
)

// A DynamoStore keeps sessions in a DynamoDB table.
type DynamoStore struct {
	Lifetime time.Duration
}

func (s DynamoStore) Read(ctx context.Context, id string) ([]byte, error) {
	return store.DynamoGet(ctx, "session:"+id)
}

func (s DynamoStore) Write(ctx context.Context, id string, payload []byte, write session.Write) error {
	if write.Existing {
		// A conditional write that fails when the item is gone...
		return store.DynamoPutIfExists(ctx, "session:"+id, payload, s.Lifetime)
	}

	return store.DynamoPut(ctx, "session:"+id, payload, s.Lifetime)
}

func (s DynamoStore) Destroy(ctx context.Context, id string) error {
	return store.DynamoDelete(ctx, "session:"+id)
}
```

Here, the `store` functions stand for your own DynamoDB code. Each method receives the request's context, so that code may reach a DynamoDB client in your [services](handlers.md#handlers-with-dependencies) with `services.From(ctx)`.

`Read` returns `nil` and no error when it has no session with that ID or the session has expired. The store is responsible for expiring sessions. Laravel calls `Write` with every request, so if you set the lifetime on each write, the session expires once it has been idle that long.

When `write.Existing` is `true`, store the payload only if the session is still there, as `store.DynamoPutIfExists` does above. Another request may have signed the visitor out since this one started, and an unconditional write would bring the signed-out session back. `session.Write` also carries the client's IP address, user agent, and user ID, for a store that keeps them.

Register the store by replacing the `StartSession` middleware in your application's [`Middleware` option](middleware.md#customizing-the-defaults), in `bootstrap/app.go`:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.StartSession{
		Store: sessions.DynamoStore{Lifetime: cfg.Session.Lifetime},
	})
},
```

Once `StartSession` has a store of its own, `SESSION_DRIVER` may name it, as in `SESSION_DRIVER=dynamodb`. When `SESSION_ENCRYPT` is `true`, Laravel encrypts the payload before it reaches your store. A store that can't expire sessions by itself may also implement `session.GarbageCollector`, and one that keeps user IDs may implement `session.UserSessions`, so a password change ends the user's other sessions.

<a name="testing"></a>
## Testing

The [test client](testing.md) keeps its cookies between requests, as a browser does, so one test can follow a session across several requests. `AssertSessionHas` and `AssertSessionMissing` check the session as the request left it, flash data included:

```go
package feature_test

import (
	"net/url"
	"testing"

	"app/tests"
)

func TestPublishingAPostFlashesAStatus(t *testing.T) {
	client := tests.New(t)

	client.Post("/posts", url.Values{"title": {"Hello"}}).
		AssertRedirect("/posts").
		AssertSessionHas("status", "Post published!")

	client.Get("/posts").AssertSee("Post published!")
	client.Get("/posts").AssertDontSee("Post published!")
}
```

To start a request with data already in the session, such as a coupon that an earlier page stored, call `WithSession`. The client's next requests carry that session:

```go
func TestPlacingAnOrderUsesTheCoupon(t *testing.T) {
	client := tests.New(t)

	client.WithSession(map[string]any{"coupon": "WELCOME10"}).
		Post("/orders", url.Values{"product": {"42"}}).
		AssertSessionHas("status", "Order placed!").
		AssertSessionMissing("coupon")
}
```

Tests keep sessions in memory, and each call to `tests.New` builds a new application, so tests share no sessions. `WithSession` needs a session store, so it fails a test whose configuration sets `SESSION_DRIVER` to `cookie`.
