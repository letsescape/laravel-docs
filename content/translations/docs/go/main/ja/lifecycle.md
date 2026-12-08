<!-- # Request lifecycle -->
# Request lifecycle

<!--
- [Introduction](#introduction)
- [Starting up](#starting-up)
    - [Building the application](#building-the-application)
    - [Running a command](#running-a-command)
    - [Commands of your own](#commands-of-your-own)
- [Handling a request](#handling-a-request)
    - [The kernel](#the-kernel)
    - [Global middleware and routing](#global-middleware-and-routing)
    - [The route](#the-route)
    - [Sending the response](#sending-the-response)
- [Shutting down](#shutting-down)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Starting up](#starting-up)
    - [Building the application](#building-the-application)
    - [Running a command](#running-a-command)
    - [Commands of your own](#commands-of-your-own)
- [Handling a request](#handling-a-request)
    - [The kernel](#the-kernel)
    - [Global middleware and routing](#global-middleware-and-routing)
    - [The route](#the-route)
    - [Sending the response](#sending-the-response)
- [Shutting down](#shutting-down)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- You feel more confident with a tool when you understand how it works. This guide gives you a high-level tour of a Laravel application: how it starts, what happens to a request on its way to your handler, and how the response gets back to the browser. When something surprises you, such as middleware that runs earlier than you expected, you'll know where to look. If some of the terms are new, don't worry. Each one links to the guide that covers it, and a rough picture of the whole is enough to start. -->
ツールの仕組みを理解すると、より安心して使えるようになります。このガイドでは、Laravelアプリケーションの全体像を紹介します。どのように起動するのか、リクエストがハンドラーに届くまでに何が起きるのか、そしてレスポンスがどのようにブラウザーに戻るのかを説明します。ミドルウェアが予想より早く実行されるなど、意外なことが起きたときにも、どこを調べればよいかわかるようになります。初めて見る用語があっても心配はいりません。それぞれに詳しいガイドへのリンクがあり、まずは全体像を大まかにつかめれば十分です。

<a name="starting-up"></a>
<!-- ## Starting up -->
## Starting up

<a name="building-the-application"></a>
<!-- ### Building the application -->
### Building the application

<!-- Every Laravel application starts in `main.go`, which passes the options from `bootstrap/app.go` to `laravel.Run`. `Run` builds the application with `laravel.New`, which does all the startup work that can fail, in this order: -->
すべてのLaravelアプリケーションは`main.go`から始まり、そこで`bootstrap/app.go`のオプションを`laravel.Run`に渡します。`Run`は`laravel.New`を使ってアプリケーションを構築し、その際、失敗する可能性のある起動処理をすべて次の順序で実行します。

<!--
1. It finds your application's root directory, and reads your [configuration](configuration.md) from the environment and your `.env` file.
2. It calls each of your [packages](packages.md), which add their routes, middleware, views, migrations, and commands. Then it calls your [`Configure`](configuration.md#changing-laravels-configuration) function, if you have one, so your changes to the configuration come after your packages' defaults.
3. It prepares the [database](database.md) that `DATABASE_URL` names, using the driver that your options list, and sets up the cache, sessions, queue, mail, and storage that your configuration describes. Laravel doesn't connect to the database or Redis until the first query, so a command such as `route:list` runs without them.
4. It builds the [default middleware](middleware.md#laravels-default-middleware), lets your packages change the lists, and then passes them to your `Middleware` function, so your changes come last.
5. It calls your packages' route functions and your route files, which register your routes. Then it checks that your routes and middleware work together, such as that no two routes answer the same request.
6. It calls `services.New`, which builds your application's own [services](structure.md#the-services-directory) from your settings.
-->
1. アプリケーションのルートディレクトリを見つけ、環境と`.env`ファイルから[configuration](configuration.md)を読み込みます。
2. 各[packages](packages.md)を呼び出し、それぞれのルート、ミドルウェア、ビュー、マイグレーション、コマンドを追加します。その後、[`Configure`](configuration.md#changing-laravels-configuration)関数があれば呼び出すため、設定への変更はパッケージのデフォルト設定の後に適用されます。
3. オプションに指定されたドライバーを使って、`DATABASE_URL`で指定された[database](database.md)を準備し、設定に記述されたキャッシュ、セッション、キュー、メール、ストレージをセットアップします。Laravelは最初のクエリまでデータベースやRedisに接続しないため、`route:list`などのコマンドはそれらがなくても実行できます。
4. [default middleware](middleware.md#laravels-default-middleware)を構築し、パッケージがそのリストを変更できるようにしてから、`Middleware`関数に渡すため、あなたの変更が最後に適用されます。
5. パッケージのルート関数とルートファイルを呼び出し、ルートを登録します。その後、同じリクエストに応答するルートが2つないかなど、ルートとミドルウェアが連携して動作することを確認します。
6. `services.New`を呼び出し、設定からアプリケーション独自の[services](structure.md#the-services-directory)を構築します。

<!-- When `laravel.New` finds a problem, such as an invalid setting or two routes that answer the same request, it returns an error that lists every problem at once, and `laravel.Run` prints the error and exits. A mistake stops your application before it accepts a single request, rather than when a visitor reaches the broken page. -->
`laravel.New`が無効な設定や同じリクエストに応答する2つのルートなどの問題を見つけると、すべての問題を一度に列挙したエラーを返し、`laravel.Run`がそのエラーを出力して終了します。誤りがあると、訪問者が壊れたページにアクセスしたときではなく、リクエストを1つでも受け付ける前にアプリケーションが停止します。

<!-- The application that `laravel.New` returns is an `http.Handler`, and Laravel keeps none of its state in global variables. Instead, Laravel puts the application in the [context](context.md) of each request, job, and command it runs. So each of your tests may build an application of its own, with its own routes, sessions, and configuration, and your tests may run in parallel. -->
`laravel.New`が返すアプリケーションは`http.Handler`であり、Laravelはその状態をグローバル変数に一切保持しません。代わりに、Laravelは実行する各リクエスト、ジョブ、コマンドの[context](context.md)にアプリケーションを格納します。そのため、各テストで独自のルート、セッション、設定を持つアプリケーションを構築でき、テストを並列に実行できます。

<a name="running-a-command"></a>
<!-- ### Running a command -->
### Running a command

<!-- Once the application is built, `Run` reads the command name from the command line. With no command name, it runs `serve`, which listens on `SERVER_HOST` and `SERVER_PORT` and answers requests until the process is told to stop. Most other [commands](console.md), such as `migrate` and `route:list`, do their work and exit. The [queue worker](queues.md#running-the-worker), `queue:work`, and the [local scheduler](scheduling.md#running-the-scheduler-locally), `schedule:work`, keep running until they're told to stop, as `serve` does. -->
アプリケーションの構築が完了すると、`Run`はコマンドラインからコマンド名を読み取ります。コマンド名がない場合は`serve`を実行します。これは`SERVER_HOST`と`SERVER_PORT`で待ち受け、プロセスに停止の指示があるまでリクエストに応答します。`migrate`や`route:list`など、その他のほとんどの[commands](console.md)は、処理を実行して終了します。[queue worker](queues.md#running-the-worker)である`queue:work`と、[local scheduler](scheduling.md#running-the-scheduler-locally)である`schedule:work`は、`serve`と同様に、停止の指示があるまで実行を続けます。

<!-- Before it runs the command, `Run` makes your application's logger the default `slog` logger. It also copies the variables from your `.env` file into the process's environment, so a library that reads the environment itself sees them too. -->
コマンドを実行する前に、`Run`はアプリケーションのロガーをデフォルトの`slog`ロガーに設定します。また、`.env`ファイルの変数をプロセスの環境にコピーするため、環境を直接読み取るライブラリからもそれらを参照できます。

<a name="commands-of-your-own"></a>
<!-- ### Commands of your own -->
### Commands of your own

<!-- Not every task starts with a web request. For example, you may need to delete stale drafts every night, or fix a few rows in production. Create a command for the task with `make:command`, which adds the command to the `commands.All` list that `bootstrap/app.go` registers. Your application then runs the command by name, and the command uses the same configuration and database as your routes: -->
すべてのタスクが Web リクエストから始まるわけではありません。たとえば、古い下書きを毎晩削除したり、本番環境で数行を修正したりする必要があるかもしれません。`make:command` でタスク用のコマンドを作成すると、`bootstrap/app.go` が登録する `commands.All` リストにそのコマンドが追加されます。その後、アプリケーションは名前を指定してコマンドを実行し、そのコマンドはルートと同じ設定とデータベースを使用します:

```shell
go run . make:command posts:prune
go run . posts:prune
```

<!-- When the process is told to stop, Laravel cancels the command's context, so the command may finish the work in hand and return. To learn how to write and test commands, check out the [console guide](console.md). -->
プロセスに停止が指示されると、Laravel はコマンドのコンテキストをキャンセルするため、コマンドは進行中の作業を終えてリターンできます。コマンドの作成方法とテスト方法については、[console guide](console.md) を参照してください。

<a name="handling-a-request"></a>
<!-- ## Handling a request -->
## Handling a request

<a name="the-kernel"></a>
<!-- ### The kernel -->
### The kernel

<!-- Every request first enters Laravel's HTTP kernel. Go's HTTP server calls your application with a standard `*http.Request`, and the kernel wraps it in a [`web.Request`](requests.md). Before any middleware runs, the kernel prepares the request: -->
すべてのリクエストは、まず Laravel の HTTP カーネルに入ります。Go の HTTP サーバーは標準の `*http.Request` を渡してアプリケーションを呼び出し、カーネルはそれを [`web.Request`](requests.md) でラップします。ミドルウェアが実行される前に、カーネルはリクエストを準備します:

<!--
- It puts the application in the request's [context](context.md#the-application), so the code you pass `r` to reaches your configuration, database, and services.
- It gives the request an [ID](logging.md#request-ids), or keeps the one in the `X-Request-Id` header that your load balancer set.
- It works out the visitor's address and scheme. When the request came through a [proxy you trust](middleware.md#trusting-proxies), the kernel reads them from the `X-Forwarded-*` headers.
- It drops a trailing slash from the path, so `/users/` reaches the route for `/users`.
- It limits the size of the request's body, as the routing guide's section on [request limits](routing.md#request-limits) describes.
-->
- アプリケーションをリクエストの [context](context.md#the-application) に格納し、`r` を渡したコードから設定、データベース、サービスにアクセスできるようにします。
- リクエストに [ID](logging.md#request-ids) を付与するか、ロードバランサーが設定した `X-Request-Id` ヘッダー内の値を保持します。
- 訪問者のアドレスとスキームを特定します。リクエストが [proxy you trust](middleware.md#trusting-proxies) を経由した場合、カーネルは `X-Forwarded-*` ヘッダーからそれらを読み取ります。
- パスの末尾のスラッシュを削除し、`/users/` が `/users` のルートに到達するようにします。
- ルーティングガイドの [request limits](routing.md#request-limits) のセクションで説明されているように、リクエストボディのサイズを制限します。

<!-- The kernel answers a request for the [health route](routing.md#the-health-route) itself, before any middleware runs. -->
カーネルは、ミドルウェアが実行される前に、[health route](routing.md#the-health-route) へのリクエストに自ら応答します。

<a name="global-middleware-and-routing"></a>
<!-- ### Global middleware and routing -->
### Global middleware and routing

<!-- Next, the request passes through the global [middleware](middleware.md), which run on every request, before Laravel picks a route. Two of them need to run that early. `SpoofMethods` turns an HTML form's `POST` into the `PUT` or `DELETE` that the form asked for, which decides which route matches. `HandleCORS` answers a browser's CORS preflight request, which has no route of its own. -->
次に、Laravel がルートを選択する前に、リクエストはすべてのリクエストで実行されるグローバルな [middleware](middleware.md) を通過します。そのうち 2 つは、この早い段階で実行する必要があります。`SpoofMethods` は HTML フォームの `POST` を、そのフォームが要求した `PUT` または `DELETE` に変換し、これによって一致するルートが決まります。`HandleCORS` は、専用のルートを持たないブラウザーの CORS プリフライトリクエストに応答します。

<!-- Then the router finds the route that matches the request. If routes match the path but none of them accepts the request's method, Laravel answers with a `405`. If no route matches at all, Laravel serves the matching file from `public`. If no file matches either, your [fallback route](routing.md#fallback-routes) handles the request, or the response is a `404`. -->
続いて、ルーターがリクエストに一致するルートを探します。パスに一致するルートがあっても、リクエストのメソッドを受け付けるルートがなければ、Laravel は `405` を返します。一致するルートがまったくなければ、Laravel は `public` から一致するファイルを配信します。一致するファイルもなければ、[fallback route](routing.md#fallback-routes) がリクエストを処理するか、レスポンスは `404` になります。

<a name="the-route"></a>
<!-- ### The route -->
### The route

<!-- Once Laravel has the route, the route's [timeout](routing.md#timeouts) starts, and the request runs through the route's middleware, then its handler: -->
Laravel がルートを特定すると、そのルートの [timeout](routing.md#timeouts) が開始され、リクエストはルートのミドルウェアを通過してから、そのハンドラーで処理されます:

<!--
1. **The route file's middleware group.** Routes in `routes/web.go` run the `web` [middleware group](middleware.md#laravels-default-middleware), which decrypts cookies, starts the session, and checks the CSRF token. Your application also adds session authentication and the Inertia middleware to the `web` group in `bootstrap/app.go`. Routes in `routes/api.go` run the `api` group instead, which has no middleware until you add some, so API routes have no session or cookies.
2. **The route's own middleware.** These are the [middleware you assign](middleware.md#assigning-middleware-to-routes) to the route, or to a route group that contains it.
3. **The handler.** Laravel reads the request's body first, so a body that's malformed or too large fails before your code sees it. Then it calls your [handler](handlers.md), which does your application's work and returns a response.

<a name="sending-the-response"></a>
-->
1. **ルートファイルのミドルウェアグループ。** `routes/web.go` 内のルートは `web` [middleware group](middleware.md#laravels-default-middleware) を実行します。これは Cookie を復号し、セッションを開始し、CSRF トークンを検証します。アプリケーションは、`bootstrap/app.go` 内の `web` グループにセッション認証と Inertia ミドルウェアも追加します。`routes/api.go` 内のルートは代わりに `api` グループを実行します。このグループには自分で追加するまでミドルウェアがないため、API ルートにはセッションも Cookie もありません。
2. **ルート独自のミドルウェア。** これらは、そのルート、またはそのルートを含むルートグループへの [middleware you assign](middleware.md#assigning-middleware-to-routes) です。
3. **ハンドラー。** Laravel は最初にリクエストボディを読み取るため、ボディの形式が不正な場合やサイズが大きすぎる場合は、コードがそれを受け取る前に処理が失敗します。その後、[handler](handlers.md) を呼び出し、アプリケーションの処理を行ってレスポンスを返します。

<a name="sending-the-response"></a>
<!-- ### Sending the response -->
### Sending the response

<!-- A response is a plain value until Laravel sends it, so on the way back out, each route middleware may change the response's status, headers, and cookies. When a handler fails or panics, Laravel [renders the error](errors.md) as a response as soon as the handler returns. Your route middleware then see an ordinary response, such as a `404` or `500` page, the same as when the handler succeeds. -->
レスポンスは Laravel が送信するまでは単なる値なので、処理が戻る際に、各ルートミドルウェアはレスポンスのステータス、ヘッダー、Cookie を変更できます。ハンドラーが失敗するかパニックを起こすと、Laravel はハンドラーから処理が戻るとすぐに、レスポンスとして [renders the error](errors.md)。そのため、ルートミドルウェアは、ハンドラーが成功した場合と同じように、`404` や `500` のページなどの通常のレスポンスを受け取ります。

<!-- Once the outermost middleware returns, the kernel writes the response. The session has been saved by then, so a [streamed response](responses.md#streamed-responses) or a file starts sending only after that. Finally, the kernel runs the functions the handler registered with [`r.OnFinish`](context.md#running-work-after-the-response), and logs one line for the request with its status and duration. -->
最も外側のミドルウェアから処理が戻ると、カーネルはレスポンスを書き込みます。その時点でセッションは保存済みなので、[streamed response](responses.md#streamed-responses) やファイルの送信はその後で初めて開始されます。最後に、カーネルはハンドラーが [`r.OnFinish`](context.md#running-work-after-the-response) で登録した関数を実行し、リクエストのステータスと所要時間を含むログを1行記録します。

<a name="shutting-down"></a>
<!-- ## Shutting down -->
## Shutting down

<!-- A deploy replaces your running application, and the visitors in the middle of a request shouldn't notice. When the process receives `SIGTERM`, or you press Ctrl+C, the server stops accepting new connections, closes its [event streams](responses.md#event-streams) so browsers reconnect to the new server, and waits for the requests in progress to finish. -->
デプロイでは実行中のアプリケーションが置き換えられますが、リクエストの処理中の訪問者がそれに気づくことはないはずです。プロセスが `SIGTERM` を受信するか、Ctrl+C を押すと、サーバーは新しい接続の受け付けを停止し、ブラウザーが新しいサーバーに再接続するように [event streams](responses.md#event-streams) を閉じ、処理中のリクエストが完了するのを待ちます。

<!-- The server waits up to 20 seconds. To change that limit, set `SERVER_SHUTDOWN_TIMEOUT` to a number of seconds a little below the time your platform waits before it kills the process: -->
サーバーは最大 20 秒待機します。この制限を変更するには、プラットフォームがプロセスを強制終了するまでの待機時間より少し短い秒数を `SERVER_SHUTDOWN_TIMEOUT` に設定します。

```ini
SERVER_SHUTDOWN_TIMEOUT=30
```

<!-- Within the same limit, the server stops starting new runs of your [ticks](scheduling.md#ticks), and waits for the ticks and [background work](context.md#background-work) already running. Then it runs each tick marked `RunOnShutdown` one last time, so the tick can save what the requests left in memory, such as view counts it hasn't written yet. -->
同じ制限時間内に、サーバーは [ticks](scheduling.md#ticks) の新たな実行を開始するのを停止し、すでに実行中の tick と [background work](context.md#background-work) を待ちます。その後、`RunOnShutdown` が指定された各 tick を最後にもう一度実行します。これにより、まだ書き込んでいない閲覧数など、リクエストがメモリに残したものを tick が保存できます。

<!-- If a request is still running at the deadline, Laravel [cancels its context](context.md#when-a-request-ends) and answers with a `503`, and then cancels the contexts of any background work and ticks still running. Pressing Ctrl+C a second time ends the process at once. -->
期限に達してもリクエストが実行中の場合、Laravel は [cancels its context](context.md#when-a-request-ends)、`503` で応答し、その後、まだ実行中のバックグラウンド処理と tick のコンテキストをキャンセルします。Ctrl+C をもう一度押すと、プロセスは即座に終了します。
