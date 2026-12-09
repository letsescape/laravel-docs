<!-- # Authentication -->
# Authentication

<!--
- [Introduction](#introduction)
- [Setting up](#setting-up)
    - [Your user type](#your-user-type)
    - [The session middleware](#the-session-middleware)
    - [Naming pages](#naming-pages)
- [Logging users in](#logging-users-in)
    - [Attempting a login](#attempting-a-login)
    - [Remembering users](#remembering-users)
    - [Logging in a user you already have](#logging-in-a-user-you-already-have)
    - [Handling a failed login yourself](#handling-a-failed-login-yourself)
- [Retrieving the logged-in user](#retrieving-the-logged-in-user)
- [Protecting routes](#protecting-routes)
    - [Redirecting guests](#redirecting-guests)
    - [Pages for guests only](#pages-for-guests-only)
- [Logging out](#logging-out)
    - [Logging out other devices](#logging-out-other-devices)
- [Changing a password](#changing-a-password)
- [Choosing who can log in](#choosing-who-can-log-in)
- [Authenticating requests without a session](#authenticating-requests-without-a-session)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Setting up](#setting-up)
    - [Your user type](#your-user-type)
    - [The session middleware](#the-session-middleware)
    - [Naming pages](#naming-pages)
- [Logging users in](#logging-users-in)
    - [Attempting a login](#attempting-a-login)
    - [Remembering users](#remembering-users)
    - [Logging in a user you already have](#logging-in-a-user-you-already-have)
    - [Handling a failed login yourself](#handling-a-failed-login-yourself)
- [Retrieving the logged-in user](#retrieving-the-logged-in-user)
- [Protecting routes](#protecting-routes)
    - [Redirecting guests](#redirecting-guests)
    - [Pages for guests only](#pages-for-guests-only)
- [Logging out](#logging-out)
    - [Logging out other devices](#logging-out-other-devices)
- [Changing a password](#changing-a-password)
- [Choosing who can log in](#choosing-who-can-log-in)
- [Authenticating requests without a session](#authenticating-requests-without-a-session)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most web applications let their users log in, and keep some pages, such as a dashboard or account settings, for logged-in users. Laravel checks passwords, keeps users logged in with the [session](session.md) and a "remember me" cookie, [resets forgotten passwords](passwords.md), and [verifies email addresses](verification.md). Your application provides the pages and the forms. If you'd like users to log in with Google, GitHub, or Microsoft, check out the [social login guide](social-login.md). -->
ほとんどのWebアプリケーションでは、ユーザーがログインでき、ダッシュボードやアカウント設定などの一部のページはログイン済みユーザー専用になっています。Laravelはパスワードを確認し、[session](session.md)と「ログイン状態を保持する」Cookieでログイン状態を維持し、[resets forgotten passwords](passwords.md)を行い、[verifies email addresses](verification.md)を行います。ページとフォームはアプリケーションが提供します。Google、GitHub、Microsoftでユーザーがログインできるようにしたい場合は、[social login guide](social-login.md)を参照してください。

<!-- The `auth` package finds the user for each request. Its `Session` middleware reads the user's ID from the session and loads the user, usually from your `users` table. For API clients that send a token instead of a session cookie, you may write a [request guard](#authenticating-requests-without-a-session). -->
`auth`パッケージは、リクエストごとにユーザーを特定します。その`Session`ミドルウェアは、セッションからユーザーIDを読み取り、通常は`users`テーブルからユーザーを読み込みます。セッションCookieの代わりにトークンを送信するAPIクライアントには、[request guard](#authenticating-requests-without-a-session)を実装できます。

<!-- Once you know who the user is, [authorization](authorization.md) decides what they may do. -->
ユーザーが誰なのかがわかったら、[authorization](authorization.md)がそのユーザーに許可される操作を決定します。

<a name="setting-up"></a>
<!-- ## Setting up -->
## Setting up

<!-- New applications come with authentication set up. They have a `User` model, a migration for the `users` table, and the session middleware. The sections below explain each piece, in case you need to change it, such as to log users in by username instead of email. -->
新しいアプリケーションには、認証があらかじめ設定されています。`User`モデル、`users`テーブル用のマイグレーション、セッションミドルウェアが含まれています。以下のセクションでは、メールアドレスの代わりにユーザー名でログインさせるなど、変更が必要になった場合に備えて、それぞれの構成要素を説明します。

<a name="your-user-type"></a>
<!-- ### Your user type -->
### Your user type

<!-- Your user is a [model](models.md) with an `ID`, a `Password` that holds the password's [hash](hashing.md), and a `RememberToken`. Laravel reads those fields by name. The `User` model in new applications, in `models/user.go`, looks like this: -->
ユーザーは、`ID`、パスワードの[hash](hashing.md)を保持する`Password`、そして`RememberToken`を持つ[model](models.md)です。Laravelはこれらのフィールドを名前で読み取ります。新しいアプリケーションの`models/user.go`にある`User`モデルは、次のようになっています。

```go
package models

import "time"

type User struct {
	ID              int64      `json:"id"`
	Name            string     `json:"name"`
	Email           string     `json:"email"`
	EmailVerifiedAt *time.Time `json:"email_verified_at"`
	Password        string     `json:"-"`
	RememberToken   *string    `json:"-"`
	CreatedAt       time.Time  `json:"created_at"`
	UpdatedAt       time.Time  `json:"updated_at"`
}
```

<!-- The `json:"-"` tags keep the password hash and the remember token out of every page and JSON response that holds a user, so keep them. -->
`json:"-"`タグは、ユーザーを含むすべてのページとJSONレスポンスからパスワードハッシュとログイン状態保持トークンを除外するため、そのまま残してください。

<!-- The `users` table needs a `password` column and a nullable `remember_token` column. The [migration](migrations.md) in new applications creates both: -->
`users`テーブルには、`password`カラムとNULLを許容する`remember_token`カラムが必要です。新しいアプリケーションの[migration](migrations.md)は、その両方を作成します。

```go
package migrations

import (
	"context"

	"github.com/laravel/go-framework/schema"
)

func createUsersTable(ctx context.Context) error {
	return schema.Create(ctx, "users", func(table *schema.Blueprint) {
		table.ID()
		table.String("name")
		table.String("email").Unique()
		table.Timestamp("email_verified_at").Nullable()
		table.String("password")
		table.RememberToken()
		table.Timestamps()
	})
}
```

<a name="the-session-middleware"></a>
<!-- ### The session middleware -->
### The session middleware

<!-- The `auth.Session` middleware keeps the logged-in user's ID in the session, and loads the user on each request. It needs the session, so append it to the `web` group, after `StartSession`. New applications do this in `bootstrap/app.go`: -->
`auth.Session`ミドルウェアは、ログインしているユーザーのIDをセッションに保持し、リクエストごとにユーザーを読み込みます。セッションが必要なため、`web`グループの`StartSession`の後に追加してください。新しいアプリケーションでは、`bootstrap/app.go`でこれを行います:

```go
import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/config"

	"app/models"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Web.Append(auth.Session[models.User]{})
},
```

<!-- The type parameter names your user type. Without other settings, `auth.Session` finds users in that model's table, and users log in with their email address. To log them in by another column, such as a username, set `Username`: `auth.Session[models.User]{Username: "username"}`. To stop some users from logging in, such as suspended accounts, give it [users of your own](#choosing-who-can-log-in). -->
型パラメータはユーザーの型を指定します。他の設定がなければ、`auth.Session`はそのモデルのテーブルからユーザーを検索し、ユーザーはメールアドレスでログインします。ユーザー名などの別のカラムでログインできるようにするには、`Username`を設定します: `auth.Session[models.User]{Username: "username"}`。利用停止中のアカウントなど、一部のユーザーがログインできないようにするには、[users of your own](#choosing-who-can-log-in)を渡してください。

<!-- An application has one `auth.Session` middleware, for one user type. For roles, such as administrators, store the role on your `User` and check it in an [ability](authorization.md). -->
アプリケーションには、1つのユーザー型に対して1つの`auth.Session`ミドルウェアがあります。管理者などのロールについては、`User`にロールを保存し、[ability](authorization.md)で確認してください。

<a name="naming-pages"></a>
<!-- ### Naming pages -->
### Naming pages

<!-- Laravel sends users to a few of your pages. A guest who visits a protected page goes to your login page, and password reset emails link to your reset form. Laravel finds each of these pages by its [route name](routing.md#named-routes), so give the routes your application has these names: -->
Laravelは、アプリケーションのいくつかのページにユーザーを誘導します。保護されたページにアクセスしたゲストはログインページに移動し、パスワードリセットメールはリセットフォームにリンクします。Laravelは各ページをその[route name](routing.md#named-routes)で見つけるため、アプリケーションにあるルートに次の名前を付けてください:

<!--
| Route name | Page | Who sends users there |
| --- | --- | --- |
| `login` | The login page | [`Authenticate`](#redirecting-guests), for guests |
| `dashboard`, or else `home` | The logged-in user's home | [`RedirectIfAuthenticated`](#pages-for-guests-only), for logged-in users |
| `password.reset` | The form that sets a new password | The link in [password reset emails](passwords.md#sending-reset-links) |
| `verification.notice` | The page that asks the user to verify their email | [`EnsureEmailIsVerified`](verification.md#requiring-a-verified-email) |
| `verification.verify` | The handler that verifies the email | The link in [verification emails](verification.md#sending-verification-links) |
-->
| ルート名 | ページ | ユーザーの遷移元 |
| --- | --- | --- |
| `login` | ログインページ | ゲストの場合は [`Authenticate`](#redirecting-guests) |
| `dashboard`、なければ `home` | ログイン済みユーザーのホーム | ログイン済みユーザーの場合は [`RedirectIfAuthenticated`](#pages-for-guests-only) |
| `password.reset` | 新しいパスワードを設定するフォーム | [password reset emails](passwords.md#sending-reset-links)内のリンク |
| `verification.notice` | ユーザーにメールアドレスの確認を求めるページ | [`EnsureEmailIsVerified`](verification.md#requiring-a-verified-email) |
| `verification.verify` | メールアドレスを確認するハンドラー | [verification emails](verification.md#sending-verification-links) 内のリンク |

```go
route.Get("/login", sessions.Create).Name("login")
```

<a name="logging-users-in"></a>
<!-- ## Logging users in -->
## Logging users in

<!-- Users log in through a form on your login page. The handler that the form posts to checks the user's email and password, then stores the user in the session, so your handlers can retrieve them on later requests. -->
ユーザーはログインページのフォームからログインします。フォームの送信先のハンドラーは、ユーザーのメールアドレスとパスワードを確認し、ユーザーをセッションに保存します。これにより、以降のリクエストでハンドラーがそのユーザーを取得できます。

<a name="attempting-a-login"></a>
<!-- ### Attempting a login -->
### Attempting a login

<!-- In that handler, validate the form and pass the email and password to `auth.Attempt`. It finds the user, checks the password, and logs them in: -->
そのハンドラーでフォームをバリデーションし、メールアドレスとパスワードを `auth.Attempt` に渡します。ユーザーを検索し、パスワードを確認して、ログインさせます。

```go
package sessions

import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type Login struct {
	Email    string `json:"email"`
	Password string `json:"password"`
	Remember bool   `json:"remember"`
}

func (Login) Rules() validation.Rules {
	return validation.Rules{
		"email":    {rule.Required, rule.Email},
		"password": {rule.Required},
	}
}

func Store(r *web.Request) *web.Response {
	var form Login
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	if err := auth.Attempt(r, form.Email, form.Password, form.Remember); err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntended("/dashboard")
}
```

<!-- When the email or password is wrong, `Attempt` returns a [validation](validation.md) error. The browser goes back to the form with "These credentials do not match our records." on the `email` field, and a JSON client gets a `422`. If you set the middleware's `Username`, the error goes on that field instead, so give the form field the same name. -->
メールアドレスまたはパスワードが間違っている場合、`Attempt` は [validation](validation.md) エラーを返します。ブラウザーはフォームに戻り、`email` フィールドに「これらの認証情報は登録情報と一致しません。」と表示されます。JSON クライアントには `422` が返されます。ミドルウェアの `Username` を設定した場合は、代わりにそのフィールドにエラーが表示されるため、フォームのフィールドにも同じ名前を付けてください。

<!-- On success, `Attempt` gives the session a new ID and stores the user in it. `auth.RedirectIntended` sends the user to the page they tried to visit before [`Authenticate`](#redirecting-guests) sent them to log in, or else to the path you give it. -->
成功すると、`Attempt` はセッションに新しい ID を割り当て、ユーザーをセッションに保存します。`auth.RedirectIntended` は、[`Authenticate`](#redirecting-guests) によってログインへ誘導される前にユーザーがアクセスしようとしたページへユーザーをリダイレクトします。そのページがない場合は、指定したパスへリダイレクトします。

<!-- When you raise `BCRYPT_ROUNDS`, `Attempt` also replaces the user's hash with one made with the new rounds, as [Hashing](hashing.md#determining-if-a-password-needs-to-be-rehashed) describes. -->
`BCRYPT_ROUNDS` を増やすと、[Hashing](hashing.md#determining-if-a-password-needs-to-be-rehashed) で説明されているように、`Attempt` はユーザーのハッシュも新しいラウンド数で作成したものに置き換えます。

<!--
> [!NOTE]
> Throttle your login route, so an attacker can't try thousands of passwords a minute. [Rate limiting](rate-limiting.md#counting-only-some-attempts) shows a login handler that allows 5 failed attempts a minute.
-->
> [!NOTE]
> 攻撃者が1分間に何千ものパスワードを試せないように、ログインルートにレート制限を設けてください。[Rate limiting](rate-limiting.md#counting-only-some-attempts) では、1分間に 5 回の失敗を許容するログインハンドラーを紹介しています。

<a name="remembering-users"></a>
<!-- ### Remembering users -->
### Remembering users

<!-- Many applications show a "remember me" checkbox on their login form. Pass its value to `Attempt`, as the handler above does. A remembered user gets an encrypted cookie, `remember_web`, that lasts 400 days. After their session ends, the cookie logs them in again on their next visit. -->
多くのアプリケーションでは、ログインフォームに「ログイン状態を保持する」チェックボックスを表示します。上のハンドラーと同様に、その値を `Attempt` に渡してください。ログイン状態を保持するユーザーには、400 日間有効な暗号化された Cookie、`remember_web` が発行されます。セッションが終了した後も、次回のアクセス時にこの Cookie によって再びログインします。

<a name="logging-in-a-user-you-already-have"></a>
<!-- ### Logging in a user you already have -->
### Logging in a user you already have

<!-- To log in a user without checking a password, such as one who just signed up, pass them to `auth.Login`. The last argument says whether to remember them: -->
登録直後のユーザーなどを、パスワードを確認せずにログインさせるには、そのユーザーを `auth.Login` に渡します。最後の引数は、ログイン状態を保持するかどうかを指定します。

```go
package registrations

import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/hash"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type SignUp struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (SignUp) Rules() validation.Rules {
	return validation.Rules{
		"name":     {rule.Required, rule.Max(255)},
		"email":    {rule.Required, rule.Email, rule.Unique("users", "email")},
		"password": {rule.Required, rule.Min(8), rule.Max(72), rule.Confirmed},
	}
}

func Store(r *web.Request) *web.Response {
	var form SignUp
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	hashed, err := hash.Make(r, form.Password)
	if err != nil {
		return web.Fail(err)
	}

	user := models.User{Name: form.Name, Email: form.Email, Password: hashed}
	if err := model.Create(r, &user); err != nil {
		return web.Fail(err)
	}

	if err := auth.Login(r, &user, false); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("dashboard")
}
```

<!-- [Hash](hashing.md) the password before you store it, so the plain text never reaches your database. -->
パスワードを保存する前に[Hash](hashing.md)して、平文がデータベースに渡らないようにします。

<a name="handling-a-failed-login-yourself"></a>
<!-- ### Handling a failed login yourself -->
### Handling a failed login yourself

<!-- `Attempt` calls `auth.Validate`, then `auth.Login`. When you'd like to decide what a failed login does, call both functions yourself. `Validate` returns the user whose email and password match, without logging them in, or nil. -->
`Attempt`は`auth.Validate`を呼び出し、次に`auth.Login`を呼び出します。ログインに失敗したときの動作を自分で決めたい場合は、両方の関数を自分で呼び出してください。`Validate`は、メールアドレスとパスワードが一致するユーザーをログインさせずに返すか、nilを返します。

<!-- For example, say your `users` table has a nullable `suspended_at` column, which your `User` holds in a `SuspendedAt *time.Time` field. This handler, for the `Login` form [above](#attempting-a-login), logs failed attempts and tells suspended users why they can't log in: -->
たとえば、`users`テーブルにnullを許容する`suspended_at`カラムがあり、`User`がその値を`SuspendedAt *time.Time`フィールドに保持しているとします。[above](#attempting-a-login)の`Login`フォーム用のこのハンドラーは、失敗したログイン試行をログに記録し、利用停止中のユーザーにログインできない理由を伝えます。

```go
import (
	"log/slog"

	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Store(r *web.Request) *web.Response {
	var form Login
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	user, err := auth.Validate[models.User](r, form.Email, form.Password)
	if err != nil {
		return web.Fail(err)
	}
	if user == nil {
		slog.InfoContext(r, "failed login", "email", form.Email)

		return web.Invalid("email", "These credentials do not match our records.")
	}
	if user.SuspendedAt != nil {
		return web.Invalid("email", "This account has been suspended.")
	}

	if err := auth.Login(r, user, form.Remember); err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntended("/dashboard")
}
```

<a name="retrieving-the-logged-in-user"></a>
<!-- ## Retrieving the logged-in user -->
## Retrieving the logged-in user

<!-- Most pages need the user who's looking at them, to greet them by name or to show their own orders. In a handler, `r.User` returns the logged-in user, or nil for a guest. Name your user type in brackets: -->
ほとんどのページでは、名前で挨拶したり、そのユーザー自身の注文を表示したりするために、閲覧しているユーザーの情報が必要です。ハンドラーでは、`r.User`がログイン中のユーザーを返し、ゲストの場合はnilを返します。角括弧内にユーザーの型を指定してください。

```go
package dashboard

import (
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	user := r.User[models.User]()

	return inertia.Render("Dashboard", inertia.Props{"name": user.Name})
}
```

<!-- On a route that [`Authenticate`](#protecting-routes) protects, the user is never nil. The session middleware loads the user before your handler runs, so `r.User` returns no error. -->
[`Authenticate`](#protecting-routes)で保護されているルートでは、ユーザーがnilになることはありません。セッションミドルウェアがハンドラーの実行前にユーザーを読み込むため、`r.User`はエラーを返しません。

<!-- Code below the handler reads the user from its `ctx` with `auth.User`, so it doesn't need the user as an argument: -->
ハンドラーより下位のコードは、`auth.User`を使って自身の`ctx`からユーザーを読み込むため、ユーザーを引数として受け取る必要がありません。

```go
package dashboard

import (
	"context"

	"github.com/laravel/go-framework/auth"

	"app/models"
)

func greeting(ctx context.Context) string {
	if user := auth.User[models.User](ctx); user != nil {
		return "Welcome back, " + user.Name
	}

	return "Welcome"
}
```

<!-- New applications wrap this call in `models.CurrentUser`, in `models/user.go`, so code that reads the user doesn't repeat the type in brackets: -->
新しいアプリケーションでは、この呼び出しを`models/user.go`内の`models.CurrentUser`でラップしているため、ユーザーを読み込むコードで角括弧内の型を繰り返し指定する必要がありません。

```go
func CurrentUser(ctx context.Context) *User {
	return auth.User[User](ctx)
}
```

<!-- Pass it the request in a handler, as in `models.CurrentUser(r)`, or the `ctx` of the code below it. -->
ハンドラーでは`models.CurrentUser(r)`のようにリクエストを渡し、それより下位のコードではそのコードの`ctx`を渡します。

<!-- The dashboard's handler would call `greeting(r)`. The same call works in a [listener](events.md), where `auth.User` returns the user who dispatched the event. -->
ダッシュボードのハンドラーでは `greeting(r)` を呼び出します。同じ呼び出しは [listener](events.md) でも機能し、そこでは `auth.User` がイベントをディスパッチしたユーザーを返します。

<!-- A [queued job](queues.md), a command, and a scheduled task have no logged-in user, so `auth.User` panics there. Code that they share with your handlers takes the user as an argument instead, as [Business logic](structure.md#business-logic) shows, so its signature says whose behalf it acts on. For example, this job publishes a post through the same `posts.Publish` function that the post's handler calls: -->
[queued job](queues.md)、コマンド、スケジュールされたタスクにはログイン中のユーザーがいないため、そこで `auth.User` を呼び出すとパニックが発生します。これらとハンドラーで共有するコードは、[Business logic](structure.md#business-logic) に示すように、代わりにユーザーを引数として受け取ります。そのため、そのシグネチャから誰の代理で処理を行うかがわかります。たとえば、このジョブは投稿のハンドラーが呼び出すのと同じ `posts.Publish` 関数を通じて投稿を公開します。

```go
package jobs

import (
	"context"

	"app/models"
	"app/posts"
)

type PublishPost struct {
	Author models.User `queue:"model"`
	Post   models.Post `queue:"model"`
}

func (j PublishPost) Handle(ctx context.Context) error {
	return posts.Publish(ctx, &j.Author, &j.Post)
}
```

<!-- Here `app/posts` stands for a package of your own. `posts.Publish` checks that the author may publish the post by calling the [ability](authorization.md#checking-types-other-than-users) with them, so the check works the same in the handler and in the job. -->
ここで `app/posts` は独自のパッケージを表します。`posts.Publish` は著者と投稿を渡して [ability](authorization.md#checking-types-other-than-users) を呼び出し、著者にその投稿の公開が許可されているかを確認するため、ハンドラーとジョブで同じようにチェックが機能します。

<!-- Some code reads the logged-in user from the context rather than taking one, such as a [listener](events.md) that records who published a post in an activity log. When a job or a command runs code like that, log the user in with `auth.WithUser`. It returns a copy of the context in which the user is logged in, so `auth.User`, `auth.Check`, and `auth.Authorize` work as they do in a request: -->
投稿を公開したユーザーをアクティビティログに記録する [listener](events.md) など、ユーザーを引数として受け取る代わりに、コンテキストからログイン中のユーザーを読み取るコードもあります。ジョブやコマンドでそのようなコードを実行する場合は、`auth.WithUser` でユーザーをログインさせます。これはユーザーがログインした状態のコンテキストのコピーを返すため、`auth.User`、`auth.Check`、`auth.Authorize` がリクエスト内と同じように機能します。

```go
func (j PublishPost) Handle(ctx context.Context) error {
	ctx = auth.WithUser(ctx, &j.Author)

	return posts.Publish(ctx, &j.Author, &j.Post)
}
```

<!-- In a [view](templates.md), `user` returns the logged-in user, or nothing for a guest, so a layout can show the user without each handler passing it in. The `auth` and `guest` functions report whether the visitor is logged in or a guest: -->
[view](templates.md) では、`user` がログイン中のユーザーを返し、ゲストの場合は何も返さないため、各ハンドラーからユーザーを渡さなくてもレイアウトでユーザーを表示できます。`auth` 関数と `guest` 関数は、訪問者がログインしているか、ゲストであるかを示します。

```html
{{with user}}
    <span>Signed in as {{.Name}}</span>
{{else}}
    <a href="{{route "login"}}">Log in</a>
{{end}}
```

<!-- To learn more about checking the user and their abilities in a view, check out the templates guide's section on [users and abilities](templates.md#users-and-abilities). -->
ビューでユーザーとその権限を確認する方法について詳しくは、テンプレートガイドの [users and abilities](templates.md#users-and-abilities) のセクションを参照してください。

<!-- `auth.Check` reports whether a user is logged in, and `auth.ID` returns the user's ID as text, or `""` for a guest and for a job that hasn't called `auth.WithUser`. Both take the context too, so they work in [middleware](middleware.md), in your Inertia middleware's `Share` function, and in the code they call. -->
`auth.Check` はユーザーがログインしているかどうかを示し、`auth.ID` はユーザーの ID をテキストとして返します。ゲストの場合や、`auth.WithUser` を呼び出していないジョブの場合は `""` を返します。どちらもコンテキストを受け取るため、[middleware](middleware.md)、Inertia ミドルウェアの `Share` 関数、およびそれらが呼び出すコードで機能します。

<a name="protecting-routes"></a>
<!-- ## Protecting routes -->
## Protecting routes

<!-- The `auth.Authenticate` middleware lets only logged-in users through. Attach it to a group of routes in your route file: -->
`auth.Authenticate` ミドルウェアは、ログイン中のユーザーだけを通過させます。ルートファイル内のルートグループに適用します。

```go
package routes

import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/routing"

	"app/handlers/dashboard"
	"app/handlers/settings"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
		route.Get("/dashboard", dashboard.Show).Name("dashboard")
		route.Get("/settings", settings.Show)
	})
}
```

<a name="redirecting-guests"></a>
<!-- ### Redirecting guests -->
### Redirecting guests

<!-- `Authenticate` sends a guest to the route named [`login`](#naming-pages). If the guest was visiting a page with `GET`, `Authenticate` stores that page's URL in the session, so `auth.RedirectIntended` can send them there once they log in. A request that expects JSON, or an application without a `login` route, gets a `401` instead. -->
`Authenticate` はゲストを [`login`](#naming-pages) という名前のルートにリダイレクトします。ゲストが `GET` でページにアクセスしていた場合、`Authenticate` はそのページの URL をセッションに保存するため、ログイン後に `auth.RedirectIntended` でそのページにリダイレクトできます。JSON を期待するリクエストの場合、またはアプリケーションに `login` ルートがない場合は、代わりに `401` が返されます。

<!-- A handler or a form may also send a guest to the login page by failing with `auth.ErrUnauthenticated`. -->
ハンドラーやフォームでも、`auth.ErrUnauthenticated` で失敗することでゲストをログインページにリダイレクトできます。

<a name="pages-for-guests-only"></a>
<!-- ### Pages for guests only -->
### Pages for guests only

<!-- The `auth.RedirectIfAuthenticated` middleware sends logged-in users to the route named `dashboard`, or else `home`, or else `/`. Use it for pages that only guests need, such as the login page: -->
`auth.RedirectIfAuthenticated` ミドルウェアは、ログイン済みのユーザーを `dashboard` という名前のルートにリダイレクトし、それがなければ `home`、それもなければ `/` にリダイレクトします。ログインページなど、ゲストだけが必要とするページに使用してください。

```go
route.Middleware(auth.RedirectIfAuthenticated{}).Group(func(route *routing.Router) {
	route.Get("/login", sessions.Create).Name("login")
	route.Post("/login", sessions.Store)
})
```

<a name="logging-out"></a>
<!-- ## Logging out -->
## Logging out

<!-- To log the user out, call `auth.Logout`. It removes the session's data, gives the session a new ID and CSRF token, and logs out the user's "remember me" cookies on every device: -->
ユーザーをログアウトさせるには、`auth.Logout` を呼び出します。セッションのデータを削除し、セッションに新しい ID と CSRF トークンを割り当て、すべてのデバイスでユーザーの「ログイン状態を保持する」Cookie をログアウトさせます。

```go
import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/web"
)

func Destroy(r *web.Request) *web.Response {
	if err := auth.Logout(r); err != nil {
		return web.Fail(err)
	}

	inertia.ClearHistory(r)

	return web.Redirect("/")
}
```

<!-- After a logout, the browser's back button can still show pages the user saw while logged in. With [Inertia](inertia.md#history-encryption), turn on history encryption in your Inertia middleware and call `inertia.ClearHistory`, as above, so the back button can't restore those pages. Without Inertia, leave out the `ClearHistory` call. -->
ログアウト後も、ブラウザーの戻るボタンで、ログイン中に閲覧したページが表示されることがあります。[Inertia](inertia.md#history-encryption) を使用している場合は、Inertia ミドルウェアで履歴の暗号化を有効にし、上記のように `inertia.ClearHistory` を呼び出して、戻るボタンでそれらのページを復元できないようにしてください。Inertia を使用していない場合は、`ClearHistory` の呼び出しを省略してください。

<a name="logging-out-other-devices"></a>
<!-- ### Logging out other devices -->
### Logging out other devices

<!-- A user who stayed logged in on a shared computer may want to log out there from their own device. To log the user out on their other devices and keep this one logged in, ask for their password and pass it to `auth.UpdatePassword`. Hashing the same password again gives a new hash, and when the hash changes, every other session and "remember me" cookie stops working: -->
共有コンピューターでログインしたままにしたユーザーは、自分のデバイスからそのコンピューターをログアウトさせたい場合があります。このデバイスのログイン状態を維持しながら、ほかのデバイスでユーザーをログアウトさせるには、パスワードの入力を求め、それを `auth.UpdatePassword` に渡します。同じパスワードを再びハッシュ化すると新しいハッシュが生成され、ハッシュが変わると、ほかのすべてのセッションと「ログイン状態を保持する」Cookie が機能しなくなります。

```go
import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type LogoutOtherDevices struct {
	Password string `json:"password"`
}

func (LogoutOtherDevices) Rules() validation.Rules {
	return validation.Rules{"password": {rule.Required, auth.CurrentPassword}}
}

func LogoutOthers(r *web.Request) *web.Response {
	var form LogoutOtherDevices
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	if err := auth.UpdatePassword(r, form.Password); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "You're logged out on your other devices.")

	return web.Back()
}
```

<!-- The [`auth.CurrentPassword`](validation.md#current-password) rule rejects the form when the field doesn't match the logged-in user's password. -->
[`auth.CurrentPassword`](validation.md#current-password) ルールは、フィールドがログイン中のユーザーのパスワードと一致しない場合にフォームを拒否します。

<a name="changing-a-password"></a>
<!-- ## Changing a password -->
## Changing a password

<!-- To change the logged-in user's password, call `auth.UpdatePassword`. It hashes the password, stores the hash, and keeps the current device logged in. Ask for the current password too, so someone who finds the user's laptop unlocked can't take over the account: -->
ログイン中のユーザーのパスワードを変更するには、`auth.UpdatePassword` を呼び出します。パスワードをハッシュ化してそのハッシュを保存し、現在のデバイスのログイン状態を維持します。ロックされていないユーザーのノートパソコンを見つけた人がアカウントを乗っ取れないように、現在のパスワードの入力も求めてください。

```go
import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type UpdatePassword struct {
	CurrentPassword string `json:"current_password"`
	Password        string `json:"password"`
}

func (UpdatePassword) Authorize(r *web.Request) error {
	return auth.Authenticated(r)
}

func (UpdatePassword) Rules() validation.Rules {
	return validation.Rules{
		"current_password": {rule.Required, auth.CurrentPassword},
		"password":         {rule.Required, rule.Min(8), rule.Max(72), rule.Confirmed},
	}
}

func Update(r *web.Request) *web.Response {
	var form UpdatePassword
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	if err := auth.UpdatePassword(r, form.Password); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Password updated.")

	return web.Back()
}
```

<!-- The form's [`Authorize`](validation.md#authorizing-the-request) method sends a guest to the login page before the form is validated, and `rule.Max(72)` keeps passwords within what bcrypt [reads](hashing.md#password-length). -->
フォームの [`Authorize`](validation.md#authorizing-the-request) メソッドは、フォームが検証される前にゲストをログインページへ送り、`rule.Max(72)` はパスワードを bcrypt が[reads](hashing.md#password-length)範囲内に収めます。

<!-- Changing a password logs the user out of every other session and "remember me" cookie, including any an attacker is using. This happens whenever the stored hash changes, even when you store it another way, such as from a command. -->
パスワードを変更すると、攻撃者が使用しているものも含め、ほかのすべてのセッションと「ログイン状態を保持する」Cookie からユーザーがログアウトされます。これは保存されたハッシュが変更されるたびに起こり、コマンドから保存するなど、別の方法で保存した場合も同様です。

<a name="choosing-who-can-log-in"></a>
<!-- ## Choosing who can log in -->
## Choosing who can log in

<!-- To stop some users from logging in, such as suspended accounts, give the session middleware users of your own. They implement `auth.Users`. Its `FindForLogin` method finds the user who logs in with an email, and its `Find` method loads the logged-in user on every later request. Leave a user out of `FindForLogin` to keep them from logging in. Leave them out of `Find` too, to log them out if they're already logged in. -->
停止されたアカウントなど、一部のユーザーがログインできないようにするには、セッションミドルウェアに独自のユーザー実装を渡します。この実装は `auth.Users` を実装します。その `FindForLogin` メソッドはメールアドレスでログインするユーザーを検索し、`Find` メソッドはそれ以降の各リクエストでログイン済みのユーザーを読み込みます。ユーザーがログインできないようにするには、`FindForLogin` の検索対象からそのユーザーを除外します。すでにログインしている場合にログアウトさせるには、`Find` の検索対象からも除外します。

<!-- The shortest way to write them is to embed `auth.ModelUsers`, which has every method, and replace the two finders. These users, in `models/users.go`, leave out users whose `suspended_at` column is set: -->
これらを最も短く記述する方法は、すべてのメソッドを備えた `auth.ModelUsers` を埋め込み、2つの検索メソッドを置き換えることです。`models/users.go` にあるこのユーザー実装は、`suspended_at` カラムが設定されているユーザーを除外します。

```go
package models

import (
	"context"

	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/model"
)

type Users struct {
	auth.ModelUsers[User]
}

func (Users) Find(ctx context.Context, id string) (*User, error) {
	user, err := model.Query[User]().WhereNull("suspended_at").Find(ctx, id)

	return auth.Found(&user, err)
}

func (Users) FindForLogin(ctx context.Context, email string) (*User, error) {
	user, err := model.Query[User]().WhereNull("suspended_at").Where("email", "=", email).First(ctx)

	return auth.Found(&user, err)
}
```

<!-- `auth.Found` turns a query that found no row into nil, which the methods return for a user who can't log in. Then give the middleware your users in `bootstrap/app.go`: -->
`auth.Found` は、行が見つからなかったクエリの結果を nil に変換します。これらのメソッドは、ログインできないユーザーに対して nil を返します。続いて、`bootstrap/app.go` でミドルウェアに独自のユーザー実装を渡します。

```go
m.Web.Append(auth.Session[models.User]{Users: models.Users{}})
```

<a name="authenticating-requests-without-a-session"></a>
<!-- ## Authenticating requests without a session -->
## Authenticating requests without a session

<!-- An API client, such as a mobile app or another server, sends an API token with each request instead of a session cookie. To authenticate those requests, write a request guard. A request guard is a function that returns the user whose API token the request carries, or nil. -->
モバイルアプリや別のサーバーなどの API クライアントは、セッション Cookie の代わりに、各リクエストで API トークンを送信します。これらのリクエストを認証するには、リクエストガードを記述します。リクエストガードは、リクエストに含まれる API トークンの所有者であるユーザー、または nil を返す関数です。

<!-- Store a hash of each API token rather than the API token itself, so a leaked database doesn't leak working tokens. A SHA-256 hash is enough for a long random token, and unlike a bcrypt hash, the database can look a row up by it. For example, say your `users` table has an `api_token` column that holds the SHA-256 hash. This guard, in `handlers/apitokens/apitokens.go`, reads the API token from the `Authorization: Bearer` header: -->
データベースが漏えいしても使用可能なトークンが漏えいしないように、各 API トークン自体ではなく、そのハッシュを保存します。長いランダムなトークンには SHA-256 ハッシュで十分であり、bcrypt ハッシュとは異なり、データベースはそのハッシュを使って行を検索できます。たとえば、`users` テーブルに SHA-256 ハッシュを保持する `api_token` カラムがあるとします。`handlers/apitokens/apitokens.go` にあるこのガードは、`Authorization: Bearer` ヘッダーから API トークンを読み取ります。

```go
package apitokens

import (
	"crypto/sha256"
	"encoding/hex"

	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func User(r *web.Request) (*models.User, error) {
	token := r.BearerToken()
	if token == "" {
		return nil, nil
	}
	sum := sha256.Sum256([]byte(token))

	user, err := model.Query[models.User]().Where("api_token", "=", hex.EncodeToString(sum[:])).First(r)

	return auth.Found(&user, err)
}
```

<!-- To protect routes with the guard, use `auth.Via`, which runs it for each request: -->
ガードでルートを保護するには、リクエストごとにガードを実行する `auth.Via` を使用します。

```go
func API(route *routing.Router, cfg *config.Config) {
	route.Middleware(auth.Via(apitokens.User)).Get("/me", users.Me)
}
```

<!-- If the guard returns nil, the request gets what `Authenticate` gives a guest: a `401` on an API route. Otherwise, `r.User`, `auth.Can`, and the other functions return the guard's user in your handlers: -->
ガードが nil を返す場合、リクエストには `Authenticate` がゲストに返すものが返されます。API ルートでは `401` です。それ以外の場合、ハンドラー内では `r.User`、`auth.Can`、およびその他の関数がガードのユーザーを返します。

```go
func Me(r *web.Request) *web.Response {
	return web.JSON(r.User[models.User]())
}
```

<!-- A request guard needs no session, so it works on routes in the `api` group. Because there's no session there, `Attempt`, `Login`, `Logout`, and `UpdatePassword` fail on those routes. -->
リクエストガードはセッションを必要としないため、`api` グループのルートで動作します。そこにはセッションがないため、これらのルートでは `Attempt`、`Login`、`Logout`、`UpdatePassword` は失敗します。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To send a test request as a logged-in user, use `ActingAs` on the test client: -->
ログイン済みユーザーとしてテストリクエストを送信するには、テストクライアントで `ActingAs` を使用します。

```go
package feature_test

import (
	"testing"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestTheDashboardGreetsTheUser(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User, func(u *models.User) { u.Name = "Taylor" })

	client.ActingAs(&user).Get("/dashboard").AssertOK().AssertSee("Taylor")
}
```

<!-- `ActingAs` works on routes that a [request guard](#authenticating-requests-without-a-session) protects too, without running the guard. To call code of your own as the user, without a request, pass it the client's context, such as `greeting(client.ActingAs(&user).Context())`. -->
`ActingAs` は、[request guard](#authenticating-requests-without-a-session) が保護するルートでも、ガードを実行せずに動作します。リクエストを行わずに、そのユーザーとして独自のコードを呼び出すには、`greeting(client.ActingAs(&user).Context())` のようにクライアントのコンテキストを渡します。

<!-- The [`User` factory](factories.md) in new applications creates a user whose password is `password`. To test logging in itself, create one and post to your login route. The client keeps the response's cookies, and with them the session, for its next request: -->
新しいアプリケーションの [`User` factory](factories.md) は、パスワードが `password` のユーザーを作成します。ログイン自体をテストするには、ユーザーを作成し、ログインルートに POST します。クライアントは次のリクエストのために、レスポンスの Cookie と、それに伴うセッションを保持します。

```go
import "net/url"

func TestUsersCanLogIn(t *testing.T) {
	client := tests.New(t)
	client.Create(factories.User, func(u *models.User) { u.Email = "taylor@laravel.com" })

	client.Post("/login", url.Values{"email": {"taylor@laravel.com"}, "password": {"password"}}).
		AssertRedirect("/dashboard").
		AssertAuthenticated()

	client.Get("/dashboard").AssertOK()
}
```

<!-- `AssertAuthenticated` checks that the session has a logged-in user once the request has finished, `AssertAuthenticatedAs(&user)` checks which user, by ID, and `AssertGuest` checks that it has none, such as after logging out or a failed login. To check that a login remembered the user, use `AssertCookiePresent("remember_web")`. The three authentication assertions read the session. `ActingAs` logs its user in without the session, so a request from `ActingAs` counts as a guest in these assertions unless the handler logs a user in. -->
`AssertAuthenticated` はリクエストの完了後にセッションにログイン済みユーザーが存在することを確認し、`AssertAuthenticatedAs(&user)` はそのユーザーが誰であるかを ID で確認し、`AssertGuest` はログアウト後やログイン失敗後などに、セッションにログイン済みユーザーが存在しないことを確認します。ログイン時にユーザーが記憶されたことを確認するには、`AssertCookiePresent("remember_web")` を使用します。これら3つの認証アサーションはセッションを読み取ります。`ActingAs` はセッションを使用せずにユーザーをログインさせるため、ハンドラーがユーザーをログインさせない限り、`ActingAs` からのリクエストはこれらのアサーションではゲストとして扱われます。
