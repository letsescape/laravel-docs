<!-- # Inertia -->
# Inertia

<!--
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
- [Inspecting requests with DevTools](#inspecting-requests-with-devtools)
- [Testing pages](#testing-pages)
    - [Scoping assertions](#scoping-assertions)
    - [Testing partial reloads](#testing-partial-reloads)

<a name="introduction"></a>
-->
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
- [Inspecting requests with DevTools](#inspecting-requests-with-devtools)
- [Testing pages](#testing-pages)
    - [Scoping assertions](#scoping-assertions)
    - [Testing partial reloads](#testing-partial-reloads)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Building a single-page application usually means maintaining two separate applications: a JSON API on the server and a frontend client that manages routing and data fetching. [Inertia](https://laravel.com/inertia) lets you skip the API. You define routes and handlers as you would for server-rendered views, and each handler renders a React, Vue, or Svelte page component with the props it needs. -->
シングルページアプリケーションの構築では通常、サーバ上の JSON API と、ルーティングやデータの取得を管理するフロントエンドクライアントという、2つの独立したアプリケーションを保守する必要があります。[Inertia](https://laravel.com/inertia)を使えば、API を省略できます。サーバでレンダリングするビューと同じようにルートとハンドラを定義し、各ハンドラが必要な props を渡して React、Vue、または Svelte のページコンポーネントをレンダリングします。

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

<!--
> [!NOTE]
> This guide covers how Inertia integrates with Laravel and its most common features. For complete details on client-side features such as persistent layouts, manual visits, scroll management, and Vue or Svelte adapters, check out the [Inertia documentation](https://laravel.com/inertia/docs).
-->
> [!NOTE]
> このガイドでは、Inertia と Laravel の統合方法と、Inertia の最も一般的な機能について説明します。永続的なレイアウト、手動訪問、スクロール管理、Vue や Svelte のアダプタなど、クライアント側の機能の詳細については、[Inertia documentation](https://laravel.com/inertia/docs)を参照してください。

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

<!-- The trait's other methods customize the [root view](#using-another-root-view) and [asset version](#asset-versioning), and `configure` adjusts settings like [history encryption](#history-encryption). -->
このトレイトの他のメソッドは[root view](#using-another-root-view)と[asset version](#asset-versioning)をカスタマイズし、`configure`は[history encryption](#history-encryption)などの設定を調整します。

<!-- New applications register `HandleInertiaRequests` on the `web` [middleware group](middleware.md#middleware-groups) in `src/app.rs`: -->
新しいアプリケーションでは、`src/app.rs`内で`web` [middleware group](middleware.md#middleware-groups)に`HandleInertiaRequests`を登録します：

```rust
.with_middleware(|middleware, _| {
    middleware.web(|web| {
        web.append(inertia::middleware(HandleInertiaRequests));
    });
})
```

<!-- Inertia works only on routes that run `HandleInertiaRequests`. Calling `inertia::render` on a route outside the `web` group (an `api` route, for example) returns a server error. -->
Inertiaは、`HandleInertiaRequests`を実行するルートでのみ動作します。`web`グループ外のルート（たとえば`api`ルート）で`inertia::render`を呼び出すと、サーバーエラーが返されます。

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

<!--
| In the root view | What it renders |
| --- | --- |
| `{{ inertia }}` | The root element where Inertia mounts the page. |
| `{{ inertia_head }}` | The page's [head metadata](head.md#in-inertia-pages). |
| `{{ page }}` | The page object containing `component`, `props`, `url`, and `version`. |
| `{{ vite(...) }}` | The asset tags for your Vite entry points. |
| `{{ vite_react_refresh() }}` | React Fast Refresh while Vite's development server is running. |
-->
| ルートビュー内の記述 | レンダリングされる内容 |
| --- | --- |
| `{{ inertia }}` | Inertia がページをマウントするルート要素。 |
| `{{ inertia_head }}` | ページの[head metadata](head.md#in-inertia-pages)。 |
| `{{ page }}` | `component`、`props`、`url`、`version`を含むページオブジェクト。 |
| `{{ vite(...) }}` | Vite エントリーポイントのアセットタグ。 |
| `{{ vite_react_refresh() }}` | Vite の開発サーバーが実行されている間の React Fast Refresh。 |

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

<!-- Build props with the `props!` macro, which works like `data!` for views. It accepts local variables by name as well as `name => value` pairs. Quote keys that aren't valid Rust identifiers, like dot-notation paths for nested props: -->
`props!` マクロを使って props を構築します。このマクロは、ビュー用の `data!` と同様に動作します。ローカル変数を名前で指定できるほか、`name => value` のペアも受け付けます。ネストされた props のドット記法のパスなど、有効な Rust 識別子ではないキーは引用符で囲んでください:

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

<!-- A prop inside a false `if` block is omitted completely rather than sent as `null` (unlike an `Option::None` value). If a conditional expression returns a prop helper like `inertia::once` on one branch and `null` on the other, use `inertia::null()` so both branches have the same `Prop` type: -->
条件が偽の `if` ブロック内の prop は、`null` として送信されるのではなく、完全に省略されます（`Option::None` の値とは異なります）。条件式の一方の分岐が `inertia::once` のような prop ヘルパーを返し、もう一方が `null` を返す場合は、両方の分岐が同じ `Prop` 型になるように `inertia::null()` を使ってください:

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

<!-- Because prop callbacks run after your handler returns, they can't borrow local variables from the handler. Capture owned values with `async move`, copying or cloning anything the handler also needs (like `user_id` above). -->
prop のコールバックはハンドラーが戻った後に実行されるため、ハンドラーのローカル変数を借用できません。`async move` を使って所有権を持つ値をキャプチャし、ハンドラーでも必要な値（上の `user_id` など）はコピーまたはクローンしてください。

<!-- On the frontend, wrap the deferred content in Inertia's `<Deferred>` component and pass a `fallback` element to display while the prop is loading: -->
フロントエンドでは、遅延読み込みするコンテンツを Inertia の `<Deferred>` コンポーネントで囲み、prop の読み込み中に表示する `fallback` 要素を渡します:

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

<!-- Sometimes a section further down the page (comments or related items, for example) doesn't need to be loaded unless the user actually scrolls to it. Pair `inertia::optional` on the server with Inertia's `<WhenVisible>` component on the frontend: -->
ページの下の方にあるセクション（コメントや関連項目など）は、ユーザーが実際にそこまでスクロールしない限り、読み込む必要がない場合があります。サーバー側の `inertia::optional` とフロントエンドの Inertia の `<WhenVisible>` コンポーネントを組み合わせて使います:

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
フロントエンドでは `<WhenVisible>` が `IntersectionObserver` で要素を監視し、その要素がビューポートに入ると `comments` propを自動要求します。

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

<!-- You may pass a pixel `buffer` prop (`buffer={500}`, for example) to start loading the data before the user scrolls all the way to the element. -->
ピクセル単位の `buffer` prop（たとえば `buffer={500}`）を渡すと、ユーザーが要素までスクロールしきる前にデータの読み込みを開始できます。

<a name="lazy-deferred-and-other-props"></a>
<!-- ### Lazy and other props -->
### Lazy and other props

<!-- Beyond deferred props, Inertia provides prop helpers that control when each prop is evaluated and how the client updates it during partial reloads (for example, `router.reload({ only: ['posts'] })` when a user changes a filter): -->
Inertia には、遅延 props に加えて、各 prop が評価されるタイミングと、部分リロード中にクライアントがその prop を更新する方法を制御する prop ヘルパーが用意されています（たとえば、ユーザーがフィルターを変更したときの `router.reload({ only: ['posts'] })`）:

<!--
| Prop | Behavior |
| --- | --- |
| `inertia::lazy(async \|\| { .. })` | Evaluated only when the prop is included in the response. |
| `inertia::optional(..)` | Sent only when a partial reload explicitly requests it. |
| `inertia::always(value)` | Included in every response, even partial reloads that didn't ask for it. |
| `inertia::merge(value)` | Appended to the existing prop value on the client, useful for "load more" lists. |
| `inertia::once(..)` | Resolved once and cached on the client. Chain `.until(7.days())` to expire it after a span of time, or `.fresh_if(cond)` to force a refresh conditionally. |
| `inertia::scroll_with(async \|\| { .. })` | Wraps a [paginator](pagination.md#infinite-scroll) for Inertia's `<InfiniteScroll>` component (`inertia::scroll(paginator)` wraps one you already fetched). |
-->
| プロパティ | 動作 |
| --- | --- |
| `inertia::lazy(async \|\| { .. })` | プロパティがレスポンスに含まれる場合にのみ評価されます。 |
| `inertia::optional(..)` | 部分リロードで明示的に要求された場合にのみ送信されます。 |
| `inertia::always(value)` | すべてのレスポンスに含まれます。その prop を要求していない部分リロードでも含まれます。 |
| `inertia::merge(value)` | クライアント側の既存の prop 値に追加されます。「さらに読み込む」形式のリストに便利です。 |
| `inertia::once(..)` | 一度だけ解決され、クライアントにキャッシュされます。`.until(7.days())` をチェーンすると一定時間後に期限切れになり、`.fresh_if(cond)` をチェーンすると条件に応じて強制的に更新されます。 |
| `inertia::scroll_with(async \|\| { .. })` | Inertia の `<InfiniteScroll>` コンポーネント用に [paginator](pagination.md#infinite-scroll) をラップします（`inertia::scroll(paginator)` は取得済みのものをラップします）。 |

<!-- You may chain `.when(condition, |prop| ..)` on any prop to apply modifiers conditionally. Any prop callback may return `laravel::Result` and use `?`. Laravel handles callback errors as it does handler errors, so `or_abort` works inside callbacks as well. -->
任意のプロパティに `.when(condition, |prop| ..)` をチェーンして、条件に応じて修飾子を適用できます。どのプロパティのコールバックでも `laravel::Result` を返し、`?` を使用できます。Laravel はコールバックのエラーをハンドラーのエラーと同じように処理するため、コールバック内でも `or_abort` が機能します。

<a name="shared-data"></a>
<!-- ## Shared data -->
## Shared data

<!-- Some data belongs on every page, like the logged-in user shown in your navigation bar. Rather than passing it from every handler, return it from `HandleInertiaRequests::share` so every page receives it alongside its own props. Because `share` is async and returns `laravel::Result`, it may query the database and use `?`. Keep shared data lean, since every Inertia response carries it. -->
ナビゲーションバーに表示するログイン中のユーザーなど、すべてのページで必要なデータもあります。各ハンドラーから渡す代わりに、`HandleInertiaRequests::share` から返すことで、すべてのページが固有のプロパティとともにそのデータを受け取れるようになります。`share` は非同期で `laravel::Result` を返すため、データベースへのクエリや `?` の使用が可能です。共有データはすべての Inertia レスポンスに含まれるため、最小限に抑えてください。

<!-- To share the logged-in user, call [`request.user()`](authentication.md#retrieving-the-logged-in-user). Pages receive `null` for guests: -->
ログイン中のユーザーを共有するには、[`request.user()`](authentication.md#retrieving-the-logged-in-user) を呼び出します。ゲストの場合、ページは `null` を受け取ります。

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

<!-- `share` runs on every request before your handler. If a shared prop is expensive to compute or may be modified by your handler (a shopping cart count stored in the session, for example), wrap it in [`inertia::lazy`](#lazy-deferred-and-other-props) so Inertia evaluates it when the page renders after your handler returns. Because a lazy callback can't borrow `request`, clone the `Session` handle (which shares the request's session data) and move it into the closure: -->
`share` はリクエストごとにハンドラーより前に実行されます。共有プロパティの計算コストが高い場合や、ハンドラーによって変更される可能性がある場合（セッションに保存されたショッピングカートの件数など）は、[`inertia::lazy`](#lazy-deferred-and-other-props) でラップすると、ハンドラーが処理を返した後、ページのレンダリング時に Inertia がそのプロパティを評価します。遅延コールバックは `request` を借用できないため、`Session` ハンドル（リクエストのセッションデータを共有するもの）をクローンし、クロージャー内にムーブします。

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

<!-- When a link uses a method other than `GET` (`POST` or `DELETE`, for example), pass `as="button"` so Inertia renders a `<button>` element instead of an anchor tag. -->
リンクで `GET` 以外のメソッド（たとえば `POST` や `DELETE`）を使用する場合は、`as="button"` を渡して、Inertia がアンカータグの代わりに `<button>` 要素をレンダリングするようにしてください。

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

<!-- When you need programmatic control over form state (modifying fields dynamically or resetting values after submission), use the `useForm` hook instead: -->
フォームの状態をプログラムで制御する必要がある場合（フィールドの動的な変更や送信後の値のリセット）は、代わりに `useForm` フックを使用します。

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

<!--
> [!NOTE]
> To learn more about file uploads, resetting fields, dirty state, and other client-side form options, check out the [Inertia forms documentation](https://laravel.com/inertia/docs/forms).
-->
> [!NOTE]
> ファイルのアップロード、フィールドのリセット、変更状態など、クライアント側のフォームオプションの詳細については、[Inertia forms documentation](https://laravel.com/inertia/docs/forms)を参照してください。

<a name="validation-errors"></a>
<!-- ### Validation errors -->
### Validation errors

<!-- Validate form submissions using [typed validation](validation.md) with `Valid<T>` or `request.validate::<T>().await?`. When validation fails, Laravel redirects back automatically and populates the page's `errors` prop so Inertia's form helpers display each field's error. -->
[typed validation](validation.md) と `Valid<T>` または `request.validate::<T>().await?` を使用して、フォームの送信内容を検証します。検証に失敗すると、Laravel は自動的に前のページへリダイレクトし、ページの `errors` プロパティにエラーを設定するため、Inertia のフォームヘルパーが各フィールドのエラーを表示します。

<!-- If your handler detects an error that validation rules didn't catch, like a name that is already taken, return it with `invalid!`, which redirects back and populates the `errors` prop automatically: -->
すでに使用されている名前など、バリデーションルールでは検出されなかったエラーをハンドラーが検出した場合は、`invalid!` で返してください。これにより、自動的に元のページへリダイレクトされ、`errors` prop にエラーが設定されます。

```rust
use laravel::validation::invalid;

invalid!(name => "This name is already in use.");
```

<a name="flash-data"></a>
<!-- ### Flash data -->
### Flash data

<!-- After saving a form, you'll often want to show a toast or confirmation banner on the next page. Call `inertia::flash`, which works like [session flash data](session.md#flash-data) but delivers the value in the page's `flash` field rather than its props, so the message doesn't reappear when the user navigates with their browser's back button: -->
フォームの保存後に次のページでトーストや確認バナーを表示するには `inertia::flash` を使います。[session flash data](session.md#flash-data) と似ていますが、propsではなく `flash` に渡すため、戻るボタンで再表示されません。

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
Inertia ハンドラーからのリダイレクトには、通常どおり [`Redirect`](responses.md#redirects) を使用します。`PUT`、`PATCH`、または `DELETE` リクエストの後、Laravel は `302` リダイレクトを自動的に `303` に変換し、ブラウザーが `GET` リクエストでリダイレクト先にアクセスするようにします。

<!-- Because an Inertia XHR visit can't follow a redirect to another domain, return `inertia::location` when redirecting to an external URL (like a Stripe checkout page) or when you want to force a full page reload: -->
Inertia の XHR によるアクセスでは別のドメインへのリダイレクトをたどれないため、外部 URL（Stripe のチェックアウトページなど）にリダイレクトする場合や、ページ全体の再読み込みを強制する場合は、`inertia::location` を返してください。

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
WebSocketを設定せず定期更新するには Inertia の `usePoll` フックを使います。ポーリング間隔をミリ秒単位で渡すと、Inertia がその間隔でページを自動再読み込みし、コンポーネントのアンマウント時にポーリングを停止します。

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
通常はイベントをリッスンしているすべてのタブがサーバーに部分リロードのリクエストを送るため、数千のブラウザーで同時にダッシュボードを開くとトラフィックが急増することがあります。更新値を配信データへ直接含めるには [custom `Broadcast` implementation](broadcasting.md#custom-broadcasts) の `broadcast_props` を実装し、prop名をキーにします。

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
クライアントはリクエストごとにページのソケットIDを送るため、`broadcast::event(event).to_others()` でイベントを発行すると変更元のタブの更新をスキップします。詳細は [dispatch options](broadcasting.md#dispatch-options) を参照してください。

<!--
> [!WARNING]
> Every subscriber on a channel receives the exact same broadcast payload. Only broadcast prop values that every subscriber is allowed to see, and let per-user data refresh via a normal partial reload.
-->
> [!WARNING]
> チャンネルのすべての購読者は、まったく同じブロードキャストペイロードを受信します。すべての購読者に閲覧が許可されている prop の値のみをブロードキャストし、ユーザーごとのデータは通常の部分再読み込みで更新してください。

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

<!-- To render a specific error type with a dedicated Inertia page (a declined-card page with a link to update billing details, for example), register an error [renderer](errors.md#rendering-errors) in `src/app.rs` and render the page through `request.inertia()`: -->
特定のエラー型を専用の Inertia ページ（たとえば、請求情報を更新するリンクを含むカード決済拒否のページ）で表示するには、`src/app.rs` にエラーの [renderer](errors.md#rendering-errors) を登録し、`request.inertia()` を通じてページをレンダリングします。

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

<!-- A request that fails [CSRF protection](csrf.md#how-laravel-protects-your-application) receives a `403` `TokenMismatch` error. Modern browsers on HTTPS pass origin verification, but on plain HTTP or older browsers a user whose session expired while a form was open hits a token mismatch. Because CSRF protection runs before `HandleInertiaRequests`, Laravel renders the built-in `403` page and Inertia's client displays it in a modal over the form. -->
[CSRF protection](csrf.md#how-laravel-protects-your-application)に失敗したリクエストには、`403` `TokenMismatch`エラーが返されます。HTTPS 上の最新のブラウザではオリジン検証に合格しますが、通常の HTTP や古いブラウザでは、フォームを開いている間にセッションが期限切れになったユーザーにトークンの不一致が発生します。CSRF 保護は`HandleInertiaRequests`より先に実行されるため、Laravel は組み込みの`403`ページをレンダリングし、Inertia のクライアントはフォーム上のモーダルにそのページを表示します。

<!-- For a smoother experience, redirect the user back to their form with a notice by registering a [renderer](errors.md#rendering-errors) for `TokenMismatch` in `src/app.rs`: -->
よりスムーズな操作のために、`src/app.rs`で`TokenMismatch`用の[renderer](errors.md#rendering-errors)を登録し、通知とともにユーザーをフォームにリダイレクトします。

```rust
use laravel::http::middleware::TokenMismatch;
use laravel::prelude::*;

Application::configure()
    .with_errors(|errors, _| {
        errors.render(|_: &TokenMismatch, request, _| {
            if request.header("X-Inertia").is_some() {
                return Some(
                    Redirect::back()
                        .status(303)
                        .with("status", "The page expired. Please try again."),
                );
            }

            None
        });
    })
```

<!-- Keep all three parts of this renderer: -->
このレンダラの次の3つの部分はすべて維持してください。

<!--
- Matching `TokenMismatch` targets CSRF token failures only, so other `403` responses, such as authorization denials, still render as usual.
- Checking `X-Inertia` limits the redirect to Inertia visits so JSON clients still receive a `403` JSON response and cross-site form submissions still receive an error page.
- Returning `303` instructs the browser to follow the redirect with a `GET` request. Because `HandleInertiaRequests` hasn't run yet, Laravel hasn't converted `302` to `303` for `PUT`, `PATCH`, or `DELETE` requests, and a `302` would repeat the original request method.
-->
- `TokenMismatch`へのマッチングは CSRF トークンの失敗のみを対象とするため、認可の拒否など、他の`403`レスポンスは引き続き通常どおりレンダリングされます。
- `X-Inertia`を確認すると、リダイレクトが Inertia の訪問に限定されるため、JSON クライアントは引き続き`403` JSON レスポンスを受け取り、クロスサイトからのフォーム送信では引き続きエラーページが返されます。
- `303`を返すと、ブラウザは`GET`リクエストでリダイレクト先にアクセスします。`HandleInertiaRequests`はまだ実行されていないため、Laravel は`PUT`、`PATCH`、`DELETE`リクエストに対して`302`を`303`に変換しておらず、`302`では元のリクエストメソッドが繰り返されます。

<!-- Because `HandleInertiaRequests` hasn't run yet, use `Redirect::with` to store the notice as [session flash data](session.md#flash-data). To display the notice, read `status` from the session in `HandleInertiaRequests::share`. The destination page receives the notice as `props.status`, not in its `flash` field: -->
`HandleInertiaRequests`はまだ実行されていないため、`Redirect::with`を使って通知を[session flash data](session.md#flash-data)として保存します。通知を表示するには、`HandleInertiaRequests::share`でセッションから`status`を読み取ります。リダイレクト先のページは、通知を`flash`フィールドではなく`props.status`として受け取ります。

```rust
async fn share(&self, request: &Request) -> laravel::Result<Props> {
    Ok(props! {
        status => request.session()?.get::<String>("status"),
    })
}
```

<!-- If you'd rather handle expired forms on the frontend without redirecting away from unsaved input, listen for Inertia's `httpException` event in `resources/js/app.tsx` and check the `X-CSRF-Error` header that Laravel sends on token mismatches: -->
保存されていない入力内容からリダイレクトせずに、フロントエンドで期限切れのフォームを処理する場合は、`resources/js/app.tsx`で Inertia の`httpException`イベントをリッスンし、トークンが一致しない場合に Laravel が送信する`X-CSRF-Error`ヘッダを確認します。

```tsx
import { router } from "@inertiajs/react";

router.on("httpException", (event) => {
    if (event.detail.response.headers["x-csrf-error"] === "token-mismatch") {
        event.preventDefault();
        // Show a notice or dialog prompting the user to refresh...
    }
});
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
開発ではViteが必要時に描画します。本番では `npm run build:ssr` でSSRバンドルを構築し、`node bootstrap/ssr/app.js` でLaravelバイナリとともにSSRサーバーを実行します。デバッグ以外では起動時に一度だけ確認するため、先にバンドルを用意してください。

<!-- If the SSR server is unreachable or a page fails to render, Laravel falls back to normal client-side rendering automatically. -->
SSRサーバーに到達できないか描画に失敗すると、自動で通常のクライアントレンダリングに戻ります。

<!--
> [!NOTE]
> If you deploy to [Laravel Cloud](https://laravel.com/cloud), Cloud can build and run your Inertia SSR server for you automatically with no extra server management.
-->
> [!NOTE]
> [Laravel Cloud](https://laravel.com/cloud)にデプロイする場合、Cloud は追加のサーバ管理なしで Inertia SSR サーバを自動的にビルドして実行できます。

<a name="inspecting-requests-with-devtools"></a>
<!-- ## Inspecting requests with DevTools -->
## Inspecting requests with DevTools

<!-- Use the [Inertia DevTools extension](https://laravel.com/inertia/docs/devtools) to inspect the props, status, and matched route for a visit. To start recording, set `INERTIA_DEVTOOLS_ENABLED=true` in `.env` and restart the application. Open the app on `localhost` or `127.0.0.1`, then select the **Inertia** tab in your browser's developer tools. -->
[Inertia DevTools extension](https://laravel.com/inertia/docs/devtools)を使うと、訪問の props、ステータス、一致したルートを確認できます。記録を開始するには、`.env`で`INERTIA_DEVTOOLS_ENABLED=true`を設定し、アプリケーションを再起動します。`localhost`または`127.0.0.1`でアプリケーションを開き、ブラウザの開発者ツールで**Inertia**タブを選択してください。

<!-- Laravel records only when `APP_ENV=local` and the browser connects over loopback. It keeps recent entries in memory and does not record request bodies or credential headers. For client-side details such as visit grouping, run the Vite development server. -->
Laravelは、`APP_ENV=local`であり、ブラウザがループバック経由で接続している場合にのみ記録します。最近のエントリをメモリに保持し、リクエストボディや認証情報を含むヘッダは記録しません。訪問のグループ化など、クライアント側の詳細を確認するには、Vite開発サーバを実行します。

<!-- If you reach your local application through another host, such as a tunnel or a remote development environment, list that host in `INERTIA_DEVTOOLS_HOSTS`, separated by commas. A name such as `*.example.com` matches every subdomain of `example.com`. Laravel then records requests to those hosts from any address when `APP_ENV=local`: -->
トンネルやリモート開発環境など、別のホストを経由してローカルアプリケーションにアクセスする場合は、そのホストを`INERTIA_DEVTOOLS_HOSTS`にカンマ区切りで指定します。`*.example.com`のような名前は、`example.com`のすべてのサブドメインに一致します。その場合、Laravelは`APP_ENV=local`のときに、任意のアドレスからそれらのホストへのリクエストを記録します。

```ini
INERTIA_DEVTOOLS_HOSTS=*.ngrok.app
```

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

<!-- Prop paths support "dot" notation, like `user.name` or `users.0.name`. Calling `component(...)` also verifies that a matching page file exists in `resources/js/pages`, so a misspelled component name fails the test. -->
prop のパスは、`user.name` や `users.0.name` のような「ドット」記法をサポートしています。`component(...)` を呼び出すと、対応するページファイルが `resources/js/pages` に存在することも検証されるため、コンポーネント名のスペルが間違っているとテストが失敗します。

<!--
| Assertion | Asserts |
| --- | --- |
| `component(name)`, `url(url)`, `version(version)` | The page's component, URL, or asset version. |
| `has(path)`, `missing(path)` | That a prop exists, or doesn't. |
| `has_any(&[..])` | That at least one of the listed props exists. |
| `equals(path, value)` | A prop's value (objects match regardless of key order). |
| `satisfies(path, \|value: T\| ..)` | That a prop deserializes as `T` and satisfies the closure (for example, `\|views: u64\| views > 10`). |
| `contains(path, item)` | That a list item or object value equals `item` in full. For partial checks, use `satisfies`. |
| `has_count(path, count)`, `has_count_in(path, 1..=3)` | How many items a list or object prop contains. |
| `deferred(group, &[..])` | The props deferred in a group. |
| `flash(path, value)`, `has_flash(path)`, `missing_flash(path)` | The page's flash data. |
| `scope(path, ..)`, `first(path, ..)`, `each(path, ..)` | Props inside a nested object or list item, as [Scoping assertions](#scoping-assertions) shows below. |
-->
| アサーション | 検証内容 |
| --- | --- |
| `component(name)`, `url(url)`, `version(version)` | ページのコンポーネント、URL、またはアセットのバージョン。 |
| `has(path)`, `missing(path)` | prop が存在すること、または存在しないこと。 |
| `has_any(&[..])` | 列挙されたプロパティのうち少なくとも1つが存在すること。 |
| `equals(path, value)` | prop の値（オブジェクトはキーの順序に関係なく一致します）。 |
| `satisfies(path, \|value: T\| ..)` | prop が `T` としてデシリアライズされ、クロージャの条件を満たすこと（例：`\|views: u64\| views > 10`）。 |
| `contains(path, item)` | リスト項目またはオブジェクトの値が `item` と完全に一致すること。部分的なチェックには、`satisfies` を使用します。 |
| `has_count(path, count)`, `has_count_in(path, 1..=3)` | リストまたはオブジェクトの prop に含まれる項目数。 |
| `deferred(group, &[..])` | グループ内で遅延されるプロパティ。 |
| `flash(path, value)`, `has_flash(path)`, `missing_flash(path)` | ページのフラッシュデータ。 |
| `scope(path, ..)`, `first(path, ..)`, `each(path, ..)` | 以下の [Scoping assertions](#scoping-assertions) に示すように、ネストされたオブジェクトまたはリスト項目内の props。 |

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
