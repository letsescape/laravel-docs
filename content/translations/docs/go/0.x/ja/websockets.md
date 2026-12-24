<!-- # WebSockets -->
# WebSockets

- [Introduction](#introduction)
    - [The Pusher protocol](#the-pusher-protocol)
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
LaravelにはローカルWebSocketサーバーのReverbが含まれています。外部サービスを実行せずに、自分のマシンで[broadcasting](broadcasting.md)とLaravel Echoを使ったリアルタイム機能を開発できます。

<!-- For example, while building an order tracking page, you can start Reverb alongside your application, dispatch an `OrderShipped` event from a handler, and watch the update arrive in your browser over a local WebSocket connection. -->
たとえば注文追跡ページを構築する場合、アプリケーションと一緒にReverbを起動し、ハンドラーから`OrderShipped`イベントをディスパッチすると、ローカルWebSocket接続を通じてブラウザーに更新が届く様子を確認できます。

<!-- This server is for local development. When you deploy to production, switch your credentials to managed Reverb on [Laravel Cloud](https://laravel.com/cloud). To learn how to broadcast events, authorize private and presence channels, and subscribe from the browser with Echo, check out the [broadcasting guide](broadcasting.md). -->
このサーバーはローカル開発用です。本番環境へデプロイする際は、[Laravel Cloud](https://laravel.com/cloud)のマネージドReverbの認証情報に切り替えてください。イベントのブロードキャスト、プライベートチャネルとプレゼンスチャネルの認可、Echoによるブラウザーからの購読については、[broadcasting guide](broadcasting.md)を参照してください。

<a name="the-pusher-protocol"></a>
<!-- ### The Pusher protocol -->
### The Pusher protocol

<!-- Reverb implements the Pusher protocol rather than a raw WebSocket wire format. Because of that, you don't need to build message framing, reconnection handling, or channel routing yourself. Laravel Echo, `pusher-js`, and any other Pusher-compatible client library can connect to Reverb without custom adapters, and you can move from local `reverb:start` to managed Reverb on [Laravel Cloud](https://laravel.com/cloud) by updating only your environment variables. -->
Reverbは、生のWebSocket通信形式ではなくPusherプロトコルを実装しています。そのため、メッセージのフレーミング、再接続処理、チャネルルーティングを自作する必要はありません。Laravel Echo、`pusher-js`などのPusher互換クライアントライブラリは、独自のアダプターなしでReverbに接続できます。環境変数の変更だけで、ローカルの`reverb:start`から[Laravel Cloud](https://laravel.com/cloud)のマネージドReverbへ移行できます。

<!-- Rather than passing messages directly between individual sockets, the protocol organizes connections around named channels and client events: -->
このプロトコルは、個々のソケット間でメッセージを直接渡す代わりに、名前付きチャネルとクライアントイベントを中心に接続を構成します。

<!--
- **Public channels** let any connected client subscribe without authorization and receive broadcast events, such as deployment notices or live scores.
- **Private channels** (`private-*`) restrict user-specific updates, such as order status changes, to authorized subscribers. In Laravel, you [authorize a private channel](broadcasting.md#authorizing-subscriptions) with a single callback in `routes/channels.go` that returns `true` or `false`.
- **Presence channels** (`presence-*`) build on private channels by tracking which users are currently subscribed. Reverb sends each new subscriber the current member list and notifies other subscribers as members join or leave. You [authorize a presence channel](broadcasting.md#authorizing-subscriptions) in `routes/channels.go` by returning a `*broadcast.Member` with the member's details, and track who is online with Echo's [`useEchoPresence`](broadcasting.md#public-and-presence-channels) hook.
- **Cache channels** (`cache-*`, `private-cache-*`, and `presence-cache-*`) remember the most recent event published to the channel and replay it immediately when a new client subscribes.
- **Client events** (`client-*`) let subscribed browsers send messages, such as typing indicators, to other subscribers on a private or presence channel directly through Reverb without making an HTTP request to your application. Send and receive them with Echo's [`whisper`](broadcasting.md#client-events) helpers.
-->
- **パブリックチャネル**では、接続中のどのクライアントも認可なしで購読し、デプロイ通知や試合の速報などのブロードキャストイベントを受信できます。
- **プライベートチャネル**（`private-*`）は、注文状況の変更などユーザー固有の更新を、認可された購読者だけに制限します。Laravelでは、`routes/channels.go`に`true`または`false`を返すコールバックを1つ定義して、[authorize a private channel](broadcasting.md#authorizing-subscriptions)を行います。
- **プレゼンスチャネル**（`presence-*`）はプライベートチャネルを拡張し、現在購読しているユーザーを追跡します。Reverbは新しい購読者に現在のメンバー一覧を送り、メンバーの参加や退出を他の購読者に通知します。`routes/channels.go`でメンバー情報を含む`*broadcast.Member`を返して[authorize a presence channel](broadcasting.md#authorizing-subscriptions)を行い、Echoの[`useEchoPresence`](broadcasting.md#public-and-presence-channels)フックでオンラインのユーザーを追跡します。
- **キャッシュチャネル**（`cache-*`、`private-cache-*`、`presence-cache-*`）は、チャネルに最後に公開されたイベントを保持し、新しいクライアントが購読するとすぐに再送します。
- **クライアントイベント**（`client-*`）では、購読中のブラウザーがアプリケーションへHTTPリクエストを送らずに、Reverb経由でプライベートチャネルやプレゼンスチャネルの他の購読者に入力中の表示などのメッセージを直接送れます。送受信にはEchoの[`whisper`](broadcasting.md#client-events)ヘルパーを使います。

<!-- Reverb doesn't need access to your database or sessions. When a browser subscribes to a private or presence channel, Echo asks your application at `POST /broadcasting/auth`, and Laravel signs the authorization with `REVERB_APP_SECRET` so Reverb can verify it directly. Your application uses the same secret to sign the HTTP requests that publish broadcast events to Reverb. -->
Reverbはデータベースやセッションへのアクセスを必要としません。ブラウザーがプライベートチャネルやプレゼンスチャネルを購読すると、Echoはアプリケーションの`POST /broadcasting/auth`に問い合わせます。Laravelが`REVERB_APP_SECRET`で認可結果に署名するため、Reverbは直接検証できます。アプリケーションは、Reverbにブロードキャストイベントを公開するHTTPリクエストにも同じシークレットで署名します。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Reverb reads its server address and application settings from environment variables in your `.env` file. For most local setups, you need to set only your application credentials and can keep the defaults for everything else. -->
Reverbは`.env`ファイルの環境変数からサーバーアドレスとアプリケーション設定を読み取ります。ほとんどのローカル環境では、アプリケーションの認証情報だけを設定し、他はデフォルトのまま使用できます。

<a name="application-credentials"></a>
<!-- ### Application credentials -->
### Application credentials

<!-- Before a browser or your application can talk to Reverb, both sides need matching application credentials to verify WebSocket connections and signed broadcast requests. Add `REVERB_APP_ID`, `REVERB_APP_KEY`, and `REVERB_APP_SECRET` to your `.env` file: -->
ブラウザーやアプリケーションがReverbと通信するには、WebSocket接続と署名付きブロードキャストリクエストを検証できるよう、両者で一致するアプリケーション認証情報が必要です。`.env`ファイルに`REVERB_APP_ID`、`REVERB_APP_KEY`、`REVERB_APP_SECRET`を追加してください。

```ini
REVERB_APP_ID=my-app-id
REVERB_APP_KEY=my-app-key
REVERB_APP_SECRET=my-app-secret
```

<!-- `reverb:start` reads the same three variables that the `reverb` [broadcast connection](broadcasting.md#configuration) uses, so your application and local Reverb server stay in sync without duplicating credentials. Set all three values before starting the server, or `reverb:start` exits with an error. -->
`reverb:start`は、`reverb`の[broadcast connection](broadcasting.md#configuration)と同じ3つの変数を読み取ります。そのため、認証情報を重複して設定せずにアプリケーションとローカルReverbサーバーの設定を一致させられます。サーバーの起動前に3つの値をすべて設定してください。設定しないと`reverb:start`はエラーで終了します。

<!-- Keep `REVERB_APP_SECRET` on the server. Browsers need only `REVERB_APP_KEY`, which your `.env` file exposes to Vite as `VITE_REVERB_APP_KEY`. To learn how to enable `BROADCAST_CONNECTION=reverb` and configure Echo in the browser, check out the [broadcasting guide](broadcasting.md#installing-echo). -->
`REVERB_APP_SECRET`はサーバーだけに保持してください。ブラウザーに必要なのは`REVERB_APP_KEY`だけで、`.env`ファイルから`VITE_REVERB_APP_KEY`としてViteに公開します。`BROADCAST_CONNECTION=reverb`の有効化とブラウザーでのEchoの設定については、[broadcasting guide](broadcasting.md#installing-echo)を参照してください。

<a name="server-address"></a>
<!-- ### Server address -->
### Server address

<!-- By default, Reverb listens on `0.0.0.0` and port `8080` so it accepts connections on every network interface. If port `8080` is already in use on your machine or you want to bind only to loopback, set `REVERB_SERVER_HOST` and `REVERB_SERVER_PORT` in your `.env` file. -->
デフォルトでReverbは`0.0.0.0`のポート`8080`で待ち受け、すべてのネットワークインターフェイスで接続を受け付けます。マシンでポート`8080`が使用中の場合や、ループバックのみにバインドしたい場合は、`.env`ファイルに`REVERB_SERVER_HOST`と`REVERB_SERVER_PORT`を設定してください。

<!-- Keep `REVERB_SERVER_HOST` and `REVERB_SERVER_PORT` distinct from `REVERB_HOST` and `REVERB_PORT`. `REVERB_SERVER_HOST` and `REVERB_SERVER_PORT` tell `reverb:start` which address to bind to, while `REVERB_HOST` and `REVERB_PORT` tell your application and browsers where to connect. For example, Reverb may listen on `0.0.0.0:8080` while your application and browsers connect to `localhost:8080`: -->
`REVERB_SERVER_HOST`と`REVERB_SERVER_PORT`は、`REVERB_HOST`と`REVERB_PORT`と区別してください。`REVERB_SERVER_HOST`と`REVERB_SERVER_PORT`は`reverb:start`のバインド先を指定し、`REVERB_HOST`と`REVERB_PORT`はアプリケーションやブラウザーの接続先を指定します。たとえばReverbが`0.0.0.0:8080`で待ち受け、アプリケーションやブラウザーは`localhost:8080`に接続できます。

```ini
REVERB_SERVER_HOST=0.0.0.0
REVERB_SERVER_PORT=8080

REVERB_HOST=localhost
REVERB_PORT=8080
```

<!-- You may also configure two optional server settings in `.env` when your local setup needs them: -->
ローカル環境で必要な場合は、`.env`に次の2つの任意のサーバー設定も指定できます。

| 変数 | デフォルト | 用途 |
| --- | --- | --- |
| `REVERB_SERVER_PATH` | 空 | リバースプロキシがサブパスをReverbに転送する場合、すべてのReverbルートに`/reverb`などのパス接頭辞を付けます。 |
| `REVERB_MAX_REQUEST_SIZE` | `10000` | Reverbが受け付けるHTTP APIリクエスト本文の最大サイズをバイト単位で設定します。これを超えるリクエストには`413`を返します。 |

<a name="tls"></a>
<!-- ### TLS -->
### TLS

<!-- When your local application serves pages over HTTPS, browsers block insecure `ws://` connections from those pages. You may have `reverb:start` serve `wss://` and `https://` directly by pointing `REVERB_SERVER_TLS_CERT` at a PEM certificate file in your `.env` file. -->
ローカルアプリケーションがHTTPSでページを配信する場合、ブラウザーはそのページからの安全でない`ws://`接続をブロックします。`.env`ファイルで`REVERB_SERVER_TLS_CERT`にPEM証明書ファイルを指定すると、`reverb:start`から`wss://`と`https://`を直接提供できます。

<!-- Your application's `reverb` broadcaster trusts your operating system's certificate store, so a certificate signed by a locally trusted certificate authority works for both browsers and your application. For example, you may install a local certificate authority and generate a `localhost` certificate in your application's root directory with [mkcert](https://github.com/FiloSottile/mkcert): -->
アプリケーションの`reverb`ブロードキャスターはOSの証明書ストアを信頼するため、ローカルで信頼された認証局が署名した証明書はブラウザーとアプリケーションの両方で利用できます。たとえば[mkcert](https://github.com/FiloSottile/mkcert)でローカル認証局をインストールし、アプリケーションのルートディレクトリに`localhost`の証明書を生成できます。

```shell
mkcert -install
mkcert localhost
```

<!-- `mkcert localhost` creates `localhost.pem` and `localhost-key.pem`. Point `REVERB_SERVER_TLS_CERT` and `REVERB_SERVER_TLS_KEY` at those files in `.env`, set `REVERB_HOST` to a hostname the certificate covers, and set `REVERB_SCHEME` to `https`: -->
`mkcert localhost`は`localhost.pem`と`localhost-key.pem`を生成します。`.env`で`REVERB_SERVER_TLS_CERT`と`REVERB_SERVER_TLS_KEY`にこれらのファイルを指定し、`REVERB_HOST`を証明書の対象ホスト名に、`REVERB_SCHEME`を`https`に設定してください。

```ini
REVERB_SERVER_TLS_CERT=localhost.pem
REVERB_SERVER_TLS_KEY=localhost-key.pem

REVERB_HOST=localhost
REVERB_SCHEME=https
```

<!-- With `REVERB_SCHEME=https`, Echo connects over `wss://` and your application publishes broadcasts over `https://`. When `REVERB_SERVER_TLS_CERT` is set, `reverb:start` accepts only TLS connections on its port and prints `Reverb running at wss://...` when it starts. -->
`REVERB_SCHEME=https`を設定すると、Echoは`wss://`で接続し、アプリケーションは`https://`でブロードキャストを公開します。`REVERB_SERVER_TLS_CERT`を設定した場合、`reverb:start`はそのポートでTLS接続のみを受け付け、起動時に`Reverb running at wss://...`と表示します。

<!-- Relative paths resolve against your application's base path, and the certificate file may hold intermediate certificates after the server's certificate. You need `REVERB_SERVER_TLS_KEY` only when the private key is in a separate file. When `REVERB_SERVER_TLS_KEY` is unset, `reverb:start` reads the key from the certificate file. If the certificate file holds no key, `reverb:start` exits with an error that tells you to set `REVERB_SERVER_TLS_KEY`. -->
相対パスはアプリケーションのベースパスを基準に解決されます。証明書ファイルにはサーバー証明書の後に中間証明書を含めることができます。`REVERB_SERVER_TLS_KEY`が必要なのは、秘密鍵が別のファイルにある場合だけです。`REVERB_SERVER_TLS_KEY`が未設定の場合、`reverb:start`は証明書ファイルから鍵を読み取ります。証明書ファイルに鍵がなければ、`reverb:start`は`REVERB_SERVER_TLS_KEY`の設定を求めるエラーで終了します。

<a name="allowed-origins"></a>
<!-- ### Allowed origins -->
### Allowed origins

<!-- By default, Reverb accepts WebSocket connections from any origin (`*`). If you want to mirror stricter origin rules while developing locally, set `REVERB_APP_ALLOWED_ORIGINS` to a comma-separated list of hostnames: -->
デフォルトでReverbはすべてのオリジン（`*`）からのWebSocket接続を受け付けます。ローカル開発で厳しいオリジン規則を再現する場合は、`REVERB_APP_ALLOWED_ORIGINS`にホスト名をカンマ区切りで設定してください。

```ini
REVERB_APP_ALLOWED_ORIGINS=localhost,*.myapp.test
```

<!-- Reverb compares each entry against the hostname of the browser's `Origin` header, so list hostnames rather than full URLs with schemes or ports. A `*` wildcard matches any sequence of characters in the hostname. For example, `*.myapp.test` allows `http://app.myapp.test:5173`, and it rejects both `https://myapp.test` and connections without an `Origin` header. -->
Reverbは各項目をブラウザーの`Origin`ヘッダーのホスト名と比較するため、スキームやポートを含む完全なURLではなくホスト名を列挙してください。ワイルドカード`*`はホスト名の任意の文字列に一致します。たとえば`*.myapp.test`は`http://app.myapp.test:5173`を許可しますが、`https://myapp.test`と`Origin`ヘッダーのない接続は拒否します。

<a name="connection-timeouts-and-limits"></a>
<!-- ### Connection timeouts and limits -->
### Connection timeouts and limits

<!-- Reverb checks that idle connections are still alive and caps message sizes and subscriptions for each application. The defaults work for most local development, and you may override any of them in `.env`: -->
Reverbはアイドル状態の接続が生きているかを確認し、アプリケーションごとのメッセージサイズと購読数を制限します。デフォルト値はほとんどのローカル開発に適しており、`.env`でそれぞれ変更できます。

| 変数 | デフォルト | 用途 |
| --- | --- | --- |
| `REVERB_APP_PING_INTERVAL` | `60` | 接続が無通信になってからReverbがpingを送るまでの秒数です。その後さらに同じ時間無通信が続くと、Reverbは接続を閉じます。 |
| `REVERB_APP_ACTIVITY_TIMEOUT` | `30` | ブラウザーがReverbから何も受信せずにpingを送るまで待つ秒数です。 |
| `REVERB_APP_MAX_MESSAGE_SIZE` | `10000` | ブラウザーが送信できるWebSocketメッセージの最大サイズ（バイト）です。 |
| `REVERB_APP_MAX_CONNECTIONS` | 制限なし | アプリケーションで同時に開けるWebSocket接続の最大数です。 |
| `REVERB_APP_MAX_CHANNELS_PER_CONNECTION` | `1000` | 1つのブラウザー接続が同時に購読できるチャネルの最大数です。 |

<a name="client-events"></a>
<!-- ### Client events -->
### Client events

<!-- When browsers send [client events](broadcasting.md#client-events) such as typing indicators with Echo's `whisper` method, Reverb relays those `client-` events directly to the other subscribers on the channel. The `REVERB_APP_ACCEPT_CLIENT_EVENTS_FROM` variable controls which connections may send them: -->
ブラウザーがEchoの`whisper`メソッドで入力中の表示などの[client events](broadcasting.md#client-events)を送ると、Reverbはその`client-`イベントを同じチャネルの他の購読者へ直接中継します。`REVERB_APP_ACCEPT_CLIENT_EVENTS_FROM`変数で、送信できる接続を制御します。

<!--
- `members` (default): Allows only connections subscribed to the channel to send client events. On presence channels, Reverb attaches the sender's presence `user_id` so a browser cannot impersonate another member.
- `all`: Allows any open connection to send client events, even if it is not subscribed to the channel.
- `none`: Disables client events and replies to each one with an error.
-->
- `members`（デフォルト）: チャネルを購読中の接続だけがクライアントイベントを送信できます。プレゼンスチャネルではReverbが送信者のプレゼンス`user_id`を添付するため、ブラウザーが他のメンバーになりすますことはできません。
- `all`: チャネルを購読していなくても、開いているすべての接続がクライアントイベントを送信できます。
- `none`: クライアントイベントを無効にし、各イベントにエラーを返します。

<!-- For example, to turn off client events for your local application, set the variable to `none` in `.env`: -->
たとえばローカルアプリケーションでクライアントイベントを無効にするには、`.env`で変数を`none`に設定してください。

```ini
REVERB_APP_ACCEPT_CLIENT_EVENTS_FROM=none
```

<a name="rate-limiting"></a>
<!-- ### Rate limiting -->
### Rate limiting

<!-- Reverb can cap how many messages each browser connection may send in a time window. Rate limiting is off by default, and you may turn it on in `.env` when testing how your frontend handles throttled connections: -->
Reverbでは、各ブラウザー接続が一定時間内に送信できるメッセージ数を制限できます。レート制限はデフォルトで無効です。フロントエンドが制限された接続をどう処理するかをテストする際、`.env`で有効にできます。

```ini
REVERB_APP_RATE_LIMITING_ENABLED=true
REVERB_APP_RATE_LIMIT_MAX_ATTEMPTS=60
REVERB_APP_RATE_LIMIT_DECAY_SECONDS=60
REVERB_APP_RATE_LIMIT_TERMINATE=false
```

<!-- Each window starts when a connection sends its first message and lasts for `REVERB_APP_RATE_LIMIT_DECAY_SECONDS` seconds (default `60`). Within that window, a connection may send up to `REVERB_APP_RATE_LIMIT_MAX_ATTEMPTS` messages (default `60`). When a connection exceeds the limit, Reverb replies with a rate-limit error and leaves the connection open by default. Set `REVERB_APP_RATE_LIMIT_TERMINATE=true` to close the connection instead. -->
各時間枠は接続が最初のメッセージを送った時点で始まり、`REVERB_APP_RATE_LIMIT_DECAY_SECONDS`秒（デフォルト`60`）続きます。その間、1つの接続は最大`REVERB_APP_RATE_LIMIT_MAX_ATTEMPTS`件（デフォルト`60`）のメッセージを送信できます。上限を超えるとReverbはレート制限エラーを返し、デフォルトでは接続を開いたままにします。接続を閉じる場合は`REVERB_APP_RATE_LIMIT_TERMINATE=true`を設定してください。

<a name="serving-multiple-applications"></a>
<!-- ### Serving multiple applications -->
### Serving multiple applications

<!-- Environment variables configure one application, and that covers most projects. When you develop two applications side by side on your machine, such as a storefront and an admin dashboard, one local Reverb server can serve both if you register the second application in your `Configure` function in `bootstrap/app.go`, as the [configuration guide](configuration.md#changing-laravels-configuration) describes. -->
環境変数は1つのアプリケーションを設定し、ほとんどのプロジェクトはこれで対応できます。ストアと管理ダッシュボードのように同じマシンで2つのアプリケーションを並行して開発する場合は、[configuration guide](configuration.md#changing-laravels-configuration)の説明に従って`bootstrap/app.go`の`Configure`関数で2つ目を登録すれば、1つのローカルReverbサーバーで両方を処理できます。

<!-- By the time `configure` runs, `cfg.Reverb` already holds your primary application from `.env`. Build each extra `config.ReverbApp` with `config.NewReverbApp`, adjust any fields you need, and append it to `cfg.Reverb.Apps`: -->
`configure`が実行される時点で、`cfg.Reverb`にはすでに`.env`から取得したメインアプリケーションが入っています。追加する各`config.ReverbApp`を`config.NewReverbApp`で作成し、必要なフィールドを調整して`cfg.Reverb.Apps`に追加してください。

```go
// bootstrap/app.go
package bootstrap

import (
	laravel "go.laravel.com"
	"go.laravel.com/config"
)

func Options() laravel.Options {
	return laravel.Options{
		Configure: configure,
		// ...
	}
}

func configure(cfg *config.Config, env *config.Env) {
	admin := config.NewReverbApp(
		env.Require("ADMIN_REVERB_APP_ID"),
		env.Require("ADMIN_REVERB_APP_KEY"),
		env.Require("ADMIN_REVERB_APP_SECRET"),
	)
	admin.AllowedOrigins = []string{"admin.myapp.test"}
	admin.ClientEvents = config.ClientEventsFromNone

	cfg.Reverb.Apps = append(cfg.Reverb.Apps, admin)
}
```

<a name="running-the-server"></a>
<!-- ## Running the server -->
## Running the server

<!-- Once you set your credentials in `.env`, start the local Reverb server using the `reverb:start` command: -->
`.env`に認証情報を設定したら、`reverb:start`コマンドでローカルReverbサーバーを起動してください。

```shell
laravel reverb:start
```

<!-- Reverb listens on `0.0.0.0:8080` by default and prints its WebSocket URL when it is ready. Press Ctrl+C to stop the server. Reverb closes open connections before exiting. -->
Reverbはデフォルトで`0.0.0.0:8080`で待ち受け、準備ができるとWebSocket URLを表示します。停止するにはCtrl+Cを押してください。Reverbは開いている接続を閉じてから終了します。

<!-- If you need a different host or port for a single run without changing `.env`, pass `--host` or `--port`: -->
`.env`を変更せずに1回の実行だけ別のホストやポートを使うには、`--host`または`--port`を渡してください。

```shell
laravel reverb:start --host=127.0.0.1 --port=9000
```

<!-- If your setup serves Reverb under a path prefix, pass `--path` to override `REVERB_SERVER_PATH` for that run: -->
パス接頭辞の下でReverbを提供する環境では、`--path`を渡すとその実行の`REVERB_SERVER_PATH`を上書きできます。

```shell
laravel reverb:start --path=/reverb
```

<!-- Because Laravel delivers broadcast events through your queue by default, run your web server and [queue worker](queues.md#running-the-worker) in another terminal alongside `laravel reverb:start`. Running [`laravel dev`](development.md#running-your-application-locally) starts the web server, queue worker, and Vite together. -->
Laravelはデフォルトでキューを通じてブロードキャストイベントを配信するため、`laravel reverb:start`と並行して、別のターミナルでWebサーバーと[queue worker](queues.md#running-the-worker)を実行してください。[`laravel dev`](development.md#running-your-application-locally)を実行すると、Webサーバー、キューワーカー、Viteが一緒に起動します。

<a name="debugging"></a>
<!-- ### Debugging -->
### Debugging

<!-- By default, Reverb prints only its startup address. When you troubleshoot a missed event or a failed subscription, pass `--debug` to watch live server activity: -->
デフォルトでReverbは起動時のアドレスだけを表示します。届かないイベントや購読の失敗を調査する際は、`--debug`を渡してサーバーの動作をリアルタイムに確認してください。

```shell
laravel reverb:start --debug
```

<!-- With `--debug` enabled, Reverb prints connections opening and closing, channel subscriptions and unsubscriptions, whispers, published events with their recipient counts, and protocol errors. -->
`--debug`を有効にすると、Reverbは接続の開始と終了、チャネルの購読と解除、ウィスパー、受信者数を伴う公開イベント、プロトコルエラーを表示します。

<a name="middleware"></a>
<!-- ### Middleware -->
### Middleware

<!-- Because `reverb:start` runs its own HTTP server, your application's [middleware](middleware.md) doesn't run in front of Reverb automatically. To run middleware in front of Reverb, add it to `m.Reverb` in `bootstrap/app.go`. It accepts the same middleware as `m.Global`, so you can share middleware between your application and Reverb. -->
`reverb:start`は独自の HTTP サーバを実行するため、アプリケーションの[middleware](middleware.md)は Reverb の前段で自動的には実行されません。Reverb の前段でミドルウェアを実行するには、`bootstrap/app.go`の`m.Reverb`に追加します。`m.Global`と同じミドルウェアを指定できるため、アプリケーションと Reverb の間でミドルウェアを共有できます。

<!-- For example, if you run Reverb behind a reverse proxy that attaches a secret header, you can reject requests that bypass the proxy: -->
たとえば、秘密のヘッダを付加するリバースプロキシの背後で Reverb を実行する場合、プロキシを経由しないリクエストを拒否できます。

```go
import (
	"net/http"
	"os"

	"go.laravel.com/web"
)

func ensureProxied(r *web.Request, next web.Next) *web.Response {
	secret := os.Getenv("PROXY_SECRET")

	if secret == "" || r.Header.Get("X-Proxy-Secret") != secret {
		return web.Abort(http.StatusForbidden)
	}

	return next(r)
}
```

<!-- Then register the middleware in the `Middleware` callback in `bootstrap/app.go`: -->
次に、`bootstrap/app.go`の`Middleware`コールバックでミドルウェアを登録します。

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	// ...
	m.Reverb.Append(web.MiddlewareFunc(ensureProxied))
},
```

<!-- Reverb runs this middleware on every incoming request, including WebSocket upgrades (`/app/{key}`), the publishing API (`/apps`), and the `/up` health check. It runs once when a WebSocket connection opens rather than on each message. If you want to skip checks on a specific endpoint like `/up`, inspect `r.URL.Path`. Returning a response before calling `next` sends a plain HTTP response without upgrading the connection. -->
Reverb は、WebSocket のアップグレード（`/app/{key}`）、パブリッシュ API（`/apps`）、`/up`のヘルスチェックを含む、すべての受信リクエストでこのミドルウェアを実行します。WebSocket 接続が開かれたときに一度実行され、各メッセージでは実行されません。`/up`のような特定のエンドポイントでチェックをスキップしたい場合は、`r.URL.Path`を確認してください。`next`を呼び出す前にレスポンスを返すと、接続をアップグレードせずに通常の HTTP レスポンスが送信されます。

<!-- Your application's global, `web`, and `api` middleware don't run here, so Reverb middleware doesn't have a session or a signed-in user. You can still read `config.From(r)` and access your application's [services](services.md). Returning `web.Abort(403)` sends that status code and an empty body. Laravel still reports server errors and panics to your [report hook](errors.md#reporting-errors). -->
アプリケーションのグローバル、`web`、`api`のミドルウェアはここでは実行されないため、Reverb のミドルウェアにはセッションもサインイン済みのユーザーもありません。それでも`config.From(r)`を読み取り、アプリケーションの[services](services.md)にアクセスできます。`web.Abort(403)`を返すと、そのステータスコードと空のボディが送信されます。Laravel は引き続きサーバエラーと panic を[report hook](errors.md#reporting-errors)に報告します。

<a name="production"></a>
<!-- ## Production -->
## Production

<!-- The `reverb:start` server is for local development. It runs in a single process, keeps all connections and channel state in memory, and does not scale across multiple servers. -->
`reverb:start`サーバーはローカル開発用です。単一プロセスで動作し、すべての接続とチャネルの状態をメモリに保持します。複数サーバーへのスケールには対応していません。

<!-- In production, use managed Reverb on [Laravel Cloud](https://laravel.com/cloud), which handles TLS and scaling for you. Point your production `REVERB_APP_ID`, `REVERB_APP_KEY`, `REVERB_APP_SECRET`, `REVERB_HOST`, `REVERB_PORT`, and `REVERB_SCHEME` variables at your Laravel Cloud Reverb cluster, and your application will publish to it without running `reverb:start`. -->
本番環境では、TLSとスケーリングを管理する[Laravel Cloud](https://laravel.com/cloud)のマネージドReverbを使用してください。本番環境の`REVERB_APP_ID`、`REVERB_APP_KEY`、`REVERB_APP_SECRET`、`REVERB_HOST`、`REVERB_PORT`、`REVERB_SCHEME`をLaravel Cloud Reverbクラスターに合わせて設定すれば、`reverb:start`を実行せずにアプリケーションから公開できます。
