<!-- # Request Lifecycle -->
# Request Lifecycle

- [Introduction](#introduction)
- [Starting up](#starting-up)
    - [Creating the application](#creating-the-application)
    - [Running a command](#running-a-command)
- [Handling a request](#handling-a-request)
    - [The kernel](#the-kernel)
    - [Global middleware and routing](#global-middleware-and-routing)
    - [The route](#the-route)
    - [Sending the response](#sending-the-response)
- [Shutting down](#shutting-down)
- [Where your startup code goes](#where-your-startup-code-goes)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- You feel more confident with a tool when you understand how it works. This guide gives you a high-level tour of a Laravel application: how it starts, what happens to a request on its way to your handler, and how the response gets back to the browser. Along the way, you'll see where to build services, add middleware, and handle errors. If some of the terms are new, don't worry. Each one links to the guide that covers it, and a rough picture of the whole is enough to start. -->
仕組みを理解すれば、ツールをより安心して使えます。このガイドではLaravelアプリケーションの起動、リクエストがハンドラーに届くまで、レスポンスがブラウザーへ戻るまでを概観します。サービスを構築し、ミドルウェアを追加し、エラーを処理する場所も確認します。知らない用語があっても心配はいりません。それぞれの解説へリンクしており、最初は全体像を大まかに理解すれば十分です。

<a name="starting-up"></a>
<!-- ## Starting up -->
## Starting up

<a name="creating-the-application"></a>
<!-- ### Creating the application -->
### Creating the application

<!-- You describe your application in `bootstrap/app.go`, where the `Options` function returns a `laravel.Options` value. The options list your routes, middleware, migrations, commands, and other settings, but nothing runs yet. The `main` function in `main.go` passes them to `laravel.Run`: -->
`bootstrap/app.go` でアプリケーションを定義し、`Options` が `laravel.Options` を返します。ルート、ミドルウェア、マイグレーション、コマンドなどを列挙しますが、まだ実行しません。`main.go` の `main` がこれを `laravel.Run` へ渡します。

```go
func main() {
	laravel.Run(bootstrap.Options())
}
```

<!-- Before it builds your application, `laravel.Run` copies variables from your `.env` file into the process's environment. That way, a library that calls `os.Getenv` can read them as soon as `services.New` runs. -->
`laravel.Run`はアプリケーションを構築する前に、`.env`ファイルの変数をプロセスの環境にコピーします。これにより、`os.Getenv`を呼び出すライブラリは、`services.New`の実行直後からそれらの変数を読み取れます。

<!-- Your tests build the same application from the same options, through the `tests.New` function in `tests/tests.go`. -->
テストも `tests/tests.go` の `tests.New` を通じ、同じオプションから同じアプリケーションを作ります。

<!-- Whether your application is serving requests or running a test, Laravel puts it together in this order: -->
リクエスト処理でもテストでも、Laravelは次の順で組み立てます。

<!--
1. **Configuration.** Laravel finds your application's root directory, reads your [configuration](configuration.md) from the environment and your `.env` file, and runs your [`Configure`](configuration.md#changing-laravels-configuration) function, if you have one, for settings an environment variable can't hold well, such as a second database.
2. **Packages register.** Each of your [packages](packages.md) sees your final configuration and adds its routes, middleware, views, migrations, and commands.
3. **Your application registers.** If you provide a `Register` function in `bootstrap/app.go`, Laravel calls it after your packages so you can add custom stores, mailers, queue connections, or OAuth providers using `app.Env()`. Laravel then builds its [default middleware](middleware.md#laravels-default-middleware), lets your packages change the lists, and passes them to your `Middleware` function, so your changes come last. Your route files in `routes/` run after your packages' routes. Laravel also prepares the [database](database.md), cache, sessions, and queue that your configuration describes, though it doesn't connect to the database until the first query.
4. **Laravel checks the result.** A mistake such as an invalid environment variable or two routes that answer the same request stops the application. Laravel lists every problem at once, and `laravel.Run` prints them and exits before your application accepts a single request.
-->
1. **設定。** ルートディレクトリを特定し、環境と `.env` から [configuration](configuration.md) を読みます。第2データベースなど環境変数だけでは扱いにくい設定用に [`Configure`](configuration.md#changing-laravels-configuration) があれば実行します。
2. **パッケージ登録。** 各 [packages](packages.md) は最終設定を参照し、ルート、ミドルウェア、ビュー、マイグレーション、コマンドを追加します。
3. **アプリケーション登録。** `bootstrap/app.go` の `Register` はパッケージの後に呼ばれ、`app.Env()` を使い独自ストア、メーラー、キュー接続、OAuthプロバイダーを追加できます。その後 [default middleware](middleware.md#laravels-default-middleware) を作り、パッケージの変更後に `Middleware` へ渡すので、アプリケーションの変更が最後です。`routes/` もパッケージのルート後に実行します。[database](database.md)、キャッシュ、セッション、キューも準備しますが、DB接続は最初のクエリまで行いません。
4. **結果の検査。** 不正な環境変数や同じ要求に応答する重複ルートなどがあると停止します。全問題を列挙し、`laravel.Run` が表示して、リクエストを受け付ける前に終了します。

<!-- Finally, Laravel calls `services.New`, which builds your application's own [services](services.md), such as the clients for the APIs it calls. It builds them once, and every request, job, and command shares them from then on. -->
最後に `services.New` がAPIクライアントなど独自の [services](services.md) を作ります。一度作成し、以後すべてのリクエスト、ジョブ、コマンドが共有します。

<!-- Laravel keeps none of the application's state in global variables. Instead, it puts the application in the [context](context.md) of each request, job, and command it runs. That's why each of your tests may build an application of its own, with its own routes, sessions, and configuration, and run in parallel with the others. -->
Laravelは状態をグローバル変数に持たず、各リクエスト、ジョブ、コマンドの [context](context.md) に格納します。そのため各テストが独自のルート、セッション、設定を持つアプリケーションを作り、並列実行できます。

<a name="running-a-command"></a>
<!-- ### Running a command -->
### Running a command

<!-- Once the application is built, `laravel.Run` makes your application's logger the default `slog` logger and reads the command name from the command line. -->
アプリケーションの構築後、`laravel.Run`はアプリケーションのロガーをデフォルトの`slog`ロガーに設定し、コマンドラインからコマンド名を読み取ります。

<!-- With no command name, `laravel.Run` runs `serve`, which serves your application on `127.0.0.1:8000` by default. When you name a [console command](console.md), such as `laravel route:list` or one your application defines, `laravel.Run` runs that command instead, with the same configuration, database, and services. -->
名前がなければ `laravel.Run` は `serve` を実行し、標準で `127.0.0.1:8000` で配信します。`laravel route:list` や独自の [console command](console.md) を指定すると、`laravel.Run` は同じ設定、DB、サービスでそのコマンドを実行します。

<a name="handling-a-request"></a>
<!-- ## Handling a request -->
## Handling a request

<a name="the-kernel"></a>
<!-- ### The kernel -->
### The kernel

<!-- Every request first enters Laravel's HTTP kernel. Go's HTTP server calls your application with a standard `*http.Request`, and the kernel wraps it in a [`web.Request`](requests.md). The kernel reads the visitor's address and scheme from the `X-Forwarded-*` headers only when the request came through a [trusted proxy](middleware.md#trusting-proxies). It gives the request a [request ID](logging.md#request-ids) for your logs, and drops a trailing slash from the path, so `/users/` reaches the route for `/users`. It also puts the application in the request's [context](context.md#where-each-context-comes-from), so the code you pass `r` to reaches your configuration, database, and services. -->
全リクエストはまずHTTPカーネルに入ります。Goサーバーからの `*http.Request` を [`web.Request`](requests.md) で包み、[trusted proxy](middleware.md#trusting-proxies) 経由の場合だけ `X-Forwarded-*` からアドレスとスキームを読みます。ログ用 [request ID](logging.md#request-ids) を付け、末尾スラッシュを除いて `/users/` を `/users` に一致させます。[context](context.md#where-each-context-comes-from) にアプリケーションを置き、`r` を受け取るコードから設定、DB、サービスへアクセスできるようにします。

<!-- If your application has a [health route](routing.md#the-health-route), such as `/up`, the kernel answers it at this point, before any middleware runs. -->
`/up` など [health route](routing.md#the-health-route) があれば、ミドルウェアより前に応答します。

<a name="global-middleware-and-routing"></a>
<!-- ### Global middleware and routing -->
### Global middleware and routing

<!-- Next, the request passes through the global [middleware](middleware.md), which run on every request. They add security headers, reject hosts your application doesn't serve, answer CORS requests, and trim the strings in form input. They run before routing, so [method spoofing](routing.md#form-method-spoofing) can turn an HTML form's `POST` into the `PUT` or `DELETE` your route expects. -->
次に全要求で動くグローバル [middleware](middleware.md) を通ります。セキュリティヘッダー、ホスト拒否、CORS応答、フォーム文字列のトリムを行います。ルーティング前なので、[method spoofing](routing.md#form-method-spoofing) でフォームの `POST` を `PUT` や `DELETE` に変換できます。

<!-- Then the router finds the route that matches the request. If routes match the path but none of them accepts the request's method, the response is a `405`. If no route matches at all, Laravel serves the matching file from `public/`. If no file matches either, your [fallback route](routing.md#fallback-routes) handles the request, or the response is a `404`. -->
ルーターが一致するルートを探します。パスだけ一致してメソッドが合わなければ `405`、一致がなければ `public/` のファイルを提供します。ファイルもなければ [fallback route](routing.md#fallback-routes) が処理するか `404` を返します。

<a name="the-route"></a>
<!-- ### The route -->
### The route

<!-- Once Laravel has the route, the route's [timeout](routing.md#timeouts) starts, and the request runs through the route's middleware, then its handler: -->
ルート決定後に [timeout](routing.md#timeouts) が始まり、ルートのミドルウェアとハンドラーを通ります。

<!--
1. **The route file's middleware group.** Routes in `routes/web.go` run the middleware in the `web` [middleware group](middleware.md#laravels-default-middleware), which decrypt cookies, start the session, and check the CSRF token. Your application also adds session authentication and the Inertia middleware to the `web` group in `bootstrap/app.go`. Routes in `routes/api.go` run the `api` middleware group instead.
2. **The route's own middleware.** These are the [middleware you assign](middleware.md#assigning-middleware-to-routes) to the route or to a route group that contains it, such as `auth.Authenticate`.
3. **The handler.** Laravel reads the request's body first, so a body that's malformed or [too large](routing.md#request-limits) fails before your code sees it. Then your [handler](handlers.md) does your application's work and returns a `*web.Response`.

<a name="sending-the-response"></a>
-->
1. **ルートファイルのミドルウェアグループ。** `routes/web.go`内のルートは`web` [middleware group](middleware.md#laravels-default-middleware)のミドルウェアを実行します。これらのミドルウェアはCookieを復号し、セッションを開始し、CSRFトークンを検証します。また、アプリケーションは`bootstrap/app.go`内の`web`グループにセッション認証とInertiaミドルウェアを追加します。`routes/api.go`内のルートは、代わりに`api`ミドルウェアグループを実行します。
2. **ルート独自のミドルウェア。** これらは、`auth.Authenticate`のように、ルートまたはそのルートを含むルートグループに自分で割り当てるミドルウェアです（[middleware you assign](middleware.md#assigning-middleware-to-routes)）。
3. **ハンドラ。** Laravelは最初にリクエストのボディを読み取るため、ボディの形式が不正な場合やボディが大きすぎる場合（[too large](routing.md#request-limits)）は、コードに渡される前に失敗します。その後、[handler](handlers.md)がアプリケーションの処理を実行し、`*web.Response`を返します。

<a name="sending-the-response"></a>
<!-- ### Sending the response -->
### Sending the response

<!-- The response travels back out through the route's middleware in reverse order, so each one may inspect or change its status, headers, and cookies. When a handler returns `web.Fail(err)` or panics, Laravel [renders the error](errors.md) as a response first. The route's middleware then see an ordinary response, such as a `404` or `500` page, the same as when the handler succeeds. -->
レスポンスは逆順にミドルウェアを通り、状態、ヘッダー、Cookieを検査、変更できます。`web.Fail(err)` やpanicは先にエラー応答へ変換され（[renders the error](errors.md)）、ミドルウェアには成功時と同じく通常の `404` や `500` が届きます。

<!-- If a middleware fails or panics instead, Laravel turns that into an error response too. One failing request never takes down the server. -->
ミドルウェアの失敗やpanicもエラー応答に変換します。1件の失敗でサーバー全体は停止しません。

<!-- Once the outermost middleware returns, the kernel runs any registered [`laravel.OnFinish`](context.md#finish-callbacks) callbacks and writes the response. The session has been saved by then, so a [streamed response](responses.md#streamed-responses) or a file starts sending only after that. Finally, the kernel runs the functions the handler registered with [`r.AfterResponse`](context.md#running-work-after-the-response), and logs the request with its status and duration. -->
最も外側のミドルウェアが処理を返すと、カーネルは登録されている[`laravel.OnFinish`](context.md#finish-callbacks)コールバックを実行し、レスポンスを書き出します。その時点ですでにセッションは保存されているため、[streamed response](responses.md#streamed-responses)やファイルの送信はその後に開始されます。最後に、カーネルはハンドラが[`r.AfterResponse`](context.md#running-work-after-the-response)で登録した関数を実行し、リクエストをステータスと処理時間とともにログに記録します。

<a name="shutting-down"></a>
<!-- ## Shutting down -->
## Shutting down

<!-- When the server receives `SIGTERM`, or you press Ctrl+C, it stops accepting new connections, closes open [event streams](responses.md#event-streams), and waits up to `SERVER_SHUTDOWN_TIMEOUT` (20 seconds by default) for requests, [ticks](tasks.md#ticks), and [background work](context.md#background-work) to finish before running ticks marked `RunOnShutdown`. To learn more, check out the deployment guide's section on [stopping gracefully](deployment.md#stopping-gracefully). -->
`SIGTERM` またはCtrl+Cで新規接続を停止し、開いた [event streams](responses.md#event-streams) を閉じます。`SERVER_SHUTDOWN_TIMEOUT`（標準20秒）まで要求、[ticks](tasks.md#ticks)、[background work](context.md#background-work) の終了を待ち、`RunOnShutdown` のtickを実行します。詳細は [stopping gracefully](deployment.md#stopping-gracefully) を参照してください。

<a name="where-your-startup-code-goes"></a>
<!-- ## Where your startup code goes -->
## Where your startup code goes

<!-- Packages take part in each step above through their `Register` method, which adds their routes, middleware, services, and commands, and can [check their setup](packages.md#checks-at-startup) when the application starts. Your application doesn't need a package of its own, because the options in `bootstrap/app.go` have the same hooks, such as `Configure`, `Register`, `Middleware`, and `Services`, and Laravel always applies them after every package. Put your application's own startup code there. -->
パッケージは `Register` でルート、ミドルウェア、サービス、コマンドを追加し、起動時検査（[check their setup](packages.md#checks-at-startup)）も行います。`bootstrap/app.go` にも `Configure`、`Register`、`Middleware`、`Services` があり、常に全パッケージ後に適用するため、アプリケーション自身をパッケージ化する必要はありません。独自の起動処理はここに置きます。

<!-- If you write a Laravel package that you want to publish and share with the community, you'll implement `Register` to read the package's settings from the environment, add its routes, middleware, and commands, and do anything else your application would do in `bootstrap/app.go`. The [package development guide](packages.md) shows you how. -->
公開するLaravelパッケージでは `Register` で環境設定を読み、ルート、ミドルウェア、コマンドなど `bootstrap/app.go` 相当の処理を実装します。[package development guide](packages.md) で説明しています。
