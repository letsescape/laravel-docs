<!-- # WebSockets -->
# WebSockets

- [Introduction](#introduction)
    - [The Pusher protocol](#the-pusher-protocol)
- [Installation](#installation)
- [Configuration](#configuration)
    - [Application credentials](#application-credentials)
    - [Server address](#server-address)
    - [TLS](#tls)
    - [Allowed origins](#allowed-origins)
    - [Connection timeouts and limits](#connection-timeouts-and-limits)
    - [Client events](#client-events)
    - [Rate limiting](#rate-limiting)
    - [Serving multiple applications](#serving-multiple-applications)
- [Running the server](#running-the-server)
    - [Debugging](#debugging)
    - [Middleware](#middleware)
- [Production](#production)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel ships with Reverb, a local WebSocket server so you can develop realtime features with [broadcasting](broadcasting.md) and Laravel Echo on your machine without running an external service. -->
Laravel にはローカル WebSocket サーバーの Reverb が含まれています。外部サービスを動かさずに、手元のマシンで [broadcasting](broadcasting.md) と Laravel Echo を使ったリアルタイム機能を開発できます。

<!-- For example, while building an order tracking page, you can start Reverb alongside your application, dispatch an `OrderShipped` event from a handler, and watch the update arrive in your browser over a local WebSocket connection. -->
例えば注文追跡ページの開発時に、アプリケーションと一緒に Reverb を起動してハンドラーから `OrderShipped` イベントを送出すると、ローカル WebSocket 接続で更新がブラウザーに届く様子を確認できます。

<!-- This server is for local development. When you deploy to production, switch your credentials to managed Reverb on [Laravel Cloud](https://laravel.com/cloud). To learn how to broadcast events, authorize private and presence channels, and subscribe from the browser with Echo, check out the [broadcasting guide](broadcasting.md). -->
このサーバーはローカル開発用です。本番環境へデプロイする際は、認証情報を [Laravel Cloud](https://laravel.com/cloud) のマネージド Reverb 用に切り替えてください。イベントのブロードキャスト、プライベートチャネルとプレゼンスチャネルの認可、Echo によるブラウザーからの購読については [broadcasting guide](broadcasting.md) を参照してください。

<a name="the-pusher-protocol"></a>
<!-- ### The Pusher protocol -->
### The Pusher protocol

<!-- Reverb implements the Pusher protocol rather than a raw WebSocket wire format. Because of that, you don't need to build message framing, reconnection handling, or channel routing yourself. Laravel Echo, `pusher-js`, and any other Pusher-compatible client library can connect to Reverb without custom adapters, and you can move from local `reverb:start` to managed Reverb on [Laravel Cloud](https://laravel.com/cloud) by updating only your environment variables. -->
Reverb は素の WebSocket 通信形式ではなく Pusher プロトコルを実装しています。そのため、メッセージのフレーミング、再接続、チャネルのルーティングを自作する必要はありません。Laravel Echo、`pusher-js`、その他の Pusher 互換クライアントは独自アダプターなしで接続でき、環境変数を更新するだけでローカルの `reverb:start` から [Laravel Cloud](https://laravel.com/cloud) のマネージド Reverb へ移行できます。

<!-- Rather than passing messages directly between individual sockets, the protocol organizes connections around named channels and client events: -->
プロトコルは個々のソケット間で直接メッセージを渡すのではなく、名前付きチャネルとクライアントイベントを中心に接続を構成します。

<!--
- **Public channels** let any connected client subscribe without authorization and receive broadcast events, such as deployment notices or live scores.
- **Private channels** (`private-*`) restrict user-specific updates, such as order status changes, to authorized subscribers. In Laravel, you [authorize a private channel](broadcasting.md#authorizing-subscriptions) with a single callback in `src/routes/channels.rs` that returns `true` or `false`.
- **Presence channels** (`presence-*`) build on private channels by tracking which users are currently subscribed. Reverb sends each new subscriber the current member list and notifies other subscribers as members join or leave. You [authorize a presence channel](broadcasting.md#authorizing-subscriptions) in `src/routes/channels.rs` by returning the member's details, and track who is online with Echo's [`useEchoPresence`](broadcasting.md#public-and-presence-channels) hook.
- **Cache channels** (`cache-*`, `private-cache-*`, and `presence-cache-*`) remember the most recent event published to the channel and replay it immediately when a new client subscribes.
- **Client events** (`client-*`) let subscribed browsers send messages, such as typing indicators, to other subscribers on a private or presence channel directly through Reverb without making an HTTP request to your application. Send and receive them with Echo's [`whisper`](broadcasting.md#client-events) helpers.
-->
- **パブリックチャネル**では、接続済みのすべてのクライアントが認可なしで購読し、デプロイ通知やライブスコアなどのイベントを受信できます。
- **プライベートチャネル**（`private-*`）は、注文状態の変更などユーザー固有の更新を認可済みの購読者に限定します。Laravel では `src/routes/channels.rs` に `true` または `false` を返すコールバックを一つ定義して [authorize a private channel](broadcasting.md#authorizing-subscriptions) を行います。
- **プレゼンスチャネル**（`presence-*`）はプライベートチャネルを拡張し、現在購読中のユーザーを追跡します。Reverb は新しい購読者へメンバー一覧を送り、参加や退出を他の購読者へ通知します。`src/routes/channels.rs` でメンバー情報を返して [authorize a presence channel](broadcasting.md#authorizing-subscriptions) を行い、Echo の [`useEchoPresence`](broadcasting.md#public-and-presence-channels) フックでオンラインのユーザーを追跡します。
- **キャッシュチャネル**（`cache-*`、`private-cache-*`、`presence-cache-*`）はチャネルに公開された最新のイベントを保持し、新しいクライアントの購読時に即座に再送します。
- **クライアントイベント**（`client-*`）では、購読中のブラウザーがアプリケーションへ HTTP リクエストを送らず、Reverb を通じてプライベートまたはプレゼンスチャネルの他の購読者へ入力中表示などのメッセージを直接送れます。Echo の [`whisper`](broadcasting.md#client-events) ヘルパで送受信します。

<!-- Reverb doesn't need access to your database or sessions. When a browser subscribes to a private or presence channel, Echo asks your application at `POST /broadcasting/auth`, and Laravel signs the authorization with `REVERB_APP_SECRET` so Reverb can verify it directly. Your application uses the same secret to sign the HTTP requests that publish broadcast events to Reverb. -->
Reverb はデータベースやセッションへアクセスする必要がありません。ブラウザーがプライベートまたはプレゼンスチャネルを購読すると、Echo が `POST /broadcasting/auth` でアプリケーションに問い合わせ、Laravel が `REVERB_APP_SECRET` で認可情報に署名します。Reverb はそれを直接検証できます。アプリケーションは同じ秘密値で、Reverb へイベントを公開する HTTP リクエストにも署名します。

<a name="installation"></a>
<!-- ## Installation -->
## Installation

<!-- The local Reverb server is enabled through the optional `reverb` Cargo feature, which is off by default so applications that don't run it don't compile its dependencies. Add `reverb` to the features your application already enables for `laravel-rust` in `Cargo.toml`: -->
ローカル Reverb サーバーは、オプションの Cargo 機能 `reverb` で有効になります。使用しないアプリケーションが依存関係をコンパイルしないよう、デフォルトでは無効です。`Cargo.toml` の `laravel-rust` で有効にしている機能の一覧へ `reverb` を追加してください。

```toml
[dependencies]
laravel-rust = { version = "0.1", features = ["database-postgres", "redis", "sqs", "reverb"] }
```

<!-- Enabling the `reverb` feature registers the `reverb:start` console command in your application. You need this feature only to run `reverb:start` locally. Publishing broadcasts to managed Reverb on [Laravel Cloud](https://laravel.com/cloud) works without it. -->
`reverb` 機能を有効にすると、アプリケーションへ `reverb:start` コマンドが登録されます。この機能はローカルで `reverb:start` を実行する場合にだけ必要です。[Laravel Cloud](https://laravel.com/cloud) のマネージド Reverb へのブロードキャストは、この機能なしでも動作します。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Reverb reads its server address and application settings from environment variables in your `.env` file. For most local setups, you need to set only your application credentials and can keep the defaults for everything else. -->
Reverb は `.env` の環境変数からサーバーアドレスとアプリケーション設定を読み込みます。多くのローカル環境では、認証情報だけ設定すれば残りはデフォルトのままで利用できます。

<a name="application-credentials"></a>
<!-- ### Application credentials -->
### Application credentials

<!-- Before a browser or your application can talk to Reverb, both sides need matching application credentials to verify WebSocket connections and signed broadcast requests. Add `REVERB_APP_ID`, `REVERB_APP_KEY`, and `REVERB_APP_SECRET` to your `.env` file: -->
ブラウザーやアプリケーションが Reverb と通信するには、WebSocket 接続と署名付きブロードキャストリクエストを検証するため、両側に一致する認証情報が必要です。`.env` に `REVERB_APP_ID`、`REVERB_APP_KEY`、`REVERB_APP_SECRET` を追加してください。

```ini
REVERB_APP_ID=my-app-id
REVERB_APP_KEY=my-app-key
REVERB_APP_SECRET=my-app-secret
```

<!-- `reverb:start` reads the same three variables that the `reverb` [broadcast connection](broadcasting.md#configuration) uses, so your application and local Reverb server stay in sync without duplicating credentials. Set all three values before starting the server, or `reverb:start` exits with an error. -->
`reverb:start` は `reverb` [broadcast connection](broadcasting.md#configuration) と同じ三つの変数を読むため、認証情報を重複させずにアプリケーションとローカルサーバーを一致させられます。起動前に三つとも設定してください。設定がなければ `reverb:start` はエラーで終了します。

<!-- Keep `REVERB_APP_SECRET` on the server. Browsers need only `REVERB_APP_KEY`, which your `.env` file exposes to Vite as `VITE_REVERB_APP_KEY`. To learn how to enable `BROADCAST_CONNECTION=reverb` and configure Echo in the browser, check out the [broadcasting guide](broadcasting.md#installing-echo). -->
`REVERB_APP_SECRET` はサーバー内だけに保持してください。ブラウザーが必要とするのは `REVERB_APP_KEY` だけで、`.env` から `VITE_REVERB_APP_KEY` として Vite へ公開します。`BROADCAST_CONNECTION=reverb` の有効化とブラウザーの Echo 設定については [broadcasting guide](broadcasting.md#installing-echo) を参照してください。

<a name="server-address"></a>
<!-- ### Server address -->
### Server address

<!-- By default, Reverb listens on `0.0.0.0` and port `8080` so it accepts connections on every network interface. If port `8080` is already in use on your machine or you want to bind only to loopback, set `REVERB_SERVER_HOST` and `REVERB_SERVER_PORT` in your `.env` file. -->
Reverb はデフォルトで `0.0.0.0` のポート `8080` を待ち受け、すべてのネットワークインターフェースから接続を受け付けます。`8080` が使用中の場合やループバックだけにバインドする場合は、`.env` で `REVERB_SERVER_HOST` と `REVERB_SERVER_PORT` を設定します。

<!-- Keep `REVERB_SERVER_HOST` and `REVERB_SERVER_PORT` distinct from `REVERB_HOST` and `REVERB_PORT`. `REVERB_SERVER_HOST` and `REVERB_SERVER_PORT` tell `reverb:start` which address to bind to, while `REVERB_HOST` and `REVERB_PORT` tell your application and browsers where to connect. For example, Reverb may listen on `0.0.0.0:8080` while your application and browsers connect to `localhost:8080`: -->
`REVERB_SERVER_HOST`、`REVERB_SERVER_PORT` と `REVERB_HOST`、`REVERB_PORT` を区別してください。`REVERB_SERVER_HOST` と `REVERB_SERVER_PORT` は `reverb:start` のバインド先を、`REVERB_HOST` と `REVERB_PORT` はアプリケーションやブラウザーの接続先を指定します。例えば、Reverb が `0.0.0.0:8080` で待ち受け、アプリケーションとブラウザーが `localhost:8080` へ接続できます。

```ini
REVERB_SERVER_HOST=0.0.0.0
REVERB_SERVER_PORT=8080

REVERB_HOST=localhost
REVERB_PORT=8080
```

<!-- You may also configure two optional server settings in `.env` when your local setup needs them: -->
ローカル環境で必要な場合は、`.env` で次の二つのサーバー設定も指定できます。

| 変数 | デフォルト | 用途 |
| --- | --- | --- |
| `REVERB_SERVER_PATH` | 空 | リバースプロキシがサブパスを Reverb へ転送するとき、すべてのルートへ `/reverb` などの接頭パスを追加します。 |
| `REVERB_MAX_REQUEST_SIZE` | `10000` | 受け付ける HTTP API リクエスト本文の最大バイト数。超えるリクエストには `413` を返します。 |

<a name="tls"></a>
<!-- ### TLS -->
### TLS

<!-- When your local application serves pages over HTTPS, browsers block insecure `ws://` connections from those pages. You may have `reverb:start` serve `wss://` and `https://` directly by pointing `REVERB_SERVER_TLS_CERT` at a PEM certificate file in your `.env` file. -->
ローカルアプリケーションが HTTPS でページを提供すると、ブラウザーはそのページからの安全でない `ws://` 接続を拒否します。`.env` の `REVERB_SERVER_TLS_CERT` に PEM 証明書ファイルを指定すれば、`reverb:start` で `wss://` と `https://` を直接提供できます。

<!-- Your application's `reverb` broadcaster trusts your operating system's certificate store, so a certificate signed by a locally trusted certificate authority works for both browsers and your application. For example, you may install a local certificate authority and generate a `localhost` certificate in your application's root directory with [mkcert](https://github.com/FiloSottile/mkcert): -->
アプリケーションの `reverb` ブロードキャスターは OS の証明書ストアを信頼するため、ローカルで信頼された認証局の証明書をブラウザーとアプリケーションの両方で使えます。例えば [mkcert](https://github.com/FiloSottile/mkcert) でローカル認証局をインストールし、アプリケーションのルートに `localhost` 証明書を作成できます。

```shell
mkcert -install
mkcert localhost
```

<!-- `mkcert localhost` creates `localhost.pem` and `localhost-key.pem`. Point `REVERB_SERVER_TLS_CERT` and `REVERB_SERVER_TLS_KEY` at those files in `.env`, set `REVERB_HOST` to a hostname the certificate covers, and set `REVERB_SCHEME` to `https`: -->
`mkcert localhost` は `localhost.pem` と `localhost-key.pem` を作成します。`.env` の `REVERB_SERVER_TLS_CERT` と `REVERB_SERVER_TLS_KEY` にこれらを指定し、`REVERB_HOST` には証明書の対象ホスト名を、`REVERB_SCHEME` には `https` を設定してください。

```ini
REVERB_SERVER_TLS_CERT=localhost.pem
REVERB_SERVER_TLS_KEY=localhost-key.pem

REVERB_HOST=localhost
REVERB_SCHEME=https
```

<!-- With `REVERB_SCHEME=https`, Echo connects over `wss://` and your application publishes broadcasts over `https://`. When `REVERB_SERVER_TLS_CERT` is set, `reverb:start` accepts only TLS connections on its port and prints `Reverb running at wss://…` when it starts. -->
`REVERB_SCHEME=https` では Echo が `wss://` で接続し、アプリケーションは `https://` でブロードキャストします。`REVERB_SERVER_TLS_CERT` が設定されると、`reverb:start` はそのポートで TLS 接続だけを受け付け、起動時に `Reverb running at wss://…` と表示します。

<!-- Relative paths resolve against your application's base path, and the certificate file may hold intermediate certificates after the server's certificate. You need `REVERB_SERVER_TLS_KEY` only when the private key is in a separate file. When `REVERB_SERVER_TLS_KEY` is unset, `reverb:start` reads the key from the certificate file. If the certificate file holds no key, `reverb:start` exits with an error that tells you to set `REVERB_SERVER_TLS_KEY`. -->
相対パスはアプリケーションのベースパスを基準に解決され、証明書ファイルにはサーバー証明書の後に中間証明書も格納できます。秘密鍵が別ファイルにある場合だけ `REVERB_SERVER_TLS_KEY` が必要です。`REVERB_SERVER_TLS_KEY` が未設定なら `reverb:start` は証明書ファイルから鍵を読みます。鍵がなければ `reverb:start` は `REVERB_SERVER_TLS_KEY` の設定を求めるエラーで終了します。

<a name="allowed-origins"></a>
<!-- ### Allowed origins -->
### Allowed origins

<!-- By default, Reverb accepts WebSocket connections from any origin (`*`). If you want to mirror stricter origin rules while developing locally, set `REVERB_APP_ALLOWED_ORIGINS` to a comma-separated list of hostnames: -->
デフォルトでは Reverb はすべてのオリジン（`*`）から WebSocket 接続を受け付けます。ローカル開発で厳格なオリジン規則を再現するには、`REVERB_APP_ALLOWED_ORIGINS` にホスト名をカンマ区切りで指定します。

```ini
REVERB_APP_ALLOWED_ORIGINS=localhost,*.myapp.test
```

<!-- Reverb compares each entry against the hostname of the browser's `Origin` header, so list hostnames rather than full URLs with schemes or ports. A `*` wildcard matches any sequence of characters in the hostname. For example, `*.myapp.test` allows `http://app.myapp.test:5173`, and it rejects both `https://myapp.test` and connections without an `Origin` header. -->
各項目はブラウザーの `Origin` ヘッダーのホスト名と比較されるため、スキームやポートを含む URL ではなくホスト名を指定してください。`*` はホスト名内の任意の文字列に一致します。例えば `*.myapp.test` は `http://app.myapp.test:5173` を許可し、`https://myapp.test` と `Origin` ヘッダーのない接続は拒否します。

<a name="connection-timeouts-and-limits"></a>
<!-- ### Connection timeouts and limits -->
### Connection timeouts and limits

<!-- Reverb checks that idle connections are still alive and caps message sizes and subscriptions for each application. The defaults work for most local development, and you may override any of them in `.env`: -->
Reverb はアイドル接続が生きているかを確認し、アプリケーションごとにメッセージサイズと購読数を制限します。デフォルト値は多くのローカル開発に適しており、`.env` で上書きできます。

| 変数 | デフォルト | 用途 |
| --- | --- | --- |
| `REVERB_APP_PING_INTERVAL` | `60` | 接続が無通信のまま ping を送るまでの秒数。その後さらに同じ時間無通信なら接続を閉じます。 |
| `REVERB_APP_ACTIVITY_TIMEOUT` | `30` | ブラウザーが Reverb からの通信なしで待機し、ping を送るまでの秒数。 |
| `REVERB_APP_MAX_MESSAGE_SIZE` | `10000` | ブラウザーが送信できる WebSocket メッセージの最大バイト数。 |
| `REVERB_APP_MAX_CONNECTIONS` | 無制限 | アプリケーションで同時に開ける WebSocket 接続の最大数。 |
| `REVERB_APP_MAX_CHANNELS_PER_CONNECTION` | `1000` | 一つのブラウザー接続が同時に購読できるチャネルの最大数。 |

<a name="client-events"></a>
<!-- ### Client events -->
### Client events

<!-- When browsers send [client events](broadcasting.md#client-events) such as typing indicators with Echo's `whisper` method, Reverb relays those `client-` events directly to the other subscribers on the channel. The `REVERB_APP_ACCEPT_CLIENT_EVENTS_FROM` variable controls which connections may send them: -->
ブラウザーが Echo の `whisper` メソッドで入力中表示などの [client events](broadcasting.md#client-events) を送ると、Reverb はその `client-` イベントを同じチャネルの他の購読者へ直接中継します。送信可能な接続は `REVERB_APP_ACCEPT_CLIENT_EVENTS_FROM` で制御します。

<!--
- `members` (default): Allows only connections subscribed to the channel to send client events. On presence channels, Reverb attaches the sender's presence `user_id` so a browser cannot impersonate another member.
- `all`: Allows any open connection to send client events, even if it is not subscribed to the channel.
- `none`: Disables client events and replies to each one with an error.
-->
- `members`（デフォルト）は、そのチャネルを購読中の接続だけにクライアントイベントを許可します。プレゼンスチャネルでは送信者の `user_id` を付けるため、ブラウザーが別のメンバーになりすますことを防ぎます。
- `all` は、チャネルを購読していない接続も含め、開いているすべての接続にクライアントイベントを許可します。
- `none` はクライアントイベントを無効にし、それぞれにエラーを返します。

<!-- For example, to turn off client events for your local application, set the variable to `none` in `.env`: -->
例えばローカルアプリケーションでクライアントイベントを無効にするには、`.env` でこの変数を `none` に設定します。

```ini
REVERB_APP_ACCEPT_CLIENT_EVENTS_FROM=none
```

<a name="rate-limiting"></a>
<!-- ### Rate limiting -->
### Rate limiting

<!-- Reverb can cap how many messages each browser connection may send in a time window. Rate limiting is off by default, and you may turn it on in `.env` when testing how your frontend handles throttled connections: -->
Reverb はブラウザー接続ごとに、一定時間内に送信できるメッセージ数を制限できます。レート制限はデフォルトで無効ですが、フロントエンドが制限された接続をどう処理するかをテストする際に `.env` で有効にできます。

```ini
REVERB_APP_RATE_LIMITING_ENABLED=true
REVERB_APP_RATE_LIMIT_MAX_ATTEMPTS=60
REVERB_APP_RATE_LIMIT_DECAY_SECONDS=60
REVERB_APP_RATE_LIMIT_TERMINATE=false
```

<!-- Each window starts when a connection sends its first message and lasts for `REVERB_APP_RATE_LIMIT_DECAY_SECONDS` seconds (default `60`). Within that window, a connection may send up to `REVERB_APP_RATE_LIMIT_MAX_ATTEMPTS` messages (default `60`). When a connection exceeds the limit, Reverb replies with a rate-limit error and leaves the connection open by default. Set `REVERB_APP_RATE_LIMIT_TERMINATE=true` to close the connection instead. -->
各期間は接続が最初のメッセージを送った時点で始まり、`REVERB_APP_RATE_LIMIT_DECAY_SECONDS` 秒（デフォルト `60`）続きます。その間、最大 `REVERB_APP_RATE_LIMIT_MAX_ATTEMPTS` 件（デフォルト `60`）を送信できます。制限を超えるとレート制限エラーを返し、デフォルトでは接続を維持します。接続を閉じるには `REVERB_APP_RATE_LIMIT_TERMINATE=true` を設定してください。

<a name="serving-multiple-applications"></a>
<!-- ### Serving multiple applications -->
### Serving multiple applications

<!-- Environment variables configure one application, and that covers most projects. When you develop two applications side by side on your machine, such as a storefront and an admin dashboard, one local Reverb server can serve both if you register the second application in a `src/config/reverb.rs` [configuration file](configuration.md#config-files). -->
環境変数は一つのアプリケーションを設定し、多くのプロジェクトではそれで十分です。ストアと管理画面など二つのアプリケーションを同時に開発する場合は、`src/config/reverb.rs` [configuration file](configuration.md#config-files) に二つ目を登録すれば、一つのローカル Reverb サーバーで両方を提供できます。

<!-- Start from `Reverb::from_env(env)` to keep your primary application's environment settings, build each extra application with `App::new`, adjust any fields you need, and push it onto `reverb.apps`: -->
`Reverb::from_env(env)` から始めて主アプリケーションの環境設定を保持し、追加のアプリケーションを `App::new` で作成します。必要なフィールドを調整して `reverb.apps` に追加してください。

```rust
// src/config/reverb.rs
use laravel::config::reverb::{App, ClientEvents, Reverb};
use laravel::config::{self, Env};

#[config::section]
fn reverb(env: &Env) -> Reverb {
    let mut reverb = Reverb::from_env(env);

    let mut admin = App::new(
        env.require::<String>("ADMIN_REVERB_APP_ID"),
        env.require::<String>("ADMIN_REVERB_APP_KEY"),
        env.require::<String>("ADMIN_REVERB_APP_SECRET"),
    );

    admin.allowed_origins = vec!["admin.myapp.test".into()];
    admin.client_events = ClientEvents::None;

    reverb.apps.push(admin);

    reverb
}
```

<!-- Declare `mod reverb;` in `src/config/mod.rs` so your application loads the file. -->
ファイルを読み込むため、`src/config/mod.rs` に `mod reverb;` を宣言してください。

<a name="running-the-server"></a>
<!-- ## Running the server -->
## Running the server

<!-- Once you enable the `reverb` feature and set your credentials in `.env`, start the local Reverb server using the `reverb:start` command: -->
`reverb` 機能を有効にして `.env` に認証情報を設定したら、`reverb:start` コマンドでローカル Reverb サーバーを起動します。

```shell
laravel reverb:start
```

<!-- Reverb listens on `0.0.0.0:8080` by default and prints its WebSocket URL when it is ready. Press `Ctrl+C` to stop the server. Reverb closes open connections before exiting. -->
Reverb はデフォルトで `0.0.0.0:8080` を待ち受け、準備ができると WebSocket URL を表示します。停止するには `Ctrl+C` を押します。Reverb は終了前に開いている接続を閉じます。

<!-- If you need a different host or port for a single run without changing `.env`, pass `--host` or `--port`: -->
`.env` を変更せず、一回だけ別のホストやポートで実行するには、`--host` または `--port` を渡します。

```shell
laravel reverb:start --host=127.0.0.1 --port=9000
```

<!-- If your setup serves Reverb under a path prefix, pass `--path` to override `REVERB_SERVER_PATH` for that run: -->
接頭パスの下で Reverb を提供する場合は、`--path` を渡すとその実行だけ `REVERB_SERVER_PATH` を上書きできます。

```shell
laravel reverb:start --path=/reverb
```

<!-- Because Laravel delivers broadcast events through your queue by default, run your web server and [queue worker](queues.md#running-the-worker) in another terminal alongside `laravel reverb:start`. Running [`laravel dev`](development.md#running-your-application-locally) starts the web server, queue worker, and Vite together. -->
Laravel はデフォルトでキューからブロードキャストイベントを配信するため、`laravel reverb:start` とともに別のターミナルで Web サーバーと [queue worker](queues.md#running-the-worker) を起動してください。[`laravel dev`](development.md#running-your-application-locally) を実行すると、Web サーバー、キューワーカー、Vite が一緒に起動します。

<a name="debugging"></a>
<!-- ### Debugging -->
### Debugging

<!-- By default, Reverb prints only its startup address. When you troubleshoot a missed event or a failed subscription, pass `--debug` to watch live server activity: -->
Reverb はデフォルトで起動アドレスだけを表示します。届かないイベントや購読失敗を調べるには、`--debug` を付けてサーバーの動作をリアルタイムに確認します。

```shell
laravel reverb:start --debug
```

<!-- With `--debug` enabled, Reverb prints connections opening and closing, channel subscriptions and unsubscriptions, whispers, published events with their recipient counts, and protocol errors. -->
`--debug` を有効にすると、接続の開始と終了、チャネルの購読と解除、whisper、宛先数を含む公開イベント、プロトコルエラーが表示されます。

<a name="middleware"></a>
<!-- ### Middleware -->
### Middleware

<!-- Because `reverb:start` runs its own HTTP server, your application's [middleware](middleware.md) doesn't run in front of Reverb automatically. To run middleware in front of Reverb, register it with `with_reverb` in `src/app.rs`. It accepts the same `#[middleware]` functions as `with_middleware`, so you can share middleware between your application and Reverb. -->
`reverb:start`は独自の HTTP サーバを実行するため、アプリケーションの[middleware](middleware.md)は Reverb の前段では自動的に実行されません。Reverb の前段でミドルウェアを実行するには、`src/app.rs`で`with_reverb`を使って登録します。`with_middleware`と同じ`#[middleware]`関数を受け付けるため、アプリケーションと Reverb でミドルウェアを共有できます。

<!-- For example, if you run Reverb behind a reverse proxy that attaches a secret header, you can reject requests that bypass the proxy: -->
たとえば、秘密のヘッダを付与するリバースプロキシの背後で Reverb を実行する場合、プロキシを経由しないリクエストを拒否できます。

```rust
use laravel::http::{Next, Request, Response, middleware};

#[middleware]
pub async fn ensure_proxied(request: Request, next: Next) -> laravel::Result<Response> {
    let secret = std::env::var("PROXY_SECRET").ok().filter(|s| !s.is_empty());

    if secret.is_none() || request.header("x-proxy-secret") != secret.as_deref() {
        return Err(laravel::abort(403));
    }

    Ok(next.run(request).await)
}
```

<!-- Then register the middleware in `src/app.rs`: -->
次に、`src/app.rs`でミドルウェアを登録します。

```rust
use crate::http::middleware::ensure_proxied;

Application::configure()
    // ...
    .with_reverb(|reverb, _| {
        reverb.middleware(ensure_proxied);
    })
```

<!-- Reverb runs this middleware on every incoming request to the Reverb server, including WebSocket upgrades (`/app/{key}`), the publishing API (`/apps`), and the `/up` health check. It runs once when a connection opens rather than on each WebSocket message. If you want to skip checks on a specific endpoint like `/up`, inspect `request.path()`, and returning a response before calling `next` sends a plain HTTP response without upgrading the connection. -->
Reverb は、WebSocket のアップグレード（`/app/{key}`）、配信 API（`/apps`）、`/up`のヘルスチェックを含む、Reverb サーバへのすべての受信リクエストでこのミドルウェアを実行します。WebSocket メッセージごとではなく、接続が開かれたときに一度実行されます。`/up`のような特定のエンドポイントでチェックをスキップしたい場合は、`request.path()`を確認します。また、`next`を呼び出す前にレスポンスを返すと、接続をアップグレードせずに通常の HTTP レスポンスが送信されます。

<!-- Because Reverb serves its own routes, your application's global, `web`, and `api` middleware don't run here, so Reverb middleware doesn't have a session, cookies, or a logged-in user, though it can still read `laravel::config()` and resolve [services](container.md). Returning an error like `abort(403)` responds with that status code and an empty body, and server errors or panics are still reported to your [error reporters](errors.md#reporting-errors). -->
Reverb は独自のルートを処理するため、アプリケーションのグローバル、`web`、`api`のミドルウェアはここでは実行されません。そのため、Reverb のミドルウェアにはセッション、Cookie、ログインユーザーがありませんが、`laravel::config()`の読み取りや[services](container.md)の解決は引き続き可能です。`abort(403)`のようなエラーを返すと、そのステータスコードと空のボディでレスポンスが返されます。また、サーバエラーやパニックは引き続き[error reporters](errors.md#reporting-errors)に報告されます。

<a name="production"></a>
<!-- ## Production -->
## Production

<!-- The `reverb:start` server is for local development. It runs in a single process, keeps all connections and channel state in memory, and does not scale across multiple servers. -->
`reverb:start` サーバーはローカル開発用です。単一プロセスで動き、すべての接続とチャネル状態をメモリに保持し、複数サーバーへの拡張には対応しません。

<!-- In production, use managed Reverb on [Laravel Cloud](https://laravel.com/cloud), which handles TLS and scaling for you. Point your production `REVERB_APP_ID`, `REVERB_APP_KEY`, `REVERB_APP_SECRET`, `REVERB_HOST`, `REVERB_PORT`, and `REVERB_SCHEME` variables at your Laravel Cloud Reverb cluster, and your application will publish to it without running `reverb:start`. -->
本番では TLS とスケーリングを管理する [Laravel Cloud](https://laravel.com/cloud) のマネージド Reverb を使います。本番の `REVERB_APP_ID`、`REVERB_APP_KEY`、`REVERB_APP_SECRET`、`REVERB_HOST`、`REVERB_PORT`、`REVERB_SCHEME` を Laravel Cloud Reverb クラスターに合わせれば、`reverb:start` を動かさずにブロードキャストできます。
