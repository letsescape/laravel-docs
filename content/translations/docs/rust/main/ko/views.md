<!-- # Views -->
# Views

<!--
- [Introduction](#introduction)
- [Creating and rendering views](#creating-and-rendering-views)
    - [Nested view directories](#nested-view-directories)
    - [Determining if a view exists](#determining-if-a-view-exists)
    - [Rendering a view to a string](#rendering-a-view-to-a-string)
- [Passing data to views](#passing-data-to-views)
    - [Sharing data with all views](#sharing-data-with-all-views)
    - [Passing markup](#passing-markup)
- [Rendering fragments](#rendering-fragments)
- [Reloading and deploying views](#reloading-views)
- [Views from packages](#views-from-packages)
- [Other template engines](#other-template-engines)
- [Testing views](#testing-views)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Creating and rendering views](#creating-and-rendering-views)
    - [Nested view directories](#nested-view-directories)
    - [Determining if a view exists](#determining-if-a-view-exists)
    - [Rendering a view to a string](#rendering-a-view-to-a-string)
- [Passing data to views](#passing-data-to-views)
    - [Sharing data with all views](#sharing-data-with-all-views)
    - [Passing markup](#passing-markup)
- [Rendering fragments](#rendering-fragments)
- [Reloading and deploying views](#reloading-views)
- [Views from packages](#views-from-packages)
- [Other template engines](#other-template-engines)
- [Testing views](#testing-views)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Returning a whole HTML document from a handler as a string isn't practical. Views put your HTML in its own files, under `resources/views`, so your handlers only gather the data a page needs. Views are [templates](templates.md) written in [Jinja](https://jinja.palletsprojects.com)'s syntax, and every value they display is escaped for HTML. Here's a view that greets a user by name: -->
핸들러에서 HTML 문서 전체를 문자열로 반환하는 것은 실용적이지 않습니다. 뷰는 HTML을 `resources/views` 아래의 별도 파일에 두므로, 핸들러는 페이지에 필요한 데이터만 수집하면 됩니다. 뷰는 [Jinja](https://jinja.palletsprojects.com)의 문법으로 작성된 [templates](templates.md)이며, 표시하는 모든 값은 HTML용으로 이스케이프됩니다. 다음은 사용자의 이름으로 인사하는 뷰입니다:

```html
<!-- resources/views/greeting.html -->

<html>
    <body>
        <h1>Hello, {{ name }}</h1>
    </body>
</html>
```

<!-- This page covers creating views and giving them data. To learn the template syntax itself, such as loops, layouts, and components, see [Templates](templates.md). -->
이 페이지에서는 뷰를 생성하고 뷰에 데이터를 전달하는 방법을 다룹니다. 반복문, 레이아웃, 컴포넌트 등 템플릿 문법 자체를 알아보려면 [Templates](templates.md)을 참고하세요.

<!-- New Laravel applications render their pages with [Inertia](inertia.md) and React, and that's the right choice for most new pages. You'll still write views for applications that send HTML from the server, and for the HTML parts of any application, such as Inertia's [root view](inertia.md#the-root-view) and your [emails](mail.md). -->
새 Laravel 애플리케이션은 [Inertia](inertia.md)와 React로 페이지를 렌더링하며, 이는 대부분의 새 페이지에 적합한 선택입니다. 서버에서 HTML을 전송하는 애플리케이션이나 Inertia의 [root view](inertia.md#the-root-view) 및 [emails](mail.md)처럼 애플리케이션에서 HTML을 사용하는 부분에는 여전히 뷰를 작성하게 됩니다.

<a name="creating-and-rendering-views"></a>
<!-- ## Creating and rendering views -->
## Creating and rendering views

<!-- To create a view, place a file with the `.html` extension in `resources/views`. Then return it from a handler with the `view` function: -->
뷰를 생성하려면 확장자가 `.html`인 파일을 `resources/views`에 넣으세요. 그런 다음 핸들러에서 `view` 함수로 해당 뷰를 반환하세요:

```rust
use laravel::prelude::*;
use laravel::view::View;

pub async fn show() -> View {
    view("greeting", data! { name => "James" })
}
```

<!-- The first argument is the view's name, which is its path in `resources/views` without the extension. The second is the data the view displays, which [Passing data to views](#passing-data-to-views) describes. For a view that needs no data, pass `()`, as in `view("about", ())`. -->
첫 번째 인수는 뷰의 이름으로, `resources/views` 내의 경로에서 확장자를 제외한 것입니다. 두 번째 인수는 뷰가 표시할 데이터이며, [Passing data to views](#passing-data-to-views)에서 설명합니다. 데이터가 필요 없는 뷰에는 `view("about", ())`처럼 `()`를 전달하세요.

<!-- If the view doesn't exist, or displays a variable it wasn't given, the response is a `500`. In [debug mode](errors.md#debug-mode), the error page shows the template's file and line. -->
뷰가 존재하지 않거나 전달받지 않은 변수를 표시하면 응답은 `500`입니다. [debug mode](errors.md#debug-mode)에서는 오류 페이지에 템플릿의 파일과 줄이 표시됩니다.

<!-- For a page with no data of its own, you don't need a handler at all. [`route.view("/about", "about")`](routing.md#view-and-inertia-routes) renders the `about` view. -->
자체 데이터가 없는 페이지에는 핸들러가 전혀 필요하지 않습니다. [`route.view("/about", "about")`](routing.md#view-and-inertia-routes)는 `about` 뷰를 렌더링합니다.

<a name="nested-view-directories"></a>
<!-- ### Nested view directories -->
### Nested view directories

<!-- Views may live in subdirectories of `resources/views`. Use "dot" notation to name them, so `resources/views/admin/profile.html` is `admin.profile`: -->
뷰는 `resources/views`의 하위 디렉터리에 있을 수 있습니다. 이름을 지정할 때는 "점" 표기법을 사용하므로, `resources/views/admin/profile.html`은 `admin.profile`가 됩니다:

```rust
view("admin.profile", data! { name => "Taylor" })
```

<!-- Templates refer to each other by the same names, as in `{% extends "layouts.app" %}`. -->
템플릿은 `{% extends "layouts.app" %}`처럼 동일한 이름으로 서로를 참조합니다.

<a name="determining-if-a-view-exists"></a>
<!-- ### Determining if a view exists -->
### Determining if a view exists

<!-- To check whether a view exists, call `laravel::view::exists`. It finds your own views and those of [packages](#views-from-packages): -->
뷰가 존재하는지 확인하려면 `laravel::view::exists`을 호출하세요. 직접 만든 뷰와 [packages](#views-from-packages)의 뷰를 찾습니다:

```rust
if laravel::view::exists("admin.profile") {
    // ...
}
```

<a name="rendering-a-view-to-a-string"></a>
<!-- ### Rendering a view to a string -->
### Rendering a view to a string

<!-- Sometimes you need a view's HTML rather than a response, such as to save a monthly report to [storage](filesystem.md). Call `render`, which returns `Html`, and turn it into a `String` with `into_string`: -->
월간 보고서를 [storage](filesystem.md)에 저장할 때처럼 응답 대신 뷰의 HTML이 필요한 경우가 있습니다. `render`을 호출하면 `Html`가 반환되며, 이를 `into_string`로 `String`로 변환하세요:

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

<!-- The `data!` macro builds a view's data. List a variable to pass it under its own name, or write `name => value`. Each name becomes a variable in the view, so this view may loop over `users` and display `{{ title }}`: -->
`data!` 매크로는 뷰의 데이터를 구성합니다. 변수를 나열하면 해당 변수의 이름으로 전달되며, 또는 `name => value` 형식으로 작성할 수도 있습니다. 각 이름은 뷰에서 변수가 되므로, 이 뷰는 `users`를 순회하고 `{{ title }}`를 표시할 수 있습니다:

```rust
use laravel::prelude::*;
use laravel::view::View;

use crate::models::User;

pub async fn index() -> laravel::Result<View> {
    let users = User::all().await?;

    Ok(view("users.index", data! { users, title => "Users" }))
}
```

<!-- The data may also be any struct that derives `Serialize`, and each field becomes a variable. A struct is worth writing when several handlers render the same view, because the compiler then checks that each one passes every field: -->
데이터는 `Serialize`을 파생하는 어떤 구조체든 될 수 있으며, 각 필드는 변수가 됩니다. 여러 핸들러가 같은 뷰를 렌더링할 때는 구조체를 작성할 만합니다. 그러면 컴파일러가 각 핸들러에서 모든 필드를 전달하는지 확인하기 때문입니다:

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

<!-- Sometimes every view needs the same data, such as your support email address. Share it with `with_views` in `src/app.rs`: -->
지원 이메일 주소처럼 모든 뷰에 같은 데이터가 필요한 경우가 있습니다. `src/app.rs`에서 `with_views`으로 공유하세요:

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

<!-- A package shares data the same way, through `app.views()` in its service provider's `register` method. -->
패키지도 같은 방식으로 서비스 프로바이더의 `register` 메서드에서 `app.views()`을 통해 데이터를 공유합니다.

<!-- For data that depends on the request, such as the logged-in user, call `laravel::view::share` from a [middleware](middleware.md). Only the views that request renders receive it: -->
로그인한 사용자처럼 요청에 따라 달라지는 데이터는 [middleware](middleware.md)에서 `laravel::view::share`을 호출하세요. 해당 요청이 렌더링하는 뷰만 이 데이터를 받습니다:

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

<!-- When names collide, a view's own data wins over data shared for the request, which wins over data shared with every view. -->
이름이 겹치면 뷰 자체의 데이터가 요청에 대해 공유된 데이터보다 우선하고, 요청에 대해 공유된 데이터는 모든 뷰에 공유된 데이터보다 우선합니다.

<a name="passing-markup"></a>
<!-- ### Passing markup -->
### Passing markup

<!-- Templates escape everything they display, so HTML your handler builds would show up as text. To display markup as it is, such as a post's body rendered from Markdown with the [`markdown`](https://docs.rs/markdown) crate, wrap it in `Html::raw` and pass it with `with_html`: -->
템플릿은 표시하는 모든 내용을 이스케이프하므로 핸들러에서 생성한 HTML은 텍스트로 표시됩니다. [`markdown`](https://docs.rs/markdown) 크레이트로 마크다운에서 렌더링한 게시물 본문과 같은 마크업을 그대로 표시하려면 `Html::raw`로 감싸고 `with_html`로 전달하세요:

```rust
use laravel::prelude::*;
use laravel::view::{Html, View};

use crate::models::Post;

pub async fn show(post: Post) -> View {
    let body = Html::raw(markdown::to_html(&post.body));

    view("posts.show", data! { post }).with_html("body", body)
}
```

<!-- `markdown::to_html` escapes any HTML in the post's body, so this example is safe even though a user wrote the post. -->
`markdown::to_html`은 게시물 본문에 있는 모든 HTML을 이스케이프하므로 사용자가 작성한 게시물이라도 이 예제는 안전합니다.

<!--
> [!WARNING]
> Never pass text a user typed to `Html::raw` without escaping or sanitizing it first. Its HTML would reach the page as it is and could run scripts in your users' browsers.
-->
> [!WARNING]
> 사용자가 입력한 텍스트는 먼저 이스케이프하거나 정제하지 않고 `Html::raw`에 전달해서는 안 됩니다. 그 안의 HTML이 페이지에 그대로 전달되어 사용자의 브라우저에서 스크립트를 실행할 수 있습니다.

<a name="rendering-fragments"></a>
<!-- ## Rendering fragments -->
## Rendering fragments

<!-- Sometimes a client needs only one part of a page, such as the results of a search that updates as the user types. Instead of writing a second view, you may render one of the page's blocks. Here, the `results` block holds the list: -->
사용자가 입력할 때마다 갱신되는 검색 결과처럼 클라이언트에 페이지의 일부분만 필요한 경우가 있습니다. 두 번째 뷰를 작성하는 대신 페이지의 블록 중 하나를 렌더링할 수 있습니다. 여기서는 `results` 블록에 목록이 들어 있습니다:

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

<!-- `fragment_if` renders only the block when its condition is true: -->
`fragment_if`은 조건이 참일 때 해당 블록만 렌더링합니다:

```rust
use laravel::prelude::*;
use laravel::view::View;

use crate::models::User;

pub async fn index(request: Request) -> laravel::Result<View> {
    let search = request.query("q").unwrap_or_default();
    let users = User::query().filter(User::name.contains(&search)).get().await?;

    let partial = request.query("fragment").as_deref() == Some("results");

    Ok(view("users.index", data! { users }).fragment_if(partial, "results"))
}
```

<!-- Now `/users?q=Alice` returns the whole page, and `/users?q=Alice&fragment=results` returns only the list, for your JavaScript to swap into `#results`. When a handler always returns the block, use `.fragment("results")`. To return a form with its [validation errors](validation.md), pair a fragment with `with_errors`. -->
이제 `/users?q=Alice`은 전체 페이지를 반환하고, `/users?q=Alice&fragment=results`은 JavaScript로 `#results`에 교체해 넣을 목록만 반환합니다. 핸들러가 항상 해당 블록을 반환한다면 `.fragment("results")`을 사용하세요. 폼을 해당 폼의 [validation errors](validation.md)과 함께 반환하려면 프래그먼트와 `with_errors`을 함께 사용하세요.

<a name="reloading-views"></a>
<!-- ## Reloading and deploying views -->
## Reloading and deploying views

<!-- In [debug mode](configuration.md#debug-mode), Laravel reads each view every time it renders, so your edits show up when you refresh the page. Outside debug mode, it compiles each view the first time it renders and keeps it until the application restarts. -->
[debug mode](configuration.md#debug-mode)에서는 Laravel이 뷰를 렌더링할 때마다 읽으므로 페이지를 새로 고치면 수정 사항이 표시됩니다. 디버그 모드가 아닐 때는 각 뷰를 처음 렌더링할 때 컴파일하고 애플리케이션이 다시 시작될 때까지 유지합니다.

<!-- Your application reads its views from `resources/views` while it runs, not from its binary. When you deploy, copy `resources/views` to the server with the binary, under the application's [base path](configuration.md#the-base-path). -->
애플리케이션은 실행 중에 바이너리가 아니라 `resources/views`에서 뷰를 읽습니다. 배포할 때는 `resources/views`을 바이너리와 함께 서버의 애플리케이션 [base path](configuration.md#the-base-path) 아래에 복사하세요.

<a name="views-from-packages"></a>
<!-- ## Views from packages -->
## Views from packages

<!-- A [package](packages.md) that renders pages or emails ships its own views. It embeds them in its binary with `laravel::embed!`, so a deployed application has them without the package's source. Register them under a namespace through `app.views()` in the package's service provider: -->
페이지나 이메일을 렌더링하는 [package](packages.md)은 자체 뷰를 함께 제공합니다. `laravel::embed!`을 사용해 뷰를 바이너리에 포함하므로 배포된 애플리케이션은 패키지 소스 없이도 해당 뷰를 사용할 수 있습니다. 패키지의 서비스 프로바이더에서 `app.views()`를 통해 네임스페이스 아래에 뷰를 등록하세요:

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

<!-- A package's view names start with its namespace, so `billing::invoice` is the package's `resources/views/invoice.html`. To customize one of a package's views, put your own version in `resources/views/vendor/billing/invoice.html`. Laravel checks that directory first. -->
패키지의 뷰 이름은 해당 네임스페이스로 시작하므로 `billing::invoice`은 패키지의 `resources/views/invoice.html`입니다. 패키지의 뷰 중 하나를 사용자 정의하려면 직접 만든 버전을 `resources/views/vendor/billing/invoice.html`에 넣으세요. Laravel은 해당 디렉터리를 먼저 확인합니다.

<!-- `namespace` also takes a directory, for your own views that live outside `resources/views`, such as `views.namespace("mail", "resources/mail")` in `with_views`. -->
`namespace`은 `resources/views` 외부에 있는 자체 뷰를 위해 디렉터리도 받습니다. 예를 들어 `with_views`에서 `views.namespace("mail", "resources/mail")`를 사용할 수 있습니다.

<a name="other-template-engines"></a>
<!-- ## Other template engines -->
## Other template engines

<!-- Laravel renders `.html` views with [MiniJinja](https://docs.rs/minijinja). A package may add an engine for another extension, such as `.md`, by implementing `laravel::view::Engine`. Register it in the package's service provider: -->
Laravel은 [MiniJinja](https://docs.rs/minijinja)을 사용해 `.html` 뷰를 렌더링합니다. 패키지는 `laravel::view::Engine`을 구현하여 `.md`와 같은 다른 확장자용 엔진을 추가할 수 있습니다. 패키지의 서비스 프로바이더에서 등록하세요:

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

<!-- Views with that extension then render through the engine, so `view("about", ())` renders `resources/views/about.md`. The `Engine` Rustdoc describes what an engine receives and which of the framework's helpers it should offer templates. -->
그러면 해당 확장자를 가진 뷰가 이 엔진을 통해 렌더링되므로 `view("about", ())`은 `resources/views/about.md`을 렌더링합니다. `Engine` Rustdoc은 엔진이 무엇을 전달받으며 프레임워크의 헬퍼 중 어떤 것을 템플릿에 제공해야 하는지 설명합니다.

<a name="testing-views"></a>
<!-- ## Testing views -->
## Testing views

<!-- In your [HTTP tests](testing.md), you may assert which view a response rendered, and with what data: -->
[HTTP tests](testing.md)에서 응답이 어떤 뷰를 어떤 데이터로 렌더링했는지 검증할 수 있습니다:

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_users_page_lists_users(app: Application) -> laravel::Result<()> {
    create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;

    app.get("/users")
        .await
        .assert_view_is("users.index")
        .assert_view_has("users.0.name", "Taylor");

    Ok(())
}
```

<!-- `assert_view_has` takes a dot-notation key, such as `users.0.name`, and checks the view's own data, not data [shared](#sharing-data-with-all-views) with every view. `assert_view_missing` checks that the view's own data has no such key. To check the HTML the view rendered, use `assert_see`. -->
`assert_view_has`는 `users.0.name`과 같은 점 표기법 키를 받아, 모든 뷰와 [shared](#sharing-data-with-all-views) 데이터를 확인하는 것이 아니라 뷰 자체의 데이터를 확인합니다. `assert_view_missing`는 뷰 자체의 데이터에 해당 키가 없는지 확인합니다. 뷰가 렌더링한 HTML을 확인하려면 `assert_see`를 사용하세요.
