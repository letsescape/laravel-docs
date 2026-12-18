<!-- # Head Metadata -->
# Head Metadata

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
- [Icons, hints, and other tags](#icons-hints-and-other-tags)
- [Structured data](#structured-data)
- [Testing the head](#testing-the-head)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When someone finds one of your blog posts in a search result or shares a link to it in a chat, the title, description, and preview image they see come from the page's `<head>`. Because search crawlers and link previews read the first HTML response before any JavaScript runs, those tags need to be rendered on the server. The `head` package builds a page's head metadata on the server for both [views](views.md) and [Inertia](inertia.md) pages. -->
누군가 검색 결과에서 블로그 글을 찾거나 채팅에서 글의 링크를 공유하면, 표시되는 제목, 설명, 미리보기 이미지는 페이지의 `<head>`에서 가져옵니다. 검색 크롤러와 링크 미리보기는 JavaScript가 실행되기 전에 첫 HTML 응답을 읽으므로 이러한 태그는 서버에서 렌더링해야 합니다. `head` 패키지는 [views](views.md)와 [Inertia](inertia.md) 페이지 모두의 head 메타데이터를 서버에서 구성합니다.

<!-- You describe metadata with a `head.Head`. Your application sets defaults for every page, routes may add metadata that never changes, and handlers merge the metadata that depends on the request before returning a response. For example, this handler sets a post's title and description from its model's fields: -->
메타데이터는 `head.Head`로 정의합니다. 애플리케이션은 모든 페이지의 기본값을 설정하고, 라우트는 변하지 않는 메타데이터를 추가할 수 있으며, 핸들러는 응답을 반환하기 전에 요청에 따라 달라지는 메타데이터를 병합합니다. 예를 들어 다음 핸들러는 모델 필드에서 게시물의 제목과 설명을 설정합니다.

```go
package posts

import (
	"go.laravel.com/head"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	head.Merge(r, head.Head{Title: post.Title, Description: post.Summary})

	return web.View("posts.show", post)
}
```

<a name="rendering-the-head"></a>
<!-- ## Rendering the head -->
## Rendering the head

<!-- New applications already render head metadata in Inertia's root view. If you create a layout for your own views, render the head there as well. -->
새 애플리케이션은 이미 Inertia 루트 뷰에서 head 메타데이터를 렌더링합니다. 자체 뷰의 레이아웃을 만들면 그곳에서도 head를 렌더링하세요.

<a name="in-views"></a>
<!-- ### In views -->
### In views

<!-- Call `head` inside your layout's `<head>` element, right after the tags that are the same on every page, like `charset` and `viewport`: -->
레이아웃의 `<head>` 요소 안에서 `charset` 및 `viewport`처럼 모든 페이지에서 동일한 태그 바로 뒤에 `head`을 호출하세요:

```html
<!-- resources/views/layout.html -->

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    {{head}}
    {{vite "resources/css/app.css"}}
</head>
```

<!-- Because the head renders along with the view, call `head.Merge` before your handler returns. Load your stylesheets and scripts after `{{head}}` with [`vite`](templates.md#assets-with-vite). -->
head는 뷰와 함께 렌더링되므로 핸들러가 반환하기 전에 `head.Merge`을 호출하세요. [`vite`](templates.md#assets-with-vite)을 사용하여 `{{head}}` 뒤에 스타일시트와 스크립트를 로드하세요.

<!-- A view may also set its own title by passing one to `head`: `{{head "Users"}}`. Laravel renders that title through the [title template](#titles) and uses it in place of any title your handler merged. To learn how a page sets its title from inside a layout, check out the templates guide's section on [layouts](templates.md#layouts). -->
뷰에서도 `head`에 제목을 전달하여 자체 제목을 설정할 수 있습니다: `{{head "Users"}}`. Laravel은 [title template](#titles)을 통해 해당 제목을 렌더링하고, 핸들러에서 병합한 제목 대신 사용합니다. 페이지가 레이아웃 내부에서 제목을 설정하는 방법은 템플릿 가이드의 [layouts](templates.md#layouts) 섹션을 참조하세요.

<a name="in-inertia-pages"></a>
<!-- ### In Inertia pages -->
### In Inertia pages

<!-- Inertia's [root view](inertia.md#the-root-view) renders the head with `{{.Head}}` instead of `head`. Laravel also includes the page's tags in a `head` prop, so Inertia's client updates the document's head as users navigate between pages. New applications enable this with the `serverHead` option in `resources/js/app.tsx`: -->
Inertia의 [root view](inertia.md#the-root-view)는 `head` 대신 `{{.Head}}`로 head를 렌더링합니다. Laravel은 페이지의 태그를 `head` prop에도 포함하므로, 사용자가 페이지 사이를 이동할 때 Inertia 클라이언트가 문서의 head를 갱신합니다. 새 애플리케이션은 `resources/js/app.tsx`의 `serverHead` 옵션으로 이 기능을 활성화합니다.

```ts
createInertiaApp({
    serverHead: true,
    // ...
});
```

<!-- Leave out Inertia's client-side `title` callback, because Laravel already applies your [title template](#titles) on the server. Set titles, descriptions, and social tags with `head.Merge`, and keep Inertia's `<Head>` component for tags the server doesn't render. If both set a `<title>`, the client replaces the server's title once the page hydrates, while crawlers still read the server's title. -->
Laravel이 이미 서버에서 [title template](#titles)을 적용하므로 Inertia의 클라이언트 측 `title` 콜백은 생략하세요. `head.Merge`로 제목, 설명, 소셜 태그를 설정하고, 서버가 렌더링하지 않는 태그에는 Inertia의 `<Head>` 컴포넌트를 계속 사용하세요. 양쪽 모두 `<title>`을 설정하면 페이지가 하이드레이션된 후 클라이언트가 서버의 제목을 대체하지만, 크롤러는 여전히 서버의 제목을 읽습니다.

<!-- A [partial reload](inertia.md#lazy-deferred-and-other-props) like `router.reload({ only: ['reviews'] })` leaves out the `head` prop, so the page keeps its existing head tags while its other props refresh. -->
`router.reload({ only: ['reviews'] })`과 같은 [partial reload](inertia.md#lazy-deferred-and-other-props)에서는 `head` prop을 제외하므로, 다른 props가 새로 고쳐지는 동안 페이지는 기존 head 태그를 유지합니다.

<a name="setting-defaults"></a>
<!-- ## Setting defaults -->
## Setting defaults

<!-- Out of the box, Laravel adds your application's name to every page title, like `About · Laravel`. Most applications also want a default description, a canonical link, and social tags on every page. To set those defaults, give the `Head` option in `bootstrap/app.go` a `head.Config`: -->
Laravel은 기본적으로 `About · Laravel`처럼 모든 페이지 제목에 애플리케이션 이름을 추가합니다. 대부분의 애플리케이션에서는 모든 페이지에 기본 설명, 정규 링크, 소셜 태그도 필요합니다. 이러한 기본값을 설정하려면 `bootstrap/app.go`의 `Head` 옵션에 `head.Config`를 지정하세요:

```go
package bootstrap

import (
	laravel "go.laravel.com"
	"go.laravel.com/head"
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

<!-- `head.CurrentURL()` renders a `<link rel="canonical">` tag for the current URL without its query string, so `/posts?utm_source=news` and `/posts` share one canonical URL. To keep specific query parameters (like the page number of a list), name them: `head.CurrentURL("page")`. To point at a different URL altogether, use `head.CanonicalURL("/posts/1")`. -->
`head.CurrentURL()`은 현재 URL에서 쿼리 문자열을 제외한 `<link rel="canonical">` 태그를 렌더링하므로, `/posts?utm_source=news` 및 `/posts`은 하나의 정규 URL을 공유합니다. 목록의 페이지 번호와 같은 특정 쿼리 매개변수를 유지하려면 해당 이름을 지정하세요: `head.CurrentURL("page")`. 완전히 다른 URL을 가리키려면 `head.CanonicalURL("/posts/1")`를 사용하세요.

<a name="titles"></a>
<!-- ### Titles -->
### Titles

<!-- Page titles render through a title template, where `%s` is replaced by the page's title. By default, the template is `%s · ` followed by your application's name, so a page titled `About` renders `About · Laravel`. Pages without a title render your application's name alone, and a `Title` set in the defaults renders as written, without the template. -->
페이지 제목은 제목 템플릿을 통해 렌더링되며, `%s`은 페이지 제목으로 대체됩니다. 기본 템플릿은 `%s · ` 뒤에 애플리케이션 이름이 오는 형식이므로, 제목이 `About`인 페이지는 `About · Laravel`으로 렌더링됩니다. 제목이 없는 페이지는 애플리케이션 이름만 렌더링하며, 기본값에 설정된 `Title`은 템플릿 없이 작성된 그대로 렌더링됩니다.

<!-- To customize the template for every page or for a [route group](#metadata-for-routes) (like an admin area), set `TitleTemplate`. To render a single page's title as written, merge a template of `"%s"` along with the title: -->
모든 페이지 또는 [route group](#metadata-for-routes)(예: 관리자 영역)의 템플릿을 사용자 지정하려면 `TitleTemplate`을 설정하세요. 단일 페이지의 제목을 작성한 그대로 렌더링하려면 제목과 함께 `"%s"` 템플릿을 병합하세요:

```go
Defaults: head.Head{
	TitleTemplate: "%s | Laravel News",
},
```

```go
head.Merge(r, head.Head{Title: "Laravel News: Every update in one place", TitleTemplate: "%s"})
```

<a name="error-pages"></a>
<!-- ### Error pages -->
### Error pages

<!-- By default, every error page uses its status's reason phrase as its title, like `Not Found · Laravel`. Since search engines shouldn't index error pages, and a `404` page benefits from a clearer description, give `head.Config` an `Errors` function. Laravel calls it with the response's status, and it returns the error page's metadata: -->
기본적으로 모든 오류 페이지는 `Not Found · Laravel`처럼 해당 상태의 사유 구문을 제목으로 사용합니다. 검색 엔진이 오류 페이지를 색인해서는 안 되고, `404` 페이지에는 더 명확한 설명이 도움이 되므로, `head.Config`에 `Errors` 함수를 지정하세요. Laravel은 응답 상태를 인수로 이 함수를 호출하며, 이 함수는 오류 페이지의 메타데이터를 반환합니다:

```go
Head: head.Config{
	Errors: func(status int) head.Head {
		if status == http.StatusNotFound {
			return head.Head{
				Robots:      "noindex, follow",
				Description: "The page you are looking for could not be found.",
			}
		}

		return head.Head{Robots: "noindex, follow"}
	},
},
```

<!-- Error metadata overrides any route or handler metadata and applies to [error views](errors.md#error-pages) and the [Inertia error page](inertia.md#error-pages). If your [`Render` function](errors.md#rendering-errors) builds an error page of its own, call `head.ErrorPage(r, status)` before returning the response so that page gets the same metadata. Error pages leave out the canonical link unless your error metadata sets one. -->
오류 메타데이터는 라우트나 핸들러의 모든 메타데이터를 덮어쓰며, [error views](errors.md#error-pages)와 [Inertia error page](inertia.md#error-pages)에 적용됩니다. [`Render` function](errors.md#rendering-errors)이 자체 오류 페이지를 만든다면, 응답을 반환하기 전에 `head.ErrorPage(r, status)`를 호출하여 동일한 메타데이터를 적용하세요. 오류 메타데이터에서 정규 링크를 설정하지 않으면 오류 페이지는 정규 링크를 제외합니다.

<a name="metadata-for-routes"></a>
<!-- ## Metadata for routes -->
## Metadata for routes

<!-- When a page's metadata never changes, such as a contact page's title or a robots rule for an entire admin area, attach a `head.Head` directly to a route or route group with `WithHead` in `routes/web.go`: -->
연락처 페이지의 제목이나 전체 관리자 영역의 robots 규칙처럼 페이지의 메타데이터가 변하지 않는다면, `routes/web.go`의 `WithHead`로 라우트나 라우트 그룹에 `head.Head`를 직접 연결하세요.

```go
package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/head"
	"go.laravel.com/routing"

	"app/handlers/dashboard"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.View("/contact", "contact", nil).
		WithHead(head.Head{Title: "Contact Us", Description: "Get in touch."})

	admin := route.Prefix("/admin").WithHead(head.Head{Robots: "noindex, nofollow"})

	admin.Get("/dashboard", dashboard.Show).WithHead(head.Head{Title: "Dashboard"})
}
```

<!-- When nested groups or a route set the same tag, Laravel uses the most specific value: the route's metadata overrides its group's, and an inner group's metadata overrides an outer group's. -->
중첩 그룹이나 라우트가 같은 태그를 설정하면 Laravel은 가장 구체적인 값을 사용합니다. 라우트의 메타데이터가 그룹보다 우선하고 내부 그룹이 외부 그룹보다 우선합니다.

<a name="metadata-for-a-page"></a>
<!-- ## Metadata for a page -->
## Metadata for a page

<!-- Most metadata depends on the current request, such as the title and image of a specific post. Call `head.Merge` in a handler or middleware before the response renders, passing `r`. A function your handler calls may also merge metadata by passing on the `ctx` it receives from the handler. You may call `head.Merge` multiple times during a request, and later calls override earlier ones. -->
특정 게시물의 제목과 이미지처럼 대부분의 메타데이터는 현재 요청에 따라 달라집니다. 응답이 렌더링되기 전에 핸들러나 미들웨어에서 `r`을 전달하여 `head.Merge`를 호출하세요. 핸들러가 호출하는 함수도 핸들러에서 받은 `ctx`를 전달하여 메타데이터를 병합할 수 있습니다. 하나의 요청 중 `head.Merge`를 여러 번 호출할 수 있으며, 나중 호출이 앞선 호출을 덮어씁니다.

<!-- For example, this handler sets a post's Open Graph image from its `image_url` and `image_alt` columns, and hides unpublished drafts from search engines: -->
예를 들어 다음 핸들러는 `image_url`과 `image_alt` 컬럼에서 게시물의 Open Graph 이미지를 설정하고, 발행하지 않은 초안은 검색 엔진에서 숨깁니다.

```go
package posts

import (
	"go.laravel.com/head"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	head.Merge(r, head.Head{
		Title: post.Title,
		Type:  "article",
		Images: []head.Image{
			{URL: post.ImageURL, Alt: post.ImageAlt, Width: 1200, Height: 630},
		},
	})

	if post.PublishedAt == nil {
		head.Merge(r, head.Head{Robots: "noindex, nofollow"})
	}

	return web.View("posts.show", post)
}
```

<!-- If several handlers describe the same model, you may give the model a method that returns its `head.Head`, next to the model's fields, and pass the method's result to `head.Merge` in your handler: -->
여러 핸들러가 같은 모델을 설명한다면, 모델 필드 옆에 `head.Head`를 반환하는 메서드를 정의하고 핸들러에서 해당 메서드의 결과를 `head.Merge`에 전달할 수 있습니다.

```go
func (p Post) Head() head.Head {
	return head.Head{Title: p.Title, Description: p.Summary}
}
```

```go
head.Merge(r, post.Head())
```

<a name="how-layers-combine"></a>
<!-- ### How layers combine -->
### How layers combine

<!-- Laravel merges metadata from six layers, from lowest priority to highest: -->
Laravel은 우선순위가 낮은 계층부터 높은 계층 순으로 여섯 계층의 메타데이터를 병합합니다:

<!--
1. Your application's name, used as the fallback title.
2. The defaults in `head.Config`, set in `bootstrap/app.go`.
3. Metadata attached to route groups, followed by metadata attached directly to the route.
4. Each `head.Merge` call made during the request, in the order called.
5. The title a view passes to `head` (for example, `{{head "Users"}}`).
6. On error pages, the status's reason phrase as the title, followed by the metadata from the `Errors` function.
-->
1. 대체 제목으로 사용되는 애플리케이션 이름.
2. `bootstrap/app.go`에서 설정한 `head.Config`의 기본값.
3. 라우트 그룹에 연결된 메타데이터, 그다음 라우트에 직접 연결된 메타데이터.
4. 요청 중에 이루어진 각 `head.Merge` 호출(호출된 순서대로).
5. 뷰가 `head`에 전달하는 제목(예: `{{head "Users"}}`).
6. 오류 페이지에서는 제목으로 사용되는 상태의 사유 구문, 그다음 `Errors` 함수의 메타데이터.

<!-- For each field (`Title`, `Description`, and so on), the highest layer that sets it takes precedence, while lower layers keep their other fields. So a route's description stays in place when a handler only sets the title. `Meta`, `Links`, `ThemeColors`, `Icons`, `Preconnect`, `Preloads`, and `Feeds` combine across layers, and a higher layer replaces matching entries like the same `Meta` name, the same `ThemeColor` media query, or a link with the same `Rel` and `Hreflang`. A page's `Images` replace those from the lower layers, so a post's photo isn't rendered alongside your site's default social image. -->
각 필드(`Title`, `Description` 등)는 해당 필드를 설정한 가장 높은 계층의 값이 우선하며, 하위 계층의 다른 필드는 유지됩니다. 따라서 핸들러가 제목만 설정하면 라우트의 설명은 그대로 유지됩니다. `Meta`, `Links`, `ThemeColors`, `Icons`, `Preconnect`, `Preloads`, `Feeds`은 계층 간에 결합되며, 상위 계층은 `Meta` 이름이 같거나, `ThemeColor` 미디어 쿼리가 같거나, `Rel`과 `Hreflang`이 같은 링크처럼 일치하는 항목을 대체합니다. 페이지의 `Images`은 하위 계층의 항목을 대체하므로 게시물의 사진이 사이트의 기본 소셜 이미지와 함께 렌더링되지 않습니다.

<a name="open-graph-and-twitter"></a>
<!-- ## Open Graph and Twitter -->
## Open Graph and Twitter

<!-- When someone shares a link on social media or in a chat app, the link preview reads the page's Open Graph and Twitter Card tags. With the [defaults set earlier](#setting-defaults), calling `head.Merge` in the `/posts/1` handler: -->
소셜 미디어나 채팅 앱에서 링크를 공유하면 링크 미리보기가 페이지의 Open Graph 및 Twitter Card 태그를 읽습니다. [defaults set earlier](#setting-defaults)를 적용한 상태에서 `/posts/1` 핸들러에서 `head.Merge`를 호출하면:

```go
head.Merge(r, head.Head{
	Title:       "Introducing head metadata",
	Description: "Titles and social tags for every page.",
	Images:      []head.Image{{URL: "/images/social.jpg", Alt: "Introducing head metadata"}},
})
```

<!-- produces the following tags in the document's `<head>`: -->
문서의 `<head>`에 다음 태그가 생성됩니다.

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

<!-- Once a page has any Open Graph field, like `Type`, `og:title` and `og:description` fall back to the page's title and description. Similarly, once a page has a `TwitterCard`, the Twitter tags fall back to the Open Graph values. To give social sites different text, set the tag in `Meta`. A `Meta` entry always takes precedence over these fallbacks, and the Twitter tags follow an `og:title`, `og:description`, or `og:image` you set: -->
페이지에 `Type` 같은 Open Graph 필드가 하나라도 있으면 `og:title`과 `og:description`는 페이지의 제목과 설명을 대체값으로 사용합니다. 마찬가지로 페이지에 `TwitterCard`가 있으면 Twitter 태그는 Open Graph 값을 대체값으로 사용합니다. 소셜 사이트에 다른 텍스트를 제공하려면 `Meta`에서 태그를 설정합니다. `Meta` 항목은 항상 이러한 대체값보다 우선하며, Twitter 태그는 설정한 `og:title`, `og:description` 또는 `og:image`을 따릅니다:

```go
head.Merge(r, head.Head{Meta: map[string]string{"og:title": "Read this first"}})
```

<!-- Relative image paths like `/images/social.jpg` are expanded to absolute URLs, since social crawlers require full URLs. -->
소셜 크롤러에는 전체 URL이 필요하므로 `/images/social.jpg` 같은 상대 이미지 경로는 절대 URL로 확장됩니다.

<a name="icons-hints-and-other-tags"></a>
<!-- ## Icons, hints, and other tags -->
## Icons, hints, and other tags

<!-- Browsers also read `<head>` for favicons, theme colors, resource preloads, and RSS or Atom feeds. Most applications set these once in `Head.Defaults` inside `bootstrap/app.go`: -->
브라우저는 파비콘, 테마 색상, 리소스 사전 로드, RSS 또는 Atom 피드를 위해서도 `<head>`를 읽습니다. 대부분의 애플리케이션은 `bootstrap/app.go` 안의 `Head.Defaults`에서 이를 한 번 설정합니다.

```go
Head: head.Config{
	Defaults: head.Head{
		ThemeColors: []head.ThemeColor{
			{Color: "#ffffff"},
			{Color: "#111827", Media: head.Dark},
		},
		Icons: []head.Icon{
			{Href: "/favicon.svg", Type: "image/svg+xml"},
			head.AppleTouchIcon("/apple-touch-icon.png", "180x180"),
		},
		Manifest:   "/site.webmanifest",
		Preconnect: []string{"https://fonts.bunny.net"},
		Preloads: []head.Preload{
			{Href: "/fonts/inter.woff2", As: "font", Type: "font/woff2"},
		},
		Feeds: []head.Feed{
			head.Atom("/feed.atom", "Laravel Atom"),
		},
	},
},
```

<!-- For `Preloads` with `As: "font"`, Laravel adds a `crossorigin` attribute automatically unless you set `CrossOrigin` explicitly, because browsers always fetch preloaded fonts in CORS mode. For RSS feeds, use `head.RSS` in place of `head.Atom`. -->
`As: "font"`이 있는 `Preloads`의 경우, 브라우저는 항상 CORS 모드로 미리 로드된 글꼴을 가져오므로 `CrossOrigin`을 명시적으로 설정하지 않으면 Laravel이 `crossorigin` 속성을 자동으로 추가합니다. RSS 피드에는 `head.Atom` 대신 `head.RSS`을 사용하세요.

<!-- For any `<meta>` tag without a dedicated field (like an article's author), add the tag to `Meta` by name. Open Graph names (like `og:locale` and `article:author`) render with a `property` attribute, and other names render with a `name` attribute: -->
전용 필드가 없는 `<meta>` 태그(예: 기사의 작성자)는 이름을 키로 사용하여 `Meta`에 추가하세요. Open Graph 이름(예: `og:locale` 및 `article:author`)은 `property` 속성으로 렌더링되고, 그 외 이름은 `name` 속성으로 렌더링됩니다:

```go
head.Merge(r, head.Head{Meta: map[string]string{
	"article:author": post.Author,
	"twitter:site":   "@laravelphp",
}})
```

<!-- For any other `<link>` tag, such as a link to the page in another language or an OpenSearch description, add entries to `Links`: -->
다른 언어의 페이지 링크나 OpenSearch 설명 같은 다른 `<link>` 태그는 `Links`에 항목을 추가하세요.

```go
head.Merge(r, head.Head{Links: []head.Link{
	{Rel: "alternate", Href: "/fr/posts", Hreflang: "fr"},
	{Rel: "search", Href: "/opensearch.xml", Type: "application/opensearchdescription+xml", Title: "Search"},
}})
```

<!-- On paginated pages, pass your paginator to `head.Paginated`. It keeps the paginator's page parameter (`page` or `cursor`) in the canonical URL and adds `<link rel="prev">` and `<link rel="next">` tags when neighboring pages exist: -->
페이지네이션이 적용된 페이지에서는 페이지네이터를 `head.Paginated`에 전달하세요. 이 함수는 페이지네이터의 페이지 매개변수(`page` 또는 `cursor`)를 표준 URL에 유지하고, 인접한 페이지가 있으면 `<link rel="prev">` 및 `<link rel="next">` 태그를 추가합니다:

```go
package posts

import (
	"go.laravel.com/head"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	posts, err := model.Query[models.Post]().Latest("published_at").Paginate(r, r.Page(15))
	if err != nil {
		return web.Fail(err)
	}

	head.Merge(r, head.Paginated(posts))

	return web.View("posts.index", posts)
}
```

<a name="structured-data"></a>
<!-- ## Structured data -->
## Structured data

<!-- Search engines read JSON-LD structured data to display rich results, such as a product's price and stock status next to its search listing. Add the data to a page's `Schemas`, and each schema renders as a `<script type="application/ld+json">` tag. The `head/jsonld` package includes types for `Article`, `BlogPosting`, `Product`, `Offer`, `Brand`, `Breadcrumbs`, `FAQ`, `Organization`, `Person`, `WebPage`, and `WebSite`: -->
검색 엔진은 JSON-LD 구조화 데이터를 읽어 검색 목록 옆의 상품 가격과 재고 상태 같은 리치 결과를 표시합니다. 페이지의 `Schemas`에 데이터를 추가하면 각 스키마가 `<script type="application/ld+json">` 태그로 렌더링됩니다. `head/jsonld` 패키지는 `Article`, `BlogPosting`, `Product`, `Offer`, `Brand`, `Breadcrumbs`, `FAQ`, `Organization`, `Person`, `WebPage`, `WebSite` 타입을 제공합니다.

```go
package products

import (
	"go.laravel.com/head"
	"go.laravel.com/head/jsonld"
	"go.laravel.com/model"
	"go.laravel.com/web"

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
				Name: product.Name,
				Offers: &jsonld.Offer{
					Price:        product.Price,
					Currency:     "USD",
					Availability: jsonld.InStock,
				},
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

<!-- Unlike other fields, a layer's schemas add to the lower layers' schemas, so you may describe your site once with a `jsonld.WebSite` in the [defaults](#setting-defaults) while each page adds its own. -->
다른 필드와 달리, 각 레이어의 스키마는 하위 레이어의 스키마에 추가되므로 [defaults](#setting-defaults)에서 `jsonld.WebSite`으로 사이트를 한 번만 기술하고 각 페이지에서 자체 스키마를 추가할 수 있습니다.

<!-- For any other schema.org type, use a `jsonld.Thing` with the type under `@type`, for example `jsonld.Thing{"@type": "Recipe", "name": "Pancakes"}`. If you reuse a custom schema type across your application, give a struct of your own a `SchemaType` method: -->
그 밖의 schema.org 타입에는 `@type`에 타입을 지정한 `jsonld.Thing`을 사용하세요. 예를 들면 `jsonld.Thing{"@type": "Recipe", "name": "Pancakes"}`와 같습니다. 애플리케이션 전반에서 사용자 정의 스키마 타입을 재사용한다면 직접 정의한 구조체에 `SchemaType` 메서드를 추가하세요:

```go
type JobPosting struct {
	Title    string `json:"title"`
	Location string `json:"jobLocation,omitzero"`
}

func (JobPosting) SchemaType() string { return "JobPosting" }
```

<!-- Omit empty fields with `omitzero`, as `Location` does, rather than sending empty strings or `nil`. A schema containing an empty value fails the page with a `500`, and in [debug mode](errors.md#debug-mode) the error page names the empty value's path. -->
빈 문자열이나 `nil`을 보내는 대신 `Location`처럼 `omitzero`로 빈 필드를 생략하세요. 빈 값이 포함된 스키마는 페이지를 `500` 오류로 실패하게 하며, [debug mode](errors.md#debug-mode)에서는 오류 페이지에 빈 값의 경로가 표시됩니다.

<a name="testing-the-head"></a>
<!-- ## Testing the head -->
## Testing the head

<!-- In your [HTTP tests](testing.md), the head assertions inspect either the `<head>` of an HTML response or the `head` prop of an Inertia page, so the same assertions work for views and Inertia pages: -->
[HTTP tests](testing.md)에서 head 단언은 HTML 응답의 `<head>` 또는 Inertia 페이지의 `head` prop을 검사하므로, 동일한 단언을 뷰와 Inertia 페이지 모두에 사용할 수 있습니다.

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

<!--
| Assertion | What it checks |
| --- | --- |
| `AssertTitle(text)` | That the head contains a single `<title>` with the given text. |
| `AssertMeta(name, content)` | That a `<meta>` tag with the given `name` or `property` has the expected content. |
| `AssertMetaMissing(name)` | That the head has no `<meta>` tag with the given `name` or `property`, like `robots`. |
| `AssertLink(rel, href)` | That a `<link>` tag has the given `rel` and URL. |
| `AssertLinkMissing(rel)` | That the head has no `<link>` tag with the given `rel`, like `canonical` on an error page. |
| `AssertSchema(type)` | That a JSON-LD schema has the given `@type`, like `Product`. |
-->
| 검증 메서드 | 확인하는 내용 |
| --- | --- |
| `AssertTitle(text)` | head에 지정된 텍스트를 가진 `<title>`이 하나만 포함되어 있는지 확인합니다. |
| `AssertMeta(name, content)` | 지정된 `name` 또는 `property`을 가진 `<meta>` 태그에 예상한 내용이 있는지 확인합니다. |
| `AssertMetaMissing(name)` | head에 `robots`처럼 지정된 `name` 또는 `property`을 가진 `<meta>` 태그가 없는지 확인합니다. |
| `AssertLink(rel, href)` | `<link>` 태그에 지정된 `rel` 및 URL이 있는지 확인합니다. |
| `AssertLinkMissing(rel)` | 오류 페이지의 `canonical`처럼, head에 지정된 `rel`을 가진 `<link>` 태그가 없는지 확인합니다. |
| `AssertSchema(type)` | JSON-LD 스키마에 `Product`와 같은 지정된 `@type`이 있는지 확인합니다. |

<!-- To verify that a [partial reload](inertia.md#testing-partial-reloads) leaves out the `head` prop, reload the page and assert `AssertPropMissing("head")`: -->
[partial reload](inertia.md#testing-partial-reloads)이 `head` prop을 제외하는지 확인하려면 페이지를 다시 로드하고 `AssertPropMissing("head")`를 검증하세요:

```go
func TestReviewsReloadWithoutTheHead(t *testing.T) {
	client := tests.New(t)

	client.Get("/products/1").ReloadOnly("reviews").AssertPropMissing("head")
}
```
