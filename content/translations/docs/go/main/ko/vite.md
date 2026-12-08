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
브라우저는 작성한 그대로의 TypeScript, JSX 또는 Tailwind CSS를 로드할 수 없습니다. 또한 배포하는 모든 파일은 내용이 변경되면 이름도 바뀌어야 방문자가 오래된 사본을 계속 보관하지 않게 됩니다. [Vite](https://vite.dev)는 이 두 가지 작업을 모두 처리합니다. 개발 중에는 Vite가 에셋을 제공하고 저장할 때마다 열려 있는 페이지를 업데이트합니다. 프로덕션용으로는 Vite가 에셋을 버전이 지정된 파일로 번들링합니다.

<!-- [New applications](installation.md) come with Vite set up for React, TypeScript, Tailwind, and [Inertia](inertia.md). Your scripts live in `resources/js`, your styles live in `resources/css`, and `vite.config.ts` lists your entry points for Laravel's Vite plugin. Laravel reads what Vite builds, so your views load the right files in development and in production. -->
[New applications](installation.md)에는 React, TypeScript, Tailwind 및 [Inertia](inertia.md)용으로 Vite가 설정되어 있습니다. 스크립트는 `resources/js`에, 스타일은 `resources/css`에 있으며, `vite.config.ts`에는 Laravel의 Vite 플러그인에 사용할 진입점이 나열되어 있습니다. Laravel은 Vite가 빌드한 결과를 읽으므로 개발 환경과 프로덕션 환경에서 뷰가 올바른 파일을 로드합니다.

<a name="running-vite"></a>
<!-- ## Running Vite -->
## Running Vite

<!-- While you work on your application, run `npm run dev`. It starts Vite's development server alongside your application, as the installation guide's section on [running the application](installation.md#running-the-application) describes. Vite watches the `resources` directory, and your open pages update as you save. If you'd rather run Vite on its own, run `npm run dev:vite`. -->
애플리케이션을 개발하는 동안 `npm run dev`를 실행하세요. 설치 가이드의 [running the application](installation.md#running-the-application) 섹션에 설명된 대로, 이 명령은 애플리케이션과 함께 Vite 개발 서버를 시작합니다. Vite는 `resources` 디렉터리를 감시하며, 저장할 때마다 열려 있는 페이지가 업데이트됩니다. Vite만 별도로 실행하려면 `npm run dev:vite`를 실행하세요.

<!-- Before you deploy, build your assets for production: -->
배포하기 전에 프로덕션용 에셋을 빌드하세요:

```shell
npm run build
```

<!-- Vite writes the build to `public/build`. The build includes a manifest that maps each source file to its versioned copy, and Laravel reads the manifest when your views load assets. Outside [debug mode](errors.md#debug-mode), Laravel reads the manifest only once, so restart your application after you rebuild. -->
Vite는 빌드 결과를 `public/build`에 저장합니다. 빌드에는 각 소스 파일을 버전이 지정된 사본에 매핑하는 매니페스트가 포함되며, Laravel은 뷰가 에셋을 로드할 때 이 매니페스트를 읽습니다. [debug mode](errors.md#debug-mode) 외부에서는 Laravel이 매니페스트를 한 번만 읽으므로, 다시 빌드한 후에는 애플리케이션을 재시작하세요.

<a name="loading-your-scripts-and-styles"></a>
<!-- ## Loading your scripts and styles -->
## Loading your scripts and styles

<!-- Vite builds your assets from entry points, which are the files your pages load directly. Each entry point imports the rest of your scripts and styles. List your entry points in the plugin's `input` option in `vite.config.ts`: -->
Vite는 페이지가 직접 로드하는 파일인 진입점에서 에셋을 빌드합니다. 각 진입점은 나머지 스크립트와 스타일을 가져옵니다. `vite.config.ts`에 있는 플러그인의 `input` 옵션에 진입점을 나열하세요:

```ts
laravel({
    input: ['resources/css/app.css', 'resources/js/app.tsx'],
}),
```

<!-- Then load the entry points in the `<head>` of your layout with `vite`. While the development server runs, `vite` writes `<script>` and `<link>` tags that point to the server. Otherwise, the tags point to your build, and include the CSS that each script imports: -->
그런 다음 `vite`을 사용하여 레이아웃의 `<head>`에서 진입점을 로드하세요. 개발 서버가 실행 중이면 `vite`는 해당 서버를 가리키는 `<script>` 및 `<link>` 태그를 작성합니다. 그렇지 않으면 태그는 빌드 결과를 가리키며, 각 스크립트가 가져오는 CSS도 포함합니다:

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
`viteReactRefresh`는 개발 서버가 실행 중일 때 React Fast Refresh를 활성화하며, 그 외에는 아무것도 렌더링하지 않습니다. `viteReactRefresh`를 `vite` 앞에 배치하고, React를 사용하지 않는다면 생략하세요. 애플리케이션에서 Inertia를 사용한다면 [root view](inertia.md#the-root-view)에서도 이 두 헬퍼로 스크립트를 로드합니다.

<!-- Until you run `npm run build` or `npm run dev`, `vite` writes an HTML comment in place of the tags and logs a warning. So if a page shows up with no styles, check whether you've built your assets yet. -->
`npm run build` 또는 `npm run dev`를 실행하기 전까지 `vite`는 태그 대신 HTML 주석을 작성하고 경고를 기록합니다. 따라서 페이지에 스타일이 적용되지 않는다면 에셋을 빌드했는지 확인하세요.

<a name="processing-static-assets"></a>
<!-- ## Processing static assets -->
## Processing static assets

<!-- Your images and fonts change from time to time too, and a versioned name lets browsers cache each version for good. Vite versions every file that your scripts, styles, or views refer to through Vite. A file in `public` that you link by its absolute path, such as `/favicon.ico`, skips Vite, and Laravel serves the file as it is. -->
이미지와 글꼴도 때때로 변경되며, 버전이 포함된 이름을 사용하면 브라우저가 각 버전을 영구적으로 캐시할 수 있습니다. Vite는 스크립트, 스타일 또는 뷰에서 Vite를 통해 참조하는 모든 파일에 버전을 부여합니다. `public`에 있는 파일을 `/favicon.ico`처럼 절대 경로로 연결하면 Vite를 거치지 않고 Laravel이 해당 파일을 그대로 제공합니다.

<a name="in-javascript-and-css"></a>
<!-- ### In JavaScript and CSS -->
### In JavaScript and CSS

<!-- When you import an image in a script, or refer to an image by a relative path in CSS, Vite puts a versioned copy in the build. For example, a page component might import the Laravel logo from `resources/images`: -->
스크립트에서 이미지를 가져오거나 CSS에서 상대 경로로 이미지를 참조하면 Vite는 버전이 부여된 복사본을 빌드에 포함합니다. 예를 들어 페이지 컴포넌트에서 `resources/images`의 Laravel 로고를 가져올 수 있습니다:

```tsx
import laravel from '../../images/laravel.svg';

export default function Welcome() {
    return <img src={laravel} alt="Laravel" />;
}
```

<!-- A relative path starts from the file that contains it, so `../../images` in a file in `resources/js/pages` points to `resources/images`. -->
상대 경로는 해당 경로가 포함된 파일을 기준으로 하므로, `resources/js/pages`에 있는 파일의 `../../images`는 `resources/images`를 가리킵니다.

<a name="in-views"></a>
<!-- ### In views -->
### In views

<!-- Your views may need versioned files too, such as a logo in your layout. A view can't import a file, so tell Vite which files your views use with the plugin's `assets` option: -->
레이아웃의 로고처럼 뷰에도 버전이 부여된 파일이 필요할 수 있습니다. 뷰는 파일을 가져올 수 없으므로 플러그인의 `assets` 옵션으로 뷰에서 사용하는 파일을 Vite에 알려주세요:

```ts
laravel({
    input: 'resources/js/app.tsx',
    assets: ['resources/images/**', 'resources/fonts/**'],
}),
```

<!-- `npm run build` now versions those files. In a view, `viteAsset` returns a file's URL, given the file's path in your application: -->
이제 `npm run build`가 해당 파일에 버전을 부여합니다. 뷰에서 `viteAsset`에 애플리케이션 내 파일 경로를 전달하면 해당 파일의 URL을 반환합니다:

```html
<img src="{{viteAsset "resources/images/logo.png"}}" alt="Acme">
```

<!-- While the development server runs, `viteAsset` returns the server's URL for the file. If the build doesn't have the file, such as a file outside `assets` or one you added since your last build, the render fails with an error that names the file. `viteAsset` doesn't need a request, so it also works in [mail views](mail.md#mail-views) and in views that jobs render. -->
개발 서버가 실행 중일 때 `viteAsset`는 해당 파일의 개발 서버 URL을 반환합니다. `assets` 외부의 파일이나 마지막 빌드 이후에 추가한 파일처럼 빌드에 해당 파일이 없다면, 파일 이름이 명시된 오류와 함께 렌더링이 실패합니다. `viteAsset`는 요청이 필요하지 않으므로 [mail views](mail.md#mail-views)와 작업이 렌더링하는 뷰에서도 작동합니다.

<a name="environment-variables"></a>
<!-- ## Environment variables -->
## Environment variables

<!-- Your scripts sometimes need a setting from your environment, such as the public key of an error tracker. Vite reads your `.env` file too, and passes the variables whose names start with `VITE_` to your scripts: -->
스크립트에 오류 추적기의 공개 키와 같은 환경 설정이 필요할 때가 있습니다. Vite는 `.env` 파일도 읽으며, 이름이 `VITE_`로 시작하는 변수를 스크립트에 전달합니다:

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
> 모든 `VITE_` 변수는 브라우저가 다운로드하는 JavaScript에 포함되므로, 절대로 비밀 값을 할당하지 마세요.

<a name="vite-in-tests"></a>
<!-- ## Vite in tests -->
## Vite in tests

<!-- Your tests don't need a build of your assets. Without a build, `vite` writes its HTML comment and `viteAsset` returns an empty URL, so your pages still render and your assertions still see their content. Both helpers log a warning when that happens. With a build, the helpers work as they do in production, so a test catches a `viteAsset` path that the build doesn't have. -->
테스트에는 에셋 빌드가 필요하지 않습니다. 빌드가 없으면 `vite`는 HTML 주석을 작성하고 `viteAsset`는 빈 URL을 반환하므로, 페이지는 여전히 렌더링되며 어설션에서도 페이지 콘텐츠를 확인할 수 있습니다. 이 경우 두 헬퍼 모두 경고를 기록합니다. 빌드가 있으면 헬퍼는 프로덕션에서와 동일하게 동작하므로, 테스트에서 빌드에 없는 `viteAsset` 경로를 잡아낼 수 있습니다.
