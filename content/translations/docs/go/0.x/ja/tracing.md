<!-- # Tracing -->
# Tracing

- [Introduction](#introduction)
- [Exporting traces](#exporting-traces)
    - [Sentry](#sentry)
    - [Sampling](#sampling)
- [What's traced](#whats-traced)
    - [What spans export](#what-spans-export)
- [Your own spans](#your-own-spans)
- [Traces across services](#traces-across-services)
- [Exporting another way](#exporting-another-way)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When a page or API endpoint is slow, a trace shows you exactly where the time went. Each request produces a timeline made up of timed spans for every database query, cache operation, and outgoing HTTP request, so you can see which step took the longest. Laravel exports traces using [OpenTelemetry](https://opentelemetry.io) to any tool that accepts OTLP, like Sentry or Grafana. -->
ページやAPIエンドポイントが遅い場合、トレースによって、どこで時間がかかったのかを正確に把握できます。各リクエストは、すべてのデータベースクエリ、キャッシュ操作、外向きHTTPリクエストの所要時間を記録したスパンで構成されるタイムラインを生成するため、どのステップに最も時間がかかったかを確認できます。Laravelは[OpenTelemetry](https://opentelemetry.io)を使用して、SentryやGrafanaなど、OTLPを受け入れる任意のツールにトレースをエクスポートします。

<!-- You don't need to instrument your application by hand to get started. Requests, console commands, queued jobs, database queries, and everything else listed in [What's traced](#whats-traced) already record spans, so once you set an exporter's endpoint, your traces begin arriving in your tracing tool. -->
使い始めるために、アプリケーションを手動で計装する必要はありません。リクエスト、コンソールコマンド、キューに入れられたジョブ、データベースクエリ、および[What's traced](#whats-traced)に記載されているその他すべての処理は、すでにスパンを記録しているため、エクスポーターのエンドポイントを設定すると、トレースがトレーシングツールに届き始めます。

<a name="exporting-traces"></a>
<!-- ## Exporting traces -->
## Exporting traces

<!-- To export traces, configure OpenTelemetry's standard environment variables in your `.env` file. Laravel starts exporting traces as soon as an endpoint is configured: -->
トレースをエクスポートするには、`.env`ファイルにOpenTelemetryの標準環境変数を設定してください。Laravelはエンドポイントが設定されるとすぐに、トレースのエクスポートを開始します。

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
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | Request headers to include (for example, an API key: `x-api-key=secret`). |
| `OTEL_SERVICE_NAME` | The service name your tracing tool groups traces under. Defaults to `APP_NAME`. |
| `OTEL_RESOURCE_ATTRIBUTES` | Additional service attributes (for example, `deployment.environment.name=production`). |
| `OTEL_SDK_DISABLED` | Set to `true` to disable exporting without removing your endpoint configuration. |
-->
| 変数 | 機能 |
| --- | --- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | トレースの送信先となるベース URL。Laravel は `/v1/traces` を末尾に追加します。 |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | ベース URL に `/v1/traces` を追加する代わりに使用する、トレースの送信先の完全な URL。 |
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | 含めるリクエストヘッダー（例：API キー: `x-api-key=secret`）。 |
| `OTEL_SERVICE_NAME` | トレーシングツールがトレースをグループ化する際に使用するサービス名。デフォルトは `APP_NAME` です。 |
| `OTEL_RESOURCE_ATTRIBUTES` | 追加のサービス属性（例：`deployment.environment.name=production`）。 |
| `OTEL_SDK_DISABLED` | `true` に設定すると、エンドポイントの設定を削除せずにエクスポートを無効にできます。 |

<!-- Laravel batches and exports spans in the background, so incoming requests never wait on your tracing tool. If the tool is unreachable, your application keeps running and logs a warning. Before a console command exits or the server shuts down, Laravel exports any spans that are still waiting. Until you configure an endpoint, Laravel doesn't record spans at all, so tracing costs your application nothing. -->
Laravel はバックグラウンドでスパンをバッチ処理してエクスポートするため、受信リクエストがトレーシングツールの応答を待つことはありません。ツールに接続できない場合も、アプリケーションは動作を続け、警告をログに記録します。コンソールコマンドが終了する前、またはサーバーがシャットダウンする前に、Laravel は待機中のスパンをすべてエクスポートします。エンドポイントを設定するまでは、Laravel はスパンを一切記録しないため、トレーシングによるアプリケーションへの負荷はありません。

<a name="sentry"></a>
<!-- ### Sentry -->
### Sentry

<!-- [Sentry](https://sentry.io) accepts traces over OTLP. Find your project's OTLP traces endpoint and public key under **Client Keys (DSN)** in your project settings, then add them to your `.env` file: -->
[Sentry](https://sentry.io)はOTLPでトレースを受け取ります。プロジェクト設定の **Client Keys (DSN)** で、プロジェクトのOTLPトレースエンドポイントと公開キーを確認し、`.env`ファイルに追加してください。

```ini
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=https://o123456.ingest.us.sentry.io/api/7891011/integration/otlp/v1/traces
OTEL_EXPORTER_OTLP_TRACES_HEADERS="x-sentry-auth=sentry sentry_key=your-public-key"
```

<!-- To forward errors to Sentry as well, check out the logging guide's section on [Sentry](logging.md#sentry). -->
エラーもSentryに転送するには、ログガイドの[Sentry](logging.md#sentry)の節を参照してください。

<a name="sampling"></a>
<!-- ### Sampling -->
### Sampling

<!-- By default, Laravel exports every trace. On a busy production application, exporting every trace can get expensive, so you may configure a sampler to keep a percentage of them: -->
Laravelはデフォルトですべてのトレースをエクスポートします。トラフィックの多い本番アプリケーションでは、すべてをエクスポートすると費用が高くなる場合があるため、サンプラーを設定して一定の割合だけを保持できます。

```ini
OTEL_TRACES_SAMPLER=parentbased_traceidratio
OTEL_TRACES_SAMPLER_ARG=0.1
```

<!-- With these settings, Laravel keeps 10% of the traces that originate in your service. When a request continues an existing trace from another service, Laravel follows that service's sampling decision instead, so traces are never split in half. -->
この設定では、Laravelはサービスで始まったトレースの10%を保持します。リクエストが別のサービスの既存トレースを引き継ぐ場合は、そのサービスのサンプリング判断に従うため、トレースが途中で分断されません。

<a name="whats-traced"></a>
<!-- ## What's traced -->
## What's traced

<!-- Laravel names each span and attaches attributes following OpenTelemetry's semantic conventions: -->
Laravel は OpenTelemetry のセマンティック規約に従って、各スパンに名前を付け、属性を付加します。

<!--
| Span | Name |
| --- | --- |
| Each HTTP request, except the [health route](routing.md#the-health-route) | The method and route (`GET /users/{user}`), or `HTTP` and the route for a method outside the standard ones |
| Each [console command](console.md), except [long-running commands](console.md#long-running-commands) | The command's name (`reports:generate`) |
| Each attempt of a [queued job](queues.md) | The job's name |
| Each [scheduled task](scheduling.md) | The task's name |
| Each [tick](tasks.md#ticks) | The tick's name |
| Each [background task](tasks.md#background-work) started with `r.Background` or `laravel.Background` | `background` |
| Each advance of a [workflow run](workflows.md#how-a-run-advances) | `workflow` and the workflow's name (`workflow orders.checkout`) |
| Each try of a [workflow step](workflows.md#steps) | `step` and the step's name (`step charge card`) |
| Each attempt of an [outgoing HTTP request](http-client.md) | The HTTP method (`GET`), or `HTTP` |
| Each [database](database.md) query | The SQL operation and table (`SELECT orders`), or the operation alone when no table applies |
| Each [database transaction](database.md#transactions) begun, committed, or rolled back | `BEGIN`, `COMMIT`, or `ROLLBACK` |
| Each [cache](cache.md) operation | The operation name (`cache.get`) |
| Each [Redis](redis.md) command, pipeline, or transaction | The command name (`GET`), or `PIPELINE` or `MULTI` |
| Each [email](mail.md#tracing-and-logging) rendered and sent | `mail.render` or `mail.send` |
| Each [text message](notifications.md#sms-notifications) sent | `sms.send` |
-->
| スパン | 名前 |
| --- | --- |
| [health route](routing.md#the-health-route)を除く各 HTTP リクエスト | メソッドとルート（`GET /users/{user}`）。標準外のメソッドの場合は`HTTP`とルート |
| [long-running commands](console.md#long-running-commands)を除く各[console command](console.md) | コマンドの名前（`reports:generate`） |
| [queued job](queues.md)の各試行 | ジョブの名前 |
| 各[scheduled task](scheduling.md) | タスクの名前 |
| 各[tick](tasks.md#ticks) | Tick の名前 |
| `r.Background`または`laravel.Background`で開始された各[background task](tasks.md#background-work) | `background` |
| [workflow run](workflows.md#how-a-run-advances)の各進行 | `workflow`とワークフローの名前（`workflow orders.checkout`） |
| [workflow step](workflows.md#steps)の各試行 | `step`とステップの名前（`step charge card`） |
| [outgoing HTTP request](http-client.md)の各試行 | HTTP メソッド（`GET`）、または`HTTP` |
| 各[database](database.md)クエリ | SQL 操作とテーブル（`SELECT orders`）。該当するテーブルがない場合は操作のみ |
| 開始、コミット、またはロールバックされた各[database transaction](database.md#transactions) | `BEGIN`、`COMMIT`、または`ROLLBACK` |
| 各[cache](cache.md)操作 | 操作名（`cache.get`） |
| 各[Redis](redis.md)コマンド、パイプライン、またはトランザクション | コマンド名（`GET`）、`PIPELINE`、または`MULTI` |
| レンダリングおよび送信された各[email](mail.md#tracing-and-logging) | `mail.render`または`mail.send` |
| 送信された各[text message](notifications.md#sms-notifications) | `sms.send` |

<!-- Laravel marks a span as failed when a request returns a `5xx` status, a command exits with an error, a job attempt, scheduled task, tick, background task, workflow run, or workflow step fails, a database query, cache operation, Redis command, email send, or SMS send fails, or an outgoing request gets a `4xx` or `5xx` response or no response at all. A cache read whose value doesn't decode as the type you asked for fails too. -->
Laravel は、リクエストが `5xx` ステータスを返した場合、コマンドがエラーで終了した場合、ジョブの試行、スケジュールされたタスク、ティック、バックグラウンドタスク、ワークフローの実行、またはワークフローのステップが失敗した場合、データベースクエリ、キャッシュ操作、Redis コマンド、メール送信、または SMS 送信が失敗した場合、あるいは外向きリクエストが `4xx` または `5xx` のレスポンスを受け取った場合やレスポンスをまったく受け取れなかった場合に、スパンを失敗としてマークします。値を指定した型にデコードできないキャッシュの読み取りも失敗になります。

<!-- When an outgoing request is retried, each attempt is a span of its own, and each one sends its own `traceparent`. For example, a request that gets a `503` and then a `200` on its retry shows as a failed `GET` span followed by a successful one, and the second records `http.request.resend_count` as `1`. -->
外向きリクエストを再試行すると、各試行が独自のスパンになり、それぞれの`traceparent`を送信します。たとえば、`503`の後、再試行で`200`を受け取ったリクエストは、失敗した`GET`スパンと、その後の成功したスパンとして表示されます。2つ目のスパンは`http.request.resend_count`を`1`として記録します。

<a name="what-spans-export"></a>
<!-- ### What spans export -->
### What spans export

<!-- Traces often leave your infrastructure for a hosted tool, so Laravel keeps your users' data out of them. Spans never include bound query parameters, Redis command arguments, cached values, email addresses, subjects, and bodies, the phone numbers and text of SMS messages, or the bodies of outgoing requests' responses: -->
トレースはホスト型ツールに送られる際にインフラストラクチャの外部に出ることが多いため、Laravelはユーザーのデータをトレースに含めません。スパンには、バインドされたクエリパラメータ、Redisコマンドの引数、キャッシュされた値、メールアドレス、メールの件名と本文、SMSメッセージの電話番号とテキスト、外部へのリクエストに対するレスポンスの本文は含まれません:

<!--
- A query's `db.query.text` is its SQL with each literal replaced by `?`, so `where email = 'taylor@laravel.com'` exports as `where email = ?`. Placeholders like `$1` stay as you wrote them.
- An outgoing request's `url.full` leaves out any user name and password, and replaces each query string value with `REDACTED`, so `?token=abc` exports as `?token=REDACTED`. Requests sent with [`httpclient.RedactURL`](http-client.md#authentication) (including Slack webhooks and interaction replies) keep only the scheme and host.
- When one of Laravel's own operations fails, the span records the failure's kind as `error.type` and a short description that holds no data, such as `database error 22P02` for a value PostgreSQL couldn't cast, `redis error WRONGTYPE`, `HTTP 404`, `timeout`, `cache decode failed`, or `Resend rejected the email with HTTP 422`. The same description replaces the error's message on a request, command, or job span whose error wraps one of these failures (for example, an error you return as `fmt.Errorf("charge: %w", err)`).
- A JSON error, which can quote the value it couldn't handle, is recorded as `JSON error`, with `error.type` set to `json`. That includes a queued job whose payload no longer decodes, a JSON response that can't encode, and any `encoding/json` error your own code wraps.
- Any other error from your own code keeps its message (like `the payment gateway timed out`), with `error.type` set to `_OTHER`, because you wrote the message.
-->
- クエリの`db.query.text`は、SQLの各リテラルを`?`に置き換えたものです。そのため、`where email = 'taylor@laravel.com'`は`where email = ?`としてエクスポートされます。`$1`のようなプレースホルダは記述したまま保持されます。
- 外部へのリクエストの`url.full`では、ユーザー名とパスワードが除外され、クエリ文字列の各値が`REDACTED`に置き換えられます。そのため、`?token=abc`は`?token=REDACTED`としてエクスポートされます。[`httpclient.RedactURL`](http-client.md#authentication)で送信されたリクエスト（SlackのWebhookとインタラクションへの返信を含む）では、スキームとホストのみが保持されます。
- Laravel自体の操作が失敗した場合、スパンは失敗の種類を`error.type`として記録し、データを含まない短い説明を記録します。たとえば、PostgreSQLがcastできなかった値の場合は`database error 22P02`、または`redis error WRONGTYPE`、`HTTP 404`、`timeout`、`cache decode failed`、`Resend rejected the email with HTTP 422`です。リクエスト、コマンド、ジョブのスパンで、エラーがこれらの失敗のいずれかをラップしている場合（たとえば、`fmt.Errorf("charge: %w", err)`として返すエラー）、そのエラーメッセージも同じ説明に置き換えられます。
- JSONエラーには処理できなかった値が引用されることがあるため、`JSON error`として記録され、`error.type`は`json`に設定されます。これには、ペイロードをデコードできなくなったキュージョブ、エンコードできないJSONレスポンス、および独自のコードがラップするすべての`encoding/json`エラーが含まれます。
- 独自のコードから発生したその他のエラーは、メッセージを自分で記述したものなので、そのメッセージ（`the payment gateway timed out`など）が保持され、`error.type`は`_OTHER`に設定されます。

<!-- The full error still reaches your logs and your [error reporting](errors.md#reporting-errors), so you can see exactly what went wrong there. -->
完全なエラーは引き続きログと [error reporting](errors.md#reporting-errors) に届くため、そこで何が問題だったのかを正確に確認できます。

<!-- Laravel's own log lines export only IDs, counts, durations, statuses, names, and errors as their short descriptions to span events, and the log mail and SMS transports' previews of each message stay in your logs alone. Lines that third-party packages log through `slog` stay in your logs too, since Laravel can't tell what they quote. Lines you log yourself are exported as you write them, as are URL paths, route parameters, and cache keys, so keep secrets out of them. -->
Laravel 自体のログ行からスパンイベントにエクスポートされるのは、ID、件数、所要時間、ステータス、名前、および短い説明としてのエラーのみです。ログ用のメールおよび SMS トランスポートによる各メッセージのプレビューは、ログにのみ残ります。サードパーティーパッケージが `slog` を通じて記録する行も、何が引用されているかを Laravel が判断できないため、ログにのみ残ります。自分で記録するログ行は、URL パス、ルートパラメーター、キャッシュキーと同様に、記述したままエクスポートされるため、機密情報を含めないでください。

<!-- When a query returns rows (with `QueryContext`, for example), its span stays open until the rows are closed so the span covers the time spent reading them. Redis spans also record the server's address, port, and database number so you can tell which server ran a slow command. -->
クエリが行を返す場合（たとえば `QueryContext` を使用する場合）、その行が閉じられるまでスパンは開いたままになるため、行の読み取りにかかった時間もスパンに含まれます。Redis のスパンにはサーバーのアドレス、ポート、データベース番号も記録されるため、どのサーバーが遅いコマンドを実行したかを確認できます。

<!-- When OpenTelemetry tracing is enabled, JSON log lines also include the active span's `trace_id` and `span_id` so log tools can link directly to the trace. -->
OpenTelemetry トレーシングが有効な場合、JSON ログ行にはアクティブなスパンの `trace_id` と `span_id` も含まれるため、ログツールからトレースに直接リンクできます。

<!-- Laravel finds the current span through the `context.Context` you pass, so a query, cache operation, or outgoing request appears in a trace only when you call it with the context of a request, command, job, or [span of your own](#your-own-spans). Pass `r`, or the `ctx` your command or job receives, down to the code that does the work. A new `context.Background()` carries neither the span nor your application, so its queries appear in no trace. -->
Laravelは渡された`context.Context`から現在のスパンを見つけます。そのため、クエリ、キャッシュ操作、外向きリクエストは、リクエスト、コマンド、ジョブ、または[span of your own](#your-own-spans)のコンテキストで呼び出した場合にだけトレースに表示されます。`r`、またはコマンドやジョブが受け取った`ctx`を、処理を行うコードまで渡してください。新しい`context.Background()`はスパンもアプリケーションも持たないため、そのクエリはどのトレースにも表示されません。

<a name="your-own-spans"></a>
<!-- ## Your own spans -->
## Your own spans

<!-- Laravel's built-in spans show you which query was slow, but not which part of your own code triggered it. To see your own functions in a trace, wrap them in custom spans using `tracing.Start`. Your span becomes a child of the active request or command span, and any queries or outgoing requests that you run with the context `tracing.Start` returns become children of your span. -->
Laravelの組み込みスパンは遅いクエリを示しますが、独自コードのどの部分が呼び出したかまでは示しません。自分の関数をトレースに表示するには、`tracing.Start`でカスタムスパンを作成して囲んでください。スパンはアクティブなリクエストまたはコマンドのスパンの子になります。`tracing.Start`が返すコンテキストで実行したクエリや外向きリクエストは、そのスパンの子になります。

<!-- For example, this function finds a user's most popular posts for a weekly digest email: -->
たとえば、次の関数は週次ダイジェストメール向けに、ユーザーの最も人気のある投稿を取得します。

```go
package digest

import (
	"context"

	"go.laravel.com/model"
	"go.laravel.com/tracing"

	"app/models"
)

func PopularPosts(ctx context.Context, user models.User) ([]models.Post, error) {
	ctx, span := tracing.Start(ctx, "PopularPosts", "user.id", user.ID)
	defer span.End()

	return model.Query[models.Post]().
		WhereEq("user_id", user.ID).
		WhereGt("votes", 100).
		OrderByDesc("votes").
		Limit(5).
		Get(ctx)
}
```

<!-- A span records only the attributes you pass to `tracing.Start`. You may pass key-value pairs like `slog` (`"user.id", user.ID`), `slog.Attr` values, or OpenTelemetry `attribute.KeyValue` values. This span records the user's ID, while sensitive fields like the user's email address stay out of your traces. The returned `tracing.Span` is an alias for OpenTelemetry's `trace.Span`, so you may add attributes as the work goes on with `span.SetAttributes`, or mark the span as failed with `span.SetStatus(codes.Error, err.Error())`. -->
スパンには、`tracing.Start` に渡した属性のみが記録されます。`slog`（`"user.id", user.ID`）のようなキーと値のペア、`slog.Attr` の値、または OpenTelemetry の `attribute.KeyValue` の値を渡すことができます。このスパンにはユーザーの ID が記録されますが、ユーザーのメールアドレスのような機密フィールドはトレースに含まれません。返される `tracing.Span` は OpenTelemetry の `trace.Span` のエイリアスであるため、処理の進行中に `span.SetAttributes` で属性を追加したり、`span.SetStatus(codes.Error, err.Error())` でスパンを失敗としてマークしたりできます。

<!-- Any messages you [log](logging.md) with a span's context, at or above your configured log level, are attached to that span as events. Work you run with the [`task` package](tasks.md), and [background work](context.md#background-work) you start with `r.Background` or `laravel.Background`, stays inside the span that started it. -->
スパンのコンテキストを使って [log](logging.md) するメッセージのうち、設定したログレベル以上のものはすべて、そのスパンにイベントとして添付されます。[`task` package](tasks.md) を使って実行する処理と、`r.Background` または `laravel.Background` を使って開始する [background work](context.md#background-work) は、それらを開始したスパンの内側にとどまります。

<!-- A [long-running command](console.md#long-running-commands) has no span of its own, so Laravel doesn't trace its queries. Inside a long-running command, `tracing.Start` begins a new trace instead of a child span, so you may start one span for each pass through the work. For example, if your `feeds:watch` command refreshes your feeds every five minutes, the function it calls on each pass may start a span, and each refresh then appears as a trace of its own: -->
[long-running command](console.md#long-running-commands)には独自のスパンがないため、Laravelはそのクエリを追跡しません。長時間実行するコマンド内では、`tracing.Start`は子スパンではなく新しいトレースを開始するため、処理の繰り返しごとにスパンを開始できます。たとえば、`feeds:watch`コマンドが5分ごとにフィードを更新する場合、各回に呼び出す関数でスパンを開始すると、更新ごとに独立したトレースとして表示されます。

```go
func refresh(ctx context.Context) error {
	ctx, span := tracing.Start(ctx, "feeds:refresh")
	defer span.End()

	return refreshFeeds(ctx)
}
```

<!-- In this example, `refreshFeeds` stands for your application's own code that fetches each feed and stores its new posts. -->
この例の`refreshFeeds`は、各フィードを取得し、新しい投稿を保存するアプリケーション独自のコードを表します。

<a name="traces-across-services"></a>
<!-- ## Traces across services -->
## Traces across services

<!-- When one service calls another, Laravel propagates traces automatically using W3C Trace Context headers. An incoming request carrying a `traceparent` header continues that upstream trace, and every [outgoing HTTP request](http-client.md) sends a `traceparent` header so downstream services can join your trace. -->
サービス間の呼び出しでは、LaravelがW3C Trace Contextヘッダーでトレースを自動伝播します。`traceparent` ヘッダーを持つ受信リクエストは上流のトレースを継続し、すべての[outgoing HTTP request](http-client.md)は `traceparent` ヘッダーを送信するため、下流サービスも同じトレースに参加できます。

<!-- If your application serves public traffic directly, clients can choose trace IDs and influence which requests Laravel samples. To ignore incoming `traceparent` and `tracestate` headers, set `IgnoreIncomingTraces` in the `Configure` callback in `bootstrap/app.go`: -->
アプリケーションが外部からのトラフィックを直接受け付ける場合、クライアントはトレース ID を選択し、Laravel がサンプリングするリクエストに影響を与えることができます。受信した `traceparent` ヘッダと `tracestate` ヘッダを無視するには、`bootstrap/app.go` の `Configure` コールバックで `IgnoreIncomingTraces` を設定します。

```go
Configure: func(cfg *config.Config, _ *config.Env) {
	cfg.Tracing.IgnoreIncomingTraces = true
},
```

<!-- Laravel still uses any span already in the request context. Otherwise, it starts a new trace. Outgoing requests continue that trace. -->
Laravel は引き続き、リクエストコンテキストに既に存在するスパンを使用します。存在しない場合は、新しいトレースを開始します。送信リクエストはそのトレースを引き継ぎます。

<!-- A [queued job](queues.md) also continues the trace of the request or command that dispatched it, even when a worker on another server processes the job. Each job in a [chain](queues.md#job-chains) continues the trace of the job before it. Likewise, when the [scheduler](scheduling.md) runs a scheduled console command, Laravel links the command's span beneath the scheduled task so the entire `schedule:run` appears in a single trace. Because `schedule:work` is a long-running command with no span of its own, each task it executes starts its own trace with the task's command linked beneath it. Laravel passes the trace context through the `TRACEPARENT` and `TRACESTATE` environment variables, so external programs or shell commands that read those variables join the same trace automatically. -->
[queued job](queues.md)も、別のサーバーのワーカーで処理される場合を含め、ディスパッチ元のリクエストやコマンドのトレースを引き継ぎます。[chain](queues.md#job-chains)内の各ジョブは、その前のジョブのトレースを引き継ぎます。同様に、[scheduler](scheduling.md)がスケジュールされたコンソールコマンドを実行すると、Laravelはコマンドのスパンをタスクの下にリンクし、`schedule:run`全体が1つのトレースに表示されます。`schedule:work`は自身のスパンを持たない長時間実行コマンドなので、各タスクが独自のトレースを開始し、そのコマンドを下にリンクします。Laravelは`TRACEPARENT`と`TRACESTATE`環境変数でトレースコンテキストを渡すため、それらを読み取る外部プログラムやシェルコマンドも自動で同じトレースに参加します。

<a name="exporting-another-way"></a>
<!-- ## Exporting another way -->
## Exporting another way

<!-- The `OTEL_*` environment variables configure an OTLP-over-HTTP exporter. If you need a different exporter, such as one from your tracing vendor's Go module or a stdout exporter for local debugging, build your own OpenTelemetry tracer provider. First, add OpenTelemetry's SDK and the exporter to your module: -->
`OTEL_*`環境変数は、HTTP経由のOTLPエクスポーターを設定します。追跡サービスのGoモジュールや、ローカルデバッグ用の標準出力エクスポーターなど、別のものが必要な場合は、独自のOpenTelemetryトレーサープロバイダーを作成してください。まず、OpenTelemetryのSDKとエクスポーターをモジュールに追加してください。

```shell
go get go.opentelemetry.io/otel/sdk go.opentelemetry.io/otel/exporters/stdout/stdouttrace
```

<!-- Then set your provider as the `TracerProvider` option in `main.go`. For example, this provider prints each span to your terminal while you inspect span attributes locally: -->
次に、`main.go`の`TracerProvider`オプションにプロバイダーを設定してください。たとえば、次のプロバイダーは、ローカルでスパン属性を確認できるよう、各スパンをターミナルに出力します。

```go
package main

import (
	"log"

	laravel "go.laravel.com"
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

<!-- When you set a provider, Laravel uses it instead of the `OTEL_*` exporter and shuts it down cleanly when your application exits. Setting the provider in `main.go` rather than `bootstrap/app.go` keeps your tests from printing spans. -->
プロバイダーを設定すると、Laravelは`OTEL_*`エクスポーターの代わりにそれを使用し、アプリケーションの終了時に適切にシャットダウンします。`bootstrap/app.go`ではなく`main.go`に設定すると、テストでスパンが出力されなくなります。

<!-- Because `main` builds your provider before Laravel reads `.env`, OpenTelemetry's SDK reads variables such as `OTEL_SERVICE_NAME` and `OTEL_TRACES_SAMPLER` only from the process's environment, not from your `.env` file. To name your service in code instead, pass the provider a resource with `sdktrace.WithResource`. -->
Laravelが`.env`を読み込む前に`main`がプロバイダーを作成するため、OpenTelemetryのSDKは`OTEL_SERVICE_NAME`や`OTEL_TRACES_SAMPLER`などの変数を、`.env`ファイルではなくプロセスの環境からだけ読み取ります。コードでサービス名を指定するには、`sdktrace.WithResource`でプロバイダーにリソースを渡してください。
