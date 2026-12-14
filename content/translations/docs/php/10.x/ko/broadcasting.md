<!-- # Broadcasting -->
# Broadcasting

- [Introduction](#introduction)
- [Server Side Installation](#server-side-installation)
    - [Configuration](#configuration)
    - [Reverb](#reverb)
    - [Pusher Channels](#pusher-channels)
    - [Ably](#ably)
    - [Open Source Alternatives](#open-source-alternatives)
- [Client Side Installation](#client-side-installation)
    - [Reverb](#client-reverb)
    - [Pusher Channels](#client-pusher-channels)
    - [Ably](#client-ably)
- [Concept Overview](#concept-overview)
    - [Using an Example Application](#using-example-application)
- [Defining Broadcast Events](#defining-broadcast-events)
    - [Broadcast Name](#broadcast-name)
    - [Broadcast Data](#broadcast-data)
    - [Broadcast Queue](#broadcast-queue)
    - [Broadcast Conditions](#broadcast-conditions)
    - [Broadcasting and Database Transactions](#broadcasting-and-database-transactions)
- [Authorizing Channels](#authorizing-channels)
    - [Defining Authorization Routes](#defining-authorization-routes)
    - [Defining Authorization Callbacks](#defining-authorization-callbacks)
    - [Defining Channel Classes](#defining-channel-classes)
- [Broadcasting Events](#broadcasting-events)
    - [Only to Others](#only-to-others)
    - [Customizing the Connection](#customizing-the-connection)
- [Receiving Broadcasts](#receiving-broadcasts)
    - [Listening for Events](#listening-for-events)
    - [Leaving a Channel](#leaving-a-channel)
    - [Namespaces](#namespaces)
- [Presence Channels](#presence-channels)
    - [Authorizing Presence Channels](#authorizing-presence-channels)
    - [Joining Presence Channels](#joining-presence-channels)
    - [Broadcasting to Presence Channels](#broadcasting-to-presence-channels)
- [Model Broadcasting](#model-broadcasting)
    - [Model Broadcasting Conventions](#model-broadcasting-conventions)
    - [Listening for Model Broadcasts](#listening-for-model-broadcasts)
- [Client Events](#client-events)
- [Notifications](#notifications)

<a name="introduction"></a>

<!-- ## Introduction -->
## Introduction

<!-- In many modern web applications, WebSockets are used to implement realtime, live-updating user interfaces. When some data is updated on the server, a message is typically sent over a WebSocket connection to be handled by the client. WebSockets provide a more efficient alternative to continually polling your application's server for data changes that should be reflected in your UI. -->
많은 현대 웹 애플리케이션에서는 실시간으로 계속 업데이트되는 사용자 인터페이스를 구현하기 위해 WebSocket을 사용합니다. 서버에서 어떤 데이터가 업데이트되면, 일반적으로 클라이언트가 처리할 수 있도록 WebSocket 연결을 통해 메시지가 전송됩니다. WebSocket은 UI에 반영되어야 하는 데이터 변경 사항을 확인하기 위해 애플리케이션 서버를 계속 폴링하는 방식보다 더 효율적인 대안을 제공합니다.

<!-- For example, imagine your application is able to export a user's data to a CSV file and email it to them. However, creating this CSV file takes several minutes so you choose to create and mail the CSV within a [queued job](/docs/10.x/queues). When the CSV has been created and mailed to the user, we can use event broadcasting to dispatch an `App\Events\UserDataExported` event that is received by our application's JavaScript. Once the event is received, we can display a message to the user that their CSV has been emailed to them without them ever needing to refresh the page. -->
예를 들어, 애플리케이션이 사용자의 데이터를 CSV 파일로 내보내고 이메일로 보낼 수 있다고 가정해 보겠습니다. 하지만 이 CSV 파일을 만드는 데 몇 분이 걸리기 때문에, CSV 생성과 발송을 [queued job](/docs/10.x/queues) 안에서 처리하기로 선택합니다. CSV가 생성되어 사용자에게 이메일로 전송되면, 이벤트 브로드캐스팅을 사용해 `App\Events\UserDataExported` 이벤트를 디스패치할 수 있으며, 이 이벤트는 애플리케이션의 JavaScript에서 수신됩니다. 이벤트를 수신하면 사용자가 페이지를 새로고침하지 않아도 CSV가 이메일로 전송되었다는 메시지를 표시할 수 있습니다.

<!-- To assist you in building these types of features, Laravel makes it easy to "broadcast" your server-side Laravel [events](/docs/10.x/events) over a WebSocket connection. Broadcasting your Laravel events allows you to share the same event names and data between your server-side Laravel application and your client-side JavaScript application. -->
이러한 기능을 쉽게 만들 수 있도록 Laravel은 서버 측 Laravel [events](/docs/10.x/events)를 WebSocket 연결을 통해 "브로드캐스트"하기 쉽게 해줍니다. Laravel 이벤트를 브로드캐스트하면 서버 측 Laravel 애플리케이션과 클라이언트 측 JavaScript 애플리케이션 사이에서 동일한 이벤트 이름과 데이터를 공유할 수 있습니다.

<!-- The core concepts behind broadcasting are simple: clients connect to named channels on the frontend, while your Laravel application broadcasts events to these channels on the backend. These events can contain any additional data you wish to make available to the frontend. -->
브로드캐스팅의 핵심 개념은 단순합니다. 클라이언트는 프론트엔드에서 이름이 있는 채널에 연결하고, Laravel 애플리케이션은 백엔드에서 이 채널들로 이벤트를 브로드캐스트합니다. 이러한 이벤트에는 프론트엔드에서 사용할 수 있도록 원하는 추가 데이터를 포함할 수 있습니다.

<a name="supported-drivers"></a>

<!-- #### Supported Drivers -->
#### Supported Drivers

<!-- By default, Laravel includes three server-side broadcasting drivers for you to choose from: [Laravel Reverb](https://reverb.laravel.com), [Pusher Channels](https://pusher.com/channels), and [Ably](https://ably.com). -->
기본적으로 Laravel에는 [Laravel Reverb](https://reverb.laravel.com), [Pusher Channels](https://pusher.com/channels) 및 [Ably](https://ably.com) 중에서 선택할 수 있는 세 가지 서버 측 브로드캐스트 드라이버가 포함되어 있습니다.

> [!NOTE]
> 본격적으로 이벤트 브로드캐스팅을 시작하기 전에, Laravel의 [events and listeners](/docs/10.x/events)에 대한 문서를 먼저 읽어보는 것을 추천합니다.

<a name="server-side-installation"></a>

<!-- ## Server Side Installation -->
## Server Side Installation

<!-- To get started using Laravel's event broadcasting, we need to do some configuration within the Laravel application as well as install a few packages. -->
Laravel의 이벤트 브로드캐스팅을 사용하려면 Laravel 애플리케이션 내부에서 몇 가지 설정을 하고, 몇 가지 패키지를 설치해야 합니다.

<!-- Event broadcasting is accomplished by a server-side broadcasting driver that broadcasts your Laravel events so that Laravel Echo (a JavaScript library) can receive them within the browser client. Don't worry - we'll walk through each part of the installation process step-by-step. -->
이벤트 브로드캐스팅은 서버 측 브로드캐스팅 드라이버가 Laravel 이벤트를 브로드캐스트하고, Laravel Echo(JavaScript 라이브러리)가 브라우저 클라이언트 안에서 이를 수신하는 방식으로 이루어집니다. 걱정하지 않아도 됩니다. 설치 과정의 각 부분을 단계별로 살펴보겠습니다.

<a name="configuration"></a>

<!-- ### Configuration -->
### Configuration

<!-- All of your application's event broadcasting configuration is stored in the `config/broadcasting.php` configuration file. Laravel supports several broadcast drivers out of the box: [Pusher Channels](https://pusher.com/channels), [Redis](/docs/10.x/redis), and a `log` driver for local development and debugging. Additionally, a `null` driver is included which allows you to totally disable broadcasting during testing. A configuration example is included for each of these drivers in the `config/broadcasting.php` configuration file. -->
애플리케이션의 이벤트 브로드캐스팅 관련 모든 설정은 `config/broadcasting.php` 파일에 저장됩니다. Laravel은 기본적으로 여러 브로드캐스트 드라이버를 지원합니다: [Pusher Channels](https://pusher.com/channels), [Redis](/docs/10.x/redis), 그리고 로컬 개발 및 디버깅용 `log` 드라이버입니다. 또한, 테스트 시 브로드캐스팅을 완전히 비활성화할 수 있는 `null` 드라이버도 포함되어 있습니다. 각각의 드라이버에 대한 예시 설정이 `config/broadcasting.php` 파일에 들어있으니 참고하면 좋습니다.

<a name="broadcast-service-provider"></a>

<!-- #### Broadcast Service Provider -->
#### Broadcast Service Provider

<!-- Before broadcasting any events, you will first need to register the `App\Providers\BroadcastServiceProvider`. In new Laravel applications, you only need to uncomment this provider in the `providers` array of your `config/app.php` configuration file. This `BroadcastServiceProvider` contains the code necessary to register the broadcast authorization routes and callbacks. -->
이벤트를 브로드캐스트하기 전에, 먼저 `App\Providers\BroadcastServiceProvider`를 등록해야 합니다. 새로 생성한 Laravel 애플리케이션에서는 `config/app.php` 설정 파일의 `providers` 배열에서 이 프로바이더의 주석만 해제하면 됩니다. `BroadcastServiceProvider`에는 브로드캐스트 인가(authorization) 라우트와 콜백을 등록하는데 필요한 코드가 들어있습니다.

<a name="queue-configuration"></a>

<!-- #### Queue Configuration -->
#### Queue Configuration

<!-- You will also need to configure and run a [queue worker](/docs/10.x/queues). All event broadcasting is done via queued jobs so that the response time of your application is not seriously affected by events being broadcast. -->
또한 [queue worker](/docs/10.x/queues)를 설정하고 실행해야 합니다. 모든 이벤트 브로드캐스팅 작업은 큐에 쌓인 작업(job)으로 처리되어, 이벤트 브로드캐스팅이 애플리케이션의 응답 속도에 큰 영향을 주지 않도록 설계되어 있습니다.

<a name="reverb"></a>

<!-- ### Reverb -->
### Reverb

<!-- You may install Reverb using the Composer package manager: -->
Reverb는 Composer 패키지 매니저를 사용해 설치할 수 있습니다.

```sh
composer require laravel/reverb
```

<!-- Once the package is installed, you may run Reverb's installation command to publish the configuration, update your applications's broadcasting configuration, and add Reverb's required environment variables: -->
패키지 설치가 완료되면, 아래 설치 명령어를 실행하여 설정 파일을 발행하고, 애플리케이션의 브로드캐스팅 설정을 갱신하며, Reverb에 필요한 환경 변수를 추가할 수 있습니다.

```sh
php artisan reverb:install
```

<!-- You can find detailed Reverb installation and usage instructions in the [Reverb documentation](/docs/10.x/reverb). -->
자세한 설치 및 사용 방법은 [Reverb documentation](/docs/10.x/reverb)에서 확인할 수 있습니다.

<a name="pusher-channels"></a>

<!-- ### Pusher Channels -->
### Pusher Channels

<!-- If you plan to broadcast your events using [Pusher Channels](https://pusher.com/channels), you should install the Pusher Channels PHP SDK using the Composer package manager: -->
[Pusher Channels](https://pusher.com/channels)를 이용하여 이벤트를 브로드캐스팅하려면, Composer 패키지 매니저를 통해 Pusher Channels PHP SDK를 설치해야 합니다.

```shell
composer require pusher/pusher-php-server
```

<!-- Next, you should configure your Pusher Channels credentials in the `config/broadcasting.php` configuration file. An example Pusher Channels configuration is already included in this file, allowing you to quickly specify your key, secret, and application ID. Typically, these values should be set via the `PUSHER_APP_KEY`, `PUSHER_APP_SECRET`, and `PUSHER_APP_ID` [environment variables](/docs/10.x/configuration#environment-configuration): -->
그 다음, `config/broadcasting.php` 설정 파일에 Pusher Channels 인증 정보를 추가해줍니다. 이 파일에는 이미 Pusher Channels 설정 예시가 포함되어 있으므로, 여러분은 키(key), 시크릿(secret), 애플리케이션 ID만 지정해주면 빠르게 시작할 수 있습니다. 일반적으로 이러한 값들은 `PUSHER_APP_KEY`, `PUSHER_APP_SECRET`, `PUSHER_APP_ID`와 같은 [environment variables](/docs/10.x/configuration#environment-configuration)를 통해 설정합니다:

```ini
PUSHER_APP_ID=your-pusher-app-id
PUSHER_APP_KEY=your-pusher-key
PUSHER_APP_SECRET=your-pusher-secret
PUSHER_APP_CLUSTER=mt1
```

<!-- The `config/broadcasting.php` file's `pusher` configuration also allows you to specify additional `options` that are supported by Channels, such as the cluster. -->
`config/broadcasting.php` 파일의 `pusher` 설정 항목에서는 cluster 등 Channels에서 지원하는 다양한 `options` 옵션도 지정할 수 있습니다.

<!-- Next, you will need to change your broadcast driver to `pusher` in your `.env` file: -->
그 다음 `.env` 파일에서 브로드캐스트 드라이버를 `pusher`로 변경해야 합니다.

```ini
BROADCAST_DRIVER=pusher
```

<!-- Finally, you are ready to install and configure [Laravel Echo](#client-side-installation), which will receive the broadcast events on the client-side. -->
이제 클라이언트에서 브로드캐스트 이벤트를 수신하기 위해 [Laravel Echo](#client-side-installation)를 설치하고 설정할 준비가 되었습니다.

<a name="pusher-compatible-open-source-alternatives"></a>

<!-- #### Open Source Pusher Alternatives -->
#### Open Source Pusher Alternatives

<!-- [soketi](https://docs.soketi.app/) provides a Pusher compatible WebSocket server for Laravel, allowing you to leverage the full power of Laravel broadcasting without a commercial WebSocket provider. For more information on installing and using open source packages for broadcasting, please consult our documentation on [open source alternatives](#open-source-alternatives). -->
[soketi](https://docs.soketi.app/)는 Laravel을 위한 Pusher 호환 웹소켓 서버를 제공합니다. 이를 사용하면 상용(WebSocket) 서비스 없이도 Laravel 브로드캐스팅의 강력한 기능을 그대로 활용할 수 있습니다. 오픈 소스 패키지로 브로드캐스팅을 구현하는 방법은 [open source alternatives](#open-source-alternatives) 문서를 참고해주세요.

<a name="ably"></a>

<!-- ### Ably -->
### Ably

> [!NOTE]
> 아래 설명은 Ably를 "Pusher 호환 모드"로 사용하는 방법입니다. 하지만 Ably 팀에서는 Ably만의 고유한 기능을 활용할 수 있도록 별도의 broadcaster와 Echo 클라이언트를 유지·권장하고 있습니다. Ably에서 공식적으로 제공하는 드라이버를 사용하려면 [consult Ably's Laravel broadcaster documentation](https://github.com/ably/laravel-broadcaster)를 참고하세요.

<!-- If you plan to broadcast your events using [Ably](https://ably.com), you should install the Ably PHP SDK using the Composer package manager: -->
[Ably](https://ably.com)를 통해 이벤트를 브로드캐스트하려면, Composer 패키지 매니저를 통해 Ably PHP SDK를 설치해야 합니다.

```shell
composer require ably/ably-php
```

<!-- Next, you should configure your Ably credentials in the `config/broadcasting.php` configuration file. An example Ably configuration is already included in this file, allowing you to quickly specify your key. Typically, this value should be set via the `ABLY_KEY` [environment variable](/docs/10.x/configuration#environment-configuration): -->
그리고 나서 `config/broadcasting.php` 파일에 Ably 인증 정보를 설정합니다. 이 파일에는 이미 예시 설정이 포함되어 있으므로, key만 지정하면 됩니다. 일반적으로 `ABLY_KEY` [environment variable](/docs/10.x/configuration#environment-configuration)를 통해 값을 설정합니다.

```ini
ABLY_KEY=your-ably-key
```

<!-- Next, you will need to change your broadcast driver to `ably` in your `.env` file: -->
다음으로, `.env` 파일에서 브로드캐스트 드라이버를 `ably`로 변경해야 합니다.

```ini
BROADCAST_DRIVER=ably
```

<!-- Finally, you are ready to install and configure [Laravel Echo](#client-side-installation), which will receive the broadcast events on the client-side. -->
마지막으로, 클라이언트에서 브로드캐스트 이벤트를 받기 위해 [Laravel Echo](#client-side-installation)를 설치하고 설정하면 됩니다.

<a name="open-source-alternatives"></a>

<!-- ### Open Source Alternatives -->
### Open Source Alternatives

<a name="open-source-alternatives-node"></a>

<!-- #### Node -->
#### Node

<!-- [Soketi](https://github.com/soketi/soketi) is a Node based, Pusher compatible WebSocket server for Laravel. Under the hood, Soketi utilizes µWebSockets.js for extreme scalability and speed. This package allows you to leverage the full power of Laravel broadcasting without a commercial WebSocket provider. For more information on installing and using this package, please consult its [official documentation](https://docs.soketi.app/). -->
[Soketi](https://github.com/soketi/soketi)는 Node 기반의 Laravel용 Pusher 호환 웹소켓 서버입니다. 내부적으로는 극한의 확장성과 속도를 위해 µWebSockets.js를 사용합니다. 이 패키지를 사용하면 상용 WebSocket 서비스 없이도 Laravel 브로드캐스트의 모든 기능을 누릴 수 있습니다. 패키지 설치 및 사용법에 대한 자세한 정보는 [official documentation](https://docs.soketi.app/)를 참고하세요.

<a name="client-side-installation"></a>

<!-- ## Client Side Installation -->
## Client Side Installation

<a name="client-reverb"></a>

<!-- ### Reverb -->
### Reverb

<!-- [Laravel Echo](https://github.com/laravel/echo) is a JavaScript library that makes it painless to subscribe to channels and listen for events broadcast by your server-side broadcasting driver. You may install Echo via the NPM package manager. In this example, we will also install the `pusher-js` package since Reverb utilizes the Pusher protocol for WebSocket subscriptions, channels, and messages: -->
[Laravel Echo](https://github.com/laravel/echo)는 채널을 손쉽게 구독하고 서버 측 브로드캐스팅 드라이버가 브로드캐스트하는 이벤트를 수신할 수 있게 해주는 JavaScript 라이브러리입니다. Echo는 NPM 패키지 관리자를 통해 설치할 수 있습니다. 이 예제에서는 Reverb가 WebSocket 구독, 채널, 메시지에 Pusher 프로토콜을 사용하므로 `pusher-js` 패키지도 함께 설치합니다.

```shell
npm install --save-dev laravel-echo pusher-js
```

<!-- Once Echo is installed, you are ready to create a fresh Echo instance in your application's JavaScript. A great place to do this is at the bottom of the `resources/js/bootstrap.js` file that is included with the Laravel framework. By default, an example Echo configuration is already included in this file - you simply need to uncomment it and update the `broadcaster` configuration option to `reverb`: -->
Echo 설치가 끝나면, 애플리케이션 JavaScript에서 새 Echo 인스턴스를 생성할 준비가 된 것입니다. 좋은 장소는 Laravel 프레임워크에 기본 포함되어 있는 `resources/js/bootstrap.js` 파일의 하단 부분입니다. 기본적으로 이 파일에는 Echo 설정 예제가 이미 포함되어 있으니, 주석을 해제하고 `broadcaster` 설정 옵션을 `reverb`로만 바꾸면 됩니다.

```js
import Echo from 'laravel-echo';

import Pusher from 'pusher-js';
window.Pusher = Pusher;

window.Echo = new Echo({
    broadcaster: 'reverb',
    key: import.meta.env.VITE_REVERB_APP_KEY,
    wsHost: import.meta.env.VITE_REVERB_HOST,
    wsPort: import.meta.env.VITE_REVERB_PORT,
    wssPort: import.meta.env.VITE_REVERB_PORT,
    forceTLS: (import.meta.env.VITE_REVERB_SCHEME ?? 'https') === 'https',
    enabledTransports: ['ws', 'wss'],
});
```

<!-- Next, you should compile your application's assets: -->
그 다음, 애플리케이션 에셋을 빌드해야 합니다.

```shell
npm run build
```

> [!WARNING]
> Laravel Echo의 `reverb` 브로드캐스터는 laravel-echo v1.16.0 이상에서 지원됩니다.

<a name="client-pusher-channels"></a>

<!-- ### Pusher Channels -->
### Pusher Channels

<!-- [Laravel Echo](https://github.com/laravel/echo) is a JavaScript library that makes it painless to subscribe to channels and listen for events broadcast by your server-side broadcasting driver. You may install Echo via the NPM package manager. In this example, we will also install the `pusher-js` package since we will be using the Pusher Channels broadcaster: -->
[Laravel Echo](https://github.com/laravel/echo)는 채널을 손쉽게 구독하고 서버 측 브로드캐스팅 드라이버가 브로드캐스트하는 이벤트를 수신할 수 있게 해주는 JavaScript 라이브러리입니다. Echo는 NPM 패키지 관리자를 통해 설치할 수 있습니다. 이 예제에서는 Pusher Channels 브로드캐스터를 사용하므로 `pusher-js` 패키지도 함께 설치합니다.

```shell
npm install --save-dev laravel-echo pusher-js
```

<!-- Once Echo is installed, you are ready to create a fresh Echo instance in your application's JavaScript. A great place to do this is at the bottom of the `resources/js/bootstrap.js` file that is included with the Laravel framework. By default, an example Echo configuration is already included in this file - you simply need to uncomment it: -->
Echo 설치가 완료되면, 애플리케이션의 JavaScript에서 새로운 Echo 인스턴스를 생성할 수 있습니다. 일반적으로 이것은 Laravel 프레임워크에 포함된 `resources/js/bootstrap.js` 파일 하단에 작성하는 것이 좋습니다. 기본적으로 이 파일에는 Echo 설정 예제가 이미 포함되어 있으므로, 필요한 부분의 주석만 해제하면 됩니다.

```js
import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

window.Pusher = Pusher;

window.Echo = new Echo({
    broadcaster: 'pusher',
    key: import.meta.env.VITE_PUSHER_APP_KEY,
    cluster: import.meta.env.VITE_PUSHER_APP_CLUSTER,
    forceTLS: true
});
```

<!-- Once you have uncommented and adjusted the Echo configuration according to your needs, you may compile your application's assets: -->
Echo 설정을 필요에 맞게 주석 해제 및 수정하였다면, 이제 애플리케이션의 에셋을 빌드해주십시오.

```shell
npm run build
```

> [!NOTE]
> 애플리케이션의 JavaScript 에셋 빌드에 관한 자세한 설명은 [Vite](/docs/10.x/vite) 문서를 참고하세요.

<a name="using-an-existing-client-instance"></a>

<!-- #### Using an Existing Client Instance -->
#### Using an Existing Client Instance

<!-- If you already have a pre-configured Pusher Channels client instance that you would like Echo to utilize, you may pass it to Echo via the `client` configuration option: -->
Echo가 사용하기를 원하는, 미리 설정된 Pusher Channels 클라이언트 인스턴스가 이미 있다면 `client` 설정 옵션을 통해 Echo에 전달할 수 있습니다.

```js
import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

const options = {
    broadcaster: 'pusher',
    key: 'your-pusher-channels-key'
}

window.Echo = new Echo({
    ...options,
    client: new Pusher(options.key, options)
});
```

<a name="client-ably"></a>

<!-- ### Ably -->
### Ably

> [!NOTE]
> 아래 설명은 Ably를 "Pusher 호환 모드"로 사용하는 방법입니다. 하지만 Ably 팀에서는 Ably만의 고유 기능을 활용할 수 있는 broadcaster와 Echo 클라이언트를 공식적으로 권장/관리하고 있습니다. 상세 내용은 [consult Ably's Laravel broadcaster documentation](https://github.com/ably/laravel-broadcaster)를 참고하세요.

<!-- [Laravel Echo](https://github.com/laravel/echo) is a JavaScript library that makes it painless to subscribe to channels and listen for events broadcast by your server-side broadcasting driver. You may install Echo via the NPM package manager. In this example, we will also install the `pusher-js` package. -->
[Laravel Echo](https://github.com/laravel/echo)는 채널을 손쉽게 구독하고 서버 측 브로드캐스팅 드라이버가 브로드캐스트하는 이벤트를 수신할 수 있게 해주는 JavaScript 라이브러리입니다. Echo는 NPM 패키지 관리자를 통해 설치할 수 있습니다. 이 예제에서는 `pusher-js` 패키지도 함께 설치합니다.

<!-- You may wonder why we would install the `pusher-js` JavaScript library even though we are using Ably to broadcast our events. Thankfully, Ably includes a Pusher compatibility mode which lets us use the Pusher protocol when listening for events in our client-side application: -->
여러분은 "왜 Ably를 사용하는데 `pusher-js` JavaScript 라이브러리도 설치하지?"라고 궁금할 수 있습니다. 다행히도, Ably는 Pusher 호환 모드를 내장하고 있어서, 클라이언트 애플리케이션에서 이벤트를 받을 때 Pusher 프로토콜을 그대로 사용할 수 있습니다.

```shell
npm install --save-dev laravel-echo pusher-js
```

<!-- **Before continuing, you should enable Pusher protocol support in your Ably application settings. You may enable this feature within the "Protocol Adapter Settings" portion of your Ably application's settings dashboard.** -->
**계속하기 전에 Ably 애플리케이션 설정에서 Pusher 프로토콜 지원을 활성화해야 합니다. 이 기능은 Ably 애플리케이션 설정 대시보드의 "Protocol Adapter Settings" 영역에서 활성화할 수 있습니다.**

<!-- Once Echo is installed, you are ready to create a fresh Echo instance in your application's JavaScript. A great place to do this is at the bottom of the `resources/js/bootstrap.js` file that is included with the Laravel framework. By default, an example Echo configuration is already included in this file; however, the default configuration in the `bootstrap.js` file is intended for Pusher. You may copy the configuration below to transition your configuration to Ably: -->
Echo를 설치한 후에는 애플리케이션의 JavaScript에서 새로운 Echo 인스턴스를 생성할 수 있습니다. 대체로 이 작업은 Laravel에 포함된 `resources/js/bootstrap.js` 파일 하단에서 진행하는 것이 좋습니다. 기본적으로 이 파일에는 예제 Echo 설정이 포함되어 있지만, `bootstrap.js` 파일의 기본 설정은 Pusher용이기 때문에 아래의 설정 예시를 복사해 Ably에 맞춰 구성할 수 있습니다.

```js
import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

window.Pusher = Pusher;

window.Echo = new Echo({
    broadcaster: 'pusher',
    key: import.meta.env.VITE_ABLY_PUBLIC_KEY,
    wsHost: 'realtime-pusher.ably.io',
    wsPort: 443,
    disableStats: true,
    encrypted: true,
});
```

<!-- Note that our Ably Echo configuration references a `VITE_ABLY_PUBLIC_KEY` environment variable. This variable's value should be your Ably public key. Your public key is the portion of your Ably key that occurs before the `:` character. -->
이때 Echo의 Ably 설정에서 사용되는 `VITE_ABLY_PUBLIC_KEY` 환경 변수는 여러분의 Ably public key 값이어야 합니다. public key는 Ably 키에서 `:` 문자 앞부분에 해당합니다.

<!-- Once you have uncommented and adjusted the Echo configuration according to your needs, you may compile your application's assets: -->
Echo 설정의 주석을 해제하고 필요에 맞게 수정했다면, 다음과 같이 에셋을 빌드합니다.

```shell
npm run dev
```

> [!NOTE]
> JavaScript 에셋 빌드 및 관리에 관한 자세한 내용은 [Vite](/docs/10.x/vite) 문서를 참고하세요.

<a name="concept-overview"></a>

<!-- ## Concept Overview -->
## Concept Overview

<!-- Laravel's event broadcasting allows you to broadcast your server-side Laravel events to your client-side JavaScript application using a driver-based approach to WebSockets. Currently, Laravel ships with [Pusher Channels](https://pusher.com/channels) and [Ably](https://ably.com) drivers. The events may be easily consumed on the client-side using the [Laravel Echo](#client-side-installation) JavaScript package. -->
Laravel의 이벤트 브로드캐스팅 기능을 이용하면, 서버 사이드에서 발생한 Laravel 이벤트를 WebSocket 기반의 드라이버를 통해 클라이언트 사이드 JavaScript 애플리케이션으로 전송할 수 있습니다. Laravel은 현재 [Pusher Channels](https://pusher.com/channels)와 [Ably](https://ably.com) 드라이버를 기본 지원합니다. 클라이언트에서는 [Laravel Echo](#client-side-installation) JavaScript 패키지를 활용해 쉽게 이벤트를 수신할 수 있습니다.

<!-- Events are broadcast over "channels", which may be specified as public or private. Any visitor to your application may subscribe to a public channel without any authentication or authorization; however, in order to subscribe to a private channel, a user must be authenticated and authorized to listen on that channel. -->
이벤트는 "채널(channel)"을 통해 브로드캐스트되며, 채널은 공개(public) 또는 비공개(private)로 지정할 수 있습니다. 애플리케이션의 모든 방문자는 인증이나 인가 없이 공개 채널을 구독할 수 있지만, 비공개 채널을 구독하려면 반드시 사용자가 인증되고 인가를 받아야 합니다.

> [!NOTE]
> Pusher의 오픈 소스 대안에 대해 더 알아보고 싶다면, [open source alternatives](#open-source-alternatives) 항목을 참고하세요.

<a name="using-example-application"></a>

<!-- ### Using an Example Application -->
### Using an Example Application

<!-- Before diving into each component of event broadcasting, let's take a high level overview using an e-commerce store as an example. -->
이벤트 브로드캐스팅의 각 구성 요소를 자세히 살펴보기 전에, 전자상거래 스토어를 예로 들어 높은 수준에서 개요를 살펴보겠습니다.

<!-- In our application, let's assume we have a page that allows users to view the shipping status for their orders. Let's also assume that an `OrderShipmentStatusUpdated` event is fired when a shipping status update is processed by the application: -->
애플리케이션에 사용자가 주문의 배송 상태를 확인할 수 있는 페이지가 있다고 가정해 보겠습니다. 또한 애플리케이션에서 배송 상태 업데이트가 처리될 때 `OrderShipmentStatusUpdated` 이벤트가 발생한다고 가정해 보겠습니다.

```
use App\Events\OrderShipmentStatusUpdated;

OrderShipmentStatusUpdated::dispatch($order);
```

<a name="the-shouldbroadcast-interface"></a>

<!-- #### The `ShouldBroadcast` Interface -->
#### The `ShouldBroadcast` Interface

<!-- When a user is viewing one of their orders, we don't want them to have to refresh the page to view status updates. Instead, we want to broadcast the updates to the application as they are created. So, we need to mark the `OrderShipmentStatusUpdated` event with the `ShouldBroadcast` interface. This will instruct Laravel to broadcast the event when it is fired: -->
사용자가 자신의 주문 중 하나를 보고 있을 때, 상태 업데이트를 확인하기 위해 페이지를 새로고침하게 만들고 싶지는 않습니다. 대신 업데이트가 생성되는 즉시 애플리케이션으로 브로드캐스트하고 싶습니다. 따라서 `OrderShipmentStatusUpdated` 이벤트에 `ShouldBroadcast` 인터페이스를 표시해야 합니다. 이렇게 하면 이벤트가 발생할 때 Laravel이 해당 이벤트를 브로드캐스트하도록 지시합니다.

```
<?php

namespace App\Events;

use App\Models\Order;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PresenceChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Queue\SerializesModels;

class OrderShipmentStatusUpdated implements ShouldBroadcast
{
    /**
     * The order instance.
     *
     * @var \App\Models\Order
     */
    public $order;
}
```

<!-- The `ShouldBroadcast` interface requires our event to define a `broadcastOn` method. This method is responsible for returning the channels that the event should broadcast on. An empty stub of this method is already defined on generated event classes, so we only need to fill in its details. We only want the creator of the order to be able to view status updates, so we will broadcast the event on a private channel that is tied to the order: -->
`ShouldBroadcast` 인터페이스는 이벤트가 `broadcastOn` 메서드를 정의하도록 요구합니다. 이 메서드는 이벤트가 브로드캐스트될 채널을 반환하는 역할을 합니다. 생성된 이벤트 클래스에는 이 메서드의 빈 스텁이 이미 정의되어 있으므로 세부 내용만 채우면 됩니다. 주문 생성자만 상태 업데이트를 볼 수 있어야 하므로, 주문에 연결된 private 채널에서 이벤트를 브로드캐스트하겠습니다.

```
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\PrivateChannel;

/**
 * Get the channel the event should broadcast on.
 */
public function broadcastOn(): Channel
{
    return new PrivateChannel('orders.'.$this->order->id);
}
```

<!-- If you wish the event to broadcast on multiple channels, you may return an `array` instead: -->
이벤트를 여러 채널에 브로드캐스트하려면 대신 `array`를 반환할 수 있습니다.

```
use Illuminate\Broadcasting\PrivateChannel;

/**
 * Get the channels the event should broadcast on.
 *
 * @return array<int, \Illuminate\Broadcasting\Channel>
 */
public function broadcastOn(): array
{
    return [
        new PrivateChannel('orders.'.$this->order->id),
        // ...
    ];
}
```

<a name="example-application-authorizing-channels"></a>

<!-- #### Authorizing Channels -->
#### Authorizing Channels

<!-- Remember, users must be authorized to listen on private channels. We may define our channel authorization rules in our application's `routes/channels.php` file. In this example, we need to verify that any user attempting to listen on the private `orders.1` channel is actually the creator of the order: -->
사용자는 private 채널을 수신하려면 반드시 인가되어야 한다는 점을 기억하십시오. 채널 인가 규칙은 애플리케이션의 `routes/channels.php` 파일에 정의할 수 있습니다. 이 예제에서는 private `orders.1` 채널을 수신하려는 사용자가 실제로 해당 주문의 생성자인지 확인해야 합니다.

```
use App\Models\Order;
use App\Models\User;

Broadcast::channel('orders.{orderId}', function (User $user, int $orderId) {
    return $user->id === Order::findOrNew($orderId)->user_id;
});
```

<!-- The `channel` method accepts two arguments: the name of the channel and a callback which returns `true` or `false` indicating whether the user is authorized to listen on the channel. -->
`channel` 메서드는 두 개의 인수를 받습니다. 채널 이름과 사용자가 해당 채널을 수신할 권한이 있는지를 나타내는 `true` 또는 `false`를 반환하는 콜백입니다.

<!-- All authorization callbacks receive the currently authenticated user as their first argument and any additional wildcard parameters as their subsequent arguments. In this example, we are using the `{orderId}` placeholder to indicate that the "ID" portion of the channel name is a wildcard. -->
모든 인가 콜백은 현재 인증된 사용자를 첫 번째 인수로 받고, 추가 와일드카드 파라미터는 그다음 인수로 받습니다. 이 예제에서는 채널 이름의 "ID" 부분이 와일드카드임을 나타내기 위해 `{orderId}` 플레이스홀더를 사용합니다.

<a name="listening-for-event-broadcasts"></a>

<!-- #### Listening for Event Broadcasts -->
#### Listening for Event Broadcasts

<!-- Next, all that remains is to listen for the event in our JavaScript application. We can do this using [Laravel Echo](#client-side-installation). First, we'll use the `private` method to subscribe to the private channel. Then, we may use the `listen` method to listen for the `OrderShipmentStatusUpdated` event. By default, all of the event's public properties will be included on the broadcast event: -->
이제 남은 것은 JavaScript 애플리케이션에서 이벤트를 수신하는 일입니다. [Laravel Echo](#client-side-installation)를 사용하면 쉽게 처리할 수 있습니다. 먼저 `private` 메서드로 private 채널에 구독(subscribe)하고, `listen` 메서드를 통해 `OrderShipmentStatusUpdated` 이벤트를 수신합니다. 기본적으로 이벤트의 모든 public 속성이 브로드캐스트 데이터에 포함됩니다.

```js
Echo.private(`orders.${orderId}`)
    .listen('OrderShipmentStatusUpdated', (e) => {
        console.log(e.order);
    });
```

<a name="defining-broadcast-events"></a>

<!-- ## Defining Broadcast Events -->
## Defining Broadcast Events

<!-- To inform Laravel that a given event should be broadcast, you must implement the `Illuminate\Contracts\Broadcasting\ShouldBroadcast` interface on the event class. This interface is already imported into all event classes generated by the framework so you may easily add it to any of your events. -->
특정 이벤트를 브로드캐스트해야 한다는 것을 Laravel에 알리려면 이벤트 클래스에 `Illuminate\Contracts\Broadcasting\ShouldBroadcast` 인터페이스를 구현해야 합니다. 이 인터페이스는 프레임워크가 생성하는 모든 이벤트 클래스에 이미 임포트되어 있으므로, 여러분의 이벤트에 쉽게 추가할 수 있습니다.

<!-- The `ShouldBroadcast` interface requires you to implement a single method: `broadcastOn`. The `broadcastOn` method should return a channel or array of channels that the event should broadcast on. The channels should be instances of `Channel`, `PrivateChannel`, or `PresenceChannel`. Instances of `Channel` represent public channels that any user may subscribe to, while `PrivateChannels` and `PresenceChannels` represent private channels that require [channel authorization](#authorizing-channels): -->
`ShouldBroadcast` 인터페이스는 하나의 메서드인 `broadcastOn`을 구현하도록 요구합니다. `broadcastOn` 메서드는 이벤트가 브로드캐스트될 채널 또는 채널 배열을 반환해야 합니다. 채널은 `Channel`, `PrivateChannel`, 또는 `PresenceChannel`의 인스턴스여야 합니다. `Channel` 인스턴스는 모든 사용자가 구독할 수 있는 public 채널을 나타내며, `PrivateChannels`와 `PresenceChannels`는 [channel authorization](#authorizing-channels)가 필요한 private 채널을 나타냅니다.

```
<?php

namespace App\Events;

use App\Models\User;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PresenceChannel;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Queue\SerializesModels;

class ServerCreated implements ShouldBroadcast
{
    use SerializesModels;

    /**
     * Create a new event instance.
     */
    public function __construct(
        public User $user,
    ) {}

    /**
     * Get the channels the event should broadcast on.
     *
     * @return array<int, \Illuminate\Broadcasting\Channel>
     */
    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('user.'.$this->user->id),
        ];
    }
}
```

<!-- After implementing the `ShouldBroadcast` interface, you only need to [fire the event](/docs/10.x/events) as you normally would. Once the event has been fired, a [queued job](/docs/10.x/queues) will automatically broadcast the event using your specified broadcast driver. -->
`ShouldBroadcast` 인터페이스를 구현한 후에는 평소처럼 [fire the event](/docs/10.x/events)시키기만 하면 됩니다. 이벤트가 발생하면 [queued job](/docs/10.x/queues)이 지정한 브로드캐스트 드라이버를 사용해 이벤트를 자동으로 브로드캐스트합니다.

<a name="broadcast-name"></a>

<!-- ### Broadcast Name -->
### Broadcast Name

<!-- By default, Laravel will broadcast the event using the event's class name. However, you may customize the broadcast name by defining a `broadcastAs` method on the event: -->
기본적으로 Laravel은 이벤트의 클래스 이름을 사용해 이벤트를 브로드캐스트합니다. 하지만 이벤트에 `broadcastAs` 메서드를 정의하여 브로드캐스트 이름을 사용자 지정할 수 있습니다.

```
/**
 * The event's broadcast name.
 */
public function broadcastAs(): string
{
    return 'server.created';
}
```

<!-- If you customize the broadcast name using the `broadcastAs` method, you should make sure to register your listener with a leading `.` character. This will instruct Echo to not prepend the application's namespace to the event: -->
`broadcastAs` 메서드를 사용해 브로드캐스트 이름을 사용자 지정하는 경우, 리스너를 등록할 때 앞에 `.` 문자를 붙여야 합니다. 이렇게 하면 Echo가 애플리케이션의 네임스페이스를 이벤트 앞에 추가하지 않도록 지시합니다.

```
.listen('.server.created', function (e) {
    ....
});
```

<a name="broadcast-data"></a>

<!-- ### Broadcast Data -->
### Broadcast Data

<!-- When an event is broadcast, all of its `public` properties are automatically serialized and broadcast as the event's payload, allowing you to access any of its public data from your JavaScript application. So, for example, if your event has a single public `$user` property that contains an Eloquent model, the event's broadcast payload would be: -->
이벤트가 브로드캐스트될 때 모든 `public` 속성은 자동으로 직렬화되어 이벤트의 payload로 브로드캐스트됩니다. 따라서 JavaScript 애플리케이션에서 해당 public 데이터에 접근할 수 있습니다. 예를 들어 이벤트에 Eloquent 모델을 담고 있는 하나의 public `$user` 속성이 있다면, 이벤트의 브로드캐스트 payload는 다음과 같습니다.

```json
{
    "user": {
        "id": 1,
        "name": "Patrick Stewart"
        ...
    }
}
```

<!-- However, if you wish to have more fine-grained control over your broadcast payload, you may add a `broadcastWith` method to your event. This method should return the array of data that you wish to broadcast as the event payload: -->
하지만 브로드캐스트 payload를 더 세밀하게 제어하고 싶다면 이벤트에 `broadcastWith` 메서드를 추가할 수 있습니다. 이 메서드는 이벤트 payload로 브로드캐스트하려는 데이터 배열을 반환해야 합니다.

```
/**
 * Get the data to broadcast.
 *
 * @return array<string, mixed>
 */
public function broadcastWith(): array
{
    return ['id' => $this->user->id];
}
```

<a name="broadcast-queue"></a>

<!-- ### Broadcast Queue -->
### Broadcast Queue

<!-- By default, each broadcast event is placed on the default queue for the default queue connection specified in your `queue.php` configuration file. You may customize the queue connection and name used by the broadcaster by defining `connection` and `queue` properties on your event class: -->
기본적으로 각 브로드캐스트 이벤트는 `queue.php` 구성 파일에 지정된 기본 큐 연결에 대한 기본 큐에 배치됩니다. 이벤트 클래스에 `connection` 및 `queue` 속성을 정의하여 브로드캐스터에서 사용하는 큐 연결 및 이름을 사용자 지정할 수 있습니다.

```
/**
 * The name of the queue connection to use when broadcasting the event.
 *
 * @var string
 */
public $connection = 'redis';

/**
 * The name of the queue on which to place the broadcasting job.
 *
 * @var string
 */
public $queue = 'default';
```

<!-- Alternatively, you may customize the queue name by defining a `broadcastQueue` method on your event: -->
또는 이벤트에 `broadcastQueue` 메서드를 정의하여 큐 이름을 사용자 지정할 수도 있습니다.

```
/**
 * The name of the queue on which to place the broadcasting job.
 */
public function broadcastQueue(): string
{
    return 'default';
}
```

<!-- If you would like to broadcast your event using the `sync` queue instead of the default queue driver, you can implement the `ShouldBroadcastNow` interface instead of `ShouldBroadcast`: -->
만약 기본 큐 드라이버 대신 `sync` 큐를 통해 바로 이벤트를 브로드캐스트하고 싶다면, `ShouldBroadcast` 대신 `ShouldBroadcastNow` 인터페이스를 구현하면 됩니다.

```
<?php

use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

class OrderShipmentStatusUpdated implements ShouldBroadcastNow
{
    // ...
}
```

<a name="broadcast-conditions"></a>

<!-- ### Broadcast Conditions -->
### Broadcast Conditions

<!-- Sometimes you want to broadcast your event only if a given condition is true. You may define these conditions by adding a `broadcastWhen` method to your event class: -->
때로는 특정 조건이 참일 때만 이벤트를 브로드캐스트하고 싶을 수 있습니다. 이벤트 클래스에 `broadcastWhen` 메서드를 추가하여 이러한 조건을 정의할 수 있습니다.

```
/**
 * Determine if this event should broadcast.
 */
public function broadcastWhen(): bool
{
    return $this->order->value > 100;
}
```

<a name="broadcasting-and-database-transactions"></a>

<!-- #### Broadcasting and Database Transactions -->
#### Broadcasting and Database Transactions

<!-- When broadcast events are dispatched within database transactions, they may be processed by the queue before the database transaction has committed. When this happens, any updates you have made to models or database records during the database transaction may not yet be reflected in the database. In addition, any models or database records created within the transaction may not exist in the database. If your event depends on these models, unexpected errors can occur when the job that broadcasts the event is processed. -->
브로드캐스트 이벤트가 데이터베이스 트랜잭션 안에서 디스패치되면, 데이터베이스 트랜잭션이 커밋되기 전에 큐가 해당 이벤트를 처리할 수 있습니다. 이런 경우 데이터베이스 트랜잭션 중에 모델이나 데이터베이스 레코드에 적용한 업데이트가 아직 데이터베이스에 반영되지 않았을 수 있습니다. 또한 트랜잭션 안에서 생성된 모델이나 데이터베이스 레코드가 데이터베이스에 아직 존재하지 않을 수도 있습니다. 이벤트가 이러한 모델에 의존한다면, 이벤트를 브로드캐스트하는 job이 처리될 때 예상치 못한 오류가 발생할 수 있습니다.

<!-- If your queue connection's `after_commit` configuration option is set to `false`, you may still indicate that a particular broadcast event should be dispatched after all open database transactions have been committed by implementing the `ShouldDispatchAfterCommit` interface on the event class: -->
큐 연결의 `after_commit` 설정 옵션이 `false`로 설정되어 있더라도, 이벤트 클래스에 `ShouldDispatchAfterCommit` 인터페이스를 구현하여 특정 브로드캐스트 이벤트가 열려 있는 모든 데이터베이스 트랜잭션이 커밋된 후 디스패치되어야 함을 나타낼 수 있습니다.

```
<?php

namespace App\Events;

use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Queue\SerializesModels;

class ServerCreated implements ShouldBroadcast, ShouldDispatchAfterCommit
{
    use SerializesModels;
}
```

> [!NOTE]
> 이러한 문제를 우회하는 방법에 대해 더 알아보려면 [queued jobs and database transactions](/docs/10.x/queues#jobs-and-database-transactions)에 대한 문서를 참고하세요.

<a name="authorizing-channels"></a>

<!-- ## Authorizing Channels -->
## Authorizing Channels

<!-- Private channels require you to authorize that the currently authenticated user can actually listen on the channel. This is accomplished by making an HTTP request to your Laravel application with the channel name and allowing your application to determine if the user can listen on that channel. When using [Laravel Echo](#client-side-installation), the HTTP request to authorize subscriptions to private channels will be made automatically; however, you do need to define the proper routes to respond to these requests. -->
프라이빗 채널은 현재 인증된 사용자가 실제로 해당 채널을 청취(listen)할 수 있는지 확인(인가)해야 합니다. 이를 위해 Laravel 애플리케이션에 채널 이름과 함께 HTTP 요청을 보내고, 애플리케이션이 해당 사용자가 채널을 청취할 수 있는지를 판단하게 합니다. [Laravel Echo](#client-side-installation)를 사용하는 경우, 프라이빗 채널에 대한 구독 인가를 위한 HTTP 요청이 자동으로 이루어집니다. 그러나, 이러한 요청에 응답하기 위해 적절한 라우트를 미리 정의해 두어야 합니다.

<a name="defining-authorization-routes"></a>

<!-- ### Defining Authorization Routes -->
### Defining Authorization Routes

<!-- Thankfully, Laravel makes it easy to define the routes to respond to channel authorization requests. In the `App\Providers\BroadcastServiceProvider` included with your Laravel application, you will see a call to the `Broadcast::routes` method. This method will register the `/broadcasting/auth` route to handle authorization requests: -->
다행히도 Laravel에서는 채널 인가 요청에 응답하는 라우트를 쉽게 정의할 수 있습니다. Laravel 애플리케이션에 기본 포함되어 있는 `App\Providers\BroadcastServiceProvider`에서, `Broadcast::routes` 메서드가 호출되는 것을 볼 수 있습니다. 이 메서드는 인가 요청을 처리하는 `/broadcasting/auth` 라우트를 자동으로 등록합니다.

```
Broadcast::routes();
```

<!-- The `Broadcast::routes` method will automatically place its routes within the `web` middleware group; however, you may pass an array of route attributes to the method if you would like to customize the assigned attributes: -->
`Broadcast::routes` 메서드는 기본적으로 자신이 등록하는 라우트들을 `web` 미들웨어 그룹에 배치합니다. 만약 라우트에 특정 속성(attribute)을 사용자 정의하고 싶다면, 해당 속성을 배열로 전달할 수 있습니다.

```
Broadcast::routes($attributes);
```

<a name="customizing-the-authorization-endpoint"></a>

<!-- #### Customizing the Authorization Endpoint -->
#### Customizing the Authorization Endpoint

<!-- By default, Echo will use the `/broadcasting/auth` endpoint to authorize channel access. However, you may specify your own authorization endpoint by passing the `authEndpoint` configuration option to your Echo instance: -->
기본적으로 Echo는 채널 접근 인가를 위해 `/broadcasting/auth` 엔드포인트를 사용합니다. 그러나, Echo 인스턴스 구성 시 `authEndpoint` 설정 옵션을 지정함으로써 자체 인가 엔드포인트를 사용할 수도 있습니다.

```js
window.Echo = new Echo({
    broadcaster: 'pusher',
    // ...
    authEndpoint: '/custom/endpoint/auth'
});
```

<a name="customizing-the-authorization-request"></a>

<!-- #### Customizing the Authorization Request -->
#### Customizing the Authorization Request

<!-- You can customize how Laravel Echo performs authorization requests by providing a custom authorizer when initializing Echo: -->
Echo를 초기화할 때 커스텀 authorizer를 제공하여, Laravel Echo가 인가 요청을 수행하는 방식을 직접 커스터마이즈할 수 있습니다.

```js
window.Echo = new Echo({
    // ...
    authorizer: (channel, options) => {
        return {
            authorize: (socketId, callback) => {
                axios.post('/api/broadcasting/auth', {
                    socket_id: socketId,
                    channel_name: channel.name
                })
                .then(response => {
                    callback(null, response.data);
                })
                .catch(error => {
                    callback(error);
                });
            }
        };
    },
})
```

<a name="defining-authorization-callbacks"></a>

<!-- ### Defining Authorization Callbacks -->
### Defining Authorization Callbacks

<!-- Next, we need to define the logic that will actually determine if the currently authenticated user can listen to a given channel. This is done in the `routes/channels.php` file that is included with your application. In this file, you may use the `Broadcast::channel` method to register channel authorization callbacks: -->
다음에는 현재 인증된 사용자가 특정 채널을 들을 수 있는지 실제로 판단하는 로직을 정의해야 합니다. 이 작업은 애플리케이션에 기본으로 포함된 `routes/channels.php` 파일에서 진행합니다. 이 파일에서는 `Broadcast::channel` 메서드를 사용해서 채널 인가 콜백을 등록할 수 있습니다.

```
use App\Models\User;

Broadcast::channel('orders.{orderId}', function (User $user, int $orderId) {
    return $user->id === Order::findOrNew($orderId)->user_id;
});
```

<!-- The `channel` method accepts two arguments: the name of the channel and a callback which returns `true` or `false` indicating whether the user is authorized to listen on the channel. -->
`channel` 메서드는 두 개의 인수를 받습니다. 채널 이름과 사용자가 해당 채널을 수신할 권한이 있는지를 나타내는 `true` 또는 `false`를 반환하는 콜백입니다.

<!-- All authorization callbacks receive the currently authenticated user as their first argument and any additional wildcard parameters as their subsequent arguments. In this example, we are using the `{orderId}` placeholder to indicate that the "ID" portion of the channel name is a wildcard. -->
모든 인가 콜백의 첫 번째 인수로는 현재 인증된 사용자가 주어지며, 그 외 와일드카드 파라미터들이 순서대로 이어집니다. 이 예시에서는 채널 이름 중 `{orderId}` 부분을 플레이스홀더로 사용하여, 채널 이름에서 "ID" 자리에 오는 값이 와일드카드임을 의미합니다.

<!-- You may view a list of your application's broadcast authorization callbacks using the `channel:list` Artisan command: -->
애플리케이션의 브로드캐스트 인가 콜백 목록은 `channel:list` Artisan 명령어로 확인할 수 있습니다.

```shell
php artisan channel:list
```

<a name="authorization-callback-model-binding"></a>

<!-- #### Authorization Callback Model Binding -->
#### Authorization Callback Model Binding

<!-- Just like HTTP routes, channel routes may also take advantage of implicit and explicit [route model binding](/docs/10.x/routing#route-model-binding). For example, instead of receiving a string or numeric order ID, you may request an actual `Order` model instance: -->
HTTP 라우트에서처럼, 채널 라우트에서도 암묵적, 명시적 [route model binding](/docs/10.x/routing#route-model-binding)을 사용할 수 있습니다. 예를 들어, 문자열 또는 숫자형 주문 ID 대신 실제 `Order` 모델 인스턴스를 인수로 받을 수 있습니다.

```
use App\Models\Order;
use App\Models\User;

Broadcast::channel('orders.{order}', function (User $user, Order $order) {
    return $user->id === $order->user_id;
});
```

> [!WARNING]
> HTTP 라우트 모델 바인딩과 달리, 채널 모델 바인딩에서는 자동 [implicit model binding scoping](/docs/10.x/routing#implicit-model-binding-scoping)을 지원하지 않습니다. 그러나 대부분의 채널은 하나의 모델 기본키로 범위 지정이 가능하기 때문에, 실무에서 큰 문제는 아닙니다.

<a name="authorization-callback-authentication"></a>

<!-- #### Authorization Callback Authentication -->
#### Authorization Callback Authentication

<!-- Private and presence broadcast channels authenticate the current user via your application's default authentication guard. If the user is not authenticated, channel authorization is automatically denied and the authorization callback is never executed. However, you may assign multiple, custom guards that should authenticate the incoming request if necessary: -->
비공개 및 프레즌스 브로드캐스트 채널은 애플리케이션의 기본 인증 가드를 통해 현재 사용자를 인증합니다. 사용자가 인증되지 않은 경우 채널 인가는 자동으로 거부되며, 인가 콜백은 실행되지 않습니다. 하지만 필요한 경우 들어오는 요청을 인증해야 하는 여러 개의 커스텀 가드를 지정할 수 있습니다.

```
Broadcast::channel('channel', function () {
    // ...
}, ['guards' => ['web', 'admin']]);
```

<a name="defining-channel-classes"></a>

<!-- ### Defining Channel Classes -->
### Defining Channel Classes

<!-- If your application is consuming many different channels, your `routes/channels.php` file could become bulky. So, instead of using closures to authorize channels, you may use channel classes. To generate a channel class, use the `make:channel` Artisan command. This command will place a new channel class in the `App/Broadcasting` directory. -->
애플리케이션이 여러 채널을 사용한다면 `routes/channels.php` 파일이 커질 수 있습니다. 따라서 클로저를 사용하여 채널을 인가하는 대신 채널 클래스를 사용할 수 있습니다. 채널 클래스를 생성하려면 `make:channel` Artisan 명령어를 사용하세요. 이 명령어는 `App/Broadcasting` 디렉터리에 새 채널 클래스를 생성합니다.

```shell
php artisan make:channel OrderChannel
```

<!-- Next, register your channel in your `routes/channels.php` file: -->
다음으로, `routes/channels.php` 파일에 채널을 등록합니다.

```
use App\Broadcasting\OrderChannel;

Broadcast::channel('orders.{order}', OrderChannel::class);
```

<!-- Finally, you may place the authorization logic for your channel in the channel class' `join` method. This `join` method will house the same logic you would have typically placed in your channel authorization closure. You may also take advantage of channel model binding: -->
마지막으로, 채널 클래스의 `join` 메서드에 채널 인가 로직을 배치할 수 있습니다. 이 `join` 메서드에는 일반적으로 채널 인가 클로저에 작성했을 로직과 동일한 로직이 들어갑니다. 채널 모델 바인딩도 활용할 수 있습니다.

```
<?php

namespace App\Broadcasting;

use App\Models\Order;
use App\Models\User;

class OrderChannel
{
    /**
     * Create a new channel instance.
     */
    public function __construct()
    {
        // ...
    }

    /**
     * Authenticate the user's access to the channel.
     */
    public function join(User $user, Order $order): array|bool
    {
        return $user->id === $order->user_id;
    }
}
```

> [!NOTE]
> Laravel의 다른 클래스들과 마찬가지로, 채널 클래스도 [service container](/docs/10.x/container)를 통해 자동으로 resolve됩니다. 따라서 채널 생성자의 의존성도 타입 힌트로 지정해 사용할 수 있습니다.

<a name="broadcasting-events"></a>

<!-- ## Broadcasting Events -->
## Broadcasting Events

<!-- Once you have defined an event and marked it with the `ShouldBroadcast` interface, you only need to fire the event using the event's dispatch method. The event dispatcher will notice that the event is marked with the `ShouldBroadcast` interface and will queue the event for broadcasting: -->
이벤트를 정의하고 `ShouldBroadcast` 인터페이스를 지정했다면, 이제 이벤트의 dispatch 메서드를 사용해 이벤트를 발생시키기만 하면 됩니다. 이벤트 디스패처는 해당 이벤트에 `ShouldBroadcast` 인터페이스가 지정되어 있음을 감지하고, 브로드캐스팅을 위해 이벤트를 큐에 넣습니다.

```
use App\Events\OrderShipmentStatusUpdated;

OrderShipmentStatusUpdated::dispatch($order);
```

<a name="only-to-others"></a>

<!-- ### Only to Others -->
### Only to Others

<!-- When building an application that utilizes event broadcasting, you may occasionally need to broadcast an event to all subscribers to a given channel except for the current user. You may accomplish this using the `broadcast` helper and the `toOthers` method: -->
이벤트 브로드캐스팅을 사용하는 애플리케이션을 만들다 보면, 현재 사용자를 제외하고 특정 채널의 모든 구독자에게 이벤트를 브로드캐스트해야 할 때가 있습니다. 이는 `broadcast` 헬퍼와 `toOthers` 메서드를 사용하여 처리할 수 있습니다.

```
use App\Events\OrderShipmentStatusUpdated;

broadcast(new OrderShipmentStatusUpdated($update))->toOthers();
```

<!-- To better understand when you may want to use the `toOthers` method, let's imagine a task list application where a user may create a new task by entering a task name. To create a task, your application might make a request to a `/task` URL which broadcasts the task's creation and returns a JSON representation of the new task. When your JavaScript application receives the response from the end-point, it might directly insert the new task into its task list like so: -->
`toOthers` 메서드를 언제 사용하면 좋은지 더 잘 이해하기 위해, 사용자가 작업 이름을 입력하여 새 작업을 만들 수 있는 작업 목록 애플리케이션을 생각해 보겠습니다. 작업을 만들기 위해 애플리케이션은 `/task` URL로 요청을 보낼 수 있으며, 이 요청은 작업 생성 사실을 브로드캐스트하고 새 작업의 JSON 표현을 반환합니다. JavaScript 애플리케이션이 엔드포인트의 응답을 받으면 다음과 같이 새 작업을 작업 목록에 직접 추가할 수 있습니다.

```js
axios.post('/task', task)
    .then((response) => {
        this.tasks.push(response.data);
    });
```

<!-- However, remember that we also broadcast the task's creation. If your JavaScript application is also listening for this event in order to add tasks to the task list, you will have duplicate tasks in your list: one from the end-point and one from the broadcast. You may solve this by using the `toOthers` method to instruct the broadcaster to not broadcast the event to the current user. -->
그런데, 할 일 생성 이벤트도 브로드캐스트하므로, 자바스크립트 애플리케이션이 해당 이벤트를 수신해 다시 목록에 추가한다면, 할 일이 중복으로 등록될 수 있습니다. 하나는 엔드포인트의 응답으로, 다른 하나는 브로드캐스트로 추가됩니다. 이럴 땐 `toOthers` 메서드를 사용해서 현재 사용자에게는 이벤트를 브로드캐스트하지 않도록 지시할 수 있습니다.

> [!WARNING]
> 이벤트에서 `toOthers` 메서드를 사용하려면 반드시 `Illuminate\Broadcasting\InteractsWithSockets` 트레이트를 포함해야 합니다.

<a name="only-to-others-configuration"></a>

<!-- #### Configuration -->
#### Configuration

<!-- When you initialize a Laravel Echo instance, a socket ID is assigned to the connection. If you are using a global [Axios](https://github.com/mzabriskie/axios) instance to make HTTP requests from your JavaScript application, the socket ID will automatically be attached to every outgoing request as an `X-Socket-ID` header. Then, when you call the `toOthers` method, Laravel will extract the socket ID from the header and instruct the broadcaster to not broadcast to any connections with that socket ID. -->
Laravel Echo 인스턴스를 초기화하면, 소켓 ID가 해당 연결에 할당됩니다. 글로벌 [Axios](https://github.com/mzabriskie/axios) 인스턴스를 사용해 자바스크립트 애플리케이션에서 HTTP 요청을 보낼 경우, 이 소켓 ID는 모든 요청의 `X-Socket-ID` 헤더에 자동으로 첨부됩니다. 이후, `toOthers` 메서드를 호출하면 Laravel은 이 헤더에서 소켓 ID를 추출하여 해당 소켓 ID를 가진 연결에는 브로드캐스트하지 않게 됩니다.

<!-- If you are not using a global Axios instance, you will need to manually configure your JavaScript application to send the `X-Socket-ID` header with all outgoing requests. You may retrieve the socket ID using the `Echo.socketId` method: -->
전역 Axios 인스턴스를 사용하지 않는 경우, 모든 발신 요청에 `X-Socket-ID` 헤더를 보내도록 JavaScript 애플리케이션을 수동으로 설정해야 합니다. 소켓 ID는 `Echo.socketId` 메서드를 사용하여 가져올 수 있습니다.

```js
var socketId = Echo.socketId();
```

<a name="customizing-the-connection"></a>

<!-- ### Customizing the Connection -->
### Customizing the Connection

<!-- If your application interacts with multiple broadcast connections and you want to broadcast an event using a broadcaster other than your default, you may specify which connection to push an event to using the `via` method: -->
애플리케이션이 여러 브로드캐스트 연결과 상호작용하고 있으며 기본 브로드캐스터가 아닌 다른 브로드캐스터를 사용해 이벤트를 브로드캐스트하려는 경우, `via` 메서드를 사용하여 이벤트를 보낼 연결을 지정할 수 있습니다.

```
use App\Events\OrderShipmentStatusUpdated;

broadcast(new OrderShipmentStatusUpdated($update))->via('pusher');
```

<!-- Alternatively, you may specify the event's broadcast connection by calling the `broadcastVia` method within the event's constructor. However, before doing so, you should ensure that the event class uses the `InteractsWithBroadcasting` trait: -->
또는 이벤트의 생성자 안에서 `broadcastVia` 메서드를 호출하여 이벤트의 브로드캐스트 연결을 지정할 수도 있습니다. 다만 그렇게 하기 전에, 이벤트 클래스가 `InteractsWithBroadcasting` trait을 사용하는지 확인해야 합니다.

```
<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithBroadcasting;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PresenceChannel;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Queue\SerializesModels;

class OrderShipmentStatusUpdated implements ShouldBroadcast
{
    use InteractsWithBroadcasting;

    /**
     * Create a new event instance.
     */
    public function __construct()
    {
        $this->broadcastVia('pusher');
    }
}
```

<a name="receiving-broadcasts"></a>

<!-- ## Receiving Broadcasts -->
## Receiving Broadcasts

<a name="listening-for-events"></a>

<!-- ### Listening for Events -->
### Listening for Events

<!-- Once you have [installed and instantiated Laravel Echo](#client-side-installation), you are ready to start listening for events that are broadcast from your Laravel application. First, use the `channel` method to retrieve an instance of a channel, then call the `listen` method to listen for a specified event: -->
[installed and instantiated Laravel Echo](#client-side-installation)했다면, 이제 Laravel 애플리케이션에서 브로드캐스트되는 이벤트를 수신할 준비가 된 것입니다. 먼저 `channel` 메서드를 사용하여 채널 인스턴스를 가져온 다음, `listen` 메서드를 호출하여 지정한 이벤트를 수신합니다.

```js
Echo.channel(`orders.${this.order.id}`)
    .listen('OrderShipmentStatusUpdated', (e) => {
        console.log(e.order.name);
    });
```

<!-- If you would like to listen for events on a private channel, use the `private` method instead. You may continue to chain calls to the `listen` method to listen for multiple events on a single channel: -->
비공개 채널의 이벤트를 수신하려면 대신 `private` 메서드를 사용하세요. 하나의 채널에서 여러 이벤트를 수신하려면 `listen` 메서드 호출을 계속 체이닝할 수 있습니다.

```js
Echo.private(`orders.${this.order.id}`)
    .listen(/* ... */)
    .listen(/* ... */)
    .listen(/* ... */);
```

<a name="stop-listening-for-events"></a>

<!-- #### Stop Listening for Events -->
#### Stop Listening for Events

<!-- If you would like to stop listening to a given event without [leaving the channel](#leaving-a-channel), you may use the `stopListening` method: -->
[leaving the channel](#leaving-a-channel) 없이 특정 이벤트에 대한 수신만 중단하고 싶을 때는, `stopListening` 메서드를 사용할 수 있습니다.

```js
Echo.private(`orders.${this.order.id}`)
    .stopListening('OrderShipmentStatusUpdated')
```

<a name="leaving-a-channel"></a>

<!-- ### Leaving a Channel -->
### Leaving a Channel

<!-- To leave a channel, you may call the `leaveChannel` method on your Echo instance: -->
채널을 떠나려면 Echo 인스턴스에서 `leaveChannel` 메서드를 호출하면 됩니다.

```js
Echo.leaveChannel(`orders.${this.order.id}`);
```

<!-- If you would like to leave a channel and also its associated private and presence channels, you may call the `leave` method: -->
채널뿐만 아니라 연관된 프라이빗 채널 및 프레즌스 채널까지 모두 나가고 싶다면, `leave` 메서드를 사용할 수 있습니다.

```js
Echo.leave(`orders.${this.order.id}`);
```

<a name="namespaces"></a>

<!-- ### Namespaces -->
### Namespaces

<!-- You may have noticed in the examples above that we did not specify the full `App\Events` namespace for the event classes. This is because Echo will automatically assume the events are located in the `App\Events` namespace. However, you may configure the root namespace when you instantiate Echo by passing a `namespace` configuration option: -->
위 예제에서 이벤트 클래스에 전체 `App\Events` 네임스페이스를 지정하지 않았다는 점을 눈치챘을 수 있습니다. 이는 Echo가 이벤트가 `App\Events` 네임스페이스에 있다고 자동으로 가정하기 때문입니다. 하지만 Echo 인스턴스를 생성할 때 `namespace` 설정 옵션을 전달하여 루트 네임스페이스를 설정할 수 있습니다.

```js
window.Echo = new Echo({
    broadcaster: 'pusher',
    // ...
    namespace: 'App.Other.Namespace'
});
```

<!-- Alternatively, you may prefix event classes with a `.` when subscribing to them using Echo. This will allow you to always specify the fully-qualified class name: -->
또는 Echo를 사용하여 이벤트를 구독할 때 이벤트 클래스 앞에 `.`를 붙일 수 있습니다. 이렇게 하면 항상 완전한 클래스명을 지정할 수 있습니다.

```js
Echo.channel('orders')
    .listen('.Namespace\\Event\\Class', (e) => {
        // ...
    });
```

<a name="presence-channels"></a>

<!-- ## Presence Channels -->
## Presence Channels

<!-- Presence channels build on the security of private channels while exposing the additional feature of awareness of who is subscribed to the channel. This makes it easy to build powerful, collaborative application features such as notifying users when another user is viewing the same page or listing the inhabitants of a chat room. -->
프레즌스 채널은 비공개 채널의 보안 위에, 해당 채널을 구독 중인 사용자가 누구인지 알 수 있는 추가 기능을 제공합니다. 이를 통해 다른 사용자가 같은 페이지를 보고 있을 때 알림을 표시하거나 채팅방에 있는 사용자를 나열하는 등 강력한 협업형 애플리케이션 기능을 쉽게 만들 수 있습니다.

<a name="authorizing-presence-channels"></a>

<!-- ### Authorizing Presence Channels -->
### Authorizing Presence Channels

<!-- All presence channels are also private channels; therefore, users must be [authorized to access them](#authorizing-channels). However, when defining authorization callbacks for presence channels, you will not return `true` if the user is authorized to join the channel. Instead, you should return an array of data about the user. -->
모든 프레즌스 채널은 비공개 채널이기도 합니다. 따라서 사용자는 [authorized to access them](#authorizing-channels)에 설명된 인가를 받아야 합니다. 하지만 프레즌스 채널의 인가 콜백을 정의할 때는 사용자가 채널에 참여할 수 있더라도 `true`를 반환하지 않습니다. 대신 사용자에 대한 데이터 배열을 반환해야 합니다.

<!-- The data returned by the authorization callback will be made available to the presence channel event listeners in your JavaScript application. If the user is not authorized to join the presence channel, you should return `false` or `null`: -->
인가 콜백이 반환한 데이터는 JavaScript 애플리케이션의 프레즌스 채널 이벤트 리스너에서 사용할 수 있게 됩니다. 사용자가 프레즌스 채널에 참여할 권한이 없다면 `false` 또는 `null`을 반환해야 합니다.

```
use App\Models\User;

Broadcast::channel('chat.{roomId}', function (User $user, int $roomId) {
    if ($user->canJoinRoom($roomId)) {
        return ['id' => $user->id, 'name' => $user->name];
    }
});
```

<a name="joining-presence-channels"></a>

<!-- ### Joining Presence Channels -->
### Joining Presence Channels

<!-- To join a presence channel, you may use Echo's `join` method. The `join` method will return a `PresenceChannel` implementation which, along with exposing the `listen` method, allows you to subscribe to the `here`, `joining`, and `leaving` events. -->
프레즌스 채널에 참여하려면 Echo의 `join` 메서드를 사용할 수 있습니다. `join` 메서드는 `PresenceChannel` 구현체를 반환하며, 이 구현체는 `listen` 메서드를 제공하는 것과 함께 `here`, `joining`, `leaving` 이벤트를 구독할 수 있게 해 줍니다.

```js
Echo.join(`chat.${roomId}`)
    .here((users) => {
        // ...
    })
    .joining((user) => {
        console.log(user.name);
    })
    .leaving((user) => {
        console.log(user.name);
    })
    .error((error) => {
        console.error(error);
    });
```

<!-- The `here` callback will be executed immediately once the channel is joined successfully, and will receive an array containing the user information for all of the other users currently subscribed to the channel. The `joining` method will be executed when a new user joins a channel, while the `leaving` method will be executed when a user leaves the channel. The `error` method will be executed when the authentication endpoint returns an HTTP status code other than 200 or if there is a problem parsing the returned JSON. -->
`here` 콜백은 채널 참여가 성공적으로 완료되면 즉시 실행되며, 현재 채널을 구독 중인 다른 모든 사용자의 정보가 담긴 배열을 받습니다. `joining` 메서드는 새 사용자가 채널에 참여할 때 실행되고, `leaving` 메서드는 사용자가 채널을 떠날 때 실행됩니다. `error` 메서드는 인증 엔드포인트가 200이 아닌 HTTP 상태 코드를 반환하거나 반환된 JSON을 파싱하는 데 문제가 있을 때 실행됩니다.

<a name="broadcasting-to-presence-channels"></a>

<!-- ### Broadcasting to Presence Channels -->
### Broadcasting to Presence Channels

<!-- Presence channels may receive events just like public or private channels. Using the example of a chatroom, we may want to broadcast `NewMessage` events to the room's presence channel. To do so, we'll return an instance of `PresenceChannel` from the event's `broadcastOn` method: -->
프레즌스 채널도 공개 채널이나 비공개 채널처럼 이벤트를 받을 수 있습니다. 채팅방 예시를 사용해 보면, 방의 프레즌스 채널로 `NewMessage` 이벤트를 브로드캐스트하고 싶을 수 있습니다. 이렇게 하려면 이벤트의 `broadcastOn` 메서드에서 `PresenceChannel` 인스턴스를 반환합니다.

```
/**
 * Get the channels the event should broadcast on.
 *
 * @return array<int, \Illuminate\Broadcasting\Channel>
 */
public function broadcastOn(): array
{
    return [
        new PresenceChannel('chat.'.$this->message->room_id),
    ];
}
```

<!-- As with other events, you may use the `broadcast` helper and the `toOthers` method to exclude the current user from receiving the broadcast: -->
다른 이벤트와 마찬가지로 `broadcast` 헬퍼와 `toOthers` 메서드를 사용하여 현재 사용자가 브로드캐스트를 받지 않도록 제외할 수 있습니다.

```
broadcast(new NewMessage($message));

broadcast(new NewMessage($message))->toOthers();
```

<!-- As typical of other types of events, you may listen for events sent to presence channels using Echo's `listen` method: -->
다른 유형의 이벤트와 마찬가지로 Echo의 `listen` 메서드를 사용하여 프레즌스 채널로 전송된 이벤트를 수신할 수 있습니다.

```js
Echo.join(`chat.${roomId}`)
    .here(/* ... */)
    .joining(/* ... */)
    .leaving(/* ... */)
    .listen('NewMessage', (e) => {
        // ...
    });
```

<a name="model-broadcasting"></a>

<!-- ## Model Broadcasting -->
## Model Broadcasting

> [!WARNING]
> 아래 모델 브로드캐스팅 관련 설명을 읽기 전에, Laravel 모델 브로드캐스트 서비스의 기본 개념과 수동으로 브로드캐스트 이벤트를 생성 및 수신하는 방법을 먼저 숙지하실 것을 권장합니다.

<!-- It is common to broadcast events when your application's [Eloquent models](/docs/10.x/eloquent) are created, updated, or deleted. Of course, this can easily be accomplished by manually [defining custom events for Eloquent model state changes](/docs/10.x/eloquent#events) and marking those events with the `ShouldBroadcast` interface. -->
애플리케이션의 [Eloquent models](/docs/10.x/eloquent)이 생성, 수정, 삭제될 때 이벤트를 브로드캐스트하는 것은 흔한 일입니다. 물론 이는 [defining custom events for Eloquent model state changes](/docs/10.x/eloquent#events)하고 해당 이벤트에 `ShouldBroadcast` 인터페이스를 표시하여 쉽게 구현할 수 있습니다.

<!-- However, if you are not using these events for any other purposes in your application, it can be cumbersome to create event classes for the sole purpose of broadcasting them. To remedy this, Laravel allows you to indicate that an Eloquent model should automatically broadcast its state changes. -->
하지만 애플리케이션에서 이러한 이벤트를 다른 용도로 사용하지 않는다면, 오직 브로드캐스트만을 위해 이벤트 클래스를 만드는 일은 번거로울 수 있습니다. 이를 해결하기 위해 Laravel은 Eloquent 모델이 자신의 상태 변경을 자동으로 브로드캐스트하도록 지정할 수 있게 해 줍니다.

<!-- To get started, your Eloquent model should use the `Illuminate\Database\Eloquent\BroadcastsEvents` trait. In addition, the model should define a `broadcastOn` method, which will return an array of channels that the model's events should broadcast on: -->
시작하려면 Eloquent 모델에서 `Illuminate\Database\Eloquent\BroadcastsEvents` 트레이트를 사용해야 합니다. 또한 모델은 모델의 이벤트가 브로드캐스트되어야 할 채널 배열을 반환하는 `broadcastOn` 메서드를 정의해야 합니다.

```php
<?php

namespace App\Models;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Database\Eloquent\BroadcastsEvents;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Post extends Model
{
    use BroadcastsEvents, HasFactory;

    /**
     * Get the user that the post belongs to.
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Get the channels that model events should broadcast on.
     *
     * @return array<int, \Illuminate\Broadcasting\Channel|\Illuminate\Database\Eloquent\Model>
     */
    public function broadcastOn(string $event): array
    {
        return [$this, $this->user];
    }
}
```

<!-- Once your model includes this trait and defines its broadcast channels, it will begin automatically broadcasting events when a model instance is created, updated, deleted, trashed, or restored. -->
이렇게 트레이트를 추가하고 브로드캐스트 채널을 정의하면, 해당 모델 인스턴스가 생성, 수정, 삭제, 휴지통에 보내짐(trashed), 복원(restored)될 때마다 자동으로 이벤트가 브로드캐스트됩니다.

<!-- In addition, you may have noticed that the `broadcastOn` method receives a string `$event` argument. This argument contains the type of event that has occurred on the model and will have a value of `created`, `updated`, `deleted`, `trashed`, or `restored`. By inspecting the value of this variable, you may determine which channels (if any) the model should broadcast to for a particular event: -->
또한, `broadcastOn` 메서드가 `$event`라는 문자열 인수를 받는 것도 주목하세요. 이 값에는 해당 모델에서 발생한 이벤트 유형이 담겨 있으며, 값은 `created`, `updated`, `deleted`, `trashed`, `restored` 중 하나가 됩니다. 이 변수를 통해 각 이벤트 별로 어떤 채널에 브로드캐스트할지 세부적으로 지정할 수 있습니다.

```php
/**
 * Get the channels that model events should broadcast on.
 *
 * @return array<string, array<int, \Illuminate\Broadcasting\Channel|\Illuminate\Database\Eloquent\Model>>
 */
public function broadcastOn(string $event): array
{
    return match ($event) {
        'deleted' => [],
        default => [$this, $this->user],
    };
}
```

<a name="customizing-model-broadcasting-event-creation"></a>

<!-- #### Customizing Model Broadcasting Event Creation -->
#### Customizing Model Broadcasting Event Creation

<!-- Occasionally, you may wish to customize how Laravel creates the underlying model broadcasting event. You may accomplish this by defining a `newBroadcastableEvent` method on your Eloquent model. This method should return an `Illuminate\Database\Eloquent\BroadcastableModelEventOccurred` instance: -->
때때로 Laravel이 내부 모델 브로드캐스팅 이벤트를 생성하는 방식을 커스터마이징하고 싶을 수 있습니다. Eloquent 모델에 `newBroadcastableEvent` 메서드를 정의하면 이를 구현할 수 있습니다. 이 메서드는 `Illuminate\Database\Eloquent\BroadcastableModelEventOccurred` 인스턴스를 반환해야 합니다.

```php
use Illuminate\Database\Eloquent\BroadcastableModelEventOccurred;

/**
 * Create a new broadcastable model event for the model.
 */
protected function newBroadcastableEvent(string $event): BroadcastableModelEventOccurred
{
    return (new BroadcastableModelEventOccurred(
        $this, $event
    ))->dontBroadcastToCurrentUser();
}
```

<a name="model-broadcasting-conventions"></a>

<!-- ### Model Broadcasting Conventions -->
### Model Broadcasting Conventions

<a name="model-broadcasting-channel-conventions"></a>

<!-- #### Channel Conventions -->
#### Channel Conventions

<!-- As you may have noticed, the `broadcastOn` method in the model example above did not return `Channel` instances. Instead, Eloquent models were returned directly. If an Eloquent model instance is returned by your model's `broadcastOn` method (or is contained in an array returned by the method), Laravel will automatically instantiate a private channel instance for the model using the model's class name and primary key identifier as the channel name. -->
위 모델 예시에서 `broadcastOn` 메서드가 `Channel` 인스턴스를 반환하지 않았다는 점을 보았을 것입니다. 대신 Eloquent 모델이 직접 반환되었습니다. 모델의 `broadcastOn` 메서드가 Eloquent 모델 인스턴스를 반환하거나, 메서드가 반환한 배열에 Eloquent 모델 인스턴스가 포함되어 있다면, Laravel은 모델의 클래스명과 기본 키 식별자를 채널 이름으로 사용하여 해당 모델에 대한 비공개 채널 인스턴스를 자동으로 생성합니다.

<!-- So, an `App\Models\User` model with an `id` of `1` would be converted into an `Illuminate\Broadcasting\PrivateChannel` instance with a name of `App.Models.User.1`. Of course, in addition to returning Eloquent model instances from your model's `broadcastOn` method, you may return complete `Channel` instances in order to have full control over the model's channel names: -->
따라서 `id`가 `1`인 `App\Models\User` 모델은 이름이 `App.Models.User.1`인 `Illuminate\Broadcasting\PrivateChannel` 인스턴스로 변환됩니다. 물론 모델의 `broadcastOn` 메서드에서 Eloquent 모델 인스턴스를 반환하는 것 외에도, 모델의 채널 이름을 완전히 제어하기 위해 완전한 `Channel` 인스턴스를 반환할 수도 있습니다.

```php
use Illuminate\Broadcasting\PrivateChannel;

/**
 * Get the channels that model events should broadcast on.
 *
 * @return array<int, \Illuminate\Broadcasting\Channel>
 */
public function broadcastOn(string $event): array
{
    return [
        new PrivateChannel('user.'.$this->id)
    ];
}
```

<!-- If you plan to explicitly return a channel instance from your model's `broadcastOn` method, you may pass an Eloquent model instance to the channel's constructor. When doing so, Laravel will use the model channel conventions discussed above to convert the Eloquent model into a channel name string: -->
모델의 `broadcastOn` 메서드에서 채널 인스턴스를 명시적으로 반환하려는 경우, 채널 생성자에 Eloquent 모델 인스턴스를 전달할 수 있습니다. 이렇게 하면 Laravel은 앞에서 설명한 모델 채널 규칙을 사용하여 Eloquent 모델을 채널 이름 문자열로 변환합니다.

```php
return [new Channel($this->user)];
```

<!-- If you need to determine the channel name of a model, you may call the `broadcastChannel` method on any model instance. For example, this method returns the string `App.Models.User.1` for an `App\Models\User` model with an `id` of `1`: -->
모델의 채널 이름을 확인해야 하는 경우, 어떤 모델 인스턴스에서든 `broadcastChannel` 메서드를 호출할 수 있습니다. 예를 들어, 이 메서드는 `id`가 `1`인 `App\Models\User` 모델에 대해 문자열 `App.Models.User.1`을 반환합니다.

```php
$user->broadcastChannel()
```

<a name="model-broadcasting-event-conventions"></a>

<!-- #### Event Conventions -->
#### Event Conventions

<!-- Since model broadcast events are not associated with an "actual" event within your application's `App\Events` directory, they are assigned a name and a payload based on conventions. Laravel's convention is to broadcast the event using the class name of the model (not including the namespace) and the name of the model event that triggered the broadcast. -->
모델 브로드캐스트 이벤트는 애플리케이션의 `App\Events` 디렉터리에 있는 "실제" 이벤트와 연결되지 않으므로, 규칙에 따라 이름과 페이로드가 지정됩니다. Laravel의 규칙은 모델의 클래스 이름(네임스페이스 제외)과 브로드캐스트를 트리거한 모델 이벤트 이름을 사용하여 이벤트를 브로드캐스트하는 것입니다.

<!-- So, for example, an update to the `App\Models\Post` model would broadcast an event to your client-side application as `PostUpdated` with the following payload: -->
예를 들어 `App\Models\Post` 모델이 업데이트되면, 다음 페이로드와 함께 `PostUpdated`라는 이벤트가 클라이언트 측 애플리케이션으로 브로드캐스트됩니다.

```json
{
    "model": {
        "id": 1,
        "title": "My first post"
        ...
    },
    ...
    "socket": "someSocketId",
}
```

<!-- The deletion of the `App\Models\User` model would broadcast an event named `UserDeleted`. -->
`App\Models\User` 모델이 삭제되면 `UserDeleted`라는 이름의 이벤트가 브로드캐스트됩니다.

<!-- If you would like, you may define a custom broadcast name and payload by adding a `broadcastAs` and `broadcastWith` method to your model. These methods receive the name of the model event / operation that is occurring, allowing you to customize the event's name and payload for each model operation. If `null` is returned from the `broadcastAs` method, Laravel will use the model broadcasting event name conventions discussed above when broadcasting the event: -->
원한다면 모델에 `broadcastAs` 및 `broadcastWith` 메서드를 추가하여 사용자 정의 브로드캐스트 이름과 페이로드를 정의할 수 있습니다. 이 메서드들은 현재 발생 중인 모델 이벤트 / 작업의 이름을 전달받으므로, 각 모델 작업에 맞게 이벤트 이름과 페이로드를 사용자 정의할 수 있습니다. `broadcastAs` 메서드가 `null`을 반환하면, Laravel은 이벤트를 브로드캐스트할 때 앞에서 설명한 모델 브로드캐스팅 이벤트 이름 규칙을 사용합니다.

```php
/**
 * The model event's broadcast name.
 */
public function broadcastAs(string $event): string|null
{
    return match ($event) {
        'created' => 'post.created',
        default => null,
    };
}

/**
 * Get the data to broadcast for the model.
 *
 * @return array<string, mixed>
 */
public function broadcastWith(string $event): array
{
    return match ($event) {
        'created' => ['title' => $this->title],
        default => ['model' => $this],
    };
}
```

<a name="listening-for-model-broadcasts"></a>

<!-- ### Listening for Model Broadcasts -->
### Listening for Model Broadcasts

<!-- Once you have added the `BroadcastsEvents` trait to your model and defined your model's `broadcastOn` method, you are ready to start listening for broadcasted model events within your client-side application. Before getting started, you may wish to consult the complete documentation on [listening for events](#listening-for-events). -->
모델에 `BroadcastsEvents` 트레이트를 추가하고 모델의 `broadcastOn` 메서드를 정의했다면, 이제 클라이언트 측 애플리케이션에서 브로드캐스트된 모델 이벤트를 수신할 준비가 된 것입니다. 시작하기 전에 [listening for events](#listening-for-events)에 대한 전체 문서를 참고하면 좋습니다.

<!-- First, use the `private` method to retrieve an instance of a channel, then call the `listen` method to listen for a specified event. Typically, the channel name given to the `private` method should correspond to Laravel's [model broadcasting conventions](#model-broadcasting-conventions). -->
먼저 `private` 메서드를 사용해 채널 인스턴스를 가져온 다음, `listen` 메서드를 호출하여 지정한 이벤트를 수신합니다. 일반적으로 `private` 메서드에 전달하는 채널 이름은 Laravel의 [model broadcasting conventions](#model-broadcasting-conventions)을 따라야 합니다.

<!-- Once you have obtained a channel instance, you may use the `listen` method to listen for a particular event. Since model broadcast events are not associated with an "actual" event within your application's `App\Events` directory, the [event name](#model-broadcasting-event-conventions) must be prefixed with a `.` to indicate it does not belong to a particular namespace. Each model broadcast event has a `model` property which contains all of the broadcastable properties of the model: -->
채널 인스턴스를 얻은 뒤에는 `listen` 메서드를 사용해 특정 이벤트를 수신할 수 있습니다. 모델 브로드캐스트 이벤트는 애플리케이션의 `App\Events` 디렉터리에 있는 "실제" 이벤트와 연결되지 않으므로, 특정 네임스페이스에 속하지 않음을 나타내기 위해 [event name](#model-broadcasting-event-conventions) 앞에 `.`를 붙여야 합니다. 각 모델 브로드캐스트 이벤트에는 모델에서 브로드캐스트 가능한 모든 속성을 담고 있는 `model` 속성이 있습니다.

```js
Echo.private(`App.Models.User.${this.user.id}`)
    .listen('.PostUpdated', (e) => {
        console.log(e.model);
    });
```

<a name="client-events"></a>

<!-- ## Client Events -->
## Client Events

> [!NOTE]
> [Pusher Channels](https://pusher.com/channels)를 사용할 경우, [application dashboard](https://dashboard.pusher.com/)에서 "App Settings" 섹션의 "Client Events" 옵션을 반드시 활성화해야 클라이언트 이벤트를 전송할 수 있습니다.

<!-- Sometimes you may wish to broadcast an event to other connected clients without hitting your Laravel application at all. This can be particularly useful for things like "typing" notifications, where you want to alert users of your application that another user is typing a message on a given screen. -->
때로는 Laravel 애플리케이션을 전혀 거치지 않고 연결된 다른 클라이언트에 이벤트를 브로드캐스트하고 싶을 수 있습니다. 예를 들어 특정 화면에서 다른 사용자가 메시지를 입력하고 있음을 애플리케이션 사용자에게 알리는 "입력 중" 알림 같은 기능에 특히 유용합니다.

<!-- To broadcast client events, you may use Echo's `whisper` method: -->
클라이언트 이벤트를 브로드캐스트하려면 Echo의 `whisper` 메서드를 사용할 수 있습니다.

```js
Echo.private(`chat.${roomId}`)
    .whisper('typing', {
        name: this.user.name
    });
```

<!-- To listen for client events, you may use the `listenForWhisper` method: -->
클라이언트 이벤트를 수신하려면 `listenForWhisper` 메서드를 사용하면 됩니다.

```js
Echo.private(`chat.${roomId}`)
    .listenForWhisper('typing', (e) => {
        console.log(e.name);
    });
```

<a name="notifications"></a>

<!-- ## Notifications -->
## Notifications

<!-- By pairing event broadcasting with [notifications](/docs/10.x/notifications), your JavaScript application may receive new notifications as they occur without needing to refresh the page. Before getting started, be sure to read over the documentation on using [the broadcast notification channel](/docs/10.x/notifications#broadcast-notifications). -->
이벤트 브로드캐스팅을 [notifications](/docs/10.x/notifications)과 함께 사용하면, 자바스크립트 애플리케이션에서도 새 알림이 실시간으로 도착할 때마다 페이지를 새로고침할 필요 없이 즉시 수신할 수 있습니다. 먼저, [the broadcast notification channel](/docs/10.x/notifications#broadcast-notifications)에 대한 문서를 꼭 읽어보시기 바랍니다.

<!-- Once you have configured a notification to use the broadcast channel, you may listen for the broadcast events using Echo's `notification` method. Remember, the channel name should match the class name of the entity receiving the notifications: -->
브로드캐스트 채널을 사용하도록 알림을 설정했다면, Echo의 `notification` 메서드를 사용해 브로드캐스트 이벤트를 수신할 수 있습니다. 채널 이름은 알림을 받는 엔티티의 클래스 이름과 일치해야 한다는 점을 기억하세요.

```js
Echo.private(`App.Models.User.${userId}`)
    .notification((notification) => {
        console.log(notification.type);
    });
```

<!-- In this example, all notifications sent to `App\Models\User` instances via the `broadcast` channel would be received by the callback. A channel authorization callback for the `App.Models.User.{id}` channel is included in the default `BroadcastServiceProvider` that ships with the Laravel framework. -->
이 예제에서는 `broadcast` 채널을 통해 `App\Models\User` 인스턴스에게 전송된 모든 알림을 콜백 함수에서 수신할 수 있습니다. `App.Models.User.{id}` 채널에 대해 필요한 채널 인가 콜백은 Laravel 프레임워크에서 기본적으로 제공하는 `BroadcastServiceProvider`에 포함되어 있습니다.
