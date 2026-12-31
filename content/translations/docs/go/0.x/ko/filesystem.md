<!-- # File Storage -->
# File Storage

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [The public disk](#the-public-disk)
    - [Laravel Cloud Object Storage](#laravel-cloud-object-storage)
    - [S3-compatible disks](#s3-compatible-disks)
        - [Timeouts](#s3-timeouts)
        - [Encryption and storage class](#s3-encryption-and-storage-class)
        - [AWS credentials](#aws-credentials)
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

<!-- Applications store all kinds of files, such as avatars that users upload, invoices you generate, and exports for a nightly report. The `storage` package gives you one API for files on your server's disk, in [Laravel Cloud Object Storage](#laravel-cloud-object-storage), and in S3-compatible object storage, so the code that reads and writes a file stays the same whether the file lives on your server or in the cloud. -->
애플리케이션은 사용자가 업로드하는 아바타, 생성한 청구서, 야간 보고서용 내보내기 파일 등 다양한 파일을 저장합니다. `storage` 패키지는 서버 디스크, [Laravel Cloud Object Storage](#laravel-cloud-object-storage), S3 호환 객체 스토리지의 파일을 하나의 API로 다룹니다. 따라서 파일이 서버에 있든 클라우드에 있든 동일한 코드로 읽고 쓸 수 있습니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Files live on named disks, and each disk is either a directory on your server or a bucket in S3-compatible storage. The `FILESYSTEM_DISK` environment variable names the default disk, which the `storage` package's functions use. Laravel defines three disks for you: -->
파일은 이름이 있는 디스크에 저장되며, 각 디스크는 서버의 디렉터리이거나 S3 호환 스토리지의 버킷입니다. `FILESYSTEM_DISK` 환경 변수는 `storage` 패키지 함수가 사용하는 기본 디스크의 이름을 지정합니다. Laravel은 다음 세 가지 디스크를 제공합니다.

<!--
| Disk | Location | Access |
| --- | --- | --- |
| `local` | `storage/app/private` (the default disk). | Your handlers and [temporary URLs](#temporary-urls). |
| `public` | `storage/app/public`. | Anyone, from `/storage`. |
| `s3` | The bucket that the `AWS_*` variables configure, once you set `AWS_BUCKET`. | Whoever your bucket's policy allows. |
-->
| 디스크 | 위치 | 접근 권한 |
| --- | --- | --- |
| `local` | `storage/app/private`(기본 디스크). | 핸들러 및 [temporary URLs](#temporary-urls). |
| `public` | `storage/app/public`. | 누구나 `/storage`에서 접근 가능. |
| `s3` | `AWS_BUCKET`를 설정하면 `AWS_*` 변수로 구성되는 버킷. | 버킷 정책에서 허용하는 모든 사용자. |

<!-- Most applications only need these disks. To add another disk (for example, a directory for documents), add it to `cfg.Filesystems.Disks` in the [`configure` function](configuration.md#changing-laravels-configuration) of your application's options, which Laravel runs for your application and its tests. A local disk's root is relative to your application's [base path](configuration.md#the-base-path): -->
대부분의 애플리케이션에는 이 디스크들만 있으면 됩니다. 다른 디스크(예: 문서용 디렉터리)를 추가하려면 애플리케이션 옵션의 [`configure` function](configuration.md#changing-laravels-configuration)에 있는 `cfg.Filesystems.Disks`에 추가하세요. Laravel은 애플리케이션과 해당 테스트를 위해 이를 실행합니다. 로컬 디스크의 루트는 애플리케이션의 [base path](configuration.md#the-base-path)를 기준으로 하는 상대 경로입니다:

```go
// bootstrap/app.go
package bootstrap

import (
	laravel "go.laravel.com"
	"go.laravel.com/config"
)

func Options() laravel.Options {
	return laravel.Options{
		Configure: configure,
		// ...
	}
}

func configure(cfg *config.Config, env *config.Env) {
	cfg.Filesystems.Disks["documents"] = config.LocalDisk{Root: "storage/app/documents"}
}
```

<a name="the-public-disk"></a>
<!-- ### The public disk -->
### The public disk

<!-- The `public` disk stores files that anyone may download, like user avatars. Laravel serves its files at `/storage`, so a file stored at `avatars/1.png` is served at `https://example.com/storage/avatars/1.png`. -->
`public` 디스크는 사용자 아바타처럼 누구나 다운로드할 수 있는 파일을 저장합니다. Laravel은 이 디스크의 파일을 `/storage`에서 제공하므로, `avatars/1.png`에 저장된 파일은 `https://example.com/storage/avatars/1.png`에서 제공됩니다.

<!-- A local disk that you add isn't served over HTTP until you give it a `Mount`, the URL path that serves the disk's files. With only a mount, the disk's files download only through [temporary URLs](#temporary-urls). Set `Public` to let anyone download them directly: -->
추가한 로컬 디스크는 디스크의 파일을 제공하는 URL 경로인 `Mount`를 지정하기 전까지 HTTP로 제공되지 않습니다. 마운트만 지정하면 디스크의 파일은 [temporary URLs](#temporary-urls)를 통해서만 다운로드할 수 있습니다. 누구나 파일을 직접 다운로드할 수 있도록 하려면 `Public`를 설정하세요:

```go
cfg.Filesystems.Disks["images"] = config.LocalDisk{
	Root:   "storage/app/images",
	Mount:  "/images",
	Public: true,
}

cfg.Filesystems.Disks["documents"] = config.LocalDisk{
	Root:  "storage/app/documents",
	Mount: "/documents",
}
```

<!-- With this configuration, anyone may download a file stored at `banners/hero.png` on the `images` disk from `https://example.com/images/banners/hero.png`, while files on the `documents` disk download from `/documents` only through temporary URLs. -->
이 설정에서는 누구나 `images` 디스크의 `banners/hero.png` 파일을 `https://example.com/images/banners/hero.png`에서 다운로드할 수 있습니다. 반면 `documents` 디스크의 파일은 임시 URL을 통해서만 `/documents`에서 다운로드할 수 있습니다.

<!-- If one of your application's routes matches a request for a file, your route takes precedence. For example, `/{locale}/about` handles `/storage/about`. A broader wildcard route such as `/{path...}` still leaves files under `/storage` to the disk. -->
애플리케이션의 라우트 중 하나가 파일 요청과 일치하면 해당 라우트가 우선합니다. 예를 들어 `/{locale}/about`은 `/storage/about`을 처리합니다. `/{path...}`와 같이 더 넓은 범위의 와일드카드 라우트가 있어도 `/storage` 아래의 파일은 여전히 디스크에서 처리합니다.

<a name="laravel-cloud-object-storage"></a>
<!-- ### Laravel Cloud Object Storage -->
### Laravel Cloud Object Storage

<!-- When you deploy to [Laravel Cloud](https://laravel.com/cloud), keep uploaded and generated files in [Laravel Cloud Object Storage](https://laravel.com/cloud/docs/resources/object-storage) buckets rather than on the server's disk, because each deploy starts with a fresh disk and your instances don't share one. Laravel Cloud Object Storage works out of the box, with no AWS SDK to install. -->
[Laravel Cloud](https://laravel.com/cloud)에 배포할 때는 업로드한 파일과 생성한 파일을 서버 디스크 대신 [Laravel Cloud Object Storage](https://laravel.com/cloud/docs/resources/object-storage) 버킷에 보관하세요. 배포할 때마다 새 디스크로 시작하며 인스턴스 간에 디스크를 공유하지 않기 때문입니다. Laravel Cloud Object Storage는 AWS SDK를 설치할 필요 없이 바로 사용할 수 있습니다.

<!-- When you attach a bucket to an environment in the Laravel Cloud dashboard, Laravel adds a disk for the bucket under the disk name you chose. That disk replaces any built-in disk with the same name (`local` or `public`, for example), so your application may use local disks in development and Cloud buckets in production without changing your code. If you mark a bucket as the environment's default disk in the dashboard, the `storage` package's functions use that bucket. -->
Laravel Cloud 대시보드에서 환경에 버킷을 연결하면 Laravel은 선택한 디스크 이름으로 해당 버킷의 디스크를 추가합니다. 이 디스크는 이름이 같은 내장 디스크(예: `local` 또는 `public`)를 대체하므로, 코드를 변경하지 않고도 개발 환경에서는 로컬 디스크를, 프로덕션 환경에서는 Cloud 버킷을 사용할 수 있습니다. 대시보드에서 버킷을 환경의 기본 디스크로 지정하면 `storage` 패키지의 함수는 해당 버킷을 사용합니다.

<!-- A bucket's visibility applies to all of its files. Files in a public bucket have [public URLs](#file-urls) on the bucket's public domain, while files in a private bucket download only through [temporary URLs](#temporary-urls), which last up to seven days. If your application stores both public and private files, attach a private bucket as the default disk and a public bucket named `public`. -->
버킷의 공개 여부는 버킷의 모든 파일에 적용됩니다. 공개 버킷의 파일에는 버킷의 공개 도메인에 [public URLs](#file-urls)가 있는 반면, 비공개 버킷의 파일은 최대 7일간 유효한 [temporary URLs](#temporary-urls)를 통해서만 다운로드할 수 있습니다. 애플리케이션이 공개 파일과 비공개 파일을 모두 저장한다면 비공개 버킷을 기본 디스크로 연결하고, 이름이 `public`인 공개 버킷을 연결하세요.

<!-- To reach a Laravel Cloud bucket from outside Laravel Cloud (during local development, for instance), add a `config.CloudDisk` in your `configure` function with the bucket's name, endpoint, and access keys from the dashboard. Leave out `URL` for a private bucket: -->
Laravel Cloud 외부에서(예: 로컬 개발 중에) Laravel Cloud 버킷에 접근하려면 대시보드에 있는 버킷 이름, 엔드포인트, 액세스 키를 사용하여 `configure` 함수에 `config.CloudDisk`를 추가하세요. 비공개 버킷의 경우 `URL`를 생략하세요:

```go
cfg.Filesystems.Disks["avatars"] = config.CloudDisk{
	Bucket:   "avatars",
	Endpoint: env.String("CLOUD_BUCKET_ENDPOINT"),
	URL:      "https://avatars.laravel.cloud",
	Credentials: config.AWSCredentials{
		AccessKeyID:     env.String("CLOUD_BUCKET_KEY"),
		SecretAccessKey: env.String("CLOUD_BUCKET_SECRET"),
	},
}
```

<a name="s3-compatible-disks"></a>
<!-- ### S3-compatible disks -->
### S3-compatible disks

<!-- To store files in Amazon S3 or another S3-compatible object store, set the `AWS_*` variables in your `.env` file. Setting `AWS_BUCKET` adds the `s3` disk, and Laravel signs its requests to S3 itself, so there's no AWS SDK to install. If you leave out the access key and secret, Laravel finds [credentials](#aws-credentials) the way the AWS command line tool does, including from an EC2 or ECS IAM role: -->
Amazon S3 또는 다른 S3 호환 객체 스토리지에 파일을 저장하려면 `.env` 파일에 `AWS_*` 변수를 설정하세요. `AWS_BUCKET`를 설정하면 `s3` 디스크가 추가되며, Laravel이 S3로 보내는 요청에 직접 서명하므로 AWS SDK를 설치할 필요가 없습니다. 액세스 키와 시크릿을 생략하면 Laravel은 EC2 또는 ECS IAM 역할에서 가져오는 방식을 포함하여 AWS 명령줄 도구와 같은 방식으로 [credentials](#aws-credentials)를 찾습니다:

```ini
FILESYSTEM_DISK=s3

AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret
AWS_DEFAULT_REGION=us-east-1
AWS_BUCKET=your-bucket
```

<!-- The `s3` disk works with any S3-compatible service, including Cloudflare R2, DigitalOcean Spaces, and MinIO. Set `AWS_ENDPOINT` to your provider's endpoint, and enable `AWS_USE_PATH_STYLE_ENDPOINT` for providers like MinIO that require path-style URLs. For Cloudflare R2, also set `AWS_DEFAULT_REGION` to `auto`: -->
`s3` 디스크는 Cloudflare R2, DigitalOcean Spaces, MinIO를 비롯한 모든 S3 호환 서비스에서 작동합니다. `AWS_ENDPOINT`을 프로바이더의 엔드포인트로 설정하고, MinIO처럼 경로 스타일 URL이 필요한 프로바이더의 경우 `AWS_USE_PATH_STYLE_ENDPOINT`를 활성화하세요. Cloudflare R2의 경우 `AWS_DEFAULT_REGION`도 `auto`로 설정하세요:

```ini
AWS_ENDPOINT=https://objects.example.com
AWS_USE_PATH_STYLE_ENDPOINT=true
AWS_URL=https://cdn.example.com
```

<!-- `AWS_URL` sets the start of the disk's [public file URLs](#file-urls), like your CDN's domain. Your bucket's policy controls whether its files are publicly readable. Laravel never changes a file's permissions, so a public URL to a file in a private bucket doesn't expose the file. -->
`AWS_URL`은 CDN 도메인처럼 디스크의 [public file URLs](#file-urls) 앞부분을 설정합니다. 버킷 정책에 따라 파일을 공개적으로 읽을 수 있는지가 결정됩니다. Laravel은 파일 권한을 절대 변경하지 않으므로, 비공개 버킷에 있는 파일의 공개 URL이 파일을 노출하지는 않습니다.

<!-- To configure another S3 bucket, add a `config.S3Disk` in your `configure` function. You may also set `Credentials`, `Endpoint`, `PathStyle`, and `URL` to customize the disk: -->
다른 S3 버킷을 구성하려면 `configure` 함수에 `config.S3Disk`을 추가하세요. `Credentials`, `Endpoint`, `PathStyle`, `URL`를 설정하여 디스크를 사용자 지정할 수도 있습니다:

```go
cfg.Filesystems.Disks["documents"] = config.S3Disk{
	Bucket:    "acme-documents",
	Region:    "eu-west-1",
	Endpoint:  "https://objects.example.com",
	PathStyle: true,
	URL:       "https://documents.example.com",
	Credentials: config.AWSCredentials{
		AccessKeyID:     env.String("DOCS_AWS_ACCESS_KEY_ID"),
		SecretAccessKey: env.String("DOCS_AWS_SECRET_ACCESS_KEY"),
	},
}
```

<a name="s3-timeouts"></a>
<!-- #### Timeouts -->
#### Timeouts

<!-- By default, an S3 disk waits up to 30 seconds to open a TCP connection and has no request timeout. To change these limits, set `ConnectTimeout` and `Timeout` on your `config.S3Disk`: -->
기본적으로 S3 디스크는 TCP 연결을 여는 데 최대 30초를 기다리며 요청 타임아웃은 없습니다. 이 제한을 변경하려면 `config.S3Disk`에서 `ConnectTimeout`과 `Timeout`를 설정합니다:

```go
cfg.Filesystems.Disks["documents"] = config.S3Disk{
	Bucket:         "acme-documents",
	Region:         "eu-west-1",
	ConnectTimeout: 5 * time.Second,
	Timeout:        30 * time.Second,
}
```

<!-- `Timeout` applies to each request, including the time it takes to send the file. For multipart uploads, each part gets its own timeout. For downloads, the timeout ends when S3 returns the response headers, so you can take longer to read the file. -->
`Timeout`은 파일을 전송하는 데 걸리는 시간을 포함하여 각 요청에 적용됩니다. 멀티파트 업로드에서는 각 파트에 별도의 타임아웃이 적용됩니다. 다운로드의 경우 S3가 응답 헤더를 반환하면 타임아웃이 종료되므로 파일을 읽는 데 더 오랜 시간이 걸려도 됩니다.

<a name="s3-encryption-and-storage-class"></a>
<!-- #### Encryption and storage class -->
#### Encryption and storage class

<!-- If your bucket's policy rejects uploads that don't request server-side encryption, every write from a default S3 disk fails with `AccessDenied`. To request encryption for every file a disk stores, set `ServerSideEncryption` on your `config.S3Disk`. You may also choose the KMS key that encrypts the files, and a cheaper storage class for files you rarely read: -->
버킷 정책에서 서버 측 암호화를 요청하지 않는 업로드를 거부하면 기본 S3 디스크의 모든 쓰기 작업이 `AccessDenied` 오류로 실패합니다. 디스크에 저장하는 모든 파일의 암호화를 요청하려면 `config.S3Disk`에서 `ServerSideEncryption`을 설정합니다. 파일을 암호화할 KMS 키와 자주 읽지 않는 파일을 위한 더 저렴한 스토리지 클래스도 선택할 수 있습니다:

```go
cfg.Filesystems.Disks["uploads"] = config.S3Disk{
	Bucket:               "acme-uploads",
	Region:               "eu-west-1",
	ServerSideEncryption: "aws:kms",
	KMSKeyID:             "alias/uploads",
	BucketKeyEnabled:     true,
	StorageClass:         "STANDARD_IA",
}
```

<!-- If you'd rather use keys that S3 manages, set `ServerSideEncryption` to `AES256` and leave out `KMSKeyID` and `BucketKeyEnabled`. `BucketKeyEnabled` turns on an S3 Bucket Key, which lowers your KMS costs by making fewer requests to KMS. -->
S3에서 관리하는 키를 사용하려면 `ServerSideEncryption`을 `AES256`로 설정하고 `KMSKeyID`와 `BucketKeyEnabled`는 생략합니다. `BucketKeyEnabled`는 S3 Bucket Key를 활성화하여 KMS에 보내는 요청 수를 줄임으로써 KMS 비용을 낮춥니다.

<a name="aws-credentials"></a>
<!-- #### AWS credentials -->
#### AWS credentials

<!-- On AWS, you'll usually give the server an IAM role rather than copying long-lived keys into `.env`. When a disk has no keys, Laravel looks for credentials in the `AWS_*` environment variables, then the profile that `AWS_PROFILE` names, then the role that EC2, ECS, or EKS gives the server, and refreshes a role's temporary credentials before they expire. Without `AWS_DEFAULT_REGION`, Laravel looks for the region in the same places, and uses `us-east-1` when nothing sets one. -->
AWS에서는 보통 장기 키를 `.env`에 복사하는 대신 서버에 IAM 역할을 부여합니다. 디스크에 키가 없으면 Laravel은 `AWS_*` 환경 변수, `AWS_PROFILE`이 지정한 프로필, EC2·ECS·EKS가 서버에 부여한 역할 순서로 자격 증명을 찾습니다. 역할의 임시 자격 증명은 만료 전에 갱신합니다. `AWS_DEFAULT_REGION`이 없으면 같은 위치에서 리전을 찾고, 지정된 값이 없으면 `us-east-1`을 사용합니다.

<!-- On your own machine, you may set `AWS_PROFILE` to work as a profile you already use with the AWS command line tool, including one you log in to with `aws sso login`: -->
자신의 컴퓨터에서는 AWS 명령줄 도구에서 사용하는 기존 프로필로 동작하도록 `AWS_PROFILE`을 설정할 수 있습니다. `aws sso login`으로 로그인하는 프로필도 사용할 수 있습니다.

```ini
AWS_PROFILE=acme-staging
AWS_BUCKET=acme-staging-uploads
```

<a name="read-through-disks"></a>
<!-- ### Read-through disks -->
### Read-through disks

<!-- When you move your files from one disk to another, such as from local storage to S3, a read-through disk lets your application stay online during the move. Reads check the primary disk first and fall back to the secondary disk when the primary doesn't have the file, while writes always go to the primary disk: -->
로컬 스토리지에서 S3로 옮기는 경우처럼 디스크 간에 파일을 이전할 때, 읽기 통과 디스크를 사용하면 이전 중에도 애플리케이션을 계속 운영할 수 있습니다. 읽기는 먼저 기본 디스크를 확인하고 파일이 없으면 보조 디스크에서 찾습니다. 쓰기는 항상 기본 디스크에 수행합니다.

```go
cfg.Filesystems.Disks["uploads"] = config.ReadThroughDisk{Primary: "s3", Fallback: "local"}
```

<!-- By default, when a read finds a file on the fallback disk, Laravel copies the file to the primary disk so future reads find it there. If that copy fails, Laravel logs the failure and the read still succeeds, unless you set `Promotion` to `config.PromoteRequired`. To leave files on the fallback disk, set `Promotion` to `config.PromoteNever`. -->
기본적으로 읽기 작업이 폴백 디스크에서 파일을 찾으면 Laravel은 이후 기본 디스크에서 읽을 수 있도록 해당 파일을 기본 디스크에 복사합니다. 복사에 실패하면 Laravel이 실패를 로그에 기록하지만, `Promotion`을 `config.PromoteRequired`로 설정한 경우가 아니라면 읽기는 성공합니다. 파일을 폴백 디스크에 그대로 두려면 `Promotion`을 `config.PromoteNever`로 설정하세요.

<!-- Deleting a file removes it from both disks, so a stale copy can't resurface from the fallback. -->
파일을 삭제하면 두 디스크에서 모두 제거하므로, 폴백 디스크의 오래된 사본이 다시 나타나지 않습니다.

<a name="obtaining-disk-instances"></a>
<!-- ## Obtaining disk instances -->
## Obtaining disk instances

<!-- The `storage` package's functions work on your default disk. Each one takes a context first, and in a handler you pass the request. For example, this handler writes a CSV report to the default disk: -->
`storage` 패키지 함수는 기본 디스크에서 동작합니다. 각 함수는 첫 번째 인수로 컨텍스트를 받으며, 핸들러에서는 요청을 전달합니다. 예를 들어 다음 핸들러는 기본 디스크에 CSV 보고서를 씁니다.

```go
package reports

import (
	"go.laravel.com/storage"
	"go.laravel.com/web"
)

func Store(r *web.Request) *web.Response {
	err := storage.Put(r, "reports/monthly.csv", []byte("name,total\nTaylor,42\n"))
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- To target a specific disk, pass its name to `storage.Use`, which returns a disk with a method for each of the package's functions. A call panics when your configuration has no disk with that name: -->
특정 디스크를 대상으로 하려면 이름을 `storage.Use`에 전달하세요. 패키지의 각 함수에 대응하는 메서드를 가진 디스크를 반환합니다. 설정에 해당 이름의 디스크가 없으면 호출 시 패닉이 발생합니다.

```go
err := storage.Use("s3").Put(r, "reports/monthly.csv", []byte("name,total\nTaylor,42\n"))
```

<!-- Storage functions work anywhere your application runs, including handlers, [console commands](console.md), and [queued jobs](queues.md). Outside a handler, pass the `ctx` you received. Paths are relative to the disk's root, so `reports/monthly.csv` on the `local` disk maps to `storage/app/private/reports/monthly.csv`. A path that starts with `/` or contains a `..` segment fails with an error that matches `fs.ErrInvalid`. -->
스토리지 함수는 핸들러, [console commands](console.md), [queued jobs](queues.md) 등 애플리케이션이 실행되는 모든 곳에서 작동합니다. 핸들러 외부에서는 전달받은 `ctx`를 전달하세요. 경로는 디스크 루트를 기준으로 한 상대 경로이므로, `local` 디스크의 `reports/monthly.csv`는 `storage/app/private/reports/monthly.csv`에 매핑됩니다. `/`로 시작하거나 `..` 세그먼트가 포함된 경로는 `fs.ErrInvalid`와 일치하는 오류와 함께 실패합니다.

<!-- A few functions take a disk rather than a disk's name, like `web.DiskDownload`. Pass `storage.From(r)` for the default disk, or `storage.Use("public")` for a named disk. -->
`web.DiskDownload` 같은 일부 함수는 디스크 이름 대신 디스크를 받습니다. 기본 디스크에는 `storage.From(r)`을, 이름이 지정된 디스크에는 `storage.Use("public")`를 전달하세요.

<a name="on-demand-disks"></a>
<!-- ### On-demand disks -->
### On-demand disks

<!-- When you need a disk that isn't defined in your configuration (for example, a directory passed to a console command), build one with `storage.Build`: -->
구성에 정의되지 않은 디스크(예: 콘솔 명령에 전달된 디렉터리)가 필요하면 `storage.Build`으로 생성하세요:

```go
import (
	"go.laravel.com/config"
	"go.laravel.com/storage"
)

imports, err := storage.Build(ctx, config.LocalDisk{Root: "/var/imports"})
if err != nil {
	return err
}

orders, err := imports.Get(ctx, "orders.csv")
```

<!-- Laravel doesn't serve a built local disk, so it has no mount and can't generate URLs, though it can still send [downloads](#downloading-files). A built S3, Laravel Cloud, or custom disk generates public and temporary URLs when its driver supports them. -->
Laravel은 빌드된 로컬 디스크를 서빙하지 않으므로 마운트가 없고 URL을 생성할 수 없지만, [downloads](#downloading-files)는 전송할 수 있습니다. 빌드된 S3, Laravel Cloud 또는 커스텀 디스크는 드라이버가 지원하는 경우 공개 URL과 임시 URL을 생성합니다.

<a name="retrieving-files"></a>
<!-- ## Retrieving files -->
## Retrieving files

<!-- Use `storage.Get` to read a file's bytes, or `storage.JSON` to decode a JSON file into the type you name in brackets, like a settings struct: -->
파일의 바이트를 읽으려면 `storage.Get`을 사용하고, JSON 파일을 설정 구조체처럼 대괄호 안에 지정한 타입으로 디코딩하려면 `storage.JSON`을 사용하세요:

```go
import "go.laravel.com/storage"

type Settings struct {
	Theme         string `json:"theme"`
	Notifications bool   `json:"notifications"`
}

contents, err := storage.Get(r, "reports/monthly.csv")

settings, err := storage.JSON[Settings](r, "settings.json")
```

<!-- Because `Get` and `JSON` read the whole file into memory, they refuse a file larger than 8 MiB with an error that matches `storage.ErrTooLarge`. For a larger file, raise the limit with `GetWithLimit`, or open the file with `ReadStream` and read it as you go. The `*storage.File` that `ReadStream` returns is an `io.ReadSeekCloser`, so you may pass it to anything that reads an `io.Reader`, like `csv.NewReader`. Close the file when you're done: -->
`Get`와 `JSON`는 파일 전체를 메모리로 읽어 들이므로, 8 MiB보다 큰 파일은 `storage.ErrTooLarge`와 일치하는 오류를 반환하며 거부합니다. 더 큰 파일을 처리하려면 `GetWithLimit`로 제한을 높이거나, `ReadStream`로 파일을 열어 필요한 만큼씩 읽으세요. `ReadStream`가 반환하는 `*storage.File`는 `io.ReadSeekCloser`이므로, `csv.NewReader`처럼 `io.Reader`를 읽는 어떤 대상에든 전달할 수 있습니다. 작업이 끝나면 파일을 닫으세요:

```go
contents, err := storage.GetWithLimit(ctx, "exports/orders.csv", 32<<20)

file, err := storage.ReadStream(ctx, "exports/orders.csv")
if err != nil {
	return err
}
defer file.Close()

orders := csv.NewReader(file)

// Read each order...
```

<!-- Check whether a file exists with `storage.Exists` or `storage.Missing`: -->
파일이 있는지 확인하려면 `storage.Exists` 또는 `storage.Missing`을 사용하세요.

```go
exists, err := storage.Exists(r, "reports/monthly.csv")
```

<!-- Reading a missing file fails with an error that matches `fs.ErrNotExist`. Returning that error from a handler with `web.Fail` produces a `500` response, since a missing internal file usually means a bug. When the request names the file, answer with a `404` instead: -->
없는 파일을 읽으면 `fs.ErrNotExist`와 일치하는 오류로 실패합니다. 내부 파일이 없다는 것은 일반적으로 버그를 의미하므로, 핸들러에서 `web.Fail`로 해당 오류를 반환하면 `500` 응답이 생성됩니다. 요청이 파일을 지정한 경우에는 대신 `404`로 응답하세요.

```go
package reports

import (
	"errors"
	"io/fs"
	"net/http"

	"go.laravel.com/storage"
	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	contents, err := storage.Get(r, "reports/"+r.PathValue("name"))
	if errors.Is(err, fs.ErrNotExist) {
		return web.Abort(http.StatusNotFound)
	}
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(string(contents))
}
```

<a name="downloading-files"></a>
<!-- ### Downloading files -->
### Downloading files

<!-- Return `web.DiskDownload` from a handler to prompt the browser to save a file. The browser saves the file under the name you pass, or under the path's filename when you pass `""`. To display a file in the browser instead (like a PDF or an image), return `web.DiskFile`. Both answer with a `404` when the file doesn't exist: -->
브라우저에 파일을 저장하라는 메시지를 표시하려면 핸들러에서 `web.DiskDownload`를 반환하세요. 브라우저는 전달한 이름으로 파일을 저장하며, `""`를 전달하면 경로의 파일 이름으로 저장합니다. 대신 브라우저에서 파일(PDF나 이미지 등)을 표시하려면 `web.DiskFile`를 반환하세요. 둘 다 파일이 존재하지 않으면 `404`로 응답합니다:

```go
package invoices

import (
	"go.laravel.com/storage"
	"go.laravel.com/web"
)

func Download(r *web.Request) *web.Response {
	// Verify that the user is authorized to view this invoice...

	path := "invoices/" + r.PathValue("invoice") + ".pdf"

	return web.DiskDownload(storage.From(r), path, "Invoice.pdf")
}
```

<!-- Because downloads pass through your handler, you can authorize every request. Use `web.DiskDownload` for private files such as invoices rather than exposing a public URL. -->
다운로드는 핸들러를 거치므로 모든 요청을 인가할 수 있습니다. 청구서 같은 비공개 파일에는 공개 URL을 노출하는 대신 `web.DiskDownload`를 사용하세요.

<a name="file-urls"></a>
<!-- ### File URLs -->
### File URLs

<!-- Call `URL` to get a file's public URL on the `public` disk, a local disk with `Public` set, a public Laravel Cloud bucket, or an S3 disk: -->
`public` 디스크, `Public`이 설정된 로컬 디스크, 공개 Laravel Cloud 버킷, S3 디스크에서 파일의 공개 URL을 얻으려면 `URL`을 호출하세요.

```go
link, err := storage.Use("public").URL(r, "avatars/1.png")
```

<!-- On the `public` disk, this returns `https://example.com/storage/avatars/1.png`. On a public Laravel Cloud bucket, it returns a URL on the bucket's public domain. On an S3 disk, it uses `AWS_URL` if you set it, or the bucket's own URL otherwise. -->
`public` 디스크에서는 `https://example.com/storage/avatars/1.png`를 반환합니다. 공개 Laravel Cloud 버킷에서는 버킷의 공개 도메인에 있는 URL을 반환합니다. S3 디스크에서는 `AWS_URL`을 설정했다면 해당 값을 사용하고, 아니면 버킷 자체의 URL을 사용합니다.

<a name="temporary-urls"></a>
<!-- ### Temporary URLs -->
### Temporary URLs

<!-- To grant time-limited access to a private file, generate a signed temporary URL: -->
비공개 파일에 시간 제한이 있는 접근 권한을 부여하려면 서명된 임시 URL을 생성하세요.

```go
link, err := storage.TemporaryURL(r, "invoices/1.pdf", 5*time.Minute)
```

<!-- On a local disk, Laravel signs the URL with your application key and serves the file from the disk's [mount](#the-public-disk). On S3 and Laravel Cloud, the signed URL sends the browser straight to your bucket. -->
로컬 디스크에서는 Laravel이 애플리케이션 키로 URL에 서명하고 디스크의 [mount](#the-public-disk)에서 파일을 제공합니다. S3와 Laravel Cloud에서는 서명된 URL이 브라우저를 버킷으로 바로 연결합니다.

<!-- To prompt the browser to download a file instead of displaying it, pass `storage.DownloadAs` to `TemporaryURL`. You may also set the file's MIME type with `storage.ContentType`: -->
브라우저에서 파일을 표시하는 대신 다운로드하도록 하려면 `TemporaryURL`에 `storage.DownloadAs`을 전달합니다. `storage.ContentType`로 파일의 MIME 타입을 설정할 수도 있습니다:

```go
link, err := storage.TemporaryURL(r, "invoices/1.pdf", 5*time.Minute,
	storage.DownloadAs("Invoice.pdf"),
	storage.ContentType("application/pdf"),
)
```

<!-- For an inline preview, use `storage.InlineAs("Invoice.pdf")` instead of `storage.DownloadAs("Invoice.pdf")`. -->
인라인 미리보기를 사용하려면 `storage.DownloadAs("Invoice.pdf")` 대신 `storage.InlineAs("Invoice.pdf")`을 사용합니다.

<!-- You may also let browsers upload a file straight to a disk, which keeps large files like videos from passing through your application on S3 or Laravel Cloud. `TemporaryUploadURL` returns the signed URL, along with the HTTP method and headers the browser must send: -->
브라우저가 파일을 디스크에 직접 업로드하도록 할 수도 있습니다. 이렇게 하면 S3나 Laravel Cloud에서 동영상 같은 대용량 파일이 애플리케이션을 거치지 않습니다. `TemporaryUploadURL`는 서명된 URL과 함께 브라우저가 보내야 하는 HTTP 메서드와 헤더를 반환합니다:

```go
upload, err := storage.TemporaryUploadURL(r, "incoming/video.mp4", 5*time.Minute)
if err != nil {
	return web.Fail(err)
}

return web.JSON(map[string]any{
	"url":     upload.URL,
	"method":  upload.Method,
	"headers": upload.Header,
})
```

<!-- To require the browser to send a particular `Content-Type` header, use `TemporaryUploadURLWithType`: -->
브라우저가 특정 `Content-Type` 헤더를 반드시 전송하도록 하려면 `TemporaryUploadURLWithType`을 사용합니다:

```go
upload, err := storage.TemporaryUploadURLWithType(r, "incoming/video.mp4", 5*time.Minute, "video/mp4")
```

<!-- This URL requires the `Content-Type: video/mp4` header, but a client can send that header even when uploading a text file. If your application only accepts MP4 videos, validate the uploaded file before processing it. -->
이 URL에는 `Content-Type: video/mp4` 헤더가 필요하지만, 클라이언트는 텍스트 파일을 업로드할 때도 해당 헤더를 전송할 수 있습니다. 애플리케이션이 MP4 동영상만 허용한다면 처리하기 전에 업로드된 파일의 유효성을 검증합니다.

<a name="file-paths"></a>
<!-- ### File paths -->
### File paths

<!-- Some tools only work with a real file on disk, like an image library or a command-line program. On a local disk, `Path` returns where a file lives on the filesystem, and an empty path returns the disk's root. For non-local disks like S3, Laravel Cloud, or custom drivers, `Path` returns an error matching `errors.ErrUnsupported`, so read the file's bytes there instead: -->
이미지 라이브러리나 명령줄 프로그램처럼 디스크의 실제 파일에서만 작동하는 도구가 있습니다. 로컬 디스크에서 `Path`는 파일 시스템상의 파일 위치를 반환하며, 빈 경로를 지정하면 디스크의 루트를 반환합니다. S3, Laravel Cloud 또는 커스텀 드라이버와 같은 비로컬 디스크에서 `Path`는 `errors.ErrUnsupported`와 일치하는 오류를 반환하므로, 대신 파일의 바이트를 읽으세요:

```go
path, err := storage.Use("local").Path(r, "imports/orders.csv")
if errors.Is(err, errors.ErrUnsupported) {
	// Read the file's bytes from the bucket instead...
} else if err != nil {
	return web.Fail(err)
}
```

<!-- A [read-through disk](#read-through-disks) returns its primary disk's path, even for a file that so far exists only on its fallback, and a [faked](#testing) disk returns a path inside its temporary directory. Neither the file nor its parent directories have to exist yet, so make sure the directory exists (for example with `MakeDirectory`) before handing the path to a program that writes to it. Laravel's own reads and writes refuse a symbolic link that leads outside the disk's root, but a program you hand the path to follows it. -->
[read-through disk](#read-through-disks)은 지금까지 폴백 디스크에만 존재하는 파일에 대해서도 기본 디스크의 경로를 반환하며, [faked](#testing) 디스크는 임시 디렉터리 내부의 경로를 반환합니다. 파일과 상위 디렉터리는 아직 존재하지 않아도 되므로, 해당 경로에 쓰는 프로그램에 경로를 전달하기 전에 디렉터리가 존재하는지 확인합니다(예: `MakeDirectory` 사용). Laravel 자체 읽기 및 쓰기 작업은 디스크 루트 외부를 가리키는 심볼릭 링크를 거부하지만, 경로를 전달받은 프로그램은 이를 따라갑니다.

<a name="file-metadata"></a>
<!-- ### File metadata -->
### File metadata

<!-- Use `Size`, `LastModified`, and `MimeType` to read one of a file's details, or `Stat` to read all three in one call. `Stat` returns a `storage.Metadata` with `Size`, `ContentType`, and `LastModified` fields: -->
파일의 세부 정보 중 하나를 읽으려면 `Size`, `LastModified`, `MimeType`를 사용하고, 한 번의 호출로 세 가지를 모두 읽으려면 `Stat`를 사용하세요. `Stat`는 `Size`, `ContentType`, `LastModified` 필드가 있는 `storage.Metadata`를 반환합니다:

```go
size, err := storage.Size(r, "reports/monthly.csv")
modified, err := storage.LastModified(r, "reports/monthly.csv")
mimeType, err := storage.MimeType(r, "reports/monthly.csv")

metadata, err := storage.Stat(r, "reports/monthly.csv")
```

<!-- Because the MIME type comes from the file's name or from the storage service rather than from the file's bytes, don't rely on `MimeType` for security checks. -->
MIME 유형은 파일의 바이트가 아닌 파일 이름이나 스토리지 서비스에서 가져오므로, 보안 검사에 `MimeType`를 의존하지 마세요.

<a name="storing-files"></a>
<!-- ## Storing files -->
## Storing files

<!-- Use `storage.Put` to write a file, replacing any file already at that path. For example, this stores a CSV report and an avatar fetched with the [HTTP client](http-client.md), whose response's `Body` holds the bytes: -->
파일을 쓰려면 `storage.Put`을 사용하세요. 해당 경로에 파일이 있으면 덮어씁니다. 다음 예제는 CSV 보고서와 [HTTP client](http-client.md)로 가져온 아바타를 저장합니다. 응답의 `Body`에 바이트가 담겨 있습니다.

```go
import (
	"go.laravel.com/httpclient"
	"go.laravel.com/storage"
)

err := storage.Put(r, "reports/monthly.csv", []byte("name,total\nTaylor,42\n"))

avatar, err := httpclient.EnsureSuccessful().Get(r, "https://example.com/avatars/taylor.png")
if err != nil {
	return web.Fail(err)
}

err = storage.Put(r, "avatars/1.png", avatar.Body)
```

<a name="streaming-large-files"></a>
<!-- ### Streaming large files -->
### Streaming large files

<!-- `Put` holds the whole file in memory. For large files like videos or database exports, use `WriteStream`, which writes the contents of an `io.Reader` to storage as they arrive. For example, this function from an import command [streams](http-client.md#streaming-responses) a partner's export to S3: -->
`Put`는 파일 전체를 메모리에 보관합니다. 동영상이나 데이터베이스 내보내기 파일 같은 대용량 파일에는 `WriteStream`를 사용하세요. 이는 `io.Reader`의 내용이 들어오는 대로 스토리지에 씁니다. 예를 들어, 가져오기 명령에 포함된 다음 함수는 파트너의 내보내기 파일을 S3로 [streams](http-client.md#streaming-responses)합니다:

```go
package commands

import (
	"context"
	"net/http"

	"go.laravel.com/httpclient"
	"go.laravel.com/storage"
)

func importOrders(ctx context.Context) error {
	export, err := httpclient.EnsureSuccessful().
		Stream(ctx, http.MethodGet, "https://partner.example.com/exports/orders.csv")
	if err != nil {
		return err
	}
	defer export.Body.Close()

	return storage.Use("s3").WriteStream(ctx, "exports/orders.csv", export.Body)
}
```

<!-- To stream a file out of storage, open it with [`ReadStream`](#retrieving-files). The file it returns is an `io.Reader`, so you may pass it straight to `WriteStream` on another disk. -->
스토리지에서 파일을 스트리밍하려면 [`ReadStream`](#retrieving-files)으로 여세요. 반환하는 파일은 `io.Reader`이므로 다른 디스크의 `WriteStream`에 직접 전달할 수 있습니다.

<a name="copying-and-moving-files"></a>
<!-- ### Copying and moving files -->
### Copying and moving files

<!-- Use `Copy` and `Move` to copy or move a file within one disk, or `CopyToDisk` and `MoveToDisk` to transfer a file to another disk. The last argument of `CopyToDisk` and `MoveToDisk` is the path on the destination disk, or `""` to keep the same path: -->
하나의 디스크에서 파일을 복사하거나 이동하려면 `Copy`와 `Move`를 사용하세요. 다른 디스크로 전송하려면 `CopyToDisk`와 `MoveToDisk`를 사용하세요. `CopyToDisk`와 `MoveToDisk`의 마지막 인수는 대상 디스크의 경로이며, 같은 경로를 유지하려면 `""`를 전달하세요.

```go
err := storage.Copy(r, "reports/annual.pdf", "archive/annual.pdf")

local := storage.Use("local")
s3 := storage.Use("s3")

err = local.CopyToDisk(r, "reports/annual.pdf", s3, "")

err = local.MoveToDisk(r, "reports/annual.pdf", s3, "archive/annual.pdf")
```

<!-- Moving a file to another disk copies it first and deletes the original only if the copy succeeds. -->
다른 디스크로 파일을 이동할 때는 먼저 복사하고, 복사에 성공한 경우에만 원본을 삭제합니다.

<a name="file-uploads"></a>
<!-- ### File uploads -->
### File uploads

<!-- User uploads such as avatars and documents arrive as `*web.Upload` fields on a [validated struct](validation.md#files). Call `Store` with a disk and a directory to save the file under a randomly generated name, with an extension that matches its contents. `Store` returns the stored path so you can save it in your database: -->
아바타나 문서 같은 사용자 업로드는 [validated struct](validation.md#files)의 `*web.Upload` 필드로 들어옵니다. 디스크와 디렉터리를 전달해 `Store`를 호출하면 무작위로 생성한 이름과 파일 내용에 맞는 확장자로 저장합니다. `Store`는 저장한 경로를 반환하므로 데이터베이스에 보관할 수 있습니다.

```go
package avatars

import (
	"go.laravel.com/storage"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

type UpdateAvatar struct {
	Avatar *web.Upload `json:"avatar"`
}

func (f *UpdateAvatar) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Avatar, rule.Required, rule.Image, rule.Max(2048)),
	)
}

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[UpdateAvatar]()
	if err != nil {
		return web.Fail(err)
	}

	path, err := form.Avatar.Store(r, storage.Use("public"), "avatars")
	if err != nil {
		return web.Fail(err)
	}

	// Save the path on the user...

	return web.Back()
}
```

<!-- To store the file on the default disk, pass `storage.From(r)`. To choose the filename yourself, use `StoreAs`. For example, this handler, on a route that requires a logged-in user, names each avatar after the user's ID: -->
기본 디스크에 파일을 저장하려면 `storage.From(r)`을 전달하세요. 파일명을 직접 지정하려면 `StoreAs`를 사용하세요. 예를 들어 로그인한 사용자가 필요한 라우트의 다음 핸들러는 사용자 ID를 아바타 이름으로 사용합니다.

```go
import (
	"fmt"

	"go.laravel.com/storage"
	"go.laravel.com/web"

	"app/models"
)

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[UpdateAvatar]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	name := fmt.Sprintf("%d.%s", user.ID, form.Avatar.Extension())

	if _, err := form.Avatar.StoreAs(r, storage.Use("public"), "avatars", name); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- `Extension` inspects the file's bytes rather than the name the client sent, so once the `Image` rule passes, it's always an image extension like `png` or `jpg`. -->
`Extension`는 클라이언트가 보낸 이름이 아닌 파일의 바이트를 검사하므로, `Image` 규칙을 통과하면 항상 `png`나 `jpg` 같은 이미지 확장자입니다.

<!-- Never pass the upload's `Name` to `StoreAs`, since users control that value and could overwrite another user's file. To learn more about inspecting uploaded files, check out the requests guide's section on [files](requests.md#files). -->
업로드의 `Name`을 `StoreAs`에 절대 전달하지 마세요. 사용자가 이 값을 제어하므로 다른 사용자의 파일을 덮어쓸 수 있습니다. 업로드된 파일을 검사하는 방법에 대해 자세히 알아보려면 요청 가이드의 [files](requests.md#files) 섹션을 확인하세요.

<a name="deleting-files"></a>
<!-- ## Deleting files -->
## Deleting files

<!-- Use `storage.Delete` to remove a file. Deleting a path that doesn't exist succeeds without error: -->
파일을 제거하려면 `storage.Delete`를 사용하세요. 없는 경로를 삭제해도 오류 없이 성공합니다.

```go
err := storage.Delete(r, "avatars/1.png")
```

<!-- To delete several files at once, pass their paths to `storage.DeleteMany`. On S3 and Laravel Cloud disks, each request deletes up to 1,000 files: -->
여러 파일을 한 번에 삭제하려면 해당 경로를 `storage.DeleteMany`에 전달합니다. S3 및 Laravel Cloud 디스크에서는 요청당 최대 1,000개의 파일을 삭제합니다:

```go
err := storage.DeleteMany(r, []string{"reports/january.csv", "reports/february.csv"})
```

<!-- If some of the files can't be deleted, Laravel still deletes the others and returns a `*storage.DeleteError`, which lists each remaining path and the reason: -->
일부 파일을 삭제할 수 없는 경우에도 Laravel은 나머지 파일을 삭제하고, 삭제되지 않은 각 경로와 그 이유가 나열된 `*storage.DeleteError`를 반환합니다:

```go
err := storage.DeleteMany(r, paths)
if failed, ok := errors.AsType[*storage.DeleteError](err); ok {
	for _, failure := range failed.Failures {
		slog.WarnContext(r, "file not deleted", "path", failure.Path, "error", failure.Err)
	}
}
```

<a name="directories"></a>
<!-- ## Directories -->
## Directories

<!-- Use `Files` to list the files in a directory, and `AllFiles` to include the files in nested subdirectories. Similarly, `Directories` and `AllDirectories` list subdirectories and nested subdirectories. Each returns an iterator of paths and errors that you range over: -->
디렉터리의 파일 목록은 `Files`로 조회하고, 하위 디렉터리의 파일까지 포함하려면 `AllFiles`를 사용하세요. 마찬가지로 `Directories`와 `AllDirectories`는 각각 하위 디렉터리와 중첩된 하위 디렉터리를 조회합니다. 각 함수는 순회할 수 있는 경로와 오류의 반복자를 반환합니다.

```go
for path, err := range storage.Files(r, "reports") {
	if err != nil {
		return web.Fail(err)
	}

	// Use the path...
}
```

<!-- Use `MakeDirectory` to create a directory along with any missing parent directories, and `DirectoryExists` to check whether a directory is there. Use `DeleteDirectory` to delete a directory along with all of its contents: -->
디렉터리와 누락된 상위 디렉터리를 함께 생성하려면 `MakeDirectory`를 사용하고, 디렉터리가 있는지 확인하려면 `DirectoryExists`를 사용하세요. 디렉터리와 모든 내용을 삭제하려면 `DeleteDirectory`를 사용하세요.

```go
err := storage.MakeDirectory(r, "reports/2026")

exists, err := storage.DirectoryExists(r, "reports/2026")

err = storage.DeleteDirectory(r, "reports/2025")
```

<a name="custom-drivers"></a>
<!-- ## Custom drivers -->
## Custom drivers

<!-- To store files in a backend without a built-in driver, such as Google Cloud Storage, Azure Blob Storage, or SFTP, implement the `storage.Driver` interface. Laravel validates paths, enforces read limits, serves downloads, and coordinates [read-through disks](#read-through-disks) for you, so your driver only needs to implement six core methods: -->
Google Cloud Storage, Azure Blob Storage 또는 SFTP처럼 내장 드라이버가 없는 백엔드에 파일을 저장하려면 `storage.Driver` 인터페이스를 구현하세요. Laravel이 경로를 검증하고, 읽기 제한을 적용하고, 다운로드를 제공하며, [read-through disks](#read-through-disks)를 조정하므로 드라이버에는 핵심 메서드 여섯 개만 구현하면 됩니다:

```go
package gcs

import (
	"context"
	"io"
	"io/fs"
	"iter"

	"go.laravel.com/storage"
)

type Driver struct {
	Bucket string
}

func (d *Driver) Open(ctx context.Context, path string) (io.ReadCloser, storage.Metadata, error) {
	// Open the object for streaming, or return an error matching fs.ErrNotExist...
	return nil, storage.Metadata{}, &fs.PathError{Op: "open", Path: path, Err: fs.ErrNotExist}
}

func (d *Driver) Write(ctx context.Context, path string, r io.Reader) error {
	// Stream r to path, replacing any existing object...
	return nil
}

func (d *Driver) Stat(ctx context.Context, path string) (storage.Metadata, error) {
	// Return storage.Metadata{Size, ContentType, LastModified}, or fs.ErrNotExist...
	return storage.Metadata{}, &fs.PathError{Op: "stat", Path: path, Err: fs.ErrNotExist}
}

func (d *Driver) Delete(ctx context.Context, path string) error {
	// Delete path, returning nil when the file is already missing...
	return nil
}

func (d *Driver) List(
	ctx context.Context,
	directory string,
	kind storage.EntryKind,
	recursive bool,
) iter.Seq2[string, error] {
	// Yield paths relative to the disk root, or nothing when missing...
	return func(yield func(string, error) bool) {}
}

func (d *Driver) DeleteDirectory(ctx context.Context, path string) error {
	// Delete path and every file inside it, returning nil when missing...
	return nil
}
```

<!-- Return an error matching `fs.ErrNotExist` from `Open` and `Stat` when a file doesn't exist, and return `*storage.DeleteError` from `DeleteDirectory` when some files couldn't be deleted. If the `io.ReadCloser` returned by `Open` also implements `io.Seeker`, Laravel delegates `Seek` calls to it directly. Otherwise, Laravel supports seeking using `Metadata.Size`. -->
파일이 존재하지 않으면 `Open`과 `Stat`에서 `fs.ErrNotExist`와 일치하는 오류를 반환하고, 일부 파일을 삭제하지 못하면 `DeleteDirectory`에서 `*storage.DeleteError`를 반환하세요. `Open`이 반환한 `io.ReadCloser`가 `io.Seeker`도 구현하면 Laravel은 `Seek` 호출을 해당 객체에 직접 위임합니다. 그렇지 않으면 Laravel은 `Metadata.Size`를 사용하여 탐색을 지원합니다.

<!-- Optional capabilities are defined as small interfaces in the `storage` package, so you only implement the ones your backend supports natively. Implement `storage.Copier`, `storage.Renamer`, `storage.BatchDeleter`, `storage.RangeReader`, `storage.DirectoryMaker`, or `storage.DirectoryChecker` when your service offers native operations instead of Laravel's streaming or sequential fallbacks. Implement `storage.URLGenerator`, `storage.TemporaryURLGenerator`, and `storage.TemporaryUploadURLGenerator` to generate public and signed URLs, and implement `storage.Locator` to give each object a canonical identifier (such as `gs://bucket/path`) that prevents moves between two disk configurations pointing at the same bucket from deleting the file: -->
선택적 기능은 `storage` 패키지에 작은 인터페이스로 정의되어 있으므로 백엔드가 자체적으로 지원하는 기능만 구현하면 됩니다. 서비스가 Laravel의 스트리밍 또는 순차적 대체 처리 대신 자체 연산을 제공한다면 `storage.Copier`, `storage.Renamer`, `storage.BatchDeleter`, `storage.RangeReader`, `storage.DirectoryMaker` 또는 `storage.DirectoryChecker`를 구현하세요. 공개 URL과 서명된 URL을 생성하려면 `storage.URLGenerator`, `storage.TemporaryURLGenerator`, `storage.TemporaryUploadURLGenerator`를 구현하고, 각 객체에 정규 식별자(예: `gs://bucket/path`)를 부여하려면 `storage.Locator`을 구현하세요. 이 식별자는 같은 버킷을 가리키는 두 디스크 설정 사이에서 파일을 이동할 때 파일이 삭제되는 것을 방지합니다:

```go
func (d *Driver) URL(ctx context.Context, path string) (string, error) {
	return "https://storage.googleapis.com/" + d.Bucket + "/" + path, nil
}

func (d *Driver) TemporaryURL(
	ctx context.Context,
	path string,
	lifetime time.Duration,
	options storage.TemporaryURLOptions,
) (string, error) {
	// Sign a download URL that expires after lifetime...
	return "", nil
}

func (d *Driver) TemporaryUploadURL(
	ctx context.Context,
	path string,
	lifetime time.Duration,
	contentType string,
) (storage.SignedRequest, error) {
	// Return storage.SignedRequest{URL, Method, Header} for a direct upload...
	return storage.SignedRequest{}, nil
}

func (d *Driver) Location(path string) string {
	return "gs://" + d.Bucket + "/" + path
}
```

<!-- Register your driver by name in the `Register` option of `bootstrap/app.go`: -->
`bootstrap/app.go`의 `Register` 옵션에 드라이버를 이름으로 등록하세요:

```go
// bootstrap/app.go
return laravel.Options{
	Configure: configure,
	// ...

	Register: func(app *laravel.Registrar) error {
		app.StorageDriver("gcs", func(settings any) (storage.Driver, error) {
			cfg, ok := settings.(gcs.Settings)
			if !ok {
				return nil, fmt.Errorf("expected gcs.Settings, got %T", settings)
			}

			return &gcs.Driver{Bucket: cfg.Bucket}, nil
		})

		return nil
	},
}
```

<!-- A [package](packages.md#what-a-package-can-add) registers a driver inside its `Register` method with `app.StorageDriver`. Next, define a disk in your `configure` function referencing your driver name with `config.CustomDisk` and attach per-disk `Settings` when several disks share one driver: -->
[package](packages.md#what-a-package-can-add)는 자신의 `Register` 메서드에서 `app.StorageDriver`를 사용하여 드라이버를 등록합니다. 다음으로 `configure` 함수에서 `config.CustomDisk`를 사용해 드라이버 이름을 참조하는 디스크를 정의하고, 여러 디스크가 하나의 드라이버를 공유하는 경우 디스크별 `Settings`를 지정하세요:

```go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Filesystems.Disks["gcs"] = config.CustomDisk{
		Driver:   "gcs",
		Settings: gcs.Settings{Bucket: env.String("GCS_BUCKET")},
	}
}
```

<!-- Select the disk in `.env` to make it your default, or access it by name with `storage.Use("gcs")`: -->
디스크를 기본값으로 설정하려면 `.env`에서 선택하거나, `storage.Use("gcs")`로 이름을 지정해 접근하세요:

```ini
FILESYSTEM_DISK=gcs
```

<!-- You can also create unnamed disks on demand with `storage.Build(ctx, config.CustomDisk{Driver: "gcs", Settings: ...})` once the driver is registered. -->
드라이버를 등록한 후에는 `storage.Build(ctx, config.CustomDisk{Driver: "gcs", Settings: ...})`로 이름 없는 디스크를 필요할 때 생성할 수도 있습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Pass `laraveltest.FakeDisk` the disks to fake when you build a test's client, and Laravel replaces each one, including `s3`, with an isolated, empty temporary directory for the duration of the test. `laraveltest.FakeDisk()` without names fakes the default disk. Then `client.Disk` returns the disk with assertions about its files: -->
테스트 클라이언트를 생성할 때 `laraveltest.FakeDisk`에 대체할 디스크를 전달하면, Laravel은 `s3`를 포함한 각 디스크를 테스트 기간 동안 격리된 빈 임시 디렉터리로 대체합니다. 이름 없이 `laraveltest.FakeDisk()`를 호출하면 기본 디스크를 대체합니다. 이후 `client.Disk`는 파일에 대한 어서션을 제공하는 디스크를 반환합니다.

```go
package feature_test

import (
	"fmt"
	"os"
	"testing"

	"go.laravel.com/laraveltest"
	"go.laravel.com/webtest"

	"app/database/factories"
	"app/tests"
)

func TestUsersCanUploadAnAvatar(t *testing.T) {
	client := tests.New(t, laraveltest.FakeDisk("public"))
	user := client.Create(factories.User)

	avatar, err := os.ReadFile("testdata/avatar.png")
	if err != nil {
		t.Fatal(err)
	}

	client.ActingAs(&user).Upload("/avatar", nil, webtest.File{
		Field:   "avatar",
		Name:    "avatar.png",
		Content: avatar,
	})

	client.Disk("public").AssertExists(fmt.Sprintf("avatars/%d.png", user.ID))
}
```

<!-- The faked disk also provides `AssertMissing` and `AssertContents` for checking that a file is absent or has exact contents. A faked disk keeps its mount, so its URLs still work, and a faked S3 or custom disk serves its files at `/<name>`. Each test's fake is a directory of its own, so tests that run at the same time never share files. To learn more about sending files in tests, check out the testing guide's section on [uploading files](testing.md#uploading-files). -->
가짜 디스크는 파일이 없거나 파일 내용이 정확히 일치하는지 확인할 수 있도록 `AssertMissing`과 `AssertContents`도 제공합니다. 가짜 디스크는 마운트를 유지하므로 URL도 계속 작동하며, 가짜 S3 또는 커스텀 디스크는 `/<name>`에서 파일을 제공합니다. 각 테스트의 가짜 디스크는 별도의 디렉터리를 사용하므로 동시에 실행되는 테스트끼리 파일을 공유하지 않습니다. 테스트에서 파일을 전송하는 방법에 대한 자세한 내용은 테스트 가이드의 파일 업로드 섹션([uploading files](testing.md#uploading-files))을 참고하세요.
