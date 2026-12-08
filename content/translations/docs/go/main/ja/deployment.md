<!-- # Deployment -->
# Deployment

<!--
- [Introduction](#introduction)
- [Building for production](#building-for-production)
- [What goes on the server](#what-goes-on-the-server)
- [Environment configuration](#environment-configuration)
- [Running the server](#running-the-server)
    - [Behind a load balancer](#behind-a-load-balancer)
    - [Health checks](#health-checks)
    - [Limiting connections](#limiting-connections)
- [Running migrations](#running-migrations)
- [Maintenance mode](#maintenance-mode)
- [Queue workers and the scheduler](#queue-workers-and-the-scheduler)
- [Deploying to Laravel Cloud](#deploying-to-laravel-cloud)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Building for production](#building-for-production)
- [What goes on the server](#what-goes-on-the-server)
- [Environment configuration](#environment-configuration)
- [Running the server](#running-the-server)
    - [Behind a load balancer](#behind-a-load-balancer)
    - [Health checks](#health-checks)
    - [Limiting connections](#limiting-connections)
- [Running migrations](#running-migrations)
- [Maintenance mode](#maintenance-mode)
- [Queue workers and the scheduler](#queue-workers-and-the-scheduler)
- [Deploying to Laravel Cloud](#deploying-to-laravel-cloud)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When you're ready to put your application in front of real users, you'll build it for production, give it a production environment, and keep its server, queue workers, and scheduler running. This guide walks through each step. If you'd rather not manage servers at all, skip ahead to [Laravel Cloud](#deploying-to-laravel-cloud), the fastest way to ship and scale a Laravel Go application. -->
アプリケーションを実際のユーザーに公開する準備ができたら、本番用にビルドし、本番環境を用意して、サーバー、キューワーカー、スケジューラーを稼働させ続けます。このガイドでは、各手順を順に説明します。サーバーを一切管理したくない場合は、Laravel Goアプリケーションを公開してスケールさせる最も速い方法である[Laravel Cloud](#deploying-to-laravel-cloud)に進んでください。

<a name="building-for-production"></a>
<!-- ## Building for production -->
## Building for production

<!-- Your application compiles to a single binary, with your migrations, seeders, and [views](views.md) built in. Build your frontend assets first, then the binary: -->
アプリケーションは、マイグレーション、シーダー、[views](views.md)を組み込んだ単一のバイナリにコンパイルされます。まずフロントエンドのアセットをビルドし、次にバイナリをビルドします。

```shell
npm run build
go build -o app .
```

<!-- `go build` writes the binary to `app` in your application's directory. If your server runs a different operating system or processor than your machine, such as Linux on an x86 server while you work on a Mac, set `GOOS` and `GOARCH` when you build: -->
`go build`は、アプリケーションのディレクトリ内の`app`にバイナリを書き出します。Macで開発し、x86サーバー上のLinuxで実行する場合など、サーバーのオペレーティングシステムやプロセッサーが開発マシンと異なる場合は、ビルド時に`GOOS`と`GOARCH`を設定してください。

```shell
GOOS=linux GOARCH=amd64 go build -o app .
```

<!-- If you use Inertia's [server-side rendering](inertia.md#server-side-rendering), build with `npm run build:ssr` instead, and set `INERTIA_SSR=true` in your production environment. -->
Inertiaの[server-side rendering](inertia.md#server-side-rendering)を使用する場合は、代わりに`npm run build:ssr`でビルドし、本番環境で`INERTIA_SSR=true`を設定してください。

<a name="what-goes-on-the-server"></a>
<!-- ## What goes on the server -->
## What goes on the server

<!-- The binary holds your Go code and your views, but your application still reads a few directories while it runs. Put these next to the binary on your server: -->
バイナリにはGoコードとビューが含まれていますが、アプリケーションは実行中にいくつかのディレクトリを読み込みます。サーバー上で、これらをバイナリと同じ階層に配置してください。

<!--
- `public/`, which holds the assets that `npm run build` writes to `public/build/`
- `storage/`, which your application writes to, such as for uploads and log files
- `bootstrap/ssr/`, if you use server-side rendering
-->
- `public/`：`npm run build`が`public/build/`に書き出すアセットを格納します
- `storage/`：アップロードやログファイルなど、アプリケーションの書き込み先です
- `bootstrap/ssr/`：サーバーサイドレンダリングを使用する場合に必要です

<!-- Start the binary from your application's directory, the one that contains `public/` and `storage/`. If your process manager starts it from somewhere else, set [`APP_BASE_PATH`](configuration.md#the-base-path) to your application's directory. -->
`public/`と`storage/`を含むアプリケーションのディレクトリからバイナリを起動してください。プロセスマネージャーが別の場所から起動する場合は、[`APP_BASE_PATH`](configuration.md#the-base-path)をアプリケーションのディレクトリに設定してください。

<!--
> [!NOTE]
> A local `storage/` directory belongs to one server, and many hosts erase it on every deploy. In production, keep uploads on an [S3-compatible disk](filesystem.md#s3-compatible-disks) instead.
-->
> [!NOTE]
> ローカルの `storage/` ディレクトリは単一のサーバーに属し、多くのホストではデプロイのたびに消去されます。本番環境では、代わりにアップロードしたファイルを [S3-compatible disk](filesystem.md#s3-compatible-disks) に保存してください。

<a name="environment-configuration"></a>
<!-- ## Environment configuration -->
## Environment configuration

<!-- Your production environment needs its own settings, either in a `.env` file next to the binary or in your host's environment variables. When both set the same variable, Laravel uses the host's value. At a minimum, set these: -->
本番環境には独自の設定が必要です。バイナリと同じ場所にある `.env` ファイルか、ホストの環境変数で設定してください。両方で同じ変数が設定されている場合、Laravel はホストの値を使用します。最低限、以下を設定してください。

```ini
APP_ENV=production
APP_DEBUG=false
APP_KEY=base64:...
APP_URL=https://example.com
DATABASE_URL=postgres://app:secret@db.internal/example
```

<!-- Use a different key in production than on your machine. On [Laravel Cloud](#deploying-to-laravel-cloud), Cloud generates a separate key for each environment. On your own servers, generate one with `./app key:generate --show`. As your application grows, the [configuration guide](configuration.md) shows you how to add settings of your own and read them anywhere in your code. -->
本番環境では、自分のマシンとは異なるキーを使用してください。[Laravel Cloud](#deploying-to-laravel-cloud) では、Cloud が環境ごとに個別のキーを生成します。自分で管理するサーバーでは、`./app key:generate --show` でキーを生成してください。アプリケーションの規模が大きくなったら、[configuration guide](configuration.md) で独自の設定を追加し、コード内のどこからでも読み取る方法を確認できます。

<!--
> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. With debug mode on, a server error's page shows the error's message, and a panic's stack, to anyone who visits it.
-->
> [!WARNING]
> 本番環境では、必ず `APP_DEBUG` を `false` に設定してください。デバッグモードが有効な場合、サーバーエラーのページには、アクセスしたすべての人にエラーメッセージとパニックのスタックが表示されます。

<a name="running-the-server"></a>
<!-- ## Running the server -->
## Running the server

<!-- Run the binary with no arguments to serve your application: -->
アプリケーションを提供するには、引数を指定せずにバイナリを実行してください。

```shell
./app
```

<!-- The server listens on `127.0.0.1:8000` by default, which only your own machine can reach. In a container, or anywhere the server must accept connections from other machines, listen on every interface instead: -->
サーバーはデフォルトで `127.0.0.1:8000` で待ち受けます。このアドレスには自分のマシンからしかアクセスできません。コンテナ内や、他のマシンからの接続を受け入れる必要がある環境では、代わりにすべてのインターフェースで待ち受けてください。

```ini
SERVER_HOST=0.0.0.0
SERVER_PORT=8000
```

<!-- Run the server under a process manager, such as systemd or your container platform, so it starts with the machine and restarts if it stops. To deploy a new version, replace the binary and restart the process. -->
マシンの起動時にサーバーが起動し、停止した場合に再起動するように、systemd やコンテナプラットフォームなどのプロセスマネージャーでサーバーを実行してください。新しいバージョンをデプロイするには、バイナリを置き換えてプロセスを再起動してください。

<!-- When your process manager stops the old server with `SIGTERM`, Laravel stops accepting new connections and gives the requests in progress up to 20 seconds to finish. To change that limit, set `SERVER_SHUTDOWN_TIMEOUT` to a number of seconds a little below the time your process manager waits before it kills the process. To learn what else happens while the server stops, check out the request lifecycle guide's section on [shutting down](lifecycle.md#shutting-down). -->
プロセスマネージャーが `SIGTERM` で古いサーバーを停止すると、Laravel は新しい接続の受け入れを停止し、処理中のリクエストが完了するまで最大 20 秒待機します。この制限を変更するには、`SERVER_SHUTDOWN_TIMEOUT` に、プロセスマネージャーがプロセスを強制終了するまでの待機時間より少し短い秒数を設定してください。サーバーの停止中にほかに何が起こるかについては、リクエストライフサイクルガイドの [shutting down](lifecycle.md#shutting-down) のセクションを参照してください。

<a name="behind-a-load-balancer"></a>
<!-- ### Behind a load balancer -->
### Behind a load balancer

<!-- Most production servers sit behind a load balancer that handles HTTPS. Tell Laravel to trust the load balancer in `bootstrap/app.go`, so `r.IP()` returns the visitor's address and the URLs your application generates start with `https://`: -->
ほとんどの本番サーバーは、HTTPSを処理するロードバランサーの背後に配置されています。`bootstrap/app.go`でロードバランサーを信頼するようにLaravelを設定すると、`r.IP()`が訪問者のアドレスを返し、アプリケーションが生成するURLが`https://`で始まるようになります。

```go
// bootstrap/app.go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Proxies = []string{"10.0.0.0/8"}
},
```

<!-- Not sure what to put in that list? The [trusting proxies](middleware.md#trusting-proxies) section of the middleware guide explains which addresses to list, and when it's safe to trust every proxy instead. -->
このリストに何を指定すればよいかわからない場合は、ミドルウェアガイドの[trusting proxies](middleware.md#trusting-proxies)セクションで、リストに指定するアドレスと、代わりにすべてのプロキシを信頼しても安全な状況について説明しています。

<a name="health-checks"></a>
<!-- ### Health checks -->
### Health checks

<!-- Load balancers and uptime monitors often need a way to tell whether your application is running. Your application answers at `/up`, which responds with a `200` once your application has started. Point your load balancer's health check at this URL. If `/up` clashes with one of your routes, or your load balancer expects another path, the [routing guide](routing.md#the-health-route) shows you how to change it. -->
ロードバランサーや稼働監視ツールには、アプリケーションが実行中かどうかを確認する方法が必要になることがよくあります。アプリケーションは`/up`で応答し、起動が完了すると`200`を返します。ロードバランサーのヘルスチェックの対象をこのURLに設定してください。`/up`がいずれかのルートと競合する場合や、ロードバランサーが別のパスを要求する場合は、[routing guide](routing.md#the-health-route)で変更方法を確認できます。

<a name="limiting-connections"></a>
<!-- ### Limiting connections -->
### Limiting connections

<!-- By default, Laravel accepts up to 8,192 concurrent TCP connections (including idle keep-alive connections and open [event streams](responses.md#event-streams)) so a sudden traffic spike or flood of slow clients can't exhaust your server's memory. Once the server reaches that limit, new connections wait until an open one closes. -->
デフォルトでは、Laravelは最大8,192の同時TCP接続（アイドル状態のキープアライブ接続と開いている[event streams](responses.md#event-streams)を含む）を受け入れ、突然のトラフィック急増や低速なクライアントの大量接続によってサーバーのメモリが枯渇しないようにします。サーバーがこの上限に達すると、新しい接続は既存の接続が1つ閉じられるまで待機します。

<!-- Adjust the limit with `SERVER_MAX_CONNECTIONS`: -->
`SERVER_MAX_CONNECTIONS`で上限を調整します。

```ini
SERVER_MAX_CONNECTIONS=2048
```

<!-- Lower the limit on memory-constrained servers, such as a 512 MB container, or raise it if your application holds thousands of long-lived connections open at once. Set `SERVER_MAX_CONNECTIONS=0` to disable the limit. -->
512 MBのコンテナなど、メモリに制約のあるサーバーでは上限を下げてください。アプリケーションが数千の長時間接続を同時に開いたままにする場合は、上限を上げてください。制限を無効にするには`SERVER_MAX_CONNECTIONS=0`を設定します。

<a name="running-migrations"></a>
<!-- ## Running migrations -->
## Running migrations

<!-- Run your [migrations](migrations.md) as part of each deploy, before the new version starts serving requests. In production, `migrate` asks you to confirm before it runs, so pass `--force` in a deploy script: -->
デプロイのたびに、新しいバージョンがリクエストの処理を開始する前に[migrations](migrations.md)を実行してください。本番環境では、`migrate`は実行前に確認を求めるため、デプロイスクリプトでは`--force`を渡してください。

```shell
./app migrate --force
```

<!-- If you deploy to several servers, run `migrate` from only one of them. On [Laravel Cloud](#deploying-to-laravel-cloud), you don't need to arrange this yourself: put `./app migrate --force` in your deploy commands, and Cloud runs them once for each deploy, however many instances you have. -->
複数のサーバーにデプロイする場合は、そのうち1台だけで`migrate`を実行してください。[Laravel Cloud](#deploying-to-laravel-cloud)では、これを自分で調整する必要はありません。デプロイコマンドに`./app migrate --force`を含めると、インスタンスの数にかかわらず、Cloudがデプロイごとに1回だけ実行します。

<a name="maintenance-mode"></a>
<!-- ## Maintenance mode -->
## Maintenance mode

<!-- Some deploys can't run while visitors use your application, such as a migration that rewrites a large table. While your application is in maintenance mode, every request gets a `503 Service Unavailable` page, and your handlers don't run. To put your application into maintenance mode, run `down`: -->
大きなテーブルを書き換えるマイグレーションなど、訪問者がアプリケーションを使用している間は実行できないデプロイもあります。アプリケーションがメンテナンスモードの間は、すべてのリクエストに対して`503 Service Unavailable`ページが返され、ハンドラーは実行されません。アプリケーションをメンテナンスモードにするには、`down`を実行します:

```shell
./app down
```

<!-- The `down` command writes the file `storage/framework/down`, and every server that shares the `storage` directory answers with the `503` until you run `up`: -->
`down`コマンドはファイル`storage/framework/down`を書き込み、`storage`ディレクトリを共有するすべてのサーバーは、`up`を実行するまで`503`を返します:

```shell
./app up
```

<!-- Your [health route](routing.md#the-health-route) keeps answering while your application is down, so your load balancer doesn't take the server out of service. -->
アプリケーションが停止している間も[health route](routing.md#the-health-route)は応答し続けるため、ロードバランサーがサーバーをサービス対象から外すことはありません。

<!-- You may tell browsers and crawlers when to try again. `--retry` sets the response's `Retry-After` header, and `--refresh` asks the browser to reload the page after that many seconds: -->
ブラウザーやクローラーに、いつ再試行するかを伝えることができます。`--retry`はレスポンスの`Retry-After`ヘッダーを設定し、`--refresh`は指定した秒数が経過した後にページを再読み込みするようブラウザーに要求します:

```shell
./app down --retry=60 --refresh=15
```

<a name="bypassing-maintenance-mode"></a>
<!-- ### Bypassing maintenance mode -->
### Bypassing maintenance mode

<!-- While your application is down, you'll often want to check the new version yourself before your visitors see it. Give `down` a secret, or let it generate one with `--with-secret`: -->
アプリケーションが停止している間に、訪問者が新しいバージョンを見る前に自分で確認したいことがよくあります。`down`にシークレットを指定するか、`--with-secret`で生成させます:

```shell
./app down --secret="1630542a-246b-4b66-afa1-dd72a4c43515"
```

<!-- Visit the secret's path, such as `https://example.com/1630542a-246b-4b66-afa1-dd72a4c43515`, and Laravel sets a cookie that lets your browser through for 12 hours, then redirects you to the home page. `down` prints the path for you. -->
`https://example.com/1630542a-246b-4b66-afa1-dd72a4c43515`などのシークレットのパスにアクセスすると、Laravelはブラウザーからのアクセスを12時間許可するCookieを設定し、ホームページにリダイレクトします。`down`はそのパスを出力します。

<!-- Some routes should keep working while your application is down, such as a payment provider's webhooks. List their paths in `PreventRequestsDuringMaintenance`'s `Except` field in `bootstrap/app.go`, where `*` stands for any text: -->
決済プロバイダーのWebhookなど、アプリケーションが停止している間も動作し続ける必要があるルートもあります。`bootstrap/app.go`内の`PreventRequestsDuringMaintenance`の`Except`フィールドに、そのパスを列挙します。ここで、`*`は任意のテキストを表します:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.PreventRequestsDuringMaintenance{Except: []string{"webhooks/*"}})
},
```

<a name="the-maintenance-page"></a>
<!-- ### The maintenance page -->
### The maintenance page

<!-- By default, visitors see your application's [error page](errors.md) for a `503`. To show a page of your own, pass a [view](views.md) to `--render`. Laravel renders the view when you run `down`, so the page still works while your application's database is unavailable. The view receives the `--retry` value as `.RetryAfter`: -->
デフォルトでは、`503`に対してアプリケーションの[error page](errors.md)が訪問者に表示されます。独自のページを表示するには、`--render`に[view](views.md)を渡します。Laravelは`down`を実行したときにビューをレンダリングするため、アプリケーションのデータベースが利用できない間もページは機能します。ビューは`--retry`の値を`.RetryAfter`として受け取ります:

```shell
./app down --render=maintenance --retry=60
```

<!-- If you'd rather send every visitor to one page, such as a status page, use `--redirect` with its path. The page you redirect to is down too, so it answers with the maintenance page. To show the page itself, list its path in `PreventRequestsDuringMaintenance`'s `Except` field, as in `Except: []string{"status"}`. To answer with another status than `503`, pass `--status`: -->
ステータスページなど、すべての訪問者を1つのページに誘導したい場合は、`--redirect` にそのパスを指定します。リダイレクト先のページもダウンしているため、メンテナンスページを返します。そのページ自体を表示するには、`Except: []string{"status"}` のように、`PreventRequestsDuringMaintenance` の `Except` フィールドにそのパスを記載します。`503` 以外のステータスを返すには、`--status` を渡します:

```shell
./app down --redirect=/status
```

<!-- To check whether your application is down from your own code, such as a [scheduled task](scheduling.md) that should wait until the deploy is done, call `laravel.IsDownForMaintenance` with the task's `ctx`. -->
デプロイが完了するまで待機する必要がある [scheduled task](scheduling.md) など、自分のコードからアプリケーションがダウンしているかどうかを確認するには、タスクの `ctx` を指定して `laravel.IsDownForMaintenance` を呼び出します。

<a name="queue-workers-and-the-scheduler"></a>
<!-- ## Queue workers and the scheduler -->
## Queue workers and the scheduler

<!-- If your application dispatches [queued jobs](queues.md), run at least one queue worker under your process manager, next to the server: -->
アプリケーションが [queued jobs](queues.md) をディスパッチする場合は、サーバーとともに、プロセスマネージャーの管理下で少なくとも1つのキューワーカーを実行します:

```shell
./app queue:work
```

<!-- A worker runs the code it was built with, so restart your workers on every deploy, as you restart the server. Run `./app queue:restart` after you replace the binary. Every worker finishes the jobs it's running and exits, and your process manager starts each worker again with the new binary. To learn more, check out the queues guide's section on [running workers in production](queues.md#running-workers-in-production). -->
ワーカーはビルド時のコードを実行するため、サーバーを再起動するのと同様に、デプロイのたびにワーカーを再起動してください。バイナリを置き換えた後に `./app queue:restart` を実行します。各ワーカーは実行中のジョブを完了してから終了し、プロセスマネージャーが新しいバイナリで各ワーカーを再度起動します。詳しくは、キューガイドの [running workers in production](queues.md#running-workers-in-production) のセクションを参照してください。

<!-- If your application has [scheduled tasks](scheduling.md), add one cron entry that runs the scheduler every minute: -->
アプリケーションに [scheduled tasks](scheduling.md) がある場合は、スケジューラーを毎分実行するcronエントリを1つ追加します:

```cron
* * * * * cd /path/to/app && ./app schedule:run >> /dev/null 2>&1
```

<a name="deploying-to-laravel-cloud"></a>
<!-- ## Deploying to Laravel Cloud -->
## Deploying to Laravel Cloud

<!-- [Laravel Cloud](https://laravel.com/cloud) is a fully managed platform from the team behind Laravel, and it's the best way to ship and scale your Laravel Go application. Push to Git, and Cloud builds your application, runs your migrations, and rolls out the new version with no downtime. -->
[Laravel Cloud](https://laravel.com/cloud) は、Laravelを開発するチームが提供するフルマネージドプラットフォームであり、Laravel Goアプリケーションをリリースしてスケールさせる最適な方法です。Gitにプッシュすると、Cloudがアプリケーションをビルドし、マイグレーションを実行して、ダウンタイムなしで新しいバージョンを展開します。

<!-- Cloud takes care of the parts of production that are hardest to get right: -->
Cloudは、本番環境で適切に対応するのが特に難しい部分を処理します:

<!--
- [Autoscaling](https://laravel.com/cloud/docs/compute#autoscaling) that follows your traffic, and [scale-to-zero](https://laravel.com/cloud/docs/compute#scale-to-zero) when your application is idle, so you only pay for what you use
- [Preview environments](https://laravel.com/cloud/docs/preview-environments) for every pull request
- Managed [MySQL](https://laravel.com/cloud/docs/resources/databases/laravel-mysql) and [Postgres](https://laravel.com/cloud/docs/resources/databases/postgres) databases, and [Valkey](https://laravel.com/cloud/docs/resources/caches/valkey) caches
- [Managed queues](https://laravel.com/cloud/docs/queues) whose workers scale with the jobs waiting
- A built-in [scheduler](https://laravel.com/cloud/docs/scheduled-tasks) that runs your scheduled tasks, waking your application on time even when it has scaled to zero
- [Object storage](https://laravel.com/cloud/docs/resources/object-storage) for your application's files
- Managed [WebSocket servers](https://laravel.com/cloud/docs/resources/websockets)
- HTTPS, a global [edge network](https://laravel.com/cloud/docs/network), [logs](https://laravel.com/cloud/docs/logs), and [metrics](https://laravel.com/cloud/docs/metrics/overview), with nothing to configure
-->
- トラフィックに追従する [Autoscaling](https://laravel.com/cloud/docs/compute#autoscaling) と、アプリケーションがアイドル状態のときの [scale-to-zero](https://laravel.com/cloud/docs/compute#scale-to-zero) により、使用した分だけ支払えます
- プルリクエストごとの [Preview environments](https://laravel.com/cloud/docs/preview-environments)
- マネージドの [MySQL](https://laravel.com/cloud/docs/resources/databases/laravel-mysql) および [Postgres](https://laravel.com/cloud/docs/resources/databases/postgres) データベースと、[Valkey](https://laravel.com/cloud/docs/resources/caches/valkey) キャッシュ
- 待機中のジョブに応じてワーカーがスケールする [Managed queues](https://laravel.com/cloud/docs/queues)
- スケジュールされたタスクを実行する組み込みの [scheduler](https://laravel.com/cloud/docs/scheduled-tasks)。アプリケーションがゼロにスケールしていても、時間どおりに起動します
- アプリケーションのファイル用の [Object storage](https://laravel.com/cloud/docs/resources/object-storage)
- マネージドの [WebSocket servers](https://laravel.com/cloud/docs/resources/websockets)
- HTTPS、グローバルな [edge network](https://laravel.com/cloud/docs/network)、[logs](https://laravel.com/cloud/docs/logs)、[metrics](https://laravel.com/cloud/docs/metrics/overview)。設定は一切不要です

<!-- You don't need to configure Laravel for Cloud. When your application starts there, it listens on the address and port that Cloud gives it, so you don't set `SERVER_HOST` or `SERVER_PORT`, and it [trusts Cloud's proxies](middleware.md#trusting-proxies). Cloud also generates a separate `APP_KEY` for each environment. When you create your Cloud environment, add your frontend and Go builds to its build commands and your migrations to its deploy commands: -->
Cloud 向けに Laravel を設定する必要はありません。アプリケーションが Cloud 上で起動すると、Cloud が指定するアドレスとポートでリッスンするため、`SERVER_HOST` や `SERVER_PORT` を設定する必要はなく、[trusts Cloud's proxies](middleware.md#trusting-proxies)。また、Cloud は環境ごとに個別の `APP_KEY` を生成します。Cloud 環境を作成する際は、ビルドコマンドにフロントエンドと Go のビルドを追加し、デプロイコマンドにマイグレーションを追加してください。

```shell
# Build commands
npm ci && npm run build
go build -o app .

# Deploy commands
./app migrate --force
```

<!-- Cloud runs your binary to serve your application. For queued jobs, set `QUEUE_CONNECTION=cloud` to use Cloud's [managed queues](queues.md#laravel-cloud). -->
Cloud はバイナリを実行してアプリケーションを提供します。キューに入れたジョブには、`QUEUE_CONNECTION=cloud` を設定して Cloud の [managed queues](queues.md#laravel-cloud) を使用してください。

<!-- Cloud runs your [scheduled tasks](scheduling.md) too, with no cron entry to manage. Enable the **Scheduler** toggle on your environment's App cluster, as Cloud's [scheduled tasks guide](https://laravel.com/cloud/docs/scheduled-tasks) shows, and Cloud runs `schedule:run` every minute. When your environment runs several instances, mark tasks that should run only once with [`OnOneRunner`](scheduling.md#running-on-one-runner), and set `CACHE_STORE` to a store every instance shares, such as `database`. -->
Cloud は [scheduled tasks](scheduling.md) も実行するため、cron エントリを管理する必要はありません。Cloud の [scheduled tasks guide](https://laravel.com/cloud/docs/scheduled-tasks) に示されているとおり、環境の App クラスターで **Scheduler** トグルを有効にすると、Cloud が毎分 `schedule:run` を実行します。環境で複数のインスタンスを実行する場合は、1 回だけ実行すべきタスクに [`OnOneRunner`](scheduling.md#running-on-one-runner) を指定し、`CACHE_STORE` を `database` などのすべてのインスタンスで共有するストアに設定してください。

<!-- To deploy your first application, [get started with Laravel Cloud](https://laravel.com/cloud). -->
最初のアプリケーションをデプロイするには、[get started with Laravel Cloud](https://laravel.com/cloud)。
