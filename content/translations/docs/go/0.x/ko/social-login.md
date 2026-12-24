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
애플리케이션을 처음 사용하는 사람은 비밀번호를 또 하나 만들고 싶지 않을 수 있습니다. 예를 들어, **Google로 계속하기** 버튼을 사용하면 이미 보유한 계정으로 가입하고 나중에 클릭 한 번으로 다시 로그인할 수 있습니다. `auth/social` 패키지를 사용하면 사용자가 Google, GitHub 또는 Microsoft 계정으로 로그인할 수 있으며, GitLab, Okta 또는 Keycloak과 같은 [add other providers](#adding-providers)도 가능합니다. 이 패키지는 사용자를 프로바이더로 이동시키고, 돌아온 응답을 확인한 다음, 사용자의 ID, 이름, 이메일 주소를 반환합니다. 저장할 정보를 결정한 다음, 다른 로그인 후에 하는 것처럼 [`auth.Login`](authentication.md#logging-in-a-user-you-already-have)으로 사용자를 로그인시킵니다.

<!-- Because social login keeps each login's state in the [session](session.md), add its routes to `routes/web.go`, whose routes run in the `web` middleware group. -->
소셜 로그인은 각 로그인의 상태를 [session](session.md)에 저장하므로, 라우트가 `web` 미들웨어 그룹에서 실행되는 `routes/web.go`에 소셜 로그인 라우트를 추가하세요.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Before your users can log in with a provider, create an OAuth application in that provider's developer console. The console gives you a client ID and a client secret, which you add to your `.env` file. Add only the providers your application offers: -->
사용자가 프로바이더로 로그인하려면 먼저 해당 개발자 콘솔에서 OAuth 애플리케이션을 만들어야 합니다. 콘솔에서 받은 클라이언트 ID와 클라이언트 시크릿을 `.env` 파일에 추가하세요. 애플리케이션이 제공하는 프로바이더만 추가합니다.

```ini
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=

MICROSOFT_CLIENT_ID=
MICROSOFT_CLIENT_SECRET=
```

<!-- When you create the application, the console also asks for a callback URL. That's where the provider sends the user after they approve your application. Laravel expects `/auth/{provider}/callback` on your application's host (for example, `https://example.com/auth/google/callback`). For local development, register `http://localhost:8000/auth/google/callback` too. -->
애플리케이션을 생성할 때 콘솔에서 콜백 URL도 요청합니다. 이 URL은 사용자가 애플리케이션을 승인한 후 프로바이더가 사용자를 보내는 곳입니다. Laravel은 애플리케이션 호스트의 `/auth/{provider}/callback`을 기대합니다(예: `https://example.com/auth/google/callback`). 로컬 개발을 위해 `http://localhost:8000/auth/google/callback`도 등록하세요.

<!-- To use another callback URL, set `GOOGLE_REDIRECT_URI`, `GITHUB_REDIRECT_URI`, or `MICROSOFT_REDIRECT_URI` to the URL you registered with the provider, and give your [callback route](#routing) the same path. A path on its own is relative to the request's host: -->
다른 콜백 URL을 사용하려면 `GOOGLE_REDIRECT_URI`, `GITHUB_REDIRECT_URI` 또는 `MICROSOFT_REDIRECT_URI`를 프로바이더에 등록한 URL로 설정하고, [callback route](#routing)에도 동일한 경로를 지정하세요. 경로만 지정하면 요청 호스트를 기준으로 하는 상대 경로가 됩니다:

```ini
GOOGLE_REDIRECT_URI=/login/google/callback
```

<a name="google"></a>
<!-- ### Google -->
### Google

<!-- In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), create an **OAuth client ID** of type **Web application**, and add your callback URL under **Authorized redirect URIs**. -->
[Google Cloud console](https://console.cloud.google.com/apis/credentials)에서 **웹 애플리케이션** 타입의 **OAuth 클라이언트 ID**를 만들고, **승인된 리디렉션 URI**에 콜백 URL을 추가하세요.

<a name="github"></a>
<!-- ### GitHub -->
### GitHub

<!-- In your GitHub settings, open **Developer settings**, then **OAuth Apps**, and create a new application. Its **Authorization callback URL** is your callback URL. -->
GitHub 설정에서 **개발자 설정**, **OAuth 앱**을 차례로 열고 새 애플리케이션을 만드세요. **인가 콜백 URL**에는 콜백 URL을 지정합니다.

<!-- If your organization uses GitHub Enterprise Server, create the OAuth app on your enterprise instance and set `GITHUB_URL` to its base URL. Laravel redirects logins to that server and reads user profiles from `/api/v3`: -->
조직에서 GitHub Enterprise Server를 사용하면 엔터프라이즈 인스턴스에 OAuth 앱을 만들고 `GITHUB_URL`을 해당 기본 URL로 설정하세요. Laravel은 로그인을 해당 서버로 리다이렉트하고 `/api/v3`에서 사용자 프로필을 읽습니다.

```ini
GITHUB_URL=https://github.example.com
```

<a name="microsoft"></a>
<!-- ### Microsoft -->
### Microsoft

<!-- In the Microsoft Entra admin center, open **App registrations** and register a new application. Add your callback URL as a **Web** redirect URI, then create a client secret under **Certificates & secrets**. -->
Microsoft Entra 관리 센터에서 **앱 등록**을 열고 새 애플리케이션을 등록하세요. 콜백 URL을 **웹** 리디렉션 URI로 추가한 다음 **인증서 및 비밀**에서 클라이언트 시크릿을 만듭니다.

<!-- The **Supported account types** you pick must match `MICROSOFT_TENANT`: -->
선택한 **지원되는 계정 유형**은 `MICROSOFT_TENANT`와 일치해야 합니다.

<!--
| `MICROSOFT_TENANT` | Who can log in |
| --- | --- |
| `common` | Anyone with a work, school, or personal Microsoft account. The default |
| `organizations` | Anyone with a work or school account |
| `consumers` | Anyone with a personal Microsoft account |
| A tenant ID | Only people in that one organization |
-->
| `MICROSOFT_TENANT` | 로그인할 수 있는 사용자 |
| --- | --- |
| `common` | 회사, 학교 또는 개인 Microsoft 계정이 있는 모든 사용자. 기본값 |
| `organizations` | 회사 또는 학교 계정이 있는 모든 사용자 |
| `consumers` | 개인 Microsoft 계정이 있는 누구나 |
| 테넌트 ID | 해당 조직에 속한 사람만 |

<!-- Under **Token configuration**, add the `xms_edov` optional claim to the ID token. The claim tells Laravel whether a work or school account's email address belongs to the person logging in. Without it, Laravel reports those addresses as unverified, and your application can't [link the accounts](#linking-existing-accounts) to existing users. Personal Microsoft accounts don't need the claim. -->
**토큰 구성**에서 ID 토큰에 선택적 클레임 `xms_edov`를 추가하세요. 이 클레임은 회사나 학교 계정의 이메일 주소가 로그인하는 사람의 것인지 Laravel에 알려줍니다. 이 클레임이 없으면 Laravel은 해당 주소를 미확인으로 처리하므로 애플리케이션이 기존 사용자에게 [link the accounts](#linking-existing-accounts)할 수 없습니다. 개인 Microsoft 계정에는 이 클레임이 필요하지 않습니다.

<a name="preparing-your-users-table"></a>
<!-- ## Preparing your users table -->
## Preparing your users table

<!-- Your users table needs to record which provider account belongs to each user, so add `provider` and `provider_id` columns. Users who sign up through a provider have no password, so make the `password` column nullable too. This migration changes the `users` table that new applications create: -->
users 테이블에는 각 사용자가 어떤 프로바이더 계정에 속하는지 기록해야 하므로 `provider`와 `provider_id` 컬럼을 추가합니다. 프로바이더를 통해 가입한 사용자에게는 비밀번호가 없으므로 `password` 컬럼도 nullable로 만듭니다. 다음 마이그레이션은 새 애플리케이션에서 만드는 `users` 테이블을 변경합니다.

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
`database/migrations/migrations.go`의 `All`에서 테이블을 생성하는 마이그레이션 뒤에 추가합니다.

```go
{Name: "2026_11_12_000000_add_social_login_to_users_table", Run: addSocialLoginToUsersTable},
```

<!-- Then add the fields to your `User` model, and make its password a pointer, which is `nil` for a user without one. A `social.Provider` field stores the provider's name (`google` or `github`). Keep any methods you've added to the model, like `MailAddress`, which [password reset](passwords.md) emails need: -->
그런 다음 `User` 모델에 필드를 추가하고 비밀번호를 포인터로 만드세요. 비밀번호가 없는 사용자의 경우 이 포인터는 `nil`입니다. `social.Provider` 필드는 프로바이더의 이름(`google` 또는 `github`)을 저장합니다. [password reset](passwords.md) 이메일에 필요한 `MailAddress`처럼 모델에 추가한 메서드는 그대로 유지하세요:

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
`Password`는 이제 `*string`이므로, 비밀번호가 없는 사용자에 대해 `AuthPassword`는 `""`를 반환합니다:

```go
func (u User) AuthPassword() string {
	if u.Password == nil {
		return ""
	}

	return *u.Password
}
```

<!-- Your login form keeps working for users who have a password. A user who signed up through a provider can't log in through the form until they set a password with a [password reset](passwords.md). -->
로그인 폼은 비밀번호가 있는 사용자에게 계속 작동합니다. 프로바이더를 통해 가입한 사용자는 [password reset](passwords.md)로 비밀번호를 설정하기 전까지 폼을 통해 로그인할 수 없습니다.

<a name="authentication"></a>
<!-- ## Authentication -->
## Authentication

<a name="routing"></a>
<!-- ### Routing -->
### Routing

<!-- To log users in with a provider, you need two routes: one that sends the user to the provider, and one that receives them when they come back. A `{provider}` parameter lets one pair of routes serve every provider. Add them to `routes/web.go` in a [`RedirectIfAuthenticated`](authentication.md#pages-for-guests-only) group, with your other guest-only pages: -->
프로바이더로 로그인하려면 사용자를 프로바이더로 보내는 라우트와 돌아온 사용자를 받는 라우트가 필요합니다. `{provider}` 파라미터를 사용하면 한 쌍의 라우트로 모든 프로바이더를 처리할 수 있습니다. `routes/web.go`에서 다른 게스트 전용 페이지와 함께 [`RedirectIfAuthenticated`](authentication.md#pages-for-guests-only) 그룹에 추가하세요.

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
직접 만든 `sociallogin` 패키지의 리다이렉트 핸들러는 프로바이더를 `social.Redirect`에 전달하여 사용자를 해당 로그인 페이지로 보냅니다.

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
`social.Redirect`는 `google`, `github`, `microsoft`와 [providers you add](#adding-providers)의 이름을 받습니다. URL에서 다른 이름을 요청하면 `404`를 반환합니다. 클라이언트 ID와 시크릿을 설정하지 않은 프로바이더도 `404`를 반환하며, 로그 경고에 설정할 변수 이름을 표시합니다.

<!-- Link to the redirect route from your login page, with Inertia's `<Link>` or a plain `<a>` tag. `social.Redirect` tells Inertia to leave your application with a full page load: -->
로그인 페이지에서 Inertia의 `<Link>`나 일반 `<a>` 태그로 리다이렉트 라우트에 연결합니다. `social.Redirect`는 전체 페이지 로드로 애플리케이션을 벗어나도록 Inertia에 알립니다.

```tsx
import { Link } from "@inertiajs/react";

<Link href="/auth/google/redirect">Continue with Google</Link>
<Link href="/auth/microsoft/redirect">Continue with Microsoft</Link>
```

<a name="logging-the-user-in"></a>
<!-- ### Logging the user in -->
### Logging the user in

<!-- When the user approves your application, the provider sends them back to your callback route. There, `social.User` checks that the callback belongs to a login this user's session started, then asks the provider who the user is. This callback handler, in the same file, creates the user's account on their first visit and logs them in: -->
사용자가 애플리케이션을 승인하면 프로바이더는 사용자를 콜백 라우트로 보냅니다. 여기서 `social.User`는 이 사용자 세션에서 시작한 로그인의 콜백인지 확인하고 프로바이더에 사용자 정보를 요청합니다. 같은 파일의 다음 콜백 핸들러는 첫 방문에 계정을 만들고 사용자를 로그인시킵니다.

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
핸들러는 프로바이더의 사용자 ID로 재방문 사용자를 찾습니다. 이 ID는 프로바이더에서 이메일 주소를 변경해도 유지됩니다. 항상 `profile.Provider`와 `profile.ID`로 먼저 조회하고 이메일만으로 조회하지 마세요.

<!-- The provider confirmed the new user's email address, so the handler marks it verified, and the user doesn't get a [verification email](verification.md). When the provider sends no verified address, `findOrCreateUser` returns no user, and the handler sends the user back to the login page with a message instead. The handler flashes the message with [`inertia.Flash`](inertia.md#flash-data), so the login page receives it. -->
프로바이더가 신규 사용자의 이메일 주소를 확인했으므로 핸들러는 이를 확인 완료로 표시하고 사용자는 [verification email](verification.md)을 받지 않습니다. 프로바이더가 확인된 주소를 보내지 않으면 `findOrCreateUser`는 사용자를 반환하지 않고 핸들러는 메시지와 함께 로그인 페이지로 돌려보냅니다. 핸들러가 [`inertia.Flash`](inertia.md#flash-data)로 메시지를 플래시하므로 로그인 페이지에서 받을 수 있습니다.

<a name="linking-existing-accounts"></a>
<!-- ### Linking existing accounts -->
### Linking existing accounts

<!-- Someone who signed up with a password may later click **Continue with Google**. The handler above finds their account by email address, links it to their Google account, and logs them in. -->
비밀번호로 가입한 사용자가 나중에 **Google로 계속하기**를 클릭할 수 있습니다. 위 핸들러는 이메일로 기존 계정을 찾아 Google 계정과 연결하고 로그인시킵니다.

<!-- Before it links an account whose email address your application never verified, the handler removes the account's password and marks the address verified. Otherwise, someone could sign up with another person's address and a password of their own, and keep using that password after the address's owner links their Google account. Removing the password also logs out every session and remember cookie made with it. If the owner wants a password, they can set one with a [password reset](passwords.md). -->
애플리케이션에서 이메일을 확인한 적이 없는 계정을 연결하기 전에 핸들러는 그 계정의 비밀번호를 제거하고 주소를 확인 완료로 표시합니다. 그렇지 않으면 다른 사람의 주소와 자신이 정한 비밀번호로 가입한 사람이 주소 소유자가 Google 계정을 연결한 후에도 그 비밀번호를 계속 사용할 수 있습니다. 비밀번호를 제거하면 이를 사용해 만든 모든 세션과 기억하기 쿠키도 로그아웃됩니다. 소유자는 비밀번호가 필요하면 [password reset](passwords.md)으로 설정할 수 있습니다.

<!-- Only link accounts by an email address that `VerifiedEmail` returns. It returns the address only when the provider confirmed that the user controls it. An unverified address could be anyone's. For example, the administrator of any Microsoft organization can give one of their accounts your user's email address. Linking by that address would let them log in as your user. -->
`VerifiedEmail`가 반환하는 이메일 주소로만 계정을 연결하세요. 이 함수는 프로바이더가 사용자의 해당 주소 소유를 확인한 경우에만 주소를 반환합니다. 확인되지 않은 주소는 누구의 것이든 될 수 있습니다. 예를 들어, 어떤 Microsoft 조직이든 그 관리자는 자신이 관리하는 계정 중 하나에 여러분의 사용자 이메일 주소를 지정할 수 있습니다. 해당 주소로 계정을 연결하면 그 관리자가 여러분의 사용자로 로그인할 수 있게 됩니다.

<!-- When you need the address for something else (like a contact address), read `profile.Email`. It holds the address even when the provider didn't verify it, and `profile.EmailVerified` says whether the provider did. -->
연락처 주소와 같은 다른 용도로 주소가 필요하면 `profile.Email`를 읽으세요. 프로바이더가 주소를 확인하지 않았더라도 이 필드에는 주소가 들어 있으며, `profile.EmailVerified`는 프로바이더가 주소를 확인했는지 나타냅니다.

<a name="when-the-user-cancels"></a>
<!-- ### When the user cancels -->
### When the user cancels

<!-- When the user declines on the provider's consent screen, `social.User` returns `social.ErrDenied`. Passed to `web.Fail`, it responds with a `403`. Most applications send the user back to the login page instead, by checking for it first in the callback handler: -->
사용자가 프로바이더 동의 화면에서 거절하면 `social.User`는 `social.ErrDenied`를 반환합니다. 이를 `web.Fail`에 전달하면 `403`으로 응답합니다. 대부분의 애플리케이션은 콜백 핸들러에서 먼저 확인하여 로그인 페이지로 돌려보냅니다.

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
다른 오류는 `web.Fail`에 전달하세요. `social.ErrInvalidState`는 이 세션의 로그인에 속하지 않는 콜백(예를 들어, 이전 콜백 URL을 다시 연 경우)에 대한 `403`입니다. `*social.ProviderError`는 프로바이더에서 오류가 발생한 경우의 `502`이며, Laravel이 이를 보고하므로 로그에서 원인을 찾을 수 있습니다.

<a name="access-scopes-and-optional-parameters"></a>
<!-- ### Access scopes and optional parameters -->
### Access scopes and optional parameters

<!-- Each provider asks for the user's profile and email address by default. To ask for more, such as access to the user's GitHub repositories, call `social.RedirectWith` with the scopes. They add to the defaults: -->
각 프로바이더는 기본적으로 사용자 프로필과 이메일 주소를 요청합니다. GitHub 저장소 접근 등 더 많은 권한을 요청하려면 스코프를 지정하여 `social.RedirectWith`를 호출합니다. 지정한 스코프는 기본값에 추가됩니다.

```go
func ConnectGitHub(r *web.Request) *web.Response {
	return social.RedirectWith(r, social.GitHub, social.Options{Scopes: []string{"repo"}})
}
```

<!-- Some providers accept other parameters on the redirect. For example, `prompt=select_account` makes Google and Microsoft show their account chooser, even when the user is logged in to only one account: -->
일부 프로바이더는 리다이렉트 시 다른 파라미터도 받습니다. 예를 들어 `prompt=select_account`는 사용자가 계정 하나에만 로그인했어도 Google과 Microsoft가 계정 선택 화면을 표시하게 합니다.

```go
return social.RedirectWith(r, social.Google, social.Options{
	Params: url.Values{"prompt": {"select_account"}},
})
```

<!-- Don't put `state`, `scope`, or `redirect_uri` in `Params`. Social login sets them itself, and `RedirectWith` panics on them. Use `Scopes` to ask for scopes. -->
`Params`에 `state`, `scope`, `redirect_uri`를 넣지 마세요. 소셜 로그인이 직접 설정하며, 이를 넣으면 `RedirectWith`가 패닉을 발생시킵니다. 스코프 요청에는 `Scopes`를 사용하세요.

<a name="dynamic-client-credentials"></a>
<!-- ### Dynamic client credentials -->
### Dynamic client credentials

<!-- By default, Laravel reads each provider's OAuth credentials from your `.env` file. If each team in your application stores its own OAuth client in the database, you may load the credentials at runtime. Pass the team's `config.OAuthClient` to both `social.RedirectWith` and `social.UserWith`: -->
기본적으로 Laravel은 `.env` 파일에서 각 프로바이더의 OAuth 자격 증명을 읽습니다. 애플리케이션의 각 팀이 자체 OAuth 클라이언트를 데이터베이스에 저장한다면, 런타임에 자격 증명을 불러올 수 있습니다. 팀의 `config.OAuthClient`을 `social.RedirectWith`와 `social.UserWith` 모두에 전달합니다:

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
`Client`을 제공하는 경우, `.env`에서 프로바이더의 클라이언트 ID, 시크릿, 리다이렉트 URI를 설정하지 않아도 됩니다. 각 콜백 URL을 쿼리 문자열을 포함하여 OAuth 프로바이더에 등록합니다.

<a name="retrieving-user-details"></a>
<!-- ## Retrieving user details -->
## Retrieving user details

<!-- `social.User` returns a `*social.Profile`. These are its fields: -->
`social.User`는 `*social.Profile`를 반환합니다. 필드는 다음과 같습니다:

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
| 필드 | 타입 | 저장하는 내용 |
| --- | --- | --- |
| `Provider` | `social.Provider` | 사용자가 로그인에 사용한 프로바이더 |
| `ID` | `string` | 제공업체에서의 사용자 ID. 절대 변경되지 않음 |
| `Name` | `string` | 사용자의 전체 이름 |
| `Nickname` | `string` | 사용자의 사용자 이름(예: GitHub 사용자 이름). Google과 Microsoft에는 사용자 이름이 없음 |
| `Email` | `string` | 프로바이더의 확인 여부와 관계없는 이메일 주소 |
| `EmailVerified` | `bool` | 프로바이더가 사용자의 `Email` 소유 여부를 확인했는지 여부 |
| `Avatar` | `string` | 사용자의 사진 URL. Microsoft는 이를 보내지 않음 |
| `Token` | `social.Token` | 사용자를 대신해 프로바이더의 API를 호출하기 위한 액세스 토큰 |
| `Raw` | `map[string]any` | 프로바이더가 사용자에 관해 전달한 모든 정보 |

<!-- A field the provider didn't send is empty. The `social.Token` in the `Token` field holds the access token itself in `Access`. Its `Refresh` and `ExpiresAt` fields are set when the provider sends them, and `Scopes` lists the scopes the user granted. Printing a `social.Token` hides the access token, but encoding it as JSON doesn't. If you need to call the provider's API later, store the `social.Token` in an [encrypted column](encryption.md#encrypted-lists-and-structs), which needs a `text` column in its migration (`table.Text("github_token").Nullable()`): -->
프로바이더가 보내지 않은 필드는 비어 있습니다. `Token` 필드의 `social.Token`는 `Access`에 액세스 토큰 자체를 보관합니다. `Refresh` 및 `ExpiresAt` 필드는 프로바이더가 해당 값을 보내면 설정되며, `Scopes`에는 사용자가 허용한 스코프가 나열됩니다. `social.Token`를 출력하면 액세스 토큰이 숨겨지지만, JSON으로 인코딩하면 숨겨지지 않습니다. 나중에 프로바이더의 API를 호출해야 한다면 `social.Token`를 [encrypted column](encryption.md#encrypted-lists-and-structs)에 저장하세요. 이를 위해서는 마이그레이션에 `text` 컬럼이 필요합니다(`table.Text("github_token").Nullable()`):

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
필드 이름을 스네이크 케이스로 바꾸면 `git_hub_token`이 되므로 `db` 태그로 컬럼 이름을 지정합니다. 콜백에서 `profile.Token`을 저장한 뒤 [HTTP client](http-client.md)로 프로바이더 API를 호출할 때마다 토큰의 `Access`를 읽습니다.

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
프로바이더가 보내는 나머지 정보는 콜백에서 `Raw`를 읽어 확인합니다. Google과 Microsoft에서는 `Raw`에 사용자 ID 토큰의 클레임이 담깁니다. GitHub에서는 사용자 회사 정보가 포함된 `/user` API 응답이 담깁니다.

```go
company, _ := profile.Raw["company"].(string)
```

<a name="restricting-logins-to-your-organization"></a>
<!-- ### Restricting logins to your organization -->
### Restricting logins to your organization

<!-- To let only your own organization's Microsoft accounts log in, set [`MICROSOFT_TENANT`](#microsoft) to your tenant ID. Microsoft then refuses everyone else. -->
자기 조직의 Microsoft 계정만 허용하려면 [`MICROSOFT_TENANT`](#microsoft)를 테넌트 ID로 설정하세요. Microsoft가 다른 모든 사용자를 거부합니다.

<!-- Google needs a check in your callback handler, right after `social.User` returns the profile. Google Workspace accounts carry their domain in the `hd` claim, which personal accounts don't have: -->
Google은 콜백 핸들러에서 `social.User`가 프로필을 반환한 직후 검사를 추가해야 합니다. Google Workspace 계정은 `hd` 클레임에 도메인이 있으며 개인 계정에는 없습니다.

```go
if profile.Provider == social.Google && profile.Raw["hd"] != "example.com" {
	return web.Abort(http.StatusForbidden)
}
```

<!-- You may also pass `"hd": {"example.com"}` in [`Params`](#access-scopes-and-optional-parameters), so Google's account chooser offers only your organization's accounts. Keep the check anyway, since anyone can remove the parameter from the URL. -->
[`Params`](#access-scopes-and-optional-parameters)에 `"hd": {"example.com"}`도 전달하면 Google 계정 선택기에 조직 계정만 표시할 수 있습니다. 누구나 URL에서 파라미터를 제거할 수 있으므로 검사는 유지하세요.

<a name="adding-providers"></a>
<!-- ## Adding providers -->
## Adding providers

<!-- In addition to Google, GitHub, and Microsoft, you may register any OAuth 2.0 provider, such as GitLab, Okta, or Keycloak, under a name of your choice. Once registered, `social.Redirect`, `social.User`, and `FakeSocial` accept that provider name with the same state and PKCE verification as the built-in providers, so your routes, callback handler, and tests work without changes. Register `/auth/{provider}/callback` as the callback URL in the provider's developer settings (like `/auth/gitlab/callback`). -->
Google, GitHub, Microsoft 외에도 GitLab, Okta, Keycloak 등 모든 OAuth 2.0 프로바이더를 원하는 이름으로 등록할 수 있습니다. 등록 후에는 `social.Redirect`, `social.User`, `FakeSocial`가 해당 프로바이더 이름을 받아들이고 기본 제공 프로바이더와 동일한 state 및 PKCE 검증을 수행하므로, 라우트, 콜백 핸들러, 테스트가 변경 없이 작동합니다. 프로바이더의 개발자 설정에서 `/auth/{provider}/callback`를 콜백 URL로 등록하세요(예: `/auth/gitlab/callback`).

<!-- To add a provider, register a `social.OAuth2` entry in your options' `Register` function inside `bootstrap/app.go` with the provider's authorization URL, token URL, and user info URL. Reading settings from `app.Env()` respects `.env.testing` and `laraveltest.Env` in tests. For example, this registers GitLab and lets you point it at a self-hosted GitLab instance with `GITLAB_URL`: -->
프로바이더를 추가하려면 `bootstrap/app.go`에 있는 옵션의 `Register` 함수에서 프로바이더의 인가 URL, 토큰 URL, 사용자 정보 URL로 `social.OAuth2` 항목을 등록하세요. `app.Env()`에서 설정을 읽으면 테스트에서 `.env.testing`와 `laraveltest.Env`가 반영됩니다. 예를 들어, 다음 코드는 GitLab을 등록하고 `GITLAB_URL`를 사용하여 자체 호스팅 GitLab 인스턴스를 가리키도록 설정할 수 있게 합니다:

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
`social.UserInfo`는 GitLab, Okta, Keycloak, Auth0 등의 프로바이더가 지원하는 표준 OpenID Connect 사용자 정보 엔드포인트를 읽습니다. `sub`를 `ID`에, `preferred_username`를 `Nickname`에, `picture`를 `Avatar`에 매핑하고, `name`, `email`, `email_verified`를 `social.Profile`의 해당 필드에 매핑합니다. 엔드포인트가 반환하는 모든 필드는 `Raw`에서도 사용할 수 있습니다(예: GitLab의 `groups`). 프로바이더가 표준 OpenID Connect 클레임을 반환하도록 `Scopes`에 `"openid"`를 포함하세요.

<!-- If a provider's `ClientID` is empty, its routes return a `404` response unless you supply [dynamic client credentials](#dynamic-client-credentials). To request additional scopes for a single login, pass them to [`social.RedirectWith`](#access-scopes-and-optional-parameters). -->
프로바이더의 `ClientID`이 비어 있으면 [dynamic client credentials](#dynamic-client-credentials)를 제공하지 않는 한 해당 프로바이더의 라우트는 `404` 응답을 반환합니다. 단일 로그인에 추가 스코프를 요청하려면 해당 스코프를 [`social.RedirectWith`](#access-scopes-and-optional-parameters)에 전달합니다.

<!-- If you're distributing a provider in a [package](packages.md), register it inside the package's `Register` method with `app.SocialProvider("gitlab", provider)`. Providers registered in your application's `Register` function take precedence over both package providers and Laravel's built-in `google`, `github`, and `microsoft` providers. -->
[package](packages.md)로 프로바이더를 배포한다면 패키지의 `Register` 메서드 안에서 `app.SocialProvider("gitlab", provider)`로 등록합니다. 애플리케이션의 `Register` 함수에 등록한 프로바이더는 패키지 프로바이더와 Laravel 내장 `google`, `github`, `microsoft` 프로바이더보다 우선합니다.

<!--
> [!WARNING]
> `VerifiedEmail` trusts the provider's `email_verified` field. On a provider administered by a third party, such as a customer's Okta organization, that administrator controls which addresses count as verified. Only [link existing accounts](#linking-existing-accounts) by email address through providers whose administrators you trust.
-->
> [!WARNING]
> `VerifiedEmail`는 프로바이더의 `email_verified` 필드를 신뢰합니다. 고객의 Okta 조직처럼 제3자가 관리하는 프로바이더에서는 해당 관리자가 어떤 주소를 검증된 것으로 간주할지 결정합니다. 관리자를 신뢰하는 프로바이더를 통해서만 이메일 주소로 [link existing accounts](#linking-existing-accounts)하세요.

<a name="reading-profiles-from-the-providers-api"></a>
<!-- ### Reading profiles from the provider's API -->
### Reading profiles from the provider's API

<!-- Some OAuth 2.0 providers don't return standard OpenID Connect fields. For example, Discord returns the user's handle in `username` and their email verification status in `verified`. For these providers, supply a `User` function that fetches the user's profile using the access token: -->
일부 OAuth 2.0 프로바이더는 표준 OpenID Connect 필드를 반환하지 않습니다. 예를 들어 Discord는 사용자 이름을 `username`으로, 이메일 확인 상태를 `verified`로 반환합니다. 이런 프로바이더에는 액세스 토큰으로 사용자 프로필을 가져오는 `User` 함수를 제공하세요.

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
`User` 함수는 [HTTP client](http-client.md)로 Discord API를 호출하고 응답을 `social.Profile`에 매핑합니다.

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
Laravel은 반환된 프로필의 `Provider`와 `Token`을 자동으로 채웁니다. `User` 함수가 오류나 빈 `ID`를 반환하면 로그인은 `*social.ProviderError`로 실패하고 `502` 응답을 반환합니다. [linking existing accounts](#linking-existing-accounts)가 의존하므로 프로바이더가 사용자에게 이메일 주소가 속한다고 명시적으로 확인한 경우에만 `EmailVerified`를 설정하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Your tests shouldn't log in to Google. The test client's `FakeSocial` method returns a client whose logins with a provider skip it. With that client, `social.Redirect` sends the user to a fake URL, and `social.User` returns the profile you give it, without asking the provider or checking the session: -->
테스트에서 Google에 로그인해서는 안 됩니다. 테스트 클라이언트의 `FakeSocial` 메서드는 프로바이더를 통한 로그인 시 해당 프로바이더를 건너뛰는 클라이언트를 반환합니다. 이 클라이언트에서는 `social.Redirect`가 사용자를 가짜 URL로 보내고, `social.User`는 프로바이더에게 요청하거나 세션을 확인하지 않고 전달받은 프로필을 반환합니다:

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
가짜 클라이언트는 `client`와 쿠키를 공유하므로, 이 클라이언트가 로그인시킨 사용자는 `client`의 요청에서도 로그인 상태를 유지합니다.

<!-- A fake profile's `Raw` is `nil`, so code that reads it (like the [`hd` check](#restricting-logins-to-your-organization)) finds no claims and refuses the user. Give the fake profile the claims the provider would send in `Raw`: -->
가짜 프로필의 `Raw`는 `nil`이므로, 이를 읽는 코드(예: [`hd` check](#restricting-logins-to-your-organization))는 클레임을 찾지 못해 사용자를 거부합니다. 프로바이더가 보낼 클레임을 가짜 프로필의 `Raw`에 넣으세요:

```go
google := client.FakeSocial(social.Google, &social.Profile{
	ID:            "google-123",
	Email:         "taylor@example.com",
	EmailVerified: true,
	Raw:           map[string]any{"hd": "example.com"},
})
```

<!-- To test a user who arrives with an unverified email address, leave `EmailVerified` false. To test a user who cancels, use `FakeSocialDenied`. This test expects the callback from [When the user cancels](#when-the-user-cancels), which sends them back to the login page: -->
미확인 이메일 주소로 접근하는 사용자를 테스트하려면 `EmailVerified`를 false로 둡니다. 취소한 사용자는 `FakeSocialDenied`로 테스트합니다. 다음 테스트는 로그인 페이지로 돌려보내는 [When the user cancels](#when-the-user-cancels)의 콜백을 전제로 합니다.

```go
client.FakeSocialDenied(social.Microsoft).Get("/auth/microsoft/callback").AssertRedirect("/login")
```
