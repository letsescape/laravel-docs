<!-- # Database -->
# Database

<!--
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Drivers](#drivers)
    - [SQLite](#sqlite)
    - [The connection pool](#the-connection-pool)
    - [Time precision](#time-precision)
    - [Driver options](#driver-options)
- [Running queries](#running-queries)
    - [Running a select query](#running-a-select-query)
    - [Running insert, update, and delete statements](#running-insert-update-and-delete-statements)
    - [Binding values](#binding-values)
    - [Mapping rows to structs](#mapping-rows-to-structs)
    - [Returning inserted IDs](#returning-inserted-ids)
    - [JSON columns and types of your own](#json-columns-and-types-of-your-own)
    - [Dates, times, and decimals](#dates-times-and-decimals)
    - [Handling errors](#handling-errors)
- [Transactions](#transactions)
    - [Handling deadlocks](#handling-deadlocks)
    - [Managing a transaction yourself](#managing-a-transaction-yourself)
    - [Work after the commit](#after-commit-work)
    - [Work outside the transaction](#work-outside-the-transaction)
- [Using more than one database](#using-more-than-one-database)
    - [Opening databases at runtime](#opening-databases-at-runtime)
- [Read and write connections](#read-and-write-connections)
- [Queries outside a request](#queries-outside-a-request)
- [Logging queries](#logging-queries)
- [Listening for queries](#listening-for-queries)
- [Using database/sql directly](#using-databasesql-directly)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Drivers](#drivers)
    - [SQLite](#sqlite)
    - [The connection pool](#the-connection-pool)
    - [Time precision](#time-precision)
    - [Driver options](#driver-options)
- [Running queries](#running-queries)
    - [Running a select query](#running-a-select-query)
    - [Running insert, update, and delete statements](#running-insert-update-and-delete-statements)
    - [Binding values](#binding-values)
    - [Mapping rows to structs](#mapping-rows-to-structs)
    - [Returning inserted IDs](#returning-inserted-ids)
    - [JSON columns and types of your own](#json-columns-and-types-of-your-own)
    - [Dates, times, and decimals](#dates-times-and-decimals)
    - [Handling errors](#handling-errors)
- [Transactions](#transactions)
    - [Handling deadlocks](#handling-deadlocks)
    - [Managing a transaction yourself](#managing-a-transaction-yourself)
    - [Work after the commit](#after-commit-work)
    - [Work outside the transaction](#work-outside-the-transaction)
- [Using more than one database](#using-more-than-one-database)
    - [Opening databases at runtime](#opening-databases-at-runtime)
- [Read and write connections](#read-and-write-connections)
- [Queries outside a request](#queries-outside-a-request)
- [Logging queries](#logging-queries)
- [Listening for queries](#listening-for-queries)
- [Using database/sql directly](#using-databasesql-directly)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Almost every web application stores its data in a database. Laravel supports PostgreSQL, MySQL, MariaDB, and SQLite, and gives you three ways to work with them: raw SQL, the [query builder](queries.md), and [models](models.md). All three find the database in the context you run them with, and join the transaction that context is in. -->
ほぼすべてのWebアプリケーションは、データをデータベースに保存します。LaravelはPostgreSQL、MySQL、MariaDB、SQLiteをサポートし、それらを扱うための3つの方法を提供します。生のSQL、[query builder](queries.md)、[models](models.md)です。いずれも、実行時に渡されるコンテキストからデータベースを見つけ、そのコンテキストが属するトランザクションに参加します。

<!-- Most of your application's queries will go through models and the query builder. This guide covers connecting to your database, the raw SQL you'll write when a query is easier to say in SQL, and transactions. To create and change tables, write [migrations](migrations.md). -->
アプリケーションのクエリの大半は、モデルとクエリビルダーを通じて実行されます。このガイドでは、データベースへの接続、クエリをSQLで表現するほうが簡単な場合に記述する生のSQL、そしてトランザクションについて説明します。テーブルを作成・変更するには、[migrations](migrations.md)を記述します。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- `DATABASE_URL` in your `.env` file names the database. A new application points it at PostgreSQL: -->
`.env`ファイルの`DATABASE_URL`でデータベースを指定します。新しいアプリケーションでは、PostgreSQLを指すように設定されています:

```ini
DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

<!-- When your application defines [named connections](#using-more-than-one-database), `DB_CONNECTION` may name one of them as the default database instead, such as to switch between a local SQLite file and PostgreSQL. The named connection's URL and settings then replace `DATABASE_URL`'s: -->
アプリケーションで[named connections](#using-more-than-one-database)を定義している場合、`DB_CONNECTION`でそのうちの1つをデフォルトのデータベースとして指定することもできます。たとえば、ローカルのSQLiteファイルとPostgreSQLを切り替える場合に使えます。その場合、指定した接続のURLと設定が、`DATABASE_URL`のものに置き換わります:

```ini
DB_CONNECTION=sqlite
```

<!-- If `DB_CONNECTION` names a connection that your application doesn't define, the application refuses to start, and the error names the missing connection. -->
`DB_CONNECTION`がアプリケーションで定義されていない接続を指定している場合、アプリケーションは起動を拒否し、エラーには存在しない接続の名前が示されます。

<!-- Tests ignore `DB_CONNECTION`, because [`RefreshDatabase`](#testing) names its test database after `DATABASE_URL`. To run your tests on another database, set `DATABASE_URL` for that run: -->
テストでは`DB_CONNECTION`が無視されます。これは、[`RefreshDatabase`](#testing)が`DATABASE_URL`に基づいてテスト用データベースに名前を付けるためです。別のデータベースでテストを実行するには、その実行時に`DATABASE_URL`を設定します:

```shell
DATABASE_URL=mysql://root@127.0.0.1/laravel go test ./...
```

<!-- The URL's scheme picks the driver: `postgres://`, `mysql://`, `mariadb://`, or `sqlite:`. MySQL and MariaDB share a driver, but each one accepts some SQL that the other rejects. For a MariaDB server, use `mariadb://` so the query builder writes MariaDB's SQL. -->
URLのスキームによってドライバーが選択されます。`postgres://`、`mysql://`、`mariadb://`、`sqlite:`のいずれかです。MySQLとMariaDBはドライバーを共有していますが、それぞれ相手が受け付けないSQLの一部を受け付けます。MariaDBサーバーには`mariadb://`を使用して、クエリビルダーがMariaDBのSQLを生成するようにしてください。

<a name="drivers"></a>
<!-- ### Drivers -->
### Drivers

<!-- Each driver is a package of its own, so your program compiles only the drivers you use. List the drivers your application needs in the `Drivers` field of its options in `bootstrap/app.go`. New applications list the PostgreSQL driver: -->
各ドライバーは独立したパッケージなので、プログラムでは使用するドライバーだけがコンパイルされます。アプリケーションに必要なドライバーを、`bootstrap/app.go` 内のオプションの `Drivers` フィールドに列挙してください。新しいアプリケーションでは、PostgreSQL ドライバーが列挙されています:

```go
// bootstrap/app.go
package bootstrap

import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/db/postgres"

	"app/database/migrations"
	"app/database/seeders"
)

func Options() laravel.Options {
	return laravel.Options{
		// ...
		Drivers:    []db.Driver{postgres.Driver},
		Migrations: migrations.All,
		Seeders:    seeders.All,
	}
}
```

<!--
| Package | Driver | Databases | URL schemes |
| --- | --- | --- | --- |
| `db/postgres` | `postgres.Driver` | PostgreSQL | `postgres://`, `postgresql://` |
| `db/mysql` | `mysql.Driver` | MySQL and MariaDB | `mysql://`, `mariadb://` |
| `db/sqlite` | `sqlite.Driver` | SQLite | `sqlite:` |
-->
| パッケージ | ドライバー | データベース | URLスキーム |
| --- | --- | --- | --- |
| `db/postgres` | `postgres.Driver` | ポストグレスキューエル | `postgres://`, `postgresql://` |
| `db/mysql` | `mysql.Driver` | MySQL および MariaDB | `mysql://`, `mariadb://` |
| `db/sqlite` | `sqlite.Driver` | エスキューライト | `sqlite:` |

<!-- If `DATABASE_URL` uses a scheme that no driver in the list handles, the application refuses to start, and the error names the driver to add. -->
`DATABASE_URL` がリスト内のどのドライバーも対応していないスキームを使用している場合、アプリケーションは起動せず、追加すべきドライバーの名前がエラーに表示されます。

<a name="sqlite"></a>
<!-- ### SQLite -->
### SQLite

<!-- SQLite keeps the whole database in one file and needs no database server, so it's a good fit for local development and small applications. Its driver is written in Go, so it needs no C compiler. To use it instead of PostgreSQL, list `sqlite.Driver` in place of `postgres.Driver` in `bootstrap/app.go`, then point `DATABASE_URL` at the file: -->
SQLite はデータベース全体を 1 つのファイルに保存し、データベースサーバーを必要としないため、ローカル開発や小規模なアプリケーションに適しています。ドライバーは Go で書かれているため、C コンパイラーも不要です。PostgreSQL の代わりに使用するには、`bootstrap/app.go` 内の `postgres.Driver` を `sqlite.Driver` に置き換えて指定し、`DATABASE_URL` がそのファイルを指すようにします。

```ini
DATABASE_URL=sqlite:storage/database.sqlite
```

<!-- The path is relative to your application's [base path](configuration.md#the-base-path), and a URL such as `sqlite:///var/data/app.sqlite` holds an absolute path. Laravel creates the file on first use, but the directory must already exist. Laravel turns on foreign key constraints for SQLite connections, so SQLite enforces them as the other databases do. -->
パスはアプリケーションの [base path](configuration.md#the-base-path) からの相対パスで、`sqlite:///var/data/app.sqlite` のような URL には絶対パスが含まれます。Laravel は初回使用時にファイルを作成しますが、ディレクトリはあらかじめ存在している必要があります。Laravel は SQLite 接続で外部キー制約を有効にするため、SQLite でもほかのデータベースと同様に外部キー制約が適用されます。

<a name="the-connection-pool"></a>
<!-- ### The connection pool -->
### The connection pool

<!-- Laravel keeps a pool of up to 10 open connections, which is fine for most applications. A busy server may need more, as long as your database server allows that many connections from every copy of your application combined. Set `DB_MAX_CONNECTIONS` to change the limit: -->
Laravel は最大 10 個の開いた接続をプールに保持します。これはほとんどのアプリケーションに適した数です。負荷の高いサーバーでは、より多くの接続が必要になる場合があります。ただし、アプリケーションのすべてのコピーからの接続を合計しても、データベースサーバーが許容する接続数に収まる必要があります。上限を変更するには、`DB_MAX_CONNECTIONS` を設定します。

```ini
DB_MAX_CONNECTIONS=25
```

<!-- Laravel opens a connection the first time a query needs one, so a database that's down doesn't stop your application from starting. -->
Laravel はクエリが初めて接続を必要としたときに接続を開くため、データベースが停止していてもアプリケーションの起動は妨げられません。

<a name="time-precision"></a>
<!-- ### Time precision -->
### Time precision

<!-- Laravel keeps times to the microsecond, the finest that PostgreSQL and MySQL store. Before a query writes a `time.Time`, Laravel truncates it to that precision instead of letting the database round it, and the [schema builder's](schema.md#column-types) time columns keep the same number of digits. That way, a row written at `date.Now(ctx)` is never stored a moment in the future, so a query for the rows up to now always finds it. -->
Laravel は、PostgreSQL と MySQL が保存できる最も細かい精度であるマイクロ秒単位で時刻を保持します。クエリが `time.Time` を書き込む前に、Laravel はデータベースに丸めさせる代わりに、その精度で切り捨てます。また、[schema builder's](schema.md#column-types) の時刻カラムも同じ桁数を保持します。これにより、`date.Now(ctx)` の時刻で書き込まれた行が、わずかでも未来の時刻として保存されることはなく、現在までの行を取得するクエリで必ず見つかります。

<!-- To keep whole seconds instead, or any number of fractional digits from `0` to `6`, set `DB_TIME_PRECISION`: -->
代わりに秒単位で保持するか、小数点以下を `0` から `6` までの任意の桁数で保持するには、`DB_TIME_PRECISION` を設定します。

```ini
DB_TIME_PRECISION=0
```

<!-- For a [named connection](#using-more-than-one-database), set the `TimePrecision` field of its `config.Connection`, such as `time.Second`. If you change the precision after your migrations have run, write a migration that changes your time columns with `.Precision(n).Change()`, because a column with fewer digits than its connection rounds the times it receives. -->
[named connection](#using-more-than-one-database) の場合は、`time.Second` のように、その `config.Connection` の `TimePrecision` フィールドを設定します。マイグレーションの実行後に精度を変更する場合は、`.Precision(n).Change()` を使って時刻カラムを変更するマイグレーションを記述してください。接続よりも桁数の少ないカラムは、受け取った時刻を丸めるためです。

<a name="driver-options"></a>
<!-- ### Driver options -->
### Driver options

<!-- Your database host may require TLS, or you may want a shorter connection timeout than the default. Put settings like these in the URL's query string. Each driver reads its own parameter names: -->
データベースホストが TLS を要求する場合や、接続タイムアウトをデフォルトより短くしたい場合があります。このような設定は URL のクエリ文字列に指定します。各ドライバーは、それぞれ固有のパラメーター名を読み取ります。

```ini
# PostgreSQL
DATABASE_URL=postgres://app:secret@db.internal/app?sslmode=require

# MySQL and MariaDB
DATABASE_URL=mysql://app:secret@db.internal/app?tls=true
```

<!-- PostgreSQL takes the same parameters as its `psql` tool, such as `sslmode` and `connect_timeout`. MySQL and MariaDB take the [options of Go's MySQL driver](https://github.com/go-sql-driver/mysql#parameters), such as `tls` and `timeout`. -->
PostgreSQL は、`sslmode` や `connect_timeout` など、`psql` ツールと同じパラメーターを受け付けます。MySQL と MariaDB は、`tls` や `timeout` などの [options of Go's MySQL driver](https://github.com/go-sql-driver/mysql#parameters) を受け付けます。

<!-- If your password contains characters such as `@`, `/`, or `:`, percent-encode it in the URL, so `p@ss` becomes `p%40ss`. -->
パスワードに `@`、`/`、`:` などの文字が含まれている場合は、URL 内でパーセントエンコードしてください。そのため、`p@ss` は `p%40ss` になります。

<a name="running-queries"></a>
<!-- ## Running queries -->
## Running queries

<!-- Once `DATABASE_URL` is set, you may run SQL with `db.Select`, `db.SelectOne`, and `db.Exec`. Write a `?` in the SQL for each value. Laravel binds each value as a query parameter, so a value can never inject SQL. For example, this handler shows a user by the ID in the URL, and responds with a `404` when there's no such user: -->
`DATABASE_URL` を設定すると、`db.Select`、`db.SelectOne`、`db.Exec` で SQL を実行できます。各値に対応する `?` を SQL 内に記述してください。Laravel は各値をクエリパラメーターとしてバインドするため、値によって SQL が注入されることはありません。たとえば、このハンドラーは URL 内の ID に該当するユーザーを表示し、そのようなユーザーが存在しない場合は `404` を返します。

```go
// handlers/users/users.go
package users

import (
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	id, err := r.PathInt("user")
	if err != nil {
		return web.Fail(err)
	}

	var user models.User
	if err := db.SelectOne(r, &user, "select * from users where id = ?", id); err != nil {
		return web.Fail(err)
	}

	return web.JSON(user)
}
```

<!-- `?` works on every database. On PostgreSQL, Laravel numbers the placeholders `$1`, `$2`, and so on before it sends the query, so that's what you'll see in its errors and your log. -->
`?` はすべてのデータベースで使用できます。PostgreSQL では、Laravel がクエリを送信する前にプレースホルダーに `$1`、`$2` のように番号を付けるため、エラーやログにはその形式で表示されます。

<!-- The request is a `context.Context` that carries the application, and `db` finds your database through that context. Pass the request to every query, so the query also stops when [the request ends](context.md#when-a-request-ends). Code below your handlers takes a `context.Context` rather than the request, and runs its queries with that context: -->
リクエストはアプリケーションを保持する `context.Context` であり、`db` はそのコンテキストを通じてデータベースを見つけます。[the request ends](context.md#when-a-request-ends)ときにクエリも停止するように、すべてのクエリにリクエストを渡してください。ハンドラーから呼び出される下位のコードは、リクエストの代わりに `context.Context` を受け取り、そのコンテキストでクエリを実行します。

```go
// orders/orders.go
package orders

import (
	"context"

	"github.com/laravel/go-framework/db"
)

func Ship(ctx context.Context, id int64) error {
	_, err := db.Exec(ctx, "update orders set status = 'shipped' where id = ?", id)

	return err
}
```

<!-- A handler calls `orders.Ship(r, id)`. Console commands, queued jobs, listeners, and tests also receive a context that carries the application, so they may call `orders.Ship` too. When the caller is inside a [transaction](#transactions), the function's queries join that transaction. -->
ハンドラーは `orders.Ship(r, id)` を呼び出します。コンソールコマンド、キューに入れられたジョブ、リスナー、テストもアプリケーションを保持するコンテキストを受け取るため、`orders.Ship` を呼び出すことができます。呼び出し元が [transaction](#transactions) 内にある場合、この関数のクエリはそのトランザクションに参加します。

<!-- The [query builder](queries.md) and [models](models.md) also find your database through the context. You build a query without a connection, and the query runs on the database of the context you pass to the method that runs it, such as `Update`: -->
[query builder](queries.md) と [models](models.md) も、コンテキストを通じてデータベースを見つけます。接続なしでクエリを構築し、`Update` などのクエリを実行するメソッドにコンテキストを渡すと、そのコンテキストのデータベースでクエリが実行されます。

```go
_, err := db.Table("orders").Where("id", "=", id).Update(ctx, db.Values{"status": "shipped"})
```

<a name="running-a-select-query"></a>
<!-- ### Running a select query -->
### Running a select query

<!-- To read rows, pass `Select` a pointer to a slice, and it scans every row into the slice. `SelectOne` scans only the first row. Each row scans into a struct by column name, as [Mapping rows to structs](#mapping-rows-to-structs) describes: -->
行を読み取るには、`Select` にスライスへのポインタを渡します。すると、すべての行がそのスライスにスキャンされます。`SelectOne` は最初の行だけをスキャンします。[Mapping rows to structs](#mapping-rows-to-structs) で説明されているように、各行はカラム名に基づいて構造体にスキャンされます:

```go
import (
	"context"

	"github.com/laravel/go-framework/db"

	"app/models"
)

func Verified(ctx context.Context) ([]models.User, error) {
	var users []models.User
	err := db.Select(ctx, &users, "select * from users where email_verified_at is not null order by name")

	return users, err
}
```

<!-- When a query selects one column, such as each user's email address or a count, each row scans into a plain value instead: -->
各ユーザーのメールアドレスや件数など、クエリが1つのカラムを選択する場合、各行は代わりに単純な値にスキャンされます:

```go
var emails []string
err := db.Select(ctx, &emails, "select email from users where name like ?", "T%")

var count int64
err = db.SelectOne(ctx, &count, "select count(*) from users")
```

<!-- When no row matches, `Select` leaves the slice empty, and `SelectOne` returns a `*db.NotFoundError`, which responds with a `404`, as [Handling errors](#handling-errors) describes. -->
一致する行がない場合、`Select` はスライスを空のままにし、`SelectOne` は `*db.NotFoundError` を返します。これは、[Handling errors](#handling-errors) で説明されているように、`404` で応答します。

<!-- `Select` loads every row into memory, which is too much when you send a newsletter to every user. `db.Cursor` yields the rows one at a time as the database sends them, each scanned into the type you name, and you range over it with a `for` loop: -->
`Select` はすべての行をメモリに読み込むため、全ユーザーにニュースレターを送信する場合にはメモリ使用量が多すぎます。`db.Cursor` は、データベースから送られてくる行を、指定した型にスキャンして1行ずつ返します。`for` ループでそれらを順に処理します:

```go
for user, err := range db.Cursor[models.User](ctx, "select * from users order by id") {
	if err != nil {
		return err
	}

	// Send the newsletter...
}
```

<!-- The cursor holds a connection until the loop ends, so keep slow work out of the loop. Inside a transaction, the loop can't run other queries, because the cursor holds the transaction's connection. To update the rows as you go, use the query builder's [`LazyByID`](queries.md#chunking-and-streaming), which reads a page of rows at a time. -->
カーソルはループが終了するまで接続を保持するため、時間のかかる処理はループの外で行ってください。トランザクション内では、カーソルがトランザクションの接続を保持するため、ループ内でほかのクエリを実行できません。処理を進めながら行を更新するには、クエリビルダーの [`LazyByID`](queries.md#chunking-and-streaming) を使用してください。これは一度に1ページ分の行を読み取ります。

<!-- A stored procedure on MySQL or MariaDB may return several result sets, such as a customer's details and then their orders. `db.SelectSets` scans each result set into the slice at the same position in its list: -->
MySQL または MariaDB のストアドプロシージャは、顧客の詳細に続いてその注文を返すなど、複数の結果セットを返すことがあります。`db.SelectSets` は、各結果セットをリスト内の同じ位置にあるスライスにスキャンします:

```go
var users []models.User
var orders []models.Order
err := db.SelectSets(ctx, []any{&users, &orders}, "call customer_summary(?)", 42)
```

<a name="running-insert-update-and-delete-statements"></a>
<!-- ### Running insert, update, and delete statements -->
### Running insert, update, and delete statements

<!-- `Exec` runs a statement that changes rows, and returns a `sql.Result`. Its `RowsAffected` method returns how many rows the statement changed: -->
`Exec` は行を変更するステートメントを実行し、`sql.Result` を返します。その `RowsAffected` メソッドは、ステートメントが変更した行数を返します:

```go
_, err := db.Exec(ctx, "insert into posts (user_id, title) values (?, ?)", 42, "Hello")

result, err := db.Exec(ctx, "update posts set votes = votes + 1 where user_id = ?", 42)
if err != nil {
	return err
}

updated, err := result.RowsAffected()
```

<!-- Run statements that return nothing, such as `drop table`, with `Exec` too. To get the new row's ID back, check out [Returning inserted IDs](#returning-inserted-ids). -->
`drop table` など、何も返さないステートメントも `Exec` で実行します。新しい行の ID を取得するには、[Returning inserted IDs](#returning-inserted-ids) を参照してください。

<a name="binding-values"></a>
<!-- ### Binding values -->
### Binding values

<!-- Each `?` binds one value, in the order you pass them. A value may be a string, a number, a `bool`, a `time.Time`, a `[]byte`, or a pointer to one of those, and a `nil` pointer binds `NULL`: -->
各 `?` は、渡された順に1つの値をバインドします。値には文字列、数値、`bool`、`time.Time`、`[]byte`、またはこれらへのポインタを指定でき、`nil` ポインタは `NULL` をバインドします:

```go
var nickname *string // nil, so the column becomes NULL

_, err := db.Exec(ctx, "update users set nickname = ?, updated_at = ? where id = ?", nickname, date.Now(ctx), 42)
```

<!-- Laravel writes every `time.Time` in UTC, whatever its location, and reads times back in UTC. -->
Laravel は、ロケーションにかかわらず、すべての `time.Time` を UTC で書き込み、時刻を UTC で読み取ります。

<!-- Sometimes you need to match a column against a list, such as the users who have any of several roles. Wrap the slice in `db.In`, and it binds one value per item in place of its `?`: -->
複数のロールのいずれかを持つユーザーを探す場合など、カラムをリストと照合する必要があることがあります。スライスを `db.In` でラップすると、対応する `?` の位置に、各要素につき1つの値がバインドされます:

```go
roles := []string{"admin", "editor"}

var users []models.User
err := db.Select(ctx, &users, "select * from users where role in (?)", db.In(roles))
```

<!-- An empty slice makes the query fail before it reaches the database, because `in ()` isn't valid SQL. When the list comes from input, check for an empty slice first. If you pass a slice without `db.In`, it binds as a single value, which most drivers refuse. -->
空のスライスを渡すと、`in ()` が有効な SQL ではないため、クエリはデータベースに到達する前に失敗します。リストが入力から得られる場合は、まずスライスが空かどうかを確認してください。`db.In` を使わずにスライスを渡すと、単一の値としてバインドされますが、ほとんどのドライバはこれを拒否します。

<!-- When you import a list of users or send a batch of invitations, you may need to insert many rows at once. One `insert` per row means one round trip per row, so pass the rows with `db.Rows` after `values` instead. `db.Rows` writes one parenthesized row per item, holding the columns you name in that order. Each item is either a struct, whose fields map to columns as [Mapping rows to structs](#mapping-rows-to-structs) describes, or a `db.Values`: -->
ユーザーのリストをインポートしたり、招待を一括送信したりする際には、多数の行を一度に挿入する必要がある場合があります。行ごとに1つの `insert` を実行すると、行ごとに1回の往復通信が発生するため、代わりに `values` の後に `db.Rows` を使って行を渡してください。`db.Rows` は、指定したカラムをその順序で格納した、括弧で囲まれた行を要素ごとに1つ書き出します。各要素は、[Mapping rows to structs](#mapping-rows-to-structs) で説明されているようにフィールドがカラムに対応する構造体、または `db.Values` のいずれかです:

```go
type NewUser struct {
	Name  string
	Email string
}

users := []NewUser{
	{Name: "Taylor", Email: "taylor@laravel.com"},
	{Name: "Jess", Email: "jess@laravel.com"},
}

result, err := db.Exec(ctx, "insert into users (name, email) values ?", db.Rows(users, "name", "email"))
```

<!-- Each column of each row is a parameter. PostgreSQL and MySQL allow 65,535 parameters in one statement, and SQLite allows 32,766, so insert a larger slice in several calls. -->
各行の各カラムが1つのパラメータになります。PostgreSQL と MySQL では1つのステートメントで 65,535 個のパラメータを使用でき、SQLite では 32,766 個を使用できるため、それより大きいスライスは複数回の呼び出しに分けて挿入してください。

<a name="mapping-rows-to-structs"></a>
<!-- ### Mapping rows to structs -->
### Mapping rows to structs

<!-- Most queries read rows into your own structs. Laravel matches each field to the column with the field's name in snake case, so `CreatedAt` reads `created_at` and `UserID` reads `user_id`. A `db` tag names another column, and `db:"-"` skips the field. Give a column that may be `NULL` a pointer field, which is `nil` for `NULL`: -->
ほとんどのクエリは、行を独自の構造体に読み込みます。Laravel は各フィールドを、フィールド名をスネークケースにした名前のカラムに対応付けるため、`CreatedAt` は `created_at` を、`UserID` は `user_id` を読み取ります。`db` タグは別のカラム名を指定し、`db:"-"` はそのフィールドをスキップします。`NULL` になる可能性があるカラムにはポインタ型のフィールドを用意してください。このフィールドは、`NULL` の場合に `nil` になります:

```go
type Subscriber struct {
	ID          int64      `json:"id"`
	Email       string     `json:"email" db:"email_address"`
	Nickname    *string    `json:"nickname"`
	GitHubLogin string     `json:"github_login" db:"github_login"`
	ConfirmedAt *time.Time `json:"confirmed_at"`
	Unread      int        `json:"unread" db:"-"`
}

var subscribers []Subscriber
err := db.Select(ctx, &subscribers, "select * from subscribers order by id")
```

<!-- Watch for names that Go capitalizes inside a word: `GitHubLogin` reads `git_hub_login` unless a tag says `github_login`. The `db` and `json` tags are separate, so a struct that you return as JSON needs both. -->
Go で単語の途中が大文字になる名前には注意してください。`GitHubLogin` は、タグで `github_login` と指定されていない限り、`git_hub_login` を読み取ります。`db` タグと `json` タグは別々のものなので、JSON として返す構造体には両方が必要です。

<!-- Laravel skips a column that has no field. When a [model](models.md) or a [query builder](queries.md) query reads every column, a field without a column is an error, so a misspelled tag fails with `db: subscribers has no column git_hub_login for Subscriber.GitHubLogin`. Tag a field that isn't a column with `db:"-"`, as the example does for `Unread`. A `NULL` in a field that isn't a pointer is an error too. -->
Laravel は対応するフィールドがないカラムをスキップします。[model](models.md) または [query builder](queries.md) のクエリですべてのカラムを読み取る場合、対応するカラムがないフィールドはエラーになるため、タグのスペルを間違えると `db: subscribers has no column git_hub_login for Subscriber.GitHubLogin` で失敗します。カラムではないフィールドには、例の `Unread` と同様に `db:"-"` タグを付けてください。ポインタではないフィールドに `NULL` が入る場合もエラーになります。

<!-- When several tables share columns, such as `created_at` and `updated_at`, you may put those fields in a struct of their own and embed it. The embedded struct's fields map to columns as if the outer struct declared them: -->
複数のテーブルで `created_at` や `updated_at` などのカラムを共有している場合、それらのフィールドを専用の構造体にまとめて埋め込むことができます。埋め込まれた構造体のフィールドは、外側の構造体で宣言されているかのようにカラムにマッピングされます:

```go
type Timestamps struct {
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

type Post struct {
	ID    int64  `json:"id"`
	Title string `json:"title"`
	Timestamps
}
```

<a name="returning-inserted-ids"></a>
<!-- ### Returning inserted IDs -->
### Returning inserted IDs

<!-- After an insert, you'll often need the new row's ID, such as to redirect to the page that shows it. The query builder's [`InsertGetID`](queries.md#inserts) returns it on every database. In raw SQL, PostgreSQL, SQLite, and MariaDB return the ID from a `returning` clause, which `SelectOne` reads: -->
挿入後には、その行を表示するページにリダイレクトする場合など、新しい行の ID が必要になることがよくあります。クエリビルダの [`InsertGetID`](queries.md#inserts) は、どのデータベースでもその ID を返します。生の SQL では、PostgreSQL、SQLite、MariaDB は `returning` 句で ID を返し、`SelectOne` がそれを読み取ります:

```go
var id int64
err := db.SelectOne(ctx, &id, "insert into posts (title) values (?) returning id", "Hello")
```

<!-- MySQL has no `returning` clause. Run the insert with `Exec`, and read the auto-increment ID with the `sql.Result`'s `LastInsertId` method, which works on MySQL, MariaDB, and SQLite: -->
MySQL には `returning` 句がありません。`Exec` で挿入を実行し、`sql.Result` の `LastInsertId` メソッドで自動採番された ID を読み取ってください。このメソッドは MySQL、MariaDB、SQLite で動作します:

```go
result, err := db.Exec(ctx, "insert into posts (title) values (?)", "Hello")
if err != nil {
	return err
}

id, err := result.LastInsertId()
```

<!-- To get whole rows back from an insert, update, or delete, including the defaults and keys the database filled in, use the query builder's [returning writes](queries.md#returning-the-rows-a-write-changes). -->
挿入、更新、削除で、データベースが補完したデフォルト値やキーも含めて行全体を取得するには、クエリビルダの [returning writes](queries.md#returning-the-rows-a-write-changes) を使用してください。

<a name="json-columns-and-types-of-your-own"></a>
<!-- ### JSON columns and types of your own -->
### JSON columns and types of your own

<!-- Some data has a shape but no columns of its own, such as the steps a customer took before they hit a bug, or a user's notification preferences. Store it in a `json` column, and declare its field as a `db.JSON` of the Go type it holds: -->
顧客がバグに遭遇するまでに行った操作や、ユーザーの通知設定など、構造はあっても専用のカラムを持たないデータもあります。そのようなデータは `json` カラムに保存し、格納する Go の型の `db.JSON` としてフィールドを宣言してください:

```go
import "github.com/laravel/go-framework/db"

type Preferences struct {
	Theme         string `json:"theme"`
	Notifications bool   `json:"notifications"`
}

type User struct {
	ID          int64                 `json:"id"`
	Name        string                `json:"name"`
	Roles       db.JSON[[]string]     `json:"roles"`
	Preferences *db.JSON[Preferences] `json:"preferences"`
}
```

<!-- A `db.JSON` holds its value in the field `V`, as the standard library's `sql.Null` does. A query writes `V` as JSON and decodes the column back into `V`, so you bind a `db.JSON` the way you bind a string or a number, and read `V` once the row is scanned: -->
`db.JSON` は、標準ライブラリの `sql.Null` と同様に、フィールド `V` に値を保持します。クエリは `V` を JSON として書き込み、カラムを `V` にデコードするため、文字列や数値と同じように `db.JSON` をバインドし、行がスキャンされたら `V` を読み取ります:

```go
preferences := db.JSON[Preferences]{V: Preferences{Theme: "dark", Notifications: true}}

_, err := db.Exec(ctx, "update users set preferences = ? where id = ?", preferences, 42)

var user User
err = db.SelectOne(ctx, &user, "select * from users where id = ?", 42)

theme := user.Preferences.V.Theme
```

<!-- Declare a nullable column's field as a pointer, such as `*db.JSON[Preferences]`, which is `nil` for `NULL`. When you return the user as JSON, a `db.JSON` field encodes as the value it holds, such as `"roles": ["admin", "billing"]`, rather than as an object with a `V` key. -->
NULL を許容するカラムのフィールドは、`*db.JSON[Preferences]` のようにポインタとして宣言してください。これは `NULL` の場合に `nil` になります。ユーザーを JSON として返すとき、`db.JSON` フィールドは、`V` キーを持つオブジェクトではなく、`"roles": ["admin", "billing"]` などの保持している値としてエンコードされます。

<!-- To learn more about filtering by a key inside the document, such as every user whose theme is dark, check out the query builder's section on [JSON columns](queries.md#json-columns). -->
テーマがダークのすべてのユーザーを抽出するなど、ドキュメント内のキーによる絞り込みについて詳しくは、クエリビルダーの[JSON columns](queries.md#json-columns)のセクションを参照してください。

<!-- Sometimes a value has a Go type of your own but lives in a plain column, such as a brand color stored as text like `#ff2d20`. Give the type a `Value` method, which returns what to write, and a `Scan` method, which reads the column back. These are the standard library's `driver.Valuer` and `sql.Scanner` interfaces: -->
`#ff2d20`のようなテキストとして保存されるブランドカラーなど、独自のGoの型を持つ値を通常のカラムに格納する場合があります。その型に、書き込む内容を返す`Value`メソッドと、カラムを読み戻す`Scan`メソッドを定義します。これらは標準ライブラリの`driver.Valuer`と`sql.Scanner`インターフェースです。

```go
import (
	"database/sql/driver"
	"fmt"
)

type Color struct {
	R, G, B uint8
}

func (c Color) Value() (driver.Value, error) {
	return fmt.Sprintf("#%02x%02x%02x", c.R, c.G, c.B), nil
}

func (c *Color) Scan(src any) error {
	var text string
	switch src := src.(type) {
	case string:
		text = src
	case []byte:
		text = string(src)
	default:
		return fmt.Errorf("color: can't scan a %T", src)
	}

	_, err := fmt.Sscanf(text, "#%02x%02x%02x", &c.R, &c.G, &c.B)

	return err
}
```

<!-- `Scan` accepts both a string and bytes, because some drivers return a text column as a string and others as bytes. -->
`Scan`は文字列とバイト列の両方を受け付けます。これは、テキストカラムを文字列として返すドライバーもあれば、バイト列として返すドライバーもあるためです。

<a name="dates-times-and-decimals"></a>
<!-- ### Dates, times, and decimals -->
### Dates, times, and decimals

<!-- Dates and times read and write as `time.Time`, in UTC. -->
日付と時刻は、UTCの`time.Time`として読み書きします。

<!-- Money and other exact amounts, such as a price of `149.99`, can't be a `float64`, because floats round: `0.1 + 0.2` is `0.30000000000000004`. Store exact amounts in a `decimal` column, and read and write them as `numeric.Decimal`. For example, this function adds a shipping charge to an order's total: -->
`149.99`という価格のような金額やその他の正確な量には、`float64`を使用できません。浮動小数点数では丸めが発生し、`0.1 + 0.2`が`0.30000000000000004`になるためです。正確な量は`decimal`カラムに保存し、`numeric.Decimal`として読み書きします。たとえば、次の関数は注文の合計金額に送料を加算します。

```go
import (
	"context"

	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/numeric"
)

type Order struct {
	ID    int64            `json:"id"`
	Total numeric.Decimal  `json:"total"`
	Tip   *numeric.Decimal `json:"tip"`
}

func AddShipping(ctx context.Context, id int64) error {
	var order Order
	if err := db.Table("orders").Find(ctx, &order, id); err != nil {
		return err
	}

	total := order.Total.Add(numeric.MustParse("4.99"))
	_, err := db.Table("orders").Where("id", "=", id).Update(ctx, db.Values{"total": total})

	return err
}
```

<!-- Parse decimals from text with `numeric.Parse`, never from a float, so they keep every digit. `Add`, `Sub`, and `Mul` are exact, while `Div` and `Round` round half away from zero to the number of places you give them. Compare decimals with `Cmp` or `Equal` rather than `==`, because `==` can report two equal amounts, such as `1.5` and `1.50`, as different. Give a nullable column a `*numeric.Decimal` field, as the example does for `Tip`. -->
すべての桁を保持できるように、小数は`numeric.Parse`を使ってテキストから解析し、浮動小数点数からは決して解析しないでください。`Add`、`Sub`、`Mul`は正確に計算しますが、`Div`と`Round`は指定された桁数に丸め、中間値はゼロから遠ざかる方向に丸めます。小数の比較には、`==`ではなく`Cmp`または`Equal`を使用してください。`==`では、`1.5`と`1.50`のように等しい2つの量が異なると判定されることがあるためです。例の`Tip`と同様に、NULLを許容するカラムには`*numeric.Decimal`型のフィールドを使用してください。

<!-- A `Decimal` encodes to JSON as a string, such as `"149.99"`, so a JavaScript client keeps every digit. It decodes from a JSON string, a JSON number, or a form field. -->
`Decimal`は、JavaScriptクライアントですべての桁を保持できるように、`"149.99"`のような文字列としてJSONにエンコードされます。JSON文字列、JSON数値、またはフォームフィールドからデコードできます。

<!-- When a form has a `Decimal` field, [validation](validation.md#sizes-and-numbers) treats the field as a number. `rule.Min(0)` and `rule.Max(100)` compare its value, and `rule.DecimalBetween(0, 2)` limits how many decimal places it may have. Text that isn't a number fails with "The price field must be a number." A JSON number reaches the form as a `float64`, which holds about 15 digits, so a client that sends larger amounts should send them as strings: -->
フォームに`Decimal`フィールドがある場合、[validation](validation.md#sizes-and-numbers)はそのフィールドを数値として扱います。`rule.Min(0)`と`rule.Max(100)`はその値を比較し、`rule.DecimalBetween(0, 2)`は許容される小数点以下の桁数を制限します。数値ではないテキストは「priceフィールドは数値である必要があります。」というメッセージで検証に失敗します。JSON数値は約15桁を保持する`float64`としてフォームに渡されるため、より大きな量を送信するクライアントは文字列として送信する必要があります。

```go
import (
	"github.com/laravel/go-framework/numeric"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
)

type StoreProduct struct {
	Price numeric.Decimal `json:"price"`
}

func (StoreProduct) Rules() validation.Rules {
	return validation.Rules{"price": {rule.Required, rule.DecimalBetween(0, 2), rule.Min(0)}}
}
```

<!-- SQLite has no exact decimal type and keeps a `decimal` column's fractions as floats, which hold about 15 digits. That's enough for prices, but store larger decimals in a text column on SQLite. -->
SQLiteには正確な小数型がなく、`decimal`カラムの小数を浮動小数点数として保持します。その精度は約15桁です。価格には十分ですが、SQLiteでそれより桁数の多い小数を保存する場合は、テキストカラムに保存してください。

<a name="handling-errors"></a>
<!-- ### Handling errors -->
### Handling errors

<!-- A query that fails returns a `*db.QueryError`. Its message includes the SQL but leaves out the bound values, so passwords and tokens stay out of your log. Pass the error to `web.Fail`, and Laravel responds with a `500` and reports the error. -->
失敗したクエリは`*db.QueryError`を返します。そのメッセージにはSQLが含まれますが、バインドされた値は含まれないため、パスワードやトークンがログに残ることはありません。エラーを`web.Fail`に渡すと、Laravelは`500`で応答し、エラーを報告します。

<!-- Two kinds of failure usually need a different answer than a `500`, and `db` recognizes both on every database: -->
通常、次の2種類の失敗には`500`とは異なる応答が必要です。`db`は、すべてのデータベースでこの両方を認識します。

<!--
- When `SelectOne` finds no row, it returns a `*db.NotFoundError`. It responds with a `404`, so a handler that shows a record needs no check of its own. To handle a missing row yourself, check `errors.Is(err, sql.ErrNoRows)`, which matches it.
- When a write breaks a unique index, such as a second account with one email address, `db.IsUniqueViolation(err)` reports it.
-->
- `SelectOne`で行が見つからない場合は、`*db.NotFoundError`を返します。これは`404`で応答するため、レコードを表示するハンドラーで独自にチェックする必要はありません。行が存在しない場合の処理を自分で行うには、このエラーに一致する`errors.Is(err, sql.ErrNoRows)`でチェックしてください。
- 同じメールアドレスで2つ目のアカウントを作成する場合など、書き込みが一意インデックスに違反すると、`db.IsUniqueViolation(err)`がそれを報告します。

<!-- For example, this handler subscribes an email address to a newsletter. When the address is already subscribed, the handler shows the user a validation error instead of a `500`: -->
たとえば、このハンドラーはメールアドレスをニュースレターの購読に登録します。そのアドレスがすでに登録されている場合、ハンドラーは`500`の代わりにバリデーションエラーをユーザーに表示します。

```go
// handlers/subscribers/subscribers.go
package subscribers

import (
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type Subscribe struct {
	Email string `json:"email"`
}

func (Subscribe) Rules() validation.Rules {
	return validation.Rules{"email": {rule.Required, rule.Email}}
}

func Store(r *web.Request) *web.Response {
	var form Subscribe
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	_, err := db.Exec(r, "insert into subscribers (email_address) values (?)", form.Email)
	if db.IsUniqueViolation(err) {
		return web.Invalid("email", "That email address is already subscribed.")
	}
	if err != nil {
		return web.Fail(err)
	}

	return web.Back().With("status", "You're subscribed!")
}
```

<!-- For other failures, `db.FailureOf(err)` returns the kind: -->
その他の失敗については、`db.FailureOf(err)`がその種類を返します。

<!--
| Failure | Matches |
| --- | --- |
| `db.UniqueViolation` | A row that a unique index or primary key already has |
| `db.ForeignKeyViolation` | A row whose foreign key matches nothing, or a delete of a row that others refer to |
| `db.CheckViolation` | A row that a [check constraint](schema.md#check-constraints) refuses |
| `db.Deadlock`, `db.LockTimeout` | A transaction the database cancelled, or a statement that gave up waiting for a lock |
| `db.ConnectionFailure`, `db.MissingDatabase` | A connection that couldn't open, or a database that doesn't exist |
| `db.LostConnection` | A connection that broke while in use, or a failed-over primary that now refuses writes |
| `db.InvalidValue` | A value that a column's type can't hold |
-->
| 失敗 | 一致対象 |
| --- | --- |
| `db.UniqueViolation` | 一意インデックスまたは主キーにすでに存在する行 |
| `db.ForeignKeyViolation` | 外部キーに一致するものがない行、または他の行から参照されている行の削除 |
| `db.CheckViolation` | [check constraint](schema.md#check-constraints) が拒否する行 |
| `db.Deadlock`, `db.LockTimeout` | データベースがキャンセルしたトランザクション、またはロックの待機を断念したステートメント |
| `db.ConnectionFailure`, `db.MissingDatabase` | 開くことができなかった接続、または存在しないデータベース |
| `db.LostConnection` | 使用中に切断された接続、またはフェイルオーバー後に書き込みを拒否するようになったプライマリ |
| `db.InvalidValue` | 列の型で格納できない値 |

<a name="transactions"></a>
<!-- ## Transactions -->
## Transactions

<!-- When you move money between two accounts, both updates must happen, or neither may. A transaction makes related writes succeed or fail together. `db.Transaction` runs a function in a transaction. It commits when the function returns `nil`, and rolls back when the function returns an error or panics. The function receives a context that's in the transaction, and every query you run with it joins the transaction: -->
2つの口座間で送金する場合、両方の更新を実行するか、どちらも実行しないかのいずれかでなければなりません。トランザクションは、関連する書き込みをまとめて成功または失敗させます。`db.Transaction` は、トランザクション内で関数を実行します。関数が `nil` を返すとコミットし、エラーを返すかパニックを起こすとロールバックします。関数はトランザクション内のコンテキストを受け取り、そのコンテキストで実行するすべてのクエリがトランザクションに参加します:

```go
// accounts/accounts.go
package accounts

import (
	"context"

	"github.com/laravel/go-framework/db"
)

func Transfer(ctx context.Context, from, to, amount int64) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		_, err := db.Exec(ctx, "update accounts set balance = balance - ? where id = ?", amount, from)
		if err != nil {
			return err
		}

		_, err = db.Exec(ctx, "update accounts set balance = balance + ? where id = ?", amount, to)

		return err
	})
}
```

<!-- `Transaction` returns the function's error as it is, so a `*db.NotFoundError` inside still responds with a `404`, and `errors.Is` still matches your own errors. -->
`Transaction` は関数のエラーをそのまま返すため、内部の `*db.NotFoundError` は引き続き `404` で応答し、`errors.Is` も独自のエラーに引き続き一致します。

<!-- Everything that runs with the function's context joins the transaction. That includes raw queries, the [query builder](queries.md), [model](models.md) writes and their hooks, [factories](factories.md), and any function of yours that you pass the context to. -->
関数のコンテキストで実行されるものはすべて、トランザクションに参加します。これには、生のクエリ、[query builder](queries.md)、[model](models.md) の書き込みとそのフック、[factories](factories.md)、およびコンテキストを渡す独自の関数が含まれます。

<!-- When a handler calls `accounts.Transfer` with `r`, the function runs a transaction of its own. When code that's already in a transaction calls `accounts.Transfer`, its `db.Transaction` call creates a savepoint inside the outer transaction instead. If the savepoint's function fails, only that function's writes roll back, and the outer transaction carries on. -->
ハンドラーが `r` を渡して `accounts.Transfer` を呼び出すと、その関数は独自のトランザクションを実行します。すでにトランザクション内にあるコードが `accounts.Transfer` を呼び出すと、その `db.Transaction` の呼び出しは、代わりに外側のトランザクション内にセーブポイントを作成します。セーブポイントの関数が失敗した場合、その関数の書き込みだけがロールバックされ、外側のトランザクションは続行します。

<!-- A transaction runs one query at a time, so don't run queries with its context from several goroutines at once. On MySQL and MariaDB, keep statements that change a table, such as `create table`, out of transactions, because they commit the transaction as they run. -->
トランザクションは一度に1つのクエリを実行するため、複数のゴルーチンからそのコンテキストを使って同時にクエリを実行しないでください。MySQL と MariaDB では、`create table` などのテーブルを変更するステートメントは、実行時にトランザクションをコミットするため、トランザクションの外で実行してください。

<a name="handling-deadlocks"></a>
<!-- ### Handling deadlocks -->
### Handling deadlocks

<!-- Busy applications sometimes see two transactions deadlock, and the database cancels one of them. `TransactionWithAttempts` runs the whole function again when that happens, up to the number of attempts you give it, counting the first. It also retries when a transaction gives up waiting for a lock: -->
負荷の高いアプリケーションでは、2つのトランザクションがデッドロックし、データベースがそのうちの1つを取り消すことがあります。`TransactionWithAttempts` は、そのような場合に関数全体を再実行します。実行回数の上限は指定した試行回数で、初回も含みます。また、トランザクションがロックの待機を断念した場合も再試行します:

```go
err := db.TransactionWithAttempts(ctx, 3, func(ctx context.Context) error {
	_, err := db.Exec(ctx, "update accounts set balance = balance + ? where id = ?", 25, 42)

	return err
})
```

<!-- Other errors, such as a unique violation, don't retry. Keep work that can't run twice, such as sending an email, out of the function, or hold it until the commit with [`AfterCommit`](#after-commit-work). -->
一意性制約違反など、その他のエラーでは再試行しません。メール送信など、2回実行できない処理は関数の外に置くか、[`AfterCommit`](#after-commit-work) を使ってコミットまで保留してください。

<a name="managing-a-transaction-yourself"></a>
<!-- ### Managing a transaction yourself -->
### Managing a transaction yourself

<!-- `Transaction` commits and rolls back for you, and it's the right choice for most code. When you need to decide yourself when to commit, call `Begin` on the `*db.DB` that `db.From` returns. Then call `Commit` or `Rollback` on the transaction that `Begin` returns. Rolling back a transaction that has already committed does nothing, so defer `Rollback` right after `Begin`. Any early return then rolls the transaction back: -->
`Transaction` はコミットとロールバックを代わりに行うため、ほとんどのコードで適切な選択肢です。コミットのタイミングを自分で決める必要がある場合は、`db.From` が返す `*db.DB` で `Begin` を呼び出してください。次に、`Begin` が返すトランザクションで `Commit` または `Rollback` を呼び出します。すでにコミットされたトランザクションをロールバックしても何も起こらないため、`Begin` の直後に `Rollback` を defer してください。これにより、途中で return した場合にトランザクションがロールバックされます:

```go
tx, err := db.From(ctx).Begin(ctx)
if err != nil {
	return err
}
defer tx.Rollback(ctx)

if _, err := tx.Exec(ctx, "update accounts set balance = balance - ? where id = ?", 25, 42); err != nil {
	return err
}
if _, err := tx.Exec(ctx, "update accounts set balance = balance + ? where id = ?", 25, 7); err != nil {
	return err
}

return tx.Commit(ctx)
```

<!-- Calling `Begin` on a transaction creates a savepoint, whose `Rollback` undoes only the writes since the savepoint began. To run the query builder and models in the transaction, give them `tx.Context(ctx)`, which returns a copy of the context whose queries run on `tx`. -->
トランザクションで `Begin` を呼び出すとセーブポイントが作成され、その `Rollback` はセーブポイントの開始以降の書き込みのみを取り消します。クエリビルダーとモデルをトランザクション内で実行するには、`tx.Context(ctx)` を渡します。これは、クエリが `tx` 上で実行されるコンテキストのコピーを返します。

<a name="after-commit-work"></a>
<!-- ### Work after the commit -->
### Work after the commit

<!-- Some work should happen only once a transaction's writes are saved, such as emailing a receipt for an order. If the transaction rolled back after the email went out, the customer would have a receipt for an order that doesn't exist. `AfterCommit` holds a function until the transaction commits, and a rollback discards it: -->
注文の領収書をメールで送信するなど、トランザクションの書き込みが保存されてから実行すべき処理があります。メールの送信後にトランザクションがロールバックされると、顧客の手元には存在しない注文の領収書が残ってしまいます。`AfterCommit` はトランザクションがコミットされるまで関数の実行を保留し、ロールバック時にはその関数を破棄します。

```go
import (
	"context"

	"github.com/laravel/go-framework/db"

	"app/store"
)

func PlaceOrder(ctx context.Context, email string, total int64) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		if _, err := db.Exec(ctx, "insert into orders (email, total) values (?, ?)", email, total); err != nil {
			return err
		}

		return db.AfterCommit(ctx, func(ctx context.Context) error {
			return store.SendReceipt(ctx, email, total)
		})
	})
}
```

<!-- Outside a transaction, `AfterCommit` runs the function at once, so `PlaceOrder` sends the receipt whether or not its caller is in a transaction. Inside a savepoint, the function waits for the outermost transaction to commit. -->
トランザクションの外では、`AfterCommit` は関数を即座に実行するため、`PlaceOrder` は呼び出し元がトランザクション内にあるかどうかにかかわらず領収書を送信します。セーブポイント内では、関数は最も外側のトランザクションがコミットされるまで待機します。

<!-- If a held function fails, the data is already committed, so there's nothing for the caller to undo or retry. `Transaction` [reports](errors.md#reporting-and-carrying-on) the error to your report hook as a `*db.AfterCommitError` and returns `nil`, and the held functions after the failed one don't run. In a test, check the report with `AssertReported`. -->
保留されていた関数が失敗しても、データはすでにコミットされているため、呼び出し元が取り消したり再試行したりできることはありません。`Transaction` はエラーを `*db.AfterCommitError` としてレポートフックに[reports](errors.md#reporting-and-carrying-on)し、`nil` を返します。また、失敗した関数より後にある保留中の関数は実行されません。テストでは、`AssertReported` でレポートを確認します。

<!-- You won't need `AfterCommit` for [events](events.md#database-transactions) and [jobs](queues.md#jobs-and-database-transactions). When you dispatch an event or a job with a context that's in a transaction, Laravel holds it until the commit. -->
[events](events.md#database-transactions) と [jobs](queues.md#jobs-and-database-transactions) には `AfterCommit` は必要ありません。トランザクション内のコンテキストでイベントやジョブをディスパッチすると、Laravel はコミットされるまでそれを保留します。

<a name="work-outside-the-transaction"></a>
<!-- ### Work outside the transaction -->
### Work outside the transaction

<!-- Some writes must stay even when the transaction rolls back, such as a record of a failed payment attempt. `db.Outside` returns a copy of the context whose queries run outside the transaction, on the connection it began on: -->
失敗した決済試行の記録など、トランザクションがロールバックされても残す必要がある書き込みがあります。`db.Outside` は、トランザクションを開始した接続上で、トランザクションの外でクエリが実行されるコンテキストのコピーを返します。

```go
import (
	"context"

	"github.com/laravel/go-framework/date"
	"github.com/laravel/go-framework/db"

	"app/store"
)

func Pay(ctx context.Context, orderID int64) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		attempt := db.Values{"order_id": orderID, "attempted_at": date.Now(ctx)}
		if err := db.Table("payment_attempts").Insert(db.Outside(ctx), attempt); err != nil {
			return err
		}

		return store.Charge(ctx, orderID)
	})
}
```

<!-- SQLite lets only one transaction write at a time, and the transaction holds that lock from the moment it begins. A write with `db.Outside` from inside the transaction's function waits for that lock, and fails after five seconds. On SQLite, make such writes before `Transaction` begins or after it returns. -->
SQLite では、一度に書き込めるトランザクションは1つだけで、トランザクションは開始した時点からそのロックを保持します。トランザクションの関数内から `db.Outside` で書き込むと、そのロックを待機し、5秒後に失敗します。SQLite では、このような書き込みは `Transaction` が開始する前か、戻った後に行ってください。

<!-- Work that outlives the transaction never runs in it. [`r.Background`](context.md#background-work) work, functions that `AfterCommit` holds, and queued jobs all run outside their caller's transaction. A goroutine that you start yourself gets no such treatment. If the goroutine queries with the function's context after `Transaction` returns, its queries fail with `db.ErrTransactionEnded`, so give the goroutine `db.Outside(ctx)` instead. -->
トランザクションの終了後も続く処理が、そのトランザクション内で実行されることはありません。[`r.Background`](context.md#background-work) の処理、`AfterCommit` が保留する関数、キューに入れられたジョブは、すべて呼び出し元のトランザクションの外で実行されます。自分で開始した goroutine には、このような扱いは適用されません。`Transaction` が戻った後に goroutine がその関数のコンテキストでクエリを実行すると、クエリは `db.ErrTransactionEnded` で失敗するため、代わりに `db.Outside(ctx)` を goroutine に渡してください。

<a name="using-more-than-one-database"></a>
<!-- ## Using more than one database -->
## Using more than one database

<!-- Some applications read from a second database, such as a reporting database that another system fills. Give each extra database a named connection in `config.Database.Connections`, in your options' [`configure` function](configuration.md#changing-laravels-configuration), which Laravel runs for your application and its tests. Read each connection's URL from a variable of your choosing: -->
アプリケーションによっては、別のシステムがデータを格納するレポート用データベースなど、2つ目のデータベースから読み取ることがあります。追加する各データベースに、オプションの [`configure` function](configuration.md#changing-laravels-configuration) 内の `config.Database.Connections` で名前付き接続を設定してください。Laravel はこれをアプリケーションとそのテストで実行します。各接続の URL は、任意の変数から読み取ります。

```go
// bootstrap/app.go
package bootstrap

import "github.com/laravel/go-framework/config"

func configure(cfg *config.Config, env *config.Env) {
	cfg.Database.Connections = map[string]config.Connection{
		"reporting": {URL: env.String("REPORTING_DATABASE_URL", ""), MaxConnections: 20},
	}
}
```

<!-- A named connection uses the drivers in `Options.Drivers`, so list the driver for each URL's scheme. Like the default database, a named connection doesn't connect until its first query. If the connection's URL is empty, such as when the variable isn't set on your machine, each query fails with an error that says so. -->
名前付き接続は `Options.Drivers` 内のドライバーを使用するため、各 URL のスキームに対応するドライバーを列挙してください。デフォルトのデータベースと同様に、名前付き接続は最初のクエリが実行されるまで接続しません。マシン上で変数が設定されていない場合など、接続の URL が空の場合、各クエリはその旨を示すエラーで失敗します。

<!-- To run queries on a named connection, pass a context and the connection's name to `db.Connection`. It returns a copy of the context whose queries run on that connection. Raw SQL, the [query builder](queries.md), [models](models.md), and transactions all run on the named connection when you give them that context: -->
名前付き接続でクエリを実行するには、コンテキストと接続名を `db.Connection` に渡します。その接続でクエリが実行されるコンテキストのコピーが返されます。生の SQL、[query builder](queries.md)、[models](models.md)、トランザクションはすべて、そのコンテキストを渡すと名前付き接続で実行されます。

```go
func Totals(r *web.Request) *web.Response {
	var totals []struct {
		Region string `json:"region"`
		Total  int64  `json:"total"`
	}
	reporting := db.Connection(r, "reporting")
	err := db.Select(reporting, &totals, "select region, sum(total) as total from sales group by region")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(totals)
}
```

<!-- `db.Connection` takes any context that carries the application, such as a command's or a job's. A name that isn't in `config.Database.Connections` panics with the names that are, because a misspelled name is a mistake in your code rather than in the request. -->
`db.Connection` は、コマンドやジョブのコンテキストなど、アプリケーションを保持する任意のコンテキストを受け取ります。`config.Database.Connections` に存在しない名前を指定すると、存在する名前を伴うパニックが発生します。名前のスペルミスは、リクエストではなくコードの誤りだからです。

<!-- To run your [migrations](migrations.md#choosing-a-connection) on a named connection, pass the connection's name to `migrate --database`. -->
名前付き接続で [migrations](migrations.md#choosing-a-connection) を実行するには、接続名を `migrate --database` に渡します。

<!-- [`laraveltest.RefreshDatabase`](#testing) gives a test a transaction on the default database only. Point each named connection at a separate database while your tests run, so a test can't write to the database you develop with. -->
[`laraveltest.RefreshDatabase`](#testing) は、デフォルトのデータベースでのみテストにトランザクションを提供します。テストが開発用のデータベースに書き込めないように、テストの実行中は各名前付き接続が別のデータベースを指すようにしてください。

<a name="opening-databases-at-runtime"></a>
<!-- ### Opening databases at runtime -->
### Opening databases at runtime

<!-- Some applications keep each customer in a database of its own, and store each customer's database URL in a table rather than in configuration. Open such a database with `db.Open`, which takes the URL and the drivers to choose from. A `*db.DB`'s `Context` method returns a copy of a context whose queries run on it, so raw SQL, the query builder, models, and transactions all run on the customer's database: -->
アプリケーションによっては、顧客ごとに専用のデータベースを用意し、各顧客のデータベース URL を設定ではなくテーブルに保存します。このようなデータベースは、URL と選択対象のドライバーを受け取る `db.Open` で開きます。`*db.DB` の `Context` メソッドは、そのデータベースでクエリが実行されるコンテキストのコピーを返すため、生の SQL、クエリビルダー、モデル、トランザクションはすべて顧客のデータベースで実行されます。

```go
conn, err := db.Open(db.Config{URL: databaseURL, MaxConnections: 5}, postgres.Driver)
if err != nil {
	return err
}

ctx = conn.Context(ctx)
invoices, err := db.Table("invoices").Where("paid", "=", false).Count(ctx)
```

<!-- A `*db.DB` is a pool of connections, and `db.Open` doesn't connect until the first query. Open each customer's database once, such as in a map that one of your [services](structure.md#the-services-directory) keeps behind a mutex, and reuse it. Opening one for each request would leave its connections open. -->
`*db.DB` は接続のプールであり、`db.Open` は最初のクエリが実行されるまで接続しません。各顧客のデータベースは一度だけ開き、たとえば [services](structure.md#the-services-directory) のいずれかがミューテックスで保護して保持するマップに格納して、再利用してください。リクエストごとに開くと、その接続が開いたままになります。

<a name="read-and-write-connections"></a>
<!-- ## Read and write connections -->
## Read and write connections

<!-- As your traffic grows, you may want to send `select` statements to read replicas and every write to your primary database. List the replicas' hosts in `DB_READ_HOSTS`: -->
トラフィックが増えると、`select` 文をリードレプリカに送り、すべての書き込みをプライマリデータベースに送るようにしたくなるかもしれません。`DB_READ_HOSTS` にレプリカのホストを列挙します。

```ini
DATABASE_URL=postgres://app:secret@primary.internal/app
DB_READ_HOSTS=replica-1.internal,replica-2.internal:5433
DB_STICKY=true
```

<!-- Each replica connects with `DATABASE_URL`'s credentials, database, and options, and changes only the host. Laravel picks a replica at random for each select. For a named connection, set the `ReadHosts` and `Sticky` fields of its `config.Connection` instead. -->
各レプリカは `DATABASE_URL` の認証情報、データベース、オプションを使って接続し、ホストだけを変更します。Laravel は select ごとにレプリカをランダムに選択します。名前付き接続の場合は、代わりにその `config.Connection` の `ReadHosts` フィールドと `Sticky` フィールドを設定します。

<!-- A select outside a transaction reads from a replica, unless it locks rows with `LockForUpdate` or `SharedLock`. Every other statement, and every query in a transaction, uses the primary. Raw queries, the query builder, and models all follow these rules, so your handlers don't change. -->
トランザクション外の select は、`LockForUpdate` または `SharedLock` で行をロックする場合を除き、レプリカから読み取ります。それ以外のすべての文と、トランザクション内のすべてのクエリはプライマリを使用します。生のクエリ、クエリビルダー、モデルはいずれもこのルールに従うため、ハンドラーを変更する必要はありません。

<!-- Replicas can lag a moment behind the primary, so a page that saves a form and then reads the row back might not find the row yet. With `DB_STICKY` set to `true`, once a request, console command, or queued job writes to a connection, its later reads on that connection use the primary, so it always sees its own writes. To run a single query on the primary, such as one that reads a row another request wrote a moment ago, run the query on the connection's `Writer`: -->
レプリカはプライマリより少し遅れることがあるため、フォームを保存してからその行を読み取るページでは、まだ行が見つからない場合があります。`DB_STICKY` を `true` に設定すると、リクエスト、コンソールコマンド、またはキューに入れられたジョブが接続に一度書き込んだ後は、その接続での以降の読み取りにプライマリを使用するため、自身の書き込みを常に読み取れます。別のリクエストが直前に書き込んだ行を読み取る場合など、単一のクエリをプライマリで実行するには、接続の `Writer` でクエリを実行します。

```go
var post models.Post
err := db.Table("posts").On(db.From(r).Writer()).Find(r, &post, id)
```

<!-- To send every read to the primary for the rest of the request, call `db.ReadFromWriter` with the request: -->
リクエストの残りの処理ですべての読み取りをプライマリに送るには、リクエストを渡して `db.ReadFromWriter` を呼び出します。

```go
db.ReadFromWriter(r)
```

<a name="queries-outside-a-request"></a>
<!-- ## Queries outside a request -->
## Queries outside a request

<!-- Console commands, queued jobs, and listeners receive a context that carries the application, so they run queries the way handlers do. A program of your own with its own `main`, such as one that your server's cron runs each morning, has no such context. Build the application with `laravel.New`, and `app.Context` returns a context that carries it: -->
コンソールコマンド、キューに入れられたジョブ、リスナーは、アプリケーションを保持するコンテキストを受け取るため、ハンドラーと同じ方法でクエリを実行します。サーバーの cron が毎朝実行するプログラムなど、独自の `main` を持つ自作のプログラムには、このようなコンテキストがありません。`laravel.New` でアプリケーションを構築すると、`app.Context` がそれを保持するコンテキストを返します。

```go
// cmd/shipping/main.go
package main

import (
	"context"
	"fmt"
	"log"

	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/db"

	"app/bootstrap"
)

func main() {
	app, err := laravel.New(bootstrap.Options())
	if err != nil {
		log.Fatal(err)
	}
	defer app.Close()

	ctx := app.Context(context.Background())

	var pending int64
	err = db.SelectOne(ctx, &pending, "select count(*) from orders where status = ?", "pending")
	if err != nil {
		log.Fatal(err)
	}

	fmt.Printf("%d orders are waiting to ship.\n", pending)
}
```

<!-- `laravel.New` reads your `.env` file and opens the pool, and `app.Close` closes the pool. For most work of this kind, write a [console command](console.md) instead. A command such as `go run . orders:pending` receives a context that carries the application, so it needs no `main` of its own. -->
`laravel.New` は `.env` ファイルを読み込んでプールを開き、`app.Close` はプールを閉じます。この種の処理の大半では、代わりに [console command](console.md) を作成してください。`go run . orders:pending` のようなコマンドは、アプリケーションを保持するコンテキストを受け取るため、独自の `main` は必要ありません。

<a name="logging-queries"></a>
<!-- ## Logging queries -->
## Logging queries

<!-- To see each query your application runs, set `LOG_LEVEL` to `debug`: -->
アプリケーションが実行する各クエリを確認するには、`LOG_LEVEL` を `debug` に設定します。

```ini
LOG_LEVEL=debug
```

<!-- Laravel then [logs](logging.md) each query with its SQL and how long it took. The log line leaves out the bound values, so passwords and tokens stay out of your log. A query that a handler runs carries the request's ID, so you can find every query that one request made: -->
これにより、Laravel は各クエリを、その SQL と実行にかかった時間とともに[logs](logging.md)します。ログ行にはバインドされた値が含まれないため、パスワードやトークンがログに残ることはありません。ハンドラーが実行するクエリにはリクエストの ID が付くため、1 つのリクエストが実行したすべてのクエリを見つけられます。

```text
time=2026-11-10T14:03:27.512Z level=DEBUG msg=query sql="select * from users where id = $1" duration_ms=0.42 dialect=postgres request_id=6f1c0a9d2b3e4f5a8c7d9e0f1a2b3c4d
```

<a name="listening-for-queries"></a>
<!-- ## Listening for queries -->
## Listening for queries

<!-- To act on each query your application runs, such as to report the slow ones to your error tracker, give your options a `QueryListener`. Laravel calls the listener after each query that succeeds, on every connection, including the commits and savepoints of [transactions](#transactions). The listener receives the context that ran the query, and a `db.ExecutedQuery` with the query's SQL and duration: -->
遅いクエリをエラートラッカーに報告するなど、アプリケーションが実行する各クエリに対して処理を行うには、オプションに`QueryListener`を指定します。Laravel は、[transactions](#transactions)のコミットやセーブポイントを含め、すべての接続でクエリが成功するたびにリスナーを呼び出します。リスナーは、クエリを実行したコンテキストと、クエリの SQL および実行時間を含む`db.ExecutedQuery`を受け取ります。

```go
// bootstrap/app.go
package bootstrap

import (
	"context"
	"log/slog"
	"time"

	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/db"
)

func Options() laravel.Options {
	return laravel.Options{
		// ...
		QueryListener: func(ctx context.Context, q db.ExecutedQuery) {
			if q.Duration > 500*time.Millisecond {
				slog.WarnContext(ctx, "slow query", "sql", q.SQL, "duration", q.Duration)
			}
		},
	}
}
```

<!-- The listener sees the SQL with its placeholders but not the bound values, so passwords and tokens stay out of what it logs. `q.Connection` names the connection that ran the query, such as `default` or `reporting`. The listener runs before the query returns, so keep it fast. For a connection you open yourself with `db.Open`, set the `Listener` field of its `db.Config`. -->
リスナーが受け取る SQL にはプレースホルダーが含まれますが、バインドされた値は含まれないため、パスワードやトークンがリスナーのログに残ることはありません。`q.Connection`は、`default`や`reporting`など、クエリを実行した接続の名前を示します。リスナーはクエリが戻る前に実行されるため、処理は短時間で済むようにしてください。`db.Open`で自分で開いた接続では、その`db.Config`の`Listener`フィールドを設定します。

<a name="using-databasesql-directly"></a>
<!-- ## Using database/sql directly -->
## Using database/sql directly

<!-- When you need something Laravel doesn't wrap, use `database/sql`'s own methods. A `*db.DB` has `ExecContext`, `QueryContext`, `QueryRowContext`, and `PrepareContext`, so you may pass it to a library that calls those methods, such as the code that [sqlc](https://sqlc.dev) generates. `db.From` returns the context's `*db.DB`. Inside `db.Transaction`, that `*db.DB` is the transaction, so the library's queries join the transaction: -->
Laravel がラップしていない機能が必要な場合は、`database/sql`自体のメソッドを使います。`*db.DB`には`ExecContext`、`QueryContext`、`QueryRowContext`、`PrepareContext`があるため、[sqlc](https://sqlc.dev)が生成するコードなど、これらのメソッドを呼び出すライブラリに渡すことができます。`db.From`はコンテキストの`*db.DB`を返します。`db.Transaction`の中では、その`*db.DB`はトランザクションなので、ライブラリのクエリはそのトランザクションに参加します。

```go
// sqlc generated the queries package from your SQL.
post, err := queries.New(db.From(r)).FindPost(r, id)
```

<!-- These methods send the SQL to the driver as written, so a query uses the driver's own placeholders: `$1` on PostgreSQL, and `?` on MySQL and SQLite. A missing row is `sql.ErrNoRows`, which isn't a `*db.NotFoundError`, so check for it with `errors.Is` and answer with `web.Abort(http.StatusNotFound)` when that's what you want. -->
これらのメソッドは SQL を記述されたとおりにドライバーに送信するため、クエリにはドライバー固有のプレースホルダーを使います。PostgreSQL では`$1`、MySQL と SQLite では`?`です。行が見つからない場合は`sql.ErrNoRows`となり、これは`*db.NotFoundError`ではないため、`errors.Is`で確認し、必要に応じて`web.Abort(http.StatusNotFound)`で応答してください。

<!-- If a library needs a `*sql.DB`, the `Pool` method returns the underlying one. Queries on that `*sql.DB` never join a transaction, even when you call `Pool` on a transaction. -->
ライブラリが`*sql.DB`を必要とする場合、`Pool`メソッドは内部で使用しているものを返します。その`*sql.DB`で実行するクエリは、トランザクションに対して`Pool`を呼び出した場合でも、トランザクションに参加することはありません。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests that touch the database need a database of their own, so a test run can't change the rows you develop with. In new applications, `tests.New` in `tests/tests.go` passes [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database). Each test then gets a database beside yours, such as `laravel_test_1`, that your [migrations](migrations.md) built. Laravel runs each test in a transaction and rolls the transaction back when the test ends. The test's requests and `client.Context()` run in that transaction: -->
データベースにアクセスするテストには、テストの実行によって開発中の行が変更されないように、専用のデータベースが必要です。新しいアプリケーションでは、`tests/tests.go`内の`tests.New`が[`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database)を渡します。これにより、各テストには、開発用のデータベースとは別に、[migrations](migrations.md)が構築した`laravel_test_1`などのデータベースが用意されます。Laravel は各テストをトランザクション内で実行し、テストが終了するとトランザクションをロールバックします。テストのリクエストと`client.Context()`は、そのトランザクション内で実行されます。

```go
// tests/feature/posts_test.go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/db"

	"app/tests"
)

func TestPostsAreListed(t *testing.T) {
	client := tests.New(t)

	if err := db.Table("posts").Insert(client.Context(), db.Values{"title": "Hello"}); err != nil {
		t.Fatal(err)
	}

	client.Get("/api/posts").AssertOK().AssertJSONPath("0.title", "Hello")
}
```

<!-- To learn more about seeding the database and asserting on its rows in tests, check out the testing guide's section on [testing the database](testing.md#testing-the-database). -->
テストでデータベースにシードデータを投入する方法や、行に対してアサーションを行う方法について詳しくは、テストガイドの[testing the database](testing.md#testing-the-database)のセクションを参照してください。
