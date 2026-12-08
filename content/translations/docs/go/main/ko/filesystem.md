<!-- # File storage -->
# File storage

<!--
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [The public disk](#the-public-disk)
    - [Laravel Cloud Object Storage](#laravel-cloud-object-storage)
    - [S3-compatible disks](#s3-compatible-disks)
        - [AWS credentials](#aws-credentials)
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
    - [Laravel Cloud Object Storage](#laravel-cloud-object-storage)
    - [S3-compatible disks](#s3-compatible-disks)
        - [AWS credentials](#aws-credentials)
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

<!-- Applications store all kinds of files, such as avatars that users upload, invoices you generate, and exports for a nightly report. The `storage` package gives you one API for files on your server's disk and in S3-compatible object storage, so the code that reads and writes a file doesn't change when the file moves. To move from local storage in development to S3 in production, you change only your `.env` file. -->
애플리케이션은 사용자가 업로드한 아바타, 개발자가 생성한 청구서, 야간 보고서용 내보내기 파일 등 온갖 종류의 파일을 저장합니다. `storage` 패키지는 서버 디스크와 S3 호환 객체 스토리지에 있는 파일에 단일 API를 제공하므로, 파일을 옮겨도 파일을 읽고 쓰는 코드는 바뀌지 않습니다. 개발 환경의 로컬 스토리지에서 프로덕션 환경의 S3로 전환하려면 `.env` 파일만 변경하면 됩니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Files live on named disks. Each disk is a directory on your server or a bucket in S3-compatible storage. The `FILESYSTEM_DISK` variable names the default disk, which the `storage` package's functions use. Laravel defines these disks for you: -->
파일은 이름이 지정된 디스크에 저장됩니다. 각 디스크는 서버의 디렉터리이거나 S3 호환 스토리지의 버킷입니다. `FILESYSTEM_DISK` 변수는 `storage` 패키지의 함수들이 사용하는 기본 디스크의 이름을 지정합니다. Laravel은 다음 디스크를 미리 정의해 둡니다:

<!--
| Disk | Keeps files | Who may download them |
| --- | --- | --- |
| `local` | In `storage/app/private`. This is the default disk | Your handlers, and anyone with a [temporary URL](#temporary-urls) |
| `public` | In `storage/app/public` | Anyone, from `/storage` |
| `s3` | In the bucket that the `AWS_*` variables configure. It's there once you set `AWS_BUCKET` | Whoever your bucket's policy allows |
-->
| 디스크 | 파일 보관 위치 | 다운로드할 수 있는 사용자 |
| --- | --- | --- |
| `local` | `storage/app/private`에 저장됩니다. 기본 디스크입니다 | 애플리케이션의 핸들러와 [temporary URL](#temporary-urls)을(를) 가진 모든 사람 |
| `public` | `storage/app/public`에 | 누구나 `/storage`에서 |
| `s3` | `AWS_*` 변수로 구성한 버킷에 저장됩니다. `AWS_BUCKET`를 설정하면 사용할 수 있습니다 | 버킷 정책에서 허용하는 모든 사용자 |

<!-- Most applications only need these disks. To add another disk, such as a directory for documents, add the disk to `cfg.Filesystems.Disks` in your options' [`configure` function](configuration.md#changing-laravels-configuration), which Laravel runs for your application and its tests. A local disk's root is relative to your application's [base path](configuration.md#the-base-path): -->
대부분의 애플리케이션에는 이 디스크들만 있으면 됩니다. 문서용 디렉터리 같은 다른 디스크를 추가하려면 옵션의 [`configure` function](configuration.md#changing-laravels-configuration)에서 `cfg.Filesystems.Disks`에 디스크를 추가하세요. Laravel은 애플리케이션과 해당 테스트를 위해 이 함수를 실행합니다. 로컬 디스크의 루트는 애플리케이션의 [base path](configuration.md#the-base-path)를 기준으로 한 상대 경로입니다:

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Filesystems.Disks["documents"] = config.LocalDisk{Root: "storage/app/documents"}
}
```

<a name="the-public-disk"></a>
<!-- ### The public disk -->
### The public disk

<!-- The `public` disk is for files that anyone may download, such as avatars. Your application serves its files at `/storage`, so a file stored at `avatars/1.png` is at `https://example.com/storage/avatars/1.png`. -->
`public` 디스크는 아바타처럼 누구나 다운로드할 수 있는 파일을 위한 디스크입니다. 애플리케이션은 `/storage`에서 이 디스크의 파일을 제공하므로, `avatars/1.png`에 저장된 파일은 `https://example.com/storage/avatars/1.png`에 있습니다.

<!-- A local disk that you add isn't served at all until you give it a `Mount`, which is the URL path that serves the disk's files. With a mount alone, only [temporary URLs](#temporary-urls) can download the disk's files. Set `Public` to let anyone download them: -->
추가한 로컬 디스크는 해당 디스크의 파일을 제공하는 URL 경로인 `Mount`를 지정하기 전까지는 전혀 제공되지 않습니다. 마운트만 지정하면 [temporary URLs](#temporary-urls)를 통해서만 디스크의 파일을 다운로드할 수 있습니다. 누구나 다운로드할 수 있도록 하려면 `Public`를 설정하세요:

```go
cfg.Filesystems.Disks["images"] = config.LocalDisk{Root: "storage/app/images", Mount: "/images", Public: true}

cfg.Filesystems.Disks["documents"] = config.LocalDisk{Root: "storage/app/documents", Mount: "/documents"}
```

<!-- With this configuration, anyone may download a file stored at `banners/hero.png` on the `images` disk from `https://example.com/images/banners/hero.png`. Files on the `documents` disk download from `/documents` only through temporary URLs. -->
이렇게 구성하면 누구나 `images` 디스크의 `banners/hero.png`에 저장된 파일을 `https://example.com/images/banners/hero.png`에서 다운로드할 수 있습니다. `documents` 디스크의 파일은 임시 URL을 통해서만 `/documents`에서 다운로드할 수 있습니다.

<!-- A mount serves files only to requests that match none of your routes, so if one of your routes uses the same path as a file, the route wins. `route:list` shows each mount as a route named after its disk, such as `storage.public`. -->
마운트는 어떤 라우트와도 일치하지 않는 요청에만 파일을 제공하므로, 라우트 중 하나가 파일과 같은 경로를 사용하면 라우트가 우선합니다. `route:list`는 각 마운트를 `storage.public`처럼 해당 디스크의 이름을 따서 명명된 라우트로 표시합니다.

<a name="laravel-cloud-object-storage"></a>
<!-- ### Laravel Cloud Object Storage -->
### Laravel Cloud Object Storage

<!-- When you deploy to [Laravel Cloud](https://laravel.com/cloud), keep uploaded and generated files in [Laravel Cloud Object Storage](https://laravel.com/cloud/docs/resources/object-storage) buckets rather than on the server's disk, because each deploy starts with a fresh disk and your instances don't share one. Laravel talks to the buckets without an AWS SDK, so there's nothing to install. -->
[Laravel Cloud](https://laravel.com/cloud)에 배포할 때는 업로드하거나 생성한 파일을 서버 디스크 대신 [Laravel Cloud Object Storage](https://laravel.com/cloud/docs/resources/object-storage) 버킷에 보관하세요. 배포할 때마다 새 디스크로 시작하고 인스턴스들이 디스크를 공유하지 않기 때문입니다. Laravel은 AWS SDK 없이 버킷과 통신하므로 설치할 것이 없습니다.

<!-- When you attach a bucket to an environment in the Laravel Cloud dashboard, Laravel adds a disk for the bucket under the disk name you chose there. That disk replaces any disk with the same name, such as `local` or `public`, so your application may use local disks in development and Cloud buckets in production without changing your code. If you mark a bucket as the environment's default disk, the `storage` package's functions use that bucket. -->
Laravel Cloud 대시보드에서 환경에 버킷을 연결하면, Laravel은 그곳에서 선택한 디스크 이름으로 해당 버킷의 디스크를 추가합니다. 이 디스크는 `local` 또는 `public`처럼 이름이 같은 기존 디스크를 대체하므로, 코드를 변경하지 않고도 애플리케이션에서 개발 환경에서는 로컬 디스크를, 프로덕션 환경에서는 Cloud 버킷을 사용할 수 있습니다. 버킷을 환경의 기본 디스크로 지정하면 `storage` 패키지의 함수들이 해당 버킷을 사용합니다.

<!-- A bucket's visibility applies to all of its files. A public bucket's files have [public URLs](#file-urls) on the bucket's public domain, and a private bucket's files download only through [temporary URLs](#temporary-urls), for up to a week. If your application keeps both public and private files, attach a private bucket as the default disk, and a public bucket named `public`. -->
버킷의 공개 여부는 버킷의 모든 파일에 적용됩니다. 공개 버킷의 파일에는 버킷의 공개 도메인에 있는 [public URLs](#file-urls)가 있으며, 비공개 버킷의 파일은 최대 일주일 동안 [temporary URLs](#temporary-urls)를 통해서만 다운로드할 수 있습니다. 애플리케이션에서 공개 파일과 비공개 파일을 모두 보관한다면, 비공개 버킷을 기본 디스크로 연결하고 `public`라는 이름의 공개 버킷을 연결하세요.

<!-- To reach a bucket from somewhere else, such as your own machine, add a `config.CloudDisk` in your options' [`configure` function](configuration.md#changing-laravels-configuration). Copy the bucket's name, endpoint, and access key from the dashboard, and leave out `URL` for a private bucket: -->
로컬 컴퓨터와 같은 다른 곳에서 버킷에 접근하려면 옵션의 [`configure` function](configuration.md#changing-laravels-configuration)에 `config.CloudDisk`을 추가하세요. 대시보드에서 버킷 이름, 엔드포인트, 액세스 키를 복사하고, 비공개 버킷인 경우 `URL`는 생략하세요:

```go
cfg.Filesystems.Disks["avatars"] = config.CloudDisk{
	Bucket:   "avatars",
	Endpoint: env.String("CLOUD_BUCKET_ENDPOINT", ""),
	URL:      "https://avatars.laravel.cloud",
	Credentials: config.AWSCredentials{
		AccessKeyID:     env.String("CLOUD_BUCKET_KEY", ""),
		SecretAccessKey: env.String("CLOUD_BUCKET_SECRET", ""),
	},
}
```

<a name="s3-compatible-disks"></a>
<!-- ### S3-compatible disks -->
### S3-compatible disks

<!-- To store files in Amazon S3, fill in the `AWS_*` variables in your `.env` file. Setting `AWS_BUCKET` adds the `s3` disk: -->
Amazon S3에 파일을 저장하려면 `.env` 파일의 `AWS_*` 변수를 채우세요. `AWS_BUCKET`를 설정하면 `s3` 디스크가 추가됩니다:

```ini
FILESYSTEM_DISK=s3

AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret
AWS_DEFAULT_REGION=us-east-1
AWS_BUCKET=your-bucket
```

<!-- Laravel talks to S3 over its HTTP API and signs each request itself, so you don't need an AWS SDK. On a server that runs with an IAM role, such as an EC2 instance, an ECS task, or an EKS pod, leave out the keys, and Laravel finds the role's credentials, as [AWS credentials](#aws-credentials) describes. -->
Laravel은 S3의 HTTP API로 통신하며 각 요청에 직접 서명하므로 AWS SDK가 필요하지 않습니다. EC2 인스턴스, ECS 태스크, EKS 파드처럼 IAM 역할로 실행되는 서버에서는 키를 생략하세요. 그러면 [AWS credentials](#aws-credentials)의 설명대로 Laravel이 해당 역할의 자격 증명을 찾습니다.

<!-- The `s3` disk also works with other S3-compatible services, such as Cloudflare R2, DigitalOcean Spaces, and MinIO. Set `AWS_ENDPOINT` to the service's endpoint. MinIO and some other services also need `AWS_USE_PATH_STYLE_ENDPOINT`: -->
`s3` 디스크는 Cloudflare R2, DigitalOcean Spaces, MinIO와 같은 다른 S3 호환 서비스에서도 작동합니다. `AWS_ENDPOINT`을 해당 서비스의 엔드포인트로 설정하세요. MinIO와 일부 다른 서비스에는 `AWS_USE_PATH_STYLE_ENDPOINT`도 필요합니다:

```ini
AWS_ENDPOINT=https://objects.example.com
AWS_USE_PATH_STYLE_ENDPOINT=true
AWS_URL=https://cdn.example.com
```

<!-- `AWS_URL` is the start of the disk's [public URLs](#file-urls), such as your CDN's URL. Your bucket's policy decides who may download its files. Laravel never changes a file's permissions, so a public URL to a file in a private bucket doesn't make the file downloadable. -->
`AWS_URL`은 CDN의 URL처럼 디스크의 [public URLs](#file-urls) 앞부분에 해당합니다. 버킷의 정책에 따라 파일을 다운로드할 수 있는 대상이 결정됩니다. Laravel은 파일 권한을 절대 변경하지 않으므로, 비공개 버킷에 있는 파일의 공개 URL이 있다고 해서 해당 파일을 다운로드할 수 있는 것은 아닙니다.

<!-- For Cloudflare R2, set `AWS_ENDPOINT` to your account's endpoint, `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`, and `AWS_DEFAULT_REGION` to `auto`. -->
Cloudflare R2의 경우 `AWS_ENDPOINT`을 계정의 엔드포인트인 `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`로 설정하고, `AWS_DEFAULT_REGION`를 `auto`로 설정하세요.

<!-- To add another S3 disk, such as a second bucket, add a `config.S3Disk` in your options' [`configure` function](configuration.md#changing-laravels-configuration), and read the disk's keys from the `env` that `configure` receives: -->
두 번째 버킷과 같은 다른 S3 디스크를 추가하려면 옵션의 [`configure` function](configuration.md#changing-laravels-configuration)에 `config.S3Disk`을 추가하고, `configure`이 받는 `env`에서 디스크의 키를 읽으세요:

```go
cfg.Filesystems.Disks["documents"] = config.S3Disk{
	Bucket: "acme-documents",
	Region: "eu-west-1",
	URL:    "https://documents.example.com",
	Credentials: config.AWSCredentials{
		AccessKeyID:     env.String("DOCUMENTS_ACCESS_KEY_ID", ""),
		SecretAccessKey: env.String("DOCUMENTS_SECRET_ACCESS_KEY", ""),
	},
}
```

<a name="aws-credentials"></a>
<!-- #### AWS credentials -->
#### AWS credentials

<!-- Long-lived access keys in `.env` work, but on AWS you'll usually give the server an IAM role instead, so there's no secret to copy around or rotate. When a disk has no keys, Laravel finds credentials where the AWS command line tool does: the `AWS_*` environment variables, the profile that `AWS_PROFILE` names, and the role that EC2, ECS, or EKS gives the server. On those platforms, attaching the role is the only step, and Laravel refreshes the role's temporary credentials before they expire. -->
`.env`에 있는 장기 액세스 키도 사용할 수 있지만, AWS에서는 보통 서버에 IAM 역할을 부여하므로 여러 곳에 복사하거나 교체해야 할 비밀 정보가 없습니다. 디스크에 키가 없으면 Laravel은 AWS 명령줄 도구와 같은 곳에서 자격 증명을 찾습니다. 즉, `AWS_*` 환경 변수, `AWS_PROFILE`가 지정하는 프로필, EC2, ECS 또는 EKS가 서버에 부여하는 역할에서 찾습니다. 이러한 플랫폼에서는 역할을 연결하기만 하면 되며, Laravel이 역할의 임시 자격 증명을 만료 전에 갱신합니다.

<!-- On your own machine, `AWS_PROFILE` lets you work as a profile you already use with the AWS command line tool, including one you log in to with `aws sso login`: -->
로컬 머신에서는 `AWS_PROFILE`를 사용해 AWS 명령줄 도구에서 이미 사용하는 프로필로 작업할 수 있습니다. 여기에는 `aws sso login`로 로그인하는 프로필도 포함됩니다:

```ini
AWS_PROFILE=acme-staging
AWS_BUCKET=acme-staging-uploads
```

<!-- When Laravel finds no credentials, or your SSO session has ended, the disk's operations fail with an error that says where Laravel looked or tells you to log in again. The application still starts, so a machine that never uses S3 doesn't need credentials. Without `AWS_DEFAULT_REGION`, Laravel looks for the region in the same places as the credentials, and uses `us-east-1` when nothing sets one. -->
Laravel이 자격 증명을 찾지 못하거나 SSO 세션이 종료되면, 디스크 작업은 Laravel이 어디를 확인했는지 알리거나 다시 로그인하라고 안내하는 오류와 함께 실패합니다. 애플리케이션은 여전히 시작되므로 S3를 전혀 사용하지 않는 머신에는 자격 증명이 필요하지 않습니다. `AWS_DEFAULT_REGION`가 없으면 Laravel은 자격 증명과 동일한 위치에서 리전을 찾고, 어디에도 리전이 설정되어 있지 않으면 `us-east-1`를 사용합니다.

<a name="read-through-disks"></a>
<!-- ### Read-through disks -->
### Read-through disks

<!-- When you move your files from one disk to another, such as from local storage to S3, a read-through disk lets your application keep running while the files move. It reads each file from its primary disk, or from its fallback when the primary doesn't have the file. It writes to the primary: -->
로컬 스토리지에서 S3로 옮기는 경우처럼 파일을 한 디스크에서 다른 디스크로 옮길 때, 읽기 통과 디스크를 사용하면 파일을 옮기는 동안에도 애플리케이션을 계속 실행할 수 있습니다. 각 파일은 기본 디스크에서 읽고, 기본 디스크에 파일이 없으면 대체 디스크에서 읽습니다. 쓰기는 기본 디스크에 수행합니다:

```go
cfg.Filesystems.Disks["uploads"] = config.ReadThroughDisk{Primary: "s3", Fallback: "local"}
```

<!-- When a read finds a file on the fallback, the disk copies the file to the primary, so the next read finds it there. If that copy fails, Laravel logs the failure and the read still returns the file. To fail the read instead, set `Promotion` to `config.PromoteRequired`. To leave files on the fallback, set it to `config.PromoteNever`. -->
읽기 작업 중 대체 디스크에서 파일을 찾으면, 디스크는 해당 파일을 기본 디스크로 복사하여 다음 읽기에서는 기본 디스크에서 파일을 찾도록 합니다. 복사에 실패하면 Laravel은 실패를 로그에 기록하며 읽기 작업은 여전히 파일을 반환합니다. 대신 읽기 작업이 실패하도록 하려면 `Promotion`를 `config.PromoteRequired`로 설정하세요. 파일을 대체 디스크에 그대로 두려면 `config.PromoteNever`로 설정하세요.

<!-- Deleting a file deletes it from both disks, so an old copy can't come back from the fallback. Listing a directory lists the primary's files. -->
파일을 삭제하면 두 디스크에서 모두 삭제되므로 대체 디스크에서 이전 사본이 다시 나타날 수 없습니다. 디렉터리 목록을 조회하면 기본 디스크의 파일 목록이 표시됩니다.

<a name="obtaining-disk-instances"></a>
<!-- ## Obtaining disk instances -->
## Obtaining disk instances

<!-- The `storage` package's functions work on the default disk. In a handler, pass the request as their context. For example, this handler writes a report to the default disk: -->
`storage` 패키지의 함수는 기본 디스크에서 작동합니다. 핸들러에서는 요청을 함수의 컨텍스트로 전달하세요. 예를 들어, 다음 핸들러는 기본 디스크에 보고서를 씁니다:

```go
package reports

import (
	"github.com/laravel/go-framework/storage"
	"github.com/laravel/go-framework/web"
)

func Store(r *web.Request) *web.Response {
	err := storage.Put(r, "reports/monthly.csv", []byte("name,total\nTaylor,42\n"))
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- To use another disk, pass the disk's name to `storage.Use`. The disk that `storage.Use` returns has a method for each of the package's functions: -->
다른 디스크를 사용하려면 디스크 이름을 `storage.Use`에 전달하세요. `storage.Use`가 반환하는 디스크에는 패키지의 각 함수에 해당하는 메서드가 있습니다:

```go
err := storage.Use("s3").Put(r, "reports/monthly.csv", []byte("name,total\nTaylor,42\n"))
```

<!-- A call panics when no disk has the name, because disk names come from your code rather than from a request. Outside a request, such as in a [command](console.md) or a [queued job](queues.md), pass the `ctx` you received, and you reach the same disks. -->
해당 이름의 디스크가 없으면 호출 시 패닉이 발생합니다. 디스크 이름은 요청이 아니라 코드에서 오기 때문입니다. [command](console.md) 또는 [queued job](queues.md) 내부와 같이 요청 외부에서는 전달받은 `ctx`를 넘기면 동일한 디스크에 접근할 수 있습니다.

<!-- A few functions take a disk rather than a context, such as `web.DiskDownload`. For those, `storage.From(ctx)` returns the default disk itself, and the disk's `Disk` method returns another disk by its name, as in `storage.From(r).Disk("public")`. -->
`web.DiskDownload`처럼 컨텍스트 대신 디스크를 받는 함수도 있습니다. 이러한 함수에 사용할 수 있도록 `storage.From(ctx)`은 기본 디스크 자체를 반환하며, 디스크의 `Disk` 메서드는 `storage.From(r).Disk("public")`처럼 이름으로 다른 디스크를 반환합니다.

<!-- Paths are relative to the disk's root and use slashes, so on the `local` disk, `reports/monthly.csv` is `storage/app/private/reports/monthly.csv`. -->
경로는 디스크 루트를 기준으로 하는 상대 경로이며 슬래시를 사용하므로, `local` 디스크에서 `reports/monthly.csv`은 `storage/app/private/reports/monthly.csv`입니다.

<a name="on-demand-disks"></a>
<!-- ### On-demand disks -->
### On-demand disks

<!-- Sometimes you need a disk that your configuration doesn't define, such as a directory that a console command receives as an argument. Pass the disk's configuration to the `Build` method of `storage.From(ctx)`: -->
콘솔 명령이 인수로 받는 디렉터리처럼 설정에 정의되지 않은 디스크가 필요할 때가 있습니다. 디스크 설정을 `storage.From(ctx)`의 `Build` 메서드에 전달하세요:

```go
imports, err := storage.From(ctx).Build(config.LocalDisk{Root: "/var/imports"})
if err != nil {
	return err
}

orders, err := imports.Get(ctx, "orders.csv")
```

<!-- Laravel doesn't serve a built local disk, so the disk has no mount and no URLs. A built disk can still send [downloads](#downloading-files). -->
Laravel은 빌드한 로컬 디스크를 제공하지 않으므로, 해당 디스크에는 마운트와 URL이 없습니다. 빌드한 디스크도 [downloads](#downloading-files)을 보낼 수는 있습니다.

<a name="retrieving-files"></a>
<!-- ## Retrieving files -->
## Retrieving files

<!-- `Get` reads a file's contents as bytes, and `JSON` decodes a JSON file into a value you pass, such as a struct of your own settings: -->
`Get`은 파일 내용을 바이트로 읽고, `JSON`은 JSON 파일을 사용자 정의 설정 구조체 등 전달한 값으로 디코딩합니다:

```go
type Settings struct {
	Theme         string `json:"theme"`
	Notifications bool   `json:"notifications"`
}

contents, err := storage.Get(r, "reports/monthly.csv")

var settings Settings
err = storage.JSON(r, "settings.json", &settings)
```

<!-- `Get` and `JSON` read the whole file into memory, so they refuse a file over 8 MiB with an error that matches `storage.ErrTooLarge`. To read a larger file, raise the limit with `GetWithLimit`, or [stream](#streaming-large-files) the file: -->
`Get`과 `JSON`은 파일 전체를 메모리로 읽으므로, 8 MiB를 초과하는 파일은 `storage.ErrTooLarge`과 일치하는 오류를 반환하며 거부합니다. 더 큰 파일을 읽으려면 `GetWithLimit`로 제한을 높이거나 파일에 [stream](#streaming-large-files)을 사용하세요:

```go
contents, err := storage.GetWithLimit(r, "exports/orders.csv", 32<<20)
```

<!-- `Exists` and `Missing` tell you whether a file is there: -->
`Exists`과 `Missing`은 파일이 있는지 알려 줍니다:

```go
exists, err := storage.Exists(r, "reports/monthly.csv")
```

<!-- Reading a missing file fails with an error that matches `fs.ErrNotExist`. When a handler returns that error, the visitor sees a server error, because a file your application expects is usually one it stored itself. When the request names the file, answer with a `404` instead: -->
존재하지 않는 파일을 읽으면 `fs.ErrNotExist`과 일치하는 오류와 함께 실패합니다. 핸들러가 이 오류를 반환하면 방문자에게 서버 오류가 표시됩니다. 애플리케이션이 있을 것으로 예상하는 파일은 대개 애플리케이션 자체에서 저장한 파일이기 때문입니다. 요청에서 파일 이름을 지정하는 경우에는 대신 `404`로 응답하세요:

```go
package reports

import (
	"errors"
	"io/fs"
	"net/http"

	"github.com/laravel/go-framework/storage"
	"github.com/laravel/go-framework/web"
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

<!-- The disk that `storage.From(ctx)` returns is also an `fs.FS`, so you may pass the disk to `fs.ReadFile` or to anything else that reads from an `fs.FS`, such as a mail attachment. Reads through `fs.FS` have no deadline, so in a handler, prefer the functions above, which take the request's context. -->
`storage.From(ctx)`이 반환하는 디스크는 `fs.FS`이기도 하므로, 디스크를 `fs.ReadFile`에 전달하거나 메일 첨부 파일처럼 `fs.FS`에서 읽는 다른 대상에 전달할 수 있습니다. `fs.FS`를 통한 읽기에는 기한이 없으므로, 핸들러에서는 요청의 컨텍스트를 받는 위의 함수들을 사용하는 것이 좋습니다.

<a name="downloading-files"></a>
<!-- ### Downloading files -->
### Downloading files

<!-- To send a file to the user, return `web.DiskDownload` from a handler. The browser saves the file under the name you give it, or under the last segment of its path when the name is `""`. To show the file in the browser instead, such as a PDF or an image, return `web.DiskFile`. Both answer with a `404` when the file is missing: -->
사용자에게 파일을 보내려면 핸들러에서 `web.DiskDownload`을 반환하세요. 브라우저는 지정한 이름으로 파일을 저장하며, 이름이 `""`이면 파일 경로의 마지막 부분을 이름으로 사용합니다. PDF나 이미지처럼 파일을 브라우저에 표시하려면 `web.DiskFile`을 반환하세요. 두 응답 모두 파일이 없으면 `404`으로 응답합니다:

```go
package invoices

import (
	"fmt"

	"github.com/laravel/go-framework/storage"
	"github.com/laravel/go-framework/web"
)

func Download(r *web.Request) *web.Response {
	// Check that the user may see the invoice...

	return web.DiskDownload(storage.From(r), fmt.Sprintf("invoices/%s.pdf", r.PathValue("invoice")), "Invoice.pdf")
}
```

<!-- Because every download goes through your handler, you may check the user's permission each time. Use a download for private files, such as invoices, rather than a URL that anyone could share. Both responses support range requests, so a browser can resume a large download or skip ahead in a video. -->
모든 다운로드가 핸들러를 거치므로 매번 사용자의 권한을 확인할 수 있습니다. 청구서와 같은 비공개 파일에는 누구나 공유할 수 있는 URL 대신 다운로드를 사용하세요. 두 응답 모두 범위 요청을 지원하므로 브라우저에서 대용량 다운로드를 재개하거나 동영상의 뒷부분으로 건너뛸 수 있습니다.

<a name="file-urls"></a>
<!-- ### File URLs -->
### File URLs

<!-- When anyone may download a file, such as a user's avatar, you may link to the file directly. `URL` returns a file's public URL on the `public` disk, on other local disks with `Public` set, on public Laravel Cloud buckets, and on S3 disks: -->
사용자의 아바타처럼 누구나 다운로드할 수 있는 파일은 직접 링크할 수 있습니다. `URL`은 `public` 디스크, `Public`가 설정된 다른 로컬 디스크, 공개 Laravel Cloud 버킷, S3 디스크에 있는 파일의 공개 URL을 반환합니다:

```go
link, err := storage.Use("public").URL(r, "avatars/1.png")
```

<!-- On the `public` disk, this URL is `https://example.com/storage/avatars/1.png`, on the host the request arrived at. On a public Laravel Cloud bucket, the URL is on the bucket's public domain. On an S3 disk, the URL starts with `AWS_URL` when you set it, and with the bucket's own URL otherwise. A disk without public URLs, such as a private Laravel Cloud bucket, fails with an error that matches `errors.ErrUnsupported`. -->
`public` 디스크에서 이 URL은 요청을 받은 호스트의 `https://example.com/storage/avatars/1.png`입니다. 공개 Laravel Cloud 버킷에서는 URL이 버킷의 공개 도메인에 있습니다. S3 디스크에서는 `AWS_URL`를 설정한 경우 URL이 해당 값으로 시작하고, 그렇지 않으면 버킷 자체의 URL로 시작합니다. 비공개 Laravel Cloud 버킷처럼 공개 URL이 없는 디스크에서는 `errors.ErrUnsupported`과 일치하는 오류가 발생하며 실패합니다.

<a name="temporary-urls"></a>
<!-- ### Temporary URLs -->
### Temporary URLs

<!-- To share a private file for a short time, create a temporary URL. Anyone with the URL may download the file until it expires, so check the user's permission before you give one out: -->
비공개 파일을 잠시 공유하려면 임시 URL을 만드세요. URL을 가진 사람은 누구나 만료될 때까지 파일을 다운로드할 수 있으므로, URL을 제공하기 전에 사용자의 권한을 확인하세요:

```go
link, err := storage.TemporaryURL(r, "invoices/1.pdf", 5*time.Minute)
```

<!-- On a local disk, Laravel signs the URL with your application key and serves the file from the disk's mount, so a local disk needs a [mount](#the-public-disk) for temporary URLs. On S3 and Laravel Cloud, the URL takes the browser straight to your bucket, for up to a week. -->
로컬 디스크에서는 Laravel이 애플리케이션 키로 URL에 서명하고 디스크의 마운트에서 파일을 제공하므로, 임시 URL을 사용하려면 로컬 디스크에 [mount](#the-public-disk)가 필요합니다. S3와 Laravel Cloud에서는 최대 일주일 동안 URL이 브라우저를 버킷으로 바로 연결합니다.

<!-- A browser may also upload a file straight to a disk. On S3 and Laravel Cloud, this keeps large files, such as videos, from passing through your application. `TemporaryUploadURL` returns the URL, along with the method and headers that the browser must send unchanged: -->
브라우저에서 디스크로 파일을 직접 업로드할 수도 있습니다. S3와 Laravel Cloud에서는 이렇게 하면 동영상과 같은 대용량 파일이 애플리케이션을 거치지 않습니다. `TemporaryUploadURL`은 URL과 함께 브라우저가 변경 없이 보내야 하는 메서드와 헤더를 반환합니다:

```go
upload, err := storage.TemporaryUploadURL(r, "incoming/video.mp4", 5*time.Minute)
if err != nil {
	return web.Fail(err)
}

return web.JSON(map[string]any{"url": upload.URL, "method": upload.Method, "headers": upload.Header})
```

<!-- On a local disk, the upload counts against the [uploads limit](routing.md#request-limits), 16 MiB by default. -->
로컬 디스크에서는 업로드가 [uploads limit](routing.md#request-limits) 한도에 포함되며, 기본값은 16 MiB입니다.

<a name="file-metadata"></a>
<!-- ### File metadata -->
### File metadata

<!-- `Size`, `LastModified`, and `MimeType` each return one of a file's details: -->
`Size`, `LastModified`, `MimeType`는 각각 파일의 세부 정보 중 하나를 반환합니다:

```go
size, err := storage.Size(r, "reports/monthly.csv")

modified, err := storage.LastModified(r, "reports/monthly.csv")

mimeType, err := storage.MimeType(r, "reports/monthly.csv")
```

<!-- To read all three in one call, use the `Metadata` method of a disk. It returns a `storage.Metadata` with `Size`, `ContentType`, and `LastModified` fields: -->
한 번의 호출로 세 가지 정보를 모두 읽으려면 디스크의 `Metadata` 메서드를 사용하세요. 이 메서드는 `Size`, `ContentType`, `LastModified` 필드가 있는 `storage.Metadata`를 반환합니다:

```go
metadata, err := storage.From(r).Metadata(r, "reports/monthly.csv")
```

<!-- The MIME type comes from the file's name or from the storage service, not from the file's contents, so don't trust it to tell you what the file holds. -->
MIME 유형은 파일 내용이 아니라 파일 이름이나 스토리지 서비스에서 가져오므로, 파일에 무엇이 들어 있는지 판단할 때 신뢰하지 마세요.

<a name="storing-files"></a>
<!-- ## Storing files -->
## Storing files

<!-- `Put` writes a file's contents, and replaces any file already at the path: -->
`Put`는 파일 내용을 쓰며, 해당 경로에 파일이 이미 있으면 덮어씁니다:

```go
err := storage.Put(r, "reports/monthly.csv", []byte("name,total\nTaylor,42\n"))
```

<a name="streaming-large-files"></a>
<!-- ### Streaming large files -->
### Streaming large files

<!-- `Put` holds the whole file in memory. For a large file, such as a video or a database export, use `WriteStream`, which writes the contents of an `io.Reader` as they arrive, so the file never has to fit in memory. For example, this function, which an import command calls, [streams](http-client.md#streaming-responses) a large export from a partner's API to S3: -->
`Put`는 파일 전체를 메모리에 보관합니다. 동영상이나 데이터베이스 내보내기 파일처럼 큰 파일에는 `WriteStream`를 사용하세요. 이는 `io.Reader`의 내용이 도착하는 대로 쓰므로 파일 전체가 메모리에 들어갈 필요가 없습니다. 예를 들어, 가져오기 명령이 호출하는 다음 함수는 파트너 API에서 대용량 내보내기 데이터를 S3로 [streams](http-client.md#streaming-responses)합니다:

```go
package commands

import (
	"context"
	"net/http"

	"github.com/laravel/go-framework/httpclient"
	"github.com/laravel/go-framework/storage"
)

func importOrders(ctx context.Context) error {
	res, err := httpclient.EnsureSuccessful().Stream(ctx, http.MethodGet, "https://partner.example.com/exports/orders.csv")
	if err != nil {
		return err
	}
	defer res.Body.Close()

	return storage.Use("s3").WriteStream(ctx, "exports/orders.csv", res.Body)
}
```

<!-- To read a large file, open it with `ReadStream`, whatever its size. The `*storage.File` that `ReadStream` returns is an `io.ReadSeekCloser`, so you may pass the file to anything that reads an `io.Reader`, such as `csv.NewReader`, without holding the whole file in memory. Close the file when you're done: -->
대용량 파일을 읽으려면 크기에 관계없이 `ReadStream`로 여세요. `ReadStream`가 반환하는 `*storage.File`는 `io.ReadSeekCloser`이므로, 파일 전체를 메모리에 보관하지 않고도 `csv.NewReader`처럼 `io.Reader`를 읽는 대상에 파일을 전달할 수 있습니다. 작업을 마치면 파일을 닫으세요:

```go
file, err := storage.ReadStream(ctx, "exports/orders.csv")
if err != nil {
	return err
}
defer file.Close()

orders := csv.NewReader(file)

// Read each order...
```

<a name="copying-and-moving-files"></a>
<!-- ### Copying and moving files -->
### Copying and moving files

<!-- `Copy` and `Move` copy or move a file within one disk. `CopyToDisk` and `MoveToDisk` copy or move a file to another disk, at the path you give, or at the same path when you give `""`: -->
`Copy`와 `Move`는 하나의 디스크 내에서 파일을 복사하거나 이동합니다. `CopyToDisk`와 `MoveToDisk`는 다른 디스크의 지정한 경로로 파일을 복사하거나 이동하며, `""`를 지정하면 동일한 경로를 사용합니다:

```go
err := storage.Copy(r, "reports/annual.pdf", "archive/annual.pdf")

err = storage.CopyToDisk(r, "reports/annual.pdf", storage.Use("s3"), "")
err = storage.Use("local").MoveToDisk(r, "reports/annual.pdf", storage.Use("s3"), "archive/annual.pdf")
```

<!-- Moving a file to another disk copies the file, then deletes the original. If the copy fails, the original stays where it was. -->
파일을 다른 디스크로 이동하면 파일을 복사한 다음 원본을 삭제합니다. 복사에 실패하면 원본은 기존 위치에 그대로 남습니다.

<a name="file-uploads"></a>
<!-- ### File uploads -->
### File uploads

<!-- Most files that your users send you, such as avatars and documents, arrive as uploads. Declare the upload as a `*web.Upload` field of a [validated struct](validation.md#files), then call `Store` with a disk and a directory. `Store` saves the file in that directory under a random name, and gives the name an extension that matches the file's contents. `Store` returns the file's path on the disk, which you keep in your database. For example, say your `User` model has an `AvatarPath` field for an `avatar_path` column: -->
아바타나 문서 등 사용자가 보내는 대부분의 파일은 업로드 형태로 전달됩니다. 업로드를 [validated struct](validation.md#files)의 `*web.Upload` 필드로 선언한 다음, 디스크와 디렉터리를 지정하여 `Store`를 호출하세요. `Store`는 해당 디렉터리에 임의의 이름으로 파일을 저장하고, 파일 내용에 맞는 확장자를 이름에 붙입니다. `Store`는 디스크에 저장된 파일의 경로를 반환하며, 이 경로를 데이터베이스에 보관합니다. 예를 들어, `User` 모델에 `avatar_path` 열에 해당하는 `AvatarPath` 필드가 있다고 가정해 보겠습니다:

```go
package avatars

import (
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/storage"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type UpdateAvatar struct {
	Avatar *web.Upload `json:"avatar"`
}

func (UpdateAvatar) Rules() validation.Rules {
	return validation.Rules{
		"avatar": {rule.Required, rule.Image, rule.Max(2048)},
	}
}

func Update(r *web.Request) *web.Response {
	var form UpdateAvatar
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	path, err := form.Avatar.Store(r, storage.Use("public"), "avatars")
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{"avatar_path": path}); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- To store the file on the default disk, pass `storage.From(r)`, and for another disk, pass `storage.Use` with the disk's name. To choose the file's name yourself, use `StoreAs`. For example, this handler, for the route `POST /users/{user}/avatar`, names each user's avatar after the user's ID: -->
파일을 기본 디스크에 저장하려면 `storage.From(r)`를 전달하고, 다른 디스크에 저장하려면 디스크 이름과 함께 `storage.Use`를 전달하세요. 파일 이름을 직접 지정하려면 `StoreAs`를 사용하세요. 예를 들어, `POST /users/{user}/avatar` 라우트의 이 핸들러는 각 사용자의 ID를 해당 사용자의 아바타 이름으로 사용합니다:

```go
import (
	"fmt"
	"net/http"

	"github.com/laravel/go-framework/storage"
	"github.com/laravel/go-framework/web"
)

func UpdateFor(r *web.Request) *web.Response {
	// Check that the visitor may change this user's avatar...

	id, err := r.PathInt("user")
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	var form UpdateAvatar
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	name := fmt.Sprintf("%d.%s", id, form.Avatar.Extension())
	if _, err := form.Avatar.StoreAs(r, storage.Use("public"), "avatars", name); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- `Extension` comes from the file's bytes, not from the name the user gave the file, so a user can't choose the extension. Once the `Image` rule passes, the extension is always an image type, such as `png` or `jpg`. -->
`Extension`는 사용자가 지정한 파일 이름이 아니라 파일의 바이트에서 결정되므로, 사용자가 확장자를 선택할 수 없습니다. `Image` 규칙을 통과하면 확장자는 항상 `png`나 `jpg` 같은 이미지 형식입니다.

<!-- Never pass the upload's `Name` to `StoreAs`. The user chooses that name, so one user could name their upload after another user's avatar and replace it. To learn more about reading an upload's other details, check out the requests guide's section on [files](requests.md#files). -->
업로드의 `Name`를 `StoreAs`에 절대 전달하지 마세요. 이 이름은 사용자가 지정하므로, 한 사용자가 다른 사용자의 아바타와 같은 이름으로 파일을 업로드하여 해당 아바타를 덮어쓸 수 있습니다. 업로드의 다른 세부 정보를 읽는 방법은 요청 가이드의 [files](requests.md#files) 섹션을 참고하세요.

<a name="deleting-files"></a>
<!-- ## Deleting files -->
## Deleting files

<!-- `Delete` removes a file. Deleting a file that isn't there succeeds: -->
`Delete`는 파일을 삭제합니다. 존재하지 않는 파일을 삭제해도 성공합니다:

```go
err := storage.Delete(r, "avatars/1.png")
```

<a name="directories"></a>
<!-- ## Directories -->
## Directories

<!-- `Files` lists the files in a directory, and `AllFiles` also lists the files in the directory's subdirectories. `Directories` lists a directory's subdirectories, and `AllDirectories` also lists the subdirectories inside them. Each function returns an iterator of paths and errors, which you range over: -->
`Files`는 디렉터리의 파일 목록을 반환하고, `AllFiles`는 해당 디렉터리의 하위 디렉터리에 있는 파일까지 반환합니다. `Directories`는 디렉터리의 하위 디렉터리 목록을 반환하고, `AllDirectories`는 그 안의 하위 디렉터리까지 반환합니다. 각 함수는 경로와 오류의 이터레이터를 반환하며, range로 순회할 수 있습니다:

```go
for path, err := range storage.Files(r, "reports") {
	if err != nil {
		return web.Fail(err)
	}
	// ...
}
```

<!-- `MakeDirectory` creates a directory, `DirectoryExists` tells you whether a directory is there, and `DeleteDirectory` deletes a directory with everything in it: -->
`MakeDirectory`는 디렉터리를 생성하고, `DirectoryExists`는 디렉터리의 존재 여부를 알려주며, `DeleteDirectory`는 디렉터리와 그 안의 모든 내용을 삭제합니다:

```go
err := storage.MakeDirectory(r, "reports/2026")

exists, err := storage.DirectoryExists(r, "reports/2026")

err = storage.DeleteDirectory(r, "reports/2025")
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- A test shouldn't touch your real files. Pass `laraveltest.FakeDisk` when you build the client, and Laravel replaces the disks you name with empty temporary directories for the test, even disks that use S3. Then `client.Disk` returns a disk with assertions about its files. For example, this test uploads an avatar to the `UpdateFor` handler from [File uploads](#file-uploads): -->
테스트는 실제 파일을 건드려서는 안 됩니다. 클라이언트를 생성할 때 `laraveltest.FakeDisk`을 전달하면 Laravel은 지정한 디스크를 테스트용 빈 임시 디렉터리로 대체합니다. S3를 사용하는 디스크도 마찬가지입니다. 그러면 `client.Disk`은 파일에 대한 단언 기능이 있는 디스크를 반환합니다. 예를 들어, 이 테스트는 [File uploads](#file-uploads)의 `UpdateFor` 핸들러에 아바타를 업로드합니다:

```go
package feature_test

import (
	"os"
	"testing"

	"github.com/laravel/go-framework/laraveltest"
	"github.com/laravel/go-framework/webtest"

	"app/tests"
)

func TestUsersCanUploadAnAvatar(t *testing.T) {
	client := tests.New(t, laraveltest.FakeDisk("public"))

	avatar, err := os.ReadFile("testdata/avatar.png")
	if err != nil {
		t.Fatal(err)
	}

	client.Upload("/users/1/avatar", nil, webtest.File{Field: "avatar", Name: "avatar.png", Content: avatar})

	client.Disk("public").AssertExists("avatars/1.png")
}
```

<!-- `AssertMissing` checks that a file isn't there, and `AssertContents` checks a file's contents. A faked disk keeps its mount, so its URLs still work, and a faked S3 disk serves its files at `/<name>`. Each test's fake is a directory of its own, so tests that run at the same time never share files. To learn more about sending other kinds of request, check out the [testing guide](testing.md#making-requests). -->
`AssertMissing`은 파일이 없는지 확인하고, `AssertContents`은 파일의 내용을 확인합니다. 가짜 디스크는 마운트를 유지하므로 URL이 계속 작동하며, 가짜 S3 디스크는 `/<name>`에서 파일을 제공합니다. 각 테스트의 가짜 디스크는 별도의 디렉터리이므로 동시에 실행되는 테스트가 파일을 공유하는 일은 없습니다. 다른 종류의 요청을 보내는 방법에 대해 자세히 알아보려면 [testing guide](testing.md#making-requests)을 참고하세요.
