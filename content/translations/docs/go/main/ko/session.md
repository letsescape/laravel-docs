<!-- # Sessions -->
# Sessions

<!--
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
-->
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
<!-- ## Introduction -->
## Introduction

<!-- Since HTTP is stateless, sessions provide a way to store information about a user across multiple requests. For example, a session keeps track of who is logged in, stores what is in a shopping cart, or carries a status message across a redirect. -->
HTTP는 상태를 유지하지 않으므로, 세션은 여러 요청에 걸쳐 사용자 정보를 저장하는 방법을 제공합니다. 예를 들어, 세션은 누가 로그인했는지 추적하고, 장바구니에 담긴 항목을 저장하거나, 리디렉션 시 상태 메시지를 전달합니다.

<!-- Laravel's `StartSession` middleware loads the session before your handler runs and saves it afterward. Because the `web` [middleware group](middleware.md#middleware-groups) includes `StartSession`, every route in `routes/web.go` has a session. Routes in the `api` group don't start a session, because API clients identify themselves with each request. -->
Laravel의 `StartSession` 미들웨어는 핸들러가 실행되기 전에 세션을 불러오고 실행된 후에 저장합니다. `web` [middleware group](middleware.md#middleware-groups)에 `StartSession`이 포함되어 있으므로 `routes/web.go`의 모든 라우트에는 세션이 있습니다. API 클라이언트는 요청마다 자신을 식별하므로 `api` 그룹의 라우트는 세션을 시작하지 않습니다.

<a name="configuration"></a>
<!-- ### Configuration -->
### Configuration

<!-- The `SESSION_DRIVER` environment variable configures where Laravel stores session data. New applications use the `database` driver, which is the right choice for most applications, because every server shares the same sessions and sessions survive deploys. Laravel includes these drivers: -->
`SESSION_DRIVER` 환경 변수는 Laravel이 세션 데이터를 저장하는 위치를 설정합니다. 새 애플리케이션은 `database` 드라이버를 사용합니다. 모든 서버가 동일한 세션을 공유하고 배포 후에도 세션이 유지되므로 대부분의 애플리케이션에 적합한 선택입니다. Laravel에는 다음 드라이버가 포함되어 있습니다:

<!--
| Driver | Where the data is kept |
| --- | --- |
| `cookie` | In an encrypted cookie in the user's browser. It needs no storage on the server, and it's the default when `SESSION_DRIVER` isn't set. |
| `file` | In files under `storage/framework/sessions`. |
| `database` | In a [table](#the-database-session-table) in the database that `DATABASE_URL` names. New applications select this driver in `.env.example`. |
| `redis` | In [Redis](#redis-sessions). |
| `memory` | In the process's memory, which Laravel clears when the server restarts. Tests use this driver. |
-->
| 드라이버 | 데이터 저장 위치 |
| --- | --- |
| `cookie` | 사용자 브라우저의 암호화된 쿠키에 저장됩니다. 서버에 저장 공간이 필요하지 않으며, `SESSION_DRIVER`이 설정되지 않았을 때 기본값으로 사용됩니다. |
| `file` | `storage/framework/sessions` 아래의 파일에 저장됩니다. |
| `database` | `DATABASE_URL`에서 지정한 데이터베이스의 [table](#the-database-session-table)에 저장됩니다. 새 애플리케이션은 `.env.example`에서 이 드라이버를 선택합니다. |
| `redis` | [Redis](#redis-sessions)에 저장됩니다. |
| `memory` | 프로세스의 메모리에 저장되며, 서버가 다시 시작되면 Laravel이 이를 지웁니다. 테스트에서 이 드라이버를 사용합니다. |

<!-- The `cookie` driver works well as long as your sessions stay small. Browsers ignore cookies larger than 4 KB, and that limit includes any old input and validation errors flashed after a failed form, so a single long text field can overflow the cookie. A session past the limit fails the request. Use the `database` or `redis` driver if your sessions grow larger, if your application must be able to end a session from the server, or if your application runs on several servers, which can't share the `file` driver's disk. -->
`cookie` 드라이버는 세션 크기가 작게 유지되는 한 잘 작동합니다. 브라우저는 4 KB보다 큰 쿠키를 무시하며, 이 제한에는 폼 처리 실패 후 플래시 데이터로 저장된 이전 입력값과 유효성 검사 오류도 포함되므로 긴 텍스트 필드 하나만으로도 쿠키 용량을 초과할 수 있습니다. 세션이 제한을 초과하면 요청이 실패합니다. 세션 크기가 커지거나, 애플리케이션이 서버에서 세션을 종료할 수 있어야 하거나, 애플리케이션이 `file` 드라이버의 디스크를 공유할 수 없는 여러 서버에서 실행되는 경우에는 `database` 또는 `redis` 드라이버를 사용하세요.

<!-- You may configure the session with these environment variables. Laravel reads them once at startup into [`cfg.Session`](configuration.md#the-built-in-settings): -->
다음 환경 변수로 세션을 구성할 수 있습니다. Laravel은 시작 시 이 변수들을 한 번 읽어 [`cfg.Session`](configuration.md#the-built-in-settings)에 저장합니다:

<!--
| Variable | Default | Purpose |
| --- | --- | --- |
| `SESSION_DRIVER` | `cookie` | Where session data is kept. |
| `SESSION_LIFETIME` | `120` | How many minutes an idle session lasts. |
| `SESSION_ENCRYPT` | `false` | Encrypt the data before it is stored. The `cookie` driver always encrypts. |
| `SESSION_DOMAIN` | none | The domain the cookie is sent to. Set it to `.example.com` to share a session across subdomains. |
| `SESSION_CONNECTION` | none | The `database` driver's [connection](database.md#using-more-than-one-database), or the `redis` driver's [connection](redis.md#connections), when it isn't the default one. |
| `SESSION_TABLE` | `sessions` | The `database` driver's table. |
-->
| 변수 | 기본값 | 용도 |
| --- | --- | --- |
| `SESSION_DRIVER` | `cookie` | 세션 데이터가 저장되는 위치. |
| `SESSION_LIFETIME` | `120` | 유휴 세션이 유지되는 시간(분). |
| `SESSION_ENCRYPT` | `false` | 데이터를 저장하기 전에 암호화합니다. `cookie` 드라이버는 항상 암호화합니다. |
| `SESSION_DOMAIN` | 없음 | 쿠키가 전송되는 도메인입니다. 하위 도메인 간에 세션을 공유하려면 `.example.com`로 설정하세요. |
| `SESSION_CONNECTION` | 없음 | 기본값이 아닌 경우, `database` 드라이버의 [connection](database.md#using-more-than-one-database) 또는 `redis` 드라이버의 [connection](redis.md#connections). |
| `SESSION_TABLE` | `sessions` | `database` 드라이버의 테이블. |

<!-- The other `SESSION_` variables set the cookie's name and attributes, such as `SESSION_SECURE_COOKIE` and `SESSION_SAME_SITE`. Their defaults work for most applications, and the `config.Session` documentation describes each one. -->
나머지 `SESSION_` 변수는 쿠키의 이름과 `SESSION_SECURE_COOKIE` 및 `SESSION_SAME_SITE` 같은 속성을 설정합니다. 기본값은 대부분의 애플리케이션에 적합하며, `config.Session` 문서에서 각 변수를 설명합니다.

<a name="the-database-session-table"></a>
<!-- ### The database session table -->
### The database session table

<!-- The `database` driver stores sessions in a `sessions` table. New applications create this table in their first migration, alongside the `users` table. If your application doesn't have it yet, generate a migration: -->
`database` 드라이버는 세션을 `sessions` 테이블에 저장합니다. 새 애플리케이션은 첫 번째 마이그레이션에서 `users` 테이블과 함께 이 테이블을 생성합니다. 애플리케이션에 아직 이 테이블이 없다면 마이그레이션을 생성하세요:

```shell
go run . make:migration create_sessions_table
```

<!-- Then replace the columns the migration starts with by the ones the driver reads and writes: -->
그런 다음 마이그레이션에 처음 정의된 컬럼을 드라이버가 읽고 쓰는 컬럼으로 바꾸세요:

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

<!-- Run `go run . migrate` to create the table, then select the driver: -->
`go run . migrate`을 실행하여 테이블을 생성한 다음 드라이버를 선택하세요:

```ini
SESSION_DRIVER=database
```

<!-- Each row also records the logged-in user's ID, and the time, IP address, and user agent of the session's latest request, so you may use the table to show users the devices they're logged in on. When a user [changes their password](authentication.md#changing-a-password), Laravel deletes their other sessions. Laravel also deletes sessions that have been idle longer than `SESSION_LIFETIME`, on about 1 request in 50 that a [lottery](lottery.md) picks, so you don't need to schedule a cleanup. -->
각 행에는 로그인한 사용자의 ID와 세션의 마지막 요청 시간, IP 주소, 사용자 에이전트도 기록되므로, 이 테이블을 사용해 사용자가 로그인한 기기를 보여줄 수 있습니다. 사용자가 [changes their password](authentication.md#changing-a-password)하면 Laravel은 해당 사용자의 다른 세션을 삭제합니다. 또한 Laravel은 [lottery](lottery.md)이 선택하는 약 50번 중 1번의 요청에서 `SESSION_LIFETIME`보다 오래 유휴 상태였던 세션을 삭제하므로, 정리 작업을 예약할 필요가 없습니다.

<a name="redis-sessions"></a>
<!-- ### Redis sessions -->
### Redis sessions

<!-- The `redis` driver keeps each session in Redis, which every server shares, and Redis expires the sessions that go idle, so nothing has to clean them up. Set the driver: -->
`redis` 드라이버는 모든 서버가 공유하는 Redis에 각 세션을 보관하며, Redis가 유휴 상태가 된 세션을 만료시키므로 별도로 정리할 필요가 없습니다. 드라이버를 설정하세요:

```ini
SESSION_DRIVER=redis
```

<!-- Sessions go on the `default` [Redis connection](redis.md#connections). The cache's [Redis store](cache.md#the-redis-store) uses another Redis database, so clearing the cache keeps your visitors signed in. -->
세션은 `default` [Redis connection](redis.md#connections)에 저장됩니다. 캐시의 [Redis store](cache.md#the-redis-store)는 다른 Redis 데이터베이스를 사용하므로, 캐시를 비워도 방문자의 로그인 상태가 유지됩니다.

<a name="interacting-with-the-session"></a>
<!-- ## Interacting with the session -->
## Interacting with the session

<!-- A handler reads the session from the request. This one stores the language a visitor picks, and the next request reads it back: -->
핸들러는 요청에서 세션을 읽습니다. 이 핸들러는 방문자가 선택한 언어를 저장하고, 다음 요청에서 이를 다시 읽습니다:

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

<!-- `r.Session()` panics on a route outside the `web` group, which has no session. Middleware that runs on both kinds of routes may check `r.HasSession()` first. -->
`r.Session()`는 `web` 그룹 외부의 라우트에서 패닉을 발생시킵니다. 이러한 라우트에는 세션이 없습니다. 두 종류의 라우트 모두에서 실행되는 미들웨어는 먼저 `r.HasSession()`를 확인할 수 있습니다.

<a name="retrieving-data"></a>
<!-- ### Retrieving data -->
### Retrieving data

<!-- The session keeps its data as JSON, so a value you read has the type JSON gave it: a number you stored as an `int` comes back as a `float64`, and a struct comes back as a map. `session.Value` converts the value back to the type you ask for, and reports `false` when the key is missing or holds something else: -->
세션은 데이터를 JSON으로 보관하므로, 읽어 온 값은 JSON에서 부여한 타입을 갖습니다. `int` 타입으로 저장한 숫자는 `float64` 타입으로 반환되고, 구조체는 맵으로 반환됩니다. `session.Value`는 값을 요청한 타입으로 다시 변환하며, 키가 없거나 다른 값이 들어 있으면 `false`를 반환합니다:

```go
visits, ok := session.Value[int](r.Session(), "visits")

cart, ok := session.Value[store.Cart](r.Session(), "cart")
```

<!-- `Get` returns the value with its JSON type, or `nil` when there is none, which is enough for a string you only print: -->
`Get`는 값을 JSON 타입으로 반환하거나, 값이 없으면 `nil`를 반환합니다. 출력만 할 문자열에는 이것으로 충분합니다:

```go
s := r.Session()

s.Get("status")    // any
s.Has("status")    // true when the key holds a value other than nil
s.Exists("status") // true when the key is present, even when its value is nil
s.All()            // a copy of everything in the session
```

<!-- You may use "dot" notation to read nested values, so `"cart.items"` reads the `items` key of the `cart` map. -->
"점" 표기법으로 중첩된 값을 읽을 수 있습니다. 따라서 `"cart.items"`는 `cart` 맵의 `items` 키를 읽습니다.

<!-- To retrieve a value and remove it from the session in one step, such as a value you only use once, call `Pull`: -->
한 번만 사용하는 값처럼, 값을 가져오는 동시에 세션에서 제거하려면 `Pull`를 호출하세요:

```go
intended, _ := r.Session().Pull("url.intended").(string)
```

<a name="storing-data"></a>
<!-- ### Storing data -->
### Storing data

<!-- To store a value in the session, call `Put` with a key and the value. The value stays until you remove it or the session expires: -->
세션에 값을 저장하려면 키와 값을 전달하여 `Put`를 호출하세요. 값은 직접 제거하거나 세션이 만료될 때까지 유지됩니다:

```go
r.Session().Put("locale", "fr")
r.Session().Put("cart.items", []string{"keyboard", "mouse"})
```

<!-- The session stores values as JSON, so store strings, numbers, booleans, slices, maps, and structs with exported fields. `Put` stores a copy, so changing a slice after you store it leaves the session alone until you `Put` it again. -->
세션은 값을 JSON으로 저장하므로 문자열, 숫자, 불리언, 슬라이스, 맵, 그리고 공개 필드가 있는 구조체를 저장하세요. `Put`는 복사본을 저장하므로, 저장한 뒤 슬라이스를 변경해도 다시 `Put`로 저장하기 전까지는 세션에 영향을 주지 않습니다.

<!-- Keep the session small. Laravel loads and saves the whole session with every request, so data that belongs in your database should stay there. -->
세션 크기를 작게 유지하세요. Laravel은 요청마다 전체 세션을 불러오고 저장하므로, 데이터베이스에 있어야 할 데이터는 데이터베이스에 그대로 두어야 합니다.

<a name="flash-data"></a>
<!-- ### Flash data -->
### Flash data

<!-- Sometimes you only want to store a value for the next request, such as a confirmation banner after a form submission. The `Flash` method stores a value for the current request and the next one, after which Laravel deletes it: -->
폼 제출 후 확인 배너를 표시하는 경우처럼, 다음 요청까지만 값을 저장하고 싶을 때가 있습니다. `Flash` 메서드는 현재 요청과 다음 요청 동안 값을 저장하며, 그 후 Laravel이 해당 값을 삭제합니다:

```go
package posts

import "github.com/laravel/go-framework/web"

func Store(r *web.Request) *web.Response {
	// Create the post...

	r.Session().Flash("status", "Post published!")

	return web.Redirect("/posts")
}
```

<!-- On the next request, read the flashed message with `Get` or `session.Value`, as you would read a value you stored with `Put`. You may also flash data as part of the redirect, with [`With`](responses.md#redirecting-with-flashed-session-data): -->
다음 요청에서는 `Put`로 저장한 값을 읽을 때처럼 `Get` 또는 `session.Value`로 플래시 메시지를 읽습니다. [`With`](responses.md#redirecting-with-flashed-session-data)를 사용하면 리디렉션의 일부로 데이터를 플래시할 수도 있습니다:

```go
return web.Redirect("/posts").With("status", "Post published!")
```

<!-- To keep all of the flash data for another request, use `Reflash`. To keep only some of it, use `Keep`. To flash data for the current request only, use `Now`: -->
모든 플래시 데이터를 한 번의 요청 동안 더 유지하려면 `Reflash`를 사용하세요. 일부만 유지하려면 `Keep`를 사용하세요. 현재 요청에 대해서만 데이터를 플래시하려면 `Now`를 사용하세요:

```go
s := r.Session()

s.Reflash()
s.Keep("status", "error")

s.Now("status", "Post published!")
```

<!-- The input that a failed form [flashes](responses.md#redirecting-with-flashed-session-data) is flash data too. The [requests guide](requests.md#old-input) shows how the next page reads it. -->
실패한 폼이 [flashes](responses.md#redirecting-with-flashed-session-data)하는 입력도 플래시 데이터입니다. [requests guide](requests.md#old-input)에서는 다음 페이지가 이 데이터를 읽는 방법을 보여 줍니다.

<a name="deleting-data"></a>
<!-- ### Deleting data -->
### Deleting data

<!-- `Forget` removes the keys you name, and `Flush` removes all of the session's data. `Flush` keeps the [CSRF token](csrf.md), so the forms the visitor has open still submit: -->
`Forget`는 지정한 키를 삭제하고, `Flush`는 세션의 모든 데이터를 삭제합니다. `Flush`는 [CSRF token](csrf.md)를 유지하므로 방문자가 열어 둔 폼을 계속 제출할 수 있습니다:

```go
r.Session().Forget("coupon", "cart.items")

r.Session().Flush()
```

<a name="regenerating-the-session-id"></a>
<!-- ### Regenerating the session ID -->
### Regenerating the session ID

<!-- Give the session a new ID when a visitor signs in, so that an attacker who planted a session ID in the visitor's browser can't use it. [Authentication](authentication.md) does this for you when users log in. If you write your own login, call `Regenerate`. It keeps the session's data under the new ID: -->
방문자가 로그인할 때 세션에 새 ID를 부여하여, 방문자의 브라우저에 세션 ID를 심어 둔 공격자가 해당 ID를 사용할 수 없도록 하세요. 사용자가 로그인하면 [Authentication](authentication.md)가 이 작업을 대신 수행합니다. 로그인 기능을 직접 작성한다면 `Regenerate`를 호출하세요. 이 메서드는 새 ID 아래에 세션 데이터를 유지합니다:

```go
r.Session().Regenerate()
```

<!-- When a visitor signs out, `Invalidate` removes the session's data and gives it a new ID. Authentication's `auth.Logout` calls it for you: -->
방문자가 로그아웃하면 `Invalidate`는 세션 데이터를 삭제하고 세션에 새 ID를 부여합니다. 인증의 `auth.Logout`가 이를 대신 호출합니다:

```go
r.Session().Invalidate()
```

<!-- Both methods also give the session a new CSRF token. With a server-side driver, such as `database`, the old ID stops working. The `cookie` driver keeps no data on the server, so a copy of an old session cookie keeps working until it expires. Use a server-side store when signing out must end the session everywhere. -->
두 메서드 모두 세션에 새 CSRF 토큰도 부여합니다. `database` 같은 서버 측 드라이버를 사용하면 이전 ID는 더 이상 작동하지 않습니다. `cookie` 드라이버는 서버에 데이터를 보관하지 않으므로, 이전 세션 쿠키의 복사본은 만료될 때까지 계속 작동합니다. 로그아웃 시 모든 곳에서 세션을 종료해야 한다면 서버 측 저장소를 사용하세요.

<a name="concurrent-requests"></a>
<!-- ## Concurrent requests -->
## Concurrent requests

<!-- Each request reads the session when it starts and saves the whole session when it finishes. When two requests for the same session overlap, such as a page's parallel API calls, the request that finishes last overwrites the other's changes. Keep data that overlapping requests change, such as a shopping cart, in your database. -->
각 요청은 시작할 때 세션을 읽고 끝날 때 세션 전체를 저장합니다. 페이지에서 병렬로 API를 호출할 때처럼 동일한 세션에 대한 두 요청이 겹치면, 마지막에 끝나는 요청이 다른 요청의 변경 사항을 덮어씁니다. 장바구니처럼 겹치는 요청들이 변경하는 데이터는 데이터베이스에 보관하세요.

<a name="session-stores-of-your-own"></a>
<!-- ## Session stores of your own -->
## Session stores of your own

<!-- To keep sessions somewhere the built-in drivers don't cover, such as DynamoDB, implement `session.Store`. A store reads, writes, and removes one session's data by its ID, and never needs to understand the data: -->
DynamoDB처럼 기본 제공 드라이버가 지원하지 않는 곳에 세션을 보관하려면 `session.Store`를 구현하세요. 저장소는 ID로 세션 하나의 데이터를 읽고, 쓰고, 삭제하며, 데이터의 내용을 이해할 필요는 없습니다:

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

<!-- Here, the `store` functions stand for your own DynamoDB code. Each method receives the request's context, so that code may reach a DynamoDB client in your [services](handlers.md#handlers-with-dependencies) with `services.From(ctx)`. -->
여기서 `store` 함수들은 직접 작성한 DynamoDB 코드를 나타냅니다. 각 메서드는 요청의 컨텍스트를 받으므로, 해당 코드는 `services.From(ctx)`를 사용하여 [services](handlers.md#handlers-with-dependencies)에 있는 DynamoDB 클라이언트에 접근할 수 있습니다.

<!-- `Read` returns `nil` and no error when it has no session with that ID or the session has expired. The store is responsible for expiring sessions. Laravel calls `Write` with every request, so if you set the lifetime on each write, the session expires once it has been idle that long. -->
`Read`는 해당 ID의 세션이 없거나 세션이 만료되었을 때 오류 없이 `nil`을 반환합니다. 세션 만료 처리는 저장소의 책임입니다. Laravel은 모든 요청에서 `Write`를 호출하므로, 쓰기 작업마다 수명을 설정하면 세션이 그 시간만큼 유휴 상태로 있으면 만료됩니다.

<!-- When `write.Existing` is `true`, store the payload only if the session is still there, as `store.DynamoPutIfExists` does above. Another request may have signed the visitor out since this one started, and an unconditional write would bring the signed-out session back. `session.Write` also carries the client's IP address, user agent, and user ID, for a store that keeps them. -->
`write.Existing`가 `true`일 때는 위의 `store.DynamoPutIfExists`처럼 세션이 여전히 존재하는 경우에만 페이로드를 저장하세요. 이 요청이 시작된 이후 다른 요청이 방문자를 로그아웃시켰을 수 있으며, 조건 없이 쓰면 로그아웃된 세션이 복원됩니다. `session.Write`에는 클라이언트의 IP 주소, 사용자 에이전트, 사용자 ID도 포함되어 있어, 이를 보관하는 저장소에서 사용할 수 있습니다.

<!-- Register the store by replacing the `StartSession` middleware in your application's [`Middleware` option](middleware.md#customizing-the-defaults), in `bootstrap/app.go`: -->
`bootstrap/app.go`에 있는 애플리케이션의 [`Middleware` option](middleware.md#customizing-the-defaults)에서 `StartSession` 미들웨어를 교체하여 저장소를 등록하세요:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.StartSession{
		Store: sessions.DynamoStore{Lifetime: cfg.Session.Lifetime},
	})
},
```

<!-- Once `StartSession` has a store of its own, `SESSION_DRIVER` may name it, as in `SESSION_DRIVER=dynamodb`. When `SESSION_ENCRYPT` is `true`, Laravel encrypts the payload before it reaches your store. A store that can't expire sessions by itself may also implement `session.GarbageCollector`, and one that keeps user IDs may implement `session.UserSessions`, so a password change ends the user's other sessions. -->
`StartSession`에 자체 저장소가 생기면 `SESSION_DRIVER=dynamodb`처럼 `SESSION_DRIVER`에서 그 이름을 지정할 수 있습니다. `SESSION_ENCRYPT`가 `true`이면 Laravel은 페이로드가 저장소에 전달되기 전에 암호화합니다. 세션을 자체적으로 만료시킬 수 없는 저장소는 `session.GarbageCollector`도 구현할 수 있으며, 사용자 ID를 보관하는 저장소는 `session.UserSessions`를 구현하여 비밀번호가 변경되면 해당 사용자의 다른 세션이 종료되도록 할 수 있습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- The [test client](testing.md) keeps its cookies between requests, as a browser does, so one test can follow a session across several requests. `AssertSessionHas` and `AssertSessionMissing` check the session as the request left it, flash data included: -->
[test client](testing.md)는 브라우저처럼 요청 간에 쿠키를 유지하므로, 하나의 테스트에서 여러 요청에 걸쳐 세션을 추적할 수 있습니다. `AssertSessionHas`와 `AssertSessionMissing`는 플래시 데이터를 포함하여 요청이 끝난 시점의 세션 상태를 확인합니다:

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

<!-- To start a request with data already in the session, such as a coupon that an earlier page stored, call `WithSession`. The client's next requests carry that session: -->
이전 페이지에서 저장한 쿠폰처럼 세션에 데이터가 이미 있는 상태로 요청을 시작하려면 `WithSession`을 호출하세요. 클라이언트의 이후 요청에는 해당 세션이 포함됩니다:

```go
func TestPlacingAnOrderUsesTheCoupon(t *testing.T) {
	client := tests.New(t)

	client.WithSession(map[string]any{"coupon": "WELCOME10"}).
		Post("/orders", url.Values{"product": {"42"}}).
		AssertSessionHas("status", "Order placed!").
		AssertSessionMissing("coupon")
}
```

<!-- Tests keep sessions in memory, and each call to `tests.New` builds a new application, so tests share no sessions. `WithSession` needs a session store, so it fails a test whose configuration sets `SESSION_DRIVER` to `cookie`. -->
테스트는 세션을 메모리에 보관하며, `tests.New`을 호출할 때마다 새 애플리케이션이 생성되므로 테스트 간에 세션을 공유하지 않습니다. `WithSession`에는 세션 저장소가 필요하므로, 구성에서 `SESSION_DRIVER`을 `cookie`으로 설정한 테스트는 실패합니다.
