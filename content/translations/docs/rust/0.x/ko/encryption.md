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
다른 서비스에 대한 사용자의 API 토큰처럼 나중에 다시 읽을 비밀 정보를 저장해야 할 때가 있습니다. [hash](hashing.md)에서는 원래 값을 복원할 수 없으므로 사용할 수 없습니다. `laravel::crypt` 모듈은 AES-256로 값을 암호화하고 각 값에 메시지 인증 코드(MAC)로 서명하므로, 누군가 변경한 값은 복호화에 실패합니다.

<!-- Laravel also uses the encrypter for your [cookies](cookies.md), including the session cookie, so your application depends on it even if you never call the module yourself. -->
Laravel은 세션 쿠키를 비롯한 [cookies](cookies.md)에도 암호화기를 사용합니다. 따라서 모듈을 직접 호출하지 않아도 애플리케이션은 암호화기에 의존합니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The encrypter uses the key in the `APP_KEY` variable of your `.env` file. The Laravel CLI sets it when you [create your application](installation.md#creating-your-application). If you don't have a `.env` file yet, such as after you clone your application onto another machine, run the `key:generate` command. It creates `.env` from `.env.example` and writes a secure random key: -->
암호화기는 `.env` 파일의 `APP_KEY` 변수에 있는 키를 사용합니다. Laravel CLI는 [create your application](installation.md#creating-your-application)에서 애플리케이션을 만들 때 이 값을 설정합니다. 다른 컴퓨터로 애플리케이션을 복제한 직후처럼 `.env` 파일이 없다면 `key:generate` 명령어를 실행하세요. `.env.example`에서 `.env`를 만들고 안전한 임의 키를 기록합니다.

```shell
laravel key:generate
```

<!-- Keep the key secret. Anyone who has it can read your encrypted values, forge your cookies, and create [signed URLs](urls.md#signed-urls) that your application trusts. -->
키를 비밀로 유지하세요. 키를 가진 사람은 암호화된 값을 읽고, 쿠키를 위조하고, 애플리케이션이 신뢰하는 [signed URLs](urls.md#signed-urls)를 만들 수 있습니다.

<!-- By default, Laravel encrypts with `AES-256-CBC`. You can select `AES-128-CBC`, `AES-128-GCM`, or `AES-256-GCM` using `APP_CIPHER`. Configure your cipher before generating `APP_KEY`, since AES-128 ciphers require a shorter key. Changing the cipher later makes existing ciphertext unreadable, even with old keys listed in `APP_PREVIOUS_KEYS`. -->
Laravel은 기본적으로 `AES-256-CBC`로 암호화합니다. `APP_CIPHER`를 사용해 `AES-128-CBC`, `AES-128-GCM`, `AES-256-GCM`을 선택할 수 있습니다. AES-128 암호에는 더 짧은 키가 필요하므로 `APP_KEY`를 생성하기 전에 암호 방식을 설정하세요. 나중에 암호 방식을 변경하면 `APP_PREVIOUS_KEYS`에 이전 키가 있어도 기존 암호문을 읽을 수 없습니다.

<a name="gracefully-rotating-encryption-keys"></a>
<!-- ### Rotating your encryption key -->
### Rotating your encryption key

<!-- If you change your application's key, every encrypted cookie becomes unreadable, including the session cookie, so all your users are logged out. Anything else you encrypted with the old key can't be decrypted either. -->
애플리케이션 키를 바꾸면 세션 쿠키를 비롯해 암호화된 모든 쿠키를 읽을 수 없게 되어 모든 사용자가 로그아웃됩니다. 이전 키로 암호화한 다른 값도 복호화할 수 없습니다.

<!-- To avoid this, list your old keys in `APP_PREVIOUS_KEYS`, separated by commas, exactly as they were set in `APP_KEY`: -->
이를 방지하려면 이전 키를 `APP_KEY`에 설정했던 형태 그대로 쉼표로 구분하여 `APP_PREVIOUS_KEYS`에 나열하세요.

```ini
APP_KEY="base64:J63qRTDLub5NuZvP+kb8YIorGS6qFYHKVo6u7179stY="
APP_PREVIOUS_KEYS="base64:2nLsGFGzyoae2ax3EF2Lyq/hH6QghBGLIq5uL+Gp8/w="
```

<!-- Laravel always encrypts with the current key. To decrypt, it tries the current key first, then each previous key, so your users stay logged in, and the signed URLs and password reset links you've already sent keep working. -->
Laravel은 항상 현재 키로 암호화합니다. 복호화할 때는 현재 키부터 시도한 뒤 각 이전 키를 시도하므로, 사용자는 로그인 상태를 유지하고 이미 보낸 서명된 URL과 비밀번호 재설정 링크도 계속 작동합니다.

<!-- To rotate the key, copy the current `APP_KEY` into `APP_PREVIOUS_KEYS`, then generate a new key. `key:generate` refuses to replace a key that's already set, so pass `--force`: -->
키를 교체하려면 현재 `APP_KEY`를 `APP_PREVIOUS_KEYS`에 복사한 다음 새 키를 생성하세요. `key:generate`는 이미 설정된 키의 교체를 거부하므로 `--force`를 전달합니다.

```shell
laravel key:generate --force
```

<!-- Existing database values remain encrypted under the old key until they are rewritten, so keep old keys in `APP_PREVIOUS_KEYS` until you migrate those rows. To learn how, check out [Re-encrypting columns with a new key](#re-encrypting-columns). -->
기존 데이터베이스 값은 다시 기록하기 전까지 이전 키로 암호화된 상태를 유지하므로, 해당 행을 마이그레이션할 때까지 이전 키를 `APP_PREVIOUS_KEYS`에 보관하세요. 방법은 [Re-encrypting columns with a new key](#re-encrypting-columns)를 참고하세요.

<a name="using-the-encrypter"></a>
<!-- ## Using the encrypter -->
## Using the encrypter

<!-- The `laravel::crypt` module provides functions for encrypting and decrypting strings and serializable values directly. If you want Laravel to handle encryption and decryption automatically on a model field, check out [Encrypting model columns](#encrypting-model-columns). -->
`laravel::crypt` 모듈은 문자열과 직렬화 가능한 값을 직접 암호화하고 복호화하는 함수를 제공합니다. 모델 필드의 암호화와 복호화를 Laravel이 자동으로 처리하게 하려면 [Encrypting model columns](#encrypting-model-columns)를 참고하세요.

<a name="encrypting-a-value"></a>
<!-- ### Encrypting a value -->
### Encrypting a value

<!-- You may encrypt a string with `encrypt_string`. Suppose your `users` table has a nullable `github_token` column stored in a `String` field and your settings page lets users paste a GitHub token. This handler encrypts the GitHub token before storing it: -->
`encrypt_string`으로 문자열을 암호화할 수 있습니다. `users` 테이블에 `String` 필드로 저장되는 nullable `github_token` 컬럼이 있고, 설정 페이지에서 사용자가 GitHub 토큰을 붙여 넣을 수 있다고 가정해 보겠습니다. 다음 핸들러는 GitHub 토큰을 저장하기 전에 암호화합니다.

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
`decrypt_string`으로 값을 복호화할 수 있습니다. 누군가 값을 변경했거나 더 이상 보유하지 않은 키로 암호화한 경우처럼 복호화할 수 없으면 오류를 반환합니다. 다음 핸들러는 위 핸들러가 저장한 토큰을 복호화하여 사용자의 저장소를 동기화합니다.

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
실패를 별도로 처리할 필요가 없다면 `crypt::decrypt_string(encrypted)?`로 반환하세요. 이 경우 요청에는 서버 오류가 반환됩니다.

<a name="encrypting-other-types"></a>
<!-- ### Encrypting other types -->
### Encrypting other types

<!-- To encrypt a value that isn't a string, such as a struct, use `encrypt`. It encrypts any value that implements `Serialize`, as JSON, and `decrypt` turns it back into your type. This [social login](social-login.md) callback stores the tokens GitHub issues, in a nullable `github_token` column: -->
구조체처럼 문자열이 아닌 값을 암호화하려면 `encrypt`를 사용하세요. `Serialize`를 구현한 모든 값을 JSON으로 암호화하며, `decrypt`는 이를 원래 타입으로 되돌립니다. 다음 [social login](social-login.md) 콜백은 GitHub가 발급한 토큰을 nullable `github_token` 컬럼에 저장합니다.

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
컬럼을 다시 읽을 때 `decrypt`가 반환할 타입을 지정하세요.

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
설정 페이지에서 입력받은 외부 API 토큰처럼 모델에 민감한 값을 저장할 때는 필드를 `Encrypted<String>`으로 선언하세요. Laravel은 생성과 수정 시 값을 자동으로 암호화하고 모델을 로드할 때 복호화하므로, 애플리케이션 코드는 평문을 다루고 데이터베이스에는 암호문만 저장됩니다.

<!-- Ciphertext is longer than the value it encrypts, and its length varies, so give the column a `text` type in its migration, such as `table.text("github_token").nullable()`. Then declare the field on the model: -->
암호문은 원래 값보다 길고 길이가 일정하지 않으므로, 마이그레이션에서 `table.text("github_token").nullable()`처럼 컬럼에 `text` 타입을 지정하세요. 그다음 모델에 필드를 선언합니다.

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
[password hash](hashing.md)와 마찬가지로 암호화된 값은 기본적으로 직렬화된 응답에서 제외됩니다. `Encrypted<T>`는 `Debug` 출력을 `Encrypted([redacted])`로 가리고 `Serialize`를 구현하지 않으므로, 필드에 `#[serde(skip)]`을 지정하지 않으면 모델이 컴파일되지 않습니다. 응답에 평문 값이 명시적으로 필요한 경우 직접 전달하세요.

<!-- A create or update accepts the plain value. For example, this handler stores an API token submitted from a settings form: -->
생성이나 수정 시에는 평문 값을 받습니다. 예를 들어 다음 핸들러는 설정 폼에서 제출한 API 토큰을 저장합니다.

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
로드한 모델은 복호화된 값을 보관합니다. `Encrypted<String>`은 `String`과 `&str`로 역참조되고 `AsRef<str>`를 구현하므로, `&str` 또는 `impl AsRef<str>`를 받는 함수에 바로 전달할 수 있습니다.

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
로드할 때는 현재 키로 복호화를 시도한 뒤 `APP_PREVIOUS_KEYS`의 각 키를 시도합니다. 더 이상 보유하지 않은 키로 암호화한 값처럼 어떤 키로도 복호화할 수 없다면, 컬럼 이름을 포함하는 오류와 함께 쿼리가 실패합니다.

<a name="encrypted-lists-and-structs"></a>
<!-- ### Lists and structs -->
### Lists and structs

<!-- To encrypt a list or a map, declare the field as `Encrypted<Vec<T>>`, `Encrypted<HashMap<K, V>>`, or `Encrypted<serde_json::Value>`, and Laravel encrypts its JSON. For example, your `User` model might store a list of emergency phone numbers: -->
리스트나 맵을 암호화하려면 필드를 `Encrypted<Vec<T>>`, `Encrypted<HashMap<K, V>>` 또는 `Encrypted<serde_json::Value>`로 선언합니다. 그러면 Laravel이 해당 JSON을 암호화합니다. 예를 들어 `User` 모델에 비상 전화번호 목록을 저장할 수 있습니다:

```rust
use laravel::crypt::Encrypted;

#[serde(skip)]
pub emergency_numbers: Option<Encrypted<Vec<String>>>,
```

<!-- Pass the plain list to `create!` or `update!`, as in `update!(user { emergency_numbers: numbers })`. When you load the user, you may count the numbers with `user.emergency_numbers.as_ref().map(|numbers| numbers.len())`. -->
`update!(user { emergency_numbers: numbers })`처럼 암호화하지 않은 리스트를 `create!` 또는 `update!`에 전달합니다. 사용자를 불러온 후에는 `user.emergency_numbers.as_ref().map(|numbers| numbers.len())`로 전화번호 개수를 셀 수 있습니다.

<!-- To encrypt a struct of your own, derive [`db::Json`](database.md#json-collections-and-identifiers) on it, as you would for a JSON column. Here, a project stores the URL and signing secret of a webhook it calls after each deployment: -->
직접 정의한 구조체를 암호화하려면 JSON 컬럼과 마찬가지로 [`db::Json`](database.md#json-collections-and-identifiers)을 파생하세요. 다음 예제에서 프로젝트는 배포 후 호출하는 웹훅의 URL과 서명 비밀값을 저장합니다.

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
[social login](social-login.md)의 `Token` 타입도 `Encrypted<Token>` 안에서 OAuth 토큰을 저장하는 데 사용할 수 있습니다. `Encrypted<String>`은 원시 문자열을 암호화하고, 다른 타입은 먼저 JSON으로 직렬화합니다.

<a name="querying-encrypted-columns"></a>
<!-- ### Querying encrypted columns -->
### Querying encrypted columns

<!-- Because encrypting the same value twice produces different ciphertexts, databases cannot filter directly by an encrypted value. As a result, typed columns like `User::github_token` do not expose value comparison methods (`User::github_token.eq(token)` will not compile), though `is_null()` still works on `Option` columns. When you need to look up a record by a secret such as an API key, store a one-way [hash](hashing.md) alongside it in a separate indexed column and query that column instead. -->
같은 값을 두 번 암호화해도 서로 다른 암호문이 생성되므로 데이터베이스는 암호화된 값으로 직접 필터링할 수 없습니다. 따라서 `User::github_token` 같은 타입이 지정된 컬럼에는 값 비교 메서드가 없습니다. `User::github_token.eq(token)`은 컴파일되지 않지만, `Option` 컬럼에서는 `is_null()`이 계속 작동합니다. API 키 같은 비밀값으로 레코드를 찾아야 한다면 별도의 인덱스 컬럼에 단방향 [hash](hashing.md)를 함께 저장하고 그 컬럼을 조회하세요.

<a name="re-encrypting-columns"></a>
<!-- ### Re-encrypting columns with a new key -->
### Re-encrypting columns with a new key

<!-- After [rotating your encryption key](#gracefully-rotating-encryption-keys), existing database rows remain encrypted under the old key until rewritten. Assigning the column in an update re-encrypts it with the current key, whereas omitting it from the update skips writing. Check `uses_previous_key()` to identify rows that still need re-encryption before removing the old key from `APP_PREVIOUS_KEYS`: -->
암호화 키를 교체한([rotating your encryption key](#gracefully-rotating-encryption-keys)) 후에도 기존 데이터베이스 행은 다시 쓰기 전까지 이전 키로 암호화된 상태로 유지됩니다. 업데이트할 때 컬럼에 값을 할당하면 현재 키로 다시 암호화되지만, 업데이트에서 해당 컬럼을 생략하면 쓰기를 건너뜁니다. `APP_PREVIOUS_KEYS`에서 이전 키를 제거하기 전에 `uses_previous_key()`을 확인하여 아직 다시 암호화해야 하는 행을 식별합니다:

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
