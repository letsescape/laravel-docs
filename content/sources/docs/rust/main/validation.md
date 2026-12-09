# Validation

- [Introduction](#introduction)
- [Validation quickstart](#validation-quickstart)
    - [Defining the input](#typed-input)
    - [Optional fields](#optional-fields)
    - [Fields a request may leave out](#fields-a-request-may-leave-out)
    - [Stopping on a field's first failure](#bail)
    - [Validation responses](#validation-responses)
- [Displaying errors and old input](#errors-and-old-input)
    - [Pages with several forms](#pages-with-several-forms)
- [Authorization and rules from the request](#request-hooks)
    - [Authorizing the request](#authorizing-the-request)
    - [Adding rules from the request](#adding-rules-from-the-request)
    - [Reading the request with the input](#reading-the-request-with-the-input)
- [Validating in a handler](#validating-in-a-handler)
    - [Adding rules in the handler](#adding-rules-in-the-handler)
    - [Adding errors after validation](#adding-errors-after-validation)
- [Filters that ignore bad values](#lenient-input)
- [Available rules](#rules)
    - [Text and choices](#text-and-choices)
    - [Numbers](#numeric-bounds)
    - [Dates and times](#calendar-dates)
    - [Formats](#formats)
    - [Presence and acceptance](#presence-and-acceptance)
    - [Database records](#database-records)
    - [Current password](#current-password)
    - [Files](#files)
- [Conditional rules](#conditional-rules)
- [Nested objects](#nested-objects)
- [Validating lists](#validating-lists)
    - [Contains and distinct](#contains-and-distinct)
    - [Collection keys](#collection-keys)
- [Custom messages and labels](#custom-messages-and-labels)
- [Custom rules](#custom-rules)
    - [Asynchronous checks](#async-rules)
    - [Writing rules by hand](#writing-rules-by-hand)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Every form and API endpoint receives input you can't trust. A sign-up form may arrive without an email address, and an API client may order `-3` of a product. Laravel lets you describe the input you expect as a Rust struct, put rules on its fields, and receive the validated struct in your handler. When the input doesn't pass, Laravel sends the response that fits the request, such as a redirect back to the form with the errors, so your handler sees only input that passed.

Laravel includes rules for text, numbers, dates, formats such as email addresses, files, and database records, and you may write your own. Let's start with a complete example.

<a name="validation-quickstart"></a>
## Validation quickstart

Say your application lets users write blog posts. Your `src/routes/web.rs` file has a route that shows the form and one that stores the post:

```rust
use laravel::prelude::*;

use crate::http::handlers::posts;

pub fn routes(route: &mut Router) {
    route.get("/posts/create", posts::create);
    route.post("/posts", posts::store);
}
```

<a name="typed-input"></a>
### Defining the input

In the handler file, describe the form's input as a struct, and mark it `#[laravel::form]`, which derives `Deserialize` and `Validate` for it. Put each field's rules in a `#[validate(...)]` attribute. Then take `Valid<T>` as the handler's last argument:

```rust
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::Valid;

use crate::models::Post;

#[laravel::form]
#[validate(anyone)]
pub struct StorePost {
    #[validate(required, max_length = 255, unique(Post::title))]
    title: String,
    #[validate(required)]
    body: String,
}

pub async fn store(Valid(form): Valid<StorePost>) -> laravel::Result<Redirect> {
    let post = create!(Post { title: &form.title, body: &form.body }).await?;

    Ok(Redirect::route(show, post.id))
}
```

Your handler runs only when the input fits its type and passes its rules. Otherwise, Laravel sends the user back to the form with the errors, as [Validation responses](#validation-responses) describes. Rules run in the order you write them, and [Available rules](#rules) lists every rule.

`#[validate(anyone)]` says that anyone who can reach the route may submit the form. Every type you validate from a request says who may submit it, so a handler that validates a type without `anyone`, `authenticated`, or an [`authorize` function](#authorizing-the-request) doesn't compile. The rule examples later on this page leave it out.

A `String` field accepts only text, and a number field such as `u32` accepts only numbers that fit it, so you don't need rules for the type. Serde ignores submitted keys that the struct doesn't declare, unless you add `#[serde(deny_unknown_fields)]`.

<a name="optional-fields"></a>
### Optional fields

Declare a field the user may leave out as an `Option`. The global `TrimStrings` and `ConvertEmptyStringsToNull` [middleware](middleware.md) turn an empty text input into `null` before validation runs, and an `Option` field accepts it. The field's other rules still check a value when there is one:

```rust
#[laravel::form]
pub struct StorePost {
    #[validate(required, max_length = 255)]
    title: String,
    #[validate(date)]
    publish_on: Option<laravel::time::civil::Date>,
}
```

Ordinary rules, such as `max_length` and `date`, skip a field that's missing, blank, or `null`. Add `required` when an empty value should fail.

<a name="fields-a-request-may-leave-out"></a>
### Fields a request may leave out

An `Option` field can't tell a field the request left out from one it sent empty. An HTML form sends every field, so that's usually fine. A JSON `PATCH` request, or an Inertia form that sends only what changed, leaves out the fields the user didn't touch. There, a missing field means "keep the current value", and `null` means "clear it".

Declare those fields as `Sometimes<T>`. A field the request leaves out is `Sometimes::Missing`, and validation skips all of its rules, `required` included. A field the request sends is `Sometimes::Present`, and its rules run as usual:

```rust
use laravel::validation::Sometimes;

#[laravel::form]
#[validate(authenticated)]
pub struct EditProfile {
    #[validate(required, max_length = 255)]
    pub name: Sometimes<String>,
    #[validate(max_length = 1000)]
    pub bio: Sometimes<Option<String>>,
}
```

| The request | `name` | `bio` |
| --- | --- | --- |
| Leaves out both fields | `Missing` | `Missing` |
| Sends `name` as `"Taylor"` | `Present("Taylor")` | `Missing` |
| Sends `bio` as `null` or blank | `Missing` | `Present(None)` |
| Sends `name` as `null` or blank | Fails: "The name field is required." | `Missing` |

So `required` on a `Sometimes` field means "not empty, if sent". A `Sometimes<String>` field that the request sends must hold text, even without `required`. To let a sent field be empty, declare it `Sometimes<Option<String>>`, as `bio` does.

In the handler, match on the field or use its helpers. `present()` returns the sent value as an `Option`, `is_missing()` says whether the request left the field out, and `is_null()` says whether a `Sometimes<Option<T>>` field was sent empty. To save the input to a model, add `fills = User` to `#[laravel::form]`, which skips every `Missing` field. [Updating only the fields a request sends](models.md#updating-only-the-fields-a-request-sends) shows the handler.

<a name="bail"></a>
### Stopping on a field's first failure

Sometimes you want to stop checking a field after its first failure. Add `bail` to its rules. Here, if `title` is too long, the `unique` rule doesn't query the database:

```rust
#[validate(bail, required, max_length = 255, unique(Post::title))]
title: String,
```

`bail` stops only its own field. Other fields keep validating, so the user still sees every field that needs fixing. When a [presence rule](#presence-and-acceptance) such as `required` fails, Laravel skips the rest of that field's rules even without `bail`. `prohibited` is the exception.

<a name="validation-responses"></a>
### Validation responses

When validation fails, Laravel responds based on the kind of request:

- A browser form on a route in the `web` group gets a redirect back to the previous page. The errors and the submitted input go in the session, so the form can [show them](#errors-and-old-input).
- An [Inertia](inertia.md#validation-errors) form gets the same redirect, and the page receives the errors in its `errors` prop.
- A request that expects JSON, or a route in the `api` group, gets a `422 Unprocessable Content` with the errors as JSON.
- A browser request to a route without a session can't carry errors through a redirect, so it gets the `422` error page.

The JSON response has a `message` with the first error and a count of the rest, and an `errors` object with each field's messages. Nested fields use dots in their keys:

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

After a failed form redirects back, the next request has the errors and the user's input in the session. Templates read a field's first error with `error`, and its submitted value with `old`, which takes a default:

```html
<!-- resources/views/posts/create.html -->

<label for="title">Title</label>
<input id="title" name="title" value="{{ old('title', '') }}">

{% if error('title') %}
    <p class="error">{{ error('title') }}</p>
{% endif %}
```

Views also receive every error as `errors`, so `errors.title` holds the title's messages. To list every message above the form, loop over the map:

```html
{% if errors %}
    <ul class="errors">
        {% for field, messages in errors|items %}
            {% for message in messages %}
                <li>{{ message }}</li>
            {% endfor %}
        {% endfor %}
    </ul>
{% endif %}
```

[Forms and CSRF](templates.md#forms-and-csrf) shows a complete form. Inertia pages receive each field's first message in the `errors` prop, where Inertia's form helpers read them.

In a handler, [`request.old::<String>("title")`](requests.md#old-input) returns the submitted value as the type you name. It accepts dotted paths, such as `author.name`, and returns `None` when the field wasn't submitted or isn't that type.

Old input never includes passwords or uploaded files, so the user enters those again. Laravel leaves out every [`Password`](hashing.md#password-length) field of the validated type, and any field named `password`, `password_confirmation`, or `current_password`. To keep other fields out of the session, list them with [`dont_flash`](errors.md#keeping-input-out-of-old-input).

<a name="pages-with-several-forms"></a>
### Pages with several forms

When a page has two forms with the same field, such as a login form and a registration form that both have an `email` field, name each form on its input type to keep its errors apart:

```rust
use laravel::hash::Password;

#[laravel::form]
#[validate(anyone, form = "login")]
pub struct Login {
    #[validate(required, email)]
    email: String,
    #[validate(required)]
    password: Password,
}
```

Templates read a named form's messages by passing its name to `error`, and `errors` holds only the default form's errors:

```html
{% if error("email", form="login") %}
    <p class="error">{{ error("email", form="login") }}</p>
{% endif %}
```

Every named form's errors are also in `form_errors`, as in `{% for message in form_errors.login.email %}`. Inertia pages receive a named form's errors under its name, as in `errors.login.email`. JSON responses don't name the form.

When several forms on a page submit the same input type, such as a reply form under each comment, name each form with a hidden `_form` field instead, as in `<input type="hidden" name="_form" value="reply-7">`. When validation redirects back, the submitted name wins over the type's.

<a name="request-hooks"></a>
## Authorization and rules from the request

Most forms need more than rules. An update form should check that the user may change the record, and a rule may depend on who's asking. Implement `ValidatesRequest` on the input type to put that logic next to the rules, rather than in every handler that takes the type.

`ValidatesRequest` has two functions. `authorize` decides who may submit the type, and `rules` adds rules that depend on the request. `Valid<T>` runs both before your handler. Say each `User` has an `is_admin` flag and an `is_premium` plan. Only admins may rename their team, and premium teams get longer names:

```rust
use laravel::prelude::*;
use laravel::validation::{Rule, Rules, Valid, ValidatesRequest};

#[laravel::form]
pub struct UpdateTeam {
    #[validate(required, max_length = 255)]
    name: String,
}

impl ValidatesRequest for UpdateTeam {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        let user: Option<User> = request.user().await?;

        Ok(user.is_some_and(|user| user.is_admin))
    }

    async fn rules(request: &Request, rules: Rules) -> laravel::Result<Rules> {
        let user: Option<User> = request.user().await?;
        let limit = if user.is_some_and(|user| user.is_premium) { 255 } else { 50 };

        Ok(rules.field("name", [Rule::max_length(limit)]))
    }
}

pub async fn update(Valid(team): Valid<UpdateTeam>) -> laravel::Result<Redirect> {
    // Only admins get here, with a name that fits their plan...

    Ok(Redirect::back())
}
```

`authorize` is required, and `rules` is optional. Without `rules`, Laravel validates with the declared rules. A nested type or list item uses its declared rules, so only the type the handler validates needs `ValidatesRequest`.

<a name="authorizing-the-request"></a>
### Authorizing the request

`authorize` runs before validation. If it returns `false`, the request fails with a `403` and the message "This action is unauthorized.", and Laravel doesn't validate the input. `authorize` may load the user, read the route, or resolve services, and `?` works inside it.

To tell the user why you rejected the request, abort with your own message instead of returning `false`:

```rust
async fn authorize(request: &Request) -> laravel::Result<bool> {
    let user: Option<User> = request.user().await?;

    if !user.is_some_and(|user| user.is_admin) {
        laravel::abort!(403, "Only team admins can rename a team.");
    }

    Ok(true)
}
```

You may skip writing `authorize` for the two most common answers:

- `#[validate(anyone)]` lets anyone submit the form, such as a contact form or a login form.
- `#[validate(authenticated)]` lets any logged-in user submit it, such as a change-password form. A guest gets the same response as from the [`Authenticate`](authentication.md#protecting-routes) middleware: a redirect to the login page, or a `401` for a request that expects JSON.

```rust
#[laravel::form]
#[validate(authenticated)]
pub struct UpdateProfile {
    #[validate(required, max_length = 255)]
    name: String,
}
```

A type that also needs a `rules` function implements `ValidatesRequest` itself, with an `authorize` that returns `Ok(true)` or checks the user.

<a name="authorizing-with-a-policy"></a>
#### Authorizing with a policy

When a [policy](authorization.md) decides who may submit a form, name the policy method instead of writing `authorize`. For each record the method takes, pass `route("...")` with the route parameter that names the record:

```rust
use crate::policies::PostPolicy;

#[laravel::form]
#[validate(authorize(PostPolicy::update, route("post")))]
pub struct UpdatePost {
    #[validate(required, max_length = 255)]
    title: String,
}
```

On a route such as `PUT /posts/{post}`, Laravel finds the post and checks `PostPolicy::update` for the current user. A denial gets the policy's response, such as a `403` with its message. The handler may take `post: Post` for the same post without another query. For a method without a record, leave out the arguments, as in `authorize(PostPolicy::create)`. [Authorizing a form](authorization.md#authorizing-a-form) has more.

A type with `#[validate(authorize(..))]` can't have a `rules` function. When it needs one, implement `ValidatesRequest` yourself and call `request.authorize(..)` in `authorize`.

<a name="adding-rules-from-the-request"></a>
### Adding rules from the request

`rules` receives the request and the type's declared rules, and returns the rules to validate with. `field` adds to a field's declared rules, so in `UpdateTeam`, `required` and `max_length = 255` run before the plan's limit. Build on the `rules` argument rather than on `Rules::new()`, which would drop the declared rules.

To read a route parameter in `rules`, use [`route_as`](requests.md#request-path-host-and-method). A parameter that doesn't parse, such as `/teams/omega` for an `i64`, returns a `404`:

```rust
async fn rules(request: &Request, rules: Rules) -> laravel::Result<Rules> {
    let team: i64 = request.route_as("team")?;

    Ok(rules.field("name", [Rule::unique(Team::name).ignore(team)]))
}
```

For this common case, the attribute `unique(Team::name, ignore = route("team"))` is shorter, as [Ignoring a row](#ignoring-a-row) shows.

<a name="reading-the-request-with-the-input"></a>
### Reading the request with the input

`Valid<T>` and `Request` both read the request body, so a handler can't take both. When a handler needs the request too, take `ValidRequest<T>` as the last argument instead. It validates `T` the same way. You may read the input's fields through it, and `request()` returns the request:

```rust
use laravel::auth::Auth;
use laravel::prelude::*;
use laravel::validation::ValidRequest;

pub async fn login(auth: Auth<User>, login: ValidRequest<Login>) -> laravel::Result<Redirect> {
    let ip = login.request().ip();

    // Count the attempt for this email address and IP address...

    auth.attempt(&login.email, &login.password).await?;

    Ok(Redirect::route(dashboard::show, ()))
}
```

[Rate limiting](rate-limiting.md#counting-only-some-attempts) uses this to limit failed logins by email address and IP address.

To take ownership of the input's fields, split it with `into_parts()`, which returns the input and the request:

```rust
let (form, request) = login.into_parts();
```

<a name="validating-in-a-handler"></a>
## Validating in a handler

`Valid<T>` covers most handlers. To decide what happens when validation fails, take the `Request` and call `request.validate::<T>()` instead. With `?`, you get the same responses as `Valid<T>`:

```rust
use laravel::prelude::*;

pub async fn store(request: Request) -> laravel::Result<Redirect> {
    let form: StorePost = request.validate().await?;

    // Store the post...

    Ok(Redirect::back())
}
```

To render your own response, match on the `ValidationError`. This handler returns the form's template fragment with the errors and a `422`, for a page that swaps the form in place:

```rust
use laravel::prelude::*;
use laravel::validation::ValidationError;

pub async fn store(request: Request) -> laravel::Result<Response> {
    let form = match request.validate::<StorePost>().await {
        Ok(form) => form,
        Err(ValidationError::Invalid(errors)) => {
            return Ok(view("posts.create", data! { title => request.string("title") })
                .with_errors(errors)
                .fragment("form")
                .into_response()
                .with_status(StatusCode::UNPROCESSABLE_ENTITY));
        }
        Err(ValidationError::Failed(error)) => return Err(error),
    };

    // Store the post...

    Ok(Redirect::route(index, ()).into_response())
}
```

`ValidationError::Invalid` holds the field errors. `ValidationError::Failed` holds an error that stopped validation, such as a database outage in a [`unique` rule](#database-records). Return it with `?` so that your exception handler reports it.

<a name="adding-rules-in-the-handler"></a>
### Adding rules in the handler

Sometimes a rule needs a value that only the handler has, such as the ID of a record the handler loaded. `request.validate_with` runs the type's rules plus the rules you add in its closure. `Valid<T>` validates before your handler runs, so it can't use the handler's values:

```rust
use laravel::prelude::*;
use laravel::validation::Rule;

use crate::models::Team;

#[laravel::form]
#[validate(anyone)]
pub struct RenameTeam {
    #[validate(required, max_length = 255)]
    name: String,
}

pub async fn rename(Params(team): Params<i64>, request: Request) -> laravel::Result<Redirect> {
    let form: RenameTeam = request
        .validate_with(|rules| rules.field("name", [Rule::unique(Team::name).ignore(team)]))
        .await?;

    // Rename the team...

    Ok(Redirect::back())
}
```

The closure receives the type's rules and returns them. `field` adds to the field's rules, so `required` and `max_length` run first. `validate_with` runs `authorize` and responds to failures as `validate` does.

`Rule::unique` returns a builder, so its rule has a different type from the others. To list it with other rules, use a tuple instead of an array:

```rust
rules.field("name", (Rule::max_length(100), Rule::unique(Team::name).ignore(team)))
```

<a name="adding-errors-after-validation"></a>
### Adding errors after validation

Some checks need more than the rules can express, such as comparing a date with today. To reject the input from your handler, return errors with `invalid!`. The user gets the same response as a failed validation: a redirect back with the errors and old input, or a `422` for a JSON client:

```rust
use laravel::prelude::*;
use laravel::time::{self, civil::Date};
use laravel::validation::{Valid, invalid};

#[laravel::form]
#[validate(authenticated)]
pub struct StoreBooking {
    #[validate(required, date, label = "arrival date")]
    starts_on: Date,
}

pub async fn store(Valid(form): Valid<StoreBooking>) -> laravel::Result<Redirect> {
    if form.starts_on < time::today() {
        invalid!(starts_on => "The arrival date can't be in the past.");
    }

    // Store the booking...

    Ok(Redirect::route(bookings::index, ()))
}
```

`invalid!` returns from the handler, as `return Err(..)` does. Quote a nested field's path, and give a field several messages with a list:

```rust
invalid!(
    password => ["The password is too common.", "The password appeared in a data breach."],
    "items.0.quantity" => "Only 3 are left in stock.",
);
```

To collect errors before you decide, build an `InvalidInput` with `add` and return it when it isn't empty. To send the user somewhere other than back, flash the errors and input yourself, in a handler that takes the `Request`:

```rust
use laravel::validation::InvalidInput;

let mut errors = InvalidInput::new();
errors.add("coupon", "This coupon has expired.");

return Ok(Redirect::to("/cart").with_errors(errors).with_input(request.all()));
```

For a page with [several forms](#pages-with-several-forms), name the form with `errors.for_form("login")`.

<a name="lenient-input"></a>
## Filters that ignore bad values

A list page often reads its filters from the query string, as in `/issues?priority=high&assignee=7`. Users bookmark and share those URLs, so a filter may arrive with a value that's no longer valid. Redirecting back doesn't help a user who opened a bookmark, because there's no previous page with a form to show the error on. It's better to drop the bad filter and show the list.

To do that, add `lenient` to the struct's `#[validate(..)]` attribute. A lenient input leaves out each field that fails its rules or doesn't decode, such as an unknown enum value or `assignee=abc` for an `i64`, and the handler receives the rest:

```rust
use laravel::inertia::{self, Response, props};
use laravel::validation::Valid;

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Priority {
    Low,
    High,
}

#[laravel::form]
#[derive(Serialize)]
#[validate(anyone, lenient)]
pub struct IssueFilters {
    priority: Option<Priority>,
    assignee: Option<i64>,
    #[validate(max_length = 100)]
    q: Option<String>,
    #[serde(default)]
    labels: Vec<i64>,
}

pub async fn index(Valid(filters): Valid<IssueFilters>) -> laravel::Result<Response> {
    // Query the issues that match the filters...

    inertia::render("Issues/Index", props! { filters })
}
```

`/issues?priority=bogus&assignee=7` reaches the handler with `priority` as `None` and `assignee` as `Some(7)`. Every field of a lenient input must be an `Option` or a `Sometimes`, or have `#[serde(default)]`, so it has a value when it's left out. A `Sometimes` field that fails is `Missing`. Authorization still runs, so `authenticated` and `authorize(..)` reject a request as usual.

<a name="rules"></a>
## Available rules

Each rule has a `#[validate(...)]` attribute and a `Rule` constructor with the same name, so `max_length = 100` is `Rule::max_length(100)`. An attribute's list of values is an array in the constructor, as in `one_of("draft", "published")` and `Rule::one_of(["draft", "published"])`. The tables below list the attributes, and `Rule`'s Rustdoc lists the few constructors whose names or arguments differ.

Unless a rule says otherwise, it skips a field that's missing, blank, or `null`.

<a name="text-and-choices"></a>
### Text and choices

| Attribute | Passes when the value is |
| --- | --- |
| `string` | Text. `String` fields have this rule already |
| `min_length = 3` | Text of at least 3 characters |
| `max_length = 255` | Text of at most 255 characters |
| `one_of("draft", "published")` | One of the choices |
| `not_one_of("admin", "root")` | None of the choices |
| `confirmed` | The same as the `<name>_confirmation` field, such as `password_confirmation` |
| `same("email")` | The same as another field |
| `different("username")` | Different from another field |
| `alpha` | Letters only |
| `alpha_num` | Letters and numbers |
| `alpha_dash` | Letters, numbers, dashes, and underscores |
| `ascii` | ASCII characters only |
| `lowercase` | Already lowercase |
| `uppercase` | Already uppercase |
| `starts_with("+1", "+44")` | Starts with one of the prefixes |
| `ends_with(".jpg", ".png")` | Ends with one of the suffixes |
| `doesnt_start_with("_")` | Starts with none of the prefixes |
| `doesnt_end_with(".exe")` | Ends with none of the suffixes |
| `digits = 4` | Exactly 4 digits |
| `digits_between(4, 6)` | Between 4 and 6 digits |
| `min_digits = 4` | At least 4 digits |
| `max_digits = 6` | At most 6 digits |

Lengths count characters, not bytes, and limits are inclusive. `alpha`, `alpha_num`, and `alpha_dash` accept letters from any language, so add `ascii` when a username should use only ASCII. To check each item of a list against choices, use `each(one_of(...))`, as [Validating lists](#validating-lists) shows.

Declare `confirmed` on the original field. You don't need to declare the confirmation field on your struct, unless the handler reads it.

<a name="numeric-bounds"></a>
### Numbers

| Attribute | Passes when the value is |
| --- | --- |
| `min_value = 1` | At least 1 |
| `max_value = 100` | At most 100 |
| `between(0.0, 5.0)` | From 0 to 5, inclusive |
| `gt("minimum")` | Greater than another field |
| `gte("minimum")` | Greater than or equal to another field |
| `lt("price")` | Less than another field |
| `lte("price")` | Less than or equal to another field |
| `decimal(2)` | A number with exactly 2 decimal places |
| `decimal(2, 4)` | A number with 2 to 4 decimal places |
| `multiple_of = 12` | A multiple of 12 |

These rules compare numbers, not text lengths, and they accept numeric text such as `"12.50"`:

```rust
#[laravel::form]
pub struct StoreOrder {
    #[validate(required, min_value = 1, max_value = 100)]
    quantity: u32,
    #[validate(between(0.0, 5.0))]
    rating: Option<f64>,
}
```

<a name="comparing-numeric-fields"></a>
`gt`, `gte`, `lt`, and `lte` always name another field, never a literal number. Use `min_value`, `max_value`, or `between` for a fixed limit. A comparison fails when the other field is missing, so add `required` to that field if clients must send it:

```rust
#[laravel::form]
pub struct PriceRange {
    #[validate(required, min_value = 0, label = "minimum price")]
    minimum: u64,
    #[validate(required, gte("minimum"), label = "maximum price")]
    maximum: u64,
}
```

<a name="decimal-places-and-multiples"></a>
#### Decimal places and multiples

`decimal` counts the decimal places the user wrote. With `decimal(2)`, `"12.50"` passes, while `"12"`, `"12.5"`, and `"12.500"` fail. Add `min_value = 0` if a price can't be negative:

```rust
use laravel::numeric::Decimal;

#[laravel::form]
pub struct StoreProduct {
    #[validate(required, decimal(2), min_value = 0)]
    price: Decimal,
    #[validate(required, multiple_of = 12)]
    quantity: u32,
}
```

For money and other exact amounts, use `laravel::numeric::Decimal` rather than `f64`. `Valid<T>` decodes form text and JSON numbers into a `Decimal` without rounding them, and [databases](database.md#dates-timestamps-and-decimals) store it exactly. An `f64` field receives an approximate value.

<a name="calendar-dates"></a>
### Dates and times

| Attribute | Passes when the value is |
| --- | --- |
| `date` | A real calendar date, such as `2024-02-29` |
| `datetime` | A timestamp with a UTC offset, such as `2024-02-29T09:30:00Z` |
| `date_format("%d/%m/%Y")` | Text in one of the formats |
| `timezone` | A time zone name, such as `America/Chicago` |
| `after("starts_on")` | After another field's date or time |
| `after_or_equal("starts_on")` | On or after another field's date or time |
| `before("ends_on")` | Before another field's date or time |
| `before_or_equal("ends_on")` | On or before another field's date or time |
| `date_equals("starts_on")` | The same as another field's date or time |

An HTML `<input type="date">` submits a date such as `2024-02-29`, which `date` checks. Declare the field as a [`laravel::time::civil::Date`](time.md) to receive a typed date:

```rust
use laravel::time::civil::Date;

#[laravel::form]
pub struct StoreBooking {
    #[validate(required, date, label = "arrival date")]
    starts_on: Date,
    #[validate(required, date, after_or_equal("starts_on"), label = "departure date")]
    ends_on: Date,
}
```

The comparison rules always name another field, never a literal date such as `"tomorrow"`. To check a date against today, compare it in your handler, and return an error with [`invalid!`](#adding-errors-after-validation).

`timezone` accepts a name from the IANA time zone database, such as `America/Chicago` or `UTC`. To get the time zone itself, declare the field as a `String` and pass it to `laravel::time::tz::TimeZone::get(&form.timezone)`.

<a name="date-times"></a>
#### Date-times

`datetime` requires an RFC 3339 timestamp with seconds and a UTC offset, such as `2024-02-29T09:30:00Z` or `2024-02-29T09:30:00-05:00`. Declare the field as a [`laravel::time::Timestamp`](time.md) to receive the instant. Comparison rules compare timestamps as instants, whatever their offsets:

```rust
use laravel::time::Timestamp;

#[laravel::form]
pub struct StoreAppointment {
    #[validate(required, datetime, label = "start time")]
    starts_at: Timestamp,
    #[validate(bail, required, datetime, after("starts_at"), label = "end time")]
    ends_at: Timestamp,
}
```

> [!NOTE]
> An HTML `<input type="datetime-local">` submits a time without an offset, so it can't pass `datetime`. Validate it with `date_format("%Y-%m-%dT%H:%M")`, and choose the time zone in your handler.

<a name="date-formats"></a>
#### Date formats

`date_format` checks text against one or more [strftime formats](https://docs.rs/jiff/latest/jiff/fmt/strtime/index.html), such as `%d/%m/%Y`. The text must be a real date in exactly that format, so `%d/%m/%Y` rejects both `29/02/2023` and `1/02/2024`.

`date_format` doesn't change how the field decodes, so declare it as a `String` and parse it after validation:

```rust
use laravel::time::civil::Date;
use laravel::validation::Valid;

#[laravel::form]
#[validate(authenticated)]
pub struct UpdateProfile {
    #[validate(required, date_format("%d/%m/%Y"))]
    birthday: String,
}

pub async fn update(Valid(form): Valid<UpdateProfile>) -> laravel::Result<Redirect> {
    let birthday = Date::strptime("%d/%m/%Y", &form.birthday)?;

    // Store the birthday...

    Ok(Redirect::back())
}
```

Use `date_format` instead of `date` or `datetime`, not alongside them. The date comparison rules expect `date` or `datetime` values, so they don't work with other formats.

<a name="formats"></a>
### Formats

| Attribute | Passes when the value is |
| --- | --- |
| `email` | An email address |
| `url` | An `http` or `https` URL |
| `url("https", "wss")` | A URL with one of the schemes |
| `uuid` | A UUID in its hyphenated form |
| `uuid = 7` | A UUID of version 7 |
| `ulid` | A ULID |
| `ip` | An IPv4 or IPv6 address |
| `ipv4` | An IPv4 address |
| `ipv6` | An IPv6 address |
| `mac_address` | A MAC address |
| `hex_color` | A color such as `#1e90ff` |
| `json` | JSON text |
| `base64` | Padded Base64 text |
| `regex = r"\A[A-Z]{3}\z"` | Text that matches the pattern |
| `not_regex = r"(?i)admin"` | Text that doesn't match the pattern |

These rules check text and never change it. `email` and `url` check the format only, without a DNS lookup or a request. Use an [asynchronous rule](#async-rules) when you need one:

```rust
#[laravel::form]
pub struct UpdateContact {
    #[validate(required, email)]
    email: String,
    #[validate(url)]
    website: Option<String>,
    #[validate(url("https"), messages(url = "Please enter an HTTPS callback URL."))]
    callback: Option<String>,
}
```

You may decode a checked value into a typed field. IP addresses decode into `std::net::IpAddr`, `Ipv4Addr`, or `Ipv6Addr`. For UUIDs and ULIDs, declare a `laravel::str::Uuid` or `laravel::str::Ulid` field.

<a name="regular-expressions"></a>
#### Regular expressions

Patterns use [Rust regex syntax](https://docs.rs/regex/latest/regex/#syntax), without `/` delimiters. A pattern matches anywhere in the text, so anchor it with `\A` and `\z` to match the whole value:

```rust
#[laravel::form]
pub struct StoreProduct {
    #[validate(required, regex = r"\A[A-Z]{3}-[0-9]{4}\z")]
    sku: String,
}
```

Rust's regex syntax doesn't support look-around or backreferences.

<a name="presence-and-acceptance"></a>
### Presence and acceptance

| Attribute | Passes when the field is |
| --- | --- |
| `required` | Present and not empty. `0` and `false` pass |
| `filled` | Not empty, if it's present |
| `present` | Present, even if empty |
| `missing` | Absent. Even a `null` fails |
| `prohibited` | Absent or empty |
| `accepted` | `"yes"`, `"on"`, `"1"`, `1`, `true`, or `"true"` |
| `declined` | `"no"`, `"off"`, `"0"`, `0`, `false`, or `"false"` |

An empty value is `null`, blank text, or an empty list. Unlike other rules, these rules check fields that are missing or empty. When one fails, Laravel skips the field's later rules. `prohibited` is the exception, so a prohibited field that's also malformed shows both errors. Rules that apply only when another field has a value, such as `required_if`, are in [Conditional rules](#conditional-rules).

Use `accepted` for a checkbox that the user must tick, such as accepting your terms of service. A browser doesn't submit an unchecked checkbox at all, so give an optional checkbox's `bool` field `#[serde(default)]`. Without it, an unchecked box fails with "The newsletter field is required.":

```rust
use laravel::hash::Password;

#[laravel::form]
pub struct Register {
    #[validate(required, email)]
    email: String,
    #[validate(required, min_length = 8, confirmed)]
    password: Password,
    #[validate(accepted)]
    terms: bool,
    #[serde(default)]
    newsletter: bool,
}
```

<a name="database-records"></a>
### Database records

`unique` checks that no row of a table already has the submitted value, such as an email address that's taken. `exists` checks that a row does, such as a category the user picked. Pass the model's column:

```rust
use crate::models::{Category, Post, Tag};

#[laravel::form]
pub struct StorePost {
    #[validate(required, max_length = 255, unique(Post::slug))]
    slug: String,
    #[validate(required, exists(Category::id))]
    category_id: i64,
    #[validate(bail, max_items = 20, each(exists(Tag::id)))]
    tag_ids: Vec<i64>,
}
```

The rules query the model's table on the model's [database connection](database.md), so they need a database driver feature, such as `database-postgres`. The field's type must match the column's type, so a `String` field with `exists(Category::id)` doesn't compile.

For a table without a model, pass the table's name and then the column's name, as in `exists("categories", "id")`. Without a column name, the rule uses the field's Rust name, so `unique("posts")` on `slug` checks `posts.slug`. A table name always queries the default connection.

Each rule checks one value. To check each ID in a list, use `each(exists(..))`. That runs one query per item, so limit the list with `max_items` and add `bail`, which stops a list that's too long before any queries run.

The comparison follows the column's collation. A MySQL column with a case-insensitive collation finds `Taylor@example.com` when the row has `taylor@example.com`, while PostgreSQL compares text exactly.

<a name="ignoring-a-row"></a>
#### Ignoring a row

When users update their profile, their current email address is already in the `users` table, so a plain `unique` rule reports it as taken. Add `ignore = user` to skip the logged-in user's row:

```rust
#[laravel::form]
pub struct UpdateProfile {
    #[validate(required, email, unique(User::email, ignore = user))]
    email: String,
}
```

A page that edits another record has the same problem. On `PUT /teams/{team}`, the team's own row already holds its current name. Add `ignore = route("team")` to skip the team that the URL names:

```rust
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::Valid;

use crate::models::Team;

#[laravel::form(fills = Team)]
#[validate(authenticated)]
pub struct UpdateTeam {
    #[validate(required, unique(Team::name, ignore = route("team")))]
    name: String,
}

// PUT /teams/{team}
pub async fn update(mut team: Team, Valid(input): Valid<UpdateTeam>) -> laravel::Result<Redirect> {
    update!(team { ..input }).await?;

    Ok(Redirect::back())
}
```

The rule finds the team the same way a `team: Team` handler argument does, so it works for a team route that uses a slug. With a table name, the rule can't tell which model `{team}` names, so name it: `unique("teams", "name", ignore = route::<Team>("team"))`.

`ignore = user` reads the user from the session, so it needs a route with a session or a [request guard](authentication.md). When the ID comes from somewhere else, add the rule with `Rule::unique(..).ignore(id)` in a [`rules` function](#adding-rules-from-the-request), or with [`validate_with`](#adding-rules-in-the-handler) for a record that the handler loaded.

<a name="filtering-rows"></a>
#### Filtering rows

`filter` limits a `unique` or `exists` rule to the rows that meet a [query builder condition](queries.md#conditions). This rule accepts only categories that aren't archived:

```rust
use crate::models::Category;

#[laravel::form]
pub struct StorePost {
    #[validate(required, exists(Category::id, filter = Category::archived_at.is_null()))]
    category_id: i64,
}
```

Combine conditions with `&`, `|`, and `!`, as in `filter = Category::active.eq(true) & !Category::hidden.eq(true)`. With a table name, write the condition with `laravel::db::col`, as in `exists("categories", "id", filter = col("archived_at").is_null())`.

On a route that uses [route model binding](models.md#route-model-binding), such as `POST /projects/{project}/issues`, a filter often needs the bound model. Here, an issue's labels must belong to the project in the URL. To compare a column with that project's key, write `route::<Project>("project")` in the condition. The rule finds the project that `{project}` names and compares the column with its key:

```rust
use laravel::prelude::*;
use laravel::validation::Valid;

use crate::models::{Label, Project};

#[laravel::form]
#[validate(authenticated)]
pub struct StoreIssue {
    #[validate(required, max_length = 255)]
    title: String,
    #[serde(default)]
    #[validate(max_items = 10, each(exists(Label::id, filter = Label::project_id.eq(route::<Project>("project")))))]
    label_ids: Vec<i64>,
}

// POST /projects/{project}/issues
pub async fn store(project: Project, Valid(input): Valid<StoreIssue>) -> laravel::Result<Redirect> {
    // Create the issue...

    Ok(Redirect::back())
}
```

A label from another project fails with "The selected label_ids.0 is invalid."

When a condition needs a value from the handler, or a route parameter that isn't a model, add the rule with `validate_with`. Here, an invitation's email must be unique within the team in the route, not across all teams:

```rust
use laravel::prelude::*;
use laravel::validation::Rule;

use crate::models::Member;

#[laravel::form]
#[validate(anyone)]
pub struct StoreInvitation {
    #[validate(required, email)]
    email: String,
}

// POST /teams/{team}/invitations
pub async fn store(Params(team): Params<i64>, request: Request) -> laravel::Result<Redirect> {
    let invitation: StoreInvitation = request
        .validate_with(|rules| {
            rules.field("email", [Rule::unique(Member::email).filter(Member::team_id.eq(team))])
        })
        .await?;

    // Send the invitation...

    Ok(Redirect::back())
}
```

<a name="current-password"></a>
### Current password

`current_password` checks that the field matches the logged-in user's password. Use it on forms that change a user's password or email address:

```rust
use laravel::hash::Password;

#[laravel::form]
pub struct UpdatePassword {
    #[validate(required, current_password)]
    current_password: Password,
    #[validate(required, min_length = 8, confirmed)]
    password: Password,
}
```

The rule fails with "The password is incorrect." for a wrong password and for a guest. Like `ignore = user`, it reads the user from the session or a [request guard](authentication.md).

<a name="files"></a>
### Files

Declare an [uploaded file](requests.md#files) as an `UploadedFile` field, with the file's rules on it. The validated struct holds the file, so the handler may store it:

```rust
use laravel::http::UploadedFile;
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
#[validate(authenticated)]
pub struct UpdateProfile {
    #[validate(required, max_length = 255)]
    name: String,
    #[validate(required, image, max_kilobytes = 2048)]
    avatar: UploadedFile,
    #[validate(mimes("pdf"), max_kilobytes = 10240)]
    resume: Option<UploadedFile>,
}

pub async fn update(Valid(form): Valid<UpdateProfile>) -> laravel::Result<Redirect> {
    let path = form.avatar.store("avatars").disk("public").await?;

    // Save the avatar's path...

    Ok(Redirect::back())
}
```

Use `Option<UploadedFile>` for an optional file. For an `<input type="file" multiple>` named `photos[]`, use `Vec<UploadedFile>`, and the rules check every file. `min_items` and `max_items` limit how many files the list holds.

| Attribute | Passes when the field is |
| --- | --- |
| `file` | An uploaded file |
| `image` | A JPEG, PNG, GIF, BMP, or WebP image |
| `mimes("pdf", "zip")` | A file in one of these formats, named by extension |
| `mime_types("video/*")` | A file of one of these MIME types. `video/*` accepts any video |
| `extensions("csv")` | A file whose name has one of these extensions |
| `min_kilobytes = 10` | A file of at least 10 kilobytes |
| `max_kilobytes = 2048` | A file of at most 2,048 kilobytes |

`image`, `mimes`, and `mime_types` check the file's contents, not the name the user gave it, so a renamed text file fails `image`. SVG fails `image`, because an SVG can carry scripts. Formats without a signature, such as CSV, fail these rules, so check them with `extensions`, which trusts the file's name.

The [`LimitUploads`](middleware.md#body-size) middleware rejects a form that's too large before validation reads it, so set its limit above your largest `max_kilobytes`.

<a name="conditional-rules"></a>
## Conditional rules

Some fields matter only when another field has a certain value. A shipping address is required when the customer wants delivery, and pickup instructions make no sense then. Declare such fields as `Option`, so they may be absent when their condition doesn't apply:

```rust
#[laravel::form]
pub struct StoreShipment {
    #[validate(required, one_of("ship", "pickup"))]
    delivery: String,
    #[validate(required_if("delivery", "ship"))]
    address: Option<String>,
    #[validate(prohibited_if("delivery", "ship"))]
    pickup_notes: Option<String>,
}
```

| Attribute | The field is required, or must be empty |
| --- | --- |
| `required_if("delivery", "ship")` | Required when `delivery` is `ship` |
| `required_unless("delivery", "pickup")` | Required unless `delivery` is `pickup` |
| `required_with("phone", "email")` | Required when any of the fields isn't empty |
| `required_with_all("phone", "email")` | Required when none of the fields is empty |
| `required_without("phone", "email")` | Required when any of the fields is empty |
| `required_without_all("phone", "email")` | Required when all of the fields are empty |
| `required_if_accepted("terms")` | Required when the field is [accepted](#presence-and-acceptance) |
| `required_if_declined("terms")` | Required when the field is declined |
| `prohibited_if("delivery", "pickup")` | Empty when `delivery` is `pickup` |
| `prohibited_unless("delivery", "ship")` | Empty unless `delivery` is `ship` |
| `prohibited_if_accepted("terms")` | Empty when the field is accepted |
| `prohibited_if_declined("terms")` | Empty when the field is declined |
| `prohibits("phone", "email")` | The other fields must be empty when this one isn't |
| `accepted_if("delivery", "ship")` | Accepted when `delivery` is `ship` |
| `declined_if("delivery", "ship")` | Declined when `delivery` is `ship` |

Each `required` and `prohibited` rule has `present` and `missing` forms too, which ask whether a field was submitted at all, rather than whether it's empty: `present_if`, `present_unless`, `present_with`, `present_with_all`, `missing_if`, `missing_unless`, `missing_with`, and `missing_with_all`.

A field name refers to a field of the same struct, so in a list of addresses, `"country"` means the same address's country. Dotted names reach into nested objects, as in `"address.country"`. Use the field's submitted name, after any serde rename.

Text values must match exactly. A boolean or number value also matches its form spelling, so `required_if("enabled", true)` matches a checkbox's `"on"`, and `required_if("count", 2)` matches `"2"`.

A conditional rule doesn't remove a field. A field that isn't an `Option` must still decode when its condition doesn't apply.

<a name="nested-objects"></a>
## Nested objects

Forms often group related fields, such as the shipping and billing addresses of a checkout form. Declare the group as its own type marked `#[laravel::form]`, and a field of that type applies the type's rules:

```rust
#[laravel::form]
pub struct StoreOrder {
    shipping: Address,
    #[validate(required)]
    billing: Option<Address>,
}

#[laravel::form]
pub struct Address {
    #[validate(required, max_length = 255)]
    street: String,
    #[validate(required)]
    city: String,
    country: String,
    #[validate(required_if("country", "US"))]
    postal_code: Option<String>,
}
```

Errors use dotted paths, such as `shipping.city` and `billing.postal_code`. A form submits nested fields with brackets, as in `shipping[city]`. The field's own rules, such as `required` on `billing`, run before the child's rules. Only the top-level type says who may submit it.

A field of a generic type, as in `struct Page<T> { item: T }`, needs a bare `#[validate]` to apply `T`'s rules.

<a name="validating-lists"></a>
## Validating lists

An order has a list of items, and a post has a list of tags. A `Vec` field of a type marked `#[laravel::form]` validates every item with that type's rules. For a list of text or numbers, put the item rules in `each(...)`:

```rust
use crate::models::Product;

#[laravel::form]
pub struct StoreOrder {
    #[validate(required, max_items = 50)]
    items: Vec<OrderItem>,
    #[validate(max_items = 10, distinct, each(required, max_length = 50))]
    tags: Vec<String>,
}

#[laravel::form]
pub struct OrderItem {
    #[validate(required, exists(Product::id))]
    product_id: i64,
    #[validate(required, min_value = 1)]
    quantity: u32,
}
```

Rules outside `each(...)` apply to the list itself, so `required` rejects an empty list. Errors use paths such as `items.2.quantity` and `tags.3`. Forms submit lists with brackets, as in `tags[]=rust` or `items[0][quantity]=2`, and JSON clients send arrays.

| Attribute | Passes when the list |
| --- | --- |
| `min_items = 1` | Has at least 1 item |
| `max_items = 10` | Has at most 10 items |
| `distinct` | Has no duplicate items |
| `contains("editor")` | Includes every one of the values |
| `doesnt_contain("admin")` | Includes none of the values |
| `list` | Has keys `0`, `1`, `2`, and so on, in order |

`Option<Vec<T>>` accepts a missing list, and `Vec<Option<T>>` accepts `null` items.

<a name="contains-and-distinct"></a>
### Contains and distinct

`contains`, `doesnt_contain`, and `distinct` compare items exactly. Text is case-sensitive, and `1` and `"1"` are different, so write `contains("1")` for a form field, where every value is text:

```rust
#[laravel::form]
pub struct UpdateRoles {
    #[validate(required, contains("member"), doesnt_contain("owner"), distinct)]
    roles: Vec<String>,
}
```

<a name="collection-keys"></a>
### Collection keys

For a map of settings, `allowed_keys` rejects keys you don't expect, and `required_keys` requires some keys to exist:

```rust
use std::collections::BTreeMap;

#[laravel::form]
pub struct UpdatePreferences {
    #[validate(required, allowed_keys("theme", "locale"), required_keys("theme"))]
    preferences: BTreeMap<String, String>,
}
```

`{"preferences": {"theme": "dark"}}` passes. An `admin` key fails `allowed_keys`, and sending only `locale` fails `required_keys`. `required_keys` doesn't require the field itself, so add `required` for that.

<a name="custom-messages-and-labels"></a>
## Custom messages and labels

Every built-in rule has an English message with the field's name filled in, such as "The email field is required." Use `label` to give the field a friendlier name, and `messages(...)` to replace a rule's message:

```rust
#[laravel::form]
pub struct StoreUser {
    #[validate(
        required,
        email,
        label = "email address",
        messages(required = "Please enter your :attribute.")
    )]
    email: String,
}
```

A missing email now reads "Please enter your email address.", and an invalid one reads "The email address field must be a valid email address." Labels change only the message, not the field's key in `errors`. Rules that name another field, such as `after("starts_on")`, use that field's label too.

For a list, put the list's settings on the field and the items' settings inside `each(...)`:

```rust
#[laravel::form]
pub struct StoreArticle {
    #[validate(
        max_items = 10,
        messages(max_items = "Choose at most :max tags."),
        each(required, label = "tag", messages(required = "Tag #:position can't be blank."))
    )]
    tags: Vec<String>,
}
```

Messages may use these placeholders:

| Placeholder | Value |
| --- | --- |
| `:attribute` | The field's label. Without one, its name in words, so `last_name` reads "last name" |
| `:Attribute`, `:ATTRIBUTE` | The label with its first letter capitalized, or in capitals |
| `:min`, `:max`, `:digits` | The rule's limits or digit count |
| `:other`, `:date` | The label of the field that a rule compares with |
| `:value`, `:values` | The value or values that a rule compares with |
| `:format` | The formats of `date_format` |
| `:index`, `:position` | The list item's index, from 0, or its position, from 1 |

You may also replace the messages for a field's type, without declaring a rule. `messages(integer = "Enter a whole number.")` replaces the message for a `u32` field that receives `"two"`. The type messages are `integer`, `numeric`, `boolean`, `string`, `array`, and `selected` for an enum choice that doesn't exist.

When you [write rules by hand](#writing-rules-by-hand), set labels and messages on `Rules`:

```rust
Rules::new()
    .field("email", [Rule::required(), Rule::string(), Rule::email()])
    .label("email", "email address")
    .message("email", "required", "Please enter your :attribute.")
```

<a name="custom-rules"></a>
## Custom rules

When the built-in rules don't cover a check, write your own. Implement `ValidationRule` and use the rule in `#[validate(...)]`. You don't register it anywhere:

```rust
use laravel::validation::{Field, RuleError, ValidationRule};

pub struct Slug;

impl ValidationRule for Slug {
    async fn validate(&self, field: &Field<'_>) -> Result<(), RuleError> {
        match field.value.and_then(|value| value.as_str()) {
            Some(value) if value.chars().all(|c| c.is_ascii_lowercase() || c == '-') => Ok(()),
            _ => Err(field.reject("The :attribute field must be a slug.")),
        }
    }
}

#[laravel::form]
pub struct StoreArticle {
    #[validate(required, max_length = 100, Slug)]
    slug: String,
}
```

A custom rule is any Rust expression, such as `Slug`, `my_package::Slug`, or `Slug::new().max_length(50)`. When you write rules by hand, wrap it with `Rule::custom(Slug)`.

`Field` gives the rule what it needs to check:

- `value` is the submitted value, or `None` when the field is missing.
- `name` is the field's path, such as `items.7.slug`.
- `get("other")` reads another field of the same struct.
- `input` is the whole request's input.

Return `Ok(())` to accept the value, or `Err(field.reject(message))` to reject it. The message may use `:attribute` and the other field placeholders. To fill in placeholders of your own, pass a `Message`, as in `Message::new("The :attribute must start with :prefix.").with("prefix", "+44")`.

To let users replace your rule's message, give the rule a name. Then `messages(...)` can name it, as for a built-in rule:

```rust
#[validate(required, slug = Slug, messages(slug = "Choose a valid :attribute."))]
slug: String,
```

Like the built-in rules, a custom rule skips a field that's missing, blank, or `null`. To check those values too, return `true` from the rule's `implicit` method.

<a name="async-rules"></a>
### Asynchronous checks

Rules are async, so a rule may query the database or send an HTTP request, and return their errors with `?`. Say your application keeps a `BlockedDomain` model of email domains it doesn't accept for sign-ups. A `unique(BlockedDomain::domain)` rule would compare the whole address with the column, so this rule looks up only the part after the `@`:

```rust
use laravel::validation::{Field, RuleError, ValidationRule};

use crate::models::BlockedDomain;

pub struct AllowedEmailDomain;

impl ValidationRule for AllowedEmailDomain {
    async fn validate(&self, field: &Field<'_>) -> Result<(), RuleError> {
        let Some((_, domain)) = field.value.and_then(|value| value.as_str()?.rsplit_once('@')) else {
            return Ok(());
        };

        let blocked = BlockedDomain::query()
            .filter(BlockedDomain::domain.eq(domain.to_lowercase()))
            .exists()
            .await?;

        if blocked {
            return Err(field.reject("The :attribute uses a domain we don't accept."));
        }

        Ok(())
    }
}

#[laravel::form]
pub struct Register {
    #[validate(bail, required, email, AllowedEmailDomain)]
    email: String,
}
```

Put cheap rules first and add `bail`, so input that's already invalid never reaches the query. An error returned with `?`, such as a database outage, stops validation and reaches your exception handler, rather than showing up as a field error. When the value itself is what you look up, use the built-in [`unique` and `exists`](#database-records) rules instead.

<a name="writing-rules-by-hand"></a>
### Writing rules by hand

When `#[validate(...)]` attributes can't describe your type, derive only `Deserialize`, and implement `Validate` yourself. `declared_rules` returns the rules for each field, using dots for nested fields, such as `address.city`:

```rust
use laravel::validation::{Rule, Rules, Validate};

impl Validate for StorePost {
    fn declared_rules() -> Rules {
        Rules::new()
            .field("title", [Rule::required(), Rule::string(), Rule::max_length(255)])
            .field("subtitle", [Rule::string(), Rule::max_length(255)])
            .nullable("subtitle")
    }
}
```

A hand-written `Validate` doesn't infer rules from field types, so add `Rule::string()` and `.nullable(..)` yourself. To validate a request with the type, implement `ValidatesRequest` too. Each attribute in [Available rules](#rules) has a `Rule` constructor of the same name.

To check a JSON object that didn't come from a request, pass its `serde_json::Map` to `rules.validate(&input).await`. It returns the same `ValidationError` as `request.validate()`.

<a name="testing"></a>
## Testing

The application's [test client](testing.md) has assertions for validation errors. They read the errors from a JSON response or from the session after a redirect:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn a_post_needs_a_title(app: Application) {
    app.post("/posts")
        .json(json!({ "title": "", "body": "Hello, world." }))
        .await
        .assert_status(422)
        .assert_invalid(&["title"])
        .assert_invalid_messages(&[("title", "required")])
        .assert_valid(&["body"]);
}
```

`assert_invalid_messages` checks that each field has an error containing the text. `assert_valid(&[])` checks that there were no errors at all. For a page with [several forms](#pages-with-several-forms), check a named form's errors with `assert_invalid_in("login", &["email"])`.
