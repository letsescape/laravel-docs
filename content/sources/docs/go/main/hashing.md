# Hashing

- [Introduction](#introduction)
- [Configuration](#configuration)
- [Basic usage](#basic-usage)
    - [Hashing passwords](#hashing-passwords)
    - [Storing hashes](#storing-hashes)
    - [Verifying that a password matches a hash](#verifying-that-a-password-matches-a-hash)
    - [Determining if a password needs to be rehashed](#determining-if-a-password-needs-to-be-rehashed)

<a name="introduction"></a>
## Introduction

The `hash` package hashes your users' passwords with bcrypt. Bcrypt is a great choice for passwords because you can tune how long a hash takes, and raise it as hardware gets faster. Slow is good when hashing passwords: the longer each guess takes, the longer an attacker needs to crack a stolen hash.

In most applications, you won't call the `hash` package often. [Authentication](authentication.md) checks passwords when users log in, and hashes them when users change them. You'll hash a password yourself when you create a user, such as in a sign-up handler or a seeder.

<a name="configuration"></a>
## Configuration

By default, Laravel hashes passwords with 12 rounds of bcrypt, which is fine for most applications. You may change the work factor with `BCRYPT_ROUNDS`. Each extra round doubles the time a hash takes:

```ini
BCRYPT_ROUNDS=12
```

Tests that use [`laraveltest.New`](testing.md), as the tests in new applications do, hash with 4 rounds so they stay fast.

<a name="basic-usage"></a>
## Basic usage

<a name="hashing-passwords"></a>
### Hashing passwords

You may hash a password by calling `hash.Make` with the context and the password. It hashes with the rounds that `BCRYPT_ROUNDS` sets, and returns the hash to store in your users table. This sign-up handler hashes the password from its form and creates the user:

```go
package registrations

import (
	"github.com/laravel/go-framework/hash"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type SignUp struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (SignUp) Rules() validation.Rules {
	return validation.Rules{
		"name":     {rule.Required, rule.Max(255)},
		"email":    {rule.Required, rule.Email},
		"password": {rule.Required, rule.Min(8), rule.Max(72), rule.Confirmed},
	}
}

func Store(r *web.Request) *web.Response {
	var form SignUp
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	hashed, err := hash.Make(r, form.Password)
	if err != nil {
		return web.Fail(err)
	}

	user := models.User{Name: form.Name, Email: form.Email, Password: hashed}
	if err := model.Create(r, &user); err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/login")
}
```

A handler passes `r`. A [seeder](seeding.md), a [command](console.md), or a [queued job](queues.md) passes the `ctx` it received: `hash.Make(ctx, "password")`.

<a name="password-length"></a>
#### Password length

Bcrypt uses only the first 72 bytes of a password, so `Make` refuses a longer one with `hash.ErrTooLong`, which responds with a `422`. Give your password fields `rule.Max(72)`, as the sign-up form above does. A long password then fails validation instead, and the user sees an error message on the password field.

<a name="storing-hashes"></a>
### Storing hashes

Store the hash in a `string` field of your user model, and tag the field `json:"-"`. The `User` model in new applications already does:

```go
Password string `json:"-"`
```

The `json:"-"` tag keeps the hash out of every page and JSON response that includes the user, so keep it.

<a name="verifying-that-a-password-matches-a-hash"></a>
### Verifying that a password matches a hash

`hash.Check` verifies that a plain-text password, such as the one from your form, matches the user's stored hash. It returns `false` for a wrong password, and for a hash it can't read:

```go
import "github.com/laravel/go-framework/hash"

if hash.Check(form.Password, user.Password) {
	// The passwords match...
}
```

To log a user in, use [`auth.Attempt`](authentication.md#attempting-a-login) instead. It checks the password for you, and takes as long to fail whether or not the account exists.

<a name="determining-if-a-password-needs-to-be-rehashed"></a>
### Determining if a password needs to be rehashed

When you raise `BCRYPT_ROUNDS`, the hashes already in your database keep their old rounds. `hash.NeedsRehash` returns `true` for a hash made with rounds other than your current setting. Hash the password again right after `Check` accepts it, while you still have the plain text:

```go
import (
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/hash"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"
)

if hash.Check(form.Password, user.Password) {
	if hash.NeedsRehash(r, user.Password) {
		hashed, err := hash.Make(r, form.Password)
		if err != nil {
			return web.Fail(err)
		}

		if err := model.Update(r, &user, db.Values{"password": hashed}); err != nil {
			return web.Fail(err)
		}
	}

	// Log the user in...
}
```

`auth.Attempt` does this for you, so after you raise `BCRYPT_ROUNDS`, each user's hash upgrades the next time they log in. A new hash also logs the user out of their [other devices](authentication.md#changing-a-password), so raising the rounds logs each user out of their other devices once.
