# Requests

- [Introduction](#introduction)
- [Typed, validated input](#typed-validated-input)
- [Accessing the request](#accessing-the-request)
- [Request path, host, and method](#request-path-host-and-method)
- [Request headers](#request-headers)
- [Content negotiation](#content-negotiation)
- [Cookies](#cookies)
- [Input](#input)
    - [Retrieving input](#retrieving-input)
    - [Determining if input is present](#determining-if-input-is-present)
    - [Typed input values](#typed-input-values)
    - [Binding input to a struct](#binding-input-to-a-struct)
    - [The raw body and JSON lists](#the-raw-body)
    - [Old input](#old-input)
- [Files](#files)
    - [Retrieving uploaded files](#retrieving-uploaded-files)
    - [File names, types, and extensions](#file-names-types-and-extensions)
    - [Keeping uploaded files](#keeping-uploaded-files)
- [Input in middleware](#input-in-middleware)

<a name="introduction"></a>
## Introduction

Laravel's `web.Request` lets you work with the HTTP request your application is currently handling. Through it, you may read the request's URL, headers, and cookies, as well as the input and files the client submitted. For example, a sign-up form's handler might read the name and email address the user typed, a search page might read its terms from the query string, and an API endpoint might read the JSON its client sent.

You read every kind of input with the same methods, so `r.String("email")` returns the email address whether it arrived in a form, a query string, or a JSON body. For most forms and API endpoints, you won't read fields one at a time. Instead, you may describe the input you expect as a struct and let Laravel validate it.

<a name="typed-validated-input"></a>
## Typed, validated input

To receive a form's input as a type of your own, describe the fields in a struct with `json` tags, give the struct a `Rules` method, and call `r.Validate` in your handler. For example, this handler receives a new user's name and email address:

```go
package users

import (
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type NewUser struct {
	Name  string `json:"name"`
	Email string `json:"email"`
}

func (NewUser) Rules() validation.Rules {
	return validation.Rules{
		"name":  {rule.Required, rule.Max(100)},
		"email": {rule.Required, rule.Email},
	}
}

func Store(r *web.Request) *web.Response {
	var user NewUser
	if err := r.Validate(&user); err != nil {
		return web.Fail(err)
	}

	// Store the user...

	return web.RedirectRoute("users.index")
}
```

When the input passes its rules, `Validate` fills the struct and your handler carries on. Otherwise, pass the error to `web.Fail` as it is. Laravel redirects a browser back to the form with the errors and the input the user typed, and gives an API client a `422` JSON response that lists the errors. To learn more about the rules you may use, check out the [validation guide](validation.md).

<a name="accessing-the-request"></a>
## Accessing the request

Sometimes a handler needs more than a form's fields, such as a header, a cookie, or input that no struct describes. Every [handler](handlers.md) and [middleware](middleware.md) receives the current request as its first argument, so you read these values from `r`:

```go
package users

import "github.com/laravel/go-framework/web"

func Index(r *web.Request) *web.Response {
	search := r.String("search")

	// ...
}
```

A `web.Request` embeds Go's `*http.Request`, so the fields and methods you know from `net/http` keep their usual names, such as `r.Method`, `r.URL`, `r.Header`, and `r.PathValue`. If a library takes a standard request, you may pass it `r.Request`.

The request is also a `context.Context`. When you run a query, call the cache, or call a function of your own that takes a `ctx`, pass `r` itself.

<a name="request-path-host-and-method"></a>
## Request path, host, and method

Your handlers will often need to know where a request was sent. For example, you might highlight the current page in your navigation based on the request's path. The path and the method are fields of the standard request, and `r.Is` checks the path against patterns where `*` matches any text, so `admin/*` matches `/admin/users` and `/admin/users/1`:

```go
import "net/http"

path := r.URL.Path // "/admin/users"

if r.Is("admin/*") {
	// ...
}

if r.Method == http.MethodPost {
	// ...
}
```

If you'd rather check which named route matched the request, use `r.RouteIs`. To learn more, check out the routing guide's section on [accessing the current route](routing.md#accessing-the-current-route).

To build a link from the request's URL, or to check how the client reached your application, the request offers these methods and fields:

| Method or field | Returns |
| --- | --- |
| `r.Root()` | The scheme and host, such as `https://example.com`. |
| `r.FullURL()` | The whole URL, including the query string. |
| `r.Host` | The host, including the port when the URL has one. |
| `r.Hostname()` | The host without its port. |
| `r.IsSecure()` | Whether the request arrived over HTTPS. |
| `r.IP()` | The client's IP address, such as `203.0.113.5`. |

If your application runs behind a load balancer, these methods describe the load balancer's request to your application, not the client's original request. So every request looks like it came from the load balancer over plain HTTP. Once you [trust the load balancer as a proxy](middleware.md#trusting-proxies), Laravel reads the client's scheme, host, and IP address from the load balancer's `X-Forwarded-*` headers.

Sometimes you'll want to link to the current page with a different query string, such as for sorting a list or moving between pages. Use `r.FullURLWithQuery` to add or replace query parameters, and `r.FullURLWithoutQuery` to remove them. For example, on `https://example.com/users?page=2`:

```go
import "net/url"

r.FullURLWithQuery(url.Values{"sort": {"name"}}) // "https://example.com/users?page=2&sort=name"
r.FullURLWithoutQuery("page")                    // "https://example.com/users"
```

To read a route parameter, such as the `{user}` in `/users/{user}`, use `r.PathValue` or `r.PathInt`. To learn more, check out the routing guide's section on [route parameters](routing.md#route-parameters).

<a name="request-headers"></a>
## Request headers

To read a header the client sent, such as the `User-Agent` of the browser that made the request, use the standard `r.Header.Get`. It returns `""` when the client didn't send the header. If your API authenticates clients with tokens, `r.BearerToken` reads the token from an `Authorization: Bearer` header, and also returns `""` when there is none:

```go
agent := r.Header.Get("User-Agent")

token := r.BearerToken()
```

<a name="content-negotiation"></a>
## Content negotiation

Sometimes one URL serves several kinds of clients, such as a browser that wants an HTML page and a script that wants JSON. Each client lists the types of response it can handle in its `Accept` header, and the request offers a few methods for reading that list.

To check whether the client accepts a type at all, use `r.Accepts`. For example, before you offer a CSV export of a report, you might check that the client can receive CSV:

```go
if r.Accepts("text/csv") {
	// Offer the CSV export...
}
```

To respond in whichever format the client prefers, pass the types you offer to `r.Prefers`. It follows the order and quality values in the client's `Accept` header, and returns `""` when the client accepts none of your types. A request without an `Accept` header prefers the first type you list. For example, this handler returns a user as JSON to clients that prefer JSON, and as a page to browsers:

```go
package users

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r, "user")
	if err != nil {
		return web.Fail(err)
	}

	if r.Prefers("text/html", "application/json") == "application/json" {
		return web.JSON(user)
	}

	return web.View("users.show", user)
}
```

If you only need to know whether the client wants JSON, use `r.WantsJSON`. It returns `true` when the type the client prefers most is JSON, such as for an API client that sends `Accept: application/json`:

```go
if r.WantsJSON() {
	return web.JSON(user)
}
```

You don't need these methods to choose how errors look. When a handler fails, Laravel gives routes in the `api` group and clients that ask for JSON a [JSON error](errors.md), and gives browsers an error page.

Browsers and some frontend libraries, including Inertia, can load a page before the user clicks a link to it, so the page appears instantly when they do. `r.IsPrefetch` returns `true` for these requests. The user may never see a prefetched page, so skip side effects such as counting a page view:

```go
if !r.IsPrefetch() {
	// Count the page view...
}
```

<a name="cookies"></a>
## Cookies

To read a cookie the browser sent, such as the color theme a user picked, use `r.Cookie`. Like the standard request's method, it returns `http.ErrNoCookie` when the browser didn't send the cookie:

```go
theme := "light"
if c, err := r.Cookie("theme"); err == nil {
	theme = c.Value
}
```

On routes in the `web` middleware group, Laravel encrypts your cookies, so `c.Value` holds the decrypted value. If the browser changed the cookie's value, `r.Cookie` returns `http.ErrNoCookie` as if the browser hadn't sent it. To learn more about setting and deleting cookies, check out the cookies guide's section on [sending cookies](cookies.md#sending-cookies).

<a name="input"></a>
## Input

<a name="retrieving-input"></a>
### Retrieving input

A request's input combines the query string with the fields of a JSON, URL-encoded, or `multipart/form-data` body. So you read input with the same methods, whichever HTTP method or content type the client used. Use `r.All` to retrieve every field as a `map[string]any`, or `r.Input` to retrieve one:

```go
input := r.All()

name := r.Input("name")
```

To reach nested input, use "dot" notation. For example, `user.name` reads the `name` field inside a JSON body's `user` object, or a form field named `user[name]`, and `tags.0` reads the first value of a form's `tags[]` fields:

```go
name := r.Input("user.name")

firstTag := r.Input("tags.0")
```

Form fields with numbered keys, such as `items[0][description]` and `items[1][description]`, arrive as a list, the same as a JSON array. So `r.Input("items")` returns the form's rows as a `[]any`:

```go
items, _ := r.Input("items").([]any)
```

To retrieve some of the input's top-level fields, use `r.Only` to keep the fields you list, or `r.Except` to drop them. Both return a new map, which you might pass on to a function that stores the data:

```go
credentials := r.Only("email", "password")

profile := r.Except("_token", "_method")
```

To read only the query string, ignoring the body, use `r.Query`. It takes "dot" notation too, and returns `""` when the query string doesn't have the key:

```go
page := r.Query("page")

author := r.Query("filter.author")
```

Laravel's default middleware trim whitespace from every string of input and turn empty strings into `nil`, so a field the user left blank reads as missing. To learn more about exempting a field, check out the middleware guide's section on [customizing the defaults](middleware.md#customizing-the-defaults).

<a name="determining-if-input-is-present"></a>
### Determining if input is present

To check whether the client sent a field, use `r.Has`. It returns `true` even when the field's value is empty. If you pass several fields, `r.Has` returns `true` only when the client sent all of them:

```go
if r.Has("name") {
	// ...
}

if r.Has("name", "email") {
	// ...
}
```

To also require a value, use `r.Filled`, which returns `false` for a field that's `nil`, blank, or an empty list. To check whether the client sent any of several fields, use `r.HasAny`. To check whether a field is absent, use `r.Missing`:

```go
if r.Filled("coupon") {
	// ...
}

if r.HasAny("phone", "email") {
	// ...
}

if r.Missing("newsletter") {
	// ...
}
```

<a name="typed-input-values"></a>
### Typed input values

`r.Input` returns an `any`, which holds a string for a form or query string field, and the value's JSON type for a field of a JSON body. Most of the time you know the type you want, so the request has a method for each common type. Each method returns the type's zero value when the field is missing or can't be read as that type:

```go
name := r.String("name")
quantity := r.Int("quantity")
price := r.Float("price")
remember := r.Bool("remember")
```

`r.Int` and `r.Float` parse the text that forms send, so `quantity=3` reads as `3`.

The `r.Bool` method is especially useful for checkboxes. A checked checkbox usually sends a value such as `"on"`, and an unchecked checkbox sends nothing at all. So `r.Bool` returns `true` for `true`, `1`, `"1"`, `"true"`, `"on"`, and `"yes"`, and `false` for any other value, including a missing field.

If you'd like a default for a missing field, use Go's `cmp.Or`, which returns the first of its arguments that isn't the zero value:

```go
import "cmp"

perPage := cmp.Or(r.Int("per_page"), 15)
```

For any other type, such as a date or a list, [bind the input to a struct](#binding-input-to-a-struct).

<a name="binding-input-to-a-struct"></a>
### Binding input to a struct

When a handler needs several fields but no validation rules, you may fill a struct of your own with `r.Bind`. It matches fields by their `json` tags and reads the same input as the other methods, so one struct works for a form, a JSON body, and a query string:

```go
package users

import "github.com/laravel/go-framework/web"

type newUser struct {
	Name   string      `json:"name"`
	Email  string      `json:"email"`
	Age    int         `json:"age"`
	Roles  []string    `json:"roles"`
	Avatar *web.Upload `json:"avatar"`
}

func Store(r *web.Request) *web.Response {
	var input newUser
	if err := r.Bind(&input); err != nil {
		return web.Fail(err)
	}

	// Store the user...
}
```

If the request doesn't send a field, the struct's field keeps its zero value. If a value doesn't fit the field's type, such as `age=abc`, `Bind` returns an error that names the field. Pass the error to `web.Fail` as it is, and Laravel responds as it does to failed validation: it redirects a browser back to the form, and gives other clients a `422` response.

`Bind` only checks types. To check input against rules, such as a required field or a maximum length, use [`r.Validate`](#typed-validated-input) instead. If you'd like to reject input for a reason of your own, return `web.Invalid` with the field and its message, and Laravel responds as it does to failed validation:

```go
if input.Email == "" {
	return web.Invalid("email", "The email field is required.")
}
```

<a name="the-raw-body"></a>
### The raw body and JSON lists

Input is always a map of fields. So a JSON body that's a list or a single value, such as `[{"sku": "A-1", "quantity": 2}]`, gives the request no input. To decode the whole body into any type, read `r.Body` with `encoding/json/v2`:

```go
package orders

import (
	"encoding/json/v2"
	"net/http"

	"github.com/laravel/go-framework/web"
)

type item struct {
	SKU      string `json:"sku"`
	Quantity int    `json:"quantity"`
}

func Import(r *web.Request) *web.Response {
	var items []item
	if err := json.UnmarshalRead(r.Body, &items); err != nil {
		return web.Abortf(http.StatusBadRequest, "Send the items as a JSON list.")
	}

	// Import the items...
}
```

Sometimes you need the exact bytes the client sent, such as to verify the signature on a webhook from Stripe. Laravel reads a form or JSON body before your handler runs, but leaves the body's bytes in place, so you may read `r.Body` as you would in any Go program:

```go
import "io"

payload, err := io.ReadAll(r.Body)
if err != nil {
	return web.Fail(err)
}

signature := r.Header.Get("Stripe-Signature")

// Verify the signature against the payload...
```

<a name="old-input"></a>
### Old input

When a form fails validation, Laravel flashes the form's input to the [session](session.md#flash-data), so the form can show the user what they typed. Your views usually read this old input with `old`. To learn more, check out the templates guide's section on [validation errors and old input](templates.md#validation-errors-and-old-input).

If you'd like to read old input in a handler instead, use the session's `OldInput` method. It returns the field's value and whether the old input had the field:

```go
email, ok := r.Session().OldInput("email")
```

To flash input yourself, such as after a check of your own fails, redirect back with the request's input. Laravel never keeps the `password`, `password_confirmation`, and `current_password` fields in old input, so you may flash the whole input:

```go
return web.Back().WithInput(r.All())
```

> [!NOTE]
> If your application uses [Inertia](inertia.md), you don't need old input. Inertia forms keep the user's input in the browser.

<a name="files"></a>
## Files

<a name="retrieving-uploaded-files"></a>
### Retrieving uploaded files

When a user uploads an avatar or attaches photos to a post, the files arrive in a `multipart/form-data` body, so the form needs `enctype="multipart/form-data"`. You read the form's other fields as ordinary input. To retrieve an uploaded file, use `r.File`, which returns a `*web.Upload`, or `nil` when the request has no file under that name:

```go
import "net/http"

avatar := r.File("avatar")
if avatar == nil {
	return web.Abortf(http.StatusUnprocessableEntity, "Choose a photo to upload.")
}
```

You may also check whether the user uploaded a file with `r.HasFile`. If the user didn't choose a file before submitting the form, `r.HasFile` returns `false`:

```go
if r.HasFile("avatar") {
	// ...
}
```

For a field that uploads several files, such as `<input type="file" name="photos[]" multiple>`, use `r.Files` to retrieve all of them at once:

```go
for _, photo := range r.Files("photos") {
	// ...
}
```

To check a file's type and size before you use it, declare it as a `*web.Upload` field of a [validated struct](validation.md#files).

By default, a request may be up to 16 MiB and upload at most 20 files. To learn more about allowing larger uploads on a route, check out the routing guide's section on [request limits](routing.md#request-limits).

<a name="file-names-types-and-extensions"></a>
### File names, types, and extensions

A `*web.Upload` tells you about the file the user uploaded, such as its size and type:

```go
avatar.Name          // "holiday photo.PNG"
avatar.Size          // 482113, in bytes
avatar.ContentType() // "image/png"
avatar.Extension()   // "png"
```

Laravel determines `ContentType` and `Extension` by reading the file's own bytes, not by trusting the name the user gave it. So decide what to accept from `ContentType`.

> [!WARNING]
> `Name` is the name the user's browser sent, with any directory removed. Never trust it to decide what a file is, and never use it as a path.

Sometimes you'll want to read an uploaded file's contents yourself, such as to import the contacts in a CSV file. Laravel saves each upload to a temporary file, and `Path` returns where that file is. For a small file, you may read the whole file with `os.ReadFile`. For a large file, pass the path to a library that reads the file itself, such as a CSV parser:

```go
import "os"

contents, err := os.ReadFile(avatar.Path())
```

<a name="keeping-uploaded-files"></a>
### Keeping uploaded files

Laravel deletes each upload's temporary file once the response has been sent. To keep an upload, store it on one of your [storage disks](filesystem.md) with `Store` before your handler returns. Pass the disk and the directory to store the file in, and Laravel gives the file a random name with the right extension. For example, this handler stores a user's new avatar on the `public` disk:

```go
package avatars

import (
	"net/http"

	"github.com/laravel/go-framework/storage"
	"github.com/laravel/go-framework/web"
)

func Store(r *web.Request) *web.Response {
	avatar := r.File("avatar")
	if avatar == nil || avatar.ContentType() != "image/png" {
		return web.Abortf(http.StatusUnprocessableEntity, "Upload a PNG image.")
	}

	path, err := avatar.Store(r, storage.Use("public"), "avatars")
	if err != nil {
		return web.Fail(err)
	}

	// Save the path on the user...

	return web.Back().With("status", "Photo saved.")
}
```

`Store` returns the file's path on the disk, which you may save in your database to find the file again later. If you'd like to choose the file's name yourself, use `StoreAs` and pass the name after the directory:

```go
path, err := avatar.StoreAs(r, storage.Use("public"), "avatars", "profile.png")
```

To learn more about storing uploads, check out the file storage guide's section on [file uploads](filesystem.md#file-uploads).

<a name="input-in-middleware"></a>
## Input in middleware

A [middleware](middleware.md) may change the input that the rest of your application sees, such as to add a field that every handler behind it reads. Use `r.Merge` to add fields, which replaces any fields with the same names, or `r.Replace` to replace all of the input:

```go
r.Merge(map[string]any{"source": "api"})

r.Replace(map[string]any{"source": "api"})
```

Sometimes a middleware should change a field's value wherever it appears, such as lowercasing every email address. For that, use `r.Transform`. Laravel calls your function with each value's "dot" notation key and the value, and uses the value your function returns. For example, this middleware lowercases the `email` field before a handler reads it:

```go
package input

import (
	"strings"

	"github.com/laravel/go-framework/web"
)

func LowercaseEmails(r *web.Request, next web.Next) *web.Response {
	r.Transform(func(key string, value any) any {
		if email, ok := value.(string); ok && key == "email" {
			return strings.ToLower(email)
		}

		return value
	})

	return next(r)
}
```

`r.Merge`, `r.Replace`, and the methods that read input read the body as soon as you call them, while `r.Transform` waits until something reads the body. A [global middleware](middleware.md#global-middleware) runs before Laravel has read the route's [request limits](routing.md#request-limits), so use `r.Transform` there.
