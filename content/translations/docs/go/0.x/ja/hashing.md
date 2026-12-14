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
`hash` パッケージは、bcrypt を使ってユーザーのパスワードをハッシュ化します。Bcrypt はハッシュ化にかかる時間を調整でき、ハードウェアの高速化に合わせてその時間を延ばせるため、パスワードに適しています。パスワードのハッシュ化では、処理が遅いことが利点になります。推測を1回試すのに時間がかかるほど、攻撃者が盗んだハッシュを解読するのに必要な時間も長くなります。

<!-- In most applications, you won't need to call the `hash` package often. [Authentication](authentication.md) checks password hashes when users log in, upgrades them automatically, and hashes new passwords when users change them. Call `hash.Make` yourself when you create a user, such as in a sign-up handler or a seeder. -->
通常は `hash` パッケージを頻繁に呼ぶ必要はありません。[Authentication](authentication.md) がログイン時にハッシュを確認して自動更新し、パスワード変更時には新しい値をハッシュ化します。登録ハンドラーやシーダなどでユーザーを作成するときに `hash.Make` を直接呼び出してください。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel hashes passwords with 12 rounds of bcrypt, which is fine for most applications. You may change the work factor with `BCRYPT_ROUNDS`. Each extra round doubles the time a hash takes: -->
Laravel はデフォルトで、多くのアプリケーションに適した bcrypt の 12 ラウンドでハッシュ化します。`BCRYPT_ROUNDS` でコストを変更できます。ラウンドを1つ増やすたびに、処理時間は2倍になります。

```ini
BCRYPT_ROUNDS=12
```

<!-- Tests that use [`laraveltest.New`](testing.md#configuring-your-tests), as the tests in new applications do, automatically hash with 4 rounds to stay fast. -->
新しいアプリケーションのテストと同様に [`laraveltest.New`](testing.md#configuring-your-tests) を使うテストでは、高速に実行するため自動的に4ラウンドを使用します。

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
ハンドラーは `r` を渡します。[seeder](seeding.md)、[command](console.md)、[queued job](queues.md) は受け取った `ctx` を `hash.Make(ctx, "password")` のように渡します。

<a name="password-length"></a>
<!-- #### Password length -->
#### Password length

<!-- Bcrypt uses only the first 72 bytes of a password, so `Make` refuses a longer one with `hash.ErrTooLong`, which responds with a `422` error page rather than sending the user back to the form. Give your password fields the `hash.Password` rule, as the sign-up form above does. A long password then fails validation instead, and the user sees "The password field must not be greater than 72 bytes." on the password field. -->
Bcrypt はパスワードの先頭 72 バイトだけを使用するため、`Make` は長すぎる値を `hash.ErrTooLong` で拒否します。このエラーはユーザーをフォームに戻さず、`422` エラーページを返します。上の登録フォームのように、パスワードフィールドへ `hash.Password` ルールを指定してください。すると長いパスワードはバリデーションで失敗し、パスワードフィールドに「The password field must not be greater than 72 bytes.」と表示されます。

<!-- `rule.Max(72)` isn't enough, because it counts characters, and a character outside ASCII takes more than one byte. For example, a passphrase of 25 Japanese characters passes `rule.Max(72)`, but it takes 75 bytes. -->
`rule.Max(72)` は文字数を数えるため不十分です。ASCII 以外の文字は複数バイトになります。たとえば日本語25文字のパスフレーズは `rule.Max(72)` を通過しますが、75バイトです。

<a name="storing-hashes"></a>
<!-- ### Storing hashes -->
### Storing hashes

<!-- Store a hash in a `string` field of your user model, and tag the field `json:"-"`. The `User` model in new applications, in `models/user.go`, already does. Here it is with its other fields left out: -->
ユーザーモデルの `string` フィールドへハッシュを保存し、`json:"-"` タグを付けてください。新しいアプリケーションの `models/user.go` にある `User` モデルには設定済みです。ほかのフィールドを省くと次のとおりです。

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
`json:"-"` タグは、ユーザーを含む Inertia ページや JSON レスポンスからハッシュを除外します。タグがないとブラウザへパスワードハッシュが送られるため、ハッシュを持つすべてのフィールドに付けてください。

<a name="verifying-that-a-password-matches-a-hash"></a>
<!-- ### Verifying that a password matches a hash -->
### Verifying that a password matches a hash

<!-- `hash.Check` verifies that a plain-text password, such as the one from your form, matches the user's stored hash. It returns `false` for a wrong password, and for a hash it can't read: -->
`hash.Check` は、フォームから受け取った平文パスワードなどが保存済みハッシュに一致するかを検証します。誤ったパスワードや読み取れないハッシュには `false` を返します。

```go
import "go.laravel.com/hash"

if hash.Check(form.Password, user.Password) {
	// The passwords match...
}
```

<!-- To log a user in, use [`auth.Attempt`](authentication.md#attempting-a-login) instead. It checks the password for you, and takes as long to fail whether or not the account exists. -->
ユーザーをログインさせるには [`auth.Attempt`](authentication.md#attempting-a-login) を使用してください。パスワードを確認し、アカウントの有無にかかわらず失敗まで同じ時間をかけます。

<a name="determining-if-a-password-needs-to-be-rehashed"></a>
<!-- ### Determining if a password needs to be rehashed -->
### Determining if a password needs to be rehashed

<!-- When you raise `BCRYPT_ROUNDS`, the hashes already in your database keep their old rounds. `hash.NeedsRehash` returns `true` for a hash made with rounds other than your current setting. Hash the password again right after `Check` accepts it, while you still have the plain text: -->
`BCRYPT_ROUNDS` を増やしても保存済みのハッシュは以前のラウンド数のままです。`hash.NeedsRehash` は現在と異なるラウンド数のハッシュに `true` を返します。`Check` が成功した直後、平文を保持している間に再度ハッシュ化してください。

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
`auth.Attempt` がこれを行うため、`BCRYPT_ROUNDS` を引き上げると、各ユーザーのハッシュは次回のログイン時に更新されます。新しいハッシュはユーザーをその [other devices](authentication.md#changing-a-password) からもログアウトさせるため、ラウンド数を引き上げると、各ユーザーはほかのデバイスから一度ログアウトされます。
