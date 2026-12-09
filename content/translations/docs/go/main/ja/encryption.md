<!-- # Encryption -->
# Encryption

<!--
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Rotating your encryption key](#rotating-your-encryption-key)
- [Encrypting model columns](#encrypting-model-columns)
    - [Lists and structs](#encrypted-lists-and-structs)
    - [Querying encrypted columns](#querying-encrypted-columns)
    - [Re-encrypting columns with a new key](#re-encrypting-columns)
- [Using the encrypter](#using-the-encrypter)
    - [Encrypting a value](#encrypting-a-value)
    - [Decrypting a value](#decrypting-a-value)
    - [Encrypting other types](#encrypting-other-types)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Rotating your encryption key](#rotating-your-encryption-key)
- [Encrypting model columns](#encrypting-model-columns)
    - [Lists and structs](#encrypted-lists-and-structs)
    - [Querying encrypted columns](#querying-encrypted-columns)
    - [Re-encrypting columns with a new key](#re-encrypting-columns)
- [Using the encrypter](#using-the-encrypter)
    - [Encrypting a value](#encrypting-a-value)
    - [Decrypting a value](#decrypting-a-value)
    - [Encrypting other types](#encrypting-other-types)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Sometimes you need to store a secret that you'll read back later, such as a user's API token for another service. A hash won't do, because you can't get the value back from it. The `crypt` package encrypts values with AES-256 and signs each one with a message authentication code (MAC), so a value that someone has changed fails to decrypt. -->
別のサービスで使うユーザーのAPIトークンなど、後で読み出す秘密情報を保存する必要がある場合があります。ハッシュからは元の値を取り出せないため、ハッシュでは対応できません。`crypt`パッケージはAES-256で値を暗号化し、それぞれにメッセージ認証コード（MAC）で署名するため、誰かが変更した値は復号できません。

<!-- Laravel also uses the encrypter for your [cookies](cookies.md#cookies-and-encryption), including the session cookie, so your application depends on it even if you never call the package yourself. -->
LaravelはセッションCookieを含む[cookies](cookies.md#cookies-and-encryption)にも暗号化機能を使用するため、自分でこのパッケージを呼び出すことがなくても、アプリケーションはこの機能に依存しています。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The encrypter uses the key in the `APP_KEY` variable of your `.env` file. You set it when you [installed](installation.md) your application, by running the `key:generate` command, which writes a secure random key: -->
暗号化機能は、`.env`ファイルの`APP_KEY`変数に設定されたキーを使用します。このキーは、アプリケーションを[installed](installation.md)する際に、`key:generate`コマンドを実行して設定します。このコマンドは、安全なランダムキーを書き込みます:

```shell
go run . key:generate
```

<!-- Keep the key secret. Anyone who has it can read your encrypted values, forge your cookies, and create [signed URLs](urls.md#signed-urls) that your application trusts. -->
キーは秘密にしておいてください。キーを持つ人は誰でも、暗号化された値を読み取り、Cookieを偽造し、アプリケーションが信頼する[signed URLs](urls.md#signed-urls)を作成できます。

<!-- The default cipher, AES-256-CBC, is fine for most applications. You may choose `AES-128-CBC`, `AES-128-GCM`, or `AES-256-GCM` with `APP_CIPHER`. Set it before you generate your key, because the AES-128 ciphers take a shorter key, and changing the cipher later makes everything you've encrypted unreadable. -->
デフォルトの暗号方式であるAES-256-CBCは、ほとんどのアプリケーションに適しています。`APP_CIPHER`で`AES-128-CBC`、`AES-128-GCM`、または`AES-256-GCM`を選択できます。AES-128の暗号方式では短いキーを使用し、後から暗号方式を変更すると暗号化したものすべてが読み取れなくなるため、キーを生成する前に設定してください。

<a name="rotating-your-encryption-key"></a>
<!-- ### Rotating your encryption key -->
### Rotating your encryption key

<!-- If you change your application's key, every encrypted cookie becomes unreadable, including the session cookie, so all your visitors lose their sessions. Anything else you encrypted with the old key can't be decrypted either. -->
アプリケーションのキーを変更すると、セッションCookieを含むすべての暗号化されたCookieが読み取れなくなるため、すべての訪問者のセッションが失われます。古いキーで暗号化したほかのものも復号できなくなります。

<!-- To avoid this, list your old keys in `APP_PREVIOUS_KEYS`, separated by commas, exactly as they were set in `APP_KEY`: -->
これを避けるには、古いキーを`APP_KEY`に設定されていたとおりの形式で、カンマで区切って`APP_PREVIOUS_KEYS`に列挙してください:

```ini
APP_KEY=base64:J63qRTDLub5NuZvP+kb8YIorGS6qFYHKVo6u7179stY=
APP_PREVIOUS_KEYS=base64:2nLsGFGzyoae2ax3EF2Lyq/hH6QghBGLIq5uL+Gp8/w=
```

<!-- Laravel always encrypts with the current key. To decrypt, it tries the current key first, then each previous key, so your visitors keep their sessions and the signed URLs you've already sent keep working. -->
Laravel は常に現在のキーで暗号化します。復号時には、まず現在のキーを試し、次に以前のキーをそれぞれ試すため、訪問者のセッションは維持され、すでに送信した署名付き URL も引き続き機能します。

<!-- To rotate the key, copy the current `APP_KEY` into `APP_PREVIOUS_KEYS`, then generate a new key. `key:generate` refuses to replace a key that's already set, so pass `--force`: -->
キーをローテーションするには、現在の `APP_KEY` を `APP_PREVIOUS_KEYS` にコピーしてから、新しいキーを生成します。`key:generate` はすでに設定されているキーの置き換えを拒否するため、`--force` を指定してください：

```shell
go run . key:generate --force
```

<!-- Values you stored in your database stay encrypted with the old key until you encrypt them again, so keep a previous key for as long as you have data encrypted with it, or [re-encrypt the data](#re-encrypting-columns) with the new key. -->
データベースに保存した値は、再び暗号化するまで古いキーで暗号化されたままなので、そのキーで暗号化されたデータがある限り以前のキーを保持するか、新しいキーで [re-encrypt the data](#re-encrypting-columns) してください。

<a name="encrypting-model-columns"></a>
<!-- ## Encrypting model columns -->
## Encrypting model columns

<!-- Most secrets an application stores live in a [model](models.md), such as the API token a user pastes into a settings page. Declare the field as a `crypt.Encrypted[string]`, and Laravel encrypts the value whenever a create or an update writes it, and decrypts it whenever a query reads the model. Your code works with the plain value, and the database holds only ciphertext. -->
アプリケーションが保存するシークレットの多くは、ユーザーが設定ページに貼り付ける API トークンなど、[model](models.md) 内に存在します。フィールドを `crypt.Encrypted[string]` として宣言すると、Laravel は作成または更新で値が書き込まれるたびに暗号化し、クエリでモデルが読み取られるたびに復号します。コードでは平文の値を扱い、データベースには暗号文のみが保持されます。

<!-- Ciphertext is longer than the value it encrypts, so give the column a `text` type in its migration, such as `table.Text("github_token").Nullable()`. Then declare the field on the model. A pointer holds a nullable column, so a user without a token has a `nil` field: -->
暗号文は暗号化する値よりも長くなるため、マイグレーションでは `table.Text("github_token").Nullable()` のように、カラムに `text` 型を指定してください。次に、モデルでフィールドを宣言します。NULL を許容するカラムの値はポインタで保持するため、トークンを持たないユーザーのフィールドは `nil` になります：

```go
package models

import (
	"time"

	"github.com/laravel/go-framework/crypt"
)

type User struct {
	ID          int64                    `json:"id"`
	Name        string                   `json:"name"`
	Email       string                   `json:"email"`
	GitHubToken *crypt.Encrypted[string] `json:"-" db:"github_token"`
	CreatedAt   time.Time                `json:"created_at"`
	UpdatedAt   time.Time                `json:"updated_at"`
}
```

<!-- The `db` tag names the column, since the field's name in snake case would be `git_hub_token`. -->
フィールド名をスネークケースにすると `git_hub_token` になるため、`db` タグでカラム名を指定します。

<!-- Like a [password hash](hashing.md#storing-hashes), an encrypted value stays on the server, so tag the field `json:"-"`. An `Encrypted` value refuses to encode as JSON, so a page or a JSON response that includes the model fails with an error until you add the tag. -->
[password hash](hashing.md#storing-hashes) と同様に、暗号化された値はサーバー上に保持するため、フィールドに `json:"-"` タグを付けてください。`Encrypted` 値は JSON へのエンコードを拒否するため、このタグを追加するまで、モデルを含むページや JSON レスポンスはエラーで失敗します。

<!-- A create or an update takes the plain value. For example, this handler stores the GitHub token that the logged-in user pastes into a settings form: -->
作成または更新では平文の値を受け取ります。たとえば、次のハンドラは、ログイン中のユーザーが設定フォームに貼り付けた GitHub トークンを保存します：

```go
package settings

import (
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type GitHubToken struct {
	Token string `json:"token"`
}

func (GitHubToken) Rules() validation.Rules {
	return validation.Rules{"token": {rule.Required}}
}

func StoreGitHubToken(r *web.Request) *web.Response {
	var form GitHubToken
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{"github_token": form.Token}); err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/settings")
}
```

<!-- A loaded model holds the decrypted value in the field's `Value`. This handler reads the user's GitHub token and calls GitHub's API with it through the [HTTP client](http-client.md): -->
読み込まれたモデルは、フィールドの `Value` に復号された値を保持します。このハンドラーはユーザーの GitHub トークンを読み取り、[HTTP client](http-client.md) を通じてそのトークンで GitHub の API を呼び出します。

```go
import "github.com/laravel/go-framework/httpclient"

func Repositories(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if user.GitHubToken == nil {
		return web.Redirect("/settings")
	}

	res, err := httpclient.Token(user.GitHubToken.Value).Get(r, "https://api.github.com/user/repos")
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(res.Text())
}
```

<!-- To set the field yourself, such as before `model.Create`, assign an `Encrypted` that holds the plain value, as in `user.GitHubToken = &crypt.Encrypted[string]{Value: token}`. Queries that you write with `db.Table` or raw SQL also encrypt an `Encrypted` when they write it, and decrypt it when they scan it. -->
`model.Create` の前などにフィールドを自分で設定するには、`user.GitHubToken = &crypt.Encrypted[string]{Value: token}` のように、平文の値を保持する `Encrypted` を代入します。`db.Table` または生の SQL で記述したクエリも、`Encrypted` の書き込み時に暗号化し、スキャン時に復号します。

<!-- When no key decrypts a value, such as one you encrypted with a key you no longer have, the query fails with an error that names the column. -->
すでに手元にないキーで暗号化した値など、どのキーでも値を復号できない場合、クエリはカラム名を示すエラーで失敗します。

<a name="encrypted-lists-and-structs"></a>
<!-- ### Lists and structs -->
### Lists and structs

<!-- An `Encrypted` of any other type, such as a slice, a map, or a struct of your own, encrypts its JSON. This field holds a user's two-factor recovery codes: -->
スライス、マップ、独自の構造体など、それ以外の型の `Encrypted` は、その JSON を暗号化します。このフィールドは、ユーザーの二要素認証のリカバリーコードを保持します。

```go
RecoveryCodes *crypt.Encrypted[[]string] `json:"-"`
```

<!-- A create or an update takes the plain slice, as in `db.Values{"recovery_codes": codes}`, and `len(user.RecoveryCodes.Value)` counts the codes the user has left. -->
作成または更新では、`db.Values{"recovery_codes": codes}` のように平文のスライスを受け取り、`len(user.RecoveryCodes.Value)` はユーザーに残っているコードの数を数えます。

<a name="querying-encrypted-columns"></a>
<!-- ### Querying encrypted columns -->
### Querying encrypted columns

<!-- The database can't find a row by an encrypted value, because each encryption of the same value gives a different ciphertext. A condition such as `Where("github_token", "=", token)` matches no row. `WhereNull` and `WhereNotNull` still work. When you need to look a row up by a secret, such as an API key a client sends, store a [hash](authentication.md#authenticating-requests-without-a-session) of it in another column and query that. -->
同じ値でも暗号化するたびに異なる暗号文になるため、データベースは暗号化された値で行を検索できません。`Where("github_token", "=", token)` のような条件は、どの行にも一致しません。`WhereNull` と `WhereNotNull` は引き続き機能します。クライアントが送信する API キーなどのシークレットで行を検索する必要がある場合は、その [hash](authentication.md#authenticating-requests-without-a-session) を別のカラムに保存し、そのカラムを検索してください。

<a name="re-encrypting-columns"></a>
<!-- ### Re-encrypting columns with a new key -->
### Re-encrypting columns with a new key

<!-- After you [rotate your key](#rotating-your-encryption-key), the values in your database stay encrypted with the old key until something writes them again. `UsesPreviousKey` reports the values that a previous key decrypted, and every write encrypts with the current key. A [command](console.md)'s `Run` method may move every token to the new key before you remove the old one from `APP_PREVIOUS_KEYS`: -->
[rotate your key](#rotating-your-encryption-key) の後も、データベース内の値は再び書き込まれるまで古いキーで暗号化されたままです。`UsesPreviousKey` は以前のキーで復号された値を示し、すべての書き込みでは現在のキーで暗号化されます。[command](console.md) の `Run` メソッドを使えば、`APP_PREVIOUS_KEYS` から古いキーを削除する前に、すべてのトークンを新しいキーに移行できます。

```go
users := model.Query[models.User]().WhereNotNull("github_token")

for user, err := range users.LazyByID(ctx, 100) {
	if err != nil {
		return err
	}
	if !user.GitHubToken.UsesPreviousKey() {
		continue
	}

	if err := model.Update(ctx, &user, db.Values{"github_token": user.GitHubToken}); err != nil {
		return err
	}
}
```

<a name="using-the-encrypter"></a>
<!-- ## Using the encrypter -->
## Using the encrypter

<!-- Not every secret lives in a model. For example, you may want to put a value in a link that you send to someone, and read it back when they open the link. For a model column, use an [`Encrypted` field](#encrypting-model-columns). For anything else, use the `crypt` package's functions. They find your key in the context, so a handler passes `r`, and a job or a command passes the `ctx` it received. -->
すべてのシークレットがモデル内にあるわけではありません。たとえば、誰かに送信するリンクに値を含め、その人がリンクを開いたときに値を読み戻したい場合があります。モデルのカラムには [`Encrypted` field](#encrypting-model-columns) を使用してください。それ以外には、`crypt` パッケージの関数を使用してください。これらの関数はコンテキストからキーを見つけるため、ハンドラーは `r` を渡し、ジョブやコマンドは受け取った `ctx` を渡します。

<a name="encrypting-a-value"></a>
<!-- ### Encrypting a value -->
### Encrypting a value

<!-- You may encrypt a string with `crypt.EncryptString`. For example, say your application invites people to a team by email, and you'd like the invitation link to carry the invitee's address without showing it. This handler encrypts the address into the link: -->
`crypt.EncryptString`で文字列を暗号化できます。たとえば、アプリケーションでメールを使ってチームに人を招待し、招待リンクに招待相手のアドレスを含めつつ、表示はさせたくないとします。このハンドラーはアドレスを暗号化してリンクに含めます。

```go
package invitations

import (
	"net/url"

	"github.com/laravel/go-framework/crypt"
	"github.com/laravel/go-framework/urls"
	"github.com/laravel/go-framework/web"

	"app/store"
)

func Store(r *web.Request) *web.Response {
	email := r.String("email")

	invitation, err := crypt.EncryptString(r, email)
	if err != nil {
		return web.Fail(err)
	}

	link := urls.To(r, "/invitations/accept?"+url.Values{"invitation": {invitation}}.Encode())
	if err := store.SendInvitation(r, email, link); err != nil {
		return web.Fail(err)
	}

	return web.Back().With("status", "Invitation sent.")
}
```

<!-- `EncryptString` fails only when the application has no valid `APP_KEY`, and its error tells whoever reads the log to run `key:generate`. -->
`EncryptString`が失敗するのは、アプリケーションに有効な`APP_KEY`がない場合だけです。そのエラーは、ログを読む人に`key:generate`を実行するよう伝えます。

<a name="decrypting-a-value"></a>
<!-- ### Decrypting a value -->
### Decrypting a value

<!-- `crypt.DecryptString` returns the original string. It fails when the value isn't one your application encrypted, when someone has changed it, or when it was encrypted with a key that is no longer in `APP_KEY` or `APP_PREVIOUS_KEYS`. A value that a visitor sent may be anything, so treat a failure as bad input and answer with a client error: -->
`crypt.DecryptString`は元の文字列を返します。値がアプリケーションで暗号化されたものではない場合、誰かが値を変更した場合、または`APP_KEY`にも`APP_PREVIOUS_KEYS`にも存在しなくなったキーで暗号化された場合に失敗します。訪問者が送信した値には何が入っているかわからないため、失敗は不正な入力として扱い、クライアントエラーを返します。

```go
import "net/http"

func Accept(r *web.Request) *web.Response {
	email, err := crypt.DecryptString(r, r.Query("invitation"))
	if err != nil {
		return web.Abortf(http.StatusForbidden, "This invitation is not valid.")
	}

	r.Session().Put("invitation.email", email)

	return web.Redirect("/register")
}
```

<!-- A value from your own database that doesn't decrypt is a server error instead, because either the data is damaged or a key is missing, so pass that error to `web.Fail`. -->
一方、自分のデータベースの値を復号できない場合は、データが破損しているかキーが欠けているため、サーバーエラーになります。そのエラーは`web.Fail`に渡してください。

<!-- For a link that only needs to prove it came from you, a [signed URL](urls.md#signed-urls) is usually the better tool. It doesn't hide what the link says, but it can expire. -->
自分が発行したことを証明するだけでよいリンクには、通常は[signed URL](urls.md#signed-urls)のほうが適しています。リンクの内容は隠しませんが、有効期限を設定できます。

<a name="encrypting-other-types"></a>
<!-- ### Encrypting other types -->
### Encrypting other types

<!-- Sometimes a link needs to carry more than one value, such as the invitee's address and the role they'll have on the team. To encrypt any value that encodes to JSON, such as a struct, use `crypt.Encrypt`: -->
リンクに、招待相手のアドレスとチームでのロールなど、複数の値を含める必要がある場合もあります。構造体など、JSONにエンコードできる任意の値を暗号化するには、`crypt.Encrypt`を使います。

```go
type Invitation struct {
	Email string `json:"email"`
	Role  string `json:"role"`
}

invitation, err := crypt.Encrypt(r, Invitation{Email: r.String("email"), Role: "editor"})
if err != nil {
	return web.Fail(err)
}
```

<!-- To read the value back, pass `crypt.Decrypt` a pointer to the same type: -->
値を読み戻すには、`crypt.Decrypt`に同じ型へのポインターを渡します。

```go
import "net/http"

var invitation Invitation
if err := crypt.Decrypt(r, r.Query("invitation"), &invitation); err != nil {
	return web.Abortf(http.StatusForbidden, "This invitation is not valid.")
}
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- An application built with [`laraveltest.New`](testing.md#configuring-your-tests) has a new random key, so tests encrypt and decrypt without a `.env` file. Test the behavior your visitors see: store a value through one route, then check that another route reads it back. -->
[`laraveltest.New`](testing.md#configuring-your-tests)で構築されたアプリケーションには新しいランダムなキーがあるため、テストでは`.env`ファイルなしで暗号化と復号を行えます。訪問者が目にする動作をテストしましょう。あるルートを通じて値を保存し、別のルートでその値を読み戻せることを確認します。

<!-- To check that a column is stored encrypted, read it with SQL of your own, which scans the ciphertext into a `string`, then decrypt it with the key of the application under test, which `client.Context()` carries. This test posts to the `StoreGitHubToken` handler from [Encrypting model columns](#encrypting-model-columns), at a route such as `POST /settings/github-token`: -->
カラムが暗号化されて保存されていることを確認するには、独自の SQL で読み取り、暗号文を `string` にスキャンしてから、`client.Context()` が保持するテスト対象アプリケーションのキーで復号します。このテストでは、`POST /settings/github-token` のようなルートで、[Encrypting model columns](#encrypting-model-columns) にある `StoreGitHubToken` ハンドラーに POST リクエストを送信します。

```go
package feature_test

import (
	"net/url"
	"testing"

	"github.com/laravel/go-framework/crypt"
	"github.com/laravel/go-framework/db"

	"app/database/factories"
	"app/tests"
)

func TestTheGitHubTokenIsStoredEncrypted(t *testing.T) {
	client := tests.New(t)
	ctx := client.Context()
	user := client.Create(factories.User)

	client.ActingAs(&user).Post("/settings/github-token", url.Values{"token": {"ghp_secret"}}).AssertRedirect("/settings")

	var stored string
	if err := db.SelectOne(ctx, &stored, "select github_token from users where id = ?", user.ID); err != nil {
		t.Fatal(err)
	}

	token, err := crypt.DecryptString(ctx, stored)
	if err != nil || token != "ghp_secret" || stored == "ghp_secret" {
		t.Errorf("the column holds %q, which decrypts to %q, %v", stored, token, err)
	}
}
```
