<!-- # Two-Factor Authentication -->
# Two-Factor Authentication

- [Introduction](#introduction)
- [Setting up](#setting-up)
- [Challenging users at login](#challenging-users-at-login)
- [Managing two-factor authentication](#managing-two-factor-authentication)
    - [Displaying the QR code](#displaying-the-qr-code)
    - [Confirming setup](#confirming-setup)
    - [Regenerating recovery codes](#regenerating-recovery-codes)
    - [Disabling two-factor authentication](#disabling-two-factor-authentication)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Two-factor authentication adds a second layer of security to your users' accounts. Even if someone learns a user's password, they can't sign in without entering a six-digit code from an authenticator app on the user's phone. If a user loses access to their authenticator app, they may sign in using one of their recovery codes instead. -->
二要素認証は、ユーザーのアカウントにセキュリティの層を追加します。ユーザーのパスワードを知られた場合でも、ユーザーの携帯電話にある認証アプリの6桁のコードを入力しなければ、サインインできません。ユーザーが認証アプリにアクセスできなくなった場合は、代わりにリカバリコードのいずれかを使用してサインインできます。

<!-- Laravel generates the QR code users scan to pair their authenticator app and verifies both time-based and recovery codes. Your application provides a settings page where users manage their authenticator and a challenge page where they enter a code to finish logging in. -->
Laravelは、ユーザーが認証アプリを連携するためにスキャンするQRコードを生成し、時間ベースのコードとリカバリコードの両方を検証します。アプリケーションは、ユーザーが認証アプリを管理する設定ページと、ログインを完了するためのコードを入力するチャレンジページを提供します。

<a name="setting-up"></a>
<!-- ## Setting up -->
## Setting up

<!-- Once you've set up [session authentication](authentication.md), add a nullable text column to your `users` table in a [migration](migrations.md): -->
[session authentication](authentication.md)を設定したら、[migration](migrations.md)で`users`テーブルにnullを許容するテキストカラムを追加します。

```rust
tx.schema()
    .alter("users", |table| {
        table.text("two_factor").nullable();
    })
    .await
```

<!-- Next, add the corresponding field to your `User` model in `src/models/user.rs`. The `Authenticatable` derive recognizes the `two_factor` field by name. This [encrypted column](encryption.md) stores the user's authenticator secret and unused recovery codes, and remains `None` until the user confirms setup: -->
次に、`src/models/user.rs`の`User`モデルに対応するフィールドを追加します。`Authenticatable`のderiveは、`two_factor`フィールドを名前で認識します。この[encrypted column](encryption.md)にはユーザーの認証用シークレットと未使用のリカバリコードが保存され、ユーザーが設定を確認するまで`None`のままです。

```rust
use laravel::auth::{Authenticatable, RememberToken, TwoFactorCredentials};
use laravel::crypt::Encrypted;
use laravel::hash::PasswordHash;
use laravel::model::model;

#[model]
#[derive(Authenticatable)]
pub struct User {
    pub id: u64,
    pub name: String,
    pub email: String,
    #[serde(skip)]
    pub password: PasswordHash,
    #[serde(skip)]
    pub remember_token: Option<RememberToken>,
    #[serde(skip)]
    pub two_factor: Option<Encrypted<TwoFactorCredentials>>,
    // ...
}
```

<!-- To check whether a user has enabled two-factor authentication, call `user.has_two_factor()`. This method returns `false` until the user confirms setup. -->
ユーザーが二要素認証を有効にしているかを確認するには、`user.has_two_factor()`を呼び出します。このメソッドは、ユーザーが設定を確認するまで`false`を返します。

<a name="challenging-users-at-login"></a>
<!-- ## Challenging users at login -->
## Challenging users at login

<!-- Your [login handler](authentication.md#attempting-a-login) stays the same. When a user has enabled two-factor authentication, `attempt` redirects them to your challenge page. The user remains a guest until they enter a valid code. -->
[login handler](authentication.md#attempting-a-login)はそのままです。ユーザーが二要素認証を有効にしている場合、`attempt`はユーザーをチャレンジページにリダイレクトします。ユーザーは有効なコードを入力するまでゲストのままです。

<!-- Calling `login` directly signs the user in immediately. If you sign a user in manually, such as in a [password reset handler](passwords.md#logging-in-after-a-reset), use `auth.login(&user).with_two_factor().await?` to ask for a code when the user has enabled two-factor authentication. -->
`login`を直接呼び出すと、ユーザーはすぐにサインインします。[password reset handler](passwords.md#logging-in-after-a-reset)などでユーザーを手動でサインインさせる場合は、`auth.login(&user).with_two_factor().await?`を使用して、ユーザーが二要素認証を有効にしているときにコードの入力を求めます。

<!-- Add the challenge routes alongside your login routes in `src/routes/web.rs`: -->
`src/routes/web.rs`で、ログインルートと並べてチャレンジルートを追加します。

```rust
use laravel::auth::RedirectIfAuthenticated;

route.middleware(RedirectIfAuthenticated).group(|route| {
    route.get("/two-factor-challenge", two_factor::show_challenge);
    route.post("/two-factor-challenge", two_factor::challenge);
});
```

<!-- Mark the handler that displays the challenge form with `#[laravel::auth::page(two_factor_challenge)]` so Laravel redirects users there after they submit their password. In `src/http/handlers/two_factor.rs`, accept `TwoFactor<User>` as a handler argument and pass the submitted code to `challenge`: -->
パスワードの送信後に Laravel がユーザーをチャレンジフォームへリダイレクトするように、フォームを表示するハンドラに `#[laravel::auth::page(two_factor_challenge)]` を付けます。`src/http/handlers/two_factor.rs` では、ハンドラの引数として `TwoFactor<User>` を受け取り、送信されたコードを `challenge` に渡します。

```rust
use laravel::auth::TwoFactor;
use laravel::hash::Password;
use laravel::inertia::{self, props};
use laravel::prelude::*;

use crate::http::handlers::{auth, dashboard};
use crate::models::User;

#[laravel::auth::page(two_factor_challenge)]
pub async fn show_challenge(
    two_factor: TwoFactor<User>,
) -> laravel::Result<Response> {
    if two_factor.challenged_user().await?.is_none() {
        return Ok(redirect!(auth::show_login).into_response());
    }

    Ok(inertia::render("Auth/TwoFactorChallenge", props! {}).into_response())
}

#[laravel::input]
#[validate(anyone)]
pub struct Challenge {
    #[validate(required)]
    code: Password,
}

pub async fn challenge(
    two_factor: TwoFactor<User>,
    form: Valid<Challenge>,
) -> laravel::Result<Redirect> {
    two_factor.challenge(&form.code).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}
```

<!-- Use a text input on the challenge form so users can enter codes with a leading zero or paste a recovery code, and declare `code` as a [`Password`](hashing.md#password-fields) to keep it out of logs and old input. Each code may only be used once. When the code is valid, Laravel signs the user in and honors the "remember me" option from the login form. -->
先頭がゼロのコードを入力したり、リカバリーコードを貼り付けたりできるように、チャレンジフォームにはテキスト入力を使用します。また、ログや前回の入力に含まれないように、`code` を [`Password`](hashing.md#password-fields) として宣言します。各コードは一度しか使用できません。コードが有効な場合、Laravel はユーザーをログインさせ、ログインフォームの "remember me" オプションを適用します。

<!-- Display validation errors on the `code` field. Laravel limits each account to five code attempts per minute, even if the user starts a new login. After ten minutes, the pending challenge expires and `challenged_user` returns `None`, so make sure your login page displays the session's `status` message to explain why they need to sign in again. -->
バリデーションエラーを `code` フィールドに表示します。Laravel は、ユーザーが新たにログインを開始した場合でも、各アカウントのコード入力を1分間に5回までに制限します。10分後には保留中のチャレンジが期限切れになり、`challenged_user` は `None` を返します。そのため、再ログインが必要な理由を説明するために、ログインページにセッションの `status` メッセージを必ず表示してください。

<!-- When a login request expects JSON, Laravel responds with `{"two_factor": true}` instead of redirecting. The client should then submit the code to your challenge route using the same session. An invalid code returns a `422` response and too many attempts return a `429`, while your challenge handler chooses the success response (for example, returning JSON instead of the redirect shown above). -->
ログインリクエストが JSON を期待する場合、Laravel はリダイレクトせずに `{"two_factor": true}` を返します。その後、クライアントは同じセッションを使用してチャレンジルートにコードを送信する必要があります。無効なコードには `422` レスポンスが返され、試行回数が多すぎる場合には `429` が返されます。一方、成功時のレスポンスはチャレンジハンドラで選択します（たとえば、上記のリダイレクトの代わりに JSON を返します）。

<a name="managing-two-factor-authentication"></a>
<!-- ## Managing two-factor authentication -->
## Managing two-factor authentication

<!-- To let users enable, confirm, or disable two-factor authentication and view their recovery codes, register your security settings routes in `src/routes/web.rs`. Because these routes manage sensitive account settings, you may protect them with [password confirmation](authentication.md#password-confirmation) using the `RequirePassword` middleware: -->
ユーザーが二要素認証を有効化、確認、無効化し、リカバリーコードを表示できるように、セキュリティ設定のルートを `src/routes/web.rs` に登録します。これらのルートは機密性の高いアカウント設定を管理するため、`RequirePassword` ミドルウェアを使用して、[password confirmation](authentication.md#password-confirmation) による保護を適用できます。

```rust
use laravel::auth::RequirePassword;

route.middleware(RequirePassword::default()).group(|route| {
    route.get("/settings/two-factor", two_factor::show);
    route.post("/settings/two-factor", two_factor::enable);
    route.post("/settings/two-factor/confirm", two_factor::confirm);

    route.post(
        "/settings/two-factor/recovery-codes",
        two_factor::regenerate_recovery_codes,
    );

    route.delete("/settings/two-factor", two_factor::disable);
});
```

<!-- The sections below walk through implementing each of these handlers. -->
以下のセクションでは、これらの各ハンドラの実装手順を説明します。

<a name="displaying-the-qr-code"></a>
<!-- ### Displaying the QR code -->
### Displaying the QR code

<!-- When the user chooses to enable two-factor authentication, call `enable` to start setup. Laravel keeps the pending setup in the session, so refreshing the page displays the same QR code. In `src/http/handlers/two_factor.rs`, pass the QR code and manual setup key to your page: -->
ユーザーが二要素認証の有効化を選択したら、`enable` を呼び出してセットアップを開始します。Laravel は保留中のセットアップをセッションに保持するため、ページを更新しても同じ QR コードが表示されます。`src/http/handlers/two_factor.rs` で、QR コードと手動セットアップキーをページに渡します。

```rust
use laravel::auth::TwoFactor;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde_json::json;

use crate::models::User;

pub async fn enable(two_factor: TwoFactor<User>) -> laravel::Result<Redirect> {
    two_factor.enable().await?;

    Ok(Redirect::back())
}

pub async fn show(
    user: Authenticated<User>,
    two_factor: TwoFactor<User>,
) -> laravel::Result<Page> {
    let setup = match two_factor.pending()? {
        Some(setup) => Some(json!({
            "qrCode": setup.qr_code_svg()?,
            "key": setup.secret(),
        })),
        None => None,
    };

    let recovery_codes = user
        .two_factor
        .as_ref()
        .map(|credentials| credentials.recovery_codes());

    Ok(inertia::render("Settings/TwoFactor", props! {
        setup => setup,
        recoveryCodes => recovery_codes,
    }))
}
```

<!-- When `setup` is present, display the SVG and ask the user to scan it with their authenticator app, or enter the setup key manually if they can't scan it. A `null` value for `recoveryCodes` means the user hasn't enabled two-factor authentication yet, while an empty list means they've used all of their recovery codes. -->
`setup` が存在する場合は、SVG を表示し、認証アプリでスキャンするようユーザーに求めます。スキャンできない場合は、セットアップキーを手動で入力するよう求めます。`recoveryCodes` の値が `null` の場合、ユーザーはまだ二要素認証を有効にしていません。一方、空のリストはリカバリーコードをすべて使用したことを意味します。

<!-- With Inertia, enable [history encryption](inertia.md#history-encryption) and clear the history on logout to keep these values out of reach of the browser's back button. -->
Inertiaでは、履歴の暗号化（[history encryption](inertia.md#history-encryption)）を有効にし、ログアウト時に履歴をクリアして、ブラウザの戻るボタンからこれらの値にアクセスできないようにします。

<a name="confirming-setup"></a>
<!-- ### Confirming setup -->
### Confirming setup

<!-- Before requiring a code at login, make sure the user can generate one. Ask them to enter the first code from their app and pass it to `confirm`: -->
ログイン時にコードを必須にする前に、ユーザーがコードを生成できることを確認します。アプリに表示された最初のコードを入力してもらい、`confirm`に渡します。

```rust
use laravel::auth::TwoFactor;
use laravel::hash::Password;
use laravel::prelude::*;

#[laravel::input]
#[validate(authenticated)]
pub struct ConfirmTwoFactor {
    #[validate(required)]
    code: Password,
}

pub async fn confirm(
    two_factor: TwoFactor<User>,
    form: Valid<ConfirmTwoFactor>,
) -> laravel::Result<Redirect> {
    two_factor.confirm(&form.code).await?;

    Ok(Redirect::back())
}
```

<!-- Once the code matches, Laravel enables two-factor authentication and generates eight recovery codes. Because `confirm` redirects back to your settings page, the codes are now available on `user.two_factor` via `recovery_codes()`: -->
コードが一致すると、Laravelは二要素認証を有効にし、8個のリカバリコードを生成します。`confirm`は設定ページにリダイレクトするため、`user.two_factor`から`recovery_codes()`を使ってコードを取得できます。

```rust
if let Some(credentials) = &user.two_factor {
    let codes = credentials.recovery_codes();
    // ...
}
```

<!-- In your UI, you should typically only reveal recovery codes right after the user confirms setup (or when they explicitly choose to view or regenerate them) and ask them to save the codes somewhere they can access without their phone. -->
UIでは通常、ユーザーが設定を確認した直後（または明示的にコードの表示や再生成を選択したとき）にのみリカバリコードを表示し、スマートフォンがなくてもアクセスできる場所に保存するようユーザーに求めます。

<a name="regenerating-recovery-codes"></a>
<!-- ### Regenerating recovery codes -->
### Regenerating recovery codes

<!-- If the user loses their codes or uses the last one, call `regenerate_recovery_codes`. The new codes replace all previous codes immediately: -->
ユーザーがコードを紛失した場合や最後のコードを使用した場合は、`regenerate_recovery_codes`を呼び出します。新しいコードは、以前のすべてのコードに直ちに置き換わります。

```rust
use laravel::auth::TwoFactor;
use laravel::prelude::*;

pub async fn regenerate_recovery_codes(
    two_factor: TwoFactor<User>,
) -> laravel::Result<Redirect> {
    two_factor.regenerate_recovery_codes().await?;

    Ok(Redirect::back())
}
```

<a name="disabling-two-factor-authentication"></a>
<!-- ### Disabling two-factor authentication -->
### Disabling two-factor authentication

<!-- To cancel a pending setup or turn off two-factor authentication, call `disable`. If the user has already confirmed setup, Laravel removes their authenticator secret and remaining recovery codes and signs them out of their other browser sessions: -->
保留中の設定をキャンセルするか、二要素認証を無効にするには、`disable`を呼び出します。ユーザーがすでに設定を確認している場合、Laravelは認証アプリのシークレットと残りのリカバリコードを削除し、他のブラウザセッションからユーザーをサインアウトさせます。

```rust
use laravel::auth::TwoFactor;
use laravel::prelude::*;

pub async fn disable(two_factor: TwoFactor<User>) -> laravel::Result<Redirect> {
    two_factor.disable().await?;

    Ok(Redirect::back())
}
```

<!-- To pair a new phone, the user must first disable two-factor authentication. Calling `enable` while it's already on won't generate a new QR code. When the user [enables it again](#displaying-the-qr-code), ask them to scan the QR code with their new phone and [confirm setup](#confirming-setup). Until they do, their password alone is enough to sign in. -->
新しいスマートフォンをペアリングするには、ユーザーはまず二要素認証を無効にする必要があります。すでに有効な状態で`enable`を呼び出しても、新しいQRコードは生成されません。ユーザーが再度有効にしたら（[enables it again](#displaying-the-qr-code)）、新しいスマートフォンでQRコードをスキャンし、設定を確認するよう求めます（[confirm setup](#confirming-setup)）。それまでは、パスワードだけでサインインできます。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test setup without scanning a QR code, call `two_factor_code` on the response that started setup. It returns the six-digit code the user's authenticator app would display now. Send the response's cookies with the code so Laravel can find the pending setup in the same session: -->
QRコードをスキャンせずに設定をテストするには、設定を開始したレスポンスで`two_factor_code`を呼び出します。ユーザーの認証アプリに現在表示される6桁のコードが返されます。Laravelが同じセッション内の保留中の設定を見つけられるように、レスポンスのCookieをコードとともに送信します。

```rust
use app::models::User;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_can_enable_two_factor(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    let setup = app
        .post("/settings/two-factor")
        .acting_as(&user)
        .password_confirmed()
        .await;

    app.post("/settings/two-factor/confirm")
        .acting_as(&user)
        .with_cookies_from(&setup)
        .form([("code", setup.two_factor_code())])
        .await
        .assert_redirect()
        .assert_valid(&["code"]);

    assert!(User::find_or_fail(user.id).await?.has_two_factor());

    Ok(())
}
```

<!-- If you're testing login, you may skip setup entirely. Create a user with `TwoFactorCredentials::generate()` and submit the code returned by `current_code`: -->
ログインをテストする場合は、セットアップを完全にスキップできます。`TwoFactorCredentials::generate()`を使ってユーザーを作成し、`current_code`が返すコードを送信します:

```rust
use app::models::User;
use laravel::auth::TwoFactorCredentials;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn a_login_requires_both_factors(app: Application) -> laravel::Result<()> {
    let credentials = TwoFactorCredentials::generate()?;

    let user = create!(User::factory() {
        password: "password",
        two_factor: &credentials,
    })
    .await?;

    let response = app
        .post("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await;

    response
        .assert_redirect_to("/two-factor-challenge")
        .assert_guest();

    app.post("/two-factor-challenge")
        .with_cookies_from(&response)
        .form([("code", credentials.current_code())])
        .await
        .assert_authenticated_as(&user);

    Ok(())
}
```
