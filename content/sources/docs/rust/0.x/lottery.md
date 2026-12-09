# Lottery

- [Introduction](#introduction)
- [Drawing](#drawing)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Sometimes you want code to run on only a fraction of your requests, such as logging extra diagnostics for 1 request in 100 or showing a feedback survey to 1 visitor in 20. `Lottery` decides whether an action runs based on the odds you specify. Laravel uses a lottery internally to prune expired [sessions](session.md#the-database-session-table) on 2 out of every 100 requests.

<a name="drawing"></a>
## Drawing

Define a lottery with `Lottery::odds(wins, out_of)` and call `draw()`, which returns `true` when the draw wins. You may draw anywhere in your application, such as inside a handler or middleware. For example, this dashboard handler shows a survey on 1 visit in 20:

```rust
use laravel::inertia::{self, Page, props};
use laravel::lottery::Lottery;

pub async fn show(user: User) -> Page {
    let survey = Lottery::odds(1, 20).draw();

    inertia::render("Dashboard", props! { user, survey })
}
```

Every call to `draw` is a new draw, so the same user sees the survey on some visits and not on others. When each user should get one draw and keep its result, such as when you roll a new feature out to 1 user in 10, draw inside a [feature flag](feature-flags.md#defining-features) instead. Laravel stores the flag's result for each user.

<a name="testing"></a>
## Testing

A random result makes a test flaky, so you may decide the result of every draw in a test. This test makes every draw win, so the dashboard always asks for feedback:

```rust
use laravel::lottery::Lottery;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_dashboard_asks_for_feedback(app: Application) -> laravel::Result<()> {
    let user = create!(User {
        name: "Taylor",
        email: "taylor@laravel.com",
        password: "password",
    })
    .await?;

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

Each test runs with an isolated application, so calling `always_win` in one test never affects draws in tests running in parallel.

`Lottery::fix` supplies predetermined results to draws in the order they occur across the application. In an HTTP test, session middleware draws for cleanup before your handler runs, and middleware such as [`ShareFeatures`](feature-flags.md#sharing-features-with-pages) may draw as well. To control a handler's draw reliably, use `always_win` or `always_lose`, or use [`feature::fake`](feature-flags.md#testing) to pin a specific feature flag.
