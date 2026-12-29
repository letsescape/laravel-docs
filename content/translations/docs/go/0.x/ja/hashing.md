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
`hash` パッケージは、bcrypt、Argon2i、または Argon2id を使ってユーザーのパスワードをハッシュ化します。これらのアルゴリズムは、ハッシュ化にかかる処理量を調整でき、ハードウェアの高速化に合わせて処理量を増やせるため、パスワードに適しています。パスワードのハッシュ化では、処理が遅いことは利点です。推測の試行ごとに時間がかかるほど、攻撃者が盗んだハッシュを解読するのに必要な時間も長くなります。

<!-- In most applications, you won't need to call the `hash` package often. [Authentication](authentication.md) checks password hashes when users log in, upgrades them automatically, and hashes new passwords when users change them. Call `hash.Make` yourself when you create a user, such as in a sign-up handler or a seeder. -->
通常は `hash` パッケージを頻繁に呼ぶ必要はありません。[Authentication](authentication.md) がログイン時にハッシュを確認して自動更新し、パスワード変更時には新しい値をハッシュ化します。登録ハンドラーやシーダなどでユーザーを作成するときに `hash.Make` を直接呼び出してください。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel hashes passwords with the `bcrypt` driver, which is fine for most applications. You may switch to Argon2id or Argon2i with the `HASH_DRIVER` environment variable, setting it to `bcrypt`, `argon2id`, or `argon`: -->
デフォルトでは、Laravel は `bcrypt` ドライバを使ってパスワードをハッシュ化します。これはほとんどのアプリケーションに適しています。`HASH_DRIVER` 環境変数に `bcrypt`、`argon2id`、または `argon` を設定することで、Argon2id または Argon2i に切り替えることができます。

```ini
HASH_DRIVER=argon2id
```

<!-- Tests that use [`laraveltest.New`](testing.md#configuring-your-tests), as the tests in new applications do, automatically lower both bcrypt and Argon2 cost settings so password hashing stays fast. -->
新しいアプリケーションのテストのように、[`laraveltest.New`](testing.md#configuring-your-tests) を使うテストでは、パスワードのハッシュ化を高速に保つため、bcrypt と Argon2 の両方のコスト設定が自動的に引き下げられます。

<a name="bcrypt-options"></a>
<!-- ### Bcrypt options -->
### Bcrypt options

<!-- When using the `bcrypt` driver, Laravel hashes passwords with 12 rounds by default. You may change the work factor with `BCRYPT_ROUNDS` (between `4` and `31`). Each extra round doubles the time a hash takes: -->
`bcrypt` ドライバを使う場合、Laravel はデフォルトで 12 ラウンドの処理でパスワードをハッシュ化します。`BCRYPT_ROUNDS` でワークファクターを `4` から `31` の間で変更できます。ラウンドが1回増えるごとに、ハッシュ化にかかる時間は2倍になります。

```ini
BCRYPT_ROUNDS=12
```

<a name="argon2-options"></a>
<!-- ### Argon2 options -->
### Argon2 options

<!-- When using the `argon2id` or `argon` driver, you may tune the memory cost (in kibibytes), iteration count, and thread count with environment variables: -->
`argon2id` または `argon` ドライバを使う場合、環境変数でメモリコスト（キビバイト単位）、反復回数、スレッド数を調整できます。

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
> 同時に実行される Argon2 のハッシュ化処理は、それぞれの実行中に `ARGON_MEMORY` キビバイトのメモリを割り当てます。デフォルトの `65536`（64 MiB）では、16 件の同時ログインで約 1 GiB のメモリを使用します。サーバーのメモリ制限が厳しい場合は、`ARGON_MEMORY` を引き下げてください。

<a name="basic-usage"></a>
<!-- ## Basic usage -->
## Basic usage

<a name="hashing-passwords"></a>
<!-- ### Hashing passwords -->
### Hashing passwords

<!-- You may hash a password by calling `hash.Make` with the context and the password. It hashes with the configured driver and cost settings, and returns the hash to store in your users table. This sign-up handler hashes the password from its form and creates the user: -->
コンテキストとパスワードを指定して `hash.Make` を呼び出すことで、パスワードをハッシュ化できます。設定されたドライバとコスト設定でハッシュ化し、ユーザーテーブルに保存するハッシュを返します。このサインアップハンドラは、フォームから取得したパスワードをハッシュ化してユーザーを作成します。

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

<!-- Bcrypt uses only the first 72 bytes of a password, so `Make` refuses a longer one with `hash.ErrTooLong` when using the `bcrypt` driver, which responds with a `422` error page rather than sending the user back to the form. Give your password fields the `hash.Password` rule, as the sign-up form above does. Under `bcrypt`, a long password then fails validation instead, and the user sees "The password field must not be greater than 72 bytes." on the password field. Under `argon` and `argon2id`, `hash.Password` accepts passwords of any length. -->
Bcrypt はパスワードの先頭 72 バイトのみを使用するため、`bcrypt` ドライバを使う場合、`Make` はそれより長いパスワードを `hash.ErrTooLong` で拒否します。この場合、ユーザーをフォームに戻す代わりに `422` エラーページが返されます。上記のサインアップフォームのように、パスワードフィールドに `hash.Password` ルールを指定してください。`bcrypt` では、長いパスワードは代わりにバリデーションに失敗し、パスワードフィールドに "The password field must not be greater than 72 bytes." と表示されます。`argon` と `argon2id` では、`hash.Password` は長さを問わずパスワードを受け入れます。

<!-- `rule.Max(72)` isn't enough for bcrypt, because it counts characters, and a character outside ASCII takes more than one byte. For example, a passphrase of 25 Japanese characters passes `rule.Max(72)`, but it takes 75 bytes. -->
`rule.Max(72)`は文字数を数えますが、ASCII以外の文字は1文字あたり複数バイトを使用するため、bcryptには十分ではありません。例えば、25文字の日本語のパスフレーズは`rule.Max(72)`を通過しますが、75バイトを使用します。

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

<!-- `hash.Check` verifies that a plain-text password, such as the one from your form, matches the user's stored hash. It verifies bcrypt, Argon2i, and Argon2id hashes regardless of your current `HASH_DRIVER`, and returns `false` for a wrong password or a hash it can't read: -->
`hash.Check`は、フォームから取得したものなどの平文パスワードが、ユーザーの保存済みハッシュと一致するかを検証します。現在の`HASH_DRIVER`に関係なく、bcrypt、Argon2i、Argon2idのハッシュを検証し、パスワードが間違っている場合やハッシュを読み取れない場合は`false`を返します。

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

<!-- When you switch `HASH_DRIVER` or change cost settings such as `BCRYPT_ROUNDS` or `ARGON_MEMORY`, the hashes already in your database keep their old algorithm and parameters. `hash.NeedsRehash` returns `true` for a hash that doesn't match your current configuration. Hash the password again right after `Check` accepts it, while you still have the plain text: -->
`HASH_DRIVER`を切り替えたり、`BCRYPT_ROUNDS`や`ARGON_MEMORY`などのコスト設定を変更したりしても、データベースに保存済みのハッシュは古いアルゴリズムとパラメータのままです。`hash.NeedsRehash`は、現在の設定と一致しないハッシュに対して`true`を返します。`Check`がパスワードを受け入れた直後に、平文がまだ利用できるうちにパスワードを再ハッシュします。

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
`auth.Attempt`がこれを自動的に行うため、`HASH_DRIVER`を変更したりコスト設定を引き上げたりすると、各ユーザーのハッシュは次回のログイン時に更新されます。新しいハッシュによってユーザーは[other devices](authentication.md#changing-a-password)からもログアウトするため、ハッシュ設定を変更すると、各ユーザーはほかのデバイスから一度ログアウトします。
