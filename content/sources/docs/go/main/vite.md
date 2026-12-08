# Asset bundling (Vite)

- [Introduction](#introduction)
- [Running Vite](#running-vite)
- [Loading your scripts and styles](#loading-your-scripts-and-styles)
- [Processing static assets](#processing-static-assets)
    - [In JavaScript and CSS](#in-javascript-and-css)
    - [In views](#in-views)
- [Environment variables](#environment-variables)
- [Vite in tests](#vite-in-tests)

<a name="introduction"></a>
## Introduction

Browsers can't load TypeScript, JSX, or Tailwind CSS as you write them. Every file you ship should also change its name when its contents change, so visitors never keep a stale copy. [Vite](https://vite.dev) does both jobs. While you develop, Vite serves your assets and updates your open pages as you save. For production, Vite bundles your assets into versioned files.

[New applications](installation.md) come with Vite set up for React, TypeScript, Tailwind, and [Inertia](inertia.md). Your scripts live in `resources/js`, your styles live in `resources/css`, and `vite.config.ts` lists your entry points for Laravel's Vite plugin. Laravel reads what Vite builds, so your views load the right files in development and in production.

<a name="running-vite"></a>
## Running Vite

While you work on your application, run `npm run dev`. It starts Vite's development server alongside your application, as the installation guide's section on [running the application](installation.md#running-the-application) describes. Vite watches the `resources` directory, and your open pages update as you save. If you'd rather run Vite on its own, run `npm run dev:vite`.

Before you deploy, build your assets for production:

```shell
npm run build
```

Vite writes the build to `public/build`. The build includes a manifest that maps each source file to its versioned copy, and Laravel reads the manifest when your views load assets. Outside [debug mode](errors.md#debug-mode), Laravel reads the manifest only once, so restart your application after you rebuild.

<a name="loading-your-scripts-and-styles"></a>
## Loading your scripts and styles

Vite builds your assets from entry points, which are the files your pages load directly. Each entry point imports the rest of your scripts and styles. List your entry points in the plugin's `input` option in `vite.config.ts`:

```ts
laravel({
    input: ['resources/css/app.css', 'resources/js/app.tsx'],
}),
```

Then load the entry points in the `<head>` of your layout with `vite`. While the development server runs, `vite` writes `<script>` and `<link>` tags that point to the server. Otherwise, the tags point to your build, and include the CSS that each script imports:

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

`viteReactRefresh` turns on React Fast Refresh while the development server runs, and renders nothing otherwise. Place `viteReactRefresh` before `vite`, and leave it out if you don't use React. If your application uses Inertia, its [root view](inertia.md#the-root-view) loads your scripts with these two helpers, too.

Until you run `npm run build` or `npm run dev`, `vite` writes an HTML comment in place of the tags and logs a warning. So if a page shows up with no styles, check whether you've built your assets yet.

<a name="processing-static-assets"></a>
## Processing static assets

Your images and fonts change from time to time too, and a versioned name lets browsers cache each version for good. Vite versions every file that your scripts, styles, or views refer to through Vite. A file in `public` that you link by its absolute path, such as `/favicon.ico`, skips Vite, and Laravel serves the file as it is.

<a name="in-javascript-and-css"></a>
### In JavaScript and CSS

When you import an image in a script, or refer to an image by a relative path in CSS, Vite puts a versioned copy in the build. For example, a page component might import the Laravel logo from `resources/images`:

```tsx
import laravel from '../../images/laravel.svg';

export default function Welcome() {
    return <img src={laravel} alt="Laravel" />;
}
```

A relative path starts from the file that contains it, so `../../images` in a file in `resources/js/pages` points to `resources/images`.

<a name="in-views"></a>
### In views

Your views may need versioned files too, such as a logo in your layout. A view can't import a file, so tell Vite which files your views use with the plugin's `assets` option:

```ts
laravel({
    input: 'resources/js/app.tsx',
    assets: ['resources/images/**', 'resources/fonts/**'],
}),
```

`npm run build` now versions those files. In a view, `viteAsset` returns a file's URL, given the file's path in your application:

```html
<img src="{{viteAsset "resources/images/logo.png"}}" alt="Acme">
```

While the development server runs, `viteAsset` returns the server's URL for the file. If the build doesn't have the file, such as a file outside `assets` or one you added since your last build, the render fails with an error that names the file. `viteAsset` doesn't need a request, so it also works in [mail views](mail.md#mail-views) and in views that jobs render.

<a name="environment-variables"></a>
## Environment variables

Your scripts sometimes need a setting from your environment, such as the public key of an error tracker. Vite reads your `.env` file too, and passes the variables whose names start with `VITE_` to your scripts:

```ini
VITE_SENTRY_DSN=https://4f2a9c1b@o1.ingest.sentry.io/7
```

```ts
const dsn = import.meta.env.VITE_SENTRY_DSN;
```

> [!WARNING]
> Every `VITE_` variable ends up in the JavaScript that browsers download, so never give one a secret.

<a name="vite-in-tests"></a>
## Vite in tests

Your tests don't need a build of your assets. Without a build, `vite` writes its HTML comment and `viteAsset` returns an empty URL, so your pages still render and your assertions still see their content. Both helpers log a warning when that happens. With a build, the helpers work as they do in production, so a test catches a `viteAsset` path that the build doesn't have.
