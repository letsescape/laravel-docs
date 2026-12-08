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
- [Before hooks](#before-hooks)
- [Updating values](#updating-values)
    - [Every scope at once](#every-scope-at-once)
    - [Purging features](#purging-features)
- [Flags by name](#flags-by-name)
- [Custom stores](#custom-stores)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Feature flags let you ship code before everyone sees it. You may turn a new API on for your staff first, then for one customer in a hundred, then for everyone, without a deploy at each step. You may also show each user one of three colors for your "Buy now" button and keep the one that sells best.

In Laravel, a feature is a function that decides the feature's first value for a user, a team, or the whole application. Laravel stores that value, so the user gets the same answer on every later request until you change it.

<a name="storage"></a>
## Configuration

By default, Laravel stores feature values in your database, so every server agrees on each user's value and the values survive deploys. These environment variables choose where the values go:

| Variable | Default | Meaning |
| --- | --- | --- |
| `FEATURE_STORE` | `database` | `database`, `memory`, or the name of a [custom store](#custom-stores) |
| `DB_FEATURE_CONNECTION` | the default connection | The `database` store's connection |
| `DB_FEATURE_TABLE` | `features` | The `database` store's table |

The `memory` store keeps values in each process's memory and loses them when the process stops. Use it for local work and tests. It's also the default when your application doesn't use a database.

<a name="the-features-table"></a>
### The features table

The `database` store needs a table, and Laravel doesn't create it for you. Create it in a [migration](migrations.md):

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

Keep the unique index on `name` and `scope`. When two requests check a feature for the same user at once, the index makes them agree on one value.

<a name="defining-features"></a>
## Defining features

To define a feature, mark a function with `#[flag]`. Laravel finds every `#[flag]` function, so you don't register them, and you may keep your features together in `src/features.rs`. The function takes the scope it decides for, usually your `User`, and returns whether the feature is active. This feature rolls a new API out to staff, then to one customer in a hundred:

```rust
// src/features.rs
use laravel::feature::flag;
use laravel::lottery::Lottery;

#[flag]
pub fn new_api(user: &User) -> bool {
    user.is_staff || Lottery::odds(1, 100).draw()
}
```

The function runs once for each user, on the first check of the feature for that user, and Laravel stores what it returns. Later checks read the stored value without running the function, so each user gets one [lottery](lottery.md) draw and keeps its result.

`#[flag]` turns the function into a unit struct of the same name, and you pass that struct when you check the feature. A misspelled feature doesn't compile.

> [!NOTE]
> Because the struct takes the function's name, `let new_api = user.features().active(new_api).await?` doesn't compile. Rust reads the `new_api` after `let` as the struct. Import the module instead, and write `features::new_api`.

<a name="stored-names"></a>
### Stored names

Laravel stores each value under the feature's name, which is the function's name unless you pass `name`. Renaming the function would lose every stored value, so when you rename one, keep its old name:

```rust
use laravel::feature::flag;

#[flag(name = "new_api")]
pub fn new_servers_api(user: &User) -> bool {
    user.is_staff
}
```

You may also use `name` to choose a name for your templates and admin pages, such as `purchase-button`.

<a name="services-and-config"></a>
<a name="asynchronous-features"></a>
### Async features, services, and config

A feature's function may be async and return a `laravel::Result`, so it may query the database. This feature gives the new editor to authors with ten published posts:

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

When the function fails, the check fails with its error, nothing is stored, and the next check runs the function again.

After the scope, the function may also take `Inject<T>` [services](container.md#in-handlers) and `Section<T>` [config sections](configuration.md#your-own-config-sections), in any order. Laravel resolves them only when the function runs, on a scope's first check, so a stored value doesn't change when the config does. To follow the config on every check, read it in a [before hook](#before-hooks).

<a name="rich-values"></a>
## Rich values

Not every feature is on or off. Say you're testing three colors for your "Buy now" button. Each user should see one color, and keep seeing it. Return `Option<T>` from the function, where `Some` is active with a value and `None` is inactive. The value's type must implement `Serialize`, `Deserialize`, and `Clone`:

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

Laravel stores the value as JSON, such as `"seafoam-green"`. When a stored value no longer fits the type, such as after you remove an enum variant, Laravel runs the function again and stores the new value.

<a name="checking-features"></a>
## Checking features

Every check names a feature and a scope, which is the user, team, or other value that the feature decides for. Call the scope's `features` method, then `active` or `value`. The `features` method comes from the `HasFeatures` trait, which the prelude imports.

<a name="users"></a>
### Users

Features work on your user type without any setup. To check a feature in a handler, take the logged-in user as an `Authenticated<User>` argument and call `active`:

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

`value` returns the value the function returned, which is a `bool` or a [rich value](#rich-values):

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

Laravel remembers each value for the rest of the request, so checking a feature twice for one user reads the store once and gives the same answer both times. The next request reads the store again.

<a name="teams-and-other-scopes"></a>
### Teams and other scopes

Some features belong to a whole team, such as a new billing page that every member of a team should see at once. To check features for a team, implement `HasFeatures` for your `Team` model. `feature_key` returns the key that Laravel stores the team's values under:

```rust
use laravel::feature::{HasFeatures, ScopeKey};

impl HasFeatures for Team {
    fn feature_key(&self) -> ScopeKey {
        ScopeKey::new("Team", self.id)
    }
}
```

Use a short kind that never changes, such as `"Team"`. Changing the key loses every stored value of the type.

A team feature's function takes `&Team`. This one gives the new billing page to every team with 50 seats or more, and to one smaller team in a hundred:

```rust
use laravel::feature::flag;
use laravel::lottery::Lottery;

#[flag]
pub fn billing_v2(team: &Team) -> bool {
    team.seats >= 50 || Lottery::odds(1, 100).draw()
}
```

Then check the feature on a team, such as one your handler loaded:

```rust
if team.features().active(features::billing_v2).await? {
    return Ok(Redirect::to("/billing/v2").into_response());
}
```

Each feature checks one scope type, so checking a team feature on a user doesn't compile.

<a name="guests"></a>
### Guests

A feature whose function takes `&User` is inactive for guests, and its function doesn't run. To decide for guests too, take `Option<&User>`. The function then runs with `None` for a guest, and every guest shares one stored value:

```rust
use laravel::feature::flag;

#[flag]
pub fn holiday_banner(user: Option<&User>) -> bool {
    user.is_none_or(|user| !user.is_staff)
}
```

On a page that guests may also see, take `Auth<User>`. For a guest, check features with `feature::guest::<User>()`:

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
### Application-wide features

Some features have one value for everyone, such as a banner that announces scheduled maintenance. A function without a scope decides one value for the whole application:

```rust
use laravel::feature::flag;

#[flag]
pub fn maintenance_banner() -> bool {
    false
}
```

Check and change application-wide features with the functions in `laravel::feature`:

```rust
use laravel::feature;

if feature::active(features::maintenance_banner).await? {
    // ...
}
```

<a name="middleware"></a>
### Middleware

To keep users without a feature out of a route, add the `EnsureFeatureIsActive` middleware in your route file. It responds with `400 Bad Request` when the request's user doesn't have the feature:

```rust
use laravel::feature::EnsureFeatureIsActive;
use laravel::prelude::*;

use crate::features;

pub fn routes(route: &mut Router) {
    route.get("/api/servers", servers::index).middleware(EnsureFeatureIsActive::new(features::new_api));
}
```

To require several features, add one `EnsureFeatureIsActive` for each. To respond some other way, pass a handler to `otherwise`. It runs instead of the route's handler:

```rust
route
    .get("/servers", servers::index)
    .middleware(EnsureFeatureIsActive::new(features::new_api).otherwise(async || Redirect::to("/upgrade")));
```

The middleware checks user features and application-wide features. For a team feature, write your own [middleware](middleware.md) that finds the team and calls `team.features().active(..)`.

<a name="sharing-features-with-pages"></a>
### Sharing features with pages

Your pages often need features too, to show a link or pick a button's color. `all` returns the value of every feature of the scope's type, as a JSON object keyed by stored name. Inactive features are `false`, and rich values are their JSON:

```json
{ "new_api": true, "purchase-button": "seafoam-green", "holiday_banner": false }
```

With [Inertia](inertia.md), return the object from your middleware's [`share`](inertia.md#shared-data) method, so every page receives it:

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

For [templates](templates.md), add the `ShareFeatures` middleware to the `web` group in `src/app.rs`:

```rust
use laravel::feature::ShareFeatures;

.with_middleware(|middleware, _| {
    middleware.web(|web| {
        web.append(ShareFeatures::<User>::new());
    });
})
```

Templates then check features with `feature(name)`, which takes the stored name and returns the value that `all` lists. A name your application doesn't define fails the render:

```jinja
{% if feature("new_api") %}
    <a href="/api/docs">Try the new API</a>
{% endif %}

{% if feature("purchase-button") == "tart-orange" %}
    <button class="bg-orange-500">Buy now</button>
{% endif %}
```

> [!WARNING]
> Hiding a link doesn't protect the page behind it. Check the feature in that page's handler too, or give its route [`EnsureFeatureIsActive`](#middleware).

<a name="eager-loading"></a>
### Eager loading

A page that lists many teams and checks a feature for each would query the store once per team. To read every team's value in one query, call `feature::load` before the loop:

```rust
use laravel::feature;

feature::load(features::billing_v2, &teams).await?;

for team in &teams {
    let billing = team.features().active(features::billing_v2).await?;

    // ...
}
```

<a name="before-hooks"></a>
## Before hooks

Say you find a bug in the new checkout halfway through its rollout. You want to hide it from everyone except staff while you fix it, then give each user their stored value back. A before hook does this. It runs on every check, before Laravel reads the stored value, so it can override the value without changing it.

This hook reads a config section in `src/config/services.rs`. While `CHECKOUT_PAUSED` is `true`, only staff see the new checkout:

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

The hook takes the feature's scope and returns an `Option` of the feature's value. `Some` is the value for this check, and the store keeps the value it had. `None` lets the stored value decide, so once you unset `CHECKOUT_PAUSED`, every user gets their stored value back. The hook runs on every check, so it's a plain function, not async.

<a name="updating-values"></a>
## Updating values

Sometimes you'll change a stored value yourself, such as to give a customer the new API early when they ask for it. These methods change a scope's stored value, in a handler, a command, or anywhere else your application runs:

```rust
use crate::features::{self, ButtonColor};

user.features().activate(features::new_api).await?;
user.features().activate_with(features::purchase_button, ButtonColor::TartOrange).await?;
user.features().deactivate(features::new_api).await?;
user.features().forget(features::purchase_button).await?;
```

`activate` works for features that return `bool`, and `activate_with` for features that return `Option<T>`. `forget` deletes the stored value, so the next check runs the function again. For application-wide features, call the functions of the same names, such as `feature::deactivate(features::maintenance_banner).await?`.

<a name="every-scope-at-once"></a>
### Every scope at once

Once you trust the new API, or you've picked the button color that sells best, you may update every user at once. `feature::everyone()` changes every stored value of a feature:

```rust
use laravel::feature;

feature::everyone().activate(features::new_api).await?;

feature::everyone().activate_with(features::purchase_button, ButtonColor::SeafoamGreen).await?;
```

`activate`, `activate_with`, and `deactivate` change only the values already stored. A user who hasn't been checked yet still gets the function's value on their first check, so when a rollout is final, change the function too. `forget` deletes every stored value, so every user gets the function's value on their next check.

<a name="purging-features"></a>
### Purging features

When you remove a feature from your code, its values stay in the store. The `feature:purge` command deletes them by name, so you may run it as part of a deploy:

```shell
cargo run -- feature:purge new_api purchase-button
```

Without names, it purges every stored feature. To keep some features, pass `--except` once for each. `--except-defined` keeps every feature your application still defines, so it purges only the ones you removed:

```shell
cargo run -- feature:purge --except-defined
```

<a name="flags-by-name"></a>
## Flags by name

An admin page or API receives a flag's name as text, so it can't pass the `#[flag]` struct. `feature::find` returns the flag with that stored name as an `AnyFlag`, or `None` when your application doesn't define one. Every method that takes a feature also takes an `AnyFlag`, with values as JSON.

This handler sets a flag for the user in its route, such as `PUT /admin/users/{user}/flags`. Put the route behind your admin [authorization](authorization.md):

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

The JSON must be what the flag's value type serializes to, such as `"seafoam-green"` for `ButtonColor::SeafoamGreen`. A value that doesn't fit responds with a `422` that names the flag, and nothing is stored. To list every flag your application defines, such as on a page that shows them all, call `feature::defined()`.

<a name="custom-stores"></a>
<a name="flags-a-store-defines"></a>
## Custom stores

To keep values somewhere else, such as Redis, implement the `laravel::feature::FeatureStore` trait. Each value is a feature's JSON, as text, for one scope, so your store keeps the text and returns it unchanged:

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

`add` must check and store in one atomic step, such as an insert that ignores a conflict on a unique key, so that two requests that check a feature at once agree on one value. `FeatureStore`'s Rustdoc describes each method. A store that wraps a feature flag service may also implement `defined_for`, to define flags your code doesn't. Find those flags with `user.features().find(name)`.

Register the store under a name with `with_services` in `src/app.rs`, then select it with `FEATURE_STORE=redis`:

```rust
Application::configure()
    .with_services(|app| {
        app.features().extend("redis", |_app| async { Ok(RedisFeatureStore) });
    })
```

A package registers its store the same way, in a [service provider](providers.md)'s `register` method.

<a name="testing"></a>
## Testing

Tests use the `memory` store, and each test gets its own application, so every test starts with no stored values and needs no features table.

To control a feature's value in a test, call `feature::fake`. It pins the value for every scope, for the rest of the test:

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

To give each user a different value, call `feature::fake_using` with a closure. The closure takes what the feature's function takes, such as `&User`:

```rust
feature::fake_using(features::new_api, |user| user.id == 1);
```

To decide the draws in features that use a [lottery](lottery.md#testing), call `Lottery::always_win()` or `Lottery::always_lose()`. When one feature's value matters in an HTTP test, use `feature::fake` instead of `Lottery::fix`. The session middleware draws for cleanup on every web request, and `ShareFeatures` checks every feature, so they may take the draws you fixed.
