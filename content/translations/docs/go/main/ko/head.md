<!-- # Head metadata -->
# Head metadata

<!--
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
-->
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
<!-- ## Introduction -->
## Introduction

<!-- When someone finds your blog post in a search result or shares it in a chat, the title, description, and image they see come from the page's `<head>`. Each page needs its own tags, and crawlers read only the first HTML response, so the tags must be there before any JavaScript runs. The `head` package builds these tags on the server, for [views](views.md) and [Inertia](inertia.md) pages alike. -->
누군가 검색 결과에서 블로그 게시물을 찾거나 채팅에서 공유할 때 표시되는 제목, 설명, 이미지는 페이지의 `<head>`에서 가져옵니다. 각 페이지에는 고유한 태그가 필요하며, 크롤러는 첫 번째 HTML 응답만 읽으므로 JavaScript가 실행되기 전에 태그가 있어야 합니다. `head` 패키지는 [views](views.md) 페이지와 [Inertia](inertia.md) 페이지 모두에 대해 서버에서 이러한 태그를 생성합니다.

<!-- You describe metadata with a `head.Head`. Your application sets defaults for every page, a route may add its own metadata, and a handler adds the metadata that depends on the request. For example, this handler gives each post's page the post's title, and tells social sites that the page is an article: -->
메타데이터는 `head.Head`로 정의합니다. 애플리케이션은 모든 페이지의 기본값을 설정하고, 라우트는 자체 메타데이터를 추가할 수 있으며, 핸들러는 요청에 따라 달라지는 메타데이터를 추가합니다. 예를 들어, 이 핸들러는 각 게시물 페이지의 제목을 해당 게시물의 제목으로 지정하고, 소셜 사이트에 해당 페이지가 아티클임을 알립니다:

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
<!-- ## Rendering the head -->
## Rendering the head

<!-- In new applications, the Inertia root view already renders the head. If you write a layout for your own views, render the head there too. -->
새 애플리케이션에서는 Inertia 루트 뷰가 이미 head를 렌더링합니다. 자체 뷰를 위한 레이아웃을 작성한다면 그곳에서도 head를 렌더링하세요.

<a name="in-views"></a>
<!-- ### In views -->
### In views

<!-- Call `head` inside your layout's `<head>` element, after the tags that are the same on every page, such as `charset` and `viewport`: -->
레이아웃의 `<head>` 요소 안에서 `charset` 및 `viewport`처럼 모든 페이지에 공통으로 적용되는 태그 뒤에 `head`를 호출하세요:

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

<!-- The head renders with the view, so call `head.Merge` before your handler returns. A view may also pass a title to `head`, as in `{{head "Users"}}`. The title renders through the [title template](#titles), and Laravel uses it in place of any title your handler merged. To learn how a page sets that title from inside a layout, check out the templates guide's section on [layouts](templates.md#layouts). -->
head는 뷰와 함께 렌더링되므로 핸들러가 반환하기 전에 `head.Merge`를 호출하세요. 뷰에서도 `{{head "Users"}}`처럼 `head`에 제목을 전달할 수 있습니다. 제목은 [title template](#titles)를 통해 렌더링되며, Laravel은 핸들러에서 병합한 제목 대신 이 제목을 사용합니다. 페이지가 레이아웃 내부에서 이 제목을 설정하는 방법은 템플릿 가이드의 [layouts](templates.md#layouts) 섹션을 참고하세요.

<a name="in-inertia-pages"></a>
<!-- ### In Inertia pages -->
### In Inertia pages

<!-- Inertia's [root view](inertia.md#the-root-view) renders the head with `{{.Head}}`. Each page also carries its tags in a `head` prop, so Inertia's client can update the document's head as the visitor navigates. New applications turn this on with the client's `serverHead` option in `resources/js/app.tsx`: -->
Inertia의 [root view](inertia.md#the-root-view)는 `{{.Head}}`로 head를 렌더링합니다. 각 페이지는 `head` prop에도 태그를 담아 전달하므로, 방문자가 페이지를 이동할 때 Inertia 클라이언트가 문서의 head를 업데이트할 수 있습니다. 새 애플리케이션에서는 `resources/js/app.tsx`에서 클라이언트의 `serverHead` 옵션으로 이 기능을 활성화합니다:

```ts
createInertiaApp({
    serverHead: true,
    // ...
});
```

<!-- Leave out the client's `title` callback, because the server already renders your title through the [title template](#titles). Set the title, description, and social tags with `head.Merge`, and keep Inertia's `<Head>` component for tags the server doesn't render. If both set a `<title>`, the client's title replaces the server's once the page hydrates, while crawlers still read the server's title, so the two can disagree. -->
서버가 이미 [title template](#titles)를 통해 제목을 렌더링하므로 클라이언트의 `title` 콜백은 생략하세요. 제목, 설명, 소셜 태그는 `head.Merge`로 설정하고, Inertia의 `<Head>` 컴포넌트는 서버가 렌더링하지 않는 태그에 사용하세요. 양쪽 모두 `<title>`를 설정하면 페이지가 하이드레이션된 후 클라이언트의 제목이 서버의 제목을 대체하지만, 크롤러는 여전히 서버의 제목을 읽으므로 두 제목이 서로 다를 수 있습니다.

<!-- For the same reason, don't render React's own `<title>` element in a page component. -->
같은 이유로 페이지 컴포넌트에서 React 자체의 `<title>` 요소를 렌더링하지 마세요.

<!-- A [partial reload](inertia.md#lazy-deferred-and-other-props), such as `router.reload({ only: ['reviews'] })`, leaves out the `head` prop, so the page keeps its head while some of its props change. Because Laravel sends the head as the `head` prop, a page prop or shared prop of your own named `head` fails the request with a `500`, so give yours another name. -->
`router.reload({ only: ['reviews'] })`와 같은 [partial reload](inertia.md#lazy-deferred-and-other-props)는 `head` prop을 생략하므로, 일부 prop이 변경되는 동안에도 페이지는 head를 유지합니다. Laravel은 head를 `head` prop으로 전송하므로, 직접 정의한 페이지 prop이나 공유 prop의 이름이 `head`이면 요청이 `500` 오류로 실패합니다. 따라서 다른 이름을 사용하세요.

<a name="setting-defaults"></a>
<!-- ## Setting defaults -->
## Setting defaults

<!-- Without any configuration, each page's title ends with your application's name, such as `About · Laravel`. Most sites also want a description, a canonical link, and social tags on every page. To set those defaults, give the `Head` option in `bootstrap/app.go` a `head.Config`: -->
별도로 설정하지 않으면 각 페이지의 제목은 `About · Laravel`처럼 애플리케이션 이름으로 끝납니다. 대부분의 사이트는 모든 페이지에 설명, 표준 링크, 소셜 태그도 필요합니다. 이러한 기본값을 설정하려면 `bootstrap/app.go`의 `Head` 옵션에 `head.Config`를 지정하세요:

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

<!-- `head.CurrentURL()` links to the current page's URL without its query string, so `/posts?utm_source=news` and `/posts` share one canonical URL. To keep some query parameters, such as the page number of a list, name them, as in `head.CurrentURL("page")`. To link elsewhere, use `head.CanonicalURL("/posts/1")`. -->
`head.CurrentURL()`는 쿼리 문자열을 제외한 현재 페이지의 URL로 연결하므로, `/posts?utm_source=news`와 `/posts`는 하나의 표준 URL을 공유합니다. 목록의 페이지 번호처럼 일부 쿼리 매개변수를 유지하려면 `head.CurrentURL("page")`처럼 해당 이름을 지정하세요. 다른 곳으로 연결하려면 `head.CanonicalURL("/posts/1")`를 사용하세요.

<a name="titles"></a>
<!-- ### Titles -->
### Titles

<!-- A page's title renders through the title template, where `%s` stands for the title. The template defaults to `%s · ` followed by your application's name, so a page titled `About` renders `About · Laravel`. A page without a title uses your application's name alone. A title in the defaults renders as written, without the template, and replaces the application's name on pages that set no title of their own. -->
페이지 제목은 제목 템플릿을 통해 렌더링되며, 여기서 `%s`는 제목을 나타냅니다. 기본 템플릿은 `%s · ` 뒤에 애플리케이션 이름이 붙는 형태이므로, 제목이 `About`인 페이지는 `About · Laravel`로 렌더링됩니다. 제목이 없는 페이지는 애플리케이션 이름만 사용합니다. 기본값에 지정된 제목은 템플릿 없이 작성된 그대로 렌더링되며, 자체 제목을 설정하지 않은 페이지에서 애플리케이션 이름을 대신합니다.

<!-- To change the template for every page, set `TitleTemplate` in the defaults. A [route group](#metadata-for-routes) may set its own template, such as `"%s · Admin"` for an admin area, and a template of `"%s"` renders titles as written: -->
모든 페이지의 템플릿을 변경하려면 기본값에 `TitleTemplate`를 설정하세요. [route group](#metadata-for-routes)는 관리자 영역의 `"%s · Admin"`처럼 자체 템플릿을 설정할 수 있으며, 템플릿을 `"%s"`로 지정하면 제목이 작성된 그대로 렌더링됩니다:

```go
Defaults: head.Head{
	TitleTemplate: "%s | Laravel News",
},
```

<a name="error-pages"></a>
<!-- ### Error pages -->
### Error pages

<!-- Every error page gets its status's text as its title, such as `Not Found · Laravel`. Search engines shouldn't index error pages, and a missing page deserves a friendlier description. To set metadata for error pages, give `head.Config` an `Errors` function, which receives the response's status and returns the error page's metadata: -->
모든 오류 페이지는 `Not Found · Laravel`처럼 해당 상태의 텍스트를 제목으로 사용합니다. 검색 엔진은 오류 페이지를 색인하지 않아야 하며, 찾을 수 없는 페이지에는 더 친절한 설명이 필요합니다. 오류 페이지의 메타데이터를 설정하려면 `head.Config`에 `Errors` 함수를 지정하세요. 이 함수는 응답 상태를 받아 오류 페이지의 메타데이터를 반환합니다:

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

<!-- On an error page, Laravel uses the error metadata in place of the route's and the handler's. The error metadata applies to your [error views](views.md#error-pages) and to the [Inertia error page](inertia.md#error-pages). Error pages leave out the canonical link, unless the error metadata sets one. -->
오류 페이지에서 Laravel은 라우트와 핸들러의 메타데이터 대신 오류 메타데이터를 사용합니다. 오류 메타데이터는 사용자의 [error views](views.md#error-pages) 및 [Inertia error page](inertia.md#error-pages)에 적용됩니다. 오류 메타데이터에 표준 링크를 설정하지 않으면 오류 페이지에서는 표준 링크를 생략합니다.

<a name="metadata-for-routes"></a>
<!-- ## Metadata for routes -->
## Metadata for routes

<!-- Sometimes you know a page's metadata ahead of time, such as a contact page's title, or a robots rule for a whole admin area. Rather than set that metadata in a handler, attach a `head.Head` to the route or route group with `WithHead` in `routes/web.go`: -->
연락처 페이지의 제목이나 전체 관리자 영역에 적용할 robots 규칙처럼 페이지의 메타데이터를 미리 알고 있는 경우가 있습니다. 핸들러에서 해당 메타데이터를 설정하는 대신, `routes/web.go`에서 `WithHead`을 사용해 라우트나 라우트 그룹에 `head.Head`을 연결하세요:

```go
route.View("/contact", "contact", nil).WithHead(head.Head{Title: "Contact Us", Description: "Get in touch."})

admin := route.Prefix("/admin").WithHead(head.Head{Robots: "noindex, nofollow", TitleTemplate: "%s · Admin"})
admin.Get("/dashboard", dashboard.Show).WithHead(head.Head{Title: "Dashboard"})
```

<!-- When a route and its group both set the same tag, such as the title, Laravel uses the route's value. When an inner group and an outer group set the same tag, Laravel uses the inner group's value. A handler can still change any tag for its own page by calling `head.Merge`. -->
라우트와 해당 그룹이 제목처럼 동일한 태그를 모두 설정하면 Laravel은 라우트의 값을 사용합니다. 내부 그룹과 외부 그룹이 동일한 태그를 설정하면 Laravel은 내부 그룹의 값을 사용합니다. 핸들러는 여전히 `head.Merge`을 호출하여 자체 페이지의 모든 태그를 변경할 수 있습니다.

<a name="metadata-for-a-page"></a>
<!-- ## Metadata for a page -->
## Metadata for a page

<!-- Most metadata depends on the request, such as the title of the post being viewed. `head.Merge` adds metadata to the current request's page. Call `head.Merge` before the response renders, with `r` in a handler or a middleware, or with the `ctx` that a handler passes to a function of your own. You may call it more than once, and a later call's values replace an earlier call's. For example, this handler gives a post its social image, and hides unpublished posts from search engines: -->
대부분의 메타데이터는 조회 중인 게시물의 제목처럼 요청에 따라 달라집니다. `head.Merge`은 현재 요청의 페이지에 메타데이터를 추가합니다. 응답이 렌더링되기 전에 핸들러나 미들웨어에서 `r`로, 또는 핸들러가 직접 작성한 함수에 전달하는 `ctx`으로 `head.Merge`을 호출하세요. 여러 번 호출할 수 있으며, 나중에 호출한 값이 이전에 호출한 값을 대체합니다. 예를 들어, 다음 핸들러는 게시물에 소셜 이미지를 지정하고 게시되지 않은 게시물을 검색 엔진에서 숨깁니다:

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

<!-- When several handlers describe the same model, you may give the model a method that returns its `head.Head`, and pass the method's result to `head.Merge`: -->
여러 핸들러가 동일한 모델을 설명하는 경우, 모델에 해당 `head.Head`을 반환하는 메서드를 정의하고 그 메서드의 결과를 `head.Merge`에 전달할 수 있습니다:

```go
func (p Post) Head() head.Head {
	return head.Head{Title: p.Title, Description: p.Summary, Type: "article"}
}
```

```go
head.Merge(r, post.Head())
```

<a name="how-layers-combine"></a>
<!-- ### How layers combine -->
### How layers combine

<!-- Laravel combines a page's metadata from these layers, from lowest priority to highest: -->
Laravel은 다음 계층의 메타데이터를 우선순위가 낮은 것부터 높은 순서로 결합하여 페이지의 메타데이터를 구성합니다:

<!--
1. Your application's name, used as the title when nothing else sets one.
2. The defaults in `head.Config`.
3. The metadata on the route's groups, followed by the metadata on the route itself.
4. Each `head.Merge` call during the request, in the order you made them.
5. The title that a view passes to `head`, as in `{{head "Users"}}`.
6. On an error page, the status's text as the title, followed by the metadata from the `Errors` function.
-->
1. 애플리케이션의 이름. 다른 곳에서 제목을 설정하지 않으면 제목으로 사용됩니다.
2. `head.Config`의 기본값.
3. 라우트 그룹의 메타데이터, 그다음 라우트 자체의 메타데이터.
4. 요청 중 이루어진 각 `head.Merge` 호출. 호출한 순서대로 적용됩니다.
5. `{{head "Users"}}`처럼 뷰가 `head`에 전달하는 제목.
6. 오류 페이지에서는 상태 텍스트를 제목으로 사용한 다음, `Errors` 함수의 메타데이터를 적용합니다.

<!-- For each field, Laravel uses the value from the highest layer that sets it, and keeps the lower layers' other fields. So a route's description stays in place when a handler sets only the title. A layer's `Images` replace the lower layers' images, so a post's hero image doesn't appear next to your site's default image. A `Meta` entry replaces a lower layer's entry with the same name, and a link replaces a lower layer's link with the same `Rel` and `Hreflang`. Other entries and links add to the ones below. -->
각 필드에 대해 Laravel은 해당 필드를 설정하는 가장 높은 계층의 값을 사용하고, 하위 계층의 다른 필드는 유지합니다. 따라서 핸들러가 제목만 설정하면 라우트의 설명은 그대로 유지됩니다. 계층의 `Images`은 하위 계층의 이미지를 대체하므로, 게시물의 대표 이미지가 사이트의 기본 이미지 옆에 표시되지 않습니다. `Meta` 항목은 이름이 같은 하위 계층의 항목을 대체하고, 링크는 `Rel`과 `Hreflang`이 같은 하위 계층의 링크를 대체합니다. 그 밖의 항목과 링크는 하위 계층의 항목과 링크에 추가됩니다.

<a name="open-graph-and-twitter"></a>
<!-- ## Open Graph and Twitter -->
## Open Graph and Twitter

<!-- When someone shares a link, the site that shows the preview reads the page's Open Graph and Twitter tags. For example, with the [defaults set earlier](#setting-defaults), suppose the handler for `/posts/1` makes this call: -->
누군가 링크를 공유하면 미리보기를 표시하는 사이트는 해당 페이지의 Open Graph 및 Twitter 태그를 읽습니다. 예를 들어, [defaults set earlier](#setting-defaults)을 사용하며 `/posts/1`의 핸들러가 다음과 같이 호출한다고 가정해 보겠습니다:

```go
head.Merge(r, head.Head{
	Title:       "Introducing head metadata",
	Description: "Titles and social tags for every page.",
	Images:      []head.Image{{URL: "/images/social.jpg", Alt: "Introducing head metadata"}},
})
```

<!-- The page's head then has these tags: -->
그러면 페이지의 head에 다음 태그가 포함됩니다:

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

<!-- Once a page has an Open Graph field, such as `Type`, `og:title` and `og:description` come from the page's title and description. Once the page has a `TwitterCard`, the Twitter tags come from the Open Graph tags, so you rarely set a value twice. To give social sites different text, set the tag in `Meta`, and the Twitter tags follow it: -->
페이지에 `Type` 같은 Open Graph 필드가 있으면 `og:title`과 `og:description`는 페이지의 제목과 설명에서 가져옵니다. 페이지에 `TwitterCard`가 있으면 Twitter 태그는 Open Graph 태그에서 가져오므로 같은 값을 두 번 설정할 일은 거의 없습니다. 소셜 사이트에 다른 텍스트를 표시하려면 `Meta`에 해당 태그를 설정하면 됩니다. Twitter 태그도 이를 따릅니다:

```go
head.Merge(r, head.Head{Meta: map[string]string{"og:title": "Read this first"}})
```

<!-- Laravel turns an image path, such as `/images/social.jpg`, into a full URL, because crawlers need one. -->
크롤러에는 전체 URL이 필요하므로 Laravel은 `/images/social.jpg` 같은 이미지 경로를 전체 URL로 변환합니다.

<a name="other-tags"></a>
<!-- ## Other tags -->
## Other tags

<!-- If a page needs another `<meta>` tag that changes from page to page, such as an article's author, add the tag to `Meta` by name. Open Graph names, such as `og:locale` and `article:author`, render with a `property` attribute, and other names render with a `name` attribute: -->
페이지에 글 작성자처럼 페이지마다 달라지는 다른 `<meta>` 태그가 필요하다면 이름을 지정하여 `Meta`에 태그를 추가하세요. `og:locale`와 `article:author` 같은 Open Graph 이름은 `property` 속성으로 렌더링되고, 다른 이름은 `name` 속성으로 렌더링됩니다:

```go
head.Merge(r, head.Head{Meta: map[string]string{
	"article:author": post.Author,
	"twitter:site":   "@laravelphp",
}})
```

<!-- `Links` adds `<link>` tags, such as links to the page in other languages, or to the previous and next pages of a list. On a list, also use `head.CurrentURL("page")`, so each page of the list keeps its `?page=` parameter in its canonical URL: -->
`Links`는 다른 언어로 된 페이지 링크나 목록의 이전 및 다음 페이지 링크 같은 `<link>` 태그를 추가합니다. 목록에서는 `head.CurrentURL("page")`도 사용하여 목록의 각 페이지가 표준 URL에 `?page=` 매개변수를 유지하도록 하세요:

```go
head.Merge(r, head.Head{
	Canonical: head.CurrentURL("page"),
	Links: []head.Link{
		{Rel: "alternate", Href: "/fr/posts", Hreflang: "fr"},
		{Rel: "next", Href: "/posts?page=3"},
	},
})
```

<!-- Tags that are the same on every page, such as your icons, theme color, and font preloads, belong in your layout or root view as plain HTML, as `resources/views/app.html` does for its favicon in new applications. -->
아이콘, 테마 색상, 글꼴 사전 로드처럼 모든 페이지에서 동일한 태그는 일반 HTML로 레이아웃이나 루트 뷰에 넣습니다. `resources/views/app.html`도 새 애플리케이션에서 파비콘을 이렇게 처리합니다.

<a name="structured-data"></a>
<!-- ## Structured data -->
## Structured data

<!-- Search engines read JSON-LD structured data to show rich results, such as a product's price and stock next to its search listing, or a page's breadcrumbs in place of its URL. Add the data to a page's `Schemas`, and each schema renders as a `<script type="application/ld+json">` tag in the head. The `head/jsonld` package has types for `Article`, `BlogPosting`, `Product`, `Offer`, `Brand`, `Breadcrumbs`, `FAQ`, `Organization`, `Person`, `WebPage`, and `WebSite`: -->
검색 엔진은 JSON-LD 구조화 데이터를 읽어 검색 결과 항목 옆에 제품의 가격과 재고를 표시하거나 URL 대신 페이지의 탐색 경로를 표시하는 등의 리치 결과를 제공합니다. 페이지의 `Schemas`에 데이터를 추가하면 각 스키마가 head에서 `<script type="application/ld+json">` 태그로 렌더링됩니다. `head/jsonld` 패키지는 `Article`, `BlogPosting`, `Product`, `Offer`, `Brand`, `Breadcrumbs`, `FAQ`, `Organization`, `Person`, `WebPage`, `WebSite` 타입을 제공합니다:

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

<!-- A layer's schemas add to the lower layers' schemas, so you may describe your site once with a `jsonld.WebSite` in the [defaults](#setting-defaults), and each page adds its own. -->
한 계층의 스키마는 하위 계층의 스키마에 추가되므로 [defaults](#setting-defaults)에서 `jsonld.WebSite`로 사이트를 한 번 설명하고, 각 페이지에서 자체 스키마를 추가할 수 있습니다.

<!-- For another schema.org type, use a `jsonld.Thing` with the type under `@type`, such as `jsonld.Thing{"@type": "Recipe", "name": "Pancakes"}`. If you use a type in several places, give a struct of your own a `SchemaType` method instead: -->
다른 schema.org 타입을 사용하려면 `@type` 아래에 타입을 지정한 `jsonld.Thing`을 사용하세요. 예를 들면 `jsonld.Thing{"@type": "Recipe", "name": "Pancakes"}`입니다. 여러 곳에서 같은 타입을 사용한다면 대신 직접 정의한 구조체에 `SchemaType` 메서드를 추가하세요:

```go
type JobPosting struct {
	Title    string `json:"title"`
	Location string `json:"jobLocation,omitzero"`
}

func (JobPosting) SchemaType() string { return "JobPosting" }
```

<!-- Leave empty fields out with `omitzero`, as `Location` does, rather than sending an empty string. A schema with an empty or null value fails the page with a `500` that names the value's path, so a product without a price doesn't reach search engines as a broken listing. -->
빈 문자열을 보내는 대신, `Location`처럼 `omitzero`을 사용해 빈 필드를 제외하세요. 비어 있거나 null인 값이 있는 스키마는 해당 값의 경로를 명시하는 `500`으로 페이지를 실패 처리하므로, 가격이 없는 상품이 잘못된 목록 항목으로 검색 엔진에 전달되지 않습니다.

<a name="testing-the-head"></a>
<!-- ## Testing the head -->
## Testing the head

<!-- In your [HTTP tests](testing.md), you may check a page's title, tags, and links. The head assertions read the `<head>` of an HTML response, or the `head` prop of an Inertia visit, so one test works for views and Inertia pages alike: -->
[HTTP tests](testing.md)에서 페이지의 제목, 태그, 링크를 확인할 수 있습니다. head 어설션은 HTML 응답의 `<head>` 또는 Inertia 방문의 `head` prop을 읽으므로, 하나의 테스트를 뷰와 Inertia 페이지에 동일하게 사용할 수 있습니다:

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
| `AssertTitle(text)` | That the head has one `<title>`, with this text. |
| `AssertMeta(name, content)` | That the `<meta>` tag with this `name` or `property` has this content. |
| `AssertMetaMissing(name)` | That the head has no `<meta>` tag with this `name` or `property`. |
| `AssertLink(rel, href)` | That a `<link>` tag has this `rel` and URL. |
-->
| 검증 메서드 | 확인 사항 |
| --- | --- |
| `AssertTitle(text)` | head에 이 텍스트를 가진 `<title>`이 하나 있는지 확인합니다. |
| `AssertMeta(name, content)` | 이 `name` 또는 `property`을 가진 `<meta>` 태그에 이 내용이 있는지 확인합니다. |
| `AssertMetaMissing(name)` | head에 이 `name` 또는 `property`을 가진 `<meta>` 태그가 없는지 확인합니다. |
| `AssertLink(rel, href)` | `<link>` 태그에 이 `rel` 및 URL이 있는지 확인합니다. |
