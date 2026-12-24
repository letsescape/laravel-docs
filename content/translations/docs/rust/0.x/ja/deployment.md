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

<!-- When you're ready to put your application in front of real users, you'll build it for production, give it a production environment, and keep its server, queue workers, and scheduler running. This guide walks through each step. If you'd rather not manage servers at all, skip ahead to [Laravel Cloud](#deploying-to-laravel-cloud), the fastest way to ship and scale a Laravel Rust application. -->
実際のユーザーにアプリケーションを提供する準備ができたら、本番用にビルドし、本番環境を設定して、サーバー、キューワーカー、スケジューラーを稼働させます。このガイドでは各手順を説明します。サーバーを自分で管理したくない場合は、Laravel Rust アプリケーションを最も速く公開、拡張できる [Laravel Cloud](#deploying-to-laravel-cloud) へ進んでください。

<a name="building-for-production"></a>
<!-- ## Building for production -->
## Building for production

<!-- Your application compiles to a single binary, with your migrations built in. Build it in release mode, and build your frontend assets alongside it: -->
アプリケーションは、マイグレーションを組み込んだ単一のバイナリにコンパイルされます。リリースモードでビルドし、フロントエンドのアセットも併せてビルドします。

```shell
cargo build --release
npm run build
```

<!-- Cargo writes the binary to `target/release/`, named after your project, such as `target/release/example-app`. Release builds take longer than development builds, but they run much faster, so always deploy a release build. -->
Cargo は `target/release/example-app` のように、プロジェクト名を使って `target/release/` にバイナリを出力します。リリースビルドには開発ビルドより時間がかかりますが、実行速度は大幅に速いため、常にリリースビルドをデプロイしてください。

<!-- If you use Inertia [server-side rendering](https://laravel.com/inertia/docs/server-side-rendering), build with `npm run build:ssr` instead, and set `INERTIA_SSR=true` in your production environment. -->
Inertia [server-side rendering](https://laravel.com/inertia/docs/server-side-rendering)を使用する場合は、代わりに`npm run build:ssr`でビルドし、本番環境で`INERTIA_SSR=true`を設定します。

<a name="what-goes-on-the-server"></a>
<!-- ## What goes on the server -->
## What goes on the server

<!-- The binary holds your Rust code, but your application still reads a few directories while it runs. Put these next to the binary on your server: -->
バイナリには Rust コードが含まれますが、アプリケーションは実行時にもいくつかのディレクトリを読み取ります。サーバー上で次のディレクトリをバイナリと同じ場所に配置します。

<!--
- `public/`, which holds the assets that `npm run build` writes to `public/build/`
- `resources/views/`, which holds your [views](views.md) and the root view every page renders in
- `lang/`, which holds your [translations](localization.md), if your application is translated
- `storage/`, which your application writes to, such as for uploads and log files
- `bootstrap/ssr/`, if you use server-side rendering
-->
- `public/`：`npm run build`が`public/build/`に書き出すアセットを格納します
- `resources/views/`：[views](views.md)と、すべてのページがその中にレンダリングされるルートビューを格納します
- `lang/`：アプリケーションを翻訳している場合に、[translations](localization.md)を格納します
- `storage/`：アップロードやログファイルなど、アプリケーションが書き込みを行うディレクトリです
- `bootstrap/ssr/`：サーバサイドレンダリングを使用する場合に必要です

<!-- Start the binary from your application's directory, the one that contains `public/`, `resources/`, and `storage/`. If your process manager starts it from somewhere else, set [`APP_BASE_PATH`](configuration.md#the-base-path) to your application's directory. -->
`public/`、`resources/`、`storage/` を含むアプリケーションのディレクトリからバイナリを起動します。プロセスマネージャーが別の場所から起動する場合は、[`APP_BASE_PATH`](configuration.md#the-base-path) にアプリケーションのディレクトリを設定してください。

<!--
> [!NOTE]
> A local `storage/` directory belongs to one server, and many hosts erase it on every deploy. In production, keep uploads in [Laravel Cloud Object Storage](filesystem.md#laravel-cloud-object-storage) or on an [S3-compatible disk](filesystem.md#s3-compatible-disks) instead.
-->
> [!NOTE]
> ローカルの `storage/` ディレクトリは1台のサーバーに属し、多くのホストではデプロイのたびに削除されます。本番環境では、代わりにアップロードされたファイルを [Laravel Cloud Object Storage](filesystem.md#laravel-cloud-object-storage) または [S3-compatible disk](filesystem.md#s3-compatible-disks) に保存してください。

<a name="environment-configuration"></a>
<!-- ## Environment configuration -->
## Environment configuration

<!-- Your production environment needs its own settings, either in a `.env` file on the server or in your host's environment variables. At a minimum, set these: -->
本番環境には、サーバーの `.env` ファイルまたはホストの環境変数で専用の設定を用意する必要があります。最低限、次の値を設定します。

```ini
APP_ENV=production
APP_DEBUG=false
APP_KEY=base64:...
APP_URL=https://example.com
DATABASE_URL=postgres://app:secret@db.internal/example
```

<!-- Use a different key in production than on your machine. On [Laravel Cloud](#deploying-to-laravel-cloud), each environment gets its own key automatically. On your own servers, generate one with `./example-app key:generate --show`. As your application grows, the [configuration guide](configuration.md) shows you how to add settings of your own and read them anywhere in your code. -->
本番ではローカルマシンと異なるキーを使ってください。[Laravel Cloud](#deploying-to-laravel-cloud) では各環境に専用のキーが自動で割り当てられます。自分のサーバーでは `./example-app key:generate --show` で生成します。アプリケーションが成長したら、[configuration guide](configuration.md) で独自の設定を追加し、コードのどこからでも読む方法を確認できます。

<!--
> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. With debug mode on, server errors render a page with the error, its causes, the route, and the request, for anyone to see.
-->
> [!WARNING]
> 本番環境では、必ず `APP_DEBUG` を `false` に設定してください。デバッグモードが有効な場合、サーバーエラーが発生すると、エラー、その原因、ルート、リクエストを含むページが表示され、誰でも閲覧できる状態になります。

<a name="running-the-server"></a>
<!-- ## Running the server -->
## Running the server

<!-- Run the binary with no arguments to serve your application: -->
引数を付けずにバイナリを実行すると、アプリケーションの配信を開始します。

```shell
./example-app
```

<!-- The server listens on `127.0.0.1:8000` by default. In a container, or anywhere the server must accept connections from other machines, listen on every interface instead: -->
サーバーはデフォルトで `127.0.0.1:8000` をリッスンします。コンテナ内など、別のマシンからの接続を受け付ける必要がある環境では、すべてのインターフェースをリッスンします。

```ini
SERVER_HOST=0.0.0.0
SERVER_PORT=8000
```

<!-- Run the server under a process manager, such as systemd or your container platform, so it starts with the machine and restarts if it stops. To deploy a new version, replace the binary and restart the process. -->
systemd やコンテナプラットフォームなどのプロセスマネージャーでサーバーを実行し、マシンの起動時に開始し、停止時には再起動されるようにします。新しいバージョンをデプロイするときは、バイナリを置き換えてプロセスを再起動します。

<a name="stopping-gracefully"></a>
<!-- ### Stopping gracefully -->
### Stopping gracefully

<!-- When your process manager stops the previous server with `SIGTERM` (or when you press Ctrl+C), Laravel stops accepting new connections and gives in-flight requests time to finish. `SERVER_SHUTDOWN_TIMEOUT` controls how long the server waits, defaulting to 20 seconds. Any request still running when the timeout expires receives a `503` response. Keep this value shorter than your process manager's kill grace period so the server exits cleanly before being terminated. -->
プロセスマネージャーが `SIGTERM` で以前のサーバーを停止したとき、または Ctrl+C を押したとき、Laravel は新しい接続の受付を停止し、処理中のリクエストが完了するまで待ちます。待機時間は `SERVER_SHUTDOWN_TIMEOUT` で指定し、デフォルトは20秒です。時間切れの時点で実行中のリクエストには `503` レスポンスを返します。強制終了前にサーバーが正常終了できるよう、この値をプロセスマネージャーの終了猶予時間より短くしてください。

<!-- During shutdown, [event streams](responses.md#event-streams) close immediately so browsers reconnect to the new instance. [Ticks](tasks.md#ticks) stop scheduling new runs, and any tick marked `run_on_shutdown` executes one final time after active requests and [background work](tasks.md#managed-background-work) finish. -->
終了処理中は、ブラウザーが新しいインスタンスへ再接続できるように [event streams](responses.md#event-streams) を直ちに閉じます。[Ticks](tasks.md#ticks) は新しい実行の予約を停止し、`run_on_shutdown` が付いたティックは、実行中のリクエストと [background work](tasks.md#managed-background-work) が終了した後、最後に1回実行されます。

<a name="behind-a-load-balancer"></a>
<!-- ### Behind a load balancer -->
### Behind a load balancer

<!-- Most production servers sit behind a load balancer that handles HTTPS. Tell Laravel to trust it, so `request.ip()` returns the client's address and the URLs your application generates start with `https://`: -->
多くの本番サーバーは HTTPS を処理するロードバランサーの背後にあります。`request.ip()` がクライアントのアドレスを返し、アプリケーションが生成する URL が `https://` で始まるよう、Laravel にロードバランサーを信頼させます。

```rust
// src/app.rs
.with_middleware(|middleware, _| {
    middleware.trust_proxies(["10.0.0.0/8"]);
})
```

<!-- Not sure what to put in that list? The [trusting proxies](middleware.md#trusting-proxies) section of the middleware guide helps you find your load balancer's addresses, and explains when trusting whichever proxy calls your application with `"*"` is enough instead. -->
そのリストに何を指定すればよいかわからない場合は、ミドルウェアガイドの [trusting proxies](middleware.md#trusting-proxies) セクションを参照してください。ロードバランサーのアドレスを見つける方法と、代わりに `"*"` を使ってアプリケーションを呼び出す任意のプロキシを信頼するだけで十分な場合について説明しています。

<a name="health-checks"></a>
<!-- ### Health checks -->
### Health checks

<!-- Load balancers and uptime monitors often need a way to tell whether your application is running. Your application answers at `/up`, which responds with a `200` once your application has started. Point your load balancer's health check at this URL. If `/up` clashes with one of your routes, or your load balancer expects another path, the [routing guide](routing.md#the-health-route) shows you how to change it. -->
ロードバランサーや稼働監視には、アプリケーションの動作を確認する方法が必要です。アプリケーションは起動完了後、`/up` で `200` を返します。ロードバランサーのヘルスチェックにこの URL を指定してください。`/up` が既存ルートと競合する場合や、別のパスが必要な場合は、[routing guide](routing.md#the-health-route) に変更方法があります。

<a name="limiting-connections"></a>
<!-- ### Limiting connections -->
### Limiting connections

<!-- By default, Laravel accepts up to 8,192 concurrent TCP connections (including idle keep-alive connections and open [event streams](responses.md#event-streams)) so a sudden traffic spike can't exhaust your server's memory. Once the server reaches that limit, new connections wait until an open one closes. -->
デフォルトでは、突然のトラフィックの急増によってサーバのメモリが枯渇しないよう、Laravelは最大8,192個の同時TCP接続を受け付けます（アイドル状態のkeep-alive接続と開いている[event streams](responses.md#event-streams)を含みます）。サーバがこの上限に達すると、新しい接続は開いている接続が閉じるまで待機します。

<!-- The default works well for most applications, though you may adjust it with the `SERVER_MAX_CONNECTIONS` environment variable: -->
デフォルト値はほとんどのアプリケーションに適していますが、環境変数`SERVER_MAX_CONNECTIONS`で調整できます。

```ini
SERVER_MAX_CONNECTIONS=2048
```

<!-- Lower the limit on memory-constrained servers, such as a 512 MB container, or raise it if your application holds thousands of long-lived connections open at once. You may also set `SERVER_MAX_CONNECTIONS=0` to disable the limit. -->
512 MBのコンテナなど、メモリに制約のあるサーバでは上限を下げ、アプリケーションが数千もの長時間維持される接続を同時に開いたままにする場合は上限を上げてください。また、`SERVER_MAX_CONNECTIONS=0`を設定して上限を無効にすることもできます。

<!-- Laravel also closes connections that remain idle without sending a request for 75 seconds, without affecting active requests, [event streams](responses.md#event-streams), or upgraded connections. You may adjust this timeout in seconds with `SERVER_IDLE_TIMEOUT`, or set it to `0` to disable it: -->
Laravelは、リクエストを送信せずに75秒間アイドル状態が続いた接続も閉じます。アクティブなリクエスト、[event streams](responses.md#event-streams)、アップグレードされた接続には影響しません。このタイムアウトは`SERVER_IDLE_TIMEOUT`で秒単位に調整するか、`0`に設定して無効にできます。

```ini
SERVER_IDLE_TIMEOUT=75
```

<!-- If a reverse proxy or load balancer sits in front of your server, keep `SERVER_IDLE_TIMEOUT` above the proxy's upstream idle timeout so the proxy does not reuse a closing connection. -->
サーバの前段にリバースプロキシやロードバランサがある場合、プロキシが閉じかけている接続を再利用しないように、`SERVER_IDLE_TIMEOUT`をプロキシのアップストリームのアイドルタイムアウトより大きくしてください。

<!-- So that slow clients can't hold connections, a request whose body arrives slower than 16 KB per 60 seconds on average fails with a `408` response. If clients upload bodies with long pauses, such as large uploads over unreliable mobile networks, you may give them more time with `SERVER_BODY_TIMEOUT`, in seconds, or set it to `0` to disable the limit: -->
低速なクライアントが接続を保持し続けないように、リクエストのボディの到着速度が平均で60秒あたり16 KB未満の場合、`408`レスポンスを返して失敗します。不安定なモバイルネットワーク経由の大容量アップロードなど、クライアントが長い中断を挟みながらボディをアップロードする場合は、`SERVER_BODY_TIMEOUT`に秒単位で値を指定して制限時間を延ばすか、`0`に設定して制限を無効にできます。

```ini
SERVER_BODY_TIMEOUT=120
```

<a name="running-migrations"></a>
<!-- ## Running migrations -->
## Running migrations

<!-- Run your [migrations](migrations.md) as part of each deploy, before the new version starts serving requests. In production, `migrate` asks you to confirm before it runs, so pass `--force` in a deploy script: -->
デプロイのたびに、新しいバージョンがリクエストを処理し始める前に [migrations](migrations.md) を実行します。本番では `migrate` が実行前に確認を求めるため、デプロイスクリプトでは `--force` を渡します。

```shell
./example-app migrate --force
```

<!-- If you deploy to several servers, run `migrate` from only one of them. On [Laravel Cloud](#deploying-to-laravel-cloud), you don't need to arrange this yourself: put `example-app migrate --force` in your deploy commands, and Cloud runs them once for each deploy, however many instances you have. -->
複数のサーバーにデプロイする場合は、そのうち1台だけで `migrate` を実行します。[Laravel Cloud](#deploying-to-laravel-cloud) ではこの調整は不要です。デプロイコマンドに `example-app migrate --force` を追加すると、インスタンス数に関係なく Cloud が各デプロイで1回実行します。

<a name="queue-workers-and-the-scheduler"></a>
<!-- ## Queue workers and the scheduler -->
## Queue workers and the scheduler

<!-- If your application dispatches [queued jobs](queues.md), run at least one queue worker under your process manager, next to the server: -->
アプリケーションが [queued jobs](queues.md) をディスパッチする場合は、サーバーとともに、プロセスマネージャーで少なくとも1つのキューワーカーを実行します。

```shell
./example-app queue:work
```

<!-- A worker runs the code it was compiled with, so restart your workers on every deploy, just as you restart the server. -->
ワーカーはコンパイル時のコードを実行するため、サーバーと同様に、デプロイのたびに再起動してください。

<!-- If your application has [scheduled tasks](scheduling.md), add one cron entry that runs the scheduler every minute: -->
アプリケーションに [scheduled tasks](scheduling.md) がある場合は、毎分スケジューラーを実行する cron エントリを1つ追加します。

```shell
* * * * * cd /path/to/example-app && ./example-app schedule:run >> /dev/null 2>&1
```

<!-- If your schedule has [sub-minute tasks](scheduling.md#sub-minute-tasks), run `schedule:interrupt` once the new build is in place, so a `schedule:run` that's already repeating them stops instead of running your previous build until the end of the minute: -->
スケジュールに [sub-minute tasks](scheduling.md#sub-minute-tasks) がある場合は、新しいビルドの配置後に `schedule:interrupt` を実行します。これにより、繰り返し実行中の `schedule:run` が、その分の終わりまで古いビルドを実行し続けずに停止します。

```shell
./example-app schedule:interrupt
```

<a name="deploying-to-laravel-cloud"></a>
<!-- ## Deploying to Laravel Cloud -->
## Deploying to Laravel Cloud

<!-- [Laravel Cloud](https://laravel.com/cloud) is a fully managed platform from the team behind Laravel, and it's the best way to ship and scale your Laravel Rust application. Push to Git, and Cloud builds your application, runs your migrations, and rolls out the new version with no downtime. -->
[Laravel Cloud](https://laravel.com/cloud) は Laravel の開発チームが提供するフルマネージドのプラットフォームで、Laravel Rust アプリケーションを公開、拡張する最適な方法です。Git にプッシュすると、Cloud がアプリケーションをビルドし、マイグレーションを実行して、新しいバージョンを無停止で展開します。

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
- トラフィックに追従する [Autoscaling](https://laravel.com/cloud/docs/compute#autoscaling) と、アイドル時の [scale-to-zero](https://laravel.com/cloud/docs/compute#scale-to-zero) により、使用した分だけ支払います。
- すべてのプルリクエスト用の [Preview environments](https://laravel.com/cloud/docs/preview-environments)
- マネージドの [MySQL](https://laravel.com/cloud/docs/resources/databases/laravel-mysql) および [Postgres](https://laravel.com/cloud/docs/resources/databases/postgres) データベースと [Valkey](https://laravel.com/cloud/docs/resources/caches/valkey) キャッシュ
- 待機中のジョブに応じてワーカーが拡張される [Managed queues](https://laravel.com/cloud/docs/queues)
- アプリケーションがゼロまでスケールした状態でも、時間どおりに起動して予定したタスクを実行する組み込みの [scheduler](https://laravel.com/cloud/docs/scheduled-tasks)
- アプリケーションのファイル用の [Object storage](https://laravel.com/cloud/docs/resources/object-storage)
- マネージドの [WebSocket servers](https://laravel.com/cloud/docs/resources/websockets)
- 設定不要の HTTPS、グローバルな [edge network](https://laravel.com/cloud/docs/network)、[logs](https://laravel.com/cloud/docs/logs)、[metrics](https://laravel.com/cloud/docs/metrics/overview)

<!-- Laravel already knows how to run on Cloud. When your application starts there, it listens on the address and port Cloud gives it, with no `SERVER_HOST` or `SERVER_PORT` to set, and each environment gets its own `APP_KEY`. When you create your Cloud environment, add your frontend build to its build commands and your migrations to its deploy commands: -->
Laravel は Cloud での実行に対応しています。Cloud 上で起動すると、`SERVER_HOST` や `SERVER_PORT` を設定せずに Cloud が指定するアドレスとポートをリッスンし、各環境に固有の `APP_KEY` が割り当てられます。Cloud 環境を作成するときは、ビルドコマンドにフロントエンドのビルドを、デプロイコマンドにマイグレーションを追加します。

```shell
# Build commands
cargo build --release
npm ci && npm run build

# Deploy commands
example-app migrate --force
```

<!-- Replace `example-app` with the `name` in your `Cargo.toml` file, because Cargo names your binary after your package. Cloud copies the binary to `/var/www/bin` and adds that directory to your `PATH`, so you don't need to write the full path. For example, you may run `example-app migrate:status` from your environment's [**Commands** tab](https://laravel.com/cloud/docs/environments#commands). -->
Cargoはパッケージにちなんでバイナリに名前を付けるため、`example-app`を`Cargo.toml`ファイル内の`name`に置き換えてください。Cloudはバイナリを`/var/www/bin`にコピーし、そのディレクトリを`PATH`に追加するため、フルパスを記述する必要はありません。たとえば、環境の[**Commands** tab](https://laravel.com/cloud/docs/environments#commands)から`example-app migrate:status`を実行できます。

<!-- Cloud runs your binary to serve your application. For queued jobs, enable the `sqs` feature and set `QUEUE_CONNECTION=cloud` to use Cloud's [managed queues](queues.md#laravel-cloud). For [broadcasting](broadcasting.md), use Cloud's managed Reverb instead of running the local [`reverb:start`](websockets.md) server in production. -->
Cloud はバイナリを実行してアプリケーションを配信します。キュージョブには `sqs` 機能を有効にして `QUEUE_CONNECTION=cloud` を設定し、Cloud の [managed queues](queues.md#laravel-cloud) を使用してください。[broadcasting](broadcasting.md) では、本番でローカルの [`reverb:start`](websockets.md) サーバーを起動する代わりに、Cloud のマネージド Reverb を使用します。

<!-- Application logs, scheduled command output, and reported server errors stream to Cloud's [Logs](https://laravel.com/cloud/docs/logs) page automatically. -->
アプリケーションのログ、スケジュールされたコマンドの出力、報告されたサーバーエラーは、Cloud の [Logs](https://laravel.com/cloud/docs/logs) ページへ自動的にストリーミングされます。

<!-- Cloud runs your [scheduled tasks](scheduling.md) too, with no cron entry to manage. Enable the **Scheduler** toggle on your environment's App cluster, as Cloud's [scheduled tasks guide](https://laravel.com/cloud/docs/scheduled-tasks) shows, and Cloud runs `schedule:run` every minute. When your environment runs several instances, mark tasks that should run only once with [`on_one_runner`](scheduling.md#running-on-one-runner), and set `CACHE_STORE` to a store every instance shares, such as `database`. -->
Cloud は cron エントリを管理することなく [scheduled tasks](scheduling.md) も実行します。Cloud の [scheduled tasks guide](https://laravel.com/cloud/docs/scheduled-tasks) に従って、環境の App クラスターで **Scheduler** を有効にすると、Cloud が毎分 `schedule:run` を実行します。複数のインスタンスを実行する場合は、1回だけ実行すべきタスクに [`on_one_runner`](scheduling.md#running-on-one-runner) を指定し、`CACHE_STORE` を `database` など全インスタンスで共有するストアに設定します。

<!-- To deploy your first application, [get started with Laravel Cloud](https://laravel.com/cloud). -->
最初のアプリケーションをデプロイするには、[get started with Laravel Cloud](https://laravel.com/cloud) を参照してください。
