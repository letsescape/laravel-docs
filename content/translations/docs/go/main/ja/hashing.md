<!-- # Hashing -->
# Hashing

<!--
- [Introduction](#introduction)
- [Configuration](#configuration)
- [Basic usage](#basic-usage)
    - [Hashing passwords](#hashing-passwords)
    - [Storing hashes](#storing-hashes)
    - [Verifying that a password matches a hash](#verifying-that-a-password-matches-a-hash)
    - [Determining if a password needs to be rehashed](#determining-if-a-password-needs-to-be-rehashed)

<a name="introduction"></a>
-->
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
`hash` パッケージは、bcrypt を使ってユーザーのパスワードをハッシュ化します。Bcrypt はハッシュ化にかかる時間を調整でき、ハードウェアの高速化に合わせてその時間を延ばせるため、パスワードに適しています。パスワードのハッシュ化では、処理が遅いことが利点になります。推測を1回試すのに時間がかかるほど、攻撃者が盗んだハッシュを解読するのに必要な時間も長くなります。

<!-- In most applications, you won't call the `hash` package often. [Authentication](authentication.md) checks passwords when users log in, and hashes them when users change them. You'll hash a password yourself when you create a user, such as in a sign-up handler or a seeder. -->
ほとんどのアプリケーションでは、`hash` パッケージを頻繁に呼び出すことはありません。[Authentication](authentication.md) は、ユーザーのログイン時にパスワードを確認し、ユーザーがパスワードを変更したときにハッシュ化します。サインアップハンドラーやシーダーなどでユーザーを作成するときは、自分でパスワードをハッシュ化します。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel hashes passwords with 12 rounds of bcrypt, which is fine for most applications. You may change the work factor with `BCRYPT_ROUNDS`. Each extra round doubles the time a hash takes: -->
デフォルトでは、Laravel は bcrypt を 12 ラウンド実行してパスワードをハッシュ化します。これはほとんどのアプリケーションに適しています。`BCRYPT_ROUNDS` でワークファクターを変更できます。ラウンドを1つ増やすごとに、ハッシュ化にかかる時間は2倍になります。

```ini
BCRYPT_ROUNDS=12
```

<!-- Tests that use [`laraveltest.New`](testing.md), as the tests in new applications do, hash with 4 rounds so they stay fast. -->
新しいアプリケーションのテストと同様に [`laraveltest.New`](testing.md) を使うテストでは、高速に実行できるように 4 ラウンドでハッシュ化します。

<a name="basic-usage"></a>
<!-- ## Basic usage -->
## Basic usage

<a name="hashing-passwords"></a>
<!-- ### Hashing passwords -->
### Hashing passwords

<!-- You may hash a password by calling `hash.Make` with the context and the password. It hashes with the rounds that `BCRYPT_ROUNDS` sets, and returns the hash to store in your users table. This sign-up handler hashes the password from its form and creates the user: -->
コンテキストとパスワードを渡して `hash.Make` を呼び出すと、パスワードをハッシュ化できます。`BCRYPT_ROUNDS` で設定されたラウンド数でハッシュ化し、users テーブルに保存するハッシュを返します。このサインアップハンドラーは、フォームから受け取ったパスワードをハッシュ化し、ユーザーを作成します。

```go
package registrations

import (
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
		"email":    {rule.Required, rule.Email},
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

	return web.Redirect("/login")
}
```

<!-- A handler passes `r`. A [seeder](seeding.md), a [command](console.md), or a [queued job](queues.md) passes the `ctx` it received: `hash.Make(ctx, "password")`. -->
ハンドラーは `r` を渡します。[seeder](seeding.md)、[command](console.md)、または [queued job](queues.md) は、受け取った `ctx` を渡します：`hash.Make(ctx, "password")`。

<a name="password-length"></a>
<!-- #### Password length -->
#### Password length

<!-- Bcrypt uses only the first 72 bytes of a password, so `Make` refuses a longer one with `hash.ErrTooLong`, which responds with a `422`. Give your password fields `rule.Max(72)`, as the sign-up form above does. A long password then fails validation instead, and the user sees an error message on the password field. -->
Bcrypt はパスワードの先頭 72 バイトだけを使うため、`Make` はそれより長いパスワードを `hash.ErrTooLong` で拒否し、`422` を返します。上のサインアップフォームと同様に、パスワードフィールドに `rule.Max(72)` を指定してください。すると、長いパスワードは代わりにバリデーションで失敗し、パスワードフィールドにエラーメッセージが表示されます。

<a name="storing-hashes"></a>
<!-- ### Storing hashes -->
### Storing hashes

<!-- Store the hash in a `string` field of your user model, and tag the field `json:"-"`. The `User` model in new applications already does: -->
ハッシュをユーザーモデルの `string` フィールドに保存し、そのフィールドに `json:"-"` タグを付けます。新しいアプリケーションの `User` モデルでは、すでにこのように設定されています:

```go
Password string `json:"-"`
```

<!-- The `json:"-"` tag keeps the hash out of every page and JSON response that includes the user, so keep it. -->
`json:"-"` タグは、ユーザーを含むすべてのページと JSON レスポンスからハッシュを除外するため、そのまま残してください。

<a name="verifying-that-a-password-matches-a-hash"></a>
<!-- ### Verifying that a password matches a hash -->
### Verifying that a password matches a hash

<!-- `hash.Check` verifies that a plain-text password, such as the one from your form, matches the user's stored hash. It returns `false` for a wrong password, and for a hash it can't read: -->
`hash.Check` は、フォームから受け取ったものなどの平文パスワードが、ユーザーの保存済みハッシュと一致するかを検証します。パスワードが間違っている場合や、ハッシュを読み取れない場合は、`false` を返します:

```go
import "github.com/laravel/go-framework/hash"

if hash.Check(form.Password, user.Password) {
	// The passwords match...
}
```

<!-- To log a user in, use [`auth.Attempt`](authentication.md#attempting-a-login) instead. It checks the password for you, and takes as long to fail whether or not the account exists. -->
ユーザーをログインさせるには、代わりに [`auth.Attempt`](authentication.md#attempting-a-login) を使用します。パスワードの確認を行い、アカウントが存在するかどうかにかかわらず、失敗するまでに同じ時間がかかります。

<a name="determining-if-a-password-needs-to-be-rehashed"></a>
<!-- ### Determining if a password needs to be rehashed -->
### Determining if a password needs to be rehashed

<!-- When you raise `BCRYPT_ROUNDS`, the hashes already in your database keep their old rounds. `hash.NeedsRehash` returns `true` for a hash made with rounds other than your current setting. Hash the password again right after `Check` accepts it, while you still have the plain text: -->
`BCRYPT_ROUNDS` を引き上げても、データベース内の既存のハッシュは以前のラウンド数を保持します。`hash.NeedsRehash` は、現在の設定とは異なるラウンド数で作成されたハッシュに対して `true` を返します。`Check` がパスワードを受け入れた直後、まだ平文が手元にあるうちに、パスワードを再度ハッシュ化してください:

```go
import (
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/hash"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"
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
`auth.Attempt` がこれを行うため、`BCRYPT_ROUNDS` を引き上げると、各ユーザーのハッシュは次回のログイン時に更新されます。新しいハッシュはユーザーをその [other devices](authentication.md#changing-a-password) からもログアウトさせるため、ラウンド数を引き上げると、各ユーザーはほかのデバイスから一度ログアウトされます。
