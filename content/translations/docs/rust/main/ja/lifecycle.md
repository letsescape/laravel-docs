<!-- # Request Lifecycle -->
# Request Lifecycle

<!--
- [Introduction](#introduction)
- [Starting up](#starting-up)
    - [Creating the application](#creating-the-application)
    - [Booting](#booting)
- [Handling a request](#handling-a-request)
    - [The kernel](#the-kernel)
    - [Global middleware and routing](#global-middleware-and-routing)
    - [The route](#the-route)
    - [Sending the response](#sending-the-response)
- [Focus on service providers](#focus-on-service-providers)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Starting up](#starting-up)
    - [Creating the application](#creating-the-application)
    - [Booting](#booting)
- [Handling a request](#handling-a-request)
    - [The kernel](#the-kernel)
    - [Global middleware and routing](#global-middleware-and-routing)
    - [The route](#the-route)
    - [Sending the response](#sending-the-response)
- [Focus on service providers](#focus-on-service-providers)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- You feel more confident with a tool when you understand how it works. This guide gives you a high-level tour of a Laravel application: how it starts, what happens to a request on its way to your handler, and how the response gets back to the browser. Along the way, you'll see where to register services, add middleware, and handle errors. If some of the terms are new, don't worry. Each one links to the guide that covers it, and a rough picture of the whole is enough to start. -->
ツールの仕組みを理解すると、より安心して使えるようになります。このガイドでは、Laravelアプリケーションの全体像を紹介します。どのように起動し、リクエストがハンドラーに届くまでに何が起こり、レスポンスがどのようにブラウザーに戻るのかを説明します。その過程で、サービスの登録、ミドルウェアの追加、エラー処理をどこで行うかもわかります。初めて見る用語があっても心配はいりません。各用語には、それを解説するガイドへのリンクがあり、まずは全体像を大まかにつかめれば十分です。

<a name="starting-up"></a>
<!-- ## Starting up -->
## Starting up

<a name="creating-the-application"></a>
<!-- ### Creating the application -->
### Creating the application

<!-- You describe your application in `src/app.rs`, where the `configure` function calls `Application::configure()`. The builder collects your providers, routes, middleware, and other settings, but nothing runs yet. The `main` function in `src/main.rs` calls `run` on the builder: -->
アプリケーションは`src/app.rs`に記述します。ここでは`configure`関数が`Application::configure()`を呼び出します。ビルダーはプロバイダー、ルート、ミドルウェア、その他の設定を収集しますが、この時点ではまだ何も実行されません。`src/main.rs`内の`main`関数が、ビルダーの`run`を呼び出します。

```rust
use std::process::ExitCode;

fn main() -> ExitCode {
    app::configure().run()
}
```

<!-- Your tests call `create` instead, through the `app::create` function in `src/app.rs`. Either way, Laravel puts the application together in this order: -->
テストでは代わりに、`src/app.rs`内の`app::create`関数を通じて`create`を呼び出します。どちらの場合も、Laravelは次の順序でアプリケーションを組み立てます。

<!--
1. **Configuration.** Laravel reads your environment variables and `.env` file. [Service providers](providers.md) set their defaults, then your [config files](configuration.md#config-files) run, so your values override a package's.
2. **Providers register.** Each package's provider registers its services and adds its routes, middleware, commands, and other definitions.
3. **Your application registers.** Laravel finds your [service functions](container.md#service-functions), listeners, and commands. Then your `with_services`, `with_routing`, `with_middleware`, and other callbacks in `src/app.rs` run, after every provider.
4. **Laravel checks the result.** A mistake such as an invalid environment variable, two routes that conflict, or a task scheduled for a command that doesn't exist stops the application, and the error lists every problem of its kind.
-->
1. **設定。** Laravelは環境変数と`.env`ファイルを読み込みます。[Service providers](providers.md)がデフォルト値を設定した後に[config files](configuration.md#config-files)が実行されるため、自分で指定した値がパッケージの値を上書きします。
2. **プロバイダーの登録。** 各パッケージのプロバイダーが、そのサービスを登録し、ルート、ミドルウェア、コマンド、その他の定義を追加します。
3. **アプリケーションの登録。** Laravelはアプリケーションの[service functions](container.md#service-functions)、リスナー、コマンドを検出します。その後、すべてのプロバイダーの処理が終わってから、`src/app.rs`内の`with_services`、`with_routing`、`with_middleware`、その他のコールバックが実行されます。
4. **Laravelによる結果の確認。** 無効な環境変数、競合する2つのルート、存在しないコマンドに対してスケジュールされたタスクなどの誤りがあると、アプリケーションは停止し、エラーには同種の問題がすべて列挙されます。

<!-- These steps run in every test too, so a mistake in your routes fails your test suite instead of a request in production. -->
これらの手順はすべてのテストでも実行されるため、ルートに誤りがあると、本番環境でリクエストが失敗する代わりに、テストスイートが失敗します。

<a name="booting"></a>
<!-- ### Booting -->
### Booting

<!-- Next, the application boots. Every provider's `boot` method runs, followed by the `booted` callbacks in `src/app.rs`. The application boots once, before it serves its first request or runs a command, and every request and command after that shares its [services](container.md#services-are-shared). If a boot hook returns an error, the application stops before it handles anything. -->
次に、アプリケーションが起動します。すべてのプロバイダーの`boot`メソッドが実行され、その後に`src/app.rs`内の`booted`コールバックが実行されます。アプリケーションの起動は、最初のリクエストを処理するか、コマンドを実行する前に一度だけ行われ、それ以降のすべてのリクエストとコマンドはアプリケーションの[services](container.md#services-are-shared)を共有します。起動フックがエラーを返すと、アプリケーションは何も処理する前に停止します。

<!-- Booting doesn't build your services. Laravel builds each one the first time something asks for it, such as a handler's `Inject<T>` argument, and shares it from then on. -->
起動時にサービスが構築されるわけではありません。Laravelは、ハンドラーの`Inject<T>`引数などから初めて要求されたときに各サービスを構築し、それ以降はそのサービスを共有します。

<!-- Once the application boots, `run` serves it, on `127.0.0.1:8000` by default. When you name a [console command](console.md), such as `cargo run -- route:list`, `run` runs that command instead, with the same configuration and services. -->
アプリケーションが起動すると、`run` がデフォルトで `127.0.0.1:8000` 上でアプリケーションを提供します。`cargo run -- route:list` などの [console command](console.md) を指定すると、`run` は代わりに同じ設定とサービスでそのコマンドを実行します。

<a name="handling-a-request"></a>
<!-- ## Handling a request -->
## Handling a request

<a name="the-kernel"></a>
<!-- ### The kernel -->
### The kernel

<!-- Every request first enters Laravel's HTTP kernel. To the server, the kernel is your whole application: it receives a request and returns a response. The kernel removes forwarded headers unless the request came through a [trusted proxy](middleware.md#trusting-proxies). It gives the request a [request ID](logging.md#request-ids) for your logs, and a [context](context.md), which helpers such as `laravel::config()` and `laravel::url::route` read. -->
すべてのリクエストは、まず Laravel の HTTP カーネルに入ります。サーバーにとって、カーネルはアプリケーション全体です。リクエストを受け取り、レスポンスを返します。カーネルは、リクエストが [trusted proxy](middleware.md#trusting-proxies) を経由していない限り、転送ヘッダーを削除します。また、ログ用の [request ID](logging.md#request-ids) と、`laravel::config()` や `laravel::url::route` などのヘルパーが読み取る [context](context.md) をリクエストに付与します。

<a name="global-middleware-and-routing"></a>
<!-- ### Global middleware and routing -->
### Global middleware and routing

<!-- Next, the request passes through the global [middleware](middleware.md), which run on every request. They reject hosts your application doesn't serve, answer CORS requests, and trim the strings in form input. They run before routing, so [method spoofing](routing.md#form-method-spoofing) can turn an HTML form's `POST` into the `PUT` or `DELETE` your route expects. -->
次に、リクエストは、すべてのリクエストで実行されるグローバルな [middleware](middleware.md) を通過します。これらは、アプリケーションがサービスを提供していないホストを拒否し、CORS リクエストに応答し、フォーム入力の文字列の前後にある空白を除去します。ルーティングの前に実行されるため、[method spoofing](routing.md#form-method-spoofing) は HTML フォームの `POST` を、ルートが想定する `PUT` または `DELETE` に変換できます。

<!-- Then the router finds the route that matches the request. If no route matches, Laravel serves the matching file from `public/`. If no file matches either, your fallback route handles the request, or the response is a `404`. -->
その後、ルーターはリクエストに一致するルートを探します。一致するルートがない場合、Laravel は `public/` から一致するファイルを提供します。一致するファイルもない場合は、フォールバックルートがリクエストを処理するか、レスポンスが `404` になります。

<a name="the-route"></a>
<!-- ### The route -->
### The route

<!-- The matched route runs its middleware, then its handler: -->
一致したルートはミドルウェアを実行し、その後にハンドラーを実行します。

<!--
1. **The route file's group.** Routes in your web route file run the `web` group, which decrypts cookies, starts the session, and checks the CSRF token. In the skeleton, the group also shares data with your Inertia pages. Routes in your API route file run the `api` group.
2. **The route's own middleware.** These are the [middleware you assign](middleware.md#assigning-middleware-to-routes) to the route or to a route group that contains it, such as `Authenticate`.
3. **The handler.** It does your application's work and returns a response.

<a name="sending-the-response"></a>
-->
1. **ルートファイルのグループ。** Web ルートファイル内のルートは `web` グループを実行します。このグループは Cookie を復号し、セッションを開始し、CSRF トークンを検証します。スケルトンでは、このグループは Inertia ページとのデータ共有も行います。API ルートファイル内のルートは `api` グループを実行します。
2. **ルート固有のミドルウェア。** これらは、`Authenticate` など、ルートまたはそのルートを含むルートグループに [middleware you assign](middleware.md#assigning-middleware-to-routes) です。
3. **ハンドラー。** アプリケーションの処理を行い、レスポンスを返します。

<a name="sending-the-response"></a>
<!-- ### Sending the response -->
### Sending the response

<!-- The response travels back out through the route's middleware in reverse order, so each one may inspect or change it. When a handler returns an error or panics, Laravel [renders the error](errors.md) as a response first, so the route's middleware see a finished response, as they would for any other. -->
レスポンスはルートのミドルウェアを逆順に通って戻るため、各ミドルウェアはレスポンスを検査したり変更したりできます。ハンドラーがエラーを返すかパニックを起こすと、Laravel はまずレスポンスとして [renders the error](errors.md)。そのため、ルートのミドルウェアは、ほかのレスポンスと同様に完成したレスポンスを受け取ります。

<!-- The kernel renders any error or panic that reaches it the same way, so one failing request never takes down the server. Finally, the kernel logs the request with its status and duration and sends the response. -->
カーネルは、そこに到達したエラーやパニックをすべて同じ方法でレンダリングするため、1 つのリクエストが失敗してもサーバーが停止することはありません。最後に、カーネルはリクエストをステータスと処理時間とともにログに記録し、レスポンスを送信します。

<a name="focus-on-service-providers"></a>
<!-- ## Focus on service providers -->
## Focus on service providers

<!-- Packages take part in each step above through a service provider, which adds their services, routes, middleware, and commands, and can check its setup when the application boots. Your application doesn't need a provider of its own, because `src/app.rs` has the same hooks, such as `with_services` and `booted`, and they always run after every package's provider. Put your application's own startup code there. [Service providers](providers.md) lists each hook and its `src/app.rs` counterpart. -->
パッケージは、サービスプロバイダーを通じて上記の各ステップに参加します。サービスプロバイダーは、パッケージのサービス、ルート、ミドルウェア、コマンドを追加し、アプリケーションの起動時にその設定を確認できます。アプリケーションに独自のプロバイダーは必要ありません。`src/app.rs` には `with_services` や `booted` などの同じフックがあり、それらは常にすべてのパッケージのプロバイダーの後に実行されるためです。アプリケーション独自の起動コードはそこに配置してください。[Service providers](providers.md) には、各フックとそれに対応する `src/app.rs` が一覧で示されています。
