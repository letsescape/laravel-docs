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
Webアプリケーションを構築していると、アップロードされたポッドキャストのトランスコードやメールの一括送信など、ユーザーを待たせたまま実行するには時間がかかりすぎる処理が必要になることがあります。キューを使うと、その処理をジョブとしてワーカーに渡せるため、アプリケーションはすぐに応答し、ワーカーが少し後に別のプロセスで処理を実行します。

<!-- A job is a struct with a `Handle` method that does the work, and its fields hold the data that the work needs. Your handler dispatches the job with `queue.Dispatch`, and a worker that you start with `go run . queue:work` runs it. Laravel can keep queued jobs in your database, Redis, Amazon SQS, or Laravel Cloud's managed queues, and your jobs need no changes when you move from one to another. -->
ジョブは、処理を実行する`Handle`メソッドを持つ構造体で、そのフィールドには処理に必要なデータを保持します。ハンドラーが`queue.Dispatch`でジョブをディスパッチし、`go run . queue:work`で起動したワーカーがそれを実行します。Laravelは、キューに入れたジョブをデータベース、Redis、Amazon SQS、またはLaravel Cloudのマネージドキューに保存でき、これらの間で移行する際にジョブを変更する必要はありません。

<!-- For quick work that you can afford to lose in a crash, [`r.Background`](context.md#background-work) runs the work in the same process without a queue. Some features also queue their work for you. [Mail](mail.md#queueing-mail) and [notifications](notifications.md#queueing-notifications) send from a worker when you call `Queue` in place of `Send`, and a [queued listener](events.md#queued-listeners) runs an event's listener on the queue. -->
クラッシュで失われても問題のない短時間の処理には、[`r.Background`](context.md#background-work)を使うと、キューを使わずに同じプロセス内で処理を実行できます。一部の機能は、処理をキューに入れることもできます。[Mail](mail.md#queueing-mail)と[notifications](notifications.md#queueing-notifications)は、`Send`の代わりに`Queue`を呼び出すとワーカーから送信を行い、[queued listener](events.md#queued-listeners)はイベントのリスナーをキュー上で実行します。

<a name="connections-and-queues"></a>
<!-- ### Connections and queues -->
### Connections and queues

<!-- Before you dispatch a job, you need to know the difference between connections and queues. A connection is a backend that keeps jobs, such as your database or a Redis server. A queue is a named list of jobs on a connection, and a connection may have any number of them. -->
ジョブをディスパッチする前に、接続とキューの違いを理解しておく必要があります。接続は、データベースやRedisサーバーなど、ジョブを保存するバックエンドです。キューは接続上にある名前付きのジョブリストで、1つの接続にいくつでも作成できます。

<!-- Every connection has a default queue, named `default`, and a job joins it unless you send the job to another queue. Separate queues let you prioritize work. For example, you may send urgent jobs to a `high` queue and have the worker run them first: -->
すべての接続には`default`という名前のデフォルトキューがあり、別のキューにジョブを送信しない限り、ジョブはそのキューに入ります。キューを分けることで、処理に優先順位を付けられます。たとえば、緊急のジョブを`high`キューに送信し、ワーカーに優先して実行させることができます:

```shell
go run . queue:work --queue=high,default
```

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- `QUEUE_CONNECTION` in your `.env` file chooses the default connection. When `DATABASE_URL` is set, it defaults to `database`, so jobs go into a `jobs` table on your database. Without a database, it defaults to `sync`. You may choose another default connection, or move a connection's jobs to another table, database, or Redis server, with these variables: -->
`.env`ファイル内の`QUEUE_CONNECTION`でデフォルトの接続を選択します。`DATABASE_URL`が設定されている場合、デフォルトは`database`になるため、ジョブはデータベースの`jobs`テーブルに格納されます。データベースがない場合、デフォルトは`sync`です。以下の変数を使うと、別のデフォルト接続を選択したり、接続のジョブを別のテーブル、データベース、またはRedisサーバーに移動したりできます:

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `QUEUE_CONNECTION` | The default connection | `database`, or `sync` without a database |
| `DB_QUEUE_CONNECTION`, `DB_QUEUE_TABLE`, `DB_QUEUE` | The `database` connection's [database connection](database.md#using-more-than-one-database), table, and default queue | The default database, `jobs`, and `default` |
| `DB_QUEUE_FAILED_CONNECTION`, `DB_QUEUE_FAILED_TABLE` | Where [failed jobs](#failed-jobs) are kept | The default database and `failed_jobs` |
| `REDIS_QUEUE_CONNECTION`, `REDIS_QUEUE` | The `redis` connection's [Redis connection](#redis) and default queue | `default` and `default` |
| `SQS_QUEUE` and the [SQS variables](#amazon-sqs) | The `sqs` connection's default queue and its SQS queues | `default` |
-->
| 変数 | 設定対象 | デフォルト |
| --- | --- | --- |
| `QUEUE_CONNECTION` | デフォルトの接続 | `database`、データベースがない場合は `sync` |
| `DB_QUEUE_CONNECTION`, `DB_QUEUE_TABLE`, `DB_QUEUE` | `database` 接続の [database connection](database.md#using-more-than-one-database)、テーブル、デフォルトキュー | デフォルトのデータベース、`jobs`、`default` |
| `DB_QUEUE_FAILED_CONNECTION`, `DB_QUEUE_FAILED_TABLE` | [failed jobs](#failed-jobs)の保存先 | デフォルトのデータベースと`failed_jobs` |
| `REDIS_QUEUE_CONNECTION`, `REDIS_QUEUE` | `redis` 接続の [Redis connection](#redis) とデフォルトキュー | `default` と `default` |
| `SQS_QUEUE` と [SQS variables](#amazon-sqs) | `sqs` 接続のデフォルトキューとその SQS キュー | `default` |

<!-- Laravel keeps the connections in `cfg.Queue.Connections`. You may add your own, and several connections may use the same driver with different settings. Change them in your options' [`configure` function](configuration.md#changing-laravels-configuration), which Laravel runs for your application and its tests. For example, this `reports` connection keeps its jobs in a `report_jobs` table on the `reporting` [database connection](database.md#using-more-than-one-database): -->
Laravelは接続を`cfg.Queue.Connections`に保持します。独自の接続を追加でき、複数の接続で同じドライバーを異なる設定で使用できます。接続の変更は、オプションの[`configure` function](configuration.md#changing-laravels-configuration)で行います。Laravelはこれをアプリケーションとそのテストで実行します。たとえば、この`reports`接続は、`reporting` [database connection](database.md#using-more-than-one-database)上の`report_jobs`テーブルにジョブを保持します。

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
このセクションの他のGoの例も`configure`に記述し、そこで`cfg`を変更し、`env`を読み取ります。

<a name="drivers"></a>
<!-- ### Drivers -->
### Drivers

<!-- Laravel includes a driver for each place it can keep jobs, and each connection uses one of them: -->
Laravelには、ジョブを保持できる場所ごとにドライバーが用意されており、各接続はいずれかのドライバーを使用します:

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
| ドライバー | ジョブの保存先 |
| --- | --- |
| `database` | データベース接続のいずれかにある [table](#the-jobs-table) 内 |
| `redis` | [Redis](#redis) 内 |
| `sqs` | [Amazon SQS](#amazon-sqs) キュー内 |
| `cloud` | Laravel Cloud が設定する [Laravel Cloud](#laravel-cloud) のマネージドキュー内 |
| `sync` | どこにも保存しません。各ジョブはディスパッチするとすぐに同じプロセス内で実行され、ディスパッチはそのエラーを返します |
| `discard` | どこにも保持しません。このドライバーは各ジョブを破棄します |

<!-- The `sync` connection is handy in local development when you don't want to run a worker, and tests use it by default. To turn queued work off, set `QUEUE_CONNECTION=discard`. -->
`sync` 接続は、ワーカーを実行したくない場合のローカル開発に便利で、テストではデフォルトで使用されます。キューに入れた処理を無効にするには、`QUEUE_CONNECTION=discard` を設定します。

<a name="the-jobs-table"></a>
<!-- ### The jobs table -->
### The jobs table

<!-- The `database` driver keeps jobs in a `jobs` table, and moves the jobs that [fail for good](#failed-jobs) to a `failed_jobs` table, so you can retry them later. Your application's `create_jobs_table` migration creates both tables. The migration also creates the `job_batches` and `job_batch_jobs` tables, where [batches](#job-batches) keep their progress. Run your migrations before you dispatch jobs: -->
`database` ドライバーはジョブを `jobs` テーブルに保存し、[fail for good](#failed-jobs) ジョブを `failed_jobs` テーブルに移動して、後で再試行できるようにします。アプリケーションの `create_jobs_table` マイグレーションが両方のテーブルを作成します。このマイグレーションは、[batches](#job-batches) が進捗を保存する `job_batches` テーブルと `job_batch_jobs` テーブルも作成します。ジョブをディスパッチする前に、マイグレーションを実行してください。

```shell
go run . migrate
```

<!-- If you change `DB_QUEUE_TABLE` or `DB_QUEUE_FAILED_TABLE`, change the table names in that migration too. If you'd rather not keep failed jobs at all, set `cfg.Queue.Failed.Discard = true`. -->
`DB_QUEUE_TABLE` または `DB_QUEUE_FAILED_TABLE` を変更する場合は、そのマイグレーション内のテーブル名も変更してください。失敗したジョブを一切保存したくない場合は、`cfg.Queue.Failed.Discard = true` を設定します。

<a name="redis"></a>
<!-- ### Redis -->
### Redis

<!-- When your workers take thousands of jobs a minute, or you'd rather not have them poll your database, you may keep jobs in Redis. Set `QUEUE_CONNECTION=redis`. -->
ワーカーが毎分数千件のジョブを受け取る場合や、ワーカーにデータベースをポーリングさせたくない場合は、ジョブを Redis に保存できます。`QUEUE_CONNECTION=redis` を設定してください。

<!-- The `redis` connection uses the `default` [Redis connection](redis.md#connections), which `REDIS_URL` and `REDIS_DB` set. It defaults to `redis://127.0.0.1:6379` and database 0. -->
`redis` 接続は、`REDIS_URL` と `REDIS_DB` で設定される `default` [Redis connection](redis.md#connections) を使用します。デフォルトは `redis://127.0.0.1:6379` とデータベース 0 です。

<!-- You may want your jobs on a Redis server of their own, apart from your cache. To keep jobs on another Redis server, add a Redis connection in `cfg.Redis.Connections` and set `REDIS_QUEUE_CONNECTION` to its name: -->
キャッシュとは別に、ジョブ専用の Redis サーバーを用意したい場合もあるでしょう。別の Redis サーバーにジョブを保存するには、`cfg.Redis.Connections` に Redis 接続を追加し、`REDIS_QUEUE_CONNECTION` にその名前を設定します。

```go
cfg.Redis.Connections["queues"] = config.RedisConnection{URL: env.String("REDIS_QUEUES_URL", "redis://queues.internal:6379")}
```

<!-- Laravel doesn't prefix the queue's keys, so applications that share a Redis server need different databases. Failed jobs and [batches](#job-batches) still go to your database, so keep the [jobs table migration](#the-jobs-table) if you use them. -->
Laravel はキューのキーにプレフィックスを付けないため、Redis サーバーを共有するアプリケーションでは、異なるデータベースを使用する必要があります。失敗したジョブと [batches](#job-batches) は引き続きデータベースに保存されるため、それらを使用する場合は [jobs table migration](#the-jobs-table) を残しておいてください。

<a name="blocking"></a>
<!-- #### Blocking -->
#### Blocking

<!-- By default, a worker that finds no job waits for `--sleep` seconds before it checks again, so a job pushed in the meantime waits too. With `BlockFor`, the worker instead waits on Redis for up to that long, and takes a job the moment it's pushed. Set `BlockFor` on the `redis` connection in `configure`: -->
デフォルトでは、ジョブが見つからなかったワーカーは `--sleep` 秒待ってから再確認するため、その間にプッシュされたジョブも待機します。`BlockFor` を使用すると、ワーカーは代わりに Redis 上で最大その時間だけ待機し、ジョブがプッシュされた瞬間に受け取ります。`configure` 内の `redis` 接続に `BlockFor` を設定します。

```go
redisQueue := cfg.Queue.Connections["redis"]
redisQueue.BlockFor = 5 * time.Second
cfg.Queue.Connections["redis"] = redisQueue
```

<a name="amazon-sqs"></a>
<!-- ### Amazon SQS -->
### Amazon SQS

<!-- If your application runs on AWS, you may keep jobs in [Amazon SQS](https://aws.amazon.com/sqs/) queues, so you have no queue server to run. Set `QUEUE_CONNECTION=sqs`. The `sqs` connection reads these variables: -->
アプリケーションが AWS 上で実行されている場合は、ジョブを [Amazon SQS](https://aws.amazon.com/sqs/) キューに保持することで、キューサーバーを運用する必要がなくなります。`QUEUE_CONNECTION=sqs` を設定してください。`sqs` 接続は次の変数を読み取ります:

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
| 変数 | 設定内容 | デフォルト |
| --- | --- | --- |
| `AWS_DEFAULT_REGION` | AWS リージョン | [region AWS finds](filesystem.md#aws-credentials)（例：`AWS_REGION`） |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | アクセスキー | サーバーの IAM ロールなどの [default credential chain](filesystem.md#aws-credentials) |
| `SQS_PREFIX` | 各キューのURLの先頭部分（例：`https://sqs.us-east-1.amazonaws.com/123456789012`） | 各キューの名前でそのURLを調べる |
| `SQS_SUFFIX` | 各キューの名前に付加される文字列（例：`-production`） | なし |
| `SQS_QUEUE` | 接続のデフォルトキュー | `default` |
| `AWS_ENDPOINT_URL_SQS` | ローカルエミュレーターなどの別の SQS エンドポイント | そのリージョンの AWS エンドポイント |
| `SQS_OVERFLOW_ENABLED`, `SQS_OVERFLOW_STORE` | [payloads too large for SQS](#large-payloads)をキャッシュに保存するかどうか、および保存先のキャッシュストア | オフ、デフォルトのキャッシュストア |

<!-- Each queue name is an SQS queue. With the prefix and suffix above, the queue `emails` is `https://sqs.us-east-1.amazonaws.com/123456789012/emails-production`. Laravel doesn't create SQS queues, so create them in AWS first. To have an idle worker wait for jobs on a long poll, set each queue's receive message wait time in AWS, up to 20 seconds. -->
各キュー名は SQS キューを表します。上記のプレフィックスとサフィックスを使用すると、キュー `emails` は `https://sqs.us-east-1.amazonaws.com/123456789012/emails-production` になります。Laravel は SQS キューを作成しないため、先に AWS で作成してください。アイドル状態のワーカーがロングポーリングでジョブを待機するようにするには、AWS で各キューのメッセージ受信待機時間を最大 20 秒に設定してください。

<!-- Failed jobs from SQS go to the [`failed_jobs` table](#the-jobs-table), so keep that migration unless you discard failed jobs. -->
SQS の失敗したジョブは [`failed_jobs` table](#the-jobs-table) に保存されるため、失敗したジョブを破棄する場合を除き、そのマイグレーションを残してください。

<a name="fifo-queues"></a>
<!-- #### FIFO queues -->
#### FIFO queues

<!-- A queue whose name ends in `.fifo` is an SQS FIFO queue, which runs each message group's jobs one at a time, in the order you dispatched them. Laravel puts `SQS_SUFFIX` before `.fifo`, so `orders.fifo` becomes `orders-production.fifo`. Choose a job's group with `OnGroup`. Without `OnGroup`, every job on the queue shares one group. For example, this handler gives each customer a group of their own, so one customer's orders ship in the order they were placed while other customers' orders ship alongside them: -->
名前が `.fifo` で終わるキューは SQS FIFO キューであり、各メッセージグループのジョブをディスパッチされた順に 1 つずつ実行します。Laravel は `SQS_SUFFIX` を `.fifo` の前に配置するため、`orders.fifo` は `orders-production.fifo` になります。ジョブのグループは `OnGroup` で選択します。`OnGroup` を指定しない場合、キュー上のすべてのジョブが 1 つのグループを共有します。たとえば、このハンドラーは各顧客に専用のグループを割り当てるため、ある顧客の注文は注文された順に出荷され、他の顧客の注文はそれと並行して出荷されます。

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
FIFO キューは、重複排除 ID が過去 5 分間の別のジョブの ID と一致するジョブを破棄します。Laravel はデフォルトで各ジョブに一意の ID を割り当てるため、同じジョブを 2 回ディスパッチすると両方が実行されます。顧客が出荷ボタンを 2 回クリックした場合などにジョブが 2 回実行されるのを防ぐには、`DeduplicationID` で独自の ID を指定してください。

```go
_, err := queue.OnQueue("orders.fifo").
	DeduplicationID(fmt.Sprintf("ship-order-%d", order.ID)).
	Dispatch(r, jobs.ShipOrder{OrderID: order.ID})
```

<!-- A FIFO queue can't delay a job, so dispatch delayed jobs to a standard queue. Other drivers ignore `OnGroup` and `DeduplicationID`. -->
FIFO キューではジョブを遅延させられないため、遅延ジョブは標準キューにディスパッチしてください。他のドライバーは `OnGroup` と `DeduplicationID` を無視します。

<a name="large-payloads"></a>
<!-- #### Large payloads -->
#### Large payloads

<!-- An SQS message holds at most 1 MiB, and dispatching a larger job fails. To dispatch larger jobs, set `SQS_OVERFLOW_ENABLED=true`. Laravel then keeps each payload that's too large for SQS in your application's [cache](cache.md), and the worker reads the payload from there. Use a cache store that every process shares, such as `database`. If your default cache store is one that only one process sees, such as `memory`, set `SQS_OVERFLOW_STORE` to the name of a shared store, such as `SQS_OVERFLOW_STORE=redis`. -->
SQS メッセージに格納できるのは最大 1 MiB で、それより大きいジョブのディスパッチは失敗します。より大きいジョブをディスパッチするには、`SQS_OVERFLOW_ENABLED=true` を設定してください。すると Laravel は、SQS には大きすぎる各ペイロードをアプリケーションの [cache](cache.md) に保存し、ワーカーはそこからペイロードを読み取ります。`database` など、すべてのプロセスが共有するキャッシュストアを使用してください。デフォルトのキャッシュストアが `memory` のように 1 つのプロセスからしか参照できないものである場合は、`SQS_OVERFLOW_STORE` に `SQS_OVERFLOW_STORE=redis` などの共有ストアの名前を設定してください。

<a name="laravel-cloud"></a>
<!-- ### Laravel Cloud -->
### Laravel Cloud

<!-- On [Laravel Cloud](https://cloud.laravel.com), managed queues give you queues that scale with your jobs, without SQS queues or credentials of your own to set up. An application with managed queues gets a `cloud` connection with no configuration. Set `QUEUE_CONNECTION=cloud` to use it for every job. -->
[Laravel Cloud](https://cloud.laravel.com) では、マネージドキューにより、独自の SQS キューや認証情報を設定することなく、ジョブに応じてスケールするキューを利用できます。マネージドキューを使用するアプリケーションには、設定不要の `cloud` 接続が提供されます。すべてのジョブで使用するには、`QUEUE_CONNECTION=cloud` を設定してください。

<!-- Managed queues are SQS queues, so they work as the [`sqs` driver](#amazon-sqs) describes, including [FIFO queues](#fifo-queues) and [large payloads](#large-payloads). You may turn on large payloads in Laravel Cloud's queue settings, or with `CLOUD_QUEUE_OVERFLOW_ENABLED=true`, and choose their cache store with `CLOUD_QUEUE_OVERFLOW_STORE`. The Laravel Cloud dashboard shows each job's progress. It also keeps the jobs that fail for good, in place of your `failed_jobs` table, so you retry and delete those jobs from the dashboard. -->
マネージドキューは SQS キューであるため、[FIFO queues](#fifo-queues) と [large payloads](#large-payloads) を含め、[`sqs` driver](#amazon-sqs) の説明どおりに動作します。Laravel Cloud のキュー設定、または `CLOUD_QUEUE_OVERFLOW_ENABLED=true` で大きなペイロードを有効にし、`CLOUD_QUEUE_OVERFLOW_STORE` でそのキャッシュストアを選択できます。Laravel Cloud のダッシュボードには、各ジョブの進行状況が表示されます。また、`failed_jobs` テーブルの代わりに、最終的に失敗したジョブも保持するため、それらのジョブはダッシュボードから再試行および削除します。

<a name="creating-jobs"></a>
<!-- ## Creating jobs -->
## Creating jobs

<!-- A job is a struct with a `Handle(ctx context.Context) error` method. New applications keep their jobs in the `jobs` package, and list a value of each job type in `jobs.All`, so a worker can find a job's type when it runs. The `make:job` command writes a new job and adds it to that list: -->
ジョブは、`Handle(ctx context.Context) error`メソッドを持つ構造体です。新しいアプリケーションでは、ジョブを`jobs`パッケージに配置し、各ジョブ型の値を`jobs.All`に列挙します。これにより、ワーカーは実行時にジョブの型を見つけられます。`make:job`コマンドは、新しいジョブを作成してそのリストに追加します:

```shell
go run . make:job ProcessPodcast
```

<!-- For example, consider a podcast publishing application that processes each uploaded podcast before it's published. This job receives a podcast's ID, and reads the `models.Podcast` when it runs: -->
たとえば、アップロードされた各ポッドキャストを公開前に処理するポッドキャスト配信アプリケーションを考えてみましょう。このジョブはポッドキャストのIDを受け取り、実行時に`models.Podcast`を読み込みます:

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
ジョブを手動で作成する場合は、自分で`jobs.All`に追加してください:

```go
// jobs/jobs.go
package jobs

var All = []any{
	ProcessPodcast{},
}
```

<!-- A job may also live in your own package, beside the code that dispatches it. For example, a `FulfillOrder` job may live in `store`, beside the `store.PlaceOrder` function that queues it. If `FulfillOrder` lived in `jobs`, it would import `store` for its work while `store` imported `jobs` to dispatch it, and Go doesn't allow that import cycle. To write such a job, name its package before the type: -->
ジョブは、それをディスパッチするコードとともに、独自のパッケージに配置することもできます。たとえば、`FulfillOrder`ジョブは、それをキューに入れる`store.PlaceOrder`関数とともに`store`に配置できます。`FulfillOrder`を`jobs`に配置すると、処理のために`store`をインポートする一方で、`store`はジョブをディスパッチするために`jobs`をインポートすることになりますが、Goではこのような循環インポートは許可されていません。このようなジョブを作成するには、型の前にパッケージ名を指定します:

```shell
go run . make:job store.FulfillOrder
```

<!-- The command writes `store/fulfill_order.go` and lists `store.FulfillOrder{}` in `jobs.All`. To learn more about where this code goes, check out the structure guide's section on [business logic](structure.md#business-logic). -->
このコマンドは`store/fulfill_order.go`を作成し、`jobs.All`に`store.FulfillOrder{}`を列挙します。このコードの配置場所について詳しくは、構造ガイドの[business logic](structure.md#business-logic)のセクションを参照してください。

<!-- The queue stores the job's exported fields as JSON until a worker runs it, so a job carries plain data and [models](#models-in-jobs), not database connections or open files. `ProcessPodcast` carries the podcast's ID and reads the podcast when it runs, so it sees the row as it is then, not as it was when you dispatched the job. A `json` tag renames a field, and `json:"-"` leaves one out. -->
キューは、ワーカーがジョブを実行するまで、ジョブのエクスポートされたフィールドをJSONとして保存します。そのため、ジョブが保持するのは通常のデータと[models](#models-in-jobs)であり、データベース接続や開いているファイルではありません。`ProcessPodcast`はポッドキャストのIDを保持し、実行時にポッドキャストを読み込むため、ジョブをディスパッチした時点ではなく、実行時点の行の状態を参照します。`json`タグはフィールドの名前を変更し、`json:"-"`はフィールドを除外します。

<!-- `Handle`'s `ctx` carries the application, so the job reaches the database, the cache, the queue, and your configuration through `ctx`, as a command does. -->
`Handle`の`ctx`はアプリケーションを保持するため、ジョブはコマンドと同様に、`ctx`を通じてデータベース、キャッシュ、キュー、設定にアクセスします。

<a name="models-in-jobs"></a>
<!-- ### Models in jobs -->
### Models in jobs

<!-- A job's fields may hold [models](models.md). Tag a model field `queue:"model"`, and the queue stores only the model's ID. Before `Handle` runs, the worker reads the row again, so the job sees the row as it is then, not as it was when you dispatched the job: -->
ジョブのフィールドには[models](models.md)を保持できます。モデルのフィールドに`queue:"model"`タグを付けると、キューはモデルのIDのみを保存します。`Handle`の実行前に、ワーカーは行を再度読み込みます。そのため、ジョブはディスパッチした時点ではなく、その時点の行の状態を参照します:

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
ID のないモデルではディスパッチに失敗するため、`jobs.SendWelcomeEmail{User: user}` のように、保存済みのモデルを使ってジョブをディスパッチしてください。`*models.User` フィールドもユーザーの ID だけを保存し、nil にすることもできます。`[]models.User` フィールドは各ユーザーの ID を保存します。ワーカーはリレーションを含めずにモデルを読み込むため、`model.Load(ctx, &j.User, "posts")` のように、`Handle` が必要とするリレーションを読み込んでください。

<!-- If a model lives in [another database](database.md#using-more-than-one-database), such as a reporting database, name its connection in the tag: -->
モデルがレポート用データベースなどの [another database](database.md#using-more-than-one-database) にある場合は、タグにその接続名を指定してください。

```go
type SummarizeRegion struct {
	Region models.Region `queue:"model,connection=reporting"`
}
```

<!-- If a model's row is gone by the time the job runs, the job fails for good with a `*queue.MissingModelsError`, because a retry can't bring the row back. The job's `Failed` method doesn't run. A slice field is more forgiving: the worker leaves out the models whose rows are gone, and the job runs with the rest. When a missing row means the work no longer matters, such as a welcome email for a user who has already deleted their account, set the `DeleteWhenMissingModels` option to delete the job instead: -->
ジョブの実行時までにモデルの行がなくなっている場合、再試行してもその行は復元できないため、ジョブは `*queue.MissingModelsError` で恒久的に失敗します。ジョブの `Failed` メソッドは実行されません。スライスフィールドでは、より柔軟に処理されます。ワーカーは行がなくなったモデルを除外し、残りのモデルでジョブを実行します。すでにアカウントを削除したユーザーへのウェルカムメールなど、行がなくなると処理が不要になる場合は、`DeleteWhenMissingModels` オプションを設定して、代わりにジョブを削除してください。

```go
func (SendWelcomeEmail) JobOptions() queue.Options {
	return queue.Options{DeleteWhenMissingModels: true}
}
```

<!-- The job of a [queued listener](events.md#queued-listeners) may hold models in `queue:"model"` fields too. For example, a queued listener of `model.Created[models.User]` may put `e.Model` in a `queue:"model"` field of its job. -->
[queued listener](events.md#queued-listeners) のジョブも、`queue:"model"` フィールドにモデルを保持できます。たとえば、`model.Created[models.User]` のキューに登録されたリスナーは、そのジョブの `queue:"model"` フィールドに `e.Model` を格納できます。

<a name="services-in-jobs"></a>
<!-- ### Services in jobs -->
### Services in jobs

<!-- A job's fields hold data and models, so a job that needs a service of your own, such as a payment provider's client, can't carry it. It reaches your application's [services](structure.md#the-services-directory) from its `ctx` instead, with `services.From`: -->
ジョブのフィールドはデータとモデルを保持するため、決済プロバイダーのクライアントなど、独自のサービスを必要とするジョブに、そのサービスを持たせることはできません。代わりに、`services.From` を使って、ジョブの `ctx` からアプリケーションの [services](structure.md#the-services-directory) にアクセスします。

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
ジョブの `Failed` メソッド、そのミドルウェア、バッチのコールバックも、それぞれの `ctx` からサービスにアクセスします。テストでは、ジョブはテストのアプリケーションで実行されるため、[replaces a service](#testing-a-job) テストでは、そのジョブにも置き換え後のサービスが渡されます。

<!-- A job runs without the user who dispatched it, so give the job the user in a model field when it needs them. To run code that reads the logged-in user or checks an ability, log the user in with [`auth.WithUser`](authentication.md#retrieving-the-logged-in-user). -->
ジョブは、それをディスパッチしたユーザーがいない状態で実行されるため、ユーザーが必要な場合は、モデルフィールドでジョブにユーザーを渡してください。ログイン中のユーザーを取得したり、アビリティを確認したりするコードを実行するには、[`auth.WithUser`](authentication.md#retrieving-the-logged-in-user) でユーザーをログインさせてください。

<a name="job-names"></a>
<!-- ### Job names -->
### Job names

<!-- The queue stores each job under a name, and finds the job's type by that name when it runs. The name defaults to the type's package path and name, such as `app/jobs.ProcessPodcast`, so if you move or rename the type, the jobs already on the queue have no type to run. To keep a job's name stable, give it a `JobName` method: -->
キューは各ジョブを名前付きで保存し、実行時にその名前からジョブの型を見つけます。名前のデフォルトは `app/jobs.ProcessPodcast` のような型のパッケージパスと名前なので、型を移動したり名前を変更したりすると、すでにキューにあるジョブは実行する型を見つけられなくなります。ジョブの名前を一定に保つには、`JobName` メソッドを定義してください。

```go
func (ProcessPodcast) JobName() string { return "podcasts.process" }
```

<!-- Jobs already on the queue keep the fields you dispatched them with. A field you add reads as its zero value from those jobs, so make the zero value mean what the old jobs meant. A model field you add needs a pointer or a slice, which reads as nil or empty from those jobs. -->
すでにキューに入っているジョブは、ディスパッチ時のフィールドを保持します。追加したフィールドは、それらのジョブではゼロ値として読み込まれるため、ゼロ値が古いジョブでの意味を表すようにしてください。追加するモデルフィールドにはポインタまたはスライスが必要で、それらのジョブでは nil または空として読み込まれます。

<a name="debounced-jobs"></a>
<!-- ### Debounced jobs -->
### Debounced jobs

<!-- Sometimes only the latest of many quick dispatches needs to run. For example, a post that's edited three times in a few seconds needs its search index updated once, not three times. Give the job a `DebounceFor` option, and a `DebounceID` method that says which dispatches replace each other: -->
短時間に何度もディスパッチされた場合、最後のものだけを実行すればよいことがあります。たとえば、数秒間に3回編集された投稿では、検索インデックスの更新は3回ではなく1回で済みます。ジョブに `DebounceFor` オプションと、どのディスパッチが互いに置き換わるかを指定する `DebounceID` メソッドを追加します。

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
各ディスパッチは、実行可能になるまで 30 秒待機します。ディスパッチの順番が来たときに、同じ投稿に対する後続のディスパッチが待機している場合、ワーカーはそのディスパッチを実行せずに削除します。`DebounceID` がない場合、ジョブの各ディスパッチは、それ以前のディスパッチをすべて置き換えます。

<!-- A post that's edited all day would never have its index updated, because each edit replaces the waiting dispatch. To cap the wait, add a `MaxWait` option: -->
一日中編集される投稿では、編集のたびに待機中のディスパッチが置き換えられるため、インデックスがいつまでも更新されません。待機時間に上限を設けるには、`MaxWait` オプションを追加します。

```go
return queue.Options{DebounceFor: 30 * time.Second, MaxWait: 2 * time.Minute}
```

<!-- Once the oldest waiting dispatch is 2 minutes old, the next dispatch runs without waiting. -->
待機中の最も古いディスパッチから 2 分が経過すると、次のディスパッチは待機せずに実行されます。

<!-- The queue records each debounce ID's latest dispatch in your [cache](cache.md), so use a store that every process shares, such as `database`. The `sync` connection runs every dispatch straight away, so it doesn't debounce. -->
キューは、各デバウンス ID の最新のディスパッチを [cache](cache.md) に記録するため、`database` など、すべてのプロセスで共有するストアを使用してください。`sync` 接続はすべてのディスパッチを即座に実行するため、デバウンスを行いません。

<a name="dispatching-jobs"></a>
<!-- ## Dispatching jobs -->
## Dispatching jobs

<!-- Once you've written a job, dispatch it from the code that has the work to hand off. `queue.Dispatch` pushes the job to the default connection. For example, this handler creates a podcast, then queues the podcast for processing: -->
ジョブを作成したら、処理を引き渡すコードからディスパッチします。`queue.Dispatch` はジョブをデフォルトの接続に投入します。たとえば、次のハンドラはポッドキャストを作成してから、そのポッドキャストを処理するためにキューに入れます。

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
`Dispatch` はジョブの `queue.JobID` を返します。これは、[failed jobs](#failed-jobs) コマンドが表示する ID です。コマンド、リスナー、ほかのジョブからジョブをディスパッチすることもできます。ハンドラは `r` を渡し、コマンド、リスナー、ジョブは受け取った `ctx` を渡します。

<a name="connections-queues-and-delays"></a>
<!-- ### Connections, queues, and delays -->
### Connections, queues, and delays

<!-- Sometimes a job belongs on another connection or queue, or shouldn't run until later. To choose where and when a job runs, start the dispatch with `queue.OnConnection`, `queue.OnQueue`, or `queue.Delay`, and chain the others before `Dispatch`: -->
ジョブを別の接続やキューで処理したい場合や、後で実行したい場合があります。ジョブをどこでいつ実行するかを指定するには、`queue.OnConnection`、`queue.OnQueue`、または`queue.Delay`でディスパッチを開始し、`Dispatch`の前に残りのメソッドをチェーンします。

```go
_, err := queue.OnConnection("reports").
	OnQueue("podcasts").
	Delay(10*time.Minute).
	Dispatch(r, jobs.ProcessPodcast{PodcastID: podcast.ID})
```

<!-- The `sync` connection runs jobs straight away, whatever their delay. To send every dispatch of a job to one queue, give the job a [`Queue` option](#job-options) instead. When a dispatch calls `OnQueue`, Laravel uses the queue that `OnQueue` names. -->
`sync`接続は、遅延の指定にかかわらずジョブを即座に実行します。あるジョブのすべてのディスパッチを1つのキューに送るには、代わりにそのジョブに[`Queue` option](#job-options)を指定します。ディスパッチで`OnQueue`を呼び出すと、Laravelは`OnQueue`で指定されたキューを使用します。

<a name="running-a-job-straight-away"></a>
<!-- ### Running a job straight away -->
### Running a job straight away

<!-- Sometimes you'd rather run a job now, in the current process, such as in a command that you run by hand and want to watch finish. Call `DispatchSync`: -->
手動で実行して完了を見届けたいコマンドなどでは、現在のプロセス内でジョブをすぐに実行したい場合があります。`DispatchSync`を呼び出します。

```go
err := queue.DispatchSync(r, jobs.ProcessPodcast{PodcastID: podcast.ID})
```

<!-- The job runs as a worker would run it, through its middleware, and `DispatchSync` returns its error. -->
ジョブはワーカーが実行する場合と同様にミドルウェアを経由して実行され、`DispatchSync`はそのエラーを返します。

<a name="dispatching-jobs-in-bulk"></a>
<!-- ### Dispatching jobs in bulk -->
### Dispatching jobs in bulk

<!-- When you have many jobs to dispatch at once, such as one for each of a podcast's subscribers, a `Dispatch` for each job makes a write for each job. Pass the jobs to `Bulk` instead, which pushes them in as few writes as it can: -->
ポッドキャストの購読者ごとに1つずつジョブを用意する場合など、多数のジョブを一度にディスパッチする際に、ジョブごとに`Dispatch`を呼び出すと、ジョブごとに書き込みが発生します。代わりにジョブを`Bulk`に渡すと、可能な限り少ない書き込み回数でキューに投入されます。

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
`Bulk`はジョブのIDを順番に返します。ジョブをまとめて追跡したり、すべてのジョブが完了した時点でコードを実行したりするには、[batch](#job-batches)を使用します。

<a name="jobs-and-database-transactions"></a>
<!-- ### Jobs and database transactions -->
### Jobs and database transactions

<!-- When you dispatch a job inside a database [transaction](database.md#transactions), a worker may pick the job up before the transaction commits, or after it rolls back. The job then finds no podcast, or processes one that never existed. To prevent this, dispatch the job with the transaction's `ctx`. The queue then pushes the job once the outermost transaction commits, and drops it on a rollback: -->
データベースの[transaction](database.md#transactions)内でジョブをディスパッチすると、トランザクションがコミットされる前や、ロールバックされた後に、ワーカーがそのジョブを取得する可能性があります。その場合、ジョブはポッドキャストを見つけられなかったり、存在したことのないポッドキャストを処理したりします。これを防ぐには、トランザクションの`ctx`を使用してジョブをディスパッチします。すると、キューは最も外側のトランザクションがコミットされた時点でジョブを投入し、ロールバックされた場合は破棄します。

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
`Bulk`、[chains](#job-chains)、[batches](#job-batches)もコミットを待ちます。`DispatchSync`は待たずに、トランザクション内でジョブを即座に実行します。コミット後にキューへの投入が失敗しても、データはコミットされたままで、`Transaction`は他の[work after the commit](database.md#after-commit-work)と同様に、エラーを返すのではなく報告します。

<a name="job-options"></a>
<!-- ## Retries and timeouts -->
## Retries and timeouts

<!-- By default, a job runs only once, and a job that returns an error or panics fails for good. A job that calls another service may succeed on a second try, so you may give it a `JobOptions` method that sets how many times it may run, how long it waits between runs, and how long one run may take: -->
デフォルトでは、ジョブは1回だけ実行され、エラーを返すかパニックを起こしたジョブは再試行されずに失敗となります。別のサービスを呼び出すジョブは2回目の試行で成功する可能性があるため、実行可能な回数、実行間の待機時間、1回の実行にかけられる時間を設定する `JobOptions` メソッドを定義できます。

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
これらのオプションでは、失敗し続けるジョブは2回目の実行前に 10 秒、3回目の実行前に1分待機し、その後は再試行されずに失敗となります。再試行のたびに `Backoff` の次の待機時間が使用され、最後の待機時間は繰り返し使用されます。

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
| オプション | 意味 | デフォルト |
| --- | --- | --- |
| `Queue` | ディスパッチ時に別のキューが指定されない限り、ジョブが入るキュー | 接続のキュー |
| `Tries` | リリースを含め、ジョブを実行できる回数 | `1` |
| `Backoff` | 各リトライ前の待機時間 | 待機なし |
| `Timeout` | 1回の実行に許容される時間 | 60 秒 |
| `RetryFor` | ディスパッチ後、ジョブが再び実行を続けられる時間。`Tries` を置き換えます | 制限なし |
| `MaxErrors` | ジョブが[fails for good](#limiting-errors)するまでに許容される実行の失敗回数 | `Tries`以外の制限なし |
| `DebounceFor`, `MaxWait` | 後続のディスパッチが[replace it](#debounced-jobs)するまでディスパッチが待機する時間 | デバウンスなし |

<!-- A timeout ends the run's context and fails the run. Go can't stop a goroutine from outside, so pass `ctx` to the queries and requests your job makes, and those queries and requests stop when the context ends. -->
タイムアウトすると、実行のコンテキストが終了し、その実行は失敗します。Go では goroutine を外部から停止できないため、ジョブが行うクエリやリクエストに `ctx` を渡してください。そうすると、コンテキストが終了したときに、それらのクエリやリクエストも停止します。

<!-- When a job fails for good, the worker moves it to the [failed jobs table](#failed-jobs), runs its [`Failed` method](#handling-failures), and logs the error. -->
ジョブの失敗が確定すると、ワーカーはそのジョブを [failed jobs table](#failed-jobs) に移動し、ジョブの [`Failed` method](#handling-failures) を実行して、エラーをログに記録します。

<a name="limiting-errors"></a>
<!-- ### Limiting errors -->
### Limiting errors

<!-- A job that [releases itself](#releasing-deleting-and-failing) often, such as one waiting on a rate limit, needs many runs, but should still give up if it keeps failing. Give it a `RetryFor`, so it may release itself for as long as that allows, and a `MaxErrors`, so it fails for good after that many errors: -->
レート制限の解除を待つジョブなど、頻繁に [releases itself](#releasing-deleting-and-failing) するジョブは多くの実行回数を必要としますが、失敗が続く場合には処理を断念する必要があります。`RetryFor` を設定して、その期間内は自身をリリースできるようにし、`MaxErrors` を設定して、その回数のエラーが発生したら失敗が確定するようにします。

```go
func (SyncContacts) JobOptions() queue.Options {
	return queue.Options{RetryFor: time.Hour, MaxErrors: 3}
}
```

<!-- The worker counts each job's errors in your [cache](cache.md), so use a store that all your workers share, such as `database`. -->
ワーカーは [cache](cache.md) で各ジョブのエラー回数をカウントするため、`database` など、すべてのワーカーで共有するストアを使用してください。

<a name="inside-a-job"></a>
<!-- ## Inside a job -->
## Inside a job

<!-- Sometimes a job needs to know about its own run, such as to log which run this is. `queue.AttemptOf(ctx)` describes the current run. `Number()` counts the runs, starting at 1, and `ID()` returns the ID that the dispatch returned: -->
ジョブは、何回目の実行かをログに記録する場合など、自身の実行についての情報を必要とすることがあります。`queue.AttemptOf(ctx)` は現在の実行を表します。`Number()` は 1 から始まる実行回数を示し、`ID()` はディスパッチ時に返された ID を返します。

```go
func (j ProcessPodcast) Handle(ctx context.Context) error {
	attempt := queue.AttemptOf(ctx)
	slog.InfoContext(ctx, "processing podcast", "id", attempt.ID(), "run", attempt.Number())

	// ...

	return nil
}
```

<!-- The attempt's `Name()`, `Connection()`, and `Queue()` methods return the job's name, and the connection and queue that the job came from. -->
試行の `Name()`、`Connection()`、`Queue()` メソッドは、ジョブの名前、およびジョブの取得元の接続とキューを返します。

<a name="releasing-deleting-and-failing"></a>
<!-- ### Releasing, deleting, and failing -->
### Releasing, deleting, and failing

<!-- A job may also decide what happens to it next by returning one of the queue's errors. For example, this job deletes itself if its podcast was deleted, and puts itself back on the queue while the podcast's audio is still uploading: -->
ジョブは、キューのエラーのいずれかを返すことで、自身に対して次に何を行うかを決めることもできます。たとえば、このジョブは、対象のポッドキャストが削除されていれば自身を削除し、ポッドキャストの音声がまだアップロード中であれば自身をキューに戻します。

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
- `queue.Release(delay)` はジョブを元のキューに戻し、遅延時間が経過したら再実行されるようにします。次の実行はジョブの `Tries` にカウントされるため、頻繁に自身をリリースするジョブには、[Limiting errors](#limiting-errors) に示すように、代わりに `RetryFor` が必要です。
- `queue.Delete()` はジョブを再実行せずに削除します。
- `queue.Fail(err)` は再試行せず、`err` によってジョブの失敗を確定させます。

<!-- Any other error fails the run, and the worker retries the job if its options allow. The one exception is a [rate limit](rate-limiting.md#outside-a-request)'s `*rate.TooManyAttempts`: the worker puts the job back on its queue until the limit allows another attempt, as `queue.Release` would. If the wait would run past the job's `RetryFor`, the job fails for good instead. -->
それ以外のエラーは実行を失敗させ、ジョブのオプションで許可されていれば、ワーカーはジョブを再試行します。唯一の例外は、[rate limit](rate-limiting.md#outside-a-request)の`*rate.TooManyAttempts`です。この場合、ワーカーは`queue.Release`と同様にジョブをキューに戻し、制限によって次の試行が許可されるまで待機させます。待機によってジョブの`RetryFor`を超える場合は、代わりにジョブの失敗が確定します。

<a name="handling-failures"></a>
<!-- ### Handling failures -->
### Handling failures

<!-- When a job fails for good, you may want to tell the user or undo work the job had started. Add a `Failed` method next to `Handle`, and the worker calls `Failed` with the error that failed the job. For example, this method records the error on the podcast, so your application can show the podcast's owner what went wrong: -->
ジョブの失敗が確定したときに、ユーザーに通知したり、ジョブが開始した処理を取り消したりしたい場合があります。`Handle`と並べて`Failed`メソッドを追加すると、ワーカーはジョブを失敗させたエラーを渡して`Failed`を呼び出します。たとえば、次のメソッドはポッドキャストにエラーを記録するため、アプリケーションでポッドキャストの所有者に何が問題だったのかを表示できます。

```go
func (j ProcessPodcast) Failed(ctx context.Context, err error) error {
	_, updateErr := db.Table("podcasts").Where("id", "=", j.PodcastID).
		Update(ctx, db.Values{"failure": err.Error()})

	return updateErr
}
```

<!-- `Failed` receives a fresh copy of the job, read back from its stored data, so changes that `Handle` made to its own copy are gone. The worker logs the error that `Failed` returns. -->
`Failed`は、保存されたデータから読み戻したジョブの新しいコピーを受け取るため、`Handle`が自身のコピーに加えた変更は失われています。ワーカーは、`Failed`が返すエラーをログに記録します。

<a name="job-middleware"></a>
<!-- ## Job middleware -->
## Job middleware

<!-- Some checks apply to many jobs, such as staying within your mail provider's sending limit, or skipping work for a user who never verified their email address. Rather than repeat the check in each `Handle`, you may write it once as job middleware, which wraps code around a job's `Handle`. -->
メールプロバイダーの送信制限を守ることや、メールアドレスを一度も認証していないユーザーの処理をスキップすることなど、多くのジョブに共通するチェックがあります。各`Handle`でチェックを繰り返す代わりに、ジョブの`Handle`をコードで包むジョブミドルウェアとして一度だけ記述できます。

<!-- A `queue.Middleware` is a function that takes the run's context and a `next` function, which runs the rest of the job. For example, this middleware [rate limits](rate-limiting.md#outside-a-request) the jobs that send mail to 14 a second across every worker. When a job is over the limit, `rate.Attempt` returns a `*rate.TooManyAttempts`, and the worker puts the job back on its queue until the limit allows it: -->
`queue.Middleware`は、実行のコンテキストと、ジョブの残りの処理を実行する`next`関数を受け取る関数です。たとえば、このミドルウェアは、メールを送信するジョブに対して、すべてのワーカーを合わせて1秒あたり14件に[rate limits](rate-limiting.md#outside-a-request)します。ジョブが制限を超えると、`rate.Attempt`は`*rate.TooManyAttempts`を返し、ワーカーはジョブをキューに戻して、制限によって実行が許可されるまで待機させます。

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
解放するたびにジョブの`Tries`にカウントされるため、[Limiting errors](#limiting-errors)で示すように、レート制限のあるジョブには代わりに`RetryFor`を指定してください。

<!-- Sometimes a middleware needs data from the job it wraps, such as the ID of the user that a newsletter goes to. Write a function that takes the data and returns a `queue.Middleware`. For example, `SkipUnverifiedUsers` deletes the job when the user hasn't verified their email address: -->
ミドルウェアには、ニュースレターの送信先ユーザーのIDなど、ラップするジョブのデータが必要になる場合があります。そのデータを受け取り、`queue.Middleware`を返す関数を記述してください。たとえば、`SkipUnverifiedUsers`は、ユーザーがメールアドレスを認証していない場合にジョブを削除します。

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
ジョブにミドルウェアを設定するには、ミドルウェアを列挙する`Middleware`メソッドを追加します。ワーカーはキューから読み取ったジョブでこのメソッドを呼び出すため、メソッドからジョブのフィールドをミドルウェアに渡すことができます。

```go
type SendNewsletter struct {
	UserID int64
}

func (j SendNewsletter) Middleware() []queue.Middleware {
	return []queue.Middleware{SkipUnverifiedUsers(j.UserID), MailRateLimit}
}
```

<!-- The middleware run in the order you list them, so `SkipUnverifiedUsers` runs first and wraps `MailRateLimit`, which wraps `Handle`. The job's `Timeout` covers its middleware and `Handle` together, and the middleware run wherever the job runs, including on the `sync` connection, with `DispatchSync`, and in [tests](#testing-a-job). -->
ミドルウェアは指定した順序で実行されるため、`SkipUnverifiedUsers`が最初に実行され、`Handle`をラップする`MailRateLimit`をラップします。ジョブの`Timeout`はミドルウェアと`Handle`の両方に適用されます。また、ミドルウェアは、`sync`接続上、`DispatchSync`を使用した場合、[tests](#testing-a-job)内など、ジョブが実行されるあらゆる場所で実行されます。

<!-- Each middleware runs with the job's `ctx`, so a middleware reaches the application as `Handle` does. A middleware may also handle the error that `next` returns. For example, this middleware puts a job back on its queue for a minute when its `Handle` fails, in place of failing the run: -->
各ミドルウェアはジョブの`ctx`で実行されるため、`Handle`と同じようにアプリケーションにアクセスできます。ミドルウェアは、`next`が返すエラーを処理することもできます。たとえば、このミドルウェアは、ジョブの`Handle`が失敗したときに、その実行を失敗扱いにする代わりに、ジョブをキューに戻して1分間待機させます。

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
`Middleware`はスライスを返すため、ほかのスライスと同じようにリストを構築できます。一部のジョブにだけミドルウェアを追加するには、`if`内で追加します。複数のジョブでリストを共有するには、`func Mail() []queue.Middleware { return []queue.Middleware{MailRateLimit, ReleaseOnError} }`などの独自の関数からリストを返し、各ジョブの`Middleware`メソッドからその関数を呼び出します。

<a name="job-chains"></a>
<!-- ## Job chains -->
## Job chains

<!-- Some work has to happen in steps. Before a podcast goes live, your application processes its audio, then optimizes the audio, then releases the podcast, and each step needs the previous step to have finished. A chain is a list of jobs that run one after another. Laravel dispatches each job only after the previous job succeeds, so if a job fails, the rest of the chain doesn't run. Pass the jobs to `queue.NewChain` in order, and dispatch the chain: -->
作業によっては、段階的に行う必要があります。ポッドキャストの公開前に、アプリケーションは音声を処理し、次に音声を最適化し、その後ポッドキャストを公開します。各ステップは、前のステップが完了している必要があります。チェーンは、順番に実行されるジョブのリストです。Laravelは、前のジョブが成功してから各ジョブをディスパッチするため、ジョブが失敗すると、チェーンの残りのジョブは実行されません。ジョブを順番に`queue.NewChain`に渡し、チェーンをディスパッチします。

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
チェーンに含めるジョブが実行時にしかわからない場合は、チェーンを段階的に構築できます。チェーンの`Then`メソッドは、末尾にジョブを追加したチェーンのコピーを返します。たとえば、このハンドラーは、フォームで要求された場合にのみ文字起こしのステップを追加します。

```go
chain := queue.NewChain(jobs.ProcessPodcast{PodcastID: id})
if r.Bool("transcribe") {
	chain = chain.Then(jobs.TranscribePodcast{PodcastID: id})
}

_, err := chain.Then(jobs.ReleasePodcast{PodcastID: id}).Dispatch(r)
```

<!-- Each job uses its own [options](#job-options), so the worker retries a failed job as its options allow before the chain continues. A job that [releases itself](#releasing-deleting-and-failing) holds the chain back until it succeeds, and a job that deletes itself lets the chain continue. A job deleted because [a model's row is gone](#models-in-jobs) ends the chain. -->
各ジョブは独自の[options](#job-options)を使用するため、ワーカーはチェーンを続行する前に、失敗したジョブをそのオプションで許可される範囲で再試行します。[releases itself](#releasing-deleting-and-failing)ジョブは、成功するまでチェーンの進行を止めます。一方、自身を削除するジョブは、チェーンを続行させます。[a model's row is gone](#models-in-jobs)ためにジョブが削除されると、チェーンは終了します。

<!-- To choose where the chain goes, start it with `queue.OnConnection` or `queue.OnQueue`, as in `queue.OnQueue("podcasts").Chain(...)`. The connection and queue apply to every job in the chain, and a `Delay` applies to the first job. -->
チェーンの送信先を選択するには、`queue.OnQueue("podcasts").Chain(...)`のように、`queue.OnConnection`または`queue.OnQueue`で開始します。接続とキューはチェーン内のすべてのジョブに適用され、`Delay`は最初のジョブに適用されます。

<!-- Make each job in a chain safe to run twice. If a job succeeds but the worker can't dispatch the next job, the worker retries the job that succeeded. -->
チェーン内の各ジョブは、2回実行しても安全なものにしてください。ジョブが成功しても、ワーカーが次のジョブをディスパッチできない場合、ワーカーは成功したジョブを再試行します。

<a name="adding-jobs-to-the-chain"></a>
<!-- ### Adding jobs to the chain -->
### Adding jobs to the chain

<!-- Sometimes a job only learns while it runs that more work is needed, such as a podcast that turns out to need a transcript. A running job may add jobs to its chain through its attempt. `PrependToChain` runs jobs next, and `AppendToChain` runs jobs at the end of the chain: -->
文字起こしが必要だと判明したポッドキャストのように、ジョブの実行中に初めて追加の作業が必要だとわかることがあります。実行中のジョブは、その試行を通じてチェーンにジョブを追加できます。`PrependToChain` は追加したジョブを次に実行し、`AppendToChain` はチェーンの最後に実行します。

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
追加したジョブがチェーンに加わるのは、ジョブが成功するか、自身を削除した場合のみです。チェーンに属していないジョブもジョブを追加でき、その場合、追加したジョブは新しいチェーンを開始します。

<a name="chain-failures"></a>
<!-- ### Chain failures -->
### Chain failures

<!-- When a job in a chain fails for good, the rest of the chain doesn't run. To respond to the failure, such as by recording it on the podcast, pass a callback to the chain's `Catch`. A callback is a struct with a `Catch` method. The chain stores the callback until the worker needs it, as the queue stores a job, so list each callback in `jobs.All` with your jobs: -->
チェーン内のジョブの失敗が確定すると、チェーンの残りのジョブは実行されません。ポッドキャストに失敗を記録するなど、失敗に対応するには、チェーンの `Catch` にコールバックを渡します。コールバックは `Catch` メソッドを持つ構造体です。キューがジョブを保存するのと同じように、チェーンはワーカーが必要とするまでコールバックを保存するため、各コールバックをジョブとともに `jobs.All` に登録してください。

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
チェーンは [batch](#job-batches) ではないため、チェーンのコールバックは nil の `*queue.Batch` を受け取ります。ワーカーはコールバックを一度呼び出し、再試行せずにそのエラーをログに記録するため、必ず実行する必要がある作業や時間のかかる作業については、コールバックからジョブをディスパッチしてください。

<!-- If you [retry the failed job](#failed-jobs) and the retry succeeds, the chain continues with the next job. -->
[retry the failed job](#failed-jobs)を行い、再試行が成功すると、チェーンは次のジョブへ進みます。

<a name="job-batches"></a>
<!-- ## Job batches -->
## Job batches

<!-- Say a user uploads a CSV file of 300 contacts. You may split the import into jobs of 100 rows each, run the jobs in parallel, and mark the import as complete once they've all run. A batch is a group of jobs like these, which run in parallel on your workers and which you track as one. When the batch's jobs have run, the worker calls the callbacks you gave the batch. -->
ユーザーが 300 件の連絡先を含む CSV ファイルをアップロードするとします。インポートをそれぞれ 100 行ずつのジョブに分割し、ジョブを並列に実行して、すべての実行が終わったらインポートを完了としてマークできます。バッチとは、このようにワーカー上で並列に実行され、ひとまとまりとして追跡するジョブのグループです。バッチのジョブの実行が終わると、ワーカーはバッチに渡したコールバックを呼び出します。

<!-- To start a batch, pass the jobs to `queue.NewBatch` and dispatch the batch. For example, this handler starts the import, where `ImportCsv` is a job that imports a range of rows: -->
バッチを開始するには、ジョブを `queue.NewBatch` に渡し、バッチをディスパッチします。たとえば、このハンドラーはインポートを開始します。ここで、`ImportCsv` は指定した範囲の行をインポートするジョブです。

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
`Dispatch` はバッチを保存し、すべてのジョブをディスパッチして、バッチの `queue.BatchID` を返します。これは [check the batch's progress](#inspecting-batches) ために使用できます。ジョブが完了する順序は決まっていません。ジョブの送信先を選ぶには、`queue.OnQueue("imports").Batch(...)` のように `queue.OnConnection` または `queue.OnQueue` を使用してバッチを開始します。

<a name="batch-callbacks"></a>
<!-- ### Batch callbacks -->
### Batch callbacks

<!-- A batch's callbacks are structs, as a [chain's callbacks](#chain-failures) are, so list each callback in `jobs.All` with your jobs. A batch takes callbacks at three points, and the worker calls the callback's method with the same name as the point: -->
バッチのコールバックは、[chain's callbacks](#chain-failures)と同様に構造体なので、ジョブと一緒に各コールバックを`jobs.All`に列挙してください。バッチは3つのタイミングでコールバックを受け取り、ワーカーはそのタイミングと同じ名前のコールバックメソッドを呼び出します。

<!--
| Method | When the worker calls the method |
| --- | --- |
| `Then(ctx, batch *queue.Batch) error` | When every job has succeeded |
| `Catch(ctx, batch *queue.Batch, err error) error` | When the first job fails for good |
| `Finally(ctx, batch *queue.Batch) error` | When every job has run, whether it succeeded, failed, or was skipped |
-->
| メソッド | ワーカーがメソッドを呼び出すタイミング |
| --- | --- |
| `Then(ctx, batch *queue.Batch) error` | すべてのジョブが成功したとき |
| `Catch(ctx, batch *queue.Batch, err error) error` | 最初のジョブの失敗が確定したとき |
| `Finally(ctx, batch *queue.Batch) error` | 成功、失敗、スキップのいずれであっても、すべてのジョブが実行されたとき |

<!-- For example, this callback marks your application's import as complete, or records why the import failed: -->
たとえば、このコールバックは、アプリケーションのインポートを完了としてマークするか、インポートが失敗した理由を記録します。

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
コールバックが受け取る `*queue.Batch` には、ワーカーがコールバックを呼び出す時点でのバッチのジョブ数が格納されています。`Then`、`Catch`、`Finally` を複数回呼び出して、コールバックを追加できます。

<a name="chains-and-batches"></a>
<!-- ### Chains and batches -->
### Chains and batches

<!-- Sometimes each item in a batch needs steps of its own, such as releasing each podcast and then notifying its subscribers. A batch may hold [chains](#job-chains) for this. Each chain's jobs run one after another, in parallel with the batch's other jobs: -->
各ポッドキャストを公開してからその購読者に通知する場合など、バッチ内の各項目に独自のステップが必要になることがあります。このために、バッチには [chains](#job-chains) を含めることができます。各チェーンのジョブは順番に実行され、バッチ内のほかのジョブとは並行して実行されます。

```go
_, err := queue.NewBatch(
	queue.NewChain(jobs.ReleasePodcast{PodcastID: 1}, jobs.SendReleaseNotification{PodcastID: 1}),
	queue.NewChain(jobs.ReleasePodcast{PodcastID: 2}, jobs.SendReleaseNotification{PodcastID: 2}),
).Then(jobs.ReleaseFinished{}).Dispatch(r)
```

<!-- A batch may also be a step of a chain. The chain continues when every job of the batch has run, unless the batch is cancelled: -->
バッチをチェーンのステップにすることもできます。バッチがキャンセルされない限り、バッチ内のすべてのジョブが実行されると、チェーンは次に進みます。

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
バッチ内のジョブは、その実行試行を通じて自身のバッチにジョブを追加できます。大規模なインポートでは、ハンドラーは最初にファイルを読み込んですべてのジョブを作成する代わりに、ファイルを分割する1つのジョブからなるバッチをディスパッチできます。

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
バッチは、追加されたジョブの実行を待ってから完了します。バッチをキャンセルするには、`attempt.CancelBatch()` を呼び出します。すると、ワーカーはバッチ内のまだ実行されていないジョブをスキップし、バッチの `Then` コールバックは実行されなくなります。ジョブの外部では、`queue.CancelBatch(ctx, batchID)` を呼び出します。

<a name="inspecting-batches"></a>
<!-- ### Inspecting batches -->
### Inspecting batches

<!-- While a batch runs, you may want to show the user its progress, such as on the import's page. `queue.FindBatch` reads a batch by its ID, and reports false when the batch doesn't exist: -->
バッチの実行中に、インポートのページなどでユーザーに進捗を表示したい場合があります。`queue.FindBatch` は ID を指定してバッチを読み取り、バッチが存在しない場合は false を返します。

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
`*queue.Batch` は JSON としてエンコードされます。そのフィールドには `TotalJobs`、`PendingJobs`、`FailedJobs` が含まれます。`Progress` メソッドは 0 から 100 までのパーセンテージを返し、`Finished` メソッドと `Cancelled` メソッドは、バッチが完了したか、キャンセルされたかを返します。

<a name="batch-failures"></a>
<!-- ### Batch failures -->
### Batch failures

<!-- When a job of a batch fails for good, the worker cancels the batch, calls its `Catch` callbacks, and skips the jobs that haven't run yet. Sometimes the rest of the batch should still run, such as an import that should keep every row that imports cleanly. To keep a batch running after a failure, call `AllowFailures`: -->
バッチ内のジョブの失敗が確定すると、ワーカーはバッチをキャンセルし、その `Catch` コールバックを呼び出して、まだ実行されていないジョブをスキップします。正常にインポートできた行をすべて保持する必要があるインポート処理など、バッチの残りのジョブを引き続き実行すべき場合もあります。失敗後もバッチの実行を継続するには、`AllowFailures` を呼び出します。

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
失敗を許容するバッチは、最初の失敗後に `Catch` コールバックを呼び出し、失敗した各ジョブの再試行がすべて成功して初めて `Then` コールバックを呼び出します。バッチ内の失敗したすべてのジョブを再試行するには、バッチの ID を `queue:retry-batch` に渡します。失敗を許容しないバッチは最初の失敗時にキャンセルされているため、この方法では再試行できません。

```shell
go run . queue:retry-batch 01a1cd68-56b9-78a0-97cb-35ffb6a41b05
```

<a name="pruning-batches"></a>
<!-- ### Pruning batches -->
### Pruning batches

<!-- The batches tables keep every batch until you delete it. The `queue:prune-batches` command deletes the batches that finished more than 24 hours ago, and `--hours` sets how many hours to keep them instead. To prune batches every day, [schedule](scheduling.md) the command in `commands/schedule.go`: -->
バッチのテーブルは、削除するまですべてのバッチを保持します。`queue:prune-batches` コマンドは、完了から 24 時間を超えたバッチを削除します。`--hours` を指定すると、代わりに保持する時間数を設定できます。毎日バッチを削除するには、`commands/schedule.go` でコマンドを [schedule](scheduling.md) します。

```go
func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Command("queue:prune-batches --hours=48").Daily()
}
```

<!-- `--unfinished=N` also deletes unfinished batches created more than N hours ago, and `--cancelled=N` deletes cancelled batches created more than N hours ago. Delete an unfinished batch only when you've given up on it, because its callbacks will never run. -->
`--unfinished=N` は、作成から N 時間を超えた未完了のバッチも削除します。`--cancelled=N` は、作成から N 時間を超えたキャンセル済みのバッチを削除します。未完了のバッチを削除すると、そのコールバックは実行されなくなるため、そのバッチを諦めた場合にのみ削除してください。

<a name="running-the-worker"></a>
<!-- ## Running the worker -->
## Running the worker

<!-- A dispatched job waits on its queue until a worker takes it. The `queue:work` command starts a worker, which runs jobs as they become available: -->
ディスパッチされたジョブは、ワーカーが取得するまでキューで待機します。`queue:work` コマンドはワーカーを起動し、ワーカーはジョブが利用可能になると実行します。

```shell
go run . queue:work
```

<!-- The worker keeps running until you stop it. After each run of a job, the worker prints the job's name and how long the run took. When the run didn't succeed, the worker also prints how the run ended and its error: -->
ワーカーは停止するまで動作し続けます。ジョブを実行するたびに、ワーカーはジョブ名と実行にかかった時間を表示します。実行が成功しなかった場合は、どのように終了したかと、そのエラーも表示します。

```text
◆ jobs.ProcessPodcast  412.4ms
▲ jobs.SendInvoice retrying  18.2ms
  the payment service timed out
```

<!-- The worker runs the code it was built with, so restart the worker after you change your code. In development, `npm run dev` runs a worker alongside your application, and restarts the worker when your code changes. -->
ワーカーはビルド時のコードを実行するため、コードを変更した後はワーカーを再起動してください。開発時には、`npm run dev` がアプリケーションとともにワーカーを実行し、コードが変更されるとワーカーを再起動します。

<a name="worker-options"></a>
<!-- ### Worker options -->
### Worker options

<!-- By default, the worker takes jobs from the default connection's queue. You may name another connection, or list several queues in priority order. In the second command below, the worker takes a job from `default` only when `high` is empty: -->
デフォルトでは、ワーカーはデフォルト接続のキューからジョブを取得します。別の接続名を指定したり、複数のキューを優先順位順に列挙したりできます。以下の 2 番目のコマンドでは、ワーカーは `high` が空の場合にのみ `default` からジョブを取得します。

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
| オプション | 意味 | デフォルト |
| --- | --- | --- |
| `CONNECTION` | ジョブの取得元となる接続 | デフォルトの接続 |
| `--queue=high,default` | ジョブを取得するキュー（優先順位順） | 接続のキュー |
| `--concurrency=4` | 同時に実行するジョブの数 | `1` |
| `--sleep=3` | ジョブがない場合に、再確認するまで待機する秒数 | `3` |
| `--max-jobs=1000` | 指定した数のジョブを処理した後に停止 | 制限なし |
| `--max-time=3600` | 指定した秒数が経過したら停止 | 制限なし |
| `--stop-when-empty` | キューが空になったら停止する | オフ |

<!-- Each job runs in a goroutine of its own, so `--concurrency` helps most when your jobs spend their time waiting on the network or the database. You may also run several workers, on one server or many, and only one worker takes each job. -->
各ジョブはそれぞれ独自の goroutine で実行されるため、`--concurrency` は、ジョブがネットワークやデータベースの応答待ちに時間を費やす場合に最も効果を発揮します。1 台または複数のサーバーで複数のワーカーを実行することもでき、各ジョブを取得するワーカーは 1 つだけです。

<a name="running-workers-in-production"></a>
<!-- ### Running workers in production -->
### Running workers in production

<!-- In production, run the worker under a process manager, such as systemd or Supervisor, that starts it again when it exits: -->
本番環境では、systemd や Supervisor など、ワーカーが終了したときに再起動するプロセスマネージャーの管理下でワーカーを実行してください。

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
`SIGTERM` を受信すると、ワーカーはジョブの取得を停止し、実行中のジョブが完了するのを待ちます。最後の試行でタイムアウトしたジョブにも `Failed` メソッドを実行する時間が残るように、プロセスマネージャーの停止タイムアウトを、最も時間のかかるジョブの `Timeout` の 2 倍より長く設定してください。

<!-- If a worker is killed, or its server shuts down, another worker takes the killed worker's jobs about a minute later. The interrupted run counts as one of the job's tries. -->
ワーカーが強制終了された場合や、そのサーバーがシャットダウンした場合は、約 1 分後に別のワーカーがそのワーカーのジョブを取得します。中断された実行は、ジョブの試行回数の 1 回として数えられます。

<!-- On [Laravel Cloud](#laravel-cloud), managed queues run your workers for you, so you don't need a process manager. Laravel Cloud adds and removes workers as your queues grow and shrink, and restarts the workers on each deploy. -->
[Laravel Cloud](#laravel-cloud) では、マネージドキューがワーカーを実行するため、プロセスマネージャーは必要ありません。Laravel Cloud は、キューの増減に応じてワーカーを追加・削除し、デプロイのたびにワーカーを再起動します。

<a name="restarting-workers"></a>
<!-- ### Restarting workers -->
### Restarting workers

<!-- Workers keep running the code they started with, so restart them on each deploy. The `queue:restart` command tells every worker to finish its running jobs and exit, and your process manager then starts each worker again with the new code: -->
ワーカーは起動時のコードを実行し続けるため、デプロイのたびに再起動してください。`queue:restart` コマンドは、すべてのワーカーに実行中のジョブを完了して終了するよう指示し、その後、プロセスマネージャーが新しいコードで各ワーカーを再起動します。

```shell
go run . queue:restart
```

<!-- The command reaches the workers through your [cache](cache.md), so use a store that every worker can reach, such as `database`. -->
このコマンドは [cache](cache.md) を通じてワーカーに届くため、`database` など、すべてのワーカーがアクセスできるストアを使用してください。

<a name="pausing-queues"></a>
<!-- ### Pausing queues -->
### Pausing queues

<!-- To stop workers from taking a queue's jobs without stopping the workers, such as during maintenance, pause the queue. Name the connection and the queue, or only the queue to use the default connection: -->
メンテナンス中などに、ワーカーを停止せずにキューのジョブの取得を停止するには、キューを一時停止します。接続名とキュー名を指定するか、デフォルトの接続を使用する場合はキュー名だけを指定してください。

```shell
go run . queue:pause database:emails
go run . queue:pause emails
```

<!-- The workers finish the jobs they're running, then leave the paused queue's jobs waiting. To resume the queue, run `queue:continue`: -->
ワーカーは実行中のジョブを完了してから、一時停止されたキューのジョブを待機状態のままにします。キューを再開するには、`queue:continue` を実行します。

```shell
go run . queue:continue database:emails
```

<!-- `queue:pause --all` pauses every queue on every connection, and `queue:continue --all` resumes every queue. Like `queue:restart`, pauses reach the workers through your cache. -->
`queue:pause --all` はすべての接続のすべてのキューを一時停止し、`queue:continue --all` はすべてのキューを再開します。`queue:restart` と同様に、一時停止はキャッシュを通じてワーカーに伝わります。

<a name="counting-jobs"></a>
<!-- ### Counting jobs -->
### Counting jobs

<!-- To see how far behind your workers are, count a queue's jobs with `Sizes`, such as in a command that alerts you when a queue backs up: -->
ワーカーの処理がどれほど遅れているかを確認するには、`Sizes` でキューのジョブ数を数えます。たとえば、キューにジョブが溜まったときに通知するコマンドで使用できます。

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
`Pending` はワーカーが今すぐ取得できるジョブ数、`Delayed` は遅延時間が経過するのを待っているジョブ数、`Reserved` はワーカーが実行中のジョブ数を数えます。ジョブ数を数えられないドライバーでは、`ok` は false になります。

<a name="failed-jobs"></a>
<!-- ## Failed jobs -->
## Failed jobs

<!-- Things don't always go as planned. When a job fails for good, the worker keeps it in the `failed_jobs` table. The `queue:failed` command lists those jobs, the most recent first: -->
物事が常に計画どおりに進むとは限りません。ジョブの失敗が確定すると、ワーカーはそのジョブを `failed_jobs` テーブルに保存します。`queue:failed` コマンドは、それらのジョブを新しい順に一覧表示します。

```shell
go run . queue:failed
```

<!-- To run a failed job again, pass its ID to `queue:retry`, or pass `all` to retry every failed job. The job goes back onto its connection and queue with all its tries: -->
失敗したジョブを再実行するには、その ID を `queue:retry` に渡します。失敗したすべてのジョブを再試行するには、`all` を渡します。ジョブは、すべての試行回数を伴って元の接続とキューに戻されます。

```shell
go run . queue:retry 01a1cd68-56b9-7d71-b378-e1ee2d238aa1
go run . queue:retry all
```

<!-- To delete a failed job, pass its ID to `queue:forget`. The `queue:flush` command deletes every failed job. With `--hours=48`, `queue:flush` deletes only the jobs that failed more than 48 hours ago: -->
失敗したジョブを削除するには、その ID を `queue:forget` に渡します。`queue:flush` コマンドは、失敗したすべてのジョブを削除します。`--hours=48` を指定すると、`queue:flush` は失敗してから 48 時間を超えたジョブだけを削除します。

```shell
go run . queue:forget 01a1cd68-56b9-7d71-b378-e1ee2d238aa1
go run . queue:flush --hours=48
```

<!-- Sometimes you'll want to throw away jobs that haven't run yet, such as emails queued by mistake. To delete the jobs waiting on a queue, pass the connection and the `--queue` to `queue:clear`: -->
誤ってキューに追加されたメールなど、まだ実行されていないジョブを破棄したい場合があります。キューで待機中のジョブを削除するには、接続と `--queue` を `queue:clear` に渡します。

```shell
go run . queue:clear database --queue=emails
```

<a name="queue-events"></a>
<!-- ### Queue events -->
### Queue events

<!-- You may want to report failed jobs to a service of your own, or record how long jobs take. The worker dispatches a `queue.JobProcessed` [event](events.md) after each run of a job, and a `queue.JobFailed` event after a job fails for good. `JobProcessed` holds the run's `Outcome` and `Duration`, and `JobFailed` holds the error in `Err`. Both events hold the job's `ID`, `Name`, `Connection`, `Queue`, and `Attempt` in their `Job` field. For example, this listener logs each job that fails for good: -->
失敗したジョブを独自のサービスに報告したり、ジョブの所要時間を記録したりしたい場合があります。ワーカーはジョブの各実行後に `queue.JobProcessed` [event](events.md) をディスパッチし、ジョブの失敗が確定した後に `queue.JobFailed` イベントをディスパッチします。`JobProcessed` はその実行の `Outcome` と `Duration` を保持し、`JobFailed` は `Err` にエラーを保持します。どちらのイベントも、`Job` フィールドにジョブの `ID`、`Name`、`Connection`、`Queue`、`Attempt` を保持します。たとえば、次のリスナーは失敗が確定した各ジョブをログに記録します:

```go
func ReportFailedJob(ctx context.Context, e queue.JobFailed) error {
	slog.ErrorContext(ctx, "A job failed for good.", "job", e.Job.Name, "id", e.Job.ID, "error", e.Err)

	return nil
}
```

<!-- Register the listener in `listeners.All` with `laravel.Listen(ReportFailedJob)`. Nothing waits for these listeners, so the worker logs their errors. Jobs on the `sync` connection run without a worker, so they dispatch neither event. -->
`laravel.Listen(ReportFailedJob)` を使って、`listeners.All` にリスナーを登録します。これらのリスナーの完了を待つものはないため、ワーカーがリスナーのエラーをログに記録します。`sync` 接続のジョブはワーカーなしで実行されるため、どちらのイベントもディスパッチしません。

<!-- You may check `e.Err` with `errors.As` to tell why a job failed. These are the queue's own errors, alongside the errors that your jobs return: -->
`errors.As` を使って `e.Err` を調べると、ジョブが失敗した理由を確認できます。ジョブが返すエラーに加えて、キュー自体のエラーには次のものがあります:

<!--
| Error | Why the job failed |
| --- | --- |
| `*queue.TimeoutError` | A run took longer than the job's `Timeout` |
| `*queue.MissingModelsError` | The row of a [model field](#models-in-jobs) was gone when the job ran |
| `*queue.PanicError` | The job panicked |
| `*rate.TooManyAttempts` | A [rate limit](rate-limiting.md#outside-a-request) didn't allow the job before its `RetryFor` ended |
-->
| エラー | ジョブが失敗した理由 |
| --- | --- |
| `*queue.TimeoutError` | 実行にジョブの`Timeout`を超える時間がかかった |
| `*queue.MissingModelsError` | ジョブの実行時に [model field](#models-in-jobs) の行がなくなっていた |
| `*queue.PanicError` | ジョブでパニックが発生した |
| `*rate.TooManyAttempts` | [rate limit](rate-limiting.md#outside-a-request) が、その `RetryFor` が終了するまでにジョブを許可しなかった |

<a name="writing-a-driver"></a>
<!-- ## Writing a driver -->
## Writing a driver

<!-- A package may keep jobs somewhere else, such as Beanstalkd, by adding a driver. A driver implements `queue.Driver`, which pushes and reserves jobs, and the driver's reserved jobs implement `queue.Reserved`. The worker handles retries, timeouts, and failed jobs, so a driver only stores jobs and hands them out, following the rules in the `queue.Driver` docs. -->
パッケージは、ドライバーを追加することで、Beanstalkd などの別の場所にジョブを保存できます。ドライバーは、ジョブをプッシュして予約する `queue.Driver` を実装し、そのドライバーが予約したジョブは `queue.Reserved` を実装します。再試行、タイムアウト、失敗したジョブはワーカーが処理するため、ドライバーは `queue.Driver` のドキュメントに記載されたルールに従って、ジョブの保存と引き渡しのみを行います。

<!-- Your application adds a connection with a driver of its own in `Options.QueueConnections`. A package adds one from its `Register` method with `Registrar.QueueConnection`: -->
アプリケーションでは、`Options.QueueConnections` に独自のドライバーを使用する接続を追加します。パッケージでは、`Register` メソッドから `Registrar.QueueConnection` を使って接続を追加します。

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
デフォルトにするには、`QUEUE_CONNECTION=beanstalkd` を設定します。パッケージのジョブは、アプリケーションの `Options.Jobs` と同様に、`Registrar.Jobs` に登録します。

<!-- `queuetest.TestDriver` checks that a driver keeps the contract that the worker relies on. Run `TestDriver` against a real server in your driver's tests: -->
`queuetest.TestDriver` は、ワーカーが前提とする契約をドライバーが守っていることを確認します。ドライバーのテストでは、実際のサーバーに対して `TestDriver` を実行します。

```go
func TestTheDriverKeepsTheContract(t *testing.T) {
	queuetest.TestDriver(t, beanstalkd.New("127.0.0.1:11300"))
}
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When you test code that dispatches jobs, you'll usually check that the code dispatched the right job without running the job, then test the job on its own. -->
ジョブをディスパッチするコードをテストする際は、通常、ジョブを実行せずに、コードが正しいジョブをディスパッチしたことを確認してから、ジョブを単独でテストします。

<!-- Tests run every job on the `sync` connection, even a job, chain, or batch that names another connection, so a job that you don't fake runs as soon as it's dispatched. To [test against a real queue](#testing-the-worker), give the test a queue connection with `laraveltest.Queue`, and every job goes there instead. -->
テストでは、別の接続を指定したジョブ、チェーン、バッチも含め、すべてのジョブが `sync` 接続で実行されるため、フェイク化していないジョブはディスパッチされるとすぐに実行されます。[test against a real queue](#testing-the-worker)には、`laraveltest.Queue` でテストにキュー接続を指定します。すると、すべてのジョブが代わりにその接続に送られます。

<a name="faking-the-queue"></a>
<!-- ### Faking the queue -->
### Faking the queue

<!-- `queuetest.New` installs a fake queue in your test's application that records dispatched jobs without pushing or running them. Build the client, pass the client to `queuetest.New`, then make assertions on the fake. For example, this test uploads a podcast and checks that the upload queued one `ProcessPodcast` job for the new podcast: -->
`queuetest.New` は、テストのアプリケーションにフェイクキューを組み込みます。このキューは、ディスパッチされたジョブをプッシュも実行もせずに記録します。クライアントを作成し、そのクライアントを `queuetest.New` に渡してから、フェイクに対してアサーションを行います。たとえば、次のテストではポッドキャストをアップロードし、そのアップロードによって新しいポッドキャスト用の `ProcessPodcast` ジョブが1件キューに登録されたことを確認します。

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
マッチ関数は `queuetest.Job` を受け取ります。これは、`Job` にジョブを保持し、そのジョブの `ID`、`Connection`、`Queue`、`Delay` も保持します。ジョブのフィールドは、キューに保存された後にワーカーが読み取るのと同じ状態で読み取れます。フェイクには `AssertNotPushed` と `AssertNothingPushed()` もあり、`Pushed[T]()` は指定した型の記録済みジョブを返します。

<!-- Sometimes a test should run most jobs and fake only a few, such as a job that calls a payment provider. To fake only some jobs, pass `queuetest.Only(jobs.ProcessPodcast{})`, or fake every job except some with `queuetest.Except(jobs.SendInvoice{})`. The jobs that the fake doesn't record dispatch as usual. -->
テストでは、ほとんどのジョブを実行し、決済プロバイダーを呼び出すジョブなど、一部のジョブだけをフェイクにしたい場合があります。一部のジョブだけをフェイクにするには `queuetest.Only(jobs.ProcessPodcast{})` を渡します。また、`queuetest.Except(jobs.SendInvoice{})` を使うと、一部を除くすべてのジョブをフェイクにできます。フェイクが記録しないジョブは、通常どおりディスパッチされます。

<a name="testing-a-job"></a>
<!-- ### Testing a job -->
### Testing a job

<!-- To test a job's `Handle`, run one attempt on the application under test with `client.Attempt`, and assert how the attempt ended. For example, this test checks that the [`ProcessPodcast` job](#releasing-deleting-and-failing) waits for a podcast that's still uploading: -->
ジョブの `Handle` をテストするには、`client.Attempt` を使ってテスト対象のアプリケーション上で1回の試行を実行し、その試行がどのように終了したかをアサートします。たとえば、このテストでは、[`ProcessPodcast` job](#releasing-deleting-and-failing) がまだアップロード中のポッドキャストを待つことを確認します。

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
ジョブは、ワーカーが実行する場合と同様に [middleware](#job-middleware) を経由して実行され、テスト用アプリケーションの [services](#services-in-jobs) に到達します。誰にも課金せずに請求書に基づく課金を行うジョブをテストするには、[Replacing dependencies](testing.md#replacing-dependencies) に示すように、課金クライアントをフェイクのプロバイダーと通信するものに置き換えます。

```go
client := tests.New(t)
services.From(client.Context()).Billing = fakeBilling

client.Attempt(jobs.ChargeInvoice{InvoiceID: 42}).AssertSucceeded()
```

<!-- To test how a job behaves on a later try, such as a job that gives up on its third run, pass `queuetest.Number(3)` to set the run's number. The result that `client.Attempt` returns has `AssertSucceeded`, `AssertReleased`, `AssertReleasedAfter`, `AssertDeleted`, and `AssertFailed`, and `AssertFailedWith(target)` checks the error with `errors.Is`. A job that a [rate limit](#job-middleware) refuses releases until the limit allows it, as on a worker, unless its `RetryFor` ends first. An attempt doesn't retry the job or run its `Failed` method. -->
3回目の実行で処理を断念するジョブなど、後続の試行でのジョブの動作をテストするには、`queuetest.Number(3)` を渡して実行回数を設定します。`client.Attempt` が返す結果には `AssertSucceeded`、`AssertReleased`、`AssertReleasedAfter`、`AssertDeleted`、`AssertFailed` があり、`AssertFailedWith(target)` は `errors.Is` を使ってエラーを確認します。[rate limit](#job-middleware) に拒否されたジョブは、ワーカー上での場合と同様に、制限によって実行が許可されるまでリリースされます。ただし、その前に `RetryFor` が終了する場合を除きます。試行では、ジョブの再試行も、その `Failed` メソッドの実行も行いません。

<a name="testing-chains-and-batches"></a>
<!-- ### Testing chains and batches -->
### Testing chains and batches

<!-- The fake records the first job of a chain, together with the rest of the chain. To check a chain's jobs, pass `AssertChained` the first job's type and a value of each chained job's type, in order: -->
フェイクは、チェーンの最初のジョブを、チェーンの残りの部分とともに記録します。チェーンのジョブを確認するには、`AssertChained` に最初のジョブの型と、チェーン内の各ジョブの型の値を順番に渡します。

```go
queued.AssertChained[jobs.ProcessPodcast](jobs.OptimizePodcast{}, jobs.ReleasePodcast{})
```

<!-- To check the chained jobs' data, read the recorded job's `Chain`, which holds the chained jobs themselves. The fake also records each batch without storing the batch or running its jobs. To check a batch, pass `AssertBatched` a function that matches it: -->
チェーン内のジョブのデータを確認するには、記録されたジョブの `Chain` を読み取ります。これにはチェーン内のジョブ自体が格納されています。フェイクは、バッチを保存したり、そのジョブを実行したりすることなく、各バッチも記録します。バッチを確認するには、そのバッチに一致するかどうかを判定する関数を `AssertBatched` に渡します。

```go
queued.AssertBatched(func(batch queue.Batched) bool {
	return batch.Name == "Import CSV" && len(batch.Jobs) == 3
})
```

<!-- The `queue.Batched` value also holds the batch's `Then`, `Catch`, and `Finally` callbacks, and whether the batch allows failures. `queued.AssertBatchCount(n)` checks how many batches were dispatched, and `queued.AssertNothingBatched()` checks that no batch was. `AssertPushedWithoutChain[T]()` checks that a job of type `T` was dispatched on its own, without a chain after it. To test a callback, call its method with `client.Context()` and a `*queue.Batch` that you build. -->
`queue.Batched` の値には、バッチの `Then`、`Catch`、`Finally` コールバックと、バッチが失敗を許容するかどうかも格納されています。`queued.AssertBatchCount(n)` はディスパッチされたバッチ数を確認し、`queued.AssertNothingBatched()` はバッチが1つもディスパッチされていないことを確認します。`AssertPushedWithoutChain[T]()` は、型 `T` のジョブが、後続のチェーンを伴わずに単独でディスパッチされたことを確認します。コールバックをテストするには、`client.Context()` と自分で構築した `*queue.Batch` を渡して、そのメソッドを呼び出します。

<!-- To test a job that adds jobs to its chain or batch, run the job with `client.Attempt`. Pass `queuetest.InBatch()` for a job that adds jobs to its batch. The result's `Chained` and `AddedToBatch` list the jobs that the job added, without running them, and `AssertBatchCancelled` checks that the job cancelled its batch. -->
自身のチェーンやバッチにジョブを追加するジョブをテストするには、`client.Attempt` を使ってジョブを実行します。自身のバッチにジョブを追加するジョブには、`queuetest.InBatch()` を渡します。結果の `Chained` と `AddedToBatch` には、そのジョブが追加したジョブが実行されずに一覧として格納され、`AssertBatchCancelled` はジョブが自身のバッチをキャンセルしたことを確認します。

<a name="testing-the-worker"></a>
<!-- ### Testing the worker -->
### Testing the worker

<!-- To test jobs end to end, run your migrations in the test database, and send jobs to the `database` connection with `laraveltest.Queue`. Jobs then wait in the `jobs` table, in place of running when they're dispatched, until the test runs the worker: -->
ジョブをエンドツーエンドでテストするには、テスト用データベースでマイグレーションを実行し、`laraveltest.Queue` を使って `database` 接続にジョブを送信します。ジョブはディスパッチ時に実行される代わりに、テストがワーカーを実行するまで `jobs` テーブルで待機します。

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
