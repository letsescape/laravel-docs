<!-- # Encryption -->
# Encryption

<!--
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Rotating your encryption key](#gracefully-rotating-encryption-keys)
- [Encrypting model columns](#encrypting-model-columns)
    - [Lists and structs](#encrypted-lists-and-structs)
    - [Querying encrypted columns](#querying-encrypted-columns)
    - [Re-encrypting columns with a new key](#re-encrypting-columns)
- [Using the encrypter](#using-the-encrypter)
    - [Encrypting a value](#encrypting-a-value)
    - [Decrypting a value](#decrypting-a-value)
    - [Encrypting other types](#encrypting-other-types)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Rotating your encryption key](#gracefully-rotating-encryption-keys)
- [Encrypting model columns](#encrypting-model-columns)
    - [Lists and structs](#encrypted-lists-and-structs)
    - [Querying encrypted columns](#querying-encrypted-columns)
    - [Re-encrypting columns with a new key](#re-encrypting-columns)
- [Using the encrypter](#using-the-encrypter)
    - [Encrypting a value](#encrypting-a-value)
    - [Decrypting a value](#decrypting-a-value)
    - [Encrypting other types](#encrypting-other-types)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Sometimes you need to store a secret that you'll read back later, such as a user's API token for another service. A [hash](hashing.md) won't do, because you can't get the value back from it. The `laravel::crypt` module encrypts values with AES-256 and signs each one with a message authentication code (MAC), so a value that someone has changed fails to decrypt. -->
別のサービス用のユーザーのAPIトークンなど、後で読み出す秘密情報を保存する必要がある場合があります。[hash](hashing.md)では元の値を取り戻せないため、この用途には使えません。`laravel::crypt`モジュールはAES-256で値を暗号化し、メッセージ認証コード（MAC）で各値に署名するため、誰かが変更した値は復号に失敗します。

<!-- Laravel also uses the encrypter for your [cookies](cookies.md), including the session cookie, so your application depends on it even if you never call the module yourself. -->
LaravelはセッションCookieを含む[cookies](cookies.md)にも暗号化機能を使用するため、このモジュールを自分で呼び出すことがなくても、アプリケーションはこの機能に依存しています。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The encrypter uses the key in the `APP_KEY` variable of your `.env` file. You set it when you [installed](installation.md) your application, by running the `key:generate` command, which writes a secure random key: -->
暗号化機能は、`.env`ファイルの`APP_KEY`変数にあるキーを使用します。アプリケーションを[installed](installation.md)するときに、`key:generate`コマンドを実行して設定します。このコマンドは、安全なランダムキーを書き込みます。

```shell
cargo run -- key:generate
```

<!-- Keep the key secret. Anyone who has it can read your encrypted values, forge your cookies, and create [signed URLs](urls.md#signed-urls) that your application trusts. -->
キーは秘密にしておいてください。キーを持つ人は誰でも、暗号化された値を読み取り、Cookieを偽造し、アプリケーションが信頼する[signed URLs](urls.md#signed-urls)を作成できます。

<!-- The default cipher, AES-256-CBC, is fine for most applications. You may choose `AES-128-CBC`, `AES-128-GCM`, or `AES-256-GCM` with `APP_CIPHER`. Set it before you generate your key, because the AES-128 ciphers take a shorter key. Changing the cipher later makes everything you've encrypted unreadable, even with your old keys in `APP_PREVIOUS_KEYS`. -->
デフォルトの暗号方式であるAES-256-CBCは、ほとんどのアプリケーションに適しています。`APP_CIPHER`で`AES-128-CBC`、`AES-128-GCM`、または`AES-256-GCM`を選択できます。AES-128の暗号方式はより短いキーを使用するため、キーを生成する前に設定してください。後で暗号方式を変更すると、`APP_PREVIOUS_KEYS`に古いキーがあっても、暗号化したものがすべて読み取れなくなります。

<a name="gracefully-rotating-encryption-keys"></a>
<!-- ### Rotating your encryption key -->
### Rotating your encryption key

<!-- If you change your application's key, every encrypted cookie becomes unreadable, including the session cookie, so all your users are logged out. Anything else you encrypted with the old key can't be decrypted either. -->
アプリケーションのキーを変更すると、セッションCookieを含むすべての暗号化されたCookieが読み取れなくなるため、すべてのユーザーがログアウトされます。古いキーで暗号化した他のものも復号できなくなります。

<!-- To avoid this, list your old keys in `APP_PREVIOUS_KEYS`, separated by commas, exactly as they were set in `APP_KEY`: -->
これを避けるには、`APP_KEY`に設定されていたとおりの古いキーを、カンマで区切って`APP_PREVIOUS_KEYS`に列挙してください。

```ini
APP_KEY="base64:J63qRTDLub5NuZvP+kb8YIorGS6qFYHKVo6u7179stY="
APP_PREVIOUS_KEYS="base64:2nLsGFGzyoae2ax3EF2Lyq/hH6QghBGLIq5uL+Gp8/w="
```

<!-- Laravel always encrypts with the current key. To decrypt, it tries the current key first, then each previous key, so your users stay logged in, and the signed URLs and password reset links you've already sent keep working. -->
Laravel は常に現在のキーで暗号化します。復号時には、まず現在のキーを試し、その後に以前のキーをそれぞれ試すため、ユーザーはログイン状態を維持でき、すでに送信した署名付き URL やパスワードリセットリンクも引き続き機能します。

<!-- To rotate the key, copy the current `APP_KEY` into `APP_PREVIOUS_KEYS`, then generate a new key. `key:generate` refuses to replace a key that's already set, so pass `--force`: -->
キーをローテーションするには、現在の `APP_KEY` を `APP_PREVIOUS_KEYS` にコピーしてから、新しいキーを生成します。`key:generate` はすでに設定されているキーの置き換えを拒否するため、`--force` を指定してください。

```shell
cargo run -- key:generate --force
```

<!-- Values you stored in your database stay encrypted with the old key until you encrypt them again, so keep a previous key for as long as you have data encrypted with it. [Re-encrypting columns with a new key](#re-encrypting-columns) shows how to move them over. -->
データベースに保存した値は、再度暗号化するまで古いキーで暗号化されたままなので、そのキーで暗号化されたデータが残っている間は、以前のキーを保持してください。[Re-encrypting columns with a new key](#re-encrypting-columns) では、それらを移行する方法を説明しています。

<a name="encrypting-model-columns"></a>
<!-- ## Encrypting model columns -->
## Encrypting model columns

<!-- Most secrets an application stores live in a model, such as the API token a user pastes into a settings page. Declare the field as `Encrypted<String>`, and Laravel encrypts the value whenever a create or an update writes it, and decrypts it whenever a query loads the model. Your code works with the plain value, and the database holds only ciphertext. -->
アプリケーションが保存する機密情報の多くは、ユーザーが設定ページに貼り付ける API トークンなど、モデル内に存在します。フィールドを `Encrypted<String>` として宣言すると、Laravel は作成や更新で値を書き込むたびに暗号化し、クエリでモデルを読み込むたびに復号します。コードでは平文の値を扱い、データベースには暗号文だけが保存されます。

<!-- Ciphertext is longer than the value it encrypts, and its length varies, so give the column a `text` type in its migration, such as `table.text("github_token").nullable()`. Then declare the field on the model: -->
暗号文は暗号化する値よりも長く、その長さも変わるため、マイグレーションでは `table.text("github_token").nullable()` のように、カラムに `text` 型を指定してください。その後、モデルでフィールドを宣言します。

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

<!-- Like a [password hash](hashing.md), an encrypted value stays on the server. Its debug output is `Encrypted([redacted])`, it doesn't implement `Serialize`, and the model doesn't compile until you mark the field `#[serde(skip)]`. When a page needs the value, send it yourself. -->
[password hash](hashing.md) と同様に、暗号化された値はサーバー上に留まります。デバッグ出力は `Encrypted([redacted])` で、`Serialize` を実装しておらず、フィールドに `#[serde(skip)]` を付けるまでモデルはコンパイルできません。ページでその値が必要な場合は、自分で送信してください。

<!-- A create or an update takes the plain value. This handler stores the token from a settings form: -->
作成や更新には平文の値を渡します。このハンドラーは、設定フォームから受け取ったトークンを保存します。

```rust
use laravel::auth::Authenticated;
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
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

<!-- A loaded model holds the decrypted value, and an `Encrypted<String>` derefs to a `&str`: -->
読み込まれたモデルは復号された値を保持し、`Encrypted<String>` は `&str` に参照外しされます。

```rust
pub async fn sync(user: Authenticated<User>) -> laravel::Result<Redirect> {
    let Some(token) = &user.github_token else {
        return Ok(Redirect::to("/settings"));
    };

    let token: &str = token;

    // Call GitHub with the token...

    Ok(Redirect::to("/repositories"))
}
```

<!-- Loading decrypts with your current key, then with each key in `APP_PREVIOUS_KEYS`. When no key decrypts a value, such as one you encrypted with a key you no longer have, the query fails with an error that names the column. To handle that case yourself, store the column as a `String` and use [the encrypter](#using-the-encrypter) instead. -->
読み込み時には、まず現在のキーで復号を試み、次に`APP_PREVIOUS_KEYS`内の各キーで復号を試みます。すでに手元にないキーで暗号化した値など、どのキーでも復号できない値がある場合、クエリはそのカラム名を示すエラーで失敗します。このケースを自分で処理するには、カラムを`String`として保存し、代わりに[the encrypter](#using-the-encrypter)を使用します。

<a name="encrypted-lists-and-structs"></a>
<!-- ### Lists and structs -->
### Lists and structs

<!-- To encrypt a list or a map, declare the field as `Encrypted<Vec<T>>`, `Encrypted<HashMap<K, V>>`, or `Encrypted<serde_json::Value>`, and Laravel encrypts its JSON. This field holds a user's two-factor recovery codes: -->
リストやマップを暗号化するには、フィールドを`Encrypted<Vec<T>>`、`Encrypted<HashMap<K, V>>`、または`Encrypted<serde_json::Value>`として宣言します。LaravelはそのJSONを暗号化します。このフィールドには、ユーザーの二要素認証のリカバリーコードが格納されます。

```rust
use laravel::crypt::Encrypted;

#[serde(skip)]
pub recovery_codes: Option<Encrypted<Vec<String>>>,
```

<!-- A create or an update takes the plain list, as in `update!(user { recovery_codes: codes })`, and the loaded field derefs to it, so `user.recovery_codes.as_ref().map(|codes| codes.len())` counts the codes. -->
作成や更新では、`update!(user { recovery_codes: codes })`のように通常のリストを受け取ります。読み込まれたフィールドは参照外しによってそのリストにアクセスできるため、`user.recovery_codes.as_ref().map(|codes| codes.len())`でコードの数を数えられます。

<!-- To encrypt a struct of your own, derive [`db::Json`](models.md#column-types-of-your-own) on it, as you would for a JSON column. Here, a project stores the URL and signing secret of a webhook it calls after each deployment: -->
独自の構造体を暗号化するには、JSONカラムの場合と同様に、その構造体で[`db::Json`](models.md#column-types-of-your-own)を導出します。ここでは、プロジェクトが各デプロイ後に呼び出すWebhookのURLと署名用シークレットを保存します。

```rust
use laravel::crypt::Encrypted;
use laravel::db;
use laravel::model::{model, update};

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

<!-- The [social login](social-login.md) `Token` a provider issues works the same way, so `Encrypted<Token>` stores a user's tokens. An `Encrypted<String>` stores the text itself, and other types store their JSON. -->
プロバイダーが発行する[social login](social-login.md) `Token`も同じように機能するため、`Encrypted<Token>`でユーザーのトークンを保存できます。`Encrypted<String>`はテキストそのものを保存し、その他の型はそのJSONを保存します。

<a name="querying-encrypted-columns"></a>
<!-- ### Querying encrypted columns -->
### Querying encrypted columns

<!-- The database can't find a row by an encrypted value, because each encryption of the same value gives a different ciphertext. So an encrypted column's typed column, such as `User::github_token`, takes no value to compare with, and `User::github_token.eq(token)` doesn't compile. `is_null` still works on an `Option` column. When you need to look a row up by a secret, such as an API key a client sends, store a [hash](hashing.md) of it in another column and query that. -->
同じ値を暗号化しても毎回異なる暗号文になるため、データベースは暗号化された値で行を検索できません。そのため、`User::github_token`などの暗号化カラムの型付きカラムは比較対象の値を受け取らず、`User::github_token.eq(token)`はコンパイルできません。`is_null`は`Option`カラムでも引き続き機能します。クライアントが送信するAPIキーなどのシークレットで行を検索する必要がある場合は、その[hash](hashing.md)を別のカラムに保存し、そのカラムをクエリします。

<a name="re-encrypting-columns"></a>
<!-- ### Re-encrypting columns with a new key -->
### Re-encrypting columns with a new key

<!-- After you [rotate your key](#gracefully-rotating-encryption-keys), the values in your database stay encrypted with the old key until something writes them again. Setting a value in an update encrypts it with the current key. Otherwise, an update that sets the value a column already holds writes nothing. `uses_previous_key` tells you which values need it, so a command can move every token to the new key before you remove the old one from `APP_PREVIOUS_KEYS`: -->
[rotate your key](#gracefully-rotating-encryption-keys)した後も、データベース内の値は何らかの処理で再び書き込まれるまで、古いキーで暗号化されたままです。更新で値を設定すると、現在のキーで暗号化されます。それ以外の場合、カラムにすでに格納されている値を設定する更新では、何も書き込まれません。`uses_previous_key`によって、どの値に再暗号化が必要かがわかるため、`APP_PREVIOUS_KEYS`から古いキーを削除する前に、コマンドですべてのトークンを新しいキーに移行できます。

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

<a name="using-the-encrypter"></a>
<!-- ## Using the encrypter -->
## Using the encrypter

<!-- The `laravel::crypt` functions encrypt and decrypt values yourself, for a value that doesn't live in a model, or a column whose read should handle a value that doesn't decrypt. -->
`laravel::crypt`関数を使うと、モデルに格納されていない値や、読み込み時に復号できない値を処理する必要があるカラムについて、自分で値を暗号化および復号できます。

<a name="encrypting-a-value"></a>
<!-- ### Encrypting a value -->
### Encrypting a value

<!-- You may encrypt a string with `encrypt_string`. Say your `users` table has a nullable `github_token` column, held in a `String` field, and your settings page lets users paste in a GitHub token. This handler encrypts the token before storing it: -->
`encrypt_string`で文字列を暗号化できます。`users`テーブルにNULLを許容する`github_token`カラムがあり、その値を`String`フィールドに保持し、設定ページでユーザーがGitHubトークンを貼り付けられるとします。このハンドラーは、トークンを保存する前に暗号化します。

```rust
use laravel::auth::Authenticated;
use laravel::crypt;
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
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
`decrypt_string`で値を復号できます。誰かが値を変更した場合や、すでに手元にないキーで暗号化されている場合など、値を復号できないときはエラーを返します。このハンドラーは、ユーザーのリポジトリを同期するために、上のハンドラーが保存したトークンを復号します。

```rust
use laravel::auth::Authenticated;
use laravel::crypt;
use laravel::prelude::*;

pub async fn sync(user: Authenticated<User>) -> laravel::Result<Redirect> {
    let Some(encrypted) = &user.github_token else {
        return Ok(Redirect::to("/settings"));
    };

    let Ok(token) = crypt::decrypt_string(encrypted) else {
        return Ok(Redirect::to("/settings").with("status", "Please connect your GitHub account again."));
    };

    // Call GitHub with the token...

    Ok(Redirect::to("/repositories"))
}
```

<!-- When you don't need to handle the failure, return it with `crypt::decrypt_string(encrypted)?`, and the request gets a server error instead. -->
失敗を処理する必要がない場合は、`crypt::decrypt_string(encrypted)?`でそのエラーを返すと、リクエストには代わりにサーバーエラーが返されます。

<a name="encrypting-other-types"></a>
<!-- ### Encrypting other types -->
### Encrypting other types

<!-- To encrypt a value that isn't a string, such as a struct, use `encrypt`. It encrypts any value that implements `Serialize`, as JSON, and `decrypt` turns it back into your type. This [social login](social-login.md) callback stores the tokens GitHub issues, in a nullable `github_token` column: -->
構造体など、文字列以外の値を暗号化するには、`encrypt`を使用します。`Serialize`を実装する任意の値をJSONとして暗号化し、`decrypt`が元の型に戻します。この[social login](social-login.md)コールバックは、GitHubが発行するトークンを、NULLを許容する`github_token`カラムに保存します。

```rust
use laravel::auth::Authenticated;
use laravel::auth::social::{self, Provider};
use laravel::crypt;
use laravel::model::update;
use laravel::prelude::*;

pub async fn github_callback(Authenticated(mut user): Authenticated<User>) -> laravel::Result<Redirect> {
    let token = social::user(Provider::GitHub).await?.token;

    let github_token = crypt::encrypt(token)?;

    update!(user { github_token: Some(github_token) }).await?;

    Ok(Redirect::to("/repositories"))
}
```

<!-- When you read the column back, name the type that `decrypt` should return: -->
カラムの値を読み戻すときは、`decrypt`が返す型を指定します。

```rust
if let Some(encrypted) = &user.github_token {
    let token: social::Token = crypt::decrypt(encrypted)?;

    // Call GitHub with token.access...
}
```
