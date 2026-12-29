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

<!-- The `laravel::hash` module hashes your users' passwords with bcrypt, Argon2i, or Argon2id. These algorithms are a great choice for passwords because you can tune how long each hash takes, and raise it as hardware gets faster. Slow is good when hashing passwords: the longer each guess takes, the longer an attacker needs to crack a stolen hash. -->
`laravel::hash`モジュールは、bcrypt、Argon2i、またはArgon2idを使用してユーザーのパスワードをハッシュ化します。これらのアルゴリズムでは、各ハッシュの処理時間を調整でき、ハードウェアの高速化に合わせて処理時間を長くできるため、パスワードに適しています。パスワードのハッシュ化は遅いほど有利です。推測の試行にかかる時間が長いほど、攻撃者が盗んだハッシュを解読するために必要な時間も長くなります。

<!-- In most applications, you won't need to call this module directly. [Authentication](authentication.md) verifies and updates password hashes automatically, and [`create!` and `update!`](models.md#creating-models) hash plain passwords assigned to `PasswordHash` columns. Call `hash::make` directly when you need a hash outside a model write. -->
ほとんどのアプリケーションでは、このモジュールを直接呼び出す必要はありません。[Authentication](authentication.md) がパスワードハッシュを自動的に検証・更新し、[`create!` and `update!`](models.md#creating-models) が `PasswordHash` カラムに代入した平文のパスワードをハッシュ化します。モデルの書き込み処理以外でハッシュが必要な場合は、`hash::make` を直接呼び出してください。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel hashes passwords with the `bcrypt` driver, which is fine for most applications. You may switch to Argon2id or Argon2i with the `HASH_DRIVER` environment variable, setting it to `bcrypt`, `argon2id`, or `argon`: -->
デフォルトでは、Laravelは`bcrypt`ドライバを使用してパスワードをハッシュ化します。これはほとんどのアプリケーションに適しています。環境変数`HASH_DRIVER`に`bcrypt`、`argon2id`、または`argon`を設定することで、Argon2idまたはArgon2iに切り替えることができます。

```ini
HASH_DRIVER=argon2id
```

<!-- Tests using [`for_testing`](testing.md#configuring-your-tests) automatically lower both bcrypt and Argon2 cost settings so password hashing stays fast. -->
[`for_testing`](testing.md#configuring-your-tests)を使用するテストでは、パスワードのハッシュ化が高速に行われるように、bcryptとArgon2の両方のコスト設定が自動的に引き下げられます。

<a name="bcrypt-options"></a>
<!-- ### Bcrypt options -->
### Bcrypt options

<!-- When using the `bcrypt` driver, Laravel hashes passwords with a cost factor of `12`. You may adjust the work factor with `BCRYPT_ROUNDS` (between `4` and `31`), where each increment doubles the hashing time: -->
`bcrypt`ドライバを使用する場合、Laravelはコスト係数`12`でパスワードをハッシュ化します。`BCRYPT_ROUNDS`を使用して作業係数を`4`から`31`の範囲で調整できます。値を1増やすごとに、ハッシュ化にかかる時間は2倍になります。

```ini
BCRYPT_ROUNDS=12
```

<a name="argon2-options"></a>
<!-- ### Argon2 options -->
### Argon2 options

<!-- When using the `argon2id` or `argon` driver, you may tune the memory cost (in kibibytes), iteration count, and thread count with environment variables: -->
`argon2id`または`argon`ドライバを使用する場合は、環境変数を使用してメモリコスト（キビバイト単位）、反復回数、スレッド数を調整できます。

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
> 同時に実行されるArgon2のハッシュ処理は、それぞれ実行中に`ARGON_MEMORY`キビバイトを割り当てます。デフォルトの`65536`（64 MiB）では、16件の同時ログインで約1 GiBのメモリを使用します。サーバのメモリ制限が厳しい場合は、`ARGON_MEMORY`を引き下げてください。

<a name="basic-usage"></a>
<!-- ## Basic usage -->
## Basic usage

<a name="hashing-passwords"></a>
<!-- ### Hashing passwords -->
### Hashing passwords

<!-- You may hash a password by calling `make`. It hashes with the configured driver and cost settings, and returns a [`PasswordHash`](#storing-hashes) to store in your users table. This sign-up handler hashes the password from its form and creates the user: -->
`make`を呼び出すことでパスワードをハッシュ化できます。設定されたドライバとコスト設定でハッシュ化を行い、ユーザーテーブルに保存するための[`PasswordHash`](#storing-hashes)を返します。このサインアップハンドラは、フォームから取得したパスワードをハッシュ化し、ユーザーを作成します。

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

<!-- When using the `bcrypt` driver, `Password` also enforces bcrypt's length limit. Bcrypt uses only the first 72 bytes of a password, so `make` rejects longer inputs with a `422` error. A `Password` field instead fails validation and attaches an error message to that field for display to the user. Under `argon` and `argon2id`, passwords of any length are accepted. -->
`bcrypt`ドライバを使用する場合、`Password`はbcryptの長さ制限も適用します。bcryptはパスワードの先頭72バイトのみを使用するため、`make`はそれより長い入力を`422`エラーで拒否します。一方、`Password`フィールドではバリデーションが失敗し、ユーザーに表示するためのエラーメッセージがそのフィールドに付加されます。`argon`と`argon2id`では、任意の長さのパスワードが受け入れられます。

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

<!-- The `hash::check` function verifies that a given plain-text password matches a stored hash. It verifies bcrypt, Argon2i, and Argon2id hashes regardless of your current `HASH_DRIVER`, returning `false` if the password does not match or the hash is malformed: -->
`hash::check` 関数は、指定された平文のパスワードが保存済みのハッシュと一致するかを検証します。現在の `HASH_DRIVER` に関係なく、bcrypt、Argon2i、Argon2id のハッシュを検証し、パスワードが一致しない場合やハッシュの形式が不正な場合は `false` を返します。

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

<!-- `needs_rehash` returns `true` when a stored hash uses a different driver or different cost parameters than your current configuration. Rehash the password right after `check` succeeds while you still have the plain text: -->
`needs_rehash` は、保存済みのハッシュが現在の設定と異なるドライバまたはコストパラメータを使用している場合に `true` を返します。`check` が成功した直後、平文のパスワードがまだ利用できるうちに再ハッシュします。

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

<!-- `Auth::attempt` does this for you, so after you change `HASH_DRIVER` or raise your cost settings, each user's hash upgrades the next time they log in. A new hash also logs the user out of their [other devices](authentication.md#changing-a-password), so changing your hashing configuration logs each user out of their other devices once. -->
`Auth::attempt` がこれを自動的に行うため、`HASH_DRIVER` を変更するかコスト設定を引き上げると、各ユーザーのハッシュは次回のログイン時に更新されます。新しいハッシュが生成されると、ユーザーは[other devices](authentication.md#changing-a-password)からもログアウトされるため、ハッシュ設定を変更すると、各ユーザーは他のデバイスから一度ログアウトされます。
