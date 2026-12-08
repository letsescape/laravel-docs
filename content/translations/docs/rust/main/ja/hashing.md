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

<!-- The `laravel::hash` module hashes your users' passwords with bcrypt. Bcrypt is a great choice for passwords because you can tune how long a hash takes, and raise it as hardware gets faster. Slow is good when hashing passwords: the longer each guess takes, the longer an attacker needs to crack a stolen hash. -->
`laravel::hash` モジュールは、bcrypt を使ってユーザーのパスワードをハッシュ化します。Bcrypt はハッシュ化にかかる時間を調整でき、ハードウェアの高速化に合わせてその時間を増やせるため、パスワードに適しています。パスワードのハッシュ化では、時間がかかることが利点になります。推測を1回試すのに時間がかかるほど、攻撃者が盗んだハッシュを解読するのに必要な時間も長くなります。

<!-- Most applications rarely call the module directly. [Authentication](authentication.md) checks passwords when users log in and hashes them when users change them, and [`create!` and `update!`](models.md#creating-models) hash a password that fills a `PasswordHash` column. You'll call `hash::make` when you need a hash outside a model write. -->
ほとんどのアプリケーションでは、このモジュールを直接呼び出すことはめったにありません。[Authentication](authentication.md) はユーザーのログイン時にパスワードを確認し、変更時にハッシュ化します。また、[`create!` and `update!`](models.md#creating-models) は `PasswordHash` カラムに格納するパスワードをハッシュ化します。モデルへの書き込み以外でハッシュが必要な場合は、`hash::make` を呼び出します。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- `BCRYPT_ROUNDS` sets bcrypt's work factor. Each extra round doubles the time a hash takes. The default of `12` is fine for most applications: -->
`BCRYPT_ROUNDS` は bcrypt のワークファクターを設定します。ラウンドが1つ増えるごとに、ハッシュ化にかかる時間は2倍になります。デフォルト値の `12` は、ほとんどのアプリケーションに適しています。

```ini
BCRYPT_ROUNDS=12
```

<!-- Tests that use [`for_testing`](testing.md#configuring-your-tests), as the skeleton's do, hash with fewer rounds to stay fast. -->
スケルトンのテストと同様に [`for_testing`](testing.md#configuring-your-tests) を使用するテストでは、高速に実行できるように、少ないラウンド数でハッシュ化します。

<a name="basic-usage"></a>
<!-- ## Basic usage -->
## Basic usage

<a name="hashing-passwords"></a>
<!-- ### Hashing passwords -->
### Hashing passwords

<!-- You may hash a password by calling `make`. It returns a [`PasswordHash`](#storing-hashes) to store in your users table. This sign-up handler hashes the password from its form and creates the user: -->
`make` を呼び出すことで、パスワードをハッシュ化できます。ユーザーテーブルに保存するための [`PasswordHash`](#storing-hashes) が返されます。このユーザー登録ハンドラーは、フォームから受け取ったパスワードをハッシュ化し、ユーザーを作成します。

```rust
use laravel::hash::{self, Password};
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
#[validate(anyone)]
pub struct SignUp {
    #[validate(required, max_length = 255)]
    name: String,
    #[validate(required, email)]
    email: String,
    #[validate(required, min_length = 8, confirmed)]
    password: Password,
}

pub async fn sign_up(Valid(form): Valid<SignUp>) -> laravel::Result<Redirect> {
    let password = hash::make(&form.password).await?;

    create!(User { name: &form.name, email: &form.email, password }).await?;

    Ok(Redirect::to("/login"))
}
```

<!-- A model write hashes for you, so the handler may skip `make` and pass `password: &form.password` to `create!` instead. Call `make` yourself when you need the hash first, such as to store it somewhere other than a model. -->
モデルへの書き込み時にハッシュ化が行われるため、ハンドラーでは `make` を省略し、代わりに `password: &form.password` を `create!` に渡すことができます。モデル以外の場所に保存する場合など、先にハッシュが必要な場合は、自分で `make` を呼び出してください。

<a name="password-length"></a>
<!-- #### Password fields -->
#### Password fields

<!-- Declare password fields in your forms as `Password` rather than `String`. Its debug output is `Password([redacted])`, so the plain-text password stays out of your logs. -->
フォームのパスワードフィールドは、`String` ではなく `Password` として宣言してください。そのデバッグ出力は `Password([redacted])` なので、平文のパスワードがログに残りません。

<!-- `Password` also enforces bcrypt's length limit. Bcrypt uses only the first 72 bytes of a password, so `make` refuses a longer one with a `422` error. A `Password` field fails validation instead, with a message on the field that you can show the user. -->
`Password` は bcrypt の長さ制限も適用します。Bcrypt はパスワードの最初の 72 バイトしか使用しないため、`make` はそれより長いパスワードを `422` エラーで拒否します。`Password` フィールドでは代わりにバリデーションが失敗し、ユーザーに表示できるメッセージがそのフィールドに設定されます。

<a name="storing-hashes"></a>
<!-- ### Storing hashes -->
### Storing hashes

<!-- Store a hash in a `PasswordHash` field. [Database queries](database.md) bind and read it as text, and its debug output is `PasswordHash([redacted])`: -->
ハッシュは `PasswordHash` フィールドに保存します。[Database queries](database.md) はこれをテキストとしてバインドおよび読み取りし、デバッグ出力は `PasswordHash([redacted])` になります:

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
`PasswordHash` は `Serialize` を実装していないため、JSON レスポンスに誤ってハッシュが含まれることはありません。`Serialize` を derive する構造体では、このフィールドに `#[serde(skip)]` を付ける必要があります。そうしないとコンパイルできません。

<a name="verifying-that-a-password-matches-a-hash"></a>
<!-- ### Verifying that a password matches a hash -->
### Verifying that a password matches a hash

<!-- `check` verifies that a plain-text password, such as the one from your form, matches the user's stored hash. It returns `false` for a wrong password, and for a hash it can't read: -->
`check` は、フォームから受け取ったものなどの平文パスワードが、保存されているユーザーのハッシュと一致するかを検証します。パスワードが間違っている場合や、ハッシュを読み取れない場合は `false` を返します:

```rust
use laravel::hash;

if hash::check(&form.password, &user.password).await {
    // The passwords match...
}
```

<!-- To log a user in, use [`Auth::attempt`](authentication.md#attempting-a-login) instead. It checks the password for you, and takes as long to fail whether or not the account exists. -->
ユーザーをログインさせるには、代わりに [`Auth::attempt`](authentication.md#attempting-a-login) を使用します。パスワードをチェックし、アカウントの有無にかかわらず、失敗するまでに同じ時間がかかります。

<a name="determining-if-a-password-needs-to-be-rehashed"></a>
<!-- ### Determining if a password needs to be rehashed -->
### Determining if a password needs to be rehashed

<!-- `needs_rehash` tells you when a hash was made with different rounds from your configuration. Hash the password again right after `check` accepts it, while you still have the plain text: -->
`needs_rehash` は、設定とは異なるラウンド数でハッシュが作成されているかを判定します。`check` がパスワードを受け入れた直後、まだ平文が手元にあるうちに、パスワードを再度ハッシュ化してください:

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
`Auth::attempt` がこの処理を行うため、`BCRYPT_ROUNDS` を増やすと、各ユーザーのハッシュは次回ログイン時に更新されます。新しいハッシュはユーザーを [other devices](authentication.md#changing-a-password) からもログアウトさせるため、ラウンド数を増やすと、各ユーザーはほかのデバイスから一度ログアウトされます。
