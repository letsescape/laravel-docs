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
パッケージは、Laravelに機能を追加するための主な手段です。パッケージには、決済プロバイダー用のクライアントもあれば、独自のルート、ビュー、テーブルを備えた完全な管理パネルもあります。

<!-- Many crates, such as `reqwest` and `chrono`, work in any Rust program, and you add them to `Cargo.toml` as usual. This page covers the other kind: crates built for Laravel, which add configuration, services, routes, and views to an application. Such a package is an ordinary library crate that depends on Laravel and plugs into an application through a [service provider](providers.md). Any application can install it by adding the crate and registering your provider. -->
`reqwest`や`chrono`など、多くのクレートはどのRustプログラムでも動作し、通常どおり`Cargo.toml`に追加できます。このページでは、もう一方の種類、つまりアプリケーションに設定、サービス、ルート、ビューを追加する、Laravel向けに作られたクレートを扱います。このようなパッケージは、Laravelに依存し、[service provider](providers.md)を通じてアプリケーションに組み込まれる通常のライブラリクレートです。どのアプリケーションでも、クレートを追加してパッケージのプロバイダーを登録することでインストールできます。

<!-- The examples on this page build `example-package`, a package that serves inspiring quotes. It adds configuration, a service, routes, middleware, a view, and a stylesheet to the applications that install it. -->
このページの例では、心を奮い立たせる名言を提供するパッケージ、`example-package`を作成します。このパッケージは、インストール先のアプリケーションに設定、サービス、ルート、ミドルウェア、ビュー、スタイルシートを追加します。

<a name="creating-a-package"></a>
<!-- ## Creating a package -->
## Creating a package

<!-- Create a library crate with `cargo new --lib`, then add Laravel to its dependencies with the default features turned off: -->
`cargo new --lib`でライブラリクレートを作成し、デフォルト機能を無効にしてLaravelを依存関係に追加します。

```toml
[dependencies]
laravel-rust = { path = "../rust-framework", default-features = false }
```

<!-- Cargo combines the features that every crate turns on, so a package that keeps the defaults turns on Inertia and MiniJinja in every application that installs it. Enable `inertia` only if your package uses `laravel::inertia`, and `minijinja` only if it uses the MiniJinja engine directly. A package with [migrations](#migrations) needs the `database` feature. For now, packages depend on the framework by path. -->
Cargoは各クレートが有効にする機能を統合するため、デフォルトを維持するパッケージは、インストール先のすべてのアプリケーションでInertiaとMiniJinjaを有効にします。`inertia`はパッケージが`laravel::inertia`を使用する場合にのみ、`minijinja`はMiniJinjaエンジンを直接使用する場合にのみ有効にしてください。[migrations](#migrations)を備えたパッケージには、`database`機能が必要です。現時点では、パッケージはパスを指定してフレームワークに依存します。

<a name="service-providers"></a>
<!-- ## Service providers -->
## Service providers

<!-- Everything your package adds to an application goes through its service provider, a struct that implements `ServiceProvider`: -->
パッケージがアプリケーションに追加するものはすべて、`ServiceProvider`を実装する構造体であるサービスプロバイダーを通じて追加されます。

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
各メソッドは省略可能です。パッケージが追加するものの大部分は、`app.routing()`や`app.views()`などのビルダーを通じて`register`に記述します。以下のセクションではビルダーを1つずつ紹介しますが、プロバイダーでは、それらをすべて1つの`register`メソッドから呼び出します。[Service providers](providers.md)では、すべてのビルダーとメソッドの実行順序を説明しています。

<a name="installing-a-package"></a>
<!-- ## Installing a package -->
## Installing a package

<!-- Installing a package takes two steps: add the crate to your application, then register its service provider. -->
パッケージのインストールは2つの手順で行います。アプリケーションにクレートを追加し、そのサービスプロバイダーを登録します。

<a name="adding-the-crate"></a>
<!-- ### Adding the crate -->
### Adding the crate

<!-- From your application's directory, add the package with `cargo add`: -->
アプリケーションのディレクトリで、`cargo add`を使ってパッケージを追加します。

```shell
cargo add example-package
```

<!-- Cargo adds the package's latest version to the `[dependencies]` section of your `Cargo.toml`: -->
Cargoは、`Cargo.toml`の`[dependencies]`セクションにパッケージの最新バージョンを追加します。

```toml
[dependencies]
example-package = "0.1.0"
```

<a name="enabling-package-features"></a>
<!-- ### Enabling package features -->
### Enabling package features

<!-- Some packages put optional parts behind Cargo features, so applications that don't use them don't compile them. For example, `example-package` might keep a PDF export of its quotes behind a `pdf` feature. The package's README lists its features. Turn on the ones you need with `--features`: -->
一部のパッケージでは、オプションの部分をCargoのフィーチャーで切り替えられるようにしているため、それらを使わないアプリケーションではコンパイルされません。たとえば、`example-package`では、名言をPDFにエクスポートする機能を`pdf`フィーチャーで有効にするようにしている場合があります。パッケージのREADMEにフィーチャーの一覧が記載されています。`--features`を使って、必要なものを有効にします。

```shell
cargo add example-package --features pdf
```

<!-- To change the features later, edit the dependency in `Cargo.toml`: -->
後からフィーチャーを変更するには、`Cargo.toml`内の依存関係を編集します。

```toml
example-package = { version = "0.1.0", features = ["pdf"] }
```

<!-- You don't need to turn on Laravel features for a package. The package turns on the framework features it uses, and Cargo combines them with your application's. -->
パッケージのためにLaravelのフィーチャーを有効にする必要はありません。パッケージが使用するフレームワークのフィーチャーはパッケージ自身が有効にし、Cargoがそれらをアプリケーションのフィーチャーと統合します。

<a name="registering-the-provider"></a>
<!-- ### Registering the provider -->
### Registering the provider

<!-- Register the package's provider in `src/app.rs` with `with_providers`: -->
`src/app.rs`で、`with_providers`を使ってパッケージのプロバイダーを登録します。

```rust
use laravel::Application;

Application::configure()
    .with_providers(|providers| {
        providers.add(example_package::InspireServiceProvider);
    })
```

<!-- Your application's own callbacks, such as `with_config` and `with_middleware`, run after every provider, so the application can change anything a package sets up. -->
`with_config`や`with_middleware`など、アプリケーション独自のコールバックは、すべてのプロバイダーの後に実行されるため、アプリケーションはパッケージが設定したものを自由に変更できます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Most packages have settings that each application chooses, such as an API key or whether a feature is on. Give your package a [config section](configuration.md#your-own-config-sections) of its own, derived the same way an application derives one: -->
ほとんどのパッケージには、API キーや機能を有効にするかどうかなど、各アプリケーションが選択する設定があります。アプリケーションと同じ方法で導出して、パッケージ独自の [config section](configuration.md#your-own-config-sections) を用意します:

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
プロバイダーの `config` メソッドでは、`config.discover` が、クレートで導出されるすべてのセクションを環境から設定します:

```rust
fn config(&self, config: &mut Config, env: &Env) {
    config.discover(env!("CARGO_CRATE_NAME"), env);
}
```

<!-- The application's configuration runs afterwards, so it may change one of your settings and keep your defaults for the rest. `section_mut` needs your section to implement `Clone`: -->
アプリケーションの設定はその後に実行されるため、設定の一部を変更し、残りはデフォルトのままにできます。`section_mut` を使用するには、セクションが `Clone` を実装している必要があります:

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
パッケージの [services](container.md) を `register` に登録します。このサンプルパッケージには、選択対象の名言を保持する `Quotes` サービスがあります:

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
シングルトンのファクトリは、何かがそのサービスを初めて解決するときに実行されるため、アプリケーションによる変更を含む最終的な設定を参照します。

<!-- You may also write the factory as a [service function](container.md#service-functions). `app.discover` registers all of your crate's service functions at once, along with its command functions, listeners, and scheduled tasks: -->
ファクトリを [service function](container.md#service-functions) として記述することもできます。`app.discover` は、クレート内のすべてのサービス関数を、コマンド関数、リスナー、スケジュールされたタスクとともに一括で登録します:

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
アプリケーションはその後、サービスを `Inject<Quotes>` 引数として受け取るか、`with_services` で独自のサービスに置き換えることができます。

<a name="routes"></a>
<!-- ## Routes -->
## Routes

<!-- Add routes to the `web` or `api` group through `app.routing()`: -->
`app.routing()` を通じて、`web` または `api` グループにルートを追加します:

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
ハンドラーを公開してください。[Routes are identified by their handlers](routing.md#routes-are-identified-by-their-handlers)なので、アプリケーションは`laravel::url::route(example_package::inspire, ())`のように、ハンドラーを通じてルートにリンクします。

<a name="middleware"></a>
<!-- ## Middleware -->
## Middleware

<!-- Add [middleware](middleware.md) through `app.middleware()`. Configuration is already final in `register`, so you may add a middleware only when its setting is on, instead of checking the setting on every request: -->
`app.middleware()`を通じて[middleware](middleware.md)を追加します。`register`では設定がすでに確定しているため、リクエストごとに設定を確認する代わりに、設定が有効な場合にのみミドルウェアを追加できます。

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
ここで、`AddInspiration`はパッケージのミドルウェアで、各レスポンスのヘッダーに名言を追加します。アプリケーションの`with_middleware`はその後に実行されるため、`web.remove::<AddInspiration>()`でパッケージのミドルウェアを削除できます。

<a name="views"></a>
<!-- ## Views -->
## Views

<!-- A deployed application is one binary, without your package's source files, so a package embeds its files in the binary with `laravel::embed!`. The macro takes a directory relative to your package's `Cargo.toml`. To ship [views](views.md), embed them and register them under a namespace through `app.views()`: -->
デプロイされたアプリケーションは、パッケージのソースファイルを含まない単一のバイナリなので、パッケージは`laravel::embed!`でファイルをバイナリに埋め込みます。このマクロは、パッケージの`Cargo.toml`からの相対パスでディレクトリを受け取ります。[views](views.md)を同梱するには、それらを埋め込み、`app.views()`を通じて名前空間に登録します。

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    app.views().namespace("inspire", laravel::embed!("resources/views"));
}
```

<!-- Your views then take the namespace in their names, as in `view("inspire::quote", data! { quote })`. An application may override one of your views by placing its own file in `resources/views/vendor/inspire`, such as `resources/views/vendor/inspire/quote.html`. -->
これにより、ビューの名前には`view("inspire::quote", data! { quote })`のように名前空間が含まれます。アプリケーションは、`resources/views/vendor/inspire/quote.html`のように独自のファイルを`resources/views/vendor/inspire`に配置することで、パッケージのビューを上書きできます。

<!-- The application's engine renders your `.html` views, so your package doesn't need the `minijinja` feature. Your tests do, so enable it in your dev-dependencies: -->
アプリケーションのエンジンが`.html`ビューをレンダリングするため、パッケージには`minijinja`フィーチャーは必要ありません。テストには必要なので、dev-dependenciesで有効にしてください。

```toml
[dev-dependencies]
laravel-rust = { path = "../rust-framework", default-features = false, features = ["minijinja"] }
```

<!-- In debug mode, Laravel reads embedded files from your package's directory instead of the binary, so edits to your views show up without a rebuild. A new file still needs one. -->
デバッグモードでは、Laravelは埋め込まれたファイルをバイナリではなくパッケージのディレクトリから読み込むため、ビューの編集はリビルドなしで反映されます。新しいファイルを追加した場合は、引き続きリビルドが必要です。

<a name="assets"></a>
<!-- ## Assets -->
## Assets

<!-- A package embeds its stylesheets, scripts, and images the same way, and Laravel serves them at `/vendor/<namespace>/<path>`. Register them through `app.routing()`: -->
パッケージはスタイルシート、スクリプト、画像も同じ方法で埋め込み、Laravelはそれらを`/vendor/<namespace>/<path>`で配信します。`app.routing()`を通じて登録してください。

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    app.routing().assets("inspire", laravel::embed!("public"));
}
```

<!-- Link to an asset with [`vendor_asset`](urls.md#package-assets), in Rust or in a view: -->
Rustまたはビューで、[`vendor_asset`](urls.md#package-assets)を使ってアセットにリンクします。

```html
<link rel="stylesheet" href="{{ vendor_asset("inspire", "inspire.css") }}">
```

<!-- The URL includes a hash of the file, as in `/vendor/inspire/inspire.css?id=34b6aba9…`, so browsers may cache it and still pick up each new version. An application may replace one of your assets by placing its own file in `public/vendor/inspire`. -->
URLには`/vendor/inspire/inspire.css?id=34b6aba9…`のようにファイルのハッシュが含まれるため、ブラウザはキャッシュしながらも新しいバージョンを毎回取得できます。アプリケーションは、`public/vendor/inspire`に独自のファイルを配置することで、パッケージのアセットを置き換えることができます。

<a name="building-assets-with-vite"></a>
<!-- ### Building assets with Vite -->
### Building assets with Vite

<!-- A package may build its JavaScript and CSS with its own Vite setup. Build them before you publish, include the built files in the crate, and embed them like any other assets. Applications that use your package don't need Node or Vite. -->
パッケージは独自のVite設定でJavaScriptとCSSをビルドできます。公開前にビルドし、ビルド済みファイルをクレートに含め、他のアセットと同様に埋め込んでください。パッケージを使用するアプリケーションにNodeやViteは必要ありません。

<!-- For a single JavaScript entry point, this Vite 8 configuration builds `dist/app.js`, and `dist/style.css` if the entry imports CSS. The file names don't change between builds, so your views can link to them: -->
JavaScriptのエントリーポイントが1つの場合、このVite 8の設定は`dist/app.js`をビルドし、エントリーがCSSをインポートしていれば`dist/style.css`もビルドします。ファイル名はビルド間で変わらないため、ビューからリンクできます。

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
`import '../css/app.css'`のように、エントリーポイントからスタイルシートをインポートしてください。フォントや画像への参照が解決されるように、`base`をパッケージがファイルを配信するURLに設定してください。コード分割を無効にすると、Viteは動的インポートも`app.js`にバンドルするため、エントリーポイントは1つにしてください。

<!-- Images, fonts, and workers may still be separate files, so embed the whole build directory. Register it in your provider, then link to the built files from your views: -->
画像、フォント、ワーカーは引き続き別ファイルになる場合があるため、ビルドディレクトリ全体を埋め込んでください。プロバイダーで登録してから、ビューからビルド済みファイルにリンクします。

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
`embed!`はアプリケーションがパッケージをコンパイルするときにビルド済みファイルを読み込むため、Gitが`dist`を無視していても、公開するクレートにはそれらを含める必要があります。`[package]`セクションの`include`リストに、クレートに必要なすべてのファイルを列挙してください。

```toml
[package]
include = ["src/**", "resources/views/**", "dist/**", "Cargo.toml", "README.md", "LICENSE"]
```

<!-- Cargo doesn't run Vite for you. Build your assets before each release, then check that the package lists them: -->
CargoはViteを自動で実行しません。リリースのたびにアセットをビルドし、パッケージのファイル一覧に含まれていることを確認してください。

```shell
npx vite build
cargo package --list
```

<a name="migrations"></a>
<!-- ## Migrations -->
## Migrations

<!-- If your package stores data, such as a billing package's invoices, it ships [migrations](migrations.md) that create its tables. Register them in `register` with `app.migrations()`, and the application's `migrate` command runs them along with the application's own, in name order: -->
課金パッケージの請求書など、パッケージがデータを保存する場合は、そのテーブルを作成する[migrations](migrations.md)を同梱します。`register`で`app.migrations()`を使って登録すると、アプリケーションの`migrate`コマンドが、アプリケーション自体のものと一緒に名前順で実行します。

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    app.migrations().add(laravel::db::migrations!("database/migrations"));
}
```

<!-- `migrations!` embeds the migrations in `database/migrations` in the binary. Like an application, your package needs a `build.rs` that tells Cargo to rebuild when you add a migration: -->
`migrations!`は、`database/migrations`内のマイグレーションをバイナリに埋め込みます。アプリケーションと同様に、パッケージにも、マイグレーションを追加したときに再ビルドするようCargoに伝える`build.rs`が必要です。

```rust
fn main() {
    println!("cargo::rerun-if-changed=database/migrations");
}
```

<a name="commands"></a>
<!-- ## Commands -->
## Commands

<!-- A package's [console commands](console.md#writing-commands) take services the same way an application's do: -->
パッケージの[console commands](console.md#writing-commands)は、アプリケーションのものと同じ方法でサービスを受け取ります。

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
[Services](#services)セクションで示すように、`app.discover(env!("CARGO_CRATE_NAME"))`はコマンド関数を登録します。`app.commands().add::<ListQuotes>()`を使って[command struct](console.md#command-structs)を登録してください。アプリケーションは、同じ名前で独自のコマンドを登録することで、パッケージのコマンドを置き換えることができます。

<a name="errors"></a>
<!-- ## Errors -->
## Errors

<!-- When a customer's card is declined, your package's error should reach the browser as a `402`, not a `500`. Give your package's expected errors their status with [`#[derive(Status)]`](errors.md#errors-with-their-own-status), so applications don't have to register each type: -->
顧客のカードが拒否された場合、パッケージのエラーは`500`ではなく`402`としてブラウザに届くべきです。アプリケーションが各型を登録しなくて済むように、[`#[derive(Status)]`](errors.md#errors-with-their-own-status)を使って、パッケージで想定されるエラーにステータスを付与してください。

```rust
use laravel::exceptions::Status;

#[derive(Debug, thiserror::Error, Status)]
#[error("The card was declined.")]
#[status(402)]
pub struct CardDeclined;
```

<!-- For the rest of your error handling, use `app.exceptions()`, the same `Exceptions` builder that an application's `with_exceptions` receives. There, `status::<E>(..)` gives a status to an error type from another crate, and a [renderer](errors.md#rendering-errors) may render your errors. The application's `with_exceptions` runs afterwards, so its settings win for the same error type. -->
その他のエラー処理には、アプリケーションの`with_exceptions`が受け取るものと同じ`Exceptions`ビルダーである`app.exceptions()`を使います。そこで、`status::<E>(..)`は別のクレートのエラー型にステータスを付与し、[renderer](errors.md#rendering-errors)はパッケージのエラーをレンダリングできます。アプリケーションの`with_exceptions`はその後に実行されるため、同じエラー型についてはアプリケーションの設定が優先されます。

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- A package may send the application's logs to a destination of its own, such as an error tracker, by adding a `tracing` layer through `app.logging()`. Add the layer only when its setting is on: -->
パッケージは、`app.logging()`を通じて`tracing`レイヤーを追加することで、エラートラッカーなどの独自の送信先にアプリケーションのログを送信できます。その設定が有効な場合にのみレイヤーを追加してください。

```rust
use laravel::container::Registrar;

fn register(&self, app: &mut Registrar) {
    if app.config().section::<TelemetryConfig>().enabled {
        app.logging().layer(telemetry_layer());
    }
}
```

<!-- Here, `TelemetryConfig` is the package's config section, and `telemetry_layer` builds its layer. The layer receives every event that the application's log channels receive. See [Sending logs elsewhere](logging.md#sending-logs-elsewhere) for more. -->
ここで、`TelemetryConfig`はパッケージの設定セクションで、`telemetry_layer`はそのレイヤーを構築します。このレイヤーは、アプリケーションのログチャンネルが受け取るすべてのイベントを受け取ります。詳しくは[Sending logs elsewhere](logging.md#sending-logs-elsewhere)を参照してください。

<a name="head-metadata"></a>
<!-- ## Head metadata -->
## Head metadata

<!-- To add tags of your own to every page, such as a theme color, merge them into the [head metadata](head.md) defaults through `app.head()`: -->
テーマカラーなど、独自のタグをすべてのページに追加するには、`app.head()`を通じて[head metadata](head.md)のデフォルト値にマージします。

```rust
use laravel::container::Registrar;
use laravel::head::Head;

fn register(&self, app: &mut Registrar) {
    app.head().defaults(Head::new().theme_color("#ffffff"));
}
```

<!-- The application's `with_head` runs after every package, so its settings win. -->
アプリケーションの`with_head`はすべてのパッケージの後に実行されるため、その設定が優先されます。

<a name="checks-at-boot"></a>
<!-- ## Checks at boot -->
## Checks at boot

<!-- A provider's `boot` method runs when the application boots, and returning an error stops the application from starting. Use it to catch a configuration mistake at deploy time, rather than on the first request. When its header is on, the quotes package refuses to start if a quote can't be sent in a header: -->
プロバイダーの`boot`メソッドはアプリケーションの起動時に実行され、エラーを返すとアプリケーションの起動が停止します。最初のリクエスト時ではなく、デプロイ時に設定ミスを検出するために使用してください。ヘッダーが有効な場合、名言パッケージは、ヘッダーで送信できない名言があると起動を拒否します。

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
起動エラーにはプロバイダー名が表示されるため、開発者はどのパッケージを確認すればよいかがわかります。

<a name="testing-packages"></a>
<!-- ## Testing packages -->
## Testing packages

<!-- A package's tests build a small application around the package, the same way a real application uses it: -->
パッケージのテストでは、実際のアプリケーションがパッケージを使用するのと同じように、そのパッケージを組み込んだ小さなアプリケーションを構築します。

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
`#[laravel::test(app = app)]`は、`app`関数を使ってアプリケーションを構築して起動し、そのコンテキストでテストを実行します。`for_testing`は、固定の環境、暗号化キー、およびインメモリのセッションとキャッシュをアプリケーションに提供します。設定を変更してパッケージをテストするには、アプリケーションで行うのと同じように、`with_config`または`with_envs([("INSPIRE_HEADER", "false")])`で設定を変更してください。テストクライアントでできることのすべてについては、[Testing](testing.md)を参照してください。
