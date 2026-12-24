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
ルートハンドラーからHTMLドキュメント全体を文字列として返すのは実用的ではありません。ビューはHTMLを `resources/views` 配下の専用ファイルに分離し、ハンドラーがページに必要なデータの取得に集中できるようにします。

<!-- Laravel's views are [templates](templates.md) written in [Jinja](https://jinja.palletsprojects.com) syntax, and every value they render is HTML-escaped automatically. For example, a simple greeting view in `resources/views/greeting.html` looks like this: -->
Laravelのビューは [Jinja](https://jinja.palletsprojects.com) 構文で記述する [templates](templates.md) で、出力するすべての値が自動的にHTMLエスケープされます。たとえば、`resources/views/greeting.html` に置く簡単なあいさつのビューは次のとおりです。

```html
<!-- resources/views/greeting.html -->

<html>
    <body>
        <h1>Hello, {{ name }}</h1>
    </body>
</html>
```

<!-- New Laravel applications build most of their UI with [Inertia](inertia.md) and React, which is the best fit for interactive web applications. Views are still useful whenever you want server-rendered HTML pages (including with tools like [HTMX](https://htmx.org)), as well as for Inertia's [root view](inertia.md#the-root-view) and HTML [emails](mail.md). -->
新しいLaravelアプリケーションでは、UIの大部分を[Inertia](inertia.md)とReactで構築します。この組み合わせは、インタラクティブなWebアプリケーションに最適です。ビューは、サーバーでレンダリングされたHTMLページが必要な場合（[HTMX](https://htmx.org)のようなツールを使用する場合を含む）や、Inertiaの[root view](inertia.md#the-root-view)、HTMLの[emails](mail.md)にも引き続き役立ちます。

<!--
> [!NOTE]
> Looking for details on template syntax like loops, layouts, filters, and components? Check out the [templates guide](templates.md).
-->
> [!NOTE]
> ループ、レイアウト、フィルター、コンポーネントなどのテンプレート構文について詳しく知りたい場合は、[templates guide](templates.md)をご覧ください。

<a name="creating-and-rendering-views"></a>
<!-- ## Creating and rendering views -->
## Creating and rendering views

<!-- To create a view, place a file with the `.html` extension in `resources/views`, then return it from a handler with the `view` function: -->
ビューを作成するには、拡張子が `.html` のファイルを `resources/views` に配置し、ハンドラーから `view` 関数で返します。

```rust
use laravel::prelude::*;
use laravel::view::View;

pub async fn show() -> View {
    view("greeting", data! { name => "James" })
}
```

<!-- The first argument is the view's name (its path inside `resources/views` without the `.html` extension), and the second argument is the data to pass to the template. For a view that needs no data, pass `()`: `view("about", ())`. -->
第1引数はビュー名（`resources/views`内のパスから拡張子`.html`を除いたもの）、第2引数はテンプレートに渡すデータです。データを必要としないビューには、`()`を渡します：`view("about", ())`。

<!-- If a view doesn't exist or references a variable that wasn't passed to it, Laravel responds with a `500` error. In [debug mode](errors.md#debug-mode), the error page points directly to the template's file and line. -->
ビューが存在しない場合、またはビューに渡されていない変数を参照している場合、Laravelは`500`エラーを返します。[debug mode](errors.md#debug-mode)では、エラーページがテンプレートのファイルと行を直接示します。

<!-- For a static page that needs no handler logic or data of its own, register it directly with [`route.view("/about", "about")`](routing.md#view-and-inertia-routes). -->
ハンドラーのロジックや独自のデータが不要な静的ページは、[`route.view("/about", "about")`](routing.md#view-and-inertia-routes) で直接登録できます。

<a name="nested-view-directories"></a>
<!-- ### Nested view directories -->
### Nested view directories

<!-- Views may be organized into subdirectories under `resources/views`. Use "dot" notation to reference nested views, so `resources/views/admin/profile.html` is rendered as `admin.profile`: -->
ビューは `resources/views` 配下のサブディレクトリに整理できます。入れ子になったビューを参照するときはドット記法を使うため、`resources/views/admin/profile.html` は `admin.profile` としてレンダリングします。

```rust
view("admin.profile", data! { name => "Taylor" })
```

<!-- Templates reference other nested views using the same dot notation, for example `{% extends "layouts.app" %}`. -->
テンプレートでは、同じドット記法を使用して、ネストされた他のビューを参照します。例：`{% extends "layouts.app" %}`。

<a name="determining-if-a-view-exists"></a>
<!-- ### Determining if a view exists -->
### Determining if a view exists

<!-- To check whether a view exists before rendering it, call `laravel::view::exists`. It checks both your application's views and views registered by [packages](#views-from-packages): -->
レンダリング前にビューの存在を確認するには、`laravel::view::exists` を呼び出します。アプリケーションのビューと [packages](#views-from-packages) が登録したビューの両方を確認します。

```rust
if laravel::view::exists("admin.profile") {
    // ...
}
```

<a name="rendering-a-view-to-a-string"></a>
<!-- ### Rendering a view to a string -->
### Rendering a view to a string

<!-- Sometimes you need a view's rendered HTML as a string rather than an HTTP response, such as when saving a generated report to [file storage](filesystem.md). Call `render()` to produce an `Html` value, then convert it to a `String` with `into_string()`: -->
生成したレポートを [file storage](filesystem.md) に保存するときなど、ビューがレンダリングしたHTMLをHTTPレスポンスではなく文字列として取得したい場合があります。`render()` を呼び出して `Html` 値を生成し、`into_string()` で `String` に変換します。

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
`data!` マクロでビューに変数を渡します。ローカル変数を並べるとその名前で渡され、独自のキーを指定するには `name => value` を使います。各項目がテンプレート変数になるため、次のビューでは `users` をループし、`{{ title }}` をレンダリングできます。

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
`Serialize` を導出した構造体も渡せます。各フィールドはテンプレートの変数になります。複数のハンドラーが同じビューをレンダリングするときに構造体を定義すると、すべてのハンドラーが必要なフィールドを渡していることをコンパイラが確認できるため、特に役立ちます。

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
サポート用メールアドレスなど、アプリケーション内のすべてのビューで同じ値が必要な場合は、`src/app.rs`の`with_views`内でその値をグローバルに共有します：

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
パッケージは、サービスプロバイダーの`register`メソッド内で`app.views().share(...)`を呼び出すことで、すべてのビューとデータを共有できます。

<!-- For data that varies per request (for example, the logged-in user), call `laravel::view::share` inside a [middleware](middleware.md). Only views rendered during that request receive the shared value: -->
リクエストごとに異なるデータ（ログイン中のユーザーなど）については、[middleware](middleware.md)内で`laravel::view::share`を呼び出します。そのリクエスト中にレンダリングされるビューだけが、共有された値を受け取ります：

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
同じ変数名が複数の場所で定義されている場合、Laravelはまず `view(...)` に直接渡されたデータ、次に現在のリクエストで共有されたデータ、最後にすべてのビューとグローバルに共有されたデータを使います。

<a name="passing-markup"></a>
<!-- ### Passing markup -->
### Passing markup

<!-- Because templates escape every value they output, raw HTML built in your handler would appear as literal text. When you want to render trusted HTML markup, such as a post body converted from Markdown with the [`markdown`](https://docs.rs/markdown) crate, wrap it in `Html::raw` and pass it with `with_html`: -->
テンプレートは出力するすべての値をエスケープするため、ハンドラーで組み立てた生のHTMLはそのまま文字列として表示されます。[`markdown`](https://docs.rs/markdown) クレートでMarkdownから変換した投稿本文など、信頼できるHTMLマークアップをレンダリングするには、`Html::raw` で包んで `with_html` で渡します。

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
`markdown::to_html` はMarkdown入力に含まれる生のHTMLをエスケープするため、この例はユーザーが書いた投稿にも安全です。

<!--
> [!WARNING]
> Never pass untrusted user input directly to `Html::raw` without escaping or sanitizing it first. Unescaped HTML is rendered as written and can allow cross-site scripting (XSS) attacks.
-->
> [!WARNING]
> 信頼できないユーザー入力を、事前にエスケープまたはサニタイズせずに `Html::raw` に直接渡してはいけません。エスケープされていない HTML は記述されたとおりにレンダリングされるため、クロスサイトスクリプティング（XSS）攻撃を許す可能性があります。

<a name="passing-minijinja-values"></a>
<!-- ### Passing MiniJinja values -->
### Passing MiniJinja values

<!-- Normally, Laravel serializes view data to JSON so templates see plain maps, lists, and primitives. When you want a template to interact with a dynamic MiniJinja [`Object`](https://docs.rs/minijinja/latest/minijinja/value/trait.Object.html) (for example, a struct that computes properties or exposes methods on demand), you can pass a [`minijinja::Value`](https://docs.rs/minijinja/latest/minijinja/value/struct.Value.html) directly with `with_value`: -->
通常、Laravel はビューデータを JSON にシリアライズするため、テンプレートからはプレーンなマップ、リスト、プリミティブとして見えます。テンプレートから動的な MiniJinja [`Object`](https://docs.rs/minijinja/latest/minijinja/value/trait.Object.html)（たとえば、プロパティを計算したり、必要に応じてメソッドを公開したりする構造体）を操作したい場合は、`with_value`を使用して[`minijinja::Value`](https://docs.rs/minijinja/latest/minijinja/value/struct.Value.html)を直接渡せます。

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
その後、テンプレート（およびそのレイアウトとインクルード）からメソッドを直接呼び出せます。

```html
<!-- resources/views/entries/show.html -->

<a href="{{ entry.url('blog') }}">Read post</a>
```

<!-- Values passed with `with_value` take precedence over regular data or markup with the same name. Because these values are specific to MiniJinja, they aren't serialized into view data and won't be visible to assertions like `assert_view_has`. -->
`with_value`で渡された値は、同じ名前の通常のデータやマークアップより優先されます。これらの値は MiniJinja 固有のものであるため、ビューデータにシリアライズされず、`assert_view_has`のようなアサーションからは見えません。

<a name="rendering-fragments"></a>
<!-- ## Rendering fragments -->
## Rendering fragments

<!-- Sometimes a request only needs one section of a page, like updating a search results list as the user types. Instead of duplicating markup in a second template, render a single named block from the existing view. For example, this view wraps its list in a `results` block: -->
ユーザーの入力に応じて検索結果のリストを更新する場合など、リクエストでページの一部分だけが必要になることがあります。別のテンプレートにマークアップを重複して記述する代わりに、既存のビューから名前付きブロックを1つだけレンダリングします。たとえば、次のビューではリストを `results` ブロックで囲んでいます。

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
`View` の `fragment` を呼び出すと、`results` ブロックだけをレンダリングします。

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
1つのハンドラーがページ全体の読み込みと部分更新の両方を処理する場合、`fragment_if` を呼び出すと、条件が真のときだけ該当ブロックをレンダリングできます。

```rust
pub async fn index(Query(search): Query<Search>) -> laravel::Result<View> {
    let users = User::query().filter(User::name.contains(&search.q)).get().await?;

    let partial = search.fragment.as_deref() == Some("results");

    Ok(view("users.index", data! { users }).fragment_if(partial, "results"))
}
```

<!-- Now `/users?q=Alice` renders the full page, while `/users?q=Alice&fragment=results` renders only the `results` block for your JavaScript to swap into `#results`. -->
これで `/users?q=Alice` はページ全体をレンダリングし、`/users?q=Alice&fragment=results` はJavaScriptで `#results` に差し替える `results` ブロックだけをレンダリングします。

<a name="reloading-views"></a>
<!-- ## Reloading and deploying views -->
## Reloading and deploying views

<!-- In [debug mode](configuration.md#debug-mode), Laravel reloads templates from disk on every render so your edits appear immediately when you refresh the browser. Outside debug mode, Laravel compiles each view the first time it is rendered and caches it until the application restarts. -->
[debug mode](configuration.md#debug-mode) では、Laravelはレンダリングのたびにディスクからテンプレートを読み直すため、ブラウザーを更新すると変更がすぐに反映されます。デバッグモード以外では、各ビューを初めてレンダリングするときにコンパイルし、アプリケーションが再起動するまでキャッシュします。

<!-- Because your application reads views from `resources/views` at runtime rather than baking them into the binary, include `resources/views` alongside your compiled binary under your application's [base path](configuration.md#the-base-path) when deploying to your own servers. If you deploy to [Laravel Cloud](https://laravel.com/cloud), this is handled for you automatically. -->
アプリケーションはビューをバイナリに埋め込まず、実行時に `resources/views` から読み込むため、自分のサーバーにデプロイするときは、アプリケーションの [base path](configuration.md#the-base-path) 配下にコンパイル済みバイナリと `resources/views` を配置してください。[Laravel Cloud](https://laravel.com/cloud) にデプロイする場合は自動的に処理されます。

<a name="views-from-packages"></a>
<!-- ## Views from packages -->
## Views from packages

<!-- A [package](packages.md) that provides pages or emails ships its own templates by embedding them in the binary with `laravel::embed!`, then registering them under a namespace via `app.views()` in its service provider: -->
ページやメールを提供する [package](packages.md) は、`laravel::embed!` で独自のテンプレートをバイナリに埋め込み、サービスプロバイダの `app.views()` を通して名前空間に登録します。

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
パッケージのビューは `namespace::` プレフィックスを付けて参照するため、`billing::invoice` はパッケージの `resources/views/invoice.html` に解決されます。アプリケーションでパッケージのビューを上書きするには、カスタマイズしたテンプレートを `resources/views/vendor/billing/invoice.html` に配置します。Laravel は、パッケージに埋め込まれたコピーにフォールバックする前に、この場所を確認します。

<!-- `namespace` also accepts a directory path if you want to keep some of your application's own views outside `resources/views` (for example, `views.namespace("mail", "resources/mail")` inside `with_views`). -->
アプリケーション独自のビューの一部を `resources/views` の外に置きたい場合、`namespace` にはディレクトリパスも指定できます（たとえば、`with_views` 内で `views.namespace("mail", "resources/mail")` を指定します）。

<a name="other-template-engines"></a>
<!-- ## Other template engines -->
## Other template engines

<!-- Laravel renders `.html` templates with [MiniJinja](https://docs.rs/minijinja). To support another file extension like `.md`, implement `laravel::view::Engine` and register it in a service provider: -->
Laravel は [MiniJinja](https://docs.rs/minijinja) を使用して `.html` テンプレートをレンダリングします。`.md` などの別のファイル拡張子に対応するには、`laravel::view::Engine` を実装し、サービスプロバイダーに登録します。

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
以後、その拡張子のビューは独自のエンジンでレンダリングされるため、`view("about", ())` は `resources/views/about.md` をレンダリングします。

<a name="testing-views"></a>
<!-- ## Testing views -->
## Testing views

<!-- In your [HTTP tests](testing.md), you may assert which view a response rendered and inspect the data passed to it: -->
[HTTP tests](testing.md) では、レスポンスがどのビューをレンダリングしたかを検証し、渡されたデータを調べることができます。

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
`assert_view_has`、`assert_view_missing`、`assert_view_present`、`assert_view_where` はドット記法に対応し、`view(...)` に直接渡されたデータを調べます（グローバルに [shared](#sharing-data-with-all-views) されたデータは対象外です）。レンダリング済みHTML出力そのものを検証するには、`assert_see` を使います。
