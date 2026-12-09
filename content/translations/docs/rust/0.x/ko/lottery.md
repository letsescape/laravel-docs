<!-- # Lottery -->
# Lottery

- [Introduction](#introduction)
- [Drawing](#drawing)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Sometimes you want code to run on only a fraction of your requests, such as logging extra diagnostics for 1 request in 100 or showing a feedback survey to 1 visitor in 20. `Lottery` decides whether an action runs based on the odds you specify. Laravel uses a lottery internally to prune expired [sessions](session.md#the-database-session-table) on 2 out of every 100 requests. -->
요청 100건 중 1건에 추가 진단 로그를 남기거나 방문자 20명 중 1명에게 피드백 설문을 표시하는 등 일부 요청에서만 코드를 실행하고 싶을 때가 있습니다. `Lottery`는 지정한 확률에 따라 작업 실행 여부를 결정합니다. Laravel은 내부적으로 추첨을 사용해 요청 100건 중 2건에서 만료된 [sessions](session.md#the-database-session-table)를 정리합니다.

<a name="drawing"></a>
<!-- ## Drawing -->
## Drawing

<!-- Define a lottery with `Lottery::odds(wins, out_of)` and call `draw()`, which returns `true` when the draw wins. You may draw anywhere in your application, such as inside a handler or middleware. For example, this dashboard handler shows a survey on 1 visit in 20: -->
`Lottery::odds(wins, out_of)`로 추첨을 정의하고 `draw()`를 호출합니다. 당첨되면 `true`를 반환합니다. 핸들러나 미들웨어 등 애플리케이션 어디서든 추첨할 수 있습니다. 예를 들어 다음 대시보드 핸들러는 방문 20회 중 1회에 설문을 표시합니다.

```rust
use laravel::inertia::{self, Page, props};
use laravel::lottery::Lottery;

pub async fn show(user: User) -> Page {
    let survey = Lottery::odds(1, 20).draw();

    inertia::render("Dashboard", props! { user, survey })
}
```

<!-- Every call to `draw` is a new draw, so the same user sees the survey on some visits and not on others. When each user should get one draw and keep its result, such as when you roll a new feature out to 1 user in 10, draw inside a [feature flag](feature-flags.md#defining-features) instead. Laravel stores the flag's result for each user. -->
`draw`를 호출할 때마다 새로 추첨하므로 같은 사용자도 방문에 따라 설문을 보거나 보지 못합니다. 사용자 10명 중 1명에게 새 기능을 제공하는 경우처럼 사용자별로 한 번 추첨하고 결과를 유지해야 한다면 [feature flag](feature-flags.md#defining-features) 안에서 추첨하세요. Laravel이 사용자별 플래그 결과를 저장합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- A random result makes a test flaky, so you may decide the result of every draw in a test. This test makes every draw win, so the dashboard always asks for feedback: -->
무작위 결과는 테스트를 불안정하게 만들므로 테스트에서 모든 추첨 결과를 지정할 수 있습니다. 다음 테스트는 모든 추첨을 당첨으로 처리해 대시보드가 항상 피드백을 요청하게 합니다.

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

<!-- These functions decide every draw in the test's application, including the session cleanup draw and the draws in your feature flags: -->
다음 함수는 세션 정리 추첨과 기능 플래그의 추첨을 포함해 테스트 애플리케이션의 모든 추첨 결과를 결정합니다.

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

<!-- Each test runs with an isolated application, so calling `always_win` in one test never affects draws in tests running in parallel. -->
각 테스트는 격리된 애플리케이션에서 실행되므로 한 테스트에서 `always_win`을 호출해도 병렬로 실행되는 다른 테스트의 추첨에는 영향을 주지 않습니다.

<!-- `Lottery::fix` supplies predetermined results to draws in the order they occur across the application. In an HTTP test, session middleware draws for cleanup before your handler runs, and middleware such as [`ShareFeatures`](feature-flags.md#sharing-features-with-pages) may draw as well. To control a handler's draw reliably, use `always_win` or `always_lose`, or use [`feature::fake`](feature-flags.md#testing) to pin a specific feature flag. -->
`Lottery::fix`는 애플리케이션 전체에서 추첨이 발생하는 순서대로 미리 정한 결과를 제공합니다. HTTP 테스트에서는 핸들러가 실행되기 전에 세션 미들웨어가 정리를 위한 추첨을 하며, [`ShareFeatures`](feature-flags.md#sharing-features-with-pages) 같은 미들웨어도 추첨할 수 있습니다. 핸들러의 추첨 결과를 확실하게 제어하려면 `always_win`이나 `always_lose`를 사용하거나, [`feature::fake`](feature-flags.md#testing)로 특정 기능 플래그를 고정하세요.
