<!-- # Search -->
# Search

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Search engines](#search-engines)
    - [Creating indexes](#creating-indexes)
- [Making models searchable](#making-models-searchable)
    - [Marking fields](#marking-fields)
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

<!-- Laravel can add full-text and semantic search to your [models](models.md). For example, a blog might let readers search posts by title and body while showing only published entries. You mark the fields a search should read on your model, and `Post::search("rust")` returns the matching posts, ready to filter, order, and paginate like any model query: -->
Laravel を使うと [models](models.md) に全文検索とセマンティック検索を追加できます。たとえばブログでは、公開済みの投稿だけを表示しながら、タイトルと本文で投稿を検索できるようにします。モデルで検索対象のフィールドを指定すると、`Post::search("rust")` が一致する投稿を返し、通常のモデルクエリと同じようにフィルタリング、並べ替え、ページネーションを適用できます:

```rust
use laravel::model::model;
use laravel::search::Searchable;
use laravel::time::Timestamp;

#[model(searchable)]
pub struct Post {
    pub id: i64,
    #[search]
    pub title: String,
    #[search(full_text)]
    pub body: String,
    #[search(filterable)]
    pub published: bool,
    #[search(filterable, sortable)]
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl Searchable for Post {}
```

<!-- A handler then passes the reader's search terms to `Post::search` to retrieve the matching posts: -->
続いてハンドラーが読者の検索語を `Post::search` に渡し、一致する投稿を取得します:

```rust
let posts = Post::search(terms)
    .filter(Post::published.eq(true))
    .limit(15)
    .get()
    .await?;
```

<!-- By default, Laravel uses the `database` engine, which runs each search directly against the model's table using `LIKE` conditions and your database's full-text indexes. Because it requires no extra service and no separate copy of your data, it's a great place to get started. -->
デフォルトでは、Laravel は `database` エンジンを使用します。このエンジンは、`LIKE` 条件とデータベースの全文検索インデックスを使用して、モデルのテーブルに対して直接検索を実行します。追加のサービスもデータの別コピーも必要ないため、最初に使うのに適しています。

<!-- When your application outgrows database search (for example, when readers expect typo tolerance or a table holds millions of rows), you may switch to [Meilisearch](#meilisearch), [Typesense](#typesense), or [Turbopuffer](#turbopuffer) by changing your environment variables. These services keep a dedicated index of your searchable rows, and Laravel keeps that index [in sync](#keeping-the-index-in-sync) when your models change. Your model definitions and search queries stay the same across engines. -->
アプリケーションがデータベース検索では対応しきれなくなった場合（たとえば、読者がタイプミスへの対応を期待する場合や、テーブルに数百万行が格納されている場合）、環境変数を変更することで [Meilisearch](#meilisearch)、[Typesense](#typesense)、または [Turbopuffer](#turbopuffer) に切り替えられます。これらのサービスは検索対象の行専用のインデックスを保持し、Laravel はモデルが変更されたときにそのインデックスを [in sync](#keeping-the-index-in-sync) に保ちます。モデル定義と検索クエリは、どのエンジンでも同じままです。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Search is an optional Cargo feature. Enable `search` on `laravel-rust` in your application's `Cargo.toml`: -->
検索は任意の Cargo 機能です。アプリケーションの `Cargo.toml` で `laravel-rust` の `search` を有効にしてください:

```toml
[dependencies]
laravel-rust = { version = "1", features = ["database-postgres", "search"] }
```

<!-- Laravel reads your search settings from environment variables. The defaults work for most applications: -->
Laravel は環境変数から検索設定を読み取ります。デフォルト設定はほとんどのアプリケーションでそのまま使用できます：

<!--
| Variable | Default | What it does |
| --- | --- | --- |
| `SEARCH_ENGINE` | `database` | Selects the search engine: `database`, `meilisearch`, `typesense`, `turbopuffer`, or `discard`. |
| `SEARCH_QUEUE` | `false` | Runs index syncs from a [queued job](#queueing-syncs) instead of during the request. |
| `SEARCH_PREFIX` | No prefix | Prepends text (like `staging_`) to every index name and sync lock key so applications that share a search service or cache don't collide. |
-->
| 変数 | デフォルト値 | 機能 |
| --- | --- | --- |
| `SEARCH_ENGINE` | `database` | 検索エンジンを選択します: `database`、`meilisearch`、`typesense`、`turbopuffer`、または`discard`。 |
| `SEARCH_QUEUE` | `false` | リクエスト中ではなく、[queued job](#queueing-syncs)からインデックスの同期を実行します。 |
| `SEARCH_PREFIX` | プレフィックスなし | すべてのインデックス名と同期ロックキーの先頭にテキスト（`staging_` など）を付加し、検索サービスやキャッシュを共有するアプリケーション同士の衝突を防ぎます。 |

<a name="search-engines"></a>
<!-- ### Search engines -->
### Search engines

<!-- The `database` engine searches PostgreSQL, MySQL, MariaDB, and SQLite directly and needs no extra environment variables. When you want to disable indexing and searching (for example, on a staging server that shares production's database), set `SEARCH_ENGINE=discard`. The `discard` engine stores nothing, finds nothing, and never calls your [embedder](#embedding-your-models). -->
`database` エンジンは PostgreSQL、MySQL、MariaDB、SQLite を直接検索し、追加の環境変数を必要としません。インデックス作成と検索を無効にする場合（たとえば、本番環境のデータベースを共有するステージングサーバーなど）は、`SEARCH_ENGINE=discard` を設定します。`discard` エンジンは何も保存せず、何も検索結果として返さず、[embedder](#embedding-your-models) を呼び出すこともありません。

<!-- To use a dedicated search service, set `SEARCH_ENGINE` along with that service's credentials in your `.env` file. -->
専用の検索サービスを使用するには、`.env` ファイルに、そのサービスの認証情報とともに `SEARCH_ENGINE` を設定します。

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
TYPESENSE_HOST=localhost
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
TURBOPUFFER_API_KEY=your-api-key
TURBOPUFFER_REGION=gcp-us-central1
```

<a name="creating-indexes"></a>
<!-- ### Creating indexes -->
### Creating indexes

<!-- Dedicated search engines track index settings derived from your [field marks](#marking-fields), such as which fields are searchable, filterable, and sortable. Run `search:index` to create missing indexes and push those settings: -->
専用の検索エンジンは、検索、フィルタリング、並べ替えの対象フィールドなど、[field marks](#marking-fields) から決まるインデックス設定を管理します。`search:index` を実行し、存在しないインデックスを作成して設定を反映してください:

```shell
laravel search:index
```

<!-- Whether you need to run `search:index` up front depends on the engine: -->
`search:index` を事前に実行する必要があるかどうかは、エンジンによって異なります:

<!--
- **Meilisearch** requires `search:index` before filtering, sorting, or using embedders, because Meilisearch rejects filters and sorts until those settings are pushed. Laravel waits for the settings update to finish so searches immediately after a deploy use them.
- **Typesense** creates a missing collection automatically on the first write, so you only need `search:index` when adding new marked fields to an existing collection.
- **Turbopuffer** creates the namespace and applies your schema automatically on every write, so you can start writing documents immediately without running `search:index` first (running it pushes schema changes ahead of the next write).
- **`database` and `discard`** keep no separate indexes, so `search:index` and `search:delete-index` report that there is nothing to do.
-->
- **Meilisearch** は設定を反映するまでフィルタリングと並べ替えを拒否するため、フィルタリング、並べ替え、埋め込み処理を使う前に `search:index` を実行する必要があります。Laravel は設定更新の完了を待ち、デプロイ直後の検索でもその設定を使えるようにします。
- **Typesense** は最初の書き込み時に存在しないコレクションを自動作成するため、既存のコレクションに新たに指定したフィールドを追加するときだけ `search:index` が必要です。
- **Turbopuffer** は書き込みのたびにネームスペースを作成し、スキーマを自動適用するため、`search:index` を先に実行せず、すぐにドキュメントを書き込めます(実行すると次の書き込みに先立ってスキーマの変更を反映できます)。
- **`database` と `discard`** は別のインデックスを保持しないため、`search:index` と `search:delete-index` は実行する処理がないと報告します。

<!-- Neither Typesense nor Turbopuffer can change the type of an existing field, so after changing a marked field's Rust type, run `search:delete-index`, `search:index`, and `search:import` to rebuild the index. Running `search:index` again is safe when nothing changed, so you may still include it in your deploy script before `search:import`. -->
Typesense と Turbopuffer はどちらも既存フィールドの型を変更できません。指定したフィールドの Rust の型を変更したら、`search:delete-index`、`search:index`、`search:import` を実行してインデックスを再構築してください。変更がない場合に `search:index` を再実行しても安全なので、デプロイスクリプトの `search:import` より前に含めてもかまいません。

<!-- To create or update a single model's index, pass its struct name or index name (with or without `SEARCH_PREFIX`, so with `staging_`, both `staging_posts` and `posts` match `Post`): -->
1つのモデルのインデックスを作成または更新するには、構造体名かインデックス名を渡してください(`SEARCH_PREFIX` の有無は問いません。接頭辞が `staging_` なら、`staging_posts` と `posts` のどちらも `Post` に一致します):

```shell
laravel search:index Post
```

<!-- Searching an index that doesn't exist yet returns empty results (and `null` for `raw`) rather than failing, so pages keep working before your first import. If searches on a new server find nothing at all, check that `SEARCH_PREFIX` matches the prefix used when creating the indexes. -->
まだ存在しないインデックスを検索すると、エラーになる代わりに空の結果（`raw` には `null`）が返されるため、初回のインポート前でもページは動作し続けます。新しいサーバーで検索しても何も見つからない場合は、`SEARCH_PREFIX` がインデックス作成時に使用したプレフィックスと一致しているか確認してください。

<!-- To delete an index along with all of its documents and settings (after renaming an index with `searchable(index = "..")`, for example), run `search:delete-index` with the model's name or the index's name. `SEARCH_PREFIX` is added automatically unless the name already starts with it: -->
インデックスを、そのすべてのドキュメントと設定とともに削除するには（たとえば、`searchable(index = "..")` でインデックスの名前を変更した後など）、モデル名またはインデックス名を指定して `search:delete-index` を実行します。名前がすでに `SEARCH_PREFIX` で始まっている場合を除き、このプレフィックスは自動的に追加されます:

```shell
laravel search:delete-index Post
laravel search:delete-index old_posts
```

<!-- When the index doesn't exist, the command says there's nothing to delete and still succeeds, on every engine and for any name, so a deploy script that deletes an old index may run again. -->
インデックスが存在しない場合は、どのエンジンでも、どの名前でも、削除対象がないと表示してコマンドは成功します。そのため、古いインデックスを削除するデプロイスクリプトを再実行できます。

<a name="making-models-searchable"></a>
<!-- ## Making models searchable -->
## Making models searchable

<!-- To make a model searchable, add `searchable` to its `#[model(..)]` attribute, mark the fields that searches read with `#[search]`, and implement `Searchable`. Every method on `Searchable` has a default implementation, so an empty block is enough to start: -->
モデルを検索対象にするには、`#[model(..)]` 属性に `searchable` を追加し、検索が読み取るフィールドに `#[search]` を指定して `Searchable` を実装してください。`Searchable` のすべてのメソッドにデフォルト実装があるため、最初は空のブロックで十分です:

```rust
// src/models/post.rs
use laravel::model::model;
use laravel::search::Searchable;

#[model(searchable)]
pub struct Post {
    pub id: i64,
    #[search]
    pub title: String,
    #[search(filterable)]
    pub published: bool,
}

impl Searchable for Post {}
```

<a name="marking-fields"></a>
<!-- ### Marking fields -->
### Marking fields

<!-- A search reads only the fields you mark, so unmarked columns like `stripe_customer_id` stay out of your index. A bare `#[search]` marks a field as searchable text. To rank matches in one text field higher than another (on engines that support field weights), pass `weight`: -->
検索ではマークしたフィールドだけが読み取られるため、`stripe_customer_id` のようなマークされていないカラムはインデックスに含まれません。`#[search]` を単独で指定すると、そのフィールドは検索可能なテキストとしてマークされます。あるテキストフィールドでの一致を別のフィールドでの一致より上位にランク付けするには（フィールドの重み付けをサポートするエンジンで）、`weight` を指定します:

```rust
use laravel::model::model;
use laravel::search::Searchable;

#[model(searchable)]
pub struct Post {
    pub id: i64,
    #[search(weight = 3)]
    pub title: String,
    #[search]
    pub body: String,
}

impl Searchable for Post {}
```

<!-- Filtering and ordering also require marks, because a search can only filter or order on fields that the index tracks. Mark a field `filterable` to make it filterable in search queries, and `sortable` to make it sortable. A single field may carry both: -->
検索ではインデックスが管理するフィールドだけをフィルタリング、並べ替えできるため、それぞれ指定が必要です。検索クエリでフィルタリングするフィールドに `filterable`、並べ替えるフィールドに `sortable` を指定してください。1つのフィールドに両方を指定できます:

```rust
#[search(filterable, sortable)]
pub created_at: Timestamp,
```

<!-- A text field may also be filterable or sortable. Write `text` beside `filterable` or `sortable` when a field should both match search terms and allow filtering, like a category that readers search by typing or pick from a dropdown: -->
テキストフィールドは、フィルタリングや並べ替えの対象にもできます。読者が入力して検索したりドロップダウンから選択したりするカテゴリのように、フィールドを検索語に一致させると同時にフィルタリングも可能にする場合は、`filterable` または `sortable` と並べて `text` を記述します:

```rust
#[search(text, filterable)]
pub category: String,
```

<!-- Each field mark controls how the index treats that field: -->
各フィールドの指定は、インデックスがそのフィールドをどう扱うかを制御します:

<!--
| Mark | Purpose |
| --- | --- |
| `#[search]` or `#[search(text)]` | Marks the field as searchable text. |
| `#[search(weight = 3)]` | Ranks matches in this text field higher than lighter fields on engines that support weights. |
| `#[search(filterable)]` | Makes the field available for search filters. |
| `#[search(sortable)]` | Makes the field available for ordering search results. |
-->
| マーク | 目的 |
| --- | --- |
| `#[search]` または `#[search(text)]` | フィールドを検索可能なテキストとしてマークします。 |
| `#[search(weight = 3)]` | 重み付けをサポートするエンジンでは、このテキストフィールドでの一致を、重みの小さいフィールドでの一致よりも上位にランク付けします。 |
| `#[search(filterable)]` | 検索フィルターでフィールドを使用できるようにします。 |
| `#[search(sortable)]` | 検索結果の並べ替えにこのフィールドを使用できるようにします。 |

<!-- Text marks apply to `String` fields, while `filterable` and `sortable` apply to any scalar column. The model's primary key is always indexed and can be filtered or ordered without a mark. Primary keys can't be marked for text search; if a query might be an ID, look the row up by primary key in your handler instead. -->
テキストの指定は `String` フィールドに適用し、`filterable` と `sortable` は任意のスカラーカラムに適用できます。モデルの主キーは常にインデックスに含まれ、指定なしでフィルタリングや並べ替えができます。主キーはテキスト検索対象に指定できません。クエリが ID の可能性がある場合は、ハンドラーで主キーを使って行を検索してください。

<a name="engine-specific-behavior"></a>
<!-- ### Engine-specific behavior -->
### Engine-specific behavior

<!-- While your model definitions and search queries stay the same across engines, each engine has its own strengths and nuances when matching text, indexing fields, and sorting results. Keep the following details in mind when choosing or switching engines. -->
モデル定義と検索クエリはどのエンジンでも同じですが、テキストの照合、フィールドのインデックス作成、結果の並べ替えには、エンジンごとの強みや細かな違いがあります。エンジンを選択または切り替えるときは、次の点に注意してください。

<a name="database-engine"></a>
<!-- #### Database -->
#### Database

<!-- On the `database` engine, a bare `#[search]` runs a case-insensitive substring `LIKE` match (`%terms%`) and `weight` is ignored. For better performance or stricter matching on database queries, you may use two additional text marks: -->
`database` エンジンでは、オプションなしの `#[search]` は大文字と小文字を区別しない部分文字列の `LIKE` マッチ（`%terms%`）を実行し、`weight` は無視されます。データベースクエリのパフォーマンスを向上させたり、マッチ条件を厳密にしたりするには、テキスト用の追加のマークを 2 つ使用できます:

<!--
- `#[search(prefix)]` runs a prefix `LIKE` match (`terms%`) that can use a standard index, which fits fields such as email addresses or slugs.
- `#[search(full_text)]` runs a word-based full-text search ranked by relevance, which fits long text like bios or article bodies.
-->
- `#[search(prefix)]` は、標準のインデックスを使用できる前方一致の `LIKE` マッチ（`terms%`）を実行します。メールアドレスやスラッグなどのフィールドに適しています。
- `#[search(full_text)]` は、関連度で順位付けされる単語ベースの全文検索を実行します。自己紹介や記事本文などの長いテキストに適しています。

```rust
use laravel::model::model;
use laravel::search::Searchable;

#[model(searchable)]
pub struct User {
    pub id: i64,
    #[search]
    pub name: String,
    #[search(prefix)]
    pub email: String,
    #[search(full_text)]
    pub bio: String,
}

impl Searchable for User {}
```

<!-- Dedicated engines treat `prefix` and `full_text` the same as `#[search]`, because they already handle tokenization, prefix matching, and full-text indexing automatically. -->
専用エンジンはトークン化、前方一致、全文検索のインデックス作成をすでに自動で行うため、`prefix` と `full_text` を `#[search]` と同じように扱います。

<!-- A `full_text` field requires a full-text index on PostgreSQL, MySQL, and MariaDB. Create it in the table's migration with [`table.full_text`](schema.md#creating-indexes): -->
PostgreSQL、MySQL、MariaDB では、`full_text` フィールドに全文検索インデックスが必要です。テーブルのマイグレーションで [`table.full_text`](schema.md#creating-indexes) を使って作成してください:

```rust
table.text("body");
table.full_text(["body"]);
```

<a name="meilisearch-and-typesense"></a>
<!-- #### Meilisearch and Typesense -->
#### Meilisearch and Typesense

<!-- Meilisearch and Typesense match whole words and word prefixes with typo tolerance rather than arbitrary substrings, so `onara` won't match "Editorial Carbonara", while `otw` matches "Taylor Otwell". -->
Meilisearch と Typesense は任意の部分文字列ではなく、タイプミスを許容しながら単語全体と単語の前方部分を照合します。そのため、`onara` は "Editorial Carbonara" に一致しませんが、`otw` は "Taylor Otwell" に一致します。

<!-- On Typesense, primary keys are stored as text, so searches can't sort by the primary key or filter it with `lt`, `le`, `gt`, or `ge` (only `eq`, `ne`, `is_in`, and `is_not_in`). -->
Typesense は主キーをテキストとして保存するため、検索で主キーによる並べ替えや、`lt`、`le`、`gt`、`ge` による主キーのフィルタリングはできません(`eq`、`ne`、`is_in`、`is_not_in` のみ使えます)。

<a name="turbopuffer-engine"></a>
<!-- #### Turbopuffer -->
#### Turbopuffer

<!-- Turbopuffer matches whole words and treats the last word of the search terms as a prefix. Turbopuffer does not support sorting queries that have search terms, so `order_by`, `latest`, and `oldest` fail there unless the search terms are blank. -->
Turbopuffer は単語全体を照合し、検索語の最後の単語を接頭辞として扱います。検索語を含むクエリの並べ替えはサポートしないため、検索語が空でない限り、`order_by`、`latest`、`oldest` は失敗します。

<a name="naming-the-index"></a>
<!-- ### Naming the index -->
### Naming the index

<!-- By default, each searchable model's index is named after its table, with `SEARCH_PREFIX` in front. On the `database` engine, the index is the table itself. If you'd like a different index name (for example, when two models share one table), pass `index` to `searchable`: -->
デフォルトでは、検索可能な各モデルのインデックス名は、そのテーブル名の先頭に `SEARCH_PREFIX` を付けたものになります。`database` エンジンでは、インデックスはテーブルそのものです。別のインデックス名を使用したい場合（たとえば、2 つのモデルが 1 つのテーブルを共有する場合）は、`searchable` に `index` を渡します:

```rust
#[model(searchable(index = "articles"))]
pub struct Post {
    // ...
}
```

<a name="choosing-which-rows-are-searchable"></a>
<!-- ### Choosing which rows are searchable -->
### Choosing which rows are searchable

<!-- By default, every row in the model's table is searchable. When only some rows should appear in search results (published posts and never drafts, for example), implement `indexed` on `Searchable`. It receives the model's query and narrows it. Every search, sync, and import starts from the query it returns: -->
デフォルトでは、モデルのテーブルのすべての行が検索可能です。一部の行だけを検索結果に表示する必要がある場合（たとえば、公開済みの投稿は表示し、下書きは決して表示しない場合）は、`Searchable` に `indexed` を実装します。これはモデルのクエリを受け取り、絞り込みます。すべての検索、同期、インポートは、これが返すクエリを起点にします:

```rust
use laravel::db::Builder;
use laravel::search::Searchable;

impl Searchable for Post {
    fn indexed(query: Builder<Self>) -> Builder<Self> {
        query.filter(Post::published.eq(true))
    }
}
```

<!-- Because `indexed` uses an ordinary model query, it supports any condition, including relationship conditions and eager loading with `with`. For example, a forum might only make threads with at least one reply searchable. A relationship's `exists` condition comes from the `Relation` trait, so import it in the model's file: -->
`indexed` は通常のモデルクエリを使うため、リレーションの条件や `with` による Eager Loading など、あらゆる条件をサポートします。たとえばフォーラムでは、返信が1件以上あるスレッドだけを検索対象にできます。リレーションの `exists` 条件は `Relation` トレイトにあるので、モデルのファイルでインポートしてください:

```rust
use laravel::db::Builder;
use laravel::model::Relation;
use laravel::search::Searchable;

impl Searchable for Post {
    fn indexed(query: Builder<Self>) -> Builder<Self> {
        query.filter(Post::comments.exists())
    }
}
```

<a name="searching"></a>
<!-- ## Searching -->
## Searching

<!-- Adding `searchable` to your model's `#[model(searchable)]` attribute gives the model a `search` method. Pass the search terms to `Post::search` and call `get` to retrieve the matching models, ranked by relevance by default. For example, this handler reads the `q` query parameter using a [`#[laravel::query]`](requests.md#query-string-input) struct and returns the matching posts as JSON: -->
モデルの `#[model(searchable)]` 属性に `searchable` を追加すると、モデルに `search` メソッドが追加されます。`Post::search` に検索語を渡して `get` を呼ぶと、一致するモデルを取得でき、デフォルトでは関連度順に並びます。たとえば次のハンドラーは、[`#[laravel::query]`](requests.md#query-string-input) 構造体を使って `q` クエリパラメータを読み取り、一致する投稿を JSON で返します:

```rust
use laravel::prelude::*;

use crate::models::Post;

#[laravel::query]
pub struct PostSearch {
    #[default]
    q: String,
}

pub async fn index(
    Query(search): Query<PostSearch>,
) -> laravel::Result<Json<Vec<Post>>> {
    let posts = Post::search(&search.q).get().await?;

    Ok(Json(posts))
}
```

<!-- Besides `get`, you may fetch only the best match, cap the number of results, or retrieve only the matching primary keys without loading the models: -->
`get` のほか、最もよく一致する1件だけの取得、結果件数の制限、モデルを読み込まずに一致する主キーだけの取得もできます:

```rust
let post = Post::search("rust").first().await?;

let posts = Post::search("rust").limit(5).get().await?;

let ids = Post::search("rust").keys().await?;
```

<!-- `first` returns `Option<Post>`, which is `None` when no row matches. -->
`first` は `Option<Post>` を返します。一致する行がない場合は `None` になります。

<!-- `Post::search` returns a `laravel::search::Query<Post>`. If several handlers add the same filters to their searches (like a public search page and an admin page that both search only published posts), you may write a function that takes and returns that type: -->
`Post::search` は `laravel::search::Query<Post>` を返します。複数のハンドラーが検索に同じフィルターを追加する場合（公開検索ページと管理ページの両方が公開済みの投稿のみを検索する場合など）は、その型を受け取り、同じ型を返す関数を作成できます:

```rust
use laravel::search::Query;

use crate::models::Post;

fn published(search: Query<Post>) -> Query<Post> {
    search.filter(Post::published.eq(true))
}
```

<a name="filtering-and-ordering"></a>
<!-- ### Filtering and ordering -->
### Filtering and ordering

<!-- A search accepts the same filter conditions as a model query. For example, a blog's search box might restrict results to published posts: -->
検索にはモデルクエリと同じフィルター条件を指定できます。たとえば、ブログの検索ボックスで結果を公開済み投稿だけに絞り込めます:

```rust
let posts = Post::search(terms)
    .filter(Post::published.eq(true))
    .get()
    .await?;
```

<!-- By default, results are ranked by relevance. If your search page lets users override relevance ranking (for example, sorting matching posts newest first or sorting products by price), call `order_by`, `latest`, or `oldest`: -->
デフォルトでは結果は関連度順に並びます。一致する投稿を新しい順に並べたり、商品を価格順に並べたりするなど、ユーザーが検索ページで関連度順以外を選べるようにするには、`order_by`、`latest`、`oldest` を呼び出してください:

```rust
let posts = Post::search(terms)
    .filter(Post::published.eq(true))
    .latest(Post::created_at)
    .get()
    .await?;
```

<!-- Some filters apply only when the reader asks for them, like a category picked from a dropdown beside the search box. Instead of building the search in several steps, pass the optional value to `when_some`. Laravel applies the filter only when the value is `Some`, and passes it the value inside. If `Post` has a `category` field marked `#[search(filterable)]`, a handler might filter on the `category` query parameter only when the request has one: -->
検索ボックスの横にあるドロップダウンで選択するカテゴリのように、閲覧者が指定した場合にのみ適用するフィルターもあります。検索を複数のステップで組み立てる代わりに、オプションの値を `when_some` に渡します。Laravel は値が `Some` の場合にのみフィルターを適用し、その中の値を渡します。`Post` に `#[search(filterable)]` が付いた `category` フィールドがある場合、ハンドラーでは、リクエストに `category` クエリパラメーターが含まれている場合にのみ、そのパラメーターで絞り込むことができます:

```rust
use laravel::prelude::*;

use crate::models::Post;

#[laravel::query]
pub struct PostSearch {
    #[default]
    q: String,
    category: Option<String>,
}

pub async fn index(
    Query(search): Query<PostSearch>,
) -> laravel::Result<Json<Vec<Post>>> {
    let posts = Post::search(&search.q)
        .when_some(search.category, |query, category| {
            query.filter(Post::category.eq(category))
        })
        .get()
        .await?;

    Ok(Json(posts))
}
```

<!-- `when` does the same for a `bool`: `.when(only_published, |search| search.filter(Post::published.eq(true)))`. -->
`when` は `bool` に対して同じことを行います: `.when(only_published, |search| search.filter(Post::published.eq(true)))`。

<!-- Each `filter` compares one field with a value, using `eq`, `ne`, `lt`, `le`, `gt`, or `ge`, or with a list of values, using `is_in` or `is_not_in`. Every match must pass each filter you add. To match any of several values of one field (for example, posts in either of two categories), use `is_in`: -->
各`filter`は、`eq`、`ne`、`lt`、`le`、`gt`、`ge`を使って1つのフィールドを値と比較するか、`is_in`または`is_not_in`を使って値のリストと比較します。一致する結果はすべて、追加した各フィルターの条件を満たす必要があります。1つのフィールドの複数の値のいずれかに一致させるには（たとえば、2つのカテゴリのどちらかに属する投稿）、`is_in`を使います:

```rust
let posts = Post::search(terms)
    .filter(Post::published.eq(true))
    .filter(Post::category.is_in(["go", "rust"]))
    .get()
    .await?;
```

<!-- Filters must target a field marked `filterable` or the model's primary key, and ordering must target a field marked `sortable` or the primary key. -->
フィルターは `filterable` を指定したフィールドかモデルの主キーを、並べ替えは `sortable` を指定したフィールドか主キーを対象にする必要があります。

<!-- Compound conditions (`&`, `|`, `!`) and SQL-only conditions (`like`, relationship `has`, `db::raw!`) aren't supported on search queries. Put SQL-only constraints in [`indexed`](#choosing-which-rows-are-searchable) instead. -->
検索クエリは複合条件(`&`、`|`、`!`)や SQL 専用の条件(`like`、リレーションの `has`、`db::raw!`)をサポートしていません。SQL 専用の制約は [`indexed`](#choosing-which-rows-are-searchable) に指定してください。

<a name="loading-relationships"></a>
<!-- ### Loading relationships -->
### Loading relationships

<!-- When your results need related models, like each post's author, call `with`. It [eager-loads the relationships](model-relationships.md#eager-loading) onto the returned models as a model query's `with` does: -->
結果に各投稿の著者などの関連モデルが必要な場合は、`with`を呼び出します。モデルクエリの`with`と同様に、返されたモデルに対して[eager-loads the relationships](model-relationships.md#eager-loading)を行います:

```rust
let posts = Post::search(terms)
    .with(Post::author)
    .get()
    .await?;
```

<!-- To eager-load a relationship on every search of the model, call `with` inside [`indexed`](#choosing-which-rows-are-searchable). -->
モデルの検索時に常にリレーションを Eager Loading するには、[`indexed`](#choosing-which-rows-are-searchable) の中で `with` を呼び出してください。

<a name="pagination"></a>
<!-- ### Pagination -->
### Pagination

<!-- To paginate search results, call `paginate` or `simple_paginate`. Both return the same [paginators](pagination.md) as a model query, and their page links keep the request's entire query string, so page 2 of `/posts?q=rust` links to `/posts?q=rust&page=2`: -->
検索結果にページネーションを適用するには、`paginate` または `simple_paginate` を呼び出してください。どちらもモデルクエリと同じ [paginators](pagination.md) を返し、ページリンクにはリクエストのクエリ文字列全体を保持します。そのため、`/posts?q=rust` の2ページ目は `/posts?q=rust&page=2` にリンクします:

```rust
use laravel::pagination::Paginator;
use laravel::prelude::*;

use crate::models::Post;

#[laravel::query]
pub struct PostSearch {
    #[default]
    q: String,
}

pub async fn index(
    Query(search): Query<PostSearch>,
) -> laravel::Result<Json<Paginator<Post>>> {
    let posts = Post::search(&search.q)
        .filter(Post::published.eq(true))
        .paginate(15)
        .await?;

    Ok(Json(posts))
}
```

<!-- `paginate` counts every matching row so it can display the total number of pages. If you only need previous and next links, call `simple_paginate` to skip the count. -->
`paginate` は一致するすべての行を数え、総ページ数を表示できるようにします。前後のページへのリンクだけが必要なら、`simple_paginate` を呼び出して件数の集計を省いてください。

<a name="engine-options"></a>
<!-- ### Engine options -->
### Engine options

<!-- Each search service offers settings that Laravel doesn't wrap, such as Meilisearch's `matchingStrategy` or Typesense's `num_typos`. Pass them to `options` as JSON, and Laravel merges them into the outgoing request. The `database` engine sends no request, so a search with `options` or `raw` fails there: -->
各検索サービスには、Meilisearch の `matchingStrategy` や Typesense の `num_typos` など、Laravel がラップしていない設定があります。JSON として `options` に渡すと、Laravel が送信するリクエストにマージします。`database` エンジンはリクエストを送信しないため、`options` または `raw` を使う検索は失敗します:

```rust
use serde_json::json;

let posts = Post::search(terms)
    .options(json!({ "matchingStrategy": "all" }))
    .get()
    .await?;
```

<!-- When you need more of the engine's response than the loaded models (like Meilisearch's highlighted snippets), call `raw` instead of `get`. It returns the engine's full JSON response as a `serde_json::Value`. By default, Laravel asks Meilisearch and Typesense only for each document's primary key, so pass `attributesToRetrieve` on Meilisearch (or `include_fields` on Typesense) when you want additional fields in the raw response: -->
読み込まれたモデル以外のエンジンのレスポンス（Meilisearchのハイライトされたスニペットなど）が必要な場合は、`get`の代わりに`raw`を呼び出します。エンジンの完全なJSONレスポンスを`serde_json::Value`として返します。デフォルトでは、LaravelはMeilisearchとTypesenseに各ドキュメントの主キーのみを要求するため、生のレスポンスに追加のフィールドが必要な場合は、Meilisearchでは`attributesToRetrieve`（Typesenseでは`include_fields`）を渡します:

```rust
use serde_json::json;

let response = Post::search(terms)
    .options(json!({
        "attributesToRetrieve": ["id", "title"],
        "attributesToHighlight": ["title"],
    }))
    .raw()
    .await?;

if let Some(hits) = response["hits"].as_array() {
    for hit in hits {
        let id = hit["id"].as_i64();
        let highlighted = hit["_formatted"]["title"].as_str();
        // ...
    }
}
```

<!-- Any option with the same name as a parameter Laravel sends replaces Laravel's value. For example, passing Meilisearch's `filter` replaces Laravel's generated filters, and passing `limit` overrides Laravel's pagination size. -->
Laravelが送信するパラメータと同じ名前のオプションは、Laravelの値を置き換えます。たとえば、Meilisearchの`filter`を渡すとLaravelが生成したフィルターが置き換えられ、`limit`を渡すとLaravelのページネーションサイズが上書きされます。

<!-- Passing a native filter option is also how you express `OR` conditions across different fields. Because it replaces every filter Laravel builds (including tenant filters like `team_id`), include all required conditions in the expression. For example, on Meilisearch, with `team_id`, `shared`, and `user_id` marked `filterable`: -->
ネイティブのフィルターオプションを渡すことで、異なるフィールドにまたがる`OR`条件も表現できます。これはLaravelが構築するすべてのフィルター（`team_id`などのテナントフィルターを含む）を置き換えるため、必要な条件をすべて式に含めてください。たとえば、Meilisearchで`team_id`、`shared`、`user_id`が`filterable`としてマークされている場合:

```rust
let filter = format!(
    "team_id = {} AND (shared = true OR user_id = {})",
    user.team_id, user.id
);

let posts = Post::search(terms)
    .options(json!({ "filter": filter }))
    .get()
    .await?;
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

<!-- To make a model searchable by meaning, declare its embeddings in `#[model(..)]` with the number of dimensions your embedding model produces, such as 1,536 for OpenAI's `text-embedding-3-small`: -->
モデルを意味で検索できるようにするには、`#[model(..)]` に埋め込みを宣言し、OpenAI の `text-embedding-3-small` なら1,536というように、埋め込みモデルが生成する次元数を指定してください:

```rust
use laravel::model::model;
use laravel::search::Searchable;

#[model(searchable(embedding(dimensions = 1536)))]
pub struct Post {
    pub id: i64,
    #[search(weight = 3)]
    pub title: String,
    #[search(full_text)]
    pub body: String,
}

impl Searchable for Post {}
```

<!-- How Laravel stores those vectors depends on your search engine: -->
Laravel がこれらのベクトルを保存する方法は、検索エンジンによって異なります:

<!--
- **Meilisearch, Typesense, and Turbopuffer** store each model's embedding directly in the search index alongside its other fields, so your database table needs no `embedding` column. After adding `embedding(...)`, run `search:index` (on Meilisearch and Typesense) so the index includes the vector field, then run [`search:import`](#importing-and-flushing) to embed existing rows.
- **`database`** stores each model's embedding in a vector column named `embedding` on the model's table (supported on PostgreSQL with pgvector and MariaDB 11.7+).
-->
- **Meilisearch、Typesense、Turbopuffer** はモデルの埋め込みを他のフィールドと一緒に検索インデックスに直接保存するため、データベーステーブルに `embedding` カラムは不要です。`embedding(...)` を追加したら、Meilisearch と Typesense では `search:index` を実行してインデックスにベクトルフィールドを含め、続いて [`search:import`](#importing-and-flushing) を実行して既存の行を埋め込んでください。
- **`database`** はモデルの埋め込みを、そのテーブルの `embedding` という名前のベクトルカラムに保存します(pgvector を使う PostgreSQL と MariaDB 11.7+ で対応しています)。

<a name="storing-embeddings-in-your-database"></a>
<!-- #### Storing embeddings in your database -->
#### Storing embeddings in your database

<!-- If you're using the `database` engine, add a nullable `embedding` vector column with the same number of dimensions in a migration. Your model struct doesn't need a field for it: -->
`database` エンジンを使う場合は、マイグレーションで同じ次元数の nullable な `embedding` ベクトルカラムを追加してください。モデルの構造体にこのフィールドを追加する必要はありません:

```rust
table.vector("embedding", 1536).nullable();
```

<!-- On PostgreSQL, you may chain `.index()` to add an HNSW vector index for faster semantic searches on large tables. To learn more, check out the [schema builder guide's section on vector columns](schema.md#vector-columns): -->
PostgreSQL では `.index()` をチェーンして HNSW ベクトルインデックスを追加し、大きなテーブルでのセマンティック検索を高速化できます。詳しくは [schema builder guide's section on vector columns](schema.md#vector-columns) を参照してください:

```rust
table.vector("embedding", 1536).nullable().index();
```

<a name="registering-an-embedder"></a>
<!-- #### Registering an embedder -->
#### Registering an embedder

<!-- When the [AI SDK](ai.md#embeddings) (`ai` feature) is enabled, Laravel generates embeddings automatically using your configured `AI_EMBEDDINGS_PROVIDER` and the dimensions declared on your model, with document and query hints and caching handled for you. No extra setup in `src/app.rs` is needed. -->
[AI SDK](ai.md#embeddings)（`ai`機能）が有効な場合、Laravelは設定済みの`AI_EMBEDDINGS_PROVIDER`とモデルで宣言された次元数を使用して埋め込みを自動的に生成し、ドキュメントとクエリのヒントおよびキャッシュも処理します。`src/app.rs`で追加の設定を行う必要はありません。

<!-- If you aren't using the `ai` feature, or you want to override the embedder used by search (for example, to target a different provider or model), register an embedder function with `app.search().embed_with` in `src/app.rs`. Your embedder receives a `Vec<String>` and returns one `laravel::db::Vector` per input text in the same order: -->
`ai`機能を使用していない場合、または検索で使用する埋め込み処理を上書きしたい場合（別のプロバイダやモデルを対象にする場合など）は、`src/app.rs`で`app.search().embed_with`を使って埋め込み関数を登録します。埋め込み関数は`Vec<String>`を受け取り、入力テキストごとに`laravel::db::Vector`を1つずつ、同じ順序で返します。

```rust
// src/app.rs
use laravel::ai;
use laravel::db::Vector;

Application::configure()
    .with_services(|app| {
        app.search().embed_with(|texts: Vec<String>| async move {
            let response = ai::embeddings(texts)
                .provider("openai")
                .dimensions(1536)
                .await?;

            Ok(response.embeddings.into_iter().map(Vector::from).collect())
        });
    })
    // ...
```

<!-- Laravel embeds a model whenever it [syncs](#keeping-the-index-in-sync) (up to 100 rows per call). On the `database` engine, Laravel still embeds models after `create!` and after updates to marked fields, saving the vector to the `embedding` column without triggering another sync. To embed rows that already exist, run [`search:import`](#importing-and-flushing). -->
Laravelはモデルを同期するたびに（[syncs](#keeping-the-index-in-sync)）埋め込みを生成します（1回の呼び出しにつき最大100行）。`database`エンジンでは、Laravelは`create!`の後やマークされたフィールドの更新後にもモデルの埋め込みを生成し、別の同期を発生させずにベクトルを`embedding`カラムに保存します。既存の行の埋め込みを生成するには、[`search:import`](#importing-and-flushing)を実行します。

<a name="customizing-the-embedded-text"></a>
<!-- #### Customizing the embedded text -->
#### Customizing the embedded text

<!-- By default, Laravel embeds all non-empty text fields marked for search (`#[search]`, `prefix`, `full_text`, or `weight`), joined with blank lines. Unmarked columns are never embedded or sent to the index. -->
デフォルトでは、Laravel は検索対象に指定した(`#[search]`、`prefix`、`full_text`、`weight`)空でないすべてのテキストフィールドを空行で結合して埋め込みます。指定のないカラムを埋め込んだり、インデックスに送ったりすることはありません。

<!-- To customize the text that gets embedded (for example, embedding only the title when bodies exceed your model's token limit), implement `embedding_input`. Because Laravel can't tell which columns `embedding_input` reads, returning `Some` syncs on every update unless you also override [`needs_reindex`](#keeping-the-index-in-sync): -->
本文がモデルのトークン上限を超える場合にタイトルだけを埋め込むなど、埋め込み対象のテキストを変更するには `embedding_input` を実装してください。Laravel は `embedding_input` が読むカラムを判別できないため、`Some` を返すと、[`needs_reindex`](#keeping-the-index-in-sync) もオーバーライドしていない限り、更新のたびに同期します:

```rust
use laravel::search::Searchable;

impl Searchable for Post {
    fn embedding_input(&self) -> Option<String> {
        Some(self.title.clone())
    }
}
```

<!-- When the text to embed is blank, Laravel skips calling your embedder and clears the model's stored embedding. -->
埋め込むテキストが空の場合、Laravel は埋め込み関数を呼び出さず、モデルに保存されている埋め込みを消去します。

<a name="searching-by-meaning"></a>
<!-- ### Searching by meaning -->
### Searching by meaning

<!-- Call `semantic` to rank posts by how close their stored embedding is to the embedding of the reader's terms, most similar first. Laravel embeds the terms when the search runs and doesn't match the post's text directly, so "pasta recipes" finds the carbonara post: -->
`semantic` を呼び出すと、保存済みの埋め込みと読者の検索語の埋め込みとの近さに基づいて、最も類似した投稿から順に並べます。Laravel は検索の実行時に検索語を埋め込み、投稿のテキストを直接照合しないため、"pasta recipes" でカルボナーラの投稿を見つけられます:

```rust
let posts = Post::search("pasta recipes")
    .semantic()
    .limit(10)
    .get()
    .await?;
```

<!-- Closeness is measured by cosine similarity, where 1 represents identical meaning and values fall toward 0 for unrelated text. On the `database` engine, a semantic search keeps posts whose similarity is at least `0.4` by default. Meilisearch, Typesense, and Turbopuffer rank every post by similarity, with no cutoff. Pass `min_similarity` to set the cutoff yourself: -->
近さはコサイン類似度で測定します。1は同じ意味を表し、無関係なテキストほど値が0に近づきます。`database` エンジンのセマンティック検索は、デフォルトで類似度が `0.4` 以上の投稿を残します。Meilisearch、Typesense、Turbopuffer は閾値なしですべての投稿を類似度順に並べます。閾値を自分で設定するには、`min_similarity` を渡してください:

```rust
let posts = Post::search(terms)
    .semantic()
    .min_similarity(0.5)
    .paginate(15)
    .await?;
```

<!-- On Meilisearch, `min_similarity` is a threshold on Meilisearch's ranking score rather than on cosine similarity, and a post with an unrelated meaning scores about 0.5 there. Turbopuffer has no similarity cutoff, so `min_similarity` fails there. -->
Meilisearch の `min_similarity` はコサイン類似度ではなく Meilisearch のランキングスコアに対する閾値で、無関係な意味の投稿のスコアは約0.5です。Turbopuffer は類似度の閾値をサポートしないため、`min_similarity` は失敗します。

<!-- Because each embedding model distributes cosine similarity scores differently, you may need to tune `min_similarity` against your own data by testing a few sample queries and raising the threshold where irrelevant results begin. -->
埋め込みモデルによってコサイン類似度スコアの分布が異なるため、いくつかのサンプルクエリを試し、無関係な結果が現れ始める箇所で閾値を上げて、自分のデータに合わせて `min_similarity` を調整する必要があるかもしれません。

<!-- Filters, `with`, `limit`, and pagination work as they do in a text search. Because similarity determines the order, a semantic search with `order_by`, `latest`, or `oldest` fails with an error naming the conflict. A semantic or hybrid search with blank terms also fails, because there is no meaning to compare, so fall back to text search when the search box is empty. -->
フィルター、`with`、`limit`、ページネーションはテキスト検索と同じように動作します。順序は類似度で決まるため、セマンティック検索で `order_by`、`latest`、`oldest` を使うと、競合を示すエラーで失敗します。検索語が空のセマンティック検索やハイブリッド検索も、比較する意味がないため失敗します。検索ボックスが空の場合はテキスト検索に切り替えてください。

<a name="hybrid-search"></a>
<!-- ### Hybrid search -->
### Hybrid search

<!-- A semantic search can miss a post that contains an exact keyword or product code, while a text search misses posts that express the same idea in different words. Calling `hybrid` combines both, merging the text ranking and the semantic ranking so posts that score well in both appear first: -->
セマンティック検索は正確なキーワードや商品コードを含む投稿を見逃す場合があり、テキスト検索は同じ考えを別の言葉で表す投稿を見逃します。`hybrid` を呼び出すと、テキストとセマンティックのランキングを統合し、両方で高い評価を得た投稿を先に表示します:

```rust
let posts = Post::search(terms).hybrid().paginate(15).await?;
```

<!-- Text and semantic rankings carry equal weight by default (`1.0` and `1.0`). To emphasize one over the other, call `weights` with the text weight followed by the semantic weight. The numbers are relative: passing `1.0` and `2.0` gives semantic meaning twice as much influence as text matching, which works well in a help center where readers rarely guess your exact terminology: -->
テキストとセマンティックのランキングは、デフォルトで同じ重みを持ちます(`1.0` と `1.0`)。どちらかを重視するには、テキストの重み、セマンティックの重みの順に指定して `weights` を呼び出してください。数値は相対的で、`1.0` と `2.0` を渡すと、意味の影響がテキストの一致の2倍になります。読者が正確な用語を推測しにくいヘルプセンターに適しています:

```rust
let posts = Post::search(terms)
    .hybrid()
    .weights(1.0, 2.0)
    .paginate(15)
    .await?;
```

<!-- `min_similarity` sets the minimum similarity for the semantic half of a hybrid search, so a post that matches neither the reader's words nor their meaning never appears. -->
`min_similarity` はハイブリッド検索のセマンティック側の最小類似度を設定するため、読者の単語にも意味にも一致しない投稿は表示されません。

<!-- Each engine merges the two rankings its own way, so the same search may order posts differently on each. -->
2つのランキングの統合方法はエンジンごとに異なるため、同じ検索でも投稿の順序が変わる場合があります。

<a name="letting-the-engine-embed"></a>
<!-- ### Letting the engine embed -->
### Letting the engine embed

<!-- If you prefer not to call an embedding provider from your application, Meilisearch, Typesense, and Turbopuffer can generate embeddings for your documents and search terms themselves. Your model only needs the standard `#[model(searchable)]` attribute and text marks, with no `embedding(...)` declaration and no `embed_with` callback: -->
アプリケーションから埋め込みプロバイダを呼び出したくない場合は、Meilisearch、Typesense、Turbopuffer にドキュメントと検索語の埋め込みを生成させることもできます。モデルには通常の `#[model(searchable)]` 属性とテキストの指定だけが必要で、`embedding(...)` 宣言や `embed_with` コールバックは不要です:

```rust
use laravel::model::model;
use laravel::search::Searchable;

#[model(searchable)]
pub struct Post {
    pub id: i64,
    #[search(weight = 3)]
    pub title: String,
    #[search]
    pub body: String,
}

impl Searchable for Post {}
```

<!-- Once you configure the embedding environment variable for your chosen engine using one of the examples below, `semantic()` and `hybrid()` will work automatically. -->
以下のいずれかの例を使って選択したエンジンの埋め込み環境変数を設定すると、`semantic()` と `hybrid()` が自動的に機能します。

<a name="typesense-embeddings"></a>
<!-- #### Typesense -->
#### Typesense

<!-- Set `TYPESENSE_EMBEDDING_MODEL` to a model Typesense supports (like its built-in `ts/all-MiniLM-L12-v2`), then run `laravel search:index`. The command adds an `embedding` field that Typesense computes from your model's text fields: -->
`TYPESENSE_EMBEDDING_MODEL`をTypesenseがサポートするモデル（組み込みの`ts/all-MiniLM-L12-v2`など）に設定し、`laravel search:index`を実行します。このコマンドは、Typesenseがモデルのテキストフィールドから計算する`embedding`フィールドを追加します:

```ini
TYPESENSE_EMBEDDING_MODEL=ts/all-MiniLM-L12-v2
```

<!-- An OpenAI model also requires `TYPESENSE_EMBEDDING_API_KEY`, which Typesense uses to embed your documents and search terms: -->
OpenAIモデルには`TYPESENSE_EMBEDDING_API_KEY`も必要です。Typesenseはこれを使用してドキュメントと検索語句の埋め込みを生成します。

```ini
TYPESENSE_EMBEDDING_MODEL=openai/text-embedding-3-small
TYPESENSE_EMBEDDING_API_KEY=sk-...
```

<!-- After changing `TYPESENSE_EMBEDDING_API_KEY`, rebuild the collection with `search:delete-index`, `search:index`, and `search:import`, which embeds every document again. -->
`TYPESENSE_EMBEDDING_API_KEY`を変更した後は、`search:delete-index`、`search:index`、`search:import`を使ってコレクションを再構築します。これにより、すべてのドキュメントの埋め込みが再生成されます。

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

<!-- Set `MEILISEARCH_EMBEDDING_SOURCE` to `huggingFace` for a model that Meilisearch runs itself, or to `openAi`, and name the model in `MEILISEARCH_EMBEDDING_MODEL`. An OpenAI model also requires `MEILISEARCH_EMBEDDING_API_KEY`: -->
Meilisearch 自身が実行するモデルなら `MEILISEARCH_EMBEDDING_SOURCE` を `huggingFace` に、OpenAI を使うなら `openAi` に設定し、`MEILISEARCH_EMBEDDING_MODEL` にモデル名を指定してください。OpenAI モデルには `MEILISEARCH_EMBEDDING_API_KEY` も必要です:

```ini
MEILISEARCH_EMBEDDING_SOURCE=huggingFace
MEILISEARCH_EMBEDDING_MODEL=BAAI/bge-small-en-v1.5
```

```ini
MEILISEARCH_EMBEDDING_SOURCE=openAi
MEILISEARCH_EMBEDDING_MODEL=text-embedding-3-small
MEILISEARCH_EMBEDDING_API_KEY=sk-...
```

<!-- Because Meilisearch stores embedder configuration in each index's settings, run `laravel search:index` (even on a new application with no data yet) to register the embedder on your searchable indexes. Meilisearch embeds the first 400 bytes of each model's marked text fields, joined with blank lines. -->
Meilisearch は各インデックスの設定に埋め込み処理の構成を保存するため、まだデータがない新しいアプリケーションでも `laravel search:index` を実行し、検索可能なインデックスに埋め込み処理を登録してください。Meilisearch は、各モデルで指定したテキストフィールドを空行で結合した内容の先頭400バイトを埋め込みます。

<!-- If you later change the source, model, or marked text fields (or unset `MEILISEARCH_EMBEDDING_SOURCE`), run `laravel search:index` again to update or remove the embedder. -->
後でソース、モデル、またはマークされたテキストフィールドを変更した場合（あるいは`MEILISEARCH_EMBEDDING_SOURCE`の設定を解除した場合）は、`laravel search:index`を再度実行してエンベダーを更新または削除してください。

<!-- If you'd rather configure an embedder in each index's settings yourself (for example, one with a custom `documentTemplate`, as [Meilisearch's AI-powered search guide](https://www.meilisearch.com/docs/capabilities/hybrid_search/getting_started) describes), set `MEILISEARCH_EMBEDDER` to its name instead. Laravel then searches with that embedder without modifying its settings: -->
各インデックスの設定でエンベダーを自分で構成したい場合（たとえば、[Meilisearch's AI-powered search guide](https://www.meilisearch.com/docs/capabilities/hybrid_search/getting_started)で説明されているように、カスタムの`documentTemplate`を持つエンベダー）は、代わりに`MEILISEARCH_EMBEDDER`をその名前に設定します。するとLaravelは、その設定を変更せずにそのエンベダーで検索します:

```ini
MEILISEARCH_EMBEDDER=posts
```

<a name="keeping-the-index-in-sync"></a>
<!-- ## Keeping the index in sync -->
## Keeping the index in sync

<!-- Whenever your application calls `create!`, `update!`, `delete`, or `destroy` on a searchable model, Laravel syncs the row after the write's [database transaction](database.md#transactions) commits. If a transaction rolls back, nothing syncs. -->
アプリケーションが検索可能なモデルに対して `create!`、`update!`、`delete`、`destroy` を呼び出すと、Laravel は書き込みの [database transaction](database.md#transactions) がコミットされた後で行を同期します。トランザクションがロールバックされた場合は何も同期しません。

<!-- Typesense and Turbopuffer reflect a synced write as soon as it returns. Meilisearch applies writes asynchronously in the background, so a new or updated post may take a moment to appear in search results after the write completes. -->
Typesense と Turbopuffer は、同期された書き込みが返るとすぐにその内容を反映します。Meilisearch はバックグラウンドで非同期に書き込みを適用するため、新規または更新された投稿が検索結果に表示されるまで、書き込み完了後に少し時間がかかることがあります。

<!-- Each sync re-reads the row through [`indexed`](#choosing-which-rows-are-searchable). If `indexed` still returns the row, Laravel sends its marked fields to the index. If it doesn't (for example, when a post is unpublished or deleted), Laravel removes the row from the index. -->
各同期では、[`indexed`](#choosing-which-rows-are-searchable) を通じて行を再読み込みします。`indexed` が引き続きその行を返す場合、Laravel はマークされたフィールドをインデックスに送信します。返さない場合（たとえば、投稿が非公開になった場合や削除された場合）、Laravel はその行をインデックスから削除します。

<!-- An update syncs only when it changes a marked field or the primary key, so updating an unmarked column like a view count skips syncing. A model that defines `indexed` or `embedding_input` syncs on every update because Laravel can't tell which columns those methods inspect. To control which column changes trigger a sync instead, override `needs_reindex`: -->
更新時の同期は、マークされたフィールドまたは主キーが変更された場合にのみ行われるため、閲覧数などのマークされていないカラムを更新しても同期は行われません。`indexed` または `embedding_input` を定義するモデルは、これらのメソッドがどのカラムを調べるかを Laravel が判断できないため、更新のたびに同期されます。代わりに、どのカラムの変更で同期を実行するかを制御するには、`needs_reindex` をオーバーライドします。

```rust
use laravel::model::Changes;
use laravel::search::Searchable;

impl Searchable for Post {
    fn needs_reindex(&self, changes: &Changes<Self>) -> bool {
        changes.has(Post::title) || changes.has(Post::author_id)
    }
}
```

<!-- If the search engine fails during a sync (for example, when the search service is unreachable), the database write still succeeds because the row is already saved. Instead of failing the write, Laravel [reports](errors.md#reporting-errors) the sync error with the model name and key, and `create!`, `update!`, `delete`, or the surrounding transaction returns as usual. For automatic retries during brief outages, enable [queued syncs](#queueing-syncs). Once the service recovers, pass the affected rows to `search::sync` or run `search:import` to resync the table. Because you call `search::sync` directly, it returns sync errors to the caller. -->
同期中に検索エンジンで障害が発生しても（たとえば、検索サービスに接続できない場合）、行はすでに保存されているため、データベースへの書き込みは成功します。Laravel は書き込みを失敗させる代わりに、モデル名とキーを含めて同期エラーを [reports](errors.md#reporting-errors) し、`create!`、`update!`、`delete`、またはそれらを囲むトランザクションは通常どおり返ります。短時間の障害時に自動で再試行するには、[queued syncs](#queueing-syncs) を有効にします。サービスが復旧したら、影響を受けた行を `search::sync` に渡すか、`search:import` を実行してテーブルを再同期します。`search::sync` は直接呼び出すため、同期エラーを呼び出し元に返します。

<!-- The `database` engine queries the table directly and has no separate index to sync, except for the embeddings of a model that [declares them](#embedding-your-models). -->
`database` エンジンはテーブルを直接クエリし、埋め込みを宣言した([declares them](#embedding-your-models))モデルの埋め込みを除き、同期する別のインデックスを持ちません。

<a name="queueing-syncs"></a>
<!-- ### Queueing syncs -->
### Queueing syncs

<!-- By default, Laravel syncs the index before the model write returns. In production, set `SEARCH_QUEUE=true` so syncs run on your [queue](queues.md) and a slow search service never delays web requests: -->
デフォルトでは、Laravel はモデルへの書き込みから戻る前にインデックスを同期します。本番環境では `SEARCH_QUEUE=true` を設定して [queue](queues.md) で同期を実行し、遅い検索サービスが Web リクエストを遅延させないようにしてください:

```ini
SEARCH_QUEUE=true
```

<!-- When an editor saves a post several times in a minute, the index only needs the final version. Laravel [debounces](queues.md#debounced-jobs) single-row syncs so the job waits 5 seconds for further edits (up to 1 minute maximum) before running. If the search service is temporarily unavailable, queued syncs retry up to 10 times with a 1, 5, and 30 second backoff before moving to the failed jobs table with an error naming the model and keys (for example, ``syncing `Post` 42: ...``). -->
編集者が1分間に投稿を何度も保存した場合、インデックスに必要なのは最終バージョンだけです。Laravel は単一行の同期を [debounces](queues.md#debounced-jobs) し、ジョブが実行前に追加の編集を 5 秒間（最大 1 分間）待つようにします。検索サービスが一時的に利用できない場合、キューに入れられた同期は 1 秒、5 秒、30 秒のバックオフで最大 10 回再試行した後、モデルとキーを示すエラー（たとえば、``syncing `Post` 42: ...``）とともに失敗したジョブのテーブルに移動します。

<!-- Each single-row sync also acquires a lock on that row in your default [cache](cache.md) store so an older, slower sync can't overwrite a newer one. If a queued sync finds the row locked, it releases back onto the queue for a second, which counts as one of its 10 tries. Because both debouncing and row locks live in your cache, use a shared cache store such as `database` or `redis` in production. -->
各単一行の同期は、デフォルトの [cache](cache.md) ストアでその行のロックも取得するため、古くて遅い同期が新しい同期を上書きすることはありません。キューに入れられた同期が行のロックを検出すると、1秒間キューに戻され、これは 10 回の試行のうちの1回として数えられます。デバウンスと行ロックはどちらもキャッシュに保持されるため、本番環境では `database` や `redis` などの共有キャッシュストアを使用してください。

<!-- To adjust the debounce windows, create a `src/config/search.rs` [configuration file](configuration.md#config-files) and register it in `src/config/mod.rs`: -->
デバウンスの待機時間を調整するには、`src/config/search.rs` の [configuration file](configuration.md#config-files) を作成し、`src/config/mod.rs` に登録してください:

```rust
// src/config/search.rs
use laravel::config::search::Search;
use laravel::config::{self, Env};
use laravel::time::ToSpan;

#[config::section]
fn search(env: &Env) -> Search {
    Search {
        debounce_for: 10.seconds().into(),
        max_wait: 2.minutes().into(),
        ..Search::from_env(env)
    }
}
```

<a name="writes-that-skip-model-events"></a>
<!-- ### Writes that skip model events -->
### Writes that skip model events

<!-- Bulk query operations such as `Post::query().filter(..).update()`, `insert`, and `upsert` don't dispatch [model events](models.md#events), so Laravel doesn't sync them automatically. After running a bulk write, pass the same query to `search::sync`: -->
`Post::query().filter(..).update()`、`insert`、`upsert` などの一括クエリ操作は [model events](models.md#events) を発行しないため、Laravel は自動的に同期しません。一括書き込みの実行後、同じクエリを `search::sync` に渡してください:

```rust
use laravel::search;

Post::query()
    .filter(Post::author_id.eq(author.id))
    .update()
    .published(false)
    .await?;

search::sync(Post::query().filter(Post::author_id.eq(author.id))).await?;
```

<!-- `search::sync` accepts a model query, a single model (`&post`), or a list of models. It extracts their primary keys, re-queries the database through [`indexed`](#choosing-which-rows-are-searchable) in chunks of 500, upserts the rows that still match, and removes any keys that no longer exist or no longer match `indexed`. When `SEARCH_QUEUE=true`, it dispatches one queued job per 500 rows without debouncing. -->
`search::sync` は、モデルクエリ、単一のモデル（`&post`）、またはモデルのリストを受け取ります。それらの主キーを抽出し、[`indexed`](#choosing-which-rows-are-searchable) を通じて 500 件ずつデータベースに再クエリを実行し、引き続き一致する行をアップサートし、存在しなくなったキーや `indexed` に一致しなくなったキーを削除します。`SEARCH_QUEUE=true` の場合、デバウンスせずに 500 行ごとに1つのジョブをキューにディスパッチします。

<!-- When you already have the IDs of records to remove, `Post::destroy(ids).await?` deletes them and syncs the index automatically. For a query-based bulk delete, `search::sync` can't see rows that were already deleted, so load the posts first, run the delete, and pass them to `search::sync` to remove them from the index: -->
削除するレコードの ID がすでにある場合、`Post::destroy(ids).await?` はそれらを削除し、インデックスを自動的に同期します。クエリに基づく一括削除では、`search::sync` はすでに削除された行を参照できないため、まず投稿を読み込み、削除を実行してから、それらを `search::sync` に渡してインデックスから削除します。

```rust
use laravel::search;

let posts = Post::query().filter(Post::author_id.eq(author.id));
let deleted = posts.get().await?;

posts.delete().await?;

search::sync(&deleted).await?;
```

<a name="pausing-syncing"></a>
<!-- ### Pausing syncing -->
### Pausing syncing

<!-- When you need to write many rows without syncing each one individually (like inside a seeder that imports the whole table afterward), wrap the writes in `search::without_syncing`: -->
各行を個別に同期せずに多数の行を書き込む必要がある場合（後からテーブル全体をインポートするシーダー内など）は、書き込み処理を `search::without_syncing` で囲みます。

```rust
use laravel::search;

search::without_syncing(async || {
    // Create the posts...
    Ok(())
})
.await?;
```

<!-- Other model event listeners continue to run inside `without_syncing`. Calling `search::sync` explicitly inside the closure still syncs the rows you pass to it. Writes performed inside a [database transaction](database.md#transactions) do not sync even after the transaction commits, whether `without_syncing` wraps the transaction or runs inside it. -->
他のモデルイベントリスナは `without_syncing` の中でも実行されます。クロージャ内で `search::sync` を明示的に呼ぶと、渡した行は同期されます。`without_syncing` がトランザクションを囲む場合でも、その中で実行される場合でも、[database transaction](database.md#transactions) 内で行った書き込みは、トランザクションのコミット後も同期されません。

<!-- After a seeder that pauses syncing, or one that inserts rows with a bulk `insert`, run `search:import` so the index holds the new posts: -->
同期を一時停止するシーダや、一括 `insert` で行を追加するシーダを実行した後は、`search:import` を実行して新しい投稿をインデックスに反映してください:

```shell
laravel db:seed
laravel search:import Post
```

<a name="importing-and-flushing"></a>
<!-- ### Importing and flushing -->
### Importing and flushing

<!-- When you make an existing model searchable or change its marks, run `search:import` to upsert every row returned by `indexed` in chunks of 500, updating existing documents in place. When `SEARCH_QUEUE=true`, Laravel queues one job per 500 rows instead. Pass the model's struct name or index name (with or without `SEARCH_PREFIX`): -->
既存モデルを検索可能にしたり、フィールドの指定を変更したりしたら、`search:import` を実行してください。`indexed` が返すすべての行を500件ずつ upsert し、既存のドキュメントをその場で更新します。`SEARCH_QUEUE=true` の場合は、500行ごとに1つのジョブをキューに登録します。モデルの構造体名またはインデックス名を渡してください(`SEARCH_PREFIX` の有無は問いません):

```shell
laravel search:import Post
```

<!-- To clear the index before importing (for example, to remove stale documents that no longer match `indexed`), pass `--fresh`. To remove every document from a model's index without re-importing, run `search:flush`: -->
インポート前にインデックスを空にするには(たとえば `indexed` に一致しなくなった古いドキュメントを削除するには)、`--fresh` を渡してください。再インポートせずモデルのインデックスからすべてのドキュメントを削除するには、`search:flush` を実行してください:

```shell
laravel search:import Post --fresh
laravel search:flush Post
```

<!-- For a model that [declares embeddings](#embedding-your-models), `search:import` also regenerates embeddings for every row (including on the `database` engine, where it populates the `embedding` column). Run it after switching embedding models or changing the text a model embeds. Because Laravel calls your embedding provider in batches of 100 rows, importing a large table may take a while. -->
埋め込みを宣言する([declares embeddings](#embedding-your-models))モデルでは、`search:import` はすべての行の埋め込みも再生成します(`database` エンジンでも `embedding` カラムを埋めます)。埋め込みモデルの切り替え後や、モデルが埋め込むテキストの変更後に実行してください。Laravel は100行単位で埋め込みプロバイダを呼び出すため、大きなテーブルのインポートには時間がかかる場合があります。

<a name="custom-engines"></a>
<!-- ## Custom engines -->
## Custom engines

<!-- If you want to use a search service that Laravel doesn't ship with, such as Algolia, implement `search::Engine` for your own type. An engine stores the documents Laravel sends and answers searches with the keys of matching rows. Laravel validates filters and orders against your marks before calling the engine, then loads the models for the returned keys: -->
Algolia など Laravel が標準で提供しない検索サービスを使うには、独自の型に `search::Engine` を実装してください。エンジンは Laravel が送信するドキュメントを保存し、検索に一致する行のキーを返します。Laravel はエンジンを呼び出す前に、指定したフィールドに基づいてフィルターと並べ替えを検証し、返されたキーのモデルを読み込みます:

```rust
use laravel::search::{Document, Engine, Hits, Index, Search};
use serde_json::Value;

pub struct Algolia {
    pub app_id: String,
}

impl Engine for Algolia {
    async fn upsert(
        &self,
        index: &Index,
        documents: &[Document],
    ) -> laravel::Result<()> {
        // Send the documents to Algolia...
        todo!()
    }

    async fn delete(&self, index: &Index, keys: &[Value]) -> laravel::Result<()> {
        // Remove the documents with these keys...
        todo!()
    }

    async fn search(&self, index: &Index, search: &Search) -> laravel::Result<Hits> {
        // Search Algolia and return the keys it finds...
        todo!()
    }

    async fn flush(&self, index: &Index) -> laravel::Result<()> {
        // Remove every document...
        todo!()
    }

    async fn sync_index(&self, index: &Index) -> laravel::Result<()> {
        // Create the index when it's missing, and send its settings...
        todo!()
    }

    async fn delete_index(&self, name: &str) -> laravel::Result<bool> {
        // Delete the index, returning whether it existed...
        todo!()
    }
}
```

<!-- Next, select the engine in `src/config/search.rs` using `EngineConfig::custom` and attach your settings struct: -->
次に、`src/config/search.rs` で `EngineConfig::custom` を使ってエンジンを選び、設定の構造体を関連付けてください:

```rust
// src/config/search.rs
use laravel::config::search::{EngineConfig, Search};
use laravel::config::{self, Env};

#[derive(Debug)]
pub struct AlgoliaSettings {
    pub app_id: String,
}

#[config::section]
fn search(env: &Env) -> Search {
    let settings = AlgoliaSettings {
        app_id: env.get("ALGOLIA_APP_ID").unwrap_or_default(),
    };

    Search {
        engine: EngineConfig::custom("algolia").settings(settings).into(),
        ..Search::from_env(env)
    }
}
```

<!-- Finally, register the engine factory under the same name in `src/app.rs`. Laravel invokes the factory on the first search or sync and passes your settings through `definition.settings`: -->
最後に、`src/app.rs` で同じ名前のエンジンファクトリを登録してください。Laravel は最初の検索または同期でファクトリを呼び出し、`definition.settings` で設定を渡します:

```rust
// src/app.rs
Application::configure()
    .with_services(|app| {
        app.search().extend("algolia", async |_app, definition| {
            let settings = definition.settings::<AlgoliaSettings>()?;

            Ok(Algolia {
                app_id: settings.app_id.clone(),
            })
        });
    })
```

<!-- A package may register a custom engine inside its [service provider's](packages.md#service-providers) `register` method instead. If `SEARCH_ENGINE` names an engine that no code registered, the application fails to start with an error naming it. -->
パッケージでは、代わりに [service provider's](packages.md#service-providers) の `register` メソッド内でカスタムエンジンを登録できます。`SEARCH_ENGINE` がどのコードでも登録されていないエンジンを指定している場合は、その名前を示すエラーでアプリケーションの起動が失敗します。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Most tests of searchable models should run on the `database` engine. New applications pin `SEARCH_ENGINE=database` in `src/testing.rs`, so your tests use it even when your `.env` selects Meilisearch for development. The `database` engine searches your test database directly, so a test that creates a post and searches for it needs no search service and no setup beyond your usual [test database](testing.md#refreshing-the-database): -->
検索可能なモデルのほとんどのテストは、`database` エンジンで実行するのがよいでしょう。新しいアプリケーションは `src/testing.rs` で `SEARCH_ENGINE=database` に固定するため、開発用の `.env` で Meilisearch を選んでいてもテストではこのエンジンを使います。`database` エンジンはテストデータベースを直接検索するので、投稿を作成して検索するテストには、検索サービスも、通常の [test database](testing.md#refreshing-the-database) 以外の設定も不要です:

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_search_page_finds_published_posts(
    app: Application,
) -> laravel::Result<()> {
    create!(Post { title: "Rust tips", published: true }).await?;
    create!(Post { title: "Rust drafts", published: false }).await?;

    app.get("/posts?q=rust")
        .await
        .assert_ok()
        .assert_json(json!({ "data": [{ "title": "Rust tips" }] }));

    Ok(())
}
```

<!-- A model that [declares its embeddings](#embedding-your-models) calls your embedder each time it syncs, even on the `database` engine, so these tests would call your embedding provider. When a test doesn't care about search (for example, a test of a post's edit form), run it on the `discard` engine instead. The `discard` engine indexes nothing, finds nothing, and never calls your embedder. To use it for every test, change the `SEARCH_ENGINE` override in `src/testing.rs`: -->
[declares its embeddings](#embedding-your-models) するモデルは、`database` エンジンでも同期のたびに埋め込み器を呼び出すため、これらのテストでは埋め込みプロバイダーが呼び出されます。検索に関係しないテスト（投稿の編集フォームのテストなど）は、代わりに `discard` エンジンで実行してください。`discard` エンジンは何もインデックスに登録せず、何も検索結果として返さず、埋め込み器を呼び出すこともありません。すべてのテストでこのエンジンを使用するには、`src/testing.rs` の `SEARCH_ENGINE` のオーバーライドを変更します。

```rust
// src/testing.rs
.with_envs([
    // ...
    ("SEARCH_ENGINE", "discard"),
])
```

<a name="testing-against-a-dedicated-engine"></a>
<!-- #### Testing against a dedicated engine -->
#### Testing against a dedicated engine

<!-- Engine-specific behavior (like Typesense's typo tolerance) only shows up against the real service. Keep those tests in a separate file like `tests/search_engines.rs` and mark them `#[ignore]`. Override `SEARCH_ENGINE` with `with_envs` and set a dedicated `SEARCH_PREFIX` (`test_blog_`, for example) so deleting the test index never touches your development indexes: -->
エンジン固有の動作（Typesenseのタイプミス許容など）は、実際のサービスに対して実行した場合にのみ現れます。これらのテストは `tests/search_engines.rs` のような別のファイルにまとめ、`#[ignore]` を付けてください。`SEARCH_ENGINE` を `with_envs` でオーバーライドし、専用の `SEARCH_PREFIX`（たとえば `test_blog_`）を設定して、テスト用インデックスを削除しても開発用インデックスに一切影響しないようにします。

```rust
// tests/search_engines.rs
use laravel::model::create;
use laravel::testing::prelude::*;

fn app_on_typesense() -> Application {
    app::testing::configure()
        .with_envs([
            ("SEARCH_ENGINE", "typesense"),
            ("SEARCH_PREFIX", "test_blog_"),
        ])
        .create()
}

#[laravel::test(app = app_on_typesense)]
#[ignore = "needs Typesense"]
async fn typesense_tolerates_typos(app: Application) -> laravel::Result<()> {
    app.command("search:index Post").await.assert_successful();
    let post = create!(Post { title: "Carbonara at home" }).await?;

    let found = Post::search("carbonra").keys().await;
    app.command("search:delete-index Post").await.assert_successful();

    assert_eq!(found?, [post.id]);

    Ok(())
}
```

<!-- To run only this group, pass `--ignored`, and add `--test search_engines` to run only the tests in that file: -->
このグループだけを実行するには `--ignored` を渡し、そのファイル内のテストだけを実行するには `--test search_engines` を追加してください:

```shell
cargo test -- --ignored

cargo test --test search_engines -- --ignored
```

<!--
> [!NOTE]
> On MySQL and MariaDB, a full-text search can't see rows written inside an uncommitted transaction. Because tests using [`refresh_database`](testing.md#refreshing-the-database) roll back without committing, a test on MySQL or MariaDB doesn't find `full_text` matches. Test them on PostgreSQL.
-->
> [!NOTE]
> MySQLとMariaDBでは、全文検索で未コミットのトランザクション内に書き込まれた行を参照できません。[`refresh_database`](testing.md#refreshing-the-database) を使用するテストはコミットせずにロールバックするため、MySQLまたはMariaDBでのテストでは `full_text` に一致するものが見つかりません。これらはPostgreSQLでテストしてください。
