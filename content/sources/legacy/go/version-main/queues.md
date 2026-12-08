# Queues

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
## Introduction

While building your web application, you may have work that takes too long to do while a user waits, such as transcoding an uploaded podcast or sending a batch of emails. Queues let you hand that work to a worker as a job, so your application responds right away and the worker does the work a moment later, in another process.

A job is a struct with a `Handle` method that does the work, and its fields hold the data that the work needs. Your handler dispatches the job with `queue.Dispatch`, and a worker that you start with `go run . queue:work` runs it. Laravel can keep queued jobs in your database, Redis, Amazon SQS, or Laravel Cloud's managed queues, and your jobs need no changes when you move from one to another.

For quick work that you can afford to lose in a crash, [`r.Background`](context.md#background-work) runs the work in the same process without a queue. Some features also queue their work for you. [Mail](mail.md#queueing-mail) and [notifications](notifications.md#queueing-notifications) send from a worker when you call `Queue` in place of `Send`, and a [queued listener](events.md#queued-listeners) runs an event's listener on the queue.

<a name="connections-and-queues"></a>
### Connections and queues

Before you dispatch a job, you need to know the difference between connections and queues. A connection is a backend that keeps jobs, such as your database or a Redis server. A queue is a named list of jobs on a connection, and a connection may have any number of them.

Every connection has a default queue, named `default`, and a job joins it unless you send the job to another queue. Separate queues let you prioritize work. For example, you may send urgent jobs to a `high` queue and have the worker run them first:

```shell
go run . queue:work --queue=high,default
```

<a name="configuration"></a>
## Configuration

`QUEUE_CONNECTION` in your `.env` file chooses the default connection. When `DATABASE_URL` is set, it defaults to `database`, so jobs go into a `jobs` table on your database. Without a database, it defaults to `sync`. You may choose another default connection, or move a connection's jobs to another table, database, or Redis server, with these variables:

| Variable | Sets | Default |
| --- | --- | --- |
| `QUEUE_CONNECTION` | The default connection | `database`, or `sync` without a database |
| `DB_QUEUE_CONNECTION`, `DB_QUEUE_TABLE`, `DB_QUEUE` | The `database` connection's [database connection](database.md#using-more-than-one-database), table, and default queue | The default database, `jobs`, and `default` |
| `DB_QUEUE_FAILED_CONNECTION`, `DB_QUEUE_FAILED_TABLE` | Where [failed jobs](#failed-jobs) are kept | The default database and `failed_jobs` |
| `REDIS_QUEUE_CONNECTION`, `REDIS_QUEUE` | The `redis` connection's [Redis connection](#redis) and default queue | `default` and `default` |
| `SQS_QUEUE` and the [SQS variables](#amazon-sqs) | The `sqs` connection's default queue and its SQS queues | `default` |

Laravel keeps the connections in `cfg.Queue.Connections`. You may add your own, and several connections may use the same driver with different settings. Change them in your options' [`configure` function](configuration.md#changing-laravels-configuration), which Laravel runs for your application and its tests. For example, this `reports` connection keeps its jobs in a `report_jobs` table on the `reporting` [database connection](database.md#using-more-than-one-database):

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

The other Go examples in this section also go in `configure`, where they change `cfg` and read `env`.

<a name="drivers"></a>
### Drivers

Laravel includes a driver for each place it can keep jobs, and each connection uses one of them:

| Driver | Keeps jobs |
| --- | --- |
| `database` | In a [table](#the-jobs-table) on one of your database connections |
| `redis` | In [Redis](#redis) |
| `sqs` | In [Amazon SQS](#amazon-sqs) queues |
| `cloud` | In [Laravel Cloud](#laravel-cloud)'s managed queues, which Laravel Cloud configures |
| `sync` | Nowhere. Each job runs as soon as you dispatch it, in the same process, and the dispatch returns its error |
| `discard` | Nowhere. The driver discards each job |

The `sync` connection is handy in local development when you don't want to run a worker, and tests use it by default. To turn queued work off, set `QUEUE_CONNECTION=discard`.

<a name="the-jobs-table"></a>
### The jobs table

The `database` driver keeps jobs in a `jobs` table, and moves the jobs that [fail for good](#failed-jobs) to a `failed_jobs` table, so you can retry them later. Your application's `create_jobs_table` migration creates both tables. The migration also creates the `job_batches` and `job_batch_jobs` tables, where [batches](#job-batches) keep their progress. Run your migrations before you dispatch jobs:

```shell
go run . migrate
```

If you change `DB_QUEUE_TABLE` or `DB_QUEUE_FAILED_TABLE`, change the table names in that migration too. If you'd rather not keep failed jobs at all, set `cfg.Queue.Failed.Discard = true`.

<a name="redis"></a>
### Redis

When your workers take thousands of jobs a minute, or you'd rather not have them poll your database, you may keep jobs in Redis. Set `QUEUE_CONNECTION=redis`.

The `redis` connection uses the `default` [Redis connection](redis.md#connections), which `REDIS_URL` and `REDIS_DB` set. It defaults to `redis://127.0.0.1:6379` and database 0.

You may want your jobs on a Redis server of their own, apart from your cache. To keep jobs on another Redis server, add a Redis connection in `cfg.Redis.Connections` and set `REDIS_QUEUE_CONNECTION` to its name:

```go
cfg.Redis.Connections["queues"] = config.RedisConnection{URL: env.String("REDIS_QUEUES_URL", "redis://queues.internal:6379")}
```

Laravel doesn't prefix the queue's keys, so applications that share a Redis server need different databases. Failed jobs and [batches](#job-batches) still go to your database, so keep the [jobs table migration](#the-jobs-table) if you use them.

<a name="blocking"></a>
#### Blocking

By default, a worker that finds no job waits for `--sleep` seconds before it checks again, so a job pushed in the meantime waits too. With `BlockFor`, the worker instead waits on Redis for up to that long, and takes a job the moment it's pushed. Set `BlockFor` on the `redis` connection in `configure`:

```go
redisQueue := cfg.Queue.Connections["redis"]
redisQueue.BlockFor = 5 * time.Second
cfg.Queue.Connections["redis"] = redisQueue
```

<a name="amazon-sqs"></a>
### Amazon SQS

If your application runs on AWS, you may keep jobs in [Amazon SQS](https://aws.amazon.com/sqs/) queues, so you have no queue server to run. Set `QUEUE_CONNECTION=sqs`. The `sqs` connection reads these variables:

| Variable | Sets | Default |
| --- | --- | --- |
| `AWS_DEFAULT_REGION` | The AWS region | The [region AWS finds](filesystem.md#aws-credentials), such as `AWS_REGION` |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | An access key | The [default credential chain](filesystem.md#aws-credentials), such as the server's IAM role |
| `SQS_PREFIX` | The start of every queue's URL, such as `https://sqs.us-east-1.amazonaws.com/123456789012` | Look each queue's URL up by its name |
| `SQS_SUFFIX` | Appended to every queue's name, such as `-production` | None |
| `SQS_QUEUE` | The connection's default queue | `default` |
| `AWS_ENDPOINT_URL_SQS` | Another SQS endpoint, such as a local emulator's | AWS's endpoint for the region |
| `SQS_OVERFLOW_ENABLED`, `SQS_OVERFLOW_STORE` | Whether [payloads too large for SQS](#large-payloads) go into your cache, and the cache store they go into | Off, in your default cache store |

Each queue name is an SQS queue. With the prefix and suffix above, the queue `emails` is `https://sqs.us-east-1.amazonaws.com/123456789012/emails-production`. Laravel doesn't create SQS queues, so create them in AWS first. To have an idle worker wait for jobs on a long poll, set each queue's receive message wait time in AWS, up to 20 seconds.

Failed jobs from SQS go to the [`failed_jobs` table](#the-jobs-table), so keep that migration unless you discard failed jobs.

<a name="fifo-queues"></a>
#### FIFO queues

A queue whose name ends in `.fifo` is an SQS FIFO queue, which runs each message group's jobs one at a time, in the order you dispatched them. Laravel puts `SQS_SUFFIX` before `.fifo`, so `orders.fifo` becomes `orders-production.fifo`. Choose a job's group with `OnGroup`. Without `OnGroup`, every job on the queue shares one group. For example, this handler gives each customer a group of their own, so one customer's orders ship in the order they were placed while other customers' orders ship alongside them:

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

A FIFO queue drops a job whose deduplication ID matches the ID of another job from the last five minutes. Laravel gives each job a unique ID by default, so two dispatches of the same job both run. To keep a job from running twice, such as when a customer clicks the ship button twice, give it an ID of your own with `DeduplicationID`:

```go
_, err := queue.OnQueue("orders.fifo").
	DeduplicationID(fmt.Sprintf("ship-order-%d", order.ID)).
	Dispatch(r, jobs.ShipOrder{OrderID: order.ID})
```

A FIFO queue can't delay a job, so dispatch delayed jobs to a standard queue. Other drivers ignore `OnGroup` and `DeduplicationID`.

<a name="large-payloads"></a>
#### Large payloads

An SQS message holds at most 1 MiB, and dispatching a larger job fails. To dispatch larger jobs, set `SQS_OVERFLOW_ENABLED=true`. Laravel then keeps each payload that's too large for SQS in your application's [cache](cache.md), and the worker reads the payload from there. Use a cache store that every process shares, such as `database`. If your default cache store is one that only one process sees, such as `memory`, set `SQS_OVERFLOW_STORE` to the name of a shared store, such as `SQS_OVERFLOW_STORE=redis`.

<a name="laravel-cloud"></a>
### Laravel Cloud

On [Laravel Cloud](https://cloud.laravel.com), managed queues give you queues that scale with your jobs, without SQS queues or credentials of your own to set up. An application with managed queues gets a `cloud` connection with no configuration. Set `QUEUE_CONNECTION=cloud` to use it for every job.

Managed queues are SQS queues, so they work as the [`sqs` driver](#amazon-sqs) describes, including [FIFO queues](#fifo-queues) and [large payloads](#large-payloads). You may turn on large payloads in Laravel Cloud's queue settings, or with `CLOUD_QUEUE_OVERFLOW_ENABLED=true`, and choose their cache store with `CLOUD_QUEUE_OVERFLOW_STORE`. The Laravel Cloud dashboard shows each job's progress. It also keeps the jobs that fail for good, in place of your `failed_jobs` table, so you retry and delete those jobs from the dashboard.

<a name="creating-jobs"></a>
## Creating jobs

A job is a struct with a `Handle(ctx context.Context) error` method. New applications keep their jobs in the `jobs` package, and list a value of each job type in `jobs.All`, so a worker can find a job's type when it runs. The `make:job` command writes a new job and adds it to that list:

```shell
go run . make:job ProcessPodcast
```

For example, consider a podcast publishing application that processes each uploaded podcast before it's published. This job receives a podcast's ID, and reads the `models.Podcast` when it runs:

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
go run . make:job store.FulfillOrder
```

The command writes `store/fulfill_order.go` and lists `store.FulfillOrder{}` in `jobs.All`. To learn more about where this code goes, check out the structure guide's section on [business logic](structure.md#business-logic).

The queue stores the job's exported fields as JSON until a worker runs it, so a job carries plain data and [models](#models-in-jobs), not database connections or open files. `ProcessPodcast` carries the podcast's ID and reads the podcast when it runs, so it sees the row as it is then, not as it was when you dispatched the job. A `json` tag renames a field, and `json:"-"` leaves one out.

`Handle`'s `ctx` carries the application, so the job reaches the database, the cache, the queue, and your configuration through `ctx`, as a command does.

<a name="models-in-jobs"></a>
### Models in jobs

A job's fields may hold [models](models.md). Tag a model field `queue:"model"`, and the queue stores only the model's ID. Before `Handle` runs, the worker reads the row again, so the job sees the row as it is then, not as it was when you dispatched the job:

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

Dispatch the job with a model you've saved, as in `jobs.SendWelcomeEmail{User: user}`, because a model without an ID fails the dispatch. A `*models.User` field also stores only the user's ID, and may be nil. A `[]models.User` field stores each user's ID. The worker reads the models without their relationships, so load the relationships that `Handle` needs, as in `model.Load(ctx, &j.User, "posts")`.

If a model lives in [another database](database.md#using-more-than-one-database), such as a reporting database, name its connection in the tag:

```go
type SummarizeRegion struct {
	Region models.Region `queue:"model,connection=reporting"`
}
```

If a model's row is gone by the time the job runs, the job fails for good with a `*queue.MissingModelsError`, because a retry can't bring the row back. The job's `Failed` method doesn't run. A slice field is more forgiving: the worker leaves out the models whose rows are gone, and the job runs with the rest. When a missing row means the work no longer matters, such as a welcome email for a user who has already deleted their account, set the `DeleteWhenMissingModels` option to delete the job instead:

```go
func (SendWelcomeEmail) JobOptions() queue.Options {
	return queue.Options{DeleteWhenMissingModels: true}
}
```

The job of a [queued listener](events.md#queued-listeners) may hold models in `queue:"model"` fields too. For example, a queued listener of `model.Created[models.User]` may put `e.Model` in a `queue:"model"` field of its job.

<a name="services-in-jobs"></a>
### Services in jobs

A job's fields hold data and models, so a job that needs a service of your own, such as a payment provider's client, can't carry it. It reaches your application's [services](structure.md#the-services-directory) from its `ctx` instead, with `services.From`:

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

The queue stores each job under a name, and finds the job's type by that name when it runs. The name defaults to the type's package path and name, such as `app/jobs.ProcessPodcast`, so if you move or rename the type, the jobs already on the queue have no type to run. To keep a job's name stable, give it a `JobName` method:

```go
func (ProcessPodcast) JobName() string { return "podcasts.process" }
```

Jobs already on the queue keep the fields you dispatched them with. A field you add reads as its zero value from those jobs, so make the zero value mean what the old jobs meant. A model field you add needs a pointer or a slice, which reads as nil or empty from those jobs.

<a name="debounced-jobs"></a>
### Debounced jobs

Sometimes only the latest of many quick dispatches needs to run. For example, a post that's edited three times in a few seconds needs its search index updated once, not three times. Give the job a `DebounceFor` option, and a `DebounceID` method that says which dispatches replace each other:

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

Each dispatch waits 30 seconds before it may run. When a dispatch's turn comes, the worker removes it without running it if a later dispatch for the same post is waiting. Without `DebounceID`, every dispatch of the job replaces the ones before it.

A post that's edited all day would never have its index updated, because each edit replaces the waiting dispatch. To cap the wait, add a `MaxWait` option:

```go
return queue.Options{DebounceFor: 30 * time.Second, MaxWait: 2 * time.Minute}
```

Once the oldest waiting dispatch is 2 minutes old, the next dispatch runs without waiting.

The queue records each debounce ID's latest dispatch in your [cache](cache.md), so use a store that every process shares, such as `database`. The `sync` connection runs every dispatch straight away, so it doesn't debounce.

<a name="dispatching-jobs"></a>
## Dispatching jobs

Once you've written a job, dispatch it from the code that has the work to hand off. `queue.Dispatch` pushes the job to the default connection. For example, this handler creates a podcast, then queues the podcast for processing:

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

`Dispatch` returns the job's `queue.JobID`, which is the ID that the [failed jobs](#failed-jobs) commands show. You may also dispatch jobs from commands, listeners, and other jobs. A handler passes `r`, and a command, listener, or job passes the `ctx` it received.

<a name="connections-queues-and-delays"></a>
### Connections, queues, and delays

Sometimes a job belongs on another connection or queue, or shouldn't run until later. To choose where and when a job runs, start the dispatch with `queue.OnConnection`, `queue.OnQueue`, or `queue.Delay`, and chain the others before `Dispatch`:

```go
_, err := queue.OnConnection("reports").
	OnQueue("podcasts").
	Delay(10*time.Minute).
	Dispatch(r, jobs.ProcessPodcast{PodcastID: podcast.ID})
```

The `sync` connection runs jobs straight away, whatever their delay. To send every dispatch of a job to one queue, give the job a [`Queue` option](#job-options) instead. When a dispatch calls `OnQueue`, Laravel uses the queue that `OnQueue` names.

<a name="running-a-job-straight-away"></a>
### Running a job straight away

Sometimes you'd rather run a job now, in the current process, such as in a command that you run by hand and want to watch finish. Call `DispatchSync`:

```go
err := queue.DispatchSync(r, jobs.ProcessPodcast{PodcastID: podcast.ID})
```

The job runs as a worker would run it, through its middleware, and `DispatchSync` returns its error.

<a name="dispatching-jobs-in-bulk"></a>
### Dispatching jobs in bulk

When you have many jobs to dispatch at once, such as one for each of a podcast's subscribers, a `Dispatch` for each job makes a write for each job. Pass the jobs to `Bulk` instead, which pushes them in as few writes as it can:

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

`Bulk` returns the jobs' IDs in order. To track the jobs together, or to run code once they've all finished, use a [batch](#job-batches).

<a name="jobs-and-database-transactions"></a>
### Jobs and database transactions

When you dispatch a job inside a database [transaction](database.md#transactions), a worker may pick the job up before the transaction commits, or after it rolls back. The job then finds no podcast, or processes one that never existed. To prevent this, dispatch the job with the transaction's `ctx`. The queue then pushes the job once the outermost transaction commits, and drops it on a rollback:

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

`Bulk`, [chains](#job-chains), and [batches](#job-batches) wait for the commit too. `DispatchSync` doesn't wait, and runs the job straight away, inside the transaction. If the push fails after the commit, your data stays committed, and `Transaction` reports the error rather than returning it, as with other [work after the commit](database.md#after-commit-work).

<a name="job-options"></a>
## Retries and timeouts

By default, a job runs only once, and a job that returns an error or panics fails for good. A job that calls another service may succeed on a second try, so you may give it a `JobOptions` method that sets how many times it may run, how long it waits between runs, and how long one run may take:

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

With these options, a job that keeps failing waits 10 seconds before its second run and a minute before its third, then fails for good. Each retry takes the next wait in `Backoff`, and the last one repeats.

| Option | Meaning | Default |
| --- | --- | --- |
| `Queue` | The queue the job joins, unless its dispatch names another | The connection's queue |
| `Tries` | How many times the job may run, releases included | `1` |
| `Backoff` | How long to wait before each retry | No wait |
| `Timeout` | How long one run may take | 60 seconds |
| `RetryFor` | How long after its dispatch the job may keep running again. Replaces `Tries` | No limit |
| `MaxErrors` | How many runs may fail before the job [fails for good](#limiting-errors) | No limit besides `Tries` |
| `DebounceFor`, `MaxWait` | How long a dispatch waits for a later dispatch to [replace it](#debounced-jobs) | Not debounced |

A timeout ends the run's context and fails the run. Go can't stop a goroutine from outside, so pass `ctx` to the queries and requests your job makes, and those queries and requests stop when the context ends.

When a job fails for good, the worker moves it to the [failed jobs table](#failed-jobs), runs its [`Failed` method](#handling-failures), and logs the error.

<a name="limiting-errors"></a>
### Limiting errors

A job that [releases itself](#releasing-deleting-and-failing) often, such as one waiting on a rate limit, needs many runs, but should still give up if it keeps failing. Give it a `RetryFor`, so it may release itself for as long as that allows, and a `MaxErrors`, so it fails for good after that many errors:

```go
func (SyncContacts) JobOptions() queue.Options {
	return queue.Options{RetryFor: time.Hour, MaxErrors: 3}
}
```

The worker counts each job's errors in your [cache](cache.md), so use a store that all your workers share, such as `database`.

<a name="inside-a-job"></a>
## Inside a job

Sometimes a job needs to know about its own run, such as to log which run this is. `queue.AttemptOf(ctx)` describes the current run. `Number()` counts the runs, starting at 1, and `ID()` returns the ID that the dispatch returned:

```go
func (j ProcessPodcast) Handle(ctx context.Context) error {
	attempt := queue.AttemptOf(ctx)
	slog.InfoContext(ctx, "processing podcast", "id", attempt.ID(), "run", attempt.Number())

	// ...

	return nil
}
```

The attempt's `Name()`, `Connection()`, and `Queue()` methods return the job's name, and the connection and queue that the job came from.

<a name="releasing-deleting-and-failing"></a>
### Releasing, deleting, and failing

A job may also decide what happens to it next by returning one of the queue's errors. For example, this job deletes itself if its podcast was deleted, and puts itself back on the queue while the podcast's audio is still uploading:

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

- `queue.Release(delay)` puts the job back on its queue, to run again once the delay passes. The next run counts toward the job's `Tries`, so a job that releases itself often needs a `RetryFor` instead, as [Limiting errors](#limiting-errors) shows.
- `queue.Delete()` removes the job without running it again.
- `queue.Fail(err)` fails the job for good with `err`, without retrying it.

Any other error fails the run, and the worker retries the job if its options allow. The one exception is a [rate limit](rate-limiting.md#outside-a-request)'s `*rate.TooManyAttempts`: the worker puts the job back on its queue until the limit allows another attempt, as `queue.Release` would. If the wait would run past the job's `RetryFor`, the job fails for good instead.

<a name="handling-failures"></a>
### Handling failures

When a job fails for good, you may want to tell the user or undo work the job had started. Add a `Failed` method next to `Handle`, and the worker calls `Failed` with the error that failed the job. For example, this method records the error on the podcast, so your application can show the podcast's owner what went wrong:

```go
func (j ProcessPodcast) Failed(ctx context.Context, err error) error {
	_, updateErr := db.Table("podcasts").Where("id", "=", j.PodcastID).
		Update(ctx, db.Values{"failure": err.Error()})

	return updateErr
}
```

`Failed` receives a fresh copy of the job, read back from its stored data, so changes that `Handle` made to its own copy are gone. The worker logs the error that `Failed` returns.

<a name="job-middleware"></a>
## Job middleware

Some checks apply to many jobs, such as staying within your mail provider's sending limit, or skipping work for a user who never verified their email address. Rather than repeat the check in each `Handle`, you may write it once as job middleware, which wraps code around a job's `Handle`.

A `queue.Middleware` is a function that takes the run's context and a `next` function, which runs the rest of the job. For example, this middleware [rate limits](rate-limiting.md#outside-a-request) the jobs that send mail to 14 a second across every worker. When a job is over the limit, `rate.Attempt` returns a `*rate.TooManyAttempts`, and the worker puts the job back on its queue until the limit allows it:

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

Each release counts toward the job's `Tries`, so give a rate-limited job a `RetryFor` instead, as [Limiting errors](#limiting-errors) shows.

Sometimes a middleware needs data from the job it wraps, such as the ID of the user that a newsletter goes to. Write a function that takes the data and returns a `queue.Middleware`. For example, `SkipUnverifiedUsers` deletes the job when the user hasn't verified their email address:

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

To give a job middleware, add a `Middleware` method that lists the middleware. The worker calls the method on the job it read from the queue, so the method may pass the job's fields to the middleware:

```go
type SendNewsletter struct {
	UserID int64
}

func (j SendNewsletter) Middleware() []queue.Middleware {
	return []queue.Middleware{SkipUnverifiedUsers(j.UserID), MailRateLimit}
}
```

The middleware run in the order you list them, so `SkipUnverifiedUsers` runs first and wraps `MailRateLimit`, which wraps `Handle`. The job's `Timeout` covers its middleware and `Handle` together, and the middleware run wherever the job runs, including on the `sync` connection, with `DispatchSync`, and in [tests](#testing-a-job).

Each middleware runs with the job's `ctx`, so a middleware reaches the application as `Handle` does. A middleware may also handle the error that `next` returns. For example, this middleware puts a job back on its queue for a minute when its `Handle` fails, in place of failing the run:

```go
func ReleaseOnError(ctx context.Context, next func(ctx context.Context) error) error {
	if err := next(ctx); err != nil {
		slog.WarnContext(ctx, "Releasing the job after an error.", "error", err)

		return queue.Release(time.Minute)
	}

	return nil
}
```

Because `Middleware` returns a slice, you may build the list as you would any other slice. To add a middleware only for some jobs, append it in an `if`. To share a list among several jobs, return it from a function of your own, such as `func Mail() []queue.Middleware { return []queue.Middleware{MailRateLimit, ReleaseOnError} }`, and call that function from each job's `Middleware` method.

<a name="job-chains"></a>
## Job chains

Some work has to happen in steps. Before a podcast goes live, your application processes its audio, then optimizes the audio, then releases the podcast, and each step needs the previous step to have finished. A chain is a list of jobs that run one after another. Laravel dispatches each job only after the previous job succeeds, so if a job fails, the rest of the chain doesn't run. Pass the jobs to `queue.NewChain` in order, and dispatch the chain:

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

When you only know a chain's jobs at runtime, you may build the chain in steps. The chain's `Then` method returns a copy of the chain with more jobs at its end. For example, this handler adds a transcript step only when the form asks for one:

```go
chain := queue.NewChain(jobs.ProcessPodcast{PodcastID: id})
if r.Bool("transcribe") {
	chain = chain.Then(jobs.TranscribePodcast{PodcastID: id})
}

_, err := chain.Then(jobs.ReleasePodcast{PodcastID: id}).Dispatch(r)
```

Each job uses its own [options](#job-options), so the worker retries a failed job as its options allow before the chain continues. A job that [releases itself](#releasing-deleting-and-failing) holds the chain back until it succeeds, and a job that deletes itself lets the chain continue. A job deleted because [a model's row is gone](#models-in-jobs) ends the chain.

To choose where the chain goes, start it with `queue.OnConnection` or `queue.OnQueue`, as in `queue.OnQueue("podcasts").Chain(...)`. The connection and queue apply to every job in the chain, and a `Delay` applies to the first job.

Make each job in a chain safe to run twice. If a job succeeds but the worker can't dispatch the next job, the worker retries the job that succeeded.

<a name="adding-jobs-to-the-chain"></a>
### Adding jobs to the chain

Sometimes a job only learns while it runs that more work is needed, such as a podcast that turns out to need a transcript. A running job may add jobs to its chain through its attempt. `PrependToChain` runs jobs next, and `AppendToChain` runs jobs at the end of the chain:

```go
func (j ProcessPodcast) Handle(ctx context.Context) error {
	// ...

	attempt := queue.AttemptOf(ctx)
	attempt.PrependToChain(TranscribePodcast{PodcastID: j.PodcastID})
	attempt.AppendToChain(NotifyHosts{PodcastID: j.PodcastID})

	return nil
}
```

The added jobs join the chain only if the job succeeds or deletes itself. A job that isn't in a chain may add jobs too, and the added jobs start a new chain.

<a name="chain-failures"></a>
### Chain failures

When a job in a chain fails for good, the rest of the chain doesn't run. To respond to the failure, such as by recording it on the podcast, pass a callback to the chain's `Catch`. A callback is a struct with a `Catch` method. The chain stores the callback until the worker needs it, as the queue stores a job, so list each callback in `jobs.All` with your jobs:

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

A chain's callback receives a nil `*queue.Batch`, because the chain isn't a [batch](#job-batches). The worker calls the callback once and logs its error without retrying it, so for work that must happen, or that takes a while, dispatch a job from the callback.

If you [retry the failed job](#failed-jobs) and the retry succeeds, the chain continues with the next job.

<a name="job-batches"></a>
## Job batches

Say a user uploads a CSV file of 300 contacts. You may split the import into jobs of 100 rows each, run the jobs in parallel, and mark the import as complete once they've all run. A batch is a group of jobs like these, which run in parallel on your workers and which you track as one. When the batch's jobs have run, the worker calls the callbacks you gave the batch.

To start a batch, pass the jobs to `queue.NewBatch` and dispatch the batch. For example, this handler starts the import, where `ImportCsv` is a job that imports a range of rows:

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

`Dispatch` stores the batch, dispatches every job, and returns the batch's `queue.BatchID`, which you may use to [check the batch's progress](#inspecting-batches). The jobs may finish in any order. To choose where the jobs go, start the batch with `queue.OnConnection` or `queue.OnQueue`, as in `queue.OnQueue("imports").Batch(...)`.

<a name="batch-callbacks"></a>
### Batch callbacks

A batch's callbacks are structs, as a [chain's callbacks](#chain-failures) are, so list each callback in `jobs.All` with your jobs. A batch takes callbacks at three points, and the worker calls the callback's method with the same name as the point:

| Method | When the worker calls the method |
| --- | --- |
| `Then(ctx, batch *queue.Batch) error` | When every job has succeeded |
| `Catch(ctx, batch *queue.Batch, err error) error` | When the first job fails for good |
| `Finally(ctx, batch *queue.Batch) error` | When every job has run, whether it succeeded, failed, or was skipped |

For example, this callback marks your application's import as complete, or records why the import failed:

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

The `*queue.Batch` that a callback receives holds the batch's job counts as they are when the worker calls the callback. You may call `Then`, `Catch`, and `Finally` more than once to add more callbacks.

<a name="chains-and-batches"></a>
### Chains and batches

Sometimes each item in a batch needs steps of its own, such as releasing each podcast and then notifying its subscribers. A batch may hold [chains](#job-chains) for this. Each chain's jobs run one after another, in parallel with the batch's other jobs:

```go
_, err := queue.NewBatch(
	queue.NewChain(jobs.ReleasePodcast{PodcastID: 1}, jobs.SendReleaseNotification{PodcastID: 1}),
	queue.NewChain(jobs.ReleasePodcast{PodcastID: 2}, jobs.SendReleaseNotification{PodcastID: 2}),
).Then(jobs.ReleaseFinished{}).Dispatch(r)
```

A batch may also be a step of a chain. The chain continues when every job of the batch has run, unless the batch is cancelled:

```go
_, err := queue.NewChain(
	jobs.FlushPodcastCache{},
	queue.NewBatch(jobs.ReleasePodcast{PodcastID: 1}, jobs.ReleasePodcast{PodcastID: 2}),
	queue.NewBatch(jobs.SendReleaseNotification{PodcastID: 1}, jobs.SendReleaseNotification{PodcastID: 2}),
).Dispatch(r)
```

<a name="adding-jobs-and-cancelling-batches"></a>
### Adding jobs and cancelling batches

A job of a batch may add jobs to its batch through its attempt. For a large import, the handler may dispatch a batch of one job that splits the file, rather than reading the file to build every job up front:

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

The batch waits for the added jobs before it finishes. To cancel the batch, call `attempt.CancelBatch()`. The worker then skips the batch's jobs that haven't run yet, and the batch's `Then` callbacks never run. Outside a job, call `queue.CancelBatch(ctx, batchID)`.

<a name="inspecting-batches"></a>
### Inspecting batches

While a batch runs, you may want to show the user its progress, such as on the import's page. `queue.FindBatch` reads a batch by its ID, and reports false when the batch doesn't exist:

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

A `*queue.Batch` encodes as JSON. Its fields include `TotalJobs`, `PendingJobs`, and `FailedJobs`. Its `Progress` method returns a percentage from 0 to 100, and its `Finished` and `Cancelled` methods report whether the batch has finished or was cancelled.

<a name="batch-failures"></a>
### Batch failures

When a job of a batch fails for good, the worker cancels the batch, calls its `Catch` callbacks, and skips the jobs that haven't run yet. Sometimes the rest of the batch should still run, such as an import that should keep every row that imports cleanly. To keep a batch running after a failure, call `AllowFailures`:

```go
_, err := queue.NewBatch(
	jobs.ImportCsv{ImportID: importID, From: 1, To: 100},
	jobs.ImportCsv{ImportID: importID, From: 101, To: 200},
).
	AllowFailures().
	Catch(jobs.ImportFinished{ImportID: importID}).
	Dispatch(r)
```

A batch that allows failures calls its `Catch` callbacks after its first failure, and calls its `Then` callbacks only once a retry of each failed job succeeds. To retry every failed job of a batch, pass the batch's ID to `queue:retry-batch`. A batch that doesn't allow failures was cancelled at its first failure, so it can't be retried this way:

```shell
go run . queue:retry-batch 01a1cd68-56b9-78a0-97cb-35ffb6a41b05
```

<a name="pruning-batches"></a>
### Pruning batches

The batches tables keep every batch until you delete it. The `queue:prune-batches` command deletes the batches that finished more than 24 hours ago, and `--hours` sets how many hours to keep them instead. To prune batches every day, [schedule](scheduling.md) the command in `commands/schedule.go`:

```go
func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Command("queue:prune-batches --hours=48").Daily()
}
```

`--unfinished=N` also deletes unfinished batches created more than N hours ago, and `--cancelled=N` deletes cancelled batches created more than N hours ago. Delete an unfinished batch only when you've given up on it, because its callbacks will never run.

<a name="running-the-worker"></a>
## Running the worker

A dispatched job waits on its queue until a worker takes it. The `queue:work` command starts a worker, which runs jobs as they become available:

```shell
go run . queue:work
```

The worker keeps running until you stop it. After each run of a job, the worker prints the job's name and how long the run took. When the run didn't succeed, the worker also prints how the run ended and its error:

```text
◆ jobs.ProcessPodcast  412.4ms
▲ jobs.SendInvoice retrying  18.2ms
  the payment service timed out
```

The worker runs the code it was built with, so restart the worker after you change your code. In development, `npm run dev` runs a worker alongside your application, and restarts the worker when your code changes.

<a name="worker-options"></a>
### Worker options

By default, the worker takes jobs from the default connection's queue. You may name another connection, or list several queues in priority order. In the second command below, the worker takes a job from `default` only when `high` is empty:

```shell
go run . queue:work reports
go run . queue:work --queue=high,default
```

| Option | Meaning | Default |
| --- | --- | --- |
| `CONNECTION` | The connection to take jobs from | The default connection |
| `--queue=high,default` | The queues to take jobs from, in priority order | The connection's queue |
| `--concurrency=4` | How many jobs to run at the same time | `1` |
| `--sleep=3` | How many seconds to wait before checking again when no job is available | `3` |
| `--max-jobs=1000` | Stop after this many jobs | No limit |
| `--max-time=3600` | Stop after this many seconds | No limit |
| `--stop-when-empty` | Stop once the queues are empty | Off |

Each job runs in a goroutine of its own, so `--concurrency` helps most when your jobs spend their time waiting on the network or the database. You may also run several workers, on one server or many, and only one worker takes each job.

<a name="running-workers-in-production"></a>
### Running workers in production

In production, run the worker under a process manager, such as systemd or Supervisor, that starts it again when it exits:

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

On `SIGTERM`, the worker stops taking jobs and waits for its running jobs to finish. Set the process manager's stop timeout to more than twice your longest job's `Timeout`, so that a job that times out on its last try still has time to run its `Failed` method.

If a worker is killed, or its server shuts down, another worker takes the killed worker's jobs about a minute later. The interrupted run counts as one of the job's tries.

On [Laravel Cloud](#laravel-cloud), managed queues run your workers for you, so you don't need a process manager. Laravel Cloud adds and removes workers as your queues grow and shrink, and restarts the workers on each deploy.

<a name="restarting-workers"></a>
### Restarting workers

Workers keep running the code they started with, so restart them on each deploy. The `queue:restart` command tells every worker to finish its running jobs and exit, and your process manager then starts each worker again with the new code:

```shell
go run . queue:restart
```

The command reaches the workers through your [cache](cache.md), so use a store that every worker can reach, such as `database`.

<a name="pausing-queues"></a>
### Pausing queues

To stop workers from taking a queue's jobs without stopping the workers, such as during maintenance, pause the queue. Name the connection and the queue, or only the queue to use the default connection:

```shell
go run . queue:pause database:emails
go run . queue:pause emails
```

The workers finish the jobs they're running, then leave the paused queue's jobs waiting. To resume the queue, run `queue:continue`:

```shell
go run . queue:continue database:emails
```

`queue:pause --all` pauses every queue on every connection, and `queue:continue --all` resumes every queue. Like `queue:restart`, pauses reach the workers through your cache.

<a name="counting-jobs"></a>
### Counting jobs

To see how far behind your workers are, count a queue's jobs with `Sizes`, such as in a command that alerts you when a queue backs up:

```go
sizes, ok, err := queue.From(ctx).Sizes(ctx, "database", "emails")
if err != nil {
	return err
}
if ok && sizes.Pending > 1000 {
	slog.WarnContext(ctx, "the emails queue is backing up", "pending", sizes.Pending, "running", sizes.Reserved)
}
```

`Pending` counts the jobs a worker can take now, `Delayed` counts the jobs waiting out a delay, and `Reserved` counts the jobs that workers are running. `ok` is false for a driver that can't count its jobs.

<a name="failed-jobs"></a>
## Failed jobs

Things don't always go as planned. When a job fails for good, the worker keeps it in the `failed_jobs` table. The `queue:failed` command lists those jobs, the most recent first:

```shell
go run . queue:failed
```

To run a failed job again, pass its ID to `queue:retry`, or pass `all` to retry every failed job. The job goes back onto its connection and queue with all its tries:

```shell
go run . queue:retry 01a1cd68-56b9-7d71-b378-e1ee2d238aa1
go run . queue:retry all
```

To delete a failed job, pass its ID to `queue:forget`. The `queue:flush` command deletes every failed job. With `--hours=48`, `queue:flush` deletes only the jobs that failed more than 48 hours ago:

```shell
go run . queue:forget 01a1cd68-56b9-7d71-b378-e1ee2d238aa1
go run . queue:flush --hours=48
```

Sometimes you'll want to throw away jobs that haven't run yet, such as emails queued by mistake. To delete the jobs waiting on a queue, pass the connection and the `--queue` to `queue:clear`:

```shell
go run . queue:clear database --queue=emails
```

<a name="queue-events"></a>
### Queue events

You may want to report failed jobs to a service of your own, or record how long jobs take. The worker dispatches a `queue.JobProcessed` [event](events.md) after each run of a job, and a `queue.JobFailed` event after a job fails for good. `JobProcessed` holds the run's `Outcome` and `Duration`, and `JobFailed` holds the error in `Err`. Both events hold the job's `ID`, `Name`, `Connection`, `Queue`, and `Attempt` in their `Job` field. For example, this listener logs each job that fails for good:

```go
func ReportFailedJob(ctx context.Context, e queue.JobFailed) error {
	slog.ErrorContext(ctx, "A job failed for good.", "job", e.Job.Name, "id", e.Job.ID, "error", e.Err)

	return nil
}
```

Register the listener in `listeners.All` with `laravel.Listen(ReportFailedJob)`. Nothing waits for these listeners, so the worker logs their errors. Jobs on the `sync` connection run without a worker, so they dispatch neither event.

You may check `e.Err` with `errors.As` to tell why a job failed. These are the queue's own errors, alongside the errors that your jobs return:

| Error | Why the job failed |
| --- | --- |
| `*queue.TimeoutError` | A run took longer than the job's `Timeout` |
| `*queue.MissingModelsError` | The row of a [model field](#models-in-jobs) was gone when the job ran |
| `*queue.PanicError` | The job panicked |
| `*rate.TooManyAttempts` | A [rate limit](rate-limiting.md#outside-a-request) didn't allow the job before its `RetryFor` ended |

<a name="writing-a-driver"></a>
## Writing a driver

A package may keep jobs somewhere else, such as Beanstalkd, by adding a driver. A driver implements `queue.Driver`, which pushes and reserves jobs, and the driver's reserved jobs implement `queue.Reserved`. The worker handles retries, timeouts, and failed jobs, so a driver only stores jobs and hands them out, following the rules in the `queue.Driver` docs.

Your application adds a connection with a driver of its own in `Options.QueueConnections`. A package adds one from its `Register` method with `Registrar.QueueConnection`:

```go
func (p *Package) Register(app *laravel.Registrar) error {
	app.QueueConnection("beanstalkd", queue.Connection{
		Driver: beanstalkd.New(app.Env().String("BEANSTALKD_HOST", "127.0.0.1:11300")),
		Queue:  "default",
	})

	return nil
}
```

Set `QUEUE_CONNECTION=beanstalkd` to make it the default. A package's jobs go in `Registrar.Jobs`, alongside the application's `Options.Jobs`.

`queuetest.TestDriver` checks that a driver keeps the contract that the worker relies on. Run `TestDriver` against a real server in your driver's tests:

```go
func TestTheDriverKeepsTheContract(t *testing.T) {
	queuetest.TestDriver(t, beanstalkd.New("127.0.0.1:11300"))
}
```

<a name="testing"></a>
## Testing

When you test code that dispatches jobs, you'll usually check that the code dispatched the right job without running the job, then test the job on its own.

Tests run every job on the `sync` connection, even a job, chain, or batch that names another connection, so a job that you don't fake runs as soon as it's dispatched. To [test against a real queue](#testing-the-worker), give the test a queue connection with `laraveltest.Queue`, and every job goes there instead.

<a name="faking-the-queue"></a>
### Faking the queue

`queuetest.New` installs a fake queue in your test's application that records dispatched jobs without pushing or running them. Build the client, pass the client to `queuetest.New`, then make assertions on the fake. For example, this test uploads a podcast and checks that the upload queued one `ProcessPodcast` job for the new podcast:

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

The match function receives a `queuetest.Job`, which holds the job in `Job` along with its `ID`, `Connection`, `Queue`, and `Delay`. The job's fields read as a worker would read them after the queue stores them. The fake also has `AssertNotPushed` and `AssertNothingPushed()`, and `Pushed[T]()` returns the recorded jobs of a type.

Sometimes a test should run most jobs and fake only a few, such as a job that calls a payment provider. To fake only some jobs, pass `queuetest.Only(jobs.ProcessPodcast{})`, or fake every job except some with `queuetest.Except(jobs.SendInvoice{})`. The jobs that the fake doesn't record dispatch as usual.

<a name="testing-a-job"></a>
### Testing a job

To test a job's `Handle`, run one attempt on the application under test with `client.Attempt`, and assert how the attempt ended. For example, this test checks that the [`ProcessPodcast` job](#releasing-deleting-and-failing) waits for a podcast that's still uploading:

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

The job runs through its [middleware](#job-middleware), as a worker would run it, and reaches the test application's [services](#services-in-jobs). To test a job that charges an invoice without charging anyone, replace the billing client with one that talks to a fake provider, as [Replacing dependencies](testing.md#replacing-dependencies) shows:

```go
client := tests.New(t)
services.From(client.Context()).Billing = fakeBilling

client.Attempt(jobs.ChargeInvoice{InvoiceID: 42}).AssertSucceeded()
```

To test how a job behaves on a later try, such as a job that gives up on its third run, pass `queuetest.Number(3)` to set the run's number. The result that `client.Attempt` returns has `AssertSucceeded`, `AssertReleased`, `AssertReleasedAfter`, `AssertDeleted`, and `AssertFailed`, and `AssertFailedWith(target)` checks the error with `errors.Is`. A job that a [rate limit](#job-middleware) refuses releases until the limit allows it, as on a worker, unless its `RetryFor` ends first. An attempt doesn't retry the job or run its `Failed` method.

<a name="testing-chains-and-batches"></a>
### Testing chains and batches

The fake records the first job of a chain, together with the rest of the chain. To check a chain's jobs, pass `AssertChained` the first job's type and a value of each chained job's type, in order:

```go
queued.AssertChained[jobs.ProcessPodcast](jobs.OptimizePodcast{}, jobs.ReleasePodcast{})
```

To check the chained jobs' data, read the recorded job's `Chain`, which holds the chained jobs themselves. The fake also records each batch without storing the batch or running its jobs. To check a batch, pass `AssertBatched` a function that matches it:

```go
queued.AssertBatched(func(batch queue.Batched) bool {
	return batch.Name == "Import CSV" && len(batch.Jobs) == 3
})
```

The `queue.Batched` value also holds the batch's `Then`, `Catch`, and `Finally` callbacks, and whether the batch allows failures. `queued.AssertBatchCount(n)` checks how many batches were dispatched, and `queued.AssertNothingBatched()` checks that no batch was. `AssertPushedWithoutChain[T]()` checks that a job of type `T` was dispatched on its own, without a chain after it. To test a callback, call its method with `client.Context()` and a `*queue.Batch` that you build.

To test a job that adds jobs to its chain or batch, run the job with `client.Attempt`. Pass `queuetest.InBatch()` for a job that adds jobs to its batch. The result's `Chained` and `AddedToBatch` list the jobs that the job added, without running them, and `AssertBatchCancelled` checks that the job cancelled its batch.

<a name="testing-the-worker"></a>
### Testing the worker

To test jobs end to end, run your migrations in the test database, and send jobs to the `database` connection with `laraveltest.Queue`. Jobs then wait in the `jobs` table, in place of running when they're dispatched, until the test runs the worker:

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
