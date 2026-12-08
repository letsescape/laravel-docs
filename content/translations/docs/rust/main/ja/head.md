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
誰かが検索結果でブログ記事を見つけたり、チャットで共有したりしたときに表示されるタイトル、説明、画像は、そのページの`<head>`に由来します。各ページに固有のものが必要であり、クローラーは最初のHTMLレスポンスしか読み取らないため、JavaScriptが実行される前にタグが存在していなければなりません。`laravel::head`は、[views](views.md)と[Inertia](inertia.md)のどちらのページでも、これらのタグをサーバー上で構築します。

<!-- You describe metadata with a `Head`. Your application sets defaults for every page, a route may add its own, and a handler adds the metadata that depends on the request. This handler sets a post's title, and a description from the post's `excerpt` column: -->
メタデータは`Head`で記述します。アプリケーションがすべてのページのデフォルトを設定し、ルートが独自のメタデータを追加することもでき、ハンドラーがリクエストに依存するメタデータを追加します。このハンドラーは、投稿のタイトルと、投稿の`excerpt`カラムから取得した説明を設定します。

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
アプリケーションのスケルトンでは、Inertiaのルートビューですでにheadをレンダリングしています。独自のビュー用にレイアウトを追加する場合は、そこでもheadをレンダリングしてください。

<a name="in-views"></a>
<!-- ### In views -->
### In views

<!-- Call `head()` in your layout's `<head>`, after static tags such as `charset` and `viewport`: -->
レイアウトの`<head>`内で、`charset`や`viewport`などの静的タグの後に`head()`を呼び出します。

```html
<!-- resources/views/layouts/app.html -->

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    {{ head() }}
</head>
```

<!-- The head renders with the view, so call `head::merge` before your handler returns. Load your assets after the head with [`vite(..)`](templates.md#assets-with-vite). -->
headはビューとともにレンダリングされるため、ハンドラーが戻る前に`head::merge`を呼び出してください。[`vite(..)`](templates.md#assets-with-vite)を使って、headの後にアセットを読み込みます。

<a name="in-inertia-pages"></a>
<!-- ### In Inertia pages -->
### In Inertia pages

<!-- The [root view](inertia.md#the-root-view) renders the head with `{{ inertia_head }}` instead of `head()`. Each page also carries its tags in a `head` prop, so Inertia's client can update them as the user navigates. The skeleton turns this on with the client's `serverHead` option: -->
[root view](inertia.md#the-root-view)は、`head()`の代わりに`{{ inertia_head }}`を使ってheadをレンダリングします。各ページは`head`プロパティにもタグを保持するため、ユーザーがページ間を移動する際にInertiaのクライアントがタグを更新できます。スケルトンでは、クライアントの`serverHead`オプションでこれを有効にしています。

```ts
createInertiaApp({
    serverHead: true,
    // ...
});
```

<!-- Leave out the client's `title` callback, because the server already renders your title through its [title template](#titles). Set the title, description, and social tags with `head::merge`, and keep Inertia's `<Head>` component for tags the server doesn't render. A `<title>` in `<Head>` wins once the page hydrates, while crawlers still read the server's title, so the two can disagree. -->
サーバーがすでに自身の[title template](#titles)を通じてタイトルをレンダリングするため、クライアントの`title`コールバックは省略してください。タイトル、説明、ソーシャルタグは`head::merge`で設定し、サーバーがレンダリングしないタグには引き続きInertiaの`<Head>`コンポーネントを使用してください。ページがハイドレーションされると`<Head>`内の`<title>`が優先されますが、クローラーは引き続きサーバーのタイトルを読み取るため、両者が一致しないことがあります。

<!-- A [partial reload](inertia.md#partial-reloads), such as `router.reload({ only: ['reviews'] })`, leaves the `head` prop out, so the page keeps its head while some of its props change. -->
`router.reload({ only: ['reviews'] })` などの [partial reload](inertia.md#partial-reloads) では `head` プロパティが省略されるため、一部のプロパティが変更されても、ページの head は維持されます。

<!-- If your pages already have a prop named `head`, the request fails with a `500`. Give the head's prop another name in `with_head`, with `head.inertia_prop("_head")`, and pass the same name to the client with `serverHead: '_head'`. -->
ページにすでに `head` という名前のプロパティがある場合、リクエストは `500` で失敗します。`with_head` 内で `head.inertia_prop("_head")` を使って head のプロパティに別の名前を付け、`serverHead: '_head'` で同じ名前をクライアントに渡してください。

<a name="setting-defaults"></a>
<!-- ## Setting defaults -->
## Setting defaults

<!-- Without any configuration, a page's title ends with your application's name, such as `About · Laravel`. Most sites also want a description, a canonical link, and social tags on every page. To set defaults for every page, call `with_head` in `src/app.rs`: -->
何も設定しない場合、ページのタイトルは `About · Laravel` のようにアプリケーション名で終わります。ほとんどのサイトでは、すべてのページに説明、canonical リンク、ソーシャルタグも必要です。すべてのページのデフォルトを設定するには、`src/app.rs` 内で `with_head` を呼び出します。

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
`canonical()` は現在のページの URL からクエリ文字列を除いた URL にリンクするため、`/posts?utm_source=news` と `/posts` は同じ canonical URL を共有します。一覧のページ番号など、一部のクエリパラメータを保持するには、`canonical_with_query(["page"])` を使います。別の場所にリンクするには、`canonical_url("/posts/1")` を使います。

<a name="titles"></a>
<!-- ### Titles -->
### Titles

<!-- A page's title renders through the title template, where `%s` stands for the title. The template defaults to `%s · {app name}`, so `title("About")` renders `About · Laravel`. A page without a title uses your application's name alone. A title in the defaults renders as written, without the template, and replaces the application's name on pages that set no title of their own. -->
ページのタイトルはタイトルテンプレートを通してレンダリングされ、`%s` がタイトルを表します。テンプレートのデフォルトは `%s · {app name}` なので、`title("About")` は `About · Laravel` としてレンダリングされます。タイトルのないページでは、アプリケーション名のみが使われます。デフォルトに設定されたタイトルは、テンプレートを使わずに記述どおりにレンダリングされ、独自のタイトルを設定していないページではアプリケーション名の代わりに使われます。

<!-- To change the template, call `title_template` in the defaults, such as `title_template("%s | Laravel News")`. A route group may set its own, such as `title_template("%s · Admin")` for an admin area. To skip the template on one page, use `exact_title`. -->
テンプレートを変更するには、デフォルトの設定で `title_template("%s | Laravel News")` のように `title_template` を呼び出します。ルートグループには、管理エリア用の `title_template("%s · Admin")` など、独自のテンプレートを設定できます。特定のページでテンプレートを適用しない場合は、`exact_title` を使います。

<a name="error-pages"></a>
<!-- ### Error pages -->
### Error pages

<!-- Every error page gets its status reason as its title, such as `Not Found · Laravel`. Search engines shouldn't index error pages, and a missing page deserves a friendlier description. In `with_head`, `errors` adds metadata to every error page, and `error` adds metadata to one status: -->
すべてのエラーページには、`Not Found · Laravel` などのステータスの理由句がタイトルとして設定されます。検索エンジンはエラーページをインデックスに登録すべきではなく、見つからないページにはより親切な説明がふさわしいでしょう。`with_head` 内で、`errors` はすべてのエラーページにメタデータを追加し、`error` は特定のステータスにメタデータを追加します。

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
エラーメタデータは、ルートやハンドラーのメタデータよりも優先されます。これは [error views](errors.md#error-pages)、[Inertia error page](inertia.md#error-pages)、独自の [renderers](errors.md#rendering-errors) に適用されます。エラーページでは、エラーメタデータで canonical リンクが設定されていない限り、canonical リンクが省略されます。

<a name="metadata-for-routes"></a>
<!-- ## Metadata for routes -->
## Metadata for routes

<!-- Some pages have metadata you know ahead of time, such as a contact page's title, or a robots rule for a whole admin area. Routes, route groups, and resource routes take a `Head` with `with_head` in your route file: -->
お問い合わせページのタイトルや管理エリア全体の robots ルールなど、あらかじめメタデータがわかっているページもあります。ルートファイルでは、ルート、ルートグループ、リソースルートに、`with_head` を使って `Head` を渡せます。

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
グループはネストでき、ルートのメタデータはそのルートが属するグループのメタデータより優先されます。同様に、内側のグループのメタデータは外側のグループのメタデータより優先されます。

<a name="metadata-for-a-page"></a>
<!-- ## Metadata for a page -->
## Metadata for a page

<!-- Most metadata depends on the request, such as the title of the post being viewed. `head::merge` adds metadata to the current request. Call it in a handler or a middleware before the response renders. You may call it more than once, and later calls win. This handler gives a post its social image from the post's `hero_url` and `hero_alt` columns, and hides unpublished posts from search engines: -->
閲覧中の投稿のタイトルなど、ほとんどのメタデータはリクエストによって決まります。`head::merge` は現在のリクエストにメタデータを追加します。レスポンスがレンダリングされる前に、ハンドラーまたはミドルウェアで呼び出してください。複数回呼び出すことができ、後の呼び出しが優先されます。このハンドラーは、投稿の `hero_url` 列と `hero_alt` 列からソーシャル共有用の画像を設定し、未公開の投稿を検索エンジンから隠します。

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
`head::merge` は `Head` に変換できるものなら何でも受け取るため、モデルで自身のページを記述できます。モデルの隣に `From<&Post> for Head` を実装し、ハンドラーで `head::merge(&post)` を呼び出してください。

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
レイヤーは低い順に次のとおりです。

<!--
1. Your application's name as the title.
2. The defaults.
3. The route's groups, then the route.
4. Every `head::merge` call, in order.
5. On an error page, the status reason as the title, then `errors`, then `error(status)`.
-->
1. タイトルとしてのアプリケーション名。
2. デフォルト。
3. ルートが属するグループ、次にルート。
4. 呼び出し順のすべての `head::merge` 呼び出し。
5. エラーページでは、タイトルとしてのステータスの理由句、次に `errors`、最後に `error(status)`。

<!-- For a single value, such as the title, the highest layer wins, and lower layers keep their other values. A route's description survives a handler that sets only the title. A value that may repeat, such as an alternate language, is replaced only when a higher layer adds the same one again. A page's Open Graph images replace the defaults' images, so a post's hero image doesn't sit next to the site's default image. The same goes for videos and audio files. -->
タイトルなどの単一の値では、最も高いレイヤーが優先され、下位のレイヤーはそれ以外の値を保持します。ハンドラーがタイトルだけを設定しても、ルートの説明は残ります。代替言語など、繰り返し指定できる値は、上位のレイヤーが同じものを再び追加した場合にのみ置き換えられます。ページの Open Graph 画像はデフォルトの画像を置き換えるため、投稿のヒーロー画像がサイトのデフォルト画像と並ぶことはありません。動画や音声ファイルも同様です。

<a name="open-graph-and-twitter"></a>
<!-- ## Open Graph and Twitter -->
## Open Graph and Twitter

<!-- When someone shares a link, the site that shows the preview reads the page's Open Graph and Twitter tags. With the [defaults above](#setting-defaults), the handler for `/posts/1` makes this call: -->
誰かがリンクを共有すると、プレビューを表示するサイトがそのページの Open Graph タグと Twitter タグを読み取ります。[defaults above](#setting-defaults) を使う場合、`/posts/1` のハンドラーは次の呼び出しを行います。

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
これで、ページの head には次のタグが含まれます。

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
head に Open Graph タグがあると、`og:title` と `og:description` はページのタイトルと説明にフォールバックします。デフォルト設定のカードなど、Twitter タグがあると、Twitter タグは Open Graph タグにフォールバックします。同じ値を 2 回設定する必要はほとんどなく、設定した値は常にフォールバックより優先されます。ソーシャルサイトに異なるテキストや画像を提供するには、`og_title`、`og_description`、`twitter_title`、`twitter_description`、または `twitter_image` を使用します。

<!-- A path, such as `/images/social.jpg`, becomes an absolute URL, because crawlers need one. -->
`/images/social.jpg` などのパスは、クローラーが絶対 URL を必要とするため、絶対 URL に変換されます。

<a name="icons-hints-and-other-tags"></a>
<!-- ## Icons, hints, and other tags -->
## Icons, hints, and other tags

<!-- Browsers also read the head for your site's icons, theme colors, and the fonts a page needs soon. `Head` has methods for these and the other common tags. Most applications set them once, in the defaults in `with_head`: -->
ブラウザーは、サイトのアイコン、テーマカラー、ページですぐに必要になるフォントについても head を読み取ります。`Head` には、これらやその他の一般的なタグ用のメソッドがあります。ほとんどのアプリケーションでは、`with_head` のデフォルト設定で一度だけ設定します。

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
専用のメソッドがないタグには、最後の 2 行のように `meta` または `link` を使用します。

<!-- On a paginated list, add `prev_page("/posts?page=1")` and `next_page("/posts?page=3")`, and use `canonical_with_query(["page"])` so each page is its own canonical URL. -->
ページ分割されたリストでは、`prev_page("/posts?page=1")` と `next_page("/posts?page=3")` を追加し、各ページがそれ自体の正規 URL になるように `canonical_with_query(["page"])` を使用します。

<a name="structured-data"></a>
<!-- ## Structured data -->
## Structured data

<!-- Search engines read JSON-LD structured data to show rich results, such as a product's price and stock next to its link. `schema` adds it to the head. The built-in types in `laravel::head::schema` are `Article`, `BlogPosting`, `Product`, `Offer`, `Brand`, `Breadcrumbs`, `Faq`, `Organization`, `Person`, `WebPage`, and `WebSite`: -->
検索エンジンは JSON-LD 構造化データを読み取り、商品のリンクの横に価格や在庫を表示するなどのリッチリザルトを表示します。`schema` はこれを head に追加します。`laravel::head::schema` の組み込み型は、`Article`、`BlogPosting`、`Product`、`Offer`、`Brand`、`Breadcrumbs`、`Faq`、`Organization`、`Person`、`WebPage`、`WebSite` です。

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
その他の schema.org 型については、`Thing::new("Recipe").set("name", "Pancakes")` のように、`Thing` でプロパティごとに値を構築します。頻繁に使用する型については、`Serialize` 構造体に `Schema` を実装します。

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
空の文字列や `None` を渡すのではなく、空の値は省略してください。[debug mode](configuration.md#debug-mode) では、空の値を含むスキーマがあると、その値のパスを示してレンダリングが失敗します。それ以外の場合、head は警告をログに記録し、そのスキーマを除外します。

<a name="metadata-from-packages"></a>
<!-- ## Metadata from packages -->
## Metadata from packages

<!-- A [package](packages.md) may give every application that installs it defaults and error metadata, such as a theme color. Set them in the service provider's `register` method with `app.head()`: -->
[package](packages.md) は、それをインストールするすべてのアプリケーションに、テーマカラーなどのデフォルト値やエラー用のメタデータを提供できます。サービスプロバイダーの `register` メソッド内で、`app.head()` を使って設定してください。

```rust
use laravel::container::Registrar;
use laravel::head::Head;

fn register(&self, app: &mut Registrar) {
    app.head().defaults(Head::new().theme_color("#ffffff"));
}
```

<!-- The application's `with_head` runs after every package, so its settings win. -->
アプリケーションの `with_head` はすべてのパッケージの後に実行されるため、その設定が優先されます。

<a name="testing-the-head"></a>
<!-- ## Testing the head -->
## Testing the head

<!-- `assert_head` reads the `<head>` of an HTML response, or the `head` prop of an Inertia visit, so one test covers views and Inertia pages alike: -->
`assert_head` は HTML レスポンスの `<head>`、または Inertia 訪問の `head` プロパティを読み取るため、1つのテストでビューと Inertia ページの両方をカバーできます。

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
| アサーション | 検証内容 |
| --- | --- |
| `title(text)` | head に、このテキストを持つ `<title>` が1つあること。 |
| `meta(name, content)` | この `name` または `property` を持つ `<meta>` タグに、この内容が含まれていること。 |
| `link(rel, href)` | `<link>` タグにこの `rel` と URL が設定されていること。 |
| `schema(type)` | JSON-LD スキーマに、`Product` などの指定された `@type` があること。 |
| `has(key)`, `missing(key)` | `robots`、`og:title`、`canonical` などのキーに一致するタグがあること、またはないこと。 |

<!-- To check that a [partial reload](inertia.md#testing-partial-reloads) leaves the `head` prop out, reload the page: -->
[partial reload](inertia.md#testing-partial-reloads) が `head` プロパティを含めないことを確認するには、ページを再読み込みします:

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
