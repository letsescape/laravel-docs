<!-- # Database -->
# Database

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Drivers](#drivers)
    - [SQLite](#sqlite)
    - [Defining more connections](#defining-more-connections)
    - [Time precision](#time-precision)
    - [Driver options](#driver-options)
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
거의 모든 현대적인 웹 애플리케이션은 데이터베이스와 상호작용합니다. Go의 `database/sql`을 기반으로 하는 Laravel은 원시 SQL, 유연한 [query builder](queries.md), [models](models.md) 모두에 PostgreSQL, MySQL, MariaDB, SQLite를 기본 지원합니다. 세 방식 모두 전달받은 컨텍스트에서 데이터베이스를 찾고, 해당 컨텍스트가 속한 트랜잭션에 참여합니다.

<!-- Most of your application's queries will go through models and the query builder. This guide walks through configuring your database connections, working with transactions and read replicas, and writing raw SQL when a query is clearest in SQL itself. To create and modify tables, see [migrations](migrations.md). -->
대부분의 쿼리는 모델과 쿼리 빌더를 통해 실행합니다. 이 가이드는 연결 설정, 트랜잭션과 읽기 복제본 사용, SQL로 표현하는 것이 가장 명확할 때 원시 SQL을 작성하는 방법을 설명합니다. 테이블 생성과 변경은 [migrations](migrations.md)를 참고하세요.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Laravel reads your database settings from your `.env` file. Set the database's connection string in `DATABASE_URL`. New applications point it at PostgreSQL: -->
Laravel은 `.env` 파일에서 데이터베이스 설정을 읽습니다. `DATABASE_URL`에 데이터베이스 연결 문자열을 설정하세요. 새 애플리케이션은 PostgreSQL을 가리킵니다.

```ini
DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

<!-- Laravel selects the driver from the URL scheme: `postgres://`, `mysql://`, `mariadb://`, or `sqlite:`. Although MySQL and MariaDB share a driver, their SQL differs in places, so use `mariadb://` for a MariaDB server so the query builder writes SQL that MariaDB accepts. -->
Laravel은 `postgres://`, `mysql://`, `mariadb://`, `sqlite:` URL 스킴으로 드라이버를 선택합니다. MySQL과 MariaDB는 드라이버를 공유하지만 일부 SQL이 다릅니다. MariaDB 서버에는 `mariadb://`를 사용해야 쿼리 빌더가 MariaDB에서 허용하는 SQL을 작성합니다.

<a name="drivers"></a>
<!-- ### Drivers -->
### Drivers

<!-- Each database driver is a package of its own, so your program compiles only the drivers it uses. List them in the `Drivers` field of your application's options in `bootstrap/app.go`. New applications list the PostgreSQL driver: -->
각 데이터베이스 드라이버는 별도 패키지이므로 프로그램은 사용하는 드라이버만 컴파일합니다. `bootstrap/app.go`의 애플리케이션 옵션에서 `Drivers` 필드에 드라이버를 나열하세요. 새 애플리케이션은 PostgreSQL 드라이버를 포함합니다.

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

| 패키지 | 드라이버 | 데이터베이스 |
| --- | --- | --- |
| `db/postgres` | `postgres.Driver` | PostgreSQL |
| `db/mysql` | `mysql.Driver` | MySQL 및 MariaDB |
| `db/sqlite` | `sqlite.Driver` | SQLite |

<!-- If `DATABASE_URL` uses a scheme that no driver in the list handles, your application stops when it starts, and the error names the driver to add. -->
`DATABASE_URL`의 스킴을 처리하는 드라이버가 목록에 없으면 애플리케이션이 시작 시 중단되고, 추가할 드라이버 이름이 오류에 표시됩니다.

<a name="sqlite"></a>
<!-- ### SQLite -->
### SQLite

<!-- SQLite keeps the entire database in a single file with no separate server to run, making it convenient for local development and small applications. Its driver is written in Go, so it needs no C compiler. To use it instead of PostgreSQL, list `sqlite.Driver` in place of `postgres.Driver` in `bootstrap/app.go`, then point `DATABASE_URL` at the file: -->
SQLite는 별도 서버 없이 전체 데이터베이스를 파일 하나에 보관하므로 로컬 개발이나 소규모 애플리케이션에 편리합니다. 드라이버는 Go로 작성되어 C 컴파일러가 필요 없습니다. PostgreSQL 대신 사용하려면 `bootstrap/app.go`에서 `postgres.Driver` 대신 `sqlite.Driver`를 나열하고, `DATABASE_URL`에 파일을 지정하세요.

```ini
DATABASE_URL=sqlite:storage/database.sqlite
```

<!-- The path is relative to your application's [base path](configuration.md#the-base-path), and a URL such as `sqlite:///var/data/app.sqlite` holds an absolute path. Laravel creates the file on first use, provided its directory already exists, and turns on foreign key constraints so SQLite enforces them as the other databases do. -->
경로는 애플리케이션의 [base path](configuration.md#the-base-path)를 기준으로 하며, `sqlite:///var/data/app.sqlite` 같은 URL은 절대 경로를 나타냅니다. Laravel은 디렉터리가 이미 있으면 최초 사용 시 파일을 생성합니다. 또한 외래 키 제약 조건을 활성화하여 다른 데이터베이스처럼 SQLite에서도 강제합니다.

<a name="defining-more-connections"></a>
<!-- ### Defining more connections -->
### Defining more connections

<!-- When your application talks to more than one database, such as a separate reporting database, add named connections to `cfg.Database.Connections` in your options' [`configure` function](configuration.md#changing-laravels-configuration), which Laravel runs for your application and its tests. Read each connection's URL from a variable of your choosing: -->
별도 보고용 데이터베이스 등 여러 데이터베이스에 연결하는 애플리케이션이라면 옵션의 [`configure` function](configuration.md#changing-laravels-configuration)에서 `cfg.Database.Connections`에 이름이 있는 연결을 추가하세요. Laravel은 애플리케이션과 테스트를 위해 이 함수를 실행합니다. 각 연결의 URL은 원하는 변수에서 읽으세요.

```go
// bootstrap/app.go
package bootstrap

import "go.laravel.com/config"

func configure(cfg *config.Config, env *config.Env) {
	cfg.Database.Connections = map[string]config.Connection{
		"reporting": {
			URL:            env.String("REPORTING_DATABASE_URL", ""),
			MaxConnections: 20,
		},
	}
}
```

<!-- A named connection uses the drivers in `Options.Drivers`, so list the driver for each URL's scheme. If a connection's URL is empty, such as when the variable isn't set on your machine, each query on the connection fails with an error that says so. -->
이름이 있는 연결은 `Options.Drivers`의 드라이버를 사용하므로 각 URL 스킴의 드라이버를 나열하세요. 컴퓨터에 변수가 설정되지 않은 경우처럼 연결 URL이 비어 있으면, 해당 연결의 모든 쿼리가 이 사실을 알리는 오류로 실패합니다.

<!-- Once your application defines named connections, `DB_CONNECTION` may make one of them the default database in place of `DATABASE_URL`, such as to switch between a local SQLite file and PostgreSQL: -->
이름이 있는 연결을 정의하면 `DB_CONNECTION`으로 그중 하나를 `DATABASE_URL` 대신 기본 데이터베이스로 지정할 수 있습니다. 예를 들어 로컬 SQLite 파일과 PostgreSQL 사이를 전환할 수 있습니다.

```ini
DB_CONNECTION=sqlite
```

<!-- By default, each connection keeps a pool of up to 10 open connections. Under heavy concurrency, you may raise the default connection's pool size with `DB_MAX_CONNECTIONS`, keeping the combined total across every copy of your application below your database server's connection limit: -->
기본적으로 각 연결은 열린 연결을 최대 10개 유지하는 풀을 사용합니다. 동시 처리량이 많으면 `DB_MAX_CONNECTIONS`로 기본 연결의 풀 크기를 늘릴 수 있습니다. 모든 애플리케이션 인스턴스의 합계가 데이터베이스 서버의 연결 한도를 넘지 않도록 하세요.

```ini
DB_MAX_CONNECTIONS=25
```

<!-- For named connections, set the `MaxConnections` field of `config.Connection`, as `reporting` does above. Laravel opens connections lazily on the first query, so an unreachable database does not prevent your application from starting. -->
이름이 있는 연결은 위의 `reporting`처럼 `config.Connection`의 `MaxConnections` 필드를 설정하세요. Laravel은 첫 쿼리에서 지연 방식으로 연결을 열기 때문에, 데이터베이스에 접근할 수 없어도 애플리케이션은 시작할 수 있습니다.

<!-- If every new pooled connection needs session settings, such as a PostgreSQL `search_path` or a SQLite `PRAGMA`, list those statements in `Init` on `cfg.Database.Init` or a named `config.Connection`: -->
풀의 새 연결마다 PostgreSQL의 `search_path`나 SQLite의 `PRAGMA` 같은 세션 설정이 필요하면 `cfg.Database.Init` 또는 이름이 있는 `config.Connection`의 `Init`에 해당 문을 나열하세요.

```go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Database.Init = []string{"set search_path to app, public"}
}
```

<!-- To run a query on a named connection, see [Using more than one database](#using-more-than-one-database). -->
이름이 있는 연결에서 쿼리를 실행하는 방법은 [Using more than one database](#using-more-than-one-database)를 확인하세요.

> [!NOTE]
> [`RefreshDatabase`](#testing)가 `DATABASE_URL`을 기준으로 테스트 데이터베이스 이름을 지정하므로 테스트는 `DB_CONNECTION`을 무시합니다. 다른 데이터베이스에서 테스트하려면 `DATABASE_URL=mysql://root@127.0.0.1/laravel go test ./...`처럼 해당 실행에 `DATABASE_URL`을 설정하세요.

<a name="time-precision"></a>
<!-- ### Time precision -->
### Time precision

<!-- By default, each database connection stores times with microsecond precision (6 fractional digits of seconds), matching the maximum precision supported by PostgreSQL and MySQL. Before a query writes a `time.Time`, Laravel truncates it to the connection's precision rather than letting the database round it, and the [schema builder's](schema.md#column-types) time columns use the same precision by default. That way, a row written at `date.Now(ctx)` is never rounded forward into the future, so a query for records up to now always finds it. -->
기본적으로 각 데이터베이스 연결은 PostgreSQL과 MySQL이 지원하는 최대 정밀도에 맞춰 마이크로초 정밀도(초의 소수점 아래 6자리)로 시간을 저장합니다. 쿼리가 `time.Time`을 쓰기 전에 Laravel은 데이터베이스가 반올림하도록 두지 않고 연결의 정밀도에 맞춰 버립니다. [schema builder's](schema.md#column-types) 시간 컬럼도 기본적으로 같은 정밀도를 사용합니다. 따라서 `date.Now(ctx)`에 기록한 행이 반올림으로 미래 시점이 되는 일이 없어, 현재까지의 레코드를 조회하면 항상 해당 행을 찾을 수 있습니다.

<!-- To store whole seconds instead, or any precision from `0` to `6` digits, set `DB_TIME_PRECISION` in your `.env` file: -->
정수 초 단위 또는 `0`에서 `6`자리 사이의 정밀도로 저장하려면 `.env` 파일의 `DB_TIME_PRECISION`을 설정하세요.

```ini
DB_TIME_PRECISION=0
```

<!-- For named connections, set the `TimePrecision` field of `config.Connection` in your `configure` function, from `time.Microsecond` to `time.Second`: -->
이름이 있는 연결에서는 `configure` 함수에서 `config.Connection`의 `TimePrecision` 필드를 `time.Microsecond`부터 `time.Second` 사이의 값으로 설정하세요.

```go
cfg.Database.Connections = map[string]config.Connection{
	"legacy": {
		URL:           env.String("LEGACY_DATABASE_URL", ""),
		TimePrecision: time.Second,
	},
}
```

<!-- When customizing a column with `.Precision(n)` in a migration, give it at least the connection's precision. A column with less precision than its connection causes the database to round incoming values instead of truncating them, while a column with higher precision still only receives values truncated to the connection's precision. -->
마이그레이션에서 `.Precision(n)`으로 컬럼을 설정할 때는 최소한 연결과 같은 정밀도를 지정하세요. 컬럼 정밀도가 연결보다 낮으면 데이터베이스가 입력값을 버리는 대신 반올림합니다. 더 높은 정밀도의 컬럼도 연결 정밀도로 잘린 값만 받습니다.

> [!NOTE]
> 이미 마이그레이션을 실행한 애플리케이션에서 `DB_TIME_PRECISION`을 변경하면, `.Precision(n).Change()`로 기존 시간 컬럼을 갱신하는 새 마이그레이션을 작성하세요.

<a name="driver-options"></a>
<!-- ### Driver options -->
### Driver options

<!-- Your database host may require TLS, or you may want a shorter connection timeout than the default. Put settings like these in the URL's query string, using the parameter names your driver reads: -->
데이터베이스 호스트가 TLS를 요구하거나 기본값보다 짧은 연결 타임아웃이 필요할 수 있습니다. 이러한 설정은 드라이버가 읽는 파라미터 이름으로 URL의 쿼리 문자열에 넣으세요.

```ini
# PostgreSQL
DATABASE_URL=postgres://app:secret@db.internal/app?sslmode=require

# MySQL and MariaDB
DATABASE_URL=mysql://app:secret@db.internal/app?tls=true
```

<!-- PostgreSQL takes the same parameters as its `psql` tool, such as `sslmode` and `connect_timeout`. MySQL and MariaDB take the [options of Go's MySQL driver](https://github.com/go-sql-driver/mysql#parameters), such as `tls` and `timeout`. If your password contains characters such as `@`, `/`, or `:`, percent-encode it in the URL, so `p@ss` becomes `p%40ss`. -->
PostgreSQL은 `sslmode`, `connect_timeout` 등 `psql` 도구와 같은 파라미터를 받습니다. MySQL과 MariaDB는 `tls`, `timeout` 등 [options of Go's MySQL driver](https://github.com/go-sql-driver/mysql#parameters)를 받습니다. 비밀번호에 `@`, `/`, `:` 같은 문자가 있으면 URL에서 퍼센트 인코딩하세요. 예를 들어 `p@ss`는 `p%40ss`가 됩니다.

<a name="running-queries"></a>
<!-- ## Running queries -->
## Running queries

<!-- Once your connection is configured, you may run queries with `db.Select`, `db.SelectOne`, and `db.Exec`. Write your SQL as usual, and put a `?` wherever a value goes. Laravel binds each value as a query parameter, so a value can never inject SQL. This handler finds a user by the ID in the URL, and responds with a `404` when there's no such user: -->
연결을 구성하면 `db.Select`, `db.SelectOne`, `db.Exec`로 쿼리를 실행할 수 있습니다. 평소처럼 SQL을 작성하고 값이 들어갈 자리에 `?`를 넣으세요. Laravel은 각 값을 쿼리 파라미터로 바인딩하므로 값으로 SQL을 주입할 수 없습니다. 다음 핸들러는 URL의 ID로 사용자를 찾고, 없으면 `404`로 응답합니다.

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
`?`는 모든 데이터베이스에서 동작합니다. PostgreSQL에서는 쿼리를 전송하기 전에 Laravel이 플레이스홀더에 `$1`, `$2` 등의 번호를 붙이므로, 오류와 로그에는 해당 형태가 표시됩니다.

<!-- The first argument is a `context.Context` that carries your application, and `db` finds your database through it. In a handler, pass the request, so the query also stops when [the request ends](context.md#when-a-request-ends). Code below your handlers takes a `context.Context` instead, and runs its queries with it: -->
첫 번째 인수는 애플리케이션을 담은 `context.Context`이며, `db`는 이를 통해 데이터베이스를 찾습니다. 핸들러에서는 요청을 전달하여 [the request ends](context.md#when-a-request-ends) 시 쿼리도 중단되게 하세요. 핸들러 하위 코드는 대신 `context.Context`를 받아 쿼리를 실행합니다.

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
핸들러는 `orders.Ship(r, id)`를 호출합니다. 콘솔 명령어, 큐 잡, 리스너, 테스트도 애플리케이션을 담은 컨텍스트를 받으므로 `orders.Ship`을 호출할 수 있습니다. 호출자가 [transaction](#transactions) 안에 있으면 함수의 쿼리가 해당 트랜잭션에 참여합니다.

<a name="running-a-select-query"></a>
<!-- ### Running a select query -->
### Running a select query

<!-- To read rows, give `db.Select` the row type in brackets, and it returns a slice of every row. `db.SelectOne` returns only the first row. Each row scans into a struct by column name, as [Mapping rows to structs](#mapping-rows-to-structs) describes: -->
행을 읽으려면 대괄호 안에 행 타입을 지정하여 `db.Select`를 호출하세요. 모든 행을 담은 슬라이스를 반환합니다. `db.SelectOne`은 첫 번째 행만 반환합니다. 각 행은 [Mapping rows to structs](#mapping-rows-to-structs)에 설명된 대로 컬럼 이름에 따라 구조체로 스캔됩니다.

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

<!-- When a query selects a single column, such as each user's email address or a count, each row scans into a plain value instead: -->
사용자 이메일 주소나 개수처럼 하나의 컬럼을 조회하면 각 행은 단순 값으로 스캔됩니다.

```go
emails, err := db.Select[string](ctx, "select email from users where name like ?", "T%")

count, err := db.SelectOne[int64](ctx, "select count(*) from users")
```

<!-- When no row matches, `Select` returns an empty slice, and `SelectOne` returns a `*db.NotFoundError`, which responds with a `404`, as [Handling errors](#handling-errors) describes. (When you need to scan into an existing pointer, such as in reflection helpers, `db.SelectInto` and `db.SelectOneInto` take a pointer destination.) -->
일치하는 행이 없으면 `Select`는 빈 슬라이스를 반환하고, `SelectOne`은 [Handling errors](#handling-errors)에 설명된 대로 `404`로 응답하는 `*db.NotFoundError`를 반환합니다. (리플렉션 헬퍼처럼 기존 포인터로 스캔해야 한다면 포인터 대상을 받는 `db.SelectInto`와 `db.SelectOneInto`를 사용하세요.)

<!-- When calling a stored procedure on MySQL or MariaDB that returns multiple result sets, such as a customer's details and then their orders, use `db.SelectSets`. It scans each result set into the slice at the same position in its list: -->
MySQL이나 MariaDB에서 고객 정보와 주문 목록처럼 여러 결과 집합을 반환하는 저장 프로시저를 호출하려면 `db.SelectSets`를 사용하세요. 각 결과 집합을 목록의 같은 위치에 있는 슬라이스로 스캔합니다.

```go
var users []models.User
var orders []models.Order

err := db.SelectSets(ctx, []any{&users, &orders}, "call customer_summary(?)", 42)
```

<a name="running-insert-update-and-delete-statements"></a>
<!-- ### Running insert, update, and delete statements -->
### Running insert, update, and delete statements

<!-- Use `Exec` to run statements that change rows. It returns a `sql.Result`, whose `RowsAffected` method returns the number of rows the statement changed: -->
행을 변경하는 문에는 `Exec`를 사용하세요. `sql.Result`를 반환하며, 그 `RowsAffected` 메서드는 해당 문이 변경한 행 수를 반환합니다.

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

<!-- Run statements that return nothing, such as `drop table`, with `Exec` too. To get the new row's ID back, see [Returning inserted IDs](#returning-inserted-ids). -->
`drop table`처럼 아무것도 반환하지 않는 문도 `Exec`로 실행하세요. 새 행의 ID를 받으려면 [Returning inserted IDs](#returning-inserted-ids)를 확인하세요.

<!-- To run multiple statements separated by semicolons without preparing them or binding values, use `db.Unprepared`: -->
세미콜론으로 구분한 여러 문을 준비하거나 값을 바인딩하지 않고 실행하려면 `db.Unprepared`를 사용하세요.

```go
_, err := db.Unprepared(ctx, `
	create table audit_logs (id integer primary key, message text);
	create index audit_logs_message_index on audit_logs (message);
`)
```

> [!WARNING]
> 사용자 입력을 `db.Unprepared`에 직접 삽입하지 마세요. 파라미터 바인딩 없이 SQL을 그대로 전송합니다.

<a name="binding-values"></a>
<!-- ### Binding values -->
### Binding values

<!-- Each `?` binds one value, in the order you pass them. A value may be a string, a number, a `bool`, a `time.Time`, a `[]byte`, or a pointer to one of those, and a `nil` pointer binds `NULL`: -->
각 `?`는 전달한 순서대로 값 하나를 바인딩합니다. 문자열, 숫자, `bool`, `time.Time`, `[]byte` 또는 이들 타입의 포인터를 전달할 수 있으며, `nil` 포인터는 `NULL`로 바인딩됩니다.

```go
var nickname *string // nil, so the column becomes NULL

_, err := db.Exec(ctx, "update users set nickname = ? where id = ?", nickname, 42)
```

<!-- To match against a list, such as the users who have any of several roles, wrap the slice in `db.In`. It binds one value per item in place of its `?`: -->
여러 역할 중 하나를 가진 사용자를 찾는 경우처럼 목록과 비교하려면 슬라이스를 `db.In`으로 감싸세요. 해당 `?` 자리에 항목마다 값 하나를 바인딩합니다.

```go
roles := []string{"admin", "editor"}

users, err := db.Select[models.User](ctx, "select * from users where role in (?)", db.In(roles))
```

<!-- An empty slice returns an error without running the query, because `in ()` isn't valid SQL, so check for one first when the list comes from input. A slice passed without `db.In` binds as a single value, which most drivers refuse. -->
`in ()`은 유효한 SQL이 아니므로 빈 슬라이스는 쿼리를 실행하지 않고 오류를 반환합니다. 목록을 입력으로 받았다면 먼저 비어 있는지 확인하세요. `db.In` 없이 전달한 슬라이스는 단일 값으로 바인딩되며, 대부분의 드라이버는 이를 거부합니다.

<a name="inserting-many-rows"></a>
<!-- #### Inserting many rows -->
#### Inserting many rows

<!-- To insert a slice in one statement, such as a list of users you're importing, pass it with `db.Rows` after `values`. `db.Rows` writes one parenthesized row per item, holding the columns you name in that order. Each item is either a struct, whose fields map to columns as [Mapping rows to structs](#mapping-rows-to-structs) describes, or a `db.Values`: -->
가져올 사용자 목록처럼 슬라이스를 하나의 문으로 삽입하려면 `values` 뒤에 `db.Rows`로 전달하세요. `db.Rows`는 항목마다 괄호로 묶은 행 하나를 작성하고, 지정한 순서대로 컬럼을 넣습니다. 각 항목은 [Mapping rows to structs](#mapping-rows-to-structs)에 설명된 방식으로 필드를 컬럼에 매핑하는 구조체이거나 `db.Values`입니다.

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
`db.Rows`의 `?`는 괄호로 감싸지 말고 `values` 바로 뒤에 두세요. 각 행의 각 컬럼이 파라미터 하나가 됩니다. PostgreSQL과 MySQL은 쿼리 하나에 65,535개, SQLite는 32,766개의 파라미터를 허용합니다. 더 큰 슬라이스는 청크로 나누어 삽입하세요.

<a name="mapping-rows-to-structs"></a>
<!-- ### Mapping rows to structs -->
### Mapping rows to structs

<!-- Most queries read rows into your own structs. Laravel matches each field to the column with the field's name in snake case, so `CreatedAt` reads `created_at` and `UserID` reads `user_id`. A `db` tag names another column, and `db:"-"` skips the field. Give a column that may be `NULL` a pointer field, which is `nil` for `NULL`: -->
대부분의 쿼리는 자체 구조체로 행을 읽습니다. Laravel은 각 필드를 해당 이름의 스네이크 케이스 컬럼과 연결하므로 `CreatedAt`은 `created_at`을, `UserID`는 `user_id`를 읽습니다. `db` 태그로 다른 컬럼을 지정할 수 있으며, `db:"-"`는 필드를 건너뜁니다. `NULL`이 가능한 컬럼에는 포인터 필드를 사용하세요. `NULL`이면 `nil`이 됩니다.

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
Go에서 단어 중간이 대문자가 되는 이름에 주의하세요. `GitHubLogin`은 태그로 `github_login`을 지정하지 않으면 `git_hub_login`을 읽습니다. `db`와 `json` 태그는 별개이므로 JSON으로 반환하는 구조체에는 둘 다 필요합니다.

<!-- Mapping ignores extra columns. A `NULL` in a field that isn't a pointer returns an error. When a [model](models.md) or a [query builder](queries.md) query reads every column, a field without a column is an error too, so a misspelled tag fails with `db: subscribers has no column git_hub_login for Subscriber.GitHubLogin`. Tag a field that isn't a column with `db:"-"`, as the example does for `Unread`. -->
매핑은 여분의 컬럼을 무시합니다. 포인터가 아닌 필드의 `NULL`은 오류를 반환합니다. [model](models.md)이나 [query builder](queries.md) 쿼리가 모든 컬럼을 읽을 때는 컬럼이 없는 필드도 오류입니다. 따라서 태그의 철자가 틀리면 `db: subscribers has no column git_hub_login for Subscriber.GitHubLogin` 오류가 발생합니다. 예제의 `Unread`처럼 컬럼이 아닌 필드에는 `db:"-"`를 지정하세요.

<!-- When several tables share columns, such as `created_at` and `updated_at`, you may put those fields in a struct of their own and embed it. The embedded struct's fields map to columns as if the outer struct declared them: -->
여러 테이블이 `created_at`, `updated_at` 같은 컬럼을 공유하면 필드를 별도 구조체에 넣고 임베드할 수 있습니다. 임베드된 구조체의 필드는 바깥 구조체에서 직접 선언한 것처럼 컬럼에 매핑됩니다.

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

<!-- After an insert, you'll often need the new row's ID, such as to redirect to the page that shows it. The query builder's [`InsertGetID`](queries.md#inserts) returns it on every database. In raw SQL on PostgreSQL, SQLite, and MariaDB, write a `returning` clause and read the ID with `SelectOne`: -->
삽입 후 해당 행을 표시하는 페이지로 리다이렉트하는 경우처럼 새 행의 ID가 필요한 일이 많습니다. 쿼리 빌더의 [`InsertGetID`](queries.md#inserts)는 모든 데이터베이스에서 ID를 반환합니다. PostgreSQL, SQLite, MariaDB에서 원시 SQL을 사용한다면 `returning` 절을 작성하고 `SelectOne`으로 ID를 읽으세요.

```go
id, err := db.SelectOne[int64](ctx, "insert into users (name) values (?) returning id", "Taylor")
```

<!-- MySQL does not support `returning`. Run the insert with `Exec`, and read the auto-increment ID with the `sql.Result`'s `LastInsertId` method, which works on MySQL, MariaDB, and SQLite: -->
MySQL은 `returning`을 지원하지 않습니다. `Exec`로 삽입을 실행한 다음 `sql.Result`의 `LastInsertId` 메서드로 자동 증가 ID를 읽으세요. 이 메서드는 MySQL, MariaDB, SQLite에서 동작합니다.

```go
result, err := db.Exec(ctx, "insert into users (name) values (?)", "Taylor")
if err != nil {
	return err
}

id, err := result.LastInsertId()
```

<!-- To get whole rows back from an insert, update, or delete, including the defaults and keys the database filled in, use the query builder's `InsertReturning`, `UpdateReturning`, or `DeleteReturning` methods (supported on PostgreSQL, SQLite, and, for inserts and deletes, MariaDB). -->
삽입, 갱신, 삭제 시 데이터베이스가 채운 기본값과 키를 포함한 전체 행을 받으려면 쿼리 빌더의 `InsertReturning`, `UpdateReturning`, `DeleteReturning` 메서드를 사용하세요. PostgreSQL과 SQLite에서 지원하며, MariaDB에서는 삽입과 삭제를 지원합니다.

<a name="json-columns-and-types-of-your-own"></a>
<!-- ### JSON columns and types of your own -->
### JSON columns and types of your own

<!-- Some data has a shape but no columns of its own, such as a user's notification preferences. Store it in a `json` column, and declare its field as a `db.JSON` of the Go type it holds: -->
사용자의 알림 설정처럼 구조는 있지만 별도 컬럼이 없는 데이터도 있습니다. 이를 `json` 컬럼에 저장하고, 보관할 Go 타입의 `db.JSON`으로 필드를 선언하세요.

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
`db.JSON`은 표준 라이브러리의 `sql.Null`처럼 `V` 필드에 값을 보관합니다. `db.NewJSON`으로 값을 감싸고 문자열이나 숫자처럼 쿼리에 바인딩한 다음, 행이 스캔되면 `V`를 읽으세요.

```go
preferences := db.NewJSON(Preferences{Theme: "dark", Notifications: true})

_, err := db.Exec(ctx, "update users set preferences = ? where id = ?", preferences, 42)

user, err := db.SelectOne[User](ctx, "select id, roles, preferences from users where id = ?", 42)

theme := user.Preferences.V.Theme
```

<!-- Declare a nullable column's field as a pointer, such as `*db.JSON[Preferences]`, which is `nil` for `NULL`. When you return the user as JSON, a `db.JSON` field encodes as the value it holds, such as `"roles": ["admin", "billing"]`, rather than as an object with a `V` key. To filter by a key inside the document, such as every user whose theme is dark, check out the query builder's section on [JSON columns](queries.md#json-columns). -->
널을 허용하는 컬럼은 `*db.JSON[Preferences]`처럼 포인터 필드로 선언하세요. `NULL`이면 `nil`이 됩니다. 사용자를 JSON으로 반환할 때 `db.JSON` 필드는 `V` 키가 있는 객체가 아니라 `"roles": ["admin", "billing"]`처럼 보관한 값으로 인코딩됩니다. 어두운 테마를 사용하는 모든 사용자처럼 문서 내부의 키로 필터링하려면 쿼리 빌더의 [JSON columns](queries.md#json-columns) 절을 확인하세요.

<!-- For custom conversions, such as a brand color stored as text like `#ff2d20`, give your type a `Value` method, which returns what to write, and a `Scan` method, which reads the column back. These are the standard library's `driver.Valuer` and `sql.Scanner` interfaces: -->
`#ff2d20` 같은 텍스트로 저장한 브랜드 색상처럼 사용자 정의 변환이 필요하면, 쓸 값을 반환하는 `Value` 메서드와 컬럼을 다시 읽는 `Scan` 메서드를 타입에 구현하세요. 이는 표준 라이브러리의 `driver.Valuer`와 `sql.Scanner` 인터페이스입니다.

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
드라이버에 따라 텍스트 컬럼을 문자열 또는 바이트로 반환하므로 `Scan`은 둘 다 받습니다.

<a name="enums-uuids-and-ip-addresses"></a>
<!-- ### Enums, UUIDs, and IP addresses -->
### Enums, UUIDs, and IP addresses

<!-- To store one of a few fixed values, such as a post's status, declare a string type with a constant for each value. A string type binds and scans as the string it holds, so it needs no methods of its own: -->
게시물 상태처럼 몇 가지 고정값 중 하나를 저장하려면 각 값의 상수가 있는 문자열 타입을 선언하세요. 문자열 타입은 보관한 문자열로 바인딩되고 스캔되므로 별도 메서드가 필요 없습니다.

```go
type Status string

const (
	Draft     Status = "draft"
	Published Status = "published"
)

_, err := db.Exec(ctx, "update posts set status = ? where id = ?", Published, 42)
```

<!-- For UUIDs, use the standard library's `uuid.UUID`, and for IP addresses, `netip.Addr`. Laravel writes each one as text, such as `203.0.113.7`, and reads the text back into the type, on every database. The schema builder's [`UUID` and `IPAddress` columns](schema.md#column-types) hold that text: -->
UUID에는 표준 라이브러리의 `uuid.UUID`를, IP 주소에는 `netip.Addr`을 사용하세요. Laravel은 모든 데이터베이스에서 각 값을 `203.0.113.7` 같은 텍스트로 쓰고, 해당 타입으로 다시 읽습니다. 스키마 빌더의 [`UUID` and `IPAddress` columns](schema.md#column-types)가 이 텍스트를 저장합니다.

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

<!-- Any type of your own with both a `MarshalText` and an `UnmarshalText` method writes and reads as text too, unless it's a string, a number, or a bool, or it has `Value` and `Scan` methods. Reading a value that `UnmarshalText` refuses returns an error. A nullable column needs a pointer field, such as `*netip.Addr`. -->
`MarshalText`와 `UnmarshalText` 메서드를 모두 가진 자체 타입도 텍스트로 읽고 씁니다. 단, 문자열, 숫자, bool이거나 `Value`와 `Scan` 메서드가 있으면 예외입니다. `UnmarshalText`가 거부하는 값을 읽으면 오류를 반환합니다. 널을 허용하는 컬럼에는 `*netip.Addr` 같은 포인터 필드가 필요합니다.

<a name="dates-times-and-decimals"></a>
<!-- ### Dates, times, and decimals -->
### Dates, times, and decimals

<!-- Store moments, such as when an order was paid, as `time.Time`, and calendar dates with no time of day, such as the day an order ships, as [`date.Date`](time.md#calendar-dates). A nullable column needs a pointer field, such as `*time.Time`: -->
주문 결제 시점 같은 시각은 `time.Time`으로, 주문 배송일처럼 시각이 없는 달력 날짜는 [`date.Date`](time.md#calendar-dates)로 저장하세요. 널을 허용하는 컬럼에는 `*time.Time` 같은 포인터 필드가 필요합니다.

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

| Go 타입 | 보관하는 값 | PostgreSQL | MySQL | SQLite |
| --- | --- | --- | --- | --- |
| `date.Date` | 달력 날짜 | `date` | `DATE` | 텍스트 |
| `time.Time` | 시점 | `timestamptz` 또는 `timestamp` | `TIMESTAMP` 또는 `DATETIME` | 텍스트 |

<!-- Laravel writes every `time.Time` in UTC, whatever its location, and reads times back in UTC, so a `time.Time` field reads the schema builder's `Timestamps()` columns on every database, even though some of those columns have no timezone. -->
Laravel은 `time.Time`의 위치와 관계없이 항상 UTC로 쓰고 UTC로 읽습니다. 따라서 일부 컬럼에 시간대가 없어도 `time.Time` 필드는 모든 데이터베이스에서 스키마 빌더의 `Timestamps()` 컬럼을 읽을 수 있습니다.

<!-- For exact decimals such as prices or account balances, use `numeric.Decimal` rather than a `float64`, because floats round: `0.1 + 0.2` is `0.30000000000000004`. For example, this function adds a shipping charge to an order's total: -->
가격이나 계좌 잔액처럼 정확한 소수가 필요하면 `float64` 대신 `numeric.Decimal`을 사용하세요. 부동소수점은 반올림되므로 `0.1 + 0.2`가 `0.30000000000000004`가 됩니다. 예를 들어 다음 함수는 주문 총액에 배송비를 더합니다.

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

<!-- `Add`, `Sub`, and `Mul` are exact, while `Div` and `Round` round half away from zero to the number of places you give them. Compare decimals with `Cmp` or `Equal` rather than `==`, because `==` can report two equal amounts, such as `1.5` and `1.50`, as different. Give a nullable column a `*numeric.Decimal` field. A `Decimal` encodes to JSON as a string, such as `"149.99"`, so a JavaScript client keeps every digit. -->
`Add`, `Sub`, `Mul`은 정확한 연산을 수행합니다. `Div`와 `Round`는 지정한 자릿수로 반올림하며, 정확히 중간이면 0에서 멀어지는 방향으로 처리합니다. `==`는 `1.5`와 `1.50`처럼 같은 금액도 다르다고 판단할 수 있으므로 `==` 대신 `Cmp`나 `Equal`로 소수를 비교하세요. 널을 허용하는 컬럼에는 `*numeric.Decimal` 필드를 사용하세요. `Decimal`은 `"149.99"` 같은 문자열로 JSON 인코딩되므로 JavaScript 클라이언트에서도 모든 자릿수가 유지됩니다.

<!-- `Decimal` maps to a `decimal` column, which the schema builder creates with `table.Decimal`. Parse decimals from text with `numeric.Parse` rather than from floats, so they preserve every digit. Because SQLite has no exact decimal type and stores a `decimal` column's fractions as floats, which hold about 15 digits, store higher-precision decimals in a text column on SQLite. -->
`Decimal`은 스키마 빌더의 `table.Decimal`로 생성하는 `decimal` 컬럼에 매핑됩니다. 모든 자릿수를 보존하도록 부동소수점 대신 `numeric.Parse`로 텍스트에서 소수를 파싱하세요. SQLite는 정확한 소수 타입이 없고 `decimal` 컬럼의 소수를 약 15자리의 부동소수점으로 저장합니다. 따라서 SQLite에서 더 높은 정밀도가 필요하면 텍스트 컬럼에 저장하세요.

<a name="streaming-results"></a>
<!-- ### Streaming results -->
### Streaming results

<!-- `Select` loads every matching row into memory at once, which can exhaust memory when processing large tables such as a full subscriber list. To process rows one at a time, range over `db.Cursor`, which scans each row into the type you name as the database sends it: -->
`Select`는 일치하는 모든 행을 한꺼번에 메모리에 읽으므로 전체 구독자 목록 같은 큰 테이블을 처리하면 메모리가 소진될 수 있습니다. 한 번에 한 행씩 처리하려면 `db.Cursor`를 순회하세요. 데이터베이스가 행을 보내는 대로 지정한 타입으로 스캔합니다.

```go
for subscriber, err := range db.Cursor[Subscriber](ctx, "select * from subscribers order by id") {
	if err != nil {
		return err
	}

	// Send the newsletter...
}
```

<!-- The cursor keeps a connection from the pool until the loop ends, so keep slow work out of the loop. To update the rows as you go, use the query builder's [`LazyByID`](queries.md#chunking-and-streaming), which reads a page of rows at a time. -->
커서는 루프가 끝날 때까지 풀의 연결을 점유하므로, 루프 안에 느린 작업을 넣지 마세요. 처리하면서 행을 갱신하려면 한 번에 한 페이지씩 읽는 쿼리 빌더의 [`LazyByID`](queries.md#chunking-and-streaming)를 사용하세요.

<a name="handling-errors"></a>
<!-- ### Handling errors -->
### Handling errors

<!-- A query that fails returns a `*db.QueryError`, so passing it to `web.Fail` from a handler produces a `500` response and reports the error. The error's message includes the database error and the SQL, but leaves out the bound values, so passwords and tokens stay out of your log. -->
실패한 쿼리는 `*db.QueryError`를 반환하므로 핸들러에서 `web.Fail`에 전달하면 `500` 응답을 생성하고 오류를 보고합니다. 오류 메시지에는 데이터베이스 오류와 SQL이 포함되지만 바인딩한 값은 제외되므로 비밀번호와 토큰은 로그에 남지 않습니다.

<!-- Two kinds of failure usually need a different answer than a `500`: -->
다음 두 종류의 실패에는 보통 `500`과 다른 응답이 필요합니다.

<!--
- When `SelectOne` finds no row, it returns a `*db.NotFoundError`, which responds with a `404`, so a handler that shows a record needs no check of its own. To handle a missing row yourself, check `db.IsNotFound(err)`, which matches both `*db.NotFoundError` and `sql.ErrNoRows`.
- When a write breaks a unique index, such as a second account with the same email address, `db.IsUniqueViolation(err)` reports it.
-->
- `SelectOne`이 행을 찾지 못하면 `404`로 응답하는 `*db.NotFoundError`를 반환하므로, 레코드를 표시하는 핸들러에서 별도로 확인할 필요가 없습니다. 행이 없는 경우를 직접 처리하려면 `*db.NotFoundError`와 `sql.ErrNoRows`에 모두 일치하는 `db.IsNotFound(err)`를 확인하세요.
- 같은 이메일 주소로 두 번째 계정을 만드는 경우처럼 쓰기가 고유 인덱스를 위반하면 `db.IsUniqueViolation(err)`가 이를 알려줍니다.

<!-- For example, this handler subscribes an email address to a newsletter. When the address is already subscribed, it shows the user a validation error instead of a `500`: -->
예를 들어 다음 핸들러는 이메일 주소를 뉴스레터에 등록합니다. 이미 구독한 주소라면 `500` 대신 유효성 검증 오류를 표시합니다.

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
PostgreSQL, MySQL, MariaDB, SQLite 전반의 다른 일반적인 데이터베이스 오류를 분류하려면 실패 종류를 반환하는 `db.FailureOf(err)`를 사용하세요.

| 실패 | 일치하는 오류 |
| --- | --- |
| `db.UniqueViolation` | 고유 키 또는 기본 키 제약 조건 위반 |
| `db.ForeignKeyViolation` | 외래 키 제약 조건 위반 |
| `db.CheckViolation` | [Check constraint](schema.md#check-constraints) 위반 |
| `db.Deadlock`, `db.LockTimeout` | 데이터베이스가 취소한 트랜잭션 또는 잠금 대기를 중단한 문 |
| `db.ConnectionFailure`, `db.MissingDatabase` | 열 수 없는 연결 또는 존재하지 않는 데이터베이스 |
| `db.LostConnection` | 연결 끊김, 서버 재시작 또는 장애 조치 후 쓰기를 거부하는 이전 기본 서버 |
| `db.InvalidValue` | 컬럼 타입에 저장할 수 없는 값 |

<a name="transactions"></a>
<!-- ## Transactions -->
## Transactions

<!-- When transferring funds between two accounts, both updates must succeed or fail together. Use `db.Transaction` to run a function inside a database transaction. Laravel commits when the function returns `nil`, and rolls back when it returns an error or panics. The function receives a context that's in the transaction, and every query you run with it joins the transaction: -->
두 계좌 사이에 자금을 이체할 때는 두 갱신이 모두 성공하거나 함께 실패해야 합니다. `db.Transaction`으로 데이터베이스 트랜잭션 안에서 함수를 실행하세요. 함수가 `nil`을 반환하면 Laravel이 커밋하고, 오류를 반환하거나 패닉이 발생하면 롤백합니다. 함수는 트랜잭션에 속한 컨텍스트를 받으며, 이 컨텍스트로 실행하는 모든 쿼리는 해당 트랜잭션에 참여합니다.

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
`Transaction`은 함수의 오류를 그대로 반환합니다. 따라서 내부의 `*db.NotFoundError`도 `404`로 응답하며, `errors.Is`도 자체 오류에 계속 일치합니다. 트랜잭션에서 값을 반환하려면 `db.TransactionValue` 또는 `db.TransactionValueWithAttempts`를 사용하세요. 클로저 밖에 변수를 선언할 필요가 없습니다.

```go
order, err := db.TransactionValue(r, func(ctx context.Context) (models.Order, error) {
	return createOrder(ctx, form)
})
```

<!-- To run a transaction on a named connection, pass `Transaction` or `TransactionValue` the context that [`db.Connection`](#using-more-than-one-database) returns. -->
이름이 있는 연결에서 트랜잭션을 실행하려면 [`db.Connection`](#using-more-than-one-database)이 반환하는 컨텍스트를 `Transaction` 또는 `TransactionValue`에 전달하세요.

<!-- Inside the function, everything that runs with its context joins the transaction: raw queries, the [query builder](queries.md), [model](models.md) writes and their hooks, [factories](factories.md), the [`Unique` and `Exists`](validation.md#database-records) validation rules, and any function of yours that you pass the context to. Writes to the [database cache store](cache.md#the-database-store) join it too, when the cache lives on the same database. -->
함수 안에서 해당 컨텍스트로 실행하는 모든 작업은 트랜잭션에 참여합니다. 원시 쿼리, [query builder](queries.md), [model](models.md) 쓰기와 훅, [factories](factories.md), [`Unique` and `Exists`](validation.md#database-records) 유효성 검증 규칙, 컨텍스트를 전달한 자체 함수 모두 해당합니다. 캐시가 같은 데이터베이스에 있으면 [database cache store](cache.md#the-database-store) 쓰기도 참여합니다.

<!-- Calling `db.Transaction` with a context that's already in a transaction creates a savepoint. When the inner function fails, only its writes roll back, and the outer transaction carries on. So a function such as `accounts.Transfer` may wrap its own writes in `db.Transaction`, and it works the same whether or not its caller is in a transaction. -->
이미 트랜잭션에 속한 컨텍스트로 `db.Transaction`을 호출하면 세이브포인트를 생성합니다. 내부 함수가 실패하면 해당 쓰기만 롤백하고 바깥 트랜잭션은 계속됩니다. 따라서 `accounts.Transfer` 같은 함수는 자신의 쓰기를 `db.Transaction`으로 감쌀 수 있으며, 호출자가 트랜잭션 안에 있는지와 관계없이 동일하게 동작합니다.

<!-- A few queries behave differently inside a transaction: -->
일부 쿼리는 트랜잭션 안에서 다르게 동작합니다.

<!--
- A goroutine that you start yourself and that queries after `Transaction` returns fails with `db.ErrTransactionEnded`, because the transaction is gone. Wait for the work inside the function, or give the goroutine `db.Outside(ctx)`.
- To write something that must survive a rollback, such as a record of a failed payment attempt, run it with `db.Outside(ctx)`, which returns a copy of the context whose queries run outside the transaction. On SQLite, which lets one transaction write at a time, make such writes before the transaction begins or after it ends, because they wait for the transaction's lock.
- A query inside a [`db.Cursor`](#streaming-results) loop fails with `db.ErrCursorOpen`, because the cursor holds the transaction's connection. Read the rows with `Select` first.
- MySQL and MariaDB commit the transaction when they run a statement that changes a table, such as `create table`, so keep schema changes out of transactions.
-->
- 직접 시작한 고루틴이 `Transaction` 반환 후 쿼리를 실행하면 트랜잭션이 종료되었으므로 `db.ErrTransactionEnded`로 실패합니다. 함수 안에서 작업이 끝날 때까지 기다리거나 고루틴에 `db.Outside(ctx)`를 전달하세요.
- 실패한 결제 시도 기록처럼 롤백 후에도 남아야 하는 쓰기는 `db.Outside(ctx)`로 실행하세요. 트랜잭션 밖에서 쿼리를 실행하는 컨텍스트 사본을 반환합니다. SQLite는 한 번에 하나의 트랜잭션만 쓸 수 있으므로 이런 쓰기는 트랜잭션의 잠금을 기다립니다. 트랜잭션 시작 전이나 종료 후에 실행하세요.
- [`db.Cursor`](#streaming-results) 루프 안의 쿼리는 커서가 트랜잭션의 연결을 점유하므로 `db.ErrCursorOpen`으로 실패합니다. 먼저 `Select`로 행을 읽으세요.
- MySQL과 MariaDB는 `create table`처럼 테이블을 변경하는 문을 실행할 때 트랜잭션을 커밋하므로, 스키마 변경은 트랜잭션 밖에서 수행하세요.

<a name="handling-deadlocks"></a>
<!-- ### Handling deadlocks -->
### Handling deadlocks

<!-- Under high concurrency, two transactions can deadlock, and the database cancels one of them. `TransactionWithAttempts` runs the function again when a deadlock or lock wait timeout occurs, up to the total number of attempts you give it: -->
동시 처리량이 많으면 두 트랜잭션 사이에 데드락이 발생하여 데이터베이스가 하나를 취소할 수 있습니다. `TransactionWithAttempts`는 데드락이나 잠금 대기 타임아웃이 발생하면 지정한 총 시도 횟수까지 함수를 다시 실행합니다.

```go
err := db.TransactionWithAttempts(ctx, 3, func(ctx context.Context) error {
	_, err := db.Exec(ctx, "update accounts set balance = balance + 1 where id = ?", 42)

	return err
})
```

<!-- Other errors, such as a unique violation, don't retry. Keep side effects that can't run twice, such as sending an email, out of the function, and hold them until the commit with [`AfterCommit`](#after-commit-work) instead. -->
고유 제약 조건 위반 같은 다른 오류는 재시도하지 않습니다. 이메일 전송처럼 두 번 실행하면 안 되는 부수 효과는 함수에서 분리하고, [`AfterCommit`](#after-commit-work)으로 커밋까지 미루세요.

<a name="after-commit-work"></a>
<!-- ### Work after the commit -->
### Work after the commit

<!-- Some work should happen only once the data it describes is committed, such as emailing a receipt for an order. `db.AfterCommit` registers that work from anywhere inside a transaction, without passing the transaction around. This function records an order, and sends the receipt once the order is committed: -->
주문 영수증 이메일 전송처럼 관련 데이터가 커밋된 후에만 해야 하는 작업이 있습니다. `db.AfterCommit`은 트랜잭션을 전달하지 않고도 트랜잭션 내부 어디에서나 해당 작업을 등록합니다. 다음 함수는 주문을 기록하고 주문이 커밋되면 영수증을 보냅니다.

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
여기서 `app/store`는 자체 패키지를 나타냅니다. 활성 트랜잭션이 없으면 함수는 즉시 실행됩니다. 트랜잭션이 롤백되면 Laravel이 함수를 폐기합니다. 세이브포인트 안에서는 가장 바깥 트랜잭션이 커밋될 때까지 기다립니다.

<!-- If a held function fails, the data is already committed, so there's nothing for the caller to undo. `Transaction` [reports](errors.md#reporting-and-carrying-on) the error as a `*db.AfterCommitError` and returns `nil`, and the held functions after the failed one don't run. -->
미뤄 둔 함수가 실패해도 데이터는 이미 커밋되었으므로 호출자가 되돌릴 수 있는 것은 없습니다. `Transaction`은 오류를 `*db.AfterCommitError`로 [reports](errors.md#reporting-and-carrying-on)하고 `nil`을 반환합니다. 실패한 함수 이후의 미뤄 둔 함수는 실행하지 않습니다.

<!-- Held functions live in memory, so they are lost if the process stops before they run. For durable follow-up work, [dispatch a queued job](queues.md#jobs-and-database-transactions) instead. Jobs and [events](events.md#database-transactions) dispatched with a context that's in a transaction wait for the commit automatically. -->
미뤄 둔 함수는 메모리에 있으므로 실행 전에 프로세스가 중단되면 사라집니다. 영속성이 필요한 후속 작업은 대신 [dispatch a queued job](queues.md#jobs-and-database-transactions)을 사용하세요. 트랜잭션에 속한 컨텍스트로 디스패치한 잡과 [events](events.md#database-transactions)는 자동으로 커밋을 기다립니다.

<a name="managing-a-transaction-yourself"></a>
<!-- ### Managing a transaction yourself -->
### Managing a transaction yourself

<!-- `db.Transaction` commits and rolls back for you, and it's the right choice for most code. When you need to decide yourself when to commit or roll back, call `Begin` on the `*db.DB` that `db.From` returns, then `Commit` or `Rollback` on the transaction that `Begin` returns. Rolling back a committed transaction does nothing, so defer `Rollback` right after `Begin`, and any early return rolls the transaction back: -->
`db.Transaction`은 커밋과 롤백을 처리하므로 대부분의 코드에 적합합니다. 커밋 또는 롤백 시점을 직접 결정해야 한다면 `db.From`이 반환하는 `*db.DB`에서 `Begin`을 호출한 뒤, `Begin`이 반환한 트랜잭션에서 `Commit` 또는 `Rollback`을 호출하세요. 커밋한 트랜잭션을 롤백해도 아무 일도 일어나지 않습니다. 따라서 `Begin` 직후 `Rollback`을 지연 호출하도록 설정하면 조기 반환 시에도 트랜잭션이 롤백됩니다.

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
예제처럼 트랜잭션에서 `Begin`을 호출하면 세이브포인트를 생성합니다. 쿼리 빌더와 모델은 `tx.Context(ctx)`를 전달한 경우에만 해당 트랜잭션에 참여합니다. 이 메서드는 `tx`에서 쿼리를 실행하는 컨텍스트 사본을 반환합니다.

<a name="concurrent-work-in-a-transaction"></a>
<!-- ### Concurrent work in a transaction -->
### Concurrent work in a transaction

<!-- Sometimes the work inside a transaction splits into parts that don't depend on each other, such as reserving the stock of each item in an order while calling a warehouse service. A transaction runs on one connection, which runs one query at a time, so the parts' queries take turns, while their other work runs at the same time. A nested `db.Transaction` keeps the connection until it ends, so another part's writes can't land inside its savepoint. To run parts in goroutines of your own, give each goroutine `db.Concurrent(ctx)`, which marks its queries as work that waits for the others: -->
창고 서비스를 호출하면서 주문의 각 품목 재고를 예약하는 경우처럼 트랜잭션의 작업이 서로 의존하지 않는 부분으로 나뉘기도 합니다. 트랜잭션은 한 번에 하나의 쿼리를 실행하는 단일 연결에서 동작합니다. 따라서 각 부분의 쿼리는 번갈아 실행되고 나머지 작업은 동시에 실행됩니다. 중첩된 `db.Transaction`은 끝날 때까지 연결을 점유하므로 다른 부분의 쓰기가 자신의 세이브포인트에 들어오지 못합니다. 직접 만든 고루틴으로 각 부분을 실행하려면 각각에 `db.Concurrent(ctx)`를 전달하세요. 해당 쿼리를 다른 작업을 기다리는 작업으로 표시합니다.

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

<!-- Here `app/inventory` stands for a package of your own whose `Reserve` runs its own queries and nested transactions. The [`task`](tasks.md#tasks-in-a-transaction) package's functions, such as `task.Run`, give each function a `db.Concurrent` context for you. -->
여기서 `app/inventory`는 `Reserve`가 자체 쿼리와 중첩 트랜잭션을 실행하는 자체 패키지를 나타냅니다. `task.Run` 같은 [`task`](tasks.md#tasks-in-a-transaction) 패키지 함수는 각 함수에 `db.Concurrent` 컨텍스트를 자동으로 전달합니다.

<!-- A goroutine without `db.Concurrent` fails with `db.ErrSavepointOpen` while another goroutine's nested transaction is open. Inside a nested `db.Transaction`, run queries with the `ctx` that the inner function receives, because a query with the outer function's `ctx` fails with the same error. -->
다른 고루틴의 중첩 트랜잭션이 열려 있는 동안 `db.Concurrent`가 없는 고루틴은 `db.ErrSavepointOpen`으로 실패합니다. 중첩된 `db.Transaction` 안에서는 내부 함수가 받은 `ctx`로 쿼리를 실행하세요. 바깥 함수의 `ctx`로 실행하는 쿼리도 같은 오류로 실패합니다.

<a name="using-more-than-one-database"></a>
<!-- ## Using more than one database -->
## Using more than one database

<!-- `db.Select`, `db.Exec`, and the rest run on your default database. To run queries on a [named connection](#defining-more-connections), pass a context and the connection's name to `db.Connection`. It returns a copy of the context whose queries run on that connection, so raw SQL, the [query builder](queries.md), [models](models.md), and transactions all run there when you give them that context: -->
`db.Select`, `db.Exec` 등의 함수는 기본 데이터베이스에서 실행됩니다. [named connection](#defining-more-connections)에서 쿼리를 실행하려면 컨텍스트와 연결 이름을 `db.Connection`에 전달하세요. 해당 연결에서 쿼리를 실행하는 컨텍스트 사본을 반환합니다. 이 컨텍스트를 전달하면 원시 SQL, [query builder](queries.md), [models](models.md), 트랜잭션 모두 해당 연결에서 실행됩니다.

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
`cfg.Database.Connections`에 없는 이름을 사용하면 사용 가능한 이름을 표시하며 패닉이 발생합니다. 잘못된 이름은 요청이 아니라 코드의 실수이기 때문입니다. 이름이 있는 연결에서 [migrations](migrations.md#choosing-a-connection)를 실행하려면 `migrate --database`에 이름을 전달하세요.

<!-- Because Laravel does not translate raw SQL across database engines, you may check the connection's `Dialect` when writing database-specific SQL. For example, PostgreSQL's `like` is case-sensitive, so a search for names uses `ilike` there: -->
Laravel은 데이터베이스 엔진 사이에서 원시 SQL을 변환하지 않으므로, 특정 데이터베이스용 SQL을 작성할 때는 연결의 `Dialect`를 확인할 수 있습니다. 예를 들어 PostgreSQL의 `like`는 대소문자를 구분하므로, 이름 검색에서는 `ilike`를 사용합니다.

```go
query := "select * from users where name like ?"
if db.From(ctx).Dialect() == db.Postgres {
	query = "select * from users where name ilike ?"
}

users, err := db.Select[models.User](ctx, query, "tay%")
```

<!-- The dialects are `db.Postgres`, `db.MySQL`, `db.MariaDB`, and `db.SQLite`. -->
방언은 `db.Postgres`, `db.MySQL`, `db.MariaDB`, `db.SQLite`입니다.

<a name="opening-databases-at-runtime"></a>
<!-- ### Opening databases at runtime -->
### Opening databases at runtime

<!-- Some applications keep each customer in a database of its own, and store each customer's database URL in a table rather than in configuration. Open such a database with `db.Open`, which takes the URL and the drivers to choose from. A `*db.DB`'s `Context` method returns a copy of a context whose queries run on it: -->
일부 애플리케이션은 고객마다 별도 데이터베이스를 두고, 각 고객의 데이터베이스 URL을 설정 대신 테이블에 저장합니다. 이런 데이터베이스는 URL과 선택할 드라이버를 받는 `db.Open`으로 여세요. `*db.DB`의 `Context` 메서드는 해당 데이터베이스에서 쿼리를 실행하는 컨텍스트 사본을 반환합니다.

```go
conn, err := db.Open(db.Config{URL: customer.DatabaseURL, MaxConnections: 5}, postgres.Driver)
if err != nil {
	return err
}

ctx = conn.Context(ctx)

unpaid, err := db.Table("invoices").WhereEq("paid", false).Count(ctx)
```

<!-- A `*db.DB` is a pool of connections, and `db.Open` doesn't connect until the first query. Open each customer's database once, such as in a map that one of your [services](services.md) keeps behind a mutex, and reuse it, because opening one for each request would leave its connections open. Call `Close` on a `*db.DB` you no longer need to close its pool. -->
`*db.DB`는 연결 풀이며, `db.Open`은 첫 쿼리까지 실제로 연결하지 않습니다. [services](services.md) 중 하나가 뮤텍스로 보호하는 맵에 보관하는 방식처럼 고객별 데이터베이스를 한 번만 열고 재사용하세요. 요청마다 열면 연결이 열린 채 남기 때문입니다. 더 이상 필요 없는 `*db.DB`는 `Close`를 호출해 풀을 닫으세요.

<a name="read-and-write-connections"></a>
<!-- ## Read and write connections -->
## Read and write connections

<!-- As your traffic grows, you may want to send `select` statements to read replicas and every write to your primary database. List the replicas' hosts in `DB_READ_HOSTS`: -->
트래픽이 증가하면 `select` 문은 읽기 복제본으로 보내고 모든 쓰기는 기본 데이터베이스로 보내고 싶을 수 있습니다. `DB_READ_HOSTS`에 복제본의 호스트를 나열하세요.

```ini
DATABASE_URL=postgres://app:secret@primary.internal/app
DB_READ_HOSTS=replica-1.internal,replica-2.internal:5433
DB_STICKY=true
```

<!-- Each replica connects with `DATABASE_URL`'s credentials, database, and options, and changes only the host. A host without a port, such as `replica-1.internal`, uses `DATABASE_URL`'s port. Laravel picks a replica at random for each select. -->
각 복제본은 `DATABASE_URL`의 자격 증명, 데이터베이스, 옵션을 사용하고 호스트만 바꿔 연결합니다. `replica-1.internal`처럼 포트가 없는 호스트는 `DATABASE_URL`의 포트를 사용합니다. Laravel은 조회마다 복제본을 무작위로 선택합니다.

<!-- Sometimes a replica needs its own credentials, such as a read-only user, or a different database name. For that replica, list its full URL instead of its host, and Laravel uses the URL as written. You may mix both forms in one list: -->
읽기 전용 사용자 같은 별도 자격 증명이나 다른 데이터베이스 이름이 필요하면 호스트 대신 전체 URL을 나열하세요. Laravel은 URL을 그대로 사용하며 두 형식을 섞을 수도 있습니다.

```ini
DATABASE_URL=postgres://app:secret@primary.internal/app
DB_READ_HOSTS=replica-1.internal,postgres://reader:secret@replica-2.internal/app
```

<!-- If your provider gives the primary its own URL, such as a writer endpoint that fails over to a new primary, set it in `DB_WRITE_URL`. Writes and transactions then use `DB_WRITE_URL`, while host-only replicas still take their credentials, database, and options from `DATABASE_URL`: -->
프로바이더가 새 기본 서버로 장애 조치하는 쓰기 엔드포인트처럼 전용 URL을 제공하면 `DB_WRITE_URL`에 설정하세요. 쓰기와 트랜잭션은 `DB_WRITE_URL`을 쓰고 호스트만 지정한 복제본은 `DATABASE_URL`의 자격 증명, 데이터베이스, 옵션을 계속 사용합니다.

```ini
DATABASE_URL=postgres://app:secret@db.internal/app
DB_WRITE_URL=postgres://app:secret@writer.db.internal/app
DB_READ_HOSTS=reader-1.db.internal,reader-2.db.internal
```

<!-- Every URL on a connection must use the same database driver, so you can't pair a PostgreSQL writer with MySQL replicas. For a named connection, set the `WriteURL`, `ReadHosts`, and `Sticky` fields of its `config.Connection` instead. -->
하나의 연결에 속한 모든 URL은 같은 데이터베이스 드라이버를 사용해야 하므로, PostgreSQL 쓰기 서버와 MySQL 복제본을 조합할 수 없습니다. 이름이 있는 연결은 대신 `config.Connection`의 `WriteURL`, `ReadHosts`, `Sticky` 필드를 설정하세요.

<!-- A select outside a transaction reads from a replica, unless it locks rows with `LockForUpdate` or `SharedLock`. Every other statement, and every query in a transaction, uses the primary: `DB_WRITE_URL` when it's set, and `DATABASE_URL` otherwise. Raw queries, the query builder, and models all follow these rules. -->
트랜잭션 밖의 조회는 `LockForUpdate`나 `SharedLock`으로 행을 잠그지 않는 한 복제본에서 읽습니다. 그 밖의 모든 문과 트랜잭션 안의 모든 쿼리는 기본 서버를 사용합니다. `DB_WRITE_URL`이 설정되어 있으면 이를 사용하고, 아니면 `DATABASE_URL`을 사용합니다. 원시 쿼리, 쿼리 빌더, 모델 모두 이 규칙을 따릅니다.

<!-- Replicas can lag briefly behind the primary. With `DB_STICKY` set to `true`, once a request, queued job, or console command writes to a connection, its later reads on that connection use the primary, so it always reads its own writes. To force a single query onto the primary, such as one that reads a row another request wrote a moment ago, run the query on `db.Writer(r)`: -->
복제본은 기본 서버보다 잠시 늦을 수 있습니다. `DB_STICKY`를 `true`로 설정하면 요청, 큐 잡, 콘솔 명령어가 연결에 쓰기를 수행한 이후 해당 연결의 읽기는 기본 서버를 사용하므로, 항상 자신이 쓴 내용을 읽습니다. 다른 요청이 방금 쓴 행을 읽는 경우처럼 단일 쿼리를 기본 서버로 강제하려면 `db.Writer(r)`에서 실행하세요.

```go
post, err := db.Table("posts").On(db.Writer(r)).Find[models.Post](r, id)
```

<!-- To send every read to the primary for the rest of the request, call `db.ReadFromWriter` with the request: -->
요청의 남은 기간 동안 모든 읽기를 기본 서버로 보내려면 요청을 전달하여 `db.ReadFromWriter`를 호출하세요.

```go
db.ReadFromWriter(r)
```

<a name="preventing-stale-reads-across-requests"></a>
<!-- ### Preventing stale reads across requests -->
### Preventing stale reads across requests

<!-- When someone edits a post and the browser loads it again, a replica may still have the old title. To give replicas time to catch up, append `PreventStaleDatabaseReads` to the `web` middleware group in `bootstrap/app.go`: -->
게시물을 수정한 뒤 브라우저가 다시 불러올 때, 복제본에는 아직 이전 제목이 있을 수 있습니다. 복제본이 따라잡을 시간을 주려면 `bootstrap/app.go`의 `web` 미들웨어 그룹에 `PreventStaleDatabaseReads`를 추가하세요.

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

<!-- For two seconds after a request writes to the default database connection and finishes, later requests in the same session read from that connection's primary. Reads on other connections and requests from other sessions keep their usual routing. Keep `DB_STICKY=true` if reads in the request that made the write should also use the primary. -->
요청이 기본 데이터베이스 연결에 쓰기를 수행하고 완료된 후 2초 동안, 같은 세션의 후속 요청은 해당 연결의 기본 서버에서 읽습니다. 다른 연결의 읽기와 다른 세션의 요청은 평소 라우팅을 유지합니다. 쓰기를 수행한 요청 안의 읽기도 기본 서버를 사용해야 한다면 `DB_STICKY=true`를 유지하세요.

<!-- If replicas typically take longer to catch up, set a longer window with `middleware.PreventStaleDatabaseReads{Window: 5 * time.Second}`. The middleware must run after the [session starts](session.md#interacting-with-the-session), on both the route that writes and the route that reads. -->
복제본이 따라잡는 데 보통 더 오래 걸리면 `middleware.PreventStaleDatabaseReads{Window: 5 * time.Second}`로 기간을 늘리세요. 미들웨어는 쓰기 라우트와 읽기 라우트 모두에서 [session starts](session.md#interacting-with-the-session) 이후에 실행되어야 합니다.

<a name="logging-queries"></a>
<!-- ## Logging queries -->
## Logging queries

<!-- To see each query your application runs while you develop, set `LOG_LEVEL` to `debug`: -->
개발 중 애플리케이션이 실행하는 각 쿼리를 보려면 `LOG_LEVEL`을 `debug`로 설정하세요.

```ini
LOG_LEVEL=debug
```

<!-- Laravel then [logs](logging.md) each query with its SQL and how long it took, leaving out the bound values. A query that a handler runs carries the request's ID, so you can find every query that one request made: -->
그러면 Laravel은 각 쿼리의 SQL과 소요 시간을 [logs](logging.md)에 기록하며, 바인딩한 값은 제외합니다. 핸들러가 실행한 쿼리에는 요청 ID가 포함되므로 하나의 요청이 실행한 모든 쿼리를 찾을 수 있습니다.

```text
time=2026-11-10T14:03:27.512Z level=DEBUG msg=query sql="select * from users where id = $1" duration_ms=0.42 dialect=postgres request_id=6f1c0a9d2b3e4f5a8c7d9e0f1a2b3c4d
```

<a name="listening-for-queries"></a>
<!-- ## Listening for queries -->
## Listening for queries

<!-- To act on each query your application runs, such as to report slow ones, give your options a `QueryListener` in `bootstrap/app.go`: -->
느린 쿼리를 보고하는 것처럼 애플리케이션이 실행한 각 쿼리에 반응하려면 `bootstrap/app.go`의 옵션에 `QueryListener`를 지정하세요.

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

<!-- Laravel calls the listener after every successful query across all connections, including the begins, commits, rollbacks, and savepoints of [transactions](#transactions). It receives the context that ran the query and a `db.ExecutedQuery`, exposing `SQL`, `Duration`, `Dialect`, and `Connection`, such as `default` or `reporting`. The SQL keeps its placeholders but not the bound values, so passwords and tokens stay out of your logs. The listener runs before the query returns (or once the rows close for queries that return rows), so keep it fast. For a connection you open yourself with `db.Open`, set the `Listener` field of its `db.Config`. -->
Laravel은 모든 연결에서 성공한 쿼리마다 리스너를 호출합니다. [transactions](#transactions)의 시작, 커밋, 롤백, 세이브포인트도 포함합니다. 리스너는 쿼리를 실행한 컨텍스트와 `db.ExecutedQuery`를 받습니다. 여기에는 `SQL`, `Duration`, `Dialect`와 `default` 또는 `reporting` 같은 `Connection`이 있습니다. SQL에는 플레이스홀더가 남지만 바인딩한 값은 없으므로 비밀번호와 토큰이 로그에 남지 않습니다. 리스너는 쿼리가 반환하기 전, 또는 행을 반환하는 쿼리의 행이 닫힌 후에 실행되므로 빠르게 처리하세요. `db.Open`으로 직접 연 연결은 `db.Config`의 `Listener` 필드를 설정하세요.

<a name="using-databasesql-directly"></a>
<!-- ## Using database/sql directly -->
## Using database/sql directly

<!-- When you need something Laravel doesn't wrap, use `database/sql`'s own methods. A `*db.DB` has `ExecContext`, `QueryContext`, `QueryRowContext`, and `PrepareContext`, so you may pass it to a library that calls those methods, such as the code that [sqlc](https://sqlc.dev) generates. `db.From` returns the context's `*db.DB`. Inside `db.Transaction`, that `*db.DB` is the transaction, so the library's queries join the transaction: -->
Laravel이 감싸지 않는 기능이 필요하면 `database/sql` 자체 메서드를 사용하세요. `*db.DB`는 `ExecContext`, `QueryContext`, `QueryRowContext`, `PrepareContext`를 제공하므로, [sqlc](https://sqlc.dev)가 생성한 코드처럼 이 메서드를 호출하는 라이브러리에 전달할 수 있습니다. `db.From`은 컨텍스트의 `*db.DB`를 반환합니다. `db.Transaction` 안에서는 해당 `*db.DB`가 트랜잭션이므로 라이브러리 쿼리도 트랜잭션에 참여합니다.

```go
// sqlc generated the queries package from your SQL.
post, err := queries.New(db.From(r)).FindPost(r, id)
```

<!-- These methods send the SQL to the driver as written, so a query uses the driver's own placeholders: `$1`, `$2`, and so on on PostgreSQL, and `?` on MySQL and SQLite. A missing row is `sql.ErrNoRows` rather than a `*db.NotFoundError`, so check for it with `errors.Is` and return `web.Abort(http.StatusNotFound)` when that's what you want. -->
이 메서드는 SQL을 그대로 드라이버에 보내므로 드라이버 고유의 플레이스홀더를 사용하세요. PostgreSQL에서는 `$1`, `$2` 등이고, MySQL과 SQLite에서는 `?`입니다. 행이 없으면 `*db.NotFoundError`가 아니라 `sql.ErrNoRows`가 반환되므로 `errors.Is`로 확인하고, 원한다면 `web.Abort(http.StatusNotFound)`를 반환하세요.

<!-- If a library needs a `*sql.DB`, the `Pool` method returns the underlying one. Queries on that `*sql.DB` skip Laravel's query listeners and never join a transaction, even when you call `Pool` on a transaction. -->
라이브러리에 `*sql.DB`가 필요하면 `Pool` 메서드로 내부 객체를 얻을 수 있습니다. 해당 `*sql.DB`의 쿼리는 Laravel의 쿼리 리스너를 건너뛰며, 트랜잭션에서 `Pool`을 호출하더라도 트랜잭션에 참여하지 않습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests that touch the database need tables to query and a clean slate each time. New applications pass [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database) in `tests/tests.go`, so each test gets a database beside yours, such as `laravel_test_1`, built by your [migrations](migrations.md), and runs in a transaction that rolls back when the test ends. The test's requests and the code you call with `client.Context()` run in that transaction. For a complete overview of database assertions, seeding, and refreshing the database in tests, check out the testing guide's section on [testing the database](testing.md#testing-the-database). -->
데이터베이스를 사용하는 테스트에는 쿼리할 테이블과 매번 깨끗한 초기 상태가 필요합니다. 새 애플리케이션은 `tests/tests.go`에서 [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database)를 전달합니다. 따라서 각 테스트는 기존 데이터베이스와 나란히 `laravel_test_1` 같은 데이터베이스를 받고, [migrations](migrations.md)로 테이블을 구성한 뒤 테스트 종료 시 롤백되는 트랜잭션에서 실행됩니다. 테스트 요청과 `client.Context()`로 호출한 코드도 이 트랜잭션에서 실행됩니다. 데이터베이스 어서션, 시딩, 테스트에서 데이터베이스를 새로 준비하는 방법의 전체 설명은 테스트 가이드의 [testing the database](testing.md#testing-the-database)를 확인하세요.
