<!-- # Feature Flags -->
# Feature Flags

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [The features table](#the-features-table)
- [Defining features](#defining-features)
    - [Listing your features](#listing-your-features)
    - [Stored names](#stored-names)
    - [Queries, services, and configuration](#services-and-config)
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
- [Features by name](#features-by-name)
- [Feature stores of your own](#feature-stores-of-your-own)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Feature flags let you roll out new functionality gradually, without a deploy at each step. You may turn a new API on for your staff first, expand it to one customer in a hundred, and eventually turn it on for everyone. You may also run A/B experiments, for example showing each user one of three colors for your "Buy now" button and keeping the color that sells best. -->
기능 플래그를 사용하면 매 단계마다 배포하지 않고도 새로운 기능을 점진적으로 출시할 수 있습니다. 먼저 직원들에게 새 API를 활성화하고, 고객 100명 중 1명으로 대상을 확대한 다음, 최종적으로 모든 사용자에게 활성화할 수 있습니다. A/B 실험도 실행할 수 있습니다. 예를 들어 각 사용자에게 "지금 구매" 버튼을 세 가지 색상 중 하나로 표시하고, 판매 실적이 가장 좋은 색상을 유지할 수 있습니다.

<!-- In Laravel, a feature is a Go function that decides the feature's first value for a user, a team, or the whole application. Laravel stores that value, so the user gets the same answer on every later request until you change or forget it. The `feature` package defines your features and checks them with the context you pass it, like the request in a handler. -->
Laravel에서 기능은 사용자, 팀 또는 전체 애플리케이션에 대한 기능의 초기 값을 결정하는 Go 함수입니다. Laravel은 이 값을 저장하므로, 값을 변경하거나 삭제하기 전까지 사용자는 이후의 모든 요청에서 동일한 응답을 받습니다. `feature` 패키지는 기능을 정의하고, 핸들러의 요청과 같이 전달받은 컨텍스트를 사용하여 기능을 확인합니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel stores feature values in your database, so every server agrees on each user's value and stored values survive deploys. Configure where Laravel stores feature values with these environment variables: -->
기본적으로 Laravel은 기능 값을 데이터베이스에 저장합니다. 따라서 모든 서버에서 각 사용자의 값이 같고 배포 후에도 저장된 값이 유지됩니다. 다음 환경 변수로 기능 값의 저장 위치를 설정하세요.

<!--
| Variable | Default | Purpose |
| --- | --- | --- |
| `FEATURE_STORE` | `database` | `database`, `memory`, or the name of a store that a [package](packages.md#what-a-package-can-add) adds. |
| `DB_FEATURE_CONNECTION` | The default database | The `database` store's connection, one of [`cfg.Database.Connections`](database.md#using-more-than-one-database). |
| `DB_FEATURE_TABLE` | `features` | The `database` store's table. |
-->
| 변수 | 기본값 | 용도 |
| --- | --- | --- |
| `FEATURE_STORE` | `database` | `database`, `memory` 또는 [package](packages.md#what-a-package-can-add)이 추가하는 저장소의 이름. |
| `DB_FEATURE_CONNECTION` | 기본 데이터베이스 | `database` 저장소의 연결로, [`cfg.Database.Connections`](database.md#using-more-than-one-database) 중 하나입니다. |
| `DB_FEATURE_TABLE` | `features` | `database` 저장소의 테이블. |

<!-- The `memory` store keeps values in each process's memory and loses them when the process stops. It's fine for local development and tests, and Laravel uses it automatically when your application has no database, which is when `DATABASE_URL` isn't set. -->
`memory` 저장소는 각 프로세스의 메모리에 값을 보관하며 프로세스가 종료되면 값이 사라집니다. 로컬 개발과 테스트에 적합합니다. 애플리케이션에 데이터베이스가 없을 때, 즉 `DATABASE_URL`이 설정되지 않았을 때 Laravel이 자동으로 사용합니다.

<a name="the-features-table"></a>
<!-- ### The features table -->
### The features table

<!-- The `database` store keeps values in a `features` table. Before you check your first feature, create a [migration](migrations.md) that calls `feature.CreateTable(ctx)` and list it in [`migrations.All`](migrations.md#registering-migrations): -->
`database` 저장소는 `features` 테이블에 값을 보관합니다. 첫 기능을 확인하기 전에 `feature.CreateTable(ctx)`를 호출하는 [migration](migrations.md)을 만들고 [`migrations.All`](migrations.md#registering-migrations)에 등록하세요.

```go
// database/migrations/2026_01_01_000000_create_features_table.go
package migrations

import (
	"context"

	"go.laravel.com/feature"
)

func createFeaturesTable(ctx context.Context) error {
	return feature.CreateTable(ctx)
}
```

<!-- Then run your migrations: -->
그런 다음 마이그레이션을 실행하세요.

```shell
laravel migrate
```

<!-- `feature.CreateTable` creates the `features` table (or the table configured by `DB_FEATURE_TABLE`) with its unique index on `name` and `scope`, so concurrent first-time checks agree on one stored value. -->
`feature.CreateTable`은 `name`과 `scope`의 유니크 인덱스가 있는 `features` 테이블(또는 `DB_FEATURE_TABLE`로 설정한 테이블)을 생성합니다. 따라서 최초 확인이 동시에 이루어져도 하나의 저장된 값을 사용합니다.

<a name="defining-features"></a>
<!-- ## Defining features -->
## Defining features

<!-- To define a feature, call `feature.Define` with the feature's name and its function, and keep the result in a package-level variable in a `features` package. The function takes a context and the scope it decides for, usually your `*models.User`, and returns whether the feature is active. For example, if your `User` model has an `IsStaff` field, this feature enables a new API for staff and for one in a hundred other users: -->
기능을 정의하려면 기능 이름과 함수를 `feature.Define`에 전달하고, 결과를 `features` 패키지의 패키지 수준 변수에 보관하세요. 함수는 컨텍스트와 판단 대상 스코프(일반적으로 `*models.User`)를 받아 기능의 활성 여부를 반환합니다. 예를 들어 `User` 모델에 `IsStaff` 필드가 있다면, 다음 기능은 직원과 다른 사용자 100명 중 한 명에게 새 API를 활성화합니다.

```go
// features/features.go
package features

import (
	"context"

	"go.laravel.com/feature"
	"go.laravel.com/lottery"

	"app/models"
)

var NewAPI = feature.Define("new_api", func(ctx context.Context, user *models.User) (bool, error) {
	return user.IsStaff || lottery.Odds(1, 100).Draw(ctx), nil
})
```

<!-- The function runs once for each user, on the first check of the feature for that user, and Laravel stores what it returns. Later checks read the stored value without running the function again, so each user gets one [lottery](lottery.md) draw and keeps its result. -->
함수는 사용자별 첫 기능 확인 시 한 번 실행되며, Laravel은 반환값을 저장합니다. 이후 확인에서는 함수를 다시 실행하지 않고 저장된 값을 읽습니다. 따라서 각 사용자는 [lottery](lottery.md) 추첨을 한 번만 하고 그 결과를 유지합니다.

<a name="listing-your-features"></a>
<!-- ### Listing your features -->
### Listing your features

<!-- Laravel needs to know every feature your application defines, so list each one in `Options.Features`. Laravel uses the list to check that no two features share a name, to [share](#sharing-features-with-pages) every feature with your pages, and to keep the listed features' values when you [purge](#purging-features) the features you removed. Keep the list in `features.All`, next to your features, and pass it to `Options.Features` in `bootstrap/app.go`: -->
Laravel이 애플리케이션에 정의된 모든 기능을 알 수 있도록 각 기능을 `Options.Features`에 등록하세요. Laravel은 이 목록으로 기능 이름이 중복되지 않는지 확인하고, 모든 기능을 페이지와 [share](#sharing-features-with-pages)하며, 제거한 기능을 [purge](#purging-features)할 때 목록에 있는 기능의 값을 유지합니다. 기능 옆의 `features.All`에 목록을 보관하고 `bootstrap/app.go`의 `Options.Features`에 전달하세요.

```go
// features/features.go
var All = []feature.Definition{NewAPI, PurchaseButton, BillingV2}
```

```go
// bootstrap/app.go
return laravel.Options{
	// ...
	Features: features.All,
}
```

<!-- Checking a feature that isn't in the list panics with a message that tells you to add it. A [package](packages.md#feature-flags) adds its own features with `app.Features` when it registers, so you don't list a package's features yourself. -->
목록에 없는 기능을 확인하면 기능을 추가하라는 메시지와 함께 패닉이 발생합니다. [package](packages.md#feature-flags)는 등록 시 `app.Features`로 자체 기능을 추가하므로 패키지의 기능은 직접 나열하지 않습니다.

<a name="stored-names"></a>
<!-- ### Stored names -->
### Stored names

<!-- Laravel stores each value under the name you pass to `feature.Define`, not under the Go variable's name. Renaming a feature would orphan every value already stored under the old name, so keep the stored name when you rename the variable: -->
Laravel은 각 값을 Go 변수 이름이 아니라 `feature.Define`에 전달한 이름으로 저장합니다. 기능 이름을 바꾸면 기존 이름으로 저장된 모든 값이 연결을 잃으므로, 변수 이름을 바꿀 때 저장 이름은 유지하세요.

```go
var NewServersAPI = feature.Define(
	"new_api",
	func(ctx context.Context, user *models.User) (bool, error) {
		return user.IsStaff, nil
	},
)
```

<!-- A name may be any text, so you may also give a feature a name that reads well in your pages or admin screens, like `purchase-button`. -->
이름에는 어떤 텍스트든 사용할 수 있으므로, `purchase-button`처럼 페이지나 관리자 화면에서 읽기 좋은 이름을 기능에 지정할 수도 있습니다.

<a name="services-and-config"></a>
<!-- ### Queries, services, and configuration -->
### Queries, services, and configuration

<!-- A feature's function receives the context of the check, so it may query the database or call another service before it decides. For example, this feature enables a new editor for authors with at least ten published posts: -->
기능 함수는 확인 시의 컨텍스트를 받으므로 판단 전에 데이터베이스를 쿼리하거나 다른 서비스를 호출할 수 있습니다. 예를 들어 다음 기능은 게시물을 10개 이상 발행한 작성자에게 새 편집기를 활성화합니다.

```go
// features/features.go
package features

import (
	"context"

	"go.laravel.com/feature"
	"go.laravel.com/model"

	"app/models"
)

var NewEditor = feature.Define("new_editor", func(ctx context.Context, user *models.User) (bool, error) {
	published, err := model.Query[models.Post]().
		Where("user_id", "=", user.ID).
		WhereNotNull("published_at").
		Count(ctx)
	if err != nil {
		return false, err
	}

	return published >= 10, nil
})
```

<!-- If the function returns an error, the check fails with that error, nothing is stored, and the next check runs the function again. -->
함수가 오류를 반환하면 확인은 해당 오류로 실패하며 아무 값도 저장하지 않습니다. 다음 확인에서 함수를 다시 실행합니다.

<!-- The context also carries the application, so the function may reach your application's [services](services.md) with `services.From(ctx)` and its configuration with `config.From(ctx)`. The function runs only on a scope's first check, so changing your configuration later doesn't change values that are already stored. -->
컨텍스트에는 애플리케이션도 포함되어 있으므로 함수에서 `services.From(ctx)`로 애플리케이션의 [services](services.md)에, `config.From(ctx)`로 설정에 접근할 수 있습니다. 함수는 스코프의 첫 확인에서만 실행되므로 나중에 설정을 변경해도 이미 저장된 값은 바뀌지 않습니다.

<a name="rich-values"></a>
<!-- ## Rich values -->
## Rich values

<!-- Not every feature is on or off. For an experiment with several variants (for example, testing three colors for your "Buy now" button), return the variant from the function, in any type that `encoding/json` can encode. The type's zero value (`""` or a nil pointer) means the feature is inactive: -->
모든 기능이 켜짐 또는 꺼짐 상태만 갖는 것은 아닙니다. 여러 변형을 사용하는 실험(예: "지금 구매" 버튼의 세 가지 색상 테스트)에서는 `encoding/json`이 인코딩할 수 있는 타입으로 함수에서 변형을 반환하세요. 해당 타입의 제로 값(`""` 또는 nil 포인터)은 기능이 비활성 상태임을 의미합니다:

```go
// features/features.go
type ButtonColor string

const (
	BlueSapphire ButtonColor = "blue-sapphire"
	SeafoamGreen ButtonColor = "seafoam-green"
	TartOrange   ButtonColor = "tart-orange"
)

var PurchaseButton = feature.Define(
	"purchase-button",
	func(ctx context.Context, user *models.User) (ButtonColor, error) {
		colors := []ButtonColor{BlueSapphire, SeafoamGreen, TartOrange}

		return colors[user.ID%3], nil
	},
)
```

<!-- Laravel stores a rich value as JSON (like `"seafoam-green"`). If a stored value no longer decodes into the feature's type, for example after you change the type from a string to a struct, Laravel runs the function again and stores the new result. -->
Laravel은 리치 값을 JSON으로 저장합니다(예: `"seafoam-green"`). 예를 들어 타입을 문자열에서 구조체로 변경한 후 저장된 값을 더 이상 기능의 타입으로 디코딩할 수 없으면, Laravel은 함수를 다시 실행하고 새 결과를 저장합니다.

<a name="checking-features"></a>
<!-- ## Checking features -->
## Checking features

<!-- Every check names a feature and a scope, which is the user, team, or other value that the feature decides for. To check a feature, pass the scope to `feature.For`, then call `Active` or `Value` with the request or another context. -->
모든 확인은 기능과 스코프를 지정합니다. 스코프는 기능의 판단 대상인 사용자, 팀 또는 다른 값입니다. 기능을 확인하려면 스코프를 `feature.For`에 전달한 다음 요청이나 다른 컨텍스트로 `Active` 또는 `Value`를 호출하세요.

<a name="users"></a>
<!-- ### Users -->
### Users

<!-- A feature checks a scope by calling its `FeatureScope` method, which returns the key that Laravel stores the scope's values under. Give your `User` model a `FeatureScope` method in `models/user.go`, built with `feature.KeyOf`: -->
기능은 스코프의 `FeatureScope` 메서드를 호출하여 스코프를 확인합니다. 이 메서드는 Laravel이 해당 스코프의 값을 저장할 키를 반환합니다. `models/user.go`의 `User` 모델에 `feature.KeyOf`를 사용하는 `FeatureScope` 메서드를 추가하세요.

```go
// models/user.go
func (u *User) FeatureScope() string {
	return feature.KeyOf("User", u.ID)
}
```

<!-- In a handler, pass the logged-in user that `r.User` returns to `feature.For`, and call `Active`: -->
핸들러에서 `r.User`가 반환하는 로그인 사용자를 `feature.For`에 전달하고 `Active`를 호출하세요.

```go
package servers

import (
	"go.laravel.com/feature"
	"go.laravel.com/web"

	"app/features"
	"app/handlers/servers/v1"
	"app/handlers/servers/v2"
	"app/models"
)

func Index(r *web.Request) *web.Response {
	user := r.User[models.User]()
	active, err := feature.For(user).Active(r, features.NewAPI)
	if err != nil {
		return web.Fail(err)
	}
	if active {
		return v2.Index(r)
	}

	return v1.Index(r)
}
```

<!-- Use `Value` to get the typed value the function returned, whether a `bool` or a [rich value](#rich-values): -->
`Value`를 사용하면 `bool`이든 [rich value](#rich-values)이든 함수가 반환한 타입의 값을 얻을 수 있습니다.

```go
color, err := feature.For(user).Value(r, features.PurchaseButton)
if err != nil {
	return web.Fail(err)
}

if color == "" {
	// Don't show the button...
} else {
	// Show the button in this color...
}
```

<!-- Laravel keeps each value in memory for the rest of the request, so checking the same feature several times for one user reads the store only once. The next request reads from the store again. A [command](console.md) or a [queued job](queues.md) checks features with the `ctx` it receives, and each run of a command and each attempt of a job reads the store again. -->
Laravel은 요청이 끝날 때까지 각 값을 메모리에 보관하므로 한 사용자에 대해 같은 기능을 여러 번 확인해도 저장소는 한 번만 읽습니다. 다음 요청에서는 저장소를 다시 읽습니다. [command](console.md)나 [queued job](queues.md)은 전달받은 `ctx`로 기능을 확인하며, 명령어의 각 실행과 잡의 각 시도마다 저장소를 다시 읽습니다.

<a name="teams-and-other-scopes"></a>
<!-- ### Teams and other scopes -->
### Teams and other scopes

<!-- To scope a feature to a whole team, such as a new billing page that every member of a team should see together, give your `Team` model a `FeatureScope` method too: -->
팀 구성원 모두가 함께 보아야 하는 새 결제 페이지처럼 기능의 스코프를 팀 전체로 지정하려면 `Team` 모델에도 `FeatureScope` 메서드를 추가하세요.

```go
// models/team.go
func (t *Team) FeatureScope() string {
	return feature.KeyOf("Team", t.ID)
}
```

<!-- Pass `feature.KeyOf` a short kind that never changes, like `"Team"`. Changing the kind orphans every value already stored for your teams. -->
`feature.KeyOf`에 `"Team"`처럼 절대 변경되지 않는 짧은 종류 식별자를 전달하세요. 종류 식별자를 변경하면 팀에 이미 저장된 모든 값이 연결을 잃습니다.

<!-- A team feature's function takes a `*models.Team`. For example, this feature enables the new billing page for teams with 50 seats or more, and for one in a hundred smaller teams: -->
팀 기능의 함수는 `*models.Team`을 받습니다. 예를 들어, 이 기능은 좌석 수가 50개 이상인 팀과 그보다 작은 팀 100개 중 하나에 대해 새 청구 페이지를 활성화합니다:

```go
var BillingV2 = feature.Define("billing_v2", func(ctx context.Context, team *models.Team) (bool, error) {
	return team.Seats >= 50 || lottery.Odds(1, 100).Draw(ctx), nil
})
```

<!-- Then check the feature for a team you've loaded: -->
그런 다음 불러온 팀의 기능을 확인하세요.

```go
active, err := feature.For(team).Active(r, features.BillingV2)
if err != nil {
	return web.Fail(err)
}
if active {
	return web.Redirect("/billing/v2")
}
```

<!-- Each feature is typed to its scope, so checking a team feature for a user doesn't compile. -->
각 기능에는 스코프 타입이 지정되므로 사용자에 대해 팀 기능을 확인하면 컴파일되지 않습니다.

<a name="guests"></a>
<!-- ### Guests -->
### Guests

<!-- When nobody is logged in, `r.User` returns a nil user, so the handlers above also work on pages that guests may see. A feature is inactive for a nil user, and Laravel doesn't run the feature's function. To decide a feature for guests as well, call `ForGuests` where you define the feature. Laravel then runs the function with a nil user for guests, and every guest shares one stored value: -->
아무도 로그인하지 않았을 때 `r.User`는 nil 사용자를 반환하므로 위의 핸들러는 게스트가 볼 수 있는 페이지에서도 작동합니다. nil 사용자에게 기능은 비활성 상태이며 Laravel은 기능 함수를 실행하지 않습니다. 게스트의 기능도 판단하려면 기능을 정의할 때 `ForGuests`를 호출하세요. 그러면 Laravel은 게스트에 대해 nil 사용자로 함수를 실행하며, 모든 게스트가 하나의 저장된 값을 공유합니다.

```go
var HolidayBanner = feature.Define(
	"holiday_banner",
	func(ctx context.Context, user *models.User) (bool, error) {
		return user == nil || !user.IsStaff, nil
	},
).ForGuests()
```

<a name="application-wide-features"></a>
<!-- ### Application-wide features -->
### Application-wide features

<!-- When a feature has one value for everyone, like a banner announcing scheduled maintenance, define it with a function that takes `feature.Global` in place of a scope: -->
예정된 유지보수를 알리는 배너처럼 기능이 모든 사람에게 동일한 값을 갖는 경우, 스코프 대신 `feature.Global`을 받는 함수로 정의하세요:

```go
var MaintenanceBanner = feature.Define(
	"maintenance_banner",
	func(ctx context.Context, _ feature.Global) (bool, error) {
		return false, nil
	},
)
```

<!-- Check and update application-wide features with the `feature` package's top-level functions, which take no scope: -->
애플리케이션 전체 기능은 스코프를 받지 않는 `feature` 패키지의 최상위 함수로 확인하고 갱신하세요.

```go
active, err := feature.Active(r, features.MaintenanceBanner)
if err != nil {
	return web.Fail(err)
}

if active {
	// Show the banner...
}
```

<a name="middleware"></a>
<!-- ### Middleware -->
### Middleware

<!-- To restrict a route to users who have a feature, attach `middleware.RequireFeature` in your route file. For user-scoped features, it reads the logged-in user from the request automatically; for `feature.Global` features, it checks the global scope. When the feature is inactive, Laravel responds with `400 Bad Request`: -->
기능이 있는 사용자만 라우트에 접근하도록 제한하려면 라우트 파일에 `middleware.RequireFeature`를 연결하세요. 사용자 스코프 기능에서는 요청에서 로그인 사용자를 자동으로 읽고, `feature.Global` 기능에서는 전역 스코프를 확인합니다. 기능이 비활성 상태이면 Laravel은 `400 Bad Request`로 응답합니다.

```go
package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/middleware"
	"go.laravel.com/routing"

	"app/features"
	"app/handlers/servers"
)

func API(route *routing.Router, cfg *config.Config) {
	route.Middleware(middleware.RequireFeature(features.NewAPI)).
		Get("/servers", servers.Index)
}
```

<!-- To require several features, attach one `RequireFeature` for each. To return a different response when the feature is inactive (like a redirect to an upgrade page), pass a handler to `Otherwise`, which runs in place of the route's handler: -->
여러 기능을 필수로 요구하려면 각 기능에 대해 `RequireFeature`을 하나씩 연결하세요. 기능이 비활성 상태일 때 다른 응답(예: 업그레이드 페이지로 리디렉션)을 반환하려면 `Otherwise`에 핸들러를 전달하세요. 이 핸들러는 라우트의 핸들러 대신 실행됩니다:

```go
route.Middleware(
	middleware.RequireFeature(features.NewAPI).Otherwise(func(r *web.Request) *web.Response {
		return web.Redirect("/upgrade")
	}),
).Get("/servers", servers.Index)
```

<!-- For a custom scope like a team, chain `For` with a function that resolves the scope from the request: -->
팀과 같은 사용자 정의 스코프의 경우, 요청에서 스코프를 구하는 함수를 전달하여 `For`을 체이닝하세요:

```go
route.Middleware(
	middleware.RequireFeature(features.BillingV2).For(func(r *web.Request) (*models.Team, error) {
		team, err := model.FromRoute[models.Team](r, "team")

		return &team, err
	}),
).Get("/teams/{team}/billing", billing.Show)
```

<a name="sharing-features-with-pages"></a>
<!-- ### Sharing features with pages -->
### Sharing features with pages

<!-- Your pages often need feature values to show or hide parts of the UI, like a link or a button's color. `All` returns the value of every feature of the scope's type, keyed by stored name. An inactive feature is `false` and a rich value is the variant itself (for example, `"seafoam-green"`), so the map encodes as JSON that your pages can read: -->
페이지에서 링크나 버튼 색상 같은 UI 요소를 표시하거나 숨기려면 기능 값이 필요한 경우가 많습니다. `All`는 해당 스코프 타입의 모든 기능 값을 저장된 이름을 키로 사용하여 반환합니다. 비활성 기능은 `false`이고 풍부한 값은 변형 값 자체(예: `"seafoam-green"`)이므로, 이 맵은 페이지에서 읽을 수 있는 JSON으로 인코딩됩니다:

```json
{ "new_api": true, "purchase-button": "seafoam-green", "holiday_banner": false }
```

<!-- If your application uses [Inertia](inertia.md), add the map to the props that the `share` function in `bootstrap/app.go` returns, so every page receives it: -->
애플리케이션에서 [Inertia](inertia.md)를 사용한다면 모든 페이지가 이 값을 받도록 `bootstrap/app.go`의 `share` 함수가 반환하는 props에 맵을 추가하세요.

```go
// bootstrap/app.go
func share(r *web.Request) (inertia.Props, error) {
	user := models.CurrentUser(r)

	flags, err := feature.For(user).All(r)
	if err != nil {
		return nil, err
	}

	return inertia.Props{
		"name":      config.From(r).App.Name,
		"auth.user": user,
		"features":  flags,
	}, nil
}
```

<!-- The map from `feature.For(user).All` leaves out application-wide features. If your pages need those too, add the map that `feature.All(r)` returns. -->
`feature.For(user).All`의 맵에는 애플리케이션 전체 기능이 포함되지 않습니다. 페이지에 이러한 기능도 필요하다면 `feature.All(r)`가 반환하는 맵을 추가하세요.

<!-- If your pages are [views](views.md), every view has a built-in `feature` function that checks a feature by its stored name for the logged-in user, or globally for an application-wide feature. An inactive feature returns its type's zero value (`false` or `""`), a rich value returns the value itself, and a name that no feature has fails the render: -->
페이지가 [views](views.md)인 경우, 모든 뷰에는 로그인한 사용자의 기능을 저장된 이름으로 확인하거나 애플리케이션 전체 기능을 전역적으로 확인하는 내장 `feature` 함수가 있습니다. 비활성 기능은 해당 타입의 제로 값(`false` 또는 `""`)을 반환하고, 풍부한 값은 값 자체를 반환하며, 어떤 기능에도 해당하지 않는 이름을 사용하면 렌더링이 실패합니다:

```html
{{if feature "new_api"}}
	<a href="/api/docs">Try the new API</a>
{{end}}

{{if eq (feature "purchase-button") "tart-orange"}}
	<button class="bg-orange-500">Buy now</button>
{{end}}
```

<!-- For a feature scoped to another model, like a team, or in a mail view that has no logged-in user, pass the scope as the second argument: -->
팀과 같은 다른 모델을 스코프로 하는 기능이나 로그인한 사용자가 없는 메일 뷰에서는 스코프를 두 번째 인수로 전달하세요:

```html
{{if feature "billing_v2" .Team}}
	<a href="/billing">Manage billing</a>
{{end}}
```

<!--
> [!WARNING]
> Hiding a link or button doesn't protect the route behind it. Always check the feature in the route's handler too, or guard the route with [`RequireFeature`](#middleware).
-->
> [!WARNING]
> 링크나 버튼을 숨겨도 그 뒤에 있는 라우트는 보호되지 않습니다. 항상 라우트의 핸들러에서도 기능을 확인하거나, [`RequireFeature`](#middleware)로 라우트를 보호하세요.

<a name="eager-loading"></a>
<!-- ### Eager loading -->
### Eager loading

<!-- When you render a list of scopes, such as a table of teams, and check a feature for each one, Laravel would query the store once per team. To read every team's value in one query, call `feature.Load` with the teams before the loop: -->
팀 테이블처럼 스코프 목록을 렌더링하며 각각의 기능을 확인하면 Laravel은 팀마다 저장소를 한 번 쿼리합니다. 모든 팀의 값을 한 번의 쿼리로 읽으려면 반복문 전에 팀을 전달하여 `feature.Load`를 호출하세요.

```go
if err := feature.Load(r, features.BillingV2, teams...); err != nil {
	return web.Fail(err)
}

for _, team := range teams {
	billing, err := feature.For(team).Active(r, features.BillingV2)
	if err != nil {
		return web.Fail(err)
	}

	// ...
}
```

<a name="before-hooks"></a>
<!-- ## Before hooks -->
## Before hooks

<!-- Sometimes you need to override a feature for a while without losing its stored values. For example, you may find a bug in a new checkout halfway through its rollout, and want to hide the checkout from everyone except staff while you fix it. A before hook runs on every check, before Laravel reads the stored value, so it can decide the check without changing what's stored. Add one to the feature with `Before`. In this example, only staff see the new checkout while `CHECKOUT_PAUSED` is `true` in your `.env` file: -->
저장된 값을 잃지 않고 기능을 잠시 재정의해야 할 때가 있습니다. 예를 들어 새 결제 화면의 출시 도중 버그를 발견하면 수정하는 동안 직원을 제외한 모두에게 이 화면을 숨기고 싶을 수 있습니다. before 훅은 Laravel이 저장된 값을 읽기 전, 매 확인마다 실행됩니다. 따라서 저장 내용을 바꾸지 않고 확인 결과를 결정할 수 있습니다. `Before`로 기능에 훅을 추가하세요. 이 예제에서는 `.env` 파일의 `CHECKOUT_PAUSED`가 `true`인 동안 직원만 새 결제 화면을 볼 수 있습니다.

```go
// features/features.go
var NewCheckout = feature.Define(
	"new_checkout",
	func(ctx context.Context, user *models.User) (bool, error) {
		return lottery.Odds(1, 10).Draw(ctx), nil
	},
).Before(func(ctx context.Context, user *models.User) (bool, bool) {
	if os.Getenv("CHECKOUT_PAUSED") != "true" {
		return false, false
	}

	return user.IsStaff, true
})
```

<!-- The hook returns a value and whether that value decides the check. When it reports `true`, the check returns the hook's value and the store keeps the value it had. When it reports `false`, the stored value decides, so once you unset `CHECKOUT_PAUSED`, every user gets their stored value back. Laravel reads `.env` into the process's environment when the application starts, so `os.Getenv` sees its variables. -->
훅은 값과 해당 값으로 확인 결과를 결정할지 여부를 반환합니다. `true`이면 확인은 훅의 값을 반환하고 저장소는 기존 값을 유지합니다. `false`이면 저장된 값으로 결정합니다. 따라서 `CHECKOUT_PAUSED` 설정을 해제하면 각 사용자는 다시 저장된 값을 받습니다. Laravel은 애플리케이션 시작 시 `.env`를 프로세스 환경에 읽어 들이므로 `os.Getenv`에서 해당 변수들을 읽을 수 있습니다.

<a name="updating-values"></a>
<!-- ## Updating values -->
## Updating values

<!-- You may update a scope's stored value yourself (for example, to give a customer early access to the new API) from a handler, a command, or a job: -->
핸들러, 명령어 또는 작업에서 스코프에 저장된 값을 직접 업데이트할 수 있습니다(예: 고객에게 새 API에 대한 조기 액세스 권한을 부여하는 경우):

```go
flags := feature.For(user)

err := flags.Activate(r, features.NewAPI)
err = flags.ActivateWith(r, features.PurchaseButton, features.TartOrange)
err = flags.Deactivate(r, features.NewAPI)
err = flags.Forget(r, features.PurchaseButton)
```

<!-- Use `Activate` for features that return `bool`, and `ActivateWith` for features with a rich value. `Forget` deletes the stored value, so the next check runs the function again. For application-wide features, call the `feature` package's functions of the same names, like `feature.Deactivate(r, features.MaintenanceBanner)`. -->
`bool`를 반환하는 기능에는 `Activate`를 사용하고, 풍부한 값을 갖는 기능에는 `ActivateWith`를 사용하세요. `Forget`는 저장된 값을 삭제하므로 다음 확인 시 함수가 다시 실행됩니다. 애플리케이션 전체 기능의 경우 `feature.Deactivate(r, features.MaintenanceBanner)`처럼 `feature` 패키지에서 이름이 같은 함수를 호출하세요.

<a name="every-scope-at-once"></a>
<!-- ### Every scope at once -->
### Every scope at once

<!-- Once a feature is ready for everyone, or an experiment has a winner, call `feature.ForEveryone` to update every stored value of the feature at once: -->
기능을 모든 사용자에게 공개할 준비가 되었거나 실험에서 승자가 정해지면 `feature.ForEveryone`을 호출하여 기능의 모든 저장된 값을 한 번에 갱신하세요.

```go
err := feature.ForEveryone().Activate(r, features.NewAPI)

err = feature.ForEveryone().ActivateWith(r, features.PurchaseButton, features.SeafoamGreen)
```

<!-- `Activate`, `ActivateWith`, and `Deactivate` change only values that are already stored. A user who hasn't been checked yet still gets the function's result on their first check, so update the function too when you finish a rollout. `Forget` deletes every stored value of the feature, so every scope runs the function again on its next check. -->
`Activate`, `ActivateWith`, `Deactivate`는 이미 저장된 값만 변경합니다. 아직 확인하지 않은 사용자는 첫 확인에서 여전히 함수의 결과를 받으므로 출시를 마치면 함수도 갱신하세요. `Forget`은 기능의 모든 저장된 값을 삭제하므로 모든 스코프는 다음 확인에서 함수를 다시 실행합니다.

<a name="purging-features"></a>
<!-- ### Purging features -->
### Purging features

<!-- The `feature:purge` command deletes the stored values of the features you name. Purging a feature that your code still defines makes every scope run its function again on the next check, and purging a feature you removed cleans up the values it left behind: -->
`feature:purge` 명령어는 지정한 기능의 저장된 값을 삭제합니다. 코드에 여전히 정의된 기능을 퍼지하면 모든 스코프가 다음 확인에서 함수를 다시 실행합니다. 제거한 기능을 퍼지하면 남아 있던 값을 정리합니다.

```shell
laravel feature:purge new_api purchase-button
```

<!-- Running `feature:purge` with no names purges every stored feature, so every feature is decided again. To keep some features, pass `--except` once for each feature you keep. You may also pass `--except-defined` (for example, during a deploy) to purge only the features that are no longer in `Options.Features`: -->
이름 없이 `feature:purge`를 실행하면 저장된 모든 기능이 삭제되므로 모든 기능이 다시 결정됩니다. 일부 기능을 유지하려면 유지할 기능마다 `--except`를 한 번씩 전달하세요. 또한 `--except-defined`를 전달하여(예: 배포 중에) 더 이상 `Options.Features`에 없는 기능만 삭제할 수도 있습니다:

```shell
laravel feature:purge --except-defined
```

<a name="features-by-name"></a>
<!-- ## Features by name -->
## Features by name

<!-- An admin dashboard or API receives feature names as text rather than as your Go variables. Call `feature.Find` to look up a feature by its stored name. It returns the feature as a `feature.Definition`, and reports `false` when your application doesn't define a feature with that name. `ValueOf` and `Set` take a `Definition` and work with untyped values, such as JSON from a request. -->
관리 대시보드나 API는 Go 변수 대신 텍스트로 기능 이름을 받습니다. `feature.Find`를 호출하면 저장 이름으로 기능을 찾습니다. 기능을 `feature.Definition`으로 반환하며, 애플리케이션에 해당 이름의 기능이 없으면 `false`를 반환합니다. `ValueOf`와 `Set`은 `Definition`을 받아 요청의 JSON 같은 타입이 지정되지 않은 값을 다룹니다.

<!-- For example, this handler sets a feature for a user at `PUT /admin/users/{user}/features`. Protect the route so that only admins reach it, as the [authorization](authorization.md) guide describes: -->
예를 들어 다음 핸들러는 `PUT /admin/users/{user}/features`에서 사용자의 기능을 설정합니다. [authorization](authorization.md) 가이드의 설명에 따라 관리자만 접근할 수 있도록 라우트를 보호하세요.

```go
package admin

import (
	"net/http"

	"go.laravel.com/feature"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func UpdateFeature(r *web.Request) *web.Response {
	type featureInput struct {
		Name  string `json:"name"`
		Value any    `json:"value"`
	}
	input, err := r.Bind[featureInput]()
	if err != nil {
		return web.Fail(err)
	}

	flag, ok := feature.Find(r, input.Name)
	if !ok {
		return web.Abort(http.StatusNotFound)
	}

	user, err := model.FromRoute[models.User](r, "user")
	if err != nil {
		return web.Fail(err)
	}

	if err := feature.For(&user).Set(r, flag, input.Value); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
```

<!-- The value must be what the feature's type encodes to (like `"seafoam-green"` for `features.SeafoamGreen`), and `false` or `null` deactivates the feature. When the value doesn't fit the feature's type, Laravel responds with a `422` that names the feature and stores nothing. To list every feature your application defines, call `feature.Defined(r)`. -->
값은 기능의 타입이 인코딩되는 형태여야 하며(예: `features.SeafoamGreen`의 경우 `"seafoam-green"`), `false` 또는 `null`는 기능을 비활성화합니다. 값이 기능의 타입에 맞지 않으면 Laravel은 기능 이름이 명시된 `422`로 응답하며 아무것도 저장하지 않습니다. 애플리케이션에 정의된 모든 기능을 나열하려면 `feature.Defined(r)`를 호출하세요.

<a name="feature-stores-of-your-own"></a>
<!-- ## Feature stores of your own -->
## Feature stores of your own

<!-- To keep feature values in another backend, such as Redis or an external feature flag service, implement the `feature.Store` interface. Each value is a feature's JSON for one scope, keyed by the feature's name and the scope's key, so your store keeps the bytes and returns them unchanged: -->
Redis나 외부 기능 플래그 서비스 등 다른 백엔드에 기능 값을 보관하려면 `feature.Store` 인터페이스를 구현하세요. 각 값은 한 스코프에 대한 기능의 JSON이며 기능 이름과 스코프 키로 식별됩니다. 따라서 저장소는 바이트를 보관하고 변경 없이 반환합니다.

```go
type Store interface {
	Get(ctx context.Context, features, scopes []string) (map[feature.Pair][]byte, error)
	Add(ctx context.Context, feature, scope string, value []byte) ([]byte, error)
	Set(ctx context.Context, feature, scope string, value []byte) error
	UpdateAll(ctx context.Context, feature string, value []byte) error
	Forget(ctx context.Context, feature, scope string) error
	Purge(ctx context.Context, features ...string) error
	Names(ctx context.Context) ([]string, error)
}
```

<!-- Each method's doc comment says what the method must do. `Add` must check and store in one atomic step, such as an insert that ignores a conflict on a unique key, so that concurrent first-time checks agree on one value. -->
각 메서드의 문서 주석은 메서드가 수행해야 할 작업을 설명합니다. `Add`는 유니크 키 충돌을 무시하는 삽입처럼 확인과 저장을 하나의 원자적 단계로 처리해야 합니다. 그래야 최초 확인이 동시에 실행되어도 하나의 값으로 결정됩니다.

<!-- Register the store by name in the `Register` option of `bootstrap/app.go`. In this example, `stores` is a package of your own that holds the Redis store: -->
`bootstrap/app.go`의 `Register` 옵션에서 이름으로 저장소를 등록하세요. 이 예제에서 `stores`는 Redis 저장소를 담은 자체 패키지입니다.

```go
return laravel.Options{
	// ...

	Features: features.All,
	Register: func(app *laravel.Registrar) error {
		app.FeatureStore("redis", stores.NewRedisFeatureStore(
			app.Env().String("REDIS_ADDR", "127.0.0.1:6379"),
		))

		return nil
	},
}
```

<!-- Then select the store in `.env` with `FEATURE_STORE=redis`. Because `FEATURE_STORE` chooses the store, your tests stay on the `memory` store they select for you. A package registers a store the same way with `app.FeatureStore` inside its `Register` method. To learn more, check out the packages guide's section on [what a package can add](packages.md#what-a-package-can-add). -->
그런 다음 `.env`에서 `FEATURE_STORE=redis`로 저장소를 선택하세요. `FEATURE_STORE`가 저장소를 선택하므로 테스트에서는 자동으로 선택되는 `memory` 저장소를 계속 사용합니다. 패키지는 `Register` 메서드 안에서 `app.FeatureStore`로 같은 방식으로 저장소를 등록합니다. 자세한 내용은 패키지 가이드의 [what a package can add](packages.md#what-a-package-can-add) 섹션을 참고하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` store, and each test builds its own application, so every test starts with an empty store and needs no features table. -->
테스트는 `memory` 저장소를 사용하며 각 테스트가 자체 애플리케이션을 구성합니다. 따라서 모든 테스트는 빈 저장소로 시작하며 features 테이블이 필요하지 않습니다.

<!-- To pin a feature's value for every scope for the rest of the test, call `feature.Fake` with the client's context: -->
테스트의 나머지 구간에서 모든 스코프의 기능 값을 고정하려면 클라이언트의 컨텍스트로 `feature.Fake`를 호출하세요.

```go
package feature_test

import (
	"testing"

	"go.laravel.com/feature"

	"app/features"
	"app/tests"
)

func TestTheNewAPIListsServers(t *testing.T) {
	client := tests.New(t)
	feature.Fake(client.Context(), features.NewAPI, true)
	feature.Fake(client.Context(), features.PurchaseButton, features.TartOrange)

	client.Get("/api/servers").AssertOK()
}
```

<!-- To change a value partway through a test, call `feature.Fake` again. To return a different value for each scope, call `feature.FakeUsing` with a function that takes the feature's scope (like a `*models.User`) and returns the scope's value: -->
테스트 도중 값을 변경하려면 `feature.Fake`를 다시 호출하세요. 스코프마다 다른 값을 반환하려면 기능의 스코프(예: `*models.User`)를 받아 해당 스코프의 값을 반환하는 함수와 함께 `feature.FakeUsing`를 호출하세요:

```go
feature.FakeUsing(client.Context(), features.NewAPI, func(user *models.User) bool {
	return user.ID == 1
})
```

<!-- For features that draw a [lottery](lottery.md#testing), you may also build the client with `laraveltest.Lottery(lottery.AlwaysWin)` or `laraveltest.Lottery(lottery.AlwaysLose)`. In HTTP tests where a specific feature matters, prefer `feature.Fake` over `lottery.Fix`, because the session middleware may use up fixed draws before your handler runs. -->
[lottery](lottery.md#testing)를 추첨하는 기능에서는 `laraveltest.Lottery(lottery.AlwaysWin)` 또는 `laraveltest.Lottery(lottery.AlwaysLose)`로 클라이언트를 구성할 수도 있습니다. 특정 기능이 중요한 HTTP 테스트에서는 `lottery.Fix`보다 `feature.Fake`를 우선 사용하세요. 핸들러 실행 전에 세션 미들웨어가 고정된 추첨을 소진할 수 있기 때문입니다.
