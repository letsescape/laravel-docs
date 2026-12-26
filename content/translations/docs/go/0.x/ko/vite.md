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
[Vite](https://vite.dev)는 프런트엔드 빌드 도구입니다. 브라우저는 작성한 TypeScript, JSX, Tailwind CSS를 그대로 실행할 수 없으므로 소스 파일을 일반 JavaScript와 CSS로 변환해야 합니다. 개발 중에는 Vite가 즉시 변환하고 파일을 저장할 때 열려 있는 페이지를 갱신합니다. 프로덕션에서는 내용이 바뀔 때마다 이름도 바뀌는 파일로 에셋을 번들링하므로 방문자의 브라우저에 오래된 파일이 남지 않습니다.

<!-- [New applications](installation.md) come with Vite set up for React, TypeScript, Tailwind CSS, and [Inertia](inertia.md). Your scripts live in `resources/js`, your styles live in `resources/css`, and `vite.config.ts` configures Laravel's Vite plugin. Laravel reads what Vite builds, so your views load the right files in development and in production without any changes. -->
[New applications](installation.md)에는 React, TypeScript, Tailwind CSS, [Inertia](inertia.md)용 Vite 설정이 포함됩니다. 스크립트는 `resources/js`에, 스타일은 `resources/css`에 있으며 `vite.config.ts`에서 Laravel의 Vite 플러그인을 설정합니다. Laravel은 Vite의 빌드 결과를 읽으므로 뷰를 수정하지 않아도 개발 환경과 프로덕션에서 올바른 파일을 불러옵니다.

<a name="running-vite"></a>
<!-- ## Running Vite -->
## Running Vite

<!-- While you work on your application, run `laravel dev`. It starts Vite's development server alongside your application, and Vite watches the `resources` directory, so your edits to scripts and styles appear in the browser right away. Laravel also reloads the page when you save a view or when your application restarts with new code. To learn more, check out the installation guide's section on [running the application](installation.md#running-the-application). If you'd rather run Vite on its own, run `npm run dev:vite`. -->
애플리케이션을 개발할 때는 `laravel dev`를 실행하세요. 애플리케이션과 함께 Vite 개발 서버를 시작하며, Vite가 `resources` 디렉터리를 감시하므로 스크립트와 스타일의 변경 사항이 브라우저에 바로 반영됩니다. 뷰를 저장하거나 새 코드로 애플리케이션을 재시작할 때도 Laravel이 페이지를 새로고침합니다. 자세한 내용은 설치 가이드의 [running the application](installation.md#running-the-application)을 참고하세요. Vite만 실행하려면 `npm run dev:vite`를 실행하세요.

<!-- Before you deploy, build your assets for production: -->
배포 전에 프로덕션용 에셋을 빌드하세요.

```shell
npm run build
```

<!-- Vite writes the build to `public/build`. The build includes a manifest that maps each source file, such as `resources/js/app.tsx`, to its versioned copy, and Laravel reads the manifest when your views load assets. Outside [debug mode](errors.md#debug-mode), Laravel reads the manifest only once, so restart your application after you rebuild. -->
Vite는 빌드 결과를 `public/build`에 저장합니다. 빌드에는 `resources/js/app.tsx` 같은 각 소스 파일을 버전이 지정된 파일에 매핑하는 매니페스트가 포함되며, 뷰에서 에셋을 불러올 때 Laravel이 이 매니페스트를 읽습니다. [debug mode](errors.md#debug-mode) 외에는 매니페스트를 한 번만 읽으므로 다시 빌드한 후에는 애플리케이션을 재시작하세요.

<a name="loading-your-scripts-and-styles"></a>
<!-- ## Loading your scripts and styles -->
## Loading your scripts and styles

<!-- Vite builds your assets from entry points, which are the files your pages load directly. Each entry point imports the rest of your scripts and styles. New applications have two entry points, listed in the plugin's `input` option in `vite.config.ts`: -->
Vite는 페이지에서 직접 불러오는 파일인 진입점을 기준으로 에셋을 빌드합니다. 각 진입점은 나머지 스크립트와 스타일을 가져옵니다. 새 애플리케이션에는 진입점 두 개가 있으며 `vite.config.ts`의 플러그인 `input` 옵션에 나열됩니다.

```ts
laravel({
    input: ['resources/css/app.css', 'resources/js/app.tsx'],
}),
```

<!-- To load the entry points on a page, call `vite` in the `<head>` of your layout. While the development server runs, `vite` writes `<script>` and `<link>` tags that point to the server. Otherwise, the tags point to your build, and they include the CSS that each script imports: -->
페이지에서 진입점을 불러오려면 레이아웃의 `<head>`에서 `vite`를 호출하세요. 개발 서버가 실행 중이면 `vite`는 해당 서버를 가리키는 `<script>`와 `<link>` 태그를 생성합니다. 그 외에는 빌드 결과를 가리키며 각 스크립트가 가져오는 CSS도 포함합니다.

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
`viteReactRefresh`는 컴포넌트의 상태를 유지하면서 그 자리에서 갱신하는 React Fast Refresh를 활성화합니다. 개발 서버가 실행 중일 때만 스크립트를 생성하며 반드시 `vite` 앞에 있어야 합니다. React를 사용하지 않으면 생략하세요. Inertia를 사용하는 애플리케이션의 [root view](inertia.md#the-root-view)도 같은 두 헬퍼로 스크립트를 불러옵니다.

<!--
> [!NOTE]
> Until you run `npm run build` or start the development server, `vite` writes an HTML comment in place of the tags and logs a warning. If a page shows up with no styles, check whether you've built your assets yet.
-->
> [!NOTE]
> `npm run build`을 실행하거나 개발 서버를 시작하기 전까지 `vite`는 태그 대신 HTML 주석을 출력하고 경고를 로그에 기록합니다. 페이지에 스타일이 적용되지 않는다면 에셋을 빌드했는지 확인하세요.

<a name="processing-static-assets"></a>
<!-- ## Processing static assets -->
## Processing static assets

<!-- Your images and fonts change from time to time, too, and a versioned name lets browsers cache each version for good. Vite versions every file that your scripts, styles, or views refer to through Vite. A file in `public` that you link by its absolute path, such as `/favicon.ico`, skips Vite, and Laravel serves the file as it is. -->
이미지와 폰트도 때때로 바뀌므로 이름에 버전을 붙이면 브라우저가 각 버전을 계속 캐시할 수 있습니다. Vite는 스크립트, 스타일 또는 뷰에서 Vite를 통해 참조하는 모든 파일에 버전을 지정합니다. `/favicon.ico`처럼 절대 경로로 연결하는 `public`의 파일은 Vite를 거치지 않고 Laravel이 그대로 제공합니다.

<a name="in-javascript-and-css"></a>
<!-- ### In JavaScript and CSS -->
### In JavaScript and CSS

<!-- When you import an image in a script, or refer to an image by a relative path in CSS, Vite puts a versioned copy in the build. For example, a page component might import the Laravel logo from `resources/images`: -->
스크립트에서 이미지를 가져오거나 CSS에서 상대 경로로 이미지를 참조하면 Vite는 버전이 지정된 복사본을 빌드에 넣습니다. 예를 들어 페이지 컴포넌트에서 `resources/images`의 Laravel 로고를 가져올 수 있습니다.

```tsx
import laravel from '../../images/laravel.svg';

export default function Welcome() {
    return <img src={laravel} alt="Laravel" />;
}
```

<!-- A relative path starts from the file that contains it, so `../../images` in a file in `resources/js/pages` points to `resources/images`. -->
상대 경로는 해당 경로가 작성된 파일을 기준으로 하므로 `resources/js/pages`에 있는 파일의 `../../images`는 `resources/images`를 가리킵니다.

<a name="in-views"></a>
<!-- ### In views -->
### In views

<!-- Your views may need versioned files too, such as a logo in your layout. A view can't import a file the way a script does, so tell Vite which files your views use with the plugin's `assets` option: -->
레이아웃의 로고처럼 뷰에도 버전이 지정된 파일이 필요할 수 있습니다. 뷰는 스크립트처럼 파일을 가져올 수 없으므로 플러그인의 `assets` 옵션으로 뷰에서 사용하는 파일을 Vite에 알려주세요.

```ts
laravel({
    input: ['resources/css/app.css', 'resources/js/app.tsx'],
    assets: ['resources/images/**', 'resources/fonts/**'],
}),
```

<!-- The next `npm run build` versions those files. In a view, `viteAsset` returns a file's URL, given the file's path in your application: -->
다음에 `npm run build`를 실행하면 해당 파일에 버전이 지정됩니다. 뷰에서 `viteAsset`에 애플리케이션 내 파일 경로를 전달하면 파일의 URL을 반환합니다.

```html
<img src="{{viteAsset "resources/images/logo.png"}}" alt="Acme">
```

<!-- While the development server runs, `viteAsset` returns the server's URL for the file. If the build doesn't have the file, such as a file outside `assets` or one you added since your last build, the render fails with an error that names the file. `viteAsset` doesn't need a request, so it also works in [mail views](mail.md#mail-views) and in views that jobs render. -->
개발 서버가 실행 중이면 `viteAsset`은 해당 파일의 개발 서버 URL을 반환합니다. `assets`에 포함되지 않은 파일이나 마지막 빌드 이후 추가한 파일처럼 빌드 결과에 파일이 없으면 파일명을 포함한 오류와 함께 렌더링이 실패합니다. `viteAsset`에는 요청이 필요하지 않으므로 [mail views](mail.md#mail-views)와 잡이 렌더링하는 뷰에서도 동작합니다.

<a name="serving-assets-from-a-cdn"></a>
<!-- ## Serving assets from a CDN -->
## Serving assets from a CDN

<!-- To serve your Vite build from a CDN, set `ASSET_URL` both where you run `npm run build` and where your application runs: -->
CDN에서 Vite 빌드를 제공하려면 `npm run build`를 실행하는 곳과 애플리케이션이 실행되는 곳 모두에서 `ASSET_URL`을 설정합니다:

```ini
ASSET_URL=https://cdn.example.com
```

<!-- Then upload `public/build` to the CDN as `/build`, and keep the manifest on your server too. Your pages load each file from the CDN: -->
그런 다음 `public/build`를 CDN에 `/build`로 업로드하고 서버에도 매니페스트를 유지합니다. 페이지는 각 파일을 CDN에서 불러옵니다:

```text
https://cdn.example.com/build/assets/app-4f2a.js
```

<!-- The CDN must allow cross-origin requests from your application, or browsers won't run your scripts. -->
CDN에서 애플리케이션의 교차 출처 요청을 허용해야 합니다. 그렇지 않으면 브라우저가 스크립트를 실행하지 않습니다.

<a name="environment-variables"></a>
<!-- ## Environment variables -->
## Environment variables

<!-- Your scripts sometimes need a setting from your environment, such as the public key of an error tracker. Vite reads your `.env` file too, and passes the variables whose names start with `VITE_` to your scripts: -->
스크립트에 오류 추적 도구의 공개 키 같은 환경 설정값이 필요할 수 있습니다. Vite도 `.env` 파일을 읽으며 이름이 `VITE_`로 시작하는 변수를 스크립트에 전달합니다.

```ini
VITE_SENTRY_DSN=https://4f2a9c1b@o1.ingest.sentry.io/7
```

<!-- Your scripts read each variable from `import.meta.env`: -->
스크립트에서는 `import.meta.env`에서 각 변수를 읽습니다.

```ts
const dsn = import.meta.env.VITE_SENTRY_DSN;
```

<!--
> [!WARNING]
> Every `VITE_` variable ends up in the JavaScript that browsers download, so never put a secret in one.
-->
> [!WARNING]
> 모든 `VITE_` 변수는 브라우저가 다운로드하는 JavaScript에 포함되므로 절대로 비밀 정보를 넣지 마세요.

<a name="content-security-policy"></a>
<!-- ## Content Security Policy -->
## Content Security Policy

<!-- A [Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP) tells the browser which scripts a page may run. For example, if an attacker slips a `<script>` tag into a comment or a profile, the browser refuses to run it. A strict policy allows only the tags that carry the response's nonce, a random value that changes with every request. -->
[Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP)는 페이지에서 실행할 수 있는 스크립트를 브라우저에 알려줍니다. 예를 들어 공격자가 댓글이나 프로필에 `<script>` 태그를 삽입하면 브라우저가 실행을 거부합니다. 엄격한 정책은 응답의 nonce가 포함된 태그만 허용하며, nonce는 요청마다 바뀌는 임의의 값입니다.

<!-- To give each request a nonce, write a middleware that makes one with `rand.Text` from `crypto/rand`, passes it to `vite.WithCSPNonce`, and allows the same nonce in the response's `Content-Security-Policy` header: -->
각 요청에 nonce를 부여하려면 `crypto/rand`의 `rand.Text`로 값을 생성하고 `vite.WithCSPNonce`에 전달한 다음 응답의 `Content-Security-Policy` 헤더에서 같은 nonce를 허용하는 미들웨어를 작성하세요.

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
그다음 `bootstrap/app.go`의 `Middleware` 옵션에서 [global middleware](middleware.md#global-middleware)에 `security.ContentSecurityPolicy`를 추가하세요.

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Global.Append(security.ContentSecurityPolicy{})
},
```

<!-- The tags that `vite` and `viteReactRefresh` write now carry the nonce, as in `<script type="module" src="/build/assets/app-4f2a.js" nonce="...">`, so your pages and your Inertia root view keep loading their scripts. Laravel's built-in error pages put the nonce on their inline styles and scripts too. With `'strict-dynamic'`, the browser also runs the scripts that your entry points import. -->
이제 `vite`와 `viteReactRefresh`이 출력하는 태그에 `<script type="module" src="/build/assets/app-4f2a.js" nonce="...">`와 같이 nonce가 포함되므로 페이지와 Inertia 루트 뷰에서 스크립트를 계속 로드할 수 있습니다. Laravel의 기본 제공 오류 페이지도 인라인 스타일과 스크립트에 nonce를 추가합니다. `'strict-dynamic'`를 사용하면 브라우저가 진입점에서 import하는 스크립트도 실행합니다.

<!-- A script you write in a view needs the nonce as well, such as a script in your layout that applies the visitor's dark theme before the page draws. `cspNonce` returns the request's nonce in any view: -->
뷰에 직접 작성한 스크립트에도 nonce가 필요합니다. 예를 들어 페이지가 그려지기 전에 방문자의 다크 테마를 적용하는 레이아웃의 스크립트가 이에 해당합니다. `cspNonce`는 모든 뷰에서 요청의 nonce를 반환합니다:

```html
<script nonce="{{cspNonce}}">
    document.documentElement.classList.toggle('dark', localStorage.theme === 'dark');
</script>
```

<!-- In a handler or a middleware, `vite.CSPNonce(r)` returns the same nonce. -->
핸들러나 미들웨어에서는 `vite.CSPNonce(r)`이 같은 nonce를 반환합니다.

<a name="subresource-integrity"></a>
<!-- ### Subresource integrity -->
### Subresource integrity

<!-- [Subresource Integrity](https://developer.mozilla.org/en-US/docs/Web/Security/Subresource_Integrity) makes the browser check that each script and stylesheet it loads is the file your build made. If someone changes a copy of the file on a server or on its way to the browser, the browser refuses to run it. Vite's manifest doesn't hold the hashes that the browser checks, but the `vite-plugin-manifest-sri` plugin adds them. Install the plugin: -->
[Subresource Integrity](https://developer.mozilla.org/en-US/docs/Web/Security/Subresource_Integrity)는 브라우저가 불러오는 각 스크립트와 스타일시트가 빌드에서 생성된 파일인지 확인하도록 합니다. 누군가 서버나 브라우저로 전송되는 과정에서 파일을 변경하면 브라우저가 실행을 거부합니다. Vite의 매니페스트에는 브라우저가 검사하는 해시가 없지만 `vite-plugin-manifest-sri` 플러그인이 이를 추가합니다. 플러그인을 설치하세요.

```shell
npm install --save-dev vite-plugin-manifest-sri
```

<!-- Then add the plugin to `vite.config.ts`: -->
그다음 `vite.config.ts`에 플러그인을 추가하세요.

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
다음에 `npm run build`를 실행하면 `vite`가 생성하는 각 태그에 `<script type="module" src="/build/assets/app-4f2a.js" integrity="sha384-...">`처럼 파일의 `integrity` 속성이 포함됩니다. 개발 서버가 실행 중일 때는 저장할 때마다 서버의 파일이 바뀌므로 태그에 `integrity` 속성이 없습니다.

<a name="vite-in-tests"></a>
<!-- ## Vite in tests -->
## Vite in tests

<!-- Your tests don't need a build of your assets. Without a build, `vite` writes its HTML comment and `viteAsset` returns an empty URL, so your pages still render and your assertions still see their content. Both helpers log a warning when that happens. -->
테스트에는 에셋 빌드가 필요하지 않습니다. 빌드 결과가 없으면 `vite`는 HTML 주석을 생성하고 `viteAsset`은 빈 URL을 반환하므로 페이지는 계속 렌더링되며 단언에서도 내용을 확인할 수 있습니다. 이때 두 헬퍼 모두 경고를 기록합니다.

<!-- If you've built your assets, the helpers work as they do in production. So when a page's `viteAsset` path isn't in the build, the page fails to render in your test too, which catches a typo in the path before your visitors see a broken image. -->
에셋을 빌드했다면 헬퍼는 프로덕션에서와 동일하게 동작합니다. 따라서 페이지의 `viteAsset` 경로가 빌드에 없으면 테스트에서도 페이지 렌더링이 실패하므로 방문자에게 깨진 이미지가 표시되기 전에 경로의 오타를 찾을 수 있습니다.
