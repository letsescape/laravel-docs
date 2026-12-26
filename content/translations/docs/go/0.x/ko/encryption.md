<!-- # Encryption -->
# Encryption

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Rotating your encryption key](#rotating-your-encryption-key)
- [Using the encrypter](#using-the-encrypter)
    - [Encrypting a value](#encrypting-a-value)
    - [Decrypting a value](#decrypting-a-value)
    - [Encrypting other types](#encrypting-other-types)
- [Encrypting model columns](#encrypting-model-columns)
    - [Lists and structs](#encrypted-lists-and-structs)
    - [Querying encrypted columns](#querying-encrypted-columns)
    - [Re-encrypting columns with a new key](#re-encrypting-columns)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Sometimes you need to store a secret that you'll read back later, such as a user's API token for another service. A [hash](hashing.md) won't do, because you can't get the value back from it. The `crypt` package encrypts values with AES-256 and signs each one with a message authentication code (MAC), so a value that someone has changed fails to decrypt. -->
다른 서비스에서 사용하는 사용자의 API 토큰처럼 나중에 다시 읽어야 할 비밀 값을 저장해야 할 때가 있습니다. [hash](hashing.md)에서는 원래 값을 복원할 수 없으므로 해시는 적합하지 않습니다. `crypt` 패키지는 AES-256으로 값을 암호화하고 각각에 메시지 인증 코드(MAC)로 서명하므로, 누군가 변경한 값은 복호화에 실패합니다.

<!-- Laravel also uses the encrypter for your [cookies](cookies.md#cookies-and-encryption), including the session cookie, so your application depends on it even if you never call the package yourself. -->
Laravel은 세션 쿠키를 포함한 [cookies](cookies.md#cookies-and-encryption)에도 암호화기를 사용하므로, 직접 패키지를 호출하지 않더라도 애플리케이션은 암호화기에 의존합니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The encrypter uses the key in the `APP_KEY` variable of your `.env` file. The Laravel CLI sets it when you [create your application](installation.md#creating-your-application). If you don't have a `.env` file yet, such as after you clone your application onto another machine, run the `key:generate` command. It creates `.env` from `.env.example` and writes a secure random key: -->
암호화기는 `.env` 파일의 `APP_KEY` 변수에 있는 키를 사용합니다. Laravel CLI는 [create your application](installation.md#creating-your-application)에서 애플리케이션을 만들 때 이 값을 설정합니다. 다른 컴퓨터로 애플리케이션을 복제한 직후처럼 `.env` 파일이 없다면 `key:generate` 명령어를 실행하세요. `.env.example`에서 `.env`를 만들고 안전한 임의 키를 기록합니다.

```shell
laravel key:generate
```

<!-- Keep the key secret. Anyone who has it can read your encrypted values, forge your cookies, and create [signed URLs](urls.md#signed-urls) that your application trusts. -->
키를 비밀로 유지하세요. 키를 가진 사람은 암호화된 값을 읽고, 쿠키를 위조하고, 애플리케이션이 신뢰하는 [signed URLs](urls.md#signed-urls)를 만들 수 있습니다.

<!-- By default, Laravel encrypts with `AES-256-CBC`. You may choose `AES-128-CBC`, `AES-128-GCM`, or `AES-256-GCM` with `APP_CIPHER`. Set your cipher before you generate `APP_KEY`, because the AES-128 ciphers take a shorter key. Changing the cipher later makes everything you've encrypted unreadable, even with the old keys listed in `APP_PREVIOUS_KEYS`. -->
Laravel은 기본적으로 `AES-256-CBC`로 암호화합니다. `APP_CIPHER`로 `AES-128-CBC`, `AES-128-GCM`, `AES-256-GCM`을 선택할 수 있습니다. AES-128 암호는 더 짧은 키를 사용하므로 `APP_KEY`를 생성하기 전에 암호 알고리즘을 설정하세요. 나중에 알고리즘을 변경하면 `APP_PREVIOUS_KEYS`에 이전 키를 나열해도 기존에 암호화한 모든 값을 읽을 수 없게 됩니다.

<a name="rotating-your-encryption-key"></a>
<!-- ### Rotating your encryption key -->
### Rotating your encryption key

<!-- If you change your application's key, every encrypted cookie becomes unreadable, including the session cookie, so all your users are logged out. Anything else you encrypted with the old key can't be decrypted either. -->
애플리케이션 키를 바꾸면 세션 쿠키를 비롯해 암호화된 모든 쿠키를 읽을 수 없게 되어 모든 사용자가 로그아웃됩니다. 이전 키로 암호화한 다른 값도 복호화할 수 없습니다.

<!-- To avoid this, list your old keys in `APP_PREVIOUS_KEYS`, separated by commas, exactly as they were set in `APP_KEY`: -->
이를 방지하려면 이전 키를 `APP_KEY`에 설정했던 형태 그대로 쉼표로 구분하여 `APP_PREVIOUS_KEYS`에 나열하세요.

```ini
APP_KEY=base64:J63qRTDLub5NuZvP+kb8YIorGS6qFYHKVo6u7179stY=
APP_PREVIOUS_KEYS=base64:2nLsGFGzyoae2ax3EF2Lyq/hH6QghBGLIq5uL+Gp8/w=
```

<!-- Laravel always encrypts with the current key. To decrypt, it tries the current key first, then each previous key, so your users stay logged in, and the signed URLs and password reset links you've already sent keep working. -->
Laravel은 항상 현재 키로 암호화합니다. 복호화할 때는 현재 키부터 시도한 뒤 각 이전 키를 시도하므로, 사용자는 로그인 상태를 유지하고 이미 보낸 서명된 URL과 비밀번호 재설정 링크도 계속 작동합니다.

<!-- To rotate the key, copy the current `APP_KEY` into `APP_PREVIOUS_KEYS`, then generate a new key. `key:generate` refuses to replace a key that's already set, so pass `--force`: -->
키를 교체하려면 현재 `APP_KEY`를 `APP_PREVIOUS_KEYS`에 복사한 다음 새 키를 생성하세요. `key:generate`는 이미 설정된 키의 교체를 거부하므로 `--force`를 전달합니다.

```shell
laravel key:generate --force
```

<!-- The values in your database stay encrypted with the old key until something writes them again, so keep the old key in `APP_PREVIOUS_KEYS` until you've moved those rows to the new key. To learn how, check out [Re-encrypting columns with a new key](#re-encrypting-columns). -->
데이터베이스의 값은 다시 쓰기 전까지 이전 키로 암호화된 상태를 유지하므로, 해당 행들을 새 키로 옮길 때까지 이전 키를 `APP_PREVIOUS_KEYS`에 보관하세요. 방법은 [Re-encrypting columns with a new key](#re-encrypting-columns)를 참고하세요.

<a name="using-the-encrypter"></a>
<!-- ## Using the encrypter -->
## Using the encrypter

<!-- The `crypt` package provides functions for encrypting and decrypting strings and other values yourself. Each function finds your key in the context you pass it, so a handler passes `r`, and a job or a command passes the `ctx` it received. If you'd like Laravel to encrypt and decrypt a model field for you, check out [Encrypting model columns](#encrypting-model-columns). -->
`crypt` 패키지는 문자열과 다른 값을 직접 암호화하고 복호화하는 함수를 제공합니다. 각 함수는 전달받은 컨텍스트에서 키를 찾으므로, 핸들러는 `r`을 전달하고 잡이나 명령어는 받은 `ctx`를 전달합니다. Laravel이 모델 필드를 자동으로 암호화하고 복호화하게 하려면 [Encrypting model columns](#encrypting-model-columns)를 참고하세요.

<a name="encrypting-a-value"></a>
<!-- ### Encrypting a value -->
### Encrypting a value

<!-- You may encrypt a string with `crypt.EncryptString`. Suppose your `users` table has a nullable `github_token` column, held in a `*string` field on your `User` model, and your settings page lets users paste a GitHub token. This handler, on a route for logged-in users, encrypts the GitHub token before storing it: -->
`crypt.EncryptString`으로 문자열을 암호화할 수 있습니다. `users` 테이블에 nullable `github_token` 컬럼이 있고, `User` 모델에서는 `*string` 필드로 보관하며, 설정 페이지에서 사용자가 GitHub 토큰을 붙여 넣을 수 있다고 가정해 보겠습니다. 로그인한 사용자용 라우트의 이 핸들러는 GitHub 토큰을 암호화한 뒤 저장합니다:

```go
package settings

import (
	"go.laravel.com/crypt"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type GitHubToken struct {
	Token string `json:"token"`
}

func (f *GitHubToken) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Token, rule.Required))
}

func StoreGitHubToken(r *web.Request) *web.Response {
	form, err := r.Validate[GitHubToken]()
	if err != nil {
		return web.Fail(err)
	}

	githubToken, err := crypt.EncryptString(r, form.Token)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{"github_token": githubToken}); err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/settings")
}
```

<a name="decrypting-a-value"></a>
<!-- ### Decrypting a value -->
### Decrypting a value

<!-- You may decrypt a value with `crypt.DecryptString`. It returns an error when the value can't be decrypted, such as when someone changed it, or when it was encrypted with a key you no longer have. This handler decrypts the token that the handler above stored, and calls GitHub's API with it through the [HTTP client](http-client.md) to sync the user's repositories: -->
`crypt.DecryptString`으로 값을 복호화할 수 있습니다. 누군가 값을 변경했거나 더 이상 보유하지 않은 키로 암호화한 경우처럼 복호화할 수 없으면 오류를 반환합니다. 이 핸들러는 앞의 핸들러가 저장한 토큰을 복호화하고 [HTTP client](http-client.md)를 통해 해당 토큰으로 GitHub API를 호출해 사용자의 저장소를 동기화합니다:

```go
import "go.laravel.com/httpclient"

func SyncRepositories(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if user.GitHubToken == nil {
		return web.Redirect("/settings")
	}

	token, err := crypt.DecryptString(r, *user.GitHubToken)
	if err != nil {
		return web.Redirect("/settings").With("status", "Please connect your GitHub account again.")
	}

	if _, err := httpclient.Token(token).Get(r, "https://api.github.com/user/repos"); err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/repositories")
}
```

<!-- When you don't need to handle the failure, pass the error to `web.Fail`, and the request gets a server error instead. -->
실패를 직접 처리할 필요가 없다면 오류를 `web.Fail`에 전달하세요. 그러면 요청은 대신 서버 오류를 받습니다.

<a name="encrypting-other-types"></a>
<!-- ### Encrypting other types -->
### Encrypting other types

<!-- To encrypt a value that isn't a string, such as a struct, use `crypt.Encrypt`. It encrypts any value that encodes to JSON, and `crypt.Decrypt` turns it back into your type. This [social login](social-login.md) callback, on a route for logged-in users, stores the token GitHub issues in the same nullable `github_token` column: -->
구조체처럼 문자열이 아닌 값을 암호화하려면 `crypt.Encrypt`를 사용하세요. JSON으로 인코딩할 수 있는 모든 값을 암호화하며, `crypt.Decrypt`는 이를 원래 타입으로 복원합니다. 로그인한 사용자용 라우트의 이 [social login](social-login.md) 콜백은 GitHub가 발급한 토큰을 같은 nullable `github_token` 컬럼에 저장합니다:

```go
package github

import (
	"go.laravel.com/auth/social"
	"go.laravel.com/crypt"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Callback(r *web.Request) *web.Response {
	profile, err := social.User(r, social.GitHub)
	if err != nil {
		return web.Fail(err)
	}

	githubToken, err := crypt.Encrypt(r, profile.Token)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{"github_token": githubToken}); err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/repositories")
}
```

<!-- When you read the column back, give `crypt.Decrypt` the type you encrypted in brackets: -->
컬럼을 다시 읽을 때는 암호화한 타입을 대괄호에 넣어 `crypt.Decrypt`에 전달하세요:

```go
token, err := crypt.Decrypt[social.Token](r, *user.GitHubToken)
if err != nil {
	return web.Fail(err)
}

// Call GitHub with token.Access...
```

<a name="encrypting-model-columns"></a>
<!-- ## Encrypting model columns -->
## Encrypting model columns

<!-- When you store a sensitive value on a [model](models.md), such as a third-party API token entered on a settings page, declare the field as a `crypt.Encrypted[string]`. Laravel encrypts the value whenever a create or an update writes it, and decrypts it whenever a query loads the model, so your code works with the plain value while the database holds only ciphertext. -->
설정 페이지에서 입력한 서드파티 API 토큰처럼 민감한 값을 [model](models.md)에 저장할 때는 필드를 `crypt.Encrypted[string]`으로 선언하세요. Laravel은 생성이나 업데이트로 값을 쓸 때마다 암호화하고, 쿼리로 모델을 로드할 때마다 복호화합니다. 따라서 코드는 평문 값을 사용하고 데이터베이스에는 암호문만 저장됩니다.

<!-- Ciphertext is longer than the value it encrypts, and its length varies, so give the column a `text` type in its migration, such as `table.Text("github_token").Nullable()`. Then declare the field on the model. A pointer holds a nullable column, so a user without a token has a `nil` field: -->
암호문은 암호화하는 값보다 길고 길이도 달라지므로, 마이그레이션에서 `table.Text("github_token").Nullable()`처럼 컬럼에 `text` 타입을 지정하세요. 그런 다음 모델에 필드를 선언하세요. 포인터는 nullable 컬럼을 담으므로, 토큰이 없는 사용자의 필드는 `nil`입니다:

```go
// models/user.go
package models

import "go.laravel.com/crypt"

type User struct {
	ID          int64                    `json:"id"`
	Name        string                   `json:"name"`
	GitHubToken *crypt.Encrypted[string] `json:"-" db:"github_token"`
}
```

<!-- The `db` tag names the column, because the field's name in snake case would be `git_hub_token`. -->
필드 이름을 스네이크 케이스로 변환하면 `git_hub_token`이 되므로, `db` 태그로 컬럼 이름을 지정합니다.

<!-- Like a [password hash](hashing.md#storing-hashes), an encrypted value stays off your responses. An `Encrypted` value prints as `Encrypted([redacted])` and refuses to encode as JSON, so a page or a JSON response that includes the model fails with an error until you tag the field `json:"-"`. When a response needs the plain value, pass it yourself. -->
[password hash](hashing.md#storing-hashes)처럼 암호화된 값은 응답에 포함되지 않습니다. `Encrypted` 값은 `Encrypted([redacted])`로 출력되며 JSON 인코딩을 거부하므로, 필드에 `json:"-"` 태그를 붙이기 전까지 모델을 포함하는 페이지나 JSON 응답은 오류로 실패합니다. 응답에 평문 값이 필요하면 직접 전달하세요.

<!-- A create or an update takes the plain value. For example, this handler stores an API token submitted from a settings form: -->
생성이나 업데이트에는 평문 값을 전달합니다. 예를 들어 이 핸들러는 설정 폼에서 제출한 API 토큰을 저장합니다:

```go
package settings

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type GitHubToken struct {
	Token string `json:"token"`
}

func (f *GitHubToken) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Token, rule.Required))
}

func StoreGitHubToken(r *web.Request) *web.Response {
	form, err := r.Validate[GitHubToken]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{"github_token": form.Token}); err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/settings")
}
```

<!-- To set the field yourself, such as before you call `model.Create`, wrap the plain value with `crypt.NewEncrypted`, as in `user.GitHubToken = new(crypt.NewEncrypted(token))`. -->
`model.Create`를 호출하기 전처럼 필드를 직접 설정하려면, `user.GitHubToken = new(crypt.NewEncrypted(token))`처럼 평문 값을 `crypt.NewEncrypted`로 감싸세요.

<!-- A loaded model holds the decrypted value in the field's `Value`, so you can pass it to any function that takes a `string`: -->
로드한 모델은 필드의 `Value`에 복호화된 값을 보관하므로, `string`을 받는 모든 함수에 전달할 수 있습니다:

```go
import "go.laravel.com/httpclient"

func SyncRepositories(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if user.GitHubToken == nil {
		return web.Redirect("/settings")
	}

	_, err := httpclient.Token(user.GitHubToken.Value).
		Get(r, "https://api.github.com/user/repos")
	if err != nil {
		return web.Fail(err)
	}

	// ...

	return web.Redirect("/repositories")
}
```

<!-- Loading decrypts with your current key, then with each key in `APP_PREVIOUS_KEYS`. When no key decrypts a value, such as one you encrypted with a key you no longer have, the query fails with an error that names the column. -->
로드할 때는 현재 키로 복호화를 시도한 뒤 `APP_PREVIOUS_KEYS`의 각 키를 시도합니다. 더 이상 보유하지 않은 키로 암호화한 값처럼 어떤 키로도 복호화할 수 없다면, 컬럼 이름을 포함하는 오류와 함께 쿼리가 실패합니다.

<a name="encrypted-lists-and-structs"></a>
<!-- ### Lists and structs -->
### Lists and structs

<!-- To encrypt a list or a map, declare the field as an `Encrypted` of a slice or a map, such as `crypt.Encrypted[[]string]` or `crypt.Encrypted[map[string]string]`, and Laravel encrypts its JSON. For example, your `User` model might store a list of emergency phone numbers: -->
리스트나 맵을 암호화하려면 필드를 `crypt.Encrypted[[]string]` 또는 `crypt.Encrypted[map[string]string]`처럼 슬라이스나 맵의 `Encrypted`로 선언합니다. 그러면 Laravel이 해당 JSON을 암호화합니다. 예를 들어 `User` 모델에 비상 전화번호 리스트를 저장할 수 있습니다:

```go
EmergencyNumbers *crypt.Encrypted[[]string] `json:"-"`
```

<!-- A create or an update takes the plain slice, as in `db.Values{"emergency_numbers": numbers}`, and the loaded field holds it in `Value`, so `len(user.EmergencyNumbers.Value)` counts the numbers. -->
생성 또는 업데이트할 때는 `db.Values{"emergency_numbers": numbers}`처럼 평문 슬라이스를 전달하며, 불러온 필드는 이를 `Value`에 보관합니다. 따라서 `len(user.EmergencyNumbers.Value)`로 전화번호 개수를 셀 수 있습니다.

<!-- To encrypt a struct of your own, give its fields `json` tags, as you would for a JSON column. Here, a project stores the URL and signing secret of a webhook it calls after each deployment: -->
직접 정의한 구조체를 암호화하려면 JSON 컬럼에서처럼 필드에 `json` 태그를 붙이세요. 다음 예제에서는 프로젝트가 배포 후마다 호출하는 웹훅의 URL과 서명용 비밀 값을 저장합니다:

```go
package models

import "go.laravel.com/crypt"

type DeployHook struct {
	URL    string `json:"url"`
	Secret string `json:"secret"`
}

type Project struct {
	ID         int64                        `json:"id"`
	DeployHook *crypt.Encrypted[DeployHook] `json:"-"`
}
```

<!-- An update takes the plain struct: -->
업데이트에는 평문 구조체를 전달합니다:

```go
hook := models.DeployHook{URL: url, Secret: secret}

if err := model.Update(r, &project, db.Values{"deploy_hook": hook}); err != nil {
	return web.Fail(err)
}
```

<!-- The [social login](social-login.md) `social.Token` type also works inside a `crypt.Encrypted[social.Token]` for storing OAuth tokens. A `crypt.Encrypted[string]` encrypts the raw string, while other types are encoded as JSON first. -->
[social login](social-login.md)의 `social.Token` 타입도 `crypt.Encrypted[social.Token]` 안에서 OAuth 토큰을 저장하는 데 사용할 수 있습니다. `crypt.Encrypted[string]`은 원시 문자열을 암호화하며, 다른 타입은 먼저 JSON으로 인코딩합니다.

<a name="querying-encrypted-columns"></a>
<!-- ### Querying encrypted columns -->
### Querying encrypted columns

<!-- Because encrypting the same value twice gives two different ciphertexts, the database can't find a row by an encrypted value. A condition such as `Where("github_token", "=", token)` matches no row, though `WhereNull` and `WhereNotNull` still work. When you need to look up a row by a secret, such as an API key a client sends, store a [hash](authentication.md#stateless-authentication) of it in a separate indexed column and query that column instead. -->
같은 값을 두 번 암호화하면 서로 다른 암호문이 나오므로, 데이터베이스는 암호화된 값으로 행을 찾을 수 없습니다. `Where("github_token", "=", token)` 같은 조건에는 일치하는 행이 없지만, `WhereNull`과 `WhereNotNull`은 계속 작동합니다. 클라이언트가 보내는 API 키처럼 비밀 값으로 행을 찾아야 한다면, 해당 값의 [hash](authentication.md#stateless-authentication)를 별도의 인덱스된 컬럼에 저장하고 그 컬럼을 쿼리하세요.

<a name="re-encrypting-columns"></a>
<!-- ### Re-encrypting columns with a new key -->
### Re-encrypting columns with a new key

<!-- After you [rotate your encryption key](#rotating-your-encryption-key), the values in your database stay encrypted with the old key until something writes them again. `UsesPreviousKey` reports whether a previous key decrypted a field's value. An update skips a column whose value hasn't changed, but it always writes a field that a previous key decrypted, so assigning the same value encrypts it again with the current key. Before you remove the old key from `APP_PREVIOUS_KEYS`, re-encrypt the rows that still need it. For example, this [command](console.md#writing-commands) moves every user's GitHub token to the current key: -->
암호화 키를 교체([rotate your encryption key](#rotating-your-encryption-key))한 후에도 데이터베이스의 값은 다시 쓰기 전까지 이전 키로 암호화된 상태를 유지합니다. `UsesPreviousKey`는 이전 키로 필드 값을 복호화했는지 알려줍니다. 업데이트는 값이 바뀌지 않은 컬럼을 건너뛰지만, 이전 키로 복호화한 필드는 항상 쓰므로 같은 값을 할당해도 현재 키로 다시 암호화합니다. `APP_PREVIOUS_KEYS`에서 이전 키를 제거하기 전에 해당 키가 필요한 행을 다시 암호화하세요. 예를 들어 다음 [command](console.md#writing-commands)는 모든 사용자의 GitHub 토큰을 현재 키로 옮깁니다:

```go
package commands

import (
	"context"

	"go.laravel.com/console"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
)

// ReencryptTokens encrypts every user's GitHub token with the current key.
type ReencryptTokens struct{}

func (*ReencryptTokens) Name() string { return "users:reencrypt-tokens" }

func (*ReencryptTokens) Description() string {
	return "Encrypt every user's GitHub token with the current key"
}

func (*ReencryptTokens) Run(ctx context.Context, c *console.Console) error {
	users := model.Query[models.User]().WhereNotNull("github_token")

	for user, err := range users.LazyByID(ctx, 100) {
		if err != nil {
			return err
		}
		if !user.GitHubToken.UsesPreviousKey() {
			continue
		}

		if err := model.Update(ctx, &user, db.Values{
			"github_token": user.GitHubToken.Value,
		}); err != nil {
			return err
		}
	}

	c.Success("Tokens re-encrypted.")

	return nil
}
```

<!-- Add the command to the `All` list in `commands/commands.go`, as the console guide's section on [registering commands](console.md#registering-commands) describes, then run it after you deploy the new key: -->
콘솔 가이드의 [registering commands](console.md#registering-commands) 설명에 따라 `commands/commands.go`의 `All` 목록에 명령어를 추가한 후, 새 키를 배포하고 실행하세요:

```shell
laravel users:reencrypt-tokens
```
