<!-- # Request Lifecycle -->
# Request Lifecycle

- [Introduction](#introduction)
- [Starting up](#starting-up)
    - [Creating the application](#creating-the-application)
    - [Booting](#booting)
- [Handling a request](#handling-a-request)
    - [The kernel](#the-kernel)
    - [Global middleware and routing](#global-middleware-and-routing)
    - [The route](#the-route)
    - [Sending the response](#sending-the-response)
- [Where your startup code goes](#focus-on-service-providers)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- You feel more confident with a tool when you understand how it works. This guide gives you a high-level tour of a Laravel application: how it starts, what happens to a request on its way to your handler, and how the response gets back to the browser. Along the way, you'll see where to register services, add middleware, and handle errors. If some of the terms are new, don't worry. Each one links to the guide that covers it, and a rough picture of the whole is enough to start. -->
ツールの仕組みを理解すると、より自信を持って使えます。このガイドでは、Laravel アプリケーションの起動、リクエストがハンドラーに届くまでの流れ、レスポンスがブラウザーに戻る流れを大まかに説明します。その中で、サービスの登録、ミドルウェアの追加、エラー処理を行う場所を紹介します。初めて見る用語があっても心配はありません。それぞれに詳しいガイドへのリンクがあり、まずは全体像をつかめれば十分です。

<a name="starting-up"></a>
<!-- ## Starting up -->
## Starting up

<a name="creating-the-application"></a>
<!-- ### Creating the application -->
### Creating the application

<!-- You describe your application in `src/app.rs`, where the `configure` function calls `Application::configure()`. The builder collects your providers, routes, middleware, and other settings, but nothing runs yet. The `main` function in `src/main.rs` calls `run` on the builder: -->
アプリケーションは `src/app.rs` に定義し、その `configure` 関数で `Application::configure()` を呼び出します。ビルダはプロバイダ、ルート、ミドルウェアなどの設定を集めますが、この時点ではまだ実行しません。`src/main.rs` の `main` 関数がビルダの `run` を呼び出します。

```rust
use std::process::ExitCode;

fn main() -> ExitCode {
    app::configure().run()
}
```

<!-- Your tests build the same application through `app::testing::create` in `src/testing.rs`. -->
テストでは、`src/testing.rs` の `app::testing::create` を通じて同じアプリケーションを構築します。

<!-- Whether your application is serving requests or running a test, Laravel puts it together in this order: -->
リクエストの処理時もテストの実行時も、Laravel は次の順序でアプリケーションを構築します。

<!--
1. **Configuration.** Laravel reads your environment variables and `.env` file. [Service providers](packages.md#service-providers) set their defaults, then your [configuration files](configuration.md#config-files) run, so your values override a package's.
2. **Providers register.** Each package's provider registers its services and adds its routes, middleware, commands, and other definitions.
3. **Your application registers.** Laravel finds your [`#[singleton]` and `#[bind]` services](container.md#service-functions), listeners, and commands. Then your `with_services`, `with_routing`, `with_middleware`, and other callbacks in `src/app.rs` run, after every provider.
4. **Laravel checks the result.** A mistake such as an invalid environment variable, two routes that conflict, or a task scheduled for a command that doesn't exist stops the application.
-->
1. **設定。** Laravel が環境変数と `.env` ファイルを読み込みます。[Service providers](packages.md#service-providers) がデフォルト値を設定した後に [configuration files](configuration.md#config-files) が実行されるため、アプリケーションの値がパッケージの値を上書きします。
2. **プロバイダの登録。** 各パッケージのプロバイダがサービスを登録し、ルート、ミドルウェア、コマンドなどの定義を追加します。
3. **アプリケーションの登録。** Laravel が [`#[singleton]` and `#[bind]` services](container.md#service-functions)、リスナ、コマンドを検出します。すべてのプロバイダの後に、`src/app.rs` の `with_services`、`with_routing`、`with_middleware` などのコールバックが実行されます。
4. **結果の検査。** 無効な環境変数、競合する二つのルート、存在しないコマンドに対するタスクの予約などの誤りがあると、アプリケーションは停止します。

<a name="booting"></a>
<!-- ### Booting -->
### Booting

<!-- Next, the application boots. Every provider's `boot` method runs, followed by the `booted` callbacks in `src/app.rs`. The application boots once, before it serves its first request or runs a command, and every request and command after that shares its [services](container.md#services-are-shared). If a boot hook returns an error, the application stops before it handles anything. -->
次にアプリケーションが起動します。すべてのプロバイダの `boot` メソッドが実行され、その後に `src/app.rs` の `booted` コールバックが実行されます。アプリケーションは最初のリクエストやコマンドを処理する前に一度だけ起動し、それ以降のすべてのリクエストとコマンドで [services](container.md#services-are-shared) を共有します。起動フックがエラーを返すと、アプリケーションは何も処理せずに停止します。

<!-- Booting doesn't build your services. Laravel builds each one the first time something asks for it, such as a handler's `Inject<T>` argument, and shares it from then on. -->
起動時にサービスが構築されるわけではありません。Laravel は、ハンドラーの `Inject<T>` 引数などからサービスが初めて要求されたときに構築し、それ以降は共有します。

<!-- Once the application boots, `run` serves it, on `127.0.0.1:8000` by default. When you name a [console command](console.md), such as `laravel route:list`, `run` runs that command instead, with the same configuration and services. -->
アプリケーションが起動すると、`run` がデフォルトの `127.0.0.1:8000` でリクエストを受け付けます。`laravel route:list` などの [console command](console.md) を指定した場合、`run` は同じ設定とサービスでそのコマンドを実行します。

<a name="handling-a-request"></a>
<!-- ## Handling a request -->
## Handling a request

<a name="the-kernel"></a>
<!-- ### The kernel -->
### The kernel

<!-- Every request first enters Laravel's HTTP kernel. To the server, the kernel is your whole application: it receives a request and returns a response. The kernel removes forwarded headers unless the request came through a [trusted proxy](middleware.md#trusting-proxies). It gives the request a [request ID](logging.md#request-ids) for your logs, and a [context](context.md), which helpers such as `laravel::config()` and `laravel::url::route` read. -->
すべてのリクエストは、最初に Laravel の HTTP カーネルに入ります。サーバーから見ると、リクエストを受け取ってレスポンスを返すカーネルがアプリケーション全体です。カーネルは、リクエストが [trusted proxy](middleware.md#trusting-proxies) を経由した場合を除き、転送ヘッダーを削除します。また、ログ用の [request ID](logging.md#request-ids) と、`laravel::config()` や `laravel::url::route` などのヘルパが読み取る [context](context.md) をリクエストに付与します。

<a name="global-middleware-and-routing"></a>
<!-- ### Global middleware and routing -->
### Global middleware and routing

<!-- Next, the request passes through the global [middleware](middleware.md), which run on every request. They reject hosts your application doesn't serve, answer CORS requests, and trim the strings in form input. They run before routing, so [method spoofing](routing.md#form-method-spoofing) can turn an HTML form's `POST` into the `PUT` or `DELETE` your route expects. -->
次に、リクエストはすべてのリクエストで実行されるグローバル [middleware](middleware.md) を通ります。これらはアプリケーションが提供しないホストを拒否し、CORS リクエストに応答し、フォーム入力の文字列の前後の空白を除去します。ルーティングより先に実行されるため、[method spoofing](routing.md#form-method-spoofing) により HTML フォームの `POST` をルートが期待する `PUT` や `DELETE` に変換できます。

<!-- Then the router finds the route that matches the request. If no route matches, Laravel serves the matching file from `public/`. If no file matches either, your fallback route handles the request, or the response is a `404`. -->
続いてルーターがリクエストに一致するルートを探します。一致するルートがなければ、Laravel は `public/` から一致するファイルを配信します。ファイルもなければフォールバックルートがリクエストを処理し、それもなければレスポンスは `404` になります。

<a name="the-route"></a>
<!-- ### The route -->
### The route

<!-- The matched route runs its middleware, then its handler: -->
一致したルートは、ミドルウェアを実行してからハンドラーを実行します。

<!--
1. **The route file's middleware group.** Routes in `src/routes/web.rs` run the middleware in the `web` [middleware group](middleware.md#laravels-default-middleware), which decrypt cookies, start the session, and check the CSRF token. Your application also adds `HandleInertiaRequests` to the `web` group, which shares data with your Inertia pages. Routes in `src/routes/api.rs` run the `api` middleware group instead, which has no middleware until you add some, so API routes have no session or cookies.
2. **The route's own middleware.** These are the [middleware you assign](middleware.md#assigning-middleware-to-routes) to the route or to a route group that contains it, such as `Authenticate`.
3. **The handler.** It does your application's work and returns a response.
-->
1. **ルートファイルのミドルウェアグループ。** `src/routes/web.rs` のルートは、Cookie の復号、セッションの開始、CSRF トークンの検査を行う `web` [middleware group](middleware.md#laravels-default-middleware) を実行します。アプリケーションは、Inertia ページとデータを共有する `HandleInertiaRequests` も `web` グループに追加します。`src/routes/api.rs` のルートは `api` ミドルウェアグループを実行します。このグループには追加するまでミドルウェアがないため、API ルートにはセッションも Cookie もありません。
2. **ルート固有のミドルウェア。** `Authenticate` など、ルートまたはそのルートを含むグループに割り当てる [middleware you assign](middleware.md#assigning-middleware-to-routes) です。
3. **ハンドラー。** アプリケーションの処理を行い、レスポンスを返します。

<a name="sending-the-response"></a>
<!-- ### Sending the response -->
### Sending the response

<!-- The response travels back out through the route's middleware in reverse order, so each one may inspect or change it. When a handler returns an error or panics, Laravel [renders the error](errors.md) as a response first. The route's middleware then see an ordinary response, such as a `404` or `500` page, the same as when the handler succeeds. -->
レスポンスはルートのミドルウェアを逆順に通るため、各ミドルウェアが検査や変更を行えます。ハンドラーがエラーを返すかパニックを起こすと、Laravel はまず [renders the error](errors.md) の仕組みでエラーをレスポンスに変換します。その後、ルートのミドルウェアはハンドラーが成功したときと同じように、`404` や `500` ページなどの通常のレスポンスを受け取ります。

<!-- If a middleware fails or panics instead, the kernel turns that into an error response too. One failing request never takes down the server. Finally, the kernel logs the request with its status and duration and sends the response. -->
ミドルウェアが失敗またはパニックを起こした場合も、カーネルがエラーレスポンスに変換します。一つのリクエストの失敗でサーバー全体が停止することはありません。最後にカーネルがステータスと所要時間を含めてリクエストをログに記録し、レスポンスを送信します。

<a name="focus-on-service-providers"></a>
<!-- ## Where your startup code goes -->
## Where your startup code goes

<!-- Packages take part in each step above through a service provider, which adds their services, routes, middleware, and commands, and can check its setup when the application boots. Your application doesn't need a provider of its own, because `src/app.rs` has the same hooks, such as `with_services` and `booted`, and they always run after every package's provider. Put your application's own startup code there. -->
パッケージはサービスプロバイダを通じて上記の各段階に参加します。プロバイダはサービス、ルート、ミドルウェア、コマンドを追加し、アプリケーションの起動時に設定を検査できます。`src/app.rs` には `with_services` や `booted` など同じフックがあり、必ずすべてのパッケージのプロバイダの後に実行されるため、アプリケーション独自のプロバイダは不要です。アプリケーションの起動処理はここに記述してください。

<!-- If you write a Laravel Rust package that you want to publish and share with the community, you'll use a service provider to set its configuration defaults, add its routes, middleware, and commands, and do anything else your application would do in `src/app.rs`. The [package development guide](packages.md#service-providers) shows you how, and lists each builder with its `src/app.rs` counterpart. -->
公開してコミュニティと共有する Laravel Rust パッケージを作成する場合は、サービスプロバイダを使って設定のデフォルト値を指定し、ルート、ミドルウェア、コマンドを追加するほか、アプリケーションの `src/app.rs` で行う処理を実装します。[package development guide](packages.md#service-providers) ではその方法と、各ビルダに対応する `src/app.rs` の項目を説明しています。
