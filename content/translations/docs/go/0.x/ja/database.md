<!-- # Database -->
# Database

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Drivers](#drivers)
    - [SQLite](#sqlite)
    - [Defining more connections](#defining-more-connections)
    - [Time precision](#time-precision)
    - [Driver options](#driver-options)
    - [Short-lived passwords](#short-lived-passwords)
- [Running queries](#running-queries)
    - [Running a select query](#running-a-select-query)
    - [Running insert, update, and delete statements](#running-insert-update-and-delete-statements)
    - [Binding values](#binding-values)
    - [Mapping rows to structs](#mapping-rows-to-structs)
    - [Returning inserted IDs](#returning-inserted-ids)
    - [JSON columns and types of your own](#json-columns-and-types-of-your-own)
    - [Enums, UUIDs, and IP addresses](#enums-uuids-and-ip-addresses)
    - [Dates, times, and decimals](#dates-times-and-decimals)
    - [Streaming results](#streaming-results)
    - [Handling errors](#handling-errors)
- [Transactions](#transactions)
    - [Handling deadlocks](#handling-deadlocks)
    - [Work after the commit](#after-commit-work)
    - [Observing a transaction](#observing-a-transaction)
    - [Managing a transaction yourself](#managing-a-transaction-yourself)
    - [Concurrent work in a transaction](#concurrent-work-in-a-transaction)
- [Using more than one database](#using-more-than-one-database)
    - [Opening databases at runtime](#opening-databases-at-runtime)
- [Read and write connections](#read-and-write-connections)
    - [Preventing stale reads across requests](#preventing-stale-reads-across-requests)
- [Logging queries](#logging-queries)
- [Listening for queries](#listening-for-queries)
- [Using database/sql directly](#using-databasesql-directly)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Almost every modern web application interacts with a database. Built on Go's `database/sql`, Laravel provides first-party support for PostgreSQL, MySQL, MariaDB, and SQLite, whether you are writing raw SQL, using the fluent [query builder](queries.md), or working with [models](models.md). All three find the database through the context you pass them, and join any transaction that context is in. -->
現代のWebアプリケーションのほとんどは、データベースとやり取りします。Goの`database/sql`を基盤とするLaravelは、生のSQL、流れるように記述できる[query builder](queries.md)、[models](models.md)のいずれでも、PostgreSQL、MySQL、MariaDB、SQLiteを標準でサポートします。3つとも、渡されたコンテキストからデータベースを見つけ、そのコンテキストが属するトランザクションに参加します。

<!-- Most of your application's queries will go through models and the query builder. This guide walks through configuring your database connections, working with transactions and read replicas, and writing raw SQL when a query is clearest in SQL itself. To create and modify tables, see [migrations](migrations.md). -->
大半のクエリはモデルとクエリビルダを使います。このガイドでは接続設定、トランザクションと読み取りレプリカ、SQL で表すのが最も明確な場合の生 SQL の書き方を説明します。テーブルの作成と変更は [migrations](migrations.md) を参照してください。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Laravel reads your database settings from your `.env` file. Set the database's connection string in `DATABASE_URL`. New applications point it at PostgreSQL: -->
Laravelは、`.env`ファイルからデータベース設定を読み取ります。`DATABASE_URL`にデータベースの接続文字列を設定してください。新しいアプリケーションではPostgreSQLを指定しています。

```ini
DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

<!-- Laravel selects the driver from the URL scheme: `postgres://`, `mysql://`, `mariadb://`, or `sqlite:`. Although MySQL and MariaDB share a driver, their SQL differs in places, so use `mariadb://` for a MariaDB server so the query builder writes SQL that MariaDB accepts. -->
Laravelは、URLスキームの`postgres://`、`mysql://`、`mariadb://`、`sqlite:`からドライバを選びます。MySQLとMariaDBはドライバを共有しますが、一部のSQLが異なります。クエリビルダがMariaDBで使えるSQLを生成するように、MariaDBサーバーには`mariadb://`を使ってください。

<a name="drivers"></a>
<!-- ### Drivers -->
### Drivers

<!-- Each database driver is a package of its own, so your program compiles only the drivers it uses. List them in the `Drivers` field of your application's options in `bootstrap/app.go`. New applications list the PostgreSQL driver: -->
各データベースドライバは独立したパッケージなので、プログラムは使用するドライバだけをコンパイルします。`bootstrap/app.go`のアプリケーションオプションで、`Drivers`フィールドにドライバを列挙してください。新しいアプリケーションにはPostgreSQLドライバが含まれています。

```go
// bootstrap/app.go
package bootstrap

import (
	laravel "go.laravel.com"
	"go.laravel.com/db"
	"go.laravel.com/db/postgres"
)

func Options() laravel.Options {
	return laravel.Options{
		// ...
		Drivers: []db.Driver{postgres.Driver},
	}
}
```

<!--
| Package | Driver | Databases |
| --- | --- | --- |
| `db/postgres` | `postgres.Driver` | PostgreSQL |
| `db/mysql` | `mysql.Driver` | MySQL and MariaDB |
| `db/sqlite` | `sqlite.Driver` | SQLite |
-->
| パッケージ | ドライバー | データベース |
| --- | --- | --- |
| `db/postgres` | `postgres.Driver` | ポストグレスキューエル |
| `db/mysql` | `mysql.Driver` | MySQL および MariaDB |
| `db/sqlite` | `sqlite.Driver` | エスキューライト |

<!-- If `DATABASE_URL` uses a scheme that no driver in the list handles, your application stops when it starts, and the error names the driver to add. -->
`DATABASE_URL`のスキームを処理するドライバが一覧にない場合、アプリケーションは起動時に停止し、エラーに追加すべきドライバの名前が表示されます。

<a name="sqlite"></a>
<!-- ### SQLite -->
### SQLite

<!-- SQLite keeps the entire database in a single file with no separate server to run, making it convenient for local development and small applications. Its driver is written in Go, so it needs no C compiler. To use it instead of PostgreSQL, list `sqlite.Driver` in place of `postgres.Driver` in `bootstrap/app.go`, then point `DATABASE_URL` at the file: -->
SQLiteは、別のサーバーを起動せずにデータベース全体を1つのファイルに保存するため、ローカル開発や小規模なアプリケーションに便利です。ドライバはGoで書かれているため、Cコンパイラは不要です。PostgreSQLの代わりに使うには、`bootstrap/app.go`で`postgres.Driver`を`sqlite.Driver`に置き換え、`DATABASE_URL`にファイルを指定してください。

```ini
DATABASE_URL=sqlite:storage/database.sqlite
```

<!-- The path is relative to your application's [base path](configuration.md#the-base-path), and a URL like `sqlite:///var/data/app.sqlite` holds an absolute path. Laravel creates the file on first use, provided its directory already exists, and turns on foreign key constraints so SQLite enforces them as the other databases do. -->
パスはアプリケーションの [base path](configuration.md#the-base-path) からの相対パスで、`sqlite:///var/data/app.sqlite` のような URL には絶対パスが含まれます。Laravel は、ディレクトリがすでに存在する場合、初回使用時にファイルを作成し、外部キー制約を有効にして、SQLite でも他のデータベースと同様に制約が適用されるようにします。

<a name="defining-more-connections"></a>
<!-- ### Defining more connections -->
### Defining more connections

<!-- When your application talks to more than one database, such as a separate reporting database, add named connections to `cfg.Database.Connections` in your options' [`configure` function](configuration.md#changing-laravels-configuration), which Laravel runs for your application and its tests. Read each connection's URL from a variable of your choosing: -->
独立したレポート用データベースなど、複数のデータベースを使うアプリケーションでは、オプションの[`configure` function](configuration.md#changing-laravels-configuration)で、`cfg.Database.Connections`に名前付きの接続を追加してください。Laravelはアプリケーションとそのテストでこの関数を実行します。各接続のURLは、任意の変数から読み取ってください。

```go
// bootstrap/app.go
package bootstrap

import "go.laravel.com/config"

func configure(cfg *config.Config, env *config.Env) {
	cfg.Database.Connections = map[string]config.Connection{
		"reporting": {
			URL:            env.String("REPORTING_DATABASE_URL"),
			MaxConnections: 20,
		},
	}
}
```

<!-- A named connection uses the drivers in `Options.Drivers`, so list the driver for each URL's scheme. If a connection's URL is empty (for example, when the variable isn't set on your machine), each query on the connection fails with an error that says so. -->
名前付き接続は `Options.Drivers` のドライバーを使用するため、各 URL のスキームに対応するドライバーを列挙してください。接続の URL が空の場合（たとえば、マシン上で変数が設定されていない場合）、その接続での各クエリは、その旨を示すエラーで失敗します。

<!-- Once your application defines named connections, `DB_CONNECTION` may make one of them the default database in place of `DATABASE_URL` to switch between a local SQLite file and PostgreSQL: -->
アプリケーションで名前付き接続を定義すると、`DB_CONNECTION` によって `DATABASE_URL` の代わりにそのいずれかをデフォルトのデータベースにして、ローカルの SQLite ファイルと PostgreSQL を切り替えられます。

```ini
DB_CONNECTION=sqlite
```

<!-- By default, each connection keeps a pool of up to 10 open connections. Under heavy concurrency, you may raise the default connection's pool size with `DB_MAX_CONNECTIONS`, keeping the combined total across every copy of your application below your database server's connection limit: -->
デフォルトでは、各接続は開いた接続を最大10個保持するプールを使います。同時処理が多い場合は、`DB_MAX_CONNECTIONS`でデフォルト接続のプールサイズを増やせます。すべてのアプリケーションインスタンスの合計が、データベースサーバーの接続上限を下回るようにしてください。

```ini
DB_MAX_CONNECTIONS=25
```

<!-- For named connections, set the `MaxConnections` field of `config.Connection`, as `reporting` does above. Laravel opens connections lazily on the first query, so an unreachable database does not prevent your application from starting. -->
名前付き接続では、上記の `reporting` と同様に、`config.Connection` の `MaxConnections` フィールドを設定してください。Laravel は最初のクエリ時に接続を遅延して開くため、データベースに到達できなくてもアプリケーションの起動は妨げられません。

<!-- If every new pooled connection needs session settings (like a PostgreSQL `search_path` or a SQLite `PRAGMA`), list those statements in `Init` on `cfg.Database.Init` or a named `config.Connection`: -->
プール内の新しい接続すべてにセッション設定（PostgreSQL の `search_path` や SQLite の `PRAGMA` など）が必要な場合は、`cfg.Database.Init` または名前付きの `config.Connection` の `Init` に、それらのステートメントを列挙してください。

```go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Database.Init = []string{"set search_path to app, public"}
}
```

<!-- Don't use `Init` for session settings behind a transaction-mode pooler (such as PgBouncer, Neon, or Laravel Cloud Serverless Postgres), because pooled connections are shared across transactions. Configure the setting on the database role instead (`alter role app set search_path to app, public`), or connect using the direct URL. -->
トランザクションモードのプーラー（PgBouncer、Neon、Laravel Cloud Serverless Postgresなど）の背後では、接続がトランザクション間で共有されるため、セッション設定に`Init`を使用しないでください。代わりにデータベースロールで設定するか（`alter role app set search_path to app, public`）、直接接続用のURLを使用してください。

<!-- To run a query on a named connection, see [Using more than one database](#using-more-than-one-database). -->
名前付き接続でクエリを実行するには、[Using more than one database](#using-more-than-one-database) を参照してください。

<!--
> [!NOTE]
> Tests ignore `DB_CONNECTION`, because [`RefreshDatabase`](#testing) names its test database after `DATABASE_URL`. To run your tests on another database, set `DATABASE_URL` for that run (for example, `DATABASE_URL=mysql://root@127.0.0.1/laravel go test ./...`).
-->
> [!NOTE]
> [`RefreshDatabase`](#testing) は `DATABASE_URL` に基づいてテスト用データベースに名前を付けるため、テストでは `DB_CONNECTION` が無視されます。別のデータベースでテストを実行するには、その実行時に `DATABASE_URL` を設定してください（例：`DATABASE_URL=mysql://root@127.0.0.1/laravel go test ./...`）。

<a name="time-precision"></a>
<!-- ### Time precision -->
### Time precision

<!-- By default, each database connection stores times with microsecond precision (6 fractional digits of seconds), matching the maximum precision supported by PostgreSQL and MySQL. Before a query writes a `time.Time`, Laravel truncates it to the connection's precision rather than letting the database round it, and the [schema builder's](schema.md#column-types) time columns use the same precision by default. That way, a row written at `date.Now(ctx)` is never rounded forward into the future, so a query for records up to now always finds it. -->
デフォルトでは、各データベース接続は、PostgreSQLとMySQLがサポートする最大精度に合わせ、マイクロ秒精度（秒の小数点以下6桁）で時刻を保存します。クエリが`time.Time`を書き込む前に、Laravelはデータベースに丸めさせるのではなく、接続の精度に合わせて切り捨てます。[schema builder's](schema.md#column-types)時刻カラムも、デフォルトで同じ精度を使います。そのため、`date.Now(ctx)`で書き込まれた行が未来の時刻に丸められることはなく、現在までのレコードを検索すれば必ずその行が見つかります。

<!-- To store whole seconds instead, or any precision from `0` to `6` digits, set `DB_TIME_PRECISION` in your `.env` file: -->
秒単位、または`0`から`6`桁の任意の精度で保存するには、`.env`ファイルで`DB_TIME_PRECISION`を設定してください。

```ini
DB_TIME_PRECISION=0
```

<!-- For named connections, set the `TimePrecision` field of `config.Connection` in your `configure` function, from `time.Microsecond` to `time.Second`: -->
名前付き接続では、`configure`関数で`config.Connection`の`TimePrecision`フィールドを、`time.Microsecond`から`time.Second`の値に設定してください。

```go
cfg.Database.Connections = map[string]config.Connection{
	"legacy": {
		URL:           env.String("LEGACY_DATABASE_URL"),
		TimePrecision: time.Second,
	},
}
```

<!-- When customizing a column with `.Precision(n)` in a migration, give it at least the connection's precision. A column with less precision than its connection causes the database to round incoming values instead of truncating them, while a column with higher precision still only receives values truncated to the connection's precision. -->
マイグレーションで`.Precision(n)`を使ってカラムを調整する場合、少なくとも接続と同じ精度を指定してください。カラムの精度が接続より低いと、データベースは入力値を切り捨てずに丸めます。精度が高いカラムでも、接続の精度に切り捨てられた値しか受け取りません。

<!--
> [!NOTE]
> If you change `DB_TIME_PRECISION` in an application that has already run migrations, write a new migration to update your existing time columns with `.Precision(n).Change()`.
-->
> [!NOTE]
> すでにマイグレーションを実行したアプリケーションで `DB_TIME_PRECISION` を変更する場合は、`.Precision(n).Change()` を使用して既存の時刻カラムを更新する新しいマイグレーションを作成してください。

<a name="driver-options"></a>
<!-- ### Driver options -->
### Driver options

<!-- Your database host may require TLS, or you may want a shorter connection timeout than the default. Put settings like these in the URL's query string, using the parameter names your driver reads: -->
データベースホストがTLSを要求する場合や、デフォルトより短い接続タイムアウトが必要な場合があります。こうした設定は、ドライバが読み取るパラメータ名を使って、URLのクエリ文字列に指定してください。

```ini
# PostgreSQL
DATABASE_URL=postgres://app:secret@db.internal/app?sslmode=require

# MySQL and MariaDB
DATABASE_URL=mysql://app:secret@db.internal/app?tls=true
```

<!-- PostgreSQL takes the same parameters as its `psql` tool, such as `sslmode` and `connect_timeout`. MySQL and MariaDB take the [options of Go's MySQL driver](https://github.com/go-sql-driver/mysql#parameters), including `tls` and `timeout`. If your password contains characters like `@`, `/`, or `:`, percent-encode it in the URL, so `p@ss` becomes `p%40ss`. -->
PostgreSQL は、`sslmode` や `connect_timeout` など、`psql` ツールと同じパラメータを受け付けます。MySQL と MariaDB は、`tls` と `timeout` を含む [options of Go's MySQL driver](https://github.com/go-sql-driver/mysql#parameters) を受け付けます。パスワードに `@`、`/`、`:` などの文字が含まれる場合は、URL 内でパーセントエンコードしてください。これにより、`p@ss` は `p%40ss` になります。

<a name="short-lived-passwords"></a>
<!-- ### Short-lived passwords -->
### Short-lived passwords

<!-- Some databases log in with a password that expires, such as an [IAM authentication token](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.IAMDBAuth.html) for Amazon RDS or Aurora, which is valid for 15 minutes, or a password that a secrets manager rotates. Instead of putting the password in `DATABASE_URL`, set `Password` on `cfg.Database` or a named `config.Connection` in your `configure` function. The pool calls it each time it opens a new physical connection, with the caller's context and the host, port, and user that connection logs in to: -->
一部のデータベースでは、15分間有効な Amazon RDS または Aurora の[IAM authentication token](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.IAMDBAuth.html)や、シークレットマネージャがローテーションするパスワードなど、有効期限のあるパスワードでログインします。パスワードを`DATABASE_URL`に記述する代わりに、`configure`関数内の`cfg.Database`または名前付きの`config.Connection`に`Password`を設定します。プールは新しい物理接続を開くたびに、呼び出し元のコンテキストと、接続先のホスト、ポート、ユーザーを渡してこれを呼び出します。

```go
// bootstrap/app.go
package bootstrap

import (
	"context"

	"go.laravel.com/config"
)

func configure(cfg *config.Config, env *config.Env) {
	cfg.Database.Password = func(
		ctx context.Context,
		req config.PasswordRequest,
	) (string, error) {
		// Retrieve the password from AWS RDS IAM auth, a secrets manager, etc...
		return fetchPassword(ctx, req.Host, req.Port, req.Username)
	}
}
```

<!-- The callback only runs when a connection opens, so a connection that has logged in keeps working after its password expires. It receives the caller's context, so cancellation and deadlines stop a stalled provider, and any error it returns fails the query with `db.ErrPassword` wrapping your error. Each writer and read replica host receives its own `config.PasswordRequest`, so a token signed for one host is never reused for another. Schema dumps and loads pass the callback's password to `pg_dump`, `psql`, `mysqldump`, and `mysql` as well. SQLite connections don't log in with a password and reject a `Password` callback. -->
コールバックは接続を開くときにのみ実行されるため、ログイン済みの接続はパスワードの有効期限が切れた後も引き続き動作します。コールバックは呼び出し元のコンテキストを受け取るため、キャンセルや期限により、応答が停滞しているプロバイダを停止できます。また、コールバックがエラーを返すと、クエリはそのエラーをラップした`db.ErrPassword`で失敗します。各書き込みホストと読み取りレプリカホストにはそれぞれ固有の`config.PasswordRequest`が渡されるため、あるホスト用に署名されたトークンが別のホストに再利用されることはありません。スキーマのダンプとロードでも、コールバックのパスワードが`pg_dump`、`psql`、`mysqldump`、`mysql`に渡されます。SQLite 接続はパスワードでログインせず、`Password`コールバックを拒否します。

<!-- For RDS and Aurora IAM authentication, sign tokens inside the callback (for example with the AWS SDK's `auth.BuildAuthToken`), leave the password out of `DATABASE_URL`, and require TLS: -->
RDS と Aurora の IAM 認証では、コールバック内でトークンに署名し（たとえば AWS SDK の`auth.BuildAuthToken`を使用）、`DATABASE_URL`にパスワードを含めず、TLS を必須にします。

```ini
DATABASE_URL=postgres://app@my-db.abc123.us-east-1.rds.amazonaws.com/app?sslmode=verify-full&sslrootcert=/etc/ssl/rds-global-bundle.pem
```

<!-- For MySQL or Aurora MySQL IAM authentication, include `allowCleartextPasswords=true` alongside mandatory TLS (such as `tls=true` or a registered TLS config carrying the RDS CA bundle): -->
MySQL または Aurora MySQL の IAM 認証では、必須の TLS（`tls=true`や RDS CA バンドルを含む登録済みの TLS 設定など）とともに`allowCleartextPasswords=true`を含めます。

```ini
DATABASE_URL=mysql://app@my-db.abc123.us-east-1.rds.amazonaws.com/app?tls=true&allowCleartextPasswords=true
```

<a name="running-queries"></a>
<!-- ## Running queries -->
## Running queries

<!-- Once your connection is configured, you may run queries with `db.Select`, `db.SelectOne`, and `db.Exec`. Write your SQL as usual, and put a `?` wherever a value goes. Laravel binds each value as a query parameter, so a value can never inject SQL. This handler finds a user by the ID in the URL, and responds with a `404` when there's no such user: -->
接続を設定すると、`db.Select`、`db.SelectOne`、`db.Exec`でクエリを実行できます。通常どおりSQLを書き、値を入れる場所に`?`を置いてください。Laravelは各値をクエリパラメータとしてバインドするため、値からSQLを注入することはできません。次のハンドラは、URL内のIDでユーザーを検索し、存在しなければ`404`で応答します。

```go
// handlers/users/users.go
package users

import (
	"go.laravel.com/db"
	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	id, err := r.PathInt("user")
	if err != nil {
		return web.Fail(err)
	}

	type userSummary struct {
		ID   int64  `json:"id"`
		Name string `json:"name"`
	}
	user, err := db.SelectOne[userSummary](r, "select id, name from users where id = ?", id)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(user)
}
```

<!-- `?` works on every database. On PostgreSQL, Laravel numbers the placeholders `$1`, `$2`, and so on before it sends the query, so that's what you'll see in its errors and your log. -->
`?`はすべてのデータベースで動作します。PostgreSQLでは、Laravelがクエリを送る前にプレースホルダを`$1`、`$2`のように採番するため、エラーやログにはその形式で表示されます。

<!-- The first argument is a `context.Context` that carries your application, and `db` finds your database through it. In a handler, pass the request, so the query also stops when [the request ends](context.md#when-a-request-ends). Code below your handlers takes a `context.Context` instead, and runs its queries with it: -->
最初の引数はアプリケーションを保持する`context.Context`で、`db`はそこからデータベースを見つけます。ハンドラではリクエストを渡すと、[the request ends](context.md#when-a-request-ends)時にクエリも停止します。ハンドラの下位のコードは、代わりに`context.Context`を受け取り、それを使ってクエリを実行します。

```go
// orders/orders.go
package orders

import (
	"context"

	"go.laravel.com/db"
)

func Ship(ctx context.Context, id int64) error {
	_, err := db.Exec(ctx, "update orders set status = 'shipped' where id = ?", id)

	return err
}
```

<!-- A handler calls `orders.Ship(r, id)`. Console commands, queued jobs, listeners, and tests also receive a context that carries your application, so they may call `orders.Ship` too. When the caller is inside a [transaction](#transactions), the function's queries join that transaction. -->
ハンドラは`orders.Ship(r, id)`を呼び出します。コンソールコマンド、キュージョブ、リスナ、テストもアプリケーションを保持するコンテキストを受け取るため、`orders.Ship`を呼び出せます。呼び出し元が[transaction](#transactions)内にある場合、関数のクエリはそのトランザクションに参加します。

<a name="running-a-select-query"></a>
<!-- ### Running a select query -->
### Running a select query

<!-- To read rows, give `db.Select` the row type in brackets, and it returns a slice of every row. `db.SelectOne` returns only the first row. Each row scans into a struct by column name, as [Mapping rows to structs](#mapping-rows-to-structs) describes: -->
行を読み取るには、角括弧に行の型を指定して`db.Select`を呼び出してください。すべての行を含むスライスを返します。`db.SelectOne`は最初の行だけを返します。各行は、[Mapping rows to structs](#mapping-rows-to-structs)で説明するように、カラム名に基づいて構造体にスキャンされます。

```go
// users/users.go
package users

import (
	"context"

	"go.laravel.com/db"

	"app/models"
)

func Verified(ctx context.Context) ([]models.User, error) {
	return db.Select[models.User](ctx, "select * from users where email_verified_at is not null")
}
```

<!-- When a query selects a single column (like each user's email address or a count), each row scans into a plain value instead: -->
クエリが単一のカラム（各ユーザーのメールアドレスや件数など）を選択する場合、各行は代わりに単純な値にスキャンされます：

```go
emails, err := db.Select[string](ctx, "select email from users where name like ?", "T%")

count, err := db.SelectOne[int64](ctx, "select count(*) from users")
```

<!-- When no row matches, `Select` returns an empty slice, and `SelectOne` returns a `*db.NotFoundError`, which responds with a `404`, as [Handling errors](#handling-errors) describes. (When you need to scan into an existing pointer, for example in reflection helpers, `db.SelectInto` and `db.SelectOneInto` take a pointer destination.) -->
一致する行がない場合、`Select` は空のスライスを返し、`SelectOne` は `*db.NotFoundError` を返します。これは、[Handling errors](#handling-errors) で説明されているとおり、`404` で応答します。（リフレクション用のヘルパーなどで既存のポインタにスキャンする必要がある場合、`db.SelectInto` と `db.SelectOneInto` は格納先としてポインタを受け取ります。）

<!-- When calling a stored procedure on MySQL or MariaDB that returns multiple result sets (for example, a customer's details and then their orders), use `db.SelectSets`. It scans each result set into the slice at the same position in its list: -->
MySQL または MariaDB で、複数の結果セット（顧客の詳細と、それに続くその顧客の注文など）を返すストアドプロシージャを呼び出す場合は、`db.SelectSets` を使用します。各結果セットは、リスト内の同じ位置にあるスライスにスキャンされます：

```go
var users []models.User
var orders []models.Order

err := db.SelectSets(ctx, []any{&users, &orders}, "call customer_summary(?)", 42)
```

<a name="running-insert-update-and-delete-statements"></a>
<!-- ### Running insert, update, and delete statements -->
### Running insert, update, and delete statements

<!-- Use `Exec` to run statements that change rows. It returns a `sql.Result`, whose `RowsAffected` method returns the number of rows the statement changed: -->
行を変更する文には`Exec`を使ってください。`sql.Result`を返し、その`RowsAffected`メソッドは、文が変更した行数を返します。

```go
_, err := db.Exec(ctx, "insert into users (name, email) values (?, ?)", "Taylor", "taylor@example.com")
if err != nil {
	return err
}

result, err := db.Exec(ctx, "update users set votes = 100 where name = ?", "Taylor")
if err != nil {
	return err
}

updated, err := result.RowsAffected()
```

<!-- Run statements that return nothing (like `drop table`) with `Exec` too. To get the new row's ID back, see [Returning inserted IDs](#returning-inserted-ids). -->
何も返さないステートメント（`drop table` など）も、`Exec` で実行します。新しい行の ID を取得するには、[Returning inserted IDs](#returning-inserted-ids) を参照してください。

<!-- To run multiple statements separated by semicolons without preparing them or binding values, use `db.Unprepared`: -->
セミコロンで区切られた複数のステートメントを、プリペアや値のバインドを行わずに実行するには、`db.Unprepared` を使用します：

```go
_, err := db.Unprepared(ctx, `
	create table audit_logs (id integer primary key, message text);
	create index audit_logs_message_index on audit_logs (message);
`)
```

<!--
> [!WARNING]
> Never interpolate user input into `db.Unprepared`. It sends the SQL directly without parameter binding.
-->
> [!WARNING]
> ユーザー入力を `db.Unprepared` に埋め込むことは絶対に避けてください。これはパラメータのバインドを行わずに SQL を直接送信します。

<a name="binding-values"></a>
<!-- ### Binding values -->
### Binding values

<!-- Each `?` binds one value, in the order you pass them. A value may be a string, a number, a `bool`, a `time.Time`, a `[]byte`, or a pointer to one of those, and a `nil` pointer binds `NULL`: -->
各`?`は、渡した順序で1つの値をバインドします。値には、文字列、数値、`bool`、`time.Time`、`[]byte`、またはそれらへのポインタを使えます。`nil`ポインタは`NULL`としてバインドされます。

```go
var nickname *string // nil, so the column becomes NULL

_, err := db.Exec(ctx, "update users set nickname = ? where id = ?", nickname, 42)
```

<!-- To match against a list (for example, the users who have any of several roles), wrap the slice in `db.In`. It binds one value per item in place of its `?`: -->
リストに対して照合するには（たとえば、複数のロールのいずれかを持つユーザーを探す場合）、スライスを `db.In` でラップします。対応する `?` の位置に、項目ごとに 1 つの値をバインドします：

```go
roles := []string{"admin", "editor"}

users, err := db.Select[models.User](ctx, "select * from users where role in (?)", db.In(roles))
```

<!-- An empty slice returns an error without running the query, because `in ()` isn't valid SQL, so check for one first when the list comes from input. A slice passed without `db.In` binds as a single value, which most drivers refuse. -->
`in ()`は有効なSQLではないため、空のスライスはクエリを実行せずにエラーを返します。入力からリストを取得した場合、先に空でないか確認してください。`db.In`なしで渡したスライスは単一の値としてバインドされ、ほとんどのドライバはこれを拒否します。

<a name="inserting-many-rows"></a>
<!-- #### Inserting many rows -->
#### Inserting many rows

<!-- To insert a slice in one statement (like a list of users you're importing), pass it with `db.Rows` after `values`. `db.Rows` writes one parenthesized row per item, holding the columns you name in that order. Each item is either a struct, whose fields map to columns as [Mapping rows to structs](#mapping-rows-to-structs) describes, or a `db.Values`: -->
スライス（インポートするユーザーのリストなど）を1つのステートメントで挿入するには、`values`の後に`db.Rows`で渡します。`db.Rows`は各項目につき括弧で囲まれた行を1つ書き込み、指定した順序でカラムを含めます。各項目は、[Mapping rows to structs](#mapping-rows-to-structs)の説明に従ってフィールドがカラムに対応する構造体、または`db.Values`のいずれかです:

```go
type NewUser struct {
	Name  string
	Email string
}

users := []NewUser{
	{Name: "Taylor", Email: "taylor@example.com"},
	{Name: "Jess", Email: "jess@example.com"},
}

result, err := db.Exec(ctx, "insert into users (name, email) values ?", db.Rows(users, "name", "email"))
```

<!-- Put `db.Rows`'s `?` directly after `values`, without parentheses around it. Each column of each row is a parameter, and PostgreSQL and MySQL allow 65,535 parameters in one query, while SQLite allows 32,766. Insert a larger slice in chunks. -->
`db.Rows`の`?`は、括弧で囲まず、`values`の直後に置いてください。各行の各カラムが1つのパラメータになります。PostgreSQLとMySQLは1クエリで65,535個、SQLiteは32,766個のパラメータを許可します。それより大きいスライスは、チャンクに分けて挿入してください。

<a name="mapping-rows-to-structs"></a>
<!-- ### Mapping rows to structs -->
### Mapping rows to structs

<!-- Most queries read rows into your own structs. Laravel matches each field to the column with the field's name in snake case, so `CreatedAt` reads `created_at` and `UserID` reads `user_id`. A `db` tag names another column, and `db:"-"` skips the field. Give a column that may be `NULL` a pointer field, which is `nil` for `NULL`: -->
ほとんどのクエリは、独自の構造体に行を読み込みます。Laravelは各フィールドを、フィールド名のスネークケースに対応するカラムにマッピングします。そのため、`CreatedAt`は`created_at`を、`UserID`は`user_id`を読み取ります。`db`タグで別のカラムを指定でき、`db:"-"`はフィールドをスキップします。`NULL`になり得るカラムにはポインタフィールドを使ってください。`NULL`の場合は`nil`になります。

```go
type Subscriber struct {
	ID          int64      `json:"id"`
	Email       string     `json:"email" db:"email_address"`
	Nickname    *string    `json:"nickname"`
	GitHubLogin string     `json:"github_login" db:"github_login"`
	ConfirmedAt *time.Time `json:"confirmed_at"`
	Unread      int        `json:"unread" db:"-"`
}

subscribers, err := db.Select[Subscriber](ctx, "select * from subscribers order by id")
```

<!-- Watch for names that Go capitalizes inside a word: `GitHubLogin` reads `git_hub_login` unless a tag says `github_login`. The `db` and `json` tags are separate, so a struct that you return as JSON needs both. -->
Goで単語の途中が大文字になる名前に注意してください。`GitHubLogin`は、タグで`github_login`を指定しない限り、`git_hub_login`を読み取ります。`db`タグと`json`タグは別なので、JSONで返す構造体には両方が必要です。

<!-- Mapping ignores extra columns. A `NULL` in a field that isn't a pointer returns an error. When a [model](models.md) or a [query builder](queries.md) query reads every column, a field without a column is an error too, so a misspelled tag fails with `db: subscribers has no column git_hub_login for Subscriber.GitHubLogin`. Tag a field that isn't a column with `db:"-"`, as the example does for `Unread`. -->
マッピングは余分なカラムを無視します。ポインタではないフィールドの`NULL`はエラーになります。[model](models.md)や[query builder](queries.md)のクエリがすべてのカラムを読み取る場合、対応するカラムのないフィールドもエラーになるため、タグのスペルミスは`db: subscribers has no column git_hub_login for Subscriber.GitHubLogin`で失敗します。例の`Unread`のように、カラムではないフィールドには`db:"-"`を付けてください。

<!-- When several tables share columns, such as `created_at` and `updated_at`, you may put those fields in a struct of their own and embed it. The embedded struct's fields map to columns as if the outer struct declared them: -->
複数のテーブルが`created_at`や`updated_at`などのカラムを共有する場合、これらのフィールドを独立した構造体にまとめて埋め込めます。埋め込んだ構造体のフィールドは、外側の構造体で宣言したかのようにカラムへマッピングされます。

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

<!-- After an insert, you'll often need the new row's ID to redirect to the page that shows it. The query builder's [`InsertGetID`](queries.md#inserts) returns it on every database. In raw SQL on PostgreSQL, SQLite, and MariaDB, write a `returning` clause and read the ID with `SelectOne`: -->
挿入後、その行を表示するページにリダイレクトするために、新しい行のIDが必要になることがよくあります。クエリビルダーの[`InsertGetID`](queries.md#inserts)は、すべてのデータベースでそのIDを返します。PostgreSQL、SQLite、MariaDBで生のSQLを使う場合は、`returning`句を記述し、`SelectOne`でIDを読み取ります:

```go
id, err := db.SelectOne[int64](ctx, "insert into users (name) values (?) returning id", "Taylor")
```

<!-- MySQL does not support `returning`. Run the insert with `Exec`, and read the auto-increment ID with the `sql.Result`'s `LastInsertId` method, which works on MySQL, MariaDB, and SQLite: -->
MySQLは`returning`をサポートしません。`Exec`で挿入し、`sql.Result`の`LastInsertId`メソッドで自動増分IDを読み取ってください。このメソッドは、MySQL、MariaDB、SQLiteで動作します。

```go
result, err := db.Exec(ctx, "insert into users (name) values (?)", "Taylor")
if err != nil {
	return err
}

id, err := result.LastInsertId()
```

<!-- To get whole rows back from an insert, update, or delete, including the defaults and keys the database filled in, use the query builder's `InsertReturning`, `UpdateReturning`, or `DeleteReturning` methods (supported on PostgreSQL, SQLite, and, for inserts and deletes, MariaDB). -->
挿入、更新、削除で、データベースが設定したデフォルト値やキーを含む行全体を取得するには、クエリビルダの`InsertReturning`、`UpdateReturning`、`DeleteReturning`メソッドを使ってください。PostgreSQLとSQLiteでサポートし、MariaDBでは挿入と削除をサポートします。

<a name="json-columns-and-types-of-your-own"></a>
<!-- ### JSON columns and types of your own -->
### JSON columns and types of your own

<!-- Some data has a shape but no columns of its own, such as a user's notification preferences. Store it in a `json` column, and declare its field as a `db.JSON` of the Go type it holds: -->
ユーザーの通知設定のように、構造はあっても専用のカラムを持たないデータがあります。`json`カラムに保存し、保持するGoの型を指定した`db.JSON`としてフィールドを宣言してください。

```go
import "go.laravel.com/db"

type Preferences struct {
	Theme         string `json:"theme"`
	Notifications bool   `json:"notifications"`
}

type User struct {
	ID          int64                 `json:"id"`
	Roles       db.JSON[[]string]     `json:"roles"`
	Preferences *db.JSON[Preferences] `json:"preferences"`
}
```

<!-- A `db.JSON` holds its value in the field `V`, as the standard library's `sql.Null` does. Wrap values with `db.NewJSON`, bind them in queries as you would a string or a number, and read `V` once the row is scanned: -->
`db.JSON`は、標準ライブラリの`sql.Null`と同じく、`V`フィールドに値を保持します。`db.NewJSON`で値をラップし、文字列や数値と同じようにクエリにバインドして、行がスキャンされたら`V`を読み取ってください。

```go
preferences := db.NewJSON(Preferences{Theme: "dark", Notifications: true})

_, err := db.Exec(ctx, "update users set preferences = ? where id = ?", preferences, 42)

user, err := db.SelectOne[User](ctx, "select id, roles, preferences from users where id = ?", 42)

theme := user.Preferences.V.Theme
```

<!-- Declare a nullable column's field as a pointer (`*db.JSON[Preferences]`), which is `nil` for `NULL`. When you return the user as JSON, a `db.JSON` field encodes as the value it holds (`"roles": ["admin", "billing"]`), rather than as an object with a `V` key. To filter by a key inside the document (for example, every user whose theme is dark), check out the query builder's section on [JSON columns](queries.md#json-columns). -->
NULLを許容するカラムのフィールドは、ポインター（`*db.JSON[Preferences]`）として宣言します。`NULL`の場合は`nil`になります。ユーザーをJSONとして返すと、`db.JSON`フィールドは`V`キーを持つオブジェクトではなく、保持している値（`"roles": ["admin", "billing"]`）としてエンコードされます。ドキュメント内のキーで絞り込むには（たとえば、テーマがダークのユーザーをすべて取得する場合）、クエリビルダーの[JSON columns](queries.md#json-columns)のセクションを参照してください。

<!-- For custom conversions (for example, a brand color stored as text like `#ff2d20`), give your type a `Value` method, which returns what to write, and a `Scan` method, which reads the column back. These are the standard library's `driver.Valuer` and `sql.Scanner` interfaces: -->
独自の変換（たとえば、`#ff2d20`のようなテキストとして保存するブランドカラー）を行うには、書き込む内容を返す`Value`メソッドと、カラムを読み戻す`Scan`メソッドを型に実装します。これらは標準ライブラリの`driver.Valuer`と`sql.Scanner`インターフェースです:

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
ドライバによってテキストカラムを文字列で返すものとバイト列で返すものがあるため、`Scan`は両方を受け取ります。

<a name="enums-uuids-and-ip-addresses"></a>
<!-- ### Enums, UUIDs, and IP addresses -->
### Enums, UUIDs, and IP addresses

<!-- To store one of a few fixed values (like a post's status), declare a string type with a constant for each value. A string type binds and scans as the string it holds, so it needs no methods of its own: -->
いくつかの固定値のいずれか（投稿のステータスなど）を保存するには、文字列型を宣言し、各値に対応する定数を定義します。文字列型は、保持している文字列としてバインドおよびスキャンされるため、独自のメソッドは必要ありません:

```go
type Status string

const (
	Draft     Status = "draft"
	Published Status = "published"
)

_, err := db.Exec(ctx, "update posts set status = ? where id = ?", Published, 42)
```

<!-- For UUIDs, use the standard library's `uuid.UUID`, and for IP addresses, `netip.Addr`. Laravel writes each one as text (`203.0.113.7`) and reads the text back into the type, on every database. The schema builder's [`UUID` and `IPAddress` columns](schema.md#column-types) hold that text: -->
UUIDには標準ライブラリの`uuid.UUID`を、IPアドレスには`netip.Addr`を使用します。Laravelは、すべてのデータベースでそれぞれをテキスト（`203.0.113.7`）として書き込み、そのテキストを元の型に読み戻します。スキーマビルダーの[`UUID` and `IPAddress` columns](schema.md#column-types)は、そのテキストを保持します:

```go
import (
	"context"
	"net/netip"
	"uuid"

	"go.laravel.com/db"
)

func RecordLogin(ctx context.Context, userID int64, ip netip.Addr) error {
	_, err := db.Exec(ctx,
		"insert into logins (id, user_id, ip_address) values (?, ?, ?)",
		uuid.NewV7(), userID, ip,
	)

	return err
}
```

<!-- Any type of your own with both a `MarshalText` and an `UnmarshalText` method writes and reads as text too, unless it's a string, a number, or a bool, or it has `Value` and `Scan` methods. Reading a value that `UnmarshalText` refuses returns an error. A nullable column needs a pointer field (`*netip.Addr`). -->
`MarshalText`メソッドと`UnmarshalText`メソッドの両方を持つ独自の型も、文字列、数値、boolのいずれかである場合、または`Value`メソッドと`Scan`メソッドを持つ場合を除き、テキストとして読み書きされます。`UnmarshalText`が受け付けない値を読み取ると、エラーが返されます。NULLを許容するカラムには、ポインターフィールド（`*netip.Addr`）が必要です。

<a name="dates-times-and-decimals"></a>
<!-- ### Dates, times, and decimals -->
### Dates, times, and decimals

<!-- Store moments (like when an order was paid) as `time.Time`, and calendar dates with no time of day (like the day an order ships) as [`date.Date`](time.md#calendar-dates). A nullable column needs a pointer field (`*time.Time`): -->
ある瞬間（注文の支払いが行われた日時など）は`time.Time`として、時刻を含まない暦上の日付（注文の発送日など）は[`date.Date`](time.md#calendar-dates)として保存します。NULLを許容するカラムには、ポインターフィールド（`*time.Time`）が必要です:

```go
import (
	"context"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
)

type Order struct {
	ID      int64      `json:"id"`
	ShipsOn date.Date  `json:"ships_on"`
	PaidAt  *time.Time `json:"paid_at"`
}

func MarkPaid(ctx context.Context, id int64) (Order, error) {
	_, err := db.Exec(ctx, "update orders set paid_at = ? where id = ?", date.Now(ctx), id)
	if err != nil {
		return Order{}, err
	}

	return db.SelectOne[Order](ctx, "select id, ships_on, paid_at from orders where id = ?", id)
}
```

<!--
| Go type | What it holds | PostgreSQL | MySQL | SQLite |
| --- | --- | --- | --- | --- |
| `date.Date` | A calendar date | `date` | `DATE` | Text |
| `time.Time` | A moment | `timestamptz` or `timestamp` | `TIMESTAMP` or `DATETIME` | Text |
-->
| Goの型 | 格納する値 | PostgreSQL | MySQL | SQLite |
| --- | --- | --- | --- | --- |
| `date.Date` | 暦日 | `date` | `DATE` | テキスト |
| `time.Time` | ある時点 | `timestamptz` または `timestamp` | `TIMESTAMP` または `DATETIME` | テキスト |

<!-- Laravel writes every `time.Time` in UTC, whatever its location, and reads times back in UTC, so a `time.Time` field reads the schema builder's `Timestamps()` columns on every database, even though some of those columns have no timezone. -->
Laravelは、`time.Time`のロケーションに関係なく、常にUTCで書き込み、UTCで読み取ります。そのため、一部のカラムにタイムゾーンがなくても、`time.Time`フィールドは、すべてのデータベースでスキーマビルダの`Timestamps()`カラムを読み取れます。

<!-- For exact decimals such as prices or account balances, use `numeric.Decimal` rather than a `float64`, because floats round: `0.1 + 0.2` is `0.30000000000000004`. For example, this function adds a shipping charge to an order's total: -->
価格や口座残高のように正確な小数が必要な場合は、`float64`ではなく`numeric.Decimal`を使ってください。浮動小数点数では丸めが起こり、`0.1 + 0.2`は`0.30000000000000004`になります。たとえば、次の関数は注文の合計額に送料を加えます。

```go
import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/numeric"
)

func AddShipping(ctx context.Context, id int64) error {
	total, err := db.SelectOne[numeric.Decimal](ctx, "select total from orders where id = ?", id)
	if err != nil {
		return err
	}

	total = total.Add(numeric.MustParse("4.99"))
	_, err = db.Exec(ctx, "update orders set total = ? where id = ?", total, id)

	return err
}
```

<!-- `Add`, `Sub`, and `Mul` are exact, while `Div` and `Round` round half away from zero to the number of places you give them. You can't compare decimals with `==`. Use `Equal` or `Cmp`, which treat `1.5` and `1.50` as equal. Give a nullable column a `*numeric.Decimal` field. A `Decimal` encodes to JSON as a string (`"149.99"`), so a JavaScript client keeps every digit. -->
`Add`、`Sub`、`Mul`は正確に計算します。一方、`Div`と`Round`は指定された桁数に丸め、端数がちょうど半分の場合はゼロから遠ざかる方向に丸めます。`==`で小数を比較することはできません。`Equal`または`Cmp`を使用してください。これらは`1.5`と`1.50`を等しいものとして扱います。NULLを許容するカラムには、`*numeric.Decimal`フィールドを指定してください。`Decimal`は文字列としてJSONにエンコードされるため（`"149.99"`）、JavaScriptクライアントですべての桁が保持されます。

<!-- `Decimal` maps to a `decimal` column, which the schema builder creates with `table.Decimal`. Parse decimals from text with `numeric.Parse` rather than from floats, so they preserve every digit. Because SQLite has no exact decimal type and stores a `decimal` column's fractions as floats, which hold about 15 digits, store higher-precision decimals in a text column on SQLite. -->
`Decimal`は`decimal`カラムに対応し、スキーマビルダーは`table.Decimal`でこのカラムを作成します。すべての桁を保持するため、小数は浮動小数点数からではなく、`numeric.Parse`を使ってテキストからパースしてください。SQLiteには正確な小数型がなく、`decimal`カラムの小数を約15桁の精度を持つ浮動小数点数として保存するため、SQLiteでより高精度の小数を扱う場合はテキストカラムに保存してください。

<a name="streaming-results"></a>
<!-- ### Streaming results -->
### Streaming results

<!-- `Select` loads every matching row into memory at once, which can exhaust memory when processing large tables such as a full subscriber list. To process rows one at a time, range over `db.Cursor`, which scans each row into the type you name as the database sends it: -->
`Select`は、一致するすべての行を一度にメモリへ読み込むため、全購読者一覧のような大きいテーブルを処理すると、メモリを使い果たす可能性があります。1行ずつ処理するには、`db.Cursor`をループしてください。データベースが送ってくる行を、指定した型に順次スキャンします。

```go
for subscriber, err := range db.Cursor[Subscriber](ctx, "select * from subscribers order by id") {
	if err != nil {
		return err
	}

	// Send the newsletter...
}
```

<!-- The cursor keeps a connection from the pool until the loop ends, so keep slow work out of the loop. To update the rows as you go, use the query builder's [`LazyByID`](queries.md#chunking-and-streaming), which reads a page of rows at a time. -->
カーソルはループが終わるまでプールの接続を保持するため、時間のかかる処理をループ内に入れないでください。処理しながら行を更新するには、1ページずつ行を読み取るクエリビルダの[`LazyByID`](queries.md#chunking-and-streaming)を使ってください。

<a name="handling-errors"></a>
<!-- ### Handling errors -->
### Handling errors

<!-- A query that fails returns a `*db.QueryError`, so passing it to `web.Fail` from a handler produces a `500` response and reports the error. The error's message includes the database error and the SQL, but leaves out the bound values, so passwords and tokens stay out of your log. -->
失敗したクエリは`*db.QueryError`を返すため、ハンドラから`web.Fail`に渡すと、`500`レスポンスを生成してエラーを報告します。エラーメッセージにはデータベースのエラーとSQLが含まれますが、バインドした値は含まれないため、パスワードやトークンはログに残りません。

<!-- Two kinds of failure usually need a different answer than a `500`: -->
通常、次の2種類の失敗には`500`とは異なる応答が必要です。

<!--
- When `SelectOne` finds no row, it returns a `*db.NotFoundError`, which responds with a `404`, so a handler that shows a record needs no check of its own. To handle a missing row yourself, check `db.IsNotFound(err)`, which matches both `*db.NotFoundError` and `sql.ErrNoRows`.
- When a write breaks a unique index (for example, a second account with the same email address), `db.IsUniqueViolation(err)` reports it.
-->
- `SelectOne`で行が見つからない場合は`*db.NotFoundError`が返され、`404`で応答するため、レコードを表示するハンドラーで独自にチェックする必要はありません。行が見つからない場合を自分で処理するには、`db.IsNotFound(err)`でチェックしてください。これは`*db.NotFoundError`と`sql.ErrNoRows`の両方に一致します。
- 書き込みが一意インデックスに違反した場合（たとえば、同じメールアドレスを持つ2つ目のアカウント）、`db.IsUniqueViolation(err)`がそれを報告します。

<!-- For example, this handler subscribes an email address to a newsletter. When the address is already subscribed, it shows the user a validation error instead of a `500`: -->
たとえば、このハンドラーはメールアドレスをニュースレターの購読に登録します。そのアドレスがすでに登録されている場合は、`500`の代わりにバリデーションエラーをユーザーに表示します。

```go
// handlers/subscribers/subscribers.go
package subscribers

import (
	"go.laravel.com/db"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

type Subscribe struct {
	Email string `json:"email"`
}

func (f *Subscribe) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Email, rule.Required, rule.Email))
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[Subscribe]()
	if err != nil {
		return web.Fail(err)
	}

	_, err = db.Exec(r, "insert into subscribers (email_address) values (?)", form.Email)
	if db.IsUniqueViolation(err) {
		return web.Invalid("email", "That email address is already subscribed.")
	}
	if err != nil {
		return web.Fail(err)
	}

	return web.Back().With("status", "You're subscribed!")
}
```

<!-- To classify other common database errors across PostgreSQL, MySQL, MariaDB, and SQLite, `db.FailureOf(err)` returns the kind of failure: -->
PostgreSQL、MySQL、MariaDB、SQLiteに共通するほかのデータベースエラーを分類するには、失敗の種類を返す`db.FailureOf(err)`を使ってください。

<!--
| Failure | Matches |
| --- | --- |
| `db.UniqueViolation` | Unique or primary key constraint violation |
| `db.ForeignKeyViolation` | Foreign key constraint violation |
| `db.CheckViolation` | [Check constraint](schema.md#check-constraints) violation |
| `db.Deadlock`, `db.LockTimeout` | A transaction the database cancelled, or a statement that gave up waiting for a lock |
| `db.ConnectionFailure`, `db.MissingDatabase` | A connection that couldn't open, or a database that doesn't exist |
| `db.LostConnection` | Dropped connection, server restart, unavailable database branch or shard, or failed-over primary that now refuses writes |
| `db.InvalidValue` | A value that a column's type can't hold |
-->
| 失敗 | 該当するエラー |
| --- | --- |
| `db.UniqueViolation` | 一意制約または主キー制約の違反 |
| `db.ForeignKeyViolation` | 外部キー制約の違反 |
| `db.CheckViolation` | [Check constraint](schema.md#check-constraints)違反 |
| `db.Deadlock`, `db.LockTimeout` | データベースによってキャンセルされたトランザクション、またはロックの待機を断念したステートメント |
| `db.ConnectionFailure`, `db.MissingDatabase` | 開けなかった接続、または存在しないデータベース |
| `db.LostConnection` | 接続の切断、サーバの再起動、利用できないデータベースブランチまたはシャード、あるいはフェイルオーバー後に書き込みを拒否するプライマリ |
| `db.InvalidValue` | カラムの型で保持できない値 |

<!-- If Laravel loses the connection while running a query, it reconnects and tries the query once more. This applies to both reads and writes. Laravel skips the retry inside transactions and once the driver starts returning rows. -->
Laravel がクエリの実行中に接続を失った場合、再接続してクエリをもう一度実行します。これは読み取りと書き込みの両方に適用されます。Laravel はトランザクション内では再試行せず、ドライバが行を返し始めた後も再試行しません。

<!-- If the database commits a write before the connection drops, the retry can apply it twice. For example, to prevent duplicate orders, give each order a unique reference and enforce it with a unique index. -->
接続が切れる前にデータベースが書き込みをコミットした場合、再試行によって同じ書き込みが二重に適用される可能性があります。たとえば、注文の重複を防ぐには、各注文に一意の参照を付け、一意インデックスでその一意性を保証します。

<a name="transactions"></a>
<!-- ## Transactions -->
## Transactions

<!-- When transferring funds between two accounts, both updates must succeed or fail together. Use `db.Transaction` to run a function inside a database transaction. Laravel tries to commit when the function returns `nil` and rolls back when it returns an error or panics. The function receives a context that's in the transaction, and every query you run with it joins the transaction: -->
2つの口座間で資金を移動する場合、両方の更新がともに成功するか、ともに失敗する必要があります。`db.Transaction`を使用すると、データベーストランザクション内で関数を実行できます。Laravelは、関数が`nil`を返すとコミットを試み、エラーを返すかパニックが発生するとロールバックします。関数はトランザクション内のコンテキストを受け取り、そのコンテキストで実行するすべてのクエリはトランザクションに参加します：

```go
// accounts/accounts.go
package accounts

import (
	"context"

	"go.laravel.com/db"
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

<!-- `Transaction` returns the function's error as it is, so a `*db.NotFoundError` inside still responds with a `404`, and `errors.Is` still matches your own errors. When the transaction produces a value, use `db.TransactionValue` (or `db.TransactionValueWithAttempts`) so you don't need to declare a variable outside the closure: -->
`Transaction`は関数のエラーをそのまま返すため、内部の`*db.NotFoundError`も`404`で応答し、`errors.Is`も独自のエラーに引き続き一致します。トランザクションで値を返す場合は、`db.TransactionValue`または`db.TransactionValueWithAttempts`を使うと、クロージャの外に変数を宣言する必要がありません。

```go
order, err := db.TransactionValue(r, func(ctx context.Context) (models.Order, error) {
	return createOrder(ctx, form)
})
```

<!-- To run a transaction on a named connection, pass `Transaction` or `TransactionValue` the context that [`db.Connection`](#using-more-than-one-database) returns. -->
名前付き接続でトランザクションを実行するには、[`db.Connection`](#using-more-than-one-database)が返すコンテキストを`Transaction`または`TransactionValue`に渡してください。

<!-- Inside the function, everything that runs with its context joins the transaction: raw queries, the [query builder](queries.md), [model](models.md) writes and their hooks, [factories](factories.md), the [`Unique` and `Exists`](validation.md#database-records) validation rules, and any function of yours that you pass the context to. Writes to the [database cache store](cache.md#the-database-store) join it too, when the cache lives on the same database. -->
関数内では、そのコンテキストで実行されるものすべてがトランザクションに参加します。生のクエリ、[query builder](queries.md)、[model](models.md)の書き込みとそのフック、[factories](factories.md)、[`Unique` and `Exists`](validation.md#database-records)バリデーションルール、そしてコンテキストを渡した独自の関数が対象です。キャッシュが同じデータベースにある場合は、[database cache store](cache.md#the-database-store)への書き込みも参加します。

<!-- Calling `db.Transaction` with a context that's already in a transaction creates a savepoint. When the inner function returns an error, Laravel rolls back only its writes. However, MySQL and MariaDB roll back the whole transaction on a [deadlock](#handling-deadlocks). In that case, later queries and `db.Transaction` return the deadlock error even if your function returns `nil`. -->
すでにトランザクション内にあるコンテキストで`db.Transaction`を呼び出すと、セーブポイントが作成されます。内部の関数がエラーを返すと、Laravelはその関数による書き込みのみをロールバックします。ただし、MySQLとMariaDBは[deadlock](#handling-deadlocks)が発生するとトランザクション全体をロールバックします。その場合、関数が`nil`を返しても、それ以降のクエリと`db.Transaction`はデッドロックエラーを返します。

<!-- To check whether a context is inside an active transaction, call `db.InTransaction(ctx)`. To check a named connection, pass `db.InTransaction` the context that `db.Connection` returns. -->
コンテキストがアクティブなトランザクション内にあるかどうかを確認するには、`db.InTransaction(ctx)`を呼び出します。名前付き接続を確認するには、`db.Connection`が返すコンテキストを`db.InTransaction`に渡します。

<!-- A few queries behave differently inside a transaction: -->
一部のクエリは、トランザクション内では動作が異なります。

<!--
- A goroutine that you start yourself and that queries after `Transaction` returns fails with `db.ErrTransactionEnded`, because the transaction is gone. Wait for the work inside the function, or give the goroutine `db.Outside(ctx)`.
- To write something that must survive a rollback, such as a record of a failed payment attempt, run it with `db.Outside(ctx)`, which returns a copy of the context whose queries run outside the transaction. On SQLite, which lets one transaction write at a time, make such writes before the transaction begins or after it ends, because they wait for the transaction's lock.
- A query inside a [`db.Cursor`](#streaming-results) loop fails with `db.ErrCursorOpen`, because the cursor holds the transaction's connection. Read the rows with `Select` first.
- MySQL and MariaDB commit the transaction when they run a statement that changes a table (like `create table`), so keep schema changes out of transactions.

<a name="handling-deadlocks"></a>
-->
- 自分で起動した goroutine が`Transaction`から戻った後にクエリを実行すると、トランザクションがすでに存在しないため、`db.ErrTransactionEnded`で失敗します。関数内で処理の完了を待つか、goroutine に`db.Outside(ctx)`を渡してください。
- 失敗した支払い試行の記録など、ロールバック後も残す必要があるものを書き込むには、`db.Outside(ctx)`を使って実行してください。これは、クエリがトランザクションの外で実行されるコンテキストのコピーを返します。一度に書き込みを行えるトランザクションが1つだけの SQLite では、このような書き込みはトランザクションのロックが解放されるまで待機するため、トランザクションの開始前か終了後に行ってください。
- [`db.Cursor`](#streaming-results)ループ内のクエリは、カーソルがトランザクションの接続を保持しているため、`db.ErrCursorOpen`で失敗します。まず`Select`で行を読み取ってください。
- MySQL と MariaDB は、テーブルを変更するステートメント（`create table`など）を実行するとトランザクションをコミットするため、スキーマの変更はトランザクションの外で行ってください。

<a name="handling-deadlocks"></a>
<!-- ### Handling deadlocks -->
### Handling deadlocks

<!-- Under high concurrency, two transactions can deadlock, and the database cancels one of them. `TransactionWithAttempts` runs the function again when a deadlock or lock wait timeout occurs, up to the total number of attempts you give it: -->
同時処理が多い場合、2つのトランザクションがデッドロックし、データベースが片方を取り消すことがあります。`TransactionWithAttempts`は、デッドロックやロック待機タイムアウトが発生すると、指定した合計試行回数まで関数を再実行します。

```go
err := db.TransactionWithAttempts(ctx, 3, func(ctx context.Context) error {
	_, err := db.Exec(ctx, "update accounts set balance = balance + 1 where id = ?", 42)

	return err
})
```

<!-- Other errors, like a unique violation, don't retry. Keep side effects that can't run twice (for example, sending an email) out of the function, and hold them until the commit with [`AfterCommit`](#after-commit-work) instead. -->
一意性制約違反など、ほかのエラーでは再試行しません。2回実行できない副作用（メールの送信など）は関数の外に置き、代わりに[`AfterCommit`](#after-commit-work)を使ってコミットまで保留してください。

<a name="after-commit-work"></a>
<!-- ### Work after the commit -->
### Work after the commit

<!-- Some work should happen only once the data it describes is committed (like emailing a receipt for an order). `db.AfterCommit` registers that work from anywhere inside a transaction, without passing the transaction around. This function records an order, and sends the receipt once the order is committed: -->
処理の中には、その対象となるデータがコミットされてから初めて実行すべきものがあります（注文の領収書をメールで送る場合など）。`db.AfterCommit`は、トランザクション自体を引き回すことなく、トランザクション内のどこからでもその処理を登録できます。この関数は注文を記録し、注文がコミットされたら領収書を送信します。

```go
import (
	"context"

	"go.laravel.com/db"

	"app/store"
)

func PlaceOrder(ctx context.Context, email string, total int64) error {
	_, err := db.Exec(ctx, "insert into orders (email, total) values (?, ?)", email, total)
	if err != nil {
		return err
	}

	return db.AfterCommit(ctx, func(ctx context.Context) error {
		return store.SendReceipt(ctx, email, total)
	})
}

err := db.Transaction(ctx, func(ctx context.Context) error {
	return PlaceOrder(ctx, "taylor@example.com", 4999)
})
```

<!-- Here `app/store` stands for a package of your own. When no transaction is active, the function runs immediately. If the transaction rolls back, Laravel discards it. Inside a savepoint, the function waits until the outermost transaction commits. -->
ここで`app/store`は独自のパッケージを表します。アクティブなトランザクションがない場合、関数はすぐに実行されます。トランザクションがロールバックすると、Laravelは関数を破棄します。セーブポイント内では、一番外側のトランザクションがコミットするまで待ちます。

<!-- If a held function fails, the data is already committed, so there's nothing for the caller to undo. `Transaction` [reports](errors.md#reporting-and-carrying-on) the error as a `*db.AfterCommitError` and returns `nil`, and the held functions after the failed one don't run. -->
保留した関数が失敗しても、データはすでにコミットされているため、呼び出し元が取り消せるものはありません。`Transaction`は、エラーを`*db.AfterCommitError`として[reports](errors.md#reporting-and-carrying-on)し、`nil`を返します。失敗した関数より後の保留関数は実行されません。

<!-- Held functions live in memory, so they are lost if the process stops before they run. For durable follow-up work, [dispatch a queued job](queues.md#jobs-and-database-transactions) instead. Jobs and [events](events.md#database-transactions) dispatched with a context that's in a transaction wait for the commit automatically. -->
保留した関数はメモリ内にあるため、実行前にプロセスが停止すると失われます。永続性が必要な後続処理には、代わりに[dispatch a queued job](queues.md#jobs-and-database-transactions)を使ってください。トランザクション内のコンテキストでディスパッチしたジョブや[events](events.md#database-transactions)は、自動的にコミットを待ちます。

<a name="observing-a-transaction"></a>
<!-- ### Observing a transaction -->
### Observing a transaction

<!-- Sometimes you need to know whether a transaction committed or rolled back, such as recording metrics or writing an audit log. Call `db.ObserveTransaction(ctx)` inside a transaction to get a `*db.TransactionObserver` you can wait on from [background work](tasks.md#background-work). Pass `db.Outside(ctx)` to `laravel.Background` so the background goroutine starts immediately instead of waiting for a commit: -->
メトリクスの記録や監査ログへの書き込みなど、トランザクションがコミットされたかロールバックされたかを知る必要がある場合があります。トランザクション内で `db.ObserveTransaction(ctx)` を呼び出すと、[background work](tasks.md#background-work) から待機できる `*db.TransactionObserver` を取得できます。バックグラウンドの goroutine がコミットを待たずにすぐに開始されるように、`laravel.Background` に `db.Outside(ctx)` を渡します。

```go
// orders/metrics.go
package orders

import (
	"context"
	"log/slog"

	laravel "go.laravel.com"
	"go.laravel.com/db"
)

func TrackOrderOutcome(ctx context.Context, orderID int64) {
	observer, ok := db.ObserveTransaction(ctx)
	if !ok {
		return
	}

	laravel.Background(db.Outside(ctx), func(ctx context.Context) error {
		outcome, err := observer.Wait(ctx)
		if err != nil {
			return err
		}

		switch outcome {
		case db.TransactionCommitted:
			slog.InfoContext(ctx, "Order committed", "order_id", orderID)
		case db.TransactionRolledBack:
			slog.WarnContext(ctx, "Order rolled back", "order_id", orderID)
		case db.TransactionUnknown:
			slog.WarnContext(ctx, "Order outcome unknown", "order_id", orderID)
		}

		return nil
	})
}
```

<!-- `db.ObserveTransaction(ctx)` returns `(nil, false)` outside a transaction. If you're [managing the transaction yourself](#managing-a-transaction-yourself), call `tx.Observe()` directly. -->
`db.ObserveTransaction(ctx)` は、トランザクションの外では `(nil, false)` を返します。[managing the transaction yourself](#managing-a-transaction-yourself) 場合は、`tx.Observe()` を直接呼び出してください。

<!-- `observer.Wait(ctx)` blocks until the transaction finishes and its connection returns to the pool, or until `ctx` is canceled. It returns `db.TransactionCommitted` when the outermost transaction commits, `db.TransactionRolledBack` when it rolls back, and `db.TransactionUnknown` if the connection drops before the database replies to `COMMIT`. Don't call `observer.Wait` inside the transaction you're observing, since the transaction can't finish while its callback is still running. -->
`observer.Wait(ctx)` は、トランザクションが終了して接続がプールに戻るまで、または `ctx` がキャンセルされるまでブロックします。最も外側のトランザクションがコミットされた場合は `db.TransactionCommitted`、ロールバックされた場合は `db.TransactionRolledBack`、データベースが `COMMIT` に応答する前に接続が切れた場合は `db.TransactionUnknown` を返します。コールバックの実行中はトランザクションが終了できないため、監視対象のトランザクション内で `observer.Wait` を呼び出さないでください。

<!-- To check whether a transaction has finished without waiting, call `observer.Outcome()`: -->
待機せずにトランザクションが終了したかどうかを確認するには、`observer.Outcome()` を呼び出します。

```go
if outcome, ok := observer.Outcome(); ok {
	// The transaction has already finished...
}
```

<!-- You may also select on `observer.Done()`, which closes once the transaction finishes and its connection returns to the pool. -->
`observer.Done()` を select で待つこともできます。これは、トランザクションが終了して接続がプールに戻るとクローズされます。

<a name="managing-a-transaction-yourself"></a>
<!-- ### Managing a transaction yourself -->
### Managing a transaction yourself

<!-- `db.Transaction` commits and rolls back for you, and it's the right choice for most code. When you need to decide yourself when to commit or roll back, call `Begin` on the `*db.DB` that `db.From` returns, then `Commit` or `Rollback` on the transaction that `Begin` returns. Rolling back a committed transaction does nothing, so defer `Rollback` right after `Begin`, and any early return rolls the transaction back: -->
`db.Transaction`はコミットとロールバックを処理するため、ほとんどのコードに適しています。コミットやロールバックのタイミングを自分で決める必要がある場合は、`db.From`が返す`*db.DB`で`Begin`を呼び、`Begin`が返したトランザクションで`Commit`か`Rollback`を呼んでください。コミット済みトランザクションのロールバックは何もしません。そのため、`Begin`の直後に`Rollback`をdeferしておくと、早期リターン時にトランザクションがロールバックされます。

```go
tx, err := db.From(ctx).Begin(ctx)
if err != nil {
	return err
}
defer tx.Rollback(ctx)

if _, err := tx.Exec(ctx, "insert into notes (body) values ('Keep this note')"); err != nil {
	return err
}

savepoint, err := tx.Begin(ctx)
if err != nil {
	return err
}

if _, err := savepoint.Exec(ctx, "insert into notes (body) values ('Discard this note')"); err != nil {
	return err
}
if err := savepoint.Rollback(ctx); err != nil {
	return err
}

return tx.Commit(ctx)
```

<!-- Calling `Begin` on a transaction creates a savepoint, as the example shows. The query builder and models join the transaction only when you give them `tx.Context(ctx)`, which returns a copy of the context whose queries run on `tx`. -->
例のように、トランザクションで`Begin`を呼ぶとセーブポイントを作成します。クエリビルダとモデルは、`tx.Context(ctx)`を渡した場合にのみトランザクションに参加します。このメソッドは、`tx`上でクエリを実行するコンテキストのコピーを返します。

<a name="concurrent-work-in-a-transaction"></a>
<!-- ### Concurrent work in a transaction -->
### Concurrent work in a transaction

<!-- Sometimes the work inside a transaction splits into parts that don't depend on each other, such as reserving the stock of each item in an order while calling a warehouse service. A transaction runs on one connection, which runs one query at a time, so the parts' queries take turns, while their other work runs at the same time. A nested `db.Transaction` keeps the connection until it ends, so another part's writes can't land inside its savepoint. To run parts in goroutines of your own, give each goroutine `db.Concurrent(ctx)`, which marks its queries as work that waits for the others: -->
倉庫サービスを呼び出しながら注文の各商品の在庫を確保する場合など、トランザクション内の処理が互いに依存しない部分に分かれることがあります。トランザクションは、1度に1つのクエリを実行する単一の接続で動作します。そのため、各部分のクエリは順番に実行し、それ以外の処理は同時に実行できます。入れ子の`db.Transaction`は終了まで接続を保持するため、ほかの部分の書き込みがそのセーブポイントに入り込むことはありません。独自のゴルーチンで各部分を実行するには、それぞれに`db.Concurrent(ctx)`を渡してください。クエリを、ほかの処理を待つ作業としてマークします。

```go
// orders/orders.go
package orders

import (
	"context"
	"errors"
	"sync"

	"go.laravel.com/db"

	"app/inventory"
	"app/models"
)

func Reserve(ctx context.Context, items []models.OrderItem) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		var wg sync.WaitGroup
		errs := make([]error, len(items))
		for i, item := range items {
			wg.Go(func() {
				errs[i] = inventory.Reserve(db.Concurrent(ctx), item)
			})
		}
		wg.Wait()

		return errors.Join(errs...)
	})
}
```

<!-- Here `app/inventory` stands for a package of your own whose `Reserve` runs its own queries and nested transactions. The [`task`](tasks.md#tasks-in-a-transaction) package's functions, including `task.Run`, give each function a `db.Concurrent` context for you. -->
ここで`app/inventory`は、`Reserve`が独自のクエリとネストしたトランザクションを実行する、自作のパッケージを表します。`task.Run`を含む[`task`](tasks.md#tasks-in-a-transaction)パッケージの関数は、各関数に`db.Concurrent`コンテキストを自動的に渡します。

<!-- A goroutine without `db.Concurrent` fails with `db.ErrSavepointOpen` while another goroutine's nested transaction is open. Inside a nested `db.Transaction`, run queries with the `ctx` that the inner function receives, because a query with the outer function's `ctx` fails with the same error. -->
`db.Concurrent`を使わない goroutine は、別の goroutine のネストしたトランザクションが開いている間、`db.ErrSavepointOpen`で失敗します。ネストした`db.Transaction`内では、内側の関数が受け取る`ctx`でクエリを実行してください。外側の関数の`ctx`を使ったクエリは、同じエラーで失敗するためです。

<a name="using-more-than-one-database"></a>
<!-- ## Using more than one database -->
## Using more than one database

<!-- `db.Select`, `db.Exec`, and the rest run on your default database. To run queries on a [named connection](#defining-more-connections), pass a context and the connection's name to `db.Connection`. It returns a copy of the context whose queries run on that connection, so raw SQL, the [query builder](queries.md), [models](models.md), and transactions all run there when you give them that context: -->
`db.Select`、`db.Exec`などの関数は、デフォルトデータベースで実行されます。[named connection](#defining-more-connections)でクエリを実行するには、コンテキストと接続名を`db.Connection`に渡してください。その接続でクエリを実行するコンテキストのコピーを返します。このコンテキストを渡すと、生のSQL、[query builder](queries.md)、[models](models.md)、トランザクションのすべてがその接続で実行されます。

```go
func Totals(r *web.Request) *web.Response {
	type regionTotal struct {
		Region string `json:"region"`
		Total  int64  `json:"total"`
	}

	reporting := db.Connection(r, "reporting")

	totals, err := db.Select[regionTotal](
		reporting,
		"select region, sum(total) as total from sales group by region",
	)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(totals)
}
```

<!-- A name that isn't in `cfg.Database.Connections` panics with the names that are, because a misspelled name is a mistake in your code rather than in the request. To run your [migrations](migrations.md#choosing-a-connection) on a named connection, pass its name to `migrate --database`. -->
`cfg.Database.Connections`にない名前を使うと、登録済みの名前を示してパニックを起こします。名前のスペルミスは、リクエストではなくコードの誤りだからです。名前付き接続で[migrations](migrations.md#choosing-a-connection)を実行するには、`migrate --database`に名前を渡してください。

<!-- Because Laravel does not translate raw SQL across database engines, you may check the connection's `Dialect` when writing database-specific SQL. For example, PostgreSQL's `like` is case-sensitive, so a search for names uses `ilike` there: -->
Laravelはデータベースエンジン間で生のSQLを変換しないため、データベース固有のSQLを書く際は、接続の`Dialect`を確認できます。たとえば、PostgreSQLの`like`は大文字と小文字を区別するため、名前の検索には`ilike`を使います。

```go
query := "select * from users where name like ?"
if db.From(ctx).Dialect() == db.Postgres {
	query = "select * from users where name ilike ?"
}

users, err := db.Select[models.User](ctx, query, "tay%")
```

<!-- The dialects are `db.Postgres`, `db.MySQL`, `db.MariaDB`, and `db.SQLite`. -->
ダイアレクトは、`db.Postgres`、`db.MySQL`、`db.MariaDB`、`db.SQLite`です。

<a name="opening-databases-at-runtime"></a>
<!-- ### Opening databases at runtime -->
### Opening databases at runtime

<!-- Some applications keep each customer in a database of its own, and store each customer's database URL in a table rather than in configuration. Open such a database with `db.Open`, which takes the URL and the drivers to choose from. A `*db.DB`'s `Context` method returns a copy of a context whose queries run on it: -->
顧客ごとに独立したデータベースを持ち、各顧客のデータベースURLを設定ではなくテーブルに保存するアプリケーションもあります。そのようなデータベースは、URLと選択対象のドライバを受け取る`db.Open`で開いてください。`*db.DB`の`Context`メソッドは、そのデータベースでクエリを実行するコンテキストのコピーを返します。

```go
conn, err := db.Open(db.Config{URL: customer.DatabaseURL, MaxConnections: 5}, postgres.Driver)
if err != nil {
	return err
}

ctx = conn.Context(ctx)

unpaid, err := db.Table("invoices").WhereEq("paid", false).Count(ctx)
```

<!-- A `*db.DB` is a pool of connections, and `db.Open` doesn't connect until the first query. Open each customer's database once (for example, in a map that one of your [services](services.md) keeps behind a mutex) and reuse it, because opening one for each request would leave its connections open. Call `Close` on a `*db.DB` you no longer need to close its pool. -->
`*db.DB` は接続のプールであり、`db.Open` は最初のクエリが実行されるまで接続しません。顧客ごとのデータベースは一度だけ開き（たとえば、[services](services.md) のいずれかがミューテックスで保護して保持するマップ内で）、再利用してください。リクエストごとに開くと、その接続が開いたままになるためです。不要になった `*db.DB` に対して `Close` を呼び出し、そのプールを閉じてください。

<a name="read-and-write-connections"></a>
<!-- ## Read and write connections -->
## Read and write connections

<!-- As your traffic grows, you may want to send `select` statements to read replicas and every write to your primary database. List the replicas' hosts in `DB_READ_HOSTS`: -->
トラフィックが増えるにつれて、`select` 文をリードレプリカに送り、すべての書き込みをプライマリデータベースに送るようにしたくなるかもしれません。レプリカのホストを `DB_READ_HOSTS` に列挙してください:

```ini
DATABASE_URL=postgres://app:secret@primary.internal/app
DB_READ_HOSTS=replica-1.internal,replica-2.internal:5433
```

<!-- Each replica connects with `DATABASE_URL`'s credentials, database, and options, and changes only the host. A host without a port (`replica-1.internal`) uses `DATABASE_URL`'s port. Laravel picks a replica at random for each select. -->
各レプリカは `DATABASE_URL` の認証情報、データベース、オプションを使って接続し、ホストだけを変更します。ポートを指定していないホスト（`replica-1.internal`）は、`DATABASE_URL` のポートを使います。Laravel は select ごとにレプリカをランダムに選択します。

<!-- Sometimes a replica needs its own credentials, such as a read-only user, or a different database name. For that replica, list its full URL instead of its host, and Laravel uses the URL as written. You may mix both forms in one list: -->
レプリカによっては、読み取り専用ユーザーなどの独自の認証情報や、別のデータベース名が必要な場合があります。そのレプリカにはホストの代わりに完全な URL を指定すると、Laravel はその URL を記述されたとおりに使います。1 つのリスト内で両方の形式を混在させることができます:

```ini
DATABASE_URL=postgres://app:secret@primary.internal/app
DB_READ_HOSTS=replica-1.internal,postgres://reader:secret@replica-2.internal/app
```

<!-- If your provider gives the primary its own URL (like a writer endpoint that fails over to a new primary), set it in `DB_WRITE_URL`. Writes and transactions then use `DB_WRITE_URL`, while host-only replicas still take their credentials, database, and options from `DATABASE_URL`: -->
プロバイダーがプライマリ専用の URL（新しいプライマリにフェイルオーバーするライターエンドポイントなど）を提供している場合は、それを `DB_WRITE_URL` に設定してください。これにより、書き込みとトランザクションは `DB_WRITE_URL` を使いますが、ホストのみを指定したレプリカは引き続き `DATABASE_URL` から認証情報、データベース、オプションを取得します:

```ini
DATABASE_URL=postgres://app:secret@db.internal/app
DB_WRITE_URL=postgres://app:secret@writer.db.internal/app
DB_READ_HOSTS=reader-1.db.internal,reader-2.db.internal
```

<!-- Every URL on a connection must use the same database driver, so you can't pair a PostgreSQL writer with MySQL replicas. For a named connection, set the `WriteURL` and `ReadHosts` fields of its `config.Connection` instead. -->
1 つの接続に含まれるすべての URL は同じデータベースドライバーを使う必要があるため、PostgreSQL のライターと MySQL のレプリカを組み合わせることはできません。名前付き接続の場合は、代わりにその `config.Connection` の `WriteURL` フィールドと `ReadHosts` フィールドを設定してください。

<!-- A select outside a transaction reads from a replica, unless it locks rows with `LockForUpdate` or `SharedLock`. Every other statement, and every query in a transaction, uses the primary: `DB_WRITE_URL` when it's set, and `DATABASE_URL` otherwise. Raw queries, the query builder, and models all follow these rules. -->
トランザクション外の select は、`LockForUpdate` または `SharedLock` で行をロックする場合を除き、レプリカから読み取ります。それ以外のすべての文と、トランザクション内のすべてのクエリはプライマリを使います。`DB_WRITE_URL` が設定されている場合はそれを使い、そうでなければ `DATABASE_URL` を使います。生のクエリ、クエリビルダー、モデルはすべてこのルールに従います。

<!-- Replicas can lag briefly behind the primary. So once a request, queued job, or console command writes to a connection, its later reads on that connection use the primary, and it always reads its own writes. If you'd rather keep those reads on the replicas, set `DB_STICKY` to `false`, or set the `Sticky` field of a named connection's `config.Connection` to `config.NeverSticky`. To force a single query onto the primary (for example, one that reads a row another request wrote a moment ago), pass `db.Writer(r)` as the context: -->
レプリカはプライマリより一時的に遅れることがあります。そのため、リクエスト、キュー内のジョブ、またはコンソールコマンドがある接続に一度書き込むと、その後の同じ接続での読み取りにはプライマリが使われ、常に自身の書き込みを読み取れます。これらの読み取りにも引き続きレプリカを使いたい場合は、`DB_STICKY` を `false` に設定するか、名前付き接続の `config.Connection` の `Sticky` フィールドを `config.NeverSticky` に設定してください。単一のクエリを強制的にプライマリで実行するには（たとえば、別のリクエストが直前に書き込んだ行を読み取るクエリ）、コンテキストとして `db.Writer(r)` を渡してください:

```go
post, err := db.Table("posts").Find[models.Post](db.Writer(r), id)
```

<!-- To send every read to the primary for the rest of the request, call `db.ReadFromWriter` with the request: -->
リクエストの残りの処理ですべての読み取りをプライマリに送るには、リクエストを渡して `db.ReadFromWriter` を呼び出します。

```go
db.ReadFromWriter(r)
```

<a name="preventing-stale-reads-across-requests"></a>
<!-- ### Preventing stale reads across requests -->
### Preventing stale reads across requests

<!-- When someone edits a post and the browser loads it again, a replica may still have the old title. To give replicas time to catch up, append `PreventStaleDatabaseReads` to the `web` middleware group in `bootstrap/app.go`: -->
投稿を編集してブラウザが再読み込みしても、レプリカには古いタイトルが残っている場合があります。レプリカが追いつく時間を確保するには、`bootstrap/app.go`の`web`ミドルウェアグループに`PreventStaleDatabaseReads`を追加してください。

```go
import (
	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/middleware"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Web.Append(middleware.PreventStaleDatabaseReads{})
},
```

<!-- For two seconds after a request writes to the default database connection and finishes, later requests in the same session read from that connection's primary. Reads on other connections and requests from other sessions keep their usual routing. Reads in the request that made the write already use the primary, unless you set `DB_STICKY` to `false`. -->
リクエストがデフォルトのデータベース接続に書き込みを行って終了してから2秒間、同じセッションの後続リクエストは、その接続のプライマリから読み取ります。他の接続での読み取りや、他のセッションからのリクエストは、通常のルーティングを維持します。書き込みを行ったリクエスト内の読み取りは、`DB_STICKY` を `false` に設定しない限り、すでにプライマリを使用します。

<!-- If replicas typically take longer to catch up, set a longer window with `middleware.PreventStaleDatabaseReads{Window: 5 * time.Second}`. The middleware must run after the [session starts](session.md#interacting-with-the-session), on both the route that writes and the route that reads. -->
レプリカの同期が追いつくまでに通常より長い時間がかかる場合は、`middleware.PreventStaleDatabaseReads{Window: 5 * time.Second}` でより長い期間を設定してください。このミドルウェアは、書き込みを行うルートと読み取りを行うルートの両方で、[session starts](session.md#interacting-with-the-session)の後に実行する必要があります。

<a name="logging-queries"></a>
<!-- ## Logging queries -->
## Logging queries

<!-- To see each query your application runs while you develop, set `LOG_LEVEL` to `debug`: -->
開発中にアプリケーションが実行する各クエリを確認するには、`LOG_LEVEL`を`debug`に設定してください。

```ini
LOG_LEVEL=debug
```

<!-- Laravel then [logs](logging.md) each query with its SQL and how long it took, leaving out the bound values. A query that a handler runs carries the request's ID, so you can find every query that one request made: -->
Laravelは、各クエリのSQLと所要時間を[logs](logging.md)に記録し、バインドした値は除外します。ハンドラが実行したクエリにはリクエストIDが付くため、1つのリクエストが実行したすべてのクエリを見つけられます。

```text
time=2026-11-10T14:03:27.512Z level=DEBUG msg=query sql="select * from users where id = $1" duration_ms=0.42 dialect=postgres request_id=6f1c0a9d2b3e4f5a8c7d9e0f1a2b3c4d
```

<a name="listening-for-queries"></a>
<!-- ## Listening for queries -->
## Listening for queries

<!-- To act on each query your application runs (for example, to report slow ones), give your options a `QueryListener` in `bootstrap/app.go`: -->
アプリケーションが実行する各クエリに対して処理を行うには（たとえば、遅いクエリを報告する場合）、`bootstrap/app.go` でオプションに `QueryListener` を指定します。

```go
// bootstrap/app.go
package bootstrap

import (
	"context"
	"log/slog"
	"time"

	laravel "go.laravel.com"
	"go.laravel.com/db"
)

func Options() laravel.Options {
	return laravel.Options{
		// ...
		QueryListener: func(ctx context.Context, q db.ExecutedQuery) {
			if q.Duration > 500*time.Millisecond {
				slog.WarnContext(
					ctx,
					"slow query",
					"connection", q.Connection,
					"sql", q.SQL,
					"duration", q.Duration,
				)
			}
		},
	}
}
```

<!-- Laravel calls the listener after every successful query across all connections, including the begins, commits, rollbacks, and savepoints of [transactions](#transactions). It receives the context that ran the query and a `db.ExecutedQuery`, exposing `SQL`, `Duration`, `Dialect`, and `Connection` (`default` or `reporting`, for example). The SQL keeps its placeholders but not the bound values, so passwords and tokens stay out of your logs. The listener runs before the query returns (or once the rows close for queries that return rows), so keep it fast. For a connection you open yourself with `db.Open`, set the `Listener` field of its `db.Config`. -->
Laravel は、[transactions](#transactions) の開始、コミット、ロールバック、セーブポイントを含め、すべての接続でクエリが成功するたびにリスナーを呼び出します。リスナーは、クエリを実行したコンテキストと、`SQL`、`Duration`、`Dialect`、`Connection`（たとえば `default` や `reporting`）を公開する `db.ExecutedQuery` を受け取ります。SQL にはプレースホルダーが保持されますが、バインドされた値は含まれないため、パスワードやトークンがログに記録されることはありません。リスナーはクエリから処理が戻る前に実行されるため（行を返すクエリでは、行がクローズされた時点）、短時間で処理を終えるようにしてください。`db.Open` で自分で開く接続の場合は、その `db.Config` の `Listener` フィールドを設定してください。

<a name="using-databasesql-directly"></a>
<!-- ## Using database/sql directly -->
## Using database/sql directly

<!-- When you need something Laravel doesn't wrap, use `database/sql`'s own methods. A `*db.DB` has `ExecContext`, `QueryContext`, `QueryRowContext`, and `PrepareContext`, so you may pass it to a library that calls those methods, such as the code that [sqlc](https://sqlc.dev) generates. `db.From` returns the context's `*db.DB`. Inside `db.Transaction`, that `*db.DB` is the transaction, so the library's queries join the transaction: -->
Laravelがラップしていない機能が必要な場合は、`database/sql`自体のメソッドを使ってください。`*db.DB`には、`ExecContext`、`QueryContext`、`QueryRowContext`、`PrepareContext`があるため、[sqlc](https://sqlc.dev)が生成するコードなど、これらのメソッドを呼ぶライブラリに渡せます。`db.From`はコンテキストの`*db.DB`を返します。`db.Transaction`内では、その`*db.DB`がトランザクションなので、ライブラリのクエリもトランザクションに参加します。

```go
// sqlc generated the queries package from your SQL.
post, err := queries.New(db.From(r)).FindPost(r, id)
```

<!-- These methods send the SQL to the driver as written, so a query uses the driver's own placeholders: `?` on MySQL and SQLite, and numbered ones such as `$1` and `$2` on PostgreSQL. A missing row is `sql.ErrNoRows` rather than a `*db.NotFoundError`, so check for it with `errors.Is` and return `web.Abort(http.StatusNotFound)` when that's what you want. -->
これらのメソッドはSQLを記述されたとおりにドライバに送信するため、クエリではドライバ固有のプレースホルダを使用します。MySQLとSQLiteでは`?`、PostgreSQLでは`$1`や`$2`のような番号付きのプレースホルダを使用します。行が見つからない場合は`*db.NotFoundError`ではなく`sql.ErrNoRows`になるため、必要に応じて`errors.Is`で確認し、`web.Abort(http.StatusNotFound)`を返してください。

<!-- If a library needs a `*sql.DB`, the `Pool` method returns the underlying one. Queries on that `*sql.DB` skip Laravel's query listeners and never join a transaction, even when you call `Pool` on a transaction. -->
ライブラリが`*sql.DB`を必要とする場合、`Pool`メソッドが内部のオブジェクトを返します。その`*sql.DB`のクエリは、Laravelのクエリリスナを経由せず、トランザクションで`Pool`を呼んだ場合でもトランザクションには参加しません。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests that touch the database need tables to query and a clean slate each time. New applications pass [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database) in `tests/tests.go`, so each test gets a database beside yours (like `laravel_test_1`), built by your [migrations](migrations.md), and runs in a transaction that rolls back when the test ends. The test's requests and the code you call with `client.Context()` run in that transaction. For a complete overview of database assertions, seeding, and refreshing the database in tests, check out the testing guide's section on [testing the database](testing.md#testing-the-database). -->
データベースにアクセスするテストには、クエリ対象のテーブルと、毎回初期化された状態が必要です。新しいアプリケーションでは `tests/tests.go` で [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database) を渡すため、各テストには、使用中のデータベースとは別に、[migrations](migrations.md) によって構築されたデータベース（`laravel_test_1` など）が用意され、テスト終了時にロールバックされるトランザクション内で実行されます。テストのリクエストと、`client.Context()` で呼び出すコードは、そのトランザクション内で実行されます。データベースのアサーション、シーディング、テストでのデータベースのリフレッシュについての詳しい概要は、テストガイドの[testing the database](testing.md#testing-the-database)に関するセクションを参照してください。
