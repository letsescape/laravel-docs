<!-- # Session -->
# Session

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

<!-- HTTP is stateless, so each request arrives knowing nothing about the requests before it. Sessions let your application remember a user from one request to the next: who is signed in, the theme they picked, or a status message to show after a redirect. -->
HTTP는 상태를 유지하지 않으므로 각 요청은 이전 요청에 대한 정보 없이 도착합니다. 세션을 사용하면 애플리케이션이 요청 간에 사용자를 기억할 수 있습니다. 누가 로그인했는지, 어떤 테마를 선택했는지, 리디렉션 후 어떤 상태 메시지를 표시할지 등의 정보를 기억할 수 있습니다.

<!-- The `StartSession` middleware starts the session. The `web` [middleware group](middleware.md#middleware-groups) includes it, so every route in your web route file has a session. Routes in the `api` group are stateless and have none. -->
`StartSession` 미들웨어는 세션을 시작합니다. `web` [middleware group](middleware.md#middleware-groups)에 이 미들웨어가 포함되어 있으므로 웹 라우트 파일의 모든 라우트에는 세션이 있습니다. `api` 그룹의 라우트는 상태를 유지하지 않으며 세션이 없습니다.

<a name="configuration"></a>
<!-- ### Configuration -->
### Configuration

<!-- The `SESSION_DRIVER` environment variable sets where Laravel keeps session data: -->
`SESSION_DRIVER` 환경 변수는 Laravel이 세션 데이터를 보관할 위치를 설정합니다:

<!--
- `cookie`, the default, keeps the session in an encrypted cookie, so it needs no storage.
- `file` keeps sessions in `storage/framework/sessions`.
- `database` keeps sessions in a [table](#the-database-session-table) in your database.
- `redis` keeps sessions in [Redis](#redis-sessions).
- `memory` keeps sessions in the server's memory and loses them when it restarts, so it's for tests.
-->
- 기본값인 `cookie`는 세션을 암호화된 쿠키에 보관하므로 저장소가 필요하지 않습니다.
- `file`는 세션을 `storage/framework/sessions`에 보관합니다.
- `database`는 세션을 데이터베이스의 [table](#the-database-session-table)에 보관합니다.
- `redis`는 세션을 [Redis](#redis-sessions)에 보관합니다.
- `memory`는 세션을 서버 메모리에 보관하며 서버가 다시 시작되면 세션이 사라지므로 테스트용입니다.

<!-- Sessions expire after `SESSION_LIFETIME` minutes without a request, 120 by default. The `cookie` driver always encrypts the session. To encrypt the data that the other drivers store too, set `SESSION_ENCRYPT=true`: -->
세션은 요청 없이 `SESSION_LIFETIME`분이 지나면 만료되며, 기본값은 120입니다. `cookie` 드라이버는 항상 세션을 암호화합니다. 다른 드라이버가 저장하는 데이터도 암호화하려면 `SESSION_ENCRYPT=true`를 설정하세요:

```ini
SESSION_DRIVER=database
SESSION_LIFETIME=120
SESSION_ENCRYPT=false
```

<!-- The session cookie's own settings come from these variables. The defaults are right for most applications: -->
세션 쿠키 자체의 설정은 다음 변수에서 가져옵니다. 기본값은 대부분의 애플리케이션에 적합합니다:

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
| `SESSION_EXPIRE_ON_CLOSE` | 브라우저를 닫을 때 세션이 종료되는지 여부 | `false` |

<!-- The `cookie` driver is fine while your sessions stay small. Browsers ignore cookies larger than 4 KB, and the limit includes the input and errors that a failed form flashes, so one long text field can fill the cookie. In debug mode and in tests, a session too large for its cookie fails the request. If you see this error, store less in the session, or switch to the `database` or `redis` driver. -->
세션 크기가 작게 유지되는 동안에는 `cookie` 드라이버로 충분합니다. 브라우저는 4 KB보다 큰 쿠키를 무시하며, 이 제한에는 폼 처리 실패 시 플래시 데이터로 저장되는 입력값과 오류도 포함되므로 긴 텍스트 필드 하나만으로도 쿠키가 가득 찰 수 있습니다. 디버그 모드와 테스트에서는 세션이 쿠키에 담기기에 너무 크면 요청이 실패합니다. 이 오류가 발생하면 세션에 저장하는 데이터를 줄이거나 `database` 또는 `redis` 드라이버로 전환하세요.

<a name="the-database-session-table"></a>
<!-- ### The database session table -->
### The database session table

<!-- The `database` driver needs a table to hold the sessions. Create it in a [migration](migrations.md): -->
`database` 드라이버에는 세션을 저장할 테이블이 필요합니다. [migration](migrations.md)에서 테이블을 생성하세요:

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
            table.medium_text("payload");
            table.big_integer("last_activity").index();
        })
        .await
}
```

<!-- If your users have UUIDs, create `user_id` with `table.uuid("user_id")` instead. Each row records the signed-in user's ID, IP address, and user agent as of the session's latest request, so you may use the table to show users the devices they're signed in on. -->
사용자가 UUID를 사용한다면 대신 `table.uuid("user_id")`로 `user_id`를 생성하세요. 각 행에는 세션의 가장 최근 요청 시점을 기준으로 로그인한 사용자의 ID, IP 주소, 사용자 에이전트가 기록되므로, 이 테이블을 사용해 사용자에게 현재 로그인된 기기를 보여줄 수 있습니다.

<!-- The driver uses your default [database connection](database.md#configuration) and a table named `sessions`. To use another connection or table, set `SESSION_CONNECTION` or `SESSION_TABLE`. You don't need to schedule a cleanup, because Laravel deletes expired rows on 2 requests in 100. -->
이 드라이버는 기본 [database connection](database.md#configuration) 및 `sessions`라는 이름의 테이블을 사용합니다. 다른 연결이나 테이블을 사용하려면 `SESSION_CONNECTION` 또는 `SESSION_TABLE`를 설정하세요. Laravel이 요청 100회 중 2회에 만료된 행을 삭제하므로 정리 작업을 예약할 필요가 없습니다.

<a name="redis-sessions"></a>
<!-- ### Redis sessions -->
### Redis sessions

<!-- The `redis` driver needs Laravel's `redis` Cargo feature. Then select it in your environment: -->
`redis` 드라이버에는 Laravel의 `redis` Cargo 기능이 필요합니다. 그런 다음 환경 설정에서 이 드라이버를 선택하세요:

```ini
SESSION_DRIVER=redis
```

<!-- The driver uses your default [Redis connection](redis.md#configuration), or the one `SESSION_CONNECTION` names. Redis expires idle sessions itself. Sessions and the cache use different Redis databases by default, so clearing your cache doesn't sign anyone out. -->
이 드라이버는 기본 [Redis connection](redis.md#configuration) 또는 `SESSION_CONNECTION`에 지정된 연결을 사용합니다. Redis는 유휴 세션을 자체적으로 만료시킵니다. 세션과 캐시는 기본적으로 서로 다른 Redis 데이터베이스를 사용하므로 캐시를 지워도 사용자가 로그아웃되지 않습니다.

<a name="interacting-with-the-session"></a>
<!-- ## Interacting with the session -->
## Interacting with the session

<!-- To use the session, take a `Session` argument in your handler. `Session` is in the [prelude](prelude.md): -->
세션을 사용하려면 핸들러에서 `Session` 인수를 받으세요. `Session`는 [prelude](prelude.md)에 포함되어 있습니다:

```rust
use laravel::prelude::*;

pub async fn show(session: Session) -> String {
    let theme: Option<String> = session.get("theme");

    format!("You're using the {} theme", theme.as_deref().unwrap_or("light"))
}
```

<!-- Route middleware may take a `Session` argument too. On a route without a session, such as an `api` route, the request fails with a server error that says the session is missing. Where a request may have no session, call `request.session()` instead, which returns a `Result`. -->
라우트 미들웨어도 `Session` 인수를 받을 수 있습니다. `api` 라우트처럼 세션이 없는 라우트에서는 세션이 없다는 서버 오류와 함께 요청이 실패합니다. 요청에 세션이 없을 수도 있는 경우에는 대신 `request.session()`를 호출하세요. 이 메서드는 `Result`를 반환합니다.

<!-- Laravel saves the session after your handler returns, before it sends the response body. If you return a [streamed response](responses.md#streamed-responses), change the session before you return it. -->
Laravel은 핸들러가 반환된 후 응답 본문을 보내기 전에 세션을 저장합니다. [streamed response](responses.md#streamed-responses)을 반환하는 경우, 반환하기 전에 세션을 변경하세요.

<a name="retrieving-data"></a>
<!-- ### Retrieving data -->
### Retrieving data

<!-- The `get` method returns an item as the type you ask for. It returns `None` when the session doesn't have the item, and also when the item holds another type, such as a number you read as a `String`. Keys may use "dot" notation to reach into nested data: -->
`get` 메서드는 요청한 타입으로 항목을 반환합니다. 세션에 항목이 없거나, 숫자를 `String` 타입으로 읽는 경우처럼 항목에 다른 타입의 값이 들어 있으면 `None`을 반환합니다. 키에 "점" 표기법을 사용하여 중첩 데이터에 접근할 수 있습니다:

```rust
let theme: Option<String> = session.get("settings.theme");

let locale: String = session.get("settings.locale").unwrap_or_else(|| "en".to_owned());
```

<!-- To determine whether the session has an item, use `has`. It returns `false` when the item is `null`. To include `null` items, use `exists`: -->
세션에 항목이 있는지 확인하려면 `has`을 사용하세요. 항목이 `null`이면 `false`을 반환합니다. `null` 항목도 포함하려면 `exists`을 사용하세요:

```rust
if session.has("settings") {
    // ...
}
```

<!-- To retrieve an item and delete it in one call, use `pull`. To retrieve all of the session's data as a JSON map, use `all`: -->
한 번의 호출로 항목을 가져오고 삭제하려면 `pull`을 사용하세요. 세션의 모든 데이터를 JSON 맵으로 가져오려면 `all`을 사용하세요:

```rust
let coupon: Option<String> = session.pull("coupon");
```

<a name="storing-data"></a>
<!-- ### Storing data -->
### Storing data

<!-- To store an item in the session, use `put`. It accepts any value that implements `Serialize`, and a dotted key creates the nested data, so `get("settings")` returns both of these items: -->
세션에 항목을 저장하려면 `put`을 사용하세요. `Serialize`을 구현하는 모든 값을 받으며, 점으로 구분된 키를 사용하면 중첩 데이터가 생성되므로 `get("settings")`은 다음 두 항목을 모두 반환합니다:

```rust
session.put("settings.theme", "dark");
session.put("settings.locale", "fr");
```

<a name="flash-data"></a>
<!-- ### Flash data -->
### Flash data

<!-- Sometimes you need an item only for the next request, such as a status message after a form submission. The `flash` method stores an item for the current request and the next one, then the session deletes it: -->
폼 제출 후의 상태 메시지처럼 다음 요청에만 항목이 필요한 경우가 있습니다. `flash` 메서드는 현재 요청과 다음 요청을 위해 항목을 저장하며, 그 후 세션에서 해당 항목을 삭제합니다:

```rust
use laravel::prelude::*;

pub async fn store(session: Session) -> laravel::Result<Redirect> {
    // Create the post...

    session.flash("status", "Post published!");

    Ok(Redirect::to("/posts"))
}
```

<!-- The next page reads the message with `get`, like any other item. You may also flash data as part of the redirect, with [`with`](responses.md#redirecting-with-flashed-session-data): -->
다음 페이지에서는 다른 항목과 마찬가지로 `get`으로 메시지를 읽습니다. [`with`](responses.md#redirecting-with-flashed-session-data)을 사용하여 리디렉션의 일부로 데이터를 플래시할 수도 있습니다:

```rust
Ok(Redirect::to("/posts").with("status", "Post published!"))
```

<!-- To keep all of the flash data for another request, use `reflash`. To keep only some of it, use `keep`. To flash data for the current request only, use `now`: -->
모든 플래시 데이터를 한 번 더 요청할 때까지 유지하려면 `reflash`을 사용하세요. 일부만 유지하려면 `keep`을 사용하세요. 현재 요청에만 데이터를 플래시하려면 `now`을 사용하세요:

```rust
session.reflash();
session.keep(["status", "error"]);

session.now("status", "Post published!");
```

<a name="deleting-data"></a>
<!-- ### Deleting data -->
### Deleting data

<!-- The `forget` method removes an item from the session. To remove all of the session's data, use `flush`. It keeps the [CSRF token](csrf.md), so the user's open forms still submit: -->
`forget` 메서드는 세션에서 항목을 제거합니다. 세션의 모든 데이터를 제거하려면 `flush`을 사용하세요. [CSRF token](csrf.md)은 유지되므로 사용자가 열어 둔 폼도 계속 제출할 수 있습니다:

```rust
session.forget("coupon");

session.flush();
```

<a name="regenerating-the-session-id"></a>
<!-- ### Regenerating the session ID -->
### Regenerating the session ID

<!-- Give the session a new ID when a user logs in, so that an attacker who planted a session ID in the user's browser can't use it. [Authentication](authentication.md) does this for you when users log in. If you write your own login, call `regenerate`. The session keeps its data under the new ID: -->
사용자가 로그인할 때 세션에 새 ID를 부여하면, 사용자의 브라우저에 세션 ID를 심어 둔 공격자가 해당 ID를 사용할 수 없게 됩니다. [Authentication](authentication.md)은 사용자가 로그인할 때 이 작업을 수행합니다. 로그인 기능을 직접 작성한다면 `regenerate`을 호출하세요. 세션은 새 ID로 데이터를 유지합니다:

```rust
session.regenerate()?;
```

<!-- When a user logs out, `invalidate` removes the session's data and gives it a new ID. Authentication's `logout` calls it for you: -->
사용자가 로그아웃하면 `invalidate`은 세션의 데이터를 제거하고 새 ID를 부여합니다. 인증 기능의 `logout`이 이를 호출해 줍니다:

```rust
session.invalidate()?;
```

<!-- Both methods also give the session a new CSRF token. With a server-side driver, such as `database`, the old ID stops working. The `cookie` driver keeps no data on the server, so a copy of an old session cookie keeps working until it expires. Use a server-side driver when logging out must end the session everywhere. -->
두 메서드는 모두 세션에 새 CSRF 토큰도 부여합니다. `database`과 같은 서버 측 드라이버를 사용하면 이전 ID는 더 이상 작동하지 않습니다. `cookie` 드라이버는 서버에 데이터를 보관하지 않으므로 이전 세션 쿠키의 복사본은 만료될 때까지 계속 작동합니다. 로그아웃할 때 모든 곳에서 세션을 종료해야 한다면 서버 측 드라이버를 사용하세요.

<a name="concurrent-requests"></a>
<!-- ## Concurrent requests -->
## Concurrent requests

<!-- Each request reads the session when it starts and saves the whole session when it finishes. When two requests for the same session overlap, such as a page's parallel API calls, the request that finishes last overwrites the other's changes. Keep data that overlapping requests change, such as a shopping cart, in your database instead of the session. -->
각 요청은 시작할 때 세션을 읽고 완료될 때 세션 전체를 저장합니다. 페이지의 병렬 API 호출처럼 동일한 세션에 대한 두 요청이 겹치면, 마지막으로 완료되는 요청이 다른 요청의 변경 사항을 덮어씁니다. 장바구니처럼 겹치는 요청들이 변경하는 데이터는 세션 대신 데이터베이스에 보관하세요.

<a name="session-stores-of-your-own"></a>
<!-- ## Session stores of your own -->
## Session stores of your own

<!-- To keep sessions somewhere the built-in drivers don't cover, such as Memcached, implement the `SessionStore` trait: -->
Memcached처럼 내장 드라이버가 지원하지 않는 곳에 세션을 보관하려면 `SessionStore` 트레이트를 구현하세요:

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
- `read` returns the payload stored under the ID. It returns `None` when there's none, or when the session has been idle longer than `lifetime`.
- `write` stores the payload. When `write` is `Write::Existing`, store it only if the session is still stored, so a session that a logout destroyed while the request ran stays destroyed. `identity` holds the user's ID, IP address, and user agent, for stores that keep them.
- `destroy` deletes a session, such as after its ID is regenerated.
-->
- `read`은 해당 ID로 저장된 페이로드를 반환합니다. 저장된 페이로드가 없거나 세션이 `lifetime`보다 오래 유휴 상태였다면 `None`을 반환합니다.
- `write`은 페이로드를 저장합니다. `write`이 `Write::Existing`인 경우, 세션이 여전히 저장되어 있을 때만 페이로드를 저장하세요. 이렇게 하면 요청 실행 중 로그아웃으로 삭제된 세션이 삭제된 상태로 유지됩니다. `identity`에는 사용자 ID, IP 주소, 사용자 에이전트가 들어 있으며, 이 정보를 보관하는 저장소에서 사용합니다.
- `destroy`은 세션 ID가 재생성된 후와 같은 경우에 세션을 삭제합니다.

<!-- Two more methods are optional. Implement `collect_garbage` to delete expired sessions when your storage doesn't expire them itself. Implement `destroy_others` to delete a user's other sessions when they change their password, if your store can find sessions by user. -->
두 가지 메서드는 선택 사항입니다. 저장소 자체에서 세션을 만료시키지 않는 경우, 만료된 세션을 삭제하도록 `collect_garbage`를 구현하세요. 저장소에서 사용자별로 세션을 찾을 수 있다면, 사용자가 비밀번호를 변경할 때 해당 사용자의 다른 세션을 삭제하도록 `destroy_others`를 구현하세요.

<!-- Then register the store as a driver in `src/app.rs`, and select it with `SESSION_DRIVER=memcached`: -->
그런 다음 `src/app.rs`에서 저장소를 드라이버로 등록하고, `SESSION_DRIVER=memcached`로 선택하세요:

```rust
Application::configure()
    .with_services(|app| {
        app.sessions().extend("memcached", |_app| async { Ok(MemcachedStore {}) });
    })
```

<!-- The factory receives the [container](container.md), so it may resolve services, such as a client you registered as a singleton. A package registers its driver the same way, in its [service provider's](providers.md) `register` method. -->
팩터리는 [container](container.md)를 전달받으므로 싱글턴으로 등록한 클라이언트 같은 서비스를 확인하여 가져올 수 있습니다. 패키지도 자신의 [service provider's](providers.md) `register` 메서드에서 같은 방식으로 드라이버를 등록합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` driver. To start a request with session data, use `with_session`. To check what the request left in the session, including flash data, use `assert_session_has` and `assert_session_missing`: -->
테스트는 `memory` 드라이버를 사용합니다. 세션 데이터를 포함하여 요청을 시작하려면 `with_session`를 사용하세요. 플래시 데이터를 포함하여 요청이 세션에 남긴 내용을 확인하려면 `assert_session_has`와 `assert_session_missing`를 사용하세요:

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

<!-- [Testing](testing.md#cookies-and-sessions) shows how to carry a session from one request to the next. -->
[Testing](testing.md#cookies-and-sessions)에서는 한 요청에서 다음 요청으로 세션을 이어가는 방법을 보여 줍니다.
