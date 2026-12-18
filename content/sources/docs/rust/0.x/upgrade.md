# Upgrade guide

This guide records breaking API changes, default behavior changes, and notable migrations between releases of Laravel for Rust (`laravel-rust`).

When upgrading across multiple versions, apply each version section between your previous version and your target version in order from oldest to newest.

---

<a name="unreleased"></a>
## Unreleased

### Breaking API changes

#### `laravel::str::Ulid` is now `ulid` 3

Laravel now depends on `ulid` 3, and `laravel::str::Ulid` re-exports its `Ulid`. A few of its methods changed:

| Before | After |
| --- | --- |
| `Ulid::new()` | `Ulid::generate()` |
| `ulid.to_str(&mut buf)` | `ulid.array_to_str(&mut buf)`, which takes a `[u8; 26]` and can't fail |
| `ulid.increment()` returns `Option<Ulid>` | returns `Result<Ulid, Ulid>` |
| `Ulid::with_source(&mut rng)` takes a `rand` 0.9 RNG | takes a `rand` 0.10 RNG |

**What to search for:** `Ulid::new(`, `.to_str(`, `.increment()`, and `with_source` across `src/`, `database/`, and `tests/`, and `ulid =` in `Cargo.toml`.

If your `Cargo.toml` depends on `ulid` directly, for example to use `ulid::Ulid` as a model key, bump it to `"3"`. A `Ulid` from `ulid` 1 is a different type, so it no longer implements `ModelKey` or converts to and from database values.

---

<a name="v0-3-0"></a>
## v0.3.0

### Breaking API changes

#### CSRF token mismatches return `403` with `TokenMismatch`

`PreventRequestForgery` now rejects missing or mismatched CSRF tokens with `403 Forbidden`, the `laravel::http::middleware::TokenMismatch` error, and an `X-CSRF-Error: token-mismatch` response header instead of the non-standard `419 Page Expired` status code. The built-in `419 => "Page Expired"` reason phrase override has also been removed because IETF `draft-ietf-httpbis-pre-denied` assigns `419` to `Purpose Declined`.

**What to search for:** `419` and `Page Expired` across `src/` and `tests/`.

If you handle expired Inertia forms in `src/app.rs`, match `TokenMismatch` in `errors.render` (or `error.is::<TokenMismatch>()` in `errors.respond`) instead of checking `response.status() == 419` so other `403` responses, such as authorization denials, are not redirected:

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

Frontend code that checked for `status === 419` (such as an Inertia `httpException` listener or `fetch` handler) should check the `X-CSRF-Error` response header (`headers["x-csrf-error"] === "token-mismatch"`) instead.

#### Unified database API and removal of `laravel::db::sqlx`

Laravel replaced `sqlx` with its own internal driver layer over `tokio-postgres`, `mysql_async`, and `rusqlite`. The dual `Any*` and generic `Connection<DB>` APIs have collapsed into one set of concrete types under `laravel::db`, and `laravel::db::sqlx` and `laravel::db::Backend` have been removed.

**What to search for:** `AnyConnection`, `AnyTransaction`, `AnyQuery`, `AnyRow`, `AnyQueryResult`, `AnyResultSet`, `connection_for`, `default_connection_for`, `db::sqlx`, `sqlx::`, `PgConnectOptions`, `MySqlConnectOptions`, `SqliteConnectOptions`, and `Backend` across `src/`, `database/`, and `tests/`.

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

Update migration signatures in `database/migrations/` to take `&mut Transaction<'_>` or `&Connection`:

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

Replace `connection_for`, `default_connection_for`, `AnyConnection`, `AnyRow`, and `sqlx::AssertSqlSafe` in application code, repositories, and manual `FromRow` or `Decode` implementations:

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

Replace `sqlx::Error` downcasts with `laravel::db::DatabaseError` and `as_server_error()` (or use the helper functions `db::is_unique_violation`, `db::is_foreign_key_violation`, `db::is_check_violation`, and `db::is_lost_connection`):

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

If your application configures connections programmatically with `ConnectionConfig::postgres`, `ConnectionConfig::mysql`, `ConnectionConfig::mariadb`, or `ConnectionConfig::sqlite`, switch from `sqlx`'s connect options to Laravel's option types in `laravel::config::database`:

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

URL-based configuration (`DATABASE_URL` and `ConnectionConfig::url(...)`) did not change. If your `Cargo.toml` imported `sqlx` only to name types re-exported by Laravel, remove that dependency.

---

### Behavioral changes and optional cleanups

- **PostgreSQL type-aware statement caching, query plans, and native enums.** Connections keep PostgreSQL's default `plan_cache_mode` (`auto`), cache prepared statements by SQL text and parameter types, and retry once outside a transaction when DDL invalidates a cached plan (`0A000` or `26000`). If an application needs custom query plans on every execution for skewed columns or partial indexes, configure `.initialize("SET plan_cache_mode = 'force_custom_plan'")` on the connection. Adding `statement_cache_capacity=0` to the connection URL (or calling `.statement_cache_capacity(0)` on `PostgresOptions`) uses unnamed statements for transaction-mode poolers such as PgBouncer. Native PostgreSQL `ENUM` columns bind and cursor-paginate from Rust string and `#[derive(Enum)]` values without manual casts. Because string, `Ulid`, JSON, and `Vector` bindings let PostgreSQL infer their SQL type from context, raw SQL expressions that give no type hint for those parameters, such as `concat('%', $1, '%')` or `($1 IS NULL OR status = $2)`, need an explicit cast like `$1::text`.
- **Fallbacks handle only `GET` and `HEAD`.** Any other request to an unknown URI, such as a form posted to a page that doesn't exist, now gets a `404` without running the fallback or its middleware, so it no longer gets a `403` from `PreventRequestForgery`. If a fallback must accept other methods, such as one that forwards requests to another application, register it with `route.any("/{*path}", ..)` instead.
- **Laravel answers unknown API URIs with a JSON `404`.** When your application registers API routes, Laravel registers a fallback under the API prefix, so a request for a URI such as `/api/missing` gets `{"message":"Not Found"}` without starting a session. A fallback in `src/routes/api.rs` still takes its place. `route:list` now lists `/api/{fallback}`.
- **The server closes idle connections after 75 seconds.** A connection that sends no request for 75 seconds is now closed, while active requests, event streams, and upgraded connections such as WebSockets stay open. If a reverse proxy or load balancer sits in front of `serve`, keep `SERVER_IDLE_TIMEOUT` above the proxy's upstream idle timeout, or set it to `0` to keep idle connections open.
- **API routes answer a wrong method with a JSON `405`.** A request such as `POST /api/version` for a `GET` route now gets `{"message":"Method Not Allowed"}` instead of an HTML page.
- **Remove the fallback workarounds (optional).** Remove `.without_middleware::<PreventRequestForgery>()` from the fallback in `src/routes/web.rs`, and remove `route.fallback(async || laravel::abort(404))` from `src/routes/api.rs`:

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
## v0.2.0

### Breaking API changes

#### Declare `laravel::db::migrations!` at module level

`laravel::db::migrations!` has moved from an expression-position macro (`laravel::db::migrations!("database/migrations")`) to a module-level declaration (`laravel::db::migrations!(fn migrations = "database/migrations");`) that defines a function returning `Migrations`. Moving the generated migration modules out of function bodies lets `rust-analyzer` index your migration files for completion, hover, go-to-definition, and inline diagnostics without `E0583` path errors.

**What to search for:** `migrations!(` across `src/` (especially `src/app.rs`, service providers implementing `ServiceProvider::register`, and any custom test helpers).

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

Update service providers that register package or module migrations in the same way:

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

You may add a visibility modifier (`pub fn migrations = "..."` or `pub(crate) fn migrations = "..."`) if you need to call the generated function from another module. `laravel::db::schema!("database/schema")` did not change.

---

### Behavioral changes and optional cleanups

- **Sticky database connections default to `true`.** Requests, console commands, and queued jobs that write to a database connection with read replicas now automatically read from the writer for the remainder of that unit of work. `first_or_create` and `update_or_create` also pin their initial lookup to the write connection. Set `DB_STICKY=false` (or call `.sticky(false)` on a `ConnectionConfig`) if your application intentionally relies on non-sticky reads.
- **Zero `Decimal` values preserve their scale when displayed or serialized.** A `Decimal` holding zero with a positive scale (such as a `DECIMAL(10, 2)` column holding `0.00`) now formats and serializes as `"0.00"` rather than `"0"`. Zero values with scale `0` still format as `"0"`. Check any tests or JSON snapshots asserting stringified zero decimals.
- **JSON key byte budget scales with `LimitBody`.** For JSON request bodies, the cumulative length of all keys (each counted with its parent prefixes) is now capped at ten times the route's `LimitBody` (20 MB at the default 2 MB limit; uncapped under `LimitBody::none()`), returning `413 Content Too Large` when exceeded. Validation error payloads are also capped at 256 KB of cumulative error bytes alongside the 1,000-field limit (always keeping at least the first error).
- **Database queue `jobs` table index changed to `(queue, id)` (optional).** `laravel::queue::tables!()` now creates a composite index on `("queue", "id")` instead of a single-column index on `"queue"` for faster ordered PostgreSQL queue polling. Existing PostgreSQL applications using the database queue driver may add a new migration indexing `jobs (queue, id)`.
