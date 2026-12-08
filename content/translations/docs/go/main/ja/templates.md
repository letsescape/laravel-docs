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
ほとんどのページには、固定のHTMLだけでは足りません。たとえば、注文ページにはログイン中のユーザーの注文を一覧表示し、ユーザー登録フォームには前回の送信時のエラーを表示し、すべてのページで同じヘッダーとフッターを共有します。Laravelの[views](views.md)はGo標準の[`html/template`](https://pkg.go.dev/html/template)パッケージで記述され、このパッケージはすべての値をその出現箇所に応じてエスケープします。このパッケージはレイアウト、名前付きブロック、条件分岐、ループを提供し、Laravelはリンク、フォーム、アセットなど、ほとんどのページに共通する処理のための関数を追加します。

<!-- This page covers what you'll use day to day. For the rest of the syntax, check out the documentation of the [`text/template`](https://pkg.go.dev/text/template) package, whose syntax `html/template` shares. -->
このページでは、日常的に使う機能を説明します。その他の構文については、[`text/template`](https://pkg.go.dev/text/template)パッケージのドキュメントを参照してください。`html/template`も同じ構文を使用します。

<!-- A view is an `.html` file in `resources/views`. Its name is its path without the extension, with dots for slashes, so `resources/views/posts/show.html` is `posts.show`. The handler gives it one value, which the view calls `.`: -->
ビューは、`resources/views`内の`.html`ファイルです。その名前は、パスから拡張子を除き、スラッシュをドットに置き換えたものなので、`resources/views/posts/show.html`は`posts.show`になります。ハンドラーはビューに1つの値を渡し、ビューではその値を`.`と呼びます。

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
値を表示するには、二重の波括弧で囲んで記述します。`.`はハンドラーが渡したデータで、`.Name`はフィールドを読み取るか、引数なしでメソッドを呼び出します。

```html
<h1>Hello, {{.User.Name}}</h1>
<p>You have {{len .Orders}} orders, placed since {{.User.CreatedAt.Format "January 2, 2006"}}.</p>
```

<!-- A function takes its arguments after its name, separated by spaces, and parentheses group a call inside another call, as in `{{len (index .Orders 0).Items}}`. If a method returns a value and an error, the render fails when the error isn't nil. -->
関数の引数は、その名前の後にスペースで区切って指定します。別の呼び出しの中にある呼び出しは、`{{len (index .Orders 0).Items}}`のように丸括弧でまとめます。メソッドが値とエラーを返す場合、エラーがnilでなければレンダリングは失敗します。

<!-- You may also display values inside HTML attributes, such as an image's URL or its alt text. Quote the attribute's value as you would in plain HTML: -->
画像のURLや代替テキストなど、HTML属性の中にも値を表示できます。通常のHTMLと同様に、属性値を引用符で囲んでください。

```html
<img src="{{.User.AvatarURL}}" alt="{{.User.Name}}">
```

<a name="escaping"></a>
<!-- ### Escaping -->
### Escaping

<!-- Every value is escaped for the place it appears. For example, a comment that contains a `<script>` tag shows as text and never runs. A `javascript:` link that a user typed renders as `#ZgotmplZ`, which goes nowhere, and a value in a `style` attribute can't add a background image of the user's choosing. -->
すべての値は、その出現箇所に応じてエスケープされます。たとえば、`<script>`タグを含むコメントはテキストとして表示され、実行されることはありません。ユーザーが入力した`javascript:`リンクは、どこにも移動しない`#ZgotmplZ`としてレンダリングされ、`style`属性内の値によってユーザーが選んだ背景画像が追加されることもありません。

<!-- To display HTML that you trust as it is, such as the output of your own Markdown renderer, check out the views guide's section on [passing markup](views.md#passing-markup). -->
独自の Markdown レンダラーの出力など、信頼できる HTML をそのまま表示するには、ビューガイドの [passing markup](views.md#passing-markup) に関するセクションを参照してください。

<a name="passing-data-to-scripts"></a>
<!-- ### Passing data to scripts -->
### Passing data to scripts

<!-- Sometimes a script on the page needs your handler's data, such as the points of a chart. Inside a `<script>` element, a value is written as a JavaScript value, so a slice becomes an array and a string is quoted: -->
ページ内のスクリプトで、グラフのデータ点など、ハンドラーのデータが必要になることがあります。`<script>` 要素内では、値は JavaScript の値として書き込まれるため、スライスは配列になり、文字列は引用符で囲まれます。

```html
<script>
    const points = {{.Points}};
</script>
```

<!-- For an attribute that holds JavaScript, such as Alpine's `x-data`, encode the value as JSON with `json`: -->
Alpine の `x-data` など、JavaScript を保持する属性では、`json` を使って値を JSON にエンコードします。

```html
<div x-data="{{json .Chart}}"></div>
```

<a name="comments"></a>
<!-- ### Comments -->
### Comments

<!-- `html/template` removes every HTML comment from a view, so `&lt;!-- ... --&gt;` never reaches the browser. When you want to leave a note for whoever edits the view next, write a template comment instead: -->
`html/template` はビューからすべての HTML コメントを削除するため、`<!-- ... -->` がブラウザーに届くことはありません。次にビューを編集する人にメモを残したい場合は、代わりにテンプレートコメントを書きます。

```html
{{/* The public page of a published post. */}}
<h1>{{.Title}}</h1>
```

<!-- If a mail view needs Outlook's conditional comments, write them with the [`mso`](mail.md#outlook) function. -->
メール用ビューで Outlook の条件付きコメントが必要な場合は、[`mso`](mail.md#outlook) 関数を使って記述してください。

<a name="control-structures"></a>
<!-- ## Control structures -->
## Control structures

<a name="if-statements"></a>
<!-- ### If statements -->
### If statements

<!-- Most pages show something different depending on their data, such as a message for a customer who hasn't ordered anything yet. Use `if`, `else if`, and `else` to choose what to render. Comparisons are functions, so write `eq`, `ne`, `lt`, `le`, `gt`, or `ge` before the two values, and combine conditions with `and`, `or`, and `not`: -->
ほとんどのページは、まだ何も注文していない顧客へのメッセージなど、データに応じて異なる内容を表示します。`if`、`else if`、`else` を使って、何をレンダリングするかを選択します。比較は関数なので、2 つの値の前に `eq`、`ne`、`lt`、`le`、`gt`、または `ge` を書き、`and`、`or`、`not` で条件を組み合わせます。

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
空の値は偽として扱われるため、`{{if .Orders}}` は注文があるかどうかを確認し、`{{if .Notes}}` はメモが空でないかどうかを確認します。

<!-- To render something only in one environment, such as an analytics script in production, compare the application's [environment](configuration.md) from `config`: -->
本番環境での分析スクリプトなど、特定の環境でのみ何かをレンダリングするには、`config` から取得したアプリケーションの [environment](configuration.md) を比較します。

```html
{{if eq config.App.Env "production"}}
    <script defer src="/js/analytics.js"></script>
{{end}}
```

<a name="loops"></a>
<!-- ### Loops -->
### Loops

<!-- To render a list, loop over a slice, a map, or a number with `range`. Inside the loop, `.` is the current item, and `$` is still the view's data. You may name the index and the item, as in `$i, $user`, and add an `else` that renders when there's nothing to loop over: -->
リストを表示するには、`range`を使ってスライス、マップ、または数値をループ処理します。ループ内では、`.`が現在の項目を表し、`$`は引き続きビューのデータを表します。`$i, $user`のようにインデックスと項目に名前を付け、ループ対象がない場合に表示する`else`を追加できます:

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
注文の合計など、同じ値を複数回使う場合は、`:=`で変数に代入します。一方、`with`はその本体内で`.`をある値に設定し、その値が空の場合は本体をスキップします:

```html
{{$total := orderTotal .Orders}}
<p>Total: {{$total}}</p>

{{with .Coupon}}<p>Coupon {{.Code}} applied.</p>{{end}}
```

<!-- `orderTotal` is a [function of your own](#functions-of-your-own). For more than a little logic, write a function, or work the value out in the handler and pass it in. -->
`orderTotal`は[function of your own](#functions-of-your-own)です。少し複雑なロジックが必要な場合は、関数を書くか、ハンドラー内で値を計算して渡してください。

<a name="layouts"></a>
<!-- ## Layouts -->
## Layouts

<!-- Most pages share the same structure, such as a header, a navigation bar, and a footer. Repeating that markup in every view would mean editing every view to change it. Instead, write the structure once as a layout, and mark where each page's content goes with a `block`: -->
ほとんどのページは、ヘッダー、ナビゲーションバー、フッターなど、共通の構造を持っています。すべてのビューに同じマークアップを繰り返し記述すると、それを変更するためにすべてのビューを編集する必要があります。代わりに、その構造をレイアウトとして一度だけ記述し、各ページのコンテンツを配置する場所を`block`で指定します:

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
各ページでは、`template`でレイアウトを表示し、`define`でレイアウトの`content`ブロックを埋めます:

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
Laravelは各ビューを、そのビューがインクルードするファイルと一緒に解析するため、`users.index`が定義する`content`が別のページに表示されることはありません。ページでブロックを定義していない場合、そのブロックにはレイアウトのデフォルトのコンテンツが保持されます。

<!-- `head` renders the page's `<title>` through your application's title template, as in `Users · Laravel`, along with the description and social tags that the page's [head metadata](head.md) sets. The handler sets the title with `head.Merge(r, head.Head{Title: "Users"})`. -->
`head`は、アプリケーションのタイトルテンプレートを使って、`Users · Laravel`のようにページの`<title>`を出力し、ページの[head metadata](head.md)で設定された説明とソーシャルタグも出力します。ハンドラーは`head.Merge(r, head.Head{Title: "Users"})`でタイトルを設定します。

<!-- A page may also set its own title by passing one to `head`, as in `{{head "Users"}}`. `head` writes its tags where you call it, so a call inside the page's `content` block would put the tags in the `<body>`. To let pages set the title, wrap the layout's `head` call in a block of its own: -->
ページは、`{{head "Users"}}`のように`head`にタイトルを渡して、独自のタイトルを設定することもできます。`head`は呼び出された場所にタグを書き込むため、ページの`content`ブロック内で呼び出すと、タグが`<body>`内に配置されます。ページでタイトルを設定できるようにするには、レイアウトの`head`呼び出しを専用のブロックで囲みます:

```html
{{block "head" .}}{{head}}{{end}}
```

<!-- Then a page defines the `head` block, and may build the title from its data: -->
次に、ページで `head` ブロックを定義し、そのデータからタイトルを組み立てることもできます。

```html
{{define "head"}}{{head (print "Orders for " .Customer.Name)}}{{end}}
```

<!-- A layout may extend another layout. For example, `resources/views/admin/layout.html` might render `layout` and define `content` as the admin menu followed by `{{block "admin" .}}{{end}}`. Each admin page then renders `admin.layout` and fills the `admin` block. -->
レイアウトは別のレイアウトを拡張できます。たとえば、`resources/views/admin/layout.html` で `layout` をレンダリングし、`content` を管理メニューの後に `{{block "admin" .}}{{end}}` が続くものとして定義できます。各管理ページでは、`admin.layout` をレンダリングし、`admin` ブロックの内容を指定します。

<a name="named-slots"></a>
<!-- ### Named slots -->
### Named slots

<!-- Sometimes you'll want a page to fill more than one place in a layout, such as a sidebar beside the content. Give each place its own `block`, and put the default content inside the block: -->
コンテンツの横にあるサイドバーなど、レイアウト内の複数の箇所にページから内容を指定したい場合があります。各箇所に専用の `block` を用意し、ブロック内にデフォルトの内容を配置します。

```html
<aside>
    {{block "sidebar" .}}<nav><a href="/users">Users</a></nav>{{end}}
</aside>
<main>
    {{block "content" .}}{{end}}
</main>
```

<!-- A page defines only the blocks it needs to change, and the layout's defaults fill the others: -->
ページでは変更が必要なブロックだけを定義し、それ以外にはレイアウトのデフォルトの内容が使われます。

```html
{{template "layout" .}}

{{define "sidebar"}}<p>Filter users by role.</p>{{end}}

{{define "content"}}...{{end}}
```

<a name="including-views"></a>
<!-- ### Including views -->
### Including views

<!-- Some markup repeats within a page, such as a card for each post in a list. To include one view in another, name the view with `template`, and pass it the data it needs: -->
一覧の各投稿を表示するカードなど、ページ内で繰り返されるマークアップがあります。あるビューを別のビューに含めるには、`template` でビューの名前を指定し、必要なデータを渡します。

```html
{{range .Posts}}
    {{template "posts.card" .}}
{{end}}
```

<!-- `template` passes one value. To pass several values, build a map with `dict`, which takes names and values in pairs: -->
`template` は値を1つ渡します。複数の値を渡すには、名前と値をペアで受け取る `dict` を使ってマップを作成します。

```html
{{template "posts.card" (dict "Post" . "Compact" true)}}
```

<a name="components"></a>
<!-- ## Components -->
## Components

<!-- Most applications repeat small pieces of markup, such as buttons and cards, across many pages. Write each piece once as a view in `resources/views/components`, and include it wherever you need it. A component that wraps other markup, such as a card around its content, takes that markup as one of its values: -->
ほとんどのアプリケーションでは、ボタンやカードなどの小さなマークアップを多くのページで繰り返し使います。各部分を `resources/views/components` 内のビューとして一度だけ記述し、必要な場所で読み込みます。コンテンツを囲むカードのように、ほかのマークアップを囲むコンポーネントは、そのマークアップを値の1つとして受け取ります。

```html
<!-- resources/views/components/card.html -->

<section class="card">
    <h2>{{.Title}}</h2>
    {{.Content}}
</section>
```

<!-- A view can't write the card's content inside the `template` call. Instead, the page writes each card's content as a block of its own, and `render` turns the block into HTML for the card to show. The block reads the data that you pass to `render`, which is the page's own data in this example: -->
ビューでは、`template` の呼び出し内にカードの内容を記述できません。その代わりに、ページで各カードの内容を個別のブロックとして記述し、`render` がそのブロックをカードに表示するHTMLに変換します。ブロックは `render` に渡されたデータを読み取ります。この例では、ページ自体のデータです。

```html
{{template "components.card" (dict "Title" "Orders" "Content" (render "orders" .))}}
{{template "components.card" (dict "Title" "Invoices" "Content" (render "invoices" .))}}

{{define "orders"}}<p>{{len .Orders}} this week</p>{{end}}
{{define "invoices"}}<p>{{len .Invoices}} unpaid</p>{{end}}
```

<!-- `render` escapes the block's values as it renders the block, so the card displays the HTML that `render` returns without escaping it again. -->
`render` はブロックをレンダリングするときにブロック内の値をエスケープするため、カードは `render` が返す HTML を再度エスケープせずに表示します。

<a name="component-attributes"></a>
<!-- ### Component attributes -->
### Component attributes

<!-- A component often needs to accept extra HTML attributes, such as a class or a `data-` attribute. Take the attributes as a map, and write them on the component's element with `merge`, which adds the component's defaults. A `class` or `style` that the page passes adds to the default, and any other attribute the page passes replaces the default: -->
コンポーネントでは、クラスや `data-` 属性など、追加の HTML 属性を受け取る必要がよくあります。属性をマップとして受け取り、コンポーネントのデフォルト値を追加する `merge` を使って、コンポーネントの要素に書き込みます。ページが渡す `class` または `style` はデフォルト値に追加され、それ以外の属性はデフォルト値を置き換えます。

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
値が `true` の場合は、`disabled` のように属性名だけを書き込み、`false` の場合は属性を省略します。`merge` は、`{{...}}` と同様に各属性の値をエスケープします。

<a name="laravels-helpers"></a>
<!-- ## Laravel's helpers -->
## Laravel's helpers

<!-- Laravel gives every view functions for the work most pages share, such as loading assets, linking to routes, and protecting forms. Each helper reads what it needs, such as the current request, from the render, so you don't pass the request along yourself: -->
Laravel はすべてのビューに、アセットの読み込み、ルートへのリンク、フォームの保護など、ほとんどのページに共通する処理のための関数を提供します。各ヘルパーは、現在のリクエストなど、必要な情報をレンダリングから読み取るため、リクエストを自分で渡す必要はありません。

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
| ヘルパー | 戻り値 |
| --- | --- |
| `{{route "posts.show" "post" 7}}` | パラメータを名前と値で指定した、名前付きルートへの URL |
| `{{url "/about"}}` | パスへのURL |
| `{{config.App.Name}}` | アプリケーションの[configuration](configuration.md)から取得した値 |
| `{{vendorAsset "inspire" "inspire.css"}}` | [package's asset](packages.md#assets)のURL |
| `{{csrfField}}` | フォーム用の非表示の `_token` フィールド |
| `{{csrfToken}}` | CSRFトークンそのもの |
| `{{methodField "PUT"}}` | フォームの POST を `PUT` として動作させる非表示の `_method` フィールド |
| `{{old "title"}}`, `{{old "title" .Post.Title}}` | バリデーションが失敗する前にユーザーが送信した値、またはデフォルト値 |
| `{{selected "rating" 3 .Book.Rating}}` | 以前の入力または現在の値に基づいて、選択肢がそのフィールドで選択されているかどうか |
| `{{checked "tags" "go" .Post.Tags}}` | 以前の入力または現在の値に基づいて、チェックボックスまたはラジオボタンが選択されているかどうか |
| `{{error "title"}}` | フィールドの最初のバリデーションエラー、または `""` |
| `{{errors}}` | フォームでフィールドが宣言されている順に並んだ、すべてのフィールドのバリデーションエラー |
| `{{session "status"}}` | セッションの値、または何も返さない |
| `{{user}}` | [logged-in user](authentication.md#retrieving-the-logged-in-user)。ゲストの場合は何も返しません |
| `{{if auth}}`, `{{if guest}}` | ログイン済みのユーザーがいるかどうか、またはゲストかどうか |
| `{{if can (updatePost .)}}`, `{{if cannot ...}}` | [ability](authorization.md) が判断する操作をユーザーが実行できるか、または実行できないか |
| `{{template "pagination::links" .Posts}}` | ペジネーターの[page links](pagination.md#rendering-links-in-views) |
| `{{head}}` | ページの [head metadata](head.md) から取得したタイトル、説明、ソーシャルタグ |
| `{{vite "resources/js/app.tsx"}}` | Vite エントリーポイントを読み込むタグ |
| `{{viteReactRefresh}}` | Vite の開発サーバーの実行中は React Fast Refresh |
| `{{viteAsset "resources/images/logo.png"}}` | [Vite](vite.md#in-views) がバージョン管理したファイルの URL |
| `{{dict "Title" "Orders"}}`, `{{render "orders" .}}`, `{{merge ...}}` | [components](#components) 用のマップ、ブロックの HTML、コンポーネントの属性 |
| `{{json .Chart}}` | JSON 形式の値 |

<!-- Every helper works in views that `web.View` renders, and in views that [`view.Render`](views.md#rendering-a-view-to-a-string) renders with a request. A [mail view](mail.md#mail-views), or a view that a job or a command renders, has no request. There, these helpers fail the render: `csrfField`, `csrfToken`, `old`, `selected`, `checked`, `error`, `errors`, `session`, `auth`, `guest`, `can`, `cannot`, and `head`. -->
すべてのヘルパーは、`web.View` がレンダリングするビューと、[`view.Render`](views.md#rendering-a-view-to-a-string) がリクエストを伴ってレンダリングするビューで動作します。[mail view](mail.md#mail-views) や、ジョブまたはコマンドがレンダリングするビューには、リクエストがありません。その場合、次のヘルパーを使うとレンダリングが失敗します：`csrfField`、`csrfToken`、`old`、`selected`、`checked`、`error`、`errors`、`session`、`auth`、`guest`、`can`、`cannot`、`head`。

<!-- The other helpers still work without a request. `user` returns nothing, `route` and `url` build URLs that start with `APP_URL`, and `vite`, `viteAsset`, and `vendorAsset` need only the application. -->
ほかのヘルパーは、リクエストがなくても動作します。`user` は何も返さず、`route` と `url` は `APP_URL` で始まる URL を生成し、`vite`、`viteAsset`、`vendorAsset` はアプリケーションだけを必要とします。

<a name="assets-with-vite"></a>
<!-- ### Assets with Vite -->
### Assets with Vite

<!-- Your layout loads its scripts and styles through [Vite](vite.md). `vite` writes the `<script>` and `<link>` tags for your entry points, and `viteAsset` returns the URL of an image or font that Vite versioned: -->
レイアウトは [Vite](vite.md) を通じてスクリプトとスタイルを読み込みます。`vite` はエントリーポイントの `<script>` タグと `<link>` タグを出力し、`viteAsset` は Vite がバージョン管理した画像やフォントの URL を返します：

```html
<head>
    {{viteReactRefresh}}
    {{vite "resources/css/app.css" "resources/js/app.tsx"}}
</head>
<img src="{{viteAsset "resources/images/logo.png"}}" alt="Acme">
```

<!-- To learn how to run Vite, list your entry points, and choose the files `viteAsset` can find, check out the [asset bundling guide](vite.md). -->
Vite の実行方法、エントリーポイントの指定方法、`viteAsset` が見つけられるファイルの選択方法については、[asset bundling guide](vite.md) を参照してください。

<a name="urls"></a>
<!-- ### URLs -->
### URLs

<!-- Writing URLs by hand means editing every view when a route's path changes. Instead, build the URL to a [named route](routing.md#named-routes) with `route`, which uses the host that the request arrived at. Give the route's parameters as names and values in pairs. A parameter that isn't in the route's path goes in the query string: -->
URL を手書きすると、ルートのパスが変わるたびにすべてのビューを編集する必要があります。代わりに、リクエストを受信したホストを使用する `route` で、[named route](routing.md#named-routes) への URL を生成します。ルートのパラメーターは、名前と値のペアで指定してください。ルートのパスに含まれないパラメーターは、クエリ文字列に入ります：

```html
<a href="{{route "posts.show" "post" .ID}}">{{.Title}}</a>
<a href="{{route "posts.index" "page" 2}}">Next page</a>
```

<!-- If the route doesn't exist or a parameter is missing, the render fails, so a broken link shows up as an error in your tests rather than as a dead link on your site. -->
ルートが存在しない場合やパラメーターが欠けている場合はレンダリングが失敗するため、リンク切れはサイト上の無効なリンクとしてではなく、テストのエラーとして現れます。

<!-- For a path that has no route name, such as a page that `route.View` registers, `url` builds the full URL, as in `{{url "/about"}}`. -->
`route.View` が登録するページなど、ルート名のないパスでは、`{{url "/about"}}` のように `url` が完全な URL を生成します。

<a name="forms-and-csrf"></a>
<!-- ### Forms and CSRF -->
### Forms and CSRF

<!-- Each form that posts to your application must include the [CSRF](csrf.md) token, and `csrfField` writes the hidden field that holds it. HTML forms can only send `GET` and `POST`, so a form that updates or deletes a record also adds `methodField` with the method the route expects: -->
アプリケーションに POST する各フォームには [CSRF](csrf.md) トークンを含める必要があり、`csrfField` はそのトークンを格納する隠しフィールドを出力します。HTML フォームは `GET` と `POST` しか送信できないため、レコードを更新または削除するフォームには、ルートが想定するメソッドを指定した `methodField` も追加します：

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
フォームが[validation](validation.md)に失敗すると、Laravel はユーザーをフォームにリダイレクトします。`error`はフィールドの最初のメッセージを返し、`old`はユーザーが入力した内容を返すため、ページには両方を表示できます:

```html
<label for="title">Title</label>
<input id="title" name="title" value="{{old "title"}}">

{{with error "title"}}<p class="error">{{.}}</p>{{end}}
```

<!-- Name a nested field with dots, as in `{{old "address.city"}}`. `old` never returns password fields. -->
ネストされたフィールドの名前は、`{{old "address.city"}}`のようにドットで区切ります。`old`がパスワードフィールドを返すことはありません。

<!-- An edit form starts with the record's current values. Pass the current value to `old` as its default, whatever its type, and the field shows that value until the user submits the form. A number shows as text, and a `nil` pointer shows nothing. After a failed submission, the field shows what the user typed, and a field the user emptied stays empty: -->
編集フォームには、最初にレコードの現在の値が表示されます。型にかかわらず、現在の値を`old`にデフォルト値として渡すと、ユーザーがフォームを送信するまで、その値がフィールドに表示されます。数値はテキストとして表示され、`nil`ポインターの場合は何も表示されません。送信に失敗すると、フィールドにはユーザーが入力した内容が表示され、ユーザーが空にしたフィールドは空のままになります:

```html
<input name="title" value="{{old "title" .Book.Title}}">
<input name="pages" value="{{old "pages" .Book.Pages}}">
<textarea name="notes">{{old "notes" .Book.Notes}}</textarea>
```

<!-- Select menus and checkboxes need a little more, because each option decides on its own whether it's chosen. For a select menu, `selected` reports whether an option is the field's choice, from what the user submitted or else from the current value. For checkboxes and radio buttons, `checked` reports whether the box is checked, from the same two sources. Values match when they display as the same text, so the number `3` matches the submitted text `"3"`, and a list, such as a post's tags, matches any of its items: -->
選択メニューとチェックボックスでは、各選択肢が選択されているかどうかを個別に判断するため、もう少し処理が必要です。選択メニューでは、`selected`がユーザーの送信内容、または現在の値に基づいて、その選択肢がフィールドで選択されているかどうかを返します。チェックボックスとラジオボタンでは、`checked`が同じ2つの情報源に基づいて、チェックされているかどうかを返します。値は、同じテキストとして表示される場合に一致するため、数値の`3`は送信されたテキストの`"3"`と一致します。また、投稿のタグなどのリストは、そのいずれかの項目と一致します:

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
単一のチェックボックスでは、現在の値として`bool`を受け取ることができます。ブラウザーはチェックされていないチェックボックスについては何も送信しないため、同じ名前の隠しフィールドをチェックボックスの前に配置します。こうすると、送信に失敗した後も、ユーザーがチェックを外していれば、チェックボックスはチェックされていない状態を維持します:

```html
<input type="hidden" name="published" value="0">
<input type="checkbox" name="published" value="1"{{if checked "published" 1 .Post.Published}} checked{{end}}>
```

<!-- To list every message above the form, loop over `errors`. It lists the fields in the order your form's struct declares them, so the list reads top to bottom like the form: -->
すべてのメッセージをフォームの上に一覧表示するには、`errors`をループ処理します。フィールドはフォームの構造体で宣言された順序で列挙されるため、一覧をフォームと同じように上から下へ読むことができます:

```html
{{with errors}}
    <ul class="errors">
        {{range .}}{{range .Messages}}<li>{{.}}</li>{{end}}{{end}}
    </ul>
{{end}}
```

<!-- If a page has [several forms](validation.md#pages-with-several-forms) whose errors go in named bags, pass the bag's name last, as in `{{error "email" "login"}}` and `{{errors "login"}}`. To learn how to show a form's errors without a redirect, such as for a form that htmx swaps in place, check out the views guide's section on [rendering fragments](views.md#rendering-fragments). -->
ページに、エラーが名前付きバッグに格納される[several forms](validation.md#pages-with-several-forms)がある場合は、`{{error "email" "login"}}`や`{{errors "login"}}`のように、バッグ名を最後に渡します。htmx がその場で置き換えるフォームなどで、リダイレクトせずにフォームのエラーを表示する方法については、ビューガイドの[rendering fragments](views.md#rendering-fragments)のセクションを参照してください。

<a name="users-and-abilities"></a>
<!-- ### Users and abilities -->
### Users and abilities

<!-- Most layouts show something different to a logged-in user, such as their name in place of a **Log in** link. `auth` reports whether a user is logged in, and `guest` reports whether the visitor is a guest. `user` returns the logged-in user, or nothing for a guest, so `with` shows the user's name only when there is a user: -->
ほとんどのレイアウトでは、ログイン済みのユーザーには、**ログイン**リンクの代わりに名前を表示するなど、異なる内容を表示します。`auth`はユーザーがログインしているかどうかを返し、`guest`は訪問者がゲストかどうかを返します。`user`はログイン済みのユーザーを返し、ゲストの場合は何も返さないため、`with`はユーザーが存在する場合にのみユーザー名を表示します:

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
投稿の著者がその投稿を読んでいるときの**編集**リンクのように、アクセスできるユーザーにだけ意味のあるリンクもあります。そのようなユーザーにだけリンクを表示するには、[ability](authorization.md)を`can`に渡します。`cannot`はその逆の動作をします。ビューは与えられた関数しか呼び出せないため、[functions of your own](#functions-of-your-own)のセクションで示すように、`bootstrap/app.go`の`ViewFuncs`にポリシーを追加してください。ビューの値はポインターではないため、投稿を値として受け取り、そのアドレスをポリシーに渡します:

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
`can`は、ハンドラー内の`auth.Can`と同じように権限を確認するため、ユーザーがどの投稿を編集できるかをハンドラーで判断する必要はありません。

<!--
> [!WARNING]
> Hiding a link doesn't protect the action behind it. The handler for the action must still call [`auth.Authorize`](authorization.md#checking-abilities).
-->
> [!WARNING]
> リンクを非表示にしても、そのリンク先のアクションは保護されません。そのアクションのハンドラーでは、引き続き[`auth.Authorize`](authorization.md#checking-abilities)を呼び出す必要があります。

<a name="session-data"></a>
<!-- ### Session data -->
### Session data

<!-- After a form saves, you'll often show a status message that the redirect [flashed](responses.md#redirecting-with-flashed-session-data) to the session. `session` reads a value from the session, and returns nothing when the session has no such value, so `with` skips its body: -->
フォームの保存後には、リダイレクトがセッションに[flashed](responses.md#redirecting-with-flashed-session-data)したステータスメッセージを表示することがよくあります。`session`はセッションから値を読み取り、該当する値がセッションにない場合は何も返さないため、`with`はその本体をスキップします:

```html
{{with session "status"}}<div class="alert">{{.}}</div>{{end}}
```

<!-- `csrfField`, `old`, `selected`, `checked`, `error`, and `session` need a session. On routes outside the `web` middleware group, they render or return nothing. -->
`csrfField`、`old`、`selected`、`checked`、`error`、`session`にはセッションが必要です。`web`ミドルウェアグループに属さないルートでは、何も描画せず、何も返しません。

<a name="formatting-values"></a>
<!-- ## Formatting values -->
## Formatting values

<!-- Values often need formatting before they reach the page, such as a date in your customer's format or a name in title case. Laravel gives every view the formatting functions most pages need. A function that takes options takes the value last, so you may also pass the value through a pipeline with `|`, as in `{{.Price | round 2}}`: -->
値は、顧客の形式に合わせた日付やタイトルケースの名前など、ページに表示される前に書式設定が必要になることがよくあります。Laravelは、ほとんどのページで必要となる書式設定関数をすべてのビューに提供します。オプションを受け取る関数は値を最後に受け取るため、`{{.Price | round 2}}`のように、`|`を使ってパイプライン経由で値を渡すこともできます:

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
| 関数 | 結果 |
| --- | --- |
| `upper`, `lower` | 値のテキストを大文字または小文字にしたもの。 |
| `title` | 各単語の先頭を大文字に変換: `{{title "a nice title"}}` は `A Nice Title` になります。 |
| `date` | [layout](https://pkg.go.dev/time#pkg-constants)で表した`time.Time`。別のものを指定しない限り、`January 2, 2006`: `{{date "Jan 2, 15:04" .PlacedAt}}`。そのロケーションで表示するには、レイアウトの後にロケーションを指定します: `{{date "Jan 2, 15:04" "America/Chicago" .PlacedAt}}`。時点ではなく日付を保持する`date`列の場合は、ロケーションを省略します。 |
| `forHumans` | ある時刻からどれくらい経過したか、またはその時刻まであとどれくらいか: `3 minutes ago`、または`in 2 hours`。 |
| `now` | アプリケーションのクロックの現在時刻。テストでは [time travel](testing.md#time-travel) がこの時刻を変更します: `{{date "2006" now}}`。 |
| `default` | `""`、`0`、`nil`、ゼロ値の `time.Time` などの空の値に対するフォールバック: `{{.Bio \| default "No bio yet."}}`。 |
| `round` | 整数、または指定した小数桁数に丸めた数値: `{{round 2 .Average}}`。[`numeric.Decimal`](database.md#dates-times-and-decimals) は正確に丸め、その小数桁数を保持するため、`19.5` の `{{round 2 .Price}}` は `19.50` になります。 |

<!-- `date` and `forHumans` render nothing for a nil `*time.Time`, so a nullable column such as `PublishedAt` doesn't need an `if` around it. -->
`date` と `forHumans` は、`*time.Time` が nil の場合は何も表示しないため、`PublishedAt` のような NULL 許容カラムを `if` で囲む必要はありません。

<a name="working-with-lists"></a>
<!-- ### Working with lists -->
### Working with lists

<!-- A page often needs a list in a different shape than your handler loaded it, such as orders grouped by their status. `len`, `index`, and `slice` come with `html/template`, and Laravel adds these list functions to every view: -->
ページでは、ステータス別にグループ化された注文など、ハンドラが読み込んだものとは異なる形のリストが必要になることがよくあります。`len`、`index`、`slice` は `html/template` に含まれており、Laravel は次のリスト関数をすべてのビューに追加します。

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
| 関数 | 結果 |
| --- | --- |
| `list` | 固定の選択肢など、指定した値のリスト: `{{range list "UTC" "America/Chicago"}}`。 |
| `join` | 区切り文字で連結した各項目のテキスト: `{{.Tags \| join ", "}}`。 |
| `first`, `last` | 最初または最後の要素。空のリストの場合は何も返しません。 |
| `sort` | 順に並べた項目、またはフィールドで並べ替えた項目: `{{range sort "Name" .Users}}`。 |
| `reverse`, `unique` | 項目を逆順に並べたもの、または重複を除いたもの。 |
| `pluck` | 各項目のフィールド: `{{pluck "Email" .Users \| join ", "}}`。 |
| `groupBy` | フィールドを共有する項目をグループ化したもの。各グループには、その `Key` と `Items` が含まれます。 |
| `batch` | グリッド用に、指定したサイズの行に項目を分割します: `{{range batch 3 .Products}}`。 |
| `sum`, `min`, `max` | 数値またはフィールドの合計、最小値、最大値: `{{sum "Total" .Orders}}`。 |
| `seq` | 1から最後の数まで、または最初の数から最後の数までの数値: `{{range seq 1 5}}`。 |

<!-- A field may name a nested field, such as `Author.Name`, or a key of a map. Money kept as [`numeric.Decimal`](database.md#dates-times-and-decimals) works with each function, so `sum` adds amounts exactly, and `sort`, `min`, and `max` compare them as numbers. `min` and `max` of an empty list return nothing, so pair them with `default` or `with`. -->
フィールドには、`Author.Name`のようなネストされたフィールドや、マップのキーを指定できます。[`numeric.Decimal`](database.md#dates-times-and-decimals)として保持される金額は各関数で扱えるため、`sum`は金額を正確に加算し、`sort`、`min`、`max`は数値として比較します。空のリストに対する`min`と`max`は何も返さないため、`default`または`with`と組み合わせてください。

<!-- For example, this orders page groups the orders by their status and shows each group's total: -->
たとえば、この注文ページでは、注文をステータスごとにグループ化し、各グループの合計を表示します。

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
`str`、`number`、`date`パッケージには、すべてのビューで使える関数以外にも、説明を短くする`str.Limit`や金額を表示する`number.Cents`などの関数があります。ビューで使うには、`bootstrap/app.go`の`ViewFuncs`に追加してください。ジェネリック関数には、`number.Cents[int64]`のように角括弧内に型を指定する必要があります。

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
追加できるその他の関数（`str.Excerpt`、`number.FileSize`、`date.ForHumans`など）については、[strings and numbers guide](strings.md)と[dates and time guide](time.md)を参照してください。

<a name="functions-of-your-own"></a>
<!-- ## Functions of your own -->
## Functions of your own

<!-- Sometimes your views need a helper that only your application has, such as one that names an order's status for your customers. A helper is an ordinary Go function that you add to the `ViewFuncs` option in `bootstrap/app.go`. `ViewFuncs` receives `ctx`, the context of each render, so a function that needs the request or the application reads it from `ctx`, as Laravel's helpers do. Data that a [middleware put on the context](views.md#sharing-data-with-all-views) is in `ctx`, too: -->
ビューでは、注文のステータスを顧客向けの名前で表すものなど、アプリケーション固有のヘルパーが必要になることがあります。ヘルパーは、`bootstrap/app.go`の`ViewFuncs`オプションに追加する通常のGo関数です。`ViewFuncs`は各レンダリングのコンテキストである`ctx`を受け取るため、リクエストやアプリケーションを必要とする関数は、Laravelのヘルパーと同様に`ctx`からそれを読み取ります。[middleware put on the context](views.md#sharing-data-with-all-views)であるデータも`ctx`にあります。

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
作成した関数がLaravelのヘルパーと同じ名前の場合、ビューでは代わりにその関数が使われます。

<!-- A view passes each value to a function as it is, without converting it. So a function that takes a `string` fails on a named string type, such as `type Status string`, with the error "wrong type for value; expected string". To accept such values, take `any` and format the value with `fmt.Sprint`, or take your own type: -->
ビューは各値を変換せず、そのまま関数に渡します。そのため、`string`を受け取る関数に`type Status string`のような名前付き文字列型を渡すと、「wrong type for value; expected string」というエラーで失敗します。このような値を受け取るには、`any`を受け取って`fmt.Sprint`で値をフォーマットするか、独自の型を受け取るようにしてください。

```go
"title": func(value any) string { return str.Headline(fmt.Sprint(value)) },
```

<a name="catching-mistakes"></a>
<!-- ## Catching mistakes -->
## Catching mistakes

<!-- Laravel parses every view when the application starts. A view that doesn't parse, or that calls a function no one defined, stops the application with an error that names the file. -->
Laravelはアプリケーションの起動時にすべてのビューを解析します。解析できないビューや、定義されていない関数を呼び出すビューがあると、ファイル名を示すエラーが発生し、アプリケーションが停止します。

<!-- A misspelled field or view name, such as `{{.Titel}}`, parses fine and fails only when that line renders, with a `500` that names the view and the line. A mistake in a branch that rarely runs, such as inside `{{if .Refunded}}`, can wait a long time to show up. To catch it early, give each view a [test](views.md#testing-views) that renders each of its branches. -->
`{{.Titel}}` のようにフィールド名やビュー名のスペルを間違えても、構文解析は正常に行われ、その行がレンダリングされたときに初めて失敗し、ビューと行を示す `500` が発生します。`{{if .Refunded}}` の内側など、めったに実行されない分岐にある間違いは、発覚するまでに長い時間がかかることがあります。早期に検出するには、各ビューに、そのすべての分岐をレンダリングする [test](views.md#testing-views) を用意してください。

<a name="dumping-values"></a>
<!-- ### Dumping values -->
### Dumping values

<!-- When a view doesn't show what you expect, look at the data it has. `dump` renders a value in Go syntax inside a `<pre>` element, and puts each field on a line of its own. For a pointer, `dump` shows the value it points to, so a nullable column reads `&"Pays by ACH"`, and `{{dump user}}` shows the logged-in user's fields: -->
ビューに期待どおりの内容が表示されない場合は、そのビューが持つデータを確認してください。`dump` は、`<pre>` 要素内に値を Go の構文でレンダリングし、各フィールドをそれぞれ別の行に配置します。ポインターの場合、`dump` は参照先の値を表示するため、NULL を許容するカラムは `&"Pays by ACH"` と表示され、`{{dump user}}` はログイン中のユーザーのフィールドを表示します。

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
`dump` は [debug mode](errors.md#debug-mode) でのみレンダリングされるため、ビュー内に `dump` の呼び出しを残し忘れても、本番環境では表示されません。

<a name="what-isnt-supported"></a>
<!-- ## What isn't supported -->
## What isn't supported

<!-- A few features that you might look for in a template language aren't available in views: -->
テンプレート言語に求めるかもしれない機能のうち、次のものはビューでは利用できません。

<!--
- **Inline content for components.** A component can't wrap markup written in place. Write the content as a block, and pass it with `render`, as [Components](#components) shows.
- **Views chosen at run time.** `template` takes a name written in the view, not a value, so a view can't pick a component from its data.
- **Stacks and rendering once.** A view can't push content into a stack that a layout displays elsewhere, or render a script only the first time a component appears. Give the layout a [named slot](#named-slots) instead.
- **Translations.** Laravel has no translation helper for views.
-->
- **コンポーネントのインラインコンテンツ。** コンポーネントは、その場に記述されたマークアップを囲むことができません。[Components](#components) で示すように、コンテンツをブロックとして記述し、`render` で渡してください。
- **実行時に選択されるビュー。** `template` は値ではなく、ビューに記述された名前を受け取るため、ビューは自身のデータからコンポーネントを選択できません。
- **スタックと一度だけのレンダリング。** ビューは、レイアウトが別の場所に表示するスタックにコンテンツを追加したり、コンポーネントが初めて現れたときだけスクリプトをレンダリングしたりすることはできません。代わりに、レイアウトに [named slot](#named-slots) を渡してください。
- **翻訳。** Laravel にはビュー用の翻訳ヘルパーがありません。
