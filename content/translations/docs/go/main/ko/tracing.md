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
페이지나 API 엔드포인트가 느릴 때 트레이스를 통해 어디에서 시간이 소요되었는지 알 수 있습니다. 트레이스는 하나의 요청에 대한 타임라인입니다. 각 데이터베이스 쿼리, 캐시 읽기, 외부로 보내는 요청은 해당 요청의 스팬 안에서 시간이 측정되는 스팬이므로, 어떤 단계가 가장 오래 걸렸는지 확인할 수 있습니다. Laravel은 [OpenTelemetry](https://opentelemetry.io)를 사용하여 Sentry, Honeycomb, Grafana Tempo, Jaeger 등 OTLP를 지원하는 모든 도구로 트레이스를 내보냅니다.

<!-- You don't need to add any code to get started. Laravel already records spans for requests, console commands, queued jobs, queries, and the rest of the work listed in [What's traced](#whats-traced). Once you set an exporter's endpoint, your traces appear in your tracing tool. -->
시작하기 위해 코드를 추가할 필요는 없습니다. Laravel은 이미 요청, 콘솔 명령어, 대기열에 추가된 작업, 쿼리 및 [What's traced](#whats-traced)에 나열된 나머지 작업의 스팬을 기록합니다. 익스포터의 엔드포인트를 설정하면 트레이싱 도구에 트레이스가 표시됩니다.

<a name="exporting-traces"></a>
<!-- ## Exporting traces -->
## Exporting traces

<!-- To export traces, set OpenTelemetry's standard environment variables in your `.env` file. Laravel starts exporting as soon as you set an endpoint: -->
트레이스를 내보내려면 `.env` 파일에 OpenTelemetry의 표준 환경 변수를 설정하세요. Laravel은 엔드포인트를 설정하는 즉시 내보내기를 시작합니다:

```ini
OTEL_SERVICE_NAME=storefront
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
```

<!-- To try tracing on your own machine, you may run [Jaeger](https://www.jaegertracing.io) in Docker. Jaeger accepts traces at the endpoint above and shows them at `http://localhost:16686`: -->
로컬 컴퓨터에서 트레이싱을 사용해 보려면 Docker에서 [Jaeger](https://www.jaegertracing.io)를 실행할 수 있습니다. Jaeger는 위의 엔드포인트에서 트레이스를 수신하고 `http://localhost:16686`에 표시합니다:

```shell
docker run --rm -p 4318:4318 -p 16686:16686 jaegertracing/jaeger
```

<!-- These are the variables most applications set: -->
대부분의 애플리케이션에서 설정하는 변수는 다음과 같습니다:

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
| 변수 | 기능 |
| --- | --- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | 트레이스를 전송할 기본 URL입니다. Laravel은 `/v1/traces`을 추가합니다. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | 기본 URL 대신 트레이스를 전송할 전체 URL입니다. |
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | API 키와 같이 전송할 헤더: `x-api-key=secret`. |
| `OTEL_SERVICE_NAME` | 트레이싱 도구에서 트레이스를 그룹화할 때 사용하는 이름입니다. 기본값은 `APP_NAME`입니다. |
| `OTEL_RESOURCE_ATTRIBUTES` | `deployment.environment.name=production` 등의 서비스 추가 속성입니다. |
| `OTEL_SDK_DISABLED` | 엔드포인트를 제거하지 않고 내보내기를 중지하려면 `true`로 설정하세요. |

<!-- Laravel exports spans in batches in the background, so a request never waits for your tracing tool. If the tool is unreachable, your application keeps running and logs a warning. Before a console command exits or the server stops, Laravel exports the spans that are still waiting. Until you set an endpoint, Laravel doesn't record spans at all, so tracing adds no cost to your application. -->
Laravel은 백그라운드에서 스팬을 일괄 내보내므로 요청이 트레이싱 도구를 기다리는 일은 없습니다. 도구에 연결할 수 없는 경우에도 애플리케이션은 계속 실행되며 경고를 로그에 기록합니다. 콘솔 명령이 종료되거나 서버가 중지되기 전에 Laravel은 아직 대기 중인 스팬을 내보냅니다. 엔드포인트를 설정하기 전까지는 Laravel이 스팬을 전혀 기록하지 않으므로 트레이싱으로 인해 애플리케이션에 추가 비용이 발생하지 않습니다.

<a name="sentry"></a>
<!-- ### Sentry -->
### Sentry

<!-- [Sentry](https://sentry.io) accepts traces over OTLP. You'll find your project's OTLP traces endpoint and public key under **Client Keys (DSN)** in the project's settings. Add the endpoint and key to your `.env` file: -->
[Sentry](https://sentry.io)은 OTLP를 통해 트레이스를 수신합니다. 프로젝트 설정의 **Client Keys (DSN)**에서 프로젝트의 OTLP 트레이스 엔드포인트와 공개 키를 찾을 수 있습니다. 엔드포인트와 키를 `.env` 파일에 추가하세요:

```ini
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=https://o123456.ingest.us.sentry.io/api/7891011/integration/otlp/v1/traces
OTEL_EXPORTER_OTLP_TRACES_HEADERS="x-sentry-auth=sentry sentry_key=your-public-key"
```

<!-- To send your application's errors to Sentry as well, check out the logging guide's section on [Sentry](logging.md#sentry). -->
애플리케이션의 오류도 Sentry로 보내려면 로깅 가이드의 [Sentry](logging.md#sentry) 섹션을 참고하세요.

<a name="sampling"></a>
<!-- ### Sampling -->
### Sampling

<!-- By default, Laravel exports every trace. A busy production application can produce more traces than you want to pay to store, so you may configure a sampler that keeps a share of them: -->
기본적으로 Laravel은 모든 트레이스를 내보냅니다. 트래픽이 많은 프로덕션 애플리케이션에서는 저장 비용을 지불하고 싶은 양보다 더 많은 트레이스가 생성될 수 있으므로, 그중 일부만 유지하는 샘플러를 설정할 수 있습니다:

```ini
OTEL_TRACES_SAMPLER=parentbased_traceidratio
OTEL_TRACES_SAMPLER_ARG=0.1
```

<!-- With these settings, Laravel keeps one in ten of the traces that start in your service. When a request continues a trace from another service, Laravel follows that service's decision instead, so each trace is either kept whole or dropped whole. -->
이 설정을 사용하면 Laravel은 서비스에서 시작되는 트레이스 열 개 중 하나를 유지합니다. 요청이 다른 서비스의 트레이스를 이어가는 경우 Laravel은 해당 서비스의 결정을 따르므로, 각 트레이스는 전체가 유지되거나 전체가 삭제됩니다.

<a name="whats-traced"></a>
<!-- ## What's traced -->
## What's traced

<!-- Laravel records a span for each kind of work in the table below. It names each span the way tracing tools expect, and gives each span the attributes from OpenTelemetry's semantic conventions: -->
Laravel은 아래 표에 있는 각 작업 유형에 대해 스팬을 기록합니다. 각 스팬의 이름은 트레이싱 도구에서 기대하는 방식으로 지정하며, 각 스팬에 OpenTelemetry의 시맨틱 규약에 따른 속성을 부여합니다:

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
| 스팬 | 이름 |
| --- | --- |
| 각 요청 | `GET /users/{user}`와 같은 메서드와 라우트 |
| [long-running commands](console.md#long-running-commands)을 제외한 각 [console command](console.md) | `reports:generate`과 같은 명령 이름 |
| [queued job](queues.md)의 각 시도 | 작업 이름 |
| 각 [workflow](workflows.md) 진행 및 단계 | `workflow NAME` 및 `step NAME` |
| 각 [outgoing request](http-client.md) | 메서드(예: `GET`) |
| 각 [database](database.md) 쿼리 | `SELECT` 등의 구문 |
| 각 [cache](cache.md) 작업 | `cache.get` 등의 작업 |
| 각 [email](mail.md) 렌더링 및 전송 | `mail.render` 및 `mail.send` |
| 각 [SMS](sms.md) 전송 | `sms.send` |

<!-- Laravel marks a span as failed when its request responds with a `5xx` status, its command or job attempt fails, its query fails, or its outgoing request gets a `4xx` or `5xx` response or none. Spans never include a query's bound parameters or the data you store in the cache. -->
Laravel은 요청이 `5xx` 상태로 응답하거나, 명령 또는 작업 시도가 실패하거나, 쿼리가 실패하거나, 외부로 보내는 요청이 `4xx` 또는 `5xx` 응답을 받거나 응답을 받지 못하면 스팬을 실패로 표시합니다. 스팬에는 쿼리의 바인딩된 매개변수나 캐시에 저장한 데이터가 절대 포함되지 않습니다.

<!-- Laravel finds the current span through the `context.Context` you pass. A query, cache operation, or outgoing request appears in a trace only when you call it with the context of a request, command, job, or [span of your own](#your-own-spans). So pass `r`, or the `ctx` your command or job receives, down to the code that does the work. A new `context.Background()` carries neither the span nor your application. -->
Laravel은 전달받은 `context.Context`를 통해 현재 스팬을 찾습니다. 쿼리, 캐시 연산 또는 외부로 보내는 요청은 요청, 명령, 작업 또는 [span of your own](#your-own-spans)의 컨텍스트로 호출할 때만 트레이스에 나타납니다. 따라서 `r` 또는 명령이나 작업이 받은 `ctx`를 실제 작업을 수행하는 코드까지 전달하세요. 새 `context.Background()`에는 스팬도 애플리케이션도 담겨 있지 않습니다.

<a name="your-own-spans"></a>
<!-- ## Your own spans -->
## Your own spans

<!-- Laravel's spans tell you which query was slow, but not which part of your own code ran it. To see your own functions in a trace, start a span of your own with `tracing.Start`. Your span becomes a child of the current request's or command's span. The queries and outgoing requests that you run with the context `tracing.Start` returns become children of your span. -->
Laravel의 스팬은 어떤 쿼리가 느렸는지는 알려 주지만, 직접 작성한 코드의 어느 부분에서 실행했는지는 알려 주지 않습니다. 직접 작성한 함수를 트레이스에서 보려면 `tracing.Start`로 스팬을 직접 시작하세요. 이 스팬은 현재 요청이나 명령의 스팬 아래에 자식 스팬으로 생성됩니다. `tracing.Start`가 반환하는 컨텍스트로 실행하는 쿼리와 외부로 보내는 요청은 이 스팬의 자식이 됩니다.

<!-- For example, this function finds a user's most popular posts for a weekly digest email: -->
예를 들어, 다음 함수는 주간 요약 이메일에 넣을 사용자의 가장 인기 있는 게시물을 찾습니다:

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
스팬은 전달한 속성만 기록합니다. 이 스팬은 사용자의 ID를 기록하므로 사용자의 이메일 주소는 트레이스에 포함되지 않습니다. 스팬은 OpenTelemetry 자체의 `trace.Span`이므로, 실행 중에 `span.SetAttributes`로 속성을 추가하거나 `span.SetStatus(codes.Error, err.Error())`로 스팬을 실패로 표시할 수 있습니다.

<!-- When you [log](logging.md) a message with a span's context, at or above your log level, Laravel attaches the message to the span as an event. [Background work](context.md#background-work) that you start with `r.Background` or `laravel.Background` stays in the span that started it. -->
스팬의 컨텍스트를 사용해 설정된 로그 수준 이상의 수준으로 메시지를 [log](logging.md)하면, Laravel은 해당 메시지를 스팬에 이벤트로 첨부합니다. `r.Background` 또는 `laravel.Background`로 시작한 [Background work](context.md#background-work)는 이를 시작한 스팬에 그대로 속합니다.

<a name="spans-in-long-running-commands"></a>
<!-- ### Spans in long-running commands -->
### Spans in long-running commands

<!-- A [long-running command](console.md#long-running-commands) has no span of its own, so Laravel doesn't trace its queries. Inside a long-running command, `tracing.Start` begins a new trace instead of a child span. Start one span for each pass through the work, and each pass becomes a trace of its own. For example, this `WatchFeeds` command refreshes your feeds every five minutes, and each refresh appears as its own trace: -->
[long-running command](console.md#long-running-commands)에는 자체 스팬이 없으므로 Laravel은 해당 쿼리를 추적하지 않습니다. 장기 실행 명령 내부에서 `tracing.Start`는 자식 스팬 대신 새 트레이스를 시작합니다. 작업을 한 차례 수행할 때마다 스팬 하나를 시작하면 각 수행이 별도의 트레이스가 됩니다. 예를 들어, 다음 `WatchFeeds` 명령은 5분마다 피드를 새로 고치며, 각 새로 고침은 별도의 트레이스로 나타납니다:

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
이 예제에서 `refreshFeeds`는 각 피드를 가져와 새 게시물을 저장하는 애플리케이션 자체 코드를 나타냅니다.

<a name="traces-across-services"></a>
<!-- ## Traces across services -->
## Traces across services

<!-- When one of your services calls another, you'll want a single trace that follows the request through both services. Laravel connects them with W3C Trace Context headers. A request that arrives with a `traceparent` header continues the trace that the header names. Each [outgoing request](http-client.md) sends the header too, so the services you call can continue your trace. -->
서비스 중 하나가 다른 서비스를 호출할 때는 두 서비스를 거치는 요청을 추적하는 단일 트레이스가 필요합니다. Laravel은 W3C Trace Context 헤더로 이들을 연결합니다. `traceparent` 헤더가 포함된 요청이 들어오면 해당 헤더가 지정하는 트레이스를 이어갑니다. 각 [outgoing request](http-client.md)도 이 헤더를 전송하므로 호출 대상 서비스가 트레이스를 이어갈 수 있습니다.

<!-- A [queued job](queues.md) continues the trace of the request or command that dispatched it, even when a worker on another server runs the job. Each job in a [chain](queues.md#job-chains) continues the trace of the job before it. -->
[queued job](queues.md)은 다른 서버의 워커가 작업을 실행하더라도 해당 작업을 디스패치한 요청이나 명령의 트레이스를 이어갑니다. [chain](queues.md#job-chains)의 각 작업은 이전 작업의 트레이스를 이어갑니다.

<a name="exporting-another-way"></a>
<!-- ## Exporting another way -->
## Exporting another way

<!-- The `OTEL_*` variables configure an exporter that sends traces over HTTP. If you need a different exporter, such as one from your tracing vendor's Go module, build your own OpenTelemetry tracer provider. First, add OpenTelemetry's SDK and the exporter to your module: -->
`OTEL_*` 변수는 HTTP를 통해 트레이스를 전송하는 익스포터를 구성합니다. 트레이싱 공급업체의 Go 모듈에서 제공하는 익스포터 등 다른 익스포터가 필요하다면 자체 OpenTelemetry 트레이서 프로바이더를 생성하세요. 먼저 모듈에 OpenTelemetry SDK와 익스포터를 추가하세요:

```shell
go get go.opentelemetry.io/otel/sdk go.opentelemetry.io/otel/exporters/stdout/stdouttrace
```

<!-- Then set your provider as the `TracerProvider` option in `main.go`. For example, this provider prints each span to your terminal while you check a span's attributes on your own machine: -->
그런 다음 `main.go`에서 프로바이더를 `TracerProvider` 옵션으로 설정하세요. 예를 들어, 이 프로바이더는 로컬 컴퓨터에서 스팬의 속성을 확인하는 동안 각 스팬을 터미널에 출력합니다:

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
그러면 Laravel은 `OTEL_*` 변수가 구성하는 익스포터 대신 지정한 프로바이더를 사용하고, 애플리케이션이 종료될 때 프로바이더를 종료합니다. `bootstrap/app.go` 대신 `main.go`에서 프로바이더를 설정하면 테스트에서 스팬이 출력되지 않습니다.

<!-- Because `main` builds your provider before Laravel reads `.env`, OpenTelemetry's SDK reads variables such as `OTEL_SERVICE_NAME` and `OTEL_TRACES_SAMPLER` only from the process's environment, not from your `.env` file. To name your service in code instead, pass the provider a resource with `sdktrace.WithResource`. -->
Laravel이 `.env`을 읽기 전에 `main`이 프로바이더를 생성하므로 OpenTelemetry SDK는 `OTEL_SERVICE_NAME` 및 `OTEL_TRACES_SAMPLER` 같은 변수를 `.env` 파일이 아닌 프로세스 환경에서만 읽습니다. 대신 코드에서 서비스 이름을 지정하려면 `sdktrace.WithResource`를 사용하여 프로바이더에 리소스를 전달하세요.
