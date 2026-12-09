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
フィーチャーフラグを使うと、各段階でデプロイすることなく、新しい機能を段階的に展開できます。たとえば、新しいAPIをまずスタッフ向けに有効にし、次に100人に1人の顧客に対象を広げ、最終的に全員に対して有効にできます。また、A/Bテストを実施することもできます。たとえば、「今すぐ購入」ボタンを3色のうちいずれかの色で各ユーザーに表示し、最も売上につながる色を採用できます。

<!-- In Laravel, a feature is a Go function that decides the feature's first value for a user, a team, or the whole application. Laravel stores that value, so the user gets the same answer on every later request until you change or forget it. The `feature` package defines your features and checks them with the context you pass it, like the request in a handler. -->
Laravelでは、フィーチャーとは、ユーザー、チーム、またはアプリケーション全体に対するフィーチャーの初期値を決定するGo関数です。Laravelはその値を保存するため、値を変更または削除するまで、ユーザーはそれ以降のリクエストでも毎回同じ結果を受け取ります。`feature`パッケージはフィーチャーを定義し、ハンドラー内のリクエストなど、渡されたコンテキストを使ってフィーチャーをチェックします。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel stores feature values in your database, so every server agrees on each user's value and stored values survive deploys. Configure where Laravel stores feature values with these environment variables: -->
デフォルトでは、Laravelは機能の値をデータベースに保存します。すべてのサーバーで各ユーザーの値が一致し、デプロイ後も保存した値が維持されます。次の環境変数で保存先を設定します。

<!--
| Variable | Default | Purpose |
| --- | --- | --- |
| `FEATURE_STORE` | `database` | `database`, `memory`, or the name of a store that a [package](packages.md#what-a-package-can-add) adds. |
| `DB_FEATURE_CONNECTION` | The default database | The `database` store's connection, one of [`cfg.Database.Connections`](database.md#using-more-than-one-database). |
| `DB_FEATURE_TABLE` | `features` | The `database` store's table. |
-->
| 変数 | デフォルト | 用途 |
| --- | --- | --- |
| `FEATURE_STORE` | `database` | `database`、`memory`、または[package](packages.md#what-a-package-can-add)が追加するストアの名前。 |
| `DB_FEATURE_CONNECTION` | デフォルトのデータベース | `database`ストアの接続。[`cfg.Database.Connections`](database.md#using-more-than-one-database)のいずれか。 |
| `DB_FEATURE_TABLE` | `features` | `database`ストアのテーブル。 |

<!-- The `memory` store keeps values in each process's memory and loses them when the process stops. It's fine for local development and tests, and Laravel uses it automatically when your application has no database, which is when `DATABASE_URL` isn't set. -->
`memory` ストアは各プロセスのメモリに値を保持し、プロセスが停止すると値を失います。ローカル開発やテストに適しています。アプリケーションにデータベースがない場合、つまり `DATABASE_URL` が未設定の場合は、Laravelが自動的に使用します。

<a name="the-features-table"></a>
<!-- ### The features table -->
### The features table

<!-- The `database` store keeps values in a `features` table. Before you check your first feature, create a [migration](migrations.md) that calls `feature.CreateTable(ctx)` and list it in [`migrations.All`](migrations.md#registering-migrations): -->
`database` ストアは `features` テーブルに値を保持します。初めて機能を確認する前に、`feature.CreateTable(ctx)` を呼び出す [migration](migrations.md) を作成し、[`migrations.All`](migrations.md#registering-migrations) に登録してください。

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
続いて、マイグレーションを実行します。

```shell
laravel migrate
```

<!-- `feature.CreateTable` creates the `features` table (or the table configured by `DB_FEATURE_TABLE`) with its unique index on `name` and `scope`, so concurrent first-time checks agree on one stored value. -->
`feature.CreateTable` は、`name` と `scope` にユニークインデックスを持つ `features` テーブル（または `DB_FEATURE_TABLE` で設定したテーブル）を作成します。初回の確認が同時に行われても、1つの保存値に統一されます。

<a name="defining-features"></a>
<!-- ## Defining features -->
## Defining features

<!-- To define a feature, call `feature.Define` with the feature's name and its function, and keep the result in a package-level variable in a `features` package. The function takes a context and the scope it decides for, usually your `*models.User`, and returns whether the feature is active. For example, if your `User` model has an `IsStaff` field, this feature enables a new API for staff and for one in a hundred other users: -->
機能を定義するには、機能の名前と関数を `feature.Define` に渡し、結果を `features` パッケージのパッケージレベル変数に保持します。関数はコンテキストと判定対象のスコープ（通常は `*models.User`）を受け取り、機能が有効かどうかを返します。たとえば、`User` モデルに `IsStaff` フィールドがある場合、次の機能はスタッフとそれ以外のユーザー100人に1人に新しいAPIを有効にします。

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
関数はユーザーごとに、その機能の初回確認時に1度実行され、Laravelは戻り値を保存します。以後の確認では関数を再実行せず保存値を読むため、各ユーザーは [lottery](lottery.md) を1度だけ引き、その結果を維持します。

<a name="listing-your-features"></a>
<!-- ### Listing your features -->
### Listing your features

<!-- Laravel needs to know every feature your application defines, so list each one in `Options.Features`. Laravel uses the list to check that no two features share a name, to [share](#sharing-features-with-pages) every feature with your pages, and to keep the listed features' values when you [purge](#purging-features) the features you removed. Keep the list in `features.All`, next to your features, and pass it to `Options.Features` in `bootstrap/app.go`: -->
Laravelがアプリケーションで定義されたすべての機能を把握できるよう、各機能を `Options.Features` に登録します。Laravelはこの一覧で機能名の重複を確認し、すべての機能をページと [share](#sharing-features-with-pages) し、削除した機能を [purge](#purging-features) するときに一覧にある機能の値を保持します。機能と同じ場所にある `features.All` に一覧を保持し、`bootstrap/app.go` の `Options.Features` に渡してください。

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
一覧にない機能を確認すると、追加を求めるメッセージとともにパニックが発生します。[package](packages.md#feature-flags) は登録時に `app.Features` で独自の機能を追加するため、パッケージの機能を自分で列挙する必要はありません。

<a name="stored-names"></a>
<!-- ### Stored names -->
### Stored names

<!-- Laravel stores each value under the name you pass to `feature.Define`, not under the Go variable's name. Renaming a feature would orphan every value already stored under the old name, so keep the stored name when you rename the variable: -->
Laravelは各値をGoの変数名ではなく、`feature.Define` に渡した名前で保存します。機能名を変更すると、以前の名前で保存済みの値がすべて参照されなくなります。変数名を変える場合も保存名は維持してください。

```go
var NewServersAPI = feature.Define(
	"new_api",
	func(ctx context.Context, user *models.User) (bool, error) {
		return user.IsStaff, nil
	},
)
```

<!-- A name may be any text, so you may also give a feature a name that reads well in your pages or admin screens, like `purchase-button`. -->
名前には任意のテキストを使えるため、`purchase-button`のように、ページや管理画面で読みやすい名前を機能に付けることもできます。

<a name="services-and-config"></a>
<!-- ### Queries, services, and configuration -->
### Queries, services, and configuration

<!-- A feature's function receives the context of the check, so it may query the database or call another service before it decides. For example, this feature enables a new editor for authors with at least ten published posts: -->
機能の関数は確認時のコンテキストを受け取るため、判定する前にデータベースへクエリしたり、別のサービスを呼び出したりできます。たとえば次の機能は、公開済み投稿が10件以上ある著者に新しいエディタを有効にします。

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
関数がエラーを返すと、そのエラーで確認が失敗し、何も保存されません。次の確認で関数が再実行されます。

<!-- The context also carries the application, so the function may reach your application's [services](services.md) with `services.From(ctx)` and its configuration with `config.From(ctx)`. The function runs only on a scope's first check, so changing your configuration later doesn't change values that are already stored. -->
コンテキストにはアプリケーションも含まれるため、関数は `services.From(ctx)` でアプリケーションの [services](services.md) に、`config.From(ctx)` で設定にアクセスできます。関数はスコープの初回確認時にのみ実行されるため、後から設定を変えても保存済みの値は変わりません。

<a name="rich-values"></a>
<!-- ## Rich values -->
## Rich values

<!-- Not every feature is on or off. For an experiment with several variants (for example, testing three colors for your "Buy now" button), return the variant from the function, in any type that `encoding/json` can encode. The type's zero value (`""` or a nil pointer) means the feature is inactive: -->
すべての機能がオンかオフかで表されるわけではありません。複数のバリエーションを使う実験（たとえば、「今すぐ購入」ボタンで3つの色をテストする場合）では、`encoding/json`でエンコードできる任意の型で、関数からバリエーションを返します。その型のゼロ値（`""`またはnilポインタ）は、機能が無効であることを意味します。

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
Laravelはリッチ値をJSON（`"seafoam-green"`など）として保存します。たとえば型を文字列から構造体に変更した後など、保存済みの値を機能の型にデコードできなくなった場合、Laravelは関数を再実行して新しい結果を保存します。

<a name="checking-features"></a>
<!-- ## Checking features -->
## Checking features

<!-- Every check names a feature and a scope, which is the user, team, or other value that the feature decides for. To check a feature, pass the scope to `feature.For`, then call `Active` or `Value` with the request or another context. -->
各確認では機能とスコープを指定します。スコープとは、機能の判定対象となるユーザー、チーム、その他の値です。機能を確認するにはスコープを `feature.For` に渡し、リクエストや別のコンテキストで `Active` または `Value` を呼び出します。

<a name="users"></a>
<!-- ### Users -->
### Users

<!-- A feature checks a scope by calling its `FeatureScope` method, which returns the key that Laravel stores the scope's values under. Give your `User` model a `FeatureScope` method in `models/user.go`, built with `feature.KeyOf`: -->
機能はスコープの `FeatureScope` メソッドを呼び出してスコープを確認します。このメソッドは、Laravelがスコープの値を保存するキーを返します。`models/user.go` の `User` モデルに、`feature.KeyOf` を使う `FeatureScope` メソッドを追加してください。

```go
// models/user.go
func (u *User) FeatureScope() string {
	return feature.KeyOf("User", u.ID)
}
```

<!-- In a handler, pass the logged-in user that `r.User` returns to `feature.For`, and call `Active`: -->
ハンドラでは、`r.User` が返すログイン中のユーザーを `feature.For` に渡し、`Active` を呼び出します。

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
`Value` を使うと、`bool` でも [rich value](#rich-values) でも、関数が返した型付きの値を取得できます。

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
Laravelはリクエストが終わるまで各値をメモリに保持するため、1人のユーザーについて同じ機能を何度確認してもストアを読むのは1度だけです。次のリクエストでは再度ストアを読みます。[command](console.md) や [queued job](queues.md) は受け取った `ctx` で機能を確認し、コマンドの実行ごと、およびジョブの試行ごとにストアを読み直します。

<a name="teams-and-other-scopes"></a>
<!-- ### Teams and other scopes -->
### Teams and other scopes

<!-- To scope a feature to a whole team, such as a new billing page that every member of a team should see together, give your `Team` model a `FeatureScope` method too: -->
チームの全員が一緒に見るべき新しい請求ページなど、機能のスコープをチーム全体にするには、`Team` モデルにも `FeatureScope` メソッドを追加します。

```go
// models/team.go
func (t *Team) FeatureScope() string {
	return feature.KeyOf("Team", t.ID)
}
```

<!-- Pass `feature.KeyOf` a short kind that never changes, like `"Team"`. Changing the kind orphans every value already stored for your teams. -->
`feature.KeyOf`には、`"Team"`のような、変更されることのない短い種別を渡します。種別を変更すると、チーム用にすでに保存されているすべての値が孤立します。

<!-- A team feature's function takes a `*models.Team`. For example, this feature enables the new billing page for teams with 50 seats or more, and for one in a hundred smaller teams: -->
チーム用の機能の関数は、`*models.Team`を受け取ります。たとえば、この機能は、シート数が50以上のチームと、それより小規模なチームの100分の1に対して、新しい請求ページを有効にします。

```go
var BillingV2 = feature.Define("billing_v2", func(ctx context.Context, team *models.Team) (bool, error) {
	return team.Seats >= 50 || lottery.Odds(1, 100).Draw(ctx), nil
})
```

<!-- Then check the feature for a team you've loaded: -->
続いて、読み込んだチームの機能を確認します。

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
各機能にはスコープの型が指定されるため、ユーザーに対してチーム機能を確認するコードはコンパイルできません。

<a name="guests"></a>
<!-- ### Guests -->
### Guests

<!-- When nobody is logged in, `r.User` returns a nil user, so the handlers above also work on pages that guests may see. A feature is inactive for a nil user, and Laravel doesn't run the feature's function. To decide a feature for guests as well, call `ForGuests` where you define the feature. Laravel then runs the function with a nil user for guests, and every guest shares one stored value: -->
誰もログインしていない場合、`r.User` はnilユーザーを返すため、上記のハンドラはゲストが見られるページでも動作します。nilユーザーに対して機能は無効になり、Laravelは機能の関数を実行しません。ゲストについても判定するには、機能の定義時に `ForGuests` を呼び出します。Laravelはゲストに対してnilユーザーで関数を実行し、すべてのゲストが1つの保存値を共有します。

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
定期メンテナンスを告知するバナーのように、機能が全員に対して共通の値を持つ場合は、スコープの代わりに`feature.Global`を受け取る関数で定義します。

```go
var MaintenanceBanner = feature.Define(
	"maintenance_banner",
	func(ctx context.Context, _ feature.Global) (bool, error) {
		return false, nil
	},
)
```

<!-- Check and update application-wide features with the `feature` package's top-level functions, which take no scope: -->
アプリケーション全体の機能は、スコープを受け取らない `feature` パッケージのトップレベル関数で確認・更新します。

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
機能が有効なユーザーだけがルートへアクセスできるようにするには、ルートファイルで `middleware.RequireFeature` を適用します。ユーザースコープの機能ではリクエストからログイン中のユーザーを自動的に読み、`feature.Global` の機能ではグローバルスコープを確認します。機能が無効な場合、Laravelは `400 Bad Request` を返します。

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
複数の機能を必須にするには、それぞれに対して`RequireFeature`を1つずつ適用します。機能が無効な場合に別のレスポンス（アップグレードページへのリダイレクトなど）を返すには、`Otherwise`にハンドラを渡します。このハンドラはルートのハンドラの代わりに実行されます。

```go
route.Middleware(
	middleware.RequireFeature(features.NewAPI).Otherwise(func(r *web.Request) *web.Response {
		return web.Redirect("/upgrade")
	}),
).Get("/servers", servers.Index)
```

<!-- For a custom scope like a team, chain `For` with a function that resolves the scope from the request: -->
チームのようなカスタムスコープでは、リクエストからスコープを解決する関数を渡して`For`をチェーンします。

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
ページでは、リンクやボタンの色など、UI の一部を表示または非表示にするために、フィーチャーの値が必要になることがよくあります。`All` は、スコープの型に属するすべてのフィーチャーの値を、保存名をキーとして返します。非アクティブなフィーチャーは `false`、リッチ値はバリアントそのもの（たとえば `"seafoam-green"`）となるため、このマップはページで読み取れる JSON にエンコードされます。

```json
{ "new_api": true, "purchase-button": "seafoam-green", "holiday_banner": false }
```

<!-- If your application uses [Inertia](inertia.md), add the map to the props that the `share` function in `bootstrap/app.go` returns, so every page receives it: -->
アプリケーションで [Inertia](inertia.md) を使う場合、すべてのページが受け取れるよう、`bootstrap/app.go` の `share` 関数が返すpropsにマップを追加します。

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
`feature.For(user).All` のマップには、アプリケーション全体のフィーチャーは含まれません。ページでそれらも必要な場合は、`feature.All(r)` が返すマップを追加してください。

<!-- If your pages are [views](views.md), every view has a built-in `feature` function that checks a feature by its stored name for the logged-in user, or globally for an application-wide feature. An inactive feature returns its type's zero value (`false` or `""`), a rich value returns the value itself, and a name that no feature has fails the render: -->
ページが [views](views.md) の場合、各ビューには組み込みの `feature` 関数があり、ログイン中のユーザーに対して保存名でフィーチャーをチェックします。アプリケーション全体のフィーチャーの場合は、グローバルにチェックします。非アクティブなフィーチャーはその型のゼロ値（`false` または `""`）を返し、リッチ値はその値自体を返します。どのフィーチャーにも存在しない名前を指定すると、レンダリングが失敗します。

```html
{{if feature "new_api"}}
	<a href="/api/docs">Try the new API</a>
{{end}}

{{if eq (feature "purchase-button") "tart-orange"}}
	<button class="bg-orange-500">Buy now</button>
{{end}}
```

<!-- For a feature scoped to another model, like a team, or in a mail view that has no logged-in user, pass the scope as the second argument: -->
チームなど、別のモデルをスコープとするフィーチャーの場合や、ログイン中のユーザーがいないメールビューの場合は、第 2 引数にスコープを渡してください。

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
> リンクやボタンを非表示にしても、その先のルートは保護されません。必ずルートのハンドラーでもフィーチャーをチェックするか、[`RequireFeature`](#middleware) でルートを保護してください。

<a name="eager-loading"></a>
<!-- ### Eager loading -->
### Eager loading

<!-- When you render a list of scopes, such as a table of teams, and check a feature for each one, Laravel would query the store once per team. To read every team's value in one query, call `feature.Load` with the teams before the loop: -->
チームのテーブルなどスコープの一覧を表示し、各スコープの機能を確認すると、Laravelはチームごとにストアへクエリします。すべてのチームの値を1回のクエリで読むには、ループの前にチームを渡して `feature.Load` を呼び出します。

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
保存値を失わずに機能を一時的に上書きしたい場合があります。たとえば、新しいチェックアウトの公開途中でバグが見つかり、修正中はスタッフ以外に非表示にしたい場合です。beforeフックは各確認時にLaravelが保存値を読む前に実行され、保存内容を変えずに結果を決定できます。`Before` で機能に追加してください。次の例では、`.env` ファイルの `CHECKOUT_PAUSED` が `true` の間、スタッフだけが新しいチェックアウトを見ることができます。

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
フックは値と、その値で確認結果を決定するかどうかを返します。`true` の場合、確認はフックの値を返し、ストアは元の値を保持します。`false` の場合は保存値で決定するため、`CHECKOUT_PAUSED` を解除すると、各ユーザーは再び保存値を受け取ります。Laravelは起動時に `.env` をプロセスの環境に読み込むため、`os.Getenv` でその変数を取得できます。

<a name="updating-values"></a>
<!-- ## Updating values -->
## Updating values

<!-- You may update a scope's stored value yourself (for example, to give a customer early access to the new API) from a handler, a command, or a job: -->
ハンドラー、コマンド、ジョブから、スコープに保存された値を自分で更新できます（たとえば、顧客に新しい API への早期アクセスを提供する場合）。

```go
flags := feature.For(user)

err := flags.Activate(r, features.NewAPI)
err = flags.ActivateWith(r, features.PurchaseButton, features.TartOrange)
err = flags.Deactivate(r, features.NewAPI)
err = flags.Forget(r, features.PurchaseButton)
```

<!-- Use `Activate` for features that return `bool`, and `ActivateWith` for features with a rich value. `Forget` deletes the stored value, so the next check runs the function again. For application-wide features, call the `feature` package's functions of the same names, like `feature.Deactivate(r, features.MaintenanceBanner)`. -->
`bool` を返すフィーチャーには `Activate` を、リッチ値を持つフィーチャーには `ActivateWith` を使用してください。`Forget` は保存された値を削除するため、次のチェックでは関数が再実行されます。アプリケーション全体のフィーチャーには、`feature.Deactivate(r, features.MaintenanceBanner)` のように、`feature` パッケージの同名の関数を呼び出してください。

<a name="every-scope-at-once"></a>
<!-- ### Every scope at once -->
### Every scope at once

<!-- Once a feature is ready for everyone, or an experiment has a winner, call `feature.ForEveryone` to update every stored value of the feature at once: -->
機能を全員に公開できるようになった場合や実験の勝者が決まった場合は、`feature.ForEveryone` を呼び出し、その機能の保存済みの値を一括更新します。

```go
err := feature.ForEveryone().Activate(r, features.NewAPI)

err = feature.ForEveryone().ActivateWith(r, features.PurchaseButton, features.SeafoamGreen)
```

<!-- `Activate`, `ActivateWith`, and `Deactivate` change only values that are already stored. A user who hasn't been checked yet still gets the function's result on their first check, so update the function too when you finish a rollout. `Forget` deletes every stored value of the feature, so every scope runs the function again on its next check. -->
`Activate`、`ActivateWith`、`Deactivate` は保存済みの値だけを変更します。まだ確認されていないユーザーは初回確認で関数の結果を受け取るため、公開を完了するときは関数も更新してください。`Forget` はその機能のすべての保存値を削除し、すべてのスコープで次の確認時に関数を再実行します。

<a name="purging-features"></a>
<!-- ### Purging features -->
### Purging features

<!-- The `feature:purge` command deletes the stored values of the features you name. Purging a feature that your code still defines makes every scope run its function again on the next check, and purging a feature you removed cleans up the values it left behind: -->
`feature:purge` コマンドは、指定した機能の保存値を削除します。コードでまだ定義されている機能をパージすると、すべてのスコープで次の確認時に関数が再実行されます。削除済みの機能をパージすると、残された値を整理できます。

```shell
laravel feature:purge new_api purchase-button
```

<!-- Running `feature:purge` with no names purges every stored feature, so every feature is decided again. To keep some features, pass `--except` once for each feature you keep. You may also pass `--except-defined` (for example, during a deploy) to purge only the features that are no longer in `Options.Features`: -->
名前を指定せずに `feature:purge` を実行すると、保存されているすべてのフィーチャーがパージされ、すべてのフィーチャーが再判定されます。一部のフィーチャーを保持するには、保持するフィーチャーごとに `--except` を 1 回渡してください。また、`--except-defined` を渡すと（たとえばデプロイ時に）、`Options.Features` に存在しなくなったフィーチャーのみをパージできます。

```shell
laravel feature:purge --except-defined
```

<a name="features-by-name"></a>
<!-- ## Features by name -->
## Features by name

<!-- An admin dashboard or API receives feature names as text rather than as your Go variables. Call `feature.Find` to look up a feature by its stored name. It returns the feature as a `feature.Definition`, and reports `false` when your application doesn't define a feature with that name. `ValueOf` and `Set` take a `Definition` and work with untyped values, such as JSON from a request. -->
管理ダッシュボードやAPIは、Goの変数ではなくテキストで機能名を受け取ります。`feature.Find` を呼び出すと、保存名で機能を検索できます。機能を `feature.Definition` として返し、その名前の機能がアプリケーションに定義されていない場合は `false` を返します。`ValueOf` と `Set` は `Definition` を受け取り、リクエストのJSONなど型を指定しない値を扱います。

<!-- For example, this handler sets a feature for a user at `PUT /admin/users/{user}/features`. Protect the route so that only admins reach it, as the [authorization](authorization.md) guide describes: -->
たとえば次のハンドラは、`PUT /admin/users/{user}/features` でユーザーの機能を設定します。[authorization](authorization.md) ガイドの説明に従い、管理者だけがアクセスできるようルートを保護してください。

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
値は、機能の型がエンコードされる形式（`features.SeafoamGreen`の場合は`"seafoam-green"`など）である必要があり、`false`または`null`は機能を無効にします。値が機能の型に適合しない場合、Laravelは機能名を示す`422`を返し、何も保存しません。アプリケーションで定義されているすべての機能を一覧表示するには、`feature.Defined(r)`を呼び出します。

<a name="feature-stores-of-your-own"></a>
<!-- ## Feature stores of your own -->
## Feature stores of your own

<!-- To keep feature values in another backend, such as Redis or an external feature flag service, implement the `feature.Store` interface. Each value is a feature's JSON for one scope, keyed by the feature's name and the scope's key, so your store keeps the bytes and returns them unchanged: -->
Redisや外部の機能フラグサービスなど、別のバックエンドに機能の値を保持するには、`feature.Store` インターフェースを実装します。各値は1つのスコープに対する機能のJSONで、機能名とスコープのキーを組み合わせて識別します。ストアはそのバイト列を保持し、変更せずに返します。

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
各メソッドのドキュメントコメントに、実行すべき処理が記載されています。`Add` は、ユニークキーの競合を無視する挿入など、確認と保存を1つのアトミックな操作で行う必要があります。これにより、初回の確認が同時に行われても1つの値に統一されます。

<!-- Register the store by name in the `Register` option of `bootstrap/app.go`. In this example, `stores` is a package of your own that holds the Redis store: -->
`bootstrap/app.go` の `Register` オプションで、ストアを名前付きで登録します。次の例の `stores` は、Redisストアを保持する独自のパッケージです。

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
続いて、`.env` の `FEATURE_STORE=redis` でストアを選択します。`FEATURE_STORE` がストアを選ぶため、テストでは自動選択される `memory` ストアを引き続き使います。パッケージも同様に、`Register` メソッド内で `app.FeatureStore` を使ってストアを登録します。詳しくは、パッケージガイドの [what a package can add](packages.md#what-a-package-can-add) を参照してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` store, and each test builds its own application, so every test starts with an empty store and needs no features table. -->
テストでは `memory` ストアを使用し、各テストが独自のアプリケーションを構築します。そのため、すべてのテストが空のストアで始まり、featuresテーブルは不要です。

<!-- To pin a feature's value for every scope for the rest of the test, call `feature.Fake` with the client's context: -->
テストの残りの期間、すべてのスコープで機能の値を固定するには、クライアントのコンテキストで `feature.Fake` を呼び出します。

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
テストの途中で値を変更するには、`feature.Fake`を再度呼び出します。スコープごとに異なる値を返すには、機能のスコープ（`*models.User`など）を受け取り、そのスコープの値を返す関数を指定して`feature.FakeUsing`を呼び出します:

```go
feature.FakeUsing(client.Context(), features.NewAPI, func(user *models.User) bool {
	return user.ID == 1
})
```

<!-- For features that draw a [lottery](lottery.md#testing), you may also build the client with `laraveltest.Lottery(lottery.AlwaysWin)` or `laraveltest.Lottery(lottery.AlwaysLose)`. In HTTP tests where a specific feature matters, prefer `feature.Fake` over `lottery.Fix`, because the session middleware may use up fixed draws before your handler runs. -->
[lottery](lottery.md#testing) を引く機能では、`laraveltest.Lottery(lottery.AlwaysWin)` または `laraveltest.Lottery(lottery.AlwaysLose)` でクライアントを構築することもできます。特定の機能が重要なHTTPテストでは、`lottery.Fix` より `feature.Fake` を優先してください。ハンドラが実行される前に、セッションミドルウェアが固定された抽選を使い切る場合があるためです。
