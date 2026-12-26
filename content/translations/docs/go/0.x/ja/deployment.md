<!-- # Deployment -->
# Deployment

- [Introduction](#introduction)
- [Building for production](#building-for-production)
- [What goes on the server](#what-goes-on-the-server)
- [Environment configuration](#environment-configuration)
- [Running the server](#running-the-server)
    - [Stopping gracefully](#stopping-gracefully)
    - [Behind a load balancer](#behind-a-load-balancer)
    - [Health checks](#health-checks)
    - [Limiting connections](#limiting-connections)
- [Running migrations](#running-migrations)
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
アプリケーションはマイグレーション、シーダ、[views](views.md)を内蔵した単一バイナリにコンパイルされます。先にフロントエンドのアセットを、その後にバイナリをビルドしてください。

```shell
npm run build
go build -o app .
```

<!-- `go build` writes the binary to `app` in your application's directory. If your server runs a different operating system or processor than your machine, such as Linux on an x86 server while you work on a Mac, set `GOOS` and `GOARCH` when you build: -->
`go build` はアプリケーションのディレクトリの `app` にバイナリを書き込みます。Macで開発してx86のLinuxサーバーに配置する場合など、サーバーのOSやプロセッサが異なる場合は、ビルド時に `GOOS` と `GOARCH` を設定してください。

```shell
GOOS=linux GOARCH=amd64 go build -o app .
```

<!-- If you use Inertia's [server-side rendering](inertia.md#server-side-rendering), build with `npm run build:ssr` instead, and set `INERTIA_SSR=true` in your production environment. -->
Inertiaの[server-side rendering](inertia.md#server-side-rendering)を使う場合は、`npm run build:ssr` でビルドし、本番環境に `INERTIA_SSR=true` を設定してください。

<a name="what-goes-on-the-server"></a>
<!-- ## What goes on the server -->
## What goes on the server

<!-- The binary holds your Go code, your views, and your [translations](localization.md), but your application still reads a few directories while it runs. Put these next to the binary on your server: -->
バイナリには Go コード、ビュー、[translations](localization.md)が含まれていますが、アプリケーションは実行中にいくつかのディレクトリを読み取ります。サーバ上でこれらをバイナリの隣に配置してください。

<!--
- `public/`, which holds the assets that `npm run build` writes to `public/build/`
- `storage/`, which your application writes to, such as for uploads and log files
- `bootstrap/ssr/`, if you use server-side rendering
-->
- `npm run build` が `public/build/` に出力したアセットを含む `public/`
- アップロードやログなど、アプリケーションが書き込む `storage/`
- サーバーサイドレンダリングを使用する場合の `bootstrap/ssr/`

<!-- Start the binary from your application's directory, the one that contains `public/` and `storage/`. If your process manager starts it from somewhere else, set [`APP_BASE_PATH`](configuration.md#the-base-path) to your application's directory. -->
`public/` と `storage/` があるアプリケーションのディレクトリからバイナリを起動してください。プロセスマネージャーが別の場所から起動する場合は、[`APP_BASE_PATH`](configuration.md#the-base-path)をアプリケーションのディレクトリに設定します。

<!--
> [!NOTE]
> A local `storage/` directory belongs to one server, and many hosts erase it on every deploy. In production, keep uploads in [Laravel Cloud Object Storage](filesystem.md#laravel-cloud-object-storage) or on an [S3-compatible disk](filesystem.md#s3-compatible-disks) instead.
-->
> [!NOTE]
> ローカルの `storage/` ディレクトリは 1 台のサーバーに属し、多くのホスティング環境ではデプロイのたびに消去されます。本番環境では、代わりにアップロードしたファイルを [Laravel Cloud Object Storage](filesystem.md#laravel-cloud-object-storage) または [S3-compatible disk](filesystem.md#s3-compatible-disks) に保存してください。

<a name="environment-configuration"></a>
<!-- ## Environment configuration -->
## Environment configuration

<!-- Your production environment needs its own settings, either in a `.env` file in your application's directory or in your host's environment variables. When both set the same variable, Laravel uses the host's value. At a minimum, set these: -->
本番環境には、アプリケーションのディレクトリの `.env` かホストの環境変数で固有の設定を用意します。同じ変数を両方で設定した場合はホストの値が使われます。少なくとも次を設定してください。

```ini
APP_ENV=production
APP_DEBUG=false
APP_KEY=base64:...
APP_URL=https://example.com
DATABASE_URL=postgres://app:secret@db.internal/example
```

<!-- Use a different key in production than on your machine. On [Laravel Cloud](#deploying-to-laravel-cloud), Cloud generates a separate key for each environment. On your own servers, generate one with `./app key:generate --show`. As your application grows, the [configuration guide](configuration.md) shows you how to add settings of your own and read them anywhere in your code. -->
本番では開発マシンと異なるキーを使ってください。[Laravel Cloud](#deploying-to-laravel-cloud)は環境ごとに別のキーを生成します。自分のサーバーでは `./app key:generate --show` で生成してください。アプリケーションの成長に応じて独自の設定を追加し、コードから参照する方法は[configuration guide](configuration.md)で説明しています。

<!--
> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. With debug mode on, a server error's page shows the error's message, and a panic's stack, to anyone who visits it.
-->
> [!WARNING]
> 本番環境では、必ず `APP_DEBUG` を `false` に設定してください。デバッグモードが有効だと、サーバーエラーのページを訪れた誰にでも、エラーメッセージやパニックのスタックが表示されます。

<a name="running-the-server"></a>
<!-- ## Running the server -->
## Running the server

<!-- Run the binary with no arguments to serve your application: -->
引数を付けずにバイナリを実行すると、アプリケーションの配信を開始します。

```shell
./app
```

<!-- The server listens on `127.0.0.1:8000` by default, which only your own machine can reach. In a container, or anywhere the server must accept connections from other machines, listen on every interface instead: -->
サーバーはデフォルトで、同じマシンからだけ接続できる `127.0.0.1:8000` で待ち受けます。コンテナ内など、他のマシンから接続を受ける環境では、すべてのインターフェースで待ち受けてください。

```ini
SERVER_HOST=0.0.0.0
SERVER_PORT=8000
```

<!-- Run the server under a process manager, such as systemd or your container platform, so it starts with the machine and restarts if it stops. To deploy a new version, replace the binary and restart the process. -->
systemd やコンテナプラットフォームなどのプロセスマネージャーでサーバーを実行し、マシンの起動時に開始し、停止時には再起動されるようにします。新しいバージョンをデプロイするときは、バイナリを置き換えてプロセスを再起動します。

<a name="stopping-gracefully"></a>
<!-- ### Stopping gracefully -->
### Stopping gracefully

<!-- When your process manager stops the old server with `SIGTERM` (or when you press Ctrl+C), Laravel stops accepting new connections and gives the requests in progress time to finish. The server waits up to 20 seconds. To change that limit, set `SERVER_SHUTDOWN_TIMEOUT` to a number of seconds a little below the time your process manager waits before it kills the process, so the server exits on its own first: -->
プロセスマネージャーが `SIGTERM` で旧サーバーを停止するかCtrl+Cを押すと、Laravelは新規接続を止め、処理中のリクエストが完了する時間を与えます。待機は最大20秒です。変更するには、プロセスマネージャーが強制終了するまでの時間より少し短い秒数を `SERVER_SHUTDOWN_TIMEOUT` に設定し、サーバーが先に自力で終了できるようにしてください。

```ini
SERVER_SHUTDOWN_TIMEOUT=30
```

<!-- If a request is still running when the limit runs out, Laravel cancels the request's context and answers with a `503`. -->
制限時間が過ぎてもリクエストが実行中なら、Laravelはリクエストのコンテキストをキャンセルし、`503` を返します。

<!-- While the server stops, it closes your [event streams](responses.md#event-streams) right away so browsers reconnect to the new server. Your [ticks](tasks.md#ticks) stop starting new runs, and any tick marked `RunOnShutdown` runs one last time after the requests and [background work](context.md#background-work) in progress finish. -->
停止中は[event streams](responses.md#event-streams)をすぐに閉じ、ブラウザーが新サーバーへ再接続するようにします。[ticks](tasks.md#ticks)は新規実行を止め、`RunOnShutdown` 付きのtickは、進行中のリクエストと[background work](context.md#background-work)の完了後に最後の1回を実行します。

<a name="behind-a-load-balancer"></a>
<!-- ### Behind a load balancer -->
### Behind a load balancer

<!-- Most production servers sit behind a load balancer that handles HTTPS. Tell Laravel to trust the load balancer in `bootstrap/app.go`, so `r.IP()` returns the visitor's address and the URLs your application generates start with `https://`: -->
ほとんどの本番サーバーは、HTTPSを処理するロードバランサーの背後に配置されています。`bootstrap/app.go`でロードバランサーを信頼するようにLaravelを設定すると、`r.IP()`が訪問者のアドレスを返し、アプリケーションが生成するURLが`https://`で始まるようになります。

```go
// bootstrap/app.go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.TrustedProxies = []string{"10.0.0.0/8"}
},
```

<!-- Not sure what to put in that list? The [trusting proxies](middleware.md#trusting-proxies) section of the middleware guide explains which addresses to list, and when trusting the calling proxy with `"*"` is enough instead. -->
そのリストに何を指定すればよいかわからない場合は、ミドルウェアガイドの [trusting proxies](middleware.md#trusting-proxies) セクションを参照してください。リストに含めるアドレスと、代わりに `"*"` で呼び出し元のプロキシを信頼するだけで十分な場合について説明しています。

<a name="health-checks"></a>
<!-- ### Health checks -->
### Health checks

<!-- Load balancers and uptime monitors often need a way to tell whether your application is running. Your application answers at `/up`, which responds with a `200` once your application has started. Point your load balancer's health check at this URL. If `/up` clashes with one of your routes, or your load balancer expects another path, the [routing guide](routing.md#the-health-route) shows you how to change it. -->
ロードバランサーや稼働監視には、アプリケーションの動作を確認する方法が必要です。アプリケーションは起動完了後、`/up` で `200` を返します。ロードバランサーのヘルスチェックにこの URL を指定してください。`/up` が既存ルートと競合する場合や、別のパスが必要な場合は、[routing guide](routing.md#the-health-route) に変更方法があります。

<a name="limiting-connections"></a>
<!-- ### Limiting connections -->
### Limiting connections

<!-- By default, Laravel accepts up to 8,192 concurrent TCP connections (including idle keep-alive connections and open [event streams](responses.md#event-streams)) so a sudden traffic spike can't exhaust your server's memory. Once the server reaches that limit, new connections wait until an open one closes. So that slow clients can't hold those connections, Laravel closes a connection whose request headers take longer than 10 seconds, and ends a request whose body stops arriving for 60 seconds. -->
デフォルトでは、Laravelは最大8,192本の同時TCP接続（アイドル状態のキープアライブ接続と開いている[event streams](responses.md#event-streams)を含む）を受け付けます。これにより、トラフィックが急増してもサーバのメモリが枯渇することを防ぎます。サーバがこの上限に達すると、新しい接続は開いている接続が閉じるまで待機します。低速なクライアントが接続を占有しないよう、Laravelはリクエストヘッダの受信に10秒を超えてかかる接続を閉じ、リクエストボディの受信が60秒間停止したリクエストを終了します。

<!-- The default works well for most applications, though you may adjust it with the `SERVER_MAX_CONNECTIONS` environment variable: -->
デフォルト値はほとんどのアプリケーションで適切に機能しますが、`SERVER_MAX_CONNECTIONS`環境変数で調整できます。

```ini
SERVER_MAX_CONNECTIONS=2048
```

<!-- Lower the limit on memory-constrained servers, such as a 512 MB container, or raise it if your application holds thousands of long-lived connections open at once. You may also set `SERVER_MAX_CONNECTIONS=0` to disable the limit. -->
512 MBのコンテナなど、メモリが限られたサーバでは上限を下げてください。アプリケーションが数千もの長時間維持される接続を同時に開いたままにする場合は、上限を上げてください。また、`SERVER_MAX_CONNECTIONS=0`を設定して上限を無効にすることもできます。

<!-- If clients upload request bodies with long pauses, such as large uploads over unreliable mobile networks, you may give them more time with the `SERVER_BODY_TIMEOUT` environment variable, in seconds: -->
信頼性の低いモバイルネットワーク経由での大容量アップロードなど、クライアントが長い間隔を空けながらリクエストボディをアップロードする場合は、`SERVER_BODY_TIMEOUT`環境変数で秒単位の猶予時間を長く設定できます。

```ini
SERVER_BODY_TIMEOUT=120
```

<!-- Setting `SERVER_BODY_TIMEOUT=0` removes the limit, letting a client that stops sending its body hold a connection until the request's [timeout](routing.md#timeouts) ends it. That timeout doesn't cover a form's body, which Laravel reads before it matches a route, so keep the limit unless a proxy in front of your server enforces its own. -->
`SERVER_BODY_TIMEOUT=0`を設定すると上限が解除され、ボディの送信を停止したクライアントは、リクエストの[timeout](routing.md#timeouts)によって終了されるまで接続を維持できます。このタイムアウトはフォームのボディには適用されません。Laravelはルートを照合する前にフォームのボディを読み取るためです。そのため、サーバの前段にあるプロキシが独自の上限を適用していない限り、この上限を維持してください。

<a name="running-migrations"></a>
<!-- ## Running migrations -->
## Running migrations

<!-- Run your [migrations](migrations.md) as part of each deploy, before the new version starts serving requests. In production, `migrate` asks you to confirm before it runs, so pass `--force` in a deploy script: -->
デプロイのたびに、新しいバージョンがリクエストを処理し始める前に [migrations](migrations.md) を実行します。本番では `migrate` が実行前に確認を求めるため、デプロイスクリプトでは `--force` を渡します。

```shell
./app migrate --force
```

<!-- If you deploy to several servers, run `migrate` from one server or deploy step. Laravel holds a database lock while migrating, so each migration still runs once if two servers run it at the same time. On [Laravel Cloud](#deploying-to-laravel-cloud), put `./app migrate --force` in your deploy commands, and Cloud runs them once for each deploy, however many instances you have. -->
複数サーバーにデプロイする場合、1台のサーバーまたは一つのデプロイ手順から `migrate` を実行してください。Laravelは実行中にデータベースロックを保持するため、2台から同時に実行しても各マイグレーションは1回だけです。[Laravel Cloud](#deploying-to-laravel-cloud)では、デプロイコマンドに `./app migrate --force` を入れると、インスタンス数にかかわらずデプロイごとに1回実行されます。

<a name="queue-workers-and-the-scheduler"></a>
<!-- ## Queue workers and the scheduler -->
## Queue workers and the scheduler

<!-- If your application dispatches [queued jobs](queues.md), run at least one queue worker under your process manager, next to the server: -->
アプリケーションが [queued jobs](queues.md) をディスパッチする場合は、サーバーとともに、プロセスマネージャーで少なくとも1つのキューワーカーを実行します。

```shell
./app queue:work
```

<!-- A worker runs the code it was built with, so restart your workers on every deploy, as you restart the server. Run `./app queue:restart` after you replace the binary. Every worker finishes the jobs it's running and exits, and your process manager starts each worker again with the new binary. To learn more, check out the queues guide's section on [running workers in production](queues.md#running-workers-in-production). -->
ワーカーはビルド時のコードを実行するため、サーバーと同様にデプロイのたびに再起動してください。バイナリを交換後、`./app queue:restart` を実行します。各ワーカーが実行中のジョブを終えて終了すると、プロセスマネージャーが新しいバイナリで起動し直します。詳細は[running workers in production](queues.md#running-workers-in-production)を参照してください。

<!-- If your application has [scheduled tasks](scheduling.md), add one cron entry that runs the scheduler every minute: -->
アプリケーションに [scheduled tasks](scheduling.md) がある場合は、毎分スケジューラーを実行する cron エントリを1つ追加します。

```cron
* * * * * cd /path/to/app && ./app schedule:run >> /dev/null 2>&1
```

<!-- If your schedule has [sub-minute tasks](scheduling.md#sub-minute-tasks), run `./app schedule:interrupt` after you replace the binary, so a `schedule:run` that's already repeating them stops instead of running your previous build until the end of the minute. -->
[sub-minute tasks](scheduling.md#sub-minute-tasks)がある場合は、バイナリ交換後に `./app schedule:interrupt` を実行してください。繰り返し実行中の `schedule:run` が、その分の終わりまで古いビルドを実行し続けずに停止します。

<a name="deploying-to-laravel-cloud"></a>
<!-- ## Deploying to Laravel Cloud -->
## Deploying to Laravel Cloud

<!-- [Laravel Cloud](https://laravel.com/cloud) is a fully managed platform from the team behind Laravel, and it's the best way to ship and scale your Laravel Go application. Push to Git, and Cloud builds your application, runs your migrations, and rolls out the new version with no downtime. -->
[Laravel Cloud](https://laravel.com/cloud)はLaravelチームのフルマネージドプラットフォームで、Laravel Goアプリケーションの公開と拡張に最適です。Gitへプッシュすると、Cloudがビルドとマイグレーションを実行し、ダウンタイムなしで新バージョンを展開します。

<!-- Cloud takes care of the parts of production that are hardest to get right: -->
Cloud は、本番運用で適切な構成が難しい次の部分を管理します。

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
- トラフィックに応じた[Autoscaling](https://laravel.com/cloud/docs/compute#autoscaling)とアイドル時の[scale-to-zero](https://laravel.com/cloud/docs/compute#scale-to-zero)により、使用した分だけ支払い
- プルリクエストごとの[Preview environments](https://laravel.com/cloud/docs/preview-environments)
- マネージドの [MySQL](https://laravel.com/cloud/docs/resources/databases/laravel-mysql) および [Postgres](https://laravel.com/cloud/docs/resources/databases/postgres) データベースと [Valkey](https://laravel.com/cloud/docs/resources/caches/valkey) キャッシュ
- 待機ジョブに応じてワーカーをスケールする[Managed queues](https://laravel.com/cloud/docs/queues)
- アプリケーションがゼロまでスケールした状態でも、時間どおりに起動して予定したタスクを実行する組み込みの [scheduler](https://laravel.com/cloud/docs/scheduled-tasks)
- アプリケーションのファイル用の[Object storage](https://laravel.com/cloud/docs/resources/object-storage)
- マネージドの [WebSocket servers](https://laravel.com/cloud/docs/resources/websockets)
- 設定不要の HTTPS、グローバルな [edge network](https://laravel.com/cloud/docs/network)、[logs](https://laravel.com/cloud/docs/logs)、[metrics](https://laravel.com/cloud/docs/metrics/overview)

<!-- You don't need to configure Laravel for Cloud. When your application starts there, it listens on the address and port that Cloud gives it, so you don't set `SERVER_HOST` or `SERVER_PORT`, and it [trusts Cloud's proxies](middleware.md#trusting-proxies). Cloud also generates a separate `APP_KEY` for each environment. When you create your Cloud environment, add your frontend and Go builds to its build commands and your migrations to its deploy commands: -->
Cloud向けのLaravel設定は不要です。Cloudが渡すアドレスとポートで待ち受けるため、`SERVER_HOST` や `SERVER_PORT` の指定は不要で、Cloudのプロキシも信頼します（[trusts Cloud's proxies](middleware.md#trusting-proxies)）。環境ごとに別の `APP_KEY` も生成します。環境作成時に、ビルドコマンドへフロントエンドとGoのビルドを、デプロイコマンドへマイグレーションを追加してください。

```shell
# Build commands
npm ci && npm run build
go build -o app .

# Deploy commands
./app migrate --force
```

<!-- Cloud runs your binary to serve your application. For queued jobs, set `QUEUE_CONNECTION=cloud` to use Cloud's [managed queues](queues.md#laravel-cloud). For [broadcasting](broadcasting.md), use Cloud's managed Reverb instead of running the local [`reverb:start`](websockets.md) server in production. -->
Cloudはバイナリを実行してアプリケーションを配信します。キュージョブには `QUEUE_CONNECTION=cloud` を設定し、Cloudの[managed queues](queues.md#laravel-cloud)を使ってください。[broadcasting](broadcasting.md)では、本番でローカルの[`reverb:start`](websockets.md)サーバーを起動せず、CloudのマネージドReverbを使います。

<!-- Application logs, scheduled command output, and reported server errors stream to Cloud's [Logs](https://laravel.com/cloud/docs/logs) page automatically. -->
アプリケーションのログ、スケジュールされたコマンドの出力、報告されたサーバーエラーは、Cloud の [Logs](https://laravel.com/cloud/docs/logs) ページへ自動的にストリーミングされます。

<!-- Cloud runs your [scheduled tasks](scheduling.md) too, with no cron entry to manage. Enable the **Scheduler** toggle on your environment's App cluster, as Cloud's [scheduled tasks guide](https://laravel.com/cloud/docs/scheduled-tasks) shows, and Cloud runs `schedule:run` every minute. When your environment runs several instances, mark tasks that should run only once with [`OnOneRunner`](scheduling.md#running-on-one-runner), and set `CACHE_STORE` to a store every instance shares, such as `database`. -->
Cloud は [scheduled tasks](scheduling.md) も実行するため、cron エントリを管理する必要はありません。Cloud の [scheduled tasks guide](https://laravel.com/cloud/docs/scheduled-tasks) に示されているとおり、環境の App クラスターで **Scheduler** トグルを有効にすると、Cloud が毎分 `schedule:run` を実行します。環境で複数のインスタンスを実行する場合は、1 回だけ実行すべきタスクに [`OnOneRunner`](scheduling.md#running-on-one-runner) を指定し、`CACHE_STORE` を `database` などのすべてのインスタンスで共有するストアに設定してください。

<!-- To deploy your first application, [get started with Laravel Cloud](https://laravel.com/cloud). -->
最初のアプリケーションをデプロイするには、[get started with Laravel Cloud](https://laravel.com/cloud) を参照してください。
