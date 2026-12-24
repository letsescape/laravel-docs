<!-- # Sessions -->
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
<!-- ## Introduction -->
## Introduction

<!-- Since HTTP is stateless, sessions provide a way to store information about a user across multiple requests. For example, sessions keep track of who is logged in, store the color theme a user selected, or carry a status message across a redirect. -->
HTTP는 상태를 유지하지 않으므로 세션은 여러 요청에 걸쳐 사용자 정보를 저장하는 수단을 제공합니다. 예를 들어 로그인한 사용자를 추적하고, 사용자가 선택한 색상 테마를 저장하거나 리다이렉트 이후까지 상태 메시지를 전달합니다.

<!-- Laravel's `StartSession` middleware loads the session at the beginning of each request and saves it when the response is sent. Because the `web` [middleware group](middleware.md#middleware-groups) includes `StartSession`, every route in `routes/web.go` automatically has access to the session. Routes in `routes/api.go` are stateless by default. -->
Laravel의 `StartSession` 미들웨어는 각 요청이 시작될 때 세션을 불러오고 응답이 전송될 때 세션을 저장합니다. `web` [middleware group](middleware.md#middleware-groups)에 `StartSession`가 포함되어 있으므로 `routes/web.go`의 모든 라우트에서 자동으로 세션에 접근할 수 있습니다. `routes/api.go`의 라우트는 기본적으로 상태를 유지하지 않습니다.

<a name="configuration"></a>
<!-- ### Configuration -->
### Configuration

<!-- The `SESSION_DRIVER` environment variable configures where Laravel stores session data. New applications use the `database` driver, which is the right choice for most applications because every server shares the same sessions and sessions survive deploys. -->
`SESSION_DRIVER` 환경 변수는 Laravel이 세션 데이터를 저장할 위치를 설정합니다. 새 애플리케이션은 `database` 드라이버를 사용합니다. 모든 서버가 같은 세션을 공유하고 배포 후에도 세션이 유지되므로 대부분의 애플리케이션에 적합합니다.

<!-- Laravel includes several built-in session drivers: -->
Laravel에는 여러 내장 세션 드라이버가 있습니다.

<!--
- `database` stores sessions in a [table](#the-database-session-table) in your database.
- `redis` stores sessions in [Redis / Valkey](#redis-sessions).
- `file` stores sessions on disk in `storage/framework/sessions`.
- `cookie` stores the session in an encrypted cookie, requiring no server-side storage. It's the default when `SESSION_DRIVER` isn't set.
- `memory` stores sessions in memory and clears them when the server restarts, making it ideal for tests.
-->
- `database`는 데이터베이스의 [table](#the-database-session-table)에 세션을 저장합니다.
- `redis`는 [Redis / Valkey](#redis-sessions)에 세션을 저장합니다.
- `file`은 디스크의 `storage/framework/sessions`에 세션을 저장합니다.
- `cookie`는 암호화된 쿠키에 세션을 저장하므로 서버 측 저장소가 필요 없습니다. `SESSION_DRIVER`가 설정되지 않았을 때의 기본값입니다.
- `memory`는 메모리에 세션을 저장하며 서버가 재시작되면 지우므로 테스트에 적합합니다.

<!-- Sessions expire after `SESSION_LIFETIME` minutes of inactivity (120 minutes by default). The `cookie` driver always encrypts session data. To encrypt session data stored by the other drivers as well, set `SESSION_ENCRYPT=true`: -->
세션은 `SESSION_LIFETIME`분(기본값 120분) 동안 활동이 없으면 만료됩니다. `cookie` 드라이버는 항상 세션 데이터를 암호화합니다. 다른 드라이버가 저장하는 세션 데이터도 암호화하려면 `SESSION_ENCRYPT=true`를 설정하세요.

```ini
SESSION_DRIVER=database
SESSION_LIFETIME=120
SESSION_ENCRYPT=false
```

<!-- You may customize the session cookie itself using these environment variables, though the defaults work well for most applications: -->
다음 환경 변수로 세션 쿠키 자체를 사용자 정의할 수 있습니다. 다만 기본값은 대부분의 애플리케이션에 적합합니다.

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `SESSION_COOKIE` | The cookie's name | the app's name, as `laravel_session` |
| `SESSION_DOMAIN` | The cookie's `Domain` | none |
| `SESSION_SECURE_COOKIE` | Whether the cookie is sent only over HTTPS | when the request arrived over HTTPS |
| `SESSION_SAME_SITE` | The cookie's `SameSite` | `lax` |
| `SESSION_EXPIRE_ON_CLOSE` | Whether the session ends when the browser closes | `false` |
-->
| 변수 | 설정 항목 | 기본값 |
| --- | --- | --- |
| `SESSION_COOKIE` | 쿠키 이름 | `laravel_session` 형식의 앱 이름 |
| `SESSION_DOMAIN` | 쿠키의 `Domain` | 없음 |
| `SESSION_SECURE_COOKIE` | 쿠키를 HTTPS를 통해서만 전송할지 여부 | 요청이 HTTPS를 통해 들어온 경우 |
| `SESSION_SAME_SITE` | 쿠키의 `SameSite` | `lax` |
| `SESSION_EXPIRE_ON_CLOSE` | 브라우저를 닫을 때 세션을 종료할지 여부 | `false` |

<!-- The `cookie` driver works well as long as your sessions stay small. Browsers ignore cookies larger than 4 KB, and that limit includes any old input and validation errors flashed after a failed form submission, so a single long text field can overflow the cookie. In debug mode and in tests, a session that exceeds the cookie size limit fails the request. If you run into this limit, store less in the session or switch to the `database` or `redis` driver. -->
`cookie` 드라이버는 세션 크기가 작게 유지되는 동안 잘 작동합니다. 브라우저는 4KB보다 큰 쿠키를 무시합니다. 이 한도에는 폼 제출 실패 후 플래시된 이전 입력과 유효성 검증 오류도 포함되므로, 긴 텍스트 필드 하나만으로도 쿠키 한도를 초과할 수 있습니다. 디버그 모드와 테스트에서는 세션이 쿠키 크기 한도를 초과하면 요청이 실패합니다. 이 한도에 도달하면 세션에 저장하는 양을 줄이거나 `database` 또는 `redis` 드라이버로 전환하세요.

<a name="the-database-session-table"></a>
<!-- ### The database session table -->
### The database session table

<!-- The `database` driver stores sessions in a `sessions` table. New applications include a migration that creates this table. If your application doesn't have it yet, generate a [migration](migrations.md), which `make:migration` also adds to the `All` list in `database/migrations/migrations.go`: -->
`database` 드라이버는 세션을 `sessions` 테이블에 저장합니다. 새 애플리케이션에는 이 테이블을 생성하는 마이그레이션이 포함되어 있습니다. 애플리케이션에 아직 이 마이그레이션이 없다면 [migration](migrations.md)를 생성하세요. `make:migration`는 이를 `database/migrations/migrations.go`의 `All` 목록에도 추가합니다:

```shell
laravel make:migration create_sessions_table
```

<!-- Then call `session.CreateTable(ctx)` in the migration to create the `sessions` table with the columns the `database` driver expects: -->
그런 다음 마이그레이션에서 `session.CreateTable(ctx)`를 호출하여 `database` 드라이버가 요구하는 컬럼을 갖춘 `sessions` 테이블을 생성하세요.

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

<!-- The helper defines `user_id` with `table.ForeignID("user_id").Nullable().Index()`, matching the default `users.id` type without adding a foreign key constraint. If your users use UUIDs as primary keys, create the table with `schema.Create` and define `user_id` with `table.UUID("user_id")` instead. Each row records the signed-in user's ID, IP address, and user agent from the session's most recent request, which makes it possible to display a list of active devices to your users. -->
이 헬퍼는 외래 키 제약 조건을 추가하지 않고 기본 `users.id` 타입에 맞춰 `user_id`을 `table.ForeignID("user_id").Nullable().Index()`로 정의합니다. 사용자가 기본 키로 UUID를 사용하는 경우에는 대신 `schema.Create`로 테이블을 생성하고 `user_id`를 `table.UUID("user_id")`로 정의합니다. 각 행에는 세션의 가장 최근 요청에서 로그인한 사용자의 ID, IP 주소, 사용자 에이전트가 기록되므로 사용자에게 활성 기기 목록을 표시할 수 있습니다.

<!-- By default, the `database` driver uses your default [database connection](database.md#configuration) and a table named `sessions`. To use a [different connection](database.md#using-more-than-one-database) or table name, set `SESSION_CONNECTION` or `SESSION_TABLE`. -->
기본적으로 `database` 드라이버는 기본 [database connection](database.md#configuration)과 `sessions`라는 테이블을 사용합니다. [different connection](database.md#using-more-than-one-database)이나 다른 테이블 이름을 사용하려면 `SESSION_CONNECTION` 또는 `SESSION_TABLE`을 설정하세요.

<!-- You don't need to schedule a cleanup job, because Laravel automatically deletes expired rows on 2 out of every 100 requests using a [lottery](lottery.md). To customize these cleanup odds, set `cfg.Session.Lottery` in your options' [`Configure` function](configuration.md#changing-laravels-configuration) in `bootstrap/app.go`: -->
Laravel이 [lottery](lottery.md)를 사용하여 요청 100회 중 2회 만료된 행을 자동으로 삭제하므로 정리 잡을 예약할 필요가 없습니다. 이 정리 확률을 변경하려면 `bootstrap/app.go`에 있는 옵션의 [`Configure` function](configuration.md#changing-laravels-configuration)에서 `cfg.Session.Lottery`를 설정하세요.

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
<!-- ### Redis sessions -->
### Redis sessions

<!-- To store sessions in Redis, select the `redis` driver in your `.env` file: -->
Redis에 세션을 저장하려면 `.env` 파일에서 `redis` 드라이버를 선택하세요.

```ini
SESSION_DRIVER=redis
```

<!-- The driver uses your `default` [Redis connection](redis.md#configuration), which reads `REDIS_URL`, or the connection named by `SESSION_CONNECTION`. Redis expires idle sessions automatically, and sessions use a separate Redis database from your [cache](cache.md#the-redis-store) by default so clearing your cache doesn't sign users out. -->
이 드라이버는 `REDIS_URL`을 읽는 `default` [Redis connection](redis.md#configuration), 또는 `SESSION_CONNECTION`으로 지정한 연결을 사용합니다. Redis는 비활성 세션을 자동으로 만료시킵니다. 세션은 기본적으로 [cache](cache.md#the-redis-store)와 별도의 Redis 데이터베이스를 사용하므로 캐시를 지워도 사용자가 로그아웃되지 않습니다.

<a name="interacting-with-the-session"></a>
<!-- ## Interacting with the session -->
## Interacting with the session

<!-- To read or write session data in a handler, call `r.Session()` on the request. The `Value` method reads an item as the type you name in brackets and tells you whether it succeeded. For example, this handler reads the user's preferred theme as a string and uses the light theme if `ok` is `false`: -->
핸들러에서 세션 데이터를 읽거나 쓰려면 요청에서 `r.Session()`을 호출합니다. `Value` 메서드는 대괄호 안에 지정한 타입으로 항목을 읽고 성공 여부를 알려줍니다. 예를 들어, 이 핸들러는 사용자가 선호하는 테마를 문자열로 읽고 `ok`가 `false`이면 라이트 테마를 사용합니다:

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

<!-- Route middleware may call `r.Session()` as well. Calling `r.Session()` on a route that doesn't run `StartSession` (like an `api` route) panics, and the request fails with a server error. If your middleware runs on routes that might not have a session, check `r.HasSession()` first. -->
라우트 미들웨어에서도 `r.Session()`를 호출할 수 있습니다. `StartSession`를 실행하지 않는 라우트(예: `api` 라우트)에서 `r.Session()`를 호출하면 패닉이 발생하고 요청이 서버 오류로 실패합니다. 세션이 없을 수도 있는 라우트에서 미들웨어가 실행된다면 먼저 `r.HasSession()`를 확인하세요.

<!--
> [!NOTE]
> Laravel saves the session after your handler returns and before it sends the response. If you return a [streamed response](responses.md#streamed-responses), make any session changes in the handler before returning `web.Stream`, because Laravel calls the stream's function after the session is saved.
-->
> [!NOTE]
> Laravel은 핸들러가 반환된 후 응답을 보내기 전에 세션을 저장합니다. [streamed response](responses.md#streamed-responses)을 반환하는 경우, Laravel은 세션이 저장된 후에 스트림의 함수를 호출하므로 `web.Stream`을 반환하기 전에 핸들러에서 세션 변경을 모두 수행하세요.

<a name="retrieving-data"></a>
<!-- ### Retrieving data -->
### Retrieving data

<!-- The second result of `Value` is `false` if the key is missing, holds `nil`, or can't be converted to the requested type. You may use "dot" notation to read a nested value: -->
키가 없거나, 키에 `nil`이 들어 있거나, 요청한 타입으로 변환할 수 없으면 `Value`의 두 번째 결과는 `false`입니다. 중첩된 값을 읽을 때는 "dot" 표기법을 사용할 수 있습니다:

```go
locale, ok := r.Session().Value[string]("settings.locale")
```

<!-- If you only check `ok` to supply a default, use `ValueOr` instead. Go infers the type from the default, so you can shorten the theme example above to one line: -->
기본값을 제공하기 위해 `ok`만 확인한다면 대신 `ValueOr`을 사용하세요. Go는 기본값에서 타입을 추론하므로 위의 테마 예제를 한 줄로 줄일 수 있습니다:

```go
theme := r.Session().ValueOr("theme", "light")
```

<!-- `ValueOr` returns the default only when `Value` would report `false` for `ok`. For example, if the user turned off compact mode, this call returns the stored `false` even though the default is `true`: -->
`ValueOr`은 `Value`이 `ok`에 대해 `false`를 반환하는 경우에만 기본값을 반환합니다. 예를 들어 사용자가 컴팩트 모드를 껐다면 이 호출은 기본값이 `true`이더라도 저장된 `false`를 반환합니다:

```go
compact := r.Session().ValueOr("settings.compact", true)
```

<!-- The session stores its data as JSON. The `Get` method returns the item as JSON decoded it, or `nil` when it's missing. A number you stored as an `int` comes back from `Get` as a `float64`, and a struct comes back as a `map[string]any`: -->
세션은 데이터를 JSON으로 저장합니다. `Get` 메서드는 JSON이 디코딩한 형태로 항목을 반환하며, 항목이 없으면 `nil`을 반환합니다. `int`으로 저장한 숫자는 `Get`에서 `float64`으로 반환되고, 구조체는 `map[string]any`으로 반환됩니다:

```go
status := r.Session().Get("status")
```

<!-- To check whether an item is present and not `nil`, use `Has`. To check whether a key exists even if its value is `nil`, use `Exists`: -->
항목이 존재하며 `nil`이 아닌지 확인하려면 `Has`를 사용하세요. 값이 `nil`이더라도 키가 존재하는지 확인하려면 `Exists`를 사용하세요.

```go
if r.Session().Has("settings") {
	// ...
}

if r.Session().Exists("settings") {
	// ...
}
```

<!-- To retrieve a typed item and remove it from the session in one step, use `Pull`. Like `Value`, it converts the stored value into the type you name in brackets and returns `false` if the key is missing or doesn't fit. To retrieve a copy of every item in the session as a map, use `All`: -->
타입을 지정하여 항목을 가져오는 동시에 세션에서 제거하려면 `Pull`을 사용하세요. `Value`처럼 저장된 값을 대괄호에 지정한 타입으로 변환하며, 키가 없거나 타입에 맞지 않으면 `false`를 반환합니다. 세션의 모든 항목을 맵 형태의 사본으로 가져오려면 `All`을 사용하세요.

```go
coupon, ok := r.Session().Pull[string]("coupon")

data := r.Session().All()
```

<a name="storing-data"></a>
<!-- ### Storing data -->
### Storing data

<!-- To store an item in the session, call `Put` with a key and any value that JSON can encode, such as a string, a number, a slice, a map, or a struct with exported fields: -->
세션에 항목을 저장하려면 키와 JSON으로 인코딩할 수 있는 값을 `Put`에 전달하세요. 문자열, 숫자, 슬라이스, 맵, 공개 필드가 있는 구조체 등을 사용할 수 있습니다.

```go
r.Session().Put("theme", "dark")
```

<!-- You may also use "dot" notation to store nested values. Laravel creates the nested JSON object automatically, so you may later read it back into a struct with `Value`: -->
"점" 표기법으로 중첩 값을 저장할 수도 있습니다. Laravel이 중첩 JSON 객체를 자동으로 생성하므로 나중에 `Value`로 구조체에 읽어 올 수 있습니다.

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
<!-- ### Flash data -->
### Flash data

<!-- Sometimes you only want to store an item in the session for the next request, like a confirmation banner after a form submission. The `Flash` method stores a value for the current request and the next request, after which Laravel deletes it: -->
폼 제출 후 표시하는 확인 배너처럼, 다음 요청을 위해서만 세션에 항목을 저장하고 싶을 때가 있습니다. `Flash` 메서드는 현재 요청과 다음 요청 동안 값을 저장하며, 그 이후에는 Laravel이 해당 값을 삭제합니다:

```go
package posts

import "go.laravel.com/web"

func Store(r *web.Request) *web.Response {
	// Create the post...

	r.Session().Flash("status", "Post published!")

	return web.Redirect("/posts")
}
```

<!-- On the next request, read the flashed value with `r.Session().Value[string]("status")`. You may also flash data directly on a redirect with [`With`](responses.md#redirecting-with-flashed-session-data): -->
다음 요청에서 `r.Session().Value[string]("status")`로 플래시 값을 읽으세요. 리다이렉트에서 [`With`](responses.md#redirecting-with-flashed-session-data)로 데이터를 직접 플래시할 수도 있습니다.

```go
return web.Redirect("/posts").With("status", "Post published!")
```

<!-- If you need to keep flash data around for an additional request, call `Reflash` to keep all flashed items, or `Keep` to preserve only specific keys: -->
플래시 데이터를 한 번의 추가 요청 동안 유지하려면 `Reflash`를 호출하여 모든 플래시 항목을 유지하거나, `Keep`으로 특정 키만 유지하세요.

```go
r.Session().Reflash()
r.Session().Keep("status", "error")
```

<!-- To flash an item for the current request only, use `Now`: -->
현재 요청에 대해서만 항목을 플래시하려면 `Now`를 사용하세요.

```go
r.Session().Now("status", "Post published!")
```

<a name="deleting-data"></a>
<!-- ### Deleting data -->
### Deleting data

<!-- To remove items from the session, pass their keys to `Forget`. To clear all data from the session at once, call `Flush`. Calling `Flush` preserves the session's [CSRF token](csrf.md), so forms the user already has open can still be submitted: -->
세션에서 항목을 제거하려면 해당 키를 `Forget`에 전달하세요. 세션의 모든 데이터를 한 번에 지우려면 `Flush`를 호출하세요. `Flush`는 세션의 [CSRF token](csrf.md)을 보존하므로 사용자가 이미 열어 둔 폼도 계속 제출할 수 있습니다.

```go
r.Session().Forget("coupon")

r.Session().Flush()
```

<a name="regenerating-the-session-id"></a>
<!-- ### Regenerating the session ID -->
### Regenerating the session ID

<!-- Regenerating the session ID prevents attackers from exploiting a session fixation attack by planting a known session ID in a user's browser before they log in. Laravel's [authentication](authentication.md) regenerates the session ID automatically when a user logs in, but if you build a custom login flow, call `Regenerate`. Your existing session data is preserved under the new ID: -->
세션 ID를 재생성하면 공격자가 로그인 전에 사용자의 브라우저에 알려진 세션 ID를 심어 두는 세션 고정 공격을 막을 수 있습니다. Laravel의 [authentication](authentication.md)은 로그인할 때 세션 ID를 자동으로 재생성하지만, 사용자 정의 로그인 흐름을 만든다면 `Regenerate`를 호출하세요. 기존 세션 데이터는 새 ID 아래에 보존됩니다.

```go
r.Session().Regenerate()
```

<!-- When a user logs out, call `Invalidate` to clear all session data and generate a new session ID in one step. If you're using Laravel's built-in authentication, [`auth.Logout`](authentication.md#logging-out) already calls `Invalidate` for you: -->
사용자가 로그아웃할 때는 `Invalidate`를 호출하여 모든 세션 데이터를 지우고 새 세션 ID를 한 번에 생성하세요. Laravel의 내장 인증을 사용한다면 [`auth.Logout`](authentication.md#logging-out)이 이미 `Invalidate`를 호출합니다.

```go
r.Session().Invalidate()
```

<!-- Both `Regenerate` and `Invalidate` also generate a new CSRF token. With a server-side driver like `database` or `redis`, the old session ID stops working immediately. Because the `cookie` driver stores no state on the server, a copy of an old session cookie remains valid until it expires, so use a server-side driver when logging out must revoke the session everywhere. -->
`Regenerate`와 `Invalidate` 모두 새 CSRF 토큰도 생성합니다. `database`나 `redis` 같은 서버 측 드라이버를 사용하면 이전 세션 ID는 즉시 작동하지 않게 됩니다. `cookie` 드라이버는 서버에 상태를 저장하지 않으므로 이전 세션 쿠키의 복사본은 만료될 때까지 유효합니다. 따라서 로그아웃 시 모든 곳에서 세션을 무효화해야 한다면 서버 측 드라이버를 사용하세요.

<a name="session-stores-of-your-own"></a>
<!-- ## Session stores of your own -->
## Session stores of your own

<!-- If you need to store sessions in a backend that Laravel's built-in drivers don't cover (Memcached, for example), implement the `session.Store` interface: -->
Laravel의 내장 드라이버가 지원하지 않는 백엔드(예: Memcached)에 세션을 저장해야 한다면 `session.Store` 인터페이스를 구현하세요:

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

<!-- Laravel encodes the session for you, and encrypts it when `SESSION_ENCRYPT` is `true`, so your store saves each payload and returns it unchanged: -->
Laravel은 세션을 인코딩하고 `SESSION_ENCRYPT`가 `true`이면 암호화도 수행하므로, 스토어는 각 페이로드를 저장하고 변경 없이 반환합니다:

<!--
- `Read` returns the payload stored under the ID, or `nil` and no error when no session exists or when the session has been idle longer than its lifetime.
- `Write` stores the payload. When `write.Existing` is `true`, update the record only if the session still exists so a session destroyed by a logout while the request ran stays destroyed. `write` also holds the user's ID, IP address, and user agent for stores that record them.
- `Destroy` deletes a session (for example, after its ID is regenerated or invalidated).
-->
- `Read`는 해당 ID로 저장된 페이로드를 반환합니다. 세션이 없거나 세션의 유휴 시간이 수명을 초과한 경우에는 오류 없이 `nil`을 반환합니다.
- `Write`는 페이로드를 저장합니다. `write.Existing`이 `true`이면 세션이 여전히 존재할 때만 레코드를 업데이트하여, 요청 실행 중 로그아웃으로 삭제된 세션이 삭제된 상태로 유지되도록 하세요. `write`에는 사용자 ID, IP 주소, 사용자 에이전트를 기록하는 스토어를 위해 이러한 정보도 포함되어 있습니다.
- `Destroy`는 세션을 삭제합니다(예: 세션 ID가 재생성되거나 무효화된 후).

<!-- Each method receives the request's context, so your store may reach a client in your [services](services.md#in-jobs-commands-and-domain-packages) with `services.From(ctx)`. -->
각 메서드는 요청의 컨텍스트를 받으므로, 스토어는 `services.From(ctx)`을 사용하여 [services](services.md#in-jobs-commands-and-domain-packages)의 클라이언트에 접근할 수 있습니다.

<!-- Two additional interfaces are optional. Implement `session.GarbageCollector` to delete expired sessions when your backend doesn't expire keys automatically, and implement `session.UserSessions` to delete a user's other sessions when they change their password if your store can look up sessions by user ID. -->
두 가지 추가 인터페이스는 선택 사항입니다. 백엔드가 키를 자동으로 만료시키지 않는다면 `session.GarbageCollector`를 구현하여 만료된 세션을 삭제하세요. 저장소가 사용자 ID로 세션을 조회할 수 있다면 `session.UserSessions`를 구현하여 비밀번호 변경 시 사용자의 다른 세션을 삭제하세요.

<!-- Once you've implemented the store, register it under a name in your options' `Register` function in `bootstrap/app.go`, then select it with `SESSION_DRIVER=memcached`: -->
저장소를 구현한 뒤 `bootstrap/app.go`에 있는 옵션의 `Register` 함수에서 이름을 지정해 등록하고 `SESSION_DRIVER=memcached`로 선택하세요.

```go
Register: func(app *laravel.Registrar) error {
	app.SessionStore("memcached", &sessions.MemcachedStore{
		Addr:     app.Env().String("MEMCACHED_ADDR", "127.0.0.1:11211"),
		Lifetime: 2 * time.Hour,
	})

	return nil
},
```

<!-- Because `SESSION_DRIVER` chooses the store, your tests stay on the `memory` driver they select for you. A package registers a custom driver the same way with `app.SessionStore("memcached", store)` inside its `Register` method. To learn more, check out the packages guide's section on [what a package can add](packages.md#what-a-package-can-add). -->
`SESSION_DRIVER`가 저장소를 선택하므로 테스트에서는 테스트가 선택한 `memory` 드라이버를 계속 사용합니다. 패키지도 같은 방식으로 `Register` 메서드 안에서 `app.SessionStore("memcached", store)`를 호출해 사용자 정의 드라이버를 등록합니다. 자세한 내용은 패키지 가이드의 [what a package can add](packages.md#what-a-package-can-add)를 참고하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` session driver by default. To seed a request with session data, call `WithSession`. To assert what the request left in the session (including flash data), use `AssertSessionHas` and `AssertSessionMissing`: -->
테스트는 기본적으로 `memory` 세션 드라이버를 사용합니다. 요청에 세션 데이터를 미리 넣으려면 `WithSession`을 호출하세요. 요청이 세션에 남긴 값(플래시 데이터 포함)을 검증하려면 `AssertSessionHas`와 `AssertSessionMissing`을 사용하세요.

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

<!-- To verify only that a key exists in the session without asserting its exact value, use `AssertSessionPresent`. To learn more about carrying a session across multiple requests or following a second browser, check out the testing guide's section on [cookies and sessions](testing.md#cookies-and-sessions). -->
정확한 값은 검증하지 않고 세션에 키가 존재하는지만 확인하려면 `AssertSessionPresent`를 사용하세요. 여러 요청에 걸쳐 세션을 유지하거나 두 번째 브라우저를 추적하는 방법은 테스트 가이드의 [cookies and sessions](testing.md#cookies-and-sessions)를 참고하세요.
