<!-- # Feature Flags -->
# Feature Flags

- [Introduction](#introduction)
- [Configuration](#storage)
    - [The features table](#the-features-table)
- [Defining features](#defining-features)
    - [Stored names](#stored-names)
    - [Async features, services, and config](#services-and-config)
- [Rich values](#rich-values)
- [Checking features](#checking-features)
    - [Users](#users)
    - [Teams and other scopes](#teams-and-other-scopes)
    - [Guests](#guests)
    - [Application-wide features](#application-wide-features)
    - [Middleware](#middleware)
    - [Sharing features with pages](#sharing-features-with-pages)
    - [Eager loading](#eager-loading)
- [Updating values](#updating-values)
    - [Every scope at once](#every-scope-at-once)
    - [Purging features](#purging-features)
- [Flags by name](#flags-by-name)
- [Custom stores](#custom-stores)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Feature flags let you roll out new functionality gradually without redeploying at each step. You can enable a new API for staff first, expand it to one customer in a hundred, and eventually turn it on for everyone. You can also run A/B experiments, such as showing each user one of three button colors and keeping the version that converts best. -->
기능 플래그를 사용하면 단계마다 다시 배포하지 않고 새 기능을 점진적으로 공개할 수 있습니다. 새 API를 직원에게 먼저 활성화하고, 고객 100명 중 1명으로 확대한 뒤 최종적으로 모두에게 제공할 수 있습니다. 사용자마다 세 가지 버튼 색상 중 하나를 보여 주고 전환율이 가장 높은 버전을 선택하는 A/B 실험도 가능합니다.

<!-- In Laravel, a feature flag is a Rust function that determines the initial value for a user, a team, or the entire application. Laravel stores that resolved value so the user receives a consistent experience on every subsequent request until you explicitly update or purge it. -->
Laravel의 기능 플래그는 사용자, 팀 또는 애플리케이션 전체의 초기 값을 결정하는 Rust 함수입니다. Laravel은 결정한 값을 저장하므로, 명시적으로 갱신하거나 삭제할 때까지 사용자는 이후 모든 요청에서 일관된 경험을 얻습니다.

<a name="storage"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel persists feature values in your database so every server agrees on each user's flag state and values survive deployments. Configure feature storage with these environment variables: -->
기본적으로 Laravel은 기능 값을 데이터베이스에 저장하여 모든 서버가 각 사용자의 플래그 상태에 동의하고 배포 후에도 값이 유지되게 합니다. 다음 환경 변수로 기능 저장소를 설정하세요.

<!--
| Variable | Default | Purpose |
| --- | --- | --- |
| `FEATURE_STORE` | `database` | `database`, `memory`, or the name of a [custom store](#custom-stores). |
| `DB_FEATURE_CONNECTION` | Default connection | Database connection used by the `database` store. |
| `DB_FEATURE_TABLE` | `features` | Table name used by the `database` store. |
-->
| 변수 | 기본값 | 용도 |
| --- | --- | --- |
| `FEATURE_STORE` | `database` | `database`, `memory` 또는 [custom store](#custom-stores)의 이름. |
| `DB_FEATURE_CONNECTION` | 기본 연결 | `database` 저장소에서 사용하는 데이터베이스 연결입니다. |
| `DB_FEATURE_TABLE` | `features` | `database` 저장소에서 사용하는 테이블 이름. |

<!-- The `memory` store keeps resolved values in each process's memory and discards them on restart. It is ideal for local development and tests, and is used automatically when your application has no database configured. -->
`memory` 저장소는 각 프로세스 메모리에 결정된 값을 보관하고 재시작 시 버립니다. 로컬 개발과 테스트에 적합하며, 애플리케이션에 데이터베이스가 설정되지 않으면 자동으로 사용됩니다.

<a name="the-features-table"></a>
<!-- ### The features table -->
### The features table

<!-- The `database` store requires a `features` table, which is not created by default. Create it in a [migration](migrations.md#framework-tables) with `laravel::feature::table!()`: -->
`database` 저장소에는 기본적으로 생성되지 않는 `features` 테이블이 필요합니다. [migration](migrations.md#framework-tables)에서 `laravel::feature::table!()`로 생성하세요.

```rust
// database/migrations/2026_01_01_000000_create_features_table.rs
laravel::feature::table!();
```

<!-- If you'd like to customize the table (using a different table name or adding a column, for example), replace the macro with the migration it stands for and edit it: -->
테이블을 사용자 지정하려면(예를 들어 다른 테이블 이름을 사용하거나 컬럼을 추가하려면) 매크로를 해당 매크로가 나타내는 마이그레이션으로 바꾸고 수정합니다:

```rust
// database/migrations/2026_01_01_000000_create_features_table.rs
use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("features", |table| {
            table.id();
            table.string("name");
            table.string("scope");
            table.text("value");
            table.timestamps();
            table.unique(["name", "scope"]);
        })
        .await
}
```

<!-- Keep the unique index on `name` and `scope` so concurrent first-time checks for the same user always converge on a single stored value. -->
같은 사용자에 대해 처음으로 동시에 확인하더라도 항상 저장된 하나의 값으로 수렴하도록 `name`와 `scope`의 고유 인덱스를 유지합니다.

<a name="defining-features"></a>
<!-- ## Defining features -->
## Defining features

<!-- Define a feature by annotating a function with `#[flag]`. Laravel discovers every `#[flag]` function automatically without manual registration, and you can organize them together in `src/features.rs`. The function receives the scope it evaluates for (typically `&User`) and returns whether the feature is active. For example, this flag enables a new API for staff and 1% of other users: -->
함수에 `#[flag]`를 붙여 기능을 정의합니다. Laravel은 수동 등록 없이 모든 `#[flag]` 함수를 자동으로 찾으며, `src/features.rs`에 모아 둘 수 있습니다. 함수는 평가할 스코프(보통 `&User`)를 받아 기능의 활성 여부를 반환합니다. 다음 플래그는 직원과 다른 사용자의 1%에게 새 API를 활성화합니다.

```rust
// src/features.rs
use laravel::feature::flag;
use laravel::lottery::Lottery;

use crate::models::User;

#[flag]
pub fn new_api(user: &User) -> bool {
    user.is_staff || Lottery::odds(1, 100).draw()
}
```

<!-- The function runs once per user on their first check, and Laravel stores what it returns. Subsequent checks read the stored value directly without invoking the function again, so each user gets a single [lottery](lottery.md) draw and keeps that outcome. -->
함수는 사용자별 최초 확인에서 한 번 실행되고 Laravel은 반환값을 저장합니다. 이후에는 함수를 다시 실행하지 않고 저장된 값을 직접 읽으므로, 각 사용자는 한 번의 [lottery](lottery.md) 추첨 결과를 계속 유지합니다.

<!-- `#[flag]` generates a unit struct with the same name as the function, which you pass when checking the feature. Misspelling a feature name fails at compile time. -->
`#[flag]`는 함수와 같은 이름의 유닛 구조체를 생성하며, 기능을 확인할 때 이를 전달합니다. 기능 이름의 오타는 컴파일 시점에 실패합니다.

<!--
> [!NOTE]
> Because `#[flag]` defines a unit struct with the function's name, writing `let new_api = user.features().active(new_api).await?` will not compile because Rust treats `new_api` in the `let` pattern as the struct. Import the module instead and reference `features::new_api`.
-->
> [!NOTE]
> `#[flag]`은 함수 이름으로 유닛 구조체를 정의하므로, `let new_api = user.features().active(new_api).await?`를 작성하면 Rust가 `let` 패턴의 `new_api`을 해당 구조체로 취급하여 컴파일되지 않습니다. 대신 모듈을 가져오고 `features::new_api`를 참조하세요.

<a name="stored-names"></a>
<!-- ### Stored names -->
### Stored names

<!-- Laravel stores each flag under its function name unless you override it with `name`. Because renaming a function would orphan existing stored rows, preserve the original stored name when refactoring: -->
Laravel은 `name`으로 재정의하지 않으면 함수 이름으로 플래그를 저장합니다. 함수 이름을 바꾸면 기존 저장 행이 연결되지 않으므로, 리팩터링할 때 원래 저장 이름을 유지하세요.

```rust
use laravel::feature::flag;

use crate::models::User;

#[flag(name = "new_api")]
pub fn new_servers_api(user: &User) -> bool {
    user.is_staff
}
```

<!-- You can also use `name` to give a flag a cleaner identifier for templates or admin pages (`purchase-button`, for example). -->
`name`을 사용하여 템플릿이나 관리자 페이지에서 사용할 더 깔끔한 식별자(예: `purchase-button`)를 플래그에 지정할 수도 있습니다.

<a name="services-and-config"></a>
<!-- ### Async features, services, and config -->
### Async features, services, and config

<!-- A `#[flag]` function may be `async` and return a `laravel::Result`, allowing it to query the database or external services. For example, this flag enables a new editor for authors with at least ten published posts: -->
`#[flag]` 함수는 `async` 함수이거나 `laravel::Result`를 반환할 수 있으므로 데이터베이스나 외부 서비스를 조회할 수 있습니다. 다음 플래그는 게시한 글이 10개 이상인 작성자에게 새 편집기를 활성화합니다.

```rust
use laravel::feature::flag;

use crate::models::{Post, User};

#[flag]
pub async fn new_editor(user: &User) -> laravel::Result<bool> {
    let published = Post::query()
        .filter(Post::user_id.eq(user.id))
        .filter(!Post::published_at.is_null())
        .count()
        .await?;

    Ok(published >= 10)
}
```

<!-- If the function returns an error, the check propagates that error without storing anything, and the next check invokes the function again. -->
함수가 오류를 반환하면 아무것도 저장하지 않고 오류를 전달하며, 다음 확인에서 함수를 다시 호출합니다.

<!-- After the scope parameter, a flag function may also accept `Inject<T>` [services](container.md#in-handlers) and `Section<T>` [config sections](configuration.md#your-own-config-sections) in any order. Laravel resolves these only when the function runs on a scope's first check, so changing configuration later does not alter already-stored values. -->
스코프 파라미터 뒤에는 `Inject<T>` [services](container.md#in-handlers)와 `Section<T>` [config sections](configuration.md#your-own-config-sections)를 순서에 관계없이 받을 수 있습니다. Laravel은 스코프의 최초 확인에서 함수가 실행될 때만 이 값을 확인하므로, 나중에 설정이 바뀌어도 이미 저장된 값은 바뀌지 않습니다.

<a name="rich-values"></a>
<!-- ## Rich values -->
## Rich values

<!-- Not every feature is a simple boolean. For multi-variant experiments (testing three colors for a "Buy now" button, for example), return `Option<T>` where `Some(value)` is active with that variant and `None` is inactive. The value type must implement `Serialize`, `Deserialize`, and `Clone`: -->
모든 기능이 단순한 불리언인 것은 아닙니다. 여러 변형을 사용하는 실험(예를 들어 "지금 구매" 버튼의 세 가지 색상 테스트)에서는 `Option<T>`을 반환하세요. 여기서 `Some(value)`은 해당 변형으로 활성화된 상태이고, `None`는 비활성화된 상태입니다. 값 타입은 `Serialize`, `Deserialize`, `Clone`를 구현해야 합니다:

```rust
use laravel::feature::flag;
use serde::{Deserialize, Serialize};

use crate::models::User;

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum ButtonColor {
    BlueSapphire,
    SeafoamGreen,
    TartOrange,
}

#[flag(name = "purchase-button")]
pub fn purchase_button(user: &User) -> Option<ButtonColor> {
    Some(match user.id % 3 {
        0 => ButtonColor::BlueSapphire,
        1 => ButtonColor::SeafoamGreen,
        _ => ButtonColor::TartOrange,
    })
}
```

<!-- Laravel stores rich values as JSON (`"seafoam-green"`). If a stored value can no longer be deserialized into the expected type (for example, after you remove an enum variant), Laravel re-runs the flag function and stores the new result. -->
Laravel은 복합 값을 JSON(`"seafoam-green"`)으로 저장합니다. 저장된 값을 더 이상 예상 타입으로 역직렬화할 수 없는 경우(예를 들어 열거형의 변형을 제거한 후), Laravel은 플래그 함수를 다시 실행하고 새 결과를 저장합니다.

<a name="checking-features"></a>
<!-- ## Checking features -->
## Checking features

<!-- Every check pairs a feature with a scope, like a user or a team. Call `.features()` on the scope (provided by the `HasFeatures` trait in the prelude), then call `active` or `value`. -->
모든 확인은 기능을 사용자나 팀과 같은 스코프와 연결합니다. 스코프에서 `.features()`(프렐루드의 `HasFeatures` 트레이트가 제공)을 호출한 다음, `active` 또는 `value`을 호출하세요.

<a name="users"></a>
<!-- ### Users -->
### Users

<!-- User models support `.features()` automatically. In a handler, extract `Authenticated<User>` and call `active`: -->
사용자 모델은 `.features()`를 자동으로 지원합니다. 핸들러에서 `Authenticated<User>`를 추출하고 `active`를 호출하세요.

```rust
use laravel::prelude::*;

use crate::features;
use crate::models::User;

pub async fn index(user: Authenticated<User>) -> laravel::Result<Response> {
    if user.features().active(features::new_api).await? {
        return servers::v2::index().await;
    }

    servers::v1::index().await
}
```

<!-- Use `value` to retrieve the typed result returned by the flag function, whether `bool` or a [rich value](#rich-values): -->
`bool`이나 [rich value](#rich-values) 등 플래그 함수가 반환한 타입 지정 결과를 읽으려면 `value`를 사용하세요.

```rust
match user.features().value(features::purchase_button).await? {
    Some(color) => {
        // Show the button in this color...
    }
    None => {
        // Don't show the button...
    }
}
```

<!-- Laravel caches each resolved value in memory for the remainder of the current request, so checking the same feature multiple times for the same user queries the store only once. Subsequent requests read from the store again. -->
Laravel은 현재 요청이 끝날 때까지 결정된 각 값을 메모리에 캐시하므로, 같은 사용자의 같은 기능을 여러 번 확인해도 저장소는 한 번만 조회합니다. 이후 요청은 저장소에서 다시 읽습니다.

<a name="teams-and-other-scopes"></a>
<!-- ### Teams and other scopes -->
### Teams and other scopes

<!-- To scope a feature to an entire team, such as a new billing page that every team member should see together, implement `HasFeatures` on your `Team` model. `feature_key` returns the stable identifier Laravel uses to store that team's values: -->
모든 팀원이 함께 볼 새 결제 페이지처럼 팀 전체에 기능을 적용하려면 `Team` 모델에 `HasFeatures`를 구현하세요. `feature_key`는 Laravel이 해당 팀의 값을 저장할 때 사용할 안정적인 식별자를 반환합니다.

```rust
use laravel::feature::{HasFeatures, ScopeKey};

use crate::models::Team;

impl HasFeatures for Team {
    fn feature_key(&self) -> ScopeKey {
        ScopeKey::new("Team", self.id)
    }
}
```

<!-- Use a short, permanent scope kind like `"Team"`. Changing the scope kind orphans previously stored values for that type. -->
`"Team"`처럼 짧고 영구적인 스코프 종류를 사용하세요. 스코프 종류를 변경하면 해당 타입에 대해 이전에 저장된 값과의 연결이 끊어집니다.

<!-- A team-scoped flag function takes `&Team`. For example, this flag enables a new billing page for teams with 50 or more seats plus 1% of smaller teams: -->
팀 스코프의 플래그 함수는 `&Team`을 받습니다. 예를 들어 이 플래그는 좌석 수가 50개 이상인 팀과 그보다 작은 팀의 1%에 대해 새 청구 페이지를 활성화합니다:

```rust
use laravel::feature::flag;
use laravel::lottery::Lottery;

use crate::models::Team;

#[flag]
pub fn billing_v2(team: &Team) -> bool {
    team.seats >= 50 || Lottery::odds(1, 100).draw()
}
```

<!-- Check the feature directly on a loaded `Team`: -->
로드된 `Team`에서 기능을 직접 확인하세요.

```rust
if team.features().active(features::billing_v2).await? {
    return Ok(Redirect::to("/billing/v2").into_response());
}
```

<!-- Each flag is typed to its scope, so checking a team feature on a `User` fails to compile. -->
각 플래그는 자신의 스코프에 맞게 타입이 지정되므로, `User`에서 팀 기능을 확인하면 컴파일되지 않습니다.

<a name="guests"></a>
<!-- ### Guests -->
### Guests

<!-- Flags that take `&User` evaluate to inactive for guests without running the function. To evaluate a flag for guests as well, accept `Option<&User>`. Laravel passes `None` for guests, and all guests share a single stored value: -->
`&User`를 받는 플래그는 게스트에 대해 함수를 실행하지 않고 비활성으로 평가됩니다. 게스트도 평가하려면 `Option<&User>`를 받으세요. Laravel은 게스트에게 `None`을 전달하며, 모든 게스트는 저장된 값 하나를 공유합니다.

```rust
use laravel::feature::flag;

use crate::models::User;

#[flag]
pub fn holiday_banner(user: Option<&User>) -> bool {
    user.is_none_or(|user| !user.is_staff)
}
```

<!-- In handlers accessible to both signed-in users and guests, extract `Auth<User>` and call `.features()` directly on the `Option<User>` returned by `auth.user()` (when `None`, Laravel evaluates the flag for a guest): -->
로그인한 사용자와 게스트가 모두 접근하는 핸들러에서는 `Auth<User>`를 추출하고 `auth.user()`가 반환하는 `Option<User>`에서 `.features()`를 직접 호출하세요. 값이 `None`이면 Laravel은 게스트에 대해 평가합니다.

```rust
use laravel::auth::Auth;
use laravel::prelude::*;

use crate::features;
use crate::models::User;

pub async fn home(auth: Auth<User>) -> laravel::Result<Response> {
    let user = auth.user().await?;

    if user.features().active(features::holiday_banner).await? {
        // Show the banner...
    }

    Ok(view("home", ()).into_response())
}
```

<!-- When you want to check or update the guest scope directly without an `Option<User>`, call `feature::guest::<User>()`. -->
`Option<User>` 없이 게스트 스코프를 직접 확인하거나 갱신하려면 `feature::guest::<User>()`를 호출하세요.

<a name="application-wide-features"></a>
<!-- ### Application-wide features -->
### Application-wide features

<!-- When a feature has a single value for everyone (a scheduled maintenance banner, for example), define a `#[flag]` function with no scope parameter: -->
기능이 모든 사용자에게 동일한 값을 갖는 경우(예: 예정된 유지보수 배너), 스코프 매개변수가 없는 `#[flag]` 함수를 정의하세요:

```rust
use laravel::feature::flag;

#[flag]
pub fn maintenance_banner() -> bool {
    false
}
```

<!-- Check and update application-wide features using the top-level functions in `laravel::feature`: -->
`laravel::feature`의 최상위 함수로 애플리케이션 전체 기능을 확인하고 갱신하세요.

```rust
use laravel::feature;

if feature::active(features::maintenance_banner).await? {
    // ...
}
```

<a name="middleware"></a>
<!-- ### Middleware -->
### Middleware

<!-- To restrict a route to users who have a feature enabled, attach `RequireFeature` middleware. When the feature is inactive, Laravel responds with `400 Bad Request`: -->
기능이 활성화된 사용자만 라우트에 접근하게 하려면 `RequireFeature` 미들웨어를 추가하세요. 기능이 비활성이면 Laravel은 `400 Bad Request`를 반환합니다.

```rust
use laravel::feature::RequireFeature;
use laravel::prelude::*;

use crate::features;

pub fn routes(route: &mut Router) {
    route
        .get("/api/servers", servers::index)
        .middleware(RequireFeature::new(features::new_api));
}
```

<!-- To require multiple features, attach one `RequireFeature` per feature. To return a custom response when the feature is inactive, chain `.otherwise(..)` with a handler: -->
여러 기능을 요구하려면 기능마다 `RequireFeature` 하나를 추가하세요. 비활성 상태에서 사용자 지정 응답을 반환하려면 핸들러와 함께 `.otherwise(..)`를 연결합니다.

```rust
route
    .get("/servers", servers::index)
    .middleware(
        RequireFeature::new(features::new_api)
            .otherwise(async || Redirect::to("/upgrade")),
    );
```

<!-- `RequireFeature` supports user features and application-wide features. For team-scoped features, write custom [middleware](middleware.md) that resolves the team and calls `team.features().active(..)`. -->
`RequireFeature`는 사용자 기능과 애플리케이션 전체 기능을 지원합니다. 팀 스코프 기능에는 팀을 확인하고 `team.features().active(..)`를 호출하는 사용자 지정 [middleware](middleware.md)를 작성하세요.

<a name="sharing-features-with-pages"></a>
<!-- ### Sharing features with pages -->
### Sharing features with pages

<!-- Frontend pages frequently need feature flags to show or hide UI elements. Calling `.all()` returns every feature defined for that scope type as a JSON object keyed by stored name, with inactive flags set to `false` and rich values serialized to JSON: -->
프런트엔드 페이지는 UI 요소를 표시하거나 숨길 때 기능 플래그가 필요한 경우가 많습니다. `.all()`은 해당 스코프 타입에 정의된 모든 기능을 저장 이름을 키로 하는 JSON 객체로 반환합니다. 비활성 플래그는 `false`로, 복합 값은 JSON으로 직렬화됩니다.

```json
{ "new_api": true, "purchase-button": "seafoam-green", "holiday_banner": false }
```

<!-- In an [Inertia](inertia.md) application, share this object from your middleware's [`share`](inertia.md#shared-data) method so every page receives it: -->
[Inertia](inertia.md) 애플리케이션에서는 미들웨어의 [`share`](inertia.md#shared-data) 메서드에서 이 객체를 공유하여 모든 페이지가 받도록 하세요.

```rust
// src/http/middleware/handle_inertia_requests.rs
use laravel::inertia::{self, Props, props};
use laravel::prelude::*;

use crate::models::User;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let user: Option<User> = request.user().await?;
        let features = user.features().all().await?;

        Ok(props! {
            features => features,
        })
    }
}
```

<!-- For server-rendered [templates](templates.md), append `ShareFeatures` to your `web` middleware group in `src/app.rs`: -->
서버에서 렌더링하는 [templates](templates.md)에는 `src/app.rs`의 `web` 미들웨어 그룹에 `ShareFeatures`를 추가하세요.

```rust
use laravel::feature::ShareFeatures;

.with_middleware(|middleware, _| {
    middleware.web(|web| {
        web.append(ShareFeatures::<User>::new());
    });
})
```

<!-- Templates can then call `feature(name)` with a flag's stored name. Passing an undefined flag name fails template rendering: -->
이제 템플릿은 플래그 저장 이름으로 `feature(name)`을 호출할 수 있습니다. 정의되지 않은 플래그 이름을 전달하면 템플릿 렌더링이 실패합니다.

```jinja
{% if feature("new_api") %}
    <a href="/api/docs">Try the new API</a>
{% endif %}

{% if feature("purchase-button") == "tart-orange" %}
    <button class="bg-orange-500">Buy now</button>
{% endif %}
```

<!--
> [!WARNING]
> Hiding a link or button in the UI does not protect the route behind it. Always check the feature in the route's handler or guard it with [`RequireFeature`](#middleware).
-->
> [!WARNING]
> UI에서 링크나 버튼을 숨겨도 연결된 라우트는 보호되지 않습니다. 항상 라우트 핸들러에서 기능을 확인하거나 [`RequireFeature`](#middleware)로 라우트를 보호하세요.

<a name="eager-loading"></a>
<!-- ### Eager loading -->
### Eager loading

<!-- When rendering a list of scopes (like a table of teams) and checking a feature on each, querying one by one causes an N+1 lookup against the store. Call `feature::load` before the loop to fetch every scope's value in a single query: -->
스코프 목록(예: 팀 테이블)을 렌더링하면서 각 스코프의 기능을 확인할 때, 하나씩 쿼리하면 저장소에 N+1 조회가 발생합니다. 루프 전에 `feature::load`를 호출하여 단일 쿼리로 모든 스코프의 값을 가져오세요:

```rust
use laravel::feature;

feature::load(features::billing_v2, &teams).await?;

for team in &teams {
    let billing = team.features().active(features::billing_v2).await?;

    // ...
}
```

<a name="updating-values"></a>
<!-- ## Updating values -->
## Updating values

<!-- You can update a scope's stored value programmatically (for example, granting a customer early access to a feature) from a handler, command, or job: -->
핸들러, 명령어 또는 잡에서 스코프의 저장 값을 코드로 갱신할 수 있습니다. 예를 들어 고객에게 기능의 조기 접근 권한을 줄 수 있습니다.

```rust
use crate::features::{self, ButtonColor};

user.features().activate(features::new_api).await?;

user.features()
    .activate_with(features::purchase_button, ButtonColor::TartOrange)
    .await?;

user.features().deactivate(features::new_api).await?;
user.features().forget(features::purchase_button).await?;
```

<!-- Use `activate` for boolean flags and `activate_with` for rich-value flags. Calling `forget` deletes the stored row so the next check re-runs the flag function. For application-wide features, call the matching top-level functions, like `feature::deactivate(features::maintenance_banner).await?`. -->
불리언 플래그에는 `activate`를, 다양한 타입의 값을 갖는 플래그에는 `activate_with`를 사용하세요. `forget`를 호출하면 저장된 행이 삭제되어 다음 확인 시 플래그 함수가 다시 실행됩니다. 애플리케이션 전체에 적용되는 기능에는 `feature::deactivate(features::maintenance_banner).await?`와 같은 해당 최상위 함수를 호출하세요.

<a name="every-scope-at-once"></a>
<!-- ### Every scope at once -->
### Every scope at once

<!-- Once a feature is ready for general release or an experiment has a winner, call `feature::everyone()` to update every stored entry for that flag at once: -->
기능의 정식 공개 준비가 끝났거나 실험에서 승자가 결정되면, `feature::everyone()`으로 해당 플래그의 모든 저장 항목을 한 번에 갱신하세요.

```rust
use laravel::feature;

use crate::features::{self, ButtonColor};

feature::everyone().activate(features::new_api).await?;

feature::everyone()
    .activate_with(features::purchase_button, ButtonColor::SeafoamGreen)
    .await?;
```

<!-- `activate`, `activate_with`, and `deactivate` only modify entries already stored in the database. Users who have never been checked will still receive the flag function's result on their first check, so update the function as well when finalizing a rollout. Calling `forget` deletes every stored entry so all scopes re-evaluate the function on their next check. -->
`activate`, `activate_with`, `deactivate`는 데이터베이스에 이미 저장된 항목만 수정합니다. 아직 확인한 적 없는 사용자는 최초 확인에서 플래그 함수의 결과를 받으므로, 공개를 마무리할 때 함수도 갱신하세요. `forget`은 모든 저장 항목을 삭제하므로 모든 스코프가 다음 확인에서 함수를 다시 평가합니다.

<a name="purging-features"></a>
<!-- ### Purging features -->
### Purging features

<!-- Use the `feature:purge` command to delete stored feature rows from the store. Purging a feature that is still defined in your code causes it to be re-computed from its `#[flag]` function on the next check, while purging a removed feature cleans up its old rows: -->
`feature:purge` 명령어는 저장소에서 기능 행을 삭제합니다. 코드에 여전히 정의된 기능을 삭제하면 다음 확인에서 `#[flag]` 함수로 값을 다시 계산하며, 제거된 기능을 삭제하면 이전 행을 정리합니다.

```shell
laravel feature:purge new_api purchase-button
```

<!-- Running `feature:purge` with no names purges all stored features so every defined flag is re-evaluated. Pass `--except` to keep specific names, or pass `--except-defined` (for example, during deployment) to purge only flags that are no longer defined in your application: -->
이름 없이 `feature:purge`를 실행하면 저장된 모든 기능을 삭제해 정의된 모든 플래그를 다시 평가합니다. 특정 이름을 남기려면 `--except`를, 배포 시처럼 더 이상 애플리케이션에 정의되지 않은 플래그만 삭제하려면 `--except-defined`를 전달하세요.

```shell
laravel feature:purge --except-defined
```

<a name="flags-by-name"></a>
<!-- ## Flags by name -->
## Flags by name

<!-- An admin dashboard or API receives flag names as strings rather than compile-time `#[flag]` types. Call `feature::find` to look up a flag by its stored name as an `AnyFlag` (returning `None` if undefined). Every check and mutation method accepts `AnyFlag`, with rich values passed as JSON. -->
관리자 대시보드나 API는 컴파일 시점의 `#[flag]` 타입 대신 문자열로 플래그 이름을 받습니다. `feature::find`를 호출하면 저장 이름으로 플래그를 찾아 `AnyFlag`로 반환하며, 정의되지 않았으면 `None`을 반환합니다. 모든 확인 및 변경 메서드는 `AnyFlag`를 받고 복합 값은 JSON으로 전달합니다.

<!-- For example, this handler updates a flag for a user at `PUT /admin/users/{user}/flags` (protect the route with admin [authorization](authorization.md)): -->
예를 들어 다음 핸들러는 `PUT /admin/users/{user}/flags`에서 사용자의 플래그를 갱신합니다. 라우트는 관리자 [authorization](authorization.md)으로 보호하세요.

```rust
use laravel::feature;
use laravel::http::NoContent;
use laravel::prelude::*;

use crate::models::User;

#[laravel::input]
#[validate(anyone)]
pub struct UpdateFlag {
    #[validate(required)]
    name: String,
    value: Option<serde_json::Value>,
}

pub async fn update(
    user: User,
    Valid(input): Valid<UpdateFlag>,
) -> laravel::Result<NoContent> {
    let flag = feature::find(&input.name).or_abort(404)?;

    match input.value {
        Some(value) => user.features().activate_with(flag, value).await?,
        None => user.features().deactivate(flag).await?,
    }

    Ok(NoContent)
}
```

<!-- The JSON value must deserialize into the flag's expected type (`true` for a `bool` flag, `"seafoam-green"` for `ButtonColor::SeafoamGreen`). An invalid JSON value returns a `422` response naming the flag without modifying the store. To list every flag defined in your application, call `feature::defined()`. -->
JSON 값은 플래그에 필요한 타입으로 역직렬화되어야 합니다(`bool` 플래그에는 `true`, `ButtonColor::SeafoamGreen`에는 `"seafoam-green"`). 유효하지 않은 JSON 값은 스토어를 수정하지 않고 플래그 이름이 포함된 `422` 응답을 반환합니다. 애플리케이션에 정의된 모든 플래그를 나열하려면 `feature::defined()`를 호출합니다.

<a name="custom-stores"></a>
<!-- ## Custom stores -->
## Custom stores

<!-- To persist feature flags in another backend, such as Redis or an external feature-flag service, implement `laravel::feature::FeatureStore`. Values are passed as JSON strings keyed by feature name and scope: -->
Redis나 외부 기능 플래그 서비스 등 다른 백엔드에 저장하려면 `laravel::feature::FeatureStore`를 구현하세요. 값은 기능 이름과 스코프를 키로 하여 JSON 문자열로 전달됩니다.

```rust
use laravel::feature::{FeatureStore, ScopeKey, StoredValues};

pub struct RedisFeatureStore;

impl FeatureStore for RedisFeatureStore {
    async fn get_many(
        &self,
        features: &[&str],
        scopes: &[ScopeKey],
    ) -> laravel::Result<StoredValues> {
        // Read every pair's value in one round trip...
        todo!()
    }

    async fn add(
        &self,
        feature: &str,
        scope: &ScopeKey,
        value: &str,
    ) -> laravel::Result<Option<String>> {
        // Store the value unless the scope has one, returning any existing value...
        todo!()
    }

    async fn set(
        &self,
        feature: &str,
        scope: &ScopeKey,
        value: &str,
    ) -> laravel::Result<()> {
        // Store the value, replacing any earlier one...
        todo!()
    }

    async fn update_all(&self, feature: &str, value: &str) -> laravel::Result<()> {
        // Replace every stored value of the feature...
        todo!()
    }

    async fn forget(&self, feature: &str, scope: &ScopeKey) -> laravel::Result<()> {
        // Delete the scope's value...
        todo!()
    }

    async fn purge(&self, features: &[&str]) -> laravel::Result<()> {
        // Delete every value of these features...
        todo!()
    }

    async fn stored_names(&self) -> laravel::Result<Vec<String>> {
        // Return the name of every feature that has a stored value...
        todo!()
    }
}
```

<!-- `add` must check and insert atomically (for example, an insert ignoring unique-key conflicts) so concurrent first-time checks agree on one value. Stores backed by a remote feature flag service can also implement `defined_for` to expose flags not declared in Rust, which callers can look up via `user.features().find(name)`. -->
`add`는 동시에 수행되는 최초 확인들이 하나의 값으로 일치하도록 확인과 삽입을 원자적으로 수행해야 합니다(예: 고유 키 충돌을 무시하는 삽입). 원격 기능 플래그 서비스를 기반으로 하는 저장소는 `defined_for`도 구현하여 Rust에서 선언되지 않은 플래그를 노출할 수 있으며, 호출자는 `user.features().find(name)`를 통해 이러한 플래그를 조회할 수 있습니다.

<!-- Register your custom store in `src/app.rs` inside `with_services`, then select it with `FEATURE_STORE=redis`: -->
`src/app.rs`의 `with_services` 안에 사용자 정의 저장소를 등록한 다음, `FEATURE_STORE=redis`로 선택하세요:

```rust
Application::configure()
    .with_services(|app| {
        app.features()
            .extend("redis", |_app| async { Ok(RedisFeatureStore) });
    })
```

<!-- Packages can register custom stores inside their [service provider's](packages.md#service-providers) `register` method via `app.features().extend(..)`. -->
패키지는 [service provider's](packages.md#service-providers) `register` 메서드에서 `app.features().extend(..)`로 사용자 지정 저장소를 등록할 수 있습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` store by default, and each test runs with an isolated application starting from an empty store, so no `features` table is required. -->
테스트는 기본적으로 `memory` 저장소를 사용하고, 각 테스트는 비어 있는 저장소로 시작하는 격리된 애플리케이션에서 실행되므로 `features` 테이블이 필요하지 않습니다.

<!-- Use `feature::fake` to pin a feature's value across all scopes for the remainder of the test: -->
`feature::fake`로 테스트가 끝날 때까지 모든 스코프의 기능 값을 고정할 수 있습니다.

```rust
use laravel::feature;
use laravel::testing::prelude::*;

use app::features::{self, ButtonColor};

#[laravel::test]
async fn the_new_api_lists_servers(app: Application) {
    feature::fake(features::new_api, true);
    feature::fake(features::purchase_button, Some(ButtonColor::TartOrange));

    app.get("/api/servers").await.assert_ok();
}
```

<!-- To return different values per scope, call `feature::fake_using` with a closure taking the flag's scope parameter (`&User`): -->
스코프마다 다른 값을 반환하려면 플래그의 스코프 매개변수(`&User`)를 받는 클로저로 `feature::fake_using`를 호출하세요:

```rust
feature::fake_using(features::new_api, |user| user.id == 1);
```

<!-- For features using a [lottery](lottery.md#testing), you can call `Lottery::always_win()` or `Lottery::always_lose()`. In HTTP tests where a specific flag matters, prefer `feature::fake` over `Lottery::fix`, because session garbage collection and `ShareFeatures` may consume fixed lottery draws before your handler runs. -->
[lottery](lottery.md#testing)를 사용하는 기능에는 `Lottery::always_win()`이나 `Lottery::always_lose()`를 호출할 수 있습니다. 특정 플래그가 중요한 HTTP 테스트에서는 `Lottery::fix`보다 `feature::fake`를 우선하세요. 핸들러 실행 전에 세션 가비지 컬렉션과 `ShareFeatures`가 고정된 추첨 결과를 소비할 수 있기 때문입니다.
