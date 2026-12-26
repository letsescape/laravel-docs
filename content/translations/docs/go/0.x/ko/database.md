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

<!--
| Package | Driver | Databases |
| --- | --- | --- |
| `db/postgres` | `postgres.Driver` | PostgreSQL |
| `db/mysql` | `mysql.Driver` | MySQL and MariaDB |
| `db/sqlite` | `sqlite.Driver` | SQLite |
-->
| 패키지 | 드라이버 | 데이터베이스 |
| --- | --- | --- |
| `db/postgres` | `postgres.Driver` | 포스트그레SQL |
| `db/mysql` | `mysql.Driver` | MySQL 및 MariaDB |
| `db/sqlite` | `sqlite.Driver` | 에스큐라이트 |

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

<!-- The path is relative to your application's [base path](configuration.md#the-base-path), and a URL like `sqlite:///var/data/app.sqlite` holds an absolute path. Laravel creates the file on first use, provided its directory already exists, and turns on foreign key constraints so SQLite enforces them as the other databases do. -->
경로는 애플리케이션의 [base path](configuration.md#the-base-path)을 기준으로 한 상대 경로이며, `sqlite:///var/data/app.sqlite`과 같은 URL은 절대 경로를 포함합니다. Laravel은 디렉터리가 이미 존재하는 경우 처음 사용할 때 파일을 생성하고, SQLite가 다른 데이터베이스처럼 외래 키 제약 조건을 적용하도록 해당 제약 조건을 활성화합니다.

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
			URL:            env.String("REPORTING_DATABASE_URL"),
			MaxConnections: 20,
		},
	}
}
```

<!-- A named connection uses the drivers in `Options.Drivers`, so list the driver for each URL's scheme. If a connection's URL is empty (for example, when the variable isn't set on your machine), each query on the connection fails with an error that says so. -->
이름이 지정된 연결은 `Options.Drivers`의 드라이버를 사용하므로 각 URL의 스킴에 해당하는 드라이버를 나열하세요. 연결의 URL이 비어 있으면(예를 들어, 컴퓨터에 변수가 설정되어 있지 않은 경우) 해당 연결에서 실행하는 모든 쿼리는 이를 알리는 오류와 함께 실패합니다.

<!-- Once your application defines named connections, `DB_CONNECTION` may make one of them the default database in place of `DATABASE_URL` to switch between a local SQLite file and PostgreSQL: -->
애플리케이션에서 이름이 지정된 연결을 정의하면, `DB_CONNECTION`을 통해 `DATABASE_URL` 대신 그중 하나를 기본 데이터베이스로 지정하여 로컬 SQLite 파일과 PostgreSQL 간에 전환할 수 있습니다:

```ini
DB_CONNECTION=sqlite
```

<!-- By default, each connection keeps a pool of up to 10 open connections. Under heavy concurrency, you may raise the default connection's pool size with `DB_MAX_CONNECTIONS`, keeping the combined total across every copy of your application below your database server's connection limit: -->
기본적으로 각 연결은 열린 연결을 최대 10개 유지하는 풀을 사용합니다. 동시 처리량이 많으면 `DB_MAX_CONNECTIONS`로 기본 연결의 풀 크기를 늘릴 수 있습니다. 모든 애플리케이션 인스턴스의 합계가 데이터베이스 서버의 연결 한도를 넘지 않도록 하세요.

```ini
DB_MAX_CONNECTIONS=25
```

<!-- For named connections, set the `MaxConnections` field of `config.Connection`, as `reporting` does above. Laravel opens connections lazily on the first query, so an unreachable database does not prevent your application from starting. -->
이름이 지정된 연결의 경우, 위의 `reporting`처럼 `config.Connection`의 `MaxConnections` 필드를 설정하세요. Laravel은 첫 번째 쿼리에서 연결을 지연 방식으로 열므로, 데이터베이스에 연결할 수 없어도 애플리케이션을 시작할 수 있습니다.

<!-- If every new pooled connection needs session settings (like a PostgreSQL `search_path` or a SQLite `PRAGMA`), list those statements in `Init` on `cfg.Database.Init` or a named `config.Connection`: -->
풀에 새로 추가되는 모든 연결에 세션 설정(PostgreSQL의 `search_path` 또는 SQLite의 `PRAGMA` 등)이 필요하다면, `cfg.Database.Init` 또는 이름이 지정된 `config.Connection`의 `Init`에 해당 구문을 나열하세요:

```go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Database.Init = []string{"set search_path to app, public"}
}
```

<!-- Don't use `Init` for session settings behind a transaction-mode pooler (such as PgBouncer, Neon, or Laravel Cloud Serverless Postgres), because pooled connections are shared across transactions. Configure the setting on the database role instead (`alter role app set search_path to app, public`), or connect using the direct URL. -->
트랜잭션 모드 풀러(PgBouncer, Neon 또는 Laravel Cloud Serverless Postgres 등) 뒤에서는 세션 설정에 `Init`을 사용하지 마세요. 풀링된 연결은 트랜잭션 간에 공유되기 때문입니다. 대신 데이터베이스 역할에 설정을 구성하거나(`alter role app set search_path to app, public`) 직접 URL을 사용해 연결하세요.

<!-- To run a query on a named connection, see [Using more than one database](#using-more-than-one-database). -->
이름이 지정된 연결에서 쿼리를 실행하려면 [Using more than one database](#using-more-than-one-database)을 참조하세요.

<!--
> [!NOTE]
> Tests ignore `DB_CONNECTION`, because [`RefreshDatabase`](#testing) names its test database after `DATABASE_URL`. To run your tests on another database, set `DATABASE_URL` for that run (for example, `DATABASE_URL=mysql://root@127.0.0.1/laravel go test ./...`).
-->
> [!NOTE]
> [`RefreshDatabase`](#testing)이 `DATABASE_URL`을 기준으로 테스트 데이터베이스의 이름을 지정하므로, 테스트는 `DB_CONNECTION`을 무시합니다. 다른 데이터베이스에서 테스트를 실행하려면 해당 실행에 대해 `DATABASE_URL`을 설정하세요(예: `DATABASE_URL=mysql://root@127.0.0.1/laravel go test ./...`).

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
		URL:           env.String("LEGACY_DATABASE_URL"),
		TimePrecision: time.Second,
	},
}
```

<!-- When customizing a column with `.Precision(n)` in a migration, give it at least the connection's precision. A column with less precision than its connection causes the database to round incoming values instead of truncating them, while a column with higher precision still only receives values truncated to the connection's precision. -->
마이그레이션에서 `.Precision(n)`으로 컬럼을 설정할 때는 최소한 연결과 같은 정밀도를 지정하세요. 컬럼 정밀도가 연결보다 낮으면 데이터베이스가 입력값을 버리는 대신 반올림합니다. 더 높은 정밀도의 컬럼도 연결 정밀도로 잘린 값만 받습니다.

<!--
> [!NOTE]
> If you change `DB_TIME_PRECISION` in an application that has already run migrations, write a new migration to update your existing time columns with `.Precision(n).Change()`.
-->
> [!NOTE]
> 이미 마이그레이션을 실행한 애플리케이션에서 `DB_TIME_PRECISION`을 변경하는 경우, `.Precision(n).Change()`을 사용해 기존 시간 열을 업데이트하는 새 마이그레이션을 작성하세요.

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

<!-- PostgreSQL takes the same parameters as its `psql` tool, such as `sslmode` and `connect_timeout`. MySQL and MariaDB take the [options of Go's MySQL driver](https://github.com/go-sql-driver/mysql#parameters), including `tls` and `timeout`. If your password contains characters like `@`, `/`, or `:`, percent-encode it in the URL, so `p@ss` becomes `p%40ss`. -->
PostgreSQL은 `psql` 도구와 동일한 매개변수(예: `sslmode` 및 `connect_timeout`)를 받습니다. MySQL과 MariaDB는 `tls` 및 `timeout`을 포함한 [options of Go's MySQL driver](https://github.com/go-sql-driver/mysql#parameters)을 받습니다. 비밀번호에 `@`, `/` 또는 `:` 같은 문자가 포함되어 있다면 URL에서 퍼센트 인코딩하세요. 그러면 `p@ss`은 `p%40ss`이 됩니다.

<a name="short-lived-passwords"></a>
<!-- ### Short-lived passwords -->
### Short-lived passwords

<!-- Some databases log in with a password that expires, such as an [IAM authentication token](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.IAMDBAuth.html) for Amazon RDS or Aurora, which is valid for 15 minutes, or a password that a secrets manager rotates. Instead of putting the password in `DATABASE_URL`, set `Password` on `cfg.Database` or a named `config.Connection` in your `configure` function. The pool calls it each time it opens a new physical connection, with the caller's context and the host, port, and user that connection logs in to: -->
일부 데이터베이스는 Amazon RDS 또는 Aurora에서 사용하는 15분 동안 유효한 [IAM authentication token](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.IAMDBAuth.html)이나 시크릿 관리자가 주기적으로 교체하는 비밀번호처럼 만료되는 비밀번호로 로그인합니다. 비밀번호를 `DATABASE_URL`에 넣는 대신, `configure` 함수에서 `cfg.Database` 또는 이름이 지정된 `config.Connection`에 `Password`을 설정합니다. 풀은 새 물리적 연결을 열 때마다 호출자의 컨텍스트와 해당 연결이 로그인하는 호스트, 포트, 사용자를 전달하여 이를 호출합니다:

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
콜백은 연결이 열릴 때만 실행되므로, 로그인한 연결은 비밀번호가 만료된 후에도 계속 작동합니다. 콜백은 호출자의 컨텍스트를 전달받으므로 취소와 데드라인에 따라 응답이 지연되는 프로바이더가 중단됩니다. 콜백이 오류를 반환하면 해당 오류를 감싼 `db.ErrPassword`와 함께 쿼리가 실패합니다. 각 쓰기 호스트와 읽기 복제본 호스트는 각각 별도의 `config.PasswordRequest`를 전달받으므로, 한 호스트용으로 서명된 토큰이 다른 호스트에 재사용되는 일은 없습니다. 스키마 덤프와 로드 시에도 콜백의 비밀번호가 `pg_dump`, `psql`, `mysqldump`, `mysql`에 전달됩니다. SQLite 연결은 비밀번호로 로그인하지 않으며 `Password` 콜백을 허용하지 않습니다.

<!-- For RDS and Aurora IAM authentication, sign tokens inside the callback (for example with the AWS SDK's `auth.BuildAuthToken`), leave the password out of `DATABASE_URL`, and require TLS: -->
RDS 및 Aurora IAM 인증의 경우 콜백 내부에서 토큰에 서명하고(예를 들어 AWS SDK의 `auth.BuildAuthToken` 사용), `DATABASE_URL`에 비밀번호를 넣지 않으며, TLS를 필수로 설정합니다:

```ini
DATABASE_URL=postgres://app@my-db.abc123.us-east-1.rds.amazonaws.com/app?sslmode=verify-full&sslrootcert=/etc/ssl/rds-global-bundle.pem
```

<!-- For MySQL or Aurora MySQL IAM authentication, include `allowCleartextPasswords=true` alongside mandatory TLS (such as `tls=true` or a registered TLS config carrying the RDS CA bundle): -->
MySQL 또는 Aurora MySQL IAM 인증의 경우 필수 TLS 설정(예: `tls=true` 또는 RDS CA 번들이 포함된 등록된 TLS 설정)과 함께 `allowCleartextPasswords=true`을 포함합니다:

```ini
DATABASE_URL=mysql://app@my-db.abc123.us-east-1.rds.amazonaws.com/app?tls=true&allowCleartextPasswords=true
```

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

<!-- When a query selects a single column (like each user's email address or a count), each row scans into a plain value instead: -->
쿼리가 단일 열(예: 각 사용자의 이메일 주소 또는 개수)을 선택하면 각 행은 대신 일반 값으로 스캔됩니다:

```go
emails, err := db.Select[string](ctx, "select email from users where name like ?", "T%")

count, err := db.SelectOne[int64](ctx, "select count(*) from users")
```

<!-- When no row matches, `Select` returns an empty slice, and `SelectOne` returns a `*db.NotFoundError`, which responds with a `404`, as [Handling errors](#handling-errors) describes. (When you need to scan into an existing pointer, for example in reflection helpers, `db.SelectInto` and `db.SelectOneInto` take a pointer destination.) -->
일치하는 행이 없으면 `Select`은 빈 슬라이스를 반환하고, `SelectOne`은 `*db.NotFoundError`을 반환합니다. 이는 [Handling errors](#handling-errors)에서 설명하는 것처럼 `404`으로 응답합니다. (예를 들어 리플렉션 헬퍼에서 기존 포인터로 스캔해야 하는 경우, `db.SelectInto` 및 `db.SelectOneInto`은 대상 포인터를 받습니다.)

<!-- When calling a stored procedure on MySQL or MariaDB that returns multiple result sets (for example, a customer's details and then their orders), use `db.SelectSets`. It scans each result set into the slice at the same position in its list: -->
MySQL 또는 MariaDB에서 여러 결과 집합(예: 고객의 상세 정보와 그다음 해당 고객의 주문)을 반환하는 저장 프로시저를 호출할 때는 `db.SelectSets`을 사용하세요. 각 결과 집합을 목록의 동일한 위치에 있는 슬라이스로 스캔합니다:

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

<!-- Run statements that return nothing (like `drop table`) with `Exec` too. To get the new row's ID back, see [Returning inserted IDs](#returning-inserted-ids). -->
아무것도 반환하지 않는 구문(예: `drop table`)도 `Exec`으로 실행하세요. 새 행의 ID를 반환받으려면 [Returning inserted IDs](#returning-inserted-ids)을 참고하세요.

<!-- To run multiple statements separated by semicolons without preparing them or binding values, use `db.Unprepared`: -->
세미콜론으로 구분된 여러 구문을 준비하거나 값을 바인딩하지 않고 실행하려면 `db.Unprepared`을 사용하세요:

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
> 사용자 입력을 `db.Unprepared`에 절대로 보간하지 마세요. 매개변수 바인딩 없이 SQL을 직접 전송합니다.

<a name="binding-values"></a>
<!-- ### Binding values -->
### Binding values

<!-- Each `?` binds one value, in the order you pass them. A value may be a string, a number, a `bool`, a `time.Time`, a `[]byte`, or a pointer to one of those, and a `nil` pointer binds `NULL`: -->
각 `?`는 전달한 순서대로 값 하나를 바인딩합니다. 문자열, 숫자, `bool`, `time.Time`, `[]byte` 또는 이들 타입의 포인터를 전달할 수 있으며, `nil` 포인터는 `NULL`로 바인딩됩니다.

```go
var nickname *string // nil, so the column becomes NULL

_, err := db.Exec(ctx, "update users set nickname = ? where id = ?", nickname, 42)
```

<!-- To match against a list (for example, the users who have any of several roles), wrap the slice in `db.In`. It binds one value per item in place of its `?`: -->
목록과 일치하는 항목(예: 여러 역할 중 하나라도 가진 사용자)을 찾으려면 슬라이스를 `db.In`으로 감싸세요. 해당 `?` 자리에 항목당 하나의 값을 바인딩합니다:

```go
roles := []string{"admin", "editor"}

users, err := db.Select[models.User](ctx, "select * from users where role in (?)", db.In(roles))
```

<!-- An empty slice returns an error without running the query, because `in ()` isn't valid SQL, so check for one first when the list comes from input. A slice passed without `db.In` binds as a single value, which most drivers refuse. -->
`in ()`은 유효한 SQL이 아니므로 빈 슬라이스는 쿼리를 실행하지 않고 오류를 반환합니다. 목록을 입력으로 받았다면 먼저 비어 있는지 확인하세요. `db.In` 없이 전달한 슬라이스는 단일 값으로 바인딩되며, 대부분의 드라이버는 이를 거부합니다.

<a name="inserting-many-rows"></a>
<!-- #### Inserting many rows -->
#### Inserting many rows

<!-- To insert a slice in one statement (like a list of users you're importing), pass it with `db.Rows` after `values`. `db.Rows` writes one parenthesized row per item, holding the columns you name in that order. Each item is either a struct, whose fields map to columns as [Mapping rows to structs](#mapping-rows-to-structs) describes, or a `db.Values`: -->
슬라이스(예: 가져오는 사용자 목록)를 하나의 구문으로 삽입하려면 `values` 뒤에 `db.Rows`로 전달하세요. `db.Rows`는 각 항목마다 괄호로 묶인 행 하나를 작성하며, 지정한 열을 해당 순서대로 포함합니다. 각 항목은 [Mapping rows to structs](#mapping-rows-to-structs)의 설명에 따라 필드가 열에 매핑되는 구조체이거나 `db.Values`입니다:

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

<!-- After an insert, you'll often need the new row's ID to redirect to the page that shows it. The query builder's [`InsertGetID`](queries.md#inserts) returns it on every database. In raw SQL on PostgreSQL, SQLite, and MariaDB, write a `returning` clause and read the ID with `SelectOne`: -->
삽입 후에는 새 행을 보여 주는 페이지로 리디렉션하기 위해 해당 행의 ID가 필요한 경우가 많습니다. 쿼리 빌더의 [`InsertGetID`](queries.md#inserts)는 모든 데이터베이스에서 이 ID를 반환합니다. PostgreSQL, SQLite, MariaDB의 원시 SQL에서는 `returning` 절을 작성하고 `SelectOne`로 ID를 읽으세요:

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

<!-- Declare a nullable column's field as a pointer (`*db.JSON[Preferences]`), which is `nil` for `NULL`. When you return the user as JSON, a `db.JSON` field encodes as the value it holds (`"roles": ["admin", "billing"]`), rather than as an object with a `V` key. To filter by a key inside the document (for example, every user whose theme is dark), check out the query builder's section on [JSON columns](queries.md#json-columns). -->
NULL을 허용하는 열의 필드는 포인터(`*db.JSON[Preferences]`)로 선언하세요. 이 포인터는 `NULL`일 때 `nil`입니다. 사용자를 JSON으로 반환할 때 `db.JSON` 필드는 `V` 키가 있는 객체가 아니라 자신이 담고 있는 값(`"roles": ["admin", "billing"]`)으로 인코딩됩니다. 문서 내부의 키로 필터링하려면(예: 테마가 dark인 모든 사용자) 쿼리 빌더의 [JSON columns](queries.md#json-columns) 섹션을 참고하세요.

<!-- For custom conversions (for example, a brand color stored as text like `#ff2d20`), give your type a `Value` method, which returns what to write, and a `Scan` method, which reads the column back. These are the standard library's `driver.Valuer` and `sql.Scanner` interfaces: -->
사용자 정의 변환(예: `#ff2d20` 같은 텍스트로 저장된 브랜드 색상)을 처리하려면 타입에 쓸 값을 반환하는 `Value` 메서드와 열의 값을 다시 읽는 `Scan` 메서드를 추가하세요. 이들은 표준 라이브러리의 `driver.Valuer` 및 `sql.Scanner` 인터페이스입니다:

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

<!-- To store one of a few fixed values (like a post's status), declare a string type with a constant for each value. A string type binds and scans as the string it holds, so it needs no methods of its own: -->
몇 가지 고정된 값 중 하나(예: 게시물의 상태)를 저장하려면 문자열 타입을 선언하고 각 값에 대한 상수를 정의하세요. 문자열 타입은 자신이 담고 있는 문자열로 바인딩되고 스캔되므로 자체 메서드가 필요하지 않습니다:

```go
type Status string

const (
	Draft     Status = "draft"
	Published Status = "published"
)

_, err := db.Exec(ctx, "update posts set status = ? where id = ?", Published, 42)
```

<!-- For UUIDs, use the standard library's `uuid.UUID`, and for IP addresses, `netip.Addr`. Laravel writes each one as text (`203.0.113.7`) and reads the text back into the type, on every database. The schema builder's [`UUID` and `IPAddress` columns](schema.md#column-types) hold that text: -->
UUID에는 표준 라이브러리의 `uuid.UUID`를 사용하고, IP 주소에는 `netip.Addr`를 사용하세요. Laravel은 모든 데이터베이스에서 각각을 텍스트(`203.0.113.7`)로 쓰고, 텍스트를 다시 해당 타입으로 읽어 들입니다. 스키마 빌더의 [`UUID` and `IPAddress` columns](schema.md#column-types)는 이 텍스트를 저장합니다:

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
`MarshalText` 메서드와 `UnmarshalText` 메서드를 모두 가진 사용자 정의 타입도 텍스트로 쓰고 읽습니다. 단, 문자열, 숫자 또는 bool이거나 `Value` 및 `Scan` 메서드가 있는 경우는 제외됩니다. `UnmarshalText`가 거부하는 값을 읽으면 오류가 반환됩니다. NULL을 허용하는 열에는 포인터 필드(`*netip.Addr`)가 필요합니다.

<a name="dates-times-and-decimals"></a>
<!-- ### Dates, times, and decimals -->
### Dates, times, and decimals

<!-- Store moments (like when an order was paid) as `time.Time`, and calendar dates with no time of day (like the day an order ships) as [`date.Date`](time.md#calendar-dates). A nullable column needs a pointer field (`*time.Time`): -->
시점(예: 주문이 결제된 시점)은 `time.Time`로 저장하고, 시간 정보가 없는 달력상의 날짜(예: 주문이 배송되는 날)는 [`date.Date`](time.md#calendar-dates)로 저장하세요. NULL을 허용하는 열에는 포인터 필드(`*time.Time`)가 필요합니다:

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
| Go 타입 | 저장하는 값 | PostgreSQL | MySQL | SQLite |
| --- | --- | --- | --- | --- |
| `date.Date` | 달력 날짜 | `date` | `DATE` | 텍스트 |
| `time.Time` | 특정 시점 | `timestamptz` 또는 `timestamp` | `TIMESTAMP` 또는 `DATETIME` | 텍스트 |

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

<!-- `Add`, `Sub`, and `Mul` are exact, while `Div` and `Round` round half away from zero to the number of places you give them. You can't compare decimals with `==`. Use `Equal` or `Cmp`, which treat `1.5` and `1.50` as equal. Give a nullable column a `*numeric.Decimal` field. A `Decimal` encodes to JSON as a string (`"149.99"`), so a JavaScript client keeps every digit. -->
`Add`, `Sub`, `Mul`는 정확한 결과를 반환하며, `Div`와 `Round`는 지정한 자릿수에서 0에서 멀어지는 방향으로 반올림합니다. decimal 값은 `==`로 비교할 수 없습니다. `1.5`와 `1.50`을 같은 값으로 취급하는 `Equal` 또는 `Cmp`를 사용하세요. nullable 컬럼에는 `*numeric.Decimal` 필드를 지정하세요. `Decimal`은 JSON에서 문자열(`"149.99"`)로 인코딩되므로 JavaScript 클라이언트에서 모든 자릿수가 보존됩니다.

<!-- `Decimal` maps to a `decimal` column, which the schema builder creates with `table.Decimal`. Parse decimals from text with `numeric.Parse` rather than from floats, so they preserve every digit. Because SQLite has no exact decimal type and stores a `decimal` column's fractions as floats, which hold about 15 digits, store higher-precision decimals in a text column on SQLite. -->
`Decimal`는 `decimal` 컬럼에 매핑되며, 스키마 빌더는 `table.Decimal`로 이 컬럼을 생성합니다. 모든 자릿수를 보존하려면 부동소수점 수 대신 텍스트에서 `numeric.Parse`로 소수를 파싱하세요. SQLite에는 정확한 소수 타입이 없고 `decimal` 컬럼의 소수 부분을 약 15자리까지 저장하는 부동소수점 수로 저장하므로, SQLite에서 더 높은 정밀도의 소수는 텍스트 컬럼에 저장하세요.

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
다음 두 종류의 실패에는 일반적으로 `500`과 다른 응답이 필요합니다:

<!--
- When `SelectOne` finds no row, it returns a `*db.NotFoundError`, which responds with a `404`, so a handler that shows a record needs no check of its own. To handle a missing row yourself, check `db.IsNotFound(err)`, which matches both `*db.NotFoundError` and `sql.ErrNoRows`.
- When a write breaks a unique index (for example, a second account with the same email address), `db.IsUniqueViolation(err)` reports it.
-->
- `SelectOne`가 행을 찾지 못하면 `*db.NotFoundError`를 반환하며, 이는 `404` 응답을 생성하므로 레코드를 보여 주는 핸들러에서 별도로 확인할 필요가 없습니다. 누락된 행을 직접 처리하려면 `db.IsNotFound(err)`를 확인하세요. 이는 `*db.NotFoundError`와 `sql.ErrNoRows` 모두에 일치합니다.
- 쓰기 작업이 고유 인덱스를 위반하면(예: 동일한 이메일 주소로 두 번째 계정을 생성하는 경우), `db.IsUniqueViolation(err)`가 이를 알려 줍니다.

<!-- For example, this handler subscribes an email address to a newsletter. When the address is already subscribed, it shows the user a validation error instead of a `500`: -->
예를 들어, 이 핸들러는 이메일 주소를 뉴스레터 구독자로 등록합니다. 해당 주소가 이미 구독 중이면 `500` 대신 사용자에게 유효성 검사 오류를 표시합니다:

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
| 실패 유형 | 해당 오류 |
| --- | --- |
| `db.UniqueViolation` | 고유 키 또는 기본 키 제약 조건 위반 |
| `db.ForeignKeyViolation` | 외래 키 제약 조건 위반 |
| `db.CheckViolation` | [Check constraint](schema.md#check-constraints) 위반 |
| `db.Deadlock`, `db.LockTimeout` | 데이터베이스가 취소한 트랜잭션 또는 잠금 대기를 포기한 SQL 문 |
| `db.ConnectionFailure`, `db.MissingDatabase` | 열 수 없는 연결 또는 존재하지 않는 데이터베이스 |
| `db.LostConnection` | 연결 끊김, 서버 재시작, 사용할 수 없는 데이터베이스 브랜치 또는 샤드, 또는 페일오버 후 쓰기를 거부하는 프라이머리 |
| `db.InvalidValue` | 컬럼의 타입에 저장할 수 없는 값 |

<!-- If Laravel loses the connection while running a query, it reconnects and tries the query once more. This applies to both reads and writes. Laravel skips the retry inside transactions and once the driver starts returning rows. -->
Laravel이 쿼리를 실행하는 동안 연결이 끊어지면 다시 연결하여 쿼리를 한 번 더 실행합니다. 이는 읽기와 쓰기 모두에 적용됩니다. Laravel은 트랜잭션 내부에서는 재시도하지 않으며, 드라이버가 행을 반환하기 시작한 후에도 재시도하지 않습니다.

<!-- If the database commits a write before the connection drops, the retry can apply it twice. For example, to prevent duplicate orders, give each order a unique reference and enforce it with a unique index. -->
연결이 끊어지기 전에 데이터베이스가 쓰기를 커밋하면 재시도로 인해 쓰기가 두 번 적용될 수 있습니다. 예를 들어 주문 중복을 방지하려면 각 주문에 고유한 참조를 부여하고 고유 인덱스로 이를 보장합니다.

<a name="transactions"></a>
<!-- ## Transactions -->
## Transactions

<!-- When transferring funds between two accounts, both updates must succeed or fail together. Use `db.Transaction` to run a function inside a database transaction. Laravel tries to commit when the function returns `nil` and rolls back when it returns an error or panics. The function receives a context that's in the transaction, and every query you run with it joins the transaction: -->
두 계좌 간에 자금을 이체할 때는 두 업데이트가 모두 성공하거나 모두 실패해야 합니다. `db.Transaction`을 사용하면 데이터베이스 트랜잭션 안에서 함수를 실행할 수 있습니다. 함수가 `nil`을 반환하면 Laravel은 커밋을 시도하고, 오류를 반환하거나 패닉이 발생하면 롤백합니다. 함수는 트랜잭션에 속한 컨텍스트를 받으며, 이 컨텍스트로 실행하는 모든 쿼리는 트랜잭션에 참여합니다:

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
함수 내부에서 해당 컨텍스트로 실행되는 모든 작업은 트랜잭션에 참여합니다. 원시 쿼리, [query builder](queries.md), [model](models.md) 쓰기와 그 훅, [factories](factories.md), [`Unique` and `Exists`](validation.md#database-records) 유효성 검사 규칙, 그리고 컨텍스트를 전달받는 사용자 정의 함수가 모두 포함됩니다. 캐시가 같은 데이터베이스에 있으면 [database cache store](cache.md#the-database-store)에 대한 쓰기도 참여합니다.

<!-- Calling `db.Transaction` with a context that's already in a transaction creates a savepoint. When the inner function returns an error, Laravel rolls back only its writes. However, MySQL and MariaDB roll back the whole transaction on a [deadlock](#handling-deadlocks). In that case, later queries and `db.Transaction` return the deadlock error even if your function returns `nil`. -->
이미 트랜잭션에 속한 컨텍스트로 `db.Transaction`을 호출하면 세이브포인트가 생성됩니다. 내부 함수가 오류를 반환하면 Laravel은 해당 함수의 쓰기 작업만 롤백합니다. 하지만 MySQL과 MariaDB는 [deadlock](#handling-deadlocks)이 발생하면 전체 트랜잭션을 롤백합니다. 이 경우 함수가 `nil`을 반환하더라도 이후 쿼리와 `db.Transaction`는 교착 상태 오류를 반환합니다.

<!-- To check whether a context is inside an active transaction, call `db.InTransaction(ctx)`. To check a named connection, pass `db.InTransaction` the context that `db.Connection` returns. -->
컨텍스트가 활성 트랜잭션에 속해 있는지 확인하려면 `db.InTransaction(ctx)`을 호출합니다. 이름이 지정된 연결을 확인하려면 `db.Connection`가 반환하는 컨텍스트를 `db.InTransaction`에 전달합니다.

<!-- A few queries behave differently inside a transaction: -->
일부 쿼리는 트랜잭션 내에서 다르게 동작합니다:

<!--
- A goroutine that you start yourself and that queries after `Transaction` returns fails with `db.ErrTransactionEnded`, because the transaction is gone. Wait for the work inside the function, or give the goroutine `db.Outside(ctx)`.
- To write something that must survive a rollback, such as a record of a failed payment attempt, run it with `db.Outside(ctx)`, which returns a copy of the context whose queries run outside the transaction. On SQLite, which lets one transaction write at a time, make such writes before the transaction begins or after it ends, because they wait for the transaction's lock.
- A query inside a [`db.Cursor`](#streaming-results) loop fails with `db.ErrCursorOpen`, because the cursor holds the transaction's connection. Read the rows with `Select` first.
- MySQL and MariaDB commit the transaction when they run a statement that changes a table (like `create table`), so keep schema changes out of transactions.

<a name="handling-deadlocks"></a>
-->
- 직접 시작한 고루틴이 `Transaction`이 반환된 후에 쿼리를 실행하면 트랜잭션이 이미 종료되었으므로 `db.ErrTransactionEnded` 오류로 실패합니다. 함수 내부에서 작업이 끝날 때까지 기다리거나 고루틴에 `db.Outside(ctx)`을 전달하세요.
- 실패한 결제 시도 기록처럼 롤백 후에도 유지되어야 하는 데이터를 쓰려면 `db.Outside(ctx)`으로 실행하세요. 이 함수는 쿼리가 트랜잭션 외부에서 실행되는 컨텍스트의 복사본을 반환합니다. 한 번에 하나의 트랜잭션만 쓰기를 수행할 수 있는 SQLite에서는 이러한 쓰기가 트랜잭션의 잠금이 해제되기를 기다리므로 트랜잭션이 시작되기 전이나 종료된 후에 수행하세요.
- [`db.Cursor`](#streaming-results) 루프 내부의 쿼리는 커서가 트랜잭션의 연결을 점유하고 있으므로 `db.ErrCursorOpen` 오류로 실패합니다. 먼저 `Select`으로 행을 읽으세요.
- MySQL과 MariaDB는 테이블을 변경하는 문(예: `create table`)을 실행할 때 트랜잭션을 커밋하므로 스키마 변경은 트랜잭션 외부에서 수행하세요.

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

<!-- Other errors, like a unique violation, don't retry. Keep side effects that can't run twice (for example, sending an email) out of the function, and hold them until the commit with [`AfterCommit`](#after-commit-work) instead. -->
고유성 제약 조건 위반 같은 다른 오류가 발생하면 재시도하지 않습니다. 두 번 실행해서는 안 되는 부수 효과(예: 이메일 전송)는 함수 내부에서 수행하지 말고, [`AfterCommit`](#after-commit-work)을 사용해 커밋될 때까지 미루세요.

<a name="after-commit-work"></a>
<!-- ### Work after the commit -->
### Work after the commit

<!-- Some work should happen only once the data it describes is committed (like emailing a receipt for an order). `db.AfterCommit` registers that work from anywhere inside a transaction, without passing the transaction around. This function records an order, and sends the receipt once the order is committed: -->
일부 작업은 관련 데이터가 커밋된 후에만 수행되어야 합니다(예: 주문 영수증을 이메일로 보내기). `db.AfterCommit`을 사용하면 트랜잭션을 여기저기 전달하지 않고도 트랜잭션 내부 어디에서나 해당 작업을 등록할 수 있습니다. 이 함수는 주문을 기록하고 주문이 커밋되면 영수증을 보냅니다:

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

<a name="observing-a-transaction"></a>
<!-- ### Observing a transaction -->
### Observing a transaction

<!-- Sometimes you need to know whether a transaction committed or rolled back, such as recording metrics or writing an audit log. Call `db.ObserveTransaction(ctx)` inside a transaction to get a `*db.TransactionObserver` you can wait on from [background work](tasks.md#background-work). Pass `db.Outside(ctx)` to `laravel.Background` so the background goroutine starts immediately instead of waiting for a commit: -->
메트릭을 기록하거나 감사 로그를 작성하는 경우처럼 트랜잭션이 커밋되었는지 롤백되었는지 알아야 할 때가 있습니다. 트랜잭션 내부에서 `db.ObserveTransaction(ctx)`을 호출하면 [background work](tasks.md#background-work)에서 기다릴 수 있는 `*db.TransactionObserver`을 얻을 수 있습니다. 백그라운드 고루틴이 커밋을 기다리지 않고 즉시 시작되도록 `laravel.Background`에 `db.Outside(ctx)`을 전달합니다:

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
`db.ObserveTransaction(ctx)`은 트랜잭션 외부에서 `(nil, false)`을 반환합니다. [managing the transaction yourself](#managing-a-transaction-yourself) 경우에는 `tx.Observe()`을 직접 호출합니다.

<!-- `observer.Wait(ctx)` blocks until the transaction finishes and its connection returns to the pool, or until `ctx` is canceled. It returns `db.TransactionCommitted` when the outermost transaction commits, `db.TransactionRolledBack` when it rolls back, and `db.TransactionUnknown` if the connection drops before the database replies to `COMMIT`. Don't call `observer.Wait` inside the transaction you're observing, since the transaction can't finish while its callback is still running. -->
`observer.Wait(ctx)`은 트랜잭션이 완료되고 연결이 풀로 반환되거나 `ctx`이 취소될 때까지 블로킹됩니다. 가장 바깥쪽 트랜잭션이 커밋되면 `db.TransactionCommitted`를, 롤백되면 `db.TransactionRolledBack`을 반환합니다. 데이터베이스가 `COMMIT`에 응답하기 전에 연결이 끊어지면 `db.TransactionUnknown`를 반환합니다. 콜백이 실행되는 동안에는 트랜잭션이 완료될 수 없으므로 관찰 중인 트랜잭션 내부에서 `observer.Wait`을 호출하지 마세요.

<!-- To check whether a transaction has finished without waiting, call `observer.Outcome()`: -->
기다리지 않고 트랜잭션이 완료되었는지 확인하려면 `observer.Outcome()`을 호출합니다:

```go
if outcome, ok := observer.Outcome(); ok {
	// The transaction has already finished...
}
```

<!-- You may also select on `observer.Done()`, which closes once the transaction finishes and its connection returns to the pool. -->
`observer.Done()`에 대해 select를 사용할 수도 있습니다. 이 채널은 트랜잭션이 완료되고 연결이 풀로 반환되면 닫힙니다.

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

<!-- Here `app/inventory` stands for a package of your own whose `Reserve` runs its own queries and nested transactions. The [`task`](tasks.md#tasks-in-a-transaction) package's functions, including `task.Run`, give each function a `db.Concurrent` context for you. -->
여기서 `app/inventory`은 `Reserve`이 자체 쿼리와 중첩 트랜잭션을 실행하는 사용자 정의 패키지를 나타냅니다. `task.Run`을 비롯한 [`task`](tasks.md#tasks-in-a-transaction) 패키지의 함수들은 각 함수에 `db.Concurrent` 컨텍스트를 자동으로 제공합니다.

<!-- A goroutine without `db.Concurrent` fails with `db.ErrSavepointOpen` while another goroutine's nested transaction is open. Inside a nested `db.Transaction`, run queries with the `ctx` that the inner function receives, because a query with the outer function's `ctx` fails with the same error. -->
`db.Concurrent`을 사용하지 않는 고루틴은 다른 고루틴의 중첩 트랜잭션이 열려 있는 동안 `db.ErrSavepointOpen` 오류로 실패합니다. 중첩된 `db.Transaction` 내부에서는 내부 함수가 전달받은 `ctx`로 쿼리를 실행하세요. 외부 함수의 `ctx`로 실행하는 쿼리는 같은 오류로 실패하기 때문입니다.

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

<!-- A `*db.DB` is a pool of connections, and `db.Open` doesn't connect until the first query. Open each customer's database once (for example, in a map that one of your [services](services.md) keeps behind a mutex) and reuse it, because opening one for each request would leave its connections open. Call `Close` on a `*db.DB` you no longer need to close its pool. -->
`*db.DB`은 연결 풀이고, `db.Open`은 첫 번째 쿼리가 실행될 때까지 연결하지 않습니다. 요청마다 데이터베이스를 열면 연결이 열린 채로 남으므로, 각 고객의 데이터베이스는 한 번만 열고(예를 들어, [services](services.md) 중 하나가 뮤텍스로 보호하며 관리하는 맵에서) 재사용하세요. 더 이상 필요하지 않은 `*db.DB`에서 `Close`을 호출하여 해당 풀을 닫으세요.

<a name="read-and-write-connections"></a>
<!-- ## Read and write connections -->
## Read and write connections

<!-- As your traffic grows, you may want to send `select` statements to read replicas and every write to your primary database. List the replicas' hosts in `DB_READ_HOSTS`: -->
트래픽이 증가하면 `select` 문은 읽기 복제본으로 보내고 모든 쓰기는 주 데이터베이스로 보내고 싶을 수 있습니다. `DB_READ_HOSTS`에 복제본의 호스트를 나열하세요:

```ini
DATABASE_URL=postgres://app:secret@primary.internal/app
DB_READ_HOSTS=replica-1.internal,replica-2.internal:5433
```

<!-- Each replica connects with `DATABASE_URL`'s credentials, database, and options, and changes only the host. A host without a port (`replica-1.internal`) uses `DATABASE_URL`'s port. Laravel picks a replica at random for each select. -->
각 복제본은 `DATABASE_URL`의 자격 증명, 데이터베이스, 옵션을 사용하여 연결하며, 호스트만 변경합니다. 포트가 없는 호스트(`replica-1.internal`)는 `DATABASE_URL`의 포트를 사용합니다. Laravel은 각 select마다 복제본을 무작위로 선택합니다.

<!-- Sometimes a replica needs its own credentials, such as a read-only user, or a different database name. For that replica, list its full URL instead of its host, and Laravel uses the URL as written. You may mix both forms in one list: -->
복제본에 읽기 전용 사용자와 같은 별도의 자격 증명이나 다른 데이터베이스 이름이 필요한 경우도 있습니다. 그런 복제본은 호스트 대신 전체 URL을 나열하면 Laravel이 작성된 그대로 URL을 사용합니다. 하나의 목록에 두 형식을 혼합할 수 있습니다:

```ini
DATABASE_URL=postgres://app:secret@primary.internal/app
DB_READ_HOSTS=replica-1.internal,postgres://reader:secret@replica-2.internal/app
```

<!-- If your provider gives the primary its own URL (like a writer endpoint that fails over to a new primary), set it in `DB_WRITE_URL`. Writes and transactions then use `DB_WRITE_URL`, while host-only replicas still take their credentials, database, and options from `DATABASE_URL`: -->
프로바이더가 주 데이터베이스에 전용 URL(새 주 데이터베이스로 장애 조치되는 쓰기 엔드포인트 등)을 제공한다면 `DB_WRITE_URL`에 설정하세요. 그러면 쓰기와 트랜잭션은 `DB_WRITE_URL`을 사용하고, 호스트만 지정된 복제본은 계속 `DATABASE_URL`에서 자격 증명, 데이터베이스, 옵션을 가져옵니다:

```ini
DATABASE_URL=postgres://app:secret@db.internal/app
DB_WRITE_URL=postgres://app:secret@writer.db.internal/app
DB_READ_HOSTS=reader-1.db.internal,reader-2.db.internal
```

<!-- Every URL on a connection must use the same database driver, so you can't pair a PostgreSQL writer with MySQL replicas. For a named connection, set the `WriteURL` and `ReadHosts` fields of its `config.Connection` instead. -->
한 연결의 모든 URL은 동일한 데이터베이스 드라이버를 사용해야 하므로 PostgreSQL 쓰기 서버와 MySQL 복제본을 함께 사용할 수 없습니다. 이름이 지정된 연결의 경우에는 해당 `config.Connection`의 `WriteURL` 및 `ReadHosts` 필드를 대신 설정하세요.

<!-- A select outside a transaction reads from a replica, unless it locks rows with `LockForUpdate` or `SharedLock`. Every other statement, and every query in a transaction, uses the primary: `DB_WRITE_URL` when it's set, and `DATABASE_URL` otherwise. Raw queries, the query builder, and models all follow these rules. -->
트랜잭션 외부의 select는 `LockForUpdate` 또는 `SharedLock`으로 행을 잠그지 않는 한 복제본에서 읽습니다. 그 외 모든 문과 트랜잭션 내의 모든 쿼리는 주 데이터베이스를 사용합니다. `DB_WRITE_URL`가 설정되어 있으면 이를 사용하고, 그렇지 않으면 `DATABASE_URL`을 사용합니다. 원시 쿼리, 쿼리 빌더, 모델 모두 이 규칙을 따릅니다.

<!-- Replicas can lag briefly behind the primary. So once a request, queued job, or console command writes to a connection, its later reads on that connection use the primary, and it always reads its own writes. If you'd rather keep those reads on the replicas, set `DB_STICKY` to `false`, or set the `Sticky` field of a named connection's `config.Connection` to `config.NeverSticky`. To force a single query onto the primary (for example, one that reads a row another request wrote a moment ago), pass `db.Writer(r)` as the context: -->
복제본은 주 데이터베이스보다 잠시 뒤처질 수 있습니다. 따라서 요청, 대기열의 작업 또는 콘솔 명령이 어떤 연결에 쓰기를 수행하면, 이후 해당 연결에서 읽을 때는 주 데이터베이스를 사용하여 항상 자신이 쓴 내용을 읽습니다. 이러한 읽기도 계속 복제본에서 수행하려면 `DB_STICKY`을 `false`로 설정하거나, 이름이 지정된 연결의 `config.Connection`에 있는 `Sticky` 필드를 `config.NeverSticky`로 설정하세요. 단일 쿼리가 주 데이터베이스에서 실행되도록 강제하려면(예를 들어, 다른 요청이 조금 전에 쓴 행을 읽는 쿼리) 컨텍스트로 `db.Writer(r)`을 전달하세요:

```go
post, err := db.Table("posts").Find[models.Post](db.Writer(r), id)
```

<!-- To send every read to the primary for the rest of the request, call `db.ReadFromWriter` with the request: -->
요청의 나머지 처리 과정에서 모든 읽기를 프라이머리로 보내려면 요청을 전달하여 `db.ReadFromWriter`를 호출하세요:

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

<!-- For two seconds after a request writes to the default database connection and finishes, later requests in the same session read from that connection's primary. Reads on other connections and requests from other sessions keep their usual routing. Reads in the request that made the write already use the primary, unless you set `DB_STICKY` to `false`. -->
요청이 기본 데이터베이스 연결에 쓰기를 수행하고 종료된 후 2초 동안, 같은 세션의 후속 요청은 해당 연결의 프라이머리에서 읽습니다. 다른 연결의 읽기와 다른 세션의 요청은 기존 라우팅을 유지합니다. 쓰기를 수행한 요청 내의 읽기는 `DB_STICKY`를 `false`로 설정하지 않는 한 이미 프라이머리를 사용합니다.

<!-- If replicas typically take longer to catch up, set a longer window with `middleware.PreventStaleDatabaseReads{Window: 5 * time.Second}`. The middleware must run after the [session starts](session.md#interacting-with-the-session), on both the route that writes and the route that reads. -->
일반적으로 복제본이 최신 상태를 따라잡는 데 더 오래 걸린다면 `middleware.PreventStaleDatabaseReads{Window: 5 * time.Second}`로 더 긴 시간 범위를 설정하세요. 미들웨어는 쓰기를 수행하는 라우트와 읽기를 수행하는 라우트 모두에서 [session starts](session.md#interacting-with-the-session) 이후에 실행되어야 합니다.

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

<!-- To act on each query your application runs (for example, to report slow ones), give your options a `QueryListener` in `bootstrap/app.go`: -->
애플리케이션이 실행하는 각 쿼리에 대해 작업을 수행하려면(예: 느린 쿼리 보고), `bootstrap/app.go`에서 옵션에 `QueryListener`를 지정하세요:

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
Laravel은 [transactions](#transactions)의 시작, 커밋, 롤백, 세이브포인트를 포함하여 모든 연결에서 쿼리가 성공할 때마다 리스너를 호출합니다. 리스너는 쿼리를 실행한 컨텍스트와 `db.ExecutedQuery`를 전달받으며, 이를 통해 `SQL`, `Duration`, `Dialect`, `Connection`(예: `default` 또는 `reporting`)에 접근할 수 있습니다. SQL에는 플레이스홀더가 유지되지만 바인딩된 값은 포함되지 않으므로 비밀번호와 토큰이 로그에 남지 않습니다. 리스너는 쿼리가 반환되기 전에 실행되므로(행을 반환하는 쿼리는 행이 닫힌 후 실행), 빠르게 처리되도록 작성하세요. `db.Open`로 직접 여는 연결의 경우 해당 `db.Config`의 `Listener` 필드를 설정하세요.

<a name="using-databasesql-directly"></a>
<!-- ## Using database/sql directly -->
## Using database/sql directly

<!-- When you need something Laravel doesn't wrap, use `database/sql`'s own methods. A `*db.DB` has `ExecContext`, `QueryContext`, `QueryRowContext`, and `PrepareContext`, so you may pass it to a library that calls those methods, such as the code that [sqlc](https://sqlc.dev) generates. `db.From` returns the context's `*db.DB`. Inside `db.Transaction`, that `*db.DB` is the transaction, so the library's queries join the transaction: -->
Laravel이 감싸지 않는 기능이 필요하면 `database/sql` 자체 메서드를 사용하세요. `*db.DB`는 `ExecContext`, `QueryContext`, `QueryRowContext`, `PrepareContext`를 제공하므로, [sqlc](https://sqlc.dev)가 생성한 코드처럼 이 메서드를 호출하는 라이브러리에 전달할 수 있습니다. `db.From`은 컨텍스트의 `*db.DB`를 반환합니다. `db.Transaction` 안에서는 해당 `*db.DB`가 트랜잭션이므로 라이브러리 쿼리도 트랜잭션에 참여합니다.

```go
// sqlc generated the queries package from your SQL.
post, err := queries.New(db.From(r)).FindPost(r, id)
```

<!-- These methods send the SQL to the driver as written, so a query uses the driver's own placeholders: `?` on MySQL and SQLite, and numbered ones such as `$1` and `$2` on PostgreSQL. A missing row is `sql.ErrNoRows` rather than a `*db.NotFoundError`, so check for it with `errors.Is` and return `web.Abort(http.StatusNotFound)` when that's what you want. -->
이 메서드들은 SQL을 작성된 그대로 드라이버에 전달하므로 쿼리에는 드라이버 고유의 플레이스홀더를 사용합니다. MySQL과 SQLite에서는 `?`를, PostgreSQL에서는 `$1`과 `$2` 같은 번호가 매겨진 플레이스홀더를 사용합니다. 행이 없으면 `*db.NotFoundError`가 아닌 `sql.ErrNoRows`이 반환되므로 `errors.Is`로 확인하고, 원하는 경우 `web.Abort(http.StatusNotFound)`을 반환하세요.

<!-- If a library needs a `*sql.DB`, the `Pool` method returns the underlying one. Queries on that `*sql.DB` skip Laravel's query listeners and never join a transaction, even when you call `Pool` on a transaction. -->
라이브러리에 `*sql.DB`가 필요하면 `Pool` 메서드로 내부 객체를 얻을 수 있습니다. 해당 `*sql.DB`의 쿼리는 Laravel의 쿼리 리스너를 건너뛰며, 트랜잭션에서 `Pool`을 호출하더라도 트랜잭션에 참여하지 않습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Tests that touch the database need tables to query and a clean slate each time. New applications pass [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database) in `tests/tests.go`, so each test gets a database beside yours (like `laravel_test_1`), built by your [migrations](migrations.md), and runs in a transaction that rolls back when the test ends. The test's requests and the code you call with `client.Context()` run in that transaction. For a complete overview of database assertions, seeding, and refreshing the database in tests, check out the testing guide's section on [testing the database](testing.md#testing-the-database). -->
데이터베이스에 접근하는 테스트에는 쿼리할 테이블과 매번 초기화된 상태가 필요합니다. 새 애플리케이션은 `tests/tests.go`에 [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database)를 전달하므로 각 테스트에는 사용자의 데이터베이스와 별도로 [migrations](migrations.md)가 구축한 데이터베이스(예: `laravel_test_1`)가 제공되며, 테스트는 종료 시 롤백되는 트랜잭션에서 실행됩니다. 테스트의 요청과 `client.Context()`로 호출하는 코드는 해당 트랜잭션에서 실행됩니다. 테스트에서의 데이터베이스 검증, 시딩, 데이터베이스 새로 고침에 대한 전체 개요는 테스트 가이드의 [testing the database](testing.md#testing-the-database) 섹션을 참고하세요.
