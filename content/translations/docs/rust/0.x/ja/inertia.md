<!-- # Inertia -->
# Inertia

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
- [Testing pages](#testing-pages)
    - [Scoping assertions](#scoping-assertions)
    - [Testing partial reloads](#testing-partial-reloads)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Building a single-page application usually means maintaining two separate applications: a JSON API on the server and a frontend client that manages routing and data fetching. [Inertia](https://inertiajs.com) lets you skip the API. You define routes and handlers as you would for server-rendered views, and each handler renders a React, Vue, or Svelte page component with the props it needs. -->
シングルページアプリケーションでは通常、サーバーのJSON APIと、ルーティングやデータ取得を管理するフロントエンドという2つのアプリケーションを保守します。[Inertia](https://inertiajs.com) ならAPIを省けます。サーバーレンダリングのビューと同じようにルートとハンドラーを定義し、必要なpropsを持つReact、Vue、Svelteのページをレンダリングします。

<!-- For example, a handler in `src/http/handlers/posts.rs` loads a post and passes it to the `Posts/Show` component: -->
たとえば `src/http/handlers/posts.rs` のハンドラーが投稿を読み込み、`Posts/Show` へ渡します。

```rust
use laravel::inertia::{self, Page, props};

use crate::models::Post;

pub async fn show(post: Post) -> Page {
    inertia::render("Posts/Show", props! { post })
}
```

<!-- Your React component in `resources/js/pages/Posts/Show.tsx` receives `post` directly as a prop: -->
`resources/js/pages/Posts/Show.tsx` のReactコンポーネントは `post` を直接propとして受け取ります。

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

<!-- Inertia support is built into Laravel via the `inertia` Cargo feature, which is enabled by default. New Laravel applications come pre-configured with React, TypeScript, Tailwind, and Vite Plus, and register the Inertia middleware for you, so you can start [rendering pages](#rendering-pages) right away. -->
Laravelには、標準で有効な `inertia` Cargo機能としてInertiaが組み込まれています。新規アプリケーションではReact、TypeScript、Tailwind、Vite Plusの設定とミドルウェア登録が済んでおり、すぐにページをレンダリングできます（[rendering pages](#rendering-pages)）。

> [!NOTE]
> このガイドはLaravelとの統合と一般的な機能を説明します。永続レイアウト、手動訪問、スクロール管理、VueやSvelteのアダプターなどの詳細は [Inertia documentation](https://inertiajs.com/docs/v3) を参照してください。

<a name="the-inertia-middleware"></a>
<!-- ## The Inertia middleware -->
## The Inertia middleware

<!-- You configure Inertia in your application's `HandleInertiaRequests` middleware inside `src/http/middleware`. It implements the `inertia::Middleware` trait, whose methods all have defaults so you only override what you need. By default, new applications share the application's name with every page and render errors using the `Error` page component: -->
Inertiaは `src/http/middleware` 内の `HandleInertiaRequests` で設定します。`inertia::Middleware` トレイトの全メソッドには既定実装があるため、必要なものだけを上書きします。新規アプリケーションは名前を全ページで共有し、`Error` コンポーネントでエラーを描画します。

```rust
use laravel::inertia::{self, Props, props};
use laravel::prelude::*;

pub struct HandleInertiaRequests;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, _request: &Request) -> laravel::Result<Props> {
        Ok(props! {
            name => laravel::config().app.name.clone(),
        })
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
```

<!-- The trait's other methods customize the [root view](#using-another-root-view) and [asset version](#asset-versioning), and `configure` adjusts settings such as [history encryption](#history-encryption). -->
他のメソッドで [root view](#using-another-root-view) と [asset version](#asset-versioning) を変更し、`configure` で [history encryption](#history-encryption) などを調整します。

<!-- New applications register `HandleInertiaRequests` on the `web` [middleware group](middleware.md#middleware-groups) in `src/app.rs`: -->
新規アプリケーションは `src/app.rs` の `web` [middleware group](middleware.md#middleware-groups) に `HandleInertiaRequests` を登録します。

```rust
.with_middleware(|middleware, _| {
    middleware.web(|web| {
        web.append(inertia::middleware(HandleInertiaRequests));
    });
})
```

<!-- Inertia works only on routes that run `HandleInertiaRequests`. Calling `inertia::render` on a route outside the `web` group, such as an `api` route, returns a server error. -->
Inertiaは `HandleInertiaRequests` を実行するルートでのみ動作します。`api` など `web` グループ外で `inertia::render` を呼ぶとサーバーエラーになります。

<a name="the-root-view"></a>
<!-- ## The root view -->
## The root view

<!-- A user's first visit to your application receives a full HTML document called the root view, which bootstraps your frontend and mounts the page. Subsequent visits fetch only the next page's JSON data. By default, the root view is `resources/views/app.html`: -->
初回訪問では、フロントエンドを初期化してページをマウントするルートビューという完全なHTMLを受け取ります。その後は次ページのJSONだけを取得します。既定のルートビューは `resources/views/app.html` です。

```html
<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        {{ vite_react_refresh() }}
        {{ vite("resources/js/app.tsx", "resources/js/pages/" ~ page.component ~ ".tsx") }}
        {{ inertia_head }}
    </head>
    <body>
        {{ inertia }}
    </body>
</html>
```

| ルートビュー内の要素 | 描画する内容 |
| --- | --- |
| `{{ inertia }}` | Inertiaがページをマウントするルート要素。 |
| `{{ inertia_head }}` | ページの [head metadata](head.md#in-inertia-pages)。 |
| `{{ page }}` | `component`、`props`、`url`、`version` を含むページオブジェクト。 |
| `{{ vite(...) }}` | Viteエントリーポイントのアセットタグ。 |
| `{{ vite_react_refresh() }}` | Vite開発サーバー実行時のReact Fast Refresh。 |

<!-- The root view is a standard [view](views.md). It has access to data [shared with every view](views.md#sharing-data-with-all-views) and may extend a layout. To pass data only to the root view for a single response without sending it as an Inertia prop, chain `with_view_data` onto `render`: -->
ルートビューは通常の [view](views.md) で、全ビューの共有データ（[shared with every view](views.md#sharing-data-with-all-views)）を利用し、レイアウトを継承できます。単一応答でInertiaのpropにせずルートビューだけに渡すには、`render` に `with_view_data` をチェーンします。

```rust
inertia::render("Dashboard", ()).with_view_data("theme", "dark")
```

<!-- Outside [debug mode](configuration.md#debug-mode), Laravel caches the root view and Vite's manifest on startup, so restart your application after rebuilding your frontend assets. -->
[debug mode](configuration.md#debug-mode) 以外では起動時にルートビューとViteマニフェストをキャッシュするため、アセットを再ビルドしたら再起動してください。

<a name="using-another-root-view"></a>
<!-- ### Using another root view -->
### Using another root view

<!-- To render a different template as your root view, override `root_view` on `HandleInertiaRequests` and pass the view's name to `page.view`: -->
別のテンプレートを使うには `HandleInertiaRequests` の `root_view` を上書きし、`page.view` にビュー名を渡します。

```rust
use laravel::inertia::{self, RootPage};
use laravel::view::Html;

impl inertia::Middleware for HandleInertiaRequests {
    fn root_view(&self, page: &RootPage<'_>) -> laravel::Result<Html> {
        page.view("layouts.inertia").render()
    }
}
```

<a name="rendering-pages"></a>
<!-- ## Rendering pages -->
## Rendering pages

<!-- To render an Inertia page from a handler, call `inertia::render` with the page component's name and its props: -->
ハンドラーでページを描画するには、コンポーネント名とpropsを指定して `inertia::render` を呼びます。

```rust
use laravel::inertia::{self, Page, props};

use crate::models::User;

pub async fn show(user: User) -> Page {
    inertia::render("Users/Show", props! { user })
}
```

<!-- Page components live in `resources/js/pages`, so `"Users/Show"` renders `resources/js/pages/Users/Show.tsx`. -->
コンポーネントは `resources/js/pages` にあるため、`"Users/Show"` は `resources/js/pages/Users/Show.tsx` を描画します。

<!-- If a page needs no props beyond your [shared data](#shared-data), pass `()` as the second argument to `inertia::render("Dashboard", ())`. If the page doesn't need a handler at all, register it directly with [`route.inertia("/about", "About")`](routing.md#view-and-inertia-routes). -->
[shared data](#shared-data) 以外が不要なら、`inertia::render("Dashboard", ())` の第2引数に `()` を渡します。ハンドラーも不要なら [`route.inertia("/about", "About")`](routing.md#view-and-inertia-routes) で直接登録します。

<a name="props"></a>
<!-- ### Props -->
### Props

<!-- Build props with the `props!` macro, which works like `data!` for views. It accepts local variables by name as well as `name => value` pairs. Quote keys that aren't valid Rust identifiers, such as dot-notation paths for nested props: -->
ビューの `data!` のように動く `props!` でpropsを作ります。変数名と `name => value` のペアを受け付けます。ネストしたpropsのドットパスなど、Rust識別子でないキーは引用符で囲みます。

```rust
inertia::render(
    "Users/Show",
    props! { user, can_edit => true, "auth.permissions" => ["edit"] },
)
```

<!-- Keys keep the exact casing you write, so `can_edit` stays `can_edit`. If your frontend expects camelCase, write `canEdit => can_edit`. A variable listed by itself is borrowed so you can keep using it afterward, while a `name => value` pair takes ownership unless you pass `&value`. -->
キーは大文字小文字を維持し、`can_edit` は `can_edit` のままです。camelCaseが必要なら `canEdit => can_edit` と書きます。単独の変数は借用なので後でも使えますが、`name => value` は `&value` を渡さない限り所有権を取ります。

<!-- You may include props conditionally using `if`, `else if`, `else`, and `if let` blocks inside `props!`: -->
`props!` 内の `if`、`else if`、`else`、`if let` で条件付きpropsを指定できます。

```rust
inertia::render("Users/Show", props! {
    user,
    if user.is_admin {
        can_edit => true,
    }
    if let Some(team) = &user.team {
        team,
    }
})
```

<!-- A prop inside a false `if` block is omitted completely rather than sent as `null` (unlike an `Option::None` value). If a conditional expression returns a prop helper such as `inertia::once` on one branch and `null` on the other, use `inertia::null()` so both branches have the same `Prop` type: -->
偽の `if` 内のpropは、`Option::None` と違って `null` ではなく省略されます。片側が `inertia::once` などのヘルパー、他方が `null` の条件式には `inertia::null()` を使い、両方を `Prop` 型にします。

```rust
inertia::render("Users/Show", props! {
    user => if let Some(user) = user {
        inertia::once(async move || user)
    } else {
        inertia::null()
    },
})
```

<!-- If you prefer typed structs, you may pass any `Serialize` struct to `inertia::render` instead of `props!`: -->
型付き構造体なら、`props!` の代わりに任意の `Serialize` 構造体を `inertia::render` へ渡せます。

```rust
#[derive(Serialize)]
struct ShowProps {
    user: User,
    can_edit: bool,
}

inertia::render("Users/Show", ShowProps { user, can_edit: true })
```

<!-- Every prop is sent to the browser and visible to anyone inspecting the page. Send only what the page needs and mark private model fields with `#[serde(skip)]`. `PasswordHash` and `RememberToken` don't implement `Serialize`, so they can never be exposed in props by accident. -->
全propはブラウザーへ送られ、誰でも調べられます。必要な値だけを送り、非公開フィールドには `#[serde(skip)]` を付けます。`PasswordHash` と `RememberToken` は `Serialize` を実装しないため、誤って公開されることはありません。

<a name="deferred-props"></a>
<!-- ### Deferred props -->
### Deferred props

<!-- When a page includes expensive data that shouldn't delay the initial page render, such as a user's posts or dashboard analytics, wrap it in `inertia::defer`. Inertia omits the prop from the first response and fetches it automatically in a background request right after the page mounts: -->
投稿やダッシュボード分析など取得コストの高いデータで初期描画を遅らせたくない場合は、`inertia::defer` で包みます。初回から省き、マウント直後にバックグラウンドで自動取得します。

```rust
use laravel::inertia::{self, Page, props};

use crate::models::{Post, User};

pub async fn show(user: User) -> Page {
    let user_id = user.id;

    inertia::render("Users/Show", props! {
        user,
        posts => inertia::defer(async move || {
            Post::query().filter(Post::user_id.eq(user_id)).get().await
        }),
    })
}
```

<!-- Because prop callbacks run after your handler returns, they can't borrow local variables from the handler. Capture owned values with `async move`, copying or cloning anything the handler also needs (such as `user_id` above). -->
propのコールバックはハンドラー終了後に実行されるため、ローカル変数を借用できません。`async move` で値を所有し、上の `user_id` などハンドラーでも必要な値はコピーかクローンします。

<!-- On the frontend, wrap the deferred content in Inertia's `<Deferred>` component and pass a `fallback` element to display while the prop is loading: -->
フロントエンドでは `<Deferred>` で遅延コンテンツを包み、読み込み中に表示する `fallback` を渡します。

```tsx
import { Deferred } from "@inertiajs/react";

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

<!-- By default, all deferred props on a page are fetched together in a single follow-up request. To fetch slower props in a separate parallel request, assign them to a named group with `.group(...)`. You may also chain `.rescue()` so a failing prop doesn't prevent the other props in the request from loading: -->
標準では遅延propsは1つの後続リクエストでまとめて取得します。遅い値を別の並列リクエストにするには `.group(...)` でグループを指定します。`.rescue()` を付ければ、1つの失敗が他の読み込みを妨げません。

```rust
posts => inertia::defer(async move || {
    Post::query().filter(Post::user_id.eq(user_id)).get().await
})
.group("posts")
.rescue(),
```

<a name="load-when-visible"></a>
<!-- ### Load when visible -->
### Load when visible

<!-- Sometimes a section further down the page, such as comments or related items, doesn't need to be loaded unless the user actually scrolls to it. Pair `inertia::optional` on the server with Inertia's `<WhenVisible>` component on the frontend: -->
コメントや関連項目など、スクロールするまで読み込みが不要な箇所には、サーバーの `inertia::optional` とフロントエンドの `<WhenVisible>` を組み合わせます。

```rust
use laravel::inertia::{self, Page, props};

use crate::models::{Comment, Post};

pub async fn show(post: Post) -> Page {
    let post_id = post.id;

    inertia::render("Posts/Show", props! {
        post,
        comments => inertia::optional(async move || {
            Comment::query().filter(Comment::post_id.eq(post_id)).get().await
        }),
    })
}
```

<!-- On the frontend, `<WhenVisible>` watches the element with an `IntersectionObserver` and automatically requests the `comments` prop once it enters the viewport: -->
`<WhenVisible>` は `IntersectionObserver` で監視し、画面に入ると `comments` を自動要求します。

```tsx
import { WhenVisible } from "@inertiajs/react";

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

<!-- You may pass a pixel `buffer` prop, such as `buffer={500}`, to start loading the data before the user scrolls all the way to the element. -->
`buffer={500}` などピクセル単位の `buffer` を渡せば、要素に到達する前に取得を始められます。

<a name="lazy-deferred-and-other-props"></a>
<!-- ### Lazy and other props -->
### Lazy and other props

<!-- Beyond deferred props, Inertia provides prop helpers that control when each prop is evaluated and how the client updates it during partial reloads (such as `router.reload({ only: ['posts'] })` when a user changes a filter): -->
Inertiaは遅延props以外にも、評価時期と部分リロード時の更新を制御するヘルパーを提供します（フィルター変更時の `router.reload({ only: ['posts'] })` など）。

| Prop | 動作 |
| --- | --- |
| `inertia::lazy(async \|\| { .. })` | 応答に含まれる場合のみ評価。 |
| `inertia::optional(..)` | 部分リロードで明示的に要求した場合のみ送信。 |
| `inertia::always(value)` | 要求していない部分リロードを含め、すべての応答に含む。 |
| `inertia::merge(value)` | 「もっと見る」一覧などで既存値に追加。 |
| `inertia::once(..)` | 一度解決してクライアントへキャッシュ。`.until(7.days())` で期限、`.fresh_if(cond)` で条件付き強制更新。 |
| `inertia::scroll_with(async \|\| { .. })` | `<InfiniteScroll>` 用の [paginator](pagination.md#infinite-scroll) を包む（`inertia::scroll(paginator)` は取得済みのものを包む）。 |

<!-- You may chain `.when(condition, |prop| ..)` on any prop to apply modifiers conditionally. Any prop callback may return `laravel::Result` and use `?`. Laravel handles callback errors as it does handler errors, so `or_abort` works inside callbacks as well. -->
任意のpropに `.when(condition, |prop| ..)` を付け、条件付き修飾子を適用できます。コールバックは `laravel::Result` を返して `?` を使えます。エラーはハンドラーと同様に処理され、`or_abort` も使えます。

<a name="shared-data"></a>
<!-- ## Shared data -->
## Shared data

<!-- Some data belongs on every page, such as the logged-in user shown in your navigation bar. Rather than passing it from every handler, return it from `HandleInertiaRequests::share` so every page receives it alongside its own props. Because `share` is async and returns `laravel::Result`, it may query the database and use `?`. Keep shared data lean, since every Inertia response carries it. -->
ナビゲーションのログインユーザーなど全ページに必要な値は、各ハンドラーではなく `HandleInertiaRequests::share` で返します。独自propsと一緒に各ページへ届きます。`share` は非同期で `laravel::Result` を返すため、DB参照や `?` を使えます。全応答に含まれるため、小さく保ってください。

<!-- To share the logged-in user, call [`request.user()`](authentication.md#retrieving-the-logged-in-user). Pages receive `null` for guests: -->
ログインユーザーの共有には [`request.user()`](authentication.md#retrieving-the-logged-in-user) を使います。ゲストには `null` が渡ります。

```rust
use laravel::inertia::{self, Props, props};
use laravel::prelude::*;
use serde_json::json;

use crate::models::User;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let user: Option<User> = request.user().await?;

        Ok(props! {
            auth => json!({ "user": user }),
        })
    }
}
```

<!-- `share` runs on every request before your handler. If a shared prop is expensive to compute or may be modified by your handler (such as a shopping cart count stored in the session), wrap it in [`inertia::lazy`](#lazy-deferred-and-other-props) so Inertia evaluates it when the page renders after your handler returns. Because a lazy callback can't borrow `request`, clone the `Session` handle (which shares the request's session data) and move it into the closure: -->
`share` は各リクエストでハンドラーより先に実行されます。高コストな値や、セッションのカート数のようにハンドラーが変更し得る値は [`inertia::lazy`](#lazy-deferred-and-other-props) で包み、終了後の描画時に評価します。遅延コールバックは `request` を借用できないため、データを共有する `Session` ハンドルをクローンし、クロージャへ移動します。

```rust
async fn share(&self, request: &Request) -> laravel::Result<Props> {
    let session = request.session()?.clone();

    Ok(props! {
        cartCount => inertia::lazy(async move || {
            session.get::<Vec<String>>("cart").unwrap_or_default().len()
        }),
    })
}
```

<!-- Because `share` reads the authenticated user before your handler runs, always redirect after logging a user in or out so the next page receives the updated user. -->
`share` はハンドラー前にユーザーを読むため、ログイン、ログアウト後は必ずリダイレクトし、次ページに更新したユーザーを渡してください。

<a name="links-and-prefetching"></a>
<!-- ## Links and prefetching -->
## Links and prefetching

<!-- To navigate between pages without triggering a full browser reload, use Inertia's `<Link>` component in place of standard `<a>` tags: -->
ブラウザー全体を再読み込みせずに移動するには、Inertiaの `<Link>` コンポーネントを通常の `<a>` タグの代わりに使います。

```tsx
import { Link } from "@inertiajs/react";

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

<!-- When a link uses a method other than `GET` (such as `POST` or `DELETE`), pass `as="button"` so Inertia renders a `<button>` element instead of an anchor tag. -->
`POST` や `DELETE` など `GET` 以外なら、`as="button"` を指定してアンカーではなく `<button>` にします。

<a name="prefetching"></a>
<!-- ### Prefetching -->
### Prefetching

<!-- To make navigation feel instantaneous, add the `prefetch` prop to any `<Link>`. By default, Inertia prefetches the destination page's data when the user hovers over the link for more than 75 milliseconds and caches the response briefly so clicking the link renders immediately: -->
即座に移動できるようにするには `<Link>` に `prefetch` を付けます。標準では75ミリ秒を超えるホバーで先読みし、短時間キャッシュしてクリック時にすぐ描画します。

```tsx
import { Link } from "@inertiajs/react";

<Link href="/dashboard" prefetch>
    Dashboard
</Link>
```

<!-- To prefetch a page as soon as the link mounts rather than waiting for hover, pass `prefetch="mount"`. You may also customize how long the prefetched response is cached with `cacheFor`: -->
ホバーを待たずマウント時に先読みするには `prefetch="mount"` を指定します。`cacheFor` でキャッシュ期間も変更できます。

```tsx
<Link href="/dashboard" prefetch="mount" cacheFor="1m">
    Dashboard
</Link>
```

<!-- Because a user might hover over a link without clicking it, you can check [`request.prefetch()`](requests.md#content-negotiation) in your Rust handler to skip side effects such as incrementing a page view counter. -->
ホバーしてもクリックしない場合があるため、Rust側で [`request.prefetch()`](requests.md#content-negotiation) を確認し、閲覧数加算などを省けます。

<a name="forms"></a>
<!-- ## Forms -->
## Forms

<!-- Inertia's `<Form>` component and `useForm` hook submit standard HTTP requests to your Laravel handlers without triggering a full browser reload. Your handler validates the input, saves the data, and returns a redirect, and Inertia updates the page (or displays validation errors) automatically. -->
Inertiaの `<Form>` と `useForm` は全体再読み込みなしで通常のHTTPを送ります。ハンドラーがバリデーションして保存、リダイレクトすると、自動でページ更新やエラー表示が行われます。

<!-- For most forms, Inertia's `<Form>` component works like a standard HTML `<form>` while exposing `errors`, `processing`, and other state through a render prop: -->
通常 `<Form>` はHTMLの `<form>` のように動作し、render propで `errors`、`processing` などを提供します。

```tsx
import { Form } from "@inertiajs/react";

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

<!-- When you need programmatic control over form state, such as modifying fields dynamically or resetting values after submission, use the `useForm` hook instead: -->
動的なフィールド変更や送信後のリセットなど、プログラムで制御するには `useForm` を使います。

```tsx
import { useForm } from "@inertiajs/react";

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

<!-- On the server, your handler validates the submission with `Valid<T>`, saves the record, and returns a redirect: -->
サーバーでは `Valid<T>` で検証し、レコードを保存してリダイレクトします。

```rust
use laravel::model::create;
use laravel::prelude::*;

use crate::models::{Post, User};

#[laravel::input(fills = Post)]
#[validate(authenticated)]
pub struct NewPost {
    #[validate(required, max_length(255))]
    pub title: String,
    #[validate(required)]
    pub body: String,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewPost>,
) -> laravel::Result<Redirect> {
    let post = create!(Post { user: &user, ..input }).await?;

    Ok(redirect!(posts::show, &post))
}
```

<!-- If validation fails, Laravel redirects back automatically and populates `errors` on the page so `<Form>` and `useForm` display each field's error right away while keeping the user's input intact. -->
失敗すると自動で戻り、`errors` を設定します。`<Form>` と `useForm` は入力を保持したまま各フィールドのエラーを表示します。

> [!NOTE]
> アップロード、リセット、変更状態などのオプションは [Inertia forms documentation](https://inertiajs.com/docs/v3/the-basics/forms) を参照してください。

<a name="validation-errors"></a>
<!-- ### Validation errors -->
### Validation errors

<!-- Validate form submissions using [typed validation](validation.md) with `Valid<T>` or `request.validate::<T>().await?`. When validation fails, Laravel redirects back automatically and populates the page's `errors` prop so Inertia's form helpers display each field's error. -->
`Valid<T>` または `request.validate::<T>().await?` の [typed validation](validation.md) で検証します。失敗すると戻り、ページの `errors` によりフォームヘルパーが各エラーを表示します。

<!-- If your handler detects an error that validation rules didn't catch, such as a name that is already taken, return it with `invalid!`, which redirects back and populates the `errors` prop automatically: -->
使用済みの名前など、ルールで検出できなかったエラーは `invalid!` で返すと、自動で戻り `errors` に設定されます。

```rust
use laravel::validation::invalid;

invalid!(name => "This name is already in use.");
```

<a name="flash-data"></a>
<!-- ### Flash data -->
### Flash data

<!-- After saving a form, you'll often want to show a toast or confirmation banner on the next page. Call `inertia::flash`, which works like [session flash data](session.md#flash-data) but delivers the value in the page's `flash` field rather than its props, so the message doesn't reappear when the user navigates with their browser's back button: -->
保存後に次ページへトーストなどを出すには `inertia::flash` を使います。[session flash data](session.md#flash-data) と似ていますが、propsではなく `flash` に渡すため、戻るボタンで再表示されません。

```rust
use laravel::inertia;
use laravel::prelude::*;

pub async fn store() -> laravel::Result<Redirect> {
    // Create the user...

    inertia::flash("toast", "User created!")?;

    Ok(Redirect::back())
}
```

<!-- The flashed value may be any type that serializes to JSON. To flash data onto a page you are rendering directly, chain `flash` onto `inertia::render`: -->
JSONに変換できる任意の型を使えます。直接描画するページには `inertia::render` に `flash` をチェーンします。

```rust
inertia::render("Users/Index", props! { users }).flash("toast", "Welcome back!")
```

<!-- If you'd like to flash a message and redirect in a single chain, take `Inertia` as a handler argument: -->
1つのチェーンでメッセージ設定とリダイレクトを行うには、引数で `Inertia` を受け取ります。

```rust
use laravel::inertia::{HttpResponse, Inertia};

pub async fn update(inertia: Inertia) -> HttpResponse {
    // Update the user...

    inertia.flash("toast", "User updated!").back()
}
```

<!-- In your React layout, read flashed values from `usePage().flash`. Inertia types flash values as `unknown` by default, so check that `toast` is a string before rendering it: -->
Reactでは `usePage().flash` から読みます。既定型は `unknown` なので、`toast` が文字列か確認してから描画してください。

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

<!-- Redirect from Inertia handlers using [`Redirect`](responses.md#redirects) as usual. After a `PUT`, `PATCH`, or `DELETE` request, Laravel automatically converts `302` redirects into `303` so the browser follows the redirect with a `GET` request. -->
Inertiaでも通常どおり [`Redirect`](responses.md#redirects) を使います。`PUT`、`PATCH`、`DELETE` の後は `302` を `303` に自動変換し、ブラウザーが `GET` で追従します。

<!-- Because an Inertia XHR visit can't follow a redirect to another domain, return `inertia::location` when redirecting to an external URL (such as a Stripe checkout page) or when you want to force a full page reload: -->
InertiaのXHRは別ドメインへのリダイレクトに追従できません。Stripeの決済画面など外部URLへの移動や全ページ再読み込みには `inertia::location` を返してください。

```rust
use laravel::inertia::{self, HttpResponse};

pub async fn billing() -> laravel::Result<HttpResponse> {
    inertia::location("https://billing.stripe.com/p/session/test_123")
}
```

<a name="polling"></a>
<!-- ## Polling -->
## Polling

<!-- When a page needs to stay up to date on a regular interval without setting up WebSockets, use Inertia's `usePoll` hook. Pass the polling interval in milliseconds, and Inertia automatically reloads the page on that schedule and stops polling when the component unmounts: -->
WebSocketを設定せず定期更新するには `usePoll` を使います。ミリ秒単位の間隔で自動再読み込みし、アンマウント時にポーリングを停止します。

```tsx
import { usePoll } from "@inertiajs/react";

export default function Dashboard({ stats }: { stats: Stats }) {
    usePoll(5000);

    return <div>Active users: {stats.activeUsers}</div>;
}
```

<!-- To refresh only specific props on each poll, pass partial reload options as the second argument. You may also destructure `start` and `stop` to control polling manually: -->
特定のpropsだけを更新するには第2引数で部分リロードを指定します。`start` と `stop` を取り出して手動制御することもできます。

```tsx
import { usePoll } from "@inertiajs/react";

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

<!-- Some pages display values that change while the user is viewing them, such as an order's status or an unread notification count. A live prop automatically refreshes whenever the page receives a matching [broadcast event](broadcasting.md). By default, Inertia's client triggers a partial reload for that prop so it receives the latest value from your handler. -->
注文状態や未読数など、閲覧中に変わる値があります。live propは一致する [broadcast event](broadcasting.md) で自動更新されます。通常は部分リロードして、ハンドラーから最新値を受け取ります。

<!-- To make a prop live, pass `inertia::on(&event)` to its `live` method. The prop listens on every channel that the event broadcasts on: -->
liveにするには `live` に `inertia::on(&event)` を渡します。イベントの全配信チャネルを監視します。

```rust
use laravel::event::Event;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::models::Order;

#[derive(Event)]
#[event(broadcast(private = "orders.{order_id}"))]
pub struct OrderUpdated {
    pub order_id: i64,
}

pub async fn show(Params(order_id): Params<i64>) -> laravel::Result<Page> {
    Ok(inertia::render("Orders/Show", props! {
        order => inertia::lazy(async move || Order::find(order_id).await)
            .live(inertia::on(&OrderUpdated { order_id })?),
    }))
}
```

<!-- `inertia::on` only inspects the event's channel names and event name; it doesn't dispatch the event. To refresh a prop in response to multiple events, call `.live(...)` once for each event. Live props may also be `defer`, `optional`, `once`, or `always`, though `merge` props can't be live. -->
`inertia::on` はチャネル名とイベント名を調べるだけで送信しません。複数イベントにはそれぞれ `.live(...)` を呼びます。`defer`、`optional`、`once`、`always` にも使えますが、`merge` には使えません。

<a name="set-up-the-client"></a>
<!-- ### Set up the client -->
### Set up the client

<!-- Live props require Inertia's frontend client `3.11` or later and a transport passed to the `live` option of `createInertiaApp`. When using Reverb with React, [install and configure Echo](broadcasting.md#installing-echo), then pass the `echo()` transport in `resources/js/app.tsx`: -->
live propsにはフロントエンド `3.11` 以降と、`createInertiaApp` の `live` に渡すトランスポートが必要です。ReactとReverbではEchoを設定し（[install and configure Echo](broadcasting.md#installing-echo)）、`resources/js/app.tsx` に `echo()` を渡します。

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

<!-- Inertia subscribes and unsubscribes automatically as users navigate between pages. Private and presence channels require channel authorization; to learn more, check out the broadcasting guide's section on [authorizing subscriptions](broadcasting.md#authorizing-subscriptions). -->
Inertiaはページ移動に応じて自動で購読、解除します。privateやpresenceチャネルには認可が必要です。詳細は [authorizing subscriptions](broadcasting.md#authorizing-subscriptions) を参照してください。

<!-- To test live props locally, configure [broadcasting](broadcasting.md#configuration) to use Reverb and run `laravel reverb:start` alongside your application and queue worker. To learn more about running the local server, check out the [WebSockets guide](websockets.md). -->
ローカルでは [broadcasting](broadcasting.md#configuration) をReverbに設定し、アプリケーション、キューワーカーとともに `laravel reverb:start` を実行します。詳細は [WebSockets guide](websockets.md) を参照してください。

<a name="listen-on-one-channel"></a>
<!-- ### Listen on one channel -->
### Listen on one channel

<!-- By default, a live prop listens on every channel its event broadcasts on. If `OrderUpdated` broadcasts on both `orders.42` and `orders`, the prop would refresh whenever any order changes. To listen on a single specific channel, or to subscribe without constructing an event value, use `inertia::on_channel`: -->
標準ではイベントの全チャネルを監視します。`OrderUpdated` が `orders.42` と `orders` に配信されるなら、どの注文の変更でも更新します。特定チャネルのみ、またはイベント値を作らず購読するには `inertia::on_channel` を使います。

```rust
use laravel::broadcast::Channel;

orders => inertia::defer(async || Order::all().await)
    .live(inertia::on_channel::<OrderUpdated>(Channel::private("orders")?)),
```

<!-- `on_channel` uses the event name generated by `#[derive(Event)]`. If your event overrides `broadcast_as` manually, use `inertia::on` with an event instance instead. -->
`on_channel` は `#[derive(Event)]` の生成名を使います。`broadcast_as` を手動で上書きする場合は、イベントインスタンスを使う `inertia::on` にしてください。

<a name="throttle-refreshes"></a>
<!-- ### Throttle refreshes -->
### Throttle refreshes

<!-- By default, Inertia's client refreshes each live prop at most once per second. To change that interval for a specific prop, chain `.throttle(...)` with a duration. Events received during the interval are coalesced into a single refresh: -->
標準では各live propの更新は毎秒最大1回です。`.throttle(...)` に期間を渡して変更できます。間隔内のイベントは1回の更新にまとめられます。

```rust
orders => inertia::defer(async || Order::all().await)
    .live(inertia::on_channel::<OrderUpdated>(Channel::private("orders")?))
    .throttle(5.seconds()),
```

<a name="broadcast-new-values"></a>
<!-- ### Broadcast new values -->
### Broadcast new values

<!-- By default, every open tab listening for an event sends a partial reload request back to your server, which can create a spike of traffic if a dashboard is open in thousands of browsers at once. To push updated prop values directly inside the broadcast payload instead, implement `broadcast_props` in a [custom `Broadcast` implementation](broadcasting.md#custom-broadcasts), keyed by prop name: -->
通常は受信した全タブが部分リロードを送るため、数千のブラウザーで開くとトラフィックが急増します。更新値を配信データへ直接含めるには [custom `Broadcast` implementation](broadcasting.md#custom-broadcasts) の `broadcast_props` を実装し、prop名をキーにします。

```rust
use laravel::broadcast::{Broadcast, Channel};
use laravel::event::Event;
use serde_json::{Value, json};

#[derive(Event)]
#[event(broadcast)]
pub struct OrderUpdated {
    pub order_id: u64,
    pub status: String,
}

impl Broadcast for OrderUpdated {
    fn broadcast_on(&self) -> laravel::Result<Vec<Channel>> {
        Ok(vec![Channel::private(format!("orders.{}", self.order_id))?])
    }

    fn broadcast_props(&self) -> laravel::Result<Value> {
        Ok(json!({ "order": { "id": self.order_id, "status": self.status } }))
    }
}
```

<!-- Inertia's client updates those props directly in the browser without making an extra HTTP request. -->
クライアントは追加HTTPなしで、そのpropsをブラウザー内で直接更新します。

<!-- Inertia's client sends the page's socket ID on every request, so dispatching the event with `broadcast::event(event).to_others()` skips refreshing the tab that triggered the change. To learn more about broadcast dispatch options, check out the broadcasting guide's section on [dispatch options](broadcasting.md#dispatch-options). -->
クライアントは毎回ソケットIDを送るため、`broadcast::event(event).to_others()` で発行すると変更元のタブを除外できます。詳細は [dispatch options](broadcasting.md#dispatch-options) を参照してください。

> [!WARNING]
> 同じチャネルの全購読者に同一のペイロードが届きます。全員が閲覧できる値だけを配信し、ユーザー固有データは通常の部分リロードで更新してください。

<a name="error-pages"></a>
<!-- ## Error pages -->
## Error pages

<!-- When an error occurs or a visitor requests a missing URL, you usually want the error page to match your application's layout. Return a component name from `HandleInertiaRequests::error_page` to render errors with that Inertia component: -->
エラーや存在しないURLでもアプリケーションのレイアウトを使うには、`HandleInertiaRequests::error_page` でコンポーネント名を返してください。

```rust
use laravel::inertia;

impl inertia::Middleware for HandleInertiaRequests {
    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
```

<!-- Your `Error` component receives an `error` prop holding the error's `status` and `message` (matching the message shown on built-in [error pages](errors.md#error-pages)) along with your shared props. Treat shared props as optional inside `Error`, because any shared prop that fails to resolve is omitted from the error page. API requests that want JSON still receive JSON, and server failures in [debug mode](errors.md#debug-mode) still display the debug page. -->
`Error` は共有propsと、`status`、`message` を持つ `error` を受け取ります。メッセージは標準の [error pages](errors.md#error-pages) と同じです。解決に失敗した共有propは省かれるため、`Error` 内では任意として扱います。JSON要求は引き続きJSONを受け、[debug mode](errors.md#debug-mode) のサーバー障害はデバッグ画面を表示します。

<!-- On routes that run `HandleInertiaRequests`, this component replaces HTML [error views](errors.md#error-pages). Because an unmatched URL doesn't run route middleware, new applications end `src/routes/web.rs` with `route.fallback(async || laravel::abort(404))` so `404` pages render through your Inertia `Error` component as well. -->
`HandleInertiaRequests` のあるルートではHTMLの [error views](errors.md#error-pages) を置き換えます。未一致URLではミドルウェアが動かないため、新規アプリケーションは `src/routes/web.rs` の最後に `route.fallback(async || laravel::abort(404))` を置き、`404` も `Error` で描画します。

<a name="rendering-an-error-as-a-page"></a>
<!-- ### Rendering an error as a page -->
### Rendering an error as a page

<!-- To render a specific error type with a dedicated Inertia page, such as a declined-card page with a link to update billing details, register an error [renderer](errors.md#rendering-errors) in `src/app.rs` and render the page through `request.inertia()`: -->
支払い情報更新リンク付きのカード拒否画面など専用ページを使うには、`src/app.rs` にエラーの [renderer](errors.md#rendering-errors) を登録し、`request.inertia()` で描画します。

```rust
use laravel::inertia::props;
use laravel::prelude::*;
use serde_json::json;

#[derive(Debug, thiserror::Error)]
#[error("Your card was declined.")]
pub struct CardDeclined {
    pub code: String,
}

Application::configure()
    .with_errors(|errors, _| {
        errors
            .status::<CardDeclined>(402)
            .render(|error: &CardDeclined, request, status| {
                if request.wants_json() {
                    let body = json!({
                        "message": error.to_string(),
                        "code": error.code,
                    });

                    return Some((status, Json(body)).into_response());
                }

                let page = request
                    .inertia()?
                    .render("Billing/CardDeclined", props! { code => &error.code });

                Some((status, page).into_response())
            });
    })
```

<!-- `request.inertia()` returns `None` on routes that don't run `HandleInertiaRequests`, so `?` falls back to Laravel's default error rendering on those routes. -->
`HandleInertiaRequests` がないルートでは `request.inertia()` が `None` を返し、`?` により標準のエラー描画にフォールバックします。

<a name="expired-pages"></a>
<!-- ### Expired pages -->
### Expired pages

<!-- A request that fails [CSRF protection](csrf.md#how-laravel-protects-your-application) receives a `419 Page Expired` response. Modern browsers on HTTPS pass origin verification, but on plain HTTP or older browsers a user whose session expired while a form was open gets a `419`. Because CSRF protection runs before `HandleInertiaRequests`, Laravel renders the built-in `419` page and Inertia's client displays it in a modal over the form. -->
[CSRF protection](csrf.md#how-laravel-protects-your-application) に失敗すると `419 Page Expired` になります。HTTPSの現代的なブラウザーはオリジン検証を通過しますが、HTTPや古いブラウザーではフォーム表示中にセッションが切れると `419` になります。CSRFは `HandleInertiaRequests` より先なので、標準の `419` ページをフォーム上のモーダルで表示します。

<!-- For a smoother experience, redirect the user back to their form with a notice by registering a [responder](errors.md#adjusting-every-error-response) in `src/app.rs`: -->
より円滑に案内するには、`src/app.rs` に [responder](errors.md#adjusting-every-error-response) を登録し、通知付きでフォームへ戻します。

```rust
use laravel::prelude::*;

Application::configure()
    .with_errors(|errors, _| {
        errors.respond(|response, _error, request| {
            if response.status() == 419 && request.header("X-Inertia").is_some() {
                return Redirect::back()
                    .status(303)
                    .with("status", "The page expired. Please try again.")
                    .into_response();
            }

            response
        });
    })
```

<!-- Keep both the `X-Inertia` header check and the `303` status code: -->
`X-Inertia` の確認と `303` の両方を維持してください。

<!--
- Checking `X-Inertia` limits the redirect to Inertia visits so JSON clients still receive a `419` JSON response and cross-site form submissions still receive an error page.
- Returning `303` instructs the browser to follow the redirect with a `GET` request. Because `HandleInertiaRequests` hasn't run yet, Laravel hasn't converted `302` to `303` for `PUT`, `PATCH`, or `DELETE` requests, and a `302` would repeat the original request method.
-->
- `X-Inertia` により対象を限定し、JSONクライアントには `419` JSON、クロスサイトのフォーム送信にはエラーページを返し続けます。
- `303` は `GET` での追従を指示します。`HandleInertiaRequests` が未実行で、`PUT`、`PATCH`、`DELETE` の `302` を `303` に変換していないため、`302` では元のメソッドを繰り返します。

<!-- Because `HandleInertiaRequests` hasn't run yet, use `Redirect::with` to store the notice as [session flash data](session.md#flash-data). To display the notice, read `status` from the session in `HandleInertiaRequests::share`. The destination page receives the notice as `props.status`, not in its `flash` field: -->
`HandleInertiaRequests` が未実行なので、`Redirect::with` で [session flash data](session.md#flash-data) に保存します。`HandleInertiaRequests::share` でセッションの `status` を読みます。遷移先には `flash` でなく `props.status` として届きます。

```rust
async fn share(&self, request: &Request) -> laravel::Result<Props> {
    Ok(props! {
        status => request.session()?.get::<String>("status"),
    })
}
```

<a name="history-encryption"></a>
<!-- ## History encryption -->
## History encryption

<!-- Inertia caches each page's props in the browser's history state so the back button can restore previous pages instantly without a server request. After a user logs out, however, someone pressing the back button could still see private pages from their session. To prevent this, enable history encryption in `HandleInertiaRequests::configure`: -->
Inertiaはブラウザー履歴にpropsをキャッシュし、戻る操作でサーバー要求なしに復元します。ログアウト後も非公開ページが見える可能性があるため、`HandleInertiaRequests::configure` で履歴暗号化を有効にしてください。

```rust
use laravel::inertia;

impl inertia::Middleware for HandleInertiaRequests {
    fn configure(&self, config: inertia::Config) -> inertia::Config {
        config.encrypt_history(true)
    }
}
```

<!-- Then call `inertia::clear_history()?` when the user [logs out](authentication.md#logging-out). Inertia discards its encryption key so the browser's back button can no longer decrypt previously visited pages. -->
ログアウト時（[logs out](authentication.md#logging-out)）に `inertia::clear_history()?` を呼びます。鍵を破棄し、戻る操作で過去のページを復号できなくします。

<!-- If you only want to encrypt specific pages, leave `configure` unchanged and chain `.encrypt_history(true)` onto `inertia::render`: -->
特定ページだけなら `configure` はそのままで、`inertia::render` に `.encrypt_history(true)` を付けます。

```rust
inertia::render("Billing/Invoices", props! { invoices }).encrypt_history(true)
```

<!-- History encryption relies on the browser's Web Crypto API, which is available only over HTTPS and on `localhost`. -->
履歴暗号化はHTTPSと `localhost` でのみ利用できるWeb Crypto APIに依存します。

<a name="asset-versioning"></a>
<!-- ## Asset versioning -->
## Asset versioning

<!-- When you deploy new frontend assets, users with your application already open are still running older JavaScript. Inertia detects a version mismatch on their next visit and performs a full page reload so they pick up the new assets automatically. -->
新しいアセットを配備しても、開いているユーザーは古いJavaScriptを使います。Inertiaは次の訪問でバージョン差を検出し、全体を再読み込みして新アセットを取得します。

<!-- By default, Laravel computes the asset version by hashing your Vite build manifest. If you'd like to supply your own asset version, override `version` on `HandleInertiaRequests`: -->
Laravelは標準でViteマニフェストのハッシュを使います。独自の値は `HandleInertiaRequests` の `version` を上書きします。

```rust
use laravel::inertia;

impl inertia::Middleware for HandleInertiaRequests {
    fn version(&self) -> Option<String> {
        Some(env!("CARGO_PKG_VERSION").to_owned())
    }
}
```

<a name="server-side-rendering"></a>
<!-- ## Server-side rendering -->
## Server-side rendering

<!-- Without server-side rendering, a visitor's initial page load receives an empty root container until the browser downloads and executes your JavaScript bundle. Server-side rendering (SSR) renders that initial HTML on the server so browsers and search engines receive the complete markup immediately. -->
SSRなしではJavaScriptの取得、実行まで初回のルートコンテナは空です。サーバーサイドレンダリングは初期HTMLをサーバーで生成し、ブラウザーや検索エンジンに完全なマークアップを即座に渡します。

<!-- SSR is disabled by default. Enable it in `.env`: -->
SSRは既定で無効です。`.env` で有効にします。

```ini
INERTIA_SSR=true
```

<!-- During local development, Vite renders your pages on demand. In production, build the SSR bundle with `npm run build:ssr` and run the SSR server alongside your Laravel binary with `node bootstrap/ssr/app.js`. Make sure the bundle exists before starting your application, because outside debug mode Laravel checks for it only once on startup. -->
開発ではViteが必要時に描画します。本番では `npm run build:ssr` で構築し、Laravelバイナリとともに `node bootstrap/ssr/app.js` を実行します。デバッグ以外では起動時に一度だけ確認するため、先にバンドルを用意してください。

<!-- If the SSR server is unreachable or a page fails to render, Laravel falls back to normal client-side rendering automatically. -->
SSRサーバーに到達できないか描画に失敗すると、自動で通常のクライアントレンダリングに戻ります。

> [!NOTE]
> [Laravel Cloud](https://laravel.com/cloud) なら追加のサーバー管理なしでInertia SSRサーバーを自動構築、実行できます。

<a name="testing-pages"></a>
<!-- ## Testing pages -->
## Testing pages

<!-- In your [HTTP tests](testing.md), call `assert_inertia()` on a test response to assert against the rendered page component and props: -->
[HTTP tests](testing.md) ではレスポンスの `assert_inertia()` でコンポーネントとpropsを検証します。

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_user_page_shows_the_user(app: Application) {
    app.get("/users/1")
        .await
        .assert_inertia()
        .component("Users/Show")
        .has("user")
        .equals("user.name", "Taylor")
        .missing("user.password");
}
```

<!-- Prop paths support "dot" notation, such as `user.name` or `users.0.name`. Calling `component(...)` also verifies that a matching page file exists in `resources/js/pages`, so a misspelled component name fails the test. -->
パスは `user.name` や `users.0.name` のようなドット表記に対応します。`component(...)` は `resources/js/pages` のファイル存在も確認するため、名前の誤りで失敗します。

| アサーション | 検証内容 |
| --- | --- |
| `component(name)`、`url(url)`、`version(version)` | コンポーネント、URL、アセットバージョン。 |
| `has(path)`、`missing(path)` | propの存在、不在。 |
| `has_any(&[..])` | 列挙したpropの少なくとも1つが存在。 |
| `equals(path, value)` | propの値（オブジェクトのキー順は不問）。 |
| `satisfies(path, \|value: T\| ..)` | `T` に変換でき、`\|views: u64\| views > 10` などの条件を満たす。 |
| `contains(path, item)` | リスト要素やオブジェクト値が `item` と完全一致。部分検査は `satisfies`。 |
| `has_count(path, count)`、`has_count_in(path, 1..=3)` | リストやオブジェクトの要素数。 |
| `deferred(group, &[..])` | グループ内の遅延props。 |
| `flash(path, value)`、`has_flash(path)`、`missing_flash(path)` | ページのflashデータ。 |
| `scope(path, ..)`、`first(path, ..)`、`each(path, ..)` | 下記 [Scoping assertions](#scoping-assertions) のようなネストしたprops。 |

<a name="scoping-assertions"></a>
<!-- ### Scoping assertions -->
### Scoping assertions

<!-- To assert on a nested object, scope into it with `scope`. Paths inside the closure are relative to the scoped prop. Use `first` to scope into the first item of a list, and `each` to assert on every item in a list: -->
ネストしたオブジェクトには `scope` を使います。内部のパスは対象propからの相対パスです。先頭要素には `first`、全要素には `each` を使います。

```rust
app.get("/posts")
    .await
    .assert_inertia()
    .has_count("posts", 2)
    .first("posts", |post| {
        post.equals("title", "Hello")
            .satisfies("views", |views: u64| views > 10)
            .scope("author", |author| author.equals("name", "Taylor").etc())
    })
    .each("posts", |post| post.has("id").missing("author.email").etc());
```

<!-- A scoped closure fails if any prop inside the scoped object goes unasserted, catching unexpected props that slip onto a page. Call `etc()` at the end of a scope when you want to allow remaining props without asserting on each of them. -->
対象内に未検証のpropがあると失敗し、意図しないpropsを検出します。残りを個別検証せず許すには、末尾で `etc()` を呼びます。

<a name="testing-partial-reloads"></a>
<!-- ### Testing partial reloads -->
### Testing partial reloads

<!-- To test how a page behaves during a [partial reload](#lazy-deferred-and-other-props), reload the asserted page directly. `reload_only` requests only the specified props (matching `router.reload({ only: [..] })`), `reload_except` requests every prop except the listed ones, and `reload` reloads the entire page. Each reload reuses the original request's headers, cookies, and authenticated user: -->
[partial reload](#lazy-deferred-and-other-props) の検証には対象ページを直接再読み込みします。`reload_only` は指定値のみ（`router.reload({ only: [..] })` と同様）、`reload_except` は列挙したもの以外、`reload` は全体を取得します。元のヘッダー、Cookie、認証ユーザーを再利用します。

```rust
let page = app.get("/posts/1").await.assert_inertia();

page.missing("reviews");

page.reload_only(&["reviews"]).await.has_count("reviews", 3);

page.reload_except(&["reviews"]).await.has("post").missing("reviews");
```

<!-- To simulate the browser fetching [deferred props](#deferred-props) after the initial render, call `load_deferred_props`, or call `load_deferred_groups` to load only specific deferred groups: -->
初期描画後の [deferred props](#deferred-props) 取得を模擬するには `load_deferred_props`、特定グループだけなら `load_deferred_groups` を呼びます。

```rust
let page = app.get("/dashboard").await.assert_inertia();

page.missing("stats").deferred("default", &["stats"]);

page.load_deferred_props().await.has("stats.visits");

page.load_deferred_groups(&["sidebar"]).await.has("teams");
```
