# Validation

- [Introduction](#introduction)
- [Validation quickstart](#validation-quickstart)
    - [Defining the input](#defining-the-input)
    - [Optional fields](#optional-fields)
    - [Fields a request may leave out](#fields-a-request-may-leave-out)
    - [Stopping on a field's first failure](#bail)
    - [Validation responses](#validation-responses)
- [Displaying errors and old input](#errors-and-old-input)
    - [Pages with several forms](#pages-with-several-forms)
- [Rules from the request](#rules-from-the-request)
    - [Authorizing the request](#authorizing-the-request)
    - [Adding errors after validation](#adding-errors-after-validation)
    - [Responding to invalid input yourself](#responding-to-invalid-input-yourself)
- [Filters that ignore bad values](#lenient-input)
- [Available rules](#rules)
    - [Presence and acceptance](#presence-and-acceptance)
    - [Text and choices](#text-and-choices)
    - [Sizes and numbers](#sizes-and-numbers)
    - [Dates and times](#dates-and-times)
    - [Formats](#formats)
    - [Files](#files)
    - [Database records](#database-records)
    - [Current password](#current-password)
- [Conditional rules](#conditional-rules)
- [Nested objects and lists](#nested-objects-and-lists)
- [Custom messages and labels](#custom-messages-and-labels)
- [Custom rules](#custom-rules)
    - [Validating data without a request](#validating-data-without-a-request)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Every form and API endpoint receives input you can't trust. A sign-up form may arrive without an email address, and an API client may order `-3` of a product. Laravel lets you describe the input you expect as a Go struct, give the struct's fields rules, and fill the struct from the request in one call. When the input fails its rules, Laravel redirects the user back to the form and shows them what needs fixing. An API client gets a JSON response that lists the errors instead. The rest of your handler runs only with input that passed.

Laravel includes rules for text, numbers, dates, formats such as email addresses, and uploaded files, and you may write your own. Let's start with a complete example.

<a name="validation-quickstart"></a>
## Validation quickstart

For example, say your application lets users write blog posts. Your `routes/web.go` file has one route that shows the form for a new post and another that stores the post:

```go
package routes

import (
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/routing"

	"app/handlers/posts"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/posts/create", posts.Create).Name("posts.create")
	route.Post("/posts", posts.Store).Name("posts.store")
}
```

<a name="defining-the-input"></a>
### Defining the input

In the handler's package, describe the form's input as a struct with `json` tags, as you would for [`r.Bind`](requests.md#binding-input-to-a-struct). Give the struct a `Rules` method that returns each field's rules, keyed by the field's `json` name. Then call `r.Validate` in the handler:

```go
package posts

import (
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/store"
)

type StorePost struct {
	Title  string `json:"title"`
	Body   string `json:"body"`
	Status string `json:"status"`
}

func (StorePost) Rules() validation.Rules {
	return validation.Rules{
		"title":  {rule.Required, rule.Max(255)},
		"body":   {rule.Required, rule.Min(10)},
		"status": {rule.Required, rule.In("draft", "published")},
	}
}

func Store(r *web.Request) *web.Response {
	var form StorePost
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	post, err := store.CreatePost(r, form.Title, form.Body, form.Status)
	if err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.show", "post", post.ID)
}
```

`Validate` fills the struct and checks the input against the rules. When the input fails, `Validate` returns an error that you pass to `web.Fail` as it is, and Laravel sends one of the [validation responses](#validation-responses). Each field's rules run in the order you write them. To see every rule Laravel includes, check out [Available rules](#rules).

You don't need a rule for a field's Go type, because Laravel checks the type for you. A `string` field accepts only text, and an `int` field accepts only whole numbers. For example, `age=abc` fails with "The age field must be an integer.", and the field's other rules don't run. To change that message, give the form a [custom message](#custom-messages-and-labels) for `age.integer`.

If a rule's key names no field of the struct, such as a misspelled `"tilte"`, `Validate` panics the first time it validates the form, so your tests catch the typo before a visitor does.

<a name="optional-fields"></a>
### Optional fields

Many forms have fields the user may leave empty, such as a post's excerpt. Rules other than the [presence rules](#presence-and-acceptance) skip a field that's missing, `null`, or blank. So a field without `rule.Required` is optional, and its other rules check the field only when the request sends a value:

```go
type StorePost struct {
	Title   string  `json:"title"`
	Excerpt *string `json:"excerpt"`
}

func (StorePost) Rules() validation.Rules {
	return validation.Rules{
		"title":   {rule.Required, rule.Max(255)},
		"excerpt": {rule.Max(500)},
	}
}
```

Laravel's `ConvertEmptyStrings` [middleware](middleware.md) turns an empty text input into `null` before validation runs. If your handler needs to tell a field the user left empty from an empty string, declare the field as a pointer, as `Excerpt` is. The pointer is `nil` when the user left the field empty.

<a name="fields-a-request-may-leave-out"></a>
### Fields a request may leave out

A pointer can't tell a field the request left out from a field it sent empty. An HTML form sends every field, so the difference rarely matters for a form. A JSON `PATCH` request, or an Inertia form that sends only what changed, leaves out the fields the user didn't touch. For those requests, a missing field means "keep the current value", and `null` means "clear the value".

Declare those fields as `validation.Sometimes[T]`. When the request leaves a field out, its `Present` is `false`, and validation skips all of its rules, `rule.Required` included. When the request sends it, `Present` is `true`, `Value` holds what it sent, and its rules run as usual:

```go
package profile

import (
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type EditProfile struct {
	Name validation.Sometimes[string]  `json:"name"`
	Bio  validation.Sometimes[*string] `json:"bio"`
}

func (EditProfile) Rules() validation.Rules {
	return validation.Rules{
		"name": {rule.Required, rule.Max(255)},
		"bio":  {rule.Max(1000)},
	}
}

func Update(r *web.Request) *web.Response {
	var form EditProfile
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	changes := map[string]any{}
	if name, ok := form.Name.Get(); ok {
		changes["name"] = name
	}
	if bio, ok := form.Bio.Get(); ok {
		changes["bio"] = bio
	}

	// Save the changes...

	return web.Back()
}
```

| The request | `Name` | `Bio` |
| --- | --- | --- |
| Leaves out both fields | Not present | Not present |
| Sends `name` as `"Taylor"` | Present, `"Taylor"` | Not present |
| Sends `bio` as `null` or blank | Not present | Present, `nil` |
| Sends `name` as `null` or blank | Fails: "The name field is required." | Not present |

So `rule.Required` on a `Sometimes` field means "not empty, if sent". When a `Sometimes` field holds a struct, a missing field also skips the rules of the fields inside the struct, so `"address.city": {rule.Required}` applies only when the request sends an `address`.

<a name="bail"></a>
### Stopping on a field's first failure

A field reports every rule it fails, so a username that's too short and has a space in it gets two messages. If you'd rather show one message at a time, put `rule.Bail` first in the field's rules, and Laravel stops checking that field after its first failure:

```go
"username": {rule.Bail, rule.Required, rule.Min(3), rule.AlphaDash},
```

`Bail` stops only its own field, so the user still sees every field that needs fixing. When `rule.Required` or another presence rule fails, Laravel skips the rest of that field's rules even without `Bail`.

<a name="validation-responses"></a>
### Validation responses

When validation fails, you don't build the response yourself. Laravel picks the response from the kind of request and the route it came in on:

- A browser form on a route in the `web` group gets a redirect back to the previous page. The errors and the submitted input go in the session, so the form can [show them](#errors-and-old-input). Password fields and uploaded files are never kept.
- An [Inertia](inertia.md#validation-errors) form gets the same redirect, and the page receives the errors in its `errors` prop.
- A request that [expects JSON](requests.md#content-negotiation), or a route in the `api` group, gets a `422 Unprocessable Content` with the errors as JSON.
- A browser request to a route without a session can't carry errors through a redirect, so it gets the `422` error page.

The JSON response's `message` holds the first error and a count of the others. Its `errors` object holds each field's messages, and the key of a nested field has dots between its levels:

```json
{
    "message": "The title field is required. (and 1 more error)",
    "errors": {
        "title": ["The title field is required."],
        "author.name": ["The author.name field is required."]
    }
}
```

<a name="errors-and-old-input"></a>
## Displaying errors and old input

After a failed form redirects back, the next request has the errors and the user's input in the session. In a [view](views.md), `old` returns a field's submitted value and takes an optional default. `error` returns the field's first error message:

```html
<!-- resources/views/posts/create.html -->

<form method="POST" action="{{route "posts.store"}}">
    {{csrfField}}

    <label for="title">Title</label>
    <input id="title" name="title" value="{{old "title"}}">

    {{with error "title"}}<p class="error">{{.}}</p>{{end}}

    <button>Publish</button>
</form>
```

Views read the errors and old input from the session, so the handler that shows the form doesn't pass them to the view:

```go
func Create(r *web.Request) *web.Response {
	return web.View("posts.create", nil)
}
```

Laravel flashes the errors and old input, so the session removes them after the request that shows the form. To show every field's messages in a list above the form, use `errors`. To learn more, check out the templates guide's section on [validation errors and old input](templates.md#validation-errors-and-old-input). Outside a view, `r.Session().Errors("")` returns the errors and `r.Session().OldInput("title")` returns a field's old input.

<a name="pages-with-several-forms"></a>
### Pages with several forms

When a page has two forms with the same field names, such as a login form and a sign-up form that both have `email`, give each form's errors a bag of their own, so an error from one form doesn't show under the other. Validate with `r.ValidateIn` and the bag's name, then pass the same name to `error` in your view:

```go
var form Login
if err := r.ValidateIn("login", &form); err != nil {
	return web.Fail(err)
}
```

```html
{{with error "email" "login"}}<p class="error">{{.}}</p>{{end}}
```

`r.Validate` puts its errors in the default bag, which `error` and `errors` read when you don't name a bag.

<a name="rules-from-the-request"></a>
## Rules from the request

Sometimes a field's rules depend on more than the field itself, such as a choice that only some users may pick, or a field whose format depends on another field. For these forms, give the `Rules` method a `*web.Request` parameter. `Validate` calls the method after it binds the input, so `Rules` can read the form's fields, the logged-in user, and [feature flags](feature-flags.md). When `Rules` can't build the rules, such as when a feature check fails, it returns the error, and `Validate` returns that error too.

For example, this uptime monitor checks a URL or a host name depending on the monitor's kind, and only users with the `PingMonitors` feature may create ping monitors:

```go
package monitors

import (
	"github.com/laravel/go-framework/feature"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/features"
	"app/models"
)

type StoreMonitor struct {
	Kind   string `json:"kind"`
	Target string `json:"target"`
}

func (form StoreMonitor) Rules(r *web.Request) (validation.Rules, error) {
	user := r.User[models.User]()
	pings, err := feature.For(user).Active(r, features.PingMonitors)
	if err != nil {
		return nil, err
	}

	kinds := []string{"http"}
	if pings {
		kinds = append(kinds, "ping")
	}

	target := rule.Regex(`^[A-Za-z0-9.-]+$`)
	if form.Kind == "http" {
		target = rule.URL
	}

	return validation.Rules{
		"kind":   {rule.Required, rule.In(kinds...)},
		"target": {rule.Required, target},
	}, nil
}

func Store(r *web.Request) *web.Response {
	var form StoreMonitor
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	// Create the monitor...

	return web.Back()
}
```

A form has one `Rules` method, which takes the request or takes nothing.

When a rule needs a value the handler already has, such as a team the handler loaded from the URL, give the form an unexported field for the value, and set the field before you call `Validate`. Binding the input leaves unexported fields alone, so `Rules` can read the value you set:

```go
package teams

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type UpdateTeam struct {
	Name string `json:"name"`
	team models.Team
}

func (form UpdateTeam) Rules() validation.Rules {
	limit := 50
	if form.team.Premium {
		limit = 255
	}

	return validation.Rules{
		"name": {rule.Required, rule.Max(limit)},
	}
}

func Update(r *web.Request) *web.Response {
	team, err := model.FromRoute[models.Team](r, "team")
	if err != nil {
		return web.Fail(err)
	}

	form := UpdateTeam{team: team}
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	// Rename the team...

	return web.Back()
}
```

An `if` in `Rules` works as a conditional rule, so you may use an `if` for any rule that applies only sometimes. You may also build a rule from a value in the request, such as the row that [`Unique`](#ignoring-a-row) should ignore.

<a name="authorizing-the-request"></a>
### Authorizing the request

An update form should check that the user may change the record before it checks the input, so a stranger who submits the form sees a `403` rather than validation errors. Give the form type an `Authorize` method, and `Validate` calls that method first. When `Authorize` returns an error, `Validate` returns the error without validating the input. For example, this form lets only a team's owner rename the team:

```go
package teams

import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type RenameTeam struct {
	Name string `json:"name"`
}

func (RenameTeam) Authorize(r *web.Request) error {
	team, err := model.FromRoute[models.Team](r, "team")
	if err != nil {
		return err
	}

	user := r.User[models.User]()
	if user == nil || user.ID != team.OwnerID {
		return auth.Deny("Only the team's owner can rename it.")
	}

	return nil
}

func (RenameTeam) Rules() validation.Rules {
	return validation.Rules{"name": {rule.Required, rule.Max(255)}}
}
```

Laravel has functions for the two most common checks, which you may return from `Authorize`. For example, any logged-in user may comment on a post. `auth.Authenticated(r)` lets any logged-in user submit the form. It sends a guest to the login page, or gives a `401` to a request that expects JSON:

```go
func (StoreComment) Authorize(r *web.Request) error {
	return auth.Authenticated(r)
}
```

To check one of your policy's abilities instead, such as whether the user may update a post, return `auth.Authorize(r, ability)`. To learn more, check out the authorization guide's section on [authorizing a form](authorization.md#authorizing-a-form).

<a name="adding-errors-after-validation"></a>
### Adding errors after validation

Sometimes your handler finds a problem after validation passes, such as a booking whose arrival date is already in the past. To reject the input from your handler, return `web.Invalid` with the field and its message. Laravel redirects a browser back to the form with the errors and the user's input, and gives an API client a `422` JSON response that lists the errors:

```go
package bookings

import (
	"time"

	"github.com/laravel/go-framework/date"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type StoreBooking struct {
	StartsOn string `json:"starts_on"`
}

func (StoreBooking) Rules() validation.Rules {
	return validation.Rules{
		"starts_on": {rule.Required, rule.DateFormat(time.DateOnly)},
	}
}

func Store(r *web.Request) *web.Response {
	var form StoreBooking
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	startsOn, _ := time.ParseInLocation(time.DateOnly, form.StartsOn, time.Local)
	if startsOn.Before(date.Today(r)) {
		return web.Invalid("starts_on", "The arrival date can't be in the past.")
	}

	// Store the booking...

	return web.RedirectRoute("bookings.index")
}
```

To reject a nested field, name the field by its path, such as `items.0.quantity`. If you need to reject several fields at once, or to put the errors in a form's bag on a page with [several forms](#pages-with-several-forms), fail with a `web.InputError` of your own:

```go
return web.Fail(&web.InputError{
	Bag: "booking",
	Fields: validation.Errors{
		{Field: "starts_on", Messages: []string{"The arrival date can't be in the past."}},
		{Field: "guests", Messages: []string{"Only 4 guests fit in this room."}},
	},
})
```

<a name="responding-to-invalid-input-yourself"></a>
### Responding to invalid input yourself

Most handlers pass a validation error to `web.Fail`. If you'd like to decide what happens when validation fails, look for a `*web.InputError` with `errors.AsType`. For example, a coupon form in a page's sidebar might send the shopper to the cart rather than back to the previous page. This handler flashes the errors and the input, then redirects to `/cart`:

```go
var form ApplyCoupon
err := r.Validate(&form)

if invalid, ok := errors.AsType[*web.InputError](err); ok {
	r.Session().FlashErrors(invalid.Bag, invalid.Fields)

	return web.Redirect("/cart").WithInput(r.All())
}
if err != nil {
	return web.Fail(err)
}
```

Any other error means validation couldn't finish, such as a database outage during a [`Unique` rule](#database-records). Pass that error to `web.Fail`, so Laravel reports it.

<a name="lenient-input"></a>
## Filters that ignore bad values

A list page often reads its filters from the query string, as in `/issues?priority=high&assignee=7`. Users bookmark and share those URLs, so a filter may arrive with a value that's no longer valid. Redirecting back doesn't help a user who opened a bookmark, because there's no previous page with a form to show the error on. It's better to drop the bad filter and show the list.

To drop the bad filters, call `r.ValidateLenient` instead of `r.Validate`. `ValidateLenient` binds every field that passes. It leaves each field that fails its rules or doesn't fit its type at its zero value, such as an unknown priority or `assignee=abc` for an `int64`:

```go
package issues

import (
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type IssueFilters struct {
	Priority string                       `json:"priority"`
	Assignee int64                        `json:"assignee"`
	Search   validation.Sometimes[string] `json:"q,omitzero"`
	Labels   []int64                      `json:"labels"`
}

func (IssueFilters) Rules() validation.Rules {
	return validation.Rules{
		"priority": {rule.In("low", "high")},
		"q":        {rule.Max(100)},
	}
}

func Index(r *web.Request) *web.Response {
	var filters IssueFilters
	if err := r.ValidateLenient(&filters); err != nil {
		return web.Fail(err)
	}

	// Query the issues that match the filters...

	return inertia.Render("Issues/Index", inertia.Props{"filters": filters})
}
```

`/issues?priority=bogus&assignee=7` reaches the rest of the handler with `Priority` empty and `Assignee` set to `7`. A field fails as a whole, so `labels[]=1&labels[]=urgent` leaves `Labels` empty. `ValidateLenient` returns an error only when validation couldn't run, such as a [`Unique` rule](#database-records) whose query failed.

<a name="rules"></a>
## Available rules

The rules are in the `github.com/laravel/go-framework/validation/rule` package. You call a rule that takes settings as a function, such as `rule.Max(255)`, and use a rule without settings as a value, such as `rule.Required`:

```go
"title": {rule.Required, rule.Max(255)},
```

<a name="presence-and-acceptance"></a>
### Presence and acceptance

Most rules skip a field that's missing or empty. These rules check whether the field is there at all, so Laravel runs them even when the field is missing or empty:

| Rule | Passes |
| --- | --- |
| `Required` | Present and not empty. `0` and `false` pass |
| `Filled` | Not empty, if it's present |
| `Present` | Present, even if empty |
| `Missing` | Absent. Even a `null` fails |
| `Prohibited` | Absent or empty |
| `Accepted` | `"yes"`, `"on"`, `"1"`, `1`, `true`, or `"true"`, as a checked box sends |
| `Declined` | `"no"`, `"off"`, `"0"`, `0`, `false`, or `"false"` |

<a name="text-and-choices"></a>
### Text and choices

| Rule | Passes |
| --- | --- |
| `In("draft", "published")` | One of the choices. A list passes when every item is one |
| `NotIn("admin", "root")` | None of the choices |
| `Confirmed` | The same as the `<name>_confirmation` field, such as `password_confirmation` |
| `Same("email")` | The same as another field |
| `Different("username")` | Different from another field |
| `Alpha` | Letters only |
| `AlphaNum` | Letters and numbers |
| `AlphaDash` | Letters, numbers, dashes, and underscores |
| `ASCII` | ASCII characters only |
| `Lowercase`, `Uppercase` | Text that is already lowercase, or uppercase |
| `StartsWith("+1", "+44")`, `EndsWith(".jpg")` | Starts or ends with one of the given strings |
| `DoesntStartWith("_")`, `DoesntEndWith(".exe")` | Starts or ends with none of the given strings |
| `Digits(4)`, `DigitsBetween(4, 6)` | Exactly 4 digits, or 4 to 6 |
| `MinDigits(4)`, `MaxDigits(6)` | At least 4 digits, or at most 6 |
| `String` | Text, for a field of type `any` |

`In` and `NotIn` also take the constants of an enum type, such as `rule.In(StatusDraft, StatusPublished)`. The rules compare each constant as a request would send it, so an `int` enum without a `MarshalText` method accepts `0` and `1`. If your choices are in a `[]string`, spread the slice into `In`, as in `rule.In(kinds...)`.

<a name="sizes-and-numbers"></a>
### Sizes and numbers

Size rules measure a field by its Go type: characters for a `string`, the value for a number, items for a slice or map, and kilobytes for an upload. So `rule.Max(255)` on a title allows 255 characters, and on an `int` it allows up to 255:

| Rule | Passes |
| --- | --- |
| `Min(1)`, `Max(100)` | A size of at least 1, or at most 100 |
| `Between(1, 99)` | A size from 1 to 99, inclusive |
| `Size(2)` | A size of exactly 2 |
| `GT("minimum")`, `GTE("minimum")` | Greater than another field, or greater than or equal |
| `LT("price")`, `LTE("price")` | Less than another field, or less than or equal |
| `Decimal(2)` | A number with exactly 2 decimal places |
| `DecimalBetween(2, 4)` | A number with 2 to 4 decimal places |
| `MultipleOf(5)` | A multiple of 5 |
| `Numeric`, `Integer`, `Boolean` | A number, a whole number, or a boolean, for a field of type `any` or `string` |
| `List` | A list whose keys run 0, 1, 2, and so on |
| `Distinct` | A list item that no other item repeats, as in `"tags.*": {rule.Distinct}` |
| `Contains("editor")` | A list that includes every one of the given items. Items compare exactly, so `Contains("1")` doesn't pass the JSON number `1` |
| `DoesntContain("admin")` | A list that includes none of the given items |
| `AllowedKeys("theme", "locale")` | A map or object whose keys are all among these |
| `RequiredKeys("theme")` | A map or object that has every one of these keys |

For example, a user's preferences might arrive as a map of settings. You don't want to store keys your application doesn't know about, and every user needs a theme. `AllowedKeys` rejects keys you don't expect, and `RequiredKeys` requires some keys to exist:

```go
type UpdatePreferences struct {
	Preferences map[string]string `json:"preferences"`
}

func (UpdatePreferences) Rules() validation.Rules {
	return validation.Rules{
		"preferences": {
			rule.Required,
			rule.AllowedKeys("theme", "locale"),
			rule.RequiredKeys("theme"),
		},
	}
}
```

`Decimal` counts the decimal places the user wrote. With `rule.Decimal(2)`, `"12.50"` passes, while `"12"`, `"12.5"`, and `"12.500"` fail. `MultipleOf` divides exactly, without a float's rounding, so `rule.MultipleOf(0.01)` passes `"19.99"`. For example, this form accepts a price in whole cents that can't be negative, and a quantity sold by the dozen:

```go
type StoreProduct struct {
	Price    numeric.Decimal `json:"price"`
	Quantity int             `json:"quantity"`
}

func (StoreProduct) Rules() validation.Rules {
	return validation.Rules{
		"price":    {rule.Required, rule.Decimal(2), rule.Min(0)},
		"quantity": {rule.Required, rule.MultipleOf(12)},
	}
}
```

For money and other exact amounts, declare the field as a `numeric.Decimal` from `github.com/laravel/go-framework/numeric` rather than a `float64`. A `float64` field receives an approximate value.

`{"preferences": {"theme": "dark"}}` passes. An `admin` key fails `AllowedKeys`, and sending only `locale` fails `RequiredKeys`. A custom message for `allowed_keys` may name the keys it rejected with `:unexpected`.

<a name="dates-and-times"></a>
### Dates and times

When a form asks for a date, such as a booking's arrival and departure, you'll want to check that the text is a real date and that the dates are in the right order. The date rules compare one field with another by the field's name:

| Rule | Passes |
| --- | --- |
| `Date` | A real calendar date, such as `2026-02-28` |
| `DateTime` | A timestamp with seconds and a UTC offset, such as `2026-02-28T09:30:00Z`, which a `time.Time` field reads |
| `DateFormat("02/01/2006")` | Text in exactly one of the layouts, written as for `time.Parse` |
| `Timezone` | A time zone name, such as `America/Chicago` |
| `After("starts_on")`, `AfterOrEqual("starts_on")` | After another field's date or time, or on or after it |
| `Before("ends_on")`, `BeforeOrEqual("ends_on")` | Before another field's date or time, or on or before it |
| `DateEquals("starts_on")` | The same as another field's date or time |
| `AfterToday`, `TodayOrAfter` | A date after today, or today or later |
| `BeforeToday`, `TodayOrBefore` | A date before today, or today or earlier |

For example, a guest may book a stay that starts today or later, and ends on or after the day it starts:

```go
type StoreBooking struct {
	StartsOn string `json:"starts_on"`
	EndsOn   string `json:"ends_on"`
}

func (StoreBooking) Rules() validation.Rules {
	return validation.Rules{
		"starts_on": {rule.Required, rule.Date, rule.TodayOrAfter},
		"ends_on":   {rule.Required, rule.Date, rule.AfterOrEqual("starts_on")},
	}
}
```

Laravel compares dates with today's date in UTC, from the application's clock, so a test may move today with the test client's `TravelTo`. For a user in another part of the world, today may already be tomorrow.

A comparison such as `After` compares two dates, or two timestamps. When both fields hold timestamps, the rule compares the moments they describe, not the clock times as written, so `2026-02-28T09:30:00-05:00` is after `2026-02-28T10:00:00Z`. A field that isn't a date or a timestamp fails with "The ends on field must be a valid date.", and a comparison of a date with a timestamp fails, as does a comparison with a field that's missing.

A browser's `datetime-local` input sends local time without a UTC offset, such as `2026-02-28T09:30`, which a `time.Time` field can't read. Declare that field as a `string` with `rule.DateFormat("2006-01-02T15:04")`, and parse the text in the handler with `time.ParseInLocation`.

<a name="formats"></a>
### Formats

Many fields hold text in a well-known format, such as a contact's email address or a webhook's URL. These rules check that the text has that format:

| Rule | Passes |
| --- | --- |
| `Email` | An email address |
| `URL` | An `http` or `https` URL |
| `URLSchemes("https", "wss")` | A URL with one of the schemes |
| `UUID`, `UUIDVersion(7)` | A UUID in its hyphenated form, or one of version 7 |
| `ULID` | A ULID |
| `IP`, `IPv4`, `IPv6` | An IP address |
| `MACAddress` | A MAC address |
| `HexColor` | A color such as `#1e90ff` |
| `JSON` | JSON text |
| `Base64` | Padded Base64 text |
| `Regex("^[A-Z]{3}$")` | Text that matches the pattern |
| `NotRegex("(?i)admin")` | Text that doesn't match the pattern |

`Email` accepts one address, with letters from any language in its name and its domain, such as `josé@exämple.com`. It rejects a display name such as `Taylor <taylor@example.com>`, a comment, and a domain in brackets such as `user@[127.0.0.1]`. `URL` requires a scheme and a host, as in `https://example.com`, and rejects text that a browser would have to repair first, such as a space in the path or a port past 65535.

`Regex` and `NotRegex` patterns use Go's `regexp` syntax, which has no lookarounds or backreferences.

<a name="files"></a>
### Files

When a form accepts a file, such as a user's avatar, declare the upload as a `*web.Upload` field. The file rules check a file's contents, not the type the browser claims for it, so a renamed executable doesn't pass `Image`:

| Rule | Passes |
| --- | --- |
| `File` | An uploaded file |
| `Image` | A JPEG, PNG, GIF, BMP, or WebP image |
| `Mimes("pdf", "zip")` | A file in one of these formats, named by extension |
| `MIMETypes("video/*")` | A file of one of these MIME types. `video/*` passes any video |
| `Extensions("csv")` | A file whose name has one of these extensions |
| `Max(2048)` | A file of at most 2,048 kilobytes |

For example, this form accepts an image of up to 2 MB as the user's avatar:

```go
type UpdateAvatar struct {
	Avatar *web.Upload `json:"avatar"`
}

func (UpdateAvatar) Rules() validation.Rules {
	return validation.Rules{
		"avatar": {rule.Required, rule.Image, rule.Max(2048)},
	}
}
```

`Extensions` only looks at the end of the file's name, such as `.csv`, so it can't tell whether a file named `contacts.csv` really is a CSV. Pair `Extensions` with `Mimes`, which checks the file's contents.

<a name="database-records"></a>
### Database records

Some fields must match your database. A sign-up form shouldn't accept an email address that's already taken, and a form that picks a team should only accept a team that exists. `Unique` checks that no row of a table already has the submitted value, and `Exists` checks that some row of a table has the submitted value. Pass each rule the table's name, then the column's name:

```go
type StoreMember struct {
	Email  string  `json:"email"`
	TeamID int64   `json:"team_id"`
	TagIDs []int64 `json:"tag_ids"`
}

func (StoreMember) Rules() validation.Rules {
	return validation.Rules{
		"email":     {rule.Required, rule.Email, rule.Unique("users", "email")},
		"team_id":   {rule.Required, rule.Exists("teams", "id")},
		"tag_ids":   {rule.Max(20)},
		"tag_ids.*": {rule.Exists("tags", "id")},
	}
}
```

Both rules query the request's [database](database.md). When they fail, the user sees messages such as "The email has already been taken." and "The selected team id is invalid." To check each ID in a list, give the rule to the list's items, as `tag_ids.*` does in this example.

PostgreSQL and SQLite compare text exactly, so `Unique` lets `Taylor@example.com` sign up when `taylor@example.com` already has an account. Lowercase email addresses with `strings.ToLower` before you validate and store them.

<a name="ignoring-a-row"></a>
#### Ignoring a row

When users update their profile, their current email address is already in the `users` table, so a plain `Unique` rule reports the address as taken. Build the rules from the request, where you know whose row it is, and skip that row with `Ignore`. This handler runs behind the [`auth` middleware](authentication.md), so `r.User` always returns a user:

```go
package profile

import (
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type UpdateProfile struct {
	Email string `json:"email"`
}

func (UpdateProfile) Rules(r *web.Request) (validation.Rules, error) {
	user := r.User[models.User]()

	return validation.Rules{
		"email": {rule.Required, rule.Email, rule.Unique("users", "email").Ignore(user.ID)},
	}, nil
}

func Update(r *web.Request) *web.Response {
	var form UpdateProfile
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	// Save the email address...

	return web.Back()
}
```

`Ignore` skips the row whose `id` column holds the ID you pass. When a page edits another record, such as a team on `PUT /teams/{team}`, pass the ID from its URL instead, such as `r.PathValue("team")`.

<a name="filtering-rows"></a>
#### Filtering rows

Sometimes only some rows of a table should count, such as the categories that haven't been archived. `Where` limits a `Unique` or `Exists` rule to the rows that match a [query's conditions](queries.md). For example, this rule accepts only categories that aren't archived:

```go
"category_id": {
	rule.Required,
	rule.Exists("categories", "id").Where(func(q *db.Query) *db.Query {
		return q.WhereNull("archived_at")
	}),
},
```

When the condition needs a value from the request, build the rules from the request. For example, an invitation's email address must be unique within the team in the URL, not across all teams:

```go
package invitations

import (
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type StoreInvitation struct {
	Email string `json:"email"`
}

func (StoreInvitation) Rules(r *web.Request) (validation.Rules, error) {
	team, err := r.PathInt("team")
	if err != nil {
		return nil, err
	}

	return validation.Rules{
		"email": {rule.Required, rule.Email, rule.Unique("members", "email").Where(func(q *db.Query) *db.Query {
			return q.Where("team_id", "=", team)
		})},
	}, nil
}

// POST /teams/{team}/invitations
func Store(r *web.Request) *web.Response {
	var form StoreInvitation
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	// Send the invitation...

	return web.Back().With("status", "Invitation sent.")
}
```

<a name="current-password"></a>
### Current password

Before a user changes their password or email address, you'll want to confirm that the person at the keyboard knows the current password. `auth.CurrentPassword` checks that the field matches the logged-in user's password:

```go
type UpdatePassword struct {
	CurrentPassword string `json:"current_password"`
	Password        string `json:"password"`
}

func (UpdatePassword) Rules() validation.Rules {
	return validation.Rules{
		"current_password": {rule.Required, auth.CurrentPassword},
		"password":         {rule.Required, rule.Min(8), rule.Max(72), rule.Confirmed},
	}
}
```

The rule fails with "The password is incorrect." for a wrong password and for a guest. It reads the user from the session or a [request guard](authentication.md#authenticating-requests-without-a-session), so it works on routes that run either.

<a name="conditional-rules"></a>
## Conditional rules

Some fields matter only when another field has a certain value. For example, a checkout form needs a shipping address only when the customer chooses delivery. These rules make a field required, or prohibited, depending on another field:

| Rule | Passes |
| --- | --- |
| `RequiredIf("delivery", "ship")` | Required when `delivery` is `ship` |
| `RequiredUnless("delivery", "pickup")` | Required unless `delivery` is `pickup` |
| `RequiredWith("phone", "email")` | Required when any of the fields isn't empty |
| `RequiredWithAll("phone", "email")` | Required when none of the fields is empty |
| `RequiredWithout("phone", "email")` | Required when any of the fields is empty |
| `RequiredWithoutAll("phone", "email")` | Required when all of the fields are empty |
| `RequiredIfAccepted("terms")`, `RequiredIfDeclined("terms")` | Required when the field is accepted, or declined |
| `ProhibitedIf("delivery", "pickup")` | Empty when `delivery` is `pickup` |
| `ProhibitedUnless("delivery", "ship")` | Empty unless `delivery` is `ship` |
| `ProhibitedIfAccepted("terms")`, `ProhibitedIfDeclined("terms")` | Empty when the field is accepted, or declined |
| `Prohibits("phone", "email")` | The other fields must be empty when this one isn't |
| `AcceptedIf("delivery", "ship")`, `DeclinedIf("delivery", "ship")` | Accepted, or declined, when `delivery` is `ship` |

For example, this form requires an address only when the customer chooses shipping:

```go
"address": {rule.RequiredIf("delivery", "ship")},
```

Laravel also has `Present` and `Missing` forms of these rules: `PresentIf`, `PresentUnless`, `PresentWith`, `PresentWithAll`, `MissingIf`, `MissingUnless`, `MissingWith`, and `MissingWithAll`. They check whether the request sent the field at all, rather than whether the field is empty.

For a condition these rules don't cover, add the rule with an `if` in your `Rules` method. To learn more, check out [Rules from the request](#rules-from-the-request).

<a name="nested-objects-and-lists"></a>
## Nested objects and lists

An order form might send a shipping address as an object and its items as a list. To give rules to the fields inside them, write each rule's key as a path through the input, with a dot between levels. A `*` stands for every item of a list:

```go
type StoreOrder struct {
	Email   string      `json:"email"`
	Address Address     `json:"address"`
	Items   []OrderItem `json:"items"`
}

type Address struct {
	Street  string `json:"street"`
	Country string `json:"country"`
}

type OrderItem struct {
	SKU      string `json:"sku"`
	Quantity int    `json:"quantity"`
}

func (StoreOrder) Rules() validation.Rules {
	return validation.Rules{
		"email":            {rule.Required, rule.Email},
		"address.street":   {rule.Required},
		"address.country":  {rule.Required, rule.Size(2)},
		"items":            {rule.Required, rule.Min(1)},
		"items.*.sku":      {rule.Required, rule.Distinct},
		"items.*.quantity": {rule.Required, rule.Between(1, 99)},
	}
}
```

Laravel keys each error by the path the request sent, such as `items.2.quantity`, and the message names the same path: "The items.2.quantity field must be between 1 and 99." To show a friendlier name in the message, give the field a [label](#custom-messages-and-labels).

When a rule compares an item's field with another field of the same item, use a `*` in the other field's path too. Laravel matches the two `*`s to the same item, so `"items.*.price": {rule.GT("items.*.cost")}` compares each item's price with that item's own cost.

<a name="custom-messages-and-labels"></a>
## Custom messages and labels

By default, a message names a field by its path in lowercase words, so `last_name` and `lastName` both read "last name". Sometimes you'll want a clearer name, such as "post body" for `body`, or a message in your application's own voice. To name fields yourself, give the struct a `Labels` method. To replace a rule's message, give the struct a `Messages` method:

```go
func (StorePost) Labels() validation.Labels {
	return validation.Labels{"body": "post body"}
}

func (StorePost) Messages() validation.Messages {
	return validation.Messages{
		"title.required":  "Every post needs a title.",
		"tags.*.distinct": "Tag #:position is listed twice.",
	}
}
```

A message key is the field's path and the rule's name in snake case, such as `max` for `rule.Max` and `required_if` for `rule.RequiredIf`. A rule's name alone, such as `required`, replaces its message for every field. Messages may use these placeholders:

| Placeholder | Replaced with |
| --- | --- |
| `:attribute` | The field's label. `:Attribute` and `:ATTRIBUTE` capitalize it |
| `:min`, `:max`, `:size`, `:value`, `:digits`, `:decimal` | The rule's limit |
| `:other`, `:date` | The label of the field that a rule compares with |
| `:format` | The layout of `DateFormat` |
| `:values` | The values a rule compares with |
| `:index`, `:position` | The index, from 0, or position, from 1, of the item that the key's first `*` stands for |

<a name="custom-rules"></a>
## Custom rules

When none of the built-in rules fits, you may write your own. A rule is any type with a `Validate(ctx context.Context, field validation.Field) error` method. Return `nil` when the field passes, and `field.Fail` with a message when the field fails. Any other error, such as a failed query, means the rule couldn't decide, so validation stops and the request gets a `500`.

For example, this rule passes a coupon code that exists and hasn't expired:

```go
package rules

import (
	"context"

	"github.com/laravel/go-framework/date"
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/validation"
)

type ValidCoupon struct{}

func (ValidCoupon) Validate(ctx context.Context, field validation.Field) error {
	exists, err := db.Table("coupons").
		Where("code", "=", field.String()).
		Where("expires_at", ">", date.Now(ctx)).
		Exists(ctx)
	if err != nil {
		return err
	}
	if !exists {
		return field.Fail("The :attribute isn't a valid coupon.")
	}

	return nil
}
```

`ctx` is the request's context, so `db.Table` queries the request's database, inside the request's transaction when it has one. Add your rule to a form's rules as you would a built-in rule:

```go
"coupon": {rule.Required, rules.ValidCoupon{}},
```

For a check that only one form needs, you may write the check inline instead. `rule.Func` turns a function into a rule:

```go
"username": {rule.Func(func(ctx context.Context, field validation.Field) error {
	if field.String() == "admin" {
		return field.Fail("The :attribute is reserved.")
	}

	return nil
})},
```

Like the built-in rules, a custom rule doesn't run on a field that's missing or empty. To check missing and empty fields too, give the rule an `Implicit() bool` method that returns `true`.

A number from an HTML form arrives as text, so read the field's value with `field.String`, `field.Number`, or `field.File` rather than by its Go type. To read another field of the same form, such as a start date, call `field.Other("starts_on")`.

If you'd like forms to be able to replace your rule's message, return a `*validation.Failure` with the rule's name in `Rule`. A form's `Messages` method then finds the message by that name, as it does for a built-in rule, such as `"coupon.coupon"` or `"coupon"`. `Replace` fills in placeholders of your own:

```go
return &validation.Failure{
	Rule:    "coupon",
	Message: "The :attribute must start with :prefix.",
	Replace: map[string]string{"prefix": "SAVE"},
}
```

<a name="validating-data-without-a-request"></a>
### Validating data without a request

Sometimes you'll need to check input that didn't come from a request, such as each row of a CSV file that a console command imports. Build a `validation.Validator` with the rules, and pass it the data. Set `Type` to the struct the data binds to, so Laravel checks the rules' keys against the struct's fields. `Unique` and `Exists` query the database that `ctx` carries:

```go
package imports

import (
	"context"
	"reflect"

	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
)

type ImportedUser struct {
	Name  string `json:"name"`
	Email string `json:"email"`
}

func (ImportedUser) Rules() validation.Rules {
	return validation.Rules{
		"name":  {rule.Required, rule.Max(255)},
		"email": {rule.Required, rule.Email, rule.Unique("users", "email")},
	}
}

func checkRow(ctx context.Context, row []string) (validation.Errors, error) {
	validator := validation.Validator{Rules: ImportedUser{}.Rules()}

	return validator.Validate(ctx, validation.Input{
		Data: map[string]any{"name": row[0], "email": row[1]},
		Type: reflect.TypeFor[ImportedUser](),
	})
}
```

`Validate` returns the fields that failed, in the order the struct declares them, and an empty list when the row passes. Each `validation.FieldError` holds a field's path and messages. `Validate` doesn't fill the struct, so build the struct from the data once the row passes.

<a name="testing"></a>
## Testing

When you test a form, you'll want to check which fields failed rather than match the page's HTML. The test response has assertions for validation:

- `AssertInvalid` checks that validation failed for each of the fields you name, whether the response is a `422` or a redirect back to a form.
- `AssertInvalidMessage` checks that one of a field's messages contains the text you pass.
- `AssertValid` checks that validation passed for each of the fields you name.

For example, this test checks that a post without a title fails, both from a browser form and from an API client:

```go
package feature_test

import (
	"net/url"
	"testing"

	"app/tests"
)

func TestPostsNeedATitle(t *testing.T) {
	client := tests.New(t)

	client.Post("/posts", url.Values{"body": {"A post about Go."}}).
		AssertInvalid("title").
		AssertInvalidMessage("title", "is required").
		AssertValid("body")

	client.PostJSON("/posts", map[string]any{"title": ""}).
		AssertStatus(422).
		AssertJSONPath("errors.title", []string{"The title field is required."})
}
```

`AssertInvalid`, `AssertInvalidMessage`, and `AssertValid` read only the default bag. For a form that puts its errors in a [named bag](#pages-with-several-forms), use `AssertInvalidIn`, `AssertInvalidMessageIn`, and `AssertValidIn` with the bag's name:

```go
client.Post("/login", url.Values{"email": {""}}).
	AssertInvalidIn("login", "email")
```
