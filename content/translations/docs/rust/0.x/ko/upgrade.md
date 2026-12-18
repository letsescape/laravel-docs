<!-- # Upgrade guide -->
# Upgrade guide

<!-- This guide records breaking API changes, default behavior changes, and notable migrations between releases of Laravel for Rust (`laravel-rust`). -->
이 가이드는 Rust용 Laravel(`laravel-rust`) 릴리스 간의 호환성을 깨뜨리는 API 변경, 기본 동작 변경, 주요 마이그레이션을 기록합니다.

<!-- When upgrading across multiple versions, apply each version section between your previous version and your target version in order from oldest to newest. -->
여러 버전에 걸쳐 업그레이드할 때는 이전 버전과 목표 버전 사이의 각 버전 섹션을 오래된 버전부터 최신 버전 순서로 적용하세요.

---

<a name="unreleased"></a>
<!-- ## Unreleased -->
## Unreleased

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### `laravel::str::Ulid` is now `ulid` 3 -->
#### `laravel::str::Ulid` is now `ulid` 3

<!-- Laravel now depends on `ulid` 3, and `laravel::str::Ulid` re-exports its `Ulid`. A few of its methods changed: -->
이제 Laravel은 `ulid` 3에 의존하며, `laravel::str::Ulid`는 해당 라이브러리의 `Ulid`를 다시 내보냅니다. 일부 메서드가 변경되었습니다:

<!--
| Before | After |
| --- | --- |
| `Ulid::new()` | `Ulid::generate()` |
| `ulid.to_str(&mut buf)` | `ulid.array_to_str(&mut buf)`, which takes a `[u8; 26]` and can't fail |
| `ulid.increment()` returns `Option<Ulid>` | returns `Result<Ulid, Ulid>` |
| `Ulid::with_source(&mut rng)` takes a `rand` 0.9 RNG | takes a `rand` 0.10 RNG |
-->
| 이전 | 이후 |
| --- | --- |
| `Ulid::new()` | `Ulid::generate()` |
| `ulid.to_str(&mut buf)` | `[u8; 26]`를 받으며 실패할 수 없는 `ulid.array_to_str(&mut buf)` |
| `ulid.increment()`는 `Option<Ulid>`를 반환합니다 | `Result<Ulid, Ulid>`를 반환합니다 |
| `Ulid::with_source(&mut rng)`는 `rand` 0.9 RNG를 받습니다 | `rand` 0.10 RNG를 받습니다 |

<!-- **What to search for:** `Ulid::new(`, `.to_str(`, `.increment()`, and `with_source` across `src/`, `database/`, and `tests/`, and `ulid =` in `Cargo.toml`. -->
**검색할 항목:** `src/`, `database/`, `tests/` 전반에서 `Ulid::new(`, `.to_str(`, `.increment()`, `with_source`을 검색하고, `Cargo.toml`에서 `ulid =`을 검색합니다.

<!-- If your `Cargo.toml` depends on `ulid` directly, for example to use `ulid::Ulid` as a model key, bump it to `"3"`. A `Ulid` from `ulid` 1 is a different type, so it no longer implements `ModelKey` or converts to and from database values. -->
예를 들어 `ulid::Ulid`를 모델 키로 사용하기 위해 `Cargo.toml`이 `ulid`에 직접 의존한다면 버전을 `"3"`으로 올리세요. `ulid` 1의 `Ulid`는 다른 타입이므로 더 이상 `ModelKey`을 구현하지 않으며 데이터베이스 값과 서로 변환할 수 없습니다.

---

<a name="v0-3-0"></a>
<!-- ## v0.3.0 -->
## v0.3.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### CSRF token mismatches return `403` with `TokenMismatch` -->
#### CSRF token mismatches return `403` with `TokenMismatch`

<!-- `PreventRequestForgery` now rejects missing or mismatched CSRF tokens with `403 Forbidden`, the `laravel::http::middleware::TokenMismatch` error, and an `X-CSRF-Error: token-mismatch` response header instead of the non-standard `419 Page Expired` status code. The built-in `419 => "Page Expired"` reason phrase override has also been removed because IETF `draft-ietf-httpbis-pre-denied` assigns `419` to `Purpose Declined`. -->
이제 `PreventRequestForgery`는 CSRF 토큰이 없거나 일치하지 않는 경우 비표준 상태 코드인 `419 Page Expired` 대신 `403 Forbidden`, `laravel::http::middleware::TokenMismatch` 오류, `X-CSRF-Error: token-mismatch` 응답 헤더로 요청을 거부합니다. IETF `draft-ietf-httpbis-pre-denied`가 `419`에 `Purpose Declined`를 할당하므로 내장된 `419 => "Page Expired"` 사유 문구 재정의도 제거되었습니다.

<!-- **What to search for:** `419` and `Page Expired` across `src/` and `tests/`. -->
**검색할 항목:** `src/`와 `tests/` 전반에서 `419`과 `Page Expired`을 검색합니다.

<!-- If you handle expired Inertia forms in `src/app.rs`, match `TokenMismatch` in `errors.render` (or `error.is::<TokenMismatch>()` in `errors.respond`) instead of checking `response.status() == 419` so other `403` responses, such as authorization denials, are not redirected: -->
`src/app.rs`에서 만료된 Inertia 폼을 처리한다면 `response.status() == 419`를 확인하는 대신 `errors.render`에서 `TokenMismatch`을 매칭하세요. 또는 `errors.respond`에서 `error.is::<TokenMismatch>()`를 사용하세요. 이렇게 하면 인가 거부와 같은 다른 `403` 응답은 리다이렉트되지 않습니다:

```rust
use laravel::http::middleware::TokenMismatch;
use laravel::prelude::*;

Application::configure()
    .with_errors(|errors, _| {
        errors.render(|_: &TokenMismatch, request, _| {
            if request.header("X-Inertia").is_some() {
                return Some(
                    Redirect::back()
                        .status(303)
                        .with("status", "The page expired. Please try again."),
                );
            }

            None
        });
    })
```

<!-- Frontend code that checked for `status === 419` (such as an Inertia `httpException` listener or `fetch` handler) should check the `X-CSRF-Error` response header (`headers["x-csrf-error"] === "token-mismatch"`) instead. -->
`status === 419`를 확인하던 프런트엔드 코드(Inertia `httpException` 리스너나 `fetch` 핸들러 등)는 대신 `X-CSRF-Error` 응답 헤더(`headers["x-csrf-error"] === "token-mismatch"`)를 확인해야 합니다.

<!-- #### Unified database API and removal of `laravel::db::sqlx` -->
#### Unified database API and removal of `laravel::db::sqlx`

<!-- Laravel replaced `sqlx` with its own internal driver layer over `tokio-postgres`, `mysql_async`, and `rusqlite`. The dual `Any*` and generic `Connection<DB>` APIs have collapsed into one set of concrete types under `laravel::db`, and `laravel::db::sqlx` and `laravel::db::Backend` have been removed. -->
Laravel은 `sqlx`를 `tokio-postgres`, `mysql_async`, `rusqlite` 위에 구축한 자체 내부 드라이버 계층으로 대체했습니다. 이원화되어 있던 `Any*` API와 제네릭 `Connection<DB>` API는 `laravel::db` 아래의 단일 구체 타입 집합으로 통합되었으며, `laravel::db::sqlx`과 `laravel::db::Backend`은 제거되었습니다.

<!-- **What to search for:** `AnyConnection`, `AnyTransaction`, `AnyQuery`, `AnyRow`, `AnyQueryResult`, `AnyResultSet`, `connection_for`, `default_connection_for`, `db::sqlx`, `sqlx::`, `PgConnectOptions`, `MySqlConnectOptions`, `SqliteConnectOptions`, and `Backend` across `src/`, `database/`, and `tests/`. -->
**검색할 항목:** `src/`, `database/`, `tests/` 전반에서 `AnyConnection`, `AnyTransaction`, `AnyQuery`, `AnyRow`, `AnyQueryResult`, `AnyResultSet`, `connection_for`, `default_connection_for`, `db::sqlx`, `sqlx::`, `PgConnectOptions`, `MySqlConnectOptions`, `SqliteConnectOptions`, `Backend`을 검색합니다.

<!--
| Before | After |
| --- | --- |
| `laravel::db::AnyConnection` | `laravel::db::Connection` |
| `laravel::db::AnyTransaction<'_>` | `laravel::db::Transaction<'_>` |
| `laravel::db::AnyQuery<'_>` | `laravel::db::Query<'_>` |
| `laravel::db::AnyRow` | `laravel::db::Row` |
| `laravel::db::AnyQueryResult` | `laravel::db::QueryResult` |
| `laravel::db::AnyResultSet` | `laravel::db::ResultSet` |
| `laravel::db::connection_for::<DB>(name)` | `laravel::db::connection(name)` |
| `laravel::db::default_connection_for::<DB>()` | `laravel::db::default_connection()` |
| `laravel::db::sqlx::AssertSqlSafe` | `laravel::db::AssertSqlSafe` |
| `laravel::db::sqlx::Error` | `laravel::db::DatabaseError` |
| `sqlx::postgres::PgConnectOptions` | `laravel::config::database::PostgresOptions` |
| `sqlx::mysql::MySqlConnectOptions` | `laravel::config::database::MySqlOptions` |
| `sqlx::sqlite::SqliteConnectOptions` | `laravel::config::database::SqliteOptions` |
-->
| 이전 | 이후 |
| --- | --- |
| `laravel::db::AnyConnection` | `laravel::db::Connection` |
| `laravel::db::AnyTransaction<'_>` | `laravel::db::Transaction<'_>` |
| `laravel::db::AnyQuery<'_>` | `laravel::db::Query<'_>` |
| `laravel::db::AnyRow` | `laravel::db::Row` |
| `laravel::db::AnyQueryResult` | `laravel::db::QueryResult` |
| `laravel::db::AnyResultSet` | `laravel::db::ResultSet` |
| `laravel::db::connection_for::<DB>(name)` | `laravel::db::connection(name)` |
| `laravel::db::default_connection_for::<DB>()` | `laravel::db::default_connection()` |
| `laravel::db::sqlx::AssertSqlSafe` | `laravel::db::AssertSqlSafe` |
| `laravel::db::sqlx::Error` | `laravel::db::DatabaseError` |
| `sqlx::postgres::PgConnectOptions` | `laravel::config::database::PostgresOptions` |
| `sqlx::mysql::MySqlConnectOptions` | `laravel::config::database::MySqlOptions` |
| `sqlx::sqlite::SqliteConnectOptions` | `laravel::config::database::SqliteOptions` |

<!-- Update migration signatures in `database/migrations/` to take `&mut Transaction<'_>` or `&Connection`: -->
`database/migrations/`의 마이그레이션 시그니처가 `&mut Transaction<'_>` 또는 `&Connection`를 받도록 업데이트합니다:

```rust
// Before (database/migrations/0001_01_01_000000_create_users_table.rs)
use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema().create("users", |table| {
        table.id();
        table.string("email").unique();
    }).await?;

    Ok(())
}
```

```rust
// After (database/migrations/0001_01_01_000000_create_users_table.rs)
use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema().create("users", |table| {
        table.id();
        table.string("email").unique();
    }).await?;

    Ok(())
}
```

<!-- Replace `connection_for`, `default_connection_for`, `AnyConnection`, `AnyRow`, and `sqlx::AssertSqlSafe` in application code, repositories, and manual `FromRow` or `Decode` implementations: -->
애플리케이션 코드, 리포지토리, 수동으로 구현한 `FromRow` 또는 `Decode`에서 `connection_for`, `default_connection_for`, `AnyConnection`, `AnyRow`, `sqlx::AssertSqlSafe`를 교체합니다:

```rust
// Before
use laravel::db::{self, AnyRow, FromRow};
use laravel::db::sqlx::AssertSqlSafe;

let connection = db::default_connection_for::<db::sqlx::Postgres>()?;

let rows: Vec<AnyRow> = connection
    .query(AssertSqlSafe(format!("SELECT id FROM {table}")))
    .select()
    .await?;

impl FromRow for Summary {
    fn from_row(row: &AnyRow) -> laravel::Result<Self> {
        Ok(Self { id: row.try_get("id")? })
    }
}
```

```rust
// After
use laravel::db::{self, AssertSqlSafe, FromRow, Row};

let connection = db::default_connection()?;

let rows: Vec<Row> = connection
    .query(AssertSqlSafe(format!("SELECT id FROM {table}")))
    .select()
    .await?;

impl FromRow for Summary {
    fn from_row(row: &Row) -> laravel::Result<Self> {
        Ok(Self { id: row.try_get("id")? })
    }
}
```

<!-- Replace `sqlx::Error` downcasts with `laravel::db::DatabaseError` and `as_server_error()` (or use the helper functions `db::is_unique_violation`, `db::is_foreign_key_violation`, `db::is_check_violation`, and `db::is_lost_connection`): -->
`sqlx::Error` 다운캐스트를 `laravel::db::DatabaseError`과 `as_server_error()`로 교체합니다. 또는 헬퍼 함수 `db::is_unique_violation`, `db::is_foreign_key_violation`, `db::is_check_violation`, `db::is_lost_connection`을 사용합니다:

```rust
// Before
if let Some(error) = err.downcast_ref::<laravel::db::sqlx::Error>() {
    if let Some(db_error) = error.as_database_error() {
        let code = db_error.code();
    }
}
```

```rust
// After
if let Some(error) = err.downcast_ref::<laravel::db::DatabaseError>() {
    if let Some(server) = error.as_server_error() {
        let code = server.code.as_deref();
    }
}
```

<!-- If your application configures connections programmatically with `ConnectionConfig::postgres`, `ConnectionConfig::mysql`, `ConnectionConfig::mariadb`, or `ConnectionConfig::sqlite`, switch from `sqlx`'s connect options to Laravel's option types in `laravel::config::database`: -->
애플리케이션에서 `ConnectionConfig::postgres`, `ConnectionConfig::mysql`, `ConnectionConfig::mariadb` 또는 `ConnectionConfig::sqlite`으로 연결을 프로그래밍 방식으로 설정하는 경우, `sqlx`의 연결 옵션 대신 `laravel::config::database`에 있는 Laravel의 옵션 타입을 사용합니다:

```rust
// Before
use laravel::config::database::ConnectionConfig;
use laravel::db::sqlx::postgres::{PgConnectOptions, PgSslMode};

let config = ConnectionConfig::postgres(
    PgConnectOptions::new()
        .host("db.internal")
        .database("app")
        .ssl_mode(PgSslMode::VerifyFull),
);
```

```rust
// After
use laravel::config::database::{ConnectionConfig, PostgresOptions, SslMode};

let config = ConnectionConfig::postgres(
    PostgresOptions::new()
        .host("db.internal")
        .database("app")
        .ssl_mode(SslMode::VerifyFull),
);
```

<!-- URL-based configuration (`DATABASE_URL` and `ConnectionConfig::url(...)`) did not change. If your `Cargo.toml` imported `sqlx` only to name types re-exported by Laravel, remove that dependency. -->
URL 기반 설정(`DATABASE_URL` 및 `ConnectionConfig::url(...)`)은 변경되지 않았습니다. `Cargo.toml`에서 Laravel이 재내보내는 타입의 이름을 지정하기 위해서만 `sqlx`을 가져왔다면 해당 의존성을 제거합니다.

---

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **PostgreSQL type-aware statement caching, query plans, and native enums.** Connections keep PostgreSQL's default `plan_cache_mode` (`auto`), cache prepared statements by SQL text and parameter types, and retry once outside a transaction when DDL invalidates a cached plan (`0A000` or `26000`). If an application needs custom query plans on every execution for skewed columns or partial indexes, configure `.initialize("SET plan_cache_mode = 'force_custom_plan'")` on the connection. Adding `statement_cache_capacity=0` to the connection URL (or calling `.statement_cache_capacity(0)` on `PostgresOptions`) uses unnamed statements for transaction-mode poolers such as PgBouncer. Native PostgreSQL `ENUM` columns bind and cursor-paginate from Rust string and `#[derive(Enum)]` values without manual casts. Because string, `Ulid`, JSON, and `Vector` bindings let PostgreSQL infer their SQL type from context, raw SQL expressions that give no type hint for those parameters, such as `concat('%', $1, '%')` or `($1 IS NULL OR status = $2)`, need an explicit cast like `$1::text`.
- **Fallbacks handle only `GET` and `HEAD`.** Any other request to an unknown URI, such as a form posted to a page that doesn't exist, now gets a `404` without running the fallback or its middleware, so it no longer gets a `403` from `PreventRequestForgery`. If a fallback must accept other methods, such as one that forwards requests to another application, register it with `route.any("/{*path}", ..)` instead.
- **Laravel answers unknown API URIs with a JSON `404`.** When your application registers API routes, Laravel registers a fallback under the API prefix, so a request for a URI such as `/api/missing` gets `{"message":"Not Found"}` without starting a session. A fallback in `src/routes/api.rs` still takes its place. `route:list` now lists `/api/{fallback}`.
- **The server closes idle connections after 75 seconds.** A connection that sends no request for 75 seconds is now closed, while active requests, event streams, and upgraded connections such as WebSockets stay open. If a reverse proxy or load balancer sits in front of `serve`, keep `SERVER_IDLE_TIMEOUT` above the proxy's upstream idle timeout, or set it to `0` to keep idle connections open.
- **API routes answer a wrong method with a JSON `405`.** A request such as `POST /api/version` for a `GET` route now gets `{"message":"Method Not Allowed"}` instead of an HTML page.
- **Remove the fallback workarounds (optional).** Remove `.without_middleware::<PreventRequestForgery>()` from the fallback in `src/routes/web.rs`, and remove `route.fallback(async || laravel::abort(404))` from `src/routes/api.rs`:
-->
- **PostgreSQL 타입을 고려한 구문 캐싱, 쿼리 플랜 및 네이티브 enum.** 연결은 PostgreSQL의 기본 `plan_cache_mode`(`auto`)을 유지하고, SQL 텍스트와 파라미터 타입을 기준으로 준비된 구문을 캐시하며, DDL이 캐시된 플랜을 무효화하면 트랜잭션 밖에서 한 번 재시도합니다(`0A000` 또는 `26000`). 애플리케이션에서 데이터가 편중된 컬럼이나 부분 인덱스 때문에 실행할 때마다 커스텀 쿼리 플랜이 필요하다면 연결에 `.initialize("SET plan_cache_mode = 'force_custom_plan'")`을 설정합니다. 연결 URL에 `statement_cache_capacity=0`를 추가하거나 `PostgresOptions`에서 `.statement_cache_capacity(0)`을 호출하면 PgBouncer와 같은 트랜잭션 모드 풀러에 대해 이름 없는 구문을 사용합니다. 네이티브 PostgreSQL `ENUM` 컬럼은 수동 cast 없이 Rust 문자열과 `#[derive(Enum)]` 값을 바인딩하고 해당 값으로 커서 페이지네이션을 수행할 수 있습니다. 문자열, `Ulid`, JSON, `Vector` 바인딩에서는 PostgreSQL이 문맥에서 SQL 타입을 추론하므로, `concat('%', $1, '%')` 또는 `($1 IS NULL OR status = $2)`처럼 해당 파라미터에 타입 힌트를 제공하지 않는 원시 SQL 표현식에는 `$1::text`와 같은 명시적 cast가 필요합니다.
- **폴백은 `GET` 및 `HEAD`만 처리합니다.** 존재하지 않는 페이지에 폼을 제출하는 경우처럼 알 수 없는 URI에 대한 다른 요청은 이제 폴백이나 해당 미들웨어를 실행하지 않고 `404`을 반환하므로, 더 이상 `PreventRequestForgery`에서 `403`을 받지 않습니다. 요청을 다른 애플리케이션으로 전달하는 폴백처럼 다른 메서드를 받아야 하는 경우에는 대신 `route.any("/{*path}", ..)`으로 등록합니다.
- **Laravel은 알 수 없는 API URI에 JSON `404`을 응답합니다.** 애플리케이션에서 API 라우트를 등록하면 Laravel이 API 접두사 아래에 폴백을 등록하므로, `/api/missing`와 같은 URI에 대한 요청은 세션을 시작하지 않고 `{"message":"Not Found"}`을 받습니다. `src/routes/api.rs`에 있는 폴백은 여전히 이를 대신합니다. 이제 `route:list`에 `/api/{fallback}`이 표시됩니다.
- **서버가 75초 후 유휴 연결을 닫습니다.** 이제 75초 동안 요청을 보내지 않은 연결은 닫히지만, 활성 요청, 이벤트 스트림, WebSockets와 같은 업그레이드된 연결은 열린 상태로 유지됩니다. `serve` 앞에 리버스 프록시나 로드 밸런서가 있다면 `SERVER_IDLE_TIMEOUT`을 프록시의 업스트림 유휴 타임아웃보다 크게 유지하거나, 유휴 연결을 열린 상태로 유지하려면 `0`으로 설정합니다.
- **API 라우트는 잘못된 메서드에 JSON `405`을 응답합니다.** 이제 `GET` 라우트에 대한 `POST /api/version`과 같은 요청은 HTML 페이지 대신 `{"message":"Method Not Allowed"}`을 받습니다.
- **폴백 우회 방법 제거(선택 사항).** `src/routes/web.rs`의 폴백에서 `.without_middleware::<PreventRequestForgery>()`을 제거하고, `src/routes/api.rs`에서 `route.fallback(async || laravel::abort(404))`을 제거합니다:

```rust
// Before
route
    .fallback(async || laravel::abort(404))
    .without_middleware::<PreventRequestForgery>();

// After
route.fallback(async || laravel::abort(404));
```

---

<a name="v0-2-0"></a>
<!-- ## v0.2.0 -->
## v0.2.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### Declare `laravel::db::migrations!` at module level -->
#### Declare `laravel::db::migrations!` at module level

<!-- `laravel::db::migrations!` has moved from an expression-position macro (`laravel::db::migrations!("database/migrations")`) to a module-level declaration (`laravel::db::migrations!(fn migrations = "database/migrations");`) that defines a function returning `Migrations`. Moving the generated migration modules out of function bodies lets `rust-analyzer` index your migration files for completion, hover, go-to-definition, and inline diagnostics without `E0583` path errors. -->
`laravel::db::migrations!`는 표현식 위치에 사용하는 매크로(`laravel::db::migrations!("database/migrations")`)에서 `Migrations`를 반환하는 함수를 정의하는 모듈 수준 선언(`laravel::db::migrations!(fn migrations = "database/migrations");`)으로 변경되었습니다. 생성된 마이그레이션 모듈을 함수 본문 밖으로 옮기면 `rust-analyzer`가 `E0583` 경로 오류 없이 마이그레이션 파일을 인덱싱하여 자동 완성, 호버, 정의로 이동, 인라인 진단을 제공할 수 있습니다.

<!-- **What to search for:** `migrations!(` across `src/` (especially `src/app.rs`, service providers implementing `ServiceProvider::register`, and any custom test helpers). -->
**검색 대상:** `src/` 전체에서 `migrations!(`를 검색하세요(특히 `src/app.rs`, `ServiceProvider::register`를 구현하는 서비스 프로바이더, 사용자 정의 테스트 헬퍼).

```rust
// Before (src/app.rs)
pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(laravel::db::migrations!("database/migrations"))
        .with_schema(laravel::db::schema!("database/schema"))
        // ...
}
```

```rust
// After (src/app.rs)
laravel::db::migrations!(fn migrations = "database/migrations");

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(migrations())
        .with_schema(laravel::db::schema!("database/schema"))
        // ...
}
```

<!-- Update service providers that register package or module migrations in the same way: -->
패키지 또는 모듈 마이그레이션을 등록하는 서비스 프로바이더도 같은 방식으로 업데이트하세요:

```rust
// Before (service provider)
impl ServiceProvider for BillingServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.migrations().add(laravel::db::migrations!("database/migrations"));
    }
}
```

```rust
// After (service provider)
laravel::db::migrations!(fn migrations = "database/migrations");

impl ServiceProvider for BillingServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.migrations().add(migrations());
    }
}
```

<!-- You may add a visibility modifier (`pub fn migrations = "..."` or `pub(crate) fn migrations = "..."`) if you need to call the generated function from another module. `laravel::db::schema!("database/schema")` did not change. -->
생성된 함수를 다른 모듈에서 호출해야 한다면 가시성 한정자(`pub fn migrations = "..."` 또는 `pub(crate) fn migrations = "..."`)를 추가할 수 있습니다. `laravel::db::schema!("database/schema")`는 변경되지 않았습니다.

---

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **Sticky database connections default to `true`.** Requests, console commands, and queued jobs that write to a database connection with read replicas now automatically read from the writer for the remainder of that unit of work. `first_or_create` and `update_or_create` also pin their initial lookup to the write connection. Set `DB_STICKY=false` (or call `.sticky(false)` on a `ConnectionConfig`) if your application intentionally relies on non-sticky reads.
- **Zero `Decimal` values preserve their scale when displayed or serialized.** A `Decimal` holding zero with a positive scale (such as a `DECIMAL(10, 2)` column holding `0.00`) now formats and serializes as `"0.00"` rather than `"0"`. Zero values with scale `0` still format as `"0"`. Check any tests or JSON snapshots asserting stringified zero decimals.
- **JSON key byte budget scales with `LimitBody`.** For JSON request bodies, the cumulative length of all keys (each counted with its parent prefixes) is now capped at ten times the route's `LimitBody` (20 MB at the default 2 MB limit; uncapped under `LimitBody::none()`), returning `413 Content Too Large` when exceeded. Validation error payloads are also capped at 256 KB of cumulative error bytes alongside the 1,000-field limit (always keeping at least the first error).
- **Database queue `jobs` table index changed to `(queue, id)` (optional).** `laravel::queue::tables!()` now creates a composite index on `("queue", "id")` instead of a single-column index on `"queue"` for faster ordered PostgreSQL queue polling. Existing PostgreSQL applications using the database queue driver may add a new migration indexing `jobs (queue, id)`.
-->
- **스티키 데이터베이스 연결의 기본값이 `true`로 변경되었습니다.** 읽기 복제본이 있는 데이터베이스 연결에 쓰기를 수행하는 요청, 콘솔 명령, 큐 작업은 이제 해당 작업 단위의 나머지 기간 동안 자동으로 쓰기 서버에서 읽습니다. `first_or_create`와 `update_or_create`도 최초 조회를 쓰기 연결로 고정합니다. 애플리케이션이 의도적으로 비스티키 읽기에 의존한다면 `DB_STICKY=false`를 설정하거나 `ConnectionConfig`에서 `.sticky(false)`를 호출하세요.
- **값이 0인 `Decimal`는 표시하거나 직렬화할 때 소수 자릿수를 유지합니다.** 양수의 소수 자릿수를 가지며 값이 0인 `Decimal`(예: `0.00`를 저장한 `DECIMAL(10, 2)` 열)는 이제 `"0"` 대신 `"0.00"`로 형식화되고 직렬화됩니다. 소수 자릿수가 `0`인 0 값은 여전히 `"0"`로 형식화됩니다. 문자열로 변환된 0 소수 값을 검증하는 테스트나 JSON 스냅샷을 확인하세요.
- **JSON 키의 바이트 한도가 `LimitBody`에 비례합니다.** JSON 요청 본문에서는 이제 모든 키의 누적 길이(각 키의 상위 접두사 포함)가 라우트의 `LimitBody`의 10배로 제한되며(기본 2 MB 제한에서는 20 MB, `LimitBody::none()`에서는 무제한), 초과하면 `413 Content Too Large`를 반환합니다. 유효성 검사 오류 페이로드에도 1,000개 필드 제한과 함께 누적 오류 바이트 256 KB 제한이 적용됩니다(항상 최소한 첫 번째 오류는 유지).
- **데이터베이스 큐의 `jobs` 테이블 인덱스가 `(queue, id)`로 변경되었습니다(선택 사항).** `laravel::queue::tables!()`는 이제 PostgreSQL에서 정렬된 큐 폴링을 더 빠르게 수행하도록 `"queue"`의 단일 열 인덱스 대신 `("queue", "id")`의 복합 인덱스를 생성합니다. 데이터베이스 큐 드라이버를 사용하는 기존 PostgreSQL 애플리케이션은 `jobs (queue, id)`에 인덱스를 생성하는 새 마이그레이션을 추가할 수 있습니다.
