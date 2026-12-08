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
Webアプリケーションを構築していると、アップロードされたポッドキャストのトランスコードやメールの一括送信など、ユーザーを待たせたまま実行するには時間がかかりすぎる処理が必要になることがあります。キューを使うと、その処理をジョブとしてワーカーに渡せるため、アプリケーションはすぐに応答し、ワーカーが少し後に別のプロセスで処理を実行します。

<!-- A job is a struct whose fields are the job's data, with an async `handle` method that does the work. Your handler dispatches the job, and a worker that you start with `cargo run -- queue:work` runs it. Laravel can keep queued jobs in your database, Redis, Amazon SQS, or Laravel Cloud's managed queues, and the code that dispatches and handles jobs is the same for each. -->
ジョブは、ジョブのデータをフィールドに持ち、処理を実行する非同期の`handle`メソッドを備えた構造体です。ハンドラーがジョブをディスパッチし、`cargo run -- queue:work`で起動したワーカーがそれを実行します。Laravelは、キューに入れたジョブをデータベース、Redis、Amazon SQS、またはLaravel Cloudのマネージドキューに保持でき、いずれの場合もジョブをディスパッチして処理するコードは同じです。

<!-- For work that doesn't need to survive a restart, [`task::background`](tasks.md#managed-background-work) runs it in the current process, without a queue. To run an event's listener on the queue, see [queued listeners](events.md#queued-listeners). -->
再起動後まで保持する必要のない処理は、[`task::background`](tasks.md#managed-background-work)を使うと、キューを使わずに現在のプロセスで実行できます。イベントのリスナーをキューで実行するには、[queued listeners](events.md#queued-listeners)を参照してください。

<a name="connections-and-queues"></a>
<!-- ### Connections and queues -->
### Connections and queues

<!-- Before you dispatch a job, you need to know the difference between connections and queues. A connection is a backend that keeps jobs, such as your database or a Redis server. A queue is a named list of jobs on a connection, and a connection may have any number of them. -->
ジョブをディスパッチする前に、接続とキューの違いを理解しておく必要があります。接続とは、データベースやRedisサーバーなど、ジョブを保持するバックエンドです。キューは接続上にある名前付きのジョブのリストで、1つの接続に任意の数のキューを持たせることができます。

<!-- Every connection has a default queue, named `default`, and a job joins it unless you send the job to another queue. Separate queues let you prioritize work. For example, you may send urgent jobs to a `high` queue and have the worker run them first: -->
すべての接続には`default`という名前のデフォルトキューがあり、ジョブを別のキューに送らない限り、ジョブはこのキューに入ります。キューを分けると、処理に優先順位を付けられます。たとえば、緊急のジョブを`high`キューに送り、ワーカーに先に実行させることができます。

```shell
cargo run -- queue:work --queue=high,default
```

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The skeleton defines its queue connections in `src/config/queue.rs`. `QUEUE_CONNECTION` chooses the default connection, which is `database` unless you set it, so jobs go into a `jobs` table on your default database connection. These variables change the defaults: -->
スケルトンでは、キュー接続を`src/config/queue.rs`で定義しています。`QUEUE_CONNECTION`でデフォルトの接続を選択します。設定しなければ`database`になるため、ジョブはデフォルトのデータベース接続の`jobs`テーブルに格納されます。次の変数でデフォルト値を変更できます。

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `QUEUE_CONNECTION` | The default connection | `database` |
| `DB_QUEUE_CONNECTION`, `DB_QUEUE_TABLE`, `DB_QUEUE` | The `database` connection's database connection, table, and default queue | The default database connection, `jobs`, and `default` |
| `REDIS_QUEUE_CONNECTION`, `REDIS_QUEUE` | The `redis` connection's Redis connection and default queue | `default` and `default` |
| `DB_QUEUE_FAILED_CONNECTION`, `DB_QUEUE_FAILED_TABLE` | Where [failed jobs](#failed-jobs) are kept | The default database connection and `failed_jobs` |
-->
| 変数 | 設定内容 | デフォルト |
| --- | --- | --- |
| `QUEUE_CONNECTION` | デフォルトの接続 | `database` |
| `DB_QUEUE_CONNECTION`, `DB_QUEUE_TABLE`, `DB_QUEUE` | `database` 接続のデータベース接続、テーブル、デフォルトキュー | デフォルトのデータベース接続、`jobs`、`default` |
| `REDIS_QUEUE_CONNECTION`, `REDIS_QUEUE` | `redis` 接続の Redis 接続とデフォルトキュー | `default` と `default` |
| `DB_QUEUE_FAILED_CONNECTION`, `DB_QUEUE_FAILED_TABLE` | [failed jobs](#failed-jobs)の保存先 | デフォルトのデータベース接続と`failed_jobs` |

<!-- The [Amazon SQS](#amazon-sqs) and [Laravel Cloud](#laravel-cloud) connections have variables of their own. -->
[Amazon SQS](#amazon-sqs) 接続と [Laravel Cloud](#laravel-cloud) 接続には、それぞれ独自の変数があります。

<!-- You may add connections of your own in the same file, and several connections may use the same driver with different settings. This `reports` connection keeps its jobs in a `report_jobs` table on the `reporting` database connection: -->
同じファイルに独自の接続を追加できます。また、複数の接続で同じドライバーを異なる設定で使用できます。この `reports` 接続は、`reporting` データベース接続の `report_jobs` テーブルにジョブを保存します。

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
各接続は、次のいずれかのドライバーを使用します。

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
| ドライバー | ジョブを保持 |
| --- | --- |
| `database` | いずれかの[database connections](database.md)上の[table](#the-jobs-table)内 |
| `redis` | [Redis](#redis)内。`redis`フィーチャーが必要 |
| `sqs` | [Amazon SQS](#amazon-sqs) キュー内。`sqs` フィーチャーが必要 |
| `cloud` | [Laravel Cloud's managed queues](#laravel-cloud) 内。`sqs` フィーチャーが必要 |
| `sync` | どこにも保持しません。各ジョブはディスパッチするとすぐに同じプロセス内で実行され、そのエラーはディスパッチから返されます |
| `discard` | どこにも保持しません。このドライバーは各ジョブを破棄します |

<!-- The `sync` connection is handy in local development when you don't want to run a worker, and tests use it by default. To turn queued work off, set `QUEUE_CONNECTION=discard`. -->
`sync` 接続は、ワーカーを実行したくないローカル開発時に便利で、テストではデフォルトで使用されます。キューに入れた処理を無効にするには、`QUEUE_CONNECTION=discard` を設定します。

<a name="the-jobs-table"></a>
<a name="the-failed-jobs-table"></a>
<!-- ### The jobs table -->
### The jobs table

<!-- The `database` driver keeps jobs in a `jobs` table, and moves the jobs that [fail for good](#failed-jobs) to a `failed_jobs` table, so you can retry them later. The skeleton's `create_jobs_table` migration creates both tables, so run your migrations before you dispatch jobs: -->
`database` ドライバーはジョブを `jobs` テーブルに保存し、[fail for good](#failed-jobs) ジョブを `failed_jobs` テーブルに移動して、後で再試行できるようにします。スケルトンの `create_jobs_table` マイグレーションで両方のテーブルが作成されるため、ジョブをディスパッチする前にマイグレーションを実行してください:

```shell
cargo run -- migrate
```

<!-- If you change `DB_QUEUE_TABLE` or `DB_QUEUE_FAILED_TABLE`, change the table names in that migration too. Failed jobs go to the `failed_jobs` table whichever driver keeps your queued jobs, except on Laravel Cloud. If you'd rather not keep failed jobs at all, set `queue.failed` in `src/config/queue.rs`: -->
`DB_QUEUE_TABLE` または `DB_QUEUE_FAILED_TABLE` を変更する場合は、そのマイグレーション内のテーブル名も変更してください。Laravel Cloud を除き、キューに入れたジョブをどのドライバーで保存していても、失敗したジョブは `failed_jobs` テーブルに保存されます。失敗したジョブを一切保存したくない場合は、`src/config/queue.rs` で `queue.failed` を設定します:

```rust
// src/config/queue.rs
use laravel::config::queue::FailedJobs;

queue.failed = FailedJobs::Discard;
```

<a name="redis"></a>
<!-- ### Redis -->
### Redis

<!-- To keep jobs in Redis, enable Laravel's `redis` feature in your `Cargo.toml`, configure a [Redis connection](redis.md), and set `QUEUE_CONNECTION=redis`: -->
ジョブを Redis に保存するには、`Cargo.toml` で Laravel の `redis` 機能を有効にし、[Redis connection](redis.md) を構成して、`QUEUE_CONNECTION=redis` を設定します:

```toml
laravel-rust = { path = "../rust-framework", features = ["database-postgres", "redis"] }
```

<!-- Keep your jobs in a different Redis database from your [cache](cache.md), because clearing the cache deletes every key in the cache's database. By default, the `default` Redis connection uses database 0 and the `cache` connection uses database 1. If `REDIS_URL` names a database, both connections use it, so give the queue a Redis connection of its own. Laravel doesn't prefix the queue's keys, so applications that share a Redis server need different databases too. -->
キャッシュをクリアするとキャッシュのデータベース内のすべてのキーが削除されるため、ジョブは [cache](cache.md) とは別の Redis データベースに保存してください。デフォルトでは、`default` Redis 接続はデータベース 0 を使用し、`cache` 接続はデータベース 1 を使用します。`REDIS_URL` でデータベースが指定されている場合は、両方の接続でそのデータベースが使用されるため、キューには専用の Redis 接続を用意してください。Laravel はキューのキーにプレフィックスを付けないため、Redis サーバーを共有するアプリケーションにも、それぞれ異なるデータベースが必要です。

<a name="blocking"></a>
<!-- #### Blocking -->
#### Blocking

<!-- By default, a worker that finds no job waits for `--sleep` seconds before it checks again. With `block_for`, the worker instead waits on Redis for up to that long, and takes a job the moment it's pushed: -->
デフォルトでは、ワーカーはジョブが見つからないと `--sleep` 秒待ってから再度確認します。`block_for` を使用すると、代わりにワーカーは Redis 上で最大その時間まで待機し、ジョブがプッシュされた瞬間に取得します:

```rust
// src/config/queue.rs
use laravel::config::queue::RedisQueue;

queue.add_connection("redis", RedisQueue::from_env(env).block_for(5.seconds()));
```

<!-- `block_for` doesn't work with a Redis Cluster. -->
`block_for` は Redis Cluster では機能しません。

<a name="amazon-sqs"></a>
<!-- ### Amazon SQS -->
### Amazon SQS

<!-- To keep jobs in [Amazon SQS](https://aws.amazon.com/sqs/) queues, enable Laravel's `sqs` feature in your `Cargo.toml`, and set `QUEUE_CONNECTION=sqs`: -->
ジョブを [Amazon SQS](https://aws.amazon.com/sqs/) キューに保存するには、`Cargo.toml` で Laravel の `sqs` 機能を有効にし、`QUEUE_CONNECTION=sqs` を設定します:

```toml
laravel-rust = { path = "../rust-framework", features = ["database-postgres", "sqs"] }
```

<!-- The `sqs` connection reads these variables: -->
`sqs` 接続は、次の変数を読み取ります:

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
| 変数 | 意味 | デフォルト |
| --- | --- | --- |
| `AWS_DEFAULT_REGION` | AWS リージョン | AWS SDK が検出するリージョン（`AWS_REGION` など） |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | アクセスキー | コンテナのロールなど、AWS SDK が見つけた認証情報 |
| `SQS_PREFIX` | 各キューのURLの先頭部分（例：`https://sqs.us-east-1.amazonaws.com/123456789012`） | 名前で各キューのURLを検索 |
| `SQS_SUFFIX` | すべてのキュー名に付加される文字列（`-production` など） | なし |
| `SQS_QUEUE` | 接続のデフォルトキュー | `default` |
| `AWS_ENDPOINT_URL_SQS` | ローカルエミュレーターなどの別の SQS エンドポイント | そのリージョンの AWS エンドポイント |
| `SQS_OVERFLOW_ENABLED`, `SQS_OVERFLOW_STORE` | SQS には大きすぎるペイロードをキャッシュストアに格納するかどうか、および使用するストア | オフ、およびデフォルトのストア |

<!-- Each queue name is an SQS queue. With the prefix and suffix above, the queue `emails` is `https://sqs.us-east-1.amazonaws.com/123456789012/emails-production`. Laravel doesn't create SQS queues, so create them in AWS first. To have an idle worker wait for jobs on a long poll, set each queue's receive message wait time in AWS, up to 20 seconds. -->
各キュー名は SQS キューを表します。上記のプレフィックスとサフィックスを使用すると、キュー `emails` は `https://sqs.us-east-1.amazonaws.com/123456789012/emails-production` になります。Laravel は SQS キューを作成しないため、まず AWS で作成してください。アイドル状態のワーカーがロングポーリングでジョブを待機するようにするには、AWS で各キューのメッセージ受信待機時間を最大 20 秒に設定してください。

<!-- You may dispatch jobs with a delay longer than SQS's 15-minute limit, and they run once they're due. Failed jobs from SQS go to the [`failed_jobs` table](#the-jobs-table), so the `sqs` driver needs a database feature too, unless you discard failed jobs. -->
SQS の 15 分の制限を超える遅延を指定してジョブをディスパッチすることもでき、そのジョブは実行予定時刻になると実行されます。SQS で失敗したジョブは [`failed_jobs` table](#the-jobs-table) に保存されるため、失敗したジョブを破棄する場合を除き、`sqs` ドライバーにもデータベースの feature が必要です。

<a name="fifo-queues"></a>
<!-- #### FIFO queues -->
#### FIFO queues

<!-- A queue whose name ends in `.fifo` is an SQS FIFO queue, which runs each message group's jobs one at a time, in the order you dispatched them. A suffix goes before `.fifo`, so `orders.fifo` becomes `orders-production.fifo`. Choose a job's group with `on_group`. Jobs dispatched without a group share one group. This handler ships an order, and keeps each customer's orders in order: -->
名前が `.fifo` で終わるキューは SQS FIFO キューで、各メッセージグループのジョブをディスパッチされた順に 1 つずつ実行します。サフィックスは `.fifo` の前に付くため、`orders.fifo` は `orders-production.fifo` になります。ジョブのグループは `on_group` で選択してください。グループを指定せずにディスパッチされたジョブは、同じグループを共有します。このハンドラーは注文を発送し、顧客ごとの注文の順序を維持します。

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
FIFO キューは、重複排除 ID が過去 5 分間の別のジョブの ID と一致するジョブを破棄します。`deduplication_id` で ID を指定しない限り、各ジョブには一意の ID が割り当てられるため、同じジョブを 2 回ディスパッチすると、デフォルトでは 2 回実行されます。

```rust
ShipOrder { order_id }
    .dispatch()
    .on_queue("orders.fifo")
    .deduplication_id(format!("ship-order-{order_id}"))
    .await?;
```

<!-- A FIFO queue can't delay a job, so dispatch delayed jobs to a standard queue. -->
FIFO キューではジョブを遅延させることができないため、遅延ジョブは標準キューにディスパッチしてください。

<a name="large-payloads"></a>
<!-- #### Large payloads -->
#### Large payloads

<!-- An SQS message holds at most 1 MiB, and dispatching a larger job fails. To dispatch larger jobs, set `SQS_OVERFLOW_ENABLED=true`. A payload too large for SQS then goes into a [cache](cache.md) store, and the message carries its key. `SQS_OVERFLOW_STORE` names the store, or leave it out to use the default store. Use a store that every process shares, such as `database` or `redis`. -->
SQS メッセージに格納できるサイズは最大 1 MiB で、それより大きいジョブのディスパッチは失敗します。より大きいジョブをディスパッチするには、`SQS_OVERFLOW_ENABLED=true` を設定してください。すると、SQS には大きすぎるペイロードは [cache](cache.md) ストアに保存され、メッセージにはそのキーが格納されます。`SQS_OVERFLOW_STORE` でストア名を指定するか、省略してデフォルトのストアを使用してください。`database` や `redis` など、すべてのプロセスが共有するストアを使用してください。

<a name="laravel-cloud"></a>
<!-- ### Laravel Cloud -->
### Laravel Cloud

<!-- On [Laravel Cloud](https://cloud.laravel.com), an application with managed queues gets a `cloud` connection with no configuration. Enable the `sqs` feature, and set `QUEUE_CONNECTION=cloud` to use it for every job. -->
[Laravel Cloud](https://cloud.laravel.com) では、マネージドキューを使用するアプリケーションに、設定不要で `cloud` 接続が提供されます。`sqs` feature を有効にし、`QUEUE_CONNECTION=cloud` を設定すると、すべてのジョブでこの接続を使用できます。

<!-- Managed queues are SQS queues, so they work as the [`sqs` driver](#amazon-sqs) describes, including [FIFO queues](#fifo-queues) and [large payloads](#large-payloads). Laravel Cloud's queue settings may turn on overflow, and so may `CLOUD_QUEUE_OVERFLOW_ENABLED` and `CLOUD_QUEUE_OVERFLOW_STORE`. The Laravel Cloud dashboard shows each job's progress, and keeps the jobs that fail for good instead of your `failed_jobs` table, so you retry and delete those jobs from the dashboard. -->
マネージドキューは SQS キューなので、[FIFO queues](#fifo-queues) や [large payloads](#large-payloads) を含め、[`sqs` driver](#amazon-sqs) の説明どおりに動作します。Laravel Cloud のキュー設定でオーバーフローが有効になる場合があり、`CLOUD_QUEUE_OVERFLOW_ENABLED` と `CLOUD_QUEUE_OVERFLOW_STORE` でも有効になる場合があります。Laravel Cloud ダッシュボードには各ジョブの進行状況が表示され、最終的に失敗したジョブは `failed_jobs` テーブルの代わりにダッシュボードで保持されるため、それらのジョブの再試行と削除はダッシュボードから行います。

<a name="creating-jobs"></a>
<!-- ## Creating jobs -->
## Creating jobs

<!-- A job is a struct that derives `Queueable`, with `#[job]` on the `impl` that holds its `handle` method. Put jobs in any module, such as `src/jobs/`. There's nothing to register. -->
ジョブは、`Queueable`をderiveし、`handle`メソッドを持つ`impl`に`#[job]`を付けた構造体です。ジョブは`src/jobs/`など、任意のモジュールに配置できます。登録するものはありません。

<!-- The examples on this page come from a podcast publishing app, which needs to process each uploaded podcast before it's published. This job does that work for the `Podcast` model: -->
このページの例は、アップロードされた各ポッドキャストを公開前に処理する必要がある、ポッドキャスト配信アプリのものです。このジョブは、`Podcast`モデルに対してその処理を行います。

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
キューはワーカーがジョブを実行するまでジョブのフィールドを保存するため、ジョブが保持するのは通常のデータと[models](#models-in-jobs)であり、データベース接続や開いているファイルではありません。ここでは、ジョブはポッドキャストのIDを保持し、実行時にポッドキャストを読み込みます。

<!-- `handle` consumes the job and returns `()` or `laravel::Result<()>`. Besides `self`, it may take [services](container.md) as `Inject<T>`, [config sections](configuration.md#your-own-config-sections) as `Section<T>`, and the job's [`&Attempt`](#inside-a-job), in any order. -->
`handle`はジョブを消費し、`()`または`laravel::Result<()>`を返します。`self`に加えて、[services](container.md)を`Inject<T>`として、[config sections](configuration.md#your-own-config-sections)を`Section<T>`として、そしてジョブの[`&Attempt`](#inside-a-job)を、任意の順序で受け取ることができます。

<!-- Each job runs in a fresh [application context](context.md), so `config`, `resolve`, URLs, and `once` all work, but there's no request or session. The context starts with the [context values](context.md#adding-values) of the code that dispatched the job, so a value such as the current tenant carries over to the job. -->
各ジョブは新しい[application context](context.md)内で実行されるため、`config`、`resolve`、URL、`once`はすべて機能しますが、リクエストやセッションはありません。コンテキストはジョブをディスパッチしたコードの[context values](context.md#adding-values)で開始されるため、現在のテナントなどの値がジョブに引き継がれます。

<a name="models-in-jobs"></a>
<!-- ### Models in jobs -->
### Models in jobs

<!-- A job's fields may hold models. The queue stores only each model's key. Before `handle` runs, the worker reads the row again, so the job sees the row as it is then, not as it was when you dispatched the job: -->
ジョブのフィールドにはモデルを保持できます。キューは各モデルのキーだけを保存します。`handle`が実行される前に、ワーカーは行を再度読み込むため、ジョブが参照するのはディスパッチ時の行の状態ではなく、その時点の状態です。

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
`SendWelcomeEmail { user }.dispatch().await?`のように、モデルを含めてジョブをディスパッチします。`Option<User>`または`Vec<User>`のフィールドも同じように機能します。ワーカーはリレーションシップを含めずにモデルを読み込むため、`self.user.load(User::posts).await?`のように、`handle`が必要とするリレーションシップを読み込んでください。

<!-- If a model's row is gone by the time the job runs, the job fails for good with a `MissingModels` error, because a retry can't bring the row back. A `Vec<User>` field instead leaves out the users whose rows are gone, and the job runs with the rest. When a missing row means the work no longer matters, add `delete_when_missing_models` to delete the job instead: -->
ジョブが実行されるまでにモデルの行がなくなっていた場合、再試行しても行を復元できないため、ジョブは`MissingModels`エラーで恒久的に失敗します。一方、`Vec<User>`フィールドでは、行がなくなったユーザーが除外され、残りのユーザーでジョブが実行されます。行がなくなると処理自体が不要になる場合は、`delete_when_missing_models`を追加して、代わりにジョブを削除します。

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
キューは各ジョブを名前付きで保存し、実行時にその名前でジョブの型を検索します。名前のデフォルトは `app::jobs::ProcessPodcast` のような型のパスなので、型を移動したり名前を変更したりすると、すでにキューにあるジョブには実行する型がなくなります。ジョブの名前を一定に保つには、名前を指定します。

```rust
#[job(name = "podcasts.process")]
impl ProcessPodcast {
    // ...
}
```

<!-- Jobs already on the queue keep the fields you dispatched them with. When you add a field, give it a default with `#[serde(default)]`, so those jobs still run. To rename a field, keep its old name as an `alias`: -->
すでにキューにあるジョブは、ディスパッチ時のフィールドを保持しています。フィールドを追加する場合は、それらのジョブが引き続き実行できるように、`#[serde(default)]` でデフォルト値を設定します。フィールドの名前を変更するには、古い名前を `alias` として残します。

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
モデルのフィールドは、`Option` または `Vec` としてのみ `#[serde(default)]` を受け取ります。

<a name="debounced-jobs"></a>
<!-- ### Debounced jobs -->
### Debounced jobs

<!-- Sometimes only the latest of many quick dispatches needs to run. For example, a post that's edited three times in a few seconds needs its search index updated once, not three times. Give the job a `debounce_for` option, and a `debounce_id` method that says which dispatches replace each other: -->
短時間に何度もディスパッチされたジョブのうち、最後のものだけを実行すればよい場合があります。たとえば、数秒間に3回編集された投稿では、検索インデックスの更新は3回ではなく1回で済みます。ジョブに `debounce_for` オプションと、どのディスパッチが互いに置き換わるかを示す `debounce_id` メソッドを指定します。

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
各ディスパッチは、実行可能になるまで 30 秒待機します。ディスパッチの順番が来たときに、同じ投稿に対する後続のディスパッチが待機している場合、キューはそのディスパッチを実行せずに削除します。`debounce_id` は、`Display` を実装する任意の型を返せます。このメソッドがない場合、そのジョブの各ディスパッチは、それ以前のディスパッチをすべて置き換えます。

<!-- A post that's edited all day would never have its index updated, because each edit replaces the waiting dispatch. To cap the wait, add `max_wait`. Once the oldest waiting dispatch is 2 minutes old, the next dispatch runs without waiting: -->
一日中編集される投稿では、編集のたびに待機中のディスパッチが置き換えられるため、インデックスがいつまでも更新されません。待機時間に上限を設けるには、`max_wait` を追加します。待機中の最も古いディスパッチから 2 分が経過すると、次のディスパッチは待機せずに実行されます。

```rust
#[job(debounce_for = 30.seconds(), max_wait = 2.minutes())]
```

<!-- The queue records each debounce ID's latest dispatch in your default [cache](cache.md) store, so use a store that every process shares, such as `database` or `redis`. The `sync` connection runs every dispatch straight away, so it doesn't debounce. -->
キューは、各デバウンスIDの最新のディスパッチをデフォルトの [cache](cache.md) ストアに記録するため、`database` や `redis` など、すべてのプロセスで共有するストアを使用してください。`sync` 接続はすべてのディスパッチを即座に実行するため、デバウンスしません。

<a name="dispatching-jobs"></a>
<!-- ## Dispatching jobs -->
## Dispatching jobs

<!-- Once you've written a job, dispatch it from the code that has the work to hand off. `#[job]` gives the job a `dispatch` method, which pushes the job to the default connection when you await it. This handler creates a podcast, then queues it for processing: -->
ジョブを記述したら、処理を引き渡すコードからディスパッチします。`#[job]` はジョブに `dispatch` メソッドを提供し、このメソッドを await すると、ジョブがデフォルトの接続にプッシュされます。このハンドラーはポッドキャストを作成し、処理のためにキューに入れます。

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
await すると、ジョブの `JobId` が返されます。これは、`attempt.id()` と [failed jobs](#failed-jobs) コマンドに表示されるものと同じ ID です。ハンドラー、コマンド、スケジュールされたタスク、リスナー、その他のジョブからジョブをディスパッチできます。

<a name="connections-queues-and-delays"></a>
<!-- ### Connections, queues, and delays -->
### Connections, queues, and delays

<!-- Before you await the dispatch in `store`, you may choose the job's connection and queue, and delay it: -->
`store` でディスパッチを await する前に、ジョブの接続とキューを選択し、実行を遅延させることができます。

```rust
ProcessPodcast { podcast_id: podcast.id }
    .dispatch()
    .on_connection("redis")
    .on_queue("podcasts")
    .delay(10.minutes())
    .await?;
```

<!-- `delay` also takes a `Timestamp` or `Zoned` to wait until. The `sync` connection runs jobs straight away, whatever their delay. -->
`delay` には、待機する期限として `Timestamp` または `Zoned` も指定できます。`sync` 接続は、遅延の設定にかかわらずジョブを即座に実行します。

<!-- To send every dispatch of a job to one queue, give the job a [`queue` option](#job-options) instead: `#[job(queue = "podcasts")]`. A dispatch's `on_queue` overrides it. -->
ジョブのすべてのディスパッチを同じキューに送るには、代わりにジョブに [`queue` option](#job-options) を指定します：`#[job(queue = "podcasts")]`。ディスパッチの `on_queue` は、この設定を上書きします。

<a name="database-transactions"></a>
<!-- ### Database transactions -->
### Database transactions

<!-- A job dispatched inside a [database transaction](database.md#transactions) waits for the transaction to commit, and a rollback discards it. That way, a worker never runs the job before the data it needs is committed. Here's the `store` handler's insert and dispatch in a transaction: -->
[database transaction](database.md#transactions) 内でディスパッチされたジョブは、トランザクションがコミットされるまで待機し、ロールバックされると破棄されます。これにより、必要なデータがコミットされる前にワーカーがジョブを実行することはありません。以下は、`store` ハンドラーの挿入とディスパッチをトランザクション内で行う例です。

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
トランザクション内では、`dispatch` はジョブの ID を即座に返し、トランザクションがコミットされるとキューがジョブを受け取ります。コミット後にプッシュが失敗した場合、トランザクションはエラーを返しますが、[after-commit work](database.md#after-commit-work-from-business-logic) で説明されているとおり、データはコミットされたままです。トランザクションを再試行するのではなく、ジョブだけを再度ディスパッチしてください。

<!-- [Events](events.md#database-transactions) dispatched in a transaction wait for the commit in the same way. -->
トランザクション内でディスパッチされた [Events](events.md#database-transactions) も、同様にコミットを待機します。

<a name="running-a-job-straight-away"></a>
<!-- ### Running a job straight away -->
### Running a job straight away

<!-- To run a job now, in the current process, call `dispatch_sync`: -->
現在のプロセスでジョブを今すぐ実行するには、`dispatch_sync` を呼び出します。

```rust
ProcessPodcast { podcast_id: podcast.id }.dispatch_sync().await?;
```

<!-- The job runs as a worker would run it, and `dispatch_sync` returns its error. Unlike `dispatch`, it doesn't wait for a database transaction to commit. The job runs inside the transaction, so it sees the transaction's rows. -->
ジョブはワーカーが実行する場合と同じように実行され、`dispatch_sync` はそのエラーを返します。`dispatch` とは異なり、データベーストランザクションのコミットを待ちません。ジョブはトランザクション内で実行されるため、そのトランザクションの行を参照できます。

<a name="dispatching-jobs-in-bulk"></a>
<!-- ### Dispatching jobs in bulk -->
### Dispatching jobs in bulk

<!-- To dispatch many jobs at once, pass them to `queue::bulk`. The queue pushes them in as few requests to the backend as it can, rather than one request for each job. This dispatches a job for each of a podcast's subscribers: -->
多数のジョブを一度にディスパッチするには、それらを `queue::bulk` に渡します。キューはジョブごとにリクエストを送るのではなく、バックエンドへのリクエスト数をできるだけ少なくしてジョブを追加します。次の例では、ポッドキャストの購読者ごとにジョブをディスパッチします。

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
`queue::bulk` は、単一のジョブ、同じ型のジョブのイテレーター、または異なる型のジョブのタプルを受け取り、それらの ID を順番に返します。キューにジョブを追加できなかった場合、それより前のジョブはすでにキューに追加されている可能性があります。ジョブをまとめて追跡したり、すべてのジョブが完了した時点でコードを実行したりするには、[batch](#job-batches) を使用します。

<a name="job-options"></a>
<a name="how-jobs-are-retried"></a>
<!-- ## Retries and timeouts -->
## Retries and timeouts

<!-- A job that fails, by returning an error or panicking, runs only once by default. `#[job]` takes options that let it try again, and that limit how long it runs: -->
エラーを返すかパニックを起こして失敗するジョブは、デフォルトでは一度しか実行されません。`#[job]` には、再試行を可能にし、実行時間を制限するオプションを指定できます。

```rust
use laravel::queue::job;

#[job(queue = "podcasts", tries = 3, backoff = [10.seconds(), 1.minutes()], timeout = 2.minutes())]
impl ProcessPodcast {
    // ...
}
```

<!-- With these options, a job that keeps failing waits 10 seconds before its second run and a minute before its third, then fails for good. A `backoff` list gives each retry its own wait, and its last wait repeats. -->
これらのオプションでは、失敗し続けるジョブは、2 回目の実行前に 10 秒、3 回目の実行前に 1 分待機し、その後は最終的に失敗となります。`backoff` のリストは再試行ごとの待機時間を指定し、最後の待機時間が繰り返し使用されます。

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
| オプション | 意味 | デフォルト |
| --- | --- | --- |
| `queue = "podcasts"` | ディスパッチ時に別のキューが指定されない限り、ジョブが追加されるキュー | 接続のキュー |
| `tries = 3` | リリースを含め、ジョブを実行できる回数 | `1` |
| `backoff = 30.seconds()` | 各再試行までの待機時間、または `[10.seconds(), 1.minutes()]` のようなリスト | 待機なし |
| `timeout = 2.minutes()` | 1回の実行に許容される時間 | 60 秒 |
| `retry_for = 1.hours()` | ディスパッチ後、ジョブが再実行を続けられる期間。`tries` を置き換えます | 制限なし |
| `max_errors = 3` | 失敗が許容される実行回数。[Limiting errors](#limiting-errors)を参照 | `tries`以外の制限なし |
| `debounce_for`, `max_wait` | [Debounced jobs](#debounced-jobs)を参照 | デバウンスなし |
| `name = "podcasts.process"` | [Job names](#job-names)を参照 | 型のパス |
| `delete_when_missing_models` | [Models in jobs](#models-in-jobs)を参照 | ジョブは失敗する |

<!-- A job's options are part of its type, so changing them also changes the jobs already on the queue. -->
ジョブのオプションはその型の一部なので、変更すると、すでにキューに入っているジョブも変更されます。

<!-- A timeout stops the job at its next `.await` and fails the run with a `JobTimedOut` error. A job that blocks its thread without awaiting can't be stopped, so run blocking code in [`task::spawn_blocking`](tasks.md#blocking-work). -->
タイムアウトすると、ジョブは次の `.await` で停止し、その実行は `JobTimedOut` エラーで失敗します。await せずにスレッドをブロックするジョブは停止できないため、ブロッキングコードは [`task::spawn_blocking`](tasks.md#blocking-work) で実行してください。

<!-- When a job fails for good, the worker moves it to the [failed jobs table](#failed-jobs), runs its [`failed` hook](#handling-failures), and reports the error to your [exception reporting](errors.md#reporting-errors). -->
ジョブの失敗が確定すると、ワーカーはそのジョブを [failed jobs table](#failed-jobs) に移動し、その [`failed` hook](#handling-failures) を実行して、[exception reporting](errors.md#reporting-errors) にエラーを報告します。

<a name="limiting-errors"></a>
<!-- ### Limiting errors -->
### Limiting errors

<!-- A job that [releases itself](#releasing-deleting-and-failing) often, such as one waiting on a rate limit, needs many runs, but should still give up if it keeps failing. Give it a `retry_for`, so it may release itself for as long as that allows, and a `max_errors`, so it fails for good after that many errors: -->
レート制限の解除を待つジョブなど、頻繁に [releases itself](#releasing-deleting-and-failing) するジョブは何度も実行する必要がありますが、失敗が続く場合は打ち切るべきです。`retry_for` を指定して、その期間内は自身を解放できるようにし、`max_errors` を指定して、その回数のエラーが発生した時点で失敗が確定するようにします。

```rust
#[job(retry_for = 1.hours(), max_errors = 3)]
impl SyncContacts {
    // ...
}
```

<!-- The worker counts each job's errors in your default [cache](cache.md) store, so use a store that all your workers share, such as `database` or `redis`. -->
ワーカーは、デフォルトの [cache](cache.md) ストアで各ジョブのエラー回数をカウントするため、`database` や `redis` など、すべてのワーカーで共有するストアを使用してください。

<a name="inside-a-job"></a>
<!-- ## Inside a job -->
## Inside a job

<!-- A job's `handle` may take an `&Attempt`, which describes the current run. `number()` counts the runs, starting at 1, and `id()` is the ID that the dispatch returned: -->
ジョブの `handle` は、現在の実行についての情報を持つ `&Attempt` を受け取ることができます。`number()` は 1 から始まる実行回数を表し、`id()` はディスパッチ時に返された ID です。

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
`name()`、`connection()`、`queue()` は、どのジョブが実行中で、どこから来たのかを示します。

<a name="releasing-deleting-and-failing"></a>
<!-- ### Releasing, deleting, and failing -->
### Releasing, deleting, and failing

<!-- The attempt also lets a job decide what happens to it next. This job removes itself if its podcast was deleted, and puts itself back on the queue while the podcast's audio is still uploading: -->
attempt を使うと、ジョブは自身の次の処理も決定できます。このジョブは、ポッドキャストが削除されていれば自身を削除し、ポッドキャストの音声がまだアップロード中であれば自身をキューに戻します。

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
- `release(delay)` はジョブをキューに戻し、遅延時間が過ぎたら再実行されるようにします。次の実行はジョブの `tries` にカウントされるため、自身を頻繁に解放するジョブには、[Limiting errors](#limiting-errors) で示すように、代わりに `retry_for` が必要になります。
- `delete()` はジョブを再実行せずに削除します。
- `fail(error)` はジョブを再試行せずに、最終的に失敗させます。

<!-- Each takes effect when `handle` returns. A job that returns an error fails, even if it asked to be released. -->
いずれも `handle` が戻ったときに反映されます。エラーを返したジョブは、解放を要求していた場合でも失敗します。

<a name="handling-failures"></a>
<!-- ### Handling failures -->
### Handling failures

<!-- When a job fails for good, you may want to tell the user or undo work the job had started. To do that, add an async `failed` method next to `handle`. It takes the error as an `&laravel::Error`, and may take the same arguments as `handle`. This job records the error on its podcast, so the app can show the podcast's owner what went wrong: -->
ジョブの失敗が確定したときに、ユーザーに通知したり、ジョブが開始した処理を元に戻したりしたい場合があります。そのためには、`handle` の隣に非同期の `failed` メソッドを追加します。このメソッドはエラーを `&laravel::Error` として受け取り、`handle` と同じ引数も受け取れます。このジョブは対象のポッドキャストにエラーを記録するため、アプリはポッドキャストの所有者に何が問題だったのかを表示できます。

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
`failed` は保存されたデータから復元されたジョブの新しいコピーを受け取るため、`handle` が自身のコピーに加えた変更は失われています。ワーカーは、そのコピーのモデルを再度読み込みます。

<a name="job-middleware"></a>
<!-- ## Job middleware -->
## Job middleware

<!-- Some checks belong to many jobs, such as staying within your mail provider's sending limit, or skipping work for a user who never verified their email address. Rather than repeat the check in each `handle`, you may write it once as job middleware, which wraps code around a job's `handle`. To stop a job from overlapping with itself, build a middleware on a [cache lock](cache.md#atomic-locks). -->
メールプロバイダーの送信制限を守ることや、メールアドレスを一度も確認していないユーザーの処理をスキップすることなど、多くのジョブで共通するチェックがあります。各 `handle` でチェックを繰り返す代わりに、ジョブの `handle` の前後にコードを配置するジョブミドルウェアとして一度だけ記述できます。同じジョブの実行が重複しないようにするには、[cache lock](cache.md#atomic-locks) を使ってミドルウェアを作成します。

<a name="defining-middleware"></a>
<!-- ### Defining middleware -->
### Defining middleware

<!-- A job middleware is an async function marked with `#[middleware]` from `laravel::queue`. It takes `next`, the rest of the job, and returns `laravel::Result<()>`. This middleware keeps the jobs that send mail to 14 a second, across every worker, by [rate limiting](rate-limiting.md#outside-a-request) them. A job over the limit goes back on the queue until the limit allows it: -->
ジョブミドルウェアは、`laravel::queue` の `#[middleware]` を付けた非同期関数です。ジョブの残りの処理である `next` を受け取り、`laravel::Result<()>` を返します。このミドルウェアは、メールを送信するジョブに [rate limiting](rate-limiting.md#outside-a-request) を適用することで、すべてのワーカーを通じて毎秒 14 に抑えます。制限を超えたジョブは、制限上実行できるようになるまでキューに戻されます。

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
`next.run()` はジョブの残りの処理を実行してその結果を返すため、ミドルウェアはその前後にコードを実行したり、その処理をスキップしたりできます。ミドルウェアは、`next` より前に `handle` と同じ引数を受け取れます。ジョブの `Attempt` を共有するため、ジョブを解放、削除、または失敗させることができます。

<!-- Some middleware need a value from the job, such as the ID of the user the job works for. Put these parameters after `next`. This middleware deletes the job when its user hasn't verified their email address: -->
一部のミドルウェアには、ジョブの処理対象となるユーザーの ID など、ジョブからの値が必要です。これらのパラメーターは `next` の後に配置します。このミドルウェアは、対象のユーザーがメールアドレスを確認していない場合にジョブを削除します。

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
ミドルウェアはジョブのエラーを処理することもできます。このミドルウェアは、`handle` が失敗したときにジョブを失敗させる代わりに、再試行できるように解放します:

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
ジョブにミドルウェアを割り当てるには、その `#[job]` impl に `middleware` メソッドを追加します。このメソッドは `&self` を受け取り、ミドルウェア、またはミドルウェアのタプルを返します。ミドルウェアを列挙するときに、そのパラメータを順番に渡します:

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
ミドルウェアは列挙した順に実行されるため、ここでは `skip_unverified_users` が最初に実行され、その内側で `mail_rate_limit` が実行され、さらにその内側で `handle` が実行されます。未認証のユーザーのために削除されたジョブがレート制限の枠を消費することはありません。一部のジョブにだけミドルウェアを追加するには、`self.retry_errors.then_some(release_on_error)` のような `Option` を返します。

<!-- To share one list of middleware between jobs, return a `MiddlewareGroup` from a function, and call it from each job's `middleware` method: -->
ジョブ間でミドルウェアのリストを共有するには、関数から `MiddlewareGroup` を返し、各ジョブの `middleware` メソッドからその関数を呼び出します:

```rust
use laravel::queue::MiddlewareGroup;

pub fn mail() -> MiddlewareGroup {
    MiddlewareGroup::new().with(mail_rate_limit).with(release_on_error)
}
```

<!-- The job's [`timeout`](#job-options) covers its middleware and `handle` together. Middleware run wherever the job runs, including the `sync` connection and [test attempts](#testing-a-job). -->
ジョブの [`timeout`](#job-options) は、そのミドルウェアと `handle` の両方を対象とします。ミドルウェアは、`sync` 接続や [test attempts](#testing-a-job) を含め、ジョブが実行される場所であればどこでも実行されます。

<a name="job-chains"></a>
<!-- ## Job chains -->
## Job chains

<!-- A chain is a list of jobs that run one after another. Each job is dispatched only after the one before it succeeds, so if one fails, the rest don't run. Pass the jobs to `queue::chain` as a tuple, in order, and await it: -->
チェーンは、順番に実行されるジョブのリストです。各ジョブは直前のジョブが成功した後にのみディスパッチされるため、いずれかが失敗すると、残りのジョブは実行されません。ジョブを順番にタプルとして `queue::chain` に渡し、await します:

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
`queue::chain` は単一のジョブや同じ型のジョブのイテレータも受け取り、`then` でさらにジョブを追加できます。実行時にしかジョブが決まらない場合は、チェーンを段階的に構築します:

```rust
let podcast = Podcast::find_or_fail(podcast_id).await?;

let mut chain = queue::chain(ProcessPodcast { podcast_id });

if !podcast.transcribed {
    chain = chain.then(TranscribePodcast { podcast_id });
}

chain.then(ReleasePodcast { podcast_id }).await?;
```

<!-- Each job keeps its own [options](#job-options), so it's retried on its own before the chain continues. A job that [releases itself](#releasing-deleting-and-failing) holds up the chain until it runs again and succeeds, and a job that deletes itself lets the chain continue. A job deleted because [a model's row is gone](#models-in-jobs) ends the chain, and the jobs after it don't run. -->
各ジョブはそれぞれの [options](#job-options) を保持するため、チェーンが続行される前に個別に再試行されます。[releases itself](#releasing-deleting-and-failing) するジョブは、再び実行されて成功するまでチェーンを待機させ、自身を削除するジョブはチェーンの続行を許可します。[a model's row is gone](#models-in-jobs) が原因でジョブが削除されるとチェーンは終了し、それ以降のジョブは実行されません。

<!-- By default, each job goes where its own dispatch would go. To send every job in the chain to one connection and queue, call `on_connection` and `on_queue`. `delay` delays the first job: -->
デフォルトでは、各ジョブは個別にディスパッチした場合と同じ送信先に送られます。チェーン内のすべてのジョブを同じ接続とキューに送るには、`on_connection` と `on_queue` を呼び出します。`delay` は最初のジョブを遅延させます。

```rust
queue::chain((ProcessPodcast { podcast_id }, OptimizePodcast { podcast_id }))
    .on_connection("redis")
    .on_queue("podcasts")
    .await?;
```

<!-- Make each job in a chain safe to run twice. If a job succeeds but the worker can't dispatch the next one, the worker retries the job. -->
チェーン内の各ジョブは、2回実行しても安全なものにしてください。ジョブが成功してもワーカーが次のジョブをディスパッチできない場合、ワーカーはそのジョブを再試行します。

<a name="adding-jobs-to-the-chain"></a>
<!-- ### Adding jobs to the chain -->
### Adding jobs to the chain

<!-- A running job may add jobs to its chain through its [`&Attempt`](#inside-a-job). `prepend_to_chain` runs a job next, and `append_to_chain` runs a job at the end of the chain: -->
実行中のジョブは、自身の [`&Attempt`](#inside-a-job) を通じてチェーンにジョブを追加できます。`prepend_to_chain` はジョブを次に実行し、`append_to_chain` はジョブをチェーンの最後に実行します。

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
追加されたジョブがチェーンに加わるのは、ジョブが成功するか、自身を削除した場合のみです。チェーンに属していないジョブもジョブを追加でき、その場合は追加されたジョブで新しいチェーンが始まります。

<a name="callbacks"></a>
<a name="chain-failures"></a>
<!-- ### Chain failures -->
### Chain failures

<!-- When a job in a chain fails for good, the rest of the chain doesn't run. To respond, pass a callback to the chain's `catch`: -->
チェーン内のジョブの失敗が確定すると、チェーンの残りのジョブは実行されません。これに対応するには、チェーンの `catch` にコールバックを渡します。

```rust
queue::chain((ProcessPodcast { podcast_id }, OptimizePodcast { podcast_id }))
    .catch(PodcastFailed { podcast_id })
    .await?;
```

<!-- A callback is a struct that derives `Queueable`, like a job, because the chain stores it until it's needed. Mark its `impl` with `#[callback]`, and give it a `catch` method, which takes the failed job's error: -->
コールバックは、ジョブと同様に `Queueable` を導出する構造体です。これは、必要になるまでチェーンがコールバックを保持するためです。その `impl` に `#[callback]` を付け、失敗したジョブのエラーを受け取る `catch` メソッドを定義します。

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
ワーカーは、失敗したジョブの [`failed` hook](#handling-failures) より前に、`catch` を即座に呼び出します。コールバックはキューに入らないため、再試行されません。コールバックが失敗すると、そのエラーは例外レポートの仕組みに送られます。必ず実行する必要がある処理や時間のかかる処理は、コールバックからジョブをディスパッチしてください。

<!-- If you [retry the failed job](#failed-jobs) and the retry succeeds, the chain continues after it. -->
[retry the failed job](#failed-jobs) を行い、再試行が成功すると、そのジョブの後からチェーンが続行されます。

<a name="job-batches"></a>
<!-- ## Job batches -->
## Job batches

<!-- Say a user uploads a CSV file of 300 contacts. You may split the import into jobs of 100 rows each, run them in parallel, and mark the import as complete once they've all run. A batch is a group of jobs like these, which run in parallel on your workers and which you track as one. When the batch's jobs have run, the worker calls the callbacks you gave the batch. -->
ユーザーが 300 件の連絡先を含む CSV ファイルをアップロードするとします。インポートをそれぞれ 100 行ずつのジョブに分割して並列実行し、すべてのジョブの実行が終わったらインポートを完了としてマークできます。バッチは、このようにワーカー上で並列実行され、ひとまとまりとして追跡するジョブのグループです。バッチのジョブの実行が終わると、ワーカーはバッチに指定されたコールバックを呼び出します。

<!-- Pass the jobs to `queue::batch` and await it. This handler starts the import, where `ImportCsv` is a job that imports a range of rows: -->
ジョブを `queue::batch` に渡して await します。このハンドラーはインポートを開始します。ここで、`ImportCsv` は指定範囲の行をインポートするジョブです。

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
`queue::batch` は、単一の型のジョブのイテレーター、または異なる型のジョブのタプルを受け取ります。await すると、すべてのジョブがディスパッチされ、バッチの `BatchId` が返されます。これは [check its progress](#inspecting-batches) ために使用できます。ジョブの完了順序は任意です。すべてのジョブを同じ接続とキューに送信するには、`on_connection` と `on_queue` を呼び出します。

<a name="the-batches-tables"></a>
<!-- ### The batches tables -->
### The batches tables

<!-- Batches keep their progress in two database tables, which the skeleton doesn't create. Create them in a [migration](migrations.md) before you dispatch a batch: -->
バッチの進捗は 2 つのデータベーステーブルに保存されますが、これらはスケルトンでは作成されません。バッチをディスパッチする前に、[migration](migrations.md) で作成してください。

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
バッチのジョブを実行するキュー接続にかかわらず、これらのテーブルはデフォルトのデータベース接続上にあるため、バッチにはデータベースの feature が必要です。

<a name="batch-callbacks"></a>
<!-- ### Batch callbacks -->
### Batch callbacks

<!-- A batch takes [callbacks](#chain-failures) for three points. The worker calls each callback's method of the same name: -->
バッチは、3 つのタイミングに対応する [callbacks](#chain-failures) を受け取ります。ワーカーは、各コールバックの同名のメソッドを呼び出します。

<!--
| Method | The worker calls it | It may take |
| --- | --- | --- |
| `then` | When every job has succeeded | `&Batch` |
| `catch` | When the first job fails for good | `&Batch` and `&laravel::Error` |
| `finally` | When every job has run, whether it succeeded, failed, or was skipped | `&Batch` |
-->
| メソッド | ワーカーが呼び出すタイミング | 受け取れる引数 |
| --- | --- | --- |
| `then` | すべてのジョブが成功したとき | `&Batch` |
| `catch` | 最初のジョブの失敗が確定したとき | `&Batch` と `&laravel::Error` |
| `finally` | 成功、失敗、スキップのいずれであっても、すべてのジョブが実行されたとき | `&Batch` |

<!-- This callback marks the app's `Import` model as complete, or records why it failed: -->
このコールバックは、アプリの `Import` モデルを完了としてマークするか、失敗した理由を記録します。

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
`&Batch` は、ワーカーがコールバックを呼び出した時点のバッチの状態を示します。`then`、`catch`、`finally` を複数回呼び出して、コールバックを追加できます。

<!-- For a callback with one action, you may put `#[callback]` on an async function instead. Its owned arguments, such as `import_id`, are stored with the batch, and the worker passes the rest: -->
アクションが1つのコールバックでは、代わりに async 関数に `#[callback]` を付けることができます。`import_id` などの所有権を持つ引数はバッチとともに保存され、残りの引数はワーカーが渡します。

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
バッチには [chains](#job-chains) を含めることができます。各チェーンのジョブは順番に実行され、バッチ内のほかのジョブとは並列に実行されます。

```rust
queue::batch((
    queue::chain(ReleasePodcast { podcast_id: 1 }).then(SendReleaseNotification { podcast_id: 1 }),
    queue::chain(ReleasePodcast { podcast_id: 2 }).then(SendReleaseNotification { podcast_id: 2 }),
))
.then(ReleaseFinished)
.await?;
```

<!-- A batch may also be a step of a chain. The chain continues when every job of the batch has run: -->
バッチをチェーンのステップにすることもできます。バッチ内のすべてのジョブが実行されると、チェーンは続行します。

```rust
queue::chain(FlushPodcastCache)
    .then(queue::batch([ReleasePodcast { podcast_id: 1 }, ReleasePodcast { podcast_id: 2 }]))
    .then(queue::batch([SendReleaseNotification { podcast_id: 1 }, SendReleaseNotification { podcast_id: 2 }]))
    .await?;
```

<!-- If the batch is cancelled, such as when one of its jobs fails, the chain stops there. -->
バッチ内のジョブの1つが失敗した場合など、バッチがキャンセルされると、チェーンはそこで停止します。

<a name="adding-jobs-and-cancelling-batches"></a>
<!-- ### Adding jobs and cancelling batches -->
### Adding jobs and cancelling batches

<!-- A job of a batch may add jobs to its batch through its [`&Attempt`](#inside-a-job). For a large import, the handler may dispatch a batch of one job that splits the file, rather than reading the file to build every job up front: -->
バッチ内のジョブは、自身の [`&Attempt`](#inside-a-job) を通じて所属するバッチにジョブを追加できます。大規模なインポートでは、ハンドラーはファイルを読み込んで事前にすべてのジョブを構築する代わりに、ファイルを分割する1つのジョブからなるバッチをディスパッチできます。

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
バッチは、追加されたジョブの終了を待ってから完了します。バッチをキャンセルするには、`attempt.cancel_batch()` を呼び出します。ワーカーはバッチ内のまだ実行されていないジョブをスキップし、そのバッチの `then` コールバックは実行されません。ジョブの外部では、`queue::cancel_batch(batch_id).await?` を呼び出します。

<a name="inspecting-batches"></a>
<!-- ### Inspecting batches -->
### Inspecting batches

<!-- `queue::find_batch` reads a batch by its ID, so you may show its progress. It returns `None` if the batch doesn't exist: -->
`queue::find_batch` は ID でバッチを読み込むため、その進捗を表示できます。バッチが存在しない場合は `None` を返します:

```rust
use laravel::queue::{self, Batch, BatchId};
use laravel::routing::Params;

pub async fn show(Params(batch_id): Params<BatchId>) -> laravel::Result<Json<Batch>> {
    let batch = queue::find_batch(batch_id).await?.or_abort(404)?;

    Ok(Json(batch))
}
```

<!-- A `Batch` serializes to JSON, so a route may return it. Its methods include `progress`, a percentage from 0 to 100, as well as `total_jobs`, `pending_jobs`, `failed_jobs`, `is_finished`, and `is_cancelled`. -->
`Batch` は JSON にシリアライズされるため、ルートから返すことができます。そのメソッドには、0 から 100 までのパーセンテージを表す `progress` のほか、`total_jobs`、`pending_jobs`、`failed_jobs`、`is_finished`、`is_cancelled` があります。

<a name="batch-failures"></a>
<!-- ### Batch failures -->
### Batch failures

<!-- When a job of a batch fails for good, the worker cancels the batch, calls its `catch` callbacks, and skips the jobs that haven't run yet. To keep a batch running after a failure, call `allow_failures`: -->
バッチ内のジョブの失敗が確定すると、ワーカーはバッチをキャンセルし、その `catch` コールバックを呼び出して、まだ実行されていないジョブをスキップします。失敗後もバッチの実行を継続するには、`allow_failures` を呼び出します:

```rust
queue::batch(jobs).allow_failures().catch(ImportFinished { import_id }).await?;
```

<!-- A batch that allows failures calls its `catch` callbacks after its first failure, and calls its `then` callbacks only once a retry of each failed job succeeds. To retry every failed job of a batch, pass the batch's ID to `queue:retry-batch`. A batch that doesn't allow failures was cancelled at its first failure, so it can't be retried this way: -->
失敗を許可するバッチは、最初の失敗後に `catch` コールバックを呼び出し、失敗した各ジョブの再試行がすべて成功して初めて `then` コールバックを呼び出します。バッチ内の失敗したすべてのジョブを再試行するには、バッチの ID を `queue:retry-batch` に渡します。失敗を許可しないバッチは最初の失敗時にキャンセルされているため、この方法では再試行できません:

```shell
cargo run -- queue:retry-batch 0199f3c2-5b8d-7f3e-9a16-2d4b8e0c7f53
```

<!-- A retried job may add jobs to the finished batch, or continue its chain. The batch isn't finished again until those jobs have run, and then it calls its `finally` callbacks a second time. Write `finally` callbacks so that running them twice is safe. -->
再試行されたジョブは、完了済みのバッチにジョブを追加したり、自身のチェーンを継続したりすることがあります。それらのジョブが実行されるまでバッチは再び完了することはなく、その後、`finally` コールバックをもう一度呼び出します。`finally` コールバックは、2 回実行しても安全なように記述してください。

<a name="pruning-batches"></a>
<!-- ### Pruning batches -->
### Pruning batches

<!-- The batches tables keep every batch until you delete it. `queue:prune-batches` deletes the batches that finished more than 24 hours ago. Use `--hours` to keep them longer, and [schedule](scheduling.md) the command to run daily in `src/console/mod.rs`: -->
バッチのテーブルは、削除するまですべてのバッチを保持します。`queue:prune-batches` は、完了してから 24 時間を超えたバッチを削除します。より長く保持するには `--hours` を使用し、`src/console/mod.rs` でコマンドが毎日実行されるように [schedule](scheduling.md) します:

```rust
use laravel::schedule::{self, Schedule};

#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    schedule.command("queue:prune-batches --hours=48").daily();
}
```

<!-- `--unfinished=N` also deletes unfinished batches created more than N hours ago, and `--cancelled=N` does the same for cancelled batches. Delete an unfinished batch only when you've given up on it, because its callbacks will never run. -->
`--unfinished=N` は、作成から N 時間を超えた未完了のバッチも削除します。`--cancelled=N` は、キャンセルされたバッチに対して同じ処理を行います。未完了のバッチを削除すると、そのコールバックは実行されなくなるため、そのバッチを諦めた場合にのみ削除してください。

<a name="running-the-worker"></a>
<!-- ## Running the worker -->
## Running the worker

<!-- The `queue:work` command starts a worker, which runs jobs as they become available: -->
`queue:work` コマンドはワーカーを起動し、ワーカーはジョブが利用可能になると実行します:

```shell
cargo run -- queue:work
```

<!-- The worker keeps running until you stop it. After each run of a job, it prints the job's name without the leading `app::`, how the run ended, and how long it took: -->
ワーカーは停止するまで実行を続けます。ジョブを実行するたびに、先頭の `app::` を除いたジョブ名、実行の終了状態、所要時間を出力します。

```text
◆ jobs::ProcessPodcast  412.4ms
▲ jobs::SendInvoice retrying  18.2ms
  the payment service timed out
```

<!-- The worker runs the code it was compiled with, so restart it after you change your code. In development, the skeleton's `npm run dev` runs a worker alongside the server, and restarts both when your code changes. -->
ワーカーはコンパイル時のコードを実行するため、コードを変更したら再起動してください。開発中は、スケルトンの `npm run dev` がサーバーとともにワーカーを実行し、コードが変更されると両方を再起動します。

<a name="worker-options"></a>
<!-- ### Worker options -->
### Worker options

<!-- By default, the worker works the default connection's queue. You may name another connection, or list the queues to work in priority order. With several queues, the worker takes a job from `default` only when `high` is empty: -->
デフォルトでは、ワーカーはデフォルト接続のキューを処理します。別の接続を指定することも、処理するキューを優先度順に列挙することもできます。複数のキューがある場合、ワーカーは `high` が空のときにのみ `default` からジョブを取得します。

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
| オプション | 意味 | デフォルト |
| --- | --- | --- |
| `[connection]` | 処理対象の接続 | デフォルトの接続 |
| `--queue=high,default` | 処理するキュー（優先度順） | 接続のキュー |
| `--concurrency=4` | 同時に実行するジョブの数 | `1` |
| `--sleep=3` | 利用可能なジョブがない場合に、再確認するまで待機する秒数 | `3` |
| `--max-jobs=1000` | 指定した数のジョブを処理した後に停止 | 制限なし |
| `--max-time=3600` | 指定した秒数が経過したら停止する | 制限なし |
| `--stop-when-empty` | キューが空になったら停止する | オフ |

<!-- Before it stops, the worker waits for the jobs it's running to finish. -->
ワーカーは停止する前に、実行中のジョブが完了するのを待ちます。

<a name="running-jobs-at-the-same-time"></a>
<!-- ### Running jobs at the same time -->
### Running jobs at the same time

<!-- To run more than one job at a time, raise `--concurrency`: -->
複数のジョブを同時に実行するには、`--concurrency` の値を増やします。

```shell
cargo run -- queue:work --concurrency=8
```

<!-- The jobs share one process, so concurrency suits jobs that wait on the network or the database. Run code that blocks the thread, such as image processing, in [`task::spawn_blocking`](tasks.md#blocking-work), or it stalls the other jobs. You may also run several workers, on one server or many. Only one worker takes each job. -->
ジョブは1つのプロセスを共有するため、並行実行はネットワークやデータベースの応答を待つジョブに適しています。画像処理など、スレッドをブロックするコードは [`task::spawn_blocking`](tasks.md#blocking-work) 内で実行してください。そうしないと、ほかのジョブの実行が止まります。また、1台または複数のサーバーで複数のワーカーを実行することもできます。各ジョブを取得するワーカーは1つだけです。

<a name="running-workers-in-production"></a>
<!-- ### Running workers in production -->
### Running workers in production

<!-- In production, run the worker under a process manager, such as systemd or Supervisor, that starts it again when it exits: -->
本番環境では、systemd や Supervisor など、ワーカーが終了すると再起動するプロセスマネージャーの管理下でワーカーを実行してください。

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
`SIGTERM` を受信すると、ワーカーはジョブの取得を停止し、実行中のジョブが完了するのを待ちます。最後の試行でタイムアウトしたジョブにも `failed` フックを実行する時間が残るように、プロセスマネージャーの停止タイムアウトを、最も時間のかかるジョブの `timeout` の2倍より長く設定してください。

<!-- If a worker is killed, or its server shuts down, another worker takes its jobs about a minute later. The interrupted run counts as one of the job's tries. -->
ワーカーが強制終了された場合や、そのサーバーがシャットダウンした場合、約1分後に別のワーカーがそのジョブを取得します。中断された実行は、そのジョブの試行回数に1回として数えられます。

<a name="restarting-workers"></a>
<!-- ### Restarting workers -->
### Restarting workers

<!-- Workers keep running the code they started with, so restart them on each deploy. The `queue:restart` command tells every worker to finish its running jobs and exit, and your process manager then starts it again with the new code: -->
ワーカーは起動時のコードを実行し続けるため、デプロイのたびに再起動してください。`queue:restart` コマンドは、すべてのワーカーに実行中のジョブを完了して終了するよう指示します。その後、プロセスマネージャーが新しいコードでワーカーを再起動します。

```shell
cargo run -- queue:restart
```

<!-- The command reaches the workers through your default [cache](cache.md) store, so use a store that every worker can reach, such as `database` or `redis`. -->
このコマンドはデフォルトの [cache](cache.md) ストアを通じてワーカーに届くため、`database` や `redis` など、すべてのワーカーがアクセスできるストアを使用してください。

<a name="pausing-queues"></a>
<!-- ### Pausing queues -->
### Pausing queues

<!-- To stop workers from taking a queue's jobs without stopping the workers, such as during maintenance, pause the queue. Name the connection and the queue, or only the queue to use the default connection: -->
メンテナンス中などに、ワーカーを停止せずにキューのジョブを取得しないようにするには、キューを一時停止します。接続とキューを指定するか、デフォルトの接続を使用する場合はキューのみを指定します。

```shell
cargo run -- queue:pause database:emails
cargo run -- queue:pause emails
```

<!-- The workers finish the jobs they're running, then leave the paused queue's jobs waiting. To resume the queue, run `queue:continue`: -->
ワーカーは実行中のジョブを完了した後、一時停止されたキューのジョブを待機させたままにします。キューを再開するには、`queue:continue` を実行します。

```shell
cargo run -- queue:continue database:emails
```

<!-- `queue:pause --all` pauses every queue on every connection, and `queue:continue --all` resumes them. Like `queue:restart`, pauses reach the workers through your default cache store. -->
`queue:pause --all` はすべての接続のすべてのキューを一時停止し、`queue:continue --all` はそれらを再開します。`queue:restart` と同様に、一時停止はデフォルトのキャッシュストアを通じてワーカーに伝達されます。

<a name="counting-jobs"></a>
<!-- ### Counting jobs -->
### Counting jobs

<!-- To see how far behind your workers are, count a queue's jobs with the queue manager's `sizes` method, such as in a scheduled task that alerts you when a queue backs up: -->
ワーカーの処理がどれほど遅れているかを確認するには、キューマネージャーの `sizes` メソッドでキューのジョブ数を数えます。たとえば、キューにジョブが溜まったときに通知するスケジュール済みタスクで使用できます。

```rust
use laravel::queue;

if let Some(sizes) = queue::manager().sizes("database", "emails").await? {
    tracing::info!(pending = sizes.pending, running = sizes.reserved, total = sizes.total(), "emails");
}
```

<!-- `pending` counts the jobs a worker can take now, `delayed` the jobs waiting out a delay, and `reserved` the jobs that workers are running. `sizes` returns `None` for a driver that can't count its jobs. On SQS, the counts are estimates. -->
`pending` はワーカーが今すぐ取得できるジョブ、`delayed` は遅延時間が過ぎるのを待っているジョブ、`reserved` はワーカーが実行中のジョブを数えます。`sizes` は、ジョブ数を数えられないドライバーに対して `None` を返します。SQS では、件数は推定値です。

<a name="failed-jobs"></a>
<!-- ## Failed jobs -->
## Failed jobs

<!-- Things don't always go as planned. When a job fails for good, the worker keeps it in the `failed_jobs` table. The `queue:failed` command lists those jobs, the most recent first: -->
物事は常に計画どおりに進むとは限りません。ジョブの失敗が確定すると、ワーカーはそのジョブを `failed_jobs` テーブルに保存します。`queue:failed` コマンドは、それらのジョブを新しい順に一覧表示します。

```shell
cargo run -- queue:failed
```

<!-- To run a failed job again, pass its ID to `queue:retry`, or pass `all` to retry every failed job. The job goes back onto its connection and queue with all its tries: -->
失敗したジョブを再度実行するには、その ID を `queue:retry` に渡します。失敗したすべてのジョブを再試行するには、`all` を渡します。ジョブは、試行回数をすべて使える状態で元の接続とキューに戻されます。

```shell
cargo run -- queue:retry 0199f3c2-5b8d-7f3e-9a16-2d4b8e0c7f53
cargo run -- queue:retry all
```

<!-- To delete a failed job, pass its ID to `queue:forget`. `queue:flush` deletes every failed job, or with `--hours=48`, only the jobs that failed more than 48 hours ago. You may schedule it to keep the table small. -->
失敗したジョブを削除するには、その ID を `queue:forget` に渡します。`queue:flush` は失敗したすべてのジョブを削除します。`--hours=48` を指定すると、失敗してから 48 時間を超えて経過したジョブのみを削除します。テーブルを小さく保つために、これをスケジュール実行することもできます。

<!-- To delete the jobs waiting on a queue, use `queue:clear`, which takes a connection and a `--queue`: -->
キューで待機中のジョブを削除するには、接続と `--queue` を受け取る `queue:clear` を使用します:

```shell
cargo run -- queue:clear redis --queue=emails
```

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- The worker dispatches [events](events.md) as it runs jobs. `JobProcessed` follows each run of a job, with how it ended and how long it took. `JobFailed` follows a job that fails for good, with its error. Both are in `laravel::queue::events`. This listener warns you about jobs that take longer than 30 seconds, before they come close to their timeout: -->
ワーカーはジョブの実行時に [events](events.md) をディスパッチします。`JobProcessed` はジョブが実行されるたびに、その終了状況と所要時間とともにディスパッチされます。`JobFailed` はジョブの失敗が確定した後に、そのエラーとともにディスパッチされます。どちらも `laravel::queue::events` にあります。このリスナーは、実行時間が 30 秒を超えたジョブについて、タイムアウトが近づく前に警告します:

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
失敗したジョブはすでに [exception reporting](errors.md#reporting-errors) に送られるため、チームへの通知など、追加の処理が必要な場合は `JobFailed` をリッスンします。タイムアウトを他のエラーと区別するには、`event.error.is::<JobTimedOut>()` を確認します。

<!-- The `sync` connection and `dispatch_sync` don't dispatch these events. -->
`sync` 接続と `dispatch_sync` は、これらのイベントをディスパッチしません。

<a name="writing-a-driver"></a>
<!-- ## Writing a driver -->
## Writing a driver

<!-- A package may keep jobs somewhere else, such as Beanstalkd, by adding a driver. A driver implements the `Driver` trait, which pushes and reserves jobs, and the `ReservedJob` trait, which deletes or releases a job that a worker reserved. The worker handles retries, timeouts, and failed jobs, so a driver only stores jobs and hands them out. The `Driver` trait's Rustdoc shows a full example and the rules each method follows. -->
パッケージはドライバーを追加することで、Beanstalkd などの別の場所にジョブを保存できます。ドライバーは、ジョブを投入して予約する `Driver` トレイトと、ワーカーが予約したジョブを削除または解放する `ReservedJob` トレイトを実装します。リトライ、タイムアウト、失敗したジョブはワーカーが処理するため、ドライバーはジョブを保存して引き渡すだけです。`Driver` トレイトの Rustdoc には、完全な例と各メソッドが従うルールが示されています。

<!-- Register the driver by name in your service provider's `register` method: -->
サービスプロバイダーの `register` メソッドで、名前を指定してドライバーを登録します:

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
次に、`src/config/queue.rs` でそのドライバーを使うように接続を設定し、設定が必要な場合はドライバー独自の型で指定します:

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
ジョブをディスパッチするコードをテストする場合、通常はジョブを実行せずに適切なジョブがディスパッチされたことを確認し、その後でジョブを単独でテストします。

<!-- Tests run every job on the `sync` connection, even a job, chain, batch, or queued mail or notification that names another connection. A job that you don't fake runs as soon as it's dispatched. To test against a real queue, set `QUEUE_CONNECTION` in the test, and every job goes there instead. -->
テストでは、すべてのジョブが `sync` 接続で実行されます。別の接続を指定したジョブ、チェーン、バッチ、キューに入れられたメールや通知も同様です。フェイクにしていないジョブは、ディスパッチされるとすぐに実行されます。実際のキューに対してテストするには、テスト内で `QUEUE_CONNECTION` を設定します。すると、すべてのジョブが代わりにそのキューに送られます。

<a name="faking-the-queue"></a>
<!-- ### Faking the queue -->
### Faking the queue

<!-- Call `queue::fake()` to record dispatched jobs without pushing or running them, then make assertions on the handle it returns: -->
`queue::fake()` を呼び出すと、ディスパッチされたジョブをキューに追加したり実行したりせずに記録できます。その後、返されたハンドルでアサーションを行います。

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
述語は、ジョブとその `id()`、`connection()`、`queue()`、`delay()` を受け取ります。`connection()` はディスパッチ時に指定された接続ですが、フェイクはそこにジョブを追加しません。`delay()` は、`job.delay() == 10.minutes()` のように期間との等価比較ができます。フェイクには `assert_not_pushed::<T>()`、`assert_not_pushed_where`、`assert_nothing_pushed()` もあります。

<!-- The fake records jobs dispatched inside a transaction once it commits. It stores each job and checks that the job reads back, as the queue would, so a job that the queue can't read back fails the test. The predicate sees the job as a worker would, so a model field such as `job.user` holds the user you dispatched, without its relationships, and needs no database. -->
フェイクは、トランザクション内でディスパッチされたジョブを、そのトランザクションがコミットされた時点で記録します。各ジョブを保存し、キューと同じように読み戻せることを確認するため、キューが読み戻せないジョブがあるとテストは失敗します。述語はワーカーと同じ状態のジョブを参照するため、`job.user` のようなモデルフィールドには、ディスパッチしたユーザーがリレーションシップを除いた状態で保持され、データベースは必要ありません。

<!-- To fake only some jobs, select them with `only`, or fake every job except some with `except`. The others dispatch as usual: -->
一部のジョブだけをフェイクにするには、`only` で選択します。また、`except` を使うと、一部を除くすべてのジョブをフェイクにできます。それ以外のジョブは通常どおりディスパッチされます。

```rust
let queue = queue::fake().only::<ProcessPodcast>();
let queue = queue::fake().except::<SendInvoice>();
```

<!-- The fake stays active while its handle is alive. -->
フェイクは、そのハンドルが生存している間、有効なままです。

<a name="testing-a-job"></a>
<!-- ### Testing a job -->
### Testing a job

<!-- To test a job's `handle`, run one attempt with `app.job(..)`, and assert how it ended. This test checks that the [`ProcessPodcast` job](#releasing-deleting-and-failing) waits for a podcast that's still uploading: -->
ジョブの `handle` をテストするには、`app.job(..)` で1回の試行を実行し、その終了結果をアサートします。このテストでは、[`ProcessPodcast` job](#releasing-deleting-and-failing) がアップロード中のポッドキャストを待機することを確認します。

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
ジョブは、ワーカーが実行する場合と同様に、その [middleware](#job-middleware) を通じて実行されます。`attempt(n)` は、`attempt.number()` が報告する実行回数を設定します。結果には `assert_succeeded`、`assert_released`、`assert_released_after`、`assert_deleted`、`assert_failed`、そしてエラーの型を確認する `assert_failed_with::<E>()` があります。テストの試行では、ジョブの再試行や `failed` フックの実行は行われません。

<a name="testing-chains"></a>
<!-- ### Testing chains -->
### Testing chains

<!-- The [queue fake](#faking-the-queue) records the first job of a chain, together with the rest of the chain. `assert_chained` takes the chain's job types as a tuple, in order: -->
[queue fake](#faking-the-queue)は、チェーンの最初のジョブを、チェーンの残りのジョブとともに記録します。`assert_chained`は、チェーン内のジョブの型を順番に並べたタプルを受け取ります:

```rust
let queue = queue::fake();

app.post("/orders/42/ship").await.assert_redirect();

queue.assert_chained::<(ShipOrder, RecordShipment, UpdateInventory)>();
```

<!-- To check the data of the chained jobs, call `chain()` on the job in `assert_pushed_where`. Its `get::<T>(index)` reads the job at that position: -->
チェーン内のジョブのデータを確認するには、`assert_pushed_where`内のジョブで`chain()`を呼び出します。その`get::<T>(index)`は、指定した位置にあるジョブを読み取ります:

```rust
queue.assert_pushed_where::<ShipOrder>(|job| {
    job.chain().get::<RecordShipment>(0).is_some_and(|next| next.order_id == 42)
});
```

<!-- To test a job that [adds to its chain](#adding-jobs-to-the-chain), run it with [`app.job(..)`](#testing-a-job). The result's `chain()` lists the jobs it added, without running them: -->
[adds to its chain](#adding-jobs-to-the-chain)するジョブをテストするには、[`app.job(..)`](#testing-a-job)で実行します。結果の`chain()`は、そのジョブが追加したジョブを実行せずに一覧表示します:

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
[queue fake](#faking-the-queue)は、ディスパッチした各バッチを記録しますが、バッチを保存したり、そのジョブを実行したりはしません。`assert_batched`でバッチを検証します:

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
述語に渡されるバッチには、コールバックを一覧表示する`then()`、`catch()`、`finally()`に加え、`allows_failures()`もあります。`queue.assert_nothing_batched()`は、バッチがディスパッチされていないことを確認します。

<!-- The fake doesn't call the batch's callbacks, so test a callback on its own with `app.callback`, and await the method to call. The callback gets a batch of one job, as it would look at that point, and `total_jobs`, `failed_jobs`, and similar methods change it: -->
フェイクはバッチのコールバックを呼び出さないため、`app.callback`でコールバックを単独でテストし、呼び出すメソッドをawaitします。コールバックには、その時点の状態を表す、ジョブが1つのバッチが渡されます。`total_jobs`、`failed_jobs`などのメソッドでそのバッチを変更できます:

```rust
app.callback(ImportFinished { import_id: 7 }).total_jobs(3).then().await?;
```

<!-- To test a job that adds jobs to its batch or cancels it, run it with `app.job(..).in_batch()`. The result's `added_to_batch()` lists the jobs it added, and `assert_batch_cancelled()` checks that it cancelled the batch. -->
自身のバッチにジョブを追加したり、バッチをキャンセルしたりするジョブをテストするには、`app.job(..).in_batch()`で実行します。結果の`added_to_batch()`は、そのジョブが追加したジョブを一覧表示し、`assert_batch_cancelled()`は、そのジョブがバッチをキャンセルしたことを確認します。

<a name="testing-the-worker"></a>
<!-- ### Testing the worker -->
### Testing the worker

<!-- To test jobs end to end, create the jobs table in your test database, dispatch jobs to the `database` connection, and run the worker until the queue is empty: -->
ジョブをエンドツーエンドでテストするには、テスト用データベースにジョブテーブルを作成し、`database`接続にジョブをディスパッチして、キューが空になるまでワーカーを実行します:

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
ワーカーはアプリケーションのクロックを読み取るため、失敗後に[travel](testing.md#time-travel)でジョブのバックオフ期間を過ぎるまで時間を進めてから、ワーカーを再実行できます。
