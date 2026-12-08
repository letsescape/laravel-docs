# Responses

- [Creating responses](#creating-responses)
    - [Strings and JSON](#strings-and-json)
    - [HTML](#html)
    - [Created and no content](#created-and-no-content)
    - [Status codes and headers](#status-codes-and-headers)
    - [Cookies](#cookies)
- [Redirects](#redirects)
    - [Redirecting to routes](#redirecting-to-routes)
    - [Redirecting with flashed session data](#redirecting-with-flashed-session-data)
    - [Redirecting to the intended page](#redirecting-to-the-intended-page)
    - [Redirect status codes](#redirect-status-codes)
- [Files](#files)
    - [File downloads](#file-downloads)
    - [File responses](#file-responses)
    - [Downloads of generated content](#downloads-of-generated-content)
- [Streamed responses](#streamed-responses)
    - [Streamed JSON responses](#streamed-json-responses)
    - [Event streams](#event-streams)
- [Responses of your own](#responses-of-your-own)
- [Testing](#testing)

<a name="creating-responses"></a>
## Creating responses

<a name="strings-and-json"></a>
### Strings and JSON

Every route and handler returns a response for the user's browser or API client. You rarely build one by hand, because Laravel turns the value your handler returns into a response. The most basic response is a string, which Laravel sends as plain text:

```rust
use laravel::prelude::*;

pub fn routes(route: &mut Router) {
    route.get("/", async || "Hello World");
}
```

To return JSON, wrap any `Serialize` value in `Json`. Models are `Serialize`, so a handler may return them as they are:

```rust
use laravel::prelude::*;

use crate::models::User;

pub async fn index() -> laravel::Result<Json<Vec<User>>> {
    let users = User::all().await?;

    Ok(Json(users))
}
```

Fields marked `#[serde(skip)]` stay out of the JSON. The skeleton's `User` model skips its `password` and `remember_token` this way.

<a name="html"></a>
### HTML

To send HTML, render a [view](views.md), which escapes every value you pass it:

```rust
use laravel::prelude::*;
use laravel::view::View;

pub async fn about() -> View {
    view("about", data! { company => "Laravel" })
}
```

To send markup you already have and trust, such as a page your build step renders from Markdown, wrap it with `Html::raw`, which doesn't escape it:

```rust
use laravel::view::Html;

pub async fn terms() -> Html {
    Html::raw(include_str!("../../../resources/terms.html"))
}
```

Applications built on the skeleton render most pages with [Inertia](inertia.md) instead.

<a name="created-and-no-content"></a>
### Created and no content

A JSON API usually answers a new resource with `201 Created` and a deletion with `204 No Content`. `Created` sends its value as JSON with a `201`, and `NoContent` sends an empty `204`. In this `posts` module, `NewPost` is the post's [fill struct](models.md#fill-structs), `store` creates the post for the logged-in user, and `destroy` takes the post that the route names:

```rust
use laravel::auth::Authenticated;
use laravel::http::{Created, NoContent};
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::Valid;

use crate::models::{Post, User};

#[laravel::form(fills = Post)]
#[validate(authenticated)]
pub struct NewPost {
    #[validate(required, max_length = 255)]
    pub title: String,
    #[validate(required)]
    pub body: String,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewPost>,
) -> laravel::Result<Created<Post>> {
    let post = create!(Post { user: &user, ..input }).await?;

    Ok(Created(post))
}

pub async fn destroy(post: Post) -> laravel::Result<NoContent> {
    post.delete().await?;

    Ok(NoContent)
}
```

To tell the client where the new post lives, add a `Location` header with its URL. Adding a header turns the `Created` into a `Response`:

```rust
use laravel::http::header;
use laravel::url;

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewPost>,
) -> laravel::Result<Response> {
    let post = create!(Post { user: &user, ..input }).await?;

    let location = url::route(show, &post)?;

    Ok(Created(post).with_header(header::LOCATION, location))
}
```

<a name="status-codes-and-headers"></a>
### Status codes and headers

To give a response another status code or extra headers, return it in a tuple with them:

```rust
use laravel::http::header;
use laravel::prelude::*;

pub async fn export() -> (StatusCode, &'static str) {
    // Queue the export...

    (StatusCode::ACCEPTED, "Your export is being prepared.")
}

pub async fn feed() -> impl IntoResponse {
    ([(header::CONTENT_TYPE, "application/rss+xml")], view("feed", data! {}))
}
```

You may also call `with_header` on any response, or `with_headers` to add several at once. A header replaces any header of the same name, including one the response sets itself, such as a file's `Content-Type`:

```rust
pub async fn show() -> impl IntoResponse {
    view("reports.show", data! {}).with_header("cache-control", "no-store")
}
```

To set `Cache-Control` for a group of routes, add the [`CacheHeaders`](middleware.md#cache-headers) middleware instead.

A handler whose branches return different kinds of responses must return one type, so return `Response` and call `.into_response()` on each branch. When the handler also uses `?`, return `laravel::Result<Response>` and wrap each branch in `Ok(..)`:

```rust
use laravel::prelude::*;

pub async fn show(request: Request) -> Response {
    let report = json!({ "title": "Q3 Sales", "total": 1_200 });

    if request.expects_json() {
        return Json(report).into_response();
    }

    view("reports.show", data! { report }).into_response()
}
```

To change the status of a `Response`, call `with_status`, as in `.with_status(StatusCode::GONE)`.

<a name="cookies"></a>
### Cookies

To set a cookie, call `with_cookie` on the response. To delete one, call `without_cookie`:

```rust
use laravel::prelude::*;

pub async fn update_theme() -> Redirect {
    Redirect::back().with_cookie(("theme", "dark"))
}

pub async fn forget_theme() -> Redirect {
    Redirect::back().without_cookie("theme")
}
```

See [Cookies](cookies.md) for lifetimes, attributes, and encryption.

<a name="redirects"></a>
<a name="redirecting-back"></a>
## Redirects

After a form saves, you'll usually send the user to another page rather than render one. To redirect to a path or a full URL, such as a payment provider's checkout page, return `Redirect::to`. To send the user back to the page they came from, return `Redirect::back()`:

```rust
use laravel::prelude::*;

pub async fn dashboard() -> Redirect {
    Redirect::to("/home/dashboard")
}

pub async fn dismiss_banner() -> Redirect {
    // Dismiss the banner...

    Redirect::back()
}
```

You don't need to redirect back when a form's input is invalid. [Validation](validation.md#validation-responses) does it for you, with the errors and the old input.

<a name="redirecting-to-routes"></a>
### Redirecting to routes

To redirect to one of your application's routes, name the route by [its handler](routing.md#routes-are-identified-by-their-handlers). `Redirect::route` takes parameters the same way as [`url::route`](urls.md#route-parameters), so you may pass a model for its ID. This handler stores a post from the [`NewPost`](#created-and-no-content) form, then redirects to the page that shows it:

```rust
use laravel::auth::Authenticated;
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::Valid;

use crate::models::{Post, User};

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewPost>,
) -> laravel::Result<Redirect> {
    let post = create!(Post { user: &user, ..input }).await?;

    Ok(Redirect::route(posts::show, &post))
}
```

To send the user to a section of the page, such as the comment they just posted, add a fragment with `with_fragment`:

```rust
Redirect::route(posts::show, &post).with_fragment(format!("comment-{}", comment.id))
```

<a name="redirecting-with-flashed-session-data"></a>
### Redirecting with flashed session data

You'll often redirect and [flash data](session.md#flash-data) to the session at the same time, such as a message that confirms the form was saved. Call `with` on the redirect:

```rust
use laravel::prelude::*;

pub async fn update() -> Redirect {
    // Update the user's profile...

    Redirect::back().with("status", "Profile updated!")
}
```

The next page reads the message once. A view reads it with [`session("status")`](templates.md#session-data), and an Inertia page receives it in its [flash data](inertia.md#flash-data). Flash data needs a session, so `with` works only on routes in the `web` middleware group.

<a name="redirecting-to-the-intended-page"></a>
### Redirecting to the intended page

When a guest visits a page that needs a login, [`Authenticate`](authentication.md#redirecting-guests) sends them to the login page first. After they log in, `Redirect::intended` sends them on to the page they wanted. If there isn't one, it redirects to the route you give it:

```rust
use laravel::prelude::*;

pub async fn store() -> Redirect {
    // Log the user in...

    Redirect::intended(dashboard::show, ())
}
```

<a name="redirect-status-codes"></a>
### Redirect status codes

Redirects use `302 Found` by default. To use another status, pass a number or a `StatusCode` to `status`, or call `permanent` for a `301`:

```rust
Redirect::to("/login").status(303);
Redirect::to("/new-home").permanent();
```

Inertia needs a `303` after a `PUT`, `PATCH`, or `DELETE` request, and Laravel [changes the status for you](inertia.md#redirects).

<a name="files"></a>
## Files

Some files shouldn't be public, such as invoices and reports that only their owner may see. Return them from a handler as a `File`, after any checks the route needs.

<a name="file-downloads"></a>
### File downloads

To make the user's browser download a file, return `File::download` with the file's path. The browser saves it under the file's name on disk, unless you give it another with `name`:

```rust
use laravel::http::File;

pub async fn report() -> File {
    File::download("storage/reports/q3.pdf").name("Q3 Report.pdf")
}
```

<a name="file-responses"></a>
### File responses

To show a file in the browser instead of downloading it, such as an image or a PDF, return `File::new`:

```rust
use laravel::http::File;
use laravel::prelude::*;

pub async fn invoice(Params(id): Params<u64>) -> File {
    File::new(format!("storage/invoices/{id}.pdf"))
}
```

For both kinds of file, the content type comes from the file's extension, and browsers may cache the file and resume a download. A missing file is a `404`. Relative paths resolve against your application's [base path](configuration.md#the-base-path), not the working directory.

If a file has no extension, give it a content type with `content_type`:

```rust
pub async fn avatar(Params(id): Params<u64>) -> File {
    File::new(format!("storage/avatars/{id}")).content_type("image/png")
}
```

For a file you wrote only for this response, such as a temporary export, call `delete_after_send()`, and Laravel deletes the file once it's sent.

> [!NOTE]
> Laravel serves the files in your `public` directory without a route. `File` is for files that your routes decide to serve.

<a name="downloads-of-generated-content"></a>
### Downloads of generated content

To offer content your application generates as a download, such as a CSV export, you don't need to write it to disk first. Return a `Download` with a name and the content. The content type comes from the name:

```rust
use laravel::http::Download;

pub async fn export() -> laravel::Result<Download> {
    let users = User::all().await?;

    let mut csv = String::from("name,email\n");

    for user in users {
        csv.push_str(&format!("{},{}\n", user.name, user.email));
    }

    Ok(Download::new("users.csv", csv))
}
```

For a large export, pass `Download::stream` a [stream](#streamed-responses) of chunks. Laravel sends each chunk as it's made, so the whole file never needs to fit in memory. For chunks made from a query that can fail part way, such as rows from a model's `cursor`, use `Download::try_stream`.

<a name="streamed-responses"></a>
## Streamed responses

Some responses take a while to make, such as an AI model's answer, which arrives token by token. A streamed response sends each chunk as soon as you have it, so the user sees the answer grow instead of waiting for all of it. Return `Streamed::channel` with a producer. The producer starts once the handler returns, and sends chunks with `sender.send`:

```rust
use laravel::http::Streamed;

pub async fn deploy() -> Streamed {
    Streamed::channel(async |sender| {
        for step in ["Building", "Migrating", "Done"] {
            // Run the step...

            sender.send(format!("{step}\n")).await?;
        }

        Ok(())
    })
}
```

`send` fails once the client disconnects, so `?` stops the producer. Laravel [reports](errors.md#reporting-errors) any other error the producer returns, and ends the response abruptly, so the client can tell it was cut short. Streamed responses are `text/plain` unless you set a `content_type`.

Laravel saves the session before it sends the body. Change the [session](session.md) in the handler, before you return the response, not in the producer.

If you already have a stream of chunks, return `Streamed::new(chunks)` instead. The `laravel::stream` module has the stream utilities. Import `StreamExt` for methods such as `map` and `filter`, and call `stream::iter(..)` to make a stream from values you already have.

On the frontend, the `useStream` hook of `@laravel/stream-react` and `@laravel/stream-vue` reads a streamed response as it arrives. Install the package for your frontend:

```shell
npm install @laravel/stream-react
```

`useStream` sends a `POST` request, so register the route with `route.post` in your `web` routes, such as `route.post("/deploy", deploys::deploy)`. The hook sends the CSRF token from the `XSRF-TOKEN` cookie that the `web` group sets. Call `send` to start the request, and `data` grows as each chunk arrives:

```tsx
import { useStream } from "@laravel/stream-react";

export default function Deploy() {
    const { data, isFetching, isStreaming, send } = useStream("/deploy");

    return (
        <div>
            <pre>{data}</pre>
            {isFetching && <p>Connecting...</p>}
            <button onClick={() => send({})} disabled={isStreaming}>
                Deploy
            </button>
        </div>
    );
}
```

<a name="streamed-json-responses"></a>
### Streamed JSON responses

To send a large list as JSON without holding it all in memory, such as every user, return a `JsonStream`. `try_new` takes a stream that can fail, such as a model query's `cursor`, which reads one row at a time. `key` wraps the list in an object:

```rust
use laravel::http::JsonStream;

use crate::models::User;

pub async fn users() -> JsonStream {
    JsonStream::try_new(User::query().cursor()).key("users") // {"users":[{"id":1,...},...]}
}
```

If the query fails part way, Laravel [reports](errors.md#reporting-errors) the error and ends the response abruptly, so the client sees broken JSON rather than a list that looks complete. For a stream that can't fail, use `JsonStream::new`.

On the frontend, the `useJsonStream` hook reads the response as `useStream` does, and parses the JSON once the stream finishes.

<a name="event-streams"></a>
### Event streams

To update a page as things happen on the server, such as adding each new task to a list, send server-sent events. The browser reads them with its `EventSource` API. Return an `EventStream` with a stream of events. Each event has a name, which the page listens for, and data. The data may be text, `Html`, `Json`, or a view, which Laravel renders as it sends the event:

```rust
use laravel::http::sse::{Event, EventStream};
use laravel::prelude::*;
use laravel::stream::{self, StreamExt};

pub async fn tasks() -> EventStream {
    let tasks = stream::iter(["Write the docs", "Ship it"]);

    EventStream::new(tasks.map(|task| Event::new("task-added", view("tasks.index", data! { task }).fragment("row"))))
}
```

Data sent on its own, instead of as an `Event`, becomes an `update` event, which the `useEventStream` hook of `@laravel/stream-react` and `@laravel/stream-vue` listens for:

```rust
EventStream::new(stream::iter(1..=3).map(|done| Json(json!({ "done": done }))))
```

When its events run out, a stream sends an `update` event of `</stream>`, which tells the `@laravel/stream` hooks that it's finished. Use `end_with(..)` to send a different event, or `without_end_event()` to send none. While no events arrive, the stream sends a comment every 15 seconds, so proxies don't close the connection.

> [!NOTE]
> If you use a plain `EventSource`, close it when the end event arrives. Otherwise, the browser reconnects, as it would after a dropped connection.

<a name="responses-of-your-own"></a>
## Responses of your own

When several handlers build the same kind of response, you may give it a type of its own by implementing `IntoResponse`. Handlers then return the type:

```rust
use laravel::http::{IntoResponse, Json, Response, StatusCode};

pub struct Accepted<T>(pub T);

impl<T: Serialize> IntoResponse for Accepted<T> {
    fn into_response(self) -> Response {
        (StatusCode::ACCEPTED, Json(self.0)).into_response()
    }
}
```

The type also gets `with_header`, `with_cookie`, and the other response methods.

<a name="testing"></a>
## Testing

To test a response, request its route in a test and assert what came back. These tests check the `feed` and `dashboard` handlers from earlier on this page, registered at `/feed` and `/dashboard`:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_feed_is_rss(app: Application) {
    app.get("/feed")
        .await
        .assert_ok()
        .assert_header("content-type", "application/rss+xml");
}

#[laravel::test]
async fn the_old_dashboard_redirects(app: Application) {
    app.get("/dashboard").await.assert_redirect_to("/home/dashboard");
}
```

[Available assertions](testing.md#available-assertions) lists the assertions for statuses, headers, cookies, redirects, and JSON. To check the page a redirect leads to, [follow the redirect](testing.md#following-redirects).
