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
다른 서비스에 대한 사용자의 API 토큰처럼 나중에 다시 읽을 비밀 정보를 저장해야 할 때가 있습니다. [hash](hashing.md)에서는 원래 값을 복원할 수 없으므로 사용할 수 없습니다. `laravel::crypt` 모듈은 AES-256로 값을 암호화하고 각 값에 메시지 인증 코드(MAC)로 서명하므로, 누군가 변경한 값은 복호화에 실패합니다.

<!-- Laravel also uses the encrypter for your [cookies](cookies.md), including the session cookie, so your application depends on it even if you never call the module yourself. -->
Laravel은 세션 쿠키를 포함한 [cookies](cookies.md)에도 암호화 도구를 사용하므로, 모듈을 직접 호출하지 않더라도 애플리케이션은 이 도구에 의존합니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The encrypter uses the key in the `APP_KEY` variable of your `.env` file. You set it when you [installed](installation.md) your application, by running the `key:generate` command, which writes a secure random key: -->
암호화 도구는 `.env` 파일의 `APP_KEY` 변수에 있는 키를 사용합니다. 애플리케이션을 [installed](installation.md)할 때 안전한 무작위 키를 기록하는 `key:generate` 명령을 실행하여 이 키를 설정합니다:

```shell
cargo run -- key:generate
```

<!-- Keep the key secret. Anyone who has it can read your encrypted values, forge your cookies, and create [signed URLs](urls.md#signed-urls) that your application trusts. -->
키를 비밀로 유지하세요. 키를 가진 사람은 누구나 암호화된 값을 읽고, 쿠키를 위조하고, 애플리케이션이 신뢰하는 [signed URLs](urls.md#signed-urls)을 생성할 수 있습니다.

<!-- The default cipher, AES-256-CBC, is fine for most applications. You may choose `AES-128-CBC`, `AES-128-GCM`, or `AES-256-GCM` with `APP_CIPHER`. Set it before you generate your key, because the AES-128 ciphers take a shorter key. Changing the cipher later makes everything you've encrypted unreadable, even with your old keys in `APP_PREVIOUS_KEYS`. -->
기본 암호화 방식인 AES-256-CBC는 대부분의 애플리케이션에 적합합니다. `APP_CIPHER`로 `AES-128-CBC`, `AES-128-GCM` 또는 `AES-256-GCM`을 선택할 수 있습니다. AES-128 암호화 방식은 더 짧은 키를 사용하므로 키를 생성하기 전에 설정하세요. 나중에 암호화 방식을 변경하면 `APP_PREVIOUS_KEYS`에 이전 키가 있더라도 암호화한 모든 데이터를 읽을 수 없게 됩니다.

<a name="gracefully-rotating-encryption-keys"></a>
<!-- ### Rotating your encryption key -->
### Rotating your encryption key

<!-- If you change your application's key, every encrypted cookie becomes unreadable, including the session cookie, so all your users are logged out. Anything else you encrypted with the old key can't be decrypted either. -->
애플리케이션의 키를 변경하면 세션 쿠키를 포함한 모든 암호화된 쿠키를 읽을 수 없게 되어 모든 사용자가 로그아웃됩니다. 이전 키로 암호화한 다른 데이터도 복호화할 수 없습니다.

<!-- To avoid this, list your old keys in `APP_PREVIOUS_KEYS`, separated by commas, exactly as they were set in `APP_KEY`: -->
이를 방지하려면 이전 키를 `APP_KEY`에 설정했던 그대로 쉼표로 구분하여 `APP_PREVIOUS_KEYS`에 나열하세요:

```ini
APP_KEY="base64:J63qRTDLub5NuZvP+kb8YIorGS6qFYHKVo6u7179stY="
APP_PREVIOUS_KEYS="base64:2nLsGFGzyoae2ax3EF2Lyq/hH6QghBGLIq5uL+Gp8/w="
```

<!-- Laravel always encrypts with the current key. To decrypt, it tries the current key first, then each previous key, so your users stay logged in, and the signed URLs and password reset links you've already sent keep working. -->
Laravel은 항상 현재 키로 암호화합니다. 복호화할 때는 먼저 현재 키를 시도한 다음 이전 키를 각각 시도하므로, 사용자의 로그인 상태가 유지되고 이미 보낸 서명된 URL과 비밀번호 재설정 링크도 계속 작동합니다.

<!-- To rotate the key, copy the current `APP_KEY` into `APP_PREVIOUS_KEYS`, then generate a new key. `key:generate` refuses to replace a key that's already set, so pass `--force`: -->
키를 교체하려면 현재 `APP_KEY`를 `APP_PREVIOUS_KEYS`에 복사한 다음 새 키를 생성하세요. `key:generate`는 이미 설정된 키를 교체하지 않으므로 `--force`를 전달하세요:

```shell
cargo run -- key:generate --force
```

<!-- Values you stored in your database stay encrypted with the old key until you encrypt them again, so keep a previous key for as long as you have data encrypted with it. [Re-encrypting columns with a new key](#re-encrypting-columns) shows how to move them over. -->
데이터베이스에 저장한 값은 다시 암호화할 때까지 이전 키로 암호화된 상태를 유지하므로, 해당 키로 암호화된 데이터가 있는 동안에는 이전 키를 보관하세요. [Re-encrypting columns with a new key](#re-encrypting-columns)에서 이 값을 새 키로 전환하는 방법을 설명합니다.

<a name="encrypting-model-columns"></a>
<!-- ## Encrypting model columns -->
## Encrypting model columns

<!-- Most secrets an application stores live in a model, such as the API token a user pastes into a settings page. Declare the field as `Encrypted<String>`, and Laravel encrypts the value whenever a create or an update writes it, and decrypts it whenever a query loads the model. Your code works with the plain value, and the database holds only ciphertext. -->
애플리케이션이 저장하는 대부분의 비밀 정보는 사용자가 설정 페이지에 붙여 넣는 API 토큰처럼 모델에 저장됩니다. 필드를 `Encrypted<String>`로 선언하면 Laravel은 생성 또는 업데이트 작업이 값을 쓸 때마다 암호화하고, 쿼리가 모델을 불러올 때마다 복호화합니다. 코드에서는 평문 값을 다루고, 데이터베이스에는 암호문만 저장됩니다.

<!-- Ciphertext is longer than the value it encrypts, and its length varies, so give the column a `text` type in its migration, such as `table.text("github_token").nullable()`. Then declare the field on the model: -->
암호문은 암호화하는 원래 값보다 길고 길이도 일정하지 않으므로, 마이그레이션에서 `table.text("github_token").nullable()`처럼 컬럼에 `text` 타입을 지정하세요. 그런 다음 모델에 필드를 선언하세요:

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
[password hash](hashing.md)처럼 암호화된 값도 서버에 남아 있습니다. 디버그 출력은 `Encrypted([redacted])`이고, `Serialize`를 구현하지 않으며, 필드에 `#[serde(skip)]`를 지정하기 전까지는 모델이 컴파일되지 않습니다. 페이지에 이 값이 필요하면 직접 전송하세요.

<!-- A create or an update takes the plain value. This handler stores the token from a settings form: -->
생성 또는 업데이트 작업은 평문 값을 받습니다. 이 핸들러는 설정 폼에서 받은 토큰을 저장합니다:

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
불러온 모델은 복호화된 값을 보유하며, `Encrypted<String>`는 역참조하면 `&str`가 됩니다:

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
로드할 때 현재 키로 복호화를 시도한 다음, `APP_PREVIOUS_KEYS`의 각 키로 시도합니다. 더 이상 가지고 있지 않은 키로 암호화한 값처럼 어떤 키로도 값을 복호화할 수 없으면, 해당 컬럼 이름이 포함된 오류와 함께 쿼리가 실패합니다. 이 경우를 직접 처리하려면 컬럼을 `String`로 저장하고 대신 [the encrypter](#using-the-encrypter)를 사용하세요.

<a name="encrypted-lists-and-structs"></a>
<!-- ### Lists and structs -->
### Lists and structs

<!-- To encrypt a list or a map, declare the field as `Encrypted<Vec<T>>`, `Encrypted<HashMap<K, V>>`, or `Encrypted<serde_json::Value>`, and Laravel encrypts its JSON. This field holds a user's two-factor recovery codes: -->
리스트나 맵을 암호화하려면 필드를 `Encrypted<Vec<T>>`, `Encrypted<HashMap<K, V>>` 또는 `Encrypted<serde_json::Value>`로 선언하세요. 그러면 Laravel이 해당 JSON을 암호화합니다. 이 필드는 사용자의 2단계 인증 복구 코드를 담습니다:

```rust
use laravel::crypt::Encrypted;

#[serde(skip)]
pub recovery_codes: Option<Encrypted<Vec<String>>>,
```

<!-- A create or an update takes the plain list, as in `update!(user { recovery_codes: codes })`, and the loaded field derefs to it, so `user.recovery_codes.as_ref().map(|codes| codes.len())` counts the codes. -->
생성이나 업데이트는 `update!(user { recovery_codes: codes })`처럼 일반 리스트를 받으며, 로드된 필드를 역참조하면 해당 리스트에 접근할 수 있으므로 `user.recovery_codes.as_ref().map(|codes| codes.len())`는 코드 개수를 셉니다.

<!-- To encrypt a struct of your own, derive [`db::Json`](models.md#column-types-of-your-own) on it, as you would for a JSON column. Here, a project stores the URL and signing secret of a webhook it calls after each deployment: -->
직접 정의한 구조체를 암호화하려면 JSON 컬럼에서 하듯이 해당 구조체에 [`db::Json`](models.md#column-types-of-your-own)를 파생시키세요. 여기서는 프로젝트가 배포할 때마다 호출하는 웹훅의 URL과 서명용 비밀 값을 저장합니다:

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
프로바이더가 발급하는 [social login](social-login.md) `Token`도 같은 방식으로 작동하므로, `Encrypted<Token>`는 사용자의 토큰을 저장합니다. `Encrypted<String>`는 텍스트 자체를 저장하고, 다른 타입은 해당 JSON을 저장합니다.

<a name="querying-encrypted-columns"></a>
<!-- ### Querying encrypted columns -->
### Querying encrypted columns

<!-- The database can't find a row by an encrypted value, because each encryption of the same value gives a different ciphertext. So an encrypted column's typed column, such as `User::github_token`, takes no value to compare with, and `User::github_token.eq(token)` doesn't compile. `is_null` still works on an `Option` column. When you need to look a row up by a secret, such as an API key a client sends, store a [hash](hashing.md) of it in another column and query that. -->
같은 값을 암호화할 때마다 서로 다른 암호문이 생성되므로 데이터베이스는 암호화된 값으로 행을 찾을 수 없습니다. 따라서 `User::github_token`와 같은 암호화된 컬럼의 타입 지정 컬럼은 비교할 값을 받지 않으며, `User::github_token.eq(token)`는 컴파일되지 않습니다. `is_null`는 `Option` 컬럼에서도 여전히 작동합니다. 클라이언트가 보내는 API 키와 같은 비밀 값으로 행을 조회해야 한다면, 다른 컬럼에 해당 값의 [hash](hashing.md)를 저장하고 그 컬럼을 쿼리하세요.

<a name="re-encrypting-columns"></a>
<!-- ### Re-encrypting columns with a new key -->
### Re-encrypting columns with a new key

<!-- After you [rotate your key](#gracefully-rotating-encryption-keys), the values in your database stay encrypted with the old key until something writes them again. Setting a value in an update encrypts it with the current key. Otherwise, an update that sets the value a column already holds writes nothing. `uses_previous_key` tells you which values need it, so a command can move every token to the new key before you remove the old one from `APP_PREVIOUS_KEYS`: -->
[rotate your key](#gracefully-rotating-encryption-keys) 후에도 데이터베이스의 값은 다시 기록될 때까지 이전 키로 암호화된 상태로 유지됩니다. 업데이트에서 값을 설정하면 현재 키로 암호화됩니다. 그 외의 경우에는 컬럼이 이미 가지고 있는 값을 설정하는 업데이트는 아무것도 기록하지 않습니다. `uses_previous_key`는 어떤 값에 이 작업이 필요한지 알려주므로, 명령을 사용해 `APP_PREVIOUS_KEYS`에서 이전 키를 제거하기 전에 모든 토큰을 새 키로 전환할 수 있습니다:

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
`laravel::crypt` 함수는 모델에 저장되지 않는 값이나, 읽을 때 복호화되지 않는 값을 처리해야 하는 컬럼에 대해 값을 직접 암호화하고 복호화합니다.

<a name="encrypting-a-value"></a>
<!-- ### Encrypting a value -->
### Encrypting a value

<!-- You may encrypt a string with `encrypt_string`. Say your `users` table has a nullable `github_token` column, held in a `String` field, and your settings page lets users paste in a GitHub token. This handler encrypts the token before storing it: -->
`encrypt_string`로 문자열을 암호화할 수 있습니다. `users` 테이블에 null을 허용하는 `github_token` 열이 있고, 이 열의 값은 `String` 필드에 담기며, 설정 페이지에서 사용자가 GitHub 토큰을 붙여넣을 수 있다고 가정해 보겠습니다. 이 핸들러는 토큰을 저장하기 전에 암호화합니다:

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
`decrypt_string`로 값을 복호화할 수 있습니다. 누군가 값을 변경했거나 더 이상 보유하지 않은 키로 암호화한 경우처럼 값을 복호화할 수 없으면 오류를 반환합니다. 이 핸들러는 사용자의 저장소를 동기화하기 위해 위 핸들러가 저장한 토큰을 복호화합니다:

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
실패를 처리할 필요가 없다면 `crypt::decrypt_string(encrypted)?`로 오류를 반환하세요. 그러면 해당 요청에는 대신 서버 오류가 반환됩니다.

<a name="encrypting-other-types"></a>
<!-- ### Encrypting other types -->
### Encrypting other types

<!-- To encrypt a value that isn't a string, such as a struct, use `encrypt`. It encrypts any value that implements `Serialize`, as JSON, and `decrypt` turns it back into your type. This [social login](social-login.md) callback stores the tokens GitHub issues, in a nullable `github_token` column: -->
구조체처럼 문자열이 아닌 값을 암호화하려면 `encrypt`를 사용하세요. 이 함수는 `Serialize`을 구현하는 모든 값을 JSON으로 암호화하며, `decrypt`는 이를 원래 타입으로 되돌립니다. 이 [social login](social-login.md) 콜백은 GitHub에서 발급한 토큰을 null을 허용하는 `github_token` 열에 저장합니다:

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
열의 값을 다시 읽을 때는 `decrypt`가 반환해야 할 타입을 명시하세요:

```rust
if let Some(encrypted) = &user.github_token {
    let token: social::Token = crypt::decrypt(encrypted)?;

    // Call GitHub with token.access...
}
```
