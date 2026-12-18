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
検索結果で商品を見つけたり、チャットでリンクを共有したりした際のタイトル、説明、プレビュー画像は、文書の `<head>` から取得されます。検索クローラーやリンクプレビューは JavaScript 実行前の最初の HTML 応答を読むため、これらのタグはサーバーでレンダリングする必要があります。`laravel::head` は [views](views.md) と [Inertia](inertia.md) の両方で、文書のヘッドメタデータをサーバーで構築します。

<!-- You describe metadata with a `Head` value. Your application sets global defaults, routes may add static metadata, and handlers merge request-specific metadata before returning a response. For example, this handler sets a product's title and description from its model fields: -->
メタデータは `Head` 値で記述します。アプリケーションがグローバルなデフォルトを設定し、ルートが静的メタデータを追加し、ハンドラーが応答前にリクエスト固有のメタデータをマージします。たとえば、次のハンドラーはモデルのフィールドから商品のタイトルと説明を設定します。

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
新しいアプリケーションでは Inertia のルートビューですでにヘッドメタデータをレンダリングしています。サーバーレンダリング用のレイアウトを作成する場合は、そこにもヘッドヘルパーを含めてください。

<a name="in-views"></a>
<!-- ### In views -->
### In views

<!-- Call `head()` inside your layout's `<head>`, right after static tags like `charset` and `viewport`: -->
レイアウトの `<head>` 内で、`charset` や `viewport` などの静的タグの直後に `head()` を呼び出します。

```html
<!-- resources/views/layouts/app.html -->

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    {{ head() }}
</head>
```

<!-- Because the head renders alongside the view, call `head::merge` before your handler returns. Load your stylesheets and scripts after `{{ head() }}` with [`vite(..)`](templates.md#assets-with-vite). -->
ヘッドはビューとともにレンダリングされるため、ハンドラーが返る前に `head::merge` を呼び出します。スタイルシートとスクリプトは `{{ head() }}` の後に [`vite(..)`](templates.md#assets-with-vite) で読み込みます。

<a name="in-inertia-pages"></a>
<!-- ### In Inertia pages -->
### In Inertia pages

<!-- Inertia's [root view](inertia.md#the-root-view) renders the head with `{{ inertia_head }}` instead of `head()`. Laravel also includes the page's tags in a `head` prop so Inertia's client updates the document head as users navigate between pages. New applications enable this with the `serverHead` option in `resources/js/app.tsx`: -->
Inertia の [root view](inertia.md#the-root-view) は、`head()` の代わりに `{{ inertia_head }}` でヘッドをレンダリングします。Laravel はページのタグを `head` prop にも含め、ページ遷移時に Inertia クライアントが文書のヘッドを更新できるようにします。新しいアプリケーションでは `resources/js/app.tsx` の `serverHead` オプションで有効にしています。

```ts
createInertiaApp({
    serverHead: true,
    // ...
});
```

<!-- Leave out Inertia's client-side `title` callback, because Laravel already applies your [title template](#titles) on the server. Set titles, descriptions, and social tags with `head::merge`, and reserve Inertia's `<Head>` component for tags the server doesn't render (if both set `<title>`, the client overwrites the title after hydration while crawlers still see the server's title). -->
Laravel はすでにサーバー側で [title template](#titles) を適用するため、Inertia のクライアント側の `title` コールバックは省略してください。タイトル、説明、ソーシャルタグは `head::merge` で設定し、Inertia の `<Head>` コンポーネントはサーバーがレンダリングしないタグにのみ使用してください（両方で `<title>` を設定すると、ハイドレーション後にクライアントがタイトルを上書きしますが、クローラーには引き続きサーバー側のタイトルが表示されます）。

<!-- A [partial reload](inertia.md#lazy-deferred-and-other-props) (for example, `router.reload({ only: ['reviews'] })`) omits the `head` prop so the page keeps its existing head tags while refreshing other props. -->
[partial reload](inertia.md#lazy-deferred-and-other-props)（たとえば `router.reload({ only: ['reviews'] })`）では `head` プロパティが省略されるため、ページは既存の head タグを保持したまま、ほかのプロパティを更新します。

<a name="setting-defaults"></a>
<!-- ## Setting defaults -->
## Setting defaults

<!-- Out of the box, Laravel appends your application's name to every page title (`About · Laravel`). Most applications also want a default description, canonical URL, and social tags on every page. Configure defaults inside `with_head` in `src/app.rs`: -->
Laravel は標準で、すべてのページタイトルにアプリケーション名を付加します（`About · Laravel`）。ほとんどのアプリケーションでは、すべてのページにデフォルトの説明、正規 URL、ソーシャルタグも必要になります。`src/app.rs` の `with_head` 内でデフォルト値を設定します。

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
`canonical()` は、現在の URL からクエリ文字列を除いた `<link rel="canonical">` タグを出力するため、`/products?utm_source=news` と `/products` は同じ正規 URL を共有します。ページネーションなどの特定のクエリパラメーターを保持するには、`canonical_with_query(["page"])` を使用します。まったく別の URL を指定するには、`canonical_url("/products/1")` を使用します。

<a name="titles"></a>
<!-- ### Titles -->
### Titles

<!-- Page titles are formatted through a title template where `%s` is replaced by the page's title. By default, the template is `%s · {app name}`, so `title("About")` renders `About · Laravel`. Pages without a title render your application's name alone, and a `title(...)` set in global defaults renders as written without the template. -->
ページタイトルはタイトルテンプレートを使って整形され、`%s` がページのタイトルに置き換えられます。デフォルトのテンプレートは `%s · {app name}` なので、`title("About")` は `About · Laravel` としてレンダリングされます。タイトルのないページではアプリケーション名だけがレンダリングされ、グローバルなデフォルト値で設定された `title(...)` は、テンプレートを適用せずに記述されたとおりにレンダリングされます。

<!-- To customize the template globally or for a route group (an admin area, for example), call `title_template`. To bypass the template on a single page, use `exact_title`: -->
テンプレートをグローバルに、またはルートグループ（管理エリアなど）に対してカスタマイズするには、`title_template` を呼び出します。単一のページでテンプレートを適用しないようにするには、`exact_title` を使用します。

```rust
Head::new().title_template("%s | Laravel News")

Head::new().exact_title("Laravel | The Rust Web Framework")
```

<a name="error-pages"></a>
<!-- ### Error pages -->
### Error pages

<!-- By default, every error page uses its HTTP status reason as its title (`Not Found · Laravel`). Since search engines shouldn't index error pages (and a `404` page benefits from a clearer description), configure error metadata inside `with_head` using `errors` for all error pages and `error` for a specific status code: -->
デフォルトでは、すべてのエラーページは HTTP ステータスの理由句をタイトルとして使用します（`Not Found · Laravel`）。検索エンジンはエラーページをインデックスに登録すべきではなく、`404` ページにはより明確な説明があると役立つため、`with_head` 内でエラーメタデータを設定します。すべてのエラーページには `errors` を、特定のステータスコードには `error` を使用します。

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
エラーメタデータはルートやハンドラーのメタデータを上書きし、[error views](errors.md#error-pages)、[Inertia error page](inertia.md#error-pages)、独自の [renderers](errors.md#rendering-errors) に適用されます。エラーメタデータで明示しない限り、エラーページは正規リンクを省きます。

<a name="metadata-for-routes"></a>
<!-- ## Metadata for routes -->
## Metadata for routes

<!-- When a page's metadata is static, such as a contact page's title or a `robots` rule for an entire admin area, attach a `Head` directly to a route, route group, or resource route with `with_head`: -->
連絡先ページのタイトルや管理画面全体の `robots` ルールなど、メタデータが静的な場合は、`with_head` でルート、ルートグループ、リソースルートに `Head` を直接追加します。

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
ネストしたグループやルートで同じタグを設定すると、Laravel は最も具体的な値を使用します。ルートのメタデータはグループより、内側のグループは外側のグループより優先されます。

<a name="metadata-for-a-page"></a>
<!-- ## Metadata for a page -->
## Metadata for a page

<!-- Most metadata depends on the current request, like the name and photo of a specific product. Call `head::merge` in a handler or middleware before the response renders. You may call `head::merge` multiple times during a request, and later calls override earlier ones. -->
ほとんどのメタデータは、特定の商品の名前や写真のように、現在のリクエストに依存します。レスポンスがレンダリングされる前に、ハンドラーまたはミドルウェアで `head::merge` を呼び出してください。リクエスト中に `head::merge` を複数回呼び出すことができ、後の呼び出しが前の呼び出しを上書きします。

<!-- For example, this handler sets a product's Open Graph image from its `image_url` and `image_alt` columns, and hides unpublished drafts from search engines: -->
たとえば、このハンドラーは商品の `image_url` カラムと `image_alt` カラムから Open Graph 画像を設定し、未公開の下書きを検索エンジンから隠します。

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
`head::merge` は `Into<Head>` を実装した任意の値を受け取るため、モデルの隣に `From<&Product> for Head` を実装し、ハンドラーからモデルの参照を直接渡せます。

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
Laravel は次の五つの層のメタデータを、優先度の低い順にマージします。

<!--
1. Your application's name, used as the fallback title.
2. Global defaults registered with `head.defaults(...)` in `src/app.rs`.
3. Metadata attached to route groups, followed by metadata attached directly to the route.
4. Each `head::merge(...)` call made during the request, in the order called.
5. On error responses, the HTTP status reason as the title, followed by `head.errors(...)` and `head.error(status, ...)`.
-->
1. フォールバックのタイトルとして使用されるアプリケーション名。
2. `src/app.rs` 内で `head.defaults(...)` によって登録されたグローバルのデフォルト値。
3. ルートグループに付加されたメタデータ、続いてルートに直接付加されたメタデータ。
4. リクエスト中に行われた各 `head::merge(...)` 呼び出し（呼び出された順）。
5. エラーレスポンスでは、タイトルとしての HTTP ステータスの理由句、続いて `head.errors(...)` と `head.error(status, ...)`。

<!-- For single-value tags like `title` or `description`, the highest layer takes precedence while lower layers retain their other tags (so a route's description stays intact when a handler only sets the title). Repeatable tags like alternate languages are combined unless a higher layer defines the same entry again. A page's Open Graph images, videos, or audio files replace those from the global defaults so a product's photo isn't rendered alongside your site's default social image. -->
`title` や `description` のような単一値のタグでは、最上位のレイヤーが優先され、下位のレイヤーのその他のタグは保持されます（そのため、ハンドラーがタイトルのみを設定した場合、ルートの説明はそのまま保持されます）。代替言語のような繰り返し指定できるタグは、上位のレイヤーで同じエントリーが再定義されない限り、結合されます。ページの Open Graph の画像、動画、音声ファイルは、グローバルのデフォルト値を置き換えるため、商品の写真がサイトのデフォルトのソーシャル画像と並んでレンダリングされることはありません。

<a name="open-graph-and-twitter"></a>
<!-- ## Open Graph and Twitter -->
## Open Graph and Twitter

<!-- When someone shares a link on social media or in a chat app, link previews read the page's Open Graph and Twitter Card tags. With the [global defaults configured earlier](#setting-defaults), calling `head::merge` in the `/products/1` handler: -->
SNS やチャットアプリでリンクを共有すると、プレビューはページの Open Graph と Twitter Card タグを読み取ります。[global defaults configured earlier](#setting-defaults) を設定済みの場合、`/products/1` のハンドラーで次のように `head::merge` を呼び出すと、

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
文書の `<head>` に次のタグが生成されます。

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
ページにいずれかの Open Graph タグがあると、`og:title` と `og:description` は自動的にページのタイトルと説明にフォールバックします。同様に、ページに Twitter タグ（デフォルトのカードなど）があると、Twitter タグは Open Graph の値にフォールバックします。`og_title`、`og_description`、`twitter_title`、`twitter_description`、または `twitter_image` で明示的に設定した値は、常にこれらのフォールバックより優先されます。

<!-- Relative image paths (`/images/shoes.jpg`, for example) are automatically expanded to absolute URLs, since social crawlers require full URLs. -->
ソーシャルクローラーは完全な URL を必要とするため、相対画像パス（たとえば `/images/shoes.jpg`）は自動的に絶対 URL に展開されます。

<a name="icons-hints-and-other-tags"></a>
<!-- ## Icons, hints, and other tags -->
## Icons, hints, and other tags

<!-- Browsers also read `<head>` for favicons, theme colors, resource preloads, and RSS or Atom feeds. Most applications configure these once in `head.defaults(...)` inside `with_head`: -->
ブラウザーはファビコン、テーマカラー、リソースのプリロード、RSS や Atom フィードも `<head>` から読み取ります。通常は `with_head` 内の `head.defaults(...)` で一度設定します。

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
専用のヘルパーメソッドがないタグには、最後の 2 行に示すように `meta` または `link` を使用してください。

<!-- On paginated pages, pass your paginator to `paginated`. It keeps the paginator's page parameter (`page` or `cursor`) in the canonical URL and emits `<link rel="prev">` and `<link rel="next">` tags when neighboring pages exist: -->
ページ分割されたページでは、ページネーターを `paginated` に渡してください。これにより、ページネーターのページパラメーター（`page` または `cursor`）が正規 URL に保持され、前後のページが存在する場合は `<link rel="prev">` タグと `<link rel="next">` タグが出力されます。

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
ページネーターを使わずページ分割リンクを手作業で作る場合は、`canonical_with_query(["page"])`、`prev_page`、`next_page` を直接設定します。

<a name="structured-data"></a>
<!-- ## Structured data -->
## Structured data

<!-- Search engines read JSON-LD structured data to display rich results, such as a product's price and stock status next to its search listing. Call `schema` on a `Head` to emit JSON-LD scripts. The `laravel::head::schema` module includes builders for `Article`, `BlogPosting`, `Product`, `Offer`, `Brand`, `Breadcrumbs`, `Faq`, `Organization`, `Person`, `WebPage`, and `WebSite`: -->
検索エンジンは JSON-LD 構造化データを読み、商品の価格や在庫などのリッチリザルトを検索結果に表示します。JSON-LD スクリプトを出力するには `Head` の `schema` を呼び出します。`laravel::head::schema` モジュールには `Article`、`BlogPosting`、`Product`、`Offer`、`Brand`、`Breadcrumbs`、`Faq`、`Organization`、`Person`、`WebPage`、`WebSite` のビルダーがあります。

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
その他の schema.org 型は、`Thing` を使って動的に構築します（例：`Thing::new("Recipe").set("name", "Pancakes")`）。カスタムスキーマ型をアプリケーション全体で再利用する場合は、`Serialize` 構造体に `Schema` を実装します：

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
空の文字列や `None` を渡すのではなく、空のフィールドは省略してください。[debug mode](configuration.md#debug-mode) では、空の値を含むスキーマはレンダリングされず、問題のあるフィールドのパスが報告されます。本番環境では、Laravel は警告をログに記録し、スキーマを省略します。

<a name="testing-the-head"></a>
<!-- ## Testing the head -->
## Testing the head

<!-- In your [HTTP tests](testing.md#making-requests), call `assert_head()` on a response to inspect either the `<head>` of an HTML view or the `head` prop of an Inertia page with the same assertions: -->
[HTTP tests](testing.md#making-requests) で応答の `assert_head()` を呼び出すと、HTML ビューの `<head>` と Inertia ページの `head` prop を同じアサーションで検査できます。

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
| アサーション | 検証内容 |
| --- | --- |
| `title(text)` | head に、指定されたテキストを持つ `<title>` が1つだけ含まれていること。 |
| `meta(name, content)` | 指定された `name` または `property` を持つ `<meta>` タグに、期待される内容が含まれていること。 |
| `link(rel, href)` | `<link>` タグが指定された `rel` と URL を持つこと。 |
| `schema(type)` | JSON-LD スキーマが指定された `@type`（例：`Product`）を持つこと。 |
| `has(key)`, `missing(key)` | キーに一致するタグ（`robots`、`og:title`、`canonical`など）が存在する、または存在しないこと。 |

<!-- To verify that a [partial reload](inertia.md#testing-partial-reloads) omits the `head` prop, reload the page and assert `missing("head")`: -->
[partial reload](inertia.md#testing-partial-reloads) が `head` プロパティを含まないことを確認するには、ページを再読み込みし、`missing("head")` をアサートします:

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
