<!-- # Encryption -->
# Encryption

<!--
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Rotating your encryption key](#rotating-your-encryption-key)
- [Encrypting model columns](#encrypting-model-columns)
    - [Lists and structs](#encrypted-lists-and-structs)
    - [Querying encrypted columns](#querying-encrypted-columns)
    - [Re-encrypting columns with a new key](#re-encrypting-columns)
- [Using the encrypter](#using-the-encrypter)
    - [Encrypting a value](#encrypting-a-value)
    - [Decrypting a value](#decrypting-a-value)
    - [Encrypting other types](#encrypting-other-types)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Rotating your encryption key](#rotating-your-encryption-key)
- [Encrypting model columns](#encrypting-model-columns)
    - [Lists and structs](#encrypted-lists-and-structs)
    - [Querying encrypted columns](#querying-encrypted-columns)
    - [Re-encrypting columns with a new key](#re-encrypting-columns)
- [Using the encrypter](#using-the-encrypter)
    - [Encrypting a value](#encrypting-a-value)
    - [Decrypting a value](#decrypting-a-value)
    - [Encrypting other types](#encrypting-other-types)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Sometimes you need to store a secret that you'll read back later, such as a user's API token for another service. A hash won't do, because you can't get the value back from it. The `crypt` package encrypts values with AES-256 and signs each one with a message authentication code (MAC), so a value that someone has changed fails to decrypt. -->
다른 서비스에 사용하는 사용자의 API 토큰처럼 나중에 다시 읽어야 할 비밀 정보를 저장해야 할 때가 있습니다. 해시에서는 원래 값을 복원할 수 없으므로 해시로는 해결할 수 없습니다. `crypt` 패키지는 AES-256으로 값을 암호화하고 각 값에 메시지 인증 코드(MAC)로 서명하므로, 누군가 변경한 값은 복호화에 실패합니다.

<!-- Laravel also uses the encrypter for your [cookies](cookies.md#cookies-and-encryption), including the session cookie, so your application depends on it even if you never call the package yourself. -->
Laravel은 세션 쿠키를 포함한 [cookies](cookies.md#cookies-and-encryption)에도 암호화기를 사용하므로, 직접 패키지를 호출하지 않더라도 애플리케이션은 암호화기에 의존합니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The encrypter uses the key in the `APP_KEY` variable of your `.env` file. You set it when you [installed](installation.md) your application, by running the `key:generate` command, which writes a secure random key: -->
암호화 도구는 `.env` 파일의 `APP_KEY` 변수에 있는 키를 사용합니다. 애플리케이션을 [installed](installation.md)할 때 `key:generate` 명령을 실행하여 이 키를 설정하며, 이 명령은 안전한 무작위 키를 기록합니다:

```shell
go run . key:generate
```

<!-- Keep the key secret. Anyone who has it can read your encrypted values, forge your cookies, and create [signed URLs](urls.md#signed-urls) that your application trusts. -->
키를 비밀로 유지하세요. 키를 가진 사람은 누구나 암호화된 값을 읽고, 쿠키를 위조하고, 애플리케이션이 신뢰하는 [signed URLs](urls.md#signed-urls)을 만들 수 있습니다.

<!-- The default cipher, AES-256-CBC, is fine for most applications. You may choose `AES-128-CBC`, `AES-128-GCM`, or `AES-256-GCM` with `APP_CIPHER`. Set it before you generate your key, because the AES-128 ciphers take a shorter key, and changing the cipher later makes everything you've encrypted unreadable. -->
기본 암호화 방식인 AES-256-CBC는 대부분의 애플리케이션에 적합합니다. `APP_CIPHER`로 `AES-128-CBC`, `AES-128-GCM` 또는 `AES-256-GCM`을 선택할 수 있습니다. AES-128 암호화 방식은 더 짧은 키를 사용하고 나중에 암호화 방식을 변경하면 암호화한 모든 데이터를 읽을 수 없게 되므로, 키를 생성하기 전에 설정하세요.

<a name="rotating-your-encryption-key"></a>
<!-- ### Rotating your encryption key -->
### Rotating your encryption key

<!-- If you change your application's key, every encrypted cookie becomes unreadable, including the session cookie, so all your visitors lose their sessions. Anything else you encrypted with the old key can't be decrypted either. -->
애플리케이션의 키를 변경하면 세션 쿠키를 포함한 모든 암호화된 쿠키를 읽을 수 없게 되므로 모든 방문자의 세션이 사라집니다. 이전 키로 암호화한 다른 데이터도 복호화할 수 없습니다.

<!-- To avoid this, list your old keys in `APP_PREVIOUS_KEYS`, separated by commas, exactly as they were set in `APP_KEY`: -->
이를 방지하려면 이전 키를 `APP_KEY`에 설정했던 형태 그대로 쉼표로 구분하여 `APP_PREVIOUS_KEYS`에 나열하세요.

```ini
APP_KEY=base64:J63qRTDLub5NuZvP+kb8YIorGS6qFYHKVo6u7179stY=
APP_PREVIOUS_KEYS=base64:2nLsGFGzyoae2ax3EF2Lyq/hH6QghBGLIq5uL+Gp8/w=
```

<!-- Laravel always encrypts with the current key. To decrypt, it tries the current key first, then each previous key, so your visitors keep their sessions and the signed URLs you've already sent keep working. -->
Laravel은 항상 현재 키로 암호화합니다. 복호화할 때는 현재 키를 먼저 시도한 다음 이전 키를 하나씩 시도하므로, 방문자의 세션이 유지되고 이미 전송한 서명된 URL도 계속 작동합니다.

<!-- To rotate the key, copy the current `APP_KEY` into `APP_PREVIOUS_KEYS`, then generate a new key. `key:generate` refuses to replace a key that's already set, so pass `--force`: -->
키를 교체하려면 현재 `APP_KEY`를 `APP_PREVIOUS_KEYS`에 복사한 다음 새 키를 생성하세요. `key:generate`는 이미 설정된 키를 교체하지 않으므로 `--force`를 전달하세요:

```shell
go run . key:generate --force
```

<!-- Values you stored in your database stay encrypted with the old key until you encrypt them again, so keep a previous key for as long as you have data encrypted with it, or [re-encrypt the data](#re-encrypting-columns) with the new key. -->
데이터베이스에 저장한 값은 다시 암호화할 때까지 이전 키로 암호화된 상태로 유지되므로, 해당 키로 암호화된 데이터가 있는 동안에는 이전 키를 보관하거나 새 키로 [re-encrypt the data](#re-encrypting-columns)하세요.

<a name="encrypting-model-columns"></a>
<!-- ## Encrypting model columns -->
## Encrypting model columns

<!-- Most secrets an application stores live in a [model](models.md), such as the API token a user pastes into a settings page. Declare the field as a `crypt.Encrypted[string]`, and Laravel encrypts the value whenever a create or an update writes it, and decrypts it whenever a query reads the model. Your code works with the plain value, and the database holds only ciphertext. -->
애플리케이션이 저장하는 비밀 정보 대부분은 사용자가 설정 페이지에 붙여 넣는 API 토큰처럼 [model](models.md)에 저장됩니다. 필드를 `crypt.Encrypted[string]`로 선언하면 Laravel은 생성 또는 업데이트 작업으로 값을 쓸 때마다 암호화하고, 쿼리로 모델을 읽을 때마다 복호화합니다. 코드는 평문 값을 다루고 데이터베이스에는 암호문만 저장됩니다.

<!-- Ciphertext is longer than the value it encrypts, so give the column a `text` type in its migration, such as `table.Text("github_token").Nullable()`. Then declare the field on the model. A pointer holds a nullable column, so a user without a token has a `nil` field: -->
암호문은 암호화하는 값보다 길므로, 마이그레이션에서 `table.Text("github_token").Nullable()`처럼 컬럼에 `text` 타입을 지정하세요. 그런 다음 모델에 필드를 선언하세요. null을 허용하는 컬럼은 포인터로 표현하므로, 토큰이 없는 사용자의 필드는 `nil`입니다:

```go
package models

import (
	"time"

	"github.com/laravel/go-framework/crypt"
)

type User struct {
	ID          int64                    `json:"id"`
	Name        string                   `json:"name"`
	Email       string                   `json:"email"`
	GitHubToken *crypt.Encrypted[string] `json:"-" db:"github_token"`
	CreatedAt   time.Time                `json:"created_at"`
	UpdatedAt   time.Time                `json:"updated_at"`
}
```

<!-- The `db` tag names the column, since the field's name in snake case would be `git_hub_token`. -->
필드 이름을 스네이크 케이스로 변환하면 `git_hub_token`가 되므로, `db` 태그로 컬럼 이름을 지정합니다.

<!-- Like a [password hash](hashing.md#storing-hashes), an encrypted value stays on the server, so tag the field `json:"-"`. An `Encrypted` value refuses to encode as JSON, so a page or a JSON response that includes the model fails with an error until you add the tag. -->
[password hash](hashing.md#storing-hashes)와 마찬가지로 암호화된 값은 서버에만 유지되므로 필드에 `json:"-"` 태그를 지정하세요. `Encrypted` 값은 JSON으로 인코딩할 수 없으므로, 태그를 추가하기 전까지는 모델을 포함하는 페이지나 JSON 응답이 오류와 함께 실패합니다.

<!-- A create or an update takes the plain value. For example, this handler stores the GitHub token that the logged-in user pastes into a settings form: -->
생성 또는 업데이트 작업은 평문 값을 받습니다. 예를 들어, 이 핸들러는 로그인한 사용자가 설정 폼에 붙여 넣는 GitHub 토큰을 저장합니다:

```go
package settings

import (
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type GitHubToken struct {
	Token string `json:"token"`
}

func (GitHubToken) Rules() validation.Rules {
	return validation.Rules{"token": {rule.Required}}
}

func StoreGitHubToken(r *web.Request) *web.Response {
	var form GitHubToken
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{"github_token": form.Token}); err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/settings")
}
```

<!-- A loaded model holds the decrypted value in the field's `Value`. This handler reads the user's GitHub token and calls GitHub's API with it through the [HTTP client](http-client.md): -->
로드된 모델은 필드의 `Value`에 복호화된 값을 보관합니다. 이 핸들러는 사용자의 GitHub 토큰을 읽고 [HTTP client](http-client.md)을 통해 이 토큰으로 GitHub API를 호출합니다:

```go
import "github.com/laravel/go-framework/httpclient"

func Repositories(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if user.GitHubToken == nil {
		return web.Redirect("/settings")
	}

	res, err := httpclient.Token(user.GitHubToken.Value).Get(r, "https://api.github.com/user/repos")
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(res.Text())
}
```

<!-- To set the field yourself, such as before `model.Create`, assign an `Encrypted` that holds the plain value, as in `user.GitHubToken = &crypt.Encrypted[string]{Value: token}`. Queries that you write with `db.Table` or raw SQL also encrypt an `Encrypted` when they write it, and decrypt it when they scan it. -->
`model.Create` 호출 전과 같이 필드를 직접 설정하려면 `user.GitHubToken = &crypt.Encrypted[string]{Value: token}`처럼 평문 값을 담은 `Encrypted`을 할당하세요. `db.Table` 또는 원시 SQL로 작성한 쿼리도 `Encrypted`을 쓸 때 암호화하고 스캔할 때 복호화합니다.

<!-- When no key decrypts a value, such as one you encrypted with a key you no longer have, the query fails with an error that names the column. -->
더 이상 보유하지 않은 키로 암호화한 값처럼 어떤 키로도 값을 복호화할 수 없으면, 쿼리는 해당 컬럼 이름을 명시하는 오류와 함께 실패합니다.

<a name="encrypted-lists-and-structs"></a>
<!-- ### Lists and structs -->
### Lists and structs

<!-- An `Encrypted` of any other type, such as a slice, a map, or a struct of your own, encrypts its JSON. This field holds a user's two-factor recovery codes: -->
슬라이스, 맵 또는 직접 정의한 구조체와 같은 다른 타입의 `Encrypted`은 해당 값의 JSON을 암호화합니다. 이 필드는 사용자의 2단계 인증 복구 코드를 보관합니다:

```go
RecoveryCodes *crypt.Encrypted[[]string] `json:"-"`
```

<!-- A create or an update takes the plain slice, as in `db.Values{"recovery_codes": codes}`, and `len(user.RecoveryCodes.Value)` counts the codes the user has left. -->
생성이나 업데이트 시에는 `db.Values{"recovery_codes": codes}`처럼 평문 슬라이스를 전달하며, `len(user.RecoveryCodes.Value)`은 사용자에게 남아 있는 코드 수를 셉니다.

<a name="querying-encrypted-columns"></a>
<!-- ### Querying encrypted columns -->
### Querying encrypted columns

<!-- The database can't find a row by an encrypted value, because each encryption of the same value gives a different ciphertext. A condition such as `Where("github_token", "=", token)` matches no row. `WhereNull` and `WhereNotNull` still work. When you need to look a row up by a secret, such as an API key a client sends, store a [hash](authentication.md#authenticating-requests-without-a-session) of it in another column and query that. -->
같은 값을 암호화할 때마다 서로 다른 암호문이 생성되므로, 데이터베이스는 암호화된 값으로 행을 찾을 수 없습니다. `Where("github_token", "=", token)`과 같은 조건은 어떤 행과도 일치하지 않습니다. `WhereNull`과 `WhereNotNull`는 여전히 작동합니다. 클라이언트가 보내는 API 키와 같은 비밀 값으로 행을 조회해야 한다면, 해당 값의 [hash](authentication.md#authenticating-requests-without-a-session)을 다른 컬럼에 저장하고 그 컬럼을 쿼리하세요.

<a name="re-encrypting-columns"></a>
<!-- ### Re-encrypting columns with a new key -->
### Re-encrypting columns with a new key

<!-- After you [rotate your key](#rotating-your-encryption-key), the values in your database stay encrypted with the old key until something writes them again. `UsesPreviousKey` reports the values that a previous key decrypted, and every write encrypts with the current key. A [command](console.md)'s `Run` method may move every token to the new key before you remove the old one from `APP_PREVIOUS_KEYS`: -->
[rotate your key](#rotating-your-encryption-key) 후에도 데이터베이스의 값은 다시 쓰일 때까지 이전 키로 암호화된 상태를 유지합니다. `UsesPreviousKey`은 이전 키로 복호화된 값을 알려 주며, 모든 쓰기 작업은 현재 키로 암호화합니다. [command](console.md)의 `Run` 메서드를 사용하면 `APP_PREVIOUS_KEYS`에서 이전 키를 제거하기 전에 모든 토큰을 새 키로 옮길 수 있습니다:

```go
users := model.Query[models.User]().WhereNotNull("github_token")

for user, err := range users.LazyByID(ctx, 100) {
	if err != nil {
		return err
	}
	if !user.GitHubToken.UsesPreviousKey() {
		continue
	}

	if err := model.Update(ctx, &user, db.Values{"github_token": user.GitHubToken}); err != nil {
		return err
	}
}
```

<a name="using-the-encrypter"></a>
<!-- ## Using the encrypter -->
## Using the encrypter

<!-- Not every secret lives in a model. For example, you may want to put a value in a link that you send to someone, and read it back when they open the link. For a model column, use an [`Encrypted` field](#encrypting-model-columns). For anything else, use the `crypt` package's functions. They find your key in the context, so a handler passes `r`, and a job or a command passes the `ctx` it received. -->
모든 비밀 값이 모델에 저장되는 것은 아닙니다. 예를 들어 누군가에게 보내는 링크에 값을 넣고, 그 사람이 링크를 열 때 다시 읽고 싶을 수 있습니다. 모델 컬럼에는 [`Encrypted` field](#encrypting-model-columns)을 사용하세요. 그 외에는 `crypt` 패키지의 함수를 사용하세요. 이 함수들은 컨텍스트에서 키를 찾으므로, 핸들러는 `r`을 전달하고 작업이나 명령은 자신이 받은 `ctx`을 전달합니다.

<a name="encrypting-a-value"></a>
<!-- ### Encrypting a value -->
### Encrypting a value

<!-- You may encrypt a string with `crypt.EncryptString`. For example, say your application invites people to a team by email, and you'd like the invitation link to carry the invitee's address without showing it. This handler encrypts the address into the link: -->
`crypt.EncryptString`로 문자열을 암호화할 수 있습니다. 예를 들어, 애플리케이션에서 이메일로 사람들을 팀에 초대하고, 초대 링크에 초대받는 사람의 주소를 노출하지 않고 담으려 한다고 가정해 보겠습니다. 이 핸들러는 주소를 암호화하여 링크에 담습니다:

```go
package invitations

import (
	"net/url"

	"github.com/laravel/go-framework/crypt"
	"github.com/laravel/go-framework/urls"
	"github.com/laravel/go-framework/web"

	"app/store"
)

func Store(r *web.Request) *web.Response {
	email := r.String("email")

	invitation, err := crypt.EncryptString(r, email)
	if err != nil {
		return web.Fail(err)
	}

	link := urls.To(r, "/invitations/accept?"+url.Values{"invitation": {invitation}}.Encode())
	if err := store.SendInvitation(r, email, link); err != nil {
		return web.Fail(err)
	}

	return web.Back().With("status", "Invitation sent.")
}
```

<!-- `EncryptString` fails only when the application has no valid `APP_KEY`, and its error tells whoever reads the log to run `key:generate`. -->
`EncryptString`는 애플리케이션에 유효한 `APP_KEY`가 없을 때만 실패하며, 오류 메시지는 로그를 읽는 사람에게 `key:generate`를 실행하라고 안내합니다.

<a name="decrypting-a-value"></a>
<!-- ### Decrypting a value -->
### Decrypting a value

<!-- `crypt.DecryptString` returns the original string. It fails when the value isn't one your application encrypted, when someone has changed it, or when it was encrypted with a key that is no longer in `APP_KEY` or `APP_PREVIOUS_KEYS`. A value that a visitor sent may be anything, so treat a failure as bad input and answer with a client error: -->
`crypt.DecryptString`는 원래 문자열을 반환합니다. 애플리케이션에서 암호화한 값이 아니거나, 누군가 값을 변경했거나, 더 이상 `APP_KEY` 또는 `APP_PREVIOUS_KEYS`에 없는 키로 암호화한 경우 실패합니다. 방문자가 보낸 값은 무엇이든 될 수 있으므로, 실패를 잘못된 입력으로 처리하고 클라이언트 오류로 응답하세요:

```go
import "net/http"

func Accept(r *web.Request) *web.Response {
	email, err := crypt.DecryptString(r, r.Query("invitation"))
	if err != nil {
		return web.Abortf(http.StatusForbidden, "This invitation is not valid.")
	}

	r.Session().Put("invitation.email", email)

	return web.Redirect("/register")
}
```

<!-- A value from your own database that doesn't decrypt is a server error instead, because either the data is damaged or a key is missing, so pass that error to `web.Fail`. -->
반면, 자체 데이터베이스의 값이 복호화되지 않는 경우에는 데이터가 손상되었거나 키가 누락된 것이므로 서버 오류에 해당합니다. 따라서 해당 오류를 `web.Fail`에 전달하세요.

<!-- For a link that only needs to prove it came from you, a [signed URL](urls.md#signed-urls) is usually the better tool. It doesn't hide what the link says, but it can expire. -->
링크가 자신이 만든 것임을 증명하기만 하면 되는 경우에는 일반적으로 [signed URL](urls.md#signed-urls)가 더 적합한 도구입니다. 링크의 내용을 숨기지는 않지만, 만료되도록 할 수 있습니다.

<a name="encrypting-other-types"></a>
<!-- ### Encrypting other types -->
### Encrypting other types

<!-- Sometimes a link needs to carry more than one value, such as the invitee's address and the role they'll have on the team. To encrypt any value that encodes to JSON, such as a struct, use `crypt.Encrypt`: -->
때로는 링크에 초대받는 사람의 주소와 팀에서 맡을 역할처럼 두 개 이상의 값을 담아야 합니다. 구조체처럼 JSON으로 인코딩되는 값을 암호화하려면 `crypt.Encrypt`를 사용하세요:

```go
type Invitation struct {
	Email string `json:"email"`
	Role  string `json:"role"`
}

invitation, err := crypt.Encrypt(r, Invitation{Email: r.String("email"), Role: "editor"})
if err != nil {
	return web.Fail(err)
}
```

<!-- To read the value back, pass `crypt.Decrypt` a pointer to the same type: -->
값을 다시 읽으려면 `crypt.Decrypt`에 동일한 타입의 포인터를 전달하세요:

```go
import "net/http"

var invitation Invitation
if err := crypt.Decrypt(r, r.Query("invitation"), &invitation); err != nil {
	return web.Abortf(http.StatusForbidden, "This invitation is not valid.")
}
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- An application built with [`laraveltest.New`](testing.md#configuring-your-tests) has a new random key, so tests encrypt and decrypt without a `.env` file. Test the behavior your visitors see: store a value through one route, then check that another route reads it back. -->
[`laraveltest.New`](testing.md#configuring-your-tests)로 만든 애플리케이션에는 새로운 무작위 키가 있으므로, 테스트에서는 `.env` 파일 없이 암호화하고 복호화합니다. 방문자가 경험하는 동작을 테스트하세요. 한 라우트를 통해 값을 저장한 다음, 다른 라우트에서 그 값을 다시 읽는지 확인하세요.

<!-- To check that a column is stored encrypted, read it with SQL of your own, which scans the ciphertext into a `string`, then decrypt it with the key of the application under test, which `client.Context()` carries. This test posts to the `StoreGitHubToken` handler from [Encrypting model columns](#encrypting-model-columns), at a route such as `POST /settings/github-token`: -->
컬럼이 암호화되어 저장되는지 확인하려면 직접 작성한 SQL로 읽어 암호문을 `string`에 스캔한 다음, `client.Context()`에 담긴 테스트 대상 애플리케이션의 키로 복호화하세요. 이 테스트는 `POST /settings/github-token`와 같은 라우트에서 [Encrypting model columns](#encrypting-model-columns)의 `StoreGitHubToken` 핸들러로 POST 요청을 보냅니다:

```go
package feature_test

import (
	"net/url"
	"testing"

	"github.com/laravel/go-framework/crypt"
	"github.com/laravel/go-framework/db"

	"app/database/factories"
	"app/tests"
)

func TestTheGitHubTokenIsStoredEncrypted(t *testing.T) {
	client := tests.New(t)
	ctx := client.Context()
	user := client.Create(factories.User)

	client.ActingAs(&user).Post("/settings/github-token", url.Values{"token": {"ghp_secret"}}).AssertRedirect("/settings")

	var stored string
	if err := db.SelectOne(ctx, &stored, "select github_token from users where id = ?", user.ID); err != nil {
		t.Fatal(err)
	}

	token, err := crypt.DecryptString(ctx, stored)
	if err != nil || token != "ghp_secret" || stored == "ghp_secret" {
		t.Errorf("the column holds %q, which decrypts to %q, %v", stored, token, err)
	}
}
```
