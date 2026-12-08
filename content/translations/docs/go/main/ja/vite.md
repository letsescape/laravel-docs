<!-- # Asset bundling (Vite) -->
# Asset bundling (Vite)

<!--
- [Introduction](#introduction)
- [Running Vite](#running-vite)
- [Loading your scripts and styles](#loading-your-scripts-and-styles)
- [Processing static assets](#processing-static-assets)
    - [In JavaScript and CSS](#in-javascript-and-css)
    - [In views](#in-views)
- [Environment variables](#environment-variables)
- [Vite in tests](#vite-in-tests)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Running Vite](#running-vite)
- [Loading your scripts and styles](#loading-your-scripts-and-styles)
- [Processing static assets](#processing-static-assets)
    - [In JavaScript and CSS](#in-javascript-and-css)
    - [In views](#in-views)
- [Environment variables](#environment-variables)
- [Vite in tests](#vite-in-tests)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Browsers can't load TypeScript, JSX, or Tailwind CSS as you write them. Every file you ship should also change its name when its contents change, so visitors never keep a stale copy. [Vite](https://vite.dev) does both jobs. While you develop, Vite serves your assets and updates your open pages as you save. For production, Vite bundles your assets into versioned files. -->
ブラウザーは、記述したままの TypeScript、JSX、Tailwind CSS を読み込むことができません。また、配信するすべてのファイルは、内容が変更されたらファイル名も変更する必要があります。これにより、訪問者の手元に古いコピーが残らなくなります。[Vite](https://vite.dev) は、この両方の役割を果たします。開発中は、Vite がアセットを配信し、保存するたびに開いているページを更新します。本番環境向けには、Vite がアセットをバージョン付きのファイルにバンドルします。

<!-- [New applications](installation.md) come with Vite set up for React, TypeScript, Tailwind, and [Inertia](inertia.md). Your scripts live in `resources/js`, your styles live in `resources/css`, and `vite.config.ts` lists your entry points for Laravel's Vite plugin. Laravel reads what Vite builds, so your views load the right files in development and in production. -->
[New applications](installation.md)には、React、TypeScript、Tailwind、[Inertia](inertia.md) 向けに設定された Vite が付属しています。スクリプトは `resources/js` に、スタイルは `resources/css` に配置され、`vite.config.ts` には Laravel の Vite プラグイン用のエントリーポイントが列挙されています。Laravel は Vite のビルド結果を読み取るため、ビューは開発環境でも本番環境でも適切なファイルを読み込みます。

<a name="running-vite"></a>
<!-- ## Running Vite -->
## Running Vite

<!-- While you work on your application, run `npm run dev`. It starts Vite's development server alongside your application, as the installation guide's section on [running the application](installation.md#running-the-application) describes. Vite watches the `resources` directory, and your open pages update as you save. If you'd rather run Vite on its own, run `npm run dev:vite`. -->
アプリケーションの開発中は、`npm run dev` を実行してください。インストールガイドの[running the application](installation.md#running-the-application)に関するセクションで説明されているように、アプリケーションとともに Vite の開発サーバーが起動します。Vite は `resources` ディレクトリを監視し、保存するたびに開いているページが更新されます。Vite を単独で実行したい場合は、`npm run dev:vite` を実行してください。

<!-- Before you deploy, build your assets for production: -->
デプロイする前に、本番環境向けにアセットをビルドしてください:

```shell
npm run build
```

<!-- Vite writes the build to `public/build`. The build includes a manifest that maps each source file to its versioned copy, and Laravel reads the manifest when your views load assets. Outside [debug mode](errors.md#debug-mode), Laravel reads the manifest only once, so restart your application after you rebuild. -->
Vite はビルド結果を `public/build` に書き込みます。ビルドには、各ソースファイルをそのバージョン付きコピーに対応付けるマニフェストが含まれ、ビューがアセットを読み込む際に Laravel がそのマニフェストを読み取ります。[debug mode](errors.md#debug-mode) 以外では、Laravel はマニフェストを一度しか読み取らないため、再ビルド後はアプリケーションを再起動してください。

<a name="loading-your-scripts-and-styles"></a>
<!-- ## Loading your scripts and styles -->
## Loading your scripts and styles

<!-- Vite builds your assets from entry points, which are the files your pages load directly. Each entry point imports the rest of your scripts and styles. List your entry points in the plugin's `input` option in `vite.config.ts`: -->
Vite は、ページが直接読み込むファイルであるエントリーポイントからアセットをビルドします。各エントリーポイントは、残りのスクリプトとスタイルをインポートします。`vite.config.ts` にあるプラグインの `input` オプションにエントリーポイントを列挙してください:

```ts
laravel({
    input: ['resources/css/app.css', 'resources/js/app.tsx'],
}),
```

<!-- Then load the entry points in the `<head>` of your layout with `vite`. While the development server runs, `vite` writes `<script>` and `<link>` tags that point to the server. Otherwise, the tags point to your build, and include the CSS that each script imports: -->
次に、`vite` を使って、レイアウトの `<head>` 内でエントリーポイントを読み込みます。開発サーバーの実行中は、`vite` がサーバーを指す `<script>` タグと `<link>` タグを書き出します。それ以外の場合、タグはビルド結果を指し、各スクリプトがインポートする CSS も含まれます:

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

<!-- `viteReactRefresh` turns on React Fast Refresh while the development server runs, and renders nothing otherwise. Place `viteReactRefresh` before `vite`, and leave it out if you don't use React. If your application uses Inertia, its [root view](inertia.md#the-root-view) loads your scripts with these two helpers, too. -->
`viteReactRefresh` は開発サーバーの実行中に React Fast Refresh を有効にし、それ以外の場合は何も出力しません。`viteReactRefresh` は `vite` より前に配置し、React を使用しない場合は省略してください。アプリケーションで Inertia を使用する場合、その [root view](inertia.md#the-root-view) もこの2つのヘルパーでスクリプトを読み込みます。

<!-- Until you run `npm run build` or `npm run dev`, `vite` writes an HTML comment in place of the tags and logs a warning. So if a page shows up with no styles, check whether you've built your assets yet. -->
`npm run build` または `npm run dev` を実行するまで、`vite` はタグの代わりに HTML コメントを書き込み、警告をログに記録します。ページにスタイルが適用されていない場合は、アセットをビルド済みかどうかを確認してください。

<a name="processing-static-assets"></a>
<!-- ## Processing static assets -->
## Processing static assets

<!-- Your images and fonts change from time to time too, and a versioned name lets browsers cache each version for good. Vite versions every file that your scripts, styles, or views refer to through Vite. A file in `public` that you link by its absolute path, such as `/favicon.ico`, skips Vite, and Laravel serves the file as it is. -->
画像やフォントも時々変更されますが、バージョン付きの名前を使えば、ブラウザーは各バージョンを永続的にキャッシュできます。Vite は、スクリプト、スタイル、ビューが Vite を通じて参照するすべてのファイルにバージョンを付けます。`public` 内のファイルに `/favicon.ico` のような絶対パスでリンクすると、Vite を経由せず、Laravel がそのファイルをそのまま配信します。

<a name="in-javascript-and-css"></a>
<!-- ### In JavaScript and CSS -->
### In JavaScript and CSS

<!-- When you import an image in a script, or refer to an image by a relative path in CSS, Vite puts a versioned copy in the build. For example, a page component might import the Laravel logo from `resources/images`: -->
スクリプトで画像をインポートするか、CSS で相対パスを使って画像を参照すると、Vite はバージョン付きのコピーをビルドに含めます。たとえば、ページコンポーネントで `resources/images` から Laravel のロゴをインポートする場合は、次のようになります。

```tsx
import laravel from '../../images/laravel.svg';

export default function Welcome() {
    return <img src={laravel} alt="Laravel" />;
}
```

<!-- A relative path starts from the file that contains it, so `../../images` in a file in `resources/js/pages` points to `resources/images`. -->
相対パスは、そのパスが記述されているファイルを起点とします。そのため、`resources/js/pages` 内のファイルに記述された `../../images` は `resources/images` を指します。

<a name="in-views"></a>
<!-- ### In views -->
### In views

<!-- Your views may need versioned files too, such as a logo in your layout. A view can't import a file, so tell Vite which files your views use with the plugin's `assets` option: -->
レイアウト内のロゴなど、ビューでもバージョン付きのファイルが必要になることがあります。ビューはファイルをインポートできないため、プラグインの `assets` オプションで、ビューが使用するファイルを Vite に指定してください。

```ts
laravel({
    input: 'resources/js/app.tsx',
    assets: ['resources/images/**', 'resources/fonts/**'],
}),
```

<!-- `npm run build` now versions those files. In a view, `viteAsset` returns a file's URL, given the file's path in your application: -->
これで `npm run build` がそれらのファイルにバージョンを付けます。ビューでは、`viteAsset` にアプリケーション内のファイルパスを渡すと、そのファイルの URL が返されます。

```html
<img src="{{viteAsset "resources/images/logo.png"}}" alt="Acme">
```

<!-- While the development server runs, `viteAsset` returns the server's URL for the file. If the build doesn't have the file, such as a file outside `assets` or one you added since your last build, the render fails with an error that names the file. `viteAsset` doesn't need a request, so it also works in [mail views](mail.md#mail-views) and in views that jobs render. -->
開発サーバーの実行中は、`viteAsset` はそのサーバー上のファイルの URL を返します。`assets` の外にあるファイルや、前回のビルド以降に追加したファイルなど、ビルドに含まれていないファイルの場合、レンダリングは失敗し、ファイル名を示すエラーが発生します。`viteAsset` はリクエストを必要としないため、[mail views](mail.md#mail-views) やジョブがレンダリングするビューでも動作します。

<a name="environment-variables"></a>
<!-- ## Environment variables -->
## Environment variables

<!-- Your scripts sometimes need a setting from your environment, such as the public key of an error tracker. Vite reads your `.env` file too, and passes the variables whose names start with `VITE_` to your scripts: -->
スクリプトでは、エラートラッカーの公開キーなど、環境から設定を取得する必要がある場合があります。Vite は `.env` ファイルも読み込み、名前が `VITE_` で始まる変数をスクリプトに渡します。

```ini
VITE_SENTRY_DSN=https://4f2a9c1b@o1.ingest.sentry.io/7
```

```ts
const dsn = import.meta.env.VITE_SENTRY_DSN;
```

<!--
> [!WARNING]
> Every `VITE_` variable ends up in the JavaScript that browsers download, so never give one a secret.
-->
> [!WARNING]
> すべての `VITE_` 変数は、ブラウザーがダウンロードする JavaScript に含まれるため、機密情報を設定しないでください。

<a name="vite-in-tests"></a>
<!-- ## Vite in tests -->
## Vite in tests

<!-- Your tests don't need a build of your assets. Without a build, `vite` writes its HTML comment and `viteAsset` returns an empty URL, so your pages still render and your assertions still see their content. Both helpers log a warning when that happens. With a build, the helpers work as they do in production, so a test catches a `viteAsset` path that the build doesn't have. -->
テストではアセットをビルドする必要はありません。ビルドがない場合、`vite` は HTML コメントを書き込み、`viteAsset` は空の URL を返すため、ページは引き続きレンダリングされ、アサーションでもその内容を確認できます。この場合、どちらのヘルパーも警告をログに記録します。ビルドがある場合、ヘルパーは本番環境と同じように動作するため、ビルドに含まれていない `viteAsset` パスをテストで検出できます。
