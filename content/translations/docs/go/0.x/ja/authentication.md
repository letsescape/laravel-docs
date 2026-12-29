<!-- # Authentication -->
# Authentication

- [Introduction](#introduction)
- [Setting up](#setting-up)
    - [Your user type](#your-user-type)
    - [The session middleware](#the-session-middleware)
    - [Finding users yourself](#finding-users-yourself)
    - [Naming pages](#naming-pages)
- [Logging users in](#logging-users-in)
    - [Attempting a login](#attempting-a-login)
    - [Throttling login attempts](#throttling-login-attempts)
    - [Remembering users](#remembering-users)
    - [Logging in a user you already have](#logging-in-a-user-you-already-have)
    - [Handling a failed login yourself](#handling-a-failed-login-yourself)
- [Retrieving the logged-in user](#retrieving-the-logged-in-user)
- [Protecting routes](#protecting-routes)
    - [Redirecting guests](#redirecting-guests)
    - [Pages for guests only](#pages-for-guests-only)
- [Logging out](#logging-out)
    - [Logging out the current device](#logging-out-the-current-device)
    - [Logging out other devices](#logging-out-other-devices)
- [Password confirmation](#password-confirmation)
- [Changing a password](#changing-a-password)
- [Stateless authentication](#stateless-authentication)
    - [Fallback guards](#fallback-guards)
    - [Optional authentication](#optional-authentication)
- [Events](#events)
    - [Dispatching the `Registered` event](#dispatching-the-registered-event)
    - [Event payloads and listener behavior](#event-payloads-and-listener-behavior)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel includes session-based authentication for checking passwords, keeping users logged in with the [session](session.md) and a "remember me" cookie, [resetting forgotten passwords](passwords.md), and [verifying email addresses](verification.md). Your application provides the pages and forms. If you'd like users to log in with Google, GitHub, or Microsoft, check out the [social login guide](social-login.md). -->
Laravelは、パスワードの確認、[session](session.md)と「ログイン状態を保持する」クッキーによるログイン状態の維持、[resetting forgotten passwords](passwords.md)、[verifying email addresses](verification.md)に対応したセッションベースの認証を備えています。ページとフォームはアプリケーションで用意します。Google、GitHub、Microsoftでログインできるようにするには、[social login guide](social-login.md)を参照してください。

<!-- Authentication works through a "guard" and a "user provider". The guard identifies the user for each incoming request, while the provider loads that user from storage, typically your `users` table. The `auth.Session` middleware uses a cookie on `web` routes. On `api` routes, you may [issue personal access tokens or share your frontend's session](api-authentication.md). -->
認証は「ガード」と「ユーザプロバイダ」を通じて動作します。ガードは受信リクエストごとにユーザを識別し、プロバイダはストレージ（通常は`users`テーブル）からそのユーザを読み込みます。`auth.Session`ミドルウェアは`web`ルートでCookieを使用します。`api`ルートでは、パーソナルアクセストークンを発行するか、フロントエンドのセッションを共有できます（[issue personal access tokens or share your frontend's session](api-authentication.md)）。

<!-- Once authentication determines who the user is, [authorization](authorization.md) decides which actions they may perform. -->
認証でユーザーを識別した後、[authorization](authorization.md)によって、そのユーザーが実行できる操作を決定します。

<a name="setting-up"></a>
<!-- ## Setting up -->
## Setting up

<!-- New applications include a `User` model, a migration for the `users` table, and the session middleware in `bootstrap/app.go`, while leaving the login, registration, and logout routes up to your application. The sections below walk through each piece so you can customize them (for example, logging users in by username instead of email). -->
新しいアプリケーションには、`User`モデル、`users`テーブルのマイグレーション、`bootstrap/app.go`内のセッションミドルウェアが含まれていますが、ログイン、登録、ログアウトのルートはアプリケーション側で用意します。以下のセクションでは、それぞれの要素を順に説明し、カスタマイズできるようにします（たとえば、メールアドレスの代わりにユーザー名でユーザーをログインさせるなど）。

<a name="your-user-type"></a>
<!-- ### Your user type -->
### Your user type

<!-- Your user is a [model](models.md) that implements `auth.Authenticatable`. Its methods return the user's ID, the password's [hash](hashing.md), and the remember token. The `User` model in new applications, in `models/user.go`, looks like this: -->
ユーザーは、`auth.Authenticatable`を実装する[model](models.md)です。そのメソッドは、ユーザーの ID、パスワードの[hash](hashing.md)、および remember トークンを返します。新しいアプリケーションの`models/user.go`にある`User`モデルは、次のようになっています。

```go
package models

import (
	"strconv"
	"time"
)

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

func (u User) AuthIdentifier() string {
	return strconv.FormatInt(u.ID, 10)
}

func (u User) AuthPassword() string {
	return u.Password
}

func (u User) AuthRememberToken() string {
	if u.RememberToken == nil {
		return ""
	}

	return *u.RememberToken
}
```

<!-- The `json:"-"` tags keep the password hash and the remember token out of every page and JSON response that holds a user, so keep them when you add fields of your own. -->
`json:"-"`タグは、ユーザーを含むすべてのページと JSON レスポンスにパスワードのハッシュと remember トークンが含まれないようにします。そのため、独自のフィールドを追加する際も、これらのタグを残してください。

<!-- The `users` table needs a `password` column and a nullable `remember_token` column. The [migration](migrations.md) in new applications creates both: -->
`users`テーブルには、`password`カラムと、NULLを許容する`remember_token`カラムが必要です。新しいアプリケーションの[migration](migrations.md)は、両方を作成します。

```go
package migrations

import (
	"context"

	"go.laravel.com/schema"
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
`auth.Session`ミドルウェアは、ログイン中のユーザーIDをセッションに保持し、リクエストごとにユーザーを読み込みます。セッションが必要なため、`web`グループの`StartSession`の後に追加してください。新しいアプリケーションでは、`bootstrap/app.go`でこれを設定します。

```go
import (
	laravel "go.laravel.com"
	"go.laravel.com/auth"
	"go.laravel.com/config"

	"app/models"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Web.Append(auth.Session[models.User]{})
},
```

<!-- The type parameter names your user type. Without other settings, `auth.Session` finds users in that model's table, and users log in with their email address. To log them in by another column, like a username, set `Username`: -->
型パラメータはユーザーの型を指定します。他の設定がない場合、`auth.Session`はそのモデルのテーブルからユーザーを検索し、ユーザーはメールアドレスでログインします。ユーザー名など、別のカラムでログインさせるには、`Username`を設定します。

```go
m.Web.Append(auth.Session[models.User]{Username: "username"})
```

<!-- If you need to keep specific accounts (like suspended users) out of your application, you may [find users yourself](#finding-users-yourself) or check their account status during [login](#handling-a-failed-login-yourself). -->
特定のアカウント（利用停止中のユーザーなど）がアプリケーションを利用できないようにする必要がある場合は、[find users yourself](#finding-users-yourself)か、[login](#handling-a-failed-login-yourself)時にアカウントの状態を確認できます。

<!-- An application has one `auth.Session` middleware, for one user type. For roles such as administrators, store the role on your `User` model and check it in an [ability](authorization.md). -->
アプリケーションには、1つのユーザーの型に対して1つの`auth.Session`ミドルウェアがあります。管理者などのロールについては、`User`モデルにロールを保存し、[ability](authorization.md)で確認します。

<a name="finding-users-yourself"></a>
<!-- ### Finding users yourself -->
### Finding users yourself

<!-- Laravel finds the user who logs in, loads the logged-in user on each request, and stores new passwords with `auth.ModelUsers`, which reads and writes your user model's table. If you need to customize those queries, write a type that embeds `auth.ModelUsers` and replaces the methods you need. For example, if your `users` table has a nullable `suspended_at` column, this type in `models/users.go` excludes suspended accounts: -->
Laravelは、ユーザーモデルのテーブルを読み書きする`auth.ModelUsers`を使用して、ログインするユーザーを検索し、リクエストごとにログイン済みのユーザーを読み込み、新しいパスワードを保存します。これらのクエリをカスタマイズする必要がある場合は、`auth.ModelUsers`を埋め込み、必要なメソッドを置き換える型を作成します。たとえば、`users`テーブルにNULLを許容する`suspended_at`カラムがある場合、`models/users.go`内のこの型は利用停止中のアカウントを除外します。

```go
package models

import (
	"context"

	"go.laravel.com/auth"
	"go.laravel.com/model"
)

type Users struct {
	auth.ModelUsers[User]
}

func (Users) Find(ctx context.Context, id string) (*User, error) {
	user, err := model.Query[User]().WhereNull("suspended_at").Find(ctx, id)

	return &user, err
}

func (Users) FindForLogin(ctx context.Context, email string) (*User, error) {
	user, err := model.Query[User]().WhereNull("suspended_at").WhereEq("email", email).First(ctx)

	return &user, err
}

func (u Users) FindByEmail(ctx context.Context, email string) (*User, error) {
	return u.FindForLogin(ctx, email)
}
```

<!-- Then register the type in `bootstrap/app.go` with your user type as the type parameter: -->
次に、ユーザー型を型パラメータとして、`bootstrap/app.go`にその型を登録します。

```go
Users: []laravel.UserProvider{laravel.Users[models.User](models.Users{})},
```

<!-- Laravel then uses your type everywhere it finds users: logins through `auth.Session`, routes authenticated by a [request guard](#stateless-authentication), [password resets](passwords.md), and [email verification](verification.md). A suspended user who was already logged in is logged out on their next request. -->
以降、Laravelはユーザーを探すすべての場所で、この型を使用します。対象は、`auth.Session`によるログイン、[request guard](#stateless-authentication)で認証するルート、[password resets](passwords.md)、[email verification](verification.md)です。すでにログインしている停止中のユーザーは、次のリクエストでログアウトします。

<!-- When a query matches no row, return its error as it is, and Laravel treats the user as missing. To turn away a user your query did find, return `auth.ErrUserNotFound`. For example, this version of `Find` checks a `Suspended` method on the model instead of a column: -->
クエリに一致する行がない場合は、エラーをそのまま返してください。Laravelはユーザーが存在しないものとして扱います。クエリで見つかったユーザーを拒否するには、`auth.ErrUserNotFound`を返します。たとえば、次の`Find`は、カラムの代わりにモデルの`Suspended`メソッドを確認します。

```go
func (Users) Find(ctx context.Context, id string) (*User, error) {
	user, err := model.Find[User](ctx, id)
	if err != nil {
		return nil, err
	}
	if user.Suspended() {
		return nil, auth.ErrUserNotFound
	}

	return &user, nil
}
```

<a name="naming-pages"></a>
<!-- ### Naming pages -->
### Naming pages

<!-- Laravel needs to know which routes serve a few core authentication pages, so it can redirect guests to your login form and build password reset and email verification links. Laravel finds each of these pages by its [route name](routing.md#named-routes), so give the routes your application has these names: -->
Laravelは、ゲストをログインフォームにリダイレクトし、パスワードリセットやメール認証のリンクを作成するため、主要な認証ページを提供するルートを知る必要があります。各ページは[route name](routing.md#named-routes)で検索するため、アプリケーションにあるルートに次の名前を付けてください。

<!--
| Route name | Page | Who sends users there |
| --- | --- | --- |
| `login` | The login page | [`Authenticate`](#redirecting-guests), for guests |
| `dashboard`, or else `home` | The logged-in user's home | [`RedirectIfAuthenticated`](#pages-for-guests-only), for logged-in users |
| `password.confirm` | The form that confirms the user's current password | [`RequirePassword`](#password-confirmation) |
| `password.reset` | The form that sets a new password | The link in [password reset emails](passwords.md#sending-reset-links) |
| `two-factor.challenge` | The form that asks for a two-factor code | [`Attempt`](#attempting-a-login) and [`LoginWithTwoFactor`](two-factor-authentication.md#challenging-users-at-login) |
| `verification.notice` | The page that asks the user to verify their email | [`RequireVerifiedEmail`](verification.md#requiring-a-verified-email) |
| `verification.verify` | The handler that verifies the email | The link in [verification emails](verification.md#sending-verification-links) |
-->
| ルート名 | ページ | ユーザーを送る元 |
| --- | --- | --- |
| `login` | ログインページ | ゲストの場合は [`Authenticate`](#redirecting-guests) |
| `dashboard`、または `home` | ログイン済みユーザーのホーム | ログイン済みユーザーの場合は [`RedirectIfAuthenticated`](#pages-for-guests-only) |
| `password.confirm` | ユーザーの現在のパスワードを確認するフォーム | [`RequirePassword`](#password-confirmation) |
| `password.reset` | 新しいパスワードを設定するフォーム | [password reset emails](passwords.md#sending-reset-links)内のリンク |
| `two-factor.challenge` | 二要素認証コードを求めるフォーム | [`Attempt`](#attempting-a-login) と [`LoginWithTwoFactor`](two-factor-authentication.md#challenging-users-at-login) |
| `verification.notice` | ユーザーにメールアドレスの確認を求めるページ | [`RequireVerifiedEmail`](verification.md#requiring-a-verified-email) |
| `verification.verify` | メールアドレスを確認するハンドラ | [verification emails](verification.md#sending-verification-links)内のリンク |

<!-- For example, this route in `routes/web.go` names your login page: -->
たとえば、`routes/web.go`の次のルートは、ログインページに名前を付けます。

```go
route.Get("/login", sessions.Create).Name("login")
```

<!-- You don't need to name every page, only the ones your application has. For example, leave out `verification.notice` and `verification.verify` if your users don't verify their email. The links in Laravel's emails fill some parameters of their routes, so the `password.reset` route needs a `{token}` parameter, and the `verification.verify` route needs `{id}` and `{hash}`. -->
すべてのページに名前を付ける必要はなく、アプリケーションにあるページだけで構いません。たとえば、メール認証をしない場合は、`verification.notice`と`verification.verify`を省略してください。Laravelのメール内のリンクはルートの一部のパラメータを埋めるため、`password.reset`ルートには`{token}`パラメータが、`verification.verify`ルートには`{id}`と`{hash}`が必要です。

<a name="logging-users-in"></a>
<!-- ## Logging users in -->
## Logging users in

<!-- Users log in through a form on your login page. The handler that the form posts to checks the user's email and password, then stores the user in the session, so your handlers can retrieve them on later requests. -->
ユーザーはログインページのフォームでログインします。フォームのPOST先のハンドラは、メールアドレスとパスワードを確認してから、ユーザーをセッションに保存します。以降のリクエストでは、ハンドラからそのユーザーを取得できます。

<a name="attempting-a-login"></a>
<!-- ### Attempting a login -->
### Attempting a login

<!-- In that handler, validate the form and pass the email and password to `auth.Attempt`. It finds the user, checks the password, and logs them in: -->
そのハンドラでフォームをバリデーションし、メールアドレスとパスワードを`auth.Attempt`に渡してください。ユーザーを探し、パスワードを確認してログインします。

```go
package sessions

import (
	"go.laravel.com/auth"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

type Login struct {
	Email    string `json:"email" transform:"lowercase"`
	Password string `json:"password"`
	Remember bool   `json:"remember"`
}

func (f *Login) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required, rule.Email),
		rule.Field(&f.Password, rule.Required),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[Login]()
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Attempt(r, form.Email, form.Password, form.Remember); err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntendedRoute("dashboard")
}
```

<!-- When the email or password is wrong, `Attempt` returns a [validation](validation.md) error. The browser goes back to the form with "These credentials do not match our records." on the `email` field, and a JSON client gets a `422`. If you set `Username` on `auth.Session`, the error goes on that field instead, so give the form field the same name. -->
メールアドレスまたはパスワードが正しくない場合、`Attempt`は[validation](validation.md)エラーを返します。ブラウザは`email`フィールドに「These credentials do not match our records.」というエラーを表示してフォームに戻り、JSONクライアントには`422`を返します。`auth.Session`に`Username`を設定した場合、エラーはそのフィールドに付くため、フォームのフィールドにも同じ名前を付けてください。

<!-- If your login page also has a registration form, validate the login form with `r.ValidateIn[Login]("login")` instead of `r.Validate`. The credentials error then goes in the `login` error bag with the form's other errors, so a view reads it with `{{error "email" "login"}}`. To learn more, check out the validation guide's section on [pages with several forms](validation.md#pages-with-several-forms). -->
ログインページに登録フォームもある場合は、`r.Validate`の代わりに`r.ValidateIn[Login]("login")`でログインフォームをバリデーションしてください。認証情報のエラーは、フォームのほかのエラーと同じ`login`エラーバッグに入るため、ビューで`{{error "email" "login"}}`を使って読み取れます。詳細は、バリデーションガイドの[pages with several forms](validation.md#pages-with-several-forms)を参照してください。

<!-- On success, `Attempt` gives the session a new ID and stores the user in it. `auth.RedirectIntendedRoute` sends the user to the page they tried to visit before [`Authenticate`](#redirecting-guests) sent them to log in, or else to the named route you give it (`auth.RedirectIntended` falls back to a path string instead). -->
成功すると、`Attempt`はセッションに新しいIDを割り当て、ユーザーを保存します。`auth.RedirectIntendedRoute`は、[`Authenticate`](#redirecting-guests)がログインに送る前にユーザーが訪れようとしたページへ移動します。そのページがない場合は、指定した名前のルートへ移動します（`auth.RedirectIntended`は、代わりにパス文字列をフォールバック先に使います）。

<!-- Laravel hashes passwords with bcrypt by default, and also supports Argon2i and Argon2id. When you switch `HASH_DRIVER` or raise your hashing cost settings, `Attempt` hashes the user's password again with the new configuration the next time they log in, as [Hashing](hashing.md#determining-if-a-password-needs-to-be-rehashed) describes. -->
Laravelはデフォルトでbcryptを使用してパスワードをハッシュ化します。また、Argon2iとArgon2idもサポートしています。[Hashing](hashing.md#determining-if-a-password-needs-to-be-rehashed)で説明されているように、`HASH_DRIVER`を切り替えるかハッシュ化のコスト設定を引き上げると、`Attempt`はユーザーが次にログインしたときに、新しい設定でパスワードを再ハッシュ化します。

<a name="throttling-login-attempts"></a>
<!-- ### Throttling login attempts -->
### Throttling login attempts

<!-- To slow down password guessing, `auth.Attempt` and `auth.Validate` allow five attempts per minute for each login from the same [client network](middleware.md#trusting-proxies). Laravel counts attempts by IPv4 address or IPv6 `/64` network. To change the limit on your login form, call `auth.AttemptThrottled`: -->
パスワードの推測を遅らせるため、`auth.Attempt`と`auth.Validate`は、同じ[client network](middleware.md#trusting-proxies)からの各ログインについて、試行を1分あたり5回に制限します。LaravelはIPv4アドレスまたはIPv6の`/64`ネットワークごとに試行回数をカウントします。ログインフォームの制限を変更するには、`auth.AttemptThrottled`を呼び出します。

```go
package sessions

import (
	"go.laravel.com/auth"
	"go.laravel.com/rate"
	"go.laravel.com/web"
)

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[Login]()
	if err != nil {
		return web.Fail(err)
	}

	err = auth.AttemptThrottled(
		r,
		form.Email,
		form.Password,
		form.Remember,
		rate.PerMinute(3),
	)
	if err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntendedRoute("dashboard")
}
```

<!-- Laravel counts each attempt before checking the password and clears the count when the password matches. Once the user reaches the limit, Laravel sends them back to the form with a message on the login field telling them how many seconds to wait. JSON clients receive the same message with a `429` status. In this example, the user gets one attempt back every 20 seconds. -->
Laravelはパスワードを確認する前に各試行をカウントし、パスワードが一致するとカウントをクリアします。ユーザーが制限に達すると、Laravelはログインフィールドに待機する秒数を知らせるメッセージを表示して、ユーザーをフォームに戻します。JSONクライアントには、同じメッセージがステータス`429`とともに返されます。この例では、20秒ごとに試行可能回数が1回分回復します。

<!-- The limit ignores case, accents, and surrounding whitespace in the email address or username. If you run several servers, use a [shared cache](rate-limiting.md#cache-configuration) so they all enforce the same limit. -->
この制限では、メールアドレスやユーザー名の大文字と小文字、アクセント、前後の空白は区別されません。複数のサーバーを運用している場合は、すべてのサーバーで同じ制限を適用できるように[shared cache](rate-limiting.md#cache-configuration)を使用してください。

<!-- If the user has enabled [two-factor authentication](two-factor-authentication.md), Laravel redirects them to your challenge page before signing them in using the same login handler. Two-factor codes have their own rate limit, so starting a new login doesn't give an attacker additional guesses. -->
ユーザーが[two-factor authentication](two-factor-authentication.md)を有効にしている場合、Laravelは同じログインハンドラを使ってログインさせる前に、チャレンジページへリダイレクトします。二要素認証コードには独自のレート制限があるため、新たにログインを開始しても攻撃者の試行回数は増えません。

<a name="remembering-users"></a>
<!-- ### Remembering users -->
### Remembering users

<!-- Many applications show a "remember me" checkbox on their login form. Pass the checkbox's value to `Attempt` as its last argument: -->
多くのアプリケーションは、ログインフォームに「ログイン状態を保持する」チェックボックスを表示します。チェックボックスの値を`Attempt`の最後の引数に渡してください。

```go
if err := auth.Attempt(r, form.Email, form.Password, form.Remember); err != nil {
	return web.Fail(err)
}
```

<!-- A remembered user gets an encrypted cookie, `remember_web`, that lasts 400 days. After their session expires, the cookie logs them in again on their next visit. -->
ログイン状態の保持を選択したユーザーには、400日間有効な暗号化された`remember_web`クッキーを発行します。セッションが切れた後は、次の訪問時にこのクッキーで再度ログインします。

<!-- To check whether the remember cookie signed the user in on this request, call `auth.ViaRemember`. Once the browser uses the new session, `auth.ViaRemember` returns `false` even if the browser still sends the cookie: -->
このリクエストでremember Cookieによってユーザーがサインインしたかどうかを確認するには、`auth.ViaRemember`を呼び出します。ブラウザが新しいセッションを使用し始めると、Cookieを引き続き送信していても、`auth.ViaRemember`は`false`を返します。

```go
if auth.ViaRemember(r) {
	// The remember cookie signed the user in...
}
```

<!-- If your application needs remembered logins to expire sooner, set `RememberFor` on `auth.Session` in `bootstrap/app.go`: -->
アプリケーションでログイン状態の保持期間を短くする必要がある場合は、`bootstrap/app.go`の`auth.Session`に`RememberFor`を設定します。

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Web.Append(auth.Session[models.User]{RememberFor: 30 * 24 * time.Hour})
},
```

<a name="logging-in-a-user-you-already-have"></a>
<!-- ### Logging in a user you already have -->
### Logging in a user you already have

<!-- If you've just registered a user, you may want to sign them in right away. Pass the user to `auth.Login` to sign them in without asking for a password or a two-factor code. The last argument says whether to remember them. For example, a registration handler may dispatch the [`Registered` event](#events) after creating the account, then log the new user in: -->
ユーザーを登録した直後に、すぐにログインさせたい場合があります。`auth.Login`にユーザーを渡すと、パスワードや二要素認証コードを求めずにログインさせることができます。最後の引数は、ログイン状態を保持するかどうかを指定します。たとえば、登録ハンドラはアカウントの作成後に[`Registered` event](#events)をディスパッチし、新しいユーザーをログインさせることができます。

```go
package registrations

import (
	"go.laravel.com/auth"
	"go.laravel.com/event"
	"go.laravel.com/hash"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type SignUp struct {
	Name     string `json:"name"`
	Email    string `json:"email" transform:"lowercase"`
	Password string `json:"password"`
}

func (f *SignUp) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Email, rule.Required, rule.Email, model.Unique[models.User]()),
		rule.Field(&f.Password, rule.Required, rule.Min(8), hash.Password, rule.Confirmed),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[SignUp]()
	if err != nil {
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

	if err := event.Dispatch(r, auth.Registered[models.User]{User: user}); err != nil {
		return web.Fail(err)
	}

	if err := auth.Login(r, &user, false); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("dashboard")
}
```

<!-- [Hash](hashing.md) the password before you store it, so the plain text never reaches your database. The `hash.Password` rule fails validation for a password too long to hash, so the user sees an error on the password field instead of an error page. -->
平文がデータベースに保存されないように、保存前にパスワードを[Hash](hashing.md)してください。`hash.Password`ルールは、ハッシュ化するには長すぎるパスワードをバリデーションエラーにします。そのため、ユーザーにはエラーページではなく、パスワードフィールドのエラーを表示します。

<!-- On PostgreSQL and SQLite, text comparisons are case-sensitive, so `Taylor@example.com` and `taylor@example.com` don't match during sign-up or login. Adding `transform:"lowercase"` normalizes the email address before `model.Unique` and `auth.Attempt` run. To learn more, check out the validation guide's section on [transforming input fields](validation.md#transforming-input-fields). -->
PostgreSQLとSQLiteでは、テキストの比較で大文字と小文字を区別するため、登録やログイン時に`Taylor@example.com`と`taylor@example.com`は一致しません。`transform:"lowercase"`を追加すると、`model.Unique`と`auth.Attempt`の実行前にメールアドレスを正規化します。詳細は、バリデーションガイドの[transforming input fields](validation.md#transforming-input-fields)を参照してください。

<a name="handling-a-failed-login-yourself"></a>
<!-- ### Handling a failed login yourself -->
### Handling a failed login yourself

<!-- If you want to handle a failed login yourself, call `auth.Validate` before logging the user in. `Validate` returns the matching user without signing them in. If the email and password don't match, you can check for `auth.ErrInvalidCredentials` with `errors.Is`. Only `auth.Attempt` and `auth.AttemptThrottled` dispatch the `LoginFailed` event. -->
ログインの失敗を自分で処理する場合は、ユーザーをログインさせる前に`auth.Validate`を呼び出します。`Validate`は、一致するユーザーをログインさせずに返します。メールアドレスとパスワードが一致しない場合は、`errors.Is`で`auth.ErrInvalidCredentials`を確認できます。`LoginFailed`イベントをディスパッチするのは、`auth.Attempt`と`auth.AttemptThrottled`だけです。

<!-- Since `auth.Login` signs the user in immediately, call `auth.LoginWithTwoFactor` to ask for a code if they've enabled [two-factor authentication](two-factor-authentication.md). -->
`auth.Login`はユーザーをすぐにログインさせるため、ユーザーが[two-factor authentication](two-factor-authentication.md)を有効にしている場合は、`auth.LoginWithTwoFactor`を呼び出してコードの入力を求めてください。

<!-- For example, suppose your `users` table has a nullable `suspended_at` column, which your `User` holds in a `SuspendedAt *time.Time` field. This handler for the `Login` form [above](#attempting-a-login) logs failed attempts and informs suspended users why their account is locked: -->
たとえば、`users`テーブルにnullを許容する`suspended_at`カラムがあり、`User`がその値を`SuspendedAt *time.Time`フィールドに保持しているとします。上記（[above](#attempting-a-login)）の`Login`フォーム用ハンドラは、失敗した試行をログに記録し、停止されたユーザーにアカウントがロックされている理由を知らせます。

```go
import (
	"errors"
	"log/slog"

	"go.laravel.com/auth"
	"go.laravel.com/web"

	"app/models"
)

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[Login]()
	if err != nil {
		return web.Fail(err)
	}

	user, err := auth.Validate[models.User](r, form.Email, form.Password)
	if errors.Is(err, auth.ErrInvalidCredentials) {
		slog.InfoContext(r, "failed login", "email", form.Email)
	}
	if err != nil {
		return web.Fail(err)
	}
	if user.SuspendedAt != nil {
		return web.Invalid("email", "This account has been suspended.")
	}

	if err := auth.LoginWithTwoFactor(r, user, form.Remember); err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntended("/dashboard")
}
```

<a name="retrieving-the-logged-in-user"></a>
<!-- ## Retrieving the logged-in user -->
## Retrieving the logged-in user

<!-- In a handler, call `r.User` with your user type to retrieve the logged-in user, or `nil` for a guest: -->
ハンドラでユーザーの型を指定して`r.User`を呼び出すと、ログイン中のユーザーを取得できます。ゲストの場合は`nil`を返します。

```go
package dashboard

import (
	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	user := r.User[models.User]()

	return inertia.Render("Dashboard", inertia.Props{"name": user.Name})
}
```

<!-- On a route that [`Authenticate`](#protecting-routes) protects, the user is never nil. The session middleware loads the user once, before your handler runs, so `r.User` returns no error, and every call during the request shares that one lookup. -->
[`Authenticate`](#protecting-routes)が保護するルートでは、ユーザーはnilになりません。セッションミドルウェアはハンドラの実行前にユーザーを1回読み込むため、`r.User`はエラーを返さず、リクエスト中のすべての呼び出しがその1回の検索結果を共有します。

<!-- Code below the handler reads the user from its `ctx` with `auth.User`, so it doesn't need the user as an argument. On pages that guests can see too, check for nil: -->
ハンドラの下位のコードは、`auth.User`で`ctx`からユーザーを読み取れるため、ユーザーを引数として受け取る必要がありません。ゲストも閲覧できるページでは、nilかどうかを確認してください。

```go
package dashboard

import (
	"context"

	"go.laravel.com/auth"

	"app/models"
)

func greeting(ctx context.Context) string {
	if user := auth.User[models.User](ctx); user != nil {
		return "Welcome back, " + user.Name
	}

	return "Welcome"
}
```

<!-- A handler would call `greeting(r)`. The same call works in a [listener](events.md), where `auth.User` returns the user who dispatched the event. New applications wrap `auth.User` in `models.CurrentUser`, in `models/user.go`, so code that reads the user doesn't repeat the type in brackets: -->
ハンドラでは`greeting(r)`を呼び出します。[listener](events.md)でも同じ呼び出しが動作し、その場合、`auth.User`はイベントをディスパッチしたユーザーを返します。新しいアプリケーションでは、`models/user.go`の`models.CurrentUser`で`auth.User`をラップしているため、ユーザーを読み取るコードで角括弧内の型を繰り返す必要はありません。

```go
func CurrentUser(ctx context.Context) *User {
	return auth.User[User](ctx)
}
```

<!-- When you only need to know whether someone is logged in, without the user, call `auth.Check`. `auth.ID` returns the logged-in user's ID as text, or `""` for a guest: -->
ユーザー自体は不要で、ログインしているかだけを知りたい場合は、`auth.Check`を呼び出してください。`auth.ID`は、ログイン中のユーザーIDをテキストで返し、ゲストの場合は`""`を返します。

```go
if auth.Check(r) {
	// The user is logged in...
}

if id := auth.ID(r); id != "" {
	// ...
}
```

<!-- Both take the context too, so they work in [middleware](middleware.md) and in the code your handlers call. -->
どちらもコンテキストを受け取るため、[middleware](middleware.md) やハンドラーから呼び出すコードでも動作します。

<!-- Your pages' layout usually shows the user too, like in a navigation bar. You may share the logged-in user with every Inertia page from the `share` function in `bootstrap/app.go`, as the `auth.user` prop, so each handler doesn't pass it in. To learn more, check out the Inertia guide's section on [shared data](inertia.md#shared-data). In a [view](templates.md), the `user` function returns the logged-in user, as the templates guide's section on [users and abilities](templates.md#users-and-abilities) describes. -->
ページのレイアウトでも通常、ナビゲーションバーなどにユーザーを表示します。`bootstrap/app.go` の `share` 関数から、ログイン中のユーザーを `auth.user` プロパティとしてすべての Inertia ページと共有すれば、各ハンドラーで渡す必要がなくなります。詳しくは、Inertia ガイドの [shared data](inertia.md#shared-data) のセクションを参照してください。[view](templates.md) では、テンプレートガイドの [users and abilities](templates.md#users-and-abilities) のセクションで説明されているように、`user` 関数がログイン中のユーザーを返します。

<!-- A [queued job](queues.md), a command, and a scheduled task have no logged-in user, so `auth.User` panics there. Give a job the user it acts for in a [model field](queues.md#models-in-jobs) instead. If the job runs code that reads the logged-in user from its context, like a listener that records who published a post, log the user in with `auth.WithUser`. It returns a copy of the context in which the user is logged in, so `auth.User`, `auth.Check`, and `auth.Authorize` work as they do in a request: -->
[queued job](queues.md)、コマンド、スケジュールされたタスクにはログイン中のユーザーがいないため、そこで `auth.User` を呼び出すとパニックが発生します。代わりに、ジョブが処理を代行する対象のユーザーを [model field](queues.md#models-in-jobs) でジョブに渡してください。投稿を公開したユーザーを記録するリスナーのように、コンテキストからログイン中のユーザーを読み取るコードをジョブが実行する場合は、`auth.WithUser` でユーザーをログインさせます。これは、そのユーザーがログインした状態のコンテキストのコピーを返すため、`auth.User`、`auth.Check`、`auth.Authorize` はリクエスト内と同じように動作します。

```go
package jobs

import (
	"context"

	"go.laravel.com/auth"

	"app/models"
	"app/posts"
)

type PublishPost struct {
	Author models.User `queue:"model"`
	Post   models.Post `queue:"model"`
}

func (j PublishPost) Handle(ctx context.Context) error {
	ctx = auth.WithUser(ctx, &j.Author)

	return posts.Publish(ctx, &j.Author, &j.Post)
}
```

<!-- Here `app/posts` stands for a [package of your own](structure.md#adding-your-own-packages) that takes the author as an argument. -->
ここで`app/posts`は、投稿者を引数として受け取る[package of your own](structure.md#adding-your-own-packages)を表します。

<a name="protecting-routes"></a>
<!-- ## Protecting routes -->
## Protecting routes

<!-- The `auth.Authenticate` middleware lets only logged-in users through. Attach it to a group of routes in your route file: -->
`auth.Authenticate`ミドルウェアは、ログイン中のユーザーだけを通します。ルートファイル内のルートグループに適用してください。

```go
package routes

import (
	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/routing"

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
`Authenticate`は、ゲストを[`login`](#naming-pages)という名前のルートに送ります。ゲストが`GET`でページを訪れた場合、`Authenticate`はそのURLをセッションに保存するため、ログイン後に`auth.RedirectIntended`でそのページへ移動できます。JSONを期待するリクエストや、`login`ルートがないアプリケーションでは、代わりに`401`を返します。

<!-- A handler or a form may also send a guest to the login page by failing with `auth.ErrUnauthenticated`. -->
ハンドラやフォームが`auth.ErrUnauthenticated`で失敗することでも、ゲストをログインページへ送れます。

<a name="pages-for-guests-only"></a>
<!-- ### Pages for guests only -->
### Pages for guests only

<!-- The `auth.RedirectIfAuthenticated` middleware sends logged-in users to the route named `dashboard`, or else `home`, or else `/`. Use it for guest-only pages like the login page: -->
`auth.RedirectIfAuthenticated` ミドルウェアは、ログイン中のユーザーを `dashboard` という名前のルートに送り、それがなければ `home`、それもなければ `/` に送ります。ログインページなど、ゲスト専用のページに使用してください。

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
ユーザーをログアウトさせるには、`auth.Logout`を呼び出してください。セッションデータを削除し、新しいセッションIDとCSRFトークンを割り当て、すべてのデバイスでユーザーの「ログイン状態を保持する」クッキーをログアウトさせます。

```go
import (
	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/web"
)

func Destroy(r *web.Request) *web.Response {
	if err := auth.Logout(r); err != nil {
		return web.Fail(err)
	}

	inertia.ClearHistory(r)

	return web.Redirect("/")
}
```

<!-- After a logout, the browser's back button can still show pages the user saw while logged in. With [Inertia](inertia.md#history-encryption), turn on history encryption in `inertia.Middleware` in `bootstrap/app.go`, and call `inertia.ClearHistory` when the user logs out, as above. The back button then can't restore those pages: -->
ログアウト後でも、ブラウザの戻るボタンでログイン中に閲覧したページが表示されることがあります。[Inertia](inertia.md#history-encryption)では、`bootstrap/app.go`の`inertia.Middleware`で履歴暗号化を有効にし、上記のようにログアウト時に`inertia.ClearHistory`を呼び出してください。これにより、戻るボタンからそれらのページを復元できなくなります。

```go
m.Web.Append(inertia.Middleware{
	Share:          share,
	ErrorPage:      "Error",
	EncryptHistory: true,
})
```

<a name="logging-out-the-current-device"></a>
<!-- ### Logging out the current device -->
### Logging out the current device

<!-- To log the user out of the current device only, call `auth.LogoutCurrentDevice`. Like `auth.Logout`, it clears the session, gives the session a new ID and CSRF token, and removes this browser's "remember me" cookie, but the user's "remember me" cookies on their other devices keep working: -->
現在のデバイスからのみユーザーをログアウトさせるには、`auth.LogoutCurrentDevice`を呼び出します。`auth.Logout`と同様に、セッションをクリアし、セッションに新しいIDとCSRFトークンを付与して、このブラウザのログイン状態を保持するCookieを削除しますが、ユーザーの他のデバイスにあるログイン状態を保持するCookieは引き続き機能します。

```go
if err := auth.LogoutCurrentDevice(r); err != nil {
	return web.Fail(err)
}
```

<a name="logging-out-other-devices"></a>
<!-- ### Logging out other devices -->
### Logging out other devices

<!-- If a user forgets to sign out on a shared computer, they can sign out of their other sessions from the device they're using. Ask for their current password and pass it to `auth.LogoutOtherDevices`: -->
ユーザーが共有コンピュータでログアウトし忘れた場合、現在使用しているデバイスから他のセッションをログアウトできます。現在のパスワードを入力してもらい、`auth.LogoutOtherDevices`に渡します。

```go
import (
	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

type LogoutOtherDevices struct {
	Password string `json:"password"`
}

func (LogoutOtherDevices) Authorize(r *web.Request) error {
	return auth.Authenticated(r)
}

func (f *LogoutOtherDevices) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Password, rule.Required))
}

func LogoutOthers(r *web.Request) *web.Response {
	form, err := r.Validate[LogoutOtherDevices]()
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.LogoutOtherDevices(r, form.Password); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "You're logged out on your other devices.")

	return web.Back()
}
```

<!-- If the password is incorrect, Laravel returns a validation error on `password`. Otherwise, Laravel invalidates the user's other sessions and "remember me" cookies. This doesn't revoke [personal access tokens](api-authentication.md). -->
パスワードが正しくない場合、Laravelは`password`に対するバリデーションエラーを返します。それ以外の場合、Laravelはユーザーの他のセッションと「ログイン状態を保持する」Cookieを無効にします。これによって[personal access tokens](api-authentication.md)が取り消されることはありません。

<a name="password-confirmation"></a>
<!-- ## Password confirmation -->
## Password confirmation

<!-- While building your application, you may have sensitive actions that require the user to confirm their password before continuing, such as viewing recovery codes, updating billing settings, or deleting their account. To protect those routes, attach `auth.RequirePassword` to them in `routes/web.go`, keeping the confirmation form itself outside that group: -->
アプリケーションの構築時には、リカバリコードの表示、請求設定の更新、アカウントの削除など、処理を続行する前にユーザーにパスワードの確認を求める必要がある重要な操作がある場合があります。これらのルートを保護するには、`routes/web.go`で各ルートに`auth.RequirePassword`を適用し、確認フォーム自体はそのグループの外に置きます。

```go
route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/confirm-password", password.Show).Name("password.confirm")
	route.Post("/confirm-password", password.Confirm).Middleware(middleware.ThrottlePerMinute(5))
})

route.Get("/settings/security", security.Show).Middleware(auth.RequirePassword{})
```

<!-- `auth.RequirePassword` sends guests to the login page. If a signed-in user hasn't confirmed their password in the last three hours, Laravel redirects them to the route named `password.confirm`. Requests expecting JSON receive a `423` response instead. -->
`auth.RequirePassword`はゲストをログインページに移動させます。ログイン済みのユーザーが過去3時間以内にパスワードを確認していない場合、Laravelは`password.confirm`という名前のルートにリダイレクトします。JSONを期待するリクエストには、代わりに`423`レスポンスが返されます。

<!-- In `http/handlers/password/password.go`, display a form with a `password` field. When the user submits it, call `auth.ConfirmPassword` and redirect them to the page they originally requested: -->
`http/handlers/password/password.go`で、`password`フィールドを含むフォームを表示します。ユーザーがフォームを送信したら、`auth.ConfirmPassword`を呼び出し、元々リクエストしたページにリダイレクトします。

```go
package password

import (
	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	return inertia.Render("Auth/ConfirmPassword", inertia.Props{})
}

type ConfirmPassword struct {
	Password string `json:"password"`
}

func (ConfirmPassword) Authorize(r *web.Request) error {
	return auth.Authenticated(r)
}

func (f *ConfirmPassword) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Password, rule.Required))
}

func Confirm(r *web.Request) *web.Response {
	form, err := r.Validate[ConfirmPassword]()
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.ConfirmPassword(r, form.Password); err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntendedRoute("dashboard")
}
```

<!-- If the password is incorrect, Laravel returns a validation error on `password`; otherwise, it remembers the confirmation in the session. To require confirmation more often than the default three hours, pass a duration such as `auth.RequirePassword{Within: 15 * time.Minute}`. -->
パスワードが正しくない場合、Laravelは`password`に対するバリデーションエラーを返します。それ以外の場合は、確認したことをセッションに記憶します。デフォルトの3時間より頻繁に確認を求めるには、`auth.RequirePassword{Within: 15 * time.Minute}`のように期間を指定します。

<!-- If the confirmation expires while a user is filling out a form, `auth.RedirectIntended` sends them back to the form when the browser includes a `Referer` from your site, or falls back to the route you provide. Laravel doesn't replay the original form submission, so the user will need to submit the form again. -->
ユーザーがフォームに入力している間に確認の有効期限が切れた場合、ブラウザにサイトからの`Referer`が含まれていれば、`auth.RedirectIntended`はユーザーをフォームに戻します。含まれていない場合は、指定したルートに移動させます。Laravelは元のフォーム送信を再実行しないため、ユーザーはフォームを再度送信する必要があります。

<!-- In a test, chain `PasswordConfirmed` onto `ActingAs` to visit a protected route without submitting the confirmation form first: -->
テストで、確認フォームを先に送信せずに保護されたルートにアクセスするには、`ActingAs`に`PasswordConfirmed`をチェーンします。

```go
client.ActingAs(&user).PasswordConfirmed().Get("/settings/security").AssertOK()
```

<a name="changing-a-password"></a>
<!-- ## Changing a password -->
## Changing a password

<!-- To change the logged-in user's password, call `auth.UpdatePassword`. It hashes the password, stores the hash, and keeps the current device logged in. Ask for the current password too, so someone who finds the user's laptop unlocked can't take over the account: -->
ログイン中のユーザーのパスワードを変更するには、`auth.UpdatePassword`を呼び出してください。パスワードをハッシュ化して保存し、現在のデバイスのログインを維持します。ロックされていないノートパソコンを見つけた人にアカウントを乗っ取られないよう、現在のパスワードも求めてください。

```go
import (
	"go.laravel.com/auth"
	"go.laravel.com/hash"
	"go.laravel.com/inertia"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

type UpdatePassword struct {
	CurrentPassword string `json:"current_password"`
	Password        string `json:"password"`
}

func (UpdatePassword) Authorize(r *web.Request) error {
	return auth.Authenticated(r)
}

func (f *UpdatePassword) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.CurrentPassword, rule.Required, auth.CurrentPassword),
		rule.Field(&f.Password, rule.Required, rule.Min(8), hash.Password, rule.Confirmed),
	)
}

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[UpdatePassword]()
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.UpdatePassword(r, form.Password); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Password updated.")

	return web.Back()
}
```

<!-- The form's [`Authorize`](validation.md#authorizing-the-request) method sends a guest to the login page before the form is validated, and `hash.Password` keeps passwords within what bcrypt [reads](hashing.md#password-length). -->
フォームの [`Authorize`](validation.md#authorizing-the-request) メソッドは、フォームが検証される前にゲストをログインページに送り、`hash.Password` はパスワードを bcrypt が [reads](hashing.md#password-length) 範囲内に収めます。

<!-- Changing a password logs the user out of every other session and "remember me" cookie, including any an attacker is using. This happens whenever the stored hash changes, even when you store it another way, like from a command. -->
パスワードを変更すると、攻撃者が使用しているものも含め、他のすべてのセッションと「ログイン状態を記憶する」Cookie からユーザーがログアウトされます。これは保存されたハッシュが変更されるたびに発生し、コマンドから保存するなど、別の方法で保存した場合も同様です。

<a name="stateless-authentication"></a>
<!-- ## Stateless authentication -->
## Stateless authentication

<!-- For most mobile apps and integrations, [personal access tokens](api-authentication.md) are all you need. If your application already issues its own credentials, you may write a request guard. A request guard is a function that inspects the incoming `*web.Request` and returns the matching user, or `auth.ErrUserNotFound` if the request cannot be authenticated. -->
ほとんどのモバイルアプリや連携では、[personal access tokens](api-authentication.md)だけで十分です。アプリケーションがすでに独自の認証情報を発行している場合は、リクエストガードを作成できます。リクエストガードは、受信した`*web.Request`を検査し、一致するユーザーを返す関数です。リクエストを認証できない場合は`auth.ErrUserNotFound`を返します。

<!-- Store a hash of each API token rather than the API token itself, so a leaked database doesn't leak working tokens. A SHA-256 hash is enough for a long random token, and unlike a bcrypt hash, the database can look a row up by it. For example, say your `users` table has an `api_token` column that holds the SHA-256 hash. This guard, in `handlers/apitokens/apitokens.go`, reads the API token from the `Authorization: Bearer` header: -->
データベースが漏えいしても有効なトークンが漏れないように、APIトークン自体ではなく、各トークンのハッシュを保存してください。長いランダムなトークンにはSHA-256ハッシュで十分であり、bcryptハッシュと異なり、データベースはそのハッシュで行を検索できます。たとえば、`users`テーブルにSHA-256ハッシュを保持する`api_token`カラムがあるとします。`handlers/apitokens/apitokens.go`の次のガードは、`Authorization: Bearer`ヘッダからAPIトークンを読み取ります。

```go
package apitokens

import (
	"crypto/sha256"
	"encoding/hex"

	"go.laravel.com/auth"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func User(r *web.Request) (*models.User, error) {
	token := r.BearerToken()
	if token == "" {
		return nil, auth.ErrUserNotFound
	}
	sum := sha256.Sum256([]byte(token))

	user, err := model.Query[models.User]().WhereEq("api_token", hex.EncodeToString(sum[:])).First(r)

	return &user, err
}
```

<!-- To protect routes with the guard, use `auth.Via`, which runs it for each request: -->
このガードでルートを保護するには、リクエストごとにガードを実行する`auth.Via`を使ってください。

```go
func API(route *routing.Router, cfg *config.Config) {
	route.Middleware(auth.Via(apitokens.User)).Get("/me", users.Me)
}
```

<!-- If the guard finds no user, the request gets what `Authenticate` gives a guest: a `401` on an API route. Otherwise, `r.User`, `auth.Can`, and the other functions return the guard's user in your handlers: -->
ガードがユーザーを見つけられない場合、リクエストには`Authenticate`がゲストに返すものが返されます。APIルートでは`401`です。それ以外の場合、ハンドラ内の`r.User`、`auth.Can`、その他の関数はガードのユーザーを返します。

```go
func Me(r *web.Request) *web.Response {
	return web.JSON(r.User[models.User]())
}
```

<!-- A request guard works without a session. When a custom guard authenticates a stateless request, `Login`, `Attempt`, `Logout`, `LogoutCurrentDevice`, and `UpdatePassword` return an error. Laravel's built-in [personal access tokens](api-authentication.md) also let users change their password without a session. -->
リクエストガードはセッションなしで動作します。カスタムガードがステートレスなリクエストを認証すると、`Login`、`Attempt`、`Logout`、`LogoutCurrentDevice`、`UpdatePassword`はエラーを返します。Laravelに組み込まれている[personal access tokens](api-authentication.md)でも、ユーザはセッションなしでパスワードを変更できます。

<a name="fallback-guards"></a>
<!-- ### Fallback guards -->
### Fallback guards

<!-- To accept more than one request guard on the same route, chain `.Or`. Laravel tries the guards in order and uses the first user found: -->
同じルートで複数のリクエストガードを受け入れるには、`.Or` をチェーンします。Laravel はガードを順に試し、最初に見つかったユーザーを使用します。

```go
route.Middleware(auth.Via(apitokens.User).Or(devicetokens.User)).
	Get("/items", items.Index)
```

<!-- To fall back to the session guard when no request guard matches, chain `.OrSession()`. Because session fallback reads the session, use it on routes that have one, such as routes in the `web` group or `api` routes with `m.StatefulAPI` enabled. On API routes, Laravel ignores session cookies whenever the request includes an `Authorization` header. Note that on `web` routes, `ValidateCSRFToken` runs before route middleware, so state-changing (`POST`, `PUT`, `PATCH`, `DELETE`) requests from non-browser token clients need CSRF handling or a separate stateless `api` route: -->
一致するリクエストガードがない場合にセッションガードにフォールバックするには、`.OrSession()`をチェーンします。セッションへのフォールバックはセッションを読み取るため、`web`グループのルートや`m.StatefulAPI`が有効な`api`ルートなど、セッションがあるルートで使用してください。APIルートでは、リクエストに`Authorization`ヘッダが含まれている場合、Laravelは常にセッションCookieを無視します。`web`ルートでは、`ValidateCSRFToken`がルートミドルウェアより先に実行されるため、ブラウザ以外のトークンクライアントからの状態を変更するリクエスト（`POST`、`PUT`、`PATCH`、`DELETE`）には、CSRFの処理または別のステートレスな`api`ルートが必要です。

```go
route.Middleware(auth.Via(apitokens.User).OrSession()).
	Get("/me", users.Me)
```

<a name="optional-authentication"></a>
<!-- ### Optional authentication -->
### Optional authentication

<!-- To allow guests through on a public route that tailors its response when a credential is present, chain `.Optional()`. On stateless routes, `r.User` and `auth.User` then return `nil` for guests instead of panicking for lack of authentication middleware. Without `.OrSession()`, `.Optional()` ignores session cookies even on `web` routes; chain `.OrSession().Optional()` (in either order) to try the request guard, then the session guard, and still allow guests: -->
認証情報がある場合にレスポンスを調整する公開ルートでゲストのアクセスを許可するには、`.Optional()` をチェーンします。ステートレスなルートでは、`r.User` と `auth.User` は、認証ミドルウェアがないためにパニックを起こす代わりに、ゲストに対して `nil` を返します。`.OrSession()` がない場合、`.Optional()` は `web` ルートでもセッション Cookie を無視します。リクエストガード、セッションガードの順に試し、それでもゲストを許可するには、`.OrSession().Optional()` をチェーンします（順序はどちらでも構いません）。

```go
// Bearer token or guest (stateless API route)...
route.Middleware(auth.Via(apitokens.User).Optional()).
	Get("/posts", posts.Index)

// Bearer token, browser session, or guest (web route)...
route.Middleware(auth.Via(apitokens.User).OrSession().Optional()).
	Get("/feed", feed.Index)
```

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- You may want to record when a user logs in or notify them when they reset their password. For example, to log each sign-in without recording every request the user makes, [register a listener](events.md#registering-listeners) for `auth.LoggedIn[models.User]` in `listeners/listeners.go`: -->
ユーザーがログインした日時を記録したり、パスワードをリセットしたときに通知したりすることができます。例えば、ユーザーが行うすべてのリクエストを記録せずに各サインインをログに記録するには、`listeners/listeners.go` で `auth.LoggedIn[models.User]` に対して [register a listener](events.md#registering-listeners)：

```go
package listeners

import (
	"context"
	"log/slog"

	laravel "go.laravel.com"
	"go.laravel.com/auth"

	"app/models"
)

var All = []laravel.Listener{
	laravel.Listen(func(ctx context.Context, e auth.LoggedIn[models.User]) error {
		slog.InfoContext(ctx, "User logged in", "user_id", e.User.ID)

		return nil
	}),
}
```

<!-- Laravel provides the following events in the `auth` package. For events that carry a user, replace `U` with your user type: -->
Laravel は `auth` パッケージで以下のイベントを提供しています。ユーザーを含むイベントでは、`U` を使用するユーザー型に置き換えてください。

<!--
| Event | Dispatched when |
| --- | --- |
| `AttemptingLogin` | `Attempt` or `AttemptThrottled` is about to check the credentials. |
| `CredentialsValidated[U]` | `Attempt`, `AttemptThrottled`, or `Validate` finds the credentials valid, before the user is logged in. |
| `CurrentDeviceLoggedOut[U]` | `LogoutCurrentDevice` logs a user out. |
| `EmailVerified[U]` | `VerifyEmail` verifies a previously unverified address. |
| `LoggedIn[U]` | `Login`, `LoginWithTwoFactor`, `Attempt`, or `AttemptThrottled` logs a user in, or a "remember me" cookie logs them back in. |
| `LoggedOut[U]` | `Logout` logs a user out. |
| `LoginFailed[U]` | `Attempt` or `AttemptThrottled` fails because the credentials are wrong. |
| `LoginThrottled` | A password check exceeds the login limit. |
| `OtherDevicesLoggedOut[U]` | `LogoutOtherDevices` or `UpdatePassword` signs the user out on other devices. |
| `PasswordReset[U]` | `ResetPassword` resets a password using a valid token. |
| `PasswordResetLinkSent[U]` | Laravel queues the reset email or your custom sender succeeds. |
| `PasswordUpdated[U]` | `UpdatePassword` changes the password. |
| `RecoveryCodesGenerated[U]` | Laravel generates recovery codes during setup or replaces the set. |
| `RecoveryCodeUsed[U]` | A recovery code completes a login. `Remaining` tells you how many codes are left. |
| `Registered[U]` | Your registration handler dispatches this event after creating an account. |
| `TwoFactorChallenged[U]` | A login requires a second factor. |
| `TwoFactorDisabled[U]` | The user removes their authenticator. |
| `TwoFactorEnabled[U]` | The user confirms two-factor setup. |
| `TwoFactorFailed[U]` | Laravel rejects an invalid or already used code during login. |
| `TwoFactorThrottled[U]` | The user exceeds the code attempt limit during login or setup. |
| `UserAuthenticated[U]` | A request loads its user from a session or personal access token, or `Login`, `Attempt`, or `AttemptThrottled` logs a user in. |
-->
| イベント | ディスパッチされるタイミング |
| --- | --- |
| `AttemptingLogin` | `Attempt`または`AttemptThrottled`が認証情報を確認しようとしているとき。 |
| `CredentialsValidated[U]` | `Attempt`、`AttemptThrottled`、または`Validate`が認証情報を有効と判断した後、ユーザーがログインする前。 |
| `CurrentDeviceLoggedOut[U]` | `LogoutCurrentDevice`がユーザーをログアウトさせたとき。 |
| `EmailVerified[U]` | `VerifyEmail`が未確認のアドレスを確認したとき。 |
| `LoggedIn[U]` | `Login`、`LoginWithTwoFactor`、`Attempt`、または`AttemptThrottled`がユーザーをログインさせたとき、または「ログイン状態を保持する」Cookieによってユーザーが再ログインしたとき。 |
| `LoggedOut[U]` | `Logout`がユーザーをログアウトさせたとき。 |
| `LoginFailed[U]` | 認証情報が正しくないために`Attempt`または`AttemptThrottled`が失敗したとき。 |
| `LoginThrottled` | パスワードの確認がログインの制限を超えたとき。 |
| `OtherDevicesLoggedOut[U]` | `LogoutOtherDevices`または`UpdatePassword`が他のデバイスでユーザーをログアウトさせたとき。 |
| `PasswordReset[U]` | `ResetPassword`が有効なトークンを使用してパスワードをリセットしたとき。 |
| `PasswordResetLinkSent[U]` | Laravelがリセットメールをキューに追加したとき、またはカスタム送信処理が成功したとき。 |
| `PasswordUpdated[U]` | `UpdatePassword`がパスワードを変更したとき。 |
| `RecoveryCodesGenerated[U]` | Laravelがセットアップ中にリカバリーコードを生成したとき、またはコード一式を置き換えたとき。 |
| `RecoveryCodeUsed[U]` | リカバリーコードによってログインが完了したとき。`Remaining`は残りのコード数を示します。 |
| `Registered[U]` | 登録ハンドラがアカウントの作成後にこのイベントをディスパッチしたとき。 |
| `TwoFactorChallenged[U]` | ログインに第2要素が必要なとき。 |
| `TwoFactorDisabled[U]` | ユーザーが認証器を削除したとき。 |
| `TwoFactorEnabled[U]` | ユーザーが2要素認証の設定を確認したとき。 |
| `TwoFactorFailed[U]` | Laravelがログイン中に無効なコードまたは使用済みのコードを拒否したとき。 |
| `TwoFactorThrottled[U]` | ユーザーがログイン中またはセットアップ中にコードの試行回数の上限を超えたとき。 |
| `UserAuthenticated[U]` | リクエストがセッションまたはパーソナルアクセストークンからユーザーを読み込んだとき、または`Login`、`Attempt`、`AttemptThrottled`がユーザーをログインさせたとき。 |

<a name="dispatching-the-registered-event"></a>
<!-- ### Dispatching the `Registered` event -->
### Dispatching the `Registered` event

<!-- Your application decides when a user has registered. In your [sign-up handler](#logging-in-a-user-you-already-have), dispatch `Registered` after creating the user and before calling `auth.Login`. Unlike events Laravel dispatches during authentication, errors from listeners on events you [dispatch yourself](events.md) are returned to your handler: -->
ユーザーが登録されたタイミングは、アプリケーションが判断します。[sign-up handler](#logging-in-a-user-you-already-have)では、ユーザーを作成した後、`auth.Login`を呼び出す前に`Registered`をディスパッチします。Laravelが認証中にディスパッチするイベントとは異なり、自分でディスパッチした（[dispatch yourself](events.md)）イベントのリスナで発生したエラーは、ハンドラに返されます。

```go
if err := event.Dispatch(r, auth.Registered[models.User]{User: user}); err != nil {
	return web.Fail(err)
}
```

<a name="event-payloads-and-listener-behavior"></a>
<!-- ### Event payloads and listener behavior -->
### Event payloads and listener behavior

<!-- For login and security audit listeners, several events carry additional fields alongside the user: -->
ログインおよびセキュリティ監査用のリスナでは、いくつかのイベントがユーザーとともに追加のフィールドを持ちます。

<!--
- `LoggedIn` includes `e.Remember`, which is `true` both when a user checks "remember me" at login and when a remember cookie signs them back in. To tell those cases apart, check [`auth.ViaRemember`](#remembering-users) on the request. When a user has [two-factor authentication](two-factor-authentication.md) enabled, `CredentialsValidated` fires after their password matches, so wait for `LoggedIn` before recording a completed sign-in.
- `AttemptingLogin`, `LoginFailed`, and `LoginThrottled` include `e.Login` (the email address or username submitted, never the password). `LoginFailed` also includes `e.User` (`nil` if no matching user was found), and a throttled attempt fires `LoginThrottled` with `e.IP` and `e.RetryAfter` instead of `AttemptingLogin` and `LoginFailed`.
- `TwoFactorThrottled` includes `e.User` and `e.RetryAfter`, which tells you how long the user must wait before trying again. Laravel doesn't check the code or dispatch `TwoFactorFailed` when it throttles an attempt.
-->
- `LoggedIn`には`e.Remember`が含まれます。これは、ユーザーがログイン時に「remember me」をチェックした場合と、ログイン状態を記憶するCookieによって再ログインした場合のどちらも`true`になります。この2つを区別するには、リクエストの[`auth.ViaRemember`](#remembering-users)を確認します。ユーザーが[two-factor authentication](two-factor-authentication.md)を有効にしている場合、`CredentialsValidated`はパスワードが一致した後に発生するため、サインインの完了を記録する前に`LoggedIn`を待ちます。
- `AttemptingLogin`、`LoginFailed`、`LoginThrottled`には`e.Login`が含まれます。これは送信されたメールアドレスまたはユーザー名であり、パスワードが含まれることはありません。`LoginFailed`には`e.User`も含まれます（一致するユーザーが見つからなかった場合は`nil`です）。また、試行が制限された場合は、`AttemptingLogin`と`LoginFailed`の代わりに、`e.IP`と`e.RetryAfter`を含む`LoginThrottled`が発生します。
- `TwoFactorThrottled`には`e.User`と`e.RetryAfter`が含まれます。後者は、ユーザーが再試行するまでに待機しなければならない時間を示します。Laravelは試行を制限した場合、コードを確認せず、`TwoFactorFailed`もディスパッチしません。

<!-- Laravel [reports](errors.md#reporting-errors) listener errors without interrupting authentication, even when listeners run [after a transaction commits](events.md#database-transactions), and discards pending events if the transaction rolls back. Authenticating a user with a [request guard](#stateless-authentication) or `ActingAs` in a test doesn't dispatch login events. -->
Laravelは、リスナが[after a transaction commits](events.md#database-transactions)に実行される場合でも、認証を中断せずにリスナのエラーを報告し（[reports](errors.md#reporting-errors)）、トランザクションがロールバックされた場合は保留中のイベントを破棄します。テストで[request guard](#stateless-authentication)または`ActingAs`を使ってユーザーを認証しても、ログインイベントはディスパッチされません。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To send a test request as a logged-in user, use `ActingAs` on the test client: -->
ログイン中のユーザーとしてテストリクエストを送るには、テストクライアントで`ActingAs`を使ってください。

```go
package feature_test

import (
	"testing"

	"app/database/factories"
	"app/tests"
)

func TestTheDashboardGreetsTheUser(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).Get("/dashboard").AssertOK().AssertSee("Hello, " + user.Name)
}
```

<!-- `ActingAs` works on routes that a [request guard](#stateless-authentication) protects too, without running the guard. -->
`ActingAs`は、[request guard](#stateless-authentication)が保護するルートでも、ガードを実行せずに動作します。

<!-- The [`User` factory](factories.md) in new applications creates a user whose password is `password`. To test logging in itself, create a user with the factory and post their credentials to your login route. The client keeps the response's cookies, and with them the session, for its next request: -->
新しいアプリケーションの[`User` factory](factories.md)は、パスワードが`password`のユーザーを作成します。ログイン自体をテストするには、ファクトリでユーザーを作成し、ログインルートに認証情報をPOSTしてください。クライアントは、次のリクエストに向けてレスポンスのクッキーと、それに対応するセッションを保持します。

```go
import "net/url"

func TestUsersCanLogIn(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.Post("/login", url.Values{"email": {user.Email}, "password": {"password"}}).
		AssertRedirect("/dashboard").
		AssertAuthenticatedAs(&user)

	client.Get("/dashboard").AssertOK()
}
```

<!-- `AssertAuthenticated` checks that the session has a logged-in user once the request has finished, `AssertAuthenticatedAs(&user)` checks which user, and `AssertGuest` checks that it has none (after a failed login, for example). To check that a login remembered the user, use `AssertCookiePresent("remember_web")`. -->
`AssertAuthenticated` はリクエストの完了後にセッションにログイン中のユーザーがいることを確認し、`AssertAuthenticatedAs(&user)` はそれがどのユーザーかを確認し、`AssertGuest` はユーザーがいないことを確認します（たとえばログインに失敗した後など）。ログイン時にユーザーが記憶されたことを確認するには、`AssertCookiePresent("remember_web")` を使用します。

<!--
> [!NOTE]
> The authentication assertions read the session, and `ActingAs` logs its user in without it. A request sent with `ActingAs` counts as a guest in these assertions unless the handler logs a user in.
-->
> [!NOTE]
> 認証アサーションはセッションを読み取りますが、`ActingAs` はセッションを使わずにユーザーをログインさせます。`ActingAs` を使って送信されたリクエストは、ハンドラーがユーザーをログインさせない限り、これらのアサーションではゲストとして扱われます。

<!-- To test a route protected by [`auth.RequirePassword`](#password-confirmation) without submitting the confirmation form first, chain `PasswordConfirmed` onto `ActingAs`: -->
確認フォームを先に送信せずに、[`auth.RequirePassword`](#password-confirmation)で保護されたルートをテストするには、`ActingAs`に`PasswordConfirmed`をチェーンします。

```go
func TestUsersCanViewSecuritySettings(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).PasswordConfirmed().Get("/settings/security").AssertOK()
}
```
