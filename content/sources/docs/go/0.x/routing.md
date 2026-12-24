# Routing

- [Basic routing](#basic-routing)
    - [The default route files](#the-default-route-files)
    - [Available router methods](#available-router-methods)
    - [Redirect routes](#redirect-routes)
    - [View and Inertia routes](#view-and-inertia-routes)
    - [Listing your routes](#listing-your-routes)
- [Route parameters](#route-parameters)
    - [Optional parameters](#optional-parameters)
    - [Restricting parameter values](#restricting-parameter-values)
    - [Models in route parameters](#models-in-route-parameters)
- [Named routes](#named-routes)
- [Route groups](#route-groups)
    - [Prefixes](#prefixes)
    - [Middleware](#middleware)
    - [Route name prefixes](#route-name-prefixes)
    - [Domain routing](#domain-routing)
    - [Head metadata](#head-metadata)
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
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/greeting", func(r *web.Request) *web.Response {
		return web.Text("Hello World")
	})
}
```

Function literals are handy for a quick page, but as your application grows, a route file full of them gets hard to read, because every page's logic sits in one place. So most routes point at a [handler](handlers.md) instead: a named function in a package under `handlers/`. The route file stays a short list of paths, and each handler holds the code for one page. A handler receives the [request](requests.md), which holds the route's [parameters](#route-parameters), and returns a [response](responses.md):

```go
import (
	"go.laravel.com/config"
	"go.laravel.com/routing"

	"app/handlers/users"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/users", users.Index)
	route.Get("/users/{user}", users.Show)
	route.Post("/users", users.Store)
}
```

<a name="the-default-route-files"></a>
### The default route files

Your routes live in two functions in the `routes` package, `Web` and `API`. Your application passes both functions to Laravel in `bootstrap/app.go`:

```go
package bootstrap

import (
	laravel "go.laravel.com"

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

If other applications, scripts, or services will call your application's API, define those routes in `routes/api.go`. Routes in the `api` middleware group are stateless by default. You may [authenticate API requests](api-authentication.md) with personal access tokens or let your own frontend use its session cookie.

Laravel adds `/api` to the start of every path in `routes/api.go`, so a `/users` route defined in that file answers at `/api/users`. The [errors](errors.md) of these routes are always JSON. If your application has no API, leave `API` out of the options.

You may put your API under another prefix, like one with a version number. Set `APIPrefix` beside your route functions in `bootstrap/app.go`:

```go
Routes: laravel.Routes{
	Web:       routes.Web,
	API:       routes.API,
	APIPrefix: "/api/v1",
},
```

By default, [CORS](#cors) only lets other origins call paths under `/api`. If your prefix starts somewhere else (like `/v1`), add its paths to the CORS middleware's `Paths` too.

Sometimes you need routes that belong in neither file, such as a payment provider's webhooks. Webhooks don't come from a browser, so they need no session or CSRF check, and the provider expects them at a path you choose (for example, `/webhooks/stripe`), rather than under `/api`. Register these routes in a function of their own, and pass it to Laravel as `Bare`. Its routes get no session, no CSRF check, and no prefix, so you choose their middleware yourself:

```go
// bootstrap/app.go
Routes: laravel.Routes{
	Web:    routes.Web,
	API:    routes.API,
	Bare:   routes.Webhooks,
	Health: "/up",
},
```

```go
// routes/webhooks.go
package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"

	"app/handlers/webhooks"
	"app/stripe"
)

func Webhooks(route *routing.Router, cfg *config.Config) {
	route.Middleware(stripe.VerifySignature{}).Post("/webhooks/stripe", webhooks.Stripe)
}
```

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

route.Any("/webhooks/stripe", webhooks.Stripe)
```

Some libraries give you a standard `http.Handler` (like a metrics endpoint), rather than a Laravel handler. To learn how to mount one with `route.Handle`, check out the handlers guide's section on [standard handlers](handlers.md#standard-handlers).

<a name="redirect-routes"></a>
### Redirect routes

A route that only redirects to another URI doesn't need a handler. Use `Redirect` for a `302`, or `PermanentRedirect` for a `301`:

```go
route.Redirect("/here", "/there")

route.PermanentRedirect("/here", "/there")
```

Redirects are especially handy when you rename part of your site. Say your blog's posts moved from `/posts` to `/articles`. Visitors and search engines still have the old links, so redirect them to the new ones. The destination may use the same parameters as the old URI:

```go
route.PermanentRedirect("/posts/{post}", "/articles/{post}")

route.PermanentRedirect("/blog/{slug...}", "https://blog.example.com/{slug...}")
```

The second redirect uses a [wildcard parameter](#wildcard-parameters), `{slug...}`, which captures the rest of the path, slashes and all. So `/blog/2026/hello-world` redirects to `https://blog.example.com/2026/hello-world`, which is handy when you move a whole section of your site to another domain.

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

The `route:list` [console command](console.md) gives you an overview of every route your application defines. It lists each route's method, URI, handler, and [name](#named-routes):

```shell
laravel route:list
```

You may also add a few options to the command. `--middleware` (or `-v`) shows each route's middleware, and `--json` prints the list as JSON for scripts and other tools. To see only some of your routes, filter the list by URI with `--path=admin`, by name with `--name=users`, by handler with `--handler=photos`, or by method with `--method=POST`.

<a name="route-parameters"></a>
## Route parameters

To capture a segment of the path (like a user's ID), define a route parameter in braces. Each parameter fills a whole segment, so `/users/user-{id}` isn't a valid path:

```go
route.Get("/users/{user}", users.Show)
route.Get("/posts/{post}/comments/{comment}", comments.Show)
```

Handlers read each parameter by its name with `r.PathValue`, which returns the segment as a string. When you need the parameter as a number, call `r.PathInt` instead, which returns an `int64`. If the segment isn't an integer (for example, `/users/taylor`), `PathInt` returns an error, and passing that error to `web.Fail` responds with a `404`:

```go
package comments

import (
	"fmt"

	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	post, err := r.PathInt("post")
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(fmt.Sprintf("Comment %s on post %d", r.PathValue("comment"), post))
}
```

<a name="wildcard-parameters"></a>
A wildcard parameter, written with `...` after its name, captures the rest of the path, including its slashes. The wildcard must be the path's last segment. For example, a request for `/files/reports/2026/summary.pdf` reaches this route, and `r.PathValue("path")` returns `reports/2026/summary.pdf`:

```go
route.Get("/files/{path...}", files.Show)
```

When several routes match a path, Laravel chooses the most specific route, not the first one you registered. A fixed segment (`create`) is more specific than a parameter (`{user}`), and a parameter is more specific than a wildcard (`{path...}`). So `/users/create` reaches a `/users/create` route even if you registered `/users/{user}` first. If neither of two routes is more specific (for example, `/teams/{team}/new` and `/teams/all/{view}`, which both match `/teams/all/new`), your application refuses to start, and Laravel names the file and line that registered each route.

> [!WARNING]
> A wildcard may hold `..`, which climbs out of a directory. If you open a file that a wildcard names, open it with `os.OpenInRoot`, which refuses a path outside its directory.

<a name="optional-parameters"></a>
### Optional parameters

Add `?` to a parameter's name to make its segment optional. Optional parameters must come at the end of the path:

```go
route.Get("/archive/{year?}/{month?}", archive.Show)
```

This route matches `/archive`, `/archive/2026`, and `/archive/2026/10`. When the request leaves a parameter out, `PathValue` returns `""`, so your handler chooses what a missing parameter means:

```go
func Show(r *web.Request) *web.Response {
	year := r.PathValue("year")
	if year == "" {
		return web.Text("All archives")
	}

	return web.Text("Archive for " + year + ", month " + r.PathValue("month"))
}
```

<a name="restricting-parameter-values"></a>
### Restricting parameter values

A parameter matches any text in its segment, but many routes only make sense for some values. For example, a user's ID is a number, so `/users/taylor` should be a `404` rather than reach your handler. Chain `Where` onto the route with the parameter's name and a constraint from the `routing` package:

```go
import "go.laravel.com/routing"

route.Get("/users/{user}", users.Show).Where("user", routing.Number)
```

A request whose parameter doesn't fit gets a `404`, before the route's middleware and handler run. An optional parameter that the request leaves out isn't checked. These are the constraints the `routing` package provides:

| Constraint | Accepts |
| --- | --- |
| `routing.Number` | Digits (`42`) |
| `routing.Alpha` | Letters (`taylor`) |
| `routing.AlphaNumeric` | Letters and digits (`abc123`) |
| `routing.UUID` | A UUID (`9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d`) |
| `routing.ULID` | A ULID (`01ARZ3NDEKTSV4RRFFQ69G5FAV`) |
| `routing.In(values...)` | Only the values you list |
| `routing.Matches(pattern)` | Text that the regular expression matches as a whole |

For example, a store may sell only movies, songs, and paintings, and its posts may have slugs of lowercase letters, digits, and dashes:

```go
route.Get("/categories/{category}", categories.Show).
	Where("category", routing.In("movies", "songs", "paintings"))

route.Get("/posts/{slug}", posts.Show).Where("slug", routing.Matches(`[a-z0-9-]+`))
```

With these routes, `/categories/songs` reaches the store's songs and `/categories/podcasts` is a `404`. A constraint is a `func(string) bool`, so you may also pass a function of your own.

If many routes share a parameter (for example, an `id` in every admin route), call `Where` on the router instead. The routes you register on the router it returns restrict the parameter, and routes without the parameter are unaffected. A route's own `Where` replaces the router's for the same parameter:

```go
admin := route.Prefix("/admin").Where("id", routing.Number)

admin.Get("/users/{id}", adminusers.Show)
admin.Get("/teams/{id}", adminteams.Show)
```

`Where` restricts a [domain](#domain-routing) parameter too, like the `{account}` in `{account}.example.com`.

<a name="models-in-route-parameters"></a>
### Models in route parameters

When a parameter holds a [model](models.md)'s ID (like the post's ID in `/posts/{post}`), call `model.FromRoute` in your handler to find the model. If no post has that ID, or the value isn't an ID at all, `FromRoute` returns an error that responds with a `404`:

```go
package posts

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(post)
}
```

`FromRoute` looks for the snake-case name of the model type, so `Post` reads `{post}` and `BlogPost` reads `{blog_post}`. If your route uses another name, such as `/articles/{article}`, pass it explicitly:

```go
post, err := model.FromRoute[models.Post](r, "article")
```

To find the post by another column (like its slug), name the column after a colon, as in `/blog/{post:slug}`, and `model.FromRoute` looks the post up by that column. `FromRoute` works in [middleware](middleware.md) too, because it only needs the request. In a nested route like `/users/{user}/posts/{post}`, find the post through its user, so one user's post never shows under another user's URL. To learn more, check out the models guide's section on [finding a model from a route](models.md#finding-a-model-from-a-route).

<a name="named-routes"></a>
## Named routes

A name lets the rest of your application link to a route without repeating its path. To name a route, chain `Name` onto its definition:

```go
route.Get("/users/{user}", users.Show).Name("users.show")
```

In a handler or middleware, pass the route's name to `urls.Route` to build its URL or to `web.RedirectRoute` to redirect to it. If the route has one parameter, pass its value after the name:

```go
import (
	"go.laravel.com/urls"
	"go.laravel.com/web"
)

link, err := urls.Route(r, "users.show", 7) // http://localhost/users/7

return web.RedirectRoute("users.show", 7)
```

You may also name the parameter explicitly. Both forms generate the same URL for `/users/{user}`:

```go
link, err := urls.Route(r, "users.show", "user", 7)

return web.RedirectRoute("users.show", "user", 7)
```

You may pass a model in place of its ID. Laravel fills the parameter with the model's route key, which is its ID unless the model sets another column with [`RouteKeyName`](models.md#finding-a-model-from-a-route), or with the column that the route names, such as the slug for `/blog/{post:slug}`:

```go
link, err := urls.Route(r, "posts.show", &post) // http://localhost/posts/42

return web.RedirectRoute("blog.show", &post) // http://localhost/blog/hello-world
```

For a nested route like `/posts/{post}/comments/{comment}`, you may pass both models directly. Laravel matches each model to the parameter with its snake-case name, just as [`model.FromRoute`](models.md#finding-a-model-from-a-route) does. For example, `Post` matches `{post}` and `Comment` matches `{comment}`, so the order doesn't matter:

```go
// http://localhost/posts/42/comments/7
link, err := urls.Route(r, "comments.show", &post, &comment)

return web.RedirectRoute("comments.show", &post, &comment)
```

You may also name each parameter explicitly. Pass the names and values in pairs or use a `urls.Params` map. Both calls generate the same URL:

```go
link, err := urls.Route(r, "comments.show", "post", &post, "comment", &comment)

link, err = urls.Route(r, "comments.show", urls.Params{
	"post":    &post,
	"comment": &comment,
})
```

Use explicit names when you pass IDs, when the parameter names differ from the model names, or when two parameters take the same model type. For example, Laravel can't tell which `User` is the sender and which is the recipient:

```go
return web.RedirectRoute("messages.show", "sender", &sender, "recipient", &recipient)
```

If you need to link to a route in a [view](templates.md#urls), pass `route` the route's name, followed by its parameters as names and values:

```html
<a href="{{route "posts.show" "post" .Post.ID}}">{{.Post.Title}}</a>
```

To learn more about generating URLs, including adding query strings and creating signed URLs, check out the [URL generation guide](urls.md).

<a name="route-groups"></a>
## Route groups

Routes often share a prefix, middleware, or a domain. For example, every route in an admin area may start with `/admin` and need a signed-in user. Rather than repeat those settings on each route, ask the router for another router that has them. `Prefix`, `Name`, `Middleware`, and `Domain` each return a new router that registers routes into the same application, so you may keep a group of routes in a variable. Here, [`auth.Authenticate`](authentication.md#protecting-routes) sends visitors who haven't signed in to the login page:

```go
import "go.laravel.com/auth"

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

To run [middleware](middleware.md) on every route in a group, call `Middleware`. You may combine it with other settings, like a prefix. Laravel runs the middleware in the order you list them:

```go
admin := route.Prefix("/admin").Middleware(auth.Authenticate{})

admin.Get("/", dashboard.Show)
admin.Get("/reports", reports.Index)
```

You may also assign middleware to a single route. Inside a group, the route runs its own middleware after the group's middleware. Here, every admin page requires a signed-in user, and the billing page also requires a verified email address:

```go
admin := route.Prefix("/admin").Middleware(auth.Authenticate{})

admin.Get("/", dashboard.Show)
admin.Get("/billing", billing.Show).Middleware(auth.RequireVerifiedEmail{})
```

Sometimes one route in a group shouldn't run one of the group's middleware. Call `Without` on that route. This status page lives under `/admin`, but anyone may see it:

```go
admin := route.Prefix("/admin").Middleware(auth.Authenticate{})

admin.Get("/", dashboard.Show)
admin.Get("/status", status.Show).Without(auth.Authenticate{})
```

`Without` also works on middleware from the `web` and `api` groups, such as CSRF protection, and on a whole group when you call it on a router with `route.Without(middleware.ValidateCSRFToken{})`. To learn more, check out the middleware guide's section on [excluding middleware](middleware.md#excluding-middleware).

<a name="route-name-prefixes"></a>
### Route name prefixes

An admin area often has routes that mirror your public ones (like a list of users in each), and their names would collide. The `Name` method adds a prefix to the name of every route in the group. Laravel adds the prefix exactly as you write it, so end the prefix with a `.`:

```go
admin := route.Prefix("/admin").Name("admin.")

admin.Get("/users", adminusers.Index).Name("users.index") // Named admin.users.index.
```

<a name="domain-routing"></a>
### Domain routing

Use `Domain` to restrict a group to a host. A domain may capture a part of the host as a parameter, like each customer's account in a multi-tenant application:

```go
route.Domain("admin.example.com").Group(func(route *routing.Router) {
	route.Get("/dashboard", admin.Dashboard)
})

route.Domain("{account}.example.com").Group(func(route *routing.Router) {
	route.Get("/users/{user}", users.Show)
})
```

The second group matches `acme.example.com/users/42`. Its handler reads the account from the domain with `r.PathValue`, the same method that reads the user from the path:

```go
func Show(r *web.Request) *web.Response {
	account, user := r.PathValue("account"), r.PathValue("user")

	return web.Text("User " + user + " on the " + account + " account")
}
```

A domain parameter matches one part of the host, so `{account}.example.com` matches `acme.example.com` but not `eu.acme.example.com`. Routes with a domain take precedence over routes without one, and a domain with fewer parameters takes precedence over one with more, so `admin.example.com` reaches its own routes whichever group you register first.

> [!WARNING]
> In production, Laravel only answers requests for the host in your `APP_URL` and its subdomains. If a domain route uses another host (for example, `example.org` when your `APP_URL` is `https://example.com`), add that host to your [trusted hosts](middleware.md#trusting-hosts). Otherwise, Laravel rejects its requests with a `400`.

When you link to a route on one of these domains, pass the domain's parameters along with the path's:

```go
// http://acme.example.com/users/42
link, err := urls.Route(r, "users.show", "account", "acme", "user", 42)
```

To learn more, check out the URL generation guide's section on [domain parameters](urls.md#domain-parameters).

<a name="head-metadata"></a>
### Head metadata

`WithHead` gives a route or a group its [head metadata](head.md#metadata-for-routes), such as a page title or a robots rule. For example, search engines shouldn't index an admin area, and its dashboard needs a title:

```go
import "go.laravel.com/head"

admin := route.Prefix("/admin").WithHead(head.Head{Robots: "noindex, nofollow"})

admin.Get("/dashboard", dashboard.Show).WithHead(head.Head{Title: "Dashboard"})
```

When a route and its group both set the same tag (like the title), Laravel uses the route's value. A handler can still change any tag for its own page by calling [`head.Merge`](head.md#metadata-for-a-page).

<a name="resource-routes"></a>
## Resource routes

Most applications have models that need the same set of create, read, update, and delete (CRUD) routes. A photo gallery, for example, needs a page that lists your photos, a form to upload a new one, a page that shows a single photo, and routes to edit and delete it. Registering those seven routes for every model gets repetitive, so Laravel can register them all at once. Pass `Resource` the resource's name and the [handlers](handlers.md) for its actions:

```go
import (
	"go.laravel.com/routing"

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

The routes are ordinary routes, so their handlers may find the photo as a [model](#models-in-route-parameters). `model.FromRoute` finds the photo by the `{photo}` parameter, or returns an error that responds with a `404`, and you may link to the route with the model itself:

```go
// handlers/photos/photos.go
func Show(r *web.Request) *web.Response {
	photo, err := model.FromRoute[models.Photo](r)
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(photo.Title)
}
```

```go
link, err := urls.Route(r, "photos.show", &photo) // http://localhost/photos/42
```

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

signedIn.Middleware(auth.RequireVerifiedEmail{}).Resource("photos", routing.Resource{
	Store:   photos.Store,
	Update:  photos.Update,
	Destroy: photos.Destroy,
})
```

Every route keeps its conventional path and name (`photos.store`, for example). To keep some actions from running one of the group's middleware, register those actions on a router from `Without`.

<a name="fallback-routes"></a>
## Fallback routes

Without a fallback, a request that matches no route gets a `404` page. The `Fallback` method defines a route that handles those requests instead:

```go
route.Fallback(pages.NotFound)
```

New applications end `routes/web.go` with a fallback that returns `web.Abort(http.StatusNotFound)`. A fallback in `routes/web.go` runs the `web` middleware group like the file's other routes, so unknown pages render as your Inertia [error page](inertia.md#error-pages). A fallback handles only paths under its group's prefix. For example, a fallback registered on `route.Prefix("/v2")` handles unknown paths under `/v2`, and the fallback at the end of `routes/web.go` handles everything else. You don't need to write an API fallback yourself: Laravel already answers unknown paths under `/api` with a JSON `404`.

A fallback handles `GET` and `HEAD` requests. Any other request to an unknown path, such as a form posted to a page that doesn't exist, gets a `404` without running the fallback or its middleware. That way, a `POST` to a missing page gets a `404` rather than a `403` from CSRF protection. Under `/api`, that `404` is JSON too.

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

Sometimes code other than the handler needs to know which route matched, such as a [middleware](middleware.md) that only applies to some pages. A route middleware reads a domain or path parameter with `r.PathValue`, as a handler does, and gets `""` when the route has no such parameter:

```go
if account := r.PathValue("account"); account != "" {
	slog.InfoContext(r, "Serving an account page", "account", account)
}
```

`r.Route()` returns the route that matched the request. Its fields hold the route's name, URI, domain, methods, and handler:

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
| `Body` | 2 MiB | The size of a JSON or form body, plus a cumulative JSON key budget of ten times `Body` (20 MiB by default). |
| `Uploads` | 16 MiB | The size of a multipart body, including its files. |
| `Fields` | 1000 | The number of fields in a JSON body, form body, or query string. |
| `Files` | 20 | The number of files in a body. |

The defaults suit most routes, but some routes need more room, like a video upload. Call `Limits` on that route to raise its limit, and the rest of your application keeps the defaults. Pass `web.NoLimit` to remove a limit on a route that streams its own request body:

```go
import "go.laravel.com/web"

route.Post("/videos", videos.Store).Limits(web.Limits{Uploads: 512 << 20})
route.Post("/streams", streams.Ingest).Limits(web.Limits{Body: web.NoLimit})
```

You may also call `Limits` on a router (`route.Prefix("/imports").Limits(...)`) to change the limits of every route in the group. A field that you leave at zero keeps the limit the route already had. To change the default number of fields and files for your whole application, set `SERVER_MAX_INPUT_VARS` and `SERVER_MAX_FILE_UPLOADS` in your `.env` file.

<a name="timeouts"></a>
## Timeouts

A handler that waits forever on a slow query holds a connection open, and enough of them leave no room for other visitors. So each route has 30 seconds to answer. If a route takes longer, the visitor gets a `503 Service Unavailable`, and Laravel reports an error that names the route.

Some routes need more time, like one that builds a large report. Call `Timeout` on a route or a group to change its timeout. A timeout of zero lets the route take as long as it needs:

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

	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/middleware"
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
| `AllowedOrigins` | The origins that may call your application (for example, `https://*.example.com`) | Every origin, unless you set `AllowedOriginPatterns` |
| `AllowedOriginPatterns` | Regular expressions for other origins that may call your application | None |
| `AllowedMethods` | The methods other origins may use | Every method |
| `AllowedHeaders` | The request headers other origins may send | Every header |
| `ExposedHeaders` | The response headers their JavaScript may read | None |
| `MaxAge` | How long a browser may remember a preflight's answer | The browser's default |
| `AllowCredentials` | Whether requests may carry the visitor's cookies | `false` |

When you need to allow origins that follow a pattern a `*` can't express (like a preview deployment for each pull request at `https://pr-42.preview.example.com`), list a regular expression for them in `AllowedOriginPatterns`. Laravel allows an origin when the expression matches any part of it, so start the expression with `^` and end it with `$` to match the whole origin:

```go
m.Replace(middleware.HandleCORS{
	AllowedOrigins: []string{"https://app.example.com"},
	AllowedOriginPatterns: []*regexp.Regexp{
		regexp.MustCompile(`^https://pr-\d+\.preview\.example\.com$`),
	},
})
```

If you set `AllowCredentials`, also list the origins you trust in `AllowedOrigins` or `AllowedOriginPatterns`. Otherwise, any site may call your application as the signed-in visitor.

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
