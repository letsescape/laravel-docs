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

<!--
| Variable | What it does |
| --- | --- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | The base URL to send traces to. Laravel appends `/v1/traces`. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | The full URL to send traces to, instead of appending `/v1/traces` to the base URL. |
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | Request headers to include, like an API key (`x-api-key=secret`). |
| `OTEL_SERVICE_NAME` | The service name your tracing tool groups traces under. Defaults to `APP_NAME`. |
| `OTEL_RESOURCE_ATTRIBUTES` | Additional service attributes (for example, `deployment.environment.name=production`). |
| `OTEL_SDK_DISABLED` | Set to `true` to disable exporting without removing your endpoint configuration. |
-->
| 変数 | 機能 |
| --- | --- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | トレースの送信先となるベース URL。Laravel は `/v1/traces` を追加します。 |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | ベース URL に `/v1/traces` を追加する代わりに使用する、トレース送信先の完全な URL。 |
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | API キー（`x-api-key=secret`）など、含めるリクエストヘッダー。 |
| `OTEL_SERVICE_NAME` | トレーシングツールがトレースをグループ化する際に使用するサービス名。デフォルトは `APP_NAME` です。 |
| `OTEL_RESOURCE_ATTRIBUTES` | 追加のサービス属性（例：`deployment.environment.name=production`）。 |
| `OTEL_SDK_DISABLED` | エンドポイント設定を削除せずにエクスポートを無効にするには、`true` に設定します。 |

<!-- Laravel batches and exports spans in the background so incoming requests never wait on your tracing tool. If the collector is unreachable, your application keeps running and logs the error. Before a console command exits or the server shuts down, Laravel flushes any buffered spans. -->
Laravel はバックグラウンドでスパンをバッチ処理してエクスポートするため、受信リクエストがトレーシングツールを待つことはありません。コレクターに接続できない場合も、アプリケーションは動作を続け、エラーをログに記録します。コンソールコマンドが終了する前、またはサーバーがシャットダウンする前に、Laravel はバッファリングされたすべてのスパンをフラッシュします。

<a name="sentry"></a>
<!-- ### Sentry -->
### Sentry

<!-- [Sentry](https://sentry.io) accepts traces over OTLP. Find your project's OTLP traces endpoint and public key under **Client Keys (DSN)** in your project settings, then add them to `.env`: -->
[Sentry](https://sentry.io)はOTLPでトレースを受信します。プロジェクト設定の **Client Keys (DSN)** でOTLPトレースのエンドポイントと公開キーを確認し、`.env` に追加してください。

```ini
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=https://o123456.ingest.us.sentry.io/api/7891011/integration/otlp/v1/traces
OTEL_EXPORTER_OTLP_TRACES_HEADERS="x-sentry-auth=sentry sentry_key=your-public-key"
```

<!-- If you'd rather send traces, errors, and logs through Sentry's own SDK without enabling the `opentelemetry` feature, check out the logging guide's section on [Sentry](logging.md#sentry). -->
`opentelemetry`機能を有効にせずに、Sentry独自のSDKを通じてトレース、エラー、ログを送信する場合は、ログガイドの[Sentry](logging.md#sentry)に関するセクションを参照してください。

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
Laravel は OpenTelemetry のセマンティック規約に従って、各スパンに名前を付け、属性を付与します。

<!--
| Span | Name |
| --- | --- |
| Each HTTP request, except the [health route](routing.md#the-health-route) | The method and route (`GET /users/{user}`), with `HTTP` in place of non-standard methods like `PURGE` |
| Each [console command](console.md), except [long-running commands](console.md#long-running-commands) | The command's name (`reports:generate`) |
| Each attempt of a [queued job](queues.md) | The job's name |
| Each [scheduled task](scheduling.md) | The task's description |
| Each [tick](tasks.md#ticks) | The tick's name |
| Each [background task](tasks.md#managed-background-work) started with `task::background` | `background` |
| Each advance of a [workflow run](workflows.md#events) | `workflow` and the workflow's name (`workflow users.onboard`) |
| Each attempt of a [workflow step](workflows.md#steps) | `step` and the step's name (`step charge card`) |
| Each attempt of an [outgoing HTTP request](http-client.md) | The HTTP method (`GET`), or `HTTP` for a non-standard method |
| Each [database](database.md) query | The SQL operation and table (`SELECT orders`), or the operation alone when no table applies |
| Each [database transaction](database.md#transactions) begun, committed, or rolled back | `BEGIN`, `COMMIT`, or `ROLLBACK`, and `SAVEPOINT` or `RELEASE` for a nested transaction |
| Each [cache](cache.md) operation | The operation name (`cache.get`) |
| Each [Redis](redis.md) command or pipeline | The command name (`GET`) or `PIPELINE` |
| Each [email](mail.md#tracing-and-logging) rendered and sent | `mail.render` or `mail.send` |
| Each [SMS](sms.md) sent | `sms.send` |
-->
| スパン | 名前 |
| --- | --- |
| [health route](routing.md#the-health-route) を除く各 HTTP リクエスト | メソッドとルート（`GET /users/{user}`）。`PURGE` のような非標準のメソッドの代わりに `HTTP` を使用 |
| [long-running commands](console.md#long-running-commands)を除く各[console command](console.md) | コマンド名（`reports:generate`） |
| [queued job](queues.md)の各試行 | ジョブ名 |
| 各[scheduled task](scheduling.md) | タスクの説明 |
| 各[tick](tasks.md#ticks) | tick の名前 |
| `task::background` で開始された各 [background task](tasks.md#managed-background-work) | `background` |
| [workflow run](workflows.md#events) の各進行 | `workflow` とワークフローの名前（`workflow users.onboard`） |
| [workflow step](workflows.md#steps) の各試行 | `step` とステップ名 (`step charge card`) |
| [outgoing HTTP request](http-client.md)の各試行 | HTTP メソッド（`GET`）、非標準のメソッドの場合は`HTTP` |
| 各[database](database.md)クエリ | SQL操作とテーブル（`SELECT orders`）、または該当するテーブルがない場合は操作のみ |
| 開始、コミット、またはロールバックされた各[database transaction](database.md#transactions) | `BEGIN`、`COMMIT`、または`ROLLBACK`、およびネストされたトランザクションの場合は`SAVEPOINT`または`RELEASE` |
| 各 [cache](cache.md) 操作 | 操作名（`cache.get`） |
| 各 [Redis](redis.md) コマンドまたはパイプライン | コマンド名（`GET`）または `PIPELINE` |
| レンダリングされ送信された各 [email](mail.md#tracing-and-logging) | `mail.render` または `mail.send` |
| 送信される各[SMS](sms.md) | `sms.send` |

<!-- Laravel marks a span as failed when a request returns a `5xx` status, a command exits with an error, a job attempt, scheduled task, tick, background task, workflow run, or workflow step fails, or a database query, cache operation, Redis command, outgoing request, mail send, or SMS send fails. -->
Laravel は、リクエストが `5xx` ステータスを返した場合、コマンドがエラーで終了した場合、ジョブの試行、スケジュールされたタスク、tick、バックグラウンドタスク、ワークフローの実行、またはワークフローのステップが失敗した場合、あるいはデータベースクエリ、キャッシュ操作、Redis コマンド、外部へのリクエスト、メール送信、または SMS 送信が失敗した場合に、スパンを失敗としてマークします。

<!-- When your own code fails a span (for example, a handler returning `laravel::Error::msg("the payment gateway timed out")`), the span shows your error's message, so your tracing tool tells you why it failed. When the error came from Laravel, the span shows a short summary instead, because the error's message can quote your users' data. For example, a PostgreSQL error that quotes the value it couldn't cast shows `database error 22P02`, a rejected outgoing request shows `HTTP 404` without the response body, and a Resend rejection shows `Resend rejected the email with HTTP 422` without Resend's message, and a value Laravel couldn't decode or encode as JSON shows `JSON error` without quoting the value. The summary wins even when your code adds context to Laravel's error. Every failed span also records `error.type` (`22P02`, `404`, or `timeout`), so you can group failures in your tracing tool. Your logs and error reports still receive the full error. -->
独自のコードでスパンを失敗させた場合（例えば、ハンドラが`laravel::Error::msg("the payment gateway timed out")`を返した場合）、スパンにはエラーメッセージが表示されるため、トレースツールで失敗の原因を確認できます。Laravelから発生したエラーの場合は、エラーメッセージにユーザーのデータが引用される可能性があるため、代わりに短い要約が表示されます。例えば、castできなかった値を引用するPostgreSQLエラーは`database error 22P02`と表示され、拒否された送信リクエストはレスポンス本文を含めずに`HTTP 404`と表示され、Resendによる拒否はResendのメッセージを含めずに`Resend rejected the email with HTTP 422`と表示されます。また、LaravelがJSONとしてデコードまたはエンコードできなかった値は、その値を引用せずに`JSON error`と表示されます。独自のコードでLaravelのエラーにコンテキストを追加した場合も、要約が優先されます。失敗したすべてのスパンには`error.type`（`22P02`、`404`、または`timeout`）も記録されるため、トレースツールで失敗をグループ化できます。ログとエラーレポートには、引き続きエラーの全内容が送られます。

<!-- Spans never include bound query parameters, Redis command arguments, phone numbers, or email addresses, subjects, and bodies. Laravel replaces every literal in a query's SQL with `?`, so `where email = 'taylor@laravel.com'` is exported as `where email = ?`. An outgoing request's URL keeps its query string's parameter names but replaces their values with `REDACTED`. Requests sent with [`redact_url`](http-client.md#authentication) (including Slack webhooks and interaction replies) keep only the scheme and host. -->
スパンには、バインドされたクエリパラメータ、Redisコマンドの引数、電話番号、メールアドレス、件名、本文は一切含まれません。LaravelはクエリのSQL内のすべてのリテラルを`?`に置き換えるため、`where email = 'taylor@laravel.com'`は`where email = ?`としてエクスポートされます。送信リクエストのURLでは、クエリ文字列のパラメータ名は保持されますが、値は`REDACTED`に置き換えられます。[`redact_url`](http-client.md#authentication)で送信されたリクエスト（SlackのWebhookとインタラクションへの返信を含む）では、スキームとホストのみが保持されます。

<!-- When the HTTP client retries a request, each attempt is a span of its own, and each retry records `http.request.resend_count`. A request that gets a `503` and then succeeds shows as one failed span followed by one successful span. -->
HTTPクライアントがリクエストを再試行すると、各試行はそれぞれ独立したスパンとなり、各再試行には`http.request.resend_count`が記録されます。`503`を受け取った後に成功したリクエストは、失敗したスパンに続いて成功したスパンが表示されます。

<!--
> [!WARNING]
> Laravel exports a request's path (like `/reset-password/8f2c...`) and each cache key as written, and it exports the messages you log inside a span as they are. Don't put secrets in paths, cache keys, or your own log messages.
-->
> [!WARNING]
> Laravel は、リクエストのパス（`/reset-password/8f2c...` など）と各キャッシュキーを記述されたとおりにエクスポートし、スパン内でログに記録したメッセージもそのままエクスポートします。パス、キャッシュキー、または独自のログメッセージに秘密情報を含めないでください。

<!-- When OpenTelemetry tracing is enabled, JSON log lines also include the active span's `trace_id` and `span_id` so log tools can link directly to the trace. -->
OpenTelemetry トレーシングが有効な場合、JSON ログ行にはアクティブなスパンの `trace_id` と `span_id` も含まれるため、ログツールからトレースに直接リンクできます。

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

<!-- Laravel exports spans at the `debug` level and above, so `trace_span!` stays out of exported traces. Any messages you [log](logging.md) inside a span at or above your configured log level are attached to that span as events. Laravel's own log lines are attached with only their IDs, counts, durations, and names, and a line about an error shows the error's summary, as a failed span does. The `log` mailer's and SMS sender's previews of a message stay in your local log, and so do lines that other libraries log, such as raw driver debug lines. -->
Laravelは`debug`レベル以上のスパンをエクスポートするため、`trace_span!`はエクスポートされるトレースに含まれません。スパン内で[log](logging.md)メッセージのうち、設定されたログレベル以上のものは、そのスパンにイベントとして付加されます。Laravel自身のログ行はID、件数、所要時間、名前のみが付加され、エラーに関する行には、失敗したスパンと同様にエラーの要約が表示されます。`log`メーラとSMS送信機能によるメッセージのプレビューはローカルログに残り、ドライバの生のデバッグ行など、他のライブラリが記録する行も同様です。

<!-- A background task spawned with [`task::spawn`](tasks.md#spawned-tasks) inherits the active span automatically. A task spawned with `tokio::spawn` does not, so its queries appear in separate traces. -->
[`task::spawn`](tasks.md#spawned-tasks)で生成されたバックグラウンドタスクは、アクティブなスパンを自動的に継承します。`tokio::spawn`で生成されたタスクは継承しないため、そのクエリは別のトレースに表示されます。

<a name="traces-across-services"></a>
<!-- ## Traces across services -->
## Traces across services

<!-- When one service calls another, Laravel propagates traces automatically using W3C Trace Context headers. An incoming request carrying a `traceparent` header continues that upstream trace, and every [outgoing HTTP request](http-client.md) sends a `traceparent` header so downstream services can join your trace. -->
サービス間の呼び出しでは、LaravelがW3C Trace Contextヘッダーでトレースを自動伝播します。`traceparent` ヘッダーを持つ受信リクエストは上流のトレースを継続し、すべての[outgoing HTTP request](http-client.md)は `traceparent` ヘッダーを送信するため、下流サービスも同じトレースに参加できます。

<!-- If your application serves untrusted clients directly and shouldn't adopt caller-supplied `traceparent` or `tracestate` headers (which would otherwise let clients choose trace IDs, influence `parentbased_*` sampling, or forward `tracestate` to downstream services), disable incoming trace continuation inside `with_logging` in `src/app.rs`: -->
アプリケーションが信頼できないクライアントに直接サービスを提供し、呼び出し元が指定した `traceparent` または `tracestate` ヘッダーを採用すべきでない場合（採用すると、クライアントがトレース ID を選択したり、`parentbased_*` のサンプリングに影響を与えたり、`tracestate` を下流のサービスに転送したりできるようになるため）、`src/app.rs` の `with_logging` 内で受信トレースの継続を無効にします:

```rust
Application::configure()
    .with_logging(|logging, _| {
        logging.continue_incoming_traces(false);
    })
```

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

<!-- When a custom provider is registered, Laravel uses it instead of the `OTEL_*` exporter and shuts it down cleanly when your application exits. Because Laravel installs the provider before the Tokio runtime starts, exporters that require an active Tokio runtime during initialization (like OTLP over gRPC) will panic. -->
カスタムプロバイダーが登録されている場合、Laravel は `OTEL_*` エクスポーターの代わりにそのプロバイダーを使用し、アプリケーションの終了時に正常にシャットダウンします。Laravel は Tokio ランタイムが起動する前にプロバイダーを設定するため、初期化時にアクティブな Tokio ランタイムを必要とするエクスポーター（gRPC 経由の OTLP など）はパニックを起こします。
