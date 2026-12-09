<!-- # Feature Flags -->
# Feature Flags

<!--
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
- [Before hooks](#before-hooks)
- [Updating values](#updating-values)
    - [Every scope at once](#every-scope-at-once)
    - [Purging features](#purging-features)
- [Flags by name](#flags-by-name)
- [Custom stores](#custom-stores)
- [Testing](#testing)

<a name="introduction"></a>
-->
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
- [Before hooks](#before-hooks)
- [Updating values](#updating-values)
    - [Every scope at once](#every-scope-at-once)
    - [Purging features](#purging-features)
- [Flags by name](#flags-by-name)
- [Custom stores](#custom-stores)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Feature flags let you ship code before everyone sees it. You may turn a new API on for your staff first, then for one customer in a hundred, then for everyone, without a deploy at each step. You may also show each user one of three colors for your "Buy now" button and keep the one that sells best. -->
기능 플래그를 사용하면 모든 사용자에게 공개하기 전에 코드를 배포할 수 있습니다. 새로운 API를 먼저 직원에게, 그다음 고객 100명 중 1명에게, 마지막으로 모든 사용자에게 활성화하면서 각 단계마다 배포할 필요가 없습니다. 또한 "지금 구매" 버튼에 사용할 세 가지 색상 중 하나를 각 사용자에게 보여 주고, 판매 실적이 가장 좋은 색상을 유지할 수도 있습니다.

<!-- In Laravel, a feature is a function that decides the feature's first value for a user, a team, or the whole application. Laravel stores that value, so the user gets the same answer on every later request until you change it. -->
Laravel에서 기능은 사용자, 팀 또는 애플리케이션 전체에 대한 해당 기능의 최초 값을 결정하는 함수입니다. Laravel은 이 값을 저장하므로, 값을 변경하기 전까지 사용자는 이후의 모든 요청에서 동일한 응답을 받습니다.

<a name="storage"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel stores feature values in your database, so every server agrees on each user's value and the values survive deploys. These environment variables choose where the values go: -->
기본적으로 Laravel은 기능 값을 데이터베이스에 저장하므로, 모든 서버에서 각 사용자의 값이 동일하고 배포 후에도 값이 유지됩니다. 다음 환경 변수로 값을 저장할 위치를 선택합니다:

<!--
| Variable | Default | Meaning |
| --- | --- | --- |
| `FEATURE_STORE` | `database` | `database`, `memory`, or the name of a [custom store](#custom-stores) |
| `DB_FEATURE_CONNECTION` | the default connection | The `database` store's connection |
| `DB_FEATURE_TABLE` | `features` | The `database` store's table |
-->
| 변수 | 기본값 | 의미 |
| --- | --- | --- |
| `FEATURE_STORE` | `database` | `database`, `memory` 또는 [custom store](#custom-stores)의 이름 |
| `DB_FEATURE_CONNECTION` | 기본 연결 | `database` 저장소의 연결 |
| `DB_FEATURE_TABLE` | `features` | `database` 저장소의 테이블 |

<!-- The `memory` store keeps values in each process's memory and loses them when the process stops. Use it for local work and tests. It's also the default when your application doesn't use a database. -->
`memory` 저장소는 각 프로세스의 메모리에 값을 보관하며, 프로세스가 중지되면 값이 사라집니다. 로컬 작업과 테스트에 사용하세요. 애플리케이션에서 데이터베이스를 사용하지 않을 때의 기본 저장소이기도 합니다.

<a name="the-features-table"></a>
<!-- ### The features table -->
### The features table

<!-- The `database` store needs a table, and Laravel doesn't create it for you. Create it in a [migration](migrations.md): -->
`database` 저장소에는 테이블이 필요하며, Laravel이 대신 생성해 주지는 않습니다. [migration](migrations.md)에서 생성하세요:

```rust
// database/migrations/2026_01_01_000000_create_features_table.rs
use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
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

<!-- Keep the unique index on `name` and `scope`. When two requests check a feature for the same user at once, the index makes them agree on one value. -->
`name`와 `scope`에 대한 고유 인덱스를 유지하세요. 두 요청이 같은 사용자의 기능을 동시에 확인할 때, 이 인덱스가 두 요청이 하나의 값에 동의하도록 합니다.

<a name="defining-features"></a>
<!-- ## Defining features -->
## Defining features

<!-- To define a feature, mark a function with `#[flag]`. Laravel finds every `#[flag]` function, so you don't register them, and you may keep your features together in `src/features.rs`. The function takes the scope it decides for, usually your `User`, and returns whether the feature is active. This feature rolls a new API out to staff, then to one customer in a hundred: -->
기능을 정의하려면 함수에 `#[flag]`를 붙이세요. Laravel이 모든 `#[flag]` 함수를 찾으므로 따로 등록할 필요가 없으며, 기능들을 `src/features.rs`에 모아 둘 수 있습니다. 함수는 판단 대상인 스코프(일반적으로 `User`)를 받아 기능의 활성화 여부를 반환합니다. 이 기능은 새 API를 직원에게 먼저 제공한 다음 고객 100명 중 1명에게 제공합니다:

```rust
// src/features.rs
use laravel::feature::flag;
use laravel::lottery::Lottery;

#[flag]
pub fn new_api(user: &User) -> bool {
    user.is_staff || Lottery::odds(1, 100).draw()
}
```

<!-- The function runs once for each user, on the first check of the feature for that user, and Laravel stores what it returns. Later checks read the stored value without running the function, so each user gets one [lottery](lottery.md) draw and keeps its result. -->
이 함수는 각 사용자에 대해 해당 기능을 처음 확인할 때 한 번 실행되며, Laravel은 반환값을 저장합니다. 이후 확인에서는 함수를 실행하지 않고 저장된 값을 읽으므로, 각 사용자는 [lottery](lottery.md) 추첨을 한 번 거치고 그 결과를 유지합니다.

<!-- `#[flag]` turns the function into a unit struct of the same name, and you pass that struct when you check the feature. A misspelled feature doesn't compile. -->
`#[flag]`는 함수를 같은 이름의 유닛 구조체로 변환하며, 기능을 확인할 때 이 구조체를 전달합니다. 기능 이름을 잘못 쓰면 컴파일되지 않습니다.

<!--
> [!NOTE]
> Because the struct takes the function's name, `let new_api = user.features().active(new_api).await?` doesn't compile. Rust reads the `new_api` after `let` as the struct. Import the module instead, and write `features::new_api`.
-->
> [!NOTE]
> 구조체가 함수의 이름을 사용하므로 `let new_api = user.features().active(new_api).await?`는 컴파일되지 않습니다. Rust는 `let` 뒤의 `new_api`를 구조체로 해석합니다. 대신 모듈을 가져오고 `features::new_api`로 작성하세요.

<a name="stored-names"></a>
<!-- ### Stored names -->
### Stored names

<!-- Laravel stores each value under the feature's name, which is the function's name unless you pass `name`. Renaming the function would lose every stored value, so when you rename one, keep its old name: -->
Laravel은 각 값을 기능의 이름으로 저장하며, `name`를 전달하지 않으면 함수 이름을 사용합니다. 함수 이름을 바꾸면 저장된 모든 값을 잃게 되므로, 함수 이름을 바꿀 때는 기존 이름을 유지하세요:

```rust
use laravel::feature::flag;

#[flag(name = "new_api")]
pub fn new_servers_api(user: &User) -> bool {
    user.is_staff
}
```

<!-- You may also use `name` to choose a name for your templates and admin pages, such as `purchase-button`. -->
`name`를 사용하여 템플릿과 관리 페이지에 사용할 이름을 선택할 수도 있습니다. 예를 들면 `purchase-button`입니다.

<a name="services-and-config"></a>
<a name="asynchronous-features"></a>
<!-- ### Async features, services, and config -->
### Async features, services, and config

<!-- A feature's function may be async and return a `laravel::Result`, so it may query the database. This feature gives the new editor to authors with ten published posts: -->
기능의 함수는 비동기 함수일 수 있으며 `laravel::Result`를 반환할 수 있으므로 데이터베이스를 쿼리할 수 있습니다. 이 기능은 게시한 글이 열 개인 작성자에게 새 편집기를 제공합니다:

```rust
use laravel::feature::flag;

use crate::models::Post;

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

<!-- When the function fails, the check fails with its error, nothing is stored, and the next check runs the function again. -->
함수가 실패하면 해당 오류로 검사가 실패하고, 아무것도 저장되지 않으며, 다음 검사에서 함수를 다시 실행합니다.

<!-- After the scope, the function may also take `Inject<T>` [services](container.md#in-handlers) and `Section<T>` [config sections](configuration.md#your-own-config-sections), in any order. Laravel resolves them only when the function runs, on a scope's first check, so a stored value doesn't change when the config does. To follow the config on every check, read it in a [before hook](#before-hooks). -->
함수는 스코프 뒤에 `Inject<T>` [services](container.md#in-handlers) 및 `Section<T>` [config sections](configuration.md#your-own-config-sections)도 순서에 관계없이 받을 수 있습니다. Laravel은 스코프의 첫 번째 검사에서 함수가 실행될 때만 이를 해결하므로, 설정이 변경되어도 저장된 값은 변경되지 않습니다. 검사할 때마다 설정을 따르려면 [before hook](#before-hooks)에서 설정을 읽으세요.

<a name="rich-values"></a>
<!-- ## Rich values -->
## Rich values

<!-- Not every feature is on or off. Say you're testing three colors for your "Buy now" button. Each user should see one color, and keep seeing it. Return `Option<T>` from the function, where `Some` is active with a value and `None` is inactive. The value's type must implement `Serialize`, `Deserialize`, and `Clone`: -->
모든 기능이 켜짐 또는 꺼짐으로만 구분되는 것은 아닙니다. "지금 구매" 버튼에 사용할 세 가지 색상을 테스트한다고 가정해 보겠습니다. 각 사용자는 한 가지 색상을 보고, 계속 같은 색상을 보아야 합니다. 함수에서 `Option<T>`를 반환하세요. 여기서 `Some`은 값을 가진 활성 상태이고, `None`는 비활성 상태입니다. 값의 타입은 `Serialize`, `Deserialize`, `Clone`를 구현해야 합니다:

```rust
use laravel::feature::flag;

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

<!-- Laravel stores the value as JSON, such as `"seafoam-green"`. When a stored value no longer fits the type, such as after you remove an enum variant, Laravel runs the function again and stores the new value. -->
Laravel은 값을 `"seafoam-green"`와 같은 JSON으로 저장합니다. 열거형 배리언트를 제거한 경우처럼 저장된 값이 더 이상 타입에 맞지 않으면, Laravel은 함수를 다시 실행하고 새 값을 저장합니다.

<a name="checking-features"></a>
<!-- ## Checking features -->
## Checking features

<!-- Every check names a feature and a scope, which is the user, team, or other value that the feature decides for. Call the scope's `features` method, then `active` or `value`. The `features` method comes from the `HasFeatures` trait, which the prelude imports. -->
모든 검사는 기능과 스코프를 지정합니다. 스코프는 기능이 결정을 내리는 대상인 사용자, 팀 또는 기타 값입니다. 스코프의 `features` 메서드를 호출한 다음 `active` 또는 `value`를 호출하세요. `features` 메서드는 prelude가 가져오는 `HasFeatures` 트레이트에서 제공됩니다.

<a name="users"></a>
<!-- ### Users -->
### Users

<!-- Features work on your user type without any setup. To check a feature in a handler, take the logged-in user as an `Authenticated<User>` argument and call `active`: -->
기능은 별도의 설정 없이 사용자 타입에서 작동합니다. 핸들러에서 기능을 검사하려면 로그인한 사용자를 `Authenticated<User>` 인자로 받고 `active`를 호출하세요:

```rust
use laravel::auth::Authenticated;
use laravel::prelude::*;

use crate::features;

pub async fn index(user: Authenticated<User>) -> laravel::Result<Response> {
    if user.features().active(features::new_api).await? {
        return servers::v2::index().await;
    }

    servers::v1::index().await
}
```

<!-- `value` returns the value the function returned, which is a `bool` or a [rich value](#rich-values): -->
`value`는 함수가 반환한 값인 `bool` 또는 [rich value](#rich-values)를 반환합니다:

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

<!-- Laravel remembers each value for the rest of the request, so checking a feature twice for one user reads the store once and gives the same answer both times. The next request reads the store again. -->
Laravel은 요청이 끝날 때까지 각 값을 기억하므로, 한 사용자에 대해 기능을 두 번 확인하면 저장소를 한 번 읽고 두 번 모두 같은 결과를 반환합니다. 다음 요청에서는 저장소를 다시 읽습니다.

<a name="teams-and-other-scopes"></a>
<!-- ### Teams and other scopes -->
### Teams and other scopes

<!-- Some features belong to a whole team, such as a new billing page that every member of a team should see at once. To check features for a team, implement `HasFeatures` for your `Team` model. `feature_key` returns the key that Laravel stores the team's values under: -->
팀의 모든 구성원에게 동시에 표시되어야 하는 새 청구 페이지처럼, 일부 기능은 팀 전체에 속합니다. 팀의 기능을 확인하려면 `Team` 모델에 `HasFeatures`를 구현하세요. `feature_key`는 Laravel이 팀의 값을 저장할 때 사용하는 키를 반환합니다:

```rust
use laravel::feature::{HasFeatures, ScopeKey};

impl HasFeatures for Team {
    fn feature_key(&self) -> ScopeKey {
        ScopeKey::new("Team", self.id)
    }
}
```

<!-- Use a short kind that never changes, such as `"Team"`. Changing the key loses every stored value of the type. -->
`"Team"`처럼 절대 바뀌지 않는 짧은 종류 식별자를 사용하세요. 키를 변경하면 해당 타입의 저장된 값이 모두 사라집니다.

<!-- A team feature's function takes `&Team`. This one gives the new billing page to every team with 50 seats or more, and to one smaller team in a hundred: -->
팀 기능의 함수는 `&Team`를 받습니다. 이 함수는 좌석 수가 50 이상인 모든 팀과 그보다 작은 팀 100개 중 하나에 새 청구 페이지를 제공합니다:

```rust
use laravel::feature::flag;
use laravel::lottery::Lottery;

#[flag]
pub fn billing_v2(team: &Team) -> bool {
    team.seats >= 50 || Lottery::odds(1, 100).draw()
}
```

<!-- Then check the feature on a team, such as one your handler loaded: -->
그런 다음 핸들러에서 로드한 팀과 같은 팀에서 기능을 확인하세요:

```rust
if team.features().active(features::billing_v2).await? {
    return Ok(Redirect::to("/billing/v2").into_response());
}
```

<!-- Each feature checks one scope type, so checking a team feature on a user doesn't compile. -->
각 기능은 하나의 스코프 타입을 확인하므로, 사용자에서 팀 기능을 확인하면 컴파일되지 않습니다.

<a name="guests"></a>
<!-- ### Guests -->
### Guests

<!-- A feature whose function takes `&User` is inactive for guests, and its function doesn't run. To decide for guests too, take `Option<&User>`. The function then runs with `None` for a guest, and every guest shares one stored value: -->
함수가 `&User`를 받는 기능은 게스트에게 비활성 상태이며, 함수도 실행되지 않습니다. 게스트에 대해서도 결정하려면 `Option<&User>`를 받으세요. 그러면 게스트의 경우 함수가 `None`로 실행되며, 모든 게스트가 하나의 저장된 값을 공유합니다:

```rust
use laravel::feature::flag;

#[flag]
pub fn holiday_banner(user: Option<&User>) -> bool {
    user.is_none_or(|user| !user.is_staff)
}
```

<!-- On a page that guests may also see, take `Auth<User>`. For a guest, check features with `feature::guest::<User>()`: -->
게스트도 볼 수 있는 페이지에서는 `Auth<User>`를 받으세요. 게스트의 경우 `feature::guest::<User>()`로 기능을 확인하세요:

```rust
use laravel::auth::Auth;
use laravel::feature;
use laravel::prelude::*;

use crate::features;

pub async fn home(auth: Auth<User>) -> laravel::Result<Response> {
    let user = auth.user().await?;

    let checks = match &user {
        Some(user) => user.features(),
        None => feature::guest::<User>(),
    };

    if checks.active(features::holiday_banner).await? {
        // Show the banner...
    }

    Ok(view("home", ()).into_response())
}
```

<a name="application-wide-features"></a>
<!-- ### Application-wide features -->
### Application-wide features

<!-- Some features have one value for everyone, such as a banner that announces scheduled maintenance. A function without a scope decides one value for the whole application: -->
예약된 유지보수를 알리는 배너처럼 모든 사용자에게 동일한 값을 갖는 기능도 있습니다. 스코프가 없는 함수는 애플리케이션 전체에 적용할 하나의 값을 결정합니다:

```rust
use laravel::feature::flag;

#[flag]
pub fn maintenance_banner() -> bool {
    false
}
```

<!-- Check and change application-wide features with the functions in `laravel::feature`: -->
`laravel::feature`의 함수로 애플리케이션 전체 기능을 확인하고 변경하세요:

```rust
use laravel::feature;

if feature::active(features::maintenance_banner).await? {
    // ...
}
```

<a name="middleware"></a>
<!-- ### Middleware -->
### Middleware

<!-- To keep users without a feature out of a route, add the `EnsureFeatureIsActive` middleware in your route file. It responds with `400 Bad Request` when the request's user doesn't have the feature: -->
기능이 없는 사용자가 라우트에 접근하지 못하게 하려면 라우트 파일에 `EnsureFeatureIsActive` 미들웨어를 추가하세요. 요청의 사용자에게 해당 기능이 없으면 `400 Bad Request`로 응답합니다:

```rust
use laravel::feature::EnsureFeatureIsActive;
use laravel::prelude::*;

use crate::features;

pub fn routes(route: &mut Router) {
    route.get("/api/servers", servers::index).middleware(EnsureFeatureIsActive::new(features::new_api));
}
```

<!-- To require several features, add one `EnsureFeatureIsActive` for each. To respond some other way, pass a handler to `otherwise`. It runs instead of the route's handler: -->
여러 기능을 요구하려면 각 기능마다 `EnsureFeatureIsActive`를 하나씩 추가하세요. 다른 방식으로 응답하려면 `otherwise`에 핸들러를 전달하세요. 이 핸들러는 라우트의 핸들러 대신 실행됩니다:

```rust
route
    .get("/servers", servers::index)
    .middleware(EnsureFeatureIsActive::new(features::new_api).otherwise(async || Redirect::to("/upgrade")));
```

<!-- The middleware checks user features and application-wide features. For a team feature, write your own [middleware](middleware.md) that finds the team and calls `team.features().active(..)`. -->
미들웨어는 사용자 기능과 애플리케이션 전체 기능을 확인합니다. 팀 기능의 경우 팀을 찾아 `team.features().active(..)`를 호출하는 [middleware](middleware.md)를 직접 작성하세요.

<a name="sharing-features-with-pages"></a>
<!-- ### Sharing features with pages -->
### Sharing features with pages

<!-- Your pages often need features too, to show a link or pick a button's color. `all` returns the value of every feature of the scope's type, as a JSON object keyed by stored name. Inactive features are `false`, and rich values are their JSON: -->
페이지에서도 링크를 표시하거나 버튼 색상을 선택하기 위해 기능이 필요한 경우가 많습니다. `all`는 해당 스코프 타입에 속하는 모든 기능의 값을 저장된 이름을 키로 하는 JSON 객체로 반환합니다. 비활성 기능은 `false`이며, 리치 값은 해당 값의 JSON 표현입니다:

```json
{ "new_api": true, "purchase-button": "seafoam-green", "holiday_banner": false }
```

<!-- With [Inertia](inertia.md), return the object from your middleware's [`share`](inertia.md#shared-data) method, so every page receives it: -->
[Inertia](inertia.md)를 사용할 때는 모든 페이지가 객체를 받을 수 있도록 미들웨어의 [`share`](inertia.md#shared-data) 메서드에서 해당 객체를 반환하세요:

```rust
// src/http/middleware/handle_inertia_requests.rs
use laravel::feature;
use laravel::inertia::{self, Props, props};
use laravel::prelude::*;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let user: Option<User> = request.user().await?;

        let features = match &user {
            Some(user) => user.features().all().await?,
            None => feature::guest::<User>().all().await?,
        };

        Ok(props! {
            features => features,
        })
    }
}
```

<!-- For [templates](templates.md), add the `ShareFeatures` middleware to the `web` group in `src/app.rs`: -->
[templates](templates.md)의 경우, `src/app.rs`의 `web` 그룹에 `ShareFeatures` 미들웨어를 추가하세요:

```rust
use laravel::feature::ShareFeatures;

.with_middleware(|middleware, _| {
    middleware.web(|web| {
        web.append(ShareFeatures::<User>::new());
    });
})
```

<!-- Templates then check features with `feature(name)`, which takes the stored name and returns the value that `all` lists. A name your application doesn't define fails the render: -->
그러면 템플릿에서 `feature(name)`로 기능을 확인할 수 있습니다. 이는 저장된 이름을 받아 `all`에 나열된 값을 반환합니다. 애플리케이션에 정의되지 않은 이름을 사용하면 렌더링이 실패합니다:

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
> Hiding a link doesn't protect the page behind it. Check the feature in that page's handler too, or give its route [`EnsureFeatureIsActive`](#middleware).
-->
> [!WARNING]
> 링크를 숨겨도 연결된 페이지가 보호되지는 않습니다. 해당 페이지의 핸들러에서도 기능을 확인하거나, 해당 라우트에 [`EnsureFeatureIsActive`](#middleware)을 지정하세요.

<a name="eager-loading"></a>
<!-- ### Eager loading -->
### Eager loading

<!-- A page that lists many teams and checks a feature for each would query the store once per team. To read every team's value in one query, call `feature::load` before the loop: -->
여러 팀을 나열하고 각 팀의 기능을 확인하는 페이지는 팀마다 한 번씩 저장소를 쿼리하게 됩니다. 한 번의 쿼리로 모든 팀의 값을 읽으려면 루프 전에 `feature::load`을 호출하세요:

```rust
use laravel::feature;

feature::load(features::billing_v2, &teams).await?;

for team in &teams {
    let billing = team.features().active(features::billing_v2).await?;

    // ...
}
```

<a name="before-hooks"></a>
<!-- ## Before hooks -->
## Before hooks

<!-- Say you find a bug in the new checkout halfway through its rollout. You want to hide it from everyone except staff while you fix it, then give each user their stored value back. A before hook does this. It runs on every check, before Laravel reads the stored value, so it can override the value without changing it. -->
새 결제 기능을 점진적으로 출시하던 중 버그를 발견했다고 가정해 보겠습니다. 버그를 수정하는 동안 직원 외에는 아무도 이 기능을 볼 수 없게 숨긴 다음, 각 사용자에게 저장된 값을 다시 적용하려고 합니다. before 훅이 이 역할을 합니다. 이 훅은 기능을 확인할 때마다 Laravel이 저장된 값을 읽기 전에 실행되므로, 저장된 값을 변경하지 않고도 값을 재정의할 수 있습니다.

<!-- This hook reads a config section in `src/config/services.rs`. While `CHECKOUT_PAUSED` is `true`, only staff see the new checkout: -->
이 훅은 `src/config/services.rs`의 설정 섹션을 읽습니다. `CHECKOUT_PAUSED`이 `true`인 동안에는 직원에게만 새 결제 기능이 표시됩니다:

```rust
// src/config/services.rs
use laravel::config::Section;

#[derive(Clone, Section)]
pub struct Checkout {
    /// Hide the new checkout from everyone except staff.
    #[env("CHECKOUT_PAUSED")]
    pub paused: bool,
}
```

```rust
// src/features.rs
use laravel::feature::flag;
use laravel::lottery::Lottery;

use crate::config::services::Checkout;

#[flag(before = new_checkout_paused)]
pub fn new_checkout(_user: &User) -> bool {
    Lottery::odds(1, 10).draw()
}

fn new_checkout_paused(user: &User) -> Option<bool> {
    laravel::config().section::<Checkout>().paused.then_some(user.is_staff)
}
```

<!-- The hook takes the feature's scope and returns an `Option` of the feature's value. `Some` is the value for this check, and the store keeps the value it had. `None` lets the stored value decide, so once you unset `CHECKOUT_PAUSED`, every user gets their stored value back. The hook runs on every check, so it's a plain function, not async. -->
이 훅은 기능의 스코프를 받아 기능 값을 담은 `Option`을 반환합니다. `Some`은 이번 확인에 사용할 값이며, 저장소는 기존 값을 유지합니다. `None`는 저장된 값에 따라 결정하도록 하므로, `CHECKOUT_PAUSED` 설정을 해제하면 모든 사용자에게 저장된 값이 다시 적용됩니다. 이 훅은 확인할 때마다 실행되므로 async가 아닌 일반 함수입니다.

<a name="updating-values"></a>
<!-- ## Updating values -->
## Updating values

<!-- Sometimes you'll change a stored value yourself, such as to give a customer the new API early when they ask for it. These methods change a scope's stored value, in a handler, a command, or anywhere else your application runs: -->
고객의 요청에 따라 새 API를 미리 사용할 수 있게 하는 등, 저장된 값을 직접 변경할 때도 있습니다. 다음 메서드는 핸들러, 명령 또는 애플리케이션이 실행되는 다른 어떤 곳에서든 스코프에 저장된 값을 변경합니다:

```rust
use crate::features::{self, ButtonColor};

user.features().activate(features::new_api).await?;
user.features().activate_with(features::purchase_button, ButtonColor::TartOrange).await?;
user.features().deactivate(features::new_api).await?;
user.features().forget(features::purchase_button).await?;
```

<!-- `activate` works for features that return `bool`, and `activate_with` for features that return `Option<T>`. `forget` deletes the stored value, so the next check runs the function again. For application-wide features, call the functions of the same names, such as `feature::deactivate(features::maintenance_banner).await?`. -->
`activate`는 `bool`를 반환하는 기능에 사용하고, `activate_with`는 `Option<T>`를 반환하는 기능에 사용합니다. `forget`는 저장된 값을 삭제하므로 다음 확인 시 함수가 다시 실행됩니다. 애플리케이션 전체에 적용되는 기능의 경우 `feature::deactivate(features::maintenance_banner).await?`처럼 이름이 같은 함수를 호출하세요.

<a name="every-scope-at-once"></a>
<!-- ### Every scope at once -->
### Every scope at once

<!-- Once you trust the new API, or you've picked the button color that sells best, you may update every user at once. `feature::everyone()` changes every stored value of a feature: -->
새 API를 신뢰할 수 있게 되었거나 판매 실적이 가장 좋은 버튼 색상을 골랐다면 모든 사용자를 한 번에 업데이트할 수 있습니다. `feature::everyone()`는 기능의 저장된 값을 모두 변경합니다:

```rust
use laravel::feature;

feature::everyone().activate(features::new_api).await?;

feature::everyone().activate_with(features::purchase_button, ButtonColor::SeafoamGreen).await?;
```

<!-- `activate`, `activate_with`, and `deactivate` change only the values already stored. A user who hasn't been checked yet still gets the function's value on their first check, so when a rollout is final, change the function too. `forget` deletes every stored value, so every user gets the function's value on their next check. -->
`activate`, `activate_with`, `deactivate`는 이미 저장된 값만 변경합니다. 아직 확인하지 않은 사용자는 첫 확인 시 여전히 함수의 값을 받으므로, 출시가 확정되면 함수도 변경하세요. `forget`는 저장된 값을 모두 삭제하므로 모든 사용자가 다음 확인 시 함수의 값을 받습니다.

<a name="purging-features"></a>
<!-- ### Purging features -->
### Purging features

<!-- When you remove a feature from your code, its values stay in the store. The `feature:purge` command deletes them by name, so you may run it as part of a deploy: -->
코드에서 기능을 제거해도 해당 값은 저장소에 남습니다. `feature:purge` 명령은 이름으로 해당 값을 삭제하므로 배포 과정의 일부로 실행할 수 있습니다:

```shell
cargo run -- feature:purge new_api purchase-button
```

<!-- Without names, it purges every stored feature. To keep some features, pass `--except` once for each. `--except-defined` keeps every feature your application still defines, so it purges only the ones you removed: -->
이름을 지정하지 않으면 저장된 모든 기능을 완전히 삭제합니다. 일부 기능을 유지하려면 각 기능마다 `--except`를 한 번씩 전달하세요. `--except-defined`는 애플리케이션이 아직 정의하고 있는 모든 기능을 유지하므로 제거한 기능만 완전히 삭제합니다:

```shell
cargo run -- feature:purge --except-defined
```

<a name="flags-by-name"></a>
<!-- ## Flags by name -->
## Flags by name

<!-- An admin page or API receives a flag's name as text, so it can't pass the `#[flag]` struct. `feature::find` returns the flag with that stored name as an `AnyFlag`, or `None` when your application doesn't define one. Every method that takes a feature also takes an `AnyFlag`, with values as JSON. -->
관리자 페이지나 API는 플래그 이름을 텍스트로 받으므로 `#[flag]` 구조체를 전달할 수 없습니다. `feature::find`는 저장된 이름이 일치하는 플래그를 `AnyFlag`로 반환하며, 애플리케이션에 해당 플래그가 정의되어 있지 않으면 `None`를 반환합니다. 기능을 받는 모든 메서드는 `AnyFlag`도 받으며, 값은 JSON으로 전달합니다.

<!-- This handler sets a flag for the user in its route, such as `PUT /admin/users/{user}/flags`. Put the route behind your admin [authorization](authorization.md): -->
이 핸들러는 `PUT /admin/users/{user}/flags`와 같은 라우트에 지정된 사용자의 플래그를 설정합니다. 라우트에 관리자 [authorization](authorization.md)를 적용하세요:

```rust
use laravel::feature;
use laravel::http::NoContent;
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
#[validate(anyone)]
pub struct UpdateFlag {
    #[validate(required)]
    name: String,
    value: Option<serde_json::Value>,
}

pub async fn update(user: User, Valid(input): Valid<UpdateFlag>) -> laravel::Result<NoContent> {
    let flag = feature::find(&input.name).or_abort(404)?;

    match input.value {
        Some(value) => user.features().activate_with(flag, value).await?,
        None => user.features().deactivate(flag).await?,
    }

    Ok(NoContent)
}
```

<!-- The JSON must be what the flag's value type serializes to, such as `"seafoam-green"` for `ButtonColor::SeafoamGreen`. A value that doesn't fit responds with a `422` that names the flag, and nothing is stored. To list every flag your application defines, such as on a page that shows them all, call `feature::defined()`. -->
JSON은 `ButtonColor::SeafoamGreen`의 경우 `"seafoam-green"`처럼 플래그의 값 타입을 직렬화한 형태여야 합니다. 값이 맞지 않으면 플래그 이름이 포함된 `422`로 응답하며, 아무것도 저장되지 않습니다. 모든 플래그를 보여 주는 페이지 등에서 애플리케이션에 정의된 모든 플래그를 나열하려면 `feature::defined()`를 호출하세요.

<a name="custom-stores"></a>
<a name="flags-a-store-defines"></a>
<!-- ## Custom stores -->
## Custom stores

<!-- To keep values somewhere else, such as Redis, implement the `laravel::feature::FeatureStore` trait. Each value is a feature's JSON, as text, for one scope, so your store keeps the text and returns it unchanged: -->
Redis 같은 다른 곳에 값을 보관하려면 `laravel::feature::FeatureStore` 트레이트를 구현하세요. 각 값은 한 스코프에 대한 기능의 JSON을 텍스트로 표현한 것이므로, 저장소는 이 텍스트를 보관하고 변경 없이 반환합니다:

```rust
use laravel::feature::{FeatureStore, ScopeKey, StoredValues};

pub struct RedisFeatureStore;

impl FeatureStore for RedisFeatureStore {
    async fn get_many(&self, features: &[&str], scopes: &[ScopeKey]) -> laravel::Result<StoredValues> {
        // Read every pair's value in one round trip...
        todo!()
    }

    async fn add(&self, feature: &str, scope: &ScopeKey, value: &str) -> laravel::Result<Option<String>> {
        // Store the value unless the scope has one, and return the earlier value...
        todo!()
    }

    async fn set(&self, feature: &str, scope: &ScopeKey, value: &str) -> laravel::Result<()> {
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

<!-- `add` must check and store in one atomic step, such as an insert that ignores a conflict on a unique key, so that two requests that check a feature at once agree on one value. `FeatureStore`'s Rustdoc describes each method. A store that wraps a feature flag service may also implement `defined_for`, to define flags your code doesn't. Find those flags with `user.features().find(name)`. -->
`add`는 고유 키 충돌을 무시하는 삽입 연산처럼 확인과 저장을 하나의 원자적 단계로 수행해야 합니다. 그래야 기능을 동시에 확인하는 두 요청이 동일한 값을 사용합니다. `FeatureStore`의 Rustdoc에는 각 메서드가 설명되어 있습니다. 기능 플래그 서비스를 감싸는 저장소는 `defined_for`도 구현하여 코드에서 정의하지 않은 플래그를 정의할 수 있습니다. 이러한 플래그는 `user.features().find(name)`으로 찾으세요.

<!-- Register the store under a name with `with_services` in `src/app.rs`, then select it with `FEATURE_STORE=redis`: -->
`src/app.rs`에서 `with_services`을 사용해 저장소에 이름을 지정하여 등록한 다음, `FEATURE_STORE=redis`로 선택하세요:

```rust
Application::configure()
    .with_services(|app| {
        app.features().extend("redis", |_app| async { Ok(RedisFeatureStore) });
    })
```

<!-- A package registers its store the same way, in a [service provider](providers.md)'s `register` method. -->
패키지도 같은 방식으로 [service provider](providers.md)의 `register` 메서드에서 저장소를 등록합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` store, and each test gets its own application, so every test starts with no stored values and needs no features table. -->
테스트는 `memory` 저장소를 사용하며, 각 테스트에는 자체 애플리케이션이 제공됩니다. 따라서 모든 테스트는 저장된 값이 없는 상태로 시작하며 features 테이블이 필요하지 않습니다.

<!-- To control a feature's value in a test, call `feature::fake`. It pins the value for every scope, for the rest of the test: -->
테스트에서 기능의 값을 제어하려면 `feature::fake`을 호출하세요. 그러면 테스트가 끝날 때까지 모든 스코프에서 해당 값이 고정됩니다:

```rust
use laravel::feature;
use laravel::testing::prelude::*;

use crate::features::{self, ButtonColor};

#[laravel::test]
async fn the_new_api_lists_servers(app: Application) {
    feature::fake(features::new_api, true);
    feature::fake(features::purchase_button, Some(ButtonColor::TartOrange));

    app.get("/api/servers").await.assert_ok();
}
```

<!-- To give each user a different value, call `feature::fake_using` with a closure. The closure takes what the feature's function takes, such as `&User`: -->
사용자마다 다른 값을 부여하려면 클로저와 함께 `feature::fake_using`을 호출하세요. 클로저는 `&User`처럼 기능의 함수가 받는 것과 같은 인자를 받습니다:

```rust
feature::fake_using(features::new_api, |user| user.id == 1);
```

<!-- To decide the draws in features that use a [lottery](lottery.md#testing), call `Lottery::always_win()` or `Lottery::always_lose()`. When one feature's value matters in an HTTP test, use `feature::fake` instead of `Lottery::fix`. The session middleware draws for cleanup on every web request, and `ShareFeatures` checks every feature, so they may take the draws you fixed. -->
[lottery](lottery.md#testing)을 사용하는 기능에서 추첨 결과를 결정하려면 `Lottery::always_win()` 또는 `Lottery::always_lose()`를 호출하세요. HTTP 테스트에서 특정 기능의 값이 중요하다면 `Lottery::fix` 대신 `feature::fake`을 사용하세요. 세션 미들웨어는 웹 요청마다 정리 작업을 위한 추첨을 수행하고, `ShareFeatures`는 모든 기능을 확인하므로, 고정해 둔 추첨 결과를 이들이 소비할 수 있습니다.
