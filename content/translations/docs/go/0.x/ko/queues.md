<!-- # Queues -->
# Queues

- [Introduction](#introduction)
    - [Connections and queues](#connections-and-queues)
- [Configuration](#configuration)
    - [Drivers](#drivers)
    - [The jobs table](#the-jobs-table)
    - [Redis](#redis)
    - [Amazon SQS](#amazon-sqs)
    - [Laravel Cloud](#laravel-cloud)
    - [Defining your own connections](#defining-your-own-connections)
- [Creating jobs](#creating-jobs)
    - [Models in jobs](#models-in-jobs)
    - [Services in jobs](#services-in-jobs)
    - [Job names](#job-names)
- [Dispatching jobs](#dispatching-jobs)
    - [Connections, queues, and delays](#connections-queues-and-delays)
    - [Database transactions](#jobs-and-database-transactions)
    - [Synchronous dispatching](#synchronous-dispatching)
    - [Dispatching jobs in bulk](#dispatching-jobs-in-bulk)
    - [Unique jobs](#unique-jobs)
    - [Debounced jobs](#debounced-jobs)
- [Retries and timeouts](#job-options)
    - [Limiting errors](#limiting-errors)
- [Inside a job](#inside-a-job)
    - [Releasing, deleting, and failing](#releasing-deleting-and-failing)
    - [Handling failures](#handling-failures)
- [Job middleware](#job-middleware)
    - [Defining middleware](#defining-middleware)
    - [Assigning middleware to jobs](#assigning-middleware-to-jobs)
- [Job chains](#job-chains)
    - [Adding jobs to the chain](#adding-jobs-to-the-chain)
    - [Chain failures](#chain-failures)
- [Job batches](#job-batches)
    - [The batches tables](#the-batches-tables)
    - [Batch callbacks](#batch-callbacks)
    - [Chains and batches](#chains-and-batches)
    - [Adding jobs and cancelling batches](#adding-jobs-and-cancelling-batches)
    - [Inspecting batches](#inspecting-batches)
    - [Batch failures](#batch-failures)
    - [Pruning batches](#pruning-batches)
- [Running the worker](#running-the-worker)
    - [Worker options](#worker-options)
    - [Worker concurrency](#worker-concurrency)
    - [Running workers in production](#running-workers-in-production)
    - [Running workers on Laravel Cloud](#laravel-cloud-workers)
    - [Restarting workers](#restarting-workers)
    - [Pausing queues](#pausing-queues)
    - [Counting jobs](#counting-jobs)
- [Failed jobs](#failed-jobs)
- [Events](#events)
- [Writing a driver](#writing-a-driver)
- [Testing](#testing)
    - [Faking the queue](#faking-the-queue)
    - [Testing a job](#testing-a-job)
    - [Testing chains](#testing-chains)
    - [Testing batches](#testing-batches)
    - [Testing the worker](#testing-the-worker)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- While building your web application, you may have work that takes too long to do while a user waits, such as transcoding an uploaded podcast or sending a batch of emails. Queues let you defer that work as a job, so your application responds right away while a separate queue worker process handles it in the background. -->
웹 애플리케이션에는 업로드한 팟캐스트 변환이나 대량 이메일 전송처럼 사용자가 기다리기에는 오래 걸리는 작업이 있습니다. 큐를 사용하면 이를 잡으로 미루고 애플리케이션은 즉시 응답하며, 별도의 큐 워커 프로세스가 백그라운드에서 처리합니다.

<!-- Laravel provides one queueing API across your database, Redis, Amazon SQS, and Laravel Cloud's managed queues, so your jobs need no changes when you move from one to another. Each job is a struct with a `Handle` method that runs when a worker started with `laravel queue:work` picks it up. -->
Laravel은 데이터베이스, Redis, Amazon SQS, Laravel Cloud 관리형 큐에 같은 API를 제공하므로 전환할 때 잡을 수정할 필요가 없습니다. 잡은 `Handle` 메서드가 있는 구조체이며, `laravel queue:work`로 시작한 워커가 가져오면 실행합니다.

<!-- For quick work that you can afford to lose in a crash, [`r.Background`](context.md#background-work) runs in the current process without a queue. Some features also queue their work for you: [mail](mail.md#queueing-mail) and [notifications](notifications.md#queueing-notifications) send from a worker when you call `Queue` in place of `Send`, and a [queued listener](events.md#queued-listeners) runs an event's listener on the queue. -->
충돌 시 유실되어도 괜찮은 짧은 작업은 [`r.Background`](context.md#background-work)로 현재 프로세스에서 큐 없이 실행합니다. 일부 기능은 직접 큐를 사용합니다. [mail](mail.md#queueing-mail)과 [notifications](notifications.md#queueing-notifications)는 `Send` 대신 `Queue`를 호출하면 워커에서 전송하고, [queued listener](events.md#queued-listeners)는 이벤트 리스너를 큐에서 실행합니다.

<a name="connections-and-queues"></a>
<!-- ### Connections and queues -->
### Connections and queues

<!-- Before you dispatch a job, it's important to know the difference between connections and queues. A connection is a backend that keeps jobs, like your database or a Redis server. A queue is a named list of jobs on a connection, and a connection may have any number of them. -->
작업을 디스패치하기 전에 커넥션과 큐의 차이를 알아두는 것이 중요합니다. 커넥션은 데이터베이스나 Redis 서버처럼 작업을 보관하는 백엔드입니다. 큐는 커넥션에 있는 이름이 지정된 작업 목록이며, 하나의 커넥션에는 개수 제한 없이 큐를 둘 수 있습니다.

<!-- When you dispatch a job without specifying a queue, it's pushed onto the connection's `default` queue. Using separate queues lets you prioritize work. For example, you may push urgent jobs onto a `high` queue and instruct your worker to process them first: -->
큐를 지정하지 않고 작업을 디스패치하면 해당 작업은 커넥션의 `default` 큐에 들어갑니다. 큐를 분리하면 작업의 우선순위를 정할 수 있습니다. 예를 들어, 긴급한 작업을 `high` 큐에 넣고 워커가 해당 작업을 먼저 처리하도록 지시할 수 있습니다:

```shell
laravel queue:work --queue=high,default
```

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel uses the `database` queue connection and stores queued jobs in a `jobs` table on your default database connection. An application without `DATABASE_URL` uses the `sync` connection instead, which runs each job as soon as it's dispatched. You may choose a different connection or customize the defaults through your environment variables: -->
기본적으로 `database` 큐 연결을 사용하고 기본 데이터베이스 연결의 `jobs` 테이블에 잡을 저장합니다. `DATABASE_URL`이 없으면 디스패치 즉시 실행하는 `sync`를 사용합니다. 환경 변수로 다른 연결을 선택하거나 기본값을 바꿀 수 있습니다.

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `QUEUE_CONNECTION` | The default connection | `database`, or `sync` without a database |
| `QUEUE_CACHE_STORE` | The cache store for worker signals, job error counts, unique job locks, and debounce state | The default cache store |
| `DB_QUEUE_CONNECTION`, `DB_QUEUE_TABLE`, `DB_QUEUE` | The `database` connection's [database connection](database.md#using-more-than-one-database), table, and default queue | The default database, `jobs`, and `default` |
| `REDIS_QUEUE_CONNECTION`, `REDIS_QUEUE` | The `redis` connection's Redis connection and default queue | `default` and `default` |
| `DB_QUEUE_FAILED_CONNECTION`, `DB_QUEUE_FAILED_TABLE` | Where [failed jobs](#failed-jobs) are stored | The default database and `failed_jobs` |
-->
| 변수 | 설정 대상 | 기본값 |
| --- | --- | --- |
| `QUEUE_CONNECTION` | 기본 연결 | `database`, 데이터베이스가 없으면 `sync` |
| `QUEUE_CACHE_STORE` | 워커 신호, 잡 오류 횟수, 고유 잡 잠금, 디바운스 상태를 위한 캐시 스토어 | 기본 캐시 스토어 |
| `DB_QUEUE_CONNECTION`, `DB_QUEUE_TABLE`, `DB_QUEUE` | `database` 연결의 [database connection](database.md#using-more-than-one-database), 테이블, 기본 큐 | 기본 데이터베이스, `jobs`, `default` |
| `REDIS_QUEUE_CONNECTION`, `REDIS_QUEUE` | `redis` 연결의 Redis 연결과 기본 큐 | `default` 및 `default` |
| `DB_QUEUE_FAILED_CONNECTION`, `DB_QUEUE_FAILED_TABLE` | [failed jobs](#failed-jobs)이 저장되는 위치 | 기본 데이터베이스 및 `failed_jobs` |

<!-- The [Amazon SQS](#amazon-sqs) and [Laravel Cloud](#laravel-cloud) connections have their own environment variables. -->
[Amazon SQS](#amazon-sqs)와 [Laravel Cloud](#laravel-cloud)에는 각각 별도의 환경 변수가 있습니다.

<a name="drivers"></a>
<!-- ### Drivers -->
### Drivers

<!-- Laravel includes several built-in queue drivers: -->
Laravel은 다음 큐 드라이버를 기본 제공합니다.

<!--
| Driver | Behavior |
| --- | --- |
| `database` | Stores jobs in a [table](#the-jobs-table) on one of your [database connections](database.md) |
| `redis` | Stores jobs in [Redis](#redis) |
| `sqs` | Pushes jobs to [Amazon SQS](#amazon-sqs) queues |
| `cloud` | Pushes jobs to [Laravel Cloud's managed queues](#laravel-cloud) |
| `sync` | Runs each job as soon as you dispatch it, in the current process, and returns its error from the dispatch |
| `discard` | Discards dispatched jobs without running them |
-->
| 드라이버 | 동작 |
| --- | --- |
| `database` | [database connections](database.md) 중 하나의 [table](#the-jobs-table)에 작업을 저장합니다 |
| `redis` | 작업을 [Redis](#redis)에 저장합니다 |
| `sqs` | 작업을 [Amazon SQS](#amazon-sqs) 큐에 푸시합니다 |
| `cloud` | 작업을 [Laravel Cloud's managed queues](#laravel-cloud)에 푸시합니다 |
| `sync` | 각 작업을 디스패치하는 즉시 현재 프로세스에서 실행하고, 디스패치에서 해당 작업의 오류를 반환합니다 |
| `discard` | 디스패치된 작업을 실행하지 않고 폐기합니다 |

<!-- The `sync` driver is useful during local development when you don't want to run a separate worker, and Laravel uses it by default in tests. To turn queued work off entirely, set `QUEUE_CONNECTION=discard`. -->
`sync`는 로컬 개발에서 별도 워커를 실행하고 싶지 않을 때 유용하며 테스트에서도 기본입니다. 큐 작업을 완전히 끄려면 `QUEUE_CONNECTION=discard`를 설정하세요.

<a name="the-jobs-table"></a>
<!-- ### The jobs table -->
### The jobs table

<!-- The `database` driver stores queued jobs in a `jobs` table and moves permanently [failed jobs](#failed-jobs) to a `failed_jobs` table, so you can inspect and retry them later. Your application's `create_jobs_table` migration creates these tables and the [batch tables](#the-batches-tables) using `queue.CreateTables(ctx)`, so run your migrations before dispatching jobs: -->
`database` 드라이버는 대기 잡을 `jobs`에 저장하고 영구 [failed jobs](#failed-jobs)를 `failed_jobs`로 옮겨 나중에 검사·재시도할 수 있게 합니다. `create_jobs_table` 마이그레이션은 `queue.CreateTables(ctx)`로 이 테이블과 [batch tables](#the-batches-tables)를 만드므로, 디스패치 전에 마이그레이션을 실행하세요.

```shell
laravel migrate
```

<!-- If you need to add the queue tables to an existing application, call `queue.CreateTables(ctx)` inside a [migration](migrations.md). It creates `jobs`, `failed_jobs`, `job_batches`, and `job_batch_jobs` using your configured table names (`DB_QUEUE_TABLE` and `DB_QUEUE_FAILED_TABLE`). Permanently failed jobs are written to `failed_jobs` whichever queue driver you use, except on [Laravel Cloud](#laravel-cloud), where managed queues keep failed jobs in the Laravel Cloud dashboard so you can inspect, retry, or delete them there instead. If you'd rather discard failed jobs than store them, set `cfg.Queue.Failed.Discard` in your options' [`configure` function](configuration.md#changing-laravels-configuration): -->
기존 앱에 테이블을 추가하려면 [migration](migrations.md)에서 `queue.CreateTables(ctx)`를 호출하세요. 설정한 이름(`DB_QUEUE_TABLE`, `DB_QUEUE_FAILED_TABLE`)으로 `jobs`, `failed_jobs`, `job_batches`, `job_batch_jobs`를 만듭니다. 어떤 드라이버를 사용해도 영구 실패 잡은 `failed_jobs`에 기록하지만, [Laravel Cloud](#laravel-cloud)는 대시보드에 보관하여 검사·재시도·삭제하게 합니다. 실패 잡을 보관하지 않고 버리려면 옵션의 [`configure` function](configuration.md#changing-laravels-configuration)에서 `cfg.Queue.Failed.Discard`를 설정하세요.

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Queue.Failed.Discard = true
}
```

<a name="redis"></a>
<!-- ### Redis -->
### Redis

<!-- To store queued jobs in Redis, configure a [Redis connection](redis.md#configuration) and set `QUEUE_CONNECTION=redis`. The `redis` queue connection uses the `default` Redis connection, which `REDIS_URL` and `REDIS_DB` set, and which defaults to database 0 of `redis://127.0.0.1:6379`. -->
Redis에 저장하려면 [Redis connection](redis.md#configuration)을 설정하고 `QUEUE_CONNECTION=redis`를 지정하세요. `redis` 큐 연결은 `REDIS_URL`, `REDIS_DB`로 설정하는 `default` Redis 연결을 사용하며, 기본은 `redis://127.0.0.1:6379`의 데이터베이스 0입니다.

<!-- Store queued jobs in a separate Redis database from your [cache](cache.md), since flushing the cache clears every key in that database. By default, the `default` Redis connection uses database 0 and the `cache` connection uses database 1. If your `REDIS_URL` names a database number, both connections share it, so you should add a dedicated Redis connection for queues and set `REDIS_QUEUE_CONNECTION` to its name: -->
캐시 비우기는 해당 데이터베이스의 모든 키를 지우므로 잡은 [cache](cache.md)와 별도 Redis 데이터베이스에 저장하세요. 기본 `default` 연결은 데이터베이스 0, `cache`는 1을 사용합니다. `REDIS_URL`에 번호가 있으면 둘 다 그것을 공유하므로, 큐 전용 연결을 추가하고 `REDIS_QUEUE_CONNECTION`에 이름을 지정해야 합니다.

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Redis.Connections["queues"] = config.RedisConnection{
		URL: env.String("REDIS_QUEUES_URL", "redis://queues.internal:6379"),
	}
}
```

<!-- Because Laravel doesn't prefix queue keys, separate applications should use their own Redis servers or databases. Failed jobs and [batches](#job-batches) still go to your database, so keep the [jobs table migration](#the-jobs-table) if you use them. -->
Laravel은 큐 키에 접두사를 붙이지 않으므로 앱마다 별도 Redis 서버나 데이터베이스를 사용하세요. 실패 잡과 [batches](#job-batches)는 여전히 데이터베이스에 저장되므로 사용한다면 [jobs table migration](#the-jobs-table)을 유지하세요.

<a name="blocking"></a>
<!-- #### Blocking -->
#### Blocking

<!-- By default, an idle worker sleeps for `--sleep` seconds before polling for new jobs. With `BlockFor`, the worker instead waits on Redis for up to that long, and claims a job the moment one is pushed. Set `BlockFor` on the `redis` connection in your `configure` function: -->
대기 워커는 기본적으로 `--sleep`초 쉰 뒤 폴링합니다. `BlockFor`를 설정하면 Redis에서 그 시간까지 기다리다가 잡이 추가되는 즉시 가져옵니다. `configure`에서 `redis` 연결의 `BlockFor`를 설정하세요.

```go
redisQueue := cfg.Queue.Connections["redis"]
redisQueue.BlockFor = 5 * time.Second
cfg.Queue.Connections["redis"] = redisQueue
```

<a name="amazon-sqs"></a>
<!-- ### Amazon SQS -->
### Amazon SQS

<!-- To use [Amazon SQS](https://aws.amazon.com/sqs/) for your queues, set `QUEUE_CONNECTION=sqs`. You may configure the `sqs` connection using these environment variables: -->
큐에 [Amazon SQS](https://aws.amazon.com/sqs/)을 사용하려면 `QUEUE_CONNECTION=sqs`을 설정하세요. 다음 환경 변수를 사용하여 `sqs` 연결을 구성할 수 있습니다:

<!--
| Variable | Description | Default |
| --- | --- | --- |
| `SQS_REGION` | The AWS region for your queues | `AWS_DEFAULT_REGION`, then the [region AWS finds](filesystem.md#aws-credentials) (`AWS_REGION`, for example) |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | AWS credentials | The [default credential chain](filesystem.md#aws-credentials) (like a container's IAM role) |
| `SQS_PREFIX` | Base URL for your queues (`https://sqs.us-east-1.amazonaws.com/123456789012`) | Look up each queue's URL by name |
| `SQS_SUFFIX` | Suffix appended to every queue name (`-production`) | None |
| `SQS_QUEUE` | The connection's default queue | `default` |
| `AWS_ENDPOINT_URL_SQS` | Custom SQS endpoint (like a local emulator) | AWS's endpoint for the region |
| `SQS_OVERFLOW_ENABLED`, `SQS_OVERFLOW_STORE` | Stores payloads that exceed SQS limits in a cache store | Off, using the default cache store |
-->
| 변수 | 설명 | 기본값 |
| --- | --- | --- |
| `SQS_REGION` | 큐의 AWS 리전 | `AWS_DEFAULT_REGION`, 그다음 [region AWS finds](filesystem.md#aws-credentials)(예: `AWS_REGION`) |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | AWS 자격 증명 | [default credential chain](filesystem.md#aws-credentials)(예: 컨테이너의 IAM 역할) |
| `SQS_PREFIX` | 큐의 기본 URL(`https://sqs.us-east-1.amazonaws.com/123456789012`) | 각 큐의 URL을 이름으로 조회 |
| `SQS_SUFFIX` | 모든 큐 이름에 추가되는 접미사(`-production`) | 없음 |
| `SQS_QUEUE` | 연결의 기본 큐 | `default` |
| `AWS_ENDPOINT_URL_SQS` | 사용자 지정 SQS 엔드포인트(예: 로컬 에뮬레이터) | 해당 리전의 AWS 엔드포인트 |
| `SQS_OVERFLOW_ENABLED`, `SQS_OVERFLOW_STORE` | SQS 제한을 초과하는 페이로드를 캐시 스토어에 저장 | 비활성화, 기본 캐시 스토어 사용 |

<!-- Each queue name maps directly to an SQS queue. With the prefix and suffix above, the `emails` queue resolves to `https://sqs.us-east-1.amazonaws.com/123456789012/emails-production`. Because Laravel doesn't create SQS queues, create them in AWS first. To enable long polling so idle workers wait for new jobs efficiently, set each queue's receive message wait time in AWS, up to 20 seconds. -->
각 큐 이름은 SQS 큐에 직접 매핑됩니다. 위의 접두사와 접미사를 사용하면 `emails` 큐는 `https://sqs.us-east-1.amazonaws.com/123456789012/emails-production`로 해석됩니다. Laravel은 SQS 큐를 생성하지 않으므로 먼저 AWS에서 큐를 생성하세요. 유휴 워커가 새 작업을 효율적으로 기다리도록 롱 폴링을 활성화하려면 AWS에서 각 큐의 메시지 수신 대기 시간을 최대 20초로 설정하세요.

<!-- You may dispatch jobs with delays longer than SQS's 15-minute limit, and Laravel holds them until they're due. Because failed jobs from SQS are written to the [`failed_jobs` table](#the-jobs-table), keep that migration unless you discard failed jobs. -->
SQS의 15분 제한보다 긴 지연도 지정할 수 있으며 Laravel이 예정 시각까지 보관합니다. SQS의 실패 잡은 [`failed_jobs` table](#the-jobs-table)에 기록하므로, 버리도록 설정한 경우를 제외하면 마이그레이션을 유지하세요.

<a name="fifo-queues"></a>
<!-- #### FIFO queues -->
#### FIFO queues

<!-- Any queue name ending in `.fifo` is treated as an SQS FIFO queue, which processes the jobs within each message group one at a time, in dispatch order. When `SQS_SUFFIX` is set, Laravel inserts it before `.fifo`, so `orders.fifo` becomes `orders-production.fifo`. Use `OnGroup` to assign a message group; jobs dispatched without one share a single group. For example, this handler gives each customer a group of their own, so one customer's orders ship in the order they were placed while other customers' orders ship alongside them: -->
이름이 `.fifo`로 끝나면 메시지 그룹 안에서 디스패치 순서대로 하나씩 처리하는 SQS FIFO 큐로 취급합니다. `SQS_SUFFIX`를 설정하면 Laravel이 그 값을 `.fifo` 앞에 삽입하므로 `orders.fifo`가 `orders-production.fifo`가 됩니다. `OnGroup`으로 그룹을 지정하며, 미지정 잡은 한 그룹을 공유합니다. 다음 핸들러는 고객별로 그룹을 나눠 한 고객의 주문은 주문 순서대로 배송하면서 다른 고객의 주문도 병행합니다.

```go
func Ship(r *web.Request) *web.Response {
	order, err := model.FromRoute[models.Order](r)
	if err != nil {
		return web.Fail(err)
	}

	_, err = queue.OnQueue("orders.fifo").
		OnGroup(fmt.Sprintf("customer-%d", order.CustomerID)).
		Dispatch(r, jobs.ShipOrder{OrderID: order.ID})
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- A [chain](#job-chains) or [batch](#job-batches) dispatched with `OnGroup` puts every one of its jobs in the group. -->
`OnGroup`를 사용하여 디스패치한 [chain](#job-chains) 또는 [batch](#job-batches)은 모든 작업을 해당 그룹에 넣습니다.

<!-- SQS FIFO queues drop any job whose deduplication ID matches another job dispatched within the last five minutes. By default, Laravel generates a unique ID for each dispatch, so duplicate dispatches run separately. To deduplicate jobs instead (for example, when a customer clicks the ship button twice), pass your own `DeduplicationID`: -->
SQS FIFO 큐는 중복 제거 ID가 지난 5분 이내에 디스패치된 다른 작업과 일치하는 작업을 모두 삭제합니다. 기본적으로 Laravel은 디스패치할 때마다 고유 ID를 생성하므로 중복으로 디스패치된 작업도 각각 실행됩니다. 대신 작업의 중복을 제거하려면(예를 들어 고객이 배송 버튼을 두 번 클릭하는 경우) 직접 지정한 `DeduplicationID`을 전달하세요:

```go
_, err := queue.OnQueue("orders.fifo").
	DeduplicationID(fmt.Sprintf("ship-order-%d", order.ID)).
	Dispatch(r, jobs.ShipOrder{OrderID: order.ID})
```

<!-- A deduplication ID names one job. A chain dispatched with `DeduplicationID` gives it to its first job, while `Bulk` or a batch of more than one job fails to dispatch, since the queue would keep only the first of them. -->
중복 제거 ID는 잡 하나를 나타냅니다. 체인에 `DeduplicationID`를 주면 첫 잡에 적용됩니다. `Bulk`나 잡 두 개 이상의 배치는 첫 번째만 남게 되므로 디스패치에 실패합니다.

<!-- SQS FIFO queues don't support per-message delays, so dispatch delayed jobs to a standard queue. Other drivers ignore `OnGroup` and `DeduplicationID`. -->
FIFO는 메시지별 지연을 지원하지 않으므로 지연 잡은 표준 큐로 보내세요. 다른 드라이버는 `OnGroup`과 `DeduplicationID`를 무시합니다.

<a name="large-payloads"></a>
<!-- #### Large payloads -->
#### Large payloads

<!-- SQS messages are limited to 1 MiB, and dispatching a larger job returns an error. To support larger payloads, set `SQS_OVERFLOW_ENABLED=true`. Oversized payloads are then stored in your [cache](cache.md) while the SQS message carries only the cache key. Set `SQS_OVERFLOW_STORE` to choose a specific store, or omit it to use your default store. Make sure you use a cache store that every process shares, such as `database` or `redis`, so all workers can read the payload. -->
SQS 메시지는 1 MiB로 제한되어 더 큰 잡은 오류가 납니다. `SQS_OVERFLOW_ENABLED=true`를 설정하면 큰 페이로드를 [cache](cache.md)에 저장하고 메시지에는 키만 넣습니다. `SQS_OVERFLOW_STORE`로 저장소를 지정하거나 생략해 기본값을 사용하세요. 모든 워커가 읽을 수 있도록 `database`나 `redis`처럼 모든 프로세스가 공유하는 저장소를 사용해야 합니다.

<a name="laravel-cloud"></a>
<!-- ### Laravel Cloud -->
### Laravel Cloud

<!-- On [Laravel Cloud](https://laravel.com/cloud), managed queues provide fully managed, auto-scaling queue infrastructure with no AWS setup. Because managed queues scale automatically to absorb sudden bursts of jobs, you don't need to provision SQS queues, manage IAM credentials, or size queue servers yourself. Applications with managed queues receive a preconfigured `cloud` connection automatically; set `QUEUE_CONNECTION=cloud` to use it as your default connection. -->
[Laravel Cloud](https://laravel.com/cloud)의 관리형 큐는 AWS 설정 없이 완전 관리 및 자동 확장 인프라를 제공합니다. 갑작스러운 잡 증가에 자동 대응하므로 직접 SQS 큐, IAM 자격 증명, 서버 용량을 관리할 필요가 없습니다. 사전 설정된 `cloud` 연결을 자동으로 받으며, `QUEUE_CONNECTION=cloud`로 기본 연결을 지정합니다.

<!-- Managed queues are backed by SQS, so they support every [`sqs` driver](#amazon-sqs) feature, including [FIFO queues](#fifo-queues) and [large payloads](#large-payloads). You may turn on payload overflow from Laravel Cloud's queue settings, or with `CLOUD_QUEUE_OVERFLOW_ENABLED` and `CLOUD_QUEUE_OVERFLOW_STORE`. The Laravel Cloud dashboard tracks each job's progress and stores permanently failed jobs instead of writing them to your `failed_jobs` table, so you can inspect, retry, or delete failed jobs directly from the dashboard. -->
관리형 큐는 SQS 기반이므로 [FIFO queues](#fifo-queues), [large payloads](#large-payloads) 등 모든 [`sqs` driver](#amazon-sqs) 기능을 지원합니다. Cloud 큐 설정이나 `CLOUD_QUEUE_OVERFLOW_ENABLED`, `CLOUD_QUEUE_OVERFLOW_STORE`로 페이로드 오버플로를 켤 수 있습니다. 대시보드가 진행 상태를 추적하고 영구 실패 잡을 `failed_jobs` 대신 보관하므로 그곳에서 검사·재시도·삭제할 수 있습니다.

<a name="defining-your-own-connections"></a>
<!-- ### Defining your own connections -->
### Defining your own connections

<!-- When you need an additional connection (for example, a `reports` connection that stores its jobs in a `report_jobs` table on the `reporting` [database connection](database.md#using-more-than-one-database)), add it to `cfg.Queue.Connections` in your options' [`configure` function](configuration.md#changing-laravels-configuration). Laravel calls `configure` with the default connections already in place, for your application and its tests, and several connections may share the same driver with different settings: -->
추가 연결이 필요한 경우(예를 들어 `reporting` [database connection](database.md#using-more-than-one-database)의 `report_jobs` 테이블에 작업을 저장하는 `reports` 연결), 옵션의 [`configure` function](configuration.md#changing-laravels-configuration)에서 `cfg.Queue.Connections`에 추가하세요. Laravel은 애플리케이션과 해당 테스트를 위해 기본 연결이 이미 설정된 상태에서 `configure`을 호출하며, 여러 연결이 서로 다른 설정으로 동일한 드라이버를 공유할 수 있습니다:

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Queue.Connections["reports"] = config.QueueConnection{
		Driver:     "database",
		Connection: "reporting",
		Table:      "report_jobs",
		Queue:      "reports",
	}
}
```

<!-- You may then dispatch jobs to the connection by name, as [Connections, queues, and delays](#connections-queues-and-delays) shows. -->
이후 [Connections, queues, and delays](#connections-queues-and-delays)처럼 연결 이름으로 디스패치할 수 있습니다.

<a name="creating-jobs"></a>
<!-- ## Creating jobs -->
## Creating jobs

<!-- A job is a struct with a `Handle(ctx context.Context) error` method. New applications keep their jobs in the `jobs` package, and list a value of each job type in `jobs.All`, so a worker can find a job's type when it runs. The `make:job` command writes a new job and adds it to that list: -->
잡은 `Handle(ctx context.Context) error`를 가진 구조체입니다. 새 앱은 `jobs` 패키지에 두고 `jobs.All`에 각 타입의 값을 나열해 워커가 타입을 찾게 합니다. `make:job`은 새 잡을 작성하고 목록에 추가합니다.

```shell
laravel make:job ProcessPodcast
```

<!-- For example, consider a podcast publishing application that processes each uploaded episode before publishing it. This job receives a podcast's ID and reads the `models.Podcast` when it runs: -->
업로드한 에피소드를 공개 전에 처리하는 팟캐스트 앱을 생각해 보겠습니다. 이 잡은 ID를 받고 실행할 때 `models.Podcast`를 읽습니다.

```go
// jobs/process_podcast.go
package jobs

import (
	"context"

	"go.laravel.com/model"

	"app/models"
	"app/store"
)

type ProcessPodcast struct {
	PodcastID int64
}

func (j ProcessPodcast) Handle(ctx context.Context) error {
	podcast, err := model.Find[models.Podcast](ctx, j.PodcastID)
	if err != nil {
		return err
	}

	return store.ProcessPodcast(ctx, podcast)
}
```

<!-- When you write a job by hand, add it to `jobs.All` yourself: -->
직접 작성한 잡은 `jobs.All`에도 직접 추가하세요.

```go
// jobs/jobs.go
package jobs

var All = []any{
	ProcessPodcast{},
}
```

<!-- A job may also live in your own package, beside the code that dispatches it. For example, a `FulfillOrder` job may live in `store`, beside the `store.PlaceOrder` function that queues it. If `FulfillOrder` lived in `jobs`, it would import `store` for its work while `store` imported `jobs` to dispatch it, and Go doesn't allow that import cycle. To write such a job, name its package before the type: -->
작업을 디스패치하는 코드 옆에, 자체 패키지 안에 작업을 둘 수도 있습니다. 예를 들어 `FulfillOrder` 작업은 이를 큐에 넣는 `store.PlaceOrder` 함수 옆의 `store`에 둘 수 있습니다. `FulfillOrder`이 `jobs`에 있다면, 작업을 수행하기 위해 `store`을 임포트하고, `store`은 이 작업을 디스패치하기 위해 `jobs`을 임포트하게 되는데, Go는 이러한 순환 임포트를 허용하지 않습니다. 이런 작업을 작성하려면 타입 앞에 패키지 이름을 지정하세요:

```shell
laravel make:job store.FulfillOrder
```

<!-- The command writes `store/fulfill_order.go` and lists `store.FulfillOrder{}` in `jobs.All`. To learn more about organizing your application's packages, check out the structure guide's section on [adding your own packages](structure.md#adding-your-own-packages). -->
명령어는 `store/fulfill_order.go`를 작성하고 `jobs.All`에 `store.FulfillOrder{}`를 등록합니다. 애플리케이션의 패키지 구성에 관한 자세한 내용은 구조 가이드의 [adding your own packages](structure.md#adding-your-own-packages)를 참고하세요.

<!-- Because the queue stores a job's exported fields as JSON until a worker runs it, a job should carry plain data or [models](#models-in-jobs) rather than database connections or open files. A `json` tag renames a field, and `json:"-"` leaves one out. -->
큐는 워커가 작업을 실행할 때까지 작업의 공개 필드를 JSON으로 저장하므로, 작업에는 데이터베이스 연결이나 열린 파일 대신 일반 데이터 또는 [models](#models-in-jobs)을 담아야 합니다. `json` 태그는 필드 이름을 변경하고, `json:"-"`는 필드를 제외합니다.

<!-- `Handle` returns `nil` when the job succeeds, or an error to fail it. Its `ctx` carries your application, so the job reaches the database, the cache, the queue, and your configuration through `ctx`, as a command does, though there is no HTTP request, session, or logged-in user. Laravel carries the [log values](context.md#adding-to-the-context) of the context that dispatched the job (like the active tenant) into the job's `ctx`. -->
`Handle`은 작업이 성공하면 `nil`을 반환하고, 실패하게 하려면 오류를 반환합니다. 작업의 `ctx`에는 애플리케이션이 담겨 있으므로, 작업은 명령과 마찬가지로 `ctx`를 통해 데이터베이스, 캐시, 큐, 설정에 접근하지만 HTTP 요청, 세션, 로그인한 사용자는 없습니다. Laravel은 작업을 디스패치한 컨텍스트의 [log values](context.md#adding-to-the-context)(예: 활성 테넌트)을 작업의 `ctx`로 전달합니다.

<a name="models-in-jobs"></a>
<!-- ### Models in jobs -->
### Models in jobs

<!-- Instead of storing an ID and reading the record yourself, a job may store [models](models.md) directly as fields. Tag a model field `queue:"model"`, and the queue stores only the model's ID. Before `Handle` runs, the worker reads the row again, so your job always works with fresh data: -->
ID를 저장하고 직접 조회하는 대신 [models](models.md)를 필드로 넣을 수 있습니다. `queue:"model"` 태그를 붙이면 ID만 저장합니다. 워커가 `Handle` 전에 행을 다시 읽으므로 항상 최신 데이터를 사용합니다.

```go
// jobs/send_welcome_email.go
package jobs

import (
	"context"

	"app/models"
)

type SendWelcomeEmail struct {
	User models.User `queue:"model"`
}

func (j SendWelcomeEmail) Handle(ctx context.Context) error {
	// Send the welcome email to j.User.Email...

	return nil
}
```

<!-- Pass a model you've saved when dispatching (`jobs.SendWelcomeEmail{User: user}`), because a model without an ID fails the dispatch. A `*models.User` field also stores only the user's ID and may be nil, and a `[]models.User` field stores each user's ID. Relationships aren't stored, so load any relationships `Handle` needs with `model.Load(ctx, &j.User, "posts")`. -->
ID가 없는 모델은 디스패치를 실패하게 하므로, 디스패치할 때는 저장한 모델을 전달하세요(`jobs.SendWelcomeEmail{User: user}`). `*models.User` 필드도 사용자의 ID만 저장하며 nil일 수 있고, `[]models.User` 필드는 각 사용자의 ID를 저장합니다. 관계는 저장되지 않으므로 `Handle`에 필요한 관계는 `model.Load(ctx, &j.User, "posts")`로 로드하세요.

<!-- If a model lives in [another database](database.md#using-more-than-one-database) (like a reporting database), name its connection in the tag: -->
모델이 [another database](database.md#using-more-than-one-database)(예: 보고용 데이터베이스)에 있다면 태그에 해당 연결의 이름을 지정하세요:

```go
type SummarizeRegion struct {
	Region models.Region `queue:"model,connection=reporting"`
}
```

<!-- If a model's row no longer exists when the job runs, the worker deletes the job without running it. For example, there's no reason to send a welcome email to a user who has already deleted their account, and retrying the job couldn't bring the row back anyway. The worker logs each job it deletes this way at the `INFO` level, naming the missing model and its IDs, and the [`JobProcessed`](#events) event for the job reports the `queue.MissingModels` outcome. For a slice field, the worker leaves out the models whose rows are gone, and the job runs with the rest. -->
실행 시 행이 없으면 워커가 실행하지 않고 삭제합니다. 이미 탈퇴한 사용자에게 환영 메일을 보낼 필요가 없고 재시도해도 행이 돌아오지 않기 때문입니다. 워커는 누락 모델과 ID를 포함해 `INFO`로 기록하고 [`JobProcessed`](#events)는 `queue.MissingModels` 결과를 보고합니다. 슬라이스 필드는 없어진 모델만 제외하고 나머지로 실행합니다.

<!-- When the deleted job is part of a [chain](#job-chains), the rest of the chain doesn't run, and the [chain's `Catch` callback](#chain-failures) isn't called, since no job failed. In a [batch](#job-batches), the job and the rest of its chain count as skipped, so the batch can still finish and run its `Then` callbacks. -->
삭제된 잡이 [chain](#job-chains)에 속하면 나머지도 실행하지 않습니다. 실패가 없으므로 [chain's `Catch` callback](#chain-failures)도 호출하지 않습니다. [batch](#job-batches)에서는 잡과 체인의 나머지를 건너뜀으로 집계하므로 배치는 완료되고 `Then`을 실행할 수 있습니다.

<!-- If a deleted row means something went wrong, such as a payment job whose invoice should never disappear, or a chain that must undo its earlier steps in `Catch`, set the `FailWhenMissingModels` option to fail the job permanently with a `*queue.MissingModelsError` instead: -->
사라지면 안 되는 청구서의 결제 잡이나 `Catch`에서 앞 단계를 되돌려야 하는 체인처럼 행 삭제가 문제라면, `FailWhenMissingModels`로 `*queue.MissingModelsError`와 함께 영구 실패하게 하세요.

```go
func (ChargeInvoice) JobOptions() queue.Options {
	return queue.Options{FailWhenMissingModels: true}
}
```

<!-- Even when using `FailWhenMissingModels`, the failed job's `Failed` method does not run, since the worker can't read the job's models to pass to it. -->
`FailWhenMissingModels`를 사용해도 전달할 모델을 읽을 수 없으므로 잡의 `Failed`는 실행되지 않습니다.

<!-- The job of a [queued listener](events.md#queued-listeners) may hold models in `queue:"model"` fields too. For example, a queued listener of `model.Created[models.User]` may put `e.Model` in a `queue:"model"` field of its job. -->
[queued listener](events.md#queued-listeners)의 잡도 `queue:"model"` 필드를 사용할 수 있습니다. `model.Created[models.User]` 리스너가 잡의 `queue:"model"` 필드에 `e.Model`을 넣는 식입니다.

<a name="services-in-jobs"></a>
<!-- ### Services in jobs -->
### Services in jobs

<!-- A job's fields hold data and models, so a job that needs a service of your own (like a payment provider's client) can't carry it. It reaches your application's [services](services.md) from its `ctx` instead, with `services.From`: -->
작업의 필드에는 데이터와 모델이 담기므로, 자체 서비스(예: 결제 제공업체의 클라이언트)가 필요한 작업은 해당 서비스를 담을 수 없습니다. 대신 `services.From`를 사용하여 자신의 `ctx`에서 애플리케이션의 [services](services.md)에 접근합니다:

```go
// jobs/charge_invoice.go
package jobs

import (
	"context"

	"app/services"
)

type ChargeInvoice struct {
	InvoiceID int64
}

func (j ChargeInvoice) Handle(ctx context.Context) error {
	return services.From(ctx).Billing.Charge(ctx, j.InvoiceID)
}
```

<!-- A job's `Failed` method, its middleware, and a batch's callbacks reach the services from their `ctx` too. In tests, jobs run with the test's application, so a test that [replaces a service](#testing-a-job) gives its jobs the replacement. -->
잡의 `Failed`, 미들웨어, 배치 콜백도 `ctx`로 서비스에 접근합니다. 테스트에서는 테스트 앱으로 실행되므로 [replaces a service](#testing-a-job)로 교체한 서비스가 잡에도 적용됩니다.

<!-- A job runs without the user who dispatched it, so give the job the user in a model field when it needs them. To run code that reads the logged-in user or checks an ability, log the user in with [`auth.WithUser`](authentication.md#retrieving-the-logged-in-user). -->
잡에는 디스패치한 사용자가 없으므로 필요하면 모델 필드로 전달하세요. 로그인 사용자를 읽거나 권한을 확인하는 코드는 [`auth.WithUser`](authentication.md#retrieving-the-logged-in-user)로 로그인시켜 실행합니다.

<a name="job-names"></a>
<!-- ### Job names -->
### Job names

<!-- Laravel records each job's name in the queue payload and finds the job's type by that name when a worker runs it. By default, the name is the type's package path and name (`app/jobs.ProcessPodcast`, for example). If you rename or move the type, jobs already sitting on the queue have no type to run. To keep a job's name stable across refactors, give it a `JobName` method: -->
Laravel은 각 작업의 이름을 큐 페이로드에 기록하고, 워커가 작업을 실행할 때 해당 이름으로 작업의 타입을 찾습니다. 기본적으로 이름은 타입의 패키지 경로와 이름입니다(예: `app/jobs.ProcessPodcast`). 타입의 이름을 바꾸거나 위치를 옮기면 이미 큐에 있는 작업은 실행할 타입을 찾을 수 없게 됩니다. 리팩터링을 해도 작업 이름이 유지되도록 하려면 `JobName` 메서드를 추가하세요:

```go
func (ProcessPodcast) JobName() string { return "podcasts.process" }
```

<!-- Jobs already on the queue keep the fields they were stored with. A field you add reads as its zero value from those jobs, so choose a zero value that means what the old jobs meant. When renaming a field, keep its old name in a `json` tag so previously queued jobs still decode. For example, this job renamed `PodcastID` to `EpisodeID`, and added `IncludeTimestamps`, which is false for the jobs queued before it: -->
대기 잡은 저장 당시 필드를 유지합니다. 새 필드는 제로값으로 읽히므로 이전 잡의 의미에 맞는 값을 선택하세요. 이름 변경 시 `json` 태그에 이전 이름을 남겨 기존 잡도 디코딩되게 합니다. 다음 예제는 `PodcastID`를 `EpisodeID`로 바꾸고, 이전 잡에서는 false인 `IncludeTimestamps`를 추가합니다.

```go
type TranscribeEpisode struct {
	EpisodeID         int64 `json:"PodcastID"`
	IncludeTimestamps bool
}
```

<!-- If you add a new model field to a job, make it a pointer or a slice, which reads as nil or empty from the jobs already on the queue. -->
새 모델 필드는 포인터나 슬라이스로 만들어 기존 잡에서 nil이나 빈 값으로 읽히게 하세요.

<a name="dispatching-jobs"></a>
<!-- ## Dispatching jobs -->
## Dispatching jobs

<!-- Once you've written a job, dispatch it by passing it to `queue.Dispatch`, which pushes the job onto your default queue connection. This handler creates a podcast and queues it for background processing: -->
잡을 작성했으면 `queue.Dispatch`로 기본 연결의 큐에 추가하세요. 다음 핸들러는 팟캐스트를 만들고 백그라운드 처리를 위해 큐에 넣습니다.

```go
package podcasts

import (
	"go.laravel.com/model"
	"go.laravel.com/queue"
	"go.laravel.com/web"

	"app/jobs"
	"app/models"
)

func Store(r *web.Request) *web.Response {
	var form struct {
		Title string `json:"title"`
	}
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}

	podcast := models.Podcast{Title: form.Title}
	if err := model.Create(r, &podcast); err != nil {
		return web.Fail(err)
	}

	if _, err := queue.Dispatch(r, jobs.ProcessPodcast{PodcastID: podcast.ID}); err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/podcasts")
}
```

<!-- `Dispatch` returns the job's `queue.JobID`, or an empty `queue.JobID` when a [unique job](#unique-jobs) already holds its lock. You may dispatch jobs from handlers, commands, scheduled tasks, listeners, or other jobs. A handler passes `r`, and the others pass the `ctx` they received. -->
`Dispatch`는 잡의 `queue.JobID`를 반환하거나, [unique job](#unique-jobs)이 이미 해당 락을 보유하고 있으면 빈 `queue.JobID`를 반환합니다. 핸들러, 명령어, 예약된 작업, 리스너 또는 다른 잡에서 잡을 디스패치할 수 있습니다. 핸들러는 `r`을 전달하고, 나머지는 전달받은 `ctx`를 전달합니다.

<a name="connections-queues-and-delays"></a>
<!-- ### Connections, queues, and delays -->
### Connections, queues, and delays

<!-- Sometimes a job belongs on another connection or queue, or shouldn't run until later. Start the dispatch with `queue.OnConnection`, `queue.OnQueue`, or `queue.Delay`, and chain the others before `Dispatch`: -->
다른 연결·큐를 사용하거나 나중에 실행하려면 `queue.OnConnection`, `queue.OnQueue`, `queue.Delay`로 시작해 `Dispatch` 전에 필요한 메서드를 연결하세요.

```go
_, err := queue.OnConnection("reports").
	OnQueue("podcasts").
	Delay(10*time.Minute).
	Dispatch(r, jobs.ProcessPodcast{PodcastID: podcast.ID})
```

<!-- When the job should run at a certain time, such as a reminder an hour before an event starts, use `queue.DelayUntil` instead of working out the delay yourself. The delay counts down on your application's clock, so a test that [travels in time](testing.md#time-travel) sees the delay it expects: -->
행사 1시간 전 알림처럼 특정 시각에 실행하려면 지연을 직접 계산하지 않고 `queue.DelayUntil`을 사용하세요. 앱 시계를 따르므로 [travels in time](testing.md#time-travel)으로 시간을 이동하는 테스트도 예상대로 동작합니다.

```go
_, err := queue.DelayUntil(event.StartsAt.Add(-time.Hour)).
	Dispatch(r, jobs.SendReminder{EventID: event.ID})
```

<!-- A time that has already passed runs the job without waiting. The `sync` connection ignores delays and runs the job immediately. -->
이미 지난 시간이면 대기 없이 작업을 실행합니다. `sync` 연결은 지연을 무시하고 작업을 즉시 실행합니다.

<!-- To route every dispatch of a job to a specific queue by default, set the [`Queue` option](#job-options) on the job itself (`queue.Options{Queue: "podcasts"}`). Calling `OnQueue` at dispatch time overrides that default. -->
작업을 디스패치할 때마다 기본적으로 특정 큐로 보내려면 작업 자체에 [`Queue` option](#job-options)을 설정하세요(`queue.Options{Queue: "podcasts"}`). 디스패치 시점에 `OnQueue`를 호출하면 해당 기본값을 재정의합니다.

<a name="jobs-and-database-transactions"></a>
<!-- ### Database transactions -->
### Database transactions

<!-- When you dispatch a job inside a [database transaction](database.md#transactions) with the transaction's `ctx`, Laravel waits until the outermost transaction commits before pushing the job onto the queue, and discards it if the transaction rolls back. This ensures a worker never tries to process a job before its database records are visible: -->
[database transaction](database.md#transactions) 안에서 해당 `ctx`로 디스패치하면 최외곽 커밋까지 기다린 후 추가하고 롤백하면 버립니다. 따라서 워커가 데이터베이스 레코드를 볼 수 있기 전에 처리하지 않습니다.

```go
err := db.Transaction(r, func(ctx context.Context) error {
	podcast := models.Podcast{Title: form.Title}
	if err := model.Create(ctx, &podcast); err != nil {
		return err
	}

	_, err := queue.Dispatch(ctx, jobs.ProcessPodcast{PodcastID: podcast.ID})

	return err
})
```

<!-- Inside the transaction, `Dispatch` returns the `JobID` immediately and pushes the job once the transaction commits. `Bulk`, [chains](#job-chains), and [batches](#job-batches) wait for the commit too. If pushing to the queue fails after the commit, your data stays committed, and `db.Transaction` reports the error rather than returning it, as described in [work after the commit](database.md#after-commit-work). -->
트랜잭션 안에서 `Dispatch`는 `JobID`를 즉시 반환하고 커밋 시 추가합니다. `Bulk`, [chains](#job-chains), [batches](#job-batches)도 기다립니다. 커밋 후 큐 추가가 실패해도 데이터는 커밋 상태이며, [work after the commit](database.md#after-commit-work)처럼 `db.Transaction`이 오류를 반환하지 않고 보고합니다.

<!-- [Events](events.md#database-transactions) dispatched inside a transaction also wait until the transaction commits before running. -->
트랜잭션 안에서 디스패치한 [Events](events.md#database-transactions)도 트랜잭션이 커밋될 때까지 실행을 기다립니다.

<a name="synchronous-dispatching"></a>
<!-- ### Synchronous dispatching -->
### Synchronous dispatching

<!-- If you want to execute a job immediately within the current process instead of pushing it to a queue (for example, in a command that you run by hand and want to watch finish), call `queue.DispatchSync`: -->
작업을 큐에 넣는 대신 현재 프로세스 내에서 즉시 실행하려면(예를 들어 직접 실행하고 완료되는 것을 확인하려는 명령에서), `queue.DispatchSync`를 호출하세요:

```go
err := queue.DispatchSync(r, jobs.ProcessPodcast{PodcastID: podcast.ID})
```

<!-- The job runs through its normal lifecycle, including its [middleware](#job-middleware), and `DispatchSync` returns any error from `Handle`. Unlike `Dispatch`, it runs immediately even inside an open database transaction, so the job sees uncommitted writes from that transaction. -->
잡은 [middleware](#job-middleware)를 포함한 일반 생명주기를 거치며, `DispatchSync`는 `Handle`의 오류를 반환합니다. `Dispatch`와 달리 열려 있는 데이터베이스 트랜잭션 안에서도 즉시 실행되므로, 잡에서 해당 트랜잭션의 커밋되지 않은 쓰기를 볼 수 있습니다.

<a name="dispatching-jobs-in-bulk"></a>
<!-- ### Dispatching jobs in bulk -->
### Dispatching jobs in bulk

<!-- To enqueue many jobs at once (like one for each of a podcast's subscribers), pass them, or a typed slice of them, to `queue.Bulk`. Laravel sends them in as few backend requests as possible rather than pushing each job individually: -->
여러 작업을 한 번에 큐에 넣으려면(예: 팟캐스트 구독자마다 하나씩), 작업들이나 해당 타입의 슬라이스를 `queue.Bulk`에 전달하세요. Laravel은 각 작업을 개별적으로 넣는 대신 가능한 한 적은 수의 백엔드 요청으로 작업들을 전송합니다:

```go
subscriberIDs, err := db.Table("subscribers").
	WhereEq("podcast_id", podcast.ID).
	Pluck[int64](r, "id")
if err != nil {
	return web.Fail(err)
}

notify := make([]jobs.NotifySubscriber, len(subscriberIDs))
for i, id := range subscriberIDs {
	notify[i] = jobs.NotifySubscriber{PodcastID: podcast.ID, SubscriberID: id}
}

if _, err := queue.OnQueue("notifications").Bulk(r, notify); err != nil {
	return web.Fail(err)
}
```

<!-- `Bulk` returns the jobs' IDs in order. If pushing fails partway through, earlier jobs may already be queued. When you need to track a group of jobs together or run callbacks once they complete, use a [job batch](#job-batches) instead. -->
`Bulk`는 잡의 ID를 순서대로 반환합니다. 도중에 전송이 실패하면 앞선 잡은 이미 큐에 들어갔을 수 있습니다. 잡 그룹을 함께 추적하거나 완료 후 콜백을 실행해야 한다면 [job batch](#job-batches)를 사용합니다.

<a name="unique-jobs"></a>
<!-- ### Unique jobs -->
### Unique jobs

<!-- Sometimes you want to ensure that only one instance of a job is on the queue at any given time. Set `Unique: true` in `JobOptions` to prevent duplicate dispatches while an existing instance is waiting or running: -->
때로는 특정 시점에 큐에 같은 잡의 인스턴스가 하나만 존재하도록 해야 합니다. 기존 인스턴스가 대기 중이거나 실행 중일 때 중복 디스패치를 방지하려면 `JobOptions`에서 `Unique: true`을 설정합니다:

```go
type UpdateSearchIndex struct{}

func (UpdateSearchIndex) JobOptions() queue.Options {
	return queue.Options{Unique: true}
}

func (UpdateSearchIndex) Handle(ctx context.Context) error {
	// Update the search index...

	return nil
}
```

<!-- While `UpdateSearchIndex` is queued or running, Laravel silently ignores additional dispatches across all connections and queues. The lock is released automatically once the job finishes or fails permanently. -->
`UpdateSearchIndex`이 큐에 있거나 실행 중인 동안 Laravel은 모든 연결과 큐에서 추가 디스패치를 알림 없이 무시합니다. 잡이 완료되거나 영구적으로 실패하면 락이 자동으로 해제됩니다.

<!--
> [!WARNING]
> Unique jobs rely on [atomic cache locks](cache.md#atomic-locks), so all dispatchers and workers must share the same [queue cache store](#configuration), such as `database` or `redis`.
-->
> [!WARNING]
> 고유 잡은 [atomic cache locks](cache.md#atomic-locks)에 의존하므로 모든 디스패처와 워커가 `database` 또는 `redis`와 같은 동일한 [queue cache store](#configuration)를 공유해야 합니다.

<a name="unique-id-and-lock-duration"></a>
<!-- #### Unique ID and lock duration -->
#### Unique ID and lock duration

<!-- By default, uniqueness applies to the job type as a whole. If you want to allow concurrent jobs for different records (for example, updating search indexes for different products at the same time), define a `UniqueID() string` method. You may also set `UniqueFor` instead of `Unique` to cap how long the lock is held: -->
기본적으로 유일성은 잡 타입 전체에 적용됩니다. 서로 다른 레코드에 대한 잡을 동시에 실행하려면(예를 들어 서로 다른 제품의 검색 인덱스를 동시에 업데이트하려면) `UniqueID() string` 메서드를 정의합니다. 락이 유지되는 최대 시간을 제한하려면 `Unique` 대신 `UniqueFor`을 설정할 수도 있습니다:

```go
type UpdateSearchIndex struct {
	ProductID int64
}

func (UpdateSearchIndex) JobOptions() queue.Options {
	return queue.Options{UniqueFor: time.Hour}
}

func (j UpdateSearchIndex) UniqueID() string {
	return strconv.FormatInt(j.ProductID, 10)
}

func (j UpdateSearchIndex) Handle(ctx context.Context) error {
	// Update the product's search index...

	return nil
}
```

<!-- With `UniqueFor: time.Hour`, Laravel ignores duplicate dispatches for the same product until the job finishes, fails permanently, or an hour passes (including delays and retries). Setting a lock duration also prevents a lost or cleared job from holding the lock indefinitely. -->
`UniqueFor: time.Hour`을 설정하면 Laravel은 잡이 완료되거나 영구적으로 실패하거나 한 시간이 지날 때까지 동일한 제품에 대한 중복 디스패치를 무시합니다. 여기에는 지연과 재시도도 포함됩니다. 락 유지 시간을 설정하면 유실되거나 삭제된 잡이 락을 무기한 유지하는 것도 방지할 수 있습니다.

<!-- Jobs dispatched inside a [chain](#job-chains) release their lock before the next job in the chain is dispatched; if the next job's lock is already held, the remainder of the chain is skipped. Jobs in [batches](#job-batches) and direct `DispatchSync` calls bypass uniqueness. If you want to keep the *latest* dispatch rather than the first, use a [debounced job](#debounced-jobs) instead. -->
[chain](#job-chains) 내에서 디스패치된 잡은 체인의 다음 잡이 디스패치되기 전에 락을 해제합니다. 다음 잡의 락이 이미 유지 중이면 체인의 나머지 부분은 건너뜁니다. [batches](#job-batches)의 잡과 직접 호출하는 `DispatchSync`는 유일성 검사를 우회합니다. 첫 번째 디스패치가 아닌 *가장 최근* 디스패치를 유지하려면 대신 [debounced job](#debounced-jobs)을 사용합니다.

<a name="debounced-jobs"></a>
<!-- ### Debounced jobs -->
### Debounced jobs

<!-- When a job may be dispatched repeatedly in quick succession, you may only want the latest dispatch to execute. For example, if a post is edited three times in a few seconds, its search index only needs to be updated once. Set the `DebounceFor` option and add a `DebounceID` method to group dispatches that should supersede each other: -->
짧은 시간에 같은 잡을 반복 디스패치할 수 있다면 마지막 디스패치만 실행하고 싶을 수 있습니다. 예를 들어 몇 초 동안 게시물을 세 번 수정해도 검색 인덱스는 한 번만 갱신하면 됩니다. `DebounceFor` 옵션을 설정하고, 이전 디스패치를 대체할 디스패치들을 묶는 `DebounceID` 메서드를 추가합니다.

```go
type UpdateSearchIndex struct {
	PostID int64
}

func (UpdateSearchIndex) JobOptions() queue.Options {
	return queue.Options{DebounceFor: 30 * time.Second}
}

func (j UpdateSearchIndex) DebounceID() string {
	return strconv.FormatInt(j.PostID, 10)
}

func (j UpdateSearchIndex) Handle(ctx context.Context) error {
	// Update the post's search index...

	return nil
}
```

<!-- Each dispatch waits 30 seconds before becoming eligible to run. When its turn arrives, the worker discards it if a newer dispatch for the same post is still pending. Without a `DebounceID` method, every dispatch of that job type supersedes earlier ones. -->
각 디스패치는 30초를 기다린 후 실행할 수 있게 됩니다. 실행 차례가 왔을 때 같은 게시물의 더 새로운 디스패치가 대기 중이면 워커가 해당 디스패치를 버립니다. `DebounceID` 메서드가 없으면 해당 잡 타입의 각 디스패치가 모든 이전 디스패치를 대체합니다.

<!-- If edits arrive continuously, each dispatch would reset the window indefinitely. To cap the total delay, set `MaxWait`. Once the oldest pending dispatch reaches that age, the next dispatch runs immediately: -->
수정이 계속 들어오면 디스패치할 때마다 대기 시간이 무기한으로 다시 시작됩니다. 전체 지연의 상한을 정하려면 `MaxWait`를 설정합니다. 가장 오래된 대기 디스패치가 이 시간에 도달하면 다음 디스패치가 즉시 실행됩니다.

```go
return queue.Options{DebounceFor: 30 * time.Second, MaxWait: 2 * time.Minute}
```

<!-- Laravel tracks debounce state in your [queue cache store](#configuration), so make sure you use a shared store like `database` or `redis`. Because the `sync` connection executes jobs immediately, it doesn't debounce dispatches. -->
Laravel은 [queue cache store](#configuration)에서 디바운스 상태를 추적하므로 `database` 또는 `redis`와 같은 공유 스토어를 사용해야 합니다. `sync` 연결은 잡을 즉시 실행하므로 디스패치를 디바운스하지 않습니다.

<a name="job-options"></a>
<!-- ## Retries and timeouts -->
## Retries and timeouts

<!-- By default, a job that returns an error or panics is attempted once and not retried. A job that calls another service may succeed on a second try, so you may configure retries, backoff delays, and execution timeouts in a `JobOptions` method: -->
기본적으로 오류를 반환하거나 패닉이 발생한 잡은 한 번만 시도하며 재시도하지 않습니다. 다른 서비스를 호출하는 잡은 두 번째 시도에 성공할 수 있으므로, `JobOptions` 메서드에서 재시도, 백오프 지연, 실행 제한 시간을 설정할 수 있습니다.

```go
func (ProcessPodcast) JobOptions() queue.Options {
	return queue.Options{
		Queue:   "podcasts",
		Tries:   3,
		Backoff: []time.Duration{10 * time.Second, time.Minute},
		Timeout: 2 * time.Minute,
	}
}
```

<!-- With these options, a failing job waits 10 seconds before its second attempt and one minute before its third before failing permanently. Each entry in `Backoff` sets the wait before the corresponding retry, and the final duration repeats for any later retries. -->
이 옵션을 사용하면 실패한 잡은 두 번째 시도 전에 10초, 세 번째 시도 전에 1분을 기다린 뒤 영구 실패합니다. `Backoff`의 각 항목은 해당 재시도 전 대기 시간을 정하며, 이후의 재시도에는 마지막 기간이 반복 적용됩니다.

<!--
| Option | Description | Default |
| --- | --- | --- |
| `Queue` | Default queue when the dispatch doesn't call `OnQueue` | The connection's default queue |
| `Tries` | Maximum number of attempts, including releases | `1` |
| `Backoff` | Wait before each retry | No delay |
| `Timeout` | Maximum duration for a single attempt | 60 seconds |
| `RetryFor` | Time window after dispatch during which the job may be retried, replacing `Tries` | No limit |
| `MaxErrors` | Maximum failed attempts before [stopping retries](#limiting-errors) | Governed by `Tries` |
| `Unique`, `UniqueFor` | Ignore duplicate dispatches of [unique jobs](#unique-jobs) | Accept duplicates |
| `DebounceFor`, `MaxWait` | Deduplication window for [debounced jobs](#debounced-jobs) | Not debounced |
| `FailWhenMissingModels` | Fails the job when [a model row is missing](#models-in-jobs) | Deletes the job |
-->
| 옵션 | 설명 | 기본값 |
| --- | --- | --- |
| `Queue` | 디스패치 시 `OnQueue`을 호출하지 않을 때 사용할 기본 큐 | 연결의 기본 큐 |
| `Tries` | 릴리스를 포함한 최대 시도 횟수 | `1` |
| `Backoff` | 각 재시도 전 대기 시간 | 지연 없음 |
| `Timeout` | 단일 시도의 최대 소요 시간 | 60초 |
| `RetryFor` | `Tries`을 대체하며, 디스패치 후 잡을 재시도할 수 있는 시간 범위 | 제한 없음 |
| `MaxErrors` | [stopping retries](#limiting-errors) 전 최대 실패 횟수 | `Tries`에 따라 결정 |
| `Unique`, `UniqueFor` | [unique jobs](#unique-jobs)의 중복 디스패치 무시 | 중복 허용 |
| `DebounceFor`, `MaxWait` | [debounced jobs](#debounced-jobs)의 중복 제거 시간 범위 | 디바운스하지 않음 |
| `FailWhenMissingModels` | [a model row is missing](#models-in-jobs)일 때 잡을 실패 처리 | 잡 삭제 |

<!-- The worker calls `JobOptions` on the job it reads from the queue, so updating the method applies to jobs already sitting on the queue once you deploy the new code. Because the method receives the job, it may also return options from the job's fields, like a `Tries` value that the dispatching code chose. -->
워커는 큐에서 읽은 작업의 `JobOptions`를 호출하므로, 메서드를 수정하고 새 코드를 배포하면 이미 큐에 있는 작업에도 변경 사항이 적용됩니다. 이 메서드는 작업을 전달받으므로, 작업을 디스패치하는 코드에서 선택한 `Tries` 값처럼 작업의 필드에서 가져온 옵션을 반환할 수도 있습니다.

<!-- When a job exceeds its `Timeout`, the worker ends the attempt's `ctx` and fails the attempt with a `*queue.TimeoutError`. Go can't stop a goroutine from outside, so pass `ctx` to the queries and requests your job makes, and they stop when the context ends. -->
작업이 `Timeout`를 초과하면 워커는 해당 시도의 `ctx`를 종료하고 `*queue.TimeoutError`로 해당 시도를 실패 처리합니다. Go는 외부에서 고루틴을 중지할 수 없으므로, 작업에서 실행하는 쿼리와 요청에 `ctx`를 전달하세요. 그러면 컨텍스트가 종료될 때 쿼리와 요청도 중지됩니다.

<!-- When an attempt fails and the job will be retried, the worker logs the error as a warning. Once a job fails permanently, the worker records it in the [failed jobs table](#failed-jobs), calls its [`Failed` method](#handling-failures), and reports the error, which logs it and passes it to your [error reporting](errors.md#reporting-errors). A job with a `RetryFor` fails permanently as soon as its window would end before its next attempt, and the failed job keeps that attempt's error. -->
시도가 실패했지만 잡을 재시도할 예정이면 워커는 오류를 경고로 기록합니다. 잡이 영구 실패하면 워커는 [failed jobs table](#failed-jobs)에 기록하고, [`Failed` method](#handling-failures)를 호출한 뒤, 오류를 보고하여 로그에 남기고 [error reporting](errors.md#reporting-errors)에 전달합니다. `RetryFor`가 있는 잡은 다음 시도 전에 허용 기간이 끝나게 되는 즉시 영구 실패하며, 실패한 잡에는 해당 시도의 오류가 유지됩니다.

<a name="limiting-errors"></a>
<!-- ### Limiting errors -->
### Limiting errors

<!-- A job that [releases itself](#releasing-deleting-and-failing) repeatedly (for example, one waiting on an external rate limit) may need many attempts while still failing quickly if unexpected errors occur. Pair `RetryFor` with `MaxErrors`, so the job can keep releasing within the time window while failing permanently after a set number of errors: -->
[releases itself](#releasing-deleting-and-failing)를 반복하는 작업(예: 외부 요청 제한이 풀리기를 기다리는 작업)은 많은 시도가 필요할 수 있지만, 예상치 못한 오류가 발생하면 빠르게 실패해야 할 수도 있습니다. `RetryFor`와 `MaxErrors`를 함께 사용하면 작업이 지정된 시간 동안 계속 큐로 돌아갈 수 있으면서도 정해진 횟수만큼 오류가 발생한 후에는 영구적으로 실패하게 됩니다:

```go
func (SyncContacts) JobOptions() queue.Options {
	return queue.Options{RetryFor: time.Hour, MaxErrors: 3}
}
```

<!-- Workers track error counts in your [queue cache store](#configuration), so use a shared store like `database` or `redis`. -->
워커는 [queue cache store](#configuration)에서 오류 횟수를 추적하므로 `database` 또는 `redis`와 같은 공유 스토어를 사용합니다.

<a name="inside-a-job"></a>
<!-- ## Inside a job -->
## Inside a job

<!-- A job may call `queue.AttemptOf(ctx)` to inspect the current execution. `Number()` returns the attempt count, starting at 1, and `ID()` returns the job's `JobID`: -->
잡은 `queue.AttemptOf(ctx)`를 호출하여 현재 실행을 확인할 수 있습니다. `Number()`는 1부터 시작하는 시도 횟수를 반환하고, `ID()`는 잡의 `JobID`를 반환합니다.

```go
func (j ProcessPodcast) Handle(ctx context.Context) error {
	attempt := queue.AttemptOf(ctx)
	slog.InfoContext(ctx, "processing podcast", "id", attempt.ID(), "run", attempt.Number())

	// ...

	return nil
}
```

<!-- You may also inspect the current job's name, connection, and queue with `Name()`, `Connection()`, and `Queue()`. -->
`Name()`, `Connection()`, `Queue()`로 현재 잡의 이름, 연결, 큐도 확인할 수 있습니다.

<a name="releasing-deleting-and-failing"></a>
<!-- ### Releasing, deleting, and failing -->
### Releasing, deleting, and failing

<!-- A job may also control its own lifecycle by returning one of the queue's errors from `Handle`. For example, this job deletes itself if its podcast was deleted, and releases itself back onto the queue if the audio upload is still in progress: -->
잡은 `Handle`에서 큐의 오류 중 하나를 반환하여 자신의 생명주기를 제어할 수도 있습니다. 예를 들어 다음 잡은 팟캐스트가 삭제되었으면 자신을 삭제하고, 오디오 업로드가 진행 중이면 다시 큐로 돌아갑니다.

```go
func (ProcessPodcast) JobOptions() queue.Options {
	return queue.Options{RetryFor: time.Hour}
}

func (j ProcessPodcast) Handle(ctx context.Context) error {
	podcast, err := model.Find[models.Podcast](ctx, j.PodcastID)
	switch {
	case errors.Is(err, sql.ErrNoRows):
		return queue.Delete()
	case err != nil:
		return err
	case !podcast.Uploaded:
		return queue.Release(30 * time.Second)
	}

	// Process the uploaded podcast...

	return nil
}
```

<!--
- `queue.Release(delay)` pushes the job back onto its queue to run again after the given delay. Releases count toward `Tries`, so jobs that release frequently should use `RetryFor` instead, as shown in [Limiting errors](#limiting-errors).
- `queue.Delete()` removes the job from the queue without retrying it.
- `queue.Fail(err)` fails the job permanently with `err`, without further retries.
-->
- `queue.Release(delay)`는 지정된 지연 후 다시 실행하도록 잡을 큐에 돌려보냅니다. 큐로 반환하는 경우도 `Tries`에 포함되므로, 자주 큐로 돌아가는 잡은 [Limiting errors](#limiting-errors)에서 설명한 대로 `RetryFor`를 대신 사용해야 합니다.
- `queue.Delete()`는 재시도하지 않고 잡을 큐에서 제거합니다.
- `queue.Fail(err)`는 추가 재시도 없이 `err`로 잡을 영구 실패 처리합니다.

<!-- Any other error fails the attempt, and the worker retries the job if its options allow. The one exception is a [rate limit](rate-limiting.md#outside-a-request)'s `*rate.TooManyAttemptsError`: returning it releases the job back onto the queue until the rate limit allows it to run, and fails the job permanently if that wait would run past its `RetryFor`. -->
그 밖의 오류는 시도를 실패 처리하며, 옵션에서 허용하면 워커가 재시도합니다. 유일한 예외는 [rate limit](rate-limiting.md#outside-a-request)의 `*rate.TooManyAttemptsError`입니다. 이를 반환하면 요청 제한이 실행을 허용할 때까지 잡을 큐로 돌려보내며, 대기 시간이 `RetryFor`를 넘게 되면 잡을 영구 실패 처리합니다.

<a name="handling-failures"></a>
<!-- ### Handling failures -->
### Handling failures

<!-- When a job fails permanently, you may want to notify the user or clean up partial work. Add a `Failed` method alongside `Handle`, and the worker calls it with the error that failed the job. For example, this method records the error on the podcast, so your application can show the podcast's owner what went wrong: -->
잡이 영구 실패하면 사용자에게 알리거나 일부 완료된 작업을 정리하고 싶을 수 있습니다. `Handle`과 함께 `Failed` 메서드를 추가하면, 워커가 잡을 실패하게 한 오류를 전달하여 호출합니다. 예를 들어 다음 메서드는 오류를 팟캐스트에 기록하므로, 애플리케이션에서 소유자에게 문제를 보여줄 수 있습니다.

```go
func (j ProcessPodcast) Failed(ctx context.Context, err error) error {
	_, updateErr := db.Table("podcasts").
		WhereEq("id", j.PodcastID).
		Update(ctx, db.Values{"failure": err.Error()})

	return updateErr
}
```

<!-- `Failed` receives a fresh copy of the job decoded from the stored payload, with any model fields read again, so changes `Handle` made to its own copy are not carried over. The worker logs any error that `Failed` returns. -->
`Failed`는 저장된 페이로드를 디코딩한 새 잡 복사본을 받으며, 모델 필드도 다시 읽습니다. 따라서 `Handle`이 자신의 복사본에 가한 변경은 전달되지 않습니다. 워커는 `Failed`가 반환하는 오류를 기록합니다.

<a name="job-middleware"></a>
<!-- ## Job middleware -->
## Job middleware

<!-- When multiple jobs share the same guard or rate-limiting logic, such as staying within a mail provider's sending limit or skipping unverified users, extract it into job middleware instead of repeating it in every `Handle` method. To stop a job from overlapping with itself, build a middleware around a [cache lock](cache.md#atomic-locks). -->
여러 잡이 메일 프로바이더의 발송 한도를 지키거나 미인증 사용자를 건너뛰는 것처럼 같은 가드나 요청 제한 로직을 공유한다면, 각 `Handle` 메서드에 반복하지 말고 잡 미들웨어로 추출합니다. 같은 잡이 겹쳐 실행되는 것을 막으려면 [cache lock](cache.md#atomic-locks)을 사용하는 미들웨어를 만듭니다.

<a name="defining-middleware"></a>
<!-- ### Defining middleware -->
### Defining middleware

<!-- A job middleware is a `queue.Middleware`: a function that receives the attempt's `ctx` and a `next` function representing the rest of the job. For example, this middleware [rate limits](rate-limiting.md#outside-a-request) mail jobs to 14 per second across all workers. When a job is over the limit, `rate.Attempt` returns a `*rate.TooManyAttemptsError`, and the worker releases the job back onto the queue until capacity is available: -->
잡 미들웨어는 시도의 `ctx`와 나머지 잡을 나타내는 `next` 함수를 받는 함수인 `queue.Middleware`입니다. 예를 들어 다음 미들웨어는 모든 워커에 걸쳐 메일 잡을 초당 14개로 [rate limits](rate-limiting.md#outside-a-request)합니다. 잡이 한도를 초과하면 `rate.Attempt`가 `*rate.TooManyAttemptsError`를 반환하고, 워커는 여유가 생길 때까지 잡을 큐로 돌려보냅니다.

```go
// jobs/middleware.go
package jobs

import (
	"context"

	"go.laravel.com/rate"
)

func MailRateLimit(ctx context.Context, next func(ctx context.Context) error) error {
	if _, err := rate.Attempt(ctx, "mail", rate.PerSecond(14)); err != nil {
		return err
	}

	return next(ctx)
}
```

<!-- `next(ctx)` runs the rest of the job and returns its error, allowing your middleware to run code before and after `Handle`, or skip it altogether. The middleware's `ctx` is the job's, so it may call `queue.AttemptOf(ctx)` and return `queue.Release`, `queue.Delete`, or `queue.Fail` as `Handle` would. -->
`next(ctx)`는 작업의 나머지 부분을 실행하고 오류를 반환하므로, 미들웨어에서 `Handle` 실행 전후에 코드를 실행하거나 실행을 완전히 건너뛸 수 있습니다. 미들웨어의 `ctx`는 작업의 컨텍스트이므로, `queue.AttemptOf(ctx)`를 호출하고 `Handle`에서처럼 `queue.Release`, `queue.Delete` 또는 `queue.Fail`를 반환할 수 있습니다.

<!-- To pass data from the job into a middleware (like a user ID), write a function that takes the data and returns a `queue.Middleware`. You then call it with the job's fields when [assigning the middleware to a job](#assigning-middleware-to-jobs): `SkipUnverifiedUsers(j.UserID)`. For example, this middleware deletes the job when the user hasn't verified their email address: -->
작업의 데이터(예: 사용자 ID)를 미들웨어에 전달하려면, 데이터를 받아 `queue.Middleware`를 반환하는 함수를 작성하세요. 그런 다음 [assigning the middleware to a job](#assigning-middleware-to-jobs)할 때 작업의 필드를 인수로 전달하여 이 함수를 호출합니다: `SkipUnverifiedUsers(j.UserID)`. 예를 들어, 다음 미들웨어는 사용자가 이메일 주소를 인증하지 않은 경우 작업을 삭제합니다:

```go
func SkipUnverifiedUsers(userID int64) queue.Middleware {
	return func(ctx context.Context, next func(ctx context.Context) error) error {
		user, err := model.Find[models.User](ctx, userID)
		switch {
		case errors.Is(err, sql.ErrNoRows):
			return queue.Delete()
		case err != nil:
			return err
		case user.EmailVerifiedAt == nil:
			return queue.Delete()
		}

		return next(ctx)
	}
}
```

<!-- Middleware may also intercept errors returned by the job. For example, this middleware releases the job back onto the queue when `Handle` fails rather than failing the attempt: -->
미들웨어는 잡이 반환한 오류를 가로챌 수도 있습니다. 예를 들어 다음 미들웨어는 `Handle`이 실패하면 시도를 실패 처리하는 대신 잡을 다시 큐로 돌려보냅니다.

```go
func ReleaseOnError(ctx context.Context, next func(ctx context.Context) error) error {
	if err := next(ctx); err != nil {
		slog.WarnContext(ctx, "releasing the job after an error", "error", err)

		return queue.Release(time.Minute)
	}

	return nil
}
```

<a name="assigning-middleware-to-jobs"></a>
<!-- ### Assigning middleware to jobs -->
### Assigning middleware to jobs

<!-- To attach middleware to a job, add a `Middleware` method that returns them. The worker calls the method on the job it read from the queue, so the method may pass the job's fields to the middleware: -->
잡에 미들웨어를 연결하려면 미들웨어를 반환하는 `Middleware` 메서드를 추가합니다. 워커는 큐에서 읽은 잡의 메서드를 호출하므로, 이 메서드에서 잡의 필드를 미들웨어에 전달할 수 있습니다.

```go
type SendNewsletter struct {
	UserID      int64
	RetryErrors bool
}

func (j SendNewsletter) JobOptions() queue.Options {
	return queue.Options{RetryFor: time.Hour}
}

func (j SendNewsletter) Middleware() []queue.Middleware {
	return []queue.Middleware{SkipUnverifiedUsers(j.UserID), MailRateLimit}
}

func (j SendNewsletter) Handle(ctx context.Context) error {
	// Send the newsletter...

	return nil
}
```

<!-- Job middleware runs in the order listed, so here `SkipUnverifiedUsers` runs first, wrapping `MailRateLimit`, which wraps `Handle`. -->
잡 미들웨어는 나열한 순서로 실행됩니다. 여기서는 `SkipUnverifiedUsers`가 먼저 실행되어 `MailRateLimit`을 감싸고, 그 안에 `Handle`이 있습니다.

<!-- Because `Middleware` returns a slice, you may build the list as you would any other slice. To apply a middleware only when a condition is met, append it in an `if`: -->
`Middleware`는 슬라이스를 반환하므로 다른 슬라이스처럼 목록을 만들 수 있습니다. 조건을 만족할 때만 미들웨어를 적용하려면 `if`에서 추가합니다.

```go
func (j SendNewsletter) Middleware() []queue.Middleware {
	middleware := []queue.Middleware{SkipUnverifiedUsers(j.UserID)}
	if j.RetryErrors {
		middleware = append(middleware, ReleaseOnError)
	}

	return middleware
}
```

<!-- To share a set of middleware across multiple jobs, return it from a function of your own and call that function from each job's `Middleware` method: -->
여러 잡이 미들웨어 묶음을 공유하게 하려면 직접 만든 함수에서 묶음을 반환하고, 각 잡의 `Middleware` 메서드에서 그 함수를 호출합니다.

```go
func Mail() []queue.Middleware {
	return []queue.Middleware{MailRateLimit, ReleaseOnError}
}

func (j SendNewsletter) Middleware() []queue.Middleware {
	return Mail()
}
```

<!-- A job's [`Timeout`](#job-options) applies to its middleware and `Handle` together. Middleware runs wherever the job executes, including on the `sync` connection, with `DispatchSync`, and in [test attempts](#testing-a-job). -->
잡의 [`Timeout`](#job-options)은 미들웨어와 `Handle` 전체에 적용됩니다. 미들웨어는 `sync` 연결, `DispatchSync`, [test attempts](#testing-a-job)를 포함하여 잡이 실행되는 모든 곳에서 실행됩니다.

<a name="job-chains"></a>
<!-- ## Job chains -->
## Job chains

<!-- Job chaining lets you specify a sequence of jobs that run one after another. For example, before a podcast goes live, your application processes its audio, then optimizes it, then releases the podcast. Each job is dispatched only after the previous job succeeds; if any job fails, the remaining jobs in the chain won't run. Pass the jobs to `queue.NewChain` in order and dispatch the chain: -->
잡 체이닝으로 잡을 차례대로 실행하도록 지정할 수 있습니다. 예를 들어 팟캐스트를 공개하기 전에 오디오를 처리하고 최적화한 다음 팟캐스트를 공개합니다. 각 잡은 이전 잡이 성공한 후에만 디스패치되며, 하나라도 실패하면 체인의 나머지 잡은 실행되지 않습니다. 잡을 순서대로 `queue.NewChain`에 전달하고 체인을 디스패치합니다.

```go
func Publish(r *web.Request) *web.Response {
	podcast, err := model.FromRoute[models.Podcast](r)
	if err != nil {
		return web.Fail(err)
	}

	_, err = queue.NewChain(
		jobs.ProcessPodcast{PodcastID: podcast.ID},
		jobs.OptimizePodcast{PodcastID: podcast.ID},
		jobs.ReleasePodcast{PodcastID: podcast.ID},
	).Dispatch(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- When you only know a chain's jobs at runtime, you may append more jobs with the chain's `Then` method, which returns a copy of the chain with the jobs added at its end. For example, this handler adds a transcript step only when the podcast hasn't been transcribed: -->
체인에 들어갈 잡을 런타임에만 알 수 있다면 체인의 `Then` 메서드로 잡을 추가할 수 있습니다. 이 메서드는 끝에 잡을 추가한 체인의 복사본을 반환합니다. 예를 들어 다음 핸들러는 팟캐스트를 아직 전사하지 않은 경우에만 전사 단계를 추가합니다.

```go
chain := queue.NewChain(jobs.ProcessPodcast{PodcastID: podcast.ID})
if !podcast.Transcribed {
	chain = chain.Then(jobs.TranscribePodcast{PodcastID: podcast.ID})
}

_, err := chain.Then(jobs.ReleasePodcast{PodcastID: podcast.ID}).Dispatch(r)
```

<!-- Each job keeps its configured [options](#job-options), so it's retried on its own before the chain continues. A job that [releases itself](#releasing-deleting-and-failing) pauses the chain until it succeeds, while a job that deletes itself lets the chain continue. A job deleted because [a model's row is gone](#models-in-jobs) ends the chain without running the jobs after it. -->
각 잡은 자신의 [options](#job-options)를 유지하므로 체인이 이어지기 전에 개별적으로 재시도합니다. [releases itself](#releasing-deleting-and-failing)하는 잡은 성공할 때까지 체인을 멈추고, 자신을 삭제하는 잡은 체인을 계속 진행시킵니다. [a model's row is gone](#models-in-jobs) 때문에 삭제된 잡은 이후 잡을 실행하지 않고 체인을 끝냅니다.

<!-- By default, each job in the chain uses its own connection and queue. To send every job in the chain to the same connection or queue, chain `OnConnection`, `OnQueue`, `Delay`, or `DelayUntil` before `Dispatch`. A `Delay` delays the first job in the chain: -->
기본적으로 체인의 각 잡은 자체 연결과 큐를 사용합니다. 모든 잡을 같은 연결이나 큐로 보내려면 `Dispatch` 전에 `OnConnection`, `OnQueue`, `Delay`, `DelayUntil`을 연결합니다. `Delay`는 체인의 첫 잡을 지연시킵니다.

```go
_, err := queue.NewChain(
	jobs.ProcessPodcast{PodcastID: podcast.ID},
	jobs.OptimizePodcast{PodcastID: podcast.ID},
).
	OnConnection("redis").
	OnQueue("podcasts").
	Dispatch(r)
```

<!--
> [!NOTE]
> Design each job in a chain to be idempotent. If a job succeeds but the worker fails to enqueue the next job in the chain, the worker will retry the completed job.
-->
> [!NOTE]
> 체인의 각 작업이 멱등성을 갖도록 설계하세요. 작업은 성공했지만 워커가 체인의 다음 작업을 큐에 추가하지 못한 경우, 워커는 완료된 작업을 재시도합니다.

<a name="adding-jobs-to-the-chain"></a>
<!-- ### Adding jobs to the chain -->
### Adding jobs to the chain

<!-- A running job may add more jobs to its active chain through its [attempt](#inside-a-job). `PrependToChain` inserts one or more jobs to run immediately next, while `AppendToChain` adds them to the end of the chain: -->
실행 중인 잡은 [attempt](#inside-a-job)를 통해 활성 체인에 잡을 추가할 수 있습니다. `PrependToChain`은 바로 다음에 실행할 하나 이상의 잡을 삽입하고, `AppendToChain`은 체인 끝에 추가합니다.

```go
func (j ProcessPodcast) Handle(ctx context.Context) error {
	// ...

	attempt := queue.AttemptOf(ctx)

	// Run next...
	attempt.PrependToChain(TranscribePodcast{PodcastID: j.PodcastID})

	// Run at the end of the chain...
	attempt.AppendToChain(
		NotifyHosts{PodcastID: j.PodcastID},
		UpdatePodcastFeed{PodcastID: j.PodcastID},
	)

	return nil
}
```

<!-- When you pass several jobs to `PrependToChain`, they run in the order listed before any remaining jobs in the chain. Added jobs are only enqueued if the current job succeeds or deletes itself. If the current job wasn't part of a chain, adding jobs starts a new chain. -->
`PrependToChain`에 여러 잡을 전달하면 체인의 나머지 잡보다 앞서 나열한 순서대로 실행됩니다. 추가한 잡은 현재 잡이 성공하거나 자신을 삭제한 경우에만 큐에 들어갑니다. 현재 잡이 체인의 일부가 아니었다면 잡을 추가할 때 새 체인이 시작됩니다.

<a name="chain-failures"></a>
<!-- ### Chain failures -->
### Chain failures

<!-- When a job in a chain fails permanently, the remaining jobs don't run. To react to a chain failure, pass a callback to the chain's `Catch`: -->
체인의 잡이 영구 실패하면 나머지 잡은 실행되지 않습니다. 체인 실패에 대응하려면 체인의 `Catch`에 콜백을 전달합니다.

```go
_, err := queue.NewChain(
	jobs.ProcessPodcast{PodcastID: podcast.ID},
	jobs.OptimizePodcast{PodcastID: podcast.ID},
).
	Catch(jobs.PodcastFailed{PodcastID: podcast.ID}).
	Dispatch(r)
```

<!-- Like a job, a callback is a struct that Laravel stores alongside the chain until the worker needs it, so list each callback in `jobs.All` with your jobs. Give it a `Catch` method that receives the failing error: -->
콜백도 잡과 마찬가지로 워커가 필요로 할 때까지 Laravel이 체인과 함께 저장하는 구조체입니다. 따라서 각 콜백을 잡과 함께 `jobs.All`에 등록합니다. 실패 원인인 오류를 받는 `Catch` 메서드를 작성합니다.

```go
// jobs/podcast_failed.go
package jobs

import (
	"context"

	"go.laravel.com/db"
)

type PodcastFailed struct {
	PodcastID int64
}

func (c PodcastFailed) Catch(ctx context.Context, err error) error {
	_, updateErr := db.Table("podcasts").
		WhereEq("id", c.PodcastID).
		Update(ctx, db.Values{"failure": err.Error()})

	return updateErr
}
```

<!-- The worker calls `Catch` immediately, before running the failed job's [`Failed` method](#handling-failures). Because callbacks run inline rather than as queued jobs, they aren't retried, and the worker logs any error they return. If one of a callback's model rows has been deleted, the worker skips the callback, unless its `JobOptions` method sets `FailWhenMissingModels` to log a `*queue.MissingModelsError` instead. For long-running or retryable cleanup, dispatch a job from the callback instead. -->
워커는 실패한 잡의 [`Failed` method](#handling-failures)를 실행하기 전에 `Catch`를 즉시 호출합니다. 콜백은 큐 잡이 아니라 인라인으로 실행되므로 재시도하지 않으며, 반환한 오류는 워커가 기록합니다. 콜백의 모델 행 중 하나가 삭제되었다면 워커는 콜백을 건너뜁니다. 다만 `JobOptions` 메서드가 `FailWhenMissingModels`를 설정했다면 대신 `*queue.MissingModelsError`를 기록합니다. 시간이 오래 걸리거나 재시도 가능한 정리 작업은 콜백에서 잡을 디스패치하여 처리합니다.

<!-- If you later [retry the failed job](#failed-jobs) and it succeeds, the chain resumes with the remaining jobs. -->
나중에 [retry the failed job](#failed-jobs)하여 성공하면 체인이 남은 잡부터 다시 진행됩니다.

<a name="job-batches"></a>
<!-- ## Job batches -->
## Job batches

<!-- Laravel's job batching lets you execute a group of jobs in parallel and then run callbacks once the entire batch has completed. For example, if a user uploads a CSV file of 300 contacts, you may split the import into three jobs of 100 rows each, process them concurrently across your workers, and mark the import complete once all three finish. -->
Laravel의 잡 배칭은 여러 잡을 병렬 실행하고 전체 배치가 끝난 뒤 콜백을 실행할 수 있게 합니다. 예를 들어 사용자가 연락처 300개가 담긴 CSV 파일을 업로드하면, 가져오기를 100행씩 세 잡으로 나눠 워커들에서 동시에 처리하고 모두 끝난 뒤 완료로 표시할 수 있습니다.

<!-- Pass the jobs to `queue.NewBatch` and dispatch the batch. Here, `ImportCsv` is a job that imports a range of rows: -->
잡을 `queue.NewBatch`에 전달하고 배치를 디스패치합니다. 여기서 `ImportCsv`는 일정 범위의 행을 가져오는 잡입니다.

```go
func Start(r *web.Request) *web.Response {
	importID, err := r.PathInt("import")
	if err != nil {
		return web.Fail(err)
	}

	batchID, err := queue.NewBatch(
		jobs.ImportCsv{ImportID: importID, From: 1, To: 100},
		jobs.ImportCsv{ImportID: importID, From: 101, To: 200},
		jobs.ImportCsv{ImportID: importID, From: 201, To: 300},
	).
		Name("Import CSV").
		Then(jobs.ImportFinished{ImportID: importID}).
		Catch(jobs.ImportFinished{ImportID: importID}).
		Dispatch(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.Redirect(fmt.Sprintf("/imports/%d/batches/%s", importID, batchID))
}
```

<!-- `Dispatch` stores the batch, dispatches every job, and returns the batch's `queue.BatchID`, which you may use to [inspect its progress](#inspecting-batches). Jobs in a batch may finish in any order. To route or delay every job in the batch, chain `OnConnection`, `OnQueue`, `Delay`, or `DelayUntil` before `Dispatch`, as in `queue.NewBatch(...).OnQueue("imports").Dispatch(r)`. -->
`Dispatch`는 배치를 저장하고 모든 잡을 디스패치한 다음 배치의 `queue.BatchID`를 반환합니다. 이 ID로 [inspect its progress](#inspecting-batches)할 수 있습니다. 배치의 잡은 어떤 순서로든 완료될 수 있습니다. 모든 잡의 대상을 지정하거나 지연하려면 `queue.NewBatch(...).OnQueue("imports").Dispatch(r)`처럼 `Dispatch` 전에 `OnConnection`, `OnQueue`, `Delay`, `DelayUntil`을 연결합니다.

<a name="the-batches-tables"></a>
<!-- ### The batches tables -->
### The batches tables

<!-- Laravel tracks batch progress in two database tables, `job_batches` and `job_batch_jobs`. Your application's `create_jobs_table` migration creates them with `queue.CreateTables(ctx)` alongside the [jobs table](#the-jobs-table), so run your migrations before dispatching your first batch. -->
Laravel은 `job_batches`와 `job_batch_jobs` 두 데이터베이스 테이블에서 배치 진행 상황을 추적합니다. 애플리케이션의 `create_jobs_table` 마이그레이션이 `queue.CreateTables(ctx)`를 통해 [jobs table](#the-jobs-table)과 함께 생성하므로, 첫 배치를 디스패치하기 전에 마이그레이션을 실행합니다.

<!-- Batch records are stored on your default database connection whichever queue driver runs the jobs. -->
어떤 큐 드라이버가 잡을 실행하든 배치 레코드는 기본 데이터베이스 연결에 저장됩니다.

<a name="batch-callbacks"></a>
<!-- ### Batch callbacks -->
### Batch callbacks

<!-- You may register [callbacks](#chain-failures) for three points in a batch's lifecycle. Like a chain's callbacks, they're structs listed in `jobs.All`, and the worker calls the method with the same name as the point: -->
배치 생명주기의 세 시점에 [callbacks](#chain-failures)를 등록할 수 있습니다. 체인 콜백처럼 `jobs.All`에 등록한 구조체이며, 워커가 해당 시점과 같은 이름의 메서드를 호출합니다.

<!--
| Method | Called when |
| --- | --- |
| `Then(ctx context.Context) error` | Every job in the batch succeeds |
| `Catch(ctx context.Context, err error) error` | The first job in the batch fails permanently |
| `Finally(ctx context.Context) error` | Every job has finished, whether it succeeded, failed, or was skipped |
-->
| 메서드 | 호출 시점 |
| --- | --- |
| `Then(ctx context.Context) error` | 배치의 모든 작업이 성공했을 때 |
| `Catch(ctx context.Context, err error) error` | 배치에서 첫 번째 작업이 영구적으로 실패할 때 |
| `Finally(ctx context.Context) error` | 성공, 실패 또는 건너뛰기 여부와 관계없이 모든 작업이 완료되었을 때 |

<!-- For example, this callback marks the import complete or records the failure reason: -->
예를 들어 다음 콜백은 가져오기를 완료로 표시하거나 실패 이유를 기록합니다.

```go
// jobs/import_finished.go
package jobs

import (
	"context"

	"go.laravel.com/db"
)

type ImportFinished struct {
	ImportID int64
}

func (c ImportFinished) Then(ctx context.Context) error {
	_, err := db.Table("imports").
		WhereEq("id", c.ImportID).
		Update(ctx, db.Values{"completed": true})

	return err
}

func (c ImportFinished) Catch(ctx context.Context, err error) error {
	_, updateErr := db.Table("imports").
		WhereEq("id", c.ImportID).
		Update(ctx, db.Values{"failure": err.Error()})

	return updateErr
}
```

<!-- When a callback needs the batch's job counts (for example, to log how many jobs failed), its method may also take a `*queue.Batch` after `ctx`. The batch reflects its state at the moment the callback runs: -->
콜백에 배치의 작업 수가 필요한 경우(예: 실패한 작업 수를 로그에 기록하는 경우), 해당 메서드는 `ctx` 뒤에 `*queue.Batch`도 받을 수 있습니다. 배치는 콜백이 실행되는 시점의 상태를 반영합니다:

```go
func (c ImportFinished) Finally(ctx context.Context, batch *queue.Batch) error {
	slog.InfoContext(ctx, "import finished",
		"import", c.ImportID,
		"jobs", batch.TotalJobs,
		"failed", batch.FailedJobs,
	)

	return nil
}
```

<!-- A chain's callback has no batch, so a `Catch` method that takes a `*queue.Batch` receives nil there. You may call `Then`, `Catch`, and `Finally` more than once to register additional callbacks. -->
체인 콜백에는 배치가 없으므로, `*queue.Batch`를 받는 `Catch` 메서드는 그 경우 nil을 받습니다. `Then`, `Catch`, `Finally`를 여러 번 호출하여 콜백을 추가 등록할 수 있습니다.

<a name="chains-and-batches"></a>
<!-- ### Chains and batches -->
### Chains and batches

<!-- A batch may contain [job chains](#job-chains). Each chain runs its jobs one after another while running in parallel with the other items in the batch: -->
배치에는 [job chains](#job-chains)를 넣을 수 있습니다. 각 체인은 자신의 잡을 순서대로 실행하면서 배치의 다른 항목들과 병렬로 실행됩니다.

```go
_, err := queue.NewBatch(
	queue.NewChain(jobs.ReleasePodcast{PodcastID: 1}, jobs.SendReleaseNotification{PodcastID: 1}),
	queue.NewChain(jobs.ReleasePodcast{PodcastID: 2}, jobs.SendReleaseNotification{PodcastID: 2}),
).Then(jobs.ReleaseFinished{}).Dispatch(r)
```

<!-- A batch may also be a step inside a chain. The chain advances once every job in the batch finishes: -->
배치를 체인 안의 한 단계로 넣을 수도 있습니다. 배치의 모든 잡이 끝나면 체인이 다음 단계로 진행됩니다.

```go
_, err := queue.NewChain(
	jobs.FlushPodcastCache{},
	queue.NewBatch(jobs.ReleasePodcast{PodcastID: 1}, jobs.ReleasePodcast{PodcastID: 2}),
	queue.NewBatch(
		jobs.SendReleaseNotification{PodcastID: 1},
		jobs.SendReleaseNotification{PodcastID: 2},
	),
).Dispatch(r)
```

<!-- If the batch is cancelled (for example, when one of its jobs fails), the outer chain stops as well. -->
배치가 취소되면(예: 배치의 작업 중 하나가 실패한 경우), 외부 체인도 중지됩니다.

<a name="adding-jobs-and-cancelling-batches"></a>
<!-- ### Adding jobs and cancelling batches -->
### Adding jobs and cancelling batches

<!-- A job inside a batch may add more jobs to its batch through its [attempt](#inside-a-job). For a large import, your handler may dispatch a batch with a single starter job that splits the file in the background, rather than building thousands of jobs during the HTTP request: -->
배치 안의 잡은 [attempt](#inside-a-job)를 통해 같은 배치에 잡을 추가할 수 있습니다. 대량 가져오기에서는 HTTP 요청 중 수천 개의 잡을 만드는 대신, 백그라운드에서 파일을 나누는 시작 잡 하나로 배치를 디스패치할 수 있습니다.

```go
// jobs/split_import.go
package jobs

import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/queue"
)

type SplitImport struct {
	ImportID int64
}

func (j SplitImport) Handle(ctx context.Context) error {
	total, err := db.Table("imports").WhereEq("id", j.ImportID).Value[int64](ctx, "total_rows")
	if err != nil {
		return err
	}

	attempt := queue.AttemptOf(ctx)
	for from := int64(1); from <= total; from += 100 {
		attempt.AddToBatch(ImportCsv{ImportID: j.ImportID, From: from, To: from + 99})
	}

	return nil
}
```

<!-- The batch remains open until all added jobs finish as well. To cancel the batch from within a job, call `attempt.CancelBatch()`; workers skip any remaining pending jobs, and the batch's `Then` callbacks won't run. Outside a job, cancel a batch with `queue.CancelBatch(ctx, batchID)`. -->
추가한 모든 잡까지 끝날 때까지 배치는 열린 상태를 유지합니다. 잡 안에서 배치를 취소하려면 `attempt.CancelBatch()`를 호출합니다. 워커는 남은 대기 잡을 건너뛰고 배치의 `Then` 콜백은 실행되지 않습니다. 잡 외부에서는 `queue.CancelBatch(ctx, batchID)`로 배치를 취소합니다.

<a name="inspecting-batches"></a>
<!-- ### Inspecting batches -->
### Inspecting batches

<!-- Use `queue.FindBatch` to look up a batch by ID and report its progress on an import status page. It reports false if no matching batch exists: -->
`queue.FindBatch`를 사용하여 ID로 배치를 조회하고 가져오기 상태 페이지에 진행 상황을 표시하세요. 일치하는 배치가 없으면 false를 반환합니다:

```go
func Show(r *web.Request) *web.Response {
	batch, ok, err := queue.FindBatch(r, queue.BatchID(r.PathValue("batch")))
	switch {
	case err != nil:
		return web.Fail(err)
	case !ok:
		return web.Abort(http.StatusNotFound)
	}

	return web.JSON(batch)
}
```

<!-- A `*queue.Batch` encodes as JSON with `processed_jobs` and `progress` alongside its fields, so you may return it directly to a page that polls for a progress bar. It holds `TotalJobs`, `PendingJobs`, and `FailedJobs`, and provides `Progress()` as a percentage from 0 to 100, along with `Finished()` and `Cancelled()`. -->
`*queue.Batch`는 자체 필드와 함께 `processed_jobs`, `progress`를 포함하는 JSON으로 인코딩되므로, 진행률 표시줄을 위해 폴링하는 페이지에 바로 반환할 수 있습니다. `TotalJobs`, `PendingJobs`, `FailedJobs`를 보관하며, `Finished()`, `Cancelled()`와 함께 0부터 100까지의 백분율을 반환하는 `Progress()`를 제공합니다.

<a name="batch-failures"></a>
<!-- ### Batch failures -->
### Batch failures

<!-- By default, when any job in a batch fails permanently, Laravel cancels the batch, calls its `Catch` callbacks, and skips the remaining jobs. To keep processing the remaining jobs even if some fail (like an import that should keep every row that imports cleanly), call `AllowFailures`: -->
기본적으로 배치의 작업 중 하나라도 최종적으로 실패하면 Laravel은 배치를 취소하고, 해당 배치의 `Catch` 콜백을 호출하며, 나머지 작업을 건너뜁니다. 일부 작업이 실패하더라도 나머지 작업을 계속 처리하려면(예: 문제없이 가져온 모든 행을 유지해야 하는 가져오기 작업의 경우), `AllowFailures`를 호출하세요:

```go
_, err := queue.NewBatch(importJobs).
	AllowFailures().
	Catch(jobs.ImportFinished{ImportID: importID}).
	Dispatch(r)
```

<!-- With `AllowFailures`, `Catch` callbacks run on the first failure, while `Then` callbacks run only after every failed job has been retried and succeeded. You may retry all failed jobs in a batch with `queue:retry-batch`. Batches without `AllowFailures` are cancelled on their first failure and can't be retried this way: -->
`AllowFailures`를 사용하면 첫 실패 때 `Catch` 콜백을 실행하고, 실패한 모든 잡을 재시도하여 성공한 뒤에만 `Then` 콜백을 실행합니다. `queue:retry-batch`로 배치에서 실패한 모든 잡을 재시도할 수 있습니다. `AllowFailures`가 없는 배치는 첫 실패 때 취소되며 이 방법으로 재시도할 수 없습니다.

```shell
laravel queue:retry-batch 01a1cd68-56b9-78a0-97cb-35ffb6a41b05
```

<!-- A retried job may add new jobs to a finished batch or resume its chain. In that case, the batch stays open until those jobs finish and then runs its `Finally` callbacks again, so write `Finally` callbacks to be idempotent. -->
재시도한 잡은 완료된 배치에 새 잡을 추가하거나 자신의 체인을 재개할 수 있습니다. 이 경우 해당 잡들이 끝날 때까지 배치를 열린 상태로 유지한 뒤 `Finally` 콜백을 다시 실행하므로, `Finally` 콜백은 멱등하게 작성합니다.

<a name="pruning-batches"></a>
<!-- ### Pruning batches -->
### Pruning batches

<!-- Completed batch records stay in the database until you prune them. `queue:prune-batches` removes batches that finished more than 24 hours ago. Pass `--hours` to keep them longer, and [schedule](scheduling.md) the command daily in `commands/schedule.go`: -->
완료한 배치 레코드는 정리할 때까지 데이터베이스에 남습니다. `queue:prune-batches`는 완료된 지 24시간이 지난 배치를 제거합니다. 더 오래 보관하려면 `--hours`를 전달하고, `commands/schedule.go`에서 명령어를 매일 실행하도록 [schedule](scheduling.md)합니다.

```go
func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Command("queue:prune-batches --hours=48").Daily()
}
```

<!-- Pass `--unfinished=N` to also prune unfinished batches older than `N` hours, or `--cancelled=N` for cancelled batches. Only prune unfinished batches you no longer plan to retry, since their callbacks will never run once deleted. -->
`N`시간보다 오래된 미완료 배치도 정리하려면 `--unfinished=N`을, 취소한 배치는 `--cancelled=N`을 전달합니다. 삭제하면 콜백이 실행될 수 없으므로, 더 이상 재시도할 계획이 없는 미완료 배치만 정리합니다.

<a name="running-the-worker"></a>
<!-- ## Running the worker -->
## Running the worker

<!-- Start a queue worker with the `queue:work` command to begin processing queued jobs: -->
`queue:work` 명령어로 큐 워커를 시작하여 큐의 잡을 처리합니다.

```shell
laravel queue:work
```

<!-- The worker runs continuously until you stop it, printing each job's name without the leading `app/`, its outcome, and its duration: -->
워커는 중지할 때까지 계속 실행하며, 각 잡 이름에서 앞의 `app/`를 뺀 이름, 결과, 실행 시간을 출력합니다.

```text
◆ jobs.ProcessPodcast  412.4ms
▲ jobs.SendInvoice retrying  18.2ms
  the payment service timed out
```

<!-- Because workers are long-lived processes, they keep running the code they started with until restarted. During local development, you may use `npm run dev` instead of managing a separate worker terminal. It starts your web server, queue worker, scheduler, and Vite dev server together, and restarts the server and worker whenever your Go code or `.env` file changes: -->
워커는 오래 실행되는 프로세스이므로 다시 시작할 때까지 시작 시점의 코드를 계속 실행합니다. 로컬 개발에서는 별도 워커 터미널을 관리하는 대신 `npm run dev`를 사용할 수 있습니다. 이 명령은 웹 서버, 큐 워커, 스케줄러, Vite 개발 서버를 함께 시작하며, Go 코드나 `.env` 파일이 바뀔 때마다 서버와 워커를 재시작합니다.

```shell
npm run dev
```

<a name="worker-options"></a>
<!-- ### Worker options -->
### Worker options

<!-- By default, the worker processes the default queue on your default connection. You may pass a specific connection name or list multiple queues in priority order. When listing multiple queues, the worker drains higher-priority queues before pulling from lower-priority ones: -->
기본적으로 워커는 기본 연결의 기본 큐를 처리합니다. 특정 연결 이름을 전달하거나 여러 큐를 우선순위 순으로 나열할 수 있습니다. 여러 큐를 나열하면 워커는 높은 우선순위 큐를 모두 처리한 뒤 낮은 우선순위 큐에서 가져옵니다.

```shell
laravel queue:work redis
laravel queue:work --queue=high,default
```

<!--
| Option | Description | Default |
| --- | --- | --- |
| `CONNECTION` | The queue connection to process | The default connection |
| `--queue=high,default` | Queues to process, in priority order | The connection's default queue |
| `--concurrency=4` | Number of jobs to process concurrently | `1` |
| `--sleep=3` | Seconds to wait before polling again when no jobs are available | `3` |
| `--max-jobs=1000` | Exit after processing this many jobs | No limit |
| `--max-time=3600` | Exit after running for this many seconds | No limit |
| `--stop-when-empty` | Exit once all monitored queues are empty | Off |
-->
| 옵션 | 설명 | 기본값 |
| --- | --- | --- |
| `CONNECTION` | 처리할 큐 연결 | 기본 연결 |
| `--queue=high,default` | 처리할 큐 목록(우선순위 순) | 연결의 기본 큐 |
| `--concurrency=4` | 동시에 처리할 작업 수 | `1` |
| `--sleep=3` | 처리할 작업이 없을 때 다시 폴링하기 전까지 대기할 시간(초) | `3` |
| `--max-jobs=1000` | 지정한 수의 작업을 처리한 후 종료 | 제한 없음 |
| `--max-time=3600` | 지정된 시간(초) 동안 실행한 후 종료 | 제한 없음 |
| `--stop-when-empty` | 모니터링 중인 모든 큐가 비면 종료 | 꺼짐 |

<!-- Before exiting, the worker finishes any jobs currently in flight. -->
워커는 종료 전에 현재 진행 중인 잡을 모두 마칩니다.

<a name="worker-concurrency"></a>
<!-- ### Worker concurrency -->
### Worker concurrency

<!-- To process multiple jobs concurrently within a single worker process, pass `--concurrency`: -->
한 워커 프로세스에서 여러 잡을 동시에 처리하려면 `--concurrency`를 전달합니다.

```shell
laravel queue:work --concurrency=8
```

<!-- Each job runs in a goroutine of its own, so concurrency works best for jobs that spend their time waiting on the network or the database. You may also run multiple worker processes across one or more servers; each job is claimed by only one worker. -->
각 잡은 별도의 고루틴에서 실행되므로, 네트워크나 데이터베이스를 기다리는 시간이 많은 잡에 동시 실행이 특히 효과적입니다. 하나 이상의 서버에서 여러 워커 프로세스를 실행할 수도 있습니다. 각 잡은 한 워커만 가져갑니다.

<a name="running-workers-in-production"></a>
<!-- ### Running workers in production -->
### Running workers in production

<!-- In production, run your queue workers under a process supervisor such as systemd or Supervisor, so they restart automatically if they exit: -->
프로덕션에서는 systemd나 Supervisor 같은 프로세스 관리자로 큐 워커를 실행하여, 종료되면 자동으로 재시작하게 합니다.

```ini
# /etc/systemd/system/app-worker.service
[Unit]
Description=Queue worker
After=network.target

[Service]
WorkingDirectory=/srv/app
ExecStart=/srv/app/app queue:work --concurrency=4
Restart=always
KillSignal=SIGTERM
TimeoutStopSec=150

[Install]
WantedBy=multi-user.target
```

<!-- When the worker receives `SIGTERM`, it stops claiming new jobs and waits for in-flight jobs to finish. Set your supervisor's stop timeout to more than twice your longest job's `Timeout`, so a job timing out on its final attempt still has time to run its `Failed` method. -->
워커가 `SIGTERM`을 받으면 새 잡을 가져오지 않고 진행 중인 잡의 완료를 기다립니다. 마지막 시도에서 제한 시간을 초과한 잡도 `Failed` 메서드를 실행할 시간이 있도록, 프로세스 관리자의 종료 제한 시간을 가장 오래 걸리는 잡의 `Timeout` 두 배보다 길게 설정합니다.

<!-- If a worker is killed abruptly or its server crashes, another worker reclaims its in-flight jobs roughly a minute later. The interrupted run counts as one attempt. -->
워커를 강제로 종료하거나 서버가 중단되면 약 1분 뒤 다른 워커가 진행 중이던 잡을 다시 가져갑니다. 중단된 실행도 시도 한 번으로 계산됩니다.

<a name="laravel-cloud-workers"></a>
<!-- ### Running workers on Laravel Cloud -->
### Running workers on Laravel Cloud

<!-- When deploying to [Laravel Cloud](https://laravel.com/cloud) with [managed queues](#laravel-cloud), you don't need to configure systemd or Supervisor, or size worker clusters by hand. Laravel Cloud continuously monitors your queues and scales worker concurrency automatically based on queue depth, job latency, and throughput. -->
[managed queues](#laravel-cloud)를 사용하여 [Laravel Cloud](https://laravel.com/cloud)에 배포할 때는 systemd나 Supervisor를 설정하거나 워커 클러스터 규모를 직접 조정할 필요가 없습니다. Laravel Cloud는 큐를 지속적으로 감시하고 큐 길이, 잡 지연 시간, 처리량에 따라 워커 동시 실행 수를 자동 조절합니다.

<!-- During traffic spikes, Laravel Cloud starts additional workers to drain backlogs before wait times build up. When your queues are idle, workers may scale down to zero, so you aren't paying for idle compute between bursts. Workers also roll over automatically on every deployment, and the Laravel Cloud dashboard shows queue depth, throughput, and failed jobs in real time. -->
트래픽이 급증하면 Laravel Cloud는 대기 시간이 늘기 전에 밀린 잡을 처리하도록 워커를 추가 시작합니다. 큐가 유휴 상태면 워커 수를 0까지 줄일 수 있으므로 트래픽 사이의 유휴 컴퓨팅에 비용을 내지 않습니다. 워커는 배포할 때마다 자동으로 교체되며, Laravel Cloud 대시보드에서 큐 길이, 처리량, 실패한 잡을 실시간으로 볼 수 있습니다.

<a name="restarting-workers"></a>
<!-- ### Restarting workers -->
### Restarting workers

<!-- Because workers keep running the code they started with, restart them on every deploy. Running `queue:restart` signals all running workers to finish their current jobs and exit gracefully, so your process supervisor can start them with the new release: -->
워커는 시작 시점의 코드를 계속 실행하므로 배포할 때마다 재시작합니다. `queue:restart`를 실행하면 실행 중인 모든 워커에 현재 잡을 마치고 정상 종료하라는 신호를 보내, 프로세스 관리자가 새 릴리스로 시작할 수 있게 합니다.

```shell
laravel queue:restart
```

<!-- Workers read restart signals from your [queue cache store](#configuration), so use a shared store like `database` or `redis`. -->
워커는 [queue cache store](#configuration)에서 재시작 신호를 읽으므로 `database` 또는 `redis`와 같은 공유 스토어를 사용합니다.

<a name="pausing-queues"></a>
<!-- ### Pausing queues -->
### Pausing queues

<!-- To stop workers from claiming jobs from a specific queue without shutting the workers down (for example, during maintenance), pause the queue. Specify `connection:queue`, or pass only the queue name to target the default connection: -->
워커를 종료하지 않고 특정 큐에서 작업을 가져오지 못하게 하려면(예: 유지보수 중) 큐를 일시 중지하세요. `connection:queue`를 지정하거나, 기본 연결을 대상으로 하려면 큐 이름만 전달하세요:

```shell
laravel queue:pause database:emails
laravel queue:pause emails
```

<!-- Workers finish any jobs already running and leave new jobs on the paused queue untouched until you resume it with `queue:continue`: -->
워커는 이미 실행 중인 잡을 마치고, `queue:continue`로 재개할 때까지 일시 중지한 큐의 새 잡을 그대로 둡니다.

```shell
laravel queue:continue database:emails
```

<!-- Pass `--all` to `queue:pause` or `queue:continue` to pause or resume every queue across all connections. Workers read pause and restart signals from the same [queue cache store](#configuration). -->
모든 연결의 모든 큐를 일시 중지하거나 재개하려면 `queue:pause` 또는 `queue:continue`에 `--all`을 전달합니다. 워커는 동일한 [queue cache store](#configuration)에서 일시 중지 및 재시작 신호를 읽습니다.

<a name="counting-jobs"></a>
<!-- ### Counting jobs -->
### Counting jobs

<!-- To monitor queue depth, call `Sizes` on the application's queue (for example, from a scheduled health check that alerts you when a queue backs up): -->
큐에 쌓인 작업 수를 모니터링하려면 애플리케이션의 큐에서 `Sizes`를 호출하세요(예: 큐에 작업이 밀리면 알림을 보내는 예약된 상태 점검에서 호출):

```go
sizes, ok, err := queue.From(ctx).Sizes(ctx, "database", "emails")
if err != nil {
	return err
}

if ok {
	slog.InfoContext(ctx, "emails",
		"pending", sizes.Pending,
		"running", sizes.Reserved,
		"total", sizes.Total(),
	)
}
```

<!-- `Pending` reports jobs ready to run, `Delayed` reports jobs waiting out a delay, and `Reserved` reports jobs currently being processed. `ok` is false for drivers that can't count their jobs. -->
`Pending`은 실행 준비가 된 잡, `Delayed`는 지연을 기다리는 잡, `Reserved`는 현재 처리 중인 잡을 나타냅니다. 잡 수를 셀 수 없는 드라이버는 `ok`가 false입니다.

<a name="failed-jobs"></a>
<!-- ## Failed jobs -->
## Failed jobs

<!-- Things don't always go as planned. When a job fails permanently, Laravel records it in the `failed_jobs` table. Run `queue:failed` to inspect failed jobs, ordered with the most recent first: -->
모든 일이 계획대로 되지는 않습니다. 잡이 영구 실패하면 Laravel은 `failed_jobs` 테이블에 기록합니다. `queue:failed`를 실행하면 최근 순으로 정렬한 실패 잡을 확인할 수 있습니다.

```shell
laravel queue:failed
```

<!-- To retry a failed job, pass its ID to `queue:retry`, or pass `all` to retry every failed job. Retried jobs are pushed back onto their original connection and queue with a fresh attempt count: -->
실패한 잡을 재시도하려면 `queue:retry`에 ID를 전달하고, 모두 재시도하려면 `all`을 전달합니다. 재시도한 잡은 시도 횟수를 새로 시작하여 원래 연결과 큐로 돌아갑니다.

```shell
laravel queue:retry 01a1cd68-56b9-7d71-b378-e1ee2d238aa1
laravel queue:retry all
```

<!-- When you retry a [unique job](#unique-jobs), Laravel takes a fresh lock. If another dispatch holds the lock, `queue:retry` leaves the failed job in place so you can retry it later. -->
[unique job](#unique-jobs)을 재시도하면 Laravel은 새로 락을 획득합니다. 다른 디스패치가 락을 보유하고 있으면 `queue:retry`은 실패한 잡을 그대로 두므로 나중에 재시도할 수 있습니다.

<!-- To delete a single failed job, pass its ID to `queue:forget`. To clear the entire table, run `queue:flush`, or pass `--hours=48` to delete only jobs that failed more than 48 hours ago. You may [schedule](scheduling.md) `queue:flush` to keep the table manageable: -->
실패한 잡 하나를 삭제하려면 `queue:forget`에 ID를 전달합니다. 테이블 전체를 비우려면 `queue:flush`를 실행하고, 실패한 지 48시간이 지난 잡만 삭제하려면 `--hours=48`을 전달합니다. 테이블 규모를 관리하기 위해 `queue:flush`를 [schedule](scheduling.md)할 수 있습니다.

```shell
laravel queue:forget 01a1cd68-56b9-7d71-b378-e1ee2d238aa1
laravel queue:flush --hours=48
```

<!-- To delete all pending jobs from a queue (like emails queued by mistake), run `queue:clear`: -->
큐에서 대기 중인 모든 작업(예: 실수로 큐에 추가된 이메일)을 삭제하려면 `queue:clear`를 실행하세요:

```shell
laravel queue:clear database --queue=emails
```

<!-- Because clearing can't be undone, `queue:clear` asks for confirmation in production. Pass `--force` to skip the prompt. -->
비우기 작업은 되돌릴 수 없으므로 `queue:clear`은 프로덕션 환경에서 확인을 요청합니다. 확인 메시지를 건너뛰려면 `--force`을 전달하세요.

<!--
> [!NOTE]
> When using [Laravel Cloud managed queues](#laravel-cloud), permanently failed jobs are tracked in the Laravel Cloud dashboard rather than your database's `failed_jobs` table. You can inspect error details and payloads, retry individual or bulk failed jobs, and delete failed records directly from the dashboard without running commands against your server.
-->
> [!NOTE]
> [Laravel Cloud managed queues](#laravel-cloud)를 사용할 때 영구적으로 실패한 작업은 데이터베이스의 `failed_jobs` 테이블 대신 Laravel Cloud 대시보드에서 추적됩니다. 서버에서 명령을 실행하지 않고도 대시보드에서 직접 오류 세부 정보와 페이로드를 확인하고, 실패한 작업을 개별적으로 또는 일괄적으로 재시도하고, 실패 기록을 삭제할 수 있습니다.

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- Workers dispatch [events](events.md) as they process jobs, so you may record how long jobs take or report failed jobs to a service of your own. Both `queue.JobProcessed` and `queue.JobFailed` have a `Job` field of type `queue.JobInfo` describing the job: its `ID`, `Name`, `Connection`, `Queue`, and `Attempt` number, starting at 1. -->
워커는 잡을 처리하면서 [events](events.md)를 디스패치하므로, 잡의 소요 시간을 기록하거나 자체 서비스에 실패한 잡을 보고할 수 있습니다. `queue.JobProcessed`와 `queue.JobFailed` 모두 잡을 설명하는 `queue.JobInfo` 타입의 `Job` 필드를 가집니다. 여기에는 `ID`, `Name`, `Connection`, `Queue`, 1부터 시작하는 `Attempt` 번호가 들어 있습니다.

<!-- `JobProcessed` fires after every attempt with `Duration` and `Outcome`, which is one of `queue.Succeeded`, `queue.Released`, `queue.Deleted`, `queue.Debounced`, `queue.MissingModels`, `queue.Retrying`, or `queue.Failed`. For `queue.Retrying` and `queue.Failed` outcomes, and for `queue.Released` when a rate limit releases the job, `Err` is non-nil with that error. Otherwise, `Err` is `nil`. A job the worker deleted because [a model's row was deleted](#models-in-jobs) reports `queue.MissingModels`, so you may count or alert on those jobs without failing them. For example, this listener logs a warning whenever a job takes longer than 30 seconds: -->
`JobProcessed`은 각 시도 후 `Duration` 및 `Outcome`와 함께 발생하며, 후자는 `queue.Succeeded`, `queue.Released`, `queue.Deleted`, `queue.Debounced`, `queue.MissingModels`, `queue.Retrying` 또는 `queue.Failed` 중 하나입니다. 결과가 `queue.Retrying` 또는 `queue.Failed`인 경우와 속도 제한으로 잡이 릴리스되어 결과가 `queue.Released`인 경우에는 `Err`이 nil이 아니며 해당 오류를 담고 있습니다. 그 외에는 `Err`이 `nil`입니다. [a model's row was deleted](#models-in-jobs) 때문에 워커가 삭제한 잡은 `queue.MissingModels`을 보고하므로, 해당 잡을 실패 처리하지 않고도 개수를 집계하거나 알림을 보낼 수 있습니다. 예를 들어 다음 리스너는 잡에 30초를 초과하는 시간이 걸릴 때마다 경고를 로그에 기록합니다:

```go
// listeners/warn_about_slow_jobs.go
package listeners

import (
	"context"
	"log/slog"
	"time"

	"go.laravel.com/queue"
)

func WarnAboutSlowJobs(ctx context.Context, e queue.JobProcessed) error {
	if e.Duration > 30*time.Second {
		slog.WarnContext(ctx, "slow job",
			"job", e.Job.Name,
			"queue", e.Job.Queue,
			"duration", e.Duration,
		)
	}

	return nil
}
```

<!-- Register the listener in `listeners.All` with `laravel.Listen(WarnAboutSlowJobs)`. Nothing waits for these listeners, so the worker logs any error they return. -->
`laravel.Listen(WarnAboutSlowJobs)`로 `listeners.All`에 리스너를 등록합니다. 이 리스너들의 완료를 기다리는 것은 없으므로, 반환한 오류는 워커가 기록합니다.

<!-- `JobFailed` fires once a job fails permanently, after its `Failed` method has run. Because the worker already logs failed jobs, listen for `JobFailed` when you want custom alerting or metrics. Along with `Job`, it provides `Err`, which you may inspect with `errors.AsType` or `errors.Is`: -->
`JobFailed`는 잡이 영구 실패하고 해당 잡의 `Failed` 메서드가 실행된 뒤 발생합니다. 워커가 이미 실패한 잡을 기록하므로, 사용자 정의 알림이나 지표가 필요할 때 `JobFailed`를 수신합니다. `Job`과 함께 `Err`를 제공하며, `errors.AsType`이나 `errors.Is`로 확인할 수 있습니다.

```go
func NotifyOnJobFailure(ctx context.Context, e queue.JobFailed) error {
	reason := "failed"
	if _, ok := errors.AsType[*queue.TimeoutError](e.Err); ok {
		reason = "timed out"
	} else if _, ok := errors.AsType[*queue.MissingModelsError](e.Err); ok {
		reason = "lost its models"
	}

	slog.ErrorContext(ctx, "job "+reason,
		"id", e.Job.ID,
		"job", e.Job.Name,
		"queue", e.Job.Queue,
		"attempt", e.Job.Attempt,
		"error", e.Err,
	)

	return nil
}
```

<!-- Common error types you may match on `Err` include: -->
`Err`에서 확인할 수 있는 일반적인 오류 타입은 다음과 같습니다.

<!--
| Error type | Cause |
| --- | --- |
| `*queue.TimeoutError` | The attempt exceeded the job's configured `Timeout` |
| `*queue.MissingModelsError` | A [model field](#models-in-jobs)'s database row was deleted before a job with `FailWhenMissingModels` ran |
| `*queue.PanicError` | The job panicked |
| `*rate.TooManyAttemptsError` | A rate-limited job couldn't run before its `RetryFor` window expired |
| Application errors | Any error returned from `Handle` or passed to `queue.Fail(err)` |
-->
| 오류 유형 | 원인 |
| --- | --- |
| `*queue.TimeoutError` | 시도가 작업에 설정된 `Timeout`을(를) 초과했습니다 |
| `*queue.MissingModelsError` | `FailWhenMissingModels`이 있는 작업이 실행되기 전에 [model field](#models-in-jobs)의 데이터베이스 행이 삭제됨 |
| `*queue.PanicError` | 작업에서 패닉이 발생함 |
| `*rate.TooManyAttemptsError` | 속도 제한이 적용된 작업이 `RetryFor` 기간이 만료되기 전에 실행되지 못함 |
| 애플리케이션 오류 | `Handle`에서 반환되거나 `queue.Fail(err)`에 전달된 모든 오류 |

<!-- The `sync` connection and `DispatchSync` don't dispatch these events. -->
`sync` 연결과 `DispatchSync`는 이 이벤트들을 디스패치하지 않습니다.

<a name="writing-a-driver"></a>
<!-- ## Writing a driver -->
## Writing a driver

<!-- Packages may support additional queue backends, such as Cloudflare Queues, by adding a custom driver. Implement `queue.Driver` to push, reserve, and clear jobs, and `queue.Reserved` to manage each reserved job's lease and completion. Laravel's worker handles retries, timeouts, and failed job recording, renewing active reservations every `queue.Heartbeat` against a `queue.Lease` duration, so a driver only manages job storage and reservation. -->
패키지는 사용자 정의 드라이버를 추가하여 Cloudflare Queues 같은 추가 큐 백엔드를 지원할 수 있습니다. 잡의 전송, 예약, 비우기를 위해 `queue.Driver`를, 예약된 각 잡의 임대와 완료를 관리하기 위해 `queue.Reserved`를 구현합니다. Laravel 워커가 재시도, 제한 시간, 실패한 잡 기록을 처리하고 `queue.Heartbeat`마다 활성 예약을 `queue.Lease` 기간으로 갱신하므로, 드라이버는 잡 저장과 예약만 관리합니다.

<!-- Here is an example driver for Cloudflare Queues' HTTP pull API, using Laravel's [HTTP client](http-client.md): -->
다음은 Laravel의 [HTTP client](http-client.md)를 사용하는 Cloudflare Queues HTTP pull API 드라이버 예제입니다.

```go
// cloudflare/driver.go
package cloudflare

import (
	"context"
	"fmt"
	"time"

	"go.laravel.com/httpclient"
	"go.laravel.com/queue"
)

type Driver struct {
	accountID string
	token     string
	http      *httpclient.Client
}

func New(accountID, token string) *Driver {
	return &Driver{accountID: accountID, token: token, http: httpclient.New(httpclient.Options{})}
}

func (d *Driver) queueAPI(queue string) *httpclient.Client {
	endpoint := fmt.Sprintf(
		"https://api.cloudflare.com/client/v4/accounts/%s/queues/%s",
		d.accountID,
		queue,
	)

	return d.http.
		BaseURL(endpoint).
		Token(d.token).
		AcceptJSON().
		EnsureSuccessful()
}

type pullResult struct {
	Result struct {
		Messages []struct {
			Body     string `json:"body"`
			Attempts int    `json:"attempts"`
			LeaseID  string `json:"lease_id"`
		} `json:"messages"`
	} `json:"result"`
}

type ackResult struct {
	Result struct {
		AckCount   int `json:"ackCount"`
		RetryCount int `json:"retryCount"`
	} `json:"result"`
}

func (d *Driver) Push(ctx context.Context, queue string, payload []byte, delay time.Duration) error {
	_, err := d.queueAPI(queue).
		JSON(map[string]any{
			"body":          string(payload),
			"content_type":  "text",
			"delay_seconds": int(delay.Seconds()),
		}).
		Post(ctx, "/messages")

	return err
}

func (d *Driver) Reserve(ctx context.Context, queues []string) (queue.Reserved, error) {
	for _, name := range queues {
		res, err := d.queueAPI(name).
			JSON(map[string]any{
				"batch_size":            1,
				"visibility_timeout_ms": queue.Lease.Milliseconds(),
			}).
			Post(ctx, "/messages/pull")
		if err != nil {
			return nil, err
		}

		pulled, err := res.JSON[pullResult]()
		if err != nil {
			return nil, err
		}

		if len(pulled.Result.Messages) > 0 {
			message := pulled.Result.Messages[0]

			return &Job{
				driver:   d,
				queue:    name,
				payload:  []byte(message.Body),
				attempts: message.Attempts,
				leaseID:  message.LeaseID,
			}, nil
		}
	}

	return nil, nil
}

func (d *Driver) Clear(ctx context.Context, queue string) (int64, error) {
	_, err := d.queueAPI(queue).
		JSON(map[string]any{"delete_messages_permanently": true}).
		Post(ctx, "/purge")

	return 0, err
}

type Job struct {
	driver   *Driver
	queue    string
	payload  []byte
	attempts int
	leaseID  string
}

func (j *Job) Queue() string   { return j.queue }
func (j *Job) Payload() []byte { return j.payload }
func (j *Job) Attempts() int   { return j.attempts }

func (j *Job) Renew(ctx context.Context) (bool, error) {
	// Cloudflare Queues sets the visibility window on pull rather than renewing per lease...
	return true, nil
}

func (j *Job) Delete(ctx context.Context) (bool, error) {
	acked, err := j.ack(ctx, map[string]any{
		"acks": []map[string]any{{"lease_id": j.leaseID}},
	})

	return acked.Result.AckCount > 0, err
}

func (j *Job) Release(ctx context.Context, delay time.Duration) (bool, error) {
	acked, err := j.ack(ctx, map[string]any{
		"retries": []map[string]any{{
			"lease_id":      j.leaseID,
			"delay_seconds": int(delay.Seconds()),
		}},
	})

	return acked.Result.RetryCount > 0, err
}

func (j *Job) ack(ctx context.Context, body map[string]any) (ackResult, error) {
	res, err := j.driver.queueAPI(j.queue).JSON(body).Post(ctx, "/messages/ack")
	if err != nil {
		return ackResult{}, err
	}

	return res.JSON[ackResult]()
}
```

<!-- Return false from `Renew`, `Delete`, or `Release` if the reservation lapsed and another worker claimed the job, which tells the current worker to stop touching it. You may also implement `queue.BulkPusher` for batched pushes, `queue.Sizer` to report `queue.Sizes`, and `queue.Failer` on reserved jobs if your backend records failed jobs itself. -->
예약이 만료되어 다른 워커가 잡을 가져갔다면 `Renew`, `Delete`, `Release`에서 false를 반환합니다. 그러면 현재 워커가 해당 잡을 더 이상 다루지 않습니다. 일괄 전송에는 `queue.BulkPusher`, `queue.Sizes` 보고에는 `queue.Sizer`를 구현할 수도 있습니다. 백엔드가 실패한 잡을 직접 기록한다면 예약된 잡에 `queue.Failer`도 구현할 수 있습니다.

<!-- Add a connection that uses your driver in your options' `Register` function in `bootstrap/app.go` (or a package's `Register` method), reading any settings your driver expects from `app.Env()`: -->
`bootstrap/app.go`의 옵션 `Register` 함수 또는 패키지의 `Register` 메서드에서 드라이버를 사용하는 연결을 추가하고, 드라이버에 필요한 설정을 `app.Env()`에서 읽습니다.

```go
// bootstrap/app.go
Register: func(app *laravel.Registrar) error {
	app.QueueConnection("cloudflare", queue.Connection{
		Driver: cloudflare.New(
			app.Env().String("CLOUDFLARE_ACCOUNT_ID"),
			app.Env().String("CLOUDFLARE_API_TOKEN"),
		),
		Queue: "emails-queue-id",
	})

	return nil
},
```

<!-- Set `QUEUE_CONNECTION=cloudflare` to make it the default connection. A package lists its own job types with `Registrar.Jobs`, alongside the application's `Options.Jobs`. -->
기본 연결로 사용하려면 `QUEUE_CONNECTION=cloudflare`를 설정합니다. 패키지는 애플리케이션의 `Options.Jobs`와 함께 `Registrar.Jobs`로 자체 잡 타입을 등록합니다.

<!-- To check that your driver keeps the contract the worker relies on, run `queuetest.TestDriver` against a real backend in your driver's tests: -->
드라이버가 워커에서 요구하는 컨트랙트를 지키는지 확인하려면, 드라이버 테스트에서 실제 백엔드를 대상으로 `queuetest.TestDriver`를 실행합니다.

```go
func TestTheDriverKeepsTheContract(t *testing.T) {
	driver := cloudflare.New(
		os.Getenv("CLOUDFLARE_ACCOUNT_ID"),
		os.Getenv("CLOUDFLARE_API_TOKEN"),
	)

	queuetest.TestDriver(t, driver)
}
```

<!--
> [!NOTE]
> Laravel shares each connection's driver value across every dispatch and every worker goroutine for the lifetime of the application, so its methods must be safe for concurrent use. Drivers built on TCP protocols should hold a connection pool or a reconnecting client, and drivers built on the HTTP client should hold one client from `httpclient.New`, as the example does, which reuses its connections across requests.
-->
> [!NOTE]
> Laravel은 애플리케이션의 수명 동안 각 연결의 드라이버 값을 모든 디스패치와 모든 워커 고루틴에서 공유하므로, 드라이버의 메서드는 동시에 사용해도 안전해야 합니다. TCP 프로토콜 기반 드라이버는 연결 풀이나 재연결 기능이 있는 클라이언트를 유지해야 하며, HTTP 클라이언트 기반 드라이버는 예제처럼 `httpclient.New`의 클라이언트 하나를 유지해야 합니다. 이 클라이언트는 여러 요청에서 연결을 재사용합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When testing code that dispatches jobs, you typically want to verify that the right job was queued without executing it, and then test the job's logic independently. -->
잡을 디스패치하는 코드를 테스트할 때는 보통 실제로 실행하지 않고 올바른 잡이 큐에 들어갔는지 확인한 뒤, 잡 로직을 독립적으로 테스트합니다.

<!-- In tests, Laravel routes all jobs to the `sync` connection by default, even when a job, chain, batch, or queued notification names another connection. Unless you fake the queue, dispatched jobs execute immediately. To [test against a real queue](#testing-the-worker), give the test a queue connection with `laraveltest.Queue`. -->
테스트에서 Laravel은 잡, 체인, 배치, 큐 알림이 다른 연결을 지정해도 기본적으로 모든 잡을 `sync` 연결로 보냅니다. 큐를 가짜로 대체하지 않으면 디스패치한 잡은 즉시 실행됩니다. [test against a real queue](#testing-the-worker)하려면 `laraveltest.Queue`로 테스트에 큐 연결을 제공합니다.

<a name="faking-the-queue"></a>
<!-- ### Faking the queue -->
### Faking the queue

<!-- Call `queuetest.New` with your test's client to intercept dispatched jobs without pushing or executing them, then assert against the returned fake: -->
테스트 클라이언트로 `queuetest.New`를 호출하면 잡을 실제로 전송하거나 실행하지 않고 디스패치를 가로챌 수 있습니다. 그런 다음 반환된 가짜 객체를 대상으로 단언합니다.

```go
package feature_test

import (
	"net/url"
	"testing"

	"go.laravel.com/model"
	"go.laravel.com/queuetest"

	"app/jobs"
	"app/models"
	"app/tests"
)

func TestUploadingAPodcastQueuesItForProcessing(t *testing.T) {
	client := tests.New(t)
	queued := queuetest.New(client)

	client.Post("/podcasts", url.Values{"title": {"Episode 1"}}).AssertRedirect("/podcasts")

	podcast, err := model.Query[models.Podcast]().WhereEq("title", "Episode 1").First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	queued.AssertPushed[jobs.ProcessPodcast]()
	queued.AssertPushedTimes[jobs.ProcessPodcast](1)

	queued.AssertPushed(func(job queuetest.Job[jobs.ProcessPodcast]) bool {
		return job.Job.PodcastID == podcast.ID && job.Delay == 0
	})
}
```

<!-- The match function receives a `queuetest.Job`, which holds the job in `Job` along with its `ID`, `Connection`, `Queue`, and `Delay`. `Connection` reflects the connection requested at dispatch, and `Delay` is a `time.Duration`, so you may compare it directly (`job.Delay == 10*time.Minute`). You may also assert with `AssertNotPushed[T]()`, which takes the same optional match function, and `AssertNothingPushed()`, and `Pushed[T]()` returns the recorded jobs of a type. -->
매칭 함수는 `queuetest.Job`를 받으며, 여기에는 `Job`에 담긴 작업과 해당 작업의 `ID`, `Connection`, `Queue`, `Delay`가 포함됩니다. `Connection`는 디스패치 시 요청한 연결을 나타내고, `Delay`는 `time.Duration`이므로 직접 비교할 수 있습니다(`job.Delay == 10*time.Minute`). 동일한 선택적 매칭 함수를 받는 `AssertNotPushed[T]()` 및 `AssertNothingPushed()`로도 검증할 수 있으며, `Pushed[T]()`는 특정 타입의 기록된 작업들을 반환합니다.

<!-- The fake respects database transactions and records jobs only after commit. It also tracks [unique jobs](#unique-jobs) without taking locks in your application's cache, and stores and reads back each job as the queue would, so a job the queue can't store fails your test immediately. -->
페이크는 데이터베이스 트랜잭션을 따르며 커밋 후에만 잡을 기록합니다. 또한 애플리케이션의 캐시에서 락을 획득하지 않고 [unique jobs](#unique-jobs)을 추적하며, 큐와 동일한 방식으로 각 잡을 저장하고 다시 읽어 오므로 큐에 저장할 수 없는 잡이 있으면 테스트가 즉시 실패합니다.

<!-- To fake only specific job types, or fake everything except certain jobs, pass `queuetest.Only` or `queuetest.Except` with a value of each type. Unfaked jobs dispatch normally: -->
특정 잡 타입만 가짜로 대체하거나 특정 잡을 제외한 모든 잡을 대체하려면, 각 타입의 값과 함께 `queuetest.Only`나 `queuetest.Except`를 전달합니다. 대체하지 않은 잡은 정상적으로 디스패치됩니다.

```go
queued := queuetest.New(client, queuetest.Only(jobs.ProcessPodcast{}))
queued := queuetest.New(client, queuetest.Except(jobs.SendInvoice{}))
```

<a name="testing-a-job"></a>
<!-- ### Testing a job -->
### Testing a job

<!-- To test a job's `Handle` method directly, execute a single attempt with `client.Attempt` and assert on the outcome. For example, this test verifies that the [`ProcessPodcast` job](#releasing-deleting-and-failing) releases itself when the upload hasn't finished: -->
잡의 `Handle` 메서드를 직접 테스트하려면 `client.Attempt`로 한 번의 시도를 실행하고 결과를 단언합니다. 예를 들어 다음 테스트는 업로드가 끝나지 않았을 때 [`ProcessPodcast` job](#releasing-deleting-and-failing)이 큐로 돌아가는지 검증합니다.

```go
func TestUploadingPodcastsAreReleased(t *testing.T) {
	client := tests.New(t)

	podcast := models.Podcast{Title: "Episode 1"}
	if err := model.Create(client.Context(), &podcast); err != nil {
		t.Fatal(err)
	}

	client.Attempt(jobs.ProcessPodcast{PodcastID: podcast.ID}).
		AssertReleasedAfter(30 * time.Second)
}
```

<!-- The job runs through its [middleware](#job-middleware) as it would on a worker, and reaches the test application's [services](#services-in-jobs). To test a job that charges an invoice without charging anyone, replace the billing client with one that talks to a fake provider, as [Replacing dependencies](testing.md#replacing-dependencies) shows: -->
잡은 워커에서와 똑같이 [middleware](#job-middleware)를 거치며 테스트 애플리케이션의 [services](#services-in-jobs)에 접근합니다. 실제로 누구에게도 청구하지 않고 청구서 결제 잡을 테스트하려면 [Replacing dependencies](testing.md#replacing-dependencies)에서 설명하는 대로 결제 클라이언트를 가짜 프로바이더와 통신하는 것으로 교체합니다.

```go
client := tests.New(t)
services.From(client.Context()).Billing = fakeBilling

client.Attempt(jobs.ChargeInvoice{InvoiceID: 42}).AssertSucceeded()
```

<!-- Pass `queuetest.Number(3)` to simulate a specific retry count for `Number()`. Available outcome assertions include `AssertSucceeded`, `AssertReleased`, `AssertReleasedAfter`, `AssertDeleted`, `AssertFailed`, and `AssertFailedWith(target)`, which checks the error with `errors.Is`. Test attempts run once without retrying or calling `Failed`. -->
`Number()`의 특정 재시도 횟수를 재현하려면 `queuetest.Number(3)`을 전달합니다. 결과 단언에는 `AssertSucceeded`, `AssertReleased`, `AssertReleasedAfter`, `AssertDeleted`, `AssertFailed`, 그리고 `errors.Is`로 오류를 확인하는 `AssertFailedWith(target)`이 있습니다. 테스트 시도는 재시도나 `Failed` 호출 없이 한 번만 실행합니다.

<a name="testing-chains"></a>
<!-- ### Testing chains -->
### Testing chains

<!-- The [queue fake](#faking-the-queue) records each chain alongside its first job. Use `AssertChained` with the first job's type and a value of each chained job's type to verify the chain's order: -->
[queue fake](#faking-the-queue)는 각 체인을 첫 잡과 함께 기록합니다. 첫 잡의 타입과 체인에 연결한 각 잡 타입의 값을 `AssertChained`에 전달하여 체인 순서를 검증합니다.

```go
queued := queuetest.New(client)

client.Post("/orders/42/ship", nil).AssertRedirect("/orders/42")

queued.AssertChained[jobs.ShipOrder](jobs.RecordShipment{}, jobs.UpdateInventory{})
```

<!-- To inspect the payloads of later jobs in the chain, read the recorded job's `Chain` inside `AssertPushed`: -->
체인의 뒤쪽 잡 페이로드를 확인하려면 `AssertPushed` 안에서 기록된 잡의 `Chain`을 읽습니다.

```go
queued.AssertPushed(func(job queuetest.Job[jobs.ShipOrder]) bool {
	if len(job.Chain) == 0 {
		return false
	}

	next, ok := job.Chain[0].(jobs.RecordShipment)

	return ok && next.OrderID == 42
})
```

<!-- `AssertPushedWithoutChain[T]()` checks that a job was dispatched on its own, without a chain after it. -->
`AssertPushedWithoutChain[T]()`는 잡 뒤에 체인 없이 단독으로 디스패치했는지 확인합니다.

<!-- To test a job that [dynamically modifies its chain](#adding-jobs-to-the-chain), run it with [`client.Attempt`](#testing-a-job) and call `AssertChained` with a value of each added job's type, in the order they would run. The result's `Chained` field holds the added jobs themselves, so you may check their fields: -->
[dynamically modifies its chain](#adding-jobs-to-the-chain)하는 잡을 테스트하려면 [`client.Attempt`](#testing-a-job)로 실행한 뒤, 추가한 각 잡 타입의 값을 실행 순서대로 `AssertChained`에 전달합니다. 결과의 `Chained` 필드에는 추가된 잡 자체가 있으므로 필드도 확인할 수 있습니다.

```go
client.Attempt(jobs.ProcessPodcast{PodcastID: podcast.ID}).
	AssertSucceeded().
	AssertChained(jobs.TranscribePodcast{}, jobs.NotifyHosts{}, jobs.UpdatePodcastFeed{})
```

<a name="testing-batches"></a>
<!-- ### Testing batches -->
### Testing batches

<!-- The [queue fake](#faking-the-queue) intercepts dispatched batches without writing to the batch tables or executing their jobs. Assert on dispatched batches with `AssertBatched`: -->
[queue fake](#faking-the-queue)는 배치 테이블에 쓰거나 잡을 실행하지 않고 디스패치한 배치를 가로챕니다. `AssertBatched`로 디스패치한 배치를 단언합니다.

```go
queued := queuetest.New(client)

client.Post("/imports/7/start", nil)

queued.AssertBatched(func(batch queue.Batched) bool {
	if batch.Name != "Import CSV" || len(batch.Jobs) != 3 {
		return false
	}

	first, ok := batch.Jobs[0].(jobs.ImportCsv)

	return ok && first.From == 1 && first.To == 100
})
```

<!-- Inside the match function, you may also inspect the batch's `Then`, `Catch`, and `Finally` callbacks and `AllowFailures`. Call `queued.AssertBatchCount(n)` to check how many batches were dispatched, or `queued.AssertNothingBatched()` to verify no batches were. -->
매칭 함수 안에서는 배치의 `Then`, `Catch`, `Finally` 콜백과 `AllowFailures`도 확인할 수 있습니다. 디스패치한 배치 수는 `queued.AssertBatchCount(n)`으로 확인하고, 하나도 디스패치하지 않았는지는 `queued.AssertNothingBatched()`로 검증합니다.

<!-- When you want to assert on the jobs inside a batch without indexing into `batch.Jobs` or unwrapping chains by hand, use `AssertBatchedJob` or `AssertBatchedJobTimes`. These assertions search every dispatched batch and flatten any chains inside a batch: -->
`batch.Jobs`에 인덱스로 접근하거나 체인을 직접 풀지 않고 배치 내의 잡을 검증하려면 `AssertBatchedJob` 또는 `AssertBatchedJobTimes`를 사용합니다. 이 검증은 디스패치된 모든 배치를 검색하고 배치 내의 모든 체인을 평탄화합니다:

```go
queued.AssertBatchedJob[jobs.ImportCsv]()
queued.AssertBatchedJobTimes[jobs.ImportCsv](3)

queued.AssertBatchedJob(func(job jobs.ImportCsv) bool {
	return job.From == 1 && job.To == 100
})
```

<!-- You may also call `BatchedJobs[T]()` to retrieve every batched job of a type in dispatch order. -->
`BatchedJobs[T]()`을 호출하여 특정 타입의 배치에 포함된 모든 잡을 디스패치 순서대로 가져올 수도 있습니다.

<!-- Because the fake doesn't run batch callbacks, you may test a callback by calling its method directly with `client.Context()`, building a `*queue.Batch` when the method takes one: -->
가짜 객체는 배치 콜백을 실행하지 않으므로, `client.Context()`로 콜백 메서드를 직접 호출하여 테스트할 수 있습니다. 메서드가 `*queue.Batch`를 받는다면 직접 만들어 전달합니다.

```go
batch := &queue.Batch{TotalJobs: 3}

if err := (jobs.ImportFinished{ImportID: 7}).Finally(client.Context(), batch); err != nil {
	t.Fatal(err)
}
```

<!-- To test a job that adds jobs to its batch or cancels it, pass `queuetest.InBatch()` to `client.Attempt`, then read the result's `AddedToBatch` or call `AssertBatchCancelled()`. For example, this test checks that [`SplitImport`](#adding-jobs-and-cancelling-batches) adds three jobs for an import of 300 rows, and that `ImportCsv` cancels its batch when its import has been deleted: -->
배치에 잡을 추가하거나 배치를 취소하는 잡을 테스트하려면 `client.Attempt`에 `queuetest.InBatch()`를 전달한 뒤, 결과의 `AddedToBatch`를 읽거나 `AssertBatchCancelled()`를 호출합니다. 예를 들어 다음 테스트는 [`SplitImport`](#adding-jobs-and-cancelling-batches)가 300행을 가져올 때 세 잡을 추가하는지, 그리고 가져오기 레코드가 삭제되면 `ImportCsv`가 자신의 배치를 취소하는지 확인합니다.

```go
// Import 7 has 300 rows...

result := client.Attempt(jobs.SplitImport{ImportID: 7}, queuetest.InBatch()).AssertSucceeded()

if len(result.AddedToBatch) != 3 {
	t.Fatalf("SplitImport added %d jobs, want 3", len(result.AddedToBatch))
}

client.Attempt(jobs.ImportCsv{ImportID: 404, From: 1, To: 100}, queuetest.InBatch()).
	AssertBatchCancelled()
```

<a name="testing-the-worker"></a>
<!-- ### Testing the worker -->
### Testing the worker

<!-- To test jobs end to end, run your migrations in the test database and send jobs to the `database` connection with `laraveltest.Queue`. Jobs then wait in the `jobs` table instead of running when they're dispatched, until the test runs the worker: -->
잡을 처음부터 끝까지 테스트하려면 테스트 데이터베이스에서 마이그레이션을 실행하고 `laraveltest.Queue`로 잡을 `database` 연결에 보냅니다. 그러면 디스패치할 때 실행되지 않고, 테스트가 워커를 실행할 때까지 `jobs` 테이블에서 기다립니다.

```go
func TestQueuedPodcastsAreProcessed(t *testing.T) {
	client := tests.New(t, laraveltest.Queue("database"))

	if _, err := queue.Dispatch(client.Context(), jobs.ProcessPodcast{PodcastID: 42}); err != nil {
		t.Fatal(err)
	}

	client.Command("queue:work --stop-when-empty").AssertSuccessful()
	client.AssertDatabaseCount("jobs", 0)
}
```
