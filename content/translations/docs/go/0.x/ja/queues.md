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
Web アプリケーションの開発では、アップロードしたポッドキャストの変換やメール一括送信など、ユーザーを待たせるには長すぎる処理があります。キューでジョブとして後回しにすれば、アプリケーションはすぐに応答し、別のワーカープロセスがバックグラウンドで処理します。

<!-- Laravel provides one queueing API across your database, Redis, Amazon SQS, and Laravel Cloud's managed queues, so your jobs need no changes when you move from one to another. Each job is a struct with a `Handle` method that runs when a worker started with `laravel queue:work` picks it up. -->
Laravel はデータベース、Redis、Amazon SQS、Laravel Cloud の管理キューに共通 API を提供するため、切り替え時にジョブの変更は不要です。ジョブは `Handle` を持つ構造体で、`laravel queue:work` で起動したワーカーが取得すると実行します。

<!-- For quick work that you can afford to lose in a crash, [`r.Background`](context.md#background-work) runs in the current process without a queue. Some features also queue their work for you: [mail](mail.md#queueing-mail) and [notifications](notifications.md#queueing-notifications) send from a worker when you call `Queue` in place of `Send`, and a [queued listener](events.md#queued-listeners) runs an event's listener on the queue. -->
クラッシュ時に失われてもよい短い処理は、[`r.Background`](context.md#background-work) でキューなしに現在のプロセスで実行できます。[mail](mail.md#queueing-mail) と [notifications](notifications.md#queueing-notifications) は `Send` の代わりに `Queue` を呼ぶとワーカーから送信し、[queued listener](events.md#queued-listeners) はイベントリスナをキュー上で実行します。

<a name="connections-and-queues"></a>
<!-- ### Connections and queues -->
### Connections and queues

<!-- Before you dispatch a job, it's important to know the difference between connections and queues. A connection is a backend that keeps jobs, like your database or a Redis server. A queue is a named list of jobs on a connection, and a connection may have any number of them. -->
ジョブをディスパッチする前に、接続とキューの違いを理解しておくことが重要です。接続とは、データベースやRedisサーバーのように、ジョブを保持するバックエンドです。キューとは、接続上にある名前付きのジョブのリストで、1つの接続に任意の数のキューを持たせることができます。

<!-- When you dispatch a job without specifying a queue, it's pushed onto the connection's `default` queue. Using separate queues lets you prioritize work. For example, you may push urgent jobs onto a `high` queue and instruct your worker to process them first: -->
キューを指定せずにジョブをディスパッチすると、その接続の`default`キューに追加されます。キューを分けることで、処理に優先順位を付けることができます。たとえば、緊急のジョブを`high`キューに追加し、それらを先に処理するようワーカーに指示できます:

```shell
laravel queue:work --queue=high,default
```

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel uses the `database` queue connection and stores queued jobs in a `jobs` table on your default database connection. An application without `DATABASE_URL` uses the `sync` connection instead, which runs each job as soon as it's dispatched. You may choose a different connection or customize the defaults through your environment variables: -->
デフォルトは `database` 接続で、標準のデータベース接続の `jobs` テーブルへ保存します。`DATABASE_URL` がなければ、ディスパッチ直後に実行する `sync` を使います。環境変数で接続やデフォルト値を変更できます。

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `QUEUE_CONNECTION` | The default connection | `database`, or `sync` without a database |
| `QUEUE_CACHE_STORE` | The cache store for worker signals, job error counts, unique job locks, and debounce state | The default cache store |
| `DB_QUEUE_CONNECTION`, `DB_QUEUE_TABLE`, `DB_QUEUE` | The `database` connection's [database connection](database.md#using-more-than-one-database), table, and default queue | The default database, `jobs`, and `default` |
| `REDIS_QUEUE_CONNECTION`, `REDIS_QUEUE` | The `redis` connection's Redis connection and default queue | `default` and `default` |
| `DB_QUEUE_FAILED_CONNECTION`, `DB_QUEUE_FAILED_TABLE` | Where [failed jobs](#failed-jobs) are stored | The default database and `failed_jobs` |
-->
| 変数 | 設定内容 | デフォルト |
| --- | --- | --- |
| `QUEUE_CONNECTION` | デフォルトの接続 | `database`。データベースがない場合は`sync` |
| `QUEUE_CACHE_STORE` | ワーカーのシグナル、ジョブのエラー回数、一意なジョブのロック、デバウンスの状態に使用するキャッシュストア | デフォルトのキャッシュストア |
| `DB_QUEUE_CONNECTION`, `DB_QUEUE_TABLE`, `DB_QUEUE` | `database`接続の[database connection](database.md#using-more-than-one-database)、テーブル、デフォルトのキュー | デフォルトのデータベース、`jobs`、`default` |
| `REDIS_QUEUE_CONNECTION`, `REDIS_QUEUE` | `redis`接続のRedis接続とデフォルトのキュー | `default`と`default` |
| `DB_QUEUE_FAILED_CONNECTION`, `DB_QUEUE_FAILED_TABLE` | [failed jobs](#failed-jobs)の保存先 | デフォルトのデータベースと`failed_jobs` |

<!-- The [Amazon SQS](#amazon-sqs) and [Laravel Cloud](#laravel-cloud) connections have their own environment variables. -->
[Amazon SQS](#amazon-sqs) と [Laravel Cloud](#laravel-cloud) にはそれぞれ専用の環境変数があります。

<a name="drivers"></a>
<!-- ### Drivers -->
### Drivers

<!-- Laravel includes several built-in queue drivers: -->
Laravel には次のキュードライバが組み込まれています。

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
| ドライバー | 動作 |
| --- | --- |
| `database` | [database connections](database.md)のいずれかの[table](#the-jobs-table)にジョブを保存します |
| `redis` | ジョブを[Redis](#redis)に保存します |
| `sqs` | ジョブを[Amazon SQS](#amazon-sqs)キューにプッシュします |
| `cloud` | ジョブを[Laravel Cloud's managed queues](#laravel-cloud)にプッシュします |
| `sync` | 各ジョブをディスパッチするとすぐに現在のプロセスで実行し、そのエラーをディスパッチから返します |
| `discard` | ディスパッチされたジョブを実行せずに破棄します |

<!-- The `sync` driver is useful during local development when you don't want to run a separate worker, and Laravel uses it by default in tests. To turn queued work off entirely, set `QUEUE_CONNECTION=discard`. -->
`sync` はローカル開発で別ワーカーを起動したくない場合に便利で、テストでもデフォルトです。キュー処理を完全に無効にするには `QUEUE_CONNECTION=discard` を設定します。

<a name="the-jobs-table"></a>
<!-- ### The jobs table -->
### The jobs table

<!-- The `database` driver stores queued jobs in a `jobs` table and moves permanently [failed jobs](#failed-jobs) to a `failed_jobs` table, so you can inspect and retry them later. Your application's `create_jobs_table` migration creates these tables and the [batch tables](#the-batches-tables) using `queue.CreateTables(ctx)`, so run your migrations before dispatching jobs: -->
`database` は待機ジョブを `jobs` に保存し、最終的な [failed jobs](#failed-jobs) を `failed_jobs` へ移して後で確認・再試行できるようにします。`create_jobs_table` マイグレーションが `queue.CreateTables(ctx)` でこれらと [batch tables](#the-batches-tables) を作るため、先にマイグレーションを実行してください。

```shell
laravel migrate
```

<!-- If you need to add the queue tables to an existing application, call `queue.CreateTables(ctx)` inside a [migration](migrations.md). It creates `jobs`, `failed_jobs`, `job_batches`, and `job_batch_jobs` using your configured table names (`DB_QUEUE_TABLE` and `DB_QUEUE_FAILED_TABLE`). Permanently failed jobs are written to `failed_jobs` whichever queue driver you use, except on [Laravel Cloud](#laravel-cloud), where managed queues keep failed jobs in the Laravel Cloud dashboard so you can inspect, retry, or delete them there instead. If you'd rather discard failed jobs than store them, set `cfg.Queue.Failed.Discard` in your options' [`configure` function](configuration.md#changing-laravels-configuration): -->
既存アプリへ追加するには、[migration](migrations.md) 内で `queue.CreateTables(ctx)` を呼びます。設定名（`DB_QUEUE_TABLE` と `DB_QUEUE_FAILED_TABLE`）に従い、`jobs`、`failed_jobs`、`job_batches`、`job_batch_jobs` を作ります。最終失敗ジョブはドライバにかかわらず `failed_jobs` に記録しますが、[Laravel Cloud](#laravel-cloud) ではダッシュボードに保持し、確認・再試行・削除できます。保存せず破棄するには、オプションの [`configure` function](configuration.md#changing-laravels-configuration) で `cfg.Queue.Failed.Discard` を設定します。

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
Redis に保存するには [Redis connection](redis.md#configuration) を設定して `QUEUE_CONNECTION=redis` を指定します。`redis` キューは `REDIS_URL` と `REDIS_DB` で設定する `default` Redis 接続を使い、標準は `redis://127.0.0.1:6379` のデータベース 0 です。

<!-- Store queued jobs in a separate Redis database from your [cache](cache.md), since flushing the cache clears every key in that database. By default, the `default` Redis connection uses database 0 and the `cache` connection uses database 1. If your `REDIS_URL` names a database number, both connections share it, so you should add a dedicated Redis connection for queues and set `REDIS_QUEUE_CONNECTION` to its name: -->
キャッシュの消去はそのデータベースの全キーを削除するため、ジョブは [cache](cache.md) と別の Redis データベースへ保存してください。標準の `default` は 0、`cache` は 1 を使います。`REDIS_URL` に番号が含まれると両者が共有するため、キュー専用接続を追加し `REDIS_QUEUE_CONNECTION` にその名前を設定してください。

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Redis.Connections["queues"] = config.RedisConnection{
		URL: env.String("REDIS_QUEUES_URL", "redis://queues.internal:6379"),
	}
}
```

<!-- Because Laravel doesn't prefix queue keys, separate applications should use their own Redis servers or databases. Failed jobs and [batches](#job-batches) still go to your database, so keep the [jobs table migration](#the-jobs-table) if you use them. -->
Laravel はキーに接頭辞を付けないため、アプリごとに別の Redis サーバーやデータベースを使ってください。失敗ジョブと [batches](#job-batches) は引き続きデータベースへ保存するため、利用する場合は [jobs table migration](#the-jobs-table) を残します。

<a name="blocking"></a>
<!-- #### Blocking -->
#### Blocking

<!-- By default, an idle worker sleeps for `--sleep` seconds before polling for new jobs. With `BlockFor`, the worker instead waits on Redis for up to that long, and claims a job the moment one is pushed. Set `BlockFor` on the `redis` connection in your `configure` function: -->
アイドル中のワーカーは通常 `--sleep` 秒待ってポーリングします。`BlockFor` なら Redis 上で指定時間まで待ち、追加直後に取得します。`configure` で `redis` 接続の `BlockFor` を設定します。

```go
redisQueue := cfg.Queue.Connections["redis"]
redisQueue.BlockFor = 5 * time.Second
cfg.Queue.Connections["redis"] = redisQueue
```

<a name="amazon-sqs"></a>
<!-- ### Amazon SQS -->
### Amazon SQS

<!-- To use [Amazon SQS](https://aws.amazon.com/sqs/) for your queues, set `QUEUE_CONNECTION=sqs`. You may configure the `sqs` connection using these environment variables: -->
キューに [Amazon SQS](https://aws.amazon.com/sqs/) を使用するには、`QUEUE_CONNECTION=sqs` を設定します。次の環境変数を使用して、`sqs` 接続を設定できます。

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
| 変数 | 説明 | デフォルト |
| --- | --- | --- |
| `SQS_REGION` | キューの AWS リージョン | `AWS_DEFAULT_REGION`、次に [region AWS finds](filesystem.md#aws-credentials)（例：`AWS_REGION`） |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | AWS 認証情報 | [default credential chain](filesystem.md#aws-credentials)（コンテナの IAM ロールなど） |
| `SQS_PREFIX` | キューのベース URL（`https://sqs.us-east-1.amazonaws.com/123456789012`） | 各キューの URL を名前で検索 |
| `SQS_SUFFIX` | すべてのキュー名に追加されるサフィックス（`-production`） | なし |
| `SQS_QUEUE` | 接続のデフォルトキュー | `default` |
| `AWS_ENDPOINT_URL_SQS` | カスタム SQS エンドポイント（ローカルエミュレータなど） | リージョンの AWS エンドポイント |
| `SQS_OVERFLOW_ENABLED`, `SQS_OVERFLOW_STORE` | SQS の制限を超えるペイロードをキャッシュストアに保存 | オフ、デフォルトのキャッシュストアを使用 |

<!-- Each queue name maps directly to an SQS queue. With the prefix and suffix above, the `emails` queue resolves to `https://sqs.us-east-1.amazonaws.com/123456789012/emails-production`. Because Laravel doesn't create SQS queues, create them in AWS first. To enable long polling so idle workers wait for new jobs efficiently, set each queue's receive message wait time in AWS, up to 20 seconds. -->
各キュー名は SQS キューに直接対応します。上記のプレフィックスとサフィックスを使用すると、`emails` キューは `https://sqs.us-east-1.amazonaws.com/123456789012/emails-production` に解決されます。Laravel は SQS キューを作成しないため、まず AWS で作成してください。アイドル状態のワーカーが新しいジョブを効率よく待機できるようにロングポーリングを有効にするには、AWS で各キューのメッセージ受信待機時間を最大 20 秒に設定してください。

<!-- You may dispatch jobs with delays longer than SQS's 15-minute limit, and Laravel holds them until they're due. Because failed jobs from SQS are written to the [`failed_jobs` table](#the-jobs-table), keep that migration unless you discard failed jobs. -->
SQS の 15 分の上限を超える遅延も指定でき、Laravel が予定時刻まで保持します。SQS の失敗ジョブは [`failed_jobs` table](#the-jobs-table) に保存するため、破棄設定でない限りマイグレーションを残してください。

<a name="fifo-queues"></a>
<!-- #### FIFO queues -->
#### FIFO queues

<!-- Any queue name ending in `.fifo` is treated as an SQS FIFO queue, which processes the jobs within each message group one at a time, in dispatch order. When `SQS_SUFFIX` is set, Laravel inserts it before `.fifo`, so `orders.fifo` becomes `orders-production.fifo`. Use `OnGroup` to assign a message group; jobs dispatched without one share a single group. For example, this handler gives each customer a group of their own, so one customer's orders ship in the order they were placed while other customers' orders ship alongside them: -->
名前が `.fifo` で終わるキューは SQS FIFO として扱い、メッセージグループ内を送信順に一つずつ処理します。`SQS_SUFFIX` を設定すると Laravel がその値を `.fifo` の前に挿入するため、`orders.fifo` は `orders-production.fifo` になります。`OnGroup` でグループを指定し、未指定のジョブは同じグループを共有します。次のハンドラーは顧客ごとに分け、顧客内では注文順に配送しつつ他の顧客とも並行処理します。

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
`OnGroup` を指定してディスパッチされた [chain](#job-chains) または [batch](#job-batches) は、そのすべてのジョブをそのグループに配置します。

<!-- SQS FIFO queues drop any job whose deduplication ID matches another job dispatched within the last five minutes. By default, Laravel generates a unique ID for each dispatch, so duplicate dispatches run separately. To deduplicate jobs instead (for example, when a customer clicks the ship button twice), pass your own `DeduplicationID`: -->
SQS FIFO キューは、重複排除 ID が過去 5 分以内にディスパッチされた別のジョブと一致するジョブをすべて破棄します。デフォルトでは、Laravel はディスパッチごとに一意の ID を生成するため、重複したディスパッチは個別に実行されます。代わりにジョブの重複を排除するには（たとえば、顧客が出荷ボタンを 2 回クリックした場合）、独自の `DeduplicationID` を渡してください。

```go
_, err := queue.OnQueue("orders.fifo").
	DeduplicationID(fmt.Sprintf("ship-order-%d", order.ID)).
	Dispatch(r, jobs.ShipOrder{OrderID: order.ID})
```

<!-- A deduplication ID names one job. A chain dispatched with `DeduplicationID` gives it to its first job, while `Bulk` or a batch of more than one job fails to dispatch, since the queue would keep only the first of them. -->
重複排除 ID は一つのジョブを示します。チェーンの `DeduplicationID` は最初のジョブへ渡します。`Bulk` や複数ジョブのバッチでは最初しか保持されなくなるため、ディスパッチが失敗します。

<!-- SQS FIFO queues don't support per-message delays, so dispatch delayed jobs to a standard queue. Other drivers ignore `OnGroup` and `DeduplicationID`. -->
FIFO はメッセージ単位の遅延をサポートしないため、遅延ジョブは標準キューへ送ります。他のドライバは `OnGroup` と `DeduplicationID` を無視します。

<a name="large-payloads"></a>
<!-- #### Large payloads -->
#### Large payloads

<!-- SQS messages are limited to 1 MiB, and dispatching a larger job returns an error. To support larger payloads, set `SQS_OVERFLOW_ENABLED=true`. Oversized payloads are then stored in your [cache](cache.md) while the SQS message carries only the cache key. Set `SQS_OVERFLOW_STORE` to choose a specific store, or omit it to use your default store. Make sure you use a cache store that every process shares, such as `database` or `redis`, so all workers can read the payload. -->
SQS メッセージは 1 MiB が上限で、超過するとエラーになります。`SQS_OVERFLOW_ENABLED=true` なら、大きなデータを [cache](cache.md) に保存し、メッセージにはキーだけを入れます。`SQS_OVERFLOW_STORE` で保存先を指定するか、省略して標準を使います。全ワーカーが読めるように `database` や `redis` など共有ストアを使ってください。

<a name="laravel-cloud"></a>
<!-- ### Laravel Cloud -->
### Laravel Cloud

<!-- On [Laravel Cloud](https://laravel.com/cloud), managed queues provide fully managed, auto-scaling queue infrastructure with no AWS setup. Because managed queues scale automatically to absorb sudden bursts of jobs, you don't need to provision SQS queues, manage IAM credentials, or size queue servers yourself. Applications with managed queues receive a preconfigured `cloud` connection automatically; set `QUEUE_CONNECTION=cloud` to use it as your default connection. -->
[Laravel Cloud](https://laravel.com/cloud) の管理キューは AWS 設定なしで、完全管理・自動スケールの基盤を提供します。突発的な増加に自動対応するため、SQS の用意、IAM 認証情報、サーバー容量の管理は不要です。設定済みの `cloud` 接続が自動提供され、`QUEUE_CONNECTION=cloud` で標準に指定できます。

<!-- Managed queues are backed by SQS, so they support every [`sqs` driver](#amazon-sqs) feature, including [FIFO queues](#fifo-queues) and [large payloads](#large-payloads). You may turn on payload overflow from Laravel Cloud's queue settings, or with `CLOUD_QUEUE_OVERFLOW_ENABLED` and `CLOUD_QUEUE_OVERFLOW_STORE`. The Laravel Cloud dashboard tracks each job's progress and stores permanently failed jobs instead of writing them to your `failed_jobs` table, so you can inspect, retry, or delete failed jobs directly from the dashboard. -->
管理キューは SQS ベースで、[FIFO queues](#fifo-queues)、[large payloads](#large-payloads) など [`sqs` driver](#amazon-sqs) の全機能に対応します。Cloud の設定、または `CLOUD_QUEUE_OVERFLOW_ENABLED` と `CLOUD_QUEUE_OVERFLOW_STORE` でペイロードの退避を有効化できます。ダッシュボードが進捗と最終失敗ジョブを `failed_jobs` の代わりに保持し、確認・再試行・削除できます。

<a name="defining-your-own-connections"></a>
<!-- ### Defining your own connections -->
### Defining your own connections

<!-- When you need an additional connection (for example, a `reports` connection that stores its jobs in a `report_jobs` table on the `reporting` [database connection](database.md#using-more-than-one-database)), add it to `cfg.Queue.Connections` in your options' [`configure` function](configuration.md#changing-laravels-configuration). Laravel calls `configure` with the default connections already in place, for your application and its tests, and several connections may share the same driver with different settings: -->
追加の接続が必要な場合（たとえば、`reporting` [database connection](database.md#using-more-than-one-database) 上の `report_jobs` テーブルにジョブを保存する `reports` 接続）、オプションの [`configure` function](configuration.md#changing-laravels-configuration) 内で `cfg.Queue.Connections` に追加してください。Laravel は、アプリケーションとそのテストに対して、デフォルトの接続がすでに設定された状態で `configure` を呼び出します。複数の接続で、設定を変えて同じドライバーを共有できます。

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
その後は [Connections, queues, and delays](#connections-queues-and-delays) のように接続名でディスパッチできます。

<a name="creating-jobs"></a>
<!-- ## Creating jobs -->
## Creating jobs

<!-- A job is a struct with a `Handle(ctx context.Context) error` method. New applications keep their jobs in the `jobs` package, and list a value of each job type in `jobs.All`, so a worker can find a job's type when it runs. The `make:job` command writes a new job and adds it to that list: -->
ジョブは `Handle(ctx context.Context) error` を持つ構造体です。新規アプリでは `jobs` に置き、ワーカーが型を見つけられるよう `jobs.All` に各型の値を列挙します。`make:job` は新しいジョブを生成して登録します。

```shell
laravel make:job ProcessPodcast
```

<!-- For example, consider a podcast publishing application that processes each uploaded episode before publishing it. This job receives a podcast's ID and reads the `models.Podcast` when it runs: -->
アップロードしたエピソードを公開前に処理するアプリを考えます。このジョブは ID を受け取り、実行時に `models.Podcast` を読みます。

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
手書きのジョブは `jobs.All` に自分で追加してください。

```go
// jobs/jobs.go
package jobs

var All = []any{
	ProcessPodcast{},
}
```

<!-- A job may also live in your own package, beside the code that dispatches it. For example, a `FulfillOrder` job may live in `store`, beside the `store.PlaceOrder` function that queues it. If `FulfillOrder` lived in `jobs`, it would import `store` for its work while `store` imported `jobs` to dispatch it, and Go doesn't allow that import cycle. To write such a job, name its package before the type: -->
ジョブは送信元コードと同じ独自パッケージにも置けます。`FulfillOrder` を、送信する `store.PlaceOrder` と同じ `store` に置く例です。`FulfillOrder` を `jobs` に置くと処理のために `store` をインポートし、`store` も送信のために `jobs` をインポートするので、Go が禁止する循環になります。この場合は型の前にパッケージ名を指定します。

```shell
laravel make:job store.FulfillOrder
```

<!-- The command writes `store/fulfill_order.go` and lists `store.FulfillOrder{}` in `jobs.All`. To learn more about organizing your application's packages, check out the structure guide's section on [adding your own packages](structure.md#adding-your-own-packages). -->
コマンドは `store/fulfill_order.go` を生成し、`jobs.All` に `store.FulfillOrder{}` を登録します。アプリケーションのパッケージ構成の詳細は、構造ガイドの [adding your own packages](structure.md#adding-your-own-packages) を参照してください。

<!-- Because the queue stores a job's exported fields as JSON until a worker runs it, a job should carry plain data or [models](#models-in-jobs) rather than database connections or open files. A `json` tag renames a field, and `json:"-"` leaves one out. -->
キューはワーカーがジョブを実行するまで、ジョブのエクスポートされたフィールドを JSON として保存するため、ジョブにはデータベース接続や開いているファイルではなく、単純なデータや [models](#models-in-jobs) を保持させてください。`json` タグはフィールドの名前を変更し、`json:"-"` はフィールドを除外します。

<!-- `Handle` returns `nil` when the job succeeds, or an error to fail it. Its `ctx` carries your application, so the job reaches the database, the cache, the queue, and your configuration through `ctx`, as a command does, though there is no HTTP request, session, or logged-in user. Laravel carries the [log values](context.md#adding-to-the-context) of the context that dispatched the job (like the active tenant) into the job's `ctx`. -->
`Handle` は、ジョブが成功すると `nil` を返し、失敗させる場合はエラーを返します。その `ctx` はアプリケーションを保持しているため、ジョブはコマンドと同様に、`ctx` を通じてデータベース、キャッシュ、キュー、設定にアクセスできます。ただし、HTTP リクエスト、セッション、ログイン中のユーザーは存在しません。Laravel は、ジョブをディスパッチしたコンテキストの [log values](context.md#adding-to-the-context)（アクティブなテナントなど）を、ジョブの `ctx` に引き継ぎます。

<a name="models-in-jobs"></a>
<!-- ### Models in jobs -->
### Models in jobs

<!-- Instead of storing an ID and reading the record yourself, a job may store [models](models.md) directly as fields. Tag a model field `queue:"model"`, and the queue stores only the model's ID. Before `Handle` runs, the worker reads the row again, so your job always works with fresh data: -->
ID を保持して自分で読む代わりに [models](models.md) を直接フィールドにできます。`queue:"model"` タグを付けると ID だけを保存し、`Handle` 前に再取得するため最新データを使えます。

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
ID のないモデルではディスパッチが失敗するため、ディスパッチ時には保存済みのモデルを渡してください（`jobs.SendWelcomeEmail{User: user}`）。`*models.User` フィールドもユーザーの ID のみを保存し、nil にすることもできます。また、`[]models.User` フィールドは各ユーザーの ID を保存します。リレーションは保存されないため、`Handle` が必要とするリレーションは `model.Load(ctx, &j.User, "posts")` で読み込んでください。

<!-- If a model lives in [another database](database.md#using-more-than-one-database) (like a reporting database), name its connection in the tag: -->
モデルが [another database](database.md#using-more-than-one-database)（レポート用データベースなど）に存在する場合は、タグにその接続名を指定してください。

```go
type SummarizeRegion struct {
	Region models.Region `queue:"model,connection=reporting"`
}
```

<!-- If a model's row no longer exists when the job runs, the worker deletes the job without running it. For example, there's no reason to send a welcome email to a user who has already deleted their account, and retrying the job couldn't bring the row back anyway. The worker logs each job it deletes this way at the `INFO` level, naming the missing model and its IDs, and the [`JobProcessed`](#events) event for the job reports the `queue.MissingModels` outcome. For a slice field, the worker leaves out the models whose rows are gone, and the job runs with the rest. -->
実行時に行がなければ、ワーカーは実行せず削除します。退会済みのユーザーへ歓迎メールを送る必要はなく、再試行しても行は戻りません。欠落モデルと ID を `INFO` で記録し、[`JobProcessed`](#events) は `queue.MissingModels` を報告します。スライスでは存在しないモデルだけを除き、残りで実行します。

<!-- When the deleted job is part of a [chain](#job-chains), the rest of the chain doesn't run, and the [chain's `Catch` callback](#chain-failures) isn't called, since no job failed. In a [batch](#job-batches), the job and the rest of its chain count as skipped, so the batch can still finish and run its `Then` callbacks. -->
削除ジョブが [chain](#job-chains) に含まれると残りも実行しません。失敗ではないため [chain's `Catch` callback](#chain-failures) も呼びません。[batch](#job-batches) ではそのジョブとチェーンの残りをスキップとして扱い、バッチは完了して `Then` を実行できます。

<!-- If a deleted row means something went wrong, such as a payment job whose invoice should never disappear, or a chain that must undo its earlier steps in `Catch`, set the `FailWhenMissingModels` option to fail the job permanently with a `*queue.MissingModelsError` instead: -->
消えてはいけない請求書の決済ジョブや、`Catch` で前の手順を戻すチェーンなど、欠落が異常を意味する場合は、`FailWhenMissingModels` で `*queue.MissingModelsError` による最終失敗にできます。

```go
func (ChargeInvoice) JobOptions() queue.Options {
	return queue.Options{FailWhenMissingModels: true}
}
```

<!-- Even when using `FailWhenMissingModels`, the failed job's `Failed` method does not run, since the worker can't read the job's models to pass to it. -->
`FailWhenMissingModels` を使っても、渡すモデルを読めないため `Failed` は実行されません。

<!-- The job of a [queued listener](events.md#queued-listeners) may hold models in `queue:"model"` fields too. For example, a queued listener of `model.Created[models.User]` may put `e.Model` in a `queue:"model"` field of its job. -->
[queued listener](events.md#queued-listeners) のジョブにも `queue:"model"` を使えます。たとえば `model.Created[models.User]` のリスナは、ジョブの `queue:"model"` フィールドに `e.Model` を入れられます。

<a name="services-in-jobs"></a>
<!-- ### Services in jobs -->
### Services in jobs

<!-- A job's fields hold data and models, so a job that needs a service of your own (like a payment provider's client) can't carry it. It reaches your application's [services](services.md) from its `ctx` instead, with `services.From`: -->
ジョブのフィールドはデータやモデルを保持するため、独自のサービス（決済プロバイダーのクライアントなど）を必要とするジョブに、そのサービスを持たせることはできません。代わりに、`services.From` を使って、ジョブの `ctx` からアプリケーションの [services](services.md) にアクセスします。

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
`Failed`、ミドルウェア、バッチのコールバックも `ctx` からサービスへアクセスします。テストではテスト用アプリを使うため、[replaces a service](#testing-a-job) で置き換えたサービスがジョブにも適用されます。

<!-- A job runs without the user who dispatched it, so give the job the user in a model field when it needs them. To run code that reads the logged-in user or checks an ability, log the user in with [`auth.WithUser`](authentication.md#retrieving-the-logged-in-user). -->
ジョブには送信したユーザーがいないため、必要ならモデルフィールドで渡します。ログインユーザーの取得や権限確認を行う場合は、[`auth.WithUser`](authentication.md#retrieving-the-logged-in-user) でログインさせます。

<a name="job-names"></a>
<!-- ### Job names -->
### Job names

<!-- Laravel records each job's name in the queue payload and finds the job's type by that name when a worker runs it. By default, the name is the type's package path and name (`app/jobs.ProcessPodcast`, for example). If you rename or move the type, jobs already sitting on the queue have no type to run. To keep a job's name stable across refactors, give it a `JobName` method: -->
Laravel は各ジョブの名前をキューのペイロードに記録し、ワーカーがジョブを実行するときに、その名前でジョブの型を検索します。デフォルトでは、名前は型のパッケージパスと型名です（例：`app/jobs.ProcessPodcast`）。型の名前を変更したり、型を移動したりすると、すでにキューに入っているジョブには実行する型がなくなります。リファクタリングしてもジョブの名前を維持するには、`JobName` メソッドを定義します。

```go
func (ProcessPodcast) JobName() string { return "podcasts.process" }
```

<!-- Jobs already on the queue keep the fields they were stored with. A field you add reads as its zero value from those jobs, so choose a zero value that means what the old jobs meant. When renaming a field, keep its old name in a `json` tag so previously queued jobs still decode. For example, this job renamed `PodcastID` to `EpisodeID`, and added `IncludeTimestamps`, which is false for the jobs queued before it: -->
待機中のジョブは保存時のフィールドを保持します。追加フィールドはゼロ値で読むため、既存の意味に合う値を選びます。改名時は `json` に旧名を残し、以前のジョブもデコードできるようにします。次の例は `PodcastID` を `EpisodeID` に変更し、既存ジョブでは false になる `IncludeTimestamps` を追加します。

```go
type TranscribeEpisode struct {
	EpisodeID         int64 `json:"PodcastID"`
	IncludeTimestamps bool
}
```

<!-- If you add a new model field to a job, make it a pointer or a slice, which reads as nil or empty from the jobs already on the queue. -->
新しいモデルフィールドはポインターかスライスにし、既存ジョブからは nil や空として読めるようにします。

<a name="dispatching-jobs"></a>
<!-- ## Dispatching jobs -->
## Dispatching jobs

<!-- Once you've written a job, dispatch it by passing it to `queue.Dispatch`, which pushes the job onto your default queue connection. This handler creates a podcast and queues it for background processing: -->
作成したジョブを `queue.Dispatch` に渡すと標準接続へ追加できます。次のハンドラーはポッドキャストを生成し、バックグラウンド処理のためキューへ入れます。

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
`Dispatch`はジョブの`queue.JobID`を返します。[unique job](#unique-jobs)がすでにロックを保持している場合は、空の`queue.JobID`を返します。ジョブはハンドラ、コマンド、スケジュールされたタスク、リスナ、または他のジョブからディスパッチできます。ハンドラは`r`を渡し、それ以外は受け取った`ctx`を渡します。

<a name="connections-queues-and-delays"></a>
<!-- ### Connections, queues, and delays -->
### Connections, queues, and delays

<!-- Sometimes a job belongs on another connection or queue, or shouldn't run until later. Start the dispatch with `queue.OnConnection`, `queue.OnQueue`, or `queue.Delay`, and chain the others before `Dispatch`: -->
別の接続・キューや遅延実行には、`queue.OnConnection`、`queue.OnQueue`、`queue.Delay` から始め、`Dispatch` の前に他の設定をチェーンします。

```go
_, err := queue.OnConnection("reports").
	OnQueue("podcasts").
	Delay(10*time.Minute).
	Dispatch(r, jobs.ProcessPodcast{PodcastID: podcast.ID})
```

<!-- When the job should run at a certain time, such as a reminder an hour before an event starts, use `queue.DelayUntil` instead of working out the delay yourself. The delay counts down on your application's clock, so a test that [travels in time](testing.md#time-travel) sees the delay it expects: -->
イベント一時間前の通知など指定時刻に実行するには、計算せず `queue.DelayUntil` を使います。アプリの時計でカウントするため、[travels in time](testing.md#time-travel) のテストでも期待どおりの遅延になります。

```go
_, err := queue.DelayUntil(event.StartsAt.Add(-time.Hour)).
	Dispatch(r, jobs.SendReminder{EventID: event.ID})
```

<!-- A time that has already passed runs the job without waiting. The `sync` connection ignores delays and runs the job immediately. -->
すでに過ぎた時刻を指定すると、ジョブは待機せずに実行されます。`sync` 接続は遅延を無視し、ジョブを即座に実行します。

<!-- To route every dispatch of a job to a specific queue by default, set the [`Queue` option](#job-options) on the job itself (`queue.Options{Queue: "podcasts"}`). Calling `OnQueue` at dispatch time overrides that default. -->
ジョブをディスパッチするたびに、デフォルトで特定のキューに送るには、ジョブ自体に [`Queue` option](#job-options) を設定します（`queue.Options{Queue: "podcasts"}`）。ディスパッチ時に `OnQueue` を呼び出すと、そのデフォルト設定が上書きされます。

<a name="jobs-and-database-transactions"></a>
<!-- ### Database transactions -->
### Database transactions

<!-- When you dispatch a job inside a [database transaction](database.md#transactions) with the transaction's `ctx`, Laravel waits until the outermost transaction commits before pushing the job onto the queue, and discards it if the transaction rolls back. This ensures a worker never tries to process a job before its database records are visible: -->
[database transaction](database.md#transactions) 内でその `ctx` を使って送信すると、最外側のコミットまで待って追加し、ロールバックなら破棄します。ワーカーがレコードを参照できる前に処理することを防げます。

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
トランザクション内の `Dispatch` は `JobID` を即時返し、コミット時に追加します。`Bulk`、[chains](#job-chains)、[batches](#job-batches) も待機します。コミット後に追加が失敗してもデータは確定済みで、[work after the commit](database.md#after-commit-work) のように `db.Transaction` はエラーを返さず報告します。

<!-- [Events](events.md#database-transactions) dispatched inside a transaction also wait until the transaction commits before running. -->
トランザクション内でディスパッチした [Events](events.md#database-transactions) も、コミットされるまで実行を待ちます。

<a name="synchronous-dispatching"></a>
<!-- ### Synchronous dispatching -->
### Synchronous dispatching

<!-- If you want to execute a job immediately within the current process instead of pushing it to a queue (for example, in a command that you run by hand and want to watch finish), call `queue.DispatchSync`: -->
ジョブをキューに投入せず、現在のプロセス内で即座に実行したい場合（たとえば、手動で実行し、完了まで見届けたいコマンド内など）は、`queue.DispatchSync` を呼び出します。

```go
err := queue.DispatchSync(r, jobs.ProcessPodcast{PodcastID: podcast.ID})
```

<!-- The job runs through its normal lifecycle, including its [middleware](#job-middleware), and `DispatchSync` returns any error from `Handle`. Unlike `Dispatch`, it runs immediately even inside an open database transaction, so the job sees uncommitted writes from that transaction. -->
ジョブは [middleware](#job-middleware) を含む通常のライフサイクルを通り、`DispatchSync` は `Handle` のエラーを返します。`Dispatch` と異なり、開いているデータベーストランザクション内でもすぐに実行するため、ジョブはそのトランザクションの未コミットの書き込みを参照できます。

<a name="dispatching-jobs-in-bulk"></a>
<!-- ### Dispatching jobs in bulk -->
### Dispatching jobs in bulk

<!-- To enqueue many jobs at once (like one for each of a podcast's subscribers), pass them, or a typed slice of them, to `queue.Bulk`. Laravel sends them in as few backend requests as possible rather than pushing each job individually: -->
多数のジョブを一度にキューに入れるには（ポッドキャストの購読者ごとに1つずつジョブを作成する場合など）、それらのジョブ、またはそれらを格納した型付きスライスを `queue.Bulk` に渡します。Laravel は各ジョブを個別に投入するのではなく、できるだけ少ないバックエンドリクエストでまとめて送信します。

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
`Bulk` はジョブの ID を順番に返します。途中で投入に失敗した場合、それ以前のジョブはすでにキューに入っている可能性があります。ジョブのグループをまとめて追跡する場合や、完了後にコールバックを実行する場合は、[job batch](#job-batches) を使います。

<a name="unique-jobs"></a>
<!-- ### Unique jobs -->
### Unique jobs

<!-- Sometimes you want to ensure that only one instance of a job is on the queue at any given time. Set `Unique: true` in `JobOptions` to prevent duplicate dispatches while an existing instance is waiting or running: -->
ジョブのインスタンスが常にキュー内に1つだけ存在するようにしたい場合があります。`JobOptions`で`Unique: true`を設定すると、既存のインスタンスが待機中または実行中の間、重複したディスパッチを防げます。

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
`UpdateSearchIndex`がキューに入っている間、または実行中の間、Laravelはすべての接続とキューにわたって追加のディスパッチを通知せずに無視します。ジョブが完了するか、最終的に失敗すると、ロックは自動的に解放されます。

<!--
> [!WARNING]
> Unique jobs rely on [atomic cache locks](cache.md#atomic-locks), so all dispatchers and workers must share the same [queue cache store](#configuration), such as `database` or `redis`.
-->
> [!WARNING]
> ユニークジョブは[atomic cache locks](cache.md#atomic-locks)に依存するため、すべてのディスパッチャとワーカーで`database`や`redis`などの同じ[queue cache store](#configuration)を共有する必要があります。

<a name="unique-id-and-lock-duration"></a>
<!-- #### Unique ID and lock duration -->
#### Unique ID and lock duration

<!-- By default, uniqueness applies to the job type as a whole. If you want to allow concurrent jobs for different records (for example, updating search indexes for different products at the same time), define a `UniqueID() string` method. You may also set `UniqueFor` instead of `Unique` to cap how long the lock is held: -->
デフォルトでは、一意性はジョブの型全体に適用されます。異なるレコードに対するジョブの同時実行を許可する場合（たとえば、異なる製品の検索インデックスを同時に更新する場合）は、`UniqueID() string`メソッドを定義します。また、ロックの保持時間に上限を設けるには、`Unique`の代わりに`UniqueFor`を設定できます。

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
`UniqueFor: time.Hour`を設定すると、Laravelはジョブが完了するか、最終的に失敗するか、または1時間が経過するまで、同じ製品に対する重複したディスパッチを無視します（遅延とリトライを含みます）。ロックの保持時間を設定すると、失われたジョブや削除されたジョブがロックを無期限に保持することも防げます。

<!-- Jobs dispatched inside a [chain](#job-chains) release their lock before the next job in the chain is dispatched; if the next job's lock is already held, the remainder of the chain is skipped. Jobs in [batches](#job-batches) and direct `DispatchSync` calls bypass uniqueness. If you want to keep the *latest* dispatch rather than the first, use a [debounced job](#debounced-jobs) instead. -->
[chain](#job-chains)内でディスパッチされたジョブは、チェーン内の次のジョブがディスパッチされる前にロックを解放します。次のジョブのロックがすでに保持されている場合、チェーンの残りはスキップされます。[batches](#job-batches)内のジョブと直接の`DispatchSync`呼び出しは、一意性の制約を受けません。最初のディスパッチではなく*最新の*ディスパッチを保持したい場合は、代わりに[debounced job](#debounced-jobs)を使用してください。

<a name="debounced-jobs"></a>
<!-- ### Debounced jobs -->
### Debounced jobs

<!-- When a job may be dispatched repeatedly in quick succession, you may only want the latest dispatch to execute. For example, if a post is edited three times in a few seconds, its search index only needs to be updated once. Set the `DebounceFor` option and add a `DebounceID` method to group dispatches that should supersede each other: -->
短時間に同じジョブを繰り返しディスパッチする場合、最後のディスパッチだけを実行したいことがあります。たとえば数秒間に投稿を 3 回編集しても、検索インデックスの更新は 1 回で十分です。`DebounceFor` オプションを設定し、互いを置き換えるディスパッチをまとめる `DebounceID` メソッドを追加します。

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
各ディスパッチは 30 秒待つと実行可能になります。実行順が来た時点で同じ投稿の新しいディスパッチがまだ待機中なら、ワーカーは古いものを破棄します。`DebounceID` メソッドがない場合、そのジョブ型の各ディスパッチが以前のすべてを置き換えます。

<!-- If edits arrive continuously, each dispatch would reset the window indefinitely. To cap the total delay, set `MaxWait`. Once the oldest pending dispatch reaches that age, the next dispatch runs immediately: -->
編集が続くと、ディスパッチのたびに待機期間が無期限にリセットされます。遅延の合計に上限を設けるには、`MaxWait` を設定します。最も古い保留中のディスパッチがその経過時間に達すると、次のディスパッチはすぐに実行されます。

```go
return queue.Options{DebounceFor: 30 * time.Second, MaxWait: 2 * time.Minute}
```

<!-- Laravel tracks debounce state in your [queue cache store](#configuration), so make sure you use a shared store like `database` or `redis`. Because the `sync` connection executes jobs immediately, it doesn't debounce dispatches. -->
Laravelはデバウンスの状態を[queue cache store](#configuration)で追跡するため、`database`や`redis`などの共有ストアを使用してください。`sync`接続はジョブを即座に実行するため、ディスパッチをデバウンスしません。

<a name="job-options"></a>
<!-- ## Retries and timeouts -->
## Retries and timeouts

<!-- By default, a job that returns an error or panics is attempted once and not retried. A job that calls another service may succeed on a second try, so you may configure retries, backoff delays, and execution timeouts in a `JobOptions` method: -->
デフォルトでは、エラーを返すかパニックを起こしたジョブは 1 回だけ試行され、再試行されません。別のサービスを呼ぶジョブは 2 回目で成功することもあるため、`JobOptions` メソッドで再試行、バックオフ遅延、実行タイムアウトを設定できます。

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
この設定では、失敗したジョブは 2 回目の試行前に 10 秒、3 回目の試行前に 1 分待ち、その後に恒久的な失敗となります。`Backoff` の各要素は対応する再試行までの待ち時間を指定し、それ以降の再試行には最後の期間が繰り返し適用されます。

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
| オプション | 説明 | デフォルト |
| --- | --- | --- |
| `Queue` | ディスパッチ時に`OnQueue`を呼び出さない場合のデフォルトキュー | 接続のデフォルトキュー |
| `Tries` | キューへの戻しを含む最大試行回数 | `1` |
| `Backoff` | 各再試行前の待機時間 | 遅延なし |
| `Timeout` | 1回の試行の最大実行時間 | 60秒 |
| `RetryFor` | ジョブを再試行できるディスパッチ後の期間。`Tries`の代わりに使用 | 制限なし |
| `MaxErrors` | [stopping retries](#limiting-errors)までの最大失敗回数 | `Tries`に従う |
| `Unique`、`UniqueFor` | [unique jobs](#unique-jobs)の重複したディスパッチを無視 | 重複を受け入れる |
| `DebounceFor`、`MaxWait` | [debounced jobs](#debounced-jobs)の重複排除期間 | デバウンスなし |
| `FailWhenMissingModels` | [a model row is missing](#models-in-jobs)の場合にジョブを失敗させる | ジョブを削除する |

<!-- The worker calls `JobOptions` on the job it reads from the queue, so updating the method applies to jobs already sitting on the queue once you deploy the new code. Because the method receives the job, it may also return options from the job's fields, like a `Tries` value that the dispatching code chose. -->
ワーカーはキューから読み取ったジョブの`JobOptions`を呼び出すため、このメソッドを更新すると、新しいコードをデプロイした時点で、すでにキューにあるジョブにも変更が適用されます。このメソッドはジョブを受け取るため、ディスパッチするコードが選択した`Tries`の値など、ジョブのフィールドに基づくオプションを返すこともできます。

<!-- When a job exceeds its `Timeout`, the worker ends the attempt's `ctx` and fails the attempt with a `*queue.TimeoutError`. Go can't stop a goroutine from outside, so pass `ctx` to the queries and requests your job makes, and they stop when the context ends. -->
ジョブが`Timeout`を超えると、ワーカーはその試行の`ctx`を終了し、`*queue.TimeoutError`で試行を失敗させます。Goでは外部からgoroutineを停止できないため、ジョブが実行するクエリやリクエストに`ctx`を渡してください。そうすると、コンテキストが終了したときにそれらも停止します。

<!-- When an attempt fails and the job will be retried, the worker logs the error as a warning. Once a job fails permanently, the worker records it in the [failed jobs table](#failed-jobs), calls its [`Failed` method](#handling-failures), and reports the error, which logs it and passes it to your [error reporting](errors.md#reporting-errors). A job with a `RetryFor` fails permanently as soon as its window would end before its next attempt, and the failed job keeps that attempt's error. -->
試行が失敗して再試行する場合、ワーカーはエラーを警告として記録します。ジョブが恒久的に失敗すると、ワーカーは [failed jobs table](#failed-jobs) に記録し、[`Failed` method](#handling-failures) を呼び、エラーを報告します。報告されたエラーはログに記録され、[error reporting](errors.md#reporting-errors) に渡されます。`RetryFor` があるジョブは、次の試行より前に期間が終了することになった時点で恒久的に失敗し、その試行のエラーを保持します。

<a name="limiting-errors"></a>
<!-- ### Limiting errors -->
### Limiting errors

<!-- A job that [releases itself](#releasing-deleting-and-failing) repeatedly (for example, one waiting on an external rate limit) may need many attempts while still failing quickly if unexpected errors occur. Pair `RetryFor` with `MaxErrors`, so the job can keep releasing within the time window while failing permanently after a set number of errors: -->
[releases itself](#releasing-deleting-and-failing)を繰り返すジョブ（たとえば、外部のレート制限の解除を待つジョブ）では、多くの試行が必要になる一方で、予期しないエラーが発生した場合には速やかに失敗させる必要があることがあります。`RetryFor`と`MaxErrors`を組み合わせると、ジョブは指定した時間枠内で何度でもキューに戻りながら、エラーが一定回数に達した時点で恒久的に失敗するようになります。

```go
func (SyncContacts) JobOptions() queue.Options {
	return queue.Options{RetryFor: time.Hour, MaxErrors: 3}
}
```

<!-- Workers track error counts in your [queue cache store](#configuration), so use a shared store like `database` or `redis`. -->
ワーカーはエラー数を[queue cache store](#configuration)で追跡するため、`database`や`redis`などの共有ストアを使用してください。

<a name="inside-a-job"></a>
<!-- ## Inside a job -->
## Inside a job

<!-- A job may call `queue.AttemptOf(ctx)` to inspect the current execution. `Number()` returns the attempt count, starting at 1, and `ID()` returns the job's `JobID`: -->
ジョブは `queue.AttemptOf(ctx)` で現在の実行を確認できます。`Number()` は 1 から始まる試行回数を返し、`ID()` はジョブの `JobID` を返します。

```go
func (j ProcessPodcast) Handle(ctx context.Context) error {
	attempt := queue.AttemptOf(ctx)
	slog.InfoContext(ctx, "processing podcast", "id", attempt.ID(), "run", attempt.Number())

	// ...

	return nil
}
```

<!-- You may also inspect the current job's name, connection, and queue with `Name()`, `Connection()`, and `Queue()`. -->
`Name()`、`Connection()`、`Queue()` で現在のジョブ名、接続、キューも確認できます。

<a name="releasing-deleting-and-failing"></a>
<!-- ### Releasing, deleting, and failing -->
### Releasing, deleting, and failing

<!-- A job may also control its own lifecycle by returning one of the queue's errors from `Handle`. For example, this job deletes itself if its podcast was deleted, and releases itself back onto the queue if the audio upload is still in progress: -->
ジョブは `Handle` からキューのエラーの一つを返し、自身のライフサイクルを制御することもできます。たとえば次のジョブは、ポッドキャストが削除されていれば自身を削除し、音声のアップロード中ならキューに戻ります。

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
- `queue.Release(delay)` は、指定した遅延後に再実行するためジョブをキューへ戻します。キューに戻す場合も `Tries` に数えるため、頻繁にキューに戻るジョブでは [Limiting errors](#limiting-errors) のように `RetryFor` を使うべきです。
- `queue.Delete()` は再試行せずにジョブをキューから削除します。
- `queue.Fail(err)` は、それ以上再試行せずに `err` でジョブを恒久的に失敗させます。

<!-- Any other error fails the attempt, and the worker retries the job if its options allow. The one exception is a [rate limit](rate-limiting.md#outside-a-request)'s `*rate.TooManyAttemptsError`: returning it releases the job back onto the queue until the rate limit allows it to run, and fails the job permanently if that wait would run past its `RetryFor`. -->
それ以外のエラーは試行を失敗させ、オプションで許可されていればワーカーが再試行します。唯一の例外は [rate limit](rate-limiting.md#outside-a-request) の `*rate.TooManyAttemptsError` です。これを返すと、レート制限で実行が許可されるまでジョブをキューへ戻し、待ち時間が `RetryFor` を超える場合は恒久的に失敗させます。

<a name="handling-failures"></a>
<!-- ### Handling failures -->
### Handling failures

<!-- When a job fails permanently, you may want to notify the user or clean up partial work. Add a `Failed` method alongside `Handle`, and the worker calls it with the error that failed the job. For example, this method records the error on the podcast, so your application can show the podcast's owner what went wrong: -->
ジョブが恒久的に失敗したら、ユーザーへの通知や途中まで進んだ処理の後片付けが必要な場合があります。`Handle` とともに `Failed` メソッドを追加すると、ワーカーはジョブを失敗させたエラーを渡して呼び出します。たとえば次のメソッドはポッドキャストにエラーを記録し、アプリケーションで所有者に問題を示せるようにします。

```go
func (j ProcessPodcast) Failed(ctx context.Context, err error) error {
	_, updateErr := db.Table("podcasts").
		WhereEq("id", j.PodcastID).
		Update(ctx, db.Values{"failure": err.Error()})

	return updateErr
}
```

<!-- `Failed` receives a fresh copy of the job decoded from the stored payload, with any model fields read again, so changes `Handle` made to its own copy are not carried over. The worker logs any error that `Failed` returns. -->
`Failed` は保存済みペイロードからデコードしたジョブの新しいコピーを受け取り、モデルフィールドも再読み込みします。そのため、`Handle` が自身のコピーに加えた変更は引き継がれません。ワーカーは `Failed` が返すエラーを記録します。

<a name="job-middleware"></a>
<!-- ## Job middleware -->
## Job middleware

<!-- When multiple jobs share the same guard or rate-limiting logic, such as staying within a mail provider's sending limit or skipping unverified users, extract it into job middleware instead of repeating it in every `Handle` method. To stop a job from overlapping with itself, build a middleware around a [cache lock](cache.md#atomic-locks). -->
メールプロバイダーの送信上限を守る、未確認のユーザーをスキップするなど、複数のジョブで同じガードやレート制限のロジックを共有する場合は、各 `Handle` に繰り返し書かずジョブミドルウェアに切り出します。同じジョブが重複して実行されるのを防ぐには、[cache lock](cache.md#atomic-locks) を使うミドルウェアを作ります。

<a name="defining-middleware"></a>
<!-- ### Defining middleware -->
### Defining middleware

<!-- A job middleware is a `queue.Middleware`: a function that receives the attempt's `ctx` and a `next` function representing the rest of the job. For example, this middleware [rate limits](rate-limiting.md#outside-a-request) mail jobs to 14 per second across all workers. When a job is over the limit, `rate.Attempt` returns a `*rate.TooManyAttemptsError`, and the worker releases the job back onto the queue until capacity is available: -->
ジョブミドルウェアは `queue.Middleware`、つまり試行の `ctx` と残りのジョブを表す `next` 関数を受け取る関数です。たとえば次のミドルウェアは、全ワーカーのメールジョブを毎秒 14 件に [rate limits](rate-limiting.md#outside-a-request) します。上限を超えると `rate.Attempt` が `*rate.TooManyAttemptsError` を返し、ワーカーは空きができるまでジョブをキューへ戻します。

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
`next(ctx)`はジョブの残りの処理を実行し、そのエラーを返します。これにより、ミドルウェアは`Handle`の前後でコードを実行したり、その実行を完全にスキップしたりできます。ミドルウェアの`ctx`はジョブのものなので、`Handle`と同様に、`queue.AttemptOf(ctx)`を呼び出して`queue.Release`、`queue.Delete`、または`queue.Fail`を返すことができます。

<!-- To pass data from the job into a middleware (like a user ID), write a function that takes the data and returns a `queue.Middleware`. You then call it with the job's fields when [assigning the middleware to a job](#assigning-middleware-to-jobs): `SkipUnverifiedUsers(j.UserID)`. For example, this middleware deletes the job when the user hasn't verified their email address: -->
ジョブからミドルウェアにデータ（ユーザーIDなど）を渡すには、そのデータを受け取って`queue.Middleware`を返す関数を作成します。その後、[assigning the middleware to a job](#assigning-middleware-to-jobs)際に、ジョブのフィールドを渡してその関数を呼び出します：`SkipUnverifiedUsers(j.UserID)`。たとえば、次のミドルウェアは、ユーザーがメールアドレスを確認していない場合にジョブを削除します。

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
ミドルウェアはジョブから返されたエラーを処理することもできます。たとえば次のミドルウェアは、`Handle` が失敗した場合に試行を失敗させず、ジョブをキューへ戻します。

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
ジョブにミドルウェアを付けるには、それらを返す `Middleware` メソッドを追加します。ワーカーはキューから読み取ったジョブでメソッドを呼び出すため、ジョブのフィールドをミドルウェアに渡せます。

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
ジョブミドルウェアは指定順に実行されます。この例では `SkipUnverifiedUsers` が最初に実行されて `MailRateLimit` を包み、その内側に `Handle` があります。

<!-- Because `Middleware` returns a slice, you may build the list as you would any other slice. To apply a middleware only when a condition is met, append it in an `if`: -->
`Middleware` はスライスを返すため、通常のスライスと同様に一覧を組み立てられます。条件を満たした場合だけ適用するには、`if` 内で追加します。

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
複数のジョブでミドルウェアの組を共有するには、独自の関数から返し、各ジョブの `Middleware` メソッドでその関数を呼び出します。

```go
func Mail() []queue.Middleware {
	return []queue.Middleware{MailRateLimit, ReleaseOnError}
}

func (j SendNewsletter) Middleware() []queue.Middleware {
	return Mail()
}
```

<!-- A job's [`Timeout`](#job-options) applies to its middleware and `Handle` together. Middleware runs wherever the job executes, including on the `sync` connection, with `DispatchSync`, and in [test attempts](#testing-a-job). -->
ジョブの [`Timeout`](#job-options) はミドルウェアと `Handle` を合わせた実行全体に適用されます。ミドルウェアは `sync` 接続、`DispatchSync`、[test attempts](#testing-a-job) など、ジョブが実行されるすべての場所で実行されます。

<a name="job-chains"></a>
<!-- ## Job chains -->
## Job chains

<!-- Job chaining lets you specify a sequence of jobs that run one after another. For example, before a podcast goes live, your application processes its audio, then optimizes it, then releases the podcast. Each job is dispatched only after the previous job succeeds; if any job fails, the remaining jobs in the chain won't run. Pass the jobs to `queue.NewChain` in order and dispatch the chain: -->
ジョブのチェーンでは、順番に実行するジョブを指定できます。たとえばポッドキャストの公開前に音声を処理し、最適化してから公開します。各ジョブは前のジョブが成功した後にのみディスパッチされ、いずれかが失敗すると残りは実行されません。ジョブを順番に `queue.NewChain` に渡し、チェーンをディスパッチします。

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
チェーンのジョブが実行時にしか決まらない場合、`Then` メソッドで追加できます。このメソッドは末尾にジョブを追加したチェーンのコピーを返します。たとえば次のハンドラーは、ポッドキャストの文字起こしがまだない場合にのみそのステップを追加します。

```go
chain := queue.NewChain(jobs.ProcessPodcast{PodcastID: podcast.ID})
if !podcast.Transcribed {
	chain = chain.Then(jobs.TranscribePodcast{PodcastID: podcast.ID})
}

_, err := chain.Then(jobs.ReleasePodcast{PodcastID: podcast.ID}).Dispatch(r)
```

<!-- Each job keeps its configured [options](#job-options), so it's retried on its own before the chain continues. A job that [releases itself](#releasing-deleting-and-failing) pauses the chain until it succeeds, while a job that deletes itself lets the chain continue. A job deleted because [a model's row is gone](#models-in-jobs) ends the chain without running the jobs after it. -->
各ジョブは自身の [options](#job-options) を保ち、チェーンが進む前に個別に再試行します。[releases itself](#releasing-deleting-and-failing) するジョブは成功するまでチェーンを停止し、自身を削除したジョブはチェーンを続行させます。[a model's row is gone](#models-in-jobs) によって削除されたジョブは、後続のジョブを実行せずチェーンを終了します。

<!-- By default, each job in the chain uses its own connection and queue. To send every job in the chain to the same connection or queue, chain `OnConnection`, `OnQueue`, `Delay`, or `DelayUntil` before `Dispatch`. A `Delay` delays the first job in the chain: -->
デフォルトでは、チェーンの各ジョブは自身の接続とキューを使います。すべて同じ接続やキューに送るには、`Dispatch` の前に `OnConnection`、`OnQueue`、`Delay`、`DelayUntil` をつなげます。`Delay` はチェーンの最初のジョブを遅延させます。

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
> チェーン内の各ジョブは冪等になるように設計してください。ジョブが成功しても、ワーカーがチェーン内の次のジョブをキューに追加できなかった場合、ワーカーは完了したジョブを再試行します。

<a name="adding-jobs-to-the-chain"></a>
<!-- ### Adding jobs to the chain -->
### Adding jobs to the chain

<!-- A running job may add more jobs to its active chain through its [attempt](#inside-a-job). `PrependToChain` inserts one or more jobs to run immediately next, while `AppendToChain` adds them to the end of the chain: -->
実行中のジョブは [attempt](#inside-a-job) を通じてアクティブなチェーンにジョブを追加できます。`PrependToChain` は直後に実行する一つ以上のジョブを挿入し、`AppendToChain` は末尾に追加します。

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
`PrependToChain` に複数のジョブを渡すと、チェーンの残りより先に指定順に実行されます。追加したジョブがキューに入るのは、現在のジョブが成功するか自身を削除した場合だけです。現在のジョブがチェーンに属していなかった場合は、新しいチェーンが始まります。

<a name="chain-failures"></a>
<!-- ### Chain failures -->
### Chain failures

<!-- When a job in a chain fails permanently, the remaining jobs don't run. To react to a chain failure, pass a callback to the chain's `Catch`: -->
チェーン内のジョブが恒久的に失敗すると、残りのジョブは実行されません。失敗に対応するには、チェーンの `Catch` にコールバックを渡します。

```go
_, err := queue.NewChain(
	jobs.ProcessPodcast{PodcastID: podcast.ID},
	jobs.OptimizePodcast{PodcastID: podcast.ID},
).
	Catch(jobs.PodcastFailed{PodcastID: podcast.ID}).
	Dispatch(r)
```

<!-- Like a job, a callback is a struct that Laravel stores alongside the chain until the worker needs it, so list each callback in `jobs.All` with your jobs. Give it a `Catch` method that receives the failing error: -->
コールバックもジョブと同様、ワーカーが必要とするまで Laravel がチェーンとともに保存する構造体です。各コールバックをジョブとともに `jobs.All` に登録し、失敗の原因となったエラーを受け取る `Catch` メソッドを定義します。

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
ワーカーは、失敗したジョブの [`Failed` method](#handling-failures) を実行する前に、すぐ `Catch` を呼び出します。コールバックはキュージョブではなくインラインで実行するため再試行せず、返されたエラーはワーカーが記録します。コールバックのモデル行の一つが削除されている場合はスキップします。ただし、`JobOptions` メソッドで `FailWhenMissingModels` を設定していれば、代わりに `*queue.MissingModelsError` を記録します。時間のかかる後片付けや再試行が必要な処理は、コールバックからジョブをディスパッチしてください。

<!-- If you later [retry the failed job](#failed-jobs) and it succeeds, the chain resumes with the remaining jobs. -->
後で [retry the failed job](#failed-jobs) して成功すると、チェーンは残りのジョブから再開します。

<a name="job-batches"></a>
<!-- ## Job batches -->
## Job batches

<!-- Laravel's job batching lets you execute a group of jobs in parallel and then run callbacks once the entire batch has completed. For example, if a user uploads a CSV file of 300 contacts, you may split the import into three jobs of 100 rows each, process them concurrently across your workers, and mark the import complete once all three finish. -->
Laravel のジョブバッチでは、ジョブ群を並列実行し、バッチ全体の完了後にコールバックを実行できます。たとえばユーザーが連絡先 300 件の CSV をアップロードしたら、100 行ずつ 3 ジョブに分割し、複数のワーカーで並行処理して、すべて終わった時点でインポートを完了にできます。

<!-- Pass the jobs to `queue.NewBatch` and dispatch the batch. Here, `ImportCsv` is a job that imports a range of rows: -->
ジョブを `queue.NewBatch` に渡してバッチをディスパッチします。ここで `ImportCsv` は、指定範囲の行をインポートするジョブです。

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
`Dispatch` はバッチを保存し、すべてのジョブをディスパッチして、バッチの `queue.BatchID` を返します。この ID で [inspect its progress](#inspecting-batches) ができます。ジョブの完了順は任意です。全ジョブの送信先や遅延を指定するには、`queue.NewBatch(...).OnQueue("imports").Dispatch(r)` のように、`Dispatch` の前に `OnConnection`、`OnQueue`、`Delay`、`DelayUntil` をつなげます。

<a name="the-batches-tables"></a>
<!-- ### The batches tables -->
### The batches tables

<!-- Laravel tracks batch progress in two database tables, `job_batches` and `job_batch_jobs`. Your application's `create_jobs_table` migration creates them with `queue.CreateTables(ctx)` alongside the [jobs table](#the-jobs-table), so run your migrations before dispatching your first batch. -->
Laravel は `job_batches` と `job_batch_jobs` の二つのデータベーステーブルで進捗を追跡します。アプリケーションの `create_jobs_table` マイグレーションが `queue.CreateTables(ctx)` で [jobs table](#the-jobs-table) とともに作成するため、最初のバッチをディスパッチする前にマイグレーションを実行します。

<!-- Batch records are stored on your default database connection whichever queue driver runs the jobs. -->
ジョブを実行するキュードライバーにかかわらず、バッチレコードはデフォルトのデータベース接続に保存されます。

<a name="batch-callbacks"></a>
<!-- ### Batch callbacks -->
### Batch callbacks

<!-- You may register [callbacks](#chain-failures) for three points in a batch's lifecycle. Like a chain's callbacks, they're structs listed in `jobs.All`, and the worker calls the method with the same name as the point: -->
バッチのライフサイクルの 3 時点に [callbacks](#chain-failures) を登録できます。チェーンのコールバックと同様に `jobs.All` に登録する構造体で、ワーカーはその時点と同じ名前のメソッドを呼び出します。

<!--
| Method | Called when |
| --- | --- |
| `Then(ctx context.Context) error` | Every job in the batch succeeds |
| `Catch(ctx context.Context, err error) error` | The first job in the batch fails permanently |
| `Finally(ctx context.Context) error` | Every job has finished, whether it succeeded, failed, or was skipped |
-->
| メソッド | 呼び出されるタイミング |
| --- | --- |
| `Then(ctx context.Context) error` | バッチ内のすべてのジョブが成功したとき |
| `Catch(ctx context.Context, err error) error` | バッチ内のジョブが初めて永続的に失敗したとき |
| `Finally(ctx context.Context) error` | 成功、失敗、スキップのいずれであっても、すべてのジョブが終了したとき |

<!-- For example, this callback marks the import complete or records the failure reason: -->
たとえば次のコールバックは、インポートを完了にするか失敗理由を記録します。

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
コールバックでバッチのジョブ数が必要な場合（たとえば、失敗したジョブ数をログに記録する場合）、そのメソッドは `ctx` の後に `*queue.Batch` も受け取ることができます。バッチには、コールバックが実行される時点の状態が反映されます。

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
チェーンのコールバックにはバッチがないため、`*queue.Batch` を受け取る `Catch` メソッドはその場合 nil を受け取ります。`Then`、`Catch`、`Finally` は複数回呼び出してコールバックを追加できます。

<a name="chains-and-batches"></a>
<!-- ### Chains and batches -->
### Chains and batches

<!-- A batch may contain [job chains](#job-chains). Each chain runs its jobs one after another while running in parallel with the other items in the batch: -->
バッチには [job chains](#job-chains) を含められます。各チェーンは自身のジョブを順番に実行しながら、バッチ内の他の項目と並列に動作します。

```go
_, err := queue.NewBatch(
	queue.NewChain(jobs.ReleasePodcast{PodcastID: 1}, jobs.SendReleaseNotification{PodcastID: 1}),
	queue.NewChain(jobs.ReleasePodcast{PodcastID: 2}, jobs.SendReleaseNotification{PodcastID: 2}),
).Then(jobs.ReleaseFinished{}).Dispatch(r)
```

<!-- A batch may also be a step inside a chain. The chain advances once every job in the batch finishes: -->
バッチをチェーン内の一つのステップにすることもできます。バッチのすべてのジョブが終了すると、チェーンが先へ進みます。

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
バッチがキャンセルされると（たとえば、バッチ内のジョブのいずれかが失敗した場合）、外側のチェーンも停止します。

<a name="adding-jobs-and-cancelling-batches"></a>
<!-- ### Adding jobs and cancelling batches -->
### Adding jobs and cancelling batches

<!-- A job inside a batch may add more jobs to its batch through its [attempt](#inside-a-job). For a large import, your handler may dispatch a batch with a single starter job that splits the file in the background, rather than building thousands of jobs during the HTTP request: -->
バッチ内のジョブは [attempt](#inside-a-job) を通じて同じバッチにジョブを追加できます。大量のインポートでは、HTTP リクエスト中に数千のジョブを組み立てる代わりに、バックグラウンドでファイルを分割する開始ジョブ一つのバッチをディスパッチできます。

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
追加したジョブもすべて終了するまでバッチは開いたままです。ジョブ内からキャンセルするには、`attempt.CancelBatch()` を呼び出します。ワーカーは残りの待機ジョブをスキップし、バッチの `Then` コールバックは実行しません。ジョブの外では `queue.CancelBatch(ctx, batchID)` でキャンセルします。

<a name="inspecting-batches"></a>
<!-- ### Inspecting batches -->
### Inspecting batches

<!-- Use `queue.FindBatch` to look up a batch by ID and report its progress on an import status page. It reports false if no matching batch exists: -->
`queue.FindBatch` を使用すると、ID でバッチを検索し、インポートのステータスページでその進捗を表示できます。一致するバッチが存在しない場合は false を返します。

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
`*queue.Batch` は、自身のフィールドに加えて `processed_jobs` と `progress` を含む JSON にエンコードされるため、進捗バーのためにポーリングするページへ直接返せます。`TotalJobs`、`PendingJobs`、`FailedJobs` を保持し、`Finished()`、`Cancelled()` に加え、0 から 100 のパーセントを返す `Progress()` を提供します。

<a name="batch-failures"></a>
<!-- ### Batch failures -->
### Batch failures

<!-- By default, when any job in a batch fails permanently, Laravel cancels the batch, calls its `Catch` callbacks, and skips the remaining jobs. To keep processing the remaining jobs even if some fail (like an import that should keep every row that imports cleanly), call `AllowFailures`: -->
デフォルトでは、バッチ内のいずれかのジョブが恒久的に失敗すると、Laravel はバッチをキャンセルし、その `Catch` コールバックを呼び出して、残りのジョブをスキップします。一部のジョブが失敗しても残りのジョブの処理を続行するには（正常にインポートできたすべての行を保持する必要があるインポートなど）、`AllowFailures` を呼び出します。

```go
_, err := queue.NewBatch(importJobs).
	AllowFailures().
	Catch(jobs.ImportFinished{ImportID: importID}).
	Dispatch(r)
```

<!-- With `AllowFailures`, `Catch` callbacks run on the first failure, while `Then` callbacks run only after every failed job has been retried and succeeded. You may retry all failed jobs in a batch with `queue:retry-batch`. Batches without `AllowFailures` are cancelled on their first failure and can't be retried this way: -->
`AllowFailures` を使うと、最初の失敗時に `Catch` コールバックを実行し、失敗したすべてのジョブを再試行して成功した後にのみ `Then` コールバックを実行します。`queue:retry-batch` でバッチ内の失敗ジョブをすべて再試行できます。`AllowFailures` のないバッチは最初の失敗でキャンセルされ、この方法では再試行できません。

```shell
laravel queue:retry-batch 01a1cd68-56b9-78a0-97cb-35ffb6a41b05
```

<!-- A retried job may add new jobs to a finished batch or resume its chain. In that case, the batch stays open until those jobs finish and then runs its `Finally` callbacks again, so write `Finally` callbacks to be idempotent. -->
再試行したジョブは、完了済みバッチに新しいジョブを追加したり、自身のチェーンを再開したりできます。その場合、追加のジョブが終わるまでバッチは開いたままとなり、終了後に `Finally` コールバックを再実行するため、`Finally` はべき等に記述してください。

<a name="pruning-batches"></a>
<!-- ### Pruning batches -->
### Pruning batches

<!-- Completed batch records stay in the database until you prune them. `queue:prune-batches` removes batches that finished more than 24 hours ago. Pass `--hours` to keep them longer, and [schedule](scheduling.md) the command daily in `commands/schedule.go`: -->
完了したバッチのレコードは、削除するまでデータベースに残ります。`queue:prune-batches` は完了から 24 時間を超えたバッチを削除します。より長く保持するには `--hours` を渡し、`commands/schedule.go` でコマンドを毎日 [schedule](scheduling.md) します。

```go
func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Command("queue:prune-batches --hours=48").Daily()
}
```

<!-- Pass `--unfinished=N` to also prune unfinished batches older than `N` hours, or `--cancelled=N` for cancelled batches. Only prune unfinished batches you no longer plan to retry, since their callbacks will never run once deleted. -->
`N` 時間より古い未完了バッチも削除するには `--unfinished=N` を、キャンセル済みには `--cancelled=N` を渡します。削除するとコールバックは実行されなくなるため、再試行する予定のない未完了バッチだけを削除してください。

<a name="running-the-worker"></a>
<!-- ## Running the worker -->
## Running the worker

<!-- Start a queue worker with the `queue:work` command to begin processing queued jobs: -->
`queue:work` コマンドでキューワーカーを起動し、キューのジョブ処理を開始します。

```shell
laravel queue:work
```

<!-- The worker runs continuously until you stop it, printing each job's name without the leading `app/`, its outcome, and its duration: -->
ワーカーは停止するまで動作し続け、各ジョブの先頭の `app/` を除いた名前、結果、実行時間を出力します。

```text
◆ jobs.ProcessPodcast  412.4ms
▲ jobs.SendInvoice retrying  18.2ms
  the payment service timed out
```

<!-- Because workers are long-lived processes, they keep running the code they started with until restarted. During local development, you may use `npm run dev` instead of managing a separate worker terminal. It starts your web server, queue worker, scheduler, and Vite dev server together, and restarts the server and worker whenever your Go code or `.env` file changes: -->
ワーカーは長時間動作するプロセスなので、再起動するまで起動時のコードを実行し続けます。ローカル開発では、別のワーカー用ターミナルを管理せずに `npm run dev` を使えます。Web サーバー、キューワーカー、スケジューラー、Vite 開発サーバーをまとめて起動し、Go コードや `.env` が変わるたびにサーバーとワーカーを再起動します。

```shell
npm run dev
```

<a name="worker-options"></a>
<!-- ### Worker options -->
### Worker options

<!-- By default, the worker processes the default queue on your default connection. You may pass a specific connection name or list multiple queues in priority order. When listing multiple queues, the worker drains higher-priority queues before pulling from lower-priority ones: -->
デフォルトでは、ワーカーはデフォルト接続のデフォルトキューを処理します。特定の接続名を渡したり、複数のキューを優先順に指定したりできます。複数指定した場合、優先度の高いキューをすべて処理してから低いキューを取得します。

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
| オプション | 説明 | デフォルト |
| --- | --- | --- |
| `CONNECTION` | 処理するキュー接続 | デフォルトの接続 |
| `--queue=high,default` | 処理するキュー（優先順位順） | 接続のデフォルトキュー |
| `--concurrency=4` | 同時に処理するジョブ数 | `1` |
| `--sleep=3` | 処理可能なジョブがない場合に再度ポーリングするまで待機する秒数 | `3` |
| `--max-jobs=1000` | 指定された数のジョブを処理した後に終了する | 制限なし |
| `--max-time=3600` | 指定した秒数だけ実行した後に終了 | 制限なし |
| `--stop-when-empty` | 監視対象のすべてのキューが空になったら終了する | オフ |

<!-- Before exiting, the worker finishes any jobs currently in flight. -->
ワーカーは現在実行中のジョブを完了してから終了します。

<a name="worker-concurrency"></a>
<!-- ### Worker concurrency -->
### Worker concurrency

<!-- To process multiple jobs concurrently within a single worker process, pass `--concurrency`: -->
一つのワーカープロセスで複数のジョブを同時に処理するには、`--concurrency` を渡します。

```shell
laravel queue:work --concurrency=8
```

<!-- Each job runs in a goroutine of its own, so concurrency works best for jobs that spend their time waiting on the network or the database. You may also run multiple worker processes across one or more servers; each job is claimed by only one worker. -->
各ジョブは独自のゴルーチンで動作するため、ネットワークやデータベースの待ち時間が長いジョブで並行処理が特に有効です。一つ以上のサーバーで複数のワーカープロセスを動かすこともでき、各ジョブを確保するワーカーは一つだけです。

<a name="running-workers-in-production"></a>
<!-- ### Running workers in production -->
### Running workers in production

<!-- In production, run your queue workers under a process supervisor such as systemd or Supervisor, so they restart automatically if they exit: -->
本番環境では systemd や Supervisor などのプロセス監視ツールでキューワーカーを動かし、終了時に自動で再起動させます。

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
ワーカーは `SIGTERM` を受け取ると新しいジョブを取得せず、実行中のジョブの完了を待ちます。最終試行でタイムアウトしても `Failed` メソッドを実行できるよう、監視ツールの停止タイムアウトを最長ジョブの `Timeout` の 2 倍より長く設定します。

<!-- If a worker is killed abruptly or its server crashes, another worker reclaims its in-flight jobs roughly a minute later. The interrupted run counts as one attempt. -->
ワーカーが強制終了されたりサーバーがクラッシュしたりすると、約 1 分後に別のワーカーが実行中だったジョブを取得します。中断された実行も 1 回の試行として数えます。

<a name="laravel-cloud-workers"></a>
<!-- ### Running workers on Laravel Cloud -->
### Running workers on Laravel Cloud

<!-- When deploying to [Laravel Cloud](https://laravel.com/cloud) with [managed queues](#laravel-cloud), you don't need to configure systemd or Supervisor, or size worker clusters by hand. Laravel Cloud continuously monitors your queues and scales worker concurrency automatically based on queue depth, job latency, and throughput. -->
[managed queues](#laravel-cloud) を使って [Laravel Cloud](https://laravel.com/cloud) にデプロイする場合、systemd や Supervisor の設定やワーカークラスターの手動サイジングは不要です。Laravel Cloud はキューを継続的に監視し、キューの深さ、ジョブの遅延、スループットに応じてワーカーの同時実行数を自動調整します。

<!-- During traffic spikes, Laravel Cloud starts additional workers to drain backlogs before wait times build up. When your queues are idle, workers may scale down to zero, so you aren't paying for idle compute between bursts. Workers also roll over automatically on every deployment, and the Laravel Cloud dashboard shows queue depth, throughput, and failed jobs in real time. -->
トラフィックが急増すると、Laravel Cloud は待ち時間が長くなる前に滞留ジョブを処理する追加ワーカーを起動します。キューが空いているとワーカーをゼロまで縮小でき、トラフィックの合間の待機中コンピューティングに料金を払わずに済みます。ワーカーはデプロイごとに自動で入れ替わり、ダッシュボードでキューの深さ、スループット、失敗ジョブをリアルタイムに確認できます。

<a name="restarting-workers"></a>
<!-- ### Restarting workers -->
### Restarting workers

<!-- Because workers keep running the code they started with, restart them on every deploy. Running `queue:restart` signals all running workers to finish their current jobs and exit gracefully, so your process supervisor can start them with the new release: -->
ワーカーは起動時のコードを実行し続けるため、デプロイのたびに再起動します。`queue:restart` はすべての実行中ワーカーに、現在のジョブを完了して正常終了するよう通知し、プロセス監視ツールが新しいリリースで起動できるようにします。

```shell
laravel queue:restart
```

<!-- Workers read restart signals from your [queue cache store](#configuration), so use a shared store like `database` or `redis`. -->
ワーカーは再起動シグナルを[queue cache store](#configuration)から読み取るため、`database`や`redis`などの共有ストアを使用してください。

<a name="pausing-queues"></a>
<!-- ### Pausing queues -->
### Pausing queues

<!-- To stop workers from claiming jobs from a specific queue without shutting the workers down (for example, during maintenance), pause the queue. Specify `connection:queue`, or pass only the queue name to target the default connection: -->
ワーカーをシャットダウンせずに、特定のキューからのジョブ取得を停止するには（メンテナンス中など）、キューを一時停止します。`connection:queue` を指定するか、キュー名のみを渡してデフォルトの接続を対象にします:

```shell
laravel queue:pause database:emails
laravel queue:pause emails
```

<!-- Workers finish any jobs already running and leave new jobs on the paused queue untouched until you resume it with `queue:continue`: -->
ワーカーは実行中のジョブを終え、`queue:continue` で再開するまで、一時停止中のキューの新しいジョブには触れません。

```shell
laravel queue:continue database:emails
```

<!-- Pass `--all` to `queue:pause` or `queue:continue` to pause or resume every queue across all connections. Workers read pause and restart signals from the same [queue cache store](#configuration). -->
すべての接続のすべてのキューを一時停止または再開するには、`queue:pause`または`queue:continue`に`--all`を渡します。ワーカーは一時停止シグナルと再起動シグナルを同じ[queue cache store](#configuration)から読み取ります。

<a name="counting-jobs"></a>
<!-- ### Counting jobs -->
### Counting jobs

<!-- To monitor queue depth, call `Sizes` on the application's queue (for example, from a scheduled health check that alerts you when a queue backs up): -->
キュー内のジョブ数を監視するには、アプリケーションのキューで `Sizes` を呼び出します（たとえば、キューにジョブが滞留したときに通知する定期的なヘルスチェックから呼び出します）:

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
`Pending` は実行可能なジョブ、`Delayed` は遅延待ちのジョブ、`Reserved` は処理中のジョブを示します。ジョブ数を数えられないドライバーでは `ok` が false になります。

<a name="failed-jobs"></a>
<!-- ## Failed jobs -->
## Failed jobs

<!-- Things don't always go as planned. When a job fails permanently, Laravel records it in the `failed_jobs` table. Run `queue:failed` to inspect failed jobs, ordered with the most recent first: -->
物事が常に予定どおりに進むとは限りません。ジョブが恒久的に失敗すると、Laravel は `failed_jobs` テーブルに記録します。`queue:failed` を実行すると、新しい順に失敗ジョブを確認できます。

```shell
laravel queue:failed
```

<!-- To retry a failed job, pass its ID to `queue:retry`, or pass `all` to retry every failed job. Retried jobs are pushed back onto their original connection and queue with a fresh attempt count: -->
失敗ジョブを再試行するには `queue:retry` に ID を渡し、すべて再試行するには `all` を渡します。再試行するジョブは試行回数をリセットし、元の接続とキューへ戻します。

```shell
laravel queue:retry 01a1cd68-56b9-7d71-b378-e1ee2d238aa1
laravel queue:retry all
```

<!-- When you retry a [unique job](#unique-jobs), Laravel takes a fresh lock. If another dispatch holds the lock, `queue:retry` leaves the failed job in place so you can retry it later. -->
[unique job](#unique-jobs)を再試行すると、Laravelは新たにロックを取得します。別のディスパッチがロックを保持している場合、`queue:retry`は失敗したジョブをそのまま残すため、後で再試行できます。

<!-- To delete a single failed job, pass its ID to `queue:forget`. To clear the entire table, run `queue:flush`, or pass `--hours=48` to delete only jobs that failed more than 48 hours ago. You may [schedule](scheduling.md) `queue:flush` to keep the table manageable: -->
失敗ジョブを一つ削除するには `queue:forget` に ID を渡します。テーブル全体を空にするには `queue:flush` を実行し、失敗から 48 時間を超えたものだけ削除するには `--hours=48` を渡します。テーブルの規模を管理するため、`queue:flush` を [schedule](scheduling.md) できます。

```shell
laravel queue:forget 01a1cd68-56b9-7d71-b378-e1ee2d238aa1
laravel queue:flush --hours=48
```

<!-- To delete all pending jobs from a queue (like emails queued by mistake), run `queue:clear`: -->
キューから保留中のジョブをすべて削除するには（誤ってキューに追加されたメールなど）、`queue:clear` を実行します:

```shell
laravel queue:clear database --queue=emails
```

<!-- Because clearing can't be undone, `queue:clear` asks for confirmation in production. Pass `--force` to skip the prompt. -->
クリアは元に戻せないため、本番環境では`queue:clear`が確認を求めます。確認を省略するには、`--force`を渡します。

<!--
> [!NOTE]
> When using [Laravel Cloud managed queues](#laravel-cloud), permanently failed jobs are tracked in the Laravel Cloud dashboard rather than your database's `failed_jobs` table. You can inspect error details and payloads, retry individual or bulk failed jobs, and delete failed records directly from the dashboard without running commands against your server.
-->
> [!NOTE]
> [Laravel Cloud managed queues](#laravel-cloud) を使用している場合、失敗が確定したジョブは、データベースの `failed_jobs` テーブルではなく Laravel Cloud ダッシュボードで追跡されます。サーバーに対してコマンドを実行することなく、ダッシュボードから直接、エラーの詳細やペイロードを確認したり、失敗したジョブを個別または一括で再試行したり、失敗レコードを削除したりできます。

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- Workers dispatch [events](events.md) as they process jobs, so you may record how long jobs take or report failed jobs to a service of your own. Both `queue.JobProcessed` and `queue.JobFailed` have a `Job` field of type `queue.JobInfo` describing the job: its `ID`, `Name`, `Connection`, `Queue`, and `Attempt` number, starting at 1. -->
ワーカーはジョブ処理時に [events](events.md) をディスパッチするため、所要時間の記録や独自サービスへの失敗報告ができます。`queue.JobProcessed` と `queue.JobFailed` はどちらも、ジョブを表す `queue.JobInfo` 型の `Job` フィールドを持ちます。そこには `ID`、`Name`、`Connection`、`Queue`、1 から始まる `Attempt` 番号が含まれます。

<!-- `JobProcessed` fires after every attempt with `Duration` and `Outcome`, which is one of `queue.Succeeded`, `queue.Released`, `queue.Deleted`, `queue.Debounced`, `queue.MissingModels`, `queue.Retrying`, or `queue.Failed`. For `queue.Retrying` and `queue.Failed` outcomes, and for `queue.Released` when a rate limit releases the job, `Err` is non-nil with that error. Otherwise, `Err` is `nil`. A job the worker deleted because [a model's row was deleted](#models-in-jobs) reports `queue.MissingModels`, so you may count or alert on those jobs without failing them. For example, this listener logs a warning whenever a job takes longer than 30 seconds: -->
`JobProcessed`は各試行の後に`Duration`と`Outcome`を伴って発火します。後者は`queue.Succeeded`、`queue.Released`、`queue.Deleted`、`queue.Debounced`、`queue.MissingModels`、`queue.Retrying`、`queue.Failed`のいずれかです。結果が`queue.Retrying`または`queue.Failed`の場合、およびレート制限によってジョブがキューに戻されたときの`queue.Released`の場合、`Err`はnilではなく、そのエラーが設定されます。それ以外の場合、`Err`は`nil`です。[a model's row was deleted](#models-in-jobs)のためにワーカーが削除したジョブは`queue.MissingModels`を報告するため、ジョブを失敗させることなく、これらのジョブをカウントしたりアラートを出したりできます。たとえば、次のリスナはジョブに30秒を超える時間がかかるたびに警告をログに記録します。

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
`laravel.Listen(WarnAboutSlowJobs)` で `listeners.All` にリスナを登録します。これらのリスナの完了を待つものはないため、返されたエラーはワーカーが記録します。

<!-- `JobFailed` fires once a job fails permanently, after its `Failed` method has run. Because the worker already logs failed jobs, listen for `JobFailed` when you want custom alerting or metrics. Along with `Job`, it provides `Err`, which you may inspect with `errors.AsType` or `errors.Is`: -->
`JobFailed` はジョブが恒久的に失敗し、その `Failed` メソッドの実行後に発生します。ワーカーはすでに失敗をログに記録するため、独自の通知やメトリクスが必要な場合に `JobFailed` をリッスンします。`Job` に加えて `Err` を提供し、`errors.AsType` や `errors.Is` で調べられます。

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
`Err` で照合できる一般的なエラー型は次のとおりです。

<!--
| Error type | Cause |
| --- | --- |
| `*queue.TimeoutError` | The attempt exceeded the job's configured `Timeout` |
| `*queue.MissingModelsError` | A [model field](#models-in-jobs)'s database row was deleted before a job with `FailWhenMissingModels` ran |
| `*queue.PanicError` | The job panicked |
| `*rate.TooManyAttemptsError` | A rate-limited job couldn't run before its `RetryFor` window expired |
| Application errors | Any error returned from `Handle` or passed to `queue.Fail(err)` |
-->
| エラーの種類 | 原因 |
| --- | --- |
| `*queue.TimeoutError` | 試行がジョブに設定された `Timeout` を超えた |
| `*queue.MissingModelsError` | `FailWhenMissingModels` を持つジョブが実行される前に、[model field](#models-in-jobs) のデータベース行が削除された |
| `*queue.PanicError` | ジョブでパニックが発生した |
| `*rate.TooManyAttemptsError` | レート制限されたジョブが、`RetryFor` の期間が終了する前に実行できなかった |
| アプリケーションエラー | `Handle` から返された、または `queue.Fail(err)` に渡された任意のエラー |

<!-- The `sync` connection and `DispatchSync` don't dispatch these events. -->
`sync` 接続と `DispatchSync` はこれらのイベントをディスパッチしません。

<a name="writing-a-driver"></a>
<!-- ## Writing a driver -->
## Writing a driver

<!-- Packages may support additional queue backends, such as Cloudflare Queues, by adding a custom driver. Implement `queue.Driver` to push, reserve, and clear jobs, and `queue.Reserved` to manage each reserved job's lease and completion. Laravel's worker handles retries, timeouts, and failed job recording, renewing active reservations every `queue.Heartbeat` against a `queue.Lease` duration, so a driver only manages job storage and reservation. -->
パッケージはカスタムドライバーを追加し、Cloudflare Queues などのキューバックエンドをサポートできます。ジョブの投入、予約、削除用に `queue.Driver` を、予約済みジョブのリースと完了の管理用に `queue.Reserved` を実装します。Laravel のワーカーが再試行、タイムアウト、失敗記録を処理し、`queue.Heartbeat` ごとにアクティブな予約を `queue.Lease` の期間で更新するため、ドライバーは保存と予約のみを管理します。

<!-- Here is an example driver for Cloudflare Queues' HTTP pull API, using Laravel's [HTTP client](http-client.md): -->
次は、Laravel の [HTTP client](http-client.md) を使った Cloudflare Queues の HTTP pull API 向けドライバーの例です。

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
予約が失効し別のワーカーがジョブを確保した場合、`Renew`、`Delete`、`Release` から false を返します。これにより現在のワーカーはそのジョブの操作をやめます。一括投入用の `queue.BulkPusher`、`queue.Sizes` を報告する `queue.Sizer` も実装できます。バックエンド自体が失敗を記録する場合、予約済みジョブに `queue.Failer` を実装できます。

<!-- Add a connection that uses your driver in your options' `Register` function in `bootstrap/app.go` (or a package's `Register` method), reading any settings your driver expects from `app.Env()`: -->
`bootstrap/app.go` のオプションの `Register` 関数、またはパッケージの `Register` メソッドで、ドライバーを使う接続を追加します。必要な設定は `app.Env()` から読み取ります。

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
デフォルト接続にするには `QUEUE_CONNECTION=cloudflare` を設定します。パッケージは、アプリケーションの `Options.Jobs` とともに `Registrar.Jobs` で独自のジョブ型を登録します。

<!-- To check that your driver keeps the contract the worker relies on, run `queuetest.TestDriver` against a real backend in your driver's tests: -->
ドライバーがワーカーの依存する契約を満たすか確認するには、ドライバーのテストで実際のバックエンドに対して `queuetest.TestDriver` を実行します。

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
> Laravel は、アプリケーションの存続期間中、各接続のドライバー値をすべてのディスパッチとすべてのワーカー goroutine で共有するため、そのメソッドは並行して安全に使用できる必要があります。TCP プロトコルに基づくドライバーは接続プールまたは再接続機能を持つクライアントを保持し、HTTP クライアントに基づくドライバーは、例のように `httpclient.New` のクライアントを1つ保持する必要があります。このクライアントはリクエスト間で接続を再利用します。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When testing code that dispatches jobs, you typically want to verify that the right job was queued without executing it, and then test the job's logic independently. -->
ジョブをディスパッチするコードのテストでは、通常はジョブを実行せずに正しいものがキューに入ったか確認し、そのロジックを別にテストします。

<!-- In tests, Laravel routes all jobs to the `sync` connection by default, even when a job, chain, batch, or queued notification names another connection. Unless you fake the queue, dispatched jobs execute immediately. To [test against a real queue](#testing-the-worker), give the test a queue connection with `laraveltest.Queue`. -->
テストでは、ジョブ、チェーン、バッチ、キュー通知が別の接続を指定しても、Laravel はデフォルトで全ジョブを `sync` 接続へ送ります。キューをフェイクにしない限り、ディスパッチしたジョブはすぐ実行されます。[test against a real queue](#testing-the-worker) を行うには、`laraveltest.Queue` でキュー接続をテストに指定します。

<a name="faking-the-queue"></a>
<!-- ### Faking the queue -->
### Faking the queue

<!-- Call `queuetest.New` with your test's client to intercept dispatched jobs without pushing or executing them, then assert against the returned fake: -->
テストのクライアントで `queuetest.New` を呼ぶと、投入や実行をせずにディスパッチを捕捉できます。その後、返されたフェイクに対してアサーションを行います。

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
マッチ関数は `queuetest.Job` を受け取ります。これは、ジョブを `Job` に保持し、その `ID`、`Connection`、`Queue`、`Delay` も保持します。`Connection` はディスパッチ時に要求された接続を反映し、`Delay` は `time.Duration` なので、直接比較できます（`job.Delay == 10*time.Minute`）。同じ任意のマッチ関数を受け取る `AssertNotPushed[T]()` や、`AssertNothingPushed()` を使ってアサーションを行うこともできます。また、`Pushed[T]()` は、ある型の記録されたジョブを返します。

<!-- The fake respects database transactions and records jobs only after commit. It also tracks [unique jobs](#unique-jobs) without taking locks in your application's cache, and stores and reads back each job as the queue would, so a job the queue can't store fails your test immediately. -->
フェイクはデータベーストランザクションを尊重し、コミット後にのみジョブを記録します。また、アプリケーションのキャッシュでロックを取得せずに[unique jobs](#unique-jobs)を追跡し、キューと同じ方法で各ジョブを保存して読み戻します。そのため、キューに保存できないジョブがあると、テストはすぐに失敗します。

<!-- To fake only specific job types, or fake everything except certain jobs, pass `queuetest.Only` or `queuetest.Except` with a value of each type. Unfaked jobs dispatch normally: -->
特定のジョブ型だけをフェイクにする場合や、特定のジョブ以外をすべてフェイクにする場合は、各型の値とともに `queuetest.Only` または `queuetest.Except` を渡します。フェイクにしないジョブは通常どおりディスパッチされます。

```go
queued := queuetest.New(client, queuetest.Only(jobs.ProcessPodcast{}))
queued := queuetest.New(client, queuetest.Except(jobs.SendInvoice{}))
```

<a name="testing-a-job"></a>
<!-- ### Testing a job -->
### Testing a job

<!-- To test a job's `Handle` method directly, execute a single attempt with `client.Attempt` and assert on the outcome. For example, this test verifies that the [`ProcessPodcast` job](#releasing-deleting-and-failing) releases itself when the upload hasn't finished: -->
ジョブの `Handle` メソッドを直接テストするには、`client.Attempt` で 1 回の試行を実行し、結果を検証します。たとえば次のテストは、アップロードが終わっていない場合に [`ProcessPodcast` job](#releasing-deleting-and-failing) がキューに戻ることを確認します。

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
ジョブはワーカー上と同様に [middleware](#job-middleware) を通り、テストアプリケーションの [services](#services-in-jobs) にアクセスします。実際に請求せずに請求書を決済するジョブをテストするには、[Replacing dependencies](testing.md#replacing-dependencies) のように、決済クライアントをフェイクのプロバイダーと通信するものに置き換えます。

```go
client := tests.New(t)
services.From(client.Context()).Billing = fakeBilling

client.Attempt(jobs.ChargeInvoice{InvoiceID: 42}).AssertSucceeded()
```

<!-- Pass `queuetest.Number(3)` to simulate a specific retry count for `Number()`. Available outcome assertions include `AssertSucceeded`, `AssertReleased`, `AssertReleasedAfter`, `AssertDeleted`, `AssertFailed`, and `AssertFailedWith(target)`, which checks the error with `errors.Is`. Test attempts run once without retrying or calling `Failed`. -->
`Number()` に特定の試行回数を再現するには、`queuetest.Number(3)` を渡します。結果のアサーションには `AssertSucceeded`、`AssertReleased`、`AssertReleasedAfter`、`AssertDeleted`、`AssertFailed`、そして `errors.Is` でエラーを確認する `AssertFailedWith(target)` があります。テストの試行は、再試行や `Failed` の呼び出しをせずに 1 回だけ実行します。

<a name="testing-chains"></a>
<!-- ### Testing chains -->
### Testing chains

<!-- The [queue fake](#faking-the-queue) records each chain alongside its first job. Use `AssertChained` with the first job's type and a value of each chained job's type to verify the chain's order: -->
[queue fake](#faking-the-queue) は各チェーンを先頭のジョブとともに記録します。`AssertChained` に最初のジョブの型と、後続の各ジョブ型の値を渡して、順序を検証します。

```go
queued := queuetest.New(client)

client.Post("/orders/42/ship", nil).AssertRedirect("/orders/42")

queued.AssertChained[jobs.ShipOrder](jobs.RecordShipment{}, jobs.UpdateInventory{})
```

<!-- To inspect the payloads of later jobs in the chain, read the recorded job's `Chain` inside `AssertPushed`: -->
チェーン内の後続ジョブのペイロードを確認するには、`AssertPushed` 内で記録済みジョブの `Chain` を読み取ります。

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
`AssertPushedWithoutChain[T]()` は、後続チェーンなしでジョブを単独ディスパッチしたことを確認します。

<!-- To test a job that [dynamically modifies its chain](#adding-jobs-to-the-chain), run it with [`client.Attempt`](#testing-a-job) and call `AssertChained` with a value of each added job's type, in the order they would run. The result's `Chained` field holds the added jobs themselves, so you may check their fields: -->
[dynamically modifies its chain](#adding-jobs-to-the-chain) を行うジョブをテストするには、[`client.Attempt`](#testing-a-job) で実行してから、追加した各ジョブ型の値を実行順に `AssertChained` へ渡します。結果の `Chained` フィールドには追加したジョブ自体があり、そのフィールドも確認できます。

```go
client.Attempt(jobs.ProcessPodcast{PodcastID: podcast.ID}).
	AssertSucceeded().
	AssertChained(jobs.TranscribePodcast{}, jobs.NotifyHosts{}, jobs.UpdatePodcastFeed{})
```

<a name="testing-batches"></a>
<!-- ### Testing batches -->
### Testing batches

<!-- The [queue fake](#faking-the-queue) intercepts dispatched batches without writing to the batch tables or executing their jobs. Assert on dispatched batches with `AssertBatched`: -->
[queue fake](#faking-the-queue) は、バッチテーブルへの書き込みやジョブの実行をせずに、ディスパッチされたバッチを捕捉します。`AssertBatched` でそのバッチを検証します。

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
マッチ関数内では、バッチの `Then`、`Catch`、`Finally` コールバックと `AllowFailures` も確認できます。ディスパッチしたバッチ数を調べるには `queued.AssertBatchCount(n)` を、ゼロ件を確認するには `queued.AssertNothingBatched()` を呼びます。

<!-- When you want to assert on the jobs inside a batch without indexing into `batch.Jobs` or unwrapping chains by hand, use `AssertBatchedJob` or `AssertBatchedJobTimes`. These assertions search every dispatched batch and flatten any chains inside a batch: -->
`batch.Jobs`をインデックスで参照したり、チェーンを手動で展開したりせずにバッチ内のジョブをアサートしたい場合は、`AssertBatchedJob`または`AssertBatchedJobTimes`を使用します。これらのアサーションは、ディスパッチされたすべてのバッチを検索し、バッチ内のチェーンをすべてフラット化します。

```go
queued.AssertBatchedJob[jobs.ImportCsv]()
queued.AssertBatchedJobTimes[jobs.ImportCsv](3)

queued.AssertBatchedJob(func(job jobs.ImportCsv) bool {
	return job.From == 1 && job.To == 100
})
```

<!-- You may also call `BatchedJobs[T]()` to retrieve every batched job of a type in dispatch order. -->
`BatchedJobs[T]()`を呼び出して、ある型のバッチに含まれるすべてのジョブをディスパッチ順に取得することもできます。

<!-- Because the fake doesn't run batch callbacks, you may test a callback by calling its method directly with `client.Context()`, building a `*queue.Batch` when the method takes one: -->
フェイクはバッチのコールバックを実行しないため、`client.Context()` でメソッドを直接呼んでテストできます。メソッドが `*queue.Batch` を受け取る場合は、それを作成して渡します。

```go
batch := &queue.Batch{TotalJobs: 3}

if err := (jobs.ImportFinished{ImportID: 7}).Finally(client.Context(), batch); err != nil {
	t.Fatal(err)
}
```

<!-- To test a job that adds jobs to its batch or cancels it, pass `queuetest.InBatch()` to `client.Attempt`, then read the result's `AddedToBatch` or call `AssertBatchCancelled()`. For example, this test checks that [`SplitImport`](#adding-jobs-and-cancelling-batches) adds three jobs for an import of 300 rows, and that `ImportCsv` cancels its batch when its import has been deleted: -->
バッチにジョブを追加したりキャンセルしたりするジョブをテストするには、`client.Attempt` に `queuetest.InBatch()` を渡し、結果の `AddedToBatch` を読むか `AssertBatchCancelled()` を呼びます。たとえば次のテストは、[`SplitImport`](#adding-jobs-and-cancelling-batches) が 300 行のインポートに 3 ジョブを追加し、インポートが削除されていれば `ImportCsv` がバッチをキャンセルすることを確認します。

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
ジョブを一貫してテストするには、テストデータベースでマイグレーションを実行し、`laraveltest.Queue` でジョブを `database` 接続に送ります。ジョブはディスパッチ時には実行されず、テストでワーカーを動かすまで `jobs` テーブルで待機します。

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
