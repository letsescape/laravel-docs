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
フィーチャーフラグを使うと、すべてのユーザーに公開する前にコードをリリースできます。新しいAPIを、まずはスタッフ向けに、次に顧客100人につき1人向けに、そして全員向けに、各段階でデプロイすることなく有効にできます。また、「今すぐ購入」ボタンを3色のうちいずれかの色で各ユーザーに表示し、最も売上につながる色を残すこともできます。

<!-- In Laravel, a feature is a function that decides the feature's first value for a user, a team, or the whole application. Laravel stores that value, so the user gets the same answer on every later request until you change it. -->
Laravelでは、フィーチャーは、ユーザー、チーム、またはアプリケーション全体に対するフィーチャーの最初の値を決定する関数です。Laravelはその値を保存するため、値を変更するまで、ユーザーはそれ以降のすべてのリクエストで同じ結果を受け取ります。

<a name="storage"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel stores feature values in your database, so every server agrees on each user's value and the values survive deploys. These environment variables choose where the values go: -->
デフォルトでは、Laravelはフィーチャーの値をデータベースに保存するため、各ユーザーの値はすべてのサーバーで一致し、デプロイ後も保持されます。以下の環境変数で、値の保存先を選択します。

<!--
| Variable | Default | Meaning |
| --- | --- | --- |
| `FEATURE_STORE` | `database` | `database`, `memory`, or the name of a [custom store](#custom-stores) |
| `DB_FEATURE_CONNECTION` | the default connection | The `database` store's connection |
| `DB_FEATURE_TABLE` | `features` | The `database` store's table |
-->
| 変数 | デフォルト | 意味 |
| --- | --- | --- |
| `FEATURE_STORE` | `database` | `database`、`memory`、または[custom store](#custom-stores)の名前 |
| `DB_FEATURE_CONNECTION` | デフォルトの接続 | `database`ストアの接続 |
| `DB_FEATURE_TABLE` | `features` | `database`ストアのテーブル |

<!-- The `memory` store keeps values in each process's memory and loses them when the process stops. Use it for local work and tests. It's also the default when your application doesn't use a database. -->
`memory`ストアは各プロセスのメモリに値を保持し、プロセスが停止すると値は失われます。ローカルでの作業やテストに使用してください。アプリケーションがデータベースを使用しない場合のデフォルトでもあります。

<a name="the-features-table"></a>
<!-- ### The features table -->
### The features table

<!-- The `database` store needs a table, and Laravel doesn't create it for you. Create it in a [migration](migrations.md): -->
`database`ストアにはテーブルが必要ですが、Laravelは自動では作成しません。[migration](migrations.md)で作成してください。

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
`name`と`scope`のユニークインデックスを維持してください。2つのリクエストが同じユーザーの機能を同時にチェックするとき、このインデックスによって両方が同じ値を使用するようになります。

<a name="defining-features"></a>
<!-- ## Defining features -->
## Defining features

<!-- To define a feature, mark a function with `#[flag]`. Laravel finds every `#[flag]` function, so you don't register them, and you may keep your features together in `src/features.rs`. The function takes the scope it decides for, usually your `User`, and returns whether the feature is active. This feature rolls a new API out to staff, then to one customer in a hundred: -->
機能を定義するには、関数に`#[flag]`を付けます。Laravelはすべての`#[flag]`関数を検出するため、登録する必要はなく、機能を`src/features.rs`にまとめて配置できます。関数は判定対象のスコープ（通常は`User`）を受け取り、機能が有効かどうかを返します。この機能は、新しいAPIをスタッフに、次いで顧客100人に1人に展開します。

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
この関数は、各ユーザーについて、そのユーザーの機能が初めてチェックされたときに1回実行され、Laravelが戻り値を保存します。それ以降のチェックでは関数を実行せずに保存済みの値を読み取るため、各ユーザーは[lottery](lottery.md)の抽選を1回受け、その結果を保持します。

<!-- `#[flag]` turns the function into a unit struct of the same name, and you pass that struct when you check the feature. A misspelled feature doesn't compile. -->
`#[flag]`は関数を同名のユニット構造体に変換し、機能をチェックするときにはその構造体を渡します。機能名のスペルを間違えるとコンパイルできません。

<!--
> [!NOTE]
> Because the struct takes the function's name, `let new_api = user.features().active(new_api).await?` doesn't compile. Rust reads the `new_api` after `let` as the struct. Import the module instead, and write `features::new_api`.
-->
> [!NOTE]
> 構造体が関数の名前を引き継ぐため、`let new_api = user.features().active(new_api).await?`はコンパイルできません。Rustは`let`の後の`new_api`を構造体として解釈します。代わりにモジュールをインポートし、`features::new_api`と記述してください。

<a name="stored-names"></a>
<!-- ### Stored names -->
### Stored names

<!-- Laravel stores each value under the feature's name, which is the function's name unless you pass `name`. Renaming the function would lose every stored value, so when you rename one, keep its old name: -->
Laravelは各値を機能名に紐付けて保存します。`name`を渡さない限り、機能名は関数名になります。関数名を変更すると保存済みの値がすべて失われるため、名前を変更するときは元の名前を保持してください。

```rust
use laravel::feature::flag;

#[flag(name = "new_api")]
pub fn new_servers_api(user: &User) -> bool {
    user.is_staff
}
```

<!-- You may also use `name` to choose a name for your templates and admin pages, such as `purchase-button`. -->
`name`を使って、`purchase-button`など、テンプレートや管理ページ用の名前を選ぶこともできます。

<a name="services-and-config"></a>
<a name="asynchronous-features"></a>
<!-- ### Async features, services, and config -->
### Async features, services, and config

<!-- A feature's function may be async and return a `laravel::Result`, so it may query the database. This feature gives the new editor to authors with ten published posts: -->
フィーチャーの関数は非同期にして`laravel::Result`を返すことができるため、データベースにクエリを実行できます。このフィーチャーは、公開済みの投稿が10件ある著者に新しいエディターを提供します。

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
関数が失敗すると、そのエラーによってチェックも失敗し、何も保存されず、次のチェックで関数が再び実行されます。

<!-- After the scope, the function may also take `Inject<T>` [services](container.md#in-handlers) and `Section<T>` [config sections](configuration.md#your-own-config-sections), in any order. Laravel resolves them only when the function runs, on a scope's first check, so a stored value doesn't change when the config does. To follow the config on every check, read it in a [before hook](#before-hooks). -->
関数はスコープの後に、`Inject<T>`の[services](container.md#in-handlers)と`Section<T>`の[config sections](configuration.md#your-own-config-sections)を任意の順序で受け取ることもできます。Laravelがこれらを解決するのは、スコープの最初のチェックで関数が実行されるときだけなので、設定が変わっても保存済みの値は変わりません。チェックのたびに設定に従うには、[before hook](#before-hooks)で設定を読み取ってください。

<a name="rich-values"></a>
<!-- ## Rich values -->
## Rich values

<!-- Not every feature is on or off. Say you're testing three colors for your "Buy now" button. Each user should see one color, and keep seeing it. Return `Option<T>` from the function, where `Some` is active with a value and `None` is inactive. The value's type must implement `Serialize`, `Deserialize`, and `Clone`: -->
すべてのフィーチャーがオンかオフのどちらかとは限りません。「今すぐ購入」ボタンで3色をテストするとします。各ユーザーには1つの色を表示し、その後も同じ色を表示し続ける必要があります。関数から`Option<T>`を返してください。`Some`は値を持つ有効な状態、`None`は無効な状態を表します。値の型は`Serialize`、`Deserialize`、`Clone`を実装する必要があります。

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
Laravelは、`"seafoam-green"`などのJSONとして値を保存します。列挙型のバリアントを削除した場合など、保存済みの値が型に適合しなくなると、Laravelは関数を再び実行し、新しい値を保存します。

<a name="checking-features"></a>
<!-- ## Checking features -->
## Checking features

<!-- Every check names a feature and a scope, which is the user, team, or other value that the feature decides for. Call the scope's `features` method, then `active` or `value`. The `features` method comes from the `HasFeatures` trait, which the prelude imports. -->
各チェックでは、フィーチャーとスコープを指定します。スコープは、そのフィーチャーが判定対象とするユーザー、チーム、またはその他の値です。スコープの`features`メソッドを呼び出し、続いて`active`または`value`を呼び出してください。`features`メソッドは、preludeがインポートする`HasFeatures`トレイトによって提供されます。

<a name="users"></a>
<!-- ### Users -->
### Users

<!-- Features work on your user type without any setup. To check a feature in a handler, take the logged-in user as an `Authenticated<User>` argument and call `active`: -->
フィーチャーは、設定なしでユーザー型で動作します。ハンドラー内でフィーチャーをチェックするには、ログイン中のユーザーを`Authenticated<User>`引数として受け取り、`active`を呼び出します。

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
`value` は、関数が返した値である `bool` または [rich value](#rich-values) を返します。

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
Laravel はリクエストの残りの処理中、各値を記憶するため、1 人のユーザーについて同じ機能を 2 回確認しても、ストアの読み取りは 1 回だけで、どちらも同じ結果になります。次のリクエストでは、ストアを再度読み取ります。

<a name="teams-and-other-scopes"></a>
<!-- ### Teams and other scopes -->
### Teams and other scopes

<!-- Some features belong to a whole team, such as a new billing page that every member of a team should see at once. To check features for a team, implement `HasFeatures` for your `Team` model. `feature_key` returns the key that Laravel stores the team's values under: -->
チームの全メンバーに一斉に表示する新しい請求ページなど、チーム全体に属する機能もあります。チームの機能を確認するには、`Team` モデルに `HasFeatures` を実装します。`feature_key` は、Laravel がチームの値を保存する際に使用するキーを返します。

```rust
use laravel::feature::{HasFeatures, ScopeKey};

impl HasFeatures for Team {
    fn feature_key(&self) -> ScopeKey {
        ScopeKey::new("Team", self.id)
    }
}
```

<!-- Use a short kind that never changes, such as `"Team"`. Changing the key loses every stored value of the type. -->
`"Team"` のように、変更されることのない短い種別を使用してください。キーを変更すると、その型の保存済みの値がすべて失われます。

<!-- A team feature's function takes `&Team`. This one gives the new billing page to every team with 50 seats or more, and to one smaller team in a hundred: -->
チーム機能の関数は `&Team` を受け取ります。この関数は、シート数が 50 以上のすべてのチームと、それより小さいチームの 100 チームに 1 チームに、新しい請求ページを提供します。

```rust
use laravel::feature::flag;
use laravel::lottery::Lottery;

#[flag]
pub fn billing_v2(team: &Team) -> bool {
    team.seats >= 50 || Lottery::odds(1, 100).draw()
}
```

<!-- Then check the feature on a team, such as one your handler loaded: -->
次に、ハンドラーが読み込んだチームなどを対象に、機能を確認します。

```rust
if team.features().active(features::billing_v2).await? {
    return Ok(Redirect::to("/billing/v2").into_response());
}
```

<!-- Each feature checks one scope type, so checking a team feature on a user doesn't compile. -->
各機能が確認するスコープの型は 1 つなので、ユーザーに対してチーム機能を確認するコードはコンパイルできません。

<a name="guests"></a>
<!-- ### Guests -->
### Guests

<!-- A feature whose function takes `&User` is inactive for guests, and its function doesn't run. To decide for guests too, take `Option<&User>`. The function then runs with `None` for a guest, and every guest shares one stored value: -->
関数が `&User` を受け取る機能はゲストに対しては無効で、関数も実行されません。ゲストに対しても判定するには、`Option<&User>` を受け取るようにします。そうすると、ゲストの場合は `None` で関数が実行され、すべてのゲストが 1 つの保存済みの値を共有します。

```rust
use laravel::feature::flag;

#[flag]
pub fn holiday_banner(user: Option<&User>) -> bool {
    user.is_none_or(|user| !user.is_staff)
}
```

<!-- On a page that guests may also see, take `Auth<User>`. For a guest, check features with `feature::guest::<User>()`: -->
ゲストも閲覧できるページでは、`Auth<User>`を受け取ります。ゲストの場合は、`feature::guest::<User>()`でフィーチャーを確認します:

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
定期メンテナンスを告知するバナーなど、すべてのユーザーで値が共通のフィーチャーもあります。スコープを持たない関数は、アプリケーション全体で共通の値を決定します:

```rust
use laravel::feature::flag;

#[flag]
pub fn maintenance_banner() -> bool {
    false
}
```

<!-- Check and change application-wide features with the functions in `laravel::feature`: -->
`laravel::feature`の関数を使って、アプリケーション全体のフィーチャーを確認・変更します:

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
フィーチャーを持たないユーザーがルートにアクセスできないようにするには、ルートファイルに`EnsureFeatureIsActive`ミドルウェアを追加します。リクエストのユーザーがそのフィーチャーを持たない場合、`400 Bad Request`で応答します:

```rust
use laravel::feature::EnsureFeatureIsActive;
use laravel::prelude::*;

use crate::features;

pub fn routes(route: &mut Router) {
    route.get("/api/servers", servers::index).middleware(EnsureFeatureIsActive::new(features::new_api));
}
```

<!-- To require several features, add one `EnsureFeatureIsActive` for each. To respond some other way, pass a handler to `otherwise`. It runs instead of the route's handler: -->
複数のフィーチャーを必須にするには、それぞれに`EnsureFeatureIsActive`を1つ追加します。別の方法で応答するには、`otherwise`にハンドラーを渡します。このハンドラーは、ルートのハンドラーの代わりに実行されます:

```rust
route
    .get("/servers", servers::index)
    .middleware(EnsureFeatureIsActive::new(features::new_api).otherwise(async || Redirect::to("/upgrade")));
```

<!-- The middleware checks user features and application-wide features. For a team feature, write your own [middleware](middleware.md) that finds the team and calls `team.features().active(..)`. -->
このミドルウェアは、ユーザーのフィーチャーとアプリケーション全体のフィーチャーを確認します。チームのフィーチャーの場合は、チームを見つけて`team.features().active(..)`を呼び出す独自の[middleware](middleware.md)を作成してください。

<a name="sharing-features-with-pages"></a>
<!-- ### Sharing features with pages -->
### Sharing features with pages

<!-- Your pages often need features too, to show a link or pick a button's color. `all` returns the value of every feature of the scope's type, as a JSON object keyed by stored name. Inactive features are `false`, and rich values are their JSON: -->
ページでも、リンクの表示やボタンの色の選択のために、フィーチャーが必要になることがよくあります。`all`は、そのスコープの型に属するすべてのフィーチャーの値を、保存された名前をキーとするJSONオブジェクトとして返します。無効なフィーチャーは`false`になり、リッチな値はそのJSON表現になります:

```json
{ "new_api": true, "purchase-button": "seafoam-green", "holiday_banner": false }
```

<!-- With [Inertia](inertia.md), return the object from your middleware's [`share`](inertia.md#shared-data) method, so every page receives it: -->
[Inertia](inertia.md)では、すべてのページがそのオブジェクトを受け取れるように、ミドルウェアの[`share`](inertia.md#shared-data)メソッドから返します:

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
[templates](templates.md)の場合は、`src/app.rs`の`web`グループに`ShareFeatures`ミドルウェアを追加します:

```rust
use laravel::feature::ShareFeatures;

.with_middleware(|middleware, _| {
    middleware.web(|web| {
        web.append(ShareFeatures::<User>::new());
    });
})
```

<!-- Templates then check features with `feature(name)`, which takes the stored name and returns the value that `all` lists. A name your application doesn't define fails the render: -->
テンプレートでは、`feature(name)`を使って機能をチェックできます。これは保存された名前を受け取り、`all`に記載されている値を返します。アプリケーションで定義されていない名前を指定すると、レンダリングが失敗します:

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
> リンクを非表示にしても、リンク先のページは保護されません。そのページのハンドラでも機能をチェックするか、そのルートに[`EnsureFeatureIsActive`](#middleware)を指定してください。

<a name="eager-loading"></a>
<!-- ### Eager loading -->
### Eager loading

<!-- A page that lists many teams and checks a feature for each would query the store once per team. To read every team's value in one query, call `feature::load` before the loop: -->
多数のチームを一覧表示し、各チームの機能をチェックするページでは、チームごとにストアへのクエリが1回実行されます。すべてのチームの値を1回のクエリで読み取るには、ループの前に`feature::load`を呼び出します:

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
新しいチェックアウトの段階的な公開中にバグが見つかったとします。修正中はスタッフ以外の全員に対して非表示にし、修正後は各ユーザーに保存済みの値を再び適用したい場合、beforeフックで実現できます。このフックは、チェックのたびにLaravelが保存済みの値を読み取る前に実行されるため、保存済みの値を変更せずに、その値をオーバーライドできます。

<!-- This hook reads a config section in `src/config/services.rs`. While `CHECKOUT_PAUSED` is `true`, only staff see the new checkout: -->
このフックは`src/config/services.rs`内の設定セクションを読み取ります。`CHECKOUT_PAUSED`が`true`の間は、スタッフだけに新しいチェックアウトが表示されます:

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
このフックは機能のスコープを受け取り、機能の値を`Option`で返します。`Some`は今回のチェックで使う値であり、ストアは元の値を保持します。`None`では保存済みの値に判断を委ねるため、`CHECKOUT_PAUSED`の設定を解除すると、すべてのユーザーに保存済みの値が再び適用されます。このフックはチェックのたびに実行されるため、非同期ではなく通常の関数です。

<a name="updating-values"></a>
<!-- ## Updating values -->
## Updating values

<!-- Sometimes you'll change a stored value yourself, such as to give a customer the new API early when they ask for it. These methods change a scope's stored value, in a handler, a command, or anywhere else your application runs: -->
顧客からの要望に応じて新しいAPIを早期に利用できるようにする場合など、保存済みの値を自分で変更することもあります。これらのメソッドは、ハンドラやコマンドなど、アプリケーションが実行されるどこからでも、スコープの保存済みの値を変更できます:

```rust
use crate::features::{self, ButtonColor};

user.features().activate(features::new_api).await?;
user.features().activate_with(features::purchase_button, ButtonColor::TartOrange).await?;
user.features().deactivate(features::new_api).await?;
user.features().forget(features::purchase_button).await?;
```

<!-- `activate` works for features that return `bool`, and `activate_with` for features that return `Option<T>`. `forget` deletes the stored value, so the next check runs the function again. For application-wide features, call the functions of the same names, such as `feature::deactivate(features::maintenance_banner).await?`. -->
`activate` は `bool` を返す機能に、`activate_with` は `Option<T>` を返す機能に使用できます。`forget` は保存された値を削除するため、次のチェックでは関数が再実行されます。アプリケーション全体の機能には、`feature::deactivate(features::maintenance_banner).await?` などの同名の関数を呼び出します。

<a name="every-scope-at-once"></a>
<!-- ### Every scope at once -->
### Every scope at once

<!-- Once you trust the new API, or you've picked the button color that sells best, you may update every user at once. `feature::everyone()` changes every stored value of a feature: -->
新しい API を信頼できるようになったら、または最も売上につながるボタンの色を選んだら、すべてのユーザーを一度に更新できます。`feature::everyone()` は、機能の保存された値をすべて変更します:

```rust
use laravel::feature;

feature::everyone().activate(features::new_api).await?;

feature::everyone().activate_with(features::purchase_button, ButtonColor::SeafoamGreen).await?;
```

<!-- `activate`, `activate_with`, and `deactivate` change only the values already stored. A user who hasn't been checked yet still gets the function's value on their first check, so when a rollout is final, change the function too. `forget` deletes every stored value, so every user gets the function's value on their next check. -->
`activate`、`activate_with`、`deactivate` は、すでに保存されている値のみを変更します。まだチェックされていないユーザーには、初回のチェックで引き続き関数の値が適用されるため、ロールアウトが確定したら関数も変更してください。`forget` は保存された値をすべて削除するため、すべてのユーザーに次のチェックで関数の値が適用されます。

<a name="purging-features"></a>
<!-- ### Purging features -->
### Purging features

<!-- When you remove a feature from your code, its values stay in the store. The `feature:purge` command deletes them by name, so you may run it as part of a deploy: -->
コードから機能を削除しても、その値はストアに残ります。`feature:purge` コマンドは名前を指定してそれらを削除するため、デプロイの一環として実行できます:

```shell
cargo run -- feature:purge new_api purchase-button
```

<!-- Without names, it purges every stored feature. To keep some features, pass `--except` once for each. `--except-defined` keeps every feature your application still defines, so it purges only the ones you removed: -->
名前を指定しない場合、保存されているすべての機能を削除します。一部の機能を保持するには、それぞれに対して `--except` を 1 回ずつ渡します。`--except-defined` はアプリケーションでまだ定義されているすべての機能を保持するため、削除した機能のみをストアから削除します:

```shell
cargo run -- feature:purge --except-defined
```

<a name="flags-by-name"></a>
<!-- ## Flags by name -->
## Flags by name

<!-- An admin page or API receives a flag's name as text, so it can't pass the `#[flag]` struct. `feature::find` returns the flag with that stored name as an `AnyFlag`, or `None` when your application doesn't define one. Every method that takes a feature also takes an `AnyFlag`, with values as JSON. -->
管理ページや API はフラグの名前をテキストとして受け取るため、`#[flag]` 構造体を渡せません。`feature::find` は、その保存名を持つフラグを `AnyFlag` として返し、アプリケーションで定義されていない場合は `None` を返します。機能を受け取るすべてのメソッドは `AnyFlag` も受け取り、その値は JSON で扱います。

<!-- This handler sets a flag for the user in its route, such as `PUT /admin/users/{user}/flags`. Put the route behind your admin [authorization](authorization.md): -->
このハンドラーは、`PUT /admin/users/{user}/flags` などのルート内で指定されたユーザーのフラグを設定します。このルートに管理者用の [authorization](authorization.md) を適用してください:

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
JSON は、`ButtonColor::SeafoamGreen` に対する `"seafoam-green"` のように、フラグの値の型をシリアライズした形式でなければなりません。値が適合しない場合は、フラグ名を含む `422` が返され、何も保存されません。すべてのフラグを表示するページなどで、アプリケーションが定義するすべてのフラグを一覧表示するには、`feature::defined()` を呼び出します。

<a name="custom-stores"></a>
<a name="flags-a-store-defines"></a>
<!-- ## Custom stores -->
## Custom stores

<!-- To keep values somewhere else, such as Redis, implement the `laravel::feature::FeatureStore` trait. Each value is a feature's JSON, as text, for one scope, so your store keeps the text and returns it unchanged: -->
Redis などの別の場所に値を保存するには、`laravel::feature::FeatureStore` トレイトを実装します。各値は、1 つのスコープに対するフィーチャーの JSON をテキストにしたものなので、ストアではそのテキストを保持し、変更せずに返します。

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
`add` は、一意キーの競合を無視する挿入など、1 つのアトミックな操作で確認と保存を行う必要があります。これにより、2 つのリクエストが同時にフィーチャーを確認しても、同じ値が得られます。各メソッドの説明は `FeatureStore` の Rustdoc にあります。フィーチャーフラグサービスをラップするストアでは、`defined_for` も実装して、コードで定義していないフラグを定義できます。それらのフラグは `user.features().find(name)` で検索できます。

<!-- Register the store under a name with `with_services` in `src/app.rs`, then select it with `FEATURE_STORE=redis`: -->
`src/app.rs` で `with_services` を使ってストアに名前を付けて登録し、`FEATURE_STORE=redis` で選択します。

```rust
Application::configure()
    .with_services(|app| {
        app.features().extend("redis", |_app| async { Ok(RedisFeatureStore) });
    })
```

<!-- A package registers its store the same way, in a [service provider](providers.md)'s `register` method. -->
パッケージも同じ方法で、[service provider](providers.md) の `register` メソッド内でストアを登録します。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests use the `memory` store, and each test gets its own application, so every test starts with no stored values and needs no features table. -->
テストでは `memory` ストアを使用し、各テストに専用のアプリケーションが用意されるため、どのテストも保存された値がない状態で開始され、features テーブルは必要ありません。

<!-- To control a feature's value in a test, call `feature::fake`. It pins the value for every scope, for the rest of the test: -->
テストでフィーチャーの値を制御するには、`feature::fake` を呼び出します。これにより、テストの残りの期間、すべてのスコープで値が固定されます。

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
ユーザーごとに異なる値を与えるには、クロージャを指定して `feature::fake_using` を呼び出します。クロージャは、`&User` など、フィーチャーの関数と同じ引数を受け取ります。

```rust
feature::fake_using(features::new_api, |user| user.id == 1);
```

<!-- To decide the draws in features that use a [lottery](lottery.md#testing), call `Lottery::always_win()` or `Lottery::always_lose()`. When one feature's value matters in an HTTP test, use `feature::fake` instead of `Lottery::fix`. The session middleware draws for cleanup on every web request, and `ShareFeatures` checks every feature, so they may take the draws you fixed. -->
[lottery](lottery.md#testing) を使用するフィーチャーの抽選結果を決めるには、`Lottery::always_win()` または `Lottery::always_lose()` を呼び出します。HTTP テストで 1 つのフィーチャーの値が重要な場合は、`Lottery::fix` の代わりに `feature::fake` を使用してください。セッションミドルウェアは Web リクエストごとにクリーンアップの抽選を行い、`ShareFeatures` はすべてのフィーチャーを確認するため、固定した抽選結果がそこで消費される場合があります。
