<!-- # Logging -->
# Logging

<!--
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Log levels](#log-levels)
    - [Formats](#formats)
    - [Channels](#channels)
    - [Channel levels and formats](#channel-levels-and-formats)
- [Writing log messages](#writing-log-messages)
    - [Structured fields](#structured-fields)
- [Request context](#request-context)
    - [Request IDs](#request-ids)
    - [Commands, jobs, and scheduled tasks](#command-context)
    - [Adding context](#adding-context)
- [Errors and panics](#errors-and-panics)
- [Framework log lines](#framework-log-lines)
- [Sending logs elsewhere](#sending-logs-elsewhere)
    - [Sentry](#sentry)
- [Installing the logger yourself](#installing-the-logger-yourself)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Log levels](#log-levels)
    - [Formats](#formats)
    - [Channels](#channels)
    - [Channel levels and formats](#channel-levels-and-formats)
- [Writing log messages](#writing-log-messages)
    - [Structured fields](#structured-fields)
- [Request context](#request-context)
    - [Request IDs](#request-ids)
    - [Commands, jobs, and scheduled tasks](#command-context)
    - [Adding context](#adding-context)
- [Errors and panics](#errors-and-panics)
- [Framework log lines](#framework-log-lines)
- [Sending logs elsewhere](#sending-logs-elsewhere)
    - [Sentry](#sentry)
- [Installing the logger yourself](#installing-the-logger-yourself)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When a user reports that something went wrong, your logs tell you what your application was doing at the time. Laravel writes your log messages to standard error, to a file per day, or to both, as readable text or as JSON. It tags each message with the request or command that wrote it, so you can follow one request through logs that many requests write at once. -->
사용자가 문제가 발생했다고 보고하면 로그를 통해 당시 애플리케이션이 무엇을 하고 있었는지 알 수 있습니다. Laravel은 로그 메시지를 읽기 쉬운 텍스트 또는 JSON으로 표준 오류, 일별 파일 또는 둘 다에 기록합니다. 각 메시지에는 해당 메시지를 기록한 요청이나 명령을 태그로 붙이므로, 여러 요청이 동시에 기록하는 로그에서도 하나의 요청을 추적할 수 있습니다.

<!-- You write log messages with the [`tracing`](https://docs.rs/tracing) crate's macros. Every crate that logs with `tracing`, such as your packages and SQLx, writes to the same channels in the same format. -->
[`tracing`](https://docs.rs/tracing) 크레이트의 매크로를 사용해 로그 메시지를 작성합니다. 여러분의 패키지와 SQLx 등 `tracing`으로 로그를 기록하는 모든 크레이트는 동일한 채널에 동일한 형식으로 기록합니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Environment variables configure logging. A new application's `.env` writes `info` messages and above to your terminal, and keeps only warnings and errors in its daily files: -->
환경 변수로 로깅을 구성합니다. 새 애플리케이션의 `.env`는 `info` 이상의 메시지를 터미널에 기록하고, 일별 파일에는 경고와 오류만 보관합니다:

```ini
LOG_CHANNEL=stderr,daily
LOG_LEVEL=info
LOG_DAILY_LEVEL=warn
```

<!-- Logging reads these variables: -->
로깅은 다음 변수를 읽습니다:

<!--
| Variable | What it sets | Default |
| --- | --- | --- |
| `LOG_LEVEL`, or `RUST_LOG` | The [level](#log-levels) of messages to write | `info` |
| `LOG_FORMAT` | The [format](#formats): `text` or `json` | `text` |
| `LOG_CHANNEL` | The [channels](#channels) to write to, such as `stderr,daily` | `stderr` |
| `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, `LOG_STDOUT_LEVEL` | A [channel's own level](#channel-levels-and-formats) | `LOG_LEVEL` |
| `LOG_DAILY_DAYS` | How many days of files the `daily` channel keeps, or `0` to keep them all | `14` |
-->
| 변수 | 설정 항목 | 기본값 |
| --- | --- | --- |
| `LOG_LEVEL` 또는 `RUST_LOG` | 기록할 메시지의 [level](#log-levels) | `info` |
| `LOG_FORMAT` | [format](#formats): `text` 또는 `json` | `text` |
| `LOG_CHANNEL` | 기록할 [channels](#channels)(예: `stderr,daily`) | `stderr` |
| `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, `LOG_STDOUT_LEVEL` | [channel's own level](#channel-levels-and-formats) | `LOG_LEVEL` |
| `LOG_DAILY_DAYS` | `daily` 채널에서 보관할 파일의 일수. 모두 보관하려면 `0` | `14` |

<a name="log-levels"></a>
<!-- ### Log levels -->
### Log levels

<!-- The level decides which messages Laravel writes: `trace`, `debug`, `info`, `warn`, or `error`. Laravel writes messages at the given level and above, so `info` writes `info`, `warn`, and `error` messages. To write nothing, use `off`. -->
레벨은 Laravel이 어떤 메시지를 기록할지 결정합니다: `trace`, `debug`, `info`, `warn` 또는 `error`. Laravel은 지정된 레벨 이상의 메시지를 기록하므로, `info`는 `info`, `warn`, `error` 메시지를 기록합니다. 아무것도 기록하지 않으려면 `off`를 사용하세요.

<!-- You may also give each module its own level, with `tracing`'s filter syntax. This filter writes `debug` messages from your application, and only warnings from SQLx: -->
`tracing`의 필터 구문을 사용하여 모듈마다 별도의 레벨을 지정할 수도 있습니다. 이 필터는 애플리케이션의 `debug` 메시지를 기록하고, SQLx에서는 경고만 기록합니다:

```ini
LOG_LEVEL=info,app=debug,sqlx=warn
```

<!-- `RUST_LOG` takes the same syntax. When you set both, `RUST_LOG` wins, so a `RUST_LOG` left in your shell overrides the `LOG_LEVEL` in your `.env`. -->
`RUST_LOG`에도 같은 구문을 사용합니다. 둘 다 설정하면 `RUST_LOG`가 우선하므로, 셸에 남아 있는 `RUST_LOG`가 `.env`의 `LOG_LEVEL`를 재정의합니다.

<a name="formats"></a>
<!-- ### Formats -->
### Formats

<!-- The `text` format writes one readable line per message, which suits your terminal. The `json` format writes one JSON object per line. Use it in production when a log aggregator collects your logs, so that it can index each field: -->
`text` 형식은 메시지마다 읽기 쉬운 한 줄을 기록하므로 터미널에 적합합니다. `json` 형식은 줄마다 JSON 객체 하나를 기록합니다. 프로덕션 환경에서 로그 수집기가 로그를 수집할 때 각 필드를 인덱싱할 수 있도록 이 형식을 사용하세요:

```ini
LOG_FORMAT=json
```

<a name="channels"></a>
<!-- ### Channels -->
### Channels

<!-- Channels decide where Laravel writes your logs: -->
채널은 Laravel이 로그를 기록할 위치를 결정합니다:

<!--
| Channel | Where |
| --- | --- |
| `stderr` | Standard error, where process managers and containers collect logs. The default. |
| `stdout` | Standard output. |
| `daily` | A file per day in `storage/logs`, such as `laravel.2026-10-04.log`. |
-->
| 채널 | 기록 위치 |
| --- | --- |
| `stderr` | 프로세스 관리자와 컨테이너가 로그를 수집하는 표준 오류. 기본값. |
| `stdout` | 표준 출력. |
| `daily` | `storage/logs`에 하루에 하나씩 생성되는 파일(예: `laravel.2026-10-04.log`). |

<!-- To write to more than one channel, list them with commas, as a new application's `LOG_CHANNEL=stderr,daily` does. -->
여러 채널에 기록하려면 새 애플리케이션의 `LOG_CHANNEL=stderr,daily`에서처럼 쉼표로 구분하여 나열하세요.

<a name="channel-levels-and-formats"></a>
<!-- ### Channel levels and formats -->
### Channel levels and formats

<!-- The level and format apply to every channel, unless a channel has its own. `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, and `LOG_STDOUT_LEVEL` give a channel its own level. A new application sets `LOG_DAILY_LEVEL=warn`, so its files skip the `info` lines your terminal shows. -->
채널에 자체 설정이 없으면 레벨과 형식은 모든 채널에 적용됩니다. `LOG_DAILY_LEVEL`, `LOG_STDERR_LEVEL`, `LOG_STDOUT_LEVEL`는 채널별 레벨을 지정합니다. 새 애플리케이션은 `LOG_DAILY_LEVEL=warn`을 설정하므로 터미널에 표시되는 `info` 줄은 파일에 기록되지 않습니다.

<!-- To give a channel its own format, list your channels in a `src/config/logging.rs` [config file](configuration.md#config-files). This one writes the daily files as JSON: -->
채널에 자체 형식을 지정하려면 `src/config/logging.rs` [config file](configuration.md#config-files)에 채널을 나열하세요. 다음 예제는 일별 파일을 JSON으로 기록합니다:

```rust
// src/config/logging.rs
use laravel::config::logging::{LogChannel, LogFormat, Logging};
use laravel::config::{self, Env};

#[config::section]
fn logging(env: &Env) -> Logging {
    Logging {
        channels: vec![
            LogChannel::stderr(),
            LogChannel::daily().level("warn").format(LogFormat::Json),
        ],
        ..Logging::from_env(env)
    }
}
```

<!-- Then declare the file in `src/config/mod.rs` with `mod logging;`. Channels listed in code replace `LOG_CHANNEL`, and ignore the `LOG_<CHANNEL>_LEVEL` variables, so give a channel its level with `level`, as the daily channel above does. -->
그런 다음 `src/config/mod.rs`에서 `mod logging;`로 파일을 선언하세요. 코드에 나열된 채널은 `LOG_CHANNEL`를 대체하고 `LOG_<CHANNEL>_LEVEL` 변수를 무시하므로, 위의 일별 채널처럼 `level`로 채널의 레벨을 지정하세요.

<a name="writing-log-messages"></a>
<!-- ## Writing log messages -->
## Writing log messages

<!-- You may write a log message from anywhere in your application with `tracing`'s macros. There's one for each level: -->
애플리케이션 어디에서나 `tracing`의 매크로로 로그 메시지를 기록할 수 있습니다. 각 레벨마다 매크로가 하나씩 있습니다:

```rust
tracing::trace!("Checking the post's tags");
tracing::debug!("Looking up the user");
tracing::info!("Post published");
tracing::warn!("The mail provider is slow");
tracing::error!("The welcome email couldn't be sent");
```

<!-- Each message carries the [context](#request-context) of the request or command that wrote it, so you don't need to log the request's ID or path yourself. -->
각 메시지에는 해당 메시지를 기록한 요청이나 명령의 [context](#request-context)가 포함되므로 요청의 ID나 경로를 직접 기록할 필요가 없습니다.

<a name="structured-fields"></a>
<!-- ### Structured fields -->
### Structured fields

<!-- When a message is about a particular post or user, pass their IDs as fields instead of formatting them into the message. This handler logs each post that a user publishes: -->
특정 게시물이나 사용자에 관한 메시지를 기록할 때는 ID를 메시지에 넣어 서식을 지정하는 대신 필드로 전달하세요. 이 핸들러는 사용자가 발행하는 각 게시물을 로그에 기록합니다:

```rust
use laravel::auth::Authenticated;
use laravel::model::update;
use laravel::prelude::*;

use crate::models::{Post, User};

pub async fn publish(Authenticated(user): Authenticated<User>, mut post: Post) -> laravel::Result<Redirect> {
    update!(post { published_at: laravel::now() }).await?;

    tracing::info!(post.id = post.id, user.id = user.id, "Post published");

    Ok(Redirect::back())
}
```

<!-- The `text` format writes the fields after the message. The `json` format writes each field as a key, so your log aggregator can find every line about post `42`: -->
`text` 형식은 메시지 뒤에 필드를 기록합니다. `json` 형식은 각 필드를 키로 기록하므로 로그 수집기가 게시물 `42`에 관한 모든 줄을 찾을 수 있습니다:

```text
INFO request{id=4bf92f… method=POST path=/posts/42/publish route=/posts/{post}/publish}: app::http::handlers::posts: Post published post.id=42 user.id=7
```

<!-- A field holds a number, a string, or a `bool`. To log another value with its `Display` or `Debug` implementation, prefix it with `%` or `?`. Without a prefix, a value such as a `Timestamp` doesn't compile: -->
필드에는 숫자, 문자열 또는 `bool`이 들어갑니다. 다른 값을 해당 값의 `Display` 또는 `Debug` 구현으로 로깅하려면 앞에 `%` 또는 `?`를 붙이세요. 접두사 없이는 `Timestamp`과 같은 값은 컴파일되지 않습니다:

```rust
tracing::warn!(%user.email, ?user.email_verified_at, "The welcome email bounced");
```

<a name="request-context"></a>
<!-- ## Request context -->
## Request context

<!-- Your application handles many requests at once, so your logs mix their messages together. To tell them apart, every request runs inside a `request` span with the request's ID, method, path, and route. Each message written while Laravel handles the request carries these fields, whether your code or a package writes it: -->
애플리케이션은 여러 요청을 동시에 처리하므로 로그에는 각 요청의 메시지가 섞여 있습니다. 이를 구분할 수 있도록 모든 요청은 요청의 ID, 메서드, 경로, 라우트가 포함된 `request` 스팬 안에서 실행됩니다. Laravel이 요청을 처리하는 동안 기록되는 모든 메시지에는 여러분의 코드에서 기록하든 패키지에서 기록하든 이 필드들이 포함됩니다:

```text
INFO request{id=4bf92f3577b34da6a3ce929d0e0e4736 method=GET path=/users/1 route=/users/{user}}: app::users: Looking up the user
```

<!-- As each request finishes, Laravel writes a line with its [status and duration](#framework-log-lines). -->
각 요청이 완료되면 Laravel은 해당 요청의 [status and duration](#framework-log-lines)이 포함된 줄을 기록합니다.

<a name="request-ids"></a>
<!-- ### Request IDs -->
### Request IDs

<!-- Each response includes its request's ID in the `X-Request-Id` header, so when a user reports a failed request, you may search your logs for its ID. A request that arrives with an `X-Request-Id` header, such as from a load balancer, keeps that ID. To use the ID yourself, take a `RequestId` argument in your handler: -->
각 응답의 `X-Request-Id` 헤더에는 해당 요청의 ID가 포함되므로, 사용자가 실패한 요청을 보고하면 이 ID로 로그를 검색할 수 있습니다. 로드 밸런서에서 오는 요청처럼 `X-Request-Id` 헤더가 있는 요청은 해당 ID를 유지합니다. ID를 직접 사용하려면 핸들러에서 `RequestId` 인자를 받으세요:

```rust
use laravel::http::RequestId;

pub async fn show(id: RequestId) -> String {
    format!("Your request was {id}")
}
```

<a name="command-context"></a>
<!-- ### Commands, jobs, and scheduled tasks -->
### Commands, jobs, and scheduled tasks

<!-- Work outside a request gets a span of its own. Every console command runs inside a `command` span, with the command's name: -->
요청 외부에서 수행되는 작업에는 자체 스팬이 부여됩니다. 모든 콘솔 명령은 명령 이름이 포함된 `command` 스팬 안에서 실행됩니다:

```text
INFO command{command=reports:generate}: app::reports: Generating the monthly report
```

<!-- [Long-running commands](console.md#long-running-commands), such as `serve`, `schedule:work`, and `queue:work`, have no span of their own. Instead, each request, [scheduled task](scheduling.md), and [queued job](queues.md) they run has its own span. A scheduled task's `scheduled_task` span carries its description, and a job's `job` span carries its ID, name, connection, queue, and attempt. -->
`serve`, `schedule:work`, `queue:work`과 같은 [Long-running commands](console.md#long-running-commands)에는 자체 스팬이 없습니다. 대신 이들이 실행하는 각 요청, [scheduled task](scheduling.md), [queued job](queues.md)에 자체 스팬이 있습니다. 예약된 작업의 `scheduled_task` 스팬에는 작업 설명이 포함되고, 잡의 `job` 스팬에는 ID, 이름, 연결, 큐, 시도 횟수가 포함됩니다.

<a name="adding-context"></a>
<!-- ### Adding context -->
### Adding context

<!-- Sometimes every message a request writes should say who it was for, such as the tenant in a multi-tenant application. Laravel attaches the values you add with [`laravel::context::add`](context.md#adding-values) to every message written afterward in the request, including any failure it reports. In the `text` format, the values follow the message's own fields. In the `json` format, they're the line's `context` object: -->
때로는 멀티 테넌트 애플리케이션의 테넌트처럼, 요청이 기록하는 모든 메시지에 누구를 위한 요청인지 표시해야 합니다. Laravel은 [`laravel::context::add`](context.md#adding-values)으로 추가한 값을 해당 요청에서 이후에 기록되는 모든 메시지에 첨부하며, 요청이 보고하는 실패 메시지에도 첨부합니다. `text` 형식에서는 이 값들이 메시지 자체 필드 뒤에 표시됩니다. `json` 형식에서는 해당 줄의 `context` 객체에 해당합니다:

```text
INFO request{id=4bf92f… method=POST path=/posts/42/publish route=/posts/{post}/publish}: app::http::handlers::posts: Post published post.id=42 user.id=7 tenant="acme"
```

<!-- To keep a value out of the logs, add it with [`add_hidden`](context.md#hidden-values) instead. -->
값이 로그에 포함되지 않도록 하려면 대신 [`add_hidden`](context.md#hidden-values)으로 추가하세요.

<a name="errors-and-panics"></a>
<!-- ## Errors and panics -->
## Errors and panics

<!-- The [error handler](errors.md) logs each server error at the `error` level, with its type, where it happened, the errors that caused it, and the request's context. When a handler panics, the line includes the file and line where it panicked: -->
[error handler](errors.md)는 각 서버 오류를 `error` 수준으로 기록하며, 오류 유형, 발생 위치, 원인이 된 오류, 요청 컨텍스트를 함께 기록합니다. 핸들러에서 패닉이 발생하면 로그 행에 패닉이 발생한 파일과 줄이 포함됩니다:

```text
ERROR request{id=… method=GET path=/reports}: error reported error=No such file or directory (os error 2) type="core::io::error::Error" location=src/http/handlers/reports.rs:42:31 causes=[]
ERROR request{id=… method=GET path=/reports}: error reported error=panic at src/http/handlers/reports.rs:42:9: the disk is full type="laravel::exceptions::panic::Panic" causes=[]
```

<!-- The error handler logs only errors whose response has a `5xx` status. A `404` or a failed validation is an expected outcome, so it writes no `error` line. To keep a server error out of your logs too, [ignore its type](errors.md#ignoring-errors-by-type). -->
오류 핸들러는 응답 상태가 `5xx`인 오류만 기록합니다. `404` 또는 유효성 검사 실패는 예상된 결과이므로 `error` 로그 행을 기록하지 않습니다. 서버 오류도 로그에서 제외하려면 [ignore its type](errors.md#ignoring-errors-by-type).

<a name="framework-log-lines"></a>
<!-- ## Framework log lines -->
## Framework log lines

<!-- Laravel logs its own work under `laravel::` targets. Most of these lines are at the `debug` level, so the default `info` level hides them. To see them, raise a target's level. This filter shows every database query and cache operation: -->
Laravel은 자체 작업을 `laravel::` 대상에 기록합니다. 이러한 로그 행은 대부분 `debug` 수준이므로 기본 `info` 수준에서는 표시되지 않습니다. 이를 보려면 대상의 수준을 높이세요. 이 필터는 모든 데이터베이스 쿼리와 캐시 작업을 표시합니다:

```ini
LOG_LEVEL=info,laravel::cache=debug,sqlx::query=debug
```

<!--
| Target | Level | What it logs |
| --- | --- | --- |
| `laravel::request` | `info` | Each request as it finishes, with its `status` and `duration_ms` |
| `laravel::console` | `debug` | Each [console command](console.md) as it finishes, with its `exit_code` and `duration_ms` |
| `laravel::queue` | `debug` | Each [job](queues.md) a worker processes, with its `outcome` and `duration_ms` |
| `laravel::http::client` | `debug` | Each [outgoing request](http-client.md) as it finishes, with its `status` or `error`, and its `duration_ms` |
| `laravel::cache` | `debug` | Each key the [cache](cache.md#logging) reads, writes, or removes |
| `laravel::redis` | `debug` | Each [Redis](redis.md) command, without its arguments |
| `laravel::mail` | `debug` | Each email that a [mailer](mail.md#tracing-and-logging) sends |
| `laravel::view` | `debug` | Each [view](views.md) rendered, with its `duration_ms` |
| `sqlx::query` | `debug` | Each [database](database.md) statement. Statements slower than a second log at `warn` |
-->
| 대상 | 수준 | 기록하는 내용 |
| --- | --- | --- |
| `laravel::request` | `info` | 각 요청이 완료될 때 해당 요청의 `status` 및 `duration_ms`와 함께 기록 |
| `laravel::console` | `debug` | 각 [console command](console.md)이(가) 완료될 때 해당 `exit_code` 및 `duration_ms`와 함께 기록 |
| `laravel::queue` | `debug` | 워커가 처리하는 각 [job](queues.md) 및 해당 `outcome`와 `duration_ms` |
| `laravel::http::client` | `debug` | 각 [outgoing request](http-client.md)이(가) 완료될 때 해당 `status` 또는 `error` 및 `duration_ms`과(와) 함께 기록 |
| `laravel::cache` | `debug` | [cache](cache.md#logging)이 읽거나 쓰거나 제거하는 각 키 |
| `laravel::redis` | `debug` | 인수를 제외한 각 [Redis](redis.md) 명령 |
| `laravel::mail` | `debug` | [mailer](mail.md#tracing-and-logging)이(가) 보내는 각 이메일 |
| `laravel::view` | `debug` | 렌더링된 각 [view](views.md) 및 해당 `duration_ms` |
| `sqlx::query` | `debug` | 각 [database](database.md) 문. 실행 시간이 1초를 초과하는 문은 `warn` 수준으로 기록됩니다 |

<a name="sending-logs-elsewhere"></a>
<!-- ## Sending logs elsewhere -->
## Sending logs elsewhere

<!-- Your channels write to your server, but you may also want your errors in an error tracker, where your team gets notified. Any service that receives `tracing` events can receive your logs through its `tracing` layer. Add the layer alongside your channels with `with_logging` in `src/app.rs`, as the [Sentry](#sentry) example below does. A layer receives every message at every level, so filter it with `with_filter` from the `tracing_subscriber` crate. -->
채널은 서버에 로그를 기록하지만, 팀에 알림이 전달되는 오류 추적기에도 오류를 보내고 싶을 수 있습니다. `tracing` 이벤트를 수신하는 서비스라면 해당 서비스의 `tracing` 레이어를 통해 로그를 수신할 수 있습니다. 아래의 [Sentry](#sentry) 예제처럼 `src/app.rs`에서 `with_logging`를 사용해 채널과 함께 레이어를 추가하세요. 레이어는 모든 수준의 모든 메시지를 수신하므로, `tracing_subscriber` 크레이트의 `with_filter`로 필터링하세요.

<!-- A [service provider](providers.md) may add a layer too, through `app.logging()` in its `register` method. [Packages](packages.md#logging) shows how. To export traces instead of log messages, see [Tracing](tracing.md). -->
[service provider](providers.md)도 자신의 `register` 메서드에서 `app.logging()`을 통해 레이어를 추가할 수 있습니다. 방법은 [Packages](packages.md#logging)에 나와 있습니다. 로그 메시지 대신 트레이스를 내보내려면 [Tracing](tracing.md)을 참고하세요.

<a name="sentry"></a>
<!-- ### Sentry -->
### Sentry

<!-- To send errors to [Sentry](https://sentry.io), add the `sentry` crate with its `tracing` feature, and the `tracing-subscriber` crate. Then, in `src/app.rs`, add Sentry's `tracing` layer for errors, and start Sentry in a boot hook: -->
[Sentry](https://sentry.io)로 오류를 보내려면 `tracing` 기능을 활성화한 `sentry` 크레이트와 `tracing-subscriber` 크레이트를 추가하세요. 그런 다음 `src/app.rs`에서 오류를 위한 Sentry의 `tracing` 레이어를 추가하고, 부트 훅에서 Sentry를 시작하세요:

```rust
// src/app.rs
use laravel::Application;
use tracing_subscriber::Layer;
use tracing_subscriber::filter::LevelFilter;

Application::configure()
    .with_logging(|logging, _| {
        logging.layer(sentry::integrations::tracing::layer().with_filter(LevelFilter::ERROR));
    })
    .with_services(|app| {
        app.singleton(|_| async { Ok(sentry::init(sentry::ClientOptions::new())) });
    })
    .booted(|app| async move { app.resolve::<sentry::ClientInitGuard>().await.map(drop) })
```

<!-- Start Sentry in the boot hook, not in `main`. Your application loads `.env` into the process environment just before it boots, so `sentry::init` reads the `SENTRY_DSN` you set there. The container keeps the guard that `sentry::init` returns, and when your application exits, dropping the guard sends the events that are still waiting. Console commands often fail just before they exit, so without the guard, their last errors could be lost. -->
`main`이 아니라 부트 훅에서 Sentry를 시작하세요. 애플리케이션은 부팅 직전에 `.env`을 프로세스 환경에 로드하므로, `sentry::init`는 그곳에 설정한 `SENTRY_DSN`을 읽습니다. 컨테이너는 `sentry::init`가 반환하는 가드를 보관하며, 애플리케이션이 종료될 때 가드가 해제되면 아직 대기 중인 이벤트가 전송됩니다. 콘솔 명령은 종료 직전에 실패하는 경우가 많으므로, 가드가 없으면 마지막 오류가 유실될 수 있습니다.

<!-- The error handler logs every server error at the `error` level, so failures arrive in Sentry along with the errors you log yourself. Sentry's layer doesn't include the values you [add to the context](#adding-context). To send failures with those values, or to send failures somewhere a layer can't reach, register a [reporter](errors.md#reporting-errors), which may read the values with `context::all()`. -->
오류 핸들러는 모든 서버 오류를 `error` 수준으로 기록하므로, 직접 기록한 오류와 함께 실패 정보도 Sentry에 전달됩니다. Sentry의 레이어에는 [add to the context](#adding-context) 값이 포함되지 않습니다. 이러한 값과 함께 실패 정보를 보내거나 레이어가 도달할 수 없는 곳으로 실패 정보를 보내려면 [reporter](errors.md#reporting-errors)를 등록하세요. 이는 `context::all()`으로 해당 값을 읽을 수 있습니다.

<a name="installing-the-logger-yourself"></a>
<!-- ## Installing the logger yourself -->
## Installing the logger yourself

<!-- Your application's binary installs the logger for every [console command](console.md), including `serve`. If you serve your application from your own `main` function instead, install the logger yourself, and keep the guard it returns until your application stops. Dropping the guard writes any lines still waiting, and exports any waiting [spans](tracing.md): -->
애플리케이션의 바이너리는 `serve`을 포함한 모든 [console command](console.md)에 대해 로거를 설치합니다. 대신 직접 작성한 `main` 함수에서 애플리케이션을 서비스한다면, 로거를 직접 설치하고 반환된 가드를 애플리케이션이 중지될 때까지 유지하세요. 가드를 해제하면 아직 대기 중인 모든 줄이 기록되고, 대기 중인 모든 [spans](tracing.md)이 내보내집니다:

```rust
let app = app::create();
let _logs = app.init_logging()?;
```
