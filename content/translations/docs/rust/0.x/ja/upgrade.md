<!-- # Upgrade guide -->
# Upgrade guide

<!-- This guide records breaking API changes, default behavior changes, and notable migrations between releases of Laravel for Rust (`laravel-rust`). -->
このガイドでは、Laravel for Rust (`laravel-rust`) のリリース間における破壊的な API 変更、デフォルトの動作の変更、および主な移行事項を記録しています。

<!-- When upgrading across multiple versions, apply each version section between your previous version and your target version in order from oldest to newest. -->
複数のバージョンをまたいでアップグレードする場合は、以前のバージョンから対象バージョンまでの各バージョンのセクションを、古い順に適用してください。

---

<a name="v0-7-0"></a>
<!-- ## v0.7.0 -->
## v0.7.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### `config::app::App` has a new field -->
#### `config::app::App` has a new field

<!-- `laravel::config::app::App` now has an `asset_url` field of type `Option<String>`. If you build this struct with a literal that lists every field, add `asset_url: None`, or fill the fields you don't set with `..App::from_env(env)`. -->
`laravel::config::app::App`に、`Option<String>`型の`asset_url`フィールドが追加されました。すべてのフィールドを列挙するリテラルでこの構造体を構築している場合は、`asset_url: None`を追加するか、設定しないフィールドを`..App::from_env(env)`で補ってください。

<!-- **What to search for:** `App {` across `src/config/` and `tests/`. -->
**検索対象:** `src/config/`と`tests/`内の`App {`。

---

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **Asset URLs.** If your environment sets `ASSET_URL`, your pages now load their built Vite assets from that URL. Earlier versions ignored the variable at runtime. Before you deploy, upload `public/build` to [your CDN](templates.md#serving-assets-from-a-cdn), or remove `ASSET_URL`.
- **Files in AI conversations.** A stored conversation now keeps a reference to each file you attach from a storage disk or a local path, and reads the file again on later turns. If your application deletes those files after the first reply, keep them for as long as the [conversation](ai.md#conversations) may continue. Uploads are still saved with the message.
- **Files sent to OpenAI-compatible providers.** Laravel now sends PDFs, audio, and other files to these providers. Earlier versions left out everything except images without telling you. A file that isn't an image can't be attached by URL, so `Attachment::from_url` now returns an error for one. Attach the file's contents instead.
- **Web search domains.** OpenAI and xAI now follow the domains you allow or block on `web_search()`. Gemini can't filter by domain, so a request that includes a domain filter now fails instead of searching every site. Remove the filter from agents that use Gemini.
- **Null search filters.** Typesense can't filter by `null`, so those searches now return an error. Index a boolean field, such as `has_author`, and filter by it instead. Meilisearch still supports `is_null` and `is_not_null`, but returns an error when you compare a range or a list with `null`.
- **Workflow recovery.** `workflow:recover` now waits until a run is 15 minutes overdue before it queues the run again, so it doesn't repeat jobs that are still in a busy queue. If you run the command by hand after you clear a queue, run it again after 15 minutes.
- **SQS region.** If your environment already sets `SQS_REGION`, the `sqs` connection now uses it instead of `AWS_DEFAULT_REGION`.
- **Agent skills.** New applications now come with updated agent skills. The authentication skill covers two-factor authentication, personal access tokens, and password confirmation. Upgrading the framework doesn't change the skills in your repository, so ask your coding agent to update them:

    ```text
    Update the skills in .agents/skills to match https://github.com/laravel/rust/tree/v0.7.0/.agents/skills. Keep any changes and skills we added ourselves, and add any new skills to the Skills section of AGENTS.md.
    ```
-->
- **アセットのURL。** 環境で`ASSET_URL`が設定されている場合、ページはビルド済みのViteアセットをそのURLから読み込むようになりました。以前のバージョンでは、実行時にこの変数は無視されていました。デプロイ前に`public/build`を[your CDN](templates.md#serving-assets-from-a-cdn)にアップロードするか、`ASSET_URL`を削除してください。
- **AI会話内のファイル。** 保存された会話は、ストレージディスクまたはローカルパスから添付した各ファイルへの参照を保持し、後続のターンでそのファイルを再度読み込むようになりました。アプリケーションが最初の応答後にそれらのファイルを削除する場合は、[conversation](ai.md#conversations)が続く可能性がある間はファイルを保持してください。アップロードされたファイルは引き続きメッセージとともに保存されます。
- **OpenAI互換プロバイダに送信されるファイル。** Laravelは、PDF、音声、その他のファイルをこれらのプロバイダに送信するようになりました。以前のバージョンでは、画像以外のすべてのファイルが通知なしに除外されていました。画像以外のファイルはURLで添付できないため、そのようなファイルに対して`Attachment::from_url`はエラーを返すようになりました。代わりにファイルの内容を添付してください。
- **Web検索のドメイン。** OpenAIとxAIは、`web_search()`で許可またはブロックしたドメインに従うようになりました。Geminiはドメインでフィルタリングできないため、ドメインフィルタを含むリクエストは、すべてのサイトを検索する代わりに失敗するようになりました。Geminiを使用するエージェントからフィルタを削除してください。
- **Null検索フィルタ。** Typesenseは`null`でフィルタリングできないため、そのような検索はエラーを返すようになりました。代わりに`has_author`のような真偽値フィールドをインデックスに登録し、そのフィールドでフィルタリングしてください。Meilisearchは引き続き`is_null`と`is_not_null`をサポートしますが、範囲またはリストを`null`と比較するとエラーを返します。
- **ワークフローの復旧。** `workflow:recover`は、実行予定時刻から15分経過するまで待ってからその実行を再びキューに入れるようになりました。これにより、混雑したキューで待機中のジョブが繰り返されるのを防ぎます。キューをクリアした後に手動でコマンドを実行する場合は、15分後にもう一度実行してください。
- **SQSリージョン。** 環境ですでに`SQS_REGION`が設定されている場合、`sqs`接続は`AWS_DEFAULT_REGION`の代わりにその値を使用するようになりました。
- **エージェントスキル。** 新しいアプリケーションには、更新されたエージェントスキルが付属するようになりました。認証スキルは、二要素認証、パーソナルアクセストークン、パスワード確認を対象としています。フレームワークをアップグレードしてもリポジトリ内のスキルは変更されないため、コーディングエージェントに更新を依頼してください。

    ```text
    Update the skills in .agents/skills to match https://github.com/laravel/rust/tree/v0.7.0/.agents/skills. Keep any changes and skills we added ourselves, and add any new skills to the Skills section of AGENTS.md.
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
Laravelでは、英語の複数形と単数形の生成ルールが新しくなりました。ほとんどの名前は変わりませんが、一部のモデルはデフォルトで別のテーブルから読み取るようになり、一部の[resource routes](routing.md#resource-routes)ではパラメータ名が変わります。コードは引き続きコンパイルできるため、デプロイする前にこれらの名前を確認してください。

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
これらは例です。名前が不可算名詞や不規則な名詞である他のモデルも確認してください。テーブル名が変更された場合は、モデルで名前を指定して既存のテーブルを維持します：

```rust
#[model(table = "feedbacks")]
pub struct Feedback {
    pub id: i64,
    pub message: String,
}
```

<!-- The `constrained` method in migrations follows the same rules. If a migration calls `table.foreign_id("feedback_id").constrained()`, name the table with `table.foreign_id("feedback_id").references("feedbacks")` instead. The `plural` and `singular` string helpers also return the new spellings. -->
マイグレーションの`constrained`メソッドも同じルールに従います。マイグレーションで`table.foreign_id("feedback_id").constrained()`を呼び出している場合は、代わりに`table.foreign_id("feedback_id").references("feedbacks")`でテーブル名を指定してください。`plural`と`singular`の文字列ヘルパも新しい表記を返します。

<!-- **What to search for:** `#[model]` structs without a `table` option, `.constrained()`, `resource!`, `.plural()`, and `.singular()` across `src/` and `database/`. -->
**検索対象：** `src/`と`database/`全体にある、`table`オプションのない`#[model]`構造体、`.constrained()`、`resource!`、`.plural()`、`.singular()`。

<!-- #### `isolation_lock_expires_at` is now `isolated_for` -->
#### `isolation_lock_expires_at` is now `isolated_for`

<!-- If a command struct defines `isolation_lock_expires_at` to choose when its [isolation lock](console.md#isolatable-commands) expires, rename the method to `isolated_for`. Its return type hasn't changed. Laravel ignores a method with the old name, so the lock would expire after the default of one hour. -->
コマンド構造体が[isolation lock](console.md#isolatable-commands)の有効期限を決めるために`isolation_lock_expires_at`を定義している場合は、メソッド名を`isolated_for`に変更してください。戻り値の型は変更されていません。Laravelは古い名前のメソッドを無視するため、ロックはデフォルトの1時間後に期限切れになります。

<!-- **What to search for:** `isolation_lock_expires_at` across `src/`. -->
**検索対象：** `src/`全体にある`isolation_lock_expires_at`。

<!-- #### `RelationCount` is now `RelationAggregate<u64>` -->
#### `RelationCount` is now `RelationAggregate<u64>`

<!-- `User::posts.count()` and `count_where` now return `laravel::model::RelationAggregate<u64>` instead of `laravel::model::RelationCount`. Calls such as `User::posts.count().ge(3)` don't change. If you name the type, such as in a function signature, replace it. -->
`User::posts.count()`と`count_where`は、`laravel::model::RelationCount`ではなく`laravel::model::RelationAggregate<u64>`を返すようになりました。`User::posts.count().ge(3)`のような呼び出しに変更はありません。関数シグネチャなどで型を指定している場合は、置き換えてください。

<!-- **What to search for:** `RelationCount` across `src/`. -->
**検索対象：** `src/`全体にある`RelationCount`。

<!-- #### Configuration structs have new fields -->
#### Configuration structs have new fields

<!-- A struct literal that lists every field of these types no longer compiles. Add the new fields, or fill the fields you don't set from `from_env`, as in `..S3Disk::from_env(env)`: -->
これらの型のすべてのフィールドを列挙する構造体リテラルは、コンパイルできなくなりました。新しいフィールドを追加するか、`..S3Disk::from_env(env)`のように、設定しないフィールドを`from_env`から補完してください：

<!--
| Type | New fields |
| --- | --- |
| `laravel::config::filesystems::S3Disk` | `server_side_encryption`, `kms_key_id`, `bucket_key_enabled`, `storage_class` |
| `laravel::config::mail::Mail` | `tries`, `backoff` |
| `laravel::config::ai::Anthropic` | `headers` |
| `laravel::config::cloud::Cloud` | `error_monitoring`, `command_uuid` |
-->
| 型 | 新しいフィールド |
| --- | --- |
| `laravel::config::filesystems::S3Disk` | `server_side_encryption`, `kms_key_id`, `bucket_key_enabled`, `storage_class` |
| `laravel::config::mail::Mail` | `tries`, `backoff` |
| `laravel::config::ai::Anthropic` | `headers` |
| `laravel::config::cloud::Cloud` | `error_monitoring`, `command_uuid` |

<!-- **What to search for:** `S3Disk {`, `Mail {`, `Anthropic {`, and `Cloud {` across `src/` and `tests/`. -->
**検索対象:** `src/` と `tests/` 全体にある `S3Disk {`、`Mail {`、`Anthropic {`、`Cloud {`。

<!-- #### AI SDK types have new fields -->
#### AI SDK types have new fields

<!-- If you build or destructure these types yourself, such as in a custom AI provider, add the new field: -->
カスタム AI プロバイダなどでこれらの型を自分で構築または分解している場合は、新しいフィールドを追加してください。

<!--
| Type | New field | Value to use |
| --- | --- | --- |
| `Step`, `StepResponse` | `raw_usage` | `serde_json::Value::Null` |
| `ProviderError` | `usage` | `None` |
| `Event::StreamStart` | `conversation_id` | `None` |
-->
| 型 | 新しいフィールド | 使用する値 |
| --- | --- | --- |
| `Step`, `StepResponse` | `raw_usage` | `serde_json::Value::Null` |
| `ProviderError` | `usage` | `None` |
| `Event::StreamStart` | `conversation_id` | `None` |

<!-- When you match on `Event::StreamStart`, you may end the pattern with `..` instead. -->
`Event::StreamStart`でマッチングする場合は、代わりにパターンを`..`で終えることもできます。

<!-- **What to search for:** `StepResponse {`, `Step {`, `ProviderError {`, and `StreamStart {` across `src/` and `tests/`. -->
**検索対象:** `src/`と`tests/`内の`StepResponse {`、`Step {`、`ProviderError {`、`StreamStart {`。

<!-- #### `#[derive(Authenticatable)]` uses two more names -->
#### `#[derive(Authenticatable)]` uses two more names

<!-- The derive now adds a `token_can` method to your user type for checking [token scopes](api-authentication.md#checking-scopes). If your user already has a method with that name, rename yours. -->
このderiveは、[token scopes](api-authentication.md#checking-scopes)を確認するための`token_can`メソッドをユーザー型に追加するようになりました。ユーザー型に同名のメソッドがすでにある場合は、その名前を変更してください。

<!-- The derive also treats a field named `two_factor` as the user's [two-factor credentials](two-factor-authentication.md#setting-up). If you have a field with that name for something else, rename the field and keep its column with `#[column("two_factor")]`. -->
このderiveは、`two_factor`という名前のフィールドをユーザーの[two-factor credentials](two-factor-authentication.md#setting-up)としても扱います。その名前のフィールドを別の用途で使用している場合は、フィールド名を変更し、`#[column("two_factor")]`でカラムを維持してください。

<!-- **What to search for:** `fn token_can` and `two_factor:` in `src/models/`. -->
**検索対象:** `src/models/`内の`fn token_can`と`two_factor:`。

<!-- #### The `distinct` rule needs a list -->
#### The `distinct` rule needs a list

<!-- `#[validate(distinct)]` on a field that holds one value, such as a `String`, is now a compile error. Earlier versions compiled it, but every request failed validation. To check one field across the items of a list, name that field on the list, as in `#[validate(distinct(email))]` on `invitees: Vec<Invitee>`. -->
`String`など、単一の値を保持するフィールドに`#[validate(distinct)]`を指定すると、コンパイルエラーになるようになりました。以前のバージョンではコンパイルできましたが、すべてのリクエストでバリデーションに失敗していました。リストの各項目にある同じフィールドを確認するには、`invitees: Vec<Invitee>`に`#[validate(distinct(email))]`を指定するように、リスト上でそのフィールド名を指定してください。

<!-- **What to search for:** `distinct` in `#[validate]` attributes across `src/`. -->
**検索対象:** `src/`内の`#[validate]`属性にある`distinct`。

---

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **Login throttling.** `attempt` and `validate` now allow [five attempts per minute](authentication.md#throttling-login-attempts) for each login and client network, even if you don't call `throttle`. If you count attempts yourself with `rate_limit::attempt`, remove that code. To allow a different number, call `throttle` on the attempt. When a login is throttled, JSON clients now receive a `429` response instead of a `422`.
- **IP address columns.** On PostgreSQL, `table.ip_address(..)` now creates an `inet` column instead of `varchar(45)`. Your existing columns don't change, and `IpAddr` fields read both types. A `String` field can't read an `inet` column, though, so it fails on any database you migrate from scratch, such as your test database. Change the field to `std::net::IpAddr`, or change the migration to `table.string("ip_address").length(45)`.
- **Upserts on MySQL and MariaDB.** If a row passed to [`upsert`](queries.md#upserts) conflicts with an existing row on a unique index other than the columns you named, the upsert now fails with a unique violation. Earlier versions updated the other row.
- **Traditional Chinese.** Visitors whose language is `zh_TW` or `zh_HK` no longer see translations from `lang/zh.json`, because `zh` is Simplified Chinese. To translate your application for them, add `lang/zh_Hant.json`.
-->
- **ログインのスロットリング。** `attempt`と`validate`は、`throttle`を呼び出さなくても、ログインとクライアントネットワークの組み合わせごとに[five attempts per minute](authentication.md#throttling-login-attempts)を許可するようになりました。`rate_limit::attempt`で試行回数を自分で数えている場合は、そのコードを削除してください。別の回数を許可するには、試行時に`throttle`を呼び出してください。ログインがスロットリングされると、JSONクライアントは`422`ではなく`429`レスポンスを受け取るようになりました。
- **IPアドレスカラム。** PostgreSQLでは、`table.ip_address(..)`は`varchar(45)`ではなく`inet`カラムを作成するようになりました。既存のカラムは変更されず、`IpAddr`フィールドは両方の型を読み取れます。ただし、`String`フィールドは`inet`カラムを読み取れないため、テストデータベースなど、最初からマイグレーションを実行するデータベースでは失敗します。フィールドを`std::net::IpAddr`に変更するか、マイグレーションを`table.string("ip_address").length(45)`に変更してください。
- **MySQLとMariaDBでのupsert。** [`upsert`](queries.md#upserts)に渡された行が、指定したカラム以外の一意インデックスで既存の行と競合する場合、upsertは一意制約違反で失敗するようになりました。以前のバージョンでは、もう一方の行が更新されていました。
- **繁体字中国語。** `zh`は簡体字中国語であるため、言語が`zh_TW`または`zh_HK`の訪問者には、`lang/zh.json`の翻訳が表示されなくなりました。これらの訪問者向けにアプリケーションを翻訳するには、`lang/zh_Hant.json`を追加してください。

---

<a name="v0-5-0"></a>
<!-- ## v0.5.0 -->
## v0.5.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### Dispatching a job returns an `Option` -->
#### Dispatching a job returns an `Option`

<!-- Awaiting a dispatch now tells you whether Laravel queued the job. It returns `None` when a [unique job](queues.md#unique-jobs) is skipped because another dispatch already holds its lock: -->
ディスパッチを待機すると、Laravelがジョブをキューに投入したかどうかがわかるようになりました。別のディスパッチがすでにロックを保持しているために[unique job](queues.md#unique-jobs)がスキップされた場合は、`None`が返されます：

<!--
| Call | Before | After |
| --- | --- | --- |
| `queue::dispatch(job).await?` | `JobId` | `Option<JobId>` |
| `queue::bulk(jobs).await?` | `Vec<JobId>` | `Vec<Option<JobId>>` |
| `queue::chain(jobs).await?` | `ChainDispatched` | `Option<ChainDispatched>` |
-->
| 呼び出し | 変更前 | 変更後 |
| --- | --- | --- |
| `queue::dispatch(job).await?` | `JobId` | `Option<JobId>` |
| `queue::bulk(jobs).await?` | `Vec<JobId>` | `Vec<Option<JobId>>` |
| `queue::chain(jobs).await?` | `ChainDispatched` | `Option<ChainDispatched>` |

<!-- Calls that ignore the returned value don't change. If you store or return the ID, handle `None`. A job that isn't unique always returns `Some`. -->
戻り値を無視する呼び出しに変更はありません。IDを保存または返す場合は、`None`を処理してください。一意でないジョブは常に`Some`を返します。

<!-- **What to search for:** `JobId`, `ChainDispatched`, and `let` bindings of `queue::dispatch`, `queue::bulk`, and `queue::chain` across `src/` and `tests/`. -->
**検索対象:** `src/`と`tests/`全体で、`JobId`、`ChainDispatched`、および`queue::dispatch`、`queue::bulk`、`queue::chain`の`let`バインディングを検索します。

<!-- #### `retry_on_lost_connection` has been removed -->
#### `retry_on_lost_connection` has been removed

<!-- Laravel now retries queries after a lost connection by default, so `Query::retry_on_lost_connection` no longer exists. Remove each call to it. -->
Laravelは接続が切断された後、デフォルトでクエリを再試行するようになったため、`Query::retry_on_lost_connection`は存在しなくなりました。これを呼び出している箇所をすべて削除してください。

<!-- **What to search for:** `retry_on_lost_connection` across `src/`, `database/`, and `tests/`. -->
**検索対象:** `src/`、`database/`、`tests/`全体で`retry_on_lost_connection`を検索します。

<!-- #### `config::app::App` has `locale` and `fallback_locale` fields -->
#### `config::app::App` has `locale` and `fallback_locale` fields

<!-- `laravel::config::app::App` gains `locale` and `fallback_locale`, read from `APP_LOCALE` and `APP_FALLBACK_LOCALE`. Both default to `en`. A struct literal that lists every field no longer compiles. Add both fields, or fill the fields you don't set with `..App::from_env(env)`. -->
`laravel::config::app::App`に、`APP_LOCALE`と`APP_FALLBACK_LOCALE`から読み取られる`locale`と`fallback_locale`が追加されます。どちらもデフォルトは`en`です。すべてのフィールドを列挙する構造体リテラルはコンパイルできなくなります。両方のフィールドを追加するか、設定しないフィールドを`..App::from_env(env)`で補ってください。

<!-- **What to search for:** `App {` across `src/` and `tests/`. -->
**検索対象:** `src/`と`tests/`全体で`App {`を検索します。

---

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **Lost database connections.** If the connection drops while a query runs, Laravel reconnects and runs the query once more. This includes writes, but not cursors or queries inside a transaction. If the database committed a write before the connection dropped, the retry can apply it twice. Protect writes that must not repeat, such as creating an order, with a unique index.
- **IPv6 rate limits.** Guest limits and login throttling now count every address in an IPv6 `/64` network together. IPv4 limits still apply per address. If you build your own rate limit keys from `request.ip()`, use `request.ip_network()` to get the same behavior.
-->
- **データベース接続の切断。** クエリの実行中に接続が切断されると、Laravelは再接続してクエリをもう一度実行します。これには書き込みも含まれますが、カーソルやトランザクション内のクエリは含まれません。接続が切断される前にデータベースが書き込みをコミットしていた場合、再試行によって書き込みが二重に適用される可能性があります。注文の作成など、繰り返してはならない書き込みは一意インデックスで保護してください。
- **IPv6のレート制限。** ゲストの制限とログインのスロットリングでは、IPv6の`/64`ネットワーク内のすべてのアドレスがまとめてカウントされるようになりました。IPv4の制限は引き続きアドレスごとに適用されます。`request.ip()`から独自のレート制限キーを作成している場合は、同じ動作にするために`request.ip_network()`を使用してください。

---

<a name="v0-4-0"></a>
<!-- ## v0.4.0 -->
## v0.4.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### Validation rules take an array of choices -->
#### Validation rules take an array of choices

<!-- In `#[validate]` attributes, wrap the values for `one_of`, `not_one_of`, `contains`, and `doesnt_contain` in brackets. For example, change `one_of("draft", "published")` to `one_of(["draft", "published"])` and `contains("editor")` to `contains(["editor"])`. -->
`#[validate]` 属性では、`one_of`、`not_one_of`、`contains`、`doesnt_contain` の値を角括弧で囲みます。例えば、`one_of("draft", "published")` を `one_of(["draft", "published"])` に、`contains("editor")` を `contains(["editor"])` に変更します。

<!-- [Conditional rules](validation.md#conditional-rules) now match any value in a Rust array, vector, or slice. If you used `required_if(ids, [1, 2])` to compare the entire array, use `required_if(ids, json!([1, 2]))` instead. -->
[Conditional rules](validation.md#conditional-rules) は、Rust の配列、ベクタ、スライス内のいずれかの値に一致するようになりました。配列全体を比較するために `required_if(ids, [1, 2])` を使用していた場合は、代わりに `required_if(ids, json!([1, 2]))` を使用してください。

<!-- #### Models now have a `load_where` method -->
#### Models now have a `load_where` method

<!-- If a `#[model]` struct defines a field or method named `load_where`, rename it to avoid a conflict with the new [relationship loader](model-relationships.md#loading-into-models-you-already-have). For a database column named `load_where`, add `#[column("load_where")]` to the renamed field. You don't need to rename the column. -->
`#[model]` 構造体で `load_where` という名前のフィールドまたはメソッドを定義している場合は、新しい [relationship loader](model-relationships.md#loading-into-models-you-already-have) との競合を避けるために名前を変更してください。`load_where` という名前のデータベースカラムに対しては、名前を変更したフィールドに `#[column("load_where")]` を追加してください。カラムの名前を変更する必要はありません。

<!-- #### `laravel::str::Ulid` is a lowercase type of its own -->
#### `laravel::str::Ulid` is a lowercase type of its own

<!-- `laravel::str::Ulid` no longer re-exports the `ulid` crate's `Ulid`. It displays, serializes, and is stored in lowercase, as Laravel's ULIDs are, and it parses either case. Besides `timestamp_ms()`, it has no methods of its own: -->
`laravel::str::Ulid` は、`ulid` クレートの `Ulid` を再エクスポートしなくなりました。Laravel の ULID と同様に、小文字で表示、シリアライズ、保存され、大文字と小文字のどちらも解析できます。`timestamp_ms()` のほかに、独自のメソッドはありません。

<!--
| Before | After |
| --- | --- |
| `Ulid::new()` | `laravel::str::ulid()` |
| `ulid.to_string()` or `ulid.to_str(&mut buf)`, in uppercase | `ulid.to_string()`, in lowercase |
| Any other `ulid` crate method, such as `ulid.increment()` or `Ulid::with_source(&mut rng)` | Convert with `ulid::Ulid::from(id)` and `Ulid::from(value)`, using `ulid` 3 |
-->
| 変更前 | 変更後 |
| --- | --- |
| `Ulid::new()` | `laravel::str::ulid()` |
| `ulid.to_string()`または`ulid.to_str(&mut buf)`、大文字 | `ulid.to_string()`、小文字 |
| `ulid.increment()`や`Ulid::with_source(&mut rng)`など、その他の`ulid`クレートのメソッド | `ulid` 3を使用して、`ulid::Ulid::from(id)`と`Ulid::from(value)`で変換 |

<!-- **What to search for:** `Ulid::new(`, `.to_str(`, `.increment()`, `with_source`, and `ulid::Ulid` across `src/`, `database/`, and `tests/`, and `ulid =` in `Cargo.toml`. -->
**検索対象:** `src/`、`database/`、`tests/`内の`Ulid::new(`、`.to_str(`、`.increment()`、`with_source`、`ulid::Ulid`と、`Cargo.toml`内の`ulid =`。

<!-- Only `laravel::str::Ulid` implements `ModelKey` and converts to and from database values. A model keyed by `ulid::Ulid` should use `laravel::str::Ulid` instead. -->
`ModelKey`を実装し、データベースの値との相互変換を行うのは`laravel::str::Ulid`だけです。`ulid::Ulid`をキーとするモデルでは、代わりに`laravel::str::Ulid`を使用してください。

<!-- Keys that earlier versions stored are in uppercase, and a `Ulid` is now bound in lowercase. On PostgreSQL and SQLite, which compare text by case, `find`, route model binding, and `where` clauses on those columns no longer match the uppercase rows. Lowercase the stored values in a migration, both the keys and the columns that reference them, such as `UPDATE posts SET id = lower(id)` and `UPDATE comments SET post_id = lower(post_id)`. Where a foreign key constraint checks those columns, drop it before the updates and add it back after them. MySQL's default collations ignore case, so rows there still match. -->
以前のバージョンで保存されたキーは大文字ですが、`Ulid`は小文字でバインドされるようになりました。テキストを大文字と小文字を区別して比較するPostgreSQLとSQLiteでは、これらのカラムに対する`find`、ルートモデルバインディング、`where`句が大文字の行に一致しなくなります。マイグレーションで、`UPDATE posts SET id = lower(id)`や`UPDATE comments SET post_id = lower(post_id)`のように、キーとそれを参照するカラムの両方について、保存された値を小文字に変換してください。外部キー制約がこれらのカラムをチェックしている場合は、更新前に制約を削除し、更新後に再追加してください。MySQLのデフォルトの照合順序は大文字と小文字を区別しないため、行は引き続き一致します。

<!-- #### `TypesenseEngine` has an `embedding_api_key` field -->
#### `TypesenseEngine` has an `embedding_api_key` field

<!-- `laravel::config::search::TypesenseEngine` gains `embedding_api_key`, read from `TYPESENSE_EMBEDDING_API_KEY`. A struct literal that lists every field no longer compiles. Add `embedding_api_key: None`, or fill the fields you don't set with `..TypesenseEngine::from_env(env)`. -->
`laravel::config::search::TypesenseEngine`に`embedding_api_key`が追加され、`TYPESENSE_EMBEDDING_API_KEY`から読み取られます。すべてのフィールドを列挙した構造体リテラルはコンパイルできなくなります。`embedding_api_key: None`を追加するか、`..TypesenseEngine::from_env(env)`を使用して設定していないフィールドを補完してください。

<!-- **What to search for:** `TypesenseEngine {` across `src/` and `tests/`. -->
**検索対象:** `src/`と`tests/`内の`TypesenseEngine {`。

<!-- #### Scoped route bindings require a relationship -->
#### Scoped route bindings require a relationship

<!-- A [nested model](models.md#nested-models) is scoped to its parent when the child parameter uses a custom key, such as `/users/{user}/blog/{post:slug}`, or when the route or group calls `scope_bindings`. When a handler binds both models and no relationship connects them, earlier versions looked up the child without its parent. Laravel now responds with a `500` error that names both models. Because the route still compiles, the error appears only when a request hits the route. Scoped broadcast channels fail with a `500` when the bound models have no relationship, and a hand-written `RouteModel` implementation fails with a `500` whenever it is bound as a scoped child. -->
子パラメータが`/users/{user}/blog/{post:slug}`のようなカスタムキーを使用する場合、またはルートやグループが`scope_bindings`を呼び出す場合、[nested model](models.md#nested-models)はその親にスコープされます。ハンドラが両方のモデルをバインドし、それらを結ぶリレーションがない場合、以前のバージョンでは親を指定せずに子を検索していました。Laravelは両方のモデル名を示す`500`エラーを返すようになりました。ルートは引き続きコンパイルされるため、エラーはリクエストがそのルートに到達したときにのみ現れます。スコープされたブロードキャストチャネルは、バインドされたモデルにリレーションがない場合に`500`で失敗します。また、手書きの`RouteModel`実装は、スコープされた子としてバインドされると常に`500`で失敗します。

<!-- If the child belongs to the parent, add the [relationship](model-relationships.md) between them. If the two models are unrelated, such as a shared period in `/groups/{group}/periods/{period:number}`, call `without_scoped_bindings` on the route or group: -->
子が親に属する場合は、それらの間に[relationship](model-relationships.md)を追加してください。`/groups/{group}/periods/{period:number}`の共有期間のように、2つのモデルが無関係な場合は、ルートまたはグループで`without_scoped_bindings`を呼び出してください。

```rust
route
    .put("/groups/{group}/periods/{period:number}", groups::periods::update)
    .without_scoped_bindings();
```

<!-- **What to search for:** route paths that nest a `{child:key}` parameter under another parameter, `scope_bindings`, and `impl RouteModel` across `src/`. -->
**検索対象:** `src/`内の、別のパラメータの下に`{child:key}`パラメータをネストするルートパス、`scope_bindings`、`impl RouteModel`。

<!-- #### `RequestGuard::user` takes `&mut Request` -->
#### `RequestGuard::user` takes `&mut Request`

<!-- `laravel::auth::RequestGuard::user` now takes `request: &mut Request` instead of `request: &Request` so guards can attach verified credentials, such as token scopes, to `request.extensions_mut()`. Update your `RequestGuard` implementations to accept `&mut Request`. -->
`laravel::auth::RequestGuard::user`は`request: &Request`ではなく`request: &mut Request`を受け取るようになりました。これにより、ガードはトークンスコープなどの検証済み認証情報を`request.extensions_mut()`に付加できます。`RequestGuard`の実装を更新し、`&mut Request`を受け取るようにしてください。

<!-- **What to search for:** `impl RequestGuard for` across `src/` and `tests/`. -->
**検索対象:** `src/`と`tests/`内の`impl RequestGuard for`。

<!-- #### `S3Disk` has `prefix`, `connect_timeout`, and `timeout` fields -->
#### `S3Disk` has `prefix`, `connect_timeout`, and `timeout` fields

<!-- `laravel::config::filesystems::S3Disk` gains `prefix`, `connect_timeout`, and `timeout`. `S3Disk::from_env` reads `prefix` from `AWS_PREFIX`. A struct literal that lists every field no longer compiles. Add `prefix: String::new()`, `connect_timeout: None`, and `timeout: None`, or fill the fields you don't set with `..S3Disk::from_env(env)` or `..S3Disk::new(bucket, region)`. -->
`laravel::config::filesystems::S3Disk`に`prefix`、`connect_timeout`、`timeout`が追加されます。`S3Disk::from_env`は`AWS_PREFIX`から`prefix`を読み取ります。すべてのフィールドを列挙した構造体リテラルはコンパイルできなくなります。`prefix: String::new()`、`connect_timeout: None`、`timeout: None`を追加するか、設定しないフィールドを`..S3Disk::from_env(env)`または`..S3Disk::new(bucket, region)`で補ってください。

<!-- **What to search for:** `S3Disk {` across `src/` and `tests/`. -->
**検索対象:** `src/`と`tests/`内の`S3Disk {`。

---

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!-- - **Remember me.** Laravel now checks the expiration date in each "remember me" cookie. Cookies from earlier versions have no expiration date in their contents, so users who selected "remember me" will need to sign in again when their sessions expire. -->
- **ログイン状態の保持。** Laravelは、各「ログイン状態を保持する」Cookieの有効期限を確認するようになりました。以前のバージョンのCookieには有効期限が含まれていないため、「ログイン状態を保持する」を選択したユーザーは、セッションの有効期限が切れたときに再度ログインする必要があります。

---

<a name="v0-3-0"></a>
<!-- ## v0.3.0 -->
## v0.3.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### CSRF token mismatches return `403` with `TokenMismatch` -->
#### CSRF token mismatches return `403` with `TokenMismatch`

<!-- `PreventRequestForgery` now rejects missing or mismatched CSRF tokens with `403 Forbidden`, the `laravel::http::middleware::TokenMismatch` error, and an `X-CSRF-Error: token-mismatch` response header instead of the non-standard `419 Page Expired` status code. The built-in `419 => "Page Expired"` reason phrase override has also been removed because IETF `draft-ietf-httpbis-pre-denied` assigns `419` to `Purpose Declined`. -->
`PreventRequestForgery` は、CSRF トークンが存在しない場合や一致しない場合、非標準のステータスコード `419 Page Expired` の代わりに、`403 Forbidden`、`laravel::http::middleware::TokenMismatch` エラー、`X-CSRF-Error: token-mismatch` レスポンスヘッダを返してリクエストを拒否するようになりました。IETF の `draft-ietf-httpbis-pre-denied` では `419` が `Purpose Declined` に割り当てられているため、組み込みの `419 => "Page Expired"` 理由フレーズのオーバーライドも削除されました。

<!-- **What to search for:** `419` and `Page Expired` across `src/` and `tests/`. -->
**検索対象:** `src/` と `tests/` 内の `419` と `Page Expired`。

<!-- If you handle expired Inertia forms in `src/app.rs`, match `TokenMismatch` in `errors.render` (or `error.is::<TokenMismatch>()` in `errors.respond`) instead of checking `response.status() == 419` so other `403` responses, such as authorization denials, are not redirected: -->
`src/app.rs` で期限切れの Inertia フォームを処理している場合は、認可の拒否など、他の `403` レスポンスがリダイレクトされないように、`response.status() == 419` をチェックする代わりに、`errors.render` で `TokenMismatch` にマッチさせてください（または `errors.respond` で `error.is::<TokenMismatch>()` を使用してください）。

```rust
use laravel::http::middleware::TokenMismatch;
use laravel::prelude::*;

Application::configure()
    .with_errors(|errors, _| {
        errors.render(|_: &TokenMismatch, request, _| {
            if request.header("X-Inertia").is_some() {
                return Some(
                    Redirect::back()
                        .status(303)
                        .with("status", "The page expired. Please try again."),
                );
            }

            None
        });
    })
```

<!-- Frontend code that checked for `status === 419` (such as an Inertia `httpException` listener or `fetch` handler) should check the `X-CSRF-Error` response header (`headers["x-csrf-error"] === "token-mismatch"`) instead. -->
`status === 419` をチェックしていたフロントエンドコード（Inertia の `httpException` リスナや `fetch` ハンドラなど）では、代わりに `X-CSRF-Error` レスポンスヘッダ（`headers["x-csrf-error"] === "token-mismatch"`）をチェックしてください。

<!-- #### Unified database API and removal of `laravel::db::sqlx` -->
#### Unified database API and removal of `laravel::db::sqlx`

<!-- Laravel replaced `sqlx` with its own internal driver layer over `tokio-postgres`, `mysql_async`, and `rusqlite`. The dual `Any*` and generic `Connection<DB>` APIs have collapsed into one set of concrete types under `laravel::db`, and `laravel::db::sqlx` and `laravel::db::Backend` have been removed. -->
Laravel は `sqlx` を、`tokio-postgres`、`mysql_async`、`rusqlite` を基盤とする独自の内部ドライバ層に置き換えました。`Any*` とジェネリックな `Connection<DB>` の二系統の API は、`laravel::db` 配下の一組の具象型に統合され、`laravel::db::sqlx` と `laravel::db::Backend` は削除されました。

<!-- **What to search for:** `AnyConnection`, `AnyTransaction`, `AnyQuery`, `AnyRow`, `AnyQueryResult`, `AnyResultSet`, `connection_for`, `default_connection_for`, `db::sqlx`, `sqlx::`, `PgConnectOptions`, `MySqlConnectOptions`, `SqliteConnectOptions`, and `Backend` across `src/`, `database/`, and `tests/`. -->
**検索対象:** `src/`、`database/`、`tests/` 内の `AnyConnection`、`AnyTransaction`、`AnyQuery`、`AnyRow`、`AnyQueryResult`、`AnyResultSet`、`connection_for`、`default_connection_for`、`db::sqlx`、`sqlx::`、`PgConnectOptions`、`MySqlConnectOptions`、`SqliteConnectOptions`、`Backend`。

<!--
| Before | After |
| --- | --- |
| `laravel::db::AnyConnection` | `laravel::db::Connection` |
| `laravel::db::AnyTransaction<'_>` | `laravel::db::Transaction<'_>` |
| `laravel::db::AnyQuery<'_>` | `laravel::db::Query<'_>` |
| `laravel::db::AnyRow` | `laravel::db::Row` |
| `laravel::db::AnyQueryResult` | `laravel::db::QueryResult` |
| `laravel::db::AnyResultSet` | `laravel::db::ResultSet` |
| `laravel::db::connection_for::<DB>(name)` | `laravel::db::connection(name)` |
| `laravel::db::default_connection_for::<DB>()` | `laravel::db::default_connection()` |
| `laravel::db::sqlx::AssertSqlSafe` | `laravel::db::AssertSqlSafe` |
| `laravel::db::sqlx::Error` | `laravel::db::DatabaseError` |
| `sqlx::postgres::PgConnectOptions` | `laravel::config::database::PostgresOptions` |
| `sqlx::mysql::MySqlConnectOptions` | `laravel::config::database::MySqlOptions` |
| `sqlx::sqlite::SqliteConnectOptions` | `laravel::config::database::SqliteOptions` |
-->
| 変更前 | 変更後 |
| --- | --- |
| `laravel::db::AnyConnection` | `laravel::db::Connection` |
| `laravel::db::AnyTransaction<'_>` | `laravel::db::Transaction<'_>` |
| `laravel::db::AnyQuery<'_>` | `laravel::db::Query<'_>` |
| `laravel::db::AnyRow` | `laravel::db::Row` |
| `laravel::db::AnyQueryResult` | `laravel::db::QueryResult` |
| `laravel::db::AnyResultSet` | `laravel::db::ResultSet` |
| `laravel::db::connection_for::<DB>(name)` | `laravel::db::connection(name)` |
| `laravel::db::default_connection_for::<DB>()` | `laravel::db::default_connection()` |
| `laravel::db::sqlx::AssertSqlSafe` | `laravel::db::AssertSqlSafe` |
| `laravel::db::sqlx::Error` | `laravel::db::DatabaseError` |
| `sqlx::postgres::PgConnectOptions` | `laravel::config::database::PostgresOptions` |
| `sqlx::mysql::MySqlConnectOptions` | `laravel::config::database::MySqlOptions` |
| `sqlx::sqlite::SqliteConnectOptions` | `laravel::config::database::SqliteOptions` |

<!-- Update migration signatures in `database/migrations/` to take `&mut Transaction<'_>` or `&Connection`: -->
`database/migrations/`のマイグレーションシグネチャを更新し、`&mut Transaction<'_>`または`&Connection`を受け取るようにします。

```rust
// Before (database/migrations/0001_01_01_000000_create_users_table.rs)
use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema().create("users", |table| {
        table.id();
        table.string("email").unique();
    }).await?;

    Ok(())
}
```

```rust
// After (database/migrations/0001_01_01_000000_create_users_table.rs)
use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema().create("users", |table| {
        table.id();
        table.string("email").unique();
    }).await?;

    Ok(())
}
```

<!-- Replace `connection_for`, `default_connection_for`, `AnyConnection`, `AnyRow`, and `sqlx::AssertSqlSafe` in application code, repositories, and manual `FromRow` or `Decode` implementations: -->
アプリケーションコード、リポジトリ、および`FromRow`または`Decode`の手動実装で、`connection_for`、`default_connection_for`、`AnyConnection`、`AnyRow`、`sqlx::AssertSqlSafe`を置き換えます。

```rust
// Before
use laravel::db::{self, AnyRow, FromRow};
use laravel::db::sqlx::AssertSqlSafe;

let connection = db::default_connection_for::<db::sqlx::Postgres>()?;

let rows: Vec<AnyRow> = connection
    .query(AssertSqlSafe(format!("SELECT id FROM {table}")))
    .select()
    .await?;

impl FromRow for Summary {
    fn from_row(row: &AnyRow) -> laravel::Result<Self> {
        Ok(Self { id: row.try_get("id")? })
    }
}
```

```rust
// After
use laravel::db::{self, AssertSqlSafe, FromRow, Row};

let connection = db::default_connection()?;

let rows: Vec<Row> = connection
    .query(AssertSqlSafe(format!("SELECT id FROM {table}")))
    .select()
    .await?;

impl FromRow for Summary {
    fn from_row(row: &Row) -> laravel::Result<Self> {
        Ok(Self { id: row.try_get("id")? })
    }
}
```

<!-- Replace `sqlx::Error` downcasts with `laravel::db::DatabaseError` and `as_server_error()` (or use the helper functions `db::is_unique_violation`, `db::is_foreign_key_violation`, `db::is_check_violation`, and `db::is_lost_connection`): -->
`sqlx::Error`へのダウンキャストを`laravel::db::DatabaseError`と`as_server_error()`に置き換えます（またはヘルパ関数`db::is_unique_violation`、`db::is_foreign_key_violation`、`db::is_check_violation`、`db::is_lost_connection`を使用します）。

```rust
// Before
if let Some(error) = err.downcast_ref::<laravel::db::sqlx::Error>() {
    if let Some(db_error) = error.as_database_error() {
        let code = db_error.code();
    }
}
```

```rust
// After
if let Some(error) = err.downcast_ref::<laravel::db::DatabaseError>() {
    if let Some(server) = error.as_server_error() {
        let code = server.code.as_deref();
    }
}
```

<!-- If your application configures connections programmatically with `ConnectionConfig::postgres`, `ConnectionConfig::mysql`, `ConnectionConfig::mariadb`, or `ConnectionConfig::sqlite`, switch from `sqlx`'s connect options to Laravel's option types in `laravel::config::database`: -->
アプリケーションで`ConnectionConfig::postgres`、`ConnectionConfig::mysql`、`ConnectionConfig::mariadb`、または`ConnectionConfig::sqlite`を使用してプログラムから接続を設定している場合は、`sqlx`の接続オプションから`laravel::config::database`にあるLaravelのオプション型に切り替えます。

```rust
// Before
use laravel::config::database::ConnectionConfig;
use laravel::db::sqlx::postgres::{PgConnectOptions, PgSslMode};

let config = ConnectionConfig::postgres(
    PgConnectOptions::new()
        .host("db.internal")
        .database("app")
        .ssl_mode(PgSslMode::VerifyFull),
);
```

```rust
// After
use laravel::config::database::{ConnectionConfig, PostgresOptions, SslMode};

let config = ConnectionConfig::postgres(
    PostgresOptions::new()
        .host("db.internal")
        .database("app")
        .ssl_mode(SslMode::VerifyFull),
);
```

<!-- URL-based configuration (`DATABASE_URL` and `ConnectionConfig::url(...)`) did not change. If your `Cargo.toml` imported `sqlx` only to name types re-exported by Laravel, remove that dependency. -->
URLベースの設定（`DATABASE_URL`と`ConnectionConfig::url(...)`）に変更はありません。`Cargo.toml`がLaravelによって再エクスポートされた型を指定するためだけに`sqlx`をインポートしていた場合は、その依存関係を削除してください。

---

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **PostgreSQL type-aware statement caching, query plans, and native enums.** Connections keep PostgreSQL's default `plan_cache_mode` (`auto`), cache prepared statements by SQL text and parameter types, and retry once outside a transaction when DDL invalidates a cached plan (`0A000` or `26000`). If an application needs custom query plans on every execution for skewed columns or partial indexes, configure `.initialize("SET plan_cache_mode = 'force_custom_plan'")` on the connection. Adding `statement_cache_capacity=0` to the connection URL (or calling `.statement_cache_capacity(0)` on `PostgresOptions`) uses unnamed statements for transaction-mode poolers such as PgBouncer. Native PostgreSQL `ENUM` columns bind and cursor-paginate from Rust string and `#[derive(Enum)]` values without manual casts. Because string, `Ulid`, JSON, and `Vector` bindings let PostgreSQL infer their SQL type from context, raw SQL expressions that give no type hint for those parameters, such as `concat('%', $1, '%')` or `($1 IS NULL OR status = $2)`, need an explicit cast like `$1::text`.
- **Fallbacks handle only `GET` and `HEAD`.** Any other request to an unknown URI, such as a form posted to a page that doesn't exist, now gets a `404` without running the fallback or its middleware, so it no longer gets a `403` from `PreventRequestForgery`. If a fallback must accept other methods, such as one that forwards requests to another application, register it with `route.any("/{*path}", ..)` instead.
- **Laravel answers unknown API URIs with a JSON `404`.** When your application registers API routes, Laravel registers a fallback under the API prefix, so a request for a URI such as `/api/missing` gets `{"message":"Not Found"}` without starting a session. A fallback in `src/routes/api.rs` still takes its place. `route:list` now lists `/api/{fallback}`.
- **The server closes idle connections after 75 seconds.** A connection that sends no request for 75 seconds is now closed, while active requests, event streams, and upgraded connections such as WebSockets stay open. If a reverse proxy or load balancer sits in front of `serve`, keep `SERVER_IDLE_TIMEOUT` above the proxy's upstream idle timeout, or set it to `0` to keep idle connections open.
- **API routes answer a wrong method with a JSON `405`.** A request such as `POST /api/version` for a `GET` route now gets `{"message":"Method Not Allowed"}` instead of an HTML page.
- **Remove the fallback workarounds (optional).** Remove `.without_middleware::<PreventRequestForgery>()` from the fallback in `src/routes/web.rs`, and remove `route.fallback(async || laravel::abort(404))` from `src/routes/api.rs`:
-->
- **PostgreSQLの型を考慮したステートメントキャッシュ、クエリプラン、ネイティブenum。** 接続はPostgreSQLのデフォルトの`plan_cache_mode`（`auto`）を維持し、SQLテキストとパラメータの型に基づいてプリペアドステートメントをキャッシュします。また、DDLによってキャッシュ済みプランが無効になった場合（`0A000`または`26000`）は、トランザクションの外で一度再試行します。アプリケーションが偏りのあるカラムや部分インデックスのために、実行のたびにカスタムクエリプランを必要とする場合は、接続で`.initialize("SET plan_cache_mode = 'force_custom_plan'")`を設定してください。接続URLに`statement_cache_capacity=0`を追加するか、`PostgresOptions`で`.statement_cache_capacity(0)`を呼び出すと、PgBouncerなどのトランザクションモードのプーラで無名ステートメントを使用します。PostgreSQLネイティブの`ENUM`カラムは、手動でcastすることなく、Rustの文字列と`#[derive(Enum)]`の値からバインドおよびカーソルページネーションを行えます。文字列、`Ulid`、JSON、`Vector`のバインディングでは、PostgreSQLがコンテキストからSQL型を推論するため、`concat('%', $1, '%')`や`($1 IS NULL OR status = $2)`のように、それらのパラメータに型のヒントを与えない生のSQL式には、`$1::text`のような明示的なcastが必要です。
- **フォールバックは`GET`と`HEAD`のみを処理します。** 存在しないページにフォームを送信する場合など、未知のURIに対するその他のリクエストは、フォールバックやそのミドルウェアを実行せずに`404`を返すようになりました。そのため、`PreventRequestForgery`から`403`が返されることはなくなりました。リクエストを別のアプリケーションに転送するフォールバックなど、他のメソッドも受け入れる必要がある場合は、代わりに`route.any("/{*path}", ..)`で登録してください。
- **Laravelは未知のAPI URIにJSONの`404`を返します。** アプリケーションがAPIルートを登録すると、LaravelはAPIプレフィックスの下にフォールバックを登録します。そのため、`/api/missing`のようなURIへのリクエストには、セッションを開始せずに`{"message":"Not Found"}`が返されます。`src/routes/api.rs`にフォールバックがある場合は、引き続きそちらが使われます。`route:list`には`/api/{fallback}`が表示されるようになりました。
- **サーバは75秒後にアイドル接続を閉じます。** 75秒間リクエストを送信しない接続は閉じられるようになりました。一方、処理中のリクエスト、イベントストリーム、WebSocketなどのアップグレードされた接続は開いたままになります。`serve`の前段にリバースプロキシやロードバランサがある場合は、`SERVER_IDLE_TIMEOUT`をプロキシの上流アイドルタイムアウトより大きくするか、`0`に設定してアイドル接続を開いたままにしてください。
- **APIルートは誤ったメソッドにJSONの`405`を返します。** `GET`ルートに対する`POST /api/version`のようなリクエストには、HTMLページの代わりに`{"message":"Method Not Allowed"}`が返されるようになりました。
- **フォールバックの回避策を削除します（任意）。** `src/routes/web.rs`のフォールバックから`.without_middleware::<PreventRequestForgery>()`を削除し、`src/routes/api.rs`から`route.fallback(async || laravel::abort(404))`を削除します。

```rust
// Before
route
    .fallback(async || laravel::abort(404))
    .without_middleware::<PreventRequestForgery>();

// After
route.fallback(async || laravel::abort(404));
```

---

<a name="v0-2-0"></a>
<!-- ## v0.2.0 -->
## v0.2.0

<!-- ### Breaking API changes -->
### Breaking API changes

<!-- #### Declare `laravel::db::migrations!` at module level -->
#### Declare `laravel::db::migrations!` at module level

<!-- `laravel::db::migrations!` has moved from an expression-position macro (`laravel::db::migrations!("database/migrations")`) to a module-level declaration (`laravel::db::migrations!(fn migrations = "database/migrations");`) that defines a function returning `Migrations`. Moving the generated migration modules out of function bodies lets `rust-analyzer` index your migration files for completion, hover, go-to-definition, and inline diagnostics without `E0583` path errors. -->
`laravel::db::migrations!` は、式の位置で使用するマクロ (`laravel::db::migrations!("database/migrations")`) から、`Migrations` を返す関数を定義するモジュールレベルの宣言 (`laravel::db::migrations!(fn migrations = "database/migrations");`) に変更されました。生成されるマイグレーションモジュールを関数本体の外に移動することで、`rust-analyzer` が `E0583` パスエラーを起こすことなく、補完、ホバー、定義への移動、インライン診断のためにマイグレーションファイルをインデックスできるようになります。

<!-- **What to search for:** `migrations!(` across `src/` (especially `src/app.rs`, service providers implementing `ServiceProvider::register`, and any custom test helpers). -->
**検索対象:** `src/` 全体の `migrations!(` (特に `src/app.rs`、`ServiceProvider::register` を実装するサービスプロバイダー、およびカスタムのテストヘルパー)。

```rust
// Before (src/app.rs)
pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(laravel::db::migrations!("database/migrations"))
        .with_schema(laravel::db::schema!("database/schema"))
        // ...
}
```

```rust
// After (src/app.rs)
laravel::db::migrations!(fn migrations = "database/migrations");

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(migrations())
        .with_schema(laravel::db::schema!("database/schema"))
        // ...
}
```

<!-- Update service providers that register package or module migrations in the same way: -->
パッケージまたはモジュールのマイグレーションを登録するサービスプロバイダーも、同じように更新してください。

```rust
// Before (service provider)
impl ServiceProvider for BillingServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.migrations().add(laravel::db::migrations!("database/migrations"));
    }
}
```

```rust
// After (service provider)
laravel::db::migrations!(fn migrations = "database/migrations");

impl ServiceProvider for BillingServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.migrations().add(migrations());
    }
}
```

<!-- You may add a visibility modifier (`pub fn migrations = "..."` or `pub(crate) fn migrations = "..."`) if you need to call the generated function from another module. `laravel::db::schema!("database/schema")` did not change. -->
生成された関数を別のモジュールから呼び出す必要がある場合は、可視性修飾子 (`pub fn migrations = "..."` または `pub(crate) fn migrations = "..."`) を追加できます。`laravel::db::schema!("database/schema")` は変更されていません。

---

<!-- ### Behavioral changes and optional cleanups -->
### Behavioral changes and optional cleanups

<!--
- **Sticky database connections default to `true`.** Requests, console commands, and queued jobs that write to a database connection with read replicas now automatically read from the writer for the remainder of that unit of work. `first_or_create` and `update_or_create` also pin their initial lookup to the write connection. Set `DB_STICKY=false` (or call `.sticky(false)` on a `ConnectionConfig`) if your application intentionally relies on non-sticky reads.
- **Zero `Decimal` values preserve their scale when displayed or serialized.** A `Decimal` holding zero with a positive scale (such as a `DECIMAL(10, 2)` column holding `0.00`) now formats and serializes as `"0.00"` rather than `"0"`. Zero values with scale `0` still format as `"0"`. Check any tests or JSON snapshots asserting stringified zero decimals.
- **JSON key byte budget scales with `LimitBody`.** For JSON request bodies, the cumulative length of all keys (each counted with its parent prefixes) is now capped at ten times the route's `LimitBody` (20 MB at the default 2 MB limit; uncapped under `LimitBody::none()`), returning `413 Content Too Large` when exceeded. Validation error payloads are also capped at 256 KB of cumulative error bytes alongside the 1,000-field limit (always keeping at least the first error).
- **Database queue `jobs` table index changed to `(queue, id)` (optional).** `laravel::queue::tables!()` now creates a composite index on `("queue", "id")` instead of a single-column index on `"queue"` for faster ordered PostgreSQL queue polling. Existing PostgreSQL applications using the database queue driver may add a new migration indexing `jobs (queue, id)`.
-->
- **スティッキーデータベース接続のデフォルトが `true` になりました。** リードレプリカを持つデータベース接続に書き込むリクエスト、コンソールコマンド、およびキューに入れられたジョブは、その作業単位の残りの処理で、自動的に書き込み先から読み取るようになりました。`first_or_create` と `update_or_create` も、最初の検索を書き込み接続に固定します。アプリケーションが意図的に非スティッキーな読み取りに依存している場合は、`DB_STICKY=false` を設定してください (または `ConnectionConfig` で `.sticky(false)` を呼び出してください)。
- **ゼロの `Decimal` 値は、表示時またはシリアライズ時にスケールを保持します。** 正のスケールを持つゼロを格納した `Decimal` (たとえば、`0.00` を格納した `DECIMAL(10, 2)` 列) は、`"0"` ではなく `"0.00"` としてフォーマットおよびシリアライズされるようになりました。スケールが `0` のゼロ値は、引き続き `"0"` としてフォーマットされます。文字列化されたゼロの小数値を検証するテストや JSON スナップショットを確認してください。
- **JSON キーのバイト数上限が `LimitBody` に応じて変わります。** JSON リクエストボディでは、すべてのキーの累積長 (各キーに親のプレフィックスを含めて計算) が、ルートの `LimitBody` の 10 倍に制限されるようになり (デフォルトの 2 MB の制限では 20 MB、`LimitBody::none()` の場合は無制限)、超過すると `413 Content Too Large` を返します。バリデーションエラーのペイロードも、1,000 フィールドの制限に加え、エラーの累積バイト数が 256 KB に制限されます (常に少なくとも最初のエラーは保持されます)。
- **データベースキューの `jobs` テーブルのインデックスが `(queue, id)` に変更されました (任意)。** `laravel::queue::tables!()` は、PostgreSQL での順序付きキューポーリングを高速化するため、`"queue"` の単一列インデックスの代わりに、`("queue", "id")` の複合インデックスを作成するようになりました。データベースキュードライバーを使用する既存の PostgreSQL アプリケーションでは、`jobs (queue, id)` にインデックスを作成する新しいマイグレーションを追加できます。
