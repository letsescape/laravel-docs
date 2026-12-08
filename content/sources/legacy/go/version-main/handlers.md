# Handlers

- [Introduction](#introduction)
- [Writing handlers](#writing-handlers)
    - [Basic handlers](#basic-handlers)
    - [Handlers and routes](#handlers-and-routes)
    - [Returning errors](#returning-errors)
- [Handlers with dependencies](#handlers-with-dependencies)
- [Standard handlers](#standard-handlers)

<a name="introduction"></a>
## Introduction

Instead of writing all of your request handling as function literals in your route files, you may organize it in handlers. A handler is a function that takes a request and returns a response, and related handlers live together in a package. For example, a `posts` package might hold the handlers that list, show, and update blog posts. Your application keeps these packages in the `handlers` directory.

<a name="writing-handlers"></a>
## Writing handlers

<a name="basic-handlers"></a>
### Basic handlers

A handler reads what it needs from the [request](requests.md) and returns a [response](responses.md). For example, here's a `posts` package in `handlers/posts/posts.go`. Its `Index` handler lists every post, `Show` displays a single post, and `Update` changes a post's title from a submitted form:

```go
// handlers/posts/posts.go
package posts

import (
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type UpdatePost struct {
	Title string `json:"title"`
}

func (UpdatePost) Rules() validation.Rules {
	return validation.Rules{
		"title": {rule.Required, rule.Max(255)},
	}
}

func Index(r *web.Request) *web.Response {
	posts, err := model.Query[models.Post]().Latest("created_at").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(posts)
}

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(post)
}

func Update(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	var form UpdatePost
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &post, db.Values{"title": form.Title}); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.show", "post", post.ID)
}
```

Each handler reads only what it needs from the request:

- `Show` finds the [post that the route's path names](routing.md#models-in-route-parameters), such as post 42 for `/posts/42`. If no post has that ID, `model.FromRoute` returns an error, and `web.Fail` responds with a `404` page.
- `Update` [validates](validation.md) the form's input into an `UpdatePost`. If the title is missing or too long, `web.Fail` sends the user back to the form with the errors. Otherwise, `Update` saves the new title and redirects to the post's page.

Every handler has the same signature, `func(r *web.Request) *web.Response`. The request embeds Go's `*http.Request`, so `r.Header`, `r.URL`, and `r.PathValue` are the standard ones you already know. The request is also a [context](context.md), so pass `r` to anything that waits, such as a database query. Then the query stops [when the request ends](context.md#when-a-request-ends), such as when the visitor closes the page.

<a name="handlers-and-routes"></a>
### Handlers and routes

Once you've written a handler, point a route at it in a route file, such as `routes/web.go`. Import the handler's package and pass its functions to the router:

```go
// routes/web.go
package routes

import (
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/routing"

	"app/handlers/posts"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/posts", posts.Index).Name("posts.index")
	route.Get("/posts/{post}", posts.Show).Name("posts.show")
	route.Put("/posts/{post}", posts.Update).Name("posts.update")
}
```

Name each package in the plural for what it handles, and each function for its action, so your routes read `posts.Show` and `orders.Store`. To learn how to link to these routes by their names, check out the routing guide's section on [named routes](routing.md#named-routes).

Some handlers should only run for certain users, such as a handler that updates posts, which only signed-in users should reach. To check the request before the handler runs, attach a [middleware](middleware.md#assigning-middleware-to-routes) to the handler's route. For example, `auth.Authenticate` redirects guests to your login page:

```go
import "github.com/laravel/go-framework/auth"

route.Put("/posts/{post}", posts.Update).Middleware(auth.Authenticate{})
```

Many packages hold the same set of handlers: `Index`, `Create`, `Store`, `Show`, `Edit`, `Update`, and `Destroy`, which list, create, show, change, and delete a model. Rather than register a route for each of them, you may register them all at once with `route.Resource`. To learn more, check out the routing guide's section on [resource routes](routing.md#resource-routes).

<a name="returning-errors"></a>
### Returning errors

When something goes wrong, pass the error to `web.Fail` and return the response it makes. Laravel turns the error into an error page or JSON, logs the error when it's a server error, and shows the details only in [debug mode](errors.md#debug-mode). An error that Laravel doesn't recognize becomes a `500`.

Sometimes a handler needs to answer with a status of its own, such as a `404` for a post that hasn't been published yet. Return `web.Abort` with the status code, or `web.Abortf` to add a message for the visitor:

```go
import (
	"net/http"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	if post.PublishedAt == nil {
		return web.Abort(http.StatusNotFound)
	}

	return web.JSON(post)
}
```

Your own error types may choose their status too, so you don't repeat the same check in every handler. To learn how, check out the error handling guide's section on [errors with their own status](errors.md#errors-with-their-own-status).

<a name="handlers-with-dependencies"></a>
## Handlers with dependencies

Many handlers need something that lives longer than a request, such as a payment provider's client or a search index. These are your application's [services](structure.md#the-services-directory). Laravel builds them from [your settings](configuration.md#your-own-settings) when your application starts, and a handler reaches them with `services.From(r)`. For example, this handler lists the user's invoices from your billing service:

```go
// handlers/invoices/invoices.go
package invoices

import (
	"github.com/laravel/go-framework/web"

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

Middleware call `services.From(r)` too, on the request they receive. Functions below your handlers take a `ctx context.Context` and call `services.From(ctx)`, so they work from a job or a command too.

In a test, you may replace one service, such as the billing client, with a fake. Each application your tests build has its own services, so you have nothing to swap back afterward. To learn how, check out the testing guide's section on [replacing dependencies](testing.md#replacing-dependencies).

A package's services come from the package instead, such as `inspire.From(r)`. To learn more, check out the packages guide's section on [services](packages.md#services).

A value that belongs to a single request, such as the signed-in user, isn't a service. The request's context carries the user, which [`auth.User`](authentication.md#retrieving-the-logged-in-user) returns. Middleware may also add values of your own, such as the team that a subdomain names. To learn how, check out the context guide's section on [adding values of your own](context.md#adding-values-of-your-own).

<a name="standard-handlers"></a>
## Standard handlers

Much of Go's ecosystem is written for `net/http`, and many libraries give you an `http.Handler`, such as a Prometheus metrics endpoint or a reverse proxy. To serve one from your application, mount it with `route.Handle`. The handler then answers every method on its path:

```go
import (
	"github.com/prometheus/client_golang/prometheus/promhttp"

	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/routing"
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
