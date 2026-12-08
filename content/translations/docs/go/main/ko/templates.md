<!-- # Templates -->
# Templates

<!--
- [Introduction](#introduction)
- [Displaying data](#displaying-data)
    - [Escaping](#escaping)
    - [Passing data to scripts](#passing-data-to-scripts)
    - [Comments](#comments)
- [Control structures](#control-structures)
    - [If statements](#if-statements)
    - [Loops](#loops)
    - [Setting variables](#setting-variables)
- [Layouts](#layouts)
    - [Named slots](#named-slots)
    - [Including views](#including-views)
- [Components](#components)
    - [Component attributes](#component-attributes)
- [Laravel's helpers](#laravels-helpers)
    - [Assets with Vite](#assets-with-vite)
    - [URLs](#urls)
    - [Forms and CSRF](#forms-and-csrf)
    - [Validation errors and old input](#validation-errors-and-old-input)
    - [Users and abilities](#users-and-abilities)
    - [Session data](#session-data)
- [Formatting values](#formatting-values)
    - [Working with lists](#working-with-lists)
    - [More formatting functions](#more-formatting-functions)
- [Functions of your own](#functions-of-your-own)
- [Catching mistakes](#catching-mistakes)
    - [Dumping values](#dumping-values)
- [What isn't supported](#what-isnt-supported)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Displaying data](#displaying-data)
    - [Escaping](#escaping)
    - [Passing data to scripts](#passing-data-to-scripts)
    - [Comments](#comments)
- [Control structures](#control-structures)
    - [If statements](#if-statements)
    - [Loops](#loops)
    - [Setting variables](#setting-variables)
- [Layouts](#layouts)
    - [Named slots](#named-slots)
    - [Including views](#including-views)
- [Components](#components)
    - [Component attributes](#component-attributes)
- [Laravel's helpers](#laravels-helpers)
    - [Assets with Vite](#assets-with-vite)
    - [URLs](#urls)
    - [Forms and CSRF](#forms-and-csrf)
    - [Validation errors and old input](#validation-errors-and-old-input)
    - [Users and abilities](#users-and-abilities)
    - [Session data](#session-data)
- [Formatting values](#formatting-values)
    - [Working with lists](#working-with-lists)
    - [More formatting functions](#more-formatting-functions)
- [Functions of your own](#functions-of-your-own)
- [Catching mistakes](#catching-mistakes)
    - [Dumping values](#dumping-values)
- [What isn't supported](#what-isnt-supported)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most pages need more than fixed HTML. For example, an orders page lists the logged-in user's orders, a sign-up form shows the errors from its last submission, and every page shares the same header and footer. Laravel's [views](views.md) are written with Go's own [`html/template`](https://pkg.go.dev/html/template) package, which escapes every value for the place it appears. The package gives you layouts, named blocks, conditions, and loops, and Laravel adds functions for the work most pages share, such as links, forms, and assets. -->
대부분의 페이지에는 고정된 HTML 이상의 것이 필요합니다. 예를 들어 주문 페이지에는 로그인한 사용자의 주문 목록이 표시되고, 회원 가입 폼에는 마지막 제출에서 발생한 오류가 표시되며, 모든 페이지는 동일한 헤더와 푸터를 공유합니다. Laravel의 [views](views.md)는 Go 자체의 [`html/template`](https://pkg.go.dev/html/template) 패키지로 작성되며, 이 패키지는 각 값이 표시되는 위치에 맞게 이스케이프 처리합니다. 이 패키지는 레이아웃, 이름이 지정된 블록, 조건문, 반복문을 제공하며, Laravel은 링크, 폼, 에셋 등 대부분의 페이지에서 공통으로 사용하는 작업을 위한 함수를 추가합니다.

<!-- This page covers what you'll use day to day. For the rest of the syntax, check out the documentation of the [`text/template`](https://pkg.go.dev/text/template) package, whose syntax `html/template` shares. -->
이 페이지에서는 일상적으로 사용할 내용을 다룹니다. 나머지 문법은 [`text/template`](https://pkg.go.dev/text/template) 패키지 문서를 참고하세요. `html/template`도 이 패키지와 문법을 공유합니다.

<!-- A view is an `.html` file in `resources/views`. Its name is its path without the extension, with dots for slashes, so `resources/views/posts/show.html` is `posts.show`. The handler gives it one value, which the view calls `.`: -->
뷰는 `resources/views`에 있는 `.html` 파일입니다. 뷰의 이름은 확장자를 제외한 경로에서 슬래시를 점으로 바꾼 것이므로, `resources/views/posts/show.html`의 이름은 `posts.show`입니다. 핸들러는 뷰에 값 하나를 전달하며, 뷰에서는 이 값을 `.`라고 부릅니다:

```html
<!-- resources/views/posts/show.html -->

<article>
    <h1>{{.Title}}</h1>
    <p>{{.Votes}} votes</p>
</article>
```

```go
return web.View("posts.show", post)
```

<a name="displaying-data"></a>
<!-- ## Displaying data -->
## Displaying data

<!-- To display a value, write it between double braces. `.` is the data the handler passed, and `.Name` reads a field or calls a method without arguments: -->
값을 표시하려면 이중 중괄호 사이에 작성하세요. `.`는 핸들러가 전달한 데이터이며, `.Name`는 필드를 읽거나 인수 없이 메서드를 호출합니다:

```html
<h1>Hello, {{.User.Name}}</h1>
<p>You have {{len .Orders}} orders, placed since {{.User.CreatedAt.Format "January 2, 2006"}}.</p>
```

<!-- A function takes its arguments after its name, separated by spaces, and parentheses group a call inside another call, as in `{{len (index .Orders 0).Items}}`. If a method returns a value and an error, the render fails when the error isn't nil. -->
함수의 인수는 함수 이름 뒤에 공백으로 구분하여 전달하며, `{{len (index .Orders 0).Items}}`처럼 다른 호출 안에 있는 호출을 괄호로 묶습니다. 메서드가 값과 오류를 반환하는 경우, 오류가 nil이 아니면 렌더링이 실패합니다.

<!-- You may also display values inside HTML attributes, such as an image's URL or its alt text. Quote the attribute's value as you would in plain HTML: -->
이미지의 URL이나 대체 텍스트처럼 HTML 속성 안에도 값을 표시할 수 있습니다. 일반 HTML에서처럼 속성값을 따옴표로 감싸세요:

```html
<img src="{{.User.AvatarURL}}" alt="{{.User.Name}}">
```

<a name="escaping"></a>
<!-- ### Escaping -->
### Escaping

<!-- Every value is escaped for the place it appears. For example, a comment that contains a `<script>` tag shows as text and never runs. A `javascript:` link that a user typed renders as `#ZgotmplZ`, which goes nowhere, and a value in a `style` attribute can't add a background image of the user's choosing. -->
모든 값은 표시되는 위치에 맞게 이스케이프 처리됩니다. 예를 들어 `<script>` 태그가 포함된 댓글은 텍스트로 표시되며 절대 실행되지 않습니다. 사용자가 입력한 `javascript:` 링크는 어디로도 이동하지 않는 `#ZgotmplZ`로 렌더링되며, `style` 속성의 값으로는 사용자가 선택한 배경 이미지를 추가할 수 없습니다.

<!-- To display HTML that you trust as it is, such as the output of your own Markdown renderer, check out the views guide's section on [passing markup](views.md#passing-markup). -->
직접 만든 Markdown 렌더러의 출력처럼 신뢰할 수 있는 HTML을 그대로 표시하려면 뷰 가이드의 [passing markup](views.md#passing-markup) 섹션을 참고하세요.

<a name="passing-data-to-scripts"></a>
<!-- ### Passing data to scripts -->
### Passing data to scripts

<!-- Sometimes a script on the page needs your handler's data, such as the points of a chart. Inside a `<script>` element, a value is written as a JavaScript value, so a slice becomes an array and a string is quoted: -->
때로는 페이지의 스크립트에 차트의 데이터 포인트처럼 핸들러의 데이터가 필요합니다. `<script>` 요소 안에서는 값이 JavaScript 값으로 작성되므로 슬라이스는 배열이 되고 문자열은 따옴표로 감싸집니다:

```html
<script>
    const points = {{.Points}};
</script>
```

<!-- For an attribute that holds JavaScript, such as Alpine's `x-data`, encode the value as JSON with `json`: -->
Alpine의 `x-data`처럼 JavaScript를 담는 속성에서는 `json`을 사용해 값을 JSON으로 인코딩하세요:

```html
<div x-data="{{json .Chart}}"></div>
```

<a name="comments"></a>
<!-- ### Comments -->
### Comments

<!-- `html/template` removes every HTML comment from a view, so `&lt;!-- ... --&gt;` never reaches the browser. When you want to leave a note for whoever edits the view next, write a template comment instead: -->
`html/template`은 뷰에서 모든 HTML 주석을 제거하므로 `<!-- ... -->`은 브라우저에 전달되지 않습니다. 다음에 뷰를 편집할 사람을 위해 메모를 남기려면 대신 템플릿 주석을 작성하세요:

```html
{{/* The public page of a published post. */}}
<h1>{{.Title}}</h1>
```

<!-- If a mail view needs Outlook's conditional comments, write them with the [`mso`](mail.md#outlook) function. -->
메일 뷰에 Outlook의 조건부 주석이 필요하면 [`mso`](mail.md#outlook) 함수를 사용해 작성하세요.

<a name="control-structures"></a>
<!-- ## Control structures -->
## Control structures

<a name="if-statements"></a>
<!-- ### If statements -->
### If statements

<!-- Most pages show something different depending on their data, such as a message for a customer who hasn't ordered anything yet. Use `if`, `else if`, and `else` to choose what to render. Comparisons are functions, so write `eq`, `ne`, `lt`, `le`, `gt`, or `ge` before the two values, and combine conditions with `and`, `or`, and `not`: -->
대부분의 페이지는 아직 아무것도 주문하지 않은 고객에게 보여 주는 메시지처럼 데이터에 따라 다른 내용을 표시합니다. `if`, `else if`, `else`를 사용해 렌더링할 내용을 선택하세요. 비교는 함수이므로 두 값 앞에 `eq`, `ne`, `lt`, `le`, `gt` 또는 `ge`을 작성하고, `and`, `or`, `not`로 조건을 결합하세요:

```html
{{if eq (len .Orders) 1}}
    <p>You have one order.</p>
{{else if gt (len .Orders) 1}}
    <p>You have {{len .Orders}} orders.</p>
{{else}}
    <p>You haven't ordered anything yet.</p>
{{end}}
```

<!-- An empty value counts as false, so `{{if .Orders}}` checks whether there are any orders, and `{{if .Notes}}` checks whether the notes aren't empty. -->
빈 값은 거짓으로 간주되므로 `{{if .Orders}}`은 주문이 있는지 확인하고, `{{if .Notes}}`은 메모가 비어 있지 않은지 확인합니다.

<!-- To render something only in one environment, such as an analytics script in production, compare the application's [environment](configuration.md) from `config`: -->
프로덕션 환경의 분석 스크립트처럼 특정 환경에서만 무언가를 렌더링하려면 `config`에서 애플리케이션의 [environment](configuration.md)을 가져와 비교하세요:

```html
{{if eq config.App.Env "production"}}
    <script defer src="/js/analytics.js"></script>
{{end}}
```

<a name="loops"></a>
<!-- ### Loops -->
### Loops

<!-- To render a list, loop over a slice, a map, or a number with `range`. Inside the loop, `.` is the current item, and `$` is still the view's data. You may name the index and the item, as in `$i, $user`, and add an `else` that renders when there's nothing to loop over: -->
목록을 렌더링하려면 `range`를 사용하여 슬라이스, 맵 또는 숫자를 대상으로 반복합니다. 반복문 안에서 `.`는 현재 항목이고, `$`는 여전히 뷰의 데이터입니다. `$i, $user`처럼 인덱스와 항목에 이름을 지정할 수 있으며, 반복할 대상이 없을 때 렌더링되는 `else`를 추가할 수 있습니다:

```html
<ul>
    {{range $i, $user := .Users}}
        <li class="{{if eq $i 0}}first{{end}}">{{$user.Name}} of {{$.Team.Name}}</li>
    {{else}}
        <li>No users yet.</li>
    {{end}}
</ul>
```

<a name="setting-variables"></a>
<!-- ### Setting variables -->
### Setting variables

<!-- When you use a value more than once, such as an order total, assign it to a variable with `:=`. `with` sets `.` to one value for its body instead, and skips the body when that value is empty: -->
주문 총액과 같은 값을 두 번 이상 사용할 때는 `:=`를 사용하여 변수에 할당합니다. 반면 `with`는 본문에서 `.`를 하나의 값으로 설정하고, 그 값이 비어 있으면 본문을 건너뜁니다:

```html
{{$total := orderTotal .Orders}}
<p>Total: {{$total}}</p>

{{with .Coupon}}<p>Coupon {{.Code}} applied.</p>{{end}}
```

<!-- `orderTotal` is a [function of your own](#functions-of-your-own). For more than a little logic, write a function, or work the value out in the handler and pass it in. -->
`orderTotal`는 [function of your own](#functions-of-your-own)입니다. 로직이 간단한 수준을 넘어서면 함수를 작성하거나 핸들러에서 값을 계산하여 전달하세요.

<a name="layouts"></a>
<!-- ## Layouts -->
## Layouts

<!-- Most pages share the same structure, such as a header, a navigation bar, and a footer. Repeating that markup in every view would mean editing every view to change it. Instead, write the structure once as a layout, and mark where each page's content goes with a `block`: -->
대부분의 페이지는 헤더, 탐색 모음, 푸터와 같은 동일한 구조를 공유합니다. 모든 뷰에서 해당 마크업을 반복하면 이를 변경할 때 모든 뷰를 수정해야 합니다. 대신 구조를 레이아웃으로 한 번만 작성하고, `block`를 사용하여 각 페이지의 콘텐츠가 들어갈 위치를 표시하세요:

```html
<!-- resources/views/layout.html -->

<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        {{head}}
        {{vite "resources/css/app.css"}}
    </head>
    <body>
        <nav><a href="/users">Users</a></nav>
        <main>
            {{block "content" .}}{{end}}
        </main>
    </body>
</html>
```

<!-- Each page then renders the layout with `template`, and fills the layout's `content` block with `define`: -->
그런 다음 각 페이지는 `template`를 사용하여 레이아웃을 렌더링하고, `define`를 사용하여 레이아웃의 `content` 블록을 채웁니다:

```html
<!-- resources/views/users/index.html -->

{{template "layout" .}}

{{define "content"}}
<ul>
    {{range .Users}}
        <li>{{.Name}}</li>
    {{end}}
</ul>
{{end}}
```

<!-- Laravel parses each view together with the files it includes, so the `content` that `users.index` defines never shows up in another page. If a page doesn't define a block, the page keeps the layout's default content for that block. -->
Laravel은 각 뷰를 해당 뷰가 포함하는 파일들과 함께 파싱하므로, `users.index`가 정의하는 `content`는 다른 페이지에 나타나지 않습니다. 페이지에서 블록을 정의하지 않으면 해당 블록에 대한 레이아웃의 기본 콘텐츠가 유지됩니다.

<!-- `head` renders the page's `<title>` through your application's title template, as in `Users · Laravel`, along with the description and social tags that the page's [head metadata](head.md) sets. The handler sets the title with `head.Merge(r, head.Head{Title: "Users"})`. -->
`head`는 애플리케이션의 제목 템플릿을 통해 페이지의 `<title>`를 `Users · Laravel`와 같이 렌더링하며, 페이지의 [head metadata](head.md)가 설정하는 설명 및 소셜 태그도 함께 렌더링합니다. 핸들러는 `head.Merge(r, head.Head{Title: "Users"})`를 사용하여 제목을 설정합니다.

<!-- A page may also set its own title by passing one to `head`, as in `{{head "Users"}}`. `head` writes its tags where you call it, so a call inside the page's `content` block would put the tags in the `<body>`. To let pages set the title, wrap the layout's `head` call in a block of its own: -->
페이지는 `{{head "Users"}}`처럼 `head`에 제목을 전달하여 자체 제목을 설정할 수도 있습니다. `head`는 호출된 위치에 태그를 작성하므로, 페이지의 `content` 블록 안에서 호출하면 태그가 `<body>`에 들어갑니다. 페이지에서 제목을 설정할 수 있도록 레이아웃의 `head` 호출을 별도의 블록으로 감싸세요:

```html
{{block "head" .}}{{head}}{{end}}
```

<!-- Then a page defines the `head` block, and may build the title from its data: -->
그런 다음 페이지에서 `head` 블록을 정의하고, 페이지의 데이터로 제목을 만들 수 있습니다:

```html
{{define "head"}}{{head (print "Orders for " .Customer.Name)}}{{end}}
```

<!-- A layout may extend another layout. For example, `resources/views/admin/layout.html` might render `layout` and define `content` as the admin menu followed by `{{block "admin" .}}{{end}}`. Each admin page then renders `admin.layout` and fills the `admin` block. -->
레이아웃은 다른 레이아웃을 확장할 수 있습니다. 예를 들어, `resources/views/admin/layout.html`에서 `layout`을 렌더링하고 `content`를 관리자 메뉴 뒤에 `{{block "admin" .}}{{end}}`이 오는 형태로 정의할 수 있습니다. 그러면 각 관리자 페이지는 `admin.layout`을 렌더링하고 `admin` 블록을 채웁니다.

<a name="named-slots"></a>
<!-- ### Named slots -->
### Named slots

<!-- Sometimes you'll want a page to fill more than one place in a layout, such as a sidebar beside the content. Give each place its own `block`, and put the default content inside the block: -->
콘텐츠 옆의 사이드바처럼 페이지에서 레이아웃의 여러 영역을 채워야 할 때가 있습니다. 각 영역에 고유한 `block`을 지정하고 블록 안에 기본 콘텐츠를 넣으세요:

```html
<aside>
    {{block "sidebar" .}}<nav><a href="/users">Users</a></nav>{{end}}
</aside>
<main>
    {{block "content" .}}{{end}}
</main>
```

<!-- A page defines only the blocks it needs to change, and the layout's defaults fill the others: -->
페이지에서는 변경해야 하는 블록만 정의하고, 나머지는 레이아웃의 기본 콘텐츠로 채웁니다:

```html
{{template "layout" .}}

{{define "sidebar"}}<p>Filter users by role.</p>{{end}}

{{define "content"}}...{{end}}
```

<a name="including-views"></a>
<!-- ### Including views -->
### Including views

<!-- Some markup repeats within a page, such as a card for each post in a list. To include one view in another, name the view with `template`, and pass it the data it needs: -->
목록의 각 게시물에 표시되는 카드처럼 페이지 안에서 반복되는 마크업이 있습니다. 한 뷰에 다른 뷰를 포함하려면 `template`으로 뷰 이름을 지정하고 필요한 데이터를 전달하세요:

```html
{{range .Posts}}
    {{template "posts.card" .}}
{{end}}
```

<!-- `template` passes one value. To pass several values, build a map with `dict`, which takes names and values in pairs: -->
`template`은 값 하나를 전달합니다. 여러 값을 전달하려면 이름과 값을 쌍으로 받는 `dict`으로 맵을 만드세요:

```html
{{template "posts.card" (dict "Post" . "Compact" true)}}
```

<a name="components"></a>
<!-- ## Components -->
## Components

<!-- Most applications repeat small pieces of markup, such as buttons and cards, across many pages. Write each piece once as a view in `resources/views/components`, and include it wherever you need it. A component that wraps other markup, such as a card around its content, takes that markup as one of its values: -->
대부분의 애플리케이션은 버튼과 카드 같은 작은 마크업 조각을 여러 페이지에서 반복해서 사용합니다. 각 조각을 `resources/views/components`에 뷰로 한 번 작성하고 필요한 곳마다 포함하세요. 콘텐츠를 감싸는 카드처럼 다른 마크업을 감싸는 컴포넌트는 해당 마크업을 값 중 하나로 받습니다:

```html
<!-- resources/views/components/card.html -->

<section class="card">
    <h2>{{.Title}}</h2>
    {{.Content}}
</section>
```

<!-- A view can't write the card's content inside the `template` call. Instead, the page writes each card's content as a block of its own, and `render` turns the block into HTML for the card to show. The block reads the data that you pass to `render`, which is the page's own data in this example: -->
뷰에서는 `template` 호출 안에 카드의 콘텐츠를 작성할 수 없습니다. 대신 페이지에서 각 카드의 콘텐츠를 별도의 블록으로 작성하면, `render`이 블록을 카드에 표시할 HTML로 변환합니다. 블록은 `render`에 전달한 데이터를 읽으며, 이 예제에서는 페이지 자체의 데이터가 이에 해당합니다:

```html
{{template "components.card" (dict "Title" "Orders" "Content" (render "orders" .))}}
{{template "components.card" (dict "Title" "Invoices" "Content" (render "invoices" .))}}

{{define "orders"}}<p>{{len .Orders}} this week</p>{{end}}
{{define "invoices"}}<p>{{len .Invoices}} unpaid</p>{{end}}
```

<!-- `render` escapes the block's values as it renders the block, so the card displays the HTML that `render` returns without escaping it again. -->
`render`는 블록을 렌더링할 때 블록의 값을 이스케이프하므로, 카드는 `render`이 반환하는 HTML을 다시 이스케이프하지 않고 표시합니다.

<a name="component-attributes"></a>
<!-- ### Component attributes -->
### Component attributes

<!-- A component often needs to accept extra HTML attributes, such as a class or a `data-` attribute. Take the attributes as a map, and write them on the component's element with `merge`, which adds the component's defaults. A `class` or `style` that the page passes adds to the default, and any other attribute the page passes replaces the default: -->
컴포넌트는 클래스나 `data-` 속성과 같은 추가 HTML 속성을 받아야 하는 경우가 많습니다. 속성을 맵으로 받아, 컴포넌트의 기본값을 추가하는 `merge`을 사용해 컴포넌트의 요소에 작성하세요. 페이지에서 전달하는 `class` 또는 `style`는 기본값에 추가되며, 페이지에서 전달하는 다른 속성은 기본값을 대체합니다:

```html
<!-- resources/views/components/button.html -->

<button {{merge .Attrs (dict "type" "button" "class" "btn")}}>{{.Label}}</button>
```

```html
{{template "components.button" (dict "Label" "Ship order" "Attrs" (dict "type" "submit" "class" "mr-2" "data-order" .ID "disabled" (not .CanShip)))}}
```

```html
<button class="btn mr-2" data-order="42" disabled type="submit">Ship order</button>
```

<!-- A value of `true` writes the bare name, as in `disabled`, and `false` leaves the attribute out. `merge` escapes each attribute's value, as `{{...}}` does. -->
값이 `true`이면 `disabled`처럼 이름만 작성하고, `false`이면 속성을 생략합니다. `merge`는 `{{...}}`와 마찬가지로 각 속성의 값을 이스케이프합니다.

<a name="laravels-helpers"></a>
<!-- ## Laravel's helpers -->
## Laravel's helpers

<!-- Laravel gives every view functions for the work most pages share, such as loading assets, linking to routes, and protecting forms. Each helper reads what it needs, such as the current request, from the render, so you don't pass the request along yourself: -->
Laravel은 에셋 로드, 라우트 연결, 폼 보호 등 대부분의 페이지에서 공통으로 수행하는 작업을 위한 함수를 모든 뷰에 제공합니다. 각 헬퍼는 현재 요청과 같이 필요한 정보를 렌더링에서 읽어 오므로, 요청을 직접 전달할 필요가 없습니다:

<!--
| Helper | What it returns |
| --- | --- |
| `{{route "posts.show" "post" 7}}` | The URL to a named route, with its parameters as names and values |
| `{{url "/about"}}` | The URL to a path |
| `{{config.App.Name}}` | A value from the application's [configuration](configuration.md) |
| `{{vendorAsset "inspire" "inspire.css"}}` | The URL of a [package's asset](packages.md#assets) |
| `{{csrfField}}` | The hidden `_token` field for a form |
| `{{csrfToken}}` | The CSRF token itself |
| `{{methodField "PUT"}}` | The hidden `_method` field that makes a form's POST act as `PUT` |
| `{{old "title"}}`, `{{old "title" .Post.Title}}` | The value the user submitted before a failed validation, or a default |
| `{{selected "rating" 3 .Book.Rating}}` | Whether an option is the field's choice, from old input or the current value |
| `{{checked "tags" "go" .Post.Tags}}` | Whether a checkbox or radio button is checked, from old input or the current value |
| `{{error "title"}}` | The field's first validation error, or `""` |
| `{{errors}}` | Every field's validation errors, in the order the form declares its fields |
| `{{session "status"}}` | A value from the session, or nothing |
| `{{user}}` | The [logged-in user](authentication.md#retrieving-the-logged-in-user), or nothing for a guest |
| `{{if auth}}`, `{{if guest}}` | Whether there's a logged-in user, or a guest |
| `{{if can (updatePost .)}}`, `{{if cannot ...}}` | Whether the user may, or may not, do what an [ability](authorization.md) decides |
| `{{template "pagination::links" .Posts}}` | A paginator's [page links](pagination.md#rendering-links-in-views) |
| `{{head}}` | The page's title, description, and social tags, from its [head metadata](head.md) |
| `{{vite "resources/js/app.tsx"}}` | The tags that load Vite entry points |
| `{{viteReactRefresh}}` | React Fast Refresh, while Vite's development server runs |
| `{{viteAsset "resources/images/logo.png"}}` | The URL of a file that [Vite](vite.md#in-views) versioned |
| `{{dict "Title" "Orders"}}`, `{{render "orders" .}}`, `{{merge ...}}` | A map, a block's HTML, and a component's attributes, for [components](#components) |
| `{{json .Chart}}` | The value as JSON |
-->
| 헬퍼 | 반환값 |
| --- | --- |
| `{{route "posts.show" "post" 7}}` | 매개변수를 이름과 값으로 지정한 명명된 라우트의 URL |
| `{{url "/about"}}` | 경로에 대한 URL |
| `{{config.App.Name}}` | 애플리케이션의 [configuration](configuration.md)에서 가져온 값 |
| `{{vendorAsset "inspire" "inspire.css"}}` | [package's asset](packages.md#assets)의 URL |
| `{{csrfField}}` | 폼의 숨겨진 `_token` 필드 |
| `{{csrfToken}}` | CSRF 토큰 자체 |
| `{{methodField "PUT"}}` | 폼의 POST가 `PUT`로 동작하게 하는 숨겨진 `_method` 필드 |
| `{{old "title"}}`, `{{old "title" .Post.Title}}` | 유효성 검사가 실패하기 전에 사용자가 제출한 값 또는 기본값 |
| `{{selected "rating" 3 .Book.Rating}}` | 이전 입력 또는 현재 값을 기준으로 옵션이 해당 필드에서 선택된 항목인지 여부 |
| `{{checked "tags" "go" .Post.Tags}}` | 이전 입력 또는 현재 값을 기준으로 체크박스나 라디오 버튼이 선택되어 있는지 여부 |
| `{{error "title"}}` | 필드의 첫 번째 유효성 검사 오류 또는 `""` |
| `{{errors}}` | 폼에 필드가 선언된 순서대로 정렬된 모든 필드의 유효성 검사 오류 |
| `{{session "status"}}` | 세션의 값 또는 아무것도 반환하지 않음 |
| `{{user}}` | [logged-in user](authentication.md#retrieving-the-logged-in-user), 게스트인 경우 아무것도 반환하지 않음 |
| `{{if auth}}`, `{{if guest}}` | 로그인한 사용자인지 또는 게스트인지 여부 |
| `{{if can (updatePost .)}}`, `{{if cannot ...}}` | [ability](authorization.md)이 결정하는 작업을 사용자가 수행할 수 있는지 또는 수행할 수 없는지 여부 |
| `{{template "pagination::links" .Posts}}` | 페이지네이터의 [page links](pagination.md#rendering-links-in-views) |
| `{{head}}` | 페이지의 [head metadata](head.md)에서 가져온 제목, 설명 및 소셜 태그 |
| `{{vite "resources/js/app.tsx"}}` | Vite 진입점을 로드하는 태그 |
| `{{viteReactRefresh}}` | Vite 개발 서버가 실행되는 동안 React Fast Refresh |
| `{{viteAsset "resources/images/logo.png"}}` | [Vite](vite.md#in-views)이 버전을 지정한 파일의 URL |
| `{{dict "Title" "Orders"}}`, `{{render "orders" .}}`, `{{merge ...}}` | [components](#components)에 사용할 맵, 블록의 HTML, 컴포넌트의 속성 |
| `{{json .Chart}}` | JSON 형식의 값 |

<!-- Every helper works in views that `web.View` renders, and in views that [`view.Render`](views.md#rendering-a-view-to-a-string) renders with a request. A [mail view](mail.md#mail-views), or a view that a job or a command renders, has no request. There, these helpers fail the render: `csrfField`, `csrfToken`, `old`, `selected`, `checked`, `error`, `errors`, `session`, `auth`, `guest`, `can`, `cannot`, and `head`. -->
모든 헬퍼는 `web.View`가 렌더링하는 뷰와 [`view.Render`](views.md#rendering-a-view-to-a-string)가 요청과 함께 렌더링하는 뷰에서 작동합니다. [mail view](mail.md#mail-views) 또는 작업이나 명령이 렌더링하는 뷰에는 요청이 없습니다. 이러한 뷰에서는 다음 헬퍼를 사용하면 렌더링이 실패합니다: `csrfField`, `csrfToken`, `old`, `selected`, `checked`, `error`, `errors`, `session`, `auth`, `guest`, `can`, `cannot`, `head`.

<!-- The other helpers still work without a request. `user` returns nothing, `route` and `url` build URLs that start with `APP_URL`, and `vite`, `viteAsset`, and `vendorAsset` need only the application. -->
다른 헬퍼는 요청 없이도 작동합니다. `user`는 아무것도 반환하지 않고, `route`와 `url`는 `APP_URL`로 시작하는 URL을 생성하며, `vite`, `viteAsset`, `vendorAsset`에는 애플리케이션만 있으면 됩니다.

<a name="assets-with-vite"></a>
<!-- ### Assets with Vite -->
### Assets with Vite

<!-- Your layout loads its scripts and styles through [Vite](vite.md). `vite` writes the `<script>` and `<link>` tags for your entry points, and `viteAsset` returns the URL of an image or font that Vite versioned: -->
레이아웃은 [Vite](vite.md)를 통해 스크립트와 스타일을 로드합니다. `vite`는 진입점에 대한 `<script>` 및 `<link>` 태그를 작성하고, `viteAsset`는 Vite가 버전을 지정한 이미지나 폰트의 URL을 반환합니다:

```html
<head>
    {{viteReactRefresh}}
    {{vite "resources/css/app.css" "resources/js/app.tsx"}}
</head>
<img src="{{viteAsset "resources/images/logo.png"}}" alt="Acme">
```

<!-- To learn how to run Vite, list your entry points, and choose the files `viteAsset` can find, check out the [asset bundling guide](vite.md). -->
Vite를 실행하고, 진입점을 나열하고, `viteAsset`가 찾을 수 있는 파일을 선택하는 방법은 [asset bundling guide](vite.md)를 참고하세요.

<a name="urls"></a>
<!-- ### URLs -->
### URLs

<!-- Writing URLs by hand means editing every view when a route's path changes. Instead, build the URL to a [named route](routing.md#named-routes) with `route`, which uses the host that the request arrived at. Give the route's parameters as names and values in pairs. A parameter that isn't in the route's path goes in the query string: -->
URL을 직접 작성하면 라우트의 경로가 바뀔 때 모든 뷰를 수정해야 합니다. 대신 요청을 수신한 호스트를 사용하는 `route`로 [named route](routing.md#named-routes)에 대한 URL을 생성하세요. 라우트의 매개변수는 이름과 값을 쌍으로 지정하세요. 라우트 경로에 없는 매개변수는 쿼리 문자열에 들어갑니다:

```html
<a href="{{route "posts.show" "post" .ID}}">{{.Title}}</a>
<a href="{{route "posts.index" "page" 2}}">Next page</a>
```

<!-- If the route doesn't exist or a parameter is missing, the render fails, so a broken link shows up as an error in your tests rather than as a dead link on your site. -->
라우트가 없거나 매개변수가 누락되면 렌더링이 실패하므로, 잘못된 링크가 사이트에서 작동하지 않는 링크로 나타나는 대신 테스트에서 오류로 드러납니다.

<!-- For a path that has no route name, such as a page that `route.View` registers, `url` builds the full URL, as in `{{url "/about"}}`. -->
`route.View`가 등록하는 페이지처럼 라우트 이름이 없는 경로의 경우, `url`가 `{{url "/about"}}`와 같이 전체 URL을 생성합니다.

<a name="forms-and-csrf"></a>
<!-- ### Forms and CSRF -->
### Forms and CSRF

<!-- Each form that posts to your application must include the [CSRF](csrf.md) token, and `csrfField` writes the hidden field that holds it. HTML forms can only send `GET` and `POST`, so a form that updates or deletes a record also adds `methodField` with the method the route expects: -->
애플리케이션에 POST 요청을 보내는 모든 폼에는 [CSRF](csrf.md) 토큰이 포함되어야 하며, `csrfField`는 이 토큰을 담는 숨겨진 필드를 작성합니다. HTML 폼은 `GET`와 `POST`만 보낼 수 있으므로, 레코드를 수정하거나 삭제하는 폼에는 라우트가 기대하는 메서드와 함께 `methodField`도 추가합니다:

```html
<form method="POST" action="{{route "posts.update" "post" .ID}}">
    {{csrfField}}
    {{methodField "PUT"}}
    ...
</form>
```

<a name="validation-errors-and-old-input"></a>
<!-- ### Validation errors and old input -->
### Validation errors and old input

<!-- After a form fails [validation](validation.md), Laravel redirects the user back to the form. `error` returns a field's first message, and `old` returns what the user typed, so the page can show both: -->
폼이 [validation](validation.md)에 실패하면 Laravel은 사용자를 해당 폼으로 다시 리디렉션합니다. `error`은 필드의 첫 번째 메시지를 반환하고, `old`는 사용자가 입력한 내용을 반환하므로 페이지에서 둘 다 표시할 수 있습니다:

```html
<label for="title">Title</label>
<input id="title" name="title" value="{{old "title"}}">

{{with error "title"}}<p class="error">{{.}}</p>{{end}}
```

<!-- Name a nested field with dots, as in `{{old "address.city"}}`. `old` never returns password fields. -->
`{{old "address.city"}}`처럼 점을 사용하여 중첩 필드의 이름을 지정하세요. `old`은 비밀번호 필드를 절대 반환하지 않습니다.

<!-- An edit form starts with the record's current values. Pass the current value to `old` as its default, whatever its type, and the field shows that value until the user submits the form. A number shows as text, and a `nil` pointer shows nothing. After a failed submission, the field shows what the user typed, and a field the user emptied stays empty: -->
수정 폼은 레코드의 현재 값으로 시작합니다. 현재 값의 타입에 관계없이 이를 `old`에 기본값으로 전달하면 사용자가 폼을 제출할 때까지 필드에 해당 값이 표시됩니다. 숫자는 텍스트로 표시되고, `nil` 포인터는 아무것도 표시하지 않습니다. 제출에 실패하면 필드에는 사용자가 입력한 내용이 표시되고, 사용자가 비운 필드는 빈 상태로 유지됩니다:

```html
<input name="title" value="{{old "title" .Book.Title}}">
<input name="pages" value="{{old "pages" .Book.Pages}}">
<textarea name="notes">{{old "notes" .Book.Notes}}</textarea>
```

<!-- Select menus and checkboxes need a little more, because each option decides on its own whether it's chosen. For a select menu, `selected` reports whether an option is the field's choice, from what the user submitted or else from the current value. For checkboxes and radio buttons, `checked` reports whether the box is checked, from the same two sources. Values match when they display as the same text, so the number `3` matches the submitted text `"3"`, and a list, such as a post's tags, matches any of its items: -->
선택 메뉴와 체크박스는 각 옵션이 선택되었는지를 개별적으로 판단하므로 처리가 조금 더 필요합니다. 선택 메뉴의 경우 `selected`은 사용자가 제출한 값 또는 제출한 값이 없으면 현재 값을 기준으로 해당 옵션이 필드에서 선택된 항목인지 알려줍니다. 체크박스와 라디오 버튼의 경우 `checked`은 동일한 두 가지 값을 기준으로 체크 여부를 알려줍니다. 값이 동일한 텍스트로 표시되면 일치하는 것으로 간주하므로 숫자 `3`는 제출된 텍스트 `"3"`와 일치하며, 게시물의 태그와 같은 목록은 그 안의 항목 중 하나와 일치하면 됩니다:

```html
<select name="rating">
    {{range $rating := 6}}
        <option value="{{$rating}}"{{if selected "rating" $rating $.Book.Rating}} selected{{end}}>{{$rating}}</option>
    {{end}}
</select>

{{range .AllTags}}
    <input type="checkbox" name="tags[]" value="{{.}}"{{if checked "tags" . $.Post.Tags}} checked{{end}}>
{{end}}
```

<!-- A single checkbox may take a `bool` as its current value. A browser sends nothing for a box that isn't checked, so put a hidden field with the same name before the box. After a failed submission, the box then stays unchecked if the user unchecked it: -->
단일 체크박스는 `bool`을 현재 값으로 받을 수 있습니다. 브라우저는 체크되지 않은 체크박스에 대해 아무것도 전송하지 않으므로, 체크박스 앞에 같은 이름의 숨겨진 필드를 배치하세요. 그러면 제출에 실패한 후에도 사용자가 체크를 해제한 체크박스는 해제된 상태로 유지됩니다:

```html
<input type="hidden" name="published" value="0">
<input type="checkbox" name="published" value="1"{{if checked "published" 1 .Post.Published}} checked{{end}}>
```

<!-- To list every message above the form, loop over `errors`. It lists the fields in the order your form's struct declares them, so the list reads top to bottom like the form: -->
폼 위에 모든 메시지를 나열하려면 `errors`을 순회하세요. 필드는 폼의 구조체에 선언된 순서대로 나열되므로 목록을 폼과 같은 순서로 위에서 아래로 읽을 수 있습니다:

```html
{{with errors}}
    <ul class="errors">
        {{range .}}{{range .Messages}}<li>{{.}}</li>{{end}}{{end}}
    </ul>
{{end}}
```

<!-- If a page has [several forms](validation.md#pages-with-several-forms) whose errors go in named bags, pass the bag's name last, as in `{{error "email" "login"}}` and `{{errors "login"}}`. To learn how to show a form's errors without a redirect, such as for a form that htmx swaps in place, check out the views guide's section on [rendering fragments](views.md#rendering-fragments). -->
페이지에 오류가 이름 있는 백에 저장되는 [several forms](validation.md#pages-with-several-forms)이 있다면, `{{error "email" "login"}}` 및 `{{errors "login"}}`처럼 백의 이름을 마지막 인수로 전달하세요. htmx가 제자리에서 교체하는 폼처럼 리디렉션 없이 폼의 오류를 표시하는 방법은 뷰 가이드의 [rendering fragments](views.md#rendering-fragments) 섹션을 참고하세요.

<a name="users-and-abilities"></a>
<!-- ### Users and abilities -->
### Users and abilities

<!-- Most layouts show something different to a logged-in user, such as their name in place of a **Log in** link. `auth` reports whether a user is logged in, and `guest` reports whether the visitor is a guest. `user` returns the logged-in user, or nothing for a guest, so `with` shows the user's name only when there is a user: -->
대부분의 레이아웃은 로그인한 사용자에게 **로그인** 링크 대신 사용자 이름을 표시하는 등 다른 내용을 보여줍니다. `auth`은 사용자가 로그인했는지 알려주고, `guest`은 방문자가 게스트인지 알려줍니다. `user`는 로그인한 사용자를 반환하고 게스트인 경우에는 아무것도 반환하지 않으므로, `with`는 사용자가 있을 때만 사용자 이름을 표시합니다:

```html
<nav>
    {{with user}}
        <span>{{.Name}}</span>
    {{else}}
        <a href="{{route "login"}}">Log in</a>
    {{end}}
</nav>
```

<!-- Some links make sense only to users who may follow them, such as **Edit** on a post that its author is reading. To show a link only to those users, pass an [ability](authorization.md) to `can`, and `cannot` does the opposite. A view can only call the functions you give it, so add your policies to `ViewFuncs` in `bootstrap/app.go`, as the section on [functions of your own](#functions-of-your-own) shows. A view's values aren't pointers, so take the post as a value and pass its address to the policy: -->
작성자가 읽고 있는 게시물의 **편집** 링크처럼, 일부 링크는 해당 링크를 이용할 권한이 있는 사용자에게만 의미가 있습니다. 그런 사용자에게만 링크를 표시하려면 [ability](authorization.md)을 `can`에 전달하세요. `cannot`은 그 반대로 동작합니다. 뷰는 제공된 함수만 호출할 수 있으므로, [functions of your own](#functions-of-your-own) 섹션에 나온 대로 `bootstrap/app.go`의 `ViewFuncs`에 정책을 추가하세요. 뷰의 값은 포인터가 아니므로 게시물을 값으로 받아 그 주소를 정책에 전달하세요:

```go
"updatePost": func(post models.Post) auth.Ability[models.User] { return policies.UpdatePost(&post) },
```

```html
{{range .Posts}}
    <article>
        <h2>{{.Title}}</h2>
        {{if can (updatePost .)}}<a href="{{route "posts.edit" "post" .ID}}">Edit</a>{{end}}
    </article>
{{end}}
```

<!-- `can` checks the ability as `auth.Can` does in a handler, so your handler doesn't need to work out which posts the user may edit. -->
`can`은 핸들러에서 `auth.Can`이 하는 것처럼 권한을 확인하므로, 핸들러에서 사용자가 어떤 게시물을 편집할 수 있는지 판단할 필요가 없습니다.

<!--
> [!WARNING]
> Hiding a link doesn't protect the action behind it. The handler for the action must still call [`auth.Authorize`](authorization.md#checking-abilities).
-->
> [!WARNING]
> 링크를 숨겨도 해당 링크가 실행하는 작업은 보호되지 않습니다. 해당 작업의 핸들러는 여전히 [`auth.Authorize`](authorization.md#checking-abilities)을 호출해야 합니다.

<a name="session-data"></a>
<!-- ### Session data -->
### Session data

<!-- After a form saves, you'll often show a status message that the redirect [flashed](responses.md#redirecting-with-flashed-session-data) to the session. `session` reads a value from the session, and returns nothing when the session has no such value, so `with` skips its body: -->
폼이 저장된 후에는 리디렉션이 세션에 [flashed](responses.md#redirecting-with-flashed-session-data)하는 상태 메시지를 표시하는 경우가 많습니다. `session`은 세션에서 값을 읽고, 세션에 해당 값이 없으면 아무것도 반환하지 않으므로 `with`은 본문을 건너뜁니다:

```html
{{with session "status"}}<div class="alert">{{.}}</div>{{end}}
```

<!-- `csrfField`, `old`, `selected`, `checked`, `error`, and `session` need a session. On routes outside the `web` middleware group, they render or return nothing. -->
`csrfField`, `old`, `selected`, `checked`, `error`, `session`에는 세션이 필요합니다. `web` 미들웨어 그룹 외부의 라우트에서는 아무것도 렌더링하거나 반환하지 않습니다.

<a name="formatting-values"></a>
<!-- ## Formatting values -->
## Formatting values

<!-- Values often need formatting before they reach the page, such as a date in your customer's format or a name in title case. Laravel gives every view the formatting functions most pages need. A function that takes options takes the value last, so you may also pass the value through a pipeline with `|`, as in `{{.Price | round 2}}`: -->
고객이 사용하는 형식의 날짜나 각 단어의 첫 글자를 대문자로 표기한 이름처럼, 값을 페이지에 표시하기 전에 형식을 지정해야 하는 경우가 많습니다. Laravel은 모든 뷰에 대부분의 페이지에서 필요한 형식 지정 함수를 제공합니다. 옵션을 받는 함수는 값을 마지막 인수로 받으므로, `{{.Price | round 2}}`처럼 `|`을 사용해 파이프라인으로 값을 전달할 수도 있습니다:

```html
<tr>
    <td>{{title .CustomerName}}</td>
    <td>{{.Status | upper}}</td>
    <td>{{date "Jan 2, 15:04" .PlacedAt}}</td>
    <td>{{forHumans .CreatedAt}}</td>
    <td>{{.Notes | default "No notes"}}</td>
</tr>
```

<!--
| Function | Result |
| --- | --- |
| `upper`, `lower` | The value's text in upper or lower case. |
| `title` | Each word capitalized: `{{title "a nice title"}}` is `A Nice Title`. |
| `date` | A `time.Time` in a [layout](https://pkg.go.dev/time#pkg-constants), `January 2, 2006` unless you give another: `{{date "Jan 2, 15:04" .PlacedAt}}`. Give a location after the layout to show it there: `{{date "Jan 2, 15:04" "America/Chicago" .PlacedAt}}`. Leave the location out for a `date` column, which holds a day rather than a moment. |
| `forHumans` | How long ago, or until, a time is: `3 minutes ago`, or `in 2 hours`. |
| `now` | The current time on the application's clock, which [time travel](testing.md#time-travel) moves in tests: `{{date "2006" now}}`. |
| `default` | A fallback for an empty value, such as `""`, `0`, `nil`, or a zero `time.Time`: `{{.Bio \| default "No bio yet."}}`. |
| `round` | A number rounded to whole numbers, or to the decimals you give: `{{round 2 .Average}}`. A [`numeric.Decimal`](database.md#dates-times-and-decimals) rounds exactly and keeps those decimals, so `{{round 2 .Price}}` of `19.5` is `19.50`. |
-->
| 함수 | 결과 |
| --- | --- |
| `upper`, `lower` | 값의 텍스트를 대문자 또는 소문자로 변환한 결과. |
| `title` | 각 단어의 첫 글자를 대문자로 변환: `{{title "a nice title"}}`은 `A Nice Title`이 됩니다. |
| `date` | `time.Time`을 [layout](https://pkg.go.dev/time#pkg-constants)로 표시하며, 다른 값을 지정하지 않으면 `January 2, 2006`를 사용합니다: `{{date "Jan 2, 15:04" .PlacedAt}}`. 특정 지역의 시간으로 표시하려면 레이아웃 뒤에 지역을 지정하세요: `{{date "Jan 2, 15:04" "America/Chicago" .PlacedAt}}`. 특정 시점이 아닌 날짜를 저장하는 `date` 열에는 지역을 지정하지 마세요. |
| `forHumans` | 특정 시점으로부터 얼마나 지났는지 또는 특정 시점까지 얼마나 남았는지: `3 minutes ago` 또는 `in 2 hours`. |
| `now` | 애플리케이션 시계의 현재 시간이며, 테스트에서는 [time travel](testing.md#time-travel)이 이를 변경합니다: `{{date "2006" now}}`. |
| `default` | `""`, `0`, `nil` 또는 0인 `time.Time`와 같은 빈 값에 사용할 대체 값: `{{.Bio \| default "No bio yet."}}`. |
| `round` | 정수 또는 지정한 소수 자릿수로 반올림한 숫자: `{{round 2 .Average}}`. [`numeric.Decimal`](database.md#dates-times-and-decimals)는 정확하게 반올림하고 해당 소수 자릿수를 유지하므로, `19.5`의 `{{round 2 .Price}}`는 `19.50`입니다. |

<!-- `date` and `forHumans` render nothing for a nil `*time.Time`, so a nullable column such as `PublishedAt` doesn't need an `if` around it. -->
`date`와 `forHumans`는 nil인 `*time.Time`에 대해 아무것도 렌더링하지 않으므로, `PublishedAt`처럼 null을 허용하는 열을 `if`로 감쌀 필요가 없습니다.

<a name="working-with-lists"></a>
<!-- ### Working with lists -->
### Working with lists

<!-- A page often needs a list in a different shape than your handler loaded it, such as orders grouped by their status. `len`, `index`, and `slice` come with `html/template`, and Laravel adds these list functions to every view: -->
페이지에서는 핸들러가 로드한 것과 다른 형태의 목록이 필요한 경우가 많습니다. 예를 들어 주문을 상태별로 그룹화해야 할 수 있습니다. `len`, `index`, `slice`는 `html/template`에 기본으로 포함되어 있으며, Laravel은 모든 뷰에 다음 목록 함수를 추가합니다:

<!--
| Function | Result |
| --- | --- |
| `list` | A list of the values you give, such as fixed options: `{{range list "UTC" "America/Chicago"}}`. |
| `join` | The items as text, joined by a separator: `{{.Tags \| join ", "}}`. |
| `first`, `last` | The first or last item, or nothing for an empty list. |
| `sort` | The items in order, or ordered by a field: `{{range sort "Name" .Users}}`. |
| `reverse`, `unique` | The items in the opposite order, or without repeats. |
| `pluck` | A field of each item: `{{pluck "Email" .Users \| join ", "}}`. |
| `groupBy` | The items in groups that share a field, each with its `Key` and its `Items`. |
| `batch` | The items in rows of a size, for a grid: `{{range batch 3 .Products}}`. |
| `sum`, `min`, `max` | The total, smallest, or largest of the numbers, or of a field: `{{sum "Total" .Orders}}`. |
| `seq` | The numbers from 1 to a last one, or from a first to a last: `{{range seq 1 5}}`. |
-->
| 함수 | 결과 |
| --- | --- |
| `list` | 고정 옵션처럼 지정한 값으로 구성된 목록: `{{range list "UTC" "America/Chicago"}}`. |
| `join` | 항목을 텍스트로 변환한 뒤 구분자로 연결한 결과: `{{.Tags \| join ", "}}`. |
| `first`, `last` | 첫 번째 또는 마지막 항목. 빈 목록이면 아무것도 반환하지 않습니다. |
| `sort` | 항목을 순서대로 또는 필드를 기준으로 정렬: `{{range sort "Name" .Users}}`. |
| `reverse`, `unique` | 순서를 반대로 바꾸거나 중복을 제거한 항목들. |
| `pluck` | 각 항목의 필드: `{{pluck "Email" .Users \| join ", "}}`. |
| `groupBy` | 필드 값이 같은 항목을 묶은 그룹으로, 각 그룹에는 해당 `Key` 및 `Items`가 포함됩니다. |
| `batch` | 그리드용으로 지정된 크기의 행으로 나눈 항목: `{{range batch 3 .Products}}`. |
| `sum`, `min`, `max` | 숫자 또는 필드 값의 합계, 최솟값 또는 최댓값: `{{sum "Total" .Orders}}`. |
| `seq` | 1부터 마지막 수까지, 또는 첫 번째 수부터 마지막 수까지의 숫자: `{{range seq 1 5}}`. |

<!-- A field may name a nested field, such as `Author.Name`, or a key of a map. Money kept as [`numeric.Decimal`](database.md#dates-times-and-decimals) works with each function, so `sum` adds amounts exactly, and `sort`, `min`, and `max` compare them as numbers. `min` and `max` of an empty list return nothing, so pair them with `default` or `with`. -->
필드는 `Author.Name` 같은 중첩 필드나 맵의 키를 가리킬 수 있습니다. [`numeric.Decimal`](database.md#dates-times-and-decimals)로 저장된 금액은 각 함수에서 사용할 수 있으므로, `sum`는 금액을 정확하게 더하고 `sort`, `min`, `max`는 이를 숫자로 비교합니다. 빈 목록에 대한 `min`와 `max`는 아무것도 반환하지 않으므로 `default` 또는 `with`와 함께 사용하세요.

<!-- For example, this orders page groups the orders by their status and shows each group's total: -->
예를 들어, 이 주문 페이지는 주문을 상태별로 그룹화하고 각 그룹의 합계를 표시합니다:

```html
{{range groupBy "Status" .Orders}}
    <h2>{{title .Key}} ({{len .Items}})</h2>
    <p>Total: {{sum "Total" .Items | round 2}}</p>
    <ul>
        {{range .Items}}<li>#{{.Number}}</li>{{end}}
    </ul>
{{end}}
```

<a name="more-formatting-functions"></a>
<!-- ### More formatting functions -->
### More formatting functions

<!-- The `str`, `number`, and `date` packages have more functions than every view gets, such as `str.Limit` for shortening a description and `number.Cents` for showing an amount of money. To use one in your views, add it to `ViewFuncs` in `bootstrap/app.go`. A generic function needs its type in brackets, as in `number.Cents[int64]`: -->
`str`, `number`, `date` 패키지에는 모든 뷰에 기본으로 제공되는 함수 외에도 설명을 줄이는 `str.Limit`, 금액을 표시하는 `number.Cents` 같은 함수가 더 있습니다. 뷰에서 이러한 함수를 사용하려면 `bootstrap/app.go`의 `ViewFuncs`에 추가하세요. 제네릭 함수에는 `number.Cents[int64]`처럼 대괄호 안에 타입을 지정해야 합니다:

```go
ViewFuncs: func(ctx context.Context) template.FuncMap {
	return template.FuncMap{
		"limit":  str.Limit,
		"plural": str.Plural,
		"cents":  number.Cents[int64],
	}
},
```

```html
<td>{{limit .Description 60}}</td>
<td>{{len .Items}} {{plural "item" (len .Items)}}</td>
<td>{{cents .TotalCents "USD"}}</td>
```

<!-- To find the other functions you may add, such as `str.Excerpt`, `number.FileSize`, and `date.ForHumans`, check out the [strings and numbers guide](strings.md) and the [dates and time guide](time.md). -->
`str.Excerpt`, `number.FileSize`, `date.ForHumans` 등 추가할 수 있는 다른 함수를 찾으려면 [strings and numbers guide](strings.md)와 [dates and time guide](time.md)를 확인하세요.

<a name="functions-of-your-own"></a>
<!-- ## Functions of your own -->
## Functions of your own

<!-- Sometimes your views need a helper that only your application has, such as one that names an order's status for your customers. A helper is an ordinary Go function that you add to the `ViewFuncs` option in `bootstrap/app.go`. `ViewFuncs` receives `ctx`, the context of each render, so a function that needs the request or the application reads it from `ctx`, as Laravel's helpers do. Data that a [middleware put on the context](views.md#sharing-data-with-all-views) is in `ctx`, too: -->
때로는 고객에게 주문 상태의 이름을 알려 주는 헬퍼처럼 애플리케이션에만 있는 헬퍼가 뷰에 필요합니다. 헬퍼는 `bootstrap/app.go`의 `ViewFuncs` 옵션에 추가하는 일반적인 Go 함수입니다. `ViewFuncs`는 각 렌더링의 컨텍스트인 `ctx`를 받으므로, 요청이나 애플리케이션이 필요한 함수는 Laravel의 헬퍼처럼 `ctx`에서 이를 읽습니다. [middleware put on the context](views.md#sharing-data-with-all-views)인 데이터도 `ctx`에 있습니다:

```go
// bootstrap/app.go
ViewFuncs: func(ctx context.Context) template.FuncMap {
	return template.FuncMap{
		"statusLabel": orders.StatusLabel,
		"team":        func() *models.Team { return shared.Team(ctx) },
	}
},
```

```html
<p>{{statusLabel .Status}}</p>
{{with team}}<span>{{.Name}}</span>{{end}}
```

<!-- If your function has the same name as one of Laravel's helpers, your views use your function instead. -->
작성한 함수의 이름이 Laravel 헬퍼 중 하나와 같으면 뷰에서는 작성한 함수를 대신 사용합니다.

<!-- A view passes each value to a function as it is, without converting it. So a function that takes a `string` fails on a named string type, such as `type Status string`, with the error "wrong type for value; expected string". To accept such values, take `any` and format the value with `fmt.Sprint`, or take your own type: -->
뷰는 각 값을 변환하지 않고 그대로 함수에 전달합니다. 따라서 `string`을 받는 함수는 `type Status string`처럼 이름이 지정된 문자열 타입을 받으면 "wrong type for value; expected string" 오류와 함께 실패합니다. 이러한 값을 받으려면 `any`를 받고 `fmt.Sprint`로 값의 형식을 지정하거나, 직접 정의한 타입을 받으세요:

```go
"title": func(value any) string { return str.Headline(fmt.Sprint(value)) },
```

<a name="catching-mistakes"></a>
<!-- ## Catching mistakes -->
## Catching mistakes

<!-- Laravel parses every view when the application starts. A view that doesn't parse, or that calls a function no one defined, stops the application with an error that names the file. -->
Laravel은 애플리케이션이 시작될 때 모든 뷰를 파싱합니다. 파싱할 수 없거나 아무도 정의하지 않은 함수를 호출하는 뷰가 있으면 파일 이름이 명시된 오류와 함께 애플리케이션이 중지됩니다.

<!-- A misspelled field or view name, such as `{{.Titel}}`, parses fine and fails only when that line renders, with a `500` that names the view and the line. A mistake in a branch that rarely runs, such as inside `{{if .Refunded}}`, can wait a long time to show up. To catch it early, give each view a [test](views.md#testing-views) that renders each of its branches. -->
`{{.Titel}}`처럼 필드나 뷰 이름의 철자가 틀려도 파싱은 정상적으로 이루어지며, 해당 줄을 렌더링할 때만 뷰와 줄을 명시하는 `500`와 함께 실패합니다. `{{if .Refunded}}` 내부처럼 드물게 실행되는 분기에 있는 실수는 드러나기까지 오랜 시간이 걸릴 수 있습니다. 이를 일찍 발견하려면 각 뷰에 모든 분기를 렌더링하는 [test](views.md#testing-views)를 작성하세요.

<a name="dumping-values"></a>
<!-- ### Dumping values -->
### Dumping values

<!-- When a view doesn't show what you expect, look at the data it has. `dump` renders a value in Go syntax inside a `<pre>` element, and puts each field on a line of its own. For a pointer, `dump` shows the value it points to, so a nullable column reads `&"Pays by ACH"`, and `{{dump user}}` shows the logged-in user's fields: -->
뷰에 예상한 내용이 표시되지 않으면 뷰가 가진 데이터를 살펴보세요. `dump`는 `<pre>` 요소 안에 값을 Go 문법으로 렌더링하고 각 필드를 별도의 줄에 표시합니다. 포인터의 경우 `dump`는 포인터가 가리키는 값을 보여주므로, null을 허용하는 열은 `&"Pays by ACH"`로 표시되며, `{{dump user}}`는 로그인한 사용자의 필드를 보여줍니다:

```html
{{dump .Invoice.LineItems}}
```

```text
[]models.LineItem{
  models.LineItem{
    ID: 8,
    Description: "Design sprint",
    Notes: &"Workshop with the founders",
    Quantity: numeric.MustParse("1.50"),
  },
}
```

<!-- `dump` renders only in [debug mode](errors.md#debug-mode), so a `dump` call that you forget in a view never shows in production. -->
`dump`는 [debug mode](errors.md#debug-mode)에서만 렌더링되므로, 뷰에서 미처 제거하지 못한 `dump` 호출은 프로덕션에 표시되지 않습니다.

<a name="what-isnt-supported"></a>
<!-- ## What isn't supported -->
## What isn't supported

<!-- A few features that you might look for in a template language aren't available in views: -->
템플릿 언어에서 기대할 만한 몇 가지 기능은 뷰에서 사용할 수 없습니다:

<!--
- **Inline content for components.** A component can't wrap markup written in place. Write the content as a block, and pass it with `render`, as [Components](#components) shows.
- **Views chosen at run time.** `template` takes a name written in the view, not a value, so a view can't pick a component from its data.
- **Stacks and rendering once.** A view can't push content into a stack that a layout displays elsewhere, or render a script only the first time a component appears. Give the layout a [named slot](#named-slots) instead.
- **Translations.** Laravel has no translation helper for views.
-->
- **컴포넌트의 인라인 콘텐츠.** 컴포넌트는 그 자리에서 작성한 마크업을 감쌀 수 없습니다. [Components](#components)에 나온 것처럼 콘텐츠를 블록으로 작성하고 `render`로 전달하세요.
- **런타임에 선택되는 뷰.** `template`는 값이 아니라 뷰에 작성된 이름을 받으므로, 뷰는 자신의 데이터에서 컴포넌트를 선택할 수 없습니다.
- **스택과 한 번만 렌더링하기.** 뷰는 레이아웃이 다른 곳에 표시하는 스택에 콘텐츠를 넣거나, 컴포넌트가 처음 나타날 때만 스크립트를 렌더링할 수 없습니다. 대신 레이아웃에 [named slot](#named-slots)를 제공하세요.
- **번역.** Laravel에는 뷰용 번역 헬퍼가 없습니다.
