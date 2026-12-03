<!-- # Lottery -->
# Lottery

- [Introduction](#introduction)
- [Drawing](#drawing)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Sometimes you want code to run on only a fraction of your requests, such as logging extra diagnostics for 1 request in 100 or showing a feedback survey to 1 visitor in 20. `Lottery` decides whether an action runs based on the odds you specify. Laravel uses a lottery internally to prune expired [sessions](session.md#the-database-session-table) on 2 out of every 100 requests. -->
100リクエストに1回だけ詳細な診断ログを記録したり、20人に1人の訪問者にアンケートを表示したりするように、一部のリクエストだけでコードを実行したい場合があります。`Lottery` は指定した確率に基づいて処理を実行するかどうかを決定します。Laravelでは内部的に抽選を使い、100リクエスト中2回の割合で期限切れの[sessions](session.md#the-database-session-table)を削除します。

<a name="drawing"></a>
<!-- ## Drawing -->
## Drawing

<!-- Define a lottery with `Lottery::odds(wins, out_of)` and call `draw()`, which returns `true` when the draw wins. You may draw anywhere in your application, such as inside a handler or middleware. For example, this dashboard handler shows a survey on 1 visit in 20: -->
`Lottery::odds(wins, out_of)` で抽選を定義し、`draw()` を呼び出します。当選すると `true` を返します。ハンドラーやミドルウェアなど、アプリケーションのどこでも抽選できます。たとえば、次のダッシュボードハンドラーは20回の訪問に1回の割合でアンケートを表示します。

```rust
use laravel::inertia::{self, Page, props};
use laravel::lottery::Lottery;

pub async fn show(user: User) -> Page {
    let survey = Lottery::odds(1, 20).draw();

    inertia::render("Dashboard", props! { user, survey })
}
```

<!-- Every call to `draw` is a new draw, so the same user sees the survey on some visits and not on others. When each user should get one draw and keep its result, such as when you roll a new feature out to 1 user in 10, draw inside a [feature flag](feature-flags.md#defining-features) instead. Laravel stores the flag's result for each user. -->
`draw` を呼び出すたびに新しく抽選するため、同じユーザーでも訪問によってアンケートが表示されたりされなかったりします。10人に1人のユーザーに新機能を提供する場合のように、ユーザーごとに一度だけ抽選して結果を保持するには、[feature flag](feature-flags.md#defining-features)の中で抽選してください。Laravelがユーザーごとのフラグの結果を保存します。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- A random result makes a test flaky, so you may decide the result of every draw in a test. This test makes every draw win, so the dashboard always asks for feedback: -->
結果がランダムだとテストが不安定になるため、テスト内のすべての抽選結果を指定できます。次のテストではすべての抽選を当選にして、ダッシュボードが必ずフィードバックを求めるようにします。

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
次の関数は、セッションのクリーンアップや機能フラグの抽選も含め、テストのアプリケーション内のすべての抽選結果を決定します。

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
各テストは独立したアプリケーションで実行されるため、あるテストで `always_win` を呼び出しても、並列実行中の別のテストの抽選には影響しません。

<!-- `Lottery::fix` supplies predetermined results to draws in the order they occur across the application. In an HTTP test, session middleware draws for cleanup before your handler runs, and middleware such as [`ShareFeatures`](feature-flags.md#sharing-features-with-pages) may draw as well. To control a handler's draw reliably, use `always_win` or `always_lose`, or use [`feature::fake`](feature-flags.md#testing) to pin a specific feature flag. -->
`Lottery::fix` は、アプリケーション全体で抽選が発生する順に、あらかじめ決めた結果を供給します。HTTPテストではハンドラーの実行前にセッションミドルウェアがクリーンアップの抽選を行い、[`ShareFeatures`](feature-flags.md#sharing-features-with-pages)などのミドルウェアも抽選する場合があります。ハンドラーの抽選を確実に制御するには、`always_win` または `always_lose` を使うか、[`feature::fake`](feature-flags.md#testing)で特定の機能フラグを固定してください。
