# Responses

- [Introduction](#introduction)
- [Creating responses](#creating-responses)
    - [Text and JSON](#text-and-json)
    - [HTML](#html)
    - [Inertia](#inertia)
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

<a name="introduction"></a>
## Introduction

Every route and handler in your application returns an HTTP response to send back to the user's browser or API client. In Laravel, every [handler](handlers.md) returns a `*web.Response`, whether it shows a page, answers an API client with JSON, or sends a file.

The `web` package has a function for each kind of response, such as `web.JSON`, `web.View`, and `web.Redirect`. Each function returns a response that you may keep changing before you return it, such as by setting its status code or attaching a header.

<a name="creating-responses"></a>
## Creating responses

<a name="text-and-json"></a>
### Text and JSON

The most basic response is plain text, which you return with `web.Text`:

```go
return web.Text("Hello World")
```

When building an API or returning structured data, pass any value to `web.JSON`. Laravel encodes the value as JSON and sets the `Content-Type` header to `application/json`. Structs are encoded by their `json` tags, so a handler usually passes the model it loaded:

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

For a small payload where defining a struct would add nothing, you may pass a map instead:

```go
return web.JSON(map[string]any{"status": "ok", "version": "1.0.0"})
```

<a name="html"></a>
### HTML

When you want to render an HTML page on the server, return a [view](views.md) with `web.View`. Pass the view's name and the data it renders:

```go
return web.View("posts.show", post)
```

Sometimes you already have HTML that you trust, such as a terms of service page that your build step generates from Markdown. Pass it to `web.HTML` to send it as an HTML page. `web.HTML` sends the string exactly as you give it, so escape any value from your users that you put in it. A view escapes every value for you:

```go
return web.HTML(terms)
```

<a name="inertia"></a>
### Inertia

If you'd like to build your frontend in React, Vue, or Svelte without building and maintaining a separate API, you may return an [Inertia](inertia.md) response instead of a server-rendered view. Pass the name of your frontend page component and its props to `inertia.Render`:

```go
package posts

import (
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Show", inertia.Props{"post": post})
}
```

To learn more about rendering Inertia pages, sharing data, and handling forms on the frontend, check out the [Inertia guide](inertia.md).

<a name="created-and-no-content"></a>
### Created and no content

When building a JSON API, you'll usually respond with `201 Created` after creating a resource and `204 No Content` after deleting one. `web.Created` encodes a value as JSON with a `201` status, and `web.NoContent` sends an empty `204` response:

```go
return web.Created(post)

return web.NoContent()
```

<a name="status-codes-and-headers"></a>
### Status codes and headers

Sometimes a handler needs to respond with a status code other than `200 OK`, such as `202 Accepted` after queuing a background export. To set the status code, chain `WithStatus` onto any response. To attach a header, chain `WithHeader`:

```go
import "net/http"

return web.JSON(post).
	WithStatus(http.StatusAccepted).
	WithHeader("X-Post-Version", "2")
```

A header you attach with `WithHeader` replaces any existing header of the same name, including defaults such as a view's `Content-Type`. If you'd like to add a second value instead, use the response's `Header` field, which is a standard `http.Header`, as in `res.Header.Add("Link", next)`.

To respond with an error status, return `web.Abort` with the status, or `web.Fail` with an error. Laravel renders the [error](errors.md) as a page for browsers and as JSON for API clients. Headers and cookies you chain onto an error response are sent with its page or JSON:

```go
return web.Abort(http.StatusServiceUnavailable).WithHeader("Retry-After", "60")
```

To set caching headers on a whole route, use the [`CacheHeaders` middleware](middleware.md#cache-headers).

<a name="cookies"></a>
### Cookies

Sometimes a handler needs to store a small value in the user's browser, such as their preferred color theme. You may attach a cookie to any response with `WithCookie`, and remove a cookie from the browser with `WithoutCookie`:

```go
import "github.com/laravel/go-framework/cookie"

return web.Back().WithCookie(cookie.Forever("theme", "dark"))

return web.Back().WithoutCookie("theme")
```

To learn more about cookie lifetimes, attributes, and how Laravel encrypts cookies, check out the [cookies guide](cookies.md).

<a name="redirects"></a>
## Redirects

After saving a form or completing an action, you'll usually send the user to another page rather than render one directly. To redirect to a path or a full URL, such as a payment provider's checkout page, return `web.Redirect`. To send the user back to the page they came from, return `web.Back`:

```go
return web.Redirect("/dashboard")

return web.Back()
```

You don't need to redirect back yourself when a submitted form is invalid. When you pass a validation error to `web.Fail`, Laravel redirects the user back to the form with the errors and their input. To learn more, check out the validation guide's section on [validation responses](validation.md#validation-responses).

<a name="redirecting-to-routes"></a>
### Redirecting to routes

To redirect to one of your application's [named routes](routing.md#named-routes), return `web.RedirectRoute` with the route's name. If you change the route's path later, the redirect follows it. Pass the route's parameters after the name, as names and values in pairs. For example, this redirects to the page of the post a handler created:

```go
return web.RedirectRoute("posts.show", "post", post.ID)
```

To scroll the user to a specific section of the destination page, such as the comments on a post, chain `WithFragment` onto the redirect. For example, this redirects to `/posts/42#comments`:

```go
return web.RedirectRoute("posts.show", "post", post.ID).WithFragment("comments")
```

<a name="redirecting-with-flashed-session-data"></a>
### Redirecting with flashed session data

Redirecting to a new page and [flashing data to the session](session.md#flash-data) often go together, such as showing a banner that confirms a form was saved. To flash a value for the next request, chain `With` onto the redirect:

```go
return web.RedirectRoute("profile.edit").With("status", "Profile saved.")
```

The flashed value is available only for the next request. A view may read it from the session, and a handler may read it with `session.Value`:

```go
import "github.com/laravel/go-framework/session"

status, _ := session.Value[string](r.Session(), "status")
```

If a check of your own fails and you send the user back to the form, chain `WithInput` with the request's input, so the form can [fill itself back in](requests.md#old-input) with what the user typed:

```go
return web.Back().WithInput(r.All()).With("error", "That email is taken.")
```

Because flash data is stored in the session, `With` and `WithInput` only work on routes in the `web` middleware group.

<a name="redirecting-to-the-intended-page"></a>
### Redirecting to the intended page

When a guest visits a page that requires authentication, the [`Authenticate`](authentication.md#redirecting-guests) middleware stores the page's URL in the session and sends the guest to your login page. After they log in, `auth.RedirectIntended` sends them on to the page they originally requested. If the session holds no such page, it redirects to the path you pass it:

```go
import "github.com/laravel/go-framework/auth"

// Log the user in...

return auth.RedirectIntended("/dashboard")
```

<a name="redirect-status-codes"></a>
### Redirect status codes

By default, redirects respond with a `302 Found` status code. For a page that has moved for good, set a `301 Moved Permanently` status with `WithStatus`:

```go
return web.Redirect("/pricing").WithStatus(http.StatusMovedPermanently)
```

If the old address needs no handler of its own, you may register a [redirect route](routing.md#redirect-routes) instead.

If your application uses Inertia, Laravel [turns `302` redirects into `303`](inertia.md#redirects) after `PUT`, `PATCH`, and `DELETE` requests, so you don't need to set the status yourself.

<a name="files"></a>
## Files

Some files shouldn't be publicly accessible, such as invoices and reports that only their owner should see. After checking that the user has access, you may return a file on disk from your handler.

<a name="file-downloads"></a>
### File downloads

To prompt the user's browser to download a file, return `web.Download` with the file's path and the name the browser should save it under. Pass `""` as the name to keep the file's own name:

```go
return web.Download("storage/reports/q3.pdf", "Q3 Report.pdf")
```

<a name="file-responses"></a>
### File responses

To display a file in the browser instead of downloading it, such as an image or a PDF, return `web.File`:

```go
return web.File("storage/reports/summary.pdf")
```

For both `web.Download` and `web.File`, Laravel sets the `Content-Type` header from the file's extension and answers range requests, so a browser can seek within a video and resume an interrupted download. If the file doesn't exist, Laravel responds with a `404`. Relative paths start at your application's [base path](configuration.md#the-base-path) rather than the process's working directory.

If a file is stored without an extension, set its content type yourself with `WithHeader`:

```go
return web.File(fmt.Sprintf("storage/avatars/%d", user.ID)).WithHeader("Content-Type", "image/png")
```

If you generated a temporary file only for this response, such as a one-off export, register a function with `r.OnFinish` that removes the file. Laravel calls the function once the response has been sent:

```go
r.OnFinish(func() { os.Remove(path) })

return web.Download(path, "export.zip")
```

For a file on one of your [storage disks](filesystem.md), such as an S3 bucket, use `web.DiskFile` and `web.DiskDownload`. Both take the disk and the file's path on the disk:

```go
return web.DiskDownload(storage.From(r), "invoices/2026-11.pdf", "invoice.pdf")
```

> [!NOTE]
> Laravel serves the files in your `public` directory without a route. Use `web.File` and `web.Download` for private files that your handlers decide whether to serve.

> [!WARNING]
> Never build a file's path from the request's input without checking it. A path made from `r.PathValue("name")` can name any file your application can read. Look the path up in your database by an ID instead, or serve the file from a [storage disk](filesystem.md).

<a name="downloads-of-generated-content"></a>
### Downloads of generated content

Sometimes you want to offer generated content as a download, such as a CSV export, without writing a temporary file to disk first. Return `web.Attachment` with the file's name and any `io.Reader`, and Laravel sets the content type from the name:

```go
return web.Attachment("users.csv", strings.NewReader(csv))
```

`web.Attachment` sends the content as it reads it, so you may also pass on a download from another service without holding it in memory. For example, this handler sends an invoice PDF that a billing service returns. Laravel closes the billing service's response body once the download has been sent:

```go
package invoices

import (
	"net/http"

	"github.com/laravel/go-framework/web"
)

func Download(r *web.Request) *web.Response {
	request, err := http.NewRequestWithContext(r, http.MethodGet, "https://billing.example.com/invoices/7.pdf", nil)
	if err != nil {
		return web.Fail(err)
	}

	invoice, err := http.DefaultClient.Do(request)
	if err != nil {
		return web.Fail(err)
	}

	return web.Attachment("invoice.pdf", invoice.Body)
}
```

For a large export that your application writes row by row, use [`web.StreamDownload`](#streamed-responses), which sends each row as your code writes it.

<a name="streamed-responses"></a>
## Streamed responses

Some responses take a while to produce, such as an export of every post or the live output of a deployment. Instead of waiting until the entire response is ready, a streamed response sends each piece to the client as soon as your code writes it.

To stream a response, return `web.Stream` with a function that writes the body. Laravel calls the function once your handler returns. For example, this handler streams every post as a CSV row, reading the posts from the database 1,000 at a time:

```go
package posts

import (
	"encoding/csv"
	"io"
	"strconv"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Export(r *web.Request) *web.Response {
	posts := model.Query[models.Post]().LazyByID(r, 1000)

	return web.Stream(func(w io.Writer) error {
		rows := csv.NewWriter(w)
		for post, err := range posts {
			if err != nil {
				return err
			}
			if err := rows.Write([]string{strconv.FormatInt(post.ID, 10), post.Title}); err != nil {
				return err
			}
		}

		rows.Flush()

		return rows.Error()
	}).WithHeader("Content-Type", "text/csv")
}
```

A write fails once the client disconnects, so returning the write's error stops your function. If your function returns any other error, Laravel [reports](errors.md) the error and ends the response abruptly, so the client can tell the stream was cut short. By the time your function runs, Laravel has already sent the status and headers, so an error can't become an error page. Check what you can, such as whether the user may see the posts, in the handler before you return the stream.

Streamed responses use `text/plain` by default. To send another content type, chain `WithHeader` onto the response, as the example does.

If you'd like the browser to save the stream as a file, such as `posts.csv`, return `web.StreamDownload` instead. It takes the file's name and the same kind of function, and sets the content type from the name:

```go
return web.StreamDownload("posts.csv", func(w io.Writer) error {
	// Write the rows...

	return nil
})
```

The route's [timeout](routing.md#timeouts) covers the handler but not the stream, so a stream may run for as long as it has something to send.

> [!NOTE]
> Laravel saves the session after your handler returns and before it sends the response body. Make any [session](session.md) changes in the handler before returning the stream, not inside the function that writes it.

On the frontend, you may read a streamed response with the `useStream` hook from `@laravel/stream-react` or `@laravel/stream-vue`. Install the package for your frontend:

```shell
npm install @laravel/stream-react
```

`useStream` sends a `POST` request, so register the route with `route.Post` in `routes/web.go`, such as `route.Post("/deploy", deploys.Deploy)`. The hook reads the CSRF token from the `XSRF-TOKEN` cookie that the `web` group sets. Once you call `send`, the hook appends each incoming chunk to `data`:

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

When you need to return a large list as JSON, such as every user in your database, loading the entire list into memory at once can be slow and expensive. Instead, return `web.StreamJSON` with an iterator, such as a model query's [`LazyByID`](models.md#chunking-and-streaming), which reads the rows in batches. Laravel sends the items as a JSON array, one item at a time:

```go
package users

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	return web.StreamJSON(model.Query[models.User]().LazyByID(r, 500)) // [{"id":1,...},...]
}
```

If the query fails part way, Laravel reports the error and ends the response abruptly, so the client sees incomplete JSON rather than a list that looks finished.

If you'd rather wrap the array in a JSON object under a top-level key, build a `web.JSONStream` with a `Key` and call its `Response` method:

```go
return web.JSONStream[models.User]{
	Items: model.Query[models.User]().LazyByID(r, 500),
	Key:   "users",
}.Response() // {"users":[{"id":1,...},...]}
```

On the frontend, the `useJsonStream` hook from `@laravel/stream-react` or `@laravel/stream-vue` reads the streamed response and parses the JSON once the stream finishes:

```tsx
import { useJsonStream } from "@laravel/stream-react";

type User = {
    id: number;
    name: string;
};

export default function Users() {
    const { data, send } = useJsonStream<{ users: User[] }>("/users");

    return (
        <div>
            <ul>
                {data?.users.map((user) => (
                    <li key={user.id}>{user.name}</li>
                ))}
            </ul>
            <button onClick={() => send({})}>Load Users</button>
        </div>
    );
}
```

<a name="event-streams"></a>
### Event streams

When you want to push updates to a page as things happen on the server, such as a dashboard that shows how many posts there are as writers publish them, send server-sent events over one long-lived connection. Return `web.Events` with an iterator that yields each `web.Event`. For example, this handler sends the number of posts every five seconds:

```go
package posts

import (
	"time"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Count(r *web.Request) *web.Response {
	return web.Events(func(yield func(web.Event) bool) {
		ticker := time.NewTicker(5 * time.Second)
		defer ticker.Stop()

		for {
			count, err := model.Query[models.Post]().Count(r)
			if err != nil || !yield(web.Event{Name: "count", Data: count}) {
				return
			}

			select {
			case <-r.Done():
				return
			case <-ticker.C:
			}
		}
	})
}
```

The stream ends when your iterator returns. Make the iterator stop when the request ends, as the example does with `r.Done()`, or it keeps running after the user leaves the page.

Laravel sends an event's `Data` as it is when the data is a string or a `[]byte`, and as JSON otherwise. If you'd like to send HTML, such as a table row for each post as it's published, pass a `web.Partial` with a view's name and its data. Laravel renders the view for each event:

```go
yield(web.Event{Name: "post-published", Data: web.Partial{View: "posts.row", Data: post}})
```

An event without a `Name` is an `update` event, which the `useEventStream` hook from `@laravel/stream-react` or `@laravel/stream-vue` listens for. The hook updates `message` as each event arrives:

```tsx
import { useEventStream } from "@laravel/stream-react";

export default function Progress() {
    const { message } = useEventStream("/progress");

    return <div>{message}</div>;
}
```

<a name="responses-of-your-own"></a>
## Responses of your own

If several handlers in your application return the same kind of response, you may give it a function of its own that returns a `*web.Response`. For example, an API that queues background work might define an `Accepted` function that encodes a payload as JSON with a `202 Accepted` status:

```go
package responses

import (
	"net/http"

	"github.com/laravel/go-framework/web"
)

// Accepted answers a request whose work was queued.
func Accepted(value any) *web.Response {
	return web.JSON(value).WithStatus(http.StatusAccepted)
}
```

Handlers may now return `responses.Accepted(job)`, and chain `WithHeader` or `WithCookie` onto it as they would onto any other `*web.Response`.

If your response needs the request, such as to read the session, finish the response with `Then`. Laravel calls the function you pass to `Then` with the request and the response once the handler returns.

<a name="testing"></a>
## Testing

To test the responses your routes return, send requests with the [test client](testing.md) and chain assertions onto each response. For example, this test checks that saving the profile redirects back with a status message, and that the API returns the user as JSON:

```go
package feature_test

import (
	"net/url"
	"testing"

	"app/tests"
)

func TestSavingTheProfileRedirectsBack(t *testing.T) {
	client := tests.New(t)

	client.Post("/profile", url.Values{"name": {"Taylor"}}).
		AssertRedirect("/profile").
		AssertSessionHas("status", "Profile saved.")

	client.Get("/api/users/1").
		AssertOK().
		AssertHeader("Content-Type", "application/json").
		AssertJSONPath("name", "Taylor")
}
```

The test client reads a streamed response to its end before it returns, so `AssertSee` checks the stream's whole body. To learn more about asserting status codes, headers, cookies, redirects, and JSON, check out the testing guide's section on [available assertions](testing.md#available-assertions).
