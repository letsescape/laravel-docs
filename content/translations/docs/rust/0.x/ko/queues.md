<!-- # Queues -->
# Queues

- [Introduction](#introduction)
    - [Connections and queues](#connections-and-queues)
- [Configuration](#configuration)
    - [Queue cache store](#queue-cache-store)
    - [Drivers](#drivers)
    - [The jobs table](#the-jobs-table)
    - [Redis](#redis)
    - [Amazon SQS](#amazon-sqs)
    - [Laravel Cloud](#laravel-cloud)
    - [Defining your own connections](#defining-your-own-connections)
- [Creating jobs](#creating-jobs)
    - [Models in jobs](#models-in-jobs)
    - [Job names](#job-names)
- [Dispatching jobs](#dispatching-jobs)
    - [Connections, queues, and delays](#connections-queues-and-delays)
    - [Database transactions](#database-transactions)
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
    - [Retrying failed jobs](#retrying-failed-jobs)
    - [Deleting failed jobs](#deleting-failed-jobs)
    - [Clearing queues](#clearing-queues)
- [Events](#events)
- [Writing a driver](#writing-a-driver)
- [Testing](#testing)
    - [Faking the queue](#faking-the-queue)
    - [Testing a job](#testing-a-job)
    - [Testing chains](#testing-chains)
    - [Testing batches](#testing-batches)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- While building your web application, you may have work that takes too long to do while a user waits, such as transcoding an uploaded podcast or sending a batch of emails. Queues let you defer that work as a job, so your application responds right away while a separate queue worker process handles it in the background. -->
웹 애플리케이션을 만들다 보면 업로드한 팟캐스트를 트랜스코딩하거나 이메일을 일괄 전송하는 것처럼 사용자가 기다리는 동안 처리하기에는 오래 걸리는 작업이 있습니다. 큐를 사용하면 이를 잡으로 미뤄 별도의 큐 워커 프로세스가 백그라운드에서 처리하는 동안 애플리케이션은 즉시 응답할 수 있습니다.

<!-- Laravel provides a unified queueing API across database, Redis, Amazon SQS, and Laravel Cloud managed queues. Each job is a struct with an async `handle` method that runs when a worker picks it up via `laravel queue:work`. -->
Laravel은 데이터베이스, Redis, Amazon SQS, Laravel Cloud 관리형 큐에 통일된 큐 API를 제공합니다. 각 잡은 비동기 `handle` 메서드가 있는 구조체이며 `laravel queue:work`로 워커가 가져오면 실행됩니다.

<!-- For lightweight work that does not need to survive a restart, [`task::background`](tasks.md#managed-background-work) runs in the current process without a queue. To queue an event listener, use [queued listeners](events.md#queued-listeners). -->
재시작 후 유지할 필요가 없는 가벼운 작업은 [`task::background`](tasks.md#managed-background-work)로 큐 없이 현재 프로세스에서 실행합니다. 이벤트 리스너를 큐에 넣으려면 [queued listeners](events.md#queued-listeners)를 사용하세요.

<a name="connections-and-queues"></a>
<!-- ### Connections and queues -->
### Connections and queues

<!-- Before you dispatch a job, it's important to know the difference between connections and queues. A connection is a backend that keeps jobs (like your database or a Redis server). A queue is a named list of jobs on a connection, and a connection may have any number of them. -->
작업을 디스패치하기 전에 커넥션과 큐의 차이를 이해하는 것이 중요합니다. 커넥션은 작업을 보관하는 백엔드(예: 데이터베이스 또는 Redis 서버)입니다. 큐는 커넥션에 있는 이름이 지정된 작업 목록이며, 하나의 커넥션에는 개수 제한 없이 큐를 둘 수 있습니다.

<!-- When you dispatch a job without specifying a queue, it's pushed onto the connection's `default` queue. Using separate queues lets you prioritize work. For example, you may push urgent jobs onto a `high` queue and instruct your worker to process them first: -->
큐를 지정하지 않고 작업을 디스패치하면 해당 커넥션의 `default` 큐에 추가됩니다. 큐를 분리하면 작업의 우선순위를 정할 수 있습니다. 예를 들어, 긴급한 작업을 `high` 큐에 추가하고 워커가 해당 작업을 먼저 처리하도록 지시할 수 있습니다:

```shell
laravel queue:work --queue=high,default
```

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel uses the `database` queue connection and stores queued jobs in a `jobs` table on your default database connection. You can choose a different connection or customize the defaults through your environment variables: -->
Laravel은 기본적으로 `database` 큐 연결을 사용하고 기본 데이터베이스 연결의 `jobs` 테이블에 큐에 넣은 잡을 저장합니다. 환경 변수로 다른 연결을 선택하거나 기본값을 바꿀 수 있습니다.

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `QUEUE_CONNECTION` | The default connection | `database` |
| `DB_QUEUE_CONNECTION`, `DB_QUEUE_TABLE`, `DB_QUEUE` | The `database` connection's database connection, table, and default queue | The default database connection, `jobs`, and `default` |
| `REDIS_QUEUE_CONNECTION`, `REDIS_QUEUE` | The `redis` connection's Redis connection and default queue | `default` and `default` |
| `DB_QUEUE_FAILED_CONNECTION`, `DB_QUEUE_FAILED_TABLE` | Where [failed jobs](#failed-jobs) are stored | The default database connection and `failed_jobs` |
-->
| 변수 | 설정 항목 | 기본값 |
| --- | --- | --- |
| `QUEUE_CONNECTION` | 기본 연결 | `database` |
| `DB_QUEUE_CONNECTION`, `DB_QUEUE_TABLE`, `DB_QUEUE` | `database` 연결의 데이터베이스 연결, 테이블 및 기본 큐 | 기본 데이터베이스 연결, `jobs` 및 `default` |
| `REDIS_QUEUE_CONNECTION`, `REDIS_QUEUE` | `redis` 연결의 Redis 연결 및 기본 큐 | `default` 및 `default` |
| `DB_QUEUE_FAILED_CONNECTION`, `DB_QUEUE_FAILED_TABLE` | [failed jobs](#failed-jobs)이(가) 저장되는 위치 | 기본 데이터베이스 연결 및 `failed_jobs` |

<!-- The [Amazon SQS](#amazon-sqs) and [Laravel Cloud](#laravel-cloud) connections have their own environment variables. -->
[Amazon SQS](#amazon-sqs) 및 [Laravel Cloud](#laravel-cloud) 연결에는 별도의 환경 변수가 있습니다.

<a name="queue-cache-store"></a>
<!-- ### Queue cache store -->
### Queue cache store

<!-- Laravel uses your default [cache store](cache.md) for worker signals, job error counts, unique job locks, and debounce state. If your application keeps a separate cache for each tenant, you may choose a shared store for queues without changing your application's default: -->
Laravel은 워커 신호, 잡 오류 횟수, 고유 잡 잠금 및 디바운스 상태에 기본 [cache store](cache.md)를 사용합니다. 애플리케이션이 테넌트마다 별도의 캐시를 유지한다면 애플리케이션의 기본 설정을 변경하지 않고 큐에 사용할 공유 스토어를 선택할 수 있습니다.

```rust
laravel::Application::configure().with_services(|app| {
    app.queue().use_cache("redis");
});
```

<!-- Use the same store on every server that dispatches or processes jobs. If tenants share a store, include the tenant ID in `unique_id` and `debounce_id` when jobs should be independent across tenants. -->
잡을 디스패치하거나 처리하는 모든 서버에서 동일한 스토어를 사용합니다. 테넌트가 스토어를 공유하고 잡이 테넌트별로 독립적이어야 한다면 `unique_id`와 `debounce_id`에 테넌트 ID를 포함합니다.

<a name="drivers"></a>
<!-- ### Drivers -->
### Drivers

<!-- Laravel includes several built-in queue drivers: -->
Laravel은 여러 내장 큐 드라이버를 제공합니다.

<!--
| Driver | Behavior |
| --- | --- |
| `database` | Stores jobs in a [table](#the-jobs-table) on one of your [database connections](database.md) |
| `redis` | Stores jobs in [Redis](#redis). Requires the `redis` feature |
| `sqs` | Pushes jobs to [Amazon SQS](#amazon-sqs) queues. Requires the `sqs` feature |
| `cloud` | Pushes jobs to [Laravel Cloud's managed queues](#laravel-cloud). Requires the `sqs` feature |
| `sync` | Runs each job immediately in the current process and returns any error from dispatch |
| `discard` | Discards dispatched jobs without running them |
-->
| 드라이버 | 동작 |
| --- | --- |
| `database` | [database connections](database.md) 중 하나의 [table](#the-jobs-table)에 작업을 저장합니다 |
| `redis` | 작업을 [Redis](#redis)에 저장합니다. `redis` 기능이 필요합니다 |
| `sqs` | 작업을 [Amazon SQS](#amazon-sqs) 큐에 푸시합니다. `sqs` 기능이 필요합니다 |
| `cloud` | 작업을 [Laravel Cloud's managed queues](#laravel-cloud)에 푸시합니다. `sqs` 기능이 필요합니다 |
| `sync` | 현재 프로세스에서 각 작업을 즉시 실행하고 디스패치 중 발생한 모든 오류를 반환합니다 |
| `discard` | 디스패치된 작업을 실행하지 않고 폐기합니다 |

<!-- The `sync` driver is useful during local development when you don't want to run a separate worker, and Laravel uses it by default in tests. To disable queued work entirely, set `QUEUE_CONNECTION=discard`. -->
`sync` 드라이버는 별도 워커를 실행하고 싶지 않은 로컬 개발에 유용하며 Laravel은 테스트에서 기본적으로 사용합니다. 큐 작업을 완전히 비활성화하려면 `QUEUE_CONNECTION=discard`를 설정하세요.

<a name="the-jobs-table"></a>
<!-- ### The jobs table -->
### The jobs table

<!-- The `database` driver stores queued jobs in a `jobs` table and moves permanently [failed jobs](#failed-jobs) to a `failed_jobs` table so you can inspect and retry them later. New applications create both tables, along with the [job batch](#job-batches) tables, in their `create_jobs_table` migration, which holds only the `queue::tables!` macro: -->
`database` 드라이버는 큐에 넣은 잡을 `jobs` 테이블에 저장하고 영구적으로 실패한 [failed jobs](#failed-jobs)를 `failed_jobs` 테이블로 옮겨 나중에 확인하고 재시도할 수 있게 합니다. 새 애플리케이션은 `queue::tables!` 매크로만 있는 `create_jobs_table` 마이그레이션에서 두 테이블과 [job batch](#job-batches) 테이블을 생성합니다.

```rust
// database/migrations/0001_01_01_000002_create_jobs_table.rs
laravel::queue::tables!();
```

<!-- Run your migrations before dispatching jobs: -->
잡을 디스패치하기 전에 마이그레이션을 실행하세요.

```shell
laravel migrate
```

<!-- If you customize `DB_QUEUE_TABLE` or `DB_QUEUE_FAILED_TABLE`, replace the macro with the migration it stands for and change the table names to match: -->
`DB_QUEUE_TABLE` 또는 `DB_QUEUE_FAILED_TABLE`을 사용자 지정하는 경우, 매크로를 해당 매크로가 나타내는 마이그레이션으로 대체하고 테이블 이름을 그에 맞게 변경합니다:

```rust
// database/migrations/0001_01_01_000002_create_jobs_table.rs
use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("jobs", |table| {
            table.id();
            table.string("queue");
            table.long_text("payload");
            table.integer("attempts").default(0);
            table.timestamp("reserved_at").nullable();
            table.timestamp("available_at");
            table.timestamp("created_at");

            table.index(["queue", "id"]);
        })
        .await?;

    tx.schema()
        .create("failed_jobs", |table| {
            table.id();
            table.string("job_id").length(36).unique();
            table.string("connection");
            table.string("queue");
            table.long_text("payload");
            table.long_text("error");
            table.timestamp("failed_at");

            table.index(["connection", "queue", "failed_at"]);
        })
        .await?;

    tx.schema()
        .create("job_batches", |table| {
            table.string("id").length(36).primary();
            table.string("name").nullable();
            table.integer("total_jobs");
            table.integer("pending_jobs");
            table.integer("failed_jobs");
            table.long_text("options");
            table.timestamp("created_at");
            table.timestamp("cancelled_at").nullable();
            table.timestamp("finished_at").nullable();
        })
        .await?;

    tx.schema()
        .create("job_batch_jobs", |table| {
            table.string("batch_id").length(36);
            table.string("job_id").length(36);
            table.string("status").length(16);

            table.primary(["batch_id", "job_id"]);
        })
        .await
}
```

<!-- Permanently failed jobs are written to `failed_jobs` regardless of which queue driver you use, except on [Laravel Cloud](#laravel-cloud), where managed queues store failed jobs in the Laravel Cloud dashboard so you can inspect, retry, or delete them there instead. If you prefer to discard failed jobs instead of storing them, set `queue.failed` to `FailedJobs::Discard` in [your queue configuration](#defining-your-own-connections): -->
사용하는 큐 드라이버와 관계없이 영구적으로 실패한 잡은 `failed_jobs`에 기록합니다. 예외는 [Laravel Cloud](#laravel-cloud)로, 관리형 큐가 실패한 잡을 Laravel Cloud 대시보드에 저장해 그곳에서 확인, 재시도, 삭제할 수 있습니다. 실패한 잡을 저장하지 않고 버리려면 [your queue configuration](#defining-your-own-connections)에서 `queue.failed`를 `FailedJobs::Discard`로 설정하세요.

```rust
use laravel::config::queue::FailedJobs;

queue.failed = FailedJobs::Discard;
```

<a name="redis"></a>
<!-- ### Redis -->
### Redis

<!-- To store queued jobs in Redis, enable Laravel's `redis` Cargo feature: -->
큐에 등록된 잡을 Redis에 저장하려면 Laravel의 `redis` Cargo 기능을 활성화합니다:

```shell
cargo add laravel-rust --features redis
```

<!-- Then configure a [Redis connection](redis.md) and set `QUEUE_CONNECTION=redis` in your `.env` file. -->
그런 다음 [Redis connection](redis.md)을 설정하고 `.env` 파일에 `QUEUE_CONNECTION=redis`를 지정합니다.

<!-- Store queued jobs in a separate Redis database from your [cache](cache.md), since flushing the cache clears every key in that database. By default, the `default` Redis connection uses database 0 and the `cache` connection uses database 1. If your `REDIS_URL` specifies a database number, both connections share it, so you should configure a dedicated Redis connection for queues. Because Laravel does not prefix queue keys, separate applications should use their own Redis servers. -->
캐시를 비우면 해당 데이터베이스의 모든 키가 삭제되므로 큐 잡은 [cache](cache.md)와 별도 Redis 데이터베이스에 저장하세요. 기본적으로 `default` Redis 연결은 데이터베이스 0을, `cache` 연결은 데이터베이스 1을 사용합니다. `REDIS_URL`에 데이터베이스 번호를 지정하면 두 연결이 공유하므로 큐 전용 Redis 연결을 구성해야 합니다. Laravel은 큐 키에 접두사를 붙이지 않으므로 애플리케이션마다 별도 Redis 서버를 사용해야 합니다.

<a name="blocking"></a>
<!-- #### Blocking -->
#### Blocking

<!-- By default, an idle worker sleeps for `--sleep` seconds before polling for new jobs. With `block_for`, the worker instead blocks on Redis for up to that duration and claims a job the moment one is pushed. Configure `block_for` in [your queue configuration](#defining-your-own-connections): -->
기본적으로 유휴 워커는 새 잡을 폴링하기 전에 `--sleep`초 동안 대기합니다. `block_for`를 사용하면 해당 기간 동안 Redis에서 블로킹하며 새 잡이 들어오는 즉시 가져옵니다. [your queue configuration](#defining-your-own-connections)에서 `block_for`를 설정하세요.

```rust
use laravel::config::queue::RedisQueue;

queue.add_connection("redis", RedisQueue::from_env(env).block_for(5.seconds()));
```

<!-- `block_for` is not supported on a Redis Cluster. -->
Redis Cluster에서는 `block_for`를 지원하지 않습니다.

<a name="amazon-sqs"></a>
<!-- ### Amazon SQS -->
### Amazon SQS

<!-- To use [Amazon SQS](https://aws.amazon.com/sqs/) for your queues, enable Laravel's `sqs` Cargo feature: -->
큐에 [Amazon SQS](https://aws.amazon.com/sqs/)를 사용하려면 Laravel의 `sqs` Cargo 기능을 활성화합니다:

```shell
cargo add laravel-rust --features sqs
```

<!-- Then set `QUEUE_CONNECTION=sqs` in your `.env` file. You can configure the `sqs` connection using these environment variables: -->
그런 다음 `.env` 파일에 `QUEUE_CONNECTION=sqs`를 지정합니다. 다음 환경 변수로 `sqs` 연결을 설정할 수 있습니다:

<!--
| Variable | Description | Default |
| --- | --- | --- |
| `SQS_REGION` | The AWS region for your queues | `AWS_DEFAULT_REGION`, then the region the AWS SDK finds (for example, `AWS_REGION`) |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | AWS credentials | Credentials resolved by the AWS SDK, such as a container's IAM role |
| `SQS_PREFIX` | Base URL for your queues (`https://sqs.us-east-1.amazonaws.com/123456789012`) | Look up each queue's URL by name |
| `SQS_SUFFIX` | Suffix appended to every queue name (like `-production`) | None |
| `SQS_QUEUE` | The connection's default queue | `default` |
| `AWS_ENDPOINT_URL_SQS` | Custom SQS endpoint (for example, a local emulator) | AWS's endpoint for the region |
| `SQS_OVERFLOW_ENABLED`, `SQS_OVERFLOW_STORE` | Stores payloads that exceed SQS limits in a cache store | Off, using the default cache store |
-->
| 변수 | 설명 | 기본값 |
| --- | --- | --- |
| `SQS_REGION` | 큐의 AWS 리전 | `AWS_DEFAULT_REGION`, 그다음 AWS SDK가 찾은 리전(예: `AWS_REGION`) |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | AWS 자격 증명 | 컨테이너의 IAM 역할 등 AWS SDK가 확인한 자격 증명 |
| `SQS_PREFIX` | 큐의 기본 URL(`https://sqs.us-east-1.amazonaws.com/123456789012`) | 각 큐의 URL을 이름으로 조회 |
| `SQS_SUFFIX` | 모든 큐 이름에 추가되는 접미사(예: `-production`) | 없음 |
| `SQS_QUEUE` | 연결의 기본 큐 | `default` |
| `AWS_ENDPOINT_URL_SQS` | 사용자 지정 SQS 엔드포인트(예: 로컬 에뮬레이터) | 해당 리전의 AWS 엔드포인트 |
| `SQS_OVERFLOW_ENABLED`, `SQS_OVERFLOW_STORE` | SQS 제한을 초과하는 페이로드를 캐시 스토어에 저장 | 비활성화, 기본 캐시 스토어 사용 |

<!-- Each queue name maps directly to an SQS queue. With the prefix and suffix above, the `emails` queue resolves to `https://sqs.us-east-1.amazonaws.com/123456789012/emails-production`. Because Laravel does not create SQS queues automatically, create them in AWS first. To enable long polling so idle workers wait for new jobs efficiently, configure each queue's receive message wait time in AWS up to 20 seconds. -->
각 큐 이름은 SQS 큐에 직접 매핑됩니다. 위의 접두사와 접미사를 사용하면 `emails` 큐는 `https://sqs.us-east-1.amazonaws.com/123456789012/emails-production`로 해석됩니다. Laravel은 SQS 큐를 자동으로 생성하지 않으므로 먼저 AWS에서 큐를 생성하세요. 유휴 워커가 새 작업을 효율적으로 기다리도록 롱 폴링을 활성화하려면 AWS에서 각 큐의 메시지 수신 대기 시간을 최대 20초로 설정하세요.

<!-- You may dispatch jobs with delays longer than SQS's 15-minute limit; Laravel holds them until they are due. Because failed jobs from SQS are written to the [`failed_jobs` table](#the-jobs-table), the `sqs` driver requires a database feature unless you discard failed jobs. -->
SQS의 15분 제한보다 긴 지연을 지정해 잡을 디스패치할 수 있습니다. Laravel은 실행 시점까지 보관합니다. SQS의 실패한 잡은 [`failed_jobs` table](#the-jobs-table)에 기록하므로 실패한 잡을 버리지 않는 한 `sqs` 드라이버에는 데이터베이스 기능이 필요합니다.

<a name="fifo-queues"></a>
<!-- #### FIFO queues -->
#### FIFO queues

<!-- Any queue name ending in `.fifo` is treated as an SQS FIFO queue, processing jobs within each message group one at a time in dispatch order. When `SQS_SUFFIX` is set, Laravel inserts it before `.fifo`, so `orders.fifo` becomes `orders-production.fifo`. Use `on_group` to assign a message group; jobs dispatched without one share a single group: -->
`.fifo`로 끝나는 큐 이름은 SQS FIFO 큐로 취급하며 각 메시지 그룹 안에서 디스패치 순서대로 한 번에 잡 하나를 처리합니다. `SQS_SUFFIX`를 설정하면 Laravel은 `.fifo` 앞에 삽입하므로 `orders.fifo`는 `orders-production.fifo`가 됩니다. `on_group`으로 메시지 그룹을 지정하세요. 그룹 없이 디스패치한 잡은 단일 그룹을 공유합니다.

```rust
use laravel::prelude::*;

pub async fn ship(Params(order_id): Params<i64>) -> laravel::Result<Redirect> {
    let order = Order::find_or_fail(order_id).await?;

    ShipOrder { order_id }
        .dispatch()
        .on_queue("orders.fifo")
        .on_group(format!("customer-{}", order.customer_id))
        .await?;

    Ok(Redirect::back())
}
```

<!-- SQS FIFO queues drop any job whose deduplication ID matches another job dispatched within the last five minutes. By default, Laravel generates a unique ID for each dispatch so duplicate dispatches run separately. To deduplicate jobs instead, pass your own `deduplication_id`: -->
SQS FIFO 큐는 중복 제거 ID가 최근 5분 이내 디스패치한 다른 잡과 일치하는 잡을 버립니다. 기본적으로 Laravel은 디스패치마다 고유 ID를 생성하므로 중복 디스패치도 각각 실행됩니다. 중복을 제거하려면 직접 `deduplication_id`를 전달하세요.

```rust
ShipOrder { order_id }
    .dispatch()
    .on_queue("orders.fifo")
    .deduplication_id(format!("ship-order-{order_id}"))
    .await?;
```

<!-- SQS FIFO queues do not support per-message delays, so dispatch delayed jobs to a standard queue. -->
SQS FIFO 큐는 메시지별 지연을 지원하지 않으므로 지연 잡은 표준 큐로 디스패치하세요.

<a name="large-payloads"></a>
<!-- #### Large payloads -->
#### Large payloads

<!-- SQS messages are limited to 1 MiB, and dispatching a larger job returns an error. To support larger payloads, set `SQS_OVERFLOW_ENABLED=true`. Oversized payloads are then stored in your [cache](cache.md) store while the SQS message carries only the cache key. Set `SQS_OVERFLOW_STORE` to choose a specific store, or omit it to use your default store. Make sure you use a shared cache store like `database` or `redis` so all workers can read the payload. -->
SQS 메시지는 1 MiB로 제한되며, 이보다 큰 작업을 디스패치하면 오류가 반환됩니다. 더 큰 페이로드를 지원하려면 `SQS_OVERFLOW_ENABLED=true`을 설정하세요. 그러면 크기 제한을 초과하는 페이로드는 [cache](cache.md) 저장소에 저장되고 SQS 메시지에는 캐시 키만 담깁니다. 특정 저장소를 선택하려면 `SQS_OVERFLOW_STORE`을 설정하고, 기본 저장소를 사용하려면 생략하세요. 모든 워커가 페이로드를 읽을 수 있도록 `database` 또는 `redis` 같은 공유 캐시 저장소를 사용해야 합니다.

<a name="laravel-cloud"></a>
<!-- ### Laravel Cloud -->
### Laravel Cloud

<!-- On [Laravel Cloud](https://cloud.laravel.com), managed queues provide fully managed, auto-scaling queue infrastructure with zero AWS setup. Because managed queues scale automatically to absorb sudden bursts of jobs, you don't need to provision SQS queues, manage IAM credentials, or size queue servers yourself. Applications with managed queues receive a preconfigured `cloud` connection automatically; enable the `sqs` feature and set `QUEUE_CONNECTION=cloud` to use it as your default connection. -->
[Laravel Cloud](https://cloud.laravel.com)의 관리형 큐는 AWS 설정 없이 완전 관리형 자동 확장 큐 인프라를 제공합니다. 잡이 갑자기 늘어도 자동 확장하므로 SQS 큐 프로비저닝, IAM 인증 정보 관리, 큐 서버 용량 산정을 직접 할 필요가 없습니다. 관리형 큐를 사용하는 애플리케이션은 미리 구성된 `cloud` 연결을 자동으로 받습니다. 기본 연결로 사용하려면 `sqs` 기능을 활성화하고 `QUEUE_CONNECTION=cloud`를 설정하세요.

<!-- Managed queues are backed by SQS, so they support all [`sqs` driver](#amazon-sqs) features, including [FIFO queues](#fifo-queues) and [large payloads](#large-payloads). You can enable payload overflow from Laravel Cloud's queue settings or with `CLOUD_QUEUE_OVERFLOW_ENABLED` and `CLOUD_QUEUE_OVERFLOW_STORE`. The Laravel Cloud dashboard tracks each job's progress and stores permanently failed jobs instead of writing them to your `failed_jobs` table, allowing you to inspect, retry, or delete failed jobs directly from the dashboard. -->
관리형 큐는 SQS를 기반으로 하므로 [FIFO queues](#fifo-queues), [large payloads](#large-payloads)를 포함한 모든 [`sqs` driver](#amazon-sqs) 기능을 지원합니다. Laravel Cloud 큐 설정이나 `CLOUD_QUEUE_OVERFLOW_ENABLED`, `CLOUD_QUEUE_OVERFLOW_STORE`로 페이로드 초과 처리를 활성화할 수 있습니다. Laravel Cloud 대시보드는 각 잡의 진행 상황을 추적하고 영구적으로 실패한 잡을 `failed_jobs` 테이블 대신 저장하므로 대시보드에서 바로 확인, 재시도, 삭제할 수 있습니다.

<a name="defining-your-own-connections"></a>
<!-- ### Defining your own connections -->
### Defining your own connections

<!-- When you need an additional connection (for example, a `reports` connection that stores its jobs in a `report_jobs` table on the `reporting` database connection), create a `src/config/queue.rs` [configuration file](configuration.md#config-files). Start from `Queue::from_env` to inherit the default connections and add your own. Multiple connections may share the same driver with different settings: -->
추가 연결이 필요한 경우(예를 들어, `reporting` 데이터베이스 연결의 `report_jobs` 테이블에 작업을 저장하는 `reports` 연결), `src/config/queue.rs` [configuration file](configuration.md#config-files)을 생성하세요. 기본 연결을 상속하고 자체 연결을 추가하려면 `Queue::from_env`에서 시작하세요. 여러 연결이 서로 다른 설정으로 동일한 드라이버를 공유할 수 있습니다:

```rust
// src/config/queue.rs
use laravel::config::queue::{DatabaseQueue, Queue};
use laravel::config::{self, Env};

#[config::section]
fn queue(env: &Env) -> Queue {
    let mut queue = Queue::from_env(env);

    queue.add_connection(
        "reports",
        DatabaseQueue::new()
            .connection("reporting")
            .table("report_jobs")
            .queue("reports"),
    );

    queue
}
```

<!-- Then add the file to `src/config/mod.rs`: -->
그런 다음 파일을 `src/config/mod.rs`에 추가하세요.

```rust
mod queue;
```

<!-- You may then dispatch jobs to the connection by name, as [Connections, queues, and delays](#connections-queues-and-delays) shows. -->
이후 [Connections, queues, and delays](#connections-queues-and-delays)에 나온 것처럼 이름으로 연결에 잡을 디스패치할 수 있습니다.

<a name="creating-jobs"></a>
<!-- ## Creating jobs -->
## Creating jobs

<!-- A job is a struct that derives `Queueable`, paired with a `#[job]` impl containing its `handle` method. You can place jobs in any module (like `src/jobs/`); Laravel discovers them automatically, so there is nothing to register. -->
작업은 `Queueable`를 derive하는 구조체이며, `handle` 메서드가 포함된 `#[job]` impl과 쌍을 이룹니다. 작업은 어떤 모듈(예: `src/jobs/`)에든 배치할 수 있습니다. Laravel이 자동으로 검색하므로 등록할 필요가 없습니다.

<!-- For example, consider a podcast publishing application that processes each uploaded episode before publishing it. This job receives a podcast's ID and loads the `Podcast` model when it runs: -->
예를 들어, 업로드된 각 에피소드를 게시하기 전에 처리하는 팟캐스트 게시 애플리케이션을 생각해 보세요. 이 작업은 팟캐스트의 ID를 받아 실행 시 `Podcast` 모델을 로드합니다:

```rust
// src/jobs/process_podcast.rs
use laravel::queue::{Queueable, job};

use crate::models::Podcast;

#[derive(Queueable)]
pub struct ProcessPodcast {
    pub podcast_id: i64,
}

#[job]
impl ProcessPodcast {
    async fn handle(self) -> laravel::Result<()> {
        let podcast = Podcast::find_or_fail(self.podcast_id).await?;

        // Process the uploaded podcast...

        Ok(())
    }
}
```

<!-- Because queued jobs are serialized until a worker executes them, a job should carry plain data or [models](#models-in-jobs) rather than database connections or open file handles. -->
큐에 넣은 잡은 워커가 실행할 때까지 직렬화되므로 데이터베이스 연결이나 열린 파일 핸들 대신 일반 데이터나 [models](#models-in-jobs)를 담아야 합니다.

<!-- `handle` consumes `self` and returns `()` or `laravel::Result<()>`. Alongside `self`, it may accept [services](container.md) via `Inject<T>`, [config sections](configuration.md#your-own-config-sections) via `Section<T>`, and the current [`&Attempt`](#inside-a-job) in any order: -->
`handle`은 `self`를 소비하고 `()` 또는 `laravel::Result<()>`를 반환합니다. `self` 외에도 `Inject<T>`를 통한 [services](container.md), `Section<T>`를 통한 [config sections](configuration.md#your-own-config-sections), 현재 [`&Attempt`](#inside-a-job)를 순서에 관계없이 받을 수 있습니다.

```rust
use laravel::container::Inject;
use laravel::queue::job;

use crate::models::Podcast;
use crate::services::AudioProcessor;

#[job]
impl ProcessPodcast {
    async fn handle(self, processor: Inject<AudioProcessor>) -> laravel::Result<()> {
        let podcast = Podcast::find_or_fail(self.podcast_id).await?;

        processor.process(&podcast).await?;

        Ok(())
    }
}
```

<!-- Each job executes in a fresh [application context](context.md), so helpers like `config`, `resolve`, URL generation, and `once` all work, though there is no HTTP request or session. Laravel propagates any [context values](context.md#adding-to-the-context) present at dispatch time, such as the active tenant, into the job's execution context. -->
각 잡은 새로운 [application context](context.md)에서 실행되므로 HTTP 요청과 세션은 없지만 `config`, `resolve`, URL 생성, `once` 같은 헬퍼가 모두 작동합니다. Laravel은 디스패치 시 존재한 활성 테넌트 등의 [context values](context.md#adding-to-the-context)를 잡 실행 컨텍스트로 전파합니다.

<a name="models-in-jobs"></a>
<!-- ### Models in jobs -->
### Models in jobs

<!-- Instead of storing an ID and loading the record yourself, a job may store models directly as fields. When dispatched, Laravel serializes only each model's primary key. Before `handle` runs, the worker reloads the model from the database so your job always works with fresh data: -->
ID를 저장하고 직접 레코드를 불러오는 대신 잡 필드에 모델을 직접 저장할 수 있습니다. 디스패치할 때 Laravel은 각 모델의 기본 키만 직렬화합니다. 워커는 `handle` 실행 전에 모델을 데이터베이스에서 다시 불러오므로 항상 최신 데이터로 작업합니다.

```rust
// src/jobs/process_podcast.rs
use laravel::queue::{Queueable, job};

use crate::models::Podcast;

#[derive(Queueable)]
pub struct ProcessPodcast {
    pub podcast: Podcast,
}

#[job]
impl ProcessPodcast {
    async fn handle(self) -> laravel::Result<()> {
        // Process self.podcast...

        Ok(())
    }
}
```

<!-- Pass the model directly when dispatching (`ProcessPodcast { podcast }.dispatch().await?`). `Option<Podcast>` and `Vec<Podcast>` fields also store keys and reload the models when the job runs. Relationships are not serialized, so load any relationships `handle` needs, for example `self.podcast.load(Podcast::episodes).await?`. -->
디스패치할 때 모델을 직접 전달하세요(`ProcessPodcast { podcast }.dispatch().await?`). `Option<Podcast>` 및 `Vec<Podcast>` 필드도 키를 저장하고 작업 실행 시 모델을 다시 로드합니다. 관계는 직렬화되지 않으므로 `handle`에 필요한 관계는 직접 로드하세요. 예를 들면 `self.podcast.load(Podcast::episodes).await?`입니다.

<!-- If a model's row no longer exists when the job runs, the worker deletes the job without running it. For example, there's no reason to process a podcast that its author has since deleted, and retrying the job couldn't bring the record back anyway. The worker logs each job it deletes this way at the `info` level, naming the missing model and its keys, and the [`JobProcessed`](#events) event for the job reports the `MissingModels` outcome. For a `Vec<Podcast>` field, the worker leaves out the deleted records and runs the job with the remaining models. -->
작업 실행 시 모델의 행이 더 이상 존재하지 않으면 워커는 작업을 실행하지 않고 삭제합니다. 예를 들어, 작성자가 이미 삭제한 팟캐스트를 처리할 이유는 없으며, 작업을 재시도해도 레코드를 복원할 수는 없습니다. 워커는 이 방식으로 삭제하는 각 작업을 `info` 수준으로 로깅하면서 누락된 모델과 해당 키를 명시하고, 해당 작업의 [`JobProcessed`](#events) 이벤트는 `MissingModels` 결과를 보고합니다. `Vec<Podcast>` 필드의 경우 워커는 삭제된 레코드를 제외하고 나머지 모델로 작업을 실행합니다.

<!-- When the deleted job is part of a [chain](#job-chains), the rest of the chain doesn't run, and the [chain's `catch` callback](#chain-failures) isn't called, since no job failed. In a [batch](#job-batches), the job and the rest of its chain count as skipped, so the batch can still finish and run its `then` callbacks. -->
삭제된 작업이 [chain](#job-chains)의 일부인 경우 체인의 나머지 작업은 실행되지 않으며, 실패한 작업이 없으므로 [chain's `catch` callback](#chain-failures)도 호출되지 않습니다. [batch](#job-batches)에서는 해당 작업과 체인의 나머지 작업을 건너뛴 것으로 집계하므로 배치는 여전히 완료되어 `then` 콜백을 실행할 수 있습니다.

<!-- If a deleted record means something went wrong (for example, a payment job whose invoice should never disappear, or a chain that must undo its earlier steps in `catch`), add `fail_when_missing_models` to fail the job permanently with a `MissingModels` error instead: -->
레코드가 삭제되었다는 것이 문제가 발생했음을 의미한다면(예를 들어, 청구서가 절대 사라져서는 안 되는 결제 작업이나 `catch`에서 이전 단계를 되돌려야 하는 체인), `fail_when_missing_models`을 추가하여 대신 `MissingModels` 오류와 함께 작업을 영구적으로 실패 처리하세요:

```rust
#[job(fail_when_missing_models)]
impl ChargeInvoice {
    // ...
}
```

<!-- Even when using `fail_when_missing_models`, the failed job's `failed` hook does not run, since the worker can't load the job's models to pass to it. -->
`fail_when_missing_models`를 사용해도 워커가 전달할 잡 모델을 불러올 수 없으므로 실패한 잡의 `failed` 훅은 실행되지 않습니다.

<a name="job-names"></a>
<!-- ### Job names -->
### Job names

<!-- Laravel records each job's name in the queue payload and resolves the job type by that name when a worker executes it. By default, the name is the type's module path (`app::jobs::ProcessPodcast`). If you rename or move the struct, jobs already sitting on the queue will fail to resolve. To keep a job's identifier stable across refactors, assign an explicit name: -->
Laravel은 각 작업의 이름을 큐 페이로드에 기록하고, 워커가 작업을 실행할 때 해당 이름으로 작업 타입을 찾습니다. 기본적으로 이름은 타입의 모듈 경로(`app::jobs::ProcessPodcast`)입니다. 구조체의 이름을 바꾸거나 위치를 옮기면 이미 큐에 있는 작업의 타입을 찾을 수 없게 됩니다. 리팩터링 후에도 작업 식별자를 안정적으로 유지하려면 이름을 명시적으로 지정하세요:

```rust
#[job(name = "podcasts.process")]
impl ProcessPodcast {
    // ...
}
```

<!-- Jobs already on the queue retain the fields they were serialized with. When adding a new field, annotate it with `#[serde(default)]` so previously queued jobs still deserialize. When renaming a field, preserve the previous name with `#[serde(alias = "...")]`: -->
이미 큐에 있는 잡은 직렬화 당시의 필드를 유지합니다. 새 필드를 추가할 때는 이전 잡도 역직렬화되도록 `#[serde(default)]`를 붙이세요. 필드 이름을 바꿀 때는 `#[serde(alias = "...")]`로 이전 이름을 보존하세요.

```rust
#[derive(Queueable)]
pub struct TranscribeEpisode {
    #[serde(alias = "podcast_id")]
    pub episode_id: i64,
    #[serde(default)]
    pub include_timestamps: bool,
}
```

<!-- If you add a new model field to a job struct, wrap it in `Option` or `Vec` when using `#[serde(default)]`, since models themselves do not have a default value. -->
잡 구조체에 새 모델 필드를 추가하면서 `#[serde(default)]`를 사용한다면 모델 자체에는 기본값이 없으므로 `Option`이나 `Vec`으로 감싸세요.

<a name="dispatching-jobs"></a>
<!-- ## Dispatching jobs -->
## Dispatching jobs

<!-- Once you've defined a job, dispatch it by calling the `dispatch` method generated by `#[job]` and awaiting it. By default, awaiting pushes the job onto your default queue connection. This handler creates a podcast and queues it for background processing: -->
잡을 정의했다면 `#[job]`이 생성한 `dispatch` 메서드를 호출하고 await하여 디스패치합니다. 기본적으로 await하면 기본 큐 연결에 잡을 넣습니다. 다음 핸들러는 팟캐스트를 생성하고 백그라운드 처리를 위해 큐에 넣습니다.

```rust
use laravel::model::create;
use laravel::prelude::*;

use crate::jobs::ProcessPodcast;

#[laravel::input]
#[validate(anyone)]
pub struct NewPodcast {
    #[validate(required, max_length(255))]
    title: String,
}

pub async fn store(Valid(form): Valid<NewPodcast>) -> laravel::Result<Redirect> {
    let podcast = create!(Podcast { title: &form.title }).await?;

    ProcessPodcast { podcast }.dispatch().await?;

    Ok(Redirect::to("/podcasts"))
}
```

<!-- Awaiting `dispatch` returns `Some(JobId)` when the job was pushed (or held for a database transaction to commit), matching the ID exposed by `attempt.id()` and the [failed jobs](#failed-jobs) commands, or `None` when a [unique job](#unique-jobs) already holds its lock. You may dispatch jobs from route handlers, console commands, scheduled tasks, event listeners, or other jobs. -->
`dispatch`를 await하면 잡이 큐에 추가되었거나 데이터베이스 트랜잭션의 커밋을 기다리도록 보류된 경우 `Some(JobId)`를 반환합니다. 이 값은 `attempt.id()`와 [failed jobs](#failed-jobs) 명령어에서 표시하는 ID와 일치합니다. [unique job](#unique-jobs)이 이미 락을 보유하고 있으면 `None`을 반환합니다. 라우트 핸들러, 콘솔 명령어, 예약된 작업, 이벤트 리스너 또는 다른 잡에서 잡을 디스패치할 수 있습니다.

<a name="connections-queues-and-delays"></a>
<!-- ### Connections, queues, and delays -->
### Connections, queues, and delays

<!-- Before awaiting a dispatch, you can specify a connection, choose a queue, or delay when the job becomes available: -->
디스패치를 await하기 전에 연결과 큐를 선택하거나 잡이 실행 가능해지는 시점을 지연할 수 있습니다.

```rust
ProcessPodcast { podcast }
    .dispatch()
    .on_connection("redis")
    .on_queue("podcasts")
    .delay(10.minutes())
    .await?;
```

<!-- `delay` accepts a duration span, a `Timestamp`, or a `ZonedDateTime`. The `sync` connection ignores delays and runs the job immediately. -->
`delay`는 기간, `Timestamp` 또는 `ZonedDateTime`를 받습니다. `sync` 연결은 지연을 무시하고 작업을 즉시 실행합니다.

<!-- To route every dispatch of a job to a specific queue by default, set the [`queue` option](#job-options) on the job itself (`#[job(queue = "podcasts")]`). Calling `on_queue` at dispatch time overrides that default. -->
작업을 디스패치할 때마다 기본적으로 특정 큐로 보내려면 작업 자체에 [`queue` option](#job-options)을 설정하세요(`#[job(queue = "podcasts")]`). 디스패치 시 `on_queue`를 호출하면 해당 기본값을 재정의합니다.

<a name="database-transactions"></a>
<!-- ### Database transactions -->
### Database transactions

<!-- When you dispatch a job inside a [database transaction](database.md#transactions), Laravel waits until the transaction commits before pushing the job onto the queue, and discards it if the transaction rolls back. This ensures a worker never attempts to process a job before its database records are visible: -->
[database transaction](database.md#transactions) 안에서 잡을 디스패치하면 Laravel은 트랜잭션 커밋까지 기다린 뒤 큐에 넣고 롤백되면 버립니다. 따라서 데이터베이스 레코드가 보이기 전에 워커가 잡을 처리하는 일이 없습니다.

```rust
use laravel::db;
use laravel::model::create;

db::transaction(async |_tx| {
    let podcast = create!(Podcast { title: &form.title }).await?;

    ProcessPodcast { podcast }.dispatch().await?;

    Ok(())
})
.await?;
```

<!-- Inside the transaction, `dispatch` returns the `JobId` immediately and pushes the job once the transaction commits. If pushing to the queue fails after commit, `db::transaction` returns that error while the database changes remain committed, as described in [after-commit work](database.md#after-commit-work-from-business-logic). In that case, retry dispatching the job rather than rerunning the transaction. -->
트랜잭션 안에서 `dispatch`는 즉시 `JobId`를 반환하고 커밋 후 잡을 넣습니다. 커밋 후 큐 추가가 실패하면 [after-commit work](database.md#after-commit-work-from-business-logic)에 설명된 대로 데이터베이스 변경은 커밋된 채로 `db::transaction`이 오류를 반환합니다. 이 경우 트랜잭션을 재실행하지 말고 잡 디스패치를 재시도하세요.

<!-- [Events](events.md#database-transactions) dispatched inside a transaction also wait until the transaction commits before running. -->
트랜잭션 안에서 디스패치한 [Events](events.md#database-transactions)도 커밋될 때까지 실행을 기다립니다.

<a name="synchronous-dispatching"></a>
<!-- ### Synchronous dispatching -->
### Synchronous dispatching

<!-- If you want to execute a job immediately within the current process instead of pushing it to a queue, call `dispatch_sync`: -->
큐에 넣지 않고 현재 프로세스에서 잡을 즉시 실행하려면 `dispatch_sync`를 호출하세요.

```rust
ProcessPodcast { podcast }.dispatch_sync().await?;
```

<!-- The job runs through its normal lifecycle, and `dispatch_sync` returns any error produced by `handle`. Unlike `dispatch`, it executes immediately even inside an open database transaction, so the job sees uncommitted writes from that transaction. -->
잡은 정상 수명 주기로 실행되며 `dispatch_sync`는 `handle`의 오류를 반환합니다. `dispatch`와 달리 열린 데이터베이스 트랜잭션 안에서도 즉시 실행하므로 해당 트랜잭션의 미커밋 쓰기를 볼 수 있습니다.

<a name="dispatching-jobs-in-bulk"></a>
<!-- ### Dispatching jobs in bulk -->
### Dispatching jobs in bulk

<!-- To enqueue many jobs at once, pass them to `queue::bulk`. Laravel sends them in as few backend requests as possible rather than pushing each job individually: -->
여러 잡을 한꺼번에 큐에 넣으려면 `queue::bulk`에 전달하세요. Laravel은 개별적으로 넣지 않고 가능한 적은 백엔드 요청으로 전송합니다.

```rust
use laravel::queue;

let subscriber_ids = Subscriber::query()
    .filter(Subscriber::podcast_id.eq(podcast.id))
    .pluck(Subscriber::id)
    .await?;

let jobs = subscriber_ids.into_iter().map(|subscriber_id| NotifySubscriber {
    podcast_id: podcast.id,
    subscriber_id,
});

queue::bulk(jobs).on_queue("notifications").await?;
```

<!-- `queue::bulk` accepts a single job, an iterator of jobs of the same type, or a tuple of jobs of different types, returning `Vec<Option<JobId>>` in order with `None` for any unique job skipped because its lock is held. If pushing fails partway through, earlier jobs in the batch may already be queued. When you need to track a group of jobs together or run callbacks once they complete, use a [job batch](#job-batches) instead. -->
`queue::bulk`는 단일 잡, 같은 타입의 잡을 담은 이터레이터 또는 서로 다른 타입의 잡을 담은 튜플을 받아 `Vec<Option<JobId>>`를 순서대로 반환합니다. 락이 보유 중이어서 건너뛴 고유 잡에는 `None`이 반환됩니다. 큐에 추가하는 도중 실패하면 배치의 앞선 잡은 이미 큐에 추가되었을 수 있습니다. 여러 잡을 함께 추적하거나 완료 후 콜백을 실행해야 한다면 대신 [job batch](#job-batches)를 사용하세요.

<a name="unique-jobs"></a>
<!-- ### Unique jobs -->
### Unique jobs

<!-- Sometimes you want to ensure that only one instance of a job is on the queue at any given time. Add `unique` to the `#[job]` attribute to prevent duplicate dispatches while an existing instance is waiting or running: -->
어느 시점에든 큐에 잡의 인스턴스가 하나만 존재하도록 보장해야 할 때가 있습니다. 기존 인스턴스가 대기 중이거나 실행 중일 때 중복 디스패치를 방지하려면 `#[job]` 속성에 `unique`를 추가하세요:

```rust
use laravel::queue::{Queueable, job};

#[derive(Queueable)]
pub struct UpdateSearchIndex;

#[job(unique)]
impl UpdateSearchIndex {
    async fn handle(self) {
        // Update the search index...
    }
}
```

<!-- While `UpdateSearchIndex` is queued or running, Laravel silently ignores additional dispatches across all connections and queues. The lock is released automatically once the job finishes or fails permanently. -->
`UpdateSearchIndex`가 큐에 있거나 실행 중인 동안 Laravel은 모든 연결과 큐에서 추가 디스패치를 알림 없이 무시합니다. 잡이 완료되거나 영구적으로 실패하면 락이 자동으로 해제됩니다.

<!--
> [!WARNING]
> Unique jobs rely on [atomic cache locks](cache.md#atomic-locks), so all dispatchers and workers must share the same [queue cache store](#queue-cache-store), such as `database` or `redis`.
-->
> [!WARNING]
> 고유 잡은 [atomic cache locks](cache.md#atomic-locks)에 의존하므로 모든 디스패처와 워커가 `database` 또는 `redis`와 같은 동일한 [queue cache store](#queue-cache-store)를 공유해야 합니다.

<a name="unique-id-and-lock-duration"></a>
<!-- #### Unique ID and lock duration -->
#### Unique ID and lock duration

<!-- By default, uniqueness applies to the job type as a whole. If you want to allow concurrent jobs for different records (for example, updating search indexes for different products at the same time), define a `unique_id` method returning any type that implements `Display`. You can also pass `unique_for` instead of `unique` to cap how long the lock is held: -->
기본적으로 고유성은 잡 타입 전체에 적용됩니다. 서로 다른 레코드에 대한 잡을 동시에 실행하려면(예를 들어 서로 다른 제품의 검색 인덱스를 동시에 업데이트하려면) `Display`를 구현하는 임의의 타입을 반환하는 `unique_id` 메서드를 정의하세요. 락이 유지되는 시간의 상한을 설정하려면 `unique` 대신 `unique_for`를 전달할 수도 있습니다:

```rust
use laravel::queue::{Queueable, job};

#[derive(Queueable)]
pub struct UpdateSearchIndex {
    pub product_id: i64,
}

#[job(unique_for = 1.hours())]
impl UpdateSearchIndex {
    fn unique_id(&self) -> i64 {
        self.product_id
    }

    async fn handle(self) {
        // Update the product's search index...
    }
}
```

<!-- With `unique_for = 1.hours()`, Laravel ignores duplicate dispatches for the same product until the job finishes, fails permanently, or an hour passes (including delays and retries). Setting a lock duration also prevents a lost or cleared job from holding the lock indefinitely. -->
`unique_for = 1.hours()`를 설정하면 Laravel은 잡이 완료되거나 영구적으로 실패하거나 한 시간이 지날 때까지 같은 제품에 대한 중복 디스패치를 무시합니다. 이 시간에는 지연과 재시도도 포함됩니다. 락 유지 시간을 설정하면 유실되거나 삭제된 잡이 락을 무기한 보유하는 것도 방지할 수 있습니다.

<!-- Jobs dispatched inside a [chain](#job-chains) release their lock before the next job in the chain is dispatched; if the next job's lock is already held, the remainder of the chain is skipped. Jobs in [batches](#job-batches) and direct `dispatch_sync` calls bypass uniqueness. If you want to keep the *latest* dispatch rather than the first, use a [debounced job](#debounced-jobs) instead. -->
[chain](#job-chains) 내에서 디스패치된 잡은 체인의 다음 잡이 디스패치되기 전에 락을 해제합니다. 다음 잡의 락이 이미 보유 중이면 체인의 나머지 부분을 건너뜁니다. [batches](#job-batches)의 잡과 직접 호출하는 `dispatch_sync`는 고유성 검사를 우회합니다. 첫 번째 디스패치가 아닌 *가장 최근* 디스패치를 유지하려면 대신 [debounced job](#debounced-jobs)을 사용하세요.

<a name="debounced-jobs"></a>
<!-- ### Debounced jobs -->
### Debounced jobs

<!-- When a job may be dispatched repeatedly in quick succession, you may only want the latest dispatch to execute. For example, if a post is edited three times in a few seconds, its search index only needs to be updated once. Configure `debounce_for` on `#[job]` and implement `debounce_id` to group dispatches that should supersede each other: -->
짧은 시간에 잡을 반복 디스패치한다면 마지막 디스패치만 실행하려 할 수 있습니다. 예를 들어 몇 초 사이에 게시물을 세 번 수정해도 검색 인덱스는 한 번만 갱신하면 됩니다. `#[job]`에 `debounce_for`를 설정하고 `debounce_id`를 구현해 서로 대체할 디스패치를 묶으세요.

```rust
use laravel::prelude::*;
use laravel::queue::{Queueable, job};

#[derive(Queueable)]
pub struct UpdateSearchIndex {
    pub post_id: i64,
}

#[job(debounce_for = 30.seconds())]
impl UpdateSearchIndex {
    fn debounce_id(&self) -> i64 {
        self.post_id
    }

    async fn handle(self) -> laravel::Result<()> {
        // Update the post's search index...

        Ok(())
    }
}
```

<!-- Each dispatch waits 30 seconds before becoming eligible to run. When its turn arrives, the worker discards it if a newer dispatch for the same post is still pending. `debounce_id` may return any type implementing `Display`; omitting it causes every dispatch of that job type to supersede earlier ones. -->
각 디스패치는 실행 가능해지기 전 30초 기다립니다. 차례가 되면 같은 게시물의 더 최근 디스패치가 대기 중일 경우 워커가 버립니다. `debounce_id`는 `Display` 구현 타입을 반환할 수 있으며 생략하면 해당 잡 타입의 모든 디스패치가 이전 것을 대체합니다.

<!-- If edits arrive continuously, each dispatch would reset the window indefinitely. To cap the total delay, set `max_wait`. Once the oldest pending dispatch reaches that age, the next dispatch runs immediately: -->
수정이 계속 들어오면 매 디스패치가 대기 시간을 끝없이 초기화합니다. 총 지연의 상한을 정하려면 `max_wait`를 설정하세요. 가장 오래된 대기 디스패치가 해당 시간에 도달하면 다음 디스패치를 즉시 실행합니다.

```rust
#[job(debounce_for = 30.seconds(), max_wait = 2.minutes())]
```

<!-- Laravel tracks debounce state in your [queue cache store](#queue-cache-store), so make sure you use a shared store such as `database` or `redis`. Because the `sync` connection executes jobs immediately, it does not debounce dispatches. -->
Laravel은 [queue cache store](#queue-cache-store)에서 디바운스 상태를 추적하므로 `database` 또는 `redis`와 같은 공유 스토어를 사용해야 합니다. `sync` 연결은 잡을 즉시 실행하므로 디스패치에 디바운스를 적용하지 않습니다.

<a name="job-options"></a>
<!-- ## Retries and timeouts -->
## Retries and timeouts

<!-- By default, a job that returns an error or panics is attempted once and not retried. You can configure retries, backoff delays, and execution timeouts on `#[job]`: -->
기본적으로 오류를 반환하거나 패닉이 발생한 잡은 한 번만 시도하고 재시도하지 않습니다. `#[job]`에서 재시도, 백오프 지연, 실행 타임아웃을 설정할 수 있습니다.

```rust
use laravel::prelude::*;
use laravel::queue::job;

#[job(
    queue = "podcasts",
    tries = 3,
    backoff = [10.seconds(), 1.minutes()],
    timeout = 2.minutes(),
)]
impl ProcessPodcast {
    // ...
}
```

<!-- With these options, a failing job waits 10 seconds before its second attempt and one minute before its third before failing permanently. When `backoff` is a list, each entry sets the wait before the corresponding retry, and the final duration repeats for any subsequent retries. -->
이 옵션을 사용하면 실패한 작업은 두 번째 시도 전에 10초, 세 번째 시도 전에 1분을 기다린 후 영구적으로 실패 처리됩니다. `backoff`이 목록이면 각 항목이 해당 재시도 전의 대기 시간을 설정하며, 이후 재시도에서는 마지막 대기 시간이 반복됩니다.

<!--
| Option | Description | Default |
| --- | --- | --- |
| `queue = "podcasts"` | Default queue when `on_queue` is not specified at dispatch | The connection's default queue |
| `tries = 3` | Maximum number of attempts, including releases | `1` |
| `backoff = 30.seconds()` | Wait before retrying, or a list like `[10.seconds(), 1.minutes()]` | No delay |
| `timeout = 2.minutes()` | Maximum duration for a single attempt | 60 seconds |
| `retry_for = 1.hours()` | Time window after dispatch during which the job may be retried, replacing `tries` | No limit |
| `max_errors = 3` | Maximum failed attempts before [stopping retries](#limiting-errors) | Governed by `tries` |
| `unique`, `unique_for` | Ignore duplicate dispatches of [unique jobs](#unique-jobs) | Accept duplicates |
| `debounce_for`, `max_wait` | Deduplication window for [debounced jobs](#debounced-jobs) | Not debounced |
| `name = "podcasts.process"` | Stable [job name](#job-names) stored in the queue payload | The type's path |
| `fail_when_missing_models` | Fails the job when [a model row is missing](#models-in-jobs) | Deletes the job |
-->
| 옵션 | 설명 | 기본값 |
| --- | --- | --- |
| `queue = "podcasts"` | 디스패치할 때 `on_queue`를 지정하지 않은 경우 사용할 기본 큐 | 연결의 기본 큐 |
| `tries = 3` | 잡을 큐로 돌려보낸 경우도 포함한 최대 시도 횟수 | `1` |
| `backoff = 30.seconds()` | 재시도 전 대기 시간 또는 `[10.seconds(), 1.minutes()]`와 같은 목록 | 지연 없음 |
| `timeout = 2.minutes()` | 단일 시도의 최대 실행 시간 | 60초 |
| `retry_for = 1.hours()` | `tries`를 대체하며, 디스패치 후 잡을 재시도할 수 있는 시간 범위 | 제한 없음 |
| `max_errors = 3` | [stopping retries](#limiting-errors) 전까지 허용되는 최대 실패 횟수 | `tries`에 따라 결정 |
| `unique`, `unique_for` | [unique jobs](#unique-jobs)의 중복 디스패치 무시 | 중복 허용 |
| `debounce_for`, `max_wait` | [debounced jobs](#debounced-jobs)의 중복 제거 시간 범위 | 디바운스하지 않음 |
| `name = "podcasts.process"` | 큐 페이로드에 저장되는 안정적인 [job name](#job-names) | 타입의 경로 |
| `fail_when_missing_models` | 모델의 행이 없으면([a model row is missing](#models-in-jobs)) 잡을 실패 처리 | 잡 삭제 |

<!-- Job options are attached to the job type, so updating them applies to jobs already sitting on the queue once you deploy the new code. -->
잡 옵션은 잡 타입에 연결되므로 새 코드를 배포하면 변경 사항이 이미 큐에 있는 잡에도 적용됩니다.

<!-- When a job exceeds its `timeout`, the worker cancels it at its next `.await` point and fails the attempt with a `JobTimedOut` error. Because Rust futures can only be cancelled at `.await` points, move CPU-bound or blocking work into [`task::spawn_blocking`](tasks.md#blocking-work). -->
잡이 `timeout`을 초과하면 워커는 다음 `.await` 지점에서 취소하고 `JobTimedOut` 오류로 시도를 실패시킵니다. Rust future는 `.await` 지점에서만 취소할 수 있으므로 CPU 중심 또는 블로킹 작업은 [`task::spawn_blocking`](tasks.md#blocking-work)으로 옮기세요.

<!-- When an attempt fails and the job will be retried, the worker logs the error as a warning. Once a job fails permanently, the worker records it in the [failed jobs table](#failed-jobs), invokes its [`failed` hook](#handling-failures), and reports the error through your [error handler](errors.md#reporting-errors). A job with a `retry_for` fails permanently as soon as its window would end before its next attempt, and the failed job keeps that attempt's error. -->
시도가 실패했지만 재시도할 예정이면 워커는 오류를 경고로 기록합니다. 잡이 영구 실패하면 [failed jobs table](#failed-jobs)에 기록하고 [`failed` hook](#handling-failures)을 호출하며 [error handler](errors.md#reporting-errors)로 오류를 보고합니다. `retry_for`가 있는 잡은 다음 시도 전에 기간이 끝나게 되면 즉시 영구 실패하고 해당 시도의 오류를 보관합니다.

<a name="limiting-errors"></a>
<!-- ### Limiting errors -->
### Limiting errors

<!-- A job that [releases itself](#releasing-deleting-and-failing) repeatedly (like one waiting on an external rate limit) may need many attempts while still failing quickly if unexpected errors occur. Pair `retry_for` with `max_errors` so the job can keep releasing within the time window while failing permanently after a set number of errors: -->
[releases itself](#releasing-deleting-and-failing)을 반복하는 작업(예: 외부 요청 제한이 풀리기를 기다리는 작업)은 여러 번의 시도가 필요할 수 있지만, 예상치 못한 오류가 발생하면 빠르게 실패해야 할 수도 있습니다. `retry_for`과 `max_errors`를 함께 사용하면 작업이 지정된 시간 동안 계속 큐로 반환될 수 있으면서도, 정해진 횟수만큼 오류가 발생하면 영구적으로 실패하도록 할 수 있습니다:

```rust
#[job(retry_for = 1.hours(), max_errors = 3)]
impl SyncContacts {
    // ...
}
```

<!-- Workers track error counts in your [queue cache store](#queue-cache-store), so use a shared store like `database` or `redis`. -->
워커는 [queue cache store](#queue-cache-store)에서 오류 횟수를 추적하므로 `database` 또는 `redis`와 같은 공유 스토어를 사용합니다.

<a name="inside-a-job"></a>
<!-- ## Inside a job -->
## Inside a job

<!-- A job's `handle` method may accept an `&Attempt` to inspect the current execution. `number()` returns the 1-based attempt count, and `id()` returns the job's `JobId`: -->
잡의 `handle` 메서드는 현재 실행을 확인하기 위해 `&Attempt`를 받을 수 있습니다. `number()`는 1부터 시작하는 시도 횟수, `id()`는 잡의 `JobId`를 반환합니다.

```rust
use laravel::queue::{Attempt, job};

#[job(tries = 3)]
impl ProcessPodcast {
    async fn handle(self, attempt: &Attempt) -> laravel::Result<()> {
        tracing::info!(id = %attempt.id(), run = attempt.number(), "processing podcast");

        // ...

        Ok(())
    }
}
```

<!-- You can also inspect the current job's metadata with `name()`, `connection()`, and `queue()`. -->
`name()`, `connection()`, `queue()`로 현재 잡의 메타데이터도 확인할 수 있습니다.

<a name="releasing-deleting-and-failing"></a>
<!-- ### Releasing, deleting, and failing -->
### Releasing, deleting, and failing

<!-- `Attempt` also lets a job control its own lifecycle. For example, this job deletes itself if its podcast was archived, and releases itself back onto the queue if the audio upload is still in progress: -->
`Attempt`를 사용하면 잡이 자신의 수명 주기를 제어할 수도 있습니다. 예를 들어 다음 잡은 팟캐스트가 보관 처리되면 자신을 삭제하고, 오디오 업로드가 진행 중이면 큐로 돌아갑니다.

```rust
use laravel::prelude::*;
use laravel::queue::{Attempt, job};

#[job(retry_for = 1.hours())]
impl ProcessPodcast {
    async fn handle(self, attempt: &Attempt) -> laravel::Result<()> {
        if self.podcast.archived {
            attempt.delete();
            return Ok(());
        }

        if !self.podcast.uploaded {
            attempt.release(30.seconds());
            return Ok(());
        }

        // Process the uploaded podcast...

        Ok(())
    }
}
```

<!--
- `release(delay)` pushes the job back onto its queue to run again after the given delay. Releases count toward `tries`, so jobs that release frequently should use `retry_for` instead, as shown in [Limiting errors](#limiting-errors).
- `delete()` removes the job from the queue without retrying it.
- `fail(error)` fails the job permanently without further retries.
-->
- `release(delay)`는 주어진 지연 후 다시 실행하도록 잡을 큐로 돌려보냅니다. 큐로 반환하는 경우도 `tries`에 포함되므로 자주 반환되는 잡은 [Limiting errors](#limiting-errors)처럼 `retry_for`를 사용해야 합니다.
- `delete()`는 재시도 없이 큐에서 잡을 제거합니다.
- `fail(error)`는 추가 재시도 없이 잡을 영구 실패시킵니다.

<!-- These instructions take effect when `handle` returns `Ok(())`. If `handle` returns an error, the attempt fails even if you called `release`. The one exception is a [rate limit](rate-limiting.md#outside-a-request) error: returning `TooManyAttempts` automatically releases the job back onto the queue until the rate limit allows it to run. -->
이 지시는 `handle`이 `Ok(())`를 반환할 때 적용됩니다. `handle`이 오류를 반환하면 `release`를 호출했어도 실패합니다. 유일한 예외는 [rate limit](rate-limiting.md#outside-a-request) 오류입니다. `TooManyAttempts`를 반환하면 요청 제한이 실행을 허용할 때까지 자동으로 잡을 큐로 돌려보냅니다.

<a name="handling-failures"></a>
<!-- ### Handling failures -->
### Handling failures

<!-- When a job fails permanently, you may want to notify the user or clean up partial work. Add an async `failed` method alongside `handle` that accepts `&laravel::Error` along with any of the same injected arguments `handle` accepts: -->
잡이 영구 실패했을 때 사용자에게 알리거나 일부 처리 결과를 정리하고 싶을 수 있습니다. `handle` 옆에 `&laravel::Error`와 `handle`이 받는 것과 같은 주입 인수를 받는 비동기 `failed` 메서드를 추가하세요.

```rust
use laravel::model::update;
use laravel::queue::job;

#[job(tries = 3)]
impl ProcessPodcast {
    async fn handle(self) -> laravel::Result<()> {
        // Process the uploaded podcast...

        Ok(())
    }

    async fn failed(self, error: &laravel::Error) -> laravel::Result<()> {
        let mut podcast = self.podcast;

        update!(podcast { failure: Some(error.to_string()) }).await?;

        Ok(())
    }
}
```

<!-- `failed` receives a fresh instance deserialized from the stored payload, with any model fields reloaded, so in-memory mutations made during `handle` are not carried over. -->
`failed`는 저장된 페이로드를 역직렬화하고 모델 필드를 다시 불러온 새 인스턴스를 받으므로 `handle` 중 메모리에서 변경한 내용은 이어지지 않습니다.

<a name="job-middleware"></a>
<!-- ## Job middleware -->
## Job middleware

<!-- When multiple jobs share the same guard or rate-limiting logic, such as staying within a mail provider's sending limit or skipping unverified users, extract it into job middleware instead of repeating it in every `handle` method. To stop a job from overlapping with itself, build a middleware around a [cache lock](cache.md#atomic-locks). -->
메일 프로바이더의 전송 한도를 지키거나 미인증 사용자를 건너뛰는 것처럼 여러 잡이 같은 가드나 요청 제한 로직을 공유한다면 매번 `handle`에 반복하지 않고 잡 미들웨어로 추출하세요. 같은 잡의 중복 실행을 막으려면 [cache lock](cache.md#atomic-locks)을 사용하는 미들웨어를 만드세요.

<a name="defining-middleware"></a>
<!-- ### Defining middleware -->
### Defining middleware

<!-- Job middleware is an async function annotated with `#[middleware]` from `laravel::queue`. It receives `next` representing the remainder of the pipeline and returns `laravel::Result<()>`. For example, this middleware [rate limits](rate-limiting.md#outside-a-request) mail jobs to 14 per second across all workers, releasing any job over the limit back onto the queue until capacity is available: -->
잡 미들웨어는 `laravel::queue`의 `#[middleware]`를 붙인 비동기 함수입니다. 나머지 파이프라인을 나타내는 `next`를 받고 `laravel::Result<()>`를 반환합니다. 다음 예제는 모든 워커에서 메일 잡을 초당 14개로 [rate limits](rate-limiting.md#outside-a-request)하고 한도를 넘는 잡은 여유가 생길 때까지 큐로 돌려보냅니다.

```rust
use laravel::queue::{Next, middleware};
use laravel::rate_limit::{self, Limit};

#[middleware]
pub async fn mail_rate_limit(next: Next) -> laravel::Result<()> {
    rate_limit::attempt("mail", Limit::per_second(14)).await??;

    next.run().await
}
```

<!-- `next.run()` executes the rest of the pipeline and returns its result, allowing your job middleware to run code before and after `handle`, or skip it altogether. Before `next`, a middleware function may accept any injected parameters that `handle` accepts, including `&Attempt` to release, delete, or fail the job. -->
`next.run()`은 파이프라인의 나머지 부분을 실행하고 그 결과를 반환하므로, 작업 미들웨어에서 `handle` 실행 전후에 코드를 실행하거나 실행을 아예 건너뛸 수 있습니다. 미들웨어 함수는 `next` 앞에 `handle`이 받는 모든 주입 매개변수를 받을 수 있으며, 여기에는 작업을 큐로 반환하거나 삭제하거나 실패 처리하기 위한 `&Attempt`도 포함됩니다.

<!-- To pass data from the job into a middleware function (like a user ID), declare those parameters after `next`. Parameters before `next` are injected by Laravel, while parameters after `next` become arguments you pass when [assigning the middleware to a job](#assigning-middleware-to-jobs), for example `skip_unverified_users(self.user_id)`. For example, this middleware deletes the job when the user has not verified their email address: -->
작업의 데이터(예: 사용자 ID)를 미들웨어 함수에 전달하려면 해당 매개변수를 `next` 뒤에 선언하세요. `next` 앞의 매개변수는 Laravel이 주입하고, `next` 뒤의 매개변수는 [assigning the middleware to a job](#assigning-middleware-to-jobs) 시 전달하는 인수가 됩니다. 예를 들면 `skip_unverified_users(self.user_id)`와 같습니다. 예를 들어, 다음 미들웨어는 사용자가 이메일 주소를 인증하지 않은 경우 작업을 삭제합니다:

```rust
use laravel::queue::{Attempt, Next, middleware};

use crate::models::User;

#[middleware]
pub async fn skip_unverified_users(
    attempt: &Attempt,
    next: Next,
    user_id: i64,
) -> laravel::Result<()> {
    let verified = User::find(user_id)
        .await?
        .is_some_and(|user| user.email_verified_at.is_some());

    if !verified {
        attempt.delete();
        return Ok(());
    }

    next.run().await
}
```

<!-- Middleware can also intercept errors returned by the job. For example, this middleware releases the job back onto the queue when `handle` fails rather than failing the attempt: -->
미들웨어는 잡이 반환한 오류를 가로챌 수도 있습니다. 예를 들어 다음 미들웨어는 `handle` 실패 시 시도를 실패시키지 않고 잡을 큐로 돌려보냅니다.

```rust
#[middleware]
pub async fn release_on_error(attempt: &Attempt, next: Next) -> laravel::Result<()> {
    if let Err(error) = next.run().await {
        tracing::warn!(%error, "releasing the job after an error");
        attempt.release(1.minutes());
    }

    Ok(())
}
```

<a name="assigning-middleware-to-jobs"></a>
<!-- ### Assigning middleware to jobs -->
### Assigning middleware to jobs

<!-- To attach middleware to a job, add a `middleware` method to its `#[job]` impl taking `&self` and returning a single middleware or a tuple of them. Pass any job-specific parameters in order: -->
잡에 미들웨어를 붙이려면 `#[job]` impl에 `&self`를 받고 단일 미들웨어나 튜플을 반환하는 `middleware` 메서드를 추가하세요. 잡별 파라미터는 순서대로 전달합니다.

```rust
use laravel::queue::{IntoMiddleware, job};

#[job(retry_for = 1.hours())]
impl SendNewsletter {
    fn middleware(&self) -> impl IntoMiddleware {
        (skip_unverified_users(self.user_id), mail_rate_limit)
    }

    async fn handle(self) -> laravel::Result<()> {
        // Send the newsletter...

        Ok(())
    }
}
```

<!-- Job middleware executes in the order listed, so here `skip_unverified_users` runs first, wrapping `mail_rate_limit`, which wraps `handle`. -->
잡 미들웨어는 나열한 순서대로 실행하므로 여기서는 `skip_unverified_users`가 먼저 실행되어 `mail_rate_limit`을 감싸고, 그 안에서 `handle`을 실행합니다.

<!-- To apply a middleware only when a condition is met, wrap it in an `Option`; Laravel skips any `None` entries: -->
조건을 만족할 때만 미들웨어를 적용하려면 `Option`으로 감싸세요. Laravel은 `None` 항목을 건너뜁니다.

```rust
fn middleware(&self) -> impl IntoMiddleware {
    (
        skip_unverified_users(self.user_id),
        self.retry_errors.then_some(release_on_error),
    )
}
```

<!-- To share a set of middleware across multiple jobs, return a `MiddlewareGroup` from a helper function and return it from each job's `middleware` method: -->
여러 잡에서 미들웨어 묶음을 공유하려면 헬퍼 함수가 `MiddlewareGroup`을 반환하도록 하고 각 잡의 `middleware` 메서드에서 반환하세요.

```rust
use laravel::queue::{IntoMiddleware, MiddlewareGroup, job};

pub fn mail() -> MiddlewareGroup {
    MiddlewareGroup::new().with(mail_rate_limit).with(release_on_error)
}

#[job]
impl SendNewsletter {
    fn middleware(&self) -> impl IntoMiddleware {
        mail()
    }

    async fn handle(self) -> laravel::Result<()> {
        // Send the newsletter...

        Ok(())
    }
}
```

<!-- A job's [`timeout`](#job-options) applies to its middleware and `handle` method together. Middleware runs wherever the job executes, including on the `sync` connection and in [test attempts](#testing-a-job). -->
잡의 [`timeout`](#job-options)은 미들웨어와 `handle` 메서드를 합친 전체에 적용됩니다. 미들웨어는 `sync` 연결이나 [test attempts](#testing-a-job)를 포함하여 잡이 실행되는 모든 곳에서 실행됩니다.

<a name="job-chains"></a>
<!-- ## Job chains -->
## Job chains

<!-- Job chaining lets you specify a sequence of jobs that run one after another. Each job is dispatched only after the previous job succeeds; if any job fails, the remaining jobs in the chain will not run. Pass the jobs to `queue::chain` as a tuple and await it: -->
잡 체이닝은 하나씩 차례로 실행할 잡 순서를 지정합니다. 각 잡은 이전 잡이 성공한 후에만 디스패치하며 하나라도 실패하면 나머지 잡은 실행하지 않습니다. `queue::chain`에 튜플로 전달하고 await하세요.

```rust
use laravel::prelude::*;
use laravel::queue;

use crate::models::Podcast;

pub async fn publish(podcast: Podcast) -> laravel::Result<Redirect> {
    queue::chain((
        ProcessPodcast { podcast: podcast.clone() },
        OptimizePodcast { podcast_id: podcast.id },
        ReleasePodcast { podcast_id: podcast.id },
    ))
    .await?;

    Ok(Redirect::back())
}
```

<!-- `queue::chain` also accepts a single job or an iterator of jobs of the same type, and you can append more jobs with `then` when constructing a chain dynamically: -->
`queue::chain`은 단일 잡이나 같은 타입 잡의 이터레이터도 받습니다. 체인을 동적으로 구성할 때 `then`으로 잡을 추가할 수 있습니다.

```rust
let mut chain = queue::chain(ProcessPodcast { podcast: podcast.clone() });

if !podcast.transcribed {
    chain = chain.then(TranscribePodcast { podcast_id: podcast.id });
}

chain.then(ReleasePodcast { podcast_id: podcast.id }).await?;
```

<!-- Each job retains its configured [options](#job-options), so it is retried on its own before the chain continues. A job that [releases itself](#releasing-deleting-and-failing) pauses the chain until it succeeds, while a job that deletes itself lets the chain continue. A job deleted because [a model's row is gone](#models-in-jobs) ends the chain without running subsequent jobs. -->
각 잡은 설정된 [options](#job-options)를 유지하므로 체인이 진행되기 전에 자체적으로 재시도합니다. [releases itself](#releasing-deleting-and-failing)하는 잡은 성공할 때까지 체인을 멈추며 자신을 삭제하는 잡은 계속 진행하게 합니다. [a model's row is gone](#models-in-jobs)으로 삭제한 잡은 이후 잡을 실행하지 않고 체인을 끝냅니다.

<!-- By default, each job in the chain uses its own connection and queue. To send every job in the chain to the same connection or queue, call `on_connection` and `on_queue`. Calling `delay` delays the first job in the chain: -->
기본적으로 체인의 각 잡은 자신의 연결과 큐를 사용합니다. 모두 같은 연결이나 큐로 보내려면 `on_connection`과 `on_queue`를 호출하세요. `delay`를 호출하면 체인의 첫 잡이 지연됩니다.

```rust
queue::chain((
    ProcessPodcast { podcast: podcast.clone() },
    OptimizePodcast { podcast_id: podcast.id },
))
.on_connection("redis")
.on_queue("podcasts")
.await?;
```

<!--
> [!NOTE]
> Design each job in a chain to be idempotent. If a job succeeds but the worker fails to enqueue the next job in the chain, the worker will retry the completed job.
-->
> [!NOTE]
> 체인의 각 작업이 멱등성을 갖도록 설계하세요. 작업이 성공했지만 워커가 체인의 다음 작업을 큐에 넣지 못한 경우, 워커는 완료된 작업을 재시도합니다.

<a name="adding-jobs-to-the-chain"></a>
<!-- ### Adding jobs to the chain -->
### Adding jobs to the chain

<!-- A running job can add more jobs to its active chain through [`&Attempt`](#inside-a-job). `prepend_to_chain` inserts one or more jobs to run immediately next, while `append_to_chain` adds them to the end of the chain: -->
실행 중인 잡은 [`&Attempt`](#inside-a-job)를 통해 자신의 체인에 잡을 추가할 수 있습니다. `prepend_to_chain`은 바로 다음에 실행할 잡을 하나 이상 삽입하고 `append_to_chain`은 끝에 추가합니다.

```rust
use laravel::queue::{Attempt, job};

#[job]
impl ProcessPodcast {
    async fn handle(self, attempt: &Attempt) -> laravel::Result<()> {
        // ...

        // Run next...
        attempt.prepend_to_chain(TranscribePodcast { podcast_id: self.podcast.id });

        // Run at the end of the chain...
        attempt.append_to_chain((
            NotifyHosts { podcast_id: self.podcast.id },
            UpdatePodcastFeed { podcast_id: self.podcast.id },
        ));

        Ok(())
    }
}
```

<!-- Both methods accept a single job, a tuple of jobs of different types, or an iterator of jobs of the same type. When you pass multiple jobs to `prepend_to_chain`, they run in the order listed before any remaining jobs in the chain. Added jobs are only enqueued if the current job succeeds or deletes itself. If the current job wasn't part of a chain, adding jobs starts a new chain. -->
두 메서드는 단일 잡, 다른 타입 잡의 튜플, 같은 타입 잡의 이터레이터를 받습니다. `prepend_to_chain`에 여러 잡을 전달하면 체인의 남은 잡보다 먼저 나열된 순서대로 실행합니다. 추가한 잡은 현재 잡이 성공하거나 자신을 삭제해야 큐에 들어갑니다. 현재 잡이 체인에 속하지 않았다면 새 체인이 시작됩니다.

<a name="chain-failures"></a>
<!-- ### Chain failures -->
### Chain failures

<!-- When a job in a chain fails permanently, the remaining jobs do not run. To react to a chain failure, register a callback with `catch`: -->
체인의 잡이 영구 실패하면 나머지는 실행되지 않습니다. 실패에 대응하려면 `catch`로 콜백을 등록하세요.

```rust
queue::chain((
    ProcessPodcast { podcast: podcast.clone() },
    OptimizePodcast { podcast_id: podcast.id },
))
.catch(PodcastFailed { podcast_id: podcast.id })
.await?;
```

<!-- Like a job, a callback is a struct deriving `Queueable` so Laravel can store it alongside the chain. Annotate its `impl` with `#[callback]` and implement an async `catch` method that receives the failing error: -->
콜백도 잡처럼 Laravel이 체인과 함께 저장하도록 `Queueable`을 파생한 구조체입니다. `impl`에 `#[callback]`을 붙이고 실패 오류를 받는 비동기 `catch` 메서드를 구현하세요.

```rust
use laravel::model::update;
use laravel::queue::{Queueable, callback};

use crate::models::Podcast;

#[derive(Queueable)]
pub struct PodcastFailed {
    pub podcast_id: i64,
}

#[callback]
impl PodcastFailed {
    async fn catch(self, error: &laravel::Error) -> laravel::Result<()> {
        let mut podcast = Podcast::find_or_fail(self.podcast_id).await?;

        update!(podcast { failure: Some(error.to_string()) }).await?;

        Ok(())
    }
}
```

<!-- The worker invokes `catch` immediately, before running the failed job's [`failed` hook](#handling-failures). Because callbacks run inline rather than as queued jobs, they are not retried; any error they return is reported to your error handler. If one of a callback's model rows has been deleted, the worker skips the callback, unless you add `fail_when_missing_models` to its `#[callback]` attribute to report a `MissingModels` error instead. For long-running or retryable cleanup, dispatch a job from the callback instead. -->
워커는 실패한 잡의 [`failed` hook](#handling-failures) 전에 `catch`를 즉시 호출합니다. 콜백은 큐 잡이 아니라 인라인으로 실행하므로 재시도하지 않으며 오류는 오류 핸들러에 보고합니다. 콜백의 모델 행이 삭제되면 건너뜁니다. 대신 `MissingModels` 오류를 보고하려면 `#[callback]`에 `fail_when_missing_models`를 추가하세요. 오래 걸리거나 재시도 가능한 정리는 콜백에서 잡을 디스패치하세요.

<!-- If you later [retry the failed job](#failed-jobs) and it succeeds, the chain resumes with the remaining jobs. -->
나중에 [retry the failed job](#failed-jobs)으로 실패한 잡을 재시도해 성공하면 나머지 잡부터 체인을 재개합니다.

<a name="job-batches"></a>
<!-- ## Job batches -->
## Job batches

<!-- Laravel's job batching lets you execute a group of jobs in parallel and then run callbacks once the entire batch has completed. For example, if a user uploads a CSV file of 300 contacts, you can split the import into three jobs of 100 rows each, process them concurrently across your workers, and mark the import complete once all three finish. -->
Laravel의 잡 배치는 잡 그룹을 병렬 실행하고 전체 배치 완료 후 콜백을 실행합니다. 예를 들어 사용자가 연락처 300개의 CSV를 올리면 100행씩 세 잡으로 나눠 워커에서 동시에 처리한 후 모두 끝나면 가져오기를 완료 처리할 수 있습니다.

<!-- Pass the jobs to `queue::batch` and await it. Here, `ImportCsv` is a job that imports a slice of rows: -->
잡을 `queue::batch`에 전달하고 await하세요. 여기서 `ImportCsv`는 일부 행을 가져오는 잡입니다.

```rust
use laravel::prelude::*;
use laravel::queue;

pub async fn start(Params(import_id): Params<i64>) -> laravel::Result<Redirect> {
    let batch_id = queue::batch([
        ImportCsv { import_id, rows: 1..=100 },
        ImportCsv { import_id, rows: 101..=200 },
        ImportCsv { import_id, rows: 201..=300 },
    ])
    .name("Import CSV")
    .then(ImportFinished { import_id })
    .catch(ImportFinished { import_id })
    .await?;

    Ok(Redirect::to(format!("/imports/{import_id}/batches/{batch_id}")))
}
```

<!-- `queue::batch` accepts an iterator of jobs of the same type or a tuple of jobs of different types. Awaiting dispatches every job and returns the batch's `BatchId`, which you can use to [inspect its progress](#inspecting-batches). Jobs in a batch may finish in any order. Call `on_connection` and `on_queue` to route every job in the batch to a specific connection and queue. -->
`queue::batch`는 같은 타입 잡의 이터레이터나 다른 타입 잡의 튜플을 받습니다. await하면 모든 잡을 디스패치하고 [inspect its progress](#inspecting-batches)에 사용할 `BatchId`를 반환합니다. 배치 잡은 어떤 순서로든 완료될 수 있습니다. 모두 특정 연결과 큐로 보내려면 `on_connection`과 `on_queue`를 호출하세요.

<a name="the-batches-tables"></a>
<!-- ### The batches tables -->
### The batches tables

<!-- Laravel tracks batch progress in two database tables, `job_batches` and `job_batch_jobs`. Your application's `create_jobs_table` migration creates them alongside the [jobs table](#the-jobs-table), so run your migrations before dispatching your first batch. -->
Laravel은 `job_batches`와 `job_batch_jobs` 두 테이블로 배치 진행 상황을 추적합니다. `create_jobs_table` 마이그레이션이 [jobs table](#the-jobs-table)과 함께 생성하므로 첫 배치를 디스패치하기 전에 마이그레이션을 실행하세요.

<!-- Batch records are stored on your default database connection regardless of which queue driver runs the jobs. -->
배치 레코드는 잡을 실행하는 큐 드라이버와 관계없이 기본 데이터베이스 연결에 저장됩니다.

<a name="batch-callbacks"></a>
<!-- ### Batch callbacks -->
### Batch callbacks

<!-- You can register [callbacks](#chain-failures) for three points in a batch's lifecycle. The worker invokes the matching method on your callback: -->
배치 수명 주기의 세 시점에 [callbacks](#chain-failures)를 등록할 수 있습니다. 워커가 콜백의 해당 메서드를 호출합니다.

<!--
| Method | Invoked when | Optional arguments |
| --- | --- | --- |
| `then` | Every job in the batch succeeds | `&Batch` |
| `catch` | The first job in the batch fails permanently | `&Batch` and `&laravel::Error` |
| `finally` | Every job has finished, whether it succeeded, failed, or was skipped | `&Batch` |
-->
| 메서드 | 호출 시점 | 선택적 인수 |
| --- | --- | --- |
| `then` | 배치의 모든 작업이 성공했을 때 | `&Batch` |
| `catch` | 배치에서 첫 번째 작업이 영구적으로 실패할 때 | `&Batch` 및 `&laravel::Error` |
| `finally` | 성공, 실패 또는 건너뛰기 여부와 관계없이 모든 작업이 종료되었을 때 | `&Batch` |

<!-- For example, this callback marks the `Import` model complete or records the failure reason: -->
예를 들어 다음 콜백은 `Import` 모델을 완료 처리하거나 실패 이유를 기록합니다.

```rust
use laravel::model::update;
use laravel::queue::{Queueable, callback};

use crate::models::Import;

#[derive(Queueable)]
pub struct ImportFinished {
    pub import_id: i64,
}

#[callback]
impl ImportFinished {
    async fn then(self) -> laravel::Result<()> {
        let mut import = Import::find_or_fail(self.import_id).await?;

        update!(import { completed: true }).await?;

        Ok(())
    }

    async fn catch(self, error: &laravel::Error) -> laravel::Result<()> {
        let mut import = Import::find_or_fail(self.import_id).await?;

        update!(import { failure: Some(error.to_string()) }).await?;

        Ok(())
    }
}
```

<!-- The `&Batch` parameter reflects the batch's state at the moment the callback runs. You may call `then`, `catch`, and `finally` multiple times to register additional callbacks. -->
`&Batch` 매개변수는 콜백이 실행되는 시점의 배치 상태를 반영합니다. `then`, `catch`, `finally`를 여러 번 호출하여 추가 콜백을 등록할 수 있습니다.

<!-- For a single-purpose callback, you can annotate an async function with `#[callback]` instead. Owned parameters like `import_id` are stored with the batch, while framework parameters like `&Batch` are injected when it runs: -->
단일 목적의 콜백에는 대신 비동기 함수에 `#[callback]` 어노테이션을 붙일 수 있습니다. `import_id`처럼 소유권이 있는 매개변수는 배치와 함께 저장되며, `&Batch` 같은 프레임워크 매개변수는 콜백이 실행될 때 주입됩니다:

```rust
use laravel::queue::Batch;

#[callback]
async fn log_import(import_id: i64, batch: &Batch) {
    tracing::info!(
        import_id,
        jobs = batch.total_jobs(),
        failed = batch.failed_jobs(),
        "import finished",
    );
}

queue::batch(jobs).finally(log_import(import_id)).await?;
```

<a name="chains-and-batches"></a>
<!-- ### Chains and batches -->
### Chains and batches

<!-- A batch may contain [job chains](#job-chains). Each chain runs its jobs sequentially while running in parallel with the other items in the batch: -->
배치에는 [job chains](#job-chains)가 포함될 수 있습니다. 각 체인은 내부 잡을 순차적으로 실행하면서 배치의 다른 항목과 병렬 실행됩니다.

```rust
queue::batch((
    queue::chain(ReleasePodcast { podcast_id: 1 })
        .then(SendReleaseNotification { podcast_id: 1 }),
    queue::chain(ReleasePodcast { podcast_id: 2 })
        .then(SendReleaseNotification { podcast_id: 2 }),
))
.then(ReleaseFinished)
.await?;
```

<!-- A batch can also be a step inside a chain. The chain advances once every job in the batch finishes: -->
배치를 체인의 한 단계로 사용할 수도 있습니다. 배치의 모든 잡이 끝나면 체인이 다음으로 진행합니다.

```rust
queue::chain(FlushPodcastCache)
    .then(queue::batch([ReleasePodcast { podcast_id: 1 }, ReleasePodcast { podcast_id: 2 }]))
    .then(queue::batch([
        SendReleaseNotification { podcast_id: 1 },
        SendReleaseNotification { podcast_id: 2 },
    ]))
    .await?;
```

<!-- If the batch is cancelled (for example, when one of its jobs fails), the outer chain stops as well. -->
배치가 취소되면(예를 들어, 배치의 작업 중 하나가 실패한 경우) 외부 체인도 중지됩니다.

<a name="adding-jobs-and-cancelling-batches"></a>
<!-- ### Adding jobs and cancelling batches -->
### Adding jobs and cancelling batches

<!-- A job inside a batch can dynamically add more jobs to its batch through [`&Attempt`](#inside-a-job). For a large import, your handler can dispatch a single starter job that splits the file in the background rather than building thousands of jobs during the HTTP request: -->
배치 안의 잡은 [`&Attempt`](#inside-a-job)로 자신의 배치에 잡을 동적으로 추가할 수 있습니다. 큰 파일을 가져올 때는 HTTP 요청 중 잡 수천 개를 만드는 대신 파일을 백그라운드에서 나누는 시작 잡 하나를 디스패치할 수 있습니다.

```rust
use laravel::queue::{Attempt, Queueable, job};

#[derive(Queueable)]
pub struct SplitImport {
    pub import_id: i64,
}

#[job]
impl SplitImport {
    async fn handle(self, attempt: &Attempt) -> laravel::Result<()> {
        let import = Import::find_or_fail(self.import_id).await?;

        let jobs = (0..import.total_rows)
            .step_by(100)
            .map(|start| ImportCsv { import_id: import.id, rows: start + 1..=start + 100 });

        attempt.add_to_batch(jobs);

        Ok(())
    }
}
```

<!-- The batch remains open until all added jobs finish as well. To cancel the batch from within a job, call `attempt.cancel_batch()`; workers skip any remaining pending jobs, and the batch's `then` callbacks will not run. Outside a job, cancel a batch with `queue::cancel_batch(batch_id).await?`. -->
추가한 잡까지 모두 끝날 때까지 배치는 열린 상태를 유지합니다. 잡 안에서 취소하려면 `attempt.cancel_batch()`를 호출하세요. 워커는 남은 대기 잡을 건너뛰며 배치의 `then` 콜백도 실행하지 않습니다. 잡 밖에서는 `queue::cancel_batch(batch_id).await?`로 취소합니다.

<a name="inspecting-batches"></a>
<!-- ### Inspecting batches -->
### Inspecting batches

<!-- Use `queue::find_batch` to look up a batch by ID and report its progress. It returns `None` if no matching batch exists: -->
`queue::find_batch`로 ID에 해당하는 배치를 찾아 진행 상황을 보고할 수 있습니다. 일치하는 배치가 없으면 `None`을 반환합니다.

```rust
use laravel::prelude::*;
use laravel::queue::{self, Batch, BatchId};

pub async fn show(Params(batch_id): Params<BatchId>) -> laravel::Result<Json<Batch>> {
    let batch = queue::find_batch(batch_id).await?.or_abort(404)?;

    Ok(Json(batch))
}
```

<!-- `Batch` implements `Serialize`, so you can return it directly as JSON. It provides `progress` as a percentage from 0 to 100, along with `total_jobs`, `pending_jobs`, `failed_jobs`, `is_finished`, and `is_cancelled`. -->
`Batch`는 `Serialize`를 구현하므로 JSON으로 바로 반환할 수 있습니다. `progress`는 0~100 백분율이며 `total_jobs`, `pending_jobs`, `failed_jobs`, `is_finished`, `is_cancelled`도 제공합니다.

<a name="batch-failures"></a>
<!-- ### Batch failures -->
### Batch failures

<!-- By default, when any job in a batch fails permanently, Laravel cancels the batch, invokes its `catch` callbacks, and skips the remaining jobs. To keep processing remaining jobs even if some fail, call `allow_failures`: -->
기본적으로 배치의 어느 잡이든 영구 실패하면 Laravel은 배치를 취소하고 `catch` 콜백을 호출하며 남은 잡을 건너뜁니다. 일부가 실패해도 계속 처리하려면 `allow_failures`를 호출하세요.

```rust
queue::batch(jobs).allow_failures().catch(ImportFinished { import_id }).await?;
```

<!-- With `allow_failures`, `catch` callbacks run on the first failure, while `then` callbacks run only after every failed job has been retried and succeeded. You can retry all failed jobs in a batch with `queue:retry-batch`. Batches without `allow_failures` are cancelled on their first failure and cannot be retried this way: -->
`allow_failures`를 사용하면 첫 실패에서 `catch`를 실행하고, 실패한 모든 잡을 재시도해 성공한 뒤에만 `then`을 실행합니다. `queue:retry-batch`로 배치의 모든 실패 잡을 재시도할 수 있습니다. `allow_failures`가 없는 배치는 첫 실패에 취소되므로 이 방법으로 재시도할 수 없습니다.

```shell
laravel queue:retry-batch 0199f3c2-5b8d-7f3e-9a16-2d4b8e0c7f53
```

<!-- A retried job may add new jobs to a finished batch or resume its chain. In that case, the batch stays open until those jobs finish and then runs its `finally` callbacks again, so write `finally` callbacks to be idempotent. -->
재시도한 잡은 완료된 배치에 새 잡을 추가하거나 자신의 체인을 재개할 수 있습니다. 그러면 추가 잡이 끝날 때까지 배치가 열린 상태로 남고 `finally`를 다시 실행하므로 `finally` 콜백에 멱등성이 있어야 합니다.

<a name="pruning-batches"></a>
<!-- ### Pruning batches -->
### Pruning batches

<!-- Completed batch records stay in the database until you prune them. `queue:prune-batches` removes batches that finished more than 24 hours ago. Pass `--hours` to keep them longer, and [schedule](scheduling.md) the command daily in `src/console/mod.rs`: -->
완료된 배치 레코드는 정리할 때까지 데이터베이스에 남습니다. `queue:prune-batches`는 완료 후 24시간이 지난 배치를 제거합니다. 더 오래 유지하려면 `--hours`를 전달하고 `src/console/mod.rs`에서 매일 [schedule](scheduling.md)하세요.

```rust
use laravel::schedule::{self, Schedule};

#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    schedule.command("queue:prune-batches --hours=48").daily();
}
```

<!-- Pass `--unfinished=N` to also prune unfinished batches older than `N` hours, or `--cancelled=N` for cancelled batches. Only prune unfinished batches you no longer plan to retry, since their callbacks will never run once deleted. -->
`--unfinished=N`을 전달하면 `N`시간보다 오래된 미완료 배치도 제거하며 취소된 배치는 `--cancelled=N`으로 제거합니다. 삭제하면 콜백이 실행되지 않으므로 미완료 배치는 더 이상 재시도할 계획이 없는 것만 정리하세요.

<a name="running-the-worker"></a>
<!-- ## Running the worker -->
## Running the worker

<!-- Start a queue worker with the `queue:work` command to begin processing queued jobs: -->
`queue:work` 명령어로 큐 워커를 시작하면 대기 중인 잡을 처리합니다.

```shell
laravel queue:work
```

<!-- The worker runs continuously until you stop it, printing each job's name without the leading `app::`, its outcome, and its duration: -->
워커는 중지할 때까지 계속 실행하면서 `app::` 접두사를 뺀 잡 이름, 결과, 실행 시간을 출력합니다.

```text
◆ jobs::ProcessPodcast  412.4ms
▲ jobs::SendInvoice retrying  18.2ms
  the payment service timed out
```

<!-- Because workers are long-lived processes, they continue running the compiled binary they started with until restarted. During local development, you can use `npm run dev` instead of managing a separate worker terminal. It starts your web server, queue worker, and Vite dev server together, automatically rebuilding and restarting both the server and worker whenever your Rust code or `.env` file changes: -->
워커는 장기 실행 프로세스이므로 재시작할 때까지 시작 시 사용한 바이너리를 계속 실행합니다. 로컬 개발에서는 별도 워커 터미널 대신 `npm run dev`를 사용할 수 있습니다. 웹 서버, 큐 워커, Vite 개발 서버를 함께 시작하며 Rust 코드나 `.env`가 바뀌면 서버와 워커를 자동으로 다시 빌드하고 시작합니다.

```shell
npm run dev
```

<a name="worker-options"></a>
<!-- ### Worker options -->
### Worker options

<!-- By default, the worker processes the default queue on your default connection. You can pass a specific connection name or list multiple queues in priority order. When listing multiple queues, the worker drains higher-priority queues before pulling from lower-priority ones: -->
기본적으로 워커는 기본 연결의 기본 큐를 처리합니다. 특정 연결 이름이나 우선순위별 큐 목록을 전달할 수 있습니다. 여러 큐를 나열하면 높은 우선순위 큐를 모두 처리한 뒤 낮은 우선순위 큐에서 가져옵니다.

```shell
laravel queue:work redis
laravel queue:work --queue=high,default
```

<!--
| Option | Description | Default |
| --- | --- | --- |
| `[connection]` | The queue connection to process | The default connection |
| `--queue=high,default` | Queues to process, in priority order | The connection's default queue |
| `--concurrency=4` | Number of jobs to process concurrently | `1` |
| `--sleep=3` | Seconds to wait before polling again when no jobs are available | `3` |
| `--max-jobs=1000` | Exit after processing this many jobs | No limit |
| `--max-time=3600` | Exit after running for this many seconds | No limit |
| `--stop-when-empty` | Exit once all monitored queues are empty | Off |
-->
| 옵션 | 설명 | 기본값 |
| --- | --- | --- |
| `[connection]` | 처리할 큐 연결 | 기본 연결 |
| `--queue=high,default` | 우선순위 순으로 처리할 큐 | 연결의 기본 큐 |
| `--concurrency=4` | 동시에 처리할 작업 수 | `1` |
| `--sleep=3` | 사용 가능한 작업이 없을 때 다시 폴링하기 전까지 대기할 시간(초) | `3` |
| `--max-jobs=1000` | 지정한 수만큼 작업을 처리한 후 종료 | 제한 없음 |
| `--max-time=3600` | 지정한 시간(초) 동안 실행한 후 종료 | 제한 없음 |
| `--stop-when-empty` | 모니터링 중인 모든 큐가 비면 종료 | 꺼짐 |

<!-- Before exiting, the worker finishes any jobs currently in flight. -->
워커는 종료하기 전에 현재 진행 중인 모든 작업을 마칩니다.

<!-- Queue workers also run your application's [ticks](tasks.md#ticks) alongside the HTTP server. If a tick only applies to web requests (like flushing counters buffered by HTTP handlers), restrict it with `.when(|host| host.is_server())`. -->
큐 워커도 HTTP 서버와 함께 애플리케이션의 [ticks](tasks.md#ticks)을 실행합니다. 틱이 웹 요청에만 적용되는 경우(예: HTTP 핸들러가 버퍼링한 카운터를 플러시하는 경우), `.when(|host| host.is_server())`로 실행을 제한하세요.

<a name="worker-concurrency"></a>
<!-- ### Worker concurrency -->
### Worker concurrency

<!-- To process multiple jobs concurrently within a single worker process, pass `--concurrency`: -->
단일 워커 프로세스에서 여러 잡을 동시에 처리하려면 `--concurrency`를 전달하세요.

```shell
laravel queue:work --concurrency=8
```

<!-- Because concurrent jobs share one worker process, concurrency works best for I/O-bound jobs waiting on the network or database. Offload CPU-heavy or blocking work (like image processing) to [`task::spawn_blocking`](tasks.md#blocking-work) so it does not stall other jobs. You may also run multiple worker processes across one or more servers; each job is claimed by only one worker. -->
동시에 실행되는 작업들은 하나의 워커 프로세스를 공유하므로, 동시성은 네트워크나 데이터베이스를 기다리는 I/O 중심 작업에 가장 적합합니다. CPU 사용량이 많거나 실행을 블로킹하는 작업(예: 이미지 처리)은 다른 작업을 지연시키지 않도록 [`task::spawn_blocking`](tasks.md#blocking-work)에 넘기세요. 하나 이상의 서버에서 여러 워커 프로세스를 실행할 수도 있습니다. 각 작업은 하나의 워커만 가져갑니다.

<a name="running-workers-in-production"></a>
<!-- ### Running workers in production -->
### Running workers in production

<!-- In production, run your queue workers under a process supervisor such as systemd or Supervisor so they restart automatically if they exit: -->
프로덕션에서는 systemd나 Supervisor 같은 프로세스 관리자로 큐 워커를 실행해 종료 시 자동으로 재시작되게 하세요.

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

<!-- When the worker receives `SIGTERM`, it stops claiming new jobs and waits for in-flight jobs to finish. Set your supervisor's stop timeout to more than twice your longest job's `timeout` so a job timing out on its final attempt still has time to run its `failed` hook. -->
워커가 `SIGTERM`을 받으면 새 잡을 가져오지 않고 진행 중인 잡의 완료를 기다립니다. 마지막 시도에서 타임아웃된 잡도 `failed` 훅을 실행할 시간이 있도록 관리자의 중지 타임아웃을 가장 긴 잡의 `timeout` 두 배보다 길게 설정하세요.

<!-- If a worker is killed abruptly or its server crashes, another worker reclaims its in-flight jobs roughly a minute later. The interrupted run counts as one attempt. -->
워커가 갑자기 종료되거나 서버가 충돌하면 약 1분 후 다른 워커가 진행 중이던 잡을 다시 가져갑니다. 중단된 실행은 한 번의 시도로 계산합니다.

<a name="laravel-cloud-workers"></a>
<!-- ### Running workers on Laravel Cloud -->
### Running workers on Laravel Cloud

<!-- When deploying to [Laravel Cloud](https://cloud.laravel.com) with [managed queues](#laravel-cloud), you don't need to configure systemd, Supervisor, or manually size worker clusters. Laravel Cloud continuously monitors your queues and scales worker concurrency automatically based on queue depth, job latency, and throughput. -->
[Laravel Cloud](https://cloud.laravel.com)에 [managed queues](#laravel-cloud)로 배포하면 systemd, Supervisor 설정이나 워커 클러스터 용량 산정이 필요하지 않습니다. Laravel Cloud가 큐를 지속적으로 감시하고 큐 깊이, 잡 지연, 처리량에 따라 워커 동시성을 자동으로 조절합니다.

<!-- During traffic spikes, Cloud spins up additional workers to drain backlogs before wait times build up. When your queues are idle, workers can scale down to zero so you aren't paying for idle compute between bursts. Workers also roll over automatically on every deployment, and the Laravel Cloud dashboard provides real-time visibility into queue depth, throughput, and failed jobs. -->
트래픽 급증 시 Cloud는 워커를 추가하여 대기 시간이 쌓이기 전에 적체를 처리합니다. 큐가 유휴 상태면 워커를 0개로 줄일 수 있어 급증 사이의 유휴 컴퓨팅 비용을 내지 않습니다. 배포할 때마다 워커를 자동 교체하며 대시보드에서 큐 깊이, 처리량, 실패한 잡을 실시간으로 확인할 수 있습니다.

<a name="restarting-workers"></a>
<!-- ### Restarting workers -->
### Restarting workers

<!-- Because workers keep running the binary they started with, restart them on every deploy. Running `queue:restart` signals all running workers to finish their current jobs and exit gracefully so your process supervisor can boot them with the new release: -->
워커는 시작한 바이너리를 계속 사용하므로 배포마다 재시작하세요. `queue:restart`는 실행 중인 모든 워커에 현재 잡을 마치고 정상 종료하도록 신호를 보내 프로세스 관리자가 새 릴리스로 시작하게 합니다.

```shell
laravel queue:restart
```

<!-- Workers read restart signals from your [queue cache store](#queue-cache-store), so use a shared store like `database` or `redis`. -->
워커는 [queue cache store](#queue-cache-store)에서 재시작 신호를 읽으므로 `database` 또는 `redis`와 같은 공유 스토어를 사용합니다.

<a name="pausing-queues"></a>
<!-- ### Pausing queues -->
### Pausing queues

<!-- To stop workers from claiming jobs from a specific queue without shutting the workers down (during maintenance, for example), pause the queue. Specify `connection:queue`, or pass only the queue name to target the default connection: -->
워커를 종료하지 않고 특정 큐에서 작업을 가져오지 못하게 하려면(예: 유지보수 중), 해당 큐를 일시 중지하세요. `connection:queue`을 지정하거나, 기본 연결을 대상으로 하려면 큐 이름만 전달하세요:

```shell
laravel queue:pause database:emails
laravel queue:pause emails
```

<!-- Workers finish any jobs already running and leave new jobs on the paused queue untouched until you resume it with `queue:continue`: -->
워커는 실행 중인 잡을 마치고 `queue:continue`로 재개할 때까지 일시 중지된 큐의 새 잡은 그대로 둡니다.

```shell
laravel queue:continue database:emails
```

<!-- Pass `--all` to `queue:pause` or `queue:continue` to pause or resume every queue across all connections. Workers read pause and restart signals from the same [queue cache store](#queue-cache-store). -->
모든 연결의 모든 큐를 일시 중지하거나 재개하려면 `queue:pause` 또는 `queue:continue`에 `--all`을 전달합니다. 워커는 동일한 [queue cache store](#queue-cache-store)에서 일시 중지 및 재시작 신호를 읽습니다.

<a name="counting-jobs"></a>
<!-- ### Counting jobs -->
### Counting jobs

<!-- To monitor queue depth, call `sizes` on the queue manager (for example, from a scheduled health check that alerts you when a queue backs up): -->
큐에 쌓인 작업 수를 모니터링하려면 큐 관리자에서 `sizes`을 호출하세요(예: 큐에 작업이 밀리면 알림을 보내는 예약된 상태 점검에서 호출):

```rust
use laravel::queue;

if let Some(sizes) = queue::manager().sizes("database", "emails").await? {
    tracing::info!(
        pending = sizes.pending,
        running = sizes.reserved,
        total = sizes.total(),
        "emails",
    );
}
```

<!-- `pending` reports jobs ready to run, `delayed` reports jobs waiting out a delay, and `reserved` reports jobs currently being processed. `sizes` returns `None` for drivers that do not support queue depth queries, and SQS counts are approximate. -->
`pending`은 실행 준비된 잡, `delayed`는 지연 대기 중인 잡, `reserved`는 처리 중인 잡을 보고합니다. 큐 깊이 조회를 지원하지 않는 드라이버에서 `sizes`는 `None`을 반환하며 SQS 개수는 근삿값입니다.

<a name="failed-jobs"></a>
<!-- ## Failed jobs -->
## Failed jobs

<!-- Things don't always go as planned. When a job fails permanently, Laravel records it in the `failed_jobs` table. Run `queue:failed` to inspect failed jobs, ordered with the most recent first: -->
모든 일이 계획대로 되지는 않습니다. 잡이 영구 실패하면 Laravel은 `failed_jobs` 테이블에 기록합니다. `queue:failed`를 실행하면 최근 실패부터 순서대로 확인할 수 있습니다.

```shell
laravel queue:failed
```

<a name="retrying-failed-jobs"></a>
<!-- ### Retrying failed jobs -->
### Retrying failed jobs

<!-- To retry a failed job, pass its ID to `queue:retry`, or pass `all` to retry every failed job. Retried jobs are pushed back onto their original connection and queue with a fresh attempt count: -->
실패한 잡을 재시도하려면 `queue:retry`에 ID를 전달하거나 `all`로 모두 재시도하세요. 재시도한 잡은 시도 횟수를 초기화하고 원래 연결과 큐에 다시 넣습니다.

```shell
laravel queue:retry 0199f3c2-5b8d-7f3e-9a16-2d4b8e0c7f53
laravel queue:retry all
```

<!-- When you retry a [unique job](#unique-jobs), Laravel takes a fresh lock. If another dispatch holds the lock, `queue:retry` leaves the failed job in place so you can retry it later. -->
[unique job](#unique-jobs)을 재시도하면 Laravel은 새로 락을 획득합니다. 다른 디스패치가 락을 보유하고 있으면 `queue:retry`는 실패한 잡을 그대로 두므로 나중에 재시도할 수 있습니다.

<a name="retrying-from-application-code"></a>
<!-- #### Retrying from application code -->
#### Retrying from application code

<!-- Sometimes you may want to retry a job without shell access. For example, an operations page might list failed imports beside a "Retry" button for your support team. In the button's handler, pass the job's ID to `queue::retry`, which returns `false` when no failed job has that ID, such as when a teammate has already retried it: -->
때로는 셸에 접근하지 않고 잡을 재시도해야 할 수 있습니다. 예를 들어 운영 페이지에서 실패한 가져오기 작업을 나열하고 지원팀을 위한 "Retry" 버튼을 각 항목 옆에 표시할 수 있습니다. 버튼의 핸들러에서 잡의 ID를 `queue::retry`에 전달합니다. 해당 ID를 가진 실패한 잡이 없으면, 예를 들어 팀원이 이미 재시도한 경우에는 `false`를 반환합니다:

```rust
use laravel::queue::{self, JobId};

pub async fn retry(Params(id): Params<JobId>) -> laravel::Result<Redirect> {
    if !queue::retry(id).await? {
        return Err(laravel::abort(404));
    }

    Ok(Redirect::back())
}
```

<!-- To build the list itself, query the `failed_jobs` table with the [query builder](queries.md). The `job_id` column holds the ID that `queue::retry` expects. -->
목록을 만들려면 [query builder](queries.md)를 사용해 `failed_jobs` 테이블을 쿼리합니다. `job_id` 컬럼에는 `queue::retry`가 필요로 하는 ID가 들어 있습니다.

<!-- If the job can't be retried, `queue::retry` returns an error and leaves the failed job in place. This happens when another dispatch holds a unique job's lock, or when the job belongs to a cancelled [batch](#job-batches), which includes any batch without `allow_failures` once one of its jobs fails. -->
잡을 재시도할 수 없으면 `queue::retry`는 오류를 반환하고 실패한 잡을 그대로 둡니다. 이는 다른 디스패치가 고유 잡의 잠금을 보유하고 있거나 잡이 취소된 [batch](#job-batches)에 속한 경우에 발생합니다. `allow_failures`가 없는 배치는 잡 중 하나가 실패하면 취소된 배치에 해당합니다.

<a name="deleting-failed-jobs"></a>
<!-- ### Deleting failed jobs -->
### Deleting failed jobs

<!-- To delete a single failed job, pass its ID to `queue:forget`. To clear the entire table, run `queue:flush`, or pass `--hours=48` to delete only jobs that failed more than 48 hours ago. You can schedule `queue:flush` to keep the table manageable: -->
실패한 잡 하나를 삭제하려면 `queue:forget`에 ID를 전달합니다. 전체 테이블을 비우려면 `queue:flush`를 실행하고, 48시간이 지난 실패 잡만 삭제하려면 `--hours=48`을 전달하세요. 테이블 관리가 용이하도록 `queue:flush`를 예약할 수 있습니다.

```shell
laravel queue:forget 0199f3c2-5b8d-7f3e-9a16-2d4b8e0c7f53
laravel queue:flush --hours=48
```

<!--
> [!NOTE]
> When using [Laravel Cloud managed queues](#laravel-cloud), permanently failed jobs are tracked in the Laravel Cloud dashboard rather than your database's `failed_jobs` table. You can inspect error details and payloads, retry individual or bulk failed jobs, and delete failed records directly from the dashboard without running CLI commands against your server.
-->
> [!NOTE]
> [Laravel Cloud managed queues](#laravel-cloud)을 사용하는 경우, 영구적으로 실패한 작업은 데이터베이스의 `failed_jobs` 테이블 대신 Laravel Cloud 대시보드에서 추적됩니다. 서버에서 CLI 명령을 실행하지 않고도 대시보드에서 직접 오류 세부 정보와 페이로드를 확인하고, 실패한 작업을 개별적으로 또는 일괄적으로 재시도하며, 실패 기록을 삭제할 수 있습니다.

<a name="clearing-queues"></a>
<!-- ### Clearing queues -->
### Clearing queues

<!-- To delete all pending jobs from a queue, run `queue:clear`: -->
큐의 모든 대기 잡을 삭제하려면 `queue:clear`를 실행하세요.

```shell
laravel queue:clear redis --queue=emails
```

<!-- Because clearing can't be undone, `queue:clear` asks for confirmation in production. Pass `--force` to skip the prompt. -->
비우기는 되돌릴 수 없으므로 프로덕션 환경에서는 `queue:clear`가 확인을 요청합니다. 확인 메시지를 건너뛰려면 `--force`를 전달하세요.

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- Workers dispatch [events](events.md) in `laravel::queue::events` as they process jobs. Listeners run in the job's context, inheriting any [context values](context.md) it was dispatched with or added during execution. -->
워커는 잡을 처리하면서 `laravel::queue::events`의 [events](events.md)를 디스패치합니다. 리스너는 잡 컨텍스트에서 실행하며 디스패치 시 또는 실행 중 추가된 [context values](context.md)를 상속합니다.

<!-- Both `JobProcessed` and `JobFailed` include an `event.job` field of type `JobInfo` describing the job: `id`, `name`, `connection`, `queue`, and the 1-based `attempt` number. -->
`JobProcessed`와 `JobFailed` 모두 `JobInfo` 타입의 `event.job` 필드를 포함합니다. `id`, `name`, `connection`, `queue`, 1부터 시작하는 `attempt` 번호로 잡을 설명합니다.

<!-- `JobProcessed` fires after every attempt with `event.duration` and `event.outcome`, which is one of `Succeeded`, `Released`, `Deleted`, `Debounced`, `MissingModels`, `Retrying`, or `Failed`. For `Retrying` and `Failed` outcomes, and for `Released` when a rate limit releases the job, `event.error` is `Some` with the error. Otherwise, `event.error` is `None`. A job the worker deleted because [a model's row was deleted](#models-in-jobs) reports `MissingModels`, so you may count or alert on those jobs without failing them. For example, this listener logs a warning whenever a job takes longer than 30 seconds: -->
`JobProcessed`는 각 시도가 끝날 때마다 `event.duration` 및 `event.outcome`과 함께 발생합니다. 후자는 `Succeeded`, `Released`, `Deleted`, `Debounced`, `MissingModels`, `Retrying`, `Failed` 중 하나입니다. 결과가 `Retrying`이나 `Failed`인 경우, 그리고 요청 횟수 제한으로 잡이 큐에 반환되어 결과가 `Released`인 경우에는 `event.error`가 오류를 담은 `Some`입니다. 그 외의 경우에는 `event.error`가 `None`입니다. 모델의 행이 삭제되어([a model's row was deleted](#models-in-jobs)) 워커가 삭제한 잡은 `MissingModels`를 보고하므로, 잡을 실패 처리하지 않고도 해당 잡을 집계하거나 알림을 발생시킬 수 있습니다. 예를 들어 다음 리스너는 잡에 30초가 넘게 걸릴 때마다 경고를 로그에 기록합니다:

```rust
use laravel::event::{Event, listener};
use laravel::prelude::*;
use laravel::queue::events::JobProcessed;

#[listener]
pub async fn warn_about_slow_jobs(event: Event<JobProcessed>) -> laravel::Result<()> {
    if event.duration > 30.seconds() {
        tracing::warn!(
            job = %event.job.name,
            queue = %event.job.queue,
            duration = %event.duration,
            "slow job",
        );
    }

    Ok(())
}
```

<!-- `JobFailed` fires once a job fails permanently, after its `failed` hook has run. Because failed jobs are already reported to your [error handler](errors.md#reporting-errors), listen for `JobFailed` when you want custom alerting or metrics. Along with `event.job`, it provides `event.error`, which you can inspect with `is::<E>()` or `downcast_ref::<E>()`: -->
`JobFailed`는 영구 실패 후 `failed` 훅이 실행된 다음 발생합니다. 실패 잡은 이미 [error handler](errors.md#reporting-errors)에 보고하므로 사용자 지정 알림이나 지표가 필요할 때 `JobFailed`를 수신하세요. `event.job` 외에 `is::<E>()`, `downcast_ref::<E>()`로 확인할 수 있는 `event.error`도 제공합니다.

```rust
use laravel::event::{Event, listener};
use laravel::queue::events::JobFailed;
use laravel::queue::{JobTimedOut, MissingModels};

#[listener]
pub async fn notify_on_job_failure(event: Event<JobFailed>) -> laravel::Result<()> {
    let reason = if event.error.is::<JobTimedOut>() {
        "timed out"
    } else if event.error.is::<MissingModels>() {
        "lost its models"
    } else {
        "failed"
    };

    tracing::error!(
        id = %event.job.id,
        job = %event.job.name,
        queue = %event.job.queue,
        attempt = event.job.attempt,
        error = %event.error,
        "job {reason}",
    );

    Ok(())
}
```

<!-- Common error types you can match on `event.error` include: -->
`event.error`에서 확인할 수 있는 일반적인 오류 타입은 다음과 같습니다.

<!--
| Error type | Cause |
| --- | --- |
| `laravel::queue::JobTimedOut` | The attempt exceeded the job's configured `timeout` |
| `laravel::queue::MissingModels` | A model field's database record was deleted before a job with `fail_when_missing_models` ran |
| `laravel::rate_limit::TooManyAttempts` | A rate-limited job could not run before its `retry_for` window expired |
| Application errors | Any error type returned from `handle` or passed to `attempt.fail(error)` |
-->
| 오류 유형 | 원인 |
| --- | --- |
| `laravel::queue::JobTimedOut` | 시도가 작업에 설정된 `timeout`을 초과했습니다 |
| `laravel::queue::MissingModels` | `fail_when_missing_models`이 있는 작업이 실행되기 전에 모델 필드의 데이터베이스 레코드가 삭제됨 |
| `laravel::rate_limit::TooManyAttempts` | 속도 제한이 적용된 작업이 `retry_for` 기간이 만료되기 전에 실행되지 못함 |
| 애플리케이션 오류 | `handle`에서 반환되거나 `attempt.fail(error)`에 전달된 모든 오류 유형 |

<!-- The `sync` connection and `dispatch_sync` do not dispatch these events. -->
`sync` 연결과 `dispatch_sync`는 이러한 이벤트를 디스패치하지 않습니다.

<a name="writing-a-driver"></a>
<!-- ## Writing a driver -->
## Writing a driver

<!-- Packages can support additional queue backends, such as Cloudflare Queues, by registering a custom driver. Implement `Driver` to push, reserve, and clear jobs, and `ReservedJob` to manage each reserved job's lease and completion. Laravel's worker handles retries, timeouts, and failed job recording automatically, renewing active reservations every `HEARTBEAT` against a `LEASE` duration so a driver only manages job storage and reservation. -->
패키지는 사용자 지정 드라이버를 등록해 Cloudflare Queues 같은 큐 백엔드를 지원할 수 있습니다. `Driver`로 잡 추가·예약·삭제를, `ReservedJob`으로 예약된 잡의 임대와 완료를 구현하세요. Laravel 워커는 재시도, 타임아웃, 실패 기록을 자동 처리하고 `LEASE` 기간에 대해 `HEARTBEAT`마다 활성 예약을 갱신하므로 드라이버는 저장과 예약만 관리하면 됩니다.

<!-- Here is an example driver for Cloudflare Queues' HTTP pull API using Laravel's [HTTP client](http-client.md): -->
다음은 Laravel [HTTP client](http-client.md)를 사용하는 Cloudflare Queues HTTP pull API 드라이버 예제입니다.

```rust
use std::time::Duration;

use laravel::http::client::{self, PendingRequest};
use laravel::queue::{Driver, LEASE, Reservation, ReservedJob};
use serde::Deserialize;
use serde_json::json;

#[derive(Debug, Clone)]
pub struct CloudflareSettings {
    pub account_id: String,
    pub token: String,
}

#[derive(Clone)]
pub struct CloudflareDriver {
    settings: CloudflareSettings,
}

impl CloudflareDriver {
    fn queue_api(&self, queue: &str) -> PendingRequest {
        client::base_url(format!(
            "https://api.cloudflare.com/client/v4/accounts/{}/queues/{queue}",
            self.settings.account_id
        ))
        .token(&self.settings.token)
        .accept_json()
        .ensure_successful()
    }
}

pub struct CloudflareJob {
    driver: CloudflareDriver,
    queue: String,
    payload: String,
    attempts: u32,
    lease_id: String,
}

#[derive(Deserialize)]
struct Envelope<T> {
    result: T,
}

#[derive(Deserialize)]
struct PullResult {
    messages: Vec<PulledMessage>,
}

#[derive(Deserialize)]
struct PulledMessage {
    body: String,
    attempts: u32,
    lease_id: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct AckResult {
    #[serde(default)]
    ack_count: u64,
    #[serde(default)]
    retry_count: u64,
}

impl Driver for CloudflareDriver {
    type Job = CloudflareJob;

    async fn push(
        &self,
        queue: &str,
        payload: String,
        delay: Duration,
    ) -> laravel::Result<()> {
        self.queue_api(queue)
            .post("/messages")
            .json(json!({
                "body": payload,
                "content_type": "text",
                "delay_seconds": delay.as_secs(),
            }))
            .await?;

        Ok(())
    }

    async fn reserve(&self, queues: &[String]) -> laravel::Result<Option<CloudflareJob>> {
        for queue in queues {
            let response: Envelope<PullResult> = self
                .queue_api(queue)
                .post("/messages/pull")
                .json(json!({
                    "batch_size": 1,
                    "visibility_timeout_ms": LEASE.as_millis(),
                }))
                .await?
                .json()?;

            if let Some(message) = response.result.messages.into_iter().next() {
                return Ok(Some(CloudflareJob {
                    driver: self.clone(),
                    queue: queue.clone(),
                    payload: message.body,
                    attempts: message.attempts,
                    lease_id: message.lease_id,
                }));
            }
        }

        Ok(None)
    }

    async fn clear(&self, queue: &str) -> laravel::Result<u64> {
        self.queue_api(queue)
            .post("/purge")
            .json(json!({ "delete_messages_permanently": true }))
            .await?;

        Ok(0)
    }
}

impl ReservedJob for CloudflareJob {
    fn queue(&self) -> &str {
        &self.queue
    }

    fn payload(&self) -> &str {
        &self.payload
    }

    fn attempts(&self) -> u32 {
        self.attempts
    }

    async fn renew(&self) -> laravel::Result<Reservation> {
        // Cloudflare Queues sets the visibility window on pull rather than renewing per lease...
        Ok(Reservation::Held)
    }

    async fn delete(&self) -> laravel::Result<Reservation> {
        let response: Envelope<AckResult> = self
            .driver
            .queue_api(&self.queue)
            .post("/messages/ack")
            .json(json!({ "acks": [{ "lease_id": self.lease_id }] }))
            .await?
            .json()?;

        if response.result.ack_count > 0 {
            Ok(Reservation::Held)
        } else {
            Ok(Reservation::Lost)
        }
    }

    async fn release(&self, delay: Duration) -> laravel::Result<Reservation> {
        let response: Envelope<AckResult> = self
            .driver
            .queue_api(&self.queue)
            .post("/messages/ack")
            .json(json!({
                "retries": [{
                    "lease_id": self.lease_id,
                    "delay_seconds": delay.as_secs(),
                }],
            }))
            .await?
            .json()?;

        if response.result.retry_count > 0 {
            Ok(Reservation::Held)
        } else {
            Ok(Reservation::Lost)
        }
    }
}
```

<!-- Return `Reservation::Lost` from `renew`, `delete`, or `release` if the reservation lapsed and another worker claimed the job, signaling the current worker to stop touching it. You may also override `Driver::bulk` for batched pushes, `Driver::sizes` to report `QueueSizes`, and `ReservedJob::fail` if your backend records failed jobs itself. -->
예약이 만료되어 다른 워커가 잡을 가져갔다면 `renew`, `delete`, `release`에서 `Reservation::Lost`를 반환해 현재 워커가 해당 잡에 접근하지 않도록 하세요. 일괄 추가를 위한 `Driver::bulk`, `QueueSizes` 보고용 `Driver::sizes`, 백엔드가 실패 잡을 직접 기록할 때의 `ReservedJob::fail`도 재정의할 수 있습니다.

<!-- Register your driver by name in a service provider's `register` method: -->
서비스 프로바이더의 `register` 메서드에서 이름으로 드라이버를 등록하세요.

```rust
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;

impl ServiceProvider for CloudflareQueueServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.queue().extend("cloudflare", async |_app, definition| {
            let settings = definition.settings::<CloudflareSettings>()?.clone();

            Ok(CloudflareDriver { settings })
        });
    }
}
```

<!-- Then configure a [custom connection](#defining-your-own-connections) referencing that driver, passing any custom settings your driver expects: -->
그런 다음 드라이버에 필요한 설정을 전달하고 해당 드라이버를 참조하는 [custom connection](#defining-your-own-connections)을 구성하세요.

```rust
use laravel::config::queue::ConnectionConfig;

queue.add_connection(
    "cloudflare",
    ConnectionConfig::custom("cloudflare")
        .queue("emails-queue-id")
        .settings(CloudflareSettings {
            account_id: env.get("CLOUDFLARE_ACCOUNT_ID").unwrap_or_default(),
            token: env.get("CLOUDFLARE_API_TOKEN").unwrap_or_default(),
        }),
);
```

<!--
> [!NOTE]
> Laravel invokes your driver factory once per configured connection on first use and caches that instance for the lifetime of the application, sharing it across concurrent requests and workers. Drivers built on TCP protocols should hold a connection pool or reconnecting client internally, while drivers built on `laravel::http::client` share Laravel's pooled HTTP client automatically.
-->
> [!NOTE]
> Laravel은 설정된 각 연결을 처음 사용할 때 드라이버 팩토리를 한 번 호출하고, 해당 인스턴스를 애플리케이션이 실행되는 동안 캐시하여 동시 요청과 워커 간에 공유합니다. TCP 프로토콜 기반 드라이버는 내부적으로 연결 풀이나 재연결 기능이 있는 클라이언트를 유지해야 하며, `laravel::http::client` 기반 드라이버는 Laravel의 풀링된 HTTP 클라이언트를 자동으로 공유합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When testing code that dispatches jobs, you typically want to verify that the right job was queued without executing it, and then test the job's logic independently. -->
잡 디스패치 코드 테스트에서는 실행하지 않고 올바른 잡이 큐에 들어갔는지 검증한 뒤 잡 로직을 따로 테스트하는 것이 일반적입니다.

<!-- In tests, Laravel routes all jobs to the `sync` connection by default, even when a job, chain, batch, or queued notification specifies another connection. Unless you fake the queue, dispatched jobs execute immediately. To test against a real queue backend, override `QUEUE_CONNECTION` in your test configuration. -->
테스트에서 Laravel은 잡, 체인, 배치, 큐 알림이 다른 연결을 지정해도 기본적으로 모든 잡을 `sync` 연결로 보냅니다. 큐를 페이크하지 않으면 디스패치한 잡이 즉시 실행됩니다. 실제 백엔드로 테스트하려면 테스트 설정에서 `QUEUE_CONNECTION`을 변경하세요.

<a name="faking-the-queue"></a>
<!-- ### Faking the queue -->
### Faking the queue

<!-- Call `queue::fake()` to intercept dispatched jobs without pushing or executing them, then assert against the returned fake: -->
`queue::fake()`를 호출하면 잡을 추가하거나 실행하지 않고 디스패치를 가로챕니다. 반환된 페이크에 대해 단언하세요.

```rust
use laravel::queue;
use laravel::testing::prelude::*;

#[laravel::test]
async fn uploading_a_podcast_queues_it_for_processing(app: Application) {
    let queue = queue::fake();

    app.post("/podcasts").json(json!({ "title": "Episode 1" })).await.assert_redirect();

    queue.assert_pushed::<ProcessPodcast>();
    queue.assert_pushed_times::<ProcessPodcast>(1);

    queue.assert_pushed_where::<ProcessPodcast>(|job| {
        job.podcast.title == "Episode 1" && job.queue() == "default"
    });
}
```

<!-- The predicate receives the deserialized job along with `id()`, `connection()`, `queue()`, and `delay()`. `connection()` reflects the connection requested at dispatch, and `delay()` compares directly with duration spans (`job.delay() == 10.minutes()`). You can also assert with `assert_not_pushed::<T>()`, `assert_not_pushed_where`, and `assert_nothing_pushed()`. -->
조건 함수는 역직렬화된 작업과 함께 `id()`, `connection()`, `queue()`, `delay()`을 받습니다. `connection()`는 디스패치 시 요청된 연결을 반영하며, `delay()`는 기간 값과 직접 비교할 수 있습니다(`job.delay() == 10.minutes()`). `assert_not_pushed::<T>()`, `assert_not_pushed_where`, `assert_nothing_pushed()`로도 검증할 수 있습니다.

<!-- The fake respects database transactions and records jobs only after commit. It also round-trips each job through serialization so serialization bugs fail your test immediately. Model fields like `job.user` are preserved without relationships and do not require database access inside the predicate. -->
페이크는 데이터베이스 트랜잭션을 준수하며 커밋 후에만 작업을 기록합니다. 또한 각 작업을 직렬화한 뒤 다시 역직렬화하므로 직렬화 버그가 있으면 테스트가 즉시 실패합니다. `job.user` 같은 모델 필드는 관계 없이 보존되며, 조건 함수 내에서 데이터베이스에 접근할 필요가 없습니다.

<!-- To fake only specific job types, or fake everything except certain jobs, chain `only` or `except`. Unfaked jobs dispatch normally: -->
특정 작업 유형만 페이크로 처리하거나 특정 작업을 제외한 모든 작업을 페이크로 처리하려면 `only` 또는 `except`을 체이닝하세요. 페이크로 처리하지 않은 작업은 정상적으로 디스패치됩니다:

```rust
let queue = queue::fake().only::<ProcessPodcast>();
let queue = queue::fake().except::<SendInvoice>();
```

<!-- The fake tracks [unique jobs](#unique-jobs) without taking locks in your application's cache. Dropping the handle removes the fake and its locks. -->
이 페이크는 애플리케이션 캐시에서 락을 획득하지 않고 [unique jobs](#unique-jobs)를 추적합니다. 핸들을 드롭하면 페이크와 그 락이 제거됩니다.

<a name="testing-a-job"></a>
<!-- ### Testing a job -->
### Testing a job

<!-- To test a job's `handle` method directly, execute a single attempt with `app.job(..)` and assert on the outcome. For example, this test verifies that `ProcessPodcast` releases itself when the upload has not finished: -->
잡의 `handle`을 직접 테스트하려면 `app.job(..)`로 한 번의 시도를 실행하고 결과를 단언하세요. 다음 테스트는 업로드가 끝나지 않았을 때 `ProcessPodcast`가 큐로 돌아가는지 검증합니다.

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn uploading_podcasts_are_released(app: Application) -> laravel::Result<()> {
    let podcast = create!(Podcast { title: "Episode 1", uploaded: false }).await?;

    app.job(ProcessPodcast { podcast })
        .await
        .assert_released_after(30.seconds());

    Ok(())
}
```

<!-- The job runs through its [middleware](#job-middleware) as it would on a worker. Call `attempt(n)` to simulate a specific retry count for `attempt.number()`. Available outcome assertions include `assert_succeeded`, `assert_released`, `assert_released_after`, `assert_deleted`, `assert_failed`, and `assert_failed_with::<E>()`. Test attempts run once without retrying or invoking `failed`. -->
잡은 워커에서처럼 [middleware](#job-middleware)를 통과합니다. `attempt(n)`을 호출하면 `attempt.number()`에 특정 재시도 횟수를 설정합니다. `assert_succeeded`, `assert_released`, `assert_released_after`, `assert_deleted`, `assert_failed`, `assert_failed_with::<E>()`로 결과를 검증할 수 있습니다. 테스트 시도는 재시도하거나 `failed`를 호출하지 않고 한 번만 실행합니다.

<a name="testing-chains"></a>
<!-- ### Testing chains -->
### Testing chains

<!-- The [queue fake](#faking-the-queue) records each chain alongside its first job. Use `assert_chained` with a tuple of job types to verify the chain's order: -->
[queue fake](#faking-the-queue)는 첫 잡과 함께 각 체인을 기록합니다. 잡 타입 튜플과 `assert_chained`를 사용해 순서를 검증하세요.

```rust
let queue = queue::fake();

app.post("/orders/42/ship").await.assert_redirect();

queue.assert_chained::<(ShipOrder, RecordShipment, UpdateInventory)>();
```

<!-- To inspect the payloads of subsequent jobs in the chain, call `chain().get::<T>(index)` inside `assert_pushed_where`: -->
후속 잡의 페이로드를 확인하려면 `assert_pushed_where` 안에서 `chain().get::<T>(index)`를 호출하세요.

```rust
queue.assert_pushed_where::<ShipOrder>(|job| {
    job.chain().get::<RecordShipment>(0).is_some_and(|next| next.order_id == 42)
});
```

<!-- To test a job that [dynamically modifies its chain](#adding-jobs-to-the-chain), run it with [`app.job(..)`](#testing-a-job) and call `assert_chained` with a job type or tuple of job types: -->
[dynamically modifies its chain](#adding-jobs-to-the-chain)하는 잡을 테스트하려면 [`app.job(..)`](#testing-a-job)으로 실행하고 잡 타입이나 타입 튜플을 전달해 `assert_chained`를 호출하세요.

```rust
app.job(ProcessPodcast { podcast })
    .await
    .assert_succeeded()
    .assert_chained::<TranscribePodcast>();
```

<a name="testing-batches"></a>
<!-- ### Testing batches -->
### Testing batches

<!-- The [queue fake](#faking-the-queue) intercepts dispatched batches without writing to the batch tables or executing their jobs. Assert on dispatched batches with `assert_batched`: -->
[queue fake](#faking-the-queue)는 배치 테이블에 쓰거나 잡을 실행하지 않고 디스패치된 배치를 가로챕니다. `assert_batched`로 검증하세요.

```rust
let queue = queue::fake();

app.post("/imports").json(json!({ "file": "contacts.csv" })).await.assert_redirect();

queue.assert_batched(|batch| {
    batch.name() == Some("Import CSV")
        && batch.jobs().len() == 3
        && batch.jobs().get::<ImportCsv>(0).is_some_and(|job| job.rows == (1..=100))
});
```

<!-- Inside the predicate, you can also inspect `then()`, `catch()`, `finally()`, and `allows_failures()`. Call `queue.assert_nothing_batched()` to verify no batches were dispatched. -->
조건자 안에서 `then()`, `catch()`, `finally()`, `allows_failures()`도 확인할 수 있습니다. 배치가 디스패치되지 않았는지 확인하려면 `queue.assert_nothing_batched()`를 호출하세요.

<!-- When you want to assert on the jobs inside a batch without indexing into `batch.jobs()` or unwrapping chains by hand, use `assert_batched_job`, `assert_batched_job_times`, or `assert_batched_job_where`. These assertions search every dispatched batch and flatten any chains inside a batch: -->
`batch.jobs()`에 인덱스로 접근하거나 체인을 직접 언래핑하지 않고 배치 내의 잡을 단언하려면 `assert_batched_job`, `assert_batched_job_times` 또는 `assert_batched_job_where`를 사용합니다. 이 단언은 디스패치된 모든 배치를 검색하고 배치 내의 모든 체인을 평탄화합니다:

```rust
queue.assert_batched_job::<ImportCsv>();
queue.assert_batched_job_times::<ImportCsv>(3);

queue.assert_batched_job_where::<ImportCsv>(|job| job.rows == (1..=100));
```

<!-- You may also call `batched_jobs::<T>()` to retrieve every batched job of a type in dispatch order. -->
`batched_jobs::<T>()`를 호출하여 특정 타입의 배치된 모든 잡을 디스패치 순서대로 가져올 수도 있습니다.

<!-- Because the fake does not execute batch callbacks, you can test callbacks directly with `app.callback`. By default, the callback receives a synthetic single-job batch, which you can customize with `total_jobs`, `failed_jobs`, and related builders: -->
페이크는 배치 콜백을 실행하지 않으므로 `app.callback`으로 직접 테스트할 수 있습니다. 기본적으로 콜백은 잡 하나짜리 합성 배치를 받으며 `total_jobs`, `failed_jobs` 및 관련 빌더로 바꿀 수 있습니다.

```rust
app.callback(ImportFinished { import_id: 7 }).total_jobs(3).then().await?;
```

<!-- To test a job that adds jobs to its batch or cancels it, execute it with `app.job(..).in_batch()` and assert with `added_to_batch()` or `assert_batch_cancelled()`: -->
배치에 잡을 추가하거나 취소하는 잡을 테스트하려면 `app.job(..).in_batch()`로 실행하고 `added_to_batch()` 또는 `assert_batch_cancelled()`로 검증하세요.

```rust
let result = app.job(ImportCsv { rows: 1..=100 }).in_batch().await;

result.assert_succeeded();

assert_eq!(result.added_to_batch().len(), 1);
assert!(
    result
        .added_to_batch()
        .get::<ImportCsv>(0)
        .is_some_and(|job| job.rows == (101..=200))
);

app.job(ImportCsv { rows: 1..=0 })
    .in_batch()
    .await
    .assert_batch_cancelled();
```
