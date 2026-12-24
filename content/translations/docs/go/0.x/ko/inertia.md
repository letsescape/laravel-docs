<!-- # Inertia -->
# Inertia

<!--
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
-->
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
<!-- ## Introduction -->
## Introduction

<!-- Building a single-page application usually means maintaining two separate applications: a JSON API on the server and a frontend client that manages routing and data fetching. [Inertia](https://laravel.com/inertia) lets you skip the API. You define routes and handlers as you would for server-rendered [views](views.md), and each handler renders a React, Vue, or Svelte page component with the props it needs. -->
단일 페이지 애플리케이션을 구축하려면 일반적으로 서버의 JSON API와 라우팅 및 데이터 페칭을 관리하는 프론트엔드 클라이언트라는 두 개의 별도 애플리케이션을 유지 관리해야 합니다. [Inertia](https://laravel.com/inertia)를 사용하면 API를 생략할 수 있습니다. 서버에서 렌더링하는 [views](views.md)에서와 같이 라우트와 핸들러를 정의하면, 각 핸들러가 필요한 props와 함께 React, Vue 또는 Svelte 페이지 컴포넌트를 렌더링합니다.

<!-- For example, a handler in `handlers/posts/posts.go` loads a post and passes it to the `Posts/Show` component: -->
예를 들어 `handlers/posts/posts.go`의 핸들러가 게시물을 불러와 `Posts/Show` 컴포넌트로 전달합니다.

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

<!-- Your React component in `resources/js/pages/Posts/Show.tsx` receives `post` directly as a prop: -->
`resources/js/pages/Posts/Show.tsx`의 React 컴포넌트는 `post`를 prop으로 직접 받습니다.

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

<!-- Inertia support is built into Laravel, in the `inertia` package. [New applications](installation.md) come set up with React, TypeScript, Tailwind, and [Vite](vite.md), and add the Inertia middleware for you, so you can start [rendering pages](#rendering-pages) right away. -->
Laravel은 `inertia` 패키지에 Inertia 지원을 내장하고 있습니다. [New applications](installation.md)에는 React, TypeScript, Tailwind, [Vite](vite.md)가 설정되어 있고 Inertia 미들웨어도 추가되므로 곧바로 [rendering pages](#rendering-pages)를 시작할 수 있습니다.

<!--
> [!NOTE]
> This guide covers how Inertia integrates with Laravel and its most common features. For complete details on client-side features such as persistent layouts, manual visits, scroll management, and Vue or Svelte adapters, check out the [Inertia documentation](https://laravel.com/inertia/docs).
-->
> [!NOTE]
> 이 가이드는 Inertia가 Laravel과 통합되는 방식과 가장 일반적인 기능을 다룹니다. 지속 레이아웃, 수동 방문, 스크롤 관리, Vue 또는 Svelte 어댑터와 같은 클라이언트 측 기능에 관한 자세한 내용은 [Inertia documentation](https://laravel.com/inertia/docs)를 참고하세요.

<a name="the-inertia-middleware"></a>
<!-- ## The Inertia middleware -->
## The Inertia middleware

<!-- You configure Inertia with the fields of `inertia.Middleware`, which new applications append to the `web` [middleware group](middleware.md) in `bootstrap/app.go`, after the [authentication](authentication.md) middleware. Every field is optional, so you only set what you need. By default, new applications share the application's name and the session's `status` value with every page, and render errors using the `Error` page component: -->
Inertia는 `inertia.Middleware`의 필드로 설정합니다. 새 애플리케이션은 `bootstrap/app.go`의 `web` [middleware group](middleware.md)에서 [authentication](authentication.md) 미들웨어 뒤에 이를 추가합니다. 모든 필드는 선택 사항이므로 필요한 것만 설정하면 됩니다. 기본적으로 새 애플리케이션은 애플리케이션 이름과 세션의 `status` 값을 모든 페이지에 공유하고, `Error` 페이지 컴포넌트로 오류를 렌더링합니다.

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

<!-- The other fields of `inertia.Middleware` customize the [root view](#using-another-root-view) and [asset version](#asset-versioning), and turn on [history encryption](#history-encryption) for every page. `AllErrors` sends [every validation message](#validation-errors) of a field rather than only the first. If your `createInertiaApp` call mounts the page in an element other than `app`, set `RootID` to the same `id`. -->
`inertia.Middleware`의 다른 필드는 [root view](#using-another-root-view) 및 [asset version](#asset-versioning)을 사용자 지정하고 모든 페이지에서 [history encryption](#history-encryption)을 활성화합니다. `AllErrors`는 필드의 첫 번째 메시지만 보내는 대신 [every validation message](#validation-errors)을 보냅니다. `createInertiaApp` 호출이 `app` 이외의 요소에 페이지를 마운트하는 경우, `RootID`를 동일한 `id`로 설정하세요.

<!-- Inertia works only on routes that run `inertia.Middleware`. Calling `inertia.Render` on a route outside the `web` group (for example, a route in `routes/api.go`) returns a server error. -->
Inertia는 `inertia.Middleware`를 실행하는 라우트에서만 작동합니다. `web` 그룹 외부의 라우트(예: `routes/api.go`의 라우트)에서 `inertia.Render`를 호출하면 서버 오류가 반환됩니다.

<a name="the-root-view"></a>
<!-- ## The root view -->
## The root view

<!-- A user's first visit to your application receives a full HTML document called the root view, which bootstraps your frontend and mounts the page. Subsequent visits fetch only the next page's JSON data. By default, the root view is `resources/views/app.html`: -->
첫 방문에는 프런트엔드를 초기화하고 페이지를 마운트하는 루트 뷰라는 전체 HTML 문서를 받습니다. 이후에는 다음 페이지의 JSON 데이터만 가져옵니다. 기본 루트 뷰는 `resources/views/app.html`입니다.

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

<!-- The root view's data is an `inertia.Root`, which holds these fields: -->
루트 뷰의 데이터는 다음 필드를 포함하는 `inertia.Root`입니다:

<!--
| In the root view | What it renders |
| --- | --- |
| `{{.Body}}` | The root element where Inertia mounts the page. |
| `{{.Head}}` | The page's [head metadata](head.md#in-inertia-pages), followed by any other head tags that [server-side rendering](#server-side-rendering) returns. |
| `{{.Component}}` | The page component's name (for example, `Users/Show`). |
| `{{.Props}}`, `{{.URL}}`, `{{.Version}}` | The page's props, URL, and [asset version](#asset-versioning). |
| `{{.Data}}` | The data your handler passed with `inertia.ViewData`, as shown below. |
-->
| 루트 뷰에서 | 렌더링하는 내용 |
| --- | --- |
| `{{.Body}}` | Inertia가 페이지를 마운트하는 루트 요소입니다. |
| `{{.Head}}` | 페이지의 [head metadata](head.md#in-inertia-pages) 뒤에 [server-side rendering](#server-side-rendering)가 반환하는 다른 모든 head 태그가 이어집니다. |
| `{{.Component}}` | 페이지 컴포넌트의 이름(예: `Users/Show`). |
| `{{.Props}}`, `{{.URL}}`, `{{.Version}}` | 페이지의 props, URL 및 [asset version](#asset-versioning). |
| `{{.Data}}` | 아래에 표시된 것처럼 핸들러가 `inertia.ViewData`로 전달한 데이터입니다. |

<!-- The root view is a standard [view](views.md), so it may call any of [Laravel's helpers](templates.md#laravels-helpers) (like `vite`) and use a layout. Sometimes the root view needs a value that the page component doesn't, like a class on the `<html>` element for a dark theme. To pass data only to the root view for a single response without sending it as an Inertia prop, call `inertia.ViewData` before you render: -->
루트 뷰는 표준 [view](views.md)이므로 [Laravel's helpers](templates.md#laravels-helpers)(예: `vite`)을 호출하고 레이아웃을 사용할 수 있습니다. 때로는 다크 테마를 위한 `<html>` 요소의 클래스처럼 페이지 컴포넌트에는 필요하지 않은 값이 루트 뷰에 필요할 수 있습니다. 단일 응답에서 데이터를 Inertia prop으로 보내지 않고 루트 뷰에만 전달하려면 렌더링 전에 `inertia.ViewData`를 호출하세요:

```go
func Dashboard(r *web.Request) *web.Response {
	inertia.ViewData(r, "theme", "dark")

	return inertia.Render("Dashboard")
}
```

<!-- The root view reads the value from `.Data`, as in `<html lang="en" class="{{.Data.theme}}">`. An Inertia visit receives the page as JSON without the root view, so only a full page load uses `.Data`. -->
루트 뷰는 `<html lang="en" class="{{.Data.theme}}">`처럼 `.Data`에서 값을 읽습니다. Inertia 방문은 루트 뷰 없이 페이지를 JSON으로 받으므로 `.Data`는 전체 페이지 로드에서만 사용됩니다.

<!-- Outside [debug mode](errors.md#debug-mode), Laravel reads your Vite build once on startup, so restart your application after rebuilding your frontend assets. -->
[debug mode](errors.md#debug-mode)가 아니면 Laravel은 시작할 때 Vite 빌드를 한 번 읽습니다. 따라서 프런트엔드 애셋을 다시 빌드한 뒤에는 애플리케이션을 재시작하세요.

<a name="using-another-root-view"></a>
<!-- ### Using another root view -->
### Using another root view

<!-- To render a different template as your root view, set the `RootView` field of `inertia.Middleware` to the view's name: -->
다른 템플릿을 루트 뷰로 렌더링하려면 `inertia.Middleware`의 `RootView` 필드를 해당 뷰 이름으로 설정하세요.

```go
m.Web.Append(inertia.Middleware{
	RootView:  "layouts.inertia",
	Share:     share,
	ErrorPage: "Error",
})
```

<a name="rendering-pages"></a>
<!-- ## Rendering pages -->
## Rendering pages

<!-- To render an Inertia page from a handler, return `inertia.Render` with the page component's name and its props: -->
핸들러에서 Inertia 페이지를 렌더링하려면 페이지 컴포넌트 이름과 props를 전달한 `inertia.Render`를 반환하세요.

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

<!-- Page components live in `resources/js/pages`, so `Users/Show` renders `resources/js/pages/Users/Show.tsx`. -->
페이지 컴포넌트는 `resources/js/pages`에 있으므로 `Users/Show`는 `resources/js/pages/Users/Show.tsx`를 렌더링합니다.

<!-- If a page needs no props beyond your [shared data](#shared-data), you may omit the props argument: -->
페이지에 [shared data](#shared-data) 외의 props가 필요 없다면 props 인수를 생략할 수 있습니다.

```go
return inertia.Render("Dashboard")
```

<!-- For pages whose props you want to type-check at compile time, define a struct with `json` tags and a `Component() string` method (satisfying `inertia.Page`), then return `inertia.RenderPage`. Struct fields may hold plain values or `*inertia.Prop` wrappers such as [`inertia.Defer`](#deferred-props), [`inertia.Lazy`](#lazy-deferred-and-other-props), or [`inertia.Optional`](#load-when-visible): -->
컴파일 시점에 페이지 props의 타입을 확인하려면 `json` 태그와 `Component() string` 메서드를 가진 구조체를 정의하여 `inertia.Page`를 충족한 다음, `inertia.RenderPage`를 반환하세요. 구조체 필드는 일반 값이나 [`inertia.Defer`](#deferred-props), [`inertia.Lazy`](#lazy-deferred-and-other-props), [`inertia.Optional`](#load-when-visible) 같은 `*inertia.Prop` 래퍼를 담을 수 있습니다.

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

<!-- If a page needs no handler logic at all, register it directly in `routes/web.go` with [`route.Inertia`](routing.md#view-and-inertia-routes), giving it the URI and the component's name: -->
핸들러 로직이 전혀 필요 없는 페이지는 `routes/web.go`에서 [`route.Inertia`](routing.md#view-and-inertia-routes)에 URI와 컴포넌트 이름을 지정하여 직접 등록하세요.

```go
route.Inertia("/about", "About")
```

<a name="props"></a>
<!-- ### Props -->
### Props

<!-- `inertia.Props` is a map from each prop's name to its value, and a value may be anything that encodes to JSON, including a model. To set a nested prop, write its key with dots, so `"auth.permissions"` becomes `permissions` inside `auth`: -->
`inertia.Props`는 각 prop의 이름을 값에 매핑하는 맵이며, 값은 모델을 포함하여 JSON으로 인코딩할 수 있는 무엇이든 가능합니다. 중첩된 prop을 설정하려면 키에 점을 사용하세요. 그러면 `"auth.permissions"`이 `auth` 안에서 `permissions`가 됩니다:

```go
return inertia.Render("Users/Show", inertia.Props{
	"user":             user,
	"canEdit":          true,
	"auth.permissions": []string{"users.edit"},
})
```

<!-- Keys keep the exact casing you write, and they're the names your components read, so name props the way your frontend expects, which is usually camelCase. -->
키는 작성한 대소문자를 그대로 유지하며 컴포넌트가 읽는 이름이 됩니다. 따라서 일반적으로 camelCase처럼 프런트엔드가 예상하는 방식으로 prop 이름을 지정하세요.

<!-- To include a prop only sometimes, add it to the map in an `if` before you render: -->
특정 조건에서만 prop을 포함하려면 렌더링 전에 `if` 안에서 맵에 추가하세요.

```go
props := inertia.Props{"user": user}
if user.EmailVerifiedAt == nil {
	props["verificationNotice"] = "Please verify your email address."
}

return inertia.Render("Users/Show", props)
```

<!-- A prop you don't add is omitted completely rather than sent as `null`, unlike a nil pointer, which the page receives as `null`. -->
추가하지 않은 prop은 `null`로 전송되지 않고 완전히 생략됩니다. 반면 nil 포인터는 페이지에서 `null`로 받습니다.

<!-- Every prop is sent to the browser and visible to anyone inspecting the page. Send only what the page needs, and leave a struct's private fields out of its JSON with `json:"-"`, as the `User` model in new applications does for its password and remember token. -->
모든 prop은 브라우저로 전송되며 페이지를 검사하는 누구나 볼 수 있습니다. 페이지에 필요한 것만 보내고, 새 애플리케이션의 `User` 모델이 비밀번호와 로그인 유지 토큰에 대해 하는 것처럼 `json:"-"`을 사용하여 구조체의 비공개 필드를 JSON에서 제외하세요.

<!-- JavaScript holds integers exactly only up to `9007199254740991`, so the browser rounds a larger one (like a 64-bit ID from another system), and a link built from it would point at the wrong record. If your props hold such integers, set `PreserveBigIntegers: true` on `inertia.Middleware`, or call `inertia.PreserveBigIntegers(r)` in a single page's handler. If `PreserveBigIntegers` is enabled globally, call `inertia.PreserveBigIntegers(r, false)` to turn it off for a specific page. Inertia's client then receives each of those integers as a [`BigInt`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt), so type the prop as `bigint` in your component. -->
JavaScript는 `9007199254740991`까지만 정수를 정확하게 저장하므로, 브라우저는 이보다 큰 정수(예: 다른 시스템의 64비트 ID)를 반올림하며 이 값으로 만든 링크는 잘못된 레코드를 가리키게 됩니다. prop에 이러한 정수가 포함되어 있다면 `inertia.Middleware`에 `PreserveBigIntegers: true`를 설정하거나 단일 페이지의 핸들러에서 `inertia.PreserveBigIntegers(r)`를 호출하세요. `PreserveBigIntegers`가 전역으로 활성화되어 있다면 `inertia.PreserveBigIntegers(r, false)`를 호출하여 특정 페이지에서 비활성화하세요. 그러면 Inertia 클라이언트는 이러한 정수를 각각 [`BigInt`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt)으로 받으므로, 컴포넌트에서 해당 prop의 타입을 `bigint`으로 지정하세요.

<a name="deferred-props"></a>
<!-- ### Deferred props -->
### Deferred props

<!-- When a page includes expensive data that shouldn't delay the initial page render (for example, a user's posts or dashboard analytics), wrap it in `inertia.Defer`. Inertia omits the prop from the first response and fetches it automatically in a background request right after the page mounts: -->
페이지에 초기 페이지 렌더링을 지연시켜서는 안 되는, 처리 비용이 큰 데이터(예: 사용자의 게시물이나 대시보드 분석 데이터)가 포함되어 있다면 `inertia.Defer`로 감싸세요. Inertia는 첫 응답에서 해당 prop을 생략하고 페이지가 마운트된 직후 백그라운드 요청으로 자동으로 가져옵니다:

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

<!-- A prop function takes a `context.Context` and returns a value and an error, so you may pass a query's `Get` method as it is. For other work, pass a function literal: `inertia.Defer(func(ctx context.Context) (int, error) { ... })`. Laravel runs prop functions after your handler returns, when the page renders, and passes them the request's context. -->
prop 함수는 `context.Context`를 받아 값과 오류를 반환하므로 쿼리의 `Get` 메서드를 그대로 전달할 수 있습니다. 다른 작업에는 함수 리터럴을 전달하세요: `inertia.Defer(func(ctx context.Context) (int, error) { ... })`. Laravel은 핸들러가 반환된 후 페이지가 렌더링될 때 prop 함수를 실행하고 요청의 컨텍스트를 전달합니다.

<!-- On the frontend, wrap the deferred content in Inertia's `<Deferred>` component and pass a `fallback` element to display while the prop is loading: -->
프런트엔드에서는 지연된 콘텐츠를 Inertia의 `<Deferred>` 컴포넌트로 감싸고 prop이 로딩되는 동안 표시할 `fallback` 요소를 전달하세요:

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

<!-- By default, all deferred props on a page are fetched together in a single follow-up request. To fetch slower props in a separate parallel request, pass a group name as the second argument to `inertia.Defer`. If a prop function returns an error, the page fails as if your handler had passed the error to `web.Fail`. You may chain `.Rescue()` so a failing prop is reported and left out, and the other props in the request still load: -->
기본적으로 페이지의 모든 지연 props는 하나의 후속 요청에서 함께 가져옵니다. 느린 props를 별도의 병렬 요청으로 가져오려면 `inertia.Defer`의 두 번째 인수로 그룹 이름을 전달하세요. prop 함수가 오류를 반환하면 핸들러가 `web.Fail`에 오류를 전달한 것처럼 페이지가 실패합니다. `.Rescue()`를 연결하면 실패한 prop은 오류를 보고하고 제외하며, 요청의 다른 props는 계속 로드할 수 있습니다.

```go
"posts": inertia.Defer(posts.Get, "posts").Rescue(),
```

<a name="load-when-visible"></a>
<!-- ### Load when visible -->
### Load when visible

<!-- Sometimes a section further down the page (like comments or related items) doesn't need to be loaded unless the user actually scrolls to it. Pair `inertia.Optional` on the server with Inertia's `<WhenVisible>` component on the frontend: -->
때로는 페이지 아래쪽의 섹션(예: 댓글이나 관련 항목)을 사용자가 실제로 그 위치까지 스크롤하지 않는 한 로드할 필요가 없습니다. 서버의 `inertia.Optional`를 프런트엔드의 Inertia `<WhenVisible>` 컴포넌트와 함께 사용하세요:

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

<!-- On the frontend, `<WhenVisible>` watches the element with an `IntersectionObserver` and requests the `comments` prop in a partial reload once it enters the viewport: -->
프런트엔드에서는 `<WhenVisible>`이 `IntersectionObserver`로 요소를 관찰하다가 뷰포트에 들어오면 부분 다시 로드로 `comments` prop을 요청합니다.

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

<!-- You may pass a pixel `buffer` prop (`buffer={500}`) to start loading the data before the user scrolls all the way to the element. -->
픽셀 단위의 `buffer` prop(`buffer={500}`)을 전달하면 사용자가 해당 요소까지 완전히 스크롤하기 전에 데이터 로딩을 시작할 수 있습니다.

<a name="lazy-deferred-and-other-props"></a>
<!-- ### Lazy and other props -->
### Lazy and other props

<!-- Beyond deferred props, Inertia provides prop types that control when each prop is evaluated and how the client updates it during partial reloads (for example, `router.reload({ only: ['posts'] })` when a user changes a filter): -->
지연 prop 외에도 Inertia는 각 prop이 평가되는 시점과 부분 리로드 중 클라이언트가 해당 prop을 업데이트하는 방식을 제어하는 prop 타입을 제공합니다(예: 사용자가 필터를 변경할 때 `router.reload({ only: ['posts'] })`):

<!--
| Prop | Behavior |
| --- | --- |
| `inertia.Lazy(fn)` | Evaluated only when the response includes the prop. A plain function in `inertia.Props` is lazy, too. |
| `inertia.Optional(fn)` | Sent only when a partial reload explicitly requests it. |
| `inertia.Always(value)` | Included in every response, even partial reloads that didn't ask for it. |
| `inertia.Merge(value)` | Appended to the existing prop value on the client (for example, in "load more" lists). Chain `.Prepend()` to put new items first, `.MatchOn("id")` to replace items the page already has, or `.AppendAt("data")` to merge only the list inside a [paginator](pagination.md). `inertia.DeepMerge(value)` merges at every depth. |
| `inertia.Once(value)` | Resolved once and cached on the client. Chain `.For(24 * time.Hour)` to expire it after a duration, `.Until(t)` to expire it at a `time.Time`, or `.Fresh(condition)` to force a refresh when a condition is true. |
| `inertia.Scroll(fn)` | Wraps a [paginator](pagination.md#infinite-scroll) for Inertia's `<InfiniteScroll>` component. |
-->
| Prop | 동작 |
| --- | --- |
| `inertia.Lazy(fn)` | 응답에 해당 prop이 포함될 때만 평가됩니다. `inertia.Props`의 일반 함수도 지연 평가됩니다. |
| `inertia.Optional(fn)` | 부분 새로고침에서 명시적으로 요청한 경우에만 전송됩니다. |
| `inertia.Always(value)` | 모든 응답에 포함되며, 이를 요청하지 않은 부분 다시 로드에서도 포함됩니다. |
| `inertia.Merge(value)` | 클라이언트의 기존 prop 값에 추가됩니다(예: "더 보기" 목록). 새 항목을 앞에 배치하려면 `.Prepend()`을, 페이지에 이미 있는 항목을 교체하려면 `.MatchOn("id")`를, [paginator](pagination.md) 내부의 목록만 병합하려면 `.AppendAt("data")`을 체이닝하세요. `inertia.DeepMerge(value)`는 모든 깊이에서 병합합니다. |
| `inertia.Once(value)` | 한 번만 평가되고 클라이언트에 캐시됩니다. `.For(24 * time.Hour)`을 체이닝하면 일정 기간 후에 만료되고, `.Until(t)`를 체이닝하면 `time.Time`에 만료되며, `.Fresh(condition)`를 체이닝하면 조건이 참일 때 강제로 새로 고칩니다. |
| `inertia.Scroll(fn)` | Inertia의 `<InfiniteScroll>` 컴포넌트용으로 [paginator](pagination.md#infinite-scroll)을 래핑합니다. |

<!-- You may combine these with method calls, so `inertia.Defer(fn).Merge()` is a deferred prop that merges. -->
메서드 호출로 이 기능들을 조합할 수 있습니다. 예를 들어 `inertia.Defer(fn).Merge()`는 병합되는 지연 prop입니다.

<a name="shared-data"></a>
<!-- ## Shared data -->
## Shared data

<!-- Some data belongs on every page, such as the logged-in user shown in your navigation bar. Rather than passing it from every handler, return it from the `Share` function of `inertia.Middleware` so every page receives it alongside its own props. `Share` returns an error as well as the props, so it may query the database, and an error it returns fails the request as an error from your handler would. A page's own prop replaces a shared prop of the same name. Keep shared data lean, since every Inertia response carries it. -->
내비게이션 바에 표시할 로그인 사용자처럼 모든 페이지에 필요한 데이터가 있습니다. 각 핸들러에서 전달하는 대신 `inertia.Middleware`의 `Share` 함수에서 반환하면 모든 페이지가 자체 props와 함께 받습니다. `Share`는 props 외에 오류도 반환하므로 데이터베이스를 조회할 수 있고, 오류를 반환하면 핸들러의 오류처럼 요청이 실패합니다. 같은 이름의 prop이 있으면 페이지 자체 prop이 공유 prop을 대체합니다. 모든 Inertia 응답에 포함되므로 공유 데이터는 최소한으로 유지하세요.

<!-- To share the logged-in user with every page, add `"auth.user"` to the `share` function in [`bootstrap/app.go`](#the-inertia-middleware) with [`models.CurrentUser`](authentication.md#retrieving-the-logged-in-user). Pages receive `null` for guests: -->
로그인 사용자를 모든 페이지와 공유하려면 [`bootstrap/app.go`](#the-inertia-middleware)의 `share` 함수에 [`models.CurrentUser`](authentication.md#retrieving-the-logged-in-user)를 사용하여 `"auth.user"`를 추가하세요. 게스트 사용자의 경우 페이지는 `null`을 받습니다.

```go
func share(r *web.Request) (inertia.Props, error) {
	return inertia.Props{
		"name":      config.From(r).App.Name,
		"auth.user": models.CurrentUser(r),
	}, nil
}
```

<!-- `Share` runs on every request before your handler. If a shared prop is expensive to compute or may be modified by your handler (like a shopping cart count stored in the session), wrap it in [`inertia.Lazy`](#lazy-deferred-and-other-props) so Inertia evaluates it when the page renders, after your handler returns: -->
`Share`는 모든 요청에서 핸들러보다 먼저 실행됩니다. 공유 prop의 계산 비용이 높거나 핸들러에서 수정될 수 있다면(예: 세션에 저장된 장바구니 항목 수), [`inertia.Lazy`](#lazy-deferred-and-other-props)로 감싸세요. 그러면 Inertia가 핸들러가 반환된 후 페이지를 렌더링할 때 해당 prop을 평가합니다:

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

<!-- Because `Share` reads the authenticated user before your handler runs, always redirect after logging a user in or out so the next page receives the updated user. -->
`Share`는 핸들러가 실행되기 전에 인증된 사용자를 읽으므로, 다음 페이지가 갱신된 사용자 정보를 받도록 사용자를 로그인하거나 로그아웃한 후에는 항상 리디렉션하세요.

<!-- Sometimes a prop belongs only on a group of routes, like the active team on routes under `/teams/{team}`. Rather than checking the route inside `bootstrap/app.go`, call `inertia.Share` from that group's middleware or from a handler: -->
때로는 `/teams/{team}` 아래의 라우트에서 활성 팀을 나타내는 prop처럼 특정 라우트 그룹에만 필요한 prop이 있습니다. `bootstrap/app.go` 안에서 라우트를 확인하는 대신, 해당 그룹의 미들웨어나 핸들러에서 `inertia.Share`를 호출하세요:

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

<!-- Props shared with `inertia.Share` follow the same rules as `Middleware.Share`: a page's own prop replaces a shared prop of the same name, and dotted keys like `"auth.can"` merge into a shared object. -->
`inertia.Share`로 공유한 prop에는 `Middleware.Share`와 동일한 규칙이 적용됩니다. 페이지 자체의 prop은 이름이 같은 공유 prop을 대체하고, `"auth.can"`처럼 점으로 구분된 키는 공유 객체에 병합됩니다.

<a name="links-and-prefetching"></a>
<!-- ## Links and prefetching -->
## Links and prefetching

<!-- To navigate between pages without triggering a full browser reload, use Inertia's `<Link>` component in place of standard `<a>` tags: -->
전체 브라우저 리로드 없이 페이지를 이동하려면 Inertia의 `<Link>` 컴포넌트를 일반 `<a>` 태그 대신 사용하세요.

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

<!-- When a link uses a method other than `GET` (`POST` or `DELETE`), pass `as="button"` so Inertia renders a `<button>` element instead of an anchor tag. -->
링크가 `GET` 이외의 메서드(`POST` 또는 `DELETE`)를 사용하는 경우, Inertia가 앵커 태그 대신 `<button>` 요소를 렌더링하도록 `as="button"`를 전달하세요.

<a name="prefetching"></a>
<!-- ### Prefetching -->
### Prefetching

<!-- To make navigation feel instantaneous, add the `prefetch` prop to any `<Link>`. By default, Inertia prefetches the destination page's data when the user hovers over the link for more than 75 milliseconds, and caches the response briefly so clicking the link renders immediately: -->
탐색이 즉시 이루어지는 것처럼 느껴지게 하려면 `<Link>`에 `prefetch` prop을 추가하세요. 기본적으로 Inertia는 사용자가 링크에 75밀리초 넘게 마우스를 올리면 목적지 페이지 데이터를 미리 가져옵니다. 응답을 잠시 캐시하므로 링크를 클릭하면 즉시 렌더링됩니다.

```tsx
import { Link } from '@inertiajs/react';

<Link href="/dashboard" prefetch>
    Dashboard
</Link>
```

<!-- To prefetch a page as soon as the link mounts rather than waiting for hover, pass `prefetch="mount"`. You may also customize how long the prefetched response is cached with `cacheFor`: -->
호버를 기다리지 않고 마운트 즉시 가져오려면 `prefetch="mount"`를 전달하세요. `cacheFor`로 캐시 시간도 지정할 수 있습니다.

```tsx
<Link href="/dashboard" prefetch="mount" cacheFor="1m">
    Dashboard
</Link>
```

<!-- Because a user might hover over a link without clicking it, you can check [`r.IsPrefetch()`](requests.md#content-negotiation) in your handler to skip side effects such as incrementing a page view counter: -->
사용자가 링크를 클릭하지 않고 마우스만 올릴 수 있으므로 핸들러에서 [`r.IsPrefetch()`](requests.md#content-negotiation)를 확인하여 페이지 조회수 증가 같은 부수 효과를 건너뛸 수 있습니다.

```go
if !r.IsPrefetch() {
	// Count the view...
}
```

<a name="forms"></a>
<!-- ## Forms -->
## Forms

<!-- Inertia's `<Form>` component and `useForm` hook submit standard HTTP requests to your Laravel handlers without triggering a full browser reload. Your handler validates the input, saves the data, and returns a redirect, and Inertia updates the page or displays the validation errors. -->
Inertia의 `<Form>` 컴포넌트와 `useForm` 훅은 브라우저 전체를 새로 고치지 않고 Laravel 핸들러에 표준 HTTP 요청을 제출합니다. 핸들러는 입력을 검증하고 데이터를 저장한 뒤 리다이렉트를 반환하며, Inertia는 페이지를 갱신하거나 유효성 검증 오류를 표시합니다.

<!-- For most forms, Inertia's `<Form>` component works like a standard HTML `<form>` while exposing `errors`, `processing`, and other state through a render prop: -->
대부분의 폼에서 `<Form>`은 HTML `<form>`처럼 작동하면서 render prop으로 `errors`, `processing` 등의 상태를 제공합니다.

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

<!-- When you need programmatic control over form state (for example, modifying fields dynamically or resetting values after submission), use the `useForm` hook instead: -->
폼 상태를 프로그래밍 방식으로 제어해야 하는 경우(예: 필드를 동적으로 수정하거나 제출 후 값을 초기화하는 경우), 대신 `useForm` 훅을 사용하세요:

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

<!-- On the server, your handler validates the submission with `r.Validate`, saves the record, and returns a redirect: -->
서버 핸들러는 `r.Validate`로 제출 값을 유효성 검증하고 레코드를 저장한 뒤 리디렉션합니다.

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

<!-- If validation fails, Laravel redirects back and populates `errors` on the page, so `<Form>` and `useForm` display each field's error right away while keeping the user's input intact. -->
유효성 검증이 실패하면 Laravel은 이전 페이지로 리다이렉트하고 페이지의 `errors`를 채웁니다. 따라서 `<Form>`과 `useForm`은 사용자 입력을 유지하면서 각 필드의 오류를 즉시 표시합니다.

<!--
> [!NOTE]
> To learn more about file uploads, resetting fields, dirty state, and other client-side form options, check out the [Inertia forms documentation](https://laravel.com/inertia/docs/forms).
-->
> [!NOTE]
> 파일 업로드, 필드 초기화, 변경 상태 및 기타 클라이언트 측 폼 옵션에 대해 자세히 알아보려면 [Inertia forms documentation](https://laravel.com/inertia/docs/forms)를 참고하세요.

<a name="validation-errors"></a>
<!-- ### Validation errors -->
### Validation errors

<!-- Validate form submissions with [`r.Validate`](validation.md), and pass its error to `web.Fail`. When validation fails, Laravel redirects back and populates the page's `errors` prop with each field's first message (`{"title": "The title field is required."}`), so Inertia's form helpers display each field's error. -->
[`r.Validate`](validation.md)로 폼 제출 데이터의 유효성을 검사하고, 반환된 오류를 `web.Fail`에 전달하세요. 유효성 검사에 실패하면 Laravel은 이전 페이지로 리디렉션하고 페이지의 `errors` prop을 각 필드의 첫 번째 메시지(`{"title": "The title field is required."}`)로 채우므로, Inertia의 폼 헬퍼가 각 필드의 오류를 표시합니다.

<!-- If your form shows every problem with a field at once (like each rule a new password breaks), set `AllErrors: true` on `inertia.Middleware`. Each field then holds a list of its messages, so type `errors` as lists of strings on the page. -->
폼에서 필드의 모든 문제를 한 번에 표시하려면(예: 새 비밀번호가 위반하는 각 규칙), `inertia.Middleware`에 `AllErrors: true`을 설정하세요. 그러면 각 필드에 메시지 목록이 담기므로, 페이지에서 `errors`의 각 필드 타입을 문자열 목록으로 지정하세요.

<!-- If your handler detects an error that validation rules didn't catch (for example, a name that is already taken), return [`web.Invalid`](validation.md#adding-errors-after-validation) with the field and its message. Laravel redirects back and populates the `errors` prop: -->
핸들러가 유효성 검사 규칙에서 잡아내지 못한 오류(예: 이미 사용 중인 이름)를 감지하면 필드와 해당 메시지를 담아 [`web.Invalid`](validation.md#adding-errors-after-validation)을 반환하세요. Laravel은 이전 페이지로 리디렉션하고 `errors` prop을 채웁니다:

```go
return web.Invalid("name", "This name is already in use.")
```

<a name="flash-data"></a>
<!-- ### Flash data -->
### Flash data

<!-- After saving a form, you'll often want to show a toast or confirmation banner on the next page. Call `inertia.Flash`, which works like [session flash data](session.md#flash-data) but delivers the value in the page's `flash` field rather than its props, so the message doesn't reappear when the user navigates with their browser's back button: -->
저장 후 다음 페이지에 토스트나 확인 배너를 표시하려면 `inertia.Flash`를 호출하세요. [session flash data](session.md#flash-data)처럼 작동하지만 props 대신 페이지의 `flash` 필드로 전달하므로 뒤로 가기로 이동할 때 메시지가 다시 나타나지 않습니다.

```go
func Store(r *web.Request) *web.Response {
	// Create the user...

	inertia.Flash(r, "toast", "User created!")

	return web.Back()
}
```

<!-- The flashed value may be anything that encodes to JSON. To flash data onto a page you are rendering directly, call `inertia.Flash` before `inertia.Render`: -->
플래시 값은 JSON으로 인코딩할 수 있는 모든 값이 될 수 있습니다. 직접 렌더링하는 페이지에 데이터를 플래시하려면 `inertia.Render` 전에 `inertia.Flash`를 호출하세요.

```go
inertia.Flash(r, "toast", "Welcome back!")

return inertia.Render("Users/Index", inertia.Props{"users": users})
```

<!-- In your React layout, read flashed values from `usePage().flash`. Inertia types flash values as `unknown` by default, so check that `toast` is a string before rendering it: -->
React 레이아웃에서는 `usePage().flash`로 읽습니다. 기본 타입이 `unknown`이므로 렌더링 전에 `toast`가 문자열인지 확인하세요.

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
<!-- ### Redirects -->
### Redirects

<!-- Redirect from Inertia handlers using [`web.Redirect`](responses.md#redirects) as usual. After a `PUT`, `PATCH`, or `DELETE` request, `inertia.Middleware` converts `302` redirects into `303` so the browser follows the redirect with a `GET` request. -->
평소처럼 [`web.Redirect`](responses.md#redirects)을 사용하여 Inertia 핸들러에서 리디렉션하세요. `PUT`, `PATCH` 또는 `DELETE` 요청 후에는 `inertia.Middleware`가 `302` 리디렉션을 `303`으로 변환하므로 브라우저가 `GET` 요청으로 리디렉션을 따릅니다.

<!-- Because an Inertia visit can't follow a redirect to another domain, return `inertia.Location` when redirecting to an external URL (like a Stripe checkout page), or when you want to force a full page reload: -->
Inertia 방문은 다른 도메인으로의 리디렉션을 따를 수 없으므로, 외부 URL(예: Stripe 결제 페이지)로 리디렉션하거나 전체 페이지를 강제로 새로고침하려면 `inertia.Location`을 반환하세요:

```go
func Billing(r *web.Request) *web.Response {
	return inertia.Location("https://billing.stripe.com/p/session/test_123")
}
```

<a name="polling"></a>
<!-- ## Polling -->
## Polling

<!-- When a page needs to stay up to date on a regular interval without setting up WebSockets, use Inertia's `usePoll` hook. Pass the polling interval in milliseconds, and Inertia reloads the page on that schedule and stops polling when the component unmounts: -->
WebSocket을 설정하지 않고 페이지를 일정 간격으로 최신 상태로 유지하려면 Inertia의 `usePoll` 훅을 사용하세요. 폴링 간격을 밀리초로 전달하면 Inertia가 그 주기에 맞춰 페이지를 다시 로드하고 컴포넌트가 언마운트되면 폴링을 중지합니다.

```tsx
import { usePoll } from '@inertiajs/react';

export default function Dashboard({ stats }: { stats: Stats }) {
    usePoll(5000);

    return <div>Active users: {stats.activeUsers}</div>;
}
```

<!-- To refresh only specific props on each poll, pass partial reload options as the second argument. You may also destructure `start` and `stop` to control polling manually: -->
매번 특정 props만 갱신하려면 두 번째 인수에 부분 리로드 옵션을 전달하세요. `start`와 `stop`을 구조 분해해 수동으로 제어할 수도 있습니다.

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
<!-- ## Live props -->
## Live props

<!-- Some pages display values that change while the user is viewing them, such as an order's status or an unread notification count. A live prop refreshes whenever the page receives a matching [broadcast event](broadcasting.md). By default, Inertia's client triggers a partial reload for that prop so it receives the latest value from your handler. -->
일부 페이지에는 주문 상태나 읽지 않은 알림 수처럼 사용자가 보는 동안 바뀌는 값이 있습니다. 라이브 prop은 페이지가 일치하는 [broadcast event](broadcasting.md)를 받을 때마다 갱신됩니다. 기본적으로 Inertia 클라이언트는 해당 prop의 부분 다시 로드를 실행하여 핸들러에서 최신 값을 가져옵니다.

<!-- To make a prop live, pass the event to its `Live` method. The prop listens on every channel that the event's `BroadcastOn` returns: -->
prop을 라이브로 만들려면 `Live` 메서드에 이벤트를 전달하세요. prop은 이벤트의 `BroadcastOn`이 반환하는 모든 채널을 수신합니다.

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

<!-- In your application, `OrderUpdated` would live in your `events` package with your other events, as the later examples on this page assume. `Live` only reads the event's channels and name, and doesn't broadcast the event. To refresh a prop in response to several events, pass each event to `Live`. Live props may also be `Defer`, `Optional`, `Once`, or `Always`, and `inertia.Live(value, event)` makes a plain value live, though merging props can't be live. -->
이 페이지의 뒤쪽 예제에서 가정하는 것처럼 애플리케이션의 `OrderUpdated`는 다른 이벤트와 함께 `events` 패키지에 둡니다. `Live`는 이벤트의 채널과 이름만 읽으며 이벤트를 브로드캐스트하지 않습니다. 여러 이벤트에 반응하여 prop을 갱신하려면 각 이벤트를 `Live`에 전달하세요. 라이브 props는 `Defer`, `Optional`, `Once`, `Always`일 수도 있습니다. `inertia.Live(value, event)`로 일반 값을 라이브로 만들 수 있지만 병합 props는 라이브로 만들 수 없습니다.

<a name="set-up-the-client"></a>
<!-- ### Set up the client -->
### Set up the client

<!-- Live props require Inertia's frontend client `3.11` or later and a transport passed to the `live` option of `createInertiaApp`. If your application uses an earlier client, update it first: -->
라이브 props에는 Inertia 프런트엔드 클라이언트 `3.11` 이상과 `createInertiaApp`의 `live` 옵션에 전달한 전송 수단이 필요합니다. 이전 클라이언트를 사용한다면 먼저 업데이트하세요.

```shell
npm install @inertiajs/react@^3.11.0 @inertiajs/vite@^3.11.0
```

<!-- When using Reverb with React, [install and configure Echo](broadcasting.md#installing-echo), then pass the `echo()` transport in `resources/js/app.tsx`: -->
React에서 Reverb를 사용할 때는 [install and configure Echo](broadcasting.md#installing-echo)를 수행한 뒤 `resources/js/app.tsx`에서 `echo()` 전송 수단을 전달하세요.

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

<!-- Inertia subscribes and unsubscribes as users navigate between pages. Private and presence channels require channel authorization. To learn more, check out the broadcasting guide's section on [authorizing subscriptions](broadcasting.md#authorizing-subscriptions). -->
Inertia는 사용자가 페이지 사이를 이동할 때 구독하고 구독을 해제합니다. 비공개 및 프레즌스 채널에는 채널 인가가 필요합니다. 자세한 내용은 브로드캐스팅 가이드의 [authorizing subscriptions](broadcasting.md#authorizing-subscriptions)를 참고하세요.

<!-- To test live props locally, configure [broadcasting](broadcasting.md#configuration) to use Reverb and run `laravel reverb:start` alongside your application and queue worker. To learn more about running the local server, check out the [WebSockets guide](websockets.md). -->
로컬 테스트에서는 [broadcasting](broadcasting.md#configuration)에 Reverb를 설정하고 애플리케이션 및 큐 워커와 함께 `laravel reverb:start`를 실행하세요. 로컬 서버 실행은 [WebSockets guide](websockets.md)를 참고하세요.

<a name="listen-on-one-channel"></a>
<!-- ### Listen on one channel -->
### Listen on one channel

<!-- By default, a live prop listens on every channel its event broadcasts on. If `OrderUpdated` broadcasts on both `orders.42` and `orders`, the prop would refresh whenever any order changes. To listen on a single specific channel, pass the channel and the event to `LiveOn`. The event's zero value is enough, because `LiveOn` only reads the event's name: -->
기본적으로 라이브 prop은 이벤트가 브로드캐스트되는 모든 채널을 수신합니다. `OrderUpdated`가 `orders.42`와 `orders` 모두에 브로드캐스트되면 어떤 주문이 바뀌어도 prop이 갱신됩니다. 특정 채널 하나만 수신하려면 채널과 이벤트를 `LiveOn`에 전달하세요. `LiveOn`은 이벤트 이름만 읽으므로 이벤트의 제로 값으로 충분합니다.

```go
"orders": inertia.Defer(model.Query[models.Order]().Latest("id").Get).
	LiveOn(broadcast.Private("orders"), events.OrderUpdated{}),
```

<a name="throttle-refreshes"></a>
<!-- ### Throttle refreshes -->
### Throttle refreshes

<!-- By default, Inertia's client refreshes each live prop at most once per second. To change that interval for a specific prop, chain `.Throttle(...)` with a duration. The client coalesces the events it receives during the interval into a single refresh: -->
기본적으로 Inertia 클라이언트는 각 라이브 prop을 초당 최대 한 번 갱신합니다. 특정 prop의 간격을 바꾸려면 기간을 지정한 `.Throttle(...)`을 연결하세요. 클라이언트는 해당 간격 동안 받은 이벤트들을 하나의 갱신으로 합칩니다.

```go
"orders": inertia.Defer(model.Query[models.Order]().Latest("id").Get).
	LiveOn(broadcast.Private("orders"), events.OrderUpdated{}).
	Throttle(5 * time.Second),
```

<a name="broadcast-new-values"></a>
<!-- ### Broadcast new values -->
### Broadcast new values

<!-- By default, every open tab listening for an event sends a partial reload request back to your server, which can create a spike of traffic if a dashboard is open in thousands of browsers at once. To push updated prop values directly inside the broadcast payload instead, give the event a `BroadcastProps` method that returns the new values, keyed by prop name: -->
기본적으로 이벤트를 수신하는 열린 탭마다 서버로 부분 다시 로드 요청을 보냅니다. 따라서 수천 개의 브라우저에서 대시보드를 동시에 열면 트래픽이 급증할 수 있습니다. 대신 브로드캐스트 페이로드에 갱신된 prop 값을 직접 보내려면 이벤트에 prop 이름을 키로 새 값을 반환하는 `BroadcastProps` 메서드를 추가하세요.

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

<!-- Inertia's client updates those props directly in the browser without making an extra HTTP request. A listening prop that the event carries no value for refreshes with a partial reload as usual. To learn more about the event's payload, check out the broadcasting guide's section on [custom broadcasts](broadcasting.md#custom-broadcasts). -->
Inertia 클라이언트는 추가 HTTP 요청 없이 브라우저에서 해당 props를 직접 갱신합니다. 수신 중인 prop의 값이 이벤트에 없으면 평소처럼 부분 다시 로드로 갱신합니다. 이벤트 페이로드에 관한 자세한 내용은 브로드캐스팅 가이드의 [custom broadcasts](broadcasting.md#custom-broadcasts)를 참고하세요.

<!-- Inertia's client sends the page's socket ID on every request, so broadcasting the event with a context from [`broadcast.ToOthers`](broadcasting.md#dispatch-options) skips refreshing the tab that triggered the change. -->
Inertia 클라이언트는 모든 요청에 페이지의 소켓 ID를 보냅니다. 따라서 [`broadcast.ToOthers`](broadcasting.md#dispatch-options)의 컨텍스트로 이벤트를 브로드캐스트하면 변경을 일으킨 탭의 갱신을 건너뜁니다.

<!--
> [!WARNING]
> Every subscriber on a channel receives the exact same broadcast payload. Only broadcast prop values that every subscriber is allowed to see, and let per-user data refresh with a normal partial reload.
-->
> [!WARNING]
> 채널의 모든 구독자는 정확히 동일한 브로드캐스트 페이로드를 받습니다. 모든 구독자에게 열람이 허용된 prop 값만 브로드캐스트하고, 사용자별 데이터는 일반적인 부분 새로고침으로 갱신되도록 하세요.

<a name="error-pages"></a>
<!-- ## Error pages -->
## Error pages

<!-- When an error occurs or a visitor requests a missing URL, you usually want the error page to match your application's layout. Name a page component in the `ErrorPage` field of `inertia.Middleware` to render errors with that Inertia component, as new applications do with `ErrorPage: "Error"` in [`bootstrap/app.go`](#the-inertia-middleware): -->
오류가 발생하거나 방문자가 없는 URL을 요청하면 보통 애플리케이션 레이아웃과 어울리는 오류 페이지가 필요합니다. 새 애플리케이션의 [`bootstrap/app.go`](#the-inertia-middleware)에 있는 `ErrorPage: "Error"`처럼 `inertia.Middleware`의 `ErrorPage` 필드에 페이지 컴포넌트 이름을 지정하면 해당 Inertia 컴포넌트로 오류를 렌더링합니다.

```go
m.Web.Append(inertia.Middleware{
	Share:     share,
	ErrorPage: "Error",
})
```

<!-- Your `Error` component in `resources/js/pages/Error.tsx` receives your shared props and an `error` prop holding the error's `status` and the `message` to show (`{"status": 404, "message": "Not Found"}`). The message is the status's reason phrase, except on a `403`, where it's the error's message (like a policy's denial). Requests that expect JSON still receive JSON, and server errors in [debug mode](errors.md#debug-mode) still display the debug page. -->
`resources/js/pages/Error.tsx`의 `Error` 컴포넌트는 공유 props와 함께 오류의 `status` 및 표시할 `message`를 담은 `error` prop을 받습니다(`{"status": 404, "message": "Not Found"}`). 메시지는 상태의 사유 문구이지만, `403`인 경우에는 오류 메시지(예: 정책의 거부 메시지)가 사용됩니다. JSON을 기대하는 요청은 여전히 JSON을 받으며, [debug mode](errors.md#debug-mode)에서 발생하는 서버 오류는 여전히 디버그 페이지를 표시합니다.

<!-- On routes that run `inertia.Middleware`, this component replaces your HTML [error views](errors.md#error-pages). Because an unmatched URL doesn't run route middleware, new applications end `routes/web.go` with a [fallback route](routing.md#fallback-routes) so `404` pages render through your Inertia `Error` component as well: -->
`inertia.Middleware`를 실행하는 라우트에서는 이 컴포넌트가 HTML [error views](errors.md#error-pages)를 대체합니다. 일치하는 라우트가 없는 URL은 라우트 미들웨어를 실행하지 않으므로, 새 애플리케이션에서는 `routes/web.go`의 끝에 [fallback route](routing.md#fallback-routes)를 두어 `404` 페이지도 Inertia `Error` 컴포넌트를 통해 렌더링되도록 합니다:

```go
route.Fallback(func(*web.Request) *web.Response {
	return web.Abort(http.StatusNotFound)
})
```

<a name="rendering-an-error-as-a-page"></a>
<!-- ### Rendering an error as a page -->
### Rendering an error as a page

<!-- To render a specific error type with a dedicated Inertia page, such as a declined-card page with a link to update billing details, give the error type a [`Respond` method](errors.md#errors-that-build-their-own-response) that renders the page. Laravel sends the response that `Respond` builds instead of rendering your `Error` component: -->
결제 정보 갱신 링크가 있는 카드 거부 페이지처럼 특정 오류 타입을 전용 Inertia 페이지로 렌더링하려면, 해당 오류 타입에 페이지를 렌더링하는 [`Respond` method](errors.md#errors-that-build-their-own-response)를 추가하세요. Laravel은 `Error` 컴포넌트를 렌더링하는 대신 `Respond`가 만든 응답을 보냅니다.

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

<!-- A request that fails [CSRF protection](csrf.md#how-laravel-protects-your-application) receives a `403` `middleware.ErrCSRFTokenMismatch` error. Modern browsers on HTTPS pass origin verification, but on plain HTTP or older browsers, a user whose session expired while a form was open hits a token mismatch. Because CSRF protection runs before `inertia.Middleware`, Laravel renders the built-in `403` page and Inertia's client displays it in a modal over the form. -->
[CSRF protection](csrf.md#how-laravel-protects-your-application)에 실패한 요청에는 `403` `middleware.ErrCSRFTokenMismatch` 오류가 반환됩니다. HTTPS를 사용하는 최신 브라우저는 출처 검증을 통과하지만, 일반 HTTP나 오래된 브라우저에서는 폼을 열어 둔 상태에서 세션이 만료된 사용자에게 토큰 불일치가 발생합니다. CSRF 보호가 `inertia.Middleware`보다 먼저 실행되므로 Laravel은 내장 `403` 페이지를 렌더링하고 Inertia 클라이언트는 이를 폼 위에 모달로 표시합니다.

<!-- For a smoother experience, redirect the user back to their form with a notice. Write a function like `renderError` below, and set it as the [`Render` function](errors.md#rendering-errors) of the `Errors` option in `bootstrap/app.go` (`Errors: web.Errors{Render: renderError}`): -->
더 원활한 사용 경험을 위해 알림과 함께 사용자를 폼으로 다시 리디렉션합니다. 아래의 `renderError`와 같은 함수를 작성하고, 이를 `bootstrap/app.go`의 `Errors` 옵션에 있는 [`Render` function](errors.md#rendering-errors)으로 설정합니다(`Errors: web.Errors{Render: renderError}`):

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

<!-- Keep all three parts of this function: -->
이 함수의 세 부분을 모두 유지합니다:

<!--
- Matching `middleware.ErrCSRFTokenMismatch` with `errors.Is` targets CSRF token failures only, so other `403` responses, such as authorization denials, still render as usual.
- Checking `X-Inertia` limits the redirect to Inertia visits, so JSON clients still receive a `403` JSON response and cross-site form submissions still receive an error page.
- Returning `303` instructs the browser to follow the redirect with a `GET` request. Because `inertia.Middleware` hasn't run yet, Laravel hasn't converted `302` to `303` for `PUT`, `PATCH`, or `DELETE` requests, and a `302` would repeat the original request method.
-->
- `errors.Is`로 `middleware.ErrCSRFTokenMismatch`를 매칭하면 CSRF 토큰 실패만 대상으로 하므로, 인가 거부와 같은 다른 `403` 응답은 여전히 평소처럼 렌더링됩니다.
- `X-Inertia`를 확인하면 리디렉션이 Inertia 방문으로 제한되므로, JSON 클라이언트는 여전히 `403` JSON 응답을 받고 크로스 사이트 폼 제출에는 여전히 오류 페이지가 반환됩니다.
- `303`를 반환하면 브라우저에 `GET` 요청으로 리디렉션을 따르도록 지시합니다. `inertia.Middleware`가 아직 실행되지 않았으므로 Laravel은 `PUT`, `PATCH` 또는 `DELETE` 요청에 대해 `302`를 `303`으로 변환하지 않았으며, `302`는 원래 요청 메서드를 반복하게 됩니다.

<!-- The redirect uses `With` to store the notice as [session flash data](session.md#flash-data). To display the notice, read `status` from the session in your `share` function. The destination page receives the notice as `props.status`, not in its `flash` field: -->
리디렉션은 `With`를 사용해 알림을 [session flash data](session.md#flash-data)로 저장합니다. 알림을 표시하려면 `share` 함수에서 세션의 `status`를 읽습니다. 대상 페이지는 알림을 `flash` 필드가 아닌 `props.status`로 받습니다:

```go
func share(r *web.Request) (inertia.Props, error) {
	return inertia.Props{
		// The application's name and user...
		"status": r.Session().Get("status"),
	}, nil
}
```

<!-- If you'd rather handle expired forms on the frontend without redirecting away from unsaved input, listen for Inertia's `httpException` event in `resources/js/app.tsx` and check the `X-CSRF-Error` header that Laravel sends on token mismatches: -->
저장하지 않은 입력을 벗어나도록 리디렉션하지 않고 프런트엔드에서 만료된 폼을 처리하려면, `resources/js/app.tsx`에서 Inertia의 `httpException` 이벤트를 수신하고 토큰이 불일치할 때 Laravel이 보내는 `X-CSRF-Error` 헤더를 확인합니다:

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
<!-- ## History encryption -->
## History encryption

<!-- Inertia caches each page's props in the browser's history state so the back button can restore previous pages instantly without a server request. After a user logs out, however, someone pressing the back button could still see private pages from their session. To prevent this, set `EncryptHistory` on `inertia.Middleware` in `bootstrap/app.go`: -->
Inertia는 서버 요청 없이 뒤로 가기 버튼으로 이전 페이지를 즉시 복원하도록 브라우저 기록 상태에 각 페이지의 props를 캐시합니다. 하지만 로그아웃 후에도 누군가 뒤로 가기 버튼을 누르면 세션의 비공개 페이지를 볼 수 있습니다. 이를 막으려면 `bootstrap/app.go`의 `inertia.Middleware`에 `EncryptHistory`를 설정하세요.

```go
m.Web.Append(inertia.Middleware{
	Share:          share,
	ErrorPage:      "Error",
	EncryptHistory: true,
})
```

<!-- Then call `inertia.ClearHistory(r)` in the handler that [logs the user out](authentication.md#logging-out). Inertia discards its encryption key so the browser's back button can no longer decrypt previously visited pages. -->
그런 다음 [logs the user out](authentication.md#logging-out) 핸들러에서 `inertia.ClearHistory(r)`를 호출하세요. Inertia가 암호화 키를 폐기하므로 브라우저의 뒤로 가기 버튼으로는 이전에 방문한 페이지를 더 이상 복호화할 수 없습니다.

<!-- If you only want to encrypt specific pages (like billing pages), leave `EncryptHistory` off and call `inertia.EncryptHistory(r)` in those pages' handlers: -->
특정 페이지(예: 청구 페이지)만 암호화하려면 `EncryptHistory`를 비활성화한 상태로 두고 해당 페이지의 핸들러에서 `inertia.EncryptHistory(r)`를 호출하세요:

```go
inertia.EncryptHistory(r)

return inertia.Render("Billing/Invoices", inertia.Props{"invoices": invoices})
```

<!-- If you enable `EncryptHistory` globally on `inertia.Middleware`, you may opt an individual page out by passing `false`: -->
`inertia.Middleware`에서 `EncryptHistory`를 전역으로 활성화했다면 `false`를 전달하여 개별 페이지를 제외할 수 있습니다.

```go
inertia.EncryptHistory(r, false)

return inertia.Render("Pricing")
```

<!-- History encryption relies on the browser's Web Crypto API, which is available only over HTTPS and on `localhost`. -->
history 암호화는 HTTPS와 `localhost`에서만 제공되는 브라우저 Web Crypto API를 사용합니다.

<a name="asset-versioning"></a>
<!-- ## Asset versioning -->
## Asset versioning

<!-- When you deploy new frontend assets, users with your application already open are still running older JavaScript. Inertia detects a version mismatch on their next visit and performs a full page reload so they pick up the new assets. -->
새 프런트엔드 에셋을 배포해도 애플리케이션을 이미 열어 둔 사용자는 여전히 이전 JavaScript를 실행하고 있습니다. Inertia는 사용자의 다음 방문 시 버전 불일치를 감지하고 페이지 전체를 새로고침하여 새 에셋을 불러옵니다.

<!-- By default, Laravel computes the asset version by hashing your Vite build manifest, so most applications don't need to change it. If you'd like to supply your own asset version (for example, your release's Git commit), return it from the `Version` function of `inertia.Middleware`: -->
기본적으로 Laravel은 Vite 빌드 매니페스트를 해싱하여 에셋 버전을 계산하므로 대부분의 애플리케이션에서는 이를 변경할 필요가 없습니다. 자체 에셋 버전(예: 릴리스의 Git 커밋)을 제공하려면 `inertia.Middleware`의 `Version` 함수에서 반환하세요:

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

<!-- Without server-side rendering, a visitor's initial page load receives an empty root container until the browser downloads and executes your JavaScript bundle. Server-side rendering (SSR) renders that initial HTML on the server so browsers and search engines receive the complete markup immediately. -->
서버 사이드 렌더링이 없으면 초기 로딩 시 JavaScript 번들을 다운로드하고 실행할 때까지 루트 컨테이너가 비어 있습니다. SSR은 초기 HTML을 서버에서 렌더링해 브라우저와 검색 엔진이 완전한 마크업을 즉시 받게 합니다.

<!-- SSR is disabled by default. Enable it in `.env`: -->
SSR은 기본적으로 꺼져 있습니다. `.env`에서 활성화하세요.

```ini
INERTIA_SSR=true
```

<!-- During local development, Vite renders your pages on demand while `npm run dev` runs. In production, build the SSR bundle with `npm run build:ssr` and run the SSR server alongside your application with `node bootstrap/ssr/app.js`. Laravel sends each page to the SSR server at `http://127.0.0.1:13714`. If your SSR server runs elsewhere, set `INERTIA_SSR_URL` to its address. -->
로컬 개발 중에는 `npm run dev`가 실행되는 동안 Vite가 필요할 때 페이지를 렌더링합니다. 프로덕션에서는 `npm run build:ssr`로 SSR 번들을 빌드하고 `node bootstrap/ssr/app.js`로 애플리케이션과 함께 SSR 서버를 실행하세요. Laravel은 각 페이지를 `http://127.0.0.1:13714`의 SSR 서버로 보냅니다. SSR 서버가 다른 곳에서 실행된다면 `INERTIA_SSR_URL`을 해당 주소로 설정하세요.

<!-- If the SSR server is unreachable or a page fails to render, Laravel logs the failure and falls back to normal client-side rendering. -->
SSR 서버에 연결할 수 없거나 페이지 렌더링이 실패하면 Laravel은 실패를 로그에 기록하고 일반 클라이언트 측 렌더링으로 대체합니다.

<!--
> [!NOTE]
> If you deploy to [Laravel Cloud](https://laravel.com/cloud), Cloud can build and run your Inertia SSR server for you with no extra server management.
-->
> [!NOTE]
> [Laravel Cloud](https://laravel.com/cloud)에 배포하면 별도의 서버 관리 없이 Cloud가 Inertia SSR 서버를 빌드하고 실행할 수 있습니다.

<a name="inspecting-requests-with-devtools"></a>
<!-- ## Inspecting requests with DevTools -->
## Inspecting requests with DevTools

<!-- Use the [Inertia DevTools extension](https://laravel.com/inertia/docs/devtools) to inspect the props, status, and matched route for a visit. To start recording, set `INERTIA_DEVTOOLS_ENABLED=true` in `.env` and restart the application. Open the app on `localhost` or `127.0.0.1`, then select the **Inertia** tab in your browser's developer tools. -->
[Inertia DevTools extension](https://laravel.com/inertia/docs/devtools)를 사용하여 방문의 props, 상태, 일치하는 라우트를 살펴볼 수 있습니다. 기록을 시작하려면 `.env`에서 `INERTIA_DEVTOOLS_ENABLED=true`를 설정하고 애플리케이션을 다시 시작하세요. `localhost` 또는 `127.0.0.1`에서 애플리케이션을 연 다음 브라우저 개발자 도구에서 **Inertia** 탭을 선택하세요.

<!-- Laravel records only when `APP_ENV=local` and the browser connects over loopback. It keeps recent entries in memory and does not record request bodies or credential headers. For client-side details such as visit grouping, run the Vite development server. -->
Laravel은 `APP_ENV=local`이고 브라우저가 루프백을 통해 연결된 경우에만 기록합니다. 최근 항목은 메모리에 유지하며 요청 본문이나 자격 증명 헤더는 기록하지 않습니다. 방문 그룹화와 같은 클라이언트 측 세부 정보를 확인하려면 Vite 개발 서버를 실행합니다.

<!-- If you reach your local application through another host, such as a tunnel or a remote development environment, list that host in `INERTIA_DEVTOOLS_HOSTS`, separated by commas. A name such as `*.example.com` matches every subdomain of `example.com`. Laravel then records requests to those hosts from any address when `APP_ENV=local`: -->
터널이나 원격 개발 환경과 같은 다른 호스트를 통해 로컬 애플리케이션에 접속하는 경우, `INERTIA_DEVTOOLS_HOSTS`에 해당 호스트를 쉼표로 구분하여 나열합니다. `*.example.com`과 같은 이름은 `example.com`의 모든 하위 도메인과 일치합니다. 그러면 Laravel은 `APP_ENV=local`일 때 모든 주소에서 해당 호스트로 보내는 요청을 기록합니다:

```ini
INERTIA_DEVTOOLS_HOSTS=*.ngrok.app
```

<a name="testing-pages"></a>
<!-- ## Testing pages -->
## Testing pages

<!-- In your [HTTP tests](testing.md), call `AssertInertia` to check the rendered page component and `AssertProp` to check its props. For example, this test visits the `users.show` [named route](testing.md#named-routes) and checks that the page includes the user's name but omits their password: -->
[HTTP tests](testing.md)에서 `AssertInertia`을 호출하여 렌더링된 페이지 컴포넌트를 확인하고, `AssertProp`를 호출하여 해당 props를 확인합니다. 예를 들어, 다음 테스트는 `users.show` [named route](testing.md#named-routes)를 방문하여 페이지에 사용자의 이름은 포함되지만 비밀번호는 포함되지 않는지 확인합니다.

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

<!-- Prop paths support "dot" notation (`user.name` or `users.0.name`). `AssertProp` compares the prop with the JSON your expected value encodes to, so you may pass a struct, a map, or a slice. `AssertInertia` also verifies that a matching page file exists in `resources/js/pages`, so a misspelled component name fails the test. -->
Prop 경로는 "점" 표기법(`user.name` 또는 `users.0.name`)을 지원합니다. `AssertProp`는 prop을 기대 값을 인코딩한 JSON과 비교하므로 구조체, 맵 또는 슬라이스를 전달할 수 있습니다. `AssertInertia`는 일치하는 페이지 파일이 `resources/js/pages`에 존재하는지도 확인하므로 컴포넌트 이름에 오타가 있으면 테스트가 실패합니다.

<!-- To check how many items a list or object contains without comparing every value, use `AssertPropCount`. For example, after creating three posts, you may check that all three appear on the index page: -->
모든 값을 비교하지 않고 리스트나 객체에 포함된 항목 수를 확인하려면 `AssertPropCount`를 사용합니다. 예를 들어 게시물 세 개를 생성한 후 세 개가 모두 인덱스 페이지에 표시되는지 확인할 수 있습니다.

```go
client.Get("/posts").
	AssertInertia("Posts/Index").
	AssertPropCount("posts", 3)
```

<!--
| Assertion | Asserts |
| --- | --- |
| `AssertInertia(component)` | The page's component. |
| `AssertProp(path, want)`, `AssertPropMissing(path)` | A prop's value, or that the page doesn't have the prop. |
| `AssertPropCount(path, n)` | The number of items in a list or object. |
| `AssertDeferred(props...)` | That the page loads each prop after it renders. |
| `AssertFlash(path, want)` | The page's [flash data](#flash-data). |
| `AssertInertiaMatches(check)` | The props, with the [fluent JSON assertions](testing.md#fluent-json-assertions), as [Scoping assertions](#scoping-assertions) shows below. |
| `AssertTitle(text)`, `AssertMeta(name, content)` | The page's [head metadata](head.md#testing-the-head). |
-->
| 단언 | 확인 사항 |
| --- | --- |
| `AssertInertia(component)` | 페이지의 컴포넌트. |
| `AssertProp(path, want)`, `AssertPropMissing(path)` | prop의 값 또는 페이지에 해당 prop이 없는지 여부. |
| `AssertPropCount(path, n)` | 리스트 또는 객체의 항목 수. |
| `AssertDeferred(props...)` | 페이지가 렌더링된 후 각 prop을 로드하는지 여부. |
| `AssertFlash(path, want)` | 페이지의 [flash data](#flash-data). |
| `AssertInertiaMatches(check)` | 아래 [Scoping assertions](#scoping-assertions)에 나와 있듯이 [fluent JSON assertions](testing.md#fluent-json-assertions)과 함께 확인하는 prop. |
| `AssertTitle(text)`, `AssertMeta(name, content)` | 페이지의 [head metadata](head.md#testing-the-head). |

<!-- Sometimes a test needs a prop's value for its next step, like an invite link to follow. Decode the prop directly with `Prop[T]`, or decode the page's [flash data](#flash-data) with `Flash[T]` (for example, a new API token that the page shows only once): -->
때로는 테스트의 다음 단계에서 따라갈 초대 링크처럼 prop의 값이 필요합니다. `Prop[T]`로 prop을 직접 디코딩하거나, `Flash[T]`로 페이지의 [flash data](#flash-data)을 디코딩하세요(예: 페이지에서 한 번만 표시하는 새 API 토큰).

```go
link := client.Get("/events/7").AssertOK().Prop[string]("inviteLink")

client.Get(link).AssertOK()
```

<a name="scoping-assertions"></a>
<!-- ### Scoping assertions -->
### Scoping assertions

<!-- To assert on nested props, pass a function to `AssertInertiaMatches`, and scope into a nested object with `Scope`. Paths inside the function are relative to the scoped prop. Use `First` to scope into the first item of a list, and `Each` to assert on every item in a list: -->
중첩 props를 검증하려면 `AssertInertiaMatches`에 함수를 전달하고 `Scope`로 중첩 객체의 범위를 지정하세요. 함수 내부의 경로는 범위가 지정된 prop을 기준으로 합니다. `First`로 목록의 첫 항목에 범위를 지정하고, `Each`로 목록의 모든 항목을 검증하세요.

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

<!-- A scoped function fails if any prop inside the scoped object goes unasserted, catching unexpected props that slip onto a page, such as a user's email address on a public list. Call `Etc` at the end of a scope when you want to allow remaining props without asserting on each of them. At the top level, you may leave props unchecked, including `errors` and the props that every page shares. -->
범위가 지정된 객체 안에 검증되지 않은 prop이 하나라도 있으면 해당 범위의 함수가 실패하므로, 공개 목록에 사용자의 이메일 주소가 포함되는 것처럼 페이지에 예기치 않게 들어간 prop을 잡아낼 수 있습니다. 나머지 prop을 각각 검증하지 않고 허용하려면 범위 끝에서 `Etc`를 호출하세요. 최상위 수준에서는 `errors` 및 모든 페이지가 공유하는 prop을 포함하여 prop을 검증하지 않아도 됩니다.

<a name="testing-partial-reloads"></a>
<!-- ### Testing partial reloads -->
### Testing partial reloads

<!-- To test how a page behaves during a [partial reload](#lazy-deferred-and-other-props), reload the asserted page directly. `ReloadOnly` requests only the specified props, matching `router.reload({ only: [...] })`, `ReloadExcept` requests every prop except the listed ones, and `Reload` reloads the entire page. Each reload sends the test client's cookies and logged-in user: -->
[partial reload](#lazy-deferred-and-other-props) 중 페이지 동작을 테스트하려면 검증한 페이지를 직접 다시 로드하세요. `ReloadOnly`는 `router.reload({ only: [...] })`에 해당하며 지정한 props만 요청합니다. `ReloadExcept`는 나열된 props를 제외한 모두를 요청하고, `Reload`는 전체 페이지를 다시 로드합니다. 각 다시 로드는 테스트 클라이언트의 쿠키와 로그인 사용자를 전달합니다.

```go
page := client.Get("/posts/1").AssertPropMissing("reviews")

page.ReloadOnly("reviews").AssertProp("reviews.0.rating", 5)

page.ReloadExcept("reviews").AssertProp("post.id", 1).AssertPropMissing("reviews")
```

<!-- To simulate the browser fetching [deferred props](#deferred-props) after the initial render, call `LoadDeferredProps`, or call `LoadDeferredGroups` to load only specific deferred groups: -->
첫 렌더링 후 브라우저가 [deferred props](#deferred-props)를 가져오는 것을 모의하려면 `LoadDeferredProps`를 호출하세요. 특정 그룹만 가져오려면 `LoadDeferredGroups`를 사용하세요.

```go
page := client.Get("/dashboard").AssertDeferred("stats").AssertPropMissing("stats")

page.LoadDeferredProps().AssertProp("stats.visits", 120)

page.LoadDeferredGroups("sidebar").AssertProp("teams.0.name", "Laravel")
```
