<!-- # Workflows -->
# Workflows

<!--
- [Introduction](#introduction)
    - [How a run advances](#how-a-run-advances)
- [Setup](#setup)
    - [The workflow tables](#the-workflow-tables)
    - [Choosing a store](#choosing-a-store)
- [Defining workflows](#defining-workflows)
- [Starting runs](#starting-runs)
    - [Starting a run once](#starting-a-run-once)
    - [Attributes](#attributes)
    - [Deleting a run's data](#deleting-a-runs-data)
- [Steps](#steps)
    - [Retries and timeouts](#retries-and-timeouts)
    - [Permanent step failures](#permanent-step-failures)
    - [Parallel steps](#parallel-steps)
- [Rules for `Handle`](#rules-for-handle)
    - [Changing a workflow with runs in flight](#changing-a-workflow-with-runs-in-flight)
- [Sleeping](#sleeping)
- [Waiting and resuming](#waiting-and-resuming)
    - [Typed tokens](#typed-tokens)
    - [Resume URLs](#resume-urls)
    - [Inboxes](#inboxes)
- [Inspecting and cancelling runs](#inspecting-and-cancelling-runs)
    - [Commands](#commands)
- [Events](#events)
- [Writing a store](#writing-a-store)
- [Testing](#testing)
    - [Faking starts](#faking-starts)
    - [Running a workflow in a test](#running-a-workflow-in-a-test)
    - [Testing waits and resumes](#testing-waits-and-resumes)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
    - [How a run advances](#how-a-run-advances)
- [Setup](#setup)
    - [The workflow tables](#the-workflow-tables)
    - [Choosing a store](#choosing-a-store)
- [Defining workflows](#defining-workflows)
- [Starting runs](#starting-runs)
    - [Starting a run once](#starting-a-run-once)
    - [Attributes](#attributes)
    - [Deleting a run's data](#deleting-a-runs-data)
- [Steps](#steps)
    - [Retries and timeouts](#retries-and-timeouts)
    - [Permanent step failures](#permanent-step-failures)
    - [Parallel steps](#parallel-steps)
- [Rules for `Handle`](#rules-for-handle)
    - [Changing a workflow with runs in flight](#changing-a-workflow-with-runs-in-flight)
- [Sleeping](#sleeping)
- [Waiting and resuming](#waiting-and-resuming)
    - [Typed tokens](#typed-tokens)
    - [Resume URLs](#resume-urls)
    - [Inboxes](#inboxes)
- [Inspecting and cancelling runs](#inspecting-and-cancelling-runs)
    - [Commands](#commands)
- [Events](#events)
- [Writing a store](#writing-a-store)
- [Testing](#testing)
    - [Faking starts](#faking-starts)
    - [Running a workflow in a test](#running-a-workflow-in-a-test)
    - [Testing waits and resumes](#testing-waits-and-resumes)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Some processes in your application span days rather than seconds. Onboarding a new user might mean sending a welcome email, waiting three days, and then sending getting-started tips if the user hasn't created a project yet. Building that flow from [queued jobs](queues.md) alone means chaining delayed jobs, tracking progress in status columns, and sweeping for users who got stuck along the way. -->
アプリケーションの処理には、秒単位ではなく日単位にわたるものもあります。新規ユーザーのオンボーディングでは、ウェルカムメールを送信し、3日間待ってから、ユーザーがまだプロジェクトを作成していなければ、使い始めるためのヒントを送信することがあります。このフローを[queued jobs](queues.md)だけで構築するには、遅延ジョブを連鎖させ、ステータスカラムで進捗を追跡し、途中で処理が止まったユーザーを洗い出す必要があります。

<!-- A workflow lets you write the whole flow as one Go method. Laravel runs each step once, saves what it returned, and carries the run across sleeps, webhooks, deploys, and worker restarts: -->
ワークフローを使うと、フロー全体を1つのGoメソッドとして記述できます。Laravelは各ステップを1回実行し、その戻り値を保存して、スリープ、Webhook、デプロイ、ワーカーの再起動をまたいで実行を継続します。

```go
// workflows/onboard_user.go
package workflows

import (
	"context"
	"time"

	"github.com/laravel/go-framework/workflow"
)

type OnboardUser struct {
	UserID int64 `json:"user_id"`
}

func (o OnboardUser) Handle(run *workflow.Run) error {
	if err := run.Do("send welcome email", o.sendWelcomeEmail); err != nil {
		return err
	}
	if err := run.Sleep(3 * 24 * time.Hour); err != nil {
		return err
	}
	projects, err := run.Step("count projects", o.countProjects)
	if err != nil || projects > 0 {
		return err
	}

	return run.Do("send tips", o.sendTips)
}

func (o OnboardUser) sendWelcomeEmail(ctx context.Context) error {
	// Send the welcome email...
	return nil
}

func (o OnboardUser) countProjects(ctx context.Context) (int, error) {
	// Count the user's projects...
	return 0, nil
}

func (o OnboardUser) sendTips(ctx context.Context) error {
	// Send the tips...
	return nil
}
```

<a name="how-a-run-advances"></a>
<!-- ### How a run advances -->
### How a run advances

<!-- Workflows run on your existing queue workers and connections, so there's nothing new to deploy. Each advance of a run is a queued job. The worker calls `Handle` from the top, returns the recorded result of every step that already ran, and runs the first step that hasn't. -->
ワークフローは既存のキューワーカーと接続で動作するため、新たにデプロイするものはありません。実行を進める各処理は、キューに入れられたジョブです。ワーカーは`Handle`を先頭から呼び出し、実行済みの各ステップについては記録された結果を返し、まだ実行されていない最初のステップを実行します。

<!-- When the run reaches a sleep, a wait, or a step's retry backoff, it suspends. The operation never returns, the worker finishes the job, and Laravel queues the next advance for when the run has something to do. No worker sits idle while a workflow sleeps, so a run that waits two weeks uses nothing in the meantime. -->
実行がスリープ、待機、またはステップの再試行バックオフに達すると、一時停止します。その操作から処理が戻ることはなく、ワーカーはジョブを終了し、Laravelは実行すべき処理が生じるタイミングに合わせて、実行を次に進める処理をキューに入れます。ワークフローのスリープ中にワーカーが何もせず待機することはないため、2週間待機する実行でも、その間は何も使用しません。

<a name="setup"></a>
<!-- ## Setup -->
## Setup

<!-- Workflows need a [queue worker](queues.md#running-the-worker) on a connection that can delay jobs, such as `database`, `redis`, or `sqs`. -->
ワークフローには、`database`、`redis`、`sqs`など、ジョブを遅延できる接続上の[queue worker](queues.md#running-the-worker)が必要です。

<!-- Laravel finds a run's workflow by its name when the worker advances it, so register a value of each workflow type with your application. Create `workflows/workflows.go` with a list of your workflows: -->
ワーカーが実行を進める際、Laravelは名前でその実行のワークフローを見つけるため、各ワークフロー型の値をアプリケーションに登録してください。ワークフローのリストを含む`workflows/workflows.go`を作成します。

```go
// workflows/workflows.go
package workflows

var All = []any{
	OnboardUser{},
	ApproveExpense{},
}
```

<!-- Then pass the list to your application in `bootstrap/app.go`: -->
次に、`bootstrap/app.go`でそのリストをアプリケーションに渡します。

```go
return laravel.Options{
	// ...
	Jobs:      jobs.All,
	Workflows: workflows.All,
}
```

<a name="the-workflow-tables"></a>
<!-- ### The workflow tables -->
### The workflow tables

<!-- The `database` workflow store keeps runs in five tables on your default database connection. New applications don't have these tables, so create them in a [migration](migrations.md) before you start a workflow: -->
`database` ワークフローストアは、デフォルトのデータベース接続上の5つのテーブルに実行を保存します。新しいアプリケーションにはこれらのテーブルがないため、ワークフローを開始する前に [migration](migrations.md) で作成してください:

```go
// database/migrations/2026_01_01_000000_create_workflow_tables.go
package migrations

import (
	"context"

	"github.com/laravel/go-framework/schema"
)

func createWorkflowTables(ctx context.Context) error {
	err := schema.Create(ctx, "workflow_runs", func(table *schema.Blueprint) {
		table.String("id").Length(36).Primary()
		table.String("workflow")
		table.LongText("input")
		table.LongText("context")
		table.String("connection")
		table.String("queue")
		table.String("status").Length(16)
		table.LongText("output").Nullable()
		table.Text("error").Nullable()
		table.BigInteger("wake_at").Nullable()
		table.BigInteger("leased_until").Nullable()
		table.BigInteger("created_at")
		table.BigInteger("finished_at").Nullable()
		table.String("unique_key").Nullable().Unique()
		table.Boolean("purge_data").Default(false)

		table.Index("workflow", "id")
		table.Index("status", "wake_at")
		table.Index("finished_at")
	})
	if err != nil {
		return err
	}

	err = schema.Create(ctx, "workflow_steps", func(table *schema.Blueprint) {
		table.ID()
		table.String("run_id").Length(36)
		table.String("kind").Length(8)
		table.String("name")
		table.String("status").Length(16)
		table.Integer("tries")
		table.LongText("output").Nullable()
		table.Text("error").Nullable()
		table.BigInteger("wake_at").Nullable()
		table.BigInteger("started_at")
		table.BigInteger("finished_at").Nullable()

		table.Unique("run_id", "kind", "name")
	})
	if err != nil {
		return err
	}

	err = schema.Create(ctx, "workflow_waits", func(table *schema.Blueprint) {
		table.String("token")
		table.String("run_id").Length(36)
		table.Integer("number").Nullable()
		table.BigInteger("resumed_at").Nullable()

		table.Primary("token", "run_id")
		table.Index("run_id")
	})
	if err != nil {
		return err
	}

	err = schema.Create(ctx, "workflow_resumes", func(table *schema.Blueprint) {
		table.String("token")
		table.BigInteger("number")
		table.LongText("value")
		table.BigInteger("created_at")

		table.Primary("token", "number")
	})
	if err != nil {
		return err
	}

	return schema.Create(ctx, "workflow_attributes", func(table *schema.Blueprint) {
		table.String("run_id").Length(36)
		table.String("name")
		table.String("value")

		table.Primary("run_id", "name")
		table.Index("name", "value")
	})
}
```

<!-- Add the migration to `migrations.All`, then run `go run . migrate`. To keep these tables on another database connection, set `DB_WORKFLOW_CONNECTION` to that connection's name. -->
マイグレーションを `migrations.All` に追加し、`go run . migrate` を実行してください。これらのテーブルを別のデータベース接続上に保存するには、`DB_WORKFLOW_CONNECTION` にその接続名を設定してください。

<a name="choosing-a-store"></a>
<!-- ### Choosing a store -->
### Choosing a store

<!-- By default, Laravel keeps workflow runs in the `database` store, and switches to the `memory` store in tests, so your workflow tests need no tables. Set `WORKFLOW_STORE` to choose another store. The `memory` store loses every run when the process exits, so never use it in production. -->
デフォルトでは、Laravel はワークフローの実行を `database` ストアに保存し、テストでは `memory` ストアに切り替えるため、ワークフローのテストにテーブルは不要です。別のストアを選択するには、`WORKFLOW_STORE` を設定してください。`memory` ストアはプロセスが終了するとすべての実行を失うため、本番環境では決して使用しないでください。

<!-- A [package](packages.md) may add a store of its own with `app.WorkflowStore` in its `Register` method, and `WORKFLOW_STORE` may then name it: -->
[package](packages.md) は、その `Register` メソッド内で `app.WorkflowStore` を使って独自のストアを追加でき、その後 `WORKFLOW_STORE` でそのストア名を指定できます:

```go
func (p *Package) Register(app *laravel.Registrar) {
	app.WorkflowStore("dynamodb", dynamo.NewStore("workflows"))
}
```

<!-- If you'd rather choose the store in code, such as a [store you wrote](#writing-a-store), set `WorkflowStore` in your application's options. -->
[store you wrote](#writing-a-store) などのコード内でストアを選択したい場合は、アプリケーションのオプションで `WorkflowStore` を設定してください。

<a name="defining-workflows"></a>
<!-- ## Defining workflows -->
## Defining workflows

<!-- Like a [job](queues.md#creating-jobs), a workflow is a struct whose fields are its input. Its `Handle` method does the work. Place each workflow in its own file in the `workflows` directory. `Handle` receives the `*workflow.Run`, whose methods are the workflow's durable operations: steps, sleeps, and waits. -->
[job](queues.md#creating-jobs) と同様に、ワークフローはフィールドを入力とする構造体です。その `Handle` メソッドが処理を行います。各ワークフローは、`workflows` ディレクトリ内の個別のファイルに配置してください。`Handle` は `*workflow.Run` を受け取ります。そのメソッドは、ステップ、スリープ、待機というワークフローの永続的な操作です。

<!-- `Handle` returns an error, or a value and an error. A returned value is the run's output, which [`workflow.Find`](#inspecting-and-cancelling-runs) and `workflow:show` show. A returned error fails the run. -->
`Handle` は、エラー、または値とエラーを返します。返された値は実行の出力となり、[`workflow.Find`](#inspecting-and-cancelling-runs) と `workflow:show` に表示されます。エラーが返されると、実行は失敗します。

<!-- Laravel encodes the workflow's fields as JSON when the run starts and decodes them on every advance, so give the fields `json` tags and keep them to plain data, such as IDs. A workflow reaches your services and database through the run, which is a `context.Context`, so `services.From(run)` returns your services as it does in a job. -->
Laravel は実行の開始時にワークフローのフィールドを JSON としてエンコードし、実行が進むたびにデコードするため、フィールドには `json` タグを付け、ID などの単純なデータのみを保持してください。ワークフローは、`context.Context` である実行を通じてサービスやデータベースにアクセスするため、`services.From(run)` はジョブ内と同様にサービスを返します。

<!-- Laravel names a workflow after its package path and type, such as `app/workflows.OnboardUser`, and stores that name with each run. Renaming or moving the type would leave its runs with a name that nothing answers to, so give a workflow you might move a `WorkflowName` method. To send a workflow's jobs to a queue of their own, add a `WorkflowOptions` method too: -->
Laravel は、`app/workflows.OnboardUser` のようにパッケージパスと型に基づいてワークフローに名前を付け、各実行とともにその名前を保存します。型の名前を変更したり、型を移動したりすると、既存の実行には対応するものがない名前が残るため、移動する可能性があるワークフローには `WorkflowName` メソッドを定義してください。ワークフローのジョブを専用のキューに送るには、`WorkflowOptions` メソッドも追加します:

```go
func (Checkout) WorkflowName() string {
	return "orders.checkout"
}

func (Checkout) WorkflowOptions() workflow.Options {
	return workflow.Options{Queue: "workflows"}
}
```

<!-- A workflow may also have a `Failed` method, which Laravel calls once after the run fails for good, such as to mark the order as failed so your support team sees it: -->
ワークフローには `Failed` メソッドを定義することもできます。Laravel は、実行の失敗が確定した後にこのメソッドを一度呼び出します。たとえば、注文を失敗としてマークし、サポートチームが確認できるようにするために使えます:

```go
func (c Checkout) Failed(ctx context.Context, err error) error {
	_, updateErr := db.Table("orders").Where("id", "=", c.OrderID).Update(ctx, db.Values{"status": "failed"})

	return updateErr
}
```

<a name="starting-runs"></a>
<!-- ## Starting runs -->
## Starting runs

<!-- To start a run, pass the workflow to `workflow.Start`, as you'd dispatch a job. `Start` saves the run, queues its first advance, and returns the run's ID: -->
実行を開始するには、ジョブをディスパッチするときと同じように、ワークフローを `workflow.Start` に渡します。`Start` は実行を保存し、最初の進行処理をキューに入れ、実行の ID を返します:

```go
package registration

import (
	"github.com/laravel/go-framework/web"
	"github.com/laravel/go-framework/workflow"

	"app/models"
	"app/workflows"
)

func Store(r *web.Request) *web.Response {
	user := models.CurrentUser(r)
	if _, err := workflow.Start(r, workflows.OnboardUser{UserID: user.ID}); err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/dashboard")
}
```

<!-- You may send the run's jobs to a specific queue connection or queue, or delay when the run starts. The connection and queue you choose at the start apply for the run's whole life: -->
実行のジョブを特定のキュー接続やキューに送ったり、実行の開始を遅らせたりできます。開始時に選択した接続とキューは、実行の全期間を通じて適用されます:

```go
id, err := workflow.OnConnection("redis").
	OnQueue("workflows").
	Delay(time.Hour).
	Start(r, workflows.OnboardUser{UserID: user.ID})
```

<!-- A run started inside `db.Transaction` waits for the transaction to commit, and doesn't start at all if it rolls back, as [dispatching a job](queues.md#jobs-and-database-transactions) does. Laravel also keeps the request's [context values](context.md), such as the active tenant, and restores them on every advance of the run. -->
`db.Transaction` 内で開始された実行は、[dispatching a job](queues.md#jobs-and-database-transactions) と同様に、トランザクションのコミットを待ち、ロールバックされた場合はまったく開始されません。Laravel は、アクティブなテナントなど、リクエストの [context values](context.md) も保持し、実行の進行処理のたびに復元します。

<a name="starting-a-run-once"></a>
<!-- ### Starting a run once -->
### Starting a run once

<!-- A form submitted twice, or a webhook delivered twice, could start the same workflow twice. To prevent a second run, start it with `workflow.StartOnce` and a key. If an unfinished run already holds the key, `StartOnce` saves nothing and returns that run: -->
フォームが二度送信されたり、Webhook が二度配信されたりすると、同じワークフローが二度開始される可能性があります。二つ目の実行を防ぐには、`workflow.StartOnce` とキーを使って開始します。未完了の実行がすでにそのキーを保持している場合、`StartOnce` は何も保存せず、その実行を返します:

```go
func Submit(r *web.Request) *web.Response {
	expenseID, err := strconv.ParseInt(r.PathValue("expense"), 10, 64)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	key := fmt.Sprintf("expenses.%d", expenseID)

	started, err := workflow.StartOnce(r, key, workflows.ApproveExpense{ExpenseID: expenseID})
	if err != nil {
		return web.Fail(err)
	}
	if started.Outcome == workflow.StartedExisting {
		slog.InfoContext(r, "The expense is already waiting for approval.", "run", started.ID)
	}

	return web.Redirect("/expenses")
}
```

<!-- `started.Outcome` is `workflow.StartedNew` or `workflow.StartedExisting`, and `started.ID` is the new run's ID or the ID of the run that holds the key. A run gives up its key once it completes, fails, or is cancelled, so submitting an expense again after it was rejected starts a new run. Inside `db.Transaction`, `StartOnce` returns `workflow.StartedOnCommit` and checks the key when the transaction commits. -->
`started.Outcome` は `workflow.StartedNew` または `workflow.StartedExisting` で、`started.ID` は新しい実行の ID、またはキーを保持している実行の ID です。実行は、完了、失敗、またはキャンセルされるとキーを解放するため、却下された経費を再度提出すると、新しい実行が開始されます。`db.Transaction` 内では、`StartOnce` は `workflow.StartedOnCommit` を返し、トランザクションのコミット時にキーを確認します。

<a name="attributes"></a>
<!-- ### Attributes -->
### Attributes

<!-- Attributes are short labels on a run, such as its tenant or the stage it's in. You may select runs by their attributes with `workflow:list --attribute`, and read them in `workflow:show` and `RunInfo.Attributes`. To give a run attributes when it starts, use `workflow.Attribute`: -->
属性は、テナントや現在の段階など、実行に付ける短いラベルです。`workflow:list --attribute` で属性に基づいて実行を選択し、`workflow:show` と `RunInfo.Attributes` で属性を読み取ることができます。開始時に実行に属性を付けるには、`workflow.Attribute` を使います:

```go
id, err := workflow.Attribute("tenant", "acme").
	Attribute("plan", "pro").
	Start(r, workflows.OnboardUser{UserID: user.ID})
```

<!-- You may also change a run's attributes as it progresses, so the people running your application can see what stage a run is in without reading its steps. Setting an attribute again replaces its value: -->
実行の進行に合わせて属性を変更することもできます。これにより、アプリケーションの運用担当者はステップを読まずに実行がどの段階にあるかを確認できます。属性を再度設定すると、その値が置き換えられます。

```go
if _, err := run.Step("charge card", c.chargeCard); err != nil {
	return err
}
run.SetAttribute("phase", "shipping")
```

<!-- Laravel saves the attributes whenever an advance ends, by sleeping, waiting, completing, or failing. Keep attribute values short and free of sensitive data, since they stay with the run for as long as you keep it. -->
Laravel は、スリープ、待機、完了、失敗によって処理の進行が終了するたびに属性を保存します。属性は実行を保持している限り残るため、値は短くし、機密データを含めないでください。

<a name="deleting-a-runs-data"></a>
<!-- ### Deleting a run's data -->
### Deleting a run's data

<!-- A run keeps its input, its steps' outputs, and its own output until `workflow:prune` deletes it. For a workflow that handles sensitive data, such as bank details, start the run with `PurgeWhenFinished`, which deletes that data as soon as the run completes, fails, or is cancelled: -->
実行は、`workflow:prune` によって削除されるまで、入力、各ステップの出力、および実行自体の出力を保持します。銀行口座情報などの機密データを扱うワークフローでは、`PurgeWhenFinished` を指定して実行を開始してください。これにより、実行が完了、失敗、またはキャンセルされるとすぐに、そのデータが削除されます。

```go
id, err := workflow.PurgeWhenFinished().Start(r, workflows.VerifyBankAccount{AccountID: account.ID})
```

<!-- The run keeps its ID, status, attributes, and the names and times of its steps, so `workflow:list` and `workflow:show` still show it, with `<data deleted>` in place of its input. Its `RunInfo.Purged` is `true` and its `Output` is empty, so save any output you need from inside a step. A purged run that failed can't be retried. -->
実行の ID、ステータス、属性、および各ステップの名前と時刻は保持されるため、`workflow:list` と `workflow:show` には引き続き実行が表示され、入力の代わりに `<data deleted>` が表示されます。実行の `RunInfo.Purged` は `true` になり、`Output` は空になるため、必要な出力はステップ内で保存してください。データが消去された失敗した実行は再試行できません。

<a name="steps"></a>
<!-- ## Steps -->
## Steps

<!-- `run.Step` runs a function once and saves what it returns under the step's name. On later advances, `Step` returns the saved value without calling the function again. The function receives a `ctx` of its own and returns a value and an error, so it may be a method of the workflow or an inline function: -->
`run.Step` は関数を一度実行し、その戻り値をステップ名で保存します。その後の処理の進行時には、`Step` は関数を再度呼び出さずに保存済みの値を返します。関数は専用の `ctx` を受け取り、値とエラーを返すため、ワークフローのメソッドでもインライン関数でもかまいません。

```go
receipt, err := run.Step("charge card", c.chargeCard)
if err != nil {
	return err
}

total, err := run.Step("total the order", func(ctx context.Context) (int64, error) {
	order, err := model.Find[models.Order](ctx, c.OrderID)
	if err != nil {
		return 0, err
	}

	return order.Total, nil
})
```

<!-- The value goes through JSON on every advance, the first one included, so return a type that survives encoding to JSON and back, such as a struct with `json` tags. For a step that returns nothing but an error, use `run.Do`: -->
値は、初回を含め、処理が進行するたびに JSON を経由するため、`json` タグを持つ構造体など、JSON へのエンコードとデコードを経ても保持される型を返してください。エラー以外に何も返さないステップには、`run.Do` を使用します。

```go
if err := run.Do("send receipt", c.sendReceipt); err != nil {
	return err
}
```

<!-- Step names identify the saved results across advances, show in `workflow:show`, and let tests replace a step's output. Each name must be unique within a run, so include an index or a key when you call a step in a loop: -->
ステップ名は、処理の進行をまたいで保存済みの結果を識別し、`workflow:show` に表示され、テストでステップの出力を置き換えるために使用されます。各名前は実行内で一意でなければならないため、ループ内でステップを呼び出す場合は、インデックスまたはキーを含めてください。

```go
for _, day := range []int{1, 3, 7} {
	if err := run.Sleep(time.Duration(day) * 24 * time.Hour); err != nil {
		return err
	}
	if err := run.Do(fmt.Sprintf("send reminder %d", day), o.sendReminder(day)); err != nil {
		return err
	}
}
```

<a name="retries-and-timeouts"></a>
<!-- ### Retries and timeouts -->
### Retries and timeouts

<!-- By default, Laravel tries a failing step up to three times. It waits 10 seconds before the second try and a minute before the third, and a panic counts as a failed try. You may change a step's tries, its backoff, and how long one try may run: -->
デフォルトでは、Laravel は失敗するステップを最大 3 回試行します。2 回目の試行の前に 10 秒、3 回目の前に 1 分待機し、パニックは試行の失敗として数えられます。ステップの試行回数、バックオフ、および 1 回の試行で実行できる時間は変更できます。

```go
receipt, err := run.Step("charge card", c.chargeCard,
	workflow.Tries(5),
	workflow.Backoff(10*time.Second, time.Minute, 10*time.Minute),
	workflow.Timeout(30*time.Second),
)
```

<!-- The run suspends during each backoff, so no worker is held while it waits. When the backoff runs out of waits, the last one repeats. A try that outlives its timeout fails, and its `ctx` ends. -->
各バックオフの間は実行が中断されるため、待機中にワーカーが占有されることはありません。バックオフの待機時間をすべて使い切ると、最後の待機時間が繰り返されます。タイムアウトを超えた試行は失敗し、その `ctx` は終了します。

<!-- Some services tell you when to try again, such as an API whose `429` response has a `Retry-After` header. To wait that long in place of the step's backoff, return the error through `workflow.RetryAfter`, or `workflow.RetryAt` with a time. The try still counts toward the step's tries: -->
`429` レスポンスに `Retry-After` ヘッダーを含む API のように、再試行するタイミングを通知するサービスもあります。ステップのバックオフの代わりにその時間だけ待機するには、`workflow.RetryAfter`、または時刻を指定した `workflow.RetryAt` を通してエラーを返します。この試行もステップの試行回数にカウントされます:

```go
func (s SyncContacts) syncContacts(ctx context.Context) error {
	_, err := httpclient.Post(ctx, "https://crm.example.com/contacts/sync")
	if status, ok := errors.AsType[*httpclient.StatusError](err); ok {
		if wait, ok := status.Response.RetryAfter(ctx); ok {
			return workflow.RetryAfter(wait, errors.New("the CRM is busy"))
		}
	}

	return err
}
```

<!-- If a worker crashes after a step's work is done but before Laravel saves its result, the step runs again, so make your steps safe to repeat. Inside a step, `workflow.CurrentStep(ctx)` returns the try in progress. Its `Key` combines the run's ID and the step's name, and stays the same across tries, so you may pass it to a payment provider as an idempotency key to keep a retry from charging twice: -->
ステップの処理が完了した後、Laravel がその結果を保存する前にワーカーがクラッシュすると、ステップは再び実行されるため、ステップは安全に繰り返せるようにしてください。ステップ内では、`workflow.CurrentStep(ctx)` が進行中の試行を返します。その `Key` は実行の ID とステップ名を組み合わせたもので、試行が変わっても同じ値を保持するため、冪等性キーとして決済プロバイダーに渡すことで、再試行による二重請求を防ぐことができます:

```go
func (c Checkout) chargeCard(ctx context.Context) (Receipt, error) {
	var receipt Receipt
	res, err := httpclient.Header("Idempotency-Key", workflow.CurrentStep(ctx).Key).
		JSON(map[string]int64{"order_id": c.OrderID}).
		Post(ctx, "https://payments.example.com/charges")
	if err != nil {
		return receipt, err
	}

	return receipt, res.JSON(&receipt)
}
```

<!-- `CurrentStep(ctx).Number` is the try's number, starting at 1, such as to change what the step does on its last try. -->
`CurrentStep(ctx).Number` は 1 から始まる試行番号で、たとえば最後の試行でステップの動作を変えるために使用できます。

<a name="permanent-step-failures"></a>
<!-- ### Permanent step failures -->
### Permanent step failures

<!-- Some errors won't go away with another try, such as a card that the bank declined. To fail the step at once, return the error through `workflow.Fatal`: -->
銀行に利用を拒否されたカードなど、再試行しても解消されないエラーもあります。ステップを即座に失敗させるには、`workflow.Fatal` を通してエラーを返します:

```go
receipt, err := gateway.Charge(ctx, c.OrderID)
if errors.Is(err, gateway.ErrDeclined) {
	return Receipt{}, workflow.Fatal(err)
}
```

<!-- When a step runs out of tries or returns a `Fatal` error, `Step` returns a `*workflow.StepFailedError`, which holds the step's name and its last error. Returning it from `Handle` fails the run. On every later advance, the step returns the same error, so code that checks it takes the same branch each time. -->
ステップが試行回数を使い切るか、`Fatal` エラーを返すと、`Step` はステップ名と最後のエラーを保持する `*workflow.StepFailedError` を返します。これを `Handle` から返すと、実行が失敗します。その後、処理が進むたびにステップは同じエラーを返すため、それをチェックするコードは毎回同じ分岐をたどります。

<!-- That lets you write compensating steps in plain Go. For example, a travel booking workflow may cancel the flight when booking the hotel fails: -->
これにより、通常の Go コードで補償ステップを記述できます。たとえば、旅行予約ワークフローでは、ホテルの予約に失敗したときにフライトをキャンセルできます:

```go
flight, err := run.Step("book flight", t.bookFlight)
if err != nil {
	return err
}
if _, err := run.Step("book hotel", t.bookHotel); err != nil {
	if cancelErr := run.Do("cancel flight", t.cancelFlight(flight)); cancelErr != nil {
		return cancelErr
	}

	return err
}
```

<!-- `"cancel flight"` is an ordinary step, so Laravel retries it and saves its result as it does for `"book flight"` and `"book hotel"`. -->
`"cancel flight"` は通常のステップなので、Laravel は `"book flight"` や `"book hotel"` と同様に再試行し、その結果を保存します。

<a name="parallel-steps"></a>
<!-- ### Parallel steps -->
### Parallel steps

<!-- `run.Go` runs a step in a goroutine of its own, so several steps run at the same time on the current worker. It returns a task, and the task's `Wait` returns what the step returned: -->
`run.Go` は専用の goroutine でステップを実行するため、現在のワーカー上で複数のステップが同時に実行されます。戻り値はタスクで、そのタスクの `Wait` はステップが返した値を返します。

```go
projects := run.Go("count projects", o.countProjects)
teammates := run.Go("count teammates", o.countTeammates)

p, err := projects.Wait()
if err != nil {
	return err
}
t, err := teammates.Wait()
if err != nil {
	return err
}
```

<!-- Wait for every task before the next operation. When one task's step must wait to be tried again, the run suspends once the other tasks finish, and their results are kept for the next advance. -->
次の操作に進む前に、すべてのタスクの完了を待ってください。あるタスクのステップが再試行まで待機する必要がある場合、ほかのタスクが完了すると実行が中断され、それらの結果は次に実行を進めるときのために保持されます。

<!-- To spread work across many queue workers and wait for all of it, dispatch a [job batch](queues.md#job-batches) inside a step, and wait for a token that the batch's `Then` callback [resumes](#waiting-and-resuming). Laravel runs the callback as a queued job, so list its type in `jobs.All`: -->
処理を多数のキューワーカーに分散させ、そのすべての完了を待つには、ステップ内で [job batch](queues.md#job-batches) をディスパッチし、バッチの `Then` コールバックが [resumes](#waiting-and-resuming) するトークンを待機します。Laravel はコールバックをキューに入れられたジョブとして実行するため、その型を `jobs.All` に列挙してください。

```go
// jobs/import_finished.go
type ImportFinished struct {
	Token workflow.Token[bool] `json:"token"`
}

func (c ImportFinished) Then(ctx context.Context, batch *queue.Batch) error {
	_, err := workflow.Resume(ctx, c.Token, true)

	return err
}
```

```go
func (i ImportContacts) Handle(run *workflow.Run) error {
	token := workflow.Token[bool](fmt.Sprintf("imports.%d.done", i.ImportID))

	if err := run.Do("dispatch batch", func(ctx context.Context) error {
		chunks := make([]any, len(i.Chunks))
		for n, rows := range i.Chunks {
			chunks[n] = jobs.ImportCSV{Rows: rows}
		}
		_, err := queue.NewBatch(chunks...).Then(jobs.ImportFinished{Token: token}).Dispatch(ctx)

		return err
	}); err != nil {
		return err
	}
	if _, err := run.WaitFor(token); err != nil {
		return err
	}

	return run.Do("mark import complete", i.markComplete)
}
```

<a name="rules-for-handle"></a>
<!-- ## Rules for `Handle` -->
## Rules for `Handle`

<!-- `Handle` runs from the top on every advance, so it must take the same path each time it reaches the same point. Laravel checks what it can, and fails the run with an error that names the rule: -->
`Handle` は実行を進めるたびに先頭から実行されるため、同じ地点に到達するたびに同じ経路をたどる必要があります。Laravel は確認できる範囲をチェックし、ルール名を示すエラーで実行を失敗させます。

<!--
- **Do all I/O inside steps.** A query or an HTTP call outside a step may return something different on the next advance.
- **Branch only on the workflow's fields and on what steps, sleeps, and waits returned.** Read the time and random values inside steps. `run.ID()` and `run.StartedAt()` return the same values on every advance, so you may use them anywhere.
- **Give each step and sleep its own name, and wait for each token once.** Reusing a step's name or a wait's token fails the run, as does reading one token's inbox through two inboxes.
- **Run steps in goroutines only through `run.Go`, and wait for each task before you sleep or generate a token.** An unnamed sleep or a `workflow.NewToken` call while a task is outstanding fails the run, since its number could change on the next advance.
-->
- **すべての I/O をステップ内で行ってください。** ステップ外でのクエリや HTTP 呼び出しは、次に実行を進めるときに異なる結果を返す可能性があります。
- **分岐はワークフローのフィールドと、ステップ、スリープ、待機が返した値のみに基づいて行ってください。** 時刻と乱数値はステップ内で読み取ってください。`run.ID()` と `run.StartedAt()` は実行を進めるたびに同じ値を返すため、どこでも使用できます。
- **各ステップとスリープにそれぞれ固有の名前を付け、各トークンを一度だけ待機してください。** ステップ名や待機のトークンを再利用すると実行が失敗します。1 つのトークンの受信箱を 2 つの受信箱経由で読み取る場合も同様です。
- **goroutine でステップを実行する場合は必ず `run.Go` を使い、スリープやトークンの生成の前に各タスクの完了を待ってください。** 未完了のタスクがある間に名前のないスリープや `workflow.NewToken` の呼び出しを行うと、次に実行を進めるときにその番号が変わる可能性があるため、実行が失敗します。

<!-- When an operation suspends the run, it doesn't return, and code after it doesn't run in that advance. Deferred functions in `Handle` still run, so don't defer work that should happen once, such as sending an email. -->
操作が実行を中断すると、その操作は戻らず、その後のコードはその回の実行では実行されません。`Handle` 内で defer された関数は引き続き実行されるため、メールの送信など、一度だけ行うべき処理を defer しないでください。

<a name="changing-a-workflow-with-runs-in-flight"></a>
<!-- ### Changing a workflow with runs in flight -->
### Changing a workflow with runs in flight

<!-- Workflows sleep and wait for days, so you'll often deploy a change to a workflow while some of its runs are in flight. When a sleeping run wakes, the worker runs your new `Handle`, and matches each step against the steps the run saved, by name. Adding and removing steps is safe, but renaming a step or changing what it returns needs care: -->
ワークフローは何日もスリープや待機をするため、一部の実行が進行中のままワークフローへの変更をデプロイすることがよくあります。スリープ中の実行が再開すると、ワーカーは新しい `Handle` を実行し、各ステップをその実行で保存されたステップと名前で照合します。ステップの追加と削除は安全ですが、ステップの名前や戻り値を変更する場合は注意が必要です。

<!--
| Change | What happens to runs in flight |
| --- | --- |
| Add a step | The run runs the new step once it reaches the step. |
| Remove a step | The run ignores the step's saved result. |
| Rename a step | The run runs the step again under its new name, so don't rename a step that has side effects. |
| Change a step's type | The run fails, naming the step, unless the saved JSON still decodes as the new type. |
| Rewrite the flow | Write a new workflow type, and keep the old one until its runs finish. |
-->
| 変更 | 実行中のワークフローへの影響 |
| --- | --- |
| ステップを追加する | 実行が新しいステップに到達すると、そのステップを実行します。 |
| ステップを削除する | 実行は、そのステップの保存済みの結果を無視します。 |
| ステップの名前を変更する | 実行中のワークフローは新しい名前でそのステップを再実行するため、副作用のあるステップの名前は変更しないでください。 |
| ステップの型を変更する | 保存された JSON を新しい型として引き続きデコードできる場合を除き、実行は失敗し、そのステップの名前が示されます。 |
| フローを書き直す | 新しいワークフロー型を作成し、古い型はその実行がすべて完了するまで残しておきます。 |

<a name="sleeping"></a>
<!-- ## Sleeping -->
## Sleeping

<!-- Call `run.Sleep` to suspend a run for a while, or `run.SleepUntil` to suspend it until a time. Laravel numbers a run's sleeps in the order it reaches them, so `workflow:show` lists them as `sleep 1`, `sleep 2`, and so on. You may name a sleep with `workflow.Named` instead: -->
実行をしばらく中断するには `run.Sleep` を、指定した時刻まで中断するには `run.SleepUntil` を呼び出します。Laravel は、実行がスリープに到達した順に番号を付けるため、`workflow:show` では `sleep 1`、`sleep 2` のように表示されます。代わりに、`workflow.Named` でスリープに名前を付けることもできます:

```go
if err := run.Sleep(3 * 24 * time.Hour); err != nil {
	return err
}
if err := run.Sleep(time.Hour, workflow.Named("trial grace period")); err != nil {
	return err
}
if err := run.SleepUntil(t.TrialEndsAt); err != nil {
	return err
}
```

<!-- Sleeps are delayed queue jobs, so they need a queue connection that can delay jobs. SQS FIFO queues can't, and the `sync` connection runs each job as it's dispatched, so a run on it stops at its first sleep until a test or `workflow:recover` advances it. -->
スリープは遅延キュージョブなので、ジョブを遅延できるキュー接続が必要です。SQS FIFO キューはジョブを遅延できず、`sync` 接続は各ジョブをディスパッチされた時点で実行するため、この接続上の実行は、テストまたは `workflow:recover` が先に進めるまで、最初のスリープで停止します。

<a name="waiting-and-resuming"></a>
<!-- ## Waiting and resuming -->
## Waiting and resuming

<!-- Some workflows wait for a person or another service, such as a manager who approves an expense. `run.WaitFor` suspends the run until another part of your application gives the run's token a value with `workflow.Resume`. For example, this workflow waits for a manager's decision: -->
経費を承認する上司など、人や別のサービスからの応答を待つワークフローもあります。`run.WaitFor` は、アプリケーションの別の部分が `workflow.Resume` を使って実行のトークンに値を渡すまで、実行を中断します。たとえば、次のワークフローは上司の判断を待ちます:

```go
// workflows/approve_expense.go
package workflows

import (
	"fmt"

	"github.com/laravel/go-framework/workflow"
)

type Decision string

const (
	Approved Decision = "approved"
	Rejected Decision = "rejected"
)

type ApproveExpense struct {
	ExpenseID int64 `json:"expense_id"`
}

func (a ApproveExpense) Handle(run *workflow.Run) error {
	if err := run.Do("ask the manager", a.askManager); err != nil {
		return err
	}
	token := workflow.Token[Decision](fmt.Sprintf("expenses.%d.decision", a.ExpenseID))
	decision, err := run.WaitFor(token)
	if err != nil {
		return err
	}
	if decision == Approved {
		return run.Do("pay out", a.payOut)
	}

	return run.Do("notify the employee", a.notifyRejected)
}
```

<!-- In this example, the email to the manager would link to a route whose handler resumes the run: -->
この例では、上司へのメールに、ハンドラーが実行を再開するルートへのリンクを含めます:

```go
func Approve(r *web.Request) *web.Response {
	token := workflow.Token[workflows.Decision]("expenses." + r.PathValue("expense") + ".decision")
	if _, err := workflow.Resume(r, token, workflows.Approved); err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/expenses")
}
```

<!-- A token is an identifier, not a secret. Anyone who can reach the route can resume the run, so protect the route with a [policy](authorization.md) or a [signed URL](urls.md#signed-urls). -->
トークンは識別子であり、秘密情報ではありません。ルートにアクセスできる人なら誰でも実行を再開できるため、[policy](authorization.md) または [signed URL](urls.md#signed-urls) でルートを保護してください。

<!-- To stop waiting after a while, use `run.WaitWithin` with a timeout. It reports `false` when the time passes before a resume arrives: -->
しばらく経ったら待機を終了するには、タイムアウトを指定して `run.WaitWithin` を使います。再開の通知が届く前に時間が経過すると、`false` を返します:

```go
decision, decided, err := run.WaitWithin(token, 3*24*time.Hour)
if err != nil {
	return err
}
if !decided {
	return run.Do("escalate", a.escalate)
}
```

<!-- To check the runs that wait for a token before you resume them, such as that the signed-in user manages the expense, call `workflow.WaitingFor`. It returns the waiting runs, with their attributes: -->
トークンを待っている実行を再開する前に、サインイン中のユーザーがその経費を管理しているかなどを確認するには、`workflow.WaitingFor` を呼び出します。待機中の実行が、その属性とともに返されます:

```go
waiting, err := workflow.WaitingFor(r, token)
if err != nil {
	return web.Fail(err)
}
for _, run := range waiting {
	// Check run.Attributes before resuming...
}
```

<!-- Runs that haven't reached their wait yet aren't among them. -->
まだ待機に到達していない実行は、それらに含まれません。

<!-- Sometimes a resume arrives before the run reaches its wait. For example, a step might start a payment, and the payment provider's webhook might reach your application before the step finishes. Laravel keeps the webhook's value in the workflow store, so when the run reaches `WaitFor`, it takes the kept value at once without suspending. -->
実行が待機に到達する前に、再開要求が届くことがあります。たとえば、ステップが支払いを開始し、そのステップが完了する前に、決済プロバイダーの Webhook がアプリケーションに届く場合があります。Laravel は Webhook の値をワークフローストアに保持するため、実行が `WaitFor` に到達すると、中断せずに保持された値をすぐに受け取ります。

<!-- `workflow.Resume` returns `workflow.ResumeDelivered` when a waiting run took the value, and its next advance is queued. When no run waits for the token, Resume keeps the value and returns `workflow.ResumeKept`. That happens for a resume that arrives early, and for a second click on a link after the run has moved on. Inside `db.Transaction`, `Resume` waits for the commit and returns `workflow.ResumeOnCommit`. -->
`workflow.Resume` は、待機中の実行が値を受け取り、その実行の次の進行がキューに登録されると、`workflow.ResumeDelivered` を返します。そのトークンを待機している実行がない場合、Resume は値を保持し、`workflow.ResumeKept` を返します。これは、再開要求が早く届いた場合や、実行が先に進んだ後でリンクがもう一度クリックされた場合に起こります。`db.Transaction` 内では、`Resume` はコミットを待ち、`workflow.ResumeOnCommit` を返します。

<a name="typed-tokens"></a>
<!-- ### Typed tokens -->
### Typed tokens

<!-- A `workflow.Token[T]` is a string that also names the type of its value. The workflow and the handler that resumes it share one token, so the compiler checks that the handler sends a `Decision`, and nothing fails when the run decodes the value. Define a function that returns the token, and call it from both sides: -->
`workflow.Token[T]` は、値の型も指定する文字列です。ワークフローと、それを再開するハンドラーは同じトークンを共有するため、コンパイラはハンドラーが `Decision` を送信することを確認し、実行が値をデコードするときに失敗することはありません。トークンを返す関数を定義し、両方から呼び出します。

```go
func DecisionFor(expenseID int64) workflow.Token[Decision] {
	return workflow.Token[Decision](fmt.Sprintf("expenses.%d.decision", expenseID))
}
```

```go
// In the workflow...
decision, err := run.WaitFor(DecisionFor(a.ExpenseID))

// In the route's handler...
_, err := workflow.Resume(r, workflows.DecisionFor(expenseID), workflows.Approved)
```

<!-- A token is a string, so a model or a workflow struct may keep one. -->
トークンは文字列なので、モデルやワークフローの構造体に保持できます。

<!-- When no code of yours needs to know the token, such as for a wait that only a [resume URL](#resume-urls) reaches, `workflow.NewToken` generates one from the run's ID: -->
[resume URL](#resume-urls) からのみ到達する待機など、コード内でトークンを知る必要がない場合は、`workflow.NewToken` が実行の ID からトークンを生成します。

```go
decision := workflow.NewToken[Decision](run)
```

<a name="resume-urls"></a>
<!-- ### Resume URLs -->
### Resume URLs

<!-- When a route exists only to resume a workflow, like the `Approve` handler above, Laravel can make signed URLs that resume the run for you. -->
上記の `Approve` ハンドラーのように、ワークフローを再開するためだけにルートが存在する場合、Laravel は実行を再開する署名付き URL を作成できます。

<!-- `workflow.ResumeURL` returns a signed link that resumes the run with a fixed value, such as an "Approve" button in an email. Build the URL inside the step that sends the email: -->
`workflow.ResumeURL` は、メール内の「承認」ボタンなど、固定の値で実行を再開する署名付きリンクを返します。メールを送信するステップ内で URL を作成します。

```go
token := DecisionFor(a.ExpenseID)

if err := run.Do("email the manager", func(ctx context.Context) error {
	approve, err := workflow.ResumeURL(ctx, token, Approved, workflow.Expires(3*24*time.Hour))
	if err != nil {
		return err
	}

	manager := mail.Address{Email: a.ManagerEmail}

	return mail.To(manager).Send(ctx, mails.ApproveExpense{ApproveURL: approve})
}); err != nil {
	return err
}
decision, err := run.WaitFor(token)
```

<!-- The URL answers a `GET` or `POST` with `202 Accepted`. A `HEAD` request resumes nothing, so a link checker that only looks at the link doesn't approve the expense, and a URL whose signature is wrong or has expired gets a `403`. -->
この URL は、`GET` または `POST` に対して `202 Accepted` を返します。`HEAD` リクエストでは何も再開されないため、リンクを確認するだけのリンクチェッカーが経費を承認することはなく、署名が不正または期限切れの URL には `403` が返されます。

<a name="webhook-urls"></a>
<!-- #### Webhook URLs -->
#### Webhook URLs

<!-- `workflow.WebhookURL` returns a signed URL that another service may POST JSON to, and the run takes the request's body as its value. For example, this step sends a receipt to a scanning service with a callback URL, and the workflow waits for the scanner to POST back the receipt's total: -->
`workflow.WebhookURL` は、別のサービスが JSON を POST できる署名付き URL を返し、実行はリクエストの本文を値として受け取ります。たとえば、このステップではコールバック URL とともに領収書をスキャンサービスに送り、ワークフローはスキャナーが領収書の合計額を POST で返すのを待ちます。

```go
type Scan struct {
	TotalCents int64 `json:"total_cents"`
}
```

```go
token := workflow.Token[Scan](fmt.Sprintf("expenses.%d.scan", a.ExpenseID))

if err := run.Do("request receipt scan", func(ctx context.Context) error {
	callback, err := workflow.WebhookURL(ctx, token)
	if err != nil {
		return err
	}
	_, err = httpclient.JSON(map[string]string{"receipt_url": a.ReceiptURL, "callback_url": callback}).
		Post(ctx, "https://scanner.example.com/scans")

	return err
}); err != nil {
	return err
}
scan, err := run.WaitFor(token)
```

<!-- A request whose body isn't JSON gets a `400`, and the run keeps waiting. The run decodes the body as the token's type on its next advance, and fails if the body doesn't decode. -->
本文が JSON ではないリクエストには `400` が返され、実行は待機を続けます。実行は次に進むときに本文をトークンの型としてデコードし、デコードできなければ失敗します。

<a name="customizing-the-resume-response"></a>
<!-- #### Customizing the response -->
#### Customizing the response

<!-- To answer with a page of your own in place of the `202 Accepted`, such as a "Thanks, the expense is approved" view, point the URL at one of your routes with `workflow.Through`, and give the route's parameters as names and values. The route's handler resumes the run with `workflow.Accept`, which checks the signature and returns the value: -->
`202 Accepted` の代わりに、「ありがとうございます。経費が承認されました」のような独自のページを返すには、`workflow.Through` で URL の宛先を自分のルートのいずれかに設定し、ルートのパラメーターを名前と値で指定します。ルートのハンドラーは `workflow.Accept` で実行を再開します。これは署名を検証し、値を返します。

```go
approve, err := workflow.ResumeURL(ctx, token, Approved,
	workflow.Expires(3*24*time.Hour),
	workflow.Through("expenses.decided", "expense", a.ExpenseID),
)
```

```go
// routes/web.go
route.Get("/expenses/{expense}/decided", expenses.Decided).Name("expenses.decided")
```

```go
func Decided(r *web.Request) *web.Response {
	resume, err := workflow.Accept[workflows.Decision](r)
	if err != nil {
		return web.Fail(err)
	}

	return web.View("expenses.decided", map[string]any{
		"expense":        r.PathValue("expense"),
		"approved":       resume.Value == workflows.Approved,
		"alreadyDecided": resume.Outcome == workflow.ResumeKept,
	})
}
```

<!-- `Accept` returns an error that answers with a `403` when the signature is wrong or has expired, so `web.Fail` sends the right response. `resume.Outcome` is `workflow.ResumeKept` when the run had already taken a value, such as when the manager clicks the link twice. The route's middleware run before the handler, so with the `Authenticate` middleware on the route, only a signed-in user can resume the run. -->
署名が正しくないか期限切れの場合、`Accept` は `403` を返すエラーを返すため、`web.Fail` が適切なレスポンスを送信します。管理者がリンクを2回クリックした場合など、実行がすでに値を受け取っていた場合、`resume.Outcome` は `workflow.ResumeKept` になります。ルートのミドルウェアはハンドラーより先に実行されるため、ルートに `Authenticate` ミドルウェアを設定すると、サインイン済みのユーザーだけが実行を再開できます。

<!-- The signature proves only that your application made the URL, not who opened it, so anyone with the link can resume the run, including an email provider's link scanner. For a sensitive approval, put the route behind `Authenticate`, or link to a page whose form calls `workflow.Resume`. -->
署名が証明するのは、アプリケーションがその URL を生成したことだけであり、誰が開いたかではありません。そのため、メールプロバイダーのリンクスキャナーも含め、リンクを持つ誰もが実行を再開できます。慎重に扱う必要がある承認では、ルートを `Authenticate` で保護するか、フォームが `workflow.Resume` を呼び出すページへのリンクを使用してください。

<a name="inboxes"></a>
<!-- ### Inboxes -->
### Inboxes

<!-- `run.WaitFor` waits for one value. To receive many values over time, such as votes or replies, open an inbox for the token with `run.Inbox`. Each call to the inbox's `Next` suspends the run until the next value arrives, and returns the values in the order they arrived. -->
`run.WaitFor` は1つの値を待ちます。投票や返信など、時間の経過とともに複数の値を受け取るには、`run.Inbox` でそのトークンの受信ボックスを開きます。受信ボックスの `Next` を呼び出すたびに、次の値が届くまで実行が一時停止し、値は届いた順に返されます。

<!-- For example, a large expense might need two managers to approve it. This workflow asks the approvers, then reads their votes. It rejects the expense as soon as anyone votes no, approves it once two different managers vote yes, and expires it when five days pass without a vote: -->
たとえば、高額な経費には2人の管理者による承認が必要な場合があります。このワークフローは承認者に依頼し、その後、投票を読み取ります。誰かが反対票を投じるとすぐに経費を却下し、異なる2人の管理者が賛成票を投じると承認し、投票がないまま5日間が経過すると期限切れにします。

```go
type Vote struct {
	ApproverID int64 `json:"approver_id"`
	Approve    bool  `json:"approve"`
}

type Outcome string

type ApproveLargeExpense struct {
	ExpenseID int64 `json:"expense_id"`
}

func VotesFor(expenseID int64) workflow.Token[Vote] {
	return workflow.Token[Vote](fmt.Sprintf("expenses.%d.votes", expenseID))
}

func (a ApproveLargeExpense) Handle(run *workflow.Run) (Outcome, error) {
	if err := run.Do("ask the approvers", a.askApprovers); err != nil {
		return "", err
	}

	votes := run.Inbox(VotesFor(a.ExpenseID))
	approvers := map[int64]bool{}
	for len(approvers) < 2 {
		vote, ok, err := votes.NextWithin(5 * 24 * time.Hour)
		switch {
		case err != nil:
			return "", err
		case !ok:
			return "expired", nil
		case !vote.Approve:
			return "rejected", nil
		}
		approvers[vote.ApproverID] = true
	}

	return "approved", nil
}
```

<!-- Each vote reaches the inbox through `workflow.Resume` with the inbox's token, as a single wait's value does. The inbox also returns values that arrived before the run opened it. A run may read one inbox at most 1,000 times, so hand a longer conversation to a new run. -->
各投票は、単一の待機に対する値と同様に、受信ボックスのトークンを指定した `workflow.Resume` を通じて受信ボックスに届きます。受信ボックスは、実行がそれを開く前に届いた値も返します。1つの実行が1つの受信ボックスを読み取れるのは最大 1,000 回なので、それより長い会話は新しい実行に引き継いでください。

<a name="inspecting-and-cancelling-runs"></a>
<!-- ## Inspecting and cancelling runs -->
## Inspecting and cancelling runs

<!-- `workflow.Find` returns a run's status, its steps, and its output or error. `workflow.RunInfo` encodes as JSON, so a handler may return it for a progress page: -->
`workflow.Find` は実行のステータス、ステップ、出力またはエラーを返します。`workflow.RunInfo` は JSON としてエンコードされるため、ハンドラーから進捗ページ用に返すことができます。

```go
func Show(r *web.Request) *web.Response {
	run, found, err := workflow.Find(r, workflow.RunID(r.PathValue("run")))
	if err != nil {
		return web.Fail(err)
	}
	if !found {
		return web.Abort(http.StatusNotFound)
	}

	return web.JSON(run)
}
```

<!-- A `RunInfo` has the run's `Status`, its `Steps` with their tries and times, its `Output` as JSON, its `Error`, and its `Attributes`. Its `WaitingFor` method returns the tokens the run waits for, and a wait's `StepInfo.TimedOut` tells a wait that timed out from one that a resume answered. -->
`RunInfo` には、実行の `Status`、試行回数と時刻を含む `Steps`、JSON 形式の `Output`、`Error`、`Attributes` が含まれます。`WaitingFor` メソッドは実行が待機しているトークンを返し、待機の `StepInfo.TimedOut` は、タイムアウトした待機と再開によって応答された待機を区別します。

<!-- To stop a run, call `workflow.Cancel`, which `workflow:cancel` calls too. A step that's running finishes, and no step starts after it. Laravel dispatches `workflow.RunCancelled` with the reason you give, which also shows in `workflow:show` and `RunInfo.Error`: -->
実行を停止するには、`workflow.Cancel` を呼び出します。`workflow:cancel` もこれを呼び出します。実行中のステップは完了し、その後はどのステップも開始されません。Laravel は指定された理由とともに `workflow.RunCancelled` をディスパッチします。この理由は `workflow:show` と `RunInfo.Error` にも表示されます。

```go
cancelled, err := workflow.Cancel(ctx, id, "the customer closed their account")
```

<!-- `Cancel` reports `false` when the run doesn't exist or has already ended. -->
実行が存在しない場合、またはすでに終了している場合、`Cancel` は `false` を返します。

<!-- A `workflow.RunID` is a string, so you may keep one on a model to find or cancel the run later. Add a nullable `onboarding_run_id` column in a migration, then add the field to your model: -->
`workflow.RunID` は文字列なので、モデルに保存しておくと、後で実行を検索したりキャンセルしたりできます。マイグレーションで NULL を許容する `onboarding_run_id` カラムを追加し、モデルにフィールドを追加します。

```go
type User struct {
	ID              int64   `db:"id"`
	OnboardingRunID *string `db:"onboarding_run_id"`
}
```

<a name="commands"></a>
<!-- ### Commands -->
### Commands

<!--
| Command | Description |
| --- | --- |
| `workflow:list` | Lists runs, newest first. Select them with `--status failed`, `--name orders.checkout`, and `--attribute tenant=acme`. |
| `workflow:show ID` | Shows a run's input, status, attributes, and output or error, and each step's tries, time, and error. |
| `workflow:retry ID` | Continues a failed run from the step that failed. The steps before it keep their results, and the failed step gets its tries back. |
| `workflow:cancel ID` | Cancels unfinished runs. Pass `--reason` to say why. |
| `workflow:recover` | Queues runs whose sleep, timeout, retry, or resume is due but have no wake-up queued. |
| `workflow:prune` | Deletes runs that finished more than 24 hours ago. Change the age with `--hours 72`, and delete resumes that no run took with `--resumes 720`. |
-->
| コマンド | 説明 |
| --- | --- |
| `workflow:list` | 実行を新しい順に一覧表示します。`--status failed`、`--name orders.checkout`、`--attribute tenant=acme`で実行を選択します。 |
| `workflow:show ID` | 実行の入力、ステータス、属性、出力またはエラー、および各ステップの試行回数、時間、エラーを表示します。 |
| `workflow:retry ID` | 失敗した実行を、失敗したステップから再開します。それより前のステップの結果は保持され、失敗したステップの試行回数は元に戻ります。 |
| `workflow:cancel ID` | 未完了の実行をキャンセルします。理由を指定するには `--reason` を渡します。 |
| `workflow:recover` | スリープ、タイムアウト、再試行、または再開の時刻に達しているものの、ウェイクアップがキューに登録されていない実行をキューに登録します。 |
| `workflow:prune` | 終了してから 24 時間を超えた実行を削除します。`--hours 72` で経過時間を変更し、`--resumes 720` でどの実行にも取り込まれなかった再開を削除します。 |

<!-- Pass `--json` to `workflow:list` or `workflow:show` to print one line of JSON, for scripts and dashboards. -->
スクリプトやダッシュボード向けに JSON を1行で出力するには、`workflow:list` または `workflow:show` に `--json` を渡します。

<!-- Without IDs, `workflow:cancel` cancels the unfinished runs that `--status`, `--name`, and `--attribute` select, up to `--limit`, which is 50 by default. It asks before it cancels them, unless you pass `--force`: -->
ID を指定しない場合、`workflow:cancel` は `--status`、`--name`、`--attribute` で選択された未完了の実行を、`--limit` の上限までキャンセルします。デフォルトの上限は 50 です。`--force` を渡さない限り、キャンセルする前に確認を求めます。

```shell
go run . workflow:cancel --attribute tenant=acme --reason "the tenant closed their account"
```

<!-- Wake-ups are delayed queue jobs, so a worker that crashes between saving a run and queueing its wake-up, or a queue that someone cleared, can leave a run stranded. [Schedule](scheduling.md) `workflow:recover` and `workflow:prune` in `commands/schedule.go` to recover stranded runs and keep your workflow tables small: -->
ウェイクアップは遅延キュージョブなので、実行の保存からウェイクアップをキューに登録するまでの間にワーカーがクラッシュしたり、誰かがキューを消去したりすると、実行が取り残されることがあります。取り残された実行を復旧し、ワークフローテーブルを小さく保つには、`commands/schedule.go` で `workflow:recover` と `workflow:prune` を [Schedule](scheduling.md):

```go
func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Command("workflow:recover").EveryFiveMinutes()
	s.Command("workflow:prune").Daily()
}
```

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- Laravel dispatches [events](events.md) as runs end: `workflow.RunCompleted` when a workflow returns, `workflow.RunFailed` after a run fails for good and its `Failed` method has run, and `workflow.RunCancelled` with its `Reason` when a run is cancelled. Laravel also reports a failed run's error to your [error reporting](errors.md). Listeners receive the [context values](context.md) the run started with, such as the active tenant, so their log entries include them: -->
Laravel は実行の終了時に [events](events.md) をディスパッチします。ワークフローがリターンしたときは `workflow.RunCompleted`、実行の失敗が確定し、その `Failed` メソッドが実行された後は `workflow.RunFailed`、実行がキャンセルされたときはその `Reason` とともに `workflow.RunCancelled` をディスパッチします。Laravel は、失敗した実行のエラーを [error reporting](errors.md) にも報告します。リスナーは、アクティブなテナントなど、実行の開始時に使われた [context values](context.md) を受け取るため、ログエントリにもそれらが含まれます:

```go
// listeners/log_failed_workflow.go
package listeners

import (
	"context"
	"log/slog"

	"github.com/laravel/go-framework/workflow"
)

func LogFailedWorkflow(ctx context.Context, e workflow.RunFailed) error {
	slog.ErrorContext(ctx, "A workflow run failed.", "run", e.RunID, "error", e.Err)

	return nil
}
```

<!-- Each advance of a run gets a [tracing](tracing.md) span named after the workflow, such as `workflow orders.checkout`, and each try of a step gets a child span, such as `step charge card`. The spans record the run's ID, the step's name, and the try's number. A span is marked failed when its advance or try fails. -->
実行が進むたびに、`workflow orders.checkout` など、ワークフローにちなんだ名前の [tracing](tracing.md) スパンが作成され、ステップの各試行には `step charge card` などの子スパンが作成されます。スパンには、実行の ID、ステップ名、試行番号が記録されます。実行を進める処理や試行が失敗すると、そのスパンは失敗としてマークされます。

<a name="writing-a-store"></a>
<!-- ## Writing a store -->
## Writing a store

<!-- To keep runs in another backend, such as DynamoDB, write a type that implements `workflow.Store`. Laravel replays runs, retries steps, encodes values, and dispatches jobs, so a store only keeps runs and coordinates three operations that must be atomic: claiming a run's lease, numbering a token's values, and matching a wait with a resume for one token. The `workflow.Store` documentation describes each method's contract. -->
DynamoDB などの別のバックエンドに実行を保存するには、`workflow.Store` を実装する型を作成します。Laravel が実行のリプレイ、ステップの再試行、値のエンコード、ジョブのディスパッチを行うため、ストアは実行を保存し、アトミックである必要がある3つの操作を調整するだけです。その操作は、実行のリースの取得、トークンの値への番号付け、1つのトークンに対する待機と再開の照合です。`workflow.Store` のドキュメントには、各メソッドの契約が記載されています。

<!-- `workflowtest.StoreContract` checks a store against that contract. Run it in a test against an empty store: -->
`workflowtest.StoreContract` は、ストアがその契約に準拠しているかをチェックします。テスト内で空のストアに対して実行してください:

```go
func TestDynamoStore(t *testing.T) {
	workflowtest.StoreContract(t, t.Context(), dynamo.NewStore(testTable(t)))
}
```

<!-- Then use the store, by setting `WorkflowStore` in your application's options, or by registering it from a package with `app.WorkflowStore` so `WORKFLOW_STORE` may name it. -->
次に、アプリケーションのオプションで `WorkflowStore` を設定するか、`WORKFLOW_STORE` でそのストアを指定できるようにパッケージから `app.WorkflowStore` で登録して、ストアを使用します。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In tests, Laravel uses the `memory` workflow store and the `sync` queue connection by default, so your workflow tests need neither database tables nor a worker. -->
テストでは、Laravelはデフォルトで`memory`ワークフローストアと`sync`キュー接続を使用するため、ワークフローのテストにはデータベーステーブルもワーカーも必要ありません。

<a name="faking-starts"></a>
<!-- ### Faking starts -->
### Faking starts

<!-- When you test a handler and only need to know that it started a workflow, call `workflowtest.New`. The fake records the runs your application starts, without saving or running them: -->
ハンドラをテストする際に、ワークフローを開始したことだけを確認する必要がある場合は、`workflowtest.New`を呼び出します。このフェイクは、アプリケーションが開始する実行を、保存も実行もせずに記録します。

```go
func TestRegisteringStartsOnboarding(t *testing.T) {
	client := laraveltest.New(t, bootstrap.Options())
	started := workflowtest.New(client)

	client.Post("/register", url.Values{"email": {"taylor@laravel.com"}}).AssertRedirect("/dashboard")

	started.AssertStarted[workflows.OnboardUser]()
	started.AssertStarted(func(w workflows.OnboardUser) bool { return w.UserID == 1 })
}
```

<!-- The fake also has `AssertStartedTimes`, `AssertNotStarted`, and `AssertNothingStarted`. To fake only some workflows and let the others start, pass `workflowtest.Only` or `workflowtest.Except`. -->
このフェイクには`AssertStartedTimes`、`AssertNotStarted`、`AssertNothingStarted`もあります。一部のワークフローだけをフェイクに置き換え、他のワークフローは開始できるようにするには、`workflowtest.Only`または`workflowtest.Except`を渡します。

<a name="running-a-workflow-in-a-test"></a>
<!-- ### Running a workflow in a test -->
### Running a workflow in a test

<!-- `workflowtest.Start` starts a run and advances it until it completes or suspends. You may then move the clock with `client.Travel`, and call the run's `Advance` as a worker that wakes the run would: -->
`workflowtest.Start`は実行を開始し、完了または中断するまで進めます。その後、`client.Travel`で時計を進め、実行を再開させるワーカーと同じように、その実行の`Advance`を呼び出せます。

```go
func TestOnboardingSendsTipsWhenTheUserHasNoProjects(t *testing.T) {
	client := laraveltest.New(t, bootstrap.Options())
	sent := mailtest.New(client)
	user := client.Create(factories.User)

	run := workflowtest.Start(client, workflows.OnboardUser{UserID: user.ID})

	sent.AssertSent[mails.Welcome]()
	run.AssertSleeping()

	client.Travel(3 * 24 * time.Hour)
	run.Advance()

	sent.AssertSent[mails.GettingStartedTips]()
	run.AssertCompleted()
}
```

<!-- The run also has `AssertCompletedWith`, `AssertFailed`, `AssertFailedWith`, `AssertCancelled`, `AssertRetrying`, `AssertStepRan`, `AssertStepNotRan`, and `AssertStepTries`. Each returns the run, so you may chain them. -->
実行には`AssertCompletedWith`、`AssertFailed`、`AssertFailedWith`、`AssertCancelled`、`AssertRetrying`、`AssertStepRan`、`AssertStepNotRan`、`AssertStepTries`もあります。それぞれが実行を返すため、チェーンできます。

<!-- Steps have names, so a test may replace a step's output with `workflowtest.WithStep` instead of faking the service the step calls: -->
ステップには名前があるため、テストではステップが呼び出すサービスをフェイクに置き換える代わりに、`workflowtest.WithStep`でステップの出力を置き換えられます。

```go
run := workflowtest.Start(client, workflows.Checkout{OrderID: 1},
	workflowtest.WithStep("charge card", workflows.Receipt{ID: "re_1"}),
)
```

<!-- A replaced step records as completed after 0 tries, so `run.AssertStepTries("charge card", 0)` checks that the test's output was used. -->
置き換えられたステップは0回の試行後に完了として記録されるため、`run.AssertStepTries("charge card", 0)`でテストの出力が使用されたことを確認します。

<a name="testing-waits-and-resumes"></a>
<!-- ### Testing waits and resumes -->
### Testing waits and resumes

<!-- When a workflow waits with `WaitFor` or reads an inbox, check its token with `run.AssertWaitingFor`, then call `run.Resume` with a value. `Resume` gives the token the value and advances the run at once: -->
ワークフローが`WaitFor`で待機するか、受信ボックスを読み取る場合は、`run.AssertWaitingFor`でそのトークンを確認してから、値を指定して`run.Resume`を呼び出します。`Resume`はトークンに値を渡し、すぐに実行を進めます。

```go
func TestApprovedExpensesArePaidOut(t *testing.T) {
	client := laraveltest.New(t, bootstrap.Options())
	token := workflows.DecisionFor(42)

	run := workflowtest.Start(client, workflows.ApproveExpense{ExpenseID: 42})
	run.AssertWaitingFor(token)

	run.Resume(token, workflows.Approved).AssertStepRan("pay out").AssertCompleted()
}
```

<!-- For an [inbox](#inboxes), call `run.Resume` once for each value, in order: -->
[inbox](#inboxes)の場合は、各値に対して順番に`run.Resume`を1回ずつ呼び出します:

```go
token := workflows.VotesFor(42)
run := workflowtest.Start(client, workflows.ApproveLargeExpense{ExpenseID: 42})
run.AssertWaitingFor(token)

run.Resume(token, workflows.Vote{ApproverID: 1, Approve: true}).AssertWaitingFor(token)
run.Resume(token, workflows.Vote{ApproverID: 2, Approve: true}).AssertCompletedWith(workflows.Outcome("approved"))
```

<!-- To test what happens when a `WaitWithin` times out, travel past the timeout and advance the run without resuming it: -->
`WaitWithin`がタイムアウトしたときの動作をテストするには、タイムアウトを過ぎるまで時刻を進め、実行を再開せずに先に進めます:

```go
run := workflowtest.Start(client, workflows.ApproveExpense{ExpenseID: 42})

client.Travel(4 * 24 * time.Hour)
run.Advance().AssertCompleted()
```
