<!-- # Session -->
# Session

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
HTTP는 상태를 유지하지 않으므로 세션을 사용하면 여러 요청에 걸쳐 사용자 정보를 저장할 수 있습니다. 예를 들어 로그인한 사용자를 추적하거나, 사용자가 선택한 색상 테마를 저장하거나, 리다이렉트 후에도 상태 메시지를 전달할 수 있습니다.

<!-- Laravel's `StartSession` middleware loads the session at the beginning of each request and saves it when the response is sent. Because the `web` [middleware group](middleware.md#middleware-groups) includes `StartSession`, every route in `src/routes/web.rs` automatically has access to the session. Routes in `src/routes/api.rs` are stateless and don't start a session. -->
Laravel의 `StartSession` 미들웨어는 각 요청이 시작될 때 세션을 읽고 응답을 보낼 때 저장합니다. `web` [middleware group](middleware.md#middleware-groups)에 `StartSession`이 포함되므로 `src/routes/web.rs`의 모든 라우트는 자동으로 세션에 접근할 수 있습니다. `src/routes/api.rs`의 라우트는 상태를 유지하지 않으며 세션을 시작하지 않습니다.

<a name="configuration"></a>
<!-- ### Configuration -->
### Configuration

<!-- The `SESSION_DRIVER` environment variable configures where Laravel stores session data. New applications use the `database` driver, which is the right choice for most applications because every server shares the same sessions and sessions survive deploys. -->
`SESSION_DRIVER` 환경 변수로 세션 데이터의 저장 위치를 설정합니다. 새 애플리케이션은 `database` 드라이버를 사용합니다. 모든 서버가 같은 세션을 공유하고 배포 후에도 세션을 유지하므로 대부분의 애플리케이션에 적합합니다.

<!-- Laravel includes several built-in session drivers: -->
Laravel에는 여러 세션 드라이버가 기본으로 포함됩니다.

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
- `cookie`는 암호화된 쿠키에 세션을 저장하므로 서버 측 저장소가 필요 없습니다. `SESSION_DRIVER`를 설정하지 않았을 때의 기본값입니다.
- `memory`는 메모리에 세션을 저장하고 서버를 다시 시작할 때 삭제하므로 테스트에 적합합니다.

<!-- Sessions expire after `SESSION_LIFETIME` minutes of inactivity (120 minutes by default). The `cookie` driver always encrypts session data. To encrypt session data stored by the other drivers as well, set `SESSION_ENCRYPT=true`: -->
세션은 `SESSION_LIFETIME`분 동안 활동이 없으면 만료됩니다. 기본값은 120분입니다. `cookie` 드라이버는 항상 세션 데이터를 암호화합니다. 다른 드라이버의 세션 데이터도 암호화하려면 `SESSION_ENCRYPT=true`를 설정하세요.

```ini
SESSION_DRIVER=database
SESSION_LIFETIME=120
SESSION_ENCRYPT=false
```

<!-- You may customize the session cookie itself using these environment variables, though the defaults work well for most applications: -->
대부분의 애플리케이션에는 기본값이 적합하지만, 다음 환경 변수로 세션 쿠키 자체를 조정할 수 있습니다.

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `SESSION_COOKIE` | The cookie's name | the app's name, as `my_app_session` |
| `SESSION_DOMAIN` | The cookie's `Domain` | none |
| `SESSION_SECURE_COOKIE` | Whether the cookie is sent only over HTTPS | when `APP_URL` is `https` |
| `SESSION_SAME_SITE` | The cookie's `SameSite` | `lax` |
| `SESSION_EXPIRE_ON_CLOSE` | Whether the session ends when the browser closes | `false` |
-->
| 변수 | 설정 항목 | 기본값 |
| --- | --- | --- |
| `SESSION_COOKIE` | 쿠키 이름 | `my_app_session` 형식의 앱 이름 |
| `SESSION_DOMAIN` | 쿠키의 `Domain` | 없음 |
| `SESSION_SECURE_COOKIE` | 쿠키를 HTTPS로만 전송할지 여부 | `APP_URL`이 `https`일 때 |
| `SESSION_SAME_SITE` | 쿠키의 `SameSite` | `lax` |
| `SESSION_EXPIRE_ON_CLOSE` | 브라우저를 닫을 때 세션을 종료할지 여부 | `false` |

<!-- The `cookie` driver works well as long as your sessions stay small. Browsers ignore cookies larger than 4 KB, and that limit includes any old input and validation errors flashed after a failed form submission, so a single long text field can overflow the cookie. In debug mode and in tests, a session that exceeds the cookie size limit fails the request. If you run into this limit, store less in the session or switch to the `database` or `redis` driver. -->
`cookie` 드라이버는 세션 크기가 작게 유지되는 한 잘 동작합니다. 브라우저는 4KB보다 큰 쿠키를 무시합니다. 이 제한에는 폼 전송 실패 후 플래시 데이터로 저장한 이전 입력과 유효성 검증 오류도 포함되므로 긴 텍스트 필드 하나로 쿠키 용량을 초과할 수 있습니다. 디버그 모드와 테스트에서는 세션이 쿠키 크기 제한을 초과하면 요청이 실패합니다. 이 제한에 도달하면 세션에 저장하는 양을 줄이거나 `database` 또는 `redis` 드라이버로 전환하세요.

<a name="the-database-session-table"></a>
<!-- ### The database session table -->
### The database session table

<!-- The `database` driver stores sessions in a `sessions` table. New applications include this table in their initial migration alongside the `users` table. If your application doesn't have it yet, add a [migration](migrations.md) that holds only the `session::table!` macro, which creates the table: -->
`database` 드라이버는 `sessions` 테이블에 세션을 저장합니다. 새 애플리케이션의 초기 마이그레이션에는 `users` 테이블과 함께 이 테이블이 포함됩니다. 아직 테이블이 없다면 이를 생성하는 `session::table!` 매크로만 포함한 [migration](migrations.md)을 추가하세요.

```rust
// database/migrations/2026_01_01_000000_create_sessions_table.rs
laravel::session::table!();
```

<!-- If you'd like to change the table (for example, storing UUIDs in `user_id` because your users use UUIDs as primary keys), replace the macro with the migration it stands for and edit it. For UUIDs, define `user_id` with `table.uuid("user_id")`: -->
테이블을 변경하려면(예를 들어, 사용자가 UUID를 기본 키로 사용하므로 `user_id`에 UUID를 저장하는 경우), 매크로를 해당 매크로가 나타내는 마이그레이션으로 바꾸고 수정하세요. UUID의 경우 `table.uuid("user_id")`를 사용하여 `user_id`을 정의하세요:

```rust
// database/migrations/2026_01_01_000000_create_sessions_table.rs
use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("sessions", |table| {
            table.string("id").primary();
            table.big_integer("user_id").nullable().index();
            table.string("ip_address").length(45).nullable();
            table.text("user_agent").nullable();
            table.long_text("payload");
            table.timestamp("last_activity").index();
        })
        .await
}
```

<!-- Each row records the signed-in user's ID, IP address, and user agent from the session's most recent request, which makes it possible to display a list of active devices to your users. -->
각 행은 해당 세션의 가장 최근 요청에서 로그인한 사용자의 ID, IP 주소, 사용자 에이전트를 기록하므로 사용자에게 활성 기기 목록을 표시할 수 있습니다.

<!-- By default, the `database` driver uses your default [database connection](database.md#configuration) and a table named `sessions`. To use a different connection or table name, set `SESSION_CONNECTION` or `SESSION_TABLE`. -->
`database` 드라이버는 기본적으로 기본 [database connection](database.md#configuration)과 `sessions` 테이블을 사용합니다. 다른 연결이나 테이블을 사용하려면 `SESSION_CONNECTION` 또는 `SESSION_TABLE`을 설정하세요.

<!-- You don't need to schedule a cleanup job, because Laravel automatically deletes expired rows on 2 out of every 100 requests using a [lottery](lottery.md). To customize these cleanup odds, set the `lottery` field in `src/config/session.rs`: -->
Laravel은 [lottery](lottery.md)를 사용해 요청 100건 중 2건에서 만료된 행을 자동 삭제하므로 정리 잡을 예약할 필요가 없습니다. 정리 확률을 조정하려면 `src/config/session.rs`의 `lottery` 필드를 설정하세요.

```rust
// src/config/session.rs
use laravel::config::session::Session;
use laravel::config::{self, Env};
use laravel::lottery::Lottery;

#[config::section]
fn session(env: &Env) -> Session {
    Session {
        lottery: Lottery::odds(1, 50),
        ..Session::from_env(env)
    }
}
```

<a name="redis-sessions"></a>
<!-- ### Redis sessions -->
### Redis sessions

<!-- To store sessions in Redis, add Laravel's `redis` Cargo feature to `laravel-rust` in your `Cargo.toml`: -->
Redis에 세션을 저장하려면 `Cargo.toml`의 `laravel-rust`에 Laravel의 `redis` Cargo 기능을 추가하세요.

```toml
[dependencies]
laravel-rust = { version = "0.1", features = ["database-postgres", "redis"] }
```

<!-- Then select the `redis` driver in your `.env` file: -->
그런 다음 `.env` 파일에서 `redis` 드라이버를 선택합니다.

```ini
SESSION_DRIVER=redis
```

<!-- The driver uses your default [Redis connection](redis.md#configuration), or the connection named by `SESSION_CONNECTION`. Redis expires idle sessions automatically, and sessions use a separate Redis database from your cache by default so clearing your cache doesn't sign users out. -->
이 드라이버는 기본 [Redis connection](redis.md#configuration) 또는 `SESSION_CONNECTION`으로 지정한 연결을 사용합니다. Redis는 유휴 세션을 자동 만료시킵니다. 기본적으로 세션은 캐시와 별도의 Redis 데이터베이스를 사용하므로 캐시를 지워도 사용자가 로그아웃되지 않습니다.

<a name="interacting-with-the-session"></a>
<!-- ## Interacting with the session -->
## Interacting with the session

<!-- To read or write session data in a handler, take a `Session` argument. `Session` is included in the [prelude](prelude.md): -->
핸들러에서 세션 데이터를 읽거나 쓰려면 `Session` 인수를 받으세요. `Session`은 [prelude](prelude.md)에 포함됩니다.

```rust
use laravel::prelude::*;

pub async fn show(session: Session) -> String {
    let theme: Option<String> = session.get("theme");

    format!("You're using the {} theme", theme.as_deref().unwrap_or("light"))
}
```

<!-- Route middleware may take a `Session` argument as well. Taking `Session` on a route that doesn't run `StartSession`, like an `api` route, fails the request with a server error. If your handler already takes a `Request` argument, or runs on a route that might not have a session, call `request.session()` instead, which returns a `laravel::Result<&Session>`. -->
라우트 미들웨어도 `Session` 인수를 받을 수 있습니다. `api` 라우트처럼 `StartSession`를 실행하지 않는 라우트에서 `Session`을 받으면 서버 오류로 요청이 실패합니다. 핸들러가 이미 `Request` 인수를 받거나 세션이 없을 수도 있는 라우트에서 실행된다면, 대신 `request.session()`를 호출하세요. 이 메서드는 `laravel::Result<&Session>`을 반환합니다.

<!--
> [!NOTE]
> Laravel saves the session after your handler returns and before it sends the response body. If you return a [streamed response](responses.md#streamed-responses), make any session changes in the handler before returning the stream.
-->
> [!NOTE]
> Laravel은 핸들러가 반환된 후 응답 본문을 보내기 전에 세션을 저장합니다. [streamed response](responses.md#streamed-responses)을 반환하는 경우, 스트림을 반환하기 전에 핸들러에서 세션 변경을 모두 수행하세요.

<a name="retrieving-data"></a>
<!-- ### Retrieving data -->
### Retrieving data

<!-- The `get` method retrieves an item from the session and deserializes it into the type you ask for. It returns `None` if the key is missing or if the stored value doesn't match the requested type. You may use "dot" notation to read nested values: -->
`get` 메서드는 세션에서 항목을 가져와 요청한 타입으로 역직렬화합니다. 키가 없거나 저장된 값이 요청한 타입과 맞지 않으면 `None`을 반환합니다. 중첩된 값은 "점" 표기법으로 읽을 수 있습니다.

```rust
let theme: Option<String> = session.get("settings.theme");

let locale: String = session.get("settings.locale").unwrap_or_else(|| "en".to_owned());
```

<!-- To check whether an item is present and not `null`, use `has`. To check whether a key exists even if its value is `null`, use `exists`: -->
항목이 존재하며 `null`이 아닌지 확인하려면 `has`를 사용하세요. 값이 `null`이어도 키가 존재하는지 확인하려면 `exists`를 사용합니다.

```rust
if session.has("settings") {
    // ...
}

if session.exists("settings") {
    // ...
}
```

<!-- To retrieve an item and remove it from the session in one step, use `pull`. To retrieve every item in the session as a JSON map, use `all`: -->
항목을 가져오면서 세션에서 제거하려면 `pull`을 사용하세요. 세션의 모든 항목을 JSON 맵으로 가져오려면 `all`을 사용합니다.

```rust
let coupon: Option<String> = session.pull("coupon");

let data = session.all();
```

<a name="storing-data"></a>
<!-- ### Storing data -->
### Storing data

<!-- To store an item in the session, call `put` with a key and any value that implements `Serialize`: -->
세션에 항목을 저장하려면 키와 `Serialize`를 구현한 값을 전달해 `put`을 호출하세요.

```rust
session.put("theme", "dark");
```

<!-- You may also use "dot" notation to store nested values. Laravel creates the nested JSON object automatically, so you may later read it back into a struct (or a `serde_json::Value`) with `session.get("settings")`: -->
중첩된 값을 저장할 때도 "점" 표기법을 사용할 수 있습니다. Laravel이 중첩된 JSON 객체를 자동으로 생성하므로 나중에 `session.get("settings")`로 구조체나 `serde_json::Value`로 읽을 수 있습니다.

```rust
#[derive(Deserialize)]
pub struct Settings {
    pub theme: String,
    pub locale: String,
}

session.put("settings.theme", "dark");
session.put("settings.locale", "fr");

let settings: Option<Settings> = session.get("settings");
```

<a name="flash-data"></a>
<!-- ### Flash data -->
### Flash data

<!-- Sometimes you only want to store an item in the session for the next request, such as a confirmation banner after a form submission. The `flash` method stores a value for the current request and the next request, after which Laravel deletes it: -->
폼 전송 후 확인 배너처럼 다음 요청까지만 항목을 세션에 저장하고 싶을 때가 있습니다. `flash` 메서드는 현재 요청과 다음 요청 동안 값을 저장하며, 그 후 Laravel이 삭제합니다.

```rust
use laravel::prelude::*;

pub async fn store(session: Session) -> laravel::Result<Redirect> {
    // Create the post...

    session.flash("status", "Post published!");

    Ok(Redirect::to("/posts"))
}
```

<!-- On the next request, read the flashed value with `session.get("status")`. You may also flash data directly on a redirect with [`with`](responses.md#redirecting-with-flashed-session-data): -->
다음 요청에서는 `session.get("status")`로 플래시 값을 읽습니다. [`with`](responses.md#redirecting-with-flashed-session-data)로 리다이렉트에서 직접 데이터를 플래시할 수도 있습니다.

```rust
Ok(Redirect::to("/posts").with("status", "Post published!"))
```

<!-- If you need to keep flash data around for an additional request, call `reflash` to keep all flashed items, or `keep` to preserve only specific keys: -->
플래시 데이터를 한 번 더 유지하려면 `reflash`로 모든 플래시 항목을 유지하거나 `keep`으로 특정 키만 보존하세요.

```rust
session.reflash();
session.keep(["status", "error"]);
```

<!-- To flash an item for the current request only, use `now`: -->
현재 요청에만 항목을 플래시하려면 `now`를 사용합니다.

```rust
session.now("status", "Post published!");
```

<a name="deleting-data"></a>
<!-- ### Deleting data -->
### Deleting data

<!-- To remove a single item from the session, call `forget`. To clear all data from the session at once, call `flush`. Calling `flush` preserves the session's [CSRF token](csrf.md), so forms the user already has open can still be submitted: -->
세션에서 항목 하나를 제거하려면 `forget`을 호출합니다. 모든 데이터를 한 번에 지우려면 `flush`를 호출합니다. `flush`는 세션의 [CSRF token](csrf.md)을 보존하므로 사용자가 이미 열어 놓은 폼도 계속 제출할 수 있습니다.

```rust
session.forget("coupon");

session.flush();
```

<a name="regenerating-the-session-id"></a>
<!-- ### Regenerating the session ID -->
### Regenerating the session ID

<!-- Regenerating the session ID prevents attackers from exploiting a session fixation attack by planting a known session ID in a user's browser before they log in. Laravel's [authentication](authentication.md) regenerates the session ID automatically when a user logs in, but if you build a custom login flow, call `regenerate`. Your existing session data is preserved under the new ID: -->
세션 ID를 다시 생성하면 공격자가 로그인 전에 사용자의 브라우저에 알려진 세션 ID를 심는 세션 고정 공격을 방지할 수 있습니다. Laravel의 [authentication](authentication.md)은 로그인할 때 세션 ID를 자동으로 다시 생성하지만, 직접 로그인 흐름을 구현한다면 `regenerate`를 호출하세요. 기존 세션 데이터는 새 ID에 보존됩니다.

```rust
session.regenerate()?;
```

<!-- When a user logs out, call `invalidate` to clear all session data and generate a new session ID in one step. If you're using Laravel's built-in authentication, [`auth.logout()`](authentication.md#logging-out) already calls `invalidate` for you: -->
로그아웃할 때는 `invalidate`를 호출해 모든 세션 데이터를 지우고 새 세션 ID를 한 번에 생성하세요. Laravel 내장 인증을 사용하면 [`auth.logout()`](authentication.md#logging-out)이 이미 `invalidate`를 호출합니다.

```rust
session.invalidate()?;
```

<!-- Both `regenerate` and `invalidate` also generate a new CSRF token. With a server-side driver like `database` or `redis`, the old session ID stops working immediately. Because the `cookie` driver stores no state on the server, a copy of an old session cookie remains valid until it expires, so use a server-side driver when logging out must revoke the session everywhere. -->
`regenerate`과 `invalidate`은 모두 새 CSRF 토큰도 생성합니다. `database`나 `redis` 같은 서버 측 드라이버를 사용하면 이전 세션 ID는 즉시 작동을 멈춥니다. `cookie` 드라이버는 서버에 상태를 저장하지 않으므로 이전 세션 쿠키의 사본은 만료될 때까지 유효합니다. 따라서 로그아웃 시 모든 곳에서 세션을 무효화해야 한다면 서버 측 드라이버를 사용하세요.

<a name="session-stores-of-your-own"></a>
<!-- ## Session stores of your own -->
## Session stores of your own

<!-- If you need to store sessions in a backend that Laravel's built-in drivers don't cover, like Memcached, implement the `SessionStore` trait: -->
Memcached처럼 Laravel의 내장 드라이버가 지원하지 않는 백엔드에 세션을 저장해야 한다면 `SessionStore` 트레이트를 구현하세요:

```rust
use std::time::Duration;

use laravel::session::{Identity, SessionStore, Write};

pub struct MemcachedStore {
    // Your Memcached client...
}

impl SessionStore for MemcachedStore {
    async fn read(&self, id: &str, lifetime: Duration) -> laravel::Result<Option<String>> {
        // Return the payload stored under the ID...
        todo!()
    }

    async fn write(
        &self,
        id: &str,
        payload: String,
        lifetime: Duration,
        identity: &Identity,
        write: Write,
    ) -> laravel::Result<()> {
        // Store the payload under the ID, and expire it after the lifetime...
        todo!()
    }

    async fn destroy(&self, id: &str) -> laravel::Result<()> {
        // Delete the payload stored under the ID...
        todo!()
    }
}
```

<!-- Laravel serializes and encrypts the session for you, so your store saves each payload and returns it unchanged: -->
Laravel이 세션의 직렬화와 암호화를 처리하므로, 저장소는 각 페이로드를 저장하고 변경 없이 반환합니다:

<!--
- `read` returns the payload stored under the ID, or `None` when no session exists or when the session has been idle longer than `lifetime`.
- `write` stores the payload. When `write` is `Write::Existing`, update the record only if the session still exists so a session destroyed by a logout while the request ran stays destroyed. `identity` holds the user's ID, IP address, and user agent for stores that record them.
- `destroy` deletes a session (for example, after its ID is regenerated or invalidated).
-->
- `read`은 해당 ID로 저장된 페이로드를 반환하며, 세션이 없거나 세션의 유휴 시간이 `lifetime`보다 길면 `None`을 반환합니다.
- `write`는 페이로드를 저장합니다. `write`가 `Write::Existing`이면 세션이 여전히 존재하는 경우에만 레코드를 업데이트하여, 요청 실행 중 로그아웃으로 삭제된 세션이 삭제된 상태로 유지되도록 하세요. `identity`은 사용자 ID, IP 주소, 사용자 에이전트를 기록하는 저장소를 위해 이 정보들을 보관합니다.
- `destroy`는 세션을 삭제합니다(예를 들어, 세션 ID가 재생성되거나 무효화된 후).

<!-- Two additional methods are optional. Implement `collect_garbage` to delete expired sessions when your backend doesn't expire keys automatically, and implement `destroy_others` to delete a user's other sessions when they change their password if your store can look up sessions by user ID. -->
두 가지 추가 메서드는 선택 사항입니다. 백엔드가 키를 자동으로 만료시키지 않는 경우 만료된 세션을 삭제하도록 `collect_garbage`을 구현하세요. 저장소가 사용자 ID로 세션을 조회할 수 있다면, 사용자가 비밀번호를 변경할 때 해당 사용자의 다른 세션을 삭제하도록 `destroy_others`을 구현하세요.

<!-- Once you've implemented the store, register it as a driver in `src/app.rs` and select it with `SESSION_DRIVER=memcached`: -->
저장소 구현을 마치면 `src/app.rs`에 드라이버로 등록하고 `SESSION_DRIVER=memcached`로 선택하세요.

```rust
use laravel::prelude::*;

Application::configure()
    .with_services(|app| {
        app.sessions().extend("memcached", |_app| async { Ok(MemcachedStore {}) });
    })
```

<!-- The factory receives the [container](container.md), so it may resolve services like a client registered as a singleton. A package may register a custom driver by calling `app.sessions().extend(...)` inside its [service provider's](packages.md#service-providers) `register` method. -->
팩터리는 [container](container.md)을 받으므로 싱글턴으로 등록된 클라이언트 같은 서비스를 해결할 수 있습니다. 패키지는 자체 [service provider's](packages.md#service-providers)의 `register` 메서드 내에서 `app.sessions().extend(...)`을 호출하여 사용자 정의 드라이버를 등록할 수 있습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` session driver by default. To seed a request with session data, call `with_session`. To assert what the request left in the session (including flash data), use `assert_session_has` and `assert_session_missing`: -->
테스트는 기본적으로 `memory` 세션 드라이버를 사용합니다. 요청에 초기 세션 데이터를 넣으려면 `with_session`을 호출하세요. 플래시 데이터를 포함해 요청이 세션에 남긴 내용을 검증하려면 `assert_session_has`와 `assert_session_missing`을 사용합니다.

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn placing_an_order_uses_the_coupon(app: Application) {
    app.post("/orders")
        .with_session(json!({ "coupon": "WELCOME10" }))
        .await
        .assert_session_has("status", "Order placed!")
        .assert_session_missing("coupon");
}
```

<!-- To verify only that a key exists in the session without asserting its exact value, use `assert_session_present`. To learn more about inspecting session values with custom assertions or carrying a session across multiple requests, check out the testing guide's section on [cookies and sessions](testing.md#cookies-and-sessions). -->
정확한 값 대신 세션에 키가 존재하는지만 검증하려면 `assert_session_present`를 사용하세요. 사용자 정의 단언으로 세션 값을 검사하거나 여러 요청에서 세션을 이어 사용하는 방법은 테스트 안내의 [cookies and sessions](testing.md#cookies-and-sessions)를 참고하세요.
