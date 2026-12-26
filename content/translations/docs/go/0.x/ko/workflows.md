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
애플리케이션의 일부 프로세스는 몇 초가 아니라 며칠에 걸쳐 진행됩니다. 새 사용자 온보딩에는 환영 이메일을 보내고 3일을 기다린 다음, 아직 프로젝트를 만들지 않았다면 시작 팁을 보내는 과정이 포함될 수 있습니다. [queued jobs](queues.md)만으로 이 흐름을 만들려면 지연된 잡을 연결하고, 상태 컬럼으로 진행 상황을 추적하고, 도중에 진행이 멈춘 사용자를 점검해야 합니다.

<!-- A workflow lets you write the whole flow as one Go method. Laravel runs each step once, saves what it returned, and carries the run across sleeps, webhooks, deploys, and worker restarts: -->
워크플로를 사용하면 전체 흐름을 하나의 Go 메서드로 작성할 수 있습니다. Laravel은 각 단계를 한 번 실행하고 반환값을 저장하며, 슬립, 웹훅, 배포, 워커 재시작을 거쳐도 실행을 이어 갑니다.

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
워크플로는 기존 큐 워커와 연결에서 실행되므로 새로 배포할 것이 없습니다. 실행을 진행하는 각 처리는 큐에 넣은 잡입니다. 워커는 `Handle`을 처음부터 호출하고, 이미 실행한 단계는 기록된 결과를 반환하며, 아직 실행하지 않은 첫 단계를 실행합니다.

<!-- When the run reaches a sleep, a wait, or a step's retry backoff, it suspends. The operation never returns, the worker finishes the job, and Laravel queues the next advance for when the run has something to do. No worker sits idle while a workflow sleeps, so a run that waits two weeks uses nothing in the meantime. -->
슬립, 대기 또는 단계의 재시도 백오프에 도달하면 실행은 일시 중단됩니다. 해당 연산은 반환하지 않고 워커가 잡을 끝내며, Laravel은 실행이 할 일이 생기는 시점에 다음 진행을 큐에 넣습니다. 워크플로가 슬립하는 동안 워커가 유휴 상태로 기다리지 않으므로, 2주 동안 대기하는 실행도 그 사이에는 리소스를 사용하지 않습니다.

<a name="setup"></a>
<!-- ## Setup -->
## Setup

<!-- Workflows need a [queue worker](queues.md#running-the-worker) on a connection that can delay jobs (`database`, `redis`, or `sqs`). -->
워크플로에는 작업을 지연시킬 수 있는 연결(`database`, `redis` 또는 `sqs`)에서 동작하는 [queue worker](queues.md#running-the-worker)이 필요합니다.

<!-- Laravel finds a run's workflow by its name when the worker advances it, so register a value of each workflow type with your application. Create `workflows/workflows.go` with a list of your workflows: -->
Laravel은 워커가 실행을 진행할 때 이름으로 해당 실행의 워크플로를 찾으므로, 각 워크플로 타입의 값을 애플리케이션에 등록하세요. 워크플로 목록을 담은 `workflows/workflows.go`을 만드세요:

```go
// workflows/workflows.go
package workflows

var All = []any{
	OnboardUser{},
	ApproveExpense{},
}
```

<!-- Then pass the list to your application in `bootstrap/app.go`: -->
그다음 `bootstrap/app.go`에서 목록을 애플리케이션에 전달하세요.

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
`database` 워크플로 저장소는 기본 데이터베이스 연결의 테이블 5개에 실행을 보관합니다. 새 애플리케이션에는 이 테이블이 없으므로 워크플로를 시작하기 전에 [migration](migrations.md)에서 `workflow.CreateTables`로 생성하세요.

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
`workflow.CreateTables`는 인덱스와 함께 `workflow_runs`, `workflow_steps`, `workflow_waits`, `workflow_resumes`, `workflow_attributes`를 생성합니다. 마이그레이션을 `migrations.All`에 추가한 뒤 `laravel migrate`를 실행하세요. 이 테이블을 다른 데이터베이스 연결에 보관하려면 `DB_WORKFLOW_CONNECTION`을 해당 연결 이름으로 설정하세요.

<a name="choosing-a-store"></a>
<!-- ### Choosing a store -->
### Choosing a store

<!-- By default, Laravel keeps workflow runs in the `database` store, and switches to the `memory` store in tests, so your workflow tests need no tables. Set `WORKFLOW_STORE` to choose another store. The `memory` store loses every run when the process exits, so never use it in production. -->
Laravel은 기본적으로 워크플로 실행을 `database` 저장소에 보관하고 테스트에서는 `memory` 저장소로 전환하므로, 워크플로 테스트에 테이블이 필요하지 않습니다. 다른 저장소를 선택하려면 `WORKFLOW_STORE`를 설정하세요. `memory` 저장소는 프로세스가 종료되면 모든 실행을 잃으므로 프로덕션에서는 절대 사용하지 마세요.

<!-- Register a [store you wrote](#writing-a-store) by name in the `Register` option of `bootstrap/app.go`, then select it with `WORKFLOW_STORE=dynamodb`: -->
`bootstrap/app.go`의 `Register` 옵션에서 [store you wrote](#writing-a-store)를 이름으로 등록한 뒤 `WORKFLOW_STORE=dynamodb`로 선택하세요.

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
`WORKFLOW_STORE`가 저장소를 선택하므로 테스트에서는 자동으로 선택되는 `memory` 저장소를 계속 사용합니다. [package](packages.md)도 같은 방식으로 `Register` 메서드 안의 `app.WorkflowStore`를 통해 저장소를 등록합니다.

<a name="defining-workflows"></a>
<!-- ## Defining workflows -->
## Defining workflows

<!-- Like a [job](queues.md#creating-jobs), a workflow is a struct whose fields are its input. Its `Handle` method does the work. Place each workflow in its own file in the `workflows` directory, and register a value of it in `workflows.All`. -->
[job](queues.md#creating-jobs)처럼 워크플로는 필드가 입력인 구조체입니다. `Handle` 메서드가 작업을 수행합니다. 각 워크플로를 `workflows` 디렉터리의 개별 파일에 배치하고 그 값을 `workflows.All`에 등록하세요.

<!-- `Handle` receives the `*workflow.Run`, whose methods are the workflow's durable operations: steps, sleeps, and waits. It returns an error, or a value and an error. A returned value is the run's output, which [`workflow.Find`](#inspecting-and-cancelling-runs) and `workflow:show` show. A returned error fails the run. -->
`Handle`는 `*workflow.Run`을 받으며, 그 메서드는 워크플로의 영속적인 연산인 단계 실행, 일시 중지, 대기를 수행합니다. 오류 또는 값과 오류를 반환합니다. 반환된 값은 실행의 출력이며, [`workflow.Find`](#inspecting-and-cancelling-runs)와 `workflow:show`에서 표시됩니다. 오류가 반환되면 실행이 실패합니다.

<!-- Laravel encodes the workflow's fields as JSON when the run starts and decodes them on every advance, so give the fields `json` tags and keep them to plain data like IDs. Inside a step, read your services and database through the step's `ctx`, for example `services.From(ctx)`. For example, here is a complete workflow file that charges an order, emails the receipt, and returns the receipt as the run's output: -->
Laravel은 실행이 시작될 때 워크플로의 필드를 JSON으로 인코딩하고 실행이 진행될 때마다 디코딩하므로, 필드에 `json` 태그를 지정하고 ID 같은 단순한 데이터만 담으세요. 단계 내에서는 해당 단계의 `ctx`를 통해 서비스와 데이터베이스에 접근하세요. 예를 들면 `services.From(ctx)`처럼 사용합니다. 다음은 주문 대금을 청구하고, 영수증을 이메일로 보내고, 영수증을 실행의 출력으로 반환하는 완전한 워크플로 파일의 예입니다:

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
Laravel은 패키지 경로와 타입을 바탕으로 워크플로의 이름을 지정하고(예: `app/workflows.Checkout`), 각 실행에 그 이름을 저장합니다. 타입의 이름을 바꾸거나 위치를 옮기면 기존 실행에는 아무것도 응답하지 않는 이름이 남게 되므로, 위치를 옮길 가능성이 있는 워크플로에는 `WorkflowName` 메서드를 정의하세요. 워크플로의 작업을 전용 큐로 보내려면 `WorkflowOptions` 메서드도 추가하세요:

```go
func (Checkout) WorkflowName() string {
	return "orders.checkout"
}

func (Checkout) WorkflowOptions() workflow.Options {
	return workflow.Options{Queue: "workflows"}
}
```

<!-- A workflow may also have a `Failed` method, which Laravel calls once after the run fails for good, for example to mark the order as failed so your support team sees it: -->
워크플로에는 `Failed` 메서드도 정의할 수 있습니다. Laravel은 실행이 최종적으로 실패한 후 이 메서드를 한 번 호출합니다. 예를 들어, 지원팀이 확인할 수 있도록 주문을 실패 상태로 표시할 수 있습니다:

```go
func (c Checkout) Failed(ctx context.Context, err error) error {
	_, updateErr := db.Table("orders").
		WhereEq("id", c.OrderID).
		Update(ctx, db.Values{"status": "failed"})

	return updateErr
}
```

<!-- Laravel reports an error that `Failed` returns to your [error reporting](errors.md). To act on every run that fails, rather than one workflow's, listen for [`workflow.RunFailed`](#events). -->
Laravel은 `Failed`가 반환한 오류를 [error reporting](errors.md)에 보고합니다. 특정 워크플로뿐 아니라 실패하는 모든 실행에 대응하려면 [`workflow.RunFailed`](#events)를 수신하세요.

<a name="starting-runs"></a>
<!-- ## Starting runs -->
## Starting runs

<!-- To start a run, pass the workflow to `workflow.Start`, as you'd dispatch a job. `Start` saves the run, queues its first advance, and returns the run's ID: -->
실행을 시작하려면 잡을 디스패치하듯 `workflow.Start`에 워크플로를 전달하세요. `Start`는 실행을 저장하고 첫 진행을 큐에 넣은 뒤 실행 ID를 반환합니다.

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
실행의 잡을 특정 큐 연결이나 큐로 보내거나 실행 시작을 지연할 수 있습니다. 시작할 때 선택한 연결과 큐는 실행의 전체 수명 동안 적용됩니다.

```go
id, err := workflow.OnConnection("redis").
	OnQueue("workflows").
	Delay(time.Hour).
	Start(r, workflows.OnboardUser{UserID: user.ID})
```

<!-- To start the run at a set time, like when a team's trial ends, use `DelayUntil`: -->
팀의 체험 기간이 끝나는 시점처럼 지정된 시간에 실행을 시작하려면 `DelayUntil`을 사용하세요:

```go
id, err := workflow.DelayUntil(team.TrialEndsAt).
	Start(r, workflows.ConvertTrial{TeamID: team.ID})
```

<!-- A run started inside `db.Transaction` waits for the transaction to commit, and doesn't start at all if it rolls back, as [dispatching a job](queues.md#jobs-and-database-transactions) does. Laravel also keeps the request's [context values](context.md#adding-to-the-context), like the active tenant, and restores them on every advance of the run. -->
`db.Transaction` 내부에서 시작된 실행은 [dispatching a job](queues.md#jobs-and-database-transactions)와 마찬가지로 트랜잭션이 커밋될 때까지 기다리며, 롤백되면 아예 시작되지 않습니다. Laravel은 활성 테넌트 같은 요청의 [context values](context.md#adding-to-the-context)도 보관하고, 실행이 진행될 때마다 이를 복원합니다.

<a name="starting-a-run-once"></a>
<!-- ### Starting a run once -->
### Starting a run once

<!-- A form submitted twice, or a webhook delivered twice, could start the same workflow twice. To prevent a second run, start it with `workflow.StartOnce` and a key. If an unfinished run already holds the key, `StartOnce` saves nothing and returns that run: -->
폼이 두 번 제출되거나 웹훅이 두 번 전달되면 같은 워크플로가 두 번 시작될 수 있습니다. 두 번째 실행을 막으려면 키와 함께 `workflow.StartOnce`로 시작하세요. 미완료 실행이 이미 키를 가지고 있다면 `StartOnce`는 아무것도 저장하지 않고 해당 실행을 반환합니다.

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
`started.Outcome`은 `workflow.StartedNew` 또는 `workflow.StartedExisting`이며, `started.ID`는 새 실행 또는 키를 보유한 실행의 ID입니다. 실행은 완료, 실패 또는 취소되면 키를 해제하므로 거절된 경비를 다시 제출하면 새 실행이 시작됩니다. `db.Transaction` 안에서는 `StartOnce`가 `workflow.StartedOnCommit`을 반환하고 트랜잭션 커밋 시 키를 확인합니다.

<a name="attributes"></a>
<!-- ### Attributes -->
### Attributes

<!-- Attributes are short labels on a run, like its tenant or the stage it's in. You may select runs by their attributes with `workflow:list --attribute`, and read them in `workflow:show` and `RunInfo.Attributes`. To give a run attributes when it starts, use `workflow.Attribute`: -->
속성은 테넌트나 현재 단계처럼 실행에 붙이는 짧은 레이블입니다. `workflow:list --attribute`으로 속성을 기준으로 실행을 선택하고, `workflow:show` 및 `RunInfo.Attributes`에서 속성을 읽을 수 있습니다. 실행이 시작될 때 속성을 지정하려면 `workflow.Attribute`을 사용하세요:

```go
id, err := workflow.Attribute("tenant", "acme").
	Attribute("plan", "pro").
	Start(r, workflows.OnboardUser{UserID: user.ID})
```

<!-- You may also change a run's attributes as it progresses, so the people running your application can see what stage a run is in without reading its steps. Setting an attribute again replaces its value: -->
진행 중에 실행의 속성을 바꿀 수도 있습니다. 그러면 애플리케이션 운영자가 단계를 읽지 않고도 현재 진행 상황을 확인할 수 있습니다. 속성을 다시 설정하면 기존 값을 대체합니다.

```go
if _, err := run.Step("charge card", c.chargeCard); err != nil {
	return err
}
run.SetAttribute("phase", "shipping")
```

<!-- Laravel saves the attributes whenever an advance ends, by sleeping, waiting, completing, or failing. Keep attribute values short and free of sensitive data, since they stay with the run for as long as you keep it. -->
Laravel은 슬립, 대기, 완료 또는 실패로 한 번의 진행이 끝날 때마다 속성을 저장합니다. 속성은 실행을 보관하는 동안 함께 유지되므로 짧게 작성하고 민감한 데이터를 포함하지 마세요.

<a name="deleting-a-runs-data"></a>
<!-- ### Deleting a run's data -->
### Deleting a run's data

<!-- A run keeps its input, its steps' outputs, and its own output until `workflow:prune` deletes it. For a workflow that handles sensitive data, such as bank details, start the run with `PurgeWhenFinished`, which deletes that data as soon as the run completes, fails, or is cancelled: -->
실행은 `workflow:prune`이 삭제할 때까지 입력, 단계의 출력, 자체 출력을 보관합니다. 은행 정보처럼 민감한 데이터를 처리하는 워크플로는 `PurgeWhenFinished`로 시작하세요. 그러면 실행이 완료, 실패 또는 취소되는 즉시 해당 데이터를 삭제합니다.

```go
id, err := workflow.PurgeWhenFinished().
	Start(r, workflows.VerifyBankAccount{AccountID: account.ID})
```

<!-- The run keeps its ID, status, attributes, and the names and times of its steps, so `workflow:list` and `workflow:show` still show it, with `<data deleted>` in place of its input. Its `RunInfo.Purged` is `true` and its `Output` is empty, so save any output you need from inside a step. A purged run that failed can't be retried. -->
실행의 ID, 상태, 속성, 단계 이름과 시간은 유지되므로 `workflow:list`와 `workflow:show`는 입력 대신 `<data deleted>`를 표시하며 실행을 계속 보여 줍니다. `RunInfo.Purged`는 `true`이고 `Output`은 비어 있으므로 필요한 출력은 단계 안에서 저장하세요. 데이터를 삭제한 실패 실행은 재시도할 수 없습니다.

<a name="steps"></a>
<!-- ## Steps -->
## Steps

<!-- `run.Step` runs a function once and saves what it returns under the step's name. On later advances, `Step` returns the saved value without calling the function again. The function receives a `ctx` of its own and returns a value and an error, so it may be a method of the workflow or an inline function: -->
`run.Step`은 함수를 한 번 실행하고 반환값을 단계 이름 아래 저장합니다. 이후 진행에서는 `Step`이 함수를 다시 호출하지 않고 저장된 값을 반환합니다. 함수는 자체 `ctx`를 받고 값과 오류를 반환하므로, 워크플로의 메서드나 인라인 함수를 사용할 수 있습니다.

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
값은 첫 번째 진행을 포함해 진행할 때마다 JSON을 거치므로, `json` 태그가 있는 구조체처럼 JSON으로 인코딩한 뒤 다시 디코딩해도 유지되는 타입을 반환하세요. 오류 외에는 아무것도 반환하지 않는 스텝에는 `run.Do`을 사용하세요:

```go
if err := run.Do("send receipt", c.sendReceipt(receipt)); err != nil {
	return err
}
```

<!-- Step names identify the saved results across advances, show in `workflow:show`, and let tests replace a step's output. Each name must be unique within a run, so include an index or a key when you call a step in a loop: -->
단계 이름은 여러 진행에 걸쳐 저장된 결과를 식별하고 `workflow:show`에 표시되며, 테스트에서 단계 출력을 대체할 때 사용됩니다. 각 이름은 실행 안에서 고유해야 하므로 반복문에서 단계를 호출할 때 인덱스나 키를 포함하세요.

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
Laravel은 실패한 단계를 기본적으로 최대 세 번 시도합니다. 두 번째 시도 전에는 10초, 세 번째 전에는 1분을 기다리며, 패닉도 실패한 시도로 계산합니다. 단계의 시도 횟수, 백오프, 한 시도가 실행될 수 있는 시간을 변경할 수 있습니다.

```go
receipt, err := run.Step("charge card", c.chargeCard,
	workflow.Tries(5),
	workflow.Backoff(10*time.Second, time.Minute, 10*time.Minute),
	workflow.Timeout(30*time.Second),
)
```

<!-- The run suspends during each backoff, so no worker is held while it waits. When the backoff runs out of waits, the last one repeats. A try that outlives its timeout fails, and its `ctx` ends. -->
각 백오프 동안 실행은 일시 중단되므로 대기 중 워커를 점유하지 않습니다. 백오프에 지정한 대기 시간을 모두 사용하면 마지막 시간을 반복합니다. 타임아웃을 넘긴 시도는 실패하고 해당 `ctx`도 종료됩니다.

<!-- Some services tell you when to try again, such as an API whose `429` response has a `Retry-After` header. To wait that long in place of the step's backoff, return the error through `workflow.RetryAfter`, or `workflow.RetryAt` with a time. The try still counts toward the step's tries: -->
`429` 응답에 `Retry-After` 헤더를 포함하는 API처럼 다시 시도할 시점을 알려 주는 서비스가 있습니다. 단계의 백오프 대신 그 시간만큼 기다리려면 `workflow.RetryAfter`로 오류를 반환하거나, 시각을 지정한 `workflow.RetryAt`을 사용하세요. 해당 시도도 단계의 시도 횟수에 포함됩니다.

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
`res.RetryAfter`는 `Retry-After` 헤더가 있는 `429` 또는 `503` 응답에서만 대기 시간을 알려 줍니다. 다른 실패 응답은 `EnsureSuccessful`을 통해 해당 시도를 실패시키고, 단계는 백오프 후 다시 시도합니다.

<!-- If a worker crashes after a step's work is done but before Laravel saves its result, the step runs again, so make your steps safe to repeat. Inside a step, `workflow.CurrentStep(ctx)` returns the try in progress. Its `Key` combines the run's ID and the step's name, and stays the same across tries, so you may pass it to a payment provider as an idempotency key to keep a retry from charging twice: -->
단계의 작업이 끝난 후 Laravel이 결과를 저장하기 전에 워커가 비정상 종료되면 단계가 다시 실행되므로, 반복해도 안전하게 만드세요. 단계 안의 `workflow.CurrentStep(ctx)`는 진행 중인 시도를 반환합니다. `Key`는 실행 ID와 단계 이름을 조합하며 여러 시도에서도 동일합니다. 따라서 결제 프로바이더에 멱등성 키로 전달하여 재시도 시 이중 결제를 방지할 수 있습니다.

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
`CurrentStep(ctx).Number`은 1부터 시작하는 시도 번호이며, 이를 확인하여 마지막 시도에서 스텝이 수행하는 작업을 바꿀 수 있습니다.

<a name="permanent-step-failures"></a>
<!-- ### Permanent step failures -->
### Permanent step failures

<!-- Some errors won't go away with another try, like a card that the bank declined. To fail the step at once, return the error through `workflow.Fatal`: -->
은행에서 거절한 카드처럼 다시 시도해도 해결되지 않는 오류가 있습니다. 스텝을 즉시 실패 처리하려면 `workflow.Fatal`을 통해 오류를 반환하세요:

```go
receipt, err := gateway.Charge(ctx, c.OrderID)
if errors.Is(err, gateway.ErrDeclined) {
	return Receipt{}, workflow.Fatal(err)
}
```

<!-- When a step runs out of tries or returns a `Fatal` error, `Step` returns a `*workflow.StepFailedError`, which holds the step's name and its last error. Returning it from `Handle` fails the run. On every later advance, the step returns the same error, so code that checks it takes the same branch each time. -->
단계가 시도 횟수를 모두 소진하거나 `Fatal` 오류를 반환하면 `Step`은 단계 이름과 마지막 오류를 담은 `*workflow.StepFailedError`를 반환합니다. `Handle`에서 이를 반환하면 실행이 실패합니다. 이후의 모든 진행에서도 같은 오류를 반환하므로 오류를 확인하는 코드는 항상 같은 분기를 따릅니다.

<!-- That lets you write compensating steps in plain Go. For example, a travel booking workflow may cancel the flight when booking the hotel fails: -->
이를 통해 일반 Go 코드로 보상 단계를 작성할 수 있습니다. 예를 들어 여행 예약 워크플로에서 호텔 예약이 실패하면 항공편을 취소할 수 있습니다.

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
`"cancel flight"`는 일반 단계이므로 Laravel은 `"book flight"`, `"book hotel"`과 마찬가지로 재시도하고 결과를 저장합니다.

<a name="parallel-steps"></a>
<!-- ### Parallel steps -->
### Parallel steps

<!-- `run.Go` runs a step in a goroutine of its own, so several steps run at the same time on the current worker. It returns a task, and the task's `Wait` returns what the step returned: -->
`run.Go`는 자체 고루틴에서 단계를 실행하므로 현재 워커에서 여러 단계를 동시에 실행할 수 있습니다. 태스크를 반환하며, 태스크의 `Wait`는 단계가 반환한 값을 반환합니다.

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
다음 연산 전에 모든 태스크를 기다리세요. 한 태스크의 단계가 재시도를 위해 기다려야 한다면 다른 태스크가 끝난 뒤 실행이 일시 중단되며, 다른 태스크의 결과는 다음 진행을 위해 보관됩니다.

<!-- To spread work across many queue workers and wait for all of it, dispatch a [job batch](queues.md#job-batches) inside a step, and wait for a token that the batch's `Then` callback [resumes](#waiting-and-resuming). Laravel runs the callback as a queued job, so list its type in `jobs.All`: -->
여러 큐 워커에 작업을 분산하고 모두 끝날 때까지 기다리려면, 단계 안에서 [job batch](queues.md#job-batches)를 디스패치하고 배치의 `Then` 콜백이 [resumes](#waiting-and-resuming)하는 토큰을 기다리세요. Laravel은 콜백을 큐에 넣은 잡으로 실행하므로 해당 타입을 `jobs.All`에 등록하세요.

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
`Handle`은 매번 진행할 때 처음부터 실행되므로 같은 지점에 도달할 때마다 같은 경로를 따라야 합니다. Laravel은 가능한 항목을 검사하며, 위반한 규칙을 명시하는 오류로 실행을 실패시킵니다.

<!--
- **Do all I/O inside steps.** A query or an HTTP call outside a step may return something different on the next advance.
- **Branch only on the workflow's fields and on what steps, sleeps, and waits returned.** Read the time and random values inside steps. `run.ID()` and `run.StartedAt()` return the same values on every advance, so you may use them anywhere.
- **Give each step and sleep its own name, and wait for each token once.** Reusing a step's name or a wait's token fails the run, as does reading one token's inbox through two inboxes.
- **Run steps in goroutines only through `run.Go`, and wait for each task before you sleep or generate a token.** An unnamed sleep or a `run.NewToken` call while a task is outstanding fails the run, since its number could change on the next advance.
-->
- **모든 I/O는 스텝 안에서 수행하세요.** 스텝 밖에서 수행하는 쿼리나 HTTP 호출은 다음 진행 시 다른 결과를 반환할 수 있습니다.
- **워크플로의 필드와 스텝, 슬립, 대기가 반환한 값만을 기준으로 분기하세요.** 시간과 난수 값은 스텝 안에서 읽으세요. `run.ID()`과 `run.StartedAt()`은 진행할 때마다 같은 값을 반환하므로 어디서든 사용할 수 있습니다.
- **각 스텝과 슬립에 고유한 이름을 지정하고, 각 토큰은 한 번만 기다리세요.** 스텝 이름이나 대기 토큰을 재사용하면 실행이 실패하며, 두 개의 인박스를 통해 하나의 토큰에 해당하는 인박스를 읽는 경우에도 실행이 실패합니다.
- **고루틴에서 스텝을 실행할 때는 반드시 `run.Go`을 사용하고, 슬립하거나 토큰을 생성하기 전에 각 작업이 완료될 때까지 기다리세요.** 완료되지 않은 작업이 있는 동안 이름 없는 슬립을 수행하거나 `run.NewToken`을 호출하면 다음 진행 시 해당 번호가 달라질 수 있으므로 실행이 실패합니다.

<!-- When an operation suspends the run, it doesn't return, and code after it doesn't run in that advance. Deferred functions in `Handle` still run, so don't defer work that should happen once, like sending an email. -->
어떤 작업이 실행을 일시 중단하면 해당 작업은 반환하지 않으며, 그 뒤의 코드는 해당 진행에서 실행되지 않습니다. `Handle`에서 지연 실행하도록 지정한 함수는 여전히 실행되므로, 이메일 전송처럼 한 번만 수행해야 하는 작업은 지연 실행하도록 지정하지 마세요.

<a name="changing-a-workflow-with-runs-in-flight"></a>
<!-- ### Changing a workflow with runs in flight -->
### Changing a workflow with runs in flight

<!-- Workflows sleep and wait for days, so you'll often deploy a change to a workflow while some of its runs are in flight. When a sleeping run wakes, the worker runs your new `Handle`, and matches each step against the steps the run saved, by name. Adding and removing steps is safe, but renaming a step or changing what it returns needs care: -->
워크플로는 며칠 동안 슬립하거나 대기하므로 일부 실행이 진행 중인 상태에서 변경 사항을 배포하는 경우가 많습니다. 슬립 중인 실행이 깨어나면 워커는 새 `Handle`을 실행하고 이름으로 각 단계를 저장된 단계와 대조합니다. 단계의 추가와 제거는 안전하지만 이름이나 반환값을 바꿀 때는 주의가 필요합니다.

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
일정 기간 실행을 일시 중단하려면 `run.Sleep`을, 특정 시점까지 중단하려면 `run.SleepUntil`을 호출하세요. Laravel은 도달한 순서대로 슬립에 번호를 매기므로 `workflow:show`에는 `sleep 1`, `sleep 2` 등으로 표시됩니다. 대신 `workflow.Named`로 이름을 지정할 수도 있습니다.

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
슬립은 지연된 큐 잡이므로 잡을 지연할 수 있는 큐 연결이 필요합니다. SQS FIFO 큐는 이를 지원하지 않습니다. `sync` 연결은 디스패치 즉시 각 잡을 실행하므로, 테스트나 `workflow:recover`가 진행할 때까지 첫 번째 슬립에서 실행이 멈춥니다.

<a name="waiting-and-resuming"></a>
<!-- ## Waiting and resuming -->
## Waiting and resuming

<!-- Some workflows wait for a person or another service, such as a manager who approves an expense. `run.WaitFor` suspends the run until another part of your application gives the run's token a value with `workflow.Resume`. For example, this workflow waits for a manager's decision: -->
경비를 승인하는 관리자처럼 사람이나 다른 서비스를 기다리는 워크플로도 있습니다. `run.WaitFor`는 애플리케이션의 다른 부분이 `workflow.Resume`으로 실행 토큰에 값을 줄 때까지 실행을 일시 중단합니다. 예를 들어 다음 워크플로는 관리자의 결정을 기다립니다.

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
실행이 `WaitFor`에 도달하면 `expenses.42.decision`을 확보하고 완료, 실패 또는 취소될 때까지 토큰을 소유합니다. 이 예제에서 관리자에게 보낸 이메일은 실행을 재개하는 핸들러의 라우트로 연결됩니다.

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
`workflow.Resume`은 미완료 실행이 토큰을 소유하고 값을 받으면 `workflow.ResumeDelivered`를 반환합니다. 토큰을 소유한 미완료 실행이 없으면 아무것도 저장하지 않고 `workflow.ResumeNotFound`를 반환하므로, 이미 결정된 경비를 다시 클릭해도 이후 실행에 영향을 주지 않습니다. `db.Transaction` 안에서 `Resume`은 커밋을 기다리며 `workflow.ResumeOnCommit`을 반환합니다.

<!-- A token is an identifier, not a secret. Anyone who can reach the route can resume the run, so protect the route with a [policy](authorization.md) (for example, checking that the signed-in user manages the expense) or a [signed URL](urls.md#signed-urls). -->
토큰은 식별자이며 비밀 정보가 아닙니다. 라우트에 접근할 수 있는 사람은 누구나 실행을 재개할 수 있으므로, [policy](authorization.md)(예: 로그인한 사용자가 해당 경비를 관리하는지 확인) 또는 [signed URL](urls.md#signed-urls)로 라우트를 보호하세요.

<!-- A token like `expenses.42.decision` targets whichever unfinished run currently owns it, so an approval page left open in an old tab could still decide a newer run. If a page should only resume the run that rendered it, include the run's ID in the token and pass that token in the page's form or link (a [resume URL](#resume-urls) carries its token automatically): -->
`expenses.42.decision` 같은 토큰은 현재 해당 토큰을 소유한 미완료 실행을 대상으로 하므로, 이전 탭에 열어 둔 승인 페이지에서도 더 새로운 실행에 대한 결정을 내릴 수 있습니다. 페이지를 렌더링한 실행만 해당 페이지에서 재개할 수 있어야 한다면, 토큰에 실행 ID를 포함하고 해당 토큰을 페이지의 폼이나 링크로 전달하세요([resume URL](#resume-urls)에는 토큰이 자동으로 포함됩니다):

```go
token := workflow.Token[Decision](
	fmt.Sprintf("expenses.%d.decision.%s", a.ExpenseID, run.ID()),
)
decision, err := run.WaitFor(token)
```

<!-- Only one unfinished run may own a token at a time. If a second run waits for a token that another unfinished run already owns, the second run fails with an error naming the owner. Include the record's ID in your tokens, and use [`StartOnce`](#starting-a-run-once) when a record should have at most one unfinished run at a time. -->
하나의 토큰은 한 번에 하나의 미완료 실행만 소유할 수 있습니다. 다른 미완료 실행이 이미 소유한 토큰을 두 번째 실행이 기다리면 소유자를 명시하는 오류로 두 번째 실행이 실패합니다. 토큰에 레코드 ID를 포함하세요. 레코드별 미완료 실행이 한 번에 최대 하나여야 한다면 [`StartOnce`](#starting-a-run-once)를 사용하세요.

<!-- To stop waiting after a while, use `run.WaitWithin` with a timeout. It reports `false` when the time passes before a resume arrives: -->
일정 시간 뒤 대기를 중지하려면 타임아웃을 지정한 `run.WaitWithin`을 사용하세요. 재개 요청이 도착하기 전에 시간이 지나면 `false`를 반환합니다.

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
토큰을 기다리는 실행을 재개하기 전에 살펴보려면(예: 속성을 읽으려는 경우) `workflow.WaitingFor`를 호출하세요. 토큰을 [claimed](#early-resumes)했지만 아직 대기 지점에 도달하지 않은 실행을 포함해, 현재 토큰을 기다리는 실행이 없으면 `false`를 반환합니다:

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
실행이 대기에 도달하기 전에 재개 요청이 도착할 수 있습니다. 예를 들어 단계가 결제 프로바이더에 카드 결제를 요청하면, 단계가 끝나고 실행이 `WaitFor`에 도달하기 전에 프로바이더 웹훅이 도착할 수 있습니다. 아직 토큰을 소유한 실행이 없으므로 `workflow.Resume`은 `workflow.ResumeNotFound`를 반환합니다.

<!-- To capture early resumes, claim the token when you start the run with `workflow.ClaimToken`. The run owns the token immediately, and any values sent before it reaches `WaitFor` are queued in arrival order: -->
일찍 도착하는 재개 요청을 받으려면 실행을 시작할 때 `workflow.ClaimToken`으로 토큰을 확보하세요. 실행은 즉시 토큰을 소유하며, `WaitFor`에 도달하기 전에 전송된 값은 도착 순서대로 큐에 쌓입니다.

```go
id, err := workflow.ClaimToken(workflows.ChargedFor(order.ID)).
	Start(r, workflows.ChargeOrder{OrderID: order.ID})
```

<!-- Starting the run fails with a `*workflow.TokenOwnedError` if another unfinished run already owns the token. You may chain `ClaimToken` for each token the run will wait on. -->
다른 미완료 실행이 이미 토큰을 소유하면 실행 시작이 `*workflow.TokenOwnedError`로 실패합니다. 기다릴 각 토큰에 대해 `ClaimToken`을 연결할 수 있습니다.

<!-- If you do not know the token when the run starts, respond to the webhook with a non-`2xx` status when `workflow.Resume` returns `workflow.ResumeNotFound` so the provider retries once the run is waiting. [Webhook URLs](#webhook-urls) return `404 Not Found` automatically; in your own route, check the outcome: -->
시작 시 토큰을 알 수 없다면 `workflow.Resume`이 `workflow.ResumeNotFound`를 반환할 때 `2xx`가 아닌 상태로 웹훅에 응답하세요. 그러면 실행이 대기 상태가 된 뒤 프로바이더가 재시도할 수 있습니다. [Webhook URLs](#webhook-urls)는 자동으로 `404 Not Found`를 반환합니다. 직접 만든 라우트에서는 결과를 확인하세요.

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
`workflow.Token[T]`는 값의 타입도 지정하는 문자열입니다. 워크플로와 이를 재개하는 핸들러가 하나의 토큰을 공유하므로 컴파일러가 핸들러에서 `Decision`을 보내는지 검사하여 실행이 값을 디코딩할 때 실패하지 않게 합니다. 토큰을 반환하는 함수를 정의하고 양쪽에서 호출하세요.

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
토큰은 문자열이므로 모델이나 워크플로 구조체에 저장할 수 있습니다.

<!-- When no code of yours needs to know the token (for example, for a wait that only a [resume URL](#resume-urls) reaches), `run.NewToken` generates one from the run's ID: -->
코드에서 토큰을 알아야 할 필요가 없다면(예: [resume URL](#resume-urls)로만 접근하는 대기의 경우), `run.NewToken`가 실행 ID로 토큰을 생성합니다:

```go
decision := run.NewToken[Decision]()
```

<a name="resume-urls"></a>
<!-- ### Resume URLs -->
### Resume URLs

<!-- When a route exists only to resume a workflow, like the `Approve` handler above, Laravel can make signed URLs that resume the run for you. -->
위의 `Approve` 핸들러처럼 라우트가 워크플로를 재개하는 용도로만 존재한다면, Laravel이 실행을 재개하는 서명된 URL을 만들어 줄 수 있습니다.

<!-- `workflow.ResumeURL` returns a signed link that resumes the run with a fixed value, like an "Approve" button in an email. Build the URL inside the step that sends the email: -->
`workflow.ResumeURL`는 이메일의 "승인" 버튼처럼 고정된 값으로 실행을 재개하는 서명된 링크를 반환합니다. 이메일을 보내는 단계 안에서 URL을 생성하세요:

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
URL은 `GET`과 `POST` 요청에 `202 Accepted`로 응답하며, 토큰을 소유한 미완료 실행이 없으면 `404 Not Found`로 응답합니다. `HEAD` 요청은 아무것도 재개하지 않으므로 링크 검사기가 경비를 승인할 수 없습니다. 서명이 유효하지 않거나 만료된 요청은 `403`을 받습니다.

<a name="webhook-urls"></a>
<!-- #### Webhook URLs -->
#### Webhook URLs

<!-- `workflow.WebhookURL` returns a signed URL that another service may POST JSON to, and the run takes the request's body as its value. For example, this step sends a receipt to a scanning service with a callback URL, and the workflow waits for the scanner to POST back the receipt's total: -->
`workflow.WebhookURL`은 다른 서비스가 JSON을 POST할 수 있는 서명된 URL을 반환하며, 실행은 요청 본문을 값으로 받습니다. 예를 들어 다음 단계는 영수증과 콜백 URL을 스캔 서비스에 보내고, 워크플로는 스캐너가 영수증 총액을 POST로 반환할 때까지 기다립니다.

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
본문이 JSON이 아닌 요청은 `400`을 받고 실행은 계속 기다립니다. 실행은 다음 진행에서 본문을 토큰의 타입으로 디코딩하며, 디코딩할 수 없으면 실패합니다.

<a name="customizing-the-resume-response"></a>
<!-- #### Customizing the response -->
#### Customizing the response

<!-- To answer with a page of your own in place of the `202 Accepted` (for example, a "Thanks, the expense is approved" view), point the URL at one of your routes with `workflow.Through`, and give the route's parameters as names and values. The route's handler resumes the run with `workflow.Accept`, which checks the signature and returns the value: -->
`202 Accepted` 대신 자체 페이지로 응답하려면(예: "감사합니다. 경비가 승인되었습니다" 뷰), `workflow.Through`를 사용해 URL이 원하는 라우트를 가리키도록 하고 라우트 매개변수를 이름과 값으로 전달하세요. 라우트 핸들러는 `workflow.Accept`로 실행을 재개하며, 이는 서명을 확인하고 값을 반환합니다:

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
`Accept`는 서명이 유효하지 않거나 만료되면 `403`로 응답하는 오류를 반환하므로, `web.Fail`가 올바른 응답을 보냅니다. 토큰을 소유한 미완료 실행이 없으면 `resume.Outcome`는 `workflow.ResumeNotFound`가 됩니다. 예를 들어 실행이 완료된 후 관리자가 링크를 다시 클릭하는 경우가 이에 해당합니다. 라우트 미들웨어는 핸들러보다 먼저 실행되므로, 라우트에 `Authenticate`를 배치하면 로그인한 사용자만 실행을 재개할 수 있습니다.

<!-- The signature proves only that your application made the URL, not who opened it, so anyone with the link can resume the run, including an email provider's link scanner. For a sensitive approval, put the route behind `Authenticate`, or link to a page whose form calls `workflow.Resume`. -->
서명은 애플리케이션이 URL을 만들었다는 사실만 증명하며, 누가 열었는지는 증명하지 않습니다. 따라서 이메일 제공업체의 링크 스캐너를 포함해 링크를 가진 누구나 실행을 재개할 수 있습니다. 민감한 승인의 경우 라우트에 `Authenticate`를 적용하거나, 폼에서 `workflow.Resume`를 호출하는 페이지로 연결하세요.

<a name="inboxes"></a>
<!-- ### Inboxes -->
### Inboxes

<!-- `run.WaitFor` waits for one value. To receive many values over time, such as votes or replies, open an inbox for the token with `run.Inbox`. Each call to the inbox's `Next` suspends the run until the next value arrives, and returns the values in the order they arrived. -->
`run.WaitFor`는 값 하나를 기다립니다. 투표나 답변처럼 시간에 걸쳐 여러 값을 받으려면 `run.Inbox`로 토큰의 받은 편지함을 여세요. 받은 편지함의 `Next`를 호출할 때마다 다음 값이 도착할 때까지 실행을 일시 중단하고 도착 순서대로 값을 반환합니다.

<!-- For example, a large expense might need two managers to approve it. This workflow asks the approvers, then reads their votes. It rejects the expense as soon as anyone votes no, approves it once two different managers vote yes, and expires it when five days pass without a vote: -->
예를 들어 고액 경비에는 관리자 두 명의 승인이 필요할 수 있습니다. 이 워크플로는 승인자에게 요청한 뒤 투표를 읽습니다. 누군가 반대하면 즉시 거절하고, 서로 다른 두 관리자가 찬성하면 승인하며, 투표 없이 5일이 지나면 만료시킵니다.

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
각 투표는 단일 대기의 값처럼 받은 편지함 토큰을 사용하는 `workflow.Resume`을 통해 전달됩니다. 코드가 반환하거나, 5일이 지나 `NextWithin`이 `false`를 반환하면 루프가 끝납니다.

<!-- Laravel records a read that timed out, so every later advance leaves the loop at the same read, even when a vote arrives afterward. A late vote isn't lost. The timeout applies only to that read, so a later `NextWithin` on the same inbox returns the vote at once. -->
Laravel은 시간 초과된 읽기를 기록하므로, 이후에 투표가 도착하더라도 나중에 실행을 진행할 때마다 동일한 읽기 지점에서 루프를 빠져나옵니다. 늦게 도착한 투표는 손실되지 않습니다. 시간 제한은 해당 읽기에만 적용되므로, 나중에 같은 받은 편지함에서 `NextWithin`를 호출하면 투표가 즉시 반환됩니다.

<!-- You may also build [resume and webhook URLs](#resume-urls) for an inbox's token, like "Approve" and "Reject" links in each approver's email: -->
각 승인자의 이메일에 있는 "승인" 및 "거부" 링크처럼, 받은 편지함의 토큰에 대한 [resume and webhook URLs](#resume-urls)를 만들 수도 있습니다:

```go
approve, err := workflow.ResumeURL(
	ctx,
	VotesFor(a.ExpenseID),
	Vote{ApproverID: approver.ID, Approve: true},
)
```

<!-- Every request to the URL adds another value to the inbox, so an approver who clicks the link twice votes twice. Count distinct approvers rather than values, as the `approvers` map above does. -->
URL에 요청할 때마다 받은 편지함에 값 하나가 추가되므로 승인자가 링크를 두 번 클릭하면 두 번 투표합니다. 위의 `approvers` 맵처럼 값의 수 대신 서로 다른 승인자 수를 세세요.

<!-- The first `Next` or `NextWithin` claims the token for the run, like `WaitFor`, and the inbox then receives every value sent to the token, including values that arrive while the run is executing a step. To capture values sent before the first read, [claim the token when starting the run](#early-resumes). A run may read an inbox at most 1,000 times, so hand a longer conversation to a new run. -->
첫 `Next` 또는 `NextWithin`은 `WaitFor`처럼 실행을 위해 토큰을 확보합니다. 이후 받은 편지함은 실행이 단계를 처리하는 동안 도착한 값까지 포함해 해당 토큰으로 보낸 모든 값을 받습니다. 첫 읽기 전에 보낸 값도 받으려면 [claim the token when starting the run](#early-resumes)을 사용하세요. 실행은 받은 편지함에서 최대 1,000회 읽을 수 있으므로 더 긴 대화는 새 실행에 넘기세요.

<a name="inspecting-and-cancelling-runs"></a>
<!-- ## Inspecting and cancelling runs -->
## Inspecting and cancelling runs

<!-- `workflow.Find` returns a run's status, its steps, and its output or error. `workflow.RunInfo` encodes as JSON, so a handler may return it for a progress page: -->
`workflow.Find`는 실행의 상태, 단계, 출력 또는 오류를 반환합니다. `workflow.RunInfo`는 JSON으로 인코딩되므로 핸들러가 진행 상황 페이지를 위해 반환할 수 있습니다.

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
`RunInfo`에는 실행의 `Status`, 시도 횟수와 시간을 포함한 `Steps`, JSON 형식의 `Output`, `Error`, `Attributes`가 있습니다. `WaitingFor` 메서드는 실행이 기다리는 토큰을 반환하며, 대기의 `StepInfo.TimedOut`은 타임아웃된 대기와 재개 요청으로 응답받은 대기를 구분합니다.

<!-- You may use `workflow.Runs` to read all recent runs, newest first. By default, Laravel returns up to 50 matches. Set `Limit` to request more or fewer runs. For example, this handler returns the last ten failed checkouts for a tenant: -->
`workflow.Runs`를 사용하여 최근 실행을 모두 최신순으로 조회할 수 있습니다. 기본적으로 Laravel은 일치하는 실행을 최대 50개 반환합니다. 더 많거나 적은 실행을 요청하려면 `Limit`를 설정합니다. 예를 들어 다음 핸들러는 한 테넌트에서 최근 실패한 결제 열 건을 반환합니다:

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
각 `workflow.RunSummary`에는 실행 ID, 워크플로 이름, 상태, 속성 및 타임스탬프가 포함됩니다. 상세 정보가 필요하면 실행 ID를 `workflow.Find`에 전달합니다.

<!-- To stop a run, call `workflow.Cancel`, which `workflow:cancel` calls too. A step that's running finishes, and no step starts after it. Laravel dispatches `workflow.RunCancelled` with the reason you give, which also shows in `workflow:show` and `RunInfo.Error`: -->
실행을 중지하려면 `workflow:cancel`도 사용하는 `workflow.Cancel`을 호출하세요. 진행 중인 단계는 끝까지 실행되지만 다음 단계는 시작하지 않습니다. Laravel은 지정한 사유와 함께 `workflow.RunCancelled`를 디스패치하며, 사유는 `workflow:show`와 `RunInfo.Error`에도 표시됩니다.

```go
cancelled, err := workflow.Cancel(ctx, id, "the customer closed their account")
```

<!-- `Cancel` reports `false` when the run doesn't exist or has already ended. -->
`Cancel`는 실행이 존재하지 않거나 이미 종료된 경우 `false`를 반환합니다.

<!-- If a run failed during a service outage, you can retry it once the service recovers. `workflow.Retry` queues the run again, reuses the results of completed steps, and resets the attempt count for failed steps: -->
서비스 중단 중에 실행이 실패했다면 서비스가 복구된 후 재시도할 수 있습니다. `workflow.Retry`는 실행을 다시 큐에 넣고, 완료된 단계의 결과를 재사용하며, 실패한 단계의 시도 횟수를 초기화합니다:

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
실행이 존재하지 않거나, 실패한 상태가 아니거나, Laravel이 해당 데이터를 삭제한 경우 `Retry`는 `false`를 반환합니다.

<!-- You may keep a run's ID on a model to find or cancel the run later, like each user's onboarding run. Add a nullable `onboarding_run_id` column in a migration, as a `uuid` column or a string of 36 characters, then add a `*workflow.RunID` field to your model: -->
각 사용자의 온보딩 실행처럼, 나중에 실행을 찾거나 취소할 수 있도록 모델에 실행 ID를 저장할 수 있습니다. 마이그레이션에서 null을 허용하는 `onboarding_run_id` 열을 `uuid` 열 또는 36자 문자열로 추가한 다음, 모델에 `*workflow.RunID` 필드를 추가하세요:

```go
type User struct {
	ID              int64           `db:"id"`
	OnboardingRunID *workflow.RunID `db:"onboarding_run_id"`
}
```

<!-- Save the ID when you start the run, and read it back when you need the run: -->
실행을 시작할 때 ID를 저장하고 실행이 필요할 때 다시 읽으세요.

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
| 명령어 | 설명 |
| --- | --- |
| `workflow:list` | 실행을 최신순으로 나열합니다. `--status failed`, `--name orders.checkout`, `--attribute tenant=acme`으로 실행을 선택합니다. |
| `workflow:show ID` | 실행의 입력, 상태, 속성, 출력 또는 오류와 각 단계의 시도 횟수, 시간, 오류를 표시합니다. |
| `workflow:retry ID` | 실패한 실행을 실패한 단계부터 계속합니다. 이전 단계는 결과를 유지하며, 실패한 단계는 시도 횟수를 돌려받습니다. |
| `workflow:cancel ID` | 완료되지 않은 실행을 취소합니다. 이유를 지정하려면 `--reason`을 전달합니다. |
| `workflow:recover` | 시작, 대기, 타임아웃 또는 재시도 예정 시각이 최소 15분 지난 실행과 재개되었지만 계속 진행되지 않은 실행을 큐에 넣습니다. |
| `workflow:prune` | 완료된 지 24시간이 넘은 실행을 해당 단계 및 재개 값과 함께 삭제합니다. `--hours 72`로 경과 시간 기준을 변경할 수 있습니다. |

<!-- Pass `--json` to `workflow:list` or `workflow:show` to print one line of JSON, for scripts and dashboards. -->
스크립트와 대시보드를 위한 한 줄 JSON을 출력하려면 `workflow:list` 또는 `workflow:show`에 `--json`을 전달하세요.

<!-- Without IDs, `workflow:cancel` cancels the unfinished runs that `--status`, `--name`, and `--attribute` select, up to `--limit`, which is 50 by default. It asks before it cancels them, unless you pass `--force`: -->
ID 없이 호출한 `workflow:cancel`은 `--status`, `--name`, `--attribute`로 선택한 미완료 실행을 취소합니다. 개수는 `--limit`까지이며 기본값은 50입니다. `--force`를 전달하지 않으면 취소 전에 확인을 요청합니다.

```shell
laravel workflow:cancel --attribute tenant=acme --reason "the tenant closed their account"
```

<!-- Wake-ups are delayed queue jobs, so a worker that crashes between saving a run and queueing its wake-up, or a queue that someone cleared, can leave a run stranded. [Schedule](scheduling.md) `workflow:recover` and `workflow:prune` in `commands/schedule.go` to recover stranded runs and keep your workflow tables small: -->
깨우기는 지연된 큐 잡이므로 실행 저장과 깨우기 큐 등록 사이에 워커가 비정상 종료되거나 누군가 큐를 비우면 실행이 멈출 수 있습니다. 멈춘 실행을 복구하고 워크플로 테이블 크기를 작게 유지하려면 `commands/schedule.go`에서 `workflow:recover`와 `workflow:prune`을 [Schedule](scheduling.md)하세요.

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
Laravel은 실행이 끝날 때 [events](events.md)을 디스패치합니다. 워크플로가 반환되면 `workflow.RunCompleted`을, 실행이 최종적으로 실패하고 해당 실행의 `Failed` 메서드가 실행된 후에는 `workflow.RunFailed`를, 실행이 취소되면 해당 실행의 `Reason`와 함께 `workflow.RunCancelled`를 디스패치합니다. Laravel은 실패한 실행의 오류를 [error reporting](errors.md)에도 보고합니다. 리스너는 실행이 시작될 때 사용된 [context values](context.md#adding-to-the-context)(활성 테넌트 포함)을 전달받으므로, 리스너의 로그 항목에도 이 정보가 포함됩니다:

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
실행이 진행될 때마다 워크플로의 이름을 딴 [tracing](tracing.md) 스팬(예: `workflow orders.checkout`)이 생성되고, 단계의 각 시도에는 하위 스팬(예: `step charge card`)이 생성됩니다. 스팬에는 실행 ID, 단계 이름, 시도 번호가 기록됩니다. 스팬에 해당하는 진행이나 시도가 실패하면 해당 스팬은 실패로 표시됩니다. 요청이 실행을 시작하거나 재개하면, 해당 요청이 큐에 넣은 진행 작업은 요청의 트레이스를 이어가므로 요청과 그 요청으로 시작된 작업이 같은 트레이스에 표시됩니다.

<a name="writing-a-store"></a>
<!-- ## Writing a store -->
## Writing a store

<!-- To store runs in another backend, such as DynamoDB, implement `workflow.Store`. Laravel replays runs, retries steps, encodes values, and dispatches jobs, so your store only persists runs and coordinates four atomic operations: claiming a run's lease with a fresh `workflow.Lease` token, assigning each token to one unfinished run, numbering the values a token's owner keeps, and matching a wait with a resume. Each write during an advance (`Record`, `Wait`, `StopWaiting`, `SetAttributes`, `Renew`, and `Release`) receives that `workflow.Lease` and must return `workflow.ErrLeaseLost` without mutating state if the lease is no longer active. When no unfinished run owns a token, `Resume` stores nothing. The `workflow.Store` documentation describes each method's full contract: -->
DynamoDB 같은 다른 백엔드에 실행을 저장하려면 `workflow.Store`를 구현하세요. Laravel은 실행 재현, 단계 재시도, 값 인코딩, 잡 디스패치를 처리합니다. 저장소는 실행 영속화와 네 가지 원자적 연산만 조정합니다. 새 `workflow.Lease` 토큰으로 실행 리스를 확보하고, 각 토큰을 하나의 미완료 실행에 할당하고, 토큰 소유자가 보관하는 값에 번호를 매기고, 대기와 재개 요청을 매칭해야 합니다. 진행 중 각 쓰기(`Record`, `Wait`, `StopWaiting`, `SetAttributes`, `Renew`, `Release`)는 해당 `workflow.Lease`를 받으며, 리스가 더 이상 활성 상태가 아니면 상태를 변경하지 않고 `workflow.ErrLeaseLost`를 반환해야 합니다. 토큰을 소유한 미완료 실행이 없으면 `Resume`은 아무것도 저장하지 않습니다. 각 메서드의 전체 계약은 `workflow.Store` 문서에 설명되어 있습니다.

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
`workflowtest.StoreContract`는 저장소가 해당 계약을 준수하는지 검사합니다. 빈 저장소를 대상으로 테스트에서 실행하세요.

```go
func TestDynamoStore(t *testing.T) {
	workflowtest.StoreContract(t, t.Context(), dynamo.NewStore(testTable(t)))
}
```

<!-- Then use the store. Register it by name in your options' `Register` function (or a package's `Register` method) with `app.WorkflowStore` so `WORKFLOW_STORE` may name it, as [choosing a store](#choosing-a-store) shows. -->
이제 저장소를 사용하세요. [choosing a store](#choosing-a-store)에 설명된 대로 옵션의 `Register` 함수나 패키지의 `Register` 메서드에서 `app.WorkflowStore`로 이름을 등록하면 `WORKFLOW_STORE`에서 지정할 수 있습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In tests, Laravel uses the `memory` workflow store and the `sync` queue connection by default, so your workflow tests need neither database tables nor a worker. -->
테스트에서 Laravel은 기본적으로 `memory` 워크플로 저장소와 `sync` 큐 연결을 사용하므로 데이터베이스 테이블이나 워커가 필요하지 않습니다.

<a name="faking-starts"></a>
<!-- ### Faking starts -->
### Faking starts

<!-- When you test a handler and only need to know that it started a workflow, call `workflowtest.New`. The fake records the runs your application starts, without saving or running them: -->
핸들러가 워크플로를 시작했는지만 확인하면 된다면 `workflowtest.New`를 호출하세요. 페이크는 실행을 저장하거나 실제로 실행하지 않고 애플리케이션이 시작한 실행을 기록합니다.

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
페이크는 `AssertStartedTimes`, `AssertNotStarted`, `AssertNothingStarted`도 제공합니다. 일부 워크플로만 페이크로 대체하고 나머지는 시작하게 하려면 `workflowtest.Only`나 `workflowtest.Except`를 전달하세요.

<a name="running-a-workflow-in-a-test"></a>
<!-- ### Running a workflow in a test -->
### Running a workflow in a test

<!-- `workflowtest.Start` starts a run and advances it until it completes or suspends. You may then move the clock with `client.Travel`, and call the run's `Advance` as a worker that wakes the run would: -->
`workflowtest.Start`는 실행을 시작하고 완료되거나 일시 중단될 때까지 진행합니다. 이후 `client.Travel`로 시간을 옮기고 실행의 `Advance`를 호출하여 워커가 깨우는 것처럼 진행할 수 있습니다.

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
실행은 `AssertCompletedWith`, `AssertFailed`, `AssertFailedWith`, `AssertCancelled`, `AssertRetrying`, `AssertStepRan`, `AssertStepNotRan`, `AssertStepTries`도 제공합니다. 각각 실행을 반환하므로 연결해서 호출할 수 있습니다.

<!-- Steps have names, so a test may replace a step's output with `workflowtest.WithStep` instead of faking the service the step calls: -->
단계에는 이름이 있으므로 테스트에서 단계가 호출하는 서비스를 페이크로 대체하지 않고 `workflowtest.WithStep`으로 단계 출력을 대체할 수 있습니다.

```go
run := workflowtest.Start(client, workflows.Checkout{OrderID: 1},
	workflowtest.WithStep("charge card", workflows.Receipt{ChargeID: "ch_1"}),
)
```

<!-- A replaced step records as completed after 0 tries, so `run.AssertStepTries("charge card", 0)` checks that the test's output was used. -->
대체한 단계는 시도 횟수 0으로 완료 상태를 기록하므로, `run.AssertStepTries("charge card", 0)`으로 테스트의 출력이 사용되었는지 확인할 수 있습니다.

<a name="testing-waits-and-resumes"></a>
<!-- ### Testing waits and resumes -->
### Testing waits and resumes

<!-- When a workflow waits with `WaitFor` or reads an inbox, check its token with `run.AssertWaitingFor`, then call `run.Resume` with a value. `Resume` gives the token the value and advances the run at once: -->
워크플로가 `WaitFor`로 기다리거나 받은 편지함을 읽을 때는 `run.AssertWaitingFor`로 토큰을 확인한 뒤 값과 함께 `run.Resume`을 호출하세요. `Resume`은 토큰에 값을 전달하고 즉시 실행을 진행합니다.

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
[inbox](#inboxes)에서는 각 값을 순서대로 `run.Resume`에 한 번씩 전달하세요.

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
실행이 대기에 도달하기 전에 오는 [early resume](#early-resumes)을 테스트하려면 테스트 실행 시작 시 `workflowtest.ClaimToken`으로 토큰을 확보하세요.

```go
run := workflowtest.Start(
	client,
	workflows.ChargeOrder{OrderID: 42},
	workflowtest.ClaimToken(workflows.ChargedFor(42)),
)
```

<!-- To test what happens when a `WaitWithin` times out, travel past the timeout and advance the run without resuming it: -->
`WaitWithin`이 타임아웃될 때의 동작을 테스트하려면 타임아웃 이후로 시간을 옮기고, 재개하지 않은 상태에서 실행을 진행하세요.

```go
run := workflowtest.Start(client, workflows.ApproveExpense{ExpenseID: 42})

client.Travel(4 * 24 * time.Hour)
run.Advance().AssertCompleted()
```
