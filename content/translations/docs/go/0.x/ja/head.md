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
検索結果でブログ記事を見つけたり、チャットで記事のリンクを共有したりしたときに表示されるタイトル、説明、プレビュー画像は、ページの `<head>` から取得されます。検索クローラーやリンクプレビューは JavaScript の実行前に最初の HTML レスポンスを読み取るため、これらのタグはサーバーでレンダリングする必要があります。`head` パッケージは、[views](views.md) と [Inertia](inertia.md) のどちらのページでも、head メタデータをサーバーで構築します。

<!-- You describe metadata with a `head.Head`. Your application sets defaults for every page, routes may add metadata that never changes, and handlers merge the metadata that depends on the request before returning a response. For example, this handler sets a post's title and description from its model's fields: -->
メタデータは `head.Head` で定義します。アプリケーションは全ページのデフォルト値を設定し、ルートは変化しないメタデータを追加でき、ハンドラはレスポンスを返す前にリクエストに依存するメタデータをマージします。例えば、次のハンドラはモデルのフィールドから記事のタイトルと説明を設定します。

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
新しいアプリケーションでは、Inertia のルートビューで head メタデータが既にレンダリングされます。独自のビュー用にレイアウトを作成する場合は、そこでも head をレンダリングしてください。

<a name="in-views"></a>
<!-- ### In views -->
### In views

<!-- Call `head` inside your layout's `<head>` element, right after the tags that are the same on every page, like `charset` and `viewport`: -->
レイアウトの `<head>` 要素内で、`charset` や `viewport` など、すべてのページで共通するタグの直後に `head` を呼び出します。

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
head はビューとともにレンダリングされるため、ハンドラーが戻る前に `head.Merge` を呼び出してください。スタイルシートとスクリプトは、`{{head}}` の後に [`vite`](templates.md#assets-with-vite) を使って読み込みます。

<!-- A view may also set its own title by passing one to `head`: `{{head "Users"}}`. Laravel renders that title through the [title template](#titles) and uses it in place of any title your handler merged. To learn how a page sets its title from inside a layout, check out the templates guide's section on [layouts](templates.md#layouts). -->
ビューは、`head` にタイトルを渡すことで、独自のタイトルを設定することもできます：`{{head "Users"}}`。Laravel はそのタイトルを [title template](#titles) を通してレンダリングし、ハンドラーでマージしたタイトルの代わりに使用します。レイアウト内からページのタイトルを設定する方法については、テンプレートガイドの [layouts](templates.md#layouts) のセクションを参照してください。

<a name="in-inertia-pages"></a>
<!-- ### In Inertia pages -->
### In Inertia pages

<!-- Inertia's [root view](inertia.md#the-root-view) renders the head with `{{.Head}}` instead of `head`. Laravel also includes the page's tags in a `head` prop, so Inertia's client updates the document's head as users navigate between pages. New applications enable this with the `serverHead` option in `resources/js/app.tsx`: -->
Inertia の [root view](inertia.md#the-root-view) は、`head` の代わりに `{{.Head}}` で head をレンダリングします。Laravel はページのタグを `head` prop にも含めるため、ユーザーがページ間を移動すると Inertia のクライアントがドキュメントの head を更新します。新しいアプリケーションでは、`resources/js/app.tsx` の `serverHead` オプションでこの機能を有効にします。

```ts
createInertiaApp({
    serverHead: true,
    // ...
});
```

<!-- Leave out Inertia's client-side `title` callback, because Laravel already applies your [title template](#titles) on the server. Set titles, descriptions, and social tags with `head.Merge`, and keep Inertia's `<Head>` component for tags the server doesn't render. If both set a `<title>`, the client replaces the server's title once the page hydrates, while crawlers still read the server's title. -->
Laravel はすでにサーバー上で [title template](#titles) を適用するため、Inertia のクライアント側の `title` コールバックは省略してください。タイトル、説明、ソーシャルタグは `head.Merge` で設定し、Inertia の `<Head>` コンポーネントはサーバーがレンダリングしないタグに使用してください。両方で `<title>` を設定すると、ページがハイドレーションされた時点でクライアントがサーバーのタイトルを置き換えますが、クローラーは引き続きサーバーのタイトルを読み取ります。

<!-- A [partial reload](inertia.md#lazy-deferred-and-other-props) like `router.reload({ only: ['reviews'] })` leaves out the `head` prop, so the page keeps its existing head tags while its other props refresh. -->
`router.reload({ only: ['reviews'] })` のような [partial reload](inertia.md#lazy-deferred-and-other-props) では `head` プロパティが省略されるため、ほかのプロパティが更新されても、ページは既存の head タグを保持します。

<a name="setting-defaults"></a>
<!-- ## Setting defaults -->
## Setting defaults

<!-- Out of the box, Laravel adds your application's name to every page title, like `About · Laravel`. Most applications also want a default description, a canonical link, and social tags on every page. To set those defaults, give the `Head` option in `bootstrap/app.go` a `head.Config`: -->
Laravel は初期状態で、`About · Laravel` のように、すべてのページタイトルにアプリケーション名を追加します。多くのアプリケーションでは、すべてのページにデフォルトの説明、正規リンク、ソーシャルタグも必要です。これらのデフォルト値を設定するには、`bootstrap/app.go` の `Head` オプションに `head.Config` を指定します。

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
`head.CurrentURL()` は、現在の URL からクエリ文字列を除いた URL の `<link rel="canonical">` タグをレンダリングするため、`/posts?utm_source=news` と `/posts` は同じ正規 URL を共有します。特定のクエリパラメーター（一覧のページ番号など）を保持するには、その名前を指定します：`head.CurrentURL("page")`。まったく別の URL を指定するには、`head.CanonicalURL("/posts/1")` を使用します。

<a name="titles"></a>
<!-- ### Titles -->
### Titles

<!-- Page titles render through a title template, where `%s` is replaced by the page's title. By default, the template is `%s · ` followed by your application's name, so a page titled `About` renders `About · Laravel`. Pages without a title render your application's name alone, and a `Title` set in the defaults renders as written, without the template. -->
ページタイトルはタイトルテンプレートを通してレンダリングされ、`%s` がページのタイトルに置き換えられます。デフォルトのテンプレートは、`%s · ` の後にアプリケーション名が続く形式なので、タイトルが `About` のページは `About · Laravel` としてレンダリングされます。タイトルのないページではアプリケーション名のみがレンダリングされ、デフォルト値に設定された `Title` はテンプレートを使わず、記述されたとおりにレンダリングされます。

<!-- To customize the template for every page or for a [route group](#metadata-for-routes) (like an admin area), set `TitleTemplate`. To render a single page's title as written, merge a template of `"%s"` along with the title: -->
すべてのページ、または[route group](#metadata-for-routes)（管理エリアなど）のテンプレートをカスタマイズするには、`TitleTemplate`を設定します。単一のページのタイトルをそのまま表示するには、タイトルとともに`"%s"`のテンプレートをマージします。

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
デフォルトでは、すべてのエラーページで、`Not Found · Laravel`のようなステータスの理由句がタイトルとして使われます。検索エンジンはエラーページをインデックスすべきではなく、`404`ページにはより明確な説明があると役立つため、`head.Config`に`Errors`関数を指定します。Laravelはレスポンスのステータスを渡してこの関数を呼び出し、関数はエラーページのメタデータを返します。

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
エラーメタデータはルートやハンドラのメタデータを上書きし、[error views](errors.md#error-pages) と [Inertia error page](inertia.md#error-pages) に適用されます。[`Render` function](errors.md#rendering-errors) で独自のエラーページを作る場合は、レスポンスを返す前に `head.ErrorPage(r, status)` を呼び出し、同じメタデータを適用してください。エラーメタデータで正規リンクを設定しない限り、エラーページに正規リンクは含まれません。

<a name="metadata-for-routes"></a>
<!-- ## Metadata for routes -->
## Metadata for routes

<!-- When a page's metadata never changes, such as a contact page's title or a robots rule for an entire admin area, attach a `head.Head` directly to a route or route group with `WithHead` in `routes/web.go`: -->
問い合わせページのタイトルや管理画面全体の robots ルールなど、ページのメタデータが変化しない場合は、`routes/web.go` の `WithHead` を使ってルートやルートグループに `head.Head` を直接設定してください。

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
ネストしたグループやルートで同じタグを設定すると、Laravel は最も具体的な値を使用します。ルートのメタデータはグループより、内側のグループは外側のグループより優先されます。

<a name="metadata-for-a-page"></a>
<!-- ## Metadata for a page -->
## Metadata for a page

<!-- Most metadata depends on the current request, such as the title and image of a specific post. Call `head.Merge` in a handler or middleware before the response renders, passing `r`. A function your handler calls may also merge metadata by passing on the `ctx` it receives from the handler. You may call `head.Merge` multiple times during a request, and later calls override earlier ones. -->
特定の記事のタイトルや画像など、ほとんどのメタデータは現在のリクエストに依存します。レスポンスがレンダリングされる前に、ハンドラやミドルウェアで `r` を渡して `head.Merge` を呼び出してください。ハンドラが呼び出す関数も、ハンドラから受け取った `ctx` を渡してメタデータをマージできます。1 回のリクエスト中に `head.Merge` を複数回呼び出すことができ、後の呼び出しが先の呼び出しを上書きします。

<!-- For example, this handler sets a post's Open Graph image from its `image_url` and `image_alt` columns, and hides unpublished drafts from search engines: -->
例えば、次のハンドラは `image_url` と `image_alt` カラムから記事の Open Graph 画像を設定し、未公開の下書きを検索エンジンから隠します。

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
複数のハンドラで同じモデルを記述する場合は、モデルのフィールドとともに `head.Head` を返すメソッドを定義し、ハンドラでその結果を `head.Merge` に渡すことができます。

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
Laravelは、優先度の低い順に6つのレイヤーからメタデータをマージします。

<!--
1. Your application's name, used as the fallback title.
2. The defaults in `head.Config`, set in `bootstrap/app.go`.
3. Metadata attached to route groups, followed by metadata attached directly to the route.
4. Each `head.Merge` call made during the request, in the order called.
5. The title a view passes to `head` (for example, `{{head "Users"}}`).
6. On error pages, the status's reason phrase as the title, followed by the metadata from the `Errors` function.
-->
1. フォールバックのタイトルとして使われるアプリケーション名。
2. `bootstrap/app.go`で設定された、`head.Config`のデフォルト値。
3. ルートグループに付与されたメタデータ、続いてルートに直接付与されたメタデータ。
4. リクエスト中に行われた各`head.Merge`呼び出し。呼び出された順に適用されます。
5. ビューが`head`に渡すタイトル（例：`{{head "Users"}}`）。
6. エラーページでは、タイトルとして使われるステータスの理由句、続いて`Errors`関数からのメタデータ。

<!-- For each field (`Title`, `Description`, and so on), the highest layer that sets it takes precedence, while lower layers keep their other fields. So a route's description stays in place when a handler only sets the title. `Meta`, `Links`, `ThemeColors`, `Icons`, `Preconnect`, `Preloads`, and `Feeds` combine across layers, and a higher layer replaces matching entries like the same `Meta` name, the same `ThemeColor` media query, or a link with the same `Rel` and `Hreflang`. A page's `Images` replace those from the lower layers, so a post's photo isn't rendered alongside your site's default social image. -->
各フィールド（`Title`、`Description`など）では、そのフィールドを設定している最上位のレイヤーが優先され、下位のレイヤーの他のフィールドは保持されます。そのため、ハンドラーがタイトルだけを設定しても、ルートの説明はそのまま残ります。`Meta`、`Links`、`ThemeColors`、`Icons`、`Preconnect`、`Preloads`、`Feeds`はレイヤー間で結合され、同じ`Meta`名、同じ`ThemeColor`メディアクエリ、同じ`Rel`と`Hreflang`を持つリンクなど、一致するエントリは上位のレイヤーによって置き換えられます。ページの`Images`は下位のレイヤーのものを置き換えるため、投稿の写真がサイトのデフォルトのソーシャル画像と並んで出力されることはありません。

<a name="open-graph-and-twitter"></a>
<!-- ## Open Graph and Twitter -->
## Open Graph and Twitter

<!-- When someone shares a link on social media or in a chat app, the link preview reads the page's Open Graph and Twitter Card tags. With the [defaults set earlier](#setting-defaults), calling `head.Merge` in the `/posts/1` handler: -->
ソーシャルメディアやチャットアプリでリンクを共有すると、リンクプレビューがページの Open Graph と Twitter Card のタグを読み取ります。[defaults set earlier](#setting-defaults) を適用した状態で、`/posts/1` ハンドラ内で `head.Merge` を呼び出すと：

```go
head.Merge(r, head.Head{
	Title:       "Introducing head metadata",
	Description: "Titles and social tags for every page.",
	Images:      []head.Image{{URL: "/images/social.jpg", Alt: "Introducing head metadata"}},
})
```

<!-- produces the following tags in the document's `<head>`: -->
文書の `<head>` に次のタグが生成されます。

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
ページに`Type`などのOpen Graphフィールドが1つでもある場合、`og:title`と`og:description`はページのタイトルと説明にフォールバックします。同様に、ページに`TwitterCard`がある場合、TwitterタグはOpen Graphの値にフォールバックします。ソーシャルサイトに異なるテキストを表示するには、`Meta`でタグを設定します。`Meta`のエントリは常にこれらのフォールバックより優先され、Twitterタグは設定した`og:title`、`og:description`、または`og:image`に従います。

```go
head.Merge(r, head.Head{Meta: map[string]string{"og:title": "Read this first"}})
```

<!-- Relative image paths like `/images/social.jpg` are expanded to absolute URLs, since social crawlers require full URLs. -->
ソーシャルクローラーは完全なURLを必要とするため、`/images/social.jpg`のような相対画像パスは絶対URLに展開されます。

<a name="icons-hints-and-other-tags"></a>
<!-- ## Icons, hints, and other tags -->
## Icons, hints, and other tags

<!-- Browsers also read `<head>` for favicons, theme colors, resource preloads, and RSS or Atom feeds. Most applications set these once in `Head.Defaults` inside `bootstrap/app.go`: -->
ブラウザは、ファビコン、テーマカラー、リソースのプリロード、RSS または Atom フィードのためにも `<head>` を読み取ります。多くのアプリケーションでは、`bootstrap/app.go` 内の `Head.Defaults` でこれらを一度設定します。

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
`As: "font"`を指定した`Preloads`では、`CrossOrigin`を明示的に設定しない限り、Laravelが`crossorigin`属性を自動的に追加します。これは、ブラウザーがプリロードされたフォントを常にCORSモードで取得するためです。RSSフィードには、`head.Atom`の代わりに`head.RSS`を使います。

<!-- For any `<meta>` tag without a dedicated field (like an article's author), add the tag to `Meta` by name. Open Graph names (like `og:locale` and `article:author`) render with a `property` attribute, and other names render with a `name` attribute: -->
専用のフィールドがない`<meta>`タグ（記事の著者など）は、名前を指定して`Meta`に追加します。Open Graphの名前（`og:locale`や`article:author`など）は`property`属性でレンダリングされ、それ以外の名前は`name`属性でレンダリングされます:

```go
head.Merge(r, head.Head{Meta: map[string]string{
	"article:author": post.Author,
	"twitter:site":   "@laravelphp",
}})
```

<!-- For any other `<link>` tag, such as a link to the page in another language or an OpenSearch description, add entries to `Links`: -->
別の言語のページへのリンクや OpenSearch の説明など、その他の `<link>` タグは `Links` に項目を追加してください。

```go
head.Merge(r, head.Head{Links: []head.Link{
	{Rel: "alternate", Href: "/fr/posts", Hreflang: "fr"},
	{Rel: "search", Href: "/opensearch.xml", Type: "application/opensearchdescription+xml", Title: "Search"},
}})
```

<!-- On paginated pages, pass your paginator to `head.Paginated`. It keeps the paginator's page parameter (`page` or `cursor`) in the canonical URL and adds `<link rel="prev">` and `<link rel="next">` tags when neighboring pages exist: -->
ページ分割されたページでは、ペジネーターを`head.Paginated`に渡します。これにより、ペジネーターのページパラメーター（`page`または`cursor`）が正規URLに保持され、前後のページが存在する場合は`<link rel="prev">`タグと`<link rel="next">`タグが追加されます:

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
検索エンジンは JSON-LD 構造化データを読み取り、検索結果の横に商品の価格や在庫状況などのリッチリザルトを表示します。ページの `Schemas` にデータを追加すると、各スキーマが `<script type="application/ld+json">` タグとしてレンダリングされます。`head/jsonld` パッケージは、`Article`、`BlogPosting`、`Product`、`Offer`、`Brand`、`Breadcrumbs`、`FAQ`、`Organization`、`Person`、`WebPage`、`WebSite` の型を提供します。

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
他のフィールドとは異なり、あるレイヤーのスキーマは下位レイヤーのスキーマに追加されるため、[defaults](#setting-defaults)で`jsonld.WebSite`を使ってサイトを一度記述し、各ページで独自のスキーマを追加できます。

<!-- For any other schema.org type, use a `jsonld.Thing` with the type under `@type`, for example `jsonld.Thing{"@type": "Recipe", "name": "Pancakes"}`. If you reuse a custom schema type across your application, give a struct of your own a `SchemaType` method: -->
その他のschema.orgの型には、`@type`に型を指定した`jsonld.Thing`を使用します。例: `jsonld.Thing{"@type": "Recipe", "name": "Pancakes"}`。アプリケーション全体でカスタムスキーマ型を再利用する場合は、独自の構造体に`SchemaType`メソッドを定義します:

```go
type JobPosting struct {
	Title    string `json:"title"`
	Location string `json:"jobLocation,omitzero"`
}

func (JobPosting) SchemaType() string { return "JobPosting" }
```

<!-- Omit empty fields with `omitzero`, as `Location` does, rather than sending empty strings or `nil`. A schema containing an empty value fails the page with a `500`, and in [debug mode](errors.md#debug-mode) the error page names the empty value's path. -->
空文字列や `nil` を送る代わりに、`Location` のように `omitzero` で空のフィールドを省略してください。空の値を含むスキーマはページを `500` エラーにし、[debug mode](errors.md#debug-mode) ではエラーページに空の値のパスが表示されます。

<a name="testing-the-head"></a>
<!-- ## Testing the head -->
## Testing the head

<!-- In your [HTTP tests](testing.md), the head assertions inspect either the `<head>` of an HTML response or the `head` prop of an Inertia page, so the same assertions work for views and Inertia pages: -->
[HTTP tests](testing.md) では、head のアサーションが HTML レスポンスの `<head>` または Inertia ページの `head` prop を検査するため、同じアサーションをビューと Inertia ページの両方で使えます。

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
| アサーション | 検証内容 |
| --- | --- |
| `AssertTitle(text)` | head に、指定されたテキストを持つ `<title>` が1つだけ含まれていること。 |
| `AssertMeta(name, content)` | 指定された `name` または `property` を持つ `<meta>` タグの内容が期待どおりであること。 |
| `AssertMetaMissing(name)` | head に、`robots` のような指定された `name` または `property` を持つ `<meta>` タグがないこと。 |
| `AssertLink(rel, href)` | `<link>` タグに指定された `rel` と URL があること。 |
| `AssertLinkMissing(rel)` | エラーページの `canonical` のように、指定された `rel` を持つ `<link>` タグが head にないこと。 |
| `AssertSchema(type)` | JSON-LD スキーマが、`Product` のような指定された `@type` を持つこと。 |

<!-- To verify that a [partial reload](inertia.md#testing-partial-reloads) leaves out the `head` prop, reload the page and assert `AssertPropMissing("head")`: -->
[partial reload](inertia.md#testing-partial-reloads)で`head`プロパティが省略されることを確認するには、ページを再読み込みし、`AssertPropMissing("head")`をアサートします:

```go
func TestReviewsReloadWithoutTheHead(t *testing.T) {
	client := tests.New(t)

	client.Get("/products/1").ReloadOnly("reviews").AssertPropMissing("head")
}
```
