<!-- # Social login -->
# Social login

<!--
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
- [Retrieving user details](#retrieving-user-details)
    - [Restricting logins to your organization](#restricting-logins-to-your-organization)
- [Testing](#testing)

<a name="introduction"></a>
-->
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
- [Retrieving user details](#retrieving-user-details)
    - [Restricting logins to your organization](#restricting-logins-to-your-organization)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Someone trying your application for the first time may not want to make up yet another password. For example, a **Continue with Google** button lets them sign up with an account they already have, and log back in later with one click. The `auth/social` package lets your users log in with their Google, GitHub, or Microsoft accounts. It sends the user to the provider, checks the response that comes back, and gives you the user's ID, name, and email address. You decide what to store, then log the user in with [`auth.Login`](authentication.md#logging-in-a-user-you-already-have), as you would after any other login. -->
アプリケーションを初めて試すユーザーは、また新しいパスワードを考えたくないかもしれません。たとえば、**Google で続行**ボタンがあれば、すでに持っているアカウントで登録し、後でワンクリックで再びログインできます。`auth/social` パッケージを使うと、ユーザーは Google、GitHub、Microsoft のアカウントでログインできます。このパッケージはユーザーをプロバイダーに転送し、返されたレスポンスを確認して、ユーザーの ID、名前、メールアドレスを提供します。保存する情報を決めたら、他のログインの場合と同様に、[`auth.Login`](authentication.md#logging-in-a-user-you-already-have) でユーザーをログインさせます。

<!-- Social login keeps each login's state in the [session](session.md), so put its routes in your `web` routes. -->
ソーシャルログインは各ログインの状態を [session](session.md) に保持するため、そのルートは `web` ルートに配置してください。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Before your users can log in with a provider, create an OAuth application in that provider's developer console. The console gives you a client ID and a client secret, which you add to your `.env` file. Add only the providers your application offers: -->
ユーザーがプロバイダーを使ってログインできるようにするには、まずそのプロバイダーの開発者コンソールで OAuth アプリケーションを作成します。コンソールで発行されるクライアント ID とクライアントシークレットを、`.env` ファイルに追加します。アプリケーションで提供するプロバイダーのみを追加してください。

```ini
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=

MICROSOFT_CLIENT_ID=
MICROSOFT_CLIENT_SECRET=
```

<!-- When you create the application, the console also asks for a callback URL. That's where the provider sends the user after they approve your application. Laravel expects `/auth/{provider}/callback` on your application's host, such as `https://example.com/auth/google/callback`. For local development, register `http://localhost:8000/auth/google/callback` too. -->
アプリケーションを作成するとき、コンソールではコールバック URL も求められます。これは、ユーザーがアプリケーションを承認した後に、プロバイダーがユーザーを転送する先です。Laravel は、`https://example.com/auth/google/callback` のように、アプリケーションのホスト上の `/auth/{provider}/callback` を想定しています。ローカル開発では、`http://localhost:8000/auth/google/callback` も登録してください。

<!-- To use another callback URL, set `GOOGLE_REDIRECT_URI`, `GITHUB_REDIRECT_URI`, or `MICROSOFT_REDIRECT_URI` to the URL you registered with the provider, and give your [callback route](#routing) the same path. A path on its own is relative to the request's host: -->
別のコールバック URL を使うには、`GOOGLE_REDIRECT_URI`、`GITHUB_REDIRECT_URI`、または `MICROSOFT_REDIRECT_URI` にプロバイダーに登録した URL を設定し、[callback route](#routing) にも同じパスを指定します。パスだけを指定した場合は、リクエストのホストからの相対パスになります。

```ini
GOOGLE_REDIRECT_URI=/login/google/callback
```

<a name="google"></a>
<!-- ### Google -->
### Google

<!-- In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), create an **OAuth client ID** of type **Web application**, and add your callback URL under **Authorized redirect URIs**. -->
[Google Cloud console](https://console.cloud.google.com/apis/credentials) で、種類が **ウェブ アプリケーション**の **OAuth クライアント ID** を作成し、**承認済みのリダイレクト URI** にコールバック URL を追加します。

<a name="github"></a>
<!-- ### GitHub -->
### GitHub

<!-- In your GitHub settings, open **Developer settings**, then **OAuth Apps**, and create a new application. Its **Authorization callback URL** is your callback URL. -->
GitHub の設定で、**開発者設定**、**OAuth アプリ**の順に開き、新しいアプリケーションを作成します。その**認可コールバック URL** が、コールバック URL です。

<a name="microsoft"></a>
<!-- ### Microsoft -->
### Microsoft

<!-- In the Microsoft Entra admin center, open **App registrations** and register a new application. Add your callback URL as a **Web** redirect URI, then create a client secret under **Certificates & secrets**. -->
Microsoft Entra 管理センターで **アプリの登録** を開き、新しいアプリケーションを登録します。コールバック URL を **Web** リダイレクト URI として追加し、**証明書とシークレット** でクライアント シークレットを作成します。

<!-- The **Supported account types** you pick must match `MICROSOFT_TENANT`: -->
選択する **サポートされているアカウントの種類** は、`MICROSOFT_TENANT` と一致している必要があります:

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
| テナント ID | その組織に所属するユーザーのみ |

<!-- Under **Token configuration**, add the `xms_edov` optional claim to the ID token. The claim tells Laravel whether a work or school account's email address belongs to the person logging in. Without it, Laravel reports those addresses as unverified, and your application can't [link the accounts](#linking-existing-accounts) to existing users. Personal Microsoft accounts don't need the claim. -->
**Token configuration** で、ID トークンにオプションのクレーム `xms_edov` を追加します。このクレームは、職場または学校のアカウントのメールアドレスが、ログインする本人のものかどうかを Laravel に伝えます。このクレームがない場合、Laravel はそれらのアドレスを未確認として報告し、アプリケーションは既存のユーザーに [link the accounts](#linking-existing-accounts) できません。個人用 Microsoft アカウントには、このクレームは必要ありません。

<a name="preparing-your-users-table"></a>
<!-- ## Preparing your users table -->
## Preparing your users table

<!-- Your users table needs to record which provider account belongs to each user, so add `provider` and `provider_id` columns. Users who sign up through a provider have no password, so make the `password` column nullable too. This migration changes the `users` table that new applications create: -->
users テーブルには、各ユーザーに属するプロバイダーアカウントを記録する必要があるため、`provider` 列と `provider_id` 列を追加します。プロバイダー経由で登録するユーザーにはパスワードがないため、`password` 列も NULL を許容するようにします。このマイグレーションは、新しいアプリケーションで作成される `users` テーブルを変更します。

```go
// database/migrations/2026_11_12_000000_add_social_login_to_users_table.go
package migrations

import (
	"context"

	"github.com/laravel/go-framework/schema"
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
`database/migrations/migrations.go` 内の `All` に、テーブルを作成するマイグレーションの後でこれを追加します。

```go
{Name: "2026_11_12_000000_add_social_login_to_users_table", Run: addSocialLoginToUsersTable},
```

<!-- Then add the fields to your `User` model, and make its password a pointer, which is `nil` for a user without one. Keep the model's methods, such as `MailAddress`, which [password reset](passwords.md) emails need: -->
次に、`User` モデルにフィールドを追加し、パスワードをポインターにします。パスワードを持たないユーザーの場合、その値は `nil` になります。[password reset](passwords.md) メールに必要な `MailAddress` など、モデルのメソッドは残しておきます。

```go
// models/user.go
type User struct {
	ID              int64      `json:"id"`
	Name            string     `json:"name"`
	Email           string     `json:"email"`
	EmailVerifiedAt *time.Time `json:"email_verified_at"`
	Password        *string    `json:"-"`
	RememberToken   *string    `json:"-"`
	Provider        *string    `json:"provider"`
	ProviderID      *string    `json:"-"`
	CreatedAt       time.Time  `json:"created_at"`
	UpdatedAt       time.Time  `json:"updated_at"`
}
```

<!-- Your login form keeps working for users who have a password. A user who signed up through a provider can't log in through the form until they set a password with a [password reset](passwords.md). -->
パスワードを持つユーザーは、引き続きログインフォームを使用できます。プロバイダー経由で登録したユーザーは、[password reset](passwords.md) でパスワードを設定するまで、フォームからログインできません。

<a name="authentication"></a>
<!-- ## Authentication -->
## Authentication

<a name="routing"></a>
<!-- ### Routing -->
### Routing

<!-- To log users in with a provider, you need two routes: one that sends the user to the provider, and one that receives them when they come back. A `{provider}` parameter lets one pair of routes serve every provider. Add them to `routes/web.go` in a [`RedirectIfAuthenticated`](authentication.md#pages-for-guests-only) group, with your other guest-only pages: -->
プロバイダーを使ってユーザーをログインさせるには、ユーザーをプロバイダーに送るルートと、戻ってきたユーザーを受け取るルートの 2 つが必要です。`{provider}` パラメーターを使うと、1 組のルートですべてのプロバイダーに対応できます。ほかのゲスト専用ページとともに、`routes/web.go` の [`RedirectIfAuthenticated`](authentication.md#pages-for-guests-only) グループにこれらを追加します。

```go
route.Middleware(auth.RedirectIfAuthenticated{}).Group(func(route *routing.Router) {
	route.Get("/auth/{provider}/redirect", sociallogin.Redirect)
	route.Get("/auth/{provider}/callback", sociallogin.Callback)
})
```

<!-- The redirect handler, in a `sociallogin` package of your own, passes the provider to `social.Redirect`, which sends the user to the provider's login page: -->
独自の `sociallogin` パッケージ内のリダイレクトハンドラーは、プロバイダーを `social.Redirect` に渡します。これにより、ユーザーはプロバイダーのログインページに送られます。

```go
// handlers/sociallogin/sociallogin.go
package sociallogin

import (
	"github.com/laravel/go-framework/auth/social"
	"github.com/laravel/go-framework/web"
)

func Redirect(r *web.Request) *web.Response {
	return social.Redirect(r, social.Provider(r.PathValue("provider")))
}
```

<!-- `social.Redirect` accepts `google`, `github`, and `microsoft`, so a request for any other provider name in the URL gets a `404`. A provider whose client ID and secret you haven't set gets a `404` too, and a warning in your log names the variables to set. -->
`social.Redirect` は `google`、`github`、`microsoft` を受け付けるため、URL にそれ以外のプロバイダー名を指定したリクエストには `404` が返されます。クライアント ID とシークレットを設定していないプロバイダーにも `404` が返され、ログの警告に設定すべき変数の名前が示されます。

<!-- Link to the redirect route from your login page, with Inertia's `<Link>` or a plain `<a>` tag. `social.Redirect` tells Inertia to leave your application with a full page load: -->
ログインページから、Inertiaの`<Link>`または通常の`<a>`タグを使ってリダイレクトルートにリンクします。`social.Redirect`は、ページ全体を読み込んでアプリケーションから離れるようInertiaに指示します。

```tsx
import { Link } from "@inertiajs/react";

<Link href="/auth/google/redirect">Continue with Google</Link>
<Link href="/auth/microsoft/redirect">Continue with Microsoft</Link>
```

<a name="logging-the-user-in"></a>
<!-- ### Logging the user in -->
### Logging the user in

<!-- When the user approves your application, the provider sends them back to your callback route. There, `social.User` checks that the callback belongs to a login this user's session started, then asks the provider who the user is. This callback handler, in the same file, creates the user's account on their first visit and logs them in: -->
ユーザーがアプリケーションを承認すると、プロバイダーはユーザーをコールバックルートに戻します。そこで、`social.User`は、このコールバックがこのユーザーのセッションで開始されたログインに対応していることを確認してから、プロバイダーにユーザーの情報を問い合わせます。同じファイル内のこのコールバックハンドラーは、初回アクセス時にユーザーのアカウントを作成し、ログインさせます。

```go
package sociallogin

import (
	"cmp"
	"context"
	"database/sql"
	"errors"

	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/auth/social"
	"github.com/laravel/go-framework/date"
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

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
	provider := string(profile.Provider)

	linked, err := model.Query[models.User]().Where("provider", "=", provider).Where("provider_id", "=", profile.ID).First(ctx)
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

	user, err := model.Query[models.User]().Where("email", "=", email).First(ctx)
	if errors.Is(err, sql.ErrNoRows) {
		now := date.Now(ctx)
		user = models.User{Name: cmp.Or(profile.Name, email), Email: email, EmailVerifiedAt: &now, Provider: &provider, ProviderID: &profile.ID}

		return &user, model.Create(ctx, &user)
	}
	if err != nil {
		return nil, err
	}

	if user.EmailVerifiedAt == nil {
		if err := model.Update(ctx, &user, db.Values{"password": nil, "email_verified_at": date.Now(ctx)}); err != nil {
			return nil, err
		}
	}
	if user.Provider == nil {
		if err := model.Update(ctx, &user, db.Values{"provider": provider, "provider_id": profile.ID}); err != nil {
			return nil, err
		}
	}

	return &user, nil
}
```

<!-- The handler finds a returning user by their ID at the provider, which stays the same when they change their email address there. Always look users up by `profile.Provider` and `profile.ID` first, and never by email alone. -->
ハンドラーは、再訪したユーザーをプロバイダー側のIDで検索します。このIDは、ユーザーがプロバイダー側でメールアドレスを変更しても変わりません。ユーザーを検索するときは、必ず最初に`profile.Provider`と`profile.ID`を使い、メールアドレスだけで検索してはいけません。

<!-- The provider confirmed the new user's email address, so the handler marks it verified, and the user doesn't get a [verification email](verification.md). When the provider sends no verified address, `findOrCreateUser` returns no user, and the handler sends the user back to the login page with a message instead, which it flashes with [`inertia.Flash`](inertia.md#flash-data) so the Inertia login page receives it. -->
プロバイダーが新規ユーザーのメールアドレスを確認済みなので、ハンドラーはそのアドレスを確認済みにし、ユーザーには[verification email](verification.md)が送信されません。プロバイダーが確認済みのアドレスを送信しない場合、`findOrCreateUser`はユーザーを返さず、ハンドラーは代わりにメッセージを添えてユーザーをログインページに戻します。このメッセージは、Inertiaのログインページで受け取れるよう、[`inertia.Flash`](inertia.md#flash-data)でフラッシュデータとして保存します。

<a name="linking-existing-accounts"></a>
<!-- ### Linking existing accounts -->
### Linking existing accounts

<!-- Someone who signed up with a password may later click **Continue with Google**. The handler above finds their account by email address, links it to their Google account, and logs them in. -->
パスワードを使って登録したユーザーが、後から**Googleで続行**をクリックすることがあります。上記のハンドラーは、メールアドレスでアカウントを検索し、Googleアカウントに連携してログインさせます。

<!-- Before it links an account whose email address your application never verified, the handler removes the account's password and marks the address verified. Otherwise, someone could sign up with another person's address and a password of their own, and keep using that password after the address's owner links their Google account. Removing the password also logs out every session and remember cookie made with it. If the owner wants a password, they can set one with a [password reset](passwords.md). -->
アプリケーションでメールアドレスを一度も確認していないアカウントを連携する前に、ハンドラーはそのアカウントのパスワードを削除し、アドレスを確認済みにします。そうしないと、他人のアドレスと自分で決めたパスワードで登録した人が、アドレスの所有者がGoogleアカウントを連携した後も、そのパスワードを使い続けることができてしまいます。パスワードを削除すると、そのパスワードで作成されたすべてのセッションとログイン状態を保持するCookieもログアウトされます。所有者がパスワードを希望する場合は、[password reset](passwords.md)で設定できます。

<!-- Only link accounts by an email address that `VerifiedEmail` returns. It returns the address only when the provider confirmed that the user controls it. An unverified address could be anyone's: the administrator of any Microsoft organization can give one of their accounts your user's address. -->
アカウントの連携には、`VerifiedEmail`が返すメールアドレスだけを使ってください。この関数は、ユーザーがそのアドレスを管理していることをプロバイダーが確認した場合にのみ、アドレスを返します。未確認のアドレスは、誰のものか分かりません。どのMicrosoft組織の管理者でも、自分の組織のアカウントのいずれかに、あなたのユーザーのアドレスを割り当てることができます。

<!-- When you need the address for something else, such as a contact address, read `profile.Email`. It holds the address even when the provider didn't verify it, and `profile.EmailVerified` says whether the provider did. -->
連絡先アドレスなど、別の用途でアドレスが必要な場合は、`profile.Email`を読み取ってください。プロバイダーが確認していない場合でもアドレスが格納されており、`profile.EmailVerified`はプロバイダーが確認したかどうかを示します。

<a name="when-the-user-cancels"></a>
<!-- ### When the user cancels -->
### When the user cancels

<!-- When the user declines on the provider's consent screen, `social.User` returns `social.ErrDenied`. Passed to `web.Fail`, it responds with a `403`. Most applications send the user back to the login page instead, by checking for it first in the callback handler: -->
ユーザーがプロバイダーの同意画面で拒否すると、`social.User` は `social.ErrDenied` を返します。これを `web.Fail` に渡すと、`403` で応答します。ほとんどのアプリケーションでは、代わりにコールバックハンドラーで最初にこのエラーを確認し、ユーザーをログインページに戻します:

```go
profile, err := social.User(r, social.Provider(r.PathValue("provider")))
if errors.Is(err, social.ErrDenied) {
	return web.Redirect("/login")
}
if err != nil {
	return web.Fail(err)
}
```

<!-- Pass the other errors to `web.Fail`. `social.ErrInvalidState` is a `403` for a callback that doesn't belong to a login from this session, such as an old callback URL opened again. A `*social.ProviderError` is a `502` for a provider that failed, and Laravel reports it, so you'll find the reason in your logs. -->
その他のエラーは `web.Fail` に渡します。`social.ErrInvalidState` は、古いコールバック URL を再度開いた場合など、このセッションからのログインに属さないコールバックに対する `403` です。`*social.ProviderError` は、プロバイダーで障害が発生した場合の `502` であり、Laravel がこれを報告するため、ログで原因を確認できます。

<a name="access-scopes-and-optional-parameters"></a>
<!-- ### Access scopes and optional parameters -->
### Access scopes and optional parameters

<!-- Each provider asks for the user's profile and email address by default. To ask for more, such as access to the user's GitHub repositories, call `social.RedirectWith` with the scopes. They add to the defaults: -->
各プロバイダーは、デフォルトでユーザーのプロフィールとメールアドレスを要求します。ユーザーの GitHub リポジトリへのアクセスなど、追加の権限を要求するには、スコープを指定して `social.RedirectWith` を呼び出します。これらはデフォルトのスコープに追加されます:

```go
func ConnectGitHub(r *web.Request) *web.Response {
	return social.RedirectWith(r, social.GitHub, social.Options{Scopes: []string{"repo"}})
}
```

<!-- Some providers accept other parameters on the redirect. For example, `prompt=select_account` makes Google and Microsoft show their account chooser, even when the user is logged in to only one account: -->
一部のプロバイダーは、リダイレクト時にその他のパラメーターを受け付けます。たとえば、`prompt=select_account` を指定すると、ユーザーが 1 つのアカウントにしかログインしていない場合でも、Google と Microsoft はアカウント選択画面を表示します:

```go
return social.RedirectWith(r, social.Google, social.Options{Params: url.Values{"prompt": {"select_account"}}})
```

<!-- Don't put `state`, `scope`, or `redirect_uri` in `Params`. Social login sets them itself, and `RedirectWith` panics on them. Use `Scopes` to ask for scopes. -->
`Params` に `state`、`scope`、`redirect_uri` を入れないでください。ソーシャルログインがこれらを自動で設定するため、指定すると `RedirectWith` がパニックを起こします。スコープを要求するには `Scopes` を使用してください。

<a name="retrieving-user-details"></a>
<!-- ## Retrieving user details -->
## Retrieving user details

<!-- `social.User` returns a `*social.Profile`. These are its fields: -->
`social.User` は `*social.Profile` を返します。そのフィールドは次のとおりです:

<!--
| Field | Type | What it holds |
| --- | --- | --- |
| `Provider` | `social.Provider` | The provider the user logged in with |
| `ID` | `string` | The user's ID at the provider. It never changes |
| `Name` | `string` | The user's full name |
| `Nickname` | `string` | The user's GitHub username. Google and Microsoft don't have one |
| `Email` | `string` | The email address, whether or not the provider verified it |
| `EmailVerified` | `bool` | Whether the provider verified that the user owns `Email` |
| `Avatar` | `string` | The URL of the user's picture, from Google and GitHub |
| `Token` | `social.Token` | The access token, for calling the provider's API on the user's behalf |
| `Raw` | `map[string]any` | Everything the provider said about the user |
-->
| フィールド | 型 | 格納される内容 |
| --- | --- | --- |
| `Provider` | `social.Provider` | ユーザーがログインに使用したプロバイダー |
| `ID` | `string` | プロバイダー側でのユーザーの ID。変更されることはありません |
| `Name` | `string` | ユーザーのフルネーム |
| `Nickname` | `string` | ユーザーの GitHub ユーザー名。Google と Microsoft にはありません |
| `Email` | `string` | プロバイダーによる確認の有無にかかわらず、メールアドレス |
| `EmailVerified` | `bool` | ユーザーが `Email` を所有していることをプロバイダーが確認したかどうか |
| `Avatar` | `string` | Google および GitHub から取得したユーザーの画像の URL |
| `Token` | `social.Token` | ユーザーに代わってプロバイダーの API を呼び出すためのアクセストークン |
| `Raw` | `map[string]any` | プロバイダーが提供したユーザーに関するすべての情報 |

<!-- A field the provider didn't send is empty. The `social.Token` in the `Token` field holds the access token itself in `Access`. Its `Refresh` and `ExpiresAt` fields are set when the provider sends them, and `Scopes` lists the scopes the user granted. Printing a `social.Token` hides the access token, but encoding it as JSON doesn't. If you call the provider's API later, store the `social.Token` in an [encrypted column](encryption.md#encrypting-model-columns). -->
プロバイダーが送信しなかったフィールドは空になります。`Token` フィールドの `social.Token` は、アクセストークン自体を `Access` に保持します。その `Refresh` フィールドと `ExpiresAt` フィールドはプロバイダーが送信した場合に設定され、`Scopes` にはユーザーが許可したスコープが列挙されます。`social.Token` を出力するとアクセストークンは隠されますが、JSON としてエンコードした場合は隠されません。後でプロバイダーの API を呼び出す場合は、`social.Token` を [encrypted column](encryption.md#encrypting-model-columns) に保存してください。

<!-- For anything else the provider sends, read `Raw` in your callback. For Google and Microsoft, `Raw` holds the claims of the user's ID token. For GitHub, it holds the response of GitHub's `/user` API, which includes the user's company: -->
プロバイダーが送信するその他の情報については、コールバック内で `Raw` を読み取ってください。Google と Microsoft の場合、`Raw` はユーザーの ID トークンのクレームを保持します。GitHub の場合は、ユーザーの会社情報を含む GitHub の `/user` API のレスポンスを保持します。

```go
company, _ := profile.Raw["company"].(string)
```

<a name="restricting-logins-to-your-organization"></a>
<!-- ### Restricting logins to your organization -->
### Restricting logins to your organization

<!-- To let only your own organization's Microsoft accounts log in, set [`MICROSOFT_TENANT`](#microsoft) to your tenant ID. Microsoft then refuses everyone else. -->
自分の組織の Microsoft アカウントだけがログインできるようにするには、[`MICROSOFT_TENANT`](#microsoft) にテナント ID を設定します。すると、Microsoft はそれ以外のすべてのユーザーを拒否します。

<!-- Google needs a check in your callback handler, right after `social.User` returns the profile. Google Workspace accounts carry their domain in the `hd` claim, which personal accounts don't have: -->
Google では、コールバックハンドラー内で `social.User` がプロフィールを返した直後にチェックする必要があります。Google Workspace アカウントは `hd` クレームにドメインを含みますが、個人アカウントにはこのクレームがありません。

```go
if profile.Provider == social.Google && profile.Raw["hd"] != "example.com" {
	return web.Abort(http.StatusForbidden)
}
```

<!-- You may also pass `"hd": {"example.com"}` in [`Params`](#access-scopes-and-optional-parameters), so Google's account chooser offers only your organization's accounts. Keep the check anyway, since anyone can remove the parameter from the URL. -->
[`Params`](#access-scopes-and-optional-parameters) に `"hd": {"example.com"}` を渡して、Google のアカウント選択画面に自分の組織のアカウントだけが表示されるようにすることもできます。ただし、誰でも URL からパラメーターを削除できるため、チェックは残しておいてください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Your tests shouldn't log in to Google. The test client's `FakeSocial` method returns a client whose logins with a provider skip it. With that client, `social.Redirect` sends the user to a fake URL, and `social.User` returns the profile you give it, without asking the provider or checking the session: -->
テストでは Google にログインすべきではありません。テストクライアントの `FakeSocial` メソッドは、プロバイダーを使ったログイン時にそのプロバイダーをスキップするクライアントを返します。このクライアントでは、`social.Redirect` はユーザーを偽の URL に送り、`social.User` はプロバイダーへの問い合わせやセッションのチェックを行わずに、指定したプロフィールを返します。

```go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/auth/social"
	"github.com/laravel/go-framework/db"

	"app/tests"
)

func TestPeopleCanSignUpWithGoogle(t *testing.T) {
	client := tests.New(t)
	google := client.FakeSocial(social.Google, &social.Profile{ID: "google-123", Name: "Taylor Otwell", Email: "taylor@laravel.com", EmailVerified: true})

	google.Get("/auth/google/redirect").AssertRedirect("https://social.fake/google/authorize")
	google.Get("/auth/google/callback").AssertRedirect("/dashboard")

	client.Get("/dashboard").AssertOK()
	client.AssertDatabaseHas("users", db.Values{"email": "taylor@laravel.com", "provider_id": "google-123"})
}
```

<!-- The fake client shares its cookies with `client`, so the user it logged in stays logged in for `client`'s requests. -->
偽のクライアントは `client` と Cookie を共有するため、そのクライアントでログインしたユーザーは、`client` のリクエストでもログイン状態を維持します。

<!-- A fake profile's `Raw` is `nil`, so code that reads it, such as the [`hd` check](#restricting-logins-to-your-organization), finds no claims. Give the fake profile the claims the provider would send, as in `Raw: map[string]any{"hd": "example.com"}`. -->
偽のプロフィールの `Raw` は `nil` なので、[`hd` check](#restricting-logins-to-your-organization) など、それを読み取るコードではクレームが見つかりません。`Raw: map[string]any{"hd": "example.com"}` のように、プロバイダーが送信するクレームを偽のプロフィールに設定してください。

<!-- To test a user who arrives with an unverified email address, leave `EmailVerified` false. To test a user who cancels, use `FakeSocialDenied`. This test expects the callback from [When the user cancels](#when-the-user-cancels), which sends them back to the login page: -->
未確認のメールアドレスでアクセスするユーザーをテストするには、`EmailVerified` を false のままにします。キャンセルするユーザーをテストするには、`FakeSocialDenied` を使用します。このテストでは、[When the user cancels](#when-the-user-cancels) からのコールバックを想定しており、そのコールバックはユーザーをログインページに戻します:

```go
client.FakeSocialDenied(social.Microsoft).Get("/auth/microsoft/callback").AssertRedirect("/login")
```
