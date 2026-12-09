<!-- # File Storage -->
# File Storage

<!--
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [The public disk](#the-public-disk)
    - [S3-compatible disks](#s3-compatible-disks)
    - [Read-through disks](#read-through-disks)
- [Obtaining disk instances](#obtaining-disk-instances)
    - [On-demand disks](#on-demand-disks)
- [Retrieving files](#retrieving-files)
    - [Downloading files](#downloading-files)
    - [File URLs](#file-urls)
    - [Temporary URLs](#temporary-urls)
    - [File metadata](#file-metadata)
- [Storing files](#storing-files)
    - [Streaming large files](#streaming-large-files)
    - [Copying and moving files](#copying-and-moving-files)
    - [File uploads](#file-uploads)
- [Deleting files](#deleting-files)
- [Directories](#directories)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [The public disk](#the-public-disk)
    - [S3-compatible disks](#s3-compatible-disks)
    - [Read-through disks](#read-through-disks)
- [Obtaining disk instances](#obtaining-disk-instances)
    - [On-demand disks](#on-demand-disks)
- [Retrieving files](#retrieving-files)
    - [Downloading files](#downloading-files)
    - [File URLs](#file-urls)
    - [Temporary URLs](#temporary-urls)
    - [File metadata](#file-metadata)
- [Storing files](#storing-files)
    - [Streaming large files](#streaming-large-files)
    - [Copying and moving files](#copying-and-moving-files)
    - [File uploads](#file-uploads)
- [Deleting files](#deleting-files)
- [Directories](#directories)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Applications store all kinds of files: avatars that users upload, invoices you generate, exports for a nightly report. The `laravel::storage` module gives you one API for files on your server's disk and in S3-compatible object storage, so your code reads and writes a file the same way wherever it lives. Once you enable the `s3` feature, moving from local storage in development to S3 in production takes only a change to your `.env` file. -->
アプリケーションは、ユーザーがアップロードするアバター、生成した請求書、夜間レポート用のエクスポートなど、さまざまなファイルを保存します。`laravel::storage`モジュールは、サーバーのディスク上のファイルとS3互換のオブジェクトストレージ内のファイルに共通のAPIを提供するため、保存場所にかかわらず、コードで同じ方法でファイルを読み書きできます。`s3`機能を有効にすれば、開発環境のローカルストレージから本番環境のS3への移行は、`.env`ファイルを変更するだけで済みます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Files live on named disks. Each disk is a directory on your server or a bucket in S3-compatible storage. `FILESYSTEM_DISK` names the default disk, which the functions in `laravel::storage` use. Laravel defines these disks for you: -->
ファイルは名前付きのディスクに保存されます。各ディスクは、サーバー上のディレクトリ、またはS3互換ストレージ内のバケットです。`FILESYSTEM_DISK`は、`laravel::storage`内の関数が使用するデフォルトのディスク名を指定します。Laravelでは、以下のディスクがあらかじめ定義されています。

<!--
| Disk | Keeps files | Who may download them |
| --- | --- | --- |
| `local` | In `storage/app/private`. This is the default disk | Your handlers, and anyone with a [temporary URL](#temporary-urls) |
| `public` | In `storage/app/public` | Anyone, from `/storage` |
| `s3` | In the bucket that the `AWS_*` variables configure | Whoever your bucket's policy allows |
-->
| ディスク | ファイルの保存先 | ダウンロードできるユーザー |
| --- | --- | --- |
| `local` | `storage/app/private` 内。これがデフォルトのディスクです | アプリケーションのハンドラー、および [temporary URL](#temporary-urls) を持つすべての人 |
| `public` | `storage/app/public` 内 | 誰でも、`/storage` から |
| `s3` | `AWS_*` 変数で設定されたバケット内 | バケットのポリシーで許可されたユーザー |

<!-- Your application's `src/config/filesystems.rs` file returns its disks, and you may add disks of your own there. A local disk's root is relative to your application's base path: -->
アプリケーションの `src/config/filesystems.rs` ファイルはディスクを返します。このファイルに独自のディスクを追加することもできます。ローカルディスクのルートは、アプリケーションのベースパスからの相対パスです:

```rust
// src/config/filesystems.rs
use laravel::config::filesystems::{Filesystems, LocalDisk};
use laravel::config::{self, Env};

#[config::section]
fn filesystems(env: &Env) -> Filesystems {
    let mut filesystems = Filesystems::from_env(env);

    filesystems.add_disk("documents", LocalDisk::new("storage/app/documents"));

    filesystems
}
```

<a name="the-public-disk"></a>
<!-- ### The public disk -->
### The public disk

<!-- The `public` disk is for files that anyone may download, such as avatars. Your application serves its files at `/storage`, so a file stored at `avatars/1.png` is at `https://example.com/storage/avatars/1.png`. You don't need to create a symbolic link. -->
`public` ディスクは、アバターなど、誰でもダウンロードできるファイル用です。アプリケーションはこのディスクのファイルを `/storage` で配信するため、`avatars/1.png` に保存されたファイルは `https://example.com/storage/avatars/1.png` にあります。シンボリックリンクを作成する必要はありません。

<!-- A local disk that you add isn't served at all until you give it a mount, the URL path that serves its files. With a mount alone, only [temporary URLs](#temporary-urls) can download its files. Add `public()` to let anyone download them: -->
追加したローカルディスクは、マウント（そのファイルを配信する URL パス）を設定するまで、まったく配信されません。マウントだけを設定した場合、ファイルをダウンロードできるのは [temporary URLs](#temporary-urls) からのみです。誰でもダウンロードできるようにするには、`public()` を追加します:

```rust
filesystems.add_disk("images", LocalDisk::new("storage/app/images").mount("/images").public());

filesystems.add_disk("documents", LocalDisk::new("storage/app/documents").mount("/documents"));
```

<!-- If one of your routes uses the same path as a mount, the route wins. -->
ルートのいずれかがマウントと同じパスを使用している場合は、ルートが優先されます。

<a name="s3-compatible-disks"></a>
<!-- ### S3-compatible disks -->
### S3-compatible disks

<!-- To store files in Amazon S3, enable Laravel's `s3` feature in your `Cargo.toml`: -->
Amazon S3 にファイルを保存するには、`Cargo.toml` で Laravel の `s3` 機能を有効にします:

```toml
[dependencies]
laravel-rust = { path = "../rust-framework", features = ["s3"] }
```

<!-- Then fill in the `AWS_*` variables in your `.env` file. Without the access keys, the disk uses the AWS SDK's default credentials, such as the IAM role of the server it runs on: -->
次に、`.env` ファイルの `AWS_*` 変数を設定します。アクセスキーがない場合、ディスクは、実行先サーバーの IAM ロールなど、AWS SDK のデフォルトの認証情報を使用します:

```ini
FILESYSTEM_DISK=s3

AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret
AWS_DEFAULT_REGION=us-east-1
AWS_BUCKET=your-bucket
```

<!-- The `s3` disk also works with other S3-compatible services, such as Cloudflare R2, DigitalOcean Spaces, and MinIO. Set `AWS_ENDPOINT` to the service's endpoint. MinIO and some other services also need `AWS_USE_PATH_STYLE_ENDPOINT`: -->
`s3` ディスクは、Cloudflare R2、DigitalOcean Spaces、MinIO など、ほかの S3 互換サービスでも動作します。`AWS_ENDPOINT` をサービスのエンドポイントに設定してください。MinIO などの一部のサービスでは、`AWS_USE_PATH_STYLE_ENDPOINT` も必要です:

```ini
AWS_ENDPOINT=https://objects.example.com
AWS_USE_PATH_STYLE_ENDPOINT=true
AWS_URL=https://cdn.example.com
```

<!-- `AWS_URL` is the start of the disk's [public URLs](#file-urls), such as your CDN's URL. Your bucket's policy decides who may download its files. Laravel never changes a file's permissions, so a public URL to a file in a private bucket doesn't make the file downloadable. -->
`AWS_URL` は、CDN の URL など、ディスクの [public URLs](#file-urls) の先頭部分です。誰がファイルをダウンロードできるかは、バケットのポリシーによって決まります。Laravel がファイルの権限を変更することはないため、非公開バケット内のファイルに公開 URL があっても、そのファイルをダウンロードできるようにはなりません。

<!-- To add another S3 disk, such as a second bucket, add an `S3Disk` in `src/config/filesystems.rs`: -->
2つ目のバケットなど、別のS3ディスクを追加するには、`src/config/filesystems.rs`に`S3Disk`を追加します:

```rust
use laravel::config::filesystems::S3Disk;

let mut documents = S3Disk::new("acme-documents", "eu-west-1");
documents.public_url = Some("https://documents.example.com".into());

filesystems.add_disk("documents", documents);
```

<a name="read-through-disks"></a>
<!-- ### Read-through disks -->
### Read-through disks

<!-- When you move your files from one disk to another, such as from local storage to S3, a read-through disk lets your application keep running while the files move. It reads each file from its primary disk, or from its fallback when the primary doesn't have the file. It writes to the primary: -->
ローカルストレージからS3への移行など、ファイルをあるディスクから別のディスクに移動するとき、リードスルーディスクを使うと、ファイルの移動中もアプリケーションを稼働させ続けられます。各ファイルはプライマリディスクから読み取られ、プライマリにファイルがない場合はフォールバックから読み取られます。書き込みはプライマリに行われます:

```rust
use laravel::config::filesystems::ReadThroughDisk;

filesystems.add_disk("uploads", ReadThroughDisk::new("s3", "local"));
```

<!-- When a read finds a file on the fallback, the disk copies the file to the primary, so the next read finds it there. If that copy fails, the read still returns the file. To fail the read instead, add `throw_on_promotion_failure()`. To leave files on the fallback, add `without_promotion()`. -->
読み取り時にフォールバックでファイルが見つかると、ディスクはそのファイルをプライマリにコピーするため、次回の読み取りではプライマリで見つかります。このコピーに失敗しても、読み取りはファイルを返します。代わりに読み取りを失敗させるには、`throw_on_promotion_failure()`を追加します。ファイルをフォールバックに残すには、`without_promotion()`を追加します。

<!-- Deleting a file deletes it from both disks, so an old copy can't come back from the fallback. -->
ファイルを削除すると両方のディスクから削除されるため、古いコピーがフォールバックから復活することはありません。

<a name="obtaining-disk-instances"></a>
<!-- ## Obtaining disk instances -->
## Obtaining disk instances

<!-- The functions in `laravel::storage` use the default disk. This handler writes a report to it: -->
`laravel::storage`の関数はデフォルトディスクを使用します。このハンドラーは、そのディスクにレポートを書き込みます:

```rust
use laravel::prelude::*;
use laravel::storage;

pub async fn store() -> laravel::Result<Redirect> {
    storage::put("reports/monthly.csv", "name,total\nTaylor,42\n").await?;

    Ok(Redirect::back())
}
```

<!-- To use another disk, pass its name to `storage::disk`. The disk it returns has the same methods: -->
別のディスクを使用するには、その名前を`storage::disk`に渡します。返されるディスクには同じメソッドがあります:

```rust
storage::disk("s3")?.put("reports/monthly.csv", "name,total\nTaylor,42\n").await?;
```

<!-- You may use storage anywhere your application's code runs, such as handlers, commands, and jobs. Paths are relative to the disk's root, so on the `local` disk, `reports/monthly.csv` is `storage/app/private/reports/monthly.csv`. A path that starts with `/` or has a `..` segment fails with `storage::InvalidPath`. -->
ハンドラー、コマンド、ジョブなど、アプリケーションのコードが実行される場所であればどこでもストレージを使用できます。パスはディスクのルートからの相対パスなので、`local`ディスクでは、`reports/monthly.csv`は`storage/app/private/reports/monthly.csv`になります。`/`で始まるパスや`..`セグメントを含むパスは、`storage::InvalidPath`で失敗します。

<a name="on-demand-disks"></a>
<!-- ### On-demand disks -->
### On-demand disks

<!-- Sometimes you need a disk that your config doesn't define, such as a directory that a console command receives as an argument. Pass its configuration to `storage::build`: -->
コンソールコマンドが引数として受け取るディレクトリなど、設定に定義されていないディスクが必要になることがあります。その設定を`storage::build`に渡します:

```rust
use laravel::config::filesystems::LocalDisk;
use laravel::storage;

let imports = storage::build(LocalDisk::new("/var/imports"))?;

let orders = imports.get("orders.csv").await?;
```

<!-- A disk from `build` has no mount, so it can't generate URLs. It can still send [downloads](#downloading-files). -->
`build`で作成したディスクにはマウントがないため、URLを生成できません。ただし、[downloads](#downloading-files)を送信することはできます。

<a name="retrieving-files"></a>
<!-- ## Retrieving files -->
## Retrieving files

<!-- `get` reads a file's contents, and `json` reads a JSON file into any type that implements `Deserialize`: -->
`get`はファイルの内容を読み取り、`json`はJSONファイルを`Deserialize`を実装する任意の型に読み込みます。

```rust
use laravel::storage;

let contents = storage::get("reports/monthly.csv").await?;

let settings: serde_json::Value = storage::json("settings.json").await?;
```

<!-- `get` and `json` read the whole file into memory, so they refuse a file over 8 MiB with a `storage::TooLarge` error. To read a larger file, raise the limit with `get_with_limit(path, bytes)`, or [stream](#streaming-large-files) the file. -->
`get`と`json`はファイル全体をメモリに読み込むため、8 MiBを超えるファイルは`storage::TooLarge`エラーで拒否します。より大きなファイルを読み取るには、`get_with_limit(path, bytes)`で上限を引き上げるか、ファイルを[stream](#streaming-large-files)してください。

<!-- `exists` and `missing` tell you whether a file is there: -->
`exists`と`missing`は、ファイルが存在するかどうかを返します。

```rust
if storage::exists("reports/monthly.csv").await? {
    // ...
}
```

<!-- Reading a missing file fails with `storage::NotFound`. When a handler returns that error, the user sees a server error, because a file your application expects is usually one it stored itself. When the request names the file, respond with a `404` instead: -->
存在しないファイルを読み取ると、`storage::NotFound`で失敗します。ハンドラがこのエラーを返すと、ユーザーにはサーバーエラーが表示されます。これは、アプリケーションが存在を想定するファイルは、通常、そのアプリケーション自身が保存したものだからです。リクエストでファイルが指定されている場合は、代わりに`404`を返してください。

```rust
use laravel::prelude::*;
use laravel::storage::{self, Bytes, NotFound};

pub async fn show(Params(name): Params<String>) -> laravel::Result<Bytes> {
    match storage::get(&format!("reports/{name}")).await {
        Err(error) if error.is::<NotFound>() => Err(laravel::abort(404)),
        contents => contents,
    }
}
```

<a name="downloading-files"></a>
<!-- ### Downloading files -->
### Downloading files

<!-- To send a file to the user, return `download` from a handler. The browser saves the file under the last segment of its path, and `name` gives it another name. To show the file in the browser instead, such as a PDF or an image, return `response`. Both respond with a `404` when the file is missing: -->
ユーザーにファイルを送信するには、ハンドラから`download`を返します。ブラウザはファイルのパスの最後のセグメントを名前としてファイルを保存し、`name`で別の名前を指定できます。PDFや画像などのファイルを代わりにブラウザで表示するには、`response`を返します。どちらも、ファイルが存在しない場合は`404`を返します。

```rust
use laravel::auth::Authenticated;
use laravel::prelude::*;
use laravel::storage::{self, FileResponse};

pub async fn invoice(user: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<FileResponse> {
    // Check that the user may see the invoice...

    Ok(storage::download(&format!("invoices/{id}.pdf"))?.name("Invoice.pdf"))
}
```

<!-- Because every download goes through your handler, you may check the user's permission each time. Use a download for private files, such as invoices, rather than a URL that anyone could share. -->
すべてのダウンロードはハンドラを経由するため、毎回ユーザーの権限を確認できます。請求書などの非公開ファイルには、誰でも共有できるURLではなく、ダウンロードを使用してください。

<a name="file-urls"></a>
<!-- ### File URLs -->
### File URLs

<!-- `url` returns a file's public URL. It works for the `public` disk, other local disks with `public()`, and S3 disks: -->
`url`は、ファイルの公開URLを返します。`public`ディスク、`public()`を持つその他のローカルディスク、およびS3ディスクで使用できます。

```rust
use laravel::storage;

let url = storage::disk("public")?.url("avatars/1.png").await?;
```

<!-- On the `public` disk, this URL is `https://example.com/storage/avatars/1.png`. On an S3 disk, the URL starts with `AWS_URL` when you set it, and with the bucket's own URL otherwise. -->
`public`ディスクでは、このURLは`https://example.com/storage/avatars/1.png`です。S3ディスクでは、`AWS_URL`を設定するとURLはその値で始まり、設定しない場合はバケット自体のURLで始まります。

<a name="temporary-urls"></a>
<!-- ### Temporary URLs -->
### Temporary URLs

<!-- To share a private file for a short time, create a temporary URL. Anyone with the URL may download the file until it expires, so check the user's permission before you give one out: -->
非公開ファイルを短時間共有するには、一時URLを作成します。URLを知っている人なら誰でも有効期限が切れるまでファイルをダウンロードできるため、発行する前にユーザーの権限を確認してください：

```rust
use laravel::prelude::*;
use laravel::storage;

let url = storage::temporary_url("invoices/1.pdf", 5.minutes()).await?;
```

<!-- On a local disk, Laravel signs the URL with your application key and serves the file from the disk's mount, so a local disk needs a [mount](#the-public-disk) for temporary URLs. On S3, the URL takes the browser straight to your bucket. -->
ローカルディスクでは、LaravelはアプリケーションキーでURLに署名し、ディスクのマウントからファイルを配信するため、一時URLを使用するにはローカルディスクに[mount](#the-public-disk)が必要です。S3では、URLからブラウザがバケットに直接アクセスします。

<!-- A browser may also upload a file straight to a disk. On S3, this keeps large files, such as videos, from passing through your application. `temporary_upload_url` returns the URL, along with the method and headers that the browser must send unchanged: -->
ブラウザからディスクに直接ファイルをアップロードすることもできます。S3では、これにより動画などの大きなファイルがアプリケーションを経由せずに済みます。`temporary_upload_url`はURLとともに、ブラウザが変更せずに送信する必要があるメソッドとヘッダーを返します：

```rust
let upload = storage::temporary_upload_url("incoming/video.mp4", 5.minutes()).await?;

// Send upload.url, upload.method, and upload.headers to the browser...
```

<a name="file-metadata"></a>
<!-- ### File metadata -->
### File metadata

<!-- `size`, `last_modified`, and `mime_type` return a file's details, and `metadata` returns all three at once: -->
`size`、`last_modified`、`mime_type`はファイルの詳細情報を返し、`metadata`はその3つすべてを一度に返します：

```rust
use laravel::storage;

let bytes = storage::size("reports/monthly.csv").await?;

let modified = storage::last_modified("reports/monthly.csv").await?;
```

<!-- The MIME type comes from the file's name or from the storage service, not from the file's contents, so don't trust it to tell you what the file holds. -->
MIMEタイプはファイルの内容ではなく、ファイル名またはストレージサービスから取得されるため、ファイルに何が含まれているかを判断する際に信用しないでください。

<a name="storing-files"></a>
<!-- ## Storing files -->
## Storing files

<!-- `put` writes a file, and replaces any file already at the path. It takes text or bytes, owned or borrowed. This stores a report, then an avatar that the [HTTP client](http-client.md) downloads: -->
`put`はファイルを書き込み、そのパスに既存のファイルがあれば置き換えます。所有または借用されたテキストやバイト列を受け取ります。次の例では、レポートを保存した後、[HTTP client](http-client.md)がダウンロードするアバターを保存します：

```rust
use laravel::http::client;
use laravel::storage;

storage::put("reports/monthly.csv", "name,total\nTaylor,42\n").await?;

let avatar = client::get("https://example.com/avatars/taylor.png").ensure_successful().await?;

storage::put("avatars/1.png", avatar.bytes()).await?;
```

<a name="streaming-large-files"></a>
<!-- ### Streaming large files -->
### Streaming large files

<!-- `put` holds the whole file in memory. For a large file, such as a video or a database export, use `write_stream`, which writes the file as its bytes arrive. This saves a large export from a partner's API to S3: -->
`put`はファイル全体をメモリに保持します。動画やデータベースのエクスポートなどの大きなファイルには、バイト列が届くたびにファイルに書き込む`write_stream`を使用してください。次の例では、パートナーのAPIから取得した大きなエクスポートをS3に保存します：

```rust
use laravel::http::client;
use laravel::storage;
use laravel::stream::TryStreamExt;

let export = client::get("https://partner.example.com/exports/orders.csv").stream().await?;

let chunks = export.chunks().map_err(laravel::Error::from);

storage::disk("s3")?.write_stream("exports/orders.csv", Box::pin(chunks)).await?;
```

<!-- `read_stream` reads a file the same way. Its `stream` field yields the file's bytes, which you may pass to `write_stream` on another disk. -->
`read_stream` も同じ方法でファイルを読み取ります。その `stream` フィールドはファイルのバイト列を返し、別のディスクの `write_stream` に渡すことができます。

<a name="copying-and-moving-files"></a>
<!-- ### Copying and moving files -->
### Copying and moving files

<!-- `copy` and `move_to` copy or move a file within a disk. `copy_to_disk` and `move_to_disk` copy or move a file to the same path on another disk, and `to` gives it a new path there: -->
`copy` と `move_to` は、ディスク内でファイルをコピーまたは移動します。`copy_to_disk` と `move_to_disk` は、別のディスクの同じパスにファイルをコピーまたは移動し、`to` は移動先での新しいパスを指定します。

```rust
use laravel::storage;

storage::copy("reports/annual.pdf", "archive/annual.pdf").await?;

let local = storage::disk("local")?;
let s3 = storage::disk("s3")?;

local.copy_to_disk(&s3, "reports/annual.pdf").await?;
local.move_to_disk(&s3, "reports/annual.pdf").to("archive/annual.pdf").await?;
```

<!-- Moving a file to another disk copies it, then deletes the original. If the copy fails, the original stays where it was. -->
別のディスクにファイルを移動すると、ファイルがコピーされ、その後で元のファイルが削除されます。コピーに失敗した場合、元のファイルは元の場所に残ります。

<a name="file-uploads"></a>
<!-- ### File uploads -->
### File uploads

<!-- Most files that your users send you, such as avatars and documents, arrive as uploads. Declare the upload as an `UploadedFile` field of a [validated form](validation.md#files), then call `store` with a directory. `store` saves the file in that directory under a random name, with an extension that matches its contents. It returns the file's path on the disk, for you to keep in your database: -->
アバターやドキュメントなど、ユーザーが送信するファイルのほとんどは、アップロードとして届きます。アップロードを [validated form](validation.md#files) の `UploadedFile` フィールドとして宣言し、ディレクトリを指定して `store` を呼び出します。`store` は、そのディレクトリにランダムな名前でファイルを保存し、内容に合った拡張子を付けます。ディスク上のファイルのパスが返されるので、データベースに保存できます。

```rust
use laravel::http::UploadedFile;
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
#[validate(authenticated)]
pub struct UpdateAvatar {
    #[validate(required, image, max_kilobytes = 2048)]
    avatar: UploadedFile,
}

pub async fn update(Valid(form): Valid<UpdateAvatar>) -> laravel::Result<Redirect> {
    let path = form.avatar.store("avatars").disk("public").await?;

    // Save the path on the user...

    Ok(Redirect::back())
}
```

<!-- Without `disk`, `store` uses the default disk. To choose the file's name, use `store_as`. This handler names each user's avatar after their ID: -->
`disk` を指定しない場合、`store` はデフォルトのディスクを使用します。ファイル名を指定するには、`store_as` を使用します。このハンドラーは、各ユーザーのアバターにそのユーザーの ID に基づく名前を付けます。

```rust
use laravel::auth::Authenticated;

pub async fn update(user: Authenticated<User>, Valid(form): Valid<UpdateAvatar>) -> laravel::Result<Redirect> {
    let extension = form.avatar.extension().unwrap_or("png");

    form.avatar
        .store_as("avatars", format!("{}.{extension}", user.id))
        .disk("public")
        .await?;

    Ok(Redirect::back())
}
```

<!-- `extension` comes from the file's bytes, not from the name the user gave it, so a user can't choose it. Once the `image` rule passes, it's always an image type, such as `png` or `jpg`. -->
`extension` は、ユーザーが付けた名前ではなくファイルのバイト列から取得されるため、ユーザーが選ぶことはできません。`image` ルールに合格すれば、必ず `png` や `jpg` などの画像形式になります。

<!-- Never pass the upload's `client_name` to `store_as`. The user chooses that name, so one user could name their upload after another user's avatar and replace it. [Requests](requests.md#files) describes the other details of an `UploadedFile`. -->
アップロードの `client_name` を `store_as` に渡してはいけません。その名前はユーザーが選ぶため、あるユーザーが別のユーザーのアバターと同じ名前をアップロードに付けて、置き換えてしまう可能性があります。[Requests](requests.md#files) では、`UploadedFile` のその他の詳細を説明しています。

<a name="deleting-files"></a>
<!-- ## Deleting files -->
## Deleting files

<!-- `delete` removes a file. Deleting a file that isn't there succeeds: -->
`delete` はファイルを削除します。存在しないファイルを削除しても成功します。

```rust
use laravel::storage;

storage::delete("avatars/1.png").await?;
```

<a name="directories"></a>
<!-- ## Directories -->
## Directories

<!-- `files` lists the files in a directory, and `all_files` also lists the files in its subdirectories. `directories` and `all_directories` list directories the same way. Each returns a stream of paths, which `try_collect` collects into a `Vec`: -->
`files` はディレクトリ内のファイルを一覧表示し、`all_files` はそのサブディレクトリ内のファイルも一覧表示します。`directories` と `all_directories` は同じ方法でディレクトリを一覧表示します。それぞれパスのストリームを返し、`try_collect` がそれを `Vec` に収集します:

```rust
use laravel::storage;
use laravel::stream::TryStreamExt;

let reports: Vec<String> = storage::files("reports")?.try_collect().await?;
```

<!-- `make_directory` creates a directory, and `delete_directory` deletes a directory with everything in it. -->
`make_directory` はディレクトリを作成し、`delete_directory` はディレクトリとその中にあるものをすべて削除します。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- `storage::fake` replaces a disk with an empty temporary directory for the rest of the test, even when the disk uses S3. Fake the disk at the start of the test, before any request uses it. This test uploads an avatar to the `store_as` handler from [File uploads](#file-uploads): -->
`storage::fake` は、ディスクが S3 を使用している場合でも、テストの残りの期間、そのディスクを空の一時ディレクトリに置き換えます。テストの開始時に、リクエストがディスクを使用する前に、ディスクをフェイクに置き換えてください。このテストは、[File uploads](#file-uploads) にある `store_as` ハンドラーにアバターをアップロードします:

```rust
use laravel::http::client::Attachment;
use laravel::model::create;
use laravel::storage;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_can_upload_an_avatar(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("public")?;

    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;

    app.post("/avatar")
        .acting_as(&user)
        .attach("avatar", Attachment::from_path("tests/fixtures/avatar.png"))
        .await
        .assert_redirect();

    disk.assert_exists(&format!("avatars/{}.png", user.id)).await;

    Ok(())
}
```

<!-- `assert_missing` checks that a file isn't there, and `assert_contents` checks a file's bytes. Each test's fake belongs to its own application, so tests that run at the same time never share files. [Testing](testing.md) describes how to send other kinds of request. -->
`assert_missing` はファイルが存在しないことを確認し、`assert_contents` はファイルのバイト列を確認します。各テストのフェイクはそれぞれのアプリケーションに属するため、同時に実行されるテスト間でファイルが共有されることはありません。[Testing](testing.md) では、ほかの種類のリクエストを送信する方法を説明しています。
