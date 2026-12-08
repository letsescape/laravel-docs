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
シングルページアプリケーションを構築するには、通常、サーバー上の JSON API と、ルーティングを行い、その API からデータを読み込むブラウザー上のクライアントという、2 つのアプリケーションを構築する必要があります。そのため、一方を変更するたびに、もう一方にも対応する変更が必要になります。[Inertia](https://inertiajs.com) を使えば、API を省略できます。サーバーでレンダリングする [view](views.md) と同じようにルートとハンドラーを記述し、各ハンドラーは必要な props を渡して React、Vue、または Svelte のページコンポーネントをレンダリングします。

<!-- Inertia support is built into Laravel, in the `inertia` package. [New applications](installation.md) come set up with React, TypeScript, Tailwind, and [Vite](vite.md), and add the Inertia middleware for you, so you may start by [rendering a page](#rendering-pages). -->
Inertia のサポートは、Laravel の `inertia` パッケージに組み込まれています。[New applications](installation.md) には React、TypeScript、Tailwind、[Vite](vite.md) がセットアップされており、Inertia ミドルウェアも追加されるため、[rendering a page](#rendering-pages) から始められます。

<!--
> [!NOTE]
> This guide covers how Inertia works with Laravel. For client-side features such as links, prefetching, persistent layouts, and polling, check out the [Inertia documentation](https://inertiajs.com/docs/v3).
-->
> [!NOTE]
> このガイドでは、Laravel での Inertia の動作について説明します。リンク、プリフェッチ、永続レイアウト、ポーリングなどのクライアント側の機能については、[Inertia documentation](https://inertiajs.com/docs/v3) を参照してください。

<a name="the-inertia-middleware"></a>
<!-- ## The Inertia middleware -->
## The Inertia middleware

<!-- Inertia pages need `inertia.Middleware` on their routes. New applications add `inertia.Middleware` to the `web` [middleware group](middleware.md) in `bootstrap/app.go`, after the [authentication](authentication.md) middleware. The middleware shares the application's name and the logged-in user with every page, and renders errors with the `Error` page component: -->
Inertia のページには、ルートに `inertia.Middleware` が必要です。新しいアプリケーションでは、`bootstrap/app.go` 内の `web` [middleware group](middleware.md) に、[authentication](authentication.md) ミドルウェアの後で `inertia.Middleware` が追加されます。このミドルウェアは、アプリケーション名とログイン中のユーザーをすべてのページで共有し、`Error` ページコンポーネントでエラーをレンダリングします:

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
すべてのフィールドは省略可能です。`RootView` は、各ページを囲む HTML ドキュメントである [the root view](#the-root-view) の名前を指定し、デフォルトは `app` です。`Share` は [props every page receives](#shared-data) を返し、`ErrorPage` は [error page](#error-pages) コンポーネントの名前を指定し、`Version` は [asset version](#asset-versioning) を返し、`EncryptHistory` はすべてのページで [history encryption](#history-encryption) を有効にします。`AllErrors` はフィールドの [every validation message](#validation-errors) を送信し、`PreserveBigIntegers` は [large integers](#large-integers) を正確に保持します。`createInertiaApp` の呼び出しで `app` 以外の要素にページをマウントする場合は、`RootID` に同じ `id` を設定してください。

<!-- Inertia works only on routes that run `inertia.Middleware`, so a route in `routes/api.go` can't render a page. -->
Inertia は `inertia.Middleware` を実行するルートでのみ動作するため、`routes/api.go` 内のルートではページをレンダリングできません。

<a name="the-root-view"></a>
<!-- ## The root view -->
## The root view

<!-- A visitor's first request to your application gets a full HTML document called the root view, with the page inside it. Later visits fetch only the next page's data. The root view is a [view](views.md) whose data is an `inertia.Root`. In new applications, the root view is `resources/views/app.html`: -->
訪問者がアプリケーションに最初のリクエストを送信すると、ページを含む、ルートビューと呼ばれる完全な HTML ドキュメントが返されます。その後のアクセスでは、次のページのデータのみを取得します。ルートビューは [view](views.md) で、そのデータは `inertia.Root` です。新しいアプリケーションでは、ルートビューは `resources/views/app.html` です:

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
`inertia.Middleware` は、その `RootView` フィールドで指定されたビューをレンダリングします。フィールドが空の場合は、`app` をレンダリングします。ルートビューは次のフィールドを受け取ります。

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
| フィールド | 格納される内容 |
| --- | --- |
| `.Body` | ページ自体。 |
| `.Head` | タイトルなど、ページの [head metadata](head.md#in-inertia-pages) と、それに続く [server-side rendering](#server-side-rendering) が返すその他の head タグ。 |
| `.Component` | `Users/Show` などのページコンポーネント名。 |
| `.Props` | ページが受け取る形式のページの props。例：`{{.Props.auth.user.name}}`。 |
| `.URL`, `.Version` | ページのURLと[asset version](#asset-versioning)。 |
| `.SSR` | [SSR server](#server-side-rendering)が`.Body`をレンダリングしたかどうか。 |
| `.Data` | このセクションの最後に示すように、ハンドラーが `inertia.ViewData` で渡したデータ。 |

<!-- `.Head` and `.Body` are HTML that Laravel built and escaped, so they render as they are. The root view is an ordinary view, so it may call any of [Laravel's helpers](templates.md#laravels-helpers), such as `vite`, and it may use a layout. Outside [debug mode](errors.md#debug-mode), Laravel reads your Vite build once, so restart your application after you rebuild your assets. -->
`.Head` と `.Body` は Laravel が構築してエスケープした HTML なので、そのままレンダリングされます。ルートビューは通常のビューなので、`vite` などの [Laravel's helpers](templates.md#laravels-helpers) を呼び出すことができ、レイアウトも使用できます。[debug mode](errors.md#debug-mode) 以外では、Laravel は Vite のビルドを一度だけ読み込むため、アセットを再ビルドした後はアプリケーションを再起動してください。

<!-- Sometimes the root view needs a value that the page component doesn't, such as a class on the `<html>` element for a dark theme. To pass the root view data for one response without sending that data to the page, call `inertia.ViewData` before you render. The root view reads the value from `.Data`: -->
ダークテーマ用の `<html>` 要素のクラスなど、ページコンポーネントには不要な値がルートビューで必要になることがあります。そのデータをページに送信せず、1 回のレスポンスに対してルートビューに渡すには、レンダリングする前に `inertia.ViewData` を呼び出します。ルートビューは `.Data` から値を読み取ります:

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
Inertia の訪問では、ルートビューを含まない JSON としてページを受け取るため、`.Data` が使われるのはページ全体を読み込むときだけです。テーマを切り替えるハンドラーなど、ルートビューの表示内容を変更するハンドラーでは、ブラウザーが次のページを全体として読み込むよう、最後に [`inertia.Location`](#redirects) を返してください:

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
ページをレンダリングするには、ページコンポーネント名とその props を指定した `inertia.Render` をハンドラーから返します:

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
ページコンポーネントは `resources/js/pages` に配置されるため、`Users/Show` は `resources/js/pages/Users/Show.tsx` をレンダリングします。コンポーネントは各 prop を名前で受け取ります:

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
ページに必要な props が [shared data](#shared-data) だけであれば、ハンドラーを書く必要はまったくありません。`routes/web.go` で [`route.Inertia`](routing.md#view-and-inertia-routes) を使ってルートを登録し、URI とコンポーネント名を指定します:

```go
route.Inertia("/about", "About")
```

<a name="props"></a>
<!-- ### Props -->
### Props

<!-- `inertia.Props` is a map from each prop's name to its value. A value may be anything that encodes to JSON, such as a model. To set a nested prop, write its key with dots, so `"auth.permissions"` becomes `permissions` inside `auth`: -->
`inertia.Props` は、各 prop の名前をその値に対応付けるマップです。値には、モデルなど、JSON にエンコードできるものなら何でも指定できます。ネストした prop を設定するには、キーをドット区切りで記述します。これにより、`"auth.permissions"` は `auth` 内で `permissions` になります:

```go
return inertia.Render("Users/Show", inertia.Props{
	"user":             user,
	"auth.permissions": []string{"users.edit"},
})
```

<!-- Each key is the name the page reads, so name props the way your components expect, which is usually camelCase. To send a prop only sometimes, add it to the map in an `if` before you render. A prop you don't add isn't sent at all, while a nil pointer reaches the page as `null`: -->
各キーはページが読み取る名前なので、コンポーネントが期待する形式で props に名前を付けてください。通常は camelCase です。特定の場合にだけ prop を送信するには、レンダリングする前に `if` 内でマップに追加します。追加しなかった prop はまったく送信されませんが、nil ポインターは `null` としてページに届きます:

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
> ブラウザーはすべてのプロパティを受信し、ページを利用する誰もが各プロパティを読み取れます。ページに表示するものだけを送信し、新しいアプリケーションの `User` モデルがパスワードに対して行っているように、`json:"-"` を使って構造体の非公開フィールドを JSON から除外してください。

<a name="lazy-deferred-and-other-props"></a>
<!-- ### Lazy, deferred, and other props -->
### Lazy, deferred, and other props

<!-- Sometimes a page needs data that's slow to load, such as a user's posts, and you don't want the query to hold up the first render. Other props matter only to some visits. Inertia's client may ask for only some of a page's props in a partial reload, such as `router.reload({ only: ['posts'] })` after the user changes a filter. Inertia's prop types control when each prop loads and how the client combines the new value with what the page already has. -->
ページにはユーザーの投稿など、読み込みに時間がかかるデータが必要になることがあります。その場合、クエリによって初回のレンダリングを遅らせたくないでしょう。また、一部のアクセス時にしか必要のないプロパティもあります。Inertia のクライアントは、ユーザーがフィルターを変更した後の `router.reload({ only: ['posts'] })` のように、部分リロードでページの一部のプロパティだけを要求することがあります。Inertia のプロパティ型は、各プロパティをいつ読み込むか、またクライアントが新しい値をページにすでにある値とどのように組み合わせるかを制御します。

<!-- For example, this handler defers the user's posts, so the page renders first and fetches the posts right after: -->
たとえば、このハンドラーはユーザーの投稿の読み込みを遅延させるため、ページが先にレンダリングされ、その直後に投稿を取得します。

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
プロパティ関数はコンテキストを受け取り、値とエラーを返すため、クエリの `Get` メソッドをそのまま渡せます。すべてのプロパティ型は関数を受け付け、`inertia.Props` の通常の値としても関数を指定できます。その他の処理には、`inertia.Defer(func(ctx context.Context) (int, error) { ... })` のように関数リテラルを渡してください。Laravel は、ハンドラーが戻った後、ページのレンダリング時にプロパティ関数を実行し、リクエストのコンテキストを渡します。そのプロパティを要求しない部分リロードでは、その関数は実行されません。

<!-- On the page, wrap the deferred content in Inertia's `<Deferred>` component, with a `fallback` to show while the posts load: -->
ページでは、遅延読み込みするコンテンツを Inertia の `<Deferred>` コンポーネントで囲み、投稿の読み込み中に表示する `fallback` を指定します。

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
使用できるプロパティ型は次のとおりです。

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
| プロパティ | 動作 |
| --- | --- |
| `inertia.Lazy(fn)` | レスポンスにそのプロパティが含まれる場合にのみ計算されます。 |
| `inertia.Optional(fn)` | 部分リロードで要求された場合にのみ送信されます。 |
| `inertia.Defer(fn)` | 初回のレンダリングには含まれません。ページはその直後に、他の遅延プロパティとともに取得します。`inertia.Defer(fn, "sidebar")` は、`sidebar` グループの他のプロパティとともに、別のリクエストで取得します。 |
| `inertia.Always(value)` | すべてのレスポンスで送信されます。このプロパティを要求していない部分リロードでも送信されます。 |
| `inertia.Merge(value)` | 「さらに読み込む」リストのように、ページ上の値に追加されます。`.Prepend()` は新しい項目を先頭に配置し、`.MatchOn("id")` はページにすでにある項目を置き換えます。 |
| `inertia.DeepMerge(value)` | すべての階層で、ページ上のその値にマージされます。 |
| `inertia.Scroll(fn)` | Inertiaの`<InfiniteScroll>`コンポーネント用の[paginated](pagination.md#infinite-scroll)リストの1ページ。このコンポーネントは、次の各ページをリストに読み込みます。ページ型が`data`以外のキーに項目を保持している場合は、`.Wrapper("items")`でそのキーを指定します。 |
| `inertia.Once(value)` | 一度だけ解決され、ページへの再訪問時にも保持されます。`.Until(t)` は `t` の後にページで再読み込みさせ、`.As("billing.plans")` は専用のキーで保持するため、その prop に異なる名前を付けているページ間でも共有されます。 |

<!-- A merged prop doesn't have to be a list. For example, a [paginator](pagination.md) keeps its items in `data` next to its links. To merge only the list inside a value, name the list's path with `AppendAt`, or with `PrependAt` to put the new items first. In this example, the client appends each new page's users to the ones it has, and replaces the rest of the paginator, such as its links: -->
マージする prop はリストである必要はありません。たとえば、[paginator](pagination.md) はリンクと並んで `data` に項目を保持します。値の中のリストだけをマージするには、`AppendAt` でリストのパスを指定します。新しい項目を先頭に追加する場合は、`PrependAt` を使います。この例では、クライアントは新しいページのユーザーを既存のユーザーの末尾に追加し、リンクなど、ページネーターの残りの部分を置き換えます。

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
これらのメソッドは組み合わせられるため、`inertia.Defer(fn).Merge()` はマージされる遅延 prop になります。prop の関数がエラーを返すと、ハンドラーがそのエラーを `web.Fail` に渡した場合と同様に、ページが失敗します。1 つの遅延 prop の失敗によってページ全体が失敗しないようにするには、その prop で `.Rescue()` を呼び出します。すると Laravel はエラーを報告し、ページは他の props を受け取り、Inertia のクライアントはどの prop が失敗したかを把握します。

```go
"posts": inertia.Defer(model.Query[models.Post]().Latest("created_at").Get).Rescue(),
```

<a name="load-when-visible"></a>
<!-- ### Load when visible -->
### Load when visible

<!-- Some sections sit far down a page, such as a post's comments, and many visitors never scroll that far. Rather than load the comments with every visit, make them an `inertia.Optional` prop, which the page receives only when it asks for it: -->
投稿のコメントなど、ページのかなり下の方に配置されるセクションもあり、多くの訪問者はそこまでスクロールしません。アクセスのたびにコメントを読み込む代わりに、`inertia.Optional` prop にすると、ページが要求したときにだけ受け取るようになります。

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
ページでは、コメントを Inertia の `<WhenVisible>` コンポーネントで囲みます。スクロールによってコンポーネントが表示範囲に入ると、部分リロードで `comments` prop を要求し、コメントが届くまで `fallback` を表示します。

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
訪問者がコメントに到達する前に読み込みを開始するには、`<WhenVisible>` に `buffer={500}` などのピクセル単位の `buffer` を指定します。

<a name="large-integers"></a>
<!-- ### Large integers -->
### Large integers

<!-- JavaScript holds integers exactly only up to `9007199254740991`, so the browser rounds a larger one, such as a 64-bit ID from another system. A page that shows `9007199254740993` would show `9007199254740992`, and a link built from it would point at the wrong record. To keep such integers exact, set `PreserveBigIntegers` on `inertia.Middleware`: -->
JavaScript が整数を正確に保持できるのは `9007199254740991` までなので、別のシステムから取得した 64 ビットの ID など、それより大きな整数はブラウザーで丸められます。`9007199254740993` を表示するページには `9007199254740992` が表示され、その値から作成したリンクは誤ったレコードを指すことになります。このような整数を正確に保つには、`inertia.Middleware` で `PreserveBigIntegers` を設定します。

```go
m.Web.Append(inertia.Middleware{
	Share:               share,
	ErrorPage:           "Error",
	PreserveBigIntegers: true,
})
```

<!-- Laravel then sends each integer beyond that range in the props and flash data in a form that Inertia's client turns into a [`BigInt`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt), so type the prop as `bigint` in your component. Other integers stay numbers. To keep the integers of one page exact, call `inertia.PreserveBigIntegers(r)` in its handler instead. -->
すると Laravel は、props とフラッシュデータに含まれるその範囲を超える各整数を、Inertia のクライアントが [`BigInt`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt) に変換する形式で送信するため、コンポーネントでは prop の型を `bigint` にしてください。他の整数は数値のままです。1 つのページの整数を正確に保つには、代わりにそのハンドラーで `inertia.PreserveBigIntegers(r)` を呼び出します。

<a name="shared-data"></a>
<!-- ## Shared data -->
## Shared data

<!-- Some data belongs on every page, such as the logged-in user in your navigation bar. Instead of passing it from every handler, return it from the `Share` function of `inertia.Middleware`, and every page receives it along with its own props. In new applications, the `share` function in [`bootstrap/app.go`](#the-inertia-middleware) shares the application's name and the [logged-in user](authentication.md#retrieving-the-logged-in-user), which is `null` for a guest. A page's own prop replaces a shared prop of the same name. If `Share` returns an error, the request fails, as it would for an error from your handler. -->
ナビゲーションバーに表示するログイン中のユーザーなど、すべてのページに必要なデータもあります。各ハンドラーから渡す代わりに、`inertia.Middleware` の `Share` 関数から返すと、すべてのページが独自の props とともにそのデータを受け取ります。新しいアプリケーションでは、[`bootstrap/app.go`](#the-inertia-middleware) 内の `share` 関数がアプリケーション名と [logged-in user](authentication.md#retrieving-the-logged-in-user) を共有します。後者はゲストの場合、`null` になります。ページ独自の prop は、同じ名前の共有 prop を置き換えます。`Share` がエラーを返すと、ハンドラーからエラーが返された場合と同様に、リクエストが失敗します。

<!-- Every response carries the shared props, so share only what most pages use. `Share` runs on every request, before your handler. If your handler changes a shared value, such as the number of items in a cart kept in the session, or the value is expensive to compute, make the prop a function. Laravel runs the function when the page renders, after your handler returns: -->
すべてのレスポンスに共有 props が含まれるため、ほとんどのページで使うものだけを共有してください。`Share` はリクエストごとに、ハンドラーより前に実行されます。セッションに保持されているカート内の商品数など、共有値をハンドラーで変更する場合や、値の計算コストが高い場合は、その prop を関数にしてください。Laravel はハンドラーが戻った後、ページのレンダリング時にその関数を実行します:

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
`Share` はハンドラーより前に実行されるため、ログインやログアウトの後はリダイレクトして、次のページで新しいユーザーが共有されるようにしてください。

<a name="prefetching"></a>
<!-- ## Prefetching -->
## Prefetching

<!-- Inertia's `<Link>` component can load the next page's data before the visitor clicks, so the page appears at once. Add `prefetch` to a link, and the client loads the page when the visitor hovers over the link, then keeps the response for a short time: -->
Inertia の `<Link>` コンポーネントは、訪問者がクリックする前に次のページのデータを読み込めるため、ページがすぐに表示されます。リンクに `prefetch` を追加すると、訪問者がリンクにカーソルを合わせたときにクライアントがページを読み込み、そのレスポンスを短時間保持します:

```tsx
import { Link } from '@inertiajs/react';

<Link href="/dashboard" prefetch>
    Dashboard
</Link>
```

<!-- A visitor may hover over a link without ever following it, so a prefetch shouldn't count as a visit. If your handler does something on each visit, such as counting the page's views, skip it when `r.IsPrefetch()` reports that the request is a prefetch: -->
訪問者はリンクにカーソルを合わせても、実際にはリンク先に移動しないことがあるため、プリフェッチを訪問として数えるべきではありません。ページの閲覧数を数えるなど、ハンドラーが訪問のたびに何かを行う場合は、`r.IsPrefetch()` がリクエストをプリフェッチと判定したときにその処理をスキップしてください:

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
マウント時のプリフェッチや、プリフェッチしたページをクライアントが保持する期間について詳しくは、[Inertia prefetching documentation](https://inertiajs.com/docs/v3/data-props/prefetching) を参照してください。

<a name="forms"></a>
<!-- ## Forms -->
## Forms

<!-- Inertia's `<Form>` component and `useForm` hook submit to your handlers as ordinary HTTP requests. Your handler validates the input, saves it, and redirects, and Inertia's client shows the next page without a full page load. For example, this page posts a new post to `/posts`, and shows each field's error next to it: -->
Inertia の `<Form>` コンポーネントと `useForm` フックは、通常の HTTP リクエストとしてハンドラーに送信します。ハンドラーが入力を検証して保存し、リダイレクトすると、Inertia のクライアントはページ全体を読み込まずに次のページを表示します。たとえば、このページは新しい投稿を `/posts` に POST し、各フィールドの横にそのエラーを表示します:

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
ファイルのアップロード、フィールドのリセット、その他のクライアント側のオプションについて詳しくは、[Inertia forms documentation](https://inertiajs.com/docs/v3/the-basics/forms) を参照してください。

<a name="validation-errors"></a>
<!-- ### Validation errors -->
### Validation errors

<!-- Validate a form with [`r.Validate`](validation.md). When validation fails, Laravel redirects the visitor back, and the errors arrive in the page's `errors` prop, where Inertia's form helpers read them. Each field has its first message, such as `{"title": "The title field is required."}`. -->
[`r.Validate`](validation.md) でフォームを検証します。バリデーションに失敗すると、Laravel は訪問者を元のページにリダイレクトし、エラーはページの `errors` prop に渡され、Inertia のフォームヘルパーがそこから読み取ります。各フィールドには、`{"title": "The title field is required."}` のように最初のメッセージが入ります。

<!-- If your form shows every problem with a field at once, such as each rule a new password breaks, set `AllErrors` on `inertia.Middleware`. Each field then has a list of its messages, such as `{"password": ["The password field must be at least 12 characters.", "The password field must contain at least one number."]}`, so type `errors` as lists of strings on the page. -->
新しいパスワードが違反している各ルールなど、フィールドのすべての問題をフォームに一度に表示する場合は、`inertia.Middleware`で`AllErrors`を設定します。すると、各フィールドには`{"password": ["The password field must be at least 12 characters.", "The password field must contain at least one number."]}`のようなメッセージのリストが格納されるため、ページでは`errors`を文字列のリストとして型定義してください。

<!-- Sometimes your handler finds an error that the rules didn't catch, such as a name that's already taken. Return [`web.Invalid`](validation.md#adding-errors-after-validation) with the field and its message, and Laravel redirects back with that error in the `errors` prop: -->
すでに使用されている名前など、ルールでは検出できなかったエラーをハンドラーで検出することがあります。フィールドとそのメッセージを指定して[`web.Invalid`](validation.md#adding-errors-after-validation)を返すと、Laravelはそのエラーを`errors`プロパティに含めて元のページにリダイレクトします。

```go
return web.Invalid("name", "This name is already in use.")
```

<!-- If a page has several forms, you may validate one into a named bag with `r.ValidateIn("login", &form)`. Its errors then arrive under that name, such as `errors.login.email`. A form that sets Inertia's `errorBag` option gets its errors under that name, too. -->
ページに複数のフォームがある場合、`r.ValidateIn("login", &form)`を使って、そのうちの1つのバリデーション結果を名前付きバッグに格納できます。そのエラーは、`errors.login.email`のように、その名前の下に届きます。Inertiaの`errorBag`オプションを設定したフォームも、その名前の下でエラーを受け取ります。

<a name="flash-data"></a>
<!-- ### Flash data -->
### Flash data

<!-- After a form saves, you'll often want to tell the visitor that the save worked, such as with a toast or a banner. Flash the message with `inertia.Flash`, which works like [session flash data](session.md#flash-data). The next page receives the message in its `flash` field rather than its props, so the message doesn't come back when the visitor returns to the page through their browser history: -->
フォームの保存後には、トーストやバナーなどで、保存が成功したことを訪問者に伝えたい場合がよくあります。[session flash data](session.md#flash-data)と同様に動作する`inertia.Flash`を使って、メッセージをフラッシュします。次のページはプロパティではなく`flash`フィールドでメッセージを受け取るため、訪問者がブラウザーの履歴からそのページに戻っても、メッセージは再表示されません。

```go
func Store(r *web.Request) *web.Response {
	// Create the user...

	inertia.Flash(r, "toast", "User created!")

	return web.Back()
}
```

<!-- The value may be anything that encodes to JSON. To flash data to the page you're rendering rather than the next one, call `inertia.Flash` before `inertia.Render`. On the page, read the value from `usePage().flash`: -->
値には、JSONにエンコードできるものであれば何でも指定できます。次のページではなく、現在レンダリングしているページにデータをフラッシュするには、`inertia.Render`の前に`inertia.Flash`を呼び出します。ページでは、`usePage().flash`から値を読み取ります。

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
ほかのハンドラーと同様に、[`web.Redirect`](responses.md#redirects)でリダイレクトします。`PUT`、`PATCH`、または`DELETE`リクエストの後には、`inertia.Middleware`が`302`を`303`に変換するため、ブラウザーは`GET`リクエストでリダイレクト先にアクセスします。

<!-- An Inertia visit can't follow a redirect to another site, though. To send the visitor to an external URL, such as a payment page, or to force a full page load, return `inertia.Location` from your handler: -->
ただし、Inertiaの訪問では、別のサイトへのリダイレクトをたどることはできません。決済ページなどの外部URLに訪問者を移動させる場合や、ページ全体を強制的に読み込む場合は、ハンドラーから`inertia.Location`を返します。

```go
func Billing(r *web.Request) *web.Response {
	return inertia.Location("https://billing.stripe.com/p/session/test_123")
}
```

<!-- A browser doesn't send a URL's fragment to the server, so a redirect loses it. When a visitor follows a link to `/articles/old-slug#install` and your handler redirects to the article's new address, they land at the top of the page. To keep the fragment, call `inertia.PreserveFragment` before you redirect, and the client carries `#install` over to the redirect's URL, `/articles/new-slug#install`: -->
ブラウザーはURLのフラグメントをサーバーに送信しないため、リダイレクトするとフラグメントが失われます。訪問者が`/articles/old-slug#install`へのリンクをたどり、ハンドラーが記事の新しいアドレスにリダイレクトすると、ページの先頭に移動します。フラグメントを保持するには、リダイレクトの前に`inertia.PreserveFragment`を呼び出します。すると、クライアントが`#install`をリダイレクト先のURLである`/articles/new-slug#install`に引き継ぎます。

```go
func OldArticle(r *web.Request) *web.Response {
	inertia.PreserveFragment(r)

	return web.Redirect("/articles/new-slug")
}
```

<!-- Like `inertia.Flash`, `inertia.PreserveFragment` needs a session, so call it only on routes in the `web` middleware group. -->
`inertia.Flash`と同様に、`inertia.PreserveFragment`にはセッションが必要なので、`web`ミドルウェアグループ内のルートでのみ呼び出してください。

<a name="error-pages"></a>
<!-- ## Error pages -->
## Error pages

<!-- When a page fails, or a visitor follows a link to a page that doesn't exist, you want the error page to keep your application's layout. Name a page component in the `ErrorPage` field of `inertia.Middleware`, as new applications do with `ErrorPage: "Error"` in [`bootstrap/app.go`](#the-inertia-middleware). Errors then render as that Inertia page, from `resources/js/pages/Error.tsx`. -->
ページでエラーが発生した場合や、訪問者が存在しないページへのリンクをたどった場合も、エラーページではアプリケーションのレイアウトを維持したいものです。新しいアプリケーションが[`bootstrap/app.go`](#the-inertia-middleware)で`ErrorPage: "Error"`を指定しているように、`inertia.Middleware`の`ErrorPage`フィールドにページコンポーネント名を指定してください。これにより、エラーは`resources/js/pages/Error.tsx`のInertiaページとしてレンダリングされます。

<!-- The `Error` component receives `status` and `message` props, along with your shared props. Requests that expect JSON still get JSON, and server errors in [debug mode](errors.md#debug-mode) still show the debug page. -->
`Error`コンポーネントは、共有propsに加えて、`status`と`message`のpropsを受け取ります。JSONを期待するリクエストには引き続きJSONが返され、[debug mode](errors.md#debug-mode)でのサーバーエラーには引き続きデバッグページが表示されます。

<!-- On routes that run `inertia.Middleware`, the error page replaces your [error views](views.md#error-pages). A URL that matches no route doesn't run any route middleware, so new applications end `routes/web.go` with a [fallback route](routing.md#fallback-routes) that returns a `404`. "Not found" pages then render as the error page too: -->
`inertia.Middleware`を実行するルートでは、エラーページが[error views](views.md#error-pages)に置き換わります。どのルートにも一致しないURLではルートミドルウェアが一切実行されないため、新しいアプリケーションでは`routes/web.go`の末尾に、`404`を返す[fallback route](routing.md#fallback-routes)を配置しています。これにより、「見つかりません」ページもエラーページとしてレンダリングされます。

```go
route.Fallback(func(*web.Request) *web.Response {
	return web.Abort(http.StatusNotFound)
})
```

<a name="rendering-an-error-as-a-page"></a>
<!-- ### Rendering an error as a page -->
### Rendering an error as a page

<!-- Sometimes one kind of error deserves a page of its own, such as a declined card with a link to update the card. Give the error type a [`Respond` method](errors.md#errors-that-build-their-own-response) that renders the page. Laravel sends the response that `Respond` builds instead of your `Error` component: -->
カードが拒否された際にカード情報の更新リンクを表示する場合など、特定の種類のエラーに専用のページが適していることがあります。エラー型に、ページをレンダリングする[`Respond` method](errors.md#errors-that-build-their-own-response)を定義してください。Laravelは、`Error`コンポーネントの代わりに、`Respond`が構築したレスポンスを送信します。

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
[CSRF protection](csrf.md#how-laravel-protects-your-application)に失敗したリクエストには、`419 Page Expired`レスポンスが返されます。HTTPSを使用するモダンブラウザはそのオリジンチェックを通過しますが、通常のHTTPでは、フォームを開いている間にセッションの有効期限が切れた訪問者に`419`が返されます。CSRF保護は`inertia.Middleware`より前に実行されるため、レスポンスは`Error`コンポーネントではなくLaravelのエラーページとなり、Inertiaのクライアントはフォームの上にモーダルでそれを表示します。

<!-- For a better experience, send the visitor back to the form with a message. Write a function like `finishError` below, and set it as the [`Respond` function](errors.md#adjusting-every-error-response) of the `Errors` option in `bootstrap/app.go`, as in `Errors: web.Errors{Respond: finishError}`: -->
使い勝手を良くするには、メッセージとともに訪問者をフォームに戻してください。以下の`finishError`のような関数を作成し、`Errors: web.Errors{Respond: finishError}`のように、`bootstrap/app.go`の`Errors`オプションの[`Respond` function](errors.md#adjusting-every-error-response)として設定します。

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
`X-Inertia`のチェックと`303`の両方を維持してください。

<!--
- Checking the `X-Inertia` header limits the redirect to Inertia visits. A JSON client still gets the `419` with its message, and a form that another site submits still gets the error page rather than a redirect back to that site.
- The `303` makes the browser follow the redirect with a `GET` request. `inertia.Middleware` turns a `302` into a `303` after a `PUT`, `PATCH`, or `DELETE` request, but CSRF protection runs before `inertia.Middleware` does. With a `302`, the browser would repeat a `PATCH` against the previous page.
-->
- `X-Inertia` ヘッダーを確認することで、リダイレクトを Inertia の訪問に限定します。JSON クライアントには引き続きメッセージ付きの `419` が返され、別のサイトから送信されたフォームには、そのサイトへのリダイレクトではなく、引き続きエラーページが返されます。
- `303` によって、ブラウザーは `GET` リクエストでリダイレクト先にアクセスします。`inertia.Middleware` は、`PUT`、`PATCH`、または `DELETE` リクエストの後に `302` を `303` に変換しますが、CSRF 保護は `inertia.Middleware` よりも先に実行されます。`302` の場合、ブラウザーは前のページに対して `PATCH` を再実行してしまいます。

<!-- The message is [session flash data](session.md#flash-data) rather than Inertia flash data, because `inertia.Flash` also needs `inertia.Middleware` to have run. Share the message from your `share` function so the page can show it. Don't name the prop `status` or `message`, because your `Error` component receives the shared props along with its own: -->
このメッセージは Inertia のフラッシュデータではなく [session flash data](session.md#flash-data) です。これは、`inertia.Flash` も `inertia.Middleware` が実行済みである必要があるためです。ページでメッセージを表示できるように、`share` 関数からメッセージを共有してください。`Error` コンポーネントは自身の props とともに共有 props も受け取るため、この prop に `status` や `message` という名前を付けないでください。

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
Inertia は各ページの props をブラウザーの履歴に保持するため、戻るボタンを押すとリクエストなしでページを表示できます。ただし、訪問者がログアウトした後でも、誰かが戻るボタンを押すと、その訪問者が閲覧した非公開ページが表示される可能性があります。これを防ぐには、`bootstrap/app.go` 内の `inertia.Middleware` で履歴の暗号化を有効にしてください。

```go
m.Web.Append(inertia.Middleware{
	Share:          share,
	ErrorPage:      "Error",
	EncryptHistory: true,
})
```

<!-- Then call `inertia.ClearHistory(r)` in the handler that [logs the visitor out](authentication.md#logging-out). The next page tells the client to discard its encryption key, so the back button can no longer restore the encrypted pages. -->
次に、[logs the visitor out](authentication.md#logging-out)ハンドラーで `inertia.ClearHistory(r)` を呼び出します。次のページがクライアントに暗号化キーを破棄するよう指示するため、戻るボタンで暗号化されたページを復元できなくなります。

<!-- If you'd rather encrypt only some pages, such as billing pages, leave `EncryptHistory` off and call `inertia.EncryptHistory(r)` in those pages' handlers: -->
請求ページなど、一部のページだけを暗号化したい場合は、`EncryptHistory` を無効のままにして、それらのページのハンドラーで `inertia.EncryptHistory(r)` を呼び出してください。

```go
inertia.EncryptHistory(r)

return inertia.Render("Billing/Invoices", inertia.Props{"invoices": invoices})
```

<!-- The client encrypts with the browser's Web Crypto API, which works only on HTTPS sites and `localhost`. -->
クライアントはブラウザーの Web Crypto API を使って暗号化します。この API は HTTPS サイトと `localhost` でのみ動作します。

<a name="live-props"></a>
<!-- ## Live props -->
## Live props

<!-- Some pages show values that change while the user looks at them, such as an order's status or an unread notification count. A live prop reloads when the page receives one of its [broadcast events](broadcasting.md). The client reloads the prop with a partial reload, so the page gets whatever your handler returns at that moment. -->
注文のステータスや未読通知数など、ユーザーが見ている間に変化する値を表示するページもあります。ライブ prop は、ページがその prop の [broadcast events](broadcasting.md) のいずれかを受信すると再読み込みされます。クライアントは部分再読み込みでその prop を再読み込みするため、ページはその時点でハンドラーが返す値を受け取ります。

<!-- To make a prop live, pass the event to its `Live` method. The prop listens for the event on each channel the event's `BroadcastOn` returns: -->
prop をライブにするには、その `Live` メソッドにイベントを渡します。その prop は、イベントの `BroadcastOn` が返す各チャンネルでイベントをリッスンします。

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
アプリケーションでは、`OrderUpdated` は他のイベントとともに `app/events` パッケージに配置します。`Live` はイベントのチャンネルと名前を読み取るだけで、イベントをブロードキャストしません。複数のイベントで prop を再読み込みするには、各イベントを `Live` に渡します。すべての prop 型には、`inertia.Defer(fn).Live(event)` のように `Live` メソッドがあり、`inertia.Live(value, event)` は通常の値をライブにします。マージする prop はライブにできません。

<a name="set-up-the-client"></a>
<!-- ### Set up the client -->
### Set up the client

<!-- Live props need Inertia's client 3.11 or later, and a transport passed to the `live` option of `createInertiaApp`. First, update the client: -->
ライブ prop には、Inertia クライアントの 3.11 以降と、`createInertiaApp` の `live` オプションに渡すトランスポートが必要です。まず、クライアントを更新します。

```shell
npm install @inertiajs/react@^3.11.0 @inertiajs/vite@^3.11.0
```

<!-- For Reverb, [install and configure Echo](broadcasting.md#installing-echo), then pass the `echo()` transport in `resources/js/app.tsx`: -->
Reverb の場合は、[install and configure Echo](broadcasting.md#installing-echo) を行い、`resources/js/app.tsx` で `echo()` トランスポートを渡します。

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
クライアントは、ユーザーがページ間を移動する際に購読と購読解除を行います。プライベートチャンネルとプレゼンスチャンネルには認可が必要です。詳しくは、ブロードキャストガイドの [authorizing subscriptions](broadcasting.md#authorizing-subscriptions) に関するセクションを参照してください。

<a name="listen-on-one-channel"></a>
<!-- ### Listen on one channel -->
### Listen on one channel

<!-- A live prop listens on every channel that its event broadcasts on. If `OrderUpdated` broadcasts on both `orders.42` and `orders`, the prop reloads when any order changes. To listen on one channel, pass the channel and the event to `LiveOn`. The event's zero value is enough, because `LiveOn` only reads the event's name: -->
ライブ prop は、そのイベントがブロードキャストされるすべてのチャンネルをリッスンします。`OrderUpdated` が `orders.42` と `orders` の両方にブロードキャストする場合、いずれかの注文が変更されると prop が再読み込みされます。1 つのチャンネルをリッスンするには、チャンネルとイベントを `LiveOn` に渡します。`LiveOn` はイベント名だけを読み取るため、イベントのゼロ値で十分です。

```go
"orders": inertia.Defer(model.Query[models.Order]().Latest("id").Get).
	LiveOn(broadcast.Private("orders"), events.OrderUpdated{}),
```

<a name="throttle-reloads"></a>
<!-- ### Throttle reloads -->
### Throttle reloads

<!-- By default, the client reloads each live prop at most once a second. To change the interval for one prop, pass a length of time to `Throttle`. The client then reloads the prop once for all the events it receives in that time: -->
デフォルトでは、クライアントは各ライブ prop を最大で 1 秒に 1 回再読み込みします。1 つの prop の間隔を変更するには、`Throttle` に時間の長さを渡します。すると、クライアントはその時間内に受信したすべてのイベントに対して、prop を 1 回再読み込みします。

```go
"orders": inertia.Defer(model.Query[models.Order]().Latest("id").Get).
	LiveOn(broadcast.Private("orders"), events.OrderUpdated{}).
	Throttle(5 * time.Second),
```

<a name="broadcast-new-values"></a>
<!-- ### Broadcast new values -->
### Broadcast new values

<!-- By default, every page that listens for an event asks your server for the new value, so a dashboard open in a thousand tabs turns one event into a thousand requests. To avoid those requests, send the new values with the event. Give the event a `BroadcastProps` method that returns the new values by prop name: -->
デフォルトでは、イベントをリッスンするすべてのページが新しい値をサーバーに要求するため、1,000 個のタブで開かれたダッシュボードでは、1 つのイベントが 1,000 件のリクエストになります。これらのリクエストを避けるには、イベントとともに新しい値を送信します。prop 名をキーとして新しい値を返す `BroadcastProps` メソッドをイベントに追加します。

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
クライアントはリクエストを行わずに各値をページに書き込み、prop の値全体を置き換えます。各値のキーには、`order` のようなライブ prop のパスを使用します。`order` の下にネストされたライブ prop なら、`order.status` を使用します。リッスンしている prop の値がイベントに含まれていない場合、その prop は通常どおり再読み込みされます。イベントのペイロードについて詳しくは、ブロードキャストガイドの [Inertia live props](broadcasting.md#inertia-live-props) に関するセクションを参照してください。

<!-- Inertia's client sends the page's socket ID with each of its requests. So when your handler broadcasts the event with [`broadcast.ToOthers`](broadcasting.md#only-to-others), the page that made the change doesn't reload. -->
Inertiaのクライアントは、各リクエストにページのソケットIDを含めて送信します。そのため、ハンドラーが[`broadcast.ToOthers`](broadcasting.md#only-to-others)でイベントをブロードキャストすると、変更を行ったページは再読み込みされません。

<!--
> [!WARNING]
> Every subscriber to a channel receives the same values. Broadcast only values that every subscriber may see, and let values that depend on the user reload with a request.
-->
> [!WARNING]
> チャンネルのすべての購読者が同じ値を受け取ります。すべての購読者が閲覧できる値のみをブロードキャストし、ユーザーに依存する値はリクエストで再読み込みするようにしてください。

<a name="asset-versioning"></a>
<!-- ## Asset versioning -->
## Asset versioning

<!-- When you deploy new assets, visitors who already have your application open are still running the old JavaScript. Inertia notices the new asset version on their next visit and reloads the page, so they pick up the new assets. By default, the asset version is a hash of your Vite build's manifest, so each build gets a new version, and most applications don't need to change it. -->
新しいアセットをデプロイしたとき、すでにアプリケーションを開いている訪問者は、引き続き古いJavaScriptを実行しています。Inertiaは次回の訪問時に新しいアセットバージョンを検出してページを再読み込みするため、訪問者は新しいアセットを取得できます。デフォルトでは、アセットバージョンはViteビルドのマニフェストのハッシュなので、ビルドごとに新しいバージョンが割り当てられ、ほとんどのアプリケーションではこれを変更する必要はありません。

<!-- If you'd like to use a version of your own, such as your release's Git commit, return it from the `Version` function of `inertia.Middleware`: -->
リリースのGitコミットなど、独自のバージョンを使用したい場合は、`inertia.Middleware`の`Version`関数からその値を返してください。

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
サーバーサイドレンダリングを使用しない場合、初回の訪問では、ブラウザーがJavaScriptをダウンロードして実行するまで空のページが表示されます。サーバーサイドレンダリング（SSR）は初回の訪問時にサーバーでレンダリングを行うため、ブラウザーや検索エンジンは完全なHTMLを受け取ります。SSRはデフォルトで無効です。有効にするには、`.env`ファイルで`INERTIA_SSR`を設定してください。

```ini
INERTIA_SSR=true
```

<!-- While `npm run dev` runs, Vite renders your pages. In production, build the SSR bundle with `npm run build:ssr`, and run the SSR server alongside your application with `node bootstrap/ssr/app.js`. Laravel sends each page to the SSR server at `http://127.0.0.1:13714`. If your SSR server runs elsewhere, set `INERTIA_SSR_URL` to its address. -->
`npm run dev`の実行中は、Viteがページをレンダリングします。本番環境では、`npm run build:ssr`でSSRバンドルをビルドし、`node bootstrap/ssr/app.js`でアプリケーションと並行してSSRサーバーを実行します。Laravelは各ページを`http://127.0.0.1:13714`のSSRサーバーに送信します。SSRサーバーを別の場所で実行する場合は、`INERTIA_SSR_URL`にそのアドレスを設定してください。

<!-- If the SSR server is down or fails to render a page, Laravel logs the failure and the page renders in the browser instead. -->
SSRサーバーが停止しているか、ページのレンダリングに失敗した場合、Laravelはその失敗をログに記録し、代わりにブラウザーでページをレンダリングします。

<!-- Some pages can't render on the server, such as a map that reads the browser's `window` as it renders. To render one page in the browser alone, call `inertia.WithoutSSR(r)` in its handler: -->
レンダリング時にブラウザーの`window`を読み取る地図など、サーバーでレンダリングできないページもあります。特定のページをブラウザーだけでレンダリングするには、そのハンドラーで`inertia.WithoutSSR(r)`を呼び出してください。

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
> [Laravel Cloud](https://laravel.com/cloud)にデプロイすると、Cloud が SSR サーバーをビルドして実行できます。

<a name="testing-pages"></a>
<!-- ## Testing pages -->
## Testing pages

<!-- In your [HTTP tests](testing.md), use `AssertInertia` to check which page a response rendered, and `AssertProp` to check its props: -->
[HTTP tests](testing.md)では、`AssertInertia`を使ってレスポンスがどのページをレンダリングしたかを確認し、`AssertProp`を使ってその props を確認します。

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
prop のパスには、`user.name`や`users.0.name`のような「ドット」記法を使います。`AssertProp`は prop と期待値をエンコードした JSON を比較するため、構造体、マップ、スライスを渡すことができます。`AssertInertia`は、コンポーネントに対応する`Users/Show.tsx`などのファイルが`resources/js/pages`にあることも確認するため、コンポーネント名のスペルが間違っているとテストは失敗します。

<!-- These are the assertions you'll use most: -->
最もよく使うアサーションは次のとおりです。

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
| アサーション | 検証内容 |
| --- | --- |
| `AssertInertia(component)` | ページのコンポーネント。 |
| `AssertProp(path, want)` | prop の値。 |
| `AssertPropMissing(path)` | ページにそのプロパティが存在しないこと。 |
| `AssertDeferred(props...)` | ページがレンダリング後に各プロパティを読み込むこと。 |
| `AssertFlash(path, want)` | ページの[flash data](#flash-data)（例：`AssertFlash("toast", "User created!")`）。 |
| `AssertInertiaMatches(check)` | [fluent JSON assertions](testing.md#fluent-json-assertions)を含む props。 |
| `AssertTitle(text)`, `AssertMeta(name, content)` | ページの[head metadata](head.md#testing-the-head)。 |

<!-- Sometimes a test needs a prop's value for its next step, such as an invite link to follow. Decode the prop into a variable with `Prop`, which takes a pointer as `json.Unmarshal` does: -->
テストでは、アクセスする招待リンクなど、次のステップで prop の値が必要になることがあります。`Prop` を使って prop を変数にデコードします。これは `json.Unmarshal` と同様にポインタを受け取ります:

```go
var link string
client.Get("/events/7").AssertOK().Prop("inviteLink", &link)

client.Get(link).AssertOK()
```

<!-- `Flash` decodes the page's [flash data](#flash-data) into a variable, as `Prop` does for props. You'll use it for a value that the page shows only once, such as a new API token: -->
`Flash` はページの [flash data](#flash-data) を変数にデコードします。これは、`Prop` が props に対して行う処理と同じです。新しい API トークンなど、ページに一度だけ表示される値に使用します:

```go
var token string
client.Post("/profile/token", nil).Flash("token", &token)

client.WithHeader("Authorization", "Bearer "+token).GetJSON("/api/me").AssertOK()
```

<!-- A test can also catch a field you didn't mean to send, such as a user's email address on a public list. `AssertInertiaMatches` runs the [fluent JSON assertions](testing.md#fluent-json-assertions) on the props. Inside `Scope`, `First`, and `Each`, your function must check every key of the scoped prop, or call `Etc` to allow the rest: -->
テストでは、公開リストに含まれるユーザーのメールアドレスなど、送信するつもりのなかったフィールドも検出できます。`AssertInertiaMatches` は props に対して [fluent JSON assertions](testing.md#fluent-json-assertions) を実行します。`Scope`、`First`、`Each` の内部では、関数でスコープ内の prop のすべてのキーをチェックするか、`Etc` を呼び出して残りのキーを許可する必要があります:

```go
client.Get("/users").AssertInertia("Users/Index").AssertInertiaMatches(func(props *webtest.JSON) {
	props.Count("users", 3).
		First("users", func(user *webtest.JSON) { user.Equals("name", "Taylor").Missing("password").Etc() })
})
```

<!-- At the top level, you may leave props unchecked, such as `errors` and the props that every page shares. -->
トップレベルでは、`errors` やすべてのページで共有される props など、チェックしない props があってもかまいません。

<a name="testing-partial-reloads"></a>
<!-- ### Testing partial reloads -->
### Testing partial reloads

<!-- To test the props that a [partial reload](#lazy-deferred-and-other-props) receives, reload the page you asserted on. `ReloadOnly` asks for only the given props, as `router.reload({ only: [...] })` does in the browser. `ReloadExcept` asks for every prop except the given ones, and `Reload` reloads the whole page. Each reload sends the test client's cookies and logged-in user, and returns the reloaded page's response: -->
[partial reload](#lazy-deferred-and-other-props) が受け取る props をテストするには、アサーションを行ったページをリロードします。`ReloadOnly` は、ブラウザでの `router.reload({ only: [...] })` と同様に、指定された props のみを要求します。`ReloadExcept` は指定されたもの以外のすべての props を要求し、`Reload` はページ全体をリロードします。各リロードではテストクライアントの Cookie とログイン中のユーザーを送信し、リロードされたページのレスポンスを返します:

```go
page := client.Get("/dashboard").AssertPropMissing("stats")

page.ReloadOnly("stats").AssertProp("stats.visits", 120)

page.ReloadExcept("stats").AssertProp("user.name", "Taylor").AssertPropMissing("stats")
```

<!-- To load a page's [deferred props](#lazy-deferred-and-other-props) as the browser does after the first render, call `LoadDeferredProps`. To load only the props in some groups, call `LoadDeferredGroups` with the groups' names: -->
初回レンダリング後にブラウザが行うようにページの [deferred props](#lazy-deferred-and-other-props) を読み込むには、`LoadDeferredProps` を呼び出します。一部のグループに含まれる props のみを読み込むには、グループ名を指定して `LoadDeferredGroups` を呼び出します:

```go
page := client.Get("/dashboard").AssertDeferred("stats").AssertPropMissing("stats")

page.LoadDeferredProps().AssertProp("stats.visits", 120)

page.LoadDeferredGroups("sidebar").AssertProp("teams.0.name", "Laravel")
```
