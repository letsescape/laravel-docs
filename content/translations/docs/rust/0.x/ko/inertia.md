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
단일 페이지 애플리케이션을 구축하려면 일반적으로 서버의 JSON API와 라우팅 및 데이터 가져오기를 관리하는 프론트엔드 클라이언트라는 두 개의 별도 애플리케이션을 유지해야 합니다. [Inertia](https://laravel.com/inertia)를 사용하면 API를 생략할 수 있습니다. 서버 렌더링 뷰에서처럼 라우트와 핸들러를 정의하면 각 핸들러가 필요한 props와 함께 React, Vue 또는 Svelte 페이지 컴포넌트를 렌더링합니다.

<!-- For example, a handler in `src/http/handlers/posts.rs` loads a post and passes it to the `Posts/Show` component: -->
예를 들어 `src/http/handlers/posts.rs`의 핸들러가 게시물을 불러와 `Posts/Show` 컴포넌트로 전달합니다.

```rust
use laravel::inertia::{self, Page, props};

use crate::models::Post;

pub async fn show(post: Post) -> Page {
    inertia::render("Posts/Show", props! { post })
}
```

<!-- Your React component in `resources/js/pages/Posts/Show.tsx` receives `post` directly as a prop: -->
`resources/js/pages/Posts/Show.tsx`의 React 컴포넌트는 `post`를 prop으로 직접 받습니다.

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
Laravel에는 기본 활성화된 `inertia` Cargo 기능으로 Inertia 지원이 내장되어 있습니다. 새 애플리케이션에는 React, TypeScript, Tailwind, Vite Plus 설정과 Inertia 미들웨어 등록이 완료되어 있어 즉시 페이지를 렌더링할 수 있습니다([rendering pages](#rendering-pages)).

<!--
> [!NOTE]
> This guide covers how Inertia integrates with Laravel and its most common features. For complete details on client-side features such as persistent layouts, manual visits, scroll management, and Vue or Svelte adapters, check out the [Inertia documentation](https://laravel.com/inertia/docs).
-->
> [!NOTE]
> 이 가이드에서는 Inertia가 Laravel과 통합되는 방식과 가장 일반적으로 사용되는 기능을 다룹니다. 지속 레이아웃, 수동 방문, 스크롤 관리, Vue 또는 Svelte 어댑터 등 클라이언트 측 기능에 대한 자세한 내용은 [Inertia documentation](https://laravel.com/inertia/docs)을 확인하세요.

<a name="the-inertia-middleware"></a>
<!-- ## The Inertia middleware -->
## The Inertia middleware

<!-- You configure Inertia in your application's `HandleInertiaRequests` middleware inside `src/http/middleware`. It implements the `inertia::Middleware` trait, whose methods all have defaults so you only override what you need. By default, new applications share the application's name with every page and render errors using the `Error` page component: -->
Inertia는 `src/http/middleware`의 `HandleInertiaRequests` 미들웨어에서 설정합니다. 모든 메서드에 기본 구현이 있는 `inertia::Middleware` 트레이트를 구현하므로 필요한 것만 재정의하면 됩니다. 기본적으로 새 애플리케이션은 모든 페이지에 애플리케이션 이름을 공유하고 `Error` 컴포넌트로 오류를 렌더링합니다.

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
이 트레이트의 다른 메서드는 [root view](#using-another-root-view) 및 [asset version](#asset-versioning)을 사용자 지정하며, `configure`는 [history encryption](#history-encryption)과 같은 설정을 조정합니다.

<!-- New applications register `HandleInertiaRequests` on the `web` [middleware group](middleware.md#middleware-groups) in `src/app.rs`: -->
새 애플리케이션은 `src/app.rs`에서 `HandleInertiaRequests`을 `web` [middleware group](middleware.md#middleware-groups)에 등록합니다:

```rust
.with_middleware(|middleware, _| {
    middleware.web(|web| {
        web.append(inertia::middleware(HandleInertiaRequests));
    });
})
```

<!-- Inertia works only on routes that run `HandleInertiaRequests`. Calling `inertia::render` on a route outside the `web` group (an `api` route, for example) returns a server error. -->
Inertia는 `HandleInertiaRequests`을 실행하는 라우트에서만 작동합니다. `web` 그룹 외부의 라우트(예: `api` 라우트)에서 `inertia::render`을 호출하면 서버 오류가 반환됩니다.

<a name="the-root-view"></a>
<!-- ## The root view -->
## The root view

<!-- A user's first visit to your application receives a full HTML document called the root view, which bootstraps your frontend and mounts the page. Subsequent visits fetch only the next page's JSON data. By default, the root view is `resources/views/app.html`: -->
첫 방문에는 프런트엔드를 초기화하고 페이지를 마운트하는 루트 뷰라는 전체 HTML 문서를 받습니다. 이후에는 다음 페이지의 JSON 데이터만 가져옵니다. 기본 루트 뷰는 `resources/views/app.html`입니다.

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
| 루트 뷰에서 | 렌더링되는 내용 |
| --- | --- |
| `{{ inertia }}` | Inertia가 페이지를 마운트하는 루트 요소입니다. |
| `{{ inertia_head }}` | 페이지의 [head metadata](head.md#in-inertia-pages). |
| `{{ page }}` | `component`, `props`, `url`, `version`를 포함하는 페이지 객체. |
| `{{ vite(...) }}` | Vite 진입점의 에셋 태그. |
| `{{ vite_react_refresh() }}` | Vite 개발 서버가 실행 중일 때 React Fast Refresh를 렌더링합니다. |

<!-- The root view is a standard [view](views.md). It has access to data [shared with every view](views.md#sharing-data-with-all-views) and may extend a layout. To pass data only to the root view for a single response without sending it as an Inertia prop, chain `with_view_data` onto `render`: -->
루트 뷰는 일반 [view](views.md)입니다. 모든 뷰에 공유된 데이터([shared with every view](views.md#sharing-data-with-all-views))에 접근하고 레이아웃을 확장할 수 있습니다. 단일 응답에서 Inertia prop으로 보내지 않고 루트 뷰에만 데이터를 전달하려면 `render`에 `with_view_data`를 연결하세요.

```rust
inertia::render("Dashboard", ()).with_view_data("theme", "dark")
```

<!-- Outside [debug mode](configuration.md#debug-mode), Laravel caches the root view and Vite's manifest on startup, so restart your application after rebuilding your frontend assets. -->
[debug mode](configuration.md#debug-mode) 밖에서는 시작 시 루트 뷰와 Vite 매니페스트를 캐시하므로 프런트엔드 자산을 다시 빌드한 후 애플리케이션을 재시작하세요.

<a name="using-another-root-view"></a>
<!-- ### Using another root view -->
### Using another root view

<!-- To render a different template as your root view, override `root_view` on `HandleInertiaRequests` and pass the view's name to `page.view`: -->
다른 템플릿을 루트 뷰로 쓰려면 `HandleInertiaRequests`의 `root_view`를 재정의하고 `page.view`에 뷰 이름을 전달하세요.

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
핸들러에서 Inertia 페이지를 렌더링하려면 컴포넌트 이름과 props로 `inertia::render`를 호출하세요.

```rust
use laravel::inertia::{self, Page, props};

use crate::models::User;

pub async fn show(user: User) -> Page {
    inertia::render("Users/Show", props! { user })
}
```

<!-- Page components live in `resources/js/pages`, so `"Users/Show"` renders `resources/js/pages/Users/Show.tsx`. -->
페이지 컴포넌트는 `resources/js/pages`에 있으므로 `"Users/Show"`는 `resources/js/pages/Users/Show.tsx`를 렌더링합니다.

<!-- If a page needs no props beyond your [shared data](#shared-data), pass `()` as the second argument to `inertia::render("Dashboard", ())`. If the page doesn't need a handler at all, register it directly with [`route.inertia("/about", "About")`](routing.md#view-and-inertia-routes). -->
[shared data](#shared-data) 외의 props가 필요 없으면 `inertia::render("Dashboard", ())`의 두 번째 인수로 `()`를 전달하세요. 핸들러 자체가 필요 없다면 [`route.inertia("/about", "About")`](routing.md#view-and-inertia-routes)로 직접 등록하세요.

<a name="props"></a>
<!-- ### Props -->
### Props

<!-- Build props with the `props!` macro, which works like `data!` for views. It accepts local variables by name as well as `name => value` pairs. Quote keys that aren't valid Rust identifiers, like dot-notation paths for nested props: -->
뷰에서 사용하는 `data!`처럼 동작하는 `props!` 매크로로 prop을 구성합니다. 이 매크로는 이름으로 지정한 지역 변수와 `name => value` 쌍을 받습니다. 중첩된 prop의 점 표기법 경로처럼 유효한 Rust 식별자가 아닌 키는 따옴표로 감싸세요:

```rust
inertia::render(
    "Users/Show",
    props! { user, can_edit => true, "auth.permissions" => ["edit"] },
)
```

<!-- Keys keep the exact casing you write, so `can_edit` stays `can_edit`. If your frontend expects camelCase, write `canEdit => can_edit`. A variable listed by itself is borrowed so you can keep using it afterward, while a `name => value` pair takes ownership unless you pass `&value`. -->
키는 작성한 대소문자를 그대로 유지하므로 `can_edit`는 `can_edit`로 남습니다. 프런트엔드가 camelCase를 기대하면 `canEdit => can_edit`로 작성하세요. 단독 변수는 빌리므로 이후에도 사용할 수 있지만, `name => value`는 `&value`를 전달하지 않으면 소유권을 가져옵니다.

<!-- You may include props conditionally using `if`, `else if`, `else`, and `if let` blocks inside `props!`: -->
`props!` 안에서 `if`, `else if`, `else`, `if let` 블록으로 조건부 props를 포함할 수 있습니다.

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
조건이 거짓인 `if` 블록 안의 prop은 `null`로 전송되지 않고 완전히 생략됩니다(`Option::None` 값과는 다릅니다). 조건식이 한 분기에서 `inertia::once` 같은 prop 헬퍼를 반환하고 다른 분기에서 `null`를 반환한다면, 두 분기가 동일한 `Prop` 타입을 갖도록 `inertia::null()`를 사용하세요:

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
타입이 있는 구조체를 선호하면 `props!` 대신 어떤 `Serialize` 구조체든 `inertia::render`로 전달할 수 있습니다.

```rust
#[derive(Serialize)]
struct ShowProps {
    user: User,
    can_edit: bool,
}

inertia::render("Users/Show", ShowProps { user, can_edit: true })
```

<!-- Every prop is sent to the browser and visible to anyone inspecting the page. Send only what the page needs and mark private model fields with `#[serde(skip)]`. `PasswordHash` and `RememberToken` don't implement `Serialize`, so they can never be exposed in props by accident. -->
모든 prop은 브라우저로 전송되어 페이지를 조사하는 누구나 볼 수 있습니다. 필요한 것만 전송하고 비공개 모델 필드에는 `#[serde(skip)]`를 지정하세요. `PasswordHash`와 `RememberToken`은 `Serialize`를 구현하지 않아 실수로 props에 노출될 수 없습니다.

<a name="deferred-props"></a>
<!-- ### Deferred props -->
### Deferred props

<!-- When a page includes expensive data that shouldn't delay the initial page render, such as a user's posts or dashboard analytics, wrap it in `inertia::defer`. Inertia omits the prop from the first response and fetches it automatically in a background request right after the page mounts: -->
사용자의 게시물이나 대시보드 분석처럼 비용이 큰 데이터가 초기 렌더링을 지연시키지 않아야 하면 `inertia::defer`로 감싸세요. 첫 응답에서 해당 prop을 생략하고 페이지 마운트 직후 백그라운드 요청으로 자동 조회합니다.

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
prop 콜백은 핸들러가 반환된 후에 실행되므로 핸들러의 지역 변수를 빌릴 수 없습니다. `async move`로 소유권이 있는 값을 캡처하고, 핸들러에서도 필요한 값(위의 `user_id` 등)은 복사하거나 복제하세요.

<!-- On the frontend, wrap the deferred content in Inertia's `<Deferred>` component and pass a `fallback` element to display while the prop is loading: -->
프런트엔드에서는 지연된 콘텐츠를 Inertia의 `<Deferred>` 컴포넌트로 감싸고, prop을 로드하는 동안 표시할 `fallback` 요소를 전달하세요:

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
기본적으로 모든 지연 props는 하나의 후속 요청으로 함께 가져옵니다. 느린 props를 별도 병렬 요청으로 가져오려면 `.group(...)`으로 이름 있는 그룹에 배정하세요. `.rescue()`를 연결하면 한 prop의 실패가 같은 요청의 다른 props 로딩을 막지 않게 할 수도 있습니다.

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
페이지 아래쪽에 있는 섹션(예: 댓글이나 관련 항목)은 사용자가 실제로 해당 위치까지 스크롤하지 않으면 로드할 필요가 없는 경우가 있습니다. 서버의 `inertia::optional`와 프런트엔드의 Inertia `<WhenVisible>` 컴포넌트를 함께 사용하세요:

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
`<WhenVisible>`은 `IntersectionObserver`로 요소를 관찰하다 화면에 들어오면 `comments` prop을 자동 요청합니다.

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
픽셀 단위의 `buffer` prop(예: `buffer={500}`)을 전달하면 사용자가 요소까지 완전히 스크롤하기 전에 데이터 로드를 시작할 수 있습니다.

<a name="lazy-deferred-and-other-props"></a>
<!-- ### Lazy and other props -->
### Lazy and other props

<!-- Beyond deferred props, Inertia provides prop helpers that control when each prop is evaluated and how the client updates it during partial reloads (for example, `router.reload({ only: ['posts'] })` when a user changes a filter): -->
지연 prop 외에도 Inertia는 각 prop의 평가 시점과 부분 리로드 중 클라이언트의 prop 업데이트 방식을 제어하는 prop 헬퍼를 제공합니다(예: 사용자가 필터를 변경할 때 `router.reload({ only: ['posts'] })`):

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
| Prop | 동작 |
| --- | --- |
| `inertia::lazy(async \|\| { .. })` | prop이 응답에 포함된 경우에만 평가됩니다. |
| `inertia::optional(..)` | 부분 리로드에서 명시적으로 요청한 경우에만 전송됩니다. |
| `inertia::always(value)` | 모든 응답에 포함되며, 해당 prop을 요청하지 않은 부분 리로드에도 포함됩니다. |
| `inertia::merge(value)` | 클라이언트의 기존 prop 값에 추가되며, "더 보기" 목록에 유용합니다. |
| `inertia::once(..)` | 한 번 평가된 후 클라이언트에 캐시됩니다. `.until(7.days())`을 체이닝하여 일정 시간이 지나면 만료되도록 하거나, `.fresh_if(cond)`를 체이닝하여 조건에 따라 강제로 새로 고칠 수 있습니다. |
| `inertia::scroll_with(async \|\| { .. })` | Inertia의 `<InfiniteScroll>` 컴포넌트용으로 [paginator](pagination.md#infinite-scroll)을 래핑합니다(`inertia::scroll(paginator)`은 이미 가져온 항목을 래핑합니다). |

<!-- You may chain `.when(condition, |prop| ..)` on any prop to apply modifiers conditionally. Any prop callback may return `laravel::Result` and use `?`. Laravel handles callback errors as it does handler errors, so `or_abort` works inside callbacks as well. -->
어떤 prop에든 `.when(condition, |prop| ..)`를 체이닝하여 수정자를 조건부로 적용할 수 있습니다. 모든 prop 콜백은 `laravel::Result`를 반환하고 `?`를 사용할 수 있습니다. Laravel은 콜백 오류를 핸들러 오류와 동일하게 처리하므로 콜백 안에서도 `or_abort`가 작동합니다.

<a name="shared-data"></a>
<!-- ## Shared data -->
## Shared data

<!-- Some data belongs on every page, like the logged-in user shown in your navigation bar. Rather than passing it from every handler, return it from `HandleInertiaRequests::share` so every page receives it alongside its own props. Because `share` is async and returns `laravel::Result`, it may query the database and use `?`. Keep shared data lean, since every Inertia response carries it. -->
탐색 모음에 표시되는 로그인한 사용자처럼 모든 페이지에 필요한 데이터가 있습니다. 각 핸들러에서 전달하는 대신 `HandleInertiaRequests::share`에서 반환하면 모든 페이지가 자체 props와 함께 이 데이터를 받습니다. `share`는 비동기이며 `laravel::Result`를 반환하므로 데이터베이스를 쿼리하고 `?`를 사용할 수 있습니다. 모든 Inertia 응답에 공유 데이터가 포함되므로 공유 데이터는 최소한으로 유지하세요.

<!-- To share the logged-in user, call [`request.user()`](authentication.md#retrieving-the-logged-in-user). Pages receive `null` for guests: -->
로그인한 사용자를 공유하려면 [`request.user()`](authentication.md#retrieving-the-logged-in-user)를 호출하세요. 게스트의 경우 페이지는 `null`를 받습니다:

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
`share`는 모든 요청에서 핸들러보다 먼저 실행됩니다. 공유 prop의 계산 비용이 높거나 핸들러가 이를 수정할 수 있다면(예: 세션에 저장된 장바구니 개수), [`inertia::lazy`](#lazy-deferred-and-other-props)로 감싸서 핸들러가 반환된 후 페이지를 렌더링할 때 Inertia가 이를 평가하도록 하세요. 지연 콜백은 `request`를 빌릴 수 없으므로 요청의 세션 데이터를 공유하는 `Session` 핸들을 복제한 다음 클로저 안으로 이동하세요:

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
`share`가 핸들러 실행 전에 인증 사용자를 읽으므로 로그인이나 로그아웃 후에는 항상 리디렉션해 다음 페이지가 갱신된 사용자를 받게 하세요.

<a name="links-and-prefetching"></a>
<!-- ## Links and prefetching -->
## Links and prefetching

<!-- To navigate between pages without triggering a full browser reload, use Inertia's `<Link>` component in place of standard `<a>` tags: -->
전체 브라우저 리로드 없이 페이지를 이동하려면 Inertia의 `<Link>` 컴포넌트를 일반 `<a>` 태그 대신 사용하세요.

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
링크에서 `GET` 이외의 메서드(예: `POST` 또는 `DELETE`)를 사용할 때는 `as="button"`를 전달하여 Inertia가 앵커 태그 대신 `<button>` 요소를 렌더링하도록 하세요.

<a name="prefetching"></a>
<!-- ### Prefetching -->
### Prefetching

<!-- To make navigation feel instantaneous, add the `prefetch` prop to any `<Link>`. By default, Inertia prefetches the destination page's data when the user hovers over the link for more than 75 milliseconds and caches the response briefly so clicking the link renders immediately: -->
즉시 이동하는 느낌을 주려면 `<Link>`에 `prefetch`를 추가하세요. 기본적으로 포인터를 75밀리초 넘게 올리면 대상 페이지 데이터를 미리 가져와 잠시 캐시하므로 클릭 즉시 렌더링됩니다.

```tsx
import { Link } from "@inertiajs/react";

<Link href="/dashboard" prefetch>
    Dashboard
</Link>
```

<!-- To prefetch a page as soon as the link mounts rather than waiting for hover, pass `prefetch="mount"`. You may also customize how long the prefetched response is cached with `cacheFor`: -->
호버를 기다리지 않고 마운트 즉시 가져오려면 `prefetch="mount"`를 전달하세요. `cacheFor`로 캐시 시간도 지정할 수 있습니다.

```tsx
<Link href="/dashboard" prefetch="mount" cacheFor="1m">
    Dashboard
</Link>
```

<!-- Because a user might hover over a link without clicking it, you can check [`request.prefetch()`](requests.md#content-negotiation) in your Rust handler to skip side effects such as incrementing a page view counter. -->
포인터만 올리고 클릭하지 않을 수도 있으므로 Rust 핸들러에서 [`request.prefetch()`](requests.md#content-negotiation)을 확인해 조회 수 증가 같은 부수 효과를 건너뛸 수 있습니다.

<a name="forms"></a>
<!-- ## Forms -->
## Forms

<!-- Inertia's `<Form>` component and `useForm` hook submit standard HTTP requests to your Laravel handlers without triggering a full browser reload. Your handler validates the input, saves the data, and returns a redirect, and Inertia updates the page (or displays validation errors) automatically. -->
Inertia의 `<Form>`과 `useForm`은 브라우저 전체 리로드 없이 표준 HTTP 요청을 핸들러에 보냅니다. 핸들러가 입력 유효성을 검증하고 저장 후 리디렉션하면 Inertia가 자동으로 페이지를 갱신하거나 오류를 표시합니다.

<!-- For most forms, Inertia's `<Form>` component works like a standard HTML `<form>` while exposing `errors`, `processing`, and other state through a render prop: -->
대부분의 폼에서 `<Form>`은 HTML `<form>`처럼 작동하면서 render prop으로 `errors`, `processing` 등의 상태를 제공합니다.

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
폼 상태를 프로그래밍 방식으로 제어해야 할 때(필드를 동적으로 수정하거나 제출 후 값을 초기화하는 경우)는 대신 `useForm` 훅을 사용하세요:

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
서버 핸들러는 `Valid<T>`로 제출 값을 유효성 검증하고 레코드를 저장한 뒤 리디렉션합니다.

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
유효성 검증에 실패하면 Laravel은 자동으로 이전 페이지로 돌려보내고 `errors`를 채웁니다. `<Form>`과 `useForm`은 입력을 유지하면서 각 필드 오류를 즉시 표시합니다.

<!--
> [!NOTE]
> To learn more about file uploads, resetting fields, dirty state, and other client-side form options, check out the [Inertia forms documentation](https://laravel.com/inertia/docs/forms).
-->
> [!NOTE]
> 파일 업로드, 필드 초기화, 변경 상태 및 기타 클라이언트 측 폼 옵션에 대해 자세히 알아보려면 [Inertia forms documentation](https://laravel.com/inertia/docs/forms)을 확인하세요.

<a name="validation-errors"></a>
<!-- ### Validation errors -->
### Validation errors

<!-- Validate form submissions using [typed validation](validation.md) with `Valid<T>` or `request.validate::<T>().await?`. When validation fails, Laravel redirects back automatically and populates the page's `errors` prop so Inertia's form helpers display each field's error. -->
[typed validation](validation.md)를 `Valid<T>` 또는 `request.validate::<T>().await?`와 함께 사용하여 폼 제출의 유효성을 검사하세요. 유효성 검사에 실패하면 Laravel은 자동으로 이전 페이지로 리디렉션하고 페이지의 `errors` prop을 채워 Inertia의 폼 헬퍼가 각 필드의 오류를 표시하도록 합니다.

<!-- If your handler detects an error that validation rules didn't catch, like a name that is already taken, return it with `invalid!`, which redirects back and populates the `errors` prop automatically: -->
핸들러에서 이미 사용 중인 이름처럼 유효성 검사 규칙이 잡아내지 못한 오류를 감지하면 `invalid!`로 반환하세요. 그러면 자동으로 이전 페이지로 리디렉션하고 `errors` prop을 채웁니다:

```rust
use laravel::validation::invalid;

invalid!(name => "This name is already in use.");
```

<a name="flash-data"></a>
<!-- ### Flash data -->
### Flash data

<!-- After saving a form, you'll often want to show a toast or confirmation banner on the next page. Call `inertia::flash`, which works like [session flash data](session.md#flash-data) but delivers the value in the page's `flash` field rather than its props, so the message doesn't reappear when the user navigates with their browser's back button: -->
저장 후 다음 페이지에 토스트나 확인 배너를 표시하려면 `inertia::flash`를 호출하세요. [session flash data](session.md#flash-data)처럼 작동하지만 props 대신 페이지의 `flash` 필드로 전달하므로 뒤로 가기로 이동할 때 메시지가 다시 나타나지 않습니다.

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
JSON으로 직렬화할 수 있는 어떤 타입이든 flash 값으로 사용할 수 있습니다. 직접 렌더링하는 페이지에 넣으려면 `inertia::render`에 `flash`를 연결하세요.

```rust
inertia::render("Users/Index", props! { users }).flash("toast", "Welcome back!")
```

<!-- If you'd like to flash a message and redirect in a single chain, take `Inertia` as a handler argument: -->
한 체인으로 메시지를 flash에 넣고 리디렉션하려면 핸들러 인수로 `Inertia`를 받으세요.

```rust
use laravel::inertia::{HttpResponse, Inertia};

pub async fn update(inertia: Inertia) -> HttpResponse {
    // Update the user...

    inertia.flash("toast", "User updated!").back()
}
```

<!-- In your React layout, read flashed values from `usePage().flash`. Inertia types flash values as `unknown` by default, so check that `toast` is a string before rendering it: -->
React 레이아웃에서는 `usePage().flash`로 읽습니다. 기본 타입이 `unknown`이므로 렌더링 전에 `toast`가 문자열인지 확인하세요.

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
평소처럼 [`Redirect`](responses.md#redirects)를 사용하여 Inertia 핸들러에서 리디렉션하세요. `PUT`, `PATCH` 또는 `DELETE` 요청 후에는 Laravel이 `302` 리디렉션을 `303`으로 자동 변환하여 브라우저가 `GET` 요청으로 리디렉션을 따르도록 합니다.

<!-- Because an Inertia XHR visit can't follow a redirect to another domain, return `inertia::location` when redirecting to an external URL (like a Stripe checkout page) or when you want to force a full page reload: -->
Inertia XHR 방문은 다른 도메인으로의 리디렉션을 따를 수 없으므로, 외부 URL(예: Stripe 결제 페이지)로 리디렉션하거나 전체 페이지를 강제로 다시 로드하려면 `inertia::location`를 반환하세요:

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
WebSocket 설정 없이 일정 주기로 최신 상태를 유지하려면 `usePoll`을 사용하세요. 밀리초 단위 주기를 전달하면 해당 일정에 따라 자동으로 리로드하고 컴포넌트가 언마운트되면 폴링을 중지합니다.

```tsx
import { usePoll } from "@inertiajs/react";

export default function Dashboard({ stats }: { stats: Stats }) {
    usePoll(5000);

    return <div>Active users: {stats.activeUsers}</div>;
}
```

<!-- To refresh only specific props on each poll, pass partial reload options as the second argument. You may also destructure `start` and `stop` to control polling manually: -->
매번 특정 props만 갱신하려면 두 번째 인수에 부분 리로드 옵션을 전달하세요. `start`와 `stop`을 구조 분해해 수동으로 제어할 수도 있습니다.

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
주문 상태나 읽지 않은 알림 수처럼 사용자가 보는 동안 변하는 값이 있습니다. live prop은 일치하는 [broadcast event](broadcasting.md)를 받으면 자동 갱신됩니다. 기본적으로 클라이언트가 해당 prop의 부분 리로드를 요청해 핸들러에서 최신 값을 받습니다.

<!-- To make a prop live, pass `inertia::on(&event)` to its `live` method. The prop listens on every channel that the event broadcasts on: -->
prop을 live로 만들려면 `live` 메서드에 `inertia::on(&event)`를 전달하세요. 이벤트가 브로드캐스트하는 모든 채널을 수신합니다.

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
`inertia::on`은 이벤트의 채널명과 이름만 검사하며 이벤트를 발송하지 않습니다. 여러 이벤트에 반응하려면 각각 `.live(...)`를 호출하세요. live prop은 `defer`, `optional`, `once`, `always`일 수도 있지만 `merge` prop은 live가 될 수 없습니다.

<a name="set-up-the-client"></a>
<!-- ### Set up the client -->
### Set up the client

<!-- Live props require Inertia's frontend client `3.11` or later and a transport passed to the `live` option of `createInertiaApp`. When using Reverb with React, [install and configure Echo](broadcasting.md#installing-echo), then pass the `echo()` transport in `resources/js/app.tsx`: -->
live props에는 Inertia 프런트엔드 클라이언트 `3.11` 이상과 `createInertiaApp`의 `live` 옵션으로 전달한 전송 계층이 필요합니다. React에서 Reverb를 쓰려면 Echo를 설치하고 설정한 뒤([install and configure Echo](broadcasting.md#installing-echo)) `resources/js/app.tsx`에 `echo()` 전송 계층을 전달하세요.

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
Inertia는 페이지 이동에 따라 자동으로 구독하고 해제합니다. 비공개·presence 채널은 인가가 필요하며 자세한 내용은 [authorizing subscriptions](broadcasting.md#authorizing-subscriptions)를 참고하세요.

<!-- To test live props locally, configure [broadcasting](broadcasting.md#configuration) to use Reverb and run `laravel reverb:start` alongside your application and queue worker. To learn more about running the local server, check out the [WebSockets guide](websockets.md). -->
로컬 테스트에서는 [broadcasting](broadcasting.md#configuration)에 Reverb를 설정하고 애플리케이션 및 큐 워커와 함께 `laravel reverb:start`를 실행하세요. 로컬 서버 실행은 [WebSockets guide](websockets.md)를 참고하세요.

<a name="listen-on-one-channel"></a>
<!-- ### Listen on one channel -->
### Listen on one channel

<!-- By default, a live prop listens on every channel its event broadcasts on. If `OrderUpdated` broadcasts on both `orders.42` and `orders`, the prop would refresh whenever any order changes. To listen on a single specific channel, or to subscribe without constructing an event value, use `inertia::on_channel`: -->
기본적으로 live prop은 이벤트가 발행되는 모든 채널을 수신합니다. `OrderUpdated`가 `orders.42`와 `orders`에 발행되면 어떤 주문이 변해도 갱신됩니다. 특정 채널만 수신하거나 이벤트 값을 만들지 않고 구독하려면 `inertia::on_channel`을 사용하세요.

```rust
use laravel::broadcast::Channel;

orders => inertia::defer(async || Order::all().await)
    .live(inertia::on_channel::<OrderUpdated>(Channel::private("orders")?)),
```

<!-- `on_channel` uses the event name generated by `#[derive(Event)]`. If your event overrides `broadcast_as` manually, use `inertia::on` with an event instance instead. -->
`on_channel`은 `#[derive(Event)]`가 생성한 이름을 사용합니다. `broadcast_as`를 직접 재정의했다면 이벤트 인스턴스와 함께 `inertia::on`을 사용하세요.

<a name="throttle-refreshes"></a>
<!-- ### Throttle refreshes -->
### Throttle refreshes

<!-- By default, Inertia's client refreshes each live prop at most once per second. To change that interval for a specific prop, chain `.throttle(...)` with a duration. Events received during the interval are coalesced into a single refresh: -->
기본적으로 클라이언트는 각 live prop을 초당 한 번까지 갱신합니다. 특정 prop의 간격은 기간과 함께 `.throttle(...)`을 연결해 변경하세요. 간격 안에 받은 이벤트는 하나의 갱신으로 합칩니다.

```rust
orders => inertia::defer(async || Order::all().await)
    .live(inertia::on_channel::<OrderUpdated>(Channel::private("orders")?))
    .throttle(5.seconds()),
```

<a name="broadcast-new-values"></a>
<!-- ### Broadcast new values -->
### Broadcast new values

<!-- By default, every open tab listening for an event sends a partial reload request back to your server, which can create a spike of traffic if a dashboard is open in thousands of browsers at once. To push updated prop values directly inside the broadcast payload instead, implement `broadcast_props` in a [custom `Broadcast` implementation](broadcasting.md#custom-broadcasts), keyed by prop name: -->
기본적으로 열린 모든 탭이 이벤트를 받으면 서버에 부분 리로드 요청을 보내므로 수천 개 브라우저에서 대시보드를 열면 트래픽이 급증할 수 있습니다. 갱신한 값을 브로드캐스트 페이로드에 직접 넣으려면 [custom `Broadcast` implementation](broadcasting.md#custom-broadcasts)의 `broadcast_props`에서 prop 이름을 키로 사용하세요.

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
Inertia 클라이언트는 추가 HTTP 요청 없이 브라우저에서 해당 props를 직접 갱신합니다.

<!-- Inertia's client sends the page's socket ID on every request, so dispatching the event with `broadcast::event(event).to_others()` skips refreshing the tab that triggered the change. To learn more about broadcast dispatch options, check out the broadcasting guide's section on [dispatch options](broadcasting.md#dispatch-options). -->
클라이언트가 매 요청에 페이지의 소켓 ID를 보내므로 `broadcast::event(event).to_others()`로 발행하면 변경을 일으킨 탭의 갱신을 건너뜁니다. 발송 옵션은 [dispatch options](broadcasting.md#dispatch-options)를 참고하세요.

<!--
> [!WARNING]
> Every subscriber on a channel receives the exact same broadcast payload. Only broadcast prop values that every subscriber is allowed to see, and let per-user data refresh via a normal partial reload.
-->
> [!WARNING]
> 채널의 모든 구독자는 정확히 동일한 브로드캐스트 페이로드를 받습니다. 모든 구독자에게 열람이 허용된 prop 값만 브로드캐스트하고, 사용자별 데이터는 일반적인 부분 다시 로드를 통해 새로 고치도록 하세요.

<a name="error-pages"></a>
<!-- ## Error pages -->
## Error pages

<!-- When an error occurs or a visitor requests a missing URL, you usually want the error page to match your application's layout. Return a component name from `HandleInertiaRequests::error_page` to render errors with that Inertia component: -->
오류가 발생하거나 없는 URL을 요청했을 때도 애플리케이션과 같은 레이아웃을 사용하려면 `HandleInertiaRequests::error_page`에서 컴포넌트 이름을 반환해 해당 Inertia 컴포넌트로 렌더링하세요.

```rust
use laravel::inertia;

impl inertia::Middleware for HandleInertiaRequests {
    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
```

<!-- Your `Error` component receives an `error` prop holding the error's `status` and `message` (matching the message shown on built-in [error pages](errors.md#error-pages)) along with your shared props. Treat shared props as optional inside `Error`, because any shared prop that fails to resolve is omitted from the error page. API requests that want JSON still receive JSON, and server failures in [debug mode](errors.md#debug-mode) still display the debug page. -->
`Error` 컴포넌트는 공유 props와 함께 오류의 `status`와 `message`를 담은 `error` prop을 받습니다. 메시지는 기본 [error pages](errors.md#error-pages)와 같습니다. 해결에 실패한 공유 prop은 생략되므로 `Error` 안에서는 선택적 값으로 취급하세요. JSON을 원하는 API 요청은 여전히 JSON을 받고 [debug mode](errors.md#debug-mode)의 서버 오류는 디버그 페이지를 표시합니다.

<!-- On routes that run `HandleInertiaRequests`, this component replaces HTML [error views](errors.md#error-pages). Because an unmatched URL doesn't run route middleware, new applications end `src/routes/web.rs` with `route.fallback(async || laravel::abort(404))` so `404` pages render through your Inertia `Error` component as well. -->
`HandleInertiaRequests`를 실행하는 라우트에서는 이 컴포넌트가 HTML [error views](errors.md#error-pages)를 대체합니다. 일치하지 않는 URL에는 라우트 미들웨어가 실행되지 않으므로 새 애플리케이션은 `src/routes/web.rs` 끝에 `route.fallback(async || laravel::abort(404))`를 두어 `404`도 Inertia `Error`로 렌더링합니다.

<a name="rendering-an-error-as-a-page"></a>
<!-- ### Rendering an error as a page -->
### Rendering an error as a page

<!-- To render a specific error type with a dedicated Inertia page (a declined-card page with a link to update billing details, for example), register an error [renderer](errors.md#rendering-errors) in `src/app.rs` and render the page through `request.inertia()`: -->
특정 오류 유형을 전용 Inertia 페이지(예: 결제 정보를 업데이트하는 링크가 있는 카드 결제 거절 페이지)로 렌더링하려면 `src/app.rs`에 오류 [renderer](errors.md#rendering-errors)를 등록하고 `request.inertia()`를 통해 페이지를 렌더링하세요:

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
`HandleInertiaRequests`를 실행하지 않는 라우트에서 `request.inertia()`는 `None`을 반환하므로 `?`는 기본 Laravel 오류 렌더링으로 돌아갑니다.

<a name="expired-pages"></a>
<!-- ### Expired pages -->
### Expired pages

<!-- A request that fails [CSRF protection](csrf.md#how-laravel-protects-your-application) receives a `403` `TokenMismatch` error. Modern browsers on HTTPS pass origin verification, but on plain HTTP or older browsers a user whose session expired while a form was open hits a token mismatch. Because CSRF protection runs before `HandleInertiaRequests`, Laravel renders the built-in `403` page and Inertia's client displays it in a modal over the form. -->
[CSRF protection](csrf.md#how-laravel-protects-your-application)에 실패한 요청에는 `403` `TokenMismatch` 오류가 반환됩니다. HTTPS를 사용하는 최신 브라우저는 출처 검증을 통과하지만, 일반 HTTP나 오래된 브라우저에서는 폼을 열어 둔 상태에서 세션이 만료된 사용자가 토큰 불일치를 겪습니다. CSRF 보호가 `HandleInertiaRequests`보다 먼저 실행되므로 Laravel은 내장 `403` 페이지를 렌더링하고 Inertia 클라이언트는 이를 폼 위에 모달로 표시합니다.

<!-- For a smoother experience, redirect the user back to their form with a notice by registering a [renderer](errors.md#rendering-errors) for `TokenMismatch` in `src/app.rs`: -->
더 원활한 사용 환경을 위해 `src/app.rs`에서 `TokenMismatch`에 대한 [renderer](errors.md#rendering-errors)를 등록하여 사용자를 안내 메시지와 함께 해당 폼으로 리다이렉트합니다:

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
이 렌더러의 세 부분을 모두 유지합니다:

<!--
- Matching `TokenMismatch` targets CSRF token failures only, so other `403` responses, such as authorization denials, still render as usual.
- Checking `X-Inertia` limits the redirect to Inertia visits so JSON clients still receive a `403` JSON response and cross-site form submissions still receive an error page.
- Returning `303` instructs the browser to follow the redirect with a `GET` request. Because `HandleInertiaRequests` hasn't run yet, Laravel hasn't converted `302` to `303` for `PUT`, `PATCH`, or `DELETE` requests, and a `302` would repeat the original request method.
-->
- `TokenMismatch`에 일치시키면 CSRF 토큰 실패만 대상으로 하므로 인가 거부와 같은 다른 `403` 응답은 평소처럼 렌더링됩니다.
- `X-Inertia`를 확인하면 리다이렉트가 Inertia 방문으로 제한되므로 JSON 클라이언트는 여전히 `403` JSON 응답을 받고, 크로스 사이트 폼 제출에는 여전히 오류 페이지가 반환됩니다.
- `303`을 반환하면 브라우저에 `GET` 요청으로 리다이렉트를 따르도록 지시합니다. `HandleInertiaRequests`이 아직 실행되지 않았으므로 Laravel은 `PUT`, `PATCH` 또는 `DELETE` 요청에 대해 `302`를 `303`으로 변환하지 않은 상태이며, `302`는 원래 요청 메서드를 반복하게 됩니다.

<!-- Because `HandleInertiaRequests` hasn't run yet, use `Redirect::with` to store the notice as [session flash data](session.md#flash-data). To display the notice, read `status` from the session in `HandleInertiaRequests::share`. The destination page receives the notice as `props.status`, not in its `flash` field: -->
`HandleInertiaRequests`이 아직 실행되지 않았으므로 `Redirect::with`을 사용하여 안내 메시지를 [session flash data](session.md#flash-data)로 저장합니다. 안내 메시지를 표시하려면 `HandleInertiaRequests::share`에서 세션의 `status`를 읽습니다. 대상 페이지는 안내 메시지를 `flash` 필드가 아닌 `props.status`로 받습니다:

```rust
async fn share(&self, request: &Request) -> laravel::Result<Props> {
    Ok(props! {
        status => request.session()?.get::<String>("status"),
    })
}
```

<!-- If you'd rather handle expired forms on the frontend without redirecting away from unsaved input, listen for Inertia's `httpException` event in `resources/js/app.tsx` and check the `X-CSRF-Error` header that Laravel sends on token mismatches: -->
저장되지 않은 입력을 벗어나도록 리다이렉트하지 않고 프런트엔드에서 만료된 폼을 처리하려면 `resources/js/app.tsx`에서 Inertia의 `httpException` 이벤트를 수신하고 Laravel이 토큰 불일치 시 전송하는 `X-CSRF-Error` 헤더를 확인합니다:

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
Inertia는 브라우저 history 상태에 props를 캐시해 뒤로 가기로 서버 요청 없이 즉시 복원합니다. 하지만 로그아웃 후에도 뒤로 가기를 누르면 세션의 비공개 페이지가 보일 수 있습니다. 이를 막으려면 `HandleInertiaRequests::configure`에서 history 암호화를 활성화하세요.

```rust
use laravel::inertia;

impl inertia::Middleware for HandleInertiaRequests {
    fn configure(&self, config: inertia::Config) -> inertia::Config {
        config.encrypt_history(true)
    }
}
```

<!-- Then call `inertia::clear_history()?` when the user [logs out](authentication.md#logging-out). Inertia discards its encryption key so the browser's back button can no longer decrypt previously visited pages. -->
사용자가 로그아웃할 때([logs out](authentication.md#logging-out)) `inertia::clear_history()?`를 호출하세요. 암호화 키를 폐기해 이전 페이지를 더는 복호화할 수 없게 합니다.

<!-- If you only want to encrypt specific pages, leave `configure` unchanged and chain `.encrypt_history(true)` onto `inertia::render`: -->
특정 페이지만 암호화하려면 `configure`를 유지하고 `inertia::render`에 `.encrypt_history(true)`를 연결하세요.

```rust
inertia::render("Billing/Invoices", props! { invoices }).encrypt_history(true)
```

<!-- History encryption relies on the browser's Web Crypto API, which is available only over HTTPS and on `localhost`. -->
history 암호화는 HTTPS와 `localhost`에서만 제공되는 브라우저 Web Crypto API를 사용합니다.

<a name="asset-versioning"></a>
<!-- ## Asset versioning -->
## Asset versioning

<!-- When you deploy new frontend assets, users with your application already open are still running older JavaScript. Inertia detects a version mismatch on their next visit and performs a full page reload so they pick up the new assets automatically. -->
새 프런트엔드 자산을 배포해도 이미 앱을 연 사용자는 이전 JavaScript를 실행합니다. Inertia는 다음 방문에서 버전 불일치를 감지하고 전체 페이지를 리로드해 새 자산을 자동 적용합니다.

<!-- By default, Laravel computes the asset version by hashing your Vite build manifest. If you'd like to supply your own asset version, override `version` on `HandleInertiaRequests`: -->
Laravel은 기본적으로 Vite 빌드 매니페스트의 해시로 자산 버전을 계산합니다. 직접 지정하려면 `HandleInertiaRequests`의 `version`을 재정의하세요.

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
서버 사이드 렌더링이 없으면 초기 로딩 시 JavaScript 번들을 다운로드하고 실행할 때까지 루트 컨테이너가 비어 있습니다. SSR은 초기 HTML을 서버에서 렌더링해 브라우저와 검색 엔진이 완전한 마크업을 즉시 받게 합니다.

<!-- SSR is disabled by default. Enable it in `.env`: -->
SSR은 기본적으로 꺼져 있습니다. `.env`에서 활성화하세요.

```ini
INERTIA_SSR=true
```

<!-- During local development, Vite renders your pages on demand. In production, build the SSR bundle with `npm run build:ssr` and run the SSR server alongside your Laravel binary with `node bootstrap/ssr/app.js`. Make sure the bundle exists before starting your application, because outside debug mode Laravel checks for it only once on startup. -->
로컬 개발에서는 Vite가 필요할 때 페이지를 렌더링합니다. 프로덕션에서는 `npm run build:ssr`로 번들을 만들고 Laravel 바이너리와 함께 `node bootstrap/ssr/app.js`로 SSR 서버를 실행하세요. 디버그 모드 밖에서는 시작 시 한 번만 번들을 확인하므로 시작 전에 파일이 있어야 합니다.

<!-- If the SSR server is unreachable or a page fails to render, Laravel falls back to normal client-side rendering automatically. -->
SSR 서버에 접근할 수 없거나 렌더링에 실패하면 일반 클라이언트 렌더링으로 자동 전환합니다.

<!--
> [!NOTE]
> If you deploy to [Laravel Cloud](https://laravel.com/cloud), Cloud can build and run your Inertia SSR server for you automatically with no extra server management.
-->
> [!NOTE]
> [Laravel Cloud](https://laravel.com/cloud)에 배포하면 Cloud가 추가 서버 관리 없이 Inertia SSR 서버를 자동으로 빌드하고 실행할 수 있습니다.

<a name="inspecting-requests-with-devtools"></a>
<!-- ## Inspecting requests with DevTools -->
## Inspecting requests with DevTools

<!-- Use the [Inertia DevTools extension](https://laravel.com/inertia/docs/devtools) to inspect the props, status, and matched route for a visit. To start recording, set `INERTIA_DEVTOOLS_ENABLED=true` in `.env` and restart the application. Open the app on `localhost` or `127.0.0.1`, then select the **Inertia** tab in your browser's developer tools. -->
[Inertia DevTools extension](https://laravel.com/inertia/docs/devtools)을 사용하여 방문의 props, 상태 및 일치하는 라우트를 확인합니다. 기록을 시작하려면 `.env`에서 `INERTIA_DEVTOOLS_ENABLED=true`를 설정하고 애플리케이션을 다시 시작합니다. `localhost` 또는 `127.0.0.1`에서 애플리케이션을 연 다음 브라우저 개발자 도구에서 **Inertia** 탭을 선택합니다.

<!-- Laravel records only when `APP_ENV=local` and the browser connects over loopback. It keeps recent entries in memory and does not record request bodies or credential headers. For client-side details such as visit grouping, run the Vite development server. -->
Laravel은 `APP_ENV=local`이고 브라우저가 루프백을 통해 연결된 경우에만 기록합니다. 최근 항목은 메모리에 보관하며 요청 본문이나 인증 정보 헤더는 기록하지 않습니다. 방문 그룹화와 같은 클라이언트 측 세부 정보를 확인하려면 Vite 개발 서버를 실행합니다.

<!-- If you reach your local application through another host, such as a tunnel or a remote development environment, list that host in `INERTIA_DEVTOOLS_HOSTS`, separated by commas. A name such as `*.example.com` matches every subdomain of `example.com`. Laravel then records requests to those hosts from any address when `APP_ENV=local`: -->
터널이나 원격 개발 환경 등 다른 호스트를 통해 로컬 애플리케이션에 접속하는 경우 `INERTIA_DEVTOOLS_HOSTS`에 해당 호스트를 쉼표로 구분하여 나열합니다. `*.example.com`과 같은 이름은 `example.com`의 모든 서브도메인과 일치합니다. 그러면 Laravel은 `APP_ENV=local`일 때 모든 주소에서 해당 호스트로 보내는 요청을 기록합니다:

```ini
INERTIA_DEVTOOLS_HOSTS=*.ngrok.app
```

<a name="testing-pages"></a>
<!-- ## Testing pages -->
## Testing pages

<!-- In your [HTTP tests](testing.md), call `assert_inertia()` on a test response to assert against the rendered page component and props: -->
[HTTP tests](testing.md)에서 응답의 `assert_inertia()`를 호출해 렌더링된 컴포넌트와 props를 검증하세요.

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
prop 경로는 `user.name` 또는 `users.0.name`처럼 "점" 표기법을 지원합니다. `component(...)`를 호출하면 일치하는 페이지 파일이 `resources/js/pages`에 있는지도 확인하므로, 컴포넌트 이름의 철자가 틀리면 테스트가 실패합니다.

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
| 검증 메서드 | 검증 내용 |
| --- | --- |
| `component(name)`, `url(url)`, `version(version)` | 페이지의 컴포넌트, URL 또는 에셋 버전. |
| `has(path)`, `missing(path)` | prop이 존재하거나 존재하지 않는지 확인합니다. |
| `has_any(&[..])` | 나열된 props 중 하나 이상이 존재하는지 확인합니다. |
| `equals(path, value)` | prop의 값(객체는 키 순서와 관계없이 일치). |
| `satisfies(path, \|value: T\| ..)` | prop이 `T`로 역직렬화되고 클로저를 만족하는지 확인합니다(예: `\|views: u64\| views > 10`). |
| `contains(path, item)` | 목록 항목 또는 객체 값이 `item`와 완전히 일치하는지 확인합니다. 부분적으로 확인하려면 `satisfies`를 사용하세요. |
| `has_count(path, count)`, `has_count_in(path, 1..=3)` | 리스트 또는 객체 prop에 포함된 항목 수. |
| `deferred(group, &[..])` | 그룹에서 지연된 props. |
| `flash(path, value)`, `has_flash(path)`, `missing_flash(path)` | 페이지의 플래시 데이터. |
| `scope(path, ..)`, `first(path, ..)`, `each(path, ..)` | 아래 [Scoping assertions](#scoping-assertions)에서 보여 주는 것처럼 중첩된 객체 또는 목록 항목 내부의 props. |

<a name="scoping-assertions"></a>
<!-- ### Scoping assertions -->
### Scoping assertions

<!-- To assert on a nested object, scope into it with `scope`. Paths inside the closure are relative to the scoped prop. Use `first` to scope into the first item of a list, and `each` to assert on every item in a list: -->
중첩 객체는 `scope`로 범위를 좁혀 검증하세요. 클로저 안의 경로는 해당 prop 기준 상대 경로입니다. 목록 첫 항목은 `first`, 모든 항목은 `each`를 사용하세요.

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
범위 내 객체의 prop 중 검증하지 않은 것이 있으면 클로저가 실패해 예상하지 못한 props를 발견합니다. 나머지 props를 각각 검사하지 않고 허용하려면 끝에 `etc()`를 호출하세요.

<a name="testing-partial-reloads"></a>
<!-- ### Testing partial reloads -->
### Testing partial reloads

<!-- To test how a page behaves during a [partial reload](#lazy-deferred-and-other-props), reload the asserted page directly. `reload_only` requests only the specified props (matching `router.reload({ only: [..] })`), `reload_except` requests every prop except the listed ones, and `reload` reloads the entire page. Each reload reuses the original request's headers, cookies, and authenticated user: -->
[partial reload](#lazy-deferred-and-other-props) 동작을 검사하려면 검증한 페이지를 직접 다시 불러오세요. `reload_only`는 지정 props만 요청하며 `router.reload({ only: [..] })`와 같습니다. `reload_except`는 나열한 것을 제외하고, `reload`는 전체를 다시 불러옵니다. 각 리로드는 원래 요청의 헤더, 쿠키, 인증 사용자를 재사용합니다.

```rust
let page = app.get("/posts/1").await.assert_inertia();

page.missing("reviews");

page.reload_only(&["reviews"]).await.has_count("reviews", 3);

page.reload_except(&["reviews"]).await.has("post").missing("reviews");
```

<!-- To simulate the browser fetching [deferred props](#deferred-props) after the initial render, call `load_deferred_props`, or call `load_deferred_groups` to load only specific deferred groups: -->
첫 렌더링 후 브라우저가 [deferred props](#deferred-props)를 가져오는 것을 모의하려면 `load_deferred_props`를 호출하세요. 특정 그룹만 가져오려면 `load_deferred_groups`를 사용하세요.

```rust
let page = app.get("/dashboard").await.assert_inertia();

page.missing("stats").deferred("default", &["stats"]);

page.load_deferred_props().await.has("stats.visits");

page.load_deferred_groups(&["sidebar"]).await.has("teams");
```
