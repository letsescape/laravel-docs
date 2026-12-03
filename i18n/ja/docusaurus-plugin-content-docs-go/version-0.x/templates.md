<!-- # Templates -->
# Templates

- [Introduction](#introduction)
- [Displaying data](#displaying-data)
    - [Escaping](#escaping)
    - [Missing data](#missing-data)
    - [Passing data to scripts](#passing-data-to-scripts)
    - [Literal braces](#literal-braces)
    - [Comments](#comments)
- [Expressions](#expressions)
    - [Values, fields, and items](#values-fields-and-items)
    - [Operators](#operators)
- [Control structures](#control-structures)
    - [If statements](#if-statements)
    - [Checking values](#checking-values)
    - [Loops](#loops)
    - [The loop index](#the-loop-index)
    - [Setting variables](#setting-variables)
- [Layouts](#layouts)
    - [Including views](#including-views)
- [Components](#components)
    - [Component attributes](#component-attributes)
- [Laravel's helpers](#laravels-helpers)
    - [Assets with Vite](#assets-with-vite)
    - [URLs](#urls)
    - [Head metadata](#head-metadata)
    - [Forms and CSRF](#forms-and-csrf)
    - [Validation errors and old input](#validation-errors-and-old-input)
    - [Users and abilities](#users-and-abilities)
    - [Feature flags](#feature-flags)
    - [Session data](#session-data)
- [Formatting values](#formatting-values)
    - [Working with lists](#working-with-lists)
    - [Functions of your own](#functions-of-your-own)
- [Whitespace control](#whitespace-control)
- [Debugging templates](#debugging-templates)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most pages need more than fixed HTML. For example, an orders page lists the logged-in user's orders, a sign-up form shows the errors from its last submission, and every page shares the same header and footer. Laravel's [views](views.md) are written with Go's [`html/template`](https://pkg.go.dev/html/template) package, which gives you conditions, loops, layouts, and components, and escapes every value for the place it appears. Laravel adds functions for the work most pages share, such as linking to routes, protecting forms, and loading assets. -->
多くのページには固定の HTML 以上の機能が必要です。例えば、注文ページにはログインユーザーの注文を並べ、登録フォームには前回送信時のエラーを表示し、全ページで同じヘッダーとフッターを共有します。Laravel の [views](views.md) は Go の [`html/template`](https://pkg.go.dev/html/template) パッケージで記述します。このパッケージは条件分岐、ループ、レイアウト、コンポーネントを提供し、各値を表示先に応じてエスケープします。Laravel は、ルートへのリンク、フォームの保護、アセットの読み込みなど、多くのページで共通する処理の関数を追加します。

> [!NOTE]
> ビューファイルの場所と、ハンドラからビューにデータを渡す方法は、[views guide](views.md) を参照してください。テンプレート言語の完全なリファレンスは、`html/template` と構文を共有する [`text/template`](https://pkg.go.dev/text/template) パッケージのドキュメントを参照してください。

<a name="displaying-data"></a>
<!-- ## Displaying data -->
## Displaying data

<!-- To display data passed to a view, wrap it in double curly braces. A view receives one value from its handler, which the view calls `.`, and `.Title` reads that value's `Title` field. For example, if a handler returns `web.View("posts.show", post)`, your template may display the post like this: -->
ビューに渡されたデータを表示するには、二重の波括弧で囲んでください。ビューはハンドラから 1 つの値を受け取り、それを `.` と呼びます。`.Title` はその値の `Title` フィールドを読み取ります。例えば、ハンドラが `web.View("posts.show", post)` を返す場合、テンプレートでは次のように記事を表示できます。

```html
<!-- resources/views/posts/show.html -->

<article>
    <h1>{{.Title}}</h1>
    <p>{{.Votes}} votes</p>
</article>
```

<!-- Any [expression](#expressions) works inside the braces, including a value passed to a [formatting function](#formatting-values): -->
[formatting function](#formatting-values) に渡す値を含め、どの [expression](#expressions) も波括弧の中で使えます。

```html
Hello, {{.User.Name | upper}}. You have {{len .Orders}} orders.
```

<!-- You may also display values inside HTML attributes, such as an image's URL or its alt text. Quote the attribute's value as you would in plain HTML: -->
画像の URL や代替テキストなど、HTML 属性内にも値を表示できます。通常の HTML と同様に、属性値を引用符で囲んでください。

```html
<img src="{{.User.AvatarURL}}" alt="{{.User.Name}}">
```

<!-- Every view may also read your application's name, URL, and other settings with `config`, as in `{{config.App.Name}}`. -->
すべてのビューで、`{{config.App.Name}}` のように `config` を使い、アプリケーション名、URL、その他の設定を読み取ることもできます。

<a name="escaping"></a>
<!-- ### Escaping -->
### Escaping

<!-- Every value is escaped for the place it appears, so user input that contains a `<script>` tag shows as text and never runs. A `javascript:` link that a user typed renders as `#ZgotmplZ`, which goes nowhere, and a value in a `style` attribute can't add a background image of the user's choosing. Booleans display as `true` or `false`, as in `aria-expanded="{{.Open}}"`. -->
すべての値は表示先に合わせてエスケープされるため、`<script>` タグを含むユーザー入力はテキストとして表示され、実行されません。ユーザーが入力した `javascript:` リンクは、どこにも移動しない `#ZgotmplZ` としてレンダリングされ、`style` 属性の値でユーザーが選んだ背景画像を追加することもできません。真偽値は、`aria-expanded="{{.Open}}"` のように `true` または `false` と表示されます。

<!-- A slice displays in Go's own format, such as `[go web]`. To show a list as readable text, join its items with `join`: `{{.Tags | join ", "}}`. -->
スライスは `[go web]` など、Go 独自の形式で表示されます。一覧を読みやすいテキストとして表示するには、`join` で項目を結合してください：`{{.Tags | join ", "}}`。

<!-- To display HTML that you trust as it is, such as the output of your own Markdown renderer, pass it from your handler as a `template.HTML`. To learn more, check out the views guide's section on [passing markup](views.md#passing-markup). -->
独自の Markdown レンダラーの出力など、信頼する HTML をそのまま表示するには、ハンドラから `template.HTML` として渡してください。詳細は、ビューガイドの [passing markup](views.md#passing-markup) を参照してください。

<a name="missing-data"></a>
<!-- ### Missing data -->
### Missing data

<!-- A view fails to render when it reads a field that its data doesn't have, such as a misspelled `{{.Titel}}`. It also fails when it reads a field through a nil pointer, such as `{{.User.Name}}` on a page for a guest whose `User` is nil. To show something only when a value is there, use `with`. It skips its body when the value is empty or nil, and inside the body, `.` is the value: -->
`{{.Titel}}` のようなスペルミスなど、データにないフィールドを読むとビューのレンダリングは失敗します。`User` が nil のゲスト向けページで `{{.User.Name}}` を読むなど、nil ポインタ経由でフィールドを読む場合も失敗します。値があるときだけ内容を表示するには、`with` を使ってください。値が空か nil なら本体をスキップし、本体の中では `.` がその値を指します。

```html
{{with .User}}
    Hello, {{.Name}}
{{else}}
    Hello, guest
{{end}}
```

<!-- A map is more forgiving, and a key it doesn't have renders nothing. A nil pointer that you display on its own renders as `<nil>`, so give a nullable column a fallback with `default`: -->
マップはより寛容で、存在しないキーは何もレンダリングしません。nil ポインタをそのまま表示すると `<nil>` とレンダリングされるため、NULL を許可するカラムには `default` で代替値を指定してください。

```html
<p>{{.Bio | default "No bio yet."}}</p>
```

<a name="passing-data-to-scripts"></a>
<!-- ### Passing data to scripts -->
### Passing data to scripts

<!-- Sometimes a script on the page needs your handler's data, such as the points of a chart. Inside a `<script>` element, a value is written as a JavaScript value, so a slice becomes an array and a string is quoted: -->
チャートのデータ点など、ページのスクリプトがハンドラのデータを必要とする場合があります。`<script>` 要素内では値が JavaScript の値として書き込まれるため、スライスは配列になり、文字列は引用符で囲まれます。

```html
<script>
    const points = {{.Points}};
</script>
```

<!-- For an attribute that holds JavaScript, such as Alpine's `x-data`, encode the value as JSON with `json`. Always quote the attribute: -->
Alpine の `x-data` のように JavaScript を含む属性では、`json` で値を JSON にエンコードしてください。属性は必ず引用符で囲んでください。

```html
<div x-data="{{json .Chart}}"></div>
```

> [!WARNING]
> `<script>` 要素内では `json` を使わないでください。ビューが既に値を JavaScript として書き込むため、`json` の出力はオブジェクトではなく引用符で囲まれた文字列になります。

<a name="literal-braces"></a>
<!-- ### Literal braces -->
### Literal braces

<!-- Some frontend libraries, such as Vue, also use `{{ ... }}` in markup. To write those braces into the page rather than have the view read them, output them as a string. A string in backticks keeps everything inside it as it is, so you may write longer markup in it without escaping each brace: -->
Vue など一部のフロントエンドライブラリも、マークアップで `{{ ... }}` を使います。ビューにこれらの波括弧を解釈させずページに書き込むには、文字列として出力してください。バッククォートで囲んだ文字列は内容をそのまま保持するため、波括弧を個別にエスケープせずに長いマークアップを記述できます。

```html
<div id="app">{{`{{ message }} from {{ sender }}`}}</div>
```

<a name="comments"></a>
<!-- ### Comments -->
### Comments

<!-- `html/template` removes every HTML comment from a view, so `<!-- ... --&gt;` never reaches the browser. When you want to leave a note for whoever edits the view next, write a template comment instead: -->
`html/template` はビューからすべての HTML コメントを削除するため、`<!-- ... -->` はブラウザに届きません。次にビューを編集する人へメモを残す場合は、テンプレートコメントを記述してください。

```html
{{/* The public page of a published post. */}}
<h1>{{.Title}}</h1>
```

<!-- If a mail view needs Outlook's conditional comments, write them with the [`mso`](mail.md#outlook) function. -->
メールビューで Outlook の条件付きコメントが必要な場合は、[`mso`](mail.md#outlook) 関数で記述してください。

<a name="expressions"></a>
<!-- ## Expressions -->
## Expressions

<a name="values-fields-and-items"></a>
<!-- ### Values, fields, and items -->
### Values, fields, and items

<!-- Strings use double quotes, or backticks for a raw string that keeps backslashes as they are. Numbers and the booleans `true` and `false` are written as in Go. Templates have no syntax for lists and maps, so build them with `list` and `dict`: -->
文字列には二重引用符を使い、バックスラッシュをそのまま保持する生文字列にはバッククォートを使います。数値と真偽値 `true`、`false` は Go と同じように記述します。テンプレートにはリストやマップの構文がないため、`list` と `dict` で作成してください。

```html
{{"Hello"}} {{`C:\Reports`}} {{42}} {{3.14}} {{true}}

{{$zones := list "UTC" "America/Chicago"}}
{{$sizes := dict "small" 12 "large" 18}}
```

<!-- Read a field, or a map's key, with a dot. When a key isn't a valid name, such as `first-name`, or when you want a list's item by its position, use `index`. Positions start at 0, and `last` returns a list's last item. `slice` takes part of a list, and `len` counts its items: -->
フィールドやマップのキーはドットで読み取ります。`first-name` のようにキーが有効な名前でない場合や、リストの位置で項目を取得する場合は、`index` を使ってください。位置は 0 から始まり、`last` はリストの最後の項目を返します。`slice` はリストの一部を取得し、`len` は項目数を数えます。

```html
{{.User.Name}}
{{.Settings.theme}}
{{index .Settings "first-name"}}
{{(index .Orders 0).Number}}
{{(last .Orders).Number}}
{{slice .Items 1 3 | join ", "}}
{{len .Orders}}
```

<!-- A field may also be a method. A method without arguments reads like a field, and a method with arguments takes them after its name, separated by spaces, as in `{{.CreatedAt.Format "January 2, 2006"}}`. If a method returns a value and an error, the render fails when the error isn't nil. -->
フィールドはメソッドでもかまいません。引数のないメソッドはフィールドのように読み取り、引数のあるメソッドは `{{.CreatedAt.Format "January 2, 2006"}}` のように名前の後に空白区切りで引数を取ります。メソッドが値とエラーを返す場合、エラーが nil でなければレンダリングは失敗します。

<a name="operators"></a>
<!-- ### Operators -->
### Operators

<!-- Templates have no operators such as `==` or `+`. Comparisons and logic are functions, and like every function, they take their arguments after their name: -->
テンプレートには `==` や `+` などの演算子はありません。比較や論理演算は関数であり、ほかの関数と同じように名前の後に引数を取ります。

| 関数 | 意味 |
| --- | --- |
| `eq` `ne` `lt` `le` `gt` `ge` | 比較：`eq .Status "paid"`。`eq` は複数の値も受け取り、最初の値がほかのいずれかと一致すると真になります：`eq .Status "paid" "refunded"`。 |
| `and` `or` `not` | 真偽値の論理演算。`and` は最初の空の値で停止するため、`and .User .User.Verified` はゲストにも安全です。 |
| `print`, `printf` | 値をテキストに結合します：`print "Order #" .ID`。または `fmt.Sprintf` のように整形します：`printf "%.2f" .Average`。 |
| `x \| function` | `x` を関数の最後の引数として渡すパイプライン：`.Name \| upper`。 |
| `(...)` | 別の呼び出し内で呼び出しをグループ化します：`len (index .Orders 0).Items`。 |

<!-- Comparing values of different types, such as the number `1` with the text `"1"`, fails the render with "incompatible types for comparison". Templates have no arithmetic, so add up values with `sum` from the [list functions](#working-with-lists), or work them out in your handler. For an inline choice between two values, write a short `if`, as in `{{if .Active}}Active{{else}}Inactive{{end}}`. -->
数値 `1` とテキスト `"1"` など、異なる型の値を比較すると、"incompatible types for comparison" エラーでレンダリングが失敗します。テンプレートには算術演算がないため、[list functions](#working-with-lists) の `sum` で値を合計するか、ハンドラで計算してください。インラインで 2 つの値から選ぶ場合は、`{{if .Active}}Active{{else}}Inactive{{end}}` のように短い `if` を記述してください。

<a name="control-structures"></a>
<!-- ## Control structures -->
## Control structures

<a name="if-statements"></a>
<!-- ### If statements -->
### If statements

<!-- Most pages show something different depending on their data, such as a message for a customer who hasn't ordered anything yet. Use `if`, `else if`, and `else` to choose what to render: -->
まだ注文していない顧客へのメッセージなど、多くのページはデータによって表示内容を変えます。`if`、`else if`、`else` を使って、レンダリングする内容を選んでください。

```html
{{if eq (len .Orders) 1}}
    <p>You have one order.</p>
{{else if .Orders}}
    <p>You have {{len .Orders}} orders.</p>
{{else}}
    <p>You haven't ordered anything yet.</p>
{{end}}
```

<!-- Use `not` to negate a condition, as in `{{if not .User.Verified}}`. -->
`{{if not .User.Verified}}` のように、`not` で条件を否定してください。

<!-- To render something only in one environment, such as an analytics script in production, compare the application's [environment](configuration.md#determining-the-current-environment) from `config`: -->
本番環境の分析スクリプトなど、特定の環境でだけレンダリングするには、`config` のアプリケーションの [environment](configuration.md#determining-the-current-environment) を比較してください。

```html
{{if eq config.App.Env "production"}}
    <script defer src="/js/analytics.js"></script>
{{end}}
```

<a name="checking-values"></a>
<!-- ### Checking values -->
### Checking values

<!-- A condition passes when its value isn't empty, so `{{if .Orders}}` checks whether there are any orders, and `{{if .Coupon}}` checks whether a `*Coupon` was set. These values count as empty: -->
条件は値が空でなければ真になるため、`{{if .Orders}}` は注文の有無を、`{{if .Coupon}}` は `*Coupon` が設定されたかどうかを確認します。次の値は空と見なされます。

| 値 | 空と見なす条件 |
| --- | --- |
| 真偽値 | `false`。 |
| 数値 | `0`。 |
| 文字列 | `""`。 |
| スライスまたはマップ | 項目がない、または nil。 |
| ポインタまたはインターフェース | nil。 |

<!-- A struct is never empty, not even a zero `time.Time`. To check whether a time is set, call its `IsZero` method, as in `{{if not .ShippedAt.IsZero}}`, or store a nullable column as a `*time.Time`, which is nil when the column is `NULL`. -->
構造体は、ゼロ値の `time.Time` でも空にはなりません。時刻が設定されているかを確認するには、`{{if not .ShippedAt.IsZero}}` のように `IsZero` メソッドを呼ぶか、NULL を許可するカラムを、値が `NULL` なら nil になる `*time.Time` として保持してください。

<a name="loops"></a>
<!-- ### Loops -->
### Loops

<!-- To render a list, loop over a slice, a map, or a number with `range`. Inside the loop, `.` is the current item, and `$` is still the view's data. You may name the item, as in `$user`, and add an `else` that renders when there's nothing to loop over: -->
一覧をレンダリングするには、`range` でスライス、マップ、または数値を反復してください。ループ内の `.` は現在の項目を指し、`$` は引き続きビューのデータを指します。`$user` のように項目に名前を付け、反復する対象がない場合にレンダリングする `else` を追加できます。

```html
<ul>
    {{range $user := .Users}}
        <li>{{$user.Name}} of {{$.Team.Name}}</li>
    {{else}}
        <li>No users yet.</li>
    {{end}}
</ul>
```

<!-- To loop over a map's keys and values together, name both. A map loops in the order of its keys, so the list comes out the same on every render: -->
マップのキーと値を一緒に反復するには、両方に名前を付けてください。マップはキーの順序で反復されるため、毎回同じ順序の一覧がレンダリングされます。

```html
{{range $name, $score := .Scores}}
    {{$name}}: {{$score}}
{{end}}
```

<!-- You may skip an item with `{{continue}}`, or stop the loop early with `{{break}}`: -->
`{{continue}}` で項目をスキップしたり、`{{break}}` でループを早く終了したりできます。

```html
{{range .Users}}
    {{if not .Active}}{{continue}}{{end}}
    {{if gt .Rank 10}}{{break}}{{end}}

    <li>{{.Name}}</li>
{{end}}
```

<a name="the-loop-index"></a>
<!-- ### The loop index -->
### The loop index

<!-- When you name two variables for a slice, the first is the item's index, starting at 0. The index is empty only for the first item, so `{{if $i}}` writes a separator before every item except the first: -->
スライスに 2 つの変数を指定すると、最初の変数は 0 から始まる項目のインデックスになります。インデックスが空なのは最初の項目だけなので、`{{if $i}}` は最初以外のすべての項目の前に区切り文字を書き込みます。

```html
{{range $i, $tag := .Tags}}{{if $i}}, {{end}}{{$tag}}{{end}}
```

<!-- To mark the first item, compare its index with `0`, as in `<li class="{{if eq $i 0}}first{{end}}">`. -->
最初の項目に印を付けるには、`<li class="{{if eq $i 0}}first{{end}}">` のようにインデックスを `0` と比較してください。

<a name="setting-variables"></a>
<!-- ### Setting variables -->
### Setting variables

<!-- When you use a value more than once, such as an order total, assign it to a variable with `:=`: -->
注文合計などの値を複数回使う場合は、`:=` で変数に代入してください。

```html
{{$total := sum "Total" .Orders}}
<p>Total: {{$total}}</p>
```

<!-- To change a variable later, assign it with `=`. A variable you change inside a loop keeps its new value on the next item and after the loop, so a loop may remember the previous item. For example, this list of orders, sorted by status, shows a heading each time the status changes: -->
後で変数を変更するには、`=` で代入してください。ループ内で変更した変数は次の項目でもループ後でも新しい値を保持するため、ループで前の項目を記憶できます。例えば、次の注文一覧はステータス順に並んでおり、ステータスが変わるたびに見出しを表示します。

```html
{{$status := ""}}
{{range .Orders}}
    {{if ne .Status $status}}
        <h2>{{title .Status}}</h2>
        {{$status = .Status}}
    {{end}}

    <p>#{{.Number}}</p>
{{end}}
```

<!-- `with` sets `.` to one value for its body instead, and skips the body when that value is empty: -->
`with` は、本体内の `.` を 1 つの値に設定し、その値が空なら本体をスキップします。

```html
{{with .Coupon}}<p>Coupon {{.Code}} applied.</p>{{end}}
```

<!-- For more than a little logic, write a [function of your own](#functions-of-your-own), or work the value out in the handler and pass it in. -->
少し複雑なロジックには、[function of your own](#functions-of-your-own) を記述するか、ハンドラで値を計算して渡してください。

<a name="layouts"></a>
<!-- ## Layouts -->
## Layouts

<!-- Most pages in an application share the same outer structure, such as a header, a navigation bar, and a footer. Define that shared structure once in a layout, and mark each place a page fills with a `block`. The markup inside a block is its default content: -->
アプリケーション内の多くのページは、ヘッダー、ナビゲーションバー、フッターなどの外側の構造を共有します。その共通構造をレイアウトに一度定義し、各ページが埋める箇所を `block` で示してください。ブロック内のマークアップがデフォルトの内容になります。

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
        {{block "sidebar" .}}
            <nav><a href="/users">Users</a></nav>
        {{end}}

        <main>
            {{block "content" .}}{{end}}
        </main>
    </body>
</html>
```

<!-- Each page then renders the layout with `template`, and fills the blocks it needs with `define`: -->
次に、各ページは `template` でレイアウトをレンダリングし、`define` で必要なブロックを埋めます。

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

<!-- Any block a page doesn't define keeps the layout's default content, such as the sidebar above. Laravel parses each view together with the files it includes, so the `content` that `users.index` defines never shows up in another page. To replace the sidebar on one page, define that block too: -->
上のサイドバーなど、ページが定義しないブロックはレイアウトのデフォルトの内容を維持します。Laravel は各ビューを、そのビューがインクルードするファイルとともに解析するため、`users.index` が定義する `content` は別のページに現れません。特定のページのサイドバーを置き換えるには、そのブロックも定義してください。

```html
{{define "sidebar"}}<p>Filter users by role.</p>{{end}}
```

<!-- A page's block replaces the layout's default content entirely. To keep the default navigation and add to it, move the navigation into a view of its own and [include it](#including-views) from both the layout and the page. -->
ページのブロックはレイアウトのデフォルトの内容を完全に置き換えます。デフォルトのナビゲーションを維持して内容を追加するには、ナビゲーションを独立したビューに移し、レイアウトとページの両方で [include it](#including-views) を適用してください。

<!-- `head` renders the page's `<title>` through your application's title template, as in `Users · Laravel`, along with the description and social tags that the page's [head metadata](head.md) sets. A page may also set its own title by passing one to `head`, as in `{{head "Users"}}`. `head` writes its tags where you call it, so a call inside the page's `content` block would put the tags in the `<body>`. To let pages set the title, wrap the layout's `head` call in a block of its own: -->
`head` はアプリケーションのタイトルテンプレートを使い、`Users · Laravel` のようなページの `<title>` と、ページの [head metadata](head.md) が設定した説明やソーシャルタグをレンダリングします。ページは `{{head "Users"}}` のように `head` にタイトルを渡して独自のタイトルを設定することもできます。`head` は呼び出した位置にタグを書き込むため、ページの `content` ブロック内で呼び出すとタグが `<body>` に入ります。ページからタイトルを設定できるように、レイアウトの `head` 呼び出しを独立したブロックで囲んでください。

```html
{{block "head" .}}{{head}}{{end}}
```

<!-- Then a page defines the `head` block, and may build the title from its data: -->
その後、ページで `head` ブロックを定義し、データからタイトルを作成できます。

```html
{{define "head"}}{{head (print "Orders for " .Customer.Name)}}{{end}}
```

<!-- A layout may extend another layout. For example, `resources/views/admin/layout.html` might render `layout` and define `content` as the admin menu followed by `{{block "admin" .}}{{end}}`. Each admin page then renders `admin.layout` and fills the `admin` block. Any block may also be rendered on its own as a [fragment](views.md#rendering-fragments), such as a form that htmx swaps in place. -->
レイアウトは別のレイアウトを拡張できます。例えば、`resources/views/admin/layout.html` で `layout` をレンダリングし、管理メニューの後に `{{block "admin" .}}{{end}}` が続く内容を `content` として定義できます。各管理ページは `admin.layout` をレンダリングして `admin` ブロックを埋めます。htmx がその場で差し替えるフォームなど、どのブロックも [fragment](views.md#rendering-fragments) として単独でレンダリングできます。

<a name="including-views"></a>
<!-- ### Including views -->
### Including views

<!-- Some markup repeats within a page, such as a card for each post in a list. To include one view in another, name the view with `template`, and pass it the data it needs: -->
一覧の各記事カードなど、ページ内で繰り返すマークアップがあります。ビューに別のビューを含めるには、`template` でビュー名を指定し、必要なデータを渡してください。

```html
{{range .Posts}}
    {{template "posts.card" .}}
{{end}}
```

<!-- `template` passes one value. To pass several values, build a map with `dict`, which takes names and values in pairs: -->
`template` は 1 つの値を渡します。複数の値を渡すには、名前と値をペアで受け取る `dict` でマップを作成してください。

```html
{{template "posts.card" (dict "Post" . "Compact" true)}}
```

<!-- `template` takes the view's name as written in the view, not a value from your data. To choose a view at run time, such as a page of its own for some plans, choose the name in your handler. To learn how, check out the views guide's section on [determining if a view exists](views.md#determining-if-a-view-exists). -->
`template` は、データの値ではなくビュー内に直接書いたビュー名を受け取ります。一部のプラン専用のページなど、実行時にビューを選ぶには、ハンドラで名前を選んでください。方法は、ビューガイドの [determining if a view exists](views.md#determining-if-a-view-exists) を参照してください。

<a name="components"></a>
<!-- ## Components -->
## Components

<!-- Most applications repeat small pieces of markup, such as buttons and cards, across many pages. Write each piece once as a view in `resources/views/components`, and include it wherever you need it. A component that wraps other markup, such as a card around its content, takes that markup as one of its values: -->
多くのアプリケーションでは、ボタンやカードなどの小さなマークアップを複数のページで繰り返します。各部分を `resources/views/components` のビューとして一度記述し、必要な箇所でインクルードしてください。内容を囲むカードなど、別のマークアップを包むコンポーネントは、そのマークアップを値の 1 つとして受け取ります。

```html
<!-- resources/views/components/card.html -->

<section class="card">
    <h2>{{.Title}}</h2>
    {{.Content}}
</section>
```

<!-- A view can't write the card's content inside the `template` call. Instead, the page writes each card's content as a block of its own, and `render` turns the block into HTML for the card to show. The block reads the data that you pass to `render`, which is the page's own data in this example: -->
ビューでは、`template` 呼び出しの中にカードの内容を書けません。代わりに、ページで各カードの内容を独立したブロックとして記述し、`render` でカードが表示する HTML に変換します。ブロックは `render` に渡したデータを読み取り、この例ではページ自身のデータを使います。

```html
{{template "components.card" (dict "Title" "Orders" "Content" (render "orders" .))}}
{{template "components.card" (dict "Title" "Invoices" "Content" (render "invoices" .))}}

{{define "orders"}}<p>{{len .Orders}} this week</p>{{end}}
{{define "invoices"}}<p>{{len .Invoices}} unpaid</p>{{end}}
```

<!-- `render` escapes the block's values as it renders the block, so the card displays the HTML that `render` returns without escaping it again. -->
`render` はブロックのレンダリング時にその値をエスケープするため、カードは `render` が返す HTML を再度エスケープせずに表示します。

<a name="component-attributes"></a>
<!-- ### Component attributes -->
### Component attributes

<!-- Reusable components often need to accept extra HTML attributes, such as a class or a `data-` attribute. Take the attributes as a map, and write them on the component's element with `merge`, which adds the component's defaults. A `class` or `style` that the page passes adds to the default, and any other attribute the page passes replaces the default: -->
再利用するコンポーネントでは、クラスや `data-` 属性などの追加 HTML 属性を受け取る必要がよくあります。属性をマップとして受け取り、コンポーネントのデフォルト値を追加する `merge` で要素に書き込んでください。ページから渡した `class` や `style` はデフォルト値に追加され、その他の属性はデフォルト値を置き換えます。

```html
<!-- resources/views/components/button.html -->

<button {{merge .Attrs (dict "type" "button" "class" "btn")}}>{{.Label}}</button>
```

```html
{{template "components.button" (dict
    "Label" "Ship order"
    "Attrs" (dict "type" "submit" "class" "mr-2" "data-order" .ID "disabled" (not .CanShip))
)}}
```

```html
<button class="btn mr-2" data-order="42" disabled type="submit">Ship order</button>
```

<!-- `merge` escapes each attribute's value, as `{{...}}` does. A value of `true` writes the bare name, as in `disabled`, and `false` leaves the attribute out. -->
`merge` は `{{...}}` と同じように各属性値をエスケープします。値が `true` なら `disabled` のように名前だけを書き込み、`false` なら属性を省略します。

<a name="laravels-helpers"></a>
<!-- ## Laravel's helpers -->
## Laravel's helpers

<!-- Laravel gives every view functions for the work most pages share, such as loading assets, generating URLs, rendering head metadata, protecting forms, and reading session data. Each helper reads what it needs, such as the current request, from the render, so you don't pass the request along yourself. -->
Laravel は、アセットの読み込み、URL の生成、head メタデータのレンダリング、フォームの保護、セッションデータの読み取りなど、多くのページで共通する処理の関数をすべてのビューに提供します。各ヘルパは現在のリクエストなどの必要な情報をレンダリングから読み取るため、リクエストを自分で渡す必要はありません。

<!-- Every helper works in views that `web.View` renders, and in views that [`view.Render`](views.md#rendering-a-view-to-a-string) renders with a request. A [mail view](mail.md#mail-views), or a view that a job or a command renders, has no request. There, the helpers that read the request fail the render: `csrfField`, `csrfToken`, `old`, `selected`, `checked`, `error`, `errors`, `session`, `auth`, `guest`, `can`, `cannot`, and `head`. The other helpers still work: `user` returns nothing, `feature` works for application-wide flags or when you pass a scope, `route` and `url` build URLs that start with `APP_URL`, and `vite`, `viteAsset`, and `vendorAsset` need only the application. -->
すべてのヘルパは、`web.View` がレンダリングするビューと、[`view.Render`](views.md#rendering-a-view-to-a-string) がリクエスト付きでレンダリングするビューで動作します。[mail view](mail.md#mail-views) やジョブまたはコマンドがレンダリングするビューには、リクエストがありません。その場合、リクエストを読むヘルパである `csrfField`、`csrfToken`、`old`、`selected`、`checked`、`error`、`errors`、`session`、`auth`、`guest`、`can`、`cannot`、`head` はレンダリングを失敗させます。その他のヘルパは動作します。`user` は何も返さず、`feature` はアプリケーション全体のフラグかスコープを渡した場合に動作し、`route` と `url` は `APP_URL` で始まる URL を生成します。`vite`、`viteAsset`、`vendorAsset` に必要なのはアプリケーションだけです。

<a name="assets-with-vite"></a>
<!-- ### Assets with Vite -->
### Assets with Vite

<!-- Your layout loads its scripts and styles through [Vite](vite.md). `vite` writes the `<script>` and `<link>` tags for your entry points, pointing to Vite's development server while it runs and to your production build otherwise. For React entry points, call `viteReactRefresh` before `vite`. `viteAsset` returns the URL of an image or font that Vite versioned: -->
レイアウトは [Vite](vite.md) を通じてスクリプトとスタイルを読み込みます。`vite` はエントリーポイントの `<script>` と `<link>` タグを書き込み、Vite の開発サーバーが実行中ならそのサーバーを、それ以外では本番ビルドを指します。React のエントリーポイントでは、`vite` の前に `viteReactRefresh` を呼び出してください。`viteAsset` は Vite がバージョンを付けた画像やフォントの URL を返します。

```html
<head>
    {{viteReactRefresh}}
    {{vite "resources/css/app.css" "resources/js/app.tsx"}}
</head>
<img src="{{viteAsset "resources/images/logo.png"}}" alt="Acme">
```

<!-- To learn how to run Vite, list your entry points, and give a script of your own the request's `cspNonce`, check out the [asset bundling guide](vite.md). -->
Vite の実行、エントリーポイントの指定、独自のスクリプトへのリクエストの `cspNonce` の設定方法は、[asset bundling guide](vite.md) を参照してください。

<a name="urls"></a>
<!-- ### URLs -->
### URLs

<!-- Writing URLs by hand means editing every view when a route's path changes. Instead, build the URL to a [named route](routing.md#named-routes) with `route`, which uses the host that the request arrived at. Give the route's parameters as names and values in pairs. A parameter that isn't in the route's path goes in the query string: -->
URL を手書きすると、ルートのパスが変わったときにすべてのビューを編集する必要があります。代わりに、リクエストを受けたホストを使う `route` で [named route](routing.md#named-routes) の URL を生成してください。ルートパラメータは名前と値のペアで渡します。ルートのパスにないパラメータはクエリ文字列に入ります。

```html
<a href="{{route "posts.show" "post" .ID}}">{{.Title}}</a>
<a href="{{route "posts.index" "page" 2}}">Next page</a>
```

<!-- If the route doesn't exist or a parameter is missing, the render fails, so a broken link shows up as an error in your tests rather than as a dead link on your site. To learn how to write those tests, check out the views guide's section on [testing views](views.md#testing-views). -->
ルートが存在しない場合やパラメータが不足している場合はレンダリングが失敗するため、リンク切れがサイトに出る前にテストのエラーとして見つかります。テストの記述方法は、ビューガイドの [testing views](views.md#testing-views) を参照してください。

<!-- For a path that has no route name, such as a page that `route.View` registers, `url` builds the full URL, as in `{{url "/about"}}`. To link to an asset shipped by a [package](packages.md#assets), call `vendorAsset`, as in `{{vendorAsset "inspire" "inspire.css"}}`. To render a paginator's page links, include Laravel's `pagination::links` view, as in `{{template "pagination::links" .Posts}}`. To learn more, check out the pagination guide's section on [rendering links in views](pagination.md#rendering-links-in-views). -->
`route.View` が登録したページなど、ルート名のないパスには、`{{url "/about"}}` のように `url` で完全な URL を生成します。[package](packages.md#assets) が提供するアセットへのリンクには、`{{vendorAsset "inspire" "inspire.css"}}` のように `vendorAsset` を呼び出してください。ページネータのページリンクをレンダリングするには、`{{template "pagination::links" .Posts}}` のように Laravel の `pagination::links` ビューをインクルードしてください。詳細は、ページネーションガイドの [rendering links in views](pagination.md#rendering-links-in-views) を参照してください。

<a name="head-metadata"></a>
<!-- ### Head metadata -->
### Head metadata

<!-- The `head` function renders the page's title, description, and social tags from its [head metadata](head.md). Call it inside your layout's `<head>` element: -->
`head` 関数は、ページの [head metadata](head.md) からタイトル、説明、ソーシャルタグをレンダリングします。レイアウトの `<head>` 要素内で呼び出してください。

```html
<head>
    <meta charset="utf-8">
    {{head}}
</head>
```

<!-- Handlers customize a page's metadata with `head.Merge` before returning the view, as in `head.Merge(r, head.Head{Title: "Users"})`. To let a page set its title from inside a layout, check out the section on [layouts](#layouts). -->
ハンドラはビューを返す前に、`head.Merge(r, head.Head{Title: "Users"})` のように `head.Merge` でページのメタデータを設定します。ページがレイアウト内からタイトルを設定する方法は、[layouts](#layouts) を参照してください。

<a name="forms-and-csrf"></a>
<!-- ### Forms and CSRF -->
### Forms and CSRF

<!-- Each form that posts to your application must include the [CSRF](csrf.md) token, and `csrfField` writes the hidden `_token` field that holds it. HTML forms can only send `GET` and `POST`, so a form that updates or deletes a record also adds `methodField` with the method the route expects: -->
アプリケーションに POST するすべてのフォームには [CSRF](csrf.md) トークンを含める必要があり、`csrfField` がそのトークンを持つ非表示の `_token` フィールドを書き込みます。HTML フォームが送信できるのは `GET` と `POST` だけなので、レコードを更新または削除するフォームには、ルートが想定するメソッドを指定した `methodField` も追加します。

```html
<form method="POST" action="{{route "posts.update" "post" .ID}}">
    {{csrfField}}
    {{methodField "PUT"}}

    <!-- ... -->
</form>
```

<!-- `csrfToken` returns the CSRF token itself, for JavaScript that sends it in an `X-CSRF-TOKEN` header. To learn more about sending the CSRF token from JavaScript, check out the CSRF protection guide's section on [JavaScript and Inertia](csrf.md#javascript-and-inertia). -->
`csrfToken` は、JavaScript が `X-CSRF-TOKEN` ヘッダーで送信するための CSRF トークンそのものを返します。JavaScript から CSRF トークンを送る方法は、CSRF 保護ガイドの [JavaScript and Inertia](csrf.md#javascript-and-inertia) を参照してください。

<a name="validation-errors-and-old-input"></a>
<!-- ### Validation errors and old input -->
### Validation errors and old input

<!-- After a form fails [validation](validation.md), Laravel redirects the user back to the form. `error` returns a field's first message, or `""` when the field has none, and `old` returns what the user typed, so the page can show both: -->
フォームの [validation](validation.md) が失敗すると、Laravel はユーザーをフォームへリダイレクトします。`error` はフィールドの最初のメッセージを返し、なければ `""` を返します。`old` はユーザーの入力値を返すため、ページに両方を表示できます。

```html
<label for="title">Title</label>
<input id="title" name="title" value="{{old "title"}}">

{{with error "title"}}<p class="error">{{.}}</p>{{end}}
```

<!-- Name a nested field with dots, as in `{{old "address.city"}}`. `old` never returns password fields. -->
`{{old "address.city"}}` のように、ネストしたフィールド名はドットで指定してください。`old` はパスワードフィールドを返しません。

<!-- An edit form starts with the record's current values. Pass the current value to `old` as its default, whatever its type, and the field shows that value until the user submits the form. A number shows as text, and a `nil` pointer shows nothing. After a failed submission, the field shows what the user typed, and a field the user emptied stays empty: -->
編集フォームはレコードの現在の値で始まります。型にかかわらず現在の値を `old` のデフォルト値として渡すと、ユーザーがフォームを送信するまでその値が表示されます。数値はテキストとして表示され、`nil` ポインタは何も表示しません。送信が失敗するとユーザーの入力値が表示され、ユーザーが空にしたフィールドは空のままになります。

```html
<input name="title" value="{{old "title" .Book.Title}}">
<input name="pages" value="{{old "pages" .Book.Pages}}">
<textarea name="notes">{{old "notes" .Book.Notes}}</textarea>
```

<!-- Select menus and checkboxes need a little more, because each option decides on its own whether it's chosen. For a select menu, `selected` reports whether an option is the field's choice, from what the user submitted or else from the current value. For checkboxes and radio buttons, `checked` reports whether the box is checked, from the same two sources. Values match when they display as the same text, so the number `3` matches the submitted text `"3"`, and a list, such as a post's tags, matches any of its items: -->
選択メニューとチェックボックスでは、各選択肢が個別に選択状態を判断するため、少し追加の処理が必要です。選択メニューの `selected` は、ユーザーの送信値、または現在の値から、その選択肢がフィールドの選択値かどうかを返します。チェックボックスとラジオボタンの `checked` も、同じ 2 つの情報からチェック状態を返します。同じテキストで表示される値は一致するため、数値 `3` は送信されたテキスト `"3"` と一致し、記事のタグなどのリストは、そのいずれかの項目と一致すればよいことになります。

```html
<select name="rating">
    {{range $rating := seq 5}}
        <option
            value="{{$rating}}"{{if selected "rating" $rating $.Book.Rating}} selected{{end}}
        >{{$rating}}</option>
    {{end}}
</select>

{{range .AllTags}}
    <input type="checkbox" name="tags[]" value="{{.}}"{{if checked "tags" . $.Post.Tags}} checked{{end}}>
{{end}}
```

<!-- A single checkbox may take a `bool` as its current value, or `false` on a new form where the box starts unchecked. A browser sends nothing for a box that isn't checked, so put a hidden field with the same name before the box. After a failed submission, the box then stays unchecked if the user unchecked it: -->
単独のチェックボックスは現在の値として `bool` を受け取れます。初期状態が未チェックの新規フォームでは `false` を使えます。ブラウザは未チェックのチェックボックスについて何も送信しないため、その前に同名の非表示フィールドを置いてください。これにより、送信が失敗しても、ユーザーがチェックを外したチェックボックスは未チェックのままになります。

```html
<input type="hidden" name="published" value="0">
<input
    type="checkbox"
    name="published"
    value="1"{{if checked "published" 1 .Post.Published}} checked{{end}}
>
```

<!-- To list every message above the form, loop over `errors`. It lists the fields in the order your form's struct declares them, so the list reads top to bottom like the form: -->
フォームの上にすべてのメッセージを並べるには、`errors` を反復してください。フォームの構造体で宣言した順にフィールドが並ぶため、フォームと同じく上から下へ読めます。

```html
{{with errors}}
    <ul class="errors">
        {{range .}}{{range .Messages}}<li>{{.}}</li>{{end}}{{end}}
    </ul>
{{end}}
```

<!-- If a page has [several forms](validation.md#pages-with-several-forms) whose errors go in named bags, pass the bag's name last, as in `{{error "email" "login"}}` and `{{errors "login"}}`. To learn how to show a form's errors without a redirect, such as for a form that htmx swaps in place, check out the views guide's section on [rendering fragments](views.md#rendering-fragments). -->
ページに [several forms](validation.md#pages-with-several-forms) があり、エラーを名前付きバッグに入れる場合は、`{{error "email" "login"}}` や `{{errors "login"}}` のようにバッグ名を最後に渡してください。htmx がその場で差し替えるフォームなど、リダイレクトなしでフォームのエラーを表示する方法は、ビューガイドの [rendering fragments](views.md#rendering-fragments) を参照してください。

<a name="users-and-abilities"></a>
<!-- ### Users and abilities -->
### Users and abilities

<!-- Most layouts show something different to a logged-in user, such as their name in place of a **Log in** link. `auth` reports whether a user is logged in, and `guest` reports whether the visitor is a guest. `user` returns the logged-in user, or nothing for a guest, so `with` shows the user's name only when there is a user: -->
多くのレイアウトは、**ログイン** リンクの代わりに名前を表示するなど、ログインユーザーに異なる内容を表示します。`auth` はログインしているかを、`guest` は訪問者がゲストかを返します。`user` はログインユーザーを返し、ゲストなら何も返さないため、`with` はユーザーがいる場合だけ名前を表示します。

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
著者が閲覧する記事の **編集** リンクなど、一部のリンクはアクセス可能なユーザーにだけ意味があります。そのようなユーザーにだけリンクを表示するには、`can` に [ability](authorization.md) を渡してください。`cannot` は逆に動作します。ビューは渡された関数しか呼び出せないため、[functions of your own](#functions-of-your-own) の説明に従い、`bootstrap/app.go` の `ViewFuncs` にポリシーを追加してください。ビューの値はポインタではないため、記事を値として受け取り、そのアドレスをポリシーに渡してください。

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
`can` はハンドラ内の `auth.Can` と同じように能力を確認するため、ハンドラでユーザーが編集できる記事を判断する必要はありません。

> [!WARNING]
> リンクを隠しても、その先の操作は保護されません。操作のハンドラでは引き続き [`auth.Authorize`](authorization.md#checking-abilities) を呼び出す必要があります。

<a name="feature-flags"></a>
<!-- ### Feature flags -->
### Feature flags

<!-- To show or hide part of a page behind a [feature flag](feature-flags.md), call `feature` with the flag's stored name. It checks the flag for the logged-in user (or globally for an application-wide flag), returning its type's zero value (such as `false` or `""`) when inactive or the flag's value when active. For a flag scoped to another model, such as a team, pass the scope as the second argument: -->
[feature flag](feature-flags.md) に応じてページの一部を表示または非表示にするには、保存されたフラグ名で `feature` を呼び出してください。ログインユーザーのフラグ、またはアプリケーション全体のフラグならグローバルなフラグを確認し、無効ならその型のゼロ値（`false` や `""` など）、有効ならフラグの値を返します。チームなど別のモデルをスコープとするフラグには、第 2 引数にスコープを渡してください。

```html
{{if feature "new_api"}}
	<a href="/api/docs">Try the new API</a>
{{end}}

{{if feature "billing_v2" .Team}}
	<a href="/billing">Manage billing</a>
{{end}}
```

<a name="session-data"></a>
<!-- ### Session data -->
### Session data

<!-- After a form saves, you'll often show a status message that the redirect [flashed](responses.md#redirecting-with-flashed-session-data) to the session. `session` reads a value from the session, and returns nothing when the session has no such value, so `with` skips its body: -->
フォームを保存した後は、リダイレクトがセッションに [flashed](responses.md#redirecting-with-flashed-session-data) したステータスメッセージをよく表示します。`session` はセッションの値を読み取り、該当する値がなければ何も返さないため、`with` は本体をスキップします。

```html
{{with session "status"}}<div class="alert">{{.}}</div>{{end}}
```

<!-- `shared` reads a value that a middleware shared with every view, such as the team the user works in, as in `{{with shared "team"}}{{.Name}}{{end}}`. To learn how to share one, check out the views guide's section on [sharing data with all views](views.md#sharing-data-with-all-views). -->
`shared` は、`{{with shared "team"}}{{.Name}}{{end}}` のように、ユーザーが所属するチームなど、ミドルウェアがすべてのビューに共有した値を読み取ります。共有方法は、ビューガイドの [sharing data with all views](views.md#sharing-data-with-all-views) を参照してください。

<!-- `csrfField`, `csrfToken`, `old`, `selected`, `checked`, `error`, and `session` need a session. On routes outside the `web` middleware group, they render or return nothing. -->
`csrfField`、`csrfToken`、`old`、`selected`、`checked`、`error`、`session` にはセッションが必要です。`web` ミドルウェアグループ外のルートでは、何もレンダリングまたは返却しません。

<a name="formatting-values"></a>
<!-- ## Formatting values -->
## Formatting values

<!-- Values often need formatting before they reach the page, such as a date in your customer's format or a name in title case. Laravel gives every view the formatting functions most pages need. A function that takes options takes the value last, so you may also pass the value through a pipeline with `|`, and chain pipelines from left to right: -->
顧客に合わせた日付形式や各単語の先頭を大文字にした名前など、値はページに表示する前に整形が必要なことがよくあります。Laravel は、多くのページで必要な整形関数をすべてのビューに提供します。オプションを受け取る関数は値を最後に受け取るため、`|` のパイプラインで値を渡し、左から右へパイプラインをつなぐこともできます。

```html
<tr>
    <td>{{title .CustomerName}}</td>
    <td>{{.Status | upper}}</td>
    <td>{{date "Jan 2, 15:04" .PlacedAt}}</td>
    <td>{{forHumans .CreatedAt}}</td>
    <td>{{.Notes | default "No notes"}}</td>
    <td>{{pluck "Email" .Users | join ", "}}</td>
</tr>
```

| 関数 | 結果 |
| --- | --- |
| `upper`, `lower` | 値のテキストを大文字または小文字にします。 |
| `title` | 各単語の先頭を大文字にします。`{{title "a nice title"}}` は `A Nice Title` になります。 |
| `date` | `time.Time` を [layout](https://pkg.go.dev/time#pkg-constants) の形式で表示し、指定がなければ `January 2, 2006` を使います：`{{date "Jan 2, 15:04" .PlacedAt}}`。地域の時刻で表示するには、レイアウトの後に地域を指定してください：`{{date "Jan 2, 15:04" "America/Chicago" .PlacedAt}}`。時点ではなく日付を保持する `date` カラムでは、地域を省略してください。 |
| `forHumans` | 指定した時刻からの経過時間や、そこまでの残り時間を表示します：`3 minutes ago`、または `in 2 hours`。 |
| `compactForHumans` | 経過時間や残り時間を短縮した単位で表示します。`{{compactForHumans .CreatedAt}}` は `3 minutes ago` の代わりに `3m ago` をレンダリングします。 |
| `now` | アプリケーションの時計の現在時刻で、テストでは [time travel](testing.md#time-travel) で移動します：`{{date "2006" now}}`。 |
| `default` | `""`、`0`、`nil`、ゼロ値の `time.Time` など、空の値の代替値です：`{{.Bio \| default "No bio yet."}}`。 |
| `round` | 数値を整数、または指定した小数桁数に丸めます：`{{round 2 .Average}}`。[`numeric.Decimal`](database.md#dates-times-and-decimals) は正確に丸めて小数桁数を保持するため、`19.5` に対する `{{round 2 .Price}}` は `19.50` になります。 |

<!-- `date`, `forHumans`, and `compactForHumans` also take a [`date.Date`](time.md#calendar-dates). Both relative formats show `today` for today's date. All three render nothing for a nil or zero `time.Time` or `date.Date`, so a nullable column or an empty create-form model doesn't need an `if` around it. -->
`date`、`forHumans`、`compactForHumans` は [`date.Date`](time.md#calendar-dates) も受け取ります。2 つの相対形式は、今日の日付を `today` と表示します。3 つとも nil またはゼロ値の `time.Time` や `date.Date` には何もレンダリングしないため、NULL を許可するカラムや空の新規作成フォームのモデルを `if` で囲む必要はありません。

<a name="working-with-lists"></a>
<!-- ### Working with lists -->
### Working with lists

<!-- A page often needs a list in a different shape than your handler loaded it, such as orders grouped by their status. Laravel adds these list functions to every view: -->
ステータス別にまとめた注文など、ページではハンドラが読み込んだものとは異なる形の一覧が必要なことがあります。Laravel は次のリスト関数をすべてのビューに追加します。

| 関数 | 結果 |
| --- | --- |
| `list` | 固定の選択肢など、渡した値のリスト：`{{range list "UTC" "America/Chicago"}}`。 |
| `join` | 区切り文字で結合した項目のテキスト：`{{.Tags \| join ", "}}`。 |
| `first`, `last` | 最初または最後の項目。空のリストには何も返しません。 |
| `sort` | 項目を順序どおりに、またはフィールドで並べ替えます：`{{range sort "Name" .Users}}`。 |
| `reverse`, `unique` | 項目を逆順にするか、重複を除去します。 |
| `pluck` | 各項目のフィールド：`{{pluck "Email" .Users \| join ", "}}`。 |
| `groupBy` | 同じフィールド値を持つ項目をグループ化し、各グループに `Key` と `Items` を持たせます。 |
| `batch` | グリッド用に指定サイズの行へ項目をまとめます：`{{range batch 3 .Products}}`。 |
| `sum`, `min`, `max` | 数値またはフィールドの合計、最小値、最大値：`{{sum "Total" .Orders}}`。 |
| `seq` | 1 から最後の数まで、または最初の数から最後の数までの数列：`{{range seq 1 5}}`。 |

<!-- A field may name a nested field, such as `Author.Name`, or a key of a map. Money kept as [`numeric.Decimal`](database.md#dates-times-and-decimals) works with each function, so `sum` adds amounts exactly, and `sort`, `min`, and `max` compare them as numbers. `min` and `max` of an empty list return nothing, so pair them with `default` or `with`. -->
フィールドには、`Author.Name` などのネストしたフィールドやマップのキーを指定できます。[`numeric.Decimal`](database.md#dates-times-and-decimals) で保持した金額は各関数で使えるため、`sum` は金額を正確に加算し、`sort`、`min`、`max` は数値として比較します。空のリストの `min` と `max` は何も返さないため、`default` や `with` と組み合わせてください。

<!-- For example, this orders page groups the orders by their status and shows each group's total: -->
例えば、次の注文ページは注文をステータスごとにグループ化し、各グループの合計を表示します。

```html
{{range groupBy "Status" .Orders}}
    <h2>{{title .Key}} ({{len .Items}})</h2>
    <p>Total: {{sum "Total" .Items | round 2}}</p>
    <ul>
        {{range .Items}}<li>#{{.Number}}</li>{{end}}
    </ul>
{{end}}
```

<a name="functions-of-your-own"></a>
<!-- ### Functions of your own -->
### Functions of your own

<!-- When the built-in functions don't cover what you need, such as naming an order's status for your customers, add a function of your own to the `ViewFuncs` option in `bootstrap/app.go`. Each function is an ordinary Go function. `ViewFuncs` receives `ctx`, the context of each render, so a function that needs the request or the application reads it from `ctx`, as Laravel's helpers do: -->
顧客に表示する注文ステータスの名前を付けるなど、組み込み関数で要件を満たせない場合は、`bootstrap/app.go` の `ViewFuncs` オプションに独自の関数を追加してください。各関数は通常の Go 関数です。`ViewFuncs` は各レンダリングのコンテキストである `ctx` を受け取るため、リクエストやアプリケーションを必要とする関数は、Laravel のヘルパと同様に `ctx` から読み取ります。

```go
// bootstrap/app.go
ViewFuncs: func(ctx context.Context) template.FuncMap {
	return template.FuncMap{
		"statusLabel": orders.StatusLabel,
		"daysLeft": func(end time.Time) int {
			return int(end.Sub(date.Now(ctx)).Hours() / 24)
		},
	}
},
```

```html
<p>{{statusLabel .Status}}</p>
<p>{{daysLeft .Trial.EndsAt}} days left in your trial.</p>
```

<!-- `daysLeft` reads the time from the application's clock with `date.Now(ctx)`, so [time travel](testing.md#time-travel) in a test moves it too. -->
`daysLeft` は `date.Now(ctx)` でアプリケーションの時計から時刻を読むため、テストの [time travel](testing.md#time-travel) によってその時刻も移動します。

<!-- The `str`, `number`, and `date` packages have more functions than every view gets, such as `str.Limit` for shortening a description and `number.Cents` for showing an amount of money. You may add any of them to `ViewFuncs` as well. A generic function needs its type in brackets, as in `number.Cents[int64]`: -->
`str`、`number`、`date` パッケージには、説明を短くする `str.Limit` や金額を表示する `number.Cents` など、各ビューに標準提供される以外の関数もあります。これらも `ViewFuncs` に追加できます。ジェネリック関数には、`number.Cents[int64]` のように角括弧で型を指定する必要があります。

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
`str.Excerpt`、`number.FileSize`、`date.ForHumans` など、追加できるその他の関数は、[strings and numbers guide](strings.md) と [dates and time guide](time.md) を参照してください。

<!-- A view passes each value to a function as it is, without converting it. So a function that takes a `string` fails on a named string type, such as `type Status string`, and the render stops with the error "wrong type for value; expected string". To accept such values, take `any` and format the value with `fmt.Sprint`, or take your own type: -->
ビューは各値を変換せず、そのまま関数に渡します。そのため、`string` を取る関数は `type Status string` などの名前付き文字列型では失敗し、"wrong type for value; expected string" エラーでレンダリングが停止します。このような値を受け取るには、`any` を受け取って `fmt.Sprint` で整形するか、独自の型を受け取ってください。

```go
"headline": func(value any) string { return str.Headline(fmt.Sprint(value)) },
```

<!-- If your function has the same name as one of Laravel's helpers, your views use your function instead. A package may add functions for every view with `app.ViewFuncs`. To learn more, check out the package guide's section on [what a package can add](packages.md#what-a-package-can-add). -->
独自の関数が Laravel のヘルパと同名の場合、ビューは独自の関数を使います。パッケージは `app.ViewFuncs` で全ビューに関数を追加できます。詳細は、パッケージガイドの [what a package can add](packages.md#what-a-package-can-add) を参照してください。

<a name="whitespace-control"></a>
<!-- ## Whitespace control -->
## Whitespace control

<!-- Adding `-` inside a tag's braces removes the whitespace, including newlines, on that side of the tag. Put a space between the `-` and the rest of the tag, because `{{-3}}` is the number -3: -->
タグの波括弧内に `-` を追加すると、タグのその側にある改行を含む空白が削除されます。`{{-3}}` は数値の -3 になるため、`-` とタグの残りの部分の間に空白を入れてください。

```html
<ul>
    {{- range .Items}}
    <li>{{.}}</li>
    {{- end}}
</ul>
```

<a name="debugging-templates"></a>
<!-- ## Debugging templates -->
## Debugging templates

<!-- Laravel parses every view when the application starts. A view that doesn't parse, or that calls a function no one defined, stops the application with an error that names the file. -->
Laravel はアプリケーションの起動時にすべてのビューを解析します。解析できないビューや未定義の関数を呼ぶビューがあると、ファイル名を示すエラーでアプリケーションが停止します。

<!-- A misspelled field or view name, such as `{{.Titel}}`, parses fine and fails only when that line renders. The request then gets a `500` response, and the error names the view and the line. A mistake in a branch that rarely runs, such as inside `{{if .Refunded}}`, can wait a long time to show up. To catch it early, give each view a [test](views.md#testing-views) that renders each of its branches. -->
`{{.Titel}}` などフィールド名やビュー名のスペルミスは解析には成功し、その行のレンダリング時にだけ失敗します。その場合、リクエストには `500` レスポンスが返り、エラーにはビューと行が示されます。`{{if .Refunded}}` 内など、まれに実行される分岐のミスは、長期間発見されないことがあります。早期に見つけるには、各ビューのすべての分岐をレンダリングする [test](views.md#testing-views) を作成してください。

<!-- When a view doesn't show what you expect, look at the data it has. `dump` renders a value in Go syntax inside a `<pre>` element, and puts each field on a line of its own. For a pointer, `dump` shows the value it points to, so a nullable column reads `&"Pays by ACH"`, and `{{dump user}}` shows the logged-in user's fields: -->
ビューが期待どおりに表示されない場合は、そのデータを確認してください。`dump` は `<pre>` 要素内で値を Go の構文としてレンダリングし、各フィールドを個別の行に表示します。ポインタの場合、`dump` は参照先の値を表示するため、NULL を許可するカラムは `&"Pays by ACH"` と表示され、`{{dump user}}` はログインユーザーのフィールドを表示します。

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
`dump` は [debug mode](errors.md#debug-mode) でだけレンダリングされるため、ビューに残し忘れた `dump` 呼び出しが本番環境で表示されることはありません。
