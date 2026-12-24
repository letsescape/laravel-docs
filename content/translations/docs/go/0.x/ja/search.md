<!-- # Search -->
# Search

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Search engines](#search-engines)
    - [Creating indexes](#creating-indexes)
- [Making models searchable](#making-models-searchable)
    - [Search tags](#search-tags)
    - [Engine-specific behavior](#engine-specific-behavior)
    - [Naming the index](#naming-the-index)
    - [Choosing which rows are searchable](#choosing-which-rows-are-searchable)
- [Searching](#searching)
    - [Filtering and ordering](#filtering-and-ordering)
    - [Loading relationships](#loading-relationships)
    - [Pagination](#pagination)
    - [Engine options](#engine-options)
- [Semantic search](#semantic-search)
    - [Embedding your models](#embedding-your-models)
    - [Searching by meaning](#searching-by-meaning)
    - [Hybrid search](#hybrid-search)
    - [Letting the engine embed](#letting-the-engine-embed)
- [Keeping the index in sync](#keeping-the-index-in-sync)
    - [Queueing syncs](#queueing-syncs)
    - [Writes that skip model events](#writes-that-skip-model-events)
    - [Pausing syncing](#pausing-syncing)
    - [Importing and flushing](#importing-and-flushing)
- [Custom engines](#custom-engines)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- The `search` package can add full-text and semantic search to your [models](models.md). For example, a blog might let readers search posts by title and body while showing only published entries. You tag the fields a search should read on your model, and `search.Query` returns the matching models, ready to filter, order, and paginate like any model query: -->
`search` パッケージは、[models](models.md) に全文検索とセマンティック検索を追加できます。たとえばブログでは、公開済みの投稿だけを表示しながら、読者がタイトルと本文で投稿を検索できるようにできます。検索対象のモデルフィールドにタグを付けると、`search.Query` が一致するモデルを返し、通常のモデルクエリと同様にフィルタ、並べ替え、ページネーションを適用できます。

```go
// models/post.go
package models

import "time"

type Post struct {
	ID        int64     `json:"id"`
	UserID    int64     `json:"user_id" search:"filterable"`
	Title     string    `json:"title" search:"text,weight=3"`
	Body      string    `json:"body" search:"fulltext"`
	Category  string    `json:"category" search:"filterable"`
	Published bool      `json:"published" search:"filterable"`
	CreatedAt time.Time `json:"created_at" search:"filterable,sortable"`
	UpdatedAt time.Time `json:"updated_at"`
}
```

<!-- A handler then passes the reader's search terms to `search.Query` to retrieve the matching posts: -->
次に、ハンドラが読者の検索語を `search.Query` に渡して、一致する投稿を取得します。

```go
posts, err := search.Query[models.Post](terms).
	WhereEq("published", true).
	Limit(15).
	Get(r)
```

<!-- By default, Laravel uses the `database` engine, which runs each search directly against the model's table using `like` conditions and your database's full-text indexes on PostgreSQL, MySQL, and MariaDB. Because it requires no extra service and no separate copy of your data, it's a great place to get started. -->
デフォルトで Laravel は `database` エンジンを使います。このエンジンは、`like` 条件と PostgreSQL、MySQL、MariaDB の全文インデックスを使い、モデルのテーブルで直接検索を実行します。追加のサービスもデータの別コピーも不要なため、検索を導入する際に適しています。

<!-- When your application outgrows database search, such as when readers expect typo tolerance or a table holds millions of rows, you may switch to [Meilisearch](#meilisearch), [Typesense](#typesense), or [Turbopuffer](#turbopuffer) by changing your environment variables. These services keep a dedicated index of your searchable rows, and Laravel keeps that index [in sync](#keeping-the-index-in-sync) when your models change. Your model definitions and search queries stay the same across engines. -->
読者がタイプミスの許容を求める場合や、テーブルの行数が数百万に達した場合など、データベース検索ではアプリケーションの要件を満たせなくなったら、環境変数を変更して [Meilisearch](#meilisearch)、[Typesense](#typesense)、[Turbopuffer](#turbopuffer) に切り替えられます。これらのサービスは検索対象の行専用のインデックスを保持し、モデルが変わると Laravel がインデックスを同期します([in sync](#keeping-the-index-in-sync))。モデル定義と検索クエリは、どのエンジンでも同じです。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- List a zero value of each searchable model in `Searchable` inside `bootstrap/app.go`: -->
`bootstrap/app.go` の `Searchable` に、検索可能な各モデルのゼロ値を列挙してください。

```go
// bootstrap/app.go
Searchable: []any{models.Post{}},
```

<!-- Laravel validates each listed model's search tags when the application starts and returns an error if a model has no search tags or uses an unknown tag. -->
Laravel はアプリケーションの起動時に、列挙された各モデルの検索タグをバリデーションします。検索タグがないモデルや、未知のタグを使うモデルがあるとエラーを返します。

<!-- Laravel reads your search settings from environment variables. The defaults work for most applications: -->
Laravel は環境変数から検索設定を読み込みます。デフォルト値はほとんどのアプリケーションでそのまま使えます:

<!--
| Variable | Default | What it does |
| --- | --- | --- |
| `SEARCH_ENGINE` | `database` | Selects the search engine: `database`, `meilisearch`, `typesense`, `turbopuffer`, or `discard`. |
| `SEARCH_QUEUE` | `false` | Runs index syncs from a [queued job](#queueing-syncs) instead of during the request. |
| `SEARCH_PREFIX` | No prefix | Prepends text (`staging_`, for example) to every index name and sync lock key so applications that share a search service or cache don't collide. |
-->
| 変数 | デフォルト値 | 機能 |
| --- | --- | --- |
| `SEARCH_ENGINE` | `database` | 検索エンジンを選択します: `database`、`meilisearch`、`typesense`、`turbopuffer`、または`discard`。 |
| `SEARCH_QUEUE` | `false` | リクエスト中ではなく、[queued job](#queueing-syncs)からインデックスの同期を実行します。 |
| `SEARCH_PREFIX` | プレフィックスなし | すべてのインデックス名と同期ロックキーの先頭にテキスト（例：`staging_`）を付加し、検索サービスやキャッシュを共有するアプリケーション同士の衝突を防ぎます。 |

<a name="search-engines"></a>
<!-- ### Search engines -->
### Search engines

<!-- The `database` engine searches PostgreSQL, MySQL, MariaDB, and SQLite directly and needs no extra environment variables. When you want to disable indexing and searching (for example, on a staging server that shares production's database), set `SEARCH_ENGINE=discard`. The `discard` engine stores nothing, finds nothing, and embeds nothing, so it never calls your [embedder](#embedding-your-models). -->
`database` エンジンは PostgreSQL、MySQL、MariaDB、SQLite を直接検索し、追加の環境変数を必要としません。インデックス作成と検索を無効にしたい場合（たとえば、本番環境のデータベースを共有するステージングサーバー上では）、`SEARCH_ENGINE=discard` を設定してください。`discard` エンジンは何も保存せず、何も検索せず、何も埋め込まないため、[embedder](#embedding-your-models) を呼び出すことはありません。

<!-- To use a dedicated search service, set `SEARCH_ENGINE` along with that service's credentials in your `.env` file. -->
専用の検索サービスを使用するには、`.env` ファイルに、そのサービスの認証情報とともに `SEARCH_ENGINE` を設定してください。

<a name="meilisearch"></a>
<!-- #### Meilisearch -->
#### Meilisearch

<!-- [Meilisearch](https://www.meilisearch.com) is an open-source search engine that you may self-host or run on Meilisearch Cloud. Set `SEARCH_ENGINE`, your server URL, and your master or API key: -->
[Meilisearch](https://www.meilisearch.com) は、自分でホストすることも Meilisearch Cloud で実行することもできるオープンソースの検索エンジンです。`SEARCH_ENGINE`、サーバーの URL、マスターキーまたは API キーを設定してください:

```ini
SEARCH_ENGINE=meilisearch
MEILISEARCH_HOST=http://127.0.0.1:7700
MEILISEARCH_KEY=masterKey
```

<!-- `MEILISEARCH_HOST` defaults to `http://localhost:7700`. You may leave `MEILISEARCH_KEY` unset for a local server started without a master key. -->
`MEILISEARCH_HOST` のデフォルト値は `http://localhost:7700` です。マスターキーなしで起動したローカルサーバーでは、`MEILISEARCH_KEY` を設定しなくてもかまいません。

<a name="typesense"></a>
<!-- #### Typesense -->
#### Typesense

<!-- [Typesense](https://typesense.org) is an open-source search engine that you may self-host or run on Typesense Cloud. Set `SEARCH_ENGINE` along with your server's host, port, protocol, and API key: -->
[Typesense](https://typesense.org) は、自分でホストすることも Typesense Cloud で実行することもできるオープンソースの検索エンジンです。`SEARCH_ENGINE` と、サーバーのホスト、ポート、プロトコル、API キーを設定してください:

```ini
SEARCH_ENGINE=typesense
TYPESENSE_HOST=127.0.0.1
TYPESENSE_PORT=8108
TYPESENSE_PROTOCOL=http
TYPESENSE_API_KEY=xyz
```

<!-- `TYPESENSE_HOST` defaults to `localhost`, `TYPESENSE_PORT` defaults to `8108`, and `TYPESENSE_PROTOCOL` defaults to `http`. -->
`TYPESENSE_HOST` のデフォルト値は `localhost`、`TYPESENSE_PORT` は `8108`、`TYPESENSE_PROTOCOL` は `http` です。

<a name="turbopuffer"></a>
<!-- #### Turbopuffer -->
#### Turbopuffer

<!-- [Turbopuffer](https://turbopuffer.com) is a hosted search engine built on object storage. Set `SEARCH_ENGINE`, your API key, and your region if it differs from the default `gcp-us-central1`: -->
[Turbopuffer](https://turbopuffer.com) は、オブジェクトストレージを基盤とするホスト型の検索エンジンです。`SEARCH_ENGINE`、API キー、デフォルトの `gcp-us-central1` と異なる場合はリージョンを設定してください:

```ini
SEARCH_ENGINE=turbopuffer
TURBOPUFFER_API_KEY=tpuf_your_key
TURBOPUFFER_REGION=gcp-us-central1
```

<a name="creating-indexes"></a>
<!-- ### Creating indexes -->
### Creating indexes

<!-- Dedicated search engines track index settings derived from your [search tags](#search-tags), including which fields are searchable, filterable, and sortable. Run `search:index` to create missing indexes and push those settings: -->
専用の検索エンジンは、検索、フィルタリング、並べ替えが可能なフィールドなど、[search tags](#search-tags) から導出されたインデックス設定を管理します。`search:index` を実行して、存在しないインデックスを作成し、それらの設定を反映してください:

```shell
laravel search:index
```

<!-- Whether you need to run `search:index` up front depends on the engine: -->
`search:index` を事前に実行する必要があるかどうかは、エンジンによって異なります:

<!--
- **Meilisearch** requires `search:index` before filtering, sorting, or using embedders, because Meilisearch rejects filters and sorts until those settings are pushed. Laravel waits for the settings update to finish so searches immediately after a deploy use them.
- **Typesense** creates a missing collection automatically on the first write, so you only need `search:index` when adding new tagged fields to an existing collection.
- **Turbopuffer** creates the namespace and applies your schema automatically on every write, so you can start writing documents immediately without running `search:index` first (running it pushes schema changes ahead of the next write).
- **`database` and `discard`** keep no separate indexes, so `search:index` and `search:delete-index` report that there is nothing to do.
-->
- **Meilisearch** は設定を反映するまでフィルタリングと並べ替えを拒否するため、フィルタリング、並べ替え、埋め込み処理を使う前に `search:index` を実行する必要があります。Laravel は設定更新の完了を待ち、デプロイ直後の検索でもその設定を使えるようにします。
- **Typesense** は、最初の書き込み時に存在しないコレクションを自動的に作成するため、既存のコレクションに新たなタグ付きフィールドを追加する場合だけ `search:index` が必要です。
- **Turbopuffer** は書き込みのたびにネームスペースを作成し、スキーマを自動適用するため、`search:index` を先に実行せず、すぐにドキュメントを書き込めます(実行すると次の書き込みに先立ってスキーマの変更を反映できます)。
- **`database` と `discard`** は別のインデックスを保持しないため、`search:index` と `search:delete-index` は実行する処理がないと報告します。

<!-- Neither Typesense nor Turbopuffer can change the type of an existing field, so after changing a tagged field's Go type, run `search:delete-index`, `search:index`, and `search:import` to rebuild the index. Running `search:index` again is safe when nothing changed, so you may still include it in your deploy script before `search:import`. -->
Typesense と Turbopuffer は既存フィールドの型を変更できないため、タグ付きフィールドの Go の型を変更したら、`search:delete-index`、`search:index`、`search:import` を実行してインデックスを再構築してください。変更がないときに `search:index` を再実行しても安全なので、デプロイスクリプトの `search:import` の前に含めておいても構いません。

<!-- To create or update indexes for specific models, pass their names: -->
特定のモデルのインデックスを作成または更新するには、その名前を渡してください。

```shell
laravel search:index Post
```

<!-- Searching an index that doesn't exist yet returns empty results rather than failing, so pages keep working before your first import. If searches on a new server find nothing at all, check that `SEARCH_PREFIX` matches the prefix used when creating the indexes. -->
まだ存在しないインデックスを検索すると、エラーになる代わりに空の結果が返されるため、最初のインポート前でもページは動作し続けます。新しいサーバーで検索しても何も見つからない場合は、`SEARCH_PREFIX` がインデックス作成時に使用したプレフィックスと一致していることを確認してください。

<!-- To delete an index along with all of its documents and settings (for example, after renaming an index with `SearchIndex`), run `search:delete-index` with the model's name or the index's name. `SEARCH_PREFIX` is added automatically unless the name already starts with it: -->
インデックスを、そのすべてのドキュメントと設定とともに削除するには（たとえば、`SearchIndex` でインデックス名を変更した後など）、モデル名またはインデックス名を指定して `search:delete-index` を実行してください。名前がすでにそのプレフィックスで始まっている場合を除き、`SEARCH_PREFIX` は自動的に追加されます:

```shell
laravel search:delete-index Post
laravel search:delete-index old_posts
```

<!-- When the index doesn't exist, the command says there's nothing to delete and still succeeds, so deploy scripts that clean up old indexes can run safely more than once. -->
インデックスが存在しない場合、コマンドは削除対象がないことを表示し、成功します。そのため、古いインデックスを整理するデプロイスクリプトを安全に繰り返し実行できます。

<a name="making-models-searchable"></a>
<!-- ## Making models searchable -->
## Making models searchable

<!-- To make a model searchable, add `search` struct tags to the fields that searches read and list a zero value of the model in `Searchable` in `bootstrap/app.go`: -->
モデルを検索可能にするには、検索で読み取るフィールドに `search` 構造体タグを追加し、`bootstrap/app.go` の `Searchable` にモデルのゼロ値を列挙してください。

```go
// models/post.go
package models

type Post struct {
	ID        int64  `json:"id"`
	Title     string `json:"title" search:"text"`
	Published bool   `json:"published" search:"filterable"`
}
```

<a name="search-tags"></a>
<!-- ### Search tags -->
### Search tags

<!-- A search reads only the fields you tag, so untagged columns such as `stripe_customer_id` stay out of your index. Tagging a field `text` marks it as searchable text. To rank matches in one text field higher than another (on engines that support field weights), add `weight=N`: -->
検索はタグを付けたフィールドだけを読み取るため、`stripe_customer_id` のようにタグのないカラムはインデックスに含まれません。フィールドに `text` タグを付けると、検索可能なテキストになります。フィールドの重みに対応するエンジンで、あるテキストフィールドの一致を別のフィールドより高く順位付けするには、`weight=N` を追加してください。

```go
// models/post.go
package models

type Post struct {
	ID    int64  `json:"id"`
	Title string `json:"title" search:"text,weight=3"`
	Body  string `json:"body" search:"text"`
}
```

<!-- Filtering and ordering also require tags, because a search can only filter or sort on fields that the index tracks. Tag a field `filterable` to make it filterable in search queries, and `sortable` to make it sortable. Combine tags with commas (`search:"filterable,sortable"` or `search:"text,filterable"`). -->
検索ではインデックスが管理するフィールドでのみフィルタリングや並べ替えができるため、フィルタリングと並べ替えにもタグが必要です。検索クエリでフィールドをフィルタリング可能にするには `filterable` タグを、並べ替え可能にするには `sortable` タグを付けてください。タグはカンマで組み合わせます（`search:"filterable,sortable"` または `search:"text,filterable"`）。

<!-- Each search tag controls how the index treats that field: -->
各検索タグは、インデックスがそのフィールドをどのように扱うかを制御します:

<!--
| Tag | Purpose |
| --- | --- |
| `text` | Marks the field as searchable text. |
| `weight=N` | Ranks matches in this text field higher than lighter fields on engines that support weights. |
| `filterable` | Makes the field available for search filters. |
| `sortable` | Makes the field available for sorting search results. |
-->
| タグ | 用途 |
| --- | --- |
| `text` | フィールドを検索可能なテキストとして指定します。 |
| `weight=N` | 重み付けをサポートするエンジンで、このテキストフィールドでの一致を、重みの小さいフィールドでの一致よりも上位にランク付けします。 |
| `filterable` | フィールドを検索フィルターで使用できるようにします。 |
| `sortable` | 検索結果の並べ替えにこのフィールドを使用できるようにします。 |

<!-- Text tags apply to string fields, and every searchable model needs at least one. `filterable` and `sortable` apply to strings, numbers, booleans, `time.Time` fields, and types that marshal to text (like `uuid.UUID`). The model's primary key is always indexed and can be filtered or sorted without a tag. Primary keys can't be tagged for text search; if a query might be an ID, look the row up by primary key in your handler instead. -->
テキストタグは文字列フィールドに適用され、検索可能なモデルには少なくとも1つ必要です。`filterable` と `sortable` は、文字列、数値、真偽値、`time.Time` フィールド、およびテキストにマーシャリングされる型（`uuid.UUID` など）に適用されます。モデルの主キーは常にインデックスに登録され、タグがなくてもフィルタリングや並べ替えに使用できます。主キーにテキスト検索用のタグを付けることはできません。クエリが ID の可能性がある場合は、代わりにハンドラー内で主キーを使って行を検索してください。

<a name="engine-specific-behavior"></a>
<!-- ### Engine-specific behavior -->
### Engine-specific behavior

<!-- While your model definitions and search queries stay the same across engines, each engine has its own strengths and nuances when matching text, indexing fields, and sorting results. Keep the following details in mind when choosing or switching engines. -->
モデル定義と検索クエリはどのエンジンでも同じですが、テキストの照合、フィールドのインデックス作成、結果の並べ替えには、エンジンごとの強みや細かな違いがあります。エンジンを選択または切り替えるときは、次の点に注意してください。

<a name="database-engine"></a>
<!-- #### Database -->
#### Database

<!-- On the `database` engine, `text` runs a case-insensitive substring `like` match (`%terms%`) and `weight=N` is ignored. For better performance or stricter matching on database queries, you may use two additional text tags: -->
`database` エンジンでは、`text` は大文字と小文字を区別しない部分文字列の `like` マッチ（`%terms%`）を実行し、`weight=N` は無視されます。データベースクエリのパフォーマンスを向上させたり、より厳密なマッチングを行ったりするために、次の2つの追加テキストタグを使用できます。

<!--
- `prefix` runs a prefix `like` match (`terms%`) that can use a standard index, which fits fields like email addresses or slugs.
- `fulltext` runs a word-based full-text search ranked by relevance, which fits long text like bios or article bodies.
-->
- `prefix` は、標準のインデックスを使用できる前方一致の `like` マッチ（`terms%`）を実行し、メールアドレスやスラッグなどのフィールドに適しています。
- `fulltext` は、関連度順に順位付けされる単語ベースの全文検索を実行し、自己紹介や記事本文などの長いテキストに適しています。

```go
// models/user.go
package models

type User struct {
	ID    int64  `json:"id"`
	Name  string `json:"name" search:"text"`
	Email string `json:"email" search:"prefix"`
	Bio   string `json:"bio" search:"fulltext"`
}
```

<!-- Dedicated engines treat `prefix` and `fulltext` the same as `text`, because they already handle tokenization, prefix matching, and full-text indexing automatically. -->
専用エンジンは、トークン化、前方一致、全文インデックス作成をすでに自動処理するため、`prefix` と `fulltext` を `text` と同様に扱います。

<!-- A `fulltext` field requires a full-text index on PostgreSQL, MySQL, and MariaDB. Create it in a migration with [`table.FullText`](schema.md#creating-indexes): -->
PostgreSQL、MySQL、MariaDB の `fulltext` フィールドには、全文インデックスが必要です。マイグレーション内で [`table.FullText`](schema.md#creating-indexes) を使って作成してください。

```go
table.Text("body")
table.FullText("body")
```

<a name="meilisearch-and-typesense"></a>
<!-- #### Meilisearch and Typesense -->
#### Meilisearch and Typesense

<!-- Meilisearch and Typesense match whole words and word prefixes with typo tolerance rather than arbitrary substrings, so `onara` won't match "Editorial Carbonara", while `otw` matches "Taylor Otwell". -->
Meilisearch と Typesense は任意の部分文字列ではなく、タイプミスを許容しながら単語全体と単語の前方部分を照合します。そのため、`onara` は "Editorial Carbonara" に一致しませんが、`otw` は "Taylor Otwell" に一致します。

<!-- On Typesense, primary keys are stored as text, so searches can't sort by the primary key or filter it with `WhereLt`, `WhereLe`, `WhereGt`, or `WhereGe` (only `WhereEq`, `WhereNe`, `WhereIn`, and `WhereNotIn`). -->
Typesense では主キーをテキストとして保存するため、検索で主キーによる並べ替えや、`WhereLt`、`WhereLe`、`WhereGt`、`WhereGe` によるフィルタはできません。`WhereEq`、`WhereNe`、`WhereIn`、`WhereNotIn` のみ使えます。

<a name="turbopuffer-engine"></a>
<!-- #### Turbopuffer -->
#### Turbopuffer

<!-- Turbopuffer matches whole words and treats the last word of the search terms as a prefix. Turbopuffer does not support sorting queries that have search terms, so `OrderBy`, `Latest`, and `Oldest` return an error there unless the search terms are blank. -->
Turbopuffer は単語全体を照合し、検索語の最後の単語をプレフィックスとして扱います。検索語があるクエリの並べ替えには対応していないため、検索語が空でない限り、`OrderBy`、`Latest`、`Oldest` はエラーを返します。

<a name="naming-the-index"></a>
<!-- ### Naming the index -->
### Naming the index

<!-- By default, each searchable model's index is named after its table, with `SEARCH_PREFIX` in front. On the `database` engine, the index is the table itself. If you'd like a different index name (for example, when two models share one table), define a `SearchIndex` method on the model: -->
デフォルトでは、各検索可能モデルのインデックスには、テーブル名の先頭に `SEARCH_PREFIX` を付けた名前が使用されます。`database` エンジンでは、インデックスはテーブルそのものです。別のインデックス名を使用したい場合（たとえば、2つのモデルが1つのテーブルを共有する場合）は、モデルに `SearchIndex` メソッドを定義してください。

```go
func (Post) SearchIndex() string {
	return "articles"
}
```

<a name="choosing-which-rows-are-searchable"></a>
<!-- ### Choosing which rows are searchable -->
### Choosing which rows are searchable

<!-- By default, every row in the model's table is searchable. When only some rows should appear in search results (like published posts and never drafts), define a `SearchIndexed` method on the model. It receives the model's query and narrows it. Every search, sync, and import starts from the query it returns, so drafts never appear even without `WhereEq("published", true)`: -->
デフォルトでは、モデルのテーブル内のすべての行が検索可能です。一部の行だけを検索結果に表示する必要がある場合（公開済みの投稿は表示し、下書きは一切表示しない場合など）は、モデルに `SearchIndexed` メソッドを定義してください。このメソッドはモデルのクエリを受け取り、絞り込みます。すべての検索、同期、インポートは、このメソッドが返すクエリを起点とするため、`WhereEq("published", true)` がなくても下書きが表示されることはありません。

```go
func (Post) SearchIndexed(q *model.Builder[Post]) *model.Builder[Post] {
	return q.WhereEq("published", true)
}
```

<!-- Because `SearchIndexed` uses an ordinary model query, it supports any condition as well as eager loading with `With`. -->
`SearchIndexed` は通常のモデルクエリを使うため、任意の条件と、`With` によるイーガーロードをサポートします。

<a name="searching"></a>
<!-- ## Searching -->
## Searching

<!-- Call `search.Query` with the model type and the terms to look for, then run it with a terminal method such as `Get`, `First`, `Keys`, `Paginate`, or `SimplePaginate`. By default, results are ranked by relevance. For example, this handler reads the `q` query parameter using [`r.Query`](requests.md#query-string-input) and returns the matching posts as JSON: -->
モデルの型と検索語を指定して `search.Query` を呼び出し、`Get`、`First`、`Keys`、`Paginate`、`SimplePaginate` などの終端メソッドで実行してください。デフォルトでは、結果は関連度順に並びます。たとえば、次のハンドラは [`r.Query`](requests.md#query-string-input) で `q` クエリパラメータを読み取り、一致する投稿を JSON で返します。

```go
// handlers/posts/index.go
package posts

import (
	"go.laravel.com/search"
	"go.laravel.com/web"

	"app/models"
)

type PostSearch struct {
	Q string `json:"q"`
}

func Index(r *web.Request) *web.Response {
	params, err := r.Query[PostSearch]()
	if err != nil {
		return web.Fail(err)
	}

	posts, err := search.Query[models.Post](params.Q).Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(posts)
}
```

<!-- Besides `Get`, you may fetch only the best match, cap the number of results, or retrieve only the matching primary keys without loading the models: -->
`Get` のほかにも、最も一致する 1 件だけを取得したり、結果数を制限したり、モデルをロードせずに一致する主キーだけを取得したりできます。

```go
post, err := search.Query[models.Post]("carbonara").First(r)

posts, err := search.Query[models.Post]("carbonara").Limit(5).Get(r)

ids, err := search.Query[models.Post]("carbonara").Keys(r)
```

<!-- `First` returns a `*db.NotFoundError` (which responds with a `404`) when nothing matches. To paginate results, call `Paginate` or `SimplePaginate`, as covered in [Pagination](#pagination). -->
一致する結果がない場合、`First` は `404` で応答する `*db.NotFoundError` を返します。結果にページネーションを適用するには、[Pagination](#pagination) で説明する `Paginate` または `SimplePaginate` を呼び出してください。

<a name="filtering-and-ordering"></a>
<!-- ### Filtering and ordering -->
### Filtering and ordering

<!-- A search accepts the same filter conditions as a model query. Use `WhereEq`, `WhereNe`, `WhereLt`, `WhereLe`, `WhereGt`, and `WhereGe` to compare a column with a value, and `WhereIn` or `WhereNotIn` to compare against a slice of values: -->
検索はモデルクエリと同じフィルタ条件を受け取ります。カラムと値を比較するには `WhereEq`、`WhereNe`、`WhereLt`、`WhereLe`、`WhereGt`、`WhereGe` を使い、値のスライスと比較するには `WhereIn` または `WhereNotIn` を使ってください。

```go
posts, err := search.Query[models.Post](terms).
	WhereEq("published", true).
	WhereNe("user_id", user.ID).
	WhereGe("created_at", time.Now().AddDate(0, 0, -30)).
	Limit(20).
	Get(r)
```

<!-- By default, results are ranked by relevance. To sort by a different field, call `OrderBy` or `OrderByDesc`. `Latest()` and `Oldest()` sort by `created_at` unless you pass another column, as in `Latest("published_at")`. Tag the column you use with `search:"sortable"`: -->
デフォルトでは、結果は関連性の高い順に表示されます。別のフィールドで並べ替えるには、`OrderBy`または`OrderByDesc`を呼び出します。`Latest()`と`Oldest()`は、`Latest("published_at")`のように別のカラムを指定しない限り、`created_at`で並べ替えます。使用するカラムに`search:"sortable"`タグを付けてください。

```go
posts, err := search.Query[models.Post](terms).
	WhereEq("published", true).
	Latest().
	Get(r)
```

<!-- Foreign keys are among the most common filters (for example, scoping documents to the current team in a multi-tenant application). Tag the foreign key `search:"filterable"` and filter by it on every search: -->
外部キーは、最もよく使われるフィルターの1つです（たとえば、マルチテナントアプリケーションでドキュメントを現在のチームに限定する場合）。外部キーに `search:"filterable"` タグを付け、すべての検索でそのキーによるフィルタリングを行ってください。

```go
type Document struct {
	ID     int64  `json:"id"`
	TeamID int64  `json:"team_id" search:"filterable"`
	Title  string `json:"title" search:"text"`
}

documents, err := search.Query[models.Document](terms).
	WhereEq("team_id", team.ID).
	Paginate(r, r.Page(15))
```

<!-- If a reader can pick a category beside the search box, use `WhereEqIf` to filter by category only when they choose one. The first argument decides whether Laravel adds the filter, so you can also filter by values like `0` or `false`: -->
読者が検索ボックスの横でカテゴリを選択できる場合は、`WhereEqIf`を使用すると、カテゴリが選択されたときだけカテゴリでフィルタリングできます。第1引数によってLaravelがフィルタを追加するかどうかが決まるため、`0`や`false`のような値でもフィルタリングできます。

```go
type PostSearch struct {
	Q        string `json:"q"`
	Category string `json:"category"`
}

params, err := r.Query[PostSearch]()
if err != nil {
	return web.Fail(err)
}

posts, err := search.Query[models.Post](params.Q).
	WhereEq("published", true).
	WhereEqIf(params.Category != "", "category", params.Category).
	Paginate(r, r.Page(15))
```

<!-- When several clauses depend on the same condition, pass a callback to `When`. For example, if a signed-in author checks "Only my posts", you may limit the search to their posts and show the newest ones first: -->
複数の条件句が同じ条件に依存する場合は、`When`にコールバックを渡します。例えば、サインインした投稿者が「Only my posts」をチェックした場合、その投稿者の投稿に検索を限定し、新しいものから順に表示できます。

```go
posts, err := search.Query[models.Post](terms).
	WhereEq("published", true).
	When(onlyMine, func(q *search.Builder[models.Post]) *search.Builder[models.Post] {
		return q.WhereEq("user_id", user.ID).Latest()
	}).
	Get(r)
```

<!-- Pass each filter a value of the field's type, such as an integer for `team_id`, a `bool` for `published`, or a `time.Time` for `created_at`. Laravel sends the value to the engine as you pass it, converting a `time.Time` to the Unix seconds the index holds, so parse a date or a number read from the query string before you filter by it. -->
各フィルターには、`team_id` には整数、`published` には `bool`、`created_at` には `time.Time` というように、フィールドの型に合った値を渡してください。Laravel は渡された値をそのままエンジンに送信し、`time.Time` はインデックスに保持されている Unix 秒に変換します。そのため、クエリ文字列から読み取った日付や数値は、フィルタリングに使用する前に解析してください。

<!-- Each `Where` method adds a condition that every match must pass. To match any of several values of one field (like posts in either of two categories), use `WhereIn`: -->
各 `Where` メソッドは、すべての検索結果が満たす必要のある条件を追加します。1つのフィールドの複数の値のいずれかに一致させるには（2つのカテゴリのどちらかに属する投稿など）、`WhereIn` を使用します:

```go
posts, err := search.Query[models.Post](terms).
	WhereEq("published", true).
	WhereIn("category", []string{"go", "rust"}).
	Get(r)
```

<!-- A search may filter only by the primary key or fields tagged `filterable`, and sort only by the primary key or fields tagged `sortable`. -->
検索では、主キーまたは `filterable` タグ付きのフィールドでのみフィルタでき、主キーまたは `sortable` タグ付きのフィールドでのみ並べ替えができます。

<a name="loading-relationships"></a>
<!-- ### Loading relationships -->
### Loading relationships

<!-- Because a search returns ordinary models, you may eager-load their [relationships](model-relationships.md) with `With`, as you would on a model query: -->
検索は通常のモデルを返すため、モデルクエリと同様に、`With` で [relationships](model-relationships.md) をイーガーロードできます。

```go
posts, err := search.Query[models.Post](terms).
	With("user").
	Paginate(r, r.Page(15))
```

<!-- To eager-load a relationship on every search of the model, call `With` inside [`SearchIndexed`](#choosing-which-rows-are-searchable). -->
モデルを検索するたびにリレーションをイーガーロードするには、[`SearchIndexed`](#choosing-which-rows-are-searchable) 内で `With` を呼び出してください。

<a name="pagination"></a>
<!-- ### Pagination -->
### Pagination

<!-- To paginate search results, call `Paginate` or `SimplePaginate`. Both return the same `*pagination.Paginator` and `*pagination.SimplePaginator` types described in the [pagination guide](pagination.md). Their page links keep the request's entire query string, so page 2 of `/posts?q=carbonara&sort=new` links to `/posts?q=carbonara&sort=new&page=2`: -->
検索結果にページネーションを適用するには、`Paginate` または `SimplePaginate` を呼び出してください。それぞれ、[pagination guide](pagination.md) で説明するものと同じ `*pagination.Paginator` 型と `*pagination.SimplePaginator` 型を返します。ページリンクはリクエストのクエリ文字列全体を保持するため、`/posts?q=carbonara&sort=new` の 2 ページ目は `/posts?q=carbonara&sort=new&page=2` にリンクします。

```go
posts, err := search.Query[models.Post](terms).
	WhereEq("published", true).
	Paginate(r, r.Page(15))
```

<!-- `Paginate` counts every matching row so it can display the total number of pages. If you only need previous and next links, call `SimplePaginate` to skip the count. -->
`Paginate` は総ページ数を表示するために、一致するすべての行を数えます。前後のページへのリンクだけが必要な場合は、`SimplePaginate` を呼び出して件数の取得を省略してください。

<a name="engine-options"></a>
<!-- ### Engine options -->
### Engine options

<!-- Each search service offers features that Laravel doesn't wrap, such as Meilisearch's facets for counting matches per field value. Pass the service's own parameters with `Options`, which merges them into the outgoing request, and call `Raw` when you need the service's full JSON response as a `map[string]any`. The `database` engine sends no request, so a search with `Options` or `Raw` returns an error there. In this example, a handler counts matching posts by author: -->
各検索サービスには、フィールド値ごとの一致件数を数える Meilisearch のファセットなど、Laravel がラップしていない機能があります。サービス固有のパラメータを `Options` に渡すと送信リクエストにマージされます。サービスの JSON レスポンス全体を `map[string]any` として取得するには、`Raw` を呼び出してください。`database` エンジンはリクエストを送信しないため、`Options` または `Raw` を使う検索はエラーを返します。次の例のハンドラは、著者ごとに一致する投稿数を数えます。

```go
results, err := search.Query[models.Post](terms).
	Options(map[string]any{"facets": []string{"user_id"}}).
	Raw(r)
if err != nil {
	return web.Fail(err)
}

return web.JSON(results["facetDistribution"])
```

<!-- Any option with the same name as a parameter Laravel sends replaces Laravel's value. For example, passing Meilisearch's `filter` or Typesense's `filter_by` replaces Laravel's generated filters, and passing a paging option like `per_page` overrides `Limit` and `Paginate`. -->
Laravel が送信するパラメータと同じ名前のオプションは、Laravel の値を置き換えます。たとえば、Meilisearch の `filter` または Typesense の `filter_by` を渡すと、Laravel が生成したフィルタが置き換えられ、`per_page` のようなページングオプションを渡すと、`Limit` と `Paginate` が上書きされます。

<!-- Passing a native filter option is also how you express `OR` conditions across different fields. Because it replaces every filter Laravel builds (including tenant filters like `team_id`), include all required conditions in the expression. For example, on Meilisearch, with `team_id`, `shared`, and `owner_id` tagged `filterable`: -->
ネイティブのフィルタオプションを渡すことで、異なるフィールドにまたがる `OR` 条件も表現できます。これは Laravel が構築するすべてのフィルタ（`team_id` のようなテナントフィルタを含む）を置き換えるため、必要な条件をすべて式に含めてください。たとえば、Meilisearch で `team_id`、`shared`、`owner_id` に `filterable` タグが付いている場合:

```go
filter := fmt.Sprintf(
	"team_id = %d AND (shared = true OR owner_id = %d)",
	team.ID,
	user.ID,
)

documents, err := search.Query[models.Document](terms).
	Options(map[string]any{"filter": filter}).
	Get(r)
```

<a name="semantic-search"></a>
<!-- ## Semantic search -->
## Semantic search

<!-- A text search finds posts that contain the reader's words, but readers often describe what they want in different words. Someone typing "pasta recipes" wants your post titled "How I make carbonara" even though it never uses the word "pasta". -->
テキスト検索は読者の入力した単語を含む投稿を見つけますが、読者は求める内容を別の言葉で表現することがよくあります。「パスタのレシピ」と入力した人は、「パスタ」という単語が登場しなくても、「私のカルボナーラの作り方」という投稿を求めています。

<!-- Semantic search matches posts by meaning. An embedding model converts each post's text into an embedding, a list of numbers that places texts with similar meanings close together, and each search compares the reader's terms against the stored embeddings. -->
セマンティック検索は意味に基づいて投稿を照合します。埋め込みモデルは各投稿のテキストを、意味が近いテキスト同士を近くに配置する数値のリストである埋め込みに変換します。検索では、読者の検索語を保存済みの埋め込みと比較します。

<a name="embedding-your-models"></a>
<!-- ### Embedding your models -->
### Embedding your models

<!-- To make a model searchable by meaning, define `SearchEmbeddingDimensions` on it, returning the number of dimensions your embedding model produces (1,536 for OpenAI's `text-embedding-3-small`, for example): -->
モデルを意味で検索できるようにするには、そのモデルに `SearchEmbeddingDimensions` を定義し、埋め込みモデルが生成する次元数（たとえば OpenAI の `text-embedding-3-small` なら 1,536）を返すようにします:

```go
// models/post.go
func (Post) SearchEmbeddingDimensions() int {
	return 1536
}
```

<!-- How Laravel stores those vectors depends on your search engine: -->
Laravel がこれらのベクトルを保存する方法は、検索エンジンによって異なります:

<!--
- **Meilisearch, Typesense, and Turbopuffer** store each model's embedding directly in the search index alongside its other fields, so your database table needs no `embedding` column. After adding `SearchEmbeddingDimensions`, run `search:index` (on Meilisearch and Typesense) so the index includes the vector field, then run [`search:import`](#importing-and-flushing) to embed existing rows.
- **`database`** stores each model's embedding in a vector column named `embedding` on the model's table (supported on PostgreSQL with pgvector and MariaDB 11.7+).
-->
- **Meilisearch, Typesense, and Turbopuffer** は、各モデルの埋め込みを他のフィールドとともに検索インデックスへ直接保存するため、データベーステーブルに `embedding` カラムは不要です。`SearchEmbeddingDimensions` を追加したら、Meilisearch と Typesense では `search:index` を実行してインデックスにベクトルフィールドを含め、次に [`search:import`](#importing-and-flushing) を実行して既存の行を埋め込んでください。
- **`database`** はモデルの埋め込みを、そのテーブルの `embedding` という名前のベクトルカラムに保存します(pgvector を使う PostgreSQL と MariaDB 11.7+ で対応しています)。

<a name="storing-embeddings-in-your-database"></a>
<!-- #### Storing embeddings in your database -->
#### Storing embeddings in your database

<!-- If you're using the `database` engine, add a nullable `embedding` vector column with the same number of dimensions in a migration. Your model struct doesn't need a field for it. On PostgreSQL, call `schema.EnsureVectorExtension` first to install pgvector if needed: -->
`database` エンジンを使う場合は、マイグレーションで同じ次元数の NULL 許容な `embedding` ベクトルカラムを追加してください。モデルの構造体に対応するフィールドは不要です。PostgreSQL では、まず `schema.EnsureVectorExtension` を呼び出し、必要に応じて pgvector をインストールしてください。

```go
// database/migrations/2026_11_21_090000_add_embedding_to_posts_table.go
func addEmbeddingToPostsTable(ctx context.Context) error {
	if err := schema.EnsureVectorExtension(ctx); err != nil {
		return err
	}

	return schema.Alter(ctx, "posts", func(table *schema.Blueprint) {
		table.Vector("embedding", 1536).Nullable()
	})
}
```

<!-- On PostgreSQL, you may chain `.Index()` (or call `table.VectorIndex("embedding")`) to add an HNSW vector index for faster semantic searches on large tables. To learn more, check out the [schema builder guide's section on vector columns](schema.md#vector-columns): -->
PostgreSQL では、`.Index()` をチェーンするか `table.VectorIndex("embedding")` を呼び出して HNSW ベクトルインデックスを追加し、大きなテーブルでのセマンティック検索を高速化できます。詳しくは、[schema builder guide's section on vector columns](schema.md#vector-columns) を参照してください。

```go
table.Vector("embedding", 1536).Nullable().Index()
```

<a name="registering-an-embedder"></a>
<!-- #### Registering an embedder -->
#### Registering an embedder

<!-- Laravel generates embeddings automatically using the [AI SDK](ai.md#embeddings) with your configured `AI_EMBEDDINGS_PROVIDER` and the dimensions returned by `SearchEmbeddingDimensions`, with document and query hints and caching handled for you. No extra setup in `bootstrap/app.go` is needed. -->
Laravelは、設定された`AI_EMBEDDINGS_PROVIDER`と`SearchEmbeddingDimensions`が返す次元数を使用して、[AI SDK](ai.md#embeddings)で埋め込みを自動的に生成します。ドキュメントとクエリのヒント、およびキャッシュも自動的に処理されます。`bootstrap/app.go`で追加の設定は必要ありません。

<!-- If you want to override the embedder used by search (for example, to target a different provider or model), implement `search.Embedder` (returning one `db.Vector` per input text in the same order) and register it as `SearchEmbedder` in `bootstrap/app.go`: -->
検索で使用する埋め込み生成器を上書きする場合（別のプロバイダやモデルを対象にする場合など）は、`search.Embedder`を実装し（入力テキストごとに`db.Vector`を同じ順序で1つずつ返します）、`bootstrap/app.go`で`SearchEmbedder`として登録します。

```go
// services/embedder.go
package services

import (
	"context"

	"go.laravel.com/ai"
	"go.laravel.com/db"
)

type Embedder struct{}

func (Embedder) Embed(ctx context.Context, texts []string) ([]db.Vector, error) {
	res, err := ai.Embeddings(texts...).
		Provider("openai").
		Dimensions(1536).
		Run(ctx)
	if err != nil {
		return nil, err
	}

	return res.Embeddings, nil
}
```

```go
// bootstrap/app.go
return laravel.Options{
	SearchEmbedder: services.Embedder{},
	// ...
}
```

<!-- Laravel embeds a model whenever it [syncs](#keeping-the-index-in-sync) (up to 100 rows per call). On the `database` engine, Laravel still embeds models after `model.Create` and after updates to tagged fields, saving the vector to the `embedding` column without triggering another sync. To embed rows that already exist, run [`search:import`](#importing-and-flushing). -->
Laravelはモデルを同期するたびに（[syncs](#keeping-the-index-in-sync)）埋め込みを生成します（呼び出しごとに最大100行）。`database`エンジンでは、Laravelは`model.Create`の後とタグ付けされたフィールドの更新後にもモデルの埋め込みを生成し、別の同期をトリガーせずにベクトルを`embedding`カラムに保存します。既存の行の埋め込みを生成するには、[`search:import`](#importing-and-flushing)を実行します。

<a name="customizing-the-embedded-text"></a>
<!-- #### Customizing the embedded text -->
#### Customizing the embedded text

<!-- By default, Laravel embeds all non-empty text fields tagged `text`, `prefix`, or `fulltext`, joined with blank lines. Untagged columns are never embedded or sent to the index. -->
デフォルトで Laravel は、`text`、`prefix`、`fulltext` タグ付きの空でないすべてのテキストフィールドを空行で連結して埋め込みます。タグのないカラムを埋め込んだり、インデックスに送ったりすることはありません。

<!-- To customize the text that gets embedded (for example, embedding only the title when bodies exceed your model's token limit), define `SearchEmbeddingInput`. Because Laravel can't tell which fields `SearchEmbeddingInput` reads, defining it syncs on every update unless you also define [`SearchNeedsReindex`](#keeping-the-index-in-sync): -->
本文がモデルのトークン上限を超える場合にタイトルだけを埋め込むなど、埋め込むテキストを変更するには、`SearchEmbeddingInput` を定義してください。Laravel は `SearchEmbeddingInput` が読むフィールドを判断できないため、これを定義すると、[`SearchNeedsReindex`](#keeping-the-index-in-sync) も定義しない限り、すべての更新で同期します。

```go
func (p Post) SearchEmbeddingInput() string {
	return p.Title
}
```

<!-- When the text to embed is blank, Laravel skips calling your embedder and clears the model's stored embedding. -->
埋め込むテキストが空の場合、Laravel は埋め込み関数を呼び出さず、モデルに保存されている埋め込みを消去します。

<a name="searching-by-meaning"></a>
<!-- ### Searching by meaning -->
### Searching by meaning

<!-- Call `Semantic` to rank posts by how close their stored embedding is to the embedding of the reader's terms, most similar first. Laravel embeds the terms when the search runs and doesn't match the post's text directly, so "pasta recipes" finds the carbonara post: -->
`Semantic` を呼び出すと、保存された埋め込みと読者の検索語の埋め込みとの近さに応じて、最も似た投稿から順に並べます。Laravel は検索の実行時に検索語を埋め込み、投稿のテキストを直接照合しないため、"pasta recipes" でカルボナーラの投稿を見つけられます。

```go
posts, err := search.Query[models.Post]("pasta recipes").
	Semantic().
	Limit(10).
	Get(r)
```

<!-- Closeness is measured by cosine similarity, where 1 represents identical meaning and values fall toward 0 for unrelated text. On the `database` engine, a semantic search keeps posts whose similarity is at least `0.4` by default. Meilisearch, Typesense, and Turbopuffer rank every post by similarity, without a cutoff of their own. Pass `MinSimilarity` to set the cutoff yourself. Turbopuffer has no similarity cutoff, so `MinSimilarity` returns an error there: -->
近さはコサイン類似度で測定します。1 は同じ意味を表し、無関係なテキストほど値が 0 に近づきます。`database` エンジンのセマンティック検索では、デフォルトで類似度が `0.4` 以上の投稿だけを残します。Meilisearch、Typesense、Turbopuffer は独自のしきい値を設けず、すべての投稿を類似度順に並べます。しきい値を自分で設定するには、`MinSimilarity` を渡してください。Turbopuffer は類似度のしきい値に対応しないため、`MinSimilarity` はエラーを返します。

```go
posts, err := search.Query[models.Post](q).
	Semantic().
	MinSimilarity(0.5).
	Paginate(r, r.Page(15))
```

<!-- On Meilisearch, `MinSimilarity` is a threshold on Meilisearch's ranking score rather than on cosine similarity, and a post with an unrelated meaning scores about 0.5 there. -->
Meilisearch では、`MinSimilarity` はコサイン類似度ではなく Meilisearch のランキングスコアのしきい値です。意味が無関係な投稿のスコアは、およそ 0.5 になります。

<!-- Because each embedding model distributes cosine similarity scores differently, you may need to tune `MinSimilarity` against your own data by testing a few sample queries and raising the threshold where irrelevant results begin. -->
埋め込みモデルによってコサイン類似度のスコア分布が異なるため、いくつかのサンプルクエリを試し、無関係な結果が現れる境界でしきい値を上げて、自分のデータに合わせて `MinSimilarity` を調整する必要がある場合があります。

<!-- Filters, `With`, `Limit`, and all terminal methods work as they do in a text search. Because similarity determines the order, calling `OrderBy`, `OrderByDesc`, `Latest`, or `Oldest` on a semantic search returns an error naming the conflict. A semantic or hybrid search with empty terms also returns an error, so fall back to text search when the search box is empty. -->
フィルタ、`With`、`Limit`、すべての終端メソッドは、テキスト検索と同様に動作します。類似度が順序を決めるため、セマンティック検索で `OrderBy`、`OrderByDesc`、`Latest`、`Oldest` を呼び出すと、競合の内容を示すエラーを返します。検索語が空のセマンティック検索やハイブリッド検索もエラーを返すため、検索欄が空の場合はテキスト検索に切り替えてください。

<a name="hybrid-search"></a>
<!-- ### Hybrid search -->
### Hybrid search

<!-- A semantic search can miss a post that contains an exact keyword or product code, while a text search misses posts that express the same idea in different words. Calling `Hybrid` combines both, merging the text ranking and the semantic ranking so posts that score well in both appear first: -->
セマンティック検索は正確なキーワードや製品コードを含む投稿を見逃す場合があり、テキスト検索は同じ内容を別の言葉で表した投稿を見逃す場合があります。`Hybrid` を呼び出すと両方を組み合わせ、テキスト検索とセマンティック検索の順位をマージして、両方で高いスコアの投稿を先に表示します。

```go
posts, err := search.Query[models.Post](q).
	Hybrid().
	Paginate(r, r.Page(15))
```

<!-- Text and semantic rankings carry equal weight by default (`1` and `1`). To emphasize one over the other, call `Weights` with the text weight followed by the semantic weight. The numbers are relative: passing `1` and `2` gives semantic meaning twice as much influence as text matching, which works well in a help center where readers rarely guess your exact terminology: -->
テキストと意味の順位には、デフォルトで同じ重み（`1` と `1`）があります。片方を重視するには、テキストの重み、意味の重みの順に `Weights` へ渡してください。数値は相対的なものです。`1` と `2` を渡すと、意味の一致はテキストの一致の 2 倍の影響を持ちます。読者が正確な用語を思いつきにくいヘルプセンターに適しています。

```go
posts, err := search.Query[models.Post](q).
	Hybrid().
	Weights(1, 2).
	Paginate(r, r.Page(15))
```

<!-- `MinSimilarity` sets the minimum similarity for the semantic half of a hybrid search, so a post that matches neither the reader's words nor their meaning never appears. -->
`MinSimilarity` は、ハイブリッド検索のセマンティック側の最小類似度を設定するため、読者の言葉にも意味にも一致しない投稿は表示されません。

<!-- Each engine merges the two rankings its own way, so the same search may order posts differently on each. -->
2つのランキングの統合方法はエンジンごとに異なるため、同じ検索でも投稿の順序が変わる場合があります。

<a name="letting-the-engine-embed"></a>
<!-- ### Letting the engine embed -->
### Letting the engine embed

<!-- If you prefer not to call an embedding provider from your application, Meilisearch, Typesense, and Turbopuffer can generate embeddings for your documents and search terms themselves. Your model only needs its standard `search` tags, with no `SearchEmbeddingDimensions` method and no `SearchEmbedder` registered: -->
アプリケーションから埋め込みプロバイダを呼び出したくない場合は、Meilisearch、Typesense、Turbopuffer がドキュメントと検索語の埋め込みを直接生成できます。モデルには通常の `search` タグだけが必要で、`SearchEmbeddingDimensions` メソッドや `SearchEmbedder` の登録は不要です。

```go
// models/post.go
package models

type Post struct {
	ID    int64  `json:"id"`
	Title string `json:"title" search:"text,weight=3"`
	Body  string `json:"body" search:"text"`
}
```

<!-- Once you configure the embedding environment variable for your chosen engine using one of the examples below, `Semantic()` and `Hybrid()` will work automatically. -->
以下の例のいずれかを使い、選択したエンジンの埋め込み用環境変数を設定すると、`Semantic()` と `Hybrid()` が自動的に動作します。

<a name="typesense-embeddings"></a>
<!-- #### Typesense -->
#### Typesense

<!-- Set `TYPESENSE_EMBEDDING_MODEL` to a model Typesense supports (like its built-in `ts/all-MiniLM-L12-v2`), then run `laravel search:index`. The command adds an `embedding` field that Typesense computes from your model's text fields: -->
`TYPESENSE_EMBEDDING_MODEL` に Typesense がサポートするモデル（組み込みの `ts/all-MiniLM-L12-v2` など）を設定し、`laravel search:index` を実行します。このコマンドは、Typesense がモデルのテキストフィールドから計算する `embedding` フィールドを追加します:

```ini
TYPESENSE_EMBEDDING_MODEL=ts/all-MiniLM-L12-v2
```

<a name="turbopuffer-embeddings"></a>
<!-- #### Turbopuffer -->
#### Turbopuffer

<!-- Set `TURBOPUFFER_EMBEDDING_MODEL` to one of [Turbopuffer's embedding models](https://turbopuffer.com/docs/embedding) available in your region. Laravel writes each post's text fields, joined with blank lines, to an `embedding_input` attribute that Turbopuffer embeds: -->
`TURBOPUFFER_EMBEDDING_MODEL` に、利用中のリージョンで使える [Turbopuffer's embedding models](https://turbopuffer.com/docs/embedding) のいずれかを設定してください。Laravel は各投稿のテキストフィールドを空行で結合し、Turbopuffer が埋め込む `embedding_input` 属性に書き込みます:

```ini
TURBOPUFFER_EMBEDDING_MODEL=openai/text-embedding-3-small
```

<!-- Because Turbopuffer bills per embedded token, run `laravel search:import` once to embed existing rows rather than on every deploy. If the namespace already holds documents from before you set `TURBOPUFFER_EMBEDDING_MODEL`, rebuild the namespace with `search:delete-index`, `search:index`, and `search:import`. -->
Turbopuffer は埋め込んだトークン数に応じて課金するため、デプロイのたびではなく、`laravel search:import` を1回実行して既存の行を埋め込んでください。`TURBOPUFFER_EMBEDDING_MODEL` の設定前からネームスペースにドキュメントがある場合は、`search:delete-index`、`search:index`、`search:import` でネームスペースを再構築してください。

<a name="meilisearch-embeddings"></a>
<!-- #### Meilisearch -->
#### Meilisearch

<!-- Set `MEILISEARCH_EMBEDDING_SOURCE` to `huggingFace` for a Hugging Face model that Meilisearch runs itself, or to `openAi`, and name the model in `MEILISEARCH_EMBEDDING_MODEL`. An OpenAI model also requires `MEILISEARCH_EMBEDDING_API_KEY`: -->
Meilisearch 自身が実行する Hugging Face モデルを使うには `MEILISEARCH_EMBEDDING_SOURCE` を `huggingFace` に、OpenAI を使うには `openAi` に設定し、`MEILISEARCH_EMBEDDING_MODEL` にモデル名を指定してください。OpenAI のモデルには `MEILISEARCH_EMBEDDING_API_KEY` も必要です。

```ini
MEILISEARCH_EMBEDDING_SOURCE=huggingFace
MEILISEARCH_EMBEDDING_MODEL=BAAI/bge-small-en-v1.5
```

```ini
MEILISEARCH_EMBEDDING_SOURCE=openAi
MEILISEARCH_EMBEDDING_MODEL=text-embedding-3-small
MEILISEARCH_EMBEDDING_API_KEY=sk-your-key
```

<!-- Because Meilisearch stores embedder configuration in each index's settings, run `laravel search:index` (even on a new application with no data yet) to register the embedder on your searchable indexes. Meilisearch embeds the first 400 bytes of each model's tagged text fields, joined with blank lines. -->
Meilisearch は各インデックスの設定に埋め込み器の構成を保存するため、まだデータのない新しいアプリケーションでも、`laravel search:index` を実行して検索可能なインデックスに埋め込み器を登録してください。Meilisearch は、各モデルのタグ付きテキストフィールドを空行で連結したテキストの先頭 400 バイトを埋め込みます。

<!-- If you later change the source, model, or tagged text fields (or unset `MEILISEARCH_EMBEDDING_SOURCE`), run `laravel search:index` again to update or remove the embedder. -->
後でソース、モデル、タグ付きのテキストフィールドを変更した場合（または `MEILISEARCH_EMBEDDING_SOURCE` の設定を解除した場合）は、`laravel search:index` を再度実行して埋め込み生成器を更新または削除してください。

<!-- If you'd rather configure an embedder yourself (for example, one with a custom `documentTemplate`, as [Meilisearch's AI-powered search guide](https://www.meilisearch.com/docs/capabilities/hybrid_search/getting_started) describes), set `MEILISEARCH_EMBEDDER` to its name instead, and `search:index` leaves its settings untouched: -->
埋め込み生成器を自分で設定したい場合（たとえば、[Meilisearch's AI-powered search guide](https://www.meilisearch.com/docs/capabilities/hybrid_search/getting_started) で説明されているように、カスタムの `documentTemplate` を使用する場合）は、代わりに `MEILISEARCH_EMBEDDER` にその名前を設定すると、`search:index` はその設定を変更しません:

```ini
MEILISEARCH_EMBEDDER=posts
```

<a name="keeping-the-index-in-sync"></a>
<!-- ## Keeping the index in sync -->
## Keeping the index in sync

<!-- Whenever your application calls `model.Create`, `model.Update`, `model.Save`, or `model.Delete` on a searchable model, Laravel syncs the row after the write's [database transaction](database.md#transactions) commits. If a transaction rolls back, nothing syncs. -->
アプリケーションが検索可能なモデルで `model.Create`、`model.Update`、`model.Save`、`model.Delete` を呼び出すたびに、Laravel は書き込みの [database transaction](database.md#transactions) がコミットされた後に、その行を同期します。トランザクションがロールバックすると、何も同期しません。

<!-- Typesense and Turbopuffer reflect a synced write as soon as it returns. Meilisearch applies writes asynchronously in the background, so a new or updated post may take a moment to appear in search results after `model.Create` or `model.Update` returns. -->
Typesense と Turbopuffer では、同期の書き込み処理が戻るとすぐに、その書き込みが反映されます。Meilisearch はバックグラウンドで非同期に書き込みを適用するため、`model.Create` または `model.Update` が戻った後、新規または更新された投稿が検索結果に表示されるまで少し時間がかかることがあります。

<!-- Each sync re-reads the row through [`SearchIndexed`](#choosing-which-rows-are-searchable). If `SearchIndexed` still returns the row, Laravel sends its tagged fields to the index. If it doesn't (for example, when a post is unpublished or deleted), Laravel removes the row from the index. -->
各同期では、[`SearchIndexed`](#choosing-which-rows-are-searchable)を通じて行を再読み込みします。`SearchIndexed`が引き続きその行を返す場合、Laravelはタグ付きフィールドをインデックスに送信します。返さない場合（たとえば、投稿が非公開になった場合や削除された場合）、Laravelはその行をインデックスから削除します。

<!-- A model with only search tags syncs on an update only when a tagged field changed, so calling `model.Increment(r, &post, "views", 1)` on every page view skips syncing. A model that defines `SearchIndexed` or `SearchEmbeddingInput` syncs on every update, because an update to any column could change whether the row belongs in the index or what it contains. To name the columns that trigger a sync instead, define `SearchNeedsReindex`: -->
検索タグのみを持つモデルは、タグ付きフィールドが変更された場合にのみ更新時に同期するため、ページが表示されるたびに`model.Increment(r, &post, "views", 1)`を呼び出しても同期はスキップされます。`SearchIndexed`または`SearchEmbeddingInput`を定義するモデルは、どのカラムの更新でも、その行がインデックスに含まれるかどうかやその内容が変わる可能性があるため、更新のたびに同期します。代わりに、同期をトリガーするカラムを指定するには、`SearchNeedsReindex`を定義します:

```go
func (Post) SearchNeedsReindex(e model.Updated[Post]) bool {
	for _, column := range []string{"title", "body", "published"} {
		if _, ok := e.Changed(column); ok {
			return true
		}
	}

	return false
}
```

<!-- If the search engine fails during a sync (for example, when the search service is unreachable), the database write still succeeds because the row is already saved and retrying the request could save it twice. `model.Create` and the other model writes return `nil`, inside or outside `db.Transaction`, and Laravel reports the sync error to your application's error reporter. For automatic retries during brief outages, enable [queued syncs](#queueing-syncs). Once the service recovers, call `search.Sync` or run [`search:import`](#importing-and-flushing) to send missed rows. Because you call `search.Sync` directly, it returns sync errors to the caller. -->
同期中に検索エンジンで障害が発生しても（たとえば、検索サービスに接続できない場合）、データベースへの書き込みは成功します。行はすでに保存されており、リクエストを再試行すると二重に保存される可能性があるためです。`model.Create`およびその他のモデル書き込み操作は、`db.Transaction`の内外を問わず`nil`を返し、Laravelは同期エラーをアプリケーションのエラーレポーターに報告します。短時間の障害時に自動再試行するには、[queued syncs](#queueing-syncs)を有効にします。サービスが復旧したら、`search.Sync`を呼び出すか[`search:import`](#importing-and-flushing)を実行して、送信されなかった行を送信します。`search.Sync`は直接呼び出すため、同期エラーを呼び出し元に返します。

<!-- The `database` engine queries your tables directly and has no separate index to sync, except for the embeddings of a model that defines [`SearchEmbeddingDimensions`](#embedding-your-models). -->
`database` エンジンはテーブルを直接検索するため、[`SearchEmbeddingDimensions`](#embedding-your-models) を定義したモデルの埋め込みを除き、同期する別のインデックスはありません。

<a name="queueing-syncs"></a>
<!-- ### Queueing syncs -->
### Queueing syncs

<!-- By default, Laravel syncs the index during the request that writes the model. In production, set `SEARCH_QUEUE=true` so syncs run on your [queue](queues.md) and a slow search service never delays web requests: -->
デフォルトで Laravel は、モデルを書き込むリクエストの中でインデックスを同期します。本番環境では `SEARCH_QUEUE=true` を設定して同期を [queue](queues.md) で実行し、遅い検索サービスがウェブリクエストを遅延させないようにしてください。

```ini
SEARCH_QUEUE=true
```

<!-- A queued sync carries the model's key and re-reads the row when a worker runs it, so the index receives the latest saved version. When an editor autosaves a post several times in a few seconds, Laravel [debounces](queues.md#debounced-jobs) single-row syncs for 5 seconds (up to 1 minute maximum) before running. If the search service is temporarily unavailable, queued syncs retry up to 10 times with a 1, 5, and 30 second backoff before moving to the failed jobs table with an error naming the model and keys (`search: syncing models.Post 42: ...`). -->
キューに登録された同期はモデルのキーを保持し、ワーカーが実行するときに行を再読み込みするため、インデックスには保存済みの最新バージョンが送信されます。エディターが数秒間に投稿を何度も自動保存する場合、Laravelは単一行の同期を実行する前に、5秒間（最大1分間）[debounces](queues.md#debounced-jobs)します。検索サービスが一時的に利用できない場合、キューに登録された同期は、1秒、5秒、30秒のバックオフで最大10回再試行した後、モデルとキーを示すエラー（`search: syncing models.Post 42: ...`）とともに失敗したジョブのテーブルに移動します。

<!-- Each single-row sync also acquires a lock on that row in your default [cache](cache.md) store so an older, slower sync can't overwrite a newer one. If a queued sync finds the row locked, it releases back onto the queue and tries again a second later, which counts as one of its 10 tries. Because both debouncing and row locks live in your cache, use a shared cache store like `database` or `redis` in production. -->
各単一行の同期は、デフォルトの[cache](cache.md)ストア内でその行のロックも取得するため、古くて遅い同期が新しい同期を上書きすることはありません。キューに登録された同期が行のロックを検出すると、キューに戻り、1秒後に再試行します。これは10回の試行のうちの1回として数えられます。デバウンスと行ロックの両方がキャッシュに保存されるため、本番環境では`database`や`redis`などの共有キャッシュストアを使用してください。

<!-- To adjust the debounce windows, set `cfg.Search.DebounceFor` and `cfg.Search.MaxWait` in a [`Configure` callback](configuration.md#changing-laravels-configuration) on `laravel.Options` in `bootstrap/app.go`: -->
デバウンスの時間枠を調整するには、`bootstrap/app.go`内の`laravel.Options`の[`Configure` callback](configuration.md#changing-laravels-configuration)で、`cfg.Search.DebounceFor`と`cfg.Search.MaxWait`を設定します:

```go
// bootstrap/app.go
return laravel.Options{
	Configure: func(cfg *config.Config, env *config.Env) {
		cfg.Search.DebounceFor = 10 * time.Second
		cfg.Search.MaxWait = 2 * time.Minute
	},
	// ...
}
```

<a name="writes-that-skip-model-events"></a>
<!-- ### Writes that skip model events -->
### Writes that skip model events

<!-- Bulk query operations such as `db.Table("posts").Update` or `Insert` don't dispatch [model events](models.md#events), so Laravel doesn't sync them automatically. After running a bulk write, pass a model, a slice of models, or a model query to `search.Sync`: -->
`db.Table("posts").Update` や `Insert` などの一括クエリ操作は [model events](models.md#events) をディスパッチしないため、Laravel は自動で同期しません。一括書き込みの後、モデル、モデルのスライス、またはモデルクエリを `search.Sync` に渡してください。

```go
_, err := db.Table("posts").
	WhereEq("user_id", user.ID).
	Update(r, db.Values{"published": false})
if err != nil {
	return web.Fail(err)
}

err = search.Sync(r, model.Query[models.Post]().WhereEq("user_id", user.ID))
```

<!-- `search.Sync` extracts the primary keys from the model, slice, or query you pass, re-queries the database through [`SearchIndexed`](#choosing-which-rows-are-searchable) in chunks of 500, upserts the rows that still match, and removes any keys that no longer exist or no longer match `SearchIndexed`. When `SEARCH_QUEUE=true`, it dispatches one queued job per 500 rows without debouncing. -->
`search.Sync` は、渡されたモデル、スライス、クエリから主キーを取り出し、[`SearchIndexed`](#choosing-which-rows-are-searchable) を通じてデータベースを 500 件ずつ再検索します。引き続き一致する行をアップサートし、存在しなくなったキーや `SearchIndexed` に一致しなくなったキーを削除します。`SEARCH_QUEUE=true` の場合、デバウンスせずに 500 行ごとに 1 つのジョブをキューへディスパッチします。

<!-- A query finds only rows that still exist, so after a bulk delete, a query passed to `search.Sync` can't find the deleted posts to remove them. Read their keys before deleting them, then pass `search.Sync` posts that hold only those keys. Each sync reads its rows again when it runs, and removes the keys whose rows are gone: -->
クエリは存在する行だけを見つけるため、一括削除の後に `search.Sync` へクエリを渡しても、削除済みの投稿を見つけてインデックスから除去できません。削除前にキーを読み取り、そのキーだけを持つ投稿を `search.Sync` に渡してください。各同期は実行時に行を再取得し、行がなくなったキーを削除します。

```go
posts := model.Query[models.Post]().WhereEq("user_id", user.ID)

ids, err := posts.Pluck[int64](r, "id")
if err != nil {
	return web.Fail(err)
}

if _, err := posts.Delete(r); err != nil {
	return web.Fail(err)
}

deleted := make([]models.Post, len(ids))
for i, id := range ids {
	deleted[i] = models.Post{ID: id}
}

err = search.Sync(r, deleted)
```

<a name="pausing-syncing"></a>
<!-- ### Pausing syncing -->
### Pausing syncing

<!-- When you need to write many rows without syncing each one individually (for example, inside a seeder that imports the whole table afterward), pass a context wrapped with `search.Muted`: -->
各行を個別に同期せずに多数の行を書き込む必要がある場合（たとえば、後でテーブル全体をインポートするシーダー内）、`search.Muted`でラップしたコンテキストを渡します:

```go
muted := search.Muted(ctx)

for _, post := range posts {
	if err := model.Create(muted, &post); err != nil {
		return err
	}
}
```

<!-- Because `search.Muted` returns a derived context without modifying `ctx`, any later writes using `ctx` continue to sync normally. Other model event listeners continue to receive the writes' events, and calling `search.Sync` explicitly still syncs a muted context's rows. To skip every event listener including syncing, use `event.Muted`. -->
`search.Muted` は `ctx` を変更せずに派生コンテキストを返すため、その後の `ctx` を使う書き込みは通常どおり同期します。他のモデルイベントリスナーは引き続き書き込みのイベントを受け取り、`search.Sync` を明示的に呼び出すと、同期を抑制したコンテキストの行も同期します。同期を含むすべてのイベントリスナーを省略するには、`event.Muted` を使ってください。

<a name="importing-and-flushing"></a>
<!-- ### Importing and flushing -->
### Importing and flushing

<!-- When you make an existing model searchable or change its tags, run `search:import` with the model's name (`Post` or `models.Post`) to upsert every row returned by `SearchIndexed` in chunks of 500, updating existing documents in place. When `SEARCH_QUEUE=true`, Laravel queues one job per 500 rows instead. Pass `--fresh` to clear the index first (for example, to remove stale documents that no longer match `SearchIndexed`): -->
既存のモデルを検索可能にしたり、そのタグを変更したりする場合は、モデル名（`Post`または`models.Post`）を指定して`search:import`を実行し、`SearchIndexed`が返すすべての行を500件ずつのチャンクに分けてアップサートし、既存のドキュメントをその場で更新します。`SEARCH_QUEUE=true`の場合、Laravelは代わりに500行ごとに1つのジョブをキューに登録します。最初にインデックスを空にするには（たとえば、`SearchIndexed`に一致しなくなった古いドキュメントを削除するため）、`--fresh`を渡します:

```shell
laravel search:import Post
laravel search:import Post --fresh
```

<!-- To remove every document from a model's index without re-importing, run `search:flush`: -->
再インポートせずにモデルのインデックス内のすべてのドキュメントを削除するには、`search:flush` を実行してください。

```shell
laravel search:flush Post
```

<!-- For a model that defines [`SearchEmbeddingDimensions`](#embedding-your-models), `search:import` also regenerates embeddings for every row (including on the `database` engine, where it populates the `embedding` column). Run it after switching embedding models or changing the text a model embeds. Because Laravel calls your embedding provider in batches of 100 rows, importing a large table may take a while. -->
[`SearchEmbeddingDimensions`](#embedding-your-models) を定義するモデルでは、`search:import` はすべての行の埋め込みも再生成します。`embedding` カラムへ保存する `database` エンジンも対象です。埋め込みモデルを切り替えたり、モデルが埋め込むテキストを変更したりした後に実行してください。Laravel は 100 行単位で埋め込みプロバイダを呼び出すため、大きなテーブルのインポートには時間がかかる場合があります。

<a name="custom-engines"></a>
<!-- ## Custom engines -->
## Custom engines

<!-- If you want to use a search service that Laravel doesn't ship with, such as Algolia, implement `search.Engine`. An engine stores documents and answers searches with matching keys. Laravel converts each query into a `search.Request`, validates filters and sorts against your tags, and loads the models for the keys the engine returns, so an engine never sees a model or a database query: -->
Algolia のように Laravel に含まれていない検索サービスを使うには、`search.Engine` を実装してください。エンジンはドキュメントを保存し、一致するキーで検索に応答します。Laravel は各クエリを `search.Request` に変換し、タグに対してフィルタと並べ替えをバリデーションして、エンジンが返したキーのモデルをロードします。そのため、エンジンはモデルやデータベースクエリを直接受け取りません。

```go
type Engine interface {
	Upsert(
		ctx context.Context,
		index *search.Index,
		documents []search.Document,
	) error
	Delete(ctx context.Context, index *search.Index, keys []any) error
	Search(
		ctx context.Context,
		index *search.Index,
		request search.Request,
	) (search.Hits, error)
	Flush(ctx context.Context, index *search.Index) error
	SyncIndex(ctx context.Context, index *search.Index) error
	DeleteIndex(ctx context.Context, name string) (bool, error)
}
```

<!-- The `search.Index` describes the model's tagged fields so your engine can derive its settings from them. `SyncIndex` creates the index when it's missing and sends those settings, and `search:index` calls it for each searchable model. Register your engine by name in the `Register` option of `bootstrap/app.go`, then select it with `SEARCH_ENGINE=algolia`: -->
`search.Index` はモデルのタグ付きフィールドを記述するため、エンジンはそこから設定を導出できます。`SyncIndex` はインデックスがなければ作成し、その設定を送信します。`search:index` は検索可能な各モデルについてこれを呼び出します。`bootstrap/app.go` の `Register` オプションでエンジンを名前付きで登録し、`SEARCH_ENGINE=algolia` で選択してください。

```go
// bootstrap/app.go
return laravel.Options{
	// ...

	Register: func(app *laravel.Registrar) error {
		app.SearchEngine("algolia", algolia.New())

		return nil
	},
}
```

<!-- A [package](packages.md#what-a-package-can-add) registers a search engine the same way inside its `Register` method with `app.SearchEngine`. An engine registered in `bootstrap/app.go` overrides a package's engine of the same name. -->
[package](packages.md#what-a-package-can-add) は、`Register` メソッド内で `app.SearchEngine` を使って同じ方法で検索エンジンを登録します。`bootstrap/app.go` に登録したエンジンは、同じ名前のパッケージのエンジンを上書きします。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- We recommend running your tests on the `database` engine. It searches your test database, so a test can create posts and search for them without a search service. New applications set `SEARCH_ENGINE` to `database` in `tests/tests.go`: -->
テストは `database` エンジンで実行することを推奨します。テスト用データベースを検索するため、検索サービスなしで投稿を作成して検索できます。新しいアプリケーションでは、`tests/tests.go` で `SEARCH_ENGINE` を `database` に設定します。

```go
// tests/tests.go
laraveltest.Env(map[string]string{
	// ...
	"SEARCH_ENGINE": "database",
	// ...
}),
```

<!-- In this example, a test creates two posts and searches for the published one: -->
次の例では、テストが 2 件の投稿を作成し、公開済みの投稿を検索します。

```go
// tests/feature/search_test.go
package feature_test

import (
	"testing"

	"go.laravel.com/search"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestSearchesFindOnlyPublishedPosts(t *testing.T) {
	client := tests.New(t)
	client.Create(factories.Post, func(p *models.Post) {
		p.Title, p.Published = "Carbonara at home", true
	})
	client.Create(factories.Post, func(p *models.Post) {
		p.Title, p.Published = "Draft about carbonara", false
	})

	posts, err := search.Query[models.Post]("carbonara").
		WhereEq("published", true).
		Get(client.Context())
	if err != nil || len(posts) != 1 || posts[0].Title != "Carbonara at home" {
		t.Errorf("found %v, %v, want only the published post", posts, err)
	}
}
```

<!-- If most of your tests don't care about search, you may set `SEARCH_ENGINE` to `discard` in `tests/tests.go` instead. The `discard` engine keeps nothing and finds nothing, and Laravel embeds nothing on it, so creating a model that defines [`SearchEmbeddingDimensions`](#embedding-your-models) doesn't call your embedder. A test that searches then sets the `database` engine again with `laraveltest.Env(map[string]string{"SEARCH_ENGINE": "database"})`. -->
ほとんどのテストで検索が重要でない場合は、`tests/tests.go` で `SEARCH_ENGINE` を `discard` に設定しても構いません。`discard` エンジンは何も保持せず、検索結果も返さず、Laravel は埋め込みも行いません。そのため、[`SearchEmbeddingDimensions`](#embedding-your-models) を定義するモデルを作成しても、埋め込み器を呼び出しません。検索するテストでは、`laraveltest.Env(map[string]string{"SEARCH_ENGINE": "database"})` で `database` エンジンを再設定します。

<a name="testing-against-a-dedicated-engine"></a>
<!-- #### Testing against a dedicated engine -->
#### Testing against a dedicated engine

<!-- Engine-specific behavior (like Typesense's typo tolerance) only shows up against the real service (see [engine-specific behavior](#engine-specific-behavior)). Keep those tests in a file with a build tag like `integration`, override `SEARCH_ENGINE` with `laraveltest.Env`, and set a dedicated `SEARCH_PREFIX` (`test_blog_`) so flushing or deleting the test index never touches your development indexes: -->
エンジン固有の動作（Typesenseのタイプミス許容など）は、実際のサービスに対して実行した場合にのみ確認できます（[engine-specific behavior](#engine-specific-behavior)を参照）。これらのテストは`integration`のようなビルドタグを付けたファイルに配置し、`laraveltest.Env`で`SEARCH_ENGINE`を上書きし、専用の`SEARCH_PREFIX`（`test_blog_`）を設定してください。これにより、テスト用インデックスのフラッシュや削除が開発用インデックスに影響することはありません。

```go
//go:build integration

// tests/feature/search_integration_test.go
package feature_test

import (
	"testing"

	"go.laravel.com/laraveltest"
	"go.laravel.com/search"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestTypesenseToleratesTypos(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"SEARCH_ENGINE": "typesense",
		"SEARCH_PREFIX": "test_blog_",
	}))

	client.Command("search:flush Post").AssertSuccessful()
	client.Command("search:index Post").AssertSuccessful()

	// Defer deletion so it runs before the test context ends...
	defer client.Command("search:delete-index Post")

	client.Create(factories.Post, func(p *models.Post) {
		p.Title = "Carbonara at home"
	})

	posts, err := search.Query[models.Post]("carbonra").Get(client.Context())
	if err != nil || len(posts) != 1 {
		t.Errorf("found %v, %v, want the carbonara post", posts, err)
	}
}
```

<!-- Run the tests tagged `integration` with `-tags`. A plain `go test ./...` leaves out files with a build tag, so your everyday test runs don't need a search service: -->
`integration` タグ付きのテストは `-tags` で実行してください。通常の `go test ./...` はビルドタグ付きファイルを除外するため、日常的なテスト実行に検索サービスは不要です。

```shell
go test -tags integration ./...
```

<!-- A semantic search calls your `SearchEmbedder` to embed the reader's terms, so put semantic searches in the integration group too. -->
セマンティック検索は、読者の検索語を埋め込むために `SearchEmbedder` を呼び出すので、セマンティック検索も統合テストのグループに含めてください。

<!--
> [!NOTE]
> On MySQL and MariaDB, a full-text search can't see rows written inside an uncommitted transaction, and refreshed tests never commit. To test `fulltext` search on MySQL or MariaDB, insert the rows in a seeder with [`laraveltest.SeedOnce`](testing.md#seeding-the-database), whose rows are committed.
-->
> [!NOTE]
> MySQLとMariaDBでは、全文検索は未コミットのトランザクション内で書き込まれた行を参照できず、リフレッシュされるテストではコミットが行われません。MySQLまたはMariaDBで`fulltext`検索をテストするには、[`laraveltest.SeedOnce`](testing.md#seeding-the-database)を使ってシーダーで行を挿入してください。その行はコミットされます。
