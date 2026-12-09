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
애플리케이션의 일부 프로세스는 몇 초가 아니라 며칠에 걸쳐 진행됩니다. 새 사용자를 온보딩하려면 환영 이메일을 보내고, 3일을 기다린 다음, 사용자가 아직 프로젝트를 만들지 않았다면 시작 팁을 보내야 할 수 있습니다. [queued jobs](queues.md)만으로 이 흐름을 구성하려면 지연된 작업을 연결하고, 상태 열에서 진행 상황을 추적하고, 도중에 진행이 멈춘 사용자를 찾아야 합니다.

<!-- A workflow lets you write the whole flow as one Go method. Laravel runs each step once, saves what it returned, and carries the run across sleeps, webhooks, deploys, and worker restarts: -->
워크플로를 사용하면 전체 흐름을 하나의 Go 메서드로 작성할 수 있습니다. Laravel은 각 단계를 한 번 실행하고 반환값을 저장하며, 일시 정지, 웹훅, 배포, 워커 재시작을 거치면서도 실행을 이어갑니다:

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
워크플로는 기존 큐 워커와 연결에서 실행되므로 새로 배포할 것이 없습니다. 실행이 한 차례 진행될 때마다 큐에 등록된 작업 하나가 처리됩니다. 워커는 `Handle`을 처음부터 호출하고, 이미 실행된 모든 단계에 대해 기록된 결과를 반환하며, 아직 실행되지 않은 첫 번째 단계를 실행합니다.

<!-- When the run reaches a sleep, a wait, or a step's retry backoff, it suspends. The operation never returns, the worker finishes the job, and Laravel queues the next advance for when the run has something to do. No worker sits idle while a workflow sleeps, so a run that waits two weeks uses nothing in the meantime. -->
실행이 일시 정지, 대기 또는 단계의 재시도 백오프에 도달하면 중단됩니다. 해당 연산은 반환하지 않고, 워커는 작업을 마치며, Laravel은 실행할 일이 생기는 시점에 다음 진행 작업이 처리되도록 큐에 등록합니다. 워크플로가 일시 정지된 동안 유휴 상태로 머무르는 워커가 없으므로, 2주를 기다리는 실행은 그동안 아무 자원도 사용하지 않습니다.

<a name="setup"></a>
<!-- ## Setup -->
## Setup

<!-- Workflows need a [queue worker](queues.md#running-the-worker) on a connection that can delay jobs, such as `database`, `redis`, or `sqs`. -->
워크플로에는 `database`, `redis` 또는 `sqs`처럼 작업을 지연시킬 수 있는 연결에서 동작하는 [queue worker](queues.md#running-the-worker)가 필요합니다.

<!-- Laravel finds a run's workflow by its name when the worker advances it, so register a value of each workflow type with your application. Create `workflows/workflows.go` with a list of your workflows: -->
워커가 실행을 진행할 때 Laravel은 이름으로 해당 실행의 워크플로를 찾으므로, 각 워크플로 타입의 값을 애플리케이션에 등록하세요. 워크플로 목록을 담은 `workflows/workflows.go`을 만드세요:

```go
// workflows/workflows.go
package workflows

var All = []any{
	OnboardUser{},
	ApproveExpense{},
}
```

<!-- Then pass the list to your application in `bootstrap/app.go`: -->
그런 다음 `bootstrap/app.go`에서 이 목록을 애플리케이션에 전달하세요:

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
`database` 워크플로 저장소는 기본 데이터베이스 연결의 테이블 다섯 개에 실행을 저장합니다. 새 애플리케이션에는 이 테이블들이 없으므로 워크플로를 시작하기 전에 [migration](migrations.md)에서 생성하세요:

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
마이그레이션을 `migrations.All`에 추가한 다음 `go run . migrate`을 실행하세요. 이 테이블들을 다른 데이터베이스 연결에 저장하려면 `DB_WORKFLOW_CONNECTION`를 해당 연결의 이름으로 설정하세요.

<a name="choosing-a-store"></a>
<!-- ### Choosing a store -->
### Choosing a store

<!-- By default, Laravel keeps workflow runs in the `database` store, and switches to the `memory` store in tests, so your workflow tests need no tables. Set `WORKFLOW_STORE` to choose another store. The `memory` store loses every run when the process exits, so never use it in production. -->
기본적으로 Laravel은 워크플로 실행을 `database` 저장소에 저장하고, 테스트에서는 `memory` 저장소로 전환하므로 워크플로 테스트에는 테이블이 필요하지 않습니다. 다른 저장소를 선택하려면 `WORKFLOW_STORE`를 설정하세요. `memory` 저장소는 프로세스가 종료되면 모든 실행을 잃으므로 프로덕션에서는 절대 사용하지 마세요.

<!-- A [package](packages.md) may add a store of its own with `app.WorkflowStore` in its `Register` method, and `WORKFLOW_STORE` may then name it: -->
[package](packages.md)는 `Register` 메서드에서 `app.WorkflowStore`을 사용해 자체 저장소를 추가할 수 있으며, 이후 `WORKFLOW_STORE`에서 해당 이름을 지정할 수 있습니다:

```go
func (p *Package) Register(app *laravel.Registrar) {
	app.WorkflowStore("dynamodb", dynamo.NewStore("workflows"))
}
```

<!-- If you'd rather choose the store in code, such as a [store you wrote](#writing-a-store), set `WorkflowStore` in your application's options. -->
[store you wrote](#writing-a-store) 등 코드에서 저장소를 선택하려면 애플리케이션 옵션에서 `WorkflowStore`을 설정하세요.

<a name="defining-workflows"></a>
<!-- ## Defining workflows -->
## Defining workflows

<!-- Like a [job](queues.md#creating-jobs), a workflow is a struct whose fields are its input. Its `Handle` method does the work. Place each workflow in its own file in the `workflows` directory. `Handle` receives the `*workflow.Run`, whose methods are the workflow's durable operations: steps, sleeps, and waits. -->
[job](queues.md#creating-jobs)와 마찬가지로 워크플로는 필드가 입력이 되는 구조체입니다. 작업은 `Handle` 메서드가 수행합니다. 각 워크플로를 `workflows` 디렉터리의 개별 파일에 배치하세요. `Handle`는 `*workflow.Run`를 전달받으며, 이 객체의 메서드는 단계 실행, 일시 정지, 대기와 같은 워크플로의 내구성 있는 작업입니다.

<!-- `Handle` returns an error, or a value and an error. A returned value is the run's output, which [`workflow.Find`](#inspecting-and-cancelling-runs) and `workflow:show` show. A returned error fails the run. -->
`Handle`는 오류 또는 값과 오류를 반환합니다. 반환된 값은 실행의 출력이며, [`workflow.Find`](#inspecting-and-cancelling-runs)과 `workflow:show`에서 표시합니다. 오류가 반환되면 실행이 실패합니다.

<!-- Laravel encodes the workflow's fields as JSON when the run starts and decodes them on every advance, so give the fields `json` tags and keep them to plain data, such as IDs. A workflow reaches your services and database through the run, which is a `context.Context`, so `services.From(run)` returns your services as it does in a job. -->
Laravel은 실행이 시작될 때 워크플로의 필드를 JSON으로 인코딩하고 실행이 진행될 때마다 디코딩하므로, 필드에 `json` 태그를 지정하고 ID와 같은 단순 데이터만 담으세요. 워크플로는 `context.Context`인 실행 객체를 통해 서비스와 데이터베이스에 접근하므로, `services.From(run)`는 작업에서와 마찬가지로 서비스를 반환합니다.

<!-- Laravel names a workflow after its package path and type, such as `app/workflows.OnboardUser`, and stores that name with each run. Renaming or moving the type would leave its runs with a name that nothing answers to, so give a workflow you might move a `WorkflowName` method. To send a workflow's jobs to a queue of their own, add a `WorkflowOptions` method too: -->
Laravel은 `app/workflows.OnboardUser`처럼 패키지 경로와 타입을 바탕으로 워크플로의 이름을 지정하고, 각 실행에 그 이름을 저장합니다. 타입의 이름을 바꾸거나 위치를 옮기면 기존 실행에는 더 이상 어떤 타입에도 대응하지 않는 이름이 남게 되므로, 위치를 옮길 가능성이 있는 워크플로에는 `WorkflowName` 메서드를 정의하세요. 워크플로의 작업을 전용 큐로 보내려면 `WorkflowOptions` 메서드도 추가하세요:

```go
func (Checkout) WorkflowName() string {
	return "orders.checkout"
}

func (Checkout) WorkflowOptions() workflow.Options {
	return workflow.Options{Queue: "workflows"}
}
```

<!-- A workflow may also have a `Failed` method, which Laravel calls once after the run fails for good, such as to mark the order as failed so your support team sees it: -->
워크플로에 `Failed` 메서드를 정의할 수도 있습니다. Laravel은 실행이 최종적으로 실패한 후 이 메서드를 한 번 호출합니다. 예를 들어, 지원팀이 확인할 수 있도록 주문을 실패 상태로 표시할 수 있습니다:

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
실행을 시작하려면 작업을 디스패치할 때처럼 워크플로를 `workflow.Start`에 전달하세요. `Start`는 실행을 저장하고, 첫 번째 진행을 큐에 넣고, 실행 ID를 반환합니다:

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
실행에 속한 작업을 특정 큐 연결이나 큐로 보내거나, 실행 시작을 지연할 수 있습니다. 시작할 때 선택한 연결과 큐는 실행의 전체 수명 동안 적용됩니다:

```go
id, err := workflow.OnConnection("redis").
	OnQueue("workflows").
	Delay(time.Hour).
	Start(r, workflows.OnboardUser{UserID: user.ID})
```

<!-- A run started inside `db.Transaction` waits for the transaction to commit, and doesn't start at all if it rolls back, as [dispatching a job](queues.md#jobs-and-database-transactions) does. Laravel also keeps the request's [context values](context.md), such as the active tenant, and restores them on every advance of the run. -->
`db.Transaction` 안에서 시작한 실행은 [dispatching a job](queues.md#jobs-and-database-transactions)와 마찬가지로 트랜잭션이 커밋될 때까지 기다리며, 롤백되면 아예 시작하지 않습니다. Laravel은 활성 테넌트와 같은 요청의 [context values](context.md)도 보관하고, 실행이 진행될 때마다 복원합니다.

<a name="starting-a-run-once"></a>
<!-- ### Starting a run once -->
### Starting a run once

<!-- A form submitted twice, or a webhook delivered twice, could start the same workflow twice. To prevent a second run, start it with `workflow.StartOnce` and a key. If an unfinished run already holds the key, `StartOnce` saves nothing and returns that run: -->
폼이 두 번 제출되거나 웹훅이 두 번 전달되면 같은 워크플로가 두 번 시작될 수 있습니다. 두 번째 실행을 방지하려면 `workflow.StartOnce`에 키를 지정하여 시작하세요. 아직 끝나지 않은 실행이 이미 해당 키를 보유하고 있다면, `StartOnce`는 아무것도 저장하지 않고 해당 실행을 반환합니다:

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
`started.Outcome`는 `workflow.StartedNew` 또는 `workflow.StartedExisting`이며, `started.ID`는 새 실행의 ID 또는 해당 키를 보유한 실행의 ID입니다. 실행은 완료되거나 실패하거나 취소되면 키를 반납하므로, 거절된 경비를 다시 제출하면 새 실행이 시작됩니다. `db.Transaction` 안에서 `StartOnce`는 `workflow.StartedOnCommit`를 반환하며, 트랜잭션이 커밋될 때 키를 확인합니다.

<a name="attributes"></a>
<!-- ### Attributes -->
### Attributes

<!-- Attributes are short labels on a run, such as its tenant or the stage it's in. You may select runs by their attributes with `workflow:list --attribute`, and read them in `workflow:show` and `RunInfo.Attributes`. To give a run attributes when it starts, use `workflow.Attribute`: -->
속성은 실행의 테넌트나 현재 단계 등을 나타내는 짧은 레이블입니다. `workflow:list --attribute`로 속성에 따라 실행을 선택하고, `workflow:show`와 `RunInfo.Attributes`에서 속성을 읽을 수 있습니다. 실행이 시작될 때 속성을 지정하려면 `workflow.Attribute`를 사용하세요:

```go
id, err := workflow.Attribute("tenant", "acme").
	Attribute("plan", "pro").
	Start(r, workflows.OnboardUser{UserID: user.ID})
```

<!-- You may also change a run's attributes as it progresses, so the people running your application can see what stage a run is in without reading its steps. Setting an attribute again replaces its value: -->
실행이 진행되는 동안 실행의 속성을 변경할 수도 있습니다. 그러면 애플리케이션 운영자가 단계를 읽지 않고도 실행이 어느 단계에 있는지 확인할 수 있습니다. 속성을 다시 설정하면 기존 값이 대체됩니다:

```go
if _, err := run.Step("charge card", c.chargeCard); err != nil {
	return err
}
run.SetAttribute("phase", "shipping")
```

<!-- Laravel saves the attributes whenever an advance ends, by sleeping, waiting, completing, or failing. Keep attribute values short and free of sensitive data, since they stay with the run for as long as you keep it. -->
Laravel은 절전, 대기, 완료 또는 실패로 인해 진행이 끝날 때마다 속성을 저장합니다. 속성은 실행을 보관하는 동안 함께 유지되므로, 속성 값은 짧게 유지하고 민감한 데이터를 포함하지 마세요.

<a name="deleting-a-runs-data"></a>
<!-- ### Deleting a run's data -->
### Deleting a run's data

<!-- A run keeps its input, its steps' outputs, and its own output until `workflow:prune` deletes it. For a workflow that handles sensitive data, such as bank details, start the run with `PurgeWhenFinished`, which deletes that data as soon as the run completes, fails, or is cancelled: -->
실행은 `workflow:prune`이 삭제할 때까지 입력, 각 단계의 출력, 실행 자체의 출력을 보관합니다. 은행 정보와 같은 민감한 데이터를 처리하는 워크플로의 경우 `PurgeWhenFinished`을 사용하여 실행을 시작하세요. 그러면 실행이 완료되거나 실패하거나 취소되는 즉시 해당 데이터가 삭제됩니다:

```go
id, err := workflow.PurgeWhenFinished().Start(r, workflows.VerifyBankAccount{AccountID: account.ID})
```

<!-- The run keeps its ID, status, attributes, and the names and times of its steps, so `workflow:list` and `workflow:show` still show it, with `<data deleted>` in place of its input. Its `RunInfo.Purged` is `true` and its `Output` is empty, so save any output you need from inside a step. A purged run that failed can't be retried. -->
실행의 ID, 상태, 속성, 각 단계의 이름과 시간은 유지되므로 `workflow:list` 및 `workflow:show`에 실행이 계속 표시되며, 입력 대신 `<data deleted>`이 표시됩니다. 실행의 `RunInfo.Purged`은 `true`이고 `Output`은 비어 있으므로, 필요한 출력은 단계 내부에서 저장하세요. 데이터가 삭제된 실행이 실패한 경우 재시도할 수 없습니다.

<a name="steps"></a>
<!-- ## Steps -->
## Steps

<!-- `run.Step` runs a function once and saves what it returns under the step's name. On later advances, `Step` returns the saved value without calling the function again. The function receives a `ctx` of its own and returns a value and an error, so it may be a method of the workflow or an inline function: -->
`run.Step`은 함수를 한 번 실행하고 반환값을 단계 이름으로 저장합니다. 이후 진행에서는 `Step`이 함수를 다시 호출하지 않고 저장된 값을 반환합니다. 함수는 자체 `ctx`을 받아 값과 오류를 반환하므로, 워크플로의 메서드나 인라인 함수로 작성할 수 있습니다:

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
값은 첫 번째 진행을 포함하여 매번 진행할 때마다 JSON을 거칩니다. 따라서 `json` 태그가 있는 구조체처럼 JSON으로 인코딩한 후 다시 디코딩해도 유지되는 타입을 반환하세요. 오류만 반환하는 단계에는 `run.Do`을 사용하세요:

```go
if err := run.Do("send receipt", c.sendReceipt); err != nil {
	return err
}
```

<!-- Step names identify the saved results across advances, show in `workflow:show`, and let tests replace a step's output. Each name must be unique within a run, so include an index or a key when you call a step in a loop: -->
단계 이름은 여러 진행에 걸쳐 저장된 결과를 식별하고, `workflow:show`에 표시되며, 테스트에서 단계의 출력을 대체할 수 있게 합니다. 각 이름은 실행 내에서 고유해야 하므로, 루프에서 단계를 호출할 때는 인덱스나 키를 포함하세요:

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
기본적으로 Laravel은 실패하는 단계를 최대 세 번 시도합니다. 두 번째 시도 전에는 10초, 세 번째 시도 전에는 1분을 기다리며, 패닉도 실패한 시도로 간주됩니다. 단계의 시도 횟수, 백오프, 한 번의 시도가 실행될 수 있는 시간을 변경할 수 있습니다:

```go
receipt, err := run.Step("charge card", c.chargeCard,
	workflow.Tries(5),
	workflow.Backoff(10*time.Second, time.Minute, 10*time.Minute),
	workflow.Timeout(30*time.Second),
)
```

<!-- The run suspends during each backoff, so no worker is held while it waits. When the backoff runs out of waits, the last one repeats. A try that outlives its timeout fails, and its `ctx` ends. -->
각 백오프 동안 실행이 일시 중단되므로 대기 중에는 워커를 점유하지 않습니다. 백오프에 지정된 대기 시간을 모두 사용하면 마지막 대기 시간을 반복합니다. 제한 시간을 초과한 시도는 실패하며 해당 시도의 `ctx`가 종료됩니다.

<!-- Some services tell you when to try again, such as an API whose `429` response has a `Retry-After` header. To wait that long in place of the step's backoff, return the error through `workflow.RetryAfter`, or `workflow.RetryAt` with a time. The try still counts toward the step's tries: -->
일부 서비스는 `429` 응답에 `Retry-After` 헤더를 포함하는 API처럼 언제 다시 시도해야 하는지 알려줍니다. 단계의 백오프 대신 그 시간만큼 기다리려면 `workflow.RetryAfter`를 통해 오류를 반환하거나, `workflow.RetryAt`에 시각을 지정하여 오류를 반환하세요. 이 시도도 단계의 시도 횟수에 포함됩니다:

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
단계의 작업이 끝난 후 Laravel이 결과를 저장하기 전에 워커가 비정상 종료되면 해당 단계가 다시 실행되므로, 반복해도 안전하도록 단계를 작성하세요. 단계 내에서 `workflow.CurrentStep(ctx)`는 진행 중인 시도를 반환합니다. 이 시도의 `Key`는 실행 ID와 단계 이름을 결합한 값이며 모든 시도에서 동일하게 유지되므로, 결제 서비스 프로바이더에게 멱등성 키로 전달하여 재시도로 인한 이중 청구를 방지할 수 있습니다:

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
`CurrentStep(ctx).Number`는 1부터 시작하는 시도 번호이며, 예를 들어 마지막 시도에서 단계의 동작을 변경하는 데 사용할 수 있습니다.

<a name="permanent-step-failures"></a>
<!-- ### Permanent step failures -->
### Permanent step failures

<!-- Some errors won't go away with another try, such as a card that the bank declined. To fail the step at once, return the error through `workflow.Fatal`: -->
은행이 카드 결제를 거절한 경우처럼, 다시 시도해도 해결되지 않는 오류가 있습니다. 단계를 즉시 실패 처리하려면 `workflow.Fatal`를 통해 오류를 반환하세요:

```go
receipt, err := gateway.Charge(ctx, c.OrderID)
if errors.Is(err, gateway.ErrDeclined) {
	return Receipt{}, workflow.Fatal(err)
}
```

<!-- When a step runs out of tries or returns a `Fatal` error, `Step` returns a `*workflow.StepFailedError`, which holds the step's name and its last error. Returning it from `Handle` fails the run. On every later advance, the step returns the same error, so code that checks it takes the same branch each time. -->
단계가 시도 횟수를 모두 소진하거나 `Fatal` 오류를 반환하면, `Step`는 단계 이름과 마지막 오류가 담긴 `*workflow.StepFailedError`를 반환합니다. `Handle`에서 이를 반환하면 실행이 실패합니다. 이후 실행이 진행될 때마다 해당 단계는 같은 오류를 반환하므로, 이를 확인하는 코드는 매번 같은 분기를 따릅니다.

<!-- That lets you write compensating steps in plain Go. For example, a travel booking workflow may cancel the flight when booking the hotel fails: -->
따라서 일반 Go 코드로 보상 단계를 작성할 수 있습니다. 예를 들어 여행 예약 워크플로는 호텔 예약이 실패하면 항공편 예약을 취소할 수 있습니다:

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
`"cancel flight"`는 일반적인 단계이므로, Laravel은 `"book flight"` 및 `"book hotel"`와 마찬가지로 이를 재시도하고 결과를 저장합니다.

<a name="parallel-steps"></a>
<!-- ### Parallel steps -->
### Parallel steps

<!-- `run.Go` runs a step in a goroutine of its own, so several steps run at the same time on the current worker. It returns a task, and the task's `Wait` returns what the step returned: -->
`run.Go`는 별도의 고루틴에서 단계를 실행하므로 현재 워커에서 여러 단계가 동시에 실행됩니다. 태스크를 반환하며, 태스크의 `Wait`은 해당 단계가 반환한 값을 반환합니다:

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
다음 작업을 수행하기 전에 모든 태스크가 완료될 때까지 기다리세요. 한 태스크의 단계를 재시도하기 위해 기다려야 하는 경우, 나머지 태스크가 완료되면 실행이 일시 중단되며 그 결과는 다음 진행을 위해 보존됩니다.

<!-- To spread work across many queue workers and wait for all of it, dispatch a [job batch](queues.md#job-batches) inside a step, and wait for a token that the batch's `Then` callback [resumes](#waiting-and-resuming). Laravel runs the callback as a queued job, so list its type in `jobs.All`: -->
여러 큐 워커에 작업을 분산하고 모든 작업이 완료될 때까지 기다리려면, 단계 안에서 [job batch](queues.md#job-batches)를 디스패치하고 배치의 `Then` 콜백이 [resumes](#waiting-and-resuming)하는 토큰을 기다리세요. Laravel은 콜백을 큐에 등록된 작업으로 실행하므로 해당 타입을 `jobs.All`에 나열하세요:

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
`Handle`는 진행할 때마다 처음부터 실행되므로 동일한 지점에 도달할 때마다 같은 경로를 따라야 합니다. Laravel은 확인할 수 있는 사항을 검사하고, 규칙 이름이 명시된 오류와 함께 실행을 실패 처리합니다:

<!--
- **Do all I/O inside steps.** A query or an HTTP call outside a step may return something different on the next advance.
- **Branch only on the workflow's fields and on what steps, sleeps, and waits returned.** Read the time and random values inside steps. `run.ID()` and `run.StartedAt()` return the same values on every advance, so you may use them anywhere.
- **Give each step and sleep its own name, and wait for each token once.** Reusing a step's name or a wait's token fails the run, as does reading one token's inbox through two inboxes.
- **Run steps in goroutines only through `run.Go`, and wait for each task before you sleep or generate a token.** An unnamed sleep or a `workflow.NewToken` call while a task is outstanding fails the run, since its number could change on the next advance.
-->
- **모든 I/O는 단계 안에서 수행하세요.** 단계 밖에서 수행하는 쿼리나 HTTP 호출은 다음 진행 시 다른 결과를 반환할 수 있습니다.
- **워크플로의 필드와 단계, 수면, 대기가 반환한 값만을 기준으로 분기하세요.** 시간과 난수 값은 단계 안에서 읽으세요. `run.ID()`과 `run.StartedAt()`은 진행할 때마다 같은 값을 반환하므로 어디서든 사용할 수 있습니다.
- **각 단계와 수면에 고유한 이름을 부여하고, 각 토큰은 한 번만 기다리세요.** 단계의 이름이나 대기의 토큰을 재사용하면 실행이 실패하며, 두 개의 인박스를 통해 하나의 토큰의 인박스를 읽는 경우에도 실행이 실패합니다.
- **고루틴에서 단계를 실행할 때는 반드시 `run.Go`를 사용하고, 수면 상태에 들어가거나 토큰을 생성하기 전에 각 태스크가 완료될 때까지 기다리세요.** 완료되지 않은 태스크가 있는 동안 이름 없는 수면이나 `workflow.NewToken` 호출을 수행하면 다음 진행 시 그 번호가 달라질 수 있으므로 실행이 실패합니다.

<!-- When an operation suspends the run, it doesn't return, and code after it doesn't run in that advance. Deferred functions in `Handle` still run, so don't defer work that should happen once, such as sending an email. -->
작업이 실행을 일시 중단하면 해당 작업은 반환하지 않으며, 그 뒤의 코드도 해당 진행에서는 실행되지 않습니다. `Handle`에서 지연 실행하도록 지정한 함수는 여전히 실행되므로 이메일 전송처럼 한 번만 수행해야 하는 작업은 지연 실행하도록 지정하지 마세요.

<a name="changing-a-workflow-with-runs-in-flight"></a>
<!-- ### Changing a workflow with runs in flight -->
### Changing a workflow with runs in flight

<!-- Workflows sleep and wait for days, so you'll often deploy a change to a workflow while some of its runs are in flight. When a sleeping run wakes, the worker runs your new `Handle`, and matches each step against the steps the run saved, by name. Adding and removing steps is safe, but renaming a step or changing what it returns needs care: -->
워크플로는 며칠씩 수면 상태에 있거나 대기하므로 일부 실행이 진행 중인 상태에서 워크플로 변경 사항을 배포하는 경우가 많습니다. 수면 중인 실행이 깨어나면 워커는 새로운 `Handle`를 실행하고, 각 단계를 해당 실행에 저장된 단계와 이름으로 대조합니다. 단계를 추가하거나 제거하는 것은 안전하지만, 단계의 이름을 바꾸거나 반환하는 값을 변경할 때는 주의가 필요합니다:

<!--
| Change | What happens to runs in flight |
| --- | --- |
| Add a step | The run runs the new step once it reaches the step. |
| Remove a step | The run ignores the step's saved result. |
| Rename a step | The run runs the step again under its new name, so don't rename a step that has side effects. |
| Change a step's type | The run fails, naming the step, unless the saved JSON still decodes as the new type. |
| Rewrite the flow | Write a new workflow type, and keep the old one until its runs finish. |
-->
| 변경 사항 | 진행 중인 실행에 미치는 영향 |
| --- | --- |
| 단계 추가 | 실행이 새 단계에 도달하면 해당 단계를 실행합니다. |
| 단계 제거 | 실행은 해당 단계의 저장된 결과를 무시합니다. |
| 단계 이름 변경 | 실행 중인 워크플로는 새 이름으로 해당 단계를 다시 실행하므로, 부수 효과가 있는 단계의 이름은 변경하지 마세요. |
| 단계의 타입 변경 | 저장된 JSON을 새 타입으로 계속 디코딩할 수 있는 경우가 아니면, 해당 단계의 이름을 명시하며 실행이 실패합니다. |
| 흐름 다시 작성 | 새 워크플로 유형을 작성하고, 기존 워크플로의 실행이 완료될 때까지 기존 유형을 유지하세요. |

<a name="sleeping"></a>
<!-- ## Sleeping -->
## Sleeping

<!-- Call `run.Sleep` to suspend a run for a while, or `run.SleepUntil` to suspend it until a time. Laravel numbers a run's sleeps in the order it reaches them, so `workflow:show` lists them as `sleep 1`, `sleep 2`, and so on. You may name a sleep with `workflow.Named` instead: -->
`run.Sleep`을 호출하면 실행을 잠시 일시 중단하고, `run.SleepUntil`을 호출하면 특정 시각까지 일시 중단합니다. Laravel은 실행이 대기 상태에 도달하는 순서대로 번호를 매기므로, `workflow:show`에는 `sleep 1`, `sleep 2` 등으로 표시됩니다. 대신 `workflow.Named`로 대기에 이름을 지정할 수도 있습니다:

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
대기는 지연된 큐 작업이므로 작업을 지연할 수 있는 큐 연결이 필요합니다. SQS FIFO 큐는 작업을 지연할 수 없고, `sync` 연결은 각 작업이 디스패치되는 즉시 실행하므로, 이 연결에서 실행되는 워크플로는 테스트나 `workflow:recover`이 진행시킬 때까지 첫 번째 대기에서 멈춥니다.

<a name="waiting-and-resuming"></a>
<!-- ## Waiting and resuming -->
## Waiting and resuming

<!-- Some workflows wait for a person or another service, such as a manager who approves an expense. `run.WaitFor` suspends the run until another part of your application gives the run's token a value with `workflow.Resume`. For example, this workflow waits for a manager's decision: -->
일부 워크플로는 경비를 승인하는 관리자와 같은 사람이나 다른 서비스를 기다립니다. `run.WaitFor`은 애플리케이션의 다른 부분에서 `workflow.Resume`을 사용해 실행의 토큰에 값을 전달할 때까지 실행을 일시 중단합니다. 예를 들어, 다음 워크플로는 관리자의 결정을 기다립니다:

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
이 예제에서 관리자에게 보내는 이메일에는 핸들러가 실행을 재개하는 라우트로 연결되는 링크가 포함됩니다:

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
토큰은 식별자이며 비밀 정보가 아닙니다. 라우트에 접근할 수 있는 사람은 누구나 실행을 재개할 수 있으므로, [policy](authorization.md) 또는 [signed URL](urls.md#signed-urls)로 라우트를 보호하세요.

<!-- To stop waiting after a while, use `run.WaitWithin` with a timeout. It reports `false` when the time passes before a resume arrives: -->
일정 시간이 지나면 대기를 중단하려면 `run.WaitWithin`에 타임아웃을 지정하세요. 재개 요청이 도착하기 전에 시간이 지나면 `false`를 반환합니다:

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
토큰을 기다리는 실행을 재개하기 전에 로그인한 사용자가 해당 경비를 관리하는지 등을 확인하려면 `workflow.WaitingFor`을 호출하세요. 대기 중인 실행과 해당 속성을 반환합니다:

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
아직 대기에 도달하지 않은 실행은 여기에 포함되지 않습니다.

<!-- Sometimes a resume arrives before the run reaches its wait. For example, a step might start a payment, and the payment provider's webhook might reach your application before the step finishes. Laravel keeps the webhook's value in the workflow store, so when the run reaches `WaitFor`, it takes the kept value at once without suspending. -->
실행이 대기 상태에 도달하기 전에 재개 요청이 도착하는 경우가 있습니다. 예를 들어, 단계에서 결제를 시작하고 해당 단계가 끝나기 전에 결제 제공업체의 웹훅이 애플리케이션에 도착할 수 있습니다. Laravel은 웹훅의 값을 워크플로 저장소에 보관하므로, 실행이 `WaitFor`에 도달하면 일시 중단하지 않고 보관된 값을 즉시 가져옵니다.

<!-- `workflow.Resume` returns `workflow.ResumeDelivered` when a waiting run took the value, and its next advance is queued. When no run waits for the token, Resume keeps the value and returns `workflow.ResumeKept`. That happens for a resume that arrives early, and for a second click on a link after the run has moved on. Inside `db.Transaction`, `Resume` waits for the commit and returns `workflow.ResumeOnCommit`. -->
`workflow.Resume`는 대기 중인 실행이 값을 받아 다음 진행이 큐에 추가되면 `workflow.ResumeDelivered`를 반환합니다. 해당 토큰을 기다리는 실행이 없으면 Resume은 값을 보관하고 `workflow.ResumeKept`를 반환합니다. 이는 재개 요청이 일찍 도착하거나 실행이 다음으로 진행한 후 링크를 두 번째로 클릭할 때 발생합니다. `db.Transaction` 내에서 `Resume`는 커밋을 기다리고 `workflow.ResumeOnCommit`를 반환합니다.

<a name="typed-tokens"></a>
<!-- ### Typed tokens -->
### Typed tokens

<!-- A `workflow.Token[T]` is a string that also names the type of its value. The workflow and the handler that resumes it share one token, so the compiler checks that the handler sends a `Decision`, and nothing fails when the run decodes the value. Define a function that returns the token, and call it from both sides: -->
`workflow.Token[T]`는 값의 타입도 명시하는 문자열입니다. 워크플로와 이를 재개하는 핸들러는 하나의 토큰을 공유하므로, 컴파일러는 핸들러가 `Decision`를 보내는지 확인하며 실행이 값을 디코딩할 때 아무런 오류도 발생하지 않습니다. 토큰을 반환하는 함수를 정의하고 양쪽에서 호출하세요:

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
토큰은 문자열이므로 모델이나 워크플로 구조체에 보관할 수 있습니다.

<!-- When no code of yours needs to know the token, such as for a wait that only a [resume URL](#resume-urls) reaches, `workflow.NewToken` generates one from the run's ID: -->
[resume URL](#resume-urls)로만 도달하는 대기처럼 코드 어디에서도 토큰을 알 필요가 없는 경우, `workflow.NewToken`는 실행의 ID로 토큰을 생성합니다:

```go
decision := workflow.NewToken[Decision](run)
```

<a name="resume-urls"></a>
<!-- ### Resume URLs -->
### Resume URLs

<!-- When a route exists only to resume a workflow, like the `Approve` handler above, Laravel can make signed URLs that resume the run for you. -->
위의 `Approve` 핸들러처럼 라우트가 워크플로를 재개하는 용도로만 존재한다면, Laravel이 실행을 재개해 주는 서명된 URL을 만들 수 있습니다.

<!-- `workflow.ResumeURL` returns a signed link that resumes the run with a fixed value, such as an "Approve" button in an email. Build the URL inside the step that sends the email: -->
`workflow.ResumeURL`는 이메일의 "승인" 버튼처럼 고정된 값으로 실행을 재개하는 서명된 링크를 반환합니다. 이메일을 보내는 단계 내에서 URL을 생성하세요:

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
이 URL은 `GET` 또는 `POST`에 `202 Accepted`로 응답합니다. `HEAD` 요청은 아무것도 재개하지 않으므로 링크만 살펴보는 링크 검사기가 경비를 승인하지 않으며, 서명이 잘못되었거나 만료된 URL은 `403`를 받습니다.

<a name="webhook-urls"></a>
<!-- #### Webhook URLs -->
#### Webhook URLs

<!-- `workflow.WebhookURL` returns a signed URL that another service may POST JSON to, and the run takes the request's body as its value. For example, this step sends a receipt to a scanning service with a callback URL, and the workflow waits for the scanner to POST back the receipt's total: -->
`workflow.WebhookURL`는 다른 서비스가 JSON을 POST할 수 있는 서명된 URL을 반환하며, 실행은 요청 본문을 값으로 받습니다. 예를 들어, 이 단계는 콜백 URL과 함께 영수증을 스캔 서비스로 보내고, 워크플로는 스캐너가 영수증의 총액을 POST로 보내올 때까지 기다립니다:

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
본문이 JSON이 아닌 요청에는 `400`가 반환되며, 실행은 계속 기다립니다. 실행은 다음 진행 시 본문을 토큰의 타입으로 디코딩하고, 본문을 디코딩할 수 없으면 실패합니다.

<a name="customizing-the-resume-response"></a>
<!-- #### Customizing the response -->
#### Customizing the response

<!-- To answer with a page of your own in place of the `202 Accepted`, such as a "Thanks, the expense is approved" view, point the URL at one of your routes with `workflow.Through`, and give the route's parameters as names and values. The route's handler resumes the run with `workflow.Accept`, which checks the signature and returns the value: -->
`202 Accepted` 대신 "감사합니다. 경비가 승인되었습니다" 뷰와 같은 자체 페이지로 응답하려면, `workflow.Through`을 사용해 URL이 라우트 중 하나를 가리키도록 하고 라우트의 매개변수를 이름과 값으로 지정하세요. 라우트 핸들러는 서명을 확인하고 값을 반환하는 `workflow.Accept`를 사용해 실행을 재개합니다:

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
`Accept`는 서명이 잘못되었거나 만료되었을 때 `403`로 응답하는 오류를 반환하므로, `web.Fail`가 올바른 응답을 보냅니다. 관리자가 링크를 두 번 클릭한 경우처럼 실행이 이미 값을 받은 상태라면 `resume.Outcome`는 `workflow.ResumeKept`입니다. 라우트의 미들웨어는 핸들러보다 먼저 실행되므로, 라우트에 `Authenticate` 미들웨어를 적용하면 로그인한 사용자만 실행을 재개할 수 있습니다.

<!-- The signature proves only that your application made the URL, not who opened it, so anyone with the link can resume the run, including an email provider's link scanner. For a sensitive approval, put the route behind `Authenticate`, or link to a page whose form calls `workflow.Resume`. -->
서명은 애플리케이션이 URL을 만들었다는 사실만 증명하며 누가 열었는지는 증명하지 않으므로, 이메일 제공업체의 링크 스캐너를 포함해 링크를 가진 누구나 실행을 재개할 수 있습니다. 민감한 승인의 경우, 라우트에 `Authenticate`를 적용하거나 폼에서 `workflow.Resume`를 호출하는 페이지로 연결하세요.

<a name="inboxes"></a>
<!-- ### Inboxes -->
### Inboxes

<!-- `run.WaitFor` waits for one value. To receive many values over time, such as votes or replies, open an inbox for the token with `run.Inbox`. Each call to the inbox's `Next` suspends the run until the next value arrives, and returns the values in the order they arrived. -->
`run.WaitFor`는 하나의 값을 기다립니다. 투표나 답변처럼 시간에 걸쳐 여러 값을 받으려면 `run.Inbox`을 사용해 토큰의 받은 편지함을 여세요. 받은 편지함의 `Next`를 호출할 때마다 다음 값이 도착할 때까지 실행이 일시 중단되며, 값은 도착한 순서대로 반환됩니다.

<!-- For example, a large expense might need two managers to approve it. This workflow asks the approvers, then reads their votes. It rejects the expense as soon as anyone votes no, approves it once two different managers vote yes, and expires it when five days pass without a vote: -->
예를 들어, 고액 경비는 관리자 두 명의 승인이 필요할 수 있습니다. 이 워크플로는 승인자에게 요청한 다음 이들의 투표를 읽습니다. 누구든 반대표를 던지면 즉시 경비를 거부하고, 서로 다른 관리자 두 명이 찬성표를 던지면 승인하며, 투표 없이 5일이 지나면 만료시킵니다:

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
각 투표는 단일 대기의 값과 마찬가지로 받은 편지함의 토큰을 사용해 `workflow.Resume`를 통해 받은 편지함에 도착합니다. 받은 편지함은 실행이 이를 열기 전에 도착한 값도 반환합니다. 실행은 하나의 받은 편지함을 최대 1,000번 읽을 수 있으므로, 더 긴 대화는 새 실행으로 넘기세요.

<a name="inspecting-and-cancelling-runs"></a>
<!-- ## Inspecting and cancelling runs -->
## Inspecting and cancelling runs

<!-- `workflow.Find` returns a run's status, its steps, and its output or error. `workflow.RunInfo` encodes as JSON, so a handler may return it for a progress page: -->
`workflow.Find`는 실행의 상태, 단계, 출력 또는 오류를 반환합니다. `workflow.RunInfo`는 JSON으로 인코딩되므로 핸들러에서 진행 상황 페이지용으로 반환할 수 있습니다:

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
`RunInfo`에는 실행의 `Status`, 각 단계의 시도 횟수와 시간 정보가 포함된 `Steps`, JSON 형식의 `Output`, `Error`, `Attributes`가 있습니다. `WaitingFor` 메서드는 실행이 기다리는 토큰을 반환하며, 대기의 `StepInfo.TimedOut`는 시간이 초과된 대기와 재개로 응답을 받은 대기를 구분합니다.

<!-- To stop a run, call `workflow.Cancel`, which `workflow:cancel` calls too. A step that's running finishes, and no step starts after it. Laravel dispatches `workflow.RunCancelled` with the reason you give, which also shows in `workflow:show` and `RunInfo.Error`: -->
실행을 중지하려면 `workflow.Cancel`를 호출하세요. `workflow:cancel`도 이를 호출합니다. 실행 중인 단계는 끝까지 수행되며, 그 이후에는 어떤 단계도 시작되지 않습니다. Laravel은 제공한 사유와 함께 `workflow.RunCancelled`를 디스패치하며, 이 사유는 `workflow:show`와 `RunInfo.Error`에도 표시됩니다:

```go
cancelled, err := workflow.Cancel(ctx, id, "the customer closed their account")
```

<!-- `Cancel` reports `false` when the run doesn't exist or has already ended. -->
`Cancel`는 실행이 존재하지 않거나 이미 종료된 경우 `false`를 반환합니다.

<!-- A `workflow.RunID` is a string, so you may keep one on a model to find or cancel the run later. Add a nullable `onboarding_run_id` column in a migration, then add the field to your model: -->
`workflow.RunID`는 문자열이므로 모델에 저장해 두었다가 나중에 실행을 찾거나 취소할 수 있습니다. 마이그레이션에서 null을 허용하는 `onboarding_run_id` 열을 추가한 다음 모델에 필드를 추가하세요:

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
| 명령어 | 설명 |
| --- | --- |
| `workflow:list` | 실행 목록을 최신순으로 나열합니다. `--status failed`, `--name orders.checkout`, `--attribute tenant=acme`을 사용하여 실행을 선택합니다. |
| `workflow:show ID` | 실행의 입력, 상태, 속성, 출력 또는 오류와 각 단계의 시도 횟수, 시간, 오류를 표시합니다. |
| `workflow:retry ID` | 실패한 실행을 실패한 단계부터 계속합니다. 이전 단계의 결과는 유지되며, 실패한 단계의 시도 횟수는 복원됩니다. |
| `workflow:cancel ID` | 완료되지 않은 실행을 취소합니다. 이유를 명시하려면 `--reason`을 전달하세요. |
| `workflow:recover` | 절전, 시간 초과, 재시도 또는 재개 시점이 되었지만 깨우기가 대기열에 등록되지 않은 실행을 대기열에 추가합니다. |
| `workflow:prune` | 종료된 지 24시간이 넘은 실행을 삭제합니다. `--hours 72`로 경과 시간 기준을 변경하고, `--resumes 720`로 어떤 실행에서도 사용하지 않은 재개 항목을 삭제합니다. |

<!-- Pass `--json` to `workflow:list` or `workflow:show` to print one line of JSON, for scripts and dashboards. -->
스크립트와 대시보드용으로 JSON 한 줄을 출력하려면 `workflow:list` 또는 `workflow:show`에 `--json`을 전달하세요.

<!-- Without IDs, `workflow:cancel` cancels the unfinished runs that `--status`, `--name`, and `--attribute` select, up to `--limit`, which is 50 by default. It asks before it cancels them, unless you pass `--force`: -->
ID를 지정하지 않으면 `workflow:cancel`은 `--status`, `--name`, `--attribute`이 선택한 미완료 실행을 `--limit`까지 취소하며, 기본값은 50입니다. `--force`을 전달하지 않으면 취소하기 전에 확인을 요청합니다:

```shell
go run . workflow:cancel --attribute tenant=acme --reason "the tenant closed their account"
```

<!-- Wake-ups are delayed queue jobs, so a worker that crashes between saving a run and queueing its wake-up, or a queue that someone cleared, can leave a run stranded. [Schedule](scheduling.md) `workflow:recover` and `workflow:prune` in `commands/schedule.go` to recover stranded runs and keep your workflow tables small: -->
깨우기는 지연된 큐 작업이므로, 워커가 실행을 저장한 뒤 깨우기를 큐에 넣기 전에 비정상 종료되거나 누군가 큐를 비우면 실행이 멈춘 채로 남을 수 있습니다. 멈춘 실행을 복구하고 워크플로 테이블의 크기를 작게 유지하려면 `commands/schedule.go`에서 `workflow:recover`과 `workflow:prune`을 [Schedule](scheduling.md)하세요:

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
Laravel은 실행이 끝날 때 [events](events.md)을 디스패치합니다. 워크플로가 반환되면 `workflow.RunCompleted`을, 실행이 최종적으로 실패하고 해당 실행의 `Failed` 메서드가 실행된 후에는 `workflow.RunFailed`을, 실행이 취소되면 해당 실행의 `Reason`과 함께 `workflow.RunCancelled`을 디스패치합니다. Laravel은 실패한 실행의 오류를 [error reporting](errors.md)에도 보고합니다. 리스너는 활성 테넌트처럼 실행이 시작될 때 사용된 [context values](context.md)을 전달받으므로, 로그 항목에도 해당 정보가 포함됩니다:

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
실행이 진행될 때마다 `workflow orders.checkout`처럼 워크플로 이름을 딴 [tracing](tracing.md) 스팬이 생성되고, 단계의 각 시도에는 `step charge card` 같은 하위 스팬이 생성됩니다. 스팬은 실행 ID, 단계 이름, 시도 번호를 기록합니다. 진행이나 시도가 실패하면 해당 스팬은 실패로 표시됩니다.

<a name="writing-a-store"></a>
<!-- ## Writing a store -->
## Writing a store

<!-- To keep runs in another backend, such as DynamoDB, write a type that implements `workflow.Store`. Laravel replays runs, retries steps, encodes values, and dispatches jobs, so a store only keeps runs and coordinates three operations that must be atomic: claiming a run's lease, numbering a token's values, and matching a wait with a resume for one token. The `workflow.Store` documentation describes each method's contract. -->
DynamoDB 같은 다른 백엔드에 실행을 보관하려면 `workflow.Store`을 구현하는 타입을 작성하세요. Laravel이 실행을 재생하고, 단계를 재시도하고, 값을 인코딩하고, 작업을 디스패치하므로, 저장소는 실행을 보관하고 원자적으로 수행되어야 하는 세 가지 작업만 조율합니다. 이 작업은 실행의 임대권 확보, 토큰 값에 번호 부여, 하나의 토큰에 대한 대기와 재개 연결입니다. `workflow.Store` 문서에서 각 메서드의 계약을 설명합니다.

<!-- `workflowtest.StoreContract` checks a store against that contract. Run it in a test against an empty store: -->
`workflowtest.StoreContract`은 저장소가 해당 계약을 준수하는지 검사합니다. 테스트에서 빈 저장소를 대상으로 실행하세요:

```go
func TestDynamoStore(t *testing.T) {
	workflowtest.StoreContract(t, t.Context(), dynamo.NewStore(testTable(t)))
}
```

<!-- Then use the store, by setting `WorkflowStore` in your application's options, or by registering it from a package with `app.WorkflowStore` so `WORKFLOW_STORE` may name it. -->
그런 다음 애플리케이션 옵션에서 `WorkflowStore`을 설정하거나, `WORKFLOW_STORE`에서 이름으로 지정할 수 있도록 패키지에서 `app.WorkflowStore`으로 등록하여 저장소를 사용하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In tests, Laravel uses the `memory` workflow store and the `sync` queue connection by default, so your workflow tests need neither database tables nor a worker. -->
테스트에서 Laravel은 기본적으로 `memory` 워크플로 저장소와 `sync` 큐 연결을 사용하므로, 워크플로 테스트에는 데이터베이스 테이블도 워커도 필요하지 않습니다.

<a name="faking-starts"></a>
<!-- ### Faking starts -->
### Faking starts

<!-- When you test a handler and only need to know that it started a workflow, call `workflowtest.New`. The fake records the runs your application starts, without saving or running them: -->
핸들러를 테스트할 때 워크플로를 시작했는지만 확인하면 되는 경우 `workflowtest.New`를 호출하세요. 이 페이크는 애플리케이션이 시작하는 실행을 저장하거나 수행하지 않고 기록합니다:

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
이 페이크는 `AssertStartedTimes`, `AssertNotStarted`, `AssertNothingStarted`도 제공합니다. 일부 워크플로만 페이크로 대체하고 나머지는 시작하도록 하려면 `workflowtest.Only` 또는 `workflowtest.Except`를 전달하세요.

<a name="running-a-workflow-in-a-test"></a>
<!-- ### Running a workflow in a test -->
### Running a workflow in a test

<!-- `workflowtest.Start` starts a run and advances it until it completes or suspends. You may then move the clock with `client.Travel`, and call the run's `Advance` as a worker that wakes the run would: -->
`workflowtest.Start`는 실행을 시작하고 완료되거나 일시 중단될 때까지 진행합니다. 그런 다음 `client.Travel`로 시간을 이동하고, 실행을 깨우는 워커가 하듯이 해당 실행의 `Advance`를 호출할 수 있습니다:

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
실행은 `AssertCompletedWith`, `AssertFailed`, `AssertFailedWith`, `AssertCancelled`, `AssertRetrying`, `AssertStepRan`, `AssertStepNotRan`, `AssertStepTries`도 제공합니다. 각각 실행을 반환하므로 연쇄 호출할 수 있습니다.

<!-- Steps have names, so a test may replace a step's output with `workflowtest.WithStep` instead of faking the service the step calls: -->
단계에는 이름이 있으므로, 테스트에서 단계가 호출하는 서비스를 페이크로 대체하는 대신 `workflowtest.WithStep`로 단계의 출력을 대체할 수 있습니다:

```go
run := workflowtest.Start(client, workflows.Checkout{OrderID: 1},
	workflowtest.WithStep("charge card", workflows.Receipt{ID: "re_1"}),
)
```

<!-- A replaced step records as completed after 0 tries, so `run.AssertStepTries("charge card", 0)` checks that the test's output was used. -->
대체된 단계는 0번 시도한 후 완료된 것으로 기록되므로, `run.AssertStepTries("charge card", 0)`는 테스트의 출력이 사용되었는지 확인합니다.

<a name="testing-waits-and-resumes"></a>
<!-- ### Testing waits and resumes -->
### Testing waits and resumes

<!-- When a workflow waits with `WaitFor` or reads an inbox, check its token with `run.AssertWaitingFor`, then call `run.Resume` with a value. `Resume` gives the token the value and advances the run at once: -->
워크플로가 `WaitFor`로 대기하거나 인박스를 읽을 때는 `run.AssertWaitingFor`로 해당 토큰을 확인한 다음, 값을 전달하여 `run.Resume`를 호출하세요. `Resume`는 토큰에 값을 전달하고 즉시 실행을 진행합니다:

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
[inbox](#inboxes)의 경우, 각 값에 대해 순서대로 `run.Resume`을 한 번씩 호출합니다:

```go
token := workflows.VotesFor(42)
run := workflowtest.Start(client, workflows.ApproveLargeExpense{ExpenseID: 42})
run.AssertWaitingFor(token)

run.Resume(token, workflows.Vote{ApproverID: 1, Approve: true}).AssertWaitingFor(token)
run.Resume(token, workflows.Vote{ApproverID: 2, Approve: true}).AssertCompletedWith(workflows.Outcome("approved"))
```

<!-- To test what happens when a `WaitWithin` times out, travel past the timeout and advance the run without resuming it: -->
`WaitWithin`의 시간이 초과되었을 때 어떤 일이 일어나는지 테스트하려면, 시간을 제한 시간 이후로 이동하고 실행을 재개하지 않은 채 진행합니다:

```go
run := workflowtest.Start(client, workflows.ApproveExpense{ExpenseID: 42})

client.Travel(4 * 24 * time.Hour)
run.Advance().AssertCompleted()
```
