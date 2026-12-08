<!-- # Database: seeding -->
# Database: seeding

<!--
- [Introduction](#introduction)
- [Writing seeders](#writing-seeders)
    - [Writing many rows](#writing-many-rows)
    - [Calling other seeders](#calling-other-seeders)
    - [Seeders you can run again](#seeders-you-can-run-again)
- [Running seeders](#running-seeders)
    - [Seeding after migrating](#seeding-after-migrating)
    - [Choosing a connection](#choosing-a-connection)
    - [Forcing seeders to run in production](#forcing-seeders-to-run-in-production)
- [Seeding in tests](#seeding-in-tests)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Writing seeders](#writing-seeders)
    - [Writing many rows](#writing-many-rows)
    - [Calling other seeders](#calling-other-seeders)
    - [Seeders you can run again](#seeders-you-can-run-again)
- [Running seeders](#running-seeders)
    - [Seeding after migrating](#seeding-after-migrating)
    - [Choosing a connection](#choosing-a-connection)
    - [Forcing seeders to run in production](#forcing-seeders-to-run-in-production)
- [Seeding in tests](#seeding-in-tests)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- A fresh database is empty, so a new teammate who clones your application has nothing to work with, and every page that lists products shows an empty state. Laravel lets you fill the database with seeders. For example, one seeder might create the roles your application expects, and another might add a catalog of products for you to browse while you develop. -->
作成直後のデータベースは空なので、アプリケーションをクローンした新しいチームメンバーには作業に使えるデータがなく、商品一覧を表示するどのページも空の状態になります。Laravelでは、シーダーを使ってデータベースにデータを投入できます。たとえば、あるシーダーでアプリケーションが想定するロールを作成し、別のシーダーで開発中に閲覧できる商品カタログを追加できます。

<!-- A seeder is a named function that writes rows. Like [migrations](migrations.md), seeders are listed in one place, `database/seeders/seeders.go`, and the `db:seed` command runs them in the order of the list: -->
シーダーは、行を書き込む名前付きの関数です。[migrations](migrations.md)と同様に、シーダーは`database/seeders/seeders.go`という1か所にまとめてリスト化され、`db:seed`コマンドによってリストの順序で実行されます。

```go
// database/seeders/seeders.go
package seeders

import laravel "github.com/laravel/go-framework"

var All = []laravel.Seeder{
	{Name: "roles", Run: roles},
	{Name: "products", Run: products},
}
```

<!-- New applications pass the list to Laravel in `bootstrap/app.go`: -->
新しいアプリケーションでは、`bootstrap/app.go`でこのリストをLaravelに渡します。

```go
return laravel.Options{
	// ...
	Migrations: migrations.All,
	Seeders:    seeders.All,
}
```

<!-- To run every seeder in the list, use the `db:seed` command: -->
リスト内のすべてのシーダーを実行するには、`db:seed`コマンドを使います。

```shell
go run . db:seed
```

<a name="writing-seeders"></a>
<!-- ## Writing seeders -->
## Writing seeders

<!-- A seeder's `Run` function takes a context and returns an error. The context carries the seeding run's transaction, so every row you write with that context commits or rolls back with the rest of the run. You may write rows with [models](models.md), the [query builder](queries.md), or raw SQL. Give each seeder a file of its own in `database/seeders`. For example, this seeder creates the roles your application expects: -->
シーダーの`Run`関数は、コンテキストを受け取り、エラーを返します。コンテキストはシーディング実行のトランザクションを保持するため、そのコンテキストを使って書き込むすべての行は、同じ実行内のほかの処理とともにコミットまたはロールバックされます。行の書き込みには、[models](models.md)、[query builder](queries.md)、または生のSQLを使えます。`database/seeders`内に、シーダーごとに専用のファイルを用意してください。たとえば、このシーダーはアプリケーションが想定するロールを作成します。

```go
// database/seeders/roles.go
package seeders

import (
	"context"

	"github.com/laravel/go-framework/db"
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

<!-- Then add the seeder to `All`, as `{Name: "roles", Run: roles}`. If you call a helper function of your own with `ctx`, the helper's writes join the run's transaction too. -->
次に、シーダーを`{Name: "roles", Run: roles}`として`All`に追加します。`ctx`を渡して独自のヘルパー関数を呼び出すと、そのヘルパーによる書き込みも実行中のトランザクションに参加します。

<!-- A seeder's `ctx` reaches the rest of your application, as a [console command's](console.md) does, so you may call `config.From(ctx)` or `storage.From(ctx)` in a seeder. -->
シーダーの`ctx`は、[console command's](console.md)と同様にアプリケーションのほかの部分にも届くため、シーダー内で`config.From(ctx)`や`storage.From(ctx)`を呼び出せます。

<!-- When a seeder writes through the `model` package, Laravel runs the models' [hooks](models.md#hooks), so a slug that a `Creating` hook sets is set on seeded rows too. Laravel also dispatches model events, and a listener might send a welcome email to every seeded user. To write without events, pass the writes `event.Muted(ctx)`. For example, this seeder creates a user without dispatching events, and hashes the user's password with your application's [hasher](hashing.md), so the hash uses the rounds that `BCRYPT_ROUNDS` sets: -->
シーダーが `model` パッケージを通じて書き込むと、Laravel はモデルの [hooks](models.md#hooks) を実行するため、`Creating` フックで設定するスラッグはシードされた行にも設定されます。Laravel はモデルイベントもディスパッチするため、リスナーがシードされたすべてのユーザーにウェルカムメールを送信する可能性があります。イベントなしで書き込むには、書き込み処理に `event.Muted(ctx)` を渡します。たとえば、次のシーダーはイベントをディスパッチせずにユーザーを作成し、アプリケーションの [hasher](hashing.md) でユーザーのパスワードをハッシュ化するため、ハッシュには `BCRYPT_ROUNDS` で設定されたラウンド数が使用されます:

```go
// database/seeders/users.go
package seeders

import (
	"context"

	"github.com/laravel/go-framework/event"
	"github.com/laravel/go-framework/hash"
	"github.com/laravel/go-framework/model"

	"app/models"
)

func users(ctx context.Context) error {
	password, err := hash.Make(ctx, "password")
	if err != nil {
		return err
	}

	user := models.User{Name: "Taylor", Email: "taylor@laravel.com", Password: password}

	return model.Create(event.Muted(ctx), &user)
}
```

<a name="writing-many-rows"></a>
<!-- ### Writing many rows -->
### Writing many rows

<!-- Writing out fifty products by hand is tedious, so build them in a loop instead. For example, this seeder creates fifty products with the `Product` model from the [models guide](models.md#upserts), each with a random price: -->
50 個の商品を手作業で書き出すのは面倒なので、代わりにループで作成します。たとえば、次のシーダーは [models guide](models.md#upserts) の `Product` モデルを使って、それぞれランダムな価格を持つ 50 個の商品を作成します:

```go
// database/seeders/products.go
package seeders

import (
	"context"
	"fmt"
	"math/rand/v2"

	"github.com/laravel/go-framework/model"

	"app/models"
)

func products(ctx context.Context) error {
	for i := range 50 {
		product := models.Product{
			SKU:   fmt.Sprintf("SKU-%03d", i+1),
			Name:  fmt.Sprintf("Product %d", i+1),
			Price: rand.Int64N(10_000) + 100,
		}
		if err := model.Create(ctx, &product); err != nil {
			return err
		}
	}

	return nil
}
```

<!-- If you'd like realistic values in each column, such as names and email addresses, use [model factories](factories.md#using-factories-in-seeders). A user factory also hashes the password once and reuses the hash for every user it creates. -->
名前やメールアドレスなど、各カラムに現実的な値を設定したい場合は、[model factories](factories.md#using-factories-in-seeders) を使用します。ユーザーファクトリは、パスワードを一度だけハッシュ化し、作成するすべてのユーザーにそのハッシュを再利用します。

<!-- `model.Create` runs one insert for each product. When you seed thousands of rows and don't need them back as models, build a slice and pass it to [`model.InsertMany`](models.md#creating-many-models), which writes many rows in each statement. `InsertMany` sets the timestamps, but runs no hooks and dispatches no events. -->
`model.Create` は商品ごとに 1 回の挿入を実行します。数千行をシードし、それらをモデルとして取得する必要がない場合は、スライスを作成して [`model.InsertMany`](models.md#creating-many-models) に渡します。これは各ステートメントで複数の行を書き込みます。`InsertMany` はタイムスタンプを設定しますが、フックは実行せず、イベントもディスパッチしません。

<a name="calling-other-seeders"></a>
<!-- ### Calling other seeders -->
### Calling other seeders

<!-- When a seeder needs rows that another seeder writes, you may run the other seeder first. For example, comments need posts to belong to. Call `laravel.CallSeeder` with your `ctx` and the other seeder's name. The other seeder's rows join the run's transaction: -->
シーダーが別のシーダーの書き込む行を必要とする場合は、その別のシーダーを先に実行できます。たとえば、コメントには所属先の投稿が必要です。`ctx` と別のシーダーの名前を指定して `laravel.CallSeeder` を呼び出します。別のシーダーの行は、その実行のトランザクションに加わります:

```go
// database/seeders/comments.go
package seeders

import (
	"context"

	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/db"
)

func comments(ctx context.Context) error {
	if err := laravel.CallSeeder(ctx, "posts"); err != nil {
		return err
	}

	var posts []int64
	if err := db.Table("posts").Pluck(ctx, "id", &posts); err != nil {
		return err
	}
	for _, post := range posts {
		if err := db.Table("comments").Insert(ctx, db.Values{"post_id": post, "body": "First!"}); err != nil {
			return err
		}
	}

	return nil
}
```

<!-- Each seeder runs at most once each time you seed, even when `All` lists the seeder and other seeders call it too. So `go run . db:seed comments` seeds the posts first, and `go run . db:seed` with `posts` and `comments` both in `All` still writes the posts only once. The seeder you call runs with the `ctx` you pass, so passing `event.Muted(ctx)` mutes that seeder's events too. -->
各シーダーは、`All` に登録され、ほかのシーダーからも呼び出される場合でも、シードするたびに最大 1 回だけ実行されます。そのため、`go run . db:seed comments` は最初に投稿をシードし、`posts` と `comments` の両方が `All` に含まれる状態で `go run . db:seed` を実行しても、投稿は 1 回しか書き込まれません。呼び出したシーダーは渡された `ctx` で実行されるため、`event.Muted(ctx)` を渡すと、そのシーダーのイベントも抑制されます。

<!-- `CallSeeder` returns an error for a name that isn't one of your seeders. It needs a seeding run's `ctx`, so call it from a seeder, not from a command or a handler. -->
`CallSeeder` は、シーダーのいずれにも該当しない名前に対してエラーを返します。シード実行の `ctx` が必要なので、コマンドやハンドラからではなく、シーダーから呼び出してください。

<!-- When two seeders need similar rows with different values, such as two teams of different sizes, write a plain function that takes those values as arguments, and call the function from both seeders. -->
規模の異なる 2 つのチームなど、2 つのシーダーが異なる値を持つ同様の行を必要とする場合は、それらの値を引数として受け取る通常の関数を作成し、両方のシーダーからその関数を呼び出します。

<a name="seeders-you-can-run-again"></a>
<!-- ### Seeders you can run again -->
### Seeders you can run again

<!-- Running the products seeder twice fails on the `sku` column's unique index, because the products already exist. During development, that's rarely a problem, because `migrate:fresh --seed` starts from an empty database. -->
productsシーダーを2回実行すると、商品がすでに存在するため、`sku`カラムの一意インデックスに違反して失敗します。開発中は、`migrate:fresh --seed`が空のデータベースから開始するため、これが問題になることはほとんどありません。

<!-- A seeder you run in production, such as one that adds new roles, should be safe to run again. Find or create its rows with [`model.FirstOrCreate`](models.md#finding-or-creating-models), `model.UpdateOrCreate`, or `model.Upsert`, or insert them with `InsertOrIgnore`, as the `roles` seeder on this page does. Each of these functions needs a unique index on the columns that identify a row. -->
新しいロールを追加するシーダーなど、本番環境で実行するシーダーは、安全に再実行できるようにする必要があります。[`model.FirstOrCreate`](models.md#finding-or-creating-models)、`model.UpdateOrCreate`、または`model.Upsert`で行を検索または作成するか、このページの`roles`シーダーと同様に、`InsertOrIgnore`で行を挿入してください。これらの関数はいずれも、行を識別するカラムに一意インデックスが必要です。

<!-- Rows that your code needs before it can run, such as a setting it reads on every request, belong in a [migration](migrations.md) instead. A migration runs once on every database, as part of every deploy. -->
リクエストごとに読み取る設定など、コードを実行する前に必要な行は、代わりに[migration](migrations.md)に含めます。マイグレーションは、各デプロイの一環として、すべてのデータベースで1回実行されます。

<a name="running-seeders"></a>
<!-- ## Running seeders -->
## Running seeders

<!-- `db:seed` runs every seeder in `All`, in order. To run only one seeder, pass its name: -->
`db:seed`は、`All`内のすべてのシーダーを順番に実行します。1つのシーダーだけを実行するには、その名前を渡します。

```shell
go run . db:seed
go run . db:seed roles
```

<!-- `db:seed` prints each seeder as it starts: -->
`db:seed`は、各シーダーの開始時にそのシーダーを出力します。

```text
◇ Seeding `roles`...
◇ Seeding `products`...
◆ Database seeded.
```

<!-- When you run one seeder alone, the seeders listed before it don't run, so the rows it needs, such as the users that posts belong to, must already exist. To make a seeder bring its own dependencies, call them with [`CallSeeder`](#calling-other-seeders). -->
シーダーを1つだけ実行すると、その前にリストされているシーダーは実行されません。そのため、投稿の所属先となるユーザーなど、そのシーダーが必要とする行は、すでに存在している必要があります。シーダー自身が依存先を用意するようにするには、[`CallSeeder`](#calling-other-seeders)でそれらを呼び出します。

<!-- An installed [package](packages.md#seeders) may add seeders of its own, such as a billing package's plans. `db:seed` runs the package's seeders before yours, so your seeders may use their rows. -->
インストールされた[package](packages.md#seeders)は、課金パッケージのプランなど、独自のシーダーを追加することがあります。`db:seed`は、パッケージのシーダーを自作のシーダーより先に実行するため、自作のシーダーでそれらの行を利用できます。

<!-- Every seeder in a run shares one transaction, so if one seeder fails, Laravel keeps nothing that any seeder wrote. Fix the seeder, and run `db:seed` again. On MySQL and MariaDB, a statement that changes a table, such as `truncate`, commits the transaction early, so the rows written before that statement stay. -->
1回の実行に含まれるすべてのシーダーは1つのトランザクションを共有するため、1つのシーダーが失敗すると、Laravelはどのシーダーが書き込んだ内容も保持しません。シーダーを修正し、`db:seed`を再実行してください。MySQLとMariaDBでは、`truncate`などのテーブルを変更する文がトランザクションを早期にコミットするため、その文より前に書き込まれた行は残ります。

<a name="seeding-after-migrating"></a>
<!-- ### Seeding after migrating -->
### Seeding after migrating

<!-- To rebuild your development database and seed it in one step, pass `--seed` to `migrate:fresh`. `migrate` takes `--seed` too, and seeds the database after it runs the pending migrations: -->
開発用データベースの再構築とシーディングを一度に行うには、`migrate:fresh`に`--seed`を渡します。`migrate`も`--seed`を受け取り、未実行のマイグレーションを実行した後にデータベースをシーディングします。

```shell
go run . migrate:fresh --seed
```

<!-- To run one seeder instead of every seeder in `All`, such as the seeder that fills your posts, pass its name to `--seeder`. Laravel checks the name before it migrates, so a misspelled seeder doesn't leave you with an empty database: -->
`All`内のすべてのシーダーではなく、投稿データを投入するシーダーなど、1つのシーダーを実行するには、その名前を`--seeder`に渡します。Laravelはマイグレーションの前に名前を確認するため、シーダー名のスペルを間違えてもデータベースが空になることはありません。

```shell
go run . migrate:fresh --seeder posts
```

<a name="choosing-a-connection"></a>
<!-- ### Choosing a connection -->
### Choosing a connection

<!-- Seeders write to the default database. To seed another [connection](database.md#using-more-than-one-database), such as a reporting database, pass its name to `--database`. The seeders' `ctx` then carries a transaction on that connection: -->
シーダーはデフォルトのデータベースに書き込みます。レポート用データベースなど、別の[connection](database.md#using-more-than-one-database)にシーディングするには、その名前を`--database`に渡します。すると、シーダーの`ctx`がその接続上のトランザクションを保持します。

```shell
go run . db:seed --database reporting
```

<a name="forcing-seeders-to-run-in-production"></a>
<!-- ### Forcing seeders to run in production -->
### Forcing seeders to run in production

<!-- Seeding can change or replace data, so `db:seed` asks for confirmation in production, as `migrate` does. To seed without the prompt, such as in a deploy script, pass `--force`. On a server, run your compiled binary instead of `go run .`: -->
シーディングはデータを変更または置き換える可能性があるため、`db:seed`は`migrate`と同様に、本番環境では確認を求めます。デプロイスクリプトなどで確認プロンプトを表示せずにシーディングするには、`--force`を渡します。サーバーでは、`go run .`の代わりにコンパイル済みのバイナリを実行してください。

```shell
./app db:seed roles --force
```

<a name="seeding-in-tests"></a>
<!-- ## Seeding in tests -->
## Seeding in tests

<!-- A test that checks a page of products needs products in the database. The test client's `Seed` method runs your seeders by name in the test's transaction. With [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database), Laravel rolls back that transaction when the test ends, so the seeded rows disappear. With no names, `Seed` runs every seeder, as `db:seed` does: -->
商品ページを確認するテストには、データベース内に商品が必要です。テストクライアントの`Seed`メソッドは、テストのトランザクション内で、名前を指定したシーダーを実行します。[`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database)を使用すると、Laravelはテスト終了時にそのトランザクションをロールバックするため、シーディングで追加した行は削除されます。名前を指定しない場合、`Seed`は`db:seed`と同様に、すべてのシーダーを実行します。

```go
// tests/feature/products_test.go
package feature_test

import (
	"testing"

	"app/tests"
)

func TestTheCatalogListsTheProducts(t *testing.T) {
	client := tests.New(t)

	client.Seed("products").Get("/products").AssertOK()
	client.AssertDatabaseCount("products", 50)
}
```

<!-- When most of your tests need the same rows, such as your roles, you may seed each copy of the test database once, right after its migrations, with `laraveltest.SeedOnce("roles")`. To learn where to pass that option, check out the [testing guide's section on seeding the database](testing.md#seeding-the-database). -->
ほとんどのテストでロールなどの同じ行が必要な場合は、`laraveltest.SeedOnce("roles")`を使用して、テストデータベースの各コピーに対し、マイグレーションの直後に一度だけシーディングできます。このオプションをどこに渡すかについては、[testing guide's section on seeding the database](testing.md#seeding-the-database)を参照してください。
