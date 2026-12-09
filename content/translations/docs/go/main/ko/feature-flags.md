<!-- # Feature flags -->
# Feature flags

<!--
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [The features table](#the-features-table)
- [Defining features](#defining-features)
    - [Listing your features](#listing-your-features)
    - [Names](#names)
    - [Features with dependencies](#features-with-dependencies)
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
-->
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [The features table](#the-features-table)
- [Defining features](#defining-features)
    - [Listing your features](#listing-your-features)
    - [Names](#names)
    - [Features with dependencies](#features-with-dependencies)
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

<!-- Feature flags let you ship code before everyone sees it. You may turn a new API on for your staff first, then for one customer in a hundred, then for everyone, without a deploy at each step. You may also show each user one of three colors for your "Buy now" button and keep the one that sells best. -->
기능 플래그를 사용하면 모든 사람에게 공개하기 전에 코드를 배포할 수 있습니다. 각 단계마다 배포할 필요 없이 새 API를 먼저 직원에게 활성화한 다음, 고객 100명 중 1명에게, 그리고 모든 사람에게 활성화할 수 있습니다. 또한 각 사용자에게 "지금 구매" 버튼을 세 가지 색상 중 하나로 표시하고 판매 실적이 가장 좋은 색상을 유지할 수도 있습니다.

<!-- In Laravel, a feature is a function that decides the feature's first value for a user, a team, or the whole application. Laravel stores that value, so the user gets the same answer on every later request until you change it. The `feature` package defines features, and checks them with the context you pass it, such as the request in a handler. -->
Laravel에서 기능은 사용자, 팀 또는 애플리케이션 전체에 대한 해당 기능의 초기 값을 결정하는 함수입니다. Laravel은 그 값을 저장하므로, 값을 변경할 때까지 사용자는 이후의 모든 요청에서 동일한 결과를 받습니다. `feature` 패키지는 기능을 정의하고, 핸들러의 요청과 같이 전달받은 컨텍스트를 사용하여 기능을 확인합니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel stores feature values in your database, so every server agrees on each user's value and stored values survive deploys. These environment variables choose where Laravel stores feature values: -->
기본적으로 Laravel은 기능 값을 데이터베이스에 저장하므로 모든 서버에서 각 사용자의 값이 일치하며 저장된 값은 배포 후에도 유지됩니다. 다음 환경 변수로 Laravel이 기능 값을 저장할 위치를 선택합니다:

<!--
| Variable | Default | Meaning |
| --- | --- | --- |
| `FEATURE_STORE` | `database` when `DATABASE_URL` is set, and `memory` otherwise | `database` or `memory` |
| `DB_FEATURE_CONNECTION` | the default database | The `database` store's connection, one of [`cfg.Database.Connections`](database.md#using-more-than-one-database) |
| `DB_FEATURE_TABLE` | `features` | The `database` store's table |
-->
| 변수 | 기본값 | 의미 |
| --- | --- | --- |
| `FEATURE_STORE` | `DATABASE_URL`가 설정되어 있으면 `database`, 그렇지 않으면 `memory` | `database` 또는 `memory` |
| `DB_FEATURE_CONNECTION` | 기본 데이터베이스 | `database` 저장소의 연결로, [`cfg.Database.Connections`](database.md#using-more-than-one-database) 중 하나 |
| `DB_FEATURE_TABLE` | `features` | `database` 저장소의 테이블 |

<!-- The `memory` store keeps values in each process's memory and loses them when the process stops. It's fine for local development, and tests use it too, so your tests need no features table. -->
`memory` 저장소는 각 프로세스의 메모리에 값을 보관하며, 프로세스가 종료되면 값이 사라집니다. 로컬 개발에 적합하며 테스트에서도 사용하므로, 테스트에는 features 테이블이 필요하지 않습니다.

<a name="the-features-table"></a>
<!-- ### The features table -->
### The features table

<!-- The `database` store keeps values in a `features` table. A new application already has the [migration](migrations.md) that creates it, so run your migrations before you check your first feature: -->
`database` 저장소는 `features` 테이블에 값을 보관합니다. 새 애플리케이션에는 이 테이블을 생성하는 [migration](migrations.md)이 이미 있으므로, 첫 번째 기능을 확인하기 전에 마이그레이션을 실행하세요:

```shell
go run . migrate
```

<!-- The migration is `database/migrations/0001_01_01_000001_create_features_table.go`. When your application doesn't have it, such as one that started before feature flags existed, add it yourself and list it in [`migrations.All`](migrations.md#registering-migrations): -->
마이그레이션은 `database/migrations/0001_01_01_000001_create_features_table.go`입니다. 기능 플래그가 도입되기 전에 시작한 애플리케이션처럼 이 마이그레이션이 없는 경우, 직접 추가하고 [`migrations.All`](migrations.md#registering-migrations)에 등록하세요:

```go
// database/migrations/0001_01_01_000001_create_features_table.go
package migrations

import (
	"context"

	"github.com/laravel/go-framework/schema"
)

func createFeaturesTable(ctx context.Context) error {
	return schema.Create(ctx, "features", func(table *schema.Blueprint) {
		table.ID()
		table.String("name")
		table.String("scope")
		table.Text("value")
		table.Timestamps()
		table.Unique("name", "scope")
	})
}
```

<!-- Keep the unique index on `name` and `scope`. When two requests check a feature for the same user at once, the index makes them agree on one value. -->
`name` 및 `scope`에 대한 고유 인덱스를 유지하세요. 두 요청이 같은 사용자의 기능을 동시에 확인할 때, 이 인덱스는 두 요청이 하나의 동일한 값을 사용하도록 합니다.

<a name="defining-features"></a>
<!-- ## Defining features -->
## Defining features

<!-- To define a feature, call `feature.Define` with the feature's name and its function. You may keep your features together in a `features` package. The function takes a context and the scope it decides for, usually your `*models.User`, and returns whether the feature is active. For example, say your `User` model has an `IsStaff` field. This feature rolls a new API out to staff, then to one customer in a hundred: -->
기능을 정의하려면 기능의 이름과 함수를 전달하여 `feature.Define`을 호출하세요. 기능들을 `features` 패키지에 함께 모아 둘 수 있습니다. 함수는 컨텍스트와 활성 여부를 결정할 대상 범위(일반적으로 `*models.User`)를 받아 기능의 활성 여부를 반환합니다. 예를 들어, `User` 모델에 `IsStaff` 필드가 있다고 가정해 보겠습니다. 이 기능은 직원에게 새 API를 제공한 다음, 고객 100명 중 1명에게 제공합니다:

```go
// features/features.go
package features

import (
	"context"

	"github.com/laravel/go-framework/feature"
	"github.com/laravel/go-framework/lottery"

	"app/models"
)

var NewAPI = feature.Define("new_api", func(ctx context.Context, user *models.User) (bool, error) {
	return user.IsStaff || lottery.Odds(1, 100).Draw(ctx), nil
})
```

<!-- The function runs once for each user, on the first check of the feature for that user, and Laravel stores what it returns. Later checks read the stored value without running the function, so each user gets one random draw and keeps its result. -->
함수는 각 사용자에 대해 해당 기능을 처음 확인할 때 한 번 실행되며, Laravel은 반환된 값을 저장합니다. 이후 확인에서는 함수를 실행하지 않고 저장된 값을 읽으므로, 각 사용자는 무작위 추첨을 한 번만 거치고 그 결과를 유지합니다.

<!-- When the function returns an error, the check fails with it, nothing is stored, and the next check runs the function again. -->
함수가 오류를 반환하면 해당 오류로 확인이 실패하고, 아무것도 저장되지 않으며, 다음 확인에서 함수가 다시 실행됩니다.

<a name="listing-your-features"></a>
<!-- ### Listing your features -->
### Listing your features

<!-- List every feature in `Options.Features`. Laravel uses the list to check that no two features share a name, to [share](#sharing-features-with-pages) every feature with your pages, and to keep the listed features' values when you [purge](#purging-features) the features you removed. You may keep the list next to the features: -->
모든 기능을 `Options.Features`에 등록하세요. Laravel은 이 목록을 사용하여 이름이 같은 기능이 없는지 확인하고, 모든 기능을 페이지와 함께 [share](#sharing-features-with-pages)하며, 제거한 기능을 [purge](#purging-features)할 때 목록에 있는 기능의 값을 유지합니다. 목록을 기능 옆에 둘 수 있습니다:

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

<!-- Checking a feature that isn't in the list panics, and the panic's message tells you to add the feature. A [package](packages.md#feature-flags) adds its own features with `app.Features` when it registers, so you don't list a package's features yourself. -->
목록에 없는 기능을 확인하면 패닉이 발생하며, 패닉 메시지는 해당 기능을 추가하라고 안내합니다. [package](packages.md#feature-flags)은 등록 시 `app.Features`으로 자체 기능을 추가하므로, 패키지의 기능을 직접 나열할 필요는 없습니다.

<a name="names"></a>
<!-- ### Names -->
### Names

<!-- Laravel stores each value under the feature's name. Renaming a feature would lose every stored value, so keep the feature's name once the feature ships, even when you rename its Go variable. A name may be any text, such as `purchase-button`. Your pages and admin screens show the name, so you may choose one that reads well there. -->
Laravel은 각 값을 기능의 이름 아래에 저장합니다. 기능의 이름을 바꾸면 저장된 모든 값을 잃게 되므로, 기능을 출시한 후에는 Go 변수의 이름을 바꾸더라도 기능의 이름은 유지하세요. 이름은 `purchase-button`과 같은 어떤 텍스트든 사용할 수 있습니다. 페이지와 관리 화면에 이 이름이 표시되므로, 해당 화면에서 읽기 좋은 이름을 선택해도 됩니다.

<a name="features-with-dependencies"></a>
<!-- ### Features with dependencies -->
### Features with dependencies

<!-- A feature's function receives the context of the check, which carries the application, so it may reach your application's [services](configuration.md#your-own-settings) with `services.From(ctx)`. For example, say your services hold a client for your billing provider. This feature gives the new invoices to users on the business plan: -->
기능의 함수는 확인 시 사용된 컨텍스트를 전달받습니다. 이 컨텍스트에는 애플리케이션이 포함되어 있으므로, `services.From(ctx)`을 통해 애플리케이션의 [services](configuration.md#your-own-settings)에 접근할 수 있습니다. 예를 들어 서비스에 결제 제공업체용 클라이언트가 있다고 가정해 보겠습니다. 이 기능은 비즈니스 요금제를 사용하는 사용자에게 새 청구서를 제공합니다:

```go
// features/features.go
package features

import (
	"context"

	"github.com/laravel/go-framework/feature"

	"app/models"
	"app/services"
)

var NewInvoices = feature.Define("new_invoices", func(ctx context.Context, user *models.User) (bool, error) {
	plan, err := services.From(ctx).Billing.Plan(ctx, user.ID)
	if err != nil {
		return false, err
	}

	return plan == "business", nil
})
```

<a name="rich-values"></a>
<!-- ## Rich values -->
## Rich values

<!-- Not every feature is on or off. Say you're testing three colors for your "Buy now" button. Each user should see one color, and keep seeing it. Return the color from the function, in any type that `encoding/json` can encode. The type's zero value, such as `""` or a nil pointer, means the feature is inactive: -->
모든 기능이 켜짐 또는 꺼짐으로만 구분되는 것은 아닙니다. "지금 구매" 버튼에 사용할 세 가지 색상을 테스트한다고 가정해 보겠습니다. 각 사용자에게는 하나의 색상이 표시되어야 하며, 계속 같은 색상이 표시되어야 합니다. 함수에서 `encoding/json`이 인코딩할 수 있는 어떤 타입으로든 색상을 반환하세요. `""`이나 nil 포인터와 같은 해당 타입의 제로 값은 기능이 비활성 상태임을 의미합니다:

```go
// features/features.go
type ButtonColor string

const (
	BlueSapphire ButtonColor = "blue-sapphire"
	SeafoamGreen ButtonColor = "seafoam-green"
	TartOrange   ButtonColor = "tart-orange"
)

var PurchaseButton = feature.Define("purchase-button", func(ctx context.Context, user *models.User) (ButtonColor, error) {
	colors := []ButtonColor{BlueSapphire, SeafoamGreen, TartOrange}

	return colors[user.ID%3], nil
})
```

<a name="checking-features"></a>
<!-- ## Checking features -->
## Checking features

<!-- Every check names a feature and a scope, which is the user, team, or other value that the feature decides for. To check a feature, pass the scope to `feature.For`, then call `Active` or `Value` with the request or another context. -->
모든 확인에서는 기능과 스코프를 지정합니다. 스코프는 기능이 결정을 내리는 대상인 사용자, 팀 또는 다른 값입니다. 기능을 확인하려면 스코프를 `feature.For`에 전달한 다음, 요청이나 다른 컨텍스트로 `Active` 또는 `Value`를 호출하세요.

<a name="users"></a>
<!-- ### Users -->
### Users

<!-- To check a feature for a user, give your `User` model a `FeatureScope` method. It returns the key that Laravel stores the user's values under, which `feature.KeyOf` builds: -->
사용자의 기능을 확인하려면 `User` 모델에 `FeatureScope` 메서드를 추가하세요. 이 메서드는 Laravel이 사용자의 값을 저장할 때 사용하는 키를 반환하며, 이 키는 `feature.KeyOf`이 생성합니다:

```go
// models/user.go
func (u *User) FeatureScope() string {
	return feature.KeyOf("User", u.ID)
}
```

<!-- Then check the feature in a handler, for the logged-in user that `r.User` returns: -->
그런 다음 핸들러에서 `r.User`이 반환하는 로그인한 사용자의 기능을 확인하세요:

```go
package servers

import (
	"github.com/laravel/go-framework/feature"
	"github.com/laravel/go-framework/web"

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

<!-- `Value` returns the value the function returned, which is a `bool` or a [rich value](#rich-values): -->
`Value`은 함수가 반환한 값을 반환하며, 이 값은 `bool` 또는 [rich value](#rich-values)입니다:

```go
color, err := feature.For(user).Value(r, features.PurchaseButton)
if err != nil {
	return web.Fail(err)
}

if color == "" {
	// Don't show the button...
}
```

<!-- Laravel keeps each value in memory for the rest of the request, so checking a feature twice for one user reads the store once and gives the same answer both times. A [command](console.md) or a [queued job](queues.md) checks features with the `ctx` it receives, as a handler checks them with `r`. Each run of a command and each attempt of a job reads the store again. -->
Laravel은 요청이 끝날 때까지 각 값을 메모리에 유지하므로, 한 사용자에 대해 기능을 두 번 확인해도 저장소는 한 번만 읽고 두 번 모두 같은 결과를 반환합니다. 핸들러가 `r`로 기능을 확인하듯이, [command](console.md) 또는 [queued job](queues.md)은 전달받은 `ctx`로 기능을 확인합니다. 명령을 실행할 때마다, 작업을 시도할 때마다 저장소를 다시 읽습니다.

<a name="teams-and-other-scopes"></a>
<!-- ### Teams and other scopes -->
### Teams and other scopes

<!-- Sometimes a feature should reach a whole team at once, such as a new billing page that every member of a team should see together. Give your `Team` model a `FeatureScope` method too: -->
팀의 모든 구성원이 함께 볼 수 있어야 하는 새 결제 페이지처럼, 기능을 팀 전체에 한꺼번에 제공해야 할 때가 있습니다. `Team` 모델에도 `FeatureScope` 메서드를 추가하세요:

```go
// models/team.go
func (t *Team) FeatureScope() string {
	return feature.KeyOf("Team", t.ID)
}
```

<!-- Pass `feature.KeyOf` a short kind that never changes, such as `"Team"`. Changing the kind loses every stored value for your teams. -->
`feature.KeyOf`에 `"Team"`처럼 절대 바뀌지 않는 짧은 종류 식별자를 전달하세요. 종류 식별자를 변경하면 팀에 대해 저장된 모든 값이 사라집니다.

<!-- A team feature's function takes a `*models.Team`. This one gives the new billing page to every team with 50 seats or more, and to one smaller team in a hundred: -->
팀 기능의 함수는 `*models.Team`를 받습니다. 다음 함수는 좌석 수가 50개 이상인 모든 팀과, 그보다 작은 팀 100개 중 하나에 새 결제 페이지를 제공합니다:

```go
var BillingV2 = feature.Define("billing_v2", func(ctx context.Context, team *models.Team) (bool, error) {
	return team.Seats >= 50 || lottery.Odds(1, 100).Draw(ctx), nil
})
```

<!-- Then pass a team to `feature.For` to check the feature for that team: -->
그런 다음 `feature.For`에 팀을 전달하여 해당 팀의 기능을 확인하세요:

```go
active, err := feature.For(team).Active(r, features.BillingV2)
if err != nil {
	return web.Fail(err)
}
if active {
	return web.Redirect("/billing/v2")
}
```

<!-- Each feature checks one scope type, so checking a team feature for a user doesn't compile. -->
각 기능은 하나의 범위 타입을 확인하므로, 사용자에 대해 팀 기능을 확인하는 코드는 컴파일되지 않습니다.

<a name="guests"></a>
<!-- ### Guests -->
### Guests

<!-- When nobody is logged in, `r.User` returns a nil user, so the handlers above also work on pages that guests may see. A feature is inactive for a nil user, and Laravel doesn't run the feature's function. To decide a feature for guests too, call `ForGuests` where you define the feature. The function then runs with a nil user for a guest, and every guest shares one stored value: -->
아무도 로그인하지 않은 경우 `r.User`는 nil 사용자를 반환하므로, 위의 핸들러는 게스트가 볼 수 있는 페이지에서도 작동합니다. nil 사용자에게는 기능이 비활성화되며, Laravel은 해당 기능의 함수를 실행하지 않습니다. 게스트에 대해서도 기능을 결정하려면 기능을 정의하는 곳에서 `ForGuests`을 호출하세요. 그러면 게스트의 경우 nil 사용자로 함수가 실행되며, 모든 게스트가 저장된 값 하나를 공유합니다:

```go
var HolidayBanner = feature.Define("holiday_banner", func(ctx context.Context, user *models.User) (bool, error) {
	return user == nil || !user.IsStaff, nil
}).ForGuests()
```

<a name="application-wide-features"></a>
<!-- ### Application-wide features -->
### Application-wide features

<!-- Sometimes a feature has one value for everyone, such as a banner that announces scheduled maintenance. Define the feature with a function that takes `feature.Global`, and Laravel decides one value for the whole application: -->
예정된 유지보수를 알리는 배너처럼, 기능이 모든 사람에게 동일한 값을 갖는 경우가 있습니다. `feature.Global`를 받는 함수로 기능을 정의하면 Laravel이 애플리케이션 전체에 대해 하나의 값을 결정합니다:

```go
var MaintenanceBanner = feature.Define("maintenance_banner", func(ctx context.Context, _ feature.Global) (bool, error) {
	return false, nil
})
```

<!-- Check and change application-wide features with the `feature` package's functions, which take no scope: -->
스코프를 받지 않는 `feature` 패키지의 함수로 애플리케이션 전체 기능을 확인하고 변경하세요:

```go
active, err := feature.Active(r, features.MaintenanceBanner)
```

<a name="middleware"></a>
<!-- ### Middleware -->
### Middleware

<!-- To keep users without a feature out of a route, add the `middleware.EnsureFeatureIsActive` middleware in your route file. It takes the feature and a function that finds the scope in the request, such as the logged-in user, and responds with `400 Bad Request` when the scope doesn't have the feature: -->
기능이 없는 사용자가 라우트에 접근하지 못하도록 하려면 라우트 파일에 `middleware.EnsureFeatureIsActive` 미들웨어를 추가하세요. 이 미들웨어는 기능과 요청에서 로그인한 사용자 등의 스코프를 찾는 함수를 받으며, 해당 스코프에 기능이 없으면 `400 Bad Request`로 응답합니다:

```go
package routes

import (
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/middleware"
	"github.com/laravel/go-framework/routing"
	"github.com/laravel/go-framework/web"

	"app/features"
	"app/handlers/servers"
	"app/models"
)

func API(route *routing.Router, cfg *config.Config) {
	route.Middleware(middleware.EnsureFeatureIsActive(features.NewAPI, loggedIn)).
		Get("/servers", servers.Index)
}

func loggedIn(r *web.Request) (*models.User, error) {
	return r.User[models.User](), nil
}
```

<!-- To require several features, add one `EnsureFeatureIsActive` for each. To respond some other way, pass a handler to `Otherwise`. It runs instead of the route's handler: -->
여러 기능을 요구하려면 각 기능에 대해 `EnsureFeatureIsActive`를 하나씩 추가하세요. 다른 방식으로 응답하려면 `Otherwise`에 핸들러를 전달하세요. 이 핸들러는 라우트의 핸들러 대신 실행됩니다:

```go
route.Middleware(middleware.EnsureFeatureIsActive(features.NewAPI, loggedIn).Otherwise(func(r *web.Request) *web.Response {
	return web.Redirect("/upgrade")
})).Get("/servers", servers.Index)
```

<!-- For an application-wide feature, pass `nil` in place of the function. For a team feature, pass a function that loads the request's team. That function's signature is `func(r *web.Request) (*models.Team, error)`. -->
애플리케이션 전체 기능의 경우 함수 대신 `nil`를 전달하세요. 팀 기능의 경우 요청의 팀을 불러오는 함수를 전달하세요. 해당 함수의 시그니처는 `func(r *web.Request) (*models.Team, error)`입니다.

<a name="sharing-features-with-pages"></a>
<!-- ### Sharing features with pages -->
### Sharing features with pages

<!-- Your pages often need feature values too, such as to show a link or pick a button's color. `All` returns the value of every feature of the scope's type, keyed by the feature's name. Inactive features are `false`, so the map encodes as JSON that your pages can read: -->
페이지에서도 링크를 표시하거나 버튼 색상을 선택하는 등의 용도로 기능 값이 필요한 경우가 많습니다. `All`는 스코프의 타입에 해당하는 모든 기능의 값을 기능 이름을 키로 하여 반환합니다. 비활성 기능의 값은 `false`이므로 이 맵은 페이지에서 읽을 수 있는 JSON으로 인코딩됩니다:

```json
{ "new_api": true, "purchase-button": "seafoam-green", "holiday_banner": false }
```

<!-- If your application uses [Inertia](inertia.md), add the map to the props that the `share` function in `bootstrap/app.go` returns, so every page receives it: -->
애플리케이션에서 [Inertia](inertia.md)를 사용한다면 모든 페이지가 이 맵을 받을 수 있도록 `bootstrap/app.go`의 `share` 함수가 반환하는 props에 맵을 추가하세요:

```go
func share(r *web.Request) (inertia.Props, error) {
	user := r.User[models.User]()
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

<!-- The map from `feature.For(user).All` leaves out application-wide features. If your pages need those too, add the map that `feature.All(r)` returns. For a [view](views.md), pass the feature values the view needs in its data, as you pass any other data. -->
`feature.For(user).All`의 맵에는 애플리케이션 전체 기능이 포함되지 않습니다. 페이지에 이러한 기능도 필요하다면 `feature.All(r)`가 반환하는 맵을 추가하세요. [view](views.md)의 경우 다른 데이터를 전달하는 것처럼 뷰에 필요한 기능 값을 뷰의 데이터에 담아 전달하세요.

<!--
> [!WARNING]
> Hiding a link doesn't protect the page behind it. Check the feature in that page's handler too, or give its route [`EnsureFeatureIsActive`](#middleware).
-->
> [!WARNING]
> 링크를 숨겨도 해당 링크가 가리키는 페이지가 보호되지는 않습니다. 해당 페이지의 핸들러에서도 기능을 확인하거나 해당 라우트에 [`EnsureFeatureIsActive`](#middleware)를 적용하세요.

<a name="eager-loading"></a>
<!-- ### Eager loading -->
### Eager loading

<!-- A page that lists many teams and checks a feature for each team would query the store once per team. To read every team's value in one query, call `feature.Load` with the teams before the loop: -->
여러 팀을 나열하고 각 팀의 기능을 확인하는 페이지는 팀마다 한 번씩 저장소를 조회합니다. 한 번의 쿼리로 모든 팀의 값을 읽으려면 루프 전에 팀들을 전달하여 `feature.Load`을 호출하세요:

```go
if err := feature.Load(r, features.BillingV2, teams...); err != nil {
	return web.Fail(err)
}

for _, team := range teams {
	billing, err := feature.For(team).Active(r, features.BillingV2)

	// ...
}
```

<a name="before-hooks"></a>
<!-- ## Before hooks -->
## Before hooks

<!-- Say you find a bug in the new checkout halfway through its rollout. You want to hide the checkout from everyone except staff while you fix it, then give each user their stored value back. A before hook runs on every check, before Laravel reads the stored value, so the hook can override a user's value without changing what's stored. Add one to the feature with `Before`. -->
새 결제 기능을 점진적으로 출시하던 중 버그를 발견했다고 가정해 보겠습니다. 버그를 수정하는 동안 직원 외에는 아무도 이 결제 기능을 볼 수 없게 하고, 수정 후에는 각 사용자에게 저장된 값을 다시 적용하려고 합니다. 사전 훅은 기능을 확인할 때마다 Laravel이 저장된 값을 읽기 전에 실행되므로, 저장된 내용을 변경하지 않고도 사용자의 값을 재정의할 수 있습니다. `Before`을 사용하여 기능에 사전 훅을 추가하세요.

<!-- While `CHECKOUT_PAUSED` is `true` in your `.env` file, only staff see the new checkout: -->
`.env` 파일에서 `CHECKOUT_PAUSED`이 `true`인 동안에는 직원만 새 결제 기능을 볼 수 있습니다:

```go
// features/features.go
var NewCheckout = feature.Define("new_checkout", func(ctx context.Context, user *models.User) (bool, error) {
	return lottery.Odds(1, 10).Draw(ctx), nil
}).Before(func(ctx context.Context, user *models.User) (bool, bool) {
	if os.Getenv("CHECKOUT_PAUSED") != "true" {
		return false, false
	}

	return user.IsStaff, true
})
```

<!-- The hook takes the feature's scope and returns a value and whether that value decides the check. When the hook reports `true`, the check returns the hook's value, and the store keeps the value it had. When the hook reports `false`, the stored value decides, so once you unset `CHECKOUT_PAUSED`, every user gets their stored value back. Laravel reads `.env` into the process's environment when the application starts, so `os.Getenv` sees its variables. -->
훅은 기능의 스코프를 받아 값과 해당 값이 확인 결과를 결정하는지 여부를 반환합니다. 훅이 `true`을 반환하면 확인 결과로 훅의 값이 반환되고, 저장소는 기존 값을 유지합니다. 훅이 `false`을 반환하면 저장된 값이 결과를 결정하므로, `CHECKOUT_PAUSED` 설정을 해제하면 모든 사용자에게 저장된 값이 다시 적용됩니다. Laravel은 애플리케이션이 시작될 때 `.env`을 읽어 프로세스 환경에 로드하므로, `os.Getenv`에서 해당 변수에 접근할 수 있습니다.

<a name="updating-values"></a>
<!-- ## Updating values -->
## Updating values

<!-- Sometimes you'll change a stored value yourself, such as to give a customer the new API early when they ask for it. These methods change a scope's stored value, in a handler, a command, or anywhere else your application runs: -->
고객의 요청에 따라 새 API를 미리 제공하는 경우처럼 저장된 값을 직접 변경해야 할 때도 있습니다. 다음 메서드는 핸들러, 명령 또는 애플리케이션이 실행되는 다른 모든 곳에서 스코프에 저장된 값을 변경합니다:

```go
flags := feature.For(user)

err := flags.Activate(r, features.NewAPI)
err = flags.ActivateWith(r, features.PurchaseButton, features.TartOrange)
err = flags.Deactivate(r, features.NewAPI)
err = flags.Forget(r, features.PurchaseButton)
```

<!-- `Activate` works for features that return `bool`, and `ActivateWith` for features with a rich value. `Forget` deletes the stored value, so the next check runs the function again. For application-wide features, call the `feature` package's functions of the same names, such as `feature.Deactivate(r, features.MaintenanceBanner)`. -->
`Activate`은 `bool`을 반환하는 기능에 사용하고, `ActivateWith`은 풍부한 값을 갖는 기능에 사용합니다. `Forget`은 저장된 값을 삭제하므로 다음 확인 시 함수가 다시 실행됩니다. 애플리케이션 전체에 적용되는 기능에는 `feature.Deactivate(r, features.MaintenanceBanner)`처럼 `feature` 패키지에서 이름이 같은 함수를 호출하세요.

<a name="every-scope-at-once"></a>
<!-- ### Every scope at once -->
### Every scope at once

<!-- Once you trust the new API, or you've picked the button color that sells best, you may update every user at once. `ForEveryone` changes every stored value of a feature: -->
새 API를 신뢰할 수 있게 되었거나 판매 실적이 가장 좋은 버튼 색상을 골랐다면, 모든 사용자를 한 번에 업데이트할 수 있습니다. `ForEveryone`은 기능에 저장된 모든 값을 변경합니다:

```go
err := feature.ForEveryone().Activate(r, features.NewAPI)

err = feature.ForEveryone().ActivateWith(r, features.PurchaseButton, features.SeafoamGreen)
```

<!-- `Activate`, `ActivateWith`, and `Deactivate` change only values that are already stored. A user who hasn't been checked yet still gets the function's value on their first check, so when a rollout is final, change the function too. `Forget` deletes every stored value of the feature, so every user gets the function's value on their next check. -->
`Activate`, `ActivateWith`, `Deactivate`은 이미 저장된 값만 변경합니다. 아직 확인한 적이 없는 사용자는 첫 확인 시 여전히 함수의 값을 받으므로, 출시가 확정되면 함수도 변경하세요. `Forget`은 기능에 저장된 모든 값을 삭제하므로, 모든 사용자가 다음 확인 시 함수의 값을 받습니다.

<a name="purging-features"></a>
<!-- ### Purging features -->
### Purging features

<!-- When you remove a feature from your code, its stored values stay behind. The `feature:purge` command deletes the stored values of the features you name, so you may run the command as part of a deploy: -->
코드에서 기능을 제거해도 저장된 값은 그대로 남습니다. `feature:purge` 명령은 지정한 기능의 저장된 값을 삭제하므로 배포 과정의 일부로 실행할 수 있습니다:

```shell
go run . feature:purge new_api purchase-button
```

<!-- Without names, `feature:purge` purges every stored feature. To keep some features, pass `--except` once for each feature you keep. The `--except-defined` option keeps every feature in `Options.Features`, so the command purges only the features you removed: -->
이름을 지정하지 않으면 `feature:purge`는 저장된 모든 기능을 삭제합니다. 일부 기능을 유지하려면 유지할 기능마다 `--except`을 한 번씩 전달하세요. `--except-defined` 옵션은 `Options.Features`에 있는 모든 기능을 유지하므로 명령은 제거한 기능만 삭제합니다:

```shell
go run . feature:purge --except-defined
```

<a name="features-by-name"></a>
<!-- ## Features by name -->
## Features by name

<!-- An admin page or API receives a feature's name as text, so your code can't refer to the feature's Go variable. `Find` returns the feature with that name as a `feature.Definition`, and reports `false` when your application doesn't list a feature by that name. `ValueOf` and `Set` take a `Definition` and work with untyped values, such as JSON from a request. -->
관리자 페이지나 API는 기능 이름을 텍스트로 받으므로 코드에서 해당 기능의 Go 변수를 참조할 수 없습니다. `Find`는 해당 이름의 기능을 `feature.Definition`로 반환하며, 애플리케이션에 해당 이름의 기능이 나열되어 있지 않으면 `false`를 반환합니다. `ValueOf`와 `Set`는 `Definition`를 받아 요청의 JSON처럼 타입이 지정되지 않은 값을 처리합니다.

<!-- For example, this handler sets a feature for the user in its route, `PUT /admin/users/{user}/features`. Put the route behind middleware that lets only admins through: -->
예를 들어, 이 핸들러는 라우트 `PUT /admin/users/{user}/features`에 지정된 사용자의 기능을 설정합니다. 관리자만 통과할 수 있는 미들웨어 뒤에 이 라우트를 배치하세요:

```go
package admin

import (
	"net/http"

	"github.com/laravel/go-framework/feature"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func UpdateFeature(r *web.Request) *web.Response {
	var input struct {
		Name  string `json:"name"`
		Value any    `json:"value"`
	}
	if err := r.Bind(&input); err != nil {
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

<!-- The value must be what the feature's type encodes to, such as `"seafoam-green"` for `features.SeafoamGreen`, and `false` or `null` deactivates the feature. When the value doesn't fit the feature's type, Laravel responds with a `422` that names the feature, and stores nothing. To list every feature your application defines, such as on a page that shows them all, call `feature.Defined(r)`. -->
값은 해당 기능의 타입이 인코딩되는 형태여야 합니다. 예를 들어 `features.SeafoamGreen`의 경우 `"seafoam-green"`이며, `false` 또는 `null`는 기능을 비활성화합니다. 값이 기능의 타입에 맞지 않으면 Laravel은 기능 이름이 명시된 `422`로 응답하고 아무것도 저장하지 않습니다. 모든 기능을 보여 주는 페이지 등에서 애플리케이션에 정의된 모든 기능을 나열하려면 `feature.Defined(r)`를 호출하세요.

<a name="feature-stores-of-your-own"></a>
<!-- ## Feature stores of your own -->
## Feature stores of your own

<!-- To keep feature values somewhere else, such as Redis, implement the `feature.Store` interface. Each value is a feature's JSON for one scope, so your store keeps the bytes and returns them unchanged: -->
Redis와 같은 다른 곳에 기능 값을 보관하려면 `feature.Store` 인터페이스를 구현하세요. 각 값은 하나의 스코프에 대한 기능의 JSON이므로 저장소는 바이트를 보관하고 변경 없이 반환합니다:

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

<!-- Each method's Go doc comment says what the method must do. `Add` must check and store in one atomic step, such as an insert that ignores a conflict on a unique key, so that two requests that check a feature at once agree on one value. -->
각 메서드의 Go 문서 주석에는 해당 메서드가 수행해야 할 작업이 설명되어 있습니다. `Add`는 고유 키 충돌을 무시하는 삽입처럼 확인과 저장을 하나의 원자적 단계로 수행해야 합니다. 그래야 기능을 동시에 확인하는 두 요청이 동일한 값을 사용하게 됩니다.

<!-- Give the store to your application in the `FeatureStore` option of `bootstrap/app.go`. In this example, `stores` is a package of your own that holds the Redis store: -->
`bootstrap/app.go`의 `FeatureStore` 옵션으로 애플리케이션에 저장소를 전달하세요. 이 예제에서 `stores`는 Redis 저장소를 포함하는 직접 만든 패키지입니다:

```go
return laravel.Options{
	// ...

	Features:     features.All,
	FeatureStore: stores.NewRedisFeatureStore("127.0.0.1:6379"),
}
```

<!-- When you set the `FeatureStore` option, Laravel ignores `FEATURE_STORE`. -->
`FeatureStore` 옵션을 설정하면 Laravel은 `FEATURE_STORE`을 무시합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` store, and each test builds its own application, so every test starts with no stored values and needs no features table. -->
테스트는 `memory` 저장소를 사용하고 각 테스트가 자체 애플리케이션을 구성하므로, 모든 테스트는 저장된 값 없이 시작하며 features 테이블이 필요하지 않습니다.

<!-- To control a feature's value in a test, pass `laraveltest.FakeFeature` when you build the client. `FakeFeature` pins the feature's value for every scope, for the whole test: -->
테스트에서 기능의 값을 제어하려면 클라이언트를 생성할 때 `laraveltest.FakeFeature`을 전달하세요. `FakeFeature`은 테스트가 진행되는 내내 모든 스코프에서 기능의 값을 고정합니다:

```go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/laraveltest"

	"app/features"
	"app/tests"
)

func TestTheNewAPIListsServers(t *testing.T) {
	client := tests.New(t,
		laraveltest.FakeFeature(features.NewAPI, true),
		laraveltest.FakeFeature(features.PurchaseButton, features.TartOrange),
	)

	client.Get("/api/servers").AssertOK()
}
```

<!-- To change a value partway through a test, call `feature.Fake` with the client's context, as in `feature.Fake(client.Context(), features.NewAPI, false)`. To give each user a different value, call `feature.FakeUsing` with a function that takes the feature's scope and returns the scope's value: -->
테스트 도중에 값을 변경하려면 `feature.Fake(client.Context(), features.NewAPI, false)`에서처럼 클라이언트의 컨텍스트로 `feature.Fake`을 호출하세요. 사용자마다 다른 값을 지정하려면 기능의 스코프를 받아 해당 스코프의 값을 반환하는 함수로 `feature.FakeUsing`을 호출하세요:

```go
feature.FakeUsing(client.Context(), features.NewAPI, func(user *models.User) bool {
	return user.ID == 1
})
```

<!-- A fake also decides features whose functions draw a [lottery](lottery.md), so your test never depends on a random draw. -->
페이크는 함수에서 [lottery](lottery.md)을 무작위로 추출하는 기능의 값도 결정하므로, 테스트가 무작위 추출에 의존하는 일이 없습니다.
