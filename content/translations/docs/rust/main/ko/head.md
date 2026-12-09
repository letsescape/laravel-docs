<!-- # Head Metadata -->
# Head Metadata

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
- [Icons, hints, and other tags](#icons-hints-and-other-tags)
- [Structured data](#structured-data)
- [Metadata from packages](#metadata-from-packages)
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
- [Icons, hints, and other tags](#icons-hints-and-other-tags)
- [Structured data](#structured-data)
- [Metadata from packages](#metadata-from-packages)
- [Testing the head](#testing-the-head)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When someone finds your blog post in a search result or shares it in a chat, the title, description, and image they see come from the page's `<head>`. Each page needs its own, and crawlers read only the first HTML response, so the tags must be there before any JavaScript runs. `laravel::head` builds these tags on the server, for [views](views.md) and [Inertia](inertia.md) pages alike. -->
누군가 검색 결과에서 블로그 게시물을 찾거나 채팅에서 공유할 때 표시되는 제목, 설명, 이미지는 페이지의 `<head>`에서 가져옵니다. 각 페이지에는 고유한 메타데이터가 필요하며, 크롤러는 첫 번째 HTML 응답만 읽으므로 JavaScript가 실행되기 전에 태그가 있어야 합니다. `laravel::head`는 [views](views.md)와 [Inertia](inertia.md) 페이지 모두에 대해 서버에서 이러한 태그를 생성합니다.

<!-- You describe metadata with a `Head`. Your application sets defaults for every page, a route may add its own, and a handler adds the metadata that depends on the request. This handler sets a post's title, and a description from the post's `excerpt` column: -->
메타데이터는 `Head`로 정의합니다. 애플리케이션은 모든 페이지의 기본값을 설정하고, 라우트는 자체 메타데이터를 추가할 수 있으며, 핸들러는 요청에 따라 달라지는 메타데이터를 추가합니다. 다음 핸들러는 게시물의 제목을 설정하고, 게시물의 `excerpt` 열에서 설명을 가져와 설정합니다:

```rust
use laravel::head::{self, Head};
use laravel::prelude::*;
use laravel::view::View;

use crate::models::Post;

pub async fn show(post: Post) -> laravel::Result<View> {
    head::merge(Head::new().title(&post.title).description(&post.excerpt));

    Ok(view("posts.show", data! { post }))
}
```

<a name="rendering-the-head"></a>
<!-- ## Rendering the head -->
## Rendering the head

<!-- The application skeleton already renders the head in its Inertia root view. If you add a layout for your own views, render the head there too. -->
애플리케이션 스켈레톤은 이미 Inertia 루트 뷰에서 head를 렌더링합니다. 자체 뷰를 위한 레이아웃을 추가한다면 그곳에서도 head를 렌더링하세요.

<a name="in-views"></a>
<!-- ### In views -->
### In views

<!-- Call `head()` in your layout's `<head>`, after static tags such as `charset` and `viewport`: -->
레이아웃의 `<head>`에서 `charset` 및 `viewport` 같은 정적 태그 뒤에 `head()`를 호출하세요:

```html
<!-- resources/views/layouts/app.html -->

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    {{ head() }}
</head>
```

<!-- The head renders with the view, so call `head::merge` before your handler returns. Load your assets after the head with [`vite(..)`](templates.md#assets-with-vite). -->
head는 뷰와 함께 렌더링되므로 핸들러가 반환하기 전에 `head::merge`를 호출하세요. head 뒤에서 [`vite(..)`](templates.md#assets-with-vite)로 에셋을 로드하세요.

<a name="in-inertia-pages"></a>
<!-- ### In Inertia pages -->
### In Inertia pages

<!-- The [root view](inertia.md#the-root-view) renders the head with `{{ inertia_head }}` instead of `head()`. Each page also carries its tags in a `head` prop, so Inertia's client can update them as the user navigates. The skeleton turns this on with the client's `serverHead` option: -->
[root view](inertia.md#the-root-view)는 `head()` 대신 `{{ inertia_head }}`로 head를 렌더링합니다. 각 페이지는 `head` prop에도 태그를 담아 전달하므로, 사용자가 페이지를 이동할 때 Inertia 클라이언트가 태그를 업데이트할 수 있습니다. 스켈레톤은 클라이언트의 `serverHead` 옵션으로 이 기능을 활성화합니다:

```ts
createInertiaApp({
    serverHead: true,
    // ...
});
```

<!-- Leave out the client's `title` callback, because the server already renders your title through its [title template](#titles). Set the title, description, and social tags with `head::merge`, and keep Inertia's `<Head>` component for tags the server doesn't render. A `<title>` in `<Head>` wins once the page hydrates, while crawlers still read the server's title, so the two can disagree. -->
서버가 이미 자체 [title template](#titles)를 통해 제목을 렌더링하므로 클라이언트의 `title` 콜백은 생략하세요. 제목, 설명, 소셜 태그는 `head::merge`로 설정하고, 서버가 렌더링하지 않는 태그에는 Inertia의 `<Head>` 컴포넌트를 계속 사용하세요. 페이지가 하이드레이션되면 `<Head>`의 `<title>`가 우선 적용되지만, 크롤러는 여전히 서버의 제목을 읽으므로 두 제목이 서로 다를 수 있습니다.

<!-- A [partial reload](inertia.md#partial-reloads), such as `router.reload({ only: ['reviews'] })`, leaves the `head` prop out, so the page keeps its head while some of its props change. -->
`router.reload({ only: ['reviews'] })` 같은 [partial reload](inertia.md#partial-reloads)은 `head` prop을 제외하므로, 일부 prop이 변경되어도 페이지는 기존 head를 유지합니다.

<!-- If your pages already have a prop named `head`, the request fails with a `500`. Give the head's prop another name in `with_head`, with `head.inertia_prop("_head")`, and pass the same name to the client with `serverHead: '_head'`. -->
페이지에 이미 `head`이라는 prop이 있으면 요청이 `500` 오류로 실패합니다. `with_head`에서 `head.inertia_prop("_head")`으로 head의 prop에 다른 이름을 지정하고, `serverHead: '_head'`로 클라이언트에 같은 이름을 전달하세요.

<a name="setting-defaults"></a>
<!-- ## Setting defaults -->
## Setting defaults

<!-- Without any configuration, a page's title ends with your application's name, such as `About · Laravel`. Most sites also want a description, a canonical link, and social tags on every page. To set defaults for every page, call `with_head` in `src/app.rs`: -->
별도로 설정하지 않으면 페이지 제목은 `About · Laravel`처럼 애플리케이션 이름으로 끝납니다. 대부분의 사이트는 모든 페이지에 설명, 표준 링크, 소셜 태그도 필요로 합니다. 모든 페이지에 적용할 기본값을 설정하려면 `src/app.rs`에서 `with_head`을 호출하세요:

```rust
use laravel::head::{Head, OgType, TwitterCard};
use laravel::prelude::*;

Application::configure()
    .with_head(|head, config| {
        head.defaults(
            Head::new()
                .description("Build something great.")
                .canonical()
                .og_type(OgType::Website)
                .og_site_name(&config.app.name)
                .twitter_card(TwitterCard::SummaryLargeImage),
        );
    })
```

<!-- `canonical()` links to the current page's URL without its query string, so `/posts?utm_source=news` and `/posts` share one canonical URL. To keep some query parameters, such as the page number of a list, use `canonical_with_query(["page"])`. To link elsewhere, use `canonical_url("/posts/1")`. -->
`canonical()`은 쿼리 문자열을 제외한 현재 페이지의 URL로 연결하므로, `/posts?utm_source=news`과 `/posts`는 하나의 표준 URL을 공유합니다. 목록의 페이지 번호처럼 일부 쿼리 매개변수를 유지하려면 `canonical_with_query(["page"])`을 사용하세요. 다른 곳으로 연결하려면 `canonical_url("/posts/1")`을 사용하세요.

<a name="titles"></a>
<!-- ### Titles -->
### Titles

<!-- A page's title renders through the title template, where `%s` stands for the title. The template defaults to `%s · {app name}`, so `title("About")` renders `About · Laravel`. A page without a title uses your application's name alone. A title in the defaults renders as written, without the template, and replaces the application's name on pages that set no title of their own. -->
페이지 제목은 제목 템플릿을 통해 렌더링되며, `%s`은 제목을 나타냅니다. 템플릿의 기본값은 `%s · {app name}`이므로, `title("About")`는 `About · Laravel`으로 렌더링됩니다. 제목이 없는 페이지는 애플리케이션 이름만 사용합니다. 기본값에 지정된 제목은 템플릿 없이 작성된 그대로 렌더링되며, 자체 제목을 설정하지 않은 페이지에서는 애플리케이션 이름을 대체합니다.

<!-- To change the template, call `title_template` in the defaults, such as `title_template("%s | Laravel News")`. A route group may set its own, such as `title_template("%s · Admin")` for an admin area. To skip the template on one page, use `exact_title`. -->
템플릿을 변경하려면 기본값에서 `title_template("%s | Laravel News")`처럼 `title_template`을 호출하세요. 라우트 그룹은 관리자 영역에 `title_template("%s · Admin")`를 사용하는 것처럼 자체 템플릿을 설정할 수 있습니다. 특정 페이지에서 템플릿을 적용하지 않으려면 `exact_title`을 사용하세요.

<a name="error-pages"></a>
<!-- ### Error pages -->
### Error pages

<!-- Every error page gets its status reason as its title, such as `Not Found · Laravel`. Search engines shouldn't index error pages, and a missing page deserves a friendlier description. In `with_head`, `errors` adds metadata to every error page, and `error` adds metadata to one status: -->
모든 오류 페이지는 `Not Found · Laravel`처럼 해당 상태의 사유 문구를 제목으로 사용합니다. 검색 엔진은 오류 페이지를 색인하지 않아야 하며, 존재하지 않는 페이지에는 더 친절한 설명이 필요합니다. `with_head`에서 `errors`는 모든 오류 페이지에 메타데이터를 추가하고, `error`은 특정 상태에 메타데이터를 추가합니다:

```rust
use laravel::head::{Head, Robots};
use laravel::prelude::*;

Application::configure()
    .with_head(|head, _| {
        head.errors(Head::new().robots([Robots::NoIndex, Robots::Follow]));

        head.error(404, Head::new().description("The page you are looking for could not be found."));
    })
```

<!-- Error metadata wins over route and handler metadata. It applies to [error views](errors.md#error-pages), the [Inertia error page](inertia.md#error-pages), and your own [renderers](errors.md#rendering-errors). Error pages leave out the canonical link, unless the error metadata sets one. -->
오류 메타데이터는 라우트 및 핸들러 메타데이터보다 우선합니다. 이는 [error views](errors.md#error-pages), [Inertia error page](inertia.md#error-pages), 그리고 직접 작성한 [renderers](errors.md#rendering-errors)에 적용됩니다. 오류 페이지는 오류 메타데이터에 표준 링크가 설정되어 있지 않으면 표준 링크를 제외합니다.

<a name="metadata-for-routes"></a>
<!-- ## Metadata for routes -->
## Metadata for routes

<!-- Some pages have metadata you know ahead of time, such as a contact page's title, or a robots rule for a whole admin area. Routes, route groups, and resource routes take a `Head` with `with_head` in your route file: -->
문의 페이지의 제목이나 전체 관리자 영역에 적용할 로봇 규칙처럼 메타데이터를 미리 알 수 있는 페이지도 있습니다. 라우트 파일에서 라우트, 라우트 그룹, 리소스 라우트는 `with_head`을 통해 `Head`을 받습니다:

```rust
use laravel::head::{Head, Robots};

pub fn routes(route: &mut Router) {
    route.view("/contact", "contact").with_head(Head::new().title("Contact Us").description("Get in touch."));

    route.with_head(Head::new().robots(Robots::None)).prefix("/admin").group(|route| {
        route.get("/dashboard", admin::dashboard).with_head(Head::new().title("Dashboard"));
    });
}
```

<!-- Groups nest, and a route's metadata wins over its groups', as an inner group's wins over an outer group's. -->
그룹은 중첩되며, 라우트의 메타데이터는 해당 라우트가 속한 그룹의 메타데이터보다 우선하고, 내부 그룹의 메타데이터는 외부 그룹의 메타데이터보다 우선합니다.

<a name="metadata-for-a-page"></a>
<!-- ## Metadata for a page -->
## Metadata for a page

<!-- Most metadata depends on the request, such as the title of the post being viewed. `head::merge` adds metadata to the current request. Call it in a handler or a middleware before the response renders. You may call it more than once, and later calls win. This handler gives a post its social image from the post's `hero_url` and `hero_alt` columns, and hides unpublished posts from search engines: -->
조회 중인 게시물의 제목처럼 대부분의 메타데이터는 요청에 따라 달라집니다. `head::merge`은 현재 요청에 메타데이터를 추가합니다. 응답이 렌더링되기 전에 핸들러나 미들웨어에서 호출하세요. 여러 번 호출할 수 있으며, 나중에 호출한 값이 우선합니다. 이 핸들러는 게시물의 `hero_url` 및 `hero_alt` 열을 사용해 게시물의 소셜 이미지를 설정하고, 게시되지 않은 게시물을 검색 엔진에서 숨깁니다:

```rust
use laravel::head::{self, Head, OgImage, OgType};
use laravel::prelude::*;
use laravel::view::View;

use crate::models::Post;

pub async fn show(post: Post) -> laravel::Result<View> {
    head::merge(
        Head::new()
            .title(&post.title)
            .og_type(OgType::Article)
            .og_image(OgImage::new(&post.hero_url).alt(&post.hero_alt).size(1200, 630)),
    );

    if post.published_at.is_none() {
        head::merge(Head::new().hidden_from_robots());
    }

    Ok(view("posts.show", data! { post }))
}
```

<!-- `head::merge` takes anything that converts into a `Head`, so a model may describe its own page. Implement `From<&Post> for Head` next to your model, then call `head::merge(&post)` in the handler: -->
`head::merge`은 `Head`으로 변환할 수 있는 모든 값을 받으므로, 모델이 자신의 페이지를 정의할 수 있습니다. 모델 옆에 `From<&Post> for Head`을 구현한 다음 핸들러에서 `head::merge(&post)`을 호출하세요:

```rust
use laravel::head::Head;

impl From<&Post> for Head {
    fn from(post: &Post) -> Self {
        Head::new().title(&post.title).description(&post.excerpt)
    }
}
```

<a name="how-layers-combine"></a>
<!-- ### How layers combine -->
### How layers combine

<!-- From lowest to highest, the layers are: -->
우선순위가 낮은 순서부터 높은 순서까지 계층은 다음과 같습니다:

<!--
1. Your application's name as the title.
2. The defaults.
3. The route's groups, then the route.
4. Every `head::merge` call, in order.
5. On an error page, the status reason as the title, then `errors`, then `error(status)`.
-->
1. 제목으로 사용되는 애플리케이션 이름.
2. 기본값.
3. 라우트가 속한 그룹, 그다음 라우트.
4. 호출 순서대로 적용되는 모든 `head::merge` 호출.
5. 오류 페이지에서는 제목으로 사용되는 상태 사유, 그다음 `errors`, 그다음 `error(status)`.

<!-- For a single value, such as the title, the highest layer wins, and lower layers keep their other values. A route's description survives a handler that sets only the title. A value that may repeat, such as an alternate language, is replaced only when a higher layer adds the same one again. A page's Open Graph images replace the defaults' images, so a post's hero image doesn't sit next to the site's default image. The same goes for videos and audio files. -->
제목처럼 단일 값인 경우 가장 높은 계층의 값이 우선하며, 하위 계층은 나머지 값을 유지합니다. 핸들러가 제목만 설정하면 라우트의 설명은 유지됩니다. 대체 언어처럼 반복될 수 있는 값은 상위 계층에서 같은 값을 다시 추가할 때만 대체됩니다. 페이지의 Open Graph 이미지는 기본 이미지를 대체하므로, 게시물의 대표 이미지가 사이트의 기본 이미지와 나란히 표시되지 않습니다. 동영상과 오디오 파일도 마찬가지입니다.

<a name="open-graph-and-twitter"></a>
<!-- ## Open Graph and Twitter -->
## Open Graph and Twitter

<!-- When someone shares a link, the site that shows the preview reads the page's Open Graph and Twitter tags. With the [defaults above](#setting-defaults), the handler for `/posts/1` makes this call: -->
누군가 링크를 공유하면 미리보기를 표시하는 사이트는 페이지의 Open Graph 및 Twitter 태그를 읽습니다. [defaults above](#setting-defaults)을 사용하면 `/posts/1`의 핸들러는 다음과 같이 호출합니다:

```rust
use laravel::head::{self, Head, OgImage};

head::merge(
    Head::new()
        .title("Introducing head metadata")
        .description("A fluent API for document head metadata.")
        .og_image(OgImage::new("/images/social.jpg").alt("Introducing head metadata")),
);
```

<!-- The page's head then has these tags: -->
그러면 페이지의 head에 다음 태그가 포함됩니다:

```html
<title>Introducing head metadata · Laravel</title>
<meta name="description" content="A fluent API for document head metadata.">
<link rel="canonical" href="https://example.com/posts/1">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Laravel">
<meta property="og:title" content="Introducing head metadata · Laravel">
<meta property="og:description" content="A fluent API for document head metadata.">
<meta property="og:image" content="https://example.com/images/social.jpg">
<meta property="og:image:alt" content="Introducing head metadata">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Introducing head metadata · Laravel">
<meta name="twitter:description" content="A fluent API for document head metadata.">
<meta name="twitter:image" content="https://example.com/images/social.jpg">
<meta name="twitter:image:alt" content="Introducing head metadata">
```

<!-- Once a head has an Open Graph tag, `og:title` and `og:description` fall back to the page's title and description. Once it has a Twitter tag, such as the card from the defaults, the Twitter tags fall back to the Open Graph ones. You rarely set a value twice, and a value you set always wins over a fallback. To give social sites different text or a different image, use `og_title`, `og_description`, `twitter_title`, `twitter_description`, or `twitter_image`. -->
head에 Open Graph 태그가 있으면 `og:title`과 `og:description`은 값이 없을 때 페이지의 제목과 설명을 사용합니다. 기본값의 카드와 같은 Twitter 태그가 있으면 Twitter 태그는 값이 없을 때 Open Graph 태그의 값을 사용합니다. 같은 값을 두 번 설정할 일은 거의 없으며, 직접 설정한 값은 항상 대체 값보다 우선합니다. 소셜 사이트에 다른 텍스트나 이미지를 제공하려면 `og_title`, `og_description`, `twitter_title`, `twitter_description` 또는 `twitter_image`을 사용하세요.

<!-- A path, such as `/images/social.jpg`, becomes an absolute URL, because crawlers need one. -->
`/images/social.jpg`과 같은 경로는 크롤러에 절대 URL이 필요하므로 절대 URL로 변환됩니다.

<a name="icons-hints-and-other-tags"></a>
<!-- ## Icons, hints, and other tags -->
## Icons, hints, and other tags

<!-- Browsers also read the head for your site's icons, theme colors, and the fonts a page needs soon. `Head` has methods for these and the other common tags. Most applications set them once, in the defaults in `with_head`: -->
브라우저는 사이트의 아이콘, 테마 색상, 페이지에 곧 필요한 글꼴을 확인하기 위해서도 head를 읽습니다. `Head`에는 이러한 태그와 기타 일반적인 태그를 위한 메서드가 있습니다. 대부분의 애플리케이션은 `with_head`의 기본값에서 이를 한 번 설정합니다:

```rust
use laravel::head::{Feed, Head, Icon, ImageType, Link, Media, Preload};

head.defaults(
    Head::new()
        .theme_color("#ffffff")
        .theme_color_for(Media::Dark, "#111827")
        .icon(Icon::new("/favicon.svg").mime(ImageType::Svg))
        .apple_touch_icon(Icon::new("/apple-touch-icon.png").sizes("180x180"))
        .manifest("/site.webmanifest")
        .preconnect("https://fonts.bunny.net")
        .preload("/fonts/inter.woff2", Preload::Font)
        .alternate("fr", "https://example.com/fr/about")
        .feed(Feed::atom("/feed.atom").title("Laravel Atom"))
        .meta("format-detection", "telephone=no")
        .link(Link::new("search", "/opensearch.xml").attr("type", "application/opensearchdescription+xml")),
);
```

<!-- For a tag without a method of its own, use `meta` or `link`, as the last two lines do. -->
전용 메서드가 없는 태그에는 마지막 두 줄처럼 `meta` 또는 `link`을 사용하세요.

<!-- On a paginated list, add `prev_page("/posts?page=1")` and `next_page("/posts?page=3")`, and use `canonical_with_query(["page"])` so each page is its own canonical URL. -->
페이지가 나뉜 목록에서는 `prev_page("/posts?page=1")`과 `next_page("/posts?page=3")`을 추가하고, 각 페이지가 자체 표준 URL을 갖도록 `canonical_with_query(["page"])`를 사용하세요.

<a name="structured-data"></a>
<!-- ## Structured data -->
## Structured data

<!-- Search engines read JSON-LD structured data to show rich results, such as a product's price and stock next to its link. `schema` adds it to the head. The built-in types in `laravel::head::schema` are `Article`, `BlogPosting`, `Product`, `Offer`, `Brand`, `Breadcrumbs`, `Faq`, `Organization`, `Person`, `WebPage`, and `WebSite`: -->
검색 엔진은 JSON-LD 구조화 데이터를 읽어 제품 링크 옆에 가격과 재고를 표시하는 등의 리치 결과를 보여 줍니다. `schema`은 이를 head에 추가합니다. `laravel::head::schema`의 내장 타입은 `Article`, `BlogPosting`, `Product`, `Offer`, `Brand`, `Breadcrumbs`, `Faq`, `Organization`, `Person`, `WebPage`, `WebSite`입니다:

```rust
use laravel::head::schema::{Availability, Breadcrumbs, Offer, Product};
use laravel::head::{self, Head};

head::merge(
    Head::new()
        .schema(
            Product::new()
                .name("Running shoes")
                .offers(Offer::new().price(49.99).currency("USD").availability(Availability::InStock)),
        )
        .schema(Breadcrumbs::new().item("Home", "https://example.com").item("Shop", "https://example.com/shop")),
);
```

<!-- For any other schema.org type, `Thing` builds the value property by property, as in `Thing::new("Recipe").set("name", "Pancakes")`. For a type you use often, implement `Schema` for a `Serialize` struct: -->
그 밖의 schema.org 타입에는 `Thing`을 사용하여 `Thing::new("Recipe").set("name", "Pancakes")`처럼 속성별로 값을 구성합니다. 자주 사용하는 타입의 경우 `Serialize` 구조체에 `Schema`을 구현하세요:

```rust
use laravel::head::schema::Schema;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct JobPosting {
    title: String,
}

impl Schema for JobPosting {
    fn schema_type(&self) -> &str {
        "JobPosting"
    }
}
```

<!-- Leave out empty values, rather than passing an empty string or `None`. In [debug mode](configuration.md#debug-mode), a schema with an empty value fails the render with the path of the value. Otherwise, the head logs a warning and leaves the schema out. -->
빈 문자열이나 `None`을 전달하는 대신 빈 값은 생략하세요. [debug mode](configuration.md#debug-mode)에서는 스키마에 빈 값이 있으면 렌더링이 실패하며 해당 값의 경로가 표시됩니다. 그 외에는 head가 경고를 기록하고 해당 스키마를 제외합니다.

<a name="metadata-from-packages"></a>
<!-- ## Metadata from packages -->
## Metadata from packages

<!-- A [package](packages.md) may give every application that installs it defaults and error metadata, such as a theme color. Set them in the service provider's `register` method with `app.head()`: -->
[package](packages.md)은 이를 설치한 모든 애플리케이션에 테마 색상과 같은 기본값 및 오류 메타데이터를 제공할 수 있습니다. 서비스 프로바이더의 `register` 메서드에서 `app.head()`을 사용해 설정하세요:

```rust
use laravel::container::Registrar;
use laravel::head::Head;

fn register(&self, app: &mut Registrar) {
    app.head().defaults(Head::new().theme_color("#ffffff"));
}
```

<!-- The application's `with_head` runs after every package, so its settings win. -->
애플리케이션의 `with_head`은 모든 패키지 이후에 실행되므로 애플리케이션의 설정이 우선합니다.

<a name="testing-the-head"></a>
<!-- ## Testing the head -->
## Testing the head

<!-- `assert_head` reads the `<head>` of an HTML response, or the `head` prop of an Inertia visit, so one test covers views and Inertia pages alike: -->
`assert_head`은 HTML 응답의 `<head>` 또는 Inertia 방문의 `head` prop을 읽으므로 하나의 테스트로 뷰와 Inertia 페이지를 모두 테스트할 수 있습니다:

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn post_pages_have_social_tags(app: Application) {
    app.get("/posts/1")
        .await
        .assert_head()
        .title("Hello World · Laravel")
        .meta("og:title", "Hello World · Laravel")
        .link("canonical", "http://localhost/posts/1")
        .schema("BlogPosting")
        .missing("robots");
}
```

<!--
| Assertion | What it checks |
| --- | --- |
| `title(text)` | That the head has one `<title>`, with this text. |
| `meta(name, content)` | That a `<meta>` tag with this `name` or `property` has this content. |
| `link(rel, href)` | That a `<link>` tag has this `rel` and URL. |
| `schema(type)` | That a JSON-LD schema has this `@type`, such as `Product`. |
| `has(key)`, `missing(key)` | That a tag matches the key, or that none does, such as `robots`, `og:title`, or `canonical`. |
-->
| 단언 | 확인하는 내용 |
| --- | --- |
| `title(text)` | head에 이 텍스트를 가진 `<title>`이 하나 있는지 확인합니다. |
| `meta(name, content)` | 이 `name` 또는 `property`을 가진 `<meta>` 태그에 이 콘텐츠가 있는지 확인합니다. |
| `link(rel, href)` | `<link>` 태그에 지정된 `rel` 및 URL이 있는지 확인합니다. |
| `schema(type)` | JSON-LD 스키마에 `Product`와 같은 `@type`이 있는지 확인합니다. |
| `has(key)`, `missing(key)` | `robots`, `og:title` 또는 `canonical`와 같은 키와 일치하는 태그가 있는지 또는 없는지 확인합니다. |

<!-- To check that a [partial reload](inertia.md#testing-partial-reloads) leaves the `head` prop out, reload the page: -->
[partial reload](inertia.md#testing-partial-reloads)이 `head` prop을 제외하는지 확인하려면 페이지를 다시 로드하세요:

```rust
#[laravel::test]
async fn reviews_reload_without_the_head(app: Application) {
    app.get("/posts/1")
        .await
        .assert_inertia()
        .reload_only(&["reviews"])
        .await
        .missing("head");
}
```
