<!-- # Database: Seeding -->
# Database: Seeding

- [Introduction](#introduction)
- [Writing seeders](#writing-seeders)
    - [Where seeders live](#where-seeders-live)
    - [Using model factories](#using-model-factories)
    - [Calling other seeders](#calling-other-seeders)
    - [Muting model events](#muting-model-events)
    - [Seeders you can run again](#seeders-you-can-run-again)
- [Running seeders](#running-seeders)
    - [Seeding after migrating](#seeding-after-migrating)
    - [Choosing a connection](#choosing-a-connection)
    - [Forcing seeders to run in production](#forcing-seeders-to-run-in-production)
- [Seeding in tests](#seeding-in-tests)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel includes the ability to seed your database with test data using seeders, giving you a test account, sample records, and baseline reference data right after running migrations. -->
Laravel には、シーダーを使用してデータベースにテストデータを投入する機能があり、マイグレーションの実行直後にテストアカウント、サンプルレコード、基準となる参照データを用意できます。

<!-- A seeder is a named function that populates your database with initial or test data. New applications list their seeders in `database/seeders/seeders.go`, and `db:seed` runs every seeder in the list, in order. For example, this seeder creates a test user with the `User` [factory](factories.md) that new applications include: -->
シーダーは、データベースに初期データやテストデータを投入する名前付き関数です。新しいアプリケーションでは、シーダーを `database/seeders/seeders.go` に列挙し、`db:seed` がリスト内のすべてのシーダーを順番に実行します。たとえば、このシーダーは、新しいアプリケーションに含まれる `User` [factory](factories.md) を使用してテストユーザーを作成します:

```go
// database/seeders/seeders.go
package seeders

import (
	"context"

	laravel "go.laravel.com"

	"app/database/factories"
	"app/models"
)

var All = []laravel.Seeder{
	{Name: "users", Run: users},
}

func users(ctx context.Context) error {
	_, err := factories.User.Create(ctx, func(user *models.User) {
		user.Name = "Test User"
		user.Email = "test@example.com"
	})

	return err
}
```

<!-- To populate your database with every seeder in the list, run the `db:seed` command: -->
一覧の全シーダでデータを投入するには、`db:seed` コマンドを実行します。

```shell
laravel db:seed
```

<a name="writing-seeders"></a>
<!-- ## Writing seeders -->
## Writing seeders

<!-- A seeder's `Run` function takes a context and returns an error. The context carries the seeding run's transaction, so every row you write with that `ctx` commits or rolls back with the rest of the run. Inside a seeder, you may write rows with [models](models.md), the [query builder](queries.md), raw SQL, or [model factories](factories.md). The seeder's `Name` is the name you pass to `db:seed` to run it alone. For example, this seeder creates your application's default roles: -->
シーダの `Run` はコンテキストを受け取りエラーを返します。コンテキストにはシーディングのトランザクションが入り、その `ctx` で書く全行がほかの変更と一緒にコミットまたはロールバックされます。[models](models.md)、[query builder](queries.md)、生の SQL、[model factories](factories.md) を使用できます。`Name` は単独実行時に `db:seed` へ渡す名前です。次の例はデフォルトのロールを作成します。

```go
// database/seeders/roles.go
package seeders

import (
	"context"

	"go.laravel.com/db"
)

func roles(ctx context.Context) error {
	_, err := db.Table("roles").InsertOrIgnore(ctx,
		db.Values{"name": "admin"},
		db.Values{"name": "editor"},
		db.Values{"name": "viewer"},
	)

	return err
}
```

<!-- Because `InsertOrIgnore` skips a row that already exists (assuming a unique index on `name`), running this seeder again won't insert duplicate roles. -->
`InsertOrIgnore` は `name` に一意インデックスがある前提で既存行をスキップするため、再実行してもロールは重複しません。

<!-- A seeder's `ctx` reaches the rest of your application, as a [console command's](console.md) does, so you may call `config.From(ctx)`, `storage.From(ctx)`, and your models in a seeder: -->
シーダの `ctx` は [console command's](console.md) コンテキストと同様にアプリケーションへ渡されるため、`config.From(ctx)`、`storage.From(ctx)`、モデルを呼べます。

```go
disk := storage.From(ctx)
```

<a name="where-seeders-live"></a>
<!-- ### Where seeders live -->
### Where seeders live

<!-- New applications give each seeder a file of its own in `database/seeders`, and list them in `All` in `database/seeders/seeders.go`. Adding a seeder takes two steps: write its function, and add it to `All`. `db:seed` runs the seeders in the order of the list, so put a seeder after the seeders whose rows it needs: -->
新規アプリケーションは各シーダを `database/seeders` の別ファイルに置き、`database/seeders/seeders.go` の `All` に列挙します。追加には関数の作成と `All` への登録が必要です。`db:seed` は一覧順に動くので、依存する行を作るシーダの後ろに配置します。

```go
// database/seeders/seeders.go
var All = []laravel.Seeder{
	{Name: "users", Run: users},
	{Name: "roles", Run: roles},
	{Name: "posts", Run: posts},
}
```

<!-- New applications pass the list to Laravel in `bootstrap/app.go`: -->
新規アプリケーションは `bootstrap/app.go` で一覧を Laravel に渡します。

```go
// bootstrap/app.go
return laravel.Options{
	// ...
	Migrations: migrations.All,
	Seeders:    seeders.All,
}
```

<!-- An installed [package](packages.md#seeders) may add seeders of its own, such as a billing package's plans. `db:seed` runs the package's seeders before yours, so your seeders may use their rows. -->
インストールした [package](packages.md#seeders) は、課金パッケージのプランなど独自のシーダを追加できます。`db:seed` はそれらを先に実行するので、アプリケーションのシーダからその行を利用できます。

<a name="using-model-factories"></a>
<!-- ### Using model factories -->
### Using model factories

<!-- Writing out columns for dozens of records by hand quickly becomes tedious. You may use [model factories](factories.md#using-factories-in-seeders) inside seeders to generate realistic test data. For example, this seeder uses the `User` factory and a `Post` factory like the one in the factories guide to create ten users with five published posts each: -->
数十件のカラムを手書きするのは煩雑です。[model factories](factories.md#using-factories-in-seeders) を使えば現実的なデータを生成できます。次の例は `User` と、ガイドにあるような `Post` のファクトリで、10人のユーザーとそれぞれ5件の公開記事を作ります。

```go
// database/seeders/posts.go
package seeders

import (
	"context"

	"app/database/factories"
)

func posts(ctx context.Context) error {
	published := factories.Post.State(factories.Published)

	_, err := factories.User.Has("posts", 5, published).CreateMany(ctx, 10)

	return err
}
```

<!-- When seeding thousands of rows that you don't need back as models, call [`InsertMany`](factories.md#inserting-many-rows) on the factory instead of `CreateMany`, which writes many rows in each statement rather than one insert per model. -->
モデルとして受け取る必要のない数千行を投入する場合は、`CreateMany` の代わりに [`InsertMany`](factories.md#inserting-many-rows) を呼びます。モデルごとの挿入ではなく、各文で複数行を書き込みます。

<a name="calling-other-seeders"></a>
<!-- ### Calling other seeders -->
### Calling other seeders

<!-- When a seeder needs rows that another seeder writes, you may run the other seeder first. Call `laravel.CallSeeder` with the `ctx` your seeder received and the other seeder's name. The other seeder's rows join the run's transaction. -->
別シーダの行が必要なら先に実行できます。受け取った `ctx` とシーダ名で `laravel.CallSeeder` を呼ぶと、その行も同じ実行のトランザクションに参加します。

<!-- Each seeder runs at most once per `db:seed` run, even when `All` lists it and other seeders call it too. That means a seeder can safely call the seeders it depends on without creating duplicate records. For example, `comments` calls the `posts` seeder, so running `db:seed comments` on its own still has posts to comment on. It then uses a `Comment` factory like the one in the [factories guide's section on recycling models](factories.md#recycling-models) to spread three hundred comments over the existing users and posts: -->
各シーダは `All` に登録され他からも呼ばれていても、1回の `db:seed` で最大1回しか動きません。依存先を呼んでもレコードは重複しません。たとえば `comments` が `posts` を呼ぶので、`db:seed comments` だけでも対象記事が用意されます。その後 [factories guide's section on recycling models](factories.md#recycling-models) のような `Comment` ファクトリで、既存ユーザーと記事に300件のコメントを分散します。

```go
// database/seeders/comments.go
package seeders

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/model"

	"app/database/factories"
	"app/models"
)

func comments(ctx context.Context) error {
	if err := laravel.CallSeeder(ctx, "posts"); err != nil {
		return err
	}

	users, err := model.Query[models.User]().Get(ctx)
	if err != nil {
		return err
	}

	posts, err := model.Query[models.Post]().Get(ctx)
	if err != nil {
		return err
	}

	return factories.Comment.Recycle(users, posts).InsertMany(ctx, 300)
}
```

<!-- If you need a reusable helper that runs more than once with different arguments, such as creating two teams of different sizes, write a plain function that takes `ctx` and those values instead of a seeder, and call it from your seeders. Its writes join the run's transaction too. -->
異なる人数のチームを2つ作るなど、違う引数で何度も呼ぶヘルパが必要なら、シーダではなく `ctx` と値を受け取る通常の関数にして呼びます。その書き込みも同じトランザクションに参加します。

<a name="muting-model-events"></a>
<!-- ### Muting model events -->
### Muting model events

<!-- When seeding development data, you typically don't want model events firing side effects such as welcome emails. Set `WithoutEvents: true` on a seeder in `database/seeders/seeders.go` to mute [model events](models.md#muting-events) for the whole seeder, or wrap individual writes with `event.Muted(ctx)`: -->
開発データの投入では通常、ウェルカムメールなどモデルイベントの副作用は不要です。`database/seeders/seeders.go` のシーダに `WithoutEvents: true` を指定して全体の [model events](models.md#muting-events) を抑制するか、個々の書き込みを `event.Muted(ctx)` で包みます。

```go
// database/seeders/users.go
package seeders

import (
	"context"

	"go.laravel.com/event"

	"app/database/factories"
)

func users(ctx context.Context) error {
	_, err := factories.User.CreateMany(event.Muted(ctx), 50)

	return err
}
```

<!-- Model [hooks](models.md#hooks) still run, so fields set in a `Creating` hook (such as slugs) are still set. To mute the seeders that a seeder calls as well, pass `event.Muted(ctx)` to `laravel.CallSeeder`. -->
モデルの [hooks](models.md#hooks) は動くため、`Creating` フックのスラッグなどは設定されます。呼び出すシーダも抑制するには、`laravel.CallSeeder` に `event.Muted(ctx)` を渡します。

<a name="seeders-you-can-run-again"></a>
<!-- ### Seeders you can run again -->
### Seeders you can run again

<!-- Running the `users` seeder from the introduction twice fails on the `email` column's unique index, because the test user already exists. During local development, `migrate:fresh --seed` avoids this by starting from an empty database. For a seeder you intend to run in production, such as one that adds default roles, make it safe to run again with [`model.FirstOrCreate`](models.md#finding-or-creating-models), `model.UpdateOrCreate`, `model.Upsert`, or `InsertOrIgnore` (as in the `roles` seeder above). -->
冒頭の `users` を2回実行すると、ユーザーがすでに存在するため `email` の一意インデックスで失敗します。ローカルでは `migrate:fresh --seed` で空から始めて回避できます。基本ロール追加など本番用のシーダは、[`model.FirstOrCreate`](models.md#finding-or-creating-models)、`model.UpdateOrCreate`、`model.Upsert`、上の `roles` の `InsertOrIgnore` で安全に再実行できるようにします。

<!-- For example, this version of the `users` seeder looks up the test user by email address, and creates the user from both sets of values only when no row matches: -->
次の `users` シーダはメールで検索し、一致する行がない場合だけ両方の値を使ってユーザーを作ります。

```go
password, err := hash.Make(ctx, "password")
if err != nil {
	return err
}

_, _, err = model.FirstOrCreate[models.User](ctx,
	db.Values{"email": "test@example.com"},
	db.Values{"name": "Test User", "password": password},
)
```

<!-- Rows that your application needs before it can handle requests belong in a [migration](migrations.md) instead, so they're written once on every database, as part of every deployment. -->
リクエスト処理前に必須の行は [migration](migrations.md) に含め、各デプロイの一部としてすべてのデータベースに1回ずつ書き込むようにします。

<a name="running-seeders"></a>
<!-- ## Running seeders -->
## Running seeders

<!-- Run `db:seed` to run every seeder in `All`, or pass a seeder's name to run only that seeder: -->
`db:seed` は `All` の全シーダを実行し、名前を渡すとそのシーダだけを実行します。

```shell
laravel db:seed
laravel db:seed posts
```

<!-- `db:seed` prints each seeder as it finishes, with how long it took. A seeder that [calls another](#calling-other-seeders) finishes after the seeder it calls: -->
`db:seed` は各シーダの完了時に所要時間を表示します。[calls another](#calling-other-seeders) のように別シーダを呼ぶ場合、呼ばれた方が先に終了します。

```text
◆ roles  2.1ms
◆ posts  118.0ms
◆ comments  41.6ms
◆ Database seeded.
```

<!-- Laravel wraps each `db:seed` run in a single transaction, so if any seeder fails, Laravel rolls back everything the run wrote. On MySQL and MariaDB, statements that change a table, such as `TRUNCATE` or `CREATE TABLE`, commit the transaction early, so the rows written before them are kept. -->
Laravel は1回の `db:seed` を1トランザクションに含め、どれかが失敗するとその実行の書き込みをすべて戻します。MySQL と MariaDB では `TRUNCATE` や `CREATE TABLE` などが早期にコミットするため、その前の行は残ります。

<!-- If foreign key constraints make the order of your inserts difficult, wrap the writes in [`schema.WithoutForeignKeyConstraints`](schema.md#turning-foreign-key-checks-off). On PostgreSQL, this applies only to foreign keys created with `.Deferrable()`. -->
外部キー制約で挿入順が難しくなる場合は、[`schema.WithoutForeignKeyConstraints`](schema.md#turning-foreign-key-checks-off) で書き込みを包みます。PostgreSQL では `.Deferrable()` で作成した外部キーにのみ適用されます。

<a name="seeding-after-migrating"></a>
<!-- ### Seeding after migrating -->
### Seeding after migrating

<!-- To rebuild and seed your development database in one command, pass `--seed` to `migrate:fresh`, or pass `--seeder` with a seeder's name to run only that seeder. The `migrate` command accepts the same options: -->
再構築と投入を一度に行うには `migrate:fresh` に `--seed` を渡すか、`--seeder` に名前を指定します。`migrate` も同じオプションを受け取ります。

```shell
laravel migrate:fresh --seed
laravel migrate:fresh --seeder posts
```

<a name="choosing-a-connection"></a>
<!-- ### Choosing a connection -->
### Choosing a connection

<!-- Seeders write to your default database unless you name another [connection](database.md#using-more-than-one-database) with `--database`. While the command runs, the seeders' `ctx` carries a transaction on that connection, so your models and queries write to it: -->
`--database` で別の [connection](database.md#using-more-than-one-database) を指定しなければ、デフォルトへ書き込みます。実行中の `ctx` はその接続のトランザクションを保持し、モデルやクエリもそこへ書きます。

```shell
laravel db:seed --database reporting
```

<a name="forcing-seeders-to-run-in-production"></a>
<!-- ### Forcing seeders to run in production -->
### Forcing seeders to run in production

<!-- Because seeding can change or replace data, `db:seed` asks for confirmation in production. Pass `--force` to run without the prompt, such as in a deployment script. On a server, run your compiled binary instead of `laravel`: -->
データを変更、置換する可能性があるため、本番の `db:seed` は確認を求めます。デプロイスクリプトなどでは `--force` で確認を省略します。サーバーでは `laravel` ではなくコンパイル済みバイナリを使います。

```shell
./app db:seed roles --force
```

<a name="seeding-in-tests"></a>
<!-- ## Seeding in tests -->
## Seeding in tests

<!-- To run seeders inside your test suite (for a single test, or once for each copy of the test database), check out the [testing guide's section on seeding the database](testing.md#seeding-the-database). -->
単一テストや各テストデータベースのコピーで1回シーダを実行するには、[testing guide's section on seeding the database](testing.md#seeding-the-database) を参照してください。
