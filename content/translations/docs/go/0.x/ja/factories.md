<!-- # Database: Model Factories -->
# Database: Model Factories

- [Introduction](#introduction)
- [Defining factories](#defining-factories)
    - [Where factories live](#where-factories-live)
    - [Parents in a factory](#parents-in-a-factory)
    - [Factory states](#factory-states)
- [Creating models with factories](#creating-models-with-factories)
    - [Using factories in seeders](#using-factories-in-seeders)
    - [Overriding columns](#overriding-columns)
    - [Making models without saving them](#making-models-without-saving-them)
    - [Sequences](#sequences)
- [Factory relationships](#factory-relationships)
    - [Has one and has many](#has-one-and-has-many)
    - [Belongs to](#belongs-to)
    - [Belongs to many](#belongs-to-many)
    - [Recycling models](#recycling-models)
- [After creating callbacks](#after-creating-callbacks)
- [Inserting many rows](#inserting-many-rows)
- [Fake data](#fake-data)
    - [Unique values](#unique-values)
    - [Passwords](#passwords)
    - [Repeatable values](#repeatable-values)
- [Testing with factories](#testing-with-factories)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When you test your application or seed your database, you often need realistic rows to work with, such as a user and a post for an authorization test or fifty users for a local demo. Writing out every column in every test adds boilerplate, and when you add a required column, every one of those tests breaks. -->
アプリケーションのテストやデータベースのシーディングでは、認可テスト用のユーザーと投稿、ローカルデモ用の50人のユーザーなど、現実的な行がよく必要になります。すべてのテストで全カラムを書くと定型コードが増え、必須カラムを追加するたびにテストがすべて壊れます。

<!-- Model factories give each model a sensible default for each column, so your tests and seeders only set the columns they care about. In a test, you create models through the test client: -->
モデルファクトリは各モデルのカラムに適切なデフォルト値を与えるため、テストやシーダでは必要なカラムだけを設定できます。テストではテストクライアントでモデルを作成します。

```go
user := client.Create(factories.User)
posts := client.CreateMany(3, factories.Post.For(user))
```

<!-- `For(user)` gives all three posts to the same user. If a post belongs to a user as both an author and an editor, choose the relationship by name, as in `factories.Post.For(user, "author")`. -->
`For(user)`は、3件の投稿すべてを同じユーザーに関連付けます。投稿が作成者と編集者の両方としてユーザーに属する場合は、`factories.Post.For(user, "author")`のようにリレーション名を指定します。

<!-- New applications include a factory for the `User` model in `database/factories/user.go`: -->
新しいアプリケーションには、`database/factories/user.go` に `User` モデルのファクトリが含まれています。

```go
// database/factories/user.go
package factories

import (
	"go.laravel.com/factory"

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

<!-- `factory.New` takes the factory's definition, a function that receives a `*factory.Faker` for generating [fake data](#fake-data) and returns the model with its default values. It returns a `*factory.Factory[models.User]`, which you keep in a package variable. `Unverified` is a reusable [state](#factory-states), a plain function that changes a model the factory built. You don't register factories or states anywhere. -->
`factory.New` はファクトリの定義関数を受け取ります。この関数は [fake data](#fake-data) を生成する `*factory.Faker` を受け取り、デフォルト値を設定したモデルを返します。戻り値の `*factory.Factory[models.User]` はパッケージ変数で保持します。`Unverified` は、ファクトリが構築したモデルを変更する通常の関数で、再利用可能な [state](#factory-states) です。ファクトリやステートの登録は不要です。

<!-- Factories insert their models with [`model.Create`](models.md#creating-models), so [hooks](models.md#hooks), [events](models.md#events), timestamps, and database defaults behave as they do in a handler. Each `Create` or `CreateMany` call runs in a single transaction, so a model, its parents, and its children commit or roll back together. -->
ファクトリは [`model.Create`](models.md#creating-models) でモデルを挿入するため、[hooks](models.md#hooks)、[events](models.md#events)、タイムスタンプ、データベースのデフォルト値はハンドラーと同様に動作します。各 `Create` または `CreateMany` 呼び出しは単一のトランザクションで実行され、モデルと親子が一緒にコミットまたはロールバックされます。

<a name="defining-factories"></a>
<!-- ## Defining factories -->
## Defining factories

<a name="where-factories-live"></a>
<!-- ### Where factories live -->
### Where factories live

<!-- Keep each model's factory and its states in `database/factories`, in a file named for the model (for example, `database/factories/post.go`). Every file in the directory belongs to the `factories` package, so tests and seeders import `app/database/factories` once and reach each factory by name, like `factories.Post`. -->
各モデルのファクトリとそのステートは、`database/factories` 内のモデル名に対応するファイル（例：`database/factories/post.go`）に配置します。このディレクトリ内のすべてのファイルは `factories` パッケージに属するため、テストやシーダーでは `app/database/factories` を一度インポートすれば、`factories.Post` のように名前で各ファクトリにアクセスできます。

<!-- A definition sets each column that has no default in the database. Leave out the ID and the timestamps, which the database and `model.Create` fill in, and any column you've tagged `db:",default"`. When you add a required column to a model, add it to the model's factory too, so the tests that use the factory keep passing. -->
定義では、データベースにデフォルト値がない各カラムを設定します。データベースと `model.Create` が値を設定する ID とタイムスタンプ、および `db:",default"` タグを付けたカラムは省略してください。モデルに必須カラムを追加したら、そのモデルのファクトリにも追加し、ファクトリを使用するテストが引き続き成功するようにしてください。

<a name="parents-in-a-factory"></a>
<!-- ### Parents in a factory -->
### Parents in a factory

<!-- A post belongs to a user, so a post's factory needs a user for each post it creates. For example, here's a factory for a `Post` model like the one in the [model relationships guide](model-relationships.md#belongs-to), which has a `UserID` column, a `PublishedAt` column that may be NULL, and a `User` field tagged `model:"belongs_to"`. Ending the factory with `For(User)` gives each post a user of its own: -->
投稿はユーザーに属するため、投稿のファクトリには、作成する投稿ごとにユーザーが必要です。たとえば、次は[model relationships guide](model-relationships.md#belongs-to)にあるような`Post`モデルのファクトリです。このモデルには、`UserID`カラム、NULLを許容する`PublishedAt`カラム、`model:"belongs_to"`タグが付いた`User`フィールドがあります。ファクトリの末尾に`For(User)`を指定すると、各投稿にそれぞれ別のユーザーが割り当てられます。

```go
// database/factories/post.go
package factories

import (
	"go.laravel.com/factory"

	"app/models"
)

// Post makes a draft post, with a user of its own.
var Post = factory.New(func(fake *factory.Faker) models.Post {
	return models.Post{Title: fake.Sentence()}
}).For(User)
```

<!-- Before the factory inserts each post, it creates a user with the `User` factory in the same transaction, sets the post's `user_id`, and puts the user in the post's `User` field. Whenever a caller supplies a user itself, through a later [`For`](#belongs-to), [`Has`](#has-one-and-has-many), or a state that sets `UserID`, Laravel skips the `User` factory completely. -->
ファクトリは各投稿を挿入する前に、同じトランザクションで `User` ファクトリからユーザーを作り、投稿の `user_id` を設定し、`User` フィールドに格納します。呼び出し側が後続の [`For`](#belongs-to)、[`Has`](#has-one-and-has-many)、または `UserID` を設定するステートでユーザーを指定すると、Laravelは `User` ファクトリを完全にスキップします。

<!-- [`morph_to`](model-relationships.md#polymorphic-relationships) relationships also accept a factory, so a comment's factory may end with `For(Post)`, while a test that calls `For(video)` attaches the comment to a video instead. -->
[`morph_to`](model-relationships.md#polymorphic-relationships)リレーションもファクトリを受け取るため、コメントのファクトリの末尾に`For(Post)`を指定できます。一方、`For(video)`を呼び出すテストでは、コメントは代わりに動画に関連付けられます。

<a name="factory-states"></a>
<!-- ### Factory states -->
### Factory states

<!-- Factory states let you define reusable changes to a model's default values, like a published post or a user who hasn't verified their email address. Write each state as a function that takes the faker and a pointer to the model and sets the columns it changes: -->
ファクトリのステートを使うと、公開済みの投稿やメールアドレスをまだ確認していないユーザーなど、モデルのデフォルト値に対する再利用可能な変更を定義できます。各ステートは、faker とモデルへのポインタを受け取り、変更対象のカラムを設定する関数として記述します。

```go
// database/factories/post.go
func Published(fake *factory.Faker, post *models.Post) {
	post.PublishedAt = new(fake.Now().AddDate(0, 0, -1))
}

func Scheduled(fake *factory.Faker, post *models.Post) {
	post.PublishedAt = new(fake.Future(7 * 24 * time.Hour))
}
```

<!-- To apply states, pass them to the factory's `State` method. States run after the definition in the order you pass them, so when two states set the same column, the later state's value wins: -->
ステートを適用するには、ファクトリの `State` メソッドに渡します。定義の後に渡した順序で実行されるため、同じカラムを設定する場合は後のステートの値が優先されます。

```go
post := client.Create(factories.Post.State(factories.Published))
```

<!-- If a state needs a value from the caller (like a post's title), write a function that takes the value and returns the state: -->
ステートが呼び出し元からの値（投稿のタイトルなど）を必要とする場合は、その値を受け取ってステートを返す関数を記述します。

```go
// database/factories/post.go
func Titled(title string) func(*factory.Faker, *models.Post) {
	return func(_ *factory.Faker, post *models.Post) {
		post.Title = title
	}
}
```

<!-- Then pass the returned state to `State` as you would any other: `factories.Post.State(factories.Titled("Hello"))`. -->
次に、返されたステートを他のステートと同じように `State` に渡します：`factories.Post.State(factories.Titled("Hello"))`。

<!-- A factory's methods return a new factory and leave the factory you call them on unchanged. If several tests use the same variation, you may call `State` once and keep the new factory in a variable: -->
ファクトリのメソッドは新しいファクトリを返し、呼び出し元のファクトリは変更しません。複数のテストで同じバリエーションを使用する場合は、`State` を一度呼び出し、新しいファクトリを変数に保持できます。

```go
// database/factories/post.go
var PublishedPost = Post.State(Published)
```

<!--
> [!NOTE]
> A state that sets a time should read it from `fake.Now()`, `fake.Past`, or `fake.Future` rather than from `time.Now()`. The faker counts from your application's clock, so in a test that [travels in time](testing.md#time-travel), `Published` still dates the post a day before the test's time.
-->
> [!NOTE]
> 時刻を設定するステートでは、`time.Now()` ではなく、`fake.Now()`、`fake.Past`、または `fake.Future` から時刻を取得してください。faker はアプリケーションの時計を基準にするため、[travels in time](testing.md#time-travel) テストでも、`Published` は投稿の日付をテスト時刻の1日前に設定します。

<a name="creating-models-with-factories"></a>
<!-- ## Creating models with factories -->
## Creating models with factories

<!-- In a test, create models with the test client's `Create` and `CreateMany` methods. `Create` inserts a single model and returns it as the database stored it, with its ID, timestamps, and defaults. `CreateMany` inserts the number of models you ask for and returns a slice: -->
テストでは、テストクライアントの `Create` と `CreateMany` でモデルを作ります。`Create` は1つ挿入し、ID、タイムスタンプ、デフォルト値を含め、データベースに保存された状態で返します。`CreateMany` は指定数を挿入し、スライスを返します。

```go
user := client.Create(factories.User)

users := client.CreateMany(3, factories.User.State(factories.Unverified))
```

<!-- Both methods insert through the client's database, so with [`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database), the rows disappear when the test ends. Both also fail the test when an insert fails, so you don't check an error. `CreateMany` creates all of its models in one transaction, so when one insert fails, none of the models stay. -->
どちらもクライアントのデータベースに挿入するため、[`laraveltest.RefreshDatabase`](testing.md#refreshing-the-database) を使うとテスト終了時に行が消えます。挿入失敗時はテストも失敗するため、エラー確認は不要です。`CreateMany` はすべてを1つのトランザクションで作り、1件でも失敗すると何も残りません。

<a name="using-factories-in-seeders"></a>
<!-- ### Using factories in seeders -->
### Using factories in seeders

<!-- A [seeder](seeding.md) has no test client, so it calls the factory's own `Create`, `CreateMany`, and `InsertMany` methods, which take a `context.Context` and return an error. The methods write through that context, so the rows join the seeder's transaction. For example, this seeder creates ten users with three posts each: -->
[seeder](seeding.md) にはテストクライアントがないため、ファクトリ自身の `Create`、`CreateMany`、`InsertMany` を呼び出します。これらは `context.Context` を受け取り、エラーを返します。そのコンテキストで書き込むため、シーダのトランザクションに参加します。次のシーダは10人のユーザーと、各ユーザーに3件の投稿を作ります。

```go
// database/seeders/users.go
package seeders

import (
	"context"

	"app/database/factories"
)

func users(ctx context.Context) error {
	_, err := factories.User.Has(3, factories.Post).CreateMany(ctx, 10)

	return err
}
```

<!-- Every factory in one `db:seed` run shares the run's faker, so the faker's [unique values](#unique-values) don't repeat across seeders, and it hashes the [password](#passwords) only once. -->
1回の `db:seed` 実行で全ファクトリがfakerを共有するため、シーダ間で [unique values](#unique-values) が重複せず、[password](#passwords) のハッシュ計算も1回だけです。

<!--
> [!NOTE]
> Factories dispatch [model events](models.md#events) for every model they create, so a listener might send a welcome email to each seeded user. To seed without events, pass `event.Muted(ctx)` in place of `ctx`.
-->
> [!NOTE]
> ファクトリは作成するすべてのモデルに対して [model events](models.md#events) をディスパッチするため、リスナーがシードされた各ユーザーにウェルカムメールを送信する可能性があります。イベントを発生させずにシードするには、`ctx` の代わりに `event.Muted(ctx)` を渡してください。

<a name="overriding-columns"></a>
<!-- ### Overriding columns -->
### Overriding columns

<!-- To set specific columns for one call (for example, a user's name that a test checks on their profile page), pass a function literal after the factory. The function receives the model after the factory's states have run, and the compiler checks each field's name and type: -->
1回の呼び出しで特定のカラムを設定するには（たとえば、テストでプロフィールページ上のユーザー名を確認する場合）、ファクトリーの後に関数リテラルを渡します。この関数は、ファクトリーのステートが実行された後のモデルを受け取り、コンパイラが各フィールドの名前と型をチェックします。

```go
taylor := client.Create(factories.User, func(u *models.User) {
	u.Name = "Taylor"
	u.Email = "taylor@laravel.com"
})
```

<!-- You may combine overrides with [`Has`](#has-one-and-has-many) to create related models at the same time: -->
上書きと [`Has`](#has-one-and-has-many) を組み合わせ、関連モデルを同時に作成できます。

```go
user := client.Create(factories.User.Has(3, factories.Post), func(u *models.User) {
	u.Name = "Taylor"
})
```

<!-- An override passed to `CreateMany` applies to every model it creates. To give each model a different value, use a [sequence](#sequences) instead. -->
`CreateMany` への上書きは、作成するすべてのモデルに適用されます。モデルごとに異なる値を与えるには [sequence](#sequences) を使ってください。

<a name="making-models-without-saving-them"></a>
<!-- ### Making models without saving them -->
### Making models without saving them

<!-- Some code takes a model but never reads the database, such as a [policy](authorization.md) or a function that formats a user's name. For that code, `Make` builds the model with the definition and states but doesn't insert it, so its ID is zero: -->
[policy](authorization.md) やユーザー名を整形する関数など、モデルを受け取ってもデータベースを読まないコードがあります。この場合、`Make` は定義とステートでモデルを構築しますが挿入せず、IDは0です。

```go
post := client.Make(factories.Post.State(factories.Published))
```

<!-- `Make` creates no parents, so the post above has no user unless you pass `For` a user that already exists. -->
`Make` は親を作らないため、`For` に既存ユーザーを渡さなければ、上記の投稿にユーザーはありません。

<a name="sequences"></a>
<!-- ### Sequences -->
### Sequences

<!-- Use `Sequence` when a column should vary from one created model to the next. The function receives the faker, each model, and the model's zero-based index in the call. For example, this creates ten users with every second user unverified: -->
作成するモデルごとにカラムを変えるには `Sequence` を使います。関数はfaker、各モデル、その呼び出し内での0始まりのインデックスを受け取ります。次の例は10人作成し、2人に1人を未確認にします。

```go
users := client.CreateMany(10, factories.User.Sequence(func(_ *factory.Faker, user *models.User, i int) {
	if i%2 == 1 {
		user.EmailVerifiedAt = nil
	}
}))
```

<a name="factory-relationships"></a>
<!-- ## Factory relationships -->
## Factory relationships

<!-- Most tests need related rows, like a user with a few posts or a post with tags. `For`, `Has`, `HasOne`, and `HasWith` infer the relationship from the model or factory you pass. If several relationships match, Laravel panics and lists their names. Pass the relationship's name in snake case as the last argument to choose one. -->
ほとんどのテストでは、複数の投稿を持つユーザーやタグが付いた投稿のように、関連する行が必要です。`For`、`Has`、`HasOne`、`HasWith`は、渡されたモデルまたはファクトリからリレーションを推測します。複数のリレーションが一致する場合、Laravelはパニックを発生させ、それらの名前を一覧表示します。リレーションを選択するには、最後の引数にスネークケースでリレーション名を渡します。

<a name="has-one-and-has-many"></a>
<!-- ### Has one and has many -->
### Has one and has many

<!-- Use `Has` to create related child models for each model. Pass the number of children and their factory. For example, `factories.User.Has(3, factories.Post, "posts")` creates three posts per user. If only one writable relationship holds posts, you may omit the name: -->
`Has`を使用すると、各モデルに関連する子モデルを作成できます。子の数とそのファクトリを渡します。たとえば、`factories.User.Has(3, factories.Post, "posts")`はユーザーごとに3件の投稿を作成します。投稿を保持する書き込み可能なリレーションが1つだけの場合は、名前を省略できます。

```go
user := client.Create(factories.User.Has(3, factories.Post.State(factories.Published)))

fmt.Println(len(user.Posts)) // 3
```

<!-- Laravel sets each child's foreign key to the new parent's ID, so the post factory's own `For(User)` doesn't create another user. The returned models hold the relationships that the factory wrote, so `user.Posts` holds the three posts and each post's `User` holds the new user without extra queries. Children created through a `morph_one` or `morph_many` relationship get their type column and their `morph_to` field set too. You may nest `Has` calls to build multi-level trees: -->
Laravelは各子の外部キーに新しい親のIDを設定するため、投稿ファクトリ自体の`For(User)`は別のユーザーを作成しません。返されたモデルはファクトリが書き込んだリレーションを保持するため、`user.Posts`は3件の投稿を保持し、各投稿の`User`は追加のクエリなしで新しいユーザーを保持します。`morph_one`または`morph_many`リレーションを通じて作成された子には、型カラムと`morph_to`フィールドも設定されます。`Has`の呼び出しをネストして、複数階層のツリーを構築できます。

```go
users := client.CreateMany(5, factories.User.Has(
	3, factories.Post.Has(2, factories.Comment),
))
```

<!-- This creates 5 users, 15 posts, and 30 comments in one transaction. -->
これにより、1つのトランザクションで 5 件のユーザー、15 件の投稿、30 件のコメントが作成されます。

<!-- To create a single profile through a `has_one` relationship, use `HasOne`. You may name the relationship explicitly, as in `factories.User.HasOne(factories.Profile, "profile")`, or let Laravel infer it: -->
`has_one`リレーションを通じてプロフィールを1件作成するには、`HasOne`を使用します。`factories.User.HasOne(factories.Profile, "profile")`のようにリレーション名を明示的に指定することも、Laravelに推測させることもできます。

```go
user := client.Create(factories.User.HasOne(factories.Profile))
```

<a name="belongs-to"></a>
<!-- ### Belongs to -->
### Belongs to

<!-- Use `For` to give created models a parent through a `belongs_to` relationship. `For` accepts either a model that exists or another factory: -->
`belongs_to` リレーションで作成するモデルに親を指定するには `For` を使います。`For` は既存モデルか別のファクトリを受け取ります。

```go
user := client.Create(factories.User)

posts := client.CreateMany(3, factories.Post.For(user))

posts = client.CreateMany(3, factories.Post.For(factories.User.State(factories.Unverified)))
```

<!-- The first call gives all three posts to `user`. The second call creates an unverified user for each post. In both calls, the `For(User)` in the `Post` factory doesn't run, because a later `For` on the same relationship replaces it. To give several models one new parent, create the parent first and pass the model, as the first call does. -->
最初の呼び出しは、3件の投稿すべてを`user`に関連付けます。2つ目の呼び出しは、投稿ごとに未認証のユーザーを作成します。どちらの呼び出しでも、同じリレーションに対する後の`For`が置き換えるため、`Post`ファクトリの`For(User)`は実行されません。複数のモデルに1つの新しい親を割り当てるには、最初の呼び出しのように、先に親を作成してそのモデルを渡します。

<!-- `For` also accepts a [`morph_to`](model-relationships.md#polymorphic-relationships) relationship, with a model or a factory of any model that implements the relationship's interface. `For` sets the type column along with the key: -->
`For` は [`morph_to`](model-relationships.md#polymorphic-relationships) も受け取り、そのインターフェイスを実装するモデルまたはそのファクトリを渡せます。`For` はキーとともに型カラムも設定します。

```go
video := client.Create(factories.Video)

comments := client.CreateMany(3, factories.Comment.For(video))

comments = client.CreateMany(3, factories.Comment.For(factories.Post))
```

<!-- The first call puts all three comments on `video`, and the second creates a post for each comment. `For` panics when you pass it a model whose ID is zero, since a model that doesn't exist yet can't be a parent. Create the model first, or pass its factory. -->
最初の呼び出しは3件のコメントをすべて `video` に付け、2番目はコメントごとに投稿を作ります。まだ存在しないモデルは親にできないため、IDが0のモデルを `For` に渡すとパニックになります。先にモデルを作るか、ファクトリを渡してください。

<a name="belongs-to-many"></a>
<!-- ### Belongs to many -->
### Belongs to many

<!-- Through a `belongs_to_many` relationship, `Has` creates new related models and links each one with a join row. To link models that already exist, pass them to `Attach`: -->
`belongs_to_many` リレーションでは、`Has` が新しい関連モデルを作成し、それぞれを結合行で紐付けます。既存のモデルを紐付けるには、`Attach` に渡します。

```go
post := client.Create(factories.Post.Has(3, factories.Tag))

tags := client.CreateMany(3, factories.Tag)

posts := client.CreateMany(5, factories.Post.Attach(tags...))
```

<!-- The second call links the same three tags to every one of the five posts, and each returned post holds its tags. If you have IDs or several relationships hold tags, name the relationship with `factories.Post.AttachTo("tags", ids...)` or `factories.Post.AttachTo("tags", tags...)`. -->
2回目の呼び出しでは、同じ3つのタグが5つの投稿すべてに紐付けられ、返される各投稿はそのタグを保持します。IDを使用する場合や、複数のリレーションがタグを保持する場合は、`factories.Post.AttachTo("tags", ids...)` または `factories.Post.AttachTo("tags", tags...)` でリレーションを指定します。

<!-- To set extra columns on the join table, like whether a tag is pinned to the post, use `HasWith`, which takes a function that returns each join row's values by the related model's zero-based index. In this example, the first tag is pinned and the second isn't: -->
タグが投稿に固定されているかどうかなど、結合テーブルに追加のカラムを設定するには、`HasWith` を使用します。これは、関連モデルのゼロ始まりのインデックスに基づいて各結合行の値を返す関数を受け取ります。この例では、最初のタグは固定され、2番目のタグは固定されていません。

```go
pinned := func(i int) db.Values {
	return db.Values{"pinned": i == 0}
}

post := client.Create(factories.Post.HasWith(2, factories.Tag, pinned))
```

<!-- If the post has several join tables for tags, pass the relationship name after the callback, as in `factories.Post.HasWith(2, factories.Tag, pinned, "tags")`. -->
投稿にタグ用の結合テーブルが複数ある場合は、`factories.Post.HasWith(2, factories.Tag, pinned, "tags")` のようにコールバックの後にリレーション名を渡します。

<!-- To set join row columns for existing tags, pass `AttachWith` a map from each tag to its values. As with [`model.AttachWith`](model-relationships.md#writing-join-row-columns), pass the name last if you use IDs as keys: -->
既存のタグの結合行のカラムを設定するには、各タグをその値に対応付けるマップを `AttachWith` に渡します。[`model.AttachWith`](model-relationships.md#writing-join-row-columns) と同様に、IDをキーとして使用する場合は、名前を最後に渡します。

```go
posts := client.CreateMany(5, factories.Post.AttachWith(map[*models.Tag]db.Values{
	&tags[0]: {"pinned": true},
	&tags[1]: {"pinned": false},
}))
```

<!-- `Has` and `Attach` also work across [`morph_to_many` and `morphed_by_many`](model-relationships.md#many-to-many-polymorphic-relationships) relationships, and set the type column on each join row. -->
`Has` と `Attach` は [`morph_to_many` and `morphed_by_many`](model-relationships.md#many-to-many-polymorphic-relationships) でも動作し、各結合行の型カラムを設定します。

<a name="recycling-models"></a>
<!-- ### Recycling models -->
### Recycling models

<!-- When a comment belongs to both a user and a post, and the post also belongs to a user, creating a comment with its factory would normally create two separate users. `Recycle` hands an existing model to every `For` in the create, including the parents' own factories, wherever that `For` would otherwise create a model of the same type: -->
コメントがユーザーと投稿に属し、投稿もユーザーに属する場合、通常はコメントファクトリが別々のユーザーを2人作ります。`Recycle` は、親のファクトリも含めた作成中のすべての `For` に既存モデルを渡します。その `For` が同じ型のモデルを作るはずの箇所に適用されます。

```go
user := client.Create(factories.User)

comments := client.CreateMany(3, factories.Comment.Recycle(user))
```

<!-- Every comment and every post now belongs to `user`. `Recycle` also reaches factories you pass to `For`, so `factories.Comment.For(factories.PublishedPost).Recycle(user)` creates a published post by `user` for each comment. You may also pass `Recycle` a slice (like `users`) to pick one of its models at random for each parent. -->
これで、すべてのコメントと投稿が `user` に属します。`Recycle` は `For` に渡すファクトリにも適用されるため、`factories.Comment.For(factories.PublishedPost).Recycle(user)` はコメントごとに `user` による公開済みの投稿を作成します。また、`Recycle` にスライス（`users` など）を渡して、親ごとにその中のモデルをランダムに選ぶこともできます。

<a name="after-creating-callbacks"></a>
<!-- ## After creating callbacks -->
## After creating callbacks

<!-- When creating a model requires work beyond its columns and direct relationships, use `AfterCreating` to run a function with each created model inside the create's transaction. For example, the `Admin` factory below finds or creates a shared `admin` role and links it to every user it creates: -->
カラムと直接のリレーション以外にも作業が必要な場合は、`AfterCreating` で作成トランザクション内の各モデルに関数を実行します。次の `Admin` ファクトリは、共有する `admin` ロールを検索または作成し、全ユーザーに関連付けます。

```go
// database/factories/user.go
var Admin = User.AfterCreating(func(ctx context.Context, user *models.User) error {
	role, _, err := model.FirstOrCreate[models.Role](ctx, db.Values{"name": "admin"}, nil)
	if err != nil {
		return err
	}

	return model.Attach(ctx, user, role)
})
```

<!-- The function receives each model with the relationships that the factory wrote with `Has` already loaded. Write with the function's `ctx`, so the work joins the create's transaction. If the function returns an error, the entire create rolls back and the caller gets the error. -->
関数は、ファクトリが `Has` で作ったリレーションを読み込み済みの各モデルを受け取ります。関数の `ctx` で書き込むと、作成トランザクションに参加します。エラーを返すと作成全体がロールバックされ、呼び出し側へエラーが返ります。

<a name="inserting-many-rows"></a>
<!-- ## Inserting many rows -->
## Inserting many rows

<!-- When seeding thousands of rows that you don't need back as models, call `InsertMany` instead of `CreateMany`. It writes the rows with batched multi-row inserts and returns only an error. For example, this [seeder](#using-factories-in-seeders) spreads ten thousand comments over ten users and fifty posts: -->
数千行をシードし、モデルの戻り値が不要な場合は、`CreateMany` ではなく `InsertMany` を呼び出します。複数行をバッチ挿入し、エラーだけを返します。次の [seeder](#using-factories-in-seeders) は、10人のユーザーと50件の投稿に1万件のコメントを分散させます。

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

<!-- `InsertMany` sets timestamps, but skips hooks, events, and `AfterCreating` callbacks. Because it can't create related models, give the factory parents that exist, with `Recycle`, a model passed to `For`, or a state that sets the foreign key. Otherwise, `InsertMany` returns an error before it writes any rows. In a test, `client.InsertMany` writes the rows the same way and fails the test on an error. -->
`InsertMany` はタイムスタンプを設定しますが、フック、イベント、`AfterCreating` コールバックを省略します。関連モデルを作れないため、`Recycle`、モデルを渡す `For`、外部キーを設定するステートで既存の親を指定してください。そうしないと `InsertMany` は書き込み前にエラーを返します。テストの `client.InsertMany` も同じ方法で書き込み、エラー時はテストを失敗させます。

<a name="fake-data"></a>
<!-- ## Fake data -->
## Fake data

<!-- Factory definitions, states, and sequences receive a `*factory.Faker`, which generates realistic random values on every run: -->
ファクトリの定義、ステート、シーケンスは、実行ごとに現実的なランダム値を生成する `*factory.Faker` を受け取ります。

<!--
| Method | Returns |
| --- | --- |
| `Name()`, `FirstName()`, `LastName()`, `UserName()` | A person's name, or part of one |
| `Email()` | An address at `example.com`, `example.org`, or `example.net`, which can't receive mail |
| `Word()`, `Words(5)`, `Slug()`, `Sentence()`, `Paragraph()`, `Paragraphs(3)` | Lorem ipsum text, and three words joined by hyphens for a slug |
| `Number(1, 100)`, `Decimal(1, 999, 2)`, `Float(0, 5)` | An `int`, a `numeric.Decimal` with two digits after its point, or a `float64` in the range |
| `Boolean(25)` | `true` 25% of the time |
| `Pick("draft", "review", "live")` | One of the values |
| `Past(30 * 24 * time.Hour)`, `Future(7 * 24 * time.Hour)`, `Between(start, end)` | A `time.Time` before or after the application's time, or between two times |
| `PastDate(30 * 24 * time.Hour)`, `FutureDate(365 * 24 * time.Hour)`, `DateBetween(start, end)` | A `date.Date` before or after today, or between two calendar dates |
| `Company()`, `StreetAddress()`, `City()`, `State()`, `PostalCode()`, `Country()`, `CountryCode()`, `PhoneNumber()` | Address book data |
| `URL()`, `IPv4()`, `IPv6()` | Web and network addresses reserved for examples and documentation |
| `UUID()`, `ULID()`, `Alphanumeric(10)` | Identifiers |
| `Password()` | A hash of `"password"` |
-->
| メソッド | 戻り値 |
| --- | --- |
| `Name()`, `FirstName()`, `LastName()`, `UserName()` | 人の名前、またはその一部 |
| `Email()` | `example.com`、`example.org`、または`example.net`のアドレス（メールを受信できません） |
| `Word()`, `Words(5)`, `Slug()`, `Sentence()`, `Paragraph()`, `Paragraphs(3)` | Lorem ipsumテキスト、およびスラッグ用に3つの単語をハイフンで連結したもの |
| `Number(1, 100)`, `Decimal(1, 999, 2)`, `Float(0, 5)` | 範囲内の `int`、小数点以下2桁の `numeric.Decimal`、または `float64` |
| `Boolean(25)` | 25%の確率で`true` |
| `Pick("draft", "review", "live")` | 値のいずれか1つ |
| `Past(30 * 24 * time.Hour)`, `Future(7 * 24 * time.Hour)`, `Between(start, end)` | アプリケーションの時刻より前または後、あるいは2つの時刻の間の `time.Time` |
| `PastDate(30 * 24 * time.Hour)`, `FutureDate(365 * 24 * time.Hour)`, `DateBetween(start, end)` | 今日より前または後、あるいは2つの暦日の間の`date.Date` |
| `Company()`, `StreetAddress()`, `City()`, `State()`, `PostalCode()`, `Country()`, `CountryCode()`, `PhoneNumber()` | アドレス帳データ |
| `URL()`, `IPv4()`, `IPv6()` | 例やドキュメント用に予約されたWebアドレスとネットワークアドレス |
| `UUID()`, `ULID()`, `Alphanumeric(10)` | 識別子 |
| `Password()` | `"password"`のハッシュ |

<a name="unique-values"></a>
<!-- ### Unique values -->
### Unique values

<!-- For columns with a unique index, such as `email`, call `Unique()` before the method so the faker doesn't give out the same value twice: -->
`email` など一意インデックスのあるカラムには、メソッドの前に `Unique()` を呼び、fakerが同じ値を2回出さないようにします。

```go
Email: fake.Unique().Email(),
```

<!-- When a generated value repeats several times in a row, `Unique()` appends a number (like `ayla.hirthe.2@example.net`) so it never runs out. `Unique().Number(..)` and `Unique().Alphanumeric(..)` can't append a number without changing the value's shape, so they panic once their range is nearly exhausted. Note that `Unique()` only tracks the values the faker generated, not rows already in the database table. -->
生成された値が何回か連続して重複すると、`Unique()` は（`ayla.hirthe.2@example.net` のように）数値を付加するため、値が尽きることはありません。`Unique().Number(..)` と `Unique().Alphanumeric(..)` は値の形式を変えずに数値を付加できないため、範囲内の値をほぼ使い切るとパニックを起こします。なお、`Unique()` が追跡するのは faker が生成した値のみで、データベーステーブルにすでに存在する行は追跡しません。

<a name="passwords"></a>
<!-- ### Passwords -->
### Passwords

<!-- `Password()` returns a bcrypt hash of `"password"`, so a test can log in as a factory's user with that password. The faker hashes the password once with your application's [hasher](hashing.md) and reuses the hash, so creating 1,000 test users computes one hash instead of 1,000. -->
`Password()` は `"password"` のbcryptハッシュを返すため、テストでそのパスワードを使ってファクトリのユーザーとしてログインできます。fakerはアプリケーションの [hasher](hashing.md) で1回計算して再利用するので、1,000人作ってもハッシュ計算は1,000回ではなく1回です。

<a name="repeatable-values"></a>
<!-- ### Repeatable values -->
### Repeatable values

<!-- When a test fails on a fake value, you want the next run to fail on that value again. The test client seeds its faker from the test's name, so a test gets the same fake values each time it runs. -->
偽の値が原因でテストが失敗した場合、次の実行でも同じ値で失敗するようにしたいものです。テストクライアントはテスト名を基に faker のシードを設定するため、テストを実行するたびに同じ偽の値が得られます。

<!-- If you'd like the same values outside a test (for example, in a seeder that builds a demo database), give the factories a faker with a `Seed` of your own through `factory.WithFaker`: -->
テストの外でも同じ値を使いたい場合（たとえば、デモ用データベースを構築するシーダーなど）は、`factory.WithFaker` を通じて、独自の `Seed` を設定した faker をファクトリに渡してください。

```go
ctx = factory.WithFaker(ctx, &factory.Faker{Hasher: hash.From(ctx), Seed: 42})
```

<a name="testing-with-factories"></a>
<!-- ## Testing with factories -->
## Testing with factories

<!-- In tests, use factories to set up your database, send requests, and verify the result with `AssertModelExists`, `AssertModelMissing`, and the other [database assertions](testing.md#database-assertions): -->
テストではファクトリでデータベースを準備してリクエストを送り、`AssertModelExists`、`AssertModelMissing`、その他の [database assertions](testing.md#database-assertions) で結果を検証します。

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
	post := client.Create(factories.Post.For(user))

	client.ActingAs(&user).Delete(fmt.Sprintf("/posts/%d", post.ID)).AssertRedirect("/posts")

	client.AssertModelMissing(&post)
}
```

<!-- Because fake values vary from one test to the next, assert against values your test set, or read them from the models the factory returned, like `user.Email`. -->
偽の値はテストごとに異なるため、テストで設定した値に対してアサーションを行うか、`user.Email` のようにファクトリが返したモデルから値を読み取ってください。
