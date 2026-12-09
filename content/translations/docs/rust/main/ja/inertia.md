<!-- # Inertia -->
# Inertia

<!--
- [Introduction](#introduction)
- [The Inertia middleware](#the-inertia-middleware)
- [The root view](#the-root-view)
    - [Using another root view](#using-another-root-view)
- [Rendering pages](#rendering-pages)
    - [Props](#props)
    - [Lazy, deferred, and other props](#lazy-deferred-and-other-props)
- [Shared data](#shared-data)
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
    - [Throttle refreshes](#throttle-refreshes)
    - [Broadcast new values](#broadcast-new-values)
- [Asset versioning](#asset-versioning)
- [Server-side rendering](#server-side-rendering)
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
    - [Lazy, deferred, and other props](#lazy-deferred-and-other-props)
- [Shared data](#shared-data)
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
    - [Throttle refreshes](#throttle-refreshes)
    - [Broadcast new values](#broadcast-new-values)
- [Asset versioning](#asset-versioning)
- [Server-side rendering](#server-side-rendering)
- [Testing pages](#testing-pages)
    - [Scoping assertions](#scoping-assertions)
    - [Testing partial reloads](#testing-partial-reloads)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Building a single-page application usually means building two applications: a JSON API on the server, and a client in the browser that routes and loads data from it. Every change to one then needs a matching change to the other. [Inertia](https://inertiajs.com) lets you skip the API. You write routes and handlers as you would for any other page, and each handler renders a React, Vue, or Svelte page component with the props it needs. -->
シングルページアプリケーションの構築は通常、サーバー上の JSON API と、ルーティングを行い、その API からデータを読み込むブラウザー上のクライアントという、2 つのアプリケーションを構築することを意味します。そのため、一方を変更するたびに、もう一方にも対応する変更が必要になります。[Inertia](https://inertiajs.com) を使えば、API を省略できます。他のページと同じようにルートとハンドラーを記述し、各ハンドラーで必要な props を渡して React、Vue、または Svelte のページコンポーネントをレンダリングします。

<!-- Inertia support is built into Laravel, through the `inertia` Cargo feature, which is on by default. The [application skeleton](installation.md) comes set up with React, TypeScript, Tailwind, and Vite Plus, and registers the Inertia middleware for you, so you can start by [rendering a page](#rendering-pages). -->
Inertia のサポートは、デフォルトで有効になっている `inertia` Cargo フィーチャーを通じて Laravel に組み込まれています。[application skeleton](installation.md) には React、TypeScript、Tailwind、Vite Plus がセットアップされており、Inertia ミドルウェアも登録されるので、[rendering a page](#rendering-pages)ことから始められます。

<a name="the-inertia-middleware"></a>
<!-- ## The Inertia middleware -->
## The Inertia middleware

<!-- You configure Inertia in your application's `HandleInertiaRequests` middleware, in `src/http/middleware`. It implements the `inertia::Middleware` trait, whose methods all have defaults, so you implement only the ones you need. The skeleton's middleware shares the application's name with every page and renders errors with the `Error` page component: -->
Inertia は、`src/http/middleware` にあるアプリケーションの `HandleInertiaRequests` ミドルウェアで設定します。このミドルウェアは `inertia::Middleware` トレイトを実装します。このトレイトのメソッドにはすべてデフォルトの実装があるため、必要なものだけを実装します。スケルトンのミドルウェアは、アプリケーション名をすべてのページで共有し、`Error` ページコンポーネントでエラーをレンダリングします:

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

<!-- The trait's other methods choose the [root view](#using-another-root-view) and the [asset version](#asset-versioning), and `configure` changes other settings, such as [history encryption](#history-encryption). -->
このトレイトの他のメソッドでは [root view](#using-another-root-view) と [asset version](#asset-versioning) を選択し、`configure` では [history encryption](#history-encryption) などのその他の設定を変更します。

<!-- The skeleton adds the middleware to the `web` [middleware group](middleware.md#middleware-groups) in `src/app.rs`: -->
スケルトンは、`src/app.rs` 内の `web` [middleware group](middleware.md#middleware-groups) にミドルウェアを追加します:

```rust
.with_middleware(|middleware, _| {
    middleware.web(|web| {
        web.append(inertia::middleware(HandleInertiaRequests));
    });
})
```

<!-- Inertia works only on routes that run this middleware. On an `api` route, `inertia::render` returns a server error. -->
Inertia は、このミドルウェアを実行するルートでのみ動作します。`api` ルートでは、`inertia::render` はサーバーエラーを返します。

<a name="the-root-view"></a>
<!-- ## The root view -->
## The root view

<!-- A user's first visit to your application gets a full HTML document, the root view, with the page inside it. Later visits fetch only the next page's data. By default, the root view is the `app` [view](views.md), in `resources/views/app.html`: -->
ユーザーがアプリケーションに初めてアクセスすると、ページを含む完全な HTML ドキュメントであるルートビューが返されます。以降のアクセスでは、次のページのデータのみを取得します。デフォルトのルートビューは、`resources/views/app.html` にある `app` [view](views.md) です:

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
| `{{ inertia }}` | The page itself. |
| `{{ inertia_head }}` | The page's [head metadata](head.md#in-inertia-pages). |
| `{{ page }}` | The page object, with its `component`, `props`, `url`, and `version`. |
| `{{ vite(...) }}` | The asset tags for your Vite entry points. |
| `{{ vite_react_refresh() }}` | React Fast Refresh, while Vite's development server runs. |
-->
| ルートビュー内の記述 | レンダリングされる内容 |
| --- | --- |
| `{{ inertia }}` | ページ自体。 |
| `{{ inertia_head }}` | ページの[head metadata](head.md#in-inertia-pages)。 |
| `{{ page }}` | `component`、`props`、`url`、`version`を持つページオブジェクト。 |
| `{{ vite(...) }}` | Vite エントリーポイントのアセットタグ。 |
| `{{ vite_react_refresh() }}` | Vite の開発サーバーの実行中は、React Fast Refresh。 |

<!-- The root view is a view like any other. It sees the data [shared with every view](views.md#sharing-data-with-all-views), and it may extend a layout. To pass it data for one response without sending that data to the page, chain `with_view_data` onto `render`: -->
ルートビューは、ほかのビューと同じです。[shared with every view](views.md#sharing-data-with-all-views)のデータにアクセスでき、レイアウトを継承することもできます。ページにデータを送信せずに、1つのレスポンスに対してルートビューにデータを渡すには、`render`に`with_view_data`をチェーンします:

```rust
Ok(inertia::render("Dashboard", props! {})?.with_view_data("theme", "dark"))
```

<!-- Outside [debug mode](configuration.md#debug-mode), Laravel reads the root view and Vite's manifest once. Restart your application after you rebuild your assets. -->
[debug mode](configuration.md#debug-mode)以外では、LaravelはルートビューとViteのマニフェストを一度だけ読み込みます。アセットを再ビルドした後は、アプリケーションを再起動してください。

<a name="using-another-root-view"></a>
<!-- ### Using another root view -->
### Using another root view

<!-- To use another view as the root view, override your middleware's `root_view` method and pass the view's name to `page.view`: -->
別のビューをルートビューとして使用するには、ミドルウェアの`root_view`メソッドをオーバーライドし、ビュー名を`page.view`に渡します:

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

<!-- To render a page, call `inertia::render` in a handler with a page component's name and its props: -->
ページをレンダリングするには、ハンドラー内でページコンポーネントの名前とそのpropsを指定して`inertia::render`を呼び出します:

```rust
use laravel::inertia::{self, Response, props};
use laravel::prelude::*;

use crate::models::User;

pub async fn show(user: User) -> laravel::Result<Response> {
    inertia::render("Users/Show", props! { user })
}
```

<!-- Page components live in `resources/js/pages`, so `Users/Show` renders `resources/js/pages/Users/Show.tsx`. -->
ページコンポーネントは`resources/js/pages`に配置されるため、`Users/Show`は`resources/js/pages/Users/Show.tsx`をレンダリングします。

<!-- A page that needs no props besides the [shared ones](#shared-data) doesn't need a handler. [`route.inertia("/about", "About")`](routing.md#view-and-inertia-routes) renders the `About` component. -->
[shared ones](#shared-data)以外にpropsを必要としないページには、ハンドラーは不要です。[`route.inertia("/about", "About")`](routing.md#view-and-inertia-routes)は`About`コンポーネントをレンダリングします。

<a name="props"></a>
<!-- ### Props -->
### Props

<!-- Build props with the `props!` macro, which works like `data!` for views. It takes variables by name, and `name => value` pairs. Quote a key that isn't a Rust identifier, such as a dot-notation path for nested props: -->
propsは`props!`マクロで構築します。このマクロは、ビュー用の`data!`と同様に動作します。変数名と`name => value`のペアを受け取ります。ネストしたpropsへのドット記法のパスなど、Rustの識別子ではないキーは引用符で囲みます:

```rust
inertia::render("Users/Show", props! { user, can_edit => true, "auth.permissions" => ["edit"] })
```

<!-- A key is the name as you write it, so `can_edit` stays `can_edit`. When a page expects camelCase, write `canEdit => can_edit`. A variable named on its own is borrowed, so you may keep using it afterward. A `name => value` pair takes the value, so pass `&value` to keep it. -->
キーには記述したとおりの名前が使われるため、`can_edit`は`can_edit`のままです。ページがcamelCaseを想定している場合は、`canEdit => can_edit`と記述します。名前だけを指定した変数は借用されるため、その後も使用できます。`name => value`のペアは値を取得するため、値を保持するには`&value`を渡します。

<!-- An `if` block adds its props only when its condition holds. `else if`, `else`, and `if let` work as they do in Rust: -->
`if` ブロックは、条件が成立する場合にのみ、その props を追加します。`else if`、`else`、`if let` は Rust と同じように動作します。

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

<!-- A prop in a block whose condition doesn't hold isn't sent at all, unlike an `Option` prop, which is sent as `null`. You may also pass any `Serialize` struct instead of `props!`: -->
条件が成立しないブロック内の prop は、`null` として送信される `Option` の prop とは異なり、まったく送信されません。`props!` の代わりに、任意の `Serialize` 構造体を渡すこともできます。

```rust
#[derive(Serialize)]
struct ShowProps {
    user: User,
    can_edit: bool,
}

inertia::render("Users/Show", ShowProps { user, can_edit: true })
```

<!-- The browser receives every prop, and anyone using the page can read them. Send only what the page shows, and mark a model's private fields `#[serde(skip)]`. A user's `PasswordHash` and `RememberToken` can't serialize at all, so they never reach a page. -->
ブラウザーはすべての prop を受け取り、ページを利用する誰もがそれらを読むことができます。ページに表示するものだけを送信し、モデルの非公開フィールドには `#[serde(skip)]` を付けてください。ユーザーの `PasswordHash` と `RememberToken` は一切シリアライズできないため、ページに届くことはありません。

<a name="lazy-deferred-and-other-props"></a>
<a name="partial-reloads"></a>
<!-- ### Lazy, deferred, and other props -->
### Lazy, deferred, and other props

<!-- Some props are slow to load, and only some visits need others. Inertia's client may ask for only some of a page's props, in a partial reload, such as `router.reload({ only: ['posts'] })` after the user changes a filter. Inertia's prop types control when each prop loads and how the client combines it with what the page already has. -->
読み込みに時間がかかる props もあれば、一部のアクセスでのみ必要になる props もあります。Inertia のクライアントは、ユーザーがフィルターを変更した後の `router.reload({ only: ['posts'] })` のように、部分リロードでページの props の一部だけを要求することがあります。Inertia の prop 型は、各 prop をいつ読み込むか、また、ページがすでに持っているデータとクライアントがどのように組み合わせるかを制御します。

<!-- This page loads the user's posts right after the first render, so the slow query doesn't hold up the page: -->
このページは初回レンダリングの直後にユーザーの投稿を読み込むため、遅いクエリによってページの表示が遅れることはありません。

```rust
use laravel::inertia::{self, Response, props};
use laravel::prelude::*;

use crate::models::{Post, User};

pub async fn show(user: User) -> laravel::Result<Response> {
    let user_id = user.id;

    inertia::render("Users/Show", props! {
        user,
        posts => inertia::defer(async move || Post::query().filter(Post::user_id.eq(user_id)).get().await),
    })
}
```

<!-- A callback runs after your handler returns, so it can't borrow the handler's variables. Move what it needs into it with `async move`, and copy or clone a value the handler still uses, as with `user_id` above. -->
コールバックはハンドラーが戻った後に実行されるため、ハンドラーの変数を借用できません。`async move` を使って必要なものをコールバック内にムーブし、ハンドラーが引き続き使う値は、上記の `user_id` のようにコピーまたはクローンしてください。

<!--
| Prop | Behavior |
| --- | --- |
| `inertia::lazy(async \|\| { .. })` | Computed only when the prop is part of the response. |
| `inertia::optional(..)` | Sent only when a partial reload asks for it. |
| `inertia::defer(..)` | Left out of the first render. The page fetches it right after, with the other deferred props. `.group("sidebar")` fetches it in a separate request with the other props in its group. |
| `inertia::always(value)` | Sent with every response, even partial reloads that didn't ask for it. |
| `inertia::merge(value)` | Appended to its existing value on the page, as in "load more" lists. |
| `inertia::once(..)` | Resolved once and remembered by the page. `.until(7.days())` makes the page forget it after that time. |
| `inertia::scroll_with(async \|\| { .. })` | A [paginator](pagination.md#infinite-scroll) for Inertia's `<InfiniteScroll>`. `inertia::scroll(paginator)` takes one you already fetched. |
-->
| プロパティ | 動作 |
| --- | --- |
| `inertia::lazy(async \|\| { .. })` | prop がレスポンスに含まれる場合にのみ計算されます。 |
| `inertia::optional(..)` | 部分リロードで要求された場合にのみ送信されます。 |
| `inertia::defer(..)` | 初回レンダリングには含まれません。その直後に、ページが他の遅延 props とともに取得します。`.group("sidebar")` は、同じグループ内の他の props とともに別のリクエストで取得します。 |
| `inertia::always(value)` | すべてのレスポンスで送信されます。そのプロパティを要求していない部分リロードでも送信されます。 |
| `inertia::merge(value)` | 「さらに読み込む」リストのように、ページ上の既存の値に追加されます。 |
| `inertia::once(..)` | 一度だけ解決され、ページに記憶されます。`.until(7.days())` は、その時間が経過するとページにその値を忘れさせます。 |
| `inertia::scroll_with(async \|\| { .. })` | Inertia の `<InfiniteScroll>` 用の [paginator](pagination.md#infinite-scroll)。`inertia::scroll(paginator)` は取得済みのものを受け取ります。 |

<!-- A callback may return a `laravel::Result` and use `?`. Laravel handles its error like one your handler returns, so `or_abort` works inside it too. To keep a failing prop from failing the whole page, mark it `.rescue()`. The page then receives the other props, and Inertia's client learns that this one failed: -->
コールバックは `laravel::Result` を返し、`?` を使用できます。Laravel はそのエラーをハンドラーが返すエラーと同じように処理するため、コールバック内でも `or_abort` が機能します。prop の失敗によってページ全体が失敗するのを防ぐには、その prop に `.rescue()` を指定します。すると、ページはほかの props を受け取り、Inertia のクライアントにはこの prop が失敗したことが伝わります。

```rust
posts => inertia::defer(async move || Post::query().filter(Post::user_id.eq(user_id)).get().await).rescue(),
```

<a name="shared-data"></a>
<!-- ## Shared data -->
## Shared data

<!-- Some data belongs on every page, such as the logged-in user in your navigation bar. Instead of passing it from every handler, return it from your middleware's `share` method, and every page receives it along with its own props. `share` is async and returns a `laravel::Result`, so it may load data and use `?`. Every response carries the shared props, so share only what most pages use. -->
ナビゲーションバーに表示するログイン中のユーザーなど、すべてのページで必要なデータがあります。各ハンドラーから渡す代わりに、ミドルウェアの `share` メソッドから返すと、すべてのページがそれぞれ固有の props とともにそのデータを受け取ります。`share` は非同期で `laravel::Result` を返すため、データを読み込んだり、`?` を使用したりできます。共有 props はすべてのレスポンスに含まれるため、ほとんどのページで使用するものだけを共有してください。

<!-- To share the logged-in user, call [`request.user()`](authentication.md#retrieving-the-logged-in-user). Pages receive `null` for a guest: -->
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

<!-- `share` runs on every request, before your handler. Make a prop [lazy](#lazy-deferred-and-other-props) when your handler changes its value, such as a count kept in the session, or when it's expensive to compute. Inertia computes a lazy prop when the page renders, after your handler returns. A lazy prop can't borrow the request, so give it a clone of the session, which shares the request's session data: -->
`share` はリクエストごとに、ハンドラーより前に実行されます。セッションに保持される件数など、ハンドラーが値を変更する prop や、計算コストが高い prop は [lazy](#lazy-deferred-and-other-props) にしてください。Inertia はハンドラーが戻った後、ページをレンダリングするときに遅延 prop を計算します。遅延 prop はリクエストを借用できないため、リクエストのセッションデータを共有するセッションのクローンを渡してください。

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

<!-- Because `share` reads the user before your handler runs, redirect after a login or logout, so the next page shares the new user. -->
`share` はハンドラーの実行前にユーザーを読み取るため、ログインやログアウトの後はリダイレクトし、次のページで新しいユーザーが共有されるようにしてください。

<a name="forms"></a>
<!-- ## Forms -->
## Forms

<!-- Inertia's form helpers, such as `useForm` and `<Form>`, submit to your handlers like any other request. Your handler validates the input, saves it, and redirects, and Inertia's client shows the next page without a full page load. -->
`useForm` や `<Form>` などの Inertia のフォームヘルパーは、ほかのリクエストと同じようにハンドラーへ送信します。ハンドラーが入力を検証して保存し、リダイレクトすると、Inertia のクライアントはページ全体を読み込まずに次のページを表示します。

<a name="validation-errors"></a>
<!-- ### Validation errors -->
### Validation errors

<!-- Validate a form with [typed validation](validation.md), using `Valid<T>` or `request.validate::<T>().await?`. When validation fails, Laravel redirects the user back, and the errors arrive in the page's `errors` prop, where Inertia's form helpers read them. -->
[typed validation](validation.md) で、`Valid<T>` または `request.validate::<T>().await?` を使用してフォームを検証します。検証に失敗すると、Laravel はユーザーを元のページにリダイレクトし、エラーはページの `errors` prop に渡され、Inertia のフォームヘルパーがそこから読み取ります。

<!-- For an error you find in the handler itself, such as a name that's already taken, return it with `invalid!`. It redirects back the same way: -->
名前がすでに使用されている場合など、ハンドラー内で検出したエラーは、`invalid!` で返してください。同じように元のページにリダイレクトします。

```rust
use laravel::validation::invalid;

invalid!(name => "This name is already in use.");
```

<!--
> [!NOTE]
> The Inertia crate's own `back_with_errors` and `ValidationErrors` are for plain Axum applications. In Laravel, use `invalid!` or `Redirect::back().with_errors(..)`.
-->
> [!NOTE]
> Inertia クレート自体の `back_with_errors` と `ValidationErrors` は、通常の Axum アプリケーション向けです。Laravel では、`invalid!` または `Redirect::back().with_errors(..)` を使用してください。

<a name="flash-data"></a>
<!-- ### Flash data -->
### Flash data

<!-- After a form saves, you'll often want to tell the user it worked, with a toast or a banner. Flash the message with `inertia::flash`, which works like [session flash data](session.md#flash-data). The next page receives it in its `flash` field rather than its props, so the message doesn't come back when the user returns to the page through their browser history: -->
フォームの保存後には、トーストやバナーで成功したことをユーザーに伝えたい場合がよくあります。[session flash data](session.md#flash-data) と同じように動作する `inertia::flash` を使って、メッセージをフラッシュしてください。次のページは props ではなく `flash` フィールドでメッセージを受け取るため、ユーザーがブラウザーの履歴からそのページに戻っても、メッセージは再表示されません。

```rust
use laravel::inertia;
use laravel::prelude::*;

pub async fn store() -> laravel::Result<Redirect> {
    // Create the user...

    inertia::flash("toast", "User created!")?;

    Ok(Redirect::back())
}
```

<!-- The value may be anything that serializes to JSON. To flash data to the page you're rendering, chain `flash` onto `render`: -->
値には、JSON にシリアライズできるものなら何でも指定できます。レンダリングするページにデータをフラッシュするには、`render` に `flash` をチェーンします。

```rust
Ok(inertia::render("Users/Index", props! { users })?.flash("toast", "Welcome back!"))
```

<!-- To flash and redirect in one chain, take the request's `Inertia` as a handler argument: `inertia.flash("toast", "User updated!").back()`. -->
1 つのチェーンでフラッシュとリダイレクトを行うには、リクエストの `Inertia` をハンドラーの引数として受け取ります：`inertia.flash("toast", "User updated!").back()`。

<a name="redirects"></a>
<!-- ### Redirects -->
### Redirects

<!-- Redirect with [`Redirect`](responses.md#redirects), as you would anywhere else. After a `PUT`, `PATCH`, or `DELETE` request, Laravel turns a `302` into a `303`, so the browser follows the redirect with a `GET` request. -->
ほかの場所と同じように、[`Redirect`](responses.md#redirects) でリダイレクトします。`PUT`、`PATCH`、または `DELETE` リクエストの後、Laravel は `302` を `303` に変換するため、ブラウザーは `GET` リクエストでリダイレクト先にアクセスします。

<!-- An Inertia visit can't follow a redirect to another site. To send the user to an external URL, such as a payment page, or to force a full page load, return `inertia::location` from your handler: -->
Inertia の訪問では、別のサイトへのリダイレクトをたどることはできません。決済ページなどの外部 URL にユーザーを移動させる場合や、ページ全体を強制的に読み込む場合は、ハンドラーから `inertia::location` を返します。

```rust
use laravel::inertia::{self, HttpResponse};

pub async fn billing() -> laravel::Result<HttpResponse> {
    inertia::location("https://billing.stripe.com/p/session/test_123")
}
```

<a name="error-pages"></a>
<!-- ## Error pages -->
## Error pages

<!-- When a page fails, or a user follows a link to a page that doesn't exist, you want the error page to keep your application's layout. Return a page component's name from your middleware's `error_page` method, as the skeleton does, and errors render as that Inertia page: -->
ページでエラーが発生した場合や、ユーザーが存在しないページへのリンクをたどった場合にも、エラーページではアプリケーションのレイアウトを維持したいものです。スケルトンと同様に、ミドルウェアの `error_page` メソッドからページコンポーネント名を返すと、エラーがその Inertia ページとしてレンダリングされます。

```rust
use laravel::inertia;

impl inertia::Middleware for HandleInertiaRequests {
    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
```

<!-- The `Error` component receives `status` and `message` props, along with your shared props. The message is the one an [error page](errors.md#error-pages) shows. Read shared props as optional there, because a shared prop that fails is left out of the error page. Requests that expect JSON still get JSON, and failures in [debug mode](errors.md#debug-mode) still show the debug page. -->
`Error` コンポーネントは、共有 props に加えて、`status` と `message` の props を受け取ります。メッセージは、[error page](errors.md#error-pages) が表示するものと同じです。取得に失敗した共有 prop はエラーページから除外されるため、ここでは共有 props をオプショナルとして読み取ってください。JSON を期待するリクエストには引き続き JSON が返され、[debug mode](errors.md#debug-mode) でのエラーでは引き続きデバッグページが表示されます。

<!-- On routes that run the middleware, the error page replaces your [error views](errors.md#error-pages). A URL that matches no route doesn't run the middleware. That's why the skeleton's web routes end with a fallback route, `route.fallback(async || laravel::abort(404))`, so "not found" pages render as the error page too. -->
ミドルウェアが実行されるルートでは、エラーページが [error views](errors.md#error-pages) に置き換わって表示されます。どのルートにも一致しない URL では、ミドルウェアは実行されません。そのため、スケルトンの Web ルートの末尾にはフォールバックルート `route.fallback(async || laravel::abort(404))` があり、「見つかりません」ページもエラーページとしてレンダリングされます。

<a name="rendering-an-error-as-a-page"></a>
<!-- ### Rendering an error as a page -->
### Rendering an error as a page

<!-- To give one type of error a page of its own, such as a declined card with a link to update it, register a [renderer](errors.md#rendering-errors) in `src/app.rs`. The renderer renders the page through the request's `Inertia`: -->
カードの支払いが拒否された場合にカード情報を更新するリンクを表示するなど、特定の種類のエラーに専用のページを用意するには、`src/app.rs` に [renderer](errors.md#rendering-errors) を登録します。レンダラーは、リクエストの `Inertia` を通じてページをレンダリングします。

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
    .with_exceptions(|exceptions, _| {
        exceptions.status::<CardDeclined>(402).render(|error: &CardDeclined, request, status| {
            if request.expects_json() {
                return Some((status, Json(json!({ "message": error.to_string(), "code": error.code }))).into_response());
            }

            let page = request.inertia()?.render("Billing/CardDeclined", props! { code => &error.code });

            Some((status, page).into_response())
        });
    })
```

<!-- `request.inertia()` is `None` on routes without Inertia's middleware, so `?` leaves those errors to the default rendering. -->
Inertia のミドルウェアがないルートでは `request.inertia()` が `None` になるため、`?` はそれらのエラーをデフォルトのレンダリングに委ねます。

<a name="expired-pages"></a>
<!-- ### Expired pages -->
### Expired pages

<!-- A request that fails [CSRF protection](csrf.md#how-laravel-protects-your-application) gets a `419 Page Expired`. Modern browsers on HTTPS pass its origin check, but a browser that doesn't, such as one on plain HTTP, gets a `419` when the user's session expires while a form is open. CSRF protection runs before your Inertia middleware, so the response is the built-in error page rather than your `Error` component, and Inertia's client shows it in a modal over the form. A better experience sends the user back to the form with a message. Add a [responder](errors.md#adjusting-every-error-response) in `src/app.rs`: -->
[CSRF protection](csrf.md#how-laravel-protects-your-application) に失敗したリクエストには `419 Page Expired` が返されます。HTTPS を使用するモダンブラウザはそのオリジンチェックを通過しますが、通常の HTTP を使用するブラウザなど、通過しないブラウザでは、フォームを開いている間にユーザーのセッションが期限切れになると `419` が返されます。CSRF 保護は Inertia ミドルウェアより前に実行されるため、レスポンスは `Error` コンポーネントではなく組み込みのエラーページとなり、Inertia のクライアントはフォームの上にモーダルで表示します。ユーザーをメッセージとともにフォームに戻すと、より使いやすくなります。`src/app.rs` に [responder](errors.md#adjusting-every-error-response) を追加します。

```rust
use laravel::prelude::*;

Application::configure()
    .with_exceptions(|exceptions, _| {
        exceptions.respond(|response, _error, request| {
            if response.status() == 419 && request.header("X-Inertia").is_some() {
                return Redirect::back()
                    .status(303)
                    .with("notice", "The page expired. Please try again.")
                    .into_response();
            }

            response
        });
    })
```

<!-- Keep both the `X-Inertia` check and the `303`: -->
`X-Inertia` のチェックと `303` の両方を維持してください。

<!--
- The `X-Inertia` header limits the redirect to Inertia visits. A JSON client still gets the `419` with its message, and a form that another site submits still gets the error page, not a redirect back to that site.
- The `303` makes the browser follow the redirect with a `GET`. Laravel turns a `302` into a `303` after a `PUT`, `PATCH`, or `DELETE` request in the Inertia middleware, which hasn't run yet. With a `302`, the browser repeats a `PATCH` against the previous page, and loops when the form's page is also its URL.
-->
- `X-Inertia` ヘッダーは、リダイレクトを Inertia によるアクセスに限定します。JSON クライアントには引き続きメッセージとともに `419` が返され、別のサイトから送信されたフォームには、そのサイトへのリダイレクトではなく、引き続きエラーページが返されます。
- `303` によって、ブラウザは `GET` でリダイレクト先にアクセスします。Laravel は、`PUT`、`PATCH`、または `DELETE` リクエストの後に Inertia ミドルウェア内で `302` を `303` に変換しますが、この時点ではそのミドルウェアはまだ実行されていません。`302` では、ブラウザは前のページに対して `PATCH` を繰り返し、フォームのページがその URL でもある場合にループします。

<!-- The message is [session flash data](session.md#flash-data), not Inertia flash data, because `inertia::flash` needs the Inertia middleware too. Share it from your middleware's `share` method so the page can show it. Don't name it `status` or `message`, because your `Error` component receives shared props along with its own: -->
このメッセージは Inertia のフラッシュデータではなく [session flash data](session.md#flash-data) です。`inertia::flash` にも Inertia ミドルウェアが必要なためです。ページで表示できるように、ミドルウェアの `share` メソッドから共有してください。`Error` コンポーネントは自身の props とともに共有 props も受け取るため、`status` や `message` という名前は付けないでください。

```rust
async fn share(&self, request: &Request) -> laravel::Result<Props> {
    Ok(props! {
        notice => request.session()?.get::<String>("notice"),
    })
}
```

<a name="history-encryption"></a>
<!-- ## History encryption -->
## History encryption

<!-- Inertia keeps each page's props in the browser's history, so the back button can show a page without a request. After a user logs out, the back button could still show the private pages they visited. To prevent that, turn on history encryption in your middleware's `configure` method: -->
Inertia は各ページの props をブラウザの履歴に保持するため、戻るボタンでリクエストを送信せずにページを表示できます。ユーザーがログアウトした後も、戻るボタンで、そのユーザーがアクセスした非公開ページが表示される可能性があります。これを防ぐには、ミドルウェアの `configure` メソッドで履歴の暗号化を有効にします。

```rust
use laravel::inertia;

impl inertia::Middleware for HandleInertiaRequests {
    fn configure(&self, config: inertia::Config) -> inertia::Config {
        config.encrypt_history(true)
    }
}
```

<!-- Then call `clear_history` on the request's `Inertia` when the user [logs out](authentication.md#logging-out). The client discards its key, so the back button can't restore the encrypted pages. To encrypt only some pages, leave `configure` alone and chain `.encrypt_history(true)` onto `render` instead. -->
次に、ユーザーが[logs out](authentication.md#logging-out)ときに、リクエストの`Inertia`で`clear_history`を呼び出します。クライアントは鍵を破棄するため、戻るボタンで暗号化されたページを復元できなくなります。一部のページだけを暗号化するには、`configure`はそのままにし、代わりに`render`に`.encrypt_history(true)`をチェーンします。

<!-- The client encrypts with the browser's Web Crypto API, which works only on HTTPS sites and `localhost`. -->
クライアントはブラウザーの Web Crypto API で暗号化します。この API は HTTPS サイトと`localhost`でのみ動作します。

<a name="live-props"></a>
<!-- ## Live props -->
## Live props

<!-- Some pages show values that change while the user looks at them, such as an order's status or an unread count. A live prop refreshes when the page receives one of its [broadcast events](broadcasting.md). The client refreshes the prop with a partial reload, so it gets whatever your handler returns at that moment. -->
注文のステータスや未読件数など、ユーザーが見ている間に変化する値を表示するページもあります。ライブ prop は、ページがその[broadcast events](broadcasting.md)のいずれかを受信すると更新されます。クライアントは部分リロードで prop を更新するため、その時点でハンドラーが返す値を取得します。

<!-- To make a prop live, pass `inertia::on(&event)` to its `live` method. The prop listens for the event on each channel the event broadcasts on: -->
prop をライブにするには、その`live`メソッドに`inertia::on(&event)`を渡します。prop は、イベントがブロードキャストされる各チャンネルでそのイベントをリッスンします。

```rust
use laravel::event::Event;
use laravel::inertia::{self, Response, props};
use laravel::prelude::*;

use crate::models::Order;

#[derive(Event)]
#[event(broadcast(private = "orders.{order_id}"))]
pub struct OrderUpdated {
    pub order_id: i64,
}

pub async fn show(Params(order_id): Params<i64>) -> laravel::Result<Response> {
    inertia::render("Orders/Show", props! {
        order => inertia::lazy(async move || Order::find(order_id).await)
            .live(inertia::on(&OrderUpdated { order_id })?),
    })
}
```

<!-- `on` only reads the event's channels and name. It doesn't dispatch the event. To refresh a prop from several events, call `live` once for each event. A live prop may also be deferred, optional, once, or always, but a `merge` prop can't be live. -->
`on`はイベントのチャンネルと名前を読み取るだけです。イベントはディスパッチしません。複数のイベントで prop を更新するには、イベントごとに`live`を 1 回呼び出します。ライブ prop は deferred、optional、once、always にすることもできますが、`merge` prop はライブにできません。

<a name="set-up-the-client"></a>
<!-- ### Set up the client -->
### Set up the client

<!-- Live props need Inertia's client 3.11 or later, with a transport passed to the `live` option of `createInertiaApp`. For Reverb with React, [install and configure Echo](broadcasting.md#installing-echo), then pass the `echo()` transport in `resources/js/app.tsx`: -->
ライブ prop には Inertia クライアントの3.11以降が必要で、`createInertiaApp`の`live`オプションにトランスポートを渡す必要があります。React で Reverb を使用する場合は、[install and configure Echo](broadcasting.md#installing-echo)を実行し、次に`resources/js/app.tsx`で`echo()`トランスポートを渡します。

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

<!-- The client subscribes and unsubscribes as the user navigates. Private and presence channels need authorization. See [Authorizing subscriptions](broadcasting.md#authorizing-subscriptions). -->
クライアントは、ユーザーのページ移動に合わせて購読と購読解除を行います。プライベートチャンネルとプレゼンスチャンネルには認可が必要です。[Authorizing subscriptions](broadcasting.md#authorizing-subscriptions)を参照してください。

<a name="listen-on-one-channel"></a>
<!-- ### Listen on one channel -->
### Listen on one channel

<!-- A prop listens on every channel its event broadcasts on. If `OrderUpdated` broadcasts on `orders.42` and `orders`, the prop refreshes when any order changes. To listen on one channel, or to listen without an event value, name the channel with `inertia::on_channel`: -->
prop は、そのイベントがブロードキャストされるすべてのチャンネルでリッスンします。`OrderUpdated`が`orders.42`と`orders`でブロードキャストされる場合、いずれかの注文が変更されると prop が更新されます。1 つのチャンネルでリッスンする場合や、イベントの値なしでリッスンする場合は、`inertia::on_channel`でチャンネルを指定します。

```rust
use laravel::broadcast::Channel;

orders => inertia::defer(async || Order::all().await)
    .live(inertia::on_channel::<OrderUpdated>(Channel::private("orders")?)),
```

<!-- `on_channel` uses the event's name from its derive. If the event implements `broadcast_as` itself, use `on` with an event value instead. -->
`on_channel` は、イベントの derive による名前を使用します。イベント自体が `broadcast_as` を実装している場合は、代わりにイベントの値を指定して `on` を使用してください。

<a name="throttle-refreshes"></a>
<!-- ### Throttle refreshes -->
### Throttle refreshes

<!-- By default, the client refreshes each live prop at most once per second. To change the interval for one prop, pass a length of time to `throttle`. The client collects the events it receives during the interval into one refresh: -->
デフォルトでは、クライアントは各ライブ prop を最大で1秒に1回更新します。特定の prop の更新間隔を変更するには、`throttle` に時間の長さを渡します。クライアントは、その間隔内に受信したイベントを1回の更新にまとめます。

```rust
orders => inertia::defer(async || Order::all().await)
    .live(inertia::on_channel::<OrderUpdated>(Channel::private("orders")?))
    .throttle(5.seconds()),
```

<a name="broadcast-new-values"></a>
<!-- ### Broadcast new values -->
### Broadcast new values

<!-- By default, every page that listens for an event requests the new value, so a dashboard open in a thousand tabs turns one event into a thousand requests. To avoid them, send the new values with the event. In a [custom `Broadcast` implementation](broadcasting.md#custom-broadcasts), return them from `broadcast_props`, keyed by prop name: -->
デフォルトでは、イベントをリッスンしているすべてのページが新しい値をリクエストするため、ダッシュボードを千個のタブで開いていると、1つのイベントから千件のリクエストが発生します。これを避けるには、イベントとともに新しい値を送信します。[custom `Broadcast` implementation](broadcasting.md#custom-broadcasts) で、prop 名をキーとして `broadcast_props` から値を返します。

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

<!-- The client writes these values into the page without a request. -->
クライアントはリクエストを行わずに、これらの値をページに書き込みます。

<!--
> [!WARNING]
> Every subscriber to a channel receives the same values. Broadcast only values that every subscriber may see, and leave values that depend on the user to a reload.
-->
> [!WARNING]
> チャンネルのすべての購読者が同じ値を受信します。すべての購読者が閲覧できる値のみをブロードキャストし、ユーザーによって異なる値の取得はリロードに任せてください。

<!-- Inertia's client sends the page's socket ID with each request. So when your handler dispatches the event with `broadcast::event(event).to_others()`, the page that made the change doesn't refresh. See [Dispatch options](broadcasting.md#dispatch-options). -->
Inertia のクライアントは、各リクエストでページのソケット ID を送信します。そのため、ハンドラーが `broadcast::event(event).to_others()` でイベントをディスパッチすると、変更を行ったページは更新されません。[Dispatch options](broadcasting.md#dispatch-options) を参照してください。

<a name="asset-versioning"></a>
<!-- ## Asset versioning -->
## Asset versioning

<!-- When you deploy new assets, users who already have your application open are still running the old JavaScript. Inertia notices the new asset version on their next visit and reloads the page, so they pick up the new assets. By default, the asset version is a hash of your Vite manifest, so each build gets a new version. To use a version of your own, return it from your middleware's `version` method. -->
新しいアセットをデプロイしても、アプリケーションをすでに開いているユーザーは、引き続き古い JavaScript を実行しています。Inertia は次回の訪問時に新しいアセットバージョンを検出してページをリロードするため、ユーザーは新しいアセットを取得できます。デフォルトでは、アセットバージョンは Vite マニフェストのハッシュなので、ビルドごとに新しいバージョンになります。独自のバージョンを使用するには、ミドルウェアの `version` メソッドからそのバージョンを返してください。

<a name="server-side-rendering"></a>
<!-- ## Server-side rendering -->
## Server-side rendering

<!-- Without server-side rendering, a first visit gets an empty page until the browser has downloaded and run your JavaScript. Server-side rendering (SSR) renders the first visit on the server, so the browser and search engines receive the complete HTML. SSR is off by default. Turn it on with `INERTIA_SSR=true`. -->
サーバーサイドレンダリングを使用しない場合、初回訪問時は、ブラウザーが JavaScript をダウンロードして実行するまで空のページが表示されます。サーバーサイドレンダリング（SSR）は、初回訪問時にサーバー上でレンダリングするため、ブラウザーと検索エンジンは完全な HTML を受け取ります。SSR はデフォルトでは無効です。`INERTIA_SSR=true` で有効にしてください。

<!-- In development, Vite renders your pages. In production, build the SSR bundle with `npm run build:ssr`, and run it alongside your application with `node bootstrap/ssr/app.js`. Build it before you start your application, because outside debug mode Laravel checks for the bundle only once. -->
開発環境では、Vite がページをレンダリングします。本番環境では、`npm run build:ssr` で SSR バンドルをビルドし、`node bootstrap/ssr/app.js` でアプリケーションと並行して実行します。デバッグモード以外では Laravel がバンドルを一度しか確認しないため、アプリケーションを起動する前にビルドしてください。

<!-- If the SSR server is down, or a page fails to render, the page renders in the browser instead. -->
SSR サーバーが停止している場合や、ページのレンダリングに失敗した場合は、代わりにブラウザーでページがレンダリングされます。

<a name="testing-pages"></a>
<!-- ## Testing pages -->
## Testing pages

<!-- In your [HTTP tests](testing.md), use `assert_inertia` to assert on the page that a response rendered: -->
[HTTP tests](testing.md) 内で `assert_inertia` を使用すると、レスポンスがレンダリングしたページに対してアサーションを行えます。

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

<!-- Prop paths use "dot" notation, such as `user.name` or `users.0.name`. `component` also asserts that the component has a page file in `resources/js/pages`, so a misspelled component name fails the test. -->
プロパティのパスには、`user.name` や `users.0.name` のような「ドット」記法を使用します。`component` は、コンポーネントのページファイルが `resources/js/pages` に存在することも検証するため、コンポーネント名のスペルが間違っているとテストは失敗します。

<!--
| Assertion | Asserts |
| --- | --- |
| `component(name)`, `url(url)`, `version(version)` | The page's component, URL, or asset version. |
| `has(path)`, `missing(path)` | That a prop exists, or doesn't. |
| `has_any(&[..])` | That at least one of the props exists. |
| `equals(path, value)` | A prop's value. Objects match in any key order. |
| `satisfies(path, \|value: T\| ..)` | That a prop reads as a `T` and passes the check, as in `\|views: u64\| views > 10`. |
| `contains(path, item)` | That a list or object prop has an item equal to the given one. |
| `has_count(path, count)`, `has_count_in(path, 1..=3)` | How many items a list or object prop has. |
| `deferred(group, &[..])` | The props deferred in a group. |
| `flash(path, value)`, `has_flash(path)`, `missing_flash(path)` | The page's flash data. |
| `scope(path, ..)`, `first(path, ..)`, `each(path, ..)` | The props of a nested object or list item. See [Scoping assertions](#scoping-assertions). |
-->
| アサーション | 検証内容 |
| --- | --- |
| `component(name)`, `url(url)`, `version(version)` | ページのコンポーネント、URL、またはアセットのバージョン。 |
| `has(path)`, `missing(path)` | prop が存在する、または存在しないこと。 |
| `has_any(&[..])` | 少なくとも1つのプロパティが存在すること。 |
| `equals(path, value)` | prop の値。オブジェクトはキーの順序に関係なく一致します。 |
| `satisfies(path, \|value: T\| ..)` | `\|views: u64\| views > 10` のように、prop が `T` として読み取られ、チェックに合格すること。 |
| `contains(path, item)` | リストまたはオブジェクトの prop に、指定された項目と等しい項目が含まれていること。 |
| `has_count(path, count)`, `has_count_in(path, 1..=3)` | リストまたはオブジェクトの prop に含まれる項目数。 |
| `deferred(group, &[..])` | グループ内で遅延される props。 |
| `flash(path, value)`, `has_flash(path)`, `missing_flash(path)` | ページのフラッシュデータ。 |
| `scope(path, ..)`, `first(path, ..)`, `each(path, ..)` | ネストされたオブジェクトまたはリスト項目の props。[Scoping assertions](#scoping-assertions)を参照してください。 |

<a name="scoping-assertions"></a>
<!-- ### Scoping assertions -->
### Scoping assertions

<!-- To assert on a nested object, scope into it with `scope`. Paths inside the closure start at the scoped prop. `first` scopes into the first item of a list, and `each` scopes into every item: -->
ネストされたオブジェクトを検証するには、`scope` でそのオブジェクトにスコープを絞ります。クロージャ内のパスは、スコープを絞ったプロパティを起点とします。`first` はリストの最初の項目に、`each` は各項目にスコープを絞ります。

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

<!-- A scope fails if its closure doesn't assert on every prop in the scoped value, so a test fails when the page gains a prop it doesn't expect. To allow the props you don't assert on, call `etc()`. -->
スコープ内の値のすべてのプロパティをクロージャで検証しないと、そのスコープでの検証は失敗します。そのため、ページに想定外のプロパティが追加されると、テストが失敗します。検証しないプロパティを許容するには、`etc()` を呼び出します。

<a name="testing-partial-reloads"></a>
<!-- ### Testing partial reloads -->
### Testing partial reloads

<!-- To test the props a [partial reload](#lazy-deferred-and-other-props) gets, reload the page you asserted on. `reload_only` asks for only the given props, as `router.reload({ only: [..] })` does in the browser. `reload_except` asks for every prop except the given ones, and `reload` reloads the whole page. The reload sends the original request's headers, cookies, and user, and awaiting it returns the reloaded page: -->
[partial reload](#lazy-deferred-and-other-props) が取得するプロパティをテストするには、検証したページを再読み込みします。`reload_only` は、ブラウザでの `router.reload({ only: [..] })` と同様に、指定されたプロパティのみを要求します。`reload_except` は指定されたもの以外のすべてのプロパティを要求し、`reload` はページ全体を再読み込みします。再読み込みでは元のリクエストのヘッダー、Cookie、ユーザーが送信され、await すると再読み込みされたページが返されます。

```rust
let page = app.get("/posts/1").await.assert_inertia();

page.missing("reviews");

page.reload_only(&["reviews"]).await.has_count("reviews", 3);

page.reload_except(&["reviews"]).await.has("post").missing("reviews");
```

<!-- To load a page's [deferred props](#lazy-deferred-and-other-props) as the browser does after the first render, use `load_deferred_props`. To load the props of only some groups, use `load_deferred_groups`: -->
初回レンダリング後にブラウザが行うのと同様にページの [deferred props](#lazy-deferred-and-other-props) を読み込むには、`load_deferred_props` を使用します。一部のグループのプロパティのみを読み込むには、`load_deferred_groups` を使用します。

```rust
let page = app.get("/dashboard").await.assert_inertia();

page.missing("stats").deferred("default", &["stats"]);

page.load_deferred_props().await.has("stats.visits");

page.load_deferred_groups(&["sidebar"]).await.has("teams");
```
