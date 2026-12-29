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
## Introduction

The `hash` package hashes your users' passwords with bcrypt, Argon2i, or Argon2id. These algorithms are a great choice for passwords because you can tune how much work each hash takes, and raise it as hardware gets faster. Slow is good when hashing passwords: the longer each guess takes, the longer an attacker needs to crack a stolen hash.

In most applications, you won't need to call the `hash` package often. [Authentication](authentication.md) checks password hashes when users log in, upgrades them automatically, and hashes new passwords when users change them. Call `hash.Make` yourself when you create a user, such as in a sign-up handler or a seeder.

<a name="configuration"></a>
## Configuration

By default, Laravel hashes passwords with the `bcrypt` driver, which is fine for most applications. You may switch to Argon2id or Argon2i with the `HASH_DRIVER` environment variable, setting it to `bcrypt`, `argon2id`, or `argon`:

```ini
HASH_DRIVER=argon2id
```

Tests that use [`laraveltest.New`](testing.md#configuring-your-tests), as the tests in new applications do, automatically lower both bcrypt and Argon2 cost settings so password hashing stays fast.

<a name="bcrypt-options"></a>
### Bcrypt options

When using the `bcrypt` driver, Laravel hashes passwords with 12 rounds by default. You may change the work factor with `BCRYPT_ROUNDS` (between `4` and `31`). Each extra round doubles the time a hash takes:

```ini
BCRYPT_ROUNDS=12
```

<a name="argon2-options"></a>
### Argon2 options

When using the `argon2id` or `argon` driver, you may tune the memory cost (in kibibytes), iteration count, and thread count with environment variables:

```ini
HASH_DRIVER=argon2id
ARGON_MEMORY=65536
ARGON_TIME=4
ARGON_THREADS=1
```

> [!NOTE]
> Each concurrent Argon2 hash allocates `ARGON_MEMORY` kibibytes while it runs. At the default of `65536` (64 MiB), 16 simultaneous logins use about 1 GiB of memory. Lower `ARGON_MEMORY` if your server runs with tight memory limits.

<a name="basic-usage"></a>
## Basic usage

<a name="hashing-passwords"></a>
### Hashing passwords

You may hash a password by calling `hash.Make` with the context and the password. It hashes with the configured driver and cost settings, and returns the hash to store in your users table. This sign-up handler hashes the password from its form and creates the user:

```go
package registrations

import (
	"go.laravel.com/hash"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type SignUp struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (f *SignUp) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Email, rule.Required, rule.Email),
		rule.Field(&f.Password, rule.Required, rule.Min(8), hash.Password, rule.Confirmed),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[SignUp]()
	if err != nil {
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

Bcrypt uses only the first 72 bytes of a password, so `Make` refuses a longer one with `hash.ErrTooLong` when using the `bcrypt` driver, which responds with a `422` error page rather than sending the user back to the form. Give your password fields the `hash.Password` rule, as the sign-up form above does. Under `bcrypt`, a long password then fails validation instead, and the user sees "The password field must not be greater than 72 bytes." on the password field. Under `argon` and `argon2id`, `hash.Password` accepts passwords of any length.

`rule.Max(72)` isn't enough for bcrypt, because it counts characters, and a character outside ASCII takes more than one byte. For example, a passphrase of 25 Japanese characters passes `rule.Max(72)`, but it takes 75 bytes.

<a name="storing-hashes"></a>
### Storing hashes

Store a hash in a `string` field of your user model, and tag the field `json:"-"`. The `User` model in new applications, in `models/user.go`, already does. Here it is with its other fields left out:

```go
package models

type User struct {
	ID       int64  `json:"id"`
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"-"`
}
```

The `json:"-"` tag keeps the hash out of every Inertia page and JSON response that includes the user. Without it, those responses would send the user's password hash to the browser, so keep the tag on any field that holds a hash.

<a name="verifying-that-a-password-matches-a-hash"></a>
### Verifying that a password matches a hash

`hash.Check` verifies that a plain-text password, such as the one from your form, matches the user's stored hash. It verifies bcrypt, Argon2i, and Argon2id hashes regardless of your current `HASH_DRIVER`, and returns `false` for a wrong password or a hash it can't read:

```go
import "go.laravel.com/hash"

if hash.Check(form.Password, user.Password) {
	// The passwords match...
}
```

To log a user in, use [`auth.Attempt`](authentication.md#attempting-a-login) instead. It checks the password for you, and takes as long to fail whether or not the account exists.

<a name="determining-if-a-password-needs-to-be-rehashed"></a>
### Determining if a password needs to be rehashed

When you switch `HASH_DRIVER` or change cost settings such as `BCRYPT_ROUNDS` or `ARGON_MEMORY`, the hashes already in your database keep their old algorithm and parameters. `hash.NeedsRehash` returns `true` for a hash that doesn't match your current configuration. Hash the password again right after `Check` accepts it, while you still have the plain text:

```go
import (
	"go.laravel.com/db"
	"go.laravel.com/hash"
	"go.laravel.com/model"
	"go.laravel.com/web"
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

`auth.Attempt` does this for you, so after you change `HASH_DRIVER` or raise your cost settings, each user's hash upgrades the next time they log in. A new hash also logs the user out of their [other devices](authentication.md#changing-a-password), so changing your hashing configuration logs each user out of their other devices once.
