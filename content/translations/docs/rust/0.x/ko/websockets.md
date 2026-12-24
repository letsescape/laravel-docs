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
Laravel에는 로컬 WebSocket 서버인 Reverb가 포함되어 있어 외부 서비스를 실행하지 않고도 개발 환경에서 [broadcasting](broadcasting.md)과 Laravel Echo를 사용해 실시간 기능을 만들 수 있습니다.

<!-- For example, while building an order tracking page, you can start Reverb alongside your application, dispatch an `OrderShipped` event from a handler, and watch the update arrive in your browser over a local WebSocket connection. -->
예를 들어 주문 추적 페이지를 만들 때 애플리케이션과 함께 Reverb를 시작하고 핸들러에서 `OrderShipped` 이벤트를 발송하면 로컬 WebSocket 연결을 통해 브라우저로 업데이트가 전달되는 것을 확인할 수 있습니다.

<!-- This server is for local development. When you deploy to production, switch your credentials to managed Reverb on [Laravel Cloud](https://laravel.com/cloud). To learn how to broadcast events, authorize private and presence channels, and subscribe from the browser with Echo, check out the [broadcasting guide](broadcasting.md). -->
이 서버는 로컬 개발용입니다. 프로덕션에 배포할 때는 자격 증명을 [Laravel Cloud](https://laravel.com/cloud)의 관리형 Reverb용으로 전환하세요. 이벤트 브로드캐스트, 비공개·프레즌스 채널 인가, Echo로 브라우저에서 구독하는 방법은 [broadcasting guide](broadcasting.md)를 참고하세요.

<a name="the-pusher-protocol"></a>
<!-- ### The Pusher protocol -->
### The Pusher protocol

<!-- Reverb implements the Pusher protocol rather than a raw WebSocket wire format. Because of that, you don't need to build message framing, reconnection handling, or channel routing yourself. Laravel Echo, `pusher-js`, and any other Pusher-compatible client library can connect to Reverb without custom adapters, and you can move from local `reverb:start` to managed Reverb on [Laravel Cloud](https://laravel.com/cloud) by updating only your environment variables. -->
Reverb는 원시 WebSocket 전송 형식이 아닌 Pusher 프로토콜을 구현합니다. 따라서 메시지 프레이밍, 재연결 처리, 채널 라우팅을 직접 만들 필요가 없습니다. Laravel Echo, `pusher-js` 및 다른 Pusher 호환 클라이언트 라이브러리는 별도 어댑터 없이 Reverb에 연결할 수 있으며, 환경 변수만 갱신하면 로컬 `reverb:start`에서 [Laravel Cloud](https://laravel.com/cloud)의 관리형 Reverb로 전환할 수 있습니다.

<!-- Rather than passing messages directly between individual sockets, the protocol organizes connections around named channels and client events: -->
프로토콜은 개별 소켓 사이에 직접 메시지를 전달하는 대신 이름 있는 채널과 클라이언트 이벤트를 중심으로 연결을 구성합니다.

<!--
- **Public channels** let any connected client subscribe without authorization and receive broadcast events, such as deployment notices or live scores.
- **Private channels** (`private-*`) restrict user-specific updates, such as order status changes, to authorized subscribers. In Laravel, you [authorize a private channel](broadcasting.md#authorizing-subscriptions) with a single callback in `src/routes/channels.rs` that returns `true` or `false`.
- **Presence channels** (`presence-*`) build on private channels by tracking which users are currently subscribed. Reverb sends each new subscriber the current member list and notifies other subscribers as members join or leave. You [authorize a presence channel](broadcasting.md#authorizing-subscriptions) in `src/routes/channels.rs` by returning the member's details, and track who is online with Echo's [`useEchoPresence`](broadcasting.md#public-and-presence-channels) hook.
- **Cache channels** (`cache-*`, `private-cache-*`, and `presence-cache-*`) remember the most recent event published to the channel and replay it immediately when a new client subscribes.
- **Client events** (`client-*`) let subscribed browsers send messages, such as typing indicators, to other subscribers on a private or presence channel directly through Reverb without making an HTTP request to your application. Send and receive them with Echo's [`whisper`](broadcasting.md#client-events) helpers.
-->
- **공개 채널**은 연결된 모든 클라이언트가 인가 없이 구독하여 배포 공지나 실시간 점수 같은 브로드캐스트 이벤트를 받을 수 있게 합니다.
- **비공개 채널**(`private-*`)은 주문 상태 변경 같은 사용자별 업데이트를 인가된 구독자에게만 제공합니다. Laravel에서는 `src/routes/channels.rs`에 `true`나 `false`를 반환하는 콜백 하나로 [authorize a private channel](broadcasting.md#authorizing-subscriptions)을 수행합니다.
- **프레즌스 채널**(`presence-*`)은 비공개 채널을 기반으로 현재 구독 중인 사용자를 추적합니다. Reverb는 새 구독자에게 현재 구성원 목록을 보내고 참여나 퇴장 시 다른 구독자에게 알립니다. `src/routes/channels.rs`에서 구성원 정보를 반환해 [authorize a presence channel](broadcasting.md#authorizing-subscriptions)을 수행하고 Echo의 [`useEchoPresence`](broadcasting.md#public-and-presence-channels) 훅으로 온라인 사용자를 추적합니다.
- **캐시 채널**(`cache-*`, `private-cache-*`, `presence-cache-*`)은 채널에 게시된 가장 최근 이벤트를 기억하고 새 클라이언트가 구독하면 즉시 재생합니다.
- **클라이언트 이벤트**(`client-*`)를 사용하면 구독 중인 브라우저가 애플리케이션에 HTTP 요청을 보내지 않고 Reverb를 통해 비공개·프레즌스 채널의 다른 구독자에게 입력 중 표시 같은 메시지를 직접 보낼 수 있습니다. Echo의 [`whisper`](broadcasting.md#client-events) 헬퍼로 송수신합니다.

<!-- Reverb doesn't need access to your database or sessions. When a browser subscribes to a private or presence channel, Echo asks your application at `POST /broadcasting/auth`, and Laravel signs the authorization with `REVERB_APP_SECRET` so Reverb can verify it directly. Your application uses the same secret to sign the HTTP requests that publish broadcast events to Reverb. -->
Reverb는 데이터베이스나 세션에 접근할 필요가 없습니다. 브라우저가 비공개·프레즌스 채널을 구독하면 Echo가 `POST /broadcasting/auth`로 애플리케이션에 요청하고, Laravel은 Reverb가 직접 검증할 수 있도록 `REVERB_APP_SECRET`으로 인가에 서명합니다. 애플리케이션은 같은 비밀값으로 Reverb에 이벤트를 게시하는 HTTP 요청에도 서명합니다.

<a name="installation"></a>
<!-- ## Installation -->
## Installation

<!-- The local Reverb server is enabled through the optional `reverb` Cargo feature, which is off by default so applications that don't run it don't compile its dependencies. Add `reverb` to the features your application already enables for `laravel-rust` in `Cargo.toml`: -->
로컬 Reverb 서버는 선택적인 Cargo 기능 `reverb`로 활성화합니다. 서버를 실행하지 않는 애플리케이션이 관련 의존성을 컴파일하지 않도록 기본적으로 꺼져 있습니다. `Cargo.toml`에서 이미 활성화한 `laravel-rust` 기능 목록에 `reverb`를 추가하세요.

```toml
[dependencies]
laravel-rust = { version = "0.1", features = ["database-postgres", "redis", "sqs", "reverb"] }
```

<!-- Enabling the `reverb` feature registers the `reverb:start` console command in your application. You need this feature only to run `reverb:start` locally. Publishing broadcasts to managed Reverb on [Laravel Cloud](https://laravel.com/cloud) works without it. -->
`reverb` 기능을 활성화하면 애플리케이션에 `reverb:start` 콘솔 명령어가 등록됩니다. 이 기능은 로컬에서 `reverb:start`를 실행할 때만 필요합니다. [Laravel Cloud](https://laravel.com/cloud)의 관리형 Reverb로 브로드캐스트를 게시할 때는 필요하지 않습니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Reverb reads its server address and application settings from environment variables in your `.env` file. For most local setups, you need to set only your application credentials and can keep the defaults for everything else. -->
Reverb는 `.env` 파일의 환경 변수에서 서버 주소와 애플리케이션 설정을 읽습니다. 대부분의 로컬 환경에서는 애플리케이션 자격 증명만 설정하고 나머지는 기본값을 사용하면 됩니다.

<a name="application-credentials"></a>
<!-- ### Application credentials -->
### Application credentials

<!-- Before a browser or your application can talk to Reverb, both sides need matching application credentials to verify WebSocket connections and signed broadcast requests. Add `REVERB_APP_ID`, `REVERB_APP_KEY`, and `REVERB_APP_SECRET` to your `.env` file: -->
브라우저나 애플리케이션이 Reverb와 통신하려면 양쪽에 동일한 애플리케이션 자격 증명이 있어야 WebSocket 연결과 서명된 브로드캐스트 요청을 검증할 수 있습니다. `.env` 파일에 `REVERB_APP_ID`, `REVERB_APP_KEY`, `REVERB_APP_SECRET`을 추가하세요.

```ini
REVERB_APP_ID=my-app-id
REVERB_APP_KEY=my-app-key
REVERB_APP_SECRET=my-app-secret
```

<!-- `reverb:start` reads the same three variables that the `reverb` [broadcast connection](broadcasting.md#configuration) uses, so your application and local Reverb server stay in sync without duplicating credentials. Set all three values before starting the server, or `reverb:start` exits with an error. -->
`reverb:start`는 `reverb` [broadcast connection](broadcasting.md#configuration)과 동일한 세 환경 변수를 읽으므로 자격 증명을 중복 정의하지 않아도 애플리케이션과 로컬 Reverb 서버가 일치합니다. 서버 시작 전에 세 값을 모두 설정하세요. 그렇지 않으면 `reverb:start`가 오류와 함께 종료됩니다.

<!-- Keep `REVERB_APP_SECRET` on the server. Browsers need only `REVERB_APP_KEY`, which your `.env` file exposes to Vite as `VITE_REVERB_APP_KEY`. To learn how to enable `BROADCAST_CONNECTION=reverb` and configure Echo in the browser, check out the [broadcasting guide](broadcasting.md#installing-echo). -->
`REVERB_APP_SECRET`은 서버에만 보관하세요. 브라우저에는 `REVERB_APP_KEY`만 필요하며 `.env` 파일에서 `VITE_REVERB_APP_KEY`로 Vite에 공개합니다. `BROADCAST_CONNECTION=reverb` 활성화와 브라우저 Echo 설정 방법은 [broadcasting guide](broadcasting.md#installing-echo)를 참고하세요.

<a name="server-address"></a>
<!-- ### Server address -->
### Server address

<!-- By default, Reverb listens on `0.0.0.0` and port `8080` so it accepts connections on every network interface. If port `8080` is already in use on your machine or you want to bind only to loopback, set `REVERB_SERVER_HOST` and `REVERB_SERVER_PORT` in your `.env` file. -->
기본적으로 Reverb는 `0.0.0.0`의 `8080` 포트에서 수신하므로 모든 네트워크 인터페이스의 연결을 받습니다. `8080` 포트가 사용 중이거나 루프백에만 바인딩하려면 `.env`에서 `REVERB_SERVER_HOST`와 `REVERB_SERVER_PORT`를 설정하세요.

<!-- Keep `REVERB_SERVER_HOST` and `REVERB_SERVER_PORT` distinct from `REVERB_HOST` and `REVERB_PORT`. `REVERB_SERVER_HOST` and `REVERB_SERVER_PORT` tell `reverb:start` which address to bind to, while `REVERB_HOST` and `REVERB_PORT` tell your application and browsers where to connect. For example, Reverb may listen on `0.0.0.0:8080` while your application and browsers connect to `localhost:8080`: -->
`REVERB_SERVER_HOST`, `REVERB_SERVER_PORT`와 `REVERB_HOST`, `REVERB_PORT`를 구분하세요. `REVERB_SERVER_HOST`와 `REVERB_SERVER_PORT`는 `reverb:start`가 바인딩할 주소를 지정하고, `REVERB_HOST`와 `REVERB_PORT`는 애플리케이션과 브라우저가 연결할 주소를 지정합니다. 예를 들어 Reverb는 `0.0.0.0:8080`에서 수신하고 애플리케이션과 브라우저는 `localhost:8080`에 연결할 수 있습니다.

```ini
REVERB_SERVER_HOST=0.0.0.0
REVERB_SERVER_PORT=8080

REVERB_HOST=localhost
REVERB_PORT=8080
```

<!-- You may also configure two optional server settings in `.env` when your local setup needs them: -->
로컬 환경에 필요하다면 `.env`에서 다음 두 가지 선택적 서버 설정도 지정할 수 있습니다.

| 변수 | 기본값 | 용도 |
| --- | --- | --- |
| `REVERB_SERVER_PATH` | 빈 값 | 리버스 프록시가 하위 경로를 Reverb에 전달할 때 모든 Reverb 라우트에 `/reverb` 같은 접두 경로를 추가합니다. |
| `REVERB_MAX_REQUEST_SIZE` | `10000` | Reverb가 허용하는 HTTP API 요청 본문의 최대 크기(바이트)를 설정합니다. 더 큰 요청에는 `413`을 반환합니다. |

<a name="tls"></a>
<!-- ### TLS -->
### TLS

<!-- When your local application serves pages over HTTPS, browsers block insecure `ws://` connections from those pages. You may have `reverb:start` serve `wss://` and `https://` directly by pointing `REVERB_SERVER_TLS_CERT` at a PEM certificate file in your `.env` file. -->
로컬 애플리케이션이 HTTPS로 페이지를 제공하면 브라우저는 해당 페이지의 안전하지 않은 `ws://` 연결을 차단합니다. `.env`의 `REVERB_SERVER_TLS_CERT`에 PEM 인증서 파일을 지정하면 `reverb:start`가 `wss://`와 `https://`를 직접 제공할 수 있습니다.

<!-- Your application's `reverb` broadcaster trusts your operating system's certificate store, so a certificate signed by a locally trusted certificate authority works for both browsers and your application. For example, you may install a local certificate authority and generate a `localhost` certificate in your application's root directory with [mkcert](https://github.com/FiloSottile/mkcert): -->
애플리케이션의 `reverb` 브로드캐스터는 운영체제의 인증서 저장소를 신뢰하므로 로컬에서 신뢰하는 인증 기관이 서명한 인증서를 브라우저와 애플리케이션 모두에서 사용할 수 있습니다. 예를 들어 [mkcert](https://github.com/FiloSottile/mkcert)로 로컬 인증 기관을 설치하고 애플리케이션 루트에 `localhost` 인증서를 생성할 수 있습니다.

```shell
mkcert -install
mkcert localhost
```

<!-- `mkcert localhost` creates `localhost.pem` and `localhost-key.pem`. Point `REVERB_SERVER_TLS_CERT` and `REVERB_SERVER_TLS_KEY` at those files in `.env`, set `REVERB_HOST` to a hostname the certificate covers, and set `REVERB_SCHEME` to `https`: -->
`mkcert localhost`는 `localhost.pem`과 `localhost-key.pem`을 생성합니다. `.env`의 `REVERB_SERVER_TLS_CERT`와 `REVERB_SERVER_TLS_KEY`에 이 파일을 지정하고, `REVERB_HOST`에는 인증서가 포함하는 호스트명을, `REVERB_SCHEME`에는 `https`를 지정하세요.

```ini
REVERB_SERVER_TLS_CERT=localhost.pem
REVERB_SERVER_TLS_KEY=localhost-key.pem

REVERB_HOST=localhost
REVERB_SCHEME=https
```

<!-- With `REVERB_SCHEME=https`, Echo connects over `wss://` and your application publishes broadcasts over `https://`. When `REVERB_SERVER_TLS_CERT` is set, `reverb:start` accepts only TLS connections on its port and prints `Reverb running at wss://…` when it starts. -->
`REVERB_SCHEME=https`이면 Echo는 `wss://`로 연결하고 애플리케이션은 `https://`로 브로드캐스트를 게시합니다. `REVERB_SERVER_TLS_CERT`가 설정되면 `reverb:start`는 해당 포트에서 TLS 연결만 받고 시작할 때 `Reverb running at wss://…`를 출력합니다.

<!-- Relative paths resolve against your application's base path, and the certificate file may hold intermediate certificates after the server's certificate. You need `REVERB_SERVER_TLS_KEY` only when the private key is in a separate file. When `REVERB_SERVER_TLS_KEY` is unset, `reverb:start` reads the key from the certificate file. If the certificate file holds no key, `reverb:start` exits with an error that tells you to set `REVERB_SERVER_TLS_KEY`. -->
상대 경로는 애플리케이션 기본 경로를 기준으로 해석하며, 인증서 파일에는 서버 인증서 뒤에 중간 인증서도 포함할 수 있습니다. 개인 키가 별도 파일에 있을 때만 `REVERB_SERVER_TLS_KEY`가 필요합니다. `REVERB_SERVER_TLS_KEY`를 설정하지 않으면 `reverb:start`가 인증서 파일에서 키를 읽습니다. 인증서 파일에 키가 없으면 `reverb:start`가 `REVERB_SERVER_TLS_KEY`를 설정하라는 오류와 함께 종료됩니다.

<a name="allowed-origins"></a>
<!-- ### Allowed origins -->
### Allowed origins

<!-- By default, Reverb accepts WebSocket connections from any origin (`*`). If you want to mirror stricter origin rules while developing locally, set `REVERB_APP_ALLOWED_ORIGINS` to a comma-separated list of hostnames: -->
기본적으로 Reverb는 모든 출처(`*`)의 WebSocket 연결을 받습니다. 로컬 개발 중 더 엄격한 출처 규칙을 적용하려면 `REVERB_APP_ALLOWED_ORIGINS`를 쉼표로 구분한 호스트명 목록으로 설정하세요.

```ini
REVERB_APP_ALLOWED_ORIGINS=localhost,*.myapp.test
```

<!-- Reverb compares each entry against the hostname of the browser's `Origin` header, so list hostnames rather than full URLs with schemes or ports. A `*` wildcard matches any sequence of characters in the hostname. For example, `*.myapp.test` allows `http://app.myapp.test:5173`, and it rejects both `https://myapp.test` and connections without an `Origin` header. -->
Reverb는 각 항목을 브라우저 `Origin` 헤더의 호스트명과 비교하므로 스킴이나 포트가 포함된 전체 URL 대신 호스트명을 나열하세요. `*` 와일드카드는 호스트명의 임의 문자열과 일치합니다. 예를 들어 `*.myapp.test`는 `http://app.myapp.test:5173`을 허용하지만 `https://myapp.test`와 `Origin` 헤더가 없는 연결은 모두 거부합니다.

<a name="connection-timeouts-and-limits"></a>
<!-- ### Connection timeouts and limits -->
### Connection timeouts and limits

<!-- Reverb checks that idle connections are still alive and caps message sizes and subscriptions for each application. The defaults work for most local development, and you may override any of them in `.env`: -->
Reverb는 유휴 연결의 생존 여부를 확인하고 애플리케이션별 메시지 크기와 구독 수를 제한합니다. 기본값은 대부분의 로컬 개발에 적합하며 `.env`에서 값을 변경할 수 있습니다.

| 변수 | 기본값 | 용도 |
| --- | --- | --- |
| `REVERB_APP_PING_INTERVAL` | `60` | Reverb가 ping을 보내기 전 연결이 조용히 있을 수 있는 시간(초)입니다. 이후 같은 시간 동안 응답이 없으면 연결을 닫습니다. |
| `REVERB_APP_ACTIVITY_TIMEOUT` | `30` | 브라우저가 Reverb의 응답 없이 기다린 뒤 ping을 보내기까지의 시간(초)입니다. |
| `REVERB_APP_MAX_MESSAGE_SIZE` | `10000` | 브라우저가 보낼 수 있는 WebSocket 메시지의 최대 바이트 수입니다. |
| `REVERB_APP_MAX_CONNECTIONS` | 제한 없음 | 애플리케이션에서 동시에 열 수 있는 WebSocket 연결의 최대 수입니다. |
| `REVERB_APP_MAX_CHANNELS_PER_CONNECTION` | `1000` | 브라우저 연결 하나가 동시에 구독할 수 있는 채널의 최대 수입니다. |

<a name="client-events"></a>
<!-- ### Client events -->
### Client events

<!-- When browsers send [client events](broadcasting.md#client-events) such as typing indicators with Echo's `whisper` method, Reverb relays those `client-` events directly to the other subscribers on the channel. The `REVERB_APP_ACCEPT_CLIENT_EVENTS_FROM` variable controls which connections may send them: -->
브라우저가 Echo의 `whisper` 메서드로 입력 중 표시 같은 [client events](broadcasting.md#client-events)를 보내면 Reverb는 `client-` 이벤트를 같은 채널의 다른 구독자에게 직접 전달합니다. `REVERB_APP_ACCEPT_CLIENT_EVENTS_FROM` 변수는 이를 전송할 수 있는 연결을 제어합니다.

<!--
- `members` (default): Allows only connections subscribed to the channel to send client events. On presence channels, Reverb attaches the sender's presence `user_id` so a browser cannot impersonate another member.
- `all`: Allows any open connection to send client events, even if it is not subscribed to the channel.
- `none`: Disables client events and replies to each one with an error.
-->
- `members`(기본값)는 채널 구독 중인 연결만 클라이언트 이벤트를 보낼 수 있게 합니다. 프레즌스 채널에서는 브라우저가 다른 구성원을 사칭하지 못하도록 Reverb가 발신자의 프레즌스 `user_id`를 첨부합니다.
- `all`은 채널을 구독하지 않는 연결을 포함하여 열린 모든 연결이 클라이언트 이벤트를 보낼 수 있게 합니다.
- `none`은 클라이언트 이벤트를 비활성화하고 각 이벤트에 오류를 반환합니다.

<!-- For example, to turn off client events for your local application, set the variable to `none` in `.env`: -->
예를 들어 로컬 애플리케이션의 클라이언트 이벤트를 끄려면 `.env`에서 이 변수를 `none`으로 설정하세요.

```ini
REVERB_APP_ACCEPT_CLIENT_EVENTS_FROM=none
```

<a name="rate-limiting"></a>
<!-- ### Rate limiting -->
### Rate limiting

<!-- Reverb can cap how many messages each browser connection may send in a time window. Rate limiting is off by default, and you may turn it on in `.env` when testing how your frontend handles throttled connections: -->
Reverb는 브라우저 연결별로 일정 시간 동안 보낼 수 있는 메시지 수를 제한할 수 있습니다. 속도 제한은 기본적으로 꺼져 있으며, 프런트엔드가 제한된 연결을 처리하는 방식을 테스트할 때 `.env`에서 켤 수 있습니다.

```ini
REVERB_APP_RATE_LIMITING_ENABLED=true
REVERB_APP_RATE_LIMIT_MAX_ATTEMPTS=60
REVERB_APP_RATE_LIMIT_DECAY_SECONDS=60
REVERB_APP_RATE_LIMIT_TERMINATE=false
```

<!-- Each window starts when a connection sends its first message and lasts for `REVERB_APP_RATE_LIMIT_DECAY_SECONDS` seconds (default `60`). Within that window, a connection may send up to `REVERB_APP_RATE_LIMIT_MAX_ATTEMPTS` messages (default `60`). When a connection exceeds the limit, Reverb replies with a rate-limit error and leaves the connection open by default. Set `REVERB_APP_RATE_LIMIT_TERMINATE=true` to close the connection instead. -->
각 구간은 연결이 첫 메시지를 보낼 때 시작하며 `REVERB_APP_RATE_LIMIT_DECAY_SECONDS`초(기본값 `60`) 동안 지속됩니다. 그동안 연결은 최대 `REVERB_APP_RATE_LIMIT_MAX_ATTEMPTS`개(기본값 `60`)의 메시지를 보낼 수 있습니다. 제한을 초과하면 Reverb는 속도 제한 오류를 반환하며 기본적으로 연결을 유지합니다. 대신 연결을 닫으려면 `REVERB_APP_RATE_LIMIT_TERMINATE=true`를 설정하세요.

<a name="serving-multiple-applications"></a>
<!-- ### Serving multiple applications -->
### Serving multiple applications

<!-- Environment variables configure one application, and that covers most projects. When you develop two applications side by side on your machine, such as a storefront and an admin dashboard, one local Reverb server can serve both if you register the second application in a `src/config/reverb.rs` [configuration file](configuration.md#config-files). -->
환경 변수는 애플리케이션 하나를 설정하며 대부분의 프로젝트에 충분합니다. 쇼핑몰과 관리자 대시보드처럼 두 애플리케이션을 나란히 개발할 때는 `src/config/reverb.rs` [configuration file](configuration.md#config-files)에 두 번째 애플리케이션을 등록하면 로컬 Reverb 서버 하나가 둘 다 제공할 수 있습니다.

<!-- Start from `Reverb::from_env(env)` to keep your primary application's environment settings, build each extra application with `App::new`, adjust any fields you need, and push it onto `reverb.apps`: -->
기본 애플리케이션의 환경 설정을 유지하도록 `Reverb::from_env(env)`에서 시작하고, `App::new`로 추가 애플리케이션을 구성하여 필요한 필드를 조정한 다음 `reverb.apps`에 추가하세요.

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
애플리케이션이 파일을 불러오도록 `src/config/mod.rs`에 `mod reverb;`를 선언하세요.

<a name="running-the-server"></a>
<!-- ## Running the server -->
## Running the server

<!-- Once you enable the `reverb` feature and set your credentials in `.env`, start the local Reverb server using the `reverb:start` command: -->
`reverb` 기능을 활성화하고 `.env`에 자격 증명을 설정했다면 `reverb:start` 명령어로 로컬 Reverb 서버를 시작하세요.

```shell
laravel reverb:start
```

<!-- Reverb listens on `0.0.0.0:8080` by default and prints its WebSocket URL when it is ready. Press `Ctrl+C` to stop the server. Reverb closes open connections before exiting. -->
Reverb는 기본적으로 `0.0.0.0:8080`에서 수신하며 준비가 끝나면 WebSocket URL을 출력합니다. `Ctrl+C`로 서버를 중지할 수 있습니다. Reverb는 종료 전에 열린 연결을 닫습니다.

<!-- If you need a different host or port for a single run without changing `.env`, pass `--host` or `--port`: -->
`.env`를 변경하지 않고 한 번만 다른 호스트나 포트로 실행하려면 `--host`나 `--port`를 전달하세요.

```shell
laravel reverb:start --host=127.0.0.1 --port=9000
```

<!-- If your setup serves Reverb under a path prefix, pass `--path` to override `REVERB_SERVER_PATH` for that run: -->
접두 경로 아래에서 Reverb를 제공한다면 `--path`를 전달하여 이번 실행의 `REVERB_SERVER_PATH`를 덮어쓸 수 있습니다.

```shell
laravel reverb:start --path=/reverb
```

<!-- Because Laravel delivers broadcast events through your queue by default, run your web server and [queue worker](queues.md#running-the-worker) in another terminal alongside `laravel reverb:start`. Running [`laravel dev`](development.md#running-your-application-locally) starts the web server, queue worker, and Vite together. -->
Laravel은 기본적으로 큐를 통해 브로드캐스트 이벤트를 전달하므로 `laravel reverb:start`와 함께 다른 터미널에서 웹 서버와 [queue worker](queues.md#running-the-worker)를 실행하세요. [`laravel dev`](development.md#running-your-application-locally)를 실행하면 웹 서버, 큐 워커, Vite가 함께 시작됩니다.

<a name="debugging"></a>
<!-- ### Debugging -->
### Debugging

<!-- By default, Reverb prints only its startup address. When you troubleshoot a missed event or a failed subscription, pass `--debug` to watch live server activity: -->
기본적으로 Reverb는 시작 주소만 출력합니다. 누락된 이벤트나 구독 실패를 조사할 때는 `--debug`로 서버 활동을 실시간으로 확인하세요.

```shell
laravel reverb:start --debug
```

<!-- With `--debug` enabled, Reverb prints connections opening and closing, channel subscriptions and unsubscriptions, whispers, published events with their recipient counts, and protocol errors. -->
`--debug`를 활성화하면 연결의 개폐, 채널 구독과 취소, whisper, 수신자 수를 포함한 게시 이벤트, 프로토콜 오류가 출력됩니다.

<a name="middleware"></a>
<!-- ### Middleware -->
### Middleware

<!-- Because `reverb:start` runs its own HTTP server, your application's [middleware](middleware.md) doesn't run in front of Reverb automatically. To run middleware in front of Reverb, register it with `with_reverb` in `src/app.rs`. It accepts the same `#[middleware]` functions as `with_middleware`, so you can share middleware between your application and Reverb. -->
`reverb:start`는 자체 HTTP 서버를 실행하므로 애플리케이션의 [middleware](middleware.md)는 Reverb 앞에서 자동으로 실행되지 않습니다. Reverb 앞에서 미들웨어를 실행하려면 `src/app.rs`에서 `with_reverb`로 등록합니다. 이 메서드는 `with_middleware`와 동일한 `#[middleware]` 함수를 허용하므로 애플리케이션과 Reverb에서 미들웨어를 공유할 수 있습니다.

<!-- For example, if you run Reverb behind a reverse proxy that attaches a secret header, you can reject requests that bypass the proxy: -->
예를 들어 비밀 헤더를 추가하는 리버스 프록시 뒤에서 Reverb를 실행하는 경우, 프록시를 우회하는 요청을 거부할 수 있습니다.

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
그런 다음 `src/app.rs`에 미들웨어를 등록합니다.

```rust
use crate::http::middleware::ensure_proxied;

Application::configure()
    // ...
    .with_reverb(|reverb, _| {
        reverb.middleware(ensure_proxied);
    })
```

<!-- Reverb runs this middleware on every incoming request to the Reverb server, including WebSocket upgrades (`/app/{key}`), the publishing API (`/apps`), and the `/up` health check. It runs once when a connection opens rather than on each WebSocket message. If you want to skip checks on a specific endpoint like `/up`, inspect `request.path()`, and returning a response before calling `next` sends a plain HTTP response without upgrading the connection. -->
Reverb는 WebSocket 업그레이드(`/app/{key}`), 발행 API(`/apps`), `/up` 상태 확인을 포함하여 Reverb 서버로 들어오는 모든 요청에 이 미들웨어를 실행합니다. 미들웨어는 각 WebSocket 메시지가 아니라 연결이 열릴 때 한 번 실행됩니다. `/up`과 같은 특정 엔드포인트에서 검사를 건너뛰려면 `request.path()`를 확인합니다. 또한 `next`를 호출하기 전에 응답을 반환하면 연결을 업그레이드하지 않고 일반 HTTP 응답을 보냅니다.

<!-- Because Reverb serves its own routes, your application's global, `web`, and `api` middleware don't run here, so Reverb middleware doesn't have a session, cookies, or a logged-in user, though it can still read `laravel::config()` and resolve [services](container.md). Returning an error like `abort(403)` responds with that status code and an empty body, and server errors or panics are still reported to your [error reporters](errors.md#reporting-errors). -->
Reverb는 자체 라우트를 제공하므로 애플리케이션의 전역, `web`, `api` 미들웨어는 여기서 실행되지 않습니다. 따라서 Reverb 미들웨어에는 세션, 쿠키, 로그인한 사용자가 없지만, `laravel::config()`를 읽고 컨테이너에서 [services](container.md)를 가져올 수는 있습니다. `abort(403)`과 같은 오류를 반환하면 해당 상태 코드와 빈 본문으로 응답하며, 서버 오류나 패닉은 여전히 [error reporters](errors.md#reporting-errors)에 보고됩니다.

<a name="production"></a>
<!-- ## Production -->
## Production

<!-- The `reverb:start` server is for local development. It runs in a single process, keeps all connections and channel state in memory, and does not scale across multiple servers. -->
`reverb:start` 서버는 로컬 개발용입니다. 단일 프로세스에서 실행되고 모든 연결과 채널 상태를 메모리에 보관하며 여러 서버로 확장되지 않습니다.

<!-- In production, use managed Reverb on [Laravel Cloud](https://laravel.com/cloud), which handles TLS and scaling for you. Point your production `REVERB_APP_ID`, `REVERB_APP_KEY`, `REVERB_APP_SECRET`, `REVERB_HOST`, `REVERB_PORT`, and `REVERB_SCHEME` variables at your Laravel Cloud Reverb cluster, and your application will publish to it without running `reverb:start`. -->
프로덕션에서는 TLS와 확장을 처리하는 [Laravel Cloud](https://laravel.com/cloud)의 관리형 Reverb를 사용하세요. 프로덕션의 `REVERB_APP_ID`, `REVERB_APP_KEY`, `REVERB_APP_SECRET`, `REVERB_HOST`, `REVERB_PORT`, `REVERB_SCHEME` 변수를 Laravel Cloud Reverb 클러스터로 지정하면 `reverb:start` 실행 없이 애플리케이션에서 게시할 수 있습니다.
