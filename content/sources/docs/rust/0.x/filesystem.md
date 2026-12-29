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
## Introduction

Applications store many kinds of files: user avatars, generated invoices, and nightly report exports. The `laravel::storage` module provides a unified API across local filesystems, [Laravel Cloud Object Storage](#laravel-cloud-object-storage), and S3-compatible object stores, so your code reads and writes files identically whether they live locally or in the cloud.

<a name="configuration"></a>
## Configuration

Files live on named disks, where each disk maps to either a local directory or an S3-compatible bucket. The `FILESYSTEM_DISK` environment variable selects the default disk used by top-level functions in `laravel::storage`. Laravel configures three disks out of the box:

| Disk | Location | Access |
| --- | --- | --- |
| `local` | `storage/app/private` (default disk). | Your handlers and [temporary URLs](#temporary-urls). |
| `public` | `storage/app/public`. | Publicly downloadable from `/storage`. |
| `s3` | Bucket configured via `AWS_*` variables. | Controlled by your bucket policy. |

Most applications only need these built-in disks. To add another disk, create a `src/config/filesystems.rs` [configuration file](configuration.md#config-files) starting from `Filesystems::from_env` and register your disk. Local disk roots are resolved relative to your application's base path:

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

Register the module in `src/config/mod.rs`:

```rust
mod filesystems;
```

<a name="the-public-disk"></a>
### The public disk

The `public` disk stores files intended to be publicly accessible, like user avatars. Laravel serves its files directly at `/storage`, so a file stored at `avatars/1.png` is served at `https://example.com/storage/avatars/1.png`.

Custom local disks are not served over HTTP until you assign a mount path. With only a mount path, files can only be downloaded via [temporary URLs](#temporary-urls). Chain `.public()` to allow direct public downloads as well:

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

With this configuration, a file stored at `banners/hero.png` on the `images` disk is served publicly at `https://example.com/images/banners/hero.png`, while files on the `documents` disk are only accessible under `/documents` via signed [temporary URLs](#temporary-urls).

If one of your application routes matches the same path as a disk mount, your route takes precedence.

<a name="laravel-cloud-object-storage"></a>
### Laravel Cloud Object Storage

When deploying to [Laravel Cloud](https://laravel.com/cloud), store uploaded and generated files in [Laravel Cloud Object Storage](https://laravel.com/cloud/docs/resources/object-storage) buckets instead of the local filesystem, since container disks are reset on each deploy and aren't shared across instances. Laravel Cloud Object Storage works out of the box with no extra Cargo features or AWS SDK dependency.

When you attach a bucket to an environment in the Laravel Cloud dashboard, Laravel registers it automatically under the disk name you chose. That replaces any built-in disk with the same name (like `local` or `public`), so your application can keep using local disks in development and switch to Cloud buckets in production without changing your code. If you mark a bucket as the environment's default disk in the dashboard, top-level `laravel::storage` calls target that bucket automatically.

A bucket's visibility applies to all of its files. Files in a public bucket have [public URLs](#file-urls) served from the bucket's public domain, while files in a private bucket are only accessible through signed [temporary URLs](#temporary-urls) (valid for up to seven days). If your application stores both public and private files, attach a private bucket as the default disk and a public bucket named `public`.

To connect to a Laravel Cloud bucket from outside Laravel Cloud (for example, during local development), register a `LaravelCloudDisk` in `src/config/filesystems.rs` using the bucket name, endpoint, and access keys from the dashboard (omit `.public_url(..)` for a private bucket):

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
### S3-compatible disks

To store files in Amazon S3 or any S3-compatible object store, enable Laravel's `s3` Cargo feature:

```shell
cargo add laravel-rust --features s3
```

Next, set the `AWS_*` variables in your `.env` file. If you omit the access key and secret, the disk falls back to the AWS SDK's default credential chain, such as an EC2 or ECS IAM role:

```ini
FILESYSTEM_DISK=s3

AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret
AWS_DEFAULT_REGION=us-east-1
AWS_BUCKET=your-bucket
```

The `s3` disk works with any S3-compatible service, including Cloudflare R2, DigitalOcean Spaces, and MinIO. Set `AWS_ENDPOINT` to your provider's endpoint, and enable `AWS_USE_PATH_STYLE_ENDPOINT` for providers like MinIO that require path-style URLs:

```ini
AWS_ENDPOINT=https://objects.example.com
AWS_USE_PATH_STYLE_ENDPOINT=true
AWS_URL=https://cdn.example.com
```

`AWS_URL` sets the base URL for [public file URLs](#file-urls), for example a CDN domain. Your bucket's policy controls whether files are publicly readable; Laravel never alters object ACLs, so generating a public URL for a private bucket does not expose the file.

Set `AWS_PREFIX` to store files under a prefix. With `AWS_PREFIX=team`, writing `reports/may.pdf` creates the object `team/reports/may.pdf`. Public and temporary URLs include `team/`, while listings return `reports/may.pdf`.

To configure another disk, add an `S3Disk` in `src/config/filesystems.rs`:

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
#### Timeouts

By default, an S3 disk waits up to 3.1 seconds to open a connection, and once connected it has no request timeout. To cap how long S3 operations can wait, chain `connect_timeout` and `timeout` onto your `S3Disk` configuration:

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

The `timeout` limit applies to each individual request attempt (the AWS SDK retries timed-out attempts automatically) and includes the time spent uploading a file's contents, so choose a value large enough for your biggest uploads.

<a name="s3-encryption-and-storage-class"></a>
#### Encryption and storage class

If your bucket's policy rejects uploads that don't request server-side encryption, every write from a default S3 disk fails with `AccessDenied`. To request encryption for every file a disk stores, chain `server_side_encryption` onto your `S3Disk` configuration. You may also choose the KMS key that encrypts the files, and a cheaper storage class for files you rarely read:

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

If you'd rather use keys that S3 manages, pass `AES256` to `server_side_encryption` and leave out `kms_key_id` and `bucket_key_enabled`. The `bucket_key_enabled` method turns on an S3 Bucket Key, which lowers your KMS costs by making fewer requests to KMS.

The disk applies these options to the files it writes and copies, and to [temporary upload URLs](#temporary-urls). For those URLs, the options are part of `upload.headers`, so S3 rejects an upload that leaves them out.

<a name="s3-client"></a>
#### Using the S3 client

S3 can do more than a disk has methods for, such as changing the `Cache-Control` header of a file you've already uploaded. For these requests, call `s3_bucket` to get the disk's own AWS SDK client along with its bucket name. The `key` method turns a path on the disk into an object key, including the disk's prefix. Import SDK types from `laravel::storage::aws_sdk_s3` so your code always matches the version of the SDK that Laravel uses:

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

The client sends exactly the request you build, without the disk's encryption and storage class. This example sets them again, along with the content type, because S3 doesn't keep them when it replaces a file's metadata. S3 also expects `copy_source` to be URL-encoded, so encode the key if your paths contain spaces or other special characters.

The `s3_bucket` method returns an error for disks that aren't on S3, including a [fake](#testing) disk in your tests.

<a name="read-through-disks"></a>
### Read-through disks

When migrating files from one disk to another (for example, moving from local storage to S3), a read-through disk lets your application stay online during the transition. Reads check the primary disk first and fall back to the secondary disk on a miss, while writes always target the primary disk:

```rust
use laravel::config::filesystems::ReadThroughDisk;

filesystems.add_disk("uploads", ReadThroughDisk::new("s3", "local"));
```

By default, when a read hits the fallback disk, Laravel copies the file to the primary disk so future reads are served from there. If that promotion copy fails, the read still succeeds unless you chain `.throw_on_promotion_failure()`. To disable automatic promotion altogether, chain `.without_promotion()`.

Deleting a file removes it from both disks so stale copies cannot resurface from the fallback.

<a name="obtaining-disk-instances"></a>
## Obtaining disk instances

Top-level functions in `laravel::storage` operate on your default disk. For example, this handler writes a CSV report to the default disk:

```rust
use laravel::prelude::*;
use laravel::storage;

pub async fn store() -> laravel::Result<Redirect> {
    storage::put("reports/monthly.csv", "name,total\nTaylor,42\n").await?;

    Ok(Redirect::back())
}
```

To target a specific disk, pass its name to `storage::disk`, which returns a disk handle with the same methods:

```rust
storage::disk("s3")?
    .put("reports/monthly.csv", "name,total\nTaylor,42\n")
    .await?;
```

Storage functions work anywhere your application runs, including handlers, console commands, and queued jobs. Paths are relative to the disk's root, so `reports/monthly.csv` on the `local` disk maps to `storage/app/private/reports/monthly.csv`. Paths starting with `/` or containing `..` segments are rejected with `storage::InvalidPath`.

<a name="on-demand-disks"></a>
### On-demand disks

When you need a disk that isn't defined in your configuration (for instance, a directory passed to a console command), build one dynamically with `storage::build`:

```rust
use laravel::config::filesystems::LocalDisk;
use laravel::storage;

let imports = storage::build(LocalDisk::new("/var/imports"))?;

let orders = imports.get("orders.csv").await?;
```

On-demand local disks are not registered as HTTP mounts and cannot generate URLs, though they can still serve [downloads](#downloading-files). On-demand S3 and custom disks can generate public and temporary URLs when their driver supports them.

<a name="retrieving-files"></a>
## Retrieving files

Use `storage::get` to read a file's bytes, or `storage::json` to deserialize a JSON file into any type implementing `Deserialize`:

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

Because `get` and `json` buffer the entire file in memory, they reject files larger than 8 MiB with `storage::TooLarge`. For larger files, raise the limit with `get_with_limit` or stream the file in chunks with `read_stream`:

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

Check whether a file exists with `storage::exists` or `storage::missing`:

```rust
if storage::exists("reports/monthly.csv").await? {
    // ...
}
```

Reading a missing file returns `storage::NotFound`. Returning that error directly from a handler produces a `500` response, since missing internal files usually indicate a bug. When a request specifies the filename, convert `NotFound` into a `404`:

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
### Downloading files

Return `storage::download` from a handler to prompt the browser to save a file. By default, the browser uses the path's filename; chain `.name(..)` to customize it. To display a file inline in the browser (like a PDF or image), use `storage::response` instead. Both return `404` if the file does not exist:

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

Because downloads pass through your handler, you can authorize every request. Use `download` for private files like invoices rather than exposing a public URL.

<a name="file-urls"></a>
### File URLs

Call `url` to get a file's public URL on the `public` disk, a custom local disk marked with `.public()`, a public Laravel Cloud bucket, or an S3 disk:

```rust
use laravel::storage;

let url = storage::disk("public")?.url("avatars/1.png").await?;
```

On the `public` disk, this returns `https://example.com/storage/avatars/1.png`. On a public Laravel Cloud bucket, it returns a URL under the bucket's public domain. On an S3 disk, it uses `AWS_URL` if configured, or the bucket's URL otherwise.

<a name="temporary-urls"></a>
### Temporary URLs

To grant time-limited access to a private file, generate a signed temporary URL:

```rust
use laravel::prelude::*;
use laravel::storage;

let url = storage::temporary_url("invoices/1.pdf", 5.minutes()).await?;
```

On a local disk, Laravel signs the URL with `APP_KEY` and serves it from the disk's [mount](#the-public-disk). On S3 and Laravel Cloud, the presigned URL directs the browser straight to your bucket.

To generate a temporary URL that tells the browser to download the file instead of displaying it, call `temporary_url` on a `storage::download` response. You may also use `name` to suggest a filename and `content_type` to set the file's MIME type:

```rust
let url = storage::download("invoices/1.pdf")?
    .name("Invoice.pdf")
    .content_type("application/pdf")
    .temporary_url(5.minutes())
    .await?;
```

For an inline preview, use `storage::response("invoices/1.pdf")?` instead.

You can also let browsers upload directly to a disk (avoiding routing large files like videos through your application server on S3 or Laravel Cloud) using `temporary_upload_url`, which returns the signed URL, HTTP method, and required headers:

```rust
let upload = storage::temporary_upload_url("incoming/video.mp4", 5.minutes()).await?;

// Send upload.url, upload.method, and upload.headers to the browser...
```

To require the browser to send a particular `Content-Type` header, use `temporary_upload_url_with_type`:

```rust
let upload = storage::temporary_upload_url_with_type(
    "incoming/video.mp4", 5.minutes(), "video/mp4",
).await?;
```

This URL requires the `Content-Type: video/mp4` header, but a client can send that header even when uploading a text file. If your application only accepts MP4 videos, validate the uploaded file before processing it.

<a name="file-paths"></a>
### File paths

Some tools only work with a real file on disk, like an image library or a command-line program. On a local disk, the `path` method returns where a file lives on the filesystem, and an empty path returns the disk's root. It returns `None` for non-local disks like S3, Laravel Cloud, or custom drivers, where you should read the file's bytes instead:

```rust
use laravel::storage;

if let Some(path) = storage::disk("local")?.path("imports/orders.csv")? {
    // Hand `path` to a program that reads files...
}
```

The `storage::path` function does the same for the default disk.

A [read-through disk](#read-through-disks) returns its primary disk's path, even for a file that so far exists only on its fallback, and a [fake](#testing) disk returns a path inside its temporary directory. Neither the file nor its parent directories have to exist yet, so make sure the directory exists (for example with `make_directory`) before handing the path to a program that writes to it. Laravel's own reads and writes refuse a symbolic link that leads outside the disk's root, but a program you hand the path to follows it.

<a name="file-metadata"></a>
### File metadata

Use `size`, `last_modified`, and `mime_type` to inspect individual attributes, or `metadata` to retrieve all three in one call:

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

Because MIME types are inferred from the filename or reported by the storage backend rather than inspecting file bytes, do not rely on `mime_type` for security validation.

<a name="storing-files"></a>
## Storing files

Use `storage::put` to write a file, replacing any existing file at that path. It accepts owned or borrowed strings and byte slices. For example, this stores a CSV string and an avatar fetched via the [HTTP client](http-client.md):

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
### Streaming large files

`put` holds the full file in memory. For large files such as videos or database exports, use `write_stream` to stream chunks directly to storage as they arrive:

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

To stream a file out of storage in chunks, call `read_stream`. Its `stream` field yields the file's bytes, which you can pipe directly into `write_stream` on another disk.

<a name="copying-and-moving-files"></a>
### Copying and moving files

Use `copy` and `move_to` to copy or move files within a single disk, or `copy_to_disk` and `move_to_disk` to transfer files across disks (`copy_to_disk_as` and `move_to_disk_as` store the file at a different path on the destination disk):

```rust
use laravel::storage;

storage::copy("reports/annual.pdf", "archive/annual.pdf").await?;

let local = storage::disk("local")?;
let s3 = storage::disk("s3")?;

local.copy_to_disk(&s3, "reports/annual.pdf").await?;

local.move_to_disk_as(&s3, "reports/annual.pdf", "archive/annual.pdf").await?;
```

Moving a file across disks copies it first and deletes the original only if the copy succeeds.

<a name="file-uploads"></a>
### File uploads

User uploads (avatars, documents, and so on) arrive as `UploadedFile` fields on a [validated form](validation.md#files). Call `.store(directory)` to save the file under a randomly generated filename with an extension derived from its contents. `store` returns the stored path so you can persist it in your database:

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

Omitting `.disk(..)` writes to your default disk. To choose the filename yourself, use `store_as`. For example, this handler names each avatar after the user's ID:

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

`extension()` inspects the file's contents rather than the client-supplied filename, so after the `image` validation rule passes, it is guaranteed to be a valid image extension like `png` or `jpg`.

Never pass `client_name` to `store_as`, since users control that value and could overwrite another user's file. To learn more about inspecting uploaded files, check out the [file uploads](requests.md#files) section of the requests guide.

<a name="deleting-files"></a>
## Deleting files

Use `storage::delete` to remove a file. Deleting a path that does not exist succeeds without error:

```rust
use laravel::storage;

storage::delete("avatars/1.png").await?;
```

To delete several files at once, pass their paths to `delete_many`. On S3 and Laravel Cloud disks, each request deletes up to 1,000 files:

```rust
storage::delete_many([
    "reports/january.csv", 
    "reports/february.csv"
]).await?;
```

If some of the files can't be deleted, Laravel still deletes the others and returns a `storage::DeleteFailed` error, which lists each remaining path and the reason:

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
## Directories

Use `files` to list files in a directory and `all_files` to include files in nested subdirectories. Similarly, `directories` and `all_directories` list subdirectories and nested subdirectories. Each returns a stream of paths that you can collect with `try_collect`:

```rust
use laravel::storage;
use laravel::stream::TryStreamExt;

let reports: Vec<String> = storage::files("reports")?.try_collect().await?;
```

Use `make_directory` to create a directory along with any missing parent directories; if the directory already exists, it succeeds without error. Use `delete_directory` to delete a directory along with all of its contents:

```rust
storage::make_directory("reports/2026").await?;

storage::delete_directory("reports/2025").await?;
```

<a name="custom-drivers"></a>
## Custom drivers

To store files in a backend without a built-in driver, such as Google Cloud Storage, Azure Blob Storage, or SFTP, implement the `laravel::storage::Driver` trait. Laravel validates paths, applies read limits, serves downloads, and coordinates [read-through disks](#read-through-disks) for you, so your driver only needs to implement six core operations:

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

Use `Metadata::new(size)`, `ReadFile::new(metadata, stream)`, `NotFound::new(path)`, and `DeleteFailed::new(failures)` to build return values and errors from your driver. Laravel re-exports `laravel::stream` (`empty`, `once`, `iter`, `try_stream`, and `TryStreamExt`), `laravel::storage::Bytes`, and `laravel::http::{HeaderMap, Method}`, so a driver package doesn't need to depend on `futures-util`, `bytes`, or `http` directly.

Optional capabilities have defaults on `Driver`, so you only override the ones your backend supports natively. Override `copy`, `rename`, `delete_many`, `read_range`, `make_directory`, or `directory_exists` when your service offers native operations instead of Laravel's streaming or sequential fallbacks. Override `url`, `temporary_url`, and `temporary_upload_url` to generate public and signed URLs, and override `location` to give each object a canonical identifier (such as `gs://bucket/path`) that prevents moves between two disk configurations pointing at the same bucket from deleting the file:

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

Register your driver by name in `src/app.rs`. Laravel calls the factory lazily on the disk's first operation, passing the [container](container.md) and the disk's configuration:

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

A package can register its driver inside its [service provider's](packages.md#service-providers) `register` method. Next, define a disk in `src/config/filesystems.rs` referencing your driver name with `DiskConfig::custom` and attach per-disk settings when several disks share one driver:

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

Select the disk in `.env` to make it your default, or access it by name with `storage::disk("gcs")?`:

```ini
FILESYSTEM_DISK=gcs
```

You can also create unnamed disks on demand with `storage::build(DiskConfig::custom("gcs").settings(..))` once the driver is registered.

<a name="testing"></a>
## Testing

Call `storage::fake` at the start of a test to replace any disk (including `s3`) with an isolated, empty temporary directory for the duration of the test:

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

The returned fake also provides `assert_missing` and `assert_contents` for verifying file absence or exact bytes. Each test's fake is isolated to its own application, so concurrent tests never share files. You can learn more about building test requests in the [testing guide](testing.md#making-requests).
