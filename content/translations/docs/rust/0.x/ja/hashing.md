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

<!-- The `laravel::hash` module hashes your users' passwords with bcrypt. Bcrypt is a great choice for passwords because you can tune how long a hash takes, and raise it as hardware gets faster. Slow is good when hashing passwords: the longer each guess takes, the longer an attacker needs to crack a stolen hash. -->
`laravel::hash` モジュールは、bcrypt を使ってユーザーのパスワードをハッシュ化します。Bcrypt はハッシュ化にかかる時間を調整でき、ハードウェアの高速化に合わせてその時間を増やせるため、パスワードに適しています。パスワードのハッシュ化では、時間がかかることが利点になります。推測を1回試すのに時間がかかるほど、攻撃者が盗んだハッシュを解読するのに必要な時間も長くなります。

<!-- In most applications, you won't need to call this module directly. [Authentication](authentication.md) verifies and updates password hashes automatically, and [`create!` and `update!`](models.md#creating-models) hash plain passwords assigned to `PasswordHash` columns. Call `hash::make` directly when you need a hash outside a model write. -->
ほとんどのアプリケーションでは、このモジュールを直接呼び出す必要はありません。[Authentication](authentication.md) がパスワードハッシュを自動的に検証・更新し、[`create!` and `update!`](models.md#creating-models) が `PasswordHash` カラムに代入した平文のパスワードをハッシュ化します。モデルの書き込み処理以外でハッシュが必要な場合は、`hash::make` を直接呼び出してください。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel hashes passwords with a bcrypt cost factor of `12`. You can adjust the work factor with `BCRYPT_ROUNDS`, where each increment doubles the hashing time: -->
デフォルトでは、Laravel は bcrypt のコスト係数 `12` でパスワードをハッシュ化します。`BCRYPT_ROUNDS` で処理量を調整でき、値を 1 増やすごとにハッシュ化の時間が 2 倍になります。

```ini
BCRYPT_ROUNDS=12
```

<!-- Tests using [`for_testing`](testing.md#configuring-your-tests) automatically hash with fewer rounds to stay fast. -->
[`for_testing`](testing.md#configuring-your-tests) を使うテストは、高速に実行できるよう自動的に少ないラウンド数でハッシュ化します。

<a name="basic-usage"></a>
<!-- ## Basic usage -->
## Basic usage

<a name="hashing-passwords"></a>
<!-- ### Hashing passwords -->
### Hashing passwords

<!-- You may hash a password by calling `make`. It returns a [`PasswordHash`](#storing-hashes) to store in your users table. This sign-up handler hashes the password from its form and creates the user: -->
`make`を呼び出してパスワードをハッシュできます。ユーザーテーブルに保存する[`PasswordHash`](#storing-hashes)が返されます。このサインアップハンドラは、フォームのパスワードをハッシュしてユーザーを作成します。

```rust
use laravel::hash::{self, Password};
use laravel::model::create;
use laravel::prelude::*;

#[laravel::input]
#[validate(anyone)]
pub struct SignUp {
    #[validate(required, max_length(255))]
    name: String,
    #[transform(lowercase)]
    #[validate(required, email)]
    email: String,
    #[validate(required, password, confirmed)]
    password: Password,
}

pub async fn sign_up(Valid(form): Valid<SignUp>) -> laravel::Result<Redirect> {
    let password = hash::make(&form.password).await?;

    create!(User { name: &form.name, email: &form.email, password }).await?;

    Ok(Redirect::to("/login"))
}
```

<!-- Because `create!` and `update!` hash plain-text passwords automatically when assigning to a `PasswordHash` column, the handler above could skip `hash::make` and pass `password: &form.password` directly. Call `hash::make` yourself when you need the hash outside a model operation. -->
`create!`と`update!`は、`PasswordHash`カラムに代入する際に平文のパスワードを自動的にハッシュするため、上記のハンドラでは`hash::make`を省略して`password: &form.password`を直接渡すこともできます。モデル操作の外でハッシュが必要な場合は、`hash::make`を自分で呼び出してください。

<a name="password-fields"></a>
<!-- #### Password fields -->
#### Password fields

<!-- Declare password fields in your forms as `Password` rather than `String`. Its debug output is `Password([redacted])`, so the plain-text password stays out of your logs. -->
フォームのパスワードフィールドは `String` ではなく `Password` として宣言してください。デバッグ出力が `Password([redacted])` になるため、平文のパスワードがログに残りません。

<!-- `Password` also enforces bcrypt's length limit. Bcrypt uses only the first 72 bytes of a password, so `make` rejects longer inputs with a `422` error. A `Password` field instead fails validation and attaches an error message to that field for display to the user. -->
`Password` は bcrypt の長さ制限も適用します。Bcrypt はパスワードの先頭 72 バイトだけを使うため、`make` はそれより長い入力を `422` エラーで拒否します。`Password` フィールドの場合はバリデーションに失敗し、ユーザーに表示するエラーメッセージがそのフィールドに関連付けられます。

<a name="storing-hashes"></a>
<!-- ### Storing hashes -->
### Storing hashes

<!-- Store a hash in a `PasswordHash` field. [Database queries](database.md) bind and read it as text, and its debug output is `PasswordHash([redacted])`: -->
ハッシュは `PasswordHash` フィールドに保存してください。[Database queries](database.md) はこれをテキストとしてバインド・読み取りし、デバッグ出力は `PasswordHash([redacted])` になります。

```rust
use laravel::hash::PasswordHash;
use laravel::model::model;

#[model]
pub struct User {
    pub id: i64,
    pub name: String,
    pub email: String,
    #[serde(skip)]
    pub password: PasswordHash,
}
```

<!-- `PasswordHash` doesn't implement `Serialize`, so a JSON response can't include the hash by accident. A struct that derives `Serialize` must mark the field `#[serde(skip)]`, or it doesn't compile. -->
`PasswordHash` は `Serialize` を実装しないため、JSON レスポンスに誤ってハッシュが含まれることはありません。`Serialize` を導出する構造体はフィールドに `#[serde(skip)]` を指定する必要があり、指定しなければコンパイルできません。

<a name="verifying-that-a-password-matches-a-hash"></a>
<!-- ### Verifying that a password matches a hash -->
### Verifying that a password matches a hash

<!-- The `hash::check` function verifies that a given plain-text password matches a stored bcrypt hash, returning `false` if the password does not match or the hash is malformed: -->
`hash::check` 関数は指定した平文のパスワードが保存済みの bcrypt ハッシュと一致するかを検証し、パスワードが一致しない場合やハッシュの形式が不正な場合は `false` を返します。

```rust
use laravel::hash;

if hash::check(&form.password, &user.password).await {
    // The passwords match...
}
```

<!-- To log a user in, use [`Auth::attempt`](authentication.md#attempting-a-login) instead. It checks the password for you, and takes as long to fail whether or not the account exists. -->
ユーザーをログインさせる場合は、[`Auth::attempt`](authentication.md#attempting-a-login) を使ってください。パスワードを確認し、アカウントの有無にかかわらず失敗まで同じ時間をかけます。

<a name="determining-if-a-password-needs-to-be-rehashed"></a>
<!-- ### Determining if a password needs to be rehashed -->
### Determining if a password needs to be rehashed

<!-- `needs_rehash` returns `true` when a stored hash uses a different cost factor than your current configuration. Rehash the password right after `check` succeeds while you still have the plain text: -->
`needs_rehash` は保存済みのハッシュのコスト係数が現在の設定と異なる場合に `true` を返します。`check` の成功直後、まだ平文がある間にパスワードを再ハッシュしてください。

```rust
use laravel::hash;

if hash::check(&form.password, &user.password).await {
    if hash::needs_rehash(&user.password) {
        let password = hash::make(&form.password).await?;
        // Store the new hash...
    }

    // Log the user in...
}
```

<!-- `Auth::attempt` does this for you, so after you raise `BCRYPT_ROUNDS`, each user's hash upgrades the next time they log in. A new hash also logs the user out of their [other devices](authentication.md#changing-a-password), so raising the rounds logs each user out of their other devices once. -->
`Auth::attempt` がこの処理を行うため、`BCRYPT_ROUNDS` を増やすと、各ユーザーの次回ログイン時にハッシュが更新されます。新しいハッシュはユーザーを [other devices](authentication.md#changing-a-password) からもログアウトさせるため、ラウンド数を増やすと各ユーザーはほかのデバイスから一度ログアウトします。
