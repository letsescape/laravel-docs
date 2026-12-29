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
`laravel::hash` 모듈은 bcrypt, Argon2i 또는 Argon2id로 사용자의 비밀번호를 해시합니다. 이 알고리즘은 각 해시를 계산하는 데 걸리는 시간을 조정할 수 있고, 하드웨어가 빨라짐에 따라 그 시간을 늘릴 수 있으므로 비밀번호에 적합합니다. 비밀번호를 해시할 때는 속도가 느릴수록 좋습니다. 추측할 때마다 걸리는 시간이 길수록 공격자가 탈취한 해시를 해독하는 데 더 많은 시간이 필요합니다.

<!-- In most applications, you won't need to call this module directly. [Authentication](authentication.md) verifies and updates password hashes automatically, and [`create!` and `update!`](models.md#creating-models) hash plain passwords assigned to `PasswordHash` columns. Call `hash::make` directly when you need a hash outside a model write. -->
대부분의 애플리케이션에서는 이 모듈을 직접 호출할 필요가 없습니다. [Authentication](authentication.md)은 비밀번호 해시를 자동으로 검증하고 갱신하며, [`create!` and `update!`](models.md#creating-models)는 `PasswordHash` 컬럼에 할당된 일반 비밀번호를 해시합니다. 모델 쓰기 작업 외부에서 해시가 필요할 때 `hash::make`를 직접 호출하세요.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel hashes passwords with the `bcrypt` driver, which is fine for most applications. You may switch to Argon2id or Argon2i with the `HASH_DRIVER` environment variable, setting it to `bcrypt`, `argon2id`, or `argon`: -->
기본적으로 Laravel은 `bcrypt` 드라이버로 비밀번호를 해시하며, 이는 대부분의 애플리케이션에 적합합니다. `HASH_DRIVER` 환경 변수를 `bcrypt`, `argon2id` 또는 `argon`로 설정하여 Argon2id나 Argon2i로 전환할 수 있습니다.

```ini
HASH_DRIVER=argon2id
```

<!-- Tests using [`for_testing`](testing.md#configuring-your-tests) automatically lower both bcrypt and Argon2 cost settings so password hashing stays fast. -->
[`for_testing`](testing.md#configuring-your-tests)을 사용하는 테스트는 비밀번호 해싱 속도를 빠르게 유지하도록 bcrypt와 Argon2의 비용 설정을 모두 자동으로 낮춥니다.

<a name="bcrypt-options"></a>
<!-- ### Bcrypt options -->
### Bcrypt options

<!-- When using the `bcrypt` driver, Laravel hashes passwords with a cost factor of `12`. You may adjust the work factor with `BCRYPT_ROUNDS` (between `4` and `31`), where each increment doubles the hashing time: -->
`bcrypt` 드라이버를 사용할 때 Laravel은 비용 계수 `12`로 비밀번호를 해시합니다. `BCRYPT_ROUNDS`로 작업 계수를 `4`에서 `31` 사이로 조정할 수 있으며, 값이 1 증가할 때마다 해싱 시간이 두 배가 됩니다.

```ini
BCRYPT_ROUNDS=12
```

<a name="argon2-options"></a>
<!-- ### Argon2 options -->
### Argon2 options

<!-- When using the `argon2id` or `argon` driver, you may tune the memory cost (in kibibytes), iteration count, and thread count with environment variables: -->
`argon2id` 또는 `argon` 드라이버를 사용할 때는 환경 변수로 메모리 비용(키비바이트 단위), 반복 횟수, 스레드 수를 조정할 수 있습니다.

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
> 동시에 실행되는 각 Argon2 해시는 실행 중에 `ARGON_MEMORY`키비바이트를 할당합니다. 기본값인 `65536`(64 MiB)에서는 16건의 동시 로그인에 약 1 GiB의 메모리가 사용됩니다. 서버의 메모리 제한이 엄격하다면 `ARGON_MEMORY`를 낮추세요.

<a name="basic-usage"></a>
<!-- ## Basic usage -->
## Basic usage

<a name="hashing-passwords"></a>
<!-- ### Hashing passwords -->
### Hashing passwords

<!-- You may hash a password by calling `make`. It hashes with the configured driver and cost settings, and returns a [`PasswordHash`](#storing-hashes) to store in your users table. This sign-up handler hashes the password from its form and creates the user: -->
`make`를 호출하여 비밀번호를 해시할 수 있습니다. 이 메서드는 설정된 드라이버와 비용 설정으로 해시하고 사용자 테이블에 저장할 [`PasswordHash`](#storing-hashes)를 반환합니다. 다음 가입 핸들러는 폼에서 받은 비밀번호를 해시하고 사용자를 생성합니다.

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
`create!`과 `update!`은 `PasswordHash` 컬럼에 할당할 때 평문 비밀번호를 자동으로 해시하므로, 위 핸들러에서는 `hash::make`을 생략하고 `password: &form.password`를 직접 전달할 수 있습니다. 모델 작업 외부에서 해시가 필요한 경우에는 `hash::make`을 직접 호출하세요.

<a name="password-fields"></a>
<!-- #### Password fields -->
#### Password fields

<!-- Declare password fields in your forms as `Password` rather than `String`. Its debug output is `Password([redacted])`, so the plain-text password stays out of your logs. -->
폼의 비밀번호 필드는 `String` 대신 `Password`로 선언하세요. 디버그 출력이 `Password([redacted])`이므로 평문 비밀번호가 로그에 남지 않습니다.

<!-- When using the `bcrypt` driver, `Password` also enforces bcrypt's length limit. Bcrypt uses only the first 72 bytes of a password, so `make` rejects longer inputs with a `422` error. A `Password` field instead fails validation and attaches an error message to that field for display to the user. Under `argon` and `argon2id`, passwords of any length are accepted. -->
`bcrypt` 드라이버를 사용할 때는 `Password`도 bcrypt의 길이 제한을 적용합니다. Bcrypt는 비밀번호의 처음 72바이트만 사용하므로, `make`는 더 긴 입력을 `422` 오류와 함께 거부합니다. 반면 `Password` 필드는 유효성 검증에 실패하고 사용자에게 표시할 오류 메시지를 해당 필드에 추가합니다. `argon`과 `argon2id`에서는 길이에 관계없이 비밀번호를 허용합니다.

<a name="storing-hashes"></a>
<!-- ### Storing hashes -->
### Storing hashes

<!-- Store a hash in a `PasswordHash` field. [Database queries](database.md) bind and read it as text, and its debug output is `PasswordHash([redacted])`: -->
해시는 `PasswordHash` 필드에 저장하세요. [Database queries](database.md)는 이를 텍스트로 바인딩하고 읽으며, 디버그 출력은 `PasswordHash([redacted])`입니다.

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
`PasswordHash`는 `Serialize`를 구현하지 않으므로 JSON 응답에 해시가 실수로 포함될 수 없습니다. `Serialize`를 파생하는 구조체는 필드에 `#[serde(skip)]`을 지정해야 하며, 그렇지 않으면 컴파일되지 않습니다.

<a name="verifying-that-a-password-matches-a-hash"></a>
<!-- ### Verifying that a password matches a hash -->
### Verifying that a password matches a hash

<!-- The `hash::check` function verifies that a given plain-text password matches a stored hash. It verifies bcrypt, Argon2i, and Argon2id hashes regardless of your current `HASH_DRIVER`, returning `false` if the password does not match or the hash is malformed: -->
`hash::check` 함수는 주어진 평문 비밀번호가 저장된 해시와 일치하는지 확인합니다. 현재 `HASH_DRIVER`와 관계없이 bcrypt, Argon2i, Argon2id 해시를 검증하며, 비밀번호가 일치하지 않거나 해시 형식이 잘못된 경우 `false`를 반환합니다:

```rust
use laravel::hash;

if hash::check(&form.password, &user.password).await {
    // The passwords match...
}
```

<!-- To log a user in, use [`Auth::attempt`](authentication.md#attempting-a-login) instead. It checks the password for you, and takes as long to fail whether or not the account exists. -->
사용자를 로그인시킬 때는 [`Auth::attempt`](authentication.md#attempting-a-login)를 사용하세요. 비밀번호를 대신 확인하며 계정 존재 여부와 관계없이 실패하는 데 같은 시간이 걸립니다.

<a name="determining-if-a-password-needs-to-be-rehashed"></a>
<!-- ### Determining if a password needs to be rehashed -->
### Determining if a password needs to be rehashed

<!-- `needs_rehash` returns `true` when a stored hash uses a different driver or different cost parameters than your current configuration. Rehash the password right after `check` succeeds while you still have the plain text: -->
`needs_rehash`는 저장된 해시가 현재 설정과 다른 드라이버나 비용 파라미터를 사용하는 경우 `true`를 반환합니다. 평문이 아직 남아 있을 때 `check`가 성공한 직후 비밀번호를 다시 해시합니다:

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
`Auth::attempt`가 이 작업을 처리하므로, `HASH_DRIVER`를 변경하거나 비용 설정을 높이면 각 사용자가 다음에 로그인할 때 해당 사용자의 해시가 업그레이드됩니다. 또한 새 해시가 생성되면 사용자가 [other devices](authentication.md#changing-a-password)에서 로그아웃되므로, 해시 설정을 변경하면 각 사용자가 다른 기기에서 한 번씩 로그아웃됩니다.
