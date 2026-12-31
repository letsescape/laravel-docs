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
## Introduction

While building your web application, you may have work that takes too long to do while a user waits, such as transcoding an uploaded podcast or sending a batch of emails. Queues let you defer that work as a job, so your application responds right away while a separate queue worker process handles it in the background.

Laravel provides one queueing API across your database, Redis, Amazon SQS, and Laravel Cloud's managed queues, so your jobs need no changes when you move from one to another. Each job is a struct with a `Handle` method that runs when a worker started with `laravel queue:work` picks it up.

For quick work that you can afford to lose in a crash, [`r.Background`](context.md#background-work) runs in the current process without a queue. Some features also queue their work for you: [mail](mail.md#queueing-mail) and [notifications](notifications.md#queueing-notifications) send from a worker when you call `Queue` in place of `Send`, and a [queued listener](events.md#queued-listeners) runs an event's listener on the queue.

<a name="connections-and-queues"></a>
### Connections and queues

Before you dispatch a job, it's important to know the difference between connections and queues. A connection is a backend that keeps jobs, like your database or a Redis server. A queue is a named list of jobs on a connection, and a connection may have any number of them.

When you dispatch a job without specifying a queue, it's pushed onto the connection's `default` queue. Using separate queues lets you prioritize work. For example, you may push urgent jobs onto a `high` queue and instruct your worker to process them first:

```shell
laravel queue:work --queue=high,default
```

<a name="configuration"></a>
## Configuration

By default, Laravel uses the `database` queue connection and stores queued jobs in a `jobs` table on your default database connection. An application without `DATABASE_URL` uses the `sync` connection instead, which runs each job as soon as it's dispatched. You may choose a different connection or customize the defaults through your environment variables:

| Variable | Sets | Default |
| --- | --- | --- |
| `QUEUE_CONNECTION` | The default connection | `database`, or `sync` without a database |
| `QUEUE_CACHE_STORE` | The cache store for worker signals, job error counts, unique job locks, and debounce state | The default cache store |
| `DB_QUEUE_CONNECTION`, `DB_QUEUE_TABLE`, `DB_QUEUE` | The `database` connection's [database connection](database.md#using-more-than-one-database), table, and default queue | The default database, `jobs`, and `default` |
| `REDIS_QUEUE_CONNECTION`, `REDIS_QUEUE` | The `redis` connection's Redis connection and default queue | `default` and `default` |
| `DB_QUEUE_FAILED_CONNECTION`, `DB_QUEUE_FAILED_TABLE` | Where [failed jobs](#failed-jobs) are stored | The default database and `failed_jobs` |

The [Amazon SQS](#amazon-sqs) and [Laravel Cloud](#laravel-cloud) connections have their own environment variables.

<a name="drivers"></a>
### Drivers

Laravel includes several built-in queue drivers:

| Driver | Behavior |
| --- | --- |
| `database` | Stores jobs in a [table](#the-jobs-table) on one of your [database connections](database.md) |
| `redis` | Stores jobs in [Redis](#redis) |
| `sqs` | Pushes jobs to [Amazon SQS](#amazon-sqs) queues |
| `cloud` | Pushes jobs to [Laravel Cloud's managed queues](#laravel-cloud) |
| `sync` | Runs each job as soon as you dispatch it, in the current process, and returns its error from the dispatch |
| `discard` | Discards dispatched jobs without running them |

The `sync` driver is useful during local development when you don't want to run a separate worker, and Laravel uses it by default in tests. To turn queued work off entirely, set `QUEUE_CONNECTION=discard`.

<a name="the-jobs-table"></a>
### The jobs table

The `database` driver stores queued jobs in a `jobs` table and moves permanently [failed jobs](#failed-jobs) to a `failed_jobs` table, so you can inspect and retry them later. Your application's `create_jobs_table` migration creates these tables and the [batch tables](#the-batches-tables) using `queue.CreateTables(ctx)`, so run your migrations before dispatching jobs:

```shell
laravel migrate
```

If you need to add the queue tables to an existing application, call `queue.CreateTables(ctx)` inside a [migration](migrations.md). It creates `jobs`, `failed_jobs`, `job_batches`, and `job_batch_jobs` using your configured table names (`DB_QUEUE_TABLE` and `DB_QUEUE_FAILED_TABLE`). Permanently failed jobs are written to `failed_jobs` whichever queue driver you use, except on [Laravel Cloud](#laravel-cloud), where managed queues keep failed jobs in the Laravel Cloud dashboard so you can inspect, retry, or delete them there instead. If you'd rather discard failed jobs than store them, set `cfg.Queue.Failed.Discard` in your options' [`configure` function](configuration.md#changing-laravels-configuration):

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Queue.Failed.Discard = true
}
```

<a name="redis"></a>
### Redis

To store queued jobs in Redis, configure a [Redis connection](redis.md#configuration) and set `QUEUE_CONNECTION=redis`. The `redis` queue connection uses the `default` Redis connection, which `REDIS_URL` and `REDIS_DB` set, and which defaults to database 0 of `redis://127.0.0.1:6379`.

Store queued jobs in a separate Redis database from your [cache](cache.md), since flushing the cache clears every key in that database. By default, the `default` Redis connection uses database 0 and the `cache` connection uses database 1. If your `REDIS_URL` names a database number, both connections share it, so you should add a dedicated Redis connection for queues and set `REDIS_QUEUE_CONNECTION` to its name:

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Redis.Connections["queues"] = config.RedisConnection{
		URL: env.String("REDIS_QUEUES_URL", "redis://queues.internal:6379"),
	}
}
```

Because Laravel doesn't prefix queue keys, separate applications should use their own Redis servers or databases. Failed jobs and [batches](#job-batches) still go to your database, so keep the [jobs table migration](#the-jobs-table) if you use them.

<a name="blocking"></a>
#### Blocking

By default, an idle worker sleeps for `--sleep` seconds before polling for new jobs. With `BlockFor`, the worker instead waits on Redis for up to that long, and claims a job the moment one is pushed. Set `BlockFor` on the `redis` connection in your `configure` function:

```go
redisQueue := cfg.Queue.Connections["redis"]
redisQueue.BlockFor = 5 * time.Second
cfg.Queue.Connections["redis"] = redisQueue
```

<a name="amazon-sqs"></a>
### Amazon SQS

To use [Amazon SQS](https://aws.amazon.com/sqs/) for your queues, set `QUEUE_CONNECTION=sqs`. You may configure the `sqs` connection using these environment variables:

| Variable | Description | Default |
| --- | --- | --- |
| `SQS_REGION` | The AWS region for your queues | `AWS_DEFAULT_REGION`, then the [region AWS finds](filesystem.md#aws-credentials) (`AWS_REGION`, for example) |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | AWS credentials | The [default credential chain](filesystem.md#aws-credentials) (like a container's IAM role) |
| `SQS_PREFIX` | Base URL for your queues (`https://sqs.us-east-1.amazonaws.com/123456789012`) | Look up each queue's URL by name |
| `SQS_SUFFIX` | Suffix appended to every queue name (`-production`) | None |
| `SQS_QUEUE` | The connection's default queue | `default` |
| `AWS_ENDPOINT_URL_SQS` | Custom SQS endpoint (like a local emulator) | AWS's endpoint for the region |
| `SQS_OVERFLOW_ENABLED`, `SQS_OVERFLOW_STORE` | Stores payloads that exceed SQS limits in a cache store | Off, using the default cache store |

Each queue name maps directly to an SQS queue. With the prefix and suffix above, the `emails` queue resolves to `https://sqs.us-east-1.amazonaws.com/123456789012/emails-production`. Because Laravel doesn't create SQS queues, create them in AWS first. To enable long polling so idle workers wait for new jobs efficiently, set each queue's receive message wait time in AWS, up to 20 seconds.

You may dispatch jobs with delays longer than SQS's 15-minute limit, and Laravel holds them until they're due. Because failed jobs from SQS are written to the [`failed_jobs` table](#the-jobs-table), keep that migration unless you discard failed jobs.

<a name="fifo-queues"></a>
#### FIFO queues

Any queue name ending in `.fifo` is treated as an SQS FIFO queue, which processes the jobs within each message group one at a time, in dispatch order. When `SQS_SUFFIX` is set, Laravel inserts it before `.fifo`, so `orders.fifo` becomes `orders-production.fifo`. Use `OnGroup` to assign a message group; jobs dispatched without one share a single group. For example, this handler gives each customer a group of their own, so one customer's orders ship in the order they were placed while other customers' orders ship alongside them:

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

A [chain](#job-chains) or [batch](#job-batches) dispatched with `OnGroup` puts every one of its jobs in the group.

SQS FIFO queues drop any job whose deduplication ID matches another job dispatched within the last five minutes. By default, Laravel generates a unique ID for each dispatch, so duplicate dispatches run separately. To deduplicate jobs instead (for example, when a customer clicks the ship button twice), pass your own `DeduplicationID`:

```go
_, err := queue.OnQueue("orders.fifo").
	DeduplicationID(fmt.Sprintf("ship-order-%d", order.ID)).
	Dispatch(r, jobs.ShipOrder{OrderID: order.ID})
```

A deduplication ID names one job. A chain dispatched with `DeduplicationID` gives it to its first job, while `Bulk` or a batch of more than one job fails to dispatch, since the queue would keep only the first of them.

SQS FIFO queues don't support per-message delays, so dispatch delayed jobs to a standard queue. Other drivers ignore `OnGroup` and `DeduplicationID`.

<a name="large-payloads"></a>
#### Large payloads

SQS messages are limited to 1 MiB, and dispatching a larger job returns an error. To support larger payloads, set `SQS_OVERFLOW_ENABLED=true`. Oversized payloads are then stored in your [cache](cache.md) while the SQS message carries only the cache key. Set `SQS_OVERFLOW_STORE` to choose a specific store, or omit it to use your default store. Make sure you use a cache store that every process shares, such as `database` or `redis`, so all workers can read the payload.

<a name="laravel-cloud"></a>
### Laravel Cloud

On [Laravel Cloud](https://laravel.com/cloud), managed queues provide fully managed, auto-scaling queue infrastructure with no AWS setup. Because managed queues scale automatically to absorb sudden bursts of jobs, you don't need to provision SQS queues, manage IAM credentials, or size queue servers yourself. Applications with managed queues receive a preconfigured `cloud` connection automatically; set `QUEUE_CONNECTION=cloud` to use it as your default connection.

Managed queues are backed by SQS, so they support every [`sqs` driver](#amazon-sqs) feature, including [FIFO queues](#fifo-queues) and [large payloads](#large-payloads). You may turn on payload overflow from Laravel Cloud's queue settings, or with `CLOUD_QUEUE_OVERFLOW_ENABLED` and `CLOUD_QUEUE_OVERFLOW_STORE`. The Laravel Cloud dashboard tracks each job's progress and stores permanently failed jobs instead of writing them to your `failed_jobs` table, so you can inspect, retry, or delete failed jobs directly from the dashboard.

<a name="defining-your-own-connections"></a>
### Defining your own connections

When you need an additional connection (for example, a `reports` connection that stores its jobs in a `report_jobs` table on the `reporting` [database connection](database.md#using-more-than-one-database)), add it to `cfg.Queue.Connections` in your options' [`configure` function](configuration.md#changing-laravels-configuration). Laravel calls `configure` with the default connections already in place, for your application and its tests, and several connections may share the same driver with different settings:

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

You may then dispatch jobs to the connection by name, as [Connections, queues, and delays](#connections-queues-and-delays) shows.

<a name="creating-jobs"></a>
## Creating jobs

A job is a struct with a `Handle(ctx context.Context) error` method. New applications keep their jobs in the `jobs` package, and list a value of each job type in `jobs.All`, so a worker can find a job's type when it runs. The `make:job` command writes a new job and adds it to that list:

```shell
laravel make:job ProcessPodcast
```

For example, consider a podcast publishing application that processes each uploaded episode before publishing it. This job receives a podcast's ID and reads the `models.Podcast` when it runs:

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

When you write a job by hand, add it to `jobs.All` yourself:

```go
// jobs/jobs.go
package jobs

var All = []any{
	ProcessPodcast{},
}
```

A job may also live in your own package, beside the code that dispatches it. For example, a `FulfillOrder` job may live in `store`, beside the `store.PlaceOrder` function that queues it. If `FulfillOrder` lived in `jobs`, it would import `store` for its work while `store` imported `jobs` to dispatch it, and Go doesn't allow that import cycle. To write such a job, name its package before the type:

```shell
laravel make:job store.FulfillOrder
```

The command writes `store/fulfill_order.go` and lists `store.FulfillOrder{}` in `jobs.All`. To learn more about organizing your application's packages, check out the structure guide's section on [adding your own packages](structure.md#adding-your-own-packages).

Because the queue stores a job's exported fields as JSON until a worker runs it, a job should carry plain data or [models](#models-in-jobs) rather than database connections or open files. A `json` tag renames a field, and `json:"-"` leaves one out.

`Handle` returns `nil` when the job succeeds, or an error to fail it. Its `ctx` carries your application, so the job reaches the database, the cache, the queue, and your configuration through `ctx`, as a command does, though there is no HTTP request, session, or logged-in user. Laravel carries the [log values](context.md#adding-to-the-context) of the context that dispatched the job (like the active tenant) into the job's `ctx`.

<a name="models-in-jobs"></a>
### Models in jobs

Instead of storing an ID and reading the record yourself, a job may store [models](models.md) directly as fields. Tag a model field `queue:"model"`, and the queue stores only the model's ID. Before `Handle` runs, the worker reads the row again, so your job always works with fresh data:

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

Pass a model you've saved when dispatching (`jobs.SendWelcomeEmail{User: user}`), because a model without an ID fails the dispatch. A `*models.User` field also stores only the user's ID and may be nil, and a `[]models.User` field stores each user's ID. Relationships aren't stored, so load any relationships `Handle` needs with `model.Load(ctx, &j.User, "posts")`.

If a model lives in [another database](database.md#using-more-than-one-database) (like a reporting database), name its connection in the tag:

```go
type SummarizeRegion struct {
	Region models.Region `queue:"model,connection=reporting"`
}
```

If a model's row no longer exists when the job runs, the worker deletes the job without running it. For example, there's no reason to send a welcome email to a user who has already deleted their account, and retrying the job couldn't bring the row back anyway. The worker logs each job it deletes this way at the `INFO` level, naming the missing model and its IDs, and the [`JobProcessed`](#events) event for the job reports the `queue.MissingModels` outcome. For a slice field, the worker leaves out the models whose rows are gone, and the job runs with the rest.

When the deleted job is part of a [chain](#job-chains), the rest of the chain doesn't run, and the [chain's `Catch` callback](#chain-failures) isn't called, since no job failed. In a [batch](#job-batches), the job and the rest of its chain count as skipped, so the batch can still finish and run its `Then` callbacks.

If a deleted row means something went wrong, such as a payment job whose invoice should never disappear, or a chain that must undo its earlier steps in `Catch`, set the `FailWhenMissingModels` option to fail the job permanently with a `*queue.MissingModelsError` instead:

```go
func (ChargeInvoice) JobOptions() queue.Options {
	return queue.Options{FailWhenMissingModels: true}
}
```

Even when using `FailWhenMissingModels`, the failed job's `Failed` method does not run, since the worker can't read the job's models to pass to it.

The job of a [queued listener](events.md#queued-listeners) may hold models in `queue:"model"` fields too. For example, a queued listener of `model.Created[models.User]` may put `e.Model` in a `queue:"model"` field of its job.

<a name="services-in-jobs"></a>
### Services in jobs

A job's fields hold data and models, so a job that needs a service of your own (like a payment provider's client) can't carry it. It reaches your application's [services](services.md) from its `ctx` instead, with `services.From`:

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

A job's `Failed` method, its middleware, and a batch's callbacks reach the services from their `ctx` too. In tests, jobs run with the test's application, so a test that [replaces a service](#testing-a-job) gives its jobs the replacement.

A job runs without the user who dispatched it, so give the job the user in a model field when it needs them. To run code that reads the logged-in user or checks an ability, log the user in with [`auth.WithUser`](authentication.md#retrieving-the-logged-in-user).

<a name="job-names"></a>
### Job names

Laravel records each job's name in the queue payload and finds the job's type by that name when a worker runs it. By default, the name is the type's package path and name (`app/jobs.ProcessPodcast`, for example). If you rename or move the type, jobs already sitting on the queue have no type to run. To keep a job's name stable across refactors, give it a `JobName` method:

```go
func (ProcessPodcast) JobName() string { return "podcasts.process" }
```

Jobs already on the queue keep the fields they were stored with. A field you add reads as its zero value from those jobs, so choose a zero value that means what the old jobs meant. When renaming a field, keep its old name in a `json` tag so previously queued jobs still decode. For example, this job renamed `PodcastID` to `EpisodeID`, and added `IncludeTimestamps`, which is false for the jobs queued before it:

```go
type TranscribeEpisode struct {
	EpisodeID         int64 `json:"PodcastID"`
	IncludeTimestamps bool
}
```

If you add a new model field to a job, make it a pointer or a slice, which reads as nil or empty from the jobs already on the queue.

<a name="dispatching-jobs"></a>
## Dispatching jobs

Once you've written a job, dispatch it by passing it to `queue.Dispatch`, which pushes the job onto your default queue connection. This handler creates a podcast and queues it for background processing:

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

`Dispatch` returns the job's `queue.JobID`, or an empty `queue.JobID` when a [unique job](#unique-jobs) already holds its lock. You may dispatch jobs from handlers, commands, scheduled tasks, listeners, or other jobs. A handler passes `r`, and the others pass the `ctx` they received.

<a name="connections-queues-and-delays"></a>
### Connections, queues, and delays

Sometimes a job belongs on another connection or queue, or shouldn't run until later. Start the dispatch with `queue.OnConnection`, `queue.OnQueue`, or `queue.Delay`, and chain the others before `Dispatch`:

```go
_, err := queue.OnConnection("reports").
	OnQueue("podcasts").
	Delay(10*time.Minute).
	Dispatch(r, jobs.ProcessPodcast{PodcastID: podcast.ID})
```

When the job should run at a certain time, such as a reminder an hour before an event starts, use `queue.DelayUntil` instead of working out the delay yourself. The delay counts down on your application's clock, so a test that [travels in time](testing.md#time-travel) sees the delay it expects:

```go
_, err := queue.DelayUntil(event.StartsAt.Add(-time.Hour)).
	Dispatch(r, jobs.SendReminder{EventID: event.ID})
```

A time that has already passed runs the job without waiting. The `sync` connection ignores delays and runs the job immediately.

To route every dispatch of a job to a specific queue by default, set the [`Queue` option](#job-options) on the job itself (`queue.Options{Queue: "podcasts"}`). Calling `OnQueue` at dispatch time overrides that default.

<a name="jobs-and-database-transactions"></a>
### Database transactions

When you dispatch a job inside a [database transaction](database.md#transactions) with the transaction's `ctx`, Laravel waits until the outermost transaction commits before pushing the job onto the queue, and discards it if the transaction rolls back. This ensures a worker never tries to process a job before its database records are visible:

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

Inside the transaction, `Dispatch` returns the `JobID` immediately and pushes the job once the transaction commits. `Bulk`, [chains](#job-chains), and [batches](#job-batches) wait for the commit too. If pushing to the queue fails after the commit, your data stays committed, and `db.Transaction` reports the error rather than returning it, as described in [work after the commit](database.md#after-commit-work).

[Events](events.md#database-transactions) dispatched inside a transaction also wait until the transaction commits before running.

<a name="synchronous-dispatching"></a>
### Synchronous dispatching

If you want to execute a job immediately within the current process instead of pushing it to a queue (for example, in a command that you run by hand and want to watch finish), call `queue.DispatchSync`:

```go
err := queue.DispatchSync(r, jobs.ProcessPodcast{PodcastID: podcast.ID})
```

The job runs through its normal lifecycle, including its [middleware](#job-middleware), and `DispatchSync` returns any error from `Handle`. Unlike `Dispatch`, it runs immediately even inside an open database transaction, so the job sees uncommitted writes from that transaction.

<a name="dispatching-jobs-in-bulk"></a>
### Dispatching jobs in bulk

To enqueue many jobs at once (like one for each of a podcast's subscribers), pass them, or a typed slice of them, to `queue.Bulk`. Laravel sends them in as few backend requests as possible rather than pushing each job individually:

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

`Bulk` returns the jobs' IDs in order. If pushing fails partway through, earlier jobs may already be queued. When you need to track a group of jobs together or run callbacks once they complete, use a [job batch](#job-batches) instead.

<a name="unique-jobs"></a>
### Unique jobs

Sometimes you want to ensure that only one instance of a job is on the queue at any given time. Set `Unique: true` in `JobOptions` to prevent duplicate dispatches while an existing instance is waiting or running:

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

While `UpdateSearchIndex` is queued or running, Laravel silently ignores additional dispatches across all connections and queues. The lock is released automatically once the job finishes or fails permanently.

> [!WARNING]
> Unique jobs rely on [atomic cache locks](cache.md#atomic-locks), so all dispatchers and workers must share the same [queue cache store](#configuration), such as `database` or `redis`.

<a name="unique-id-and-lock-duration"></a>
#### Unique ID and lock duration

By default, uniqueness applies to the job type as a whole. If you want to allow concurrent jobs for different records (for example, updating search indexes for different products at the same time), define a `UniqueID() string` method. You may also set `UniqueFor` instead of `Unique` to cap how long the lock is held:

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

With `UniqueFor: time.Hour`, Laravel ignores duplicate dispatches for the same product until the job finishes, fails permanently, or an hour passes (including delays and retries). Setting a lock duration also prevents a lost or cleared job from holding the lock indefinitely.

Jobs dispatched inside a [chain](#job-chains) release their lock before the next job in the chain is dispatched; if the next job's lock is already held, the remainder of the chain is skipped. Jobs in [batches](#job-batches) and direct `DispatchSync` calls bypass uniqueness. If you want to keep the *latest* dispatch rather than the first, use a [debounced job](#debounced-jobs) instead.

<a name="debounced-jobs"></a>
### Debounced jobs

When a job may be dispatched repeatedly in quick succession, you may only want the latest dispatch to execute. For example, if a post is edited three times in a few seconds, its search index only needs to be updated once. Set the `DebounceFor` option and add a `DebounceID` method to group dispatches that should supersede each other:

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

Each dispatch waits 30 seconds before becoming eligible to run. When its turn arrives, the worker discards it if a newer dispatch for the same post is still pending. Without a `DebounceID` method, every dispatch of that job type supersedes earlier ones.

If edits arrive continuously, each dispatch would reset the window indefinitely. To cap the total delay, set `MaxWait`. Once the oldest pending dispatch reaches that age, the next dispatch runs immediately:

```go
return queue.Options{DebounceFor: 30 * time.Second, MaxWait: 2 * time.Minute}
```

Laravel tracks debounce state in your [queue cache store](#configuration), so make sure you use a shared store like `database` or `redis`. Because the `sync` connection executes jobs immediately, it doesn't debounce dispatches.

<a name="job-options"></a>
## Retries and timeouts

By default, a job that returns an error or panics is attempted once and not retried. A job that calls another service may succeed on a second try, so you may configure retries, backoff delays, and execution timeouts in a `JobOptions` method:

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

With these options, a failing job waits 10 seconds before its second attempt and one minute before its third before failing permanently. Each entry in `Backoff` sets the wait before the corresponding retry, and the final duration repeats for any later retries.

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

The worker calls `JobOptions` on the job it reads from the queue, so updating the method applies to jobs already sitting on the queue once you deploy the new code. Because the method receives the job, it may also return options from the job's fields, like a `Tries` value that the dispatching code chose.

When a job exceeds its `Timeout`, the worker ends the attempt's `ctx` and fails the attempt with a `*queue.TimeoutError`. Go can't stop a goroutine from outside, so pass `ctx` to the queries and requests your job makes, and they stop when the context ends.

When an attempt fails and the job will be retried, the worker logs the error as a warning. Once a job fails permanently, the worker records it in the [failed jobs table](#failed-jobs), calls its [`Failed` method](#handling-failures), and reports the error, which logs it and passes it to your [error reporting](errors.md#reporting-errors). A job with a `RetryFor` fails permanently as soon as its window would end before its next attempt, and the failed job keeps that attempt's error.

<a name="limiting-errors"></a>
### Limiting errors

A job that [releases itself](#releasing-deleting-and-failing) repeatedly (for example, one waiting on an external rate limit) may need many attempts while still failing quickly if unexpected errors occur. Pair `RetryFor` with `MaxErrors`, so the job can keep releasing within the time window while failing permanently after a set number of errors:

```go
func (SyncContacts) JobOptions() queue.Options {
	return queue.Options{RetryFor: time.Hour, MaxErrors: 3}
}
```

Workers track error counts in your [queue cache store](#configuration), so use a shared store like `database` or `redis`.

<a name="inside-a-job"></a>
## Inside a job

A job may call `queue.AttemptOf(ctx)` to inspect the current execution. `Number()` returns the attempt count, starting at 1, and `ID()` returns the job's `JobID`:

```go
func (j ProcessPodcast) Handle(ctx context.Context) error {
	attempt := queue.AttemptOf(ctx)
	slog.InfoContext(ctx, "processing podcast", "id", attempt.ID(), "run", attempt.Number())

	// ...

	return nil
}
```

You may also inspect the current job's name, connection, and queue with `Name()`, `Connection()`, and `Queue()`.

<a name="releasing-deleting-and-failing"></a>
### Releasing, deleting, and failing

A job may also control its own lifecycle by returning one of the queue's errors from `Handle`. For example, this job deletes itself if its podcast was deleted, and releases itself back onto the queue if the audio upload is still in progress:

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

- `queue.Release(delay)` pushes the job back onto its queue to run again after the given delay. Releases count toward `Tries`, so jobs that release frequently should use `RetryFor` instead, as shown in [Limiting errors](#limiting-errors).
- `queue.Delete()` removes the job from the queue without retrying it.
- `queue.Fail(err)` fails the job permanently with `err`, without further retries.

Any other error fails the attempt, and the worker retries the job if its options allow. The one exception is a [rate limit](rate-limiting.md#outside-a-request)'s `*rate.TooManyAttemptsError`: returning it releases the job back onto the queue until the rate limit allows it to run, and fails the job permanently if that wait would run past its `RetryFor`.

<a name="handling-failures"></a>
### Handling failures

When a job fails permanently, you may want to notify the user or clean up partial work. Add a `Failed` method alongside `Handle`, and the worker calls it with the error that failed the job. For example, this method records the error on the podcast, so your application can show the podcast's owner what went wrong:

```go
func (j ProcessPodcast) Failed(ctx context.Context, err error) error {
	_, updateErr := db.Table("podcasts").
		WhereEq("id", j.PodcastID).
		Update(ctx, db.Values{"failure": err.Error()})

	return updateErr
}
```

`Failed` receives a fresh copy of the job decoded from the stored payload, with any model fields read again, so changes `Handle` made to its own copy are not carried over. The worker logs any error that `Failed` returns.

<a name="job-middleware"></a>
## Job middleware

When multiple jobs share the same guard or rate-limiting logic, such as staying within a mail provider's sending limit or skipping unverified users, extract it into job middleware instead of repeating it in every `Handle` method. To stop a job from overlapping with itself, build a middleware around a [cache lock](cache.md#atomic-locks).

<a name="defining-middleware"></a>
### Defining middleware

A job middleware is a `queue.Middleware`: a function that receives the attempt's `ctx` and a `next` function representing the rest of the job. For example, this middleware [rate limits](rate-limiting.md#outside-a-request) mail jobs to 14 per second across all workers. When a job is over the limit, `rate.Attempt` returns a `*rate.TooManyAttemptsError`, and the worker releases the job back onto the queue until capacity is available:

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

`next(ctx)` runs the rest of the job and returns its error, allowing your middleware to run code before and after `Handle`, or skip it altogether. The middleware's `ctx` is the job's, so it may call `queue.AttemptOf(ctx)` and return `queue.Release`, `queue.Delete`, or `queue.Fail` as `Handle` would.

To pass data from the job into a middleware (like a user ID), write a function that takes the data and returns a `queue.Middleware`. You then call it with the job's fields when [assigning the middleware to a job](#assigning-middleware-to-jobs): `SkipUnverifiedUsers(j.UserID)`. For example, this middleware deletes the job when the user hasn't verified their email address:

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

Middleware may also intercept errors returned by the job. For example, this middleware releases the job back onto the queue when `Handle` fails rather than failing the attempt:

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
### Assigning middleware to jobs

To attach middleware to a job, add a `Middleware` method that returns them. The worker calls the method on the job it read from the queue, so the method may pass the job's fields to the middleware:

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

Job middleware runs in the order listed, so here `SkipUnverifiedUsers` runs first, wrapping `MailRateLimit`, which wraps `Handle`.

Because `Middleware` returns a slice, you may build the list as you would any other slice. To apply a middleware only when a condition is met, append it in an `if`:

```go
func (j SendNewsletter) Middleware() []queue.Middleware {
	middleware := []queue.Middleware{SkipUnverifiedUsers(j.UserID)}
	if j.RetryErrors {
		middleware = append(middleware, ReleaseOnError)
	}

	return middleware
}
```

To share a set of middleware across multiple jobs, return it from a function of your own and call that function from each job's `Middleware` method:

```go
func Mail() []queue.Middleware {
	return []queue.Middleware{MailRateLimit, ReleaseOnError}
}

func (j SendNewsletter) Middleware() []queue.Middleware {
	return Mail()
}
```

A job's [`Timeout`](#job-options) applies to its middleware and `Handle` together. Middleware runs wherever the job executes, including on the `sync` connection, with `DispatchSync`, and in [test attempts](#testing-a-job).

<a name="job-chains"></a>
## Job chains

Job chaining lets you specify a sequence of jobs that run one after another. For example, before a podcast goes live, your application processes its audio, then optimizes it, then releases the podcast. Each job is dispatched only after the previous job succeeds; if any job fails, the remaining jobs in the chain won't run. Pass the jobs to `queue.NewChain` in order and dispatch the chain:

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

When you only know a chain's jobs at runtime, you may append more jobs with the chain's `Then` method, which returns a copy of the chain with the jobs added at its end. For example, this handler adds a transcript step only when the podcast hasn't been transcribed:

```go
chain := queue.NewChain(jobs.ProcessPodcast{PodcastID: podcast.ID})
if !podcast.Transcribed {
	chain = chain.Then(jobs.TranscribePodcast{PodcastID: podcast.ID})
}

_, err := chain.Then(jobs.ReleasePodcast{PodcastID: podcast.ID}).Dispatch(r)
```

Each job keeps its configured [options](#job-options), so it's retried on its own before the chain continues. A job that [releases itself](#releasing-deleting-and-failing) pauses the chain until it succeeds, while a job that deletes itself lets the chain continue. A job deleted because [a model's row is gone](#models-in-jobs) ends the chain without running the jobs after it.

By default, each job in the chain uses its own connection and queue. To send every job in the chain to the same connection or queue, chain `OnConnection`, `OnQueue`, `Delay`, or `DelayUntil` before `Dispatch`. A `Delay` delays the first job in the chain:

```go
_, err := queue.NewChain(
	jobs.ProcessPodcast{PodcastID: podcast.ID},
	jobs.OptimizePodcast{PodcastID: podcast.ID},
).
	OnConnection("redis").
	OnQueue("podcasts").
	Dispatch(r)
```

> [!NOTE]
> Design each job in a chain to be idempotent. If a job succeeds but the worker fails to enqueue the next job in the chain, the worker will retry the completed job.

<a name="adding-jobs-to-the-chain"></a>
### Adding jobs to the chain

A running job may add more jobs to its active chain through its [attempt](#inside-a-job). `PrependToChain` inserts one or more jobs to run immediately next, while `AppendToChain` adds them to the end of the chain:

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

When you pass several jobs to `PrependToChain`, they run in the order listed before any remaining jobs in the chain. Added jobs are only enqueued if the current job succeeds or deletes itself. If the current job wasn't part of a chain, adding jobs starts a new chain.

<a name="chain-failures"></a>
### Chain failures

When a job in a chain fails permanently, the remaining jobs don't run. To react to a chain failure, pass a callback to the chain's `Catch`:

```go
_, err := queue.NewChain(
	jobs.ProcessPodcast{PodcastID: podcast.ID},
	jobs.OptimizePodcast{PodcastID: podcast.ID},
).
	Catch(jobs.PodcastFailed{PodcastID: podcast.ID}).
	Dispatch(r)
```

Like a job, a callback is a struct that Laravel stores alongside the chain until the worker needs it, so list each callback in `jobs.All` with your jobs. Give it a `Catch` method that receives the failing error:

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

The worker calls `Catch` immediately, before running the failed job's [`Failed` method](#handling-failures). Because callbacks run inline rather than as queued jobs, they aren't retried, and the worker logs any error they return. If one of a callback's model rows has been deleted, the worker skips the callback, unless its `JobOptions` method sets `FailWhenMissingModels` to log a `*queue.MissingModelsError` instead. For long-running or retryable cleanup, dispatch a job from the callback instead.

If you later [retry the failed job](#failed-jobs) and it succeeds, the chain resumes with the remaining jobs.

<a name="job-batches"></a>
## Job batches

Laravel's job batching lets you execute a group of jobs in parallel and then run callbacks once the entire batch has completed. For example, if a user uploads a CSV file of 300 contacts, you may split the import into three jobs of 100 rows each, process them concurrently across your workers, and mark the import complete once all three finish.

Pass the jobs to `queue.NewBatch` and dispatch the batch. Here, `ImportCsv` is a job that imports a range of rows:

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

`Dispatch` stores the batch, dispatches every job, and returns the batch's `queue.BatchID`, which you may use to [inspect its progress](#inspecting-batches). Jobs in a batch may finish in any order. To route or delay every job in the batch, chain `OnConnection`, `OnQueue`, `Delay`, or `DelayUntil` before `Dispatch`, as in `queue.NewBatch(...).OnQueue("imports").Dispatch(r)`.

<a name="the-batches-tables"></a>
### The batches tables

Laravel tracks batch progress in two database tables, `job_batches` and `job_batch_jobs`. Your application's `create_jobs_table` migration creates them with `queue.CreateTables(ctx)` alongside the [jobs table](#the-jobs-table), so run your migrations before dispatching your first batch.

Batch records are stored on your default database connection whichever queue driver runs the jobs.

<a name="batch-callbacks"></a>
### Batch callbacks

You may register [callbacks](#chain-failures) for three points in a batch's lifecycle. Like a chain's callbacks, they're structs listed in `jobs.All`, and the worker calls the method with the same name as the point:

| Method | Called when |
| --- | --- |
| `Then(ctx context.Context) error` | Every job in the batch succeeds |
| `Catch(ctx context.Context, err error) error` | The first job in the batch fails permanently |
| `Finally(ctx context.Context) error` | Every job has finished, whether it succeeded, failed, or was skipped |

For example, this callback marks the import complete or records the failure reason:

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

When a callback needs the batch's job counts (for example, to log how many jobs failed), its method may also take a `*queue.Batch` after `ctx`. The batch reflects its state at the moment the callback runs:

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

A chain's callback has no batch, so a `Catch` method that takes a `*queue.Batch` receives nil there. You may call `Then`, `Catch`, and `Finally` more than once to register additional callbacks.

<a name="chains-and-batches"></a>
### Chains and batches

A batch may contain [job chains](#job-chains). Each chain runs its jobs one after another while running in parallel with the other items in the batch:

```go
_, err := queue.NewBatch(
	queue.NewChain(jobs.ReleasePodcast{PodcastID: 1}, jobs.SendReleaseNotification{PodcastID: 1}),
	queue.NewChain(jobs.ReleasePodcast{PodcastID: 2}, jobs.SendReleaseNotification{PodcastID: 2}),
).Then(jobs.ReleaseFinished{}).Dispatch(r)
```

A batch may also be a step inside a chain. The chain advances once every job in the batch finishes:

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

If the batch is cancelled (for example, when one of its jobs fails), the outer chain stops as well.

<a name="adding-jobs-and-cancelling-batches"></a>
### Adding jobs and cancelling batches

A job inside a batch may add more jobs to its batch through its [attempt](#inside-a-job). For a large import, your handler may dispatch a batch with a single starter job that splits the file in the background, rather than building thousands of jobs during the HTTP request:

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

The batch remains open until all added jobs finish as well. To cancel the batch from within a job, call `attempt.CancelBatch()`; workers skip any remaining pending jobs, and the batch's `Then` callbacks won't run. Outside a job, cancel a batch with `queue.CancelBatch(ctx, batchID)`.

<a name="inspecting-batches"></a>
### Inspecting batches

Use `queue.FindBatch` to look up a batch by ID and report its progress on an import status page. It reports false if no matching batch exists:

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

A `*queue.Batch` encodes as JSON with `processed_jobs` and `progress` alongside its fields, so you may return it directly to a page that polls for a progress bar. It holds `TotalJobs`, `PendingJobs`, and `FailedJobs`, and provides `Progress()` as a percentage from 0 to 100, along with `Finished()` and `Cancelled()`.

<a name="batch-failures"></a>
### Batch failures

By default, when any job in a batch fails permanently, Laravel cancels the batch, calls its `Catch` callbacks, and skips the remaining jobs. To keep processing the remaining jobs even if some fail (like an import that should keep every row that imports cleanly), call `AllowFailures`:

```go
_, err := queue.NewBatch(importJobs).
	AllowFailures().
	Catch(jobs.ImportFinished{ImportID: importID}).
	Dispatch(r)
```

With `AllowFailures`, `Catch` callbacks run on the first failure, while `Then` callbacks run only after every failed job has been retried and succeeded. You may retry all failed jobs in a batch with `queue:retry-batch`. Batches without `AllowFailures` are cancelled on their first failure and can't be retried this way:

```shell
laravel queue:retry-batch 01a1cd68-56b9-78a0-97cb-35ffb6a41b05
```

A retried job may add new jobs to a finished batch or resume its chain. In that case, the batch stays open until those jobs finish and then runs its `Finally` callbacks again, so write `Finally` callbacks to be idempotent.

<a name="pruning-batches"></a>
### Pruning batches

Completed batch records stay in the database until you prune them. `queue:prune-batches` removes batches that finished more than 24 hours ago. Pass `--hours` to keep them longer, and [schedule](scheduling.md) the command daily in `commands/schedule.go`:

```go
func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Command("queue:prune-batches --hours=48").Daily()
}
```

Pass `--unfinished=N` to also prune unfinished batches older than `N` hours, or `--cancelled=N` for cancelled batches. Only prune unfinished batches you no longer plan to retry, since their callbacks will never run once deleted.

<a name="running-the-worker"></a>
## Running the worker

Start a queue worker with the `queue:work` command to begin processing queued jobs:

```shell
laravel queue:work
```

The worker runs continuously until you stop it, printing each job's name without the leading `app/`, its outcome, and its duration:

```text
◆ jobs.ProcessPodcast  412.4ms
▲ jobs.SendInvoice retrying  18.2ms
  the payment service timed out
```

Because workers are long-lived processes, they keep running the code they started with until restarted. During local development, you may use `npm run dev` instead of managing a separate worker terminal. It starts your web server, queue worker, scheduler, and Vite dev server together, and restarts the server and worker whenever your Go code or `.env` file changes:

```shell
npm run dev
```

<a name="worker-options"></a>
### Worker options

By default, the worker processes the default queue on your default connection. You may pass a specific connection name or list multiple queues in priority order. When listing multiple queues, the worker drains higher-priority queues before pulling from lower-priority ones:

```shell
laravel queue:work redis
laravel queue:work --queue=high,default
```

| Option | Description | Default |
| --- | --- | --- |
| `CONNECTION` | The queue connection to process | The default connection |
| `--queue=high,default` | Queues to process, in priority order | The connection's default queue |
| `--concurrency=4` | Number of jobs to process concurrently | `1` |
| `--sleep=3` | Seconds to wait before polling again when no jobs are available | `3` |
| `--max-jobs=1000` | Exit after processing this many jobs | No limit |
| `--max-time=3600` | Exit after running for this many seconds | No limit |
| `--stop-when-empty` | Exit once all monitored queues are empty | Off |

Before exiting, the worker finishes any jobs currently in flight.

<a name="worker-concurrency"></a>
### Worker concurrency

To process multiple jobs concurrently within a single worker process, pass `--concurrency`:

```shell
laravel queue:work --concurrency=8
```

Each job runs in a goroutine of its own, so concurrency works best for jobs that spend their time waiting on the network or the database. You may also run multiple worker processes across one or more servers; each job is claimed by only one worker.

<a name="running-workers-in-production"></a>
### Running workers in production

In production, run your queue workers under a process supervisor such as systemd or Supervisor, so they restart automatically if they exit:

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

When the worker receives `SIGTERM`, it stops claiming new jobs and waits for in-flight jobs to finish. Set your supervisor's stop timeout to more than twice your longest job's `Timeout`, so a job timing out on its final attempt still has time to run its `Failed` method.

If a worker is killed abruptly or its server crashes, another worker reclaims its in-flight jobs roughly a minute later. The interrupted run counts as one attempt.

<a name="laravel-cloud-workers"></a>
### Running workers on Laravel Cloud

When deploying to [Laravel Cloud](https://laravel.com/cloud) with [managed queues](#laravel-cloud), you don't need to configure systemd or Supervisor, or size worker clusters by hand. Laravel Cloud continuously monitors your queues and scales worker concurrency automatically based on queue depth, job latency, and throughput.

During traffic spikes, Laravel Cloud starts additional workers to drain backlogs before wait times build up. When your queues are idle, workers may scale down to zero, so you aren't paying for idle compute between bursts. Workers also roll over automatically on every deployment, and the Laravel Cloud dashboard shows queue depth, throughput, and failed jobs in real time.

<a name="restarting-workers"></a>
### Restarting workers

Because workers keep running the code they started with, restart them on every deploy. Running `queue:restart` signals all running workers to finish their current jobs and exit gracefully, so your process supervisor can start them with the new release:

```shell
laravel queue:restart
```

Workers read restart signals from your [queue cache store](#configuration), so use a shared store like `database` or `redis`.

<a name="pausing-queues"></a>
### Pausing queues

To stop workers from claiming jobs from a specific queue without shutting the workers down (for example, during maintenance), pause the queue. Specify `connection:queue`, or pass only the queue name to target the default connection:

```shell
laravel queue:pause database:emails
laravel queue:pause emails
```

Workers finish any jobs already running and leave new jobs on the paused queue untouched until you resume it with `queue:continue`:

```shell
laravel queue:continue database:emails
```

Pass `--all` to `queue:pause` or `queue:continue` to pause or resume every queue across all connections. Workers read pause and restart signals from the same [queue cache store](#configuration).

<a name="counting-jobs"></a>
### Counting jobs

To monitor queue depth, call `Sizes` on the application's queue (for example, from a scheduled health check that alerts you when a queue backs up):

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

`Pending` reports jobs ready to run, `Delayed` reports jobs waiting out a delay, and `Reserved` reports jobs currently being processed. `ok` is false for drivers that can't count their jobs.

<a name="failed-jobs"></a>
## Failed jobs

Things don't always go as planned. When a job fails permanently, Laravel records it in the `failed_jobs` table. Run `queue:failed` to inspect failed jobs, ordered with the most recent first:

```shell
laravel queue:failed
```

To retry a failed job, pass its ID to `queue:retry`, or pass `all` to retry every failed job. Retried jobs are pushed back onto their original connection and queue with a fresh attempt count:

```shell
laravel queue:retry 01a1cd68-56b9-7d71-b378-e1ee2d238aa1
laravel queue:retry all
```

When you retry a [unique job](#unique-jobs), Laravel takes a fresh lock. If another dispatch holds the lock, `queue:retry` leaves the failed job in place so you can retry it later.

To delete a single failed job, pass its ID to `queue:forget`. To clear the entire table, run `queue:flush`, or pass `--hours=48` to delete only jobs that failed more than 48 hours ago. You may [schedule](scheduling.md) `queue:flush` to keep the table manageable:

```shell
laravel queue:forget 01a1cd68-56b9-7d71-b378-e1ee2d238aa1
laravel queue:flush --hours=48
```

To delete all pending jobs from a queue (like emails queued by mistake), run `queue:clear`:

```shell
laravel queue:clear database --queue=emails
```

Because clearing can't be undone, `queue:clear` asks for confirmation in production. Pass `--force` to skip the prompt.

> [!NOTE]
> When using [Laravel Cloud managed queues](#laravel-cloud), permanently failed jobs are tracked in the Laravel Cloud dashboard rather than your database's `failed_jobs` table. You can inspect error details and payloads, retry individual or bulk failed jobs, and delete failed records directly from the dashboard without running commands against your server.

<a name="events"></a>
## Events

Workers dispatch [events](events.md) as they process jobs, so you may record how long jobs take or report failed jobs to a service of your own. Both `queue.JobProcessed` and `queue.JobFailed` have a `Job` field of type `queue.JobInfo` describing the job: its `ID`, `Name`, `Connection`, `Queue`, and `Attempt` number, starting at 1.

`JobProcessed` fires after every attempt with `Duration` and `Outcome`, which is one of `queue.Succeeded`, `queue.Released`, `queue.Deleted`, `queue.Debounced`, `queue.MissingModels`, `queue.Retrying`, or `queue.Failed`. For `queue.Retrying` and `queue.Failed` outcomes, and for `queue.Released` when a rate limit releases the job, `Err` is non-nil with that error. Otherwise, `Err` is `nil`. A job the worker deleted because [a model's row was deleted](#models-in-jobs) reports `queue.MissingModels`, so you may count or alert on those jobs without failing them. For example, this listener logs a warning whenever a job takes longer than 30 seconds:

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

Register the listener in `listeners.All` with `laravel.Listen(WarnAboutSlowJobs)`. Nothing waits for these listeners, so the worker logs any error they return.

`JobFailed` fires once a job fails permanently, after its `Failed` method has run. Because the worker already logs failed jobs, listen for `JobFailed` when you want custom alerting or metrics. Along with `Job`, it provides `Err`, which you may inspect with `errors.AsType` or `errors.Is`:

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

Common error types you may match on `Err` include:

| Error type | Cause |
| --- | --- |
| `*queue.TimeoutError` | The attempt exceeded the job's configured `Timeout` |
| `*queue.MissingModelsError` | A [model field](#models-in-jobs)'s database row was deleted before a job with `FailWhenMissingModels` ran |
| `*queue.PanicError` | The job panicked |
| `*rate.TooManyAttemptsError` | A rate-limited job couldn't run before its `RetryFor` window expired |
| Application errors | Any error returned from `Handle` or passed to `queue.Fail(err)` |

The `sync` connection and `DispatchSync` don't dispatch these events.

<a name="writing-a-driver"></a>
## Writing a driver

Packages may support additional queue backends, such as Cloudflare Queues, by adding a custom driver. Implement `queue.Driver` to push, reserve, and clear jobs, and `queue.Reserved` to manage each reserved job's lease and completion. Laravel's worker handles retries, timeouts, and failed job recording, renewing active reservations every `queue.Heartbeat` against a `queue.Lease` duration, so a driver only manages job storage and reservation.

Here is an example driver for Cloudflare Queues' HTTP pull API, using Laravel's [HTTP client](http-client.md):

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

Return false from `Renew`, `Delete`, or `Release` if the reservation lapsed and another worker claimed the job, which tells the current worker to stop touching it. You may also implement `queue.BulkPusher` for batched pushes, `queue.Sizer` to report `queue.Sizes`, and `queue.Failer` on reserved jobs if your backend records failed jobs itself.

Add a connection that uses your driver in your options' `Register` function in `bootstrap/app.go` (or a package's `Register` method), reading any settings your driver expects from `app.Env()`:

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

Set `QUEUE_CONNECTION=cloudflare` to make it the default connection. A package lists its own job types with `Registrar.Jobs`, alongside the application's `Options.Jobs`.

To check that your driver keeps the contract the worker relies on, run `queuetest.TestDriver` against a real backend in your driver's tests:

```go
func TestTheDriverKeepsTheContract(t *testing.T) {
	driver := cloudflare.New(
		os.Getenv("CLOUDFLARE_ACCOUNT_ID"),
		os.Getenv("CLOUDFLARE_API_TOKEN"),
	)

	queuetest.TestDriver(t, driver)
}
```

> [!NOTE]
> Laravel shares each connection's driver value across every dispatch and every worker goroutine for the lifetime of the application, so its methods must be safe for concurrent use. Drivers built on TCP protocols should hold a connection pool or a reconnecting client, and drivers built on the HTTP client should hold one client from `httpclient.New`, as the example does, which reuses its connections across requests.

<a name="testing"></a>
## Testing

When testing code that dispatches jobs, you typically want to verify that the right job was queued without executing it, and then test the job's logic independently.

In tests, Laravel routes all jobs to the `sync` connection by default, even when a job, chain, batch, or queued notification names another connection. Unless you fake the queue, dispatched jobs execute immediately. To [test against a real queue](#testing-the-worker), give the test a queue connection with `laraveltest.Queue`.

<a name="faking-the-queue"></a>
### Faking the queue

Call `queuetest.New` with your test's client to intercept dispatched jobs without pushing or executing them, then assert against the returned fake:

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

The match function receives a `queuetest.Job`, which holds the job in `Job` along with its `ID`, `Connection`, `Queue`, and `Delay`. `Connection` reflects the connection requested at dispatch, and `Delay` is a `time.Duration`, so you may compare it directly (`job.Delay == 10*time.Minute`). You may also assert with `AssertNotPushed[T]()`, which takes the same optional match function, and `AssertNothingPushed()`, and `Pushed[T]()` returns the recorded jobs of a type.

The fake respects database transactions and records jobs only after commit. It also tracks [unique jobs](#unique-jobs) without taking locks in your application's cache, and stores and reads back each job as the queue would, so a job the queue can't store fails your test immediately.

To fake only specific job types, or fake everything except certain jobs, pass `queuetest.Only` or `queuetest.Except` with a value of each type. Unfaked jobs dispatch normally:

```go
queued := queuetest.New(client, queuetest.Only(jobs.ProcessPodcast{}))
queued := queuetest.New(client, queuetest.Except(jobs.SendInvoice{}))
```

<a name="testing-a-job"></a>
### Testing a job

To test a job's `Handle` method directly, execute a single attempt with `client.Attempt` and assert on the outcome. For example, this test verifies that the [`ProcessPodcast` job](#releasing-deleting-and-failing) releases itself when the upload hasn't finished:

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

The job runs through its [middleware](#job-middleware) as it would on a worker, and reaches the test application's [services](#services-in-jobs). To test a job that charges an invoice without charging anyone, replace the billing client with one that talks to a fake provider, as [Replacing dependencies](testing.md#replacing-dependencies) shows:

```go
client := tests.New(t)
services.From(client.Context()).Billing = fakeBilling

client.Attempt(jobs.ChargeInvoice{InvoiceID: 42}).AssertSucceeded()
```

Pass `queuetest.Number(3)` to simulate a specific retry count for `Number()`. Available outcome assertions include `AssertSucceeded`, `AssertReleased`, `AssertReleasedAfter`, `AssertDeleted`, `AssertFailed`, and `AssertFailedWith(target)`, which checks the error with `errors.Is`. Test attempts run once without retrying or calling `Failed`.

<a name="testing-chains"></a>
### Testing chains

The [queue fake](#faking-the-queue) records each chain alongside its first job. Use `AssertChained` with the first job's type and a value of each chained job's type to verify the chain's order:

```go
queued := queuetest.New(client)

client.Post("/orders/42/ship", nil).AssertRedirect("/orders/42")

queued.AssertChained[jobs.ShipOrder](jobs.RecordShipment{}, jobs.UpdateInventory{})
```

To inspect the payloads of later jobs in the chain, read the recorded job's `Chain` inside `AssertPushed`:

```go
queued.AssertPushed(func(job queuetest.Job[jobs.ShipOrder]) bool {
	if len(job.Chain) == 0 {
		return false
	}

	next, ok := job.Chain[0].(jobs.RecordShipment)

	return ok && next.OrderID == 42
})
```

`AssertPushedWithoutChain[T]()` checks that a job was dispatched on its own, without a chain after it.

To test a job that [dynamically modifies its chain](#adding-jobs-to-the-chain), run it with [`client.Attempt`](#testing-a-job) and call `AssertChained` with a value of each added job's type, in the order they would run. The result's `Chained` field holds the added jobs themselves, so you may check their fields:

```go
client.Attempt(jobs.ProcessPodcast{PodcastID: podcast.ID}).
	AssertSucceeded().
	AssertChained(jobs.TranscribePodcast{}, jobs.NotifyHosts{}, jobs.UpdatePodcastFeed{})
```

<a name="testing-batches"></a>
### Testing batches

The [queue fake](#faking-the-queue) intercepts dispatched batches without writing to the batch tables or executing their jobs. Assert on dispatched batches with `AssertBatched`:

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

Inside the match function, you may also inspect the batch's `Then`, `Catch`, and `Finally` callbacks and `AllowFailures`. Call `queued.AssertBatchCount(n)` to check how many batches were dispatched, or `queued.AssertNothingBatched()` to verify no batches were.

When you want to assert on the jobs inside a batch without indexing into `batch.Jobs` or unwrapping chains by hand, use `AssertBatchedJob` or `AssertBatchedJobTimes`. These assertions search every dispatched batch and flatten any chains inside a batch:

```go
queued.AssertBatchedJob[jobs.ImportCsv]()
queued.AssertBatchedJobTimes[jobs.ImportCsv](3)

queued.AssertBatchedJob(func(job jobs.ImportCsv) bool {
	return job.From == 1 && job.To == 100
})
```

You may also call `BatchedJobs[T]()` to retrieve every batched job of a type in dispatch order.

Because the fake doesn't run batch callbacks, you may test a callback by calling its method directly with `client.Context()`, building a `*queue.Batch` when the method takes one:

```go
batch := &queue.Batch{TotalJobs: 3}

if err := (jobs.ImportFinished{ImportID: 7}).Finally(client.Context(), batch); err != nil {
	t.Fatal(err)
}
```

To test a job that adds jobs to its batch or cancels it, pass `queuetest.InBatch()` to `client.Attempt`, then read the result's `AddedToBatch` or call `AssertBatchCancelled()`. For example, this test checks that [`SplitImport`](#adding-jobs-and-cancelling-batches) adds three jobs for an import of 300 rows, and that `ImportCsv` cancels its batch when its import has been deleted:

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
### Testing the worker

To test jobs end to end, run your migrations in the test database and send jobs to the `database` connection with `laraveltest.Queue`. Jobs then wait in the `jobs` table instead of running when they're dispatched, until the test runs the worker:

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
