<!-- # Upgrade guide -->
# Upgrade guide

<!-- This guide records breaking API changes, default behavior changes, and notable migrations between releases of Laravel for Rust (`laravel-rust`). -->
이 가이드는 Rust용 Laravel(`laravel-rust`) 릴리스 간의 호환성을 깨뜨리는 API 변경, 기본 동작 변경, 주요 마이그레이션을 기록합니다.

<!-- When upgrading across multiple versions, apply each version section between your previous version and your target version in order from oldest to newest. -->
여러 버전에 걸쳐 업그레이드할 때는 이전 버전과 목표 버전 사이의 각 버전 섹션을 오래된 버전부터 최신 버전 순서로 적용하세요.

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
