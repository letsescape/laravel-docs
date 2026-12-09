# Head metadata

- [Introduction](#introduction)
- [Rendering the head](#rendering-the-head)
    - [In views](#in-views)
    - [In Inertia pages](#in-inertia-pages)
- [Setting defaults](#setting-defaults)
    - [Titles](#titles)
    - [Error pages](#error-pages)
- [Metadata for routes](#metadata-for-routes)
- [Metadata for a page](#metadata-for-a-page)
    - [How layers combine](#how-layers-combine)
- [Open Graph and Twitter](#open-graph-and-twitter)
- [Other tags](#other-tags)
- [Structured data](#structured-data)
- [Testing the head](#testing-the-head)

<a name="introduction"></a>
## Introduction

When someone finds your blog post in a search result or shares it in a chat, the title, description, and image they see come from the page's `<head>`. Each page needs its own tags, and crawlers read only the first HTML response, so the tags must be there before any JavaScript runs. The `head` package builds these tags on the server, for [views](views.md) and [Inertia](inertia.md) pages alike.

You describe metadata with a `head.Head`. Your application sets defaults for every page, a route may add its own metadata, and a handler adds the metadata that depends on the request. For example, this handler gives each post's page the post's title, and tells social sites that the page is an article:

```go
package posts

import (
	"github.com/laravel/go-framework/head"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	head.Merge(r, head.Head{Title: post.Title, Type: "article"})

	return web.View("posts.show", post)
}
```

<a name="rendering-the-head"></a>
## Rendering the head

In new applications, the Inertia root view already renders the head. If you write a layout for your own views, render the head there too.

<a name="in-views"></a>
### In views

Call `head` inside your layout's `<head>` element, after the tags that are the same on every page, such as `charset` and `viewport`:

```html
<!-- resources/views/layout.html -->

<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        {{head}}
        {{vite "resources/css/app.css"}}
    </head>
    <body>
        {{block "content" .}}{{end}}
    </body>
</html>
```

The head renders with the view, so call `head.Merge` before your handler returns. A view may also pass a title to `head`, as in `{{head "Users"}}`. The title renders through the [title template](#titles), and Laravel uses it in place of any title your handler merged. To learn how a page sets that title from inside a layout, check out the templates guide's section on [layouts](templates.md#layouts).

<a name="in-inertia-pages"></a>
### In Inertia pages

Inertia's [root view](inertia.md#the-root-view) renders the head with `{{.Head}}`. Each page also carries its tags in a `head` prop, so Inertia's client can update the document's head as the visitor navigates. New applications turn this on with the client's `serverHead` option in `resources/js/app.tsx`:

```ts
createInertiaApp({
    serverHead: true,
    // ...
});
```

Leave out the client's `title` callback, because the server already renders your title through the [title template](#titles). Set the title, description, and social tags with `head.Merge`, and keep Inertia's `<Head>` component for tags the server doesn't render. If both set a `<title>`, the client's title replaces the server's once the page hydrates, while crawlers still read the server's title, so the two can disagree.

For the same reason, don't render React's own `<title>` element in a page component.

A [partial reload](inertia.md#lazy-deferred-and-other-props), such as `router.reload({ only: ['reviews'] })`, leaves out the `head` prop, so the page keeps its head while some of its props change. Because Laravel sends the head as the `head` prop, a page prop or shared prop of your own named `head` fails the request with a `500`, so give yours another name.

<a name="setting-defaults"></a>
## Setting defaults

Without any configuration, each page's title ends with your application's name, such as `About · Laravel`. Most sites also want a description, a canonical link, and social tags on every page. To set those defaults, give the `Head` option in `bootstrap/app.go` a `head.Config`:

```go
package bootstrap

import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/head"
)

func Options() laravel.Options {
	return laravel.Options{
		// ...
		Head: head.Config{
			Defaults: head.Head{
				Description: "Build something great.",
				Canonical:   head.CurrentURL(),
				Type:        "website",
				SiteName:    "Laravel",
				TwitterCard: "summary_large_image",
			},
		},
	}
}
```

`head.CurrentURL()` links to the current page's URL without its query string, so `/posts?utm_source=news` and `/posts` share one canonical URL. To keep some query parameters, such as the page number of a list, name them, as in `head.CurrentURL("page")`. To link elsewhere, use `head.CanonicalURL("/posts/1")`.

<a name="titles"></a>
### Titles

A page's title renders through the title template, where `%s` stands for the title. The template defaults to `%s · ` followed by your application's name, so a page titled `About` renders `About · Laravel`. A page without a title uses your application's name alone. A title in the defaults renders as written, without the template, and replaces the application's name on pages that set no title of their own.

To change the template for every page, set `TitleTemplate` in the defaults. A [route group](#metadata-for-routes) may set its own template, such as `"%s · Admin"` for an admin area, and a template of `"%s"` renders titles as written:

```go
Defaults: head.Head{
	TitleTemplate: "%s | Laravel News",
},
```

<a name="error-pages"></a>
### Error pages

Every error page gets its status's text as its title, such as `Not Found · Laravel`. Search engines shouldn't index error pages, and a missing page deserves a friendlier description. To set metadata for error pages, give `head.Config` an `Errors` function, which receives the response's status and returns the error page's metadata:

```go
Head: head.Config{
	Errors: func(status int) head.Head {
		if status == http.StatusNotFound {
			return head.Head{Robots: "noindex", Description: "The page you're looking for could not be found."}
		}

		return head.Head{Robots: "noindex"}
	},
},
```

On an error page, Laravel uses the error metadata in place of the route's and the handler's. The error metadata applies to your [error views](views.md#error-pages) and to the [Inertia error page](inertia.md#error-pages). Error pages leave out the canonical link, unless the error metadata sets one.

<a name="metadata-for-routes"></a>
## Metadata for routes

Sometimes you know a page's metadata ahead of time, such as a contact page's title, or a robots rule for a whole admin area. Rather than set that metadata in a handler, attach a `head.Head` to the route or route group with `WithHead` in `routes/web.go`:

```go
route.View("/contact", "contact", nil).WithHead(head.Head{Title: "Contact Us", Description: "Get in touch."})

admin := route.Prefix("/admin").WithHead(head.Head{Robots: "noindex, nofollow", TitleTemplate: "%s · Admin"})
admin.Get("/dashboard", dashboard.Show).WithHead(head.Head{Title: "Dashboard"})
```

When a route and its group both set the same tag, such as the title, Laravel uses the route's value. When an inner group and an outer group set the same tag, Laravel uses the inner group's value. A handler can still change any tag for its own page by calling `head.Merge`.

<a name="metadata-for-a-page"></a>
## Metadata for a page

Most metadata depends on the request, such as the title of the post being viewed. `head.Merge` adds metadata to the current request's page. Call `head.Merge` before the response renders, with `r` in a handler or a middleware, or with the `ctx` that a handler passes to a function of your own. You may call it more than once, and a later call's values replace an earlier call's. For example, this handler gives a post its social image, and hides unpublished posts from search engines:

```go
package posts

import (
	"fmt"

	"github.com/laravel/go-framework/head"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	head.Merge(r, head.Head{
		Title:  post.Title,
		Type:   "article",
		Images: []head.Image{{URL: fmt.Sprintf("/images/posts/%d.jpg", post.ID), Alt: post.Title, Width: 1200, Height: 630}},
	})

	if post.PublishedAt == nil {
		head.Merge(r, head.Head{Robots: "noindex, nofollow"})
	}

	return web.View("posts.show", post)
}
```

When several handlers describe the same model, you may give the model a method that returns its `head.Head`, and pass the method's result to `head.Merge`:

```go
func (p Post) Head() head.Head {
	return head.Head{Title: p.Title, Description: p.Summary, Type: "article"}
}
```

```go
head.Merge(r, post.Head())
```

<a name="how-layers-combine"></a>
### How layers combine

Laravel combines a page's metadata from these layers, from lowest priority to highest:

1. Your application's name, used as the title when nothing else sets one.
2. The defaults in `head.Config`.
3. The metadata on the route's groups, followed by the metadata on the route itself.
4. Each `head.Merge` call during the request, in the order you made them.
5. The title that a view passes to `head`, as in `{{head "Users"}}`.
6. On an error page, the status's text as the title, followed by the metadata from the `Errors` function.

For each field, Laravel uses the value from the highest layer that sets it, and keeps the lower layers' other fields. So a route's description stays in place when a handler sets only the title. A layer's `Images` replace the lower layers' images, so a post's hero image doesn't appear next to your site's default image. A `Meta` entry replaces a lower layer's entry with the same name, and a link replaces a lower layer's link with the same `Rel` and `Hreflang`. Other entries and links add to the ones below.

<a name="open-graph-and-twitter"></a>
## Open Graph and Twitter

When someone shares a link, the site that shows the preview reads the page's Open Graph and Twitter tags. For example, with the [defaults set earlier](#setting-defaults), suppose the handler for `/posts/1` makes this call:

```go
head.Merge(r, head.Head{
	Title:       "Introducing head metadata",
	Description: "Titles and social tags for every page.",
	Images:      []head.Image{{URL: "/images/social.jpg", Alt: "Introducing head metadata"}},
})
```

The page's head then has these tags:

```html
<title>Introducing head metadata · Laravel</title>
<meta name="description" content="Titles and social tags for every page.">
<link rel="canonical" href="https://example.com/posts/1">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Laravel">
<meta property="og:title" content="Introducing head metadata · Laravel">
<meta property="og:description" content="Titles and social tags for every page.">
<meta property="og:image" content="https://example.com/images/social.jpg">
<meta property="og:image:alt" content="Introducing head metadata">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Introducing head metadata · Laravel">
<meta name="twitter:description" content="Titles and social tags for every page.">
<meta name="twitter:image" content="https://example.com/images/social.jpg">
<meta name="twitter:image:alt" content="Introducing head metadata">
```

Once a page has an Open Graph field, such as `Type`, `og:title` and `og:description` come from the page's title and description. Once the page has a `TwitterCard`, the Twitter tags come from the Open Graph tags, so you rarely set a value twice. To give social sites different text, set the tag in `Meta`, and the Twitter tags follow it:

```go
head.Merge(r, head.Head{Meta: map[string]string{"og:title": "Read this first"}})
```

Laravel turns an image path, such as `/images/social.jpg`, into a full URL, because crawlers need one.

<a name="other-tags"></a>
## Other tags

If a page needs another `<meta>` tag that changes from page to page, such as an article's author, add the tag to `Meta` by name. Open Graph names, such as `og:locale` and `article:author`, render with a `property` attribute, and other names render with a `name` attribute:

```go
head.Merge(r, head.Head{Meta: map[string]string{
	"article:author": post.Author,
	"twitter:site":   "@laravelphp",
}})
```

`Links` adds `<link>` tags, such as links to the page in other languages, or to the previous and next pages of a list. On a list, also use `head.CurrentURL("page")`, so each page of the list keeps its `?page=` parameter in its canonical URL:

```go
head.Merge(r, head.Head{
	Canonical: head.CurrentURL("page"),
	Links: []head.Link{
		{Rel: "alternate", Href: "/fr/posts", Hreflang: "fr"},
		{Rel: "next", Href: "/posts?page=3"},
	},
})
```

Tags that are the same on every page, such as your icons, theme color, and font preloads, belong in your layout or root view as plain HTML, as `resources/views/app.html` does for its favicon in new applications.

<a name="structured-data"></a>
## Structured data

Search engines read JSON-LD structured data to show rich results, such as a product's price and stock next to its search listing, or a page's breadcrumbs in place of its URL. Add the data to a page's `Schemas`, and each schema renders as a `<script type="application/ld+json">` tag in the head. The `head/jsonld` package has types for `Article`, `BlogPosting`, `Product`, `Offer`, `Brand`, `Breadcrumbs`, `FAQ`, `Organization`, `Person`, `WebPage`, and `WebSite`:

```go
package products

import (
	"github.com/laravel/go-framework/head"
	"github.com/laravel/go-framework/head/jsonld"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	product, err := model.FromRoute[models.Product](r, "product")
	if err != nil {
		return web.Fail(err)
	}

	head.Merge(r, head.Head{
		Title: product.Name,
		Schemas: []head.Schema{
			jsonld.Product{
				Name:   product.Name,
				Offers: &jsonld.Offer{Price: product.Price.String(), Currency: "USD", Availability: jsonld.InStock},
			},
			jsonld.Breadcrumbs{
				{Name: "Home", URL: "https://example.com"},
				{Name: "Shop", URL: "https://example.com/shop"},
			},
		},
	})

	return web.View("products.show", product)
}
```

A layer's schemas add to the lower layers' schemas, so you may describe your site once with a `jsonld.WebSite` in the [defaults](#setting-defaults), and each page adds its own.

For another schema.org type, use a `jsonld.Thing` with the type under `@type`, such as `jsonld.Thing{"@type": "Recipe", "name": "Pancakes"}`. If you use a type in several places, give a struct of your own a `SchemaType` method instead:

```go
type JobPosting struct {
	Title    string `json:"title"`
	Location string `json:"jobLocation,omitzero"`
}

func (JobPosting) SchemaType() string { return "JobPosting" }
```

Leave empty fields out with `omitzero`, as `Location` does, rather than sending an empty string. A schema with an empty or null value fails the page with a `500` that names the value's path, so a product without a price doesn't reach search engines as a broken listing.

<a name="testing-the-head"></a>
## Testing the head

In your [HTTP tests](testing.md), you may check a page's title, tags, and links. The head assertions read the `<head>` of an HTML response, or the `head` prop of an Inertia visit, so one test works for views and Inertia pages alike:

```go
package feature_test

import (
	"testing"

	"app/tests"
)

func TestPostPagesHaveSocialTags(t *testing.T) {
	client := tests.New(t)

	client.Get("/posts/1").AssertOK().
		AssertTitle("Hello World · Laravel").
		AssertMeta("og:title", "Hello World · Laravel").
		AssertLink("canonical", "http://example.com/posts/1").
		AssertMetaMissing("robots")
}
```

| Assertion | What it checks |
| --- | --- |
| `AssertTitle(text)` | That the head has one `<title>`, with this text. |
| `AssertMeta(name, content)` | That the `<meta>` tag with this `name` or `property` has this content. |
| `AssertMetaMissing(name)` | That the head has no `<meta>` tag with this `name` or `property`. |
| `AssertLink(rel, href)` | That a `<link>` tag has this `rel` and URL. |
