<!-- # Upgrade guide -->
# Upgrade guide

<!-- This guide records breaking API changes, default behavior changes, and notable migrations between releases of Laravel for Rust (`laravel-rust`). -->
이 가이드는 Rust용 Laravel(`laravel-rust`) 릴리스 간의 호환성을 깨뜨리는 API 변경, 기본 동작 변경, 주요 마이그레이션을 기록합니다.

<!-- When upgrading across multiple versions, apply each version section between your previous version and your target version in order from oldest to newest. -->
여러 버전에 걸쳐 업그레이드할 때는 이전 버전과 목표 버전 사이의 각 버전 섹션을 오래된 버전부터 최신 버전 순서로 적용하세요.

---

<a name="v0-7-0"></a>
<!-- ## v0.7.0 -->
## v0.7.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### `config::app::App` has a new field -->
#### `config::app::App` has a new field

<!-- `laravel::config::app::App` now has an `asset_url` field of type `Option<String>`. If you build this struct with a literal that lists every field, add `asset_url: None`, or fill the fields you don't set with `..App::from_env(env)`. -->
`laravel::config::app::App`에 `Option<String>` 타입의 `asset_url` 필드가 추가되었습니다. 모든 필드를 나열하는 리터럴로 이 구조체를 생성한다면 `asset_url: None`을 추가하거나, 설정하지 않은 필드를 `..App::from_env(env)`로 채우세요.

<!-- **What to search for:** `App {` across `src/config/` and `tests/`. -->
**검색할 항목:** `src/config/`와 `tests/` 전체에서 `App {`을 검색합니다.

---

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **Asset URLs.** If your environment sets `ASSET_URL`, your pages now load their built Vite assets from that URL. Earlier versions ignored the variable at runtime. Before you deploy, upload `public/build` to [your CDN](templates.md#serving-assets-from-a-cdn), or remove `ASSET_URL`.
- **Files in AI conversations.** A stored conversation now keeps a reference to each file you attach from a storage disk or a local path, and reads the file again on later turns. If your application deletes those files after the first reply, keep them for as long as the [conversation](ai.md#conversations) may continue. Uploads are still saved with the message.
- **Files sent to OpenAI-compatible providers.** Laravel now sends PDFs, audio, and other files to these providers. Earlier versions left out everything except images without telling you. A file that isn't an image can't be attached by URL, so `Attachment::from_url` now returns an error for one. Attach the file's contents instead.
- **Web search domains.** OpenAI and xAI now follow the domains you allow or block on `web_search()`. Gemini can't filter by domain, so a request that includes a domain filter now fails instead of searching every site. Remove the filter from agents that use Gemini.
- **Null search filters.** Typesense can't filter by `null`, so those searches now return an error. Index a boolean field, such as `has_author`, and filter by it instead. Meilisearch still supports `is_null` and `is_not_null`, but returns an error when you compare a range or a list with `null`.
- **Workflow recovery.** `workflow:recover` now waits until a run is 15 minutes overdue before it queues the run again, so it doesn't repeat jobs that are still in a busy queue. If you run the command by hand after you clear a queue, run it again after 15 minutes.
- **SQS region.** If your environment already sets `SQS_REGION`, the `sqs` connection now uses it instead of `AWS_DEFAULT_REGION`.
- **Agent skills.** New applications now come with updated agent skills. The authentication skill covers two-factor authentication, personal access tokens, and password confirmation. Upgrading the framework doesn't change the skills in your repository, so ask your coding agent to update them:

    ```text
    Update the skills in .agents/skills to match https://github.com/laravel/rust/tree/v0.7.0/.agents/skills. Keep any changes and skills we added ourselves, and add any new skills to the Skills section of AGENTS.md.
    ```
-->
- **애셋 URL.** 환경에 `ASSET_URL`가 설정되어 있으면 이제 페이지에서 해당 URL을 통해 빌드된 Vite 애셋을 로드합니다. 이전 버전에서는 런타임에 이 변수를 무시했습니다. 배포하기 전에 `public/build`를 [your CDN](templates.md#serving-assets-from-a-cdn)에 업로드하거나 `ASSET_URL`를 제거하세요.
- **AI 대화의 파일.** 이제 저장된 대화는 스토리지 디스크나 로컬 경로에서 첨부한 각 파일의 참조를 유지하고, 이후 대화 턴에서 파일을 다시 읽습니다. 애플리케이션이 첫 번째 응답 후 해당 파일을 삭제한다면 [conversation](ai.md#conversations)이 계속될 수 있는 동안 파일을 유지하세요. 업로드된 파일은 이전과 같이 메시지와 함께 저장됩니다.
- **OpenAI 호환 프로바이더에 전송되는 파일.** 이제 Laravel은 PDF, 오디오 및 기타 파일을 이러한 프로바이더에 전송합니다. 이전 버전에서는 이미지 외의 모든 파일을 알림 없이 제외했습니다. 이미지가 아닌 파일은 URL로 첨부할 수 없으므로 이제 `Attachment::from_url`는 이러한 파일에 대해 오류를 반환합니다. 대신 파일의 내용을 첨부하세요.
- **웹 검색 도메인.** 이제 OpenAI와 xAI는 `web_search()`에서 허용하거나 차단한 도메인을 따릅니다. Gemini는 도메인별 필터링을 지원하지 않으므로, 도메인 필터가 포함된 요청은 이제 모든 사이트를 검색하는 대신 실패합니다. Gemini를 사용하는 에이전트에서 필터를 제거하세요.
- **Null 검색 필터.** Typesense는 `null`로 필터링할 수 없으므로 이제 해당 검색은 오류를 반환합니다. 대신 `has_author`와 같은 불리언 필드를 인덱싱하고 해당 필드로 필터링하세요. Meilisearch는 여전히 `is_null`과 `is_not_null`을 지원하지만, 범위나 리스트를 `null`과 비교하면 오류를 반환합니다.
- **워크플로 복구.** 이제 `workflow:recover`는 실행을 다시 큐에 넣기 전에 예정 시간이 15분 지날 때까지 기다리므로, 처리가 밀린 큐에 아직 남아 있는 잡을 반복하지 않습니다. 큐를 비운 후 명령어를 수동으로 실행한다면 15분 후에 다시 실행하세요.
- **SQS 리전.** 환경에 이미 `SQS_REGION`이 설정되어 있으면 이제 `sqs` 연결은 `AWS_DEFAULT_REGION` 대신 해당 값을 사용합니다.
- **에이전트 스킬.** 이제 새 애플리케이션에는 업데이트된 에이전트 스킬이 포함됩니다. 인증 스킬은 2단계 인증, 개인 액세스 토큰, 비밀번호 확인을 다룹니다. 프레임워크를 업그레이드해도 저장소의 스킬은 변경되지 않으므로 코딩 에이전트에 업데이트를 요청하세요.

    ```text
    Update the skills in .agents/skills to match https://github.com/laravel/rust/tree/v0.7.0/.agents/skills. Keep any changes and skills we added ourselves, and add any new skills to the Skills section of AGENTS.md.
    ```

---

<a name="v0-6-0"></a>
<!-- ## v0.6.0 -->
## v0.6.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### Some table names and route parameters have changed -->
#### Some table names and route parameters have changed

<!-- Laravel has new rules for forming English plurals and singulars. Most names stay the same, but a few models now read from a different table by default, and a few [resource routes](routing.md#resource-routes) have a different parameter name. Your code still compiles, so check these names before you deploy: -->
Laravel에 영어 단수형과 복수형을 만드는 새로운 규칙이 적용되었습니다. 대부분의 이름은 그대로 유지되지만, 일부 모델은 이제 기본적으로 다른 테이블에서 데이터를 읽고 일부 [resource routes](routing.md#resource-routes)의 파라미터 이름이 달라졌습니다. 코드는 여전히 컴파일되므로 배포하기 전에 이 이름들을 확인하세요:

<!--
| Model | Table before | Table after |
| --- | --- | --- |
| `Feedback` | `feedbacks` | `feedback` |
| `Medium` | `mediums` | `media` |
| `Schema` | `schemata` | `schemas` |
| `CameraLens` | `camera_lens` | `camera_lenses` |
| `Travel` | `travels` | `travel` |
| `Energy` | `energy` | `energies` |
-->
| 모델 | 변경 전 테이블 | 변경 후 테이블 |
| --- | --- | --- |
| `Feedback` | `feedbacks` | `feedback` |
| `Medium` | `mediums` | `media` |
| `Schema` | `schemata` | `schemas` |
| `CameraLens` | `camera_lens` | `camera_lenses` |
| `Travel` | `travels` | `travel` |
| `Energy` | `energy` | `energies` |

<!--
| Resource | Parameter before | Parameter after |
| --- | --- | --- |
| `caches` | `{cach}` | `{cache}` |
| `media` | `{media}` | `{medium}` |
| `data` | `{datum}` | `{data}` |
| `lenses` | `{lense}` | `{lens}` |
-->
| 리소스 | 변경 전 파라미터 | 변경 후 파라미터 |
| --- | --- | --- |
| `caches` | `{cach}` | `{cache}` |
| `media` | `{media}` | `{medium}` |
| `data` | `{datum}` | `{data}` |
| `lenses` | `{lense}` | `{lens}` |

<!-- These are examples, so also check your other models whose names are uncountable or irregular. If a table name changed, keep the existing table by naming it on the model: -->
이는 예시이므로 이름이 불가산 명사이거나 불규칙한 다른 모델도 확인하세요. 테이블 이름이 변경된 경우 모델에 테이블 이름을 지정하여 기존 테이블을 유지하세요:

```rust
#[model(table = "feedbacks")]
pub struct Feedback {
    pub id: i64,
    pub message: String,
}
```

<!-- The `constrained` method in migrations follows the same rules. If a migration calls `table.foreign_id("feedback_id").constrained()`, name the table with `table.foreign_id("feedback_id").references("feedbacks")` instead. The `plural` and `singular` string helpers also return the new spellings. -->
마이그레이션의 `constrained` 메서드에도 동일한 규칙이 적용됩니다. 마이그레이션에서 `table.foreign_id("feedback_id").constrained()`을 호출한다면 대신 `table.foreign_id("feedback_id").references("feedbacks")`로 테이블 이름을 지정하세요. `plural` 및 `singular` 문자열 헬퍼도 새로운 표기를 반환합니다.

<!-- **What to search for:** `#[model]` structs without a `table` option, `.constrained()`, `resource!`, `.plural()`, and `.singular()` across `src/` and `database/`. -->
**검색 대상:** `src/` 및 `database/` 전체에서 `table` 옵션이 없는 `#[model]` 구조체, `.constrained()`, `resource!`, `.plural()`, `.singular()`.

<!-- #### `isolation_lock_expires_at` is now `isolated_for` -->
#### `isolation_lock_expires_at` is now `isolated_for`

<!-- If a command struct defines `isolation_lock_expires_at` to choose when its [isolation lock](console.md#isolatable-commands) expires, rename the method to `isolated_for`. Its return type hasn't changed. Laravel ignores a method with the old name, so the lock would expire after the default of one hour. -->
명령어 구조체에서 [isolation lock](console.md#isolatable-commands)이 만료되는 시점을 지정하기 위해 `isolation_lock_expires_at`을 정의한다면 메서드 이름을 `isolated_for`로 변경하세요. 반환 타입은 변경되지 않았습니다. Laravel은 이전 이름의 메서드를 무시하므로 락은 기본값인 한 시간 후에 만료됩니다.

<!-- **What to search for:** `isolation_lock_expires_at` across `src/`. -->
**검색 대상:** `src/` 전체에서 `isolation_lock_expires_at`.

<!-- #### `RelationCount` is now `RelationAggregate<u64>` -->
#### `RelationCount` is now `RelationAggregate<u64>`

<!-- `User::posts.count()` and `count_where` now return `laravel::model::RelationAggregate<u64>` instead of `laravel::model::RelationCount`. Calls such as `User::posts.count().ge(3)` don't change. If you name the type, such as in a function signature, replace it. -->
이제 `User::posts.count()`과 `count_where`는 `laravel::model::RelationCount` 대신 `laravel::model::RelationAggregate<u64>`를 반환합니다. `User::posts.count().ge(3)`와 같은 호출은 변경되지 않습니다. 함수 시그니처 등에서 타입을 명시했다면 교체하세요.

<!-- **What to search for:** `RelationCount` across `src/`. -->
**검색 대상:** `src/` 전체에서 `RelationCount`.

<!-- #### Configuration structs have new fields -->
#### Configuration structs have new fields

<!-- A struct literal that lists every field of these types no longer compiles. Add the new fields, or fill the fields you don't set from `from_env`, as in `..S3Disk::from_env(env)`: -->
이 타입들의 모든 필드를 나열하는 구조체 리터럴은 더 이상 컴파일되지 않습니다. 새 필드를 추가하거나 `..S3Disk::from_env(env)`처럼 설정하지 않은 필드를 `from_env`의 값으로 채우세요:

<!--
| Type | New fields |
| --- | --- |
| `laravel::config::filesystems::S3Disk` | `server_side_encryption`, `kms_key_id`, `bucket_key_enabled`, `storage_class` |
| `laravel::config::mail::Mail` | `tries`, `backoff` |
| `laravel::config::ai::Anthropic` | `headers` |
| `laravel::config::cloud::Cloud` | `error_monitoring`, `command_uuid` |
-->
| 타입 | 새 필드 |
| --- | --- |
| `laravel::config::filesystems::S3Disk` | `server_side_encryption`, `kms_key_id`, `bucket_key_enabled`, `storage_class` |
| `laravel::config::mail::Mail` | `tries`, `backoff` |
| `laravel::config::ai::Anthropic` | `headers` |
| `laravel::config::cloud::Cloud` | `error_monitoring`, `command_uuid` |

<!-- **What to search for:** `S3Disk {`, `Mail {`, `Anthropic {`, and `Cloud {` across `src/` and `tests/`. -->
**검색 대상:** `src/`와 `tests/` 전체에서 `S3Disk {`, `Mail {`, `Anthropic {`, `Cloud {`를 검색합니다.

<!-- #### AI SDK types have new fields -->
#### AI SDK types have new fields

<!-- If you build or destructure these types yourself, such as in a custom AI provider, add the new field: -->
커스텀 AI 프로바이더 등에서 이러한 타입을 직접 생성하거나 구조 분해하는 경우, 새 필드를 추가합니다:

<!--
| Type | New field | Value to use |
| --- | --- | --- |
| `Step`, `StepResponse` | `raw_usage` | `serde_json::Value::Null` |
| `ProviderError` | `usage` | `None` |
| `Event::StreamStart` | `conversation_id` | `None` |
-->
| 타입 | 새 필드 | 사용할 값 |
| --- | --- | --- |
| `Step`, `StepResponse` | `raw_usage` | `serde_json::Value::Null` |
| `ProviderError` | `usage` | `None` |
| `Event::StreamStart` | `conversation_id` | `None` |

<!-- When you match on `Event::StreamStart`, you may end the pattern with `..` instead. -->
`Event::StreamStart`을 매칭할 때 대신 패턴을 `..`로 끝낼 수 있습니다.

<!-- **What to search for:** `StepResponse {`, `Step {`, `ProviderError {`, and `StreamStart {` across `src/` and `tests/`. -->
**검색할 항목:** `src/`와 `tests/` 전체에서 `StepResponse {`, `Step {`, `ProviderError {`, `StreamStart {`을 검색합니다.

<!-- #### `#[derive(Authenticatable)]` uses two more names -->
#### `#[derive(Authenticatable)]` uses two more names

<!-- The derive now adds a `token_can` method to your user type for checking [token scopes](api-authentication.md#checking-scopes). If your user already has a method with that name, rename yours. -->
이제 derive는 [token scopes](api-authentication.md#checking-scopes)를 확인하기 위해 사용자 타입에 `token_can` 메서드를 추가합니다. 사용자 타입에 이미 같은 이름의 메서드가 있다면 해당 메서드의 이름을 변경하세요.

<!-- The derive also treats a field named `two_factor` as the user's [two-factor credentials](two-factor-authentication.md#setting-up). If you have a field with that name for something else, rename the field and keep its column with `#[column("two_factor")]`. -->
derive는 또한 `two_factor`이라는 이름의 필드를 사용자의 [two-factor credentials](two-factor-authentication.md#setting-up)로 취급합니다. 같은 이름의 필드를 다른 용도로 사용하고 있다면 필드 이름을 변경하고 `#[column("two_factor")]`로 기존 컬럼을 유지하세요.

<!-- **What to search for:** `fn token_can` and `two_factor:` in `src/models/`. -->
**검색할 항목:** `src/models/`에서 `fn token_can`과 `two_factor:`를 검색합니다.

<!-- #### The `distinct` rule needs a list -->
#### The `distinct` rule needs a list

<!-- `#[validate(distinct)]` on a field that holds one value, such as a `String`, is now a compile error. Earlier versions compiled it, but every request failed validation. To check one field across the items of a list, name that field on the list, as in `#[validate(distinct(email))]` on `invitees: Vec<Invitee>`. -->
이제 `String`과 같이 값 하나를 담는 필드에 `#[validate(distinct)]`을 사용하면 컴파일 오류가 발생합니다. 이전 버전에서는 컴파일되었지만 모든 요청이 유효성 검증에 실패했습니다. 목록의 각 항목에서 한 필드를 검사하려면 `invitees: Vec<Invitee>`에 `#[validate(distinct(email))]`를 사용하는 예처럼 목록에 해당 필드의 이름을 지정하세요.

<!-- **What to search for:** `distinct` in `#[validate]` attributes across `src/`. -->
**검색할 항목:** `src/` 전체의 `#[validate]` 속성에서 `distinct`를 검색합니다.

---

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **Login throttling.** `attempt` and `validate` now allow [five attempts per minute](authentication.md#throttling-login-attempts) for each login and client network, even if you don't call `throttle`. If you count attempts yourself with `rate_limit::attempt`, remove that code. To allow a different number, call `throttle` on the attempt. When a login is throttled, JSON clients now receive a `429` response instead of a `422`.
- **IP address columns.** On PostgreSQL, `table.ip_address(..)` now creates an `inet` column instead of `varchar(45)`. Your existing columns don't change, and `IpAddr` fields read both types. A `String` field can't read an `inet` column, though, so it fails on any database you migrate from scratch, such as your test database. Change the field to `std::net::IpAddr`, or change the migration to `table.string("ip_address").length(45)`.
- **Upserts on MySQL and MariaDB.** If a row passed to [`upsert`](queries.md#upserts) conflicts with an existing row on a unique index other than the columns you named, the upsert now fails with a unique violation. Earlier versions updated the other row.
- **Traditional Chinese.** Visitors whose language is `zh_TW` or `zh_HK` no longer see translations from `lang/zh.json`, because `zh` is Simplified Chinese. To translate your application for them, add `lang/zh_Hant.json`.
-->
- **로그인 요청 제한.** 이제 `attempt`과 `validate`는 `throttle`을 호출하지 않아도 각 로그인과 클라이언트 네트워크에 대해 [five attempts per minute](authentication.md#throttling-login-attempts)을 허용합니다. `rate_limit::attempt`로 시도 횟수를 직접 세고 있다면 해당 코드를 제거하세요. 다른 횟수를 허용하려면 해당 시도에서 `throttle`을 호출하세요. 로그인이 제한되면 이제 JSON 클라이언트는 `422` 대신 `429` 응답을 받습니다.
- **IP 주소 컬럼.** PostgreSQL에서 `table.ip_address(..)`은 이제 `varchar(45)` 대신 `inet` 컬럼을 생성합니다. 기존 컬럼은 변경되지 않으며, `IpAddr` 필드는 두 타입을 모두 읽습니다. 하지만 `String` 필드는 `inet` 컬럼을 읽을 수 없으므로 테스트 데이터베이스처럼 처음부터 마이그레이션하는 모든 데이터베이스에서 실패합니다. 필드를 `std::net::IpAddr`로 변경하거나 마이그레이션을 `table.string("ip_address").length(45)`로 변경하세요.
- **MySQL 및 MariaDB의 upsert.** [`upsert`](queries.md#upserts)에 전달된 행이 지정한 컬럼이 아닌 다른 컬럼의 고유 인덱스에서 기존 행과 충돌하면 이제 upsert가 고유 제약 조건 위반으로 실패합니다. 이전 버전에서는 다른 행을 업데이트했습니다.
- **중국어 번체.** `zh`는 중국어 간체이므로 언어가 `zh_TW` 또는 `zh_HK`인 방문자에게 더 이상 `lang/zh.json`의 번역이 표시되지 않습니다. 이들을 위해 애플리케이션을 번역하려면 `lang/zh_Hant.json`을 추가하세요.

---

<a name="v0-5-0"></a>
<!-- ## v0.5.0 -->
## v0.5.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### Dispatching a job returns an `Option` -->
#### Dispatching a job returns an `Option`

<!-- Awaiting a dispatch now tells you whether Laravel queued the job. It returns `None` when a [unique job](queues.md#unique-jobs) is skipped because another dispatch already holds its lock: -->
이제 디스패치를 await하면 Laravel이 잡을 큐에 추가했는지 알 수 있습니다. 다른 디스패치가 이미 잠금을 보유하고 있어 [unique job](queues.md#unique-jobs)이 건너뛰어진 경우에는 `None`을 반환합니다:

<!--
| Call | Before | After |
| --- | --- | --- |
| `queue::dispatch(job).await?` | `JobId` | `Option<JobId>` |
| `queue::bulk(jobs).await?` | `Vec<JobId>` | `Vec<Option<JobId>>` |
| `queue::chain(jobs).await?` | `ChainDispatched` | `Option<ChainDispatched>` |
-->
| 호출 | 이전 | 이후 |
| --- | --- | --- |
| `queue::dispatch(job).await?` | `JobId` | `Option<JobId>` |
| `queue::bulk(jobs).await?` | `Vec<JobId>` | `Vec<Option<JobId>>` |
| `queue::chain(jobs).await?` | `ChainDispatched` | `Option<ChainDispatched>` |

<!-- Calls that ignore the returned value don't change. If you store or return the ID, handle `None`. A job that isn't unique always returns `Some`. -->
반환값을 무시하는 호출은 변경할 필요가 없습니다. ID를 저장하거나 반환한다면 `None`을 처리해야 합니다. 고유하지 않은 잡은 항상 `Some`을 반환합니다.

<!-- **What to search for:** `JobId`, `ChainDispatched`, and `let` bindings of `queue::dispatch`, `queue::bulk`, and `queue::chain` across `src/` and `tests/`. -->
**검색할 항목:** `src/`와 `tests/` 전반에서 `JobId`, `ChainDispatched`, 그리고 `queue::dispatch`, `queue::bulk`, `queue::chain`의 `let` 바인딩.

<!-- #### `retry_on_lost_connection` has been removed -->
#### `retry_on_lost_connection` has been removed

<!-- Laravel now retries queries after a lost connection by default, so `Query::retry_on_lost_connection` no longer exists. Remove each call to it. -->
이제 Laravel은 연결이 끊어진 후 기본적으로 쿼리를 재시도하므로 `Query::retry_on_lost_connection`가 더 이상 존재하지 않습니다. 해당 메서드를 호출하는 부분을 모두 제거하세요.

<!-- **What to search for:** `retry_on_lost_connection` across `src/`, `database/`, and `tests/`. -->
**검색할 항목:** `src/`, `database/`, `tests/` 전반에서 `retry_on_lost_connection`.

<!-- #### `config::app::App` has `locale` and `fallback_locale` fields -->
#### `config::app::App` has `locale` and `fallback_locale` fields

<!-- `laravel::config::app::App` gains `locale` and `fallback_locale`, read from `APP_LOCALE` and `APP_FALLBACK_LOCALE`. Both default to `en`. A struct literal that lists every field no longer compiles. Add both fields, or fill the fields you don't set with `..App::from_env(env)`. -->
`laravel::config::app::App`에 `APP_LOCALE`과 `APP_FALLBACK_LOCALE`에서 값을 읽는 `locale`과 `fallback_locale`가 추가되었습니다. 두 필드의 기본값은 모두 `en`입니다. 모든 필드를 나열하는 구조체 리터럴은 더 이상 컴파일되지 않습니다. 두 필드를 모두 추가하거나, 설정하지 않은 필드를 `..App::from_env(env)`로 채우세요.

<!-- **What to search for:** `App {` across `src/` and `tests/`. -->
**검색할 항목:** `src/`와 `tests/` 전반에서 `App {`.

---

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **Lost database connections.** If the connection drops while a query runs, Laravel reconnects and runs the query once more. This includes writes, but not cursors or queries inside a transaction. If the database committed a write before the connection dropped, the retry can apply it twice. Protect writes that must not repeat, such as creating an order, with a unique index.
- **IPv6 rate limits.** Guest limits and login throttling now count every address in an IPv6 `/64` network together. IPv4 limits still apply per address. If you build your own rate limit keys from `request.ip()`, use `request.ip_network()` to get the same behavior.
-->
- **데이터베이스 연결 끊김.** 쿼리가 실행되는 동안 연결이 끊어지면 Laravel은 다시 연결하고 쿼리를 한 번 더 실행합니다. 여기에는 쓰기도 포함되지만, 커서나 트랜잭션 내부의 쿼리는 포함되지 않습니다. 연결이 끊어지기 전에 데이터베이스가 쓰기를 커밋했다면 재시도로 인해 쓰기가 두 번 적용될 수 있습니다. 주문 생성처럼 반복되어서는 안 되는 쓰기는 고유 인덱스로 보호하세요.
- **IPv6 요청 횟수 제한.** 이제 비인증 사용자 제한과 로그인 스로틀링은 IPv6 `/64` 네트워크의 모든 주소를 함께 집계합니다. IPv4 제한은 여전히 주소별로 적용됩니다. `request.ip()`에서 직접 요청 횟수 제한 키를 만든다면, 동일한 동작을 위해 `request.ip_network()`를 사용하세요.

---

<a name="v0-4-0"></a>
<!-- ## v0.4.0 -->
## v0.4.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### Validation rules take an array of choices -->
#### Validation rules take an array of choices

<!-- In `#[validate]` attributes, wrap the values for `one_of`, `not_one_of`, `contains`, and `doesnt_contain` in brackets. For example, change `one_of("draft", "published")` to `one_of(["draft", "published"])` and `contains("editor")` to `contains(["editor"])`. -->
`#[validate]` 속성에서 `one_of`, `not_one_of`, `contains`, `doesnt_contain`의 값을 대괄호로 감싸세요. 예를 들어 `one_of("draft", "published")`를 `one_of(["draft", "published"])`로, `contains("editor")`를 `contains(["editor"])`로 변경하세요.

<!-- [Conditional rules](validation.md#conditional-rules) now match any value in a Rust array, vector, or slice. If you used `required_if(ids, [1, 2])` to compare the entire array, use `required_if(ids, json!([1, 2]))` instead. -->
[Conditional rules](validation.md#conditional-rules)는 이제 Rust 배열, 벡터 또는 슬라이스의 값 중 어느 하나와 일치합니다. 전체 배열을 비교하기 위해 `required_if(ids, [1, 2])`를 사용했다면 대신 `required_if(ids, json!([1, 2]))`를 사용하세요.

<!-- #### Models now have a `load_where` method -->
#### Models now have a `load_where` method

<!-- If a `#[model]` struct defines a field or method named `load_where`, rename it to avoid a conflict with the new [relationship loader](model-relationships.md#loading-into-models-you-already-have). For a database column named `load_where`, add `#[column("load_where")]` to the renamed field. You don't need to rename the column. -->
`#[model]` 구조체에 `load_where`라는 필드나 메서드가 정의되어 있다면, 새로운 [relationship loader](model-relationships.md#loading-into-models-you-already-have)와 충돌하지 않도록 이름을 변경하세요. 데이터베이스 컬럼의 이름이 `load_where`인 경우 이름을 변경한 필드에 `#[column("load_where")]`를 추가하세요. 컬럼 이름은 변경할 필요가 없습니다.

<!-- #### `laravel::str::Ulid` is a lowercase type of its own -->
#### `laravel::str::Ulid` is a lowercase type of its own

<!-- `laravel::str::Ulid` no longer re-exports the `ulid` crate's `Ulid`. It displays, serializes, and is stored in lowercase, as Laravel's ULIDs are, and it parses either case. Besides `timestamp_ms()`, it has no methods of its own: -->
`laravel::str::Ulid`는 더 이상 `ulid` 크레이트의 `Ulid`를 다시 내보내지 않습니다. Laravel의 ULID처럼 소문자로 표시되고 직렬화되며 저장되고, 대소문자 모두 파싱합니다. `timestamp_ms()` 외에는 자체 메서드가 없습니다:

<!--
| Before | After |
| --- | --- |
| `Ulid::new()` | `laravel::str::ulid()` |
| `ulid.to_string()` or `ulid.to_str(&mut buf)`, in uppercase | `ulid.to_string()`, in lowercase |
| Any other `ulid` crate method, such as `ulid.increment()` or `Ulid::with_source(&mut rng)` | Convert with `ulid::Ulid::from(id)` and `Ulid::from(value)`, using `ulid` 3 |
-->
| 변경 전 | 변경 후 |
| --- | --- |
| `Ulid::new()` | `laravel::str::ulid()` |
| `ulid.to_string()` 또는 `ulid.to_str(&mut buf)`, 대문자 | `ulid.to_string()`, 소문자 |
| `ulid.increment()` 또는 `Ulid::with_source(&mut rng)`와 같은 다른 `ulid` 크레이트 메서드 | `ulid` 3을 사용하여 `ulid::Ulid::from(id)` 및 `Ulid::from(value)`로 변환 |

<!-- **What to search for:** `Ulid::new(`, `.to_str(`, `.increment()`, `with_source`, and `ulid::Ulid` across `src/`, `database/`, and `tests/`, and `ulid =` in `Cargo.toml`. -->
**검색할 항목:** `src/`, `database/`, `tests/` 전체에서 `Ulid::new(`, `.to_str(`, `.increment()`, `with_source`, `ulid::Ulid`를 검색하고, `Cargo.toml`에서 `ulid =`를 검색합니다.

<!-- Only `laravel::str::Ulid` implements `ModelKey` and converts to and from database values. A model keyed by `ulid::Ulid` should use `laravel::str::Ulid` instead. -->
`laravel::str::Ulid`만 `ModelKey`를 구현하고 데이터베이스 값과 상호 변환됩니다. `ulid::Ulid`를 키로 사용하는 모델은 대신 `laravel::str::Ulid`를 사용해야 합니다.

<!-- Keys that earlier versions stored are in uppercase, and a `Ulid` is now bound in lowercase. On PostgreSQL and SQLite, which compare text by case, `find`, route model binding, and `where` clauses on those columns no longer match the uppercase rows. Lowercase the stored values in a migration, both the keys and the columns that reference them, such as `UPDATE posts SET id = lower(id)` and `UPDATE comments SET post_id = lower(post_id)`. Where a foreign key constraint checks those columns, drop it before the updates and add it back after them. MySQL's default collations ignore case, so rows there still match. -->
이전 버전에서 저장한 키는 대문자이며, 이제 `Ulid`는 소문자로 바인딩됩니다. 텍스트 비교 시 대소문자를 구분하는 PostgreSQL과 SQLite에서는 해당 컬럼에 대한 `find`, 라우트 모델 바인딩, `where` 절이 더 이상 대문자로 된 행과 일치하지 않습니다. 마이그레이션에서 `UPDATE posts SET id = lower(id)` 및 `UPDATE comments SET post_id = lower(post_id)`처럼 키와 이를 참조하는 컬럼의 저장된 값을 모두 소문자로 변환합니다. 외래 키 제약 조건이 해당 컬럼을 검사하는 경우, 업데이트 전에 제약 조건을 제거하고 업데이트 후에 다시 추가합니다. MySQL의 기본 콜레이션은 대소문자를 무시하므로 해당 행은 여전히 일치합니다.

<!-- #### `TypesenseEngine` has an `embedding_api_key` field -->
#### `TypesenseEngine` has an `embedding_api_key` field

<!-- `laravel::config::search::TypesenseEngine` gains `embedding_api_key`, read from `TYPESENSE_EMBEDDING_API_KEY`. A struct literal that lists every field no longer compiles. Add `embedding_api_key: None`, or fill the fields you don't set with `..TypesenseEngine::from_env(env)`. -->
`laravel::config::search::TypesenseEngine`에 `TYPESENSE_EMBEDDING_API_KEY`에서 읽는 `embedding_api_key`가 추가됩니다. 모든 필드를 나열한 구조체 리터럴은 더 이상 컴파일되지 않습니다. `embedding_api_key: None`을 추가하거나, 설정하지 않은 필드를 `..TypesenseEngine::from_env(env)`로 채웁니다.

<!-- **What to search for:** `TypesenseEngine {` across `src/` and `tests/`. -->
**검색할 항목:** `src/` 및 `tests/` 전체에서 `TypesenseEngine {` 문자열을 검색합니다.

<!-- #### Scoped route bindings require a relationship -->
#### Scoped route bindings require a relationship

<!-- A [nested model](models.md#nested-models) is scoped to its parent when the child parameter uses a custom key, such as `/users/{user}/blog/{post:slug}`, or when the route or group calls `scope_bindings`. When a handler binds both models and no relationship connects them, earlier versions looked up the child without its parent. Laravel now responds with a `500` error that names both models. Because the route still compiles, the error appears only when a request hits the route. Scoped broadcast channels fail with a `500` when the bound models have no relationship, and a hand-written `RouteModel` implementation fails with a `500` whenever it is bound as a scoped child. -->
자식 파라미터가 `/users/{user}/blog/{post:slug}` 같은 사용자 지정 키를 사용하거나 라우트 또는 그룹이 `scope_bindings`를 호출하면 [nested model](models.md#nested-models)은 부모를 기준으로 스코프가 지정됩니다. 핸들러가 두 모델을 모두 바인딩하고 두 모델을 연결하는 연관관계가 없는 경우, 이전 버전에서는 부모 없이 자식을 조회했습니다. 이제 Laravel은 두 모델의 이름이 포함된 `500` 오류로 응답합니다. 라우트는 여전히 컴파일되므로 요청이 해당 라우트에 도달할 때만 오류가 나타납니다. 스코프가 지정된 브로드캐스트 채널은 바인딩된 모델에 연관관계가 없으면 `500` 오류로 실패하며, 직접 작성한 `RouteModel` 구현은 스코프가 지정된 자식으로 바인딩될 때마다 `500` 오류로 실패합니다.

<!-- If the child belongs to the parent, add the [relationship](model-relationships.md) between them. If the two models are unrelated, such as a shared period in `/groups/{group}/periods/{period:number}`, call `without_scoped_bindings` on the route or group: -->
자식이 부모에 속한다면 두 모델 사이에 [relationship](model-relationships.md)를 추가합니다. `/groups/{group}/periods/{period:number}`의 공유 기간처럼 두 모델이 서로 관련이 없다면 라우트나 그룹에서 `without_scoped_bindings`를 호출합니다:

```rust
route
    .put("/groups/{group}/periods/{period:number}", groups::periods::update)
    .without_scoped_bindings();
```

<!-- **What to search for:** route paths that nest a `{child:key}` parameter under another parameter, `scope_bindings`, and `impl RouteModel` across `src/`. -->
**검색할 항목:** 다른 파라미터 아래에 `{child:key}` 파라미터가 중첩된 라우트 경로, `scope_bindings`, `impl RouteModel`을 `src/` 전체에서 검색합니다.

<!-- #### `RequestGuard::user` takes `&mut Request` -->
#### `RequestGuard::user` takes `&mut Request`

<!-- `laravel::auth::RequestGuard::user` now takes `request: &mut Request` instead of `request: &Request` so guards can attach verified credentials, such as token scopes, to `request.extensions_mut()`. Update your `RequestGuard` implementations to accept `&mut Request`. -->
이제 `laravel::auth::RequestGuard::user`는 `request: &Request` 대신 `request: &mut Request`를 받으므로 가드가 토큰 스코프와 같은 검증된 자격 증명을 `request.extensions_mut()`에 추가할 수 있습니다. `RequestGuard` 구현에서 `&mut Request`를 받도록 수정하세요.

<!-- **What to search for:** `impl RequestGuard for` across `src/` and `tests/`. -->
**검색할 항목:** `src/`와 `tests/` 전체에서 `impl RequestGuard for`을 검색합니다.

<!-- #### `S3Disk` has `prefix`, `connect_timeout`, and `timeout` fields -->
#### `S3Disk` has `prefix`, `connect_timeout`, and `timeout` fields

<!-- `laravel::config::filesystems::S3Disk` gains `prefix`, `connect_timeout`, and `timeout`. `S3Disk::from_env` reads `prefix` from `AWS_PREFIX`. A struct literal that lists every field no longer compiles. Add `prefix: String::new()`, `connect_timeout: None`, and `timeout: None`, or fill the fields you don't set with `..S3Disk::from_env(env)` or `..S3Disk::new(bucket, region)`. -->
`laravel::config::filesystems::S3Disk`에 `prefix`, `connect_timeout`, `timeout`이 추가됩니다. `S3Disk::from_env`는 `AWS_PREFIX`에서 `prefix`를 읽습니다. 모든 필드를 나열하는 구조체 리터럴은 더 이상 컴파일되지 않습니다. `prefix: String::new()`, `connect_timeout: None`, `timeout: None`을 추가하거나 설정하지 않은 필드를 `..S3Disk::from_env(env)` 또는 `..S3Disk::new(bucket, region)`로 채웁니다.

<!-- **What to search for:** `S3Disk {` across `src/` and `tests/`. -->
**검색할 항목:** `src/`와 `tests/` 전체에서 `S3Disk {`를 검색합니다.

---

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!-- - **Remember me.** Laravel now checks the expiration date in each "remember me" cookie. Cookies from earlier versions have no expiration date in their contents, so users who selected "remember me" will need to sign in again when their sessions expire. -->
- **로그인 상태 유지.** Laravel은 이제 각 "remember me" 쿠키의 만료일을 확인합니다. 이전 버전의 쿠키에는 만료일이 포함되어 있지 않으므로, "remember me"를 선택한 사용자는 세션이 만료되면 다시 로그인해야 합니다.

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
