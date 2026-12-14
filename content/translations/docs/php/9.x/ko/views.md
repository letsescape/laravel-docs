<!-- # Views -->
# Views

- [Introduction](#introduction)
    - [Writing Views In React / Vue](#writing-views-in-react-or-vue)
- [Creating & Rendering Views](#creating-and-rendering-views)
    - [Nested View Directories](#nested-view-directories)
    - [Creating The First Available View](#creating-the-first-available-view)
    - [Determining If A View Exists](#determining-if-a-view-exists)
- [Passing Data To Views](#passing-data-to-views)
    - [Sharing Data With All Views](#sharing-data-with-all-views)
- [View Composers](#view-composers)
    - [View Creators](#view-creators)
- [Optimizing Views](#optimizing-views)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Of course, it's not practical to return entire HTML documents strings directly from your routes and controllers. Thankfully, views provide a convenient way to place all of our HTML in separate files. -->
라우트나 컨트롤러에서 완전한 HTML 문서 문자열을 직접 반환하는 것은 현실적으로 효율적이지 않습니다. 다행히도 뷰(View)를 사용하면 모든 HTML을 별도의 파일에 손쉽게 분리하여 관리할 수 있습니다.

<!-- Views separate your controller / application logic from your presentation logic and are stored in the `resources/views` directory. When using Laravel, view templates are usually written using the [Blade templating language](/docs/9.x/blade). A simple view might look something like this: -->
뷰는 컨트롤러 및 애플리케이션 로직과 화면에 보여지는 프레젠테이션 로직을 분리해줍니다. 뷰 파일은 `resources/views` 디렉터리 안에 저장하며, Laravel을 사용할 때 뷰 템플릿은 주로 [Blade templating language](/docs/9.x/blade)로 작성합니다. 예를 들어, 간단한 뷰는 다음과 같습니다.

```blade
<!-- View stored in resources/views/greeting.blade.php -->

<html>
    <body>
        <h1>Hello, {{ $name }}</h1>
    </body>
</html>
```

<!-- Since this view is stored at `resources/views/greeting.blade.php`, we may return it using the global `view` helper like so: -->
이 뷰가 `resources/views/greeting.blade.php`에 저장되어 있으므로, 아래와 같이 전역 `view` 헬퍼로 반환할 수 있습니다:

```
Route::get('/', function () {
    return view('greeting', ['name' => 'James']);
});
```

> [!NOTE]
> Blade 템플릿 작성법에 대한 자세한 내용이 궁금하다면, 전체 [Blade documentation](/docs/9.x/blade)를 참고해 시작해 보세요.

<a name="writing-views-in-react-or-vue"></a>
<!-- ### Writing Views In React / Vue -->
### Writing Views In React / Vue

<!-- Instead of writing their frontend templates in PHP via Blade, many developers have begun to prefer to write their templates using React or Vue. Laravel makes this painless thanks to [Inertia](https://inertiajs.com/), a library that makes it a cinch to tie your React / Vue frontend to your Laravel backend without the typical complexities of building an SPA. -->
많은 개발자들은 Blade를 사용한 PHP 기반 프론트엔드 템플릿 대신, React나 Vue를 활용해 템플릿을 작성하는 방식을 선호하기 시작했습니다. Laravel에서는 [Inertia](https://inertiajs.com/) 라이브러리를 통해 이러한 방식의 프론트엔드-백엔드 연동이 매우 간편하게 이루어집니다. Inertia는 일반적으로 SPA(싱글 페이지 애플리케이션)를 구축할 때 발생하는 복잡함 없이, React/Vue 프론트엔드를 Laravel 백엔드와 쉽게 연결해줍니다.

<!-- Our Breeze and Jetstream [starter kits](/docs/9.x/starter-kits) give you a great starting point for your next Laravel application powered by Inertia. In addition, the [Laravel Bootcamp](https://bootcamp.laravel.com) provides a full demonstration of building a Laravel application powered by Inertia, including examples in Vue and React. -->
Breeze와 Jetstream [starter kits](/docs/9.x/starter-kits)는 Inertia 기반의 새로운 Laravel 애플리케이션을 시작할 때 훌륭한 출발점을 제공합니다. 또한, [Laravel Bootcamp](https://bootcamp.laravel.com)에서는 Vue와 React 예제를 포함해 Inertia 기반 Laravel 애플리케이션을 구축하는 과정을 전체적으로 안내합니다.

<a name="creating-and-rendering-views"></a>
<!-- ## Creating & Rendering Views -->
## Creating & Rendering Views

<!-- You may create a view by placing a file with the `.blade.php` extension in your application's `resources/views` directory. The `.blade.php` extension informs the framework that the file contains a [Blade template](/docs/9.x/blade). Blade templates contain HTML as well as Blade directives that allow you to easily echo values, create "if" statements, iterate over data, and more. -->
뷰는 애플리케이션의 `resources/views` 디렉터리에 `.blade.php` 확장자를 가진 파일을 만들어 생성할 수 있습니다. `.blade.php` 확장자는 해당 파일이 [Blade template](/docs/9.x/blade)임을 프레임워크에 알립니다. Blade 템플릿은 HTML과 Blade 지시문을 함께 활용해 값을 바로 출력하거나 if 문 작성, 반복문 처리 등 다양한 동작을 쉽게 구현할 수 있습니다.

<!-- Once you have created a view, you may return it from one of your application's routes or controllers using the global `view` helper: -->
뷰를 만들고 나면, 애플리케이션의 라우트나 컨트롤러에서 전역 `view` 헬퍼로 아래와 같이 렌더링할 수 있습니다.

```
Route::get('/', function () {
    return view('greeting', ['name' => 'James']);
});
```

<!-- Views may also be returned using the `View` facade: -->
또는, `View` 파사드를 사용해 뷰를 반환할 수도 있습니다.

```
use Illuminate\Support\Facades\View;

return View::make('greeting', ['name' => 'James']);
```

<!-- As you can see, the first argument passed to the `view` helper corresponds to the name of the view file in the `resources/views` directory. The second argument is an array of data that should be made available to the view. In this case, we are passing the `name` variable, which is displayed in the view using [Blade syntax](/docs/9.x/blade). -->
여기서 `view` 헬퍼에 전달한 첫 번째 인자는 `resources/views` 디렉터리 내 뷰 파일의 이름에 해당하며, 두 번째 인자는 뷰에 전달할 데이터의 배열입니다. 이 예제에서는 `name` 변수를 전달하고, 뷰 안에서는 [Blade syntax](/docs/9.x/blade)으로 해당 변수를 출력합니다.

<a name="nested-view-directories"></a>
<!-- ### Nested View Directories -->
### Nested View Directories

<!-- Views may also be nested within subdirectories of the `resources/views` directory. "Dot" notation may be used to reference nested views. For example, if your view is stored at `resources/views/admin/profile.blade.php`, you may return it from one of your application's routes / controllers like so: -->
뷰 파일은 `resources/views` 디렉터리 내에서 서브디렉터리로 중첩해 저장할 수도 있습니다. 이때 뷰 이름을 참조할 때 "닷(dot) 표기법"을 사용할 수 있습니다. 예를 들어 `resources/views/admin/profile.blade.php`에 뷰 파일을 저장했다면, 라우트나 컨트롤러에서 다음과 같이 반환할 수 있습니다.

```
return view('admin.profile', $data);
```

> [!WARNING]
> 뷰 디렉터리 이름에는 `.`(닷) 문자를 사용해서는 안 됩니다.

<a name="creating-the-first-available-view"></a>
<!-- ### Creating The First Available View -->
### Creating The First Available View

<!-- Using the `View` facade's `first` method, you may create the first view that exists in a given array of views. This may be useful if your application or package allows views to be customized or overwritten: -->
`View` 파사드의 `first` 메서드를 사용하면, 여러 뷰 배열 중에서 먼저 존재하는 뷰를 반환할 수 있습니다. 이 기능은 애플리케이션이나 패키지에서 뷰를 커스터마이즈하거나 오버라이드할 수 있도록 지원할 때 유용합니다.

```
use Illuminate\Support\Facades\View;

return View::first(['custom.admin', 'admin'], $data);
```

<a name="determining-if-a-view-exists"></a>
<!-- ### Determining If A View Exists -->
### Determining If A View Exists

<!-- If you need to determine if a view exists, you may use the `View` facade. The `exists` method will return `true` if the view exists: -->
특정 뷰가 존재하는지 확인해야 할 경우, `View` 파사드의 `exists` 메서드를 이용할 수 있습니다. 뷰가 존재하면 `true`를 반환합니다.

```
use Illuminate\Support\Facades\View;

if (View::exists('emails.customer')) {
    //
}
```

<a name="passing-data-to-views"></a>
<!-- ## Passing Data To Views -->
## Passing Data To Views

<!-- As you saw in the previous examples, you may pass an array of data to views to make that data available to the view: -->
앞선 예제에서 보았듯이, 뷰에 데이터 배열을 전달해 뷰 내에서 해당 데이터를 사용할 수 있습니다.

```
return view('greetings', ['name' => 'Victoria']);
```

<!-- When passing information in this manner, the data should be an array with key / value pairs. After providing data to a view, you can then access each value within your view using the data's keys, such as `<?php echo $name; ?>`. -->
이 방식에서 전달하는 데이터는 key/value(키/값) 형태의 배열이어야 합니다. 데이터를 뷰로 전달하면, 각 키를 통해 뷰 내에서 해당 데이터를 참조할 수 있습니다. 예를 들어 `<?php echo $name; ?>` 처럼 사용할 수 있습니다.

<!-- As an alternative to passing a complete array of data to the `view` helper function, you may use the `with` method to add individual pieces of data to the view. The `with` method returns an instance of the view object so that you can continue chaining methods before returning the view: -->
또는, `view` 헬퍼 함수에 전체 데이터 배열을 전달하는 대신 체이닝 가능한 `with` 메서드로 각각의 데이터를 추가하는 방법도 있습니다. `with` 메서드는 뷰 객체의 인스턴스를 반환하므로, 반환 전에 추가 메서드 체이닝이 가능합니다:

```
return view('greeting')
            ->with('name', 'Victoria')
            ->with('occupation', 'Astronaut');
```

<a name="sharing-data-with-all-views"></a>
<!-- ### Sharing Data With All Views -->
### Sharing Data With All Views

<!-- Occasionally, you may need to share data with all views that are rendered by your application. You may do so using the `View` facade's `share` method. Typically, you should place calls to the `share` method within a service provider's `boot` method. You are free to add them to the `App\Providers\AppServiceProvider` class or generate a separate service provider to house them: -->
때때로, 애플리케이션에서 렌더링되는 모든 뷰에 데이터를 공유해야 할 때가 있습니다. 이럴 때는 `View` 파사드의 `share` 메서드를 사용하면 됩니다. 보통은 서비스 프로바이더의 `boot` 메서드에서 `share` 메서드를 호출하는 것이 좋습니다. `App\Providers\AppServiceProvider` 클래스에 추가할 수 있고, 별도의 서비스 프로바이더를 만들어서 관리해도 됩니다:

```
<?php

namespace App\Providers;

use Illuminate\Support\Facades\View;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     *
     * @return void
     */
    public function register()
    {
        //
    }

    /**
     * Bootstrap any application services.
     *
     * @return void
     */
    public function boot()
    {
        View::share('key', 'value');
    }
}
```

<a name="view-composers"></a>
<!-- ## View Composers -->
## View Composers

<!-- View composers are callbacks or class methods that are called when a view is rendered. If you have data that you want to be bound to a view each time that view is rendered, a view composer can help you organize that logic into a single location. View composers may prove particularly useful if the same view is returned by multiple routes or controllers within your application and always needs a particular piece of data. -->
뷰 컴포저(View Composer)는 뷰가 렌더링될 때마다 호출되는 콜백 함수 혹은 클래스 메서드입니다. 특정 뷰가 렌더링될 때마다 항상 특정 데이터를 바인딩하고 싶다면, 뷰 컴포저를 활용해 관련 로직을 한 곳에 정리할 수 있습니다. 특히 동일한 뷰가 여러 라우트나 컨트롤러에서 반환되고, 매번 동일한 데이터가 필요할 때 유용하게 사용할 수 있습니다.

<!-- Typically, view composers will be registered within one of your application's [service providers](/docs/9.x/providers). In this example, we'll assume that we have created a new `App\Providers\ViewServiceProvider` to house this logic. -->
일반적으로 뷰 컴포저 등록은 애플리케이션의 [service providers](/docs/9.x/providers)에서 진행합니다. 여기서는 해당 로직을 담을 새 `App\Providers\ViewServiceProvider`를 생성했다고 가정하겠습니다.

<!-- We'll use the `View` facade's `composer` method to register the view composer. Laravel does not include a default directory for class based view composers, so you are free to organize them however you wish. For example, you could create an `app/View/Composers` directory to house all of your application's view composers: -->
`View` 파사드의 `composer` 메서드를 사용해 뷰 컴포저를 등록합니다. Laravel은 클래스 기반 뷰 컴포저에 대한 기본 디렉터리를 제공하지 않으므로, 앱 구조에 맞게 자유롭게 구성하면 됩니다. 예를 들어, 전체 뷰 컴포저를 관리할 `app/View/Composers` 디렉터리를 만들어 사용할 수 있습니다.

```
<?php

namespace App\Providers;

use App\View\Composers\ProfileComposer;
use Illuminate\Support\Facades\View;
use Illuminate\Support\ServiceProvider;

class ViewServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     *
     * @return void
     */
    public function register()
    {
        //
    }

    /**
     * Bootstrap any application services.
     *
     * @return void
     */
    public function boot()
    {
        // Using class based composers...
        View::composer('profile', ProfileComposer::class);

        // Using closure based composers...
        View::composer('dashboard', function ($view) {
            //
        });
    }
}
```

> [!WARNING]
> 뷰 컴포저 등록을 위한 새로운 서비스 프로바이더를 생성한 경우, 반드시 `config/app.php` 설정 파일의 `providers` 배열에 해당 프로바이더를 추가해야 합니다.

<!-- Now that we have registered the composer, the `compose` method of the `App\View\Composers\ProfileComposer` class will be executed each time the `profile` view is being rendered. Let's take a look at an example of the composer class: -->
이렇게 컴포저를 등록했다면, 이제부터 `profile` 뷰가 렌더링될 때마다 `App\View\Composers\ProfileComposer` 클래스의 `compose` 메서드가 실행됩니다. 아래는 해당 컴포저 클래스의 예시입니다.

```
<?php

namespace App\View\Composers;

use App\Repositories\UserRepository;
use Illuminate\View\View;

class ProfileComposer
{
    /**
     * The user repository implementation.
     *
     * @var \App\Repositories\UserRepository
     */
    protected $users;

    /**
     * Create a new profile composer.
     *
     * @param  \App\Repositories\UserRepository  $users
     * @return void
     */
    public function __construct(UserRepository $users)
    {
        $this->users = $users;
    }

    /**
     * Bind data to the view.
     *
     * @param  \Illuminate\View\View  $view
     * @return void
     */
    public function compose(View $view)
    {
        $view->with('count', $this->users->count());
    }
}
```

<!-- As you can see, all view composers are resolved via the [service container](/docs/9.x/container), so you may type-hint any dependencies you need within a composer's constructor. -->
이처럼 모든 뷰 컴포저는 [service container](/docs/9.x/container)를 통해 의존성이 해결되므로, 컴포저의 생성자에서 필요한 의존성을 타입힌트로 선언할 수 있습니다.

<a name="attaching-a-composer-to-multiple-views"></a>
<!-- #### Attaching A Composer To Multiple Views -->
#### Attaching A Composer To Multiple Views

<!-- You may attach a view composer to multiple views at once by passing an array of views as the first argument to the `composer` method: -->
하나의 뷰 컴포저를 여러 뷰에 한꺼번에 연결하고 싶다면, `composer` 메서드의 첫 번째 인자에 뷰 이름 배열을 넘기면 됩니다.

```
use App\Views\Composers\MultiComposer;

View::composer(
    ['profile', 'dashboard'],
    MultiComposer::class
);
```

<!-- The `composer` method also accepts the `*` character as a wildcard, allowing you to attach a composer to all views: -->
또한, `composer` 메서드는 `*` 문자를 와일드카드로 받아, 모든 뷰에 컴포저를 적용할 수도 있습니다.

```
View::composer('*', function ($view) {
    //
});
```

<a name="view-creators"></a>
<!-- ### View Creators -->
### View Creators

<!-- View "creators" are very similar to view composers; however, they are executed immediately after the view is instantiated instead of waiting until the view is about to render. To register a view creator, use the `creator` method: -->
뷰 "크리에이터(creator)"는 뷰 컴포저와 매우 유사하지만, 뷰가 렌더링되기 직전이 아니라 뷰 인스턴스가 생성되자마자 즉시 실행된다는 점이 다릅니다. 뷰 크리에이터를 등록하려면 `creator` 메서드를 사용합니다:

```
use App\View\Creators\ProfileCreator;
use Illuminate\Support\Facades\View;

View::creator('profile', ProfileCreator::class);
```

<a name="optimizing-views"></a>
<!-- ## Optimizing Views -->
## Optimizing Views

<!-- By default, Blade template views are compiled on demand. When a request is executed that renders a view, Laravel will determine if a compiled version of the view exists. If the file exists, Laravel will then determine if the uncompiled view has been modified more recently than the compiled view. If the compiled view either does not exist, or the uncompiled view has been modified, Laravel will recompile the view. -->
기본적으로 Blade 템플릿 뷰는 필요할 때마다 컴파일됩니다. 요청 과정에서 뷰를 렌더링하게 되면, Laravel은 컴파일된 뷰 파일이 존재하는지 확인합니다. 파일이 존재하면, 원본(View) 파일이 더 최근에 수정됐는지 확인해, 필요하면 다시 컴파일합니다. 만약 컴파일된 파일이 없거나, 원본이 수정됐다면, Laravel은 뷰를 다시 컴파일합니다.

<!-- Compiling views during the request may have a small negative impact on performance, so Laravel provides the `view:cache` Artisan command to precompile all of the views utilized by your application. For increased performance, you may wish to run this command as part of your deployment process: -->
뷰가 요청 시마다 컴파일되면 성능에 약간 영향을 줄 수 있으므로, Laravel은 `view:cache` Artisan 명령어를 통해 애플리케이션에서 사용되는 모든 뷰를 미리 컴파일할 수 있도록 지원합니다. 더 빠른 퍼포먼스를 위해, 이 명령어를 배포(deploy) 과정의 일부로 실행하는 것을 권장합니다.

```shell
php artisan view:cache
```

<!-- You may use the `view:clear` command to clear the view cache: -->
뷰 캐시를 지우려면 `view:clear` 명령어를 사용할 수 있습니다:

```shell
php artisan view:clear
```
