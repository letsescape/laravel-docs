# Handlers

- [Introduction](#introduction)
- [Writing handlers](#writing-handlers)
    - [Basic handlers](#basic-handlers)
    - [Handlers and routes](#handlers-and-routes)
- [Reading the request](#reading-the-request)
- [Handlers with dependencies](#handlers-with-dependencies)
- [Standard handlers](#standard-handlers)

<a name="introduction"></a>
## Introduction

Instead of writing all of your request handling as function literals in your route files, you may organize it in handlers. A handler is a function that takes a request and returns a response, and related handlers live together in a package. For example, a `posts` package might hold the handlers that list, show, and create blog posts. Your application keeps these packages in the `handlers` directory.

<a name="writing-handlers"></a>
## Writing handlers

<a name="basic-handlers"></a>
### Basic handlers

A handler reads what it needs from the [request](requests.md) and returns a [response](responses.md). For example, here's a `posts` package in `handlers/posts/posts.go`. Its `Index` handler lists every post, `Show` displays a single post, and `Store` creates a post from a submitted form:

```go
package posts

import (
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type NewPost struct {
	Title string `json:"title"`
	Body  string `json:"body"`
}

func (f *NewPost) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Body, rule.Required),
	)
}

func Index(r *web.Request) *web.Response {
	posts, err := model.Query[models.Post]().Latest().Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Index", inertia.Props{"posts": posts})
}

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Show", inertia.Props{"post": post})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[NewPost]()
	if err != nil {
		return web.Fail(err)
	}

	post := models.Post{Title: form.Title, Body: form.Body}
	if err := model.Create(r, &post); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.show", &post)
}
```

Each handler reads only what it needs from the request:

- `Show` finds the [post that the route's path names](models.md#finding-a-model-from-a-route) (like post 42 for `/posts/42`). If the route uses `{article}` instead of `{post}`, pass the name explicitly: `model.FromRoute[models.Post](r, "article")`. If no post has that ID, `web.Fail` responds with a `404` page.
- `Store` [validates](validation.md) the form's input into a `NewPost`. If the input is invalid, `web.Fail` sends the user back to the form with the errors. Otherwise, `Store` creates the post and redirects to the new post's page.

When a handler gets an error back (from a failed database query, for example), it returns `web.Fail(err)`. Laravel [renders](errors.md) the error as a response (like an error page) and reports it when it's a server error. If a handler needs to answer with a status of its own, like a `403` for a user who may not see a post, it returns `web.Abort(http.StatusForbidden)`. To learn more, check out the error handling guide's section on [HTTP errors](errors.md#http-errors).

<a name="handlers-and-routes"></a>
### Handlers and routes

Once you've written a handler, point a route at it in a route file like `routes/web.go`. When a request matches the route's path, Laravel reads the request's body and calls the handler:

```go
package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"

	"app/handlers/posts"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/posts", posts.Index).Name("posts.index")
	route.Get("/posts/{post}", posts.Show).Name("posts.show")
	route.Post("/posts", posts.Store).Name("posts.store")
}
```

A route's name lets the rest of your application link to it without repeating its path. For example, `urls.Route(r, "posts.show", &post)` returns the post's URL (`http://example.com/posts/42`).

Since `posts.show` has only one parameter, you may omit the parameter name. To name it explicitly, use `urls.Route(r, "posts.show", "post", &post)` or `web.RedirectRoute("posts.show", "post", &post)`.

For a route with several parameters, Laravel can match each model to its parameter by name. For example, you may link to `/users/{user}/posts/{post}` with `urls.Route(r, "users.posts.show", &user, &post)`. To learn how to name multiple parameters explicitly, check out the routing guide's section on [named routes](routing.md#named-routes).

Some handlers should only run for certain users, like a handler that creates posts and should only be reachable when logged in. To check the request before the handler runs, attach a [middleware](middleware.md#assigning-middleware-to-routes) to the handler's route. For example, `auth.Authenticate` redirects guests to your login page:

```go
import "go.laravel.com/auth"

route.Post("/posts", posts.Store).Name("posts.store").Middleware(auth.Authenticate{})
```

Many packages hold the same set of handlers: `Index`, `Create`, `Store`, `Show`, `Edit`, `Update`, and `Destroy`, which list, create, show, change, and delete a model. Rather than register a route for each of them, you may register them all at once with `route.Resource`. To learn more, check out the routing guide's section on [resource routes](routing.md#resource-routes).

<a name="reading-the-request"></a>
## Reading the request

Every handler has the same signature, `func(r *web.Request) *web.Response`, and reads what it needs from `r`. The request embeds Go's `*http.Request`, so `r.Header`, `r.URL`, and `r.PathValue` are the standard ones you already know. The request is also a [context](context.md), so pass `r` to anything that waits, like a database query. Then the query stops [when the request ends](context.md#when-a-request-ends), for example when the visitor closes the page.

These are the calls handlers make most often:

| Call | What it returns |
| --- | --- |
| `model.FromRoute[models.Post](r)` | The model that the [route parameter](models.md#finding-a-model-from-a-route) names, or an error that responds with a `404`. |
| `r.User[models.User]()` | The [logged-in user](authentication.md#retrieving-the-logged-in-user), or nil for a guest. |
| `r.Validate[NewPost]()` | The request's body input, [validated](validation.md) into your struct. |
| `r.Query[PostFilters]()` | The request's [query string](requests.md#query-string-input), parsed into your struct. |
| `r.PathValue("post")` | A [route parameter](routing.md#route-parameters), as a string. |
| `r.Session()` | The request's [session](session.md), on routes in the `web` group. |
| `services.From(r)` | Your application's [services](#handlers-with-dependencies). |

Laravel reads the request's body before your handler runs, so a body that's malformed or too large fails before your code sees it. A handler may then read the user, the route's model, and the input in any order, and as often as it likes. For example, this handler, on a route behind `auth.Authenticate`, updates the logged-in user's profile from a validated form, then sends them back to the page they came from:

```go
package profile

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type EditProfile struct {
	Name string `json:"name"`
}

func (f *EditProfile) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
	)
}

func Update(r *web.Request) *web.Response {
	user := r.User[models.User]()

	form, err := r.Validate[EditProfile]()
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, user, db.Values{"name": form.Name}); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

Because the request embeds `*http.Request`, you may also call its standard methods like `r.FormValue`. However, prefer `r.Validate` and the input methods above to `r.FormValue` and to decoding `r.Body` yourself. The standard methods return an empty value or an error your handler must turn into a response, so a user with invalid input never sees what went wrong. With `r.Validate`, a form gets its errors back after a redirect, and a JSON client gets them as JSON.

<a name="handlers-with-dependencies"></a>
## Handlers with dependencies

Many handlers need something that lives longer than a request, such as a payment provider's client or a search index. These are your application's [services](services.md). Laravel builds them from [your settings](configuration.md#your-own-settings) when your application starts, and a handler reaches them with `services.From(r)`. For example, this handler lists the user's invoices from your billing service:

```go
package invoices

import (
	"go.laravel.com/web"

	"app/services"
)

func Index(r *web.Request) *web.Response {
	invoices, err := services.From(r).Billing.Invoices(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(invoices)
}
```

Middleware call `services.From(r)` too, on the request they receive. Functions below your handlers take a `ctx context.Context` and call `services.From(ctx)`, so they work from a job or a command too. A package's services come from the package instead (`inspire.From(r)`, for example). To learn more, check out the packages guide's section on [services](packages.md#services).

In a test, you may replace one service with a fake, like a billing client that never charges a card. Each application your tests build has its own services, so you have nothing to swap back afterward. To learn how, check out the testing guide's section on [replacing dependencies](testing.md#replacing-dependencies).

A value that belongs to a single request (like the logged-in user) isn't a service. The request's context carries it instead. If you'd like a middleware to add a value of your own, such as the team that a subdomain names, check out the context guide's section on [adding values of your own](context.md#adding-values-of-your-own).

<a name="standard-handlers"></a>
## Standard handlers

Much of Go's ecosystem is written for `net/http`, and many libraries give you an `http.Handler`, such as a Prometheus metrics endpoint or a reverse proxy. To serve one from your application, mount it with `route.Handle`. The handler then answers every method on its path:

```go
import (
	"github.com/prometheus/client_golang/prometheus/promhttp"

	"go.laravel.com/config"
	"go.laravel.com/routing"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Handle("/metrics", promhttp.Handler())
}
```

The route still runs its middleware, so you may put a standard handler behind `auth.Authenticate`. Laravel leaves the request's body unread, so the standard handler can read the body itself.

To mount a standard handler for one method, start the pattern with the method, as you would for an `http.ServeMux`. For example, a payment provider's library might give you a `webhook` handler for its `POST` requests:

```go
route.Handle("POST /webhooks/stripe", webhook)
```

Use `route.Handle` rather than `route.Post` for a standard handler, because a `route.Post` route reads a form's body before its handler runs. If you'd like to use standard middleware too, check out the middleware guide's section on [standard middleware](middleware.md#standard-middleware).

Your application is itself an `http.Handler`. So you may serve the value that `laravel.New` returns with your own `http.Server`, or mount your application inside a larger program.
