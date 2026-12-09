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
거의 모든 웹 애플리케이션은 데이터를 데이터베이스에 저장합니다. Laravel은 PostgreSQL, MySQL, MariaDB, SQLite를 지원하며, 이들을 사용하는 세 가지 방법인 원시 SQL, [query builder](queries.md), [models](models.md)을 제공합니다. 세 가지 모두 실행 시 사용하는 컨텍스트에서 데이터베이스를 찾고, 해당 컨텍스트가 속한 트랜잭션에 참여합니다.

<!-- Most of your application's queries will go through models and the query builder. This guide covers connecting to your database, the raw SQL you'll write when a query is easier to say in SQL, and transactions. To create and change tables, write [migrations](migrations.md). -->
애플리케이션의 쿼리 대부분은 모델과 쿼리 빌더를 통해 실행됩니다. 이 가이드에서는 데이터베이스 연결, 쿼리를 SQL로 표현하는 것이 더 쉬울 때 작성할 원시 SQL, 그리고 트랜잭션을 다룹니다. 테이블을 생성하고 변경하려면 [migrations](migrations.md)을 작성하세요.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- `DATABASE_URL` in your `.env` file names the database. A new application points it at PostgreSQL: -->
`.env` 파일의 `DATABASE_URL`은 데이터베이스를 지정합니다. 새 애플리케이션에서는 PostgreSQL을 가리키도록 설정됩니다:

```ini
DATABASE_URL=postgres://postgres@127.0.0.1/laravel
```

<!-- When your application defines [named connections](#using-more-than-one-database), `DB_CONNECTION` may name one of them as the default database instead, such as to switch between a local SQLite file and PostgreSQL. The named connection's URL and settings then replace `DATABASE_URL`'s: -->
애플리케이션에서 [named connections](#using-more-than-one-database)을 정의하면, 로컬 SQLite 파일과 PostgreSQL 사이를 전환하는 경우처럼 `DB_CONNECTION`에서 그중 하나를 기본 데이터베이스로 대신 지정할 수 있습니다. 그러면 지정된 연결의 URL과 설정이 `DATABASE_URL`의 URL과 설정을 대체합니다:

```ini
DB_CONNECTION=sqlite
```

<!-- If `DB_CONNECTION` names a connection that your application doesn't define, the application refuses to start, and the error names the missing connection. -->
`DB_CONNECTION`이 애플리케이션에서 정의하지 않은 연결을 지정하면 애플리케이션은 시작을 거부하며, 오류에는 누락된 연결의 이름이 표시됩니다.

<!-- Tests ignore `DB_CONNECTION`, because [`RefreshDatabase`](#testing) names its test database after `DATABASE_URL`. To run your tests on another database, set `DATABASE_URL` for that run: -->
테스트는 `DB_CONNECTION`을 무시합니다. [`RefreshDatabase`](#testing)이 `DATABASE_URL`에 따라 테스트 데이터베이스의 이름을 지정하기 때문입니다. 다른 데이터베이스에서 테스트를 실행하려면 해당 실행에 사용할 `DATABASE_URL`을 설정하세요:

```shell
DATABASE_URL=mysql://root@127.0.0.1/laravel go test ./...
```

<!-- The URL's scheme picks the driver: `postgres://`, `mysql://`, `mariadb://`, or `sqlite:`. MySQL and MariaDB share a driver, but each one accepts some SQL that the other rejects. For a MariaDB server, use `mariadb://` so the query builder writes MariaDB's SQL. -->
URL의 스킴에 따라 드라이버가 선택됩니다: `postgres://`, `mysql://`, `mariadb://` 또는 `sqlite:`. MySQL과 MariaDB는 드라이버를 공유하지만, 각각 상대방이 허용하지 않는 일부 SQL을 허용합니다. MariaDB 서버에는 `mariadb://`을 사용하여 쿼리 빌더가 MariaDB의 SQL을 작성하도록 하세요.

<a name="drivers"></a>
<!-- ### Drivers -->
### Drivers

<!-- Each driver is a package of its own, so your program compiles only the drivers you use. List the drivers your application needs in the `Drivers` field of its options in `bootstrap/app.go`. New applications list the PostgreSQL driver: -->
각 드라이버는 별도의 패키지이므로 프로그램은 사용하는 드라이버만 컴파일합니다. `bootstrap/app.go`에 있는 옵션의 `Drivers` 필드에 애플리케이션에 필요한 드라이버를 나열하세요. 새 애플리케이션에는 PostgreSQL 드라이버가 나열되어 있습니다:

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
| 패키지 | 드라이버 | 데이터베이스 | URL 스킴 |
| --- | --- | --- | --- |
| `db/postgres` | `postgres.Driver` | 포스트그레스큐엘 | `postgres://`, `postgresql://` |
| `db/mysql` | `mysql.Driver` | MySQL 및 MariaDB | `mysql://`, `mariadb://` |
| `db/sqlite` | `sqlite.Driver` | 에스큐엘라이트 | `sqlite:` |

<!-- If `DATABASE_URL` uses a scheme that no driver in the list handles, the application refuses to start, and the error names the driver to add. -->
`DATABASE_URL`에서 목록의 어떤 드라이버도 처리하지 않는 스킴을 사용하면 애플리케이션이 시작되지 않으며, 오류 메시지에 추가해야 할 드라이버 이름이 표시됩니다.

<a name="sqlite"></a>
<!-- ### SQLite -->
### SQLite

<!-- SQLite keeps the whole database in one file and needs no database server, so it's a good fit for local development and small applications. Its driver is written in Go, so it needs no C compiler. To use it instead of PostgreSQL, list `sqlite.Driver` in place of `postgres.Driver` in `bootstrap/app.go`, then point `DATABASE_URL` at the file: -->
SQLite는 전체 데이터베이스를 하나의 파일에 저장하고 데이터베이스 서버가 필요하지 않아 로컬 개발과 소규모 애플리케이션에 적합합니다. 드라이버는 Go로 작성되어 C 컴파일러도 필요하지 않습니다. PostgreSQL 대신 SQLite를 사용하려면 `bootstrap/app.go`에서 `postgres.Driver` 대신 `sqlite.Driver`을 나열한 다음, `DATABASE_URL`이 해당 파일을 가리키도록 설정하세요:

```ini
DATABASE_URL=sqlite:storage/database.sqlite
```

<!-- The path is relative to your application's [base path](configuration.md#the-base-path), and a URL such as `sqlite:///var/data/app.sqlite` holds an absolute path. Laravel creates the file on first use, but the directory must already exist. Laravel turns on foreign key constraints for SQLite connections, so SQLite enforces them as the other databases do. -->
경로는 애플리케이션의 [base path](configuration.md#the-base-path)을 기준으로 하는 상대 경로이며, `sqlite:///var/data/app.sqlite`과 같은 URL에는 절대 경로가 포함됩니다. Laravel은 처음 사용할 때 파일을 생성하지만, 디렉터리는 이미 존재해야 합니다. Laravel은 SQLite 연결에서 외래 키 제약 조건을 활성화하므로, SQLite도 다른 데이터베이스와 마찬가지로 이 제약 조건을 적용합니다.

<a name="the-connection-pool"></a>
<!-- ### The connection pool -->
### The connection pool

<!-- Laravel keeps a pool of up to 10 open connections, which is fine for most applications. A busy server may need more, as long as your database server allows that many connections from every copy of your application combined. Set `DB_MAX_CONNECTIONS` to change the limit: -->
Laravel은 열린 연결을 최대 10개까지 유지하는 풀을 관리하며, 이는 대부분의 애플리케이션에 충분합니다. 사용량이 많은 서버에서는 연결이 더 필요할 수 있지만, 애플리케이션의 모든 복사본에서 사용하는 연결을 합한 수만큼 데이터베이스 서버에서 허용해야 합니다. 한도를 변경하려면 `DB_MAX_CONNECTIONS`을 설정하세요:

```ini
DB_MAX_CONNECTIONS=25
```

<!-- Laravel opens a connection the first time a query needs one, so a database that's down doesn't stop your application from starting. -->
Laravel은 쿼리에 처음으로 연결이 필요할 때 연결을 열므로, 데이터베이스가 중단되어 있어도 애플리케이션은 시작할 수 있습니다.

<a name="time-precision"></a>
<!-- ### Time precision -->
### Time precision

<!-- Laravel keeps times to the microsecond, the finest that PostgreSQL and MySQL store. Before a query writes a `time.Time`, Laravel truncates it to that precision instead of letting the database round it, and the [schema builder's](schema.md#column-types) time columns keep the same number of digits. That way, a row written at `date.Now(ctx)` is never stored a moment in the future, so a query for the rows up to now always finds it. -->
Laravel은 PostgreSQL과 MySQL에서 저장할 수 있는 가장 세밀한 단위인 마이크로초까지 시간을 유지합니다. 쿼리가 `time.Time`을 쓰기 전에 Laravel은 데이터베이스가 반올림하도록 두는 대신 해당 정밀도까지만 남기고 나머지를 버리며, [schema builder's](schema.md#column-types)의 시간 열도 동일한 자릿수를 유지합니다. 이렇게 하면 `date.Now(ctx)`에 기록된 행이 조금이라도 미래 시점으로 저장되는 일이 없으므로, 현재까지의 행을 조회하는 쿼리에서 항상 해당 행을 찾을 수 있습니다.

<!-- To keep whole seconds instead, or any number of fractional digits from `0` to `6`, set `DB_TIME_PRECISION`: -->
대신 초 단위까지만 유지하거나 소수 자릿수를 `0`에서 `6` 사이로 지정하려면 `DB_TIME_PRECISION`을 설정하세요:

```ini
DB_TIME_PRECISION=0
```

<!-- For a [named connection](#using-more-than-one-database), set the `TimePrecision` field of its `config.Connection`, such as `time.Second`. If you change the precision after your migrations have run, write a migration that changes your time columns with `.Precision(n).Change()`, because a column with fewer digits than its connection rounds the times it receives. -->
[named connection](#using-more-than-one-database)의 경우, 해당 `config.Connection`의 `TimePrecision` 필드를 `time.Second`과 같이 설정하세요. 마이그레이션을 실행한 후 정밀도를 변경한다면, `.Precision(n).Change()`을 사용하여 시간 열을 변경하는 마이그레이션을 작성하세요. 연결보다 자릿수가 적은 열은 전달받은 시간을 반올림하기 때문입니다.

<a name="driver-options"></a>
<!-- ### Driver options -->
### Driver options

<!-- Your database host may require TLS, or you may want a shorter connection timeout than the default. Put settings like these in the URL's query string. Each driver reads its own parameter names: -->
데이터베이스 호스트에서 TLS를 요구할 수도 있고, 기본값보다 짧은 연결 시간 제한을 원할 수도 있습니다. 이런 설정은 URL의 쿼리 문자열에 넣으세요. 각 드라이버는 자체 매개변수 이름을 사용합니다:

```ini
# PostgreSQL
DATABASE_URL=postgres://app:secret@db.internal/app?sslmode=require

# MySQL and MariaDB
DATABASE_URL=mysql://app:secret@db.internal/app?tls=true
```

<!-- PostgreSQL takes the same parameters as its `psql` tool, such as `sslmode` and `connect_timeout`. MySQL and MariaDB take the [options of Go's MySQL driver](https://github.com/go-sql-driver/mysql#parameters), such as `tls` and `timeout`. -->
PostgreSQL은 `sslmode`, `connect_timeout` 등 `psql` 도구와 동일한 매개변수를 받습니다. MySQL과 MariaDB는 `tls`, `timeout` 등 [options of Go's MySQL driver](https://github.com/go-sql-driver/mysql#parameters)을 받습니다.

<!-- If your password contains characters such as `@`, `/`, or `:`, percent-encode it in the URL, so `p@ss` becomes `p%40ss`. -->
비밀번호에 `@`, `/`, `:` 같은 문자가 포함되어 있다면 URL에서 비밀번호를 퍼센트 인코딩하세요. 예를 들어 `p@ss`는 `p%40ss`가 됩니다.

<a name="running-queries"></a>
<!-- ## Running queries -->
## Running queries

<!-- Once `DATABASE_URL` is set, you may run SQL with `db.Select`, `db.SelectOne`, and `db.Exec`. Write a `?` in the SQL for each value. Laravel binds each value as a query parameter, so a value can never inject SQL. For example, this handler shows a user by the ID in the URL, and responds with a `404` when there's no such user: -->
`DATABASE_URL`이 설정되면 `db.Select`, `db.SelectOne`, `db.Exec`으로 SQL을 실행할 수 있습니다. SQL에서 각 값이 들어갈 자리에 `?`를 작성하세요. Laravel은 각 값을 쿼리 매개변수로 바인딩하므로 값을 통해 SQL이 주입될 수 없습니다. 예를 들어 다음 핸들러는 URL의 ID로 사용자를 조회하여 보여 주고, 해당 사용자가 없으면 `404`로 응답합니다:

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
`?`는 모든 데이터베이스에서 작동합니다. PostgreSQL에서는 Laravel이 쿼리를 보내기 전에 플레이스홀더에 `$1`, `$2` 등의 번호를 붙이므로, 오류와 로그에도 이 형태로 표시됩니다.

<!-- The request is a `context.Context` that carries the application, and `db` finds your database through that context. Pass the request to every query, so the query also stops when [the request ends](context.md#when-a-request-ends). Code below your handlers takes a `context.Context` rather than the request, and runs its queries with that context: -->
요청은 애플리케이션을 담고 있는 `context.Context`이며, `db`는 이 컨텍스트를 통해 데이터베이스를 찾습니다. [the request ends](context.md#when-a-request-ends) 쿼리도 중단되도록 모든 쿼리에 요청을 전달하세요. 핸들러에서 호출하는 하위 코드는 요청 대신 `context.Context`를 받아 해당 컨텍스트로 쿼리를 실행합니다:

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
핸들러는 `orders.Ship(r, id)`를 호출합니다. 콘솔 명령, 큐에 등록된 작업, 리스너, 테스트도 애플리케이션을 담고 있는 컨텍스트를 받으므로 `orders.Ship`를 호출할 수 있습니다. 호출자가 [transaction](#transactions) 내에 있으면 함수의 쿼리는 해당 트랜잭션에 참여합니다.

<!-- The [query builder](queries.md) and [models](models.md) also find your database through the context. You build a query without a connection, and the query runs on the database of the context you pass to the method that runs it, such as `Update`: -->
[query builder](queries.md)와 [models](models.md)도 컨텍스트를 통해 데이터베이스를 찾습니다. 연결 없이 쿼리를 구성하고, `Update` 같은 쿼리 실행 메서드에 컨텍스트를 전달하면 해당 컨텍스트의 데이터베이스에서 쿼리가 실행됩니다:

```go
_, err := db.Table("orders").Where("id", "=", id).Update(ctx, db.Values{"status": "shipped"})
```

<a name="running-a-select-query"></a>
<!-- ### Running a select query -->
### Running a select query

<!-- To read rows, pass `Select` a pointer to a slice, and it scans every row into the slice. `SelectOne` scans only the first row. Each row scans into a struct by column name, as [Mapping rows to structs](#mapping-rows-to-structs) describes: -->
행을 읽으려면 `Select`에 슬라이스 포인터를 전달하세요. 그러면 모든 행을 슬라이스로 스캔합니다. `SelectOne`은 첫 번째 행만 스캔합니다. [Mapping rows to structs](#mapping-rows-to-structs)에서 설명하듯이 각 행은 열 이름을 기준으로 구조체로 스캔됩니다:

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
쿼리가 각 사용자의 이메일 주소나 개수처럼 열 하나를 선택하면, 각 행은 대신 단순 값으로 스캔됩니다:

```go
var emails []string
err := db.Select(ctx, &emails, "select email from users where name like ?", "T%")

var count int64
err = db.SelectOne(ctx, &count, "select count(*) from users")
```

<!-- When no row matches, `Select` leaves the slice empty, and `SelectOne` returns a `*db.NotFoundError`, which responds with a `404`, as [Handling errors](#handling-errors) describes. -->
일치하는 행이 없으면 `Select`은 슬라이스를 빈 상태로 두고, `SelectOne`은 `*db.NotFoundError`을 반환합니다. 이 오류는 [Handling errors](#handling-errors)에서 설명하듯이 `404`로 응답합니다.

<!-- `Select` loads every row into memory, which is too much when you send a newsletter to every user. `db.Cursor` yields the rows one at a time as the database sends them, each scanned into the type you name, and you range over it with a `for` loop: -->
`Select`은 모든 행을 메모리에 로드하므로 모든 사용자에게 뉴스레터를 보낼 때는 메모리 사용량이 너무 많아집니다. `db.Cursor`은 데이터베이스가 행을 보내는 대로 지정한 타입으로 스캔하여 한 번에 하나씩 내보내며, `for` 루프로 이를 순회합니다:

```go
for user, err := range db.Cursor[models.User](ctx, "select * from users order by id") {
	if err != nil {
		return err
	}

	// Send the newsletter...
}
```

<!-- The cursor holds a connection until the loop ends, so keep slow work out of the loop. Inside a transaction, the loop can't run other queries, because the cursor holds the transaction's connection. To update the rows as you go, use the query builder's [`LazyByID`](queries.md#chunking-and-streaming), which reads a page of rows at a time. -->
커서는 루프가 끝날 때까지 연결을 유지하므로 느린 작업은 루프 밖에서 수행하세요. 트랜잭션 안에서는 커서가 트랜잭션의 연결을 점유하므로 루프에서 다른 쿼리를 실행할 수 없습니다. 행을 읽으면서 업데이트하려면 한 번에 한 페이지의 행을 읽는 쿼리 빌더의 [`LazyByID`](queries.md#chunking-and-streaming)을 사용하세요.

<!-- A stored procedure on MySQL or MariaDB may return several result sets, such as a customer's details and then their orders. `db.SelectSets` scans each result set into the slice at the same position in its list: -->
MySQL이나 MariaDB의 저장 프로시저는 고객의 상세 정보에 이어 해당 고객의 주문처럼 여러 결과 집합을 반환할 수 있습니다. `db.SelectSets`은 각 결과 집합을 목록에서 같은 위치에 있는 슬라이스로 스캔합니다:

```go
var users []models.User
var orders []models.Order
err := db.SelectSets(ctx, []any{&users, &orders}, "call customer_summary(?)", 42)
```

<a name="running-insert-update-and-delete-statements"></a>
<!-- ### Running insert, update, and delete statements -->
### Running insert, update, and delete statements

<!-- `Exec` runs a statement that changes rows, and returns a `sql.Result`. Its `RowsAffected` method returns how many rows the statement changed: -->
`Exec`은 행을 변경하는 구문을 실행하고 `sql.Result`을 반환합니다. 반환된 값의 `RowsAffected` 메서드는 해당 구문이 변경한 행 수를 반환합니다:

```go
_, err := db.Exec(ctx, "insert into posts (user_id, title) values (?, ?)", 42, "Hello")

result, err := db.Exec(ctx, "update posts set votes = votes + 1 where user_id = ?", 42)
if err != nil {
	return err
}

updated, err := result.RowsAffected()
```

<!-- Run statements that return nothing, such as `drop table`, with `Exec` too. To get the new row's ID back, check out [Returning inserted IDs](#returning-inserted-ids). -->
`drop table`처럼 아무것도 반환하지 않는 구문도 `Exec`으로 실행하세요. 새 행의 ID를 반환받으려면 [Returning inserted IDs](#returning-inserted-ids)을 살펴보세요.

<a name="binding-values"></a>
<!-- ### Binding values -->
### Binding values

<!-- Each `?` binds one value, in the order you pass them. A value may be a string, a number, a `bool`, a `time.Time`, a `[]byte`, or a pointer to one of those, and a `nil` pointer binds `NULL`: -->
각 `?`는 전달한 순서대로 값 하나를 바인딩합니다. 값은 문자열, 숫자, `bool`, `time.Time`, `[]byte` 또는 이들 중 하나를 가리키는 포인터일 수 있으며, `nil` 포인터는 `NULL`를 바인딩합니다:

```go
var nickname *string // nil, so the column becomes NULL

_, err := db.Exec(ctx, "update users set nickname = ?, updated_at = ? where id = ?", nickname, date.Now(ctx), 42)
```

<!-- Laravel writes every `time.Time` in UTC, whatever its location, and reads times back in UTC. -->
Laravel은 모든 `time.Time`를 시간대에 관계없이 UTC로 저장하고, 시간을 읽어 올 때도 UTC로 읽습니다.

<!-- Sometimes you need to match a column against a list, such as the users who have any of several roles. Wrap the slice in `db.In`, and it binds one value per item in place of its `?`: -->
여러 역할 중 하나라도 가진 사용자를 찾을 때처럼, 열을 목록과 대조해야 하는 경우가 있습니다. 슬라이스를 `db.In`로 감싸면 해당 `?` 자리에 항목당 하나의 값을 바인딩합니다:

```go
roles := []string{"admin", "editor"}

var users []models.User
err := db.Select(ctx, &users, "select * from users where role in (?)", db.In(roles))
```

<!-- An empty slice makes the query fail before it reaches the database, because `in ()` isn't valid SQL. When the list comes from input, check for an empty slice first. If you pass a slice without `db.In`, it binds as a single value, which most drivers refuse. -->
빈 슬라이스를 사용하면 `in ()`가 유효한 SQL이 아니므로 쿼리가 데이터베이스에 도달하기 전에 실패합니다. 목록이 입력에서 오는 경우 먼저 슬라이스가 비어 있는지 확인하세요. `db.In` 없이 슬라이스를 전달하면 단일 값으로 바인딩되며, 대부분의 드라이버는 이를 거부합니다.

<!-- When you import a list of users or send a batch of invitations, you may need to insert many rows at once. One `insert` per row means one round trip per row, so pass the rows with `db.Rows` after `values` instead. `db.Rows` writes one parenthesized row per item, holding the columns you name in that order. Each item is either a struct, whose fields map to columns as [Mapping rows to structs](#mapping-rows-to-structs) describes, or a `db.Values`: -->
사용자 목록을 가져오거나 초대장을 일괄 전송할 때 여러 행을 한 번에 삽입해야 할 수 있습니다. 행마다 `insert`를 하나씩 실행하면 행마다 한 번씩 왕복 통신이 발생하므로, 대신 `values` 뒤에 `db.Rows`로 행을 전달하세요. `db.Rows`는 항목마다 괄호로 묶인 행 하나를 작성하며, 지정한 열을 지정한 순서대로 담습니다. 각 항목은 [Mapping rows to structs](#mapping-rows-to-structs)에서 설명하는 방식으로 필드가 열에 매핑되는 구조체이거나 `db.Values`입니다:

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
각 행의 각 열은 매개변수 하나에 해당합니다. PostgreSQL과 MySQL은 문 하나에 매개변수 65,535개를 허용하고, SQLite는 32,766개를 허용하므로, 이보다 큰 슬라이스는 여러 번 호출하여 삽입하세요.

<a name="mapping-rows-to-structs"></a>
<!-- ### Mapping rows to structs -->
### Mapping rows to structs

<!-- Most queries read rows into your own structs. Laravel matches each field to the column with the field's name in snake case, so `CreatedAt` reads `created_at` and `UserID` reads `user_id`. A `db` tag names another column, and `db:"-"` skips the field. Give a column that may be `NULL` a pointer field, which is `nil` for `NULL`: -->
대부분의 쿼리는 행을 직접 정의한 구조체로 읽어 들입니다. Laravel은 각 필드를 해당 필드 이름의 스네이크 케이스에 해당하는 열과 연결하므로, `CreatedAt`는 `created_at`를 읽고 `UserID`는 `user_id`를 읽습니다. `db` 태그는 다른 열 이름을 지정하고, `db:"-"`는 해당 필드를 건너뜁니다. `NULL`일 수 있는 열에는 포인터 필드를 사용하세요. 이 필드는 `NULL`일 때 `nil`가 됩니다:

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
Go에서 단어 중간의 글자를 대문자로 표기하는 이름에 주의하세요. 태그에 `github_login`를 지정하지 않으면 `GitHubLogin`는 `git_hub_login`를 읽습니다. `db` 태그와 `json` 태그는 별개이므로, JSON으로 반환하는 구조체에는 둘 다 필요합니다.

<!-- Laravel skips a column that has no field. When a [model](models.md) or a [query builder](queries.md) query reads every column, a field without a column is an error, so a misspelled tag fails with `db: subscribers has no column git_hub_login for Subscriber.GitHubLogin`. Tag a field that isn't a column with `db:"-"`, as the example does for `Unread`. A `NULL` in a field that isn't a pointer is an error too. -->
Laravel은 대응하는 필드가 없는 컬럼을 건너뜁니다. [model](models.md) 또는 [query builder](queries.md) 쿼리가 모든 컬럼을 읽을 때 대응하는 컬럼이 없는 필드가 있으면 오류가 발생하므로, 태그에 오타가 있으면 `db: subscribers has no column git_hub_login for Subscriber.GitHubLogin` 오류로 실패합니다. 예제의 `Unread`처럼 컬럼이 아닌 필드에는 `db:"-"` 태그를 지정하세요. 포인터가 아닌 필드에 `NULL`이 있는 경우에도 오류가 발생합니다.

<!-- When several tables share columns, such as `created_at` and `updated_at`, you may put those fields in a struct of their own and embed it. The embedded struct's fields map to columns as if the outer struct declared them: -->
여러 테이블이 `created_at` 및 `updated_at` 같은 컬럼을 공유한다면, 해당 필드들을 별도의 구조체에 넣고 임베딩할 수 있습니다. 임베딩된 구조체의 필드는 바깥쪽 구조체에서 선언한 것처럼 컬럼에 매핑됩니다:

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
삽입 후에는 새 행을 보여 주는 페이지로 리디렉션하는 등의 작업을 위해 해당 행의 ID가 필요한 경우가 많습니다. 쿼리 빌더의 [`InsertGetID`](queries.md#inserts)는 모든 데이터베이스에서 이 ID를 반환합니다. 원시 SQL에서는 PostgreSQL, SQLite, MariaDB가 `returning` 절로 ID를 반환하며, `SelectOne`가 이를 읽습니다:

```go
var id int64
err := db.SelectOne(ctx, &id, "insert into posts (title) values (?) returning id", "Hello")
```

<!-- MySQL has no `returning` clause. Run the insert with `Exec`, and read the auto-increment ID with the `sql.Result`'s `LastInsertId` method, which works on MySQL, MariaDB, and SQLite: -->
MySQL에는 `returning` 절이 없습니다. `Exec`로 삽입을 실행하고, `sql.Result`의 `LastInsertId` 메서드로 자동 증가 ID를 읽으세요. 이 메서드는 MySQL, MariaDB, SQLite에서 작동합니다:

```go
result, err := db.Exec(ctx, "insert into posts (title) values (?)", "Hello")
if err != nil {
	return err
}

id, err := result.LastInsertId()
```

<!-- To get whole rows back from an insert, update, or delete, including the defaults and keys the database filled in, use the query builder's [returning writes](queries.md#returning-the-rows-a-write-changes). -->
삽입, 수정, 삭제 작업에서 데이터베이스가 채운 기본값과 키를 포함하여 행 전체를 반환받으려면 쿼리 빌더의 [returning writes](queries.md#returning-the-rows-a-write-changes)를 사용하세요.

<a name="json-columns-and-types-of-your-own"></a>
<!-- ### JSON columns and types of your own -->
### JSON columns and types of your own

<!-- Some data has a shape but no columns of its own, such as the steps a customer took before they hit a bug, or a user's notification preferences. Store it in a `json` column, and declare its field as a `db.JSON` of the Go type it holds: -->
고객이 버그를 만나기 전에 수행한 단계나 사용자의 알림 환경설정처럼, 구조는 있지만 자체 컬럼은 없는 데이터도 있습니다. 이러한 데이터는 `json` 컬럼에 저장하고, 필드를 해당 데이터가 담기는 Go 타입의 `db.JSON`로 선언하세요:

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
`db.JSON`는 표준 라이브러리의 `sql.Null`처럼 `V` 필드에 값을 담습니다. 쿼리는 `V`를 JSON으로 쓰고 컬럼을 다시 `V`로 디코딩하므로, 문자열이나 숫자를 바인딩하듯 `db.JSON`를 바인딩하고 행을 스캔한 뒤 `V`를 읽으면 됩니다:

```go
preferences := db.JSON[Preferences]{V: Preferences{Theme: "dark", Notifications: true}}

_, err := db.Exec(ctx, "update users set preferences = ? where id = ?", preferences, 42)

var user User
err = db.SelectOne(ctx, &user, "select * from users where id = ?", 42)

theme := user.Preferences.V.Theme
```

<!-- Declare a nullable column's field as a pointer, such as `*db.JSON[Preferences]`, which is `nil` for `NULL`. When you return the user as JSON, a `db.JSON` field encodes as the value it holds, such as `"roles": ["admin", "billing"]`, rather than as an object with a `V` key. -->
NULL을 허용하는 컬럼의 필드는 `*db.JSON[Preferences]` 같은 포인터로 선언하세요. 이 필드는 `NULL`일 때 `nil`이 됩니다. 사용자를 JSON으로 반환하면 `db.JSON` 필드는 `V` 키가 있는 객체 대신 `"roles": ["admin", "billing"]`처럼 자신이 담고 있는 값으로 인코딩됩니다.

<!-- To learn more about filtering by a key inside the document, such as every user whose theme is dark, check out the query builder's section on [JSON columns](queries.md#json-columns). -->
테마가 어두운 모든 사용자를 찾는 것처럼 문서 내부의 키로 필터링하는 방법을 자세히 알아보려면 쿼리 빌더의 [JSON columns](queries.md#json-columns) 섹션을 참고하세요.

<!-- Sometimes a value has a Go type of your own but lives in a plain column, such as a brand color stored as text like `#ff2d20`. Give the type a `Value` method, which returns what to write, and a `Scan` method, which reads the column back. These are the standard library's `driver.Valuer` and `sql.Scanner` interfaces: -->
`#ff2d20` 같은 텍스트로 저장된 브랜드 색상처럼, 값이 직접 정의한 Go 타입을 사용하면서 일반 컬럼에 저장되는 경우가 있습니다. 이 타입에 쓸 값을 반환하는 `Value` 메서드와 컬럼을 다시 읽어 오는 `Scan` 메서드를 구현하세요. 이들은 표준 라이브러리의 `driver.Valuer` 및 `sql.Scanner` 인터페이스입니다:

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
일부 드라이버는 텍스트 컬럼을 문자열로 반환하고 다른 드라이버는 바이트로 반환하므로, `Scan`은 문자열과 바이트를 모두 받습니다.

<a name="dates-times-and-decimals"></a>
<!-- ### Dates, times, and decimals -->
### Dates, times, and decimals

<!-- Dates and times read and write as `time.Time`, in UTC. -->
날짜와 시간은 UTC 기준으로 `time.Time` 타입으로 읽고 씁니다.

<!-- Money and other exact amounts, such as a price of `149.99`, can't be a `float64`, because floats round: `0.1 + 0.2` is `0.30000000000000004`. Store exact amounts in a `decimal` column, and read and write them as `numeric.Decimal`. For example, this function adds a shipping charge to an order's total: -->
`149.99`이라는 가격처럼 금액이나 그 밖의 정확한 수치는 `float64`로 표현할 수 없습니다. 부동소수점 수에는 반올림이 발생하기 때문입니다. `0.1 + 0.2`의 결과는 `0.30000000000000004`입니다. 정확한 수치는 `decimal` 컬럼에 저장하고 `numeric.Decimal` 타입으로 읽고 쓰세요. 예를 들어 다음 함수는 주문 총액에 배송비를 더합니다:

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
모든 자릿수를 유지하려면 소수를 부동소수점 수에서 파싱하지 말고, 반드시 `numeric.Parse`을 사용해 텍스트에서 파싱하세요. `Add`, `Sub`, `Mul`은 정확한 결과를 반환하며, `Div`와 `Round`는 지정한 자릿수로 반올림하되 정확히 절반인 경우 0에서 멀어지는 방향으로 반올림합니다. 소수를 비교할 때는 `==` 대신 `Cmp` 또는 `Equal`을 사용하세요. `==`는 `1.5`과 `1.50`처럼 같은 두 수치를 서로 다르다고 판단할 수 있기 때문입니다. 예제의 `Tip`처럼 NULL을 허용하는 컬럼에는 `*numeric.Decimal` 필드를 사용하세요.

<!-- A `Decimal` encodes to JSON as a string, such as `"149.99"`, so a JavaScript client keeps every digit. It decodes from a JSON string, a JSON number, or a form field. -->
`Decimal`은 `"149.99"`과 같은 문자열로 JSON에 인코딩되므로 JavaScript 클라이언트에서도 모든 자릿수가 유지됩니다. JSON 문자열, JSON 숫자 또는 폼 필드에서 디코딩할 수 있습니다.

<!-- When a form has a `Decimal` field, [validation](validation.md#sizes-and-numbers) treats the field as a number. `rule.Min(0)` and `rule.Max(100)` compare its value, and `rule.DecimalBetween(0, 2)` limits how many decimal places it may have. Text that isn't a number fails with "The price field must be a number." A JSON number reaches the form as a `float64`, which holds about 15 digits, so a client that sends larger amounts should send them as strings: -->
폼에 `Decimal` 필드가 있으면 [validation](validation.md#sizes-and-numbers)은 해당 필드를 숫자로 취급합니다. `rule.Min(0)`와 `rule.Max(100)`은 필드의 값을 비교하고, `rule.DecimalBetween(0, 2)`는 허용되는 소수 자릿수를 제한합니다. 숫자가 아닌 텍스트는 "price 필드는 숫자여야 합니다."라는 메시지와 함께 검증에 실패합니다. JSON 숫자는 약 15자리까지 담을 수 있는 `float64` 타입으로 폼에 전달되므로, 더 큰 수치를 보내는 클라이언트는 문자열로 보내야 합니다:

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
SQLite에는 정확한 십진수 타입이 없으며, `decimal` 열의 소수 부분을 약 15자리의 정밀도를 가진 부동 소수점 수로 저장합니다. 가격에는 충분하지만, SQLite에서 더 큰 십진수는 텍스트 열에 저장하세요.

<a name="handling-errors"></a>
<!-- ### Handling errors -->
### Handling errors

<!-- A query that fails returns a `*db.QueryError`. Its message includes the SQL but leaves out the bound values, so passwords and tokens stay out of your log. Pass the error to `web.Fail`, and Laravel responds with a `500` and reports the error. -->
쿼리가 실패하면 `*db.QueryError`를 반환합니다. 오류 메시지에는 SQL이 포함되지만 바인딩된 값은 제외되므로 비밀번호와 토큰이 로그에 남지 않습니다. 오류를 `web.Fail`에 전달하면 Laravel이 `500`로 응답하고 오류를 보고합니다.

<!-- Two kinds of failure usually need a different answer than a `500`, and `db` recognizes both on every database: -->
일반적으로 두 가지 유형의 실패에는 `500`와 다른 응답이 필요하며, `db`는 모든 데이터베이스에서 이 두 유형을 모두 인식합니다:

<!--
- When `SelectOne` finds no row, it returns a `*db.NotFoundError`. It responds with a `404`, so a handler that shows a record needs no check of its own. To handle a missing row yourself, check `errors.Is(err, sql.ErrNoRows)`, which matches it.
- When a write breaks a unique index, such as a second account with one email address, `db.IsUniqueViolation(err)` reports it.
-->
- `SelectOne`가 행을 찾지 못하면 `*db.NotFoundError`를 반환합니다. 이 오류는 `404`로 응답하므로 레코드를 표시하는 핸들러에서 별도로 확인할 필요가 없습니다. 행이 없는 경우를 직접 처리하려면 해당 오류와 일치하는 `errors.Is(err, sql.ErrNoRows)`를 확인하세요.
- 하나의 이메일 주소로 두 번째 계정을 만드는 경우처럼 쓰기 작업이 고유 인덱스를 위반하면 `db.IsUniqueViolation(err)`가 이를 알려 줍니다.

<!-- For example, this handler subscribes an email address to a newsletter. When the address is already subscribed, the handler shows the user a validation error instead of a `500`: -->
예를 들어, 이 핸들러는 이메일 주소를 뉴스레터 구독자로 등록합니다. 해당 주소가 이미 구독 중이면 핸들러는 `500` 대신 유효성 검사 오류를 사용자에게 표시합니다:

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
그 밖의 실패에 대해서는 `db.FailureOf(err)`가 유형을 반환합니다:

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
| 실패 | 일치 항목 |
| --- | --- |
| `db.UniqueViolation` | 고유 인덱스 또는 기본 키에 이미 있는 행 |
| `db.ForeignKeyViolation` | 외래 키와 일치하는 대상이 없는 행 또는 다른 행이 참조하는 행의 삭제 |
| `db.CheckViolation` | [check constraint](schema.md#check-constraints)이 거부하는 행 |
| `db.Deadlock`, `db.LockTimeout` | 데이터베이스가 취소한 트랜잭션 또는 잠금 대기를 포기한 명령문 |
| `db.ConnectionFailure`, `db.MissingDatabase` | 열 수 없는 연결 또는 존재하지 않는 데이터베이스 |
| `db.LostConnection` | 사용 중 끊어진 연결 또는 장애 조치 후 이제 쓰기를 거부하는 프라이머리 |
| `db.InvalidValue` | 열의 타입이 저장할 수 없는 값 |

<a name="transactions"></a>
<!-- ## Transactions -->
## Transactions

<!-- When you move money between two accounts, both updates must happen, or neither may. A transaction makes related writes succeed or fail together. `db.Transaction` runs a function in a transaction. It commits when the function returns `nil`, and rolls back when the function returns an error or panics. The function receives a context that's in the transaction, and every query you run with it joins the transaction: -->
두 계좌 간에 돈을 이체할 때는 두 업데이트가 모두 실행되거나 둘 다 실행되지 않아야 합니다. 트랜잭션은 관련 쓰기 작업이 함께 성공하거나 실패하도록 합니다. `db.Transaction`는 트랜잭션 안에서 함수를 실행합니다. 함수가 `nil`을 반환하면 커밋하고, 오류를 반환하거나 패닉이 발생하면 롤백합니다. 함수는 트랜잭션에 속한 컨텍스트를 전달받으며, 이 컨텍스트로 실행하는 모든 쿼리는 해당 트랜잭션에 참여합니다:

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
`Transaction`는 함수의 오류를 그대로 반환하므로, 내부의 `*db.NotFoundError`은 여전히 `404`로 응답하고, `errors.Is`도 직접 정의한 오류를 계속 식별합니다.

<!-- Everything that runs with the function's context joins the transaction. That includes raw queries, the [query builder](queries.md), [model](models.md) writes and their hooks, [factories](factories.md), and any function of yours that you pass the context to. -->
함수의 컨텍스트로 실행되는 모든 작업은 트랜잭션에 참여합니다. 여기에는 원시 쿼리, [query builder](queries.md), [model](models.md) 쓰기 작업과 해당 훅, [factories](factories.md), 그리고 컨텍스트를 전달하는 모든 사용자 정의 함수가 포함됩니다.

<!-- When a handler calls `accounts.Transfer` with `r`, the function runs a transaction of its own. When code that's already in a transaction calls `accounts.Transfer`, its `db.Transaction` call creates a savepoint inside the outer transaction instead. If the savepoint's function fails, only that function's writes roll back, and the outer transaction carries on. -->
핸들러가 `r`을 전달하여 `accounts.Transfer`를 호출하면, 이 함수는 자체 트랜잭션을 실행합니다. 이미 트랜잭션 안에서 실행 중인 코드가 `accounts.Transfer`를 호출하면, 이 함수의 `db.Transaction` 호출은 대신 외부 트랜잭션 안에 세이브포인트를 생성합니다. 세이브포인트의 함수가 실패하면 해당 함수의 쓰기 작업만 롤백되고, 외부 트랜잭션은 계속 진행됩니다.

<!-- A transaction runs one query at a time, so don't run queries with its context from several goroutines at once. On MySQL and MariaDB, keep statements that change a table, such as `create table`, out of transactions, because they commit the transaction as they run. -->
트랜잭션은 한 번에 하나의 쿼리를 실행하므로, 여러 고루틴에서 트랜잭션의 컨텍스트로 쿼리를 동시에 실행하지 마세요. MySQL과 MariaDB에서는 `create table`처럼 테이블을 변경하는 문을 트랜잭션 밖에서 실행하세요. 이러한 문은 실행되면서 트랜잭션을 커밋하기 때문입니다.

<a name="handling-deadlocks"></a>
<!-- ### Handling deadlocks -->
### Handling deadlocks

<!-- Busy applications sometimes see two transactions deadlock, and the database cancels one of them. `TransactionWithAttempts` runs the whole function again when that happens, up to the number of attempts you give it, counting the first. It also retries when a transaction gives up waiting for a lock: -->
부하가 높은 애플리케이션에서는 때때로 두 트랜잭션 사이에 교착 상태가 발생하며, 데이터베이스는 그중 하나를 취소합니다. 이런 일이 발생하면 `TransactionWithAttempts`는 첫 번째 시도를 포함하여 지정한 시도 횟수까지 함수 전체를 다시 실행합니다. 트랜잭션이 잠금 대기를 포기할 때도 재시도합니다:

```go
err := db.TransactionWithAttempts(ctx, 3, func(ctx context.Context) error {
	_, err := db.Exec(ctx, "update accounts set balance = balance + ? where id = ?", 25, 42)

	return err
})
```

<!-- Other errors, such as a unique violation, don't retry. Keep work that can't run twice, such as sending an email, out of the function, or hold it until the commit with [`AfterCommit`](#after-commit-work). -->
고유성 제약 조건 위반과 같은 다른 오류는 재시도하지 않습니다. 이메일 전송처럼 두 번 실행해서는 안 되는 작업은 함수 밖에서 처리하거나, [`AfterCommit`](#after-commit-work)를 사용하여 커밋할 때까지 미루세요.

<a name="managing-a-transaction-yourself"></a>
<!-- ### Managing a transaction yourself -->
### Managing a transaction yourself

<!-- `Transaction` commits and rolls back for you, and it's the right choice for most code. When you need to decide yourself when to commit, call `Begin` on the `*db.DB` that `db.From` returns. Then call `Commit` or `Rollback` on the transaction that `Begin` returns. Rolling back a transaction that has already committed does nothing, so defer `Rollback` right after `Begin`. Any early return then rolls the transaction back: -->
`Transaction`는 커밋과 롤백을 대신 처리하며, 대부분의 코드에 적합한 선택입니다. 커밋 시점을 직접 결정해야 할 때는 `db.From`가 반환하는 `*db.DB`에서 `Begin`을 호출하세요. 그런 다음 `Begin`이 반환하는 트랜잭션에서 `Commit` 또는 `Rollback`을 호출하세요. 이미 커밋된 트랜잭션을 롤백해도 아무 일도 일어나지 않으므로, `Begin` 직후에 `Rollback`을 defer로 등록하세요. 그러면 중간에 반환하는 모든 경우에 트랜잭션이 롤백됩니다:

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
트랜잭션에서 `Begin`을 호출하면 세이브포인트가 생성되며, 해당 세이브포인트의 `Rollback`은 세이브포인트가 시작된 이후의 쓰기만 되돌립니다. 쿼리 빌더와 모델을 트랜잭션 안에서 실행하려면 `tx.Context(ctx)`을 전달하세요. 이는 쿼리가 `tx`에서 실행되는 컨텍스트의 복사본을 반환합니다.

<a name="after-commit-work"></a>
<!-- ### Work after the commit -->
### Work after the commit

<!-- Some work should happen only once a transaction's writes are saved, such as emailing a receipt for an order. If the transaction rolled back after the email went out, the customer would have a receipt for an order that doesn't exist. `AfterCommit` holds a function until the transaction commits, and a rollback discards it: -->
주문 영수증을 이메일로 보내는 것처럼, 일부 작업은 트랜잭션의 쓰기가 저장된 후에만 수행해야 합니다. 이메일을 보낸 후 트랜잭션이 롤백되면 고객은 존재하지 않는 주문의 영수증을 받게 됩니다. `AfterCommit`은 트랜잭션이 커밋될 때까지 함수 실행을 보류하며, 롤백되면 해당 함수를 폐기합니다:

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
트랜잭션 밖에서는 `AfterCommit`이 함수를 즉시 실행하므로, `PlaceOrder`은 호출자가 트랜잭션 안에 있는지와 관계없이 영수증을 보냅니다. 세이브포인트 안에서는 가장 바깥쪽 트랜잭션이 커밋될 때까지 함수가 대기합니다.

<!-- If a held function fails, the data is already committed, so there's nothing for the caller to undo or retry. `Transaction` [reports](errors.md#reporting-and-carrying-on) the error to your report hook as a `*db.AfterCommitError` and returns `nil`, and the held functions after the failed one don't run. In a test, check the report with `AssertReported`. -->
실행이 보류된 함수가 실패해도 데이터는 이미 커밋된 상태이므로, 호출자가 되돌리거나 재시도할 것은 없습니다. `Transaction`은 오류를 `*db.AfterCommitError` 형태로 보고 훅에 [reports](errors.md#reporting-and-carrying-on)하고 `nil`을 반환하며, 실패한 함수 뒤에 있는 실행이 보류된 함수들은 실행되지 않습니다. 테스트에서는 `AssertReported`로 보고 내용을 확인하세요.

<!-- You won't need `AfterCommit` for [events](events.md#database-transactions) and [jobs](queues.md#jobs-and-database-transactions). When you dispatch an event or a job with a context that's in a transaction, Laravel holds it until the commit. -->
[events](events.md#database-transactions)와 [jobs](queues.md#jobs-and-database-transactions)에는 `AfterCommit`이 필요하지 않습니다. 트랜잭션 안에 있는 컨텍스트로 이벤트나 작업을 디스패치하면 Laravel은 커밋될 때까지 이를 보류합니다.

<a name="work-outside-the-transaction"></a>
<!-- ### Work outside the transaction -->
### Work outside the transaction

<!-- Some writes must stay even when the transaction rolls back, such as a record of a failed payment attempt. `db.Outside` returns a copy of the context whose queries run outside the transaction, on the connection it began on: -->
실패한 결제 시도 기록처럼, 일부 쓰기는 트랜잭션이 롤백되어도 유지되어야 합니다. `db.Outside`은 쿼리가 트랜잭션 밖에서, 해당 트랜잭션이 시작된 연결을 통해 실행되는 컨텍스트의 복사본을 반환합니다:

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
SQLite에서는 한 번에 하나의 트랜잭션만 쓰기를 수행할 수 있으며, 트랜잭션은 시작되는 순간부터 해당 잠금을 유지합니다. 트랜잭션 함수 안에서 `db.Outside`을 사용해 쓰기를 수행하면 해당 잠금이 해제되기를 기다리다가 5초 후에 실패합니다. SQLite에서는 이러한 쓰기를 `Transaction`이 시작되기 전이나 반환된 후에 수행하세요.

<!-- Work that outlives the transaction never runs in it. [`r.Background`](context.md#background-work) work, functions that `AfterCommit` holds, and queued jobs all run outside their caller's transaction. A goroutine that you start yourself gets no such treatment. If the goroutine queries with the function's context after `Transaction` returns, its queries fail with `db.ErrTransactionEnded`, so give the goroutine `db.Outside(ctx)` instead. -->
트랜잭션이 끝난 뒤에도 계속되는 작업은 해당 트랜잭션 안에서 실행되지 않습니다. [`r.Background`](context.md#background-work) 작업, `AfterCommit`이 실행을 보류한 함수, 큐에 들어간 작업은 모두 호출자의 트랜잭션 밖에서 실행됩니다. 직접 시작한 고루틴에는 이러한 처리가 적용되지 않습니다. `Transaction`이 반환된 후 고루틴이 함수의 컨텍스트로 쿼리를 실행하면 `db.ErrTransactionEnded` 오류로 실패하므로, 고루틴에는 대신 `db.Outside(ctx)`을 전달하세요.

<a name="using-more-than-one-database"></a>
<!-- ## Using more than one database -->
## Using more than one database

<!-- Some applications read from a second database, such as a reporting database that another system fills. Give each extra database a named connection in `config.Database.Connections`, in your options' [`configure` function](configuration.md#changing-laravels-configuration), which Laravel runs for your application and its tests. Read each connection's URL from a variable of your choosing: -->
일부 애플리케이션은 다른 시스템이 데이터를 채우는 보고용 데이터베이스와 같은 두 번째 데이터베이스에서 데이터를 읽습니다. 옵션의 [`configure` function](configuration.md#changing-laravels-configuration) 내 `config.Database.Connections`에서 각 추가 데이터베이스에 이름이 있는 연결을 지정하세요. Laravel은 애플리케이션과 해당 테스트를 위해 이를 실행합니다. 각 연결의 URL은 원하는 변수에서 읽어 오세요:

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
이름이 있는 연결은 `Options.Drivers`의 드라이버를 사용하므로 각 URL의 스킴에 맞는 드라이버를 나열하세요. 기본 데이터베이스와 마찬가지로 이름이 있는 연결도 첫 쿼리가 실행될 때까지 연결하지 않습니다. 컴퓨터에 변수가 설정되어 있지 않은 경우처럼 연결의 URL이 비어 있으면 각 쿼리는 이를 알리는 오류와 함께 실패합니다.

<!-- To run queries on a named connection, pass a context and the connection's name to `db.Connection`. It returns a copy of the context whose queries run on that connection. Raw SQL, the [query builder](queries.md), [models](models.md), and transactions all run on the named connection when you give them that context: -->
이름이 있는 연결에서 쿼리를 실행하려면 컨텍스트와 연결 이름을 `db.Connection`에 전달하세요. 해당 연결에서 쿼리를 실행하는 컨텍스트의 복사본을 반환합니다. 원시 SQL, [query builder](queries.md), [models](models.md) 및 트랜잭션에 이 컨텍스트를 전달하면 모두 해당 이름의 연결에서 실행됩니다:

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
`db.Connection`는 명령이나 작업의 컨텍스트처럼 애플리케이션을 포함하는 모든 컨텍스트를 받습니다. `config.Database.Connections`에 없는 이름을 사용하면 등록된 이름들과 함께 패닉이 발생합니다. 이름의 오타는 요청이 아닌 코드의 실수이기 때문입니다.

<!-- To run your [migrations](migrations.md#choosing-a-connection) on a named connection, pass the connection's name to `migrate --database`. -->
이름이 있는 연결에서 [migrations](migrations.md#choosing-a-connection)을 실행하려면 연결 이름을 `migrate --database`에 전달하세요.

<!-- [`laraveltest.RefreshDatabase`](#testing) gives a test a transaction on the default database only. Point each named connection at a separate database while your tests run, so a test can't write to the database you develop with. -->
[`laraveltest.RefreshDatabase`](#testing)는 기본 데이터베이스의 트랜잭션만 테스트에 제공합니다. 테스트가 개발에 사용하는 데이터베이스에 데이터를 쓸 수 없도록 테스트가 실행되는 동안 이름이 있는 각 연결이 별도의 데이터베이스를 가리키게 하세요.

<a name="opening-databases-at-runtime"></a>
<!-- ### Opening databases at runtime -->
### Opening databases at runtime

<!-- Some applications keep each customer in a database of its own, and store each customer's database URL in a table rather than in configuration. Open such a database with `db.Open`, which takes the URL and the drivers to choose from. A `*db.DB`'s `Context` method returns a copy of a context whose queries run on it, so raw SQL, the query builder, models, and transactions all run on the customer's database: -->
일부 애플리케이션은 고객마다 별도의 데이터베이스에 데이터를 보관하고 각 고객의 데이터베이스 URL을 설정 대신 테이블에 저장합니다. 이러한 데이터베이스는 URL과 선택할 드라이버들을 받는 `db.Open`로 여세요. `*db.DB`의 `Context` 메서드는 해당 데이터베이스에서 쿼리를 실행하는 컨텍스트의 복사본을 반환하므로 원시 SQL, 쿼리 빌더, 모델 및 트랜잭션이 모두 고객의 데이터베이스에서 실행됩니다:

```go
conn, err := db.Open(db.Config{URL: databaseURL, MaxConnections: 5}, postgres.Driver)
if err != nil {
	return err
}

ctx = conn.Context(ctx)
invoices, err := db.Table("invoices").Where("paid", "=", false).Count(ctx)
```

<!-- A `*db.DB` is a pool of connections, and `db.Open` doesn't connect until the first query. Open each customer's database once, such as in a map that one of your [services](structure.md#the-services-directory) keeps behind a mutex, and reuse it. Opening one for each request would leave its connections open. -->
`*db.DB`는 연결 풀이고, `db.Open`는 첫 쿼리가 실행될 때까지 연결하지 않습니다. 각 고객의 데이터베이스는 한 번만 열어 재사용하세요. 예를 들어 [services](structure.md#the-services-directory) 중 하나가 뮤텍스로 보호하며 유지하는 맵에 보관할 수 있습니다. 요청마다 새로 열면 해당 연결들이 열린 상태로 남게 됩니다.

<a name="read-and-write-connections"></a>
<!-- ## Read and write connections -->
## Read and write connections

<!-- As your traffic grows, you may want to send `select` statements to read replicas and every write to your primary database. List the replicas' hosts in `DB_READ_HOSTS`: -->
트래픽이 늘어나면 `select` 문은 읽기 복제본으로 보내고 모든 쓰기는 기본 데이터베이스로 보내고 싶을 수 있습니다. `DB_READ_HOSTS`에 복제본의 호스트를 나열하세요:

```ini
DATABASE_URL=postgres://app:secret@primary.internal/app
DB_READ_HOSTS=replica-1.internal,replica-2.internal:5433
DB_STICKY=true
```

<!-- Each replica connects with `DATABASE_URL`'s credentials, database, and options, and changes only the host. Laravel picks a replica at random for each select. For a named connection, set the `ReadHosts` and `Sticky` fields of its `config.Connection` instead. -->
각 복제본은 `DATABASE_URL`의 자격 증명, 데이터베이스, 옵션을 사용해 연결하며, 호스트만 변경합니다. Laravel은 각 select마다 복제본을 무작위로 선택합니다. 이름이 지정된 연결의 경우에는 해당 연결의 `config.Connection`에서 `ReadHosts` 및 `Sticky` 필드를 설정하세요.

<!-- A select outside a transaction reads from a replica, unless it locks rows with `LockForUpdate` or `SharedLock`. Every other statement, and every query in a transaction, uses the primary. Raw queries, the query builder, and models all follow these rules, so your handlers don't change. -->
트랜잭션 외부의 select는 `LockForUpdate` 또는 `SharedLock`으로 행을 잠그지 않는 한 복제본에서 읽습니다. 그 외의 모든 문과 트랜잭션 내의 모든 쿼리는 기본 데이터베이스를 사용합니다. 원시 쿼리, 쿼리 빌더, 모델 모두 이 규칙을 따르므로 핸들러를 변경할 필요가 없습니다.

<!-- Replicas can lag a moment behind the primary, so a page that saves a form and then reads the row back might not find the row yet. With `DB_STICKY` set to `true`, once a request, console command, or queued job writes to a connection, its later reads on that connection use the primary, so it always sees its own writes. To run a single query on the primary, such as one that reads a row another request wrote a moment ago, run the query on the connection's `Writer`: -->
복제본은 기본 데이터베이스보다 잠시 지연될 수 있으므로, 폼을 저장한 뒤 해당 행을 다시 읽는 페이지에서는 아직 그 행을 찾지 못할 수 있습니다. `DB_STICKY`를 `true`로 설정하면 요청, 콘솔 명령 또는 대기열 작업이 연결에 쓰기를 수행한 이후 해당 연결에서 읽을 때는 기본 데이터베이스를 사용하므로, 항상 자신이 쓴 내용을 읽을 수 있습니다. 다른 요청이 조금 전에 쓴 행을 읽는 쿼리처럼 단일 쿼리를 기본 데이터베이스에서 실행하려면 연결의 `Writer`에서 쿼리를 실행하세요:

```go
var post models.Post
err := db.Table("posts").On(db.From(r).Writer()).Find(r, &post, id)
```

<!-- To send every read to the primary for the rest of the request, call `db.ReadFromWriter` with the request: -->
요청의 남은 처리 동안 모든 읽기를 기본 데이터베이스로 보내려면 요청을 인수로 전달하여 `db.ReadFromWriter`를 호출하세요:

```go
db.ReadFromWriter(r)
```

<a name="queries-outside-a-request"></a>
<!-- ## Queries outside a request -->
## Queries outside a request

<!-- Console commands, queued jobs, and listeners receive a context that carries the application, so they run queries the way handlers do. A program of your own with its own `main`, such as one that your server's cron runs each morning, has no such context. Build the application with `laravel.New`, and `app.Context` returns a context that carries it: -->
콘솔 명령, 대기열 작업, 리스너는 애플리케이션을 담고 있는 컨텍스트를 받으므로 핸들러와 같은 방식으로 쿼리를 실행합니다. 서버의 cron이 매일 아침 실행하는 프로그램처럼 자체 `main`가 있는 별도 프로그램에는 이러한 컨텍스트가 없습니다. `laravel.New`로 애플리케이션을 생성하면 `app.Context`가 해당 애플리케이션을 담고 있는 컨텍스트를 반환합니다:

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
`laravel.New`는 `.env` 파일을 읽고 풀을 열며, `app.Close`는 풀을 닫습니다. 이런 종류의 작업은 대부분 대신 [console command](console.md)를 작성하세요. `go run . orders:pending`와 같은 명령은 애플리케이션을 담고 있는 컨텍스트를 받으므로 자체 `main`가 필요하지 않습니다.

<a name="logging-queries"></a>
<!-- ## Logging queries -->
## Logging queries

<!-- To see each query your application runs, set `LOG_LEVEL` to `debug`: -->
애플리케이션이 실행하는 각 쿼리를 확인하려면 `LOG_LEVEL`를 `debug`로 설정하세요:

```ini
LOG_LEVEL=debug
```

<!-- Laravel then [logs](logging.md) each query with its SQL and how long it took. The log line leaves out the bound values, so passwords and tokens stay out of your log. A query that a handler runs carries the request's ID, so you can find every query that one request made: -->
그러면 Laravel은 각 쿼리의 SQL과 소요 시간을 [logs](logging.md)합니다. 로그 행에는 바인딩된 값이 포함되지 않으므로 비밀번호와 토큰이 로그에 남지 않습니다. 핸들러가 실행하는 쿼리에는 요청 ID가 포함되므로 하나의 요청에서 실행한 모든 쿼리를 찾을 수 있습니다:

```text
time=2026-11-10T14:03:27.512Z level=DEBUG msg=query sql="select * from users where id = $1" duration_ms=0.42 dialect=postgres request_id=6f1c0a9d2b3e4f5a8c7d9e0f1a2b3c4d
```

<a name="listening-for-queries"></a>
<!-- ## Listening for queries -->
## Listening for queries

<!-- To act on each query your application runs, such as to report the slow ones to your error tracker, give your options a `QueryListener`. Laravel calls the listener after each query that succeeds, on every connection, including the commits and savepoints of [transactions](#transactions). The listener receives the context that ran the query, and a `db.ExecutedQuery` with the query's SQL and duration: -->
애플리케이션이 실행하는 각 쿼리에 대해 작업을 수행하려면, 예를 들어 느린 쿼리를 오류 추적 도구에 보고하려면 옵션에 `QueryListener`를 지정하세요. Laravel은 모든 연결에서 쿼리가 성공할 때마다 리스너를 호출하며, 여기에는 [transactions](#transactions)의 커밋과 세이브포인트도 포함됩니다. 리스너는 쿼리를 실행한 컨텍스트와 쿼리의 SQL 및 소요 시간이 담긴 `db.ExecutedQuery`를 받습니다:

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
리스너에는 플레이스홀더가 포함된 SQL이 전달되지만 바인딩된 값은 전달되지 않으므로 비밀번호와 토큰이 리스너가 기록하는 로그에 남지 않습니다. `q.Connection`는 쿼리를 실행한 연결의 이름을 나타내며, 예를 들어 `default` 또는 `reporting`입니다. 리스너는 쿼리가 반환되기 전에 실행되므로 빠르게 처리되도록 하세요. `db.Open`로 직접 여는 연결의 경우 해당 `db.Config`의 `Listener` 필드를 설정하세요.

<a name="using-databasesql-directly"></a>
<!-- ## Using database/sql directly -->
## Using database/sql directly

<!-- When you need something Laravel doesn't wrap, use `database/sql`'s own methods. A `*db.DB` has `ExecContext`, `QueryContext`, `QueryRowContext`, and `PrepareContext`, so you may pass it to a library that calls those methods, such as the code that [sqlc](https://sqlc.dev) generates. `db.From` returns the context's `*db.DB`. Inside `db.Transaction`, that `*db.DB` is the transaction, so the library's queries join the transaction: -->
Laravel이 래핑하지 않는 기능이 필요하면 `database/sql` 자체 메서드를 사용하세요. `*db.DB`에는 `ExecContext`, `QueryContext`, `QueryRowContext`, `PrepareContext`가 있으므로 [sqlc](https://sqlc.dev)가 생성하는 코드처럼 이러한 메서드를 호출하는 라이브러리에 전달할 수 있습니다. `db.From`는 컨텍스트의 `*db.DB`를 반환합니다. `db.Transaction` 내부에서는 해당 `*db.DB`가 트랜잭션이므로 라이브러리의 쿼리가 트랜잭션에 참여합니다:

```go
// sqlc generated the queries package from your SQL.
post, err := queries.New(db.From(r)).FindPost(r, id)
```

<!-- These methods send the SQL to the driver as written, so a query uses the driver's own placeholders: `$1` on PostgreSQL, and `?` on MySQL and SQLite. A missing row is `sql.ErrNoRows`, which isn't a `*db.NotFoundError`, so check for it with `errors.Is` and answer with `web.Abort(http.StatusNotFound)` when that's what you want. -->
이 메서드들은 SQL을 작성된 그대로 드라이버에 전달하므로 쿼리는 드라이버 고유의 플레이스홀더를 사용합니다. PostgreSQL에서는 `$1`를, MySQL과 SQLite에서는 `?`를 사용합니다. 행이 없으면 `sql.ErrNoRows`가 반환되며, 이는 `*db.NotFoundError`가 아니므로 `errors.Is`로 확인하고 원하는 동작이 그것이라면 `web.Abort(http.StatusNotFound)`로 응답하세요.

<!-- If a library needs a `*sql.DB`, the `Pool` method returns the underlying one. Queries on that `*sql.DB` never join a transaction, even when you call `Pool` on a transaction. -->
라이브러리에 `*sql.DB`가 필요하면 `Pool` 메서드로 내부의 해당 객체를 반환받을 수 있습니다. 해당 `*sql.DB`에서 실행하는 쿼리는 트랜잭션에서 `Pool`를 호출하더라도 절대 트랜잭션에 참여하지 않습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests that touch the database need a database of their own, so a test run can't change the rows you develop with. In new applications, `tests.New` in `tests/tests.go` passes [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database). Each test then gets a database beside yours, such as `laravel_test_1`, that your [migrations](migrations.md) built. Laravel runs each test in a transaction and rolls the transaction back when the test ends. The test's requests and `client.Context()` run in that transaction: -->
데이터베이스에 접근하는 테스트에는 별도의 데이터베이스가 필요합니다. 그래야 테스트 실행으로 개발에 사용하는 행이 변경되지 않습니다. 새 애플리케이션에서는 `tests/tests.go`의 `tests.New`가 [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database)를 전달합니다. 그러면 각 테스트에는 [migrations](migrations.md)가 구축한 `laravel_test_1` 같은 데이터베이스가 기존 데이터베이스와 별도로 제공됩니다. Laravel은 각 테스트를 트랜잭션에서 실행하고 테스트가 끝나면 트랜잭션을 롤백합니다. 테스트의 요청과 `client.Context()`는 해당 트랜잭션에서 실행됩니다:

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
테스트에서 데이터베이스를 시딩하고 행을 검증하는 방법에 대해 자세히 알아보려면 테스트 가이드의 [testing the database](testing.md#testing-the-database) 섹션을 확인하세요.
