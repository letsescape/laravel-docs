<!-- # Hashing -->
# Hashing

- [Introduction](#introduction)
- [Configuration](#configuration)
- [Basic usage](#basic-usage)
    - [Hashing passwords](#hashing-passwords)
    - [Storing hashes](#storing-hashes)
    - [Verifying that a password matches a hash](#verifying-that-a-password-matches-a-hash)
    - [Determining if a password needs to be rehashed](#determining-if-a-password-needs-to-be-rehashed)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- The `hash` package hashes your users' passwords with bcrypt. Bcrypt is a great choice for passwords because you can tune how long a hash takes, and raise it as hardware gets faster. Slow is good when hashing passwords: the longer each guess takes, the longer an attacker needs to crack a stolen hash. -->
`hash` 패키지는 bcrypt로 사용자의 비밀번호를 해싱합니다. Bcrypt는 해싱에 걸리는 시간을 조정할 수 있고 하드웨어가 빨라질수록 그 시간을 늘릴 수 있어 비밀번호에 적합한 선택입니다. 비밀번호를 해싱할 때는 느릴수록 좋습니다. 비밀번호를 추측할 때마다 걸리는 시간이 길수록 공격자가 탈취한 해시를 해독하는 데 필요한 시간도 길어집니다.

<!-- In most applications, you won't need to call the `hash` package often. [Authentication](authentication.md) checks password hashes when users log in, upgrades them automatically, and hashes new passwords when users change them. Call `hash.Make` yourself when you create a user, such as in a sign-up handler or a seeder. -->
대부분의 애플리케이션에서는 `hash` 패키지를 자주 호출할 필요가 없습니다. [Authentication](authentication.md)은 로그인 시 해시를 확인하고 자동으로 갱신하며 비밀번호 변경 시 새 비밀번호를 해싱합니다. 가입 핸들러나 시더 등에서 사용자를 생성할 때 `hash.Make`를 직접 호출하세요.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel hashes passwords with 12 rounds of bcrypt, which is fine for most applications. You may change the work factor with `BCRYPT_ROUNDS`. Each extra round doubles the time a hash takes: -->
Laravel은 기본적으로 대부분의 애플리케이션에 적합한 bcrypt 12라운드로 비밀번호를 해싱합니다. `BCRYPT_ROUNDS`로 작업 비용을 바꿀 수 있습니다. 라운드가 하나 늘 때마다 해싱 시간이 두 배가 됩니다.

```ini
BCRYPT_ROUNDS=12
```

<!-- Tests that use [`laraveltest.New`](testing.md#configuring-your-tests), as the tests in new applications do, automatically hash with 4 rounds to stay fast. -->
새 애플리케이션의 테스트처럼 [`laraveltest.New`](testing.md#configuring-your-tests)를 사용하는 테스트는 속도를 유지하도록 자동으로 4라운드를 사용합니다.

<a name="basic-usage"></a>
<!-- ## Basic usage -->
## Basic usage

<a name="hashing-passwords"></a>
<!-- ### Hashing passwords -->
### Hashing passwords

<!-- You may hash a password by calling `hash.Make` with the context and the password. It hashes with the rounds that `BCRYPT_ROUNDS` sets, and returns the hash to store in your users table. This sign-up handler hashes the password from its form and creates the user: -->
컨텍스트와 비밀번호를 전달해 `hash.Make`를 호출하면 비밀번호를 해싱합니다. `BCRYPT_ROUNDS`의 라운드를 사용하고 사용자 테이블에 저장할 해시를 반환합니다. 다음 가입 핸들러는 폼의 비밀번호를 해싱해 사용자를 만듭니다.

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

<!-- Bcrypt uses only the first 72 bytes of a password, so `Make` refuses a longer one with `hash.ErrTooLong`, which responds with a `422` error page rather than sending the user back to the form. Give your password fields the `hash.Password` rule, as the sign-up form above does. A long password then fails validation instead, and the user sees "The password field must not be greater than 72 bytes." on the password field. -->
Bcrypt는 비밀번호의 처음 72바이트만 사용하므로 `Make`는 더 긴 값을 `hash.ErrTooLong`으로 거부합니다. 이 오류는 사용자를 폼으로 돌려보내지 않고 `422` 오류 페이지로 응답합니다. 위 가입 폼처럼 비밀번호 필드에 `hash.Password` 규칙을 지정하세요. 그러면 긴 비밀번호는 유효성 검증에서 실패하고, 사용자에게 비밀번호 필드에서 "The password field must not be greater than 72 bytes."라는 메시지가 표시됩니다.

<!-- `rule.Max(72)` isn't enough, because it counts characters, and a character outside ASCII takes more than one byte. For example, a passphrase of 25 Japanese characters passes `rule.Max(72)`, but it takes 75 bytes. -->
`rule.Max(72)`는 문자 수를 세므로 충분하지 않습니다. ASCII 외의 문자는 1바이트보다 큽니다. 예를 들어 일본어 25글자로 된 패스프레이즈는 `rule.Max(72)`를 통과하지만 75바이트를 차지합니다.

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

<!-- `hash.Check` verifies that a plain-text password, such as the one from your form, matches the user's stored hash. It returns `false` for a wrong password, and for a hash it can't read: -->
`hash.Check`는 폼에서 받은 일반 텍스트 비밀번호 등이 사용자의 저장된 해시와 일치하는지 확인합니다. 잘못된 비밀번호나 읽을 수 없는 해시에는 `false`를 반환합니다.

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

<!-- When you raise `BCRYPT_ROUNDS`, the hashes already in your database keep their old rounds. `hash.NeedsRehash` returns `true` for a hash made with rounds other than your current setting. Hash the password again right after `Check` accepts it, while you still have the plain text: -->
`BCRYPT_ROUNDS`를 높여도 데이터베이스에 이미 저장된 해시는 기존 반복 횟수를 유지합니다. `hash.NeedsRehash`는 현재 설정과 다른 반복 횟수로 생성된 해시에 대해 `true`를 반환합니다. `Check`가 비밀번호를 올바른 것으로 확인한 직후, 아직 평문이 있을 때 비밀번호를 다시 해시하세요:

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

<!-- `auth.Attempt` does this for you, so after you raise `BCRYPT_ROUNDS`, each user's hash upgrades the next time they log in. A new hash also logs the user out of their [other devices](authentication.md#changing-a-password), so raising the rounds logs each user out of their other devices once. -->
`auth.Attempt`가 이 작업을 대신 처리하므로, `BCRYPT_ROUNDS`를 높이면 각 사용자가 다음에 로그인할 때 해시가 업그레이드됩니다. 새 해시는 사용자를 [other devices](authentication.md#changing-a-password)에서도 로그아웃시키므로, 반복 횟수를 높이면 각 사용자는 다른 기기에서 한 번씩 로그아웃됩니다.
