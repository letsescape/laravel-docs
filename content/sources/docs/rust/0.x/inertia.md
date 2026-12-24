# Inertia

- [Introduction](#introduction)
- [The Inertia middleware](#the-inertia-middleware)
- [The root view](#the-root-view)
    - [Using another root view](#using-another-root-view)
- [Rendering pages](#rendering-pages)
    - [Props](#props)
    - [Deferred props](#deferred-props)
    - [Load when visible](#load-when-visible)
    - [Lazy and other props](#lazy-deferred-and-other-props)
- [Shared data](#shared-data)
- [Links and prefetching](#links-and-prefetching)
    - [Prefetching](#prefetching)
- [Forms](#forms)
    - [Validation errors](#validation-errors)
    - [Flash data](#flash-data)
    - [Redirects](#redirects)
- [Polling](#polling)
- [Live props](#live-props)
    - [Set up the client](#set-up-the-client)
    - [Listen on one channel](#listen-on-one-channel)
    - [Throttle refreshes](#throttle-refreshes)
    - [Broadcast new values](#broadcast-new-values)
- [Error pages](#error-pages)
    - [Rendering an error as a page](#rendering-an-error-as-a-page)
    - [Expired pages](#expired-pages)
- [History encryption](#history-encryption)
- [Asset versioning](#asset-versioning)
- [Server-side rendering](#server-side-rendering)
- [Inspecting requests with DevTools](#inspecting-requests-with-devtools)
- [Testing pages](#testing-pages)
    - [Scoping assertions](#scoping-assertions)
    - [Testing partial reloads](#testing-partial-reloads)

<a name="introduction"></a>
## Introduction

Building a single-page application usually means maintaining two separate applications: a JSON API on the server and a frontend client that manages routing and data fetching. [Inertia](https://laravel.com/inertia) lets you skip the API. You define routes and handlers as you would for server-rendered views, and each handler renders a React, Vue, or Svelte page component with the props it needs.

For example, a handler in `src/http/handlers/posts.rs` loads a post and passes it to the `Posts/Show` component:

```rust
use laravel::inertia::{self, Page, props};

use crate::models::Post;

pub async fn show(post: Post) -> Page {
    inertia::render("Posts/Show", props! { post })
}
```

Your React component in `resources/js/pages/Posts/Show.tsx` receives `post` directly as a prop:

```tsx
type Post = {
    id: number;
    title: string;
    body: string;
};

export default function Show({ post }: { post: Post }) {
    return (
        <article>
            <h1>{post.title}</h1>
            <p>{post.body}</p>
        </article>
    );
}
```

Inertia support is built into Laravel via the `inertia` Cargo feature, which is enabled by default. New Laravel applications come pre-configured with React, TypeScript, Tailwind, and Vite Plus, and register the Inertia middleware for you, so you can start [rendering pages](#rendering-pages) right away.

> [!NOTE]
> This guide covers how Inertia integrates with Laravel and its most common features. For complete details on client-side features such as persistent layouts, manual visits, scroll management, and Vue or Svelte adapters, check out the [Inertia documentation](https://laravel.com/inertia/docs).

<a name="the-inertia-middleware"></a>
## The Inertia middleware

You configure Inertia in your application's `HandleInertiaRequests` middleware inside `src/http/middleware`. It implements the `inertia::Middleware` trait, whose methods all have defaults so you only override what you need. By default, new applications share the application's name with every page and render errors using the `Error` page component:

```rust
use laravel::inertia::{self, Props, props};
use laravel::prelude::*;

pub struct HandleInertiaRequests;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, _request: &Request) -> laravel::Result<Props> {
        Ok(props! {
            name => laravel::config().app.name.clone(),
        })
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
```

The trait's other methods customize the [root view](#using-another-root-view) and [asset version](#asset-versioning), and `configure` adjusts settings like [history encryption](#history-encryption).

New applications register `HandleInertiaRequests` on the `web` [middleware group](middleware.md#middleware-groups) in `src/app.rs`:

```rust
.with_middleware(|middleware, _| {
    middleware.web(|web| {
        web.append(inertia::middleware(HandleInertiaRequests));
    });
})
```

Inertia works only on routes that run `HandleInertiaRequests`. Calling `inertia::render` on a route outside the `web` group (an `api` route, for example) returns a server error.

<a name="the-root-view"></a>
## The root view

A user's first visit to your application receives a full HTML document called the root view, which bootstraps your frontend and mounts the page. Subsequent visits fetch only the next page's JSON data. By default, the root view is `resources/views/app.html`:

```html
<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        {{ vite_react_refresh() }}
        {{ vite("resources/js/app.tsx", "resources/js/pages/" ~ page.component ~ ".tsx") }}
        {{ inertia_head }}
    </head>
    <body>
        {{ inertia }}
    </body>
</html>
```

| In the root view | What it renders |
| --- | --- |
| `{{ inertia }}` | The root element where Inertia mounts the page. |
| `{{ inertia_head }}` | The page's [head metadata](head.md#in-inertia-pages). |
| `{{ page }}` | The page object containing `component`, `props`, `url`, and `version`. |
| `{{ vite(...) }}` | The asset tags for your Vite entry points. |
| `{{ vite_react_refresh() }}` | React Fast Refresh while Vite's development server is running. |

The root view is a standard [view](views.md). It has access to data [shared with every view](views.md#sharing-data-with-all-views) and may extend a layout. To pass data only to the root view for a single response without sending it as an Inertia prop, chain `with_view_data` onto `render`:

```rust
inertia::render("Dashboard", ()).with_view_data("theme", "dark")
```

Outside [debug mode](configuration.md#debug-mode), Laravel caches the root view and Vite's manifest on startup, so restart your application after rebuilding your frontend assets.

<a name="using-another-root-view"></a>
### Using another root view

To render a different template as your root view, override `root_view` on `HandleInertiaRequests` and pass the view's name to `page.view`:

```rust
use laravel::inertia::{self, RootPage};
use laravel::view::Html;

impl inertia::Middleware for HandleInertiaRequests {
    fn root_view(&self, page: &RootPage<'_>) -> laravel::Result<Html> {
        page.view("layouts.inertia").render()
    }
}
```

<a name="rendering-pages"></a>
## Rendering pages

To render an Inertia page from a handler, call `inertia::render` with the page component's name and its props:

```rust
use laravel::inertia::{self, Page, props};

use crate::models::User;

pub async fn show(user: User) -> Page {
    inertia::render("Users/Show", props! { user })
}
```

Page components live in `resources/js/pages`, so `"Users/Show"` renders `resources/js/pages/Users/Show.tsx`.

If a page needs no props beyond your [shared data](#shared-data), pass `()` as the second argument to `inertia::render("Dashboard", ())`. If the page doesn't need a handler at all, register it directly with [`route.inertia("/about", "About")`](routing.md#view-and-inertia-routes).

<a name="props"></a>
### Props

Build props with the `props!` macro, which works like `data!` for views. It accepts local variables by name as well as `name => value` pairs. Quote keys that aren't valid Rust identifiers, like dot-notation paths for nested props:

```rust
inertia::render(
    "Users/Show",
    props! { user, can_edit => true, "auth.permissions" => ["edit"] },
)
```

Keys keep the exact casing you write, so `can_edit` stays `can_edit`. If your frontend expects camelCase, write `canEdit => can_edit`. A variable listed by itself is borrowed so you can keep using it afterward, while a `name => value` pair takes ownership unless you pass `&value`.

You may include props conditionally using `if`, `else if`, `else`, and `if let` blocks inside `props!`:

```rust
inertia::render("Users/Show", props! {
    user,
    if user.is_admin {
        can_edit => true,
    }
    if let Some(team) = &user.team {
        team,
    }
})
```

A prop inside a false `if` block is omitted completely rather than sent as `null` (unlike an `Option::None` value). If a conditional expression returns a prop helper like `inertia::once` on one branch and `null` on the other, use `inertia::null()` so both branches have the same `Prop` type:

```rust
inertia::render("Users/Show", props! {
    user => if let Some(user) = user {
        inertia::once(async move || user)
    } else {
        inertia::null()
    },
})
```

If you prefer typed structs, you may pass any `Serialize` struct to `inertia::render` instead of `props!`:

```rust
#[derive(Serialize)]
struct ShowProps {
    user: User,
    can_edit: bool,
}

inertia::render("Users/Show", ShowProps { user, can_edit: true })
```

Every prop is sent to the browser and visible to anyone inspecting the page. Send only what the page needs and mark private model fields with `#[serde(skip)]`. `PasswordHash` and `RememberToken` don't implement `Serialize`, so they can never be exposed in props by accident.

<a name="deferred-props"></a>
### Deferred props

When a page includes expensive data that shouldn't delay the initial page render, such as a user's posts or dashboard analytics, wrap it in `inertia::defer`. Inertia omits the prop from the first response and fetches it automatically in a background request right after the page mounts:

```rust
use laravel::inertia::{self, Page, props};

use crate::models::{Post, User};

pub async fn show(user: User) -> Page {
    let user_id = user.id;

    inertia::render("Users/Show", props! {
        user,
        posts => inertia::defer(async move || {
            Post::query().filter(Post::user_id.eq(user_id)).get().await
        }),
    })
}
```

Because prop callbacks run after your handler returns, they can't borrow local variables from the handler. Capture owned values with `async move`, copying or cloning anything the handler also needs (like `user_id` above).

On the frontend, wrap the deferred content in Inertia's `<Deferred>` component and pass a `fallback` element to display while the prop is loading:

```tsx
import { Deferred } from "@inertiajs/react";

type User = { id: number; name: string };
type Post = { id: number; title: string };

export default function Show({ user, posts }: { user: User; posts?: Post[] }) {
    return (
        <div>
            <h1>{user.name}</h1>

            <Deferred data="posts" fallback={<div>Loading posts...</div>}>
                <ul>
                    {posts?.map((post) => (
                        <li key={post.id}>{post.title}</li>
                    ))}
                </ul>
            </Deferred>
        </div>
    );
}
```

By default, all deferred props on a page are fetched together in a single follow-up request. To fetch slower props in a separate parallel request, assign them to a named group with `.group(...)`. You may also chain `.rescue()` so a failing prop doesn't prevent the other props in the request from loading:

```rust
posts => inertia::defer(async move || {
    Post::query().filter(Post::user_id.eq(user_id)).get().await
})
.group("posts")
.rescue(),
```

<a name="load-when-visible"></a>
### Load when visible

Sometimes a section further down the page (comments or related items, for example) doesn't need to be loaded unless the user actually scrolls to it. Pair `inertia::optional` on the server with Inertia's `<WhenVisible>` component on the frontend:

```rust
use laravel::inertia::{self, Page, props};

use crate::models::{Comment, Post};

pub async fn show(post: Post) -> Page {
    let post_id = post.id;

    inertia::render("Posts/Show", props! {
        post,
        comments => inertia::optional(async move || {
            Comment::query().filter(Comment::post_id.eq(post_id)).get().await
        }),
    })
}
```

On the frontend, `<WhenVisible>` watches the element with an `IntersectionObserver` and automatically requests the `comments` prop once it enters the viewport:

```tsx
import { WhenVisible } from "@inertiajs/react";

export default function Show({ post, comments }: { post: Post; comments?: Comment[] }) {
    return (
        <article>
            <h1>{post.title}</h1>
            <p>{post.body}</p>

            <WhenVisible data="comments" fallback={<div>Loading comments...</div>}>
                <ul>
                    {comments?.map((comment) => (
                        <li key={comment.id}>{comment.body}</li>
                    ))}
                </ul>
            </WhenVisible>
        </article>
    );
}
```

You may pass a pixel `buffer` prop (`buffer={500}`, for example) to start loading the data before the user scrolls all the way to the element.

<a name="lazy-deferred-and-other-props"></a>
### Lazy and other props

Beyond deferred props, Inertia provides prop helpers that control when each prop is evaluated and how the client updates it during partial reloads (for example, `router.reload({ only: ['posts'] })` when a user changes a filter):

| Prop | Behavior |
| --- | --- |
| `inertia::lazy(async \|\| { .. })` | Evaluated only when the prop is included in the response. |
| `inertia::optional(..)` | Sent only when a partial reload explicitly requests it. |
| `inertia::always(value)` | Included in every response, even partial reloads that didn't ask for it. |
| `inertia::merge(value)` | Appended to the existing prop value on the client, useful for "load more" lists. |
| `inertia::once(..)` | Resolved once and cached on the client. Chain `.until(7.days())` to expire it after a span of time, or `.fresh_if(cond)` to force a refresh conditionally. |
| `inertia::scroll_with(async \|\| { .. })` | Wraps a [paginator](pagination.md#infinite-scroll) for Inertia's `<InfiniteScroll>` component (`inertia::scroll(paginator)` wraps one you already fetched). |

You may chain `.when(condition, |prop| ..)` on any prop to apply modifiers conditionally. Any prop callback may return `laravel::Result` and use `?`. Laravel handles callback errors as it does handler errors, so `or_abort` works inside callbacks as well.

<a name="shared-data"></a>
## Shared data

Some data belongs on every page, like the logged-in user shown in your navigation bar. Rather than passing it from every handler, return it from `HandleInertiaRequests::share` so every page receives it alongside its own props. Because `share` is async and returns `laravel::Result`, it may query the database and use `?`. Keep shared data lean, since every Inertia response carries it.

To share the logged-in user, call [`request.user()`](authentication.md#retrieving-the-logged-in-user). Pages receive `null` for guests:

```rust
use laravel::inertia::{self, Props, props};
use laravel::prelude::*;
use serde_json::json;

use crate::models::User;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let user: Option<User> = request.user().await?;

        Ok(props! {
            auth => json!({ "user": user }),
        })
    }
}
```

`share` runs on every request before your handler. If a shared prop is expensive to compute or may be modified by your handler (a shopping cart count stored in the session, for example), wrap it in [`inertia::lazy`](#lazy-deferred-and-other-props) so Inertia evaluates it when the page renders after your handler returns. Because a lazy callback can't borrow `request`, clone the `Session` handle (which shares the request's session data) and move it into the closure:

```rust
async fn share(&self, request: &Request) -> laravel::Result<Props> {
    let session = request.session()?.clone();

    Ok(props! {
        cartCount => inertia::lazy(async move || {
            session.get::<Vec<String>>("cart").unwrap_or_default().len()
        }),
    })
}
```

Because `share` reads the authenticated user before your handler runs, always redirect after logging a user in or out so the next page receives the updated user.

<a name="links-and-prefetching"></a>
## Links and prefetching

To navigate between pages without triggering a full browser reload, use Inertia's `<Link>` component in place of standard `<a>` tags:

```tsx
import { Link } from "@inertiajs/react";

export default function Navigation() {
    return (
        <nav>
            <Link href="/dashboard">Dashboard</Link>
            <Link href="/posts">Posts</Link>
            <Link href="/logout" method="post" as="button">
                Log out
            </Link>
        </nav>
    );
}
```

When a link uses a method other than `GET` (`POST` or `DELETE`, for example), pass `as="button"` so Inertia renders a `<button>` element instead of an anchor tag.

<a name="prefetching"></a>
### Prefetching

To make navigation feel instantaneous, add the `prefetch` prop to any `<Link>`. By default, Inertia prefetches the destination page's data when the user hovers over the link for more than 75 milliseconds and caches the response briefly so clicking the link renders immediately:

```tsx
import { Link } from "@inertiajs/react";

<Link href="/dashboard" prefetch>
    Dashboard
</Link>
```

To prefetch a page as soon as the link mounts rather than waiting for hover, pass `prefetch="mount"`. You may also customize how long the prefetched response is cached with `cacheFor`:

```tsx
<Link href="/dashboard" prefetch="mount" cacheFor="1m">
    Dashboard
</Link>
```

Because a user might hover over a link without clicking it, you can check [`request.prefetch()`](requests.md#content-negotiation) in your Rust handler to skip side effects such as incrementing a page view counter.

<a name="forms"></a>
## Forms

Inertia's `<Form>` component and `useForm` hook submit standard HTTP requests to your Laravel handlers without triggering a full browser reload. Your handler validates the input, saves the data, and returns a redirect, and Inertia updates the page (or displays validation errors) automatically.

For most forms, Inertia's `<Form>` component works like a standard HTML `<form>` while exposing `errors`, `processing`, and other state through a render prop:

```tsx
import { Form } from "@inertiajs/react";

export default function CreatePost() {
    return (
        <Form action="/posts" method="post">
            {({ errors, processing }) => (
                <>
                    <div>
                        <input type="text" name="title" placeholder="Title" />
                        {errors.title && <p>{errors.title}</p>}
                    </div>

                    <div>
                        <textarea name="body" placeholder="Write your post..." />
                        {errors.body && <p>{errors.body}</p>}
                    </div>

                    <button type="submit" disabled={processing}>
                        {processing ? "Publishing..." : "Publish"}
                    </button>
                </>
            )}
        </Form>
    );
}
```

When you need programmatic control over form state (modifying fields dynamically or resetting values after submission), use the `useForm` hook instead:

```tsx
import { useForm } from "@inertiajs/react";

export default function CreatePost() {
    const { data, setData, post, processing, errors } = useForm({
        title: "",
        body: "",
    });

    function submit(event: React.FormEvent) {
        event.preventDefault();
        post("/posts");
    }

    return (
        <form onSubmit={submit}>
            <div>
                <input
                    type="text"
                    value={data.title}
                    onChange={(event) => setData("title", event.target.value)}
                />
                {errors.title && <p>{errors.title}</p>}
            </div>

            <div>
                <textarea
                    value={data.body}
                    onChange={(event) => setData("body", event.target.value)}
                />
                {errors.body && <p>{errors.body}</p>}
            </div>

            <button type="submit" disabled={processing}>
                Publish
            </button>
        </form>
    );
}
```

On the server, your handler validates the submission with `Valid<T>`, saves the record, and returns a redirect:

```rust
use laravel::model::create;
use laravel::prelude::*;

use crate::models::{Post, User};

#[laravel::input(fills = Post)]
#[validate(authenticated)]
pub struct NewPost {
    #[validate(required, max_length(255))]
    pub title: String,
    #[validate(required)]
    pub body: String,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewPost>,
) -> laravel::Result<Redirect> {
    let post = create!(Post { user: &user, ..input }).await?;

    Ok(redirect!(posts::show, &post))
}
```

If validation fails, Laravel redirects back automatically and populates `errors` on the page so `<Form>` and `useForm` display each field's error right away while keeping the user's input intact.

> [!NOTE]
> To learn more about file uploads, resetting fields, dirty state, and other client-side form options, check out the [Inertia forms documentation](https://laravel.com/inertia/docs/forms).

<a name="validation-errors"></a>
### Validation errors

Validate form submissions using [typed validation](validation.md) with `Valid<T>` or `request.validate::<T>().await?`. When validation fails, Laravel redirects back automatically and populates the page's `errors` prop so Inertia's form helpers display each field's error.

If your handler detects an error that validation rules didn't catch, like a name that is already taken, return it with `invalid!`, which redirects back and populates the `errors` prop automatically:

```rust
use laravel::validation::invalid;

invalid!(name => "This name is already in use.");
```

<a name="flash-data"></a>
### Flash data

After saving a form, you'll often want to show a toast or confirmation banner on the next page. Call `inertia::flash`, which works like [session flash data](session.md#flash-data) but delivers the value in the page's `flash` field rather than its props, so the message doesn't reappear when the user navigates with their browser's back button:

```rust
use laravel::inertia;
use laravel::prelude::*;

pub async fn store() -> laravel::Result<Redirect> {
    // Create the user...

    inertia::flash("toast", "User created!")?;

    Ok(Redirect::back())
}
```

The flashed value may be any type that serializes to JSON. To flash data onto a page you are rendering directly, chain `flash` onto `inertia::render`:

```rust
inertia::render("Users/Index", props! { users }).flash("toast", "Welcome back!")
```

If you'd like to flash a message and redirect in a single chain, take `Inertia` as a handler argument:

```rust
use laravel::inertia::{HttpResponse, Inertia};

pub async fn update(inertia: Inertia) -> HttpResponse {
    // Update the user...

    inertia.flash("toast", "User updated!").back()
}
```

In your React layout, read flashed values from `usePage().flash`. Inertia types flash values as `unknown` by default, so check that `toast` is a string before rendering it:

```tsx
import { usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';

export default function Layout({ children }: { children: ReactNode }) {
    const { toast } = usePage().flash;

    return (
        <main>
            {typeof toast === 'string' && <div role="status">{toast}</div>}
            {children}
        </main>
    );
}
```

<a name="redirects"></a>
### Redirects

Redirect from Inertia handlers using [`Redirect`](responses.md#redirects) as usual. After a `PUT`, `PATCH`, or `DELETE` request, Laravel automatically converts `302` redirects into `303` so the browser follows the redirect with a `GET` request.

Because an Inertia XHR visit can't follow a redirect to another domain, return `inertia::location` when redirecting to an external URL (like a Stripe checkout page) or when you want to force a full page reload:

```rust
use laravel::inertia::{self, HttpResponse};

pub async fn billing() -> laravel::Result<HttpResponse> {
    inertia::location("https://billing.stripe.com/p/session/test_123")
}
```

<a name="polling"></a>
## Polling

When a page needs to stay up to date on a regular interval without setting up WebSockets, use Inertia's `usePoll` hook. Pass the polling interval in milliseconds, and Inertia automatically reloads the page on that schedule and stops polling when the component unmounts:

```tsx
import { usePoll } from "@inertiajs/react";

export default function Dashboard({ stats }: { stats: Stats }) {
    usePoll(5000);

    return <div>Active users: {stats.activeUsers}</div>;
}
```

To refresh only specific props on each poll, pass partial reload options as the second argument. You may also destructure `start` and `stop` to control polling manually:

```tsx
import { usePoll } from "@inertiajs/react";

export default function Notifications({ notifications }: { notifications: Notification[] }) {
    const { start, stop } = usePoll(
        5000,
        { only: ["notifications"] },
        { autoStart: false },
    );

    return (
        <div>
            <button onClick={start}>Start polling</button>
            <button onClick={stop}>Stop polling</button>
        </div>
    );
}
```

<a name="live-props"></a>
## Live props

Some pages display values that change while the user is viewing them, such as an order's status or an unread notification count. A live prop automatically refreshes whenever the page receives a matching [broadcast event](broadcasting.md). By default, Inertia's client triggers a partial reload for that prop so it receives the latest value from your handler.

To make a prop live, pass `inertia::on(&event)` to its `live` method. The prop listens on every channel that the event broadcasts on:

```rust
use laravel::event::Event;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::models::Order;

#[derive(Event)]
#[event(broadcast(private = "orders.{order_id}"))]
pub struct OrderUpdated {
    pub order_id: i64,
}

pub async fn show(Params(order_id): Params<i64>) -> laravel::Result<Page> {
    Ok(inertia::render("Orders/Show", props! {
        order => inertia::lazy(async move || Order::find(order_id).await)
            .live(inertia::on(&OrderUpdated { order_id })?),
    }))
}
```

`inertia::on` only inspects the event's channel names and event name; it doesn't dispatch the event. To refresh a prop in response to multiple events, call `.live(...)` once for each event. Live props may also be `defer`, `optional`, `once`, or `always`, though `merge` props can't be live.

<a name="set-up-the-client"></a>
### Set up the client

Live props require Inertia's frontend client `3.11` or later and a transport passed to the `live` option of `createInertiaApp`. When using Reverb with React, [install and configure Echo](broadcasting.md#installing-echo), then pass the `echo()` transport in `resources/js/app.tsx`:

```js
import { createInertiaApp } from '@inertiajs/react';
import { echo } from '@inertiajs/react/echo';
import { configureEcho } from '@laravel/echo-react';

configureEcho({
    broadcaster: 'reverb',
    namespace: false,
});

createInertiaApp({
    live: echo(),
    // ...
});
```

Inertia subscribes and unsubscribes automatically as users navigate between pages. Private and presence channels require channel authorization; to learn more, check out the broadcasting guide's section on [authorizing subscriptions](broadcasting.md#authorizing-subscriptions).

To test live props locally, configure [broadcasting](broadcasting.md#configuration) to use Reverb and run `laravel reverb:start` alongside your application and queue worker. To learn more about running the local server, check out the [WebSockets guide](websockets.md).

<a name="listen-on-one-channel"></a>
### Listen on one channel

By default, a live prop listens on every channel its event broadcasts on. If `OrderUpdated` broadcasts on both `orders.42` and `orders`, the prop would refresh whenever any order changes. To listen on a single specific channel, or to subscribe without constructing an event value, use `inertia::on_channel`:

```rust
use laravel::broadcast::Channel;

orders => inertia::defer(async || Order::all().await)
    .live(inertia::on_channel::<OrderUpdated>(Channel::private("orders")?)),
```

`on_channel` uses the event name generated by `#[derive(Event)]`. If your event overrides `broadcast_as` manually, use `inertia::on` with an event instance instead.

<a name="throttle-refreshes"></a>
### Throttle refreshes

By default, Inertia's client refreshes each live prop at most once per second. To change that interval for a specific prop, chain `.throttle(...)` with a duration. Events received during the interval are coalesced into a single refresh:

```rust
orders => inertia::defer(async || Order::all().await)
    .live(inertia::on_channel::<OrderUpdated>(Channel::private("orders")?))
    .throttle(5.seconds()),
```

<a name="broadcast-new-values"></a>
### Broadcast new values

By default, every open tab listening for an event sends a partial reload request back to your server, which can create a spike of traffic if a dashboard is open in thousands of browsers at once. To push updated prop values directly inside the broadcast payload instead, implement `broadcast_props` in a [custom `Broadcast` implementation](broadcasting.md#custom-broadcasts), keyed by prop name:

```rust
use laravel::broadcast::{Broadcast, Channel};
use laravel::event::Event;
use serde_json::{Value, json};

#[derive(Event)]
#[event(broadcast)]
pub struct OrderUpdated {
    pub order_id: u64,
    pub status: String,
}

impl Broadcast for OrderUpdated {
    fn broadcast_on(&self) -> laravel::Result<Vec<Channel>> {
        Ok(vec![Channel::private(format!("orders.{}", self.order_id))?])
    }

    fn broadcast_props(&self) -> laravel::Result<Value> {
        Ok(json!({ "order": { "id": self.order_id, "status": self.status } }))
    }
}
```

Inertia's client updates those props directly in the browser without making an extra HTTP request.

Inertia's client sends the page's socket ID on every request, so dispatching the event with `broadcast::event(event).to_others()` skips refreshing the tab that triggered the change. To learn more about broadcast dispatch options, check out the broadcasting guide's section on [dispatch options](broadcasting.md#dispatch-options).

> [!WARNING]
> Every subscriber on a channel receives the exact same broadcast payload. Only broadcast prop values that every subscriber is allowed to see, and let per-user data refresh via a normal partial reload.

<a name="error-pages"></a>
## Error pages

When an error occurs or a visitor requests a missing URL, you usually want the error page to match your application's layout. Return a component name from `HandleInertiaRequests::error_page` to render errors with that Inertia component:

```rust
use laravel::inertia;

impl inertia::Middleware for HandleInertiaRequests {
    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
```

Your `Error` component receives an `error` prop holding the error's `status` and `message` (matching the message shown on built-in [error pages](errors.md#error-pages)) along with your shared props. Treat shared props as optional inside `Error`, because any shared prop that fails to resolve is omitted from the error page. API requests that want JSON still receive JSON, and server failures in [debug mode](errors.md#debug-mode) still display the debug page.

On routes that run `HandleInertiaRequests`, this component replaces HTML [error views](errors.md#error-pages). Because an unmatched URL doesn't run route middleware, new applications end `src/routes/web.rs` with `route.fallback(async || laravel::abort(404))` so `404` pages render through your Inertia `Error` component as well.

<a name="rendering-an-error-as-a-page"></a>
### Rendering an error as a page

To render a specific error type with a dedicated Inertia page (a declined-card page with a link to update billing details, for example), register an error [renderer](errors.md#rendering-errors) in `src/app.rs` and render the page through `request.inertia()`:

```rust
use laravel::inertia::props;
use laravel::prelude::*;
use serde_json::json;

#[derive(Debug, thiserror::Error)]
#[error("Your card was declined.")]
pub struct CardDeclined {
    pub code: String,
}

Application::configure()
    .with_errors(|errors, _| {
        errors
            .status::<CardDeclined>(402)
            .render(|error: &CardDeclined, request, status| {
                if request.wants_json() {
                    let body = json!({
                        "message": error.to_string(),
                        "code": error.code,
                    });

                    return Some((status, Json(body)).into_response());
                }

                let page = request
                    .inertia()?
                    .render("Billing/CardDeclined", props! { code => &error.code });

                Some((status, page).into_response())
            });
    })
```

`request.inertia()` returns `None` on routes that don't run `HandleInertiaRequests`, so `?` falls back to Laravel's default error rendering on those routes.

<a name="expired-pages"></a>
### Expired pages

A request that fails [CSRF protection](csrf.md#how-laravel-protects-your-application) receives a `403` `TokenMismatch` error. Modern browsers on HTTPS pass origin verification, but on plain HTTP or older browsers a user whose session expired while a form was open hits a token mismatch. Because CSRF protection runs before `HandleInertiaRequests`, Laravel renders the built-in `403` page and Inertia's client displays it in a modal over the form.

For a smoother experience, redirect the user back to their form with a notice by registering a [renderer](errors.md#rendering-errors) for `TokenMismatch` in `src/app.rs`:

```rust
use laravel::http::middleware::TokenMismatch;
use laravel::prelude::*;

Application::configure()
    .with_errors(|errors, _| {
        errors.render(|_: &TokenMismatch, request, _| {
            if request.header("X-Inertia").is_some() {
                return Some(
                    Redirect::back()
                        .status(303)
                        .with("status", "The page expired. Please try again."),
                );
            }

            None
        });
    })
```

Keep all three parts of this renderer:

- Matching `TokenMismatch` targets CSRF token failures only, so other `403` responses, such as authorization denials, still render as usual.
- Checking `X-Inertia` limits the redirect to Inertia visits so JSON clients still receive a `403` JSON response and cross-site form submissions still receive an error page.
- Returning `303` instructs the browser to follow the redirect with a `GET` request. Because `HandleInertiaRequests` hasn't run yet, Laravel hasn't converted `302` to `303` for `PUT`, `PATCH`, or `DELETE` requests, and a `302` would repeat the original request method.

Because `HandleInertiaRequests` hasn't run yet, use `Redirect::with` to store the notice as [session flash data](session.md#flash-data). To display the notice, read `status` from the session in `HandleInertiaRequests::share`. The destination page receives the notice as `props.status`, not in its `flash` field:

```rust
async fn share(&self, request: &Request) -> laravel::Result<Props> {
    Ok(props! {
        status => request.session()?.get::<String>("status"),
    })
}
```

If you'd rather handle expired forms on the frontend without redirecting away from unsaved input, listen for Inertia's `httpException` event in `resources/js/app.tsx` and check the `X-CSRF-Error` header that Laravel sends on token mismatches:

```tsx
import { router } from "@inertiajs/react";

router.on("httpException", (event) => {
    if (event.detail.response.headers["x-csrf-error"] === "token-mismatch") {
        event.preventDefault();
        // Show a notice or dialog prompting the user to refresh...
    }
});
```

<a name="history-encryption"></a>
## History encryption

Inertia caches each page's props in the browser's history state so the back button can restore previous pages instantly without a server request. After a user logs out, however, someone pressing the back button could still see private pages from their session. To prevent this, enable history encryption in `HandleInertiaRequests::configure`:

```rust
use laravel::inertia;

impl inertia::Middleware for HandleInertiaRequests {
    fn configure(&self, config: inertia::Config) -> inertia::Config {
        config.encrypt_history(true)
    }
}
```

Then call `inertia::clear_history()?` when the user [logs out](authentication.md#logging-out). Inertia discards its encryption key so the browser's back button can no longer decrypt previously visited pages.

If you only want to encrypt specific pages, leave `configure` unchanged and chain `.encrypt_history(true)` onto `inertia::render`:

```rust
inertia::render("Billing/Invoices", props! { invoices }).encrypt_history(true)
```

History encryption relies on the browser's Web Crypto API, which is available only over HTTPS and on `localhost`.

<a name="asset-versioning"></a>
## Asset versioning

When you deploy new frontend assets, users with your application already open are still running older JavaScript. Inertia detects a version mismatch on their next visit and performs a full page reload so they pick up the new assets automatically.

By default, Laravel computes the asset version by hashing your Vite build manifest. If you'd like to supply your own asset version, override `version` on `HandleInertiaRequests`:

```rust
use laravel::inertia;

impl inertia::Middleware for HandleInertiaRequests {
    fn version(&self) -> Option<String> {
        Some(env!("CARGO_PKG_VERSION").to_owned())
    }
}
```

<a name="server-side-rendering"></a>
## Server-side rendering

Without server-side rendering, a visitor's initial page load receives an empty root container until the browser downloads and executes your JavaScript bundle. Server-side rendering (SSR) renders that initial HTML on the server so browsers and search engines receive the complete markup immediately.

SSR is disabled by default. Enable it in `.env`:

```ini
INERTIA_SSR=true
```

During local development, Vite renders your pages on demand. In production, build the SSR bundle with `npm run build:ssr` and run the SSR server alongside your Laravel binary with `node bootstrap/ssr/app.js`. Make sure the bundle exists before starting your application, because outside debug mode Laravel checks for it only once on startup.

If the SSR server is unreachable or a page fails to render, Laravel falls back to normal client-side rendering automatically.

> [!NOTE]
> If you deploy to [Laravel Cloud](https://laravel.com/cloud), Cloud can build and run your Inertia SSR server for you automatically with no extra server management.

<a name="inspecting-requests-with-devtools"></a>
## Inspecting requests with DevTools

Use the [Inertia DevTools extension](https://laravel.com/inertia/docs/devtools) to inspect the props, status, and matched route for a visit. To start recording, set `INERTIA_DEVTOOLS_ENABLED=true` in `.env` and restart the application. Open the app on `localhost` or `127.0.0.1`, then select the **Inertia** tab in your browser's developer tools.

Laravel records only when `APP_ENV=local` and the browser connects over loopback. It keeps recent entries in memory and does not record request bodies or credential headers. For client-side details such as visit grouping, run the Vite development server.

If you reach your local application through another host, such as a tunnel or a remote development environment, list that host in `INERTIA_DEVTOOLS_HOSTS`, separated by commas. A name such as `*.example.com` matches every subdomain of `example.com`. Laravel then records requests to those hosts from any address when `APP_ENV=local`:

```ini
INERTIA_DEVTOOLS_HOSTS=*.ngrok.app
```

<a name="testing-pages"></a>
## Testing pages

In your [HTTP tests](testing.md), call `assert_inertia()` on a test response to assert against the rendered page component and props:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_user_page_shows_the_user(app: Application) {
    app.get("/users/1")
        .await
        .assert_inertia()
        .component("Users/Show")
        .has("user")
        .equals("user.name", "Taylor")
        .missing("user.password");
}
```

Prop paths support "dot" notation, like `user.name` or `users.0.name`. Calling `component(...)` also verifies that a matching page file exists in `resources/js/pages`, so a misspelled component name fails the test.

| Assertion | Asserts |
| --- | --- |
| `component(name)`, `url(url)`, `version(version)` | The page's component, URL, or asset version. |
| `has(path)`, `missing(path)` | That a prop exists, or doesn't. |
| `has_any(&[..])` | That at least one of the listed props exists. |
| `equals(path, value)` | A prop's value (objects match regardless of key order). |
| `satisfies(path, \|value: T\| ..)` | That a prop deserializes as `T` and satisfies the closure (for example, `\|views: u64\| views > 10`). |
| `contains(path, item)` | That a list item or object value equals `item` in full. For partial checks, use `satisfies`. |
| `has_count(path, count)`, `has_count_in(path, 1..=3)` | How many items a list or object prop contains. |
| `deferred(group, &[..])` | The props deferred in a group. |
| `flash(path, value)`, `has_flash(path)`, `missing_flash(path)` | The page's flash data. |
| `scope(path, ..)`, `first(path, ..)`, `each(path, ..)` | Props inside a nested object or list item, as [Scoping assertions](#scoping-assertions) shows below. |

<a name="scoping-assertions"></a>
### Scoping assertions

To assert on a nested object, scope into it with `scope`. Paths inside the closure are relative to the scoped prop. Use `first` to scope into the first item of a list, and `each` to assert on every item in a list:

```rust
app.get("/posts")
    .await
    .assert_inertia()
    .has_count("posts", 2)
    .first("posts", |post| {
        post.equals("title", "Hello")
            .satisfies("views", |views: u64| views > 10)
            .scope("author", |author| author.equals("name", "Taylor").etc())
    })
    .each("posts", |post| post.has("id").missing("author.email").etc());
```

A scoped closure fails if any prop inside the scoped object goes unasserted, catching unexpected props that slip onto a page. Call `etc()` at the end of a scope when you want to allow remaining props without asserting on each of them.

<a name="testing-partial-reloads"></a>
### Testing partial reloads

To test how a page behaves during a [partial reload](#lazy-deferred-and-other-props), reload the asserted page directly. `reload_only` requests only the specified props (matching `router.reload({ only: [..] })`), `reload_except` requests every prop except the listed ones, and `reload` reloads the entire page. Each reload reuses the original request's headers, cookies, and authenticated user:

```rust
let page = app.get("/posts/1").await.assert_inertia();

page.missing("reviews");

page.reload_only(&["reviews"]).await.has_count("reviews", 3);

page.reload_except(&["reviews"]).await.has("post").missing("reviews");
```

To simulate the browser fetching [deferred props](#deferred-props) after the initial render, call `load_deferred_props`, or call `load_deferred_groups` to load only specific deferred groups:

```rust
let page = app.get("/dashboard").await.assert_inertia();

page.missing("stats").deferred("default", &["stats"]);

page.load_deferred_props().await.has("stats.visits");

page.load_deferred_groups(&["sidebar"]).await.has("teams");
```
