<!-- # Views -->
# Views

- [Introduction](#introduction)
- [Creating and rendering views](#creating-and-rendering-views)
    - [Nested view directories](#nested-view-directories)
    - [Determining if a view exists](#determining-if-a-view-exists)
    - [Rendering a view to a string](#rendering-a-view-to-a-string)
- [Passing data to views](#passing-data-to-views)
    - [Sharing data with all views](#sharing-data-with-all-views)
    - [Passing markup](#passing-markup)
    - [Passing MiniJinja values](#passing-minijinja-values)
- [Rendering fragments](#rendering-fragments)
- [Reloading and deploying views](#reloading-views)
- [Views from packages](#views-from-packages)
- [Other template engines](#other-template-engines)
- [Testing views](#testing-views)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Returning entire HTML documents as strings from your route handlers isn't practical. Views separate your HTML into dedicated files under `resources/views`, leaving your handlers focused on loading the data a page needs. -->
라우트 핸들러에서 HTML 문서 전체를 문자열로 반환하는 방식은 실용적이지 않습니다. 뷰는 HTML을 `resources/views` 아래의 전용 파일로 분리해 핸들러가 페이지에 필요한 데이터를 불러오는 데 집중하도록 합니다.

<!-- Laravel's views are [templates](templates.md) written in [Jinja](https://jinja.palletsprojects.com) syntax, and every value they render is HTML-escaped automatically. For example, a simple greeting view in `resources/views/greeting.html` looks like this: -->
Laravel의 뷰는 [Jinja](https://jinja.palletsprojects.com) 문법으로 작성한 [templates](templates.md)이며, 출력하는 모든 값은 자동으로 HTML 이스케이프됩니다. 예를 들어 `resources/views/greeting.html`의 간단한 인사말 뷰는 다음과 같습니다.

```html
<!-- resources/views/greeting.html -->

<html>
    <body>
        <h1>Hello, {{ name }}</h1>
    </body>
</html>
```

<!-- New Laravel applications build most of their UI with [Inertia](inertia.md) and React, which is the best fit for interactive web applications. Views are still useful whenever you want server-rendered HTML pages (including with tools like [HTMX](https://htmx.org)), as well as for Inertia's [root view](inertia.md#the-root-view) and HTML [emails](mail.md). -->
새 Laravel 애플리케이션은 대부분의 UI를 [Inertia](inertia.md) 및 React로 구축하며, 이는 대화형 웹 애플리케이션에 가장 적합합니다. 뷰는 서버에서 렌더링한 HTML 페이지가 필요할 때([HTMX](https://htmx.org) 같은 도구를 사용하는 경우 포함)뿐만 아니라 Inertia의 [root view](inertia.md#the-root-view) 및 HTML [emails](mail.md)에도 여전히 유용합니다.

<!--
> [!NOTE]
> Looking for details on template syntax like loops, layouts, filters, and components? Check out the [templates guide](templates.md).
-->
> [!NOTE]
> 반복문, 레이아웃, 필터, 컴포넌트 같은 템플릿 문법에 대한 자세한 내용을 찾고 계신가요? [templates guide](templates.md)를 확인하세요.

<a name="creating-and-rendering-views"></a>
<!-- ## Creating and rendering views -->
## Creating and rendering views

<!-- To create a view, place a file with the `.html` extension in `resources/views`, then return it from a handler with the `view` function: -->
뷰를 만들려면 `resources/views`에 확장자가 `.html`인 파일을 배치한 다음, 핸들러에서 `view` 함수로 반환합니다.

```rust
use laravel::prelude::*;
use laravel::view::View;

pub async fn show() -> View {
    view("greeting", data! { name => "James" })
}
```

<!-- The first argument is the view's name (its path inside `resources/views` without the `.html` extension), and the second argument is the data to pass to the template. For a view that needs no data, pass `()`: `view("about", ())`. -->
첫 번째 인수는 뷰의 이름(`resources/views` 내의 경로에서 `.html` 확장자를 제외한 것)이고, 두 번째 인수는 템플릿에 전달할 데이터입니다. 데이터가 필요 없는 뷰에는 `()`를 전달하세요: `view("about", ())`.

<!-- If a view doesn't exist or references a variable that wasn't passed to it, Laravel responds with a `500` error. In [debug mode](errors.md#debug-mode), the error page points directly to the template's file and line. -->
뷰가 존재하지 않거나 전달받지 않은 변수를 참조하면 Laravel은 `500` 오류로 응답합니다. [debug mode](errors.md#debug-mode)에서는 오류 페이지가 템플릿의 파일과 줄을 직접 가리킵니다.

<!-- For a static page that needs no handler logic or data of its own, register it directly with [`route.view("/about", "about")`](routing.md#view-and-inertia-routes). -->
핸들러 로직이나 별도의 데이터가 필요 없는 정적 페이지는 [`route.view("/about", "about")`](routing.md#view-and-inertia-routes)로 바로 등록할 수 있습니다.

<a name="nested-view-directories"></a>
<!-- ### Nested view directories -->
### Nested view directories

<!-- Views may be organized into subdirectories under `resources/views`. Use "dot" notation to reference nested views, so `resources/views/admin/profile.html` is rendered as `admin.profile`: -->
뷰를 `resources/views` 아래의 하위 디렉터리로 구성할 수 있습니다. 중첩된 뷰를 참조할 때는 점 표기법을 사용하므로 `resources/views/admin/profile.html`은 `admin.profile`로 렌더링합니다.

```rust
view("admin.profile", data! { name => "Taylor" })
```

<!-- Templates reference other nested views using the same dot notation, for example `{% extends "layouts.app" %}`. -->
템플릿은 동일한 점 표기법을 사용하여 다른 중첩 뷰를 참조합니다. 예를 들면 `{% extends "layouts.app" %}`입니다.

<a name="determining-if-a-view-exists"></a>
<!-- ### Determining if a view exists -->
### Determining if a view exists

<!-- To check whether a view exists before rendering it, call `laravel::view::exists`. It checks both your application's views and views registered by [packages](#views-from-packages): -->
렌더링 전에 뷰의 존재 여부를 확인하려면 `laravel::view::exists`를 호출합니다. 애플리케이션의 뷰와 [packages](#views-from-packages)가 등록한 뷰를 모두 확인합니다.

```rust
if laravel::view::exists("admin.profile") {
    // ...
}
```

<a name="rendering-a-view-to-a-string"></a>
<!-- ### Rendering a view to a string -->
### Rendering a view to a string

<!-- Sometimes you need a view's rendered HTML as a string rather than an HTTP response, such as when saving a generated report to [file storage](filesystem.md). Call `render()` to produce an `Html` value, then convert it to a `String` with `into_string()`: -->
생성한 보고서를 [file storage](filesystem.md)에 저장할 때처럼 뷰가 렌더링한 HTML을 HTTP 응답 대신 문자열로 받아야 할 때도 있습니다. `render()`를 호출해 `Html` 값을 생성한 뒤 `into_string()`으로 `String`으로 변환합니다.

```rust
use laravel::prelude::*;
use laravel::storage;

pub async fn store() -> laravel::Result<Redirect> {
    let html = view("reports.summary", data! { month => "October", orders => 42 }).render()?;

    storage::put("reports/october.html", html.into_string()).await?;

    Ok(Redirect::to("/reports"))
}
```

<a name="passing-data-to-views"></a>
<!-- ## Passing data to views -->
## Passing data to views

<!-- Use the `data!` macro to pass variables to a view. List a local variable to pass it under its own name, or use `name => value` to give it a custom key. Each entry becomes a template variable, so the view below can loop over `users` and render `{{ title }}`: -->
`data!` 매크로로 뷰에 변수를 전달합니다. 지역 변수를 나열하면 변수 이름 그대로 전달하고, 사용자 지정 키를 쓰려면 `name => value`를 사용합니다. 각 항목은 템플릿 변수가 되므로 아래 뷰는 `users`를 순회하고 `{{ title }}`을 렌더링할 수 있습니다.

```rust
use laravel::prelude::*;
use laravel::view::View;

use crate::models::User;

pub async fn index() -> laravel::Result<View> {
    let users = User::all().await?;

    Ok(view("users.index", data! { users, title => "Users" }))
}
```

<!-- You may also pass any struct that derives `Serialize`, and each struct field becomes a variable in the template. Defining a struct is especially helpful when multiple handlers render the same view, because the compiler verifies that every handler supplies all required fields: -->
`Serialize`를 파생한 구조체를 전달할 수도 있으며 각 필드는 템플릿의 변수가 됩니다. 여러 핸들러가 같은 뷰를 렌더링할 때 구조체를 정의하면 특히 유용합니다. 컴파일러가 모든 핸들러에서 필요한 필드를 모두 제공하는지 검사하기 때문입니다.

```rust
#[derive(Serialize)]
struct UserList {
    title: &'static str,
    users: Vec<User>,
}

pub async fn index() -> laravel::Result<View> {
    let users = User::all().await?;

    Ok(view("users.index", UserList { title: "Users", users }))
}
```

<a name="sharing-data-with-all-views"></a>
<!-- ### Sharing data with all views -->
### Sharing data with all views

<!-- When every view in your application needs the same value, like your support email address, share it globally inside `with_views` in `src/app.rs`: -->
애플리케이션의 모든 뷰에 지원 이메일 주소처럼 동일한 값이 필요하다면, `src/app.rs`의 `with_views` 내에서 해당 값을 전역으로 공유하세요:

```rust
use laravel::foundation::ApplicationBuilder;
use laravel::prelude::*;

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        // ...
        .with_views(|views, config| {
            views.share("support_email", config.mail.from.email());
        })
}
```

<!-- A package may share data with all views by calling `app.views().share(...)` inside its service provider's `register` method. -->
패키지는 서비스 프로바이더의 `register` 메서드 내에서 `app.views().share(...)`를 호출하여 모든 뷰와 데이터를 공유할 수 있습니다.

<!-- For data that varies per request (for example, the logged-in user), call `laravel::view::share` inside a [middleware](middleware.md). Only views rendered during that request receive the shared value: -->
요청마다 달라지는 데이터(예: 로그인한 사용자)의 경우, [middleware](middleware.md) 내에서 `laravel::view::share`를 호출하세요. 해당 요청 중에 렌더링되는 뷰만 공유된 값을 받습니다:

```rust
use laravel::http::{Next, Request, Response, middleware};

use crate::models::User;

#[middleware]
pub async fn share_user(request: Request, next: Next) -> laravel::Result<Response> {
    let user: Option<User> = request.user().await?;

    laravel::view::share("user", user);

    Ok(next.run(request).await)
}
```

<!-- When the same variable name is defined in more than one place, Laravel uses the data passed directly to `view(...)` first, then data shared for the current request, and finally data shared globally with all views. -->
같은 변수 이름이 여러 위치에서 정의되면 Laravel은 `view(...)`에 직접 전달한 데이터를 먼저 사용하고, 그다음 현재 요청에서 공유한 데이터, 마지막으로 모든 뷰에 전역으로 공유한 데이터를 사용합니다.

<a name="passing-markup"></a>
<!-- ### Passing markup -->
### Passing markup

<!-- Because templates escape every value they output, raw HTML built in your handler would appear as literal text. When you want to render trusted HTML markup, such as a post body converted from Markdown with the [`markdown`](https://docs.rs/markdown) crate, wrap it in `Html::raw` and pass it with `with_html`: -->
템플릿은 출력하는 모든 값을 이스케이프하므로 핸들러에서 만든 원시 HTML은 문자 그대로 표시됩니다. [`markdown`](https://docs.rs/markdown) 크레이트로 Markdown에서 변환한 게시물 본문처럼 신뢰할 수 있는 HTML 마크업을 렌더링하려면 `Html::raw`로 감싼 뒤 `with_html`로 전달합니다.

```rust
use laravel::prelude::*;
use laravel::view::{Html, View};

use crate::models::Post;

pub async fn show(post: Post) -> View {
    let body = Html::raw(markdown::to_html(&post.body));

    view("posts.show", data! { post }).with_html("body", body)
}
```

<!-- `markdown::to_html` escapes any raw HTML inside the Markdown input, so this example is safe even for user-authored posts. -->
`markdown::to_html`은 Markdown 입력에 들어 있는 원시 HTML을 이스케이프하므로 이 예제는 사용자가 작성한 게시물에도 안전합니다.

<!--
> [!WARNING]
> Never pass untrusted user input directly to `Html::raw` without escaping or sanitizing it first. Unescaped HTML is rendered as written and can allow cross-site scripting (XSS) attacks.
-->
> [!WARNING]
> 신뢰할 수 없는 사용자 입력은 먼저 이스케이프하거나 무해화하지 않은 상태로 `Html::raw`에 직접 전달하지 마세요. 이스케이프되지 않은 HTML은 작성된 그대로 렌더링되며 크로스 사이트 스크립팅(XSS) 공격을 허용할 수 있습니다.

<a name="passing-minijinja-values"></a>
<!-- ### Passing MiniJinja values -->
### Passing MiniJinja values

<!-- Normally, Laravel serializes view data to JSON so templates see plain maps, lists, and primitives. When you want a template to interact with a dynamic MiniJinja [`Object`](https://docs.rs/minijinja/latest/minijinja/value/trait.Object.html) (for example, a struct that computes properties or exposes methods on demand), you can pass a [`minijinja::Value`](https://docs.rs/minijinja/latest/minijinja/value/struct.Value.html) directly with `with_value`: -->
일반적으로 Laravel은 뷰 데이터를 JSON으로 직렬화하므로 템플릿에는 일반 맵, 리스트, 기본 타입 값이 전달됩니다. 템플릿에서 동적인 MiniJinja [`Object`](https://docs.rs/minijinja/latest/minijinja/value/trait.Object.html)와 상호작용해야 하는 경우(예: 필요에 따라 프로퍼티를 계산하거나 메서드를 노출하는 구조체) `with_value`를 사용하여 [`minijinja::Value`](https://docs.rs/minijinja/latest/minijinja/value/struct.Value.html)를 직접 전달할 수 있습니다:

```rust
use std::sync::Arc;

use laravel::prelude::*;
use laravel::view::View;
use laravel::view::minijinja::value::{Object, Value, from_args};
use laravel::view::minijinja::{Error, ErrorKind, State};

#[derive(Debug)]
struct Entry {
    slug: String,
}

impl Object for Entry {
    fn call_method(
        self: &Arc<Self>,
        _state: &State<'_, '_>,
        method: &str,
        args: &[Value],
    ) -> Result<Value, Error> {
        match method {
            "url" => {
                let (section,): (&str,) = from_args(args)?;

                Ok(Value::from(format!("/{section}/{}", self.slug)))
            }
            _ => Err(Error::from(ErrorKind::UnknownMethod)),
        }
    }
}

pub async fn show() -> View {
    let entry = Entry { slug: "hello".into() };

    view("entries.show", ()).with_value("entry", Value::from_object(entry))
}
```

<!-- Your template (along with its layout and includes) can then invoke the method directly: -->
그러면 템플릿과 해당 레이아웃 및 포함된 템플릿에서 메서드를 직접 호출할 수 있습니다:

```html
<!-- resources/views/entries/show.html -->

<a href="{{ entry.url('blog') }}">Read post</a>
```

<!-- Values passed with `with_value` take precedence over regular data or markup with the same name. Because these values are specific to MiniJinja, they aren't serialized into view data and won't be visible to assertions like `assert_view_has`. -->
`with_value`로 전달한 값은 이름이 같은 일반 데이터나 마크업보다 우선합니다. 이 값은 MiniJinja 전용이므로 뷰 데이터로 직렬화되지 않으며 `assert_view_has` 같은 어서션에서도 확인할 수 없습니다.

<a name="rendering-fragments"></a>
<!-- ## Rendering fragments -->
## Rendering fragments

<!-- Sometimes a request only needs one section of a page, like updating a search results list as the user types. Instead of duplicating markup in a second template, render a single named block from the existing view. For example, this view wraps its list in a `results` block: -->
사용자가 입력할 때 검색 결과 목록을 업데이트하는 경우처럼, 요청에 페이지의 한 부분만 필요한 경우가 있습니다. 두 번째 템플릿에 마크업을 복제하는 대신 기존 뷰에서 이름이 지정된 블록 하나만 렌더링하세요. 예를 들어, 다음 뷰는 목록을 `results` 블록으로 감쌉니다:

```html
<!-- resources/views/users/index.html -->

{% extends "layouts.app" %}

{% block content %}
    <form method="GET" action="/users">
        <input type="search" name="q">
        <button type="submit">Search</button>
    </form>

    <ul id="results">
        {% block results %}
            {% for user in users %}
                <li>{{ user.name }}</li>
            {% endfor %}
        {% endblock %}
    </ul>
{% endblock %}
```

<!-- Call `fragment` on the `View` to render only the `results` block: -->
`View`에서 `fragment`를 호출하면 `results` 블록만 렌더링합니다.

```rust
use laravel::prelude::*;
use laravel::view::View;

use crate::models::User;

#[laravel::query]
pub struct Search {
    #[default]
    q: String,
    fragment: Option<String>,
}

pub async fn results(Query(search): Query<Search>) -> laravel::Result<View> {
    let users = User::query().filter(User::name.contains(&search.q)).get().await?;

    Ok(view("users.index", data! { users }).fragment("results"))
}
```

<!-- If a single handler serves both full page loads and partial updates, call `fragment_if` to render only the block when a condition is true: -->
하나의 핸들러가 전체 페이지 로드와 부분 갱신을 모두 처리한다면 `fragment_if`를 호출해 조건이 참일 때만 해당 블록을 렌더링할 수 있습니다.

```rust
pub async fn index(Query(search): Query<Search>) -> laravel::Result<View> {
    let users = User::query().filter(User::name.contains(&search.q)).get().await?;

    let partial = search.fragment.as_deref() == Some("results");

    Ok(view("users.index", data! { users }).fragment_if(partial, "results"))
}
```

<!-- Now `/users?q=Alice` renders the full page, while `/users?q=Alice&fragment=results` renders only the `results` block for your JavaScript to swap into `#results`. -->
이제 `/users?q=Alice`는 전체 페이지를 렌더링하고, `/users?q=Alice&fragment=results`는 JavaScript가 `#results`에 교체해 넣을 `results` 블록만 렌더링합니다.

<a name="reloading-views"></a>
<!-- ## Reloading and deploying views -->
## Reloading and deploying views

<!-- In [debug mode](configuration.md#debug-mode), Laravel reloads templates from disk on every render so your edits appear immediately when you refresh the browser. Outside debug mode, Laravel compiles each view the first time it is rendered and caches it until the application restarts. -->
[debug mode](configuration.md#debug-mode)에서 Laravel은 렌더링할 때마다 디스크에서 템플릿을 다시 읽으므로 브라우저를 새로고침하면 수정 내용이 즉시 반영됩니다. 디버그 모드가 아니면 각 뷰를 처음 렌더링할 때 컴파일하고 애플리케이션이 다시 시작될 때까지 캐시합니다.

<!-- Because your application reads views from `resources/views` at runtime rather than baking them into the binary, include `resources/views` alongside your compiled binary under your application's [base path](configuration.md#the-base-path) when deploying to your own servers. If you deploy to [Laravel Cloud](https://laravel.com/cloud), this is handled for you automatically. -->
애플리케이션은 뷰를 바이너리에 포함하지 않고 실행 중에 `resources/views`에서 읽으므로, 자체 서버에 배포할 때는 애플리케이션의 [base path](configuration.md#the-base-path) 아래에 컴파일된 바이너리와 함께 `resources/views`를 포함하세요. [Laravel Cloud](https://laravel.com/cloud)에 배포하면 자동으로 처리됩니다.

<a name="views-from-packages"></a>
<!-- ## Views from packages -->
## Views from packages

<!-- A [package](packages.md) that provides pages or emails ships its own templates by embedding them in the binary with `laravel::embed!`, then registering them under a namespace via `app.views()` in its service provider: -->
페이지나 이메일을 제공하는 [package](packages.md)는 `laravel::embed!`로 템플릿을 바이너리에 포함한 다음 서비스 프로바이더의 `app.views()`를 통해 네임스페이스에 등록합니다.

```rust
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;

pub struct BillingServiceProvider;

impl ServiceProvider for BillingServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.views().namespace("billing", laravel::embed!("resources/views"));
    }
}
```

<!-- Package views are referenced with a `namespace::` prefix, so `billing::invoice` resolves to the package's `resources/views/invoice.html`. To override a package's view in your application, place your customized template at `resources/views/vendor/billing/invoice.html`, which Laravel checks before falling back to the package's embedded copy. -->
패키지 뷰는 `namespace::` 접두사로 참조하므로 `billing::invoice`은 패키지의 `resources/views/invoice.html`로 해석됩니다. 애플리케이션에서 패키지 뷰를 재정의하려면 사용자 지정 템플릿을 `resources/views/vendor/billing/invoice.html`에 배치하세요. Laravel은 패키지에 내장된 사본을 사용하기 전에 이 위치를 확인합니다.

<!-- `namespace` also accepts a directory path if you want to keep some of your application's own views outside `resources/views` (for example, `views.namespace("mail", "resources/mail")` inside `with_views`). -->
애플리케이션 자체 뷰 중 일부를 `resources/views` 외부에 보관하려는 경우, `namespace`에 디렉터리 경로를 전달할 수도 있습니다(예: `with_views` 내부의 `views.namespace("mail", "resources/mail")`).

<a name="other-template-engines"></a>
<!-- ## Other template engines -->
## Other template engines

<!-- Laravel renders `.html` templates with [MiniJinja](https://docs.rs/minijinja). To support another file extension like `.md`, implement `laravel::view::Engine` and register it in a service provider: -->
Laravel은 [MiniJinja](https://docs.rs/minijinja)으로 `.html` 템플릿을 렌더링합니다. `.md` 같은 다른 파일 확장자를 지원하려면 `laravel::view::Engine`을 구현하고 서비스 프로바이더에 등록하세요:

```rust
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;
use laravel::view::{Engine, Html, Template};

pub struct Markdown;

impl Engine for Markdown {
    fn render(&self, template: &Template<'_>) -> laravel::Result<Html> {
        Ok(Html::raw(markdown::to_html(&template.source()?)))
    }
}

pub struct MarkdownServiceProvider;

impl ServiceProvider for MarkdownServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.views().engine("md", Markdown);
    }
}
```

<!-- Any view with that extension is then rendered by your engine, so `view("about", ())` renders `resources/views/about.md`. -->
이후 해당 확장자의 뷰는 작성한 엔진이 렌더링하므로 `view("about", ())`는 `resources/views/about.md`를 렌더링합니다.

<a name="testing-views"></a>
<!-- ## Testing views -->
## Testing views

<!-- In your [HTTP tests](testing.md), you may assert which view a response rendered and inspect the data passed to it: -->
[HTTP tests](testing.md)에서 응답이 어떤 뷰를 렌더링했는지 검증하고 전달된 데이터를 검사할 수 있습니다.

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

use crate::models::User;

#[laravel::test]
async fn the_users_page_lists_users(app: Application) -> laravel::Result<()> {
    create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;

    app.get("/users")
        .await
        .assert_view_is("users.index")
        .assert_view_has("users.0.name", "Taylor")
        .assert_view_where("users", |users: Vec<User>| users.len() == 1);

    Ok(())
}
```

<!-- `assert_view_has`, `assert_view_missing`, `assert_view_present`, and `assert_view_where` support "dot" notation and inspect the data passed directly to `view(...)` (not data [shared](#sharing-data-with-all-views) globally). To assert on the rendered HTML output itself, use `assert_see`. -->
`assert_view_has`, `assert_view_missing`, `assert_view_present`, `assert_view_where`는 점 표기법을 지원하며 `view(...)`에 직접 전달한 데이터를 검사합니다(전역으로 [shared](#sharing-data-with-all-views)한 데이터는 제외). 렌더링된 HTML 출력 자체를 검증하려면 `assert_see`를 사용합니다.
