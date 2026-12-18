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
機能フラグを使うと、各段階で再デプロイせずに新機能を段階的に公開できます。新しい API をまずスタッフ向けに有効化し、顧客の 100 人に 1 人へ拡大し、最後に全員へ公開できます。また、ユーザーごとに三色のボタンの一つを表示し、最もコンバージョン率の高いものを採用する A/B テストも行えます。

<!-- In Laravel, a feature flag is a Rust function that determines the initial value for a user, a team, or the entire application. Laravel stores that resolved value so the user receives a consistent experience on every subsequent request until you explicitly update or purge it. -->
Laravel の機能フラグは、ユーザー、チーム、アプリケーション全体の初期値を決める Rust 関数です。Laravel は解決した値を保存するため、明示的に更新または削除するまで、以後のリクエストでもユーザーに一貫した体験を提供します。

<a name="storage"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel persists feature values in your database so every server agrees on each user's flag state and values survive deployments. Configure feature storage with these environment variables: -->
デフォルトでは、Laravel は機能の値をデータベースに永続化します。これにより、すべてのサーバーで各ユーザーのフラグ状態が一致し、デプロイ後も値が保持されます。次の環境変数で機能ストレージを設定します。

<!--
| Variable | Default | Purpose |
| --- | --- | --- |
| `FEATURE_STORE` | `database` | `database`, `memory`, or the name of a [custom store](#custom-stores). |
| `DB_FEATURE_CONNECTION` | Default connection | Database connection used by the `database` store. |
| `DB_FEATURE_TABLE` | `features` | Table name used by the `database` store. |
-->
| 変数 | デフォルト | 用途 |
| --- | --- | --- |
| `FEATURE_STORE` | `database` | `database`、`memory`、または[custom store](#custom-stores)の名前。 |
| `DB_FEATURE_CONNECTION` | デフォルトの接続 | `database`ストアが使用するデータベース接続。 |
| `DB_FEATURE_TABLE` | `features` | `database`ストアで使用されるテーブル名。 |

<!-- The `memory` store keeps resolved values in each process's memory and discards them on restart. It is ideal for local development and tests, and is used automatically when your application has no database configured. -->
`memory` ストアは解決した値を各プロセスのメモリに保持し、再起動時に破棄します。ローカル開発やテストに適しており、アプリケーションにデータベースが設定されていない場合は自動的に使われます。

<a name="the-features-table"></a>
<!-- ### The features table -->
### The features table

<!-- The `database` store requires a `features` table, which is not created by default. Create it in a [migration](migrations.md#framework-tables) with `laravel::feature::table!()`: -->
`database` ストアには `features` テーブルが必要ですが、デフォルトでは作成されません。[migration](migrations.md#framework-tables) で `laravel::feature::table!()` を使って作成します。

```rust
// database/migrations/2026_01_01_000000_create_features_table.rs
laravel::feature::table!();
```

<!-- If you'd like to customize the table (using a different table name or adding a column, for example), replace the macro with the migration it stands for and edit it: -->
テーブルをカスタマイズする場合（別のテーブル名を使用する、カラムを追加するなど）は、マクロをそれが表すマイグレーションに置き換えて編集します。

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
同じユーザーに対する初回チェックが並行して実行されても、常に単一の保存値に収束するように、`name`と`scope`の一意インデックスを維持してください。

<a name="defining-features"></a>
<!-- ## Defining features -->
## Defining features

<!-- Define a feature by annotating a function with `#[flag]`. Laravel discovers every `#[flag]` function automatically without manual registration, and you can organize them together in `src/features.rs`. The function receives the scope it evaluates for (typically `&User`) and returns whether the feature is active. For example, this flag enables a new API for staff and 1% of other users: -->
関数に `#[flag]` を付けて機能を定義します。Laravel は手動登録なしですべての `#[flag]` 関数を自動検出するため、`src/features.rs` にまとめて配置できます。関数は評価対象のスコープ（通常は `&User`）を受け取り、機能が有効かどうかを返します。次のフラグはスタッフとその他のユーザーの 1% に新しい API を有効化します。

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
関数はユーザーごとの初回チェックで一度実行され、Laravel が戻り値を保存します。以後は関数を再実行せず保存値を直接読むため、各ユーザーは一度だけ [lottery](lottery.md) の抽選を行い、その結果を維持します。

<!-- `#[flag]` generates a unit struct with the same name as the function, which you pass when checking the feature. Misspelling a feature name fails at compile time. -->
`#[flag]` は関数と同名のユニット構造体を生成し、機能のチェック時に渡します。機能名を誤るとコンパイル時にエラーになります。

<!--
> [!NOTE]
> Because `#[flag]` defines a unit struct with the function's name, writing `let new_api = user.features().active(new_api).await?` will not compile because Rust treats `new_api` in the `let` pattern as the struct. Import the module instead and reference `features::new_api`.
-->
> [!NOTE]
> `#[flag]` は関数と同じ名前のユニット構造体を定義するため、`let new_api = user.features().active(new_api).await?` と書くとコンパイルできません。Rust が `let` パターン内の `new_api` をその構造体として扱うためです。代わりにモジュールをインポートし、`features::new_api` を参照してください。

<a name="stored-names"></a>
<!-- ### Stored names -->
### Stored names

<!-- Laravel stores each flag under its function name unless you override it with `name`. Because renaming a function would orphan existing stored rows, preserve the original stored name when refactoring: -->
`name` で上書きしない限り、Laravel は関数名でフラグを保存します。関数名を変更すると既存の保存行が参照されなくなるため、リファクタリング時は元の保存名を維持してください。

```rust
use laravel::feature::flag;

use crate::models::User;

#[flag(name = "new_api")]
pub fn new_servers_api(user: &User) -> bool {
    user.is_staff
}
```

<!-- You can also use `name` to give a flag a cleaner identifier for templates or admin pages (`purchase-button`, for example). -->
`name` を使って、テンプレートや管理ページ向けに、よりわかりやすい識別子（たとえば `purchase-button`）をフラグに付けることもできます。

<a name="services-and-config"></a>
<!-- ### Async features, services, and config -->
### Async features, services, and config

<!-- A `#[flag]` function may be `async` and return a `laravel::Result`, allowing it to query the database or external services. For example, this flag enables a new editor for authors with at least ten published posts: -->
`#[flag]` 関数は `async` にでき、`laravel::Result` を返せるため、データベースや外部サービスに問い合わせられます。次のフラグは、公開済み記事が 10 件以上ある著者に新しいエディターを有効化します。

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
関数がエラーを返すと、何も保存せずにそのエラーを伝播し、次のチェックで関数を再び呼び出します。

<!-- After the scope parameter, a flag function may also accept `Inject<T>` [services](container.md#in-handlers) and `Section<T>` [config sections](configuration.md#your-own-config-sections) in any order. Laravel resolves these only when the function runs on a scope's first check, so changing configuration later does not alter already-stored values. -->
スコープ引数の後には、`Inject<T>` の [services](container.md#in-handlers) と `Section<T>` の [config sections](configuration.md#your-own-config-sections) を任意の順序で受け取れます。Laravel がこれらを解決するのは、スコープの初回チェックで関数を実行するときだけです。そのため、後から設定を変えても保存済みの値は変わりません。

<a name="rich-values"></a>
<!-- ## Rich values -->
## Rich values

<!-- Not every feature is a simple boolean. For multi-variant experiments (testing three colors for a "Buy now" button, for example), return `Option<T>` where `Some(value)` is active with that variant and `None` is inactive. The value type must implement `Serialize`, `Deserialize`, and `Clone`: -->
すべての機能が単純な真偽値で表されるわけではありません。複数のバリエーションを使う実験（たとえば、「今すぐ購入」ボタンで3色をテストする場合）では、`Option<T>` を返します。`Some(value)` はそのバリエーションで有効、`None` は無効を表します。値の型は `Serialize`、`Deserialize`、`Clone` を実装する必要があります。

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
Laravel はリッチな値を JSON（`"seafoam-green"`）として保存します。保存された値を期待される型にデシリアライズできなくなった場合（たとえば、列挙型のバリアントを削除した後）、Laravel はフラグ関数を再実行し、新しい結果を保存します。

<a name="checking-features"></a>
<!-- ## Checking features -->
## Checking features

<!-- Every check pairs a feature with a scope, like a user or a team. Call `.features()` on the scope (provided by the `HasFeatures` trait in the prelude), then call `active` or `value`. -->
各チェックでは、機能をユーザーやチームなどのスコープと組み合わせます。スコープに対して `.features()`（prelude 内の `HasFeatures` トレイトが提供）を呼び出し、続いて `active` または `value` を呼び出します。

<a name="users"></a>
<!-- ### Users -->
### Users

<!-- User models support `.features()` automatically. In a handler, extract `Authenticated<User>` and call `active`: -->
ユーザーモデルは `.features()` を自動的にサポートします。ハンドラーで `Authenticated<User>` を抽出し、`active` を呼び出します。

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
`bool` や [rich value](#rich-values) など、フラグ関数が返した型付きの結果を取得するには `value` を使います。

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
Laravel は解決した各値を現在のリクエストが終了するまでメモリにキャッシュします。同じユーザーの同じ機能を複数回チェックしても、ストアへの問い合わせは一度だけです。次のリクエストでは再びストアから読み取ります。

<a name="teams-and-other-scopes"></a>
<!-- ### Teams and other scopes -->
### Teams and other scopes

<!-- To scope a feature to an entire team, such as a new billing page that every team member should see together, implement `HasFeatures` on your `Team` model. `feature_key` returns the stable identifier Laravel uses to store that team's values: -->
チーム全員で使う新しい課金ページなど、機能をチーム全体に適用するには `Team` モデルに `HasFeatures` を実装します。`feature_key` は、Laravel がそのチームの値を保存するための安定した識別子を返します。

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
`"Team"` のような、短く、将来も変更しないスコープ種別を使ってください。スコープ種別を変更すると、その型について以前に保存された値は関連付けを失います。

<!-- A team-scoped flag function takes `&Team`. For example, this flag enables a new billing page for teams with 50 or more seats plus 1% of smaller teams: -->
チームをスコープとするフラグ関数は `&Team` を受け取ります。たとえば、このフラグは、シート数が 50 以上のチームに加え、それより小規模なチームの 1% に対して、新しい請求ページを有効にします。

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
読み込んだ `Team` で機能を直接チェックします。

```rust
if team.features().active(features::billing_v2).await? {
    return Ok(Redirect::to("/billing/v2").into_response());
}
```

<!-- Each flag is typed to its scope, so checking a team feature on a `User` fails to compile. -->
各フラグはそのスコープに対応する型を持つため、`User` でチーム向け機能をチェックするとコンパイルに失敗します。

<a name="guests"></a>
<!-- ### Guests -->
### Guests

<!-- Flags that take `&User` evaluate to inactive for guests without running the function. To evaluate a flag for guests as well, accept `Option<&User>`. Laravel passes `None` for guests, and all guests share a single stored value: -->
`&User` を受け取るフラグは、ゲストに対しては関数を実行せず無効と評価します。ゲストも評価する場合は `Option<&User>` を受け取ってください。Laravel はゲストには `None` を渡し、すべてのゲストで一つの保存値を共有します。

```rust
use laravel::feature::flag;

use crate::models::User;

#[flag]
pub fn holiday_banner(user: Option<&User>) -> bool {
    user.is_none_or(|user| !user.is_staff)
}
```

<!-- In handlers accessible to both signed-in users and guests, extract `Auth<User>` and call `.features()` directly on the `Option<User>` returned by `auth.user()` (when `None`, Laravel evaluates the flag for a guest): -->
ログインユーザーとゲストの両方がアクセスするハンドラーでは、`Auth<User>` を抽出し、`auth.user()` が返す `Option<User>` に対して直接 `.features()` を呼び出します。`None` の場合、Laravel はゲストとして評価します。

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
`Option<User>` なしでゲストスコープを直接チェック・更新するには、`feature::guest::<User>()` を呼び出します。

<a name="application-wide-features"></a>
<!-- ### Application-wide features -->
### Application-wide features

<!-- When a feature has a single value for everyone (a scheduled maintenance banner, for example), define a `#[flag]` function with no scope parameter: -->
機能がすべてのユーザーに対して単一の値を持つ場合（定期メンテナンスのバナーなど）は、スコープパラメーターを持たない `#[flag]` 関数を定義します。

```rust
use laravel::feature::flag;

#[flag]
pub fn maintenance_banner() -> bool {
    false
}
```

<!-- Check and update application-wide features using the top-level functions in `laravel::feature`: -->
`laravel::feature` のトップレベル関数で、アプリケーション全体の機能をチェック・更新します。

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
機能が有効なユーザーだけにルートを制限するには、`RequireFeature` ミドルウェアを付けます。機能が無効な場合、Laravel は `400 Bad Request` を返します。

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
複数の機能を必須にするには、機能ごとに `RequireFeature` を一つずつ付けます。無効時に独自のレスポンスを返すには、ハンドラーを指定して `.otherwise(..)` をチェーンします。

```rust
route
    .get("/servers", servers::index)
    .middleware(
        RequireFeature::new(features::new_api)
            .otherwise(async || Redirect::to("/upgrade")),
    );
```

<!-- `RequireFeature` supports user features and application-wide features. For team-scoped features, write custom [middleware](middleware.md) that resolves the team and calls `team.features().active(..)`. -->
`RequireFeature` はユーザー機能とアプリケーション全体の機能をサポートします。チームスコープの機能には、チームを解決して `team.features().active(..)` を呼ぶ独自の [middleware](middleware.md) を作成してください。

<a name="sharing-features-with-pages"></a>
<!-- ### Sharing features with pages -->
### Sharing features with pages

<!-- Frontend pages frequently need feature flags to show or hide UI elements. Calling `.all()` returns every feature defined for that scope type as a JSON object keyed by stored name, with inactive flags set to `false` and rich values serialized to JSON: -->
フロントエンドでは、UI 要素の表示・非表示に機能フラグをよく使います。`.all()` は、そのスコープ型に定義された全機能を保存名をキーとする JSON オブジェクトで返します。無効なフラグは `false`、複合的な値は JSON にシリアライズされます。

```json
{ "new_api": true, "purchase-button": "seafoam-green", "holiday_banner": false }
```

<!-- In an [Inertia](inertia.md) application, share this object from your middleware's [`share`](inertia.md#shared-data) method so every page receives it: -->
[Inertia](inertia.md) アプリケーションでは、ミドルウェアの [`share`](inertia.md#shared-data) メソッドでこのオブジェクトを共有し、全ページが受け取れるようにします。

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
サーバーレンダリングの [templates](templates.md) では、`src/app.rs` の `web` ミドルウェアグループに `ShareFeatures` を追加します。

```rust
use laravel::feature::ShareFeatures;

.with_middleware(|middleware, _| {
    middleware.web(|web| {
        web.append(ShareFeatures::<User>::new());
    });
})
```

<!-- Templates can then call `feature(name)` with a flag's stored name. Passing an undefined flag name fails template rendering: -->
これでテンプレートから、フラグの保存名で `feature(name)` を呼べます。未定義のフラグ名を渡すとテンプレートのレンダリングに失敗します。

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
> UI でリンクやボタンを非表示にしても、その背後にあるルートは保護されません。必ずルートのハンドラーで機能をチェックするか、[`RequireFeature`](#middleware) でルートを保護してください。

<a name="eager-loading"></a>
<!-- ### Eager loading -->
### Eager loading

<!-- When rendering a list of scopes (like a table of teams) and checking a feature on each, querying one by one causes an N+1 lookup against the store. Call `feature::load` before the loop to fetch every scope's value in a single query: -->
スコープの一覧（チームのテーブルなど）をレンダリングし、それぞれの機能をチェックする際に、1 件ずつクエリを実行すると、ストアに対して N+1 の検索が発生します。ループの前に `feature::load` を呼び出して、すべてのスコープの値を単一のクエリで取得します。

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
ハンドラー、コマンド、ジョブから、スコープの保存値をプログラムで更新できます。たとえば、顧客に機能への早期アクセスを付与できます。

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
ブール値のフラグには `activate` を、リッチな値を持つフラグには `activate_with` を使用します。`forget` を呼び出すと保存された行が削除されるため、次回のチェック時にフラグ関数が再実行されます。アプリケーション全体の機能には、`feature::deactivate(features::maintenance_banner).await?` などの対応するトップレベル関数を呼び出します。

<a name="every-scope-at-once"></a>
<!-- ### Every scope at once -->
### Every scope at once

<!-- Once a feature is ready for general release or an experiment has a winner, call `feature::everyone()` to update every stored entry for that flag at once: -->
機能を一般公開する準備ができた場合や実験の勝者が決まった場合は、`feature::everyone()` でそのフラグの全保存エントリーを一度に更新します。

```rust
use laravel::feature;

use crate::features::{self, ButtonColor};

feature::everyone().activate(features::new_api).await?;

feature::everyone()
    .activate_with(features::purchase_button, ButtonColor::SeafoamGreen)
    .await?;
```

<!-- `activate`, `activate_with`, and `deactivate` only modify entries already stored in the database. Users who have never been checked will still receive the flag function's result on their first check, so update the function as well when finalizing a rollout. Calling `forget` deletes every stored entry so all scopes re-evaluate the function on their next check. -->
`activate`、`activate_with`、`deactivate` は、データベースに保存済みのエントリーだけを変更します。まだチェックしたことのないユーザーは初回にフラグ関数の結果を受け取るため、公開を確定する際には関数も更新してください。`forget` は全保存エントリーを削除し、すべてのスコープで次のチェック時に関数を再評価します。

<a name="purging-features"></a>
<!-- ### Purging features -->
### Purging features

<!-- Use the `feature:purge` command to delete stored feature rows from the store. Purging a feature that is still defined in your code causes it to be re-computed from its `#[flag]` function on the next check, while purging a removed feature cleans up its old rows: -->
`feature:purge` コマンドでストア内の機能行を削除できます。コードにまだ定義されている機能を削除すると、次のチェックで `#[flag]` 関数から再計算されます。削除済みの機能をパージすると、その古い行が整理されます。

```shell
laravel feature:purge new_api purchase-button
```

<!-- Running `feature:purge` with no names purges all stored features so every defined flag is re-evaluated. Pass `--except` to keep specific names, or pass `--except-defined` (for example, during deployment) to purge only flags that are no longer defined in your application: -->
名前を指定せずに `feature:purge` を実行すると、全保存機能が削除され、定義済みの全フラグが再評価されます。特定の名前を保持するには `--except` を、デプロイ時などにアプリケーションで未定義になったフラグだけを削除するには `--except-defined` を指定します。

```shell
laravel feature:purge --except-defined
```

<a name="flags-by-name"></a>
<!-- ## Flags by name -->
## Flags by name

<!-- An admin dashboard or API receives flag names as strings rather than compile-time `#[flag]` types. Call `feature::find` to look up a flag by its stored name as an `AnyFlag` (returning `None` if undefined). Every check and mutation method accepts `AnyFlag`, with rich values passed as JSON. -->
管理ダッシュボードや API は、コンパイル時の `#[flag]` 型ではなく文字列としてフラグ名を受け取ります。`feature::find` は保存名からフラグを検索し `AnyFlag` を返します。未定義の場合は `None` です。すべてのチェック・変更メソッドは `AnyFlag` を受け取り、複合値は JSON で渡します。

<!-- For example, this handler updates a flag for a user at `PUT /admin/users/{user}/flags` (protect the route with admin [authorization](authorization.md)): -->
たとえば、次のハンドラーは `PUT /admin/users/{user}/flags` でユーザーのフラグを更新します。ルートは管理者の [authorization](authorization.md) で保護してください。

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
JSON値は、フラグが想定する型（`bool`フラグの場合は`true`、`ButtonColor::SeafoamGreen`の場合は`"seafoam-green"`）にデシリアライズできる必要があります。無効なJSON値の場合、ストアを変更せずに、フラグ名を示す`422`レスポンスが返されます。アプリケーションで定義されているすべてのフラグを一覧表示するには、`feature::defined()`を呼び出します。

<a name="custom-stores"></a>
<!-- ## Custom stores -->
## Custom stores

<!-- To persist feature flags in another backend, such as Redis or an external feature-flag service, implement `laravel::feature::FeatureStore`. Values are passed as JSON strings keyed by feature name and scope: -->
Redis や外部の機能フラグサービスなど、別のバックエンドに永続化するには `laravel::feature::FeatureStore` を実装します。値は機能名とスコープをキーとした JSON 文字列として渡されます。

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
`add` は、同時に行われる初回チェックで同じ値が得られるように、チェックと挿入をアトミックに実行する必要があります（たとえば、一意キーの競合を無視する挿入）。リモートの機能フラグサービスを利用するストアは、`defined_for` を実装して、Rust で宣言されていないフラグを公開することもできます。呼び出し側は、`user.features().find(name)` を通じてこれらのフラグを検索できます。

<!-- Register your custom store in `src/app.rs` inside `with_services`, then select it with `FEATURE_STORE=redis`: -->
`src/app.rs` の `with_services` 内でカスタムストアを登録し、`FEATURE_STORE=redis` で選択します。

```rust
Application::configure()
    .with_services(|app| {
        app.features()
            .extend("redis", |_app| async { Ok(RedisFeatureStore) });
    })
```

<!-- Packages can register custom stores inside their [service provider's](packages.md#service-providers) `register` method via `app.features().extend(..)`. -->
パッケージは [service provider's](packages.md#service-providers) の `register` メソッド内で、`app.features().extend(..)` を使ってカスタムストアを登録できます。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` store by default, and each test runs with an isolated application starting from an empty store, so no `features` table is required. -->
テストはデフォルトで `memory` ストアを使い、それぞれ空のストアを持つ独立したアプリケーションで実行されるため、`features` テーブルは不要です。

<!-- Use `feature::fake` to pin a feature's value across all scopes for the remainder of the test: -->
`feature::fake` で、テスト終了まで全スコープにわたって機能の値を固定できます。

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
スコープごとに異なる値を返すには、フラグのスコープパラメーター（`&User`）を受け取るクロージャーを指定して `feature::fake_using` を呼び出します。

```rust
feature::fake_using(features::new_api, |user| user.id == 1);
```

<!-- For features using a [lottery](lottery.md#testing), you can call `Lottery::always_win()` or `Lottery::always_lose()`. In HTTP tests where a specific flag matters, prefer `feature::fake` over `Lottery::fix`, because session garbage collection and `ShareFeatures` may consume fixed lottery draws before your handler runs. -->
[lottery](lottery.md#testing) を使う機能では `Lottery::always_win()` や `Lottery::always_lose()` を呼べます。特定のフラグが重要な HTTP テストでは、`Lottery::fix` より `feature::fake` を優先してください。ハンドラー実行前にセッションのガベージコレクションや `ShareFeatures` が固定抽選を消費する可能性があるためです。
