# Lottery

- [Introduction](#introduction)
- [Drawing](#drawing)
    - [Session cleanup odds](#session-cleanup-odds)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Sometimes you want code to run on only a share of your requests, such as logging extra detail for 1 request in 100, or asking 1 visitor in 20 to fill in a feedback survey. A lottery decides whether that code runs, with odds that you choose. Laravel uses one itself to clean up expired [sessions](session.md#the-database-session-table) on 2 requests in 100.

<a name="drawing"></a>
## Drawing

Create a lottery with `Lottery::odds(wins, out_of)`, then call `draw`, which returns `true` when the draw wins. You may draw anywhere in your application, such as in a handler or middleware. This dashboard handler asks for feedback on 1 visit in 20:

```rust
use laravel::inertia::{self, Response, props};
use laravel::lottery::Lottery;
use laravel::prelude::*;

pub async fn show(user: User) -> laravel::Result<Response> {
    let survey = Lottery::odds(1, 20).draw();

    inertia::render("Dashboard", props! { user, survey })
}
```

Every call to `draw` is a new draw, so the same user sees the survey on some visits and not on others. When each user should get one draw and keep its result, such as when you roll a new feature out to 1 user in 10, draw inside a [feature flag](feature-flags.md#defining-features) instead. Laravel stores the flag's result for each user.

<a name="session-cleanup-odds"></a>
### Session cleanup odds

The session config's `lottery` field holds the odds that a request cleans up expired sessions. The default of 2 in 100 is fine for most applications. To change it, set the field in your session config file:

```rust
// src/config/session.rs
use laravel::config::session::Session;
use laravel::config::{self, Env};
use laravel::lottery::Lottery;

#[config::section]
fn session(env: &Env) -> Session {
    Session {
        lottery: Lottery::odds(1, 50),
        ..Session::from_env(env)
    }
}
```

<a name="testing"></a>
## Testing

A random result makes a test flaky, so you may decide the result of every draw in a test. This test makes every draw win, so the dashboard always asks for feedback:

```rust
use laravel::lottery::Lottery;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_dashboard_asks_for_feedback(app: Application) -> laravel::Result<()> {
    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;

    Lottery::always_win();

    app.get("/dashboard")
        .acting_as(&user)
        .await
        .assert_inertia()
        .equals("survey", true);

    Ok(())
}
```

These functions decide every draw in the test's application, including the session cleanup draw and the draws in your feature flags:

```rust
// Every draw wins, whatever its odds...
Lottery::always_win();

// Every draw loses, whatever its odds...
Lottery::always_lose();

// The next draw wins, then one loses, then draws are random again...
Lottery::fix([true, false]);

// Draws are random again...
Lottery::determine_results_normally();
```

Each test gets its own application, so one test's `always_win` doesn't change the draws in another test running in parallel.

`Lottery::fix` gives its results to the application's draws in order, whichever code makes them. In an HTTP test, the session middleware draws for cleanup before your handler runs, and middleware such as [`ShareFeatures`](feature-flags.md#sharing-features-with-pages) may draw too. To decide a handler's draw, use `always_win` or `always_lose`. To pin one feature's value, use [`feature::fake`](feature-flags.md#testing).
