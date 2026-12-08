<!-- # Tracing -->
# Tracing

- [Introduction](#introduction)
- [Exporting traces](#exporting-traces)
    - [Sentry](#sentry)
    - [Sampling](#sampling)
- [What's traced](#whats-traced)
- [Your own spans](#your-own-spans)
- [Traces across services](#traces-across-services)
- [Exporting another way](#exporting-another-way)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When a page or API endpoint is slow, a trace shows you exactly where the time went. Each request produces a timeline made up of timed spans for every database query, cache lookup, and outgoing HTTP request, making it easy to spot bottlenecks. Laravel exports traces using [OpenTelemetry](https://opentelemetry.io) to any tool that accepts OTLP, such as Sentry or Grafana. -->
ページやAPIエンドポイントが遅いとき、トレースを見ると時間がどこで費やされたかを正確に把握できます。各リクエストは、データベースクエリ、キャッシュ参照、外向きHTTPリクエストそれぞれの所要時間を記録したスパンから成るタイムラインを生成するため、ボトルネックを容易に見つけられます。Laravelは[OpenTelemetry](https://opentelemetry.io)を使い、SentryやGrafanaなどOTLPを受け付けるツールにトレースをエクスポートします。

<!-- You don't need to instrument your application manually to get started. Requests, console commands, queued jobs, database queries, and everything else listed in [What's traced](#whats-traced) already emit spans, so once you enable the exporter, traces begin flowing immediately. -->
開始するためにアプリケーションを手動で計装する必要はありません。リクエスト、コンソールコマンド、キュージョブ、データベースクエリ、その他[What's traced](#whats-traced)に挙げる処理はすでにスパンを生成するため、エクスポーターを有効にするとすぐにトレースが送信されます。

<a name="exporting-traces"></a>
<!-- ## Exporting traces -->
## Exporting traces

<!-- To export traces, add Laravel's `opentelemetry` feature to `laravel-rust` in your `Cargo.toml`: -->
トレースをエクスポートするには、`Cargo.toml` の `laravel-rust` にLaravelの `opentelemetry` 機能を追加してください。

```toml
[dependencies]
laravel-rust = { version = "0.1", features = ["database-postgres", "opentelemetry"] }
```

<!-- Then configure OpenTelemetry's standard environment variables in your `.env` file. Laravel starts exporting traces as soon as an endpoint is configured: -->
続いて、`.env` ファイルにOpenTelemetryの標準環境変数を設定します。エンドポイントが設定されると、Laravelはすぐにトレースのエクスポートを開始します。

```ini
OTEL_SERVICE_NAME=storefront
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
```

<!-- To try tracing locally, you may run [Jaeger](https://www.jaegertracing.io) in Docker. It accepts traces at the endpoint above and serves its UI at `http://localhost:16686`: -->
ローカルでトレーシングを試すには、Dockerで[Jaeger](https://www.jaegertracing.io)を実行できます。上記のエンドポイントでトレースを受信し、`http://localhost:16686` でUIを提供します。

```shell
docker run --rm -p 4318:4318 -p 16686:16686 jaegertracing/jaeger
```

<!-- These are the environment variables most applications configure: -->
ほとんどのアプリケーションで設定する環境変数は次のとおりです。

| 変数 | 役割 |
| --- | --- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | トレース送信先のベースURL。Laravelが `/v1/traces` を付加します。 |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | ベースURLへの `/v1/traces` の付加に代えて使う、トレース送信先の完全なURL。 |
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | `x-api-key=secret` のようなAPIキーなど、送信に含めるリクエストヘッダー。 |
| `OTEL_SERVICE_NAME` | トレーシングツールでトレースをグループ化するサービス名。デフォルトは `APP_NAME` です。 |
| `OTEL_RESOURCE_ATTRIBUTES` | `deployment.environment.name=production` などの追加のサービス属性。 |
| `OTEL_SDK_DISABLED` | エンドポイント設定を消さずにエクスポートを無効化するには `true` を設定します。 |

<!-- Laravel batches and exports spans in the background so incoming requests never wait on your tracing tool. If the collector is unreachable, your application keeps running and logs the error. Before a console command exits or the server shuts down, Laravel flushes any buffered spans. -->
Laravelはバックグラウンドでスパンをまとめてエクスポートするため、受信リクエストがトレーシングツールを待つことはありません。コレクターに接続できなくてもアプリケーションは動き続け、エラーをログに記録します。コンソールコマンドの終了やサーバーの停止前に、バッファー内のスパンをフラッシュします。

<a name="sentry"></a>
<!-- ### Sentry -->
### Sentry

<!-- [Sentry](https://sentry.io) accepts traces over OTLP. Find your project's OTLP traces endpoint and public key under **Client Keys (DSN)** in your project settings, then add them to `.env`: -->
[Sentry](https://sentry.io)はOTLPでトレースを受信します。プロジェクト設定の**Client Keys (DSN)**でOTLPトレースのエンドポイントと公開キーを確認し、`.env` に追加してください。

```ini
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=https://o123456.ingest.us.sentry.io/api/7891011/integration/otlp/v1/traces
OTEL_EXPORTER_OTLP_TRACES_HEADERS="x-sentry-auth=sentry sentry_key=your-public-key"
```

<!-- To forward errors to Sentry as well, check out the logging guide's section on [Sentry](logging.md#sentry). -->
エラーもSentryに転送するには、ログガイドの[Sentry](logging.md#sentry)の節を参照してください。

<a name="sampling"></a>
<!-- ### Sampling -->
### Sampling

<!-- By default, Laravel exports every trace. On a busy production application, exporting 100% of traces can get expensive, so you may configure a sampler to keep a percentage of them: -->
Laravelはデフォルトですべてのトレースをエクスポートします。アクセスの多い本番アプリケーションで100%をエクスポートすると費用がかさむため、サンプラーを設定して一定の割合だけを保持できます。

```ini
OTEL_TRACES_SAMPLER=parentbased_traceidratio
OTEL_TRACES_SAMPLER_ARG=0.1
```

<!-- With these settings, Laravel keeps 10% of traces that originate in your service. When a request continues an existing trace from another service, Laravel follows that upstream sampling decision instead so traces are never split in half. -->
この設定では、サービス内で開始したトレースの10%を保持します。別のサービスの既存トレースを継続するリクエストでは、上流のサンプリング判断に従うため、トレースが途中で分断されません。

<!-- `OTEL_TRACES_SAMPLER` accepts `always_on`, `always_off`, `traceidratio`, `parentbased_always_on` (the default), `parentbased_always_off`, and `parentbased_traceidratio`. -->
`OTEL_TRACES_SAMPLER` には、`always_on`、`always_off`、`traceidratio`、`parentbased_always_on`（デフォルト）、`parentbased_always_off`、`parentbased_traceidratio` を指定できます。

<a name="whats-traced"></a>
<!-- ## What's traced -->
## What's traced

<!-- Laravel names each span and attaches attributes following OpenTelemetry's semantic conventions: -->
LaravelはOpenTelemetryのセマンティック規約に従って、各スパンに名前と属性を付けます。

| スパン | 名前 |
| --- | --- |
| [health route](routing.md#the-health-route)を除く各HTTPリクエスト | `GET /users/{user}` などのメソッドとルート。`PURGE` などの非標準メソッドは `HTTP` で表記 |
| [long-running commands](console.md#long-running-commands)を除く各[console command](console.md) | `reports:generate` などのコマンド名 |
| [queued job](queues.md)の各試行 | ジョブ名 |
| 各[scheduled task](scheduling.md) | タスクの説明 |
| 各[tick](tasks.md#ticks) | tickの名前 |
| `task::background` で開始した各[background task](tasks.md#managed-background-work) | `background` |
| [workflow run](workflows.md#events)の各進行 | `workflow users.onboard` のように `workflow` とワークフロー名 |
| [workflow step](workflows.md#steps)の各試行 | `step charge card` のように `step` とステップ名 |
| [outgoing HTTP request](http-client.md)の各試行 | `GET` などのHTTPメソッド。非標準メソッドは `HTTP` |
| 各[database](database.md)クエリ | `SELECT orders` などのSQL操作とテーブル。対象テーブルがなければ操作のみ |
| 開始、コミット、ロールバックした各[database transaction](database.md#transactions) | `BEGIN`、`COMMIT`、`ROLLBACK`。ネストしたトランザクションは `SAVEPOINT` または `RELEASE` |
| 各[cache](cache.md)操作 | `cache.get` などの操作名 |
| 各[Redis](redis.md)コマンドやパイプライン | `GET` などのコマンド名、または `PIPELINE` |
| レンダリングまたは送信した各[email](mail.md#tracing-and-logging) | `mail.render` または `mail.send` |
| 送信した各[SMS](sms.md) | `sms.send` |

<!-- Laravel marks a span as failed when a request returns a `5xx` status, a command exits with an error, a job attempt, scheduled task, tick, background task, workflow run, or workflow step fails, or a database query, cache operation, Redis command, outgoing request, mail send, or SMS send fails. -->
リクエストが `5xx` ステータスを返した場合、コマンドがエラー終了した場合、ジョブの試行、スケジュール済みタスク、tick、バックグラウンドタスク、ワークフローの実行やステップが失敗した場合、またはデータベースクエリ、キャッシュ操作、Redisコマンド、外向きリクエスト、メール送信、SMS送信が失敗した場合、Laravelはスパンを失敗として記録します。

<!-- When your own code fails a span, such as a handler returning `laravel::Error::msg("the payment gateway timed out")`, the span shows your error's message, so your tracing tool tells you why it failed. When the error came from Laravel, the span shows a short summary instead, because the error's message can quote your users' data. For example, a PostgreSQL error that quotes the value it couldn't cast shows `database error 22P02`, a rejected outgoing request shows `HTTP 404` without the response body, and a Resend rejection shows `Resend rejected the email with HTTP 422` without Resend's message, and a value Laravel couldn't decode or encode as JSON shows `JSON error` without quoting the value. The summary wins even when your code adds context to Laravel's error. Every failed span also records `error.type`, such as `22P02`, `404`, or `timeout`, so you can group failures in your tracing tool. Your logs and error reports still receive the full error. -->
ハンドラーが `laravel::Error::msg("the payment gateway timed out")` を返す場合など、独自のコードによってスパンが失敗したときは、そのエラーメッセージが表示され、トレーシングツールで原因を確認できます。Laravelで発生したエラーの場合は、メッセージにユーザーデータが含まれる可能性があるため、短い要約を表示します。たとえば、型変換できなかった値を含むPostgreSQLエラーは `database error 22P02`、拒否された外向きリクエストはレスポンスボディを含めず `HTTP 404`、Resendによる拒否はResendのメッセージを含めず `Resend rejected the email with HTTP 422` と表示します。JSONとしてデコードまたはエンコードできなかった値は、値を含めず `JSON error` と表示します。コードでLaravelのエラーにコンテキストを追加しても、要約が優先されます。失敗したスパンには `22P02`、`404`、`timeout` などの `error.type` も記録されるため、ツールで失敗を分類できます。ログとエラーレポートには引き続き完全なエラーが渡されます。

<!-- Spans never include bound query parameters, Redis command arguments, phone numbers, or email addresses, subjects, and bodies. Laravel replaces every literal in a query's SQL with `?`, so `where email = 'taylor@laravel.com'` is exported as `where email = ?`. An outgoing request's URL keeps its query string's parameter names but replaces their values with `REDACTED`. -->
スパンにはバインドされたクエリパラメーター、Redisコマンド引数、電話番号、メールアドレス、件名、本文は含まれません。LaravelはクエリのSQLの全リテラルを `?` に置き換えるため、`where email = 'taylor@laravel.com'` は `where email = ?` としてエクスポートされます。外向きリクエストのURLはクエリパラメーター名を保持しますが、値を `REDACTED` に置き換えます。

<!-- When the HTTP client retries a request, each attempt is a span of its own, and each retry records `http.request.resend_count`. A request that gets a `503` and then succeeds shows as one failed span followed by one successful span. -->
HTTPクライアントがリクエストを再試行すると、各試行は個別のスパンとなり、再試行ごとに `http.request.resend_count` を記録します。`503` の後に成功したリクエストは、失敗スパン一つと、それに続く成功スパン一つとして表示されます。

> [!WARNING]
> Laravelは `/reset-password/8f2c...` などのリクエストパスと各キャッシュキーをそのままエクスポートし、スパン内で記録したログメッセージもそのまま送信します。パス、キャッシュキー、独自のログメッセージに機密情報を含めないでください。

<!-- When OpenTelemetry tracing is enabled, JSON log lines also include the active span's `trace_id` and `span_id` so log tools can link directly to the trace. -->
OpenTelemetryのトレーシングが有効な場合、JSONログ行にもアクティブなスパンの `trace_id` と `span_id` が含まれ、ログツールからトレースへ直接リンクできます。

<a name="your-own-spans"></a>
<!-- ## Your own spans -->
## Your own spans

<!-- Laravel's built-in spans show you which query was slow, but not which part of your own code triggered it. To see your own functions in a trace, wrap them in custom spans using the [`tracing`](https://docs.rs/tracing) crate, which your application already depends on. Your span becomes a child of the active request or command span, and any queries or outgoing requests inside it become children of your span. -->
Laravelの組み込みスパンで遅いクエリは分かりますが、独自のコードのどの部分が実行したかまでは分かりません。関数をトレースに表示するには、アプリケーションがすでに依存している[`tracing`](https://docs.rs/tracing)クレートでカスタムスパンを作って囲んでください。そのスパンはアクティブなリクエストやコマンドのスパンの子になり、内部のクエリや外向きリクエストはそのスパンの子になります。

<!-- The `#[tracing::instrument]` attribute wraps an entire function in a span named after it. For example, this function finds a user's most popular posts for a weekly digest email: -->
`#[tracing::instrument]` 属性は、関数全体をその関数名のスパンで囲みます。たとえば、次の関数は週次ダイジェストメールに載せる、ユーザーの人気投稿を取得します。

```rust
use laravel::prelude::*;

use crate::models::{Post, User};

#[tracing::instrument(skip_all, fields(user.id = user.id))]
pub async fn popular_posts(user: &User) -> laravel::Result<Vec<Post>> {
    let posts = Post::query()
        .filter(Post::user_id.eq(user.id) & Post::votes.gt(100))
        .order_by(Post::votes.desc())
        .limit(5)
        .get()
        .await?;

    Ok(posts)
}
```

<!-- By default, `#[tracing::instrument]` records every function argument as a span attribute. Passing `skip_all` keeps sensitive fields like the user's email address out of your traces, while `fields(user.id = user.id)` records only the user's ID. -->
`#[tracing::instrument]` はデフォルトですべての関数引数をスパン属性として記録します。`skip_all` を渡すとメールアドレスなどの機密フィールドがトレースに含まれず、`fields(user.id = user.id)` ではユーザーIDだけを記録します。

<!-- To wrap a single future in a span instead of an entire function, import `tracing::Instrument` and call `.instrument(...)`: -->
関数全体ではなく、一つのfutureをスパンで囲むには、`tracing::Instrument` をインポートし、`.instrument(...)` を呼び出してください。

```rust
use tracing::Instrument;

let posts = load_posts(&user)
    .instrument(tracing::info_span!("popular_posts", user.id = user.id))
    .await?;
```

<!-- Laravel exports spans at the `debug` level and above, so `trace_span!` stays out of exported traces. Any messages you [log](logging.md) inside a span at or above your configured log level are attached to that span as events. Laravel's own log lines are attached with only their IDs, counts, durations, and names, and a line about an error shows the error's summary, as a failed span does. The `log` mailer's and SMS sender's previews of a message stay in your local log, and so do lines that other libraries log, such as SQLx's statement lines, which quote your SQL with its values. -->
Laravelは `debug` 以上のスパンをエクスポートするため、`trace_span!` はエクスポートされるトレースに含まれません。スパン内で設定済みログレベル以上の[log](logging.md)を記録すると、そのスパンのイベントとして添付されます。Laravel自身のログ行にはID、件数、所要時間、名前だけが添付され、エラーの行には失敗スパンと同様に要約が表示されます。`log` メーラーとSMS送信処理のメッセージプレビューはローカルログに留まります。値を含むSQLを出力するSQLxの文のログなど、他のライブラリのログも同様です。

<!-- A background task spawned with [`task::spawn`](tasks.md#spawned-tasks) inherits the active span automatically. A task spawned with `tokio::spawn` does not, so its queries appear in separate traces. -->
[`task::spawn`](tasks.md#spawned-tasks)で起動したバックグラウンドタスクは、アクティブなスパンを自動的に継承します。`tokio::spawn` では継承しないため、そのクエリは別のトレースに表示されます。

<a name="traces-across-services"></a>
<!-- ## Traces across services -->
## Traces across services

<!-- When one service calls another, Laravel propagates traces automatically using W3C Trace Context headers. An incoming request carrying a `traceparent` header continues that upstream trace, and every [outgoing HTTP request](http-client.md) sends a `traceparent` header so downstream services can join your trace. -->
サービス間の呼び出しでは、LaravelがW3C Trace Contextヘッダーでトレースを自動伝播します。`traceparent` ヘッダーを持つ受信リクエストは上流のトレースを継続し、すべての[outgoing HTTP request](http-client.md)は `traceparent` ヘッダーを送信するため、下流サービスも同じトレースに参加できます。

<!-- A [queued job](queues.md) also continues the trace of the request or command that dispatched it, even when a worker on another server processes the job. Likewise, when the [scheduler](scheduling.md) runs a scheduled console command, Laravel links the command's span beneath the scheduled task so the entire `schedule:run` appears in a single trace. Because Laravel passes the trace context through the `TRACEPARENT` and `TRACESTATE` environment variables, external programs run via `exec` or `shell` that read those variables join the same trace automatically. -->
[queued job](queues.md)は、別サーバーのワーカーが処理する場合でも、ジョブをディスパッチしたリクエストやコマンドのトレースを継続します。同様に、[scheduler](scheduling.md)が予約済みコンソールコマンドを実行すると、Laravelはコマンドのスパンを予約タスクの下に接続し、`schedule:run` 全体を一つのトレースとして表示します。`TRACEPARENT` と `TRACESTATE` 環境変数でコンテキストを渡すため、`exec` や `shell` で起動した外部プログラムがこれらを読むと、自動で同じトレースに参加します。

<a name="exporting-another-way"></a>
<!-- ## Exporting another way -->
## Exporting another way

<!-- The `OTEL_*` environment variables configure an OTLP-over-HTTP exporter. If you need a different exporter, such as one from a vendor crate or a stdout exporter for local debugging, build your own OpenTelemetry tracer provider. First, add the OpenTelemetry crates to `Cargo.toml` using the same version Laravel uses so your provider's type matches what `tracer_provider` expects: -->
`OTEL_*` 環境変数では、HTTP経由のOTLPエクスポーターを設定します。ベンダーのクレートやローカルデバッグ用のstdoutエクスポーターなど別の方式が必要な場合は、独自のOpenTelemetryトレーサープロバイダーを構築してください。まず、プロバイダーの型が `tracer_provider` の期待する型に一致するよう、Laravelと同じバージョンのOpenTelemetryクレートを `Cargo.toml` に追加します。

```toml
opentelemetry_sdk = "0.33"
opentelemetry-stdout = "0.33"
```

<!-- Then register the provider with `tracer_provider` inside `with_logging` in `src/app.rs`. For example, this provider prints each span to your terminal while you inspect span attributes locally: -->
続いて、`src/app.rs` の `with_logging` 内で `tracer_provider` を使って登録します。たとえば、次のプロバイダーはローカルで属性を確認するために、各スパンをターミナルに出力します。

```rust
use laravel::prelude::*;
use opentelemetry_sdk::trace::SdkTracerProvider;

Application::configure()
    .with_logging(|logging, _| {
        let provider = SdkTracerProvider::builder()
            .with_batch_exporter(opentelemetry_stdout::SpanExporter::default())
            .build();

        logging.tracer_provider(provider);
    })
```

<!-- When a custom provider is registered, Laravel uses it instead of the `OTEL_*` exporter and shuts it down cleanly when your application exits. Because Laravel installs the provider before the Tokio runtime starts, exporters that require an active Tokio runtime during initialization (such as OTLP over gRPC) will panic. -->
カスタムプロバイダーを登録すると、Laravelは `OTEL_*` エクスポーターの代わりにそれを使い、アプリケーション終了時に正常に停止します。プロバイダーはTokioランタイムの起動前に設定されるため、初期化時に実行中のTokioランタイムが必要なエクスポーター（gRPC経由のOTLPなど）はパニックします。
