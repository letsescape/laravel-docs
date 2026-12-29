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
애플리케이션은 사용자 아바타, 생성한 청구서, 야간 보고서 내보내기 등 다양한 파일을 저장합니다. `laravel::storage` 모듈은 로컬 파일시스템, [Laravel Cloud Object Storage](#laravel-cloud-object-storage), S3 호환 객체 저장소에 공통 API를 제공하므로 파일이 로컬에 있든 클라우드에 있든 같은 코드로 읽고 쓸 수 있습니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Files live on named disks, where each disk maps to either a local directory or an S3-compatible bucket. The `FILESYSTEM_DISK` environment variable selects the default disk used by top-level functions in `laravel::storage`. Laravel configures three disks out of the box: -->
파일은 이름이 있는 디스크에 저장되며 각 디스크는 로컬 디렉터리나 S3 호환 버킷에 대응합니다. `FILESYSTEM_DISK` 환경 변수는 `laravel::storage`의 최상위 함수가 사용하는 기본 디스크를 선택합니다. Laravel은 기본적으로 세 디스크를 설정합니다.

<!--
| Disk | Location | Access |
| --- | --- | --- |
| `local` | `storage/app/private` (default disk). | Your handlers and [temporary URLs](#temporary-urls). |
| `public` | `storage/app/public`. | Publicly downloadable from `/storage`. |
| `s3` | Bucket configured via `AWS_*` variables. | Controlled by your bucket policy. |
-->
| 디스크 | 위치 | 접근 권한 |
| --- | --- | --- |
| `local` | `storage/app/private` (기본 디스크). | 핸들러 및 [temporary URLs](#temporary-urls). |
| `public` | `storage/app/public`. | `/storage`에서 누구나 다운로드할 수 있습니다. |
| `s3` | `AWS_*` 변수를 통해 구성된 버킷. | 버킷 정책에 따라 제어됨. |

<!-- Most applications only need these built-in disks. To add another disk, create a `src/config/filesystems.rs` [configuration file](configuration.md#config-files) starting from `Filesystems::from_env` and register your disk. Local disk roots are resolved relative to your application's base path: -->
대부분의 애플리케이션에는 기본 제공 디스크만으로 충분합니다. 디스크를 추가하려면 `Filesystems::from_env`에서 시작하는 `src/config/filesystems.rs` [configuration file](configuration.md#config-files)을 만들고 디스크를 등록하세요. 로컬 디스크 루트는 애플리케이션 기본 경로에 대한 상대 경로로 해석합니다.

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
`src/config/mod.rs`에 모듈을 등록하세요.

```rust
mod filesystems;
```

<a name="the-public-disk"></a>
<!-- ### The public disk -->
### The public disk

<!-- The `public` disk stores files intended to be publicly accessible, like user avatars. Laravel serves its files directly at `/storage`, so a file stored at `avatars/1.png` is served at `https://example.com/storage/avatars/1.png`. -->
`public` 디스크는 사용자 아바타처럼 공개적으로 접근할 수 있도록 의도된 파일을 저장합니다. Laravel은 이 디스크의 파일을 `/storage`에서 직접 제공하므로, `avatars/1.png`에 저장된 파일은 `https://example.com/storage/avatars/1.png`에서 제공됩니다.

<!-- Custom local disks are not served over HTTP until you assign a mount path. With only a mount path, files can only be downloaded via [temporary URLs](#temporary-urls). Chain `.public()` to allow direct public downloads as well: -->
사용자 정의 로컬 디스크는 마운트 경로를 지정하기 전까지 HTTP로 제공되지 않습니다. 마운트 경로만 지정하면 파일은 [temporary URLs](#temporary-urls)을 통해서만 다운로드할 수 있습니다. 직접 공개 다운로드도 허용하려면 `.public()`을 체이닝하세요:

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
이 설정에서 `images` 디스크의 `banners/hero.png`에 저장한 파일은 `https://example.com/images/banners/hero.png`로 공개 제공됩니다. `documents` 디스크의 파일은 `/documents` 아래에서 서명된 [temporary URLs](#temporary-urls)를 통해서만 접근할 수 있습니다.

<!-- If one of your application routes matches the same path as a disk mount, your route takes precedence. -->
애플리케이션 라우트와 디스크 마운트 경로가 같으면 애플리케이션 라우트가 우선합니다.

<a name="laravel-cloud-object-storage"></a>
<!-- ### Laravel Cloud Object Storage -->
### Laravel Cloud Object Storage

<!-- When deploying to [Laravel Cloud](https://laravel.com/cloud), store uploaded and generated files in [Laravel Cloud Object Storage](https://laravel.com/cloud/docs/resources/object-storage) buckets instead of the local filesystem, since container disks are reset on each deploy and aren't shared across instances. Laravel Cloud Object Storage works out of the box with no extra Cargo features or AWS SDK dependency. -->
[Laravel Cloud](https://laravel.com/cloud)에 배포할 때는 업로드한 파일과 생성한 파일을 로컬 파일시스템 대신 [Laravel Cloud Object Storage](https://laravel.com/cloud/docs/resources/object-storage) 버킷에 저장하세요. 컨테이너 디스크는 배포할 때마다 초기화되며 인스턴스 간에 공유되지 않기 때문입니다. Laravel Cloud Object Storage는 추가 Cargo 기능이나 AWS SDK 의존성 없이 바로 사용할 수 있습니다.

<!-- When you attach a bucket to an environment in the Laravel Cloud dashboard, Laravel registers it automatically under the disk name you chose. That replaces any built-in disk with the same name (like `local` or `public`), so your application can keep using local disks in development and switch to Cloud buckets in production without changing your code. If you mark a bucket as the environment's default disk in the dashboard, top-level `laravel::storage` calls target that bucket automatically. -->
Laravel Cloud 대시보드에서 환경에 버킷을 연결하면 Laravel이 선택한 디스크 이름으로 버킷을 자동 등록합니다. 이 버킷은 이름이 같은 내장 디스크(예: `local` 또는 `public`)를 대체하므로, 애플리케이션은 코드 변경 없이 개발 환경에서는 로컬 디스크를 계속 사용하고 프로덕션 환경에서는 Cloud 버킷으로 전환할 수 있습니다. 대시보드에서 버킷을 해당 환경의 기본 디스크로 지정하면 최상위 `laravel::storage` 호출은 자동으로 해당 버킷을 대상으로 합니다.

<!-- A bucket's visibility applies to all of its files. Files in a public bucket have [public URLs](#file-urls) served from the bucket's public domain, while files in a private bucket are only accessible through signed [temporary URLs](#temporary-urls) (valid for up to seven days). If your application stores both public and private files, attach a private bucket as the default disk and a public bucket named `public`. -->
버킷의 공개 여부는 버킷에 있는 모든 파일에 적용됩니다. 공개 버킷의 파일에는 버킷의 공개 도메인에서 제공되는 [public URLs](#file-urls)이 있으며, 비공개 버킷의 파일은 서명된 [temporary URLs](#temporary-urls)(최대 7일간 유효)을 통해서만 접근할 수 있습니다. 애플리케이션이 공개 파일과 비공개 파일을 모두 저장한다면 비공개 버킷을 기본 디스크로 연결하고, `public`이라는 이름의 공개 버킷을 연결하세요.

<!-- To connect to a Laravel Cloud bucket from outside Laravel Cloud (for example, during local development), register a `LaravelCloudDisk` in `src/config/filesystems.rs` using the bucket name, endpoint, and access keys from the dashboard (omit `.public_url(..)` for a private bucket): -->
Laravel Cloud 외부에서(예: 로컬 개발 중에) Laravel Cloud 버킷에 연결하려면 대시보드의 버킷 이름, 엔드포인트, 액세스 키를 사용하여 `src/config/filesystems.rs`에 `LaravelCloudDisk`을 등록하세요(비공개 버킷의 경우 `.public_url(..)` 생략):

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
Amazon S3 또는 S3 호환 객체 스토어에 파일을 저장하려면 Laravel의 `s3` Cargo 기능을 활성화합니다:

```shell
cargo add laravel-rust --features s3
```

<!-- Next, set the `AWS_*` variables in your `.env` file. If you omit the access key and secret, the disk falls back to the AWS SDK's default credential chain, such as an EC2 or ECS IAM role: -->
다음으로 `.env` 파일의 `AWS_*` 변수를 설정하세요. 접근 키와 비밀 키를 생략하면 EC2나 ECS IAM 역할과 같은 AWS SDK의 기본 자격 증명 체인을 사용합니다.

```ini
FILESYSTEM_DISK=s3

AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret
AWS_DEFAULT_REGION=us-east-1
AWS_BUCKET=your-bucket
```

<!-- The `s3` disk works with any S3-compatible service, including Cloudflare R2, DigitalOcean Spaces, and MinIO. Set `AWS_ENDPOINT` to your provider's endpoint, and enable `AWS_USE_PATH_STYLE_ENDPOINT` for providers like MinIO that require path-style URLs: -->
`s3` 디스크는 Cloudflare R2, DigitalOcean Spaces, MinIO를 비롯한 모든 S3 호환 서비스에서 작동합니다. `AWS_ENDPOINT`을 제공업체의 엔드포인트로 설정하고, MinIO처럼 경로 스타일 URL이 필요한 제공업체의 경우 `AWS_USE_PATH_STYLE_ENDPOINT`을 활성화하세요:

```ini
AWS_ENDPOINT=https://objects.example.com
AWS_USE_PATH_STYLE_ENDPOINT=true
AWS_URL=https://cdn.example.com
```

<!-- `AWS_URL` sets the base URL for [public file URLs](#file-urls), for example a CDN domain. Your bucket's policy controls whether files are publicly readable; Laravel never alters object ACLs, so generating a public URL for a private bucket does not expose the file. -->
`AWS_URL`은 [public file URLs](#file-urls)의 기본 URL(예: CDN 도메인)을 설정합니다. 파일을 공개적으로 읽을 수 있는지는 버킷 정책이 제어합니다. Laravel은 객체 ACL을 절대 변경하지 않으므로, 비공개 버킷의 공개 URL을 생성해도 파일이 노출되지 않습니다.

<!-- Set `AWS_PREFIX` to store files under a prefix. With `AWS_PREFIX=team`, writing `reports/may.pdf` creates the object `team/reports/may.pdf`. Public and temporary URLs include `team/`, while listings return `reports/may.pdf`. -->
접두사 아래에 파일을 저장하려면 `AWS_PREFIX`를 설정합니다. `AWS_PREFIX=team`으로 설정한 경우 `reports/may.pdf`를 쓰면 `team/reports/may.pdf` 객체가 생성됩니다. 공개 URL과 임시 URL에는 `team/`가 포함되지만, 목록 조회 시에는 `reports/may.pdf`가 반환됩니다.

<!-- To configure another disk, add an `S3Disk` in `src/config/filesystems.rs`: -->
다른 디스크를 설정하려면 `src/config/filesystems.rs`에 `S3Disk`를 추가합니다:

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
기본적으로 S3 디스크는 연결이 수립될 때까지 최대 3.1초 동안 기다리며, 연결된 후에는 요청 타임아웃이 없습니다. S3 작업의 대기 시간에 상한을 설정하려면 `S3Disk` 설정에 `connect_timeout`과 `timeout`을 체이닝합니다:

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
`timeout` 제한은 각각의 요청 시도에 적용되며(AWS SDK는 타임아웃된 시도를 자동으로 재시도합니다), 파일 콘텐츠를 업로드하는 데 걸리는 시간도 포함합니다. 따라서 가장 큰 파일을 업로드하기에 충분한 값을 선택합니다.

<a name="s3-encryption-and-storage-class"></a>
<!-- #### Encryption and storage class -->
#### Encryption and storage class

<!-- If your bucket's policy rejects uploads that don't request server-side encryption, every write from a default S3 disk fails with `AccessDenied`. To request encryption for every file a disk stores, chain `server_side_encryption` onto your `S3Disk` configuration. You may also choose the KMS key that encrypts the files, and a cheaper storage class for files you rarely read: -->
버킷의 정책이 서버 측 암호화를 요청하지 않는 업로드를 거부한다면, 기본 S3 디스크의 모든 쓰기 작업은 `AccessDenied` 오류로 실패합니다. 디스크에 저장하는 모든 파일에 암호화를 요청하려면 `S3Disk` 설정에 `server_side_encryption`을 체이닝합니다. 파일을 암호화할 KMS 키와 자주 읽지 않는 파일에 사용할 더 저렴한 스토리지 클래스도 선택할 수 있습니다:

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
S3가 관리하는 키를 사용하려면 `server_side_encryption`에 `AES256`을 전달하고 `kms_key_id`와 `bucket_key_enabled`는 생략합니다. `bucket_key_enabled` 메서드는 S3 Bucket Key를 활성화하여 KMS에 보내는 요청을 줄임으로써 KMS 비용을 낮춥니다.

<!-- The disk applies these options to the files it writes and copies, and to [temporary upload URLs](#temporary-urls). For those URLs, the options are part of `upload.headers`, so S3 rejects an upload that leaves them out. -->
디스크는 쓰거나 복사하는 파일과 [temporary upload URLs](#temporary-urls)에 이 옵션을 적용합니다. 이러한 URL에서는 옵션이 `upload.headers`의 일부이므로, 옵션이 빠진 업로드는 S3가 거부합니다.

<a name="s3-client"></a>
<!-- #### Using the S3 client -->
#### Using the S3 client

<!-- S3 can do more than a disk has methods for, such as changing the `Cache-Control` header of a file you've already uploaded. For these requests, call `s3_bucket` to get the disk's own AWS SDK client along with its bucket name. The `key` method turns a path on the disk into an object key, including the disk's prefix. Import SDK types from `laravel::storage::aws_sdk_s3` so your code always matches the version of the SDK that Laravel uses: -->
S3는 이미 업로드한 파일의 `Cache-Control` 헤더를 변경하는 등 디스크의 메서드가 제공하는 것보다 더 많은 작업을 수행할 수 있습니다. 이러한 요청을 보내려면 `s3_bucket`을 호출하여 디스크 자체의 AWS SDK 클라이언트와 버킷 이름을 가져옵니다. `key` 메서드는 디스크의 경로를 디스크 접두사를 포함한 객체 키로 변환합니다. 코드가 항상 Laravel에서 사용하는 SDK 버전과 일치하도록 `laravel::storage::aws_sdk_s3`에서 SDK 타입을 가져옵니다:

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
클라이언트는 디스크의 암호화 및 스토리지 클래스를 적용하지 않고 작성한 요청을 그대로 전송합니다. S3는 파일의 메타데이터를 교체할 때 이 설정을 유지하지 않으므로, 이 예제에서는 콘텐츠 타입과 함께 다시 설정합니다. 또한 S3는 `copy_source`가 URL 인코딩되어 있어야 하므로, 경로에 공백이나 기타 특수 문자가 있으면 키를 인코딩합니다.

<!-- The `s3_bucket` method returns an error for disks that aren't on S3, including a [fake](#testing) disk in your tests. -->
`s3_bucket` 메서드는 테스트의 [fake](#testing) 디스크를 비롯해 S3를 사용하지 않는 디스크에 대해 오류를 반환합니다.

<a name="read-through-disks"></a>
<!-- ### Read-through disks -->
### Read-through disks

<!-- When migrating files from one disk to another (for example, moving from local storage to S3), a read-through disk lets your application stay online during the transition. Reads check the primary disk first and fall back to the secondary disk on a miss, while writes always target the primary disk: -->
한 디스크에서 다른 디스크로 파일을 마이그레이션할 때(예: 로컬 스토리지에서 S3로 이동), 리드스루 디스크를 사용하면 전환 중에도 애플리케이션을 온라인 상태로 유지할 수 있습니다. 읽기 작업은 먼저 기본 디스크를 확인하고 파일이 없으면 보조 디스크에서 읽으며, 쓰기 작업은 항상 기본 디스크를 대상으로 합니다:

```rust
use laravel::config::filesystems::ReadThroughDisk;

filesystems.add_disk("uploads", ReadThroughDisk::new("s3", "local"));
```

<!-- By default, when a read hits the fallback disk, Laravel copies the file to the primary disk so future reads are served from there. If that promotion copy fails, the read still succeeds unless you chain `.throw_on_promotion_failure()`. To disable automatic promotion altogether, chain `.without_promotion()`. -->
기본적으로 읽기가 대체 디스크에 적중하면 Laravel은 파일을 기본 디스크에 복사해 이후 읽기를 그곳에서 처리합니다. 이 승격 복사가 실패해도 `.throw_on_promotion_failure()`를 연결하지 않았다면 읽기는 성공합니다. 자동 승격을 완전히 끄려면 `.without_promotion()`을 연결하세요.

<!-- Deleting a file removes it from both disks so stale copies cannot resurface from the fallback. -->
파일을 삭제하면 두 디스크에서 모두 제거하므로 오래된 사본이 대체 디스크에서 다시 나타나지 않습니다.

<a name="obtaining-disk-instances"></a>
<!-- ## Obtaining disk instances -->
## Obtaining disk instances

<!-- Top-level functions in `laravel::storage` operate on your default disk. For example, this handler writes a CSV report to the default disk: -->
`laravel::storage`의 최상위 함수는 기본 디스크에서 작동합니다. 예를 들어 다음 핸들러는 기본 디스크에 CSV 보고서를 작성합니다.

```rust
use laravel::prelude::*;
use laravel::storage;

pub async fn store() -> laravel::Result<Redirect> {
    storage::put("reports/monthly.csv", "name,total\nTaylor,42\n").await?;

    Ok(Redirect::back())
}
```

<!-- To target a specific disk, pass its name to `storage::disk`, which returns a disk handle with the same methods: -->
특정 디스크를 대상으로 하려면 `storage::disk`에 이름을 전달하세요. 같은 메서드를 가진 디스크 핸들을 반환합니다.

```rust
storage::disk("s3")?
    .put("reports/monthly.csv", "name,total\nTaylor,42\n")
    .await?;
```

<!-- Storage functions work anywhere your application runs, including handlers, console commands, and queued jobs. Paths are relative to the disk's root, so `reports/monthly.csv` on the `local` disk maps to `storage/app/private/reports/monthly.csv`. Paths starting with `/` or containing `..` segments are rejected with `storage::InvalidPath`. -->
저장소 함수는 핸들러, 콘솔 명령어, 큐 잡 등 애플리케이션 어디에서나 작동합니다. 경로는 디스크 루트에 대한 상대 경로이므로 `local` 디스크의 `reports/monthly.csv`는 `storage/app/private/reports/monthly.csv`에 대응합니다. `/`로 시작하거나 `..` 세그먼트가 있는 경로는 `storage::InvalidPath`로 거부됩니다.

<a name="on-demand-disks"></a>
<!-- ### On-demand disks -->
### On-demand disks

<!-- When you need a disk that isn't defined in your configuration (for instance, a directory passed to a console command), build one dynamically with `storage::build`: -->
구성에 정의되지 않은 디스크가 필요한 경우(예: 콘솔 명령에 전달된 디렉터리), `storage::build`으로 동적으로 생성하세요:

```rust
use laravel::config::filesystems::LocalDisk;
use laravel::storage;

let imports = storage::build(LocalDisk::new("/var/imports"))?;

let orders = imports.get("orders.csv").await?;
```

<!-- On-demand local disks are not registered as HTTP mounts and cannot generate URLs, though they can still serve [downloads](#downloading-files). On-demand S3 and custom disks can generate public and temporary URLs when their driver supports them. -->
온디맨드 로컬 디스크는 HTTP 마운트로 등록되지 않으며 URL을 생성할 수 없지만, [downloads](#downloading-files)은 제공할 수 있습니다. 온디맨드 S3 디스크와 사용자 정의 디스크는 드라이버가 지원하는 경우 공개 URL과 임시 URL을 생성할 수 있습니다.

<a name="retrieving-files"></a>
<!-- ## Retrieving files -->
## Retrieving files

<!-- Use `storage::get` to read a file's bytes, or `storage::json` to deserialize a JSON file into any type implementing `Deserialize`: -->
파일의 바이트를 읽으려면 `storage::get`을, JSON 파일을 `Deserialize` 구현 타입으로 역직렬화하려면 `storage::json`을 사용하세요.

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
`get`과 `json`은 파일 전체를 메모리에 버퍼링하므로 8MiB보다 큰 파일을 `storage::TooLarge`로 거부합니다. 더 큰 파일은 `get_with_limit`으로 제한을 높이거나 `read_stream`으로 청크 단위 스트리밍하세요.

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
`storage::exists`나 `storage::missing`으로 파일 존재 여부를 확인하세요.

```rust
if storage::exists("reports/monthly.csv").await? {
    // ...
}
```

<!-- Reading a missing file returns `storage::NotFound`. Returning that error directly from a handler produces a `500` response, since missing internal files usually indicate a bug. When a request specifies the filename, convert `NotFound` into a `404`: -->
없는 파일을 읽으면 `storage::NotFound`를 반환합니다. 내부 파일 누락은 보통 버그를 뜻하므로 이 오류를 핸들러에서 직접 반환하면 `500` 응답이 나옵니다. 요청에서 파일명을 지정했다면 `NotFound`를 `404`로 변환하세요.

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
브라우저에 파일 저장을 요청하려면 핸들러에서 `storage::download`을 반환하세요. 기본적으로 브라우저는 경로의 파일명을 사용합니다. 이를 사용자 지정하려면 `.name(..)`을 체이닝하세요. 브라우저에서 파일을 인라인으로 표시하려면(PDF나 이미지 등) 대신 `storage::response`를 사용하세요. 두 방식 모두 파일이 없으면 `404`을 반환합니다:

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
다운로드는 핸들러를 거치므로 모든 요청에 대해 권한을 확인할 수 있습니다. 청구서와 같은 비공개 파일에는 공개 URL을 노출하는 대신 `download`을 사용하세요.

<a name="file-urls"></a>
<!-- ### File URLs -->
### File URLs

<!-- Call `url` to get a file's public URL on the `public` disk, a custom local disk marked with `.public()`, a public Laravel Cloud bucket, or an S3 disk: -->
`public` 디스크, `.public()`을 지정한 사용자 정의 로컬 디스크, 공개 Laravel Cloud 버킷, S3 디스크의 파일 공개 URL은 `url`을 호출해 가져오세요.

```rust
use laravel::storage;

let url = storage::disk("public")?.url("avatars/1.png").await?;
```

<!-- On the `public` disk, this returns `https://example.com/storage/avatars/1.png`. On a public Laravel Cloud bucket, it returns a URL under the bucket's public domain. On an S3 disk, it uses `AWS_URL` if configured, or the bucket's URL otherwise. -->
`public` 디스크에서는 `https://example.com/storage/avatars/1.png`를 반환합니다. 공개 Laravel Cloud 버킷에서는 버킷의 공개 도메인 아래 URL을 반환합니다. S3 디스크에서는 `AWS_URL`이 설정됐으면 이를, 아니면 버킷 URL을 사용합니다.

<a name="temporary-urls"></a>
<!-- ### Temporary URLs -->
### Temporary URLs

<!-- To grant time-limited access to a private file, generate a signed temporary URL: -->
비공개 파일에 시간제한이 있는 접근을 허용하려면 서명된 임시 URL을 생성하세요.

```rust
use laravel::prelude::*;
use laravel::storage;

let url = storage::temporary_url("invoices/1.pdf", 5.minutes()).await?;
```

<!-- On a local disk, Laravel signs the URL with `APP_KEY` and serves it from the disk's [mount](#the-public-disk). On S3 and Laravel Cloud, the presigned URL directs the browser straight to your bucket. -->
로컬 디스크에서는 Laravel이 `APP_KEY`로 URL에 서명하고 디스크의 [mount](#the-public-disk)에서 제공합니다. S3와 Laravel Cloud에서는 사전 서명된 URL이 브라우저를 버킷으로 직접 연결합니다.

<!-- To generate a temporary URL that tells the browser to download the file instead of displaying it, call `temporary_url` on a `storage::download` response. You may also use `name` to suggest a filename and `content_type` to set the file's MIME type: -->
브라우저에 파일을 표시하는 대신 다운로드하도록 지시하는 임시 URL을 생성하려면 `storage::download` 응답에서 `temporary_url`을 호출합니다. `name`으로 파일 이름을 제안하고 `content_type`으로 파일의 MIME 타입을 설정할 수도 있습니다:

```rust
let url = storage::download("invoices/1.pdf")?
    .name("Invoice.pdf")
    .content_type("application/pdf")
    .temporary_url(5.minutes())
    .await?;
```

<!-- For an inline preview, use `storage::response("invoices/1.pdf")?` instead. -->
대신 `storage::response("invoices/1.pdf")?`를 사용하면 인라인으로 미리 볼 수 있습니다.

<!-- You can also let browsers upload directly to a disk (avoiding routing large files like videos through your application server on S3 or Laravel Cloud) using `temporary_upload_url`, which returns the signed URL, HTTP method, and required headers: -->
`temporary_upload_url`을 사용하면 브라우저가 디스크에 직접 업로드하도록 할 수도 있습니다. S3나 Laravel Cloud에서 동영상 같은 큰 파일이 애플리케이션 서버를 거치는 것을 피할 수 있습니다. 이 함수는 서명된 URL, HTTP 메서드, 필수 헤더를 반환합니다.

```rust
let upload = storage::temporary_upload_url("incoming/video.mp4", 5.minutes()).await?;

// Send upload.url, upload.method, and upload.headers to the browser...
```

<!-- To require the browser to send a particular `Content-Type` header, use `temporary_upload_url_with_type`: -->
브라우저가 특정 `Content-Type` 헤더를 보내도록 요구하려면 `temporary_upload_url_with_type`을 사용합니다:

```rust
let upload = storage::temporary_upload_url_with_type(
    "incoming/video.mp4", 5.minutes(), "video/mp4",
).await?;
```

<!-- This URL requires the `Content-Type: video/mp4` header, but a client can send that header even when uploading a text file. If your application only accepts MP4 videos, validate the uploaded file before processing it. -->
이 URL에는 `Content-Type: video/mp4` 헤더가 필요하지만, 클라이언트는 텍스트 파일을 업로드할 때도 해당 헤더를 보낼 수 있습니다. 애플리케이션에서 MP4 동영상만 허용한다면 업로드된 파일을 처리하기 전에 유효성을 검증합니다.

<a name="file-paths"></a>
<!-- ### File paths -->
### File paths

<!-- Some tools only work with a real file on disk, like an image library or a command-line program. On a local disk, the `path` method returns where a file lives on the filesystem, and an empty path returns the disk's root. It returns `None` for non-local disks like S3, Laravel Cloud, or custom drivers, where you should read the file's bytes instead: -->
이미지 라이브러리나 명령줄 프로그램처럼 일부 도구는 디스크에 있는 실제 파일에서만 작동합니다. 로컬 디스크에서 `path` 메서드는 파일 시스템에서 파일의 위치를 반환하며, 빈 경로를 전달하면 디스크의 루트를 반환합니다. S3, Laravel Cloud 또는 사용자 정의 드라이버와 같은 비로컬 디스크에서는 `None`을 반환하므로, 대신 파일의 바이트를 읽어야 합니다:

```rust
use laravel::storage;

if let Some(path) = storage::disk("local")?.path("imports/orders.csv")? {
    // Hand `path` to a program that reads files...
}
```

<!-- The `storage::path` function does the same for the default disk. -->
`storage::path` 함수는 기본 디스크에 대해 동일하게 동작합니다.

<!-- A [read-through disk](#read-through-disks) returns its primary disk's path, even for a file that so far exists only on its fallback, and a [fake](#testing) disk returns a path inside its temporary directory. Neither the file nor its parent directories have to exist yet, so make sure the directory exists (for example with `make_directory`) before handing the path to a program that writes to it. Laravel's own reads and writes refuse a symbolic link that leads outside the disk's root, but a program you hand the path to follows it. -->
[read-through disk](#read-through-disks)는 지금까지 폴백 디스크에만 존재하는 파일이라도 기본 디스크의 경로를 반환하며, [fake](#testing) 디스크는 임시 디렉터리 안의 경로를 반환합니다. 파일과 상위 디렉터리는 아직 존재하지 않아도 되므로, 경로에 쓰는 프로그램에 해당 경로를 전달하기 전에 디렉터리가 존재하는지 확인해야 합니다(예를 들어 `make_directory` 사용). Laravel 자체의 읽기 및 쓰기 작업은 디스크의 루트 바깥을 가리키는 심볼릭 링크를 거부하지만, 경로를 전달받은 프로그램은 해당 링크를 따라갑니다.

<a name="file-metadata"></a>
<!-- ### File metadata -->
### File metadata

<!-- Use `size`, `last_modified`, and `mime_type` to inspect individual attributes, or `metadata` to retrieve all three in one call: -->
개별 속성을 조사하려면 `size`, `last_modified`, `mime_type`을, 한 번에 세 속성을 가져오려면 `metadata`를 사용하세요.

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
MIME 타입은 파일 바이트를 검사하지 않고 파일명이나 저장소 백엔드 보고값으로 추론하므로 보안 검증에 `mime_type`을 의존하지 마세요.

<a name="storing-files"></a>
<!-- ## Storing files -->
## Storing files

<!-- Use `storage::put` to write a file, replacing any existing file at that path. It accepts owned or borrowed strings and byte slices. For example, this stores a CSV string and an avatar fetched via the [HTTP client](http-client.md): -->
`storage::put`으로 파일을 쓰면 해당 경로의 기존 파일을 대체합니다. 소유하거나 빌린 문자열과 바이트 슬라이스를 받습니다. 예를 들어 다음 코드는 CSV 문자열과 [HTTP client](http-client.md)로 가져온 아바타를 저장합니다.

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
`put`은 파일 전체를 메모리에 보관합니다. 동영상이나 데이터베이스 내보내기처럼 큰 파일은 `write_stream`으로 청크가 도착하는 대로 저장소에 직접 스트리밍하세요.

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
저장소에서 청크 단위로 파일을 스트리밍하려면 `read_stream`을 호출하세요. `stream` 필드는 파일 바이트를 내보내며 다른 디스크의 `write_stream`으로 직접 전달할 수 있습니다.

<a name="copying-and-moving-files"></a>
<!-- ### Copying and moving files -->
### Copying and moving files

<!-- Use `copy` and `move_to` to copy or move files within a single disk, or `copy_to_disk` and `move_to_disk` to transfer files across disks (`copy_to_disk_as` and `move_to_disk_as` store the file at a different path on the destination disk): -->
한 디스크 안에서 복사나 이동하려면 `copy`와 `move_to`를, 디스크 간 전송에는 `copy_to_disk`와 `move_to_disk`를 사용하세요(`copy_to_disk_as`와 `move_to_disk_as`는 대상 디스크의 다른 경로에 저장합니다).

```rust
use laravel::storage;

storage::copy("reports/annual.pdf", "archive/annual.pdf").await?;

let local = storage::disk("local")?;
let s3 = storage::disk("s3")?;

local.copy_to_disk(&s3, "reports/annual.pdf").await?;

local.move_to_disk_as(&s3, "reports/annual.pdf", "archive/annual.pdf").await?;
```

<!-- Moving a file across disks copies it first and deletes the original only if the copy succeeds. -->
디스크 간 이동은 먼저 복사하고 복사가 성공한 경우에만 원본을 삭제합니다.

<a name="file-uploads"></a>
<!-- ### File uploads -->
### File uploads

<!-- User uploads (avatars, documents, and so on) arrive as `UploadedFile` fields on a [validated form](validation.md#files). Call `.store(directory)` to save the file under a randomly generated filename with an extension derived from its contents. `store` returns the stored path so you can persist it in your database: -->
사용자가 업로드한 파일(아바타, 문서 등)은 [validated form](validation.md#files)의 `UploadedFile` 필드로 전달됩니다. `.store(directory)`를 호출하면 파일 내용에서 도출한 확장자와 무작위로 생성된 파일명으로 파일이 저장됩니다. `store`은 저장된 경로를 반환하므로 데이터베이스에 영구 저장할 수 있습니다:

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
`.disk(..)`를 생략하면 기본 디스크에 씁니다. 파일명을 직접 선택하려면 `store_as`를 사용하세요. 예를 들어 다음 핸들러는 사용자 ID로 각 아바타의 이름을 정합니다.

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
`extension()`은 클라이언트가 제공한 파일명이 아닌 파일 내용을 검사하므로, `image` 유효성 검사 규칙을 통과하면 `png`나 `jpg` 같은 유효한 이미지 확장자임이 보장됩니다.

<!-- Never pass `client_name` to `store_as`, since users control that value and could overwrite another user's file. To learn more about inspecting uploaded files, check out the [file uploads](requests.md#files) section of the requests guide. -->
`client_name`은 사용자가 제어하는 값이며 다른 사용자의 파일을 덮어쓸 수 있으므로 절대로 `store_as`에 전달하지 마세요. 업로드된 파일을 검사하는 방법에 대한 자세한 내용은 요청 가이드의 [file uploads](requests.md#files) 섹션을 확인하세요.

<a name="deleting-files"></a>
<!-- ## Deleting files -->
## Deleting files

<!-- Use `storage::delete` to remove a file. Deleting a path that does not exist succeeds without error: -->
파일을 제거하려면 `storage::delete`를 사용하세요. 없는 경로를 삭제해도 오류 없이 성공합니다.

```rust
use laravel::storage;

storage::delete("avatars/1.png").await?;
```

<!-- To delete several files at once, pass their paths to `delete_many`. On S3 and Laravel Cloud disks, each request deletes up to 1,000 files: -->
여러 파일을 한 번에 삭제하려면 `delete_many`에 파일 경로를 전달합니다. S3와 Laravel Cloud 디스크에서는 요청당 최대 1,000개의 파일을 삭제합니다:

```rust
storage::delete_many([
    "reports/january.csv", 
    "reports/february.csv"
]).await?;
```

<!-- If some of the files can't be deleted, Laravel still deletes the others and returns a `storage::DeleteFailed` error, which lists each remaining path and the reason: -->
일부 파일을 삭제할 수 없는 경우에도 Laravel은 나머지 파일을 삭제하고, 남은 각 경로와 그 이유가 나열된 `storage::DeleteFailed` 오류를 반환합니다:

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
디렉터리의 파일 목록은 `files`, 중첩 하위 디렉터리 파일까지 포함하려면 `all_files`를 사용하세요. 마찬가지로 `directories`와 `all_directories`는 하위 디렉터리와 중첩 하위 디렉터리 목록을 반환합니다. 각 함수는 `try_collect`로 수집할 수 있는 경로 스트림을 반환합니다.

```rust
use laravel::storage;
use laravel::stream::TryStreamExt;

let reports: Vec<String> = storage::files("reports")?.try_collect().await?;
```

<!-- Use `make_directory` to create a directory along with any missing parent directories; if the directory already exists, it succeeds without error. Use `delete_directory` to delete a directory along with all of its contents: -->
`make_directory`는 없는 상위 디렉터리까지 함께 생성하며 이미 디렉터리가 있어도 오류 없이 성공합니다. 디렉터리와 모든 내용을 삭제하려면 `delete_directory`를 사용하세요.

```rust
storage::make_directory("reports/2026").await?;

storage::delete_directory("reports/2025").await?;
```

<a name="custom-drivers"></a>
<!-- ## Custom drivers -->
## Custom drivers

<!-- To store files in a backend without a built-in driver, such as Google Cloud Storage, Azure Blob Storage, or SFTP, implement the `laravel::storage::Driver` trait. Laravel validates paths, applies read limits, serves downloads, and coordinates [read-through disks](#read-through-disks) for you, so your driver only needs to implement six core operations: -->
Google Cloud Storage, Azure Blob Storage 또는 SFTP처럼 기본 제공 드라이버가 없는 백엔드에 파일을 저장하려면 `laravel::storage::Driver` 트레이트를 구현합니다. Laravel이 경로를 검증하고, 읽기 제한을 적용하고, 다운로드를 제공하며, [read-through disks](#read-through-disks)을 조정하므로 드라이버에서는 여섯 가지 핵심 작업만 구현하면 됩니다:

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
`Metadata::new(size)`, `ReadFile::new(metadata, stream)`, `NotFound::new(path)`, `DeleteFailed::new(failures)`을 사용하여 드라이버의 반환 값과 오류를 생성합니다. Laravel은 `laravel::stream`(`empty`, `once`, `iter`, `try_stream`, `TryStreamExt`), `laravel::storage::Bytes`, `laravel::http::{HeaderMap, Method}`을 다시 내보내므로 드라이버 패키지가 `futures-util`, `bytes` 또는 `http`에 직접 의존할 필요가 없습니다.

<!-- Optional capabilities have defaults on `Driver`, so you only override the ones your backend supports natively. Override `copy`, `rename`, `delete_many`, `read_range`, `make_directory`, or `directory_exists` when your service offers native operations instead of Laravel's streaming or sequential fallbacks. Override `url`, `temporary_url`, and `temporary_upload_url` to generate public and signed URLs, and override `location` to give each object a canonical identifier (such as `gs://bucket/path`) that prevents moves between two disk configurations pointing at the same bucket from deleting the file: -->
선택적 기능은 `Driver`에 기본 구현이 있으므로 백엔드에서 네이티브로 지원하는 기능만 재정의하면 됩니다. 서비스가 Laravel의 스트리밍 또는 순차적 대체 방식 대신 네이티브 작업을 제공하는 경우 `copy`, `rename`, `delete_many`, `read_range`, `make_directory` 또는 `directory_exists`를 재정의합니다. 공개 URL과 서명된 URL을 생성하려면 `url`, `temporary_url`, `temporary_upload_url`를 재정의하고, 각 객체에 정규 식별자(예: `gs://bucket/path`)를 부여하여 같은 버킷을 가리키는 두 디스크 설정 간에 이동할 때 파일이 삭제되지 않도록 하려면 `location`을 재정의합니다:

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
`src/app.rs`에서 드라이버를 이름으로 등록합니다. Laravel은 디스크의 첫 작업 시 팩토리를 지연 호출하면서 [container](container.md)와 디스크 설정을 전달합니다:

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
패키지는 [service provider's](packages.md#service-providers) `register` 메서드에서 드라이버를 등록할 수 있습니다. 다음으로 `src/config/filesystems.rs`에서 `DiskConfig::custom`로 드라이버 이름을 참조하는 디스크를 정의하고, 여러 디스크가 하나의 드라이버를 공유하는 경우 디스크별 설정을 추가합니다:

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
`.env`에서 디스크를 선택해 기본 디스크로 설정하거나, `storage::disk("gcs")?`로 이름을 지정해 접근할 수 있습니다:

```ini
FILESYSTEM_DISK=gcs
```

<!-- You can also create unnamed disks on demand with `storage::build(DiskConfig::custom("gcs").settings(..))` once the driver is registered. -->
드라이버를 등록한 후에는 `storage::build(DiskConfig::custom("gcs").settings(..))`로 이름 없는 디스크를 필요에 따라 생성할 수도 있습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Call `storage::fake` at the start of a test to replace any disk (including `s3`) with an isolated, empty temporary directory for the duration of the test: -->
테스트 시작 시 `storage::fake`를 호출하면 `s3`를 포함한 어떤 디스크든 테스트 동안 격리된 빈 임시 디렉터리로 대체합니다.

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
반환된 fake는 파일 부재와 정확한 바이트를 확인하는 `assert_missing`과 `assert_contents`도 제공합니다. 각 테스트의 fake는 자체 애플리케이션에 격리되므로 동시 테스트끼리 파일을 공유하지 않습니다. 테스트 요청 생성에 관한 자세한 내용은 [testing guide](testing.md#making-requests)를 참고하세요.
