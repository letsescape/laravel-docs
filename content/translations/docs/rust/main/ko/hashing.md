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
`laravel::hash` 모듈은 bcrypt로 사용자의 비밀번호를 해싱합니다. Bcrypt는 해싱에 걸리는 시간을 조정할 수 있고 하드웨어가 빨라질수록 그 시간을 늘릴 수 있으므로 비밀번호에 적합한 선택입니다. 비밀번호를 해싱할 때는 느린 것이 좋습니다. 각 추측에 걸리는 시간이 길수록 공격자가 탈취한 해시를 알아내는 데 필요한 시간도 길어집니다.

<!-- Most applications rarely call the module directly. [Authentication](authentication.md) checks passwords when users log in and hashes them when users change them, and [`create!` and `update!`](models.md#creating-models) hash a password that fills a `PasswordHash` column. You'll call `hash::make` when you need a hash outside a model write. -->
대부분의 애플리케이션에서는 이 모듈을 직접 호출하는 경우가 드뭅니다. [Authentication](authentication.md)은 사용자가 로그인할 때 비밀번호를 확인하고 사용자가 비밀번호를 변경할 때 해싱하며, [`create!` and `update!`](models.md#creating-models)는 `PasswordHash` 열에 들어갈 비밀번호를 해싱합니다. 모델 쓰기 작업 외부에서 해시가 필요할 때는 `hash::make`를 호출합니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- `BCRYPT_ROUNDS` sets bcrypt's work factor. Each extra round doubles the time a hash takes. The default of `12` is fine for most applications: -->
`BCRYPT_ROUNDS`는 bcrypt의 작업 계수를 설정합니다. 라운드가 하나 추가될 때마다 해싱에 걸리는 시간이 두 배로 늘어납니다. 기본값인 `12`는 대부분의 애플리케이션에 적합합니다:

```ini
BCRYPT_ROUNDS=12
```

<!-- Tests that use [`for_testing`](testing.md#configuring-your-tests), as the skeleton's do, hash with fewer rounds to stay fast. -->
스켈레톤의 테스트처럼 [`for_testing`](testing.md#configuring-your-tests)를 사용하는 테스트는 빠른 속도를 유지하기 위해 더 적은 라운드로 해싱합니다.

<a name="basic-usage"></a>
<!-- ## Basic usage -->
## Basic usage

<a name="hashing-passwords"></a>
<!-- ### Hashing passwords -->
### Hashing passwords

<!-- You may hash a password by calling `make`. It returns a [`PasswordHash`](#storing-hashes) to store in your users table. This sign-up handler hashes the password from its form and creates the user: -->
`make`를 호출하여 비밀번호를 해싱할 수 있습니다. 이 함수는 사용자 테이블에 저장할 [`PasswordHash`](#storing-hashes)를 반환합니다. 다음 회원 가입 핸들러는 폼의 비밀번호를 해싱하고 사용자를 생성합니다:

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
모델 쓰기 작업이 해싱을 대신 수행하므로, 핸들러에서 `make`를 생략하고 대신 `password: &form.password`를 `create!`에 전달할 수 있습니다. 모델이 아닌 다른 곳에 저장하는 경우처럼 해시가 먼저 필요할 때는 `make`를 직접 호출하세요.

<a name="password-length"></a>
<!-- #### Password fields -->
#### Password fields

<!-- Declare password fields in your forms as `Password` rather than `String`. Its debug output is `Password([redacted])`, so the plain-text password stays out of your logs. -->
폼의 비밀번호 필드는 `String` 대신 `Password`로 선언하세요. 디버그 출력이 `Password([redacted])`이므로 평문 비밀번호가 로그에 남지 않습니다.

<!-- `Password` also enforces bcrypt's length limit. Bcrypt uses only the first 72 bytes of a password, so `make` refuses a longer one with a `422` error. A `Password` field fails validation instead, with a message on the field that you can show the user. -->
`Password`는 bcrypt의 길이 제한도 적용합니다. Bcrypt는 비밀번호의 처음 72바이트만 사용하므로, `make`는 이보다 긴 비밀번호를 `422` 오류로 거부합니다. `Password` 필드는 대신 유효성 검사에 실패하며, 사용자에게 표시할 수 있는 메시지가 해당 필드에 설정됩니다.

<a name="storing-hashes"></a>
<!-- ### Storing hashes -->
### Storing hashes

<!-- Store a hash in a `PasswordHash` field. [Database queries](database.md) bind and read it as text, and its debug output is `PasswordHash([redacted])`: -->
해시를 `PasswordHash` 필드에 저장하세요. [Database queries](database.md)는 이를 텍스트로 바인딩하고 읽으며, 디버그 출력은 `PasswordHash([redacted])`입니다:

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
`PasswordHash`는 `Serialize`를 구현하지 않으므로 JSON 응답에 실수로 해시가 포함될 수 없습니다. `Serialize`를 파생하는 구조체는 해당 필드에 `#[serde(skip)]`를 지정해야 하며, 그렇지 않으면 컴파일되지 않습니다.

<a name="verifying-that-a-password-matches-a-hash"></a>
<!-- ### Verifying that a password matches a hash -->
### Verifying that a password matches a hash

<!-- `check` verifies that a plain-text password, such as the one from your form, matches the user's stored hash. It returns `false` for a wrong password, and for a hash it can't read: -->
`check`는 폼에서 받은 비밀번호와 같은 평문 비밀번호가 사용자의 저장된 해시와 일치하는지 확인합니다. 비밀번호가 틀리거나 해시를 읽을 수 없으면 `false`를 반환합니다:

```rust
use laravel::hash;

if hash::check(&form.password, &user.password).await {
    // The passwords match...
}
```

<!-- To log a user in, use [`Auth::attempt`](authentication.md#attempting-a-login) instead. It checks the password for you, and takes as long to fail whether or not the account exists. -->
사용자를 로그인시키려면 대신 [`Auth::attempt`](authentication.md#attempting-a-login)를 사용하세요. 비밀번호를 대신 확인해 주며, 계정이 존재하는지 여부와 관계없이 실패하는 데 걸리는 시간이 같습니다.

<a name="determining-if-a-password-needs-to-be-rehashed"></a>
<!-- ### Determining if a password needs to be rehashed -->
### Determining if a password needs to be rehashed

<!-- `needs_rehash` tells you when a hash was made with different rounds from your configuration. Hash the password again right after `check` accepts it, while you still have the plain text: -->
`needs_rehash`는 해시가 현재 설정과 다른 라운드 수로 생성되었는지 알려 줍니다. `check`가 비밀번호를 승인한 직후, 아직 평문이 있을 때 비밀번호를 다시 해싱하세요:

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
`Auth::attempt`가 이 작업을 대신 수행하므로, `BCRYPT_ROUNDS`를 높이면 각 사용자의 해시가 다음 로그인 시 업그레이드됩니다. 새 해시는 사용자를 해당 사용자의 [other devices](authentication.md#changing-a-password)에서도 로그아웃시키므로, 라운드 수를 높이면 각 사용자가 다른 기기에서 한 번씩 로그아웃됩니다.
