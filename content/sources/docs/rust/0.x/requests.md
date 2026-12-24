# Requests

- [Introduction](#introduction)
- [Accessing the request](#accessing-the-request)
- [Request path, host, and method](#request-path-host-and-method)
- [Request headers](#request-headers)
- [Content negotiation](#content-negotiation)
- [Cookies](#cookies)
- [Input](#input)
    - [Retrieving input](#retrieving-input)
    - [Query string input](#query-string-input)
    - [The raw body and JSON](#the-raw-body-and-json)
    - [Old input](#old-input)
- [Files](#files)
    - [Retrieving uploaded files](#retrieving-uploaded-files)
    - [File names, types, and extensions](#file-names-types-and-extensions)
    - [Keeping uploaded files](#keeping-uploaded-files)
- [Typed, validated input](#typed-validated-input)
- [Input in middleware](#input-in-middleware)
    - [Transforming input](#transforming-input)

<a name="introduction"></a>
## Introduction

Laravel's `Request` type lets you work with the HTTP request your application is currently handling. Through it, you may read the request's URL, headers, and cookies, as well as the input and files the client submitted. For example, a sign-up form's handler might read the name and email address the user typed, and an API endpoint might read the JSON its client sent.

For most forms and API endpoints, you won't need the `Request` itself. Instead, you may describe the input you expect as a struct, and Laravel validates the input before your handler runs.

<a name="accessing-the-request"></a>
## Accessing the request

Sometimes a handler needs more than a form's fields, such as a header, a cookie, or the request's URL. To get the current request in a handler, take a `Request` argument:

```rust
use laravel::prelude::*;

pub async fn store(request: Request) -> laravel::Result<Redirect> {
    let locale = request.header("accept-language").unwrap_or("en");

    // Store the user...

    Ok(redirect!(users::index))
}
```

Laravel reads the request's body before your handler runs, so JSON and form input are ready to use. Because it reads the body, a `Request` argument must be the handler's last argument. If your handler also takes route parameters or other arguments, put them before the request:

```rust
use laravel::prelude::*;

pub async fn update(Params(id): Params<u64>, request: Request) -> laravel::Result<Redirect> {
    // Update the user with the given ID...

    Ok(redirect!(users::index))
}
```

<a name="request-path-host-and-method"></a>
## Request path, host, and method

Your handlers will often need to know where a request was sent. For example, you might highlight the current page in your navigation based on the request's path, or build a link from its full URL. The request provides several methods for reading its path, URL, host, and method:

```rust
use laravel::http::Method;

request.path();      // "/users/1"
request.url();       // "https://example.com/users/1", without the query string
request.full_url();  // "https://example.com/users/1?tab=posts"
request.origin();    // "https://example.com"
request.host();      // "example.com"
request.is_secure(); // Whether it was made over HTTPS
request.ip();        // The client's IP address, as an `IpAddr`, such as 203.0.113.5
request.ip_network(); // The IPv4 address or IPv6 network, such as "2001:db8::/64"

if request.method() == Method::POST {
    // ...
}
```

To check whether the path matches a pattern, use `resembles`. A `*` matches any part of the path, so `admin/*` matches `/admin/users` and `/admin/users/1`:

```rust
if request.resembles("admin/*") {
    // ...
}
```

If your application runs behind a load balancer, `ip`, `host`, and `is_secure` describe the load balancer's request to your application, not the client's original request. Once you [trust the load balancer as a proxy](middleware.md#trusting-proxies), they describe the client's request instead.

Sometimes you'll want to link to the current page with a different query string (for sorting a list or moving between pages, for example). Use `full_url_with_query` to add or replace query parameters, and `full_url_without_query` to remove them. For example, on `https://example.com/users?page=2`:

```rust
// "https://example.com/users?page=2&sort=name"
request.full_url_with_query([("sort", "name")]);
request.full_url_without_query(["page"]);        // "https://example.com/users"
```

To learn more about reading a route parameter or checking which route matched the request (for example, in a middleware), check out the routing guide's section on [accessing the current route](routing.md#accessing-the-current-route).

<a name="request-headers"></a>
## Request headers

To read a header the client sent (like the `User-Agent` of the browser that made the request), use `header`. It returns `None` when the client didn't send the header. If your API authenticates clients with tokens, `bearer_token` reads the token from an `Authorization: Bearer` header:

```rust
let agent = request.header("user-agent"); // Option<&str>
let token = request.bearer_token();       // Option<&str>
```

Sometimes you'll need every header the client sent, for example to log what a webhook provider sends you while you set up its integration. For that, use `headers`, which returns the request's `HeaderMap`. You may loop over the map to read each header's name and value. A header's value may contain bytes that aren't text, so convert it with `to_str`, which fails for those values:

```rust
for (name, value) in request.headers() {
    tracing::info!(
        header = %name,
        value = value.to_str().unwrap_or("(not text)"),
        "Webhook header",
    );
}
```

The map may also hold several values for one header name (for example, when a client sends an `Accept` header more than once). To read all of them, use `get_all`:

```rust
for value in request.headers().get_all("accept") {
    // ...
}
```

<a name="content-negotiation"></a>
## Content negotiation

Sometimes one URL serves several kinds of clients, such as a browser that wants an HTML page and a script that wants JSON. Each client lists the types of response it can handle in its `Accept` header, and the request offers a few methods for reading that list.

To check whether the client accepts a type at all, use `accepts`. For example, before you offer a CSV export of a report, you might check that the client can receive CSV:

```rust
if request.accepts(&["text/csv"]) {
    // Offer the CSV export...
}
```

To respond in whichever format the client prefers, pass the types you offer to `prefers`. It follows the order and quality values in the client's `Accept` header, and returns `None` when the client accepts none of your types. For example, this handler serves a documentation page as Markdown to AI agents that ask for Markdown, and as HTML to browsers:

```rust
use laravel::http::header;
use laravel::prelude::*;

pub async fn show(request: Request) -> Response {
    let markdown = "# Installation\n\nRun `cargo install laravel-rust-cli`.";

    match request.prefers(&["text/html", "text/markdown"]) {
        Some("text/markdown") => {
            ([(header::CONTENT_TYPE, "text/markdown")], markdown).into_response()
        }
        _ => view("docs.page", data! { markdown }).into_response(),
    }
}
```

If you only need to know whether the client wants JSON, use `wants_json`. It returns `true` when the type the client prefers most is JSON (like an API client that sends `Accept: application/json`). For example, this handler returns the posts as JSON to API clients, and as a page to everyone else:

```rust
use laravel::prelude::*;

use crate::models::Post;

pub async fn index(request: Request) -> laravel::Result<Response> {
    let posts = Post::all().await?;

    if request.wants_json() {
        return Ok(Json(posts).into_response());
    }

    Ok(view("posts.index", data! { posts }).into_response())
}
```

Browsers and some frontend libraries, including Inertia, can load a page before the user clicks a link to it, so the page appears instantly when they do. These requests carry a `Sec-Purpose: prefetch` or `Purpose: prefetch` header, and `prefetch` returns `true` for them. The user may never see a prefetched page, so skip side effects such as counting a page view:

```rust
if !request.prefetch() {
    // Count the page view...
}
```

<a name="cookies"></a>
## Cookies

To read a cookie the browser sent, like the color theme a user picked, use `cookie`. On routes in the `web` group, Laravel encrypts your cookies, so `cookie` returns the decrypted value. If the browser changed the cookie's value, `cookie` returns `None`:

```rust
let theme = request.cookie("theme"); // Option<String>
```

To learn more about setting and deleting cookies, check out the cookies guide's section on [sending cookies](cookies.md#sending-cookies).

<a name="input"></a>
## Input

<a name="retrieving-input"></a>
### Retrieving input

To read input from a submitted form or JSON request body, define a struct for the fields your handler expects. Defining a struct keeps your handler focused on the fields it asks for and prevents query string parameters from bleeding into form or JSON payloads. When those fields need validation rules such as a maximum length, use [`Valid<T>`](#typed-validated-input). When you don't need validation rules, mark the struct with `#[laravel::input]` and deserialize the body directly with `parse`:

```rust
use laravel::prelude::*;

#[laravel::input]
pub struct NewUser {
    name: String,
    email: String,
    #[serde(default)]
    subscribe: bool,
}

pub async fn store(request: Request) -> laravel::Result<Redirect> {
    let user: NewUser = request.parse()?;

    // Store the user...

    Ok(redirect!(users::index))
}
```

When reading HTML form submissions, `parse` automatically converts text fields into the types on your struct, turning `age=42` into a `u32` or a checked checkbox's `"on"` value into `true`. Because browsers omit unchecked checkboxes from form submissions, mark checkbox `bool` fields with `#[serde(default)]` so they default to `false`. For optional fields that may be omitted or `null`, wrap the field's type in `Option`.

Nested form fields deserialize into nested structs and lists, as JSON objects and arrays do. So `address[city]` fills the `city` field of an `address` struct, and `items[0][sku]` fills the `sku` of the first item in an `items` list.

If the input doesn't fit your type, `parse` fails with an [`InvalidInput`](errors.md#invalid-input) error, which names every wrong field with a message like "The email field is required." Laravel responds to this error as it does to failed validation: it redirects a browser back to the form, and gives other clients a `422` response. These are the same English messages Laravel's validation rules use. If you'd like to change a message, or give a field a friendlier name, use `Valid<T>` instead. To learn more, check out the validation guide's section on [custom messages and labels](validation.md#custom-messages-and-labels).

Laravel's default middleware trim whitespace from every input value except passwords, and turn empty strings into `null`. They do this for the query string and the body alike. To learn more about turning either one off or exempting a field, check out the middleware guide's section on [customizing the defaults](middleware.md#customizing-the-defaults).

<a name="query-string-input"></a>
### Query string input

A search or listing page usually reads its filters from the query string, like `/products?status=archived&max_price=50`. Mark a struct with `#[laravel::query]` and take a `Query<T>` argument in your handler. It reads only the query string, ignoring any body the request has, and parses text into dates, enums, numbers, and other typed fields:

```rust
use laravel::prelude::*;
use laravel::time::civil::Date;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Status {
    Active,
    Archived,
}

#[laravel::query]
pub struct ProductFilters {
    #[default]
    q: String,
    #[default = 1]
    #[validate(min_value(1))]
    page: u32,
    status: Option<Status>,
    max_price: Option<f64>,
    since: Option<Date>,
}

pub async fn index(Query(filters): Query<ProductFilters>) -> String {
    let max_price = filters.max_price.unwrap_or(100.0);

    // List the products...

    format!("Page {} for '{}' up to {max_price}", filters.page, filters.q)
}
```

`#[laravel::query]` is lenient for every field with a fallback (`Option<T>`, `#[default]`, or `#[default = value]`). When a user submits a blank search form (`?q=&page=`) or opens a stale bookmark (`?status=deleted&page=abc`), Laravel drops the bad parameter and uses `None` or the field's default instead of failing the page. You may also attach `#[validate(..)]` rules, like `#[validate(min_value(1))]` above, so `?page=0` falls back to `1`.

A field without `Option` or `#[default]` is required, such as `code: String` on an OAuth callback. If a required parameter is missing, blank, or invalid, Laravel returns `400 Bad Request` with an [`InvalidInput`](errors.md#invalid-input) error. On a route in the `web` group, a browser receives an HTML error page rather than a redirect. Requests that expect JSON and all requests to routes in the `api` group receive a JSON response that lists each field's errors.

Because `Query<T>` doesn't read the request body, it may appear in any position in your handler's arguments, including before `Valid<T>` or `Request`. When your handler already takes `Request`, you may also call `request.query::<ProductFilters>().await?` directly.

<a name="the-raw-body-and-json"></a>
### The raw body and JSON

`Valid<T>` and `request.parse()` only read named fields, so they can't read a JSON body whose top level is an array or a single value (`[{"sku": "A"}]`). To deserialize the JSON body directly into a list or a single value, use `request.json()` instead:

```rust
use laravel::prelude::*;

#[laravel::input]
pub struct Item {
    sku: String,
    quantity: u32,
}

pub async fn import(request: Request) -> laravel::Result<String> {
    let items: Vec<Item> = request.json()?;

    // Import the items...

    Ok(format!("Imported {} items", items.len()))
}
```

If the body isn't JSON, `json` fails with a `400` error. If the JSON doesn't fit your type, it fails with a `422` error that names the field (for example, "The 1.sku field is required." for a second item with no `sku`).

Sometimes you need the exact bytes the client sent, for example to verify the signature on a webhook from Stripe. For that, use `content`. It returns the body exactly as the client sent it, before Laravel parses it or trims any whitespace. For a JSON body, that's the JSON text (`{"name":"  Taylor  "}`). For a URL-encoded form, it's the encoded text (`name=++Taylor++`). A request without a body gives you an empty value. For a `multipart/form-data` body, `content` returns `None`, because Laravel saves uploaded files to disk rather than keeping the body in memory:

```rust
let payload = request.content().or_abort(400)?;
let signature = request.header("stripe-signature").or_abort(400)?;

// Verify the signature against the payload...
```

<a name="old-input"></a>
### Old input

When a form fails validation, Laravel flashes the form's input to the session, so you can fill the form back in with what the user typed. Your templates usually read this old input with `old`. To learn more, check out the validation guide's section on [displaying errors and old input](validation.md#errors-and-old-input).

If you'd like to read old input in a handler instead, call `old` on the request with the type you expect. It returns `None` when the field is absent, when its value isn't the type you asked for, or when the request has no session:

```rust
let name: Option<String> = request.old("name");
let tags = request.old::<Vec<String>>("tags").unwrap_or_default();
```

To flash input yourself (for example, after a check of your own fails), redirect back with the request's input:

```rust
return Ok(Redirect::back().with_input(&request));
```

> [!NOTE]
> If your application uses [Inertia](inertia.md), you don't need old input. Inertia forms keep the user's input in the browser.

<a name="files"></a>
## Files

<a name="retrieving-uploaded-files"></a>
### Retrieving uploaded files

When a user uploads an avatar or attaches photos to a post, the files arrive in a `multipart/form-data` body. Receive each upload as an `UploadedFile` field on a [validated struct](validation.md#files) alongside the form's other fields, and place the file's validation rules directly on that field:

```rust
use laravel::http::UploadedFile;
use laravel::prelude::*;

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateProfile {
    #[validate(required, max_length(255))]
    name: String,
    #[validate(image, max_kilobytes(2048))]
    avatar: Option<UploadedFile>,
}

pub async fn update(Valid(form): Valid<UpdateProfile>) -> laravel::Result<Redirect> {
    if let Some(avatar) = form.avatar {
        // ...
    }

    Ok(Redirect::back())
}
```

Use `Option<UploadedFile>` for a file the user may leave out. If the user doesn't choose a file before submitting the form, the field is `None`. For a `multiple` file input named `photos[]`, use `Vec<UploadedFile>`, which holds the files in the order the user chose them.

By default, a form with uploads may be up to 16 MB, and may upload at most 20 files. If a route accepts larger files, give it a [`LimitUploads`](middleware.md#body-size) middleware of its own (`.middleware(LimitUploads::megabytes(100))`). To allow more files, set the `SERVER_MAX_FILE_UPLOADS` environment variable. A form over either limit gets a `413` response before your handler runs.

<a name="file-names-types-and-extensions"></a>
### File names, types, and extensions

An `UploadedFile` tells you about the file the user uploaded, including its size and type:

```rust
let name = avatar.client_name();          // "Taylor's photo.PNG"
let size = avatar.size();                 // In bytes
let content_type = avatar.content_type(); // Some("image/png")
let extension = avatar.extension();       // Some("png")
```

Laravel determines `content_type` and `extension` by reading the first few bytes of the file, not by trusting the name the user gave it. Most formats, such as PNG images and PDFs, begin with a recognizable signature. Text formats like CSV and plain text files don't have one, so both methods return `None` for them. To accept a CSV upload, check its name with the `extensions` rule instead, as the validation guide's section on [files](validation.md#files) shows.

> [!WARNING]
> `client_name`, `client_extension`, and `client_content_type` return what the user's browser claimed. Never trust them to decide what a file is, and never use the client name as a path.

Sometimes you'll want to read an uploaded file's contents yourself, for example to import the contacts in a CSV file. For a small file, `bytes` reads the whole file into memory. For example, this handler reads each row of an uploaded CSV:

```rust
use laravel::http::UploadedFile;
use laravel::prelude::*;

#[laravel::input]
#[validate(authenticated)]
pub struct ImportContacts {
    #[validate(required, extensions("csv"), max_kilobytes(1024))]
    contacts: UploadedFile,
}

pub async fn import(Valid(form): Valid<ImportContacts>) -> laravel::Result<Redirect> {
    let bytes = form.contacts.bytes().await?;
    let contents = String::from_utf8_lossy(&bytes);

    for row in contents.lines() {
        // Import the contact...
    }

    Ok(Redirect::back())
}
```

For a large file, you may not want to load it all into memory at once. Laravel saves each upload to a temporary file, and `path` returns where that file is, so you may pass it to a library that reads the file itself (like a CSV parser):

```rust
let path = form.contacts.path(); // &Path
```

<a name="keeping-uploaded-files"></a>
### Keeping uploaded files

Laravel saves each upload in a temporary directory, and deletes it once the request is done. To keep an upload, store it on one of your [filesystem disks](filesystem.md) with `store`. Pass the directory to store the file in, and Laravel gives the file a unique, randomly generated name:

```rust
let path = avatar.store("avatars").disk("public").await?;
```

`store` returns the file's path on the disk, which you may save in your database to find the file again later. If you leave out `.disk(..)`, Laravel stores the file on your default disk.

If you'd like to choose the file's name yourself, use `store_as` and pass the name after the directory:

```rust
let path = avatar.store_as("avatars", "profile.png").disk("public").await?;
```

To learn more about storing uploads, including validating an upload first, check out the file storage guide's section on [file uploads](filesystem.md#file-uploads).

<a name="typed-validated-input"></a>
## Typed, validated input

To receive a form's fields or a JSON body as a type of your own, describe them in a struct marked with `#[laravel::input]`, and take a `Valid<T>` argument in your handler. For example, this handler receives a new user's name and email address:

```rust
use laravel::prelude::*;

#[laravel::input]
#[validate(anyone)]
pub struct NewUser {
    #[validate(required, max_length(100))]
    name: String,
    #[validate(required, email)]
    email: String,
}

pub async fn store(Valid(user): Valid<NewUser>) -> Redirect {
    // Store the user...

    redirect!(users::index)
}
```

Your handler only runs when the input fits the struct and passes its rules. Otherwise, Laravel redirects a browser back to the form with the errors and the input the user typed, and an API client gets a `422` JSON response that lists the errors. `Valid<T>` reads the request's body, so it must be the handler's last argument. To learn more about the rules you may use, check out the [validation guide](validation.md).

<a name="input-in-middleware"></a>
## Input in middleware

[Middleware](middleware.md) receive a `Request` too. The request doesn't read its body until something asks for it, so a middleware won't see the fields of a form or JSON body at first. To read body input in a middleware, call `load_input` first and then deserialize the fields you need with `parse`. For example, this middleware logs the email address of every login attempt:

```rust
use laravel::http::{Next, Request, Response, middleware};

#[laravel::input]
struct LoginAttempt {
    email: Option<String>,
}

#[middleware]
pub async fn log_login_attempts(
    mut request: Request,
    next: Next,
) -> laravel::Result<Response> {
    request.load_input().await?;

    let attempt: LoginAttempt = request.parse()?;
    tracing::info!(email = attempt.email, "Login attempt");

    Ok(next.run(request).await)
}
```

<a name="transforming-input"></a>
### Transforming input

Sometimes a middleware should change a field whenever it's read across every route, without forcing the body to load. For that, use `transform_input`. Laravel runs your transform on the query string and on the body's fields once the request reads them. Laravel's own `TrimStrings` and `ConvertEmptyStringsToNull` middleware work this way. For example, this middleware lowercases the `email` field:

```rust
use laravel::http::{Next, Request, Response, middleware};
use serde_json::Value;

#[middleware]
pub async fn lowercase_emails(mut request: Request, next: Next) -> Response {
    request.transform_input(|input| {
        if let Some(Value::String(email)) = input.get_mut("email") {
            *email = email.to_lowercase();
        }
    });

    next.run(request).await
}
```

If you only need to lowercase or uppercase specific fields on an input or query struct, you may annotate those fields directly with `#[transform(lowercase)]` or `#[transform(uppercase)]` instead of writing a middleware. To learn more, check out the validation guide's section on [transforming input fields](validation.md#transforming-input-fields).
