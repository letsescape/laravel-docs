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
## Introduction

Laravel can add full-text and semantic search to your [models](models.md). For example, a blog might let readers search posts by title and body while showing only published entries. You mark the fields a search should read on your model, and `Post::search("rust")` returns the matching posts, ready to filter, order, and paginate like any model query:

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

A handler then passes the reader's search terms to `Post::search` to retrieve the matching posts:

```rust
let posts = Post::search(terms)
    .filter(Post::published.eq(true))
    .limit(15)
    .get()
    .await?;
```

By default, Laravel uses the `database` engine, which runs each search directly against the model's table using `LIKE` conditions and your database's full-text indexes. Because it requires no extra service and no separate copy of your data, it's a great place to get started.

When your application outgrows database search (for example, when readers expect typo tolerance or a table holds millions of rows), you may switch to [Meilisearch](#meilisearch), [Typesense](#typesense), or [Turbopuffer](#turbopuffer) by changing your environment variables. These services keep a dedicated index of your searchable rows, and Laravel keeps that index [in sync](#keeping-the-index-in-sync) when your models change. Your model definitions and search queries stay the same across engines.

<a name="configuration"></a>
## Configuration

Search is an optional Cargo feature. Enable `search` on `laravel-rust` in your application's `Cargo.toml`:

```toml
[dependencies]
laravel-rust = { version = "1", features = ["database-postgres", "search"] }
```

Laravel reads your search settings from environment variables. The defaults work for most applications:

| Variable | Default | What it does |
| --- | --- | --- |
| `SEARCH_ENGINE` | `database` | Selects the search engine: `database`, `meilisearch`, `typesense`, `turbopuffer`, or `discard`. |
| `SEARCH_QUEUE` | `false` | Runs index syncs from a [queued job](#queueing-syncs) instead of during the request. |
| `SEARCH_PREFIX` | No prefix | Prepends text (like `staging_`) to every index name and sync lock key so applications that share a search service or cache don't collide. |

<a name="search-engines"></a>
### Search engines

The `database` engine searches PostgreSQL, MySQL, MariaDB, and SQLite directly and needs no extra environment variables. When you want to disable indexing and searching (for example, on a staging server that shares production's database), set `SEARCH_ENGINE=discard`. The `discard` engine stores nothing, finds nothing, and never calls your [embedder](#embedding-your-models).

To use a dedicated search service, set `SEARCH_ENGINE` along with that service's credentials in your `.env` file.

<a name="meilisearch"></a>
#### Meilisearch

[Meilisearch](https://www.meilisearch.com) is an open-source search engine that you may self-host or run on Meilisearch Cloud. Set `SEARCH_ENGINE`, your server URL, and your master or API key:

```ini
SEARCH_ENGINE=meilisearch
MEILISEARCH_HOST=http://127.0.0.1:7700
MEILISEARCH_KEY=masterKey
```

`MEILISEARCH_HOST` defaults to `http://localhost:7700`. You may leave `MEILISEARCH_KEY` unset for a local server started without a master key.

<a name="typesense"></a>
#### Typesense

[Typesense](https://typesense.org) is an open-source search engine that you may self-host or run on Typesense Cloud. Set `SEARCH_ENGINE` along with your server's host, port, protocol, and API key:

```ini
SEARCH_ENGINE=typesense
TYPESENSE_HOST=localhost
TYPESENSE_PORT=8108
TYPESENSE_PROTOCOL=http
TYPESENSE_API_KEY=xyz
```

`TYPESENSE_HOST` defaults to `localhost`, `TYPESENSE_PORT` defaults to `8108`, and `TYPESENSE_PROTOCOL` defaults to `http`.

<a name="turbopuffer"></a>
#### Turbopuffer

[Turbopuffer](https://turbopuffer.com) is a hosted search engine built on object storage. Set `SEARCH_ENGINE`, your API key, and your region if it differs from the default `gcp-us-central1`:

```ini
SEARCH_ENGINE=turbopuffer
TURBOPUFFER_API_KEY=your-api-key
TURBOPUFFER_REGION=gcp-us-central1
```

<a name="creating-indexes"></a>
### Creating indexes

Dedicated search engines track index settings derived from your [field marks](#marking-fields), such as which fields are searchable, filterable, and sortable. Run `search:index` to create missing indexes and push those settings:

```shell
laravel search:index
```

Whether you need to run `search:index` up front depends on the engine:

- **Meilisearch** requires `search:index` before filtering, sorting, or using embedders, because Meilisearch rejects filters and sorts until those settings are pushed. Laravel waits for the settings update to finish so searches immediately after a deploy use them.
- **Typesense** creates a missing collection automatically on the first write, so you only need `search:index` when adding new marked fields to an existing collection.
- **Turbopuffer** creates the namespace and applies your schema automatically on every write, so you can start writing documents immediately without running `search:index` first (running it pushes schema changes ahead of the next write).
- **`database` and `discard`** keep no separate indexes, so `search:index` and `search:delete-index` report that there is nothing to do.

Neither Typesense nor Turbopuffer can change the type of an existing field, so after changing a marked field's Rust type, run `search:delete-index`, `search:index`, and `search:import` to rebuild the index. Running `search:index` again is safe when nothing changed, so you may still include it in your deploy script before `search:import`.

To create or update a single model's index, pass its struct name or index name (with or without `SEARCH_PREFIX`, so with `staging_`, both `staging_posts` and `posts` match `Post`):

```shell
laravel search:index Post
```

Searching an index that doesn't exist yet returns empty results (and `null` for `raw`) rather than failing, so pages keep working before your first import. If searches on a new server find nothing at all, check that `SEARCH_PREFIX` matches the prefix used when creating the indexes.

To delete an index along with all of its documents and settings (after renaming an index with `searchable(index = "..")`, for example), run `search:delete-index` with the model's name or the index's name. `SEARCH_PREFIX` is added automatically unless the name already starts with it:

```shell
laravel search:delete-index Post
laravel search:delete-index old_posts
```

When the index doesn't exist, the command says there's nothing to delete and still succeeds, on every engine and for any name, so a deploy script that deletes an old index may run again.

<a name="making-models-searchable"></a>
## Making models searchable

To make a model searchable, add `searchable` to its `#[model(..)]` attribute, mark the fields that searches read with `#[search]`, and implement `Searchable`. Every method on `Searchable` has a default implementation, so an empty block is enough to start:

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
### Marking fields

A search reads only the fields you mark, so unmarked columns like `stripe_customer_id` stay out of your index. A bare `#[search]` marks a field as searchable text. To rank matches in one text field higher than another (on engines that support field weights), pass `weight`:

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

Filtering and ordering also require marks, because a search can only filter or order on fields that the index tracks. Mark a field `filterable` to make it filterable in search queries, and `sortable` to make it sortable. A single field may carry both:

```rust
#[search(filterable, sortable)]
pub created_at: Timestamp,
```

A text field may also be filterable or sortable. Write `text` beside `filterable` or `sortable` when a field should both match search terms and allow filtering, like a category that readers search by typing or pick from a dropdown:

```rust
#[search(text, filterable)]
pub category: String,
```

Each field mark controls how the index treats that field:

| Mark | Purpose |
| --- | --- |
| `#[search]` or `#[search(text)]` | Marks the field as searchable text. |
| `#[search(weight = 3)]` | Ranks matches in this text field higher than lighter fields on engines that support weights. |
| `#[search(filterable)]` | Makes the field available for search filters. |
| `#[search(sortable)]` | Makes the field available for ordering search results. |

Text marks apply to `String` fields, while `filterable` and `sortable` apply to any scalar column. The model's primary key is always indexed and can be filtered or ordered without a mark. Primary keys can't be marked for text search; if a query might be an ID, look the row up by primary key in your handler instead.

<a name="engine-specific-behavior"></a>
### Engine-specific behavior

While your model definitions and search queries stay the same across engines, each engine has its own strengths and nuances when matching text, indexing fields, and sorting results. Keep the following details in mind when choosing or switching engines.

<a name="database-engine"></a>
#### Database

On the `database` engine, a bare `#[search]` runs a case-insensitive substring `LIKE` match (`%terms%`) and `weight` is ignored. For better performance or stricter matching on database queries, you may use two additional text marks:

- `#[search(prefix)]` runs a prefix `LIKE` match (`terms%`) that can use a standard index, which fits fields such as email addresses or slugs.
- `#[search(full_text)]` runs a word-based full-text search ranked by relevance, which fits long text like bios or article bodies.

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

Dedicated engines treat `prefix` and `full_text` the same as `#[search]`, because they already handle tokenization, prefix matching, and full-text indexing automatically.

A `full_text` field requires a full-text index on PostgreSQL, MySQL, and MariaDB. Create it in the table's migration with [`table.full_text`](schema.md#creating-indexes):

```rust
table.text("body");
table.full_text(["body"]);
```

<a name="meilisearch-and-typesense"></a>
#### Meilisearch and Typesense

Meilisearch and Typesense match whole words and word prefixes with typo tolerance rather than arbitrary substrings, so `onara` won't match "Editorial Carbonara", while `otw` matches "Taylor Otwell".

On Typesense, primary keys are stored as text, so searches can't sort by the primary key or filter it with `lt`, `le`, `gt`, or `ge` (only `eq`, `ne`, `is_in`, and `is_not_in`).

<a name="turbopuffer-engine"></a>
#### Turbopuffer

Turbopuffer matches whole words and treats the last word of the search terms as a prefix. Turbopuffer does not support sorting queries that have search terms, so `order_by`, `latest`, and `oldest` fail there unless the search terms are blank.

<a name="naming-the-index"></a>
### Naming the index

By default, each searchable model's index is named after its table, with `SEARCH_PREFIX` in front. On the `database` engine, the index is the table itself. If you'd like a different index name (for example, when two models share one table), pass `index` to `searchable`:

```rust
#[model(searchable(index = "articles"))]
pub struct Post {
    // ...
}
```

<a name="choosing-which-rows-are-searchable"></a>
### Choosing which rows are searchable

By default, every row in the model's table is searchable. When only some rows should appear in search results (published posts and never drafts, for example), implement `indexed` on `Searchable`. It receives the model's query and narrows it. Every search, sync, and import starts from the query it returns:

```rust
use laravel::db::Builder;
use laravel::search::Searchable;

impl Searchable for Post {
    fn indexed(query: Builder<Self>) -> Builder<Self> {
        query.filter(Post::published.eq(true))
    }
}
```

Because `indexed` uses an ordinary model query, it supports any condition, including relationship conditions and eager loading with `with`. For example, a forum might only make threads with at least one reply searchable. A relationship's `exists` condition comes from the `Relation` trait, so import it in the model's file:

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
## Searching

Adding `searchable` to your model's `#[model(searchable)]` attribute gives the model a `search` method. Pass the search terms to `Post::search` and call `get` to retrieve the matching models, ranked by relevance by default. For example, this handler reads the `q` query parameter using a [`#[laravel::query]`](requests.md#query-string-input) struct and returns the matching posts as JSON:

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

Besides `get`, you may fetch only the best match, cap the number of results, or retrieve only the matching primary keys without loading the models:

```rust
let post = Post::search("rust").first().await?;

let posts = Post::search("rust").limit(5).get().await?;

let ids = Post::search("rust").keys().await?;
```

`first` returns `Option<Post>`, which is `None` when no row matches.

`Post::search` returns a `laravel::search::Query<Post>`. If several handlers add the same filters to their searches (like a public search page and an admin page that both search only published posts), you may write a function that takes and returns that type:

```rust
use laravel::search::Query;

use crate::models::Post;

fn published(search: Query<Post>) -> Query<Post> {
    search.filter(Post::published.eq(true))
}
```

<a name="filtering-and-ordering"></a>
### Filtering and ordering

A search accepts the same filter conditions as a model query. For example, a blog's search box might restrict results to published posts:

```rust
let posts = Post::search(terms)
    .filter(Post::published.eq(true))
    .get()
    .await?;
```

By default, results are ranked by relevance. If your search page lets users override relevance ranking (for example, sorting matching posts newest first or sorting products by price), call `order_by`, `latest`, or `oldest`:

```rust
let posts = Post::search(terms)
    .filter(Post::published.eq(true))
    .latest(Post::created_at)
    .get()
    .await?;
```

Some filters apply only when the reader asks for them, like a category picked from a dropdown beside the search box. Instead of building the search in several steps, pass the optional value to `when_some`. Laravel applies the filter only when the value is `Some`, and passes it the value inside. If `Post` has a `category` field marked `#[search(filterable)]`, a handler might filter on the `category` query parameter only when the request has one:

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

`when` does the same for a `bool`: `.when(only_published, |search| search.filter(Post::published.eq(true)))`.

Each `filter` compares one field with a value, using `eq`, `ne`, `lt`, `le`, `gt`, or `ge`, or with a list of values, using `is_in` or `is_not_in`. Every match must pass each filter you add. To match any of several values of one field (for example, posts in either of two categories), use `is_in`:

```rust
let posts = Post::search(terms)
    .filter(Post::published.eq(true))
    .filter(Post::category.is_in(["go", "rust"]))
    .get()
    .await?;
```

Filters must target a field marked `filterable` or the model's primary key, and ordering must target a field marked `sortable` or the primary key.

Compound conditions (`&`, `|`, `!`) and SQL-only conditions (`like`, relationship `has`, `db::raw!`) aren't supported on search queries. Put SQL-only constraints in [`indexed`](#choosing-which-rows-are-searchable) instead.

<a name="loading-relationships"></a>
### Loading relationships

When your results need related models, like each post's author, call `with`. It [eager-loads the relationships](model-relationships.md#eager-loading) onto the returned models as a model query's `with` does:

```rust
let posts = Post::search(terms)
    .with(Post::author)
    .get()
    .await?;
```

To eager-load a relationship on every search of the model, call `with` inside [`indexed`](#choosing-which-rows-are-searchable).

<a name="pagination"></a>
### Pagination

To paginate search results, call `paginate` or `simple_paginate`. Both return the same [paginators](pagination.md) as a model query, and their page links keep the request's entire query string, so page 2 of `/posts?q=rust` links to `/posts?q=rust&page=2`:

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

`paginate` counts every matching row so it can display the total number of pages. If you only need previous and next links, call `simple_paginate` to skip the count.

<a name="engine-options"></a>
### Engine options

Each search service offers settings that Laravel doesn't wrap, such as Meilisearch's `matchingStrategy` or Typesense's `num_typos`. Pass them to `options` as JSON, and Laravel merges them into the outgoing request. The `database` engine sends no request, so a search with `options` or `raw` fails there:

```rust
use serde_json::json;

let posts = Post::search(terms)
    .options(json!({ "matchingStrategy": "all" }))
    .get()
    .await?;
```

When you need more of the engine's response than the loaded models (like Meilisearch's highlighted snippets), call `raw` instead of `get`. It returns the engine's full JSON response as a `serde_json::Value`. By default, Laravel asks Meilisearch and Typesense only for each document's primary key, so pass `attributesToRetrieve` on Meilisearch (or `include_fields` on Typesense) when you want additional fields in the raw response:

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

Any option with the same name as a parameter Laravel sends replaces Laravel's value. For example, passing Meilisearch's `filter` replaces Laravel's generated filters, and passing `limit` overrides Laravel's pagination size.

Passing a native filter option is also how you express `OR` conditions across different fields. Because it replaces every filter Laravel builds (including tenant filters like `team_id`), include all required conditions in the expression. For example, on Meilisearch, with `team_id`, `shared`, and `user_id` marked `filterable`:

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
## Semantic search

A text search finds posts that contain the reader's words, but readers often describe what they want in different words. Someone typing "pasta recipes" wants your post titled "How I make carbonara" even though it never uses the word "pasta".

Semantic search matches posts by meaning. An embedding model converts each post's text into an embedding, a list of numbers that places texts with similar meanings close together, and each search compares the reader's terms against the stored embeddings.

<a name="embedding-your-models"></a>
### Embedding your models

To make a model searchable by meaning, declare its embeddings in `#[model(..)]` with the number of dimensions your embedding model produces, such as 1,536 for OpenAI's `text-embedding-3-small`:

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

How Laravel stores those vectors depends on your search engine:

- **Meilisearch, Typesense, and Turbopuffer** store each model's embedding directly in the search index alongside its other fields, so your database table needs no `embedding` column. After adding `embedding(...)`, run `search:index` (on Meilisearch and Typesense) so the index includes the vector field, then run [`search:import`](#importing-and-flushing) to embed existing rows.
- **`database`** stores each model's embedding in a vector column named `embedding` on the model's table (supported on PostgreSQL with pgvector and MariaDB 11.7+).

<a name="storing-embeddings-in-your-database"></a>
#### Storing embeddings in your database

If you're using the `database` engine, add a nullable `embedding` vector column with the same number of dimensions in a migration. Your model struct doesn't need a field for it:

```rust
table.vector("embedding", 1536).nullable();
```

On PostgreSQL, you may chain `.index()` to add an HNSW vector index for faster semantic searches on large tables. To learn more, check out the [schema builder guide's section on vector columns](schema.md#vector-columns):

```rust
table.vector("embedding", 1536).nullable().index();
```

<a name="registering-an-embedder"></a>
#### Registering an embedder

When the [AI SDK](ai.md#embeddings) (`ai` feature) is enabled, Laravel generates embeddings automatically using your configured `AI_EMBEDDINGS_PROVIDER` and the dimensions declared on your model, with document and query hints and caching handled for you. No extra setup in `src/app.rs` is needed.

If you aren't using the `ai` feature, or you want to override the embedder used by search (for example, to target a different provider or model), register an embedder function with `app.search().embed_with` in `src/app.rs`. Your embedder receives a `Vec<String>` and returns one `laravel::db::Vector` per input text in the same order:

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

Laravel embeds a model whenever it [syncs](#keeping-the-index-in-sync) (up to 100 rows per call). On the `database` engine, Laravel still embeds models after `create!` and after updates to marked fields, saving the vector to the `embedding` column without triggering another sync. To embed rows that already exist, run [`search:import`](#importing-and-flushing).

<a name="customizing-the-embedded-text"></a>
#### Customizing the embedded text

By default, Laravel embeds all non-empty text fields marked for search (`#[search]`, `prefix`, `full_text`, or `weight`), joined with blank lines. Unmarked columns are never embedded or sent to the index.

To customize the text that gets embedded (for example, embedding only the title when bodies exceed your model's token limit), implement `embedding_input`. Because Laravel can't tell which columns `embedding_input` reads, returning `Some` syncs on every update unless you also override [`needs_reindex`](#keeping-the-index-in-sync):

```rust
use laravel::search::Searchable;

impl Searchable for Post {
    fn embedding_input(&self) -> Option<String> {
        Some(self.title.clone())
    }
}
```

When the text to embed is blank, Laravel skips calling your embedder and clears the model's stored embedding.

<a name="searching-by-meaning"></a>
### Searching by meaning

Call `semantic` to rank posts by how close their stored embedding is to the embedding of the reader's terms, most similar first. Laravel embeds the terms when the search runs and doesn't match the post's text directly, so "pasta recipes" finds the carbonara post:

```rust
let posts = Post::search("pasta recipes")
    .semantic()
    .limit(10)
    .get()
    .await?;
```

Closeness is measured by cosine similarity, where 1 represents identical meaning and values fall toward 0 for unrelated text. On the `database` engine, a semantic search keeps posts whose similarity is at least `0.4` by default. Meilisearch, Typesense, and Turbopuffer rank every post by similarity, with no cutoff. Pass `min_similarity` to set the cutoff yourself:

```rust
let posts = Post::search(terms)
    .semantic()
    .min_similarity(0.5)
    .paginate(15)
    .await?;
```

On Meilisearch, `min_similarity` is a threshold on Meilisearch's ranking score rather than on cosine similarity, and a post with an unrelated meaning scores about 0.5 there. Turbopuffer has no similarity cutoff, so `min_similarity` fails there.

Because each embedding model distributes cosine similarity scores differently, you may need to tune `min_similarity` against your own data by testing a few sample queries and raising the threshold where irrelevant results begin.

Filters, `with`, `limit`, and pagination work as they do in a text search. Because similarity determines the order, a semantic search with `order_by`, `latest`, or `oldest` fails with an error naming the conflict. A semantic or hybrid search with blank terms also fails, because there is no meaning to compare, so fall back to text search when the search box is empty.

<a name="hybrid-search"></a>
### Hybrid search

A semantic search can miss a post that contains an exact keyword or product code, while a text search misses posts that express the same idea in different words. Calling `hybrid` combines both, merging the text ranking and the semantic ranking so posts that score well in both appear first:

```rust
let posts = Post::search(terms).hybrid().paginate(15).await?;
```

Text and semantic rankings carry equal weight by default (`1.0` and `1.0`). To emphasize one over the other, call `weights` with the text weight followed by the semantic weight. The numbers are relative: passing `1.0` and `2.0` gives semantic meaning twice as much influence as text matching, which works well in a help center where readers rarely guess your exact terminology:

```rust
let posts = Post::search(terms)
    .hybrid()
    .weights(1.0, 2.0)
    .paginate(15)
    .await?;
```

`min_similarity` sets the minimum similarity for the semantic half of a hybrid search, so a post that matches neither the reader's words nor their meaning never appears.

Each engine merges the two rankings its own way, so the same search may order posts differently on each.

<a name="letting-the-engine-embed"></a>
### Letting the engine embed

If you prefer not to call an embedding provider from your application, Meilisearch, Typesense, and Turbopuffer can generate embeddings for your documents and search terms themselves. Your model only needs the standard `#[model(searchable)]` attribute and text marks, with no `embedding(...)` declaration and no `embed_with` callback:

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

Once you configure the embedding environment variable for your chosen engine using one of the examples below, `semantic()` and `hybrid()` will work automatically.

<a name="typesense-embeddings"></a>
#### Typesense

Set `TYPESENSE_EMBEDDING_MODEL` to a model Typesense supports (like its built-in `ts/all-MiniLM-L12-v2`), then run `laravel search:index`. The command adds an `embedding` field that Typesense computes from your model's text fields:

```ini
TYPESENSE_EMBEDDING_MODEL=ts/all-MiniLM-L12-v2
```

An OpenAI model also requires `TYPESENSE_EMBEDDING_API_KEY`, which Typesense uses to embed your documents and search terms:

```ini
TYPESENSE_EMBEDDING_MODEL=openai/text-embedding-3-small
TYPESENSE_EMBEDDING_API_KEY=sk-...
```

After changing `TYPESENSE_EMBEDDING_API_KEY`, rebuild the collection with `search:delete-index`, `search:index`, and `search:import`, which embeds every document again.

<a name="turbopuffer-embeddings"></a>
#### Turbopuffer

Set `TURBOPUFFER_EMBEDDING_MODEL` to one of [Turbopuffer's embedding models](https://turbopuffer.com/docs/embedding) available in your region. Laravel writes each post's text fields, joined with blank lines, to an `embedding_input` attribute that Turbopuffer embeds:

```ini
TURBOPUFFER_EMBEDDING_MODEL=openai/text-embedding-3-small
```

Because Turbopuffer bills per embedded token, run `laravel search:import` once to embed existing rows rather than on every deploy. If the namespace already holds documents from before you set `TURBOPUFFER_EMBEDDING_MODEL`, rebuild the namespace with `search:delete-index`, `search:index`, and `search:import`.

<a name="meilisearch-embeddings"></a>
#### Meilisearch

Set `MEILISEARCH_EMBEDDING_SOURCE` to `huggingFace` for a model that Meilisearch runs itself, or to `openAi`, and name the model in `MEILISEARCH_EMBEDDING_MODEL`. An OpenAI model also requires `MEILISEARCH_EMBEDDING_API_KEY`:

```ini
MEILISEARCH_EMBEDDING_SOURCE=huggingFace
MEILISEARCH_EMBEDDING_MODEL=BAAI/bge-small-en-v1.5
```

```ini
MEILISEARCH_EMBEDDING_SOURCE=openAi
MEILISEARCH_EMBEDDING_MODEL=text-embedding-3-small
MEILISEARCH_EMBEDDING_API_KEY=sk-...
```

Because Meilisearch stores embedder configuration in each index's settings, run `laravel search:index` (even on a new application with no data yet) to register the embedder on your searchable indexes. Meilisearch embeds the first 400 bytes of each model's marked text fields, joined with blank lines.

If you later change the source, model, or marked text fields (or unset `MEILISEARCH_EMBEDDING_SOURCE`), run `laravel search:index` again to update or remove the embedder.

If you'd rather configure an embedder in each index's settings yourself (for example, one with a custom `documentTemplate`, as [Meilisearch's AI-powered search guide](https://www.meilisearch.com/docs/capabilities/hybrid_search/getting_started) describes), set `MEILISEARCH_EMBEDDER` to its name instead. Laravel then searches with that embedder without modifying its settings:

```ini
MEILISEARCH_EMBEDDER=posts
```

<a name="keeping-the-index-in-sync"></a>
## Keeping the index in sync

Whenever your application calls `create!`, `update!`, `delete`, or `destroy` on a searchable model, Laravel syncs the row after the write's [database transaction](database.md#transactions) commits. If a transaction rolls back, nothing syncs.

Typesense and Turbopuffer reflect a synced write as soon as it returns. Meilisearch applies writes asynchronously in the background, so a new or updated post may take a moment to appear in search results after the write completes.

Each sync re-reads the row through [`indexed`](#choosing-which-rows-are-searchable). If `indexed` still returns the row, Laravel sends its marked fields to the index. If it doesn't (for example, when a post is unpublished or deleted), Laravel removes the row from the index.

An update syncs only when it changes a marked field or the primary key, so updating an unmarked column like a view count skips syncing. A model that defines `indexed` or `embedding_input` syncs on every update because Laravel can't tell which columns those methods inspect. To control which column changes trigger a sync instead, override `needs_reindex`:

```rust
use laravel::model::Changes;
use laravel::search::Searchable;

impl Searchable for Post {
    fn needs_reindex(&self, changes: &Changes<Self>) -> bool {
        changes.has(Post::title) || changes.has(Post::author_id)
    }
}
```

If the search engine fails during a sync (for example, when the search service is unreachable), the database write still succeeds because the row is already saved. Instead of failing the write, Laravel [reports](errors.md#reporting-errors) the sync error with the model name and key, and `create!`, `update!`, `delete`, or the surrounding transaction returns as usual. For automatic retries during brief outages, enable [queued syncs](#queueing-syncs). Once the service recovers, pass the affected rows to `search::sync` or run `search:import` to resync the table. Because you call `search::sync` directly, it returns sync errors to the caller.

The `database` engine queries the table directly and has no separate index to sync, except for the embeddings of a model that [declares them](#embedding-your-models).

<a name="queueing-syncs"></a>
### Queueing syncs

By default, Laravel syncs the index before the model write returns. In production, set `SEARCH_QUEUE=true` so syncs run on your [queue](queues.md) and a slow search service never delays web requests:

```ini
SEARCH_QUEUE=true
```

When an editor saves a post several times in a minute, the index only needs the final version. Laravel [debounces](queues.md#debounced-jobs) single-row syncs so the job waits 5 seconds for further edits (up to 1 minute maximum) before running. If the search service is temporarily unavailable, queued syncs retry up to 10 times with a 1, 5, and 30 second backoff before moving to the failed jobs table with an error naming the model and keys (for example, ``syncing `Post` 42: ...``).

Each single-row sync also acquires a lock on that row in your default [cache](cache.md) store so an older, slower sync can't overwrite a newer one. If a queued sync finds the row locked, it releases back onto the queue for a second, which counts as one of its 10 tries. Because both debouncing and row locks live in your cache, use a shared cache store such as `database` or `redis` in production.

To adjust the debounce windows, create a `src/config/search.rs` [configuration file](configuration.md#config-files) and register it in `src/config/mod.rs`:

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
### Writes that skip model events

Bulk query operations such as `Post::query().filter(..).update()`, `insert`, and `upsert` don't dispatch [model events](models.md#events), so Laravel doesn't sync them automatically. After running a bulk write, pass the same query to `search::sync`:

```rust
use laravel::search;

Post::query()
    .filter(Post::author_id.eq(author.id))
    .update()
    .published(false)
    .await?;

search::sync(Post::query().filter(Post::author_id.eq(author.id))).await?;
```

`search::sync` accepts a model query, a single model (`&post`), or a list of models. It extracts their primary keys, re-queries the database through [`indexed`](#choosing-which-rows-are-searchable) in chunks of 500, upserts the rows that still match, and removes any keys that no longer exist or no longer match `indexed`. When `SEARCH_QUEUE=true`, it dispatches one queued job per 500 rows without debouncing.

When you already have the IDs of records to remove, `Post::destroy(ids).await?` deletes them and syncs the index automatically. For a query-based bulk delete, `search::sync` can't see rows that were already deleted, so load the posts first, run the delete, and pass them to `search::sync` to remove them from the index:

```rust
use laravel::search;

let posts = Post::query().filter(Post::author_id.eq(author.id));
let deleted = posts.get().await?;

posts.delete().await?;

search::sync(&deleted).await?;
```

<a name="pausing-syncing"></a>
### Pausing syncing

When you need to write many rows without syncing each one individually (like inside a seeder that imports the whole table afterward), wrap the writes in `search::without_syncing`:

```rust
use laravel::search;

search::without_syncing(async || {
    // Create the posts...
    Ok(())
})
.await?;
```

Other model event listeners continue to run inside `without_syncing`. Calling `search::sync` explicitly inside the closure still syncs the rows you pass to it. Writes performed inside a [database transaction](database.md#transactions) do not sync even after the transaction commits, whether `without_syncing` wraps the transaction or runs inside it.

After a seeder that pauses syncing, or one that inserts rows with a bulk `insert`, run `search:import` so the index holds the new posts:

```shell
laravel db:seed
laravel search:import Post
```

<a name="importing-and-flushing"></a>
### Importing and flushing

When you make an existing model searchable or change its marks, run `search:import` to upsert every row returned by `indexed` in chunks of 500, updating existing documents in place. When `SEARCH_QUEUE=true`, Laravel queues one job per 500 rows instead. Pass the model's struct name or index name (with or without `SEARCH_PREFIX`):

```shell
laravel search:import Post
```

To clear the index before importing (for example, to remove stale documents that no longer match `indexed`), pass `--fresh`. To remove every document from a model's index without re-importing, run `search:flush`:

```shell
laravel search:import Post --fresh
laravel search:flush Post
```

For a model that [declares embeddings](#embedding-your-models), `search:import` also regenerates embeddings for every row (including on the `database` engine, where it populates the `embedding` column). Run it after switching embedding models or changing the text a model embeds. Because Laravel calls your embedding provider in batches of 100 rows, importing a large table may take a while.

<a name="custom-engines"></a>
## Custom engines

If you want to use a search service that Laravel doesn't ship with, such as Algolia, implement `search::Engine` for your own type. An engine stores the documents Laravel sends and answers searches with the keys of matching rows. Laravel validates filters and orders against your marks before calling the engine, then loads the models for the returned keys:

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

Next, select the engine in `src/config/search.rs` using `EngineConfig::custom` and attach your settings struct:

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

Finally, register the engine factory under the same name in `src/app.rs`. Laravel invokes the factory on the first search or sync and passes your settings through `definition.settings`:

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

A package may register a custom engine inside its [service provider's](packages.md#service-providers) `register` method instead. If `SEARCH_ENGINE` names an engine that no code registered, the application fails to start with an error naming it.

<a name="testing"></a>
## Testing

Most tests of searchable models should run on the `database` engine. New applications pin `SEARCH_ENGINE=database` in `src/testing.rs`, so your tests use it even when your `.env` selects Meilisearch for development. The `database` engine searches your test database directly, so a test that creates a post and searches for it needs no search service and no setup beyond your usual [test database](testing.md#refreshing-the-database):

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

A model that [declares its embeddings](#embedding-your-models) calls your embedder each time it syncs, even on the `database` engine, so these tests would call your embedding provider. When a test doesn't care about search (for example, a test of a post's edit form), run it on the `discard` engine instead. The `discard` engine indexes nothing, finds nothing, and never calls your embedder. To use it for every test, change the `SEARCH_ENGINE` override in `src/testing.rs`:

```rust
// src/testing.rs
.with_envs([
    // ...
    ("SEARCH_ENGINE", "discard"),
])
```

<a name="testing-against-a-dedicated-engine"></a>
#### Testing against a dedicated engine

Engine-specific behavior (like Typesense's typo tolerance) only shows up against the real service. Keep those tests in a separate file like `tests/search_engines.rs` and mark them `#[ignore]`. Override `SEARCH_ENGINE` with `with_envs` and set a dedicated `SEARCH_PREFIX` (`test_blog_`, for example) so deleting the test index never touches your development indexes:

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

To run only this group, pass `--ignored`, and add `--test search_engines` to run only the tests in that file:

```shell
cargo test -- --ignored

cargo test --test search_engines -- --ignored
```

> [!NOTE]
> On MySQL and MariaDB, a full-text search can't see rows written inside an uncommitted transaction. Because tests using [`refresh_database`](testing.md#refreshing-the-database) roll back without committing, a test on MySQL or MariaDB doesn't find `full_text` matches. Test them on PostgreSQL.
