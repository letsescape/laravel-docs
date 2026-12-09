<!-- # Package Development -->
# Package Development

<!--
- [Introduction](#introduction)
- [Creating a package](#creating-a-package)
- [Service providers](#service-providers)
- [Installing a package](#installing-a-package)
    - [Adding the crate](#adding-the-crate)
    - [Enabling package features](#enabling-package-features)
    - [Registering the provider](#registering-the-provider)
- [Configuration](#configuration)
- [Services](#services)
- [Routes](#routes)
- [Middleware](#middleware)
- [Views](#views)
- [Assets](#assets)
    - [Building assets with Vite](#building-assets-with-vite)
- [Migrations](#migrations)
- [Commands](#commands)
- [Errors](#errors)
- [Logging](#logging)
- [Head metadata](#head-metadata)
- [Checks at boot](#checks-at-boot)
- [Testing packages](#testing-packages)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Creating a package](#creating-a-package)
- [Service providers](#service-providers)
- [Installing a package](#installing-a-package)
    - [Adding the crate](#adding-the-crate)
    - [Enabling package features](#enabling-package-features)
    - [Registering the provider](#registering-the-provider)
- [Configuration](#configuration)
- [Services](#services)
- [Routes](#routes)
- [Middleware](#middleware)
- [Views](#views)
- [Assets](#assets)
    - [Building assets with Vite](#building-assets-with-vite)
- [Migrations](#migrations)
- [Commands](#commands)
- [Errors](#errors)
- [Logging](#logging)
- [Head metadata](#head-metadata)
- [Checks at boot](#checks-at-boot)
- [Testing packages](#testing-packages)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Packages are the main way to add features to Laravel. A package might be a client for a payment provider, or a complete admin panel with its own routes, views, and tables. -->
패키지는 Laravel에 기능을 추가하는 주요 수단입니다. 패키지는 결제 서비스 제공업체용 클라이언트일 수도 있고, 자체 라우트, 뷰, 테이블을 갖춘 완전한 관리 패널일 수도 있습니다.

<!-- Many crates, such as `reqwest` and `chrono`, work in any Rust program, and you add them to `Cargo.toml` as usual. This page covers the other kind: crates built for Laravel, which add configuration, services, routes, and views to an application. Such a package is an ordinary library crate that depends on Laravel and plugs into an application through a [service provider](providers.md). Any application can install it by adding the crate and registering your provider. -->
`reqwest`와 `chrono` 같은 많은 크레이트는 모든 Rust 프로그램에서 작동하며, 평소처럼 `Cargo.toml`에 추가하면 됩니다. 이 페이지에서는 다른 종류의 크레이트, 즉 애플리케이션에 설정, 서비스, 라우트, 뷰를 추가하는 Laravel용 크레이트를 다룹니다. 이러한 패키지는 Laravel에 의존하고 [service provider](providers.md)를 통해 애플리케이션에 연결되는 일반적인 라이브러리 크레이트입니다. 어떤 애플리케이션이든 크레이트를 추가하고 패키지의 프로바이더를 등록하면 설치할 수 있습니다.

<!-- The examples on this page build `example-package`, a package that serves inspiring quotes. It adds configuration, a service, routes, middleware, a view, and a stylesheet to the applications that install it. -->
이 페이지의 예제에서는 영감을 주는 명언을 제공하는 패키지인 `example-package`를 만듭니다. 이 패키지는 설치된 애플리케이션에 설정, 서비스, 라우트, 미들웨어, 뷰, 스타일시트를 추가합니다.

<a name="creating-a-package"></a>
<!-- ## Creating a package -->
## Creating a package

<!-- Create a library crate with `cargo new --lib`, then add Laravel to its dependencies with the default features turned off: -->
`cargo new --lib`로 라이브러리 크레이트를 만든 다음, 기본 기능을 끈 상태로 Laravel을 의존성에 추가합니다:

```toml
[dependencies]
laravel-rust = { path = "../rust-framework", default-features = false }
```

<!-- Cargo combines the features that every crate turns on, so a package that keeps the defaults turns on Inertia and MiniJinja in every application that installs it. Enable `inertia` only if your package uses `laravel::inertia`, and `minijinja` only if it uses the MiniJinja engine directly. A package with [migrations](#migrations) needs the `database` feature. For now, packages depend on the framework by path. -->
Cargo는 각 크레이트가 활성화하는 기능을 통합하므로, 기본값을 유지하는 패키지는 해당 패키지를 설치하는 모든 애플리케이션에서 Inertia와 MiniJinja를 활성화합니다. 패키지가 `laravel::inertia`를 사용하는 경우에만 `inertia`를 활성화하고, MiniJinja 엔진을 직접 사용하는 경우에만 `minijinja`를 활성화하세요. [migrations](#migrations)가 있는 패키지에는 `database` 기능이 필요합니다. 현재 패키지는 경로를 통해 프레임워크에 의존합니다.

<a name="service-providers"></a>
<!-- ## Service providers -->
## Service providers

<!-- Everything your package adds to an application goes through its service provider, a struct that implements `ServiceProvider`: -->
패키지가 애플리케이션에 추가하는 모든 것은 `ServiceProvider`를 구현하는 구조체인 서비스 프로바이더를 거칩니다:

```rust
use laravel::config::{Config, Env};
use laravel::container::{Container, Registrar};
use laravel::foundation::ServiceProvider;

pub struct InspireServiceProvider;

impl ServiceProvider for InspireServiceProvider {
    fn config(&self, config: &mut Config, env: &Env) {
        // Set your package's configuration...
    }

    fn register(&self, app: &mut Registrar) {
        // Register services, routes, views, commands, and more...
    }

    async fn boot(&self, app: &Container) -> laravel::Result<()> {
        // Check that the package can run...

        Ok(())
    }
}
```

<!-- Each method is optional. Most of what a package adds goes in `register`, through builders such as `app.routing()` and `app.views()`. The sections below show the builders one at a time, but your provider calls them all from one `register` method. [Service providers](providers.md) covers every builder and the order in which the methods run. -->
각 메서드는 선택 사항입니다. 패키지가 추가하는 대부분의 항목은 `app.routing()`와 `app.views()` 같은 빌더를 통해 `register`에 들어갑니다. 아래 섹션에서는 빌더를 하나씩 보여 주지만, 프로바이더는 하나의 `register` 메서드에서 이들을 모두 호출합니다. [Service providers](providers.md)에서는 모든 빌더와 메서드 실행 순서를 다룹니다.

<a name="installing-a-package"></a>
<!-- ## Installing a package -->
## Installing a package

<!-- Installing a package takes two steps: add the crate to your application, then register its service provider. -->
패키지 설치는 두 단계로 이루어집니다. 애플리케이션에 크레이트를 추가한 다음, 해당 서비스 프로바이더를 등록합니다.

<a name="adding-the-crate"></a>
<!-- ### Adding the crate -->
### Adding the crate

<!-- From your application's directory, add the package with `cargo add`: -->
애플리케이션 디렉터리에서 `cargo add`로 패키지를 추가합니다:

```shell
cargo add example-package
```

<!-- Cargo adds the package's latest version to the `[dependencies]` section of your `Cargo.toml`: -->
Cargo는 `Cargo.toml`의 `[dependencies]` 섹션에 패키지의 최신 버전을 추가합니다:

```toml
[dependencies]
example-package = "0.1.0"
```

<a name="enabling-package-features"></a>
<!-- ### Enabling package features -->
### Enabling package features

<!-- Some packages put optional parts behind Cargo features, so applications that don't use them don't compile them. For example, `example-package` might keep a PDF export of its quotes behind a `pdf` feature. The package's README lists its features. Turn on the ones you need with `--features`: -->
일부 패키지는 선택적 구성 요소를 Cargo 기능으로 제공하므로, 이를 사용하지 않는 애플리케이션에서는 해당 구성 요소를 컴파일하지 않습니다. 예를 들어, `example-package`는 인용문을 PDF로 내보내는 기능을 `pdf` 기능으로 제공할 수 있습니다. 패키지의 README에 기능 목록이 나와 있습니다. `--features`로 필요한 기능을 활성화합니다:

```shell
cargo add example-package --features pdf
```

<!-- To change the features later, edit the dependency in `Cargo.toml`: -->
나중에 기능을 변경하려면 `Cargo.toml`에서 의존성을 수정합니다:

```toml
example-package = { version = "0.1.0", features = ["pdf"] }
```

<!-- You don't need to turn on Laravel features for a package. The package turns on the framework features it uses, and Cargo combines them with your application's. -->
패키지를 위해 Laravel 기능을 활성화할 필요는 없습니다. 패키지가 사용하는 프레임워크 기능을 자체적으로 활성화하며, Cargo는 이를 애플리케이션의 기능과 결합합니다.

<a name="registering-the-provider"></a>
<!-- ### Registering the provider -->
### Registering the provider

<!-- Register the package's provider in `src/app.rs` with `with_providers`: -->
`src/app.rs`에서 `with_providers`로 패키지의 프로바이더를 등록합니다:

```rust
use laravel::Application;

Application::configure()
    .with_providers(|providers| {
        providers.add(example_package::InspireServiceProvider);
    })
```

<!-- Your application's own callbacks, such as `with_config` and `with_middleware`, run after every provider, so the application can change anything a package sets up. -->
`with_config` 및 `with_middleware` 같은 애플리케이션 자체 콜백은 모든 프로바이더가 실행된 후에 실행되므로, 애플리케이션은 패키지가 설정한 모든 것을 변경할 수 있습니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Most packages have settings that each application chooses, such as an API key or whether a feature is on. Give your package a [config section](configuration.md#your-own-config-sections) of its own, derived the same way an application derives one: -->
대부분의 패키지에는 API 키나 기능 활성화 여부처럼 각 애플리케이션에서 선택하는 설정이 있습니다. 애플리케이션에서 파생하는 것과 같은 방식으로 패키지 전용 [config section](configuration.md#your-own-config-sections)을 파생하세요:

```rust
use laravel::config::Section;

#[derive(Debug, Clone, Section)]
pub struct InspireConfig {
    #[env("INSPIRE_HEADER", default = true)]
    pub header: bool,
    #[env("INSPIRE_QUOTES", separator = "|")]
    pub quotes: Vec<String>,
}
```

<!-- In your provider's `config` method, `config.discover` sets every section your crate derives from the environment: -->
프로바이더의 `config` 메서드에서 `config.discover`은 환경을 바탕으로 크레이트에서 파생한 모든 섹션을 설정합니다:

```rust
fn config(&self, config: &mut Config, env: &Env) {
    config.discover(env!("CARGO_CRATE_NAME"), env);
}
```

<!-- The application's configuration runs afterwards, so it may change one of your settings and keep your defaults for the rest. `section_mut` needs your section to implement `Clone`: -->
애플리케이션의 구성은 그 이후에 실행되므로, 설정 하나를 변경하고 나머지는 패키지의 기본값을 유지할 수 있습니다. `section_mut`을 사용하려면 섹션이 `Clone`을 구현해야 합니다:

```rust
Application::configure()
    .with_config(|config, _| {
        config.section_mut::<InspireConfig>().header = false;
    })
```

<a name="services"></a>
<!-- ## Services -->
## Services

<!-- Register your package's [services](container.md) in `register`. The example package has a `Quotes` service, which holds the quotes to choose from: -->
패키지의 [services](container.md)을 `register`에 등록하세요. 예제 패키지에는 선택할 명언을 보관하는 `Quotes` 서비스가 있습니다:

```rust
use laravel::container::Registrar;

#[derive(Clone)]
pub struct Quotes {
    quotes: Vec<String>,
}

impl Quotes {
    pub fn new(quotes: Vec<String>) -> Self {
        Self { quotes }
    }

    pub fn all(&self) -> &[String] {
        &self.quotes
    }
}

fn register(&self, app: &mut Registrar) {
    app.singleton(async |app| {
        let config = app.config().section::<InspireConfig>();

        Ok(Quotes::new(config.quotes.clone()))
    });
}
```

<!-- A singleton's factory runs the first time something resolves the service, so it sees the final configuration, including the application's changes. -->
싱글턴의 팩토리는 무언가가 해당 서비스를 처음으로 해결할 때 실행되므로, 애플리케이션의 변경 사항을 포함한 최종 구성을 참조합니다.

<!-- You may also write the factory as a [service function](container.md#service-functions). `app.discover` registers all of your crate's service functions at once, along with its command functions, listeners, and scheduled tasks: -->
팩토리를 [service function](container.md#service-functions)으로 작성할 수도 있습니다. `app.discover`은 크레이트의 모든 서비스 함수를 명령 함수, 리스너, 예약된 작업과 함께 한 번에 등록합니다:

```rust
use laravel::config::Section;
use laravel::container::singleton;

#[singleton]
async fn quotes(config: Section<InspireConfig>) -> laravel::Result<Quotes> {
    Ok(Quotes::new(config.quotes.clone()))
}

fn register(&self, app: &mut Registrar) {
    app.discover(env!("CARGO_CRATE_NAME"));
}
```

<!-- Applications may then take your service as an `Inject<Quotes>` argument, or replace it with their own in `with_services`. -->
그러면 애플리케이션은 서비스를 `Inject<Quotes>` 인자로 받거나, `with_services`에서 자체 서비스로 교체할 수 있습니다.

<a name="routes"></a>
<!-- ## Routes -->
## Routes

<!-- Add routes to the `web` or `api` group through `app.routing()`: -->
`app.routing()`를 통해 `web` 또는 `api` 그룹에 라우트를 추가하세요:

```rust
use laravel::container::{Inject, Registrar};

fn register(&self, app: &mut Registrar) {
    app.routing().web(|route| {
        route.get("/inspire", inspire);
    });
}

/// `GET /inspire`: every quote, one per line.
pub async fn inspire(quotes: Inject<Quotes>) -> String {
    quotes.all().join("\n")
}
```

<!-- Make your handlers public. [Routes are identified by their handlers](routing.md#routes-are-identified-by-their-handlers), so applications link to your routes through them, as in `laravel::url::route(example_package::inspire, ())`. -->
핸들러를 공개하세요. [Routes are identified by their handlers](routing.md#routes-are-identified-by-their-handlers)이므로 애플리케이션은 `laravel::url::route(example_package::inspire, ())`처럼 핸들러를 통해 라우트에 연결합니다.

<a name="middleware"></a>
<!-- ## Middleware -->
## Middleware

<!-- Add [middleware](middleware.md) through `app.middleware()`. Configuration is already final in `register`, so you may add a middleware only when its setting is on, instead of checking the setting on every request: -->
`app.middleware()`을 통해 [middleware](middleware.md)을 추가하세요. `register`에서는 설정이 이미 확정되어 있으므로, 요청마다 설정을 확인하는 대신 해당 설정이 켜져 있을 때만 미들웨어를 추가할 수 있습니다:

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    if app.config().section::<InspireConfig>().header {
        app.middleware().web(|web| {
            web.append(AddInspiration);
        });
    }
}
```

<!-- Here, `AddInspiration` is the package's middleware, which adds a quote to each response's headers. The application's `with_middleware` runs afterwards, so it may remove yours with `web.remove::<AddInspiration>()`. -->
여기서 `AddInspiration`은 각 응답의 헤더에 명언을 추가하는 패키지의 미들웨어입니다. 애플리케이션의 `with_middleware`은 그 이후에 실행되므로 `web.remove::<AddInspiration>()`를 사용해 패키지의 미들웨어를 제거할 수 있습니다.

<a name="views"></a>
<!-- ## Views -->
## Views

<!-- A deployed application is one binary, without your package's source files, so a package embeds its files in the binary with `laravel::embed!`. The macro takes a directory relative to your package's `Cargo.toml`. To ship [views](views.md), embed them and register them under a namespace through `app.views()`: -->
배포된 애플리케이션은 패키지의 소스 파일이 없는 단일 바이너리이므로, 패키지는 `laravel::embed!`을 사용해 파일을 바이너리에 포함합니다. 이 매크로는 패키지의 `Cargo.toml`을 기준으로 한 상대 경로의 디렉터리를 받습니다. [views](views.md)를 배포하려면 이를 포함하고 `app.views()`을 통해 네임스페이스 아래에 등록하세요:

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    app.views().namespace("inspire", laravel::embed!("resources/views"));
}
```

<!-- Your views then take the namespace in their names, as in `view("inspire::quote", data! { quote })`. An application may override one of your views by placing its own file in `resources/views/vendor/inspire`, such as `resources/views/vendor/inspire/quote.html`. -->
그러면 뷰 이름에 `view("inspire::quote", data! { quote })`처럼 네임스페이스가 포함됩니다. 애플리케이션은 `resources/views/vendor/inspire/quote.html`처럼 자체 파일을 `resources/views/vendor/inspire`에 배치하여 패키지의 뷰를 재정의할 수 있습니다.

<!-- The application's engine renders your `.html` views, so your package doesn't need the `minijinja` feature. Your tests do, so enable it in your dev-dependencies: -->
애플리케이션의 엔진이 패키지의 `.html` 뷰를 렌더링하므로 패키지에는 `minijinja` 기능이 필요하지 않습니다. 테스트에는 필요하므로 dev-dependencies에서 활성화하세요:

```toml
[dev-dependencies]
laravel-rust = { path = "../rust-framework", default-features = false, features = ["minijinja"] }
```

<!-- In debug mode, Laravel reads embedded files from your package's directory instead of the binary, so edits to your views show up without a rebuild. A new file still needs one. -->
디버그 모드에서 Laravel은 포함된 파일을 바이너리 대신 패키지 디렉터리에서 읽으므로, 뷰 수정 사항이 다시 빌드하지 않아도 반영됩니다. 새 파일은 여전히 다시 빌드해야 합니다.

<a name="assets"></a>
<!-- ## Assets -->
## Assets

<!-- A package embeds its stylesheets, scripts, and images the same way, and Laravel serves them at `/vendor/<namespace>/<path>`. Register them through `app.routing()`: -->
패키지는 스타일시트, 스크립트, 이미지도 같은 방식으로 포함하며, Laravel은 이를 `/vendor/<namespace>/<path>`에서 제공합니다. `app.routing()`을 통해 등록하세요:

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    app.routing().assets("inspire", laravel::embed!("public"));
}
```

<!-- Link to an asset with [`vendor_asset`](urls.md#package-assets), in Rust or in a view: -->
Rust 코드나 뷰에서 [`vendor_asset`](urls.md#package-assets)를 사용하여 에셋에 연결하세요:

```html
<link rel="stylesheet" href="{{ vendor_asset("inspire", "inspire.css") }}">
```

<!-- The URL includes a hash of the file, as in `/vendor/inspire/inspire.css?id=34b6aba9…`, so browsers may cache it and still pick up each new version. An application may replace one of your assets by placing its own file in `public/vendor/inspire`. -->
URL에는 `/vendor/inspire/inspire.css?id=34b6aba9…`처럼 파일의 해시가 포함되므로, 브라우저가 파일을 캐시하면서도 새 버전이 나올 때마다 가져올 수 있습니다. 애플리케이션은 `public/vendor/inspire`에 자체 파일을 배치하여 패키지의 에셋을 대체할 수 있습니다.

<a name="building-assets-with-vite"></a>
<!-- ### Building assets with Vite -->
### Building assets with Vite

<!-- A package may build its JavaScript and CSS with its own Vite setup. Build them before you publish, include the built files in the crate, and embed them like any other assets. Applications that use your package don't need Node or Vite. -->
패키지는 자체 Vite 설정으로 JavaScript와 CSS를 빌드할 수 있습니다. 게시하기 전에 빌드하고, 빌드된 파일을 크레이트에 포함한 다음, 다른 에셋과 마찬가지로 임베드하세요. 패키지를 사용하는 애플리케이션에는 Node나 Vite가 필요하지 않습니다.

<!-- For a single JavaScript entry point, this Vite 8 configuration builds `dist/app.js`, and `dist/style.css` if the entry imports CSS. The file names don't change between builds, so your views can link to them: -->
단일 JavaScript 진입점의 경우, 이 Vite 8 설정은 `dist/app.js`를 빌드하고, 진입점에서 CSS를 가져오면 `dist/style.css`도 빌드합니다. 빌드 간에 파일 이름이 바뀌지 않으므로 뷰에서 해당 파일에 연결할 수 있습니다:

```js
import { defineConfig } from 'vite';

export default defineConfig({
    base: '/vendor/dashboard/',
    publicDir: false,
    build: {
        outDir: 'dist',
        cssCodeSplit: false,
        rolldownOptions: {
            input: 'resources/js/app.js',
            output: {
                entryFileNames: 'app.js',
                assetFileNames: '[name][extname]',
                codeSplitting: false,
            },
        },
    },
});
```

<!-- Import your stylesheet from the entry point, as in `import '../css/app.css'`. Set `base` to the URL your package serves its files from, so references to fonts and images resolve. With code splitting off, Vite bundles dynamic imports into `app.js` too, so use one entry point. -->
`import '../css/app.css'`처럼 진입점에서 스타일시트를 가져오세요. 폰트와 이미지 참조가 올바르게 해석되도록 `base`를 패키지가 파일을 제공하는 URL로 설정하세요. 코드 분할을 끄면 Vite가 동적 가져오기도 `app.js`에 번들로 포함하므로, 진입점을 하나만 사용하세요.

<!-- Images, fonts, and workers may still be separate files, so embed the whole build directory. Register it in your provider, then link to the built files from your views: -->
이미지, 폰트, 워커는 여전히 별도 파일일 수 있으므로 빌드 디렉터리 전체를 임베드하세요. 프로바이더에 등록한 다음 뷰에서 빌드된 파일에 연결하세요:

```rust
fn register(&self, app: &mut Registrar) {
    app.routing().assets("dashboard", laravel::embed!("dist"));
}
```

```html
<link rel="stylesheet" href="{{ vendor_asset("dashboard", "style.css") }}">
<script type="module" src="{{ vendor_asset("dashboard", "app.js") }}"></script>
```

<a name="including-the-build-in-the-published-crate"></a>
<!-- #### Including the build in the published crate -->
#### Including the build in the published crate

<!-- `embed!` reads the built files when an application compiles your package, so your published crate must include them, even if Git ignores `dist`. List every file your crate needs in the `include` list of your `[package]` section: -->
`embed!`는 애플리케이션이 패키지를 컴파일할 때 빌드된 파일을 읽으므로, Git이 `dist`를 무시하더라도 게시된 크레이트에는 해당 파일이 포함되어야 합니다. `[package]` 섹션의 `include` 목록에 크레이트에 필요한 모든 파일을 나열하세요:

```toml
[package]
include = ["src/**", "resources/views/**", "dist/**", "Cargo.toml", "README.md", "LICENSE"]
```

<!-- Cargo doesn't run Vite for you. Build your assets before each release, then check that the package lists them: -->
Cargo는 Vite를 대신 실행해 주지 않습니다. 릴리스할 때마다 에셋을 빌드한 다음, 패키지 파일 목록에 해당 에셋이 있는지 확인하세요:

```shell
npx vite build
cargo package --list
```

<a name="migrations"></a>
<!-- ## Migrations -->
## Migrations

<!-- If your package stores data, such as a billing package's invoices, it ships [migrations](migrations.md) that create its tables. Register them in `register` with `app.migrations()`, and the application's `migrate` command runs them along with the application's own, in name order: -->
패키지가 청구 패키지의 청구서와 같은 데이터를 저장한다면, 테이블을 생성하는 [migrations](migrations.md)을 함께 제공합니다. `register`에서 `app.migrations()`을 사용해 이를 등록하면, 애플리케이션의 `migrate` 명령이 애플리케이션 자체의 마이그레이션과 함께 이름순으로 실행합니다:

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    app.migrations().add(laravel::db::migrations!("database/migrations"));
}
```

<!-- `migrations!` embeds the migrations in `database/migrations` in the binary. Like an application, your package needs a `build.rs` that tells Cargo to rebuild when you add a migration: -->
`migrations!`은 `database/migrations`에 있는 마이그레이션을 바이너리에 포함합니다. 애플리케이션과 마찬가지로, 패키지에도 마이그레이션을 추가할 때 Cargo가 다시 빌드하도록 알리는 `build.rs`이 필요합니다:

```rust
fn main() {
    println!("cargo::rerun-if-changed=database/migrations");
}
```

<a name="commands"></a>
<!-- ## Commands -->
## Commands

<!-- A package's [console commands](console.md#writing-commands) take services the same way an application's do: -->
패키지의 [console commands](console.md#writing-commands)은 애플리케이션의 경우와 같은 방식으로 서비스를 전달받습니다:

```rust
use laravel::console::{Console, command};
use laravel::container::Inject;

/// List every inspiring quote.
#[command("inspire:list")]
pub async fn list_quotes(console: &mut Console, quotes: Inject<Quotes>) {
    for quote in quotes.all() {
        console.line(quote);
    }
}
```

<!-- `app.discover(env!("CARGO_CRATE_NAME"))` registers your command functions, as the [Services](#services) section shows. Register a [command struct](console.md#command-structs) with `app.commands().add::<ListQuotes>()`. An application may replace one of your commands by registering its own command with the same name. -->
[Services](#services) 섹션에서 보여 주듯이, `app.discover(env!("CARGO_CRATE_NAME"))`은 명령 함수를 등록합니다. `app.commands().add::<ListQuotes>()`을 사용해 [command struct](console.md#command-structs)을 등록하세요. 애플리케이션은 같은 이름의 자체 명령을 등록하여 패키지의 명령 중 하나를 대체할 수 있습니다.

<a name="errors"></a>
<!-- ## Errors -->
## Errors

<!-- When a customer's card is declined, your package's error should reach the browser as a `402`, not a `500`. Give your package's expected errors their status with [`#[derive(Status)]`](errors.md#errors-with-their-own-status), so applications don't have to register each type: -->
고객의 카드가 거절되면, 패키지의 오류는 `500`이 아닌 `402`으로 브라우저에 전달되어야 합니다. 애플리케이션에서 각 타입을 등록할 필요가 없도록, [`#[derive(Status)]`](errors.md#errors-with-their-own-status)을 사용해 패키지에서 예상되는 오류에 상태를 지정하세요:

```rust
use laravel::exceptions::Status;

#[derive(Debug, thiserror::Error, Status)]
#[error("The card was declined.")]
#[status(402)]
pub struct CardDeclined;
```

<!-- For the rest of your error handling, use `app.exceptions()`, the same `Exceptions` builder that an application's `with_exceptions` receives. There, `status::<E>(..)` gives a status to an error type from another crate, and a [renderer](errors.md#rendering-errors) may render your errors. The application's `with_exceptions` runs afterwards, so its settings win for the same error type. -->
나머지 오류 처리에는 애플리케이션의 `with_exceptions`이 전달받는 것과 동일한 `Exceptions` 빌더인 `app.exceptions()`을 사용하세요. 여기서 `status::<E>(..)`은 다른 크레이트의 오류 타입에 상태를 지정하며, [renderer](errors.md#rendering-errors)은 패키지의 오류를 렌더링할 수 있습니다. 애플리케이션의 `with_exceptions`은 그 후에 실행되므로, 같은 오류 타입에는 애플리케이션의 설정이 우선 적용됩니다.

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- A package may send the application's logs to a destination of its own, such as an error tracker, by adding a `tracing` layer through `app.logging()`. Add the layer only when its setting is on: -->
패키지는 `app.logging()`을 통해 `tracing` 레이어를 추가하여 애플리케이션의 로그를 오류 추적기와 같은 자체 대상으로 보낼 수 있습니다. 해당 설정이 켜져 있을 때만 레이어를 추가하세요:

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    if app.config().section::<TelemetryConfig>().enabled {
        app.logging().layer(telemetry_layer());
    }
}
```

<!-- Here, `TelemetryConfig` is the package's config section, and `telemetry_layer` builds its layer. The layer receives every event that the application's log channels receive. See [Sending logs elsewhere](logging.md#sending-logs-elsewhere) for more. -->
여기서 `TelemetryConfig`은 패키지의 설정 섹션이며, `telemetry_layer`은 패키지의 레이어를 생성합니다. 이 레이어는 애플리케이션의 로그 채널이 수신하는 모든 이벤트를 수신합니다. 자세한 내용은 [Sending logs elsewhere](logging.md#sending-logs-elsewhere)을 참고하세요.

<a name="head-metadata"></a>
<!-- ## Head metadata -->
## Head metadata

<!-- To add tags of your own to every page, such as a theme color, merge them into the [head metadata](head.md) defaults through `app.head()`: -->
테마 색상과 같은 자체 태그를 모든 페이지에 추가하려면 `app.head()`을 통해 [head metadata](head.md) 기본값에 병합하세요:

```rust
use laravel::container::Registrar;
use laravel::head::Head;

fn register(&self, app: &mut Registrar) {
    app.head().defaults(Head::new().theme_color("#ffffff"));
}
```

<!-- The application's `with_head` runs after every package, so its settings win. -->
애플리케이션의 `with_head`는 모든 패키지가 실행된 후에 실행되므로 애플리케이션의 설정이 우선합니다.

<a name="checks-at-boot"></a>
<!-- ## Checks at boot -->
## Checks at boot

<!-- A provider's `boot` method runs when the application boots, and returning an error stops the application from starting. Use it to catch a configuration mistake at deploy time, rather than on the first request. When its header is on, the quotes package refuses to start if a quote can't be sent in a header: -->
프로바이더의 `boot` 메서드는 애플리케이션이 부팅될 때 실행되며, 오류를 반환하면 애플리케이션이 시작되지 않습니다. 이를 사용하면 첫 요청 시점이 아닌 배포 시점에 설정 오류를 발견할 수 있습니다. 헤더가 활성화되어 있을 때 인용문 패키지는 헤더로 보낼 수 없는 인용문이 있으면 시작을 거부합니다:

```rust
use laravel::container::Container;
use laravel::http::HeaderValue;

async fn boot(&self, app: &Container) -> laravel::Result<()> {
    if !app.config().section::<InspireConfig>().header {
        return Ok(());
    }

    let quotes = app.resolve::<Quotes>().await?;

    if let Some(quote) = quotes.all().iter().find(|quote| HeaderValue::from_str(quote).is_err()) {
        return Err(laravel::abort_with(500, format!("The quote `{quote}` can't be sent in a header.")));
    }

    Ok(())
}
```

<!-- The startup error names your provider, so the developer knows which package to look at. -->
시작 오류에는 프로바이더 이름이 표시되므로 개발자는 어떤 패키지를 살펴봐야 하는지 알 수 있습니다.

<a name="testing-packages"></a>
<!-- ## Testing packages -->
## Testing packages

<!-- A package's tests build a small application around the package, the same way a real application uses it: -->
패키지 테스트는 실제 애플리케이션이 패키지를 사용하는 것과 같은 방식으로 패키지를 사용하는 작은 애플리케이션을 구성합니다:

```rust
use laravel::testing::prelude::*;
use example_package::InspireServiceProvider;

fn app() -> Application {
    Application::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .with_providers(|providers| {
            providers.add(InspireServiceProvider);
        })
        .create()
}

#[laravel::test(app = app)]
async fn the_package_route_responds_with_a_quote(app: Application) {
    app.get("/inspire").await.assert_ok();
}
```

<!-- `#[laravel::test(app = app)]` builds the application with your `app` function, boots it, and runs the test in its context. `for_testing` gives the application a fixed environment, an encryption key, and an in-memory session and cache. To test your package with a setting changed, change it the way an application would, with `with_config`, or with `with_envs([("INSPIRE_HEADER", "false")])`. See [Testing](testing.md) for everything the test client can do. -->
`#[laravel::test(app = app)]`는 작성한 `app` 함수로 애플리케이션을 구성하고 부팅한 다음 해당 컨텍스트에서 테스트를 실행합니다. `for_testing`는 애플리케이션에 고정된 환경, 암호화 키, 메모리 내 세션 및 캐시를 제공합니다. 설정을 변경한 상태로 패키지를 테스트하려면 애플리케이션에서와 같은 방식으로 `with_config` 또는 `with_envs([("INSPIRE_HEADER", "false")])`를 사용해 설정을 변경하세요. 테스트 클라이언트가 제공하는 모든 기능은 [Testing](testing.md)를 참조하세요.
