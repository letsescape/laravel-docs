<!-- # Laravel Mix -->
# Laravel Mix

- [Introduction](#introduction)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- [Laravel Mix](https://github.com/laravel-mix/laravel-mix), a package developed by [Laracasts](https://laracasts.com) creator Jeffrey Way, provides a fluent API for defining [webpack](https://webpack.js.org) build steps for your Laravel application using several common CSS and JavaScript pre-processors. -->
[Laravel Mix](https://github.com/laravel-mix/laravel-mix)는 [Laracasts](https://laracasts.com)의 창립자인 Jeffrey Way가 개발한 패키지로, [webpack](https://webpack.js.org)과 함께 사용할 때 Laravel 애플리케이션의 빌드 과정을 간결하게 정의할 수 있는 직관적인 API를 제공합니다. 이로써 다양한 CSS 및 JavaScript 전처리기를 쉽게 사용할 수 있습니다.

<!-- In other words, Mix makes it a cinch to compile and minify your application's CSS and JavaScript files. Through simple method chaining, you can fluently define your asset pipeline. For example: -->
즉, Mix는 애플리케이션의 CSS와 JavaScript 파일을 컴파일하고 압축하는 작업을 매우 쉽게 만들어 줍니다. 간단한 메서드 체이닝을 통해 자산 파이프라인을 자연스럽게 정의할 수 있습니다. 예를 들어:

```js
mix.js('resources/js/app.js', 'public/js')
    .postCss('resources/css/app.css', 'public/css');
```

<!-- If you've ever been confused and overwhelmed about getting started with webpack and asset compilation, you will love Laravel Mix. However, you are not required to use it while developing your application; you are free to use any asset pipeline tool you wish, or even none at all. -->
만약 webpack과 자산 컴파일을 시작하는 과정에서 혼란스럽고 어려움을 느꼈다면 Laravel Mix가 매우 유용할 것입니다. 그러나 애플리케이션 개발 시 반드시 Mix를 사용해야 하는 것은 아니며, 원하는 어떤 자산 파이프라인 도구든지, 또는 아예 사용하지 않아도 자유롭게 선택할 수 있습니다.

> [!NOTE]
> 현재는 새로운 Laravel 설치 시 Vite가 Laravel Mix를 대체하였습니다. Mix 관련 공식 문서는 [official Laravel Mix](https://laravel-mix.com/)에서 확인할 수 있습니다. 만약 Vite로 전환하고 싶다면, [Vite migration guide](https://github.com/laravel/vite-plugin/blob/main/UPGRADE.md#migrating-from-laravel-mix-to-vite)를 참고하시기 바랍니다.
