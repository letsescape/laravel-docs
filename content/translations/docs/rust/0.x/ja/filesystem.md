<!-- # File Storage -->
# File Storage

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [The public disk](#the-public-disk)
    - [Laravel Cloud Object Storage](#laravel-cloud-object-storage)
    - [S3-compatible disks](#s3-compatible-disks)
    - [Read-through disks](#read-through-disks)
- [Obtaining disk instances](#obtaining-disk-instances)
    - [On-demand disks](#on-demand-disks)
- [Retrieving files](#retrieving-files)
    - [Downloading files](#downloading-files)
    - [File URLs](#file-urls)
    - [Temporary URLs](#temporary-urls)
    - [File paths](#file-paths)
    - [File metadata](#file-metadata)
- [Storing files](#storing-files)
    - [Streaming large files](#streaming-large-files)
    - [Copying and moving files](#copying-and-moving-files)
    - [File uploads](#file-uploads)
- [Deleting files](#deleting-files)
- [Directories](#directories)
- [Custom drivers](#custom-drivers)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Applications store many kinds of files: user avatars, generated invoices, and nightly report exports. The `laravel::storage` module provides a unified API across local filesystems, [Laravel Cloud Object Storage](#laravel-cloud-object-storage), and S3-compatible object stores, so your code reads and writes files identically whether they live locally or in the cloud. -->
アプリケーションはユーザーアバター、生成した請求書、夜間のレポート出力など、多様なファイルを保存します。`laravel::storage` モジュールは、ローカルファイルシステム、[Laravel Cloud Object Storage](#laravel-cloud-object-storage)、S3互換オブジェクトストレージに共通のAPIを提供するため、ローカルでもクラウドでも同じコードでファイルを読み書きできます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Files live on named disks, where each disk maps to either a local directory or an S3-compatible bucket. The `FILESYSTEM_DISK` environment variable selects the default disk used by top-level functions in `laravel::storage`. Laravel configures three disks out of the box: -->
ファイルは名前付きディスクに保存され、各ディスクはローカルディレクトリまたはS3互換バケットに対応します。`FILESYSTEM_DISK` 環境変数は、`laravel::storage` のトップレベル関数で使用するデフォルトディスクを選択します。Laravelは標準で3つのディスクを構成します。

<!--
| Disk | Location | Access |
| --- | --- | --- |
| `local` | `storage/app/private` (default disk). | Your handlers and [temporary URLs](#temporary-urls). |
| `public` | `storage/app/public`. | Publicly downloadable from `/storage`. |
| `s3` | Bucket configured via `AWS_*` variables. | Controlled by your bucket policy. |
-->
| ディスク | 保存先 | アクセス |
| --- | --- | --- |
| `local` | `storage/app/private`（デフォルトディスク）。 | ハンドラーと[temporary URLs](#temporary-urls)。 |
| `public` | `storage/app/public`。 | `/storage`から誰でもダウンロード可能。 |
| `s3` | `AWS_*` 変数で設定されたバケット。 | バケットポリシーによって制御されます。 |

<!-- Most applications only need these built-in disks. To add another disk, create a `src/config/filesystems.rs` [configuration file](configuration.md#config-files) starting from `Filesystems::from_env` and register your disk. Local disk roots are resolved relative to your application's base path: -->
ほとんどのアプリケーションでは標準ディスクで十分です。別のディスクを追加するには、`Filesystems::from_env` を起点とする `src/config/filesystems.rs` の [configuration file](configuration.md#config-files) を作成して登録してください。ローカルディスクのルートは、アプリケーションのベースパスからの相対パスとして解決されます。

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

<!-- Register the module in `src/config/mod.rs`: -->
`src/config/mod.rs` にモジュールを登録してください。

```rust
mod filesystems;
```

<a name="the-public-disk"></a>
<!-- ### The public disk -->
### The public disk

<!-- The `public` disk stores files intended to be publicly accessible, like user avatars. Laravel serves its files directly at `/storage`, so a file stored at `avatars/1.png` is served at `https://example.com/storage/avatars/1.png`. -->
`public` ディスクには、ユーザーのアバターなど、一般公開を意図したファイルを保存します。Laravel はそのファイルを `/storage` で直接配信するため、`avatars/1.png` に保存されたファイルは `https://example.com/storage/avatars/1.png` で配信されます。

<!-- Custom local disks are not served over HTTP until you assign a mount path. With only a mount path, files can only be downloaded via [temporary URLs](#temporary-urls). Chain `.public()` to allow direct public downloads as well: -->
カスタムのローカルディスクは、マウントパスを割り当てるまで HTTP 経由で配信されません。マウントパスだけを指定した場合、ファイルは [temporary URLs](#temporary-urls) 経由でのみダウンロードできます。一般公開による直接ダウンロードも許可するには、`.public()` をチェーンします。

```rust
filesystems.add_disk(
    "images",
    LocalDisk::new("storage/app/images").mount("/images").public(),
);

filesystems.add_disk(
    "documents",
    LocalDisk::new("storage/app/documents").mount("/documents"),
);
```

<!-- With this configuration, a file stored at `banners/hero.png` on the `images` disk is served publicly at `https://example.com/images/banners/hero.png`, while files on the `documents` disk are only accessible under `/documents` via signed [temporary URLs](#temporary-urls). -->
この設定では、`images` ディスクの `banners/hero.png` に保存したファイルは `https://example.com/images/banners/hero.png` で公開されます。`documents` ディスクのファイルは `/documents` 配下の署名付き [temporary URLs](#temporary-urls) 経由でのみアクセスできます。

<!-- If one of your application routes matches the same path as a disk mount, your route takes precedence. -->
アプリケーションのルートがディスクのマウントと同じパスに一致する場合は、そのルートが優先されます。

<a name="laravel-cloud-object-storage"></a>
<!-- ### Laravel Cloud Object Storage -->
### Laravel Cloud Object Storage

<!-- When deploying to [Laravel Cloud](https://laravel.com/cloud), store uploaded and generated files in [Laravel Cloud Object Storage](https://laravel.com/cloud/docs/resources/object-storage) buckets instead of the local filesystem, since container disks are reset on each deploy and aren't shared across instances. Laravel Cloud Object Storage works out of the box with no extra Cargo features or AWS SDK dependency. -->
[Laravel Cloud](https://laravel.com/cloud) にデプロイする場合は、アップロードされたファイルや生成されたファイルを、ローカルファイルシステムではなく [Laravel Cloud Object Storage](https://laravel.com/cloud/docs/resources/object-storage) のバケットに保存してください。コンテナのディスクはデプロイのたびにリセットされ、インスタンス間で共有されないためです。Laravel Cloud Object Storage は、追加の Cargo フィーチャーや AWS SDK への依存なしで、そのまま利用できます。

<!-- When you attach a bucket to an environment in the Laravel Cloud dashboard, Laravel registers it automatically under the disk name you chose. That replaces any built-in disk with the same name (like `local` or `public`), so your application can keep using local disks in development and switch to Cloud buckets in production without changing your code. If you mark a bucket as the environment's default disk in the dashboard, top-level `laravel::storage` calls target that bucket automatically. -->
Laravel Cloud ダッシュボードで環境にバケットを接続すると、Laravel は選択したディスク名でそのバケットを自動的に登録します。これにより、同じ名前の組み込みディスク（`local` や `public` など）が置き換えられるため、アプリケーションは開発時にはローカルディスクを使い続け、本番環境ではコードを変更せずに Cloud バケットに切り替えられます。ダッシュボードでバケットを環境のデフォルトディスクに指定すると、トップレベルの `laravel::storage` 呼び出しは自動的にそのバケットを対象とします。

<!-- A bucket's visibility applies to all of its files. Files in a public bucket have [public URLs](#file-urls) served from the bucket's public domain, while files in a private bucket are only accessible through signed [temporary URLs](#temporary-urls) (valid for up to seven days). If your application stores both public and private files, attach a private bucket as the default disk and a public bucket named `public`. -->
バケットの公開設定は、そのバケット内のすべてのファイルに適用されます。公開バケット内のファイルには、バケットの公開ドメインから配信される [public URLs](#file-urls) があります。一方、非公開バケット内のファイルには、署名付きの [temporary URLs](#temporary-urls)（有効期間は最大7日間）を通じてのみアクセスできます。アプリケーションで公開ファイルと非公開ファイルの両方を保存する場合は、非公開バケットをデフォルトディスクとして接続し、`public` という名前の公開バケットを接続してください。

<!-- To connect to a Laravel Cloud bucket from outside Laravel Cloud (for example, during local development), register a `LaravelCloudDisk` in `src/config/filesystems.rs` using the bucket name, endpoint, and access keys from the dashboard (omit `.public_url(..)` for a private bucket): -->
Laravel Cloud の外部から Laravel Cloud バケットに接続するには（たとえばローカル開発時）、ダッシュボードのバケット名、エンドポイント、アクセスキーを使用して、`src/config/filesystems.rs` に `LaravelCloudDisk` を登録します（非公開バケットの場合は `.public_url(..)` を省略します）。

```rust
// src/config/filesystems.rs
use laravel::config::filesystems::LaravelCloudDisk;

filesystems.add_disk(
    "avatars",
    LaravelCloudDisk::new(
        "avatars",
        env.get::<String>("CLOUD_BUCKET_ENDPOINT").unwrap_or_default(),
        env.get::<String>("CLOUD_BUCKET_KEY").unwrap_or_default(),
        env.get::<String>("CLOUD_BUCKET_SECRET").unwrap_or_default(),
    )
    .public_url("https://avatars.laravel.cloud"),
);
```

<a name="s3-compatible-disks"></a>
<!-- ### S3-compatible disks -->
### S3-compatible disks

<!-- To store files in Amazon S3 or any S3-compatible object store, enable Laravel's `s3` Cargo feature: -->
Amazon S3またはS3互換のオブジェクトストアにファイルを保存するには、LaravelのCargo機能`s3`を有効にします。

```shell
cargo add laravel-rust --features s3
```

<!-- Next, set the `AWS_*` variables in your `.env` file. If you omit the access key and secret, the disk falls back to the AWS SDK's default credential chain, such as an EC2 or ECS IAM role: -->
次に `.env` の `AWS_*` 変数を設定してください。アクセスキーとシークレットを省略すると、EC2やECSのIAMロールなど、AWS SDKのデフォルト認証情報チェーンが使われます。

```ini
FILESYSTEM_DISK=s3

AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret
AWS_DEFAULT_REGION=us-east-1
AWS_BUCKET=your-bucket
```

<!-- The `s3` disk works with any S3-compatible service, including Cloudflare R2, DigitalOcean Spaces, and MinIO. Set `AWS_ENDPOINT` to your provider's endpoint, and enable `AWS_USE_PATH_STYLE_ENDPOINT` for providers like MinIO that require path-style URLs: -->
`s3` ディスクは、Cloudflare R2、DigitalOcean Spaces、MinIO を含む、あらゆる S3 互換サービスで動作します。`AWS_ENDPOINT` をプロバイダーのエンドポイントに設定し、MinIO のようにパス形式の URL を必要とするプロバイダーでは `AWS_USE_PATH_STYLE_ENDPOINT` を有効にしてください。

```ini
AWS_ENDPOINT=https://objects.example.com
AWS_USE_PATH_STYLE_ENDPOINT=true
AWS_URL=https://cdn.example.com
```

<!-- `AWS_URL` sets the base URL for [public file URLs](#file-urls), for example a CDN domain. Your bucket's policy controls whether files are publicly readable; Laravel never alters object ACLs, so generating a public URL for a private bucket does not expose the file. -->
`AWS_URL` は、[public file URLs](#file-urls) のベース URL（たとえば CDN ドメイン）を設定します。ファイルを一般公開で読み取り可能にするかどうかは、バケットのポリシーによって制御されます。Laravel はオブジェクトの ACL を一切変更しないため、非公開バケットの公開 URL を生成しても、ファイルが公開されることはありません。

<!-- Set `AWS_PREFIX` to store files under a prefix. With `AWS_PREFIX=team`, writing `reports/may.pdf` creates the object `team/reports/may.pdf`. Public and temporary URLs include `team/`, while listings return `reports/may.pdf`. -->
ファイルをプレフィックスの下に保存するには、`AWS_PREFIX`を設定します。`AWS_PREFIX=team`の場合、`reports/may.pdf`を書き込むとオブジェクト`team/reports/may.pdf`が作成されます。公開URLと一時URLには`team/`が含まれますが、一覧では`reports/may.pdf`が返されます。

<!-- To configure another disk, add an `S3Disk` in `src/config/filesystems.rs`: -->
別のディスクを設定するには、`src/config/filesystems.rs`に`S3Disk`を追加します。

```rust
use laravel::config::filesystems::S3Disk;

filesystems.add_disk(
    "documents",
    S3Disk::new("acme-documents", "eu-west-1")
        .prefix("team")
        .credentials(
            env.get::<String>("DOCS_AWS_ACCESS_KEY_ID").unwrap_or_default(),
            env.get::<String>("DOCS_AWS_SECRET_ACCESS_KEY").unwrap_or_default(),
        )
        .endpoint("https://objects.example.com")
        .path_style()
        .public_url("https://documents.example.com"),
);
```

<a name="s3-timeouts"></a>
<!-- #### Timeouts -->
#### Timeouts

<!-- By default, an S3 disk waits up to 3.1 seconds to open a connection, and once connected it has no request timeout. To cap how long S3 operations can wait, chain `connect_timeout` and `timeout` onto your `S3Disk` configuration: -->
デフォルトでは、S3ディスクは接続を開くまで最大3.1秒待機し、接続後のリクエストにはタイムアウトがありません。S3操作の待機時間に上限を設けるには、`S3Disk`の設定に`connect_timeout`と`timeout`をチェーンします。

```rust
use laravel::config::filesystems::S3Disk;
use laravel::time::ToSpan;

filesystems.add_disk(
    "documents",
    S3Disk::new("acme-documents", "eu-west-1")
        .connect_timeout(5.seconds())
        .timeout(30.seconds()),
);
```

<!-- The `timeout` limit applies to each individual request attempt (the AWS SDK retries timed-out attempts automatically) and includes the time spent uploading a file's contents, so choose a value large enough for your biggest uploads. -->
`timeout`の上限は個々のリクエストの試行ごとに適用され（AWS SDKはタイムアウトした試行を自動的に再試行します）、ファイルの内容のアップロードにかかる時間も含まれます。そのため、最も大きなファイルのアップロードに十分な値を選んでください。

<a name="s3-encryption-and-storage-class"></a>
<!-- #### Encryption and storage class -->
#### Encryption and storage class

<!-- If your bucket's policy rejects uploads that don't request server-side encryption, every write from a default S3 disk fails with `AccessDenied`. To request encryption for every file a disk stores, chain `server_side_encryption` onto your `S3Disk` configuration. You may also choose the KMS key that encrypts the files, and a cheaper storage class for files you rarely read: -->
バケットのポリシーがサーバー側の暗号化を要求しないアップロードを拒否する場合、デフォルトの S3 ディスクからの書き込みはすべて `AccessDenied` エラーで失敗します。ディスクに保存するすべてのファイルの暗号化を要求するには、`S3Disk` の設定に `server_side_encryption` をチェーンします。ファイルの暗号化に使用する KMS キーや、読み取り頻度の低いファイル向けのより安価なストレージクラスを選択することもできます:

```rust
use laravel::config::filesystems::S3Disk;

filesystems.add_disk(
    "uploads",
    S3Disk::new("acme-uploads", "eu-west-1")
        .server_side_encryption("aws:kms")
        .kms_key_id("alias/uploads")
        .bucket_key_enabled()
        .storage_class("STANDARD_IA"),
);
```

<!-- If you'd rather use keys that S3 manages, pass `AES256` to `server_side_encryption` and leave out `kms_key_id` and `bucket_key_enabled`. The `bucket_key_enabled` method turns on an S3 Bucket Key, which lowers your KMS costs by making fewer requests to KMS. -->
S3 が管理するキーを使用する場合は、`server_side_encryption` に `AES256` を渡し、`kms_key_id` と `bucket_key_enabled` を省略します。`bucket_key_enabled` メソッドは S3 Bucket Key を有効にします。これにより、KMS へのリクエストが減り、KMS のコストを削減できます。

<!-- The disk applies these options to the files it writes and copies, and to [temporary upload URLs](#temporary-urls). For those URLs, the options are part of `upload.headers`, so S3 rejects an upload that leaves them out. -->
ディスクは、書き込みおよびコピーするファイルと、[temporary upload URLs](#temporary-urls)にこれらのオプションを適用します。これらの URL では、オプションは `upload.headers` の一部であるため、オプションを省いたアップロードは S3 に拒否されます。

<a name="s3-client"></a>
<!-- #### Using the S3 client -->
#### Using the S3 client

<!-- S3 can do more than a disk has methods for, such as changing the `Cache-Control` header of a file you've already uploaded. For these requests, call `s3_bucket` to get the disk's own AWS SDK client along with its bucket name. The `key` method turns a path on the disk into an object key, including the disk's prefix. Import SDK types from `laravel::storage::aws_sdk_s3` so your code always matches the version of the SDK that Laravel uses: -->
S3 では、アップロード済みのファイルの `Cache-Control` ヘッダの変更など、ディスクに対応するメソッドがない操作も実行できます。このようなリクエストでは、`s3_bucket` を呼び出して、ディスク固有の AWS SDK クライアントとバケット名を取得します。`key` メソッドは、ディスク上のパスをディスクのプレフィックスを含むオブジェクトキーに変換します。コードが常に Laravel の使用する SDK のバージョンと一致するように、SDK の型を `laravel::storage::aws_sdk_s3` からインポートします:

```rust
use laravel::storage;
use laravel::storage::aws_sdk_s3::types::{
    MetadataDirective, ServerSideEncryption, StorageClass,
};

let uploads = storage::disk("uploads")?.s3_bucket().await?;

let key = uploads.key("photos/hero.jpg")?;

uploads
    .client
    .copy_object()
    .bucket(&uploads.bucket)
    .key(&key)
    .copy_source(format!("{}/{key}", uploads.bucket))
    .metadata_directive(MetadataDirective::Replace)
    .cache_control("max-age=31536000")
    .content_type("image/jpeg")
    .server_side_encryption(ServerSideEncryption::AwsKms)
    .ssekms_key_id("alias/uploads")
    .storage_class(StorageClass::StandardIa)
    .send()
    .await?;
```

<!-- The client sends exactly the request you build, without the disk's encryption and storage class. This example sets them again, along with the content type, because S3 doesn't keep them when it replaces a file's metadata. S3 also expects `copy_source` to be URL-encoded, so encode the key if your paths contain spaces or other special characters. -->
クライアントは、ディスクの暗号化とストレージクラスを適用せず、構築したリクエストをそのまま送信します。S3 はファイルのメタデータを置き換える際にこれらを保持しないため、この例ではコンテンツタイプとともに再設定しています。また、S3 は `copy_source` が URL エンコードされていることを期待するため、パスにスペースやその他の特殊文字が含まれる場合はキーをエンコードしてください。

<!-- The `s3_bucket` method returns an error for disks that aren't on S3, including a [fake](#testing) disk in your tests. -->
`s3_bucket` メソッドは、テスト内の偽のディスク（[fake](#testing)）を含む、S3 上にないディスクに対してエラーを返します。

<a name="read-through-disks"></a>
<!-- ### Read-through disks -->
### Read-through disks

<!-- When migrating files from one disk to another (for example, moving from local storage to S3), a read-through disk lets your application stay online during the transition. Reads check the primary disk first and fall back to the secondary disk on a miss, while writes always target the primary disk: -->
あるディスクから別のディスクへファイルを移行する場合（たとえば、ローカルストレージからS3へ移行する場合）、リードスルーディスクを使うと、移行中もアプリケーションをオンラインのまま維持できます。読み取りでは最初にプライマリディスクを確認し、見つからなければセカンダリディスクにフォールバックします。一方、書き込みは常にプライマリディスクを対象とします。

```rust
use laravel::config::filesystems::ReadThroughDisk;

filesystems.add_disk("uploads", ReadThroughDisk::new("s3", "local"));
```

<!-- By default, when a read hits the fallback disk, Laravel copies the file to the primary disk so future reads are served from there. If that promotion copy fails, the read still succeeds unless you chain `.throw_on_promotion_failure()`. To disable automatic promotion altogether, chain `.without_promotion()`. -->
読み取りがフォールバックディスクで見つかった場合、デフォルトではLaravelがプライマリにコピーし、次回以降はそこから読み取ります。昇格コピーに失敗しても、`.throw_on_promotion_failure()` をチェーンしていなければ読み取りは成功します。自動昇格を無効にするには `.without_promotion()` をチェーンしてください。

<!-- Deleting a file removes it from both disks so stale copies cannot resurface from the fallback. -->
ファイルを削除すると両方のディスクから削除され、古いコピーがフォールバックから再出現することを防ぎます。

<a name="obtaining-disk-instances"></a>
<!-- ## Obtaining disk instances -->
## Obtaining disk instances

<!-- Top-level functions in `laravel::storage` operate on your default disk. For example, this handler writes a CSV report to the default disk: -->
`laravel::storage` のトップレベル関数はデフォルトディスクで動作します。たとえば次のハンドラーは、デフォルトディスクにCSVレポートを書き込みます。

```rust
use laravel::prelude::*;
use laravel::storage;

pub async fn store() -> laravel::Result<Redirect> {
    storage::put("reports/monthly.csv", "name,total\nTaylor,42\n").await?;

    Ok(Redirect::back())
}
```

<!-- To target a specific disk, pass its name to `storage::disk`, which returns a disk handle with the same methods: -->
特定のディスクを使うには `storage::disk` に名前を渡してください。同じメソッドを持つディスクハンドルが返されます。

```rust
storage::disk("s3")?
    .put("reports/monthly.csv", "name,total\nTaylor,42\n")
    .await?;
```

<!-- Storage functions work anywhere your application runs, including handlers, console commands, and queued jobs. Paths are relative to the disk's root, so `reports/monthly.csv` on the `local` disk maps to `storage/app/private/reports/monthly.csv`. Paths starting with `/` or containing `..` segments are rejected with `storage::InvalidPath`. -->
ストレージ関数はハンドラー、コンソールコマンド、キュージョブなど、どこでも使えます。パスはディスクルートからの相対パスで、`local` ディスクの `reports/monthly.csv` は `storage/app/private/reports/monthly.csv` に対応します。`/` で始まるパスや `..` セグメントを含むパスは `storage::InvalidPath` で拒否されます。

<a name="on-demand-disks"></a>
<!-- ### On-demand disks -->
### On-demand disks

<!-- When you need a disk that isn't defined in your configuration (for instance, a directory passed to a console command), build one dynamically with `storage::build`: -->
設定で定義されていないディスクが必要な場合（たとえば、コンソールコマンドに渡されたディレクトリ）、`storage::build`を使って動的に構築します。

```rust
use laravel::config::filesystems::LocalDisk;
use laravel::storage;

let imports = storage::build(LocalDisk::new("/var/imports"))?;

let orders = imports.get("orders.csv").await?;
```

<!-- On-demand local disks are not registered as HTTP mounts and cannot generate URLs, though they can still serve [downloads](#downloading-files). On-demand S3 and custom disks can generate public and temporary URLs when their driver supports them. -->
オンデマンドのローカルディスクはHTTPマウントとして登録されず、URLを生成できませんが、[downloads](#downloading-files)を提供することはできます。オンデマンドのS3ディスクとカスタムディスクは、ドライバが対応していれば公開URLと一時URLを生成できます。

<a name="retrieving-files"></a>
<!-- ## Retrieving files -->
## Retrieving files

<!-- Use `storage::get` to read a file's bytes, or `storage::json` to deserialize a JSON file into any type implementing `Deserialize`: -->
ファイルのバイト列を読むには `storage::get`、JSONを `Deserialize` 実装型へデシリアライズするには `storage::json` を使ってください。

```rust
use laravel::storage;
use serde::Deserialize;

#[derive(Deserialize)]
struct Settings {
    theme: String,
    notifications: bool,
}

let contents = storage::get("reports/monthly.csv").await?;

let settings: Settings = storage::json("settings.json").await?;
```

<!-- Because `get` and `json` buffer the entire file in memory, they reject files larger than 8 MiB with `storage::TooLarge`. For larger files, raise the limit with `get_with_limit` or stream the file in chunks with `read_stream`: -->
`get` と `json` はファイル全体をメモリに保持するため、8MiBを超えるファイルを `storage::TooLarge` で拒否します。大きなファイルには `get_with_limit` で制限を上げるか、`read_stream` でチャンク単位にストリーミングしてください。

```rust
use laravel::storage;
use laravel::stream::TryStreamExt;

let contents = storage::get_with_limit("exports/orders.csv", 32 * 1024 * 1024)
    .await?;

let mut file = storage::read_stream("exports/orders.csv").await?;

while let Some(chunk) = file.stream.try_next().await? {
    // Process each chunk of bytes...
}
```

<!-- Check whether a file exists with `storage::exists` or `storage::missing`: -->
`storage::exists` または `storage::missing` でファイルの有無を確認してください。

```rust
if storage::exists("reports/monthly.csv").await? {
    // ...
}
```

<!-- Reading a missing file returns `storage::NotFound`. Returning that error directly from a handler produces a `500` response, since missing internal files usually indicate a bug. When a request specifies the filename, convert `NotFound` into a `404`: -->
存在しないファイルを読むと `storage::NotFound` が返ります。内部ファイルの欠落は通常バグを示すため、このエラーをハンドラーから直接返すと `500` になります。リクエストがファイル名を指定している場合は、`NotFound` を `404` に変換してください。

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

<!-- Return `storage::download` from a handler to prompt the browser to save a file. By default, the browser uses the path's filename; chain `.name(..)` to customize it. To display a file inline in the browser (like a PDF or image), use `storage::response` instead. Both return `404` if the file does not exist: -->
ハンドラーから`storage::download`を返すと、ブラウザーにファイルの保存を促します。デフォルトでは、ブラウザーはパスのファイル名を使用します。カスタマイズするには、`.name(..)`をチェーンします。ファイル（PDFや画像など）をブラウザー内でインライン表示するには、代わりに`storage::response`を使用します。どちらもファイルが存在しない場合は`404`を返します。

```rust
use laravel::prelude::*;
use laravel::storage::{self, FileResponse};

use crate::models::User;

pub async fn invoice(
    user: Authenticated<User>,
    Params(id): Params<u64>,
) -> laravel::Result<FileResponse> {
    // Verify that the user is authorized to view this invoice...

    Ok(storage::download(&format!("invoices/{id}.pdf"))?.name("Invoice.pdf"))
}
```

<!-- Because downloads pass through your handler, you can authorize every request. Use `download` for private files like invoices rather than exposing a public URL. -->
ダウンロードはハンドラーを経由するため、すべてのリクエストで認可を行えます。請求書などの非公開ファイルには、公開URLを公開するのではなく、`download`を使用してください。

<a name="file-urls"></a>
<!-- ### File URLs -->
### File URLs

<!-- Call `url` to get a file's public URL on the `public` disk, a custom local disk marked with `.public()`, a public Laravel Cloud bucket, or an S3 disk: -->
`public` ディスク、`.public()` 指定のカスタムローカルディスク、公開Laravel Cloudバケット、S3ディスクの公開URLを取得するには、`url` を呼び出してください。

```rust
use laravel::storage;

let url = storage::disk("public")?.url("avatars/1.png").await?;
```

<!-- On the `public` disk, this returns `https://example.com/storage/avatars/1.png`. On a public Laravel Cloud bucket, it returns a URL under the bucket's public domain. On an S3 disk, it uses `AWS_URL` if configured, or the bucket's URL otherwise. -->
`public` ディスクでは `https://example.com/storage/avatars/1.png` を返します。公開Laravel Cloudバケットでは公開ドメイン配下のURLを返します。S3では `AWS_URL` があればそれを、なければバケットURLを使います。

<a name="temporary-urls"></a>
<!-- ### Temporary URLs -->
### Temporary URLs

<!-- To grant time-limited access to a private file, generate a signed temporary URL: -->
非公開ファイルへの期限付きアクセスを許可するには、署名付き一時URLを生成してください。

```rust
use laravel::prelude::*;
use laravel::storage;

let url = storage::temporary_url("invoices/1.pdf", 5.minutes()).await?;
```

<!-- On a local disk, Laravel signs the URL with `APP_KEY` and serves it from the disk's [mount](#the-public-disk). On S3 and Laravel Cloud, the presigned URL directs the browser straight to your bucket. -->
ローカルディスクではLaravelが `APP_KEY` で署名し、ディスクの [mount](#the-public-disk) から提供します。S3とLaravel Cloudでは、署名済みURLがブラウザーを直接バケットへ誘導します。

<!-- To generate a temporary URL that tells the browser to download the file instead of displaying it, call `temporary_url` on a `storage::download` response. You may also use `name` to suggest a filename and `content_type` to set the file's MIME type: -->
ファイルを表示する代わりにダウンロードするようブラウザに指示する一時URLを生成するには、`storage::download`レスポンスで`temporary_url`を呼び出します。また、`name`でファイル名を提案し、`content_type`でファイルのMIMEタイプを設定することもできます。

```rust
let url = storage::download("invoices/1.pdf")?
    .name("Invoice.pdf")
    .content_type("application/pdf")
    .temporary_url(5.minutes())
    .await?;
```

<!-- For an inline preview, use `storage::response("invoices/1.pdf")?` instead. -->
インラインプレビューには、代わりに`storage::response("invoices/1.pdf")?`を使用します。

<!-- You can also let browsers upload directly to a disk (avoiding routing large files like videos through your application server on S3 or Laravel Cloud) using `temporary_upload_url`, which returns the signed URL, HTTP method, and required headers: -->
`temporary_upload_url` を使うとブラウザーからディスクへ直接アップロードできます。S3やLaravel Cloudで動画などの大きなファイルがアプリケーションサーバーを経由するのを避けられます。署名付きURL、HTTPメソッド、必要なヘッダーが返されます。

```rust
let upload = storage::temporary_upload_url("incoming/video.mp4", 5.minutes()).await?;

// Send upload.url, upload.method, and upload.headers to the browser...
```

<!-- To require the browser to send a particular `Content-Type` header, use `temporary_upload_url_with_type`: -->
ブラウザに特定の`Content-Type`ヘッダの送信を要求するには、`temporary_upload_url_with_type`を使用します。

```rust
let upload = storage::temporary_upload_url_with_type(
    "incoming/video.mp4", 5.minutes(), "video/mp4",
).await?;
```

<!-- This URL requires the `Content-Type: video/mp4` header, but a client can send that header even when uploading a text file. If your application only accepts MP4 videos, validate the uploaded file before processing it. -->
このURLには`Content-Type: video/mp4`ヘッダが必要ですが、クライアントはテキストファイルをアップロードする場合でもそのヘッダを送信できます。アプリケーションがMP4動画のみを受け付ける場合は、処理する前にアップロードされたファイルをバリデーションしてください。

<a name="file-paths"></a>
<!-- ### File paths -->
### File paths

<!-- Some tools only work with a real file on disk, like an image library or a command-line program. On a local disk, the `path` method returns where a file lives on the filesystem, and an empty path returns the disk's root. It returns `None` for non-local disks like S3, Laravel Cloud, or custom drivers, where you should read the file's bytes instead: -->
画像ライブラリやコマンドラインプログラムなど、一部のツールはディスク上の実際のファイルでしか動作しません。ローカルディスクでは、`path`メソッドはファイルシステム上のファイルの場所を返し、空のパスを指定するとディスクのルートを返します。S3、Laravel Cloud、カスタムドライバなどの非ローカルディスクでは`None`を返すため、代わりにファイルのバイトを読み取る必要があります。

```rust
use laravel::storage;

if let Some(path) = storage::disk("local")?.path("imports/orders.csv")? {
    // Hand `path` to a program that reads files...
}
```

<!-- The `storage::path` function does the same for the default disk. -->
`storage::path` 関数は、デフォルトディスクに対して同じ処理を行います。

<!-- A [read-through disk](#read-through-disks) returns its primary disk's path, even for a file that so far exists only on its fallback, and a [fake](#testing) disk returns a path inside its temporary directory. Neither the file nor its parent directories have to exist yet, so make sure the directory exists (for example with `make_directory`) before handing the path to a program that writes to it. Laravel's own reads and writes refuse a symbolic link that leads outside the disk's root, but a program you hand the path to follows it. -->
[read-through disk](#read-through-disks) は、これまでフォールバックにしか存在しないファイルについても、プライマリディスクのパスを返します。また、[fake](#testing) ディスクは一時ディレクトリ内のパスを返します。ファイルもその親ディレクトリもまだ存在している必要はないため、書き込みを行うプログラムにパスを渡す前に、ディレクトリが存在することを確認してください（例えば `make_directory` を使用します）。Laravel 自体の読み取りと書き込みは、ディスクのルート外につながるシンボリックリンクを拒否しますが、パスを渡されたプログラムはそのリンクをたどります。

<a name="file-metadata"></a>
<!-- ### File metadata -->
### File metadata

<!-- Use `size`, `last_modified`, and `mime_type` to inspect individual attributes, or `metadata` to retrieve all three in one call: -->
個々の属性は `size`、`last_modified`、`mime_type` で、3つを一度に取得するには `metadata` を使ってください。

```rust
use laravel::storage;

let bytes = storage::size("reports/monthly.csv").await?;
let modified = storage::last_modified("reports/monthly.csv").await?;
let mime_type = storage::mime_type("reports/monthly.csv").await?;

let metadata = storage::metadata("reports/monthly.csv").await?;

let size = metadata.size;
let content_type = metadata.content_type;
let last_modified = metadata.last_modified;
```

<!-- Because MIME types are inferred from the filename or reported by the storage backend rather than inspecting file bytes, do not rely on `mime_type` for security validation. -->
MIMEタイプはファイルのバイト列を調べず、ファイル名やストレージバックエンドの報告値から推定するため、セキュリティ検証で `mime_type` に依存しないでください。

<a name="storing-files"></a>
<!-- ## Storing files -->
## Storing files

<!-- Use `storage::put` to write a file, replacing any existing file at that path. It accepts owned or borrowed strings and byte slices. For example, this stores a CSV string and an avatar fetched via the [HTTP client](http-client.md): -->
`storage::put` は指定パスの既存ファイルを置き換えて書き込みます。所有または借用した文字列とバイトスライスを受け付けます。次の例ではCSV文字列と [HTTP client](http-client.md) で取得したアバターを保存します。

```rust
use laravel::http::client;
use laravel::storage;

storage::put("reports/monthly.csv", "name,total\nTaylor,42\n").await?;

let avatar = client::get("https://example.com/avatars/taylor.png")
    .ensure_successful()
    .await?;

storage::put("avatars/1.png", avatar.bytes()).await?;
```

<a name="streaming-large-files"></a>
<!-- ### Streaming large files -->
### Streaming large files

<!-- `put` holds the full file in memory. For large files such as videos or database exports, use `write_stream` to stream chunks directly to storage as they arrive: -->
`put` はファイル全体をメモリに保持します。動画やデータベースのエクスポートなど大きなファイルは、`write_stream` でチャンクの到着に合わせて直接保存してください。

```rust
use laravel::http::client;
use laravel::storage;

let export = client::get("https://partner.example.com/exports/orders.csv")
    .stream()
    .await?;

storage::disk("s3")?
    .write_stream("exports/orders.csv", export.chunks())
    .await?;
```

<!-- To stream a file out of storage in chunks, call `read_stream`. Its `stream` field yields the file's bytes, which you can pipe directly into `write_stream` on another disk. -->
ストレージからチャンク単位で読み出すには `read_stream` を呼び出します。`stream` フィールドがファイルのバイト列を生成し、別ディスクの `write_stream` に直接渡せます。

<a name="copying-and-moving-files"></a>
<!-- ### Copying and moving files -->
### Copying and moving files

<!-- Use `copy` and `move_to` to copy or move files within a single disk, or `copy_to_disk` and `move_to_disk` to transfer files across disks (`copy_to_disk_as` and `move_to_disk_as` store the file at a different path on the destination disk): -->
同一ディスク内のコピーや移動には `copy` と `move_to`、ディスク間の転送には `copy_to_disk` と `move_to_disk` を使ってください（`copy_to_disk_as` と `move_to_disk_as` は宛先ディスクの別パスに保存します）。

```rust
use laravel::storage;

storage::copy("reports/annual.pdf", "archive/annual.pdf").await?;

let local = storage::disk("local")?;
let s3 = storage::disk("s3")?;

local.copy_to_disk(&s3, "reports/annual.pdf").await?;

local.move_to_disk_as(&s3, "reports/annual.pdf", "archive/annual.pdf").await?;
```

<!-- Moving a file across disks copies it first and deletes the original only if the copy succeeds. -->
ディスク間の移動では、先にコピーし、成功した場合にのみ元のファイルを削除します。

<a name="file-uploads"></a>
<!-- ### File uploads -->
### File uploads

<!-- User uploads (avatars, documents, and so on) arrive as `UploadedFile` fields on a [validated form](validation.md#files). Call `.store(directory)` to save the file under a randomly generated filename with an extension derived from its contents. `store` returns the stored path so you can persist it in your database: -->
ユーザーがアップロードしたファイル（アバター、ドキュメントなど）は、[validated form](validation.md#files)の`UploadedFile`フィールドとして届きます。`.store(directory)`を呼び出すと、ランダムに生成されたファイル名と、内容から判定された拡張子でファイルを保存します。`store`は保存先のパスを返すため、データベースに永続化できます。

```rust
use laravel::http::UploadedFile;
use laravel::prelude::*;

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateAvatar {
    #[validate(required, image, max_kilobytes(2048))]
    avatar: UploadedFile,
}

pub async fn update(Valid(form): Valid<UpdateAvatar>) -> laravel::Result<Redirect> {
    let path = form.avatar.store("avatars").disk("public").await?;

    // Save the path on the user...

    Ok(Redirect::back())
}
```

<!-- Omitting `.disk(..)` writes to your default disk. To choose the filename yourself, use `store_as`. For example, this handler names each avatar after the user's ID: -->
`.disk(..)` を省略するとデフォルトディスクに保存します。ファイル名を指定するには `store_as` を使ってください。次の例はユーザーIDをアバターの名前にします。

```rust
use laravel::prelude::*;

use crate::models::User;

pub async fn update(
    user: Authenticated<User>,
    Valid(form): Valid<UpdateAvatar>,
) -> laravel::Result<Redirect> {
    let extension = form.avatar.extension().unwrap_or("png");

    form.avatar
        .store_as("avatars", format!("{}.{extension}", user.id))
        .disk("public")
        .await?;

    Ok(Redirect::back())
}
```

<!-- `extension()` inspects the file's contents rather than the client-supplied filename, so after the `image` validation rule passes, it is guaranteed to be a valid image extension like `png` or `jpg`. -->
`extension()`はクライアントが指定したファイル名ではなく、ファイルの内容を検査するため、`image`バリデーションルールを通過した後は、`png`や`jpg`などの有効な画像の拡張子であることが保証されます。

<!-- Never pass `client_name` to `store_as`, since users control that value and could overwrite another user's file. To learn more about inspecting uploaded files, check out the [file uploads](requests.md#files) section of the requests guide. -->
`client_name`を`store_as`に渡してはいけません。その値はユーザーが制御でき、別のユーザーのファイルを上書きする可能性があるためです。アップロードされたファイルの検査について詳しくは、リクエストガイドの[file uploads](requests.md#files)セクションを参照してください。

<a name="deleting-files"></a>
<!-- ## Deleting files -->
## Deleting files

<!-- Use `storage::delete` to remove a file. Deleting a path that does not exist succeeds without error: -->
ファイルの削除には `storage::delete` を使ってください。存在しないパスの削除もエラーなく成功します。

```rust
use laravel::storage;

storage::delete("avatars/1.png").await?;
```

<!-- To delete several files at once, pass their paths to `delete_many`. On S3 and Laravel Cloud disks, each request deletes up to 1,000 files: -->
複数のファイルを一度に削除するには、それらのパスを `delete_many` に渡します。S3 と Laravel Cloud のディスクでは、各リクエストで最大 1,000 個のファイルを削除します:

```rust
storage::delete_many([
    "reports/january.csv", 
    "reports/february.csv"
]).await?;
```

<!-- If some of the files can't be deleted, Laravel still deletes the others and returns a `storage::DeleteFailed` error, which lists each remaining path and the reason: -->
一部のファイルを削除できない場合でも、Laravel は残りのファイルを削除し、削除されなかった各パスとその理由を一覧表示する `storage::DeleteFailed` エラーを返します:

```rust
use laravel::storage::{self, DeleteFailed};

if let Err(error) = storage::delete_many(&paths).await {
    let Some(failed) = error.downcast_ref::<DeleteFailed>() else {
        return Err(error);
    };

    for (path, reason) in failed.failures() {
        tracing::warn!("{path} is still on the disk: {reason:#}");
    }
}
```

<a name="directories"></a>
<!-- ## Directories -->
## Directories

<!-- Use `files` to list files in a directory and `all_files` to include files in nested subdirectories. Similarly, `directories` and `all_directories` list subdirectories and nested subdirectories. Each returns a stream of paths that you can collect with `try_collect`: -->
ディレクトリ内のファイル一覧には `files`、ネストしたサブディレクトリも含めるには `all_files` を使います。同様に `directories` と `all_directories` はサブディレクトリとネストしたサブディレクトリを列挙します。どちらも `try_collect` で収集できるパスのストリームを返します。

```rust
use laravel::storage;
use laravel::stream::TryStreamExt;

let reports: Vec<String> = storage::files("reports")?.try_collect().await?;
```

<!-- Use `make_directory` to create a directory along with any missing parent directories; if the directory already exists, it succeeds without error. Use `delete_directory` to delete a directory along with all of its contents: -->
`make_directory` は不足する親ディレクトリもまとめて作成し、既存の場合もエラーなく成功します。ディレクトリとその全内容を削除するには `delete_directory` を使ってください。

```rust
storage::make_directory("reports/2026").await?;

storage::delete_directory("reports/2025").await?;
```

<a name="custom-drivers"></a>
<!-- ## Custom drivers -->
## Custom drivers

<!-- To store files in a backend without a built-in driver, such as Google Cloud Storage, Azure Blob Storage, or SFTP, implement the `laravel::storage::Driver` trait. Laravel validates paths, applies read limits, serves downloads, and coordinates [read-through disks](#read-through-disks) for you, so your driver only needs to implement six core operations: -->
Google Cloud Storage、Azure Blob Storage、SFTPなど、組み込みドライバのないバックエンドにファイルを保存するには、`laravel::storage::Driver`トレイトを実装します。Laravelがパスのバリデーション、読み取り制限の適用、ダウンロードの提供、[read-through disks](#read-through-disks)の調整を行うため、ドライバには中核となる6つの操作を実装するだけで済みます。

```rust
use laravel::storage::{
    ByteStream, Driver, EntryKind, EntryStream, Metadata, NotFound, ReadFile,
};

pub struct GcsDriver {
    pub bucket: String,
}

impl Driver for GcsDriver {
    async fn read(&self, path: &str) -> laravel::Result<ReadFile> {
        // Open the object for streaming, or return `Err(NotFound::new(path).into())`...
        todo!()
    }

    async fn write(&self, path: &str, contents: ByteStream) -> laravel::Result<()> {
        // Stream `contents` to `path`, replacing any existing object...
        todo!()
    }

    async fn metadata(&self, path: &str) -> laravel::Result<Metadata> {
        // Return `Metadata::new(size)` with optional `content_type` and `last_modified`...
        todo!()
    }

    async fn delete(&self, path: &str) -> laravel::Result<()> {
        // Delete `path`, succeeding when the file is already missing...
        todo!()
    }

    async fn list(
        &self,
        directory: &str,
        kind: EntryKind,
        recursive: bool,
    ) -> laravel::Result<EntryStream> {
        // Yield paths relative to the disk root, or an empty stream when missing...
        todo!()
    }

    async fn delete_directory(&self, path: &str) -> laravel::Result<()> {
        // Delete `path` and every file inside it, succeeding when missing...
        todo!()
    }
}
```

<!-- Use `Metadata::new(size)`, `ReadFile::new(metadata, stream)`, `NotFound::new(path)`, and `DeleteFailed::new(failures)` to build return values and errors from your driver. Laravel re-exports `laravel::stream` (`empty`, `once`, `iter`, `try_stream`, and `TryStreamExt`), `laravel::storage::Bytes`, and `laravel::http::{HeaderMap, Method}`, so a driver package doesn't need to depend on `futures-util`, `bytes`, or `http` directly. -->
`Metadata::new(size)`、`ReadFile::new(metadata, stream)`、`NotFound::new(path)`、`DeleteFailed::new(failures)`を使用して、ドライバの戻り値とエラーを作成します。Laravelは`laravel::stream`（`empty`、`once`、`iter`、`try_stream`、`TryStreamExt`）、`laravel::storage::Bytes`、`laravel::http::{HeaderMap, Method}`を再エクスポートしているため、ドライバパッケージは`futures-util`、`bytes`、`http`に直接依存する必要はありません。

<!-- Optional capabilities have defaults on `Driver`, so you only override the ones your backend supports natively. Override `copy`, `rename`, `delete_many`, `read_range`, `make_directory`, or `directory_exists` when your service offers native operations instead of Laravel's streaming or sequential fallbacks. Override `url`, `temporary_url`, and `temporary_upload_url` to generate public and signed URLs, and override `location` to give each object a canonical identifier (such as `gs://bucket/path`) that prevents moves between two disk configurations pointing at the same bucket from deleting the file: -->
オプション機能には`Driver`でデフォルトが用意されているため、バックエンドがネイティブにサポートする機能だけをオーバーライドします。サービスがネイティブ操作を提供している場合は、Laravelのストリーミングまたは逐次処理によるフォールバックの代わりに、`copy`、`rename`、`delete_many`、`read_range`、`make_directory`、`directory_exists`をオーバーライドします。公開URLと署名付きURLを生成するには`url`、`temporary_url`、`temporary_upload_url`をオーバーライドします。また、`location`をオーバーライドして各オブジェクトに正規識別子（`gs://bucket/path`など）を付与し、同じバケットを参照する2つのディスク設定間で移動するときにファイルが削除されないようにします。

```rust
use std::time::SystemTime;

use laravel::storage::{SignedRequest, TemporaryUrlOptions};

async fn url(&self, path: &str) -> laravel::Result<Option<String>> {
    Ok(Some(format!("https://storage.googleapis.com/{}/{path}", self.bucket)))
}

async fn temporary_url(
    &self,
    path: &str,
    expires: SystemTime,
    options: TemporaryUrlOptions<'_>,
) -> laravel::Result<Option<String>> {
    // Sign a download URL that expires at `expires`...
    todo!()
}

async fn temporary_upload_url(
    &self,
    path: &str,
    expires: SystemTime,
    content_type: Option<&str>,
) -> laravel::Result<Option<SignedRequest>> {
    // Return `SignedRequest::new(url, method, headers)` for a direct upload...
    todo!()
}

fn location(&self, path: &str) -> Option<String> {
    Some(format!("gs://{}/{path}", self.bucket))
}
```

<!-- Register your driver by name in `src/app.rs`. Laravel calls the factory lazily on the disk's first operation, passing the [container](container.md) and the disk's configuration: -->
`src/app.rs`でドライバを名前で登録します。Laravelはディスクの最初の操作時にファクトリを遅延呼び出しし、[container](container.md)とディスクの設定を渡します。

```rust
use laravel::Application;

#[derive(Debug)]
pub struct GcsSettings {
    pub bucket: String,
}

Application::configure()
    .with_services(|app| {
        app.storage().extend("gcs", async |_app, definition| {
            let settings = definition.settings::<GcsSettings>()?;

            Ok(GcsDriver {
                bucket: settings.bucket.clone(),
            })
        });
    });
```

<!-- A package can register its driver inside its [service provider's](packages.md#service-providers) `register` method. Next, define a disk in `src/config/filesystems.rs` referencing your driver name with `DiskConfig::custom` and attach per-disk settings when several disks share one driver: -->
パッケージは、[service provider's](packages.md#service-providers)の`register`メソッド内でドライバを登録できます。次に、`src/config/filesystems.rs`で`DiskConfig::custom`を使ってドライバ名を参照するディスクを定義し、複数のディスクが1つのドライバを共有する場合は、ディスクごとの設定を付加します。

```rust
// src/config/filesystems.rs
use laravel::config::filesystems::{DiskConfig, Filesystems};
use laravel::config::{self, Env};

use crate::storage::GcsSettings;

#[config::section]
fn filesystems(env: &Env) -> Filesystems {
    let mut filesystems = Filesystems::from_env(env);

    filesystems.add_disk(
        "gcs",
        DiskConfig::custom("gcs").settings(GcsSettings {
            bucket: env.get::<String>("GCS_BUCKET").unwrap_or_default(),
        }),
    );

    filesystems
}
```

<!-- Select the disk in `.env` to make it your default, or access it by name with `storage::disk("gcs")?`: -->
`.env`でディスクを選択してデフォルトにするか、`storage::disk("gcs")?`で名前を指定してアクセスします：

```ini
FILESYSTEM_DISK=gcs
```

<!-- You can also create unnamed disks on demand with `storage::build(DiskConfig::custom("gcs").settings(..))` once the driver is registered. -->
ドライバを登録すると、`storage::build(DiskConfig::custom("gcs").settings(..))`を使用して名前のないディスクを必要に応じて作成することもできます。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Call `storage::fake` at the start of a test to replace any disk (including `s3`) with an isolated, empty temporary directory for the duration of the test: -->
テストの開始時に `storage::fake` を呼ぶと、`s3` を含む任意のディスクを、テスト中だけ分離された空の一時ディレクトリに置き換えます。

```rust
use laravel::http::client::Attachment;
use laravel::model::create;
use laravel::storage;
use laravel::testing::prelude::*;

use app::models::User;

#[laravel::test]
async fn users_can_upload_an_avatar(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("public")?;

    let user = create!(User {
        name: "Taylor",
        email: "taylor@laravel.com",
        password: "password",
    })
    .await?;

    app.post("/avatar")
        .acting_as(&user)
        .attach("avatar", Attachment::from_path("tests/fixtures/avatar.png"))
        .await
        .assert_redirect();

    disk.assert_exists(&format!("avatars/{}.png", user.id)).await;

    Ok(())
}
```

<!-- The returned fake also provides `assert_missing` and `assert_contents` for verifying file absence or exact bytes. Each test's fake is isolated to its own application, so concurrent tests never share files. You can learn more about building test requests in the [testing guide](testing.md#making-requests). -->
返されたfakeは、ファイルの不在や正確なバイト列を検証する `assert_missing` と `assert_contents` も提供します。各テストのfakeは自身のアプリケーションに分離されるため、同時実行するテスト間でファイルを共有しません。テストリクエストの作成については [testing guide](testing.md#making-requests) を参照してください。
