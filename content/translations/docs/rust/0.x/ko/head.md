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

<!-- When someone discovers one of your products in a search result or shares a link in a chat, the title, description, and preview image come from the document's `<head>`. Because search crawlers and link previews read the initial HTML response before any JavaScript executes, those tags need to be rendered on the server. `laravel::head` builds document head metadata on the server for both [views](views.md) and [Inertia](inertia.md) pages. -->
검색 결과에서 제품을 발견하거나 채팅에 링크를 공유할 때 나타나는 제목, 설명과 미리보기 이미지는 문서의 `<head>`에서 가져옵니다. 검색 크롤러와 링크 미리보기는 JavaScript가 실행되기 전의 최초 HTML 응답을 읽으므로 이 태그들을 서버에서 렌더링해야 합니다. `laravel::head`는 [views](views.md)와 [Inertia](inertia.md) 페이지 모두의 문서 헤드 메타데이터를 서버에서 구성합니다.

<!-- You describe metadata with a `Head` value. Your application sets global defaults, routes may add static metadata, and handlers merge request-specific metadata before returning a response. For example, this handler sets a product's title and description from its model fields: -->
메타데이터는 `Head` 값으로 표현합니다. 애플리케이션에서 전역 기본값을 설정하고, 라우트에서 정적 메타데이터를 추가한 뒤, 핸들러에서 요청별 메타데이터를 병합하고 응답을 반환할 수 있습니다. 예를 들어 다음 핸들러는 모델 필드에서 제품의 제목과 설명을 설정합니다.

```rust
use laravel::head::{self, Head};
use laravel::prelude::*;
use laravel::view::View;

use crate::models::Product;

pub async fn show(product: Product) -> laravel::Result<View> {
    head::merge(Head::new().title(&product.name).description(&product.summary));

    Ok(view("products.show", data! { product }))
}
```

<a name="rendering-the-head"></a>
<!-- ## Rendering the head -->
## Rendering the head

<!-- New applications already render head metadata in Inertia's root view. If you create a layout for server-rendered views, include the head helper there as well. -->
새 애플리케이션은 Inertia의 루트 뷰에서 헤드 메타데이터를 이미 렌더링합니다. 서버 렌더링 뷰의 레이아웃을 만든다면 그곳에도 헤드 헬퍼를 포함합니다.

<a name="in-views"></a>
<!-- ### In views -->
### In views

<!-- Call `head()` inside your layout's `<head>`, right after static tags like `charset` and `viewport`: -->
레이아웃의 `<head>` 안에서 `charset` 및 `viewport` 같은 정적 태그 바로 뒤에 `head()`을 호출하세요:

```html
<!-- resources/views/layouts/app.html -->

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    {{ head() }}
</head>
```

<!-- Because the head renders alongside the view, call `head::merge` before your handler returns. Load your stylesheets and scripts after `{{ head() }}` with [`vite(..)`](templates.md#assets-with-vite). -->
헤드는 뷰와 함께 렌더링되므로 핸들러가 반환하기 전에 `head::merge`를 호출합니다. 스타일시트와 스크립트는 `{{ head() }}` 뒤에서 [`vite(..)`](templates.md#assets-with-vite)로 로드합니다.

<a name="in-inertia-pages"></a>
<!-- ### In Inertia pages -->
### In Inertia pages

<!-- Inertia's [root view](inertia.md#the-root-view) renders the head with `{{ inertia_head }}` instead of `head()`. Laravel also includes the page's tags in a `head` prop so Inertia's client updates the document head as users navigate between pages. New applications enable this with the `serverHead` option in `resources/js/app.tsx`: -->
Inertia의 [root view](inertia.md#the-root-view)는 `head()` 대신 `{{ inertia_head }}`로 헤드를 렌더링합니다. Laravel은 페이지 태그를 `head` prop에도 포함해 페이지 이동 시 Inertia 클라이언트가 문서 헤드를 갱신하도록 합니다. 새 애플리케이션은 `resources/js/app.tsx`의 `serverHead` 옵션으로 이 기능을 활성화합니다.

```ts
createInertiaApp({
    serverHead: true,
    // ...
});
```

<!-- Leave out Inertia's client-side `title` callback, because Laravel already applies your [title template](#titles) on the server. Set titles, descriptions, and social tags with `head::merge`, and reserve Inertia's `<Head>` component for tags the server doesn't render (if both set `<title>`, the client overwrites the title after hydration while crawlers still see the server's title). -->
Laravel이 이미 서버에서 [title template](#titles)을 적용하므로 Inertia의 클라이언트 측 `title` 콜백은 생략하세요. 제목, 설명, 소셜 태그는 `head::merge`로 설정하고, Inertia의 `<Head>` 컴포넌트는 서버에서 렌더링하지 않는 태그에만 사용하세요(양쪽 모두 `<title>`을 설정하면 하이드레이션 후 클라이언트가 제목을 덮어쓰지만, 크롤러에는 여전히 서버의 제목이 보입니다).

<!-- A [partial reload](inertia.md#lazy-deferred-and-other-props) (for example, `router.reload({ only: ['reviews'] })`) omits the `head` prop so the page keeps its existing head tags while refreshing other props. -->
[partial reload](inertia.md#lazy-deferred-and-other-props)(예: `router.reload({ only: ['reviews'] })`)는 `head` prop을 생략하므로 페이지는 다른 prop을 새로 고치는 동안 기존 head 태그를 유지합니다.

<a name="setting-defaults"></a>
<!-- ## Setting defaults -->
## Setting defaults

<!-- Out of the box, Laravel appends your application's name to every page title (`About · Laravel`). Most applications also want a default description, canonical URL, and social tags on every page. Configure defaults inside `with_head` in `src/app.rs`: -->
Laravel은 기본적으로 모든 페이지 제목에 애플리케이션 이름을 덧붙입니다(`About · Laravel`). 대부분의 애플리케이션에서는 모든 페이지에 기본 설명, 대표 URL, 소셜 태그도 필요합니다. `src/app.rs`의 `with_head` 안에서 기본값을 설정하세요:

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

<!-- `canonical()` outputs a `<link rel="canonical">` tag for the current URL without its query string, so `/products?utm_source=news` and `/products` share one canonical URL. To preserve specific query parameters like pagination, use `canonical_with_query(["page"])`. To point at a different URL altogether, use `canonical_url("/products/1")`. -->
`canonical()`은 현재 URL에서 쿼리 문자열을 제외한 URL에 대한 `<link rel="canonical">` 태그를 출력하므로 `/products?utm_source=news`와 `/products`는 하나의 대표 URL을 공유합니다. 페이지네이션과 같은 특정 쿼리 매개변수를 유지하려면 `canonical_with_query(["page"])`를 사용하세요. 완전히 다른 URL을 가리키려면 `canonical_url("/products/1")`를 사용하세요.

<a name="titles"></a>
<!-- ### Titles -->
### Titles

<!-- Page titles are formatted through a title template where `%s` is replaced by the page's title. By default, the template is `%s · {app name}`, so `title("About")` renders `About · Laravel`. Pages without a title render your application's name alone, and a `title(...)` set in global defaults renders as written without the template. -->
페이지 제목은 제목 템플릿을 통해 형식이 지정되며, 템플릿의 `%s`은 페이지 제목으로 대체됩니다. 기본 템플릿은 `%s · {app name}`이므로 `title("About")`는 `About · Laravel`로 렌더링됩니다. 제목이 없는 페이지는 애플리케이션 이름만 렌더링하며, 전역 기본값에 설정된 `title(...)`는 템플릿 없이 작성된 그대로 렌더링됩니다.

<!-- To customize the template globally or for a route group (an admin area, for example), call `title_template`. To bypass the template on a single page, use `exact_title`: -->
전역적으로 또는 라우트 그룹(예: 관리자 영역)에 대해 템플릿을 사용자 지정하려면 `title_template`을 호출하세요. 단일 페이지에서 템플릿을 적용하지 않으려면 `exact_title`을 사용하세요:

```rust
Head::new().title_template("%s | Laravel News")

Head::new().exact_title("Laravel | The Rust Web Framework")
```

<a name="error-pages"></a>
<!-- ### Error pages -->
### Error pages

<!-- By default, every error page uses its HTTP status reason as its title (`Not Found · Laravel`). Since search engines shouldn't index error pages (and a `404` page benefits from a clearer description), configure error metadata inside `with_head` using `errors` for all error pages and `error` for a specific status code: -->
기본적으로 모든 오류 페이지는 HTTP 상태의 사유 문구를 제목으로 사용합니다(`Not Found · Laravel`). 검색 엔진이 오류 페이지를 색인해서는 안 되므로(또한 `404` 페이지에는 더 명확한 설명이 도움이 되므로), `with_head` 안에서 모든 오류 페이지에는 `errors`을, 특정 상태 코드에는 `error`를 사용하여 오류 메타데이터를 설정하세요:

```rust
use laravel::head::{Head, Robots};
use laravel::prelude::*;

Application::configure()
    .with_head(|head, _| {
        head.errors(Head::new().robots([Robots::NoIndex, Robots::Follow]));

        head.error(
            404,
            Head::new().description("The page you are looking for could not be found."),
        );
    })
```

<!-- Error metadata overrides any route or handler metadata and applies to [error views](errors.md#error-pages), the [Inertia error page](inertia.md#error-pages), and custom [renderers](errors.md#rendering-errors). Error pages omit the canonical link unless your error metadata sets one explicitly. -->
오류 메타데이터는 라우트나 핸들러의 메타데이터를 덮어쓰며 [error views](errors.md#error-pages), [Inertia error page](inertia.md#error-pages), 사용자 정의 [renderers](errors.md#rendering-errors)에 적용됩니다. 오류 메타데이터에 명시적으로 지정하지 않으면 오류 페이지는 정규 링크를 생략합니다.

<a name="metadata-for-routes"></a>
<!-- ## Metadata for routes -->
## Metadata for routes

<!-- When a page's metadata is static, such as a contact page's title or a `robots` rule for an entire admin area, attach a `Head` directly to a route, route group, or resource route with `with_head`: -->
연락처 페이지 제목이나 관리자 영역 전체의 `robots` 규칙처럼 메타데이터가 정적이라면 `with_head`로 라우트, 라우트 그룹 또는 리소스 라우트에 `Head`를 직접 연결합니다.

```rust
use laravel::head::{Head, Robots};
use laravel::prelude::*;

pub fn routes(route: &mut Router) {
    route
        .view("/contact", "contact")
        .with_head(Head::new().title("Contact Us").description("Get in touch."));

    route
        .with_head(Head::new().robots(Robots::None))
        .prefix("/admin")
        .group(|route| {
            route
                .get("/dashboard", admin::dashboard)
                .with_head(Head::new().title("Dashboard"));
        });
}
```

<!-- When nested groups or a route set the same tag, Laravel uses the most specific value: the route's metadata overrides its group's, and an inner group's metadata overrides an outer group's. -->
중첩 그룹이나 라우트가 같은 태그를 설정하면 Laravel은 가장 구체적인 값을 사용합니다. 라우트의 메타데이터가 그룹보다 우선하고 내부 그룹이 외부 그룹보다 우선합니다.

<a name="metadata-for-a-page"></a>
<!-- ## Metadata for a page -->
## Metadata for a page

<!-- Most metadata depends on the current request, like the name and photo of a specific product. Call `head::merge` in a handler or middleware before the response renders. You may call `head::merge` multiple times during a request, and later calls override earlier ones. -->
대부분의 메타데이터는 특정 제품의 이름과 사진처럼 현재 요청에 따라 달라집니다. 응답이 렌더링되기 전에 핸들러나 미들웨어에서 `head::merge`을 호출하세요. 요청 중에 `head::merge`을 여러 번 호출할 수 있으며, 나중에 호출한 값이 이전에 호출한 값을 덮어씁니다.

<!-- For example, this handler sets a product's Open Graph image from its `image_url` and `image_alt` columns, and hides unpublished drafts from search engines: -->
예를 들어, 이 핸들러는 제품의 `image_url` 및 `image_alt` 열을 사용해 Open Graph 이미지를 설정하고, 게시되지 않은 초안을 검색 엔진에서 숨깁니다:

```rust
use laravel::head::{self, Head, OgImage, OgType};
use laravel::prelude::*;
use laravel::view::View;

use crate::models::Product;

pub async fn show(product: Product) -> laravel::Result<View> {
    head::merge(
        Head::new()
            .title(&product.name)
            .og_type(OgType::Website)
            .og_image(
                OgImage::new(&product.image_url)
                    .alt(&product.image_alt)
                    .size(1200, 630),
            ),
    );

    if product.published_at.is_none() {
        head::merge(Head::new().hidden_from_robots());
    }

    Ok(view("products.show", data! { product }))
}
```

<!-- Because `head::merge` accepts anything that implements `Into<Head>`, you may implement `From<&Product> for Head` next to your model and pass a reference to the model directly in your handler: -->
`head::merge`는 `Into<Head>`를 구현한 모든 값을 받으므로 모델 옆에 `From<&Product> for Head`를 구현하고 핸들러에서 모델 참조를 바로 전달할 수 있습니다.

```rust
use laravel::head::Head;

impl From<&Product> for Head {
    fn from(product: &Product) -> Self {
        Head::new().title(&product.name).description(&product.summary)
    }
}
```

```rust
pub async fn show(product: Product) -> laravel::Result<View> {
    head::merge(&product);

    Ok(view("products.show", data! { product }))
}
```

<a name="how-layers-combine"></a>
<!-- ### How layers combine -->
### How layers combine

<!-- Laravel merges metadata from five layers, from lowest priority to highest: -->
Laravel은 다음 다섯 계층의 메타데이터를 낮은 우선순위부터 높은 순서로 병합합니다.

<!--
1. Your application's name, used as the fallback title.
2. Global defaults registered with `head.defaults(...)` in `src/app.rs`.
3. Metadata attached to route groups, followed by metadata attached directly to the route.
4. Each `head::merge(...)` call made during the request, in the order called.
5. On error responses, the HTTP status reason as the title, followed by `head.errors(...)` and `head.error(status, ...)`.
-->
1. 대체 제목으로 사용되는 애플리케이션 이름.
2. `src/app.rs`에서 `head.defaults(...)`로 등록한 전역 기본값.
3. 라우트 그룹에 연결된 메타데이터, 그다음 라우트에 직접 연결된 메타데이터.
4. 요청 중에 이루어진 각 `head::merge(...)` 호출. 호출 순서대로 적용됩니다.
5. 오류 응답에서는 HTTP 상태 사유를 제목으로 사용하고, 그다음 `head.errors(...)` 및 `head.error(status, ...)`를 적용합니다.

<!-- For single-value tags like `title` or `description`, the highest layer takes precedence while lower layers retain their other tags (so a route's description stays intact when a handler only sets the title). Repeatable tags like alternate languages are combined unless a higher layer defines the same entry again. A page's Open Graph images, videos, or audio files replace those from the global defaults so a product's photo isn't rendered alongside your site's default social image. -->
`title`이나 `description`처럼 값이 하나인 태그는 가장 높은 계층이 우선하며, 낮은 계층의 다른 태그는 유지됩니다(따라서 핸들러가 제목만 설정하면 라우트의 설명은 그대로 유지됩니다). 대체 언어처럼 반복 가능한 태그는 더 높은 계층에서 동일한 항목을 다시 정의하지 않는 한 합쳐집니다. 페이지의 Open Graph 이미지, 동영상 또는 오디오 파일은 전역 기본값의 해당 항목을 대체하므로, 제품 사진이 사이트의 기본 소셜 이미지와 함께 렌더링되지 않습니다.

<a name="open-graph-and-twitter"></a>
<!-- ## Open Graph and Twitter -->
## Open Graph and Twitter

<!-- When someone shares a link on social media or in a chat app, link previews read the page's Open Graph and Twitter Card tags. With the [global defaults configured earlier](#setting-defaults), calling `head::merge` in the `/products/1` handler: -->
SNS나 채팅 앱에 링크를 공유하면 링크 미리보기는 페이지의 Open Graph와 Twitter Card 태그를 읽습니다. [global defaults configured earlier](#setting-defaults)를 설정한 상태에서 `/products/1` 핸들러가 다음과 같이 `head::merge`를 호출하면,

```rust
use laravel::head::{self, Head, OgImage};

head::merge(
    Head::new()
        .title("Trail Running Shoes")
        .description("Lightweight waterproof shoes built for mountain trails.")
        .og_image(OgImage::new("/images/shoes.jpg").alt("Trail Running Shoes")),
);
```

<!-- produces the following tags in the document's `<head>`: -->
문서의 `<head>`에 다음 태그가 생성됩니다.

```html
<title>Trail Running Shoes · Laravel</title>
<meta name="description" content="Lightweight waterproof shoes built for mountain trails.">
<link rel="canonical" href="https://example.com/products/1">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Laravel">
<meta property="og:title" content="Trail Running Shoes · Laravel">
<meta property="og:description" content="Lightweight waterproof shoes built for mountain trails.">
<meta property="og:image" content="https://example.com/images/shoes.jpg">
<meta property="og:image:alt" content="Trail Running Shoes">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Trail Running Shoes · Laravel">
<meta name="twitter:description" content="Lightweight waterproof shoes built for mountain trails.">
<meta name="twitter:image" content="https://example.com/images/shoes.jpg">
<meta name="twitter:image:alt" content="Trail Running Shoes">
```

<!-- Once a page has any Open Graph tag, `og:title` and `og:description` fall back to the page's title and description automatically. Similarly, once a page has a Twitter tag (like the default card), Twitter tags fall back to the Open Graph values. Any value you set explicitly with `og_title`, `og_description`, `twitter_title`, `twitter_description`, or `twitter_image` always takes precedence over these fallbacks. -->
페이지에 Open Graph 태그가 하나라도 있으면 `og:title` 및 `og:description`은 자동으로 페이지의 제목과 설명을 대체 값으로 사용합니다. 마찬가지로 페이지에 Twitter 태그(예: 기본 카드)가 있으면 Twitter 태그는 Open Graph 값을 대체 값으로 사용합니다. `og_title`, `og_description`, `twitter_title`, `twitter_description` 또는 `twitter_image`으로 명시적으로 설정한 값은 항상 이러한 대체 값보다 우선합니다.

<!-- Relative image paths (`/images/shoes.jpg`, for example) are automatically expanded to absolute URLs, since social crawlers require full URLs. -->
소셜 크롤러는 전체 URL을 요구하므로 상대 이미지 경로(예: `/images/shoes.jpg`)는 자동으로 절대 URL로 확장됩니다.

<a name="icons-hints-and-other-tags"></a>
<!-- ## Icons, hints, and other tags -->
## Icons, hints, and other tags

<!-- Browsers also read `<head>` for favicons, theme colors, resource preloads, and RSS or Atom feeds. Most applications configure these once in `head.defaults(...)` inside `with_head`: -->
브라우저는 파비콘, 테마 색상, 리소스 사전 로드, RSS 또는 Atom 피드도 `<head>`에서 읽습니다. 대부분의 애플리케이션은 `with_head` 안의 `head.defaults(...)`에서 이를 한 번 설정합니다.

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
        .link(
            Link::new("search", "/opensearch.xml")
                .attr("type", "application/opensearchdescription+xml"),
        ),
);
```

<!-- For any tag without a dedicated helper method, use `meta` or `link` as shown in the last two lines. -->
전용 헬퍼 메서드가 없는 태그에는 마지막 두 줄에 나온 것처럼 `meta` 또는 `link`를 사용하세요.

<!-- On paginated pages, pass your paginator to `paginated`. It keeps the paginator's page parameter (`page` or `cursor`) in the canonical URL and emits `<link rel="prev">` and `<link rel="next">` tags when neighboring pages exist: -->
페이지가 나뉜 페이지에서는 페이지네이터를 `paginated`에 전달하세요. 이 메서드는 페이지네이터의 페이지 매개변수(`page` 또는 `cursor`)를 정규 URL에 유지하고, 인접한 페이지가 있으면 `<link rel="prev">` 및 `<link rel="next">` 태그를 출력합니다:

```rust
use laravel::head::{self, Head};
use laravel::prelude::*;
use laravel::view::View;

use crate::models::Product;

pub async fn index() -> laravel::Result<View> {
    let products = Product::query().order_by(Product::id).paginate(15).await?;

    head::merge(Head::new().paginated(&products));

    Ok(view("products.index", data! { products }))
}
```

<!-- If you build pagination links by hand instead of using a paginator, set `canonical_with_query(["page"])`, `prev_page`, and `next_page` directly. -->
페이지네이터 없이 직접 페이지네이션 링크를 만들면 `canonical_with_query(["page"])`, `prev_page`, `next_page`를 직접 설정합니다.

<a name="structured-data"></a>
<!-- ## Structured data -->
## Structured data

<!-- Search engines read JSON-LD structured data to display rich results, such as a product's price and stock status next to its search listing. Call `schema` on a `Head` to emit JSON-LD scripts. The `laravel::head::schema` module includes builders for `Article`, `BlogPosting`, `Product`, `Offer`, `Brand`, `Breadcrumbs`, `Faq`, `Organization`, `Person`, `WebPage`, and `WebSite`: -->
검색 엔진은 JSON-LD 구조화 데이터를 읽어 검색 결과 옆에 제품 가격이나 재고 상태 같은 리치 결과를 표시합니다. JSON-LD 스크립트를 출력하려면 `Head`에서 `schema`를 호출합니다. `laravel::head::schema` 모듈은 `Article`, `BlogPosting`, `Product`, `Offer`, `Brand`, `Breadcrumbs`, `Faq`, `Organization`, `Person`, `WebPage`, `WebSite` 빌더를 제공합니다.

```rust
use laravel::head::schema::{Availability, Breadcrumbs, Offer, Product};
use laravel::head::{self, Head};

head::merge(
    Head::new()
        .schema(
            Product::new().name("Running shoes").offers(
                Offer::new()
                    .price(49.99)
                    .currency("USD")
                    .availability(Availability::InStock),
            ),
        )
        .schema(
            Breadcrumbs::new()
                .item("Home", "https://example.com")
                .item("Shop", "https://example.com/shop"),
        ),
);
```

<!-- For any other schema.org type, build it dynamically with `Thing` (for example, `Thing::new("Recipe").set("name", "Pancakes")`). If you reuse a custom schema type across your application, implement `Schema` for a `Serialize` struct: -->
그 밖의 schema.org 타입은 `Thing`를 사용해 동적으로 구성합니다(예: `Thing::new("Recipe").set("name", "Pancakes")`). 애플리케이션 전반에서 사용자 정의 스키마 타입을 재사용한다면 `Serialize` 구조체에 `Schema`를 구현합니다:

```rust
use laravel::head::schema::Schema;
use serde::Serialize;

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

<!-- Omit empty fields rather than passing empty strings or `None`. In [debug mode](configuration.md#debug-mode), a schema containing an empty value fails to render and reports the offending field path; in production, Laravel logs a warning and omits the schema. -->
빈 문자열이나 `None`를 전달하는 대신 빈 필드는 생략합니다. [debug mode](configuration.md#debug-mode)에서는 빈 값이 포함된 스키마를 렌더링하지 못하고 문제가 되는 필드 경로를 보고합니다. 프로덕션에서는 Laravel이 경고를 로그에 기록하고 해당 스키마를 생략합니다.

<a name="testing-the-head"></a>
<!-- ## Testing the head -->
## Testing the head

<!-- In your [HTTP tests](testing.md#making-requests), call `assert_head()` on a response to inspect either the `<head>` of an HTML view or the `head` prop of an Inertia page with the same assertions: -->
[HTTP tests](testing.md#making-requests)에서 응답의 `assert_head()`를 호출하면 HTML 뷰의 `<head>`와 Inertia 페이지의 `head` prop을 같은 어설션으로 검사할 수 있습니다.

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn product_pages_have_social_tags(app: Application) {
    app.get("/products/1")
        .await
        .assert_head()
        .title("Trail Running Shoes · Laravel")
        .meta("og:title", "Trail Running Shoes · Laravel")
        .link("canonical", "http://localhost/products/1")
        .schema("Product")
        .missing("robots");
}
```

<!--
| Assertion | What it checks |
| --- | --- |
| `title(text)` | That the head contains a single `<title>` with the given text. |
| `meta(name, content)` | That a `<meta>` tag with the given `name` or `property` has the expected content. |
| `link(rel, href)` | That a `<link>` tag has the given `rel` and URL. |
| `schema(type)` | That a JSON-LD schema has the given `@type` (`Product`, for example). |
| `has(key)`, `missing(key)` | That a tag matching the key exists or is absent (such as `robots`, `og:title`, or `canonical`). |
-->
| 단언 | 확인하는 내용 |
| --- | --- |
| `title(text)` | head에 지정된 텍스트를 가진 `<title>`이 하나만 포함되어 있는지 확인합니다. |
| `meta(name, content)` | 지정된 `name` 또는 `property`이 있는 `<meta>` 태그가 예상한 내용을 포함하는지 확인합니다. |
| `link(rel, href)` | `<link>` 태그에 지정된 `rel` 및 URL이 있는지 확인합니다. |
| `schema(type)` | JSON-LD 스키마에 지정된 `@type`(예: `Product`)이 있는지 확인합니다. |
| `has(key)`, `missing(key)` | 키와 일치하는 태그(예: `robots`, `og:title` 또는 `canonical`)가 존재하거나 없는지 확인합니다. |

<!-- To verify that a [partial reload](inertia.md#testing-partial-reloads) omits the `head` prop, reload the page and assert `missing("head")`: -->
[partial reload](inertia.md#testing-partial-reloads)에서 `head` prop이 생략되는지 확인하려면 페이지를 다시 로드하고 `missing("head")`를 단언하세요:

```rust
#[laravel::test]
async fn reviews_reload_without_the_head(app: Application) {
    app.get("/products/1")
        .await
        .assert_inertia()
        .reload_only(&["reviews"])
        .await
        .missing("head");
}
```
