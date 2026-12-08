<!-- # Queues -->
# Queues

<!--
- [Introduction](#introduction)
    - [Connections and queues](#connections-and-queues)
- [Configuration](#configuration)
    - [Drivers](#drivers)
    - [The jobs table](#the-jobs-table)
    - [Redis](#redis)
    - [Amazon SQS](#amazon-sqs)
    - [Laravel Cloud](#laravel-cloud)
- [Creating jobs](#creating-jobs)
    - [Models in jobs](#models-in-jobs)
    - [Job names](#job-names)
    - [Debounced jobs](#debounced-jobs)
- [Dispatching jobs](#dispatching-jobs)
    - [Connections, queues, and delays](#connections-queues-and-delays)
    - [Database transactions](#database-transactions)
    - [Running a job straight away](#running-a-job-straight-away)
    - [Dispatching jobs in bulk](#dispatching-jobs-in-bulk)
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
    - [Running jobs at the same time](#running-jobs-at-the-same-time)
    - [Running workers in production](#running-workers-in-production)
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
-->
- [Introduction](#introduction)
    - [Connections and queues](#connections-and-queues)
- [Configuration](#configuration)
    - [Drivers](#drivers)
    - [The jobs table](#the-jobs-table)
    - [Redis](#redis)
    - [Amazon SQS](#amazon-sqs)
    - [Laravel Cloud](#laravel-cloud)
- [Creating jobs](#creating-jobs)
    - [Models in jobs](#models-in-jobs)
    - [Job names](#job-names)
    - [Debounced jobs](#debounced-jobs)
- [Dispatching jobs](#dispatching-jobs)
    - [Connections, queues, and delays](#connections-queues-and-delays)
    - [Database transactions](#database-transactions)
    - [Running a job straight away](#running-a-job-straight-away)
    - [Dispatching jobs in bulk](#dispatching-jobs-in-bulk)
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
    - [Running jobs at the same time](#running-jobs-at-the-same-time)
    - [Running workers in production](#running-workers-in-production)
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

<!-- While building your web application, you may have work that takes too long to do while a user waits, such as transcoding an uploaded podcast or sending a batch of emails. Queues let you hand that work to a worker as a job, so your application responds right away and the worker does the work a moment later, in another process. -->
웹 애플리케이션을 개발하다 보면 업로드된 팟캐스트를 트랜스코딩하거나 이메일을 일괄 전송하는 등 사용자가 기다리는 동안 처리하기에는 너무 오래 걸리는 작업이 있을 수 있습니다. 큐를 사용하면 이러한 작업을 잡으로 만들어 워커에 넘길 수 있으므로, 애플리케이션은 즉시 응답하고 워커는 잠시 후 다른 프로세스에서 작업을 수행합니다.

<!-- A job is a struct whose fields are the job's data, with an async `handle` method that does the work. Your handler dispatches the job, and a worker that you start with `cargo run -- queue:work` runs it. Laravel can keep queued jobs in your database, Redis, Amazon SQS, or Laravel Cloud's managed queues, and the code that dispatches and handles jobs is the same for each. -->
잡은 잡의 데이터를 필드로 가지고 작업을 수행하는 비동기 `handle` 메서드가 있는 구조체입니다. 핸들러가 잡을 디스패치하면 `cargo run -- queue:work` 명령으로 시작한 워커가 이를 실행합니다. Laravel은 큐에 들어간 잡을 데이터베이스, Redis, Amazon SQS 또는 Laravel Cloud의 관리형 큐에 저장할 수 있으며, 잡을 디스패치하고 처리하는 코드는 어느 경우든 동일합니다.

<!-- For work that doesn't need to survive a restart, [`task::background`](tasks.md#managed-background-work) runs it in the current process, without a queue. To run an event's listener on the queue, see [queued listeners](events.md#queued-listeners). -->
재시작 후에도 유지될 필요가 없는 작업은 [`task::background`](tasks.md#managed-background-work)가 큐 없이 현재 프로세스에서 실행합니다. 이벤트의 리스너를 큐에서 실행하려면 [queued listeners](events.md#queued-listeners)를 참고하세요.

<a name="connections-and-queues"></a>
<!-- ### Connections and queues -->
### Connections and queues

<!-- Before you dispatch a job, you need to know the difference between connections and queues. A connection is a backend that keeps jobs, such as your database or a Redis server. A queue is a named list of jobs on a connection, and a connection may have any number of them. -->
잡을 디스패치하기 전에 커넥션과 큐의 차이를 알아야 합니다. 커넥션은 데이터베이스나 Redis 서버처럼 잡을 저장하는 백엔드입니다. 큐는 커넥션에 있는 이름이 지정된 잡 목록이며, 하나의 커넥션에는 개수 제한 없이 큐를 둘 수 있습니다.

<!-- Every connection has a default queue, named `default`, and a job joins it unless you send the job to another queue. Separate queues let you prioritize work. For example, you may send urgent jobs to a `high` queue and have the worker run them first: -->
모든 커넥션에는 `default`라는 이름의 기본 큐가 있으며, 잡을 다른 큐로 보내지 않으면 이 큐에 들어갑니다. 큐를 분리하면 작업의 우선순위를 지정할 수 있습니다. 예를 들어 긴급한 잡을 `high` 큐로 보내고 워커가 먼저 실행하도록 할 수 있습니다:

```shell
cargo run -- queue:work --queue=high,default
```

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The skeleton defines its queue connections in `src/config/queue.rs`. `QUEUE_CONNECTION` chooses the default connection, which is `database` unless you set it, so jobs go into a `jobs` table on your default database connection. These variables change the defaults: -->
스켈레톤은 `src/config/queue.rs`에 큐 커넥션을 정의합니다. `QUEUE_CONNECTION`는 기본 커넥션을 선택하며, 별도로 설정하지 않으면 `database`이므로 잡은 기본 데이터베이스 커넥션의 `jobs` 테이블에 저장됩니다. 다음 변수로 기본값을 변경할 수 있습니다:

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `QUEUE_CONNECTION` | The default connection | `database` |
| `DB_QUEUE_CONNECTION`, `DB_QUEUE_TABLE`, `DB_QUEUE` | The `database` connection's database connection, table, and default queue | The default database connection, `jobs`, and `default` |
| `REDIS_QUEUE_CONNECTION`, `REDIS_QUEUE` | The `redis` connection's Redis connection and default queue | `default` and `default` |
| `DB_QUEUE_FAILED_CONNECTION`, `DB_QUEUE_FAILED_TABLE` | Where [failed jobs](#failed-jobs) are kept | The default database connection and `failed_jobs` |
-->
| 변수 | 설정 항목 | 기본값 |
| --- | --- | --- |
| `QUEUE_CONNECTION` | 기본 연결 | `database` |
| `DB_QUEUE_CONNECTION`, `DB_QUEUE_TABLE`, `DB_QUEUE` | `database` 연결의 데이터베이스 연결, 테이블 및 기본 큐 | 기본 데이터베이스 연결, `jobs` 및 `default` |
| `REDIS_QUEUE_CONNECTION`, `REDIS_QUEUE` | `redis` 연결의 Redis 연결 및 기본 큐 | `default` 및 `default` |
| `DB_QUEUE_FAILED_CONNECTION`, `DB_QUEUE_FAILED_TABLE` | [failed jobs](#failed-jobs)이(가) 저장되는 위치 | 기본 데이터베이스 연결 및 `failed_jobs` |

<!-- The [Amazon SQS](#amazon-sqs) and [Laravel Cloud](#laravel-cloud) connections have variables of their own. -->
[Amazon SQS](#amazon-sqs) 및 [Laravel Cloud](#laravel-cloud) 연결에는 각각 고유한 변수가 있습니다.

<!-- You may add connections of your own in the same file, and several connections may use the same driver with different settings. This `reports` connection keeps its jobs in a `report_jobs` table on the `reporting` database connection: -->
같은 파일에 자체 연결을 추가할 수 있으며, 여러 연결이 서로 다른 설정으로 같은 드라이버를 사용할 수 있습니다. 이 `reports` 연결은 `reporting` 데이터베이스 연결의 `report_jobs` 테이블에 작업을 저장합니다:

```rust
// src/config/queue.rs
use laravel::config::queue::{ConnectionConfig, DatabaseFailedJobs, DatabaseQueue, Queue, RedisQueue, SqsQueue};
use laravel::config::{self, Env};

#[config::section]
fn queue(env: &Env) -> Queue {
    let mut queue = Queue::from_env(env);

    queue.add_connection("database", DatabaseQueue::from_env(env));
    queue.add_connection("redis", RedisQueue::from_env(env));
    queue.add_connection("sqs", SqsQueue::from_env(env));
    queue.add_connection("sync", ConnectionConfig::Sync);
    queue.add_connection("discard", ConnectionConfig::Discard);
    queue.failed = DatabaseFailedJobs::from_env(env).into();

    queue.add_connection("reports", DatabaseQueue::new().connection("reporting").table("report_jobs").queue("reports"));

    queue
}
```

<a name="drivers"></a>
<!-- ### Drivers -->
### Drivers

<!-- Each connection uses one of these drivers: -->
각 연결은 다음 드라이버 중 하나를 사용합니다:

<!--
| Driver | Keeps jobs |
| --- | --- |
| `database` | In a [table](#the-jobs-table) on one of your [database connections](database.md) |
| `redis` | In [Redis](#redis). Needs the `redis` feature |
| `sqs` | In [Amazon SQS](#amazon-sqs) queues. Needs the `sqs` feature |
| `cloud` | In [Laravel Cloud's managed queues](#laravel-cloud). Needs the `sqs` feature |
| `sync` | Nowhere. Each job runs as soon as you dispatch it, in the same process, and its error is returned from the dispatch |
| `discard` | Nowhere. The driver discards each job |
-->
| 드라이버 | 작업 보관 |
| --- | --- |
| `database` | [database connections](database.md) 중 하나의 [table](#the-jobs-table)에 저장 |
| `redis` | [Redis](#redis)에 보관. `redis` 기능 필요 |
| `sqs` | [Amazon SQS](#amazon-sqs) 큐에 보관. `sqs` 기능 필요 |
| `cloud` | [Laravel Cloud's managed queues](#laravel-cloud)에 보관. `sqs` 기능 필요 |
| `sync` | 어디에도 보관하지 않습니다. 각 작업은 디스패치하는 즉시 동일한 프로세스에서 실행되며, 작업의 오류는 디스패치 호출에서 반환됩니다 |
| `discard` | 어디에도 보관하지 않습니다. 드라이버가 각 작업을 폐기합니다 |

<!-- The `sync` connection is handy in local development when you don't want to run a worker, and tests use it by default. To turn queued work off, set `QUEUE_CONNECTION=discard`. -->
`sync` 연결은 워커를 실행하고 싶지 않은 로컬 개발 환경에서 유용하며, 테스트에서는 기본적으로 이 연결을 사용합니다. 큐에 넣은 작업의 실행을 끄려면 `QUEUE_CONNECTION=discard`을 설정하세요.

<a name="the-jobs-table"></a>
<a name="the-failed-jobs-table"></a>
<!-- ### The jobs table -->
### The jobs table

<!-- The `database` driver keeps jobs in a `jobs` table, and moves the jobs that [fail for good](#failed-jobs) to a `failed_jobs` table, so you can retry them later. The skeleton's `create_jobs_table` migration creates both tables, so run your migrations before you dispatch jobs: -->
`database` 드라이버는 작업을 `jobs` 테이블에 저장하고, [fail for good](#failed-jobs) 작업을 나중에 재시도할 수 있도록 `failed_jobs` 테이블로 옮깁니다. 스켈레톤의 `create_jobs_table` 마이그레이션이 두 테이블을 모두 생성하므로, 작업을 디스패치하기 전에 마이그레이션을 실행하세요:

```shell
cargo run -- migrate
```

<!-- If you change `DB_QUEUE_TABLE` or `DB_QUEUE_FAILED_TABLE`, change the table names in that migration too. Failed jobs go to the `failed_jobs` table whichever driver keeps your queued jobs, except on Laravel Cloud. If you'd rather not keep failed jobs at all, set `queue.failed` in `src/config/queue.rs`: -->
`DB_QUEUE_TABLE` 또는 `DB_QUEUE_FAILED_TABLE`을 변경하면 해당 마이그레이션의 테이블 이름도 변경하세요. Laravel Cloud를 제외하면, 큐에 넣은 작업을 어떤 드라이버가 저장하든 실패한 작업은 `failed_jobs` 테이블에 저장됩니다. 실패한 작업을 아예 보관하지 않으려면 `src/config/queue.rs`에서 `queue.failed`을 설정하세요:

```rust
// src/config/queue.rs
use laravel::config::queue::FailedJobs;

queue.failed = FailedJobs::Discard;
```

<a name="redis"></a>
<!-- ### Redis -->
### Redis

<!-- To keep jobs in Redis, enable Laravel's `redis` feature in your `Cargo.toml`, configure a [Redis connection](redis.md), and set `QUEUE_CONNECTION=redis`: -->
Redis에 작업을 저장하려면 `Cargo.toml`에서 Laravel의 `redis` 기능을 활성화하고, [Redis connection](redis.md)을 구성한 다음, `QUEUE_CONNECTION=redis`을 설정하세요:

```toml
laravel-rust = { path = "../rust-framework", features = ["database-postgres", "redis"] }
```

<!-- Keep your jobs in a different Redis database from your [cache](cache.md), because clearing the cache deletes every key in the cache's database. By default, the `default` Redis connection uses database 0 and the `cache` connection uses database 1. If `REDIS_URL` names a database, both connections use it, so give the queue a Redis connection of its own. Laravel doesn't prefix the queue's keys, so applications that share a Redis server need different databases too. -->
캐시를 비우면 캐시 데이터베이스의 모든 키가 삭제되므로, 작업은 [cache](cache.md)과 다른 Redis 데이터베이스에 저장하세요. 기본적으로 `default` Redis 연결은 데이터베이스 0을 사용하고, `cache` 연결은 데이터베이스 1을 사용합니다. `REDIS_URL`이 데이터베이스를 지정하면 두 연결 모두 해당 데이터베이스를 사용하므로, 큐에 전용 Redis 연결을 지정하세요. Laravel은 큐의 키에 접두사를 붙이지 않으므로, Redis 서버를 공유하는 애플리케이션도 서로 다른 데이터베이스를 사용해야 합니다.

<a name="blocking"></a>
<!-- #### Blocking -->
#### Blocking

<!-- By default, a worker that finds no job waits for `--sleep` seconds before it checks again. With `block_for`, the worker instead waits on Redis for up to that long, and takes a job the moment it's pushed: -->
기본적으로 워커는 작업을 찾지 못하면 `--sleep`초 동안 기다린 후 다시 확인합니다. `block_for`을 사용하면 워커는 대신 Redis에서 최대 해당 시간만큼 대기하다가 작업이 푸시되는 즉시 가져옵니다:

```rust
// src/config/queue.rs
use laravel::config::queue::RedisQueue;

queue.add_connection("redis", RedisQueue::from_env(env).block_for(5.seconds()));
```

<!-- `block_for` doesn't work with a Redis Cluster. -->
`block_for`은 Redis Cluster에서 작동하지 않습니다.

<a name="amazon-sqs"></a>
<!-- ### Amazon SQS -->
### Amazon SQS

<!-- To keep jobs in [Amazon SQS](https://aws.amazon.com/sqs/) queues, enable Laravel's `sqs` feature in your `Cargo.toml`, and set `QUEUE_CONNECTION=sqs`: -->
[Amazon SQS](https://aws.amazon.com/sqs/) 큐에 작업을 저장하려면 `Cargo.toml`에서 Laravel의 `sqs` 기능을 활성화하고, `QUEUE_CONNECTION=sqs`을 설정하세요:

```toml
laravel-rust = { path = "../rust-framework", features = ["database-postgres", "sqs"] }
```

<!-- The `sqs` connection reads these variables: -->
`sqs` 연결은 다음 변수를 읽습니다:

<!--
| Variable | Meaning | Default |
| --- | --- | --- |
| `AWS_DEFAULT_REGION` | The AWS region | The region the AWS SDK finds, such as `AWS_REGION` |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | An access key | The credentials the AWS SDK finds, such as a container's role |
| `SQS_PREFIX` | The start of every queue's URL, such as `https://sqs.us-east-1.amazonaws.com/123456789012` | Look each queue's URL up by its name |
| `SQS_SUFFIX` | Appended to every queue's name, such as `-production` | None |
| `SQS_QUEUE` | The connection's default queue | `default` |
| `AWS_ENDPOINT_URL_SQS` | Another SQS endpoint, such as a local emulator's | AWS's endpoint for the region |
| `SQS_OVERFLOW_ENABLED`, `SQS_OVERFLOW_STORE` | Whether payloads too large for SQS go into a cache store, and which store | Off, and the default store |
-->
| 변수 | 의미 | 기본값 |
| --- | --- | --- |
| `AWS_DEFAULT_REGION` | AWS 리전 | AWS SDK가 찾은 리전(예: `AWS_REGION`) |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | 액세스 키 | 컨테이너의 역할 등 AWS SDK가 찾은 자격 증명 |
| `SQS_PREFIX` | 모든 큐 URL의 시작 부분(예: `https://sqs.us-east-1.amazonaws.com/123456789012`) | 이름으로 각 큐의 URL 조회 |
| `SQS_SUFFIX` | 모든 큐 이름 뒤에 추가되는 값(예: `-production`) | 없음 |
| `SQS_QUEUE` | 연결의 기본 큐 | `default` |
| `AWS_ENDPOINT_URL_SQS` | 로컬 에뮬레이터의 엔드포인트와 같은 다른 SQS 엔드포인트 | 해당 리전의 AWS 엔드포인트 |
| `SQS_OVERFLOW_ENABLED`, `SQS_OVERFLOW_STORE` | SQS에 담기에는 너무 큰 페이로드를 캐시 저장소에 저장할지 여부와 사용할 저장소 | 비활성화, 기본 저장소 |

<!-- Each queue name is an SQS queue. With the prefix and suffix above, the queue `emails` is `https://sqs.us-east-1.amazonaws.com/123456789012/emails-production`. Laravel doesn't create SQS queues, so create them in AWS first. To have an idle worker wait for jobs on a long poll, set each queue's receive message wait time in AWS, up to 20 seconds. -->
각 큐 이름은 하나의 SQS 큐에 해당합니다. 위의 접두사와 접미사를 적용하면 큐 `emails`의 URL은 `https://sqs.us-east-1.amazonaws.com/123456789012/emails-production`입니다. Laravel은 SQS 큐를 생성하지 않으므로 먼저 AWS에서 생성하세요. 유휴 워커가 롱 폴링으로 작업을 기다리게 하려면 AWS에서 각 큐의 메시지 수신 대기 시간을 최대 20초로 설정하세요.

<!-- You may dispatch jobs with a delay longer than SQS's 15-minute limit, and they run once they're due. Failed jobs from SQS go to the [`failed_jobs` table](#the-jobs-table), so the `sqs` driver needs a database feature too, unless you discard failed jobs. -->
SQS의 15분 제한보다 긴 지연 시간을 지정하여 작업을 디스패치할 수 있으며, 실행 시점이 되면 작업이 실행됩니다. SQS에서 실패한 작업은 [`failed_jobs` table](#the-jobs-table)에 저장되므로, 실패한 작업을 폐기하지 않는 한 `sqs` 드라이버에도 데이터베이스 기능이 필요합니다.

<a name="fifo-queues"></a>
<!-- #### FIFO queues -->
#### FIFO queues

<!-- A queue whose name ends in `.fifo` is an SQS FIFO queue, which runs each message group's jobs one at a time, in the order you dispatched them. A suffix goes before `.fifo`, so `orders.fifo` becomes `orders-production.fifo`. Choose a job's group with `on_group`. Jobs dispatched without a group share one group. This handler ships an order, and keeps each customer's orders in order: -->
이름이 `.fifo`로 끝나는 큐는 SQS FIFO 큐이며, 각 메시지 그룹의 작업을 디스패치한 순서대로 한 번에 하나씩 실행합니다. 접미사는 `.fifo` 앞에 붙으므로 `orders.fifo`는 `orders-production.fifo`가 됩니다. `on_group`로 작업의 그룹을 선택하세요. 그룹 없이 디스패치한 작업은 하나의 그룹을 공유합니다. 이 핸들러는 주문을 배송하며, 각 고객의 주문 순서를 유지합니다:

```rust
use laravel::routing::Params;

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

<!-- A FIFO queue drops a job whose deduplication ID matches another job's from the last five minutes. Each job gets a unique ID unless you give it one with `deduplication_id`, so a job you dispatch twice runs twice by default: -->
FIFO 큐는 중복 제거 ID가 지난 5분 내의 다른 작업과 일치하는 작업을 버립니다. `deduplication_id`로 ID를 지정하지 않으면 각 작업에 고유한 ID가 부여되므로, 기본적으로 두 번 디스패치한 작업은 두 번 실행됩니다:

```rust
ShipOrder { order_id }
    .dispatch()
    .on_queue("orders.fifo")
    .deduplication_id(format!("ship-order-{order_id}"))
    .await?;
```

<!-- A FIFO queue can't delay a job, so dispatch delayed jobs to a standard queue. -->
FIFO 큐는 작업을 지연시킬 수 없으므로 지연 작업은 표준 큐로 디스패치하세요.

<a name="large-payloads"></a>
<!-- #### Large payloads -->
#### Large payloads

<!-- An SQS message holds at most 1 MiB, and dispatching a larger job fails. To dispatch larger jobs, set `SQS_OVERFLOW_ENABLED=true`. A payload too large for SQS then goes into a [cache](cache.md) store, and the message carries its key. `SQS_OVERFLOW_STORE` names the store, or leave it out to use the default store. Use a store that every process shares, such as `database` or `redis`. -->
SQS 메시지에는 최대 1 MiB를 담을 수 있으며, 이보다 큰 작업을 디스패치하면 실패합니다. 더 큰 작업을 디스패치하려면 `SQS_OVERFLOW_ENABLED=true`를 설정하세요. 그러면 SQS에 담기에 너무 큰 페이로드는 [cache](cache.md) 저장소에 저장되고, 메시지에는 해당 키가 담깁니다. `SQS_OVERFLOW_STORE`로 저장소 이름을 지정하거나, 생략하여 기본 저장소를 사용하세요. `database` 또는 `redis`처럼 모든 프로세스가 공유하는 저장소를 사용하세요.

<a name="laravel-cloud"></a>
<!-- ### Laravel Cloud -->
### Laravel Cloud

<!-- On [Laravel Cloud](https://cloud.laravel.com), an application with managed queues gets a `cloud` connection with no configuration. Enable the `sqs` feature, and set `QUEUE_CONNECTION=cloud` to use it for every job. -->
[Laravel Cloud](https://cloud.laravel.com)에서는 관리형 큐를 사용하는 애플리케이션에 별도 설정 없이 `cloud` 연결이 제공됩니다. 모든 작업에 이 연결을 사용하려면 `sqs` 기능을 활성화하고 `QUEUE_CONNECTION=cloud`를 설정하세요.

<!-- Managed queues are SQS queues, so they work as the [`sqs` driver](#amazon-sqs) describes, including [FIFO queues](#fifo-queues) and [large payloads](#large-payloads). Laravel Cloud's queue settings may turn on overflow, and so may `CLOUD_QUEUE_OVERFLOW_ENABLED` and `CLOUD_QUEUE_OVERFLOW_STORE`. The Laravel Cloud dashboard shows each job's progress, and keeps the jobs that fail for good instead of your `failed_jobs` table, so you retry and delete those jobs from the dashboard. -->
관리형 큐는 SQS 큐이므로 [FIFO queues](#fifo-queues) 및 [large payloads](#large-payloads)를 포함하여 [`sqs` driver](#amazon-sqs)에 설명된 대로 작동합니다. Laravel Cloud의 큐 설정으로 오버플로를 활성화할 수 있으며, `CLOUD_QUEUE_OVERFLOW_ENABLED` 및 `CLOUD_QUEUE_OVERFLOW_STORE`로도 활성화할 수 있습니다. Laravel Cloud 대시보드는 각 작업의 진행 상황을 보여 주고, 최종적으로 실패한 작업을 `failed_jobs` 테이블 대신 보관하므로 대시보드에서 해당 작업을 재시도하고 삭제합니다.

<a name="creating-jobs"></a>
<!-- ## Creating jobs -->
## Creating jobs

<!-- A job is a struct that derives `Queueable`, with `#[job]` on the `impl` that holds its `handle` method. Put jobs in any module, such as `src/jobs/`. There's nothing to register. -->
작업은 `Queueable`를 파생하는 구조체이며, `handle` 메서드를 담고 있는 `impl`에 `#[job]`이 붙습니다. 작업은 `src/jobs/` 같은 어떤 모듈에든 둘 수 있습니다. 등록할 것은 없습니다.

<!-- The examples on this page come from a podcast publishing app, which needs to process each uploaded podcast before it's published. This job does that work for the `Podcast` model: -->
이 페이지의 예제는 업로드된 각 팟캐스트를 게시하기 전에 처리해야 하는 팟캐스트 게시 앱에서 가져왔습니다. 이 작업은 `Podcast` 모델에 대해 해당 처리를 수행합니다:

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

<!-- The queue stores the job's fields until a worker runs it, so a job carries plain data and [models](#models-in-jobs), not database connections or open files. Here, the job carries the podcast's ID and reads the podcast when it runs. -->
큐는 워커가 작업을 실행할 때까지 작업의 필드를 저장하므로, 작업에는 데이터베이스 연결이나 열린 파일이 아니라 일반 데이터와 [models](#models-in-jobs)이 담깁니다. 여기서는 작업에 팟캐스트의 ID를 담고, 실행 시 팟캐스트를 읽습니다.

<!-- `handle` consumes the job and returns `()` or `laravel::Result<()>`. Besides `self`, it may take [services](container.md) as `Inject<T>`, [config sections](configuration.md#your-own-config-sections) as `Section<T>`, and the job's [`&Attempt`](#inside-a-job), in any order. -->
`handle`는 작업을 소비하고 `()` 또는 `laravel::Result<()>`를 반환합니다. `self` 외에도 [services](container.md)을 `Inject<T>`로, [config sections](configuration.md#your-own-config-sections)을 `Section<T>`로, 그리고 작업의 [`&Attempt`](#inside-a-job)을 순서에 관계없이 받을 수 있습니다.

<!-- Each job runs in a fresh [application context](context.md), so `config`, `resolve`, URLs, and `once` all work, but there's no request or session. The context starts with the [context values](context.md#adding-values) of the code that dispatched the job, so a value such as the current tenant carries over to the job. -->
각 작업은 새로운 [application context](context.md)에서 실행되므로 `config`, `resolve`, URL, `once`이 모두 작동하지만, 요청이나 세션은 없습니다. 컨텍스트는 작업을 디스패치한 코드의 [context values](context.md#adding-values)으로 시작하므로, 현재 테넌트 같은 값이 작업에 전달됩니다.

<a name="models-in-jobs"></a>
<!-- ### Models in jobs -->
### Models in jobs

<!-- A job's fields may hold models. The queue stores only each model's key. Before `handle` runs, the worker reads the row again, so the job sees the row as it is then, not as it was when you dispatched the job: -->
작업의 필드에는 모델을 담을 수 있습니다. 큐는 각 모델의 키만 저장합니다. `handle`가 실행되기 전에 워커가 행을 다시 읽으므로, 작업은 디스패치 당시의 행이 아니라 실행 시점의 행을 보게 됩니다:

```rust
// src/jobs/send_welcome_email.rs
use laravel::queue::{Queueable, job};

use crate::models::User;

#[derive(Queueable)]
pub struct SendWelcomeEmail {
    pub user: User,
}

#[job]
impl SendWelcomeEmail {
    async fn handle(self) -> laravel::Result<()> {
        // Send the welcome email to self.user.email...

        Ok(())
    }
}
```

<!-- Dispatch the job with the model, as in `SendWelcomeEmail { user }.dispatch().await?`. An `Option<User>` or `Vec<User>` field works the same way. The worker reads the model without its relationships, so load the ones `handle` needs, as in `self.user.load(User::posts).await?`. -->
`SendWelcomeEmail { user }.dispatch().await?`처럼 모델과 함께 작업을 디스패치하세요. `Option<User>` 또는 `Vec<User>` 필드도 같은 방식으로 작동합니다. 워커는 관계 없이 모델을 읽으므로, `self.user.load(User::posts).await?`처럼 `handle`에 필요한 관계를 로드하세요.

<!-- If a model's row is gone by the time the job runs, the job fails for good with a `MissingModels` error, because a retry can't bring the row back. A `Vec<User>` field instead leaves out the users whose rows are gone, and the job runs with the rest. When a missing row means the work no longer matters, add `delete_when_missing_models` to delete the job instead: -->
작업이 실행될 때 모델의 행이 사라진 상태라면, 재시도로 행을 되살릴 수 없으므로 작업은 `MissingModels` 오류와 함께 영구적으로 실패합니다. 반면 `Vec<User>` 필드는 행이 사라진 사용자를 제외하고, 작업은 나머지 사용자로 실행됩니다. 행이 없으면 더 이상 작업할 필요가 없는 경우, `delete_when_missing_models`를 추가하여 대신 작업을 삭제하세요:

```rust
#[job(delete_when_missing_models)]
impl SendWelcomeEmail {
    // ...
}
```

<a name="job-names"></a>
<!-- ### Job names -->
### Job names

<!-- The queue stores each job under a name, and finds the job's type by that name when it runs. The name defaults to the type's path, such as `app::jobs::ProcessPodcast`, so if you move or rename the type, the jobs already on the queue have no type to run. To keep a job's name stable, give it one: -->
큐는 각 작업을 이름으로 저장하고, 실행할 때 해당 이름으로 작업의 타입을 찾습니다. 기본 이름은 `app::jobs::ProcessPodcast`과 같은 타입의 경로이므로, 타입을 이동하거나 이름을 바꾸면 이미 큐에 있는 작업에는 실행할 타입이 없어집니다. 작업 이름을 일정하게 유지하려면 이름을 지정하세요:

```rust
#[job(name = "podcasts.process")]
impl ProcessPodcast {
    // ...
}
```

<!-- Jobs already on the queue keep the fields you dispatched them with. When you add a field, give it a default with `#[serde(default)]`, so those jobs still run. To rename a field, keep its old name as an `alias`: -->
이미 큐에 있는 작업은 디스패치할 때의 필드를 유지합니다. 필드를 추가할 때는 해당 작업이 계속 실행될 수 있도록 `#[serde(default)]`으로 기본값을 지정하세요. 필드 이름을 바꾸려면 이전 이름을 `alias`로 유지하세요:

```rust
#[derive(Queueable)]
pub struct ProcessPodcast {
    #[serde(alias = "podcast_id")]
    pub episode_id: i64,
    #[serde(default)]
    pub transcribe: bool,
}
```

<!-- A model field takes `#[serde(default)]` only as an `Option` or a `Vec`. -->
모델 필드는 `Option` 또는 `Vec` 형태로만 `#[serde(default)]`을 받습니다.

<a name="debounced-jobs"></a>
<!-- ### Debounced jobs -->
### Debounced jobs

<!-- Sometimes only the latest of many quick dispatches needs to run. For example, a post that's edited three times in a few seconds needs its search index updated once, not three times. Give the job a `debounce_for` option, and a `debounce_id` method that says which dispatches replace each other: -->
때로는 짧은 시간에 여러 번 디스패치된 작업 중 가장 최근 작업만 실행하면 됩니다. 예를 들어, 몇 초 사이에 세 번 수정된 게시물의 검색 인덱스는 세 번이 아니라 한 번만 업데이트하면 됩니다. 작업에 `debounce_for` 옵션을 지정하고, 어떤 디스패치가 서로를 대체하는지 나타내는 `debounce_id` 메서드를 정의하세요:

```rust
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

<!-- Each dispatch waits 30 seconds before it may run. When a dispatch's turn comes, the queue removes it without running it if a later dispatch for the same post is waiting. `debounce_id` may return any type that implements `Display`. Without it, every dispatch of the job replaces the ones before it. -->
각 디스패치는 실행할 수 있을 때까지 30초를 기다립니다. 디스패치의 차례가 되었을 때 같은 게시물에 대해 더 나중에 이루어진 디스패치가 대기 중이면, 큐는 해당 디스패치를 실행하지 않고 제거합니다. `debounce_id`는 `Display`를 구현하는 어떤 타입이든 반환할 수 있습니다. 이 메서드가 없으면 작업이 디스패치될 때마다 이전 디스패치들을 대체합니다.

<!-- A post that's edited all day would never have its index updated, because each edit replaces the waiting dispatch. To cap the wait, add `max_wait`. Once the oldest waiting dispatch is 2 minutes old, the next dispatch runs without waiting: -->
하루 종일 수정되는 게시물은 수정할 때마다 대기 중인 디스패치가 대체되므로 인덱스가 전혀 업데이트되지 않습니다. 대기 시간에 상한을 두려면 `max_wait`를 추가하세요. 가장 오래 대기 중인 디스패치가 2분이 지나면 다음 디스패치는 기다리지 않고 실행됩니다:

```rust
#[job(debounce_for = 30.seconds(), max_wait = 2.minutes())]
```

<!-- The queue records each debounce ID's latest dispatch in your default [cache](cache.md) store, so use a store that every process shares, such as `database` or `redis`. The `sync` connection runs every dispatch straight away, so it doesn't debounce. -->
큐는 각 디바운스 ID의 가장 최근 디스패치를 기본 [cache](cache.md) 저장소에 기록하므로, `database` 또는 `redis`처럼 모든 프로세스가 공유하는 저장소를 사용하세요. `sync` 연결은 모든 디스패치를 즉시 실행하므로 디바운스를 적용하지 않습니다.

<a name="dispatching-jobs"></a>
<!-- ## Dispatching jobs -->
## Dispatching jobs

<!-- Once you've written a job, dispatch it from the code that has the work to hand off. `#[job]` gives the job a `dispatch` method, which pushes the job to the default connection when you await it. This handler creates a podcast, then queues it for processing: -->
작업을 작성한 후에는 처리할 일을 넘겨줄 코드에서 작업을 디스패치하세요. `#[job]`는 작업에 `dispatch` 메서드를 제공하며, 이 메서드를 await하면 작업이 기본 연결로 전달됩니다. 이 핸들러는 팟캐스트를 생성한 다음 처리를 위해 큐에 넣습니다:

```rust
use laravel::model::create;
use laravel::validation::Valid;

use crate::jobs::ProcessPodcast;

#[laravel::form]
#[validate(anyone)]
pub struct NewPodcast {
    #[validate(required, max_length = 255)]
    title: String,
}

pub async fn store(Valid(form): Valid<NewPodcast>) -> laravel::Result<Redirect> {
    let podcast = create!(Podcast { title: &form.title }).await?;

    ProcessPodcast { podcast_id: podcast.id }.dispatch().await?;

    Ok(Redirect::to("/podcasts"))
}
```

<!-- Awaiting returns the job's `JobId`, the same ID that `attempt.id()` and the [failed jobs](#failed-jobs) commands show. You may dispatch jobs from handlers, commands, scheduled tasks, listeners, and other jobs. -->
await하면 작업의 `JobId`가 반환되며, 이는 `attempt.id()` 및 [failed jobs](#failed-jobs) 명령에 표시되는 것과 동일한 ID입니다. 핸들러, 명령, 예약된 작업, 리스너 및 다른 작업에서 작업을 디스패치할 수 있습니다.

<a name="connections-queues-and-delays"></a>
<!-- ### Connections, queues, and delays -->
### Connections, queues, and delays

<!-- Before you await the dispatch in `store`, you may choose the job's connection and queue, and delay it: -->
`store`에서 디스패치를 await하기 전에 작업의 연결과 큐를 선택하고 지연 시간을 지정할 수 있습니다:

```rust
ProcessPodcast { podcast_id: podcast.id }
    .dispatch()
    .on_connection("redis")
    .on_queue("podcasts")
    .delay(10.minutes())
    .await?;
```

<!-- `delay` also takes a `Timestamp` or `Zoned` to wait until. The `sync` connection runs jobs straight away, whatever their delay. -->
`delay`는 기다릴 시점을 나타내는 `Timestamp` 또는 `Zoned`도 받습니다. `sync` 연결은 지연 시간에 관계없이 작업을 즉시 실행합니다.

<!-- To send every dispatch of a job to one queue, give the job a [`queue` option](#job-options) instead: `#[job(queue = "podcasts")]`. A dispatch's `on_queue` overrides it. -->
작업을 디스패치할 때마다 하나의 큐로 보내려면 작업에 [`queue` option](#job-options)을 지정하세요: `#[job(queue = "podcasts")]`. 디스패치의 `on_queue`가 이 설정을 재정의합니다.

<a name="database-transactions"></a>
<!-- ### Database transactions -->
### Database transactions

<!-- A job dispatched inside a [database transaction](database.md#transactions) waits for the transaction to commit, and a rollback discards it. That way, a worker never runs the job before the data it needs is committed. Here's the `store` handler's insert and dispatch in a transaction: -->
[database transaction](database.md#transactions) 내에서 디스패치된 작업은 트랜잭션이 커밋될 때까지 기다리며, 롤백되면 폐기됩니다. 따라서 워커는 작업에 필요한 데이터가 커밋되기 전에 작업을 실행하지 않습니다. 다음은 트랜잭션 내에서 수행하는 `store` 핸들러의 삽입과 디스패치입니다:

```rust
use laravel::db;
use laravel::model::create;

db::transaction(async |_tx| {
    let podcast = create!(Podcast { title: &form.title }).await?;

    ProcessPodcast { podcast_id: podcast.id }.dispatch().await?;

    Ok(())
})
.await?;
```

<!-- Inside the transaction, `dispatch` returns the job's ID straight away, and the queue gets the job once the transaction commits. If the push fails after the commit, the transaction returns an error, but the data stays committed, as [after-commit work](database.md#after-commit-work-from-business-logic) describes. Dispatch the job again on its own rather than retrying the transaction. -->
트랜잭션 내에서 `dispatch`는 작업의 ID를 즉시 반환하며, 트랜잭션이 커밋되면 큐가 작업을 받습니다. 커밋 후 푸시가 실패하면 트랜잭션은 오류를 반환하지만, [after-commit work](database.md#after-commit-work-from-business-logic)에서 설명하는 것처럼 데이터는 커밋된 상태로 유지됩니다. 트랜잭션을 재시도하는 대신 작업만 별도로 다시 디스패치하세요.

<!-- [Events](events.md#database-transactions) dispatched in a transaction wait for the commit in the same way. -->
트랜잭션 내에서 디스패치된 [Events](events.md#database-transactions)도 같은 방식으로 커밋을 기다립니다.

<a name="running-a-job-straight-away"></a>
<!-- ### Running a job straight away -->
### Running a job straight away

<!-- To run a job now, in the current process, call `dispatch_sync`: -->
현재 프로세스에서 작업을 즉시 실행하려면 `dispatch_sync`를 호출하세요:

```rust
ProcessPodcast { podcast_id: podcast.id }.dispatch_sync().await?;
```

<!-- The job runs as a worker would run it, and `dispatch_sync` returns its error. Unlike `dispatch`, it doesn't wait for a database transaction to commit. The job runs inside the transaction, so it sees the transaction's rows. -->
작업은 워커가 실행하는 것과 같은 방식으로 실행되며, `dispatch_sync`는 작업의 오류를 반환합니다. `dispatch`와 달리 데이터베이스 트랜잭션이 커밋될 때까지 기다리지 않습니다. 작업은 트랜잭션 내부에서 실행되므로 해당 트랜잭션의 행을 볼 수 있습니다.

<a name="dispatching-jobs-in-bulk"></a>
<!-- ### Dispatching jobs in bulk -->
### Dispatching jobs in bulk

<!-- To dispatch many jobs at once, pass them to `queue::bulk`. The queue pushes them in as few requests to the backend as it can, rather than one request for each job. This dispatches a job for each of a podcast's subscribers: -->
여러 작업을 한 번에 디스패치하려면 `queue::bulk`에 전달하세요. 큐는 작업마다 요청을 하나씩 보내는 대신, 가능한 한 적은 수의 요청으로 작업을 백엔드에 넣습니다. 다음은 팟캐스트의 각 구독자에 대해 작업을 디스패치합니다:

```rust
use laravel::queue;

let subscriber_ids = Subscriber::query()
    .filter(Subscriber::podcast_id.eq(podcast.id))
    .pluck(Subscriber::id)
    .await?;

let jobs = subscriber_ids.into_iter().map(|subscriber_id| NotifySubscriber { podcast_id: podcast.id, subscriber_id });

queue::bulk(jobs).on_queue("notifications").await?;
```

<!-- `queue::bulk` takes a job, an iterator of jobs of one type, or a tuple of jobs of different types, and returns their IDs in order. If the queue can't push a job, the jobs before it may already be on the queue. To track the jobs together, or to run code once they've all finished, use a [batch](#job-batches). -->
`queue::bulk`는 작업 하나, 같은 타입의 작업으로 이루어진 이터레이터 또는 서로 다른 타입의 작업으로 이루어진 튜플을 받아 ID를 순서대로 반환합니다. 큐에 작업을 넣지 못하면, 그 앞의 작업들은 이미 큐에 들어가 있을 수 있습니다. 작업을 함께 추적하거나 모든 작업이 완료된 후 코드를 실행하려면 [batch](#job-batches)를 사용하세요.

<a name="job-options"></a>
<a name="how-jobs-are-retried"></a>
<!-- ## Retries and timeouts -->
## Retries and timeouts

<!-- A job that fails, by returning an error or panicking, runs only once by default. `#[job]` takes options that let it try again, and that limit how long it runs: -->
오류를 반환하거나 패닉이 발생하여 실패한 작업은 기본적으로 한 번만 실행됩니다. `#[job]`는 재시도를 허용하고 실행 시간을 제한하는 옵션을 받습니다:

```rust
use laravel::queue::job;

#[job(queue = "podcasts", tries = 3, backoff = [10.seconds(), 1.minutes()], timeout = 2.minutes())]
impl ProcessPodcast {
    // ...
}
```

<!-- With these options, a job that keeps failing waits 10 seconds before its second run and a minute before its third, then fails for good. A `backoff` list gives each retry its own wait, and its last wait repeats. -->
이 옵션을 사용하면 계속 실패하는 작업은 두 번째 실행 전에 10초, 세 번째 실행 전에 1분을 기다린 후 최종적으로 실패합니다. `backoff` 목록은 각 재시도에 개별 대기 시간을 지정하며, 마지막 대기 시간이 반복됩니다.

<!--
| Option | Meaning | Default |
| --- | --- | --- |
| `queue = "podcasts"` | The queue the job joins, unless its dispatch names another | The connection's queue |
| `tries = 3` | How many times the job may run, releases included | `1` |
| `backoff = 30.seconds()` | How long to wait before each retry, or a list such as `[10.seconds(), 1.minutes()]` | No wait |
| `timeout = 2.minutes()` | How long one run may take | 60 seconds |
| `retry_for = 1.hours()` | How long after its dispatch the job may keep running again. Replaces `tries` | No limit |
| `max_errors = 3` | How many runs may fail. See [Limiting errors](#limiting-errors) | No limit besides `tries` |
| `debounce_for`, `max_wait` | See [Debounced jobs](#debounced-jobs) | Not debounced |
| `name = "podcasts.process"` | See [Job names](#job-names) | The type's path |
| `delete_when_missing_models` | See [Models in jobs](#models-in-jobs) | The job fails |
-->
| 옵션 | 의미 | 기본값 |
| --- | --- | --- |
| `queue = "podcasts"` | 디스패치 시 다른 큐를 지정하지 않는 한 작업이 들어가는 큐 | 연결의 큐 |
| `tries = 3` | 작업이 실행될 수 있는 횟수(해제 포함) | `1` |
| `backoff = 30.seconds()` | 각 재시도 전 대기 시간 또는 `[10.seconds(), 1.minutes()]`과 같은 목록 | 대기 없음 |
| `timeout = 2.minutes()` | 한 번의 실행에 허용되는 시간 | 60초 |
| `retry_for = 1.hours()` | 작업이 디스패치된 후 다시 실행될 수 있는 기간. `tries`을 대체함 | 제한 없음 |
| `max_errors = 3` | 실패할 수 있는 실행 횟수. [Limiting errors](#limiting-errors) 참조 | `tries` 외에는 제한 없음 |
| `debounce_for`, `max_wait` | [Debounced jobs](#debounced-jobs) 참고 | 디바운스 적용 안 함 |
| `name = "podcasts.process"` | [Job names](#job-names) 참조 | 타입의 경로 |
| `delete_when_missing_models` | [Models in jobs](#models-in-jobs) 참조 | 작업이 실패함 |

<!-- A job's options are part of its type, so changing them also changes the jobs already on the queue. -->
작업의 옵션은 해당 타입의 일부이므로, 옵션을 변경하면 이미 큐에 있는 작업도 변경됩니다.

<!-- A timeout stops the job at its next `.await` and fails the run with a `JobTimedOut` error. A job that blocks its thread without awaiting can't be stopped, so run blocking code in [`task::spawn_blocking`](tasks.md#blocking-work). -->
시간 초과가 발생하면 작업은 다음 `.await`에서 중단되고 해당 실행은 `JobTimedOut` 오류로 실패합니다. await 없이 스레드를 차단하는 작업은 중단할 수 없으므로, 블로킹 코드는 [`task::spawn_blocking`](tasks.md#blocking-work)에서 실행하세요.

<!-- When a job fails for good, the worker moves it to the [failed jobs table](#failed-jobs), runs its [`failed` hook](#handling-failures), and reports the error to your [exception reporting](errors.md#reporting-errors). -->
작업이 최종적으로 실패하면 워커는 작업을 [failed jobs table](#failed-jobs)로 이동하고, 해당 작업의 [`failed` hook](#handling-failures)을 실행한 다음, [exception reporting](errors.md#reporting-errors)에 오류를 보고합니다.

<a name="limiting-errors"></a>
<!-- ### Limiting errors -->
### Limiting errors

<!-- A job that [releases itself](#releasing-deleting-and-failing) often, such as one waiting on a rate limit, needs many runs, but should still give up if it keeps failing. Give it a `retry_for`, so it may release itself for as long as that allows, and a `max_errors`, so it fails for good after that many errors: -->
요청 제한으로 대기하는 작업처럼 [releases itself](#releasing-deleting-and-failing)을 자주 하는 작업은 여러 번 실행되어야 하지만, 계속 실패한다면 결국 포기해야 합니다. `retry_for`을 지정하여 허용된 시간 동안 작업이 자신을 큐에 다시 넣을 수 있게 하고, `max_errors`을 지정하여 그만큼 오류가 발생하면 최종적으로 실패하도록 하세요:

```rust
#[job(retry_for = 1.hours(), max_errors = 3)]
impl SyncContacts {
    // ...
}
```

<!-- The worker counts each job's errors in your default [cache](cache.md) store, so use a store that all your workers share, such as `database` or `redis`. -->
워커는 기본 [cache](cache.md) 저장소에서 각 작업의 오류 횟수를 집계하므로, `database` 또는 `redis`처럼 모든 워커가 공유하는 저장소를 사용하세요.

<a name="inside-a-job"></a>
<!-- ## Inside a job -->
## Inside a job

<!-- A job's `handle` may take an `&Attempt`, which describes the current run. `number()` counts the runs, starting at 1, and `id()` is the ID that the dispatch returned: -->
작업의 `handle`는 현재 실행을 설명하는 `&Attempt`을 받을 수 있습니다. `number()`는 1부터 시작하여 실행 횟수를 세며, `id()`는 디스패치가 반환한 ID입니다:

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

<!-- `name()`, `connection()`, and `queue()` say which job is running and where it came from. -->
`name()`, `connection()`, `queue()`는 어떤 작업이 실행 중이며 어디에서 왔는지를 나타냅니다.

<a name="releasing-deleting-and-failing"></a>
<!-- ### Releasing, deleting, and failing -->
### Releasing, deleting, and failing

<!-- The attempt also lets a job decide what happens to it next. This job removes itself if its podcast was deleted, and puts itself back on the queue while the podcast's audio is still uploading: -->
또한 attempt를 통해 작업은 자신의 다음 처리 방식을 결정할 수 있습니다. 이 작업은 팟캐스트가 삭제되었다면 자신을 제거하고, 팟캐스트의 오디오가 아직 업로드 중이라면 자신을 큐에 다시 넣습니다:

```rust
use laravel::queue::{Attempt, job};

use crate::models::Podcast;

#[job(retry_for = 1.hours())]
impl ProcessPodcast {
    async fn handle(self, attempt: &Attempt) -> laravel::Result<()> {
        let Some(podcast) = Podcast::find(self.podcast_id).await? else {
            attempt.delete();
            return Ok(());
        };

        if !podcast.uploaded {
            attempt.release(30.seconds());
            return Ok(());
        }

        // Process the uploaded podcast...

        Ok(())
    }
}
```

<!--
- `release(delay)` puts the job back on its queue, to run again once the delay passes. The next run counts toward the job's `tries`, so a job that releases itself often needs a `retry_for` instead, as [Limiting errors](#limiting-errors) shows.
- `delete()` removes the job without running it again.
- `fail(error)` fails the job for good, without retrying it.
-->
- `release(delay)`는 지연 시간이 지나면 다시 실행되도록 작업을 큐에 되돌려 놓습니다. 다음 실행도 작업의 `tries`에 포함되므로, [Limiting errors](#limiting-errors)에서 설명하듯이 스스로를 큐에 자주 되돌려 놓는 작업에는 대신 `retry_for`가 필요한 경우가 많습니다.
- `delete()`는 작업을 다시 실행하지 않고 제거합니다.
- `fail(error)`는 재시도 없이 작업을 영구적으로 실패 처리합니다.

<!-- Each takes effect when `handle` returns. A job that returns an error fails, even if it asked to be released. -->
각 동작은 `handle`가 반환될 때 적용됩니다. 오류를 반환하는 작업은 큐에 되돌려 놓도록 요청했더라도 실패합니다.

<a name="handling-failures"></a>
<!-- ### Handling failures -->
### Handling failures

<!-- When a job fails for good, you may want to tell the user or undo work the job had started. To do that, add an async `failed` method next to `handle`. It takes the error as an `&laravel::Error`, and may take the same arguments as `handle`. This job records the error on its podcast, so the app can show the podcast's owner what went wrong: -->
작업이 영구적으로 실패하면 사용자에게 알리거나 작업이 시작한 일을 되돌리고 싶을 수 있습니다. 이를 위해 `handle` 옆에 비동기 `failed` 메서드를 추가합니다. 이 메서드는 오류를 `&laravel::Error`로 받으며, `handle`와 동일한 인수를 받을 수 있습니다. 다음 작업은 해당 팟캐스트에 오류를 기록하여 앱이 팟캐스트 소유자에게 무엇이 잘못되었는지 보여줄 수 있게 합니다:

```rust
use laravel::model::update;
use laravel::queue::job;

use crate::models::Podcast;

#[job(tries = 3)]
impl ProcessPodcast {
    async fn handle(self) -> laravel::Result<()> {
        // Process the uploaded podcast...

        Ok(())
    }

    async fn failed(self, error: &laravel::Error) -> laravel::Result<()> {
        let mut podcast = Podcast::find_or_fail(self.podcast_id).await?;

        update!(podcast { failure: Some(error.to_string()) }).await?;

        Ok(())
    }
}
```

<!-- `failed` receives a fresh copy of the job, restored from its stored data, so changes that `handle` made to its own copy are gone. The worker reads the copy's models again. -->
`failed`는 저장된 데이터에서 복원한 작업의 새 복사본을 받으므로, `handle`가 자신의 복사본에 적용한 변경 사항은 사라집니다. 워커는 복사본의 모델을 다시 읽습니다.

<a name="job-middleware"></a>
<!-- ## Job middleware -->
## Job middleware

<!-- Some checks belong to many jobs, such as staying within your mail provider's sending limit, or skipping work for a user who never verified their email address. Rather than repeat the check in each `handle`, you may write it once as job middleware, which wraps code around a job's `handle`. To stop a job from overlapping with itself, build a middleware on a [cache lock](cache.md#atomic-locks). -->
메일 제공업체의 발송 한도를 지키거나 이메일 주소를 인증하지 않은 사용자의 작업을 건너뛰는 것처럼, 여러 작업에 공통으로 필요한 검사가 있습니다. 각 `handle`에서 검사를 반복하는 대신, 작업의 `handle`를 코드로 감싸는 작업 미들웨어로 한 번만 작성할 수 있습니다. 동일한 작업의 실행이 서로 겹치지 않도록 하려면 [cache lock](cache.md#atomic-locks)를 기반으로 미들웨어를 만드세요.

<a name="defining-middleware"></a>
<!-- ### Defining middleware -->
### Defining middleware

<!-- A job middleware is an async function marked with `#[middleware]` from `laravel::queue`. It takes `next`, the rest of the job, and returns `laravel::Result<()>`. This middleware keeps the jobs that send mail to 14 a second, across every worker, by [rate limiting](rate-limiting.md#outside-a-request) them. A job over the limit goes back on the queue until the limit allows it: -->
작업 미들웨어는 `laravel::queue`의 `#[middleware]`로 표시된 비동기 함수입니다. 작업의 나머지 부분인 `next`를 받고 `laravel::Result<()>`를 반환합니다. 다음 미들웨어는 메일을 보내는 작업에 [rate limiting](rate-limiting.md#outside-a-request)를 적용하여 모든 워커를 통틀어 초당 14로 제한합니다. 한도를 초과한 작업은 한도 내에서 실행할 수 있을 때까지 큐로 돌아갑니다:

```rust
use laravel::queue::{Attempt, Next, middleware};
use laravel::rate_limit::{self, Limit};

#[middleware]
pub async fn mail_rate_limit(attempt: &Attempt, next: Next) -> laravel::Result<()> {
    match rate_limit::attempt("mail", Limit::per_second(14)).await? {
        Ok(_) => next.run().await,
        Err(too_many) => {
            attempt.release(too_many.retry_after());
            Ok(())
        }
    }
}
```

<!-- `next.run()` runs the rest of the job and returns its result, so the middleware may run code before and after it, or skip it. Before `next`, a middleware may take the same arguments as `handle`. It shares the job's `Attempt`, so it may release, delete, or fail the job. -->
`next.run()`는 작업의 나머지 부분을 실행하고 그 결과를 반환하므로, 미들웨어는 실행 전후에 코드를 실행하거나 실행을 건너뛸 수 있습니다. 미들웨어는 `next` 앞에 `handle`와 동일한 인수를 받을 수 있습니다. 작업의 `Attempt`를 공유하므로 작업을 큐에 되돌려 놓거나, 삭제하거나, 실패 처리할 수 있습니다.

<!-- Some middleware need a value from the job, such as the ID of the user the job works for. Put these parameters after `next`. This middleware deletes the job when its user hasn't verified their email address: -->
일부 미들웨어에는 작업 대상 사용자의 ID와 같이 작업에서 가져온 값이 필요합니다. 이러한 매개변수는 `next` 뒤에 배치하세요. 다음 미들웨어는 사용자가 이메일 주소를 인증하지 않은 경우 작업을 삭제합니다:

```rust
use crate::models::User;

#[middleware]
pub async fn skip_unverified_users(attempt: &Attempt, next: Next, user_id: i64) -> laravel::Result<()> {
    let verified = User::find(user_id).await?.is_some_and(|user| user.email_verified_at.is_some());

    if !verified {
        attempt.delete();
        return Ok(());
    }

    next.run().await
}
```

<!-- A middleware may also handle the job's error. This one releases the job for another try when `handle` fails, instead of failing it: -->
미들웨어는 작업의 오류를 처리할 수도 있습니다. 이 미들웨어는 `handle`이 실패하면 작업을 실패 처리하는 대신 다시 시도할 수 있도록 해제합니다:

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

<!-- To give a job middleware, add a `middleware` method to its `#[job]` impl. The method takes `&self` and returns the middleware, or a tuple of them. Pass a middleware's parameters, in order, when you list it: -->
작업에 미들웨어를 지정하려면 해당 작업의 `#[job]` impl에 `middleware` 메서드를 추가하세요. 이 메서드는 `&self`를 받아 미들웨어 또는 미들웨어 튜플을 반환합니다. 미들웨어를 나열할 때 매개변수를 순서대로 전달하세요:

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

<!-- The middleware run in the order you list them, so here `skip_unverified_users` runs first, around `mail_rate_limit`, which runs around `handle`. A job deleted for an unverified user never uses up the rate limit. To add a middleware only for some jobs, return an `Option`, such as `self.retry_errors.then_some(release_on_error)`. -->
미들웨어는 나열한 순서대로 실행되므로, 여기서는 `skip_unverified_users`이 가장 먼저 실행되어 `mail_rate_limit`을 감싸고, 그 안에서 `handle`가 실행됩니다. 인증되지 않은 사용자로 인해 삭제된 작업은 요청 한도를 전혀 소모하지 않습니다. 일부 작업에만 미들웨어를 추가하려면 `self.retry_errors.then_some(release_on_error)`와 같이 `Option`을 반환하세요.

<!-- To share one list of middleware between jobs, return a `MiddlewareGroup` from a function, and call it from each job's `middleware` method: -->
여러 작업에서 하나의 미들웨어 목록을 공유하려면 함수에서 `MiddlewareGroup`을 반환하고 각 작업의 `middleware` 메서드에서 이 함수를 호출하세요:

```rust
use laravel::queue::MiddlewareGroup;

pub fn mail() -> MiddlewareGroup {
    MiddlewareGroup::new().with(mail_rate_limit).with(release_on_error)
}
```

<!-- The job's [`timeout`](#job-options) covers its middleware and `handle` together. Middleware run wherever the job runs, including the `sync` connection and [test attempts](#testing-a-job). -->
작업의 [`timeout`](#job-options)은 미들웨어와 `handle`에 함께 적용됩니다. 미들웨어는 `sync` 연결과 [test attempts](#testing-a-job)를 포함하여 작업이 실행되는 모든 곳에서 실행됩니다.

<a name="job-chains"></a>
<!-- ## Job chains -->
## Job chains

<!-- A chain is a list of jobs that run one after another. Each job is dispatched only after the one before it succeeds, so if one fails, the rest don't run. Pass the jobs to `queue::chain` as a tuple, in order, and await it: -->
체인은 차례로 실행되는 작업 목록입니다. 각 작업은 이전 작업이 성공한 후에만 디스패치되므로 하나가 실패하면 나머지는 실행되지 않습니다. 작업을 순서대로 튜플로 묶어 `queue::chain`에 전달하고 await하세요:

```rust
use laravel::queue;
use laravel::routing::Params;

pub async fn publish(Params(podcast_id): Params<i64>) -> laravel::Result<Redirect> {
    queue::chain((
        ProcessPodcast { podcast_id },
        OptimizePodcast { podcast_id },
        ReleasePodcast { podcast_id },
    ))
    .await?;

    Ok(Redirect::back())
}
```

<!-- `queue::chain` also takes a single job or an iterator of jobs of one type, and `then` adds more. Build a chain in steps when you only know its jobs at runtime: -->
`queue::chain`은 단일 작업이나 동일한 타입의 작업으로 구성된 이터레이터도 받으며, `then`으로 작업을 더 추가할 수 있습니다. 실행 시점에만 어떤 작업이 포함될지 알 수 있다면 체인을 단계적으로 구성하세요:

```rust
let podcast = Podcast::find_or_fail(podcast_id).await?;

let mut chain = queue::chain(ProcessPodcast { podcast_id });

if !podcast.transcribed {
    chain = chain.then(TranscribePodcast { podcast_id });
}

chain.then(ReleasePodcast { podcast_id }).await?;
```

<!-- Each job keeps its own [options](#job-options), so it's retried on its own before the chain continues. A job that [releases itself](#releasing-deleting-and-failing) holds up the chain until it runs again and succeeds, and a job that deletes itself lets the chain continue. A job deleted because [a model's row is gone](#models-in-jobs) ends the chain, and the jobs after it don't run. -->
각 작업은 자체 [options](#job-options)을 유지하므로 체인이 계속 진행되기 전에 개별적으로 재시도됩니다. [releases itself](#releasing-deleting-and-failing)하는 작업은 다시 실행되어 성공할 때까지 체인의 진행을 멈추고, 자신을 삭제하는 작업은 체인이 계속 진행되도록 합니다. [a model's row is gone](#models-in-jobs) 때문에 삭제된 작업은 체인을 종료하며, 그 뒤의 작업은 실행되지 않습니다.

<!-- By default, each job goes where its own dispatch would go. To send every job in the chain to one connection and queue, call `on_connection` and `on_queue`. `delay` delays the first job: -->
기본적으로 각 작업은 개별적으로 디스패치할 때와 같은 곳으로 전송됩니다. 체인의 모든 작업을 하나의 연결과 큐로 전송하려면 `on_connection` 및 `on_queue`을 호출하세요. `delay`은 첫 번째 작업을 지연시킵니다:

```rust
queue::chain((ProcessPodcast { podcast_id }, OptimizePodcast { podcast_id }))
    .on_connection("redis")
    .on_queue("podcasts")
    .await?;
```

<!-- Make each job in a chain safe to run twice. If a job succeeds but the worker can't dispatch the next one, the worker retries the job. -->
체인의 각 작업을 두 번 실행해도 안전하도록 만드세요. 작업이 성공했지만 워커가 다음 작업을 디스패치할 수 없으면 워커는 해당 작업을 재시도합니다.

<a name="adding-jobs-to-the-chain"></a>
<!-- ### Adding jobs to the chain -->
### Adding jobs to the chain

<!-- A running job may add jobs to its chain through its [`&Attempt`](#inside-a-job). `prepend_to_chain` runs a job next, and `append_to_chain` runs a job at the end of the chain: -->
실행 중인 작업은 자신의 [`&Attempt`](#inside-a-job)을 통해 체인에 작업을 추가할 수 있습니다. `prepend_to_chain`은 작업을 바로 다음에 실행하고, `append_to_chain`은 작업을 체인의 마지막에 실행합니다:

```rust
use laravel::queue::{Attempt, job};

#[job]
impl ProcessPodcast {
    async fn handle(self, attempt: &Attempt) -> laravel::Result<()> {
        // ...

        // Run next...
        attempt.prepend_to_chain(TranscribePodcast { podcast_id: self.podcast_id });

        // Run at the end of the chain...
        attempt.append_to_chain(NotifyHosts { podcast_id: self.podcast_id });

        Ok(())
    }
}
```

<!-- The added jobs join the chain only if the job succeeds or deletes itself. A job that isn't in a chain may add jobs too, and they start a new chain. -->
추가된 작업은 해당 작업이 성공하거나 자신을 삭제하는 경우에만 체인에 합류합니다. 체인에 속하지 않은 작업도 작업을 추가할 수 있으며, 이렇게 추가된 작업은 새 체인을 시작합니다.

<a name="callbacks"></a>
<a name="chain-failures"></a>
<!-- ### Chain failures -->
### Chain failures

<!-- When a job in a chain fails for good, the rest of the chain doesn't run. To respond, pass a callback to the chain's `catch`: -->
체인의 작업이 최종적으로 실패하면 체인의 나머지 작업은 실행되지 않습니다. 이에 대응하려면 체인의 `catch`에 콜백을 전달하세요:

```rust
queue::chain((ProcessPodcast { podcast_id }, OptimizePodcast { podcast_id }))
    .catch(PodcastFailed { podcast_id })
    .await?;
```

<!-- A callback is a struct that derives `Queueable`, like a job, because the chain stores it until it's needed. Mark its `impl` with `#[callback]`, and give it a `catch` method, which takes the failed job's error: -->
콜백은 작업과 마찬가지로 `Queueable`을 파생하는 구조체입니다. 체인이 콜백을 필요할 때까지 저장하기 때문입니다. 콜백의 `impl`에 `#[callback]`를 붙이고, 실패한 작업의 오류를 받는 `catch` 메서드를 정의하세요:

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

<!-- The worker calls `catch` straight away, before the failed job's [`failed` hook](#handling-failures). A callback isn't queued, so it isn't retried. If it fails, its error goes to your exception reporting. For work that must happen, or that takes a while, dispatch a job from the callback. -->
워커는 실패한 작업의 [`failed` hook](#handling-failures)보다 먼저 `catch`을 즉시 호출합니다. 콜백은 큐에 들어가지 않으므로 재시도되지 않습니다. 콜백이 실패하면 해당 오류는 예외 보고 기능으로 전달됩니다. 반드시 수행해야 하거나 시간이 걸리는 작업은 콜백에서 디스패치하세요.

<!-- If you [retry the failed job](#failed-jobs) and the retry succeeds, the chain continues after it. -->
[retry the failed job](#failed-jobs)하고 재시도가 성공하면 체인은 해당 작업 다음부터 계속됩니다.

<a name="job-batches"></a>
<!-- ## Job batches -->
## Job batches

<!-- Say a user uploads a CSV file of 300 contacts. You may split the import into jobs of 100 rows each, run them in parallel, and mark the import as complete once they've all run. A batch is a group of jobs like these, which run in parallel on your workers and which you track as one. When the batch's jobs have run, the worker calls the callbacks you gave the batch. -->
사용자가 연락처 300개가 담긴 CSV 파일을 업로드한다고 가정해 보겠습니다. 가져오기를 각각 100개 행을 처리하는 작업으로 나누어 병렬로 실행하고, 모든 작업이 실행된 후 가져오기를 완료로 표시할 수 있습니다. 배치는 이처럼 워커에서 병렬로 실행되며 하나로 추적하는 작업 그룹입니다. 배치의 작업들이 실행되고 나면 워커는 배치에 지정한 콜백을 호출합니다.

<!-- Pass the jobs to `queue::batch` and await it. This handler starts the import, where `ImportCsv` is a job that imports a range of rows: -->
작업들을 `queue::batch`에 전달하고 await하세요. 이 핸들러는 가져오기를 시작하며, 여기서 `ImportCsv`는 특정 범위의 행을 가져오는 작업입니다:

```rust
use laravel::queue;
use laravel::routing::Params;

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

<!-- `queue::batch` takes an iterator of jobs of one type, or a tuple of jobs of different types. Awaiting dispatches every job and returns the batch's `BatchId`, which you may use to [check its progress](#inspecting-batches). The jobs may finish in any order. To send every job to one connection and queue, call `on_connection` and `on_queue`. -->
`queue::batch`는 동일한 타입의 작업으로 구성된 이터레이터 또는 서로 다른 타입의 작업으로 구성된 튜플을 받습니다. await하면 모든 작업을 디스패치하고 배치의 `BatchId`를 반환하며, 이를 사용하여 [check its progress](#inspecting-batches)할 수 있습니다. 작업은 어떤 순서로든 완료될 수 있습니다. 모든 작업을 하나의 연결과 큐로 보내려면 `on_connection`와 `on_queue`를 호출하세요.

<a name="the-batches-tables"></a>
<!-- ### The batches tables -->
### The batches tables

<!-- Batches keep their progress in two database tables, which the skeleton doesn't create. Create them in a [migration](migrations.md) before you dispatch a batch: -->
배치는 두 개의 데이터베이스 테이블에 진행 상황을 저장하며, 스켈레톤은 이 테이블들을 생성하지 않습니다. 배치를 디스패치하기 전에 [migration](migrations.md)에서 생성하세요:

```rust
// database/migrations/2026_01_01_000000_create_job_batches_tables.rs
use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("job_batches", |table| {
            table.string("id").length(36).primary();
            table.string("name").nullable();
            table.integer("total_jobs");
            table.integer("pending_jobs");
            table.integer("failed_jobs");
            table.long_text("options");
            table.big_integer("created_at");
            table.big_integer("cancelled_at").nullable();
            table.big_integer("finished_at").nullable();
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

<!-- The tables are on your default database connection, whichever queue connection runs the batch's jobs, so batches need a database feature. -->
배치의 작업을 실행하는 큐 연결이 무엇이든 이 테이블들은 기본 데이터베이스 연결에 있으므로, 배치에는 데이터베이스 기능이 필요합니다.

<a name="batch-callbacks"></a>
<!-- ### Batch callbacks -->
### Batch callbacks

<!-- A batch takes [callbacks](#chain-failures) for three points. The worker calls each callback's method of the same name: -->
배치는 세 시점에 대한 [callbacks](#chain-failures)를 받습니다. 워커는 각 콜백에서 같은 이름의 메서드를 호출합니다:

<!--
| Method | The worker calls it | It may take |
| --- | --- | --- |
| `then` | When every job has succeeded | `&Batch` |
| `catch` | When the first job fails for good | `&Batch` and `&laravel::Error` |
| `finally` | When every job has run, whether it succeeded, failed, or was skipped | `&Batch` |
-->
| 메서드 | 워커가 호출하는 시점 | 받을 수 있는 인자 |
| --- | --- | --- |
| `then` | 모든 작업이 성공했을 때 | `&Batch` |
| `catch` | 첫 번째 작업이 영구적으로 실패할 때 | `&Batch` 및 `&laravel::Error` |
| `finally` | 성공, 실패 또는 건너뛰기 여부와 관계없이 모든 작업의 실행이 끝났을 때 | `&Batch` |

<!-- This callback marks the app's `Import` model as complete, or records why it failed: -->
이 콜백은 앱의 `Import` 모델을 완료 상태로 표시하거나 실패한 이유를 기록합니다:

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

<!-- The `&Batch` shows the batch as it is when the worker calls the callback. You may call `then`, `catch`, and `finally` more than once to add more callbacks. -->
`&Batch`는 워커가 콜백을 호출하는 시점의 배치 상태를 보여 줍니다. `then`, `catch`, `finally`를 여러 번 호출하여 콜백을 더 추가할 수 있습니다.

<!-- For a callback with one action, you may put `#[callback]` on an async function instead. Its owned arguments, such as `import_id`, are stored with the batch, and the worker passes the rest: -->
동작이 하나인 콜백의 경우, 대신 비동기 함수에 `#[callback]`를 붙일 수 있습니다. `import_id`처럼 소유권을 가진 인자는 배치와 함께 저장되고, 나머지는 워커가 전달합니다:

```rust
use laravel::queue::Batch;

#[callback]
async fn log_import(import_id: i64, batch: &Batch) {
    tracing::info!(import_id, jobs = batch.total_jobs(), failed = batch.failed_jobs(), "import finished");
}

queue::batch(jobs).finally(log_import(import_id)).await?;
```

<a name="chains-and-batches"></a>
<!-- ### Chains and batches -->
### Chains and batches

<!-- A batch may hold [chains](#job-chains). Each chain's jobs run one after another, in parallel with the batch's other jobs: -->
배치에는 [chains](#job-chains)를 포함할 수 있습니다. 각 체인의 작업은 순서대로 실행되며, 배치의 다른 작업과 병렬로 실행됩니다:

```rust
queue::batch((
    queue::chain(ReleasePodcast { podcast_id: 1 }).then(SendReleaseNotification { podcast_id: 1 }),
    queue::chain(ReleasePodcast { podcast_id: 2 }).then(SendReleaseNotification { podcast_id: 2 }),
))
.then(ReleaseFinished)
.await?;
```

<!-- A batch may also be a step of a chain. The chain continues when every job of the batch has run: -->
배치는 체인의 한 단계가 될 수도 있습니다. 배치의 모든 작업이 실행되면 체인이 계속 진행됩니다:

```rust
queue::chain(FlushPodcastCache)
    .then(queue::batch([ReleasePodcast { podcast_id: 1 }, ReleasePodcast { podcast_id: 2 }]))
    .then(queue::batch([SendReleaseNotification { podcast_id: 1 }, SendReleaseNotification { podcast_id: 2 }]))
    .await?;
```

<!-- If the batch is cancelled, such as when one of its jobs fails, the chain stops there. -->
배치의 작업 중 하나가 실패하는 등의 이유로 배치가 취소되면 체인은 그 지점에서 중단됩니다.

<a name="adding-jobs-and-cancelling-batches"></a>
<!-- ### Adding jobs and cancelling batches -->
### Adding jobs and cancelling batches

<!-- A job of a batch may add jobs to its batch through its [`&Attempt`](#inside-a-job). For a large import, the handler may dispatch a batch of one job that splits the file, rather than reading the file to build every job up front: -->
배치에 속한 작업은 자신의 [`&Attempt`](#inside-a-job)를 통해 해당 배치에 작업을 추가할 수 있습니다. 대규모 가져오기에서는 핸들러가 파일을 읽어 모든 작업을 미리 구성하는 대신, 파일을 분할하는 작업 하나로 이루어진 배치를 디스패치할 수 있습니다:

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

<!-- The batch waits for the added jobs before it finishes. To cancel the batch, call `attempt.cancel_batch()`. The worker skips the batch's jobs that haven't run yet, and its `then` callbacks never run. Outside a job, call `queue::cancel_batch(batch_id).await?`. -->
배치는 추가된 작업을 기다린 후 완료됩니다. 배치를 취소하려면 `attempt.cancel_batch()`를 호출하세요. 워커는 배치에서 아직 실행되지 않은 작업을 건너뛰며, 해당 배치의 `then` 콜백은 실행되지 않습니다. 작업 외부에서는 `queue::cancel_batch(batch_id).await?`를 호출하세요.

<a name="inspecting-batches"></a>
<!-- ### Inspecting batches -->
### Inspecting batches

<!-- `queue::find_batch` reads a batch by its ID, so you may show its progress. It returns `None` if the batch doesn't exist: -->
`queue::find_batch`는 ID로 배치를 조회하므로 진행 상황을 표시할 수 있습니다. 배치가 존재하지 않으면 `None`을 반환합니다:

```rust
use laravel::queue::{self, Batch, BatchId};
use laravel::routing::Params;

pub async fn show(Params(batch_id): Params<BatchId>) -> laravel::Result<Json<Batch>> {
    let batch = queue::find_batch(batch_id).await?.or_abort(404)?;

    Ok(Json(batch))
}
```

<!-- A `Batch` serializes to JSON, so a route may return it. Its methods include `progress`, a percentage from 0 to 100, as well as `total_jobs`, `pending_jobs`, `failed_jobs`, `is_finished`, and `is_cancelled`. -->
`Batch`는 JSON으로 직렬화되므로 라우트에서 반환할 수 있습니다. 메서드에는 0에서 100 사이의 백분율을 나타내는 `progress`과 `total_jobs`, `pending_jobs`, `failed_jobs`, `is_finished`, `is_cancelled`이 있습니다.

<a name="batch-failures"></a>
<!-- ### Batch failures -->
### Batch failures

<!-- When a job of a batch fails for good, the worker cancels the batch, calls its `catch` callbacks, and skips the jobs that haven't run yet. To keep a batch running after a failure, call `allow_failures`: -->
배치의 작업이 최종적으로 실패하면 워커는 배치를 취소하고, 해당 배치의 `catch` 콜백을 호출한 뒤, 아직 실행되지 않은 작업을 건너뜁니다. 실패 후에도 배치를 계속 실행하려면 `allow_failures`을 호출하세요:

```rust
queue::batch(jobs).allow_failures().catch(ImportFinished { import_id }).await?;
```

<!-- A batch that allows failures calls its `catch` callbacks after its first failure, and calls its `then` callbacks only once a retry of each failed job succeeds. To retry every failed job of a batch, pass the batch's ID to `queue:retry-batch`. A batch that doesn't allow failures was cancelled at its first failure, so it can't be retried this way: -->
실패를 허용하는 배치는 첫 번째 실패 후 `catch` 콜백을 호출하며, 실패한 각 작업의 재시도가 모두 성공한 후에만 `then` 콜백을 호출합니다. 배치에서 실패한 모든 작업을 재시도하려면 배치 ID를 `queue:retry-batch`에 전달하세요. 실패를 허용하지 않는 배치는 첫 번째 실패 시 취소되었으므로 이 방식으로 재시도할 수 없습니다:

```shell
cargo run -- queue:retry-batch 0199f3c2-5b8d-7f3e-9a16-2d4b8e0c7f53
```

<!-- A retried job may add jobs to the finished batch, or continue its chain. The batch isn't finished again until those jobs have run, and then it calls its `finally` callbacks a second time. Write `finally` callbacks so that running them twice is safe. -->
재시도된 작업은 완료된 배치에 작업을 추가하거나 자신의 체인을 계속 실행할 수 있습니다. 배치는 해당 작업들이 실행되어야 다시 완료되며, 그때 `finally` 콜백을 두 번째로 호출합니다. 두 번 실행해도 안전하도록 `finally` 콜백을 작성하세요.

<a name="pruning-batches"></a>
<!-- ### Pruning batches -->
### Pruning batches

<!-- The batches tables keep every batch until you delete it. `queue:prune-batches` deletes the batches that finished more than 24 hours ago. Use `--hours` to keep them longer, and [schedule](scheduling.md) the command to run daily in `src/console/mod.rs`: -->
배치 테이블은 삭제할 때까지 모든 배치를 보관합니다. `queue:prune-batches`는 완료된 지 24시간이 넘은 배치를 삭제합니다. 더 오래 보관하려면 `--hours`를 사용하고, `src/console/mod.rs`에서 명령이 매일 실행되도록 [schedule](scheduling.md)하세요:

```rust
use laravel::schedule::{self, Schedule};

#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    schedule.command("queue:prune-batches --hours=48").daily();
}
```

<!-- `--unfinished=N` also deletes unfinished batches created more than N hours ago, and `--cancelled=N` does the same for cancelled batches. Delete an unfinished batch only when you've given up on it, because its callbacks will never run. -->
`--unfinished=N`는 생성된 지 N시간이 넘은 미완료 배치도 삭제하며, `--cancelled=N`은 취소된 배치에 대해 동일하게 동작합니다. 미완료 배치를 삭제하면 해당 콜백이 영원히 실행되지 않으므로, 해당 배치를 포기했을 때만 삭제하세요.

<a name="running-the-worker"></a>
<!-- ## Running the worker -->
## Running the worker

<!-- The `queue:work` command starts a worker, which runs jobs as they become available: -->
`queue:work` 명령은 워커를 시작하며, 워커는 작업이 사용 가능해지는 대로 실행합니다:

```shell
cargo run -- queue:work
```

<!-- The worker keeps running until you stop it. After each run of a job, it prints the job's name without the leading `app::`, how the run ended, and how long it took: -->
워커는 중지할 때까지 계속 실행됩니다. 작업을 실행할 때마다 앞부분의 `app::`를 제외한 작업 이름, 실행 종료 상태, 소요 시간을 출력합니다:

```text
◆ jobs::ProcessPodcast  412.4ms
▲ jobs::SendInvoice retrying  18.2ms
  the payment service timed out
```

<!-- The worker runs the code it was compiled with, so restart it after you change your code. In development, the skeleton's `npm run dev` runs a worker alongside the server, and restarts both when your code changes. -->
워커는 컴파일 당시의 코드를 실행하므로 코드를 변경한 후에는 다시 시작하세요. 개발 환경에서는 스켈레톤의 `npm run dev`가 서버와 함께 워커를 실행하고, 코드가 변경되면 둘 다 다시 시작합니다.

<a name="worker-options"></a>
<!-- ### Worker options -->
### Worker options

<!-- By default, the worker works the default connection's queue. You may name another connection, or list the queues to work in priority order. With several queues, the worker takes a job from `default` only when `high` is empty: -->
기본적으로 워커는 기본 연결의 큐를 처리합니다. 다른 연결의 이름을 지정하거나 처리할 큐를 우선순위 순서로 나열할 수 있습니다. 큐가 여러 개일 때 워커는 `high`이 비어 있을 때만 `default`에서 작업을 가져옵니다:

```shell
cargo run -- queue:work redis
cargo run -- queue:work --queue=high,default
```

<!--
| Option | Meaning | Default |
| --- | --- | --- |
| `[connection]` | The connection to work | The default connection |
| `--queue=high,default` | The queues to work, in priority order | The connection's queue |
| `--concurrency=4` | How many jobs to run at the same time | `1` |
| `--sleep=3` | How many seconds to wait before checking again when no job is available | `3` |
| `--max-jobs=1000` | Stop after this many jobs | No limit |
| `--max-time=3600` | Stop after this many seconds | No limit |
| `--stop-when-empty` | Stop once the queues are empty | Off |
-->
| 옵션 | 의미 | 기본값 |
| --- | --- | --- |
| `[connection]` | 작업을 처리할 연결 | 기본 연결 |
| `--queue=high,default` | 우선순위 순으로 나열한 처리할 큐 | 연결의 큐 |
| `--concurrency=4` | 동시에 실행할 작업 수 | `1` |
| `--sleep=3` | 처리할 작업이 없을 때 다시 확인하기 전까지 기다릴 시간(초) | `3` |
| `--max-jobs=1000` | 지정한 수의 작업을 처리한 후 중지 | 제한 없음 |
| `--max-time=3600` | 지정한 시간(초)이 지나면 중지 | 제한 없음 |
| `--stop-when-empty` | 큐가 비면 중지 | 꺼짐 |

<!-- Before it stops, the worker waits for the jobs it's running to finish. -->
워커는 중지하기 전에 실행 중인 작업이 끝날 때까지 기다립니다.

<a name="running-jobs-at-the-same-time"></a>
<!-- ### Running jobs at the same time -->
### Running jobs at the same time

<!-- To run more than one job at a time, raise `--concurrency`: -->
한 번에 둘 이상의 작업을 실행하려면 `--concurrency` 값을 높이세요:

```shell
cargo run -- queue:work --concurrency=8
```

<!-- The jobs share one process, so concurrency suits jobs that wait on the network or the database. Run code that blocks the thread, such as image processing, in [`task::spawn_blocking`](tasks.md#blocking-work), or it stalls the other jobs. You may also run several workers, on one server or many. Only one worker takes each job. -->
작업들은 하나의 프로세스를 공유하므로 동시 실행은 네트워크나 데이터베이스를 기다리는 작업에 적합합니다. 이미지 처리처럼 스레드를 블로킹하는 코드는 [`task::spawn_blocking`](tasks.md#blocking-work)에서 실행하세요. 그렇지 않으면 다른 작업의 실행이 멈춥니다. 하나 또는 여러 서버에서 여러 워커를 실행할 수도 있습니다. 각 작업은 하나의 워커만 가져갑니다.

<a name="running-workers-in-production"></a>
<!-- ### Running workers in production -->
### Running workers in production

<!-- In production, run the worker under a process manager, such as systemd or Supervisor, that starts it again when it exits: -->
프로덕션에서는 systemd나 Supervisor처럼 워커가 종료되면 다시 시작하는 프로세스 관리자 아래에서 워커를 실행하세요:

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

<!-- On `SIGTERM`, the worker stops taking jobs and waits for its running jobs to finish. Set the process manager's stop timeout to more than twice your longest job's `timeout`, so that a job that times out on its last try still has time to run its `failed` hook. -->
`SIGTERM`을 받으면 워커는 작업을 가져오는 것을 멈추고 실행 중인 작업이 끝날 때까지 기다립니다. 마지막 시도에서 시간 초과가 발생한 작업도 `failed` 훅을 실행할 시간을 확보할 수 있도록, 프로세스 관리자의 중지 제한 시간을 가장 오래 걸리는 작업의 `timeout` 값의 두 배보다 길게 설정하세요.

<!-- If a worker is killed, or its server shuts down, another worker takes its jobs about a minute later. The interrupted run counts as one of the job's tries. -->
워커가 강제로 종료되거나 서버가 종료되면 약 1분 후에 다른 워커가 해당 작업들을 가져갑니다. 중단된 실행도 해당 작업의 시도 횟수에 포함됩니다.

<a name="restarting-workers"></a>
<!-- ### Restarting workers -->
### Restarting workers

<!-- Workers keep running the code they started with, so restart them on each deploy. The `queue:restart` command tells every worker to finish its running jobs and exit, and your process manager then starts it again with the new code: -->
워커는 시작할 때의 코드를 계속 실행하므로 배포할 때마다 다시 시작하세요. `queue:restart` 명령은 모든 워커에 실행 중인 작업을 마치고 종료하도록 지시하며, 그러면 프로세스 관리자가 새 코드로 워커를 다시 시작합니다:

```shell
cargo run -- queue:restart
```

<!-- The command reaches the workers through your default [cache](cache.md) store, so use a store that every worker can reach, such as `database` or `redis`. -->
이 명령은 기본 [cache](cache.md) 저장소를 통해 워커에 전달되므로, `database` 또는 `redis`처럼 모든 워커가 접근할 수 있는 저장소를 사용하세요.

<a name="pausing-queues"></a>
<!-- ### Pausing queues -->
### Pausing queues

<!-- To stop workers from taking a queue's jobs without stopping the workers, such as during maintenance, pause the queue. Name the connection and the queue, or only the queue to use the default connection: -->
유지보수 중일 때처럼 워커를 중지하지 않고 워커가 큐의 작업을 가져가지 못하게 하려면 큐를 일시 중지하세요. 연결과 큐를 지정하거나, 기본 연결을 사용하려면 큐만 지정하세요:

```shell
cargo run -- queue:pause database:emails
cargo run -- queue:pause emails
```

<!-- The workers finish the jobs they're running, then leave the paused queue's jobs waiting. To resume the queue, run `queue:continue`: -->
워커는 실행 중인 작업을 마친 다음, 일시 중지된 큐의 작업을 대기 상태로 둡니다. 큐를 재개하려면 `queue:continue`을 실행하세요:

```shell
cargo run -- queue:continue database:emails
```

<!-- `queue:pause --all` pauses every queue on every connection, and `queue:continue --all` resumes them. Like `queue:restart`, pauses reach the workers through your default cache store. -->
`queue:pause --all`은 모든 연결의 모든 큐를 일시 중지하고, `queue:continue --all`은 이를 재개합니다. `queue:restart`과 마찬가지로 일시 중지 요청은 기본 캐시 저장소를 통해 워커에 전달됩니다.

<a name="counting-jobs"></a>
<!-- ### Counting jobs -->
### Counting jobs

<!-- To see how far behind your workers are, count a queue's jobs with the queue manager's `sizes` method, such as in a scheduled task that alerts you when a queue backs up: -->
워커의 작업 처리가 얼마나 밀려 있는지 확인하려면 큐 관리자의 `sizes` 메서드로 큐의 작업 수를 세세요. 예를 들어 큐에 작업이 밀리면 알림을 보내는 예약 작업에서 사용할 수 있습니다:

```rust
use laravel::queue;

if let Some(sizes) = queue::manager().sizes("database", "emails").await? {
    tracing::info!(pending = sizes.pending, running = sizes.reserved, total = sizes.total(), "emails");
}
```

<!-- `pending` counts the jobs a worker can take now, `delayed` the jobs waiting out a delay, and `reserved` the jobs that workers are running. `sizes` returns `None` for a driver that can't count its jobs. On SQS, the counts are estimates. -->
`pending`은 워커가 지금 가져갈 수 있는 작업 수를, `delayed`은 지연 시간이 끝나기를 기다리는 작업 수를, `reserved`은 워커가 실행 중인 작업 수를 셉니다. `sizes`은 작업 수를 셀 수 없는 드라이버에 대해 `None`을 반환합니다. SQS에서 작업 수는 추정치입니다.

<a name="failed-jobs"></a>
<!-- ## Failed jobs -->
## Failed jobs

<!-- Things don't always go as planned. When a job fails for good, the worker keeps it in the `failed_jobs` table. The `queue:failed` command lists those jobs, the most recent first: -->
일이 항상 계획대로 진행되지는 않습니다. 작업이 최종적으로 실패하면 워커는 해당 작업을 `failed_jobs` 테이블에 보관합니다. `queue:failed` 명령은 이러한 작업을 최신순으로 나열합니다:

```shell
cargo run -- queue:failed
```

<!-- To run a failed job again, pass its ID to `queue:retry`, or pass `all` to retry every failed job. The job goes back onto its connection and queue with all its tries: -->
실패한 작업을 다시 실행하려면 해당 ID를 `queue:retry`에 전달하세요. 실패한 모든 작업을 재시도하려면 `all`을 전달하세요. 작업은 시도 횟수를 모두 부여받아 원래 연결과 큐로 돌아갑니다:

```shell
cargo run -- queue:retry 0199f3c2-5b8d-7f3e-9a16-2d4b8e0c7f53
cargo run -- queue:retry all
```

<!-- To delete a failed job, pass its ID to `queue:forget`. `queue:flush` deletes every failed job, or with `--hours=48`, only the jobs that failed more than 48 hours ago. You may schedule it to keep the table small. -->
실패한 작업을 삭제하려면 해당 ID를 `queue:forget`에 전달하세요. `queue:flush`은 실패한 모든 작업을 삭제하며, `--hours=48`를 함께 사용하면 실패한 지 48시간이 넘은 작업만 삭제합니다. 테이블 크기를 작게 유지하도록 이 명령을 예약할 수 있습니다.

<!-- To delete the jobs waiting on a queue, use `queue:clear`, which takes a connection and a `--queue`: -->
큐에서 대기 중인 작업을 삭제하려면 연결과 `--queue`을 인수로 받는 `queue:clear`을 사용하세요:

```shell
cargo run -- queue:clear redis --queue=emails
```

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- The worker dispatches [events](events.md) as it runs jobs. `JobProcessed` follows each run of a job, with how it ended and how long it took. `JobFailed` follows a job that fails for good, with its error. Both are in `laravel::queue::events`. This listener warns you about jobs that take longer than 30 seconds, before they come close to their timeout: -->
워커는 작업을 실행하면서 [events](events.md)을 디스패치합니다. `JobProcessed`은 작업이 실행될 때마다 실행이 어떻게 끝났는지와 얼마나 걸렸는지를 담아 뒤이어 발생합니다. `JobFailed`은 작업이 최종적으로 실패한 뒤 해당 오류와 함께 발생합니다. 둘 다 `laravel::queue::events`에 있습니다. 이 리스너는 30초보다 오래 걸리는 작업이 타임아웃에 가까워지기 전에 경고합니다:

```rust
use laravel::event::{Event, listener};
use laravel::queue::events::JobProcessed;

#[listener]
pub async fn warn_about_slow_jobs(event: Event<JobProcessed>) -> laravel::Result<()> {
    if event.duration > 30.seconds() {
        tracing::warn!(job = %event.job.name, queue = %event.job.queue, duration = %event.duration, "slow job");
    }

    Ok(())
}
```

<!-- Failed jobs already go to your [exception reporting](errors.md#reporting-errors), so listen for `JobFailed` when you need to do more, such as to tell a team. To tell a timeout apart from other errors, check `event.error.is::<JobTimedOut>()`. -->
실패한 작업은 이미 [exception reporting](errors.md#reporting-errors)으로 전달되므로, 팀에 알리는 등의 추가 조치가 필요할 때는 `JobFailed`을 수신하세요. 타임아웃을 다른 오류와 구분하려면 `event.error.is::<JobTimedOut>()`을 확인하세요.

<!-- The `sync` connection and `dispatch_sync` don't dispatch these events. -->
`sync` 연결과 `dispatch_sync`은 이러한 이벤트를 디스패치하지 않습니다.

<a name="writing-a-driver"></a>
<!-- ## Writing a driver -->
## Writing a driver

<!-- A package may keep jobs somewhere else, such as Beanstalkd, by adding a driver. A driver implements the `Driver` trait, which pushes and reserves jobs, and the `ReservedJob` trait, which deletes or releases a job that a worker reserved. The worker handles retries, timeouts, and failed jobs, so a driver only stores jobs and hands them out. The `Driver` trait's Rustdoc shows a full example and the rules each method follows. -->
패키지는 드라이버를 추가하여 Beanstalkd 같은 다른 곳에 작업을 보관할 수 있습니다. 드라이버는 작업을 넣고 예약하는 `Driver` 트레이트와 워커가 예약한 작업을 삭제하거나 해제하는 `ReservedJob` 트레이트를 구현합니다. 재시도, 타임아웃, 실패한 작업은 워커가 처리하므로 드라이버는 작업을 저장하고 전달하는 역할만 합니다. `Driver` 트레이트의 Rustdoc에는 전체 예제와 각 메서드가 따르는 규칙이 나와 있습니다.

<!-- Register the driver by name in your service provider's `register` method: -->
서비스 프로바이더의 `register` 메서드에서 드라이버를 이름으로 등록하세요:

```rust
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;

impl ServiceProvider for BeanstalkdServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.queue().extend("beanstalkd", async |_app, definition| {
            let settings = definition.settings::<BeanstalkdSettings>()?;

            BeanstalkdDriver::connect(&settings.host).await
        });
    }
}
```

<!-- Then point a connection at it in `src/config/queue.rs`, with settings of the driver's own type if it needs any: -->
그런 다음 `src/config/queue.rs`에서 연결이 해당 드라이버를 사용하도록 지정하고, 설정이 필요하다면 드라이버 자체 타입의 설정을 함께 지정하세요:

```rust
use laravel::config::queue::ConnectionConfig;

queue.add_connection(
    "beanstalkd",
    ConnectionConfig::custom("beanstalkd").queue("emails").settings(BeanstalkdSettings { host: "127.0.0.1:11300".into() }),
);
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When you test code that dispatches jobs, you'll usually check that it dispatched the right job without running the job, then test the job on its own. -->
작업을 디스패치하는 코드를 테스트할 때는 보통 작업을 실행하지 않고 올바른 작업을 디스패치했는지 확인한 다음, 작업 자체를 별도로 테스트합니다.

<!-- Tests run every job on the `sync` connection, even a job, chain, batch, or queued mail or notification that names another connection. A job that you don't fake runs as soon as it's dispatched. To test against a real queue, set `QUEUE_CONNECTION` in the test, and every job goes there instead. -->
테스트는 모든 작업을 `sync` 연결에서 실행하며, 다른 연결을 지정한 작업, 체인, 배치, 대기열에 추가된 메일이나 알림도 마찬가지입니다. 페이크 처리하지 않은 작업은 디스패치되는 즉시 실행됩니다. 실제 대기열을 대상으로 테스트하려면 테스트에서 `QUEUE_CONNECTION`을 설정하세요. 그러면 모든 작업이 대신 해당 대기열로 전달됩니다.

<a name="faking-the-queue"></a>
<!-- ### Faking the queue -->
### Faking the queue

<!-- Call `queue::fake()` to record dispatched jobs without pushing or running them, then make assertions on the handle it returns: -->
`queue::fake()`을 호출하면 디스패치된 작업을 대기열에 넣거나 실행하지 않고 기록할 수 있습니다. 그런 다음 반환된 핸들로 검증하세요:

```rust
use laravel::queue;
use laravel::testing::prelude::*;
use serde_json::json;

#[laravel::test]
async fn uploading_a_podcast_queues_it_for_processing(app: Application) {
    let queue = queue::fake();

    app.post("/podcasts").json(json!({ "title": "Episode 1" })).await.assert_redirect();

    queue.assert_pushed::<ProcessPodcast>();
    queue.assert_pushed_times::<ProcessPodcast>(1);
    queue.assert_pushed_where::<ProcessPodcast>(|job| job.podcast_id == 1 && job.queue() == "default");
}
```

<!-- The predicate receives the job, along with its `id()`, `connection()`, `queue()`, and `delay()`. `connection()` is the connection the dispatch named, though the fake doesn't push the job there. `delay()` compares equal to a span, as in `job.delay() == 10.minutes()`. The fake also has `assert_not_pushed::<T>()`, `assert_not_pushed_where`, and `assert_nothing_pushed()`. -->
조건 함수는 작업과 함께 해당 작업의 `id()`, `connection()`, `queue()`, `delay()`을 받습니다. `connection()`는 디스패치 시 지정한 연결이지만, 페이크는 작업을 해당 연결에 넣지 않습니다. `delay()`는 `job.delay() == 10.minutes()`처럼 기간과 동등 비교할 수 있습니다. 페이크는 `assert_not_pushed::<T>()`, `assert_not_pushed_where`, `assert_nothing_pushed()`도 제공합니다.

<!-- The fake records jobs dispatched inside a transaction once it commits. It stores each job and checks that the job reads back, as the queue would, so a job that the queue can't read back fails the test. The predicate sees the job as a worker would, so a model field such as `job.user` holds the user you dispatched, without its relationships, and needs no database. -->
페이크는 트랜잭션 안에서 디스패치된 작업을 트랜잭션이 커밋된 후에 기록합니다. 각 작업을 저장하고 대기열과 마찬가지로 작업을 다시 읽을 수 있는지 확인하므로, 대기열에서 다시 읽을 수 없는 작업은 테스트에 실패합니다. 조건 함수는 워커가 보는 것과 같은 형태로 작업을 받으므로, `job.user` 같은 모델 필드에는 디스패치한 사용자가 관계 없이 담겨 있으며 데이터베이스가 필요하지 않습니다.

<!-- To fake only some jobs, select them with `only`, or fake every job except some with `except`. The others dispatch as usual: -->
일부 작업만 페이크 처리하려면 `only`으로 선택하고, 일부를 제외한 모든 작업을 페이크 처리하려면 `except`을 사용하세요. 나머지 작업은 평소처럼 디스패치됩니다:

```rust
let queue = queue::fake().only::<ProcessPodcast>();
let queue = queue::fake().except::<SendInvoice>();
```

<!-- The fake stays active while its handle is alive. -->
페이크는 핸들이 살아 있는 동안 활성 상태를 유지합니다.

<a name="testing-a-job"></a>
<!-- ### Testing a job -->
### Testing a job

<!-- To test a job's `handle`, run one attempt with `app.job(..)`, and assert how it ended. This test checks that the [`ProcessPodcast` job](#releasing-deleting-and-failing) waits for a podcast that's still uploading: -->
작업의 `handle`을 테스트하려면 `app.job(..)`으로 한 번의 시도를 실행하고 어떻게 종료되었는지 검증하세요. 이 테스트는 [`ProcessPodcast` job](#releasing-deleting-and-failing)가 아직 업로드 중인 팟캐스트를 기다리는지 확인합니다:

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn uploading_podcasts_are_released(app: Application) -> laravel::Result<()> {
    let podcast = create!(Podcast { title: "Episode 1", uploaded: false }).await?;

    app.job(ProcessPodcast { podcast_id: podcast.id })
        .await
        .assert_released_after(30.seconds());

    Ok(())
}
```

<!-- The job runs through its [middleware](#job-middleware), as a worker would run it. `attempt(n)` sets the run number that `attempt.number()` reports. The result has `assert_succeeded`, `assert_released`, `assert_released_after`, `assert_deleted`, `assert_failed`, and `assert_failed_with::<E>()`, which checks the error's type. A test attempt doesn't retry the job or run its `failed` hook. -->
작업은 워커가 실행할 때와 마찬가지로 [middleware](#job-middleware)을 거쳐 실행됩니다. `attempt(n)`은 `attempt.number()`가 보고하는 실행 회차를 설정합니다. 결과는 `assert_succeeded`, `assert_released`, `assert_released_after`, `assert_deleted`, `assert_failed`과 오류의 타입을 확인하는 `assert_failed_with::<E>()`을 제공합니다. 테스트 시도는 작업을 재시도하거나 해당 작업의 `failed` 훅을 실행하지 않습니다.

<a name="testing-chains"></a>
<!-- ### Testing chains -->
### Testing chains

<!-- The [queue fake](#faking-the-queue) records the first job of a chain, together with the rest of the chain. `assert_chained` takes the chain's job types as a tuple, in order: -->
[queue fake](#faking-the-queue)는 체인의 첫 번째 작업을 체인의 나머지 작업과 함께 기록합니다. `assert_chained`는 체인의 작업 타입을 순서대로 튜플로 받습니다:

```rust
let queue = queue::fake();

app.post("/orders/42/ship").await.assert_redirect();

queue.assert_chained::<(ShipOrder, RecordShipment, UpdateInventory)>();
```

<!-- To check the data of the chained jobs, call `chain()` on the job in `assert_pushed_where`. Its `get::<T>(index)` reads the job at that position: -->
체인에 연결된 작업의 데이터를 확인하려면 `assert_pushed_where` 내의 작업에서 `chain()`를 호출하세요. 해당 작업의 `get::<T>(index)`는 지정한 위치의 작업을 읽습니다:

```rust
queue.assert_pushed_where::<ShipOrder>(|job| {
    job.chain().get::<RecordShipment>(0).is_some_and(|next| next.order_id == 42)
});
```

<!-- To test a job that [adds to its chain](#adding-jobs-to-the-chain), run it with [`app.job(..)`](#testing-a-job). The result's `chain()` lists the jobs it added, without running them: -->
[adds to its chain](#adding-jobs-to-the-chain)하는 작업을 테스트하려면 [`app.job(..)`](#testing-a-job)로 실행하세요. 결과의 `chain()`는 해당 작업이 추가한 작업을 실행하지 않고 나열합니다:

```rust
let result = app.job(ProcessPodcast { podcast_id: 42 }).await;

result.assert_succeeded();
assert_eq!(result.chain().names(), [TranscribePodcast::NAME]);
```

<a name="testing-batches"></a>
<a name="testing-callbacks"></a>
<!-- ### Testing batches -->
### Testing batches

<!-- The [queue fake](#faking-the-queue) records each batch you dispatch, without storing it or running its jobs. Assert on the batch with `assert_batched`: -->
[queue fake](#faking-the-queue)는 디스패치한 각 배치를 저장하거나 배치의 작업을 실행하지 않고 기록합니다. `assert_batched`로 배치를 검증하세요:

```rust
let queue = queue::fake();

app.post("/imports").json(json!({ "file": "contacts.csv" })).await.assert_redirect();

queue.assert_batched(|batch| {
    batch.name() == Some("Import CSV")
        && batch.jobs().len() == 3
        && batch.jobs().get::<ImportCsv>(0).is_some_and(|job| job.rows == (1..=100))
});
```

<!-- The predicate's batch also has `then()`, `catch()`, and `finally()`, which list its callbacks, and `allows_failures()`. `queue.assert_nothing_batched()` checks that no batch was dispatched. -->
조건 함수에 전달되는 배치에는 콜백을 나열하는 `then()`, `catch()`, `finally()`와 `allows_failures()`도 있습니다. `queue.assert_nothing_batched()`는 디스패치된 배치가 없는지 확인합니다.

<!-- The fake doesn't call the batch's callbacks, so test a callback on its own with `app.callback`, and await the method to call. The callback gets a batch of one job, as it would look at that point, and `total_jobs`, `failed_jobs`, and similar methods change it: -->
페이크는 배치의 콜백을 호출하지 않으므로 `app.callback`로 콜백을 개별적으로 테스트하고, 호출할 메서드에 await를 사용하세요. 콜백은 해당 시점의 상태를 반영한 작업 하나짜리 배치를 받으며, `total_jobs`, `failed_jobs` 및 유사한 메서드로 이를 변경할 수 있습니다:

```rust
app.callback(ImportFinished { import_id: 7 }).total_jobs(3).then().await?;
```

<!-- To test a job that adds jobs to its batch or cancels it, run it with `app.job(..).in_batch()`. The result's `added_to_batch()` lists the jobs it added, and `assert_batch_cancelled()` checks that it cancelled the batch. -->
자신이 속한 배치에 작업을 추가하거나 배치를 취소하는 작업을 테스트하려면 `app.job(..).in_batch()`로 실행하세요. 결과의 `added_to_batch()`는 해당 작업이 추가한 작업을 나열하고, `assert_batch_cancelled()`는 배치를 취소했는지 확인합니다.

<a name="testing-the-worker"></a>
<!-- ### Testing the worker -->
### Testing the worker

<!-- To test jobs end to end, create the jobs table in your test database, dispatch jobs to the `database` connection, and run the worker until the queue is empty: -->
작업을 처음부터 끝까지 테스트하려면 테스트 데이터베이스에 작업 테이블을 생성하고, `database` 연결로 작업을 디스패치한 다음, 큐가 빌 때까지 워커를 실행하세요:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn imported_podcasts_are_processed(app: Application) -> laravel::Result<()> {
    ProcessPodcast { podcast_id: 42 }.dispatch().on_connection("database").await?;

    app.command("queue:work database --stop-when-empty").await.assert_successful();

    Ok(())
}
```

<!-- The worker reads the application's clock, so after a failure you may [travel](testing.md#time-travel) past the job's backoff and run the worker again. -->
워커는 애플리케이션의 시계를 읽으므로, 실패 후 [travel](testing.md#time-travel)하여 작업의 백오프 시간이 지난 시점으로 이동한 다음 워커를 다시 실행할 수 있습니다.
