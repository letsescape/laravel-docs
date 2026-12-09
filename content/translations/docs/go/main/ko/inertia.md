<!-- # Inertia -->
# Inertia

<!--
- [Introduction](#introduction)
- [The Inertia middleware](#the-inertia-middleware)
- [The root view](#the-root-view)
- [Rendering pages](#rendering-pages)
    - [Props](#props)
    - [Lazy, deferred, and other props](#lazy-deferred-and-other-props)
    - [Load when visible](#load-when-visible)
    - [Large integers](#large-integers)
- [Shared data](#shared-data)
- [Prefetching](#prefetching)
- [Forms](#forms)
    - [Validation errors](#validation-errors)
    - [Flash data](#flash-data)
    - [Redirects](#redirects)
- [Error pages](#error-pages)
    - [Rendering an error as a page](#rendering-an-error-as-a-page)
    - [Expired pages](#expired-pages)
- [History encryption](#history-encryption)
- [Live props](#live-props)
    - [Set up the client](#set-up-the-client)
    - [Listen on one channel](#listen-on-one-channel)
    - [Throttle reloads](#throttle-reloads)
    - [Broadcast new values](#broadcast-new-values)
- [Asset versioning](#asset-versioning)
- [Server-side rendering](#server-side-rendering)
- [Testing pages](#testing-pages)
    - [Testing partial reloads](#testing-partial-reloads)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [The Inertia middleware](#the-inertia-middleware)
- [The root view](#the-root-view)
- [Rendering pages](#rendering-pages)
    - [Props](#props)
    - [Lazy, deferred, and other props](#lazy-deferred-and-other-props)
    - [Load when visible](#load-when-visible)
    - [Large integers](#large-integers)
- [Shared data](#shared-data)
- [Prefetching](#prefetching)
- [Forms](#forms)
    - [Validation errors](#validation-errors)
    - [Flash data](#flash-data)
    - [Redirects](#redirects)
- [Error pages](#error-pages)
    - [Rendering an error as a page](#rendering-an-error-as-a-page)
    - [Expired pages](#expired-pages)
- [History encryption](#history-encryption)
- [Live props](#live-props)
    - [Set up the client](#set-up-the-client)
    - [Listen on one channel](#listen-on-one-channel)
    - [Throttle reloads](#throttle-reloads)
    - [Broadcast new values](#broadcast-new-values)
- [Asset versioning](#asset-versioning)
- [Server-side rendering](#server-side-rendering)
- [Testing pages](#testing-pages)
    - [Testing partial reloads](#testing-partial-reloads)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Building a single-page application usually means building two applications: a JSON API on the server, and a client in the browser that routes and loads data from it. Every change to one then needs a matching change to the other. [Inertia](https://inertiajs.com) lets you skip the API. You write routes and handlers as you would for a server-rendered [view](views.md), and each handler renders a React, Vue, or Svelte page component with the props it needs. -->
단일 페이지 애플리케이션을 구축한다는 것은 보통 서버의 JSON API와 브라우저에서 라우팅하고 해당 API의 데이터를 불러오는 클라이언트, 이렇게 두 개의 애플리케이션을 구축한다는 뜻입니다. 그러면 한쪽을 변경할 때마다 다른 쪽도 그에 맞게 변경해야 합니다. [Inertia](https://inertiajs.com)를 사용하면 API를 생략할 수 있습니다. 서버에서 렌더링하는 [view](views.md)를 만들 때처럼 라우트와 핸들러를 작성하면, 각 핸들러가 필요한 props를 전달하여 React, Vue 또는 Svelte 페이지 컴포넌트를 렌더링합니다.

<!-- Inertia support is built into Laravel, in the `inertia` package. [New applications](installation.md) come set up with React, TypeScript, Tailwind, and [Vite](vite.md), and add the Inertia middleware for you, so you may start by [rendering a page](#rendering-pages). -->
Laravel에는 `inertia` 패키지를 통해 Inertia 지원이 내장되어 있습니다. [New applications](installation.md)에는 React, TypeScript, Tailwind 및 [Vite](vite.md)가 설정되어 있고 Inertia 미들웨어도 추가되어 있으므로, [rendering a page](#rendering-pages)부터 시작할 수 있습니다.

<!--
> [!NOTE]
> This guide covers how Inertia works with Laravel. For client-side features such as links, prefetching, persistent layouts, and polling, check out the [Inertia documentation](https://inertiajs.com/docs/v3).
-->
> [!NOTE]
> 이 가이드에서는 Inertia가 Laravel과 함께 작동하는 방식을 다룹니다. 링크, 프리페칭, 영구 레이아웃, 폴링 등의 클라이언트 측 기능은 [Inertia documentation](https://inertiajs.com/docs/v3)를 참고하세요.

<a name="the-inertia-middleware"></a>
<!-- ## The Inertia middleware -->
## The Inertia middleware

<!-- Inertia pages need `inertia.Middleware` on their routes. New applications add `inertia.Middleware` to the `web` [middleware group](middleware.md) in `bootstrap/app.go`, after the [authentication](authentication.md) middleware. The middleware shares the application's name and the logged-in user with every page, and renders errors with the `Error` page component: -->
Inertia 페이지의 라우트에는 `inertia.Middleware`가 필요합니다. 새 애플리케이션은 `bootstrap/app.go`의 `web` [middleware group](middleware.md)에 [authentication](authentication.md) 미들웨어 다음으로 `inertia.Middleware`를 추가합니다. 이 미들웨어는 애플리케이션 이름과 로그인한 사용자를 모든 페이지와 공유하고, `Error` 페이지 컴포넌트로 오류를 렌더링합니다:

```go
package bootstrap

import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/web"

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
		"name":      config.From(r).App.Name,
		"auth.user": models.CurrentUser(r),
	}, nil
}
```

<!-- Every field is optional. `RootView` names [the root view](#the-root-view), the HTML document around each page, and defaults to `app`. `Share` returns the [props every page receives](#shared-data), `ErrorPage` names the [error page](#error-pages) component, `Version` returns the [asset version](#asset-versioning), and `EncryptHistory` turns on [history encryption](#history-encryption) for every page. `AllErrors` sends [every validation message](#validation-errors) of a field, and `PreserveBigIntegers` keeps [large integers](#large-integers) exact. If your `createInertiaApp` call mounts the page in an element other than `app`, set `RootID` to the same `id`. -->
모든 필드는 선택 사항입니다. `RootView`는 각 페이지를 감싸는 HTML 문서인 [the root view](#the-root-view)의 이름을 지정하며, 기본값은 `app`입니다. `Share`는 [props every page receives](#shared-data)를 반환하고, `ErrorPage`는 [error page](#error-pages) 컴포넌트의 이름을 지정하며, `Version`는 [asset version](#asset-versioning)을 반환하고, `EncryptHistory`는 모든 페이지에서 [history encryption](#history-encryption)를 활성화합니다. `AllErrors`는 필드의 [every validation message](#validation-errors)를 전송하고, `PreserveBigIntegers`는 [large integers](#large-integers)를 정확하게 유지합니다. `createInertiaApp` 호출이 `app` 이외의 요소에 페이지를 마운트한다면, `RootID`를 동일한 `id`로 설정하세요.

<!-- Inertia works only on routes that run `inertia.Middleware`, so a route in `routes/api.go` can't render a page. -->
Inertia는 `inertia.Middleware`를 실행하는 라우트에서만 작동하므로, `routes/api.go`의 라우트에서는 페이지를 렌더링할 수 없습니다.

<a name="the-root-view"></a>
<!-- ## The root view -->
## The root view

<!-- A visitor's first request to your application gets a full HTML document called the root view, with the page inside it. Later visits fetch only the next page's data. The root view is a [view](views.md) whose data is an `inertia.Root`. In new applications, the root view is `resources/views/app.html`: -->
방문자가 애플리케이션에 처음 요청하면 페이지가 포함된 루트 뷰라는 전체 HTML 문서를 받습니다. 이후 방문에서는 다음 페이지의 데이터만 가져옵니다. 루트 뷰는 데이터가 `inertia.Root`인 [view](views.md)입니다. 새 애플리케이션에서 루트 뷰는 `resources/views/app.html`입니다:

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

<!-- `inertia.Middleware` renders the view that its `RootView` field names, or `app` when the field is empty. The root view receives these fields: -->
`inertia.Middleware`는 자신의 `RootView` 필드에 지정된 뷰를 렌더링하며, 해당 필드가 비어 있으면 `app`를 렌더링합니다. 루트 뷰는 다음 필드를 받습니다:

<!--
| Field | What it holds |
| --- | --- |
| `.Body` | The page itself. |
| `.Head` | The page's [head metadata](head.md#in-inertia-pages), such as its title, then the other head tags that [server-side rendering](#server-side-rendering) returns. |
| `.Component` | The page component's name, such as `Users/Show`. |
| `.Props` | The page's props, as the page receives them, such as `{{.Props.auth.user.name}}`. |
| `.URL`, `.Version` | The page's URL and the [asset version](#asset-versioning). |
| `.SSR` | Whether the [SSR server](#server-side-rendering) rendered `.Body`. |
| `.Data` | The data your handler passed with `inertia.ViewData`, as the end of this section shows. |
-->
| 필드 | 담고 있는 내용 |
| --- | --- |
| `.Body` | 페이지 자체. |
| `.Head` | 제목과 같은 페이지의 [head metadata](head.md#in-inertia-pages), 그다음 [server-side rendering](#server-side-rendering)이 반환하는 다른 head 태그. |
| `.Component` | `Users/Show`과 같은 페이지 컴포넌트의 이름. |
| `.Props` | `{{.Props.auth.user.name}}`과 같이 페이지가 전달받는 그대로의 props. |
| `.URL`, `.Version` | 페이지의 URL과 [asset version](#asset-versioning). |
| `.SSR` | [SSR server](#server-side-rendering)이 `.Body`을 렌더링했는지 여부. |
| `.Data` | 이 섹션의 끝에 나오는 예시처럼 핸들러가 `inertia.ViewData`로 전달한 데이터입니다. |

<!-- `.Head` and `.Body` are HTML that Laravel built and escaped, so they render as they are. The root view is an ordinary view, so it may call any of [Laravel's helpers](templates.md#laravels-helpers), such as `vite`, and it may use a layout. Outside [debug mode](errors.md#debug-mode), Laravel reads your Vite build once, so restart your application after you rebuild your assets. -->
`.Head`와 `.Body`는 Laravel이 생성하고 이스케이프한 HTML이므로 그대로 렌더링됩니다. 루트 뷰는 일반 뷰이므로 `vite` 등 [Laravel's helpers](templates.md#laravels-helpers)를 호출할 수 있으며, 레이아웃을 사용할 수도 있습니다. [debug mode](errors.md#debug-mode)가 아닐 때는 Laravel이 Vite 빌드를 한 번만 읽으므로, 에셋을 다시 빌드한 후에는 애플리케이션을 재시작하세요.

<!-- Sometimes the root view needs a value that the page component doesn't, such as a class on the `<html>` element for a dark theme. To pass the root view data for one response without sending that data to the page, call `inertia.ViewData` before you render. The root view reads the value from `.Data`: -->
때로는 다크 테마를 위한 `<html>` 요소의 클래스처럼 페이지 컴포넌트에는 필요하지 않은 값이 루트 뷰에 필요할 수 있습니다. 특정 응답에 사용할 루트 뷰 데이터를 페이지로 보내지 않고 전달하려면 렌더링하기 전에 `inertia.ViewData`를 호출하세요. 루트 뷰는 `.Data`에서 값을 읽습니다:

```go
func Dashboard(r *web.Request) *web.Response {
	inertia.ViewData(r, "theme", "dark")

	return inertia.Render("Dashboard", inertia.Props{})
}
```

```html
<html lang="en" class="{{.Data.theme}}">
```

<!-- An Inertia visit receives the page as JSON, without the root view, so only a full page load uses `.Data`. If a handler changes what the root view shows, such as a handler that switches the theme, end it with [`inertia.Location`](#redirects), so the browser loads the next page in full: -->
Inertia 방문은 루트 뷰 없이 페이지를 JSON으로 받으므로, 전체 페이지를 로드할 때만 `.Data`를 사용합니다. 테마를 전환하는 핸들러처럼 핸들러가 루트 뷰에 표시되는 내용을 변경한다면, 브라우저가 다음 페이지를 전체 로드하도록 [`inertia.Location`](#redirects)로 마무리하세요:

```go
func ToggleTheme(r *web.Request) *web.Response {
	theme := "dark"
	if c, err := r.Cookie("theme"); err == nil && c.Value == "dark" {
		theme = "light"
	}

	return inertia.Location(cmp.Or(r.Header.Get("Referer"), "/")).WithCookie(cookie.Forever("theme", theme))
}
```

<a name="rendering-pages"></a>
<!-- ## Rendering pages -->
## Rendering pages

<!-- To render a page, return `inertia.Render` from a handler with a page component's name and its props: -->
페이지를 렌더링하려면 핸들러에서 페이지 컴포넌트의 이름과 props를 지정하여 `inertia.Render`를 반환하세요:

```go
package users

import (
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r, "user")
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Users/Show", inertia.Props{"user": user})
}
```

<!-- Page components live in `resources/js/pages`, so `Users/Show` renders `resources/js/pages/Users/Show.tsx`. The component receives each prop by name: -->
페이지 컴포넌트는 `resources/js/pages`에 있으므로, `Users/Show`는 `resources/js/pages/Users/Show.tsx`를 렌더링합니다. 컴포넌트는 각 prop을 이름으로 받습니다:

```tsx
export default function Show({ user }: { user: { name: string; email: string } }) {
    return (
        <div>
            <h1>{user.name}</h1>
            <p>{user.email}</p>
        </div>
    );
}
```

<!-- If a page needs no props besides your [shared data](#shared-data), you don't need to write a handler at all. Register the route with [`route.Inertia`](routing.md#view-and-inertia-routes) in `routes/web.go`, and give it the URI and the component's name: -->
페이지에 [shared data](#shared-data) 외의 props가 필요하지 않다면 핸들러를 작성할 필요가 전혀 없습니다. `routes/web.go`에서 [`route.Inertia`](routing.md#view-and-inertia-routes)로 라우트를 등록하고 URI와 컴포넌트 이름을 지정하세요:

```go
route.Inertia("/about", "About")
```

<a name="props"></a>
<!-- ### Props -->
### Props

<!-- `inertia.Props` is a map from each prop's name to its value. A value may be anything that encodes to JSON, such as a model. To set a nested prop, write its key with dots, so `"auth.permissions"` becomes `permissions` inside `auth`: -->
`inertia.Props`는 각 prop의 이름을 해당 값에 매핑하는 맵입니다. 값은 모델처럼 JSON으로 인코딩할 수 있는 것이면 무엇이든 가능합니다. 중첩된 prop을 설정하려면 키를 점으로 구분하여 작성하세요. 그러면 `"auth.permissions"`는 `auth` 안의 `permissions`가 됩니다:

```go
return inertia.Render("Users/Show", inertia.Props{
	"user":             user,
	"auth.permissions": []string{"users.edit"},
})
```

<!-- Each key is the name the page reads, so name props the way your components expect, which is usually camelCase. To send a prop only sometimes, add it to the map in an `if` before you render. A prop you don't add isn't sent at all, while a nil pointer reaches the page as `null`: -->
각 키는 페이지에서 읽는 이름이므로, 컴포넌트가 기대하는 방식으로 props의 이름을 지정하세요. 일반적으로 camelCase를 사용합니다. 특정 경우에만 prop을 보내려면 렌더링하기 전에 `if`에서 맵에 추가하세요. 추가하지 않은 prop은 전혀 전송되지 않지만, nil 포인터는 페이지에 `null`로 전달됩니다:

```go
props := inertia.Props{"user": user}
if user.EmailVerifiedAt == nil {
	props["verificationNotice"] = "Please verify your email address."
}

return inertia.Render("Users/Show", props)
```

<!--
> [!WARNING]
> The browser receives every prop, and anyone using the page can read each one. Send only what the page shows, and leave a struct's private fields out of its JSON with `json:"-"`, as the `User` model in new applications does for its password.
-->
> [!WARNING]
> 브라우저는 모든 prop을 수신하며, 페이지를 사용하는 누구나 각 prop을 읽을 수 있습니다. 페이지에 표시되는 데이터만 보내고, 새 애플리케이션의 `User` 모델이 비밀번호에 대해 처리하는 것처럼 `json:"-"`을 사용하여 구조체의 비공개 필드를 JSON에서 제외하세요.

<a name="lazy-deferred-and-other-props"></a>
<!-- ### Lazy, deferred, and other props -->
### Lazy, deferred, and other props

<!-- Sometimes a page needs data that's slow to load, such as a user's posts, and you don't want the query to hold up the first render. Other props matter only to some visits. Inertia's client may ask for only some of a page's props in a partial reload, such as `router.reload({ only: ['posts'] })` after the user changes a filter. Inertia's prop types control when each prop loads and how the client combines the new value with what the page already has. -->
때로는 페이지에 사용자의 게시물처럼 로드하는 데 시간이 걸리는 데이터가 필요하지만, 쿼리 때문에 첫 렌더링이 지연되는 것은 원하지 않을 수 있습니다. 어떤 prop은 특정 방문에서만 필요합니다. Inertia 클라이언트는 사용자가 필터를 변경한 후 `router.reload({ only: ['posts'] })`을 실행하는 경우처럼 부분 새로고침에서 페이지의 일부 prop만 요청할 수 있습니다. Inertia의 prop 유형은 각 prop이 로드되는 시점과 클라이언트가 새 값을 페이지에 이미 있는 값과 결합하는 방식을 제어합니다.

<!-- For example, this handler defers the user's posts, so the page renders first and fetches the posts right after: -->
예를 들어, 이 핸들러는 사용자 게시물의 로드를 지연시켜 페이지가 먼저 렌더링된 직후 게시물을 가져오도록 합니다:

```go
package users

import (
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r, "user")
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Users/Show", inertia.Props{
		"user": user,
		"posts": inertia.Defer(model.Query[models.Post]().Where("user_id", "=", user.ID).Latest("created_at").Get),
	})
}
```

<!-- A prop function takes a context and returns a value and an error, so you may pass a query's `Get` method as it is. Every prop type accepts a function, and so does a plain value in `inertia.Props`. For other work, pass a function literal, as in `inertia.Defer(func(ctx context.Context) (int, error) { ... })`. Laravel runs a prop function after your handler returns, when the page renders, and passes it the request's context. A partial reload that doesn't ask for the prop doesn't run its function. -->
prop 함수는 컨텍스트를 받아 값과 오류를 반환하므로, 쿼리의 `Get` 메서드를 그대로 전달할 수 있습니다. 모든 prop 유형은 함수를 받을 수 있으며, `inertia.Props`의 일반 값도 마찬가지입니다. 다른 작업에는 `inertia.Defer(func(ctx context.Context) (int, error) { ... })`처럼 함수 리터럴을 전달하세요. Laravel은 핸들러가 반환된 후 페이지가 렌더링될 때 prop 함수를 실행하고 요청의 컨텍스트를 전달합니다. 해당 prop을 요청하지 않는 부분 새로고침에서는 그 함수가 실행되지 않습니다.

<!-- On the page, wrap the deferred content in Inertia's `<Deferred>` component, with a `fallback` to show while the posts load: -->
페이지에서 지연된 콘텐츠를 Inertia의 `<Deferred>` 컴포넌트로 감싸고, 게시물이 로드되는 동안 표시할 `fallback`을 지정하세요:

```tsx
import { Deferred } from '@inertiajs/react';

type Post = { id: number; title: string };

export default function Show({ user, posts }: { user: { name: string }; posts?: Post[] }) {
    return (
        <div>
            <h1>{user.name}</h1>

            <Deferred data="posts" fallback={<p>Loading posts...</p>}>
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

<!-- These are the prop types you may use: -->
사용할 수 있는 prop 유형은 다음과 같습니다:

<!--
| Prop | Behavior |
| --- | --- |
| `inertia.Lazy(fn)` | Computed only when the response includes the prop. |
| `inertia.Optional(fn)` | Sent only when a partial reload asks for it. |
| `inertia.Defer(fn)` | Left out of the first render. The page fetches it right after, along with the other deferred props. `inertia.Defer(fn, "sidebar")` fetches it in a separate request, together with the other props in the `sidebar` group. |
| `inertia.Always(value)` | Sent with every response, even partial reloads that didn't ask for it. |
| `inertia.Merge(value)` | Appended to its value on the page, as in "load more" lists. `.Prepend()` puts the new items first, and `.MatchOn("id")` replaces the items the page already has. |
| `inertia.DeepMerge(value)` | Merged into its value on the page at every depth. |
| `inertia.Scroll(fn)` | A page of a [paginated](pagination.md#infinite-scroll) list for Inertia's `<InfiniteScroll>` component, which loads each next page into the list. If your page type keeps its items under a key other than `data`, name it with `.Wrapper("items")`. |
| `inertia.Once(value)` | Resolved once and kept by the page across visits. `.Until(t)` makes the page load it again after `t`, and `.As("billing.plans")` keeps it under a key of its own, so pages that name the prop differently share it. |
-->
| Prop | 동작 |
| --- | --- |
| `inertia.Lazy(fn)` | 응답에 해당 prop이 포함된 경우에만 계산됩니다. |
| `inertia.Optional(fn)` | 부분 리로드에서 요청한 경우에만 전송됩니다. |
| `inertia.Defer(fn)` | 첫 렌더링에서 제외됩니다. 페이지는 그 직후 다른 지연 prop과 함께 이 prop을 가져옵니다. `inertia.Defer(fn, "sidebar")`은(는) 별도의 요청으로 `sidebar` 그룹의 다른 prop과 함께 이 prop을 가져옵니다. |
| `inertia.Always(value)` | 모든 응답에 포함되어 전송되며, 해당 prop을 요청하지 않은 부분 리로드에서도 전송됩니다. |
| `inertia.Merge(value)` | "더 보기" 목록처럼 페이지의 기존 값에 추가됩니다. `.Prepend()`은 새 항목을 앞에 배치하고, `.MatchOn("id")`는 페이지에 이미 있는 항목을 교체합니다. |
| `inertia.DeepMerge(value)` | 모든 깊이에서 페이지의 해당 값에 병합됩니다. |
| `inertia.Scroll(fn)` | Inertia의 `<InfiniteScroll>` 컴포넌트를 위한 [paginated](pagination.md#infinite-scroll) 목록의 한 페이지로, 이 컴포넌트는 다음 페이지를 차례로 목록에 불러옵니다. 페이지 타입이 `data` 이외의 키에 항목을 저장한다면, `.Wrapper("items")`로 해당 키를 지정하세요. |
| `inertia.Once(value)` | 한 번만 평가되며 페이지 방문 간에 유지됩니다. `.Until(t)`는 `t` 이후 페이지가 이를 다시 로드하게 하고, `.As("billing.plans")`는 별도의 키로 이를 유지하므로 해당 prop에 서로 다른 이름을 사용하는 페이지들이 이를 공유합니다. |

<!-- A merged prop doesn't have to be a list. For example, a [paginator](pagination.md) keeps its items in `data` next to its links. To merge only the list inside a value, name the list's path with `AppendAt`, or with `PrependAt` to put the new items first. In this example, the client appends each new page's users to the ones it has, and replaces the rest of the paginator, such as its links: -->
병합되는 prop이 반드시 목록일 필요는 없습니다. 예를 들어, [paginator](pagination.md)는 링크 옆의 `data`에 항목을 보관합니다. 값 안의 목록만 병합하려면 `AppendAt`로 목록의 경로를 지정하거나, 새 항목을 앞에 넣으려면 `PrependAt`로 지정하세요. 이 예제에서 클라이언트는 새 페이지의 사용자들을 기존 사용자 목록 뒤에 추가하고, 링크 등 페이지네이터의 나머지 부분은 교체합니다:

```go
func Index(r *web.Request) *web.Response {
	users, err := model.Query[models.User]().OrderBy("id").Paginate(r, r.Page(15))
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Users/Index", inertia.Props{
		"users": inertia.Merge(users).AppendAt("data").MatchOn("data.id"),
	})
}
```

<!-- You may combine the methods, so `inertia.Defer(fn).Merge()` is a deferred prop that merges. If a prop function returns an error, the page fails as if your handler had passed the error to `web.Fail`. To keep one failing deferred prop from failing the whole page, call `.Rescue()` on it. Laravel then reports the error, the page receives the other props, and Inertia's client learns which prop failed: -->
메서드를 조합할 수 있으므로 `inertia.Defer(fn).Merge()`는 병합되는 지연 prop입니다. prop 함수가 오류를 반환하면 핸들러가 `web.Fail`에 오류를 전달했을 때처럼 페이지가 실패합니다. 지연 prop 하나의 실패로 페이지 전체가 실패하지 않도록 하려면 해당 prop에서 `.Rescue()`를 호출하세요. 그러면 Laravel이 오류를 보고하고, 페이지는 다른 prop들을 받으며, Inertia 클라이언트는 어떤 prop이 실패했는지 알게 됩니다:

```go
"posts": inertia.Defer(model.Query[models.Post]().Latest("created_at").Get).Rescue(),
```

<a name="load-when-visible"></a>
<!-- ### Load when visible -->
### Load when visible

<!-- Some sections sit far down a page, such as a post's comments, and many visitors never scroll that far. Rather than load the comments with every visit, make them an `inertia.Optional` prop, which the page receives only when it asks for it: -->
게시물의 댓글처럼 페이지 아래쪽에 멀리 있는 섹션은 방문자가 그곳까지 스크롤하지 않는 경우가 많습니다. 방문할 때마다 댓글을 불러오는 대신 `inertia.Optional` prop으로 만들면, 페이지에서 요청할 때만 받습니다:

```go
func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Show", inertia.Props{
		"post":     post,
		"comments": inertia.Optional(model.Query[models.Comment]().Where("post_id", "=", post.ID).Get),
	})
}
```

<!-- On the page, wrap the comments in Inertia's `<WhenVisible>` component. When the component scrolls into view, it asks for the `comments` prop in a partial reload, and shows its `fallback` until the comments arrive: -->
페이지에서 댓글을 Inertia의 `<WhenVisible>` 컴포넌트로 감싸세요. 스크롤하여 컴포넌트가 화면에 보이면 부분 새로고침으로 `comments` prop을 요청하고, 댓글이 도착할 때까지 `fallback`을 표시합니다:

```tsx
import { WhenVisible } from '@inertiajs/react';

type Comment = { id: number; body: string };

export default function Show({ post, comments }: { post: { title: string }; comments?: Comment[] }) {
    return (
        <article>
            <h1>{post.title}</h1>

            <WhenVisible data="comments" fallback={<p>Loading comments...</p>}>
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

<!-- To start loading before the visitor reaches the comments, give `<WhenVisible>` a `buffer` in pixels, such as `buffer={500}`. -->
방문자가 댓글에 도달하기 전에 불러오기를 시작하려면 `<WhenVisible>`에 `buffer={500}`와 같이 픽셀 단위의 `buffer`를 지정하세요.

<a name="large-integers"></a>
<!-- ### Large integers -->
### Large integers

<!-- JavaScript holds integers exactly only up to `9007199254740991`, so the browser rounds a larger one, such as a 64-bit ID from another system. A page that shows `9007199254740993` would show `9007199254740992`, and a link built from it would point at the wrong record. To keep such integers exact, set `PreserveBigIntegers` on `inertia.Middleware`: -->
JavaScript는 `9007199254740991`까지만 정수를 정확하게 표현하므로, 다른 시스템의 64비트 ID처럼 더 큰 정수는 브라우저에서 반올림됩니다. `9007199254740993`를 표시하는 페이지에는 `9007199254740992`가 표시되고, 이 값으로 만든 링크는 잘못된 레코드를 가리키게 됩니다. 이러한 정수를 정확하게 유지하려면 `inertia.Middleware`에서 `PreserveBigIntegers`를 설정하세요:

```go
m.Web.Append(inertia.Middleware{
	Share:               share,
	ErrorPage:           "Error",
	PreserveBigIntegers: true,
})
```

<!-- Laravel then sends each integer beyond that range in the props and flash data in a form that Inertia's client turns into a [`BigInt`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt), so type the prop as `bigint` in your component. Other integers stay numbers. To keep the integers of one page exact, call `inertia.PreserveBigIntegers(r)` in its handler instead. -->
그러면 Laravel은 props와 플래시 데이터에서 해당 범위를 벗어나는 각 정수를 Inertia 클라이언트가 [`BigInt`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt)로 변환하는 형식으로 전송하므로, 컴포넌트에서 prop의 타입을 `bigint`로 지정하세요. 다른 정수는 숫자로 유지됩니다. 한 페이지의 정수만 정확하게 유지하려면 대신 해당 페이지의 핸들러에서 `inertia.PreserveBigIntegers(r)`를 호출하세요.

<a name="shared-data"></a>
<!-- ## Shared data -->
## Shared data

<!-- Some data belongs on every page, such as the logged-in user in your navigation bar. Instead of passing it from every handler, return it from the `Share` function of `inertia.Middleware`, and every page receives it along with its own props. In new applications, the `share` function in [`bootstrap/app.go`](#the-inertia-middleware) shares the application's name and the [logged-in user](authentication.md#retrieving-the-logged-in-user), which is `null` for a guest. A page's own prop replaces a shared prop of the same name. If `Share` returns an error, the request fails, as it would for an error from your handler. -->
탐색 모음의 로그인한 사용자처럼 모든 페이지에 필요한 데이터가 있습니다. 모든 핸들러에서 이를 전달하는 대신 `inertia.Middleware`의 `Share` 함수에서 반환하면, 모든 페이지가 자체 props와 함께 받습니다. 새 애플리케이션에서는 [`bootstrap/app.go`](#the-inertia-middleware)의 `share` 함수가 애플리케이션 이름과 [logged-in user](authentication.md#retrieving-the-logged-in-user)를 공유하며, 게스트의 경우 후자는 `null`입니다. 페이지 자체의 prop은 이름이 같은 공유 prop을 대체합니다. `Share`가 오류를 반환하면 핸들러에서 오류가 발생했을 때처럼 요청이 실패합니다.

<!-- Every response carries the shared props, so share only what most pages use. `Share` runs on every request, before your handler. If your handler changes a shared value, such as the number of items in a cart kept in the session, or the value is expensive to compute, make the prop a function. Laravel runs the function when the page renders, after your handler returns: -->
모든 응답에는 공유 props가 포함되므로 대부분의 페이지에서 사용하는 데이터만 공유하세요. `Share`는 모든 요청에서 핸들러보다 먼저 실행됩니다. 핸들러가 세션에 저장된 장바구니의 상품 수와 같은 공유 값을 변경하거나 값을 계산하는 데 비용이 많이 든다면, 해당 prop을 함수로 만드세요. Laravel은 핸들러가 반환된 후 페이지를 렌더링할 때 이 함수를 실행합니다:

```go
package bootstrap

import (
	"context"

	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/session"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func share(r *web.Request) (inertia.Props, error) {
	return inertia.Props{
		"name":      config.From(r).App.Name,
		"auth.user": models.CurrentUser(r),
		"cartCount": inertia.Lazy(func(context.Context) (int, error) {
			cart, _ := session.Value[[]string](r.Session(), "cart")

			return len(cart), nil
		}),
	}, nil
}
```

<!-- Because `Share` runs before your handler, redirect after a login or logout, so the next page shares the new user. -->
`Share`는 핸들러보다 먼저 실행되므로 로그인이나 로그아웃 후에는 리다이렉트하여 다음 페이지에서 새로운 사용자 정보를 공유하도록 하세요.

<a name="prefetching"></a>
<!-- ## Prefetching -->
## Prefetching

<!-- Inertia's `<Link>` component can load the next page's data before the visitor clicks, so the page appears at once. Add `prefetch` to a link, and the client loads the page when the visitor hovers over the link, then keeps the response for a short time: -->
Inertia의 `<Link>` 컴포넌트는 방문자가 클릭하기 전에 다음 페이지의 데이터를 불러올 수 있어 페이지가 즉시 표시됩니다. 링크에 `prefetch`를 추가하면 방문자가 링크 위에 마우스를 올릴 때 클라이언트가 페이지를 불러오고 응답을 잠시 보관합니다:

```tsx
import { Link } from '@inertiajs/react';

<Link href="/dashboard" prefetch>
    Dashboard
</Link>
```

<!-- A visitor may hover over a link without ever following it, so a prefetch shouldn't count as a visit. If your handler does something on each visit, such as counting the page's views, skip it when `r.IsPrefetch()` reports that the request is a prefetch: -->
방문자는 링크 위에 마우스를 올리고도 실제로 이동하지 않을 수 있으므로 프리페치를 방문으로 집계해서는 안 됩니다. 핸들러가 페이지 조회 수 집계처럼 방문할 때마다 어떤 작업을 수행한다면, `r.IsPrefetch()`가 해당 요청이 프리페치라고 알려줄 때는 그 작업을 건너뛰세요:

```go
func Show(r *web.Request) *web.Response {
	// Load the post...

	if !r.IsPrefetch() {
		// Count the view...
	}

	return inertia.Render("Posts/Show", inertia.Props{"post": post})
}
```

<!-- To learn more about prefetching on mount and how long the client keeps a prefetched page, check out the [Inertia prefetching documentation](https://inertiajs.com/docs/v3/data-props/prefetching). -->
마운트 시 프리페치하는 방법과 클라이언트가 프리페치한 페이지를 보관하는 기간에 대해 자세히 알아보려면 [Inertia prefetching documentation](https://inertiajs.com/docs/v3/data-props/prefetching)를 참고하세요.

<a name="forms"></a>
<!-- ## Forms -->
## Forms

<!-- Inertia's `<Form>` component and `useForm` hook submit to your handlers as ordinary HTTP requests. Your handler validates the input, saves it, and redirects, and Inertia's client shows the next page without a full page load. For example, this page posts a new post to `/posts`, and shows each field's error next to it: -->
Inertia의 `<Form>` 컴포넌트와 `useForm` 훅은 일반 HTTP 요청으로 핸들러에 데이터를 제출합니다. 핸들러는 입력을 검증하고 저장한 다음 리다이렉트하며, Inertia 클라이언트는 전체 페이지를 다시 불러오지 않고 다음 페이지를 표시합니다. 예를 들어, 이 페이지는 새 게시물을 `/posts`에 POST 요청으로 전송하고 각 필드 옆에 해당 필드의 오류를 표시합니다:

```tsx
import { Form } from '@inertiajs/react';

export default function Create() {
    return (
        <Form action="/posts" method="post">
            {({ errors, processing }) => (
                <>
                    <input name="title" />
                    {errors.title && <p>{errors.title}</p>}

                    <button type="submit" disabled={processing}>Publish</button>
                </>
            )}
        </Form>
    );
}
```

<!-- To learn more about file uploads, resetting fields, and other options on the client, check out the [Inertia forms documentation](https://inertiajs.com/docs/v3/the-basics/forms). -->
파일 업로드, 필드 초기화 및 기타 클라이언트 옵션에 대해 자세히 알아보려면 [Inertia forms documentation](https://inertiajs.com/docs/v3/the-basics/forms)를 참고하세요.

<a name="validation-errors"></a>
<!-- ### Validation errors -->
### Validation errors

<!-- Validate a form with [`r.Validate`](validation.md). When validation fails, Laravel redirects the visitor back, and the errors arrive in the page's `errors` prop, where Inertia's form helpers read them. Each field has its first message, such as `{"title": "The title field is required."}`. -->
[`r.Validate`](validation.md)로 폼을 검증하세요. 검증에 실패하면 Laravel은 방문자를 이전 페이지로 리다이렉트하고, 오류는 페이지의 `errors` prop으로 전달되며, Inertia의 폼 헬퍼는 여기서 오류를 읽습니다. 각 필드에는 `{"title": "The title field is required."}`와 같이 첫 번째 메시지가 포함됩니다.

<!-- If your form shows every problem with a field at once, such as each rule a new password breaks, set `AllErrors` on `inertia.Middleware`. Each field then has a list of its messages, such as `{"password": ["The password field must be at least 12 characters.", "The password field must contain at least one number."]}`, so type `errors` as lists of strings on the page. -->
새 비밀번호가 위반한 각 규칙처럼 필드의 모든 문제를 폼에 한꺼번에 표시하려면 `inertia.Middleware`에 `AllErrors`를 설정하세요. 그러면 각 필드에 `{"password": ["The password field must be at least 12 characters.", "The password field must contain at least one number."]}`와 같은 메시지 목록이 포함되므로 페이지에서 `errors`의 타입을 문자열 목록으로 지정하세요.

<!-- Sometimes your handler finds an error that the rules didn't catch, such as a name that's already taken. Return [`web.Invalid`](validation.md#adding-errors-after-validation) with the field and its message, and Laravel redirects back with that error in the `errors` prop: -->
이미 사용 중인 이름처럼 규칙이 잡아내지 못한 오류를 핸들러가 발견하는 경우가 있습니다. 필드와 해당 메시지를 담아 [`web.Invalid`](validation.md#adding-errors-after-validation)를 반환하면 Laravel이 `errors` prop에 해당 오류를 포함하여 이전 페이지로 리디렉션합니다:

```go
return web.Invalid("name", "This name is already in use.")
```

<!-- If a page has several forms, you may validate one into a named bag with `r.ValidateIn("login", &form)`. Its errors then arrive under that name, such as `errors.login.email`. A form that sets Inertia's `errorBag` option gets its errors under that name, too. -->
페이지에 폼이 여러 개 있다면 `r.ValidateIn("login", &form)`를 사용하여 폼 하나의 유효성을 검사하고 결과를 이름이 지정된 오류 백에 담을 수 있습니다. 그러면 해당 오류가 `errors.login.email`처럼 그 이름 아래에 전달됩니다. Inertia의 `errorBag` 옵션을 설정한 폼도 해당 이름 아래에서 오류를 받습니다.

<a name="flash-data"></a>
<!-- ### Flash data -->
### Flash data

<!-- After a form saves, you'll often want to tell the visitor that the save worked, such as with a toast or a banner. Flash the message with `inertia.Flash`, which works like [session flash data](session.md#flash-data). The next page receives the message in its `flash` field rather than its props, so the message doesn't come back when the visitor returns to the page through their browser history: -->
폼이 저장된 후에는 토스트나 배너 등으로 저장에 성공했음을 방문자에게 알리고 싶은 경우가 많습니다. [session flash data](session.md#flash-data)처럼 작동하는 `inertia.Flash`로 메시지를 플래시하세요. 다음 페이지는 props 대신 `flash` 필드로 메시지를 받으므로 방문자가 브라우저 방문 기록을 통해 페이지로 돌아와도 메시지가 다시 나타나지 않습니다:

```go
func Store(r *web.Request) *web.Response {
	// Create the user...

	inertia.Flash(r, "toast", "User created!")

	return web.Back()
}
```

<!-- The value may be anything that encodes to JSON. To flash data to the page you're rendering rather than the next one, call `inertia.Flash` before `inertia.Render`. On the page, read the value from `usePage().flash`: -->
값은 JSON으로 인코딩할 수 있는 것이면 무엇이든 가능합니다. 다음 페이지 대신 현재 렌더링하는 페이지에 데이터를 플래시하려면 `inertia.Render` 전에 `inertia.Flash`를 호출하세요. 페이지에서는 `usePage().flash`에서 값을 읽으세요:

```tsx
import { usePage } from '@inertiajs/react';

export default function Layout({ children }: { children: React.ReactNode }) {
    const { flash } = usePage();

    return (
        <main>
            {flash.toast && <div className="toast">{flash.toast}</div>}
            {children}
        </main>
    );
}
```

<a name="redirects"></a>
<!-- ### Redirects -->
### Redirects

<!-- Redirect with [`web.Redirect`](responses.md#redirects), as you would from any handler. After a `PUT`, `PATCH`, or `DELETE` request, `inertia.Middleware` turns a `302` into a `303`, so the browser follows the redirect with a `GET` request. -->
다른 핸들러에서와 마찬가지로 [`web.Redirect`](responses.md#redirects)로 리디렉션하세요. `PUT`, `PATCH` 또는 `DELETE` 요청 후에는 `inertia.Middleware`가 `302`를 `303`으로 바꾸므로 브라우저가 `GET` 요청으로 리디렉션을 따라갑니다.

<!-- An Inertia visit can't follow a redirect to another site, though. To send the visitor to an external URL, such as a payment page, or to force a full page load, return `inertia.Location` from your handler: -->
하지만 Inertia 방문은 다른 사이트로의 리디렉션을 따라갈 수 없습니다. 방문자를 결제 페이지 같은 외부 URL로 보내거나 전체 페이지 로드를 강제하려면 핸들러에서 `inertia.Location`를 반환하세요:

```go
func Billing(r *web.Request) *web.Response {
	return inertia.Location("https://billing.stripe.com/p/session/test_123")
}
```

<!-- A browser doesn't send a URL's fragment to the server, so a redirect loses it. When a visitor follows a link to `/articles/old-slug#install` and your handler redirects to the article's new address, they land at the top of the page. To keep the fragment, call `inertia.PreserveFragment` before you redirect, and the client carries `#install` over to the redirect's URL, `/articles/new-slug#install`: -->
브라우저는 URL의 프래그먼트를 서버로 보내지 않으므로 리디렉션하면 프래그먼트가 사라집니다. 방문자가 `/articles/old-slug#install` 링크를 따라가고 핸들러가 기사의 새 주소로 리디렉션하면 방문자는 페이지 맨 위에 도착합니다. 프래그먼트를 유지하려면 리디렉션하기 전에 `inertia.PreserveFragment`를 호출하세요. 그러면 클라이언트가 `#install`를 리디렉션 URL인 `/articles/new-slug#install`으로 전달합니다:

```go
func OldArticle(r *web.Request) *web.Response {
	inertia.PreserveFragment(r)

	return web.Redirect("/articles/new-slug")
}
```

<!-- Like `inertia.Flash`, `inertia.PreserveFragment` needs a session, so call it only on routes in the `web` middleware group. -->
`inertia.Flash`와 마찬가지로 `inertia.PreserveFragment`에도 세션이 필요하므로, `web` 미들웨어 그룹의 라우트에서만 호출하세요.

<a name="error-pages"></a>
<!-- ## Error pages -->
## Error pages

<!-- When a page fails, or a visitor follows a link to a page that doesn't exist, you want the error page to keep your application's layout. Name a page component in the `ErrorPage` field of `inertia.Middleware`, as new applications do with `ErrorPage: "Error"` in [`bootstrap/app.go`](#the-inertia-middleware). Errors then render as that Inertia page, from `resources/js/pages/Error.tsx`. -->
페이지에 오류가 발생하거나 방문자가 존재하지 않는 페이지로 연결되는 링크를 따라갈 때도 오류 페이지에서 애플리케이션의 레이아웃을 유지하는 것이 좋습니다. 새 애플리케이션에서 [`bootstrap/app.go`](#the-inertia-middleware)에 `ErrorPage: "Error"`를 설정하는 것처럼, `inertia.Middleware`의 `ErrorPage` 필드에 페이지 컴포넌트 이름을 지정하세요. 그러면 오류가 `resources/js/pages/Error.tsx`의 해당 Inertia 페이지로 렌더링됩니다.

<!-- The `Error` component receives `status` and `message` props, along with your shared props. Requests that expect JSON still get JSON, and server errors in [debug mode](errors.md#debug-mode) still show the debug page. -->
`Error` 컴포넌트는 공유 props와 함께 `status` 및 `message` props를 받습니다. JSON을 기대하는 요청에는 여전히 JSON이 반환되며, [debug mode](errors.md#debug-mode)에서 발생하는 서버 오류는 여전히 디버그 페이지를 표시합니다.

<!-- On routes that run `inertia.Middleware`, the error page replaces your [error views](views.md#error-pages). A URL that matches no route doesn't run any route middleware, so new applications end `routes/web.go` with a [fallback route](routing.md#fallback-routes) that returns a `404`. "Not found" pages then render as the error page too: -->
`inertia.Middleware`를 실행하는 라우트에서는 오류 페이지가 [error views](views.md#error-pages)를 대체합니다. 어떤 라우트와도 일치하지 않는 URL은 라우트 미들웨어를 전혀 실행하지 않으므로, 새 애플리케이션은 `routes/web.go`의 끝에 `404`를 반환하는 [fallback route](routing.md#fallback-routes)를 둡니다. 그러면 "찾을 수 없음" 페이지도 오류 페이지로 렌더링됩니다:

```go
route.Fallback(func(*web.Request) *web.Response {
	return web.Abort(http.StatusNotFound)
})
```

<a name="rendering-an-error-as-a-page"></a>
<!-- ### Rendering an error as a page -->
### Rendering an error as a page

<!-- Sometimes one kind of error deserves a page of its own, such as a declined card with a link to update the card. Give the error type a [`Respond` method](errors.md#errors-that-build-their-own-response) that renders the page. Laravel sends the response that `Respond` builds instead of your `Error` component: -->
때로는 카드 업데이트 링크를 포함한 카드 결제 거절 페이지처럼, 특정 종류의 오류에 전용 페이지가 필요할 수 있습니다. 오류 타입에 페이지를 렌더링하는 [`Respond` method](errors.md#errors-that-build-their-own-response)를 추가하세요. Laravel은 `Error` 컴포넌트 대신 `Respond`가 생성하는 응답을 전송합니다:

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
<!-- ### Expired pages -->
### Expired pages

<!-- A request that fails [CSRF protection](csrf.md#how-laravel-protects-your-application) gets a `419 Page Expired` response. Modern browsers on HTTPS pass its origin check, but on plain HTTP, a visitor whose session expires while a form is open gets a `419`. CSRF protection runs before `inertia.Middleware`, so the response is Laravel's error page rather than your `Error` component, and Inertia's client shows it in a modal over the form. -->
[CSRF protection](csrf.md#how-laravel-protects-your-application)를 통과하지 못한 요청은 `419 Page Expired` 응답을 받습니다. HTTPS를 사용하는 최신 브라우저는 해당 출처 검사를 통과하지만, 일반 HTTP에서는 폼이 열린 상태에서 세션이 만료된 방문자가 `419`를 받습니다. CSRF 보호는 `inertia.Middleware`보다 먼저 실행되므로, 응답은 `Error` 컴포넌트가 아닌 Laravel의 오류 페이지가 되며, Inertia 클라이언트는 이를 폼 위에 모달로 표시합니다.

<!-- For a better experience, send the visitor back to the form with a message. Write a function like `finishError` below, and set it as the [`Respond` function](errors.md#adjusting-every-error-response) of the `Errors` option in `bootstrap/app.go`, as in `Errors: web.Errors{Respond: finishError}`: -->
더 나은 사용자 경험을 위해 메시지와 함께 방문자를 폼으로 돌려보내세요. 아래의 `finishError`와 같은 함수를 작성하고, `Errors: web.Errors{Respond: finishError}`처럼 `bootstrap/app.go`에 있는 `Errors` 옵션의 [`Respond` function](errors.md#adjusting-every-error-response)로 설정하세요:

```go
func finishError(r *web.Request, res *web.Response, err error) *web.Response {
	if res.Status == 419 && r.Header.Get("X-Inertia") != "" {
		return web.Back().
			WithStatus(http.StatusSeeOther).
			With("notice", "The page expired. Please try again.")
	}

	return res
}
```

<!-- Keep both the `X-Inertia` check and the `303`: -->
`X-Inertia` 검사와 `303`를 모두 유지하세요:

<!--
- Checking the `X-Inertia` header limits the redirect to Inertia visits. A JSON client still gets the `419` with its message, and a form that another site submits still gets the error page rather than a redirect back to that site.
- The `303` makes the browser follow the redirect with a `GET` request. `inertia.Middleware` turns a `302` into a `303` after a `PUT`, `PATCH`, or `DELETE` request, but CSRF protection runs before `inertia.Middleware` does. With a `302`, the browser would repeat a `PATCH` against the previous page.
-->
- `X-Inertia` 헤더를 확인하면 리디렉션이 Inertia 방문으로 제한됩니다. JSON 클라이언트는 여전히 메시지와 함께 `419`를 받고, 다른 사이트에서 제출한 폼도 해당 사이트로 다시 리디렉션되는 대신 오류 페이지를 받습니다.
- `303`는 브라우저가 `GET` 요청으로 리디렉션을 따르게 합니다. `inertia.Middleware`는 `PUT`, `PATCH` 또는 `DELETE` 요청 후에 `302`를 `303`으로 바꾸지만, CSRF 보호는 `inertia.Middleware`보다 먼저 실행됩니다. `302`을 사용하면 브라우저가 이전 페이지에 대해 `PATCH` 요청을 반복하게 됩니다.

<!-- The message is [session flash data](session.md#flash-data) rather than Inertia flash data, because `inertia.Flash` also needs `inertia.Middleware` to have run. Share the message from your `share` function so the page can show it. Don't name the prop `status` or `message`, because your `Error` component receives the shared props along with its own: -->
이 메시지는 Inertia 플래시 데이터가 아닌 [session flash data](session.md#flash-data)입니다. `inertia.Flash`도 `inertia.Middleware`가 실행된 상태여야 하기 때문입니다. 페이지에서 메시지를 표시할 수 있도록 `share` 함수에서 메시지를 공유하세요. `Error` 컴포넌트는 자체 props와 함께 공유 props도 받으므로, prop 이름을 `status` 또는 `message`로 지정하지 마세요:

```go
func share(r *web.Request) (inertia.Props, error) {
	return inertia.Props{
		// The application's name and user...
		"notice": r.Session().Get("notice"),
	}, nil
}
```

<a name="history-encryption"></a>
<!-- ## History encryption -->
## History encryption

<!-- Inertia keeps each page's props in the browser's history, so the back button can show a page without a request. After a visitor logs out, though, someone pressing the back button could still see the private pages they visited. To prevent that, turn on history encryption in `inertia.Middleware` in `bootstrap/app.go`: -->
Inertia는 각 페이지의 props를 브라우저 방문 기록에 보관하므로, 뒤로 가기 버튼으로 요청 없이 페이지를 표시할 수 있습니다. 하지만 방문자가 로그아웃한 후에도 누군가 뒤로 가기 버튼을 누르면 방문자가 봤던 비공개 페이지를 볼 수 있습니다. 이를 방지하려면 `bootstrap/app.go`의 `inertia.Middleware`에서 방문 기록 암호화를 켜세요:

```go
m.Web.Append(inertia.Middleware{
	Share:          share,
	ErrorPage:      "Error",
	EncryptHistory: true,
})
```

<!-- Then call `inertia.ClearHistory(r)` in the handler that [logs the visitor out](authentication.md#logging-out). The next page tells the client to discard its encryption key, so the back button can no longer restore the encrypted pages. -->
그런 다음 [logs the visitor out](authentication.md#logging-out) 핸들러에서 `inertia.ClearHistory(r)`를 호출하세요. 다음 페이지는 클라이언트에 암호화 키를 폐기하도록 지시하므로, 뒤로 가기 버튼으로 더 이상 암호화된 페이지를 복원할 수 없습니다.

<!-- If you'd rather encrypt only some pages, such as billing pages, leave `EncryptHistory` off and call `inertia.EncryptHistory(r)` in those pages' handlers: -->
청구 페이지처럼 일부 페이지만 암호화하려면 `EncryptHistory`를 꺼 둔 채 해당 페이지의 핸들러에서 `inertia.EncryptHistory(r)`를 호출하세요:

```go
inertia.EncryptHistory(r)

return inertia.Render("Billing/Invoices", inertia.Props{"invoices": invoices})
```

<!-- The client encrypts with the browser's Web Crypto API, which works only on HTTPS sites and `localhost`. -->
클라이언트는 브라우저의 Web Crypto API로 암호화하며, 이 API는 HTTPS 사이트와 `localhost`에서만 작동합니다.

<a name="live-props"></a>
<!-- ## Live props -->
## Live props

<!-- Some pages show values that change while the user looks at them, such as an order's status or an unread notification count. A live prop reloads when the page receives one of its [broadcast events](broadcasting.md). The client reloads the prop with a partial reload, so the page gets whatever your handler returns at that moment. -->
일부 페이지에는 주문 상태나 읽지 않은 알림 수처럼 사용자가 보는 동안 바뀌는 값이 표시됩니다. 라이브 prop은 페이지가 해당 prop의 [broadcast events](broadcasting.md) 중 하나를 수신하면 다시 로드됩니다. 클라이언트는 부분 새로고침으로 prop을 다시 로드하므로, 페이지는 그 시점에 핸들러가 반환하는 값을 받습니다.

<!-- To make a prop live, pass the event to its `Live` method. The prop listens for the event on each channel the event's `BroadcastOn` returns: -->
prop을 라이브로 만들려면 해당 prop의 `Live` 메서드에 이벤트를 전달하세요. prop은 이벤트의 `BroadcastOn`이 반환하는 각 채널에서 해당 이벤트를 수신 대기합니다:

```go
package orders

import (
	"context"
	"fmt"

	"github.com/laravel/go-framework/broadcast"
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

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
		}).Live(OrderUpdated{OrderID: int64(id)}),
	})
}
```

<!-- In your application, `OrderUpdated` would live in your `app/events` package with your other events. `Live` only reads the event's channels and its name, and doesn't broadcast the event. To reload a prop on several events, pass each event to `Live`. Every prop type has the `Live` method, as in `inertia.Defer(fn).Live(event)`, and `inertia.Live(value, event)` makes a plain value live. A prop that merges can't be live. -->
애플리케이션에서 `OrderUpdated`는 다른 이벤트와 함께 `app/events` 패키지에 위치합니다. `Live`는 이벤트의 채널과 이름만 읽으며, 이벤트를 브로드캐스트하지 않습니다. 여러 이벤트에서 prop을 다시 로드하려면 각 이벤트를 `Live`에 전달하세요. 모든 prop 유형에는 `inertia.Defer(fn).Live(event)`에서처럼 `Live` 메서드가 있으며, `inertia.Live(value, event)`는 일반 값을 실시간으로 만듭니다. 병합되는 prop은 실시간으로 만들 수 없습니다.

<a name="set-up-the-client"></a>
<!-- ### Set up the client -->
### Set up the client

<!-- Live props need Inertia's client 3.11 or later, and a transport passed to the `live` option of `createInertiaApp`. First, update the client: -->
실시간 prop을 사용하려면 Inertia 클라이언트 3.11 이상이 필요하며, `createInertiaApp`의 `live` 옵션에 전송 방식을 전달해야 합니다. 먼저 클라이언트를 업데이트하세요:

```shell
npm install @inertiajs/react@^3.11.0 @inertiajs/vite@^3.11.0
```

<!-- For Reverb, [install and configure Echo](broadcasting.md#installing-echo), then pass the `echo()` transport in `resources/js/app.tsx`: -->
Reverb를 사용하는 경우 [install and configure Echo](broadcasting.md#installing-echo)한 다음, `resources/js/app.tsx`에 `echo()` 전송 방식을 전달하세요:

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

<!-- The client subscribes and unsubscribes as the user navigates between pages. Private and presence channels need authorization. To learn more, check out the broadcasting guide's section on [authorizing subscriptions](broadcasting.md#authorizing-subscriptions). -->
클라이언트는 사용자가 페이지 간에 이동할 때 구독하거나 구독을 해제합니다. 비공개 채널과 프레즌스 채널에는 권한 부여가 필요합니다. 자세한 내용은 브로드캐스팅 가이드의 [authorizing subscriptions](broadcasting.md#authorizing-subscriptions) 섹션을 확인하세요.

<a name="listen-on-one-channel"></a>
<!-- ### Listen on one channel -->
### Listen on one channel

<!-- A live prop listens on every channel that its event broadcasts on. If `OrderUpdated` broadcasts on both `orders.42` and `orders`, the prop reloads when any order changes. To listen on one channel, pass the channel and the event to `LiveOn`. The event's zero value is enough, because `LiveOn` only reads the event's name: -->
실시간 prop은 해당 이벤트가 브로드캐스트되는 모든 채널을 수신합니다. `OrderUpdated`가 `orders.42`과 `orders` 모두에 브로드캐스트하면, 어떤 주문이든 변경될 때마다 prop이 다시 로드됩니다. 하나의 채널만 수신하려면 채널과 이벤트를 `LiveOn`에 전달하세요. `LiveOn`는 이벤트의 이름만 읽으므로 이벤트의 제로 값이면 충분합니다:

```go
"orders": inertia.Defer(model.Query[models.Order]().Latest("id").Get).
	LiveOn(broadcast.Private("orders"), events.OrderUpdated{}),
```

<a name="throttle-reloads"></a>
<!-- ### Throttle reloads -->
### Throttle reloads

<!-- By default, the client reloads each live prop at most once a second. To change the interval for one prop, pass a length of time to `Throttle`. The client then reloads the prop once for all the events it receives in that time: -->
기본적으로 클라이언트는 각 실시간 prop을 초당 최대 한 번 다시 로드합니다. 특정 prop의 간격을 변경하려면 `Throttle`에 시간 길이를 전달하세요. 그러면 클라이언트는 해당 시간 동안 수신한 모든 이벤트에 대해 prop을 한 번만 다시 로드합니다:

```go
"orders": inertia.Defer(model.Query[models.Order]().Latest("id").Get).
	LiveOn(broadcast.Private("orders"), events.OrderUpdated{}).
	Throttle(5 * time.Second),
```

<a name="broadcast-new-values"></a>
<!-- ### Broadcast new values -->
### Broadcast new values

<!-- By default, every page that listens for an event asks your server for the new value, so a dashboard open in a thousand tabs turns one event into a thousand requests. To avoid those requests, send the new values with the event. Give the event a `BroadcastProps` method that returns the new values by prop name: -->
기본적으로 이벤트를 수신하는 모든 페이지는 서버에 새 값을 요청하므로, 천 개의 탭에 열린 대시보드에서는 하나의 이벤트가 천 개의 요청으로 이어집니다. 이러한 요청을 방지하려면 이벤트와 함께 새 값을 보내세요. 이벤트에 prop 이름별로 새 값을 반환하는 `BroadcastProps` 메서드를 추가하세요:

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

<!-- The client writes each value into the page without a request, and replaces the prop's whole value. Key each value by the live prop's path, such as `order`, or `order.status` for a live prop nested under `order`. If the event carries no value for a listening prop, that prop reloads as usual. To learn more about the event's payload, check out the broadcasting guide's section on [Inertia live props](broadcasting.md#inertia-live-props). -->
클라이언트는 요청 없이 각 값을 페이지에 반영하며, prop의 전체 값을 교체합니다. 각 값의 키로 `order`와 같은 실시간 prop의 경로를 사용하거나, `order` 아래에 중첩된 실시간 prop에는 `order.status`을 사용하세요. 이벤트에 수신 중인 prop의 값이 없으면 해당 prop은 평소처럼 다시 로드됩니다. 이벤트의 페이로드에 대한 자세한 내용은 브로드캐스팅 가이드의 [Inertia live props](broadcasting.md#inertia-live-props) 섹션을 확인하세요.

<!-- Inertia's client sends the page's socket ID with each of its requests. So when your handler broadcasts the event with [`broadcast.ToOthers`](broadcasting.md#only-to-others), the page that made the change doesn't reload. -->
Inertia 클라이언트는 요청마다 페이지의 소켓 ID를 전송합니다. 따라서 핸들러에서 [`broadcast.ToOthers`](broadcasting.md#only-to-others)으로 이벤트를 브로드캐스트하면 변경을 수행한 페이지는 다시 로드되지 않습니다.

<!--
> [!WARNING]
> Every subscriber to a channel receives the same values. Broadcast only values that every subscriber may see, and let values that depend on the user reload with a request.
-->
> [!WARNING]
> 채널의 모든 구독자는 동일한 값을 받습니다. 모든 구독자가 볼 수 있는 값만 브로드캐스트하고, 사용자에 따라 달라지는 값은 요청을 통해 다시 로드되도록 하세요.

<a name="asset-versioning"></a>
<!-- ## Asset versioning -->
## Asset versioning

<!-- When you deploy new assets, visitors who already have your application open are still running the old JavaScript. Inertia notices the new asset version on their next visit and reloads the page, so they pick up the new assets. By default, the asset version is a hash of your Vite build's manifest, so each build gets a new version, and most applications don't need to change it. -->
새 에셋을 배포해도 이미 애플리케이션을 열어 둔 방문자는 여전히 이전 JavaScript를 실행하고 있습니다. Inertia는 다음 방문 시 새 에셋 버전을 감지하고 페이지를 다시 로드하여 새 에셋을 받도록 합니다. 기본적으로 에셋 버전은 Vite 빌드 매니페스트의 해시이므로 빌드마다 새 버전이 생성되며, 대부분의 애플리케이션에서는 이를 변경할 필요가 없습니다.

<!-- If you'd like to use a version of your own, such as your release's Git commit, return it from the `Version` function of `inertia.Middleware`: -->
릴리스의 Git 커밋과 같은 자체 버전을 사용하려면 `inertia.Middleware`의 `Version` 함수에서 해당 버전을 반환하세요:

```go
m.Web.Append(inertia.Middleware{
	Share:     share,
	ErrorPage: "Error",
	Version:   func(r *web.Request) string { return os.Getenv("RELEASE") },
})
```

<a name="server-side-rendering"></a>
<!-- ## Server-side rendering -->
## Server-side rendering

<!-- Without server-side rendering, a first visit gets an empty page until the browser has downloaded and run your JavaScript. Server-side rendering (SSR) renders the first visit on the server, so browsers and search engines receive the complete HTML. SSR is off by default. To turn it on, set `INERTIA_SSR` in your `.env` file: -->
서버 사이드 렌더링을 사용하지 않으면 첫 방문 시 브라우저가 JavaScript를 다운로드하고 실행할 때까지 빈 페이지가 표시됩니다. 서버 사이드 렌더링(SSR)은 첫 방문 시 서버에서 렌더링하므로 브라우저와 검색 엔진이 완성된 HTML을 받습니다. SSR은 기본적으로 꺼져 있습니다. 활성화하려면 `.env` 파일에 `INERTIA_SSR`을 설정하세요:

```ini
INERTIA_SSR=true
```

<!-- While `npm run dev` runs, Vite renders your pages. In production, build the SSR bundle with `npm run build:ssr`, and run the SSR server alongside your application with `node bootstrap/ssr/app.js`. Laravel sends each page to the SSR server at `http://127.0.0.1:13714`. If your SSR server runs elsewhere, set `INERTIA_SSR_URL` to its address. -->
`npm run dev`이 실행되는 동안 Vite가 페이지를 렌더링합니다. 프로덕션에서는 `npm run build:ssr`으로 SSR 번들을 빌드하고, `node bootstrap/ssr/app.js`로 애플리케이션과 함께 SSR 서버를 실행하세요. Laravel은 각 페이지를 `http://127.0.0.1:13714`에 있는 SSR 서버로 보냅니다. SSR 서버가 다른 곳에서 실행된다면 `INERTIA_SSR_URL`를 해당 주소로 설정하세요.

<!-- If the SSR server is down or fails to render a page, Laravel logs the failure and the page renders in the browser instead. -->
SSR 서버가 중단되거나 페이지 렌더링에 실패하면 Laravel은 실패를 로그에 기록하고, 대신 브라우저에서 페이지를 렌더링합니다.

<!-- Some pages can't render on the server, such as a map that reads the browser's `window` as it renders. To render one page in the browser alone, call `inertia.WithoutSSR(r)` in its handler: -->
렌더링할 때 브라우저의 `window`를 읽는 지도처럼 서버에서 렌더링할 수 없는 페이지도 있습니다. 특정 페이지를 브라우저에서만 렌더링하려면 해당 핸들러에서 `inertia.WithoutSSR(r)`을 호출하세요:

```go
func Map(r *web.Request) *web.Response {
	inertia.WithoutSSR(r)

	return inertia.Render("Stores/Map", inertia.Props{})
}
```

<!--
> [!NOTE]
> If you deploy to [Laravel Cloud](https://laravel.com/cloud), Cloud can build and run your SSR server for you.
-->
> [!NOTE]
> [Laravel Cloud](https://laravel.com/cloud)에 배포하면 Cloud가 SSR 서버를 빌드하고 실행해 줄 수 있습니다.

<a name="testing-pages"></a>
<!-- ## Testing pages -->
## Testing pages

<!-- In your [HTTP tests](testing.md), use `AssertInertia` to check which page a response rendered, and `AssertProp` to check its props: -->
[HTTP tests](testing.md)에서 `AssertInertia`을 사용하여 응답이 어떤 페이지를 렌더링했는지 확인하고, `AssertProp`을 사용하여 해당 페이지의 props를 확인하세요:

```go
package feature_test

import (
	"fmt"
	"testing"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestTheUserPageShowsTheUser(t *testing.T) {
	client := tests.New(t)

	user := client.Create(factories.User, func(u *models.User) { u.Name = "Taylor" })

	client.Get(fmt.Sprintf("/users/%d", user.ID)).
		AssertOK().
		AssertInertia("Users/Show").
		AssertProp("user.name", "Taylor").
		AssertPropMissing("user.password")
}
```

<!-- Prop paths use "dot" notation, such as `user.name` or `users.0.name`. `AssertProp` compares the prop with the JSON that your expected value encodes to, so you may pass a struct, a map, or a slice. `AssertInertia` also checks that the component has a file in `resources/js/pages`, such as `Users/Show.tsx`, so a misspelled component name fails the test. -->
prop 경로는 `user.name` 또는 `users.0.name`과 같은 "점" 표기법을 사용합니다. `AssertProp`는 prop을 기댓값이 인코딩된 JSON과 비교하므로 구조체, 맵 또는 슬라이스를 전달할 수 있습니다. `AssertInertia`는 컴포넌트에 `Users/Show.tsx`와 같은 파일이 `resources/js/pages`에 있는지도 확인하므로 컴포넌트 이름에 오타가 있으면 테스트가 실패합니다.

<!-- These are the assertions you'll use most: -->
가장 자주 사용할 어설션은 다음과 같습니다:

<!--
| Assertion | What it checks |
| --- | --- |
| `AssertInertia(component)` | The page's component. |
| `AssertProp(path, want)` | A prop's value. |
| `AssertPropMissing(path)` | That the page doesn't have the prop. |
| `AssertDeferred(props...)` | That the page loads each prop after it renders. |
| `AssertFlash(path, want)` | The page's [flash data](#flash-data), such as `AssertFlash("toast", "User created!")`. |
| `AssertInertiaMatches(check)` | The props, with the [fluent JSON assertions](testing.md#fluent-json-assertions). |
| `AssertTitle(text)`, `AssertMeta(name, content)` | The page's [head metadata](head.md#testing-the-head). |
-->
| 검증 구문 | 검증 대상 |
| --- | --- |
| `AssertInertia(component)` | 페이지의 컴포넌트. |
| `AssertProp(path, want)` | prop의 값. |
| `AssertPropMissing(path)` | 페이지에 해당 prop이 없는지 확인합니다. |
| `AssertDeferred(props...)` | 페이지가 렌더링된 후 각 prop을 로드하는지 확인합니다. |
| `AssertFlash(path, want)` | `AssertFlash("toast", "User created!")`와 같은 페이지의 [flash data](#flash-data). |
| `AssertInertiaMatches(check)` | [fluent JSON assertions](testing.md#fluent-json-assertions)가 포함된 props. |
| `AssertTitle(text)`, `AssertMeta(name, content)` | 페이지의 [head metadata](head.md#testing-the-head). |

<!-- Sometimes a test needs a prop's value for its next step, such as an invite link to follow. Decode the prop into a variable with `Prop`, which takes a pointer as `json.Unmarshal` does: -->
테스트에서 다음 단계에 사용할 prop 값이 필요할 때가 있습니다. 예를 들어 이동할 초대 링크가 필요할 수 있습니다. `Prop`를 사용하여 prop을 변수로 디코딩하세요. 이 메서드는 `json.Unmarshal`처럼 포인터를 받습니다:

```go
var link string
client.Get("/events/7").AssertOK().Prop("inviteLink", &link)

client.Get(link).AssertOK()
```

<!-- `Flash` decodes the page's [flash data](#flash-data) into a variable, as `Prop` does for props. You'll use it for a value that the page shows only once, such as a new API token: -->
`Flash`는 페이지의 [flash data](#flash-data)을 변수로 디코딩하며, 이는 `Prop`가 prop에 대해 수행하는 작업과 같습니다. 새 API 토큰처럼 페이지에서 한 번만 표시하는 값에 사용합니다:

```go
var token string
client.Post("/profile/token", nil).Flash("token", &token)

client.WithHeader("Authorization", "Bearer "+token).GetJSON("/api/me").AssertOK()
```

<!-- A test can also catch a field you didn't mean to send, such as a user's email address on a public list. `AssertInertiaMatches` runs the [fluent JSON assertions](testing.md#fluent-json-assertions) on the props. Inside `Scope`, `First`, and `Each`, your function must check every key of the scoped prop, or call `Etc` to allow the rest: -->
테스트는 공개 목록에 포함된 사용자의 이메일 주소처럼 의도치 않게 전송한 필드도 잡아낼 수 있습니다. `AssertInertiaMatches`는 prop에 대해 [fluent JSON assertions](testing.md#fluent-json-assertions)을 실행합니다. `Scope`, `First`, `Each` 안에서는 함수가 해당 범위의 prop에 있는 모든 키를 검사하거나, `Etc`를 호출하여 나머지 키를 허용해야 합니다:

```go
client.Get("/users").AssertInertia("Users/Index").AssertInertiaMatches(func(props *webtest.JSON) {
	props.Count("users", 3).
		First("users", func(user *webtest.JSON) { user.Equals("name", "Taylor").Missing("password").Etc() })
})
```

<!-- At the top level, you may leave props unchecked, such as `errors` and the props that every page shares. -->
최상위 수준에서는 `errors` 및 모든 페이지가 공유하는 prop과 같은 prop을 검사하지 않아도 됩니다.

<a name="testing-partial-reloads"></a>
<!-- ### Testing partial reloads -->
### Testing partial reloads

<!-- To test the props that a [partial reload](#lazy-deferred-and-other-props) receives, reload the page you asserted on. `ReloadOnly` asks for only the given props, as `router.reload({ only: [...] })` does in the browser. `ReloadExcept` asks for every prop except the given ones, and `Reload` reloads the whole page. Each reload sends the test client's cookies and logged-in user, and returns the reloaded page's response: -->
[partial reload](#lazy-deferred-and-other-props)가 받는 prop을 테스트하려면 어설션을 수행한 페이지를 다시 로드하세요. `ReloadOnly`는 브라우저의 `router.reload({ only: [...] })`처럼 지정된 prop만 요청합니다. `ReloadExcept`는 지정된 prop을 제외한 모든 prop을 요청하고, `Reload`는 전체 페이지를 다시 로드합니다. 각 다시 로드 요청은 테스트 클라이언트의 쿠키와 로그인한 사용자를 전송하고, 다시 로드된 페이지의 응답을 반환합니다:

```go
page := client.Get("/dashboard").AssertPropMissing("stats")

page.ReloadOnly("stats").AssertProp("stats.visits", 120)

page.ReloadExcept("stats").AssertProp("user.name", "Taylor").AssertPropMissing("stats")
```

<!-- To load a page's [deferred props](#lazy-deferred-and-other-props) as the browser does after the first render, call `LoadDeferredProps`. To load only the props in some groups, call `LoadDeferredGroups` with the groups' names: -->
브라우저가 첫 렌더링 후에 하는 것처럼 페이지의 [deferred props](#lazy-deferred-and-other-props)을 로드하려면 `LoadDeferredProps`를 호출하세요. 일부 그룹의 prop만 로드하려면 그룹 이름을 전달하여 `LoadDeferredGroups`를 호출하세요:

```go
page := client.Get("/dashboard").AssertDeferred("stats").AssertPropMissing("stats")

page.LoadDeferredProps().AssertProp("stats.visits", 120)

page.LoadDeferredGroups("sidebar").AssertProp("teams.0.name", "Laravel")
```
