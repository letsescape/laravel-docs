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
フィーチャーフラグを使うと、すべてのユーザーに公開する前にコードをリリースできます。新しい API をまず社内スタッフ向けに有効にし、次に顧客の 100 人に 1 人、そして全員へと、各段階でデプロイすることなく公開範囲を広げられます。また、「今すぐ購入」ボタンを 3 色のうちいずれかの色で各ユーザーに表示し、最も売上につながる色を残すこともできます。

<!-- In Laravel, a feature is a function that decides the feature's first value for a user, a team, or the whole application. Laravel stores that value, so the user gets the same answer on every later request until you change it. The `feature` package defines features, and checks them with the context you pass it, such as the request in a handler. -->
Laravel では、フィーチャーは、ユーザー、チーム、またはアプリケーション全体に対するフィーチャーの初期値を決定する関数です。Laravel はその値を保存するため、値を変更するまで、そのユーザーの以降のリクエストには毎回同じ結果が返されます。`feature` パッケージはフィーチャーを定義し、ハンドラー内のリクエストなど、渡されたコンテキストを使ってフィーチャーをチェックします。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel stores feature values in your database, so every server agrees on each user's value and stored values survive deploys. These environment variables choose where Laravel stores feature values: -->
デフォルトでは、Laravel はフィーチャーの値をデータベースに保存するため、各ユーザーの値はすべてのサーバーで一致し、保存された値はデプロイ後も保持されます。次の環境変数で、Laravel がフィーチャーの値を保存する場所を選択します。

<!--
| Variable | Default | Meaning |
| --- | --- | --- |
| `FEATURE_STORE` | `database` when `DATABASE_URL` is set, and `memory` otherwise | `database` or `memory` |
| `DB_FEATURE_CONNECTION` | the default database | The `database` store's connection, one of [`cfg.Database.Connections`](database.md#using-more-than-one-database) |
| `DB_FEATURE_TABLE` | `features` | The `database` store's table |
-->
| 変数 | デフォルト | 意味 |
| --- | --- | --- |
| `FEATURE_STORE` | `DATABASE_URL` が設定されている場合は `database`、それ以外の場合は `memory` | `database` または `memory` |
| `DB_FEATURE_CONNECTION` | デフォルトのデータベース | `database` ストアの接続。[`cfg.Database.Connections`](database.md#using-more-than-one-database) のいずれか |
| `DB_FEATURE_TABLE` | `features` | `database` ストアのテーブル |

<!-- The `memory` store keeps values in each process's memory and loses them when the process stops. It's fine for local development, and tests use it too, so your tests need no features table. -->
`memory`ストアは各プロセスのメモリに値を保持し、プロセスが停止すると値は失われます。ローカル開発に適しており、テストでも使用されるため、テストにfeaturesテーブルは必要ありません。

<a name="the-features-table"></a>
<!-- ### The features table -->
### The features table

<!-- The `database` store keeps values in a `features` table. A new application already has the [migration](migrations.md) that creates it, so run your migrations before you check your first feature: -->
`database`ストアは`features`テーブルに値を保持します。新しいアプリケーションには、このテーブルを作成する[migration](migrations.md)がすでに含まれているため、最初の機能をチェックする前にマイグレーションを実行してください。

```shell
go run . migrate
```

<!-- The migration is `database/migrations/0001_01_01_000001_create_features_table.go`. When your application doesn't have it, such as one that started before feature flags existed, add it yourself and list it in [`migrations.All`](migrations.md#registering-migrations): -->
マイグレーションは`database/migrations/0001_01_01_000001_create_features_table.go`です。機能フラグが導入される前に作成されたアプリケーションなど、このマイグレーションがない場合は、自分で追加して[`migrations.All`](migrations.md#registering-migrations)に登録してください。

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
`name`と`scope`の一意インデックスは維持してください。2つのリクエストが同じユーザーの機能を同時にチェックした場合、このインデックスによって両方が同じ値を使用するようになります。

<a name="defining-features"></a>
<!-- ## Defining features -->
## Defining features

<!-- To define a feature, call `feature.Define` with the feature's name and its function. You may keep your features together in a `features` package. The function takes a context and the scope it decides for, usually your `*models.User`, and returns whether the feature is active. For example, say your `User` model has an `IsStaff` field. This feature rolls a new API out to staff, then to one customer in a hundred: -->
機能を定義するには、機能の名前と関数を指定して`feature.Define`を呼び出します。機能を`features`パッケージにまとめておくこともできます。関数はコンテキストと判定対象のスコープ（通常は`*models.User`）を受け取り、その機能が有効かどうかを返します。たとえば、`User`モデルに`IsStaff`フィールドがあるとします。この機能は、新しいAPIをスタッフに、次いで100人に1人の顧客に展開します。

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
この関数は、各ユーザーについて、そのユーザーの機能が最初にチェックされたときに1回実行され、Laravelが戻り値を保存します。その後のチェックでは、関数を実行せずに保存された値を読み取るため、各ユーザーに対してランダムな抽選が1回行われ、その結果が維持されます。

<!-- When the function returns an error, the check fails with it, nothing is stored, and the next check runs the function again. -->
関数がエラーを返すと、チェックはそのエラーで失敗し、何も保存されず、次のチェックで関数が再び実行されます。

<a name="listing-your-features"></a>
<!-- ### Listing your features -->
### Listing your features

<!-- List every feature in `Options.Features`. Laravel uses the list to check that no two features share a name, to [share](#sharing-features-with-pages) every feature with your pages, and to keep the listed features' values when you [purge](#purging-features) the features you removed. You may keep the list next to the features: -->
すべての機能を`Options.Features`に登録してください。Laravelはこのリストを使用して、同じ名前の機能がないことを確認し、すべての機能をページとともに[share](#sharing-features-with-pages)し、削除した機能を[purge](#purging-features)するときにリストに登録されている機能の値を保持します。リストは機能と同じ場所に置くこともできます。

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
リストにない機能を確認するとパニックが発生し、そのメッセージで機能を追加するように案内されます。[package](packages.md#feature-flags)は登録時に`app.Features`で独自の機能を追加するため、パッケージの機能を自分でリストに追加する必要はありません。

<a name="names"></a>
<!-- ### Names -->
### Names

<!-- Laravel stores each value under the feature's name. Renaming a feature would lose every stored value, so keep the feature's name once the feature ships, even when you rename its Go variable. A name may be any text, such as `purchase-button`. Your pages and admin screens show the name, so you may choose one that reads well there. -->
Laravelは各値を機能名の下に保存します。機能名を変更すると保存済みの値がすべて失われるため、機能をリリースしたら、Goの変数名を変更する場合でも機能名は維持してください。名前には、`purchase-button`などの任意のテキストを使用できます。名前はページや管理画面に表示されるため、そこで読みやすいものを選べます。

<a name="features-with-dependencies"></a>
<!-- ### Features with dependencies -->
### Features with dependencies

<!-- A feature's function receives the context of the check, which carries the application, so it may reach your application's [services](configuration.md#your-own-settings) with `services.From(ctx)`. For example, say your services hold a client for your billing provider. This feature gives the new invoices to users on the business plan: -->
機能の関数は確認時のコンテキストを受け取ります。このコンテキストにはアプリケーションが含まれるため、`services.From(ctx)`を使ってアプリケーションの[services](configuration.md#your-own-settings)にアクセスできます。たとえば、サービスが課金プロバイダーのクライアントを保持しているとします。この機能は、ビジネスプランのユーザーに新しい請求書を提供します。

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
すべての機能がオンかオフかで表されるわけではありません。「今すぐ購入」ボタンで3色をテストしているとします。各ユーザーには1つの色を表示し、その後も同じ色を表示する必要があります。`encoding/json`がエンコードできる任意の型で、関数から色を返してください。`""`やnilポインタなど、その型のゼロ値は、機能が無効であることを意味します。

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
確認のたびに機能とスコープを指定します。スコープとは、その機能が判定の対象とするユーザー、チーム、またはその他の値です。機能を確認するには、スコープを`feature.For`に渡してから、リクエストまたは別のコンテキストを指定して`Active`または`Value`を呼び出します。

<a name="users"></a>
<!-- ### Users -->
### Users

<!-- To check a feature for a user, give your `User` model a `FeatureScope` method. It returns the key that Laravel stores the user's values under, which `feature.KeyOf` builds: -->
ユーザーの機能を確認するには、`User`モデルに`FeatureScope`メソッドを追加します。このメソッドは、Laravelがユーザーの値を保存する際に使用するキーを返します。このキーは`feature.KeyOf`で構築します。

```go
// models/user.go
func (u *User) FeatureScope() string {
	return feature.KeyOf("User", u.ID)
}
```

<!-- Then check the feature in a handler, for the logged-in user that `r.User` returns: -->
次に、ハンドラー内で、`r.User`が返すログイン中のユーザーについて機能を確認します。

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
`Value`は、関数が返した値を返します。この値は`bool`または[rich value](#rich-values)です。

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
Laravel はリクエストの残りの期間、各値をメモリに保持するため、同じユーザーに対して機能を 2 回チェックしても、ストアの読み取りは 1 回だけで、どちらも同じ結果になります。[command](console.md) や [queued job](queues.md) は、ハンドラーが `r` を使って機能をチェックするのと同様に、受け取った `ctx` を使って機能をチェックします。コマンドの実行ごと、およびジョブの試行ごとに、ストアが再び読み取られます。

<a name="teams-and-other-scopes"></a>
<!-- ### Teams and other scopes -->
### Teams and other scopes

<!-- Sometimes a feature should reach a whole team at once, such as a new billing page that every member of a team should see together. Give your `Team` model a `FeatureScope` method too: -->
チームの全メンバーが同時に利用できるようにする新しい請求ページなど、機能をチーム全体に一度に提供したい場合があります。`Team` モデルにも `FeatureScope` メソッドを追加します。

```go
// models/team.go
func (t *Team) FeatureScope() string {
	return feature.KeyOf("Team", t.ID)
}
```

<!-- Pass `feature.KeyOf` a short kind that never changes, such as `"Team"`. Changing the kind loses every stored value for your teams. -->
`feature.KeyOf` には、`"Team"` のような、変更されることのない短い種類名を渡します。種類名を変更すると、チーム用に保存されたすべての値が失われます。

<!-- A team feature's function takes a `*models.Team`. This one gives the new billing page to every team with 50 seats or more, and to one smaller team in a hundred: -->
チーム用の機能の関数は、`*models.Team` を受け取ります。この関数は、シート数が 50 以上のすべてのチームと、それより小さいチームの 100 チームに 1 チームに、新しい請求ページを提供します。

```go
var BillingV2 = feature.Define("billing_v2", func(ctx context.Context, team *models.Team) (bool, error) {
	return team.Seats >= 50 || lottery.Odds(1, 100).Draw(ctx), nil
})
```

<!-- Then pass a team to `feature.For` to check the feature for that team: -->
次に、`feature.For` にチームを渡して、そのチームの機能をチェックします。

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
各機能がチェックするスコープの型は 1 つなので、ユーザーに対してチーム用の機能をチェックするコードはコンパイルできません。

<a name="guests"></a>
<!-- ### Guests -->
### Guests

<!-- When nobody is logged in, `r.User` returns a nil user, so the handlers above also work on pages that guests may see. A feature is inactive for a nil user, and Laravel doesn't run the feature's function. To decide a feature for guests too, call `ForGuests` where you define the feature. The function then runs with a nil user for a guest, and every guest shares one stored value: -->
誰もログインしていない場合、`r.User` は nil のユーザーを返すため、上記のハンドラーはゲストが閲覧できるページでも動作します。nil のユーザーに対しては機能が無効になり、Laravel はその機能の関数を実行しません。ゲストに対しても機能を判定するには、機能を定義する箇所で `ForGuests` を呼び出します。すると、ゲストの場合は nil のユーザーで関数が実行され、すべてのゲストが保存された 1 つの値を共有します。

```go
var HolidayBanner = feature.Define("holiday_banner", func(ctx context.Context, user *models.User) (bool, error) {
	return user == nil || !user.IsStaff, nil
}).ForGuests()
```

<a name="application-wide-features"></a>
<!-- ### Application-wide features -->
### Application-wide features

<!-- Sometimes a feature has one value for everyone, such as a banner that announces scheduled maintenance. Define the feature with a function that takes `feature.Global`, and Laravel decides one value for the whole application: -->
予定されているメンテナンスを告知するバナーなど、全員に対して 1 つの値を持つ機能が必要な場合があります。`feature.Global` を受け取る関数で機能を定義すると、Laravel はアプリケーション全体で 1 つの値を決定します。

```go
var MaintenanceBanner = feature.Define("maintenance_banner", func(ctx context.Context, _ feature.Global) (bool, error) {
	return false, nil
})
```

<!-- Check and change application-wide features with the `feature` package's functions, which take no scope: -->
アプリケーション全体の機能を確認・変更するには、スコープを取らない `feature` パッケージの関数を使用します。

```go
active, err := feature.Active(r, features.MaintenanceBanner)
```

<a name="middleware"></a>
<!-- ### Middleware -->
### Middleware

<!-- To keep users without a feature out of a route, add the `middleware.EnsureFeatureIsActive` middleware in your route file. It takes the feature and a function that finds the scope in the request, such as the logged-in user, and responds with `400 Bad Request` when the scope doesn't have the feature: -->
機能を持たないユーザーがルートにアクセスできないようにするには、ルートファイルに `middleware.EnsureFeatureIsActive` ミドルウェアを追加します。このミドルウェアは、機能と、ログイン中のユーザーなどのスコープをリクエストから取得する関数を受け取り、そのスコープが機能を持たない場合は `400 Bad Request` を返します。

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
複数の機能を必須にするには、機能ごとに `EnsureFeatureIsActive` を1つ追加します。別の方法で応答するには、`Otherwise` にハンドラーを渡します。このハンドラーはルートのハンドラーの代わりに実行されます。

```go
route.Middleware(middleware.EnsureFeatureIsActive(features.NewAPI, loggedIn).Otherwise(func(r *web.Request) *web.Response {
	return web.Redirect("/upgrade")
})).Get("/servers", servers.Index)
```

<!-- For an application-wide feature, pass `nil` in place of the function. For a team feature, pass a function that loads the request's team. That function's signature is `func(r *web.Request) (*models.Team, error)`. -->
アプリケーション全体の機能の場合は、関数の代わりに `nil` を渡します。チームの機能の場合は、リクエストのチームを読み込む関数を渡します。その関数のシグネチャは `func(r *web.Request) (*models.Team, error)` です。

<a name="sharing-features-with-pages"></a>
<!-- ### Sharing features with pages -->
### Sharing features with pages

<!-- Your pages often need feature values too, such as to show a link or pick a button's color. `All` returns the value of every feature of the scope's type, keyed by the feature's name. Inactive features are `false`, so the map encodes as JSON that your pages can read: -->
ページでも、リンクの表示やボタンの色の選択などに機能の値が必要になることがよくあります。`All` は、スコープの型に属するすべての機能の値を、機能名をキーとして返します。無効な機能の値は `false` なので、このマップはページで読み取れる JSON としてエンコードされます。

```json
{ "new_api": true, "purchase-button": "seafoam-green", "holiday_banner": false }
```

<!-- If your application uses [Inertia](inertia.md), add the map to the props that the `share` function in `bootstrap/app.go` returns, so every page receives it: -->
アプリケーションで [Inertia](inertia.md) を使用している場合は、`bootstrap/app.go` 内の `share` 関数が返す props にマップを追加して、すべてのページで受け取れるようにします。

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
`feature.For(user).All` が返すマップには、アプリケーション全体の機能は含まれません。ページでそれらも必要な場合は、`feature.All(r)` が返すマップを追加します。[view](views.md) の場合は、ほかのデータを渡すのと同じように、ビューに必要な機能の値をそのデータに含めて渡します。

<!--
> [!WARNING]
> Hiding a link doesn't protect the page behind it. Check the feature in that page's handler too, or give its route [`EnsureFeatureIsActive`](#middleware).
-->
> [!WARNING]
> リンクを非表示にしても、リンク先のページは保護されません。そのページのハンドラーでも機能を確認するか、そのルートに [`EnsureFeatureIsActive`](#middleware) を適用してください。

<a name="eager-loading"></a>
<!-- ### Eager loading -->
### Eager loading

<!-- A page that lists many teams and checks a feature for each team would query the store once per team. To read every team's value in one query, call `feature.Load` with the teams before the loop: -->
多くのチームを一覧表示し、チームごとに機能をチェックするページでは、チームごとにストアへのクエリが1回実行されます。すべてのチームの値を1回のクエリで読み取るには、ループの前にチームを指定して `feature.Load` を呼び出します。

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
新しいチェックアウトのロールアウト中にバグが見つかったとします。修正中はスタッフ以外の全員にチェックアウトを非表示にし、修正後に各ユーザーの値を保存済みの値に戻したいと考えています。before フックはチェックのたびに、Laravel が保存済みの値を読み取る前に実行されるため、保存内容を変更せずにユーザーの値を上書きできます。`Before` を使って機能に追加します。

<!-- While `CHECKOUT_PAUSED` is `true` in your `.env` file, only staff see the new checkout: -->
`.env` ファイルで `CHECKOUT_PAUSED` が `true` になっている間は、スタッフだけに新しいチェックアウトが表示されます。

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
フックは機能のスコープを受け取り、値と、その値でチェックの結果を決定するかどうかを返します。フックが `true` を返すと、チェックはフックの値を返し、ストアは元の値を保持します。フックが `false` を返すと、保存済みの値によって結果が決まるため、`CHECKOUT_PAUSED` の設定を解除すると、すべてのユーザーの値が保存済みの値に戻ります。Laravel はアプリケーションの起動時に `.env` をプロセスの環境に読み込むため、`os.Getenv` からその変数を参照できます。

<a name="updating-values"></a>
<!-- ## Updating values -->
## Updating values

<!-- Sometimes you'll change a stored value yourself, such as to give a customer the new API early when they ask for it. These methods change a scope's stored value, in a handler, a command, or anywhere else your application runs: -->
顧客の要望に応じて新しい API を早期に利用できるようにする場合など、保存済みの値を自分で変更することもあります。これらのメソッドは、ハンドラー、コマンド、またはアプリケーションが実行されるその他の場所で、スコープの保存済みの値を変更します。

```go
flags := feature.For(user)

err := flags.Activate(r, features.NewAPI)
err = flags.ActivateWith(r, features.PurchaseButton, features.TartOrange)
err = flags.Deactivate(r, features.NewAPI)
err = flags.Forget(r, features.PurchaseButton)
```

<!-- `Activate` works for features that return `bool`, and `ActivateWith` for features with a rich value. `Forget` deletes the stored value, so the next check runs the function again. For application-wide features, call the `feature` package's functions of the same names, such as `feature.Deactivate(r, features.MaintenanceBanner)`. -->
`Activate` は `bool` を返す機能に、`ActivateWith` はリッチな値を持つ機能に使用します。`Forget` は保存済みの値を削除するため、次のチェックでは関数が再び実行されます。アプリケーション全体の機能については、`feature.Deactivate(r, features.MaintenanceBanner)` など、`feature` パッケージの同名の関数を呼び出します。

<a name="every-scope-at-once"></a>
<!-- ### Every scope at once -->
### Every scope at once

<!-- Once you trust the new API, or you've picked the button color that sells best, you may update every user at once. `ForEveryone` changes every stored value of a feature: -->
新しい API の信頼性を確認できたら、または最も売上につながるボタンの色を選べたら、すべてのユーザーを一度に更新できます。`ForEveryone` は、機能の保存済みの値をすべて変更します。

```go
err := feature.ForEveryone().Activate(r, features.NewAPI)

err = feature.ForEveryone().ActivateWith(r, features.PurchaseButton, features.SeafoamGreen)
```

<!-- `Activate`, `ActivateWith`, and `Deactivate` change only values that are already stored. A user who hasn't been checked yet still gets the function's value on their first check, so when a rollout is final, change the function too. `Forget` deletes every stored value of the feature, so every user gets the function's value on their next check. -->
`Activate`、`ActivateWith`、`Deactivate` が変更するのは、すでに保存されている値だけです。まだチェックされていないユーザーには、初回のチェックで引き続き関数の値が適用されるため、ロールアウトが確定したら関数も変更してください。`Forget` は機能の保存済みの値をすべて削除するため、すべてのユーザーに次のチェックで関数の値が適用されます。

<a name="purging-features"></a>
<!-- ### Purging features -->
### Purging features

<!-- When you remove a feature from your code, its stored values stay behind. The `feature:purge` command deletes the stored values of the features you name, so you may run the command as part of a deploy: -->
コードから機能を削除しても、保存された値は残ります。`feature:purge` コマンドは、指定した機能の保存値を削除するため、デプロイの一環として実行できます。

```shell
go run . feature:purge new_api purchase-button
```

<!-- Without names, `feature:purge` purges every stored feature. To keep some features, pass `--except` once for each feature you keep. The `--except-defined` option keeps every feature in `Options.Features`, so the command purges only the features you removed: -->
名前を指定しない場合、`feature:purge` は保存されているすべての機能を削除します。一部の機能を残すには、残す機能ごとに `--except` を1回指定します。`--except-defined` オプションは `Options.Features` 内のすべての機能を保持するため、コマンドは削除済みの機能だけを消去します。

```shell
go run . feature:purge --except-defined
```

<a name="features-by-name"></a>
<!-- ## Features by name -->
## Features by name

<!-- An admin page or API receives a feature's name as text, so your code can't refer to the feature's Go variable. `Find` returns the feature with that name as a `feature.Definition`, and reports `false` when your application doesn't list a feature by that name. `ValueOf` and `Set` take a `Definition` and work with untyped values, such as JSON from a request. -->
管理ページや API は機能名をテキストとして受け取るため、コードからその機能の Go 変数を参照することはできません。`Find` は、その名前の機能を `feature.Definition` として返し、アプリケーションにその名前の機能が登録されていない場合は `false` を返します。`ValueOf` と `Set` は `Definition` を受け取り、リクエストの JSON など、型が指定されていない値を扱います。

<!-- For example, this handler sets a feature for the user in its route, `PUT /admin/users/{user}/features`. Put the route behind middleware that lets only admins through: -->
たとえば、このハンドラーは、ルート `PUT /admin/users/{user}/features` で指定されたユーザーの機能を設定します。管理者だけを通すミドルウェアでルートを保護してください。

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
値は、`features.SeafoamGreen` に対する `"seafoam-green"` のように、その機能の型がエンコードされる形式でなければなりません。また、`false` または `null` は機能を無効化します。値が機能の型に適合しない場合、Laravel は機能名を含む `422` を返し、何も保存しません。すべての機能を表示するページなどで、アプリケーションが定義するすべての機能を列挙するには、`feature.Defined(r)` を呼び出します。

<a name="feature-stores-of-your-own"></a>
<!-- ## Feature stores of your own -->
## Feature stores of your own

<!-- To keep feature values somewhere else, such as Redis, implement the `feature.Store` interface. Each value is a feature's JSON for one scope, so your store keeps the bytes and returns them unchanged: -->
Redis など、別の場所に機能の値を保存するには、`feature.Store` インターフェースを実装します。各値は、1つのスコープに対する機能の JSON なので、ストアはそのバイト列を保持し、変更せずに返します。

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
各メソッドの Go ドキュメントコメントには、そのメソッドが行うべき処理が記載されています。`Add` は、一意キーの競合を無視する挿入処理などを使い、確認と保存を1つのアトミックな操作で行う必要があります。これにより、機能を同時に確認する2つのリクエストが、同じ値を使用できます。

<!-- Give the store to your application in the `FeatureStore` option of `bootstrap/app.go`. In this example, `stores` is a package of your own that holds the Redis store: -->
`bootstrap/app.go` の `FeatureStore` オプションで、アプリケーションにストアを渡します。この例では、`stores` は Redis ストアを含む独自のパッケージです。

```go
return laravel.Options{
	// ...

	Features:     features.All,
	FeatureStore: stores.NewRedisFeatureStore("127.0.0.1:6379"),
}
```

<!-- When you set the `FeatureStore` option, Laravel ignores `FEATURE_STORE`. -->
`FeatureStore` オプションを設定すると、Laravel は `FEATURE_STORE` を無視します。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` store, and each test builds its own application, so every test starts with no stored values and needs no features table. -->
テストでは `memory` ストアを使用し、各テストが独自のアプリケーションを構築するため、すべてのテストは値が保存されていない状態で開始され、features テーブルも必要ありません。

<!-- To control a feature's value in a test, pass `laraveltest.FakeFeature` when you build the client. `FakeFeature` pins the feature's value for every scope, for the whole test: -->
テストでフィーチャーの値を制御するには、クライアントを構築するときに `laraveltest.FakeFeature` を渡します。`FakeFeature` は、テスト全体を通して、すべてのスコープでフィーチャーの値を固定します。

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
テストの途中で値を変更するには、`feature.Fake(client.Context(), features.NewAPI, false)` のように、クライアントのコンテキストを渡して `feature.Fake` を呼び出します。ユーザーごとに異なる値を設定するには、フィーチャーのスコープを受け取り、そのスコープの値を返す関数を渡して `feature.FakeUsing` を呼び出します。

```go
feature.FakeUsing(client.Context(), features.NewAPI, func(user *models.User) bool {
	return user.ID == 1
})
```

<!-- A fake also decides features whose functions draw a [lottery](lottery.md), so your test never depends on a random draw. -->
フェイクは、関数内で [lottery](lottery.md) を抽選するフィーチャーの値も決定するため、テストがランダムな抽選に依存することはありません。
