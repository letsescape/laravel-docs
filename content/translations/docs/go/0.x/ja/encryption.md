<!-- # Encryption -->
# Encryption

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Rotating your encryption key](#rotating-your-encryption-key)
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

<!-- Sometimes you need to store a secret that you'll read back later, such as a user's API token for another service. A [hash](hashing.md) won't do, because you can't get the value back from it. The `crypt` package encrypts values with AES-256 and signs each one with a message authentication code (MAC), so a value that someone has changed fails to decrypt. -->
別のサービスで使うユーザーの API トークンなど、後で読み戻す秘密の値を保存することがあります。[hash](hashing.md) から元の値は復元できないため、ハッシュでは対応できません。`crypt` パッケージは AES-256 で値を暗号化し、それぞれにメッセージ認証コード(MAC)で署名します。そのため、誰かが変更した値は復号に失敗します。

<!-- Laravel also uses the encrypter for your [cookies](cookies.md#cookies-and-encryption), including the session cookie, so your application depends on it even if you never call the package yourself. -->
Laravel はセッション Cookie を含む [cookies](cookies.md#cookies-and-encryption) にも暗号化機能を使うため、パッケージを直接呼び出さなくてもアプリケーションはこれに依存します。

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

<!-- By default, Laravel encrypts with `AES-256-CBC`. You may choose `AES-128-CBC`, `AES-128-GCM`, or `AES-256-GCM` with `APP_CIPHER`. Set your cipher before you generate `APP_KEY`, because the AES-128 ciphers take a shorter key. Changing the cipher later makes everything you've encrypted unreadable, even with the old keys listed in `APP_PREVIOUS_KEYS`. -->
Laravel はデフォルトで `AES-256-CBC` を使って暗号化します。`APP_CIPHER` で `AES-128-CBC`、`AES-128-GCM`、`AES-256-GCM` も選べます。AES-128 の暗号は短いキーを使うため、`APP_KEY` を生成する前に暗号方式を設定してください。後で暗号方式を変更すると、`APP_PREVIOUS_KEYS` に古いキーを指定していても、暗号化済みのすべての値が読めなくなります。

<a name="rotating-your-encryption-key"></a>
<!-- ### Rotating your encryption key -->
### Rotating your encryption key

<!-- If you change your application's key, every encrypted cookie becomes unreadable, including the session cookie, so all your users are logged out. Anything else you encrypted with the old key can't be decrypted either. -->
アプリケーションのキーを変更すると、セッション Cookie を含むすべての暗号化 Cookie が読み取れなくなり、全ユーザーがログアウトします。古いキーで暗号化した他の値も復号できなくなります。

<!-- To avoid this, list your old keys in `APP_PREVIOUS_KEYS`, separated by commas, exactly as they were set in `APP_KEY`: -->
これを防ぐには、古いキーを `APP_KEY` に設定していたときの形式のまま、カンマ区切りで `APP_PREVIOUS_KEYS` に登録します。

```ini
APP_KEY=base64:J63qRTDLub5NuZvP+kb8YIorGS6qFYHKVo6u7179stY=
APP_PREVIOUS_KEYS=base64:2nLsGFGzyoae2ax3EF2Lyq/hH6QghBGLIq5uL+Gp8/w=
```

<!-- Laravel always encrypts with the current key. To decrypt, it tries the current key first, then each previous key, so your users stay logged in, and the signed URLs and password reset links you've already sent keep working. -->
Laravel は常に現在のキーで暗号化します。復号時は現在のキーを最初に試し、その後に古いキーを順番に試します。そのため、ユーザーのログイン状態が維持され、すでに送信した署名付き URL とパスワードリセットリンクも引き続き機能します。

<!-- To rotate the key, copy the current `APP_KEY` into `APP_PREVIOUS_KEYS`, then generate a new key. `key:generate` refuses to replace a key that's already set, so pass `--force`: -->
キーをローテーションするには、現在の `APP_KEY` を `APP_PREVIOUS_KEYS` にコピーしてから、新しいキーを生成します。`key:generate` は設定済みのキーの置き換えを拒否するため、`--force` を指定してください。

```shell
laravel key:generate --force
```

<!-- The values in your database stay encrypted with the old key until something writes them again, so keep the old key in `APP_PREVIOUS_KEYS` until you've moved those rows to the new key. To learn how, check out [Re-encrypting columns with a new key](#re-encrypting-columns). -->
データベース内の値は書き直すまで古いキーで暗号化されたままなので、対象の行を新しいキーに移行するまで、古いキーを `APP_PREVIOUS_KEYS` に残してください。方法は [Re-encrypting columns with a new key](#re-encrypting-columns) を参照してください。

<a name="using-the-encrypter"></a>
<!-- ## Using the encrypter -->
## Using the encrypter

<!-- The `crypt` package provides functions for encrypting and decrypting strings and other values yourself. Each function finds your key in the context you pass it, so a handler passes `r`, and a job or a command passes the `ctx` it received. If you'd like Laravel to encrypt and decrypt a model field for you, check out [Encrypting model columns](#encrypting-model-columns). -->
`crypt` パッケージは、文字列やその他の値を自分で暗号化、復号する関数を提供します。各関数は渡されたコンテキストからキーを取得するため、ハンドラーは `r` を、ジョブやコマンドは受け取った `ctx` を渡します。モデルのフィールドの暗号化と復号を Laravel に任せるには、[Encrypting model columns](#encrypting-model-columns) を参照してください。

<a name="encrypting-a-value"></a>
<!-- ### Encrypting a value -->
### Encrypting a value

<!-- You may encrypt a string with `crypt.EncryptString`. Suppose your `users` table has a nullable `github_token` column, held in a `*string` field on your `User` model, and your settings page lets users paste a GitHub token. This handler, on a route for logged-in users, encrypts the GitHub token before storing it: -->
`crypt.EncryptString` で文字列を暗号化できます。`users` テーブルに nullable な `github_token` カラムがあり、`User` モデルの `*string` フィールドで保持し、設定ページでユーザーが GitHub トークンを貼り付けるとします。ログイン済みユーザー向けのルートにあるこのハンドラーは、GitHub トークンを暗号化してから保存します:

```go
package settings

import (
	"go.laravel.com/crypt"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type GitHubToken struct {
	Token string `json:"token"`
}

func (f *GitHubToken) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Token, rule.Required))
}

func StoreGitHubToken(r *web.Request) *web.Response {
	form, err := r.Validate[GitHubToken]()
	if err != nil {
		return web.Fail(err)
	}

	githubToken, err := crypt.EncryptString(r, form.Token)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{"github_token": githubToken}); err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/settings")
}
```

<a name="decrypting-a-value"></a>
<!-- ### Decrypting a value -->
### Decrypting a value

<!-- You may decrypt a value with `crypt.DecryptString`. It returns an error when the value can't be decrypted, such as when someone changed it, or when it was encrypted with a key you no longer have. This handler decrypts the token that the handler above stored, and calls GitHub's API with it through the [HTTP client](http-client.md) to sync the user's repositories: -->
`crypt.DecryptString` で値を復号できます。値が改変された場合や、失ったキーで暗号化されている場合など、復号できなければエラーを返します。このハンドラーは先ほどのハンドラーが保存したトークンを復号し、[HTTP client](http-client.md) を通じてそのトークンで GitHub API を呼び出し、ユーザーのリポジトリを同期します:

```go
import "go.laravel.com/httpclient"

func SyncRepositories(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if user.GitHubToken == nil {
		return web.Redirect("/settings")
	}

	token, err := crypt.DecryptString(r, *user.GitHubToken)
	if err != nil {
		return web.Redirect("/settings").With("status", "Please connect your GitHub account again.")
	}

	if _, err := httpclient.Token(token).Get(r, "https://api.github.com/user/repos"); err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/repositories")
}
```

<!-- When you don't need to handle the failure, pass the error to `web.Fail`, and the request gets a server error instead. -->
失敗を自分で処理する必要がなければ、エラーを `web.Fail` に渡してください。リクエストには代わりにサーバーエラーが返ります。

<a name="encrypting-other-types"></a>
<!-- ### Encrypting other types -->
### Encrypting other types

<!-- To encrypt a value that isn't a string, such as a struct, use `crypt.Encrypt`. It encrypts any value that encodes to JSON, and `crypt.Decrypt` turns it back into your type. This [social login](social-login.md) callback, on a route for logged-in users, stores the token GitHub issues in the same nullable `github_token` column: -->
構造体など文字列以外の値を暗号化するには、`crypt.Encrypt` を使ってください。JSON にエンコードできる値を暗号化し、`crypt.Decrypt` が元の型に戻します。ログイン済みユーザー向けのルートにあるこの [social login](social-login.md) コールバックは、GitHub が発行したトークンを同じ nullable な `github_token` カラムに保存します:

```go
package github

import (
	"go.laravel.com/auth/social"
	"go.laravel.com/crypt"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Callback(r *web.Request) *web.Response {
	profile, err := social.User(r, social.GitHub)
	if err != nil {
		return web.Fail(err)
	}

	githubToken, err := crypt.Encrypt(r, profile.Token)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{"github_token": githubToken}); err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/repositories")
}
```

<!-- When you read the column back, give `crypt.Decrypt` the type you encrypted in brackets: -->
カラムを読み戻すときは、暗号化した型を角括弧で `crypt.Decrypt` に指定してください:

```go
token, err := crypt.Decrypt[social.Token](r, *user.GitHubToken)
if err != nil {
	return web.Fail(err)
}

// Call GitHub with token.Access...
```

<a name="encrypting-model-columns"></a>
<!-- ## Encrypting model columns -->
## Encrypting model columns

<!-- When you store a sensitive value on a [model](models.md), such as a third-party API token entered on a settings page, declare the field as a `crypt.Encrypted[string]`. Laravel encrypts the value whenever a create or an update writes it, and decrypts it whenever a query loads the model, so your code works with the plain value while the database holds only ciphertext. -->
設定ページで入力するサードパーティの API トークンなど、機密性の高い値を [model](models.md) に保存する場合は、フィールドを `crypt.Encrypted[string]` として宣言してください。Laravel は作成や更新で書き込むたびに暗号化し、クエリでモデルを読み込むたびに復号します。コードでは平文を扱い、データベースには暗号文だけを保持できます。

<!-- Ciphertext is longer than the value it encrypts, and its length varies, so give the column a `text` type in its migration, such as `table.Text("github_token").Nullable()`. Then declare the field on the model. A pointer holds a nullable column, so a user without a token has a `nil` field: -->
暗号文は元の値より長くなり、長さも変わるため、マイグレーションでは `table.Text("github_token").Nullable()` のようにカラムを `text` 型にしてください。続いてモデルにフィールドを宣言します。ポインタで nullable なカラムを保持するため、トークンのないユーザーのフィールドは `nil` になります:

```go
// models/user.go
package models

import "go.laravel.com/crypt"

type User struct {
	ID          int64                    `json:"id"`
	Name        string                   `json:"name"`
	GitHubToken *crypt.Encrypted[string] `json:"-" db:"github_token"`
}
```

<!-- The `db` tag names the column, because the field's name in snake case would be `git_hub_token`. -->
フィールド名をスネークケースにすると `git_hub_token` になるため、`db` タグでカラム名を指定します。

<!-- Like a [password hash](hashing.md#storing-hashes), an encrypted value stays off your responses. An `Encrypted` value prints as `Encrypted([redacted])` and refuses to encode as JSON, so a page or a JSON response that includes the model fails with an error until you tag the field `json:"-"`. When a response needs the plain value, pass it yourself. -->
[password hash](hashing.md#storing-hashes) と同様、暗号化された値はレスポンスに含めません。`Encrypted` の値は `Encrypted([redacted])` と表示され、JSON へのエンコードを拒否します。そのため、フィールドに `json:"-"` タグを付けるまで、モデルを含むページや JSON レスポンスはエラーになります。レスポンスに平文が必要なら、自分で渡してください。

<!-- A create or an update takes the plain value. For example, this handler stores an API token submitted from a settings form: -->
作成や更新には平文の値を渡します。たとえば、このハンドラーは設定フォームから送信された API トークンを保存します:

```go
package settings

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type GitHubToken struct {
	Token string `json:"token"`
}

func (f *GitHubToken) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Token, rule.Required))
}

func StoreGitHubToken(r *web.Request) *web.Response {
	form, err := r.Validate[GitHubToken]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{"github_token": form.Token}); err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/settings")
}
```

<!-- To set the field yourself, such as before you call `model.Create`, wrap the plain value with `crypt.NewEncrypted`, as in `user.GitHubToken = new(crypt.NewEncrypted(token))`. -->
`model.Create` を呼ぶ前などにフィールドを自分で設定するには、`user.GitHubToken = new(crypt.NewEncrypted(token))` のように、平文を `crypt.NewEncrypted` で包んでください。

<!-- A loaded model holds the decrypted value in the field's `Value`, so you can pass it to any function that takes a `string`: -->
読み込んだモデルはフィールドの `Value` に復号済みの値を保持するため、`string` を受け取るどの関数にも渡せます:

```go
import "go.laravel.com/httpclient"

func SyncRepositories(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if user.GitHubToken == nil {
		return web.Redirect("/settings")
	}

	_, err := httpclient.Token(user.GitHubToken.Value).
		Get(r, "https://api.github.com/user/repos")
	if err != nil {
		return web.Fail(err)
	}

	// ...

	return web.Redirect("/repositories")
}
```

<!-- Loading decrypts with your current key, then with each key in `APP_PREVIOUS_KEYS`. When no key decrypts a value, such as one you encrypted with a key you no longer have, the query fails with an error that names the column. -->
読み込み時は現在のキーで復号を試し、その後に `APP_PREVIOUS_KEYS` の各キーを試します。失われたキーで暗号化した値など、どのキーでも復号できない場合は、カラム名を含むエラーでクエリが失敗します。

<a name="encrypted-lists-and-structs"></a>
<!-- ### Lists and structs -->
### Lists and structs

<!-- To encrypt a list or a map, declare the field as an `Encrypted` of a slice or a map, such as `crypt.Encrypted[[]string]` or `crypt.Encrypted[map[string]string]`, and Laravel encrypts its JSON. For example, your `User` model might store a list of emergency phone numbers: -->
リストまたはマップを暗号化するには、`crypt.Encrypted[[]string]`や`crypt.Encrypted[map[string]string]`のように、スライスまたはマップの`Encrypted`としてフィールドを宣言します。LaravelがそのJSONを暗号化します。たとえば、`User`モデルに緊急連絡先の電話番号のリストを保存できます。

```go
EmergencyNumbers *crypt.Encrypted[[]string] `json:"-"`
```

<!-- A create or an update takes the plain slice, as in `db.Values{"emergency_numbers": numbers}`, and the loaded field holds it in `Value`, so `len(user.EmergencyNumbers.Value)` counts the numbers. -->
作成または更新時には、`db.Values{"emergency_numbers": numbers}`のように通常のスライスを渡します。読み込まれたフィールドはそのスライスを`Value`に保持するため、`len(user.EmergencyNumbers.Value)`で電話番号の数を取得できます。

<!-- To encrypt a struct of your own, give its fields `json` tags, as you would for a JSON column. Here, a project stores the URL and signing secret of a webhook it calls after each deployment: -->
独自の構造体を暗号化するには、JSON カラムと同じようにフィールドに `json` タグを付けてください。この例では、プロジェクトがデプロイ後に呼び出す Webhook の URL と署名用の秘密値を保存します:

```go
package models

import "go.laravel.com/crypt"

type DeployHook struct {
	URL    string `json:"url"`
	Secret string `json:"secret"`
}

type Project struct {
	ID         int64                        `json:"id"`
	DeployHook *crypt.Encrypted[DeployHook] `json:"-"`
}
```

<!-- An update takes the plain struct: -->
更新には平文の構造体を渡します:

```go
hook := models.DeployHook{URL: url, Secret: secret}

if err := model.Update(r, &project, db.Values{"deploy_hook": hook}); err != nil {
	return web.Fail(err)
}
```

<!-- The [social login](social-login.md) `social.Token` type also works inside a `crypt.Encrypted[social.Token]` for storing OAuth tokens. A `crypt.Encrypted[string]` encrypts the raw string, while other types are encoded as JSON first. -->
[social login](social-login.md) の `social.Token` 型も、`crypt.Encrypted[social.Token]` の中で OAuth トークンの保存に使えます。`crypt.Encrypted[string]` は生の文字列を暗号化し、それ以外の型は先に JSON にエンコードします。

<a name="querying-encrypted-columns"></a>
<!-- ### Querying encrypted columns -->
### Querying encrypted columns

<!-- Because encrypting the same value twice gives two different ciphertexts, the database can't find a row by an encrypted value. A condition such as `Where("github_token", "=", token)` matches no row, though `WhereNull` and `WhereNotNull` still work. When you need to look up a row by a secret, such as an API key a client sends, store a [hash](authentication.md#stateless-authentication) of it in a separate indexed column and query that column instead. -->
同じ値を2回暗号化すると異なる暗号文になるため、データベースは暗号化された値で行を検索できません。`Where("github_token", "=", token)` のような条件はどの行にも一致しませんが、`WhereNull` と `WhereNotNull` は使えます。クライアントが送信する API キーなど、秘密値で行を検索する場合は、その [hash](authentication.md#stateless-authentication) を別のインデックス付きカラムに保存し、そのカラムをクエリしてください。

<a name="re-encrypting-columns"></a>
<!-- ### Re-encrypting columns with a new key -->
### Re-encrypting columns with a new key

<!-- After you [rotate your encryption key](#rotating-your-encryption-key), the values in your database stay encrypted with the old key until something writes them again. `UsesPreviousKey` reports whether a previous key decrypted a field's value. An update skips a column whose value hasn't changed, but it always writes a field that a previous key decrypted, so assigning the same value encrypts it again with the current key. Before you remove the old key from `APP_PREVIOUS_KEYS`, re-encrypt the rows that still need it. For example, this [command](console.md#writing-commands) moves every user's GitHub token to the current key: -->
暗号化キーをローテーション([rotate your encryption key](#rotating-your-encryption-key))した後も、データベース内の値は書き直すまで古いキーで暗号化されたままです。`UsesPreviousKey` は、フィールドの値を以前のキーで復号したかを示します。更新は値の変わらないカラムを省きますが、以前のキーで復号したフィールドは必ず書き込むため、同じ値を代入しても現在のキーで再暗号化します。`APP_PREVIOUS_KEYS` から古いキーを削除する前に、そのキーがまだ必要な行を再暗号化してください。たとえば次の [command](console.md#writing-commands) は、すべてのユーザーの GitHub トークンを現在のキーへ移行します:

```go
package commands

import (
	"context"

	"go.laravel.com/console"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
)

// ReencryptTokens encrypts every user's GitHub token with the current key.
type ReencryptTokens struct{}

func (*ReencryptTokens) Name() string { return "users:reencrypt-tokens" }

func (*ReencryptTokens) Description() string {
	return "Encrypt every user's GitHub token with the current key"
}

func (*ReencryptTokens) Run(ctx context.Context, c *console.Console) error {
	users := model.Query[models.User]().WhereNotNull("github_token")

	for user, err := range users.LazyByID(ctx, 100) {
		if err != nil {
			return err
		}
		if !user.GitHubToken.UsesPreviousKey() {
			continue
		}

		if err := model.Update(ctx, &user, db.Values{
			"github_token": user.GitHubToken.Value,
		}); err != nil {
			return err
		}
	}

	c.Success("Tokens re-encrypted.")

	return nil
}
```

<!-- Add the command to the `All` list in `commands/commands.go`, as the console guide's section on [registering commands](console.md#registering-commands) describes, then run it after you deploy the new key: -->
コンソールガイドの [registering commands](console.md#registering-commands) の説明に従って、`commands/commands.go` の `All` リストにコマンドを追加し、新しいキーをデプロイした後に実行してください:

```shell
laravel users:reencrypt-tokens
```
