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
誰かが検索結果でブログ記事を見つけたり、チャットで共有したりしたときに表示されるタイトル、説明、画像は、そのページの`<head>`に由来します。各ページには固有のタグが必要です。また、クローラーは最初のHTMLレスポンスだけを読み取るため、JavaScriptが実行される前にタグが存在していなければなりません。`head`パッケージは、[views](views.md)と[Inertia](inertia.md)のどちらのページでも、これらのタグをサーバー上で生成します。

<!-- You describe metadata with a `head.Head`. Your application sets defaults for every page, a route may add its own metadata, and a handler adds the metadata that depends on the request. For example, this handler gives each post's page the post's title, and tells social sites that the page is an article: -->
メタデータは`head.Head`で記述します。アプリケーションがすべてのページのデフォルト値を設定し、ルートが独自のメタデータを追加することもあり、ハンドラーがリクエストに依存するメタデータを追加します。たとえば、このハンドラーは各投稿のページにその投稿のタイトルを設定し、ページが記事であることをソーシャルサイトに伝えます。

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
新しいアプリケーションでは、Inertiaのルートビューですでにheadがレンダリングされます。独自のビュー用にレイアウトを作成する場合は、そこでもheadをレンダリングしてください。

<a name="in-views"></a>
<!-- ### In views -->
### In views

<!-- Call `head` inside your layout's `<head>` element, after the tags that are the same on every page, such as `charset` and `viewport`: -->
レイアウトの`<head>`要素内で、`charset`や`viewport`など、すべてのページで共通のタグの後に`head`を呼び出します。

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
headはビューとともにレンダリングされるため、ハンドラーが処理を返す前に`head.Merge`を呼び出してください。ビューからも、`{{head "Users"}}`のように`head`にタイトルを渡せます。タイトルは[title template](#titles)を通じてレンダリングされ、Laravelはハンドラーがマージしたタイトルの代わりにそのタイトルを使用します。ページがレイアウト内からそのタイトルを設定する方法については、テンプレートガイドの[layouts](templates.md#layouts)のセクションを参照してください。

<a name="in-inertia-pages"></a>
<!-- ### In Inertia pages -->
### In Inertia pages

<!-- Inertia's [root view](inertia.md#the-root-view) renders the head with `{{.Head}}`. Each page also carries its tags in a `head` prop, so Inertia's client can update the document's head as the visitor navigates. New applications turn this on with the client's `serverHead` option in `resources/js/app.tsx`: -->
Inertiaの[root view](inertia.md#the-root-view)は、`{{.Head}}`でheadをレンダリングします。各ページには`head`プロパティにもタグが含まれるため、Inertiaのクライアントは訪問者がページ間を移動する際にドキュメントのheadを更新できます。新しいアプリケーションでは、`resources/js/app.tsx`にあるクライアントの`serverHead`オプションでこれを有効にします。

```ts
createInertiaApp({
    serverHead: true,
    // ...
});
```

<!-- Leave out the client's `title` callback, because the server already renders your title through the [title template](#titles). Set the title, description, and social tags with `head.Merge`, and keep Inertia's `<Head>` component for tags the server doesn't render. If both set a `<title>`, the client's title replaces the server's once the page hydrates, while crawlers still read the server's title, so the two can disagree. -->
サーバーがすでに[title template](#titles)を通じてタイトルをレンダリングするため、クライアントの`title`コールバックは省略してください。タイトル、説明、ソーシャルタグは`head.Merge`で設定し、Inertiaの`<Head>`コンポーネントはサーバーがレンダリングしないタグに使用してください。両方が`<title>`を設定すると、ページのハイドレーション後にクライアントのタイトルがサーバーのタイトルを置き換えますが、クローラーは引き続きサーバーのタイトルを読み取るため、両者が一致しない場合があります。

<!-- For the same reason, don't render React's own `<title>` element in a page component. -->
同じ理由で、ページコンポーネント内で React 自体の `<title>` 要素をレンダリングしないでください。

<!-- A [partial reload](inertia.md#lazy-deferred-and-other-props), such as `router.reload({ only: ['reviews'] })`, leaves out the `head` prop, so the page keeps its head while some of its props change. Because Laravel sends the head as the `head` prop, a page prop or shared prop of your own named `head` fails the request with a `500`, so give yours another name. -->
`router.reload({ only: ['reviews'] })` などの [partial reload](inertia.md#lazy-deferred-and-other-props) では `head` prop が省略されるため、一部の prop が変更されても、ページの head は維持されます。Laravel は head を `head` prop として送信するため、独自のページ prop や共有 prop に `head` という名前を付けると、リクエストが `500` で失敗します。そのため、別の名前を付けてください。

<a name="setting-defaults"></a>
<!-- ## Setting defaults -->
## Setting defaults

<!-- Without any configuration, each page's title ends with your application's name, such as `About · Laravel`. Most sites also want a description, a canonical link, and social tags on every page. To set those defaults, give the `Head` option in `bootstrap/app.go` a `head.Config`: -->
何も設定しない場合、各ページのタイトルの末尾には、`About · Laravel` のようにアプリケーション名が付きます。ほとんどのサイトでは、すべてのページに説明、正規 URL リンク、ソーシャルタグも必要です。これらのデフォルトを設定するには、`bootstrap/app.go` の `Head` オプションに `head.Config` を指定します。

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
`head.CurrentURL()` は、クエリ文字列を除いた現在のページの URL にリンクするため、`/posts?utm_source=news` と `/posts` は同じ正規 URL を共有します。一覧のページ番号など、一部のクエリパラメータを残すには、`head.CurrentURL("page")` のようにその名前を指定します。別の場所にリンクするには、`head.CanonicalURL("/posts/1")` を使用します。

<a name="titles"></a>
<!-- ### Titles -->
### Titles

<!-- A page's title renders through the title template, where `%s` stands for the title. The template defaults to `%s · ` followed by your application's name, so a page titled `About` renders `About · Laravel`. A page without a title uses your application's name alone. A title in the defaults renders as written, without the template, and replaces the application's name on pages that set no title of their own. -->
ページのタイトルはタイトルテンプレートを通してレンダリングされ、`%s` がタイトルを表します。デフォルトのテンプレートは `%s · ` にアプリケーション名を続けたものなので、タイトルが `About` のページは `About · Laravel` としてレンダリングされます。タイトルのないページでは、アプリケーション名のみが使用されます。デフォルトに設定されたタイトルは、テンプレートを使わずに記述どおりにレンダリングされ、独自のタイトルを設定していないページではアプリケーション名の代わりに使用されます。

<!-- To change the template for every page, set `TitleTemplate` in the defaults. A [route group](#metadata-for-routes) may set its own template, such as `"%s · Admin"` for an admin area, and a template of `"%s"` renders titles as written: -->
すべてのページのテンプレートを変更するには、デフォルトで `TitleTemplate` を設定します。[route group](#metadata-for-routes) では、管理エリア用の `"%s · Admin"` など、独自のテンプレートを設定できます。また、テンプレートを `"%s"` にすると、タイトルが記述どおりにレンダリングされます。

```go
Defaults: head.Head{
	TitleTemplate: "%s | Laravel News",
},
```

<a name="error-pages"></a>
<!-- ### Error pages -->
### Error pages

<!-- Every error page gets its status's text as its title, such as `Not Found · Laravel`. Search engines shouldn't index error pages, and a missing page deserves a friendlier description. To set metadata for error pages, give `head.Config` an `Errors` function, which receives the response's status and returns the error page's metadata: -->
すべてのエラーページには、`Not Found · Laravel` など、そのステータスのテキストがタイトルとして設定されます。検索エンジンはエラーページをインデックスに登録すべきではなく、見つからないページには、より親切な説明が適しています。エラーページのメタデータを設定するには、`head.Config` に `Errors` 関数を指定します。この関数はレスポンスのステータスを受け取り、エラーページのメタデータを返します。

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
エラーページでは、Laravel はルートとハンドラーのメタデータの代わりにエラーメタデータを使用します。エラーメタデータは、独自の [error views](views.md#error-pages) と [Inertia error page](inertia.md#error-pages) に適用されます。エラーページでは、エラーメタデータで正規 URL リンクが設定されていない限り、そのリンクが省略されます。

<a name="metadata-for-routes"></a>
<!-- ## Metadata for routes -->
## Metadata for routes

<!-- Sometimes you know a page's metadata ahead of time, such as a contact page's title, or a robots rule for a whole admin area. Rather than set that metadata in a handler, attach a `head.Head` to the route or route group with `WithHead` in `routes/web.go`: -->
お問い合わせページのタイトルや、管理エリア全体の robots ルールなど、ページのメタデータがあらかじめわかっている場合があります。そのメタデータをハンドラーで設定する代わりに、`routes/web.go`で`WithHead`を使って、ルートまたはルートグループに`head.Head`を付与します。

```go
route.View("/contact", "contact", nil).WithHead(head.Head{Title: "Contact Us", Description: "Get in touch."})

admin := route.Prefix("/admin").WithHead(head.Head{Robots: "noindex, nofollow", TitleTemplate: "%s · Admin"})
admin.Get("/dashboard", dashboard.Show).WithHead(head.Head{Title: "Dashboard"})
```

<!-- When a route and its group both set the same tag, such as the title, Laravel uses the route's value. When an inner group and an outer group set the same tag, Laravel uses the inner group's value. A handler can still change any tag for its own page by calling `head.Merge`. -->
ルートとそのグループの両方でタイトルなどの同じタグを設定した場合、Laravel はルートの値を使用します。内側のグループと外側のグループで同じタグを設定した場合、Laravel は内側のグループの値を使用します。ハンドラーは、`head.Merge`を呼び出すことで、自身のページのどのタグでも変更できます。

<a name="metadata-for-a-page"></a>
<!-- ## Metadata for a page -->
## Metadata for a page

<!-- Most metadata depends on the request, such as the title of the post being viewed. `head.Merge` adds metadata to the current request's page. Call `head.Merge` before the response renders, with `r` in a handler or a middleware, or with the `ctx` that a handler passes to a function of your own. You may call it more than once, and a later call's values replace an earlier call's. For example, this handler gives a post its social image, and hides unpublished posts from search engines: -->
閲覧中の投稿のタイトルなど、ほとんどのメタデータはリクエストに依存します。`head.Merge`は、現在のリクエストのページにメタデータを追加します。レスポンスがレンダリングされる前に、ハンドラーやミドルウェア内で`r`を使って、またはハンドラーから独自の関数に渡される`ctx`を使って、`head.Merge`を呼び出してください。複数回呼び出すこともでき、後の呼び出しの値が前の呼び出しの値を置き換えます。たとえば、次のハンドラーは投稿にソーシャル共有用の画像を設定し、未公開の投稿を検索エンジンから非表示にします。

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
複数のハンドラーが同じモデルを記述する場合、モデルにその`head.Head`を返すメソッドを定義し、そのメソッドの結果を`head.Merge`に渡すことができます。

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
Laravel は、次の各レイヤーから、優先度の低い順にページのメタデータを結合します。

<!--
1. Your application's name, used as the title when nothing else sets one.
2. The defaults in `head.Config`.
3. The metadata on the route's groups, followed by the metadata on the route itself.
4. Each `head.Merge` call during the request, in the order you made them.
5. The title that a view passes to `head`, as in `{{head "Users"}}`.
6. On an error page, the status's text as the title, followed by the metadata from the `Errors` function.
-->
1. アプリケーション名。他でタイトルが設定されていない場合に、タイトルとして使用されます。
2. `head.Config`のデフォルト値。
3. ルートのグループのメタデータ、続いてルート自体のメタデータ。
4. リクエスト中の各`head.Merge`呼び出し。呼び出した順に適用されます。
5. `{{head "Users"}}`のように、ビューが`head`に渡すタイトル。
6. エラーページでは、タイトルとして使用されるステータスのテキスト、続いて`Errors`関数からのメタデータ。

<!-- For each field, Laravel uses the value from the highest layer that sets it, and keeps the lower layers' other fields. So a route's description stays in place when a handler sets only the title. A layer's `Images` replace the lower layers' images, so a post's hero image doesn't appear next to your site's default image. A `Meta` entry replaces a lower layer's entry with the same name, and a link replaces a lower layer's link with the same `Rel` and `Hreflang`. Other entries and links add to the ones below. -->
各フィールドについて、Laravel はそのフィールドを設定している最上位のレイヤーの値を使用し、下位レイヤーの他のフィールドは保持します。そのため、ハンドラーがタイトルだけを設定した場合、ルートの説明はそのまま保持されます。あるレイヤーの`Images`は下位レイヤーの画像を置き換えるため、投稿のヒーロー画像がサイトのデフォルト画像と並んで表示されることはありません。`Meta`エントリーは下位レイヤーの同じ名前のエントリーを置き換え、リンクは下位レイヤーの`Rel`と`Hreflang`が同じリンクを置き換えます。それ以外のエントリーやリンクは、下位レイヤーのものに追加されます。

<a name="open-graph-and-twitter"></a>
<!-- ## Open Graph and Twitter -->
## Open Graph and Twitter

<!-- When someone shares a link, the site that shows the preview reads the page's Open Graph and Twitter tags. For example, with the [defaults set earlier](#setting-defaults), suppose the handler for `/posts/1` makes this call: -->
誰かがリンクを共有すると、プレビューを表示するサイトは、そのページの Open Graph タグと Twitter タグを読み取ります。たとえば、[defaults set earlier](#setting-defaults)を使用して、`/posts/1`のハンドラーが次の呼び出しを行うとします。

```go
head.Merge(r, head.Head{
	Title:       "Introducing head metadata",
	Description: "Titles and social tags for every page.",
	Images:      []head.Image{{URL: "/images/social.jpg", Alt: "Introducing head metadata"}},
})
```

<!-- The page's head then has these tags: -->
これにより、ページの head には次のタグが含まれます。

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
ページに `Type` などの Open Graph フィールドがあると、`og:title` と `og:description` はページのタイトルと説明から取得されます。ページに `TwitterCard` があると、Twitter タグは Open Graph タグから取得されるため、同じ値を二度設定することはほとんどありません。ソーシャルサイト向けに別のテキストを指定するには、`Meta` でタグを設定します。Twitter タグもその設定に従います。

```go
head.Merge(r, head.Head{Meta: map[string]string{"og:title": "Read this first"}})
```

<!-- Laravel turns an image path, such as `/images/social.jpg`, into a full URL, because crawlers need one. -->
Laravel は、`/images/social.jpg` などの画像パスを完全な URL に変換します。クローラーには完全な URL が必要なためです。

<a name="other-tags"></a>
<!-- ## Other tags -->
## Other tags

<!-- If a page needs another `<meta>` tag that changes from page to page, such as an article's author, add the tag to `Meta` by name. Open Graph names, such as `og:locale` and `article:author`, render with a `property` attribute, and other names render with a `name` attribute: -->
記事の著者など、ページごとに変わる別の `<meta>` タグが必要な場合は、そのタグを名前で `Meta` に追加します。`og:locale` や `article:author` などの Open Graph の名前は `property` 属性付きで出力され、それ以外の名前は `name` 属性付きで出力されます。

```go
head.Merge(r, head.Head{Meta: map[string]string{
	"article:author": post.Author,
	"twitter:site":   "@laravelphp",
}})
```

<!-- `Links` adds `<link>` tags, such as links to the page in other languages, or to the previous and next pages of a list. On a list, also use `head.CurrentURL("page")`, so each page of the list keeps its `?page=` parameter in its canonical URL: -->
`Links` は、他の言語でのページへのリンクや、一覧の前後のページへのリンクなどの `<link>` タグを追加します。一覧では `head.CurrentURL("page")` も使用して、一覧の各ページの正規 URL に `?page=` パラメータが保持されるようにします。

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
アイコン、テーマカラー、フォントのプリロードなど、すべてのページで共通のタグは、レイアウトまたはルートビューに通常の HTML として記述します。新しいアプリケーションでは、`resources/views/app.html` も favicon に対してこの方法を使用しています。

<a name="structured-data"></a>
<!-- ## Structured data -->
## Structured data

<!-- Search engines read JSON-LD structured data to show rich results, such as a product's price and stock next to its search listing, or a page's breadcrumbs in place of its URL. Add the data to a page's `Schemas`, and each schema renders as a `<script type="application/ld+json">` tag in the head. The `head/jsonld` package has types for `Article`, `BlogPosting`, `Product`, `Offer`, `Brand`, `Breadcrumbs`, `FAQ`, `Organization`, `Person`, `WebPage`, and `WebSite`: -->
検索エンジンは JSON-LD 構造化データを読み取り、検索結果の横に商品の価格や在庫を表示したり、URL の代わりにページのパンくずリストを表示したりするリッチリザルトを提供します。ページの `Schemas` にデータを追加すると、各スキーマは head 内に `<script type="application/ld+json">` タグとして出力されます。`head/jsonld` パッケージには、`Article`、`BlogPosting`、`Product`、`Offer`、`Brand`、`Breadcrumbs`、`FAQ`、`Organization`、`Person`、`WebPage`、`WebSite` の型が用意されています。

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
各レイヤーのスキーマは下位レイヤーのスキーマに追加されるため、[defaults](#setting-defaults) 内の `jsonld.WebSite` でサイトについて一度記述すれば、各ページが独自のスキーマを追加できます。

<!-- For another schema.org type, use a `jsonld.Thing` with the type under `@type`, such as `jsonld.Thing{"@type": "Recipe", "name": "Pancakes"}`. If you use a type in several places, give a struct of your own a `SchemaType` method instead: -->
別の schema.org 型を使うには、`jsonld.Thing{"@type": "Recipe", "name": "Pancakes"}` のように、`@type` の下に型を指定した `jsonld.Thing` を使います。同じ型を複数の場所で使う場合は、代わりに独自の構造体に `SchemaType` メソッドを定義します:

```go
type JobPosting struct {
	Title    string `json:"title"`
	Location string `json:"jobLocation,omitzero"`
}

func (JobPosting) SchemaType() string { return "JobPosting" }
```

<!-- Leave empty fields out with `omitzero`, as `Location` does, rather than sending an empty string. A schema with an empty or null value fails the page with a `500` that names the value's path, so a product without a price doesn't reach search engines as a broken listing. -->
空の文字列を送信するのではなく、`Location` と同様に、`omitzero` を使って空のフィールドを省略します。空または null の値を持つスキーマがあると、その値のパスを示す `500` によってページがエラーになるため、価格のない商品が不完全な商品情報として検索エンジンに渡ることはありません。

<a name="testing-the-head"></a>
<!-- ## Testing the head -->
## Testing the head

<!-- In your [HTTP tests](testing.md), you may check a page's title, tags, and links. The head assertions read the `<head>` of an HTML response, or the `head` prop of an Inertia visit, so one test works for views and Inertia pages alike: -->
[HTTP tests](testing.md) では、ページのタイトル、タグ、リンクを確認できます。head のアサーションは、HTML レスポンスの `<head>`、または Inertia の訪問の `head` プロパティを読み取るため、1 つのテストでビューと Inertia ページの両方を同じようにテストできます:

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
| アサーション | チェック内容 |
| --- | --- |
| `AssertTitle(text)` | head に、このテキストを持つ `<title>` が1つあること。 |
| `AssertMeta(name, content)` | この `name` または `property` を持つ `<meta>` タグの内容が、指定された内容であること。 |
| `AssertMetaMissing(name)` | head に、この `name` または `property` を持つ `<meta>` タグがないこと。 |
| `AssertLink(rel, href)` | `<link>` タグがこの `rel` と URL を持つこと。 |
