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
Webアプリケーションでは、アップロードされたポッドキャストの変換やメールの一括送信など、ユーザーを待たせて処理するには時間がかかる作業があります。キューを使うと、その作業をジョブとして後回しにし、別のキューワーカープロセスがバックグラウンドで処理する間に、アプリケーションはすぐに応答できます。

<!-- Laravel provides a unified queueing API across database, Redis, Amazon SQS, and Laravel Cloud managed queues. Each job is a struct with an async `handle` method that runs when a worker picks it up via `laravel queue:work`. -->
Laravelはデータベース、Redis、Amazon SQS、Laravel Cloudのマネージドキューに共通のキューAPIを提供します。各ジョブは非同期の `handle` メソッドを持つ構造体で、`laravel queue:work` によりワーカーが取得すると実行されます。

<!-- For lightweight work that does not need to survive a restart, [`task::background`](tasks.md#managed-background-work) runs in the current process without a queue. To queue an event listener, use [queued listeners](events.md#queued-listeners). -->
再起動をまたいで保持する必要のない軽量な処理は、[`task::background`](tasks.md#managed-background-work) でキューを使わず現在のプロセス内で実行できます。イベントリスナをキューに入れるには [queued listeners](events.md#queued-listeners) を使用してください。

<a name="connections-and-queues"></a>
<!-- ### Connections and queues -->
### Connections and queues

<!-- Before you dispatch a job, it's important to know the difference between connections and queues. A connection is a backend that keeps jobs (like your database or a Redis server). A queue is a named list of jobs on a connection, and a connection may have any number of them. -->
ジョブをディスパッチする前に、接続とキューの違いを理解しておくことが重要です。接続は、ジョブを保持するバックエンド（データベースや Redis サーバーなど）です。キューは、接続上にある名前付きのジョブリストで、1 つの接続に任意の数のキューを持たせることができます。

<!-- When you dispatch a job without specifying a queue, it's pushed onto the connection's `default` queue. Using separate queues lets you prioritize work. For example, you may push urgent jobs onto a `high` queue and instruct your worker to process them first: -->
キューを指定せずにジョブをディスパッチすると、そのジョブは接続の `default` キューに追加されます。キューを分けることで、処理に優先順位を付けられます。たとえば、緊急のジョブを `high` キューに追加し、それらを先に処理するようワーカーに指示できます:

```shell
laravel queue:work --queue=high,default
```

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel uses the `database` queue connection and stores queued jobs in a `jobs` table on your default database connection. You can choose a different connection or customize the defaults through your environment variables: -->
Laravelはデフォルトで `database` キュー接続を使い、デフォルトのデータベース接続の `jobs` テーブルにジョブを保存します。環境変数で別の接続を選んだり、デフォルト値を変更したりできます。

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `QUEUE_CONNECTION` | The default connection | `database` |
| `DB_QUEUE_CONNECTION`, `DB_QUEUE_TABLE`, `DB_QUEUE` | The `database` connection's database connection, table, and default queue | The default database connection, `jobs`, and `default` |
| `REDIS_QUEUE_CONNECTION`, `REDIS_QUEUE` | The `redis` connection's Redis connection and default queue | `default` and `default` |
| `DB_QUEUE_FAILED_CONNECTION`, `DB_QUEUE_FAILED_TABLE` | Where [failed jobs](#failed-jobs) are stored | The default database connection and `failed_jobs` |
-->
| 変数 | 設定内容 | デフォルト |
| --- | --- | --- |
| `QUEUE_CONNECTION` | デフォルトの接続 | `database` |
| `DB_QUEUE_CONNECTION`, `DB_QUEUE_TABLE`, `DB_QUEUE` | `database`接続のデータベース接続、テーブル、デフォルトキュー | デフォルトのデータベース接続、`jobs`、`default` |
| `REDIS_QUEUE_CONNECTION`, `REDIS_QUEUE` | `redis`接続のRedis接続とデフォルトキュー | `default`と`default` |
| `DB_QUEUE_FAILED_CONNECTION`, `DB_QUEUE_FAILED_TABLE` | [failed jobs](#failed-jobs) の保存先 | デフォルトのデータベース接続と `failed_jobs` |

<!-- The [Amazon SQS](#amazon-sqs) and [Laravel Cloud](#laravel-cloud) connections have their own environment variables. -->
[Amazon SQS](#amazon-sqs) と [Laravel Cloud](#laravel-cloud) 接続には、それぞれ専用の環境変数があります。

<a name="queue-cache-store"></a>
<!-- ### Queue cache store -->
### Queue cache store

<!-- Laravel uses your default [cache store](cache.md) for worker signals, job error counts, unique job locks, and debounce state. If your application keeps a separate cache for each tenant, you may choose a shared store for queues without changing your application's default: -->
Laravelは、ワーカーシグナル、ジョブのエラー回数、一意ジョブのロック、デバウンス状態にデフォルトの[cache store](cache.md)を使用します。アプリケーションがテナントごとに個別のキャッシュを保持している場合は、アプリケーションのデフォルトを変更せずに、キュー用の共有ストアを選択できます。

```rust
laravel::Application::configure().with_services(|app| {
    app.queue().use_cache("redis");
});
```

<!-- Use the same store on every server that dispatches or processes jobs. If tenants share a store, include the tenant ID in `unique_id` and `debounce_id` when jobs should be independent across tenants. -->
ジョブをディスパッチまたは処理するすべてのサーバで同じストアを使用してください。テナントがストアを共有している場合、ジョブをテナント間で独立させるには、`unique_id`と`debounce_id`にテナントIDを含めてください。

<a name="drivers"></a>
<!-- ### Drivers -->
### Drivers

<!-- Laravel includes several built-in queue drivers: -->
Laravelには複数のキュードライバが組み込まれています。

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
| ドライバー | 動作 |
| --- | --- |
| `database` | [database connections](database.md)のいずれかにある[table](#the-jobs-table)にジョブを保存します |
| `redis` | ジョブを[Redis](#redis)に保存します。`redis`機能が必要です |
| `sqs` | ジョブを[Amazon SQS](#amazon-sqs)キューにプッシュします。`sqs`フィーチャーが必要です |
| `cloud` | ジョブを[Laravel Cloud's managed queues](#laravel-cloud)にプッシュします。`sqs`フィーチャーが必要です |
| `sync` | 現在のプロセスで各ジョブを即座に実行し、ディスパッチ時に発生したエラーを返します |
| `discard` | ディスパッチされたジョブを実行せずに破棄します |

<!-- The `sync` driver is useful during local development when you don't want to run a separate worker, and Laravel uses it by default in tests. To disable queued work entirely, set `QUEUE_CONNECTION=discard`. -->
`sync` ドライバは別のワーカーを動かしたくないローカル開発に便利で、Laravelはテストでもデフォルトで使用します。キュー処理を完全に無効にするには `QUEUE_CONNECTION=discard` を設定してください。

<a name="the-jobs-table"></a>
<!-- ### The jobs table -->
### The jobs table

<!-- The `database` driver stores queued jobs in a `jobs` table and moves permanently [failed jobs](#failed-jobs) to a `failed_jobs` table so you can inspect and retry them later. New applications create both tables, along with the [job batch](#job-batches) tables, in their `create_jobs_table` migration, which holds only the `queue::tables!` macro: -->
`database` ドライバはジョブを `jobs` テーブルに保存し、恒久的に失敗した [failed jobs](#failed-jobs) を `failed_jobs` テーブルへ移して、後から確認・再試行できるようにします。新しいアプリケーションでは、`queue::tables!` マクロだけを含む `create_jobs_table` マイグレーションで、両テーブルと [job batch](#job-batches) テーブルを作成します。

```rust
// database/migrations/0001_01_01_000002_create_jobs_table.rs
laravel::queue::tables!();
```

<!-- Run your migrations before dispatching jobs: -->
ジョブをディスパッチする前にマイグレーションを実行してください。

```shell
laravel migrate
```

<!-- If you customize `DB_QUEUE_TABLE` or `DB_QUEUE_FAILED_TABLE`, replace the macro with the migration it stands for and change the table names to match: -->
`DB_QUEUE_TABLE`または`DB_QUEUE_FAILED_TABLE`をカスタマイズする場合は、マクロをそのマクロが表すマイグレーションに置き換え、それに合わせてテーブル名を変更してください。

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
使用するキュードライバにかかわらず、恒久的に失敗したジョブは `failed_jobs` に記録されます。ただし [Laravel Cloud](#laravel-cloud) では、マネージドキューが失敗したジョブをLaravel Cloudダッシュボードに保存し、そこで確認、再試行、削除できます。保存せずに破棄する場合は、[your queue configuration](#defining-your-own-connections) で `queue.failed` を `FailedJobs::Discard` に設定してください。

```rust
use laravel::config::queue::FailedJobs;

queue.failed = FailedJobs::Discard;
```

<a name="redis"></a>
<!-- ### Redis -->
### Redis

<!-- To store queued jobs in Redis, enable Laravel's `redis` Cargo feature: -->
キューに入れられたジョブを Redis に保存するには、Laravel の Cargo フィーチャー `redis` を有効にします。

```shell
cargo add laravel-rust --features redis
```

<!-- Then configure a [Redis connection](redis.md) and set `QUEUE_CONNECTION=redis` in your `.env` file. -->
次に、[Redis connection](redis.md) を設定し、`.env` ファイルで `QUEUE_CONNECTION=redis` を設定します。

<!-- Store queued jobs in a separate Redis database from your [cache](cache.md), since flushing the cache clears every key in that database. By default, the `default` Redis connection uses database 0 and the `cache` connection uses database 1. If your `REDIS_URL` specifies a database number, both connections share it, so you should configure a dedicated Redis connection for queues. Because Laravel does not prefix queue keys, separate applications should use their own Redis servers. -->
キャッシュの消去はそのデータベースの全キーを削除するため、ジョブは [cache](cache.md) とは別のRedisデータベースに保存してください。デフォルトでは `default` Redis接続がデータベース0、`cache` 接続がデータベース1を使います。`REDIS_URL` でデータベース番号を指定すると両接続が共有するため、キュー専用のRedis接続を設定する必要があります。Laravelはキューキーにプレフィックスを付けないため、アプリケーションごとに独自のRedisサーバーを使用してください。

<a name="blocking"></a>
<!-- #### Blocking -->
#### Blocking

<!-- By default, an idle worker sleeps for `--sleep` seconds before polling for new jobs. With `block_for`, the worker instead blocks on Redis for up to that duration and claims a job the moment one is pushed. Configure `block_for` in [your queue configuration](#defining-your-own-connections): -->
デフォルトでは、待機中のワーカーは新しいジョブをポーリングする前に `--sleep` 秒待ちます。`block_for` を使うと、その時間までRedis上でブロックし、ジョブが追加された瞬間に取得します。[your queue configuration](#defining-your-own-connections) で `block_for` を設定してください。

```rust
use laravel::config::queue::RedisQueue;

queue.add_connection("redis", RedisQueue::from_env(env).block_for(5.seconds()));
```

<!-- `block_for` is not supported on a Redis Cluster. -->
Redis Clusterでは `block_for` はサポートされません。

<a name="amazon-sqs"></a>
<!-- ### Amazon SQS -->
### Amazon SQS

<!-- To use [Amazon SQS](https://aws.amazon.com/sqs/) for your queues, enable Laravel's `sqs` Cargo feature: -->
キューに [Amazon SQS](https://aws.amazon.com/sqs/) を使用するには、Laravel の Cargo フィーチャー `sqs` を有効にします。

```shell
cargo add laravel-rust --features sqs
```

<!-- Then set `QUEUE_CONNECTION=sqs` in your `.env` file. You can configure the `sqs` connection using these environment variables: -->
次に、`.env` ファイルで `QUEUE_CONNECTION=sqs` を設定します。以下の環境変数を使用して、`sqs` 接続を設定できます。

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
| 変数 | 説明 | デフォルト |
| --- | --- | --- |
| `SQS_REGION` | キューの AWS リージョン | `AWS_DEFAULT_REGION`、次に AWS SDK が検出したリージョン（例：`AWS_REGION`） |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | AWS 認証情報 | コンテナの IAM ロールなど、AWS SDK によって解決された認証情報 |
| `SQS_PREFIX` | キューのベース URL（`https://sqs.us-east-1.amazonaws.com/123456789012`） | 各キューの URL を名前で検索 |
| `SQS_SUFFIX` | すべてのキュー名に追加するサフィックス（`-production` など） | なし |
| `SQS_QUEUE` | 接続のデフォルトキュー | `default` |
| `AWS_ENDPOINT_URL_SQS` | カスタム SQS エンドポイント（ローカルエミュレータなど） | そのリージョンの AWS エンドポイント |
| `SQS_OVERFLOW_ENABLED`, `SQS_OVERFLOW_STORE` | SQS の制限を超えるペイロードをキャッシュストアに保存 | オフ、デフォルトのキャッシュストアを使用 |

<!-- Each queue name maps directly to an SQS queue. With the prefix and suffix above, the `emails` queue resolves to `https://sqs.us-east-1.amazonaws.com/123456789012/emails-production`. Because Laravel does not create SQS queues automatically, create them in AWS first. To enable long polling so idle workers wait for new jobs efficiently, configure each queue's receive message wait time in AWS up to 20 seconds. -->
各キュー名は SQS キューに直接対応します。上記のプレフィックスとサフィックスを使用すると、`emails` キューは `https://sqs.us-east-1.amazonaws.com/123456789012/emails-production` に解決されます。Laravel は SQS キューを自動的に作成しないため、事前に AWS で作成してください。ロングポーリングを有効にして、待機中のワーカーが新しいジョブを効率的に待てるようにするには、AWS で各キューのメッセージ受信待機時間を最大 20 秒に設定してください。

<!-- You may dispatch jobs with delays longer than SQS's 15-minute limit; Laravel holds them until they are due. Because failed jobs from SQS are written to the [`failed_jobs` table](#the-jobs-table), the `sqs` driver requires a database feature unless you discard failed jobs. -->
SQSの15分制限を超える遅延でジョブをディスパッチできます。Laravelは実行時刻まで保持します。SQSの失敗したジョブは [`failed_jobs` table](#the-jobs-table) に記録するため、失敗したジョブを破棄する場合を除き、`sqs` ドライバにはデータベースのフィーチャーが必要です。

<a name="fifo-queues"></a>
<!-- #### FIFO queues -->
#### FIFO queues

<!-- Any queue name ending in `.fifo` is treated as an SQS FIFO queue, processing jobs within each message group one at a time in dispatch order. When `SQS_SUFFIX` is set, Laravel inserts it before `.fifo`, so `orders.fifo` becomes `orders-production.fifo`. Use `on_group` to assign a message group; jobs dispatched without one share a single group: -->
名前が `.fifo` で終わるキューはSQS FIFOキューとして扱い、各メッセージグループ内でディスパッチ順に1つずつジョブを処理します。`SQS_SUFFIX` が設定されるとLaravelは `.fifo` の前へ挿入するため、`orders.fifo` は `orders-production.fifo` になります。`on_group` でメッセージグループを割り当ててください。指定しないジョブは1つのグループを共有します。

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
SQS FIFOキューは、重複排除IDが過去5分以内にディスパッチされた別のジョブと一致するジョブを破棄します。デフォルトではLaravelがディスパッチごとに一意のIDを生成するため、重複したディスパッチも個別に実行されます。重複を排除するには独自の `deduplication_id` を渡してください。

```rust
ShipOrder { order_id }
    .dispatch()
    .on_queue("orders.fifo")
    .deduplication_id(format!("ship-order-{order_id}"))
    .await?;
```

<!-- SQS FIFO queues do not support per-message delays, so dispatch delayed jobs to a standard queue. -->
SQS FIFOキューはメッセージごとの遅延をサポートしないため、遅延ジョブは標準キューへディスパッチしてください。

<a name="large-payloads"></a>
<!-- #### Large payloads -->
#### Large payloads

<!-- SQS messages are limited to 1 MiB, and dispatching a larger job returns an error. To support larger payloads, set `SQS_OVERFLOW_ENABLED=true`. Oversized payloads are then stored in your [cache](cache.md) store while the SQS message carries only the cache key. Set `SQS_OVERFLOW_STORE` to choose a specific store, or omit it to use your default store. Make sure you use a shared cache store like `database` or `redis` so all workers can read the payload. -->
SQS メッセージは 1 MiB に制限されており、それより大きいジョブをディスパッチするとエラーが返されます。より大きなペイロードをサポートするには、`SQS_OVERFLOW_ENABLED=true` を設定してください。これにより、サイズ制限を超えるペイロードは [cache](cache.md) ストアに保存され、SQS メッセージにはキャッシュキーのみが含まれます。特定のストアを選択するには `SQS_OVERFLOW_STORE` を設定し、デフォルトのストアを使用するには省略してください。すべてのワーカーがペイロードを読み取れるように、必ず `database` や `redis` などの共有キャッシュストアを使用してください。

<a name="laravel-cloud"></a>
<!-- ### Laravel Cloud -->
### Laravel Cloud

<!-- On [Laravel Cloud](https://cloud.laravel.com), managed queues provide fully managed, auto-scaling queue infrastructure with zero AWS setup. Because managed queues scale automatically to absorb sudden bursts of jobs, you don't need to provision SQS queues, manage IAM credentials, or size queue servers yourself. Applications with managed queues receive a preconfigured `cloud` connection automatically; enable the `sqs` feature and set `QUEUE_CONNECTION=cloud` to use it as your default connection. -->
[Laravel Cloud](https://cloud.laravel.com) のマネージドキューは、AWS設定なしで完全マネージドかつ自動スケーリングするキュー基盤を提供します。ジョブの急増に合わせて自動拡張するため、SQSキューの準備、IAM認証情報の管理、キューサーバーの容量設計は不要です。利用するアプリケーションには設定済みの `cloud` 接続が自動提供されます。デフォルト接続にするには `sqs` フィーチャーを有効にし、`QUEUE_CONNECTION=cloud` を設定してください。

<!-- Managed queues are backed by SQS, so they support all [`sqs` driver](#amazon-sqs) features, including [FIFO queues](#fifo-queues) and [large payloads](#large-payloads). You can enable payload overflow from Laravel Cloud's queue settings or with `CLOUD_QUEUE_OVERFLOW_ENABLED` and `CLOUD_QUEUE_OVERFLOW_STORE`. The Laravel Cloud dashboard tracks each job's progress and stores permanently failed jobs instead of writing them to your `failed_jobs` table, allowing you to inspect, retry, or delete failed jobs directly from the dashboard. -->
マネージドキューはSQSを基盤とするため、[FIFO queues](#fifo-queues) や [large payloads](#large-payloads) を含む [`sqs` driver](#amazon-sqs) の全機能をサポートします。Laravel Cloudのキュー設定、または `CLOUD_QUEUE_OVERFLOW_ENABLED` と `CLOUD_QUEUE_OVERFLOW_STORE` で超過ペイロードの処理を有効化できます。ダッシュボードは各ジョブの進行を追跡し、恒久的に失敗したジョブを `failed_jobs` テーブルの代わりに保存するため、その場で確認、再試行、削除できます。

<a name="defining-your-own-connections"></a>
<!-- ### Defining your own connections -->
### Defining your own connections

<!-- When you need an additional connection (for example, a `reports` connection that stores its jobs in a `report_jobs` table on the `reporting` database connection), create a `src/config/queue.rs` [configuration file](configuration.md#config-files). Start from `Queue::from_env` to inherit the default connections and add your own. Multiple connections may share the same driver with different settings: -->
追加の接続が必要な場合（たとえば、`reporting` データベース接続の `report_jobs` テーブルにジョブを保存する `reports` 接続）、`src/config/queue.rs` [configuration file](configuration.md#config-files) を作成してください。`Queue::from_env` を起点としてデフォルトの接続を継承し、独自の接続を追加します。複数の接続で、設定を変えて同じドライバーを共有できます。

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
続いてファイルを `src/config/mod.rs` に追加します。

```rust
mod queue;
```

<!-- You may then dispatch jobs to the connection by name, as [Connections, queues, and delays](#connections-queues-and-delays) shows. -->
その後、[Connections, queues, and delays](#connections-queues-and-delays) のように、接続名を指定してジョブをディスパッチできます。

<a name="creating-jobs"></a>
<!-- ## Creating jobs -->
## Creating jobs

<!-- A job is a struct that derives `Queueable`, paired with a `#[job]` impl containing its `handle` method. You can place jobs in any module (like `src/jobs/`); Laravel discovers them automatically, so there is nothing to register. -->
ジョブは `Queueable` を derive する構造体で、`handle` メソッドを含む `#[job]` impl と対になります。ジョブは任意のモジュール（`src/jobs/` など）に配置できます。Laravel が自動的に検出するため、登録する必要はありません。

<!-- For example, consider a podcast publishing application that processes each uploaded episode before publishing it. This job receives a podcast's ID and loads the `Podcast` model when it runs: -->
たとえば、アップロードされた各エピソードを公開前に処理するポッドキャスト公開アプリケーションを考えてみましょう。このジョブはポッドキャストの ID を受け取り、実行時に `Podcast` モデルを読み込みます。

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
キューのジョブはワーカーが実行するまでシリアライズされるため、データベース接続や開いたファイルハンドルではなく、通常のデータや [models](#models-in-jobs) を持たせてください。

<!-- `handle` consumes `self` and returns `()` or `laravel::Result<()>`. Alongside `self`, it may accept [services](container.md) via `Inject<T>`, [config sections](configuration.md#your-own-config-sections) via `Section<T>`, and the current [`&Attempt`](#inside-a-job) in any order: -->
`handle` は `self` を消費し、`()` または `laravel::Result<()>` を返します。`self` に加え、`Inject<T>` 経由の [services](container.md)、`Section<T>` 経由の [config sections](configuration.md#your-own-config-sections)、現在の [`&Attempt`](#inside-a-job) を任意の順序で受け取れます。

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
各ジョブは新しい [application context](context.md) で実行されるため、HTTPリクエストやセッションはありませんが、`config`、`resolve`、URL生成、`once` などのヘルパは利用できます。Laravelはディスパッチ時の有効なテナントなどの [context values](context.md#adding-to-the-context) をジョブの実行コンテキストへ引き継ぎます。

<a name="models-in-jobs"></a>
<!-- ### Models in jobs -->
### Models in jobs

<!-- Instead of storing an ID and loading the record yourself, a job may store models directly as fields. When dispatched, Laravel serializes only each model's primary key. Before `handle` runs, the worker reloads the model from the database so your job always works with fresh data: -->
IDを保存して自分でレコードを取得する代わりに、ジョブのフィールドへモデルを直接保持できます。ディスパッチ時にLaravelは各モデルの主キーだけをシリアライズします。`handle` の実行前にワーカーがデータベースからモデルを再取得するため、常に最新のデータで処理できます。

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
ディスパッチ時にはモデルを直接渡してください（`ProcessPodcast { podcast }.dispatch().await?`）。`Option<Podcast>` フィールドと `Vec<Podcast>` フィールドもキーを保存し、ジョブの実行時にモデルを再読み込みします。リレーションはシリアライズされないため、`handle` が必要とするリレーションは、たとえば `self.podcast.load(Podcast::episodes).await?` のように読み込んでください。

<!-- If a model's row no longer exists when the job runs, the worker deletes the job without running it. For example, there's no reason to process a podcast that its author has since deleted, and retrying the job couldn't bring the record back anyway. The worker logs each job it deletes this way at the `info` level, naming the missing model and its keys, and the [`JobProcessed`](#events) event for the job reports the `MissingModels` outcome. For a `Vec<Podcast>` field, the worker leaves out the deleted records and runs the job with the remaining models. -->
ジョブの実行時にモデルの行がすでに存在しない場合、ワーカーはジョブを実行せずに削除します。たとえば、その後に作成者が削除したポッドキャストを処理する理由はなく、ジョブを再試行してもレコードは復元できません。ワーカーは、このように削除した各ジョブについて、存在しないモデルとそのキーを明記して `info` レベルでログに記録し、そのジョブの [`JobProcessed`](#events) イベントは `MissingModels` という結果を報告します。`Vec<Podcast>` フィールドの場合、ワーカーは削除されたレコードを除外し、残りのモデルでジョブを実行します。

<!-- When the deleted job is part of a [chain](#job-chains), the rest of the chain doesn't run, and the [chain's `catch` callback](#chain-failures) isn't called, since no job failed. In a [batch](#job-batches), the job and the rest of its chain count as skipped, so the batch can still finish and run its `then` callbacks. -->
削除されたジョブが [chain](#job-chains) の一部である場合、チェーンの残りは実行されず、失敗したジョブがないため [chain's `catch` callback](#chain-failures) も呼び出されません。[batch](#job-batches) では、そのジョブとチェーンの残りはスキップされたものとして扱われるため、バッチは引き続き完了して `then` コールバックを実行できます。

<!-- If a deleted record means something went wrong (for example, a payment job whose invoice should never disappear, or a chain that must undo its earlier steps in `catch`), add `fail_when_missing_models` to fail the job permanently with a `MissingModels` error instead: -->
レコードが削除されたことが何らかの問題を意味する場合（たとえば、請求書が決して消えてはならない支払いジョブや、`catch`でそれまでのステップを取り消す必要があるチェーンなど）、`fail_when_missing_models`を追加すると、代わりに`MissingModels`エラーでジョブを永続的に失敗させることができます。

```rust
#[job(fail_when_missing_models)]
impl ChargeInvoice {
    // ...
}
```

<!-- Even when using `fail_when_missing_models`, the failed job's `failed` hook does not run, since the worker can't load the job's models to pass to it. -->
`fail_when_missing_models` を使っていても、渡すモデルをワーカーが読み込めないため、失敗したジョブの `failed` フックは実行されません。

<a name="job-names"></a>
<!-- ### Job names -->
### Job names

<!-- Laravel records each job's name in the queue payload and resolves the job type by that name when a worker executes it. By default, the name is the type's module path (`app::jobs::ProcessPodcast`). If you rename or move the struct, jobs already sitting on the queue will fail to resolve. To keep a job's identifier stable across refactors, assign an explicit name: -->
Laravelは各ジョブの名前をキューのペイロードに記録し、ワーカーがジョブを実行するときにその名前でジョブの型を解決します。デフォルトの名前は、その型のモジュールパス（`app::jobs::ProcessPodcast`）です。構造体の名前を変更したり移動したりすると、すでにキューに入っているジョブの型を解決できなくなります。リファクタリングを行ってもジョブの識別子が変わらないようにするには、明示的な名前を割り当てます。

```rust
#[job(name = "podcasts.process")]
impl ProcessPodcast {
    // ...
}
```

<!-- Jobs already on the queue retain the fields they were serialized with. When adding a new field, annotate it with `#[serde(default)]` so previously queued jobs still deserialize. When renaming a field, preserve the previous name with `#[serde(alias = "...")]`: -->
キューにあるジョブはシリアライズ時のフィールドを保持します。フィールド追加時は `#[serde(default)]` を付け、以前のジョブもデシリアライズできるようにしてください。名前変更時は `#[serde(alias = "...")]` で以前の名前を保持します。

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
ジョブ構造体にモデルフィールドを追加して `#[serde(default)]` を使う場合、モデル自体にはデフォルト値がないため、`Option` または `Vec` で包んでください。

<a name="dispatching-jobs"></a>
<!-- ## Dispatching jobs -->
## Dispatching jobs

<!-- Once you've defined a job, dispatch it by calling the `dispatch` method generated by `#[job]` and awaiting it. By default, awaiting pushes the job onto your default queue connection. This handler creates a podcast and queues it for background processing: -->
ジョブを定義したら、`#[job]` が生成する `dispatch` メソッドを呼び出してawaitします。デフォルトではawaitによりデフォルトのキュー接続へ追加します。次のハンドラーはポッドキャストを作成し、バックグラウンド処理のためキューへ入れます。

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
`dispatch`をawaitすると、ジョブがプッシュされた場合（またはデータベーストランザクションのコミット待ちになった場合）は、`attempt.id()`と[failed jobs](#failed-jobs)コマンドで表示されるIDと一致する`Some(JobId)`が返されます。[unique job](#unique-jobs)がすでにロックを保持している場合は、`None`が返されます。ジョブはルートハンドラ、コンソールコマンド、スケジュールされたタスク、イベントリスナ、または他のジョブからディスパッチできます。

<a name="connections-queues-and-delays"></a>
<!-- ### Connections, queues, and delays -->
### Connections, queues, and delays

<!-- Before awaiting a dispatch, you can specify a connection, choose a queue, or delay when the job becomes available: -->
ディスパッチをawaitする前に、接続やキューを指定したり、実行可能になる時刻を遅らせたりできます。

```rust
ProcessPodcast { podcast }
    .dispatch()
    .on_connection("redis")
    .on_queue("podcasts")
    .delay(10.minutes())
    .await?;
```

<!-- `delay` accepts a duration span, a `Timestamp`, or a `ZonedDateTime`. The `sync` connection ignores delays and runs the job immediately. -->
`delay`は、期間を表すスパン、`Timestamp`、または`ZonedDateTime`を受け取ります。`sync`接続は遅延を無視し、ジョブを即座に実行します。

<!-- To route every dispatch of a job to a specific queue by default, set the [`queue` option](#job-options) on the job itself (`#[job(queue = "podcasts")]`). Calling `on_queue` at dispatch time overrides that default. -->
ジョブのディスパッチ先をデフォルトで常に特定のキューにするには、ジョブ自体に[`queue` option](#job-options)を設定します（`#[job(queue = "podcasts")]`）。ディスパッチ時に`on_queue`を呼び出すと、そのデフォルト設定が上書きされます。

<a name="database-transactions"></a>
<!-- ### Database transactions -->
### Database transactions

<!-- When you dispatch a job inside a [database transaction](database.md#transactions), Laravel waits until the transaction commits before pushing the job onto the queue, and discards it if the transaction rolls back. This ensures a worker never attempts to process a job before its database records are visible: -->
[database transaction](database.md#transactions) 内でディスパッチすると、Laravelはコミットまで待ってからキューに入れ、ロールバック時には破棄します。これにより、レコードが見える前にワーカーが処理することを防ぎます。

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
トランザクション内の `dispatch` はすぐに `JobId` を返し、コミット後にジョブを追加します。コミット後の追加が失敗すると、[after-commit work](database.md#after-commit-work-from-business-logic) のとおり、変更はコミットされたまま `db::transaction` がエラーを返します。その場合はトランザクションではなく、ジョブのディスパッチを再試行してください。

<!-- [Events](events.md#database-transactions) dispatched inside a transaction also wait until the transaction commits before running. -->
トランザクション内でディスパッチした [Events](events.md#database-transactions) もコミットまで実行を待ちます。

<a name="synchronous-dispatching"></a>
<!-- ### Synchronous dispatching -->
### Synchronous dispatching

<!-- If you want to execute a job immediately within the current process instead of pushing it to a queue, call `dispatch_sync`: -->
キューに入れず現在のプロセスで直ちに実行するには、`dispatch_sync` を呼び出します。

```rust
ProcessPodcast { podcast }.dispatch_sync().await?;
```

<!-- The job runs through its normal lifecycle, and `dispatch_sync` returns any error produced by `handle`. Unlike `dispatch`, it executes immediately even inside an open database transaction, so the job sees uncommitted writes from that transaction. -->
通常のライフサイクルでジョブを実行し、`dispatch_sync` は `handle` のエラーを返します。`dispatch` とは異なり、開いたトランザクション内でも即座に実行するため、そのトランザクションの未コミットの書き込みが見えます。

<a name="dispatching-jobs-in-bulk"></a>
<!-- ### Dispatching jobs in bulk -->
### Dispatching jobs in bulk

<!-- To enqueue many jobs at once, pass them to `queue::bulk`. Laravel sends them in as few backend requests as possible rather than pushing each job individually: -->
複数のジョブを一度にキューへ入れるには `queue::bulk` に渡します。Laravelは個別に追加する代わりに、可能な限り少ないバックエンドリクエストで送信します。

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
`queue::bulk`は、単一のジョブ、同じ型のジョブのイテレータ、または異なる型のジョブのタプルを受け取り、`Vec<Option<JobId>>`を順番に返します。ロックが保持されているためにスキップされたユニークジョブには、`None`が返されます。プッシュが途中で失敗した場合、バッチ内の先行するジョブはすでにキューに入っている可能性があります。ジョブのグループをまとめて追跡したり、完了時にコールバックを実行したりする必要がある場合は、代わりに[job batch](#job-batches)を使用してください。

<a name="unique-jobs"></a>
<!-- ### Unique jobs -->
### Unique jobs

<!-- Sometimes you want to ensure that only one instance of a job is on the queue at any given time. Add `unique` to the `#[job]` attribute to prevent duplicate dispatches while an existing instance is waiting or running: -->
キュー内にあるジョブのインスタンスを常に1つだけにしたい場合があります。既存のインスタンスが待機中または実行中の間、重複したディスパッチを防ぐには、`#[job]`属性に`unique`を追加します。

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
`UpdateSearchIndex`がキュー内にあるか実行中の間、Laravelはすべての接続とキューにわたって追加のディスパッチを通知せずに無視します。ジョブが完了するか、最終的に失敗すると、ロックは自動的に解放されます。

<!--
> [!WARNING]
> Unique jobs rely on [atomic cache locks](cache.md#atomic-locks), so all dispatchers and workers must share the same [queue cache store](#queue-cache-store), such as `database` or `redis`.
-->
> [!WARNING]
> 一意ジョブは[atomic cache locks](cache.md#atomic-locks)に依存するため、すべてのディスパッチャとワーカーで`database`や`redis`などの同じ[queue cache store](#queue-cache-store)を共有する必要があります。

<a name="unique-id-and-lock-duration"></a>
<!-- #### Unique ID and lock duration -->
#### Unique ID and lock duration

<!-- By default, uniqueness applies to the job type as a whole. If you want to allow concurrent jobs for different records (for example, updating search indexes for different products at the same time), define a `unique_id` method returning any type that implements `Display`. You can also pass `unique_for` instead of `unique` to cap how long the lock is held: -->
デフォルトでは、一意性はジョブの型全体に適用されます。異なるレコードに対するジョブの同時実行を許可したい場合（たとえば、異なる商品の検索インデックスを同時に更新する場合）は、`Display`を実装する任意の型を返す`unique_id`メソッドを定義します。また、`unique`の代わりに`unique_for`を渡して、ロックの保持時間に上限を設けることもできます。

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
`unique_for = 1.hours()`を指定すると、Laravelはジョブが完了するか、最終的に失敗するか、1時間が経過するまで、同じ商品に対する重複したディスパッチを無視します。この時間には遅延とリトライも含まれます。ロックの有効期間を設定すると、失われたジョブやクリアされたジョブがロックを無期限に保持することも防げます。

<!-- Jobs dispatched inside a [chain](#job-chains) release their lock before the next job in the chain is dispatched; if the next job's lock is already held, the remainder of the chain is skipped. Jobs in [batches](#job-batches) and direct `dispatch_sync` calls bypass uniqueness. If you want to keep the *latest* dispatch rather than the first, use a [debounced job](#debounced-jobs) instead. -->
[chain](#job-chains)内でディスパッチされたジョブは、チェーン内の次のジョブがディスパッチされる前にロックを解放します。次のジョブのロックがすでに保持されている場合、チェーンの残りはスキップされます。[batches](#job-batches)内のジョブと直接の`dispatch_sync`呼び出しは、一意性の制約を適用しません。最初ではなく*最新の*ディスパッチを保持したい場合は、代わりに[debounced job](#debounced-jobs)を使用してください。

<a name="debounced-jobs"></a>
<!-- ### Debounced jobs -->
### Debounced jobs

<!-- When a job may be dispatched repeatedly in quick succession, you may only want the latest dispatch to execute. For example, if a post is edited three times in a few seconds, its search index only needs to be updated once. Configure `debounce_for` on `#[job]` and implement `debounce_id` to group dispatches that should supersede each other: -->
短時間で繰り返しディスパッチされるジョブでは、最後のものだけを実行したい場合があります。たとえば数秒で投稿を3回編集しても、検索インデックスの更新は1回で十分です。`#[job]` に `debounce_for` を設定し、`debounce_id` を実装して互いを置き換えるディスパッチをまとめます。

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
各ディスパッチは実行可能になるまで30秒待ちます。順番が来た時点で同じ投稿の新しいディスパッチが待機中なら、ワーカーが破棄します。`debounce_id` は `Display` を実装する任意の型を返せます。省略すると、その型の全ディスパッチが以前のものを置き換えます。

<!-- If edits arrive continuously, each dispatch would reset the window indefinitely. To cap the total delay, set `max_wait`. Once the oldest pending dispatch reaches that age, the next dispatch runs immediately: -->
編集が続くと、ディスパッチのたびに待機時間が無期限にリセットされます。合計遅延を制限するには `max_wait` を設定します。最古の待機中ディスパッチがその時間に達すると、次のディスパッチを直ちに実行します。

```rust
#[job(debounce_for = 30.seconds(), max_wait = 2.minutes())]
```

<!-- Laravel tracks debounce state in your [queue cache store](#queue-cache-store), so make sure you use a shared store such as `database` or `redis`. Because the `sync` connection executes jobs immediately, it does not debounce dispatches. -->
Laravelは[queue cache store](#queue-cache-store)でデバウンス状態を追跡するため、`database`や`redis`などの共有ストアを使用してください。`sync`接続はジョブを即座に実行するため、ディスパッチをデバウンスしません。

<a name="job-options"></a>
<!-- ## Retries and timeouts -->
## Retries and timeouts

<!-- By default, a job that returns an error or panics is attempted once and not retried. You can configure retries, backoff delays, and execution timeouts on `#[job]`: -->
デフォルトでは、エラーを返したりパニックしたりしたジョブは1回だけ試行し、再試行しません。`#[job]` で再試行、バックオフ、タイムアウトを設定できます。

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
これらのオプションを指定すると、失敗したジョブは2回目の試行まで10秒、3回目の試行まで1分待機し、その後は永続的に失敗します。`backoff`がリストの場合、各要素が対応する再試行までの待機時間を設定し、それ以降の再試行には最後の待機時間が繰り返し適用されます。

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
| オプション | 説明 | デフォルト |
| --- | --- | --- |
| `queue = "podcasts"` | ディスパッチ時に`on_queue`が指定されていない場合のデフォルトキュー | 接続のデフォルトキュー |
| `tries = 3` | キューへの戻しを含む最大試行回数 | `1` |
| `backoff = 30.seconds()` | 再試行までの待機時間、または`[10.seconds(), 1.minutes()]`のようなリスト | 遅延なし |
| `timeout = 2.minutes()` | 1回の試行の最大実行時間 | 60秒 |
| `retry_for = 1.hours()` | `tries`に代わる、ディスパッチ後にジョブを再試行できる時間枠 | 制限なし |
| `max_errors = 3` | [stopping retries](#limiting-errors)までの最大失敗回数 | `tries`に従う |
| `unique`、`unique_for` | [unique jobs](#unique-jobs)の重複したディスパッチを無視する | 重複を受け付ける |
| `debounce_for`、`max_wait` | [debounced jobs](#debounced-jobs)の重複排除時間枠 | デバウンスなし |
| `name = "podcasts.process"` | キューのペイロードに保存される安定した[job name](#job-names) | 型のパス |
| `fail_when_missing_models` | モデルの行がない場合（[a model row is missing](#models-in-jobs)）にジョブを失敗させる | ジョブを削除する |

<!-- Job options are attached to the job type, so updating them applies to jobs already sitting on the queue once you deploy the new code. -->
ジョブのオプションは型に紐付くため、新しいコードをデプロイするとキュー内の既存ジョブにも変更が適用されます。

<!-- When a job exceeds its `timeout`, the worker cancels it at its next `.await` point and fails the attempt with a `JobTimedOut` error. Because Rust futures can only be cancelled at `.await` points, move CPU-bound or blocking work into [`task::spawn_blocking`](tasks.md#blocking-work). -->
ジョブが `timeout` を超えると、ワーカーは次の `.await` でキャンセルし、`JobTimedOut` エラーで試行を失敗させます。RustのFutureは `.await` 地点でのみキャンセル可能なため、CPU負荷の高い処理やブロッキング処理は [`task::spawn_blocking`](tasks.md#blocking-work) へ移してください。

<!-- When an attempt fails and the job will be retried, the worker logs the error as a warning. Once a job fails permanently, the worker records it in the [failed jobs table](#failed-jobs), invokes its [`failed` hook](#handling-failures), and reports the error through your [error handler](errors.md#reporting-errors). A job with a `retry_for` fails permanently as soon as its window would end before its next attempt, and the failed job keeps that attempt's error. -->
試行が失敗して再試行する場合、ワーカーは警告として記録します。恒久的に失敗すると [failed jobs table](#failed-jobs) に保存し、[`failed` hook](#handling-failures) を呼び、[error handler](errors.md#reporting-errors) で報告します。`retry_for` のあるジョブは、次の試行より先に期間が終わることになった時点で恒久的に失敗し、その試行のエラーを保持します。

<a name="limiting-errors"></a>
<!-- ### Limiting errors -->
### Limiting errors

<!-- A job that [releases itself](#releasing-deleting-and-failing) repeatedly (like one waiting on an external rate limit) may need many attempts while still failing quickly if unexpected errors occur. Pair `retry_for` with `max_errors` so the job can keep releasing within the time window while failing permanently after a set number of errors: -->
繰り返し[releases itself](#releasing-deleting-and-failing)するジョブ（外部のレート制限の解除を待つジョブなど）では、多くの試行が必要になる一方で、予期しないエラーが発生した場合には速やかに失敗させる必要があります。`retry_for`と`max_errors`を組み合わせると、指定した時間内はジョブのリリースを繰り返しながら、エラーが一定回数に達した時点で永続的に失敗させることができます。

```rust
#[job(retry_for = 1.hours(), max_errors = 3)]
impl SyncContacts {
    // ...
}
```

<!-- Workers track error counts in your [queue cache store](#queue-cache-store), so use a shared store like `database` or `redis`. -->
ワーカーは[queue cache store](#queue-cache-store)でエラー回数を追跡するため、`database`や`redis`などの共有ストアを使用してください。

<a name="inside-a-job"></a>
<!-- ## Inside a job -->
## Inside a job

<!-- A job's `handle` method may accept an `&Attempt` to inspect the current execution. `number()` returns the 1-based attempt count, and `id()` returns the job's `JobId`: -->
ジョブの `handle` は現在の実行状態を確認するために `&Attempt` を受け取れます。`number()` は1から始まる試行回数、`id()` は `JobId` を返します。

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
`name()`、`connection()`、`queue()` で現在のジョブのメタデータも確認できます。

<a name="releasing-deleting-and-failing"></a>
<!-- ### Releasing, deleting, and failing -->
### Releasing, deleting, and failing

<!-- `Attempt` also lets a job control its own lifecycle. For example, this job deletes itself if its podcast was archived, and releases itself back onto the queue if the audio upload is still in progress: -->
`Attempt` によりジョブ自身のライフサイクルも制御できます。たとえば次のジョブは、ポッドキャストがアーカイブ済みなら自分を削除し、音声のアップロード中ならキューに戻ります。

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
- `release(delay)` は指定の遅延後に再実行するようジョブをキューに戻します。これも `tries` に数えるため、頻繁に戻すジョブでは [Limiting errors](#limiting-errors) のように `retry_for` を使用してください。
- `delete()` は再試行せずキューからジョブを削除します。
- `fail(error)` は再試行せずジョブを恒久的に失敗させます。

<!-- These instructions take effect when `handle` returns `Ok(())`. If `handle` returns an error, the attempt fails even if you called `release`. The one exception is a [rate limit](rate-limiting.md#outside-a-request) error: returning `TooManyAttempts` automatically releases the job back onto the queue until the rate limit allows it to run. -->
これらの指示は `handle` が `Ok(())` を返すときに適用されます。`handle` がエラーを返すと `release` を呼んでいても失敗します。唯一の例外は [rate limit](rate-limiting.md#outside-a-request) エラーです。`TooManyAttempts` を返すと、制限が実行を許すまで自動的にキューへ戻します。

<a name="handling-failures"></a>
<!-- ### Handling failures -->
### Handling failures

<!-- When a job fails permanently, you may want to notify the user or clean up partial work. Add an async `failed` method alongside `handle` that accepts `&laravel::Error` along with any of the same injected arguments `handle` accepts: -->
恒久的な失敗時には、ユーザーへの通知や途中の処理の後片付けが必要な場合があります。`handle` の隣に非同期の `failed` メソッドを追加してください。`&laravel::Error` と、`handle` と同じ注入引数を受け取れます。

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
`failed` は保存ペイロードからデシリアライズし、モデルフィールドを再取得した新しいインスタンスを受け取るため、`handle` 中のメモリ上の変更は引き継ぎません。

<a name="job-middleware"></a>
<!-- ## Job middleware -->
## Job middleware

<!-- When multiple jobs share the same guard or rate-limiting logic, such as staying within a mail provider's sending limit or skipping unverified users, extract it into job middleware instead of repeating it in every `handle` method. To stop a job from overlapping with itself, build a middleware around a [cache lock](cache.md#atomic-locks). -->
メールプロバイダの送信制限や未確認ユーザーのスキップなど、複数ジョブで同じガードやレート制限を使う場合は、各 `handle` に繰り返さずジョブミドルウェアへ切り出してください。ジョブ同士の重複実行を防ぐには、[cache lock](cache.md#atomic-locks) を使ったミドルウェアを作ります。

<a name="defining-middleware"></a>
<!-- ### Defining middleware -->
### Defining middleware

<!-- Job middleware is an async function annotated with `#[middleware]` from `laravel::queue`. It receives `next` representing the remainder of the pipeline and returns `laravel::Result<()>`. For example, this middleware [rate limits](rate-limiting.md#outside-a-request) mail jobs to 14 per second across all workers, releasing any job over the limit back onto the queue until capacity is available: -->
ジョブミドルウェアは、`laravel::queue` の `#[middleware]` を付けた非同期関数です。残りのパイプラインを表す `next` を受け取り、`laravel::Result<()>` を返します。次の例は全ワーカーのメールジョブを毎秒14件に [rate limits](rate-limiting.md#outside-a-request) し、超過したジョブを空きができるまでキューへ戻します。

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
`next.run()`はパイプラインの残りを実行してその結果を返すため、ジョブミドルウェアで`handle`の前後にコードを実行したり、その実行を完全にスキップしたりできます。ミドルウェア関数は、`next`の前に、`handle`が受け取る任意の注入パラメータを受け取ることができます。これには、ジョブをリリース、削除、または失敗させるための`&Attempt`も含まれます。

<!-- To pass data from the job into a middleware function (like a user ID), declare those parameters after `next`. Parameters before `next` are injected by Laravel, while parameters after `next` become arguments you pass when [assigning the middleware to a job](#assigning-middleware-to-jobs), for example `skip_unverified_users(self.user_id)`. For example, this middleware deletes the job when the user has not verified their email address: -->
ジョブからミドルウェア関数にデータ（ユーザーIDなど）を渡すには、それらのパラメータを`next`の後に宣言します。`next`より前のパラメータはLaravelによって注入され、`next`より後のパラメータは、[assigning the middleware to a job](#assigning-middleware-to-jobs)際に渡す引数になります（例：`skip_unverified_users(self.user_id)`）。たとえば、次のミドルウェアは、ユーザーがメールアドレスを確認していない場合にジョブを削除します。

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
ミドルウェアはジョブが返すエラーを捕捉することもできます。次の例では `handle` が失敗したとき、試行を失敗させる代わりにキューへ戻します。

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
ジョブにミドルウェアを付けるには、`#[job]` implへ `&self` を受けて単一のミドルウェアまたはタプルを返す `middleware` メソッドを追加します。ジョブ固有のパラメータは順番に渡してください。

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
ミドルウェアは列挙順に実行するため、ここでは最初の `skip_unverified_users` が `mail_rate_limit` を包み、その内側で `handle` を実行します。

<!-- To apply a middleware only when a condition is met, wrap it in an `Option`; Laravel skips any `None` entries: -->
条件を満たす場合だけ適用するには `Option` で包みます。Laravelは `None` の要素をスキップします。

```rust
fn middleware(&self) -> impl IntoMiddleware {
    (
        skip_unverified_users(self.user_id),
        self.retry_errors.then_some(release_on_error),
    )
}
```

<!-- To share a set of middleware across multiple jobs, return a `MiddlewareGroup` from a helper function and return it from each job's `middleware` method: -->
複数ジョブでミドルウェアを共有するには、ヘルパ関数から `MiddlewareGroup` を返し、各ジョブの `middleware` メソッドでそれを返します。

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
ジョブの [`timeout`](#job-options) はミドルウェアと `handle` を合わせた全体に適用されます。ミドルウェアは `sync` 接続や [test attempts](#testing-a-job) を含め、ジョブが実行されるすべての場所で動作します。

<a name="job-chains"></a>
<!-- ## Job chains -->
## Job chains

<!-- Job chaining lets you specify a sequence of jobs that run one after another. Each job is dispatched only after the previous job succeeds; if any job fails, the remaining jobs in the chain will not run. Pass the jobs to `queue::chain` as a tuple and await it: -->
ジョブチェーンでは、順番に実行するジョブを指定できます。各ジョブは直前の成功後にのみディスパッチされ、いずれかが失敗すると残りは実行されません。タプルとして `queue::chain` に渡してawaitしてください。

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
`queue::chain` は単一ジョブや同じ型のジョブのイテレータも受け取ります。動的に構築するときは `then` で追加できます。

```rust
let mut chain = queue::chain(ProcessPodcast { podcast: podcast.clone() });

if !podcast.transcribed {
    chain = chain.then(TranscribePodcast { podcast_id: podcast.id });
}

chain.then(ReleasePodcast { podcast_id: podcast.id }).await?;
```

<!-- Each job retains its configured [options](#job-options), so it is retried on its own before the chain continues. A job that [releases itself](#releasing-deleting-and-failing) pauses the chain until it succeeds, while a job that deletes itself lets the chain continue. A job deleted because [a model's row is gone](#models-in-jobs) ends the chain without running subsequent jobs. -->
各ジョブは設定された [options](#job-options) を保持し、チェーンが進む前に個別に再試行します。[releases itself](#releasing-deleting-and-failing) するジョブは成功までチェーンを止めますが、自分を削除したジョブは続行させます。[a model's row is gone](#models-in-jobs) により削除された場合は、後続を実行せずチェーンを終了します。

<!-- By default, each job in the chain uses its own connection and queue. To send every job in the chain to the same connection or queue, call `on_connection` and `on_queue`. Calling `delay` delays the first job in the chain: -->
デフォルトでは各ジョブが自身の接続とキューを使います。すべて同じ接続やキューへ送るには `on_connection` と `on_queue` を呼び出します。`delay` は最初のジョブを遅延させます。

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
> チェーン内の各ジョブは冪等になるように設計してください。ジョブが成功しても、ワーカーがチェーン内の次のジョブをキューに追加できなかった場合、ワーカーは完了したジョブを再試行します。

<a name="adding-jobs-to-the-chain"></a>
<!-- ### Adding jobs to the chain -->
### Adding jobs to the chain

<!-- A running job can add more jobs to its active chain through [`&Attempt`](#inside-a-job). `prepend_to_chain` inserts one or more jobs to run immediately next, while `append_to_chain` adds them to the end of the chain: -->
実行中のジョブは [`&Attempt`](#inside-a-job) を通して自身のチェーンへジョブを追加できます。`prepend_to_chain` は直後に実行する1つ以上のジョブを挿入し、`append_to_chain` は末尾に追加します。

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
どちらも単一ジョブ、異なる型のタプル、同じ型のイテレータを受け取ります。`prepend_to_chain` に複数渡すと、残りのチェーンより前に列挙順で実行します。追加したジョブは現在のジョブが成功するか自分を削除した場合だけキューへ入ります。現在のジョブがチェーン外なら、新しいチェーンを開始します。

<a name="chain-failures"></a>
<!-- ### Chain failures -->
### Chain failures

<!-- When a job in a chain fails permanently, the remaining jobs do not run. To react to a chain failure, register a callback with `catch`: -->
チェーンのジョブが恒久的に失敗すると、残りは実行されません。失敗に対応するには `catch` でコールバックを登録します。

```rust
queue::chain((
    ProcessPodcast { podcast: podcast.clone() },
    OptimizePodcast { podcast_id: podcast.id },
))
.catch(PodcastFailed { podcast_id: podcast.id })
.await?;
```

<!-- Like a job, a callback is a struct deriving `Queueable` so Laravel can store it alongside the chain. Annotate its `impl` with `#[callback]` and implement an async `catch` method that receives the failing error: -->
コールバックもジョブと同様、Laravelがチェーンと保存できるよう `Queueable` をderiveする構造体です。`impl` に `#[callback]` を付け、失敗したエラーを受け取る非同期の `catch` メソッドを実装してください。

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
ワーカーは失敗したジョブの [`failed` hook](#handling-failures) より先に `catch` を即座に呼びます。コールバックはインライン実行で再試行されず、返されたエラーはエラーハンドラーへ報告します。モデルの行が削除されている場合はスキップしますが、`#[callback]` に `fail_when_missing_models` を付ければ `MissingModels` エラーを報告します。長時間かかる、または再試行が必要な後処理は、コールバックからジョブをディスパッチしてください。

<!-- If you later [retry the failed job](#failed-jobs) and it succeeds, the chain resumes with the remaining jobs. -->
後で [retry the failed job](#failed-jobs) により再試行して成功すると、残りのジョブからチェーンを再開します。

<a name="job-batches"></a>
<!-- ## Job batches -->
## Job batches

<!-- Laravel's job batching lets you execute a group of jobs in parallel and then run callbacks once the entire batch has completed. For example, if a user uploads a CSV file of 300 contacts, you can split the import into three jobs of 100 rows each, process them concurrently across your workers, and mark the import complete once all three finish. -->
Laravelのジョブバッチはグループを並列実行し、全体の完了後にコールバックを実行します。たとえば連絡先300件のCSVをアップロードした場合、100行ずつ3ジョブへ分割してワーカーで同時処理し、すべて終わったらインポートを完了にできます。

<!-- Pass the jobs to `queue::batch` and await it. Here, `ImportCsv` is a job that imports a slice of rows: -->
ジョブを `queue::batch` に渡してawaitします。ここで `ImportCsv` は一部の行をインポートするジョブです。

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
`queue::batch` は同じ型のイテレータ、または異なる型のタプルを受け取ります。awaitすると全ジョブをディスパッチし、[inspect its progress](#inspecting-batches) で進捗を確認するための `BatchId` を返します。完了順序は任意です。全ジョブを特定の接続とキューに送るには、`on_connection` と `on_queue` を呼び出します。

<a name="the-batches-tables"></a>
<!-- ### The batches tables -->
### The batches tables

<!-- Laravel tracks batch progress in two database tables, `job_batches` and `job_batch_jobs`. Your application's `create_jobs_table` migration creates them alongside the [jobs table](#the-jobs-table), so run your migrations before dispatching your first batch. -->
Laravelは `job_batches` と `job_batch_jobs` の2テーブルで進捗を追跡します。`create_jobs_table` マイグレーションが [jobs table](#the-jobs-table) と一緒に作成するため、最初のディスパッチ前に実行してください。

<!-- Batch records are stored on your default database connection regardless of which queue driver runs the jobs. -->
バッチのレコードは、ジョブを実行するキュードライバにかかわらずデフォルトのデータベース接続へ保存します。

<a name="batch-callbacks"></a>
<!-- ### Batch callbacks -->
### Batch callbacks

<!-- You can register [callbacks](#chain-failures) for three points in a batch's lifecycle. The worker invokes the matching method on your callback: -->
バッチのライフサイクルの3つの時点に [callbacks](#chain-failures) を登録できます。ワーカーが該当メソッドを呼び出します。

<!--
| Method | Invoked when | Optional arguments |
| --- | --- | --- |
| `then` | Every job in the batch succeeds | `&Batch` |
| `catch` | The first job in the batch fails permanently | `&Batch` and `&laravel::Error` |
| `finally` | Every job has finished, whether it succeeded, failed, or was skipped | `&Batch` |
-->
| メソッド | 呼び出されるタイミング | オプションの引数 |
| --- | --- | --- |
| `then` | バッチ内のすべてのジョブが成功したとき | `&Batch` |
| `catch` | バッチ内で最初のジョブが恒久的に失敗したとき | `&Batch` と `&laravel::Error` |
| `finally` | 成功、失敗、スキップのいずれであっても、すべてのジョブが終了したとき | `&Batch` |

<!-- For example, this callback marks the `Import` model complete or records the failure reason: -->
たとえば次のコールバックは `Import` モデルを完了にするか、失敗理由を記録します。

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
`&Batch` パラメータは、コールバックの実行時点でのバッチの状態を反映します。`then`、`catch`、`finally` を複数回呼び出して、追加のコールバックを登録できます。

<!-- For a single-purpose callback, you can annotate an async function with `#[callback]` instead. Owned parameters like `import_id` are stored with the batch, while framework parameters like `&Batch` are injected when it runs: -->
単一の目的を持つコールバックでは、代わりに非同期関数に `#[callback]` を付けることができます。`import_id` のような所有権を持つパラメータはバッチとともに保存され、`&Batch` のようなフレームワークのパラメータはコールバックの実行時に注入されます。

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
バッチには [job chains](#job-chains) を含められます。各チェーン内部は順次実行しつつ、バッチ内のほかの項目とは並列実行します。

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
バッチをチェーンの1ステップにもできます。バッチの全ジョブが終了すると、チェーンが進みます。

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
バッチがキャンセルされると（たとえば、バッチ内のジョブのいずれかが失敗した場合）、外側のチェーンも停止します。

<a name="adding-jobs-and-cancelling-batches"></a>
<!-- ### Adding jobs and cancelling batches -->
### Adding jobs and cancelling batches

<!-- A job inside a batch can dynamically add more jobs to its batch through [`&Attempt`](#inside-a-job). For a large import, your handler can dispatch a single starter job that splits the file in the background rather than building thousands of jobs during the HTTP request: -->
バッチ内のジョブは [`&Attempt`](#inside-a-job) で動的にジョブを追加できます。大規模なインポートでは、HTTPリクエスト中に数千件を構築せず、バックグラウンドでファイルを分割する開始ジョブを1つディスパッチできます。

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
追加したジョブもすべて完了するまでバッチは開いたままです。内部からキャンセルするには `attempt.cancel_batch()` を呼びます。残りの待機ジョブをスキップし、`then` コールバックも実行しません。外部では `queue::cancel_batch(batch_id).await?` を使用します。

<a name="inspecting-batches"></a>
<!-- ### Inspecting batches -->
### Inspecting batches

<!-- Use `queue::find_batch` to look up a batch by ID and report its progress. It returns `None` if no matching batch exists: -->
`queue::find_batch` でIDから検索して進捗を報告できます。該当バッチがなければ `None` を返します。

```rust
use laravel::prelude::*;
use laravel::queue::{self, Batch, BatchId};

pub async fn show(Params(batch_id): Params<BatchId>) -> laravel::Result<Json<Batch>> {
    let batch = queue::find_batch(batch_id).await?.or_abort(404)?;

    Ok(Json(batch))
}
```

<!-- `Batch` implements `Serialize`, so you can return it directly as JSON. It provides `progress` as a percentage from 0 to 100, along with `total_jobs`, `pending_jobs`, `failed_jobs`, `is_finished`, and `is_cancelled`. -->
`Batch` は `Serialize` を実装するため、そのままJSONで返せます。`progress` を0から100の割合として提供し、`total_jobs`、`pending_jobs`、`failed_jobs`、`is_finished`、`is_cancelled` も持ちます。

<a name="batch-failures"></a>
<!-- ### Batch failures -->
### Batch failures

<!-- By default, when any job in a batch fails permanently, Laravel cancels the batch, invokes its `catch` callbacks, and skips the remaining jobs. To keep processing remaining jobs even if some fail, call `allow_failures`: -->
デフォルトでは、いずれかのジョブが恒久的に失敗するとバッチをキャンセルし、`catch` を呼んで残りをスキップします。一部が失敗しても処理を続けるには `allow_failures` を呼びます。

```rust
queue::batch(jobs).allow_failures().catch(ImportFinished { import_id }).await?;
```

<!-- With `allow_failures`, `catch` callbacks run on the first failure, while `then` callbacks run only after every failed job has been retried and succeeded. You can retry all failed jobs in a batch with `queue:retry-batch`. Batches without `allow_failures` are cancelled on their first failure and cannot be retried this way: -->
`allow_failures` では最初の失敗で `catch` を実行し、失敗した全ジョブの再試行が成功してから `then` を実行します。`queue:retry-batch` で失敗したジョブをまとめて再試行できます。`allow_failures` がないバッチは最初の失敗でキャンセルされるため、この方法では再試行できません。

```shell
laravel queue:retry-batch 0199f3c2-5b8d-7f3e-9a16-2d4b8e0c7f53
```

<!-- A retried job may add new jobs to a finished batch or resume its chain. In that case, the batch stays open until those jobs finish and then runs its `finally` callbacks again, so write `finally` callbacks to be idempotent. -->
再試行したジョブは完了済みバッチに追加したりチェーンを再開したりできます。その場合、追加ジョブの完了まで開いた状態を保ち、その後 `finally` を再実行するため、`finally` コールバックは冪等にしてください。

<a name="pruning-batches"></a>
<!-- ### Pruning batches -->
### Pruning batches

<!-- Completed batch records stay in the database until you prune them. `queue:prune-batches` removes batches that finished more than 24 hours ago. Pass `--hours` to keep them longer, and [schedule](scheduling.md) the command daily in `src/console/mod.rs`: -->
完了したレコードは削除するまで残ります。`queue:prune-batches` は完了から24時間を超えたバッチを削除します。長く保持するには `--hours` を指定し、`src/console/mod.rs` で毎日 [schedule](scheduling.md) してください。

```rust
use laravel::schedule::{self, Schedule};

#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    schedule.command("queue:prune-batches --hours=48").daily();
}
```

<!-- Pass `--unfinished=N` to also prune unfinished batches older than `N` hours, or `--cancelled=N` for cancelled batches. Only prune unfinished batches you no longer plan to retry, since their callbacks will never run once deleted. -->
`--unfinished=N` は `N` 時間を超える未完了バッチも削除し、`--cancelled=N` はキャンセル済みを削除します。削除後はコールバックが実行されないため、再試行する予定がない未完了バッチだけを削除してください。

<a name="running-the-worker"></a>
<!-- ## Running the worker -->
## Running the worker

<!-- Start a queue worker with the `queue:work` command to begin processing queued jobs: -->
`queue:work` でワーカーを起動すると、キュー内のジョブの処理を開始します。

```shell
laravel queue:work
```

<!-- The worker runs continuously until you stop it, printing each job's name without the leading `app::`, its outcome, and its duration: -->
ワーカーは停止するまで動作し、先頭の `app::` を除いたジョブ名、結果、所要時間を出力します。

```text
◆ jobs::ProcessPodcast  412.4ms
▲ jobs::SendInvoice retrying  18.2ms
  the payment service timed out
```

<!-- Because workers are long-lived processes, they continue running the compiled binary they started with until restarted. During local development, you can use `npm run dev` instead of managing a separate worker terminal. It starts your web server, queue worker, and Vite dev server together, automatically rebuilding and restarting both the server and worker whenever your Rust code or `.env` file changes: -->
ワーカーは長時間動作するプロセスで、再起動するまで起動時のバイナリを使い続けます。ローカルでは別ターミナルで管理せず `npm run dev` を使えます。Webサーバー、キューワーカー、Vite開発サーバーをまとめて起動し、Rustコードや `.env` の変更時にサーバーとワーカーを自動で再ビルド・再起動します。

```shell
npm run dev
```

<a name="worker-options"></a>
<!-- ### Worker options -->
### Worker options

<!-- By default, the worker processes the default queue on your default connection. You can pass a specific connection name or list multiple queues in priority order. When listing multiple queues, the worker drains higher-priority queues before pulling from lower-priority ones: -->
デフォルトではデフォルト接続のデフォルトキューを処理します。特定の接続名や優先順のキュー一覧を渡せます。複数の場合は、優先度の高いキューを空にしてから低いキューを処理します。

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
| オプション | 説明 | デフォルト |
| --- | --- | --- |
| `[connection]` | 処理するキュー接続 | デフォルトの接続 |
| `--queue=high,default` | 処理するキュー（優先順位順） | 接続のデフォルトキュー |
| `--concurrency=4` | 同時に処理するジョブの数 | `1` |
| `--sleep=3` | 利用可能なジョブがない場合に、再度ポーリングするまで待機する秒数 | `3` |
| `--max-jobs=1000` | 指定した数のジョブを処理した後に終了 | 制限なし |
| `--max-time=3600` | 指定された秒数だけ実行した後に終了する | 制限なし |
| `--stop-when-empty` | 監視対象のすべてのキューが空になったら終了する | オフ |

<!-- Before exiting, the worker finishes any jobs currently in flight. -->
ワーカーは終了する前に、現在実行中のジョブをすべて完了します。

<!-- Queue workers also run your application's [ticks](tasks.md#ticks) alongside the HTTP server. If a tick only applies to web requests (like flushing counters buffered by HTTP handlers), restrict it with `.when(|host| host.is_server())`. -->
キューワーカーも、HTTPサーバーと並行してアプリケーションの[ticks](tasks.md#ticks)を実行します。tickがウェブリクエストにのみ適用される場合（HTTPハンドラーでバッファリングされたカウンターのフラッシュなど）は、`.when(|host| host.is_server())`で実行を制限してください。

<a name="worker-concurrency"></a>
<!-- ### Worker concurrency -->
### Worker concurrency

<!-- To process multiple jobs concurrently within a single worker process, pass `--concurrency`: -->
1つのワーカープロセスで複数ジョブを同時処理するには `--concurrency` を渡します。

```shell
laravel queue:work --concurrency=8
```

<!-- Because concurrent jobs share one worker process, concurrency works best for I/O-bound jobs waiting on the network or database. Offload CPU-heavy or blocking work (like image processing) to [`task::spawn_blocking`](tasks.md#blocking-work) so it does not stall other jobs. You may also run multiple worker processes across one or more servers; each job is claimed by only one worker. -->
並行実行されるジョブは1つのワーカープロセスを共有するため、並行処理はネットワークやデータベースの応答を待つI/Oバウンドなジョブに最も適しています。CPU負荷の高い処理やブロッキング処理（画像処理など）は、他のジョブを停滞させないように[`task::spawn_blocking`](tasks.md#blocking-work)へオフロードしてください。1台以上のサーバーで複数のワーカープロセスを実行することもできます。各ジョブを取得するワーカーは1つだけです。

<a name="running-workers-in-production"></a>
<!-- ### Running workers in production -->
### Running workers in production

<!-- In production, run your queue workers under a process supervisor such as systemd or Supervisor so they restart automatically if they exit: -->
本番ではsystemdやSupervisorなどのプロセス管理ツールでワーカーを動かし、終了時に自動再起動させてください。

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
`SIGTERM` を受けると新しいジョブを取得せず、実行中の完了を待ちます。最終試行でタイムアウトしても `failed` フックを実行できるよう、管理ツールの停止タイムアウトを最長ジョブの `timeout` の2倍より長く設定してください。

<!-- If a worker is killed abruptly or its server crashes, another worker reclaims its in-flight jobs roughly a minute later. The interrupted run counts as one attempt. -->
ワーカーの強制終了やサーバークラッシュ時は、約1分後に別のワーカーが実行中だったジョブを再取得します。中断した実行は1回の試行として数えます。

<a name="laravel-cloud-workers"></a>
<!-- ### Running workers on Laravel Cloud -->
### Running workers on Laravel Cloud

<!-- When deploying to [Laravel Cloud](https://cloud.laravel.com) with [managed queues](#laravel-cloud), you don't need to configure systemd, Supervisor, or manually size worker clusters. Laravel Cloud continuously monitors your queues and scales worker concurrency automatically based on queue depth, job latency, and throughput. -->
[Laravel Cloud](https://cloud.laravel.com) の [managed queues](#laravel-cloud) でデプロイする場合、systemdやSupervisorの設定、ワーカークラスターの容量設計は不要です。Cloudがキューを監視し、滞留件数、遅延、スループットに応じて同時実行数を自動調整します。

<!-- During traffic spikes, Cloud spins up additional workers to drain backlogs before wait times build up. When your queues are idle, workers can scale down to zero so you aren't paying for idle compute between bursts. Workers also roll over automatically on every deployment, and the Laravel Cloud dashboard provides real-time visibility into queue depth, throughput, and failed jobs. -->
トラフィック急増時はワーカーを追加し、待ち時間が増える前に滞留を処理します。キューが空ならワーカーをゼロまで減らせるため、処理のない間の計算資源に料金がかかりません。デプロイごとに自動で置き換えられ、ダッシュボードで滞留件数、スループット、失敗ジョブをリアルタイムに確認できます。

<a name="restarting-workers"></a>
<!-- ### Restarting workers -->
### Restarting workers

<!-- Because workers keep running the binary they started with, restart them on every deploy. Running `queue:restart` signals all running workers to finish their current jobs and exit gracefully so your process supervisor can boot them with the new release: -->
ワーカーは起動時のバイナリを使い続けるため、デプロイごとに再起動してください。`queue:restart` は全ワーカーに現在のジョブを終えて正常終了するよう通知し、プロセス管理ツールが新しいリリースで起動できるようにします。

```shell
laravel queue:restart
```

<!-- Workers read restart signals from your [queue cache store](#queue-cache-store), so use a shared store like `database` or `redis`. -->
ワーカーは[queue cache store](#queue-cache-store)から再起動シグナルを読み取るため、`database`や`redis`などの共有ストアを使用してください。

<a name="pausing-queues"></a>
<!-- ### Pausing queues -->
### Pausing queues

<!-- To stop workers from claiming jobs from a specific queue without shutting the workers down (during maintenance, for example), pause the queue. Specify `connection:queue`, or pass only the queue name to target the default connection: -->
ワーカーをシャットダウンせずに、特定のキューからジョブを取得するのを停止するには（メンテナンス中など）、キューを一時停止します。`connection:queue`を指定するか、デフォルトの接続を対象にする場合はキュー名のみを渡してください。

```shell
laravel queue:pause database:emails
laravel queue:pause emails
```

<!-- Workers finish any jobs already running and leave new jobs on the paused queue untouched until you resume it with `queue:continue`: -->
ワーカーは実行中のジョブを完了し、`queue:continue` で再開するまで停止中のキューの新しいジョブに触れません。

```shell
laravel queue:continue database:emails
```

<!-- Pass `--all` to `queue:pause` or `queue:continue` to pause or resume every queue across all connections. Workers read pause and restart signals from the same [queue cache store](#queue-cache-store). -->
すべての接続のすべてのキューを一時停止または再開するには、`queue:pause`または`queue:continue`に`--all`を渡します。ワーカーは同じ[queue cache store](#queue-cache-store)から一時停止シグナルと再起動シグナルを読み取ります。

<a name="counting-jobs"></a>
<!-- ### Counting jobs -->
### Counting jobs

<!-- To monitor queue depth, call `sizes` on the queue manager (for example, from a scheduled health check that alerts you when a queue backs up): -->
キュー内のジョブ数を監視するには、キューマネージャーで`sizes`を呼び出します（たとえば、キューにジョブが滞留した際に通知する、定期実行のヘルスチェックから呼び出します）。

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
`pending` は実行可能、`delayed` は遅延待ち、`reserved` は処理中のジョブ数です。件数取得をサポートしないドライバでは `sizes` は `None` を返し、SQSの件数は概算です。

<a name="failed-jobs"></a>
<!-- ## Failed jobs -->
## Failed jobs

<!-- Things don't always go as planned. When a job fails permanently, Laravel records it in the `failed_jobs` table. Run `queue:failed` to inspect failed jobs, ordered with the most recent first: -->
すべてが計画どおり進むとは限りません。恒久的な失敗は `failed_jobs` に記録されます。`queue:failed` を実行すると、新しい順に確認できます。

```shell
laravel queue:failed
```

<a name="retrying-failed-jobs"></a>
<!-- ### Retrying failed jobs -->
### Retrying failed jobs

<!-- To retry a failed job, pass its ID to `queue:retry`, or pass `all` to retry every failed job. Retried jobs are pushed back onto their original connection and queue with a fresh attempt count: -->
再試行するには `queue:retry` にIDを、すべてなら `all` を渡します。試行回数をリセットし、元の接続とキューへ戻します。

```shell
laravel queue:retry 0199f3c2-5b8d-7f3e-9a16-2d4b8e0c7f53
laravel queue:retry all
```

<!-- When you retry a [unique job](#unique-jobs), Laravel takes a fresh lock. If another dispatch holds the lock, `queue:retry` leaves the failed job in place so you can retry it later. -->
[unique job](#unique-jobs)を再試行すると、Laravelは新たにロックを取得します。別のディスパッチがロックを保持している場合、`queue:retry`は失敗したジョブをそのまま残すため、後で再試行できます。

<a name="retrying-from-application-code"></a>
<!-- #### Retrying from application code -->
#### Retrying from application code

<!-- Sometimes you may want to retry a job without shell access. For example, an operations page might list failed imports beside a "Retry" button for your support team. In the button's handler, pass the job's ID to `queue::retry`, which returns `false` when no failed job has that ID, such as when a teammate has already retried it: -->
シェルにアクセスせずにジョブを再試行したい場合があります。例えば、運用ページに失敗したインポートの一覧を表示し、サポートチーム向けに「Retry」ボタンを設ける場合です。ボタンのハンドラでジョブの ID を `queue::retry` に渡します。チームメンバーがすでに再試行した場合など、その ID を持つ失敗ジョブが存在しない場合は、`false` が返されます。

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
一覧を作成するには、[query builder](queries.md)で `failed_jobs` テーブルをクエリします。`job_id` カラムには、`queue::retry` が受け取る ID が格納されています。

<!-- If the job can't be retried, `queue::retry` returns an error and leaves the failed job in place. This happens when another dispatch holds a unique job's lock, or when the job belongs to a cancelled [batch](#job-batches), which includes any batch without `allow_failures` once one of its jobs fails. -->
ジョブを再試行できない場合、`queue::retry` はエラーを返し、失敗ジョブをそのまま残します。これは、別のディスパッチがユニークジョブのロックを保持している場合、またはジョブがキャンセルされた[batch](#job-batches)に属している場合に発生します。後者には、`allow_failures` が指定されていないバッチで、そのジョブのいずれかが失敗した場合も含まれます。

<a name="deleting-failed-jobs"></a>
<!-- ### Deleting failed jobs -->
### Deleting failed jobs

<!-- To delete a single failed job, pass its ID to `queue:forget`. To clear the entire table, run `queue:flush`, or pass `--hours=48` to delete only jobs that failed more than 48 hours ago. You can schedule `queue:flush` to keep the table manageable: -->
失敗したジョブを1つ削除するには `queue:forget` にIDを渡します。全件削除は `queue:flush`、失敗から48時間を超えたものだけなら `--hours=48` を渡してください。テーブルを管理しやすく保つために `queue:flush` をスケジュールできます。

```shell
laravel queue:forget 0199f3c2-5b8d-7f3e-9a16-2d4b8e0c7f53
laravel queue:flush --hours=48
```

<!--
> [!NOTE]
> When using [Laravel Cloud managed queues](#laravel-cloud), permanently failed jobs are tracked in the Laravel Cloud dashboard rather than your database's `failed_jobs` table. You can inspect error details and payloads, retry individual or bulk failed jobs, and delete failed records directly from the dashboard without running CLI commands against your server.
-->
> [!NOTE]
> [Laravel Cloud managed queues](#laravel-cloud)を使用している場合、恒久的に失敗したジョブは、データベースの`failed_jobs`テーブルではなくLaravel Cloudダッシュボードで追跡されます。サーバーに対してCLIコマンドを実行しなくても、ダッシュボードから直接、エラーの詳細やペイロードの確認、失敗したジョブの個別または一括での再試行、失敗レコードの削除を行えます。

<a name="clearing-queues"></a>
<!-- ### Clearing queues -->
### Clearing queues

<!-- To delete all pending jobs from a queue, run `queue:clear`: -->
キューの待機ジョブをすべて削除するには `queue:clear` を実行します。

```shell
laravel queue:clear redis --queue=emails
```

<!-- Because clearing can't be undone, `queue:clear` asks for confirmation in production. Pass `--force` to skip the prompt. -->
クリアは元に戻せないため、`queue:clear`は本番環境で確認を求めます。確認をスキップするには、`--force`を渡します。

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- Workers dispatch [events](events.md) in `laravel::queue::events` as they process jobs. Listeners run in the job's context, inheriting any [context values](context.md) it was dispatched with or added during execution. -->
ワーカーは処理中に `laravel::queue::events` の [events](events.md) をディスパッチします。リスナはジョブのコンテキストで動き、ディスパッチ時や実行中に追加された [context values](context.md) を引き継ぎます。

<!-- Both `JobProcessed` and `JobFailed` include an `event.job` field of type `JobInfo` describing the job: `id`, `name`, `connection`, `queue`, and the 1-based `attempt` number. -->
`JobProcessed` と `JobFailed` はどちらも `JobInfo` 型の `event.job` を含み、`id`、`name`、`connection`、`queue`、1始まりの `attempt` 番号でジョブを表します。

<!-- `JobProcessed` fires after every attempt with `event.duration` and `event.outcome`, which is one of `Succeeded`, `Released`, `Deleted`, `Debounced`, `MissingModels`, `Retrying`, or `Failed`. For `Retrying` and `Failed` outcomes, and for `Released` when a rate limit releases the job, `event.error` is `Some` with the error. Otherwise, `event.error` is `None`. A job the worker deleted because [a model's row was deleted](#models-in-jobs) reports `MissingModels`, so you may count or alert on those jobs without failing them. For example, this listener logs a warning whenever a job takes longer than 30 seconds: -->
`JobProcessed`は各試行の後に発火し、`event.duration`と`event.outcome`を含みます。後者は`Succeeded`、`Released`、`Deleted`、`Debounced`、`MissingModels`、`Retrying`、`Failed`のいずれかです。結果が`Retrying`または`Failed`の場合、およびレート制限によってジョブがキューに戻されたときの`Released`の場合、`event.error`はエラーを含む`Some`になります。それ以外の場合、`event.error`は`None`になります。モデルの行が削除されたために（[a model's row was deleted](#models-in-jobs)）ワーカーが削除したジョブは`MissingModels`を報告するため、そのようなジョブを失敗させずにカウントしたり、アラートを出したりできます。たとえば、次のリスナはジョブに30秒を超える時間がかかるたびに警告をログに記録します。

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
`JobFailed` は恒久的な失敗で `failed` フック実行後に発生します。すでに [error handler](errors.md#reporting-errors) へ報告するため、独自の通知や指標が必要な場合に `JobFailed` を購読してください。`event.job` のほか、`is::<E>()` や `downcast_ref::<E>()` で調べられる `event.error` を提供します。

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
`event.error` で判定できる一般的なエラー型は次のとおりです。

<!--
| Error type | Cause |
| --- | --- |
| `laravel::queue::JobTimedOut` | The attempt exceeded the job's configured `timeout` |
| `laravel::queue::MissingModels` | A model field's database record was deleted before a job with `fail_when_missing_models` ran |
| `laravel::rate_limit::TooManyAttempts` | A rate-limited job could not run before its `retry_for` window expired |
| Application errors | Any error type returned from `handle` or passed to `attempt.fail(error)` |
-->
| エラーの種類 | 原因 |
| --- | --- |
| `laravel::queue::JobTimedOut` | 試行がジョブに設定された`timeout`を超えた |
| `laravel::queue::MissingModels` | `fail_when_missing_models` を持つジョブが実行される前に、モデルフィールドのデータベースレコードが削除された |
| `laravel::rate_limit::TooManyAttempts` | レート制限されたジョブが、`retry_for` の期間が終了するまでに実行できなかった |
| アプリケーションエラー | `handle`から返される、または`attempt.fail(error)`に渡される任意のエラー型 |

<!-- The `sync` connection and `dispatch_sync` do not dispatch these events. -->
`sync` 接続と `dispatch_sync` はこれらのイベントをディスパッチしません。

<a name="writing-a-driver"></a>
<!-- ## Writing a driver -->
## Writing a driver

<!-- Packages can support additional queue backends, such as Cloudflare Queues, by registering a custom driver. Implement `Driver` to push, reserve, and clear jobs, and `ReservedJob` to manage each reserved job's lease and completion. Laravel's worker handles retries, timeouts, and failed job recording automatically, renewing active reservations every `HEARTBEAT` against a `LEASE` duration so a driver only manages job storage and reservation. -->
パッケージはカスタムドライバを登録してCloudflare Queuesなどをサポートできます。`Driver` でジョブの追加・予約・消去、`ReservedJob` で予約のリースと完了を実装します。ワーカーが再試行、タイムアウト、失敗記録を自動処理し、`LEASE` 期間に対して `HEARTBEAT` ごとに予約を更新するため、ドライバは保存と予約だけを管理します。

<!-- Here is an example driver for Cloudflare Queues' HTTP pull API using Laravel's [HTTP client](http-client.md): -->
次はLaravelの [HTTP client](http-client.md) を使ったCloudflare Queues HTTP pull API用ドライバの例です。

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
予約の期限が切れて別のワーカーが取得した場合は、`renew`、`delete`、`release` から `Reservation::Lost` を返して現在のワーカーに操作を止めさせます。一括追加の `Driver::bulk`、`QueueSizes` 報告の `Driver::sizes`、バックエンド自身が失敗を記録する場合の `ReservedJob::fail` もオーバーライドできます。

<!-- Register your driver by name in a service provider's `register` method: -->
サービスプロバイダの `register` メソッドで名前を付けて登録してください。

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
続いて、そのドライバを参照する [custom connection](#defining-your-own-connections) を設定し、必要な独自設定を渡します。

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
> Laravel は、設定された接続ごとに初回使用時にドライバーファクトリーを一度呼び出し、そのインスタンスをアプリケーションの存続期間中キャッシュして、並行するリクエストとワーカー間で共有します。TCP プロトコルに基づくドライバーは、内部に接続プールまたは再接続機能を持つクライアントを保持する必要があります。一方、`laravel::http::client` に基づくドライバーは、Laravel のプールされた HTTP クライアントを自動的に共有します。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When testing code that dispatches jobs, you typically want to verify that the right job was queued without executing it, and then test the job's logic independently. -->
ディスパッチするコードのテストでは、実行せずに正しいジョブがキューへ入ったことを確認し、ロジックは個別にテストするのが一般的です。

<!-- In tests, Laravel routes all jobs to the `sync` connection by default, even when a job, chain, batch, or queued notification specifies another connection. Unless you fake the queue, dispatched jobs execute immediately. To test against a real queue backend, override `QUEUE_CONNECTION` in your test configuration. -->
テストではジョブ、チェーン、バッチ、キュー通知が別の接続を指定していても、デフォルトで全ジョブを `sync` 接続へ送ります。フェイクしなければ即座に実行します。実際のバックエンドでテストするには、テスト設定の `QUEUE_CONNECTION` を上書きしてください。

<a name="faking-the-queue"></a>
<!-- ### Faking the queue -->
### Faking the queue

<!-- Call `queue::fake()` to intercept dispatched jobs without pushing or executing them, then assert against the returned fake: -->
`queue::fake()` は追加も実行もせずディスパッチを捕捉します。返されたフェイクに対してアサーションを行います。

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
述語は、デシリアライズされたジョブとともに `id()`、`connection()`、`queue()`、`delay()` を受け取ります。`connection()` はディスパッチ時に要求された接続を反映し、`delay()` は期間を表す値と直接比較できます（`job.delay() == 10.minutes()`）。`assert_not_pushed::<T>()`、`assert_not_pushed_where`、`assert_nothing_pushed()` を使ってアサートすることもできます。

<!-- The fake respects database transactions and records jobs only after commit. It also round-trips each job through serialization so serialization bugs fail your test immediately. Model fields like `job.user` are preserved without relationships and do not require database access inside the predicate. -->
フェイクはデータベーストランザクションを尊重し、コミット後にのみジョブを記録します。また、各ジョブをシリアライズしてからデシリアライズするため、シリアライズのバグがあればテストは即座に失敗します。`job.user` のようなモデルフィールドはリレーションシップなしで保持され、述語内でデータベースにアクセスする必要はありません。

<!-- To fake only specific job types, or fake everything except certain jobs, chain `only` or `except`. Unfaked jobs dispatch normally: -->
特定のジョブ型のみをフェイクにする場合、または特定のジョブを除くすべてをフェイクにする場合は、`only` または `except` をチェーンします。フェイクにされていないジョブは通常どおりディスパッチされます:

```rust
let queue = queue::fake().only::<ProcessPodcast>();
let queue = queue::fake().except::<SendInvoice>();
```

<!-- The fake tracks [unique jobs](#unique-jobs) without taking locks in your application's cache. Dropping the handle removes the fake and its locks. -->
フェイクはアプリケーションのキャッシュでロックを取得せずに[unique jobs](#unique-jobs)を追跡します。ハンドルをドロップすると、フェイクとそのロックが削除されます。

<a name="testing-a-job"></a>
<!-- ### Testing a job -->
### Testing a job

<!-- To test a job's `handle` method directly, execute a single attempt with `app.job(..)` and assert on the outcome. For example, this test verifies that `ProcessPodcast` releases itself when the upload has not finished: -->
`handle` を直接テストするには `app.job(..)` で1回の試行を実行して結果を検証します。次のテストはアップロード未完了時に `ProcessPodcast` がキューへ戻ることを確認します。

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
ワーカーと同様に [middleware](#job-middleware) を通ります。`attempt(n)` で `attempt.number()` の回数を指定できます。結果は `assert_succeeded`、`assert_released`、`assert_released_after`、`assert_deleted`、`assert_failed`、`assert_failed_with::<E>()` で検証できます。1回だけ実行し、再試行や `failed` の呼び出しは行いません。

<a name="testing-chains"></a>
<!-- ### Testing chains -->
### Testing chains

<!-- The [queue fake](#faking-the-queue) records each chain alongside its first job. Use `assert_chained` with a tuple of job types to verify the chain's order: -->
[queue fake](#faking-the-queue) は先頭のジョブとともに各チェーンを記録します。型のタプルを渡して `assert_chained` で順序を検証します。

```rust
let queue = queue::fake();

app.post("/orders/42/ship").await.assert_redirect();

queue.assert_chained::<(ShipOrder, RecordShipment, UpdateInventory)>();
```

<!-- To inspect the payloads of subsequent jobs in the chain, call `chain().get::<T>(index)` inside `assert_pushed_where`: -->
後続ジョブのペイロードは、`assert_pushed_where` 内で `chain().get::<T>(index)` を呼んで調べます。

```rust
queue.assert_pushed_where::<ShipOrder>(|job| {
    job.chain().get::<RecordShipment>(0).is_some_and(|next| next.order_id == 42)
});
```

<!-- To test a job that [dynamically modifies its chain](#adding-jobs-to-the-chain), run it with [`app.job(..)`](#testing-a-job) and call `assert_chained` with a job type or tuple of job types: -->
[dynamically modifies its chain](#adding-jobs-to-the-chain) を行うジョブは、[`app.job(..)`](#testing-a-job) で実行し、型または型のタプルで `assert_chained` を呼んで検証します。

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
[queue fake](#faking-the-queue) はテーブルへ書かず、ジョブも実行せずにバッチを捕捉します。`assert_batched` で検証してください。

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
述語内では `then()`、`catch()`、`finally()`、`allows_failures()` も確認できます。バッチがないことは `queue.assert_nothing_batched()` で検証します。

<!-- When you want to assert on the jobs inside a batch without indexing into `batch.jobs()` or unwrapping chains by hand, use `assert_batched_job`, `assert_batched_job_times`, or `assert_batched_job_where`. These assertions search every dispatched batch and flatten any chains inside a batch: -->
`batch.jobs()`にインデックスでアクセスしたり、チェーンを手動で展開したりせずにバッチ内のジョブをアサートするには、`assert_batched_job`、`assert_batched_job_times`、または`assert_batched_job_where`を使用します。これらのアサーションはディスパッチされたすべてのバッチを検索し、バッチ内のチェーンをすべてフラット化します。

```rust
queue.assert_batched_job::<ImportCsv>();
queue.assert_batched_job_times::<ImportCsv>(3);

queue.assert_batched_job_where::<ImportCsv>(|job| job.rows == (1..=100));
```

<!-- You may also call `batched_jobs::<T>()` to retrieve every batched job of a type in dispatch order. -->
`batched_jobs::<T>()`を呼び出すと、指定した型のバッチ内のジョブをすべてディスパッチ順に取得することもできます。

<!-- Because the fake does not execute batch callbacks, you can test callbacks directly with `app.callback`. By default, the callback receives a synthetic single-job batch, which you can customize with `total_jobs`, `failed_jobs`, and related builders: -->
フェイクはコールバックを実行しないため、`app.callback` で直接テストできます。デフォルトでは1ジョブの合成バッチを受け取り、`total_jobs`、`failed_jobs` などのビルダで変更できます。

```rust
app.callback(ImportFinished { import_id: 7 }).total_jobs(3).then().await?;
```

<!-- To test a job that adds jobs to its batch or cancels it, execute it with `app.job(..).in_batch()` and assert with `added_to_batch()` or `assert_batch_cancelled()`: -->
バッチへ追加またはキャンセルするジョブは `app.job(..).in_batch()` で実行し、`added_to_batch()` または `assert_batch_cancelled()` で検証してください。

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
