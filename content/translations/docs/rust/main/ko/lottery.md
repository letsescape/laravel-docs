<!-- # Lottery -->
# Lottery

<!--
- [Introduction](#introduction)
- [Drawing](#drawing)
    - [Session cleanup odds](#session-cleanup-odds)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Drawing](#drawing)
    - [Session cleanup odds](#session-cleanup-odds)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Sometimes you want code to run on only a share of your requests, such as logging extra detail for 1 request in 100, or asking 1 visitor in 20 to fill in a feedback survey. A lottery decides whether that code runs, with odds that you choose. Laravel uses one itself to clean up expired [sessions](session.md#the-database-session-table) on 2 requests in 100. -->
때로는 요청 중 일부에서만 코드를 실행하고 싶을 수 있습니다. 예를 들어 요청 100건 중 1건에 대해 추가 세부 정보를 로깅하거나, 방문자 20명 중 1명에게 피드백 설문 작성을 요청하는 경우입니다. 추첨은 선택한 확률에 따라 해당 코드의 실행 여부를 결정합니다. Laravel 자체에서도 요청 100건 중 2건에서 만료된 [sessions](session.md#the-database-session-table)을 정리하는 데 추첨을 사용합니다.

<a name="drawing"></a>
<!-- ## Drawing -->
## Drawing

<!-- Create a lottery with `Lottery::odds(wins, out_of)`, then call `draw`, which returns `true` when the draw wins. You may draw anywhere in your application, such as in a handler or middleware. This dashboard handler asks for feedback on 1 visit in 20: -->
`Lottery::odds(wins, out_of)`으로 추첨을 생성한 다음 `draw`을 호출하세요. 이 메서드는 추첨에 당첨되면 `true`를 반환합니다. 핸들러나 미들웨어 등 애플리케이션 어디에서나 추첨할 수 있습니다. 다음 대시보드 핸들러는 방문 20회 중 1회에 피드백을 요청합니다:

```rust
use laravel::inertia::{self, Response, props};
use laravel::lottery::Lottery;
use laravel::prelude::*;

pub async fn show(user: User) -> laravel::Result<Response> {
    let survey = Lottery::odds(1, 20).draw();

    inertia::render("Dashboard", props! { user, survey })
}
```

<!-- Every call to `draw` is a new draw, so the same user sees the survey on some visits and not on others. When each user should get one draw and keep its result, such as when you roll a new feature out to 1 user in 10, draw inside a [feature flag](feature-flags.md#defining-features) instead. Laravel stores the flag's result for each user. -->
`draw`을 호출할 때마다 새로 추첨하므로, 같은 사용자도 어떤 방문에서는 설문을 보고 다른 방문에서는 보지 않습니다. 사용자 10명 중 1명에게 새 기능을 출시하는 경우처럼, 사용자마다 한 번 추첨하고 그 결과를 유지해야 한다면 대신 [feature flag](feature-flags.md#defining-features) 안에서 추첨하세요. Laravel은 각 사용자의 플래그 결과를 저장합니다.

<a name="session-cleanup-odds"></a>
<!-- ### Session cleanup odds -->
### Session cleanup odds

<!-- The session config's `lottery` field holds the odds that a request cleans up expired sessions. The default of 2 in 100 is fine for most applications. To change it, set the field in your session config file: -->
세션 설정의 `lottery` 필드에는 요청이 만료된 세션을 정리할 확률이 들어 있습니다. 기본값인 100분의 2은 대부분의 애플리케이션에 적합합니다. 이를 변경하려면 세션 설정 파일에서 해당 필드를 설정하세요:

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
<!-- ## Testing -->
## Testing

<!-- A random result makes a test flaky, so you may decide the result of every draw in a test. This test makes every draw win, so the dashboard always asks for feedback: -->
무작위 결과는 테스트를 불안정하게 만들므로, 테스트에서 모든 추첨의 결과를 정할 수 있습니다. 다음 테스트는 모든 추첨이 당첨되도록 하여 대시보드가 항상 피드백을 요청하게 합니다:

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

<!-- These functions decide every draw in the test's application, including the session cleanup draw and the draws in your feature flags: -->
다음 함수들은 세션 정리 추첨과 기능 플래그의 추첨을 포함하여 테스트 애플리케이션의 모든 추첨 결과를 결정합니다:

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

<!-- Each test gets its own application, so one test's `always_win` doesn't change the draws in another test running in parallel. -->
각 테스트에는 자체 애플리케이션이 있으므로, 한 테스트의 `always_win`은 병렬로 실행되는 다른 테스트의 추첨에 영향을 주지 않습니다.

<!-- `Lottery::fix` gives its results to the application's draws in order, whichever code makes them. In an HTTP test, the session middleware draws for cleanup before your handler runs, and middleware such as [`ShareFeatures`](feature-flags.md#sharing-features-with-pages) may draw too. To decide a handler's draw, use `always_win` or `always_lose`. To pin one feature's value, use [`feature::fake`](feature-flags.md#testing). -->
`Lottery::fix`는 어떤 코드에서 추첨을 수행하든 애플리케이션의 추첨에 결과를 순서대로 제공합니다. HTTP 테스트에서는 핸들러가 실행되기 전에 세션 미들웨어가 정리를 위해 추첨을 수행하며, [`ShareFeatures`](feature-flags.md#sharing-features-with-pages) 같은 미들웨어도 추첨을 수행할 수 있습니다. 핸들러의 추첨 결과를 결정하려면 `always_win` 또는 `always_lose`를 사용하세요. 특정 기능의 값을 고정하려면 [`feature::fake`](feature-flags.md#testing)를 사용하세요.
