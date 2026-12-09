<!-- # Upgrade guide -->
# Upgrade guide

<!-- This guide records breaking API changes, default behavior changes, and notable migrations between releases of Laravel for Rust (`laravel-rust`). -->
このガイドでは、Laravel for Rust (`laravel-rust`) のリリース間における破壊的な API 変更、デフォルトの動作の変更、および主な移行事項を記録しています。

<!-- When upgrading across multiple versions, apply each version section between your previous version and your target version in order from oldest to newest. -->
複数のバージョンをまたいでアップグレードする場合は、以前のバージョンから対象バージョンまでの各バージョンのセクションを、古い順に適用してください。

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
