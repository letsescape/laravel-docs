<!-- # Upgrade guide -->
# Upgrade guide

<!-- This guide records breaking API changes, default behavior changes, and notable migrations between releases of Laravel for Go (`go.laravel.com`). -->
이 가이드는 Laravel for Go(`go.laravel.com`) 릴리스 간의 호환성을 깨뜨리는 API 변경 사항, 기본 동작 변경 사항, 주요 마이그레이션을 기록합니다.

<!-- When upgrading across multiple versions, apply each version section between your previous version and your target version in order from oldest to newest. -->
여러 버전에 걸쳐 업그레이드할 때는 이전 버전과 대상 버전 사이의 각 버전 섹션을 오래된 버전부터 최신 버전 순서로 적용하세요.

---

<a name="v0-7-0"></a>
<!-- ## v0.7.0 -->
## v0.7.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### Decimals can't be compared with `==` -->
#### Decimals can't be compared with `==`

<!-- `numeric.Decimal` no longer supports `==`, because it could report two equal amounts as different. Code that compares two decimals this way, or uses one as a map key, no longer compiles. The same goes for any struct that has a `Decimal` field. Compare decimals with `Equal` or `Cmp` instead: -->
`numeric.Decimal`은 더 이상 `==`를 지원하지 않습니다. 두 금액이 같은데도 다르다고 판단할 수 있기 때문입니다. 이 방식으로 소수 두 개를 비교하거나 소수를 맵 키로 사용하는 코드는 더 이상 컴파일되지 않습니다. `Decimal` 필드가 있는 모든 구조체도 마찬가지입니다. 대신 `Equal` 또는 `Cmp`로 소수를 비교합니다:

<!--
| Before | After |
| --- | --- |
| `order.Total == refund.Total` | `order.Total.Equal(refund.Total)` |
| `order.Total != refund.Total` | `!order.Total.Equal(refund.Total)` |
-->
| 이전 | 이후 |
| --- | --- |
| `order.Total == refund.Total` | `order.Total.Equal(refund.Total)` |
| `order.Total != refund.Total` | `!order.Total.Equal(refund.Total)` |

<!-- To use an amount as a map key, use its text, as in `totals[order.Total.String()]`. Amounts with different scales, such as `1.5` and `1.50`, have different text, so call `Round` first if you need them to match. -->
금액을 맵 키로 사용하려면 `totals[order.Total.String()]`에서처럼 금액의 텍스트를 사용합니다. `1.5`와 `1.50`처럼 소수 자릿수가 다른 금액은 텍스트도 다르므로, 두 값을 일치시켜야 한다면 먼저 `Round`를 호출합니다.

<!-- The compiler can't find a comparison between two `any` values that hold decimals. That comparison now panics, so check any code that compares values of type `any`. -->
컴파일러는 소수 값을 담은 두 `any` 값 사이의 비교를 찾아낼 수 없습니다. 이제 이러한 비교는 패닉을 일으키므로 `any` 타입의 값을 비교하는 코드를 모두 확인합니다.

<!-- **What to search for:** `numeric.Decimal` in structs that you compare or use as map keys, and `map[numeric.Decimal]`. -->
**검색할 항목:** 비교하거나 맵 키로 사용하는 구조체의 `numeric.Decimal`과 `map[numeric.Decimal]`.

<!-- #### Chain callbacks need a `Catch` method -->
#### Chain callbacks need a `Catch` method

<!-- If you pass a job without a `Catch` method to a chain's [`Catch`](queues.md#chain-failures), `Dispatch` now returns an error and queues nothing. Earlier versions dispatched the chain, but couldn't run the callback when a job failed. Add the method to the job: -->
`Catch` 메서드가 없는 잡을 체인의 [`Catch`](queues.md#chain-failures)에 전달하면 이제 `Dispatch`가 오류를 반환하고 아무것도 큐에 넣지 않습니다. 이전 버전에서는 체인을 디스패치했지만, 잡이 실패했을 때 콜백을 실행할 수 없었습니다. 잡에 메서드를 추가합니다:

```go
func (j NotifyImportFailed) Catch(ctx context.Context, err error) error {
	// Notify the import's owner...
	return nil
}
```

<!-- **What to search for:** `queue.NewChain(` followed by `.Catch(`. -->
**검색할 항목:** `queue.NewChain(` 뒤에 이어지는 `.Catch(`.

<a name="v0-7-0-behavioral-changes"></a>
<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **Asset URLs.** If your environment sets `ASSET_URL`, your pages now load their built Vite assets from that URL. Earlier versions ignored the variable at runtime. Before you deploy, upload `public/build` to [your CDN](vite.md#serving-assets-from-a-cdn), or remove `ASSET_URL`.
- **Boolean select menus.** When the current value passed to `selected` is a `bool`, only the option with the same boolean value is selected. Earlier versions selected every option when the value was `true`, and none when it was `false`. An option such as `"pro"` isn't a boolean, so `selected "plan" "pro" .IsPro` now always returns `false` for the current value. Pass the plan's name as the current value instead. A single checkbox with `checked` works as before.
- **Prompt defaults.** A [prompt](console.md#running-unattended) now checks its default against `console.Required` and `console.Validate`. If a scheduled or deployed command runs unattended with a default that doesn't pass, it now fails. Run those commands once with `--no-interaction` before you deploy.
- **Missing users.** Your own `Users` provider and request guards may now return a query's error as it is, and Laravel treats a missing row as [no user](authentication.md#stateless-authentication). You may remove calls to `auth.Found` from them. To turn away a user that does exist, return `auth.ErrUserNotFound`. If your own code calls the provider directly, keep `auth.Found` around that call.
- **Deadlocks on MySQL and MariaDB.** A [deadlock](database.md#handling-deadlocks) rolls back the whole transaction. If your code ignores that error and continues, later queries and `db.Transaction` now return the deadlock instead of saving only the writes that came after it. To retry the transaction, use `db.TransactionWithAttempts`.
- **Files in AI conversations.** A stored conversation now keeps a reference to each file you attach from a storage disk or a local path, and reads the file again on later turns. If your application deletes those files after the first reply, keep them for as long as the [conversation](ai.md#attachments-in-stored-conversations) may continue. Uploads are still saved with the message.
- **Files sent to OpenAI-compatible providers.** Laravel now sends PDFs, audio, and other files to these providers. Earlier versions left out everything except images without telling you. A file that isn't an image can't be attached by URL, so `ai.FromURL` now returns an error for one. Attach the file's contents instead.
- **AI provider options.** Gemini and OpenAI-compatible providers now receive the options you set with `Option`, as OpenAI and Anthropic already did. Earlier versions left them out. If an agent may use several providers, put an option that only one of them accepts under that provider's name, as in `Option("openai", map[string]any{"store": true})`.
- **Web search domains.** OpenAI and xAI now follow `ai.AllowedDomains` and `ai.BlockedDomains`. Gemini can't filter by domain, so a request that includes a domain filter now fails instead of searching every site. Remove the filter from agents that use Gemini.
- **Interrupted tool approvals.** Laravel now runs an approved tool call only once, even if two requests approve it. If your server stops while the tool is running, or your database can't save the tool's result, Laravel can't tell whether the tool finished, so the conversation returns a `409` for every new message. To reopen it, check whether the tool did its work. Then replace the conversation's `pending_state` in `agent_conversations` with the JSON under its `running` key, and deny the call if the tool already ran.
- **Null search filters.** Typesense can't filter by `nil`, so those searches now return an error. Index a boolean field, such as `has_author`, and filter by it instead. On Meilisearch, `WhereEq` and `WhereNe` now find documents with and without a value when you pass `nil`, and a range or a list that contains `nil` returns an error.
- **Workflow recovery.** `workflow:recover` now waits until a run is 15 minutes overdue before it queues the run again, so it doesn't repeat jobs that are still in a busy queue. If you run the command by hand after you clear a queue, run it again after 15 minutes.
- **SQS region.** If your environment already sets `SQS_REGION`, the `sqs` connection now uses it instead of `AWS_DEFAULT_REGION`.
- **Agent skills.** New applications now come with updated agent skills. The authentication skill covers two-factor authentication, personal access tokens, and password confirmation. Upgrading the framework doesn't change the skills in your repository, so ask your coding agent to update them:

    ```text
    Update the skills in .agents/skills to match https://github.com/laravel/go/tree/v0.7.0/.agents/skills. Keep any changes and skills we added ourselves, and add any new skills to the Skills section of AGENTS.md.
    ```
-->
- **에셋 URL.** 환경에 `ASSET_URL`가 설정되어 있으면 이제 페이지가 빌드된 Vite 에셋을 해당 URL에서 불러옵니다. 이전 버전에서는 런타임에 이 변수를 무시했습니다. 배포하기 전에 `public/build`을 [your CDN](vite.md#serving-assets-from-a-cdn)에 업로드하거나 `ASSET_URL`를 제거합니다.
- **불리언 선택 메뉴.** `selected`에 전달된 현재 값이 `bool`이면 불리언 값이 같은 옵션만 선택됩니다. 이전 버전에서는 값이 `true`이면 모든 옵션을 선택하고 `false`이면 아무것도 선택하지 않았습니다. `"pro"`과 같은 옵션은 불리언이 아니므로 이제 `selected "plan" "pro" .IsPro`는 이 현재 값에 대해 항상 `false`를 반환합니다. 대신 플랜 이름을 현재 값으로 전달합니다. `checked`를 사용하는 단일 체크박스는 이전과 같이 동작합니다.
- **프롬프트 기본값.** 이제 [prompt](console.md#running-unattended)는 기본값을 `console.Required` 및 `console.Validate`로 검사합니다. 예약되었거나 배포된 명령어가 검사를 통과하지 못하는 기본값으로 사용자 개입 없이 실행되면 이제 실패합니다. 배포하기 전에 해당 명령어를 `--no-interaction`와 함께 한 번 실행합니다.
- **사용자가 없는 경우.** 직접 만든 `Users` 프로바이더와 요청 가드는 이제 쿼리 오류를 그대로 반환할 수 있으며, Laravel은 행이 없는 경우를 [no user](authentication.md#stateless-authentication)로 처리합니다. 이들에서 `auth.Found` 호출을 제거해도 됩니다. 존재하는 사용자를 거부하려면 `auth.ErrUserNotFound`를 반환합니다. 직접 작성한 코드에서 프로바이더를 직접 호출한다면 해당 호출을 감싸는 `auth.Found`는 유지합니다.
- **MySQL 및 MariaDB의 데드록.** [deadlock](database.md#handling-deadlocks)은 전체 트랜잭션을 롤백합니다. 코드가 이 오류를 무시하고 계속 실행되면, 이제 이후 쿼리와 `db.Transaction`는 데드록 이후의 쓰기 작업만 저장하는 대신 데드록 오류를 반환합니다. 트랜잭션을 재시도하려면 `db.TransactionWithAttempts`을 사용합니다.
- **AI 대화의 파일.** 이제 저장된 대화는 스토리지 디스크나 로컬 경로에서 첨부한 각 파일에 대한 참조를 유지하고 이후 대화 차례에서 파일을 다시 읽습니다. 애플리케이션이 첫 번째 응답 후 해당 파일을 삭제한다면 [conversation](ai.md#attachments-in-stored-conversations)이 계속될 수 있는 동안 파일을 유지합니다. 업로드된 파일은 여전히 메시지와 함께 저장됩니다.
- **OpenAI 호환 프로바이더로 전송되는 파일.** 이제 Laravel은 PDF, 오디오 및 기타 파일을 이러한 프로바이더로 전송합니다. 이전 버전에서는 알림 없이 이미지를 제외한 모든 파일을 누락했습니다. 이미지가 아닌 파일은 URL로 첨부할 수 없으므로 이제 그런 파일에 대해 `ai.FromURL`는 오류를 반환합니다. 대신 파일 내용을 첨부합니다.
- **AI 프로바이더 옵션.** 이제 Gemini와 OpenAI 호환 프로바이더도 OpenAI 및 Anthropic과 마찬가지로 `Option`으로 설정한 옵션을 받습니다. 이전 버전에서는 이 옵션을 누락했습니다. 에이전트가 여러 프로바이더를 사용할 수 있다면, 그중 하나만 허용하는 옵션은 `Option("openai", map[string]any{"store": true})`처럼 해당 프로바이더의 이름 아래에 넣습니다.
- **웹 검색 도메인.** 이제 OpenAI와 xAI는 `ai.AllowedDomains` 및 `ai.BlockedDomains`를 따릅니다. Gemini는 도메인별로 필터링할 수 없으므로 도메인 필터가 포함된 요청은 이제 모든 사이트를 검색하는 대신 실패합니다. Gemini를 사용하는 에이전트에서 필터를 제거합니다.
- **중단된 툴 승인.** 이제 두 요청이 동일한 툴 호출을 승인하더라도 Laravel은 승인된 호출을 한 번만 실행합니다. 툴이 실행되는 동안 서버가 중지되거나 데이터베이스가 툴의 결과를 저장할 수 없으면 Laravel은 툴이 완료되었는지 알 수 없으므로, 대화는 새 메시지마다 `409`을 반환합니다. 대화를 다시 열려면 툴이 작업을 수행했는지 확인합니다. 그런 다음 `agent_conversations`에 있는 대화의 `pending_state`를 그 안의 `running` 키 아래에 있는 JSON으로 교체하고, 툴이 이미 실행되었다면 호출을 거부합니다.
- **Null 검색 필터.** Typesense는 `nil`로 필터링할 수 없으므로 이제 해당 검색은 오류를 반환합니다. 대신 `has_author`와 같은 불리언 필드를 인덱싱하고 이 필드로 필터링합니다. Meilisearch에서는 이제 `WhereEq`와 `WhereNe`에 `nil`을 전달하면 각각 값이 있는 문서와 없는 문서를 찾으며, `nil`을 포함하는 범위나 목록은 오류를 반환합니다.
- **워크플로 복구.** 이제 `workflow:recover`는 실행이 예정 시각보다 15분 지연될 때까지 기다린 후 다시 큐에 넣으므로, 처리량이 많은 큐에서 아직 대기 중인 잡을 반복하지 않습니다. 큐를 비운 후 명령어를 수동으로 실행한다면 15분 후에 다시 실행합니다.
- **SQS 리전.** 환경에 이미 `SQS_REGION`이 설정되어 있으면 이제 `sqs` 연결은 `AWS_DEFAULT_REGION` 대신 이 값을 사용합니다.
- **에이전트 스킬.** 이제 새 애플리케이션에는 업데이트된 에이전트 스킬이 포함됩니다. 인증 스킬은 이중 인증, 개인 액세스 토큰, 비밀번호 확인을 다룹니다. 프레임워크를 업그레이드해도 저장소의 스킬은 변경되지 않으므로 코딩 에이전트에 업데이트를 요청합니다:

    ```text
    Update the skills in .agents/skills to match https://github.com/laravel/go/tree/v0.7.0/.agents/skills. Keep any changes and skills we added ourselves, and add any new skills to the Skills section of AGENTS.md.
    ```

---

<a name="v0-6-0"></a>
<!-- ## v0.6.0 -->
## v0.6.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### Some table names and route parameters have changed -->
#### Some table names and route parameters have changed

<!-- Laravel has new rules for forming English plurals and singulars. Most names stay the same, but a few models now read from a different table by default, and a few [resource routes](routing.md#resource-routes) have a different parameter name. Your code still compiles, so check these names before you deploy: -->
Laravel에는 영어 단어의 복수형과 단수형을 만드는 새로운 규칙이 적용됩니다. 대부분의 이름은 그대로 유지되지만, 이제 일부 모델은 기본적으로 다른 테이블에서 데이터를 읽고 일부 [resource routes](routing.md#resource-routes)는 파라미터 이름이 달라집니다. 코드는 여전히 컴파일되므로 배포하기 전에 다음 이름을 확인하세요:

<!--
| Model | Table before | Table after |
| --- | --- | --- |
| `Feedback` | `feedbacks` | `feedback` |
| `Medium` | `mediums` | `media` |
| `Schema` | `schemata` | `schemas` |
| `CameraLens` | `camera_lens` | `camera_lenses` |
| `Travel` | `travels` | `travel` |
| `Energy` | `energy` | `energies` |
-->
| 모델 | 변경 전 테이블 | 변경 후 테이블 |
| --- | --- | --- |
| `Feedback` | `feedbacks` | `feedback` |
| `Medium` | `mediums` | `media` |
| `Schema` | `schemata` | `schemas` |
| `CameraLens` | `camera_lens` | `camera_lenses` |
| `Travel` | `travels` | `travel` |
| `Energy` | `energy` | `energies` |

<!--
| Resource | Parameter before | Parameter after |
| --- | --- | --- |
| `caches` | `{cach}` | `{cache}` |
| `media` | `{media}` | `{medium}` |
| `data` | `{datum}` | `{data}` |
| `lenses` | `{lense}` | `{lens}` |
-->
| 리소스 | 변경 전 파라미터 | 변경 후 파라미터 |
| --- | --- | --- |
| `caches` | `{cach}` | `{cache}` |
| `media` | `{media}` | `{medium}` |
| `data` | `{datum}` | `{data}` |
| `lenses` | `{lense}` | `{lens}` |

<!-- These are examples, so also check your other models whose names are uncountable or irregular. If a table name changed, keep the existing table by naming it on the model: -->
이는 예시이므로 이름이 불가산 명사이거나 불규칙한 다른 모델도 확인하세요. 테이블 이름이 변경된 경우 모델에서 이름을 지정하여 기존 테이블을 유지합니다:

```go
func (Feedback) TableName() string {
	return "feedbacks"
}
```

<!-- The `Constrained` method in migrations follows the same rules. If a migration calls `table.ForeignID("feedback_id").Constrained()`, name the table with `table.ForeignID("feedback_id").References("feedbacks")` instead. To keep a route parameter's name, set the resource's `Parameter` field. The `str.Plural` and `str.Singular` helpers also return the new spellings. -->
마이그레이션의 `Constrained` 메서드도 동일한 규칙을 따릅니다. 마이그레이션에서 `table.ForeignID("feedback_id").Constrained()`을 호출한다면 대신 `table.ForeignID("feedback_id").References("feedbacks")`로 테이블 이름을 지정합니다. 라우트 파라미터의 이름을 유지하려면 리소스의 `Parameter` 필드를 설정합니다. `str.Plural` 및 `str.Singular` 헬퍼도 변경된 철자를 반환합니다.

<!-- **What to search for:** models without a `TableName` method, `.Constrained()`, `route.Resource(`, `str.Plural(`, and `str.Singular(`. -->
**검색할 항목:** `TableName` 메서드가 없는 모델, `.Constrained()`, `route.Resource(`, `str.Plural(`, `str.Singular(`.

<!-- #### `Middleware.Proxies` is now `TrustedProxies` -->
#### `Middleware.Proxies` is now `TrustedProxies`

<!-- If you list your load balancer's addresses in `bootstrap/app.go`, rename the field. Its value doesn't change: -->
`bootstrap/app.go`에 로드 밸런서의 주소를 나열한 경우 필드 이름을 변경합니다. 값은 변경되지 않습니다:

<!--
| Before | After |
| --- | --- |
| `m.Proxies = []string{"10.0.0.0/8"}` | `m.TrustedProxies = []string{"10.0.0.0/8"}` |
-->
| 변경 전 | 변경 후 |
| --- | --- |
| `m.Proxies = []string{"10.0.0.0/8"}` | `m.TrustedProxies = []string{"10.0.0.0/8"}` |

<!-- You may also set the new `m.TrustedHeaders` field to choose [which forwarded headers](middleware.md#trusting-proxies) Laravel accepts from those proxies. -->
새 `m.TrustedHeaders` 필드를 설정하여 Laravel이 해당 프록시에서 전달된 헤더 중 어떤 헤더를 허용할지([which forwarded headers](middleware.md#trusting-proxies)) 선택할 수도 있습니다.

<!-- **What to search for:** `m.Proxies` in `bootstrap/`. -->
**검색할 항목:** `bootstrap/`의 `m.Proxies`.

<!-- #### Laravel rejects optional methods it can't call -->
#### Laravel rejects optional methods it can't call

<!-- Commands, jobs, workflows, and broadcast events may define optional methods, such as `Aliases`, `JobOptions`, or `BroadcastAs`. Earlier versions ignored some of these methods when they had the wrong signature, or when they had a pointer receiver but you registered the type by value. Laravel now returns an error that names the method and tells you how to fix it. A command, job, or workflow stops your application from starting, and a broadcast event fails when you dispatch it. -->
명령어, 잡, 워크플로, 브로드캐스트 이벤트에는 `Aliases`, `JobOptions`, `BroadcastAs`와 같은 선택적 메서드를 정의할 수 있습니다. 이전 버전에서는 이러한 메서드 중 일부의 시그니처가 잘못되었거나, 포인터 리시버를 사용하지만 타입을 값으로 등록한 경우 해당 메서드를 무시했습니다. 이제 Laravel은 메서드 이름과 수정 방법을 알려 주는 오류를 반환합니다. 명령어, 잡 또는 워크플로의 경우 애플리케이션이 시작되지 않으며, 브로드캐스트 이벤트의 경우 디스패치할 때 실패합니다.

<!-- A command that defines `WithTicks` must also define `LongRunning`. -->
`WithTicks`를 정의하는 명령어는 `LongRunning`도 정의해야 합니다.

<!-- To find these methods, run your application's tests and dispatch each broadcast event in a test. -->
이러한 메서드를 찾으려면 애플리케이션의 테스트를 실행하고 각 브로드캐스트 이벤트를 테스트에서 디스패치합니다.

<!-- #### `laravel.BuildServices` stores pointers as they are -->
#### `laravel.BuildServices` stores pointers as they are

<!-- New applications return a `Services` value from `services.New`, and nothing changes for them. If your constructor returns a pointer or an interface, Laravel now stores it as returned instead of a pointer to it. Read it with the type the constructor returns. For example, change `laravel.ServicesOf[**Services](ctx)` to `laravel.ServicesOf[*Services](ctx)`. -->
새 애플리케이션은 `services.New`에서 `Services` 값을 반환하므로 변경할 필요가 없습니다. 생성자가 포인터나 인터페이스를 반환하는 경우 Laravel은 이제 그 값을 가리키는 포인터 대신 반환된 값을 그대로 저장합니다. 생성자가 반환하는 타입으로 값을 읽으세요. 예를 들어 `laravel.ServicesOf[**Services](ctx)`를 `laravel.ServicesOf[*Services](ctx)`로 변경합니다.

<!-- **What to search for:** `laravel.BuildServices(` and `laravel.ServicesOf[`. -->
**검색할 항목:** `laravel.BuildServices(` 및 `laravel.ServicesOf[`.

<!-- #### Two structs can't be compared with `==` -->
#### Two structs can't be compared with `==`

<!-- `ai.StreamChunk` and `mail.QueuedEmail` now hold slices, so code that compares two of them with `==` or uses one as a map key no longer compiles. Compare the fields you need instead. -->
`ai.StreamChunk`와 `mail.QueuedEmail`은 이제 슬라이스를 포함하므로, 이들의 값 두 개를 `==`로 비교하거나 하나를 맵 키로 사용하는 코드는 더 이상 컴파일되지 않습니다. 대신 필요한 필드를 비교하세요.

<a name="v0-6-0-behavioral-changes"></a>
<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **Login throttling.** `auth.Attempt` and `auth.Validate` now allow [five attempts per minute](authentication.md#throttling-login-attempts) for each login and client network. If you count attempts yourself with `rate.Attempt`, remove that code. To allow a different number, call `auth.AttemptThrottled`. When a login is throttled, JSON clients now receive a `429` response instead of a `422`.
- **Skipped unique jobs.** Dispatching a [unique job](queues.md#unique-jobs) that is already waiting or running now returns an empty `queue.JobID`. If you store the ID, check for `""` first.
- **Upserts on MySQL and MariaDB.** If a row passed to [`Upsert`](queries.md#upserts) conflicts with an existing row on a unique index other than the columns you named, the upsert now fails with a unique violation. Earlier versions updated the other row.
- **Limits in relationship filters.** A `Limit` or `Offset` in the function you pass to `HasWhere`, `DoesntHaveWhere`, `HasCountWhere`, `WithRequiredWhere`, or `WithCountWhere` now applies to each parent's related rows. Earlier versions applied it once across every parent, so these queries may return different results.
- **Route constraints.** When a value doesn't fit a route's `Where` constraint, Laravel now tries your other routes, public files, and fallback before it responds with a `404`.
- **Encoded slashes.** `r.Is` now treats `%2F` as part of a path segment, as routing does. The paths you exclude from CSRF protection and the paths you allow for CORS follow the same rule.
- **Workflow URLs.** `workflow.Expires` with a zero or negative duration now creates a URL that has already expired. Earlier versions created a URL that never expired. To create a URL without an expiration date, leave the option out.
- **Multipart bodies.** `Limits.Uploads` now applies only when Laravel reads the request as a form. If a handler reads a multipart body itself, `Limits.Body` applies.
- **Large numbers.** Request fields of type `big.Int`, `big.Rat`, and `big.Float` accept up to 1,000 significant digits.
- **Traditional Chinese.** Visitors whose language is `zh_TW` or `zh_HK` no longer see translations from `lang/zh.json`, because `zh` is Simplified Chinese. To translate your application for them, add `lang/zh_Hant.json`.
-->
- **로그인 시도 제한.** `auth.Attempt`와 `auth.Validate`은 이제 각 로그인과 클라이언트 네트워크에 대해 [five attempts per minute](authentication.md#throttling-login-attempts)까지 허용합니다. `rate.Attempt`로 시도 횟수를 직접 세고 있다면 해당 코드를 제거합니다. 다른 횟수를 허용하려면 `auth.AttemptThrottled`를 호출합니다. 로그인이 제한되면 JSON 클라이언트는 이제 `422` 대신 `429` 응답을 받습니다.
- **건너뛴 고유 잡.** 이미 대기 중이거나 실행 중인 [unique job](queues.md#unique-jobs)을 디스패치하면 이제 빈 `queue.JobID`가 반환됩니다. ID를 저장하는 경우 먼저 `""`인지 확인합니다.
- **MySQL 및 MariaDB의 Upsert.** [`Upsert`](queries.md#upserts)에 전달한 행이 지정한 컬럼이 아닌 다른 고유 인덱스에서 기존 행과 충돌하면 이제 고유 제약 조건 위반으로 Upsert가 실패합니다. 이전 버전에서는 다른 행을 업데이트했습니다.
- **연관관계 필터의 제한.** `HasWhere`, `DoesntHaveWhere`, `HasCountWhere`, `WithRequiredWhere` 또는 `WithCountWhere`에 전달하는 함수의 `Limit` 또는 `Offset`이 이제 각 부모의 연관된 행에 적용됩니다. 이전 버전에서는 모든 부모에 걸쳐 한 번 적용했으므로 이러한 쿼리의 결과가 달라질 수 있습니다.
- **라우트 제약 조건.** 값이 라우트의 `Where` 제약 조건에 맞지 않으면 Laravel은 이제 다른 라우트, 공개 파일, 폴백을 시도한 후 `404`로 응답합니다.
- **인코딩된 슬래시.** `r.Is`는 이제 라우팅과 마찬가지로 `%2F`를 경로 세그먼트의 일부로 처리합니다. CSRF 보호에서 제외하는 경로와 CORS에 허용하는 경로에도 같은 규칙이 적용됩니다.
- **워크플로 URL.** 지속 시간이 0이거나 음수인 `workflow.Expires`는 이제 이미 만료된 URL을 생성합니다. 이전 버전에서는 만료되지 않는 URL을 생성했습니다. 만료일이 없는 URL을 생성하려면 옵션을 생략합니다.
- **멀티파트 본문.** `Limits.Uploads`는 이제 Laravel이 요청을 폼으로 읽을 때만 적용됩니다. 핸들러가 멀티파트 본문을 직접 읽으면 `Limits.Body`가 적용됩니다.
- **큰 숫자.** `big.Int`, `big.Rat` 및 `big.Float` 타입의 요청 필드는 유효 숫자를 최대 1,000자리까지 허용합니다.
- **중국어 번체.** `zh`는 중국어 간체이므로 언어가 `zh_TW` 또는 `zh_HK`인 방문자에게는 더 이상 `lang/zh.json`의 번역이 표시되지 않습니다. 이들을 위해 애플리케이션을 번역하려면 `lang/zh_Hant.json`을 추가합니다.

---

<a name="v0-5-0"></a>
<!-- ## v0.5.0 -->
## v0.5.0

<a name="mailables-and-notifications-receive-the-context"></a>
<!-- ### Mailables and notifications receive the context -->
### Mailables and notifications receive the context

<!-- A mailable's `Build` method and a notification's `Messages` method now take a `context.Context` first, so they can [translate their text](localization.md#queued-jobs-and-emails) and build URLs. Add the argument to each one: -->
이제 메일러블의 `Build` 메서드와 알림의 `Messages` 메서드는 텍스트를 번역하고([translate their text](localization.md#queued-jobs-and-emails)) URL을 생성할 수 있도록 `context.Context`를 첫 번째 인수로 받습니다. 각 메서드에 인수를 추가합니다:

<!--
| Before | After |
| --- | --- |
| `func (m OrderShipped) Build() mail.Message` | `func (m OrderShipped) Build(ctx context.Context) mail.Message` |
| `func (n InvoicePaid) Messages(user *models.User) (notification.Messages, error)` | `func (n InvoicePaid) Messages(ctx context.Context, user *models.User) (notification.Messages, error)` |
-->
| 이전 | 이후 |
| --- | --- |
| `func (m OrderShipped) Build() mail.Message` | `func (m OrderShipped) Build(ctx context.Context) mail.Message` |
| `func (n InvoicePaid) Messages(user *models.User) (notification.Messages, error)` | `func (n InvoicePaid) Messages(ctx context.Context, user *models.User) (notification.Messages, error)` |

<!-- If a test calls `Build` or `Messages` itself, pass `client.Context()`. -->
테스트에서 `Build` 또는 `Messages`를 직접 호출하는 경우 `client.Context()`를 전달합니다.

<!-- ### `Input.Mismatches` takes the context -->
### `Input.Mismatches` takes the context

<!-- If you call `Mismatches` on a `validation.Input` yourself, pass the context whose language the messages should use: `input.Mismatches(ctx)`. -->
`validation.Input`에서 `Mismatches`를 직접 호출하는 경우 메시지에 사용할 언어가 지정된 컨텍스트를 전달합니다: `input.Mismatches(ctx)`.

<a name="v0-5-0-behavioral-changes"></a>
<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **Lost database connections.** If the connection drops while a query runs, Laravel reconnects and runs the query once more. This includes writes, but not queries inside a transaction. If the database committed a write before the connection dropped, the retry can apply it twice. Protect writes that must not repeat, such as creating an order, with a unique index.
- **IPv6 rate limits.** Guest limits and login throttling now count every address in an IPv6 `/64` network together. IPv4 limits still apply per address. If you build your own rate limit keys from the client's IP address, use `r.IPNetwork()` to get the same behavior.
-->
- **데이터베이스 연결 끊김.** 쿼리 실행 중 연결이 끊기면 Laravel은 다시 연결하여 쿼리를 한 번 더 실행합니다. 여기에는 쓰기 작업도 포함되지만, 트랜잭션 내의 쿼리는 포함되지 않습니다. 연결이 끊기기 전에 데이터베이스가 쓰기 작업을 커밋했다면 재시도로 인해 해당 작업이 두 번 적용될 수 있습니다. 주문 생성처럼 반복되어서는 안 되는 쓰기 작업은 고유 인덱스로 보호합니다.
- **IPv6 요청 제한.** 이제 게스트 요청 제한과 로그인 시도 제한은 IPv6 `/64` 네트워크의 모든 주소를 함께 집계합니다. IPv4 제한은 여전히 주소별로 적용됩니다. 클라이언트의 IP 주소를 사용하여 요청 제한 키를 직접 만드는 경우, 동일하게 동작하도록 `r.IPNetwork()`를 사용합니다.

---

<a name="v0-4-0"></a>
<!-- ## v0.4.0 -->
## v0.4.0

<!-- ### Renamed relationship methods and functions -->
### Renamed relationship methods and functions

<!-- The [relationship methods](model-relationships.md#filtering-by-related-models) that accept a query callback now end in `Where`. Rename these calls without changing their arguments. The callback still accepts the same builder, so you can keep any ordering and limits on eager loads. -->
쿼리 콜백을 받는 [relationship methods](model-relationships.md#filtering-by-related-models)는 이제 `Where`로 끝납니다. 인수는 변경하지 않고 이러한 호출의 이름을 바꾸세요. 콜백은 여전히 동일한 빌더를 받으므로 즉시 로딩에 적용한 정렬과 제한을 그대로 유지할 수 있습니다.

<!--
| Previous name | New name |
| --- | --- |
| `WithQuery` | `WithWhere` |
| `WithCountQuery` | `WithCountWhere` |
| `model.LoadQuery` | `model.LoadWhere` |
| `model.LoadManyQuery` | `model.LoadManyWhere` |
| `WhereHas` | `HasWhere` |
| `OrWhereHas` | `OrHasWhere` |
| `WhereDoesntHave` | `DoesntHaveWhere` |
| `OrWhereDoesntHave` | `OrDoesntHaveWhere` |
| `WhereHasCount` | `HasCountWhere` |
-->
| 이전 이름 | 새 이름 |
| --- | --- |
| `WithQuery` | `WithWhere` |
| `WithCountQuery` | `WithCountWhere` |
| `model.LoadQuery` | `model.LoadWhere` |
| `model.LoadManyQuery` | `model.LoadManyWhere` |
| `WhereHas` | `HasWhere` |
| `OrWhereHas` | `OrHasWhere` |
| `WhereDoesntHave` | `DoesntHaveWhere` |
| `OrWhereDoesntHave` | `OrDoesntHaveWhere` |
| `WhereHasCount` | `HasCountWhere` |

<!-- Leave `WithQuery` on redirect responses and `WhereDoesntHaveRelation` on model queries unchanged. -->
리다이렉트 응답의 `WithQuery`와 모델 쿼리의 `WhereDoesntHaveRelation`는 변경하지 않습니다.

<!-- If you already chain `Has("posts").With("posts")`, you may replace both calls with `WithRequired("posts")`. When both queries use the same filter, `HasWhere("posts", published).WithWhere("posts", published)` becomes [`WithRequiredWhere("posts", published)`](model-relationships.md#constraining-eager-loads). -->
이미 `Has("posts").With("posts")`를 체이닝하고 있다면 두 호출을 `WithRequired("posts")`로 대체할 수 있습니다. 두 쿼리에서 같은 필터를 사용하는 경우 `HasWhere("posts", published).WithWhere("posts", published)`는 [`WithRequiredWhere("posts", published)`](model-relationships.md#constraining-eager-loads)가 됩니다.

<!-- ### Move relationship names to the end -->
### Move relationship names to the end

<!-- Move the relationship name to the last argument in these [model](model-relationships.md#creating-related-models) and [factory](factories.md#factory-relationships) calls. If exactly one compatible relationship matches the model type, you may omit the name. If several match, Laravel panics and lists the choices. -->
다음 [model](model-relationships.md#creating-related-models) 및 [factory](factories.md#factory-relationships) 호출에서 연관관계 이름을 마지막 인수로 옮깁니다. 모델 타입과 일치하는 호환 연관관계가 정확히 하나라면 이름을 생략할 수 있습니다. 여러 개가 일치하면 Laravel이 패닉을 발생시키고 선택지를 나열합니다.

<!--
| Previous call | Explicit name | Inferred name |
| --- | --- | --- |
| `model.CreateRelated(r, &post, "comments", &comment)` | `model.CreateRelated(r, &post, &comment, "comments")` | `model.CreateRelated(r, &post, &comment)` |
| `model.CreateManyRelated(r, &post, "comments", comments)` | `model.CreateManyRelated(r, &post, comments, "comments")` | `model.CreateManyRelated(r, &post, comments)` |
| `model.Relate(&post, "comments", &comment)` | `model.Relate(&post, &comment, "comments")` | `model.Relate(&post, &comment)` |
| `model.Associate(&post, "user", &user)` | `model.Associate(&post, &user, "user")` | `model.Associate(&post, &user)` |
| `WhereBelongsTo("user", &user)` | `WhereBelongsTo(&user, "user")` | `WhereBelongsTo(&user)` |
| `OrWhereBelongsTo("user", &user)` | `OrWhereBelongsTo(&user, "user")` | `OrWhereBelongsTo(&user)` |
| `For("user", user)` | `For(user, "user")` | `For(user)` |
| `Has("posts", 3, posts)` | `Has(3, posts, "posts")` | `Has(3, posts)` |
| `HasOne("profile", profiles)` | `HasOne(profiles, "profile")` | `HasOne(profiles)` |
| `HasWith("tags", 2, tags, pinned)` | `HasWith(2, tags, pinned, "tags")` | `HasWith(2, tags, pinned)` |
-->
| 이전 호출 | 명시적 이름 | 추론된 이름 |
| --- | --- | --- |
| `model.CreateRelated(r, &post, "comments", &comment)` | `model.CreateRelated(r, &post, &comment, "comments")` | `model.CreateRelated(r, &post, &comment)` |
| `model.CreateManyRelated(r, &post, "comments", comments)` | `model.CreateManyRelated(r, &post, comments, "comments")` | `model.CreateManyRelated(r, &post, comments)` |
| `model.Relate(&post, "comments", &comment)` | `model.Relate(&post, &comment, "comments")` | `model.Relate(&post, &comment)` |
| `model.Associate(&post, "user", &user)` | `model.Associate(&post, &user, "user")` | `model.Associate(&post, &user)` |
| `WhereBelongsTo("user", &user)` | `WhereBelongsTo(&user, "user")` | `WhereBelongsTo(&user)` |
| `OrWhereBelongsTo("user", &user)` | `OrWhereBelongsTo(&user, "user")` | `OrWhereBelongsTo(&user)` |
| `For("user", user)` | `For(user, "user")` | `For(user)` |
| `Has("posts", 3, posts)` | `Has(3, posts, "posts")` | `Has(3, posts)` |
| `HasOne("profile", profiles)` | `HasOne(profiles, "profile")` | `HasOne(profiles)` |
| `HasWith("tags", 2, tags, pinned)` | `HasWith(2, tags, pinned, "tags")` | `HasWith(2, tags, pinned)` |

<!-- In interfaces and explicit function types, move the name to the end and change its type from `string` to `...string`. The query builder's `Has("posts")` hasn't changed. -->
인터페이스와 명시적 함수 타입에서는 이름을 끝으로 옮기고 타입을 `string`에서 `...string`로 변경합니다. 쿼리 빌더의 `Has("posts")`는 변경되지 않았습니다.

<a name="attaching-and-detaching-models"></a>
<!-- ### Attaching and detaching models -->
### Attaching and detaching models

<!-- When you pass models or pointers to [attach or detach](model-relationships.md#attaching-and-syncing-join-rows), omit the name if only one join-table relationship matches. For IDs, UUIDs, or multiple matching relationships, use the named form: -->
[attach or detach](model-relationships.md#attaching-and-syncing-join-rows)에 모델이나 포인터를 전달할 때 일치하는 조인 테이블 연관관계가 하나뿐이면 이름을 생략합니다. ID, UUID 또는 일치하는 연관관계가 여러 개인 경우에는 이름을 지정하는 형식을 사용합니다:

<!--
| Before | With a name | With models alone |
| --- | --- | --- |
| `model.Attach(r, &post, "tags", tag)` | `model.AttachTo(r, &post, "tags", tag)` | `model.Attach(r, &post, tag)` |
| `model.Detach(r, &post, "tags", tag)` | `model.DetachFrom(r, &post, "tags", tag)` | `model.Detach(r, &post, tag)` |
| `posts.Attach("tags", tags...)` | `posts.AttachTo("tags", tags...)` | `posts.Attach(tags...)` |
-->
| 이전 | 이름을 지정한 경우 | 모델만 사용한 경우 |
| --- | --- | --- |
| `model.Attach(r, &post, "tags", tag)` | `model.AttachTo(r, &post, "tags", tag)` | `model.Attach(r, &post, tag)` |
| `model.Detach(r, &post, "tags", tag)` | `model.DetachFrom(r, &post, "tags", tag)` | `model.Detach(r, &post, tag)` |
| `posts.Attach("tags", tags...)` | `posts.AttachTo("tags", tags...)` | `posts.Attach(tags...)` |

<!-- Check calls with string IDs even if your code compiles. `model.Attach(r, &post, "tags", "abc")` now treats both strings as related values and panics before writing. Use `model.AttachTo(r, &post, "tags", "abc")` instead. -->
코드가 컴파일되더라도 문자열 ID를 사용하는 호출을 확인하세요. 이제 `model.Attach(r, &post, "tags", "abc")`은 두 문자열을 모두 연관된 값으로 취급하며 쓰기 전에 패닉이 발생합니다. 대신 `model.AttachTo(r, &post, "tags", "abc")`을 사용하세요.

<!-- If you already use `AttachMissing` on the development branch, use `model.AttachMissing(r, &post, tags...)` or `model.AttachMissingTo(r, &post, "tags", ids...)`. Move the name to the end in `model.AttachMissingWith(r, &post, links, "tags")`. -->
개발 브랜치에서 이미 `AttachMissing`을 사용하고 있다면 `model.AttachMissing(r, &post, tags...)` 또는 `model.AttachMissingTo(r, &post, "tags", ids...)`를 사용하세요. `model.AttachMissingWith(r, &post, links, "tags")`에서는 이름을 끝으로 옮기세요.

<!-- Move the name to the end in `model.AttachWith(r, &post, links, "tags")`, `posts.AttachWith(links, "tags")`, and `model.UpdateJoinRow(r, &post, tag.ID, values, "tags")`. You may omit it when the map keys or the argument to `UpdateJoinRow` are models that identify one relationship. `Sync`, `SyncWith`, and `Toggle` still take the name first. -->
`model.AttachWith(r, &post, links, "tags")`, `posts.AttachWith(links, "tags")`, `model.UpdateJoinRow(r, &post, tag.ID, values, "tags")`에서는 이름을 끝으로 옮기세요. 맵의 키 또는 `UpdateJoinRow`의 인수가 하나의 연관관계를 식별하는 모델이면 이름을 생략할 수 있습니다. `Sync`, `SyncWith`, `Toggle`은 여전히 이름을 첫 번째로 받습니다.

<!-- ### Optional column, relationship, and route parameter names -->
### Optional column, relationship, and route parameter names

<!-- Existing calls to `Latest`, `Oldest`, and `FromRoute` still work. If you declare these methods in an interface or store them in a variable with an explicit function type, change the final `string` parameter to `...string`. The same applies to `model.FromRoute` and `model.Related`. -->
기존 `Latest`, `Oldest`, `FromRoute` 호출은 여전히 동작합니다. 인터페이스에서 이 메서드를 선언하거나 명시적인 함수 타입을 가진 변수에 저장한다면 마지막 `string` 파라미터를 `...string`로 변경하세요. `model.FromRoute`와 `model.Related`에도 동일하게 적용됩니다.

<!-- If `User` has only one relationship to `Post`, you may shorten `model.Related[Post](&user, "posts")` to [`model.Related[Post](&user)`](model-relationships.md#querying-related-models). If several relationships match, keep the name. -->
`User`에 `Post`과의 연관관계가 하나뿐이라면 `model.Related[Post](&user, "posts")`를 [`model.Related[Post](&user)`](model-relationships.md#querying-related-models)로 줄일 수 있습니다. 일치하는 연관관계가 여러 개라면 이름을 유지하세요.

<!-- ### Optional environment defaults -->
### Optional environment defaults

<!-- Existing calls to `env.String`, `env.Int`, and `env.Bool` still work. You may [omit the fallback](configuration.md#reading-environment-variables) when you want `""`, `0`, or `false`. If you declare these methods in an interface or use an explicit function type, make the fallback variadic. For example, change `String(string, string) string` to `String(string, ...string) string`. -->
기존 `env.String`, `env.Int`, `env.Bool` 호출은 여전히 동작합니다. `""`, `0` 또는 `false`을 원할 때는 [omit the fallback](configuration.md#reading-environment-variables)할 수 있습니다. 인터페이스에서 이 메서드를 선언하거나 명시적인 함수 타입을 사용한다면 대체값을 가변 인수로 변경하세요. 예를 들어 `String(string, string) string`를 `String(string, ...string) string`로 변경하세요.

<!-- ### Renamed validation method -->
### Renamed validation method

<!-- Replace `r.ValidateInInto(bag, &form, rules...)` with `r.ValidateIntoBag(bag, &form, rules...)`. The arguments and behavior are unchanged. -->
`r.ValidateInInto(bag, &form, rules...)`를 `r.ValidateIntoBag(bag, &form, rules...)`로 교체하세요. 인수와 동작은 변경되지 않았습니다.

<!-- ### Renamed request cleanup method -->
### Renamed request cleanup method

<!-- Replace `r.OnFinish(fn)` with [`r.AfterResponse(fn)`](context.md#running-work-after-the-response) for quick cleanup that runs after the HTTP response is flushed. Use [`laravel.OnFinish`](context.md#finish-callbacks) or `laravel.OnFinishFor` when you need a context-aware finish callback that runs before the response is sent or across commands, jobs, and scheduled tasks. -->
HTTP 응답이 플러시된 후 실행되는 빠른 정리 작업에는 `r.OnFinish(fn)`를 [`r.AfterResponse(fn)`](context.md#running-work-after-the-response)로 교체하세요. 응답을 보내기 전이나 명령어, 잡, 예약된 작업 전반에서 실행되는 컨텍스트 인식 종료 콜백이 필요할 때는 [`laravel.OnFinish`](context.md#finish-callbacks) 또는 `laravel.OnFinishFor`을 사용하세요.

<a name="v0-4-0-behavioral-changes"></a>
<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<a name="tracking-loaded-relationships"></a>
<!-- #### Embed `model.Model` to track loaded relationships -->
#### Embed `model.Model` to track loaded relationships

<!-- Embed `model.Model` by value in each model in `models/`, including `models.User`. You may upgrade one model at a time. Plain structs keep their previous behavior, and no database migration is required. -->
`models.User`를 포함하여 `models/`의 각 모델에 `model.Model`를 값으로 임베드합니다. 모델을 한 번에 하나씩 업그레이드해도 됩니다. 일반 구조체는 기존 동작을 유지하며, 데이터베이스 마이그레이션은 필요하지 않습니다.

<!-- For example, add the `go.laravel.com/model` import and the embedded field to `models/post.go`. Keep your existing columns, relationships, and tags: -->
예를 들어 `models/post.go`에 `go.laravel.com/model` import와 임베디드 필드를 추가합니다. 기존 컬럼, 연관관계, 태그는 그대로 유지합니다:

```go
package models

import "go.laravel.com/model"

type Post struct {
	model.Model

	ID       int64  `json:"id"`
	EditorID *int64 `json:"editor_id"`
	Editor   *User  `json:"editor,omitzero" model:"belongs_to"`
}
```

<!-- If you construct models by position, switch to named fields before adding the embed. For example, replace `Post{1, nil, nil}` with `Post{ID: 1}`. -->
위치에 따라 모델을 생성한다면 임베드하기 전에 이름이 지정된 필드를 사용하도록 변경합니다. 예를 들어 `Post{1, nil, nil}`를 `Post{ID: 1}`로 바꿉니다.

<!-- **What to search for:** `LoadMissing`, `LoadManyMissing`, `Refresh`, `model.Is`, and tests that assert which relationships appear in JSON or Inertia responses. -->
**검색할 항목:** `LoadMissing`, `LoadManyMissing`, `Refresh`, `model.Is` 및 JSON 또는 Inertia 응답에 어떤 연관관계가 나타나는지 확인하는 테스트.

<!--
- If you check `post.Editor == nil` to decide whether to load the editor, use [`!post.RelationLoaded("editor")`](model-relationships.md#checking-whether-a-relationship-is-loaded) instead. A nil `post.Editor` can also mean the query found no editor.
- `LoadMissing` and `LoadManyMissing` skip relationships that returned no match, even after you change the foreign key. If you relied on a second query, use `Load` or `LoadMany` instead. `Refresh` now queries those relationships again when it reloads the model.
- With `json:"editor,omitzero"`, `web.JSON` and Inertia still omit an unloaded editor but now send `"editor": null` when no editor matched. Update clients to accept `null`. Go's `json.Marshal` still omits both nil values.
- [`model.Is`](models.md#comparing-models) now compares connections as well as primary keys. If a test compares a database record with `Post{ID: 1}`, compare the IDs directly or fetch both models from the same connection.
-->
- editor를 로드할지 결정하기 위해 `post.Editor == nil`를 확인한다면 대신 [`!post.RelationLoaded("editor")`](model-relationships.md#checking-whether-a-relationship-is-loaded)를 사용합니다. `post.Editor`가 nil인 경우는 쿼리에서 editor를 찾지 못했다는 뜻일 수도 있습니다.
- `LoadMissing`와 `LoadManyMissing`는 외래 키를 변경한 후에도 일치하는 결과가 없었던 연관관계를 건너뜁니다. 두 번째 쿼리에 의존했다면 대신 `Load` 또는 `LoadMany`를 사용합니다. 이제 `Refresh`는 모델을 다시 로드할 때 해당 연관관계를 다시 쿼리합니다.
- `json:"editor,omitzero"`를 사용하면 `web.JSON`와 Inertia는 로드되지 않은 editor를 여전히 생략하지만, 일치하는 editor가 없을 때는 이제 `"editor": null`를 전송합니다. 클라이언트가 `null`를 허용하도록 업데이트합니다. Go의 `json.Marshal`는 여전히 두 nil 값을 모두 생략합니다.
- [`model.Is`](models.md#comparing-models)는 이제 기본 키뿐만 아니라 연결도 비교합니다. 테스트에서 데이터베이스 레코드를 `Post{ID: 1}`와 비교한다면 ID를 직접 비교하거나 동일한 연결에서 두 모델을 모두 가져옵니다.

---

<a name="v0-3-0"></a>
<!-- ## v0.3.0 -->
## v0.3.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### CSRF token mismatches return `403` with `middleware.ErrCSRFTokenMismatch` -->
#### CSRF token mismatches return `403` with `middleware.ErrCSRFTokenMismatch`

<!-- `middleware.ValidateCSRFToken` now rejects missing or mismatched CSRF tokens with `403 Forbidden`, `middleware.ErrCSRFTokenMismatch`, and an `X-CSRF-Error: token-mismatch` response header instead of the non-standard `419 Page Expired` status code. The built-in `419` "Page Expired" reason phrase override has also been removed because IETF `draft-ietf-httpbis-pre-denied` assigns `419` to `Purpose Declined`. -->
이제 `middleware.ValidateCSRFToken`는 CSRF 토큰이 없거나 일치하지 않으면 비표준 상태 코드인 `419 Page Expired` 대신 `403 Forbidden`, `middleware.ErrCSRFTokenMismatch`, `X-CSRF-Error: token-mismatch` 응답 헤더를 반환하며 요청을 거부합니다. IETF의 `draft-ietf-httpbis-pre-denied`가 `419`을 `Purpose Declined`에 할당하므로 기본 제공되는 `419` "Page Expired" 사유 구문 재정의도 제거되었습니다.

<!-- **What to search for:** `419` and `Page Expired` across `bootstrap/`, `handlers/`, and `tests/`. -->
**검색할 항목:** `bootstrap/`, `handlers/`, `tests/` 전체에서 `419` 및 `Page Expired`.

<!-- If you handle expired Inertia forms in `bootstrap/app.go`, match `middleware.ErrCSRFTokenMismatch` with `errors.Is` in `Errors.Render` (or `Errors.Respond`) instead of checking `res.Status == 419` so other `403` responses, such as authorization denials, are not redirected: -->
`bootstrap/app.go`에서 만료된 Inertia 폼을 처리한다면, 인가 거부와 같은 다른 `403` 응답이 리디렉션되지 않도록 `res.Status == 419`를 확인하는 대신 `Errors.Render`(또는 `Errors.Respond`)에서 `errors.Is`를 사용해 `middleware.ErrCSRFTokenMismatch`과 일치하는지 확인합니다:

```go
func renderError(r *web.Request, err error) *web.Response {
	if errors.Is(err, middleware.ErrCSRFTokenMismatch) && r.Header.Get("X-Inertia") != "" {
		return web.Back().
			WithStatus(http.StatusSeeOther).
			With("status", "The page expired. Please try again.")
	}

	return nil
}
```

<!-- Frontend code that checked for `status === 419` (such as an Inertia `httpException` listener or `fetch` handler) should check the `X-CSRF-Error` response header (`headers["x-csrf-error"] === "token-mismatch"`) instead. -->
`status === 419`을 확인하던 프런트엔드 코드(Inertia `httpException` 리스너 또는 `fetch` 핸들러 등)는 대신 `X-CSRF-Error` 응답 헤더(`headers["x-csrf-error"] === "token-mismatch"`)를 확인해야 합니다.

---

<!-- #### Maintenance mode has been removed -->
#### Maintenance mode has been removed

<!-- Laravel no longer has a maintenance mode. The `down` and `up` commands, `laravel.IsDownForMaintenance`, and `middleware.PreventRequestsDuringMaintenance` have been removed, and the default global middleware no longer reads the down file on every request. -->
Laravel에 더 이상 유지보수 모드가 없습니다. `down` 및 `up` 명령어, `laravel.IsDownForMaintenance`, `middleware.PreventRequestsDuringMaintenance`이 제거되었으며, 기본 전역 미들웨어는 더 이상 요청마다 down 파일을 읽지 않습니다.

<!-- **What to search for:** `IsDownForMaintenance`, `PreventRequestsDuringMaintenance`, and `down` or `up` commands in deploy scripts and CI. -->
**검색할 항목:** `IsDownForMaintenance`, `PreventRequestsDuringMaintenance` 및 배포 스크립트와 CI의 `down` 또는 `up` 명령어.

<!-- Remove `middleware.PreventRequestsDuringMaintenance{}` if you listed it in your own middleware stack, and remove `down` and `up` from your deploy scripts. To take an application offline during a deploy, use your load balancer or hosting platform instead. -->
직접 구성한 미들웨어 스택에 `middleware.PreventRequestsDuringMaintenance{}`을 추가했다면 이를 제거하고, 배포 스크립트에서 `down` 및 `up`를 제거합니다. 배포 중에 애플리케이션을 오프라인으로 전환하려면 대신 로드 밸런서나 호스팅 플랫폼을 사용합니다.

---

<!-- #### Your user type implements `auth.Authenticatable` -->
#### Your user type implements `auth.Authenticatable`

<!-- Authentication no longer reads your user type's `ID`, `Password`, `RememberToken`, `Email`, and `EmailVerifiedAt` fields by name. Your user type implements `auth.Authenticatable` instead, and `auth.MustVerifyEmail` if it uses [email verification](verification.md). The compiler now checks these methods wherever authentication logs a user in, so a user type that lacks one stops the build rather than panicking at the first login. `auth.RequireVerifiedEmail` is the exception: it checks for `auth.MustVerifyEmail` when a logged-in user reaches it, and panics if the type lacks it. -->
인증은 더 이상 사용자 타입의 `ID`, `Password`, `RememberToken`, `Email`, `EmailVerifiedAt` 필드를 이름으로 읽지 않습니다. 대신 사용자 타입은 `auth.Authenticatable`를 구현하고, [email verification](verification.md)을 사용하는 경우 `auth.MustVerifyEmail`도 구현합니다. 이제 컴파일러가 인증 과정에서 사용자를 로그인시키는 모든 위치에서 이 메서드들을 검사하므로, 메서드가 하나라도 없는 사용자 타입은 첫 로그인 시 패닉을 일으키는 대신 빌드를 중단시킵니다. `auth.RequireVerifiedEmail`은 예외입니다. 로그인한 사용자가 여기에 도달하면 `auth.MustVerifyEmail`의 존재를 확인하고, 타입에 해당 항목이 없으면 패닉을 일으킵니다.

<!-- **What to search for:** the user type passed to `auth.Session`, `auth.ModelUsers`, and `laravel.Users`, usually `models.User`. -->
**검색 대상:** `auth.Session`, `auth.ModelUsers`, `laravel.Users`에 전달되는 사용자 타입으로, 보통 `models.User`입니다.

<!-- Add these methods to `models/user.go`, and import `strconv`: -->
`models/user.go`에 다음 메서드를 추가하고 `strconv`을 임포트합니다:

```go
func (u User) AuthIdentifier() string {
	return strconv.FormatInt(u.ID, 10)
}

func (u User) AuthPassword() string {
	return u.Password
}

func (u User) AuthRememberToken() string {
	if u.RememberToken == nil {
		return ""
	}

	return *u.RememberToken
}
```

<!-- If your application uses email verification, also implement `auth.MustVerifyEmail` on `User`: -->
애플리케이션에서 이메일 인증을 사용하는 경우 `User`에 `auth.MustVerifyEmail`도 구현합니다:

```go
func (u User) HasVerifiedEmail() bool {
	return u.EmailVerifiedAt != nil
}

func (u User) EmailForVerification() string {
	return u.Email
}
```

<!-- Keep the value receivers. A pointer receiver doesn't satisfy the interface. If your `Password` is a `*string`, as it is for [social login](social-login.md), return `""` when it's nil. -->
값 리시버를 그대로 유지합니다. 포인터 리시버는 인터페이스를 충족하지 않습니다. [social login](social-login.md)에서와 같이 `Password`이 `*string`인 경우, nil이면 `""`을 반환합니다.

<!-- `AuthIdentifier` must return the same text for an ID as before, `fmt.Sprint` of the `ID` field, or existing sessions and remember cookies stop matching their users. `strconv.FormatInt` gives that text for an `int64` ID. -->
`AuthIdentifier`은 ID에 대해 이전과 동일한 텍스트인 `ID` 필드의 `fmt.Sprint`을 반환해야 합니다. 그렇지 않으면 기존 세션과 로그인 유지 쿠키가 해당 사용자와 더 이상 일치하지 않습니다. `strconv.FormatInt`은 `int64` ID에 대해 해당 텍스트를 반환합니다.

<!-- Laravel also no longer recognizes an `EmailVerified` bool field, or an `EmailVerifiedAt` of type `time.Time` or `sql.NullTime`. Whatever your fields are, `HasVerifiedEmail` now decides. -->
Laravel은 `EmailVerified` bool 필드나 `time.Time` 또는 `sql.NullTime` 타입의 `EmailVerifiedAt`도 더 이상 인식하지 않습니다. 어떤 필드를 사용하든 이제 `HasVerifiedEmail`이 결정합니다.

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **Fallbacks handle only `GET` and `HEAD`.** Any other request to an unknown path, such as a form posted to a page that doesn't exist, now gets a `404` without running the fallback or its middleware, so it no longer gets a `403` from `ValidateCSRFToken`. Under the API prefix, that `404` is JSON. If a fallback must accept other methods, such as one that forwards requests to another application, register it with `route.Any("/{path...}", ..)` instead.
- **Mounted storage disks are regular routes.** `route:list` now shows each mounted local disk as `GET|HEAD|PUT /storage/{path...}` instead of an `ANY` fallback. The route names, such as `storage.public`, don't change.
- **Generated ULIDs are now lowercase.** `str.ULID`, `factory.Faker.ULID`, and auto-generated `db:",ulid"` model keys now produce lowercase ULIDs such as `01arz3ndektsv4rrffq69g5fav` instead of uppercase. Existing uppercase keys still pass `routing.ULID` and `rule.ULID`, and they still match `model.Find`, `model.FromRoute`, and `WhereEq` when queried with their stored uppercase string. Update any tests or regular expressions that expect uppercase ULIDs. Existing rows remain uppercase while new rows are lowercase. On PostgreSQL and SQLite, text comparisons and sorting are case-sensitive, so a lowercased lookup doesn't match an uppercase row. To make all keys lowercase, run a migration that lowercases both the keys and the columns that reference them, such as `UPDATE posts SET id = lower(id)` and `UPDATE comments SET post_id = lower(post_id)`. Where a foreign key constraint checks those columns, drop it before the updates and add it back after them.
- **Remove the CSRF workaround on the web fallback (optional).** If you added `.Without(middleware.ValidateCSRFToken{})` to the fallback in `routes/web.go`, remove it:
-->
- **폴백은 `GET`와 `HEAD`만 처리합니다.** 존재하지 않는 페이지에 폼을 전송하는 경우처럼 알 수 없는 경로에 대한 그 밖의 요청은 이제 폴백이나 해당 미들웨어를 실행하지 않고 `404`를 반환하므로, 더 이상 `ValidateCSRFToken`에서 `403`를 반환하지 않습니다. API 접두사 아래에서 해당 `404`는 JSON입니다. 요청을 다른 애플리케이션으로 전달하는 폴백처럼 다른 메서드도 허용해야 한다면 대신 `route.Any("/{path...}", ..)`로 등록합니다.
- **마운트된 스토리지 디스크는 일반 라우트입니다.** 이제 `route:list`는 마운트된 각 로컬 디스크를 `ANY` 폴백이 아닌 `GET|HEAD|PUT /storage/{path...}`로 표시합니다. `storage.public`과 같은 라우트 이름은 변경되지 않습니다.
- **생성된 ULID가 이제 소문자입니다.** `str.ULID`, `factory.Faker.ULID` 및 자동 생성된 `db:",ulid"` 모델 키는 이제 대문자 대신 `01arz3ndektsv4rrffq69g5fav`와 같은 소문자 ULID를 생성합니다. 기존 대문자 키는 여전히 `routing.ULID`와 `rule.ULID`를 통과하며, 저장된 대문자 문자열로 쿼리할 때 `model.Find`, `model.FromRoute`, `WhereEq`와 계속 일치합니다. 대문자 ULID를 기대하는 테스트나 정규 표현식을 업데이트합니다. 기존 행은 대문자로 유지되고 새 행은 소문자가 됩니다. PostgreSQL과 SQLite에서는 텍스트 비교와 정렬이 대소문자를 구분하므로, 소문자로 조회하면 대문자 행과 일치하지 않습니다. 모든 키를 소문자로 바꾸려면 키와 이를 참조하는 `UPDATE posts SET id = lower(id)`, `UPDATE comments SET post_id = lower(post_id)` 등의 컬럼을 모두 소문자로 바꾸는 마이그레이션을 실행합니다. 해당 컬럼을 확인하는 외래 키 제약 조건이 있다면 업데이트 전에 제거하고 업데이트 후 다시 추가합니다.
- **웹 폴백에서 CSRF 우회 코드를 제거합니다(선택 사항).** `routes/web.go`의 폴백에 `.Without(middleware.ValidateCSRFToken{})`를 추가했다면 제거합니다:

```go
// Before
route.Fallback(func(*web.Request) *web.Response {
	return web.Abort(http.StatusNotFound)
}).Without(middleware.ValidateCSRFToken{})

// After
route.Fallback(func(*web.Request) *web.Response {
	return web.Abort(http.StatusNotFound)
})
```

---

<a name="v0-2-0"></a>
<!-- ## v0.2.0 -->
## v0.2.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### `auth.Ability` and `auth.GuestAbility` receive `context.Context` -->
#### `auth.Ability` and `auth.GuestAbility` receive `context.Context`

<!-- `auth.Ability[U]` and `auth.GuestAbility[U]` in `go.laravel.com/auth` now receive `ctx context.Context` as their first parameter. `auth.Allows` and `auth.AuthorizeFor` also take `ctx` as their first argument. -->
`go.laravel.com/auth`의 `auth.Ability[U]` 및 `auth.GuestAbility[U]`은 이제 첫 번째 매개변수로 `ctx context.Context`을 받습니다. `auth.Allows` 및 `auth.AuthorizeFor`도 첫 번째 인수로 `ctx`을 받습니다.

<!-- **What to search for:** `auth.Ability`, `auth.GuestAbility`, `auth.Allows(`, `auth.AuthorizeFor(`. -->
**검색할 항목:** `auth.Ability`, `auth.GuestAbility`, `auth.Allows(`, `auth.AuthorizeFor(`.

```go
// Before
func UpdatePost(post *models.Post) auth.Ability[models.User] {
	return func(user *models.User) error {
		return auth.Allow(user.ID == post.UserID)
	}
}

func DeletePost(ctx context.Context, post *models.Post) auth.Ability[models.User] {
	return func(user *models.User) error {
		commented, err := model.Query[models.Comment]().WhereEq("post_id", post.ID).Exists(ctx)
		if err != nil {
			return err
		}

		return auth.Allow(user.ID == post.UserID && !commented)
	}
}

// Handlers and callers
auth.Authorize(r, policies.DeletePost(r, &post))
auth.AuthorizeFor(&team, policies.CreateProject())
auth.Allows(&team, policies.CreateProject())
```

```go
// After
func UpdatePost(post *models.Post) auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		return auth.Allow(user.ID == post.UserID)
	}
}

func DeletePost(post *models.Post) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		commented, err := model.Query[models.Comment]().WhereEq("post_id", post.ID).Exists(ctx)
		if err != nil {
			return err
		}

		return auth.Allow(user.ID == post.UserID && !commented)
	}
}

// Handlers and callers
auth.Authorize(r, policies.DeletePost(&post))
auth.AuthorizeFor(r, &team, policies.CreateProject())
auth.Allows(r, &team, policies.CreateProject())
```

<!-- Update any policy wrappers (such as `orAdmin`), direct ability invocations in tests (`policies.UpdatePost(&post)(t.Context(), &user)`), and policy snippets in `.agents/skills/auth-and-authorization/SKILL.md`. -->
모든 정책 래퍼(예: `orAdmin`), 테스트에서의 직접적인 ability 호출(`policies.UpdatePost(&post)(t.Context(), &user)`), `.agents/skills/auth-and-authorization/SKILL.md`의 정책 코드 조각을 업데이트하세요.

---

<!-- #### `channel.Private` and `channel.Presence` are typed to a user and reject guests automatically -->
#### `channel.Private` and `channel.Presence` are typed to a user and reject guests automatically

<!-- In `go.laravel.com/routing`, `channel.Private` and `channel.Presence` now accept callbacks that receive the authenticated user pointer (`*U`). Unauthenticated guests are rejected with `403 Forbidden` before the callback runs, so `user` is never `nil`. -->
`go.laravel.com/routing`에서 `channel.Private` 및 `channel.Presence`는 이제 인증된 사용자 포인터(`*U`)를 받는 콜백을 허용합니다. 인증되지 않은 게스트는 콜백이 실행되기 전에 `403 Forbidden`으로 거부되므로 `user`는 절대 `nil`이 아닙니다.

<!-- **What to search for:** `.Private(`, `.Presence(` in `routes/channels.go` and any packages calling `app.Channels`. -->
**검색할 항목:** `routes/channels.go` 및 `app.Channels`을 호출하는 모든 패키지의 `.Private(`, `.Presence(`.

```go
// Before
func Channels(channel *routing.Channels) {
	channel.Private("orders.{order}", func(r *web.Request) (bool, error) {
		user := r.User[models.User]()
		if user == nil {
			return false, nil
		}
		order, err := model.FromRoute[models.Order](r, "order")
		if err != nil {
			return false, err
		}

		return order.UserID == user.ID, nil
	})

	channel.Presence("teams.{team}", func(r *web.Request) (*broadcast.Member, error) {
		user := r.User[models.User]()
		if user == nil || strconv.FormatInt(user.TeamID, 10) != r.PathValue("team") {
			return nil, nil
		}

		return &broadcast.Member{ID: strconv.FormatInt(user.ID, 10)}, nil
	})
}
```

```go
// After
func Channels(channel *routing.Channels) {
	channel.Private("orders.{order}", func(r *web.Request, user *models.User) (bool, error) {
		order, err := model.FromRoute[models.Order](r, "order")
		if err != nil {
			return false, err
		}

		return order.UserID == user.ID, nil
	})

	channel.Presence("teams.{team}", func(r *web.Request, user *models.User) (*broadcast.Member, error) {
		if strconv.FormatInt(user.TeamID, 10) != r.PathValue("team") {
			return nil, nil
		}

		return &broadcast.Member{ID: strconv.FormatInt(user.ID, 10)}, nil
	})
}
```

<!-- If a channel authenticates without a typed user model (for example, a reusable package that doesn't know the application's user type, or a signed token), switch to `channel.PrivateRequest` or `channel.PresenceRequest`, which keep the `func(r *web.Request)` signature and leave guest checks to the callback. -->
채널이 타입이 지정된 사용자 모델 없이 인증하는 경우(예: 애플리케이션의 사용자 타입을 모르는 재사용 가능한 패키지 또는 서명된 토큰), `channel.PrivateRequest` 또는 `channel.PresenceRequest`로 전환하세요. 이들은 `func(r *web.Request)` 시그니처를 유지하고 게스트 확인을 콜백에 맡깁니다.

---

<!-- #### Lazy `cache.Use`, `cache.Memo`, `cache.Lock`, and `cache.RestoreLock` -->
#### Lazy `cache.Use`, `cache.Memo`, `cache.Lock`, and `cache.RestoreLock`

<!-- In `go.laravel.com/cache`, store and lock selectors no longer take `ctx` up front, eliminating redundant context arguments: -->
`go.laravel.com/cache`에서 저장소 및 잠금 선택자는 더 이상 `ctx`를 미리 받지 않으므로 중복 컨텍스트 인수가 제거됩니다:

<!--
- `cache.Named(ctx, name)` → `cache.Use(name)`
- `cache.Memo(ctx)` → `cache.Memo()`
- `cache.Lock(ctx, name, ttl)` → `cache.Lock(name, ttl)`
- `cache.RestoreLock(ctx, name, owner)` → `cache.RestoreLock(name, owner)`
- `cache.RestoreLock(ctx, name, "").ForceRelease(ctx)` → `cache.ForceReleaseLock(ctx, name)`
-->
- `cache.Named(ctx, name)` → `cache.Use(name)`
- `cache.Memo(ctx)` → `cache.Memo()`
- `cache.Lock(ctx, name, ttl)` → `cache.Lock(name, ttl)`
- `cache.RestoreLock(ctx, name, owner)` → `cache.RestoreLock(name, owner)`
- `cache.RestoreLock(ctx, name, "").ForceRelease(ctx)` → `cache.ForceReleaseLock(ctx, name)`

<!-- **What to search for:** `cache.Named(`, `cache.Memo(`, `cache.Lock(`, `cache.RestoreLock(`, `s.UseCache(`. -->
**검색할 항목:** `cache.Named(`, `cache.Memo(`, `cache.Lock(`, `cache.RestoreLock(`, `s.UseCache(`.

```go
// Before
reports := cache.Named(r, "database")
total, err := reports.Remember[int](r, "reports:total", time.Hour, countOrders)

theme, ok, err := cache.Memo(r).Get[string](r, "settings:theme")
acquired, err := cache.Lock(r, "reports", 10*time.Second).Run(r, generateReport)
_, err = cache.RestoreLock(ctx, "processing", j.Owner).Release(ctx)
err = cache.RestoreLock(r, "processing", "").ForceRelease(r)
s.UseCache(cache.Named(ctx, "database"))
```

```go
// After
reports := cache.Use("database")
total, err := reports.Remember(r, "reports:total", time.Hour, countOrders)

theme, ok, err := cache.Memo().Get[string](r, "settings:theme")
acquired, err := cache.Lock("reports", 10*time.Second).Run(r, generateReport)
_, err = cache.RestoreLock("processing", j.Owner).Release(ctx)
err = cache.ForceReleaseLock(r, "processing")
s.UseCache(cache.Use("database"))
```

---

<!-- #### `storage.Stat` replaces `Disk.Metadata`, plus top-level `storage.Build` -->
#### `storage.Stat` replaces `Disk.Metadata`, plus top-level `storage.Build`

<!-- In `go.laravel.com/storage`, `Disk.Metadata` has been renamed to `Disk.Stat`, and top-level `storage.Stat` and `storage.Build` helpers have been added. -->
`go.laravel.com/storage`에서 `Disk.Metadata`의 이름이 `Disk.Stat`로 변경되었으며, 최상위 `storage.Stat` 및 `storage.Build` 헬퍼가 추가되었습니다.

<!-- **What to search for:** `.Metadata(`, `storage.From(`, `storage.Build`. -->
**검색할 항목:** `.Metadata(`, `storage.From(`, `storage.Build`.

```go
// Before
meta, err := storage.From(r).Metadata(r, "reports/monthly.csv")
diskMeta, err := storage.Use("s3").Metadata(r, "reports/monthly.csv")
imports, err := storage.From(ctx).Build(config.LocalDisk{Root: "/var/imports"})
```

```go
// After
meta, err := storage.Stat(r, "reports/monthly.csv")
diskMeta, err := storage.Use("s3").Stat(r, "reports/monthly.csv")
imports, err := storage.Build(ctx, config.LocalDisk{Root: "/var/imports"})
```

---

<!-- #### `db.Writer` returns `context.Context` -->
#### `db.Writer` returns `context.Context`

<!-- In `go.laravel.com/db`, `db.Writer(ctx)` now returns a `context.Context` bound to the connection's primary writer (matching `db.Connection` and `db.Outside`) instead of `*db.DB`. -->
`go.laravel.com/db`에서 `db.Writer(ctx)`는 이제 `*db.DB` 대신 연결의 기본 writer에 바인딩된 `context.Context`를 반환합니다(`db.Connection` 및 `db.Outside`와 동일).

<!-- **What to search for:** `db.Writer(`. -->
**검색할 항목:** `db.Writer(`.

```go
// Before
post, err := db.Table("posts").On(db.Writer(r)).Find[models.Post](r, id)
```

```go
// After
post, err := db.Table("posts").Find[models.Post](db.Writer(r), id)
// Also works with models and raw queries:
post, err := model.Find[models.Post](db.Writer(r), id)
```

<!-- If you need the `*db.DB` writer handle directly, call `db.From(r).Writer()`. -->
`*db.DB` writer 핸들이 직접 필요하면 `db.From(r).Writer()`를 호출하세요.

---

<!-- #### `redis.From` returns the default client; `redis.Manager` replaces the registry getter -->
#### `redis.From` returns the default client; `redis.Manager` replaces the registry getter

<!-- In `go.laravel.com/redis`, `redis.Default(ctx)` has been removed and `redis.From(ctx)` now returns the default `redis.Client`. Dynamic connection registration (`Add` and `Remove`) moved to `redis.Manager(ctx)`. -->
`go.laravel.com/redis`에서 `redis.Default(ctx)`이 제거되었으며, 이제 `redis.From(ctx)`는 기본 `redis.Client`를 반환합니다. 동적 연결 등록(`Add` 및 `Remove`)은 `redis.Manager(ctx)`로 이동했습니다.

<!-- **What to search for:** `redis.Default(`, `redis.From(`. -->
**검색할 항목:** `redis.Default(`, `redis.From(`.

```go
// Before
views, err := redis.Default(r).Incr(r, "post:42:views").Result()
redis.From(ctx).Add("team:"+team.Slug, config.RedisConnection{URL: team.RedisURL})
err = redis.From(ctx).Remove("team:" + team.Slug)
```

```go
// After
views, err := redis.From(r).Incr(r, "post:42:views").Result()
redis.Manager(ctx).Add("team:"+team.Slug, config.RedisConnection{URL: team.RedisURL})
err = redis.Manager(ctx).Remove("team:" + team.Slug)
```

---

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **Sticky database connections default to `true`.** Requests, console commands, and jobs that write to a database connection with read replicas now automatically read from the primary for the rest of that unit of work. Set `DB_STICKY=false` (or `Sticky: config.NeverSticky` on a named `config.Connection`) if your application intentionally relies on non-sticky reads.
- **Trusted proxies `"*"` trusts only the immediate calling proxy.** `TRUSTED_PROXIES="*"` now trusts only the direct peer (`RemoteAddr`) rather than every hop in `X-Forwarded-For`. If your application sits behind multiple proxies, configure their IPs or CIDRs explicitly.
- **Inline rules on `r.ValidateInto`, `r.ValidateInInto`, and `r.QueryInto` (optional).** You may now pass `rule.Field(...)` arguments directly to `r.ValidateInto(&form, rules...)`, `r.ValidateInInto(bag, &form, rules...)`, and `r.QueryInto(&q, rules...)`, removing the need for single-use form structs with unexported fields when passing handler-loaded state into validation rules.
-->
- **고정 데이터베이스 연결의 기본값은 `true`입니다.** 읽기 복제본이 있는 데이터베이스 연결에 쓰기를 수행하는 요청, 콘솔 명령, 작업은 이제 해당 작업 단위의 나머지 기간 동안 자동으로 프라이머리에서 읽습니다. 애플리케이션이 의도적으로 비고정 읽기에 의존하는 경우 `DB_STICKY=false`(또는 이름이 지정된 `config.Connection`의 `Sticky: config.NeverSticky`)을 설정하세요.
- **신뢰할 수 있는 프록시 `"*"`는 바로 앞에서 호출하는 프록시만 신뢰합니다.** 이제 `TRUSTED_PROXIES="*"`는 `X-Forwarded-For`의 모든 홉이 아닌 직접 연결된 피어(`RemoteAddr`)만 신뢰합니다. 애플리케이션이 여러 프록시 뒤에 있는 경우 해당 프록시의 IP 또는 CIDR을 명시적으로 구성하세요.
- **`r.ValidateInto`, `r.ValidateInInto` 및 `r.QueryInto`의 인라인 규칙(선택 사항).** 이제 `rule.Field(...)` 인수를 `r.ValidateInto(&form, rules...)`, `r.ValidateInInto(bag, &form, rules...)` 및 `r.QueryInto(&q, rules...)`에 직접 전달할 수 있으므로, 핸들러에서 로드한 상태를 유효성 검사 규칙에 전달할 때 비공개 필드가 있는 일회용 폼 구조체가 필요하지 않습니다.
