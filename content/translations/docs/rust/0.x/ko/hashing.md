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
`laravel::hash` 모듈은 bcrypt로 사용자 비밀번호를 해시합니다. Bcrypt는 해시 계산에 걸리는 시간을 조절하고 하드웨어 성능이 향상되면 그 시간을 늘릴 수 있어 비밀번호에 적합합니다. 비밀번호 해싱은 느릴수록 좋습니다. 한 번 추측하는 데 오래 걸릴수록 공격자가 탈취한 해시를 해독하는 데 필요한 시간도 늘어납니다.

<!-- In most applications, you won't need to call this module directly. [Authentication](authentication.md) verifies and updates password hashes automatically, and [`create!` and `update!`](models.md#creating-models) hash plain passwords assigned to `PasswordHash` columns. Call `hash::make` directly when you need a hash outside a model write. -->
대부분의 애플리케이션에서는 이 모듈을 직접 호출할 필요가 없습니다. [Authentication](authentication.md)은 비밀번호 해시를 자동으로 검증하고 갱신하며, [`create!` and `update!`](models.md#creating-models)는 `PasswordHash` 컬럼에 할당된 일반 비밀번호를 해시합니다. 모델 쓰기 작업 외부에서 해시가 필요할 때 `hash::make`를 직접 호출하세요.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- By default, Laravel hashes passwords with a bcrypt cost factor of `12`. You can adjust the work factor with `BCRYPT_ROUNDS`, where each increment doubles the hashing time: -->
기본적으로 Laravel은 bcrypt 비용 계수 `12`로 비밀번호를 해시합니다. `BCRYPT_ROUNDS`로 작업량을 조절할 수 있으며, 값을 1 늘릴 때마다 해싱 시간이 두 배가 됩니다.

```ini
BCRYPT_ROUNDS=12
```

<!-- Tests using [`for_testing`](testing.md#configuring-your-tests) automatically hash with fewer rounds to stay fast. -->
[`for_testing`](testing.md#configuring-your-tests)을 사용하는 테스트는 빠르게 실행되도록 자동으로 더 적은 라운드로 해시합니다.

<a name="basic-usage"></a>
<!-- ## Basic usage -->
## Basic usage

<a name="hashing-passwords"></a>
<!-- ### Hashing passwords -->
### Hashing passwords

<!-- You may hash a password by calling `make`. It returns a [`PasswordHash`](#storing-hashes) to store in your users table. This sign-up handler hashes the password from its form and creates the user: -->
`make`을 호출하여 비밀번호를 해시할 수 있습니다. 사용자 테이블에 저장할 [`PasswordHash`](#storing-hashes)을 반환합니다. 다음 가입 핸들러는 폼의 비밀번호를 해시하고 사용자를 생성합니다:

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

<!-- `Password` also enforces bcrypt's length limit. Bcrypt uses only the first 72 bytes of a password, so `make` rejects longer inputs with a `422` error. A `Password` field instead fails validation and attaches an error message to that field for display to the user. -->
`Password`는 bcrypt의 길이 제한도 적용합니다. Bcrypt는 비밀번호의 첫 72바이트만 사용하므로 `make`는 더 긴 입력을 `422` 오류로 거부합니다. `Password` 필드는 대신 유효성 검증에 실패하고 사용자에게 표시할 오류 메시지를 해당 필드에 연결합니다.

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

<!-- The `hash::check` function verifies that a given plain-text password matches a stored bcrypt hash, returning `false` if the password does not match or the hash is malformed: -->
`hash::check` 함수는 주어진 평문 비밀번호가 저장된 bcrypt 해시와 일치하는지 검증하며, 비밀번호가 일치하지 않거나 해시 형식이 잘못되었으면 `false`를 반환합니다.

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

<!-- `needs_rehash` returns `true` when a stored hash uses a different cost factor than your current configuration. Rehash the password right after `check` succeeds while you still have the plain text: -->
`needs_rehash`는 저장된 해시의 비용 계수가 현재 설정과 다르면 `true`를 반환합니다. `check`가 성공한 직후 평문을 아직 가지고 있을 때 비밀번호를 다시 해시하세요.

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
`Auth::attempt`가 이 작업을 대신하므로 `BCRYPT_ROUNDS`를 높이면 각 사용자가 다음에 로그인할 때 해시가 갱신됩니다. 새 해시는 사용자의 [other devices](authentication.md#changing-a-password)에서도 로그아웃시키므로, 라운드 수를 높이면 각 사용자는 다른 기기에서 한 번씩 로그아웃됩니다.
