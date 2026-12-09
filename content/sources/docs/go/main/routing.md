# Routing

- [Basic routing](#basic-routing)
    - [The default route files](#the-default-route-files)
    - [Available router methods](#available-router-methods)
    - [CSRF protection](#csrf-protection)
    - [Redirect routes](#redirect-routes)
    - [View and Inertia routes](#view-and-inertia-routes)
    - [Listing your routes](#listing-your-routes)
- [Route parameters](#route-parameters)
    - [Optional parameters](#optional-parameters)
    - [Wildcard parameters](#wildcard-parameters)
    - [Restricting parameter values](#restricting-parameter-values)
    - [Models in route parameters](#models-in-route-parameters)
    - [How routes are matched](#how-routes-are-matched)
- [Named routes](#named-routes)
- [Route groups](#route-groups)
    - [Prefixes](#prefixes)
    - [Middleware](#middleware)
    - [Route name prefixes](#route-name-prefixes)
    - [Head metadata](#head-metadata)
    - [Domain routing](#domain-routing)
- [Resource routes](#resource-routes)
    - [Nested resources](#nested-resources)
    - [Singleton resources](#singleton-resources)
    - [Middleware on some actions](#resource-middleware)
- [Fallback routes](#fallback-routes)
- [Form method spoofing](#form-method-spoofing)
- [Accessing the current route](#accessing-the-current-route)
- [Request limits](#request-limits)
- [Timeouts](#timeouts)
- [CORS](#cors)
- [The health route](#the-health-route)

<a name="basic-routing"></a>
## Basic routing

When someone visits a page in your application or submits a form, Laravel looks at the request's method and path, such as `GET /greeting`, and finds the route that matches it. The route tells Laravel which function should answer the request. The most basic route pairs a path with a function literal that returns the response:

```go
package routes

import (
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/routing"
	"github.com/laravel/go-framework/web"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/greeting", func(r *web.Request) *web.Response {
		return web.Text("Hello World")
	})
}
```

Function literals are handy for a quick page, but as your application grows, a route file full of them gets hard to read, because every page's logic sits in one place. So most routes point at a [handler](handlers.md) instead: a named function in a package under `handlers/`. The route file stays a short list of paths, and each handler holds the code for one page:

```go
import (
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/routing"

	"app/handlers/users"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/users", users.Index)
	route.Post("/users", users.Store)
}
```

<a name="the-default-route-files"></a>
### The default route files

Your routes live in two functions in the `routes` package, `Web` and `API`. Your application passes both functions to Laravel in `bootstrap/app.go`:

```go
package bootstrap

import (
	laravel "github.com/laravel/go-framework"

	"app/routes"
)

func Options() laravel.Options {
	return laravel.Options{
		Routes: laravel.Routes{
			Web:    routes.Web,
			API:    routes.API,
			Health: "/up",
		},
	}
}
```

For most applications, you'll start by defining routes in `routes/web.go`. These are the pages that browsers visit, and they run within the `web` [middleware group](middleware.md#middleware-groups), which gives them encrypted cookies, a [session](session.md), and [CSRF protection](csrf.md).

If other applications, scripts, or services will call your application's API, define those routes in `routes/api.go`. These routes are stateless, and they run within the `api` middleware group, which is empty by default. Laravel adds `/api` to the start of every path in `routes/api.go`, so a `route.Get("/version", ...)` in that file answers at `/api/version`. The [errors](errors.md) of these routes are always JSON. If your application has no API, leave `API` out of the options.

You may put your API under another prefix, such as one with a version number. Set `APIPrefix` beside your route functions in `bootstrap/app.go`:

```go
Routes: laravel.Routes{
	Web:       routes.Web,
	API:       routes.API,
	APIPrefix: "/api/v1",
},
```

By default, the [CORS](#cors) middleware only answers other origins on paths under `/api`. If your prefix starts somewhere else, such as `/v1`, add its paths to the CORS middleware's `Paths` too.

Each route function receives your application's [configuration](configuration.md), so you may register some routes only in some environments. For example, a page that previews your emails is useful while you work on them, but it shouldn't exist in production:

```go
// routes/web.go
func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/", welcome.Show)

	if cfg.App.Env == config.Local {
		route.Get("/previews/welcome-email", previews.WelcomeEmail)
	}
}
```

<a name="available-router-methods"></a>
### Available router methods

The router has a method for each HTTP method:

```go
route.Get(uri, handler)
route.Post(uri, handler)
route.Put(uri, handler)
route.Patch(uri, handler)
route.Delete(uri, handler)
route.Options(uri, handler)
```

A `Get` route also answers `HEAD` requests. To answer several methods, use `Match`. To answer every method, use `Any`:

```go
import "net/http"

route.Match([]string{http.MethodGet, http.MethodPost}, "/search", search.Show)

route.Any("/webhook", webhooks.Receive)
```

When a path has routes but none of them answers the request's method, Laravel responds with a `405 Method Not Allowed`.

Some libraries give you a standard `http.Handler`, such as a metrics endpoint, rather than a Laravel handler. To learn how to mount one with `route.Handle`, check out the handlers guide's section on [standard handlers](handlers.md#standard-handlers).

<a name="csrf-protection"></a>
### CSRF protection

Every HTML form that posts to a route in `routes/web.go` needs a CSRF token field. Laravel uses the token to tell a request from your own pages apart from one that another site forged. In a [view](views.md), `csrfField` writes the hidden field for you:

```html
<form method="POST" action="/profile">
    {{csrfField}}

    ...
</form>
```

To learn more about how Laravel checks the token, and how to send it from JavaScript or skip it for webhooks, check out the [CSRF protection guide](csrf.md).

<a name="redirect-routes"></a>
### Redirect routes

A route that only redirects to another URI doesn't need a handler. Use `Redirect` for a `302`, or `PermanentRedirect` for a `301`:

```go
route.Redirect("/here", "/there")

route.PermanentRedirect("/docs", "https://docs.example.com")
```

Redirects are especially handy when you rename part of your site. For example, say your blog's posts moved from `/posts` to `/articles`. Visitors and search engines still have the old links, so redirect them to the new ones. The destination may use the route's parameters, including a [wildcard](#wildcard-parameters):

```go
route.PermanentRedirect("/posts/{post}", "/articles/{post}")

route.PermanentRedirect("/blog/{slug...}", "https://blog.example.com/{slug...}")
```

The second redirect moves a whole section of your site to another domain. The wildcard `{slug...}` holds the rest of the path, slashes included, so `/blog/2026/hello-world` redirects to `https://blog.example.com/2026/hello-world`.

<a name="view-and-inertia-routes"></a>
### View and Inertia routes

Some pages have no logic behind them, such as an about page or a pricing page whose content lives entirely in its template. A handler that only renders the page would be a function with nothing in it, so the route may render a [view](views.md) or an [Inertia page component](inertia.md) itself. Use `View` with the view's name and its data, or `Inertia` with the name of the page component:

```go
route.View("/about", "about", nil)

route.Inertia("/pricing", "Pricing")
```

The view receives the data you pass, here `nil`, along with the data [shared with every view](views.md#sharing-data-with-all-views). The page component receives only your [shared props](inertia.md#shared-data). When a page needs data from the database or the request, write a handler.

<a name="listing-your-routes"></a>
### Listing your routes

The `route:list` command gives you an overview of every route your application defines. Each route in the list shows its method, URI, handler, and [name](#named-routes):

```shell
go run . route:list
```

You may also narrow the list. `--path` keeps the routes whose URI contains some text, `--name` and `--handler` keep the routes whose name or handler contains it, and `--method` keeps the routes that answer a method. `--middleware` lists the middleware each route runs under its handler, and `--json` prints the routes as JSON for scripts and other tools:

```shell
go run . route:list --path=api

go run . route:list --name=users --method=POST

go run . route:list --handler=photos --middleware
```

<a name="checking-your-routes"></a>
Laravel checks your routes when your application starts. If two routes answer the same requests, two routes share a name, or a path doesn't parse, your application refuses to start. Laravel lists every problem and names the file and line that registered each route:

```text
routing: 2 of the routes can't be registered:
routes/web.go:14: GET /users/{id}: pattern "GET /users/{id}" conflicts with pattern "GET /users/{user}": GET /users/{id} matches the same requests as GET /users/{user}
routes/web.go:21: GET /people: the name "users.index" already belongs to GET /users
```

Your tests build the application too, so a mistake in your routes fails your tests before it reaches production.

<a name="route-parameters"></a>
## Route parameters

Sometimes you need to capture a segment of the path, such as a user's ID. Name the segment in braces, and read the parameter in the handler with `r.PathValue`:

```go
import "github.com/laravel/go-framework/web"

route.Get("/users/{user}", func(r *web.Request) *web.Response {
	return web.Text("User " + r.PathValue("user"))
})
```

A route may have as many parameters as it needs:

```go
route.Get("/posts/{post}/comments/{comment}", comments.Show)
```

Each parameter fills a whole segment, so `/users/user-{id}` isn't a valid path.

`PathValue` returns a string. When you need the parameter as a number, call `r.PathInt` instead. If the segment isn't an integer, such as `/users/taylor`, `PathInt` returns an error that responds with a `404` when you pass it to `web.Fail`:

```go
func Show(r *web.Request) *web.Response {
	id, err := r.PathInt("user")
	if err != nil {
		return web.Fail(err)
	}

	// ...
}
```

<a name="optional-parameters"></a>
### Optional parameters

Add `?` to a parameter's name to make its segment optional. Only the last parameters of a path may be optional:

```go
route.Get("/posts/{year?}/{month?}", posts.Archive)
```

This route answers `/posts`, `/posts/2026`, and `/posts/2026/11`. When the request leaves a parameter out, `PathValue` returns `""`, so your handler decides what a missing parameter means:

```go
func Archive(r *web.Request) *web.Response {
	year := r.PathValue("year")
	if year == "" {
		// List the posts from every year...
	}

	// ...
}
```

<a name="wildcard-parameters"></a>
### Wildcard parameters

A wildcard parameter, written with `...` after its name, captures the rest of the path, slashes included. The wildcard must be the path's last segment:

```go
route.Get("/files/{path...}", files.Show)
```

A request for `/files/reports/2026/summary.pdf` reaches this route, and `r.PathValue("path")` returns `reports/2026/summary.pdf`.

> [!WARNING]
> A wildcard may hold `..`, which climbs out of a directory. If you open a file that a wildcard names, open it with `os.OpenInRoot`, which refuses a path outside its directory.

<a name="restricting-parameter-values"></a>
### Restricting parameter values

A parameter matches any text in its segment, but many routes only make sense for some values. For example, a user's ID is a number, so `/users/taylor` should be a `404` rather than reach your handler. Chain `Where` onto the route with the parameter's name and a constraint from the `routing` package:

```go
import "github.com/laravel/go-framework/routing"

route.Get("/users/{user}", users.Show).Where("user", routing.Number)
```

A request whose parameter doesn't fit gets a `404`, before the route's middleware and handler run. An optional parameter that the request leaves out isn't checked. These are the constraints the `routing` package provides:

| Constraint | Accepts |
| --- | --- |
| `routing.Number` | Digits, such as `42` |
| `routing.Alpha` | Letters, such as `taylor` |
| `routing.AlphaNumeric` | Letters and digits, such as `abc123` |
| `routing.UUID` | A UUID, such as `9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d` |
| `routing.ULID` | A ULID, such as `01ARZ3NDEKTSV4RRFFQ69G5FAV` |
| `routing.In(values...)` | Only the values you list |
| `routing.Matches(pattern)` | Text that the regular expression matches as a whole |

For example, a store may sell only movies, songs, and paintings, and its posts may have slugs of lowercase letters, digits, and dashes:

```go
route.Get("/categories/{category}", categories.Show).
	Where("category", routing.In("movies", "songs", "paintings"))

route.Get("/posts/{slug}", posts.Show).Where("slug", routing.Matches(`[a-z0-9-]+`))
```

With these routes, `/categories/songs` reaches the store's songs and `/categories/podcasts` is a `404`. A constraint is a `func(string) bool`, so you may also pass a function of your own.

If many routes share a parameter, such as an `id` in every admin route, call `Where` on the router instead. The routes you register on the router it returns restrict the parameter, and routes without the parameter are unaffected. A route's own `Where` replaces the router's for the same parameter:

```go
admin := route.Prefix("/admin").Where("id", routing.Number)

admin.Get("/users/{id}", adminusers.Show)
admin.Get("/teams/{id}", adminteams.Show)
```

`Where` restricts a [domain](#domain-routing) parameter too, such as the `{account}` in `{account}.example.com`. If a route restricts a parameter it doesn't have, such as after you rename `{user}` to `{member}`, your application refuses to start and names the route.

<a name="models-in-route-parameters"></a>
### Models in route parameters

When a parameter holds a [model](models.md)'s ID, such as the post's ID in `/posts/{post}`, call `model.FromRoute` in your handler to find the model. If no post has that ID, or the value isn't an ID at all, `FromRoute` returns an error that responds with a `404`:

```go
package posts

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(post)
}
```

To find a model by another column on one route, such as a post's slug, name the column after a colon in the route's path (`/blog/{post:slug}`), and `model.FromRoute` looks up by that column automatically. In a nested route such as `/users/{user}/posts/{post}`, find the post through its user, so one user's post never shows under another user's URL. To learn more, check out the models guide's section on [finding a model from a route](models.md#finding-a-model-from-a-route).

<a name="how-routes-are-matched"></a>
### How routes are matched

When several routes could match a path, Laravel chooses the most specific route, not the first one you registered. A fixed segment such as `create` is more specific than a parameter such as `{user}`, so `/users/create` reaches the first of these routes in either order:

```go
route.Get("/users/create", users.Create)
route.Get("/users/{user}", users.Show)
```

Sometimes neither route is more specific, such as `/teams/{team}/new` and `/teams/all/{view}`, which both match `/teams/all/new`. Then your application refuses to start, and Laravel names both routes.

<a name="named-routes"></a>
## Named routes

A name lets the rest of your application link to a route without repeating its path. To name a route, chain `Name` onto its definition:

```go
route.Get("/users/{user}", users.Show).Name("users.show")
```

In a handler or middleware, pass the name and the route's parameters to `urls.Route` to generate the route's URL, or to `web.RedirectRoute` to redirect to it:

```go
import (
	"github.com/laravel/go-framework/urls"
	"github.com/laravel/go-framework/web"
)

link, err := urls.Route(r, "users.show", "user", 7) // http://localhost/users/7

return web.RedirectRoute("users.show", "user", 7)
```

Because your links name the route rather than its path, you may change the route's path later without touching any code that links to it. To learn more, including adding query strings and creating signed URLs, check out the [URL generation guide](urls.md).

<a name="route-groups"></a>
## Route groups

Routes often share a prefix, middleware, or a domain. For example, every route in an admin area may start with `/admin` and need a signed-in user. Rather than repeat those settings on each route, ask the router for another router that has them. `Prefix`, `Name`, `Middleware`, and `Domain` each return a new router that registers routes into the same application, so you may keep a group of routes in a variable. Here, [`auth.Authenticate`](authentication.md#protecting-routes) sends visitors who haven't signed in to the login page:

```go
import "github.com/laravel/go-framework/auth"

admin := route.Prefix("/admin").Middleware(auth.Authenticate{})

admin.Get("/", dashboard.Show)
admin.Get("/users", adminusers.Index)
```

The original router doesn't change, so the routes you register on `route` afterward have neither the prefix nor the middleware.

If you'd like the group's routes indented under their settings, call `Group` with a function that receives the new router. This example registers the same routes as the previous example:

```go
route.Prefix("/admin").Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/", dashboard.Show)
	route.Get("/users", adminusers.Index)
})
```

You may also place a group inside another group. The inner group's prefix is added after the outer group's, and the inner group's routes run the middleware from both groups.

<a name="prefixes"></a>
### Prefixes

The `Prefix` method adds a path to the start of every route in the group. For example, you may want every admin route to start with `/admin`:

```go
admin := route.Prefix("/admin")

admin.Get("/users", adminusers.Index) // Answers /admin/users.
```

<a name="middleware"></a>
### Middleware

To run [middleware](middleware.md) on every route in a group, call `Middleware`. Laravel runs the middleware in the order you list them. Here, `billing.Subscribed{}` is a [middleware of your own](middleware.md#defining-middleware) that checks the user's subscription, so it runs after `auth.Authenticate` has found the user:

```go
account := route.Middleware(auth.Authenticate{}, billing.Subscribed{})

account.Get("/invoices", invoices.Index)
```

Sometimes a few routes shouldn't run one of their group's middleware. `Without` returns a router whose routes skip that middleware, including middleware from the `web` and `api` groups. You'll most often need `Without` to leave a webhook out of [CSRF protection](csrf.md#excluding-uris-from-protection):

```go
import "github.com/laravel/go-framework/middleware"

route.Without(middleware.ValidateCSRFToken{}).Post("/webhooks/stripe", webhooks.Stripe)
```

To learn more, check out the middleware guide's section on [excluding middleware](middleware.md#excluding-middleware).

<a name="route-name-prefixes"></a>
### Route name prefixes

An admin area often has routes that mirror your public ones, such as a list of users in each, and their names would collide. The `Name` method adds a prefix to the name of every route in the group. Laravel adds the prefix exactly as you write it, so end the prefix with a `.`:

```go
admin := route.Prefix("/admin").Name("admin.")

admin.Get("/users", adminusers.Index).Name("users.index") // Named admin.users.index.
```

<a name="head-metadata"></a>
### Head metadata

`WithHead` gives a route or a group its [head metadata](head.md#metadata-for-routes), such as a page title or a robots rule. For example, search engines shouldn't index an admin area, and its dashboard needs a title:

```go
import "github.com/laravel/go-framework/head"

admin := route.Prefix("/admin").WithHead(head.Head{Robots: "noindex, nofollow"})

admin.Get("/dashboard", dashboard.Show).WithHead(head.Head{Title: "Dashboard"})
```

When a route and its group both set the same tag, such as the title, Laravel uses the route's value.

<a name="domain-routing"></a>
### Domain routing

Use `Domain` to restrict a group to a host. A domain may capture a part of the host as a parameter, such as each customer's account in a multi-tenant application. Read a domain parameter with `r.PathValue`, as you read a path's:

```go
import (
	"github.com/laravel/go-framework/routing"
	"github.com/laravel/go-framework/web"
)

route.Domain("{account}.example.com").Group(func(route *routing.Router) {
	route.Get("/users/{user}", func(r *web.Request) *web.Response {
		account, user := r.PathValue("account"), r.PathValue("user")

		// ...
	})
})
```

A domain parameter matches one part of the host, so `{account}.example.com` matches `acme.example.com` but not `eu.acme.example.com`. Routes without a domain answer on every host.

> [!WARNING]
> In production, Laravel only answers requests for the host in your `APP_URL` and its subdomains. If a domain route uses another host, such as `example.org` when your `APP_URL` is `https://example.com`, add that host to your [trusted hosts](middleware.md#trusting-hosts). Otherwise, Laravel rejects its requests with a `400`.

<a name="resource-routes"></a>
## Resource routes

Most applications have models that need the same set of create, read, update, and delete (CRUD) routes. A photo gallery, for example, needs a page that lists your photos, a form to upload a new one, a page that shows a single photo, and routes to edit and delete it. Registering those seven routes for every model gets repetitive, so Laravel can register them all at once. Pass `Resource` the resource's name and the [handlers](handlers.md) for its actions:

```go
import (
	"github.com/laravel/go-framework/routing"

	"app/handlers/photos"
)

route.Resource("photos", routing.Resource{
	Index:   photos.Index,
	Create:  photos.Create,
	Store:   photos.Store,
	Show:    photos.Show,
	Edit:    photos.Edit,
	Update:  photos.Update,
	Destroy: photos.Destroy,
})
```

Each field you set gets its action's route and name:

| Field | Method | URI | Route name |
| --- | --- | --- | --- |
| `Index` | `GET` | `/photos` | `photos.index` |
| `Create` | `GET` | `/photos/create` | `photos.create` |
| `Store` | `POST` | `/photos` | `photos.store` |
| `Show` | `GET` | `/photos/{photo}` | `photos.show` |
| `Edit` | `GET` | `/photos/{photo}/edit` | `photos.edit` |
| `Update` | `PUT` or `PATCH` | `/photos/{photo}` | `photos.update` |
| `Destroy` | `DELETE` | `/photos/{photo}` | `photos.destroy` |

A field that you leave out gets no route. For example, an API that only lists and shows photos sets `Index` and `Show`.

The parameter is the singular of the resource's name, with dashes written as underscores. So `photos` has `{photo}`, and `blog-posts` has `{blog_post}`, which a handler reads with `r.PathValue("blog_post")`. If you'd like another name, set the `Parameter` field:

```go
route.Resource("categories", routing.Resource{
	Show:      categories.Show,
	Parameter: "slug",
})
```

To give a resource a prefix or middleware, register the resource on a [group](#route-groups).

<a name="nested-resources"></a>
### Nested resources

Some resources only make sense inside another one. For example, every comment in a photo gallery is posted on a photo. You'd list the comments on photo 42 at `/photos/42/comments`, and show a single comment at `/photos/42/comments/7`. To nest a resource like this, register it on a group with the parent's path as its prefix and a [name prefix](#route-name-prefixes). The comment handlers then read both the `photo` and `comment` parameters:

```go
route.Prefix("/photos/{photo}").Name("photos.").Resource("comments", routing.Resource{
	Index: comments.Index, // GET /photos/{photo}/comments, named photos.comments.index.
	Store: comments.Store,
	Show:  comments.Show, // GET /photos/{photo}/comments/{comment}, named photos.comments.show.
})
```

Once a comment exists, its own ID is often enough to find it, without the photo's ID in front. If you'd like shorter URIs in that case, register the actions on a single comment as a resource of their own. The routes for listing and storing comments stay under the photo, because they need to know which photo the comments belong to:

```go
route.Prefix("/photos/{photo}").Name("photos.").Resource("comments", routing.Resource{
	Index: comments.Index, // GET /photos/{photo}/comments
	Store: comments.Store, // POST /photos/{photo}/comments
})

route.Resource("comments", routing.Resource{
	Show:    comments.Show,    // GET /comments/{comment}
	Update:  comments.Update,  // PUT /comments/{comment}
	Destroy: comments.Destroy, // DELETE /comments/{comment}
})
```

<a name="singleton-resources"></a>
### Singleton resources

Some resources aren't a list of things. Each user has exactly one profile, so there's no need for an ID in its URIs: `/profile` shows the signed-in user's profile, and `/profile/edit` shows the form to change it. To register a resource like this, call `Singleton`. A singleton may have any action except `Index`, because there's only one of it to list:

```go
route.Singleton("profile", routing.Singleton{
	Show:   profile.Show,   // GET /profile, named profile.show.
	Edit:   profile.Edit,   // GET /profile/edit
	Update: profile.Update, // PUT or PATCH /profile
})
```

A singleton may also belong to another resource. For example, each user has one avatar at `/users/{user}/avatar`:

```go
route.Prefix("/users/{user}").Name("users.").Singleton("avatar", routing.Singleton{
	Show:   avatars.Show, // GET /users/{user}/avatar, named users.avatar.show.
	Update: avatars.Update,
})
```

<a name="resource-middleware"></a>
### Middleware on some actions

Sometimes only some of a resource's actions need a middleware. Each action is an ordinary route, so you may register some actions through one router and the rest through another. In this example, any signed-in user may list and show photos, but only a user who has [verified their email address](verification.md#requiring-a-verified-email) may store, change, or delete one:

```go
signedIn := route.Middleware(auth.Authenticate{})

signedIn.Resource("photos", routing.Resource{
	Index: photos.Index,
	Show:  photos.Show,
})

signedIn.Middleware(auth.EnsureEmailIsVerified{}).Resource("photos", routing.Resource{
	Store:   photos.Store,
	Update:  photos.Update,
	Destroy: photos.Destroy,
})
```

Every route keeps its conventional path and name, such as `photos.store`. To keep some actions from running one of the group's middleware, register those actions on a router from `Without`.

<a name="fallback-routes"></a>
## Fallback routes

Without a fallback, a request that matches no route gets a `404` page. The `Fallback` method defines a route that handles those requests instead:

```go
route.Fallback(pages.NotFound)
```

New applications end `routes/web.go` with a fallback that returns `web.Abort(http.StatusNotFound)`. A fallback in `routes/web.go` runs the `web` middleware group like the file's other routes, so unknown pages render as your Inertia [error page](inertia.md#error-pages). A fallback handles only paths under its group's prefix. For example, a fallback registered on `route.Prefix("/v2")` handles unknown paths under `/v2`, and the fallback at the end of `routes/web.go` handles everything else.

Before a request reaches your fallback, Laravel serves a matching file from your application's `public` directory, if there is one. For example, a request for `/robots.txt` gets `public/robots.txt`.

<a name="form-method-spoofing"></a>
## Form method spoofing

HTML forms can only send `GET` and `POST` requests. To call a `PUT`, `PATCH`, or `DELETE` route from a form, add a hidden `_method` field. Laravel uses the field's value as the request's method. In a view, `methodField` writes the field for you:

```html
<form action="/photos/7" method="POST">
    {{methodField "DELETE"}}
    {{csrfField}}

    <button>Delete photo</button>
</form>
```

In a form that uploads files, put the `_method` field before your file inputs, because Laravel only looks for the field at the start of the body. [Inertia](inertia.md) and other JavaScript clients send real `PUT`, `PATCH`, and `DELETE` requests, so they don't need `_method`.

<a name="accessing-the-current-route"></a>
## Accessing the current route

Sometimes code other than the handler needs to know which route matched, such as a middleware that only applies to admin pages. `r.Route()` returns the route that matched the request. Its fields hold the route's name, URI, domain, methods, and handler:

```go
current := r.Route()

current.Name    // "users.show"
current.URI     // "/users/{user}"
current.Handler // "app/handlers/users.Show"
```

To check the route's name against one or more patterns, call `r.RouteIs`. A `*` in a pattern stands for any text:

```go
if r.RouteIs("admin.*") {
	// ...
}
```

[Global middleware](middleware.md#global-middleware) runs before routing, so `r.Route()` returns an empty route there. Route middleware and handlers see the route that matched.

<a name="request-limits"></a>
## Request limits

A server that accepts request bodies of any size lets one client fill its memory or disk. So Laravel limits every request body, and responds with a `413 Content Too Large` when a request goes over a limit:

| Limit | Default | What it limits |
| --- | --- | --- |
| `Body` | 2 MiB | The size of a JSON or form body. |
| `Uploads` | 16 MiB | The size of a multipart body, including its files. |
| `Fields` | 1000 | The number of fields in a body. |
| `Files` | 20 | The number of files in a body. |

The defaults suit most routes, but some routes need more room, such as a video upload. Call `Limits` on that route to raise its limit, and the rest of your application keeps the defaults:

```go
import "github.com/laravel/go-framework/web"

route.Post("/videos", videos.Store).Limits(web.Limits{Uploads: 512 << 20})
```

You may also call `Limits` on a router, such as `route.Prefix("/imports").Limits(...)`, to change the limits of every route in the group. A field that you leave at zero keeps the limit the route already had. To change the default number of fields and files for your whole application, set `SERVER_MAX_INPUT_VARS` and `SERVER_MAX_FILE_UPLOADS` in your `.env` file.

<a name="timeouts"></a>
## Timeouts

A handler that waits forever on a slow query holds a connection open, and enough of them leave no room for other visitors. So each route has 30 seconds to answer. If a route takes longer, the visitor gets a `503 Service Unavailable`, and Laravel reports an error that names the route.

Some routes need more time, such as one that builds a large report. Call `Timeout` on a route or a group to change its timeout. A timeout of zero lets the route take as long as it needs:

```go
import "time"

route.Post("/reports", reports.Store).Timeout(2 * time.Minute)

exports := route.Prefix("/exports").Timeout(5 * time.Minute)
```

The timeout covers the route's middleware and handler, but not sending the response, so a [streamed response](responses.md#streamed-responses) or a large download may keep going past it.

> [!WARNING]
> At the deadline, Laravel answers the visitor and cancels the [request's context](context.md#when-a-request-ends), but it can't stop your handler. Pass `r` to every query and HTTP call, so their work stops too.

<a name="cors"></a>
## CORS

When JavaScript on another origin calls your application, such as a single-page app on `app.example.com` calling your API, the browser first asks whether you allow it. Laravel's `HandleCORS` middleware answers these cross-origin resource sharing (CORS) requests for you. By default, any origin may call the paths under `/api`, and no other paths.

To change who may call your application, replace the middleware in the `Middleware` option of `bootstrap/app.go`. This example allows only `https://app.example.com`, lets its requests carry cookies, and lets browsers remember the answer for an hour:

```go
import (
	"time"

	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/middleware"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.HandleCORS{
		Paths:            []string{"api/*"},
		AllowedOrigins:   []string{"https://app.example.com"},
		AllowCredentials: true,
		MaxAge:           time.Hour,
	})
},
```

These are the settings `HandleCORS` takes:

| Field | What it allows | When empty |
| --- | --- | --- |
| `Paths` | The paths that answer other origins, where `*` stands for any text | `api/*` |
| `AllowedOrigins` | The origins that may call your application, such as `https://*.example.com` | Every origin |
| `AllowedMethods` | The methods other origins may use | Every method |
| `AllowedHeaders` | The request headers other origins may send | Every header |
| `ExposedHeaders` | The response headers their JavaScript may read | None |
| `MaxAge` | How long a browser may remember a preflight's answer | The browser's default |
| `AllowCredentials` | Whether requests may carry the visitor's cookies | `false` |

If you set `AllowCredentials`, also list the origins you trust in `AllowedOrigins`. Otherwise, any site may call your application as the signed-in visitor.

<a name="the-health-route"></a>
## The health route

Load balancers, container platforms, and uptime monitors ask your application whether it's up before they send it traffic. New applications answer them at `/up`, which the `Health` option sets in `bootstrap/app.go`:

```go
Routes: laravel.Routes{
	Web:    routes.Web,
	Health: "/up",
},
```

The health route answers `GET` requests with a `200` before any middleware runs, so a check needs no session and works on any host. If you'd rather have no health route, leave `Health` empty.
