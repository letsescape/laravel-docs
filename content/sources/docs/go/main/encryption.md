# Encryption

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
## Introduction

Sometimes you need to store a secret that you'll read back later, such as a user's API token for another service. A hash won't do, because you can't get the value back from it. The `crypt` package encrypts values with AES-256 and signs each one with a message authentication code (MAC), so a value that someone has changed fails to decrypt.

Laravel also uses the encrypter for your [cookies](cookies.md#cookies-and-encryption), including the session cookie, so your application depends on it even if you never call the package yourself.

<a name="configuration"></a>
## Configuration

The encrypter uses the key in the `APP_KEY` variable of your `.env` file. You set it when you [installed](installation.md) your application, by running the `key:generate` command, which writes a secure random key:

```shell
go run . key:generate
```

Keep the key secret. Anyone who has it can read your encrypted values, forge your cookies, and create [signed URLs](urls.md#signed-urls) that your application trusts.

The default cipher, AES-256-CBC, is fine for most applications. You may choose `AES-128-CBC`, `AES-128-GCM`, or `AES-256-GCM` with `APP_CIPHER`. Set it before you generate your key, because the AES-128 ciphers take a shorter key, and changing the cipher later makes everything you've encrypted unreadable.

<a name="rotating-your-encryption-key"></a>
### Rotating your encryption key

If you change your application's key, every encrypted cookie becomes unreadable, including the session cookie, so all your visitors lose their sessions. Anything else you encrypted with the old key can't be decrypted either.

To avoid this, list your old keys in `APP_PREVIOUS_KEYS`, separated by commas, exactly as they were set in `APP_KEY`:

```ini
APP_KEY=base64:J63qRTDLub5NuZvP+kb8YIorGS6qFYHKVo6u7179stY=
APP_PREVIOUS_KEYS=base64:2nLsGFGzyoae2ax3EF2Lyq/hH6QghBGLIq5uL+Gp8/w=
```

Laravel always encrypts with the current key. To decrypt, it tries the current key first, then each previous key, so your visitors keep their sessions and the signed URLs you've already sent keep working.

To rotate the key, copy the current `APP_KEY` into `APP_PREVIOUS_KEYS`, then generate a new key. `key:generate` refuses to replace a key that's already set, so pass `--force`:

```shell
go run . key:generate --force
```

Values you stored in your database stay encrypted with the old key until you encrypt them again, so keep a previous key for as long as you have data encrypted with it, or [re-encrypt the data](#re-encrypting-columns) with the new key.

<a name="encrypting-model-columns"></a>
## Encrypting model columns

Most secrets an application stores live in a [model](models.md), such as the API token a user pastes into a settings page. Declare the field as a `crypt.Encrypted[string]`, and Laravel encrypts the value whenever a create or an update writes it, and decrypts it whenever a query reads the model. Your code works with the plain value, and the database holds only ciphertext.

Ciphertext is longer than the value it encrypts, so give the column a `text` type in its migration, such as `table.Text("github_token").Nullable()`. Then declare the field on the model. A pointer holds a nullable column, so a user without a token has a `nil` field:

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

The `db` tag names the column, since the field's name in snake case would be `git_hub_token`.

Like a [password hash](hashing.md#storing-hashes), an encrypted value stays on the server, so tag the field `json:"-"`. An `Encrypted` value refuses to encode as JSON, so a page or a JSON response that includes the model fails with an error until you add the tag.

A create or an update takes the plain value. For example, this handler stores the GitHub token that the logged-in user pastes into a settings form:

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

A loaded model holds the decrypted value in the field's `Value`. This handler reads the user's GitHub token and calls GitHub's API with it through the [HTTP client](http-client.md):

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

To set the field yourself, such as before `model.Create`, assign an `Encrypted` that holds the plain value, as in `user.GitHubToken = &crypt.Encrypted[string]{Value: token}`. Queries that you write with `db.Table` or raw SQL also encrypt an `Encrypted` when they write it, and decrypt it when they scan it.

When no key decrypts a value, such as one you encrypted with a key you no longer have, the query fails with an error that names the column.

<a name="encrypted-lists-and-structs"></a>
### Lists and structs

An `Encrypted` of any other type, such as a slice, a map, or a struct of your own, encrypts its JSON. This field holds a user's two-factor recovery codes:

```go
RecoveryCodes *crypt.Encrypted[[]string] `json:"-"`
```

A create or an update takes the plain slice, as in `db.Values{"recovery_codes": codes}`, and `len(user.RecoveryCodes.Value)` counts the codes the user has left.

<a name="querying-encrypted-columns"></a>
### Querying encrypted columns

The database can't find a row by an encrypted value, because each encryption of the same value gives a different ciphertext. A condition such as `Where("github_token", "=", token)` matches no row. `WhereNull` and `WhereNotNull` still work. When you need to look a row up by a secret, such as an API key a client sends, store a [hash](authentication.md#authenticating-requests-without-a-session) of it in another column and query that.

<a name="re-encrypting-columns"></a>
### Re-encrypting columns with a new key

After you [rotate your key](#rotating-your-encryption-key), the values in your database stay encrypted with the old key until something writes them again. `UsesPreviousKey` reports the values that a previous key decrypted, and every write encrypts with the current key. A [command](console.md)'s `Run` method may move every token to the new key before you remove the old one from `APP_PREVIOUS_KEYS`:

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
## Using the encrypter

Not every secret lives in a model. For example, you may want to put a value in a link that you send to someone, and read it back when they open the link. For a model column, use an [`Encrypted` field](#encrypting-model-columns). For anything else, use the `crypt` package's functions. They find your key in the context, so a handler passes `r`, and a job or a command passes the `ctx` it received.

<a name="encrypting-a-value"></a>
### Encrypting a value

You may encrypt a string with `crypt.EncryptString`. For example, say your application invites people to a team by email, and you'd like the invitation link to carry the invitee's address without showing it. This handler encrypts the address into the link:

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

`EncryptString` fails only when the application has no valid `APP_KEY`, and its error tells whoever reads the log to run `key:generate`.

<a name="decrypting-a-value"></a>
### Decrypting a value

`crypt.DecryptString` returns the original string. It fails when the value isn't one your application encrypted, when someone has changed it, or when it was encrypted with a key that is no longer in `APP_KEY` or `APP_PREVIOUS_KEYS`. A value that a visitor sent may be anything, so treat a failure as bad input and answer with a client error:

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

A value from your own database that doesn't decrypt is a server error instead, because either the data is damaged or a key is missing, so pass that error to `web.Fail`.

For a link that only needs to prove it came from you, a [signed URL](urls.md#signed-urls) is usually the better tool. It doesn't hide what the link says, but it can expire.

<a name="encrypting-other-types"></a>
### Encrypting other types

Sometimes a link needs to carry more than one value, such as the invitee's address and the role they'll have on the team. To encrypt any value that encodes to JSON, such as a struct, use `crypt.Encrypt`:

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

To read the value back, pass `crypt.Decrypt` a pointer to the same type:

```go
import "net/http"

var invitation Invitation
if err := crypt.Decrypt(r, r.Query("invitation"), &invitation); err != nil {
	return web.Abortf(http.StatusForbidden, "This invitation is not valid.")
}
```

<a name="testing"></a>
## Testing

An application built with [`laraveltest.New`](testing.md#configuring-your-tests) has a new random key, so tests encrypt and decrypt without a `.env` file. Test the behavior your visitors see: store a value through one route, then check that another route reads it back.

To check that a column is stored encrypted, read it with SQL of your own, which scans the ciphertext into a `string`, then decrypt it with the key of the application under test, which `client.Context()` carries. This test posts to the `StoreGitHubToken` handler from [Encrypting model columns](#encrypting-model-columns), at a route such as `POST /settings/github-token`:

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
