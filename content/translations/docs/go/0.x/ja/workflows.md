<!-- # Workflows -->
# Workflows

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
    - [Early resumes](#early-resumes)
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
アプリケーションのプロセスには、数秒ではなく数日かかるものもあります。新規ユーザーのオンボーディングでは、ウェルカムメールを送信し、3日待ってから、まだプロジェクトを作成していなければ使い始めるためのヒントを送ることがあります。[queued jobs](queues.md)だけでこのフローを作るには、遅延ジョブを連鎖させ、ステータスカラムで進捗を追跡し、途中で進捗が止まったユーザーを点検する必要があります。

<!-- A workflow lets you write the whole flow as one Go method. Laravel runs each step once, saves what it returned, and carries the run across sleeps, webhooks, deploys, and worker restarts: -->
ワークフローを使うと、フロー全体を1つのGoメソッドで記述できます。Laravelは各ステップを一度実行して戻り値を保存し、スリープ、Webhook、デプロイ、ワーカーの再起動をまたいで実行を継続します。

```go
// workflows/onboard_user.go
package workflows

import (
	"context"
	"time"

	"go.laravel.com/workflow"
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
ワークフローは既存のキューワーカーと接続で動作するため、新たにデプロイするものはありません。実行を進める各処理は、キューに投入されたジョブです。ワーカーは`Handle`を先頭から呼び出し、実行済みのステップでは記録した結果を返し、最初の未実行ステップを実行します。

<!-- When the run reaches a sleep, a wait, or a step's retry backoff, it suspends. The operation never returns, the worker finishes the job, and Laravel queues the next advance for when the run has something to do. No worker sits idle while a workflow sleeps, so a run that waits two weeks uses nothing in the meantime. -->
スリープ、待機、またはステップの再試行バックオフに達すると、実行は中断されます。その操作は戻らず、ワーカーはジョブを終了し、Laravelは実行に処理すべきことが生じる時点の次の進行をキューに投入します。スリープ中にワーカーが待機し続けることはないため、2週間待つ実行も、その間はリソースを使いません。

<a name="setup"></a>
<!-- ## Setup -->
## Setup

<!-- Workflows need a [queue worker](queues.md#running-the-worker) on a connection that can delay jobs (`database`, `redis`, or `sqs`). -->
ワークフローには、ジョブを遅延できる接続（`database`、`redis`、または`sqs`）上の[queue worker](queues.md#running-the-worker)が必要です。

<!-- Laravel finds a run's workflow by its name when the worker advances it, so register a value of each workflow type with your application. Create `workflows/workflows.go` with a list of your workflows: -->
ワーカーが実行を進める際、Laravelは名前でその実行のワークフローを検索するため、各ワークフロー型の値をアプリケーションに登録してください。ワークフローの一覧を含む`workflows/workflows.go`を作成します:

```go
// workflows/workflows.go
package workflows

var All = []any{
	OnboardUser{},
	ApproveExpense{},
}
```

<!-- Then pass the list to your application in `bootstrap/app.go`: -->
次に、`bootstrap/app.go`で一覧をアプリケーションに渡してください。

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

<!-- The `database` workflow store keeps runs in five tables on your default database connection. New applications don't have these tables, so create them with `workflow.CreateTables` in a [migration](migrations.md) before you start a workflow: -->
`database`ワークフローストアは、デフォルトのデータベース接続にある5つのテーブルに実行を保持します。新しいアプリケーションにはこれらのテーブルがないため、ワークフローを開始する前に、[migration](migrations.md)で`workflow.CreateTables`を使って作成してください。

```go
// database/migrations/2026_01_01_000000_create_workflow_tables.go
package migrations

import (
	"context"

	"go.laravel.com/workflow"
)

func createWorkflowTables(ctx context.Context) error {
	return workflow.CreateTables(ctx)
}
```

<!-- `workflow.CreateTables` creates `workflow_runs`, `workflow_steps`, `workflow_waits`, `workflow_resumes`, and `workflow_attributes` with their indexes. Add the migration to `migrations.All`, then run `laravel migrate`. To keep these tables on another database connection, set `DB_WORKFLOW_CONNECTION` to that connection's name. -->
`workflow.CreateTables`は、`workflow_runs`、`workflow_steps`、`workflow_waits`、`workflow_resumes`、`workflow_attributes`をインデックスとともに作成します。マイグレーションを`migrations.All`に追加し、`laravel migrate`を実行してください。別のデータベース接続に保存するには、`DB_WORKFLOW_CONNECTION`にその接続名を設定します。

<a name="choosing-a-store"></a>
<!-- ### Choosing a store -->
### Choosing a store

<!-- By default, Laravel keeps workflow runs in the `database` store, and switches to the `memory` store in tests, so your workflow tests need no tables. Set `WORKFLOW_STORE` to choose another store. The `memory` store loses every run when the process exits, so never use it in production. -->
Laravelはデフォルトでワークフローの実行を`database`ストアに保持し、テストでは`memory`ストアに切り替えるため、ワークフローのテストにテーブルは不要です。別のストアを選ぶには、`WORKFLOW_STORE`を設定してください。`memory`ストアはプロセス終了時にすべての実行を失うため、本番環境では絶対に使用しないでください。

<!-- Register a [store you wrote](#writing-a-store) by name in the `Register` option of `bootstrap/app.go`, then select it with `WORKFLOW_STORE=dynamodb`: -->
`bootstrap/app.go`の`Register`オプションで、[store you wrote](#writing-a-store)を名前で登録し、`WORKFLOW_STORE=dynamodb`で選択してください。

```go
return laravel.Options{
	// ...
	Workflows: workflows.All,
	Register: func(app *laravel.Registrar) error {
		app.WorkflowStore("dynamodb", dynamo.NewStore(
			app.Env().String("DYNAMO_WORKFLOWS_TABLE", "workflows"),
		))

		return nil
	},
}
```

<!-- Because `WORKFLOW_STORE` chooses the store, your tests stay on the `memory` store they select for you. A [package](packages.md) registers a store the same way with `app.WorkflowStore` inside its `Register` method. -->
`WORKFLOW_STORE`がストアを選択するため、テストは自動で選択される`memory`ストアを使い続けます。[package](packages.md)も、`Register`メソッド内の`app.WorkflowStore`で同じようにストアを登録します。

<a name="defining-workflows"></a>
<!-- ## Defining workflows -->
## Defining workflows

<!-- Like a [job](queues.md#creating-jobs), a workflow is a struct whose fields are its input. Its `Handle` method does the work. Place each workflow in its own file in the `workflows` directory, and register a value of it in `workflows.All`. -->
[job](queues.md#creating-jobs)と同様、ワークフローはフィールドを入力とする構造体です。`Handle`メソッドが処理を行います。各ワークフローを`workflows`ディレクトリの個別ファイルに置き、その値を`workflows.All`に登録してください。

<!-- `Handle` receives the `*workflow.Run`, whose methods are the workflow's durable operations: steps, sleeps, and waits. It returns an error, or a value and an error. A returned value is the run's output, which [`workflow.Find`](#inspecting-and-cancelling-runs) and `workflow:show` show. A returned error fails the run. -->
`Handle`は`*workflow.Run`を受け取ります。そのメソッドは、ステップ、スリープ、待機という、ワークフローの永続的な操作です。エラー、または値とエラーを返します。返された値は実行の出力となり、[`workflow.Find`](#inspecting-and-cancelling-runs)と`workflow:show`で表示されます。エラーが返されると実行は失敗します。

<!-- Laravel encodes the workflow's fields as JSON when the run starts and decodes them on every advance, so give the fields `json` tags and keep them to plain data like IDs. Inside a step, read your services and database through the step's `ctx`, for example `services.From(ctx)`. For example, here is a complete workflow file that charges an order, emails the receipt, and returns the receipt as the run's output: -->
Laravelは実行の開始時にワークフローのフィールドをJSONとしてエンコードし、実行を進めるたびにデコードするため、フィールドには`json`タグを付け、IDなどの単純なデータだけを保持してください。ステップ内では、そのステップの`ctx`を通じてサービスやデータベースにアクセスします。たとえば`services.From(ctx)`です。以下は、注文の代金を請求し、領収書をメールで送信して、実行の出力として領収書を返す、完全なワークフローファイルの例です:

```go
// workflows/checkout.go
package workflows

import (
	"context"

	"go.laravel.com/mail"
	"go.laravel.com/model"
	"go.laravel.com/workflow"

	"app/mails"
	"app/models"
	"app/services"
)

type Receipt struct {
	ChargeID string `json:"charge_id"`
}

type Checkout struct {
	OrderID int64 `json:"order_id"`
}

func (c Checkout) Handle(run *workflow.Run) (Receipt, error) {
	receipt, err := run.Step("charge card", c.chargeCard)
	if err != nil {
		return Receipt{}, err
	}

	if err := run.Do("send receipt", c.sendReceipt(receipt)); err != nil {
		return Receipt{}, err
	}

	return receipt, nil
}

func (c Checkout) chargeCard(ctx context.Context) (Receipt, error) {
	order, err := model.Find[models.Order](ctx, c.OrderID)
	if err != nil {
		return Receipt{}, err
	}

	chargeID, err := services.From(ctx).Billing.Charge(ctx, order)
	if err != nil {
		return Receipt{}, err
	}

	return Receipt{ChargeID: chargeID}, nil
}

func (c Checkout) sendReceipt(receipt Receipt) func(context.Context) error {
	return func(ctx context.Context) error {
		order, err := model.Find[models.Order](ctx, c.OrderID)
		if err != nil {
			return err
		}

		return mail.To(mail.Addr(order.Email)).Send(ctx, mails.OrderReceipt{
			Order:    order,
			ChargeID: receipt.ChargeID,
		})
	}
}
```

<!-- Laravel names a workflow after its package path and type (for example, `app/workflows.Checkout`) and stores that name with each run. Renaming or moving the type would leave its runs with a name that nothing answers to, so give a workflow you might move a `WorkflowName` method. To send a workflow's jobs to a queue of their own, add a `WorkflowOptions` method too: -->
Laravelは、パッケージパスと型に基づいてワークフローに名前を付け（たとえば`app/workflows.Checkout`）、その名前を各実行とともに保存します。型の名前を変更したり移動したりすると、既存の実行には対応するものがない名前が残るため、移動する可能性があるワークフローには`WorkflowName`メソッドを定義してください。ワークフローのジョブを専用のキューに送るには、`WorkflowOptions`メソッドも追加します:

```go
func (Checkout) WorkflowName() string {
	return "orders.checkout"
}

func (Checkout) WorkflowOptions() workflow.Options {
	return workflow.Options{Queue: "workflows"}
}
```

<!-- A workflow may also have a `Failed` method, which Laravel calls once after the run fails for good, for example to mark the order as failed so your support team sees it: -->
ワークフローには`Failed`メソッドを定義することもできます。Laravelは実行の失敗が確定した後にこのメソッドを一度呼び出します。たとえば、サポートチームが確認できるように注文を失敗としてマークするために使用します:

```go
func (c Checkout) Failed(ctx context.Context, err error) error {
	_, updateErr := db.Table("orders").
		WhereEq("id", c.OrderID).
		Update(ctx, db.Values{"status": "failed"})

	return updateErr
}
```

<!-- Laravel reports an error that `Failed` returns to your [error reporting](errors.md). To act on every run that fails, rather than one workflow's, listen for [`workflow.RunFailed`](#events). -->
Laravelは`Failed`が返したエラーを[error reporting](errors.md)へ報告します。特定のワークフローだけでなく、失敗したすべての実行に対応するには、[`workflow.RunFailed`](#events)をリッスンしてください。

<a name="starting-runs"></a>
<!-- ## Starting runs -->
## Starting runs

<!-- To start a run, pass the workflow to `workflow.Start`, as you'd dispatch a job. `Start` saves the run, queues its first advance, and returns the run's ID: -->
実行を開始するには、ジョブをディスパッチするように、`workflow.Start`にワークフローを渡してください。`Start`は実行を保存し、最初の進行をキューに投入して、実行IDを返します。

```go
package registration

import (
	"go.laravel.com/web"
	"go.laravel.com/workflow"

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
実行のジョブを特定のキュー接続やキューに送ったり、開始を遅らせたりできます。開始時に選択した接続とキューは、実行のライフタイム全体に適用されます。

```go
id, err := workflow.OnConnection("redis").
	OnQueue("workflows").
	Delay(time.Hour).
	Start(r, workflows.OnboardUser{UserID: user.ID})
```

<!-- To start the run at a set time, like when a team's trial ends, use `DelayUntil`: -->
チームのトライアル終了時など、指定した時刻に実行を開始するには、`DelayUntil`を使用します:

```go
id, err := workflow.DelayUntil(team.TrialEndsAt).
	Start(r, workflows.ConvertTrial{TeamID: team.ID})
```

<!-- A run started inside `db.Transaction` waits for the transaction to commit, and doesn't start at all if it rolls back, as [dispatching a job](queues.md#jobs-and-database-transactions) does. Laravel also keeps the request's [context values](context.md#adding-to-the-context), like the active tenant, and restores them on every advance of the run. -->
`db.Transaction`内で開始された実行は、[dispatching a job](queues.md#jobs-and-database-transactions)と同様に、トランザクションがコミットされるまで待機し、ロールバックされた場合はまったく開始されません。Laravelは、アクティブなテナントなど、リクエストの[context values](context.md#adding-to-the-context)も保持し、実行を進めるたびに復元します。

<a name="starting-a-run-once"></a>
<!-- ### Starting a run once -->
### Starting a run once

<!-- A form submitted twice, or a webhook delivered twice, could start the same workflow twice. To prevent a second run, start it with `workflow.StartOnce` and a key. If an unfinished run already holds the key, `StartOnce` saves nothing and returns that run: -->
フォームの二重送信やWebhookの二重配信によって、同じワークフローが2回開始されることがあります。2つ目の実行を防ぐには、キーを指定して`workflow.StartOnce`で開始してください。未完了の実行がすでにキーを保持している場合、`StartOnce`は何も保存せず、その実行を返します。

```go
func Submit(r *web.Request) *web.Response {
	expenseID, err := r.PathInt("expense")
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
`started.Outcome`は`workflow.StartedNew`または`workflow.StartedExisting`で、`started.ID`は新しい実行、またはキーを保持する実行のIDです。実行は完了、失敗、キャンセルでキーを解放するため、却下された経費を再申請すると、新しい実行が開始されます。`db.Transaction`内では、`StartOnce`は`workflow.StartedOnCommit`を返し、コミット時にキーを確認します。

<a name="attributes"></a>
<!-- ### Attributes -->
### Attributes

<!-- Attributes are short labels on a run, like its tenant or the stage it's in. You may select runs by their attributes with `workflow:list --attribute`, and read them in `workflow:show` and `RunInfo.Attributes`. To give a run attributes when it starts, use `workflow.Attribute`: -->
属性は、テナントや現在のステージなど、実行に付ける短いラベルです。`workflow:list --attribute` で属性に基づいて実行を選択し、`workflow:show` と `RunInfo.Attributes` で属性を読み取ることができます。実行の開始時に属性を付けるには、`workflow.Attribute` を使用します:

```go
id, err := workflow.Attribute("tenant", "acme").
	Attribute("plan", "pro").
	Start(r, workflows.OnboardUser{UserID: user.ID})
```

<!-- You may also change a run's attributes as it progresses, so the people running your application can see what stage a run is in without reading its steps. Setting an attribute again replaces its value: -->
進行に合わせて実行の属性を変更することもできます。運用担当者は、ステップを調べずに現在の段階を確認できます。属性を再設定すると、その値を置き換えます。

```go
if _, err := run.Step("charge card", c.chargeCard); err != nil {
	return err
}
run.SetAttribute("phase", "shipping")
```

<!-- Laravel saves the attributes whenever an advance ends, by sleeping, waiting, completing, or failing. Keep attribute values short and free of sensitive data, since they stay with the run for as long as you keep it. -->
Laravelは、スリープ、待機、完了、失敗で1回の進行が終わるたびに属性を保存します。属性は実行を保持する間ずっと残るため、短くし、機密データを含めないでください。

<a name="deleting-a-runs-data"></a>
<!-- ### Deleting a run's data -->
### Deleting a run's data

<!-- A run keeps its input, its steps' outputs, and its own output until `workflow:prune` deletes it. For a workflow that handles sensitive data, such as bank details, start the run with `PurgeWhenFinished`, which deletes that data as soon as the run completes, fails, or is cancelled: -->
実行は`workflow:prune`で削除されるまで、入力、ステップの出力、自身の出力を保持します。銀行情報などの機密データを扱うワークフローは、`PurgeWhenFinished`を指定して開始してください。実行が完了、失敗、キャンセルされると、すぐにデータを削除します。

```go
id, err := workflow.PurgeWhenFinished().
	Start(r, workflows.VerifyBankAccount{AccountID: account.ID})
```

<!-- The run keeps its ID, status, attributes, and the names and times of its steps, so `workflow:list` and `workflow:show` still show it, with `<data deleted>` in place of its input. Its `RunInfo.Purged` is `true` and its `Output` is empty, so save any output you need from inside a step. A purged run that failed can't be retried. -->
実行のID、ステータス、属性、ステップ名と時刻は保持されるため、`workflow:list`と`workflow:show`には、入力の代わりに`<data deleted>`を表示しながら実行が残ります。`RunInfo.Purged`は`true`で、`Output`は空になるため、必要な出力はステップ内で保存してください。データを消去した失敗済み実行は再試行できません。

<a name="steps"></a>
<!-- ## Steps -->
## Steps

<!-- `run.Step` runs a function once and saves what it returns under the step's name. On later advances, `Step` returns the saved value without calling the function again. The function receives a `ctx` of its own and returns a value and an error, so it may be a method of the workflow or an inline function: -->
`run.Step`は関数を一度実行し、戻り値をステップ名の下に保存します。その後の進行では、`Step`は関数を再び呼ばず、保存済みの値を返します。関数は独自の`ctx`を受け取り、値とエラーを返すため、ワークフローのメソッドやインライン関数を使用できます。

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

<!-- The value goes through JSON on every advance, the first one included, so return a type that survives encoding to JSON and back, like a struct with `json` tags. For a step that returns nothing but an error, use `run.Do`: -->
値は、初回を含め、処理が進むたびに JSON を経由するため、`json` タグを持つ構造体など、JSON へのエンコードとデコードを経ても値が保持される型を返してください。エラー以外を返さないステップには、`run.Do` を使用します:

```go
if err := run.Do("send receipt", c.sendReceipt(receipt)); err != nil {
	return err
}
```

<!-- Step names identify the saved results across advances, show in `workflow:show`, and let tests replace a step's output. Each name must be unique within a run, so include an index or a key when you call a step in a loop: -->
ステップ名は進行をまたいで保存済みの結果を識別し、`workflow:show`に表示され、テストで出力を置き換えるためにも使われます。各名前は実行内で一意でなければならないため、ループでステップを呼ぶ場合はインデックスやキーを含めてください。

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
Laravelは失敗したステップをデフォルトで最大3回試行します。2回目の前には10秒、3回目の前には1分待ち、パニックも失敗した試行として数えます。試行回数、バックオフ、1回の試行の実行可能時間を変更できます。

```go
receipt, err := run.Step("charge card", c.chargeCard,
	workflow.Tries(5),
	workflow.Backoff(10*time.Second, time.Minute, 10*time.Minute),
	workflow.Timeout(30*time.Second),
)
```

<!-- The run suspends during each backoff, so no worker is held while it waits. When the backoff runs out of waits, the last one repeats. A try that outlives its timeout fails, and its `ctx` ends. -->
各バックオフ中は実行が中断されるため、待機のためにワーカーを占有しません。バックオフの待ち時間を使い切ると、最後の時間を繰り返します。タイムアウトを超えた試行は失敗し、その`ctx`は終了します。

<!-- Some services tell you when to try again, such as an API whose `429` response has a `Retry-After` header. To wait that long in place of the step's backoff, return the error through `workflow.RetryAfter`, or `workflow.RetryAt` with a time. The try still counts toward the step's tries: -->
`429`レスポンスに`Retry-After`ヘッダーを付けるAPIなど、再試行する時点を示すサービスがあります。ステップのバックオフの代わりにその期間待つには、`workflow.RetryAfter`を通してエラーを返すか、時刻を指定して`workflow.RetryAt`を使ってください。その試行もステップの試行回数に含まれます。

```go
func (s SyncContacts) syncContacts(ctx context.Context) error {
	res, err := httpclient.Post(ctx, "https://crm.example.com/contacts/sync")
	if err != nil {
		return err
	}
	if wait, ok := res.RetryAfter(ctx); ok {
		return workflow.RetryAfter(wait, errors.New("the CRM is busy"))
	}

	return res.EnsureSuccessful()
}
```

<!-- `res.RetryAfter` reports a wait only for a `429` or `503` response with a `Retry-After` header. Any other failed response fails the try through `EnsureSuccessful`, and the step tries again after its backoff. -->
`res.RetryAfter`が待ち時間を返すのは、`Retry-After`ヘッダー付きの`429`または`503`レスポンスだけです。他の失敗レスポンスは`EnsureSuccessful`で試行を失敗させ、ステップはバックオフ後に再試行します。

<!-- If a worker crashes after a step's work is done but before Laravel saves its result, the step runs again, so make your steps safe to repeat. Inside a step, `workflow.CurrentStep(ctx)` returns the try in progress. Its `Key` combines the run's ID and the step's name, and stays the same across tries, so you may pass it to a payment provider as an idempotency key to keep a retry from charging twice: -->
ステップの処理完了後、Laravelが結果を保存する前にワーカーがクラッシュすると、ステップは再実行されるため、繰り返しても安全にしてください。ステップ内の`workflow.CurrentStep(ctx)`は進行中の試行を返します。その`Key`は実行IDとステップ名を組み合わせ、試行間で変わりません。決済プロバイダーに冪等性キーとして渡せば、再試行による二重請求を防げます。

```go
func (c Checkout) chargeCard(ctx context.Context) (Receipt, error) {
	res, err := httpclient.Header("Idempotency-Key", workflow.CurrentStep(ctx).Key).
		JSON(map[string]int64{"order_id": c.OrderID}).
		EnsureSuccessful().
		Post(ctx, "https://payments.example.com/charges")
	if err != nil {
		return Receipt{}, err
	}

	return res.JSON[Receipt]()
}
```

<!-- `CurrentStep(ctx).Number` is the try's number, starting at 1, which you can check to change what the step does on its last try. -->
`CurrentStep(ctx).Number` は試行の番号で、1 から始まります。この番号を確認することで、最後の試行でステップが行う処理を変更できます。

<a name="permanent-step-failures"></a>
<!-- ### Permanent step failures -->
### Permanent step failures

<!-- Some errors won't go away with another try, like a card that the bank declined. To fail the step at once, return the error through `workflow.Fatal`: -->
銀行に利用を拒否されたカードなど、再試行しても解消しないエラーもあります。ステップを即座に失敗させるには、`workflow.Fatal` を通してエラーを返します:

```go
receipt, err := gateway.Charge(ctx, c.OrderID)
if errors.Is(err, gateway.ErrDeclined) {
	return Receipt{}, workflow.Fatal(err)
}
```

<!-- When a step runs out of tries or returns a `Fatal` error, `Step` returns a `*workflow.StepFailedError`, which holds the step's name and its last error. Returning it from `Handle` fails the run. On every later advance, the step returns the same error, so code that checks it takes the same branch each time. -->
ステップが試行回数を使い切るか`Fatal`エラーを返すと、`Step`はステップ名と最後のエラーを持つ`*workflow.StepFailedError`を返します。`Handle`からこれを返すと実行が失敗します。その後の進行でも同じエラーを返すため、エラーを確認するコードは毎回同じ分岐を通ります。

<!-- That lets you write compensating steps in plain Go. For example, a travel booking workflow may cancel the flight when booking the hotel fails: -->
これにより、通常のGoコードで補償ステップを書けます。たとえば、旅行予約ワークフローでホテルの予約に失敗した場合、航空便をキャンセルできます。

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
`"cancel flight"`は通常のステップなので、Laravelは`"book flight"`や`"book hotel"`と同じように再試行し、結果を保存します。

<a name="parallel-steps"></a>
<!-- ### Parallel steps -->
### Parallel steps

<!-- `run.Go` runs a step in a goroutine of its own, so several steps run at the same time on the current worker. It returns a task, and the task's `Wait` returns what the step returned: -->
`run.Go`は独自のgoroutineでステップを実行するため、現在のワーカー上で複数のステップを同時に実行できます。タスクを返し、その`Wait`がステップの戻り値を返します。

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
次の操作の前に、すべてのタスクを待ってください。あるタスクのステップが再試行まで待つ必要がある場合、他のタスクの終了後に実行が中断され、それらの結果は次の進行のために保持されます。

<!-- To spread work across many queue workers and wait for all of it, dispatch a [job batch](queues.md#job-batches) inside a step, and wait for a token that the batch's `Then` callback [resumes](#waiting-and-resuming). Laravel runs the callback as a queued job, so list its type in `jobs.All`: -->
複数のキューワーカーに処理を分散してすべてを待つには、ステップ内で[job batch](queues.md#job-batches)をディスパッチし、バッチの`Then`コールバックが[resumes](#waiting-and-resuming)するトークンを待ってください。Laravelはコールバックをキュージョブとして実行するため、その型を`jobs.All`に登録してください。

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
		chunks := make([]jobs.ImportCSV, len(i.Chunks))
		for n, rows := range i.Chunks {
			chunks[n] = jobs.ImportCSV{Rows: rows}
		}
		_, err := queue.NewBatch(chunks).
			Then(jobs.ImportFinished{Token: token}).
			Dispatch(ctx)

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
`Handle`は進行のたびに先頭から実行されるため、同じ地点に達するたびに同じ経路を通る必要があります。Laravelは可能な範囲を検査し、違反したルールを示すエラーで実行を失敗させます。

<!--
- **Do all I/O inside steps.** A query or an HTTP call outside a step may return something different on the next advance.
- **Branch only on the workflow's fields and on what steps, sleeps, and waits returned.** Read the time and random values inside steps. `run.ID()` and `run.StartedAt()` return the same values on every advance, so you may use them anywhere.
- **Give each step and sleep its own name, and wait for each token once.** Reusing a step's name or a wait's token fails the run, as does reading one token's inbox through two inboxes.
- **Run steps in goroutines only through `run.Go`, and wait for each task before you sleep or generate a token.** An unnamed sleep or a `run.NewToken` call while a task is outstanding fails the run, since its number could change on the next advance.
-->
- **すべての I/O をステップ内で行ってください。** ステップ外のクエリや HTTP 呼び出しは、次に処理が進むときに異なる結果を返す可能性があります。
- **分岐には、ワークフローのフィールドと、ステップ、スリープ、待機が返した値だけを使用してください。** 時刻や乱数の値はステップ内で読み取ってください。`run.ID()` と `run.StartedAt()` は処理が進むたびに同じ値を返すため、どこでも使用できます。
- **各ステップとスリープに固有の名前を付け、各トークンに対する待機は一度だけ行ってください。** ステップの名前や待機のトークンを再利用すると、実行が失敗します。1 つのトークンの受信箱を 2 つの受信箱を通じて読み取った場合も同様です。
- **goroutine 内でステップを実行する場合は必ず `run.Go` を使用し、スリープやトークンの生成の前に各タスクの完了を待ってください。** 未完了のタスクがある間に名前のないスリープや `run.NewToken` の呼び出しを行うと、次に処理が進むときにその番号が変わる可能性があるため、実行が失敗します。

<!-- When an operation suspends the run, it doesn't return, and code after it doesn't run in that advance. Deferred functions in `Handle` still run, so don't defer work that should happen once, like sending an email. -->
操作によって実行が中断されると、その操作は戻らず、その回の処理では後続のコードも実行されません。`Handle` 内で defer に指定した関数は引き続き実行されるため、メールの送信など、一度だけ行うべき処理を defer に指定しないでください。

<a name="changing-a-workflow-with-runs-in-flight"></a>
<!-- ### Changing a workflow with runs in flight -->
### Changing a workflow with runs in flight

<!-- Workflows sleep and wait for days, so you'll often deploy a change to a workflow while some of its runs are in flight. When a sleeping run wakes, the worker runs your new `Handle`, and matches each step against the steps the run saved, by name. Adding and removing steps is safe, but renaming a step or changing what it returns needs care: -->
ワークフローは数日間スリープしたり待機したりするため、実行が進行中のまま変更をデプロイすることがよくあります。スリープ中の実行が再開すると、ワーカーは新しい`Handle`を実行し、名前で各ステップを保存済みのステップと照合します。追加や削除は安全ですが、名前や戻り値を変更する場合は注意が必要です。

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
一定期間実行を中断するには`run.Sleep`を、指定時刻まで中断するには`run.SleepUntil`を呼び出してください。Laravelは到達順にスリープに番号を付けるため、`workflow:show`には`sleep 1`、`sleep 2`などと表示されます。代わりに`workflow.Named`で名前を付けることもできます。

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
スリープは遅延キュージョブなので、ジョブを遅延できるキュー接続が必要です。SQS FIFOキューは対応していません。`sync`接続はディスパッチ時に各ジョブを実行するため、テストまたは`workflow:recover`が進めるまで、実行は最初のスリープで停止します。

<a name="waiting-and-resuming"></a>
<!-- ## Waiting and resuming -->
## Waiting and resuming

<!-- Some workflows wait for a person or another service, such as a manager who approves an expense. `run.WaitFor` suspends the run until another part of your application gives the run's token a value with `workflow.Resume`. For example, this workflow waits for a manager's decision: -->
経費を承認する管理者など、人や別のサービスを待つワークフローもあります。`run.WaitFor`は、アプリケーションの別の部分が`workflow.Resume`で実行のトークンに値を渡すまで実行を中断します。たとえば、次のワークフローは管理者の判断を待ちます。

```go
// workflows/approve_expense.go
package workflows

import (
	"fmt"

	"go.laravel.com/workflow"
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

<!-- When the run reaches `WaitFor`, it claims `expenses.42.decision` and owns the token until the run completes, fails, or is cancelled. In this example, the email to the manager links to a route whose handler resumes the run: -->
実行が`WaitFor`に到達すると、`expenses.42.decision`を確保し、完了、失敗、キャンセルまでトークンを所有します。この例では、管理者へのメールは、実行を再開するハンドラーのルートにリンクします。

```go
func Approve(r *web.Request) *web.Response {
	token := workflow.Token[workflows.Decision](
		"expenses." + r.PathValue("expense") + ".decision",
	)
	resumed, err := workflow.Resume(r, token, workflows.Approved)
	if err != nil {
		return web.Fail(err)
	}
	if resumed == workflow.ResumeNotFound {
		return web.Redirect("/expenses").With(
			"status",
			"This expense was already decided.",
		)
	}

	return web.Redirect("/expenses")
}
```

<!-- `workflow.Resume` returns `workflow.ResumeDelivered` when an unfinished run owns the token and receives the value. When no unfinished run owns the token, Laravel stores nothing and returns `workflow.ResumeNotFound`, so a second click on an expense that was already decided cannot affect a later run. Inside `db.Transaction`, `Resume` waits for the transaction to commit and returns `workflow.ResumeOnCommit`. -->
`workflow.Resume`は、未完了の実行がトークンを所有して値を受け取ると`workflow.ResumeDelivered`を返します。所有する未完了の実行がなければ、何も保存せず`workflow.ResumeNotFound`を返すため、決定済みの経費を再クリックしても後の実行に影響しません。`db.Transaction`内では、`Resume`はコミットを待ち、`workflow.ResumeOnCommit`を返します。

<!-- A token is an identifier, not a secret. Anyone who can reach the route can resume the run, so protect the route with a [policy](authorization.md) (for example, checking that the signed-in user manages the expense) or a [signed URL](urls.md#signed-urls). -->
トークンは識別子であり、秘密情報ではありません。ルートにアクセスできる人なら誰でも実行を再開できるため、[policy](authorization.md)（たとえば、ログインしているユーザーがその経費を管理しているかを確認する）または[signed URL](urls.md#signed-urls)でルートを保護してください。

<!-- A token like `expenses.42.decision` targets whichever unfinished run currently owns it, so an approval page left open in an old tab could still decide a newer run. If a page should only resume the run that rendered it, include the run's ID in the token and pass that token in the page's form or link (a [resume URL](#resume-urls) carries its token automatically): -->
`expenses.42.decision`のようなトークンは、現在そのトークンを所有している未完了の実行を対象とするため、古いタブで開いたままの承認ページから、新しい実行に対する判断を確定できてしまう可能性があります。ページをレンダリングした実行だけをそのページから再開できるようにするには、トークンに実行のIDを含め、そのトークンをページのフォームまたはリンクで渡してください（[resume URL](#resume-urls)にはトークンが自動的に含まれます）。

```go
token := workflow.Token[Decision](
	fmt.Sprintf("expenses.%d.decision.%s", a.ExpenseID, run.ID()),
)
decision, err := run.WaitFor(token)
```

<!-- Only one unfinished run may own a token at a time. If a second run waits for a token that another unfinished run already owns, the second run fails with an error naming the owner. Include the record's ID in your tokens, and use [`StartOnce`](#starting-a-run-once) when a record should have at most one unfinished run at a time. -->
1つのトークンを同時に所有できる未完了の実行は1つだけです。別の未完了の実行が所有するトークンを2つ目の実行が待つと、所有者を示すエラーで2つ目が失敗します。トークンにはレコードIDを含めてください。レコードごとに未完了の実行を同時に最大1つにするには、[`StartOnce`](#starting-a-run-once)を使用してください。

<!-- To stop waiting after a while, use `run.WaitWithin` with a timeout. It reports `false` when the time passes before a resume arrives: -->
一定時間後に待機を終了するには、タイムアウトを指定して`run.WaitWithin`を使用してください。再開要求の到着前に時間が経過すると、`false`を返します。

```go
decision, decided, err := run.WaitWithin(token, 3*24*time.Hour)
if err != nil {
	return err
}
if !decided {
	return run.Do("escalate", a.escalate)
}
```

<!-- To inspect the run waiting for a token before resuming it (for example, to read its attributes), call `workflow.WaitingFor`. It reports `false` when no run is currently waiting for the token, including a run that has [claimed](#early-resumes) the token but has not reached its wait yet: -->
トークンを待機している実行を再開する前に調べるには（たとえば、その属性を読み取るために）、`workflow.WaitingFor`を呼び出します。トークンを[claimed](#early-resumes)したものの、まだ待機に到達していない実行も含め、現在そのトークンを待機している実行がない場合は、`false`を返します。

```go
run, found, err := workflow.WaitingFor(r, token)
if err != nil {
	return web.Fail(err)
}
if !found {
	return web.Abort(http.StatusNotFound)
}
// Check run.Attributes before resuming...
```

<a name="early-resumes"></a>
<!-- ### Early resumes -->
### Early resumes

<!-- Sometimes a resume arrives before the run reaches its wait. For example, a step might ask a payment provider to charge a card, and the provider's webhook might reach your application before the step finishes and the run reaches `WaitFor`. Because no run owns the token yet, `workflow.Resume` returns `workflow.ResumeNotFound`. -->
実行が待機に達する前に再開要求が届く場合があります。たとえば、ステップが決済プロバイダーにカードへの請求を依頼すると、ステップが終わって`WaitFor`に達する前にWebhookが届くことがあります。まだトークンを所有する実行がないため、`workflow.Resume`は`workflow.ResumeNotFound`を返します。

<!-- To capture early resumes, claim the token when you start the run with `workflow.ClaimToken`. The run owns the token immediately, and any values sent before it reaches `WaitFor` are queued in arrival order: -->
早く届く再開要求を受け取るには、実行の開始時に`workflow.ClaimToken`でトークンを確保してください。実行は即座にトークンを所有し、`WaitFor`に達する前に送信された値は到着順にキューに蓄積されます。

```go
id, err := workflow.ClaimToken(workflows.ChargedFor(order.ID)).
	Start(r, workflows.ChargeOrder{OrderID: order.ID})
```

<!-- Starting the run fails with a `*workflow.TokenOwnedError` if another unfinished run already owns the token. You may chain `ClaimToken` for each token the run will wait on. -->
別の未完了の実行がすでにトークンを所有する場合、開始は`*workflow.TokenOwnedError`で失敗します。待機する各トークンに対して`ClaimToken`をチェーンできます。

<!-- If you do not know the token when the run starts, respond to the webhook with a non-`2xx` status when `workflow.Resume` returns `workflow.ResumeNotFound` so the provider retries once the run is waiting. [Webhook URLs](#webhook-urls) return `404 Not Found` automatically; in your own route, check the outcome: -->
開始時にトークンがわからない場合は、`workflow.Resume`が`workflow.ResumeNotFound`を返したとき、`2xx`以外のステータスでWebhookに応答してください。実行が待機状態になってから、プロバイダーが再試行できます。[Webhook URLs](#webhook-urls)は自動で`404 Not Found`を返します。独自ルートでは結果を確認してください。

```go
func Charged(r *web.Request) *web.Response {
	charge, err := r.JSON[workflows.Charge]()
	if err != nil {
		return web.Fail(err)
	}
	orderID, err := r.PathInt("order")
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	resumed, err := workflow.Resume(r, workflows.ChargedFor(orderID), charge)
	if err != nil {
		return web.Fail(err)
	}
	if resumed == workflow.ResumeNotFound {
		return web.Abort(http.StatusNotFound)
	}

	return web.NoContent().WithStatus(http.StatusAccepted)
}
```

<a name="typed-tokens"></a>
<!-- ### Typed tokens -->
### Typed tokens

<!-- A `workflow.Token[T]` is a string that also names the type of its value. The workflow and the handler that resumes it share one token, so the compiler checks that the handler sends a `Decision`, and nothing fails when the run decodes the value. Define a function that returns the token, and call it from both sides: -->
`workflow.Token[T]`は、値の型も指定する文字列です。ワークフローと再開するハンドラーが1つのトークンを共有するため、コンパイラはハンドラーが`Decision`を送ることを確認し、実行が値をデコードする際の失敗を防ぎます。トークンを返す関数を定義し、両側から呼び出してください。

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
トークンは文字列なので、モデルやワークフローの構造体で保持できます。

<!-- When no code of yours needs to know the token (for example, for a wait that only a [resume URL](#resume-urls) reaches), `run.NewToken` generates one from the run's ID: -->
自分のコードでトークンを知る必要がない場合（たとえば、[resume URL](#resume-urls)からしか到達しない待機の場合）、`run.NewToken`で実行のIDからトークンを生成できます。

```go
decision := run.NewToken[Decision]()
```

<a name="resume-urls"></a>
<!-- ### Resume URLs -->
### Resume URLs

<!-- When a route exists only to resume a workflow, like the `Approve` handler above, Laravel can make signed URLs that resume the run for you. -->
上記の`Approve`ハンドラーのように、ワークフローを再開するためだけにルートが存在する場合、Laravelは実行を再開する署名付きURLを生成できます。

<!-- `workflow.ResumeURL` returns a signed link that resumes the run with a fixed value, like an "Approve" button in an email. Build the URL inside the step that sends the email: -->
`workflow.ResumeURL`は、メール内の「承認」ボタンのように、固定の値で実行を再開する署名付きリンクを返します。メールを送信するステップ内でURLを構築してください。

```go
token := DecisionFor(a.ExpenseID)

if err := run.Do("email the manager", func(ctx context.Context) error {
	approve, err := workflow.ResumeURL(
		ctx,
		token,
		Approved,
		workflow.Expires(3*24*time.Hour),
	)
	if err != nil {
		return err
	}

	return mail.To(mail.Addr(a.ManagerEmail)).Send(ctx, mails.ApproveExpense{ApproveURL: approve})
}); err != nil {
	return err
}
decision, err := run.WaitFor(token)
```

<!-- The URL answers `GET` and `POST` requests with `202 Accepted`, or `404 Not Found` when no unfinished run owns the token. `HEAD` requests resume nothing so link checkers cannot approve the expense, and requests with an invalid or expired signature receive `403`. -->
URLは`GET`と`POST`に`202 Accepted`で応答し、トークンを所有する未完了の実行がなければ`404 Not Found`を返します。`HEAD`は何も再開しないため、リンクチェッカーは経費を承認できません。無効または期限切れの署名を持つリクエストには`403`を返します。

<a name="webhook-urls"></a>
<!-- #### Webhook URLs -->
#### Webhook URLs

<!-- `workflow.WebhookURL` returns a signed URL that another service may POST JSON to, and the run takes the request's body as its value. For example, this step sends a receipt to a scanning service with a callback URL, and the workflow waits for the scanner to POST back the receipt's total: -->
`workflow.WebhookURL`は、別のサービスがJSONをPOSTできる署名付きURLを返し、実行はリクエスト本文を値として受け取ります。たとえば、次のステップは領収書をコールバックURLとともにスキャンサービスへ送り、ワークフローはスキャナーが合計額をPOSTして返すまで待ちます。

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
	_, err = httpclient.JSON(map[string]string{
		"receipt_url":  a.ReceiptURL,
		"callback_url": callback,
	}).
		EnsureSuccessful().
		Post(ctx, "https://scanner.example.com/scans")

	return err
}); err != nil {
	return err
}
scan, err := run.WaitFor(token)
```

<!-- A request whose body isn't JSON gets a `400`, and the run keeps waiting. The run decodes the body as the token's type on its next advance, and fails if the body doesn't decode. -->
本文がJSONではないリクエストには`400`を返し、実行は待機を続けます。次の進行で本文をトークンの型にデコードし、デコードできなければ実行が失敗します。

<a name="customizing-the-resume-response"></a>
<!-- #### Customizing the response -->
#### Customizing the response

<!-- To answer with a page of your own in place of the `202 Accepted` (for example, a "Thanks, the expense is approved" view), point the URL at one of your routes with `workflow.Through`, and give the route's parameters as names and values. The route's handler resumes the run with `workflow.Accept`, which checks the signature and returns the value: -->
`202 Accepted`の代わりに独自のページ（たとえば、「ありがとうございます。経費が承認されました」というビュー）を返すには、`workflow.Through`でURLの参照先を自分のルートのいずれかに設定し、ルートのパラメーターを名前と値で指定します。ルートのハンドラーは`workflow.Accept`で実行を再開します。これは署名を検証し、値を返します。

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
		"alreadyDecided": resume.Outcome == workflow.ResumeNotFound,
	})
}
```

<!-- `Accept` returns an error that responds with `403` when the signature is invalid or expired, so `web.Fail` sends the right response. `resume.Outcome` is `workflow.ResumeNotFound` when no unfinished run owns the token, for example when a manager clicks the link again after the run finished. Route middleware run before the handler, so placing `Authenticate` on the route ensures only a signed-in user can resume the run. -->
`Accept` は、署名が無効または期限切れの場合に `403` で応答するエラーを返すため、`web.Fail` が適切なレスポンスを送信します。トークンを所有する未完了の実行がない場合、`resume.Outcome` は `workflow.ResumeNotFound` になります。たとえば、実行が完了した後にマネージャーが再びリンクをクリックした場合がこれに該当します。ルートのミドルウェアはハンドラーより先に実行されるため、ルートに `Authenticate` を配置すると、サインイン済みのユーザーだけが実行を再開できます。

<!-- The signature proves only that your application made the URL, not who opened it, so anyone with the link can resume the run, including an email provider's link scanner. For a sensitive approval, put the route behind `Authenticate`, or link to a page whose form calls `workflow.Resume`. -->
署名が証明するのは、その URL をアプリケーションが作成したことだけであり、誰が開いたかではありません。そのため、メールプロバイダーのリンクスキャナーも含め、リンクを持つ誰もが実行を再開できます。慎重な扱いが必要な承認では、ルートを `Authenticate` で保護するか、フォームから `workflow.Resume` を呼び出すページにリンクしてください。

<a name="inboxes"></a>
<!-- ### Inboxes -->
### Inboxes

<!-- `run.WaitFor` waits for one value. To receive many values over time, such as votes or replies, open an inbox for the token with `run.Inbox`. Each call to the inbox's `Next` suspends the run until the next value arrives, and returns the values in the order they arrived. -->
`run.WaitFor`は1つの値を待ちます。投票や返信など、時間をかけて複数の値を受け取るには、`run.Inbox`でトークンの受信箱を開いてください。`Next`を呼ぶたびに次の値が届くまで実行が中断され、到着順に値を返します。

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

<!-- Each vote reaches the inbox through `workflow.Resume` with the inbox's token, as a single wait's value does. The loop ends when your code returns, or when five days pass and `NextWithin` reports `false`. -->
各投票は、単一の待機に値を渡す場合と同様、受信箱のトークンを指定した`workflow.Resume`で届きます。コードがreturnするか、5日が経過して`NextWithin`が`false`を返すとループが終了します。

<!-- Laravel records a read that timed out, so every later advance leaves the loop at the same read, even when a vote arrives afterward. A late vote isn't lost. The timeout applies only to that read, so a later `NextWithin` on the same inbox returns the vote at once. -->
Laravel はタイムアウトした読み取りを記録するため、その後に投票が届いた場合でも、以降の処理の進行では毎回同じ読み取りの箇所でループを抜けます。遅れて届いた投票が失われることはありません。タイムアウトはその読み取りだけに適用されるため、後で同じインボックスに対して `NextWithin` を呼び出すと、その投票が即座に返されます。

<!-- You may also build [resume and webhook URLs](#resume-urls) for an inbox's token, like "Approve" and "Reject" links in each approver's email: -->
各承認者のメールに含める「承認」や「却下」のリンクのように、インボックスのトークンに対して [resume and webhook URLs](#resume-urls) を作成することもできます:

```go
approve, err := workflow.ResumeURL(
	ctx,
	VotesFor(a.ExpenseID),
	Vote{ApproverID: approver.ID, Approve: true},
)
```

<!-- Every request to the URL adds another value to the inbox, so an approver who clicks the link twice votes twice. Count distinct approvers rather than values, as the `approvers` map above does. -->
URLへのリクエストごとに値が追加されるため、リンクを2回クリックすると2回投票されます。上の`approvers`マップのように、値ではなく異なる承認者の数を数えてください。

<!-- The first `Next` or `NextWithin` claims the token for the run, like `WaitFor`, and the inbox then receives every value sent to the token, including values that arrive while the run is executing a step. To capture values sent before the first read, [claim the token when starting the run](#early-resumes). A run may read an inbox at most 1,000 times, so hand a longer conversation to a new run. -->
最初の`Next`または`NextWithin`は、`WaitFor`と同様に実行のためにトークンを確保します。その後、ステップ実行中に届くものも含め、トークンに送られたすべての値を受信します。最初の読み取り前に送られた値も受け取るには、[claim the token when starting the run](#early-resumes)を使用してください。1つの実行が受信箱を読み取れるのは最大1,000回なので、それより長い会話は新しい実行に引き継いでください。

<a name="inspecting-and-cancelling-runs"></a>
<!-- ## Inspecting and cancelling runs -->
## Inspecting and cancelling runs

<!-- `workflow.Find` returns a run's status, its steps, and its output or error. `workflow.RunInfo` encodes as JSON, so a handler may return it for a progress page: -->
`workflow.Find`は実行のステータス、ステップ、出力またはエラーを返します。`workflow.RunInfo`はJSONにエンコードできるため、ハンドラーから進捗ページ向けに返せます。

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
`RunInfo`には、実行の`Status`、試行回数と時間を持つ`Steps`、JSON形式の`Output`、`Error`、`Attributes`があります。`WaitingFor`メソッドは待機中のトークンを返し、待機の`StepInfo.TimedOut`はタイムアウトした待機と再開要求で応答された待機を区別します。

<!-- You may use `workflow.Runs` to read all recent runs, newest first. By default, Laravel returns up to 50 matches. Set `Limit` to request more or fewer runs. For example, this handler returns the last ten failed checkouts for a tenant: -->
`workflow.Runs`を使用すると、最近のすべての実行を新しい順に取得できます。デフォルトでは、Laravelは一致する実行を最大50件返します。`Limit`を設定すると、取得する実行数を増減できます。たとえば、次のハンドラはテナントの失敗したチェックアウトのうち、直近の10件を返します。

```go
func FailedCheckouts(r *web.Request) *web.Response {
	runs, err := workflow.Runs(r, workflow.Filter{
		Workflow:   "orders.checkout",
		Status:     workflow.Failed,
		Attributes: map[string]string{"tenant": "acme"},
		Limit:      10,
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(runs)
}
```

<!-- Each `workflow.RunSummary` includes the run's ID, workflow name, status, attributes, and timestamps. Pass its ID to `workflow.Find` when you need the details. -->
各`workflow.RunSummary`には、実行のID、ワークフロー名、ステータス、属性、タイムスタンプが含まれます。詳細が必要な場合は、そのIDを`workflow.Find`に渡します。

<!-- To stop a run, call `workflow.Cancel`, which `workflow:cancel` calls too. A step that's running finishes, and no step starts after it. Laravel dispatches `workflow.RunCancelled` with the reason you give, which also shows in `workflow:show` and `RunInfo.Error`: -->
実行を停止するには、`workflow:cancel`も使用する`workflow.Cancel`を呼び出してください。実行中のステップは完了しますが、それ以降は開始されません。Laravelは指定した理由とともに`workflow.RunCancelled`をディスパッチし、理由は`workflow:show`と`RunInfo.Error`にも表示されます。

```go
cancelled, err := workflow.Cancel(ctx, id, "the customer closed their account")
```

<!-- `Cancel` reports `false` when the run doesn't exist or has already ended. -->
`Cancel` は、実行が存在しないか、すでに終了している場合に `false` を返します。

<!-- If a run failed during a service outage, you can retry it once the service recovers. `workflow.Retry` queues the run again, reuses the results of completed steps, and resets the attempt count for failed steps: -->
サービスの停止中に実行が失敗した場合は、サービスの復旧後に再試行できます。`workflow.Retry`は実行を再びキューに入れ、完了したステップの結果を再利用し、失敗したステップの試行回数をリセットします。

```go
func Retry(r *web.Request) *web.Response {
	retried, err := workflow.Retry(r, workflow.RunID(r.PathValue("run")))
	if err != nil {
		return web.Fail(err)
	}
	if !retried {
		return web.Abort(http.StatusConflict)
	}

	return web.NoContent()
}
```

<!-- `Retry` returns `false` if the run doesn't exist, hasn't failed, or Laravel has purged its data. -->
実行が存在しない場合、失敗していない場合、またはLaravelがそのデータを削除した場合、`Retry`は`false`を返します。

<!-- You may keep a run's ID on a model to find or cancel the run later, like each user's onboarding run. Add a nullable `onboarding_run_id` column in a migration, as a `uuid` column or a string of 36 characters, then add a `*workflow.RunID` field to your model: -->
各ユーザーのオンボーディングの実行など、後で実行を検索またはキャンセルできるように、実行の ID をモデルに保持できます。マイグレーションで、NULL を許容する `onboarding_run_id` カラムを `uuid` 型のカラムまたは 36 文字の文字列として追加し、モデルに `*workflow.RunID` フィールドを追加してください:

```go
type User struct {
	ID              int64           `db:"id"`
	OnboardingRunID *workflow.RunID `db:"onboarding_run_id"`
}
```

<!-- Save the ID when you start the run, and read it back when you need the run: -->
実行開始時にIDを保存し、必要なときに読み取ってください。

```go
// When starting the workflow...
id, err := workflow.Start(r, workflows.OnboardUser{UserID: user.ID})
if err != nil {
	return web.Fail(err)
}
if err := model.Update(r, user, db.Values{"onboarding_run_id": id}); err != nil {
	return web.Fail(err)
}

// Later, when inspecting or cancelling the run...
if user.OnboardingRunID != nil {
	run, found, err := workflow.Find(r, *user.OnboardingRunID)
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
| `workflow:recover` | Queues runs whose start, sleep, timeout, or retry was due at least 15 minutes ago, and resumed runs that haven't continued. |
| `workflow:prune` | Deletes runs that finished more than 24 hours ago, with their steps and resume values. Change the age with `--hours 72`. |
-->
| コマンド | 説明 |
| --- | --- |
| `workflow:list` | 実行を新しい順に一覧表示します。`--status failed`、`--name orders.checkout`、`--attribute tenant=acme`で対象を選択します。 |
| `workflow:show ID` | 実行の入力、ステータス、属性、出力またはエラーと、各ステップの試行回数、時間、エラーを表示します。 |
| `workflow:retry ID` | 失敗した実行を、失敗したステップから続行します。それ以前のステップの結果は保持され、失敗したステップの試行回数は元に戻ります。 |
| `workflow:cancel ID` | 未完了の実行をキャンセルします。理由を指定するには`--reason`を渡します。 |
| `workflow:recover` | 開始、スリープ、タイムアウト、または再試行の予定時刻から15分以上が経過した実行と、再開されたものの続行されていない実行をキューに入れます。 |
| `workflow:prune` | 完了から24時間を超えた実行を、ステップと再開値とともに削除します。経過時間は`--hours 72`で変更します。 |

<!-- Pass `--json` to `workflow:list` or `workflow:show` to print one line of JSON, for scripts and dashboards. -->
スクリプトやダッシュボード向けに1行のJSONを出力するには、`workflow:list`または`workflow:show`に`--json`を渡してください。

<!-- Without IDs, `workflow:cancel` cancels the unfinished runs that `--status`, `--name`, and `--attribute` select, up to `--limit`, which is 50 by default. It asks before it cancels them, unless you pass `--force`: -->
IDなしの`workflow:cancel`は、`--status`、`--name`、`--attribute`で選んだ未完了の実行を、`--limit`までキャンセルします。デフォルトは50です。`--force`を渡さなければ、キャンセル前に確認を求めます。

```shell
laravel workflow:cancel --attribute tenant=acme --reason "the tenant closed their account"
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

<!-- Laravel dispatches [events](events.md) as runs end: `workflow.RunCompleted` when a workflow returns, `workflow.RunFailed` after a run fails for good and its `Failed` method has run, and `workflow.RunCancelled` with its `Reason` when a run is cancelled. Laravel also reports a failed run's error to your [error reporting](errors.md). Listeners receive the [context values](context.md#adding-to-the-context) the run started with (including the active tenant), so their log entries include them: -->
Laravel は実行の終了時に [events](events.md) をディスパッチします。ワークフローがリターンすると `workflow.RunCompleted`、実行の失敗が確定し、その `Failed` メソッドが実行された後に `workflow.RunFailed`、実行がキャンセルされると、その `Reason` とともに `workflow.RunCancelled` をディスパッチします。Laravel は、失敗した実行のエラーを [error reporting](errors.md) にも報告します。リスナーは、実行開始時の [context values](context.md#adding-to-the-context)（アクティブなテナントを含む）を受け取るため、リスナーのログエントリにはそれらが含まれます。

```go
// listeners/log_failed_workflow.go
package listeners

import (
	"context"
	"log/slog"

	"go.laravel.com/workflow"
)

func LogFailedWorkflow(ctx context.Context, e workflow.RunFailed) error {
	slog.ErrorContext(ctx, "A workflow run failed.", "run", e.RunID, "error", e.Err)

	return nil
}
```

<!-- Each advance of a run gets a [tracing](tracing.md) span named after the workflow (like `workflow orders.checkout`), and each try of a step gets a child span (like `step charge card`). The spans record the run's ID, the step's name, and the try's number. A span is marked failed when its advance or try fails. When a request starts or resumes a run, the advance it queues continues the request's trace, so the request and the work it set off appear in the same trace. -->
実行が進行するたびに、ワークフローにちなんだ名前（`workflow orders.checkout` など）の [tracing](tracing.md) スパンが作成され、ステップの試行ごとに子スパン（`step charge card` など）が作成されます。これらのスパンには、実行の ID、ステップ名、試行番号が記録されます。進行処理または試行が失敗すると、そのスパンは失敗としてマークされます。リクエストが実行を開始または再開すると、キューに入れられた進行処理はリクエストのトレースを引き継ぐため、リクエストと、それによって開始された処理が同じトレースに表示されます。

<a name="writing-a-store"></a>
<!-- ## Writing a store -->
## Writing a store

<!-- To store runs in another backend, such as DynamoDB, implement `workflow.Store`. Laravel replays runs, retries steps, encodes values, and dispatches jobs, so your store only persists runs and coordinates four atomic operations: claiming a run's lease with a fresh `workflow.Lease` token, assigning each token to one unfinished run, numbering the values a token's owner keeps, and matching a wait with a resume. Each write during an advance (`Record`, `Wait`, `StopWaiting`, `SetAttributes`, `Renew`, and `Release`) receives that `workflow.Lease` and must return `workflow.ErrLeaseLost` without mutating state if the lease is no longer active. When no unfinished run owns a token, `Resume` stores nothing. The `workflow.Store` documentation describes each method's full contract: -->
DynamoDBなど別のバックエンドに実行を保存するには、`workflow.Store`を実装してください。Laravelは実行の再生、ステップの再試行、値のエンコード、ジョブのディスパッチを行うため、ストアは永続化と4つのアトミック操作だけを調整します。新しい`workflow.Lease`で実行リースを取得し、各トークンを1つの未完了実行に割り当て、所有者が保持する値に番号を付け、待機と再開を照合します。進行中の各書き込み（`Record`、`Wait`、`StopWaiting`、`SetAttributes`、`Renew`、`Release`）はその`workflow.Lease`を受け取り、リースが無効なら状態を変更せず`workflow.ErrLeaseLost`を返す必要があります。所有する未完了実行がなければ、`Resume`は何も保存しません。各メソッドの完全な契約は`workflow.Store`のドキュメントにあります。

```go
package dynamo

import (
	"context"
	"time"

	"go.laravel.com/workflow"
)

type Store struct {
	table string
	// DynamoDB client...
}

func NewStore(table string) *Store {
	return &Store{table: table}
}

func (s *Store) Create(
	ctx context.Context,
	run workflow.NewRun,
) (workflow.RunID, error) {
	// Save the run and claim its tokens unless unique or taken...
	return "", nil
}

func (s *Store) Claim(
	ctx context.Context,
	id workflow.RunID,
	lease time.Duration,
) (workflow.Claim, error) {
	// Acquire the lease with a fresh workflow.Lease and return the run...
	return workflow.Claim{State: workflow.Ended}, nil
}

func (s *Store) Record(
	ctx context.Context,
	id workflow.RunID,
	lease workflow.Lease,
	entry workflow.Entry,
) error {
	// Save the step, sleep, or wait entry while lease is active...
	return nil
}

func (s *Store) Wait(
	ctx context.Context,
	id workflow.RunID,
	lease workflow.Lease,
	token string,
	number int,
) (string, bool, error) {
	// Claim the token, record the wait, or return a value while lease is active...
	return "", false, nil
}

func (s *Store) StopWaiting(
	ctx context.Context,
	id workflow.RunID,
	lease workflow.Lease,
	token string,
) error {
	// Clear the run's wait for the token after a timeout while lease is active...
	return nil
}

func (s *Store) Resume(
	ctx context.Context,
	token, value string,
) (workflow.RunID, bool, error) {
	// Queue the value for the token's owner, or ignore if unowned...
	return "", false, nil
}

func (s *Store) Waiting(
	ctx context.Context,
	token string,
) (workflow.RunID, bool, error) {
	// Return the run currently waiting for the token...
	return "", false, nil
}

func (s *Store) SetAttributes(
	ctx context.Context,
	id workflow.RunID,
	lease workflow.Lease,
	attributes map[string]string,
) error {
	// Replace the run's attributes while lease is active...
	return nil
}

func (s *Store) Renew(
	ctx context.Context,
	id workflow.RunID,
	lease workflow.Lease,
	duration time.Duration,
) error {
	// Extend the run's lease while lease is active...
	return nil
}

func (s *Store) Release(
	ctx context.Context,
	id workflow.RunID,
	lease workflow.Lease,
	outcome workflow.Outcome,
	now time.Time,
) error {
	// Save the outcome, clear the lease, and free tokens while lease is active...
	return nil
}

func (s *Store) Find(
	ctx context.Context,
	id workflow.RunID,
) (workflow.RunRecord, bool, error) {
	// Load the run by ID...
	return workflow.RunRecord{}, false, nil
}

func (s *Store) Entries(
	ctx context.Context,
	id workflow.RunID,
) ([]workflow.Entry, error) {
	// Load the run's entries in order...
	return nil, nil
}

func (s *Store) List(
	ctx context.Context,
	filter workflow.Filter,
) ([]workflow.RunRecord, error) {
	// Return matching runs, newest first...
	return nil, nil
}

func (s *Store) Cancel(
	ctx context.Context,
	id workflow.RunID,
	reason string,
	now time.Time,
) (bool, error) {
	// Cancel an unfinished run and release its unique key and tokens...
	return false, nil
}

func (s *Store) Retry(
	ctx context.Context,
	id workflow.RunID,
	now time.Time,
) (bool, error) {
	// Mark a failed run pending again without its failed entries...
	return false, nil
}

func (s *Store) Overdue(
	ctx context.Context,
	now time.Time,
) ([]workflow.RunRecord, error) {
	// Return runs with an overdue wake-up, lease, or resume...
	return nil, nil
}

func (s *Store) Prune(
	ctx context.Context,
	before time.Time,
) (int64, error) {
	// Delete runs finished before the cutoff, with entries and values...
	return 0, nil
}
```

<!-- `workflowtest.StoreContract` checks a store against that contract. Run it in a test against an empty store: -->
`workflowtest.StoreContract`はストアがその契約を満たすか確認します。テストで空のストアに対して実行してください。

```go
func TestDynamoStore(t *testing.T) {
	workflowtest.StoreContract(t, t.Context(), dynamo.NewStore(testTable(t)))
}
```

<!-- Then use the store. Register it by name in your options' `Register` function (or a package's `Register` method) with `app.WorkflowStore` so `WORKFLOW_STORE` may name it, as [choosing a store](#choosing-a-store) shows. -->
次にストアを使用します。[choosing a store](#choosing-a-store)のように、オプションの`Register`関数、またはパッケージの`Register`メソッドで`app.WorkflowStore`を使って名前で登録すると、`WORKFLOW_STORE`で指定できます。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In tests, Laravel uses the `memory` workflow store and the `sync` queue connection by default, so your workflow tests need neither database tables nor a worker. -->
テストでは、Laravelはデフォルトで`memory`ワークフローストアと`sync`キュー接続を使用するため、データベーステーブルもワーカーも不要です。

<a name="faking-starts"></a>
<!-- ### Faking starts -->
### Faking starts

<!-- When you test a handler and only need to know that it started a workflow, call `workflowtest.New`. The fake records the runs your application starts, without saving or running them: -->
ハンドラーがワークフローを開始したことだけを確認するには、`workflowtest.New`を呼び出してください。フェイクは、保存や実行をせずに、アプリケーションが開始した実行を記録します。

```go
func TestRegisteringStartsOnboarding(t *testing.T) {
	client := tests.New(t)
	started := workflowtest.New(client)

	client.Post("/register", url.Values{"email": {"taylor@laravel.com"}}).
		AssertRedirect("/dashboard")

	started.AssertStarted[workflows.OnboardUser]()
	started.AssertStarted(func(w workflows.OnboardUser) bool { return w.UserID == 1 })
}
```

<!-- The fake also has `AssertStartedTimes`, `AssertNotStarted`, and `AssertNothingStarted`. To fake only some workflows and let the others start, pass `workflowtest.Only` or `workflowtest.Except`. -->
フェイクには`AssertStartedTimes`、`AssertNotStarted`、`AssertNothingStarted`もあります。一部だけをフェイクにして他を開始させるには、`workflowtest.Only`または`workflowtest.Except`を渡してください。

<a name="running-a-workflow-in-a-test"></a>
<!-- ### Running a workflow in a test -->
### Running a workflow in a test

<!-- `workflowtest.Start` starts a run and advances it until it completes or suspends. You may then move the clock with `client.Travel`, and call the run's `Advance` as a worker that wakes the run would: -->
`workflowtest.Start`は実行を開始し、完了または中断まで進めます。その後、`client.Travel`で時刻を進め、実行の`Advance`を呼ぶことで、ワーカーが再開させるのと同じように進められます。

```go
func TestOnboardingSendsTipsWhenTheUserHasNoProjects(t *testing.T) {
	client := tests.New(t)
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
実行には`AssertCompletedWith`、`AssertFailed`、`AssertFailedWith`、`AssertCancelled`、`AssertRetrying`、`AssertStepRan`、`AssertStepNotRan`、`AssertStepTries`もあります。いずれも実行を返すため、チェーンできます。

<!-- Steps have names, so a test may replace a step's output with `workflowtest.WithStep` instead of faking the service the step calls: -->
ステップには名前があるため、呼び出すサービスをフェイクにせず、`workflowtest.WithStep`でステップの出力を置き換えられます。

```go
run := workflowtest.Start(client, workflows.Checkout{OrderID: 1},
	workflowtest.WithStep("charge card", workflows.Receipt{ChargeID: "ch_1"}),
)
```

<!-- A replaced step records as completed after 0 tries, so `run.AssertStepTries("charge card", 0)` checks that the test's output was used. -->
置き換えたステップは試行回数0で完了と記録されるため、`run.AssertStepTries("charge card", 0)`でテストの出力が使われたことを確認できます。

<a name="testing-waits-and-resumes"></a>
<!-- ### Testing waits and resumes -->
### Testing waits and resumes

<!-- When a workflow waits with `WaitFor` or reads an inbox, check its token with `run.AssertWaitingFor`, then call `run.Resume` with a value. `Resume` gives the token the value and advances the run at once: -->
ワークフローが`WaitFor`で待機するか受信箱を読む際は、`run.AssertWaitingFor`でトークンを確認し、値を指定して`run.Resume`を呼んでください。`Resume`は値を渡し、すぐに実行を進めます。

```go
func TestApprovedExpensesArePaidOut(t *testing.T) {
	client := tests.New(t)
	token := workflows.DecisionFor(42)

	run := workflowtest.Start(client, workflows.ApproveExpense{ExpenseID: 42})
	run.AssertWaitingFor(token)

	run.Resume(token, workflows.Approved).AssertStepRan("pay out").AssertCompleted()
}
```

<!-- For an [inbox](#inboxes), call `run.Resume` once for each value, in order: -->
[inbox](#inboxes)では、各値について順番に`run.Resume`を1回ずつ呼んでください。

```go
token := workflows.VotesFor(42)
run := workflowtest.Start(client, workflows.ApproveLargeExpense{ExpenseID: 42})
run.AssertWaitingFor(token)

run.Resume(token, workflows.Vote{ApproverID: 1, Approve: true}).
	AssertWaitingFor(token)
run.Resume(token, workflows.Vote{ApproverID: 2, Approve: true}).
	AssertCompletedWith(workflows.Outcome("approved"))
```

<!-- To test an [early resume](#early-resumes) that arrives before the run reaches its wait, claim the token when starting the test run with `workflowtest.ClaimToken`: -->
待機に達する前に届く[early resume](#early-resumes)をテストするには、テスト実行の開始時に`workflowtest.ClaimToken`でトークンを確保してください。

```go
run := workflowtest.Start(
	client,
	workflows.ChargeOrder{OrderID: 42},
	workflowtest.ClaimToken(workflows.ChargedFor(42)),
)
```

<!-- To test what happens when a `WaitWithin` times out, travel past the timeout and advance the run without resuming it: -->
`WaitWithin`のタイムアウト時の動作をテストするには、タイムアウトを超えて時刻を進め、再開要求を送らずに実行を進めてください。

```go
run := workflowtest.Start(client, workflows.ApproveExpense{ExpenseID: 42})

client.Travel(4 * 24 * time.Hour)
run.Advance().AssertCompleted()
```
