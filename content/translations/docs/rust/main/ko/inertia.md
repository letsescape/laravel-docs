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
단일 페이지 애플리케이션을 구축한다는 것은 보통 두 개의 애플리케이션을 구축한다는 뜻입니다. 하나는 서버의 JSON API이고, 다른 하나는 브라우저에서 라우팅을 처리하고 해당 API에서 데이터를 불러오는 클라이언트입니다. 그러면 어느 한쪽을 변경할 때마다 다른 쪽도 그에 맞게 변경해야 합니다. [Inertia](https://inertiajs.com)를 사용하면 API를 생략할 수 있습니다. 다른 페이지를 만들 때처럼 라우트와 핸들러를 작성하면, 각 핸들러가 필요한 props를 전달하여 React, Vue 또는 Svelte 페이지 컴포넌트를 렌더링합니다.

<!-- Inertia support is built into Laravel, through the `inertia` Cargo feature, which is on by default. The [application skeleton](installation.md) comes set up with React, TypeScript, Tailwind, and Vite Plus, and registers the Inertia middleware for you, so you can start by [rendering a page](#rendering-pages). -->
Laravel에는 기본적으로 활성화된 `inertia` Cargo 기능을 통해 Inertia 지원이 내장되어 있습니다. [application skeleton](installation.md)에는 React, TypeScript, Tailwind, Vite Plus가 설정되어 있고 Inertia 미들웨어도 등록되어 있으므로, [rendering a page](#rendering-pages)부터 시작할 수 있습니다.

<a name="the-inertia-middleware"></a>
<!-- ## The Inertia middleware -->
## The Inertia middleware

<!-- You configure Inertia in your application's `HandleInertiaRequests` middleware, in `src/http/middleware`. It implements the `inertia::Middleware` trait, whose methods all have defaults, so you implement only the ones you need. The skeleton's middleware shares the application's name with every page and renders errors with the `Error` page component: -->
Inertia는 `src/http/middleware`에 있는 애플리케이션의 `HandleInertiaRequests` 미들웨어에서 설정합니다. 이 미들웨어는 `inertia::Middleware` 트레이트를 구현하며, 이 트레이트의 모든 메서드에는 기본 구현이 있으므로 필요한 메서드만 구현하면 됩니다. 스켈레톤의 미들웨어는 애플리케이션 이름을 모든 페이지와 공유하고 `Error` 페이지 컴포넌트로 오류를 렌더링합니다:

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
트레이트의 다른 메서드는 [root view](#using-another-root-view) 및 [asset version](#asset-versioning)을 선택하며, `configure`는 [history encryption](#history-encryption) 등의 다른 설정을 변경합니다.

<!-- The skeleton adds the middleware to the `web` [middleware group](middleware.md#middleware-groups) in `src/app.rs`: -->
스켈레톤은 `src/app.rs`에서 `web` [middleware group](middleware.md#middleware-groups)에 미들웨어를 추가합니다:

```rust
.with_middleware(|middleware, _| {
    middleware.web(|web| {
        web.append(inertia::middleware(HandleInertiaRequests));
    });
})
```

<!-- Inertia works only on routes that run this middleware. On an `api` route, `inertia::render` returns a server error. -->
Inertia는 이 미들웨어를 실행하는 라우트에서만 작동합니다. `api` 라우트에서는 `inertia::render`가 서버 오류를 반환합니다.

<a name="the-root-view"></a>
<!-- ## The root view -->
## The root view

<!-- A user's first visit to your application gets a full HTML document, the root view, with the page inside it. Later visits fetch only the next page's data. By default, the root view is the `app` [view](views.md), in `resources/views/app.html`: -->
사용자가 애플리케이션을 처음 방문하면 페이지가 포함된 완전한 HTML 문서인 루트 뷰를 받습니다. 이후 방문에서는 다음 페이지의 데이터만 가져옵니다. 기본적으로 루트 뷰는 `resources/views/app.html`에 있는 `app` [view](views.md)입니다:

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
| 루트 뷰에서 | 렌더링하는 내용 |
| --- | --- |
| `{{ inertia }}` | 페이지 자체. |
| `{{ inertia_head }}` | 페이지의 [head metadata](head.md#in-inertia-pages). |
| `{{ page }}` | `component`, `props`, `url`, `version`를 포함하는 페이지 객체. |
| `{{ vite(...) }}` | Vite 진입점의 에셋 태그. |
| `{{ vite_react_refresh() }}` | Vite 개발 서버가 실행 중일 때 React Fast Refresh. |

<!-- The root view is a view like any other. It sees the data [shared with every view](views.md#sharing-data-with-all-views), and it may extend a layout. To pass it data for one response without sending that data to the page, chain `with_view_data` onto `render`: -->
루트 뷰는 다른 뷰와 동일한 뷰입니다. [shared with every view](views.md#sharing-data-with-all-views) 데이터를 볼 수 있으며, 레이아웃을 확장할 수도 있습니다. 특정 응답에서 페이지로 데이터를 보내지 않고 루트 뷰에만 전달하려면 `render`에 `with_view_data`을 체이닝하세요:

```rust
Ok(inertia::render("Dashboard", props! {})?.with_view_data("theme", "dark"))
```

<!-- Outside [debug mode](configuration.md#debug-mode), Laravel reads the root view and Vite's manifest once. Restart your application after you rebuild your assets. -->
[debug mode](configuration.md#debug-mode) 외부에서는 Laravel이 루트 뷰와 Vite의 매니페스트를 한 번만 읽습니다. 에셋을 다시 빌드한 후 애플리케이션을 재시작하세요.

<a name="using-another-root-view"></a>
<!-- ### Using another root view -->
### Using another root view

<!-- To use another view as the root view, override your middleware's `root_view` method and pass the view's name to `page.view`: -->
다른 뷰를 루트 뷰로 사용하려면 미들웨어의 `root_view` 메서드를 재정의하고 뷰 이름을 `page.view`에 전달하세요:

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
페이지를 렌더링하려면 핸들러에서 페이지 컴포넌트의 이름과 props를 전달하여 `inertia::render`을 호출하세요:

```rust
use laravel::inertia::{self, Response, props};
use laravel::prelude::*;

use crate::models::User;

pub async fn show(user: User) -> laravel::Result<Response> {
    inertia::render("Users/Show", props! { user })
}
```

<!-- Page components live in `resources/js/pages`, so `Users/Show` renders `resources/js/pages/Users/Show.tsx`. -->
페이지 컴포넌트는 `resources/js/pages`에 있으므로 `Users/Show`은 `resources/js/pages/Users/Show.tsx`을 렌더링합니다.

<!-- A page that needs no props besides the [shared ones](#shared-data) doesn't need a handler. [`route.inertia("/about", "About")`](routing.md#view-and-inertia-routes) renders the `About` component. -->
[shared ones](#shared-data) 외에 다른 props가 필요하지 않은 페이지에는 핸들러가 필요하지 않습니다. [`route.inertia("/about", "About")`](routing.md#view-and-inertia-routes)은 `About` 컴포넌트를 렌더링합니다.

<a name="props"></a>
<!-- ### Props -->
### Props

<!-- Build props with the `props!` macro, which works like `data!` for views. It takes variables by name, and `name => value` pairs. Quote a key that isn't a Rust identifier, such as a dot-notation path for nested props: -->
뷰의 `data!`처럼 작동하는 `props!` 매크로로 props를 구성하세요. 이 매크로는 이름으로 지정한 변수와 `name => value` 쌍을 받습니다. 중첩된 props를 나타내는 점 표기법 경로처럼 Rust 식별자가 아닌 키는 따옴표로 감싸세요:

```rust
inertia::render("Users/Show", props! { user, can_edit => true, "auth.permissions" => ["edit"] })
```

<!-- A key is the name as you write it, so `can_edit` stays `can_edit`. When a page expects camelCase, write `canEdit => can_edit`. A variable named on its own is borrowed, so you may keep using it afterward. A `name => value` pair takes the value, so pass `&value` to keep it. -->
키는 작성한 그대로의 이름이므로 `can_edit`은 `can_edit`로 유지됩니다. 페이지에서 camelCase를 기대한다면 `canEdit => can_edit`로 작성하세요. 이름만 지정한 변수는 빌리므로 이후에도 계속 사용할 수 있습니다. `name => value` 쌍은 값을 가져가므로, 값을 유지하려면 `&value`을 전달하세요.

<!-- An `if` block adds its props only when its condition holds. `else if`, `else`, and `if let` work as they do in Rust: -->
`if` 블록은 조건이 충족될 때만 해당 블록의 prop을 추가합니다. `else if`, `else`, `if let`는 Rust에서와 동일하게 동작합니다:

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
조건이 충족되지 않는 블록의 prop은 전혀 전송되지 않습니다. 이는 `null`로 전송되는 `Option` prop과 다릅니다. `props!` 대신 임의의 `Serialize` 구조체를 전달할 수도 있습니다:

```rust
#[derive(Serialize)]
struct ShowProps {
    user: User,
    can_edit: bool,
}

inertia::render("Users/Show", ShowProps { user, can_edit: true })
```

<!-- The browser receives every prop, and anyone using the page can read them. Send only what the page shows, and mark a model's private fields `#[serde(skip)]`. A user's `PasswordHash` and `RememberToken` can't serialize at all, so they never reach a page. -->
브라우저는 모든 prop을 수신하며, 페이지를 사용하는 누구나 이를 읽을 수 있습니다. 페이지에 표시되는 데이터만 전송하고, 모델의 비공개 필드에 `#[serde(skip)]`를 표시하세요. 사용자의 `PasswordHash`와 `RememberToken`는 아예 직렬화할 수 없으므로 페이지에 전달되지 않습니다.

<a name="lazy-deferred-and-other-props"></a>
<a name="partial-reloads"></a>
<!-- ### Lazy, deferred, and other props -->
### Lazy, deferred, and other props

<!-- Some props are slow to load, and only some visits need others. Inertia's client may ask for only some of a page's props, in a partial reload, such as `router.reload({ only: ['posts'] })` after the user changes a filter. Inertia's prop types control when each prop loads and how the client combines it with what the page already has. -->
일부 prop은 로드하는 데 시간이 오래 걸리고, 다른 일부 prop은 특정 방문에서만 필요합니다. Inertia 클라이언트는 부분 리로드 시 페이지의 prop 중 일부만 요청할 수 있습니다. 예를 들어 사용자가 필터를 변경한 후 `router.reload({ only: ['posts'] })`를 사용할 수 있습니다. Inertia의 prop 타입은 각 prop이 로드되는 시점과 클라이언트가 이를 페이지에 이미 있는 데이터와 결합하는 방식을 제어합니다.

<!-- This page loads the user's posts right after the first render, so the slow query doesn't hold up the page: -->
이 페이지는 첫 렌더링 직후 사용자의 게시물을 로드하므로, 느린 쿼리가 페이지 표시를 지연시키지 않습니다:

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
콜백은 핸들러가 반환된 후에 실행되므로 핸들러의 변수를 빌릴 수 없습니다. `async move`를 사용해 필요한 값을 콜백 안으로 이동하고, 핸들러가 계속 사용하는 값은 위의 `user_id`처럼 복사하거나 복제하세요.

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
| Prop | 동작 |
| --- | --- |
| `inertia::lazy(async \|\| { .. })` | 해당 prop이 응답에 포함될 때만 계산됩니다. |
| `inertia::optional(..)` | 부분 새로고침에서 요청할 때만 전송됩니다. |
| `inertia::defer(..)` | 첫 렌더링에서 제외됩니다. 페이지는 그 직후 다른 지연 prop과 함께 이 prop을 가져옵니다. `.group("sidebar")`는 같은 그룹의 다른 prop과 함께 별도의 요청으로 이 prop을 가져옵니다. |
| `inertia::always(value)` | 모든 응답에 포함되며, 해당 prop을 요청하지 않은 부분 리로드에서도 전송됩니다. |
| `inertia::merge(value)` | "더 보기" 목록처럼 페이지의 기존 값에 추가됩니다. |
| `inertia::once(..)` | 한 번만 평가되고 페이지에 기억됩니다. `.until(7.days())`는 해당 시간이 지나면 페이지가 이를 잊게 합니다. |
| `inertia::scroll_with(async \|\| { .. })` | Inertia의 `<InfiniteScroll>`를 위한 [paginator](pagination.md#infinite-scroll)입니다. `inertia::scroll(paginator)`는 이미 가져온 것을 받습니다. |

<!-- A callback may return a `laravel::Result` and use `?`. Laravel handles its error like one your handler returns, so `or_abort` works inside it too. To keep a failing prop from failing the whole page, mark it `.rescue()`. The page then receives the other props, and Inertia's client learns that this one failed: -->
콜백은 `laravel::Result`를 반환하고 `?`를 사용할 수 있습니다. Laravel은 콜백의 오류를 핸들러가 반환하는 오류와 동일하게 처리하므로, 콜백 안에서도 `or_abort`가 작동합니다. prop의 실패로 전체 페이지가 실패하는 것을 방지하려면 해당 prop에 `.rescue()`를 지정하세요. 그러면 페이지는 나머지 props를 받고, Inertia 클라이언트는 해당 prop이 실패했음을 알게 됩니다:

```rust
posts => inertia::defer(async move || Post::query().filter(Post::user_id.eq(user_id)).get().await).rescue(),
```

<a name="shared-data"></a>
<!-- ## Shared data -->
## Shared data

<!-- Some data belongs on every page, such as the logged-in user in your navigation bar. Instead of passing it from every handler, return it from your middleware's `share` method, and every page receives it along with its own props. `share` is async and returns a `laravel::Result`, so it may load data and use `?`. Every response carries the shared props, so share only what most pages use. -->
탐색 모음에 표시하는 로그인한 사용자 정보처럼 모든 페이지에 필요한 데이터가 있습니다. 이런 데이터를 모든 핸들러에서 전달하는 대신 미들웨어의 `share` 메서드에서 반환하면, 모든 페이지가 자체 props와 함께 해당 데이터를 받습니다. `share`는 비동기이며 `laravel::Result`를 반환하므로 데이터를 불러오고 `?`를 사용할 수 있습니다. 모든 응답에 공유 props가 포함되므로 대부분의 페이지에서 사용하는 데이터만 공유하세요.

<!-- To share the logged-in user, call [`request.user()`](authentication.md#retrieving-the-logged-in-user). Pages receive `null` for a guest: -->
로그인한 사용자를 공유하려면 [`request.user()`](authentication.md#retrieving-the-logged-in-user)를 호출하세요. 게스트인 경우 페이지는 `null`을 받습니다:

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
`share`는 모든 요청에서 핸들러보다 먼저 실행됩니다. 세션에 저장된 개수처럼 핸들러가 prop의 값을 변경하거나 계산 비용이 많이 드는 경우, prop을 [lazy](#lazy-deferred-and-other-props)로 만드세요. Inertia는 핸들러가 반환된 후 페이지를 렌더링할 때 지연 prop을 계산합니다. 지연 prop은 요청을 빌릴 수 없으므로, 요청의 세션 데이터를 공유하는 세션 복제본을 전달하세요:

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
`share`는 핸들러가 실행되기 전에 사용자 정보를 읽으므로, 로그인이나 로그아웃 후에는 리디렉션하여 다음 페이지가 새로운 사용자 정보를 공유하도록 하세요.

<a name="forms"></a>
<!-- ## Forms -->
## Forms

<!-- Inertia's form helpers, such as `useForm` and `<Form>`, submit to your handlers like any other request. Your handler validates the input, saves it, and redirects, and Inertia's client shows the next page without a full page load. -->
`useForm` 및 `<Form>` 같은 Inertia의 폼 헬퍼는 다른 요청과 마찬가지로 핸들러에 제출합니다. 핸들러가 입력의 유효성을 검사하고 저장한 다음 리디렉션하면, Inertia 클라이언트는 전체 페이지를 로드하지 않고 다음 페이지를 표시합니다.

<a name="validation-errors"></a>
<!-- ### Validation errors -->
### Validation errors

<!-- Validate a form with [typed validation](validation.md), using `Valid<T>` or `request.validate::<T>().await?`. When validation fails, Laravel redirects the user back, and the errors arrive in the page's `errors` prop, where Inertia's form helpers read them. -->
`Valid<T>` 또는 `request.validate::<T>().await?`를 사용하여 [typed validation](validation.md)으로 폼의 유효성을 검사하세요. 유효성 검사에 실패하면 Laravel은 사용자를 이전 페이지로 리디렉션하고, 오류는 페이지의 `errors` prop으로 전달되어 Inertia의 폼 헬퍼가 읽습니다.

<!-- For an error you find in the handler itself, such as a name that's already taken, return it with `invalid!`. It redirects back the same way: -->
이미 사용 중인 이름처럼 핸들러 자체에서 발견한 오류는 `invalid!`로 반환하세요. 동일한 방식으로 이전 페이지로 리디렉션됩니다:

```rust
use laravel::validation::invalid;

invalid!(name => "This name is already in use.");
```

<!--
> [!NOTE]
> The Inertia crate's own `back_with_errors` and `ValidationErrors` are for plain Axum applications. In Laravel, use `invalid!` or `Redirect::back().with_errors(..)`.
-->
> [!NOTE]
> Inertia 크레이트 자체의 `back_with_errors` 및 `ValidationErrors`는 일반 Axum 애플리케이션용입니다. Laravel에서는 `invalid!` 또는 `Redirect::back().with_errors(..)`를 사용하세요.

<a name="flash-data"></a>
<!-- ### Flash data -->
### Flash data

<!-- After a form saves, you'll often want to tell the user it worked, with a toast or a banner. Flash the message with `inertia::flash`, which works like [session flash data](session.md#flash-data). The next page receives it in its `flash` field rather than its props, so the message doesn't come back when the user returns to the page through their browser history: -->
폼이 저장된 후에는 토스트나 배너로 사용자에게 저장이 성공했음을 알리고 싶을 때가 많습니다. [session flash data](session.md#flash-data)처럼 작동하는 `inertia::flash`로 메시지를 플래시하세요. 다음 페이지는 props 대신 `flash` 필드로 메시지를 받으므로, 사용자가 브라우저 방문 기록을 통해 페이지로 돌아와도 메시지가 다시 나타나지 않습니다:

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
값은 JSON으로 직렬화할 수 있는 것이면 무엇이든 가능합니다. 렌더링 중인 페이지에 데이터를 플래시하려면 `render`에 `flash`를 체이닝하세요:

```rust
Ok(inertia::render("Users/Index", props! { users })?.flash("toast", "Welcome back!"))
```

<!-- To flash and redirect in one chain, take the request's `Inertia` as a handler argument: `inertia.flash("toast", "User updated!").back()`. -->
하나의 체인에서 플래시와 리디렉션을 수행하려면 요청의 `Inertia`를 핸들러 인자로 받으세요: `inertia.flash("toast", "User updated!").back()`.

<a name="redirects"></a>
<!-- ### Redirects -->
### Redirects

<!-- Redirect with [`Redirect`](responses.md#redirects), as you would anywhere else. After a `PUT`, `PATCH`, or `DELETE` request, Laravel turns a `302` into a `303`, so the browser follows the redirect with a `GET` request. -->
다른 곳에서와 마찬가지로 [`Redirect`](responses.md#redirects)로 리디렉션하세요. `PUT`, `PATCH` 또는 `DELETE` 요청 후에 Laravel은 `302`를 `303`로 바꾸므로, 브라우저는 `GET` 요청으로 리디렉션을 따릅니다.

<!-- An Inertia visit can't follow a redirect to another site. To send the user to an external URL, such as a payment page, or to force a full page load, return `inertia::location` from your handler: -->
Inertia 방문은 다른 사이트로의 리디렉션을 따를 수 없습니다. 사용자를 결제 페이지와 같은 외부 URL로 보내거나 전체 페이지 로드를 강제하려면 핸들러에서 `inertia::location`를 반환하세요:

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
페이지에서 오류가 발생하거나 사용자가 존재하지 않는 페이지로 연결되는 링크를 따라갔을 때도 오류 페이지가 애플리케이션의 레이아웃을 유지하도록 하고 싶을 것입니다. 스켈레톤에서처럼 미들웨어의 `error_page` 메서드에서 페이지 컴포넌트 이름을 반환하면, 오류가 해당 Inertia 페이지로 렌더링됩니다:

```rust
use laravel::inertia;

impl inertia::Middleware for HandleInertiaRequests {
    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
```

<!-- The `Error` component receives `status` and `message` props, along with your shared props. The message is the one an [error page](errors.md#error-pages) shows. Read shared props as optional there, because a shared prop that fails is left out of the error page. Requests that expect JSON still get JSON, and failures in [debug mode](errors.md#debug-mode) still show the debug page. -->
`Error` 컴포넌트는 공유 props와 함께 `status` 및 `message` props를 받습니다. 메시지는 [error page](errors.md#error-pages)가 표시하는 메시지입니다. 실패한 공유 prop은 오류 페이지에서 제외되므로, 여기서는 공유 props를 선택적 값으로 읽으세요. JSON을 기대하는 요청에는 여전히 JSON이 반환되며, [debug mode](errors.md#debug-mode)에서 발생하는 오류에는 여전히 디버그 페이지가 표시됩니다.

<!-- On routes that run the middleware, the error page replaces your [error views](errors.md#error-pages). A URL that matches no route doesn't run the middleware. That's why the skeleton's web routes end with a fallback route, `route.fallback(async || laravel::abort(404))`, so "not found" pages render as the error page too. -->
미들웨어가 실행되는 라우트에서는 오류 페이지가 [error views](errors.md#error-pages)을 대체합니다. 어떤 라우트와도 일치하지 않는 URL에서는 미들웨어가 실행되지 않습니다. 그래서 스켈레톤의 웹 라우트는 폴백 라우트인 `route.fallback(async || laravel::abort(404))`로 끝나며, 이를 통해 "찾을 수 없음" 페이지도 오류 페이지로 렌더링됩니다.

<a name="rendering-an-error-as-a-page"></a>
<!-- ### Rendering an error as a page -->
### Rendering an error as a page

<!-- To give one type of error a page of its own, such as a declined card with a link to update it, register a [renderer](errors.md#rendering-errors) in `src/app.rs`. The renderer renders the page through the request's `Inertia`: -->
거절된 카드와 카드 정보 업데이트 링크를 보여 주는 페이지처럼 특정 유형의 오류에 전용 페이지를 제공하려면 `src/app.rs`에 [renderer](errors.md#rendering-errors)을 등록하세요. 렌더러는 요청의 `Inertia`을 통해 페이지를 렌더링합니다:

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
Inertia 미들웨어가 없는 라우트에서는 `request.inertia()`이 `None`이므로, `?`는 해당 오류를 기본 렌더링에 맡깁니다.

<a name="expired-pages"></a>
<!-- ### Expired pages -->
### Expired pages

<!-- A request that fails [CSRF protection](csrf.md#how-laravel-protects-your-application) gets a `419 Page Expired`. Modern browsers on HTTPS pass its origin check, but a browser that doesn't, such as one on plain HTTP, gets a `419` when the user's session expires while a form is open. CSRF protection runs before your Inertia middleware, so the response is the built-in error page rather than your `Error` component, and Inertia's client shows it in a modal over the form. A better experience sends the user back to the form with a message. Add a [responder](errors.md#adjusting-every-error-response) in `src/app.rs`: -->
[CSRF protection](csrf.md#how-laravel-protects-your-application)을 통과하지 못한 요청은 `419 Page Expired`을 받습니다. HTTPS를 사용하는 최신 브라우저는 해당 출처 검사를 통과하지만, 일반 HTTP를 사용하는 브라우저처럼 검사를 통과하지 못하는 브라우저는 폼이 열린 상태에서 사용자 세션이 만료되면 `419`를 받습니다. CSRF 보호는 Inertia 미들웨어보다 먼저 실행되므로 응답은 `Error` 컴포넌트가 아닌 내장 오류 페이지이며, Inertia 클라이언트는 이를 폼 위의 모달에 표시합니다. 사용자에게 메시지와 함께 폼으로 돌아가도록 하면 더 나은 경험을 제공할 수 있습니다. `src/app.rs`에 [responder](errors.md#adjusting-every-error-response)을 추가하세요:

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
`X-Inertia` 검사와 `303`을 모두 유지하세요:

<!--
- The `X-Inertia` header limits the redirect to Inertia visits. A JSON client still gets the `419` with its message, and a form that another site submits still gets the error page, not a redirect back to that site.
- The `303` makes the browser follow the redirect with a `GET`. Laravel turns a `302` into a `303` after a `PUT`, `PATCH`, or `DELETE` request in the Inertia middleware, which hasn't run yet. With a `302`, the browser repeats a `PATCH` against the previous page, and loops when the form's page is also its URL.
-->
- `X-Inertia` 헤더는 리디렉션을 Inertia 방문으로 제한합니다. JSON 클라이언트는 여전히 메시지와 함께 `419`을 받으며, 다른 사이트에서 제출한 폼도 해당 사이트로 다시 리디렉션되지 않고 오류 페이지를 받습니다.
- `303`는 브라우저가 `GET`으로 리디렉션을 따르도록 합니다. Laravel은 Inertia 미들웨어에서 `PUT`, `PATCH` 또는 `DELETE` 요청 후 `302`를 `303`로 바꾸지만, 이 미들웨어는 아직 실행되지 않았습니다. `302`를 사용하면 브라우저가 이전 페이지에 `PATCH`를 반복해서 보내며, 폼이 있는 페이지가 폼의 URL이기도 하면 반복에 빠집니다.

<!-- The message is [session flash data](session.md#flash-data), not Inertia flash data, because `inertia::flash` needs the Inertia middleware too. Share it from your middleware's `share` method so the page can show it. Don't name it `status` or `message`, because your `Error` component receives shared props along with its own: -->
이 메시지는 Inertia 플래시 데이터가 아니라 [session flash data](session.md#flash-data)입니다. `inertia::flash`에도 Inertia 미들웨어가 필요하기 때문입니다. 페이지에서 메시지를 표시할 수 있도록 미들웨어의 `share` 메서드에서 공유하세요. `Error` 컴포넌트는 자체 props와 함께 공유 props도 받으므로 이름을 `status` 또는 `message`로 지정하지 마세요:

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
Inertia는 각 페이지의 props를 브라우저 기록에 저장하므로 뒤로 가기 버튼으로 요청 없이 페이지를 표시할 수 있습니다. 사용자가 로그아웃한 후에도 뒤로 가기 버튼으로 이전에 방문했던 비공개 페이지가 표시될 수 있습니다. 이를 방지하려면 미들웨어의 `configure` 메서드에서 기록 암호화를 활성화하세요:

```rust
use laravel::inertia;

impl inertia::Middleware for HandleInertiaRequests {
    fn configure(&self, config: inertia::Config) -> inertia::Config {
        config.encrypt_history(true)
    }
}
```

<!-- Then call `clear_history` on the request's `Inertia` when the user [logs out](authentication.md#logging-out). The client discards its key, so the back button can't restore the encrypted pages. To encrypt only some pages, leave `configure` alone and chain `.encrypt_history(true)` onto `render` instead. -->
그런 다음 사용자가 [logs out](authentication.md#logging-out)할 때 요청의 `Inertia`에서 `clear_history`를 호출하세요. 클라이언트가 키를 폐기하므로 뒤로 가기 버튼으로 암호화된 페이지를 복원할 수 없습니다. 일부 페이지만 암호화하려면 `configure`는 그대로 두고 대신 `render`에 `.encrypt_history(true)`를 체이닝하세요.

<!-- The client encrypts with the browser's Web Crypto API, which works only on HTTPS sites and `localhost`. -->
클라이언트는 브라우저의 Web Crypto API로 암호화하며, 이 API는 HTTPS 사이트와 `localhost`에서만 작동합니다.

<a name="live-props"></a>
<!-- ## Live props -->
## Live props

<!-- Some pages show values that change while the user looks at them, such as an order's status or an unread count. A live prop refreshes when the page receives one of its [broadcast events](broadcasting.md). The client refreshes the prop with a partial reload, so it gets whatever your handler returns at that moment. -->
일부 페이지는 주문 상태나 읽지 않은 항목 수처럼 사용자가 보는 동안 바뀌는 값을 표시합니다. 라이브 prop은 페이지가 해당 prop의 [broadcast events](broadcasting.md) 중 하나를 수신하면 갱신됩니다. 클라이언트는 부분 새로고침으로 prop을 갱신하므로, 그 시점에 핸들러가 반환하는 값을 받습니다.

<!-- To make a prop live, pass `inertia::on(&event)` to its `live` method. The prop listens for the event on each channel the event broadcasts on: -->
prop을 라이브로 만들려면 해당 prop의 `live` 메서드에 `inertia::on(&event)`를 전달하세요. prop은 이벤트가 브로드캐스트되는 각 채널에서 해당 이벤트를 수신합니다:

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
`on`는 이벤트의 채널과 이름만 읽습니다. 이벤트를 디스패치하지는 않습니다. 여러 이벤트로 prop을 갱신하려면 각 이벤트에 대해 `live`를 한 번씩 호출하세요. 라이브 prop은 deferred, optional, once 또는 always일 수도 있지만, `merge` prop은 라이브로 만들 수 없습니다.

<a name="set-up-the-client"></a>
<!-- ### Set up the client -->
### Set up the client

<!-- Live props need Inertia's client 3.11 or later, with a transport passed to the `live` option of `createInertiaApp`. For Reverb with React, [install and configure Echo](broadcasting.md#installing-echo), then pass the `echo()` transport in `resources/js/app.tsx`: -->
라이브 prop을 사용하려면 Inertia 클라이언트 3.11 이상이 필요하며, `createInertiaApp`의 `live` 옵션에 전송 계층을 전달해야 합니다. React에서 Reverb를 사용하려면 [install and configure Echo](broadcasting.md#installing-echo)한 다음, `resources/js/app.tsx`에서 `echo()` 전송 계층을 전달하세요:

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
클라이언트는 사용자가 페이지를 이동함에 따라 구독하거나 구독을 해제합니다. 비공개 채널과 프레즌스 채널에는 권한 부여가 필요합니다. [Authorizing subscriptions](broadcasting.md#authorizing-subscriptions)를 참조하세요.

<a name="listen-on-one-channel"></a>
<!-- ### Listen on one channel -->
### Listen on one channel

<!-- A prop listens on every channel its event broadcasts on. If `OrderUpdated` broadcasts on `orders.42` and `orders`, the prop refreshes when any order changes. To listen on one channel, or to listen without an event value, name the channel with `inertia::on_channel`: -->
prop은 해당 이벤트가 브로드캐스트되는 모든 채널에서 수신합니다. `OrderUpdated`가 `orders.42` 및 `orders`에서 브로드캐스트되면, 어떤 주문이든 변경될 때마다 prop이 갱신됩니다. 한 채널에서만 수신하거나 이벤트 값 없이 수신하려면 `inertia::on_channel`로 채널을 지정하세요:

```rust
use laravel::broadcast::Channel;

orders => inertia::defer(async || Order::all().await)
    .live(inertia::on_channel::<OrderUpdated>(Channel::private("orders")?)),
```

<!-- `on_channel` uses the event's name from its derive. If the event implements `broadcast_as` itself, use `on` with an event value instead. -->
`on_channel`는 이벤트의 derive에서 가져온 이름을 사용합니다. 이벤트가 `broadcast_as`를 직접 구현한다면, 대신 이벤트 값과 함께 `on`를 사용하세요.

<a name="throttle-refreshes"></a>
<!-- ### Throttle refreshes -->
### Throttle refreshes

<!-- By default, the client refreshes each live prop at most once per second. To change the interval for one prop, pass a length of time to `throttle`. The client collects the events it receives during the interval into one refresh: -->
기본적으로 클라이언트는 각 라이브 prop을 초당 최대 한 번 새로 고칩니다. 특정 prop의 간격을 변경하려면 `throttle`에 시간을 전달하세요. 클라이언트는 해당 간격 동안 수신한 이벤트를 모아 한 번의 새로 고침으로 처리합니다:

```rust
orders => inertia::defer(async || Order::all().await)
    .live(inertia::on_channel::<OrderUpdated>(Channel::private("orders")?))
    .throttle(5.seconds()),
```

<a name="broadcast-new-values"></a>
<!-- ### Broadcast new values -->
### Broadcast new values

<!-- By default, every page that listens for an event requests the new value, so a dashboard open in a thousand tabs turns one event into a thousand requests. To avoid them, send the new values with the event. In a [custom `Broadcast` implementation](broadcasting.md#custom-broadcasts), return them from `broadcast_props`, keyed by prop name: -->
기본적으로 이벤트를 수신하는 모든 페이지가 새 값을 요청하므로, 대시보드가 천 개의 탭에 열려 있으면 이벤트 하나가 천 개의 요청으로 이어집니다. 이러한 요청을 피하려면 이벤트와 함께 새 값을 보내세요. [custom `Broadcast` implementation](broadcasting.md#custom-broadcasts)에서 prop 이름을 키로 사용하여 `broadcast_props`에서 값을 반환하세요:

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
클라이언트는 요청 없이 이 값들을 페이지에 반영합니다.

<!--
> [!WARNING]
> Every subscriber to a channel receives the same values. Broadcast only values that every subscriber may see, and leave values that depend on the user to a reload.
-->
> [!WARNING]
> 채널의 모든 구독자는 동일한 값을 받습니다. 모든 구독자가 볼 수 있는 값만 브로드캐스트하고, 사용자에 따라 달라지는 값은 다시 로드할 때 처리하도록 두세요.

<!-- Inertia's client sends the page's socket ID with each request. So when your handler dispatches the event with `broadcast::event(event).to_others()`, the page that made the change doesn't refresh. See [Dispatch options](broadcasting.md#dispatch-options). -->
Inertia 클라이언트는 각 요청에 페이지의 소켓 ID를 함께 보냅니다. 따라서 핸들러가 `broadcast::event(event).to_others()`로 이벤트를 디스패치하면, 변경을 수행한 페이지는 새로 고쳐지지 않습니다. [Dispatch options](broadcasting.md#dispatch-options)를 참조하세요.

<a name="asset-versioning"></a>
<!-- ## Asset versioning -->
## Asset versioning

<!-- When you deploy new assets, users who already have your application open are still running the old JavaScript. Inertia notices the new asset version on their next visit and reloads the page, so they pick up the new assets. By default, the asset version is a hash of your Vite manifest, so each build gets a new version. To use a version of your own, return it from your middleware's `version` method. -->
새 에셋을 배포해도 애플리케이션을 이미 열어 둔 사용자는 여전히 이전 JavaScript를 실행하고 있습니다. Inertia는 사용자의 다음 방문 시 새 에셋 버전을 감지하고 페이지를 다시 로드하여 새 에셋을 가져오게 합니다. 기본적으로 에셋 버전은 Vite 매니페스트의 해시이므로 빌드마다 새 버전이 부여됩니다. 자체 버전을 사용하려면 미들웨어의 `version` 메서드에서 해당 버전을 반환하세요.

<a name="server-side-rendering"></a>
<!-- ## Server-side rendering -->
## Server-side rendering

<!-- Without server-side rendering, a first visit gets an empty page until the browser has downloaded and run your JavaScript. Server-side rendering (SSR) renders the first visit on the server, so the browser and search engines receive the complete HTML. SSR is off by default. Turn it on with `INERTIA_SSR=true`. -->
서버 측 렌더링을 사용하지 않으면 첫 방문 시 브라우저가 JavaScript를 다운로드하고 실행할 때까지 빈 페이지가 표시됩니다. 서버 측 렌더링(SSR)은 첫 방문을 서버에서 렌더링하므로 브라우저와 검색 엔진이 완전한 HTML을 받습니다. SSR은 기본적으로 꺼져 있습니다. `INERTIA_SSR=true`로 켜세요.

<!-- In development, Vite renders your pages. In production, build the SSR bundle with `npm run build:ssr`, and run it alongside your application with `node bootstrap/ssr/app.js`. Build it before you start your application, because outside debug mode Laravel checks for the bundle only once. -->
개발 환경에서는 Vite가 페이지를 렌더링합니다. 프로덕션 환경에서는 `npm run build:ssr`로 SSR 번들을 빌드하고, `node bootstrap/ssr/app.js`로 애플리케이션과 함께 실행하세요. 디버그 모드가 아닐 때는 Laravel이 번들을 한 번만 확인하므로, 애플리케이션을 시작하기 전에 빌드하세요.

<!-- If the SSR server is down, or a page fails to render, the page renders in the browser instead. -->
SSR 서버가 중단되거나 페이지 렌더링에 실패하면, 대신 브라우저에서 페이지를 렌더링합니다.

<a name="testing-pages"></a>
<!-- ## Testing pages -->
## Testing pages

<!-- In your [HTTP tests](testing.md), use `assert_inertia` to assert on the page that a response rendered: -->
[HTTP tests](testing.md)에서 `assert_inertia`를 사용하여 응답이 렌더링한 페이지를 검증하세요:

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
Prop 경로는 `user.name` 또는 `users.0.name`처럼 "점" 표기법을 사용합니다. `component`는 컴포넌트의 페이지 파일이 `resources/js/pages`에 있는지도 검증하므로, 컴포넌트 이름에 오타가 있으면 테스트가 실패합니다.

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
| 검증 메서드 | 검증 내용 |
| --- | --- |
| `component(name)`, `url(url)`, `version(version)` | 페이지의 컴포넌트, URL 또는 에셋 버전. |
| `has(path)`, `missing(path)` | prop이 존재하거나 존재하지 않는지 확인합니다. |
| `has_any(&[..])` | props 중 하나 이상이 존재하는지 확인합니다. |
| `equals(path, value)` | prop의 값. 객체는 키 순서와 관계없이 일치합니다. |
| `satisfies(path, \|value: T\| ..)` | prop을 `T` 타입으로 읽고 `\|views: u64\| views > 10`처럼 검사를 통과하는지 확인합니다. |
| `contains(path, item)` | 리스트 또는 객체 prop에 주어진 항목과 같은 항목이 있는지 확인합니다. |
| `has_count(path, count)`, `has_count_in(path, 1..=3)` | 리스트 또는 객체 prop에 항목이 몇 개 있는지 확인합니다. |
| `deferred(group, &[..])` | 그룹에서 지연된 props. |
| `flash(path, value)`, `has_flash(path)`, `missing_flash(path)` | 페이지의 플래시 데이터. |
| `scope(path, ..)`, `first(path, ..)`, `each(path, ..)` | 중첩 객체 또는 목록 항목의 props. [Scoping assertions](#scoping-assertions) 참조. |

<a name="scoping-assertions"></a>
<!-- ### Scoping assertions -->
### Scoping assertions

<!-- To assert on a nested object, scope into it with `scope`. Paths inside the closure start at the scoped prop. `first` scopes into the first item of a list, and `each` scopes into every item: -->
중첩된 객체에 대해 검증하려면 `scope`으로 범위를 해당 객체로 한정하세요. 클로저 내부의 경로는 범위로 지정된 prop에서 시작합니다. `first`은 범위를 목록의 첫 번째 항목으로 한정하고, `each`는 각 항목으로 한정합니다:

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
클로저가 범위 내 값의 모든 prop을 검증하지 않으면 해당 범위의 검증이 실패하므로, 페이지에 예상하지 않은 prop이 추가되면 테스트가 실패합니다. 검증하지 않는 prop을 허용하려면 `etc()`을 호출하세요.

<a name="testing-partial-reloads"></a>
<!-- ### Testing partial reloads -->
### Testing partial reloads

<!-- To test the props a [partial reload](#lazy-deferred-and-other-props) gets, reload the page you asserted on. `reload_only` asks for only the given props, as `router.reload({ only: [..] })` does in the browser. `reload_except` asks for every prop except the given ones, and `reload` reloads the whole page. The reload sends the original request's headers, cookies, and user, and awaiting it returns the reloaded page: -->
[partial reload](#lazy-deferred-and-other-props)이 받는 prop을 테스트하려면 검증한 페이지를 다시 로드하세요. `reload_only`은 브라우저에서 `router.reload({ only: [..] })`가 하는 것처럼 지정된 prop만 요청합니다. `reload_except`은 지정된 prop을 제외한 모든 prop을 요청하고, `reload`는 전체 페이지를 다시 로드합니다. 다시 로드할 때는 원래 요청의 헤더, 쿠키, 사용자를 전송하며, 이를 await하면 다시 로드된 페이지가 반환됩니다:

```rust
let page = app.get("/posts/1").await.assert_inertia();

page.missing("reviews");

page.reload_only(&["reviews"]).await.has_count("reviews", 3);

page.reload_except(&["reviews"]).await.has("post").missing("reviews");
```

<!-- To load a page's [deferred props](#lazy-deferred-and-other-props) as the browser does after the first render, use `load_deferred_props`. To load the props of only some groups, use `load_deferred_groups`: -->
브라우저가 첫 렌더링 후에 하는 것처럼 페이지의 [deferred props](#lazy-deferred-and-other-props)을 로드하려면 `load_deferred_props`을 사용하세요. 일부 그룹의 prop만 로드하려면 `load_deferred_groups`를 사용하세요:

```rust
let page = app.get("/dashboard").await.assert_inertia();

page.missing("stats").deferred("default", &["stats"]);

page.load_deferred_props().await.has("stats.visits");

page.load_deferred_groups(&["sidebar"]).await.has("teams");
```
