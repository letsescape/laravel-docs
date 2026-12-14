<!-- # Database: model factories -->
# Database: model factories

<!--
- [Introduction](#introduction)
- [Defining factories](#defining-factories)
    - [Generating factories](#generating-factories)
    - [Parents in a factory](#parents-in-a-factory)
    - [Factory states](#factory-states)
- [Creating models with factories](#creating-models-with-factories)
    - [Overriding columns](#overriding-columns)
    - [Making models without saving them](#making-models-without-saving-them)
    - [Sequences](#sequences)
- [Factory relationships](#factory-relationships)
    - [Belongs to](#belongs-to)
    - [Has one and has many](#has-one-and-has-many)
    - [Belongs to many](#belongs-to-many)
    - [Recycling models](#recycling-models)
- [Callbacks](#callbacks)
- [Inserting many rows](#inserting-many-rows)
- [Using factories in seeders](#using-factories-in-seeders)
- [Fake data](#fake-data)
    - [Unique values](#unique-values)
    - [Passwords](#passwords)
    - [Repeatable values](#repeatable-values)
- [Testing with factories](#testing-with-factories)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Defining factories](#defining-factories)
    - [Generating factories](#generating-factories)
    - [Parents in a factory](#parents-in-a-factory)
    - [Factory states](#factory-states)
- [Creating models with factories](#creating-models-with-factories)
    - [Overriding columns](#overriding-columns)
    - [Making models without saving them](#making-models-without-saving-them)
    - [Sequences](#sequences)
- [Factory relationships](#factory-relationships)
    - [Belongs to](#belongs-to)
    - [Has one and has many](#has-one-and-has-many)
    - [Belongs to many](#belongs-to-many)
    - [Recycling models](#recycling-models)
- [Callbacks](#callbacks)
- [Inserting many rows](#inserting-many-rows)
- [Using factories in seeders](#using-factories-in-seeders)
- [Fake data](#fake-data)
    - [Unique values](#unique-values)
    - [Passwords](#passwords)
    - [Repeatable values](#repeatable-values)
- [Testing with factories](#testing-with-factories)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When you test your application or seed your database, you need rows to work with. For example, a test that checks that users can delete their own posts needs a user and a post, and a demo database needs fifty users with a few posts each. If you write out every column in every test, each test names values it doesn't care about, and when a column becomes required, every one of those tests breaks. -->
アプリケーションのテストやデータベースへの初期データ投入には、処理対象の行が必要です。たとえば、ユーザーが自分の投稿を削除できることを確認するテストにはユーザーと投稿が必要です。また、デモ用のデータベースには、それぞれ数件の投稿を持つ50人のユーザーが必要です。すべてのテストですべてのカラムを記述すると、各テストで検証に関係のない値まで指定することになり、あるカラムが必須になると、それらのテストがすべて失敗します。

<!-- A model factory gives a model a default value for each column. Your tests and seeders then ask for the rows they need and name only the values they check: -->
モデルファクトリは、モデルの各カラムにデフォルト値を設定します。これにより、テストやシーダーでは必要な行を要求し、検証する値だけを指定できます。

```go
user := client.Create(factories.User)
posts := client.CreateMany(3, factories.Post.For("user", user))
```

<!-- New applications include a factory for the `User` model in `database/factories/user.go`: -->
新しいアプリケーションには、`database/factories/user.go` に `User` モデルのファクトリが含まれています。

```go
// database/factories/user.go
package factories

import (
	"github.com/laravel/go-framework/factory"

	"app/models"
)

// User makes a verified user whose password is "password".
var User = factory.New(func(fake *factory.Faker) models.User {
	return models.User{
		Name:            fake.Name(),
		Email:           fake.Unique().Email(),
		EmailVerifiedAt: new(fake.Now()),
		Password:        fake.Password(),
	}
})

// Unverified makes the user's email address unverified.
func Unverified(_ *factory.Faker, user *models.User) {
	user.EmailVerifiedAt = nil
}
```

<!-- `factory.New` takes the factory's definition, which is a function that receives a `*factory.Faker` for [fake data](#fake-data) and returns the model with a value in each column. `factory.New` returns a `*factory.Factory[models.User]`. `Unverified` is a [state](#factory-states), a plain function that receives the faker and changes a model that the factory built. You don't register factories or states anywhere. -->
`factory.New`はファクトリの定義を受け取ります。この定義は、[fake data](#fake-data)用の`*factory.Faker`を受け取り、各カラムに値を設定したモデルを返す関数です。`factory.New`は`*factory.Factory[models.User]`を返します。`Unverified`は[state](#factory-states)であり、fakerを受け取り、ファクトリが構築したモデルを変更する通常の関数です。ファクトリやステートをどこかに登録する必要はありません。

<!-- Factories insert their models with [`model.Create`](models.md#creating-models), so [hooks](models.md#hooks), [events](models.md#events), timestamps, and database defaults behave as they do in a handler. Each `Create` or `CreateMany` call runs in one transaction, so a model, its parents, and its children go in together, and an error rolls all of them back. -->
ファクトリは[`model.Create`](models.md#creating-models)を使ってモデルを挿入するため、[hooks](models.md#hooks)、[events](models.md#events)、タイムスタンプ、データベースのデフォルト値は、ハンドラ内と同じように動作します。`Create`または`CreateMany`の各呼び出しは1つのトランザクションで実行されるため、モデルとその親および子はまとめて挿入され、エラーが発生するとすべてロールバックされます。

<a name="defining-factories"></a>
<!-- ## Defining factories -->
## Defining factories

<!-- Keep each model's factory and its states in `database/factories`, in a file named for the model, such as `database/factories/post.go`. A definition sets each column that has no default in the database. The definition leaves out the ID and the timestamps, which the database and `model.Create` fill, and the columns that you tag `db:",default"`. -->
各モデルのファクトリとそのステートは、`database/factories`内の、`database/factories/post.go`のようにモデルにちなんだ名前のファイルに配置します。定義では、データベースにデフォルト値がない各カラムに値を設定します。データベースと`model.Create`が値を設定するIDとタイムスタンプ、および`db:",default"`のタグを付けたカラムは、定義から省きます。

<a name="generating-factories"></a>
<!-- ### Generating factories -->
### Generating factories

<!-- You may write a factory by hand, but `make:factory` gives you a head start. Run the command with the model's name, and it reads the model's fields in `models` and writes a factory with a fake value for each column it can fill: -->
ファクトリは手作業で記述することもできますが、`make:factory`を使うと作業を効率よく始められます。モデル名を指定してコマンドを実行すると、`models`内のモデルのフィールドを読み取り、値を設定できる各カラムにダミー値を設定したファクトリを書き出します。

```shell
go run . make:factory Post
```

```text
◆ Factory created at `database/factories/post.go`.
```

<!-- The command picks each fake value from the field's name and type, such as `fake.Unique().Email()` for `Email` and `fake.Sentence()` for `Title`. The generated factory leaves out the ID, the timestamps, foreign keys such as `UserID`, relationships, and pointer fields, whose columns may be NULL. -->
このコマンドは、フィールドの名前と型に基づいて各ダミー値を選びます。たとえば、`Email`には`fake.Unique().Email()`、`Title`には`fake.Sentence()`を使用します。生成されるファクトリには、ID、タイムスタンプ、`UserID`などの外部キー、リレーションシップ、およびカラムがNULLになり得るポインタフィールドは含まれません。

<!-- For each `belongs_to` or `morph_to` relationship whose key can't be NULL, the command ends the factory with a [`For`](#parents-in-a-factory) that creates the parent with the parent's factory, such as `For("user", User)`. If the parent has no factory yet, the command tells you to run `make:factory` for the parent and add the `For` yourself. Afterward, read the generated factory and adjust its values to fit your data. -->
キーがNULLになれない`belongs_to`または`morph_to`リレーションシップごとに、このコマンドはファクトリの末尾に、親のファクトリを使って親を作成する[`For`](#parents-in-a-factory)を追加します。たとえば、`For("user", User)`です。親のファクトリがまだない場合、コマンドは親に対して`make:factory`を実行し、`For`を自分で追加するよう案内します。その後、生成されたファクトリを読み、データに合うように値を調整してください。

<a name="parents-in-a-factory"></a>
<!-- ### Parents in a factory -->
### Parents in a factory

<!-- A post belongs to a user, so a post's factory needs a user to create each post with. For example, here's a factory for a `Post` model like the one in the [model relationships guide](model-relationships.md#belongs-to), which has a `UserID` column, a `PublishedAt` column that may be NULL, and a `User` field tagged `model:"belongs_to"`: -->
投稿はユーザーに属するため、投稿のファクトリには、各投稿の作成時に関連付けるユーザーが必要です。たとえば、以下は[model relationships guide](model-relationships.md#belongs-to)にあるような`Post`モデルのファクトリです。このモデルには、`UserID`カラム、NULLになり得る`PublishedAt`カラム、および`model:"belongs_to"`タグが付いた`User`フィールドがあります。

```go
// database/factories/post.go
package factories

import (
	"github.com/laravel/go-framework/factory"

	"app/models"
)

// Post makes a draft post, with a user of its own.
var Post = factory.New(func(fake *factory.Faker) models.Post {
	return models.Post{Title: fake.Sentence()}
}).For("user", User)

// Published makes the post published a day ago.
func Published(fake *factory.Faker, post *models.Post) {
	post.PublishedAt = new(fake.Now().AddDate(0, 0, -1))
}
```

<!-- Before the factory inserts each post, `For("user", User)` creates a user with the `User` factory, sets the post's `user_id`, and puts the user in the post's `User` field. Each post gets a user of its own. When a test gives the post its user, with [`For`](#belongs-to) or a state that sets `UserID`, the `User` factory doesn't run. -->
ファクトリが各投稿を挿入する前に、`For("user", User)`は`User`ファクトリでユーザーを作成し、投稿の`user_id`を設定して、そのユーザーを投稿の`User`フィールドに格納します。投稿ごとに専用のユーザーが作成されます。テストが[`For`](#belongs-to)または`UserID`を設定するステートを使って投稿にユーザーを指定した場合、`User`ファクトリは実行されません。

<!-- You may also end a factory with `For` on a [`morph_to`](model-relationships.md#polymorphic-relationships) relationship. For example, a comment's factory may end with `For("commentable", Post)`, so each comment gets a post of its own. A test that passes `For("commentable", video)` puts the comment on a video instead. -->
[`morph_to`](model-relationships.md#polymorphic-relationships)リレーションシップに対する`For`でファクトリを終えることもできます。たとえば、コメントのファクトリを`For("commentable", Post)`で終えると、コメントごとに専用の投稿が作成されます。`For("commentable", video)`を渡すテストでは、代わりにコメントが動画に関連付けられます。

<a name="factory-states"></a>
<!-- ### Factory states -->
### Factory states

<!-- Many tests need a variation of a model, such as a post that's published or a user who hasn't verified their email address. A state is a named change to the model that tests can combine. Write each state as a function that takes the faker and a pointer to the model and sets the columns it changes, as `Published` in `database/factories/post.go` and `Unverified` in `database/factories/user.go` do. -->
多くのテストでは、公開済みの投稿やメールアドレスを確認していないユーザーなど、モデルのバリエーションが必要になります。ステートとは、テストで組み合わせて使用できる、名前付きのモデルへの変更です。`database/factories/post.go`の`Published`や`database/factories/user.go`の`Unverified`と同様に、各ステートはfakerとモデルへのポインタを受け取り、変更するカラムを設定する関数として記述してください。

<!-- To apply states, pass them to the factory's `State` method. The states apply in order after the definition, so when two states set the same column, the later state's value wins: -->
ステートを適用するには、ファクトリの`State`メソッドに渡します。ステートは定義の後に順番に適用されるため、2つのステートが同じカラムを設定する場合は、後のステートの値が優先されます。

```go
user := client.Create(factories.User.State(factories.Unverified))
post := client.Create(factories.Post.State(factories.Published))
```

<!-- A state that sets a time should read the time from `fake.Now()`, which returns the application's time, rather than from `time.Now()`. In a test that [travels in time](testing.md#time-travel), `Published` then sets a time a day before the test's time. For example, say your `/posts/recent` page lists the posts published in the last week. This test travels to a day in 2030 before it creates the post, and the post still shows, because `Published` dated the post the day before: -->
時刻を設定するステートでは、`time.Now()`ではなく、アプリケーションの時刻を返す`fake.Now()`から時刻を取得してください。[travels in time](testing.md#time-travel)テストでは、`Published`はテストの時刻の1日前の時刻を設定します。たとえば、`/posts/recent`ページに過去1週間に公開された投稿が一覧表示されるとします。このテストは、投稿を作成する前に2030のある日に移動しますが、`Published`が投稿の日付をその前日に設定したため、投稿は引き続き表示されます。

```go
client := tests.New(t).TravelTo(time.Date(2030, time.March, 4, 9, 0, 0, 0, time.UTC))
client.Create(factories.Post.State(factories.Published), func(p *models.Post) { p.Title = "Hello" })

client.Get("/posts/recent").AssertSee("Hello")
```

<!-- The function literal after the factory sets the post's title for that one call, as the [overriding columns](#overriding-columns) section explains. -->
ファクトリの後に指定する関数リテラルは、[overriding columns](#overriding-columns)セクションで説明しているように、その呼び出しに限って投稿のタイトルを設定します。

<!-- A factory's methods return a new factory and leave the factory you call them on unchanged. To name a variation that several tests use, call `State` and keep the new factory in a variable: -->
ファクトリのメソッドは新しいファクトリを返し、呼び出し元のファクトリは変更しません。複数のテストで使うバリエーションに名前を付けるには、`State`を呼び出し、新しいファクトリを変数に保持します。

```go
// database/factories/post.go
var PublishedPost = Post.State(Published)
```

<a name="creating-models-with-factories"></a>
<!-- ## Creating models with factories -->
## Creating models with factories

<!-- In a test, create models with the test client's `Create` and `CreateMany` methods. Both insert through the client's database, so with [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database), the rows disappear when the test ends. Both also fail the test when an insert fails, so you don't check an error: -->
テストでは、テストクライアントの`Create`メソッドと`CreateMany`メソッドでモデルを作成します。どちらもクライアントのデータベースを通じて挿入するため、[`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database)を使うと、テスト終了時に行が削除されます。また、どちらも挿入に失敗するとテストを失敗させるため、エラーを確認する必要はありません。

```go
user := client.Create(factories.User)
users := client.CreateMany(3, factories.User.State(factories.Unverified))
```

<!-- `Create` returns the model as the database stored it, with its ID, timestamps, and defaults. `CreateMany` creates all of its models in one transaction, so when one insert fails, none of the models stay. -->
`Create`は、ID、タイムスタンプ、デフォルト値を含め、データベースに保存された状態のモデルを返します。`CreateMany`はすべてのモデルを1つのトランザクションで作成するため、1つでも挿入に失敗すると、モデルはどれも残りません。

<a name="overriding-columns"></a>
<!-- ### Overriding columns -->
### Overriding columns

<!-- Sometimes a test checks a specific value, such as a user's name on their profile page. To set a column for one call, pass a function literal after the factory. The function takes only the model and may set any field, and the compiler checks each field's name and type: -->
テストでは、プロフィールページに表示されるユーザー名など、特定の値を確認することがあります。1回の呼び出しに対してカラムを設定するには、ファクトリの後に関数リテラルを渡します。この関数はモデルのみを受け取り、任意のフィールドを設定できます。コンパイラは各フィールドの名前と型をチェックします。

```go
taylor := client.Create(factories.User, func(u *models.User) {
	u.Name = "Taylor"
	u.Email = "taylor@laravel.com"
})
```

<!-- When tests need the same change in several places, make it a named state in `database/factories`, and apply it with `State`. -->
テストの複数の箇所で同じ変更が必要な場合は、`database/factories`で名前付きのステートとして定義し、`State`で適用します。

<a name="making-models-without-saving-them"></a>
<!-- ### Making models without saving them -->
### Making models without saving them

<!-- Some code takes a model but never reads the database, such as a [policy](authorization.md) or a function that formats a user's name. `Make` builds the model with the definition and states but doesn't insert it, so its ID is zero. `Make` creates no parents, so the post below has no user unless you pass `For` a user that exists: -->
[policy](authorization.md)やユーザー名を整形する関数など、モデルを受け取ってもデータベースを一切読み取らないコードもあります。`Make`は定義とステートを使ってモデルを構築しますが、挿入はしないため、IDはゼロになります。`Make`は親モデルを作成しないため、`For`に既存のユーザーを渡さない限り、以下の投稿にはユーザーがありません。

```go
post := client.Make(factories.Post.State(factories.Published))
```

<a name="sequences"></a>
<!-- ### Sequences -->
### Sequences

<!-- Sometimes each model of a call needs a different value, such as a list where every other post is published. `Sequence` returns a factory that calls your function with the faker, each model, and the model's index in the call, counting from 0: -->
投稿が1つおきに公開されるリストなど、1回の呼び出しで作成する各モデルに異なる値が必要な場合があります。`Sequence`は、faker、各モデル、およびその呼び出し内でのモデルのインデックスを引数にして、指定した関数を呼び出すファクトリを返します。インデックスは0から数えます。

```go
posts := client.CreateMany(10, factories.Post.Sequence(func(fake *factory.Faker, post *models.Post, i int) {
	if i%2 == 0 {
		factories.Published(fake, post)
	}
}))
```

<!-- Five of the ten posts are published. Each `CreateMany` counts from 0 again. -->
10件の投稿のうち5件が公開されます。各`CreateMany`は、再び0からカウントします。

<a name="factory-relationships"></a>
<!-- ## Factory relationships -->
## Factory relationships

<!-- Most tests need related rows, such as a user with a few posts or a post with tags. A factory's relationship methods create those rows along with the model. Each method takes the name of a relationship field in snake case, as `model.Load` does, such as `"user"` for `User` and `"posts"` for `Posts`. When the model has no relationship by that name, or the relationship is of the wrong kind, the method panics with a message that names the fix, so the first test that uses the factory finds the mistake. -->
ほとんどのテストでは、いくつかの投稿を持つユーザーやタグ付きの投稿など、関連する行が必要です。ファクトリーのリレーションメソッドは、モデルとともにそれらの行を作成します。各メソッドは、`model.Load`と同様に、リレーションフィールドの名前をスネークケースで受け取ります。たとえば、`User`には`"user"`、`Posts`には`"posts"`を指定します。モデルにその名前のリレーションがない場合や、リレーションの種類が正しくない場合、メソッドは修正方法を示すメッセージとともにパニックを起こすため、そのファクトリーを使用する最初のテストで間違いが見つかります。

<a name="belongs-to"></a>
<!-- ### Belongs to -->
### Belongs to

<!-- `For` gives every model a parent through a `belongs_to` relationship. You may pass `For` a model that exists or a factory that creates the parent: -->
`For`は、`belongs_to`リレーションを通じて各モデルに親を割り当てます。`For`には、既存のモデルか、親を作成するファクトリーを渡せます。

```go
user := client.Create(factories.User)

posts := client.CreateMany(3, factories.Post.For("user", user))
posts = client.CreateMany(3, factories.Post.For("user", factories.User.State(factories.Unverified)))
```

<!-- The first call gives all three posts to `user`. The second call creates an unverified user for each post. In both calls, the `For("user", User)` in the `Post` factory doesn't run, because a later `For` on the same relationship replaces it. To give several models one new parent, create the parent first and pass the model, as the first call does. -->
最初の呼び出しは、3件すべての投稿を`user`に関連付けます。2番目の呼び出しは、各投稿に対して未検証のユーザーを作成します。どちらの呼び出しでも、`Post`ファクトリー内の`For("user", User)`は実行されません。同じリレーションに対する後続の`For`によって置き換えられるためです。複数のモデルに1つの新しい親を割り当てるには、最初の呼び出しのように、先に親を作成してそのモデルを渡します。

<!-- `For` also takes a [`morph_to`](model-relationships.md#polymorphic-relationships) relationship. For the parent, pass a model or a factory of any model that implements the relationship's interface. `For` sets the type column along with the key. In this example, the first call puts all three comments on `video`, and the second call creates a post for each comment: -->
`For`は[`morph_to`](model-relationships.md#polymorphic-relationships)リレーションも受け取ります。親には、そのリレーションのインターフェースを実装する任意のモデル、またはそのモデルのファクトリーを渡します。`For`は、キーとともに型カラムも設定します。この例では、最初の呼び出しは3件すべてのコメントを`video`に関連付け、2番目の呼び出しは各コメントに対して投稿を作成します。

```go
video := client.Create(factories.Video)

comments := client.CreateMany(3, factories.Comment.For("commentable", video))
comments = client.CreateMany(3, factories.Comment.For("commentable", factories.Post))
```

<a name="has-one-and-has-many"></a>
<!-- ### Has one and has many -->
### Has one and has many

<!-- `Has` creates related models for each model through a `has_one` or `has_many` relationship. Pass `Has` the relationship, how many related models to create, and their factory: -->
`Has`は、`has_one`または`has_many`リレーションを通じて、各モデルに関連するモデルを作成します。`Has`には、リレーション、作成する関連モデルの数、およびそれらのファクトリーを渡します。

```go
user := client.Create(factories.User.Has("posts", 3, factories.Post.State(factories.Published)))

fmt.Println(len(user.Posts)) // 3
```

<!-- Each post's `user_id` is the new user's ID, so the post factory's own `For("user", User)` doesn't create another user. The models a factory creates come back holding the relationships that the factory wrote, so `user.Posts` holds the three posts without a query, and each post's `User` holds the user. -->
各投稿の`user_id`は新しいユーザーのIDになるため、投稿ファクトリー自体の`For("user", User)`は別のユーザーを作成しません。ファクトリーが作成したモデルは、そのファクトリーが書き込んだリレーションを保持した状態で返されるため、`user.Posts`はクエリなしで3件の投稿を保持し、各投稿の`User`はそのユーザーを保持します。

<!-- `Has` also creates children through a `morph_one` or `morph_many` relationship, and sets each child's type column too. For example, `factories.Post.Has("comments", 2, factories.Comment)` puts both comments on the new post, so the comment factory's `For("commentable", Post)` creates no other post. Each comment's `Commentable` field holds the new post. -->
`Has`は、`morph_one`または`morph_many`リレーションを通じて子も作成し、各子の型カラムも設定します。たとえば、`factories.Post.Has("comments", 2, factories.Comment)`は両方のコメントを新しい投稿に関連付けるため、コメントファクトリーの`For("commentable", Post)`は別の投稿を作成しません。各コメントの`Commentable`フィールドは、その新しい投稿を保持します。

<!-- You may nest `Has` calls to build several levels of rows at once: -->
`Has` の呼び出しをネストすると、複数階層の行を一度に作成できます。

```go
users := client.CreateMany(5, factories.User.Has("posts", 3, factories.Post.Has("comments", 2, factories.Comment)))
```

<!-- This creates 5 users, 15 posts, and 30 comments in one transaction. -->
これにより、1つのトランザクションで 5 人のユーザー、15 件の投稿、30 件のコメントが作成されます。

<a name="belongs-to-many"></a>
<!-- ### Belongs to many -->
### Belongs to many

<!-- A post may have several tags, and each tag may belong to many posts. Through a `belongs_to_many` relationship, `Has` creates the related models and their join rows. To link models that already exist, pass their keys to `Attach`: -->
投稿には複数のタグを付けることができ、各タグは複数の投稿に属することができます。`belongs_to_many` リレーションを通じて、`Has` は関連モデルとその中間テーブルの行を作成します。既存のモデルを関連付けるには、そのキーを `Attach` に渡します。

```go
post := client.Create(factories.Post.Has("tags", 3, factories.Tag))

tags := client.CreateMany(3, factories.Tag)
posts := client.CreateMany(5, factories.Post.Attach("tags", tags[0].ID, tags[1].ID, tags[2].ID))
```

<!-- The second call links the same three tags to each of the five posts, and each post comes back holding its tags. `Has` and `Attach` also work through [`morph_to_many` and `morphed_by_many`](model-relationships.md#many-to-many-polymorphic-relationships) relationships, and write the type column of each join row. -->
2回目の呼び出しでは、5件の投稿それぞれに同じ3つのタグが関連付けられ、各投稿はタグを保持した状態で返されます。`Has` と `Attach` は [`morph_to_many` and `morphed_by_many`](model-relationships.md#many-to-many-polymorphic-relationships) リレーションでも動作し、中間テーブルの各行の型カラムに値を書き込みます。

<!-- Sometimes the join rows have columns of their own, such as whether a tag is pinned to the post. `HasWith` takes a function that returns the join row's values for each related model by the model's index. In this example, the first tag is pinned and the second isn't: -->
中間テーブルの行には、タグが投稿に固定されているかどうかなど、独自のカラムがある場合があります。`HasWith` は、各関連モデルのインデックスに基づいて、そのモデルの中間テーブルの行の値を返す関数を受け取ります。この例では、最初のタグは固定され、2番目のタグは固定されません。

```go
post := client.Create(factories.Post.HasWith("tags", 2, factories.Tag, func(i int) db.Values {
	return db.Values{"pinned": i == 0}
}))
```

<!-- To set join row columns while linking tags that exist, pass `AttachWith` a map of each tag's key to its values, as [`model.AttachWith`](model-relationships.md#attaching-and-syncing-join-rows) takes: -->
既存のタグを関連付ける際に中間テーブルの行のカラムを設定するには、[`model.AttachWith`](model-relationships.md#attaching-and-syncing-join-rows) が受け取る形式と同様に、各タグのキーをその値に対応付けるマップを `AttachWith` に渡します。

```go
posts := client.CreateMany(5, factories.Post.AttachWith("tags", map[int64]db.Values{
	tags[0].ID: {"pinned": true},
	tags[1].ID: {"pinned": false},
}))
```

<a name="recycling-models"></a>
<!-- ### Recycling models -->
### Recycling models

<!-- A comment belongs to a post and a user, and the post belongs to a user too. So when you create a comment with its factory, the factory creates two users, one for the comment's author and one for the post's author. `Recycle` hands an existing model to every `For` in the create, including the parents' own `For` calls, wherever the `For` would create a model of that type: -->
コメントは投稿とユーザーに属し、投稿もユーザーに属します。そのため、ファクトリーでコメントを作成すると、ファクトリーはコメントの作成者用と投稿の作成者用に、それぞれ1人ずつ、合計2人のユーザーを作成します。`Recycle` は、作成処理内のすべての `For` に対し、親自身の `For` 呼び出しも含め、`For` がその型のモデルを作成する箇所で既存のモデルを渡します。

```go
user := client.Create(factories.User)

comments := client.CreateMany(3, factories.Comment.Recycle(user))
```

<!-- Every comment and every post belong to `user`. You may also pass `Recycle` a slice, such as `users`, and the factory picks one of the slice's models at random for each parent. -->
すべてのコメントとすべての投稿は `user` に属します。`Recycle` には `users` などのスライスを渡すこともでき、その場合、ファクトリーは各親に対してスライス内のモデルをランダムに1つ選択します。

<a name="callbacks"></a>
<!-- ## Callbacks -->
## Callbacks

<!-- Sometimes a created model needs work beyond its columns and related models, such as linking a user to an admin role that other users share. `AfterCreating` runs a function with each model that the factory creates, inside the create's transaction: -->
作成したモデルには、カラムや関連モデル以外の処理が必要になることがあります。たとえば、他のユーザーと共有する管理者ロールにユーザーを紐付ける処理です。`AfterCreating` は、ファクトリが作成する各モデルに対して、作成処理のトランザクション内で関数を実行します。

```go
// database/factories/user.go
var Admin = User.AfterCreating(func(ctx context.Context, user *models.User) error {
	role, _, err := model.FirstOrCreate[models.Role](ctx, db.Values{"name": "admin"}, nil)
	if err != nil {
		return err
	}

	return model.Attach(ctx, user, "roles", role.ID)
})
```

<!-- When the function runs, the model already holds the relationships that the factory wrote with `Has`. Write with the function's `ctx`, so the work joins the create's transaction. If the function returns an error, the create rolls back and the caller gets the error. -->
関数の実行時には、モデルはすでにファクトリが `Has` で書き込んだリレーションを保持しています。処理が作成処理のトランザクションに参加するように、関数の `ctx` を使って書き込んでください。関数がエラーを返すと、作成処理はロールバックされ、呼び出し元にエラーが返されます。

<a name="inserting-many-rows"></a>
<!-- ## Inserting many rows -->
## Inserting many rows

<!-- A seeder that needs thousands of rows doesn't need each row back as a model. `InsertMany` writes the rows with multi-row inserts and returns only an error. For example, this [seeder](#using-factories-in-seeders) spreads ten thousand comments over ten users and fifty posts: -->
数千行を必要とするシーダーでも、各行をモデルとして受け取る必要はありません。`InsertMany` は複数行の INSERT で行を書き込み、エラーのみを返します。たとえば、この [seeder](#using-factories-in-seeders) は 1 万件のコメントを 10 人のユーザーと 50 件の投稿に分散させます。

```go
func comments(ctx context.Context) error {
	users, err := factories.User.CreateMany(ctx, 10)
	if err != nil {
		return err
	}

	posts, err := factories.Post.Recycle(users).CreateMany(ctx, 50)
	if err != nil {
		return err
	}

	return factories.Comment.Recycle(users, posts).InsertMany(ctx, 10_000)
}
```

<!-- `InsertMany` sets timestamps but runs no hooks, events, or `AfterCreating` callbacks. `InsertMany` can't create related models, so give the factory parents that exist. You may recycle the parents, pass a model to `For`, or set the foreign key in a state. Otherwise, `InsertMany` returns an error before it writes any rows. In a test, `client.InsertMany` writes the rows as the factory's `InsertMany` does, and fails the test on an error. -->
`InsertMany` はタイムスタンプを設定しますが、フック、イベント、`AfterCreating` コールバックは実行しません。`InsertMany` は関連モデルを作成できないため、既存の親モデルをファクトリに渡してください。親モデルを再利用するか、`For` にモデルを渡すか、ステートで外部キーを設定できます。そうしないと、`InsertMany` は行を書き込む前にエラーを返します。テストでは、`client.InsertMany` はファクトリの `InsertMany` と同じように行を書き込み、エラーが発生するとテストを失敗させます。

<a name="using-factories-in-seeders"></a>
<!-- ## Using factories in seeders -->
## Using factories in seeders

<!-- A [seeder](seeding.md) has no test client, so it calls the factory's own `Create`, `CreateMany`, and `InsertMany` methods, which take a context and return an error. These methods write with the context, so a seeder's rows belong to the run's transaction. For example, this seeder creates ten users with three posts each: -->
[seeder](seeding.md) にはテストクライアントがないため、ファクトリ自身の `Create`、`CreateMany`、`InsertMany` メソッドを呼び出します。これらのメソッドはコンテキストを受け取り、エラーを返します。これらのメソッドはそのコンテキストを使って書き込むため、シーダーの行はその実行のトランザクションに属します。たとえば、このシーダーは、それぞれ 3 件の投稿を持つ 10 人のユーザーを作成します。

```go
// database/seeders/users.go
package seeders

import (
	"context"

	"app/database/factories"
)

func users(ctx context.Context) error {
	_, err := factories.User.Has("posts", 3, factories.Post).CreateMany(ctx, 10)

	return err
}
```

<!-- Every factory in one `db:seed` run shares the run's faker. The shared faker's [unique values](#unique-values) don't repeat across seeders, and the faker hashes the password once with your application's [hasher](hashing.md). Writes through a factory dispatch [model events](models.md#events), so to seed without events, pass `event.Muted(ctx)` in place of `ctx`. -->
1 回の `db:seed` の実行に含まれるすべてのファクトリは、その実行の faker を共有します。共有される faker の [unique values](#unique-values) はシーダー間で重複せず、faker はアプリケーションの [hasher](hashing.md) を使ってパスワードを一度だけハッシュ化します。ファクトリを通じた書き込みは [model events](models.md#events) をディスパッチするため、イベントなしでシードするには、`ctx` の代わりに `event.Muted(ctx)` を渡してください。

<a name="fake-data"></a>
<!-- ## Fake data -->
## Fake data

<!-- A factory needs values that look like real data, such as a person's name for a user or a sentence for a post's title. A factory's definition, states, and sequences receive a `*factory.Faker`, which makes those values at random. Call the faker's methods for each column: -->
ファクトリには、ユーザーの人名や投稿タイトルの文など、実際のデータらしい値が必要です。ファクトリの定義、ステート、シーケンスは `*factory.Faker` を受け取り、これがそれらの値をランダムに生成します。各カラムに対して faker のメソッドを呼び出してください。

<!--
| Method | Returns |
| --- | --- |
| `Name()`, `FirstName()`, `LastName()`, `UserName()` | A person's name, or part of one |
| `Email()` | An address at `example.com`, `example.org`, or `example.net`, which can't receive mail |
| `Word()`, `Words(5)`, `Sentence()`, `Paragraph()`, `Paragraphs(3)` | Lorem ipsum text |
| `Number(1, 100)` | A whole number from 1 to 100 |
| `Boolean(25)` | `true` 25% of the time |
| `Pick("draft", "review", "live")` | One of the values |
| `Past(30 * 24 * time.Hour)`, `Future(7 * 24 * time.Hour)` | A `time.Time` within the span before or after the application's time |
| `Company()`, `City()`, `StreetAddress()`, `PhoneNumber()`, `URL()` | Address book data |
| `UUID()`, `Alphanumeric(10)` | Identifiers |
| `Password()` | A hash of `"password"` |
-->
| メソッド | 戻り値 |
| --- | --- |
| `Name()`, `FirstName()`, `LastName()`, `UserName()` | 人の名前、またはその一部 |
| `Email()` | メールを受信できない、`example.com`、`example.org`、または`example.net`のアドレス |
| `Word()`, `Words(5)`, `Sentence()`, `Paragraph()`, `Paragraphs(3)` | Lorem ipsumのテキスト |
| `Number(1, 100)` | 1 から 100 までの整数 |
| `Boolean(25)` | 25%の確率で`true` |
| `Pick("draft", "review", "live")` | 値のいずれか1つ |
| `Past(30 * 24 * time.Hour)`, `Future(7 * 24 * time.Hour)` | アプリケーションの時刻より前または後の指定期間内の `time.Time` |
| `Company()`, `City()`, `StreetAddress()`, `PhoneNumber()`, `URL()` | アドレス帳のデータ |
| `UUID()`, `Alphanumeric(10)` | 識別子 |
| `Password()` | `"password"` のハッシュ |

<!-- `Past` and `Future` count from the application's clock, so in a test that [travels in time](testing.md#time-travel), a factory's `PublishedAt: fake.Past(7 * 24 * time.Hour)` is still a week before the test's time. -->
`Past` と `Future` はアプリケーションの時計を基準に数えるため、[travels in time](testing.md#time-travel) テストでも、ファクトリーの `PublishedAt: fake.Past(7 * 24 * time.Hour)` はテスト時刻の1週間前のままです。

<a name="unique-values"></a>
<!-- ### Unique values -->
### Unique values

<!-- A column with a unique index, such as `email`, fails an insert when two rows get the same value. For those columns, call `Unique()` before the method. The values that `Unique()` returns don't repeat for that faker: -->
`email` のように一意インデックスを持つカラムでは、2つの行に同じ値が設定されると挿入が失敗します。そのようなカラムでは、メソッドの前に `Unique()` を呼び出してください。`Unique()` が返す値は、その faker 内では重複しません。

```go
Email: fake.Unique().Email(),
```

<!-- When `Unique()` runs short of new values, it adds a number to a value, as in `ayla.hirthe.2@example.net`. `Unique().Number(1, 10)` can't add a number, so it panics once it has given out every number in the range. `Unique()` only checks against the values it made, so a value can still match a row that's already in the table. -->
`Unique()` は新しい値が不足すると、`ayla.hirthe.2@example.net` のように値に数字を追加します。`Unique().Number(1, 10)` は数字を追加できないため、範囲内のすべての数値を返すとパニックを起こします。`Unique()` は自分が生成した値としか照合しないため、テーブルにすでに存在する行と値が一致する可能性は残ります。

<a name="passwords"></a>
<!-- ### Passwords -->
### Passwords

<!-- `Password()` returns a bcrypt hash of `"password"`, so a test can log in as a factory's user with that password. The faker hashes the password once with your application's hasher and returns the same hash after that, so creating a thousand users costs one hash instead of a thousand. The hash uses the rounds that your `BCRYPT_ROUNDS` variable sets. In a test, [`laraveltest.Config`](testing.md#configuring-your-tests) gives the hasher bcrypt's fewest rounds, so tests stay fast. -->
`Password()` は `"password"` の bcrypt ハッシュを返すため、テストではそのパスワードを使ってファクトリーのユーザーとしてログインできます。faker はアプリケーションのハッシャーでパスワードを一度だけハッシュ化し、それ以降は同じハッシュを返すため、1,000人のユーザーを作成しても、ハッシュ化の処理は1,000回ではなく1回で済みます。ハッシュには、`BCRYPT_ROUNDS` 変数で設定されたラウンド数が使われます。テストでは、[`laraveltest.Config`](testing.md#configuring-your-tests) がハッシャーに bcrypt の最小ラウンド数を設定するため、テストを高速に保てます。

<a name="repeatable-values"></a>
<!-- ### Repeatable values -->
### Repeatable values

<!-- When a test fails on a fake value, you want the next run to fail on that value again. The test client seeds its faker from the test's name, so a test gets the same fake values each time it runs. Every client in one test shares that faker, which `client.Faker()` returns, so the clients' unique values don't repeat either. -->
偽の値が原因でテストが失敗した場合、次の実行でもその値で再び失敗してほしいものです。テストクライアントはテスト名を基に faker のシードを設定するため、テストを実行するたびに同じ偽の値が得られます。1つのテスト内のすべてのクライアントは、`client.Faker()` が返すその faker を共有するため、クライアント間でも一意の値が重複しません。

<!-- To make the same values outside a test, such as in a seeder that builds a demo database, give the factories a faker with a `Seed` of your own through `factory.WithFaker`: -->
デモ用データベースを構築するシーダーなど、テストの外でも同じ値を生成するには、`factory.WithFaker` を通じて、独自の `Seed` を設定した faker をファクトリーに渡してください。

```go
ctx = factory.WithFaker(ctx, &factory.Faker{Hasher: hash.Hasher{Rounds: config.From(ctx).Hashing.Rounds}, Seed: 42})
```

<a name="testing-with-factories"></a>
<!-- ## Testing with factories -->
## Testing with factories

<!-- In a test, create the rows you need with factories, make your request, then check the database. `AssertModelExists` and `AssertModelMissing` look up a model's row by its ID, and work beside the other [database assertions](testing.md#database-assertions). For example, this test checks that a user can delete their own post: -->
テストでは、ファクトリーで必要な行を作成し、リクエストを送信してから、データベースを確認します。`AssertModelExists` と `AssertModelMissing` はモデルの行を ID で検索し、ほかの [database assertions](testing.md#database-assertions) と併用できます。たとえば、次のテストでは、ユーザーが自分の投稿を削除できることを確認します。

```go
// tests/feature/posts_test.go
package feature_test

import (
	"fmt"
	"testing"

	"app/database/factories"
	"app/tests"
)

func TestUsersCanDeleteTheirPosts(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	post := client.Create(factories.Post.For("user", user))

	client.ActingAs(&user).Delete(fmt.Sprintf("/posts/%d", post.ID)).AssertRedirect("/posts")

	client.AssertModelMissing(&post)
}
```

<!-- Fake values change from one test to the next, so assert the values your test set, or read the values from the models that the factory returned, as in `user.Email`. -->
偽の値はテストごとに変わるため、テストで設定した値をアサートするか、`user.Email` のようにファクトリーが返したモデルから値を読み取ってください。
