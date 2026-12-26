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
- [Rules for `handle`](#rules-for-handle)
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

<!-- Some processes in your application span days rather than seconds. Onboarding a new user might involve sending a welcome email, waiting three days, and sending getting-started tips if they haven't created a project yet. Implementing that flow with [queues](queues.md) alone requires chaining delayed jobs, tracking progress in status columns, and scheduling sweep commands for stalled users. -->
애플리케이션의 일부 프로세스는 몇 초가 아니라 며칠에 걸쳐 진행됩니다. 새 사용자 온보딩에는 환영 이메일을 보내고, 3일을 기다린 다음, 아직 프로젝트를 만들지 않았다면 시작 팁을 보내는 과정이 포함될 수 있습니다. [queues](queues.md)만으로 이 흐름을 구현하려면 지연된 잡을 연결하고, 상태 컬럼으로 진행 상황을 추적하고, 사용자가 더 이상 진행하지 않는 경우를 처리하는 점검 명령어를 예약해야 합니다.

<!-- Workflows let you express that entire flow as a single async function. Laravel executes each step once, persists its result, and resumes execution across sleeps, external webhooks, deploys, and worker restarts: -->
워크플로를 사용하면 이 전체 흐름을 하나의 비동기 함수로 표현할 수 있습니다. Laravel은 각 단계를 한 번 실행하고 결과를 저장합니다. 슬립, 외부 웹훅, 배포, 워커 재시작을 거쳐도 실행을 재개합니다.

```rust
// src/workflows/onboard_user.rs
use laravel::queue::Queueable;
use laravel::time::ToSpan;
use laravel::workflow::{Run, workflow};

#[derive(Queueable)]
pub struct OnboardUser {
    pub user_id: i64,
}

#[workflow]
impl OnboardUser {
    async fn handle(self, run: &Run) -> laravel::Result<()> {
        run.step("send welcome email", self.send_welcome_email()).await?;

        run.sleep(3.days()).await?;

        if run.step("count projects", self.count_projects()).await? == 0 {
            run.step("send tips", self.send_tips()).await?;
        }

        Ok(())
    }
}
```

<a name="how-a-run-advances"></a>
<!-- ### How a run advances -->
### How a run advances

<!-- Workflows run on your existing queue workers and connections, so there is no extra infrastructure to deploy. Each advance executes as a queued job: the worker invokes `handle` from the top, immediately replays any steps whose results are already stored, and runs the next unrecorded step. -->
워크플로는 기존 큐 워커와 연결에서 실행되므로 배포할 인프라를 추가할 필요가 없습니다. 실행을 진행하는 각 처리는 큐에 넣은 잡으로 실행됩니다. 워커는 `handle`을 처음부터 호출하고, 결과가 이미 저장된 단계는 즉시 재현하며, 다음으로 기록되지 않은 단계를 실행합니다.

<!-- When execution reaches a sleep, a wait, or a step retry backoff, the run suspends. The worker finishes the current job and schedules the next advance with the appropriate delay. No worker sits idle while a workflow sleeps, so a run waiting for two weeks consumes no resources in the meantime. -->
실행이 슬립, 대기 또는 단계 재시도의 백오프에 도달하면 해당 실행은 일시 중단됩니다. 워커는 현재 잡을 끝내고 적절한 지연 시간을 적용해 다음 진행을 예약합니다. 워크플로가 슬립하는 동안 워커가 유휴 상태로 기다리지 않으므로, 2주 동안 대기하는 실행도 그 사이에는 리소스를 소비하지 않습니다.

<a name="setup"></a>
<!-- ## Setup -->
## Setup

<!-- Workflows require a [queue worker](queues.md#running-the-worker) backed by a connection that supports delayed jobs (`database`, `redis`, or `sqs`). -->
워크플로에는 지연 작업을 지원하는 연결(`database`, `redis` 또는 `sqs`)을 기반으로 하는 [queue worker](queues.md#running-the-worker)이 필요합니다.

<a name="the-workflow-tables"></a>
<!-- ### The workflow tables -->
### The workflow tables

<!-- The `database` workflow store persists runs across five tables on your default database connection. Because new applications do not include these tables by default, add a [migration](migrations.md) that holds only the `workflow::tables!` macro before starting a workflow. The macro creates all five tables: -->
`database` 워크플로 저장소는 기본 데이터베이스 연결의 테이블 5개에 실행을 저장합니다. 새 애플리케이션에는 이 테이블이 기본으로 포함되지 않으므로, 워크플로를 시작하기 전에 `workflow::tables!` 매크로만 포함한 [migration](migrations.md)을 추가하세요. 이 매크로는 테이블 5개를 모두 생성합니다.

```rust
// database/migrations/2026_01_01_000000_create_workflow_tables.rs
laravel::workflow::tables!();
```

<!-- If you'd like to change the tables (for example, to add an index), replace the macro with the migration it stands for and edit it: -->
테이블을 변경하려면(예를 들어 인덱스를 추가하려면) 매크로를 해당 매크로가 나타내는 마이그레이션으로 대체하고 수정합니다:

```rust
// database/migrations/2026_01_01_000000_create_workflow_tables.rs
use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("workflow_runs", |table| {
            table.string("id").length(36).primary();
            table.string("workflow");
            table.long_text("input");
            table.long_text("context");
            table.string("connection");
            table.string("queue");
            table.string("status").length(16);
            table.long_text("output").nullable();
            table.text("error").nullable();
            table.timestamp("wake_at").nullable();
            table.timestamp("leased_until").nullable();
            table.string("lease_token").length(36).nullable();
            table.timestamp("created_at");
            table.timestamp("finished_at").nullable();
            table.string("unique_key").nullable().unique();
            table.boolean("purge_data").default(false);

            table.index(["workflow", "id"]);
            table.index(["status", "wake_at"]);
            table.index("finished_at");
        })
        .await?;

    tx.schema()
        .create("workflow_steps", |table| {
            table.id();
            table.string("run_id").length(36);
            table.string("kind").length(8);
            table.string("name");
            table.string("status").length(16);
            table.integer("tries");
            table.long_text("output").nullable();
            table.text("error").nullable();
            table.timestamp("wake_at").nullable();
            table.timestamp("started_at");
            table.timestamp("finished_at").nullable();

            table.unique(["run_id", "kind", "name"]);
        })
        .await?;

    tx.schema()
        .create("workflow_waits", |table| {
            table.string("token").primary();
            table.string("run_id").length(36);
            table.integer("number").nullable();
            table.timestamp("resumed_at").nullable();

            table.index("run_id");
        })
        .await?;

    tx.schema()
        .create("workflow_resumes", |table| {
            table.string("run_id").length(36);
            table.string("token");
            table.big_integer("number");
            table.long_text("value");
            table.timestamp("created_at");

            table.primary(["run_id", "token", "number"]);
        })
        .await?;

    tx.schema()
        .create("workflow_attributes", |table| {
            table.string("run_id").length(36);
            table.string("name");
            table.string("value");

            table.primary(["run_id", "name"]);
            table.index(["name", "value"]);
        })
        .await
}
```

<!-- To store these tables on a separate database connection, set `DB_WORKFLOW_CONNECTION`. -->
이 테이블을 별도의 데이터베이스 연결에 저장하려면 `DB_WORKFLOW_CONNECTION`을 설정하세요.

<a name="choosing-a-store"></a>
<!-- ### Choosing a store -->
### Choosing a store

<!-- By default, Laravel stores workflow runs in the `database` store, switching to the `memory` store in tests so workflow tests do not require database tables. Set `WORKFLOW_STORE` to choose a different store. Because the `memory` store loses all state when the process exits, never use it in production. -->
기본적으로 Laravel은 워크플로 실행을 `database` 저장소에 저장합니다. 테스트에서는 `memory` 저장소로 전환하므로 워크플로 테스트에 데이터베이스 테이블이 필요하지 않습니다. 다른 저장소를 선택하려면 `WORKFLOW_STORE`를 설정하세요. `memory` 저장소는 프로세스가 종료되면 모든 상태를 잃으므로 프로덕션에서는 절대 사용하지 마세요.

<!-- You can define additional stores in `src/config/workflow.rs`, such as a database store targeting another connection or a custom store provided by a package: -->
`src/config/workflow.rs`에 저장소를 추가로 정의할 수 있습니다. 다른 연결을 대상으로 하는 데이터베이스 저장소나 패키지에서 제공하는 커스텀 저장소 등이 그 예입니다.

```rust
// src/config/workflow.rs
use laravel::config::workflow::{DatabaseStore, Workflow};
use laravel::config::{self, Env};

#[config::section]
fn workflow(env: &Env) -> Workflow {
    let mut workflow = Workflow::from_env(env);

    workflow.add_store("database", DatabaseStore::new().connection("workflows"));

    workflow
}
```

<a name="defining-workflows"></a>
<!-- ## Defining workflows -->
## Defining workflows

<!-- Like a [job](queues.md#creating-jobs), a workflow is a struct deriving `Queueable` paired with a `#[workflow]` impl. Place each workflow in its own file under `src/workflows/`. -->
[job](queues.md#creating-jobs)과 마찬가지로, 워크플로는 `Queueable`을 파생하는 구조체와 `#[workflow]` impl의 조합입니다. 각 워크플로를 `src/workflows/` 아래의 개별 파일에 배치하세요.

<!-- The struct's fields form the workflow's input. Laravel persists them when the run starts and provides a fresh deserialized copy to `handle` on each advance. Model fields serialize only their primary keys and reload on every advance, so they always reflect the latest database state rather than the state when the run began. Only branch on mutable model columns inside a recorded step, and prefer storing IDs rather than models when rows may change while a run sleeps. -->
구조체의 필드는 워크플로의 입력을 구성합니다. Laravel은 실행을 시작할 때 이 필드를 저장하고, 실행을 진행할 때마다 새로 역직렬화한 복사본을 `handle`에 전달합니다. 모델 필드는 기본 키만 직렬화하고 매번 다시 불러오므로, 실행이 시작될 당시가 아니라 항상 데이터베이스의 최신 상태를 반영합니다. 변경 가능한 모델 컬럼을 기준으로 분기하는 코드는 기록되는 단계 안에만 두세요. 실행이 슬립하는 동안 행이 바뀔 수 있다면 모델보다 ID를 저장하는 것이 좋습니다.

<!-- `handle` takes `self` and `&Run`, along with any `Inject<T>` services or `Section<T>` config sections in any order. It returns `laravel::Result<T>`, where `T` is `()` or any serializable output type. -->
`handle`은 `self`와 `&Run`, 그리고 임의의 `Inject<T>` 서비스나 `Section<T>` 설정 섹션을 순서에 관계없이 받습니다. 반환 타입은 `laravel::Result<T>`이며, `T`는 `()` 또는 직렬화 가능한 출력 타입입니다.

<!-- `#[workflow]` accepts two options: -->
`#[workflow]`는 두 가지 옵션을 받습니다.

<!--
| Option | Description |
| --- | --- |
| `name = "users.onboard"` | Stable identifier persisted for runs. Defaults to the type's module path |
| `queue = "workflows"` | Default queue for the run's jobs when `on_queue` is not set at start |
-->
| 옵션 | 설명 |
| --- | --- |
| `name = "users.onboard"` | 실행에 대해 영구 저장되는 안정적인 식별자. 기본값은 타입의 모듈 경로 |
| `queue = "workflows"` | 시작 시 `on_queue`이 설정되지 않은 경우 실행에 속한 작업의 기본 큐 |

<!-- In-flight runs resolve their workflow implementation by name, so renaming or moving a struct without an explicit `name` orphans active runs. Assign a stable `name` before deploying a workflow to production. -->
진행 중인 실행은 이름으로 워크플로 구현을 찾습니다. 따라서 명시적인 `name` 없이 구조체의 이름이나 위치를 변경하면 활성 실행이 구현을 찾지 못합니다. 워크플로를 프로덕션에 배포하기 전에 고정된 `name`을 지정하세요.

<!-- A workflow may also define a `failed` method that runs once when the run fails permanently. It receives `&laravel::Error` along with any `Inject<T>` services or `Section<T>` config sections, returning `()` or `laravel::Result<()>`, and Laravel reports any error it returns. Because `failed` restores the workflow from its stored input, it does not run if a model field's row was deleted. Listen for [`RunFailed`](#events) to observe every failure: -->
워크플로에는 실행이 영구적으로 실패할 때 한 번 호출되는 `failed` 메서드도 정의할 수 있습니다. 이 메서드는 `&laravel::Error`와 임의의 `Inject<T>` 서비스 또는 `Section<T>` 설정 섹션을 받고, `()` 또는 `laravel::Result<()>`를 반환합니다. Laravel은 이 메서드가 반환하는 모든 오류를 보고합니다. `failed`는 저장된 입력으로 워크플로를 복원하므로, 모델 필드가 참조하는 행이 삭제되었다면 실행되지 않습니다. 모든 실패를 관찰하려면 [`RunFailed`](#events)를 수신하세요.

```rust
use laravel::container::Inject;
use laravel::workflow::{Run, workflow};

#[workflow(name = "orders.checkout")]
impl Checkout {
    async fn handle(self, run: &Run, payments: Inject<Payments>) -> laravel::Result<()> {
        run.step("charge card", payments.charge(self.order_id)).await?;

        Ok(())
    }

    async fn failed(self, error: &laravel::Error, slack: Inject<Slack>) {
        slack.alert(format!("checkout {} failed: {error}", self.order_id)).await;
    }
}
```

<a name="starting-runs"></a>
<!-- ## Starting runs -->
## Starting runs

<!-- `#[workflow]` generates a `start` method analogous to a job's `dispatch`. Awaiting it persists the run, queues its first advance, and returns the `RunId`: -->
`#[workflow]`는 잡의 `dispatch`에 해당하는 `start` 메서드를 생성합니다. 이를 await하면 실행을 저장하고 첫 진행을 큐에 넣은 뒤 `RunId`를 반환합니다.

```rust
use laravel::prelude::*;

use crate::workflows::OnboardUser;

pub async fn store(user: User) -> laravel::Result<Redirect> {
    OnboardUser { user_id: user.id }.start().await?;

    Ok(Redirect::to("/dashboard"))
}
```

<!-- You can route the run's jobs to a specific queue connection or queue, or delay when it starts. The connection and queue chosen at start apply for the entire lifetime of the run: -->
실행의 잡을 특정 큐 연결이나 큐로 보내거나 시작 시점을 지연할 수 있습니다. 시작할 때 선택한 연결과 큐는 실행의 전체 수명 동안 적용됩니다.

```rust
use laravel::time::ToSpan;

let run_id = OnboardUser { user_id: user.id }
    .start()
    .on_connection("redis")
    .on_queue("workflows")
    .delay(1.hours())
    .await?;
```

<!-- Starting a workflow inside `db::transaction` waits until the transaction commits and is discarded on rollback, as [dispatching a job](queues.md#database-transactions) does. Laravel captures the current [context values](context.md), like the active tenant, and restores them on every advance. -->
`db::transaction` 내부에서 워크플로를 시작하면 [dispatching a job](queues.md#database-transactions)와 마찬가지로 트랜잭션이 커밋될 때까지 대기하며, 롤백 시에는 폐기됩니다. Laravel은 활성 테넌트와 같은 현재 [context values](context.md)를 캡처하고 실행이 진행될 때마다 복원합니다.

<a name="starting-a-run-once"></a>
<!-- ### Starting a run once -->
### Starting a run once

<!-- Duplicate form submissions or repeated webhooks can trigger the same workflow twice. To prevent duplicate runs, pass a uniqueness key to `unique`. If an active run already holds that key, `start` returns the existing run instead of creating a new one: -->
폼을 중복 제출하거나 웹훅을 반복해서 수신하면 같은 워크플로가 두 번 시작될 수 있습니다. 중복 실행을 방지하려면 `unique`에 고유성 키를 전달하세요. 활성 실행이 이미 해당 키를 보유하고 있다면 `start`는 새 실행을 만들지 않고 기존 실행을 반환합니다.

```rust
use laravel::prelude::*;
use laravel::workflow::Started;

pub async fn submit(Params(expense_id): Params<i64>) -> laravel::Result<Redirect> {
    let started = ApproveExpense { expense_id }
        .start()
        .unique(format!("expenses.{expense_id}"))
        .await?;

    if let Started::Existing(run_id) = started {
        tracing::info!(%run_id, "the expense is already waiting for approval");
    }

    Ok(Redirect::to("/expenses"))
}
```

<!-- A unique start returns `Started::New(run_id)` or `Started::Existing(run_id)`. Call `started.id()` when you want the `RunId` without matching on the variant. A run releases its key once it completes, fails, or is cancelled, so resubmitting an expense after rejection starts a new run. Inside `db::transaction`, `start` returns `Started::Pending` and checks uniqueness on commit. -->
고유성 키를 사용해 시작하면 `Started::New(run_id)` 또는 `Started::Existing(run_id)`를 반환합니다. 배리언트를 패턴 매칭하지 않고 `RunId`를 얻으려면 `started.id()`를 호출하세요. 실행은 완료, 실패 또는 취소되면 키를 해제합니다. 따라서 거절된 경비를 다시 제출하면 새 실행이 시작됩니다. `db::transaction` 안에서는 `start`가 `Started::Pending`을 반환하고 커밋 시 고유성을 확인합니다.

<a name="attributes"></a>
<!-- ### Attributes -->
### Attributes

<!-- Attributes attach searchable metadata to a run, like its tenant or current stage. You can filter by them with `workflow:list --attribute` and inspect them via `workflow:show` or `RunInfo::attributes()`. Set initial attributes when starting a run: -->
속성은 테넌트나 현재 단계와 같이 검색 가능한 메타데이터를 실행에 연결합니다. `workflow:list --attribute`로 속성을 기준으로 필터링하고, `workflow:show` 또는 `RunInfo::attributes()`를 통해 속성을 확인할 수 있습니다. 실행을 시작할 때 초기 속성을 설정하세요:

```rust
let run_id = OnboardUser { user_id: user.id }
    .start()
    .attribute("tenant", "acme")
    .attribute("plan", "pro")
    .await?;
```

<!-- You can also update attributes as the workflow progresses so operators can see a run's current phase without inspecting individual steps. Later assignments overwrite earlier values for the same name: -->
워크플로가 진행되는 동안 속성을 갱신할 수도 있습니다. 그러면 운영자가 개별 단계를 살펴보지 않고도 실행의 현재 단계를 확인할 수 있습니다. 같은 이름에 나중에 할당한 값은 이전 값을 덮어씁니다.

```rust
run.step("charge card", self.charge_card()).await?;
run.set_attribute("phase", "shipping");
```

<!-- Attributes are persisted whenever an advance ends by sleeping, waiting, completing, or failing. Replays re-apply them in the same order without extra writes. -->
슬립, 대기, 완료 또는 실패로 한 번의 진행이 끝날 때마다 속성이 저장됩니다. 재현 시에는 추가 쓰기 없이 같은 순서로 속성을 다시 적용합니다.

<!-- Keep attribute values short and non-sensitive, since they remain stored for the lifetime of the run. -->
속성 값은 실행의 전체 수명 동안 저장되므로 짧게 유지하고 민감한 정보를 포함하지 마세요.

<a name="deleting-a-runs-data"></a>
<!-- ### Deleting a run's data -->
### Deleting a run's data

<!-- Workflow runs retain their input, step outputs, and final output until `workflow:prune` removes them. For workflows that handle sensitive data like bank details, chain `purge_when_finished` to wipe those payloads as soon as the run completes, fails, or is cancelled: -->
워크플로 실행은 `workflow:prune`가 제거할 때까지 입력, 단계 출력, 최종 출력을 보관합니다. 은행 정보와 같은 민감한 데이터를 처리하는 워크플로에서는 `purge_when_finished`를 체이닝하여 실행이 완료되거나 실패하거나 취소되는 즉시 해당 페이로드를 삭제하세요:

```rust
let run_id = VerifyBankAccount { account_id }
    .start()
    .purge_when_finished()
    .await?;
```

<!-- The run still retains its ID, status, attributes, and step names and timestamps, so `workflow:list` and `workflow:show` continue to display it with `<data deleted>` in place of its input. `RunInfo::purged()` returns `true` and `output()` returns `None`, so persist any needed workflow output inside a step. A purged run that failed cannot be retried. -->
실행의 ID, 상태, 속성, 단계 이름과 타임스탬프는 계속 유지됩니다. 따라서 `workflow:list`와 `workflow:show`에는 입력 대신 `<data deleted>`가 표시되며 실행을 계속 확인할 수 있습니다. `RunInfo::purged()`는 `true`를 반환하고 `output()`은 `None`을 반환하므로, 필요한 워크플로 출력은 단계 안에서 저장하세요. 데이터를 삭제한 실패 실행은 재시도할 수 없습니다.

<a name="steps"></a>
<!-- ## Steps -->
## Steps

<!-- `run.step(name, work)` executes `work` once and persists its result under `name`. The work can be any future returning `laravel::Result<T>` where `T` is serializable, including an async method on the workflow struct or an inline async block: -->
`run.step(name, work)`는 `work`를 한 번 실행하고 그 결과를 `name`에 영구 저장합니다. 작업에는 워크플로 구조체의 비동기 메서드나 인라인 비동기 블록을 포함하여, 직렬화 가능한 `T`를 사용하는 `laravel::Result<T>`를 반환하는 모든 퓨처를 사용할 수 있습니다:

```rust
let receipt = run.step("charge card", self.charge_card()).await?;

let total = run
    .step("total the order", async {
        let order = Order::find_or_fail(self.order_id).await?;

        order.total().await
    })
    .await?;
```

<!-- Pass the future without awaiting it. Laravel awaits `work` only if the step has not been recorded yet; on subsequent advances, it returns the stored result immediately. -->
퓨처를 await하지 않고 전달하세요. Laravel은 단계가 아직 기록되지 않았을 때만 `work`를 await합니다. 이후의 진행에서는 저장된 결과를 즉시 반환합니다.

<!-- Step names identify recorded results across replays, appear in `workflow:show`, and let tests stub individual steps. Every step name must be unique within a run, so include a distinguishing index or key when calling steps in a loop: -->
단계 이름은 재현 과정에서 기록된 결과를 식별하고, `workflow:show`에 표시되며, 테스트에서 개별 단계를 스텁으로 대체할 때 사용됩니다. 실행 안에서 각 단계 이름은 고유해야 합니다. 따라서 반복문에서 단계를 호출할 때는 구분할 수 있는 인덱스나 키를 포함하세요.

```rust
for day in [1, 3, 7] {
    run.sleep(day.days()).await?;
    run.step(format!("send reminder {day}"), self.send_reminder(day)).await?;
}
```

<a name="retries-and-timeouts"></a>
<!-- ### Retries and timeouts -->
### Retries and timeouts

<!-- By default, a failing step is retried up to three times with backoffs of 10 seconds and 1 minute. Panics count as failed attempts. You can customize a step's retry count, backoff schedule, and timeout: -->
실패한 단계는 기본적으로 10초와 1분의 백오프를 두고 최대 세 번 재시도됩니다. 패닉도 실패한 시도로 계산됩니다. 단계의 재시도 횟수, 백오프 일정, 타임아웃을 사용자 정의할 수 있습니다.

```rust
let receipt = run
    .step("charge card", self.charge_card())
    .tries(5)
    .backoff([10.seconds(), 1.minutes(), 10.minutes()])
    .timeout(30.seconds())
    .await?;
```

<!-- The run suspends during each backoff delay so no worker is tied up waiting. When `backoff` is a list, the final duration repeats for any remaining retries. -->
각 백오프 지연 시간 동안 실행은 일시 중단되므로 워커가 대기하며 점유되지 않습니다. `backoff`가 목록이면 남은 재시도에 마지막 대기 시간이 반복 적용됩니다.

<!-- Some external failures tell you when to retry, such as an API returning a `Retry-After` header. Return `workflow::retry_after(when, error)` to override the step's backoff with a specific span or timestamp. The retry still counts toward the step's `tries`: -->
일부 외부 오류는 `Retry-After` 헤더를 반환하는 API처럼 재시도 시점을 알려 줍니다. `workflow::retry_after(when, error)`를 반환하면 단계의 백오프를 특정 기간이나 타임스탬프로 재정의할 수 있습니다. 이 재시도도 단계의 `tries`에 포함됩니다.

```rust
use laravel::http::client;
use laravel::prelude::*;
use laravel::workflow;

#[derive(Debug, thiserror::Error)]
#[error("the CRM is busy")]
struct CrmBusy;

async fn sync_contacts(&self) -> laravel::Result<()> {
    let response = client::post("https://crm.example.com/contacts/sync").await?;

    if response.status() == StatusCode::TOO_MANY_REQUESTS {
        let seconds: i64 = response
            .header("retry-after")
            .and_then(|seconds| seconds.parse().ok())
            .unwrap_or(60);

        return Err(workflow::retry_after(seconds.seconds(), CrmBusy));
    }

    Ok(())
}
```

<!-- If a worker crashes after a step completes external work but before Laravel records its result, the step will run again, so design steps to be idempotent. Inside a step, `workflow::current_step()` returns the active step handle whose `key()` combines the run ID and step name deterministically across retries. Pass `step.key()` as an idempotency key to payment gateways or external APIs to prevent duplicate side effects: -->
단계가 외부 작업을 완료한 뒤 Laravel이 결과를 기록하기 전에 워커가 비정상 종료되면 해당 단계는 다시 실행됩니다. 따라서 단계는 멱등성을 갖도록 설계하세요. 단계 안에서 `workflow::current_step()`은 활성 단계 핸들을 반환합니다. 이 핸들의 `key()`는 실행 ID와 단계 이름을 조합하여 재시도 시에도 동일한 값을 생성합니다. 중복 부수 효과를 방지하려면 결제 게이트웨이나 외부 API에 `step.key()`를 멱등성 키로 전달하세요.

```rust
use serde_json::json;

async fn charge_card(&self) -> laravel::Result<()> {
    let step = workflow::current_step();

    client::post("https://payments.example.com/charges")
        .header("Idempotency-Key", step.key())
        .json(json!({ "order_id": self.order_id }))
        .await?;

    Ok(())
}
```

<!-- You can also inspect `step.attempt()` to see the 1-based attempt number, useful for adjusting behavior on the final retry. -->
`step.attempt()`를 확인하면 1부터 시작하는 시도 번호도 알 수 있으며, 이는 마지막 재시도에서 동작을 조정할 때 유용합니다.

<a name="permanent-step-failures"></a>
<!-- ### Permanent step failures -->
### Permanent step failures

<!-- To fail a step immediately without retrying (for example, when a card is declined by the bank), wrap the error with `workflow::fatal`: -->
재시도 없이 단계를 즉시 실패 처리하려면(예: 은행에서 카드 결제를 거절한 경우) 오류를 `workflow::fatal`로 감싸세요:

```rust
use laravel::workflow;

async fn charge_card(&self) -> laravel::Result<Receipt> {
    self.gateway.charge(self.order_id).await.map_err(workflow::fatal)
}
```

<!-- When a step exhausts its retries or returns `fatal`, `run.step(..).await` resolves to a `workflow::StepFailed` error containing the step name and final error. Propagating it with `?` fails the run. On every subsequent replay, the step returns that recorded error so error handling and branching behave identically across replays. -->
단계가 재시도를 모두 소진하거나 `fatal`을 반환하면 `run.step(..).await`는 단계 이름과 마지막 오류를 포함한 `workflow::StepFailed` 오류를 반환합니다. 이 오류를 `?`로 전파하면 실행이 실패합니다. 이후 모든 재현에서 해당 단계는 기록된 오류를 반환하므로, 오류 처리와 분기가 항상 동일하게 동작합니다.

<!-- You can express compensating transactions in plain Rust. For example, a travel booking workflow can cancel the flight if booking the hotel fails: -->
일반 Rust 코드로 보상 트랜잭션을 표현할 수 있습니다. 예를 들어 여행 예약 워크플로는 호텔 예약에 실패하면 항공편을 취소할 수 있습니다.

```rust
let flight = run.step("book flight", self.book_flight()).await?;

if let Err(error) = run.step("book hotel", self.book_hotel()).await {
    run.step("cancel flight", self.cancel_flight(&flight)).await?;

    return Err(error);
}
```

<!-- `"cancel flight"` is a normal workflow step, so Laravel retries and records it like `"book flight"` and `"book hotel"`. -->
`"cancel flight"`는 일반 워크플로 단계이므로, Laravel은 `"book flight"` 및 `"book hotel"`과 마찬가지로 이를 재시도하고 기록합니다.

<a name="parallel-steps"></a>
<!-- ### Parallel steps -->
### Parallel steps

<!-- Use `task::try_join!` to run multiple steps concurrently on the current worker. If one step fails permanently, `task::try_join!` cancels the remaining steps and returns that error: -->
현재 워커에서 여러 단계를 동시에 실행하려면 `task::try_join!`을 사용하세요. 한 단계가 영구적으로 실패하면 `task::try_join!`은 나머지 단계를 취소하고 해당 오류를 반환합니다.

```rust
use laravel::task;

let (projects, teammates) = task::try_join!(
    run.step("count projects", self.count_projects()),
    run.step("count teammates", self.count_teammates()),
)?;
```

<!-- To fan work out across multiple queue workers and wait for all of it to finish, [claim](#early-resumes) the completion token when you start the workflow so a fast batch can't finish before `wait_for` runs, dispatch a [job batch](queues.md#job-batches) whose `finally` callback calls [`workflow::resume`](#waiting-and-resuming) with whether the batch succeeded, and pause the workflow with `run.wait_for`: -->
여러 큐 워커에 작업을 분산하고 모든 작업이 끝날 때까지 기다리려면, 워크플로를 시작할 때 완료 토큰을 [claim](#early-resumes)하세요. 그러면 빠르게 처리되는 배치가 `wait_for` 실행 전에 끝나는 경우에 대비할 수 있습니다. 배치 성공 여부를 담아 [`workflow::resume`](#waiting-and-resuming)을 호출하는 `finally` 콜백을 가진 [job batch](queues.md#job-batches)를 디스패치한 다음, `run.wait_for`로 워크플로를 일시 중지하세요.

```rust
use laravel::queue::{self, Batch, callback};
use laravel::workflow::{self, Run};

#[callback]
async fn batch_finished(token: String, batch: &Batch) -> laravel::Result<()> {
    workflow::resume(token, batch.failed_jobs() == 0).await?;

    Ok(())
}

// Claim the token before starting so early completions are buffered:
// ImportContacts { import_id, chunks }
//     .start()
//     .claim(format!("imports.{import_id}.done"))
//     .await?;

async fn handle(self, run: &Run) -> laravel::Result<()> {
    let token = format!("imports.{}.done", self.import_id);

    run.step("dispatch batch", async {
        let jobs = self.chunks.iter().cloned().map(|rows| ImportCsv { rows });

        queue::batch(jobs).finally(batch_finished(token.clone())).await?;

        Ok(())
    })
    .await?;

    let succeeded = run.wait_for::<bool>(&token).await?;

    if !succeeded {
        return Err(laravel::Error::msg("one or more import jobs failed"));
    }

    run.step("mark import complete", self.mark_complete()).await?;

    Ok(())
}
```

<a name="rules-for-handle"></a>
<!-- ## Rules for `handle` -->
## Rules for `handle`

<!-- Because `handle` replays from the top on every advance, it must follow deterministic control flow. Laravel enforces what it can and fails the run with a descriptive error if a rule is violated: -->
`handle`은 실행을 진행할 때마다 처음부터 재현되므로 결정적인 제어 흐름을 따라야 합니다. Laravel은 강제할 수 있는 규칙을 적용하며, 규칙을 위반하면 원인을 설명하는 오류와 함께 실행을 실패시킵니다.

<!--
- **Perform all I/O inside steps.** A database query or HTTP call outside a step may return different results on replay. If `handle` awaits anything other than an operation on `&Run`, the run fails and reports the last step it passed.
- **Branch only on workflow inputs and recorded step, sleep, or wait results.** Read the current time and random values inside steps. `run.id()` and `run.started_at()` are deterministic across replays and safe to call anywhere.
- **Keep step names and wait tokens unique within a run.** Reusing a step name or wait token fails the run, as does reading from the same inbox token through two separate `Inbox` handles.
- **Avoid `task::select!` and spawning tasks around steps.** A cancelled branch stops mid-step and restarts on the next advance. To expire a wait after a duration, chain `.timeout(..)` on `wait_for` instead of combining it with `run.sleep` in `task::select!`.
-->
- **모든 I/O는 단계 안에서 수행하세요.** 단계 밖의 데이터베이스 쿼리나 HTTP 호출은 재현 시 다른 결과를 반환할 수 있습니다. `handle`이 `&Run`에 대한 연산 이외의 것을 await하면 실행이 실패하고 마지막으로 통과한 단계를 보고합니다.
- **워크플로 입력과 기록된 단계, 슬립 또는 대기의 결과만을 기준으로 분기하세요.** 현재 시간과 난수는 단계 안에서 읽으세요. `run.id()`와 `run.started_at()`는 재현할 때마다 동일하므로 어디서 호출해도 안전합니다.
- **단계 이름과 대기 토큰은 실행 안에서 고유하게 유지하세요.** 단계 이름이나 대기 토큰을 재사용하면 실행이 실패합니다. 서로 다른 두 `Inbox` 핸들로 같은 받은 편지함 토큰을 읽는 경우도 마찬가지입니다.
- **단계를 `task::select!`로 감싸거나 단계를 실행하는 태스크를 생성하지 마세요.** 취소된 분기는 단계 중간에 멈추고 다음 진행에서 다시 시작합니다. 일정 시간 뒤 대기를 만료시키려면 `task::select!` 안에서 `run.sleep`과 조합하는 대신 `wait_for`에 `.timeout(..)`을 연결하세요.

<a name="changing-a-workflow-with-runs-in-flight"></a>
<!-- ### Changing a workflow with runs in flight -->
### Changing a workflow with runs in flight

<!-- Because workflows can sleep or wait for days, you will often deploy changes to a workflow while existing runs are still in flight. When a sleeping run wakes up, Laravel runs your newly deployed `handle` method and matches each `run.step` call against the step names already recorded for that run. That makes adding or removing steps safe in most cases, while renaming steps or changing stored return types requires extra care: -->
워크플로는 며칠 동안 슬립하거나 대기할 수 있으므로, 기존 실행이 진행 중인 상태에서 워크플로 변경 사항을 배포하는 경우가 많습니다. 슬립 중인 실행이 깨어나면 Laravel은 새로 배포한 `handle` 메서드를 실행하고 각 `run.step` 호출을 해당 실행에 이미 기록된 단계 이름과 대조합니다. 따라서 대부분의 경우 단계 추가나 제거는 안전하지만, 단계 이름을 바꾸거나 저장된 반환 타입을 변경할 때는 주의가 필요합니다.

<!--
| Change | Effect on in-flight runs |
| --- | --- |
| Add a step | Runs the new step once reached |
| Remove a step | Ignores the previously recorded result |
| Rename a step | Executes it again under the new name, so avoid renaming steps with side effects |
| Change a step's output type | Fails naming the step unless stored JSON still deserializes; use `#[serde(default)]` and `#[serde(alias)]` |
| Rewrite the flow | Introduce a new workflow struct and retain the old one until existing runs finish |
-->
| 변경 사항 | 진행 중인 실행에 미치는 영향 |
| --- | --- |
| 단계 추가 | 새 단계에 도달하면 해당 단계를 실행함 |
| 단계 제거 | 이전에 기록된 결과를 무시함 |
| 단계 이름 변경 | 새 이름으로 다시 실행되므로 부수 효과가 있는 단계의 이름은 변경하지 마세요 |
| 단계의 출력 타입 변경 | 저장된 JSON이 여전히 역직렬화되는 경우가 아니면 단계 이름을 명시하며 실패함; `#[serde(default)]` 및 `#[serde(alias)]` 사용 |
| 흐름 재작성 | 새 워크플로 구조체를 도입하고 기존 실행이 완료될 때까지 이전 구조체를 유지하세요 |

<a name="sleeping"></a>
<!-- ## Sleeping -->
## Sleeping

<!-- Call `run.sleep` to suspend a run for a duration, or `run.sleep_until` to wait until a specific `Timestamp` or `ZonedDateTime`. Sequential sleeps are numbered automatically, appearing in `workflow:show` as `sleep 1`, `sleep 2`, and so on, though you may label any sleep with `named`: -->
일정 기간 실행을 일시 중단하려면 `run.sleep`을 호출하고, 특정 `Timestamp` 또는 `ZonedDateTime`까지 기다리려면 `run.sleep_until`을 호출하세요. 순차적인 슬립에는 자동으로 번호가 매겨지며, `workflow:show`에는 `sleep 1`, `sleep 2` 등으로 표시됩니다. `named`로 원하는 슬립에 이름을 붙일 수도 있습니다.

```rust
use laravel::time::ToSpan;

run.sleep(3.days()).await?;

run.sleep(1.hours()).named("trial grace period").await?;

run.sleep_until(self.trial_ends_at).await?;
```

<!-- Because sleeps are implemented as delayed queue jobs, they require a queue connection that supports delays. SQS FIFO queues do not support delays, and the `sync` connection executes jobs immediately, pausing at the first sleep until a test or `workflow:recover` advances the run. -->
슬립은 지연된 큐 잡으로 구현되므로 지연을 지원하는 큐 연결이 필요합니다. SQS FIFO 큐는 지연을 지원하지 않습니다. `sync` 연결은 잡을 즉시 실행하며, 테스트나 `workflow:recover`가 실행을 진행할 때까지 첫 번째 슬립에서 일시 중지합니다.

<a name="waiting-and-resuming"></a>
<!-- ## Waiting and resuming -->
## Waiting and resuming

<!-- `run.wait_for::<T>(token)` suspends the run until another part of your application delivers a value via `workflow::resume(token, value)`. For example, this workflow pauses until a manager approves or rejects an expense: -->
`run.wait_for::<T>(token)`은 애플리케이션의 다른 부분에서 `workflow::resume(token, value)`로 값을 전달할 때까지 실행을 일시 중단합니다. 예를 들어 다음 워크플로는 관리자가 경비를 승인하거나 거절할 때까지 일시 중지합니다.

```rust
use laravel::workflow::{Run, workflow};
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
pub enum Decision {
    Approved,
    Rejected { reason: String },
}

#[workflow]
impl ApproveExpense {
    async fn handle(self, run: &Run) -> laravel::Result<()> {
        run.step("ask the manager", self.ask_manager()).await?;

        let decision = run
            .wait_for::<Decision>(format!("expenses.{}.decision", self.expense_id))
            .await?;

        match decision {
            Decision::Approved => run.step("pay out", self.pay_out()).await,
            Decision::Rejected { reason } => {
                run.step("notify the employee", self.reject(&reason)).await
            }
        }
    }
}
```

<!-- When the run reaches `wait_for`, it claims ownership of `expenses.42.decision` until the run completes, fails, or is cancelled. In this example, the approval email links to a route whose handler resumes the waiting run: -->
실행이 `wait_for`에 도달하면 완료, 실패 또는 취소될 때까지 `expenses.42.decision`의 소유권을 확보합니다. 이 예제에서 승인 이메일은 대기 중인 실행을 재개하는 핸들러의 라우트로 연결됩니다.

```rust
use laravel::prelude::*;
use laravel::workflow::{self, Resumed};

pub async fn approve(Params(expense_id): Params<i64>) -> laravel::Result<Redirect> {
    let resumed =
        workflow::resume(format!("expenses.{expense_id}.decision"), Decision::Approved).await?;

    if resumed == Resumed::NotFound {
        return Ok(
            Redirect::to("/expenses")
                .with("status", "This expense was already decided."),
        );
    }

    Ok(Redirect::to("/expenses"))
}
```

<!-- `workflow::resume` returns `Resumed::Delivered` when an active run owns the token and receives the value, or `Resumed::NotFound` when no active run owns it (storing nothing, so a duplicate click on an already-decided expense won't accidentally resume a future run). Inside `db::transaction`, `workflow::resume` defers delivery until commit and returns `Resumed::Pending`. -->
`workflow::resume`은 활성 실행이 토큰을 소유하고 값을 수신하면 `Resumed::Delivered`를 반환합니다. 토큰을 소유한 활성 실행이 없으면 `Resumed::NotFound`를 반환합니다. 이때는 아무것도 저장하지 않으므로 이미 결정된 경비를 중복 클릭해도 나중의 실행이 의도치 않게 재개되지 않습니다. `db::transaction` 안에서는 `workflow::resume`이 커밋까지 전달을 미루고 `Resumed::Pending`을 반환합니다.

<!-- A wait token is an identifier, not a secret. Anyone who can reach the route can resume the run, so protect it with an authorization [policy](authorization.md) (for example, checking that the signed-in user manages the expense) or a [signed URL](urls.md#signed-urls). -->
대기 토큰은 식별자이며 비밀 값이 아닙니다. 라우트에 접근할 수 있는 누구나 실행을 재개할 수 있으므로, 로그인한 사용자가 해당 경비를 관리하는지 확인하는 등의 인가 [policy](authorization.md)나 [signed URL](urls.md#signed-urls)로 보호하세요.

<!-- Because a per-record token like `expenses.42.decision` always routes to whichever run for that expense is currently active, an approval page left open in an old tab could still decide a newer run. If a page should only resume the specific run that rendered it, include `run.id()` in the token and pass that token in the form or link (or use a [resume URL](#resume-urls), which embeds the token for you): -->
`expenses.42.decision`과 같은 레코드별 토큰은 항상 해당 경비의 현재 활성 실행으로 전달합니다. 따라서 오래된 탭에 열어 둔 승인 페이지에서도 더 최근의 실행에 대한 결정을 내릴 수 있습니다. 페이지를 렌더링한 특정 실행만 재개해야 한다면 토큰에 `run.id()`를 포함하고 폼이나 링크에 해당 토큰을 전달하세요. 또는 토큰을 자동으로 포함하는 [resume URL](#resume-urls)을 사용하세요.

```rust
let token = format!("expenses.{}.decision.{}", self.expense_id, run.id());

let decision = run.wait_for::<Decision>(token).await?;
```

<!-- Only one active run may own a given token at a time; if a second run calls `wait_for` on a token already owned by another active run, the second run fails with an error naming the owner. Include the record's ID in your tokens, and use a [unique start](#starting-a-run-once) when a record should only have one active run at a time. -->
한 토큰은 한 번에 하나의 활성 실행만 소유할 수 있습니다. 다른 활성 실행이 이미 소유한 토큰으로 두 번째 실행이 `wait_for`를 호출하면 소유자를 명시하는 오류와 함께 두 번째 실행이 실패합니다. 토큰에 레코드 ID를 포함하세요. 레코드별로 활성 실행이 한 번에 하나만 있어야 한다면 [unique start](#starting-a-run-once)를 사용하세요.

<!-- Chaining `.timeout(span)` changes the wait's return type to `Option<T>`, yielding `None` if the duration elapses before a resume arrives: -->
`.timeout(span)`을 연결하면 대기의 반환 타입이 `Option<T>`로 바뀝니다. 재개 요청이 도착하기 전에 지정한 시간이 지나면 `None`을 반환합니다.

```rust
let decision = run
    .wait_for::<Decision>(format!("expenses.{}.decision", self.expense_id))
    .timeout(3.days())
    .await?;
```

<!-- To inspect the waiting run before resuming it (for example, to check its attributes), call `workflow::waiting_for(token)`. It returns `Some(RunInfo)` for the run currently suspended on that token, or `None` if no run is waiting (including a run that has [claimed](#early-resumes) the token but hasn't reached `wait_for` yet): -->
대기 중인 실행을 재개하기 전에 속성을 확인하는 등의 검사를 하려면 `workflow::waiting_for(token)`을 호출하세요. 현재 해당 토큰에서 일시 중단된 실행이 있으면 `Some(RunInfo)`를 반환하고, 대기 중인 실행이 없으면 `None`을 반환합니다. 토큰을 [claimed](#early-resumes)했지만 아직 `wait_for`에 도달하지 않은 실행도 대기 중인 실행에 포함되지 않습니다.

```rust
let waiting = workflow::waiting_for(format!("expenses.{expense_id}.decision")).await?;

if let Some(run) = waiting {
    // Check run.attributes() before resuming...
}
```

<a name="early-resumes"></a>
<!-- ### Early resumes -->
### Early resumes

<!-- Sometimes a resume arrives before the workflow reaches `wait_for`. For example, a step might ask a payment gateway to charge a card, and the gateway's webhook might hit your application before the step finishes and the workflow advances to `run.wait_for`. Because no run owns the token yet, `workflow::resume` returns `Resumed::NotFound`. -->
워크플로가 `wait_for`에 도달하기 전에 재개 요청이 도착하는 경우가 있습니다. 예를 들어 단계에서 결제 게이트웨이에 카드 결제를 요청하면, 해당 단계가 끝나 워크플로가 `run.wait_for`로 진행하기 전에 게이트웨이의 웹훅이 애플리케이션에 도착할 수 있습니다. 아직 토큰을 소유한 실행이 없으므로 `workflow::resume`은 `Resumed::NotFound`를 반환합니다.

<!-- To buffer early resumes for a run, claim the token when you start it. The run owns the token immediately, and any values sent before it reaches `wait_for` are queued and delivered in order: -->
일찍 도착한 재개 요청을 실행에 버퍼링하려면 실행을 시작할 때 토큰을 확보하세요. 실행이 즉시 토큰을 소유하고, `wait_for`에 도달하기 전에 전송된 값은 큐에 쌓여 순서대로 전달됩니다.

```rust
let run_id = ChargeOrder { order_id }
    .start()
    .claim(format!("orders.{order_id}.charged"))
    .await?;
```

<!-- Starting the run fails if another active run already owns the token. You may chain `claim` for each token the run will wait on. -->
다른 활성 실행이 이미 토큰을 소유하고 있다면 실행 시작이 실패합니다. 실행에서 기다릴 각 토큰에 대해 `claim`을 연결할 수 있습니다.

<!-- If you don't know the token at start time, return a non-2xx status from your webhook handler when `workflow::resume` returns `Resumed::NotFound` so the provider retries once the run is waiting. [Webhook URLs](#webhook-urls) do this automatically by responding with `404 Not Found`. In a custom route handler, match on the result: -->
시작 시점에 토큰을 알 수 없다면 `workflow::resume`이 `Resumed::NotFound`를 반환할 때 웹훅 핸들러에서 2xx가 아닌 상태 코드를 반환하세요. 그러면 실행이 대기 상태가 된 후 프로바이더가 재시도할 수 있습니다. [Webhook URLs](#webhook-urls)는 `404 Not Found`로 응답하여 이를 자동으로 처리합니다. 커스텀 라우트 핸들러에서는 결과를 패턴 매칭하세요.

```rust
use laravel::prelude::*;
use laravel::workflow::{self, Resumed};

pub async fn charged(
    Params(order_id): Params<i64>,
    Json(charge): Json<Charge>,
) -> StatusCode {
    match workflow::resume(format!("orders.{order_id}.charged"), charge).await {
        Ok(Resumed::NotFound) => StatusCode::NOT_FOUND,
        Ok(_) => StatusCode::ACCEPTED,
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR,
    }
}
```

<a name="typed-tokens"></a>
<!-- ### Typed tokens -->
### Typed tokens

<!-- With string tokens, the workflow and the handler that resumes it are decoupled, so nothing stops a handler from sending the wrong type and causing a deserialization failure at runtime. Define a helper returning `workflow::Token<T>` so both sides share the same token string and payload type at compile time: -->
문자열 토큰을 사용하면 워크플로와 이를 재개하는 핸들러가 서로 독립적입니다. 따라서 핸들러가 잘못된 타입을 전송하여 런타임에 역직렬화 실패를 일으키는 것을 막을 수 없습니다. `workflow::Token<T>`를 반환하는 헬퍼를 정의하면 양쪽이 컴파일 시점에 같은 토큰 문자열과 페이로드 타입을 공유할 수 있습니다.

```rust
use laravel::workflow::Token;

pub fn decision(expense_id: i64) -> Token<Decision> {
    Token::new(format!("expenses.{expense_id}.decision"))
}
```

<!-- The workflow can then wait without specifying a turbofish, and the handler is type-checked against `Decision`: -->
그러면 워크플로는 터보피시 구문을 지정하지 않고 대기할 수 있으며, 핸들러에서는 `Decision`을 기준으로 타입 검사를 수행합니다.

```rust
// In the workflow...
let decided = run.wait_for(decision(self.expense_id)).await?;

// In the route's handler...
workflow::resume(decision(expense_id), Decision::Approved).await?;
```

<!-- Plain strings remain supported wherever a token is accepted. `Token<T>` serializes as its underlying string, so you can store one on models or workflow structs. -->
토큰을 받는 모든 곳에서 일반 문자열도 계속 지원합니다. `Token<T>`는 내부 문자열로 직렬화되므로 모델이나 워크플로 구조체에 저장할 수 있습니다.

<a name="resume-urls"></a>
<!-- ### Resume URLs -->
### Resume URLs

<!-- When a route exists solely to resume a workflow, like the `approve` handler above, Laravel can generate signed URLs for you in two styles. -->
위의 `approve` 핸들러처럼 워크플로를 재개하기 위한 용도로만 라우트가 존재하는 경우, Laravel은 두 가지 방식으로 서명된 URL을 생성할 수 있습니다.

<!-- `workflow::resume_url(token, value)` returns a `ResumeUrl` representing a signed link that embeds a fixed payload, like an "Approve" button in an email. `ResumeUrl` implements `Display` and `Serialize`, so you can call `.to_string()` or pass it directly into a mailable, template, or JSON payload: -->
`workflow::resume_url(token, value)`는 이메일의 "승인" 버튼처럼 고정된 페이로드가 포함된 서명된 링크를 나타내는 `ResumeUrl`를 반환합니다. `ResumeUrl`는 `Display`와 `Serialize`를 구현하므로, `.to_string()`를 호출하거나 mailable, 템플릿 또는 JSON 페이로드에 직접 전달할 수 있습니다:

```rust
use laravel::mail;
use laravel::time::ToSpan;
use laravel::workflow;

let token = format!("expenses.{}.decision", self.expense_id);

run.step("email the manager", async {
    let approval_url = workflow::resume_url(&token, Decision::Approved)?
        .expires(3.days())
        .to_string();

    mail::to(&self.manager_email)
        .send(ApproveExpenseMail { approval_url })
        .await
})
.await?;

let decision = run.wait_for::<Decision>(&token).await?;
```

<a name="webhook-urls"></a>
<!-- #### Webhook URLs -->
#### Webhook URLs

<!-- `workflow::webhook_url(token)` generates a signed callback URL that an external service can POST JSON to in order to resume your workflow. For example, in the step below, we send an uploaded receipt's URL along with a signed callback URL to an external receipt scanning service, then pause the workflow until the scanner POSTs back the scanned total in cents: -->
`workflow::webhook_url(token)`은 외부 서비스가 워크플로를 재개하기 위해 JSON을 POST할 수 있는 서명된 콜백 URL을 생성합니다. 예를 들어 아래 단계에서는 업로드한 영수증의 URL과 서명된 콜백 URL을 외부 영수증 스캔 서비스로 전송합니다. 그다음 스캐너가 읽어 낸 총액을 센트 단위로 POST할 때까지 워크플로를 일시 중지합니다.

```rust
use laravel::http::client;
use serde::Deserialize;
use serde_json::json;

#[derive(Deserialize)]
pub struct Scan {
    pub total_cents: i64,
}

let token = format!("expenses.{}.scan", self.expense_id);

run.step("request receipt scan", async {
    let callback_url = workflow::webhook_url(&token)?.to_string();

    client::post("https://scanner.example.com/scans")
        .json(json!({ "receipt_url": self.receipt_url, "callback_url": callback_url }))
        .ensure_successful()
        .await?;

    Ok(())
})
.await?;

let scan = run.wait_for::<Scan>(&token).await?;
```

<!-- Webhook requests whose body is not valid JSON receive a `400` response while the run keeps waiting. By default, the workflow decodes the body as `T` during its next advance, failing the run if the schema does not match. -->
본문이 유효한 JSON이 아닌 웹훅 요청에는 `400`으로 응답하며, 실행은 계속 대기합니다. 기본적으로 워크플로는 다음 진행에서 본문을 `T`로 디코딩하고, 스키마가 일치하지 않으면 실행을 실패시킵니다.

<a name="customizing-the-resume-response"></a>
<!-- #### Customizing the response -->
#### Customizing the response

<!-- By default, Laravel serves these URLs automatically and responds with `202 Accepted` (or `404 Not Found` when no active run owns the token). To return a custom view, JSON payload, or redirect instead, chain `respond` with one of your route handlers and its parameters, and accept `workflow::Resume<T>` as the handler's final parameter: -->
기본적으로 Laravel은 이 URL을 자동으로 제공하고 `202 Accepted`로 응답합니다. 토큰을 소유한 활성 실행이 없다면 `404 Not Found`로 응답합니다. 대신 커스텀 뷰, JSON 페이로드 또는 리다이렉트를 반환하려면 `respond`에 라우트 핸들러와 해당 파라미터를 연결하고, 핸들러의 마지막 파라미터로 `workflow::Resume<T>`를 받으세요.

```rust
use laravel::prelude::*;
use laravel::view::View;
use laravel::workflow::{self, Resume, Resumed};

pub async fn decided(
    Params(expense_id): Params<i64>,
    resume: Resume<Decision>,
) -> View {
    let approved = matches!(resume.value, Decision::Approved);
    let already_decided = resume.outcome == Resumed::NotFound;

    view(
        "expenses.decided",
        data! {
            expense_id => expense_id,
            approved => approved,
            already_decided => already_decided,
        },
    )
}
```

```rust
let approval_url = workflow::resume_url("expenses.42.decision", Decision::Approved)?
    .expires(3.days())
    .respond(expenses::decided, 42)?;
```

<!-- Extracting `Resume<T>` verifies the signature, resumes the workflow before your handler runs, and provides the decoded payload. Invalid or expired signatures return `403` without invoking the handler. `resume.outcome` is `Resumed::NotFound` if no unfinished run owns the token (for example, when a user clicks the link again after the run has finished). Routes that do not extract `Resume<T>` fail to compile with `respond`. Route middleware runs beforehand, so attaching `Authenticate` ensures only signed-in users can resume the run. -->
`Resume<T>`를 추출하면 서명을 검증하고, 핸들러가 실행되기 전에 워크플로를 재개하며, 디코딩된 페이로드를 제공합니다. 유효하지 않거나 만료된 서명은 핸들러를 호출하지 않고 `403`을 반환합니다. 토큰을 소유한 미완료 실행이 없으면(예를 들어, 실행이 완료된 후 사용자가 링크를 다시 클릭하는 경우) `resume.outcome`는 `Resumed::NotFound`입니다. `Resume<T>`를 추출하지 않는 라우트는 `respond`와 함께 사용하면 컴파일에 실패합니다. 라우트 미들웨어가 먼저 실행되므로, `Authenticate`를 연결하면 로그인한 사용자만 실행을 재개할 수 있습니다.

<!-- Because the signature only proves that Laravel generated the URL and not who opened it, anyone with the link can trigger it, including automated email link scanners. For sensitive approvals, protect the route with `Authenticate` or link to a confirmation page that calls `workflow::resume` on form submission. -->
서명은 Laravel이 URL을 생성했다는 사실만 증명하고 누가 열었는지는 증명하지 않으므로, 자동화된 이메일 링크 스캐너를 포함하여 링크를 가진 누구나 이를 트리거할 수 있습니다. 민감한 승인 작업의 경우, `Authenticate`로 라우트를 보호하거나 폼 제출 시 `workflow::resume`을 호출하는 확인 페이지로 연결하세요.

<a name="inboxes"></a>
<!-- ### Inboxes -->
### Inboxes

<!-- `run.wait_for` waits for a single value, whereas `run.inbox_for::<T>(token)` lets a workflow receive multiple messages over time. Each call to `next()` suspends the run until another message arrives on that token, delivering messages in arrival order. -->
`run.wait_for`는 값 하나를 기다립니다. 반면 `run.inbox_for::<T>(token)`을 사용하면 워크플로가 시간에 걸쳐 여러 메시지를 받을 수 있습니다. `next()`를 호출할 때마다 해당 토큰에 다음 메시지가 도착할 때까지 실행을 일시 중단하며, 메시지는 도착 순서대로 전달됩니다.

<!-- For example, suppose a large expense requires sign-off from two different managers. The workflow below notifies the approvers and loops over incoming `Vote` messages, rejecting the expense immediately if anyone votes no, approving it once two distinct managers vote yes, or expiring if five days pass between votes: -->
예를 들어 고액의 경비에는 서로 다른 관리자 두 명의 승인이 필요하다고 가정해 보겠습니다. 아래 워크플로는 승인자에게 알리고 들어오는 `Vote` 메시지를 반복해서 처리합니다. 누군가 반대하면 즉시 경비를 거절하고, 서로 다른 관리자 두 명이 찬성하면 승인합니다. 투표 사이에 5일이 지나면 만료됩니다.

```rust
use std::collections::HashSet;

use laravel::queue::Queueable;
use laravel::time::ToSpan;
use laravel::workflow::{Run, workflow};
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
pub struct Vote {
    pub approver_id: i64,
    pub approve: bool,
}

#[derive(Serialize, Deserialize)]
pub enum Outcome {
    Approved,
    Rejected,
    Expired,
}

#[derive(Queueable)]
pub struct ApproveLargeExpense {
    pub expense_id: i64,
}

#[workflow]
impl ApproveLargeExpense {
    async fn handle(self, run: &Run) -> laravel::Result<Outcome> {
        let mut votes = run.inbox_for::<Vote>(format!("expenses.{}.votes", self.expense_id));

        run.step("ask the approvers", self.ask_approvers()).await?;

        let mut approvers = HashSet::new();

        while let Some(vote) = votes.next().timeout(5.days()).await? {
            if !vote.approve {
                return Ok(Outcome::Rejected);
            }

            approvers.insert(vote.approver_id);

            if approvers.len() == 2 {
                return Ok(Outcome::Approved);
            }
        }

        Ok(Outcome::Expired)
    }
}
```

<!-- Each approver's vote is delivered via `workflow::resume(format!("expenses.{expense_id}.votes"), vote)` in a route handler. The loop exits when your code returns or breaks, or when `.timeout(span)` elapses and `next()` returns `None`. -->
각 승인자의 투표는 라우트 핸들러에서 `workflow::resume(format!("expenses.{expense_id}.votes"), vote)`를 통해 전달됩니다. 코드가 반환하거나 반복을 중단하면 루프가 종료됩니다. `.timeout(span)`이 지나 `next()`가 `None`을 반환하는 경우에도 종료됩니다.

<!-- Once a read times out, Laravel records that timeout so execution continues normally with any steps after the loop, and replays exit the loop at the same point even if late messages arrive afterward. Because the timeout applies per read, calling `next()` again after a timeout continues listening and receives any messages that arrive later without skipping them. -->
읽기 작업이 타임아웃되면 Laravel은 해당 타임아웃을 기록합니다. 이후 루프 뒤의 단계로 정상적으로 실행을 이어 가며, 늦은 메시지가 나중에 도착해도 재현 시 같은 지점에서 루프를 종료합니다. 타임아웃은 읽기마다 적용되므로, 타임아웃 후 `next()`를 다시 호출하면 수신을 계속하며 나중에 도착한 메시지도 건너뛰지 않고 받습니다.

<!-- You can also build [resume and webhook URLs](#resume-urls) for an inbox token. Because every request appends another message, clicking a link twice sends two votes, so deduplicate by approver ID as the `HashSet` above does rather than counting raw messages. -->
받은 편지함 토큰에 대한 [resume and webhook URLs](#resume-urls)도 만들 수 있습니다. 요청마다 메시지가 하나씩 추가되므로 링크를 두 번 클릭하면 투표도 두 번 전송됩니다. 따라서 단순히 메시지 수를 세지 말고 위의 `HashSet`처럼 승인자 ID로 중복을 제거하세요.

<!-- The first `next()` claims the token for the run, as `wait_for` does, and the inbox then delivers every message sent to the token, including messages that arrive while the run is busy with a step. To keep messages sent before the first read, [claim the token at the start](#early-resumes). Because messages replay on every advance, a run may read from a single inbox at most 1,000 times before failing. -->
첫 번째 `next()`는 `wait_for`와 마찬가지로 실행을 위해 토큰을 확보합니다. 이후 받은 편지함은 실행이 단계를 처리하는 동안 도착한 메시지까지 포함해 해당 토큰으로 전송된 모든 메시지를 전달합니다. 처음 읽기 전에 전송된 메시지를 보존하려면 [claim the token at the start](#early-resumes)를 사용하세요. 메시지는 매번 실행을 진행할 때 재현되므로, 한 실행이 하나의 받은 편지함에서 읽을 수 있는 횟수는 최대 1,000회이며 이를 넘으면 실패합니다.

<a name="inspecting-and-cancelling-runs"></a>
<!-- ## Inspecting and cancelling runs -->
## Inspecting and cancelling runs

<!-- `workflow::find` loads a run by ID, returning its status, steps, and output or error. `RunInfo` implements `Serialize`, so a handler can return it directly as JSON for a progress page: -->
`workflow::find`는 ID로 실행을 불러오고 상태, 단계, 출력 또는 오류를 반환합니다. `RunInfo`는 `Serialize`를 구현하므로 핸들러에서 진행 상황 페이지에 JSON으로 직접 반환할 수 있습니다.

```rust
use laravel::prelude::*;
use laravel::workflow::{self, RunId, RunInfo};

pub async fn show(Params(run_id): Params<RunId>) -> laravel::Result<Json<RunInfo>> {
    let run = workflow::find(run_id).await?.or_abort(404)?;

    Ok(Json(run))
}
```

<!-- `RunInfo` provides `status()`, `steps()` with attempt counts and timing, `output::<T>()`, `error()`, `attributes()`, and `waiting_for()`. On a wait record, `timed_out()` distinguishes timed-out waits from resumed ones. -->
`RunInfo`는 `status()`, 시도 횟수와 시간 정보를 포함한 `steps()`, `output::<T>()`, `error()`, `attributes()`, `waiting_for()`를 제공합니다. 대기 기록의 `timed_out()`은 타임아웃된 대기와 재개된 대기를 구분합니다.

<!-- You may use `workflow::runs()` to read all recent runs, newest first. By default, Laravel returns up to 50 matches. Use `limit` to request more or fewer runs. For example, you may want to show only the last ten failed charges for a tenant: -->
`workflow::runs()`를 사용하여 최근 실행을 최신순으로 모두 조회할 수 있습니다. 기본적으로 Laravel은 일치하는 실행을 최대 50개 반환합니다. 더 많거나 적은 수의 실행을 요청하려면 `limit`을 사용합니다. 예를 들어 특정 테넌트의 최근 실패한 결제 열 건만 표시할 수 있습니다:

```rust
use laravel::workflow::{self, RunSummary, Status};

pub async fn failed_charges() -> laravel::Result<Vec<RunSummary>> {
    workflow::runs()
        .workflow("orders.charge")
        .status(Status::Failed)
        .attribute("tenant", "acme")
        .limit(10)
        .await
}
```

<!-- Each `RunSummary` includes the run's ID, workflow name, status, attributes, and timestamps. Pass `summary.id` to `workflow::find` when you need the steps, output, or error. -->
각 `RunSummary`에는 실행 ID, 워크플로 이름, 상태, 속성 및 타임스탬프가 포함됩니다. 단계, 출력 또는 오류가 필요한 경우 `summary.id`를 `workflow::find`에 전달합니다.

<!-- Call `workflow::cancel(run_id)` to stop an active run and dispatch `RunCancelled`, matching the `workflow:cancel` command. Any currently executing step finishes, and no further steps start. You can optionally attach a reason that appears in `workflow:show`, `RunInfo::error()`, and the `RunCancelled` event: -->
활성 실행을 중지하고 `RunCancelled`를 디스패치하려면 `workflow::cancel(run_id)`를 호출하세요. 이는 `workflow:cancel` 명령어와 같은 동작입니다. 현재 실행 중인 단계는 끝까지 진행되지만, 그 뒤의 단계는 시작하지 않습니다. 선택적으로 사유를 첨부할 수 있으며, 이 사유는 `workflow:show`, `RunInfo::error()`, `RunCancelled` 이벤트에 표시됩니다.

```rust
workflow::cancel(run_id).reason("the customer closed their account").await?;
```

<!-- If a run failed during a service outage, you can retry it once the service recovers. `workflow::retry` queues the run again and reuses the results of completed steps. It returns `false` if the run doesn't exist, hasn't failed, or Laravel has purged its data: -->
서비스 중단 중에 실행이 실패했다면 서비스가 복구된 후 재시도할 수 있습니다. `workflow::retry`는 실행을 다시 큐에 넣고 완료된 단계의 결과를 재사용합니다. 실행이 존재하지 않거나, 실패하지 않았거나, Laravel이 해당 데이터를 삭제한 경우 `false`를 반환합니다:

```rust
if !laravel::workflow::retry(run_id).await? {
    return Err(laravel::abort_with(409, "This run can't be retried."));
}
```

<!-- `RunId` is a UUID that binds and decodes directly as a `uuid` database column, so you can store it on a model to track or inspect a run later. Add a `table.uuid("onboarding_run_id").nullable()` column in your migration, then add a `RunId` field to your model: -->
`RunId`는 `uuid` 데이터베이스 컬럼으로 직접 바인딩되고 디코딩되는 UUID입니다. 따라서 모델에 저장하여 나중에 실행을 추적하거나 확인할 수 있습니다. 마이그레이션에 `table.uuid("onboarding_run_id").nullable()` 컬럼을 추가한 뒤 모델에 `RunId` 필드를 추가하세요.

```rust
use laravel::model::{model, update};
use laravel::workflow::{self, RunId};

#[model]
pub struct User {
    pub id: i64,
    pub onboarding_run_id: Option<RunId>,
}

// When starting the workflow...
let run_id = OnboardUser { user_id: user.id }.start().await?;

update!(user { onboarding_run_id: Some(run_id) }).await?;

// Later, when inspecting or cancelling the run...
if let Some(run_id) = user.onboarding_run_id {
    let run = workflow::find(run_id).await?;
}
```

<a name="commands"></a>
<!-- ### Commands -->
### Commands

<!--
| Command | Description |
| --- | --- |
| `workflow:list` | Lists runs, newest first. Filter with `--status=failed`, `--name=users.onboard`, and `--attribute tenant=acme` |
| `workflow:show {id}` | Displays a run's input, status, attributes, output or error, and each step's attempts, timing, and errors |
| `workflow:retry {id}` | Resumes a failed run from the failing step while keeping earlier recorded steps intact and resetting the step's retries |
| `workflow:cancel {id}` | Cancels active runs. Pass `--reason="..."` to record why |
| `workflow:recover` | Requeues runs whose start, sleep, timeout, or retry was due at least 15 minutes ago, and resumed runs that haven't continued |
| `workflow:prune` | Removes runs finished more than 24 hours ago, with their steps and resume values. Customize retention with `--hours=72` |
-->
| 명령어 | 설명 |
| --- | --- |
| `workflow:list` | 실행 목록을 최신순으로 표시합니다. `--status=failed`, `--name=users.onboard`, `--attribute tenant=acme`으로 필터링할 수 있습니다 |
| `workflow:show {id}` | 실행의 입력, 상태, 속성, 출력 또는 오류와 각 단계의 시도 횟수, 소요 시간, 오류를 표시합니다 |
| `workflow:retry {id}` | 이전에 기록된 단계는 그대로 유지하고 해당 단계의 재시도 횟수를 초기화하면서 실패한 단계부터 실행을 재개합니다 |
| `workflow:cancel {id}` | 활성 실행을 취소합니다. 이유를 기록하려면 `--reason="..."`을 전달합니다 |
| `workflow:recover` | 시작, 대기, 타임아웃 또는 재시도 예정 시각이 최소 15분 지난 실행과 재개되었지만 계속 진행되지 않은 실행을 다시 큐에 넣습니다 |
| `workflow:prune` | 완료된 지 24시간이 넘은 실행을 해당 단계 및 재개 값과 함께 삭제합니다. `--hours=72`로 보존 기간을 조정할 수 있습니다 |

<!-- Pass `--json` to `workflow:list` or `workflow:show {id}` for single-line JSON output suitable for scripts and dashboards. -->
스크립트와 대시보드에 적합한 한 줄 JSON 출력을 얻으려면 `workflow:list` 또는 `workflow:show {id}`에 `--json`을 전달하세요.

<!-- When invoked without IDs, `workflow:cancel` targets unfinished runs matching `--status`, `--name`, and `--attribute`, capped at `--limit` which defaults to 50. It prompts for confirmation unless you pass `--force`: -->
ID 없이 호출한 `workflow:cancel`은 `--status`, `--name`, `--attribute`와 일치하는 미완료 실행을 대상으로 합니다. 처리 수는 `--limit`으로 제한되며 기본값은 50입니다. `--force`를 전달하지 않으면 확인을 요청합니다.

```shell
laravel workflow:cancel --attribute tenant=acme --reason="the tenant closed their account"
```

<!-- Because wake-ups are scheduled as delayed queue jobs, a worker crash between persisting a run and enqueueing its wake-up, or a cleared queue, can leave a run stranded. [Schedule](scheduling.md) `workflow:recover` and `workflow:prune` in `src/console/mod.rs` to recover stranded runs and keep your workflow tables clean: -->
실행 깨우기는 지연된 큐 잡으로 예약됩니다. 따라서 실행을 저장한 후 깨우기 잡을 큐에 넣기 전에 워커가 비정상 종료되거나 큐가 비워지면 실행이 진행되지 못할 수 있습니다. 멈춘 실행을 복구하고 워크플로 테이블을 정리하려면 `src/console/mod.rs`에서 `workflow:recover`와 `workflow:prune`을 [Schedule](scheduling.md)하세요.

```rust
use laravel::schedule::{self, Schedule};

#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    schedule.command("workflow:recover").every_five_minutes();
    schedule.command("workflow:prune").daily();
}
```

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- Laravel dispatches [events](events.md) from `laravel::workflow::events`: `RunCompleted` when a workflow finishes, `RunFailed` after a permanent failure and its `failed` hook, and `RunCancelled` with its `reason` when a run is cancelled. Failed runs are also reported to your error handler. Any [context values](context.md) captured when the run started (like the active tenant) are restored before your [listeners](events.md#defining-listeners) execute so log entries include them automatically: -->
Laravel은 `laravel::workflow::events`에서 [events](events.md)를 디스패치합니다. 워크플로가 완료되면 `RunCompleted`를, 영구적인 실패가 발생하고 해당 `failed` 훅이 실행된 후에는 `RunFailed`를, 실행이 취소되면 해당 `reason`와 함께 `RunCancelled`를 디스패치합니다. 실패한 실행은 오류 핸들러에도 보고됩니다. 실행이 시작될 때 캡처된 모든 [context values](context.md)(예: 활성 테넌트)는 [listeners](events.md#defining-listeners)가 실행되기 전에 복원되므로 로그 항목에 자동으로 포함됩니다:

```rust
use laravel::event::{Event, listener};
use laravel::workflow::events::RunFailed;

#[listener]
pub async fn log_failed_workflow(event: Event<RunFailed>) {
    tracing::error!(run = %event.run_id, error = %event.error, "A workflow run failed");
}
```

<!-- Each time a run advances, Laravel creates a [tracing](tracing.md) span named after the workflow (`workflow users.onboard`). Each step attempt creates a child span (`step charge card`), recording the run ID, step name, and attempt number. Both spans are marked failed on error, and starting or resuming a run continues the caller's trace so the triggering HTTP request and the workflow's execution appear in the same trace. -->
실행이 진행될 때마다 Laravel은 워크플로의 이름을 딴 [tracing](tracing.md) 스팬(`workflow users.onboard`)을 생성합니다. 각 단계 시도는 하위 스팬(`step charge card`)을 생성하며, 실행 ID, 단계 이름, 시도 횟수를 기록합니다. 오류가 발생하면 두 스팬 모두 실패로 표시되며, 실행을 시작하거나 재개하면 호출자의 트레이스가 이어지므로 실행을 유발한 HTTP 요청과 워크플로 실행이 동일한 트레이스에 나타납니다.

<a name="writing-a-store"></a>
<!-- ## Writing a store -->
## Writing a store

<!-- To persist workflow runs in another backend, such as DynamoDB, implement `laravel::workflow::store::Store`. Laravel handles replay orchestration, step retries, serialization, and job dispatching, so a custom store only handles persistence and atomic coordination. Four operations must be atomic: claiming a run lease with a fresh `Lease` token, assigning token ownership to a single active run, numbering values appended to a token owner's queue, and matching a wait against a pending resume. Each write during an advance (`record`, `wait`, `stop_waiting`, `set_attributes`, `renew`, and `release`) receives that `Lease` and must reject the write without mutating state if the lease is no longer active. When no active run owns a token, `resume` must discard the value rather than storing it: -->
DynamoDB와 같은 다른 백엔드에 워크플로 실행을 저장하려면 `laravel::workflow::store::Store`를 구현하세요. Laravel이 재현 조정, 단계 재시도, 직렬화, 잡 디스패치를 처리하므로 커스텀 저장소는 영속화와 원자적인 조정만 담당합니다. 새 `Lease` 토큰으로 실행 리스를 확보하는 작업, 단일 활성 실행에 토큰 소유권을 할당하는 작업, 토큰 소유자의 큐에 추가한 값에 번호를 매기는 작업, 대기를 보류 중인 재개 요청과 매칭하는 작업은 모두 원자적이어야 합니다. 한 번의 진행 중 각 쓰기 작업(`record`, `wait`, `stop_waiting`, `set_attributes`, `renew`, `release`)은 해당 `Lease`를 받습니다. 리스가 더 이상 활성 상태가 아니라면 상태를 변경하지 않고 쓰기를 거부해야 합니다. 토큰을 소유한 활성 실행이 없으면 `resume`은 값을 저장하지 않고 폐기해야 합니다.

```rust
use std::collections::BTreeMap;
use std::time::Duration;

use laravel::time::Timestamp;
use laravel::workflow::RunId;
use laravel::workflow::store::{
    Claim, Created, Delivery, Entry, Filter, Lease, NewRun, Outcome, RunRecord, Store, Waited,
};

#[derive(Debug)]
pub struct DynamoSettings {
    pub table: String,
}

pub struct DynamoStore {
    table: String,
    // DynamoDB client...
}

impl DynamoStore {
    pub async fn connect(table: &str) -> laravel::Result<Self> {
        Ok(Self { table: table.to_owned() })
    }
}

impl Store for DynamoStore {
    async fn create(&self, run: NewRun) -> laravel::Result<Created> {
        // Save the run and claim `run.tokens` unless unique or token conflicts...
        Ok(Created::Saved)
    }

    async fn claim(&self, id: RunId, lease: Duration) -> laravel::Result<Claim> {
        // Acquire the lease with a fresh `Lease` token and return the run...
        Ok(Claim::Ended)
    }

    async fn record(
        &self,
        id: RunId,
        lease: &Lease,
        entry: Entry,
    ) -> laravel::Result<bool> {
        // Upsert the step, sleep, or wait entry while `lease` is active...
        Ok(true)
    }

    async fn wait(
        &self,
        id: RunId,
        lease: &Lease,
        token: &str,
        number: u32,
    ) -> laravel::Result<Waited> {
        // Claim `token`, register the wait, or return a value while `lease` is active...
        Ok(Waited::Waiting)
    }

    async fn stop_waiting(
        &self,
        id: RunId,
        lease: &Lease,
        token: &str,
    ) -> laravel::Result<bool> {
        // Clear the run's wait on `token` after a timeout while `lease` is active...
        Ok(true)
    }

    async fn resume(&self, token: &str, value: String) -> laravel::Result<Delivery> {
        // Append `value` to the token owner's queue, or discard if unowned...
        Ok(Delivery::NotFound)
    }

    async fn waiting(&self, token: &str) -> laravel::Result<Option<RunId>> {
        // Return the ID of the run currently waiting on `token`...
        Ok(None)
    }

    async fn set_attributes(
        &self,
        id: RunId,
        lease: &Lease,
        attributes: BTreeMap<String, String>,
    ) -> laravel::Result<bool> {
        // Replace the run's stored attributes while `lease` is active...
        Ok(true)
    }

    async fn renew(
        &self,
        id: RunId,
        lease: &Lease,
        duration: Duration,
    ) -> laravel::Result<bool> {
        // Extend the run's lease while `lease` is active...
        Ok(true)
    }

    async fn release(
        &self,
        id: RunId,
        lease: &Lease,
        outcome: Outcome,
        now: Timestamp,
    ) -> laravel::Result<bool> {
        // Apply `outcome`, clear the lease, and free tokens while `lease` is active...
        Ok(true)
    }

    async fn find(&self, id: RunId) -> laravel::Result<Option<RunRecord>> {
        // Load a run record by ID...
        Ok(None)
    }

    async fn entries(&self, id: RunId) -> laravel::Result<Vec<Entry>> {
        // Load all recorded entries for the run in order...
        Ok(Vec::new())
    }

    async fn list(&self, filter: Filter) -> laravel::Result<Vec<RunRecord>> {
        // Query runs matching `filter`, newest first...
        Ok(Vec::new())
    }

    async fn cancel(
        &self,
        id: RunId,
        reason: Option<String>,
        now: Timestamp,
    ) -> laravel::Result<bool> {
        // Cancel the run via `RunRecord::cancel` and release its keys...
        Ok(false)
    }

    async fn retry(&self, id: RunId, now: Timestamp) -> laravel::Result<bool> {
        // Reset a failed run to pending at `now` and clear failed entries...
        Ok(false)
    }

    async fn overdue(&self, now: Timestamp) -> laravel::Result<Vec<RunRecord>> {
        // Return runs with an expired `wake_at`, lease, or ready wait...
        Ok(Vec::new())
    }

    async fn prune(&self, before: Timestamp) -> laravel::Result<u64> {
        // Delete runs finished before `before` with their entries and values...
        Ok(0)
    }
}
```

<!-- Register the store driver by name in `src/app.rs` or a package service provider: -->
`src/app.rs` 또는 패키지 서비스 프로바이더에서 저장소 드라이버를 이름으로 등록하세요.

```rust
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;

impl ServiceProvider for DynamoWorkflowServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.workflow().extend("dynamodb", async |_app, definition| {
            let settings = definition.settings::<DynamoSettings>()?;

            DynamoStore::connect(&settings.table).await
        });
    }
}
```

<!-- Then configure a store using that driver and select it with `WORKFLOW_STORE=dynamodb`: -->
그런 다음 해당 드라이버를 사용하는 저장소를 설정하고 `WORKFLOW_STORE=dynamodb`로 선택하세요.

```rust
// src/config/workflow.rs
use laravel::config::workflow::{StoreConfig, Workflow};
use laravel::config::{self, Env};

#[config::section]
fn workflow(env: &Env) -> Workflow {
    let mut workflow = Workflow::from_env(env);

    workflow.add_store(
        "dynamodb",
        StoreConfig::custom("dynamodb").settings(DynamoSettings { table: "workflows".into() }),
    );

    workflow
}
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In tests, Laravel uses the `memory` workflow store and the `sync` queue connection by default, so workflow tests require neither database tables nor a running worker. -->
테스트에서는 Laravel이 기본적으로 `memory` 워크플로 저장소와 `sync` 큐 연결을 사용합니다. 따라서 워크플로 테스트에는 데이터베이스 테이블이나 실행 중인 워커가 필요하지 않습니다.

<a name="faking-starts"></a>
<!-- ### Faking starts -->
### Faking starts

<!-- When testing a route handler that only needs to verify a workflow was started, call `workflow::fake()` to record starts without saving or executing them: -->
워크플로가 시작되었는지만 확인하면 되는 라우트 핸들러를 테스트할 때는 `workflow::fake()`를 호출하세요. 시작 요청을 저장하거나 실행하지 않고 기록할 수 있습니다.

```rust
use laravel::testing::prelude::*;
use laravel::workflow;

#[laravel::test]
async fn registering_starts_onboarding(app: Application) {
    let workflows = workflow::fake();

    app.post("/register")
        .json(json!({ "email": "taylor@laravel.com" }))
        .await
        .assert_redirect();

    workflows.assert_started::<OnboardUser>();
    workflows.assert_started_where::<OnboardUser>(|run| run.user_id == 1);
}
```

<!-- The fake also provides `assert_started_times::<T>(count)` and `assert_nothing_started()`, remaining active until its handle is dropped. -->
페이크는 `assert_started_times::<T>(count)`와 `assert_nothing_started()`도 제공하며, 핸들이 드롭될 때까지 활성 상태를 유지합니다.

<a name="running-a-workflow-in-a-test"></a>
<!-- ### Running a workflow in a test -->
### Running a workflow in a test

<!-- `app.workflow(..)` starts a run and advances it until it completes or suspends. You can then move the clock with `app.travel` and call `run.advance()` to simulate a worker waking the run: -->
`app.workflow(..)`는 실행을 시작하고 완료되거나 일시 중단될 때까지 진행합니다. 그다음 `app.travel`로 시간을 이동하고 `run.advance()`를 호출하여 워커가 실행을 깨우는 상황을 시뮬레이션할 수 있습니다.

```rust
use laravel::mail;
use laravel::testing::prelude::*;

#[laravel::test]
async fn onboarding_sends_tips_when_user_has_no_projects(
    app: Application,
) -> laravel::Result<()> {
    let mail = mail::fake();
    let user = User::factory().create().await?;

    let run = app.workflow(OnboardUser { user_id: user.id }).await;

    mail.assert_sent::<Welcome>();
    run.assert_sleeping();

    app.travel(3.days());
    run.advance().await;

    mail.assert_sent::<GettingStartedTips>();
    run.assert_completed();

    Ok(())
}
```

<!-- Additional assertions on the returned run include `assert_completed`, `assert_completed_with`, `assert_failed`, `assert_failed_with(message)`, `assert_retrying(name)`, `assert_step_ran(name)`, `assert_step_not_ran(name)`, and `assert_step_tries(name, count)`. -->
반환된 실행에는 `assert_completed`, `assert_completed_with`, `assert_failed`, `assert_failed_with(message)`, `assert_retrying(name)`, `assert_step_ran(name)`, `assert_step_not_ran(name)`, `assert_step_tries(name, count)` 어설션도 사용할 수 있습니다.

<!-- Because steps are named, you can stub a step's output directly in a test without faking the underlying service: -->
단계에는 이름이 있으므로 기반 서비스를 페이크로 대체하지 않고도 테스트에서 단계의 출력을 직접 스텁으로 지정할 수 있습니다.

```rust
let run = app
    .workflow(Checkout { order_id: 1 })
    .with_step("charge card", Receipt { id: "re_1".into() })
    .await;
```

<!-- Stubbed steps record as completed with zero attempts, so `run.assert_step_tries("charge card", 0)` verifies the stub was used. -->
스텁으로 대체한 단계는 시도 횟수 0인 완료 상태로 기록됩니다. 따라서 `run.assert_step_tries("charge card", 0)`으로 스텁이 사용되었는지 확인할 수 있습니다.

<a name="testing-waits-and-resumes"></a>
<!-- ### Testing waits and resumes -->
### Testing waits and resumes

<!-- When a workflow pauses at `run.wait_for` or `run.inbox_for`, assert the wait token with `run.assert_waiting_for(token)`, then call `run.resume(token, value)` to deliver a payload and advance the run immediately. Both methods accept either a plain string or a [typed `Token<T>`](#typed-tokens): -->
워크플로가 `run.wait_for` 또는 `run.inbox_for`에서 일시 중지되면 `run.assert_waiting_for(token)`으로 대기 토큰을 검증하세요. 그런 다음 `run.resume(token, value)`를 호출하여 페이로드를 전달하고 즉시 실행을 진행하세요. 두 메서드는 일반 문자열 또는 [typed `Token<T>`](#typed-tokens)을 받습니다.

```rust
use laravel::testing::prelude::*;

use crate::workflows::approve_expense::{ApproveExpense, Decision, decision};

#[laravel::test]
async fn approved_expenses_are_paid_out(app: Application) -> laravel::Result<()> {
    let token = decision(42);

    let run = app.workflow(ApproveExpense { expense_id: 42 }).await;

    run.assert_waiting_for(&token);

    run.resume(token, Decision::Approved)
        .await
        .assert_step_ran("pay out")
        .assert_completed();

    Ok(())
}
```

<!-- For [inboxes](#inboxes), call `run.resume` once for each incoming message in order: -->
[inboxes](#inboxes)에서는 수신 메시지마다 순서대로 `run.resume`을 한 번씩 호출하세요.

```rust
use crate::workflows::approve_large_expense::{ApproveLargeExpense, Outcome, Vote};

let token = "expenses.42.votes";
let run = app.workflow(ApproveLargeExpense { expense_id: 42 }).await;

run.assert_waiting_for(token);

run.resume(token, Vote { approver_id: 1, approve: true })
    .await
    .assert_waiting_for(token);

run.resume(token, Vote { approver_id: 2, approve: true })
    .await
    .assert_completed_with(Outcome::Approved);
```

<!-- To test an [early resume](#early-resumes) arriving before the run reaches `wait_for`, claim the token when starting the test run: -->
실행이 `wait_for`에 도달하기 전에 도착하는 [early resume](#early-resumes)을 테스트하려면 테스트 실행을 시작할 때 토큰을 확보하세요.

```rust
let run = app
    .workflow(ChargeOrder { order_id: 42 })
    .claim("orders.42.charged")
    .await;
```

<!-- To test a wait's `.timeout(..)` branch, travel past the timeout and call `run.advance()` without resuming: -->
대기의 `.timeout(..)` 분기를 테스트하려면 타임아웃을 넘어서 시간을 이동한 뒤, 재개하지 않은 상태에서 `run.advance()`를 호출하세요.

```rust
let run = app.workflow(ApproveExpense { expense_id: 42 }).await;

app.travel(4.days());
run.advance().await.assert_completed();
```
