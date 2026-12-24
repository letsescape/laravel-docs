<!-- # Social Login -->
# Social Login

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Google](#google)
    - [GitHub](#github)
    - [Microsoft](#microsoft)
- [Preparing your users table](#preparing-your-users-table)
- [Authentication](#authentication)
    - [Routing](#routing)
    - [Logging the user in](#logging-the-user-in)
    - [Linking existing accounts](#linking-existing-accounts)
    - [When the user cancels](#when-the-user-cancels)
    - [Access scopes and optional parameters](#access-scopes-and-optional-parameters)
    - [Dynamic client credentials](#dynamic-client-credentials)
- [Retrieving user details](#retrieving-user-details)
    - [Restricting logins to your organization](#restricting-logins-to-your-organization)
- [Adding providers](#adding-providers)
    - [Reading profiles from the provider's API](#reading-profiles-from-the-providers-api)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Someone trying your application for the first time may not want to make up yet another password. For example, a **Continue with Google** button lets them sign up with an account they already have, and log back in later with one click. The `auth/social` package lets your users log in with their Google, GitHub, or Microsoft accounts, and you may [add other providers](#adding-providers) like GitLab, Okta, or Keycloak. It sends the user to the provider, checks the response that comes back, and gives you the user's ID, name, and email address. You decide what to store, then log the user in with [`auth.Login`](authentication.md#logging-in-a-user-you-already-have), as you would after any other login. -->
アプリケーションを初めて試すユーザーは、また新しいパスワードを考えたくないかもしれません。たとえば、**Googleで続行**ボタンがあれば、すでに持っているアカウントで登録し、後からワンクリックで再びログインできます。`auth/social`パッケージを使うと、ユーザーはGoogle、GitHub、Microsoftのアカウントでログインでき、GitLab、Okta、Keycloakなどの[add other providers](#adding-providers)こともできます。このパッケージはユーザーをプロバイダーにリダイレクトし、返されたレスポンスを確認して、ユーザーのID、名前、メールアドレスを取得します。何を保存するかを決めたら、ほかのログイン後と同じように、[`auth.Login`](authentication.md#logging-in-a-user-you-already-have)でユーザーをログインさせます。

<!-- Because social login keeps each login's state in the [session](session.md), add its routes to `routes/web.go`, whose routes run in the `web` middleware group. -->
ソーシャルログインは各ログインの状態を[session](session.md)に保持するため、そのルートを`routes/web.go`に追加してください。ここにあるルートは`web`ミドルウェアグループで実行されます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Before your users can log in with a provider, create an OAuth application in that provider's developer console. The console gives you a client ID and a client secret, which you add to your `.env` file. Add only the providers your application offers: -->
ユーザーがプロバイダでログインするには、先にその開発者コンソールで OAuth アプリケーションを作成します。発行されたクライアント ID とクライアントシークレットを `.env` に追加してください。アプリケーションで提供するプロバイダだけを追加します。

```ini
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=

MICROSOFT_CLIENT_ID=
MICROSOFT_CLIENT_SECRET=
```

<!-- When you create the application, the console also asks for a callback URL. That's where the provider sends the user after they approve your application. Laravel expects `/auth/{provider}/callback` on your application's host (for example, `https://example.com/auth/google/callback`). For local development, register `http://localhost:8000/auth/google/callback` too. -->
アプリケーションを作成するとき、コンソールではコールバックURLも求められます。これは、ユーザーがアプリケーションを承認した後に、プロバイダーがユーザーをリダイレクトする先です。Laravelは、アプリケーションのホスト上の`/auth/{provider}/callback`（たとえば`https://example.com/auth/google/callback`）を想定しています。ローカル開発用に、`http://localhost:8000/auth/google/callback`も登録してください。

<!-- To use another callback URL, set `GOOGLE_REDIRECT_URI`, `GITHUB_REDIRECT_URI`, or `MICROSOFT_REDIRECT_URI` to the URL you registered with the provider, and give your [callback route](#routing) the same path. A path on its own is relative to the request's host: -->
別のコールバックURLを使用するには、`GOOGLE_REDIRECT_URI`、`GITHUB_REDIRECT_URI`、または`MICROSOFT_REDIRECT_URI`にプロバイダーに登録したURLを設定し、[callback route](#routing)にも同じパスを指定してください。パスのみを指定した場合は、リクエストのホストからの相対パスになります。

```ini
GOOGLE_REDIRECT_URI=/login/google/callback
```

<a name="google"></a>
<!-- ### Google -->
### Google

<!-- In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), create an **OAuth client ID** of type **Web application**, and add your callback URL under **Authorized redirect URIs**. -->
[Google Cloud console](https://console.cloud.google.com/apis/credentials) で、種類が **ウェブ アプリケーション** の **OAuth クライアント ID** を作成し、**承認済みのリダイレクト URI** にコールバック URL を追加します。

<a name="github"></a>
<!-- ### GitHub -->
### GitHub

<!-- In your GitHub settings, open **Developer settings**, then **OAuth Apps**, and create a new application. Its **Authorization callback URL** is your callback URL. -->
GitHub の設定で **開発者設定**、**OAuth アプリ** の順に開き、新しいアプリケーションを作成します。**認可コールバック URL** にコールバック URL を指定します。

<!-- If your organization uses GitHub Enterprise Server, create the OAuth app on your enterprise instance and set `GITHUB_URL` to its base URL. Laravel redirects logins to that server and reads user profiles from `/api/v3`: -->
組織がGitHub Enterprise Serverを使っている場合は、そのインスタンスでOAuthアプリを作成し、`GITHUB_URL` にベースURLを設定してください。Laravelはログインをそのサーバーへリダイレクトし、`/api/v3` からユーザープロフィールを読み取ります。

```ini
GITHUB_URL=https://github.example.com
```

<a name="microsoft"></a>
<!-- ### Microsoft -->
### Microsoft

<!-- In the Microsoft Entra admin center, open **App registrations** and register a new application. Add your callback URL as a **Web** redirect URI, then create a client secret under **Certificates & secrets**. -->
Microsoft Entra 管理センターで **アプリの登録** を開き、新しいアプリケーションを登録します。コールバック URL を **Web** リダイレクト URI として追加し、**証明書とシークレット** でクライアントシークレットを作成します。

<!-- The **Supported account types** you pick must match `MICROSOFT_TENANT`: -->
選択する **サポートされているアカウントの種類** は `MICROSOFT_TENANT` と一致させる必要があります。

<!--
| `MICROSOFT_TENANT` | Who can log in |
| --- | --- |
| `common` | Anyone with a work, school, or personal Microsoft account. The default |
| `organizations` | Anyone with a work or school account |
| `consumers` | Anyone with a personal Microsoft account |
| A tenant ID | Only people in that one organization |
-->
| `MICROSOFT_TENANT` | ログインできるユーザー |
| --- | --- |
| `common` | 職場、学校、または個人の Microsoft アカウントを持つすべてのユーザー。デフォルト |
| `organizations` | 職場または学校のアカウントを持つすべてのユーザー |
| `consumers` | 個人用 Microsoft アカウントを持つすべてのユーザー |
| テナント ID | その組織に属するユーザーのみ |

<!-- Under **Token configuration**, add the `xms_edov` optional claim to the ID token. The claim tells Laravel whether a work or school account's email address belongs to the person logging in. Without it, Laravel reports those addresses as unverified, and your application can't [link the accounts](#linking-existing-accounts) to existing users. Personal Microsoft accounts don't need the claim. -->
**トークン構成**で、IDトークンに省略可能なクレーム `xms_edov` を追加してください。会社や学校のアカウントのメールアドレスがログインする本人のものかをLaravelに伝えます。このクレームがないと未確認として扱われ、既存ユーザーへ [link the accounts](#linking-existing-accounts) できません。個人のMicrosoftアカウントには不要です。

<a name="preparing-your-users-table"></a>
<!-- ## Preparing your users table -->
## Preparing your users table

<!-- Your users table needs to record which provider account belongs to each user, so add `provider` and `provider_id` columns. Users who sign up through a provider have no password, so make the `password` column nullable too. This migration changes the `users` table that new applications create: -->
usersテーブルには、各ユーザーに属するプロバイダアカウントを記録する必要があるため、`provider` と `provider_id` カラムを追加します。プロバイダ経由で登録したユーザーにはパスワードがないため、`password` カラムもnullableにします。次のマイグレーションは、新規アプリケーションで作成される `users` テーブルを変更します。

```go
// database/migrations/2026_11_12_000000_add_social_login_to_users_table.go
package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func addSocialLoginToUsersTable(ctx context.Context) error {
	return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
		table.String("password").Nullable().Change()
		table.String("provider").Nullable()
		table.String("provider_id").Nullable()

		table.Unique("provider", "provider_id")
	})
}
```

<!-- List it in `All`, in `database/migrations/migrations.go`, after the migration that creates the table: -->
`database/migrations/migrations.go` の `All` で、テーブルを作成するマイグレーションの後に追加します。

```go
{Name: "2026_11_12_000000_add_social_login_to_users_table", Run: addSocialLoginToUsersTable},
```

<!-- Then add the fields to your `User` model, and make its password a pointer, which is `nil` for a user without one. A `social.Provider` field stores the provider's name (`google` or `github`). Keep any methods you've added to the model, like `MailAddress`, which [password reset](passwords.md) emails need: -->
次に、`User`モデルにフィールドを追加し、パスワードをポインタに変更します。パスワードを持たないユーザーの場合、このポインタは`nil`になります。`social.Provider`フィールドにはプロバイダー名（`google`または`github`）を保存します。[password reset](passwords.md)メールに必要な`MailAddress`など、モデルに追加済みのメソッドはそのまま残してください:

```go
// models/user.go
package models

import (
	"time"

	"go.laravel.com/auth/social"
)

type User struct {
	ID              int64            `json:"id"`
	Name            string           `json:"name"`
	Email           string           `json:"email"`
	EmailVerifiedAt *time.Time       `json:"email_verified_at"`
	Password        *string          `json:"-"`
	RememberToken   *string          `json:"-"`
	Provider        *social.Provider `json:"provider"`
	ProviderID      *string          `json:"-"`
	CreatedAt       time.Time        `json:"created_at"`
	UpdatedAt       time.Time        `json:"updated_at"`
}
```

<!-- `Password` is now a `*string`, so `AuthPassword` returns `""` for a user without one: -->
`Password`は`*string`になったため、パスワードを持たないユーザーに対して`AuthPassword`は`""`を返します。

```go
func (u User) AuthPassword() string {
	if u.Password == nil {
		return ""
	}

	return *u.Password
}
```

<!-- Your login form keeps working for users who have a password. A user who signed up through a provider can't log in through the form until they set a password with a [password reset](passwords.md). -->
パスワードを持つユーザーは、引き続きログインフォームを使用できます。プロバイダを通じて登録したユーザーは、[password reset](passwords.md)でパスワードを設定するまで、フォームからログインできません。

<a name="authentication"></a>
<!-- ## Authentication -->
## Authentication

<a name="routing"></a>
<!-- ### Routing -->
### Routing

<!-- To log users in with a provider, you need two routes: one that sends the user to the provider, and one that receives them when they come back. A `{provider}` parameter lets one pair of routes serve every provider. Add them to `routes/web.go` in a [`RedirectIfAuthenticated`](authentication.md#pages-for-guests-only) group, with your other guest-only pages: -->
プロバイダでログインするには、ユーザーをプロバイダへ送るルートと、戻ってきたユーザーを受け取るルートが必要です。`{provider}` パラメータにより、1組のルートですべてのプロバイダを扱えます。`routes/web.go` で、他のゲスト専用ページとともに [`RedirectIfAuthenticated`](authentication.md#pages-for-guests-only) グループへ追加してください。

```go
// routes/web.go
package routes

import (
	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/routing"

	"app/handlers/sociallogin"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Middleware(auth.RedirectIfAuthenticated{}).Group(func(route *routing.Router) {
		route.Get("/auth/{provider}/redirect", sociallogin.Redirect)
		route.Get("/auth/{provider}/callback", sociallogin.Callback)
	})
}
```

<!-- The redirect handler, in a `sociallogin` package of your own, passes the provider to `social.Redirect`, which sends the user to the provider's login page: -->
独自の `sociallogin` パッケージのリダイレクトハンドラーは、プロバイダを `social.Redirect` に渡し、そのログインページへユーザーを送ります。

```go
// handlers/sociallogin/sociallogin.go
package sociallogin

import (
	"go.laravel.com/auth/social"
	"go.laravel.com/web"
)

func Redirect(r *web.Request) *web.Response {
	return social.Redirect(r, social.Provider(r.PathValue("provider")))
}
```

<!-- `social.Redirect` accepts `google`, `github`, `microsoft`, and the names of the [providers you add](#adding-providers), so a request for any other provider name in the URL gets a `404`. A provider whose client ID and secret you haven't set gets a `404` too, and a warning in your log names the variables to set. -->
`social.Redirect` は `google`、`github`、`microsoft`、および [providers you add](#adding-providers) の名前を受け取ります。URLで他の名前を指定すると `404` になります。クライアントIDとシークレットを設定していないプロバイダも `404` となり、ログの警告に設定すべき変数名が表示されます。

<!-- Link to the redirect route from your login page, with Inertia's `<Link>` or a plain `<a>` tag. `social.Redirect` tells Inertia to leave your application with a full page load: -->
ログインページでInertiaの `<Link>` または通常の `<a>` タグを使い、リダイレクトルートへリンクします。`social.Redirect` は、ページ全体を読み込んでアプリケーションから移動するようInertiaへ通知します。

```tsx
import { Link } from "@inertiajs/react";

<Link href="/auth/google/redirect">Continue with Google</Link>
<Link href="/auth/microsoft/redirect">Continue with Microsoft</Link>
```

<a name="logging-the-user-in"></a>
<!-- ### Logging the user in -->
### Logging the user in

<!-- When the user approves your application, the provider sends them back to your callback route. There, `social.User` checks that the callback belongs to a login this user's session started, then asks the provider who the user is. This callback handler, in the same file, creates the user's account on their first visit and logs them in: -->
ユーザーが承認すると、プロバイダはコールバックルートへ戻します。そこで `social.User` は、このユーザーのセッションで開始したログインのコールバックかを確認し、プロバイダへユーザー情報を問い合わせます。同じファイルの次のコールバックハンドラーは、初回訪問時にアカウントを作成し、ユーザーをログインさせます。

```go
package sociallogin

import (
	"cmp"
	"context"
	"database/sql"
	"errors"

	"go.laravel.com/auth"
	"go.laravel.com/auth/social"
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Callback(r *web.Request) *web.Response {
	profile, err := social.User(r, social.Provider(r.PathValue("provider")))
	if err != nil {
		return web.Fail(err)
	}

	user, err := findOrCreateUser(r, profile)
	if err != nil {
		return web.Fail(err)
	}
	if user == nil {
		inertia.Flash(r, "status", "We couldn't confirm your email address.")

		return web.Redirect("/login")
	}

	if err := auth.Login(r, user, true); err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntended("/dashboard")
}

func findOrCreateUser(ctx context.Context, profile *social.Profile) (*models.User, error) {
	linked, err := model.Query[models.User]().
		WhereEq("provider", profile.Provider).
		WhereEq("provider_id", profile.ID).
		First(ctx)
	if err == nil {
		return &linked, nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return nil, err
	}

	email := profile.VerifiedEmail()
	if email == "" {
		return nil, nil
	}

	user, err := model.Query[models.User]().WhereEq("email", email).First(ctx)
	if errors.Is(err, sql.ErrNoRows) {
		now := date.Now(ctx)
		user = models.User{
			Name:            cmp.Or(profile.Name, email),
			Email:           email,
			EmailVerifiedAt: &now,
			Provider:        &profile.Provider,
			ProviderID:      &profile.ID,
		}

		return &user, model.Create(ctx, &user)
	}
	if err != nil {
		return nil, err
	}

	if user.EmailVerifiedAt == nil {
		values := db.Values{"password": nil, "email_verified_at": date.Now(ctx)}
		if err := model.Update(ctx, &user, values); err != nil {
			return nil, err
		}
	}
	if user.Provider == nil {
		values := db.Values{"provider": profile.Provider, "provider_id": profile.ID}
		if err := model.Update(ctx, &user, values); err != nil {
			return nil, err
		}
	}

	return &user, nil
}
```

<!-- The handler finds a returning user by their ID at the provider, which stays the same when they change their email address there. Always look users up by `profile.Provider` and `profile.ID` first, and never by email alone. -->
ハンドラーはプロバイダ側のユーザーIDで再訪したユーザーを検索します。このIDは、プロバイダ側でメールアドレスを変更しても変わりません。常に `profile.Provider` と `profile.ID` で最初に検索し、メールだけで検索しないでください。

<!-- The provider confirmed the new user's email address, so the handler marks it verified, and the user doesn't get a [verification email](verification.md). When the provider sends no verified address, `findOrCreateUser` returns no user, and the handler sends the user back to the login page with a message instead. The handler flashes the message with [`inertia.Flash`](inertia.md#flash-data), so the login page receives it. -->
プロバイダが新規ユーザーのメールアドレスを確認済みなので、ハンドラーは確認済みと記録し、[verification email](verification.md) は送られません。確認済みのアドレスが届かなければ `findOrCreateUser` はユーザーを返さず、ハンドラーはメッセージとともにログインページへ戻します。[`inertia.Flash`](inertia.md#flash-data) でメッセージをフラッシュするため、ログインページで受け取れます。

<a name="linking-existing-accounts"></a>
<!-- ### Linking existing accounts -->
### Linking existing accounts

<!-- Someone who signed up with a password may later click **Continue with Google**. The handler above finds their account by email address, links it to their Google account, and logs them in. -->
パスワードで登録したユーザーが、後から **Google で続行** をクリックする場合があります。上のハンドラーはメールアドレスから既存アカウントを探し、Google アカウントと連携してログインさせます。

<!-- Before it links an account whose email address your application never verified, the handler removes the account's password and marks the address verified. Otherwise, someone could sign up with another person's address and a password of their own, and keep using that password after the address's owner links their Google account. Removing the password also logs out every session and remember cookie made with it. If the owner wants a password, they can set one with a [password reset](passwords.md). -->
アプリケーションでメールアドレスを一度も確認していないアカウントを連携する前に、ハンドラーはそのアカウントのパスワードを削除し、アドレスを確認済みにします。そうしないと、他人のアドレスと自分で決めたパスワードで登録した人が、アドレスの所有者がGoogleアカウントを連携した後も、そのパスワードを使い続けることができてしまいます。パスワードを削除すると、そのパスワードで作成されたすべてのセッションとログイン状態を保持するCookieもログアウトされます。所有者がパスワードを希望する場合は、[password reset](passwords.md)で設定できます。

<!-- Only link accounts by an email address that `VerifiedEmail` returns. It returns the address only when the provider confirmed that the user controls it. An unverified address could be anyone's. For example, the administrator of any Microsoft organization can give one of their accounts your user's email address. Linking by that address would let them log in as your user. -->
アカウントの紐付けには、`VerifiedEmail`が返すメールアドレスのみを使用してください。このメソッドは、ユーザーがそのアドレスを管理していることをプロバイダーが確認した場合にのみ、アドレスを返します。未確認のアドレスは誰のものかわかりません。たとえば、任意のMicrosoft組織の管理者は、自分が管理するアカウントのいずれかに、アプリケーションのユーザーのメールアドレスを設定できます。そのアドレスで紐付けると、その管理者がそのユーザーとしてログインできてしまいます。

<!-- When you need the address for something else (like a contact address), read `profile.Email`. It holds the address even when the provider didn't verify it, and `profile.EmailVerified` says whether the provider did. -->
連絡先アドレスなど、別の用途でアドレスが必要な場合は、`profile.Email`を参照してください。プロバイダーがアドレスを確認していない場合でも、ここにはアドレスが保持されており、`profile.EmailVerified`はプロバイダーが確認したかどうかを示します。

<a name="when-the-user-cancels"></a>
<!-- ### When the user cancels -->
### When the user cancels

<!-- When the user declines on the provider's consent screen, `social.User` returns `social.ErrDenied`. Passed to `web.Fail`, it responds with a `403`. Most applications send the user back to the login page instead, by checking for it first in the callback handler: -->
ユーザーがプロバイダの同意画面で拒否すると、`social.User` は `social.ErrDenied` を返します。`web.Fail` に渡すと `403` で応答します。多くのアプリケーションでは、コールバックハンドラーで先に確認してログインページへ戻します。

```go
profile, err := social.User(r, social.Provider(r.PathValue("provider")))
if errors.Is(err, social.ErrDenied) {
	return web.Redirect("/login")
}
if err != nil {
	return web.Fail(err)
}
```

<!-- Pass the other errors to `web.Fail`. `social.ErrInvalidState` is a `403` for a callback that doesn't belong to a login from this session (an old callback URL opened again, for instance). A `*social.ProviderError` is a `502` for a provider that failed, and Laravel reports it, so you'll find the reason in your logs. -->
その他のエラーは`web.Fail`に渡してください。`social.ErrInvalidState`は、このセッションからのログインに属さないコールバック（たとえば、古いコールバックURLが再度開かれた場合）に対する`403`です。`*social.ProviderError`は、プロバイダーで障害が発生した場合の`502`であり、Laravelがこれを報告するため、ログで原因を確認できます。

<a name="access-scopes-and-optional-parameters"></a>
<!-- ### Access scopes and optional parameters -->
### Access scopes and optional parameters

<!-- Each provider asks for the user's profile and email address by default. To ask for more, such as access to the user's GitHub repositories, call `social.RedirectWith` with the scopes. They add to the defaults: -->
各プロバイダはデフォルトでプロフィールとメールアドレスを要求します。GitHubリポジトリへのアクセスなどを追加で求めるには、スコープを指定して `social.RedirectWith` を呼び出します。指定したスコープはデフォルトに追加されます。

```go
func ConnectGitHub(r *web.Request) *web.Response {
	return social.RedirectWith(r, social.GitHub, social.Options{Scopes: []string{"repo"}})
}
```

<!-- Some providers accept other parameters on the redirect. For example, `prompt=select_account` makes Google and Microsoft show their account chooser, even when the user is logged in to only one account: -->
一部のプロバイダはリダイレクト時に追加のパラメータを受け取ります。たとえば `prompt=select_account` は、一つのアカウントにしかログインしていなくても、Google と Microsoft にアカウント選択画面を表示させます。

```go
return social.RedirectWith(r, social.Google, social.Options{
	Params: url.Values{"prompt": {"select_account"}},
})
```

<!-- Don't put `state`, `scope`, or `redirect_uri` in `Params`. Social login sets them itself, and `RedirectWith` panics on them. Use `Scopes` to ask for scopes. -->
`Params` に `state`、`scope`、`redirect_uri` を入れないでください。ソーシャルログインが設定するため、指定すると `RedirectWith` がパニックを起こします。スコープの要求には `Scopes` を使ってください。

<a name="dynamic-client-credentials"></a>
<!-- ### Dynamic client credentials -->
### Dynamic client credentials

<!-- By default, Laravel reads each provider's OAuth credentials from your `.env` file. If each team in your application stores its own OAuth client in the database, you may load the credentials at runtime. Pass the team's `config.OAuthClient` to both `social.RedirectWith` and `social.UserWith`: -->
デフォルトでは、Laravel は各プロバイダの OAuth 認証情報を `.env` ファイルから読み取ります。アプリケーションの各チームが独自の OAuth クライアントをデータベースに保存している場合は、実行時に認証情報を読み込むことができます。チームの `config.OAuthClient` を `social.RedirectWith` と `social.UserWith` の両方に渡します:

```go
options := social.Options{Client: &config.OAuthClient{
	ClientID:     team.GoogleClientID,
	ClientSecret: team.GoogleClientSecret,
	RedirectURI:  fmt.Sprintf("/auth/google/callback?team=%d", team.ID),
}}

// Redirect...
return social.RedirectWith(r, social.Google, options)

// Callback...
profile, err := social.UserWith(r, social.Google, options)
if err != nil {
	return web.Fail(err)
}
```

<!-- When you supply `Client`, you may leave the provider's client ID, secret, and redirect URI unset in `.env`. Register each callback URL with your OAuth provider, including the query string. -->
`Client` を指定する場合、`.env` でプロバイダのクライアント ID、シークレット、リダイレクト URI を未設定のままにできます。各コールバック URL をクエリ文字列を含めて OAuth プロバイダに登録してください。

<a name="retrieving-user-details"></a>
<!-- ## Retrieving user details -->
## Retrieving user details

<!-- `social.User` returns a `*social.Profile`. These are its fields: -->
`social.User`は`*social.Profile`を返します。そのフィールドは次のとおりです:

<!--
| Field | Type | What it holds |
| --- | --- | --- |
| `Provider` | `social.Provider` | The provider the user logged in with |
| `ID` | `string` | The user's ID at the provider. It never changes |
| `Name` | `string` | The user's full name |
| `Nickname` | `string` | The user's username (for example, their GitHub username). Google and Microsoft don't have one |
| `Email` | `string` | The email address, whether or not the provider verified it |
| `EmailVerified` | `bool` | Whether the provider verified that the user owns `Email` |
| `Avatar` | `string` | The URL of the user's picture. Microsoft doesn't send one |
| `Token` | `social.Token` | The access token, for calling the provider's API on the user's behalf |
| `Raw` | `map[string]any` | Everything the provider said about the user |
-->
| フィールド | 型 | 格納される内容 |
| --- | --- | --- |
| `Provider` | `social.Provider` | ユーザーがログインに使用したプロバイダー |
| `ID` | `string` | プロバイダーでのユーザーの ID。変更されることはありません |
| `Name` | `string` | ユーザーのフルネーム |
| `Nickname` | `string` | ユーザーのユーザー名（例：GitHubのユーザー名）。GoogleとMicrosoftにはユーザー名がありません |
| `Email` | `string` | プロバイダーによる確認の有無にかかわらず、メールアドレス |
| `EmailVerified` | `bool` | ユーザーが `Email` を所有していることをプロバイダーが確認したかどうか |
| `Avatar` | `string` | ユーザーの画像のURL。Microsoftは送信しません |
| `Token` | `social.Token` | ユーザーに代わってプロバイダーの API を呼び出すためのアクセストークン |
| `Raw` | `map[string]any` | プロバイダーが提供したユーザーに関するすべての情報 |

<!-- A field the provider didn't send is empty. The `social.Token` in the `Token` field holds the access token itself in `Access`. Its `Refresh` and `ExpiresAt` fields are set when the provider sends them, and `Scopes` lists the scopes the user granted. Printing a `social.Token` hides the access token, but encoding it as JSON doesn't. If you need to call the provider's API later, store the `social.Token` in an [encrypted column](encryption.md#encrypted-lists-and-structs), which needs a `text` column in its migration (`table.Text("github_token").Nullable()`): -->
プロバイダーが送信しなかったフィールドは空になります。`Token` フィールド内の `social.Token` は、アクセストークン自体を `Access` に保持します。その `Refresh` フィールドと `ExpiresAt` フィールドは、プロバイダーが送信した場合に設定され、`Scopes` にはユーザーが許可したスコープが一覧表示されます。`social.Token` を出力するとアクセストークンは隠されますが、JSON としてエンコードすると隠されません。後でプロバイダーの API を呼び出す必要がある場合は、`social.Token` を [encrypted column](encryption.md#encrypted-lists-and-structs) に保存してください。そのマイグレーションには `text` カラムが必要です（`table.Text("github_token").Nullable()`）：

```go
// models/user.go
package models

import (
	"go.laravel.com/auth/social"
	"go.laravel.com/crypt"
)

type User struct {
	ID int64 `json:"id"`
	// ...
	GitHubToken *crypt.Encrypted[social.Token] `json:"-" db:"github_token"`
}
```

<!-- The `db` tag names the column, since the field's name in snake case would be `git_hub_token`. Save `profile.Token` in your callback, then read the token's `Access` whenever you need to call the provider's API through the [HTTP client](http-client.md): -->
フィールド名をスネークケースにすると `git_hub_token` になるため、`db` タグでカラム名を指定します。コールバックで `profile.Token` を保存し、[HTTP client](http-client.md) でプロバイダAPIを呼び出す際にトークンの `Access` を読み取ります。

```go
// Store the encrypted token in your callback...
err := model.Update(r, user, db.Values{"github_token": profile.Token})

// Later, read the decrypted token to call the provider's API...
if user.GitHubToken != nil {
	repos, err := httpclient.Token(user.GitHubToken.Value.Access).
		Get(r, "https://api.github.com/user/repos")
}
```

<!-- For anything else the provider sends, read `Raw` in your callback. For Google and Microsoft, `Raw` holds the claims of the user's ID token. For GitHub, it holds the response of GitHub's `/user` API, which includes the user's company: -->
プロバイダが送るその他の情報は、コールバックで `Raw` を読み取ります。GoogleとMicrosoftでは、`Raw` にユーザーのIDトークンのクレームが入ります。GitHubでは、会社情報を含む `/user` APIの応答が入ります。

```go
company, _ := profile.Raw["company"].(string)
```

<a name="restricting-logins-to-your-organization"></a>
<!-- ### Restricting logins to your organization -->
### Restricting logins to your organization

<!-- To let only your own organization's Microsoft accounts log in, set [`MICROSOFT_TENANT`](#microsoft) to your tenant ID. Microsoft then refuses everyone else. -->
自分の組織の Microsoft アカウントだけを許可するには、[`MICROSOFT_TENANT`](#microsoft) をテナント ID に設定します。Microsoft はそれ以外のユーザーを拒否します。

<!-- Google needs a check in your callback handler, right after `social.User` returns the profile. Google Workspace accounts carry their domain in the `hd` claim, which personal accounts don't have: -->
Googleでは、コールバックハンドラーで `social.User` がプロフィールを返した直後に確認が必要です。Google Workspaceアカウントは `hd` クレームにドメインを持ちますが、個人アカウントにはありません。

```go
if profile.Provider == social.Google && profile.Raw["hd"] != "example.com" {
	return web.Abort(http.StatusForbidden)
}
```

<!-- You may also pass `"hd": {"example.com"}` in [`Params`](#access-scopes-and-optional-parameters), so Google's account chooser offers only your organization's accounts. Keep the check anyway, since anyone can remove the parameter from the URL. -->
[`Params`](#access-scopes-and-optional-parameters) に `"hd": {"example.com"}` も渡すと、Googleのアカウント選択に組織のアカウントだけを提示できます。誰でもURLからパラメータを削除できるため、確認処理は維持してください。

<a name="adding-providers"></a>
<!-- ## Adding providers -->
## Adding providers

<!-- In addition to Google, GitHub, and Microsoft, you may register any OAuth 2.0 provider, such as GitLab, Okta, or Keycloak, under a name of your choice. Once registered, `social.Redirect`, `social.User`, and `FakeSocial` accept that provider name with the same state and PKCE verification as the built-in providers, so your routes, callback handler, and tests work without changes. Register `/auth/{provider}/callback` as the callback URL in the provider's developer settings (like `/auth/gitlab/callback`). -->
Google、GitHub、Microsoft に加えて、GitLab、Okta、Keycloak など、任意の OAuth 2.0 プロバイダーを好きな名前で登録できます。登録すると、`social.Redirect`、`social.User`、`FakeSocial` はそのプロバイダー名を受け付け、組み込みプロバイダーと同じ state および PKCE の検証を行うため、ルート、コールバックハンドラー、テストは変更せずに動作します。プロバイダーの開発者設定で、`/auth/{provider}/callback` をコールバック URL として登録してください（`/auth/gitlab/callback` など）。

<!-- To add a provider, register a `social.OAuth2` entry in your options' `Register` function inside `bootstrap/app.go` with the provider's authorization URL, token URL, and user info URL. Reading settings from `app.Env()` respects `.env.testing` and `laraveltest.Env` in tests. For example, this registers GitLab and lets you point it at a self-hosted GitLab instance with `GITLAB_URL`: -->
プロバイダーを追加するには、`bootstrap/app.go` 内のオプションの `Register` 関数で、プロバイダーの認可 URL、トークン URL、ユーザー情報 URL を指定して `social.OAuth2` エントリーを登録します。`app.Env()` から設定を読み込むと、テストで `.env.testing` と `laraveltest.Env` が反映されます。たとえば、次の例では GitLab を登録し、`GITLAB_URL` でセルフホストの GitLab インスタンスを参照先に指定できるようにします：

```go
// bootstrap/app.go
func Options() laravel.Options {
	return laravel.Options{
		Register: func(app *laravel.Registrar) error {
			gitlab := app.Env().String("GITLAB_URL", "https://gitlab.com")

			app.SocialProvider("gitlab", social.OAuth2{
				AuthorizeURL: gitlab + "/oauth/authorize",
				TokenURL:     gitlab + "/oauth/token",
				Scopes:       []string{"openid", "profile", "email"},
				ClientID:     app.Env().String("GITLAB_CLIENT_ID"),
				ClientSecret: app.Env().String("GITLAB_CLIENT_SECRET"),
				User:         social.UserInfo(gitlab + "/oauth/userinfo"),
			})

			return nil
		},
		// ...
	}
}
```

```ini
GITLAB_URL=https://gitlab.example.com
GITLAB_CLIENT_ID=
GITLAB_CLIENT_SECRET=
```

<!-- `social.UserInfo` reads standard OpenID Connect user info endpoints, which providers like GitLab, Okta, Keycloak, and Auth0 support. It maps `sub` to `ID`, `preferred_username` to `Nickname`, `picture` to `Avatar`, and `name`, `email`, and `email_verified` to their matching fields on `social.Profile`. Every field the endpoint returns is also available in `Raw` (GitLab's `groups`, for example). Include `"openid"` in `Scopes` so the provider returns standard OpenID Connect claims. -->
`social.UserInfo` は、GitLab、Okta、Keycloak、Auth0 などのプロバイダーがサポートする標準の OpenID Connect ユーザー情報エンドポイントを読み取ります。`sub` を `ID` に、`preferred_username` を `Nickname` に、`picture` を `Avatar` に、そして `name`、`email`、`email_verified` を `social.Profile` 上の対応するフィールドにマッピングします。エンドポイントが返すすべてのフィールドは、`Raw` でも利用できます（たとえば GitLab の `groups`）。プロバイダーが標準の OpenID Connect クレームを返すように、`Scopes` に `"openid"` を含めてください。

<!-- If a provider's `ClientID` is empty, its routes return a `404` response unless you supply [dynamic client credentials](#dynamic-client-credentials). To request additional scopes for a single login, pass them to [`social.RedirectWith`](#access-scopes-and-optional-parameters). -->
プロバイダの `ClientID` が空の場合、[dynamic client credentials](#dynamic-client-credentials) を指定しない限り、そのルートは `404` レスポンスを返します。単一のログインで追加のスコープをリクエストするには、それらを [`social.RedirectWith`](#access-scopes-and-optional-parameters) に渡します。

<!-- If you're distributing a provider in a [package](packages.md), register it inside the package's `Register` method with `app.SocialProvider("gitlab", provider)`. Providers registered in your application's `Register` function take precedence over both package providers and Laravel's built-in `google`, `github`, and `microsoft` providers. -->
[package](packages.md) として配布する場合は、パッケージの `Register` メソッド内で `app.SocialProvider("gitlab", provider)` により登録します。アプリケーションの `Register` 関数で登録したプロバイダは、パッケージとLaravel組み込みの `google`、`github`、`microsoft` の両方より優先されます。

<!--
> [!WARNING]
> `VerifiedEmail` trusts the provider's `email_verified` field. On a provider administered by a third party, such as a customer's Okta organization, that administrator controls which addresses count as verified. Only [link existing accounts](#linking-existing-accounts) by email address through providers whose administrators you trust.
-->
> [!WARNING]
> `VerifiedEmail` はプロバイダーの `email_verified` フィールドを信頼します。顧客の Okta 組織など、第三者が管理するプロバイダーでは、その管理者がどのアドレスを検証済みとみなすかを制御します。メールアドレスによる [link existing accounts](#linking-existing-accounts) は、管理者を信頼できるプロバイダーを通じてのみ行ってください。

<a name="reading-profiles-from-the-providers-api"></a>
<!-- ### Reading profiles from the provider's API -->
### Reading profiles from the provider's API

<!-- Some OAuth 2.0 providers don't return standard OpenID Connect fields. For example, Discord returns the user's handle in `username` and their email verification status in `verified`. For these providers, supply a `User` function that fetches the user's profile using the access token: -->
一部のOAuth 2.0プロバイダは標準OpenID Connectフィールドを返しません。たとえばDiscordはユーザー名を `username`、メール確認状態を `verified` で返します。この場合は、アクセストークンでプロフィールを取得する `User` 関数を指定してください。

```go
// bootstrap/app.go
Register: func(app *laravel.Registrar) error {
	app.SocialProvider("discord", social.OAuth2{
		AuthorizeURL: "https://discord.com/oauth2/authorize",
		TokenURL:     "https://discord.com/api/oauth2/token",
		Scopes:       []string{"identify", "email"},
		ClientID:     app.Env().String("DISCORD_CLIENT_ID"),
		ClientSecret: app.Env().String("DISCORD_CLIENT_SECRET"),
		User:         sociallogin.DiscordUser,
	})

	return nil
},
```

<!-- The `User` function calls Discord's API with the [HTTP client](http-client.md) and maps the response into a `social.Profile`: -->
`User` 関数は [HTTP client](http-client.md) でDiscordのAPIを呼び出し、応答を `social.Profile` にマッピングします。

```go
// handlers/sociallogin/discord.go
package sociallogin

import (
	"context"

	"go.laravel.com/auth/social"
	"go.laravel.com/httpclient"
)

func DiscordUser(ctx context.Context, token social.Token) (*social.Profile, error) {
	res, err := httpclient.Token(token.Access).
		EnsureSuccessful().
		Get(ctx, "https://discord.com/api/users/@me")
	if err != nil {
		return nil, err
	}

	type discordUser struct {
		ID       string `json:"id"`
		Username string `json:"username"`
		Name     string `json:"global_name"`
		Email    string `json:"email"`
		Verified bool   `json:"verified"`
	}
	user, err := res.JSON[discordUser]()
	if err != nil {
		return nil, err
	}

	return &social.Profile{
		ID:            user.ID,
		Name:          user.Name,
		Nickname:      user.Username,
		Email:         user.Email,
		EmailVerified: user.Verified,
	}, nil
}
```

<!-- Laravel populates `Provider` and `Token` on the returned profile automatically. If your `User` function returns an error or an empty `ID`, the login fails with a `*social.ProviderError` and returns a `502` response. Only set `EmailVerified` when the provider explicitly confirms that the user owns the email address, since [linking existing accounts](#linking-existing-accounts) relies on it. -->
Laravelは返されたプロフィールの `Provider` と `Token` を自動で設定します。`User` 関数がエラーまたは空の `ID` を返すと、ログインは `*social.ProviderError` で失敗し、`502` 応答になります。[linking existing accounts](#linking-existing-accounts) が依存するため、プロバイダがメールアドレスの所有を明示的に確認した場合にのみ `EmailVerified` を設定してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Your tests shouldn't log in to Google. The test client's `FakeSocial` method returns a client whose logins with a provider skip it. With that client, `social.Redirect` sends the user to a fake URL, and `social.User` returns the profile you give it, without asking the provider or checking the session: -->
テストでは Google にログインすべきではありません。テストクライアントの `FakeSocial` メソッドは、プロバイダーを使ったログイン時にそのプロバイダーをスキップするクライアントを返します。このクライアントでは、`social.Redirect` はユーザーを偽の URL に送り、`social.User` はプロバイダーへの問い合わせやセッションのチェックを行わずに、指定したプロフィールを返します。

```go
package feature_test

import (
	"testing"

	"go.laravel.com/auth/social"
	"go.laravel.com/db"

	"app/tests"
)

func TestPeopleCanSignUpWithGoogle(t *testing.T) {
	client := tests.New(t)
	google := client.FakeSocial(social.Google, &social.Profile{
		ID:            "google-123",
		Name:          "Taylor Otwell",
		Email:         "taylor@laravel.com",
		EmailVerified: true,
	})

	google.Get("/auth/google/redirect").AssertRedirect("https://social.fake/google/authorize")
	google.Get("/auth/google/callback").AssertRedirect("/dashboard")

	client.Get("/dashboard").AssertOK()
	client.AssertDatabaseHas("users", db.Values{
		"email":       "taylor@laravel.com",
		"provider_id": "google-123",
	})
}
```

<!-- The fake client shares its cookies with `client`, so the user it logged in stays logged in for `client`'s requests. -->
フェイククライアントは Cookie を `client` と共有するため、そのクライアントでログインしたユーザーは、`client` のリクエストでもログイン状態を維持します。

<!-- A fake profile's `Raw` is `nil`, so code that reads it (like the [`hd` check](#restricting-logins-to-your-organization)) finds no claims and refuses the user. Give the fake profile the claims the provider would send in `Raw`: -->
フェイクプロフィールの `Raw` は `nil` なので、それを読み取るコード（[`hd` check](#restricting-logins-to-your-organization) など）はクレームを見つけられず、ユーザーを拒否します。プロバイダーが送信するクレームを、フェイクプロフィールの `Raw` に設定してください：

```go
google := client.FakeSocial(social.Google, &social.Profile{
	ID:            "google-123",
	Email:         "taylor@example.com",
	EmailVerified: true,
	Raw:           map[string]any{"hd": "example.com"},
})
```

<!-- To test a user who arrives with an unverified email address, leave `EmailVerified` false. To test a user who cancels, use `FakeSocialDenied`. This test expects the callback from [When the user cancels](#when-the-user-cancels), which sends them back to the login page: -->
未確認のメールアドレスを持つユーザーをテストするには、`EmailVerified` をfalseのままにします。キャンセルするユーザーには `FakeSocialDenied` を使います。次のテストは、ログインページへ戻す [When the user cancels](#when-the-user-cancels) のコールバックを想定しています。

```go
client.FakeSocialDenied(social.Microsoft).Get("/auth/microsoft/callback").AssertRedirect("/login")
```
