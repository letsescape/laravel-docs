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
애플리케이션을 처음 사용해 보는 사람은 비밀번호를 또 하나 만들고 싶지 않을 수 있습니다. 예를 들어 **Google로 계속하기** 버튼을 사용하면 이미 가지고 있는 계정으로 가입하고, 나중에 클릭 한 번으로 다시 로그인할 수 있습니다. `auth/social` 패키지를 사용하면 사용자가 Google, GitHub 또는 Microsoft 계정으로 로그인할 수 있습니다. 이 패키지는 사용자를 프로바이더로 보내고, 돌아온 응답을 확인한 다음, 사용자의 ID, 이름, 이메일 주소를 제공합니다. 저장할 정보를 결정한 다음, 다른 로그인 이후와 마찬가지로 [`auth.Login`](authentication.md#logging-in-a-user-you-already-have)을 사용해 사용자를 로그인시킵니다.

<!-- Social login keeps each login's state in the [session](session.md), so put its routes in your `web` routes. -->
소셜 로그인은 각 로그인의 상태를 [session](session.md)에 저장하므로, 소셜 로그인 라우트는 `web` 라우트에 배치하세요.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Before your users can log in with a provider, create an OAuth application in that provider's developer console. The console gives you a client ID and a client secret, which you add to your `.env` file. Add only the providers your application offers: -->
사용자가 프로바이더를 통해 로그인할 수 있도록 하려면 먼저 해당 프로바이더의 개발자 콘솔에서 OAuth 애플리케이션을 생성하세요. 콘솔에서 제공하는 클라이언트 ID와 클라이언트 시크릿을 `.env` 파일에 추가하세요. 애플리케이션에서 제공하는 프로바이더만 추가하세요:

```ini
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=

MICROSOFT_CLIENT_ID=
MICROSOFT_CLIENT_SECRET=
```

<!-- When you create the application, the console also asks for a callback URL. That's where the provider sends the user after they approve your application. Laravel expects `/auth/{provider}/callback` on your application's host, such as `https://example.com/auth/google/callback`. For local development, register `http://localhost:8000/auth/google/callback` too. -->
애플리케이션을 생성할 때 콘솔에서 콜백 URL도 요청합니다. 이는 사용자가 애플리케이션을 승인한 후 프로바이더가 사용자를 보내는 주소입니다. Laravel은 애플리케이션의 호스트에 `/auth/{provider}/callback` 경로가 있을 것으로 기대합니다. 예를 들면 `https://example.com/auth/google/callback`입니다. 로컬 개발을 위해 `http://localhost:8000/auth/google/callback`도 등록하세요.

<!-- To use another callback URL, set `GOOGLE_REDIRECT_URI`, `GITHUB_REDIRECT_URI`, or `MICROSOFT_REDIRECT_URI` to the URL you registered with the provider, and give your [callback route](#routing) the same path. A path on its own is relative to the request's host: -->
다른 콜백 URL을 사용하려면 `GOOGLE_REDIRECT_URI`, `GITHUB_REDIRECT_URI` 또는 `MICROSOFT_REDIRECT_URI`를 프로바이더에 등록한 URL로 설정하고, [callback route](#routing)에도 같은 경로를 지정하세요. 경로만 지정하면 요청 호스트를 기준으로 하는 상대 경로가 됩니다:

```ini
GOOGLE_REDIRECT_URI=/login/google/callback
```

<a name="google"></a>
<!-- ### Google -->
### Google

<!-- In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), create an **OAuth client ID** of type **Web application**, and add your callback URL under **Authorized redirect URIs**. -->
[Google Cloud console](https://console.cloud.google.com/apis/credentials)에서 **웹 애플리케이션** 유형의 **OAuth 클라이언트 ID**를 생성하고, **승인된 리디렉션 URI**에 콜백 URL을 추가하세요.

<a name="github"></a>
<!-- ### GitHub -->
### GitHub

<!-- In your GitHub settings, open **Developer settings**, then **OAuth Apps**, and create a new application. Its **Authorization callback URL** is your callback URL. -->
GitHub 설정에서 **개발자 설정**을 연 다음 **OAuth 앱**을 열고 새 애플리케이션을 생성하세요. 해당 애플리케이션의 **인증 콜백 URL**은 자신의 콜백 URL입니다.

<a name="microsoft"></a>
<!-- ### Microsoft -->
### Microsoft

<!-- In the Microsoft Entra admin center, open **App registrations** and register a new application. Add your callback URL as a **Web** redirect URI, then create a client secret under **Certificates & secrets**. -->
Microsoft Entra 관리 센터에서 **앱 등록**을 열고 새 애플리케이션을 등록하세요. 콜백 URL을 **웹** 리디렉션 URI로 추가한 다음, **인증서 및 비밀**에서 클라이언트 비밀을 만드세요.

<!-- The **Supported account types** you pick must match `MICROSOFT_TENANT`: -->
선택한 **지원되는 계정 유형**은 `MICROSOFT_TENANT`와 일치해야 합니다:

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
| `consumers` | 개인 Microsoft 계정이 있는 모든 사용자 |
| 테넌트 ID | 해당 조직에 속한 사람만 |

<!-- Under **Token configuration**, add the `xms_edov` optional claim to the ID token. The claim tells Laravel whether a work or school account's email address belongs to the person logging in. Without it, Laravel reports those addresses as unverified, and your application can't [link the accounts](#linking-existing-accounts) to existing users. Personal Microsoft accounts don't need the claim. -->
**Token configuration**에서 ID 토큰에 `xms_edov` 선택적 클레임을 추가하세요. 이 클레임은 회사 또는 학교 계정의 이메일 주소가 로그인하는 사람의 것인지 Laravel에 알려줍니다. 이 클레임이 없으면 Laravel은 해당 주소를 확인되지 않은 것으로 보고하며, 애플리케이션은 기존 사용자에게 [link the accounts](#linking-existing-accounts)할 수 없습니다. 개인 Microsoft 계정에는 이 클레임이 필요하지 않습니다.

<a name="preparing-your-users-table"></a>
<!-- ## Preparing your users table -->
## Preparing your users table

<!-- Your users table needs to record which provider account belongs to each user, so add `provider` and `provider_id` columns. Users who sign up through a provider have no password, so make the `password` column nullable too. This migration changes the `users` table that new applications create: -->
users 테이블에는 각 사용자에게 어떤 프로바이더 계정이 연결되어 있는지 기록해야 하므로 `provider` 및 `provider_id` 열을 추가하세요. 프로바이더를 통해 가입하는 사용자에게는 비밀번호가 없으므로 `password` 열도 null을 허용하도록 설정하세요. 이 마이그레이션은 새 애플리케이션에서 생성하는 `users` 테이블을 변경합니다:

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
`All`의 `database/migrations/migrations.go`에 테이블을 생성하는 마이그레이션 다음으로 이 마이그레이션을 추가하세요:

```go
{Name: "2026_11_12_000000_add_social_login_to_users_table", Run: addSocialLoginToUsersTable},
```

<!-- Then add the fields to your `User` model, and make its password a pointer, which is `nil` for a user without one. Keep the model's methods, such as `MailAddress`, which [password reset](passwords.md) emails need: -->
그런 다음 `User` 모델에 필드를 추가하고, 비밀번호를 포인터로 변경하세요. 비밀번호가 없는 사용자의 경우 이 값은 `nil`입니다. [password reset](passwords.md) 이메일에 필요한 `MailAddress` 같은 모델의 메서드는 유지하세요:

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
비밀번호가 있는 사용자는 로그인 폼을 계속 사용할 수 있습니다. 프로바이더를 통해 가입한 사용자는 [password reset](passwords.md)으로 비밀번호를 설정하기 전까지 폼을 통해 로그인할 수 없습니다.

<a name="authentication"></a>
<!-- ## Authentication -->
## Authentication

<a name="routing"></a>
<!-- ### Routing -->
### Routing

<!-- To log users in with a provider, you need two routes: one that sends the user to the provider, and one that receives them when they come back. A `{provider}` parameter lets one pair of routes serve every provider. Add them to `routes/web.go` in a [`RedirectIfAuthenticated`](authentication.md#pages-for-guests-only) group, with your other guest-only pages: -->
프로바이더를 통해 사용자를 로그인시키려면 두 개의 라우트가 필요합니다. 하나는 사용자를 프로바이더로 보내고, 다른 하나는 사용자가 돌아왔을 때 받아들입니다. `{provider}` 매개변수를 사용하면 한 쌍의 라우트로 모든 프로바이더를 처리할 수 있습니다. `routes/web.go`의 [`RedirectIfAuthenticated`](authentication.md#pages-for-guests-only) 그룹에 다른 게스트 전용 페이지와 함께 추가하세요:

```go
route.Middleware(auth.RedirectIfAuthenticated{}).Group(func(route *routing.Router) {
	route.Get("/auth/{provider}/redirect", sociallogin.Redirect)
	route.Get("/auth/{provider}/callback", sociallogin.Callback)
})
```

<!-- The redirect handler, in a `sociallogin` package of your own, passes the provider to `social.Redirect`, which sends the user to the provider's login page: -->
직접 만든 `sociallogin` 패키지의 리디렉션 핸들러는 프로바이더를 `social.Redirect`에 전달하며, 이는 사용자를 프로바이더의 로그인 페이지로 보냅니다:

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
`social.Redirect`은 `google`, `github`, `microsoft`을 허용하므로 URL에 다른 프로바이더 이름이 포함된 요청은 `404`을 받습니다. 클라이언트 ID와 시크릿을 설정하지 않은 프로바이더도 `404`을 받으며, 로그의 경고에 설정해야 할 변수 이름이 표시됩니다.

<!-- Link to the redirect route from your login page, with Inertia's `<Link>` or a plain `<a>` tag. `social.Redirect` tells Inertia to leave your application with a full page load: -->
로그인 페이지에서 Inertia의 `<Link>` 또는 일반 `<a>` 태그로 리디렉션 라우트에 연결하세요. `social.Redirect`는 Inertia가 전체 페이지를 로드하여 애플리케이션을 벗어나도록 지시합니다:

```tsx
import { Link } from "@inertiajs/react";

<Link href="/auth/google/redirect">Continue with Google</Link>
<Link href="/auth/microsoft/redirect">Continue with Microsoft</Link>
```

<a name="logging-the-user-in"></a>
<!-- ### Logging the user in -->
### Logging the user in

<!-- When the user approves your application, the provider sends them back to your callback route. There, `social.User` checks that the callback belongs to a login this user's session started, then asks the provider who the user is. This callback handler, in the same file, creates the user's account on their first visit and logs them in: -->
사용자가 애플리케이션을 승인하면 프로바이더는 사용자를 콜백 라우트로 돌려보냅니다. 여기서 `social.User`는 콜백이 이 사용자의 세션에서 시작한 로그인에 해당하는지 확인한 다음, 프로바이더에게 사용자가 누구인지 요청합니다. 같은 파일에 있는 이 콜백 핸들러는 사용자가 처음 방문하면 계정을 생성하고 로그인시킵니다:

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
핸들러는 프로바이더 측의 사용자 ID로 재방문 사용자를 찾습니다. 이 ID는 사용자가 프로바이더 측에서 이메일 주소를 변경해도 동일하게 유지됩니다. 항상 `profile.Provider`와 `profile.ID`로 사용자를 먼저 조회하고, 절대로 이메일만으로 조회하지 마세요.

<!-- The provider confirmed the new user's email address, so the handler marks it verified, and the user doesn't get a [verification email](verification.md). When the provider sends no verified address, `findOrCreateUser` returns no user, and the handler sends the user back to the login page with a message instead, which it flashes with [`inertia.Flash`](inertia.md#flash-data) so the Inertia login page receives it. -->
프로바이더가 새 사용자의 이메일 주소를 확인했으므로 핸들러는 해당 주소를 인증된 것으로 표시하며, 사용자는 [verification email](verification.md)을 받지 않습니다. 프로바이더가 인증된 주소를 보내지 않으면 `findOrCreateUser`는 사용자를 반환하지 않고, 핸들러는 대신 메시지와 함께 사용자를 로그인 페이지로 돌려보냅니다. 이 메시지는 Inertia 로그인 페이지에서 받을 수 있도록 [`inertia.Flash`](inertia.md#flash-data)로 플래시 데이터에 저장합니다.

<a name="linking-existing-accounts"></a>
<!-- ### Linking existing accounts -->
### Linking existing accounts

<!-- Someone who signed up with a password may later click **Continue with Google**. The handler above finds their account by email address, links it to their Google account, and logs them in. -->
비밀번호로 가입한 사용자가 나중에 **Google로 계속하기**를 클릭할 수 있습니다. 위 핸들러는 이메일 주소로 사용자의 계정을 찾아 Google 계정과 연결하고 로그인시킵니다.

<!-- Before it links an account whose email address your application never verified, the handler removes the account's password and marks the address verified. Otherwise, someone could sign up with another person's address and a password of their own, and keep using that password after the address's owner links their Google account. Removing the password also logs out every session and remember cookie made with it. If the owner wants a password, they can set one with a [password reset](passwords.md). -->
애플리케이션에서 이메일 주소를 한 번도 인증하지 않은 계정을 연결하기 전에, 핸들러는 계정의 비밀번호를 제거하고 해당 주소를 인증된 것으로 표시합니다. 그렇지 않으면 누군가가 다른 사람의 주소와 자신이 정한 비밀번호로 가입한 뒤, 주소 소유자가 Google 계정을 연결한 후에도 그 비밀번호를 계속 사용할 수 있습니다. 비밀번호를 제거하면 해당 비밀번호로 생성된 모든 세션과 로그인 유지 쿠키도 로그아웃 처리됩니다. 소유자가 비밀번호를 원하면 [password reset](passwords.md)을 통해 설정할 수 있습니다.

<!-- Only link accounts by an email address that `VerifiedEmail` returns. It returns the address only when the provider confirmed that the user controls it. An unverified address could be anyone's: the administrator of any Microsoft organization can give one of their accounts your user's address. -->
`VerifiedEmail`가 반환하는 이메일 주소로만 계정을 연결하세요. 이 함수는 프로바이더가 해당 주소에 대한 사용자의 제어 권한을 확인한 경우에만 주소를 반환합니다. 인증되지 않은 주소는 누구의 것이든 될 수 있습니다. 어떤 Microsoft 조직의 관리자든 자신이 관리하는 계정 중 하나에 여러분의 사용자 이메일 주소를 지정할 수 있습니다.

<!-- When you need the address for something else, such as a contact address, read `profile.Email`. It holds the address even when the provider didn't verify it, and `profile.EmailVerified` says whether the provider did. -->
연락처 주소 등 다른 용도로 주소가 필요하면 `profile.Email`를 읽으세요. 여기에는 프로바이더가 인증하지 않은 경우에도 주소가 들어 있으며, `profile.EmailVerified`는 프로바이더가 인증했는지 여부를 나타냅니다.

<a name="when-the-user-cancels"></a>
<!-- ### When the user cancels -->
### When the user cancels

<!-- When the user declines on the provider's consent screen, `social.User` returns `social.ErrDenied`. Passed to `web.Fail`, it responds with a `403`. Most applications send the user back to the login page instead, by checking for it first in the callback handler: -->
사용자가 프로바이더의 동의 화면에서 거부하면 `social.User`는 `social.ErrDenied`를 반환합니다. 이를 `web.Fail`에 전달하면 `403`로 응답합니다. 대부분의 애플리케이션은 대신 콜백 핸들러에서 이를 먼저 확인하여 사용자를 로그인 페이지로 돌려보냅니다:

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
다른 오류는 `web.Fail`에 전달하세요. `social.ErrInvalidState`는 이전 콜백 URL을 다시 여는 경우처럼 이 세션의 로그인에 속하지 않는 콜백에 대한 `403`입니다. `*social.ProviderError`는 실패한 프로바이더에 대한 `502`이며, Laravel이 이를 보고하므로 로그에서 원인을 확인할 수 있습니다.

<a name="access-scopes-and-optional-parameters"></a>
<!-- ### Access scopes and optional parameters -->
### Access scopes and optional parameters

<!-- Each provider asks for the user's profile and email address by default. To ask for more, such as access to the user's GitHub repositories, call `social.RedirectWith` with the scopes. They add to the defaults: -->
각 프로바이더는 기본적으로 사용자의 프로필과 이메일 주소를 요청합니다. 사용자의 GitHub 저장소에 대한 접근 권한처럼 추가 권한을 요청하려면 범위를 지정하여 `social.RedirectWith`를 호출하세요. 지정한 범위는 기본 범위에 추가됩니다:

```go
func ConnectGitHub(r *web.Request) *web.Response {
	return social.RedirectWith(r, social.GitHub, social.Options{Scopes: []string{"repo"}})
}
```

<!-- Some providers accept other parameters on the redirect. For example, `prompt=select_account` makes Google and Microsoft show their account chooser, even when the user is logged in to only one account: -->
일부 프로바이더는 리디렉션 시 다른 매개변수도 허용합니다. 예를 들어, `prompt=select_account`는 사용자가 하나의 계정에만 로그인한 상태에서도 Google과 Microsoft가 계정 선택 화면을 표시하도록 합니다:

```go
return social.RedirectWith(r, social.Google, social.Options{Params: url.Values{"prompt": {"select_account"}}})
```

<!-- Don't put `state`, `scope`, or `redirect_uri` in `Params`. Social login sets them itself, and `RedirectWith` panics on them. Use `Scopes` to ask for scopes. -->
`Params`에 `state`, `scope` 또는 `redirect_uri`를 넣지 마세요. 소셜 로그인이 이를 직접 설정하며, `RedirectWith`는 이러한 값이 있으면 패닉을 발생시킵니다. 범위를 요청하려면 `Scopes`를 사용하세요.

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
| `Nickname` | `string` | The user's GitHub username. Google and Microsoft don't have one |
| `Email` | `string` | The email address, whether or not the provider verified it |
| `EmailVerified` | `bool` | Whether the provider verified that the user owns `Email` |
| `Avatar` | `string` | The URL of the user's picture, from Google and GitHub |
| `Token` | `social.Token` | The access token, for calling the provider's API on the user's behalf |
| `Raw` | `map[string]any` | Everything the provider said about the user |
-->
| 필드 | 타입 | 저장되는 내용 |
| --- | --- | --- |
| `Provider` | `social.Provider` | 사용자가 로그인에 사용한 프로바이더 |
| `ID` | `string` | 프로바이더 측의 사용자 ID. 절대 변경되지 않음 |
| `Name` | `string` | 사용자의 전체 이름 |
| `Nickname` | `string` | 사용자의 GitHub 사용자 이름. Google과 Microsoft에는 해당 항목이 없음 |
| `Email` | `string` | 프로바이더의 인증 여부와 관계없이 이메일 주소 |
| `EmailVerified` | `bool` | 프로바이더가 사용자의 `Email` 소유 여부를 확인했는지 여부 |
| `Avatar` | `string` | Google과 GitHub에서 제공하는 사용자 사진의 URL |
| `Token` | `social.Token` | 사용자를 대신해 프로바이더의 API를 호출하기 위한 액세스 토큰 |
| `Raw` | `map[string]any` | 프로바이더가 사용자에 대해 전달한 모든 정보 |

<!-- A field the provider didn't send is empty. The `social.Token` in the `Token` field holds the access token itself in `Access`. Its `Refresh` and `ExpiresAt` fields are set when the provider sends them, and `Scopes` lists the scopes the user granted. Printing a `social.Token` hides the access token, but encoding it as JSON doesn't. If you call the provider's API later, store the `social.Token` in an [encrypted column](encryption.md#encrypting-model-columns). -->
프로바이더가 보내지 않은 필드는 비어 있습니다. `Token` 필드의 `social.Token`는 `Access`에 액세스 토큰 자체를 담습니다. `Refresh` 및 `ExpiresAt` 필드는 프로바이더가 해당 값을 보내면 설정되며, `Scopes`에는 사용자가 부여한 범위가 나열됩니다. `social.Token`를 출력하면 액세스 토큰이 숨겨지지만, JSON으로 인코딩하면 숨겨지지 않습니다. 나중에 프로바이더의 API를 호출한다면 `social.Token`를 [encrypted column](encryption.md#encrypting-model-columns)에 저장하세요.

<!-- For anything else the provider sends, read `Raw` in your callback. For Google and Microsoft, `Raw` holds the claims of the user's ID token. For GitHub, it holds the response of GitHub's `/user` API, which includes the user's company: -->
프로바이더가 보내는 그 밖의 정보는 콜백에서 `Raw`를 읽어 확인하세요. Google과 Microsoft의 경우 `Raw`에는 사용자의 ID 토큰 클레임이 담깁니다. GitHub의 경우 사용자의 회사 정보가 포함된 GitHub `/user` API의 응답이 담깁니다:

```go
company, _ := profile.Raw["company"].(string)
```

<a name="restricting-logins-to-your-organization"></a>
<!-- ### Restricting logins to your organization -->
### Restricting logins to your organization

<!-- To let only your own organization's Microsoft accounts log in, set [`MICROSOFT_TENANT`](#microsoft) to your tenant ID. Microsoft then refuses everyone else. -->
자신의 조직에 속한 Microsoft 계정만 로그인할 수 있도록 하려면 [`MICROSOFT_TENANT`](#microsoft)를 테넌트 ID로 설정하세요. 그러면 Microsoft가 다른 모든 사용자의 로그인을 거부합니다.

<!-- Google needs a check in your callback handler, right after `social.User` returns the profile. Google Workspace accounts carry their domain in the `hd` claim, which personal accounts don't have: -->
Google의 경우 콜백 핸들러에서 `social.User`가 프로필을 반환한 직후에 확인이 필요합니다. Google Workspace 계정은 `hd` 클레임에 도메인을 담고 있으며, 개인 계정에는 이 클레임이 없습니다:

```go
if profile.Provider == social.Google && profile.Raw["hd"] != "example.com" {
	return web.Abort(http.StatusForbidden)
}
```

<!-- You may also pass `"hd": {"example.com"}` in [`Params`](#access-scopes-and-optional-parameters), so Google's account chooser offers only your organization's accounts. Keep the check anyway, since anyone can remove the parameter from the URL. -->
[`Params`](#access-scopes-and-optional-parameters)에 `"hd": {"example.com"}`를 전달하여 Google 계정 선택기에 조직의 계정만 표시되도록 할 수도 있습니다. 누구나 URL에서 매개변수를 제거할 수 있으므로 확인 로직은 그대로 유지하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Your tests shouldn't log in to Google. The test client's `FakeSocial` method returns a client whose logins with a provider skip it. With that client, `social.Redirect` sends the user to a fake URL, and `social.User` returns the profile you give it, without asking the provider or checking the session: -->
테스트에서 Google에 로그인해서는 안 됩니다. 테스트 클라이언트의 `FakeSocial` 메서드는 프로바이더를 통한 로그인 시 해당 프로바이더를 건너뛰는 클라이언트를 반환합니다. 이 클라이언트에서는 `social.Redirect`가 사용자를 가짜 URL로 보내고, `social.User`는 프로바이더에게 요청하거나 세션을 확인하지 않고 전달받은 프로필을 반환합니다:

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
가짜 클라이언트는 `client`와 쿠키를 공유하므로, 가짜 클라이언트를 통해 로그인한 사용자는 `client`의 요청에서도 로그인 상태를 유지합니다.

<!-- A fake profile's `Raw` is `nil`, so code that reads it, such as the [`hd` check](#restricting-logins-to-your-organization), finds no claims. Give the fake profile the claims the provider would send, as in `Raw: map[string]any{"hd": "example.com"}`. -->
가짜 프로필의 `Raw`는 `nil`이므로, [`hd` check](#restricting-logins-to-your-organization)처럼 이를 읽는 코드는 클레임을 찾지 못합니다. `Raw: map[string]any{"hd": "example.com"}`처럼 프로바이더가 보낼 클레임을 가짜 프로필에 지정하세요.

<!-- To test a user who arrives with an unverified email address, leave `EmailVerified` false. To test a user who cancels, use `FakeSocialDenied`. This test expects the callback from [When the user cancels](#when-the-user-cancels), which sends them back to the login page: -->
이메일 주소가 확인되지 않은 사용자가 접근하는 경우를 테스트하려면 `EmailVerified`을 false로 두세요. 사용자가 취소하는 경우를 테스트하려면 `FakeSocialDenied`을 사용하세요. 이 테스트는 [When the user cancels](#when-the-user-cancels)의 콜백이 사용자를 로그인 페이지로 돌려보낼 것으로 예상합니다:

```go
client.FakeSocialDenied(social.Microsoft).Get("/auth/microsoft/callback").AssertRedirect("/login")
```
