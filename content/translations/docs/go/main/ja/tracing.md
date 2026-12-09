<!-- # Tracing -->
# Tracing

<!--
- [Introduction](#introduction)
- [Exporting traces](#exporting-traces)
    - [Sentry](#sentry)
    - [Sampling](#sampling)
- [What's traced](#whats-traced)
- [Your own spans](#your-own-spans)
    - [Spans in long-running commands](#spans-in-long-running-commands)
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
    - [Spans in long-running commands](#spans-in-long-running-commands)
- [Traces across services](#traces-across-services)
- [Exporting another way](#exporting-another-way)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When a page or API endpoint is slow, a trace shows you where the time went. A trace is a timeline of one request. Each database query, cache read, and outgoing request is a timed span inside the request's span, so you can see which step took the longest. Laravel exports traces with [OpenTelemetry](https://opentelemetry.io) to any tool that accepts OTLP, such as Sentry, Honeycomb, Grafana Tempo, or Jaeger. -->
ページやAPIエンドポイントの応答が遅いとき、トレースを見ると、どこに時間がかかったかがわかります。トレースは、1つのリクエストのタイムラインです。各データベースクエリ、キャッシュの読み取り、外部へのリクエストは、リクエストのスパン内で処理時間が計測されるスパンとなるため、どのステップに最も時間がかかったかを確認できます。Laravelは[OpenTelemetry](https://opentelemetry.io)を使用して、Sentry、Honeycomb、Grafana Tempo、Jaegerなど、OTLPを受け付ける任意のツールにトレースをエクスポートします。

<!-- You don't need to add any code to get started. Laravel already records spans for requests, console commands, queued jobs, queries, and the rest of the work listed in [What's traced](#whats-traced). Once you set an exporter's endpoint, your traces appear in your tracing tool. -->
使い始めるためにコードを追加する必要はありません。Laravelはすでに、リクエスト、コンソールコマンド、キューに入れられたジョブ、クエリ、および[What's traced](#whats-traced)に記載されているその他の処理のスパンを記録しています。エクスポーターのエンドポイントを設定すると、トレースツールにトレースが表示されます。

<a name="exporting-traces"></a>
<!-- ## Exporting traces -->
## Exporting traces

<!-- To export traces, set OpenTelemetry's standard environment variables in your `.env` file. Laravel starts exporting as soon as you set an endpoint: -->
トレースをエクスポートするには、`.env`ファイルにOpenTelemetryの標準環境変数を設定します。Laravelはエンドポイントを設定するとすぐにエクスポートを開始します。

```ini
OTEL_SERVICE_NAME=storefront
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
```

<!-- To try tracing on your own machine, you may run [Jaeger](https://www.jaegertracing.io) in Docker. Jaeger accepts traces at the endpoint above and shows them at `http://localhost:16686`: -->
自分のマシンでトレーシングを試すには、Dockerで[Jaeger](https://www.jaegertracing.io)を実行できます。Jaegerは上記のエンドポイントでトレースを受け付け、`http://localhost:16686`に表示します。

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
| `OTEL_EXPORTER_OTLP_ENDPOINT` | トレースの送信先となるベース URL。Laravel は `/v1/traces` を追加します。 |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | ベース URL の代わりに使用する、トレースの送信先の完全な URL。 |
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | API キーなど、送信するヘッダー: `x-api-key=secret`。 |
| `OTEL_SERVICE_NAME` | トレーシングツールがトレースをグループ化する際に使用する名前。デフォルトは `APP_NAME` です。 |
| `OTEL_RESOURCE_ATTRIBUTES` | `deployment.environment.name=production` など、サービスの追加属性。 |
| `OTEL_SDK_DISABLED` | エンドポイントを削除せずにエクスポートを停止するには、`true` に設定します。 |

<!-- Laravel exports spans in batches in the background, so a request never waits for your tracing tool. If the tool is unreachable, your application keeps running and logs a warning. Before a console command exits or the server stops, Laravel exports the spans that are still waiting. Until you set an endpoint, Laravel doesn't record spans at all, so tracing adds no cost to your application. -->
Laravel はバックグラウンドでスパンをバッチ処理してエクスポートするため、リクエストがトレーシングツールを待つことはありません。ツールに接続できない場合も、アプリケーションは実行を続け、警告をログに記録します。コンソールコマンドが終了する前やサーバーが停止する前に、Laravel は待機中のスパンをエクスポートします。エンドポイントを設定するまで、Laravel はスパンを一切記録しないため、トレーシングによるアプリケーションへの負荷はありません。

<a name="sentry"></a>
<!-- ### Sentry -->
### Sentry

<!-- [Sentry](https://sentry.io) accepts traces over OTLP. You'll find your project's OTLP traces endpoint and public key under **Client Keys (DSN)** in the project's settings. Add the endpoint and key to your `.env` file: -->
[Sentry](https://sentry.io) は OTLP 経由でトレースを受け付けます。プロジェクトの OTLP トレースエンドポイントと公開キーは、プロジェクト設定の **Client Keys (DSN)** にあります。エンドポイントとキーを `.env` ファイルに追加してください。

```ini
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=https://o123456.ingest.us.sentry.io/api/7891011/integration/otlp/v1/traces
OTEL_EXPORTER_OTLP_TRACES_HEADERS="x-sentry-auth=sentry sentry_key=your-public-key"
```

<!-- To send your application's errors to Sentry as well, check out the logging guide's section on [Sentry](logging.md#sentry). -->
アプリケーションのエラーも Sentry に送信するには、ログガイドの [Sentry](logging.md#sentry) に関するセクションを参照してください。

<a name="sampling"></a>
<!-- ### Sampling -->
### Sampling

<!-- By default, Laravel exports every trace. A busy production application can produce more traces than you want to pay to store, so you may configure a sampler that keeps a share of them: -->
デフォルトでは、Laravel はすべてのトレースをエクスポートします。負荷の高い本番アプリケーションでは、保存にかけたい費用に見合う量を超えるトレースが生成されることがあるため、その一部を保持するサンプラーを設定できます。

```ini
OTEL_TRACES_SAMPLER=parentbased_traceidratio
OTEL_TRACES_SAMPLER_ARG=0.1
```

<!-- With these settings, Laravel keeps one in ten of the traces that start in your service. When a request continues a trace from another service, Laravel follows that service's decision instead, so each trace is either kept whole or dropped whole. -->
この設定では、Laravel はサービス内で開始されるトレースの 10 件に 1 件を保持します。リクエストが別のサービスからのトレースを継続する場合、Laravel はそのサービスの判断に従うため、各トレースは全体が保持されるか、全体が破棄されるかのどちらかになります。

<a name="whats-traced"></a>
<!-- ## What's traced -->
## What's traced

<!-- Laravel records a span for each kind of work in the table below. It names each span the way tracing tools expect, and gives each span the attributes from OpenTelemetry's semantic conventions: -->
Laravel は、以下の表に示す各種の処理についてスパンを記録します。各スパンにはトレーシングツールが想定する形式で名前を付け、OpenTelemetry のセマンティック規約に従った属性を付与します。

<!--
| Span | Name |
| --- | --- |
| Each request | The method and route, such as `GET /users/{user}` |
| Each [console command](console.md), except [long-running commands](console.md#long-running-commands) | The command's name, such as `reports:generate` |
| Each attempt of a [queued job](queues.md) | The job's name |
| Each [workflow](workflows.md) advance and step | `workflow NAME` and `step NAME` |
| Each [outgoing request](http-client.md) | The method, such as `GET` |
| Each [database](database.md) query | The statement, such as `SELECT` |
| Each [cache](cache.md) operation | The operation, such as `cache.get` |
| Each [email](mail.md) render and send | `mail.render` and `mail.send` |
| Each [SMS](sms.md) send | `sms.send` |
-->
| スパン | 名前 |
| --- | --- |
| 各リクエスト | メソッドとルート（例：`GET /users/{user}`） |
| [long-running commands](console.md#long-running-commands) を除く各 [console command](console.md) | コマンド名（例: `reports:generate`） |
| [queued job](queues.md)の各試行 | ジョブ名 |
| 各 [workflow](workflows.md) の進行とステップ | `workflow NAME` と `step NAME` |
| 各[outgoing request](http-client.md) | メソッド（例：`GET`） |
| 各 [database](database.md) クエリ | `SELECT` などのステートメント |
| 各 [cache](cache.md) 操作 | `cache.get` などの操作 |
| 各 [email](mail.md) のレンダリングと送信 | `mail.render` と `mail.send` |
| 各 [SMS](sms.md) 送信 | `sms.send` |

<!-- Laravel marks a span as failed when its request responds with a `5xx` status, its command or job attempt fails, its query fails, or its outgoing request gets a `4xx` or `5xx` response or none. Spans never include a query's bound parameters or the data you store in the cache. -->
Laravel は、リクエストが `5xx` ステータスを返した場合、コマンドまたはジョブの試行が失敗した場合、クエリが失敗した場合、または外部へのリクエストが `4xx` または `5xx` のレスポンスを受け取ったか、レスポンスを受け取れなかった場合に、スパンを失敗としてマークします。スパンには、クエリのバインドパラメータやキャッシュに保存したデータは一切含まれません。

<!-- Laravel finds the current span through the `context.Context` you pass. A query, cache operation, or outgoing request appears in a trace only when you call it with the context of a request, command, job, or [span of your own](#your-own-spans). So pass `r`, or the `ctx` your command or job receives, down to the code that does the work. A new `context.Background()` carries neither the span nor your application. -->
Laravel は、渡された `context.Context` を通じて現在のスパンを見つけます。クエリ、キャッシュ操作、外部へのリクエストがトレースに表示されるのは、リクエスト、コマンド、ジョブ、または [span of your own](#your-own-spans) のコンテキストで呼び出した場合だけです。そのため、`r`、またはコマンドやジョブが受け取る `ctx` を、処理を実行するコードまで渡してください。新しい `context.Background()` には、スパンもアプリケーションも含まれません。

<a name="your-own-spans"></a>
<!-- ## Your own spans -->
## Your own spans

<!-- Laravel's spans tell you which query was slow, but not which part of your own code ran it. To see your own functions in a trace, start a span of your own with `tracing.Start`. Your span becomes a child of the current request's or command's span. The queries and outgoing requests that you run with the context `tracing.Start` returns become children of your span. -->
Laravel のスパンからは、どのクエリが遅かったかはわかりますが、自分のコードのどの部分がそのクエリを実行したかはわかりません。自分の関数をトレースに表示するには、`tracing.Start` で独自のスパンを開始します。このスパンは、現在のリクエストまたはコマンドのスパンの子になります。`tracing.Start` が返すコンテキストで実行するクエリや外部へのリクエストは、このスパンの子になります。

<!-- For example, this function finds a user's most popular posts for a weekly digest email: -->
たとえば、この関数は週刊ダイジェストメール用に、あるユーザーの最も人気のある投稿を取得します。

```go
package digest

import (
	"context"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/tracing"
	"go.opentelemetry.io/otel/attribute"

	"app/models"
)

func PopularPosts(ctx context.Context, user models.User) ([]models.Post, error) {
	ctx, span := tracing.Start(ctx, "PopularPosts", attribute.Int64("user.id", user.ID))
	defer span.End()

	return model.Query[models.Post]().
		Where("user_id", "=", user.ID).
		Where("votes", ">", 100).
		OrderByDesc("votes").
		Limit(5).
		Get(ctx)
}
```

<!-- A span records only the attributes you give it. This span records the user's ID, so their email address stays out of your traces. The span is OpenTelemetry's own `trace.Span`, so you may add attributes as you go with `span.SetAttributes`, or mark the span as failed with `span.SetStatus(codes.Error, err.Error())`. -->
スパンは、指定された属性だけを記録します。このスパンはユーザーの ID を記録するため、メールアドレスはトレースに含まれません。スパンは OpenTelemetry 自体の `trace.Span` なので、`span.SetAttributes` で随時属性を追加したり、`span.SetStatus(codes.Error, err.Error())` でスパンを失敗としてマークしたりできます。

<!-- When you [log](logging.md) a message with a span's context, at or above your log level, Laravel attaches the message to the span as an event. [Background work](context.md#background-work) that you start with `r.Background` or `laravel.Background` stays in the span that started it. -->
スパンのコンテキストを使い、設定したログレベル以上のレベルでメッセージを [log](logging.md) すると、Laravel はそのメッセージをイベントとしてスパンに添付します。`r.Background` または `laravel.Background` で開始した [Background work](context.md#background-work) は、それを開始したスパン内にとどまります。

<a name="spans-in-long-running-commands"></a>
<!-- ### Spans in long-running commands -->
### Spans in long-running commands

<!-- A [long-running command](console.md#long-running-commands) has no span of its own, so Laravel doesn't trace its queries. Inside a long-running command, `tracing.Start` begins a new trace instead of a child span. Start one span for each pass through the work, and each pass becomes a trace of its own. For example, this `WatchFeeds` command refreshes your feeds every five minutes, and each refresh appears as its own trace: -->
[long-running command](console.md#long-running-commands) には独自のスパンがないため、Laravel はそのクエリをトレースしません。長時間実行されるコマンド内では、`tracing.Start` は子スパンではなく新しいトレースを開始します。処理を繰り返すたびにスパンを 1 つ開始すると、各回の処理がそれぞれ独立したトレースになります。たとえば、この `WatchFeeds` コマンドは 5 分ごとにフィードを更新し、各更新が独立したトレースとして表示されます。

```go
package commands

import (
	"context"
	"time"

	"github.com/laravel/go-framework/console"
	"github.com/laravel/go-framework/tracing"
)

func (*WatchFeeds) LongRunning() bool { return true }

func (*WatchFeeds) Run(ctx context.Context, c *console.Console) error {
	ticker := time.NewTicker(5 * time.Minute)
	defer ticker.Stop()

	for {
		if err := refresh(ctx); err != nil {
			return err
		}

		select {
		case <-ctx.Done():
			return nil
		case <-ticker.C:
		}
	}
}

func refresh(ctx context.Context) error {
	ctx, span := tracing.Start(ctx, "feeds:refresh")
	defer span.End()

	return refreshFeeds(ctx)
}
```

<!-- In this example, `refreshFeeds` stands for your application's own code that fetches each feed and stores its new posts. -->
この例では、`refreshFeeds` は各フィードを取得して新しい投稿を保存する、アプリケーション独自のコードを表しています。

<a name="traces-across-services"></a>
<!-- ## Traces across services -->
## Traces across services

<!-- When one of your services calls another, you'll want a single trace that follows the request through both services. Laravel connects them with W3C Trace Context headers. A request that arrives with a `traceparent` header continues the trace that the header names. Each [outgoing request](http-client.md) sends the header too, so the services you call can continue your trace. -->
あるサービスから別のサービスを呼び出すときは、両方のサービスにまたがってリクエストを追跡する単一のトレースが必要になります。LaravelはW3C Trace Contextヘッダーでそれらをつなぎます。`traceparent`ヘッダーを伴うリクエストは、そのヘッダーが指定するトレースを継続します。各[outgoing request](http-client.md)もこのヘッダーを送信するため、呼び出し先のサービスでトレースを継続できます。

<!-- A [queued job](queues.md) continues the trace of the request or command that dispatched it, even when a worker on another server runs the job. Each job in a [chain](queues.md#job-chains) continues the trace of the job before it. -->
[queued job](queues.md)は、別のサーバー上のワーカーがジョブを実行する場合でも、そのジョブをディスパッチしたリクエストやコマンドのトレースを継続します。[chain](queues.md#job-chains)内の各ジョブは、直前のジョブのトレースを継続します。

<a name="exporting-another-way"></a>
<!-- ## Exporting another way -->
## Exporting another way

<!-- The `OTEL_*` variables configure an exporter that sends traces over HTTP. If you need a different exporter, such as one from your tracing vendor's Go module, build your own OpenTelemetry tracer provider. First, add OpenTelemetry's SDK and the exporter to your module: -->
`OTEL_*`変数は、HTTP経由でトレースを送信するエクスポーターを設定します。トレーシングベンダーのGoモジュールで提供されるものなど、別のエクスポーターが必要な場合は、独自のOpenTelemetryトレーサープロバイダーを構築してください。まず、OpenTelemetryのSDKとエクスポーターをモジュールに追加します。

```shell
go get go.opentelemetry.io/otel/sdk go.opentelemetry.io/otel/exporters/stdout/stdouttrace
```

<!-- Then set your provider as the `TracerProvider` option in `main.go`. For example, this provider prints each span to your terminal while you check a span's attributes on your own machine: -->
次に、`main.go`の`TracerProvider`オプションにプロバイダーを設定します。たとえば、次のプロバイダーは、自分のマシンでスパンの属性を確認する際に、各スパンをターミナルに出力します。

```go
package main

import (
	"log"

	laravel "github.com/laravel/go-framework"
	"go.opentelemetry.io/otel/exporters/stdout/stdouttrace"
	sdktrace "go.opentelemetry.io/otel/sdk/trace"

	"app/bootstrap"
)

func main() {
	options := bootstrap.Options()

	exporter, err := stdouttrace.New(stdouttrace.WithPrettyPrint())
	if err != nil {
		log.Fatal(err)
	}
	options.TracerProvider = sdktrace.NewTracerProvider(sdktrace.WithBatcher(exporter))

	laravel.Run(options)
}
```

<!-- Laravel then uses your provider instead of the exporter that the `OTEL_*` variables configure, and shuts your provider down when your application exits. Setting the provider in `main.go` rather than `bootstrap/app.go` keeps your tests from printing spans. -->
するとLaravelは、`OTEL_*`変数で設定されるエクスポーターの代わりにこのプロバイダーを使用し、アプリケーションの終了時にプロバイダーをシャットダウンします。`bootstrap/app.go`ではなく`main.go`でプロバイダーを設定すると、テストでスパンが出力されなくなります。

<!-- Because `main` builds your provider before Laravel reads `.env`, OpenTelemetry's SDK reads variables such as `OTEL_SERVICE_NAME` and `OTEL_TRACES_SAMPLER` only from the process's environment, not from your `.env` file. To name your service in code instead, pass the provider a resource with `sdktrace.WithResource`. -->
`main`はLaravelが`.env`を読み込む前にプロバイダーを構築するため、OpenTelemetryのSDKは、`OTEL_SERVICE_NAME`や`OTEL_TRACES_SAMPLER`などの変数を`.env`ファイルからではなく、プロセスの環境からのみ読み取ります。代わりにコードでサービス名を指定するには、`sdktrace.WithResource`を使ってプロバイダーにリソースを渡してください。
