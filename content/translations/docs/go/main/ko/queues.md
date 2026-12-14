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
    - [Services in jobs](#services-in-jobs)
    - [Job names](#job-names)
    - [Debounced jobs](#debounced-jobs)
- [Dispatching jobs](#dispatching-jobs)
    - [Connections, queues, and delays](#connections-queues-and-delays)
    - [Running a job straight away](#running-a-job-straight-away)
    - [Dispatching jobs in bulk](#dispatching-jobs-in-bulk)
    - [Jobs and database transactions](#jobs-and-database-transactions)
- [Retries and timeouts](#job-options)
    - [Limiting errors](#limiting-errors)
- [Inside a job](#inside-a-job)
    - [Releasing, deleting, and failing](#releasing-deleting-and-failing)
    - [Handling failures](#handling-failures)
- [Job middleware](#job-middleware)
- [Job chains](#job-chains)
    - [Adding jobs to the chain](#adding-jobs-to-the-chain)
    - [Chain failures](#chain-failures)
- [Job batches](#job-batches)
    - [Batch callbacks](#batch-callbacks)
    - [Chains and batches](#chains-and-batches)
    - [Adding jobs and cancelling batches](#adding-jobs-and-cancelling-batches)
    - [Inspecting batches](#inspecting-batches)
    - [Batch failures](#batch-failures)
    - [Pruning batches](#pruning-batches)
- [Running the worker](#running-the-worker)
    - [Worker options](#worker-options)
    - [Running workers in production](#running-workers-in-production)
    - [Restarting workers](#restarting-workers)
    - [Pausing queues](#pausing-queues)
    - [Counting jobs](#counting-jobs)
- [Failed jobs](#failed-jobs)
    - [Queue events](#queue-events)
- [Writing a driver](#writing-a-driver)
- [Testing](#testing)
    - [Faking the queue](#faking-the-queue)
    - [Testing a job](#testing-a-job)
    - [Testing chains and batches](#testing-chains-and-batches)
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
    - [Services in jobs](#services-in-jobs)
    - [Job names](#job-names)
    - [Debounced jobs](#debounced-jobs)
- [Dispatching jobs](#dispatching-jobs)
    - [Connections, queues, and delays](#connections-queues-and-delays)
    - [Running a job straight away](#running-a-job-straight-away)
    - [Dispatching jobs in bulk](#dispatching-jobs-in-bulk)
    - [Jobs and database transactions](#jobs-and-database-transactions)
- [Retries and timeouts](#job-options)
    - [Limiting errors](#limiting-errors)
- [Inside a job](#inside-a-job)
    - [Releasing, deleting, and failing](#releasing-deleting-and-failing)
    - [Handling failures](#handling-failures)
- [Job middleware](#job-middleware)
- [Job chains](#job-chains)
    - [Adding jobs to the chain](#adding-jobs-to-the-chain)
    - [Chain failures](#chain-failures)
- [Job batches](#job-batches)
    - [Batch callbacks](#batch-callbacks)
    - [Chains and batches](#chains-and-batches)
    - [Adding jobs and cancelling batches](#adding-jobs-and-cancelling-batches)
    - [Inspecting batches](#inspecting-batches)
    - [Batch failures](#batch-failures)
    - [Pruning batches](#pruning-batches)
- [Running the worker](#running-the-worker)
    - [Worker options](#worker-options)
    - [Running workers in production](#running-workers-in-production)
    - [Restarting workers](#restarting-workers)
    - [Pausing queues](#pausing-queues)
    - [Counting jobs](#counting-jobs)
- [Failed jobs](#failed-jobs)
    - [Queue events](#queue-events)
- [Writing a driver](#writing-a-driver)
- [Testing](#testing)
    - [Faking the queue](#faking-the-queue)
    - [Testing a job](#testing-a-job)
    - [Testing chains and batches](#testing-chains-and-batches)
    - [Testing the worker](#testing-the-worker)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- While building your web application, you may have work that takes too long to do while a user waits, such as transcoding an uploaded podcast or sending a batch of emails. Queues let you hand that work to a worker as a job, so your application responds right away and the worker does the work a moment later, in another process. -->
웹 애플리케이션을 개발하다 보면 업로드된 팟캐스트를 트랜스코딩하거나 이메일을 일괄 발송하는 등 사용자가 기다리는 동안 처리하기에는 시간이 너무 오래 걸리는 작업이 있을 수 있습니다. 큐를 사용하면 이러한 처리를 작업으로 만들어 워커에 넘길 수 있으므로, 애플리케이션은 즉시 응답하고 워커는 잠시 후 다른 프로세스에서 작업을 처리합니다.

<!-- A job is a struct with a `Handle` method that does the work, and its fields hold the data that the work needs. Your handler dispatches the job with `queue.Dispatch`, and a worker that you start with `go run . queue:work` runs it. Laravel can keep queued jobs in your database, Redis, Amazon SQS, or Laravel Cloud's managed queues, and your jobs need no changes when you move from one to another. -->
작업은 실제 처리를 수행하는 `Handle` 메서드가 있는 구조체이며, 필드에는 처리에 필요한 데이터가 담깁니다. 핸들러는 `queue.Dispatch`로 작업을 디스패치하고, `go run . queue:work`로 시작한 워커가 이를 실행합니다. Laravel은 큐에 등록된 작업을 데이터베이스, Redis, Amazon SQS 또는 Laravel Cloud의 관리형 큐에 보관할 수 있으며, 이들 사이에서 이동하더라도 작업을 변경할 필요가 없습니다.

<!-- For quick work that you can afford to lose in a crash, [`r.Background`](context.md#background-work) runs the work in the same process without a queue. Some features also queue their work for you. [Mail](mail.md#queueing-mail) and [notifications](notifications.md#queueing-notifications) send from a worker when you call `Queue` in place of `Send`, and a [queued listener](events.md#queued-listeners) runs an event's listener on the queue. -->
비정상 종료 시 유실되어도 괜찮은 짧은 작업의 경우, [`r.Background`](context.md#background-work)는 큐 없이 같은 프로세스에서 작업을 실행합니다. 일부 기능은 작업을 대신 큐에 등록해 주기도 합니다. [Mail](mail.md#queueing-mail) 및 [notifications](notifications.md#queueing-notifications)는 `Send` 대신 `Queue`를 호출하면 워커에서 발송하며, [queued listener](events.md#queued-listeners)는 이벤트의 리스너를 큐에서 실행합니다.

<a name="connections-and-queues"></a>
<!-- ### Connections and queues -->
### Connections and queues

<!-- Before you dispatch a job, you need to know the difference between connections and queues. A connection is a backend that keeps jobs, such as your database or a Redis server. A queue is a named list of jobs on a connection, and a connection may have any number of them. -->
작업을 디스패치하기 전에 커넥션과 큐의 차이를 알아야 합니다. 커넥션은 데이터베이스나 Redis 서버처럼 작업을 보관하는 백엔드입니다. 큐는 커넥션에 있는 이름이 지정된 작업 목록이며, 하나의 커넥션에는 큐를 개수 제한 없이 둘 수 있습니다.

<!-- Every connection has a default queue, named `default`, and a job joins it unless you send the job to another queue. Separate queues let you prioritize work. For example, you may send urgent jobs to a `high` queue and have the worker run them first: -->
모든 커넥션에는 `default`라는 이름의 기본 큐가 있으며, 작업을 다른 큐로 보내지 않으면 이 큐에 등록됩니다. 큐를 분리하면 작업의 우선순위를 정할 수 있습니다. 예를 들어 긴급한 작업을 `high` 큐로 보내 워커가 먼저 실행하도록 할 수 있습니다:

```shell
go run . queue:work --queue=high,default
```

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- `QUEUE_CONNECTION` in your `.env` file chooses the default connection. When `DATABASE_URL` is set, it defaults to `database`, so jobs go into a `jobs` table on your database. Without a database, it defaults to `sync`. You may choose another default connection, or move a connection's jobs to another table, database, or Redis server, with these variables: -->
`.env` 파일의 `QUEUE_CONNECTION`는 기본 커넥션을 선택합니다. `DATABASE_URL`가 설정되어 있으면 기본값은 `database`이므로, 작업은 데이터베이스의 `jobs` 테이블에 저장됩니다. 데이터베이스가 없으면 기본값은 `sync`입니다. 다음 변수를 사용하여 다른 기본 커넥션을 선택하거나, 커넥션의 작업을 다른 테이블, 데이터베이스 또는 Redis 서버로 옮길 수 있습니다:

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `QUEUE_CONNECTION` | The default connection | `database`, or `sync` without a database |
| `DB_QUEUE_CONNECTION`, `DB_QUEUE_TABLE`, `DB_QUEUE` | The `database` connection's [database connection](database.md#using-more-than-one-database), table, and default queue | The default database, `jobs`, and `default` |
| `DB_QUEUE_FAILED_CONNECTION`, `DB_QUEUE_FAILED_TABLE` | Where [failed jobs](#failed-jobs) are kept | The default database and `failed_jobs` |
| `REDIS_QUEUE_CONNECTION`, `REDIS_QUEUE` | The `redis` connection's [Redis connection](#redis) and default queue | `default` and `default` |
| `SQS_QUEUE` and the [SQS variables](#amazon-sqs) | The `sqs` connection's default queue and its SQS queues | `default` |
-->
| 변수 | 설정 항목 | 기본값 |
| --- | --- | --- |
| `QUEUE_CONNECTION` | 기본 연결 | `database`, 데이터베이스가 없으면 `sync` |
| `DB_QUEUE_CONNECTION`, `DB_QUEUE_TABLE`, `DB_QUEUE` | `database` 연결의 [database connection](database.md#using-more-than-one-database), 테이블 및 기본 큐 | 기본 데이터베이스, `jobs` 및 `default` |
| `DB_QUEUE_FAILED_CONNECTION`, `DB_QUEUE_FAILED_TABLE` | [failed jobs](#failed-jobs) 저장 위치 | 기본 데이터베이스 및 `failed_jobs` |
| `REDIS_QUEUE_CONNECTION`, `REDIS_QUEUE` | `redis` 연결의 [Redis connection](#redis) 및 기본 큐 | `default` 및 `default` |
| `SQS_QUEUE` 및 [SQS variables](#amazon-sqs) | `sqs` 연결의 기본 큐와 SQS 큐 | `default` |

<!-- Laravel keeps the connections in `cfg.Queue.Connections`. You may add your own, and several connections may use the same driver with different settings. Change them in your options' [`configure` function](configuration.md#changing-laravels-configuration), which Laravel runs for your application and its tests. For example, this `reports` connection keeps its jobs in a `report_jobs` table on the `reporting` [database connection](database.md#using-more-than-one-database): -->
Laravel은 연결을 `cfg.Queue.Connections`에 보관합니다. 자체 연결을 추가할 수 있으며, 여러 연결에서 서로 다른 설정으로 동일한 드라이버를 사용할 수 있습니다. 옵션의 [`configure` function](configuration.md#changing-laravels-configuration)에서 연결을 변경하세요. Laravel은 애플리케이션과 해당 테스트를 위해 이를 실행합니다. 예를 들어, 이 `reports` 연결은 `reporting` [database connection](database.md#using-more-than-one-database)의 `report_jobs` 테이블에 작업을 보관합니다:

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

<!-- The other Go examples in this section also go in `configure`, where they change `cfg` and read `env`. -->
이 섹션의 다른 Go 예제도 `configure`에 작성하며, 여기서 `cfg`을 변경하고 `env`을 읽습니다.

<a name="drivers"></a>
<!-- ### Drivers -->
### Drivers

<!-- Laravel includes a driver for each place it can keep jobs, and each connection uses one of them: -->
Laravel에는 작업을 보관할 수 있는 각 위치에 대한 드라이버가 포함되어 있으며, 각 연결은 그중 하나를 사용합니다:

<!--
| Driver | Keeps jobs |
| --- | --- |
| `database` | In a [table](#the-jobs-table) on one of your database connections |
| `redis` | In [Redis](#redis) |
| `sqs` | In [Amazon SQS](#amazon-sqs) queues |
| `cloud` | In [Laravel Cloud](#laravel-cloud)'s managed queues, which Laravel Cloud configures |
| `sync` | Nowhere. Each job runs as soon as you dispatch it, in the same process, and the dispatch returns its error |
| `discard` | Nowhere. The driver discards each job |
-->
| 드라이버 | 작업 저장 위치 |
| --- | --- |
| `database` | 데이터베이스 연결 중 하나의 [table](#the-jobs-table)에 저장 |
| `redis` | [Redis](#redis)에 |
| `sqs` | [Amazon SQS](#amazon-sqs) 큐에 |
| `cloud` | Laravel Cloud가 구성하는 [Laravel Cloud](#laravel-cloud)의 관리형 큐에 저장 |
| `sync` | 어디에도 저장하지 않습니다. 각 작업은 디스패치하는 즉시 동일한 프로세스에서 실행되며, 디스패치는 해당 작업의 오류를 반환합니다 |
| `discard` | 어디에도 저장하지 않습니다. 이 드라이버는 각 작업을 폐기합니다 |

<!-- The `sync` connection is handy in local development when you don't want to run a worker, and tests use it by default. To turn queued work off, set `QUEUE_CONNECTION=discard`. -->
`sync` 연결은 워커를 실행하고 싶지 않은 로컬 개발 환경에서 유용하며, 테스트에서는 기본적으로 이 연결을 사용합니다. 큐 작업을 끄려면 `QUEUE_CONNECTION=discard`을 설정하세요.

<a name="the-jobs-table"></a>
<!-- ### The jobs table -->
### The jobs table

<!-- The `database` driver keeps jobs in a `jobs` table, and moves the jobs that [fail for good](#failed-jobs) to a `failed_jobs` table, so you can retry them later. Your application's `create_jobs_table` migration creates both tables. The migration also creates the `job_batches` and `job_batch_jobs` tables, where [batches](#job-batches) keep their progress. Run your migrations before you dispatch jobs: -->
`database` 드라이버는 작업을 `jobs` 테이블에 보관하고, [fail for good](#failed-jobs) 작업을 나중에 재시도할 수 있도록 `failed_jobs` 테이블로 옮깁니다. 애플리케이션의 `create_jobs_table` 마이그레이션이 두 테이블을 모두 생성합니다. 이 마이그레이션은 [batches](#job-batches)의 진행 상황을 저장하는 `job_batches` 및 `job_batch_jobs` 테이블도 생성합니다. 작업을 디스패치하기 전에 마이그레이션을 실행하세요:

```shell
go run . migrate
```

<!-- If you change `DB_QUEUE_TABLE` or `DB_QUEUE_FAILED_TABLE`, change the table names in that migration too. If you'd rather not keep failed jobs at all, set `cfg.Queue.Failed.Discard = true`. -->
`DB_QUEUE_TABLE` 또는 `DB_QUEUE_FAILED_TABLE`을 변경한다면 해당 마이그레이션의 테이블 이름도 변경하세요. 실패한 작업을 아예 보관하고 싶지 않다면 `cfg.Queue.Failed.Discard = true`을 설정하세요.

<a name="redis"></a>
<!-- ### Redis -->
### Redis

<!-- When your workers take thousands of jobs a minute, or you'd rather not have them poll your database, you may keep jobs in Redis. Set `QUEUE_CONNECTION=redis`. -->
워커가 분당 수천 개의 작업을 가져가거나 워커가 데이터베이스를 폴링하지 않도록 하려면 작업을 Redis에 보관할 수 있습니다. `QUEUE_CONNECTION=redis`을 설정하세요.

<!-- The `redis` connection uses the `default` [Redis connection](redis.md#connections), which `REDIS_URL` and `REDIS_DB` set. It defaults to `redis://127.0.0.1:6379` and database 0. -->
`redis` 연결은 `REDIS_URL` 및 `REDIS_DB`로 설정하는 `default` [Redis connection](redis.md#connections)을 사용합니다. 기본값은 `redis://127.0.0.1:6379` 및 데이터베이스 0입니다.

<!-- You may want your jobs on a Redis server of their own, apart from your cache. To keep jobs on another Redis server, add a Redis connection in `cfg.Redis.Connections` and set `REDIS_QUEUE_CONNECTION` to its name: -->
캐시와 별도로 작업 전용 Redis 서버를 사용하고 싶을 수 있습니다. 작업을 다른 Redis 서버에 보관하려면 `cfg.Redis.Connections`에 Redis 연결을 추가하고 `REDIS_QUEUE_CONNECTION`을 해당 연결 이름으로 설정하세요:

```go
cfg.Redis.Connections["queues"] = config.RedisConnection{URL: env.String("REDIS_QUEUES_URL", "redis://queues.internal:6379")}
```

<!-- Laravel doesn't prefix the queue's keys, so applications that share a Redis server need different databases. Failed jobs and [batches](#job-batches) still go to your database, so keep the [jobs table migration](#the-jobs-table) if you use them. -->
Laravel은 큐의 키에 접두사를 붙이지 않으므로 Redis 서버를 공유하는 애플리케이션은 서로 다른 데이터베이스를 사용해야 합니다. 실패한 작업과 [batches](#job-batches)은 여전히 데이터베이스에 저장되므로, 이를 사용한다면 [jobs table migration](#the-jobs-table)을 유지하세요.

<a name="blocking"></a>
<!-- #### Blocking -->
#### Blocking

<!-- By default, a worker that finds no job waits for `--sleep` seconds before it checks again, so a job pushed in the meantime waits too. With `BlockFor`, the worker instead waits on Redis for up to that long, and takes a job the moment it's pushed. Set `BlockFor` on the `redis` connection in `configure`: -->
기본적으로 워커는 작업을 찾지 못하면 `--sleep`초 동안 기다린 후 다시 확인하므로, 그 사이에 추가된 작업도 기다리게 됩니다. `BlockFor`을 사용하면 워커는 대신 Redis에서 최대 그 시간만큼 대기하며, 작업이 추가되는 즉시 가져갑니다. `configure`의 `redis` 연결에 `BlockFor`을 설정하세요:

```go
redisQueue := cfg.Queue.Connections["redis"]
redisQueue.BlockFor = 5 * time.Second
cfg.Queue.Connections["redis"] = redisQueue
```

<a name="amazon-sqs"></a>
<!-- ### Amazon SQS -->
### Amazon SQS

<!-- If your application runs on AWS, you may keep jobs in [Amazon SQS](https://aws.amazon.com/sqs/) queues, so you have no queue server to run. Set `QUEUE_CONNECTION=sqs`. The `sqs` connection reads these variables: -->
애플리케이션이 AWS에서 실행되는 경우, 작업을 [Amazon SQS](https://aws.amazon.com/sqs/) 큐에 보관하면 큐 서버를 운영할 필요가 없습니다. `QUEUE_CONNECTION=sqs`를 설정하세요. `sqs` 연결은 다음 변수를 읽습니다:

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `AWS_DEFAULT_REGION` | The AWS region | The [region AWS finds](filesystem.md#aws-credentials), such as `AWS_REGION` |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | An access key | The [default credential chain](filesystem.md#aws-credentials), such as the server's IAM role |
| `SQS_PREFIX` | The start of every queue's URL, such as `https://sqs.us-east-1.amazonaws.com/123456789012` | Look each queue's URL up by its name |
| `SQS_SUFFIX` | Appended to every queue's name, such as `-production` | None |
| `SQS_QUEUE` | The connection's default queue | `default` |
| `AWS_ENDPOINT_URL_SQS` | Another SQS endpoint, such as a local emulator's | AWS's endpoint for the region |
| `SQS_OVERFLOW_ENABLED`, `SQS_OVERFLOW_STORE` | Whether [payloads too large for SQS](#large-payloads) go into your cache, and the cache store they go into | Off, in your default cache store |
-->
| 변수 | 설정 항목 | 기본값 |
| --- | --- | --- |
| `AWS_DEFAULT_REGION` | AWS 리전 | [region AWS finds](filesystem.md#aws-credentials)(예: `AWS_REGION`) |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | 액세스 키 | 서버의 IAM 역할과 같은 [default credential chain](filesystem.md#aws-credentials) |
| `SQS_PREFIX` | 각 큐 URL의 시작 부분(예: `https://sqs.us-east-1.amazonaws.com/123456789012`) | 각 큐의 이름으로 해당 큐의 URL 조회 |
| `SQS_SUFFIX` | 모든 큐 이름 뒤에 추가됨(예: `-production`) | 없음 |
| `SQS_QUEUE` | 연결의 기본 큐 | `default` |
| `AWS_ENDPOINT_URL_SQS` | 로컬 에뮬레이터의 엔드포인트와 같은 다른 SQS 엔드포인트 | 해당 리전의 AWS 엔드포인트 |
| `SQS_OVERFLOW_ENABLED`, `SQS_OVERFLOW_STORE` | [payloads too large for SQS](#large-payloads)을 캐시에 저장할지 여부와 저장할 캐시 저장소 | 비활성화, 기본 캐시 저장소 사용 |

<!-- Each queue name is an SQS queue. With the prefix and suffix above, the queue `emails` is `https://sqs.us-east-1.amazonaws.com/123456789012/emails-production`. Laravel doesn't create SQS queues, so create them in AWS first. To have an idle worker wait for jobs on a long poll, set each queue's receive message wait time in AWS, up to 20 seconds. -->
각 큐 이름은 SQS 큐를 나타냅니다. 위의 접두사와 접미사를 사용하면 큐 `emails`는 `https://sqs.us-east-1.amazonaws.com/123456789012/emails-production`가 됩니다. Laravel은 SQS 큐를 생성하지 않으므로 먼저 AWS에서 생성하세요. 유휴 워커가 롱 폴링으로 작업을 기다리게 하려면 AWS에서 각 큐의 메시지 수신 대기 시간을 최대 20초로 설정하세요.

<!-- Failed jobs from SQS go to the [`failed_jobs` table](#the-jobs-table), so keep that migration unless you discard failed jobs. -->
SQS에서 실패한 작업은 [`failed_jobs` table](#the-jobs-table)에 저장되므로, 실패한 작업을 버리는 경우가 아니라면 해당 마이그레이션을 유지하세요.

<a name="fifo-queues"></a>
<!-- #### FIFO queues -->
#### FIFO queues

<!-- A queue whose name ends in `.fifo` is an SQS FIFO queue, which runs each message group's jobs one at a time, in the order you dispatched them. Laravel puts `SQS_SUFFIX` before `.fifo`, so `orders.fifo` becomes `orders-production.fifo`. Choose a job's group with `OnGroup`. Without `OnGroup`, every job on the queue shares one group. For example, this handler gives each customer a group of their own, so one customer's orders ship in the order they were placed while other customers' orders ship alongside them: -->
이름이 `.fifo`로 끝나는 큐는 SQS FIFO 큐이며, 각 메시지 그룹의 작업을 디스패치한 순서대로 한 번에 하나씩 실행합니다. Laravel은 `SQS_SUFFIX`를 `.fifo` 앞에 배치하므로 `orders.fifo`는 `orders-production.fifo`가 됩니다. `OnGroup`로 작업의 그룹을 선택하세요. `OnGroup`가 없으면 큐의 모든 작업이 하나의 그룹을 공유합니다. 예를 들어, 이 핸들러는 고객마다 별도의 그룹을 지정하므로 한 고객의 주문은 접수된 순서대로 배송되고 다른 고객의 주문도 동시에 배송됩니다:

```go
func Ship(r *web.Request) *web.Response {
	order, err := model.FromRoute[models.Order](r, "order")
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

<!-- A FIFO queue drops a job whose deduplication ID matches the ID of another job from the last five minutes. Laravel gives each job a unique ID by default, so two dispatches of the same job both run. To keep a job from running twice, such as when a customer clicks the ship button twice, give it an ID of your own with `DeduplicationID`: -->
FIFO 큐는 중복 제거 ID가 지난 5분 이내의 다른 작업 ID와 일치하는 작업을 버립니다. Laravel은 기본적으로 각 작업에 고유한 ID를 부여하므로 동일한 작업을 두 번 디스패치하면 둘 다 실행됩니다. 고객이 배송 버튼을 두 번 클릭하는 경우처럼 작업이 두 번 실행되는 것을 방지하려면 `DeduplicationID`로 직접 지정한 ID를 부여하세요:

```go
_, err := queue.OnQueue("orders.fifo").
	DeduplicationID(fmt.Sprintf("ship-order-%d", order.ID)).
	Dispatch(r, jobs.ShipOrder{OrderID: order.ID})
```

<!-- A FIFO queue can't delay a job, so dispatch delayed jobs to a standard queue. Other drivers ignore `OnGroup` and `DeduplicationID`. -->
FIFO 큐는 작업을 지연시킬 수 없으므로 지연 작업은 표준 큐로 디스패치하세요. 다른 드라이버는 `OnGroup`와 `DeduplicationID`를 무시합니다.

<a name="large-payloads"></a>
<!-- #### Large payloads -->
#### Large payloads

<!-- An SQS message holds at most 1 MiB, and dispatching a larger job fails. To dispatch larger jobs, set `SQS_OVERFLOW_ENABLED=true`. Laravel then keeps each payload that's too large for SQS in your application's [cache](cache.md), and the worker reads the payload from there. Use a cache store that every process shares, such as `database`. If your default cache store is one that only one process sees, such as `memory`, set `SQS_OVERFLOW_STORE` to the name of a shared store, such as `SQS_OVERFLOW_STORE=redis`. -->
SQS 메시지는 최대 1 MiB를 담을 수 있으며, 이보다 큰 작업을 디스패치하면 실패합니다. 더 큰 작업을 디스패치하려면 `SQS_OVERFLOW_ENABLED=true`를 설정하세요. 그러면 Laravel은 SQS에 담기에 너무 큰 각 페이로드를 애플리케이션의 [cache](cache.md)에 저장하고, 워커는 그곳에서 페이로드를 읽습니다. `database`처럼 모든 프로세스가 공유하는 캐시 저장소를 사용하세요. 기본 캐시 저장소가 `memory`처럼 하나의 프로세스에서만 접근할 수 있는 저장소라면, `SQS_OVERFLOW_STORE`를 `SQS_OVERFLOW_STORE=redis`와 같은 공유 저장소의 이름으로 설정하세요.

<a name="laravel-cloud"></a>
<!-- ### Laravel Cloud -->
### Laravel Cloud

<!-- On [Laravel Cloud](https://cloud.laravel.com), managed queues give you queues that scale with your jobs, without SQS queues or credentials of your own to set up. An application with managed queues gets a `cloud` connection with no configuration. Set `QUEUE_CONNECTION=cloud` to use it for every job. -->
[Laravel Cloud](https://cloud.laravel.com)의 관리형 큐는 SQS 큐나 자격 증명을 직접 설정할 필요 없이 작업 규모에 맞춰 확장되는 큐를 제공합니다. 관리형 큐를 사용하는 애플리케이션에는 별도의 설정 없이 `cloud` 연결이 제공됩니다. 모든 작업에 이 연결을 사용하려면 `QUEUE_CONNECTION=cloud`를 설정하세요.

<!-- Managed queues are SQS queues, so they work as the [`sqs` driver](#amazon-sqs) describes, including [FIFO queues](#fifo-queues) and [large payloads](#large-payloads). You may turn on large payloads in Laravel Cloud's queue settings, or with `CLOUD_QUEUE_OVERFLOW_ENABLED=true`, and choose their cache store with `CLOUD_QUEUE_OVERFLOW_STORE`. The Laravel Cloud dashboard shows each job's progress. It also keeps the jobs that fail for good, in place of your `failed_jobs` table, so you retry and delete those jobs from the dashboard. -->
관리형 큐는 SQS 큐이므로 [FIFO queues](#fifo-queues)와 [large payloads](#large-payloads)를 포함하여 [`sqs` driver](#amazon-sqs)에 설명된 대로 작동합니다. Laravel Cloud의 큐 설정이나 `CLOUD_QUEUE_OVERFLOW_ENABLED=true`로 대용량 페이로드를 활성화하고, `CLOUD_QUEUE_OVERFLOW_STORE`로 해당 캐시 저장소를 선택할 수 있습니다. Laravel Cloud 대시보드는 각 작업의 진행 상황을 보여 줍니다. 또한 `failed_jobs` 테이블을 대신하여 최종적으로 실패한 작업을 보관하므로 대시보드에서 해당 작업을 재시도하고 삭제할 수 있습니다.

<a name="creating-jobs"></a>
<!-- ## Creating jobs -->
## Creating jobs

<!-- A job is a struct with a `Handle(ctx context.Context) error` method. New applications keep their jobs in the `jobs` package, and list a value of each job type in `jobs.All`, so a worker can find a job's type when it runs. The `make:job` command writes a new job and adds it to that list: -->
작업은 `Handle(ctx context.Context) error` 메서드가 있는 구조체입니다. 새 애플리케이션은 작업을 `jobs` 패키지에 두고 각 작업 타입의 값을 `jobs.All`에 나열하여, 워커가 작업을 실행할 때 해당 작업의 타입을 찾을 수 있도록 합니다. `make:job` 명령은 새 작업을 작성하고 해당 목록에 추가합니다:

```shell
go run . make:job ProcessPodcast
```

<!-- For example, consider a podcast publishing application that processes each uploaded podcast before it's published. This job receives a podcast's ID, and reads the `models.Podcast` when it runs: -->
예를 들어, 업로드된 각 팟캐스트를 게시하기 전에 처리하는 팟캐스트 게시 애플리케이션을 생각해 보겠습니다. 이 작업은 팟캐스트의 ID를 받아 실행 시 `models.Podcast`을 읽습니다:

```go
// jobs/process_podcast.go
package jobs

import (
	"context"

	"github.com/laravel/go-framework/model"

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
go run . make:job store.FulfillOrder
```

<!-- The command writes `store/fulfill_order.go` and lists `store.FulfillOrder{}` in `jobs.All`. To learn more about where this code goes, check out the structure guide's section on [business logic](structure.md#business-logic). -->
이 명령은 `store/fulfill_order.go`을 작성하고 `jobs.All`에 `store.FulfillOrder{}`을 나열합니다. 이 코드를 어디에 두는지 자세히 알아보려면 구조 가이드의 [business logic](structure.md#business-logic) 섹션을 확인하세요.

<!-- The queue stores the job's exported fields as JSON until a worker runs it, so a job carries plain data and [models](#models-in-jobs), not database connections or open files. `ProcessPodcast` carries the podcast's ID and reads the podcast when it runs, so it sees the row as it is then, not as it was when you dispatched the job. A `json` tag renames a field, and `json:"-"` leaves one out. -->
큐는 워커가 작업을 실행할 때까지 작업의 공개 필드를 JSON으로 저장하므로, 작업은 데이터베이스 연결이나 열린 파일이 아닌 일반 데이터와 [models](#models-in-jobs)을 담습니다. `ProcessPodcast`은 팟캐스트의 ID를 담고 실행 시 팟캐스트를 읽으므로, 작업을 디스패치했을 때가 아닌 실행 시점의 행 상태를 보게 됩니다. `json` 태그는 필드의 이름을 바꾸고, `json:"-"`은 필드를 제외합니다.

<!-- `Handle`'s `ctx` carries the application, so the job reaches the database, the cache, the queue, and your configuration through `ctx`, as a command does. -->
`Handle`의 `ctx`은 애플리케이션을 담고 있으므로, 작업은 명령과 마찬가지로 `ctx`를 통해 데이터베이스, 캐시, 큐 및 설정에 접근합니다.

<a name="models-in-jobs"></a>
<!-- ### Models in jobs -->
### Models in jobs

<!-- A job's fields may hold [models](models.md). Tag a model field `queue:"model"`, and the queue stores only the model's ID. Before `Handle` runs, the worker reads the row again, so the job sees the row as it is then, not as it was when you dispatched the job: -->
작업의 필드는 [models](models.md)을 담을 수 있습니다. 모델 필드에 `queue:"model"` 태그를 지정하면 큐는 모델의 ID만 저장합니다. `Handle`가 실행되기 전에 워커가 행을 다시 읽으므로, 작업은 디스패치했을 때가 아닌 실행 시점의 행 상태를 보게 됩니다:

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

<!-- Dispatch the job with a model you've saved, as in `jobs.SendWelcomeEmail{User: user}`, because a model without an ID fails the dispatch. A `*models.User` field also stores only the user's ID, and may be nil. A `[]models.User` field stores each user's ID. The worker reads the models without their relationships, so load the relationships that `Handle` needs, as in `model.Load(ctx, &j.User, "posts")`. -->
ID가 없는 모델은 작업 디스패치에 실패하므로, `jobs.SendWelcomeEmail{User: user}`처럼 저장한 모델로 작업을 디스패치하세요. `*models.User` 필드도 사용자의 ID만 저장하며, nil일 수 있습니다. `[]models.User` 필드는 각 사용자의 ID를 저장합니다. 워커는 관계 없이 모델을 읽으므로, `model.Load(ctx, &j.User, "posts")`처럼 `Handle`에 필요한 관계를 로드하세요.

<!-- If a model lives in [another database](database.md#using-more-than-one-database), such as a reporting database, name its connection in the tag: -->
모델이 보고용 데이터베이스처럼 [another database](database.md#using-more-than-one-database)에 있다면 태그에 해당 연결 이름을 지정하세요:

```go
type SummarizeRegion struct {
	Region models.Region `queue:"model,connection=reporting"`
}
```

<!-- If a model's row is gone by the time the job runs, the job fails for good with a `*queue.MissingModelsError`, because a retry can't bring the row back. The job's `Failed` method doesn't run. A slice field is more forgiving: the worker leaves out the models whose rows are gone, and the job runs with the rest. When a missing row means the work no longer matters, such as a welcome email for a user who has already deleted their account, set the `DeleteWhenMissingModels` option to delete the job instead: -->
작업이 실행될 때 모델의 행이 사라진 상태라면, 재시도해도 행을 복원할 수 없으므로 작업은 `*queue.MissingModelsError`와 함께 영구적으로 실패합니다. 작업의 `Failed` 메서드는 실행되지 않습니다. 슬라이스 필드는 더 유연하게 처리됩니다. 워커는 행이 사라진 모델을 제외하고 나머지 모델로 작업을 실행합니다. 이미 계정을 삭제한 사용자에게 보내는 환영 이메일처럼 행이 없으면 작업이 더 이상 의미가 없는 경우, 대신 작업을 삭제하도록 `DeleteWhenMissingModels` 옵션을 설정하세요:

```go
func (SendWelcomeEmail) JobOptions() queue.Options {
	return queue.Options{DeleteWhenMissingModels: true}
}
```

<!-- The job of a [queued listener](events.md#queued-listeners) may hold models in `queue:"model"` fields too. For example, a queued listener of `model.Created[models.User]` may put `e.Model` in a `queue:"model"` field of its job. -->
[queued listener](events.md#queued-listeners)의 작업도 `queue:"model"` 필드에 모델을 담을 수 있습니다. 예를 들어, `model.Created[models.User]`의 큐에 등록된 리스너는 작업의 `queue:"model"` 필드에 `e.Model`를 넣을 수 있습니다.

<a name="services-in-jobs"></a>
<!-- ### Services in jobs -->
### Services in jobs

<!-- A job's fields hold data and models, so a job that needs a service of your own, such as a payment provider's client, can't carry it. It reaches your application's [services](structure.md#the-services-directory) from its `ctx` instead, with `services.From`: -->
작업의 필드는 데이터와 모델을 담으므로, 결제 제공업체의 클라이언트와 같은 자체 서비스가 필요한 작업은 해당 서비스를 담을 수 없습니다. 대신 `services.From`를 사용하여 작업의 `ctx`에서 애플리케이션의 [services](structure.md#the-services-directory)에 접근합니다:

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
작업의 `Failed` 메서드, 미들웨어, 배치의 콜백도 각자의 `ctx`에서 서비스에 접근합니다. 테스트에서는 작업이 테스트의 애플리케이션으로 실행되므로, [replaces a service](#testing-a-job) 테스트는 해당 작업에 교체된 서비스를 제공합니다.

<!-- A job runs without the user who dispatched it, so give the job the user in a model field when it needs them. To run code that reads the logged-in user or checks an ability, log the user in with [`auth.WithUser`](authentication.md#retrieving-the-logged-in-user). -->
작업은 자신을 디스패치한 사용자 없이 실행되므로, 사용자가 필요한 경우 모델 필드로 사용자를 작업에 전달하세요. 로그인한 사용자를 읽거나 권한을 확인하는 코드를 실행하려면 [`auth.WithUser`](authentication.md#retrieving-the-logged-in-user)로 사용자를 로그인시키세요.

<a name="job-names"></a>
<!-- ### Job names -->
### Job names

<!-- The queue stores each job under a name, and finds the job's type by that name when it runs. The name defaults to the type's package path and name, such as `app/jobs.ProcessPodcast`, so if you move or rename the type, the jobs already on the queue have no type to run. To keep a job's name stable, give it a `JobName` method: -->
큐는 각 작업을 이름으로 저장하고, 실행할 때 그 이름으로 작업의 타입을 찾습니다. 이름의 기본값은 `app/jobs.ProcessPodcast`처럼 타입의 패키지 경로와 이름이므로, 타입을 옮기거나 이름을 바꾸면 이미 큐에 있는 작업에는 실행할 타입이 없게 됩니다. 작업의 이름을 일정하게 유지하려면 `JobName` 메서드를 정의하세요:

```go
func (ProcessPodcast) JobName() string { return "podcasts.process" }
```

<!-- Jobs already on the queue keep the fields you dispatched them with. A field you add reads as its zero value from those jobs, so make the zero value mean what the old jobs meant. A model field you add needs a pointer or a slice, which reads as nil or empty from those jobs. -->
이미 큐에 있는 작업은 디스패치할 때의 필드를 유지합니다. 필드를 추가하면 기존 작업에서 해당 필드를 읽을 때 제로 값이 반환되므로, 제로 값이 기존 작업의 의미를 나타내도록 하세요. 모델 필드를 추가할 때는 포인터나 슬라이스를 사용해야 하며, 기존 작업에서는 해당 필드가 nil 또는 빈 값으로 읽힙니다.

<a name="debounced-jobs"></a>
<!-- ### Debounced jobs -->
### Debounced jobs

<!-- Sometimes only the latest of many quick dispatches needs to run. For example, a post that's edited three times in a few seconds needs its search index updated once, not three times. Give the job a `DebounceFor` option, and a `DebounceID` method that says which dispatches replace each other: -->
때로는 짧은 시간에 여러 번 디스패치된 작업 중 가장 최근 작업만 실행하면 됩니다. 예를 들어, 몇 초 동안 세 번 수정된 게시물은 검색 인덱스를 세 번이 아니라 한 번만 업데이트하면 됩니다. 작업에 `DebounceFor` 옵션과 어떤 디스패치가 서로를 대체하는지 지정하는 `DebounceID` 메서드를 추가하세요:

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

<!-- Each dispatch waits 30 seconds before it may run. When a dispatch's turn comes, the worker removes it without running it if a later dispatch for the same post is waiting. Without `DebounceID`, every dispatch of the job replaces the ones before it. -->
각 디스패치는 실행될 수 있을 때까지 30초 동안 대기합니다. 디스패치의 차례가 되었을 때 동일한 게시물에 대해 더 나중에 이루어진 디스패치가 대기 중이면, 워커는 해당 디스패치를 실행하지 않고 제거합니다. `DebounceID`가 없으면 작업이 디스패치될 때마다 이전 디스패치들을 대체합니다.

<!-- A post that's edited all day would never have its index updated, because each edit replaces the waiting dispatch. To cap the wait, add a `MaxWait` option: -->
하루 종일 수정되는 게시물은 수정할 때마다 대기 중인 디스패치가 대체되므로 인덱스가 전혀 업데이트되지 않습니다. 대기 시간에 상한을 두려면 `MaxWait` 옵션을 추가하세요:

```go
return queue.Options{DebounceFor: 30 * time.Second, MaxWait: 2 * time.Minute}
```

<!-- Once the oldest waiting dispatch is 2 minutes old, the next dispatch runs without waiting. -->
대기 중인 가장 오래된 디스패치가 2분이 지나면 다음 디스패치는 대기 없이 실행됩니다.

<!-- The queue records each debounce ID's latest dispatch in your [cache](cache.md), so use a store that every process shares, such as `database`. The `sync` connection runs every dispatch straight away, so it doesn't debounce. -->
큐는 각 디바운스 ID의 최신 디스패치를 [cache](cache.md)에 기록하므로, `database`처럼 모든 프로세스가 공유하는 저장소를 사용하세요. `sync` 연결은 모든 디스패치를 즉시 실행하므로 디바운스를 적용하지 않습니다.

<a name="dispatching-jobs"></a>
<!-- ## Dispatching jobs -->
## Dispatching jobs

<!-- Once you've written a job, dispatch it from the code that has the work to hand off. `queue.Dispatch` pushes the job to the default connection. For example, this handler creates a podcast, then queues the podcast for processing: -->
작업을 작성했다면 처리를 넘길 일이 있는 코드에서 해당 작업을 디스패치하세요. `queue.Dispatch`는 작업을 기본 연결로 푸시합니다. 예를 들어, 다음 핸들러는 팟캐스트를 생성한 다음 처리를 위해 해당 팟캐스트를 큐에 넣습니다:

```go
package podcasts

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/queue"
	"github.com/laravel/go-framework/web"

	"app/jobs"
	"app/models"
)

func Store(r *web.Request) *web.Response {
	podcast := models.Podcast{Title: r.String("title")}
	if err := model.Create(r, &podcast); err != nil {
		return web.Fail(err)
	}

	if _, err := queue.Dispatch(r, jobs.ProcessPodcast{PodcastID: podcast.ID}); err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/podcasts")
}
```

<!-- `Dispatch` returns the job's `queue.JobID`, which is the ID that the [failed jobs](#failed-jobs) commands show. You may also dispatch jobs from commands, listeners, and other jobs. A handler passes `r`, and a command, listener, or job passes the `ctx` it received. -->
`Dispatch`는 작업의 `queue.JobID`를 반환하며, 이는 [failed jobs](#failed-jobs) 명령이 표시하는 ID입니다. 명령, 리스너 및 다른 작업에서도 작업을 디스패치할 수 있습니다. 핸들러는 `r`를 전달하고, 명령, 리스너 또는 작업은 자신이 받은 `ctx`를 전달합니다.

<a name="connections-queues-and-delays"></a>
<!-- ### Connections, queues, and delays -->
### Connections, queues, and delays

<!-- Sometimes a job belongs on another connection or queue, or shouldn't run until later. To choose where and when a job runs, start the dispatch with `queue.OnConnection`, `queue.OnQueue`, or `queue.Delay`, and chain the others before `Dispatch`: -->
때로는 작업을 다른 연결이나 큐에서 실행하거나 나중에 실행해야 할 수 있습니다. 작업을 실행할 위치와 시점을 선택하려면 `queue.OnConnection`, `queue.OnQueue` 또는 `queue.Delay`로 디스패치를 시작하고, `Dispatch` 앞에 나머지를 체이닝하세요:

```go
_, err := queue.OnConnection("reports").
	OnQueue("podcasts").
	Delay(10*time.Minute).
	Dispatch(r, jobs.ProcessPodcast{PodcastID: podcast.ID})
```

<!-- The `sync` connection runs jobs straight away, whatever their delay. To send every dispatch of a job to one queue, give the job a [`Queue` option](#job-options) instead. When a dispatch calls `OnQueue`, Laravel uses the queue that `OnQueue` names. -->
`sync` 연결은 지연 시간과 관계없이 작업을 즉시 실행합니다. 작업을 디스패치할 때마다 하나의 큐로 보내려면 대신 작업에 [`Queue` option](#job-options)을 지정하세요. 디스패치에서 `OnQueue`를 호출하면 Laravel은 `OnQueue`에서 지정한 큐를 사용합니다.

<a name="running-a-job-straight-away"></a>
<!-- ### Running a job straight away -->
### Running a job straight away

<!-- Sometimes you'd rather run a job now, in the current process, such as in a command that you run by hand and want to watch finish. Call `DispatchSync`: -->
직접 실행하고 완료될 때까지 지켜보려는 명령에서처럼, 현재 프로세스에서 작업을 바로 실행하고 싶을 때도 있습니다. `DispatchSync`를 호출하세요:

```go
err := queue.DispatchSync(r, jobs.ProcessPodcast{PodcastID: podcast.ID})
```

<!-- The job runs as a worker would run it, through its middleware, and `DispatchSync` returns its error. -->
작업은 워커가 실행할 때와 마찬가지로 미들웨어를 거쳐 실행되며, `DispatchSync`는 작업의 오류를 반환합니다.

<a name="dispatching-jobs-in-bulk"></a>
<!-- ### Dispatching jobs in bulk -->
### Dispatching jobs in bulk

<!-- When you have many jobs to dispatch at once, such as one for each of a podcast's subscribers, a `Dispatch` for each job makes a write for each job. Pass the jobs to `Bulk` instead, which pushes them in as few writes as it can: -->
팟캐스트 구독자마다 하나씩 작업을 보내는 경우처럼 한 번에 디스패치할 작업이 많을 때, 각 작업에 `Dispatch`를 사용하면 작업마다 쓰기가 발생합니다. 대신 작업들을 `Bulk`에 전달하면 가능한 한 적은 횟수의 쓰기로 큐에 넣습니다:

```go
var subscriberIDs []int64
err := db.Table("subscribers").Where("podcast_id", "=", podcast.ID).Pluck(r, "id", &subscriberIDs)
if err != nil {
	return web.Fail(err)
}

notify := make([]any, len(subscriberIDs))
for i, id := range subscriberIDs {
	notify[i] = jobs.NotifySubscriber{PodcastID: podcast.ID, SubscriberID: id}
}

if _, err := queue.OnQueue("notifications").Bulk(r, notify...); err != nil {
	return web.Fail(err)
}
```

<!-- `Bulk` returns the jobs' IDs in order. To track the jobs together, or to run code once they've all finished, use a [batch](#job-batches). -->
`Bulk`는 작업 ID를 순서대로 반환합니다. 작업들을 함께 추적하거나 모든 작업이 완료된 후 코드를 실행하려면 [batch](#job-batches)를 사용하세요.

<a name="jobs-and-database-transactions"></a>
<!-- ### Jobs and database transactions -->
### Jobs and database transactions

<!-- When you dispatch a job inside a database [transaction](database.md#transactions), a worker may pick the job up before the transaction commits, or after it rolls back. The job then finds no podcast, or processes one that never existed. To prevent this, dispatch the job with the transaction's `ctx`. The queue then pushes the job once the outermost transaction commits, and drops it on a rollback: -->
데이터베이스 [transaction](database.md#transactions) 안에서 작업을 디스패치하면 트랜잭션이 커밋되기 전이나 롤백된 후에 워커가 작업을 가져갈 수 있습니다. 그러면 작업이 팟캐스트를 찾지 못하거나 실제로 존재한 적 없는 팟캐스트를 처리하게 됩니다. 이를 방지하려면 트랜잭션의 `ctx`로 작업을 디스패치하세요. 그러면 큐는 가장 바깥쪽 트랜잭션이 커밋된 후에 작업을 큐에 넣고, 롤백되면 작업을 버립니다:

```go
err := db.Transaction(r, func(ctx context.Context) error {
	podcast := models.Podcast{Title: r.String("title")}
	if err := model.Create(ctx, &podcast); err != nil {
		return err
	}

	_, err := queue.Dispatch(ctx, jobs.ProcessPodcast{PodcastID: podcast.ID})

	return err
})
```

<!-- `Bulk`, [chains](#job-chains), and [batches](#job-batches) wait for the commit too. `DispatchSync` doesn't wait, and runs the job straight away, inside the transaction. If the push fails after the commit, your data stays committed, and `Transaction` reports the error rather than returning it, as with other [work after the commit](database.md#after-commit-work). -->
`Bulk`, [chains](#job-chains), [batches](#job-batches)도 커밋을 기다립니다. `DispatchSync`는 기다리지 않고 트랜잭션 안에서 작업을 즉시 실행합니다. 커밋 후 큐에 넣기가 실패해도 데이터는 커밋된 상태로 유지되며, 다른 [work after the commit](database.md#after-commit-work)와 마찬가지로 `Transaction`는 오류를 반환하는 대신 보고합니다.

<a name="job-options"></a>
<!-- ## Retries and timeouts -->
## Retries and timeouts

<!-- By default, a job runs only once, and a job that returns an error or panics fails for good. A job that calls another service may succeed on a second try, so you may give it a `JobOptions` method that sets how many times it may run, how long it waits between runs, and how long one run may take: -->
기본적으로 작업은 한 번만 실행되며, 오류를 반환하거나 패닉이 발생하는 작업은 영구적으로 실패합니다. 다른 서비스를 호출하는 작업은 두 번째 시도에서 성공할 수 있으므로, 실행 가능한 횟수, 실행 사이의 대기 시간, 한 번의 실행에 허용되는 시간을 설정하는 `JobOptions` 메서드를 정의할 수 있습니다:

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

<!-- With these options, a job that keeps failing waits 10 seconds before its second run and a minute before its third, then fails for good. Each retry takes the next wait in `Backoff`, and the last one repeats. -->
이 옵션을 사용하면 계속 실패하는 작업은 두 번째 실행 전에 10초, 세 번째 실행 전에 1분을 기다린 다음 영구적으로 실패합니다. 재시도할 때마다 `Backoff`의 다음 대기 시간을 사용하며, 마지막 대기 시간은 반복해서 사용됩니다.

<!--
| Option | Meaning | Default |
| --- | --- | --- |
| `Queue` | The queue the job joins, unless its dispatch names another | The connection's queue |
| `Tries` | How many times the job may run, releases included | `1` |
| `Backoff` | How long to wait before each retry | No wait |
| `Timeout` | How long one run may take | 60 seconds |
| `RetryFor` | How long after its dispatch the job may keep running again. Replaces `Tries` | No limit |
| `MaxErrors` | How many runs may fail before the job [fails for good](#limiting-errors) | No limit besides `Tries` |
| `DebounceFor`, `MaxWait` | How long a dispatch waits for a later dispatch to [replace it](#debounced-jobs) | Not debounced |
-->
| 옵션 | 의미 | 기본값 |
| --- | --- | --- |
| `Queue` | 작업을 디스패치할 때 다른 큐를 지정하지 않는 한 작업이 들어가는 큐 | 연결의 큐 |
| `Tries` | 큐로 반환하는 경우를 포함하여 작업이 실행될 수 있는 횟수 | `1` |
| `Backoff` | 각 재시도 전 대기 시간 | 대기 없음 |
| `Timeout` | 한 번의 실행에 허용되는 시간 | 60초 |
| `RetryFor` | 디스패치된 후 작업이 다시 계속 실행될 수 있는 시간. `Tries`을 대체함 | 제한 없음 |
| `MaxErrors` | 작업이 [fails for good](#limiting-errors)되기 전까지 실패할 수 있는 실행 횟수 | `Tries` 외에는 제한 없음 |
| `DebounceFor`, `MaxWait` | 후속 디스패치가 [replace it](#debounced-jobs)할 때까지 디스패치가 기다리는 시간 | 디바운스하지 않음 |

<!-- A timeout ends the run's context and fails the run. Go can't stop a goroutine from outside, so pass `ctx` to the queries and requests your job makes, and those queries and requests stop when the context ends. -->
시간 초과가 발생하면 실행의 컨텍스트가 종료되고 해당 실행이 실패합니다. Go는 외부에서 고루틴을 중지할 수 없으므로 작업에서 수행하는 쿼리와 요청에 `ctx`를 전달하세요. 그러면 컨텍스트가 종료될 때 해당 쿼리와 요청도 중지됩니다.

<!-- When a job fails for good, the worker moves it to the [failed jobs table](#failed-jobs), runs its [`Failed` method](#handling-failures), and logs the error. -->
작업이 최종적으로 실패하면 워커는 해당 작업을 [failed jobs table](#failed-jobs)로 이동하고, 해당 작업의 [`Failed` method](#handling-failures)를 실행한 다음 오류를 로그에 기록합니다.

<a name="limiting-errors"></a>
<!-- ### Limiting errors -->
### Limiting errors

<!-- A job that [releases itself](#releasing-deleting-and-failing) often, such as one waiting on a rate limit, needs many runs, but should still give up if it keeps failing. Give it a `RetryFor`, so it may release itself for as long as that allows, and a `MaxErrors`, so it fails for good after that many errors: -->
요청 제한이 풀리기를 기다리는 작업처럼 자주 [releases itself](#releasing-deleting-and-failing)하는 작업은 여러 번 실행되어야 하지만, 계속 실패한다면 결국 포기해야 합니다. `RetryFor`를 설정하면 허용된 시간 동안 스스로를 큐에 다시 넣을 수 있고, `MaxErrors`를 설정하면 해당 횟수만큼 오류가 발생한 후 최종적으로 실패합니다:

```go
func (SyncContacts) JobOptions() queue.Options {
	return queue.Options{RetryFor: time.Hour, MaxErrors: 3}
}
```

<!-- The worker counts each job's errors in your [cache](cache.md), so use a store that all your workers share, such as `database`. -->
워커는 [cache](cache.md)에 각 작업의 오류 횟수를 기록하므로, `database`처럼 모든 워커가 공유하는 저장소를 사용하세요.

<a name="inside-a-job"></a>
<!-- ## Inside a job -->
## Inside a job

<!-- Sometimes a job needs to know about its own run, such as to log which run this is. `queue.AttemptOf(ctx)` describes the current run. `Number()` counts the runs, starting at 1, and `ID()` returns the ID that the dispatch returned: -->
현재 몇 번째 실행인지 로그에 기록하는 경우처럼 작업에서 자신의 실행 정보를 알아야 할 때가 있습니다. `queue.AttemptOf(ctx)`는 현재 실행을 나타냅니다. `Number()`는 1부터 시작하는 실행 횟수를 나타내고, `ID()`는 디스패치 시 반환된 ID를 반환합니다:

```go
func (j ProcessPodcast) Handle(ctx context.Context) error {
	attempt := queue.AttemptOf(ctx)
	slog.InfoContext(ctx, "processing podcast", "id", attempt.ID(), "run", attempt.Number())

	// ...

	return nil
}
```

<!-- The attempt's `Name()`, `Connection()`, and `Queue()` methods return the job's name, and the connection and queue that the job came from. -->
시도 객체의 `Name()`, `Connection()`, `Queue()` 메서드는 작업의 이름, 작업을 가져온 연결과 큐를 각각 반환합니다.

<a name="releasing-deleting-and-failing"></a>
<!-- ### Releasing, deleting, and failing -->
### Releasing, deleting, and failing

<!-- A job may also decide what happens to it next by returning one of the queue's errors. For example, this job deletes itself if its podcast was deleted, and puts itself back on the queue while the podcast's audio is still uploading: -->
작업은 큐의 오류 중 하나를 반환하여 다음에 자신을 어떻게 처리할지 결정할 수도 있습니다. 예를 들어, 다음 작업은 팟캐스트가 삭제되었다면 자신을 삭제하고, 팟캐스트 오디오가 아직 업로드 중이면 자신을 큐에 다시 넣습니다:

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
- `queue.Release(delay)` puts the job back on its queue, to run again once the delay passes. The next run counts toward the job's `Tries`, so a job that releases itself often needs a `RetryFor` instead, as [Limiting errors](#limiting-errors) shows.
- `queue.Delete()` removes the job without running it again.
- `queue.Fail(err)` fails the job for good with `err`, without retrying it.
-->
- `queue.Release(delay)`는 지연 시간이 지난 후 다시 실행되도록 작업을 원래 큐에 다시 넣습니다. 다음 실행도 작업의 `Tries`에 포함되므로, 자주 자신을 큐에 다시 넣는 작업은 [Limiting errors](#limiting-errors)에서 보여 주듯이 대신 `RetryFor`가 필요합니다.
- `queue.Delete()`는 작업을 다시 실행하지 않고 제거합니다.
- `queue.Fail(err)`는 재시도하지 않고 `err`와 함께 작업을 최종적으로 실패 처리합니다.

<!-- Any other error fails the run, and the worker retries the job if its options allow. The one exception is a [rate limit](rate-limiting.md#outside-a-request)'s `*rate.TooManyAttempts`: the worker puts the job back on its queue until the limit allows another attempt, as `queue.Release` would. If the wait would run past the job's `RetryFor`, the job fails for good instead. -->
그 밖의 오류는 모두 실행을 실패하게 하며, 작업 옵션이 허용하면 워커가 작업을 재시도합니다. 유일한 예외는 [rate limit](rate-limiting.md#outside-a-request)의 `*rate.TooManyAttempts`입니다. 이 경우 워커는 `queue.Release`와 마찬가지로 제한이 다음 시도를 허용할 때까지 작업을 큐에 다시 넣습니다. 대기 시간이 작업의 `RetryFor`을 넘기게 된다면 작업은 대신 영구적으로 실패합니다.

<a name="handling-failures"></a>
<!-- ### Handling failures -->
### Handling failures

<!-- When a job fails for good, you may want to tell the user or undo work the job had started. Add a `Failed` method next to `Handle`, and the worker calls `Failed` with the error that failed the job. For example, this method records the error on the podcast, so your application can show the podcast's owner what went wrong: -->
작업이 영구적으로 실패하면 사용자에게 알리거나 작업이 시작한 처리를 되돌리고 싶을 수 있습니다. `Handle` 옆에 `Failed` 메서드를 추가하면 워커가 작업을 실패하게 한 오류와 함께 `Failed`를 호출합니다. 예를 들어 다음 메서드는 팟캐스트에 오류를 기록하여 애플리케이션이 팟캐스트 소유자에게 무엇이 잘못되었는지 보여줄 수 있게 합니다:

```go
func (j ProcessPodcast) Failed(ctx context.Context, err error) error {
	_, updateErr := db.Table("podcasts").Where("id", "=", j.PodcastID).
		Update(ctx, db.Values{"failure": err.Error()})

	return updateErr
}
```

<!-- `Failed` receives a fresh copy of the job, read back from its stored data, so changes that `Handle` made to its own copy are gone. The worker logs the error that `Failed` returns. -->
`Failed`는 저장된 데이터에서 다시 읽어 온 작업의 새 복사본을 받으므로, `Handle`이 자신의 복사본에 적용한 변경 사항은 사라집니다. 워커는 `Failed`가 반환하는 오류를 로그에 기록합니다.

<a name="job-middleware"></a>
<!-- ## Job middleware -->
## Job middleware

<!-- Some checks apply to many jobs, such as staying within your mail provider's sending limit, or skipping work for a user who never verified their email address. Rather than repeat the check in each `Handle`, you may write it once as job middleware, which wraps code around a job's `Handle`. -->
메일 서비스 프로바이더의 발송 한도를 지키거나 이메일 주소를 인증한 적 없는 사용자의 작업을 건너뛰는 등, 여러 작업에 적용되는 검사도 있습니다. 각 `Handle`에서 검사를 반복하는 대신, 작업의 `Handle`을 코드로 감싸는 작업 미들웨어로 한 번만 작성할 수 있습니다.

<!-- A `queue.Middleware` is a function that takes the run's context and a `next` function, which runs the rest of the job. For example, this middleware [rate limits](rate-limiting.md#outside-a-request) the jobs that send mail to 14 a second across every worker. When a job is over the limit, `rate.Attempt` returns a `*rate.TooManyAttempts`, and the worker puts the job back on its queue until the limit allows it: -->
`queue.Middleware`는 실행 컨텍스트와 나머지 작업을 실행하는 `next` 함수를 받는 함수입니다. 예를 들어 다음 미들웨어는 모든 워커를 통틀어 메일을 보내는 작업을 초당 14개로 [rate limits](rate-limiting.md#outside-a-request)합니다. 작업이 한도를 초과하면 `rate.Attempt`가 `*rate.TooManyAttempts`를 반환하고, 워커는 제한이 작업을 허용할 때까지 작업을 큐에 다시 넣습니다:

```go
// jobs/middleware.go
package jobs

import (
	"context"

	"github.com/laravel/go-framework/rate"
)

func MailRateLimit(ctx context.Context, next func(ctx context.Context) error) error {
	if _, err := rate.Attempt(ctx, "mail", rate.PerSecond(14)); err != nil {
		return err
	}

	return next(ctx)
}
```

<!-- Each release counts toward the job's `Tries`, so give a rate-limited job a `RetryFor` instead, as [Limiting errors](#limiting-errors) shows. -->
큐에 다시 넣을 때마다 작업의 `Tries`에 포함되므로, [Limiting errors](#limiting-errors)에서 보여 주듯이 속도 제한이 적용되는 작업에는 대신 `RetryFor`을 지정하세요.

<!-- Sometimes a middleware needs data from the job it wraps, such as the ID of the user that a newsletter goes to. Write a function that takes the data and returns a `queue.Middleware`. For example, `SkipUnverifiedUsers` deletes the job when the user hasn't verified their email address: -->
때로는 미들웨어에 뉴스레터를 받을 사용자의 ID처럼 자신이 감싸는 작업의 데이터가 필요합니다. 데이터를 받아 `queue.Middleware`를 반환하는 함수를 작성하세요. 예를 들어 `SkipUnverifiedUsers`는 사용자가 이메일 주소를 인증하지 않았을 때 작업을 삭제합니다:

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

<!-- To give a job middleware, add a `Middleware` method that lists the middleware. The worker calls the method on the job it read from the queue, so the method may pass the job's fields to the middleware: -->
작업에 미들웨어를 지정하려면 미들웨어를 나열하는 `Middleware` 메서드를 추가하세요. 워커는 큐에서 읽어 온 작업에서 이 메서드를 호출하므로, 메서드는 작업의 필드를 미들웨어에 전달할 수 있습니다:

```go
type SendNewsletter struct {
	UserID int64
}

func (j SendNewsletter) Middleware() []queue.Middleware {
	return []queue.Middleware{SkipUnverifiedUsers(j.UserID), MailRateLimit}
}
```

<!-- The middleware run in the order you list them, so `SkipUnverifiedUsers` runs first and wraps `MailRateLimit`, which wraps `Handle`. The job's `Timeout` covers its middleware and `Handle` together, and the middleware run wherever the job runs, including on the `sync` connection, with `DispatchSync`, and in [tests](#testing-a-job). -->
미들웨어는 나열한 순서대로 실행되므로 `SkipUnverifiedUsers`가 먼저 실행되어 `MailRateLimit`를 감싸고, 이 미들웨어는 `Handle`를 감쌉니다. 작업의 `Timeout`은 미들웨어와 `Handle`에 함께 적용되며, 미들웨어는 `sync` 연결, `DispatchSync` 사용 시, [tests](#testing-a-job) 등을 포함하여 작업이 실행되는 모든 곳에서 실행됩니다.

<!-- Each middleware runs with the job's `ctx`, so a middleware reaches the application as `Handle` does. A middleware may also handle the error that `next` returns. For example, this middleware puts a job back on its queue for a minute when its `Handle` fails, in place of failing the run: -->
각 미들웨어는 작업의 `ctx`로 실행되므로 `Handle`와 같은 방식으로 애플리케이션에 접근합니다. 미들웨어는 `next`가 반환하는 오류도 처리할 수 있습니다. 예를 들어, 다음 미들웨어는 작업의 `Handle`가 실패하면 실행을 실패로 처리하는 대신 작업을 큐에 다시 넣어 1분 동안 대기시킵니다:

```go
func ReleaseOnError(ctx context.Context, next func(ctx context.Context) error) error {
	if err := next(ctx); err != nil {
		slog.WarnContext(ctx, "Releasing the job after an error.", "error", err)

		return queue.Release(time.Minute)
	}

	return nil
}
```

<!-- Because `Middleware` returns a slice, you may build the list as you would any other slice. To add a middleware only for some jobs, append it in an `if`. To share a list among several jobs, return it from a function of your own, such as `func Mail() []queue.Middleware { return []queue.Middleware{MailRateLimit, ReleaseOnError} }`, and call that function from each job's `Middleware` method. -->
`Middleware`는 슬라이스를 반환하므로 다른 슬라이스와 마찬가지로 목록을 구성할 수 있습니다. 일부 작업에만 미들웨어를 추가하려면 `if` 안에서 추가하세요. 여러 작업에서 목록을 공유하려면 `func Mail() []queue.Middleware { return []queue.Middleware{MailRateLimit, ReleaseOnError} }`와 같은 자체 함수에서 목록을 반환하고 각 작업의 `Middleware` 메서드에서 해당 함수를 호출하세요.

<a name="job-chains"></a>
<!-- ## Job chains -->
## Job chains

<!-- Some work has to happen in steps. Before a podcast goes live, your application processes its audio, then optimizes the audio, then releases the podcast, and each step needs the previous step to have finished. A chain is a list of jobs that run one after another. Laravel dispatches each job only after the previous job succeeds, so if a job fails, the rest of the chain doesn't run. Pass the jobs to `queue.NewChain` in order, and dispatch the chain: -->
일부 작업은 단계별로 진행해야 합니다. 팟캐스트를 공개하기 전에 애플리케이션은 오디오를 처리한 다음 오디오를 최적화하고 마지막으로 팟캐스트를 공개하며, 각 단계는 이전 단계가 완료되어야 진행할 수 있습니다. 체인은 차례로 실행되는 작업 목록입니다. Laravel은 이전 작업이 성공한 후에만 각 작업을 디스패치하므로, 작업이 실패하면 체인의 나머지 작업은 실행되지 않습니다. 작업을 순서대로 `queue.NewChain`에 전달하고 체인을 디스패치하세요:

```go
func Publish(r *web.Request) *web.Response {
	podcast, err := r.PathInt("podcast")
	if err != nil {
		return web.Fail(err)
	}
	id := int64(podcast)

	_, err = queue.NewChain(
		jobs.ProcessPodcast{PodcastID: id},
		jobs.OptimizePodcast{PodcastID: id},
		jobs.ReleasePodcast{PodcastID: id},
	).Dispatch(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- When you only know a chain's jobs at runtime, you may build the chain in steps. The chain's `Then` method returns a copy of the chain with more jobs at its end. For example, this handler adds a transcript step only when the form asks for one: -->
런타임에만 체인의 작업을 알 수 있는 경우 체인을 단계별로 구성할 수 있습니다. 체인의 `Then` 메서드는 끝에 작업이 더 추가된 체인의 복사본을 반환합니다. 예를 들어, 다음 핸들러는 폼에서 요청한 경우에만 전사 단계를 추가합니다:

```go
chain := queue.NewChain(jobs.ProcessPodcast{PodcastID: id})
if r.Bool("transcribe") {
	chain = chain.Then(jobs.TranscribePodcast{PodcastID: id})
}

_, err := chain.Then(jobs.ReleasePodcast{PodcastID: id}).Dispatch(r)
```

<!-- Each job uses its own [options](#job-options), so the worker retries a failed job as its options allow before the chain continues. A job that [releases itself](#releasing-deleting-and-failing) holds the chain back until it succeeds, and a job that deletes itself lets the chain continue. A job deleted because [a model's row is gone](#models-in-jobs) ends the chain. -->
각 작업은 자체 [options](#job-options)을 사용하므로 워커는 체인이 계속되기 전에 해당 옵션이 허용하는 대로 실패한 작업을 재시도합니다. [releases itself](#releasing-deleting-and-failing) 작업은 성공할 때까지 체인의 진행을 보류하며, 자신을 삭제하는 작업은 체인이 계속 진행되도록 합니다. [a model's row is gone](#models-in-jobs) 때문에 삭제된 작업은 체인을 종료합니다.

<!-- To choose where the chain goes, start it with `queue.OnConnection` or `queue.OnQueue`, as in `queue.OnQueue("podcasts").Chain(...)`. The connection and queue apply to every job in the chain, and a `Delay` applies to the first job. -->
체인을 보낼 위치를 선택하려면 `queue.OnQueue("podcasts").Chain(...)`처럼 `queue.OnConnection` 또는 `queue.OnQueue`로 시작하세요. 연결과 큐는 체인의 모든 작업에 적용되며, `Delay`는 첫 번째 작업에 적용됩니다.

<!-- Make each job in a chain safe to run twice. If a job succeeds but the worker can't dispatch the next job, the worker retries the job that succeeded. -->
체인의 각 작업은 두 번 실행해도 안전하도록 만드세요. 작업이 성공했지만 워커가 다음 작업을 디스패치할 수 없는 경우, 워커는 성공한 작업을 재시도합니다.

<a name="adding-jobs-to-the-chain"></a>
<!-- ### Adding jobs to the chain -->
### Adding jobs to the chain

<!-- Sometimes a job only learns while it runs that more work is needed, such as a podcast that turns out to need a transcript. A running job may add jobs to its chain through its attempt. `PrependToChain` runs jobs next, and `AppendToChain` runs jobs at the end of the chain: -->
대본이 필요하다는 사실이 뒤늦게 밝혀진 팟캐스트처럼, 작업을 실행하는 도중에야 추가 작업이 필요하다는 사실을 알게 되는 경우가 있습니다. 실행 중인 작업은 자신의 실행 시도 객체를 통해 체인에 작업을 추가할 수 있습니다. `PrependToChain`은 작업을 바로 다음에 실행하고, `AppendToChain`은 작업을 체인 끝에서 실행합니다:

```go
func (j ProcessPodcast) Handle(ctx context.Context) error {
	// ...

	attempt := queue.AttemptOf(ctx)
	attempt.PrependToChain(TranscribePodcast{PodcastID: j.PodcastID})
	attempt.AppendToChain(NotifyHosts{PodcastID: j.PodcastID})

	return nil
}
```

<!-- The added jobs join the chain only if the job succeeds or deletes itself. A job that isn't in a chain may add jobs too, and the added jobs start a new chain. -->
추가된 작업은 현재 작업이 성공하거나 자신을 삭제한 경우에만 체인에 합류합니다. 체인에 속하지 않은 작업도 작업을 추가할 수 있으며, 이 경우 추가된 작업들이 새 체인을 시작합니다.

<a name="chain-failures"></a>
<!-- ### Chain failures -->
### Chain failures

<!-- When a job in a chain fails for good, the rest of the chain doesn't run. To respond to the failure, such as by recording it on the podcast, pass a callback to the chain's `Catch`. A callback is a struct with a `Catch` method. The chain stores the callback until the worker needs it, as the queue stores a job, so list each callback in `jobs.All` with your jobs: -->
체인의 작업이 최종적으로 실패하면 체인의 나머지 작업은 실행되지 않습니다. 팟캐스트에 실패를 기록하는 등의 방식으로 실패에 대응하려면 체인의 `Catch`에 콜백을 전달하세요. 콜백은 `Catch` 메서드가 있는 구조체입니다. 큐가 작업을 저장하는 것처럼 체인은 워커가 콜백을 필요로 할 때까지 콜백을 저장하므로, 각 콜백을 작업과 함께 `jobs.All`에 나열하세요:

```go
type PodcastFailed struct {
	PodcastID int64
}

func (c PodcastFailed) Catch(ctx context.Context, batch *queue.Batch, err error) error {
	_, updateErr := db.Table("podcasts").Where("id", "=", c.PodcastID).
		Update(ctx, db.Values{"failure": err.Error()})

	return updateErr
}
```

```go
_, err := queue.NewChain(jobs.ProcessPodcast{PodcastID: id}, jobs.OptimizePodcast{PodcastID: id}).
	Catch(jobs.PodcastFailed{PodcastID: id}).
	Dispatch(r)
```

<!-- A chain's callback receives a nil `*queue.Batch`, because the chain isn't a [batch](#job-batches). The worker calls the callback once and logs its error without retrying it, so for work that must happen, or that takes a while, dispatch a job from the callback. -->
체인은 [batch](#job-batches)이 아니므로 체인의 콜백은 nil인 `*queue.Batch`을 받습니다. 워커는 콜백을 한 번 호출하고 재시도 없이 오류를 로그에 기록하므로, 반드시 수행해야 하거나 시간이 걸리는 작업은 콜백에서 작업으로 디스패치하세요.

<!-- If you [retry the failed job](#failed-jobs) and the retry succeeds, the chain continues with the next job. -->
[retry the failed job](#failed-jobs)하고 재시도가 성공하면 체인은 다음 작업을 계속 실행합니다.

<a name="job-batches"></a>
<!-- ## Job batches -->
## Job batches

<!-- Say a user uploads a CSV file of 300 contacts. You may split the import into jobs of 100 rows each, run the jobs in parallel, and mark the import as complete once they've all run. A batch is a group of jobs like these, which run in parallel on your workers and which you track as one. When the batch's jobs have run, the worker calls the callbacks you gave the batch. -->
사용자가 연락처 300개가 담긴 CSV 파일을 업로드한다고 가정해 보겠습니다. 가져오기를 각각 100개 행을 처리하는 작업으로 나누고, 작업을 병렬로 실행한 뒤, 모든 작업이 실행되면 가져오기를 완료로 표시할 수 있습니다. 배치는 이처럼 워커에서 병렬로 실행되고 하나로 추적하는 작업들의 그룹입니다. 배치의 작업들이 실행되면 워커는 배치에 지정한 콜백을 호출합니다.

<!-- To start a batch, pass the jobs to `queue.NewBatch` and dispatch the batch. For example, this handler starts the import, where `ImportCsv` is a job that imports a range of rows: -->
배치를 시작하려면 작업들을 `queue.NewBatch`에 전달하고 배치를 디스패치하세요. 예를 들어 다음 핸들러는 가져오기를 시작하며, 여기서 `ImportCsv`는 지정된 범위의 행을 가져오는 작업입니다:

```go
func Start(r *web.Request) *web.Response {
	id, err := r.PathInt("import")
	if err != nil {
		return web.Fail(err)
	}
	importID := int64(id)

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

<!-- `Dispatch` stores the batch, dispatches every job, and returns the batch's `queue.BatchID`, which you may use to [check the batch's progress](#inspecting-batches). The jobs may finish in any order. To choose where the jobs go, start the batch with `queue.OnConnection` or `queue.OnQueue`, as in `queue.OnQueue("imports").Batch(...)`. -->
`Dispatch`은 배치를 저장하고 모든 작업을 디스패치한 다음 배치의 `queue.BatchID`을 반환하며, 이를 사용하여 [check the batch's progress](#inspecting-batches)할 수 있습니다. 작업은 어떤 순서로든 완료될 수 있습니다. 작업이 전달될 곳을 선택하려면 `queue.OnQueue("imports").Batch(...)`처럼 `queue.OnConnection` 또는 `queue.OnQueue`로 배치를 시작하세요.

<a name="batch-callbacks"></a>
<!-- ### Batch callbacks -->
### Batch callbacks

<!-- A batch's callbacks are structs, as a [chain's callbacks](#chain-failures) are, so list each callback in `jobs.All` with your jobs. A batch takes callbacks at three points, and the worker calls the callback's method with the same name as the point: -->
배치의 콜백은 [chain's callbacks](#chain-failures)와 마찬가지로 구조체이므로, 작업과 함께 각 콜백을 `jobs.All`에 나열하세요. 배치는 세 시점에 대한 콜백을 받으며, 워커는 해당 시점과 이름이 같은 콜백의 메서드를 호출합니다:

<!--
| Method | When the worker calls the method |
| --- | --- |
| `Then(ctx, batch *queue.Batch) error` | When every job has succeeded |
| `Catch(ctx, batch *queue.Batch, err error) error` | When the first job fails for good |
| `Finally(ctx, batch *queue.Batch) error` | When every job has run, whether it succeeded, failed, or was skipped |
-->
| 메서드 | 워커가 메서드를 호출하는 시점 |
| --- | --- |
| `Then(ctx, batch *queue.Batch) error` | 모든 작업이 성공했을 때 |
| `Catch(ctx, batch *queue.Batch, err error) error` | 작업이 처음으로 영구적으로 실패했을 때 |
| `Finally(ctx, batch *queue.Batch) error` | 성공, 실패 또는 건너뛰기 여부와 관계없이 모든 작업이 실행되었을 때 |

<!-- For example, this callback marks your application's import as complete, or records why the import failed: -->
예를 들어, 이 콜백은 애플리케이션의 가져오기를 완료로 표시하거나 가져오기가 실패한 이유를 기록합니다:

```go
type ImportFinished struct {
	ImportID int64
}

func (c ImportFinished) Then(ctx context.Context, batch *queue.Batch) error {
	_, err := db.Table("imports").Where("id", "=", c.ImportID).Update(ctx, db.Values{"completed": true})

	return err
}

func (c ImportFinished) Catch(ctx context.Context, batch *queue.Batch, err error) error {
	_, updateErr := db.Table("imports").Where("id", "=", c.ImportID).Update(ctx, db.Values{"failure": err.Error()})

	return updateErr
}
```

<!-- The `*queue.Batch` that a callback receives holds the batch's job counts as they are when the worker calls the callback. You may call `Then`, `Catch`, and `Finally` more than once to add more callbacks. -->
콜백이 받는 `*queue.Batch`에는 워커가 콜백을 호출하는 시점의 배치 작업 수가 담겨 있습니다. `Then`, `Catch`, `Finally`을 여러 번 호출하여 콜백을 더 추가할 수 있습니다.

<a name="chains-and-batches"></a>
<!-- ### Chains and batches -->
### Chains and batches

<!-- Sometimes each item in a batch needs steps of its own, such as releasing each podcast and then notifying its subscribers. A batch may hold [chains](#job-chains) for this. Each chain's jobs run one after another, in parallel with the batch's other jobs: -->
각 팟캐스트를 공개한 다음 구독자에게 알리는 것처럼, 배치의 각 항목에 자체적인 단계가 필요할 때가 있습니다. 이를 위해 배치에 [chains](#job-chains)을 포함할 수 있습니다. 각 체인의 작업은 순서대로 실행되며, 배치의 다른 작업과는 병렬로 실행됩니다:

```go
_, err := queue.NewBatch(
	queue.NewChain(jobs.ReleasePodcast{PodcastID: 1}, jobs.SendReleaseNotification{PodcastID: 1}),
	queue.NewChain(jobs.ReleasePodcast{PodcastID: 2}, jobs.SendReleaseNotification{PodcastID: 2}),
).Then(jobs.ReleaseFinished{}).Dispatch(r)
```

<!-- A batch may also be a step of a chain. The chain continues when every job of the batch has run, unless the batch is cancelled: -->
배치를 체인의 한 단계로 사용할 수도 있습니다. 배치가 취소되지 않는 한, 배치의 모든 작업이 실행되면 체인이 계속 진행됩니다:

```go
_, err := queue.NewChain(
	jobs.FlushPodcastCache{},
	queue.NewBatch(jobs.ReleasePodcast{PodcastID: 1}, jobs.ReleasePodcast{PodcastID: 2}),
	queue.NewBatch(jobs.SendReleaseNotification{PodcastID: 1}, jobs.SendReleaseNotification{PodcastID: 2}),
).Dispatch(r)
```

<a name="adding-jobs-and-cancelling-batches"></a>
<!-- ### Adding jobs and cancelling batches -->
### Adding jobs and cancelling batches

<!-- A job of a batch may add jobs to its batch through its attempt. For a large import, the handler may dispatch a batch of one job that splits the file, rather than reading the file to build every job up front: -->
배치에 속한 작업은 자신의 실행 시도를 통해 해당 배치에 작업을 추가할 수 있습니다. 대규모 가져오기의 경우, 핸들러는 파일을 읽어 모든 작업을 미리 만드는 대신 파일을 분할하는 작업 하나로 구성된 배치를 디스패치할 수 있습니다:

```go
func (j SplitImport) Handle(ctx context.Context) error {
	var total int64
	if err := db.Table("imports").Where("id", "=", j.ImportID).Value(ctx, "total_rows", &total); err != nil {
		return err
	}

	attempt := queue.AttemptOf(ctx)
	for from := int64(1); from <= total; from += 100 {
		attempt.AddToBatch(ImportCsv{ImportID: j.ImportID, From: from, To: from + 99})
	}

	return nil
}
```

<!-- The batch waits for the added jobs before it finishes. To cancel the batch, call `attempt.CancelBatch()`. The worker then skips the batch's jobs that haven't run yet, and the batch's `Then` callbacks never run. Outside a job, call `queue.CancelBatch(ctx, batchID)`. -->
배치는 추가된 작업이 끝날 때까지 기다린 후 완료됩니다. 배치를 취소하려면 `attempt.CancelBatch()`을 호출하세요. 그러면 워커는 배치에서 아직 실행되지 않은 작업을 건너뛰고, 배치의 `Then` 콜백은 실행되지 않습니다. 작업 외부에서는 `queue.CancelBatch(ctx, batchID)`을 호출하세요.

<a name="inspecting-batches"></a>
<!-- ### Inspecting batches -->
### Inspecting batches

<!-- While a batch runs, you may want to show the user its progress, such as on the import's page. `queue.FindBatch` reads a batch by its ID, and reports false when the batch doesn't exist: -->
배치가 실행되는 동안 가져오기 페이지 등에서 사용자에게 진행 상황을 보여주고 싶을 수 있습니다. `queue.FindBatch`은 ID로 배치를 읽으며, 배치가 존재하지 않으면 false를 반환합니다:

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

<!-- A `*queue.Batch` encodes as JSON. Its fields include `TotalJobs`, `PendingJobs`, and `FailedJobs`. Its `Progress` method returns a percentage from 0 to 100, and its `Finished` and `Cancelled` methods report whether the batch has finished or was cancelled. -->
`*queue.Batch`은 JSON으로 인코딩됩니다. 필드에는 `TotalJobs`, `PendingJobs`, `FailedJobs`이 포함됩니다. `Progress` 메서드는 0부터 100까지의 백분율을 반환하고, `Finished` 및 `Cancelled` 메서드는 배치가 완료되었는지 또는 취소되었는지를 알려줍니다.

<a name="batch-failures"></a>
<!-- ### Batch failures -->
### Batch failures

<!-- When a job of a batch fails for good, the worker cancels the batch, calls its `Catch` callbacks, and skips the jobs that haven't run yet. Sometimes the rest of the batch should still run, such as an import that should keep every row that imports cleanly. To keep a batch running after a failure, call `AllowFailures`: -->
배치의 작업이 최종적으로 실패하면 워커는 배치를 취소하고, 해당 배치의 `Catch` 콜백을 호출하며, 아직 실행되지 않은 작업을 건너뜁니다. 정상적으로 가져온 모든 행을 유지해야 하는 가져오기 작업처럼, 배치의 나머지 작업을 계속 실행해야 할 때도 있습니다. 실패 후에도 배치를 계속 실행하려면 `AllowFailures`을 호출하세요:

```go
_, err := queue.NewBatch(
	jobs.ImportCsv{ImportID: importID, From: 1, To: 100},
	jobs.ImportCsv{ImportID: importID, From: 101, To: 200},
).
	AllowFailures().
	Catch(jobs.ImportFinished{ImportID: importID}).
	Dispatch(r)
```

<!-- A batch that allows failures calls its `Catch` callbacks after its first failure, and calls its `Then` callbacks only once a retry of each failed job succeeds. To retry every failed job of a batch, pass the batch's ID to `queue:retry-batch`. A batch that doesn't allow failures was cancelled at its first failure, so it can't be retried this way: -->
실패를 허용하는 배치는 첫 번째 실패 후 `Catch` 콜백을 호출하고, 실패한 각 작업의 재시도가 모두 성공한 후에만 `Then` 콜백을 호출합니다. 배치에서 실패한 모든 작업을 재시도하려면 배치의 ID를 `queue:retry-batch`에 전달하세요. 실패를 허용하지 않는 배치는 첫 번째 실패 시 취소되었으므로 이 방법으로 재시도할 수 없습니다:

```shell
go run . queue:retry-batch 01a1cd68-56b9-78a0-97cb-35ffb6a41b05
```

<a name="pruning-batches"></a>
<!-- ### Pruning batches -->
### Pruning batches

<!-- The batches tables keep every batch until you delete it. The `queue:prune-batches` command deletes the batches that finished more than 24 hours ago, and `--hours` sets how many hours to keep them instead. To prune batches every day, [schedule](scheduling.md) the command in `commands/schedule.go`: -->
배치 테이블은 삭제할 때까지 모든 배치를 보관합니다. `queue:prune-batches` 명령은 완료된 지 24시간이 넘은 배치를 삭제하며, `--hours`는 대신 적용할 보관 시간을 설정합니다. 매일 배치를 정리하려면 `commands/schedule.go`에서 명령을 [schedule](scheduling.md)하세요:

```go
func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Command("queue:prune-batches --hours=48").Daily()
}
```

<!-- `--unfinished=N` also deletes unfinished batches created more than N hours ago, and `--cancelled=N` deletes cancelled batches created more than N hours ago. Delete an unfinished batch only when you've given up on it, because its callbacks will never run. -->
`--unfinished=N`는 생성된 지 N시간이 넘은 미완료 배치도 삭제하며, `--cancelled=N`는 생성된 지 N시간이 넘은 취소된 배치를 삭제합니다. 미완료 배치를 삭제하면 해당 콜백이 실행될 일이 없으므로, 배치를 포기한 경우에만 삭제하세요.

<a name="running-the-worker"></a>
<!-- ## Running the worker -->
## Running the worker

<!-- A dispatched job waits on its queue until a worker takes it. The `queue:work` command starts a worker, which runs jobs as they become available: -->
디스패치된 작업은 워커가 가져갈 때까지 큐에서 대기합니다. `queue:work` 명령은 워커를 시작하며, 워커는 실행 가능한 작업이 생기면 해당 작업을 실행합니다:

```shell
go run . queue:work
```

<!-- The worker keeps running until you stop it. After each run of a job, the worker prints the job's name and how long the run took. When the run didn't succeed, the worker also prints how the run ended and its error: -->
워커는 중지할 때까지 계속 실행됩니다. 작업을 실행할 때마다 워커는 작업 이름과 실행에 걸린 시간을 출력합니다. 실행이 성공하지 못한 경우에는 실행이 어떻게 끝났는지와 오류도 출력합니다:

```text
◆ jobs.ProcessPodcast  412.4ms
▲ jobs.SendInvoice retrying  18.2ms
  the payment service timed out
```

<!-- The worker runs the code it was built with, so restart the worker after you change your code. In development, `npm run dev` runs a worker alongside your application, and restarts the worker when your code changes. -->
워커는 빌드 시 사용한 코드를 실행하므로, 코드를 변경한 후에는 워커를 다시 시작하세요. 개발 중에는 `npm run dev`가 애플리케이션과 함께 워커를 실행하고, 코드가 변경되면 워커를 다시 시작합니다.

<a name="worker-options"></a>
<!-- ### Worker options -->
### Worker options

<!-- By default, the worker takes jobs from the default connection's queue. You may name another connection, or list several queues in priority order. In the second command below, the worker takes a job from `default` only when `high` is empty: -->
기본적으로 워커는 기본 연결의 큐에서 작업을 가져옵니다. 다른 연결의 이름을 지정하거나 여러 큐를 우선순위 순서대로 나열할 수 있습니다. 아래의 두 번째 명령에서 워커는 `high`이 비어 있을 때만 `default`에서 작업을 가져옵니다:

```shell
go run . queue:work reports
go run . queue:work --queue=high,default
```

<!--
| Option | Meaning | Default |
| --- | --- | --- |
| `CONNECTION` | The connection to take jobs from | The default connection |
| `--queue=high,default` | The queues to take jobs from, in priority order | The connection's queue |
| `--concurrency=4` | How many jobs to run at the same time | `1` |
| `--sleep=3` | How many seconds to wait before checking again when no job is available | `3` |
| `--max-jobs=1000` | Stop after this many jobs | No limit |
| `--max-time=3600` | Stop after this many seconds | No limit |
| `--stop-when-empty` | Stop once the queues are empty | Off |
-->
| 옵션 | 의미 | 기본값 |
| --- | --- | --- |
| `CONNECTION` | 작업을 가져올 연결 | 기본 연결 |
| `--queue=high,default` | 작업을 가져올 큐 목록(우선순위 순) | 연결의 큐 |
| `--concurrency=4` | 동시에 실행할 작업 수 | `1` |
| `--sleep=3` | 사용 가능한 작업이 없을 때 다시 확인하기 전까지 대기할 시간(초) | `3` |
| `--max-jobs=1000` | 이 수만큼 작업을 처리한 후 중지 | 제한 없음 |
| `--max-time=3600` | 지정한 초가 지나면 중지 | 제한 없음 |
| `--stop-when-empty` | 큐가 비면 중지 | 꺼짐 |

<!-- Each job runs in a goroutine of its own, so `--concurrency` helps most when your jobs spend their time waiting on the network or the database. You may also run several workers, on one server or many, and only one worker takes each job. -->
각 작업은 별도의 고루틴에서 실행되므로, 작업이 네트워크나 데이터베이스를 기다리는 데 시간을 보내는 경우 `--concurrency`가 가장 큰 도움이 됩니다. 하나 또는 여러 서버에서 여러 워커를 실행할 수도 있으며, 각 작업은 하나의 워커만 가져갑니다.

<a name="running-workers-in-production"></a>
<!-- ### Running workers in production -->
### Running workers in production

<!-- In production, run the worker under a process manager, such as systemd or Supervisor, that starts it again when it exits: -->
프로덕션에서는 systemd나 Supervisor처럼 워커가 종료되면 다시 시작하는 프로세스 관리자를 통해 워커를 실행하세요:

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

<!-- On `SIGTERM`, the worker stops taking jobs and waits for its running jobs to finish. Set the process manager's stop timeout to more than twice your longest job's `Timeout`, so that a job that times out on its last try still has time to run its `Failed` method. -->
`SIGTERM`를 받으면 워커는 작업을 가져오는 것을 중단하고 실행 중인 작업이 끝날 때까지 기다립니다. 마지막 시도에서 시간 초과가 발생한 작업도 `Failed` 메서드를 실행할 시간을 확보할 수 있도록, 프로세스 관리자의 종료 대기 시간을 가장 오래 걸리는 작업의 `Timeout` 값의 두 배보다 길게 설정하세요.

<!-- If a worker is killed, or its server shuts down, another worker takes the killed worker's jobs about a minute later. The interrupted run counts as one of the job's tries. -->
워커가 강제 종료되거나 해당 서버가 종료되면, 약 1분 후 다른 워커가 강제 종료된 워커의 작업을 가져갑니다. 중단된 실행도 해당 작업의 시도 횟수에 포함됩니다.

<!-- On [Laravel Cloud](#laravel-cloud), managed queues run your workers for you, so you don't need a process manager. Laravel Cloud adds and removes workers as your queues grow and shrink, and restarts the workers on each deploy. -->
[Laravel Cloud](#laravel-cloud)에서는 관리형 큐가 워커를 대신 실행하므로 프로세스 관리자가 필요하지 않습니다. Laravel Cloud는 큐가 커지거나 작아짐에 따라 워커를 추가하거나 제거하고, 배포할 때마다 워커를 다시 시작합니다.

<a name="restarting-workers"></a>
<!-- ### Restarting workers -->
### Restarting workers

<!-- Workers keep running the code they started with, so restart them on each deploy. The `queue:restart` command tells every worker to finish its running jobs and exit, and your process manager then starts each worker again with the new code: -->
워커는 시작할 때의 코드를 계속 실행하므로 배포할 때마다 다시 시작하세요. `queue:restart` 명령은 모든 워커에 실행 중인 작업을 마치고 종료하도록 지시하며, 그러면 프로세스 관리자가 새 코드로 각 워커를 다시 시작합니다:

```shell
go run . queue:restart
```

<!-- The command reaches the workers through your [cache](cache.md), so use a store that every worker can reach, such as `database`. -->
이 명령은 [cache](cache.md)를 통해 워커에 전달되므로, `database`처럼 모든 워커가 접근할 수 있는 저장소를 사용하세요.

<a name="pausing-queues"></a>
<!-- ### Pausing queues -->
### Pausing queues

<!-- To stop workers from taking a queue's jobs without stopping the workers, such as during maintenance, pause the queue. Name the connection and the queue, or only the queue to use the default connection: -->
유지보수 중일 때처럼 워커를 중지하지 않고 워커가 큐의 작업을 가져오는 것을 막으려면 큐를 일시 중지하세요. 연결과 큐의 이름을 지정하거나, 기본 연결을 사용하려면 큐 이름만 지정하세요:

```shell
go run . queue:pause database:emails
go run . queue:pause emails
```

<!-- The workers finish the jobs they're running, then leave the paused queue's jobs waiting. To resume the queue, run `queue:continue`: -->
워커는 실행 중인 작업을 완료한 뒤, 일시 중지된 큐의 작업을 대기 상태로 둡니다. 큐를 재개하려면 `queue:continue`을 실행하세요:

```shell
go run . queue:continue database:emails
```

<!-- `queue:pause --all` pauses every queue on every connection, and `queue:continue --all` resumes every queue. Like `queue:restart`, pauses reach the workers through your cache. -->
`queue:pause --all`은 모든 연결의 모든 큐를 일시 중지하고, `queue:continue --all`은 모든 큐를 재개합니다. `queue:restart`과 마찬가지로 일시 중지는 캐시를 통해 워커에 전달됩니다.

<a name="counting-jobs"></a>
<!-- ### Counting jobs -->
### Counting jobs

<!-- To see how far behind your workers are, count a queue's jobs with `Sizes`, such as in a command that alerts you when a queue backs up: -->
워커의 작업 처리가 얼마나 밀려 있는지 확인하려면 `Sizes`으로 큐의 작업 수를 세세요. 예를 들어, 큐에 작업이 밀릴 때 알림을 보내는 명령에서 사용할 수 있습니다:

```go
sizes, ok, err := queue.From(ctx).Sizes(ctx, "database", "emails")
if err != nil {
	return err
}
if ok && sizes.Pending > 1000 {
	slog.WarnContext(ctx, "the emails queue is backing up", "pending", sizes.Pending, "running", sizes.Reserved)
}
```

<!-- `Pending` counts the jobs a worker can take now, `Delayed` counts the jobs waiting out a delay, and `Reserved` counts the jobs that workers are running. `ok` is false for a driver that can't count its jobs. -->
`Pending`은 워커가 지금 가져올 수 있는 작업 수를, `Delayed`은 지연 시간이 끝나기를 기다리는 작업 수를, `Reserved`은 워커가 실행 중인 작업 수를 셉니다. 작업 수를 셀 수 없는 드라이버의 경우 `ok`은 false입니다.

<a name="failed-jobs"></a>
<!-- ## Failed jobs -->
## Failed jobs

<!-- Things don't always go as planned. When a job fails for good, the worker keeps it in the `failed_jobs` table. The `queue:failed` command lists those jobs, the most recent first: -->
일이 항상 계획대로 진행되지는 않습니다. 작업이 최종적으로 실패하면 워커는 해당 작업을 `failed_jobs` 테이블에 보관합니다. `queue:failed` 명령은 이러한 작업을 최신순으로 나열합니다:

```shell
go run . queue:failed
```

<!-- To run a failed job again, pass its ID to `queue:retry`, or pass `all` to retry every failed job. The job goes back onto its connection and queue with all its tries: -->
실패한 작업을 다시 실행하려면 해당 ID를 `queue:retry`에 전달하고, 실패한 모든 작업을 재시도하려면 `all`을 전달하세요. 작업은 모든 시도 횟수와 함께 원래 연결과 큐로 돌아갑니다:

```shell
go run . queue:retry 01a1cd68-56b9-7d71-b378-e1ee2d238aa1
go run . queue:retry all
```

<!-- To delete a failed job, pass its ID to `queue:forget`. The `queue:flush` command deletes every failed job. With `--hours=48`, `queue:flush` deletes only the jobs that failed more than 48 hours ago: -->
실패한 작업을 삭제하려면 해당 ID를 `queue:forget`에 전달하세요. `queue:flush` 명령은 실패한 모든 작업을 삭제합니다. `--hours=48`을 사용하면 `queue:flush`은 실패한 지 48시간이 넘은 작업만 삭제합니다:

```shell
go run . queue:forget 01a1cd68-56b9-7d71-b378-e1ee2d238aa1
go run . queue:flush --hours=48
```

<!-- Sometimes you'll want to throw away jobs that haven't run yet, such as emails queued by mistake. To delete the jobs waiting on a queue, pass the connection and the `--queue` to `queue:clear`: -->
실수로 큐에 추가한 이메일처럼 아직 실행되지 않은 작업을 버리고 싶을 때가 있습니다. 큐에서 대기 중인 작업을 삭제하려면 연결과 `--queue`을 `queue:clear`에 전달하세요:

```shell
go run . queue:clear database --queue=emails
```

<a name="queue-events"></a>
<!-- ### Queue events -->
### Queue events

<!-- You may want to report failed jobs to a service of your own, or record how long jobs take. The worker dispatches a `queue.JobProcessed` [event](events.md) after each run of a job, and a `queue.JobFailed` event after a job fails for good. `JobProcessed` holds the run's `Outcome` and `Duration`, and `JobFailed` holds the error in `Err`. Both events hold the job's `ID`, `Name`, `Connection`, `Queue`, and `Attempt` in their `Job` field. For example, this listener logs each job that fails for good: -->
실패한 작업을 자체 서비스에 보고하거나 작업에 걸리는 시간을 기록하고 싶을 수 있습니다. 워커는 작업을 실행할 때마다 `queue.JobProcessed` [event](events.md)을 디스패치하고, 작업이 최종적으로 실패하면 `queue.JobFailed` 이벤트를 디스패치합니다. `JobProcessed`에는 해당 실행의 `Outcome` 및 `Duration`이 들어 있고, `JobFailed`에는 `Err`에 오류가 들어 있습니다. 두 이벤트 모두 `Job` 필드에 작업의 `ID`, `Name`, `Connection`, `Queue` 및 `Attempt`이 들어 있습니다. 예를 들어, 다음 리스너는 최종적으로 실패한 각 작업을 로그에 기록합니다:

```go
func ReportFailedJob(ctx context.Context, e queue.JobFailed) error {
	slog.ErrorContext(ctx, "A job failed for good.", "job", e.Job.Name, "id", e.Job.ID, "error", e.Err)

	return nil
}
```

<!-- Register the listener in `listeners.All` with `laravel.Listen(ReportFailedJob)`. Nothing waits for these listeners, so the worker logs their errors. Jobs on the `sync` connection run without a worker, so they dispatch neither event. -->
`laravel.Listen(ReportFailedJob)`을 사용하여 `listeners.All`에 리스너를 등록하세요. 이 리스너들의 완료를 기다리는 주체가 없으므로 워커가 리스너의 오류를 로그에 기록합니다. `sync` 연결의 작업은 워커 없이 실행되므로 두 이벤트 모두 디스패치하지 않습니다.

<!-- You may check `e.Err` with `errors.As` to tell why a job failed. These are the queue's own errors, alongside the errors that your jobs return: -->
`errors.As`을 사용하여 `e.Err`을 확인하면 작업이 실패한 이유를 알 수 있습니다. 작업이 반환하는 오류 외에도 다음과 같은 큐 자체 오류가 있습니다:

<!--
| Error | Why the job failed |
| --- | --- |
| `*queue.TimeoutError` | A run took longer than the job's `Timeout` |
| `*queue.MissingModelsError` | The row of a [model field](#models-in-jobs) was gone when the job ran |
| `*queue.PanicError` | The job panicked |
| `*rate.TooManyAttempts` | A [rate limit](rate-limiting.md#outside-a-request) didn't allow the job before its `RetryFor` ended |
-->
| 오류 | 작업이 실패한 이유 |
| --- | --- |
| `*queue.TimeoutError` | 실행 시간이 작업의 `Timeout`보다 오래 걸림 |
| `*queue.MissingModelsError` | 작업이 실행되었을 때 [model field](#models-in-jobs)의 행이 사라진 상태였음 |
| `*queue.PanicError` | 작업에서 패닉이 발생함 |
| `*rate.TooManyAttempts` | [rate limit](rate-limiting.md#outside-a-request)이(가) `RetryFor`이(가) 끝나기 전에 작업을 허용하지 않았습니다 |

<a name="writing-a-driver"></a>
<!-- ## Writing a driver -->
## Writing a driver

<!-- A package may keep jobs somewhere else, such as Beanstalkd, by adding a driver. A driver implements `queue.Driver`, which pushes and reserves jobs, and the driver's reserved jobs implement `queue.Reserved`. The worker handles retries, timeouts, and failed jobs, so a driver only stores jobs and hands them out, following the rules in the `queue.Driver` docs. -->
패키지는 드라이버를 추가하여 Beanstalkd 같은 다른 곳에 작업을 보관할 수 있습니다. 드라이버는 작업을 푸시하고 예약하는 `queue.Driver`을 구현하며, 드라이버가 예약한 작업은 `queue.Reserved`을 구현합니다. 워커가 재시도, 타임아웃, 실패한 작업을 처리하므로, 드라이버는 `queue.Driver` 문서의 규칙에 따라 작업을 저장하고 전달하기만 합니다.

<!-- Your application adds a connection with a driver of its own in `Options.QueueConnections`. A package adds one from its `Register` method with `Registrar.QueueConnection`: -->
애플리케이션은 `Options.QueueConnections`에 자체 드라이버를 사용하는 연결을 추가합니다. 패키지는 `Register` 메서드에서 `Registrar.QueueConnection`을 사용하여 연결을 추가합니다:

```go
func (p *Package) Register(app *laravel.Registrar) error {
	app.QueueConnection("beanstalkd", queue.Connection{
		Driver: beanstalkd.New(app.Env().String("BEANSTALKD_HOST", "127.0.0.1:11300")),
		Queue:  "default",
	})

	return nil
}
```

<!-- Set `QUEUE_CONNECTION=beanstalkd` to make it the default. A package's jobs go in `Registrar.Jobs`, alongside the application's `Options.Jobs`. -->
기본 연결로 사용하려면 `QUEUE_CONNECTION=beanstalkd`을 설정하세요. 패키지의 작업은 애플리케이션의 `Options.Jobs`와 함께 `Registrar.Jobs`에 등록합니다.

<!-- `queuetest.TestDriver` checks that a driver keeps the contract that the worker relies on. Run `TestDriver` against a real server in your driver's tests: -->
`queuetest.TestDriver`은 드라이버가 워커에서 의존하는 계약을 준수하는지 확인합니다. 드라이버 테스트에서 실제 서버를 대상으로 `TestDriver`를 실행하세요:

```go
func TestTheDriverKeepsTheContract(t *testing.T) {
	queuetest.TestDriver(t, beanstalkd.New("127.0.0.1:11300"))
}
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When you test code that dispatches jobs, you'll usually check that the code dispatched the right job without running the job, then test the job on its own. -->
작업을 디스패치하는 코드를 테스트할 때는 일반적으로 작업을 실행하지 않고 코드가 올바른 작업을 디스패치했는지 확인한 다음, 작업 자체를 별도로 테스트합니다.

<!-- Tests run every job on the `sync` connection, even a job, chain, or batch that names another connection, so a job that you don't fake runs as soon as it's dispatched. To [test against a real queue](#testing-the-worker), give the test a queue connection with `laraveltest.Queue`, and every job goes there instead. -->
테스트는 다른 연결을 지정한 작업, 체인, 배치를 포함하여 모든 작업을 `sync` 연결에서 실행하므로, 페이크 처리하지 않은 작업은 디스패치되는 즉시 실행됩니다. [test against a real queue](#testing-the-worker)하려면 `laraveltest.Queue`를 사용하여 테스트에 큐 연결을 제공하세요. 그러면 모든 작업이 해당 연결로 전달됩니다.

<a name="faking-the-queue"></a>
<!-- ### Faking the queue -->
### Faking the queue

<!-- `queuetest.New` installs a fake queue in your test's application that records dispatched jobs without pushing or running them. Build the client, pass the client to `queuetest.New`, then make assertions on the fake. For example, this test uploads a podcast and checks that the upload queued one `ProcessPodcast` job for the new podcast: -->
`queuetest.New`은 테스트 애플리케이션에 페이크 큐를 설치하여 디스패치된 작업을 푸시하거나 실행하지 않고 기록합니다. 클라이언트를 생성하고 `queuetest.New`에 전달한 다음, 페이크에 대해 검증하세요. 예를 들어, 이 테스트는 팟캐스트를 업로드하고 업로드로 인해 새 팟캐스트에 대한 `ProcessPodcast` 작업 하나가 큐에 추가되었는지 확인합니다:

```go
package feature_test

import (
	"net/url"
	"testing"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/queuetest"

	"app/jobs"
	"app/models"
	"app/tests"
)

func TestUploadingAPodcastQueuesItForProcessing(t *testing.T) {
	client := tests.New(t)
	queued := queuetest.New(client)

	client.Post("/podcasts", url.Values{"title": {"Episode 1"}}).AssertRedirect("/podcasts")

	podcast, err := model.Query[models.Podcast]().Where("title", "=", "Episode 1").First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	queued.AssertPushedTimes[jobs.ProcessPodcast](1)
	queued.AssertPushed(func(job queuetest.Job[jobs.ProcessPodcast]) bool {
		return job.Job.PodcastID == podcast.ID
	})
}
```

<!-- The match function receives a `queuetest.Job`, which holds the job in `Job` along with its `ID`, `Connection`, `Queue`, and `Delay`. The job's fields read as a worker would read them after the queue stores them. The fake also has `AssertNotPushed` and `AssertNothingPushed()`, and `Pushed[T]()` returns the recorded jobs of a type. -->
일치 여부를 확인하는 함수는 `queuetest.Job`을 받으며, 여기에는 `Job`에 담긴 작업과 해당 작업의 `ID`, `Connection`, `Queue`, `Delay`가 포함됩니다. 작업의 필드는 큐에 저장된 후 워커가 읽는 것과 같은 형태로 읽힙니다. 페이크에는 `AssertNotPushed`과 `AssertNothingPushed()`도 있으며, `Pushed[T]()`은 특정 타입의 기록된 작업을 반환합니다.

<!-- Sometimes a test should run most jobs and fake only a few, such as a job that calls a payment provider. To fake only some jobs, pass `queuetest.Only(jobs.ProcessPodcast{})`, or fake every job except some with `queuetest.Except(jobs.SendInvoice{})`. The jobs that the fake doesn't record dispatch as usual. -->
때로는 테스트에서 대부분의 작업을 실행하고 결제 프로바이더를 호출하는 작업처럼 일부 작업만 가짜로 대체해야 합니다. 일부 작업만 가짜로 대체하려면 `queuetest.Only(jobs.ProcessPodcast{})`을 전달하고, 일부를 제외한 모든 작업을 가짜로 대체하려면 `queuetest.Except(jobs.SendInvoice{})`을 사용하세요. 가짜 큐가 기록하지 않는 작업은 평소처럼 디스패치됩니다.

<a name="testing-a-job"></a>
<!-- ### Testing a job -->
### Testing a job

<!-- To test a job's `Handle`, run one attempt on the application under test with `client.Attempt`, and assert how the attempt ended. For example, this test checks that the [`ProcessPodcast` job](#releasing-deleting-and-failing) waits for a podcast that's still uploading: -->
작업의 `Handle`을 테스트하려면 `client.Attempt`으로 테스트 대상 애플리케이션에서 한 번 실행을 시도하고, 그 시도가 어떻게 끝났는지 검증하세요. 예를 들어, 이 테스트는 [`ProcessPodcast` job](#releasing-deleting-and-failing)이 아직 업로드 중인 팟캐스트를 기다리는지 확인합니다:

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

<!-- The job runs through its [middleware](#job-middleware), as a worker would run it, and reaches the test application's [services](#services-in-jobs). To test a job that charges an invoice without charging anyone, replace the billing client with one that talks to a fake provider, as [Replacing dependencies](testing.md#replacing-dependencies) shows: -->
작업은 워커가 실행할 때처럼 자신의 [middleware](#job-middleware)을 거쳐 실행되며, 테스트 애플리케이션의 [services](#services-in-jobs)에 접근합니다. 누구에게도 실제로 청구하지 않고 청구서 결제 작업을 테스트하려면, [Replacing dependencies](testing.md#replacing-dependencies)에 나온 것처럼 결제 클라이언트를 가짜 프로바이더와 통신하는 클라이언트로 교체하세요:

```go
client := tests.New(t)
services.From(client.Context()).Billing = fakeBilling

client.Attempt(jobs.ChargeInvoice{InvoiceID: 42}).AssertSucceeded()
```

<!-- To test how a job behaves on a later try, such as a job that gives up on its third run, pass `queuetest.Number(3)` to set the run's number. The result that `client.Attempt` returns has `AssertSucceeded`, `AssertReleased`, `AssertReleasedAfter`, `AssertDeleted`, and `AssertFailed`, and `AssertFailedWith(target)` checks the error with `errors.Is`. A job that a [rate limit](#job-middleware) refuses releases until the limit allows it, as on a worker, unless its `RetryFor` ends first. An attempt doesn't retry the job or run its `Failed` method. -->
세 번째 실행에서 포기하는 작업처럼 이후 시도에서 작업이 어떻게 동작하는지 테스트하려면 `queuetest.Number(3)`을 전달하여 실행 차수를 설정하세요. `client.Attempt`이 반환하는 결과에는 `AssertSucceeded`, `AssertReleased`, `AssertReleasedAfter`, `AssertDeleted`, `AssertFailed`이 있으며, `AssertFailedWith(target)`은 `errors.Is`으로 오류를 확인합니다. [rate limit](#job-middleware)이 거부한 작업은 자신의 `RetryFor`이 먼저 끝나지 않는 한, 워커에서와 마찬가지로 제한이 허용할 때까지 큐로 반환됩니다. 한 번의 실행 시도는 작업을 재시도하거나 작업의 `Failed` 메서드를 실행하지 않습니다.

<a name="testing-chains-and-batches"></a>
<!-- ### Testing chains and batches -->
### Testing chains and batches

<!-- The fake records the first job of a chain, together with the rest of the chain. To check a chain's jobs, pass `AssertChained` the first job's type and a value of each chained job's type, in order: -->
가짜 큐는 체인의 첫 번째 작업을 체인의 나머지 작업과 함께 기록합니다. 체인의 작업을 확인하려면 `AssertChained`에 첫 번째 작업의 타입과 체인으로 연결된 각 작업 타입의 값을 순서대로 전달하세요:

```go
queued.AssertChained[jobs.ProcessPodcast](jobs.OptimizePodcast{}, jobs.ReleasePodcast{})
```

<!-- To check the chained jobs' data, read the recorded job's `Chain`, which holds the chained jobs themselves. The fake also records each batch without storing the batch or running its jobs. To check a batch, pass `AssertBatched` a function that matches it: -->
체인으로 연결된 작업의 데이터를 확인하려면, 연결된 작업 자체를 담고 있는 기록된 작업의 `Chain`을 읽으세요. 가짜 큐는 각 배치를 저장하거나 배치의 작업을 실행하지 않고도 기록합니다. 배치를 확인하려면 `AssertBatched`에 해당 배치와 일치하는지 판단하는 함수를 전달하세요:

```go
queued.AssertBatched(func(batch queue.Batched) bool {
	return batch.Name == "Import CSV" && len(batch.Jobs) == 3
})
```

<!-- The `queue.Batched` value also holds the batch's `Then`, `Catch`, and `Finally` callbacks, and whether the batch allows failures. `queued.AssertBatchCount(n)` checks how many batches were dispatched, and `queued.AssertNothingBatched()` checks that no batch was. `AssertPushedWithoutChain[T]()` checks that a job of type `T` was dispatched on its own, without a chain after it. To test a callback, call its method with `client.Context()` and a `*queue.Batch` that you build. -->
`queue.Batched` 값에는 배치의 `Then`, `Catch`, `Finally` 콜백과 배치의 실패 허용 여부도 담겨 있습니다. `queued.AssertBatchCount(n)`는 디스패치된 배치 수를 확인하고, `queued.AssertNothingBatched()`는 디스패치된 배치가 없는지 확인합니다. `AssertPushedWithoutChain[T]()`은 `T` 타입의 작업이 뒤따르는 체인 없이 단독으로 디스패치되었는지 확인합니다. 콜백을 테스트하려면 `client.Context()`과 직접 만든 `*queue.Batch`을 전달하여 콜백의 메서드를 호출하세요.

<!-- To test a job that adds jobs to its chain or batch, run the job with `client.Attempt`. Pass `queuetest.InBatch()` for a job that adds jobs to its batch. The result's `Chained` and `AddedToBatch` list the jobs that the job added, without running them, and `AssertBatchCancelled` checks that the job cancelled its batch. -->
자신의 체인이나 배치에 작업을 추가하는 작업을 테스트하려면 `client.Attempt`으로 작업을 실행하세요. 자신의 배치에 작업을 추가하는 작업에는 `queuetest.InBatch()`을 전달하세요. 결과의 `Chained`와 `AddedToBatch`은 작업이 추가한 작업들을 실행하지 않고 나열하며, `AssertBatchCancelled`는 작업이 자신의 배치를 취소했는지 확인합니다.

<a name="testing-the-worker"></a>
<!-- ### Testing the worker -->
### Testing the worker

<!-- To test jobs end to end, run your migrations in the test database, and send jobs to the `database` connection with `laraveltest.Queue`. Jobs then wait in the `jobs` table, in place of running when they're dispatched, until the test runs the worker: -->
작업을 처음부터 끝까지 테스트하려면 테스트 데이터베이스에서 마이그레이션을 실행하고, `laraveltest.Queue`을 사용하여 `database` 연결로 작업을 보내세요. 그러면 작업은 디스패치될 때 실행되는 대신, 테스트에서 워커를 실행할 때까지 `jobs` 테이블에서 대기합니다:

```go
func TestImportedPodcastsAreProcessed(t *testing.T) {
	client := tests.New(t, laraveltest.Queue("database"))

	if _, err := queue.Dispatch(client.Context(), jobs.ProcessPodcast{PodcastID: 42}); err != nil {
		t.Fatal(err)
	}

	client.Command("queue:work --stop-when-empty").AssertSuccessful()
	client.AssertDatabaseCount("jobs", 0)
}
```
