<!-- # Upgrade guide -->
# Upgrade guide

<!-- This guide records breaking API changes, default behavior changes, and notable migrations between releases of Laravel for Go (`go.laravel.com`). -->
このガイドでは、Laravel for Go (`go.laravel.com`) のリリース間における破壊的なAPI変更、デフォルト動作の変更、および主な移行事項を記録しています。

<!-- When upgrading across multiple versions, apply each version section between your previous version and your target version in order from oldest to newest. -->
複数のバージョンをまたいでアップグレードする場合は、以前のバージョンから対象のバージョンまでの各バージョンのセクションを、古いものから新しいものへ順に適用してください。

---

<a name="v0-7-0"></a>
<!-- ## v0.7.0 -->
## v0.7.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### Decimals can't be compared with `==` -->
#### Decimals can't be compared with `==`

<!-- `numeric.Decimal` no longer supports `==`, because it could report two equal amounts as different. Code that compares two decimals this way, or uses one as a map key, no longer compiles. The same goes for any struct that has a `Decimal` field. Compare decimals with `Equal` or `Cmp` instead: -->
`numeric.Decimal`は、等しい金額を異なると判定する可能性があったため、`==`をサポートしなくなりました。この方法で2つの小数を比較するコードや、小数をマップのキーとして使用するコードは、コンパイルできなくなります。`Decimal`フィールドを持つ構造体も同様です。代わりに`Equal`または`Cmp`で小数を比較してください。

<!--
| Before | After |
| --- | --- |
| `order.Total == refund.Total` | `order.Total.Equal(refund.Total)` |
| `order.Total != refund.Total` | `!order.Total.Equal(refund.Total)` |
-->
| 変更前 | 変更後 |
| --- | --- |
| `order.Total == refund.Total` | `order.Total.Equal(refund.Total)` |
| `order.Total != refund.Total` | `!order.Total.Equal(refund.Total)` |

<!-- To use an amount as a map key, use its text, as in `totals[order.Total.String()]`. Amounts with different scales, such as `1.5` and `1.50`, have different text, so call `Round` first if you need them to match. -->
金額をマップのキーとして使用するには、`totals[order.Total.String()]`のようにそのテキストを使用します。`1.5`と`1.50`のようにスケールが異なる金額はテキストも異なるため、一致させる必要がある場合は、先に`Round`を呼び出してください。

<!-- The compiler can't find a comparison between two `any` values that hold decimals. That comparison now panics, so check any code that compares values of type `any`. -->
コンパイラは、小数を保持する2つの`any`値の比較を検出できません。この比較はパニックを引き起こすようになったため、`any`型の値を比較するコードをすべて確認してください。

<!-- **What to search for:** `numeric.Decimal` in structs that you compare or use as map keys, and `map[numeric.Decimal]`. -->
**検索対象:** 比較またはマップのキーとして使用する構造体内の`numeric.Decimal`と、`map[numeric.Decimal]`。

<!-- #### Chain callbacks need a `Catch` method -->
#### Chain callbacks need a `Catch` method

<!-- If you pass a job without a `Catch` method to a chain's [`Catch`](queues.md#chain-failures), `Dispatch` now returns an error and queues nothing. Earlier versions dispatched the chain, but couldn't run the callback when a job failed. Add the method to the job: -->
`Catch`メソッドを持たないジョブをチェーンの[`Catch`](queues.md#chain-failures)に渡すと、`Dispatch`はエラーを返し、何もキューに入れなくなりました。以前のバージョンではチェーンがディスパッチされましたが、ジョブが失敗したときにコールバックを実行できませんでした。ジョブにメソッドを追加してください。

```go
func (j NotifyImportFailed) Catch(ctx context.Context, err error) error {
	// Notify the import's owner...
	return nil
}
```

<!-- **What to search for:** `queue.NewChain(` followed by `.Catch(`. -->
**検索対象:** `queue.NewChain(`の後に`.Catch(`が続く箇所。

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
- **アセットURL。** 環境に`ASSET_URL`が設定されている場合、ページはビルド済みのViteアセットをそのURLから読み込むようになりました。以前のバージョンでは、実行時にこの変数は無視されていました。デプロイする前に、`public/build`を[your CDN](vite.md#serving-assets-from-a-cdn)にアップロードするか、`ASSET_URL`を削除してください。
- **真偽値の選択メニュー。** `selected`に渡される現在の値が`bool`の場合、同じ真偽値を持つ選択肢のみが選択されます。以前のバージョンでは、値が`true`の場合はすべての選択肢が選択され、`false`の場合はどれも選択されませんでした。`"pro"`のような選択肢は真偽値ではないため、`selected "plan" "pro" .IsPro`は現在の値に対して常に`false`を返すようになりました。代わりにプラン名を現在の値として渡してください。`checked`を使用する単一のチェックボックスは、これまでどおり動作します。
- **プロンプトのデフォルト値。** プロンプト（[prompt](console.md#running-unattended)）は、デフォルト値を`console.Required`と`console.Validate`に照らしてチェックするようになりました。スケジュールされたコマンドやデプロイされたコマンドが、チェックに合格しないデフォルト値を使って無人で実行されると、失敗するようになりました。デプロイする前に、それらのコマンドを`--no-interaction`を指定して一度実行してください。
- **存在しないユーザー。** 独自の`Users`プロバイダとリクエストガードは、クエリのエラーをそのまま返せるようになり、Laravelは行が存在しない場合をユーザーなし（[no user](authentication.md#stateless-authentication)）として扱います。それらから`auth.Found`の呼び出しを削除できます。存在するユーザーを拒否するには、`auth.ErrUserNotFound`を返してください。独自のコードがプロバイダを直接呼び出している場合は、その呼び出しを囲む`auth.Found`を残してください。
- **MySQLとMariaDBのデッドロック。** デッドロック（[deadlock](database.md#handling-deadlocks)）はトランザクション全体をロールバックします。コードがそのエラーを無視して処理を続行した場合、それ以降のクエリと`db.Transaction`は、デッドロック後の書き込みだけを保存するのではなく、デッドロックを返すようになりました。トランザクションを再試行するには、`db.TransactionWithAttempts`を使用してください。
- **AIの会話内のファイル。** 保存された会話は、ストレージディスクまたはローカルパスから添付された各ファイルへの参照を保持し、後続のターンでファイルを再度読み込むようになりました。アプリケーションが最初の応答後にそれらのファイルを削除する場合は、会話（[conversation](ai.md#attachments-in-stored-conversations)）が続く可能性のある間はファイルを保持してください。アップロードされたファイルは引き続きメッセージとともに保存されます。
- **OpenAI互換プロバイダに送信されるファイル。** Laravelは、PDF、音声、その他のファイルをこれらのプロバイダに送信するようになりました。以前のバージョンでは、画像以外はすべて通知なく省略されていました。画像以外のファイルはURLで添付できないため、そのようなファイルに対しては`ai.FromURL`がエラーを返すようになりました。代わりにファイルの内容を添付してください。
- **AIプロバイダのオプション。** GeminiとOpenAI互換プロバイダは、OpenAIとAnthropicと同様に、`Option`で設定したオプションを受け取るようになりました。以前のバージョンでは、これらのオプションは省略されていました。エージェントが複数のプロバイダを使用する可能性がある場合、そのうち1つだけが受け付けるオプションは、`Option("openai", map[string]any{"store": true})`のようにそのプロバイダ名の下に指定してください。
- **Web検索のドメイン。** OpenAIとxAIは、`ai.AllowedDomains`と`ai.BlockedDomains`に従うようになりました。Geminiはドメインによるフィルタリングができないため、ドメインフィルタを含むリクエストは、すべてのサイトを検索する代わりに失敗するようになりました。Geminiを使用するエージェントからフィルタを削除してください。
- **中断されたツールの承認。** Laravelは、2つのリクエストが同じツール呼び出しを承認した場合でも、承認された呼び出しを1回だけ実行するようになりました。ツールの実行中にサーバが停止した場合や、データベースがツールの結果を保存できない場合、Laravelはツールが完了したかどうかを判断できないため、会話は新しいメッセージごとに`409`を返します。会話を再開するには、ツールが処理を実行したかどうかを確認してください。その後、`agent_conversations`にある会話の`pending_state`を、その`running`キーの下にあるJSONに置き換え、ツールがすでに実行されていた場合は呼び出しを拒否してください。
- **nullの検索フィルタ。** Typesenseは`nil`によるフィルタリングができないため、そのような検索はエラーを返すようになりました。代わりに、`has_author`のような真偽値フィールドをインデックスに登録し、それを使ってフィルタリングしてください。Meilisearchでは、`WhereEq`と`WhereNe`に`nil`を渡すと、それぞれ値があるドキュメントと値がないドキュメントが見つかるようになり、`nil`を含む範囲またはリストはエラーを返します。
- **ワークフローの復旧。** `workflow:recover`は、実行が期限を15分過ぎるまで待ってから再びキューに入れるようになりました。これにより、混雑したキューでまだ待機しているジョブを繰り返し実行しません。キューを空にした後でコマンドを手動で実行する場合は、15分後にもう一度実行してください。
- **SQSリージョン。** 環境にすでに`SQS_REGION`が設定されている場合、`sqs`接続は`AWS_DEFAULT_REGION`の代わりにその値を使用するようになりました。
- **エージェントスキル。** 新しいアプリケーションには、更新されたエージェントスキルが付属するようになりました。認証スキルは、二要素認証、パーソナルアクセストークン、パスワード確認をカバーしています。フレームワークをアップグレードしてもリポジトリ内のスキルは変更されないため、コーディングエージェントに更新を依頼してください。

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
Laravelでは、英語の複数形と単数形を生成するルールが新しくなりました。ほとんどの名前は変わりませんが、一部のモデルはデフォルトで別のテーブルから読み取るようになり、一部の[resource routes](routing.md#resource-routes)ではパラメータ名が変わります。コードは引き続きコンパイルされるため、デプロイする前にこれらの名前を確認してください。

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
| モデル | 変更前のテーブル | 変更後のテーブル |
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
| リソース | 変更前のパラメータ | 変更後のパラメータ |
| --- | --- | --- |
| `caches` | `{cach}` | `{cache}` |
| `media` | `{media}` | `{medium}` |
| `data` | `{datum}` | `{data}` |
| `lenses` | `{lense}` | `{lens}` |

<!-- These are examples, so also check your other models whose names are uncountable or irregular. If a table name changed, keep the existing table by naming it on the model: -->
これらは例なので、名前が不可算名詞や不規則な名詞である他のモデルも確認してください。テーブル名が変更された場合は、モデルでテーブル名を指定することで既存のテーブルを維持できます。

```go
func (Feedback) TableName() string {
	return "feedbacks"
}
```

<!-- The `Constrained` method in migrations follows the same rules. If a migration calls `table.ForeignID("feedback_id").Constrained()`, name the table with `table.ForeignID("feedback_id").References("feedbacks")` instead. To keep a route parameter's name, set the resource's `Parameter` field. The `str.Plural` and `str.Singular` helpers also return the new spellings. -->
マイグレーションの`Constrained`メソッドも同じルールに従います。マイグレーションで`table.ForeignID("feedback_id").Constrained()`を呼び出している場合は、代わりに`table.ForeignID("feedback_id").References("feedbacks")`でテーブル名を指定してください。ルートパラメータの名前を維持するには、リソースの`Parameter`フィールドを設定します。`str.Plural`と`str.Singular`ヘルパも新しい表記を返します。

<!-- **What to search for:** models without a `TableName` method, `.Constrained()`, `route.Resource(`, `str.Plural(`, and `str.Singular(`. -->
**検索対象:** `TableName`メソッドのないモデル、`.Constrained()`、`route.Resource(`、`str.Plural(`、`str.Singular(`。

<!-- #### `Middleware.Proxies` is now `TrustedProxies` -->
#### `Middleware.Proxies` is now `TrustedProxies`

<!-- If you list your load balancer's addresses in `bootstrap/app.go`, rename the field. Its value doesn't change: -->
`bootstrap/app.go`にロードバランサのアドレスを列挙している場合は、フィールド名を変更してください。値は変わりません。

<!--
| Before | After |
| --- | --- |
| `m.Proxies = []string{"10.0.0.0/8"}` | `m.TrustedProxies = []string{"10.0.0.0/8"}` |
-->
| 変更前 | 変更後 |
| --- | --- |
| `m.Proxies = []string{"10.0.0.0/8"}` | `m.TrustedProxies = []string{"10.0.0.0/8"}` |

<!-- You may also set the new `m.TrustedHeaders` field to choose [which forwarded headers](middleware.md#trusting-proxies) Laravel accepts from those proxies. -->
新しい`m.TrustedHeaders`フィールドを設定して、Laravelがそれらのプロキシから受け入れる転送ヘッダを選択することもできます（[which forwarded headers](middleware.md#trusting-proxies)）。

<!-- **What to search for:** `m.Proxies` in `bootstrap/`. -->
**検索対象:** `bootstrap/`内の`m.Proxies`。

<!-- #### Laravel rejects optional methods it can't call -->
#### Laravel rejects optional methods it can't call

<!-- Commands, jobs, workflows, and broadcast events may define optional methods, such as `Aliases`, `JobOptions`, or `BroadcastAs`. Earlier versions ignored some of these methods when they had the wrong signature, or when they had a pointer receiver but you registered the type by value. Laravel now returns an error that names the method and tells you how to fix it. A command, job, or workflow stops your application from starting, and a broadcast event fails when you dispatch it. -->
コマンド、ジョブ、ワークフロー、ブロードキャストイベントでは、`Aliases`、`JobOptions`、`BroadcastAs`などのオプションのメソッドを定義できます。以前のバージョンでは、これらのメソッドのシグネチャが正しくない場合や、ポインタレシーバを持つメソッドの型を値として登録した場合、一部のメソッドは無視されていました。Laravelは、メソッド名と修正方法を示すエラーを返すようになりました。コマンド、ジョブ、ワークフローの場合はアプリケーションの起動が停止し、ブロードキャストイベントの場合はディスパッチ時に失敗します。

<!-- A command that defines `WithTicks` must also define `LongRunning`. -->
`WithTicks`を定義するコマンドは、`LongRunning`も定義する必要があります。

<!-- To find these methods, run your application's tests and dispatch each broadcast event in a test. -->
これらのメソッドを見つけるには、アプリケーションのテストを実行し、各ブロードキャストイベントをテスト内でディスパッチしてください。

<!-- #### `laravel.BuildServices` stores pointers as they are -->
#### `laravel.BuildServices` stores pointers as they are

<!-- New applications return a `Services` value from `services.New`, and nothing changes for them. If your constructor returns a pointer or an interface, Laravel now stores it as returned instead of a pointer to it. Read it with the type the constructor returns. For example, change `laravel.ServicesOf[**Services](ctx)` to `laravel.ServicesOf[*Services](ctx)`. -->
新しいアプリケーションでは`services.New`から`Services`の値を返すため、変更はありません。コンストラクタがポインタまたはインターフェースを返す場合、Laravelはその値へのポインタではなく、返された値をそのまま保存するようになりました。コンストラクタが返す型で読み取ってください。たとえば、`laravel.ServicesOf[**Services](ctx)`を`laravel.ServicesOf[*Services](ctx)`に変更します。

<!-- **What to search for:** `laravel.BuildServices(` and `laravel.ServicesOf[`. -->
**検索対象:** `laravel.BuildServices(`と`laravel.ServicesOf[`。

<!-- #### Two structs can't be compared with `==` -->
#### Two structs can't be compared with `==`

<!-- `ai.StreamChunk` and `mail.QueuedEmail` now hold slices, so code that compares two of them with `==` or uses one as a map key no longer compiles. Compare the fields you need instead. -->
`ai.StreamChunk`と`mail.QueuedEmail`はスライスを保持するようになったため、それらを`==`で比較したり、mapのキーとして使用したりするコードはコンパイルできなくなりました。代わりに必要なフィールドを比較してください。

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
- **ログインのレート制限。** `auth.Attempt`と`auth.Validate`は、ログインとクライアントネットワークの組み合わせごとに、ログイン試行を[five attempts per minute](authentication.md#throttling-login-attempts)許可するようになりました。`rate.Attempt`を使って自分で試行回数を数えている場合は、そのコードを削除してください。別の回数を許可するには、`auth.AttemptThrottled`を呼び出します。ログインがレート制限されると、JSONクライアントには`422`ではなく`429`のレスポンスが返されるようになりました。
- **スキップされたユニークジョブ。** すでに待機中または実行中の[unique job](queues.md#unique-jobs)をディスパッチすると、空の`queue.JobID`が返されるようになりました。IDを保存する場合は、まず`""`かどうかを確認してください。
- **MySQLとMariaDBでのアップサート。** [`Upsert`](queries.md#upserts)に渡された行が、指定したカラム以外のユニークインデックスで既存の行と競合する場合、アップサートは一意制約違反で失敗するようになりました。以前のバージョンでは、もう一方の行が更新されていました。
- **リレーションフィルタの制限。** `HasWhere`、`DoesntHaveWhere`、`HasCountWhere`、`WithRequiredWhere`、または`WithCountWhere`に渡す関数内の`Limit`または`Offset`は、各親の関連する行に適用されるようになりました。以前のバージョンでは、すべての親に対してまとめて一度だけ適用されていたため、これらのクエリでは結果が変わる可能性があります。
- **ルートの制約。** 値がルートの`Where`制約に一致しない場合、Laravelは`404`を返す前に、他のルート、公開ファイル、フォールバックを試すようになりました。
- **エンコードされたスラッシュ。** `r.Is`は、ルーティングと同様に、`%2F`をパスセグメントの一部として扱うようになりました。CSRF保護から除外するパスとCORSで許可するパスにも同じルールが適用されます。
- **ワークフローURL。** `workflow.Expires`にゼロまたは負の期間を指定すると、すでに有効期限が切れたURLが作成されるようになりました。以前のバージョンでは、有効期限のないURLが作成されていました。有効期限のないURLを作成するには、このオプションを省略してください。
- **マルチパートボディ。** `Limits.Uploads`は、Laravelがリクエストをフォームとして読み取る場合にのみ適用されるようになりました。ハンドラがマルチパートボディを自分で読み取る場合は、`Limits.Body`が適用されます。
- **大きな数値。** `big.Int`、`big.Rat`、`big.Float`型のリクエストフィールドは、最大1,000桁の有効数字を受け付けます。
- **繁体字中国語。** `zh`は簡体字中国語であるため、言語が`zh_TW`または`zh_HK`の訪問者には、`lang/zh.json`の翻訳が表示されなくなりました。これらの訪問者向けにアプリケーションを翻訳するには、`lang/zh_Hant.json`を追加してください。

---

<a name="v0-5-0"></a>
<!-- ## v0.5.0 -->
## v0.5.0

<a name="mailables-and-notifications-receive-the-context"></a>
<!-- ### Mailables and notifications receive the context -->
### Mailables and notifications receive the context

<!-- A mailable's `Build` method and a notification's `Messages` method now take a `context.Context` first, so they can [translate their text](localization.md#queued-jobs-and-emails) and build URLs. Add the argument to each one: -->
Mailableの`Build`メソッドと通知の`Messages`メソッドは、テキストを翻訳し（[translate their text](localization.md#queued-jobs-and-emails)）、URLを構築できるよう、最初の引数として`context.Context`を受け取るようになりました。それぞれに引数を追加してください:

<!--
| Before | After |
| --- | --- |
| `func (m OrderShipped) Build() mail.Message` | `func (m OrderShipped) Build(ctx context.Context) mail.Message` |
| `func (n InvoicePaid) Messages(user *models.User) (notification.Messages, error)` | `func (n InvoicePaid) Messages(ctx context.Context, user *models.User) (notification.Messages, error)` |
-->
| 変更前 | 変更後 |
| --- | --- |
| `func (m OrderShipped) Build() mail.Message` | `func (m OrderShipped) Build(ctx context.Context) mail.Message` |
| `func (n InvoicePaid) Messages(user *models.User) (notification.Messages, error)` | `func (n InvoicePaid) Messages(ctx context.Context, user *models.User) (notification.Messages, error)` |

<!-- If a test calls `Build` or `Messages` itself, pass `client.Context()`. -->
テストで`Build`または`Messages`を直接呼び出す場合は、`client.Context()`を渡してください。

<!-- ### `Input.Mismatches` takes the context -->
### `Input.Mismatches` takes the context

<!-- If you call `Mismatches` on a `validation.Input` yourself, pass the context whose language the messages should use: `input.Mismatches(ctx)`. -->
`validation.Input`で`Mismatches`を直接呼び出す場合は、メッセージに使用する言語のコンテキストを渡してください: `input.Mismatches(ctx)`。

<a name="v0-5-0-behavioral-changes"></a>
<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **Lost database connections.** If the connection drops while a query runs, Laravel reconnects and runs the query once more. This includes writes, but not queries inside a transaction. If the database committed a write before the connection dropped, the retry can apply it twice. Protect writes that must not repeat, such as creating an order, with a unique index.
- **IPv6 rate limits.** Guest limits and login throttling now count every address in an IPv6 `/64` network together. IPv4 limits still apply per address. If you build your own rate limit keys from the client's IP address, use `r.IPNetwork()` to get the same behavior.
-->
- **データベース接続の切断。** クエリの実行中に接続が切断されると、Laravelは再接続してクエリをもう一度実行します。これには書き込みも含まれますが、トランザクション内のクエリは含まれません。接続が切断される前にデータベースが書き込みをコミットしていた場合、再試行によって書き込みが二重に適用される可能性があります。注文の作成など、繰り返してはならない書き込みは、一意のインデックスで保護してください。
- **IPv6のレート制限。** ゲストの制限とログインのスロットリングでは、IPv6の`/64`ネットワーク内のすべてのアドレスがまとめてカウントされるようになりました。IPv4の制限は引き続きアドレスごとに適用されます。クライアントのIPアドレスから独自のレート制限キーを作成する場合は、同じ動作になるように`r.IPNetwork()`を使用してください。

---

<a name="v0-4-0"></a>
<!-- ## v0.4.0 -->
## v0.4.0

<!-- ### Renamed relationship methods and functions -->
### Renamed relationship methods and functions

<!-- The [relationship methods](model-relationships.md#filtering-by-related-models) that accept a query callback now end in `Where`. Rename these calls without changing their arguments. The callback still accepts the same builder, so you can keep any ordering and limits on eager loads. -->
クエリのコールバックを受け取る[relationship methods](model-relationships.md#filtering-by-related-models)は、末尾が`Where`になりました。引数を変更せずに、これらの呼び出しの名前を変更してください。コールバックは引き続き同じビルダを受け取るため、Eager Loadingの並び順や件数制限はそのまま維持できます。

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
| 変更前の名前 | 変更後の名前 |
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
リダイレクトレスポンスの`WithQuery`とモデルクエリの`WhereDoesntHaveRelation`は変更しないでください。

<!-- If you already chain `Has("posts").With("posts")`, you may replace both calls with `WithRequired("posts")`. When both queries use the same filter, `HasWhere("posts", published).WithWhere("posts", published)` becomes [`WithRequiredWhere("posts", published)`](model-relationships.md#constraining-eager-loads). -->
すでに`Has("posts").With("posts")`をチェーンしている場合は、両方の呼び出しを`WithRequired("posts")`に置き換えることができます。両方のクエリで同じフィルタを使用している場合、`HasWhere("posts", published).WithWhere("posts", published)`は[`WithRequiredWhere("posts", published)`](model-relationships.md#constraining-eager-loads)になります。

<!-- ### Move relationship names to the end -->
### Move relationship names to the end

<!-- Move the relationship name to the last argument in these [model](model-relationships.md#creating-related-models) and [factory](factories.md#factory-relationships) calls. If exactly one compatible relationship matches the model type, you may omit the name. If several match, Laravel panics and lists the choices. -->
これらの[model](model-relationships.md#creating-related-models)と[factory](factories.md#factory-relationships)の呼び出しでは、リレーション名を最後の引数に移動してください。モデルの型に一致する互換性のあるリレーションがちょうど1つの場合、名前を省略できます。複数が一致する場合、Laravelはパニックを起こし、選択肢を一覧表示します。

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
| 変更前の呼び出し | 明示的な名前 | 推論された名前 |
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
インターフェースと明示的な関数型では、名前を末尾に移動し、その型を `string` から `...string` に変更してください。クエリビルダの `Has("posts")` は変更されていません。

<a name="attaching-and-detaching-models"></a>
<!-- ### Attaching and detaching models -->
### Attaching and detaching models

<!-- When you pass models or pointers to [attach or detach](model-relationships.md#attaching-and-syncing-join-rows), omit the name if only one join-table relationship matches. For IDs, UUIDs, or multiple matching relationships, use the named form: -->
モデルまたはポインタを [attach or detach](model-relationships.md#attaching-and-syncing-join-rows) に渡す場合、一致する中間テーブルのリレーションが1つだけであれば、名前を省略してください。IDs、UUID、または一致するリレーションが複数ある場合は、名前を指定する形式を使用してください：

<!--
| Before | With a name | With models alone |
| --- | --- | --- |
| `model.Attach(r, &post, "tags", tag)` | `model.AttachTo(r, &post, "tags", tag)` | `model.Attach(r, &post, tag)` |
| `model.Detach(r, &post, "tags", tag)` | `model.DetachFrom(r, &post, "tags", tag)` | `model.Detach(r, &post, tag)` |
| `posts.Attach("tags", tags...)` | `posts.AttachTo("tags", tags...)` | `posts.Attach(tags...)` |
-->
| 変更前 | 名前を指定 | モデルのみ |
| --- | --- | --- |
| `model.Attach(r, &post, "tags", tag)` | `model.AttachTo(r, &post, "tags", tag)` | `model.Attach(r, &post, tag)` |
| `model.Detach(r, &post, "tags", tag)` | `model.DetachFrom(r, &post, "tags", tag)` | `model.Detach(r, &post, tag)` |
| `posts.Attach("tags", tags...)` | `posts.AttachTo("tags", tags...)` | `posts.Attach(tags...)` |

<!-- Check calls with string IDs even if your code compiles. `model.Attach(r, &post, "tags", "abc")` now treats both strings as related values and panics before writing. Use `model.AttachTo(r, &post, "tags", "abc")` instead. -->
コードがコンパイルされる場合でも、文字列の IDs を使用する呼び出しを確認してください。`model.Attach(r, &post, "tags", "abc")` は両方の文字列を関連する値として扱い、書き込み前にパニックを発生させるようになりました。代わりに `model.AttachTo(r, &post, "tags", "abc")` を使用してください。

<!-- If you already use `AttachMissing` on the development branch, use `model.AttachMissing(r, &post, tags...)` or `model.AttachMissingTo(r, &post, "tags", ids...)`. Move the name to the end in `model.AttachMissingWith(r, &post, links, "tags")`. -->
開発ブランチですでに `AttachMissing` を使用している場合は、`model.AttachMissing(r, &post, tags...)` または `model.AttachMissingTo(r, &post, "tags", ids...)` を使用してください。`model.AttachMissingWith(r, &post, links, "tags")` では名前を最後に移動してください。

<!-- Move the name to the end in `model.AttachWith(r, &post, links, "tags")`, `posts.AttachWith(links, "tags")`, and `model.UpdateJoinRow(r, &post, tag.ID, values, "tags")`. You may omit it when the map keys or the argument to `UpdateJoinRow` are models that identify one relationship. `Sync`, `SyncWith`, and `Toggle` still take the name first. -->
`model.AttachWith(r, &post, links, "tags")`、`posts.AttachWith(links, "tags")`、`model.UpdateJoinRow(r, &post, tag.ID, values, "tags")` では名前を最後に移動してください。マップのキーまたは `UpdateJoinRow` の引数が、1つのリレーションを特定するモデルである場合は、名前を省略できます。`Sync`、`SyncWith`、`Toggle` では引き続き名前を最初に指定します。

<!-- ### Optional column, relationship, and route parameter names -->
### Optional column, relationship, and route parameter names

<!-- Existing calls to `Latest`, `Oldest`, and `FromRoute` still work. If you declare these methods in an interface or store them in a variable with an explicit function type, change the final `string` parameter to `...string`. The same applies to `model.FromRoute` and `model.Related`. -->
`Latest`、`Oldest`、`FromRoute` の既存の呼び出しは引き続き動作します。これらのメソッドをインターフェースで宣言している場合や、明示的な関数型を持つ変数に格納している場合は、最後の `string` パラメータを `...string` に変更してください。`model.FromRoute` と `model.Related` にも同じことが当てはまります。

<!-- If `User` has only one relationship to `Post`, you may shorten `model.Related[Post](&user, "posts")` to [`model.Related[Post](&user)`](model-relationships.md#querying-related-models). If several relationships match, keep the name. -->
`User` から `Post` へのリレーションが1つしかない場合は、`model.Related[Post](&user, "posts")` を [`model.Related[Post](&user)`](model-relationships.md#querying-related-models) に短縮できます。複数のリレーションが一致する場合は、名前を残してください。

<!-- ### Optional environment defaults -->
### Optional environment defaults

<!-- Existing calls to `env.String`, `env.Int`, and `env.Bool` still work. You may [omit the fallback](configuration.md#reading-environment-variables) when you want `""`, `0`, or `false`. If you declare these methods in an interface or use an explicit function type, make the fallback variadic. For example, change `String(string, string) string` to `String(string, ...string) string`. -->
`env.String`、`env.Int`、`env.Bool` の既存の呼び出しは引き続き動作します。`""`、`0`、`false` が必要な場合は、[omit the fallback](configuration.md#reading-environment-variables) できます。これらのメソッドをインターフェースで宣言している場合や、明示的な関数型を使用している場合は、フォールバックを可変長引数にしてください。たとえば、`String(string, string) string` を `String(string, ...string) string` に変更してください。

<!-- ### Renamed validation method -->
### Renamed validation method

<!-- Replace `r.ValidateInInto(bag, &form, rules...)` with `r.ValidateIntoBag(bag, &form, rules...)`. The arguments and behavior are unchanged. -->
`r.ValidateInInto(bag, &form, rules...)` を `r.ValidateIntoBag(bag, &form, rules...)` に置き換えてください。引数と動作に変更はありません。

<!-- ### Renamed request cleanup method -->
### Renamed request cleanup method

<!-- Replace `r.OnFinish(fn)` with [`r.AfterResponse(fn)`](context.md#running-work-after-the-response) for quick cleanup that runs after the HTTP response is flushed. Use [`laravel.OnFinish`](context.md#finish-callbacks) or `laravel.OnFinishFor` when you need a context-aware finish callback that runs before the response is sent or across commands, jobs, and scheduled tasks. -->
HTTP レスポンスがフラッシュされた後に実行される簡単なクリーンアップには、`r.OnFinish(fn)` を [`r.AfterResponse(fn)`](context.md#running-work-after-the-response) に置き換えてください。レスポンスが送信される前、またはコマンド、ジョブ、スケジュールされたタスク全体で実行される、コンテキストを考慮した終了コールバックが必要な場合は、[`laravel.OnFinish`](context.md#finish-callbacks) または `laravel.OnFinishFor` を使用してください。

<a name="v0-4-0-behavioral-changes"></a>
<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<a name="tracking-loaded-relationships"></a>
<!-- #### Embed `model.Model` to track loaded relationships -->
#### Embed `model.Model` to track loaded relationships

<!-- Embed `model.Model` by value in each model in `models/`, including `models.User`. You may upgrade one model at a time. Plain structs keep their previous behavior, and no database migration is required. -->
`models.User`を含む`models/`内の各モデルに、`model.Model`を値として埋め込みます。モデルは一度に1つずつアップグレードできます。通常の構造体は従来どおりに動作し、データベースのマイグレーションは不要です。

<!-- For example, add the `go.laravel.com/model` import and the embedded field to `models/post.go`. Keep your existing columns, relationships, and tags: -->
例えば、`go.laravel.com/model`のインポートと埋め込みフィールドを`models/post.go`に追加します。既存のカラム、リレーション、タグはそのままにします。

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
位置を指定してモデルを構築している場合は、埋め込みを追加する前に名前付きフィールドに切り替えます。例えば、`Post{1, nil, nil}`を`Post{ID: 1}`に置き換えます。

<!-- **What to search for:** `LoadMissing`, `LoadManyMissing`, `Refresh`, `model.Is`, and tests that assert which relationships appear in JSON or Inertia responses. -->
**検索対象:** `LoadMissing`、`LoadManyMissing`、`Refresh`、`model.Is`、およびJSONまたはInertiaのレスポンスにどのリレーションが含まれるかを検証するテスト。

<!--
- If you check `post.Editor == nil` to decide whether to load the editor, use [`!post.RelationLoaded("editor")`](model-relationships.md#checking-whether-a-relationship-is-loaded) instead. A nil `post.Editor` can also mean the query found no editor.
- `LoadMissing` and `LoadManyMissing` skip relationships that returned no match, even after you change the foreign key. If you relied on a second query, use `Load` or `LoadMany` instead. `Refresh` now queries those relationships again when it reloads the model.
- With `json:"editor,omitzero"`, `web.JSON` and Inertia still omit an unloaded editor but now send `"editor": null` when no editor matched. Update clients to accept `null`. Go's `json.Marshal` still omits both nil values.
- [`model.Is`](models.md#comparing-models) now compares connections as well as primary keys. If a test compares a database record with `Post{ID: 1}`, compare the IDs directly or fetch both models from the same connection.
-->
- editorを読み込むかどうかの判断に`post.Editor == nil`を確認している場合は、代わりに[`!post.RelationLoaded("editor")`](model-relationships.md#checking-whether-a-relationship-is-loaded)を使用します。`post.Editor`がnilの場合、クエリでeditorが見つからなかったことを意味する場合もあります。
- `LoadMissing`と`LoadManyMissing`は、外部キーを変更した後でも、一致するものがなかったリレーションをスキップします。2回目のクエリに依存していた場合は、代わりに`Load`または`LoadMany`を使用します。`Refresh`はモデルを再読み込みする際に、それらのリレーションを再度クエリするようになりました。
- `json:"editor,omitzero"`を使用した場合、`web.JSON`とInertiaは引き続き未読み込みのeditorを省略しますが、一致するeditorがなかった場合は`"editor": null`を送信するようになりました。`null`を受け入れるようにクライアントを更新してください。Goの`json.Marshal`は引き続き両方のnil値を省略します。
- [`model.Is`](models.md#comparing-models)は主キーに加えて接続も比較するようになりました。テストでデータベースのレコードと`Post{ID: 1}`を比較している場合は、IDを直接比較するか、両方のモデルを同じ接続から取得してください。

---

<a name="v0-3-0"></a>
<!-- ## v0.3.0 -->
## v0.3.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### CSRF token mismatches return `403` with `middleware.ErrCSRFTokenMismatch` -->
#### CSRF token mismatches return `403` with `middleware.ErrCSRFTokenMismatch`

<!-- `middleware.ValidateCSRFToken` now rejects missing or mismatched CSRF tokens with `403 Forbidden`, `middleware.ErrCSRFTokenMismatch`, and an `X-CSRF-Error: token-mismatch` response header instead of the non-standard `419 Page Expired` status code. The built-in `419` "Page Expired" reason phrase override has also been removed because IETF `draft-ietf-httpbis-pre-denied` assigns `419` to `Purpose Declined`. -->
`middleware.ValidateCSRFToken`は、CSRFトークンが存在しないか一致しない場合、非標準のステータスコード`419 Page Expired`ではなく、`403 Forbidden`、`middleware.ErrCSRFTokenMismatch`、および`X-CSRF-Error: token-mismatch`レスポンスヘッダを返してリクエストを拒否するようになりました。また、IETFの`draft-ietf-httpbis-pre-denied`では`419`が`Purpose Declined`に割り当てられているため、組み込みの`419`「Page Expired」理由フレーズのオーバーライドも削除されました。

<!-- **What to search for:** `419` and `Page Expired` across `bootstrap/`, `handlers/`, and `tests/`. -->
**検索対象:** `bootstrap/`、`handlers/`、`tests/`内の`419`と`Page Expired`。

<!-- If you handle expired Inertia forms in `bootstrap/app.go`, match `middleware.ErrCSRFTokenMismatch` with `errors.Is` in `Errors.Render` (or `Errors.Respond`) instead of checking `res.Status == 419` so other `403` responses, such as authorization denials, are not redirected: -->
`bootstrap/app.go`で期限切れのInertiaフォームを処理している場合は、`res.Status == 419`を確認する代わりに、`Errors.Render`（または`Errors.Respond`）内で`errors.Is`を使って`middleware.ErrCSRFTokenMismatch`に一致するかを確認してください。これにより、認可の拒否など、他の`403`レスポンスがリダイレクトされなくなります。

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
`status === 419`を確認していたフロントエンドコード（Inertiaの`httpException`リスナや`fetch`ハンドラなど）では、代わりに`X-CSRF-Error`レスポンスヘッダ（`headers["x-csrf-error"] === "token-mismatch"`）を確認してください。

---

<!-- #### Maintenance mode has been removed -->
#### Maintenance mode has been removed

<!-- Laravel no longer has a maintenance mode. The `down` and `up` commands, `laravel.IsDownForMaintenance`, and `middleware.PreventRequestsDuringMaintenance` have been removed, and the default global middleware no longer reads the down file on every request. -->
Laravelのメンテナンスモードは廃止されました。`down`および`up`コマンド、`laravel.IsDownForMaintenance`、`middleware.PreventRequestsDuringMaintenance`が削除され、デフォルトのグローバルミドルウェアはリクエストごとにdownファイルを読み取らなくなりました。

<!-- **What to search for:** `IsDownForMaintenance`, `PreventRequestsDuringMaintenance`, and `down` or `up` commands in deploy scripts and CI. -->
**検索対象:** `IsDownForMaintenance`、`PreventRequestsDuringMaintenance`、およびデプロイスクリプトとCI内の`down`または`up`コマンド。

<!-- Remove `middleware.PreventRequestsDuringMaintenance{}` if you listed it in your own middleware stack, and remove `down` and `up` from your deploy scripts. To take an application offline during a deploy, use your load balancer or hosting platform instead. -->
独自のミドルウェアスタックに`middleware.PreventRequestsDuringMaintenance{}`を登録している場合は削除し、デプロイスクリプトから`down`と`up`を削除してください。デプロイ中にアプリケーションをオフラインにするには、代わりにロードバランサまたはホスティングプラットフォームを使用してください。

---

<!-- #### Your user type implements `auth.Authenticatable` -->
#### Your user type implements `auth.Authenticatable`

<!-- Authentication no longer reads your user type's `ID`, `Password`, `RememberToken`, `Email`, and `EmailVerifiedAt` fields by name. Your user type implements `auth.Authenticatable` instead, and `auth.MustVerifyEmail` if it uses [email verification](verification.md). The compiler now checks these methods wherever authentication logs a user in, so a user type that lacks one stops the build rather than panicking at the first login. `auth.RequireVerifiedEmail` is the exception: it checks for `auth.MustVerifyEmail` when a logged-in user reaches it, and panics if the type lacks it. -->
認証処理では、ユーザー型の`ID`、`Password`、`RememberToken`、`Email`、`EmailVerifiedAt`フィールドを名前で読み取らなくなりました。代わりに、ユーザー型は`auth.Authenticatable`を実装し、[email verification](verification.md)を使用する場合は`auth.MustVerifyEmail`も実装します。コンパイラは、認証処理でユーザーをログインさせるすべての箇所でこれらのメソッドをチェックするようになりました。そのため、いずれかのメソッドがないユーザー型では、最初のログイン時にパニックになるのではなく、ビルドが停止します。`auth.RequireVerifiedEmail`は例外です。ログイン済みのユーザーがそこに到達したときに`auth.MustVerifyEmail`をチェックし、型にそれがなければパニックになります。

<!-- **What to search for:** the user type passed to `auth.Session`, `auth.ModelUsers`, and `laravel.Users`, usually `models.User`. -->
**検索対象:** `auth.Session`、`auth.ModelUsers`、`laravel.Users`に渡されるユーザー型。通常は`models.User`です。

<!-- Add these methods to `models/user.go`, and import `strconv`: -->
`models/user.go`に次のメソッドを追加し、`strconv`をインポートします。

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
アプリケーションでメールアドレスの確認を使用している場合は、`User`に`auth.MustVerifyEmail`も実装します。

```go
func (u User) HasVerifiedEmail() bool {
	return u.EmailVerifiedAt != nil
}

func (u User) EmailForVerification() string {
	return u.Email
}
```

<!-- Keep the value receivers. A pointer receiver doesn't satisfy the interface. If your `Password` is a `*string`, as it is for [social login](social-login.md), return `""` when it's nil. -->
値レシーバをそのまま使用してください。ポインタレシーバはインターフェースを満たしません。[social login](social-login.md)の場合のように`Password`が`*string`である場合は、nilのときに`""`を返します。

<!-- `AuthIdentifier` must return the same text for an ID as before, `fmt.Sprint` of the `ID` field, or existing sessions and remember cookies stop matching their users. `strconv.FormatInt` gives that text for an `int64` ID. -->
`AuthIdentifier`は、IDに対して従来と同じテキスト、つまり`ID`フィールドの`fmt.Sprint`を返す必要があります。そうしないと、既存のセッションとログイン状態を記憶するCookieがユーザーと一致しなくなります。`strconv.FormatInt`は、`int64`のIDに対してそのテキストを返します。

<!-- Laravel also no longer recognizes an `EmailVerified` bool field, or an `EmailVerifiedAt` of type `time.Time` or `sql.NullTime`. Whatever your fields are, `HasVerifiedEmail` now decides. -->
Laravelは、`EmailVerified`というboolフィールドや、`time.Time`型または`sql.NullTime`型の`EmailVerifiedAt`も認識しなくなりました。フィールドがどのようなものであっても、現在は`HasVerifiedEmail`が判定します。

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **Fallbacks handle only `GET` and `HEAD`.** Any other request to an unknown path, such as a form posted to a page that doesn't exist, now gets a `404` without running the fallback or its middleware, so it no longer gets a `403` from `ValidateCSRFToken`. Under the API prefix, that `404` is JSON. If a fallback must accept other methods, such as one that forwards requests to another application, register it with `route.Any("/{path...}", ..)` instead.
- **Mounted storage disks are regular routes.** `route:list` now shows each mounted local disk as `GET|HEAD|PUT /storage/{path...}` instead of an `ANY` fallback. The route names, such as `storage.public`, don't change.
- **Generated ULIDs are now lowercase.** `str.ULID`, `factory.Faker.ULID`, and auto-generated `db:",ulid"` model keys now produce lowercase ULIDs such as `01arz3ndektsv4rrffq69g5fav` instead of uppercase. Existing uppercase keys still pass `routing.ULID` and `rule.ULID`, and they still match `model.Find`, `model.FromRoute`, and `WhereEq` when queried with their stored uppercase string. Update any tests or regular expressions that expect uppercase ULIDs. Existing rows remain uppercase while new rows are lowercase. On PostgreSQL and SQLite, text comparisons and sorting are case-sensitive, so a lowercased lookup doesn't match an uppercase row. To make all keys lowercase, run a migration that lowercases both the keys and the columns that reference them, such as `UPDATE posts SET id = lower(id)` and `UPDATE comments SET post_id = lower(post_id)`. Where a foreign key constraint checks those columns, drop it before the updates and add it back after them.
- **Remove the CSRF workaround on the web fallback (optional).** If you added `.Without(middleware.ValidateCSRFToken{})` to the fallback in `routes/web.go`, remove it:
-->
- **フォールバックは`GET`と`HEAD`のみを処理します。** 存在しないページへのフォームの送信など、不明なパスへのその他のリクエストには、フォールバックやそのミドルウェアを実行せずに`404`が返されるようになりました。そのため、`ValidateCSRFToken`から`403`が返されることはなくなりました。APIプレフィックス配下では、その`404`はJSONです。リクエストを別のアプリケーションに転送するフォールバックなど、他のメソッドを受け付ける必要がある場合は、代わりに`route.Any("/{path...}", ..)`で登録してください。
- **マウントされたストレージディスクは通常のルートです。** `route:list`には、マウントされた各ローカルディスクが`ANY`フォールバックではなく`GET|HEAD|PUT /storage/{path...}`として表示されるようになりました。`storage.public`などのルート名は変わりません。
- **生成されるULIDは小文字になりました。** `str.ULID`、`factory.Faker.ULID`、自動生成される`db:",ulid"`モデルキーは、大文字ではなく`01arz3ndektsv4rrffq69g5fav`のような小文字のULIDを生成するようになりました。既存の大文字のキーは引き続き`routing.ULID`と`rule.ULID`をパスし、保存されている大文字の文字列でクエリした場合は、引き続き`model.Find`、`model.FromRoute`、`WhereEq`に一致します。大文字のULIDを想定しているテストや正規表現を更新してください。既存の行は大文字のままで、新しい行は小文字になります。PostgreSQLとSQLiteでは、テキストの比較とソートで大文字と小文字が区別されるため、小文字にした値での検索は大文字の行に一致しません。すべてのキーを小文字にするには、キーと、`UPDATE posts SET id = lower(id)`や`UPDATE comments SET post_id = lower(post_id)`などのキーを参照するカラムの両方を小文字にするマイグレーションを実行します。外部キー制約がそれらのカラムをチェックしている場合は、更新前に制約を削除し、更新後に再び追加してください。
- **WebフォールバックのCSRF回避策を削除します（任意）。** `routes/web.go`のフォールバックに`.Without(middleware.ValidateCSRFToken{})`を追加した場合は、削除してください。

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
`go.laravel.com/auth`の`auth.Ability[U]`と`auth.GuestAbility[U]`は、第1パラメータとして`ctx context.Context`を受け取るようになりました。`auth.Allows`と`auth.AuthorizeFor`も、第1引数として`ctx`を取ります。

<!-- **What to search for:** `auth.Ability`, `auth.GuestAbility`, `auth.Allows(`, `auth.AuthorizeFor(`. -->
**検索対象:** `auth.Ability`、`auth.GuestAbility`、`auth.Allows(`、`auth.AuthorizeFor(`。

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
ポリシーラッパー（`orAdmin`など）、テスト内でのアビリティの直接呼び出し（`policies.UpdatePost(&post)(t.Context(), &user)`）、および`.agents/skills/auth-and-authorization/SKILL.md`内のポリシースニペットを更新してください。

---

<!-- #### `channel.Private` and `channel.Presence` are typed to a user and reject guests automatically -->
#### `channel.Private` and `channel.Presence` are typed to a user and reject guests automatically

<!-- In `go.laravel.com/routing`, `channel.Private` and `channel.Presence` now accept callbacks that receive the authenticated user pointer (`*U`). Unauthenticated guests are rejected with `403 Forbidden` before the callback runs, so `user` is never `nil`. -->
`go.laravel.com/routing`では、`channel.Private`と`channel.Presence`が、認証済みユーザーのポインタ（`*U`）を受け取るコールバックを受け付けるようになりました。未認証のゲストはコールバックが実行される前に`403 Forbidden`で拒否されるため、`user`が`nil`になることはありません。

<!-- **What to search for:** `.Private(`, `.Presence(` in `routes/channels.go` and any packages calling `app.Channels`. -->
**検索対象:** `routes/channels.go`および`app.Channels`を呼び出すすべてのパッケージ内の`.Private(`、`.Presence(`。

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
チャネルが型付きユーザーモデルなしで認証する場合（たとえば、アプリケーションのユーザー型を知らない再利用可能なパッケージや、署名付きトークンの場合）は、`channel.PrivateRequest`または`channel.PresenceRequest`に切り替えてください。これらは`func(r *web.Request)`のシグネチャを維持し、ゲストのチェックをコールバックに委ねます。

---

<!-- #### Lazy `cache.Use`, `cache.Memo`, `cache.Lock`, and `cache.RestoreLock` -->
#### Lazy `cache.Use`, `cache.Memo`, `cache.Lock`, and `cache.RestoreLock`

<!-- In `go.laravel.com/cache`, store and lock selectors no longer take `ctx` up front, eliminating redundant context arguments: -->
`go.laravel.com/cache` では、ストアとロックのセレクターが最初に `ctx` を受け取らなくなり、冗長なコンテキスト引数が不要になりました:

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
**検索対象:** `cache.Named(`, `cache.Memo(`, `cache.Lock(`, `cache.RestoreLock(`, `s.UseCache(`。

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
`go.laravel.com/storage` では、`Disk.Metadata` が `Disk.Stat` に名前変更され、トップレベルのヘルパー `storage.Stat` と `storage.Build` が追加されました。

<!-- **What to search for:** `.Metadata(`, `storage.From(`, `storage.Build`. -->
**検索対象:** `.Metadata(`, `storage.From(`, `storage.Build`。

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
`go.laravel.com/db` では、`db.Writer(ctx)` が `*db.DB` の代わりに、接続のプライマリライターに紐づいた `context.Context` を返すようになりました（`db.Connection` および `db.Outside` と同様）。

<!-- **What to search for:** `db.Writer(`. -->
**検索対象:** `db.Writer(`。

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
`*db.DB` のライターハンドルが直接必要な場合は、`db.From(r).Writer()` を呼び出してください。

---

<!-- #### `redis.From` returns the default client; `redis.Manager` replaces the registry getter -->
#### `redis.From` returns the default client; `redis.Manager` replaces the registry getter

<!-- In `go.laravel.com/redis`, `redis.Default(ctx)` has been removed and `redis.From(ctx)` now returns the default `redis.Client`. Dynamic connection registration (`Add` and `Remove`) moved to `redis.Manager(ctx)`. -->
`go.laravel.com/redis`では、`redis.Default(ctx)`が削除され、`redis.From(ctx)`はデフォルトの`redis.Client`を返すようになりました。動的な接続登録（`Add`と`Remove`）は`redis.Manager(ctx)`に移動しました。

<!-- **What to search for:** `redis.Default(`, `redis.From(`. -->
**検索対象:** `redis.Default(`, `redis.From(`.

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
- **データベース接続のスティッキー設定のデフォルトは`true`です。** リードレプリカを持つデータベース接続に書き込みを行うリクエスト、コンソールコマンド、ジョブは、その作業単位の残りの処理で、自動的にプライマリから読み取るようになりました。アプリケーションが意図的に非スティッキーな読み取りに依存している場合は、`DB_STICKY=false`（または名前付きの`config.Connection`で`Sticky: config.NeverSticky`）を設定してください。
- **信頼済みプロキシの`"*"`は、直接呼び出してきたプロキシのみを信頼します。** `TRUSTED_PROXIES="*"`は、`X-Forwarded-For`内のすべてのホップではなく、直接の接続相手（`RemoteAddr`）のみを信頼するようになりました。アプリケーションが複数のプロキシの背後にある場合は、それらのIPアドレスまたはCIDRを明示的に設定してください。
- **`r.ValidateInto`、`r.ValidateInInto`、`r.QueryInto`でのインラインルール（任意）。** `rule.Field(...)`引数を`r.ValidateInto(&form, rules...)`、`r.ValidateInInto(bag, &form, rules...)`、`r.QueryInto(&q, rules...)`に直接渡せるようになり、ハンドラーで読み込んだ状態をバリデーションルールに渡す際に、非公開フィールドを持つ使い捨てのフォーム構造体を用意する必要がなくなりました。
