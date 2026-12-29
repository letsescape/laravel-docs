<!-- # Hashing -->
# Hashing

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Bcrypt options](#bcrypt-options)
    - [Argon2 options](#argon2-options)
- [Basic usage](#basic-usage)
    - [Hashing passwords](#hashing-passwords)
    - [Storing hashes](#storing-hashes)
    - [Verifying that a password matches a hash](#verifying-that-a-password-matches-a-hash)
    - [Determining if a password needs to be rehashed](#determining-if-a-password-needs-to-be-rehashed)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- The `hash` package hashes your users' passwords with bcrypt, Argon2i, or Argon2id. These algorithms are a great choice for passwords because you can tune how much work each hash takes, and raise it as hardware gets faster. Slow is good when hashing passwords: the longer each guess takes, the longer an attacker needs to crack a stolen hash. -->
`hash` 패키지는 bcrypt, Argon2i 또는 Argon2id로 사용자의 비밀번호를 해시합니다. 이러한 알고리즘은 해시마다 필요한 작업량을 조정하고 하드웨어가 빨라짐에 따라 작업량을 늘릴 수 있으므로 비밀번호에 적합합니다. 비밀번호를 해시할 때는 속도가 느린 것이 좋습니다. 추측을 한 번 시도하는 데 시간이 오래 걸릴수록 공격자가 탈취한 해시를 해독하는 데 필요한 시간도 늘어납니다.

<!-- In most applications, you won't need to call the `hash` package often. [Authentication](authentication.md) checks password hashes when users log in, upgrades them automatically, and hashes new passwords when users change them. Call `hash.Make` yourself when you create a user, such as in a sign-up handler or a seeder. -->
대부분의 애플리케이션에서는 `hash` 패키지를 자주 호출할 필요가 없습니다. [Authentication](authentication.md)은 로그인 시 해시를 확인하고 자동으로 갱신하며 비밀번호 변경 시 새 비밀번호를 해싱합니다. 가입 핸들러나 시더 등에서 사용자를 생성할 때 `hash.Make`를 직접 호출하세요.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel hashes passwords with the `bcrypt` driver, which is fine for most applications. You may switch to Argon2id or Argon2i with the `HASH_DRIVER` environment variable, setting it to `bcrypt`, `argon2id`, or `argon`: -->
기본적으로 Laravel은 대부분의 애플리케이션에 적합한 `bcrypt` 드라이버로 비밀번호를 해시합니다. `HASH_DRIVER` 환경 변수를 `bcrypt`, `argon2id` 또는 `argon`로 설정하여 Argon2id나 Argon2i로 전환할 수 있습니다:

```ini
HASH_DRIVER=argon2id
```

<!-- Tests that use [`laraveltest.New`](testing.md#configuring-your-tests), as the tests in new applications do, automatically lower both bcrypt and Argon2 cost settings so password hashing stays fast. -->
새 애플리케이션의 테스트처럼 [`laraveltest.New`](testing.md#configuring-your-tests)를 사용하는 테스트는 비밀번호 해싱 속도를 빠르게 유지하도록 bcrypt와 Argon2의 비용 설정을 모두 자동으로 낮춥니다.

<a name="bcrypt-options"></a>
<!-- ### Bcrypt options -->
### Bcrypt options

<!-- When using the `bcrypt` driver, Laravel hashes passwords with 12 rounds by default. You may change the work factor with `BCRYPT_ROUNDS` (between `4` and `31`). Each extra round doubles the time a hash takes: -->
`bcrypt` 드라이버를 사용할 때 Laravel은 기본적으로 12라운드로 비밀번호를 해시합니다. `BCRYPT_ROUNDS`로 작업 계수를 변경할 수 있습니다(`4`부터 `31`까지). 라운드가 하나 늘어날 때마다 해시에 걸리는 시간이 두 배가 됩니다:

```ini
BCRYPT_ROUNDS=12
```

<a name="argon2-options"></a>
<!-- ### Argon2 options -->
### Argon2 options

<!-- When using the `argon2id` or `argon` driver, you may tune the memory cost (in kibibytes), iteration count, and thread count with environment variables: -->
`argon2id` 또는 `argon` 드라이버를 사용할 때 환경 변수로 메모리 비용(키비바이트 단위), 반복 횟수, 스레드 수를 조정할 수 있습니다:

```ini
HASH_DRIVER=argon2id
ARGON_MEMORY=65536
ARGON_TIME=4
ARGON_THREADS=1
```

<!--
> [!NOTE]
> Each concurrent Argon2 hash allocates `ARGON_MEMORY` kibibytes while it runs. At the default of `65536` (64 MiB), 16 simultaneous logins use about 1 GiB of memory. Lower `ARGON_MEMORY` if your server runs with tight memory limits.
-->
> [!NOTE]
> 동시에 실행되는 각 Argon2 해시는 실행 중에 `ARGON_MEMORY`키비바이트를 할당합니다. 기본값인 `65536`(64 MiB)에서는 16개의 동시 로그인이 약 1 GiB의 메모리를 사용합니다. 서버의 메모리 제한이 빠듯하다면 `ARGON_MEMORY`를 낮추세요.

<a name="basic-usage"></a>
<!-- ## Basic usage -->
## Basic usage

<a name="hashing-passwords"></a>
<!-- ### Hashing passwords -->
### Hashing passwords

<!-- You may hash a password by calling `hash.Make` with the context and the password. It hashes with the configured driver and cost settings, and returns the hash to store in your users table. This sign-up handler hashes the password from its form and creates the user: -->
컨텍스트와 비밀번호를 인수로 `hash.Make`을 호출하여 비밀번호를 해시할 수 있습니다. 설정된 드라이버와 비용 설정으로 해시하고 사용자 테이블에 저장할 해시를 반환합니다. 다음 가입 핸들러는 폼의 비밀번호를 해시하고 사용자를 생성합니다:

```go
package registrations

import (
	"go.laravel.com/hash"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type SignUp struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (f *SignUp) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Email, rule.Required, rule.Email),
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

	return web.Redirect("/login")
}
```

<!-- A handler passes `r`. A [seeder](seeding.md), a [command](console.md), or a [queued job](queues.md) passes the `ctx` it received: `hash.Make(ctx, "password")`. -->
핸들러는 `r`을 전달합니다. [seeder](seeding.md), [command](console.md), [queued job](queues.md)은 받은 `ctx`를 전달합니다. 예를 들어 `hash.Make(ctx, "password")`처럼 사용합니다.

<a name="password-length"></a>
<!-- #### Password length -->
#### Password length

<!-- Bcrypt uses only the first 72 bytes of a password, so `Make` refuses a longer one with `hash.ErrTooLong` when using the `bcrypt` driver, which responds with a `422` error page rather than sending the user back to the form. Give your password fields the `hash.Password` rule, as the sign-up form above does. Under `bcrypt`, a long password then fails validation instead, and the user sees "The password field must not be greater than 72 bytes." on the password field. Under `argon` and `argon2id`, `hash.Password` accepts passwords of any length. -->
Bcrypt는 비밀번호의 처음 72바이트만 사용하므로, `bcrypt` 드라이버를 사용할 때 `Make`는 더 긴 비밀번호를 `hash.ErrTooLong`로 거부합니다. 이 경우 사용자를 폼으로 돌려보내는 대신 `422` 오류 페이지로 응답합니다. 위 가입 폼에서처럼 비밀번호 필드에 `hash.Password` 규칙을 지정하세요. 그러면 `bcrypt`에서는 긴 비밀번호가 대신 유효성 검증에 실패하고 비밀번호 필드에 "The password field must not be greater than 72 bytes."가 표시됩니다. `argon`과 `argon2id`에서는 `hash.Password`이 길이에 관계없이 비밀번호를 허용합니다.

<!-- `rule.Max(72)` isn't enough for bcrypt, because it counts characters, and a character outside ASCII takes more than one byte. For example, a passphrase of 25 Japanese characters passes `rule.Max(72)`, but it takes 75 bytes. -->
`rule.Max(72)`은 문자를 세기 때문에 bcrypt에는 충분하지 않습니다. ASCII에 속하지 않는 문자는 한 바이트보다 많은 공간을 차지하기 때문입니다. 예를 들어 일본어 문자 25자로 된 암호 구문은 `rule.Max(72)`를 통과하지만 75바이트를 차지합니다.

<a name="storing-hashes"></a>
<!-- ### Storing hashes -->
### Storing hashes

<!-- Store a hash in a `string` field of your user model, and tag the field `json:"-"`. The `User` model in new applications, in `models/user.go`, already does. Here it is with its other fields left out: -->
사용자 모델의 `string` 필드에 해시를 저장하고 `json:"-"` 태그를 붙이세요. 새 애플리케이션의 `models/user.go`에 있는 `User` 모델에는 이미 적용되어 있습니다. 다른 필드를 생략하면 다음과 같습니다.

```go
package models

type User struct {
	ID       int64  `json:"id"`
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"-"`
}
```

<!-- The `json:"-"` tag keeps the hash out of every Inertia page and JSON response that includes the user. Without it, those responses would send the user's password hash to the browser, so keep the tag on any field that holds a hash. -->
`json:"-"` 태그는 사용자가 포함된 모든 Inertia 페이지와 JSON 응답에서 해시를 제외합니다. 없으면 사용자 비밀번호 해시가 브라우저로 전송되므로 해시를 보관하는 모든 필드에 유지하세요.

<a name="verifying-that-a-password-matches-a-hash"></a>
<!-- ### Verifying that a password matches a hash -->
### Verifying that a password matches a hash

<!-- `hash.Check` verifies that a plain-text password, such as the one from your form, matches the user's stored hash. It verifies bcrypt, Argon2i, and Argon2id hashes regardless of your current `HASH_DRIVER`, and returns `false` for a wrong password or a hash it can't read: -->
`hash.Check`는 폼에서 입력받은 비밀번호와 같은 평문 비밀번호가 저장된 사용자 해시와 일치하는지 확인합니다. 현재 `HASH_DRIVER`와 관계없이 bcrypt, Argon2i, Argon2id 해시를 검증하며, 비밀번호가 틀리거나 해시를 읽을 수 없으면 `false`를 반환합니다:

```go
import "go.laravel.com/hash"

if hash.Check(form.Password, user.Password) {
	// The passwords match...
}
```

<!-- To log a user in, use [`auth.Attempt`](authentication.md#attempting-a-login) instead. It checks the password for you, and takes as long to fail whether or not the account exists. -->
사용자를 로그인시키려면 대신 [`auth.Attempt`](authentication.md#attempting-a-login)를 사용하세요. 비밀번호를 확인해 주며 계정 존재 여부와 관계없이 실패하는 데 같은 시간이 걸립니다.

<a name="determining-if-a-password-needs-to-be-rehashed"></a>
<!-- ### Determining if a password needs to be rehashed -->
### Determining if a password needs to be rehashed

<!-- When you switch `HASH_DRIVER` or change cost settings such as `BCRYPT_ROUNDS` or `ARGON_MEMORY`, the hashes already in your database keep their old algorithm and parameters. `hash.NeedsRehash` returns `true` for a hash that doesn't match your current configuration. Hash the password again right after `Check` accepts it, while you still have the plain text: -->
`HASH_DRIVER`를 전환하거나 `BCRYPT_ROUNDS` 또는 `ARGON_MEMORY`와 같은 비용 설정을 변경해도 데이터베이스에 이미 저장된 해시는 기존 알고리즘과 파라미터를 유지합니다. `hash.NeedsRehash`는 현재 설정과 일치하지 않는 해시에 대해 `true`를 반환합니다. `Check`가 비밀번호를 확인한 직후 평문이 아직 남아 있을 때 비밀번호를 다시 해시합니다:

```go
import (
	"go.laravel.com/db"
	"go.laravel.com/hash"
	"go.laravel.com/model"
	"go.laravel.com/web"
)

if hash.Check(form.Password, user.Password) {
	if hash.NeedsRehash(r, user.Password) {
		hashed, err := hash.Make(r, form.Password)
		if err != nil {
			return web.Fail(err)
		}

		if err := model.Update(r, &user, db.Values{"password": hashed}); err != nil {
			return web.Fail(err)
		}
	}

	// Log the user in...
}
```

<!-- `auth.Attempt` does this for you, so after you change `HASH_DRIVER` or raise your cost settings, each user's hash upgrades the next time they log in. A new hash also logs the user out of their [other devices](authentication.md#changing-a-password), so changing your hashing configuration logs each user out of their other devices once. -->
`auth.Attempt`는 이 작업을 자동으로 수행하므로 `HASH_DRIVER`를 변경하거나 비용 설정을 높인 후 각 사용자가 다음에 로그인할 때 해당 사용자의 해시가 업그레이드됩니다. 새 해시가 생성되면 사용자는 [other devices](authentication.md#changing-a-password)에서도 로그아웃되므로, 해싱 설정을 변경하면 각 사용자는 다른 기기에서 한 번 로그아웃됩니다.
