<!-- # Asset Bundling (Vite) -->
# Asset Bundling (Vite)

- [Introduction](#introduction)
- [Running Vite](#running-vite)
- [Loading your scripts and styles](#loading-your-scripts-and-styles)
- [Processing static assets](#processing-static-assets)
    - [In JavaScript and CSS](#in-javascript-and-css)
    - [In views](#in-views)
- [Serving assets from a CDN](#serving-assets-from-a-cdn)
- [Environment variables](#environment-variables)
- [Content Security Policy](#content-security-policy)
    - [Subresource integrity](#subresource-integrity)
- [Vite in tests](#vite-in-tests)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- [Vite](https://vite.dev) is a frontend build tool. Browsers can't run TypeScript, JSX, or Tailwind CSS as you write them, so something has to turn your source files into plain JavaScript and CSS. While you develop, Vite does that on the fly and updates your open pages as you save. For production, Vite bundles your assets into files whose names change whenever their contents do, so a visitor's browser never holds on to a stale copy. -->
[Vite](https://vite.dev) はフロントエンドのビルドツールです。ブラウザは記述した TypeScript、JSX、Tailwind CSS をそのまま実行できないため、ソースファイルを通常の JavaScript と CSS に変換する必要があります。開発中は Vite がその場で変換し、保存すると開いているページを更新します。本番環境では内容が変わるたびに名前も変わるファイルにアセットをまとめるため、訪問者のブラウザに古いコピーが残りません。

<!-- [New applications](installation.md) come with Vite set up for React, TypeScript, Tailwind CSS, and [Inertia](inertia.md). Your scripts live in `resources/js`, your styles live in `resources/css`, and `vite.config.ts` configures Laravel's Vite plugin. Laravel reads what Vite builds, so your views load the right files in development and in production without any changes. -->
[New applications](installation.md) には、React、TypeScript、Tailwind CSS、[Inertia](inertia.md) 用の Vite 設定が含まれます。スクリプトは `resources/js`、スタイルは `resources/css` にあり、`vite.config.ts` で Laravel の Vite プラグインを設定します。Laravel は Vite のビルド結果を読み取るため、ビューを変更せずに開発環境と本番環境で適切なファイルを読み込めます。

<a name="running-vite"></a>
<!-- ## Running Vite -->
## Running Vite

<!-- While you work on your application, run `laravel dev`. It starts Vite's development server alongside your application, and Vite watches the `resources` directory, so your edits to scripts and styles appear in the browser right away. Laravel also reloads the page when you save a view or when your application restarts with new code. To learn more, check out the installation guide's section on [running the application](installation.md#running-the-application). If you'd rather run Vite on its own, run `npm run dev:vite`. -->
アプリケーションの開発中は `laravel dev` を実行してください。アプリケーションとともに Vite の開発サーバを起動し、Vite が `resources` ディレクトリを監視するため、スクリプトやスタイルの変更がすぐにブラウザに反映されます。ビューを保存したときや、新しいコードでアプリケーションが再起動したときにも、Laravel がページを再読み込みします。詳細はインストールガイドの [running the application](installation.md#running-the-application) を参照してください。Vite だけを実行する場合は `npm run dev:vite` を実行してください。

<!-- Before you deploy, build your assets for production: -->
デプロイ前に、本番用のアセットをビルドしてください。

```shell
npm run build
```

<!-- Vite writes the build to `public/build`. The build includes a manifest that maps each source file, such as `resources/js/app.tsx`, to its versioned copy, and Laravel reads the manifest when your views load assets. Outside [debug mode](errors.md#debug-mode), Laravel reads the manifest only once, so restart your application after you rebuild. -->
Vite はビルド結果を `public/build` に書き込みます。ビルドには `resources/js/app.tsx` などの各ソースファイルをバージョン付きのコピーに対応付けるマニフェストが含まれ、ビューがアセットを読み込む際に Laravel が参照します。[debug mode](errors.md#debug-mode) 以外ではマニフェストを一度しか読み込まないため、再ビルド後にアプリケーションを再起動してください。

<a name="loading-your-scripts-and-styles"></a>
<!-- ## Loading your scripts and styles -->
## Loading your scripts and styles

<!-- Vite builds your assets from entry points, which are the files your pages load directly. Each entry point imports the rest of your scripts and styles. New applications have two entry points, listed in the plugin's `input` option in `vite.config.ts`: -->
Vite は、ページが直接読み込むファイルであるエントリポイントからアセットをビルドします。各エントリポイントが残りのスクリプトとスタイルをインポートします。新しいアプリケーションにはエントリポイントが2つあり、`vite.config.ts` のプラグインの `input` オプションに記載されています。

```ts
laravel({
    input: ['resources/css/app.css', 'resources/js/app.tsx'],
}),
```

<!-- To load the entry points on a page, call `vite` in the `<head>` of your layout. While the development server runs, `vite` writes `<script>` and `<link>` tags that point to the server. Otherwise, the tags point to your build, and they include the CSS that each script imports: -->
ページでエントリポイントを読み込むには、レイアウトの `<head>` 内で `vite` を呼び出してください。開発サーバの実行中は、`vite` はサーバを参照する `<script>` と `<link>` タグを生成します。それ以外の場合はビルド結果を参照し、各スクリプトがインポートする CSS も含みます。

```html
<!-- resources/views/layout.html -->

<!DOCTYPE html>
<html lang="en">
    <head>
        {{head}}
        {{viteReactRefresh}}
        {{vite "resources/css/app.css" "resources/js/app.tsx"}}
    </head>
    <body>
        {{block "content" .}}{{end}}
    </body>
</html>
```

<!-- `viteReactRefresh` turns on React Fast Refresh, which updates a component in place without losing its state. It only writes a script while the development server runs, and it must come before `vite`. If you don't use React, leave it out. If your application uses Inertia, its [root view](inertia.md#the-root-view) loads your scripts with these same two helpers. -->
`viteReactRefresh` は、状態を失わずにコンポーネントをその場で更新する React Fast Refresh を有効にします。開発サーバの実行中だけスクリプトを生成し、必ず `vite` より前に置く必要があります。React を使わない場合は省略してください。Inertia を使うアプリケーションの [root view](inertia.md#the-root-view) も、同じ2つのヘルパでスクリプトを読み込みます。

<!--
> [!NOTE]
> Until you run `npm run build` or start the development server, `vite` writes an HTML comment in place of the tags and logs a warning. If a page shows up with no styles, check whether you've built your assets yet.
-->
> [!NOTE]
> `npm run build`を実行するか開発サーバを起動するまで、`vite`はタグの代わりにHTMLコメントを出力し、警告をログに記録します。ページにスタイルが適用されていない場合は、アセットをビルドしたかどうかを確認してください。

<a name="processing-static-assets"></a>
<!-- ## Processing static assets -->
## Processing static assets

<!-- Your images and fonts change from time to time, too, and a versioned name lets browsers cache each version for good. Vite versions every file that your scripts, styles, or views refer to through Vite. A file in `public` that you link by its absolute path, such as `/favicon.ico`, skips Vite, and Laravel serves the file as it is. -->
画像やフォントも時々変更されます。名前にバージョンを付けると、ブラウザは各バージョンを永続的にキャッシュできます。Vite は、スクリプト、スタイル、ビューが Vite を通じて参照するすべてのファイルにバージョンを付けます。`/favicon.ico` のような絶対パスでリンクする `public` 内のファイルは Vite を経由せず、Laravel がそのまま配信します。

<a name="in-javascript-and-css"></a>
<!-- ### In JavaScript and CSS -->
### In JavaScript and CSS

<!-- When you import an image in a script, or refer to an image by a relative path in CSS, Vite puts a versioned copy in the build. For example, a page component might import the Laravel logo from `resources/images`: -->
スクリプトで画像をインポートするか、CSS で相対パスを使って画像を参照すると、Vite はバージョン付きのコピーをビルドに含めます。たとえば、ページコンポーネントは `resources/images` から Laravel のロゴをインポートできます。

```tsx
import laravel from '../../images/laravel.svg';

export default function Welcome() {
    return <img src={laravel} alt="Laravel" />;
}
```

<!-- A relative path starts from the file that contains it, so `../../images` in a file in `resources/js/pages` points to `resources/images`. -->
相対パスは記述されたファイルを基準にするため、`resources/js/pages` 内のファイルの `../../images` は `resources/images` を指します。

<a name="in-views"></a>
<!-- ### In views -->
### In views

<!-- Your views may need versioned files too, such as a logo in your layout. A view can't import a file the way a script does, so tell Vite which files your views use with the plugin's `assets` option: -->
レイアウトのロゴなど、ビューにもバージョン付きファイルが必要になる場合があります。ビューはスクリプトのようにファイルをインポートできないため、プラグインの `assets` オプションでビューが使うファイルを Vite に伝えてください。

```ts
laravel({
    input: ['resources/css/app.css', 'resources/js/app.tsx'],
    assets: ['resources/images/**', 'resources/fonts/**'],
}),
```

<!-- The next `npm run build` versions those files. In a view, `viteAsset` returns a file's URL, given the file's path in your application: -->
次に `npm run build` を実行すると、それらのファイルにバージョンが付きます。ビューで `viteAsset` にアプリケーション内のファイルパスを渡すと、そのファイルの URL を返します。

```html
<img src="{{viteAsset "resources/images/logo.png"}}" alt="Acme">
```

<!-- While the development server runs, `viteAsset` returns the server's URL for the file. If the build doesn't have the file, such as a file outside `assets` or one you added since your last build, the render fails with an error that names the file. `viteAsset` doesn't need a request, so it also works in [mail views](mail.md#mail-views) and in views that jobs render. -->
開発サーバの実行中は、`viteAsset` はファイルの開発サーバ URL を返します。`assets` に含まれないファイルや前回のビルド後に追加したファイルなど、ビルド内にファイルが存在しない場合は、ファイル名を含むエラーでレンダリングが失敗します。`viteAsset` はリクエストを必要としないため、[mail views](mail.md#mail-views) やジョブがレンダリングするビューでも動作します。

<a name="serving-assets-from-a-cdn"></a>
<!-- ## Serving assets from a CDN -->
## Serving assets from a CDN

<!-- To serve your Vite build from a CDN, set `ASSET_URL` both where you run `npm run build` and where your application runs: -->
Vite ビルドを CDN から配信するには、`npm run build` を実行する場所とアプリケーションを実行する場所の両方で `ASSET_URL` を設定します。

```ini
ASSET_URL=https://cdn.example.com
```

<!-- Then upload `public/build` to the CDN as `/build`, and keep the manifest on your server too. Your pages load each file from the CDN: -->
次に、`public/build` を `/build` として CDN にアップロードし、マニフェストもサーバに保持します。ページは各ファイルを CDN から読み込みます。

```text
https://cdn.example.com/build/assets/app-4f2a.js
```

<!-- The CDN must allow cross-origin requests from your application, or browsers won't run your scripts. -->
CDN はアプリケーションからのクロスオリジンリクエストを許可する必要があります。許可しない場合、ブラウザはスクリプトを実行しません。

<a name="environment-variables"></a>
<!-- ## Environment variables -->
## Environment variables

<!-- Your scripts sometimes need a setting from your environment, such as the public key of an error tracker. Vite reads your `.env` file too, and passes the variables whose names start with `VITE_` to your scripts: -->
スクリプトがエラー追跡ツールの公開キーなど、環境の設定を必要とする場合があります。Vite も `.env` ファイルを読み込み、名前が `VITE_` で始まる変数をスクリプトに渡します。

```ini
VITE_SENTRY_DSN=https://4f2a9c1b@o1.ingest.sentry.io/7
```

<!-- Your scripts read each variable from `import.meta.env`: -->
スクリプトは `import.meta.env` から各変数を読み取ります。

```ts
const dsn = import.meta.env.VITE_SENTRY_DSN;
```

<!--
> [!WARNING]
> Every `VITE_` variable ends up in the JavaScript that browsers download, so never put a secret in one.
-->
> [!WARNING]
> `VITE_`変数はすべてブラウザがダウンロードするJavaScriptに含まれるため、機密情報を入れないでください。

<a name="content-security-policy"></a>
<!-- ## Content Security Policy -->
## Content Security Policy

<!-- A [Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP) tells the browser which scripts a page may run. For example, if an attacker slips a `<script>` tag into a comment or a profile, the browser refuses to run it. A strict policy allows only the tags that carry the response's nonce, a random value that changes with every request. -->
[Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP) は、ページで実行できるスクリプトをブラウザに伝えます。たとえば、攻撃者がコメントやプロフィールに `<script>` タグを埋め込んでも、ブラウザは実行を拒否します。厳格なポリシーでは、リクエストごとに変わるランダムな値であるレスポンスの nonce を持つタグだけを許可します。

<!-- To give each request a nonce, write a middleware that makes one with `rand.Text` from `crypto/rand`, passes it to `vite.WithCSPNonce`, and allows the same nonce in the response's `Content-Security-Policy` header: -->
各リクエストに nonce を付けるには、`crypto/rand` の `rand.Text` で値を作成して `vite.WithCSPNonce` に渡し、レスポンスの `Content-Security-Policy` ヘッダで同じ nonce を許可するミドルウェアを作成してください。

```go
package security

import (
	"crypto/rand"

	"go.laravel.com/vite"
	"go.laravel.com/web"
)

// ContentSecurityPolicy lets each page run only the scripts that carry
// the request's nonce.
type ContentSecurityPolicy struct{}

func (ContentSecurityPolicy) Handle(r *web.Request, next web.Next) *web.Response {
	nonce := rand.Text()

	res := next(r.WithContext(vite.WithCSPNonce(r.Context(), nonce)))

	return res.WithHeader(
		"Content-Security-Policy",
		"script-src 'nonce-"+nonce+"' 'strict-dynamic'; object-src 'none'; base-uri 'none'",
	)
}
```

<!-- Then add `security.ContentSecurityPolicy` to your [global middleware](middleware.md#global-middleware) in the `Middleware` option of `bootstrap/app.go`: -->
次に、`bootstrap/app.go` の `Middleware` オプションで [global middleware](middleware.md#global-middleware) に `security.ContentSecurityPolicy` を追加してください。

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Global.Append(security.ContentSecurityPolicy{})
},
```

<!-- The tags that `vite` and `viteReactRefresh` write now carry the nonce, as in `<script type="module" src="/build/assets/app-4f2a.js" nonce="...">`, so your pages and your Inertia root view keep loading their scripts. Laravel's built-in error pages put the nonce on their inline styles and scripts too. With `'strict-dynamic'`, the browser also runs the scripts that your entry points import. -->
`vite`と`viteReactRefresh`が出力するタグには、`<script type="module" src="/build/assets/app-4f2a.js" nonce="...">`のようにnonceが付くため、ページやInertiaのルートビューで引き続きスクリプトを読み込めます。Laravelの組み込みエラーページでも、インラインスタイルとスクリプトにnonceが付きます。`'strict-dynamic'`を使用すると、ブラウザはエントリポイントがインポートするスクリプトも実行します。

<!-- A script you write in a view needs the nonce as well, such as a script in your layout that applies the visitor's dark theme before the page draws. `cspNonce` returns the request's nonce in any view: -->
ビューに記述するスクリプトにもnonceが必要です。たとえば、ページが描画される前に訪問者のダークテーマを適用するレイアウト内のスクリプトにも必要です。`cspNonce`は、どのビューでもリクエストのnonceを返します。

```html
<script nonce="{{cspNonce}}">
    document.documentElement.classList.toggle('dark', localStorage.theme === 'dark');
</script>
```

<!-- In a handler or a middleware, `vite.CSPNonce(r)` returns the same nonce. -->
ハンドラやミドルウェアでは、`vite.CSPNonce(r)` が同じ nonce を返します。

<a name="subresource-integrity"></a>
<!-- ### Subresource integrity -->
### Subresource integrity

<!-- [Subresource Integrity](https://developer.mozilla.org/en-US/docs/Web/Security/Subresource_Integrity) makes the browser check that each script and stylesheet it loads is the file your build made. If someone changes a copy of the file on a server or on its way to the browser, the browser refuses to run it. Vite's manifest doesn't hold the hashes that the browser checks, but the `vite-plugin-manifest-sri` plugin adds them. Install the plugin: -->
[Subresource Integrity](https://developer.mozilla.org/en-US/docs/Web/Security/Subresource_Integrity) は、読み込む各スクリプトとスタイルシートがビルドで生成されたファイルであることをブラウザに検証させます。サーバ上やブラウザへの転送中に誰かがファイルを書き換えると、ブラウザは実行を拒否します。Vite のマニフェストにはブラウザが検証するハッシュは含まれませんが、`vite-plugin-manifest-sri` プラグインで追加できます。プラグインをインストールしてください。

```shell
npm install --save-dev vite-plugin-manifest-sri
```

<!-- Then add the plugin to `vite.config.ts`: -->
次に、`vite.config.ts` にプラグインを追加してください。

```ts
import manifestSRI from 'vite-plugin-manifest-sri';

export default defineConfig({
    plugins: [
        laravel({
            // ...
        }),
        manifestSRI(),
    ],
});
```

<!-- After your next `npm run build`, each tag that `vite` writes carries its file's `integrity` attribute, as in `<script type="module" src="/build/assets/app-4f2a.js" integrity="sha384-...">`. While the development server runs, the tags have no `integrity` attribute, since the server's files change as you save. -->
次に `npm run build` を実行すると、`vite` が生成する各タグには `<script type="module" src="/build/assets/app-4f2a.js" integrity="sha384-...">` のようにファイルの `integrity` 属性が付きます。開発サーバの実行中は、保存するたびにサーバのファイルが変わるため、タグに `integrity` 属性は付きません。

<a name="vite-in-tests"></a>
<!-- ## Vite in tests -->
## Vite in tests

<!-- Your tests don't need a build of your assets. Without a build, `vite` writes its HTML comment and `viteAsset` returns an empty URL, so your pages still render and your assertions still see their content. Both helpers log a warning when that happens. -->
テストにはアセットのビルドが必要ありません。ビルドがない場合、`vite` は HTML コメントを生成し、`viteAsset` は空の URL を返すため、ページはレンダリングされ、アサーションで内容を確認できます。その際、両方のヘルパが警告を記録します。

<!-- If you've built your assets, the helpers work as they do in production. So when a page's `viteAsset` path isn't in the build, the page fails to render in your test too, which catches a typo in the path before your visitors see a broken image. -->
アセットをビルド済みの場合、ヘルパは本番環境と同じように動作します。そのため、ページの `viteAsset` のパスがビルドに含まれない場合はテストでもレンダリングが失敗し、訪問者に壊れた画像が表示される前にパスの誤字を検出できます。
