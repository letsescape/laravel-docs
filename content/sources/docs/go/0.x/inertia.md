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

Building a single-page application usually means maintaining two separate applications: a JSON API on the server and a frontend client that manages routing and data fetching. [Inertia](https://laravel.com/inertia) lets you skip the API. You define routes and handlers as you would for server-rendered [views](views.md), and each handler renders a React, Vue, or Svelte page component with the props it needs.

For example, a handler in `handlers/posts/posts.go` loads a post and passes it to the `Posts/Show` component:

```go
package posts

import (
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Show", inertia.Props{"post": post})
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

Inertia support is built into Laravel, in the `inertia` package. [New applications](installation.md) come set up with React, TypeScript, Tailwind, and [Vite](vite.md), and add the Inertia middleware for you, so you can start [rendering pages](#rendering-pages) right away.

> [!NOTE]
> This guide covers how Inertia integrates with Laravel and its most common features. For complete details on client-side features such as persistent layouts, manual visits, scroll management, and Vue or Svelte adapters, check out the [Inertia documentation](https://laravel.com/inertia/docs).

<a name="the-inertia-middleware"></a>
## The Inertia middleware

You configure Inertia with the fields of `inertia.Middleware`, which new applications append to the `web` [middleware group](middleware.md) in `bootstrap/app.go`, after the [authentication](authentication.md) middleware. Every field is optional, so you only set what you need. By default, new applications share the application's name and the session's `status` value with every page, and render errors using the `Error` page component:

```go
package bootstrap

import (
	laravel "go.laravel.com"
	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"app/models"
	"app/resources"
)

func Options() laravel.Options {
	return laravel.Options{
		// ...
		Views: resources.Views,
		Middleware: func(m *laravel.Middleware, cfg *config.Config) {
			m.Web.Append(auth.Session[models.User]{})
			m.Web.Append(inertia.Middleware{
				Share:     share,
				ErrorPage: "Error",
			})
		},
	}
}

func share(r *web.Request) (inertia.Props, error) {
	return inertia.Props{
		"name":   config.From(r).App.Name,
		"status": r.Session().Get("status"),
	}, nil
}
```

The other fields of `inertia.Middleware` customize the [root view](#using-another-root-view) and [asset version](#asset-versioning), and turn on [history encryption](#history-encryption) for every page. `AllErrors` sends [every validation message](#validation-errors) of a field rather than only the first. If your `createInertiaApp` call mounts the page in an element other than `app`, set `RootID` to the same `id`.

Inertia works only on routes that run `inertia.Middleware`. Calling `inertia.Render` on a route outside the `web` group (for example, a route in `routes/api.go`) returns a server error.

<a name="the-root-view"></a>
## The root view

A user's first visit to your application receives a full HTML document called the root view, which bootstraps your frontend and mounts the page. Subsequent visits fetch only the next page's JSON data. By default, the root view is `resources/views/app.html`:

```html
<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        {{viteReactRefresh}}
        {{vite "resources/js/app.tsx" (print "resources/js/pages/" .Component ".tsx")}}
        {{.Head}}
    </head>
    <body>
        {{.Body}}
    </body>
</html>
```

The root view's data is an `inertia.Root`, which holds these fields:

| In the root view | What it renders |
| --- | --- |
| `{{.Body}}` | The root element where Inertia mounts the page. |
| `{{.Head}}` | The page's [head metadata](head.md#in-inertia-pages), followed by any other head tags that [server-side rendering](#server-side-rendering) returns. |
| `{{.Component}}` | The page component's name (for example, `Users/Show`). |
| `{{.Props}}`, `{{.URL}}`, `{{.Version}}` | The page's props, URL, and [asset version](#asset-versioning). |
| `{{.Data}}` | The data your handler passed with `inertia.ViewData`, as shown below. |

The root view is a standard [view](views.md), so it may call any of [Laravel's helpers](templates.md#laravels-helpers) (like `vite`) and use a layout. Sometimes the root view needs a value that the page component doesn't, like a class on the `<html>` element for a dark theme. To pass data only to the root view for a single response without sending it as an Inertia prop, call `inertia.ViewData` before you render:

```go
func Dashboard(r *web.Request) *web.Response {
	inertia.ViewData(r, "theme", "dark")

	return inertia.Render("Dashboard")
}
```

The root view reads the value from `.Data`, as in `<html lang="en" class="{{.Data.theme}}">`. An Inertia visit receives the page as JSON without the root view, so only a full page load uses `.Data`.

Outside [debug mode](errors.md#debug-mode), Laravel reads your Vite build once on startup, so restart your application after rebuilding your frontend assets.

<a name="using-another-root-view"></a>
### Using another root view

To render a different template as your root view, set the `RootView` field of `inertia.Middleware` to the view's name:

```go
m.Web.Append(inertia.Middleware{
	RootView:  "layouts.inertia",
	Share:     share,
	ErrorPage: "Error",
})
```

<a name="rendering-pages"></a>
## Rendering pages

To render an Inertia page from a handler, return `inertia.Render` with the page component's name and its props:

```go
package users

import (
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Users/Show", inertia.Props{"user": user})
}
```

Page components live in `resources/js/pages`, so `Users/Show` renders `resources/js/pages/Users/Show.tsx`.

If a page needs no props beyond your [shared data](#shared-data), you may omit the props argument:

```go
return inertia.Render("Dashboard")
```

For pages whose props you want to type-check at compile time, define a struct with `json` tags and a `Component() string` method (satisfying `inertia.Page`), then return `inertia.RenderPage`. Struct fields may hold plain values or `*inertia.Prop` wrappers such as [`inertia.Defer`](#deferred-props), [`inertia.Lazy`](#lazy-deferred-and-other-props), or [`inertia.Optional`](#load-when-visible):

```go
type ShowUserPage struct {
	User     models.User   `json:"user"`
	CanEdit  bool          `json:"canEdit"`
	Posts    *inertia.Prop `json:"posts"`
	Activity *inertia.Prop `json:"activity"`
}

func (ShowUserPage) Component() string { return "Users/Show" }

func Show(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r)
	if err != nil {
		return web.Fail(err)
	}

	posts := model.Query[models.Post]().
		WhereEq("user_id", user.ID).
		Latest()

	activity := model.Query[models.Activity]().
		WhereEq("user_id", user.ID).
		Latest()

	return inertia.RenderPage(ShowUserPage{
		User:     user,
		CanEdit:  true,
		Posts:    inertia.Defer(posts.Get),
		Activity: inertia.Lazy(activity.Get),
	})
}
```

If a page needs no handler logic at all, register it directly in `routes/web.go` with [`route.Inertia`](routing.md#view-and-inertia-routes), giving it the URI and the component's name:

```go
route.Inertia("/about", "About")
```

<a name="props"></a>
### Props

`inertia.Props` is a map from each prop's name to its value, and a value may be anything that encodes to JSON, including a model. To set a nested prop, write its key with dots, so `"auth.permissions"` becomes `permissions` inside `auth`:

```go
return inertia.Render("Users/Show", inertia.Props{
	"user":             user,
	"canEdit":          true,
	"auth.permissions": []string{"users.edit"},
})
```

Keys keep the exact casing you write, and they're the names your components read, so name props the way your frontend expects, which is usually camelCase.

To include a prop only sometimes, add it to the map in an `if` before you render:

```go
props := inertia.Props{"user": user}
if user.EmailVerifiedAt == nil {
	props["verificationNotice"] = "Please verify your email address."
}

return inertia.Render("Users/Show", props)
```

A prop you don't add is omitted completely rather than sent as `null`, unlike a nil pointer, which the page receives as `null`.

Every prop is sent to the browser and visible to anyone inspecting the page. Send only what the page needs, and leave a struct's private fields out of its JSON with `json:"-"`, as the `User` model in new applications does for its password and remember token.

JavaScript holds integers exactly only up to `9007199254740991`, so the browser rounds a larger one (like a 64-bit ID from another system), and a link built from it would point at the wrong record. If your props hold such integers, set `PreserveBigIntegers: true` on `inertia.Middleware`, or call `inertia.PreserveBigIntegers(r)` in a single page's handler. If `PreserveBigIntegers` is enabled globally, call `inertia.PreserveBigIntegers(r, false)` to turn it off for a specific page. Inertia's client then receives each of those integers as a [`BigInt`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt), so type the prop as `bigint` in your component.

<a name="deferred-props"></a>
### Deferred props

When a page includes expensive data that shouldn't delay the initial page render (for example, a user's posts or dashboard analytics), wrap it in `inertia.Defer`. Inertia omits the prop from the first response and fetches it automatically in a background request right after the page mounts:

```go
package users

import (
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r)
	if err != nil {
		return web.Fail(err)
	}

	posts := model.Query[models.Post]().WhereEq("user_id", user.ID).Latest()

	return inertia.Render("Users/Show", inertia.Props{
		"user":  user,
		"posts": inertia.Defer(posts.Get),
	})
}
```

A prop function takes a `context.Context` and returns a value and an error, so you may pass a query's `Get` method as it is. For other work, pass a function literal: `inertia.Defer(func(ctx context.Context) (int, error) { ... })`. Laravel runs prop functions after your handler returns, when the page renders, and passes them the request's context.

On the frontend, wrap the deferred content in Inertia's `<Deferred>` component and pass a `fallback` element to display while the prop is loading:

```tsx
import { Deferred } from '@inertiajs/react';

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

By default, all deferred props on a page are fetched together in a single follow-up request. To fetch slower props in a separate parallel request, pass a group name as the second argument to `inertia.Defer`. If a prop function returns an error, the page fails as if your handler had passed the error to `web.Fail`. You may chain `.Rescue()` so a failing prop is reported and left out, and the other props in the request still load:

```go
"posts": inertia.Defer(posts.Get, "posts").Rescue(),
```

<a name="load-when-visible"></a>
### Load when visible

Sometimes a section further down the page (like comments or related items) doesn't need to be loaded unless the user actually scrolls to it. Pair `inertia.Optional` on the server with Inertia's `<WhenVisible>` component on the frontend:

```go
func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	comments := model.Query[models.Comment]().WhereEq("post_id", post.ID)

	return inertia.Render("Posts/Show", inertia.Props{
		"post":     post,
		"comments": inertia.Optional(comments.Get),
	})
}
```

On the frontend, `<WhenVisible>` watches the element with an `IntersectionObserver` and requests the `comments` prop in a partial reload once it enters the viewport:

```tsx
import { WhenVisible } from '@inertiajs/react';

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

You may pass a pixel `buffer` prop (`buffer={500}`) to start loading the data before the user scrolls all the way to the element.

<a name="lazy-deferred-and-other-props"></a>
### Lazy and other props

Beyond deferred props, Inertia provides prop types that control when each prop is evaluated and how the client updates it during partial reloads (for example, `router.reload({ only: ['posts'] })` when a user changes a filter):

| Prop | Behavior |
| --- | --- |
| `inertia.Lazy(fn)` | Evaluated only when the response includes the prop. A plain function in `inertia.Props` is lazy, too. |
| `inertia.Optional(fn)` | Sent only when a partial reload explicitly requests it. |
| `inertia.Always(value)` | Included in every response, even partial reloads that didn't ask for it. |
| `inertia.Merge(value)` | Appended to the existing prop value on the client (for example, in "load more" lists). Chain `.Prepend()` to put new items first, `.MatchOn("id")` to replace items the page already has, or `.AppendAt("data")` to merge only the list inside a [paginator](pagination.md). `inertia.DeepMerge(value)` merges at every depth. |
| `inertia.Once(value)` | Resolved once and cached on the client. Chain `.For(24 * time.Hour)` to expire it after a duration, `.Until(t)` to expire it at a `time.Time`, or `.Fresh(condition)` to force a refresh when a condition is true. |
| `inertia.Scroll(fn)` | Wraps a [paginator](pagination.md#infinite-scroll) for Inertia's `<InfiniteScroll>` component. |

You may combine these with method calls, so `inertia.Defer(fn).Merge()` is a deferred prop that merges.

<a name="shared-data"></a>
## Shared data

Some data belongs on every page, such as the logged-in user shown in your navigation bar. Rather than passing it from every handler, return it from the `Share` function of `inertia.Middleware` so every page receives it alongside its own props. `Share` returns an error as well as the props, so it may query the database, and an error it returns fails the request as an error from your handler would. A page's own prop replaces a shared prop of the same name. Keep shared data lean, since every Inertia response carries it.

To share the logged-in user with every page, add `"auth.user"` to the `share` function in [`bootstrap/app.go`](#the-inertia-middleware) with [`models.CurrentUser`](authentication.md#retrieving-the-logged-in-user). Pages receive `null` for guests:

```go
func share(r *web.Request) (inertia.Props, error) {
	return inertia.Props{
		"name":      config.From(r).App.Name,
		"auth.user": models.CurrentUser(r),
	}, nil
}
```

`Share` runs on every request before your handler. If a shared prop is expensive to compute or may be modified by your handler (like a shopping cart count stored in the session), wrap it in [`inertia.Lazy`](#lazy-deferred-and-other-props) so Inertia evaluates it when the page renders, after your handler returns:

```go
package bootstrap

import (
	"context"

	"go.laravel.com/config"
	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"app/models"
)

func share(r *web.Request) (inertia.Props, error) {
	return inertia.Props{
		"name":      config.From(r).App.Name,
		"auth.user": models.CurrentUser(r),
		"cartCount": inertia.Lazy(func(context.Context) (int, error) {
			cart, _ := r.Session().Value[[]string]("cart")

			return len(cart), nil
		}),
	}, nil
}
```

Because `Share` reads the authenticated user before your handler runs, always redirect after logging a user in or out so the next page receives the updated user.

Sometimes a prop belongs only on a group of routes, like the active team on routes under `/teams/{team}`. Rather than checking the route inside `bootstrap/app.go`, call `inertia.Share` from that group's middleware or from a handler:

```go
func ShareTeam(r *web.Request, next web.Next) *web.Response {
	team, err := model.FromRoute[models.Team](r)
	if err != nil {
		return web.Fail(err)
	}

	inertia.Share(r, "team", team)

	return next(r)
}
```

Props shared with `inertia.Share` follow the same rules as `Middleware.Share`: a page's own prop replaces a shared prop of the same name, and dotted keys like `"auth.can"` merge into a shared object.

<a name="links-and-prefetching"></a>
## Links and prefetching

To navigate between pages without triggering a full browser reload, use Inertia's `<Link>` component in place of standard `<a>` tags:

```tsx
import { Link } from '@inertiajs/react';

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

When a link uses a method other than `GET` (`POST` or `DELETE`), pass `as="button"` so Inertia renders a `<button>` element instead of an anchor tag.

<a name="prefetching"></a>
### Prefetching

To make navigation feel instantaneous, add the `prefetch` prop to any `<Link>`. By default, Inertia prefetches the destination page's data when the user hovers over the link for more than 75 milliseconds, and caches the response briefly so clicking the link renders immediately:

```tsx
import { Link } from '@inertiajs/react';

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

Because a user might hover over a link without clicking it, you can check [`r.IsPrefetch()`](requests.md#content-negotiation) in your handler to skip side effects such as incrementing a page view counter:

```go
if !r.IsPrefetch() {
	// Count the view...
}
```

<a name="forms"></a>
## Forms

Inertia's `<Form>` component and `useForm` hook submit standard HTTP requests to your Laravel handlers without triggering a full browser reload. Your handler validates the input, saves the data, and returns a redirect, and Inertia updates the page or displays the validation errors.

For most forms, Inertia's `<Form>` component works like a standard HTML `<form>` while exposing `errors`, `processing`, and other state through a render prop:

```tsx
import { Form } from '@inertiajs/react';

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

When you need programmatic control over form state (for example, modifying fields dynamically or resetting values after submission), use the `useForm` hook instead:

```tsx
import { useForm } from '@inertiajs/react';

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

On the server, your handler validates the submission with `r.Validate`, saves the record, and returns a redirect:

```go
package posts

import (
	"go.laravel.com/auth"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type StorePost struct {
	Title string `json:"title"`
	Body  string `json:"body"`
}

func (StorePost) Authorize(r *web.Request) error {
	return auth.Authenticated(r)
}

func (f *StorePost) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Body, rule.Required),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StorePost]()
	if err != nil {
		return web.Fail(err)
	}

	post := models.Post{UserID: models.CurrentUser(r).ID, Title: form.Title, Body: form.Body}
	if err := model.Create(r, &post); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.show", &post)
}
```

If validation fails, Laravel redirects back and populates `errors` on the page, so `<Form>` and `useForm` display each field's error right away while keeping the user's input intact.

> [!NOTE]
> To learn more about file uploads, resetting fields, dirty state, and other client-side form options, check out the [Inertia forms documentation](https://laravel.com/inertia/docs/forms).

<a name="validation-errors"></a>
### Validation errors

Validate form submissions with [`r.Validate`](validation.md), and pass its error to `web.Fail`. When validation fails, Laravel redirects back and populates the page's `errors` prop with each field's first message (`{"title": "The title field is required."}`), so Inertia's form helpers display each field's error.

If your form shows every problem with a field at once (like each rule a new password breaks), set `AllErrors: true` on `inertia.Middleware`. Each field then holds a list of its messages, so type `errors` as lists of strings on the page.

If your handler detects an error that validation rules didn't catch (for example, a name that is already taken), return [`web.Invalid`](validation.md#adding-errors-after-validation) with the field and its message. Laravel redirects back and populates the `errors` prop:

```go
return web.Invalid("name", "This name is already in use.")
```

<a name="flash-data"></a>
### Flash data

After saving a form, you'll often want to show a toast or confirmation banner on the next page. Call `inertia.Flash`, which works like [session flash data](session.md#flash-data) but delivers the value in the page's `flash` field rather than its props, so the message doesn't reappear when the user navigates with their browser's back button:

```go
func Store(r *web.Request) *web.Response {
	// Create the user...

	inertia.Flash(r, "toast", "User created!")

	return web.Back()
}
```

The flashed value may be anything that encodes to JSON. To flash data onto a page you are rendering directly, call `inertia.Flash` before `inertia.Render`:

```go
inertia.Flash(r, "toast", "Welcome back!")

return inertia.Render("Users/Index", inertia.Props{"users": users})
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

Redirect from Inertia handlers using [`web.Redirect`](responses.md#redirects) as usual. After a `PUT`, `PATCH`, or `DELETE` request, `inertia.Middleware` converts `302` redirects into `303` so the browser follows the redirect with a `GET` request.

Because an Inertia visit can't follow a redirect to another domain, return `inertia.Location` when redirecting to an external URL (like a Stripe checkout page), or when you want to force a full page reload:

```go
func Billing(r *web.Request) *web.Response {
	return inertia.Location("https://billing.stripe.com/p/session/test_123")
}
```

<a name="polling"></a>
## Polling

When a page needs to stay up to date on a regular interval without setting up WebSockets, use Inertia's `usePoll` hook. Pass the polling interval in milliseconds, and Inertia reloads the page on that schedule and stops polling when the component unmounts:

```tsx
import { usePoll } from '@inertiajs/react';

export default function Dashboard({ stats }: { stats: Stats }) {
    usePoll(5000);

    return <div>Active users: {stats.activeUsers}</div>;
}
```

To refresh only specific props on each poll, pass partial reload options as the second argument. You may also destructure `start` and `stop` to control polling manually:

```tsx
import { usePoll } from '@inertiajs/react';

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

Some pages display values that change while the user is viewing them, such as an order's status or an unread notification count. A live prop refreshes whenever the page receives a matching [broadcast event](broadcasting.md). By default, Inertia's client triggers a partial reload for that prop so it receives the latest value from your handler.

To make a prop live, pass the event to its `Live` method. The prop listens on every channel that the event's `BroadcastOn` returns:

```go
package orders

import (
	"context"
	"fmt"

	"go.laravel.com/broadcast"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

type OrderUpdated struct {
	OrderID int64 `json:"order_id"`
}

func (e OrderUpdated) BroadcastOn() []broadcast.Channel {
	return []broadcast.Channel{broadcast.Private(fmt.Sprintf("orders.%d", e.OrderID))}
}

func Show(r *web.Request) *web.Response {
	id, err := r.PathInt("order")
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Orders/Show", inertia.Props{
		"order": inertia.Lazy(func(ctx context.Context) (models.Order, error) {
			return model.Find[models.Order](ctx, id)
		}).Live(OrderUpdated{OrderID: id}),
	})
}
```

In your application, `OrderUpdated` would live in your `events` package with your other events, as the later examples on this page assume. `Live` only reads the event's channels and name, and doesn't broadcast the event. To refresh a prop in response to several events, pass each event to `Live`. Live props may also be `Defer`, `Optional`, `Once`, or `Always`, and `inertia.Live(value, event)` makes a plain value live, though merging props can't be live.

<a name="set-up-the-client"></a>
### Set up the client

Live props require Inertia's frontend client `3.11` or later and a transport passed to the `live` option of `createInertiaApp`. If your application uses an earlier client, update it first:

```shell
npm install @inertiajs/react@^3.11.0 @inertiajs/vite@^3.11.0
```

When using Reverb with React, [install and configure Echo](broadcasting.md#installing-echo), then pass the `echo()` transport in `resources/js/app.tsx`:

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

Inertia subscribes and unsubscribes as users navigate between pages. Private and presence channels require channel authorization. To learn more, check out the broadcasting guide's section on [authorizing subscriptions](broadcasting.md#authorizing-subscriptions).

To test live props locally, configure [broadcasting](broadcasting.md#configuration) to use Reverb and run `laravel reverb:start` alongside your application and queue worker. To learn more about running the local server, check out the [WebSockets guide](websockets.md).

<a name="listen-on-one-channel"></a>
### Listen on one channel

By default, a live prop listens on every channel its event broadcasts on. If `OrderUpdated` broadcasts on both `orders.42` and `orders`, the prop would refresh whenever any order changes. To listen on a single specific channel, pass the channel and the event to `LiveOn`. The event's zero value is enough, because `LiveOn` only reads the event's name:

```go
"orders": inertia.Defer(model.Query[models.Order]().Latest("id").Get).
	LiveOn(broadcast.Private("orders"), events.OrderUpdated{}),
```

<a name="throttle-refreshes"></a>
### Throttle refreshes

By default, Inertia's client refreshes each live prop at most once per second. To change that interval for a specific prop, chain `.Throttle(...)` with a duration. The client coalesces the events it receives during the interval into a single refresh:

```go
"orders": inertia.Defer(model.Query[models.Order]().Latest("id").Get).
	LiveOn(broadcast.Private("orders"), events.OrderUpdated{}).
	Throttle(5 * time.Second),
```

<a name="broadcast-new-values"></a>
### Broadcast new values

By default, every open tab listening for an event sends a partial reload request back to your server, which can create a spike of traffic if a dashboard is open in thousands of browsers at once. To push updated prop values directly inside the broadcast payload instead, give the event a `BroadcastProps` method that returns the new values, keyed by prop name:

```go
type OrderUpdated struct {
	OrderID int64  `json:"order_id"`
	Status  string `json:"status"`
}

func (e OrderUpdated) BroadcastOn() []broadcast.Channel {
	return []broadcast.Channel{broadcast.Private(fmt.Sprintf("orders.%d", e.OrderID))}
}

func (e OrderUpdated) BroadcastProps() any {
	return map[string]any{"order": map[string]any{"id": e.OrderID, "status": e.Status}}
}
```

Inertia's client updates those props directly in the browser without making an extra HTTP request. A listening prop that the event carries no value for refreshes with a partial reload as usual. To learn more about the event's payload, check out the broadcasting guide's section on [custom broadcasts](broadcasting.md#custom-broadcasts).

Inertia's client sends the page's socket ID on every request, so broadcasting the event with a context from [`broadcast.ToOthers`](broadcasting.md#dispatch-options) skips refreshing the tab that triggered the change.

> [!WARNING]
> Every subscriber on a channel receives the exact same broadcast payload. Only broadcast prop values that every subscriber is allowed to see, and let per-user data refresh with a normal partial reload.

<a name="error-pages"></a>
## Error pages

When an error occurs or a visitor requests a missing URL, you usually want the error page to match your application's layout. Name a page component in the `ErrorPage` field of `inertia.Middleware` to render errors with that Inertia component, as new applications do with `ErrorPage: "Error"` in [`bootstrap/app.go`](#the-inertia-middleware):

```go
m.Web.Append(inertia.Middleware{
	Share:     share,
	ErrorPage: "Error",
})
```

Your `Error` component in `resources/js/pages/Error.tsx` receives your shared props and an `error` prop holding the error's `status` and the `message` to show (`{"status": 404, "message": "Not Found"}`). The message is the status's reason phrase, except on a `403`, where it's the error's message (like a policy's denial). Requests that expect JSON still receive JSON, and server errors in [debug mode](errors.md#debug-mode) still display the debug page.

On routes that run `inertia.Middleware`, this component replaces your HTML [error views](errors.md#error-pages). Because an unmatched URL doesn't run route middleware, new applications end `routes/web.go` with a [fallback route](routing.md#fallback-routes) so `404` pages render through your Inertia `Error` component as well:

```go
route.Fallback(func(*web.Request) *web.Response {
	return web.Abort(http.StatusNotFound)
})
```

<a name="rendering-an-error-as-a-page"></a>
### Rendering an error as a page

To render a specific error type with a dedicated Inertia page, such as a declined-card page with a link to update billing details, give the error type a [`Respond` method](errors.md#errors-that-build-their-own-response) that renders the page. Laravel sends the response that `Respond` builds instead of rendering your `Error` component:

```go
type CardDeclined struct {
	Code string
}

func (e *CardDeclined) Error() string {
	return "Your card was declined."
}

func (e *CardDeclined) Respond(r *web.Request) *web.Response {
	return inertia.Render("Billing/CardDeclined", inertia.Props{"code": e.Code}).
		WithStatus(http.StatusPaymentRequired)
}
```

<a name="expired-pages"></a>
### Expired pages

A request that fails [CSRF protection](csrf.md#how-laravel-protects-your-application) receives a `403` `middleware.ErrCSRFTokenMismatch` error. Modern browsers on HTTPS pass origin verification, but on plain HTTP or older browsers, a user whose session expired while a form was open hits a token mismatch. Because CSRF protection runs before `inertia.Middleware`, Laravel renders the built-in `403` page and Inertia's client displays it in a modal over the form.

For a smoother experience, redirect the user back to their form with a notice. Write a function like `renderError` below, and set it as the [`Render` function](errors.md#rendering-errors) of the `Errors` option in `bootstrap/app.go` (`Errors: web.Errors{Render: renderError}`):

```go
import (
	"errors"
	"net/http"

	"go.laravel.com/middleware"
	"go.laravel.com/web"
)

func renderError(r *web.Request, err error) *web.Response {
	if errors.Is(err, middleware.ErrCSRFTokenMismatch) && r.Header.Get("X-Inertia") != "" {
		return web.Back().
			WithStatus(http.StatusSeeOther).
			With("status", "The page expired. Please try again.")
	}

	return nil
}
```

Keep all three parts of this function:

- Matching `middleware.ErrCSRFTokenMismatch` with `errors.Is` targets CSRF token failures only, so other `403` responses, such as authorization denials, still render as usual.
- Checking `X-Inertia` limits the redirect to Inertia visits, so JSON clients still receive a `403` JSON response and cross-site form submissions still receive an error page.
- Returning `303` instructs the browser to follow the redirect with a `GET` request. Because `inertia.Middleware` hasn't run yet, Laravel hasn't converted `302` to `303` for `PUT`, `PATCH`, or `DELETE` requests, and a `302` would repeat the original request method.

The redirect uses `With` to store the notice as [session flash data](session.md#flash-data). To display the notice, read `status` from the session in your `share` function. The destination page receives the notice as `props.status`, not in its `flash` field:

```go
func share(r *web.Request) (inertia.Props, error) {
	return inertia.Props{
		// The application's name and user...
		"status": r.Session().Get("status"),
	}, nil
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

Inertia caches each page's props in the browser's history state so the back button can restore previous pages instantly without a server request. After a user logs out, however, someone pressing the back button could still see private pages from their session. To prevent this, set `EncryptHistory` on `inertia.Middleware` in `bootstrap/app.go`:

```go
m.Web.Append(inertia.Middleware{
	Share:          share,
	ErrorPage:      "Error",
	EncryptHistory: true,
})
```

Then call `inertia.ClearHistory(r)` in the handler that [logs the user out](authentication.md#logging-out). Inertia discards its encryption key so the browser's back button can no longer decrypt previously visited pages.

If you only want to encrypt specific pages (like billing pages), leave `EncryptHistory` off and call `inertia.EncryptHistory(r)` in those pages' handlers:

```go
inertia.EncryptHistory(r)

return inertia.Render("Billing/Invoices", inertia.Props{"invoices": invoices})
```

If you enable `EncryptHistory` globally on `inertia.Middleware`, you may opt an individual page out by passing `false`:

```go
inertia.EncryptHistory(r, false)

return inertia.Render("Pricing")
```

History encryption relies on the browser's Web Crypto API, which is available only over HTTPS and on `localhost`.

<a name="asset-versioning"></a>
## Asset versioning

When you deploy new frontend assets, users with your application already open are still running older JavaScript. Inertia detects a version mismatch on their next visit and performs a full page reload so they pick up the new assets.

By default, Laravel computes the asset version by hashing your Vite build manifest, so most applications don't need to change it. If you'd like to supply your own asset version (for example, your release's Git commit), return it from the `Version` function of `inertia.Middleware`:

```go
m.Web.Append(inertia.Middleware{
	Share:     share,
	ErrorPage: "Error",
	Version:   func(r *web.Request) string { return os.Getenv("RELEASE") },
})
```

<a name="server-side-rendering"></a>
## Server-side rendering

Without server-side rendering, a visitor's initial page load receives an empty root container until the browser downloads and executes your JavaScript bundle. Server-side rendering (SSR) renders that initial HTML on the server so browsers and search engines receive the complete markup immediately.

SSR is disabled by default. Enable it in `.env`:

```ini
INERTIA_SSR=true
```

During local development, Vite renders your pages on demand while `npm run dev` runs. In production, build the SSR bundle with `npm run build:ssr` and run the SSR server alongside your application with `node bootstrap/ssr/app.js`. Laravel sends each page to the SSR server at `http://127.0.0.1:13714`. If your SSR server runs elsewhere, set `INERTIA_SSR_URL` to its address.

If the SSR server is unreachable or a page fails to render, Laravel logs the failure and falls back to normal client-side rendering.

> [!NOTE]
> If you deploy to [Laravel Cloud](https://laravel.com/cloud), Cloud can build and run your Inertia SSR server for you with no extra server management.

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

In your [HTTP tests](testing.md), call `AssertInertia` to check the rendered page component and `AssertProp` to check its props. For example, this test visits the `users.show` [named route](testing.md#named-routes) and checks that the page includes the user's name but omits their password:

```go
package feature_test

import (
	"testing"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestTheUserPageShowsTheUser(t *testing.T) {
	client := tests.New(t)

	user := client.Create(factories.User, func(u *models.User) { u.Name = "Taylor" })

	client.GetRoute("users.show", &user).
		AssertOK().
		AssertInertia("Users/Show").
		AssertProp("user.name", "Taylor").
		AssertPropMissing("user.password")
}
```

Prop paths support "dot" notation (`user.name` or `users.0.name`). `AssertProp` compares the prop with the JSON your expected value encodes to, so you may pass a struct, a map, or a slice. `AssertInertia` also verifies that a matching page file exists in `resources/js/pages`, so a misspelled component name fails the test.

To check how many items a list or object contains without comparing every value, use `AssertPropCount`. For example, after creating three posts, you may check that all three appear on the index page:

```go
client.Get("/posts").
	AssertInertia("Posts/Index").
	AssertPropCount("posts", 3)
```

| Assertion | Asserts |
| --- | --- |
| `AssertInertia(component)` | The page's component. |
| `AssertProp(path, want)`, `AssertPropMissing(path)` | A prop's value, or that the page doesn't have the prop. |
| `AssertPropCount(path, n)` | The number of items in a list or object. |
| `AssertDeferred(props...)` | That the page loads each prop after it renders. |
| `AssertFlash(path, want)` | The page's [flash data](#flash-data). |
| `AssertInertiaMatches(check)` | The props, with the [fluent JSON assertions](testing.md#fluent-json-assertions), as [Scoping assertions](#scoping-assertions) shows below. |
| `AssertTitle(text)`, `AssertMeta(name, content)` | The page's [head metadata](head.md#testing-the-head). |

Sometimes a test needs a prop's value for its next step, like an invite link to follow. Decode the prop directly with `Prop[T]`, or decode the page's [flash data](#flash-data) with `Flash[T]` (for example, a new API token that the page shows only once):

```go
link := client.Get("/events/7").AssertOK().Prop[string]("inviteLink")

client.Get(link).AssertOK()
```

<a name="scoping-assertions"></a>
### Scoping assertions

To assert on nested props, pass a function to `AssertInertiaMatches`, and scope into a nested object with `Scope`. Paths inside the function are relative to the scoped prop. Use `First` to scope into the first item of a list, and `Each` to assert on every item in a list:

```go
client.Get("/posts").AssertInertia("Posts/Index").AssertInertiaMatches(func(props *webtest.JSON) {
	props.Count("posts", 2).
		First("posts", func(post *webtest.JSON) {
			post.Equals("title", "Hello").
				Where("views", func(views int) bool { return views > 10 }).
				Scope("author", func(author *webtest.JSON) { author.Equals("name", "Taylor").Etc() })
		}).
		Each("posts", func(post *webtest.JSON) { post.Has("id").Missing("author.email").Etc() })
})
```

A scoped function fails if any prop inside the scoped object goes unasserted, catching unexpected props that slip onto a page, such as a user's email address on a public list. Call `Etc` at the end of a scope when you want to allow remaining props without asserting on each of them. At the top level, you may leave props unchecked, including `errors` and the props that every page shares.

<a name="testing-partial-reloads"></a>
### Testing partial reloads

To test how a page behaves during a [partial reload](#lazy-deferred-and-other-props), reload the asserted page directly. `ReloadOnly` requests only the specified props, matching `router.reload({ only: [...] })`, `ReloadExcept` requests every prop except the listed ones, and `Reload` reloads the entire page. Each reload sends the test client's cookies and logged-in user:

```go
page := client.Get("/posts/1").AssertPropMissing("reviews")

page.ReloadOnly("reviews").AssertProp("reviews.0.rating", 5)

page.ReloadExcept("reviews").AssertProp("post.id", 1).AssertPropMissing("reviews")
```

To simulate the browser fetching [deferred props](#deferred-props) after the initial render, call `LoadDeferredProps`, or call `LoadDeferredGroups` to load only specific deferred groups:

```go
page := client.Get("/dashboard").AssertDeferred("stats").AssertPropMissing("stats")

page.LoadDeferredProps().AssertProp("stats.visits", 120)

page.LoadDeferredGroups("sidebar").AssertProp("teams.0.name", "Laravel")
```
