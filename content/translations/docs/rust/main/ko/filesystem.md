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
애플리케이션은 사용자가 업로드하는 아바타, 직접 생성하는 청구서, 야간 보고서용 내보내기 파일 등 온갖 종류의 파일을 저장합니다. `laravel::storage` 모듈은 서버 디스크와 S3 호환 객체 스토리지에 있는 파일에 단일 API를 제공하므로, 파일이 어디에 있든 코드에서 같은 방식으로 파일을 읽고 쓸 수 있습니다. `s3` 기능을 활성화하면 `.env` 파일만 변경하여 개발 환경의 로컬 스토리지에서 프로덕션 환경의 S3로 전환할 수 있습니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Files live on named disks. Each disk is a directory on your server or a bucket in S3-compatible storage. `FILESYSTEM_DISK` names the default disk, which the functions in `laravel::storage` use. Laravel defines these disks for you: -->
파일은 이름이 지정된 디스크에 저장됩니다. 각 디스크는 서버의 디렉터리 또는 S3 호환 스토리지의 버킷입니다. `FILESYSTEM_DISK`는 `laravel::storage`의 함수들이 사용하는 기본 디스크의 이름을 지정합니다. Laravel은 다음 디스크를 정의해 줍니다:

<!--
| Disk | Keeps files | Who may download them |
| --- | --- | --- |
| `local` | In `storage/app/private`. This is the default disk | Your handlers, and anyone with a [temporary URL](#temporary-urls) |
| `public` | In `storage/app/public` | Anyone, from `/storage` |
| `s3` | In the bucket that the `AWS_*` variables configure | Whoever your bucket's policy allows |
-->
| 디스크 | 파일 저장 위치 | 다운로드할 수 있는 사용자 |
| --- | --- | --- |
| `local` | `storage/app/private`에 저장. 기본 디스크입니다 | 애플리케이션의 핸들러 및 [temporary URL](#temporary-urls)을(를) 가진 모든 사람 |
| `public` | `storage/app/public`에 저장 | 누구나 `/storage`에서 다운로드 가능 |
| `s3` | `AWS_*` 변수로 구성한 버킷에 저장 | 버킷 정책에서 허용하는 모든 사용자 |

<!-- Your application's `src/config/filesystems.rs` file returns its disks, and you may add disks of your own there. A local disk's root is relative to your application's base path: -->
애플리케이션의 `src/config/filesystems.rs` 파일은 디스크를 반환하며, 여기에 직접 디스크를 추가할 수 있습니다. 로컬 디스크의 루트는 애플리케이션의 기본 경로를 기준으로 한 상대 경로입니다:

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
`public` 디스크는 아바타처럼 누구나 다운로드할 수 있는 파일을 위한 디스크입니다. 애플리케이션은 `/storage`에서 이 디스크의 파일을 제공하므로, `avatars/1.png`에 저장된 파일은 `https://example.com/storage/avatars/1.png`에 있습니다. 심볼릭 링크를 만들 필요는 없습니다.

<!-- A local disk that you add isn't served at all until you give it a mount, the URL path that serves its files. With a mount alone, only [temporary URLs](#temporary-urls) can download its files. Add `public()` to let anyone download them: -->
직접 추가한 로컬 디스크는 파일을 제공할 URL 경로인 마운트를 지정하기 전까지 파일을 전혀 제공하지 않습니다. 마운트만 지정하면 [temporary URLs](#temporary-urls)로만 파일을 다운로드할 수 있습니다. 누구나 다운로드할 수 있도록 하려면 `public()`를 추가하세요:

```rust
filesystems.add_disk("images", LocalDisk::new("storage/app/images").mount("/images").public());

filesystems.add_disk("documents", LocalDisk::new("storage/app/documents").mount("/documents"));
```

<!-- If one of your routes uses the same path as a mount, the route wins. -->
라우트 중 하나가 마운트와 같은 경로를 사용하면 라우트가 우선합니다.

<a name="s3-compatible-disks"></a>
<!-- ### S3-compatible disks -->
### S3-compatible disks

<!-- To store files in Amazon S3, enable Laravel's `s3` feature in your `Cargo.toml`: -->
Amazon S3에 파일을 저장하려면 `Cargo.toml`에서 Laravel의 `s3` 기능을 활성화하세요:

```toml
[dependencies]
laravel-rust = { path = "../rust-framework", features = ["s3"] }
```

<!-- Then fill in the `AWS_*` variables in your `.env` file. Without the access keys, the disk uses the AWS SDK's default credentials, such as the IAM role of the server it runs on: -->
그런 다음 `.env` 파일의 `AWS_*` 변수 값을 입력하세요. 액세스 키가 없으면 디스크는 실행 중인 서버의 IAM 역할과 같은 AWS SDK의 기본 자격 증명을 사용합니다:

```ini
FILESYSTEM_DISK=s3

AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret
AWS_DEFAULT_REGION=us-east-1
AWS_BUCKET=your-bucket
```

<!-- The `s3` disk also works with other S3-compatible services, such as Cloudflare R2, DigitalOcean Spaces, and MinIO. Set `AWS_ENDPOINT` to the service's endpoint. MinIO and some other services also need `AWS_USE_PATH_STYLE_ENDPOINT`: -->
`s3` 디스크는 Cloudflare R2, DigitalOcean Spaces, MinIO와 같은 다른 S3 호환 서비스에서도 작동합니다. `AWS_ENDPOINT`를 해당 서비스의 엔드포인트로 설정하세요. MinIO와 일부 다른 서비스에서는 `AWS_USE_PATH_STYLE_ENDPOINT`도 필요합니다:

```ini
AWS_ENDPOINT=https://objects.example.com
AWS_USE_PATH_STYLE_ENDPOINT=true
AWS_URL=https://cdn.example.com
```

<!-- `AWS_URL` is the start of the disk's [public URLs](#file-urls), such as your CDN's URL. Your bucket's policy decides who may download its files. Laravel never changes a file's permissions, so a public URL to a file in a private bucket doesn't make the file downloadable. -->
`AWS_URL`는 CDN의 URL처럼 디스크의 [public URLs](#file-urls) 앞부분에 해당합니다. 파일을 다운로드할 수 있는 대상은 버킷 정책에 따라 결정됩니다. Laravel은 파일 권한을 변경하지 않으므로, 비공개 버킷에 있는 파일의 공개 URL이 있어도 해당 파일을 다운로드할 수 있게 되지는 않습니다.

<!-- To add another S3 disk, such as a second bucket, add an `S3Disk` in `src/config/filesystems.rs`: -->
두 번째 버킷과 같은 다른 S3 디스크를 추가하려면 `src/config/filesystems.rs`에 `S3Disk`을 추가하세요:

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
로컬 스토리지에서 S3로 옮기는 경우처럼 파일을 한 디스크에서 다른 디스크로 이동할 때, 읽기 통과 디스크를 사용하면 파일을 이동하는 동안에도 애플리케이션을 계속 실행할 수 있습니다. 각 파일은 기본 디스크에서 읽으며, 기본 디스크에 파일이 없으면 대체 디스크에서 읽습니다. 쓰기는 기본 디스크에 수행합니다:

```rust
use laravel::config::filesystems::ReadThroughDisk;

filesystems.add_disk("uploads", ReadThroughDisk::new("s3", "local"));
```

<!-- When a read finds a file on the fallback, the disk copies the file to the primary, so the next read finds it there. If that copy fails, the read still returns the file. To fail the read instead, add `throw_on_promotion_failure()`. To leave files on the fallback, add `without_promotion()`. -->
읽기 작업 중 대체 디스크에서 파일을 찾으면 디스크는 해당 파일을 기본 디스크로 복사하여 다음 읽기에서는 기본 디스크에서 파일을 찾을 수 있게 합니다. 복사에 실패해도 읽기 작업은 파일을 반환합니다. 이 경우 읽기 작업이 실패하도록 하려면 `throw_on_promotion_failure()`을 추가하세요. 파일을 대체 디스크에 그대로 두려면 `without_promotion()`을 추가하세요.

<!-- Deleting a file deletes it from both disks, so an old copy can't come back from the fallback. -->
파일을 삭제하면 두 디스크 모두에서 삭제되므로 대체 디스크에서 이전 사본이 다시 나타날 수 없습니다.

<a name="obtaining-disk-instances"></a>
<!-- ## Obtaining disk instances -->
## Obtaining disk instances

<!-- The functions in `laravel::storage` use the default disk. This handler writes a report to it: -->
`laravel::storage`의 함수는 기본 디스크를 사용합니다. 다음 핸들러는 기본 디스크에 보고서를 씁니다:

```rust
use laravel::prelude::*;
use laravel::storage;

pub async fn store() -> laravel::Result<Redirect> {
    storage::put("reports/monthly.csv", "name,total\nTaylor,42\n").await?;

    Ok(Redirect::back())
}
```

<!-- To use another disk, pass its name to `storage::disk`. The disk it returns has the same methods: -->
다른 디스크를 사용하려면 `storage::disk`에 해당 디스크의 이름을 전달하세요. 반환된 디스크에도 동일한 메서드가 있습니다:

```rust
storage::disk("s3")?.put("reports/monthly.csv", "name,total\nTaylor,42\n").await?;
```

<!-- You may use storage anywhere your application's code runs, such as handlers, commands, and jobs. Paths are relative to the disk's root, so on the `local` disk, `reports/monthly.csv` is `storage/app/private/reports/monthly.csv`. A path that starts with `/` or has a `..` segment fails with `storage::InvalidPath`. -->
핸들러, 명령, 작업 등 애플리케이션 코드가 실행되는 어디에서나 스토리지를 사용할 수 있습니다. 경로는 디스크의 루트를 기준으로 한 상대 경로이므로, `local` 디스크에서 `reports/monthly.csv`은 `storage/app/private/reports/monthly.csv`입니다. 경로가 `/`으로 시작하거나 `..` 세그먼트를 포함하면 `storage::InvalidPath` 오류로 실패합니다.

<a name="on-demand-disks"></a>
<!-- ### On-demand disks -->
### On-demand disks

<!-- Sometimes you need a disk that your config doesn't define, such as a directory that a console command receives as an argument. Pass its configuration to `storage::build`: -->
콘솔 명령이 인수로 받는 디렉터리처럼 설정에 정의되지 않은 디스크가 필요한 경우도 있습니다. 해당 디스크의 설정을 `storage::build`에 전달하세요:

```rust
use laravel::config::filesystems::LocalDisk;
use laravel::storage;

let imports = storage::build(LocalDisk::new("/var/imports"))?;

let orders = imports.get("orders.csv").await?;
```

<!-- A disk from `build` has no mount, so it can't generate URLs. It can still send [downloads](#downloading-files). -->
`build`로 만든 디스크에는 마운트가 없으므로 URL을 생성할 수 없습니다. 그래도 [downloads](#downloading-files)을 보낼 수는 있습니다.

<a name="retrieving-files"></a>
<!-- ## Retrieving files -->
## Retrieving files

<!-- `get` reads a file's contents, and `json` reads a JSON file into any type that implements `Deserialize`: -->
`get`은 파일의 내용을 읽고, `json`은 JSON 파일을 `Deserialize`을 구현하는 임의의 타입으로 읽습니다:

```rust
use laravel::storage;

let contents = storage::get("reports/monthly.csv").await?;

let settings: serde_json::Value = storage::json("settings.json").await?;
```

<!-- `get` and `json` read the whole file into memory, so they refuse a file over 8 MiB with a `storage::TooLarge` error. To read a larger file, raise the limit with `get_with_limit(path, bytes)`, or [stream](#streaming-large-files) the file. -->
`get`과 `json`은 파일 전체를 메모리로 읽으므로, 8 MiB를 초과하는 파일은 `storage::TooLarge` 오류와 함께 거부합니다. 더 큰 파일을 읽으려면 `get_with_limit(path, bytes)`로 제한을 늘리거나 파일을 [stream](#streaming-large-files)하세요.

<!-- `exists` and `missing` tell you whether a file is there: -->
`exists`과 `missing`은 파일이 있는지 알려 줍니다:

```rust
if storage::exists("reports/monthly.csv").await? {
    // ...
}
```

<!-- Reading a missing file fails with `storage::NotFound`. When a handler returns that error, the user sees a server error, because a file your application expects is usually one it stored itself. When the request names the file, respond with a `404` instead: -->
없는 파일을 읽으면 `storage::NotFound` 오류가 발생합니다. 핸들러가 이 오류를 반환하면 사용자에게 서버 오류가 표시됩니다. 애플리케이션이 있을 것으로 예상하는 파일은 대개 애플리케이션 자체에서 저장한 파일이기 때문입니다. 요청에서 파일을 지정하는 경우에는 대신 `404`로 응답하세요:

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
사용자에게 파일을 보내려면 핸들러에서 `download`을 반환하세요. 브라우저는 파일 경로의 마지막 부분을 이름으로 사용하여 파일을 저장하며, `name`로 다른 이름을 지정할 수 있습니다. PDF나 이미지 같은 파일을 브라우저에 표시하려면 대신 `response`을 반환하세요. 둘 다 파일이 없으면 `404`로 응답합니다:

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
모든 다운로드가 핸들러를 거치므로 매번 사용자의 권한을 확인할 수 있습니다. 청구서와 같은 비공개 파일에는 누구나 공유할 수 있는 URL 대신 다운로드를 사용하세요.

<a name="file-urls"></a>
<!-- ### File URLs -->
### File URLs

<!-- `url` returns a file's public URL. It works for the `public` disk, other local disks with `public()`, and S3 disks: -->
`url`은 파일의 공개 URL을 반환합니다. `public` 디스크, `public()`이 있는 다른 로컬 디스크, S3 디스크에서 사용할 수 있습니다:

```rust
use laravel::storage;

let url = storage::disk("public")?.url("avatars/1.png").await?;
```

<!-- On the `public` disk, this URL is `https://example.com/storage/avatars/1.png`. On an S3 disk, the URL starts with `AWS_URL` when you set it, and with the bucket's own URL otherwise. -->
`public` 디스크에서 이 URL은 `https://example.com/storage/avatars/1.png`입니다. S3 디스크에서는 `AWS_URL`을 설정하면 URL이 해당 값으로 시작하고, 그렇지 않으면 버킷 자체의 URL로 시작합니다.

<a name="temporary-urls"></a>
<!-- ### Temporary URLs -->
### Temporary URLs

<!-- To share a private file for a short time, create a temporary URL. Anyone with the URL may download the file until it expires, so check the user's permission before you give one out: -->
비공개 파일을 잠시 공유하려면 임시 URL을 생성하세요. URL이 있는 사람은 누구나 만료될 때까지 파일을 다운로드할 수 있으므로, URL을 제공하기 전에 사용자의 권한을 확인하세요:

```rust
use laravel::prelude::*;
use laravel::storage;

let url = storage::temporary_url("invoices/1.pdf", 5.minutes()).await?;
```

<!-- On a local disk, Laravel signs the URL with your application key and serves the file from the disk's mount, so a local disk needs a [mount](#the-public-disk) for temporary URLs. On S3, the URL takes the browser straight to your bucket. -->
로컬 디스크에서 Laravel은 애플리케이션 키로 URL에 서명하고 디스크의 마운트에서 파일을 제공하므로, 로컬 디스크에서 임시 URL을 사용하려면 [mount](#the-public-disk)이 필요합니다. S3에서는 URL이 브라우저를 버킷으로 바로 연결합니다.

<!-- A browser may also upload a file straight to a disk. On S3, this keeps large files, such as videos, from passing through your application. `temporary_upload_url` returns the URL, along with the method and headers that the browser must send unchanged: -->
브라우저에서 디스크로 파일을 직접 업로드할 수도 있습니다. S3에서는 이렇게 하면 동영상과 같은 대용량 파일이 애플리케이션을 거치지 않습니다. `temporary_upload_url`은 URL과 함께 브라우저가 변경 없이 전송해야 하는 메서드와 헤더를 반환합니다:

```rust
let upload = storage::temporary_upload_url("incoming/video.mp4", 5.minutes()).await?;

// Send upload.url, upload.method, and upload.headers to the browser...
```

<a name="file-metadata"></a>
<!-- ### File metadata -->
### File metadata

<!-- `size`, `last_modified`, and `mime_type` return a file's details, and `metadata` returns all three at once: -->
`size`, `last_modified`, `mime_type`는 파일의 세부 정보를 반환하고, `metadata`은 이 세 가지를 한 번에 반환합니다:

```rust
use laravel::storage;

let bytes = storage::size("reports/monthly.csv").await?;

let modified = storage::last_modified("reports/monthly.csv").await?;
```

<!-- The MIME type comes from the file's name or from the storage service, not from the file's contents, so don't trust it to tell you what the file holds. -->
MIME 타입은 파일 내용이 아니라 파일 이름이나 스토리지 서비스에서 가져오므로, 파일에 무엇이 들어 있는지 판단할 때 이를 신뢰하지 마세요.

<a name="storing-files"></a>
<!-- ## Storing files -->
## Storing files

<!-- `put` writes a file, and replaces any file already at the path. It takes text or bytes, owned or borrowed. This stores a report, then an avatar that the [HTTP client](http-client.md) downloads: -->
`put`은 파일을 쓰며, 해당 경로에 이미 파일이 있으면 교체합니다. 소유하거나 빌린 텍스트 또는 바이트를 받습니다. 다음은 보고서를 저장한 다음, [HTTP client](http-client.md)이 다운로드한 아바타를 저장합니다:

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
`put`은 파일 전체를 메모리에 보관합니다. 동영상이나 데이터베이스 내보내기 파일과 같은 대용량 파일에는 바이트가 도착하는 대로 파일을 쓰는 `write_stream`을 사용하세요. 다음은 파트너 API에서 가져온 대용량 내보내기 파일을 S3에 저장합니다:

```rust
use laravel::http::client;
use laravel::storage;
use laravel::stream::TryStreamExt;

let export = client::get("https://partner.example.com/exports/orders.csv").stream().await?;

let chunks = export.chunks().map_err(laravel::Error::from);

storage::disk("s3")?.write_stream("exports/orders.csv", Box::pin(chunks)).await?;
```

<!-- `read_stream` reads a file the same way. Its `stream` field yields the file's bytes, which you may pass to `write_stream` on another disk. -->
`read_stream`도 같은 방식으로 파일을 읽습니다. `stream` 필드는 파일의 바이트를 제공하며, 이를 다른 디스크의 `write_stream`에 전달할 수 있습니다.

<a name="copying-and-moving-files"></a>
<!-- ### Copying and moving files -->
### Copying and moving files

<!-- `copy` and `move_to` copy or move a file within a disk. `copy_to_disk` and `move_to_disk` copy or move a file to the same path on another disk, and `to` gives it a new path there: -->
`copy` 및 `move_to`은 디스크 내에서 파일을 복사하거나 이동합니다. `copy_to_disk` 및 `move_to_disk`은 파일을 다른 디스크의 동일한 경로로 복사하거나 이동하며, `to`는 해당 디스크에서 새 경로를 지정합니다:

```rust
use laravel::storage;

storage::copy("reports/annual.pdf", "archive/annual.pdf").await?;

let local = storage::disk("local")?;
let s3 = storage::disk("s3")?;

local.copy_to_disk(&s3, "reports/annual.pdf").await?;
local.move_to_disk(&s3, "reports/annual.pdf").to("archive/annual.pdf").await?;
```

<!-- Moving a file to another disk copies it, then deletes the original. If the copy fails, the original stays where it was. -->
파일을 다른 디스크로 이동하면 파일을 복사한 다음 원본을 삭제합니다. 복사에 실패하면 원본은 기존 위치에 그대로 남습니다.

<a name="file-uploads"></a>
<!-- ### File uploads -->
### File uploads

<!-- Most files that your users send you, such as avatars and documents, arrive as uploads. Declare the upload as an `UploadedFile` field of a [validated form](validation.md#files), then call `store` with a directory. `store` saves the file in that directory under a random name, with an extension that matches its contents. It returns the file's path on the disk, for you to keep in your database: -->
아바타나 문서처럼 사용자가 보내는 대부분의 파일은 업로드로 전달됩니다. 업로드를 [validated form](validation.md#files)의 `UploadedFile` 필드로 선언한 다음, 디렉터리를 지정하여 `store`를 호출하세요. `store`는 해당 디렉터리에 임의의 이름과 파일 내용에 맞는 확장자로 파일을 저장합니다. 데이터베이스에 보관할 수 있도록 디스크상의 파일 경로를 반환합니다:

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
`disk`가 없으면 `store`은 기본 디스크를 사용합니다. 파일 이름을 지정하려면 `store_as`를 사용하세요. 이 핸들러는 각 사용자의 ID를 아바타 파일 이름으로 사용합니다:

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
`extension`는 사용자가 지정한 이름이 아니라 파일의 바이트에서 결정되므로 사용자가 선택할 수 없습니다. `image` 규칙을 통과하면 항상 `png` 또는 `jpg` 같은 이미지 유형입니다.

<!-- Never pass the upload's `client_name` to `store_as`. The user chooses that name, so one user could name their upload after another user's avatar and replace it. [Requests](requests.md#files) describes the other details of an `UploadedFile`. -->
업로드의 `client_name`를 `store_as`에 절대로 전달하지 마세요. 이 이름은 사용자가 선택하므로, 한 사용자가 업로드 파일의 이름을 다른 사용자의 아바타와 같게 지정하여 덮어쓸 수 있습니다. [Requests](requests.md#files)에서는 `UploadedFile`의 다른 세부 사항을 설명합니다.

<a name="deleting-files"></a>
<!-- ## Deleting files -->
## Deleting files

<!-- `delete` removes a file. Deleting a file that isn't there succeeds: -->
`delete`는 파일을 삭제합니다. 존재하지 않는 파일을 삭제해도 성공합니다:

```rust
use laravel::storage;

storage::delete("avatars/1.png").await?;
```

<a name="directories"></a>
<!-- ## Directories -->
## Directories

<!-- `files` lists the files in a directory, and `all_files` also lists the files in its subdirectories. `directories` and `all_directories` list directories the same way. Each returns a stream of paths, which `try_collect` collects into a `Vec`: -->
`files`는 디렉터리의 파일 목록을 나열하고, `all_files`는 하위 디렉터리의 파일도 나열합니다. `directories`와 `all_directories`는 같은 방식으로 디렉터리 목록을 나열합니다. 각각 경로 스트림을 반환하며, `try_collect`는 이를 `Vec`로 수집합니다:

```rust
use laravel::storage;
use laravel::stream::TryStreamExt;

let reports: Vec<String> = storage::files("reports")?.try_collect().await?;
```

<!-- `make_directory` creates a directory, and `delete_directory` deletes a directory with everything in it. -->
`make_directory`는 디렉터리를 생성하고, `delete_directory`는 디렉터리와 그 안의 모든 항목을 삭제합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- `storage::fake` replaces a disk with an empty temporary directory for the rest of the test, even when the disk uses S3. Fake the disk at the start of the test, before any request uses it. This test uploads an avatar to the `store_as` handler from [File uploads](#file-uploads): -->
`storage::fake`는 디스크가 S3를 사용하더라도 테스트가 끝날 때까지 디스크를 빈 임시 디렉터리로 대체합니다. 테스트 시작 시 요청에서 디스크를 사용하기 전에 디스크를 가짜로 대체하세요. 이 테스트는 [File uploads](#file-uploads)의 `store_as` 핸들러에 아바타를 업로드합니다:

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
`assert_missing`는 파일이 없는지 확인하고, `assert_contents`는 파일의 바이트를 확인합니다. 각 테스트의 가짜 디스크는 해당 테스트의 애플리케이션에 속하므로, 동시에 실행되는 테스트는 파일을 공유하지 않습니다. [Testing](testing.md)에서는 다른 종류의 요청을 보내는 방법을 설명합니다.
