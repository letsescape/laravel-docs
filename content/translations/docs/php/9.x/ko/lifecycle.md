<!-- # Request Lifecycle -->
# Request Lifecycle

- [Introduction](#introduction)
- [Lifecycle Overview](#lifecycle-overview)
    - [First Steps](#first-steps)
    - [HTTP / Console Kernels](#http-console-kernels)
    - [Service Providers](#service-providers)
    - [Routing](#routing)
    - [Finishing Up](#finishing-up)
- [Focus On Service Providers](#focus-on-service-providers)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When using any tool in the "real world", you feel more confident if you understand how that tool works. Application development is no different. When you understand how your development tools function, you feel more comfortable and confident using them. -->
"실제 환경"에서 어떤 도구를 사용할 때, 그 도구가 어떻게 동작하는지 이해하면 더 자신감을 갖게 됩니다. 애플리케이션 개발도 마찬가지입니다. 개발 도구가 어떻게 작동하는지 알면 더 편안하고 자신 있게 도구를 사용할 수 있습니다.

<!-- The goal of this document is to give you a good, high-level overview of how the Laravel framework works. By getting to know the overall framework better, everything feels less "magical" and you will be more confident building your applications. If you don't understand all of the terms right away, don't lose heart! Just try to get a basic grasp of what is going on, and your knowledge will grow as you explore other sections of the documentation. -->
이 문서의 목표는 Laravel 프레임워크가 어떻게 작동하는지에 대한 전체적인 개념을 고수준에서 이해할 수 있도록 돕는 것입니다. 프레임워크 전체를 더 잘 알게 되면 모든 것이 덜 '마법처럼' 느껴지고 애플리케이션을 구축하는 데 더 자신감이 생깁니다. 처음에 모든 용어를 완벽히 이해하지 못하더라도 낙담하지 마세요! 우선 전반적으로 어떤 일이 일어나는지 기본 개념을 파악하려고 노력하면, 문서의 다른 부분을 살펴보면서 자연스럽게 지식이 쌓일 것입니다.

<a name="lifecycle-overview"></a>
<!-- ## Lifecycle Overview -->
## Lifecycle Overview

<a name="first-steps"></a>
<!-- ### First Steps -->
### First Steps

<!-- The entry point for all requests to a Laravel application is the `public/index.php` file. All requests are directed to this file by your web server (Apache / Nginx) configuration. The `index.php` file doesn't contain much code. Rather, it is a starting point for loading the rest of the framework. -->
Laravel 애플리케이션으로 들어오는 모든 요청의 진입점은 `public/index.php` 파일입니다. 모든 요청은 웹 서버(Apache / Nginx)의 설정에 의해 이 파일로 전달됩니다. `index.php` 파일 자체에는 많은 코드가 포함되어 있지 않습니다. 대신 나머지 프레임워크를 로드하는 시작점 역할을 합니다.

<!-- The `index.php` file loads the Composer generated autoloader definition, and then retrieves an instance of the Laravel application from `bootstrap/app.php`. The first action taken by Laravel itself is to create an instance of the application / [service container](/docs/9.x/container). -->
`index.php` 파일은 Composer가 생성한 오토로더 정의를 불러오고, `bootstrap/app.php`에서 Laravel 애플리케이션 인스턴스를 가져옵니다. Laravel이 가장 먼저 하는 작업은 애플리케이션 / [service container](/docs/9.x/container) 인스턴스를 생성하는 것입니다.

<a name="http-console-kernels"></a>
<!-- ### HTTP / Console Kernels -->
### HTTP / Console Kernels

<!-- Next, the incoming request is sent to either the HTTP kernel or the console kernel, depending on the type of request that is entering the application. These two kernels serve as the central location that all requests flow through. For now, let's just focus on the HTTP kernel, which is located in `app/Http/Kernel.php`. -->
그 다음, 들어온 요청이 어떤 종류인지에 따라 HTTP 커널 또는 콘솔 커널로 전달됩니다. 이 두 커널은 모든 요청이 반드시 거쳐 가는 중앙 허브 같은 역할을 합니다. 여기서는 HTTP 커널에 집중해서 살펴보겠습니다. HTTP 커널은 `app/Http/Kernel.php` 파일에 있습니다.

<!-- The HTTP kernel extends the `Illuminate\Foundation\Http\Kernel` class, which defines an array of `bootstrappers` that will be run before the request is executed. These bootstrappers configure error handling, configure logging, [detect the application environment](/docs/9.x/configuration#environment-configuration), and perform other tasks that need to be done before the request is actually handled. Typically, these classes handle internal Laravel configuration that you do not need to worry about. -->
HTTP 커널은 `Illuminate\Foundation\Http\Kernel` 클래스를 확장하며, 이 클래스에는 요청이 실행되기 전에 동작하는 `bootstrappers` 배열이 정의되어 있습니다. 이 부트스트래퍼들은 에러 핸들링 설정, 로깅 설정, [detect the application environment](/docs/9.x/configuration#environment-configuration) 등, 요청을 실제로 처리하기 전에 필요한 여러 작업들을 수행합니다. 이러한 클래스들은 대부분 Laravel 내부 설정에 관련된 것이라, 일반적으로 개발자가 직접 신경쓸 필요는 없습니다.

<!-- The HTTP kernel also defines a list of HTTP [middleware](/docs/9.x/middleware) that all requests must pass through before being handled by the application. These middleware handle reading and writing the [HTTP session](/docs/9.x/session), determining if the application is in maintenance mode, [verifying the CSRF token](/docs/9.x/csrf), and more. We'll talk more about these soon. -->
또한 HTTP 커널에는 애플리케이션으로 들어오는 모든 요청이 반드시 통과해야 하는 HTTP [middleware](/docs/9.x/middleware) 리스트도 정의되어 있습니다. 이 미들웨어들은 [HTTP session](/docs/9.x/session)을 읽고 쓰거나, 애플리케이션이 유지보수 모드인지 확인하거나, [verifying the CSRF token](/docs/9.x/csrf)하는 등 여러 가지 역할을 맡습니다. 이 내용들은 뒤에서 더 자세히 설명합니다.

<!-- The method signature for the HTTP kernel's `handle` method is quite simple: it receives a `Request` and returns a `Response`. Think of the kernel as being a big black box that represents your entire application. Feed it HTTP requests and it will return HTTP responses. -->
HTTP 커널의 `handle` 메서드 시그니처는 매우 간단합니다: `Request` 객체를 받아 `Response` 객체를 반환합니다. 커널은 여러분의 애플리케이션 전체를 대표하는 큰 블랙박스 같은 역할을 한다고 생각하면 됩니다. HTTP 요청을 넣으면 HTTP 응답을 내보내죠.

<a name="service-providers"></a>
<!-- ### Service Providers -->
### Service Providers

<!-- One of the most important kernel bootstrapping actions is loading the [service providers](/docs/9.x/providers) for your application. Service providers are responsible for bootstrapping all of the framework's various components, such as the database, queue, validation, and routing components. All of the service providers for the application are configured in the `config/app.php` configuration file's `providers` array. -->
커널에서 부트스트래핑 작업 중 가장 중요한 일 중 하나가 바로 애플리케이션의 [service providers](/docs/9.x/providers)를 로드하는 것입니다. 서비스 프로바이더는 데이터베이스, 큐, 유효성 검증, 라우팅과 같은 프레임워크의 다양한 구성요소를 부트스트랩하는 역할을 담당합니다. 애플리케이션에 사용되는 모든 서비스 프로바이더는 `config/app.php` 설정 파일의 `providers` 배열에 등록되어 있습니다.

<!-- Laravel will iterate through this list of providers and instantiate each of them. After instantiating the providers, the `register` method will be called on all of the providers. Then, once all of the providers have been registered, the `boot` method will be called on each provider. This is so service providers may depend on every container binding being registered and available by the time their `boot` method is executed. -->
Laravel은 서비스 프로바이더 리스트를 순회하면서 각 프로바이더를 인스턴스화합니다. 프로바이더 인스턴스가 생성되면, 모든 프로바이더에 대해 `register` 메서드가 호출됩니다. 그 다음 등록이 완료된 모든 프로바이더에 대해 `boot` 메서드가 호출됩니다. 이렇게 하는 이유는 모든 컨테이너 바인딩이 등록 완료된 후에 `boot` 메서드가 실행되도록 해 서비스 프로바이더들이 서로 의존할 수 있게 하려는 것입니다.

<!-- Essentially every major feature offered by Laravel is bootstrapped and configured by a service provider. Since they bootstrap and configure so many features offered by the framework, service providers are the most important aspect of the entire Laravel bootstrap process. -->
Laravel이 제공하는 거의 모든 주요 기능은 서비스 프로바이더를 통해 부트스트랩되고 설정됩니다. 프레임워크가 제공하는 수많은 기능을 부트스트랩하고 구성하기 때문에, 서비스 프로바이더는 전체 Laravel 부트스트랩 과정에서 가장 중요한 부분입니다.

<a name="routing"></a>
<!-- ### Routing -->
### Routing

<!-- One of the most important service providers in your application is the `App\Providers\RouteServiceProvider`. This service provider loads the route files contained within your application's `routes` directory. Go ahead, crack open the `RouteServiceProvider` code and take a look at how it works! -->
애플리케이션에서 가장 중요한 서비스 프로바이더 중 하나가 바로 `App\Providers\RouteServiceProvider`입니다. 이 서비스 프로바이더는 애플리케이션의 `routes` 디렉터리에 있는 라우트 파일을 불러옵니다. 기회가 된다면, 직접 `RouteServiceProvider` 코드를 열어보고 내부 동작을 살펴보시기 바랍니다!

<!-- Once the application has been bootstrapped and all service providers have been registered, the `Request` will be handed off to the router for dispatching. The router will dispatch the request to a route or controller, as well as run any route specific middleware. -->
애플리케이션이 부트스트랩되고 모든 서비스 프로바이더가 등록된 후, `Request` 객체가 라우터에 전달되어 실제 요청이 어느 라우트 또는 컨트롤러로 가야 할지 분배(dispatch)됩니다. 이 과정에서는 해당 라우트에 지정된 미들웨어들도 같이 실행됩니다.

<!-- Middleware provide a convenient mechanism for filtering or examining HTTP requests entering your application. For example, Laravel includes a middleware that verifies if the user of your application is authenticated. If the user is not authenticated, the middleware will redirect the user to the login screen. However, if the user is authenticated, the middleware will allow the request to proceed further into the application. Some middleware are assigned to all routes within the application, like those defined in the `$middleware` property of your HTTP kernel, while some are only assigned to specific routes or route groups. You can learn more about middleware by reading the complete [middleware documentation](/docs/9.x/middleware). -->
미들웨어는 애플리케이션에 들어오는 HTTP 요청을 필터링하거나 검사하는 데 매우 편리한 수단을 제공합니다. 예를 들어, Laravel에는 애플리케이션 사용자가 인증되어 있는지 확인하는 미들웨어가 포함되어 있습니다. 사용자가 인증되지 않은 경우, 이 미들웨어는 로그인 화면으로 리다이렉트합니다. 반면 인증된 사용자라면, 요청이 애플리케이션 내부로 계속 전달됩니다. 미들웨어는 애플리케이션의 모든 라우트에 공통으로 적용될 수도 있고(HTTP 커널의 `$middleware` 속성에 정의된 것처럼), 특정 라우트나 라우트 그룹에만 개별적으로 적용할 수도 있습니다. 미들웨어에 대한 자세한 내용은 [middleware documentation](/docs/9.x/middleware)를 참고하세요.

<!-- If the request passes through all of the matched route's assigned middleware, the route or controller method will be executed and the response returned by the route or controller method will be sent back through the route's chain of middleware. -->
요청이 매칭된 라우트에 할당된 모든 미들웨어를 통과하면, 라우트 또는 컨트롤러 메서드가 실행되고, 이 메서드가 반환하는 응답은 다시 라우트의 미들웨어 체인을 거쳐 전송됩니다.

<a name="finishing-up"></a>
<!-- ### Finishing Up -->
### Finishing Up

<!-- Once the route or controller method returns a response, the response will travel back outward through the route's middleware, giving the application a chance to modify or examine the outgoing response. -->
라우트 또는 컨트롤러 메서드가 응답을 반환하면, 응답은 라우트의 미들웨어를 거슬러 다시 전달됩니다. 이를 통해 애플리케이션이 나가는 응답을 수정하거나 검사할 기회를 가집니다.

<!-- Finally, once the response travels back through the middleware, the HTTP kernel's `handle` method returns the response object and the `index.php` file calls the `send` method on the returned response. The `send` method sends the response content to the user's web browser. We've finished our journey through the entire Laravel request lifecycle! -->
마지막으로, 응답이 미들웨어를 모두 통과하면 HTTP 커널의 `handle` 메서드가 응답 객체를 반환하고, `index.php` 파일이 반환된 응답 객체의 `send` 메서드를 호출합니다. 이 `send` 메서드는 응답 내용을 사용자의 웹 브라우저로 전송합니다. 이제 Laravel 요청 라이프사이클의 전체 여정을 모두 마쳤습니다!

<a name="focus-on-service-providers"></a>
<!-- ## Focus On Service Providers -->
## Focus On Service Providers

<!-- Service providers are truly the key to bootstrapping a Laravel application. The application instance is created, the service providers are registered, and the request is handed to the bootstrapped application. It's really that simple! -->
서비스 프로바이더는 Laravel 애플리케이션을 부트스트랩하는 데 있어서 핵심적인 역할을 합니다. 애플리케이션 인스턴스가 생성되고, 서비스 프로바이더들이 등록된 뒤, 요청이 준비된 애플리케이션에 전달되는 구조입니다. 정말 단순하게 설명하면 이렇습니다!

<!-- Having a firm grasp of how a Laravel application is built and bootstrapped via service providers is very valuable. Your application's default service providers are stored in the `app/Providers` directory. -->
Laravel 애플리케이션이 서비스 프로바이더를 통해 어떻게 구성되고 부트스트랩되는지 확실히 이해하는 것은 큰 도움이 됩니다. 애플리케이션의 기본 서비스 프로바이더들은 `app/Providers` 디렉터리에 저장되어 있습니다.

<!-- By default, the `AppServiceProvider` is fairly empty. This provider is a great place to add your application's own bootstrapping and service container bindings. For large applications, you may wish to create several service providers, each with more granular bootstrapping for specific services used by your application. -->
기본적으로 `AppServiceProvider`는 꽤 비어 있는 상태입니다. 이 프로바이더는 여러분 애플리케이션만의 부트스트랩 작업과 서비스 컨테이너 바인딩을 추가하기에 좋은 장소입니다. 대규모 애플리케이션의 경우, 특정 서비스별로 더 세분화된 부트스트랩 작업을 처리하는 여러 서비스 프로바이더를 만드는 것이 좋습니다.