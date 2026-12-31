<!-- # Encryption -->
# Encryption

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Rotating your encryption key](#gracefully-rotating-encryption-keys)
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

<!-- Sometimes you need to store a secret that you'll read back later, such as a user's API token for another service. A [hash](hashing.md) won't do, because you can't get the value back from it. The `laravel::crypt` module encrypts values with AES-256 and signs each one with a message authentication code (MAC), so a value that someone has changed fails to decrypt. -->
別のサービスのユーザー API トークンなど、後で読み戻す必要がある秘密の値を保存することがあります。[hash](hashing.md) からは元の値を取り戻せないため、この用途には使えません。`laravel::crypt` モジュールは AES-256 で値を暗号化し、各値にメッセージ認証コード（MAC）で署名するため、改ざんされた値は復号に失敗します。

<!-- Laravel also uses the encrypter for your [cookies](cookies.md), including the session cookie, so your application depends on it even if you never call the module yourself. -->
Laravel はセッション Cookie を含む [cookies](cookies.md) にも暗号化機能を使います。そのため、モジュールを直接呼び出さなくても、アプリケーションは暗号化機能に依存します。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The encrypter uses the key in the `APP_KEY` variable of your `.env` file. The Laravel CLI sets it when you [create your application](installation.md#creating-your-application). If you don't have a `.env` file yet, such as after you clone your application onto another machine, run the `key:generate` command. It creates `.env` from `.env.example` and writes a secure random key: -->
暗号化機能は `.env` ファイルの `APP_KEY` 変数にあるキーを使います。Laravel CLI は [create your application](installation.md#creating-your-application) でアプリケーションを作成するときにこれを設定します。別のマシンにアプリケーションをクローンした直後など、まだ `.env` がない場合は `key:generate` を実行してください。`.env.example` から `.env` を作成し、安全なランダムキーを書き込みます。

```shell
laravel key:generate
```

<!-- Keep the key secret. Anyone who has it can read your encrypted values, forge your cookies, and create [signed URLs](urls.md#signed-urls) that your application trusts. -->
キーは秘密にしてください。キーを持つ人は、暗号化された値の読み取り、Cookie の偽造、アプリケーションが信頼する [signed URLs](urls.md#signed-urls) の作成ができます。

<!-- By default, Laravel encrypts with `AES-256-CBC`. You can select `AES-128-CBC`, `AES-128-GCM`, or `AES-256-GCM` using `APP_CIPHER`. Configure your cipher before generating `APP_KEY`, since AES-128 ciphers require a shorter key. Changing the cipher later makes existing ciphertext unreadable, even with old keys listed in `APP_PREVIOUS_KEYS`. -->
Laravel はデフォルトで `AES-256-CBC` を使って暗号化します。`APP_CIPHER` で `AES-128-CBC`、`AES-128-GCM`、`AES-256-GCM` を選べます。AES-128 には短いキーが必要なので、`APP_KEY` を生成する前に暗号方式を設定してください。後から方式を変更すると、`APP_PREVIOUS_KEYS` に古いキーを登録していても、既存の暗号文を読み取れなくなります。

<a name="gracefully-rotating-encryption-keys"></a>
<!-- ### Rotating your encryption key -->
### Rotating your encryption key

<!-- If you change your application's key, every encrypted cookie becomes unreadable, including the session cookie, so all your users are logged out. Anything else you encrypted with the old key can't be decrypted either. -->
アプリケーションのキーを変更すると、セッション Cookie を含むすべての暗号化 Cookie が読み取れなくなり、全ユーザーがログアウトします。古いキーで暗号化した他の値も復号できなくなります。

<!-- To avoid this, list your old keys in `APP_PREVIOUS_KEYS`, separated by commas, exactly as they were set in `APP_KEY`: -->
これを防ぐには、古いキーを `APP_KEY` に設定していたときの形式のまま、カンマ区切りで `APP_PREVIOUS_KEYS` に登録します。

```ini
APP_KEY="base64:J63qRTDLub5NuZvP+kb8YIorGS6qFYHKVo6u7179stY="
APP_PREVIOUS_KEYS="base64:2nLsGFGzyoae2ax3EF2Lyq/hH6QghBGLIq5uL+Gp8/w="
```

<!-- Laravel always encrypts with the current key. To decrypt, it tries the current key first, then each previous key, so your users stay logged in, and the signed URLs and password reset links you've already sent keep working. -->
Laravel は常に現在のキーで暗号化します。復号時は現在のキーを最初に試し、その後に古いキーを順番に試します。そのため、ユーザーのログイン状態が維持され、すでに送信した署名付き URL とパスワードリセットリンクも引き続き機能します。

<!-- To rotate the key, copy the current `APP_KEY` into `APP_PREVIOUS_KEYS`, then generate a new key. `key:generate` refuses to replace a key that's already set, so pass `--force`: -->
キーをローテーションするには、現在の `APP_KEY` を `APP_PREVIOUS_KEYS` にコピーしてから、新しいキーを生成します。`key:generate` は設定済みのキーの置き換えを拒否するため、`--force` を指定してください。

```shell
laravel key:generate --force
```

<!-- Existing database values remain encrypted under the old key until they are rewritten, so keep old keys in `APP_PREVIOUS_KEYS` until you migrate those rows. To learn how, check out [Re-encrypting columns with a new key](#re-encrypting-columns). -->
既存のデータベース値は書き直すまで古いキーで暗号化されたままです。そのため、対象の行を移行するまで古いキーを `APP_PREVIOUS_KEYS` に残してください。手順は [Re-encrypting columns with a new key](#re-encrypting-columns) を参照してください。

<a name="using-the-encrypter"></a>
<!-- ## Using the encrypter -->
## Using the encrypter

<!-- The `laravel::crypt` module provides functions for encrypting and decrypting strings and serializable values directly. If you want Laravel to handle encryption and decryption automatically on a model field, check out [Encrypting model columns](#encrypting-model-columns). -->
`laravel::crypt` モジュールには、文字列とシリアライズ可能な値を直接暗号化・復号する関数があります。モデルのフィールドの暗号化と復号を Laravel に自動処理させるには、[Encrypting model columns](#encrypting-model-columns) を参照してください。

<a name="encrypting-a-value"></a>
<!-- ### Encrypting a value -->
### Encrypting a value

<!-- You may encrypt a string with `encrypt_string`. Suppose your `users` table has a nullable `github_token` column stored in a `String` field and your settings page lets users paste a GitHub token. This handler encrypts the GitHub token before storing it: -->
`encrypt_string` で文字列を暗号化できます。`users` テーブルに `String` フィールドとして保存される null 許容の `github_token` カラムがあり、設定画面でユーザーが GitHub トークンを貼り付けるとします。次のハンドラーはトークンを保存する前に暗号化します。

```rust
use laravel::crypt;
use laravel::model::update;
use laravel::prelude::*;

#[laravel::input]
#[validate(authenticated)]
pub struct GitHubToken {
    #[validate(required)]
    token: String,
}

pub async fn store(
    Authenticated(mut user): Authenticated<User>,
    Valid(form): Valid<GitHubToken>,
) -> laravel::Result<Redirect> {
    let github_token = crypt::encrypt_string(&form.token)?;

    update!(user { github_token: Some(github_token) }).await?;

    Ok(Redirect::to("/settings"))
}
```

<a name="decrypting-a-value"></a>
<!-- ### Decrypting a value -->
### Decrypting a value

<!-- You may decrypt a value with `decrypt_string`. It returns an error when the value can't be decrypted, such as when someone changed it, or when it was encrypted with a key you no longer have. This handler decrypts the token that the handler above stored, to sync the user's repositories: -->
`decrypt_string` で値を復号できます。値が変更されている場合や、すでに失われたキーで暗号化された場合など、復号できないとエラーを返します。次のハンドラーは、上のハンドラーが保存したトークンを復号してユーザーのリポジトリを同期します。

```rust
use laravel::crypt;
use laravel::prelude::*;

pub async fn sync(user: Authenticated<User>) -> laravel::Result<Redirect> {
    let Some(encrypted) = &user.github_token else {
        return Ok(Redirect::to("/settings"));
    };

    let Ok(token) = crypt::decrypt_string(encrypted) else {
        return Ok(
            Redirect::to("/settings")
                .with("status", "Please connect your GitHub account again."),
        );
    };

    // Call GitHub with the token...

    Ok(Redirect::to("/repositories"))
}
```

<!-- When you don't need to handle the failure, return it with `crypt::decrypt_string(encrypted)?`, and the request gets a server error instead. -->
失敗を個別に処理する必要がなければ、`crypt::decrypt_string(encrypted)?` で返せます。この場合、リクエストにはサーバーエラーが返されます。

<a name="encrypting-other-types"></a>
<!-- ### Encrypting other types -->
### Encrypting other types

<!-- To encrypt a value that isn't a string, such as a struct, use `encrypt`. It encrypts any value that implements `Serialize`, as JSON, and `decrypt` turns it back into your type. This [social login](social-login.md) callback stores the tokens GitHub issues, in a nullable `github_token` column: -->
構造体など文字列以外の値を暗号化するには `encrypt` を使います。`Serialize` を実装する値を JSON として暗号化し、`decrypt` で元の型に戻せます。次の [social login](social-login.md) コールバックは、GitHub が発行したトークンを null 許容の `github_token` カラムに保存します。

```rust
use laravel::auth::social::{self, Provider};
use laravel::crypt;
use laravel::model::update;
use laravel::prelude::*;

pub async fn github_callback(
    Authenticated(mut user): Authenticated<User>,
) -> laravel::Result<Redirect> {
    let token = social::user(Provider::GITHUB).await?.token;

    let github_token = crypt::encrypt(token)?;

    update!(user { github_token: Some(github_token) }).await?;

    Ok(Redirect::to("/repositories"))
}
```

<!-- When you read the column back, name the type that `decrypt` should return: -->
カラムを読み戻す際に、`decrypt` が返す型を指定します。

```rust
if let Some(encrypted) = &user.github_token {
    let token: social::Token = crypt::decrypt(encrypted)?;

    // Call GitHub with token.access...
}
```

<a name="encrypting-model-columns"></a>
<!-- ## Encrypting model columns -->
## Encrypting model columns

<!-- When storing sensitive values on a model, such as a third-party API token entered on a settings page, declare the field as `Encrypted<String>`. Laravel encrypts the value automatically on create and update, and decrypts it when loading the model so your application code works with plaintext while the database stores only ciphertext. -->
設定画面で入力された外部 API トークンなど、機密性の高い値をモデルに保存する場合は、フィールドを `Encrypted<String>` として宣言します。Laravel は作成・更新時に自動で暗号化し、モデルの読み込み時に復号します。アプリケーションコードは平文を扱い、データベースには暗号文だけが保存されます。

<!-- Ciphertext is longer than the value it encrypts, and its length varies, so give the column a `text` type in its migration, such as `table.text("github_token").nullable()`. Then declare the field on the model: -->
暗号文は元の値より長く、長さも変動します。そのため、マイグレーションでは `table.text("github_token").nullable()` のようにカラムを `text` 型にしてください。続いてモデルにフィールドを宣言します。

```rust
// src/models/user.rs
use laravel::crypt::Encrypted;
use laravel::model::model;

#[model]
pub struct User {
    pub id: i64,
    pub name: String,
    #[serde(skip)]
    pub github_token: Option<Encrypted<String>>,
}
```

<!-- Like a [password hash](hashing.md), encrypted values stay off serialized responses by default. `Encrypted<T>` redacts its `Debug` output as `Encrypted([redacted])` and does not implement `Serialize`, so models will not compile unless the field is marked `#[serde(skip)]`. When a response explicitly needs the plaintext value, pass it manually. -->
[password hash](hashing.md) と同様に、暗号化された値はデフォルトでシリアライズ済みのレスポンスから除外されます。`Encrypted<T>` は `Debug` 出力を `Encrypted([redacted])` に置き換え、`Serialize` を実装しません。そのため、フィールドに `#[serde(skip)]` を付けないとモデルはコンパイルできません。レスポンスに平文が明示的に必要な場合は、手動で渡してください。

<!-- A create or update accepts the plain value. For example, this handler stores an API token submitted from a settings form: -->
作成・更新では平文の値を受け取ります。たとえば、次のハンドラーは設定フォームから送信された API トークンを保存します。

```rust
use laravel::model::update;
use laravel::prelude::*;

#[laravel::input]
#[validate(authenticated)]
pub struct GitHubToken {
    #[validate(required)]
    token: String,
}

pub async fn store(
    Authenticated(mut user): Authenticated<User>,
    Valid(form): Valid<GitHubToken>,
) -> laravel::Result<Redirect> {
    update!(user { github_token: &form.token }).await?;

    Ok(Redirect::to("/settings"))
}
```

<!-- A loaded model holds the decrypted value. `Encrypted<String>` derefs to `String` (and `&str`) and implements `AsRef<str>`, so you can pass it directly to functions expecting `&str` or `impl AsRef<str>`: -->
読み込まれたモデルは復号済みの値を保持します。`Encrypted<String>` は `String`（および `&str`）へ逆参照でき、`AsRef<str>` を実装しているため、`&str` や `impl AsRef<str>` を受け取る関数に直接渡せます。

```rust
use laravel::http::client;
use laravel::prelude::*;

pub async fn sync(user: Authenticated<User>) -> laravel::Result<Redirect> {
    let Some(token) = &user.github_token else {
        return Ok(Redirect::to("/settings"));
    };

    let response = client::get("https://api.github.com/user/repos")
        .token(token)
        .await?;

    // ...

    Ok(Redirect::to("/repositories"))
}
```

<!-- Loading decrypts with your current key, then with each key in `APP_PREVIOUS_KEYS`. When no key decrypts a value, such as one you encrypted with a key you no longer have, the query fails with an error that names the column. -->
読み込み時は現在のキーで復号を試し、その後に `APP_PREVIOUS_KEYS` の各キーを試します。失われたキーで暗号化した値など、どのキーでも復号できない場合は、カラム名を含むエラーでクエリが失敗します。

<a name="encrypted-lists-and-structs"></a>
<!-- ### Lists and structs -->
### Lists and structs

<!-- To encrypt a list or a map, declare the field as `Encrypted<Vec<T>>`, `Encrypted<HashMap<K, V>>`, or `Encrypted<serde_json::Value>`, and Laravel encrypts its JSON. For example, your `User` model might store a list of emergency phone numbers: -->
リストまたはマップを暗号化するには、フィールドを `Encrypted<Vec<T>>`、`Encrypted<HashMap<K, V>>`、または `Encrypted<serde_json::Value>` として宣言します。Laravel がその JSON を暗号化します。例えば、`User` モデルに緊急連絡先の電話番号のリストを保存できます。

```rust
use laravel::crypt::Encrypted;

#[serde(skip)]
pub emergency_numbers: Option<Encrypted<Vec<String>>>,
```

<!-- Pass the plain list to `create!` or `update!`, as in `update!(user { emergency_numbers: numbers })`. When you load the user, you may count the numbers with `user.emergency_numbers.as_ref().map(|numbers| numbers.len())`. -->
`update!(user { emergency_numbers: numbers })` のように、暗号化していないリストを `create!` または `update!` に渡します。ユーザーを読み込む際は、`user.emergency_numbers.as_ref().map(|numbers| numbers.len())` で電話番号の数を数えることができます。

<!-- To encrypt a struct of your own, derive [`db::Json`](database.md#json-collections-and-identifiers) on it, as you would for a JSON column. Here, a project stores the URL and signing secret of a webhook it calls after each deployment: -->
独自の構造体を暗号化するには、JSON カラムと同様に [`db::Json`](database.md#json-collections-and-identifiers) を derive します。次の例では、プロジェクトが各デプロイ後に呼び出す Webhook の URL と署名用のシークレットを保存します。

```rust
use laravel::crypt::Encrypted;
use laravel::db;
use laravel::model::{model, update};
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Serialize, Deserialize, db::Json)]
pub struct DeployHook {
    pub url: String,
    pub secret: String,
}

#[model]
pub struct Project {
    pub id: i64,
    #[serde(skip)]
    pub deploy_hook: Option<Encrypted<DeployHook>>,
}

let hook = DeployHook { url, secret };

update!(project { deploy_hook: hook }).await?;
```

<!-- The [social login](social-login.md) `Token` type also works inside `Encrypted<Token>` for storing OAuth tokens. `Encrypted<String>` encrypts the raw string, while other types are serialized to JSON first. -->
[social login](social-login.md) の `Token` 型も `Encrypted<Token>` 内で OAuth トークンの保存に使えます。`Encrypted<String>` は生の文字列を暗号化し、他の型は先に JSON にシリアライズされます。

<a name="querying-encrypted-columns"></a>
<!-- ### Querying encrypted columns -->
### Querying encrypted columns

<!-- Because encrypting the same value twice produces different ciphertexts, databases cannot filter directly by an encrypted value. As a result, typed columns like `User::github_token` do not expose value comparison methods (`User::github_token.eq(token)` will not compile), though `is_null()` still works on `Option` columns. When you need to look up a record by a secret such as an API key, store a one-way [hash](hashing.md) alongside it in a separate indexed column and query that column instead. -->
同じ値を二度暗号化しても異なる暗号文になるため、データベースでは暗号化された値を直接条件にできません。そのため、`User::github_token` などの型付きカラムには値の比較メソッドがありません（`User::github_token.eq(token)` はコンパイルできません）。ただし、`Option` カラムでは `is_null()` を使えます。API キーのような秘密の値でレコードを検索する場合は、一方向の [hash](hashing.md) を別のインデックス付きカラムに併せて保存し、そのカラムを検索してください。

<a name="re-encrypting-columns"></a>
<!-- ### Re-encrypting columns with a new key -->
### Re-encrypting columns with a new key

<!-- After [rotating your encryption key](#gracefully-rotating-encryption-keys), existing database rows remain encrypted under the old key until rewritten. Assigning the column in an update re-encrypts it with the current key, whereas omitting it from the update skips writing. Check `uses_previous_key()` to identify rows that still need re-encryption before removing the old key from `APP_PREVIOUS_KEYS`: -->
暗号化キーをローテーションした（[rotating your encryption key](#gracefully-rotating-encryption-keys)）後も、既存のデータベース行は書き換えられるまで古いキーで暗号化されたままです。更新時にカラムに値を代入すると現在のキーで再暗号化されますが、更新からカラムを省略すると書き込みはスキップされます。`APP_PREVIOUS_KEYS`から古いキーを削除する前に、`uses_previous_key()`を確認して、まだ再暗号化が必要な行を特定します：

```rust
use laravel::console::{Console, command};
use laravel::model::update;
use laravel::stream::TryStreamExt;

use crate::models::User;

/// Encrypt every user's GitHub token with the current key.
#[command("users:reencrypt-tokens")]
pub async fn reencrypt_tokens(console: &mut Console) -> laravel::Result<()> {
    let mut users = User::query().filter(!User::github_token.is_null()).lazy_by_id(100);

    while let Some(mut user) = users.try_next().await? {
        let Some(token) = user.github_token.clone() else {
            continue;
        };

        if token.uses_previous_key() {
            update!(user { github_token: token.into_inner() }).await?;
        }
    }

    console.success("Tokens re-encrypted.");

    Ok(())
}
```
