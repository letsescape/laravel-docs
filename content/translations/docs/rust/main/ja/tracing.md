<!-- # Tracing -->
# Tracing

<!--
- [Introduction](#introduction)
- [Exporting traces](#exporting-traces)
    - [Sentry](#sentry)
    - [Sampling](#sampling)
- [What's traced](#whats-traced)
- [Your own spans](#your-own-spans)
- [Traces across services](#traces-across-services)
- [Exporting another way](#exporting-another-way)

<a name="introduction"></a>
-->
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

<!-- When a page is slow, a trace shows you where the time went. A trace is a timeline of one request. Each query, cache read, and outgoing request is a timed span inside the request's span, so you can see which one took the longest. Laravel exports traces with [OpenTelemetry](https://opentelemetry.io) to any tool that accepts OTLP, such as Sentry, Honeycomb, Grafana Tempo, or Jaeger. -->
ページが遅いとき、トレースを見るとどこで時間がかかったかがわかります。トレースは、1つのリクエストのタイムラインです。各クエリ、キャッシュの読み取り、外部へのリクエストは、リクエストのスパン内で所要時間が計測されるスパンなので、どれに最も時間がかかったかを確認できます。Laravelは、[OpenTelemetry](https://opentelemetry.io)を使って、Sentry、Honeycomb、Grafana Tempo、Jaegerなど、OTLPを受け付ける任意のツールにトレースをエクスポートします。

<!-- You don't add any code to get these spans. Requests, console commands, queued jobs, queries, and the rest of the work in [What's traced](#whats-traced) are already spans, so you may turn on the exporter and start reading traces. -->
これらのスパンを取得するためにコードを追加する必要はありません。リクエスト、コンソールコマンド、キューに入れられたジョブ、クエリ、および[What's traced](#whats-traced)に記載されているその他の処理は、すでにスパンになっているため、エクスポーターを有効にすればトレースの確認を始められます。

<a name="exporting-traces"></a>
<!-- ## Exporting traces -->
## Exporting traces

<!-- To export traces, enable Laravel's `opentelemetry` feature in your `Cargo.toml`: -->
トレースをエクスポートするには、`Cargo.toml`でLaravelの`opentelemetry`フィーチャーを有効にします。

```toml
laravel-rust = { path = "../rust-framework", features = ["opentelemetry"] }
```

<!-- Then set OpenTelemetry's standard environment variables in your `.env`. Laravel starts exporting once you set an endpoint: -->
次に、`.env`でOpenTelemetryの標準環境変数を設定します。エンドポイントを設定すると、Laravelはエクスポートを開始します。

```ini
OTEL_SERVICE_NAME=storefront
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
```

<!-- To try tracing on your own machine, you may run [Jaeger](https://www.jaegertracing.io) in Docker. It accepts traces at the endpoint above, and shows them at `http://localhost:16686`: -->
自分のマシンでトレーシングを試すには、Dockerで[Jaeger](https://www.jaegertracing.io)を実行できます。上記のエンドポイントでトレースを受け付け、`http://localhost:16686`で表示します。

```shell
docker run --rm -p 4318:4318 -p 16686:16686 jaegertracing/jaeger
```

<!-- These are the variables most applications set: -->
ほとんどのアプリケーションで設定する変数は次のとおりです。

<!--
| Variable | What it does |
| --- | --- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | The base URL to send traces to. Laravel adds `/v1/traces`. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | The full URL to send traces to, instead of the base URL. |
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | Headers to send, such as an API key: `x-api-key=secret`. |
| `OTEL_SERVICE_NAME` | The name your tracing tool groups your traces under. Your `APP_NAME` by default. |
| `OTEL_RESOURCE_ATTRIBUTES` | More attributes for your service, such as `deployment.environment.name=production`. |
| `OTEL_SDK_DISABLED` | Set to `true` to stop exporting without removing the endpoint. |
-->
| 変数 | 機能 |
| --- | --- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | トレースの送信先のベースURL。Laravelは`/v1/traces`を追加します。 |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | ベース URL の代わりに使用する、トレースの送信先の完全な URL。 |
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | 送信するヘッダー。API キーなど: `x-api-key=secret`。 |
| `OTEL_SERVICE_NAME` | トレーシングツールがトレースをグループ化するときに使う名前。デフォルトは `APP_NAME` です。 |
| `OTEL_RESOURCE_ATTRIBUTES` | `deployment.environment.name=production` など、サービスの追加属性。 |
| `OTEL_SDK_DISABLED` | エンドポイントを削除せずにエクスポートを停止するには、`true` に設定します。 |

<!-- Laravel exports spans in batches in the background, so a request never waits for your tracing tool. If the tool is unreachable, your application keeps running and logs the error. Before a console command exits or the server stops, Laravel exports the spans that are still waiting. -->
Laravel はバックグラウンドでスパンをバッチ単位でエクスポートするため、リクエストがトレーシングツールを待つことはありません。ツールに接続できない場合も、アプリケーションは実行を続け、エラーをログに記録します。コンソールコマンドの終了前やサーバーの停止前に、Laravel は待機中のスパンをエクスポートします。

<a name="sentry"></a>
<!-- ### Sentry -->
### Sentry

<!-- [Sentry](https://sentry.io) accepts traces over OTLP. You'll find your project's OTLP traces endpoint and public key under **Client Keys (DSN)** in the project's settings. Set them in your `.env`: -->
[Sentry](https://sentry.io) は OTLP 経由でトレースを受け付けます。プロジェクトの OTLP トレースエンドポイントと公開キーは、プロジェクト設定の **Client Keys (DSN)** にあります。これらを `.env` に設定します:

```ini
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=https://o123456.ingest.us.sentry.io/api/7891011/integration/otlp/v1/traces
OTEL_EXPORTER_OTLP_TRACES_HEADERS="x-sentry-auth=sentry sentry_key=your-public-key"
```

<!-- To send errors to Sentry too, add Sentry's `tracing` layer, as [Logging](logging.md#sentry) shows. -->
エラーも Sentry に送信するには、[Logging](logging.md#sentry) に示されているように、Sentry の `tracing` レイヤーを追加します。

<a name="sampling"></a>
<!-- ### Sampling -->
### Sampling

<!-- By default, Laravel exports every trace. A busy application can produce more traces than you want to pay to store, so you may keep a share of them with a sampler: -->
デフォルトでは、Laravel はすべてのトレースをエクスポートします。負荷の高いアプリケーションでは、保存にかけたい費用を超える量のトレースが生成されることがあるため、サンプラーを使ってその一部を保持できます:

```ini
OTEL_TRACES_SAMPLER=parentbased_traceidratio
OTEL_TRACES_SAMPLER_ARG=0.1
```

<!-- With these settings, Laravel keeps one in ten of the traces that start in your service. A request that continues another service's trace follows that service's decision instead, so a trace is either kept whole or dropped whole. -->
この設定では、Laravel はサービス内で開始されたトレースの 10 件に 1 件を保持します。別のサービスのトレースを引き継ぐリクエストは、代わりにそのサービスの判断に従うため、トレースは全体が保持されるか、全体が破棄されます。

<a name="whats-traced"></a>
<!-- ## What's traced -->
## What's traced

<!-- Laravel names each span the way tracing tools expect, and gives it the attributes from OpenTelemetry's semantic conventions: -->
Laravel は各スパンにトレーシングツールが想定する形式で名前を付け、OpenTelemetry のセマンティック規約に基づく属性を付与します:

<!--
| Span | Name |
| --- | --- |
| Each request | The method and route, such as `GET /users/{user}` |
| Each [console command](console.md), except [long-running commands](console.md#long-running-commands) | The command's name, such as `reports:generate` |
| Each attempt of a [queued job](queues.md) | The job's name |
| Each [scheduled task](scheduling.md) | The task's description |
| Each [outgoing request](http-client.md) | The method, such as `GET` |
| Each [database](database.md) query | The statement, such as `SELECT` |
| Each [cache](cache.md) operation | The operation, such as `cache.get` |
| Each [Redis](redis.md) command | The command, such as `GET` |
| Each [email](mail.md#tracing-and-logging) rendered and sent | `mail.render` or `mail.send` |
-->
| スパン | 名前 |
| --- | --- |
| 各リクエスト | メソッドとルート（例：`GET /users/{user}`） |
| [long-running commands](console.md#long-running-commands) を除く各 [console command](console.md) | `reports:generate` などのコマンド名 |
| [queued job](queues.md)の各試行 | ジョブの名前 |
| 各[scheduled task](scheduling.md) | タスクの説明 |
| 各[outgoing request](http-client.md) | メソッド（`GET`など） |
| 各[database](database.md)クエリ | `SELECT`などのステートメント |
| 各[cache](cache.md)操作 | `cache.get`などの操作 |
| 各 [Redis](redis.md) コマンド | `GET` などのコマンド |
| レンダリングされて送信される各 [email](mail.md#tracing-and-logging) | `mail.render` または `mail.send` |

<!-- Laravel marks a span as failed when its request responds with a `5xx` status, its command exits with an error, or its job attempt fails. Spans never include the values bound to a query, the arguments of a Redis command, or an email's addresses and body. -->
Laravel は、リクエストが `5xx` ステータスで応答した場合、コマンドがエラーで終了した場合、またはジョブの試行が失敗した場合に、そのスパンを失敗としてマークします。スパンには、クエリにバインドされた値、Redis コマンドの引数、メールのアドレスと本文は一切含まれません。

<a name="your-own-spans"></a>
<!-- ## Your own spans -->
## Your own spans

<!-- The framework's spans tell you which query was slow, but not which part of your own code ran it. To see that, wrap your code in a span of its own with the [`tracing`](https://docs.rs/tracing) crate, which the skeleton already depends on. Your span becomes a child of the current request's or command's span, and the queries and outgoing requests inside it become its children. -->
フレームワークのスパンから、どのクエリが遅かったかはわかりますが、自分のコードのどの部分がそのクエリを実行したかはわかりません。それを確認するには、スケルトンがすでに依存している [`tracing`](https://docs.rs/tracing) クレートを使って、コードを独自のスパンで囲みます。そのスパンは現在のリクエストまたはコマンドのスパンの子となり、その中のクエリと外向きリクエストはそのスパンの子となります。

<!-- The `#[tracing::instrument]` attribute runs a whole function in a span named after it. This function, from an application's weekly email, finds a user's most popular posts: -->
`#[tracing::instrument]` 属性は、関数と同じ名前のスパン内で関数全体を実行します。アプリケーションの週次メールで使われる次の関数は、ユーザーの最も人気のある投稿を取得します。

```rust
use laravel::prelude::*;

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

<!-- By default, the attribute records each argument in the span. `skip_all` leaves the user, and their email address, out of your traces, and `fields` records only their ID. -->
デフォルトでは、この属性は各引数をスパンに記録します。`skip_all` はユーザーとそのメールアドレスをトレースから除外し、`fields` はユーザーの ID だけを記録します。

<!-- To run a single future in a span instead of a whole function, call `instrument` on it from the `tracing::Instrument` trait, as in `.instrument(tracing::info_span!("popular_posts"))`. -->
関数全体ではなく単一の Future をスパン内で実行するには、`.instrument(tracing::info_span!("popular_posts"))` のように、`tracing::Instrument` トレイトの `instrument` をその Future に対して呼び出します。

<!-- Laravel exports spans at the `debug` level and above, so a `trace_span!` stays out of your traces. Messages you [log](logging.md) inside a span, at or above your log level, become the span's events. -->
Laravel は `debug` レベル以上のスパンをエクスポートするため、`trace_span!` はトレースに含まれません。スパン内で、設定したログレベル以上のレベルで [log](logging.md) するメッセージは、そのスパンのイベントになります。

<!-- A task you start with [`task::spawn`](tasks.md) stays in the span that started it. A task you start with `tokio::spawn` doesn't, so its queries show up in traces of their own. -->
[`task::spawn`](tasks.md) で開始したタスクは、そのタスクを開始したスパン内に留まります。`tokio::spawn` で開始したタスクはそうならないため、そのクエリは独立したトレースに表示されます。

<a name="traces-across-services"></a>
<!-- ## Traces across services -->
## Traces across services

<!-- When one of your services calls another, you'll want a single trace that follows the request through both. Laravel uses W3C Trace Context headers for this. A request that arrives with a `traceparent` header continues the trace the header names, and each [outgoing request](http-client.md) sends the header, so the services you call can continue your trace. -->
あるサービスが別のサービスを呼び出すときは、両方のサービスを通してリクエストを追跡する単一のトレースが必要になるでしょう。Laravel はこのために W3C Trace Context ヘッダーを使用します。`traceparent` ヘッダーを持つリクエストを受信すると、そのヘッダーが示すトレースを継続します。また、各 [outgoing request](http-client.md) がこのヘッダーを送信するため、呼び出し先のサービスでもトレースを継続できます。

<!-- A [queued job](queues.md) continues the trace of the request or command that dispatched it, even when a worker on another server runs the job. -->
[queued job](queues.md) は、別のサーバー上のワーカーがジョブを実行する場合でも、そのジョブをディスパッチしたリクエストまたはコマンドのトレースを継続します。

<a name="exporting-another-way"></a>
<!-- ## Exporting another way -->
## Exporting another way

<!-- The `OTEL_*` variables configure an exporter that sends traces over HTTP. To export spans another way, such as with an exporter from your tracing vendor's crate, build your own OpenTelemetry tracer provider. First, add the OpenTelemetry crates to your `Cargo.toml`. Use the same version as Laravel, or your provider's type won't match the one Laravel takes: -->
`OTEL_*` 変数は、HTTP 経由でトレースを送信するエクスポーターを設定します。トレーシングベンダーのクレートに含まれるエクスポーターを使うなど、別の方法でスパンをエクスポートするには、独自の OpenTelemetry トレーサープロバイダーを構築します。まず、OpenTelemetry のクレートを `Cargo.toml` に追加します。Laravel と同じバージョンを使用してください。そうしないと、プロバイダーの型が Laravel の受け取る型と一致しません。

```toml
opentelemetry_sdk = "0.33"
opentelemetry-stdout = "0.33"
```

<!-- Then pass the provider to `tracer_provider` in `with_logging`, in `src/app.rs`. This provider prints each span to your terminal, which helps while you debug a span's attributes: -->
次に、`src/app.rs` 内の `with_logging` で、プロバイダーを `tracer_provider` に渡します。このプロバイダーは各スパンをターミナルに出力するため、スパンの属性をデバッグする際に役立ちます。

```rust
use opentelemetry_sdk::trace::SdkTracerProvider;

Application::configure()
    .with_logging(|logging, _| {
        let provider = SdkTracerProvider::builder()
            .with_batch_exporter(opentelemetry_stdout::SpanExporter::default())
            .build();

        logging.tracer_provider(provider);
    })
```

<!-- Laravel then uses your provider instead of the exporter that the `OTEL_*` variables configure, and shuts it down when your application exits. Laravel installs the provider before the Tokio runtime starts, so an exporter that needs a runtime, such as OTLP over gRPC, panics. -->
すると Laravel は、`OTEL_*` 変数で設定されるエクスポーターの代わりに、指定したプロバイダーを使用し、アプリケーションの終了時にそのプロバイダーをシャットダウンします。Laravel は Tokio ランタイムの起動前にプロバイダーを設定するため、OTLP over gRPC など、ランタイムを必要とするエクスポーターはパニックを起こします。
