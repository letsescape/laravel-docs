<div align="center">

# 라라벨 한국어 문서

[![Laravel](https://img.shields.io/badge/Laravel-%23FF2D20.svg?logo=laravel&logoColor=white)](http://laravel.com)
[![Laravel Version](https://img.shields.io/packagist/v/laravel/framework)](https://packagist.org/packages/laravel/framework)
[![Last Updated](https://img.shields.io/github/last-commit/letsescape/laravel-docs/main?label=Last%20Updated)](https://github.com/letsescape/laravel-docs/commits/main)
[![License](https://img.shields.io/github/license/letsescape/laravel-docs)](https://github.com/letsescape/laravel-docs/blob/main/LICENSE)

[라라벨 공식 문서](https://laravel.com) | [라라벨 한국어 문서](https://laravel.chanhyung.kim)

</div>

## 소개

라라벨 한국어 문서를 [Docusaurus](https://docusaurus.io)와 [GitHub Pages](https://pages.github.com)를 사용해 배포

- PHP 정기 동기화 버전: `master`, `13.x`~`8.x`
- Rust·Go 동기화 버전: 각각 `0.x`, `main`. 프레임워크와 버전별로 영어 원문과 한국어·일본어 번역을 관리합니다.
- 콘텐츠 갱신: `content-sync/`에서 공개 단위별 후보를 생성하고 검증합니다. 문서·홈 목록의 예약 변경 확인을 분리하며, 자동 번역·반영은 API 검증 후 전환합니다.

### AI 도구에서 문서 읽기

특정 버전의 문서가 필요하면 [한국어 목록](https://laravel.chanhyung.kim/llms.txt) 또는 [일본어 목록](https://laravel.chanhyung.kim/ja/llms.txt)에서 해당 Markdown 링크를 선택하세요. 각 목록에는 공개한 모든 프레임워크와 버전이 있습니다.

PHP·Rust·Go에서 기본으로 표시하는 버전의 문서를 한 파일로 읽으려면 [한국어 전문](https://laravel.chanhyung.kim/llms-full.txt) 또는 [일본어 전문](https://laravel.chanhyung.kim/ja/llms-full.txt)을 사용하세요.

## 실행

> Node.js 24 이상 필요 (`.nvmrc` 참고)

```bash
npm install
npm start
```

타입 검사:

```bash
npm run typecheck
```

번역 동기화 Python 단위 테스트와 사이트 검증은 각각 실행

아래 Makefile 검증 명령에는 `uv`와 Python 3.14가 필요합니다. `uv`를 먼저 설치하세요. Python 3.14가 없으면 `uv`가 자동으로 설치합니다.

```bash
make sync-test        # 원문 수집·실행 관리 단위 테스트
make translation-test # 번역·provider·검증 단위 테스트
make content-test     # 위 두 모음 전체 실행
make site-check       # 링크 유틸리티 + 타입 + 빌드 + 앵커 검사
make preflight        # 동기화 테스트와 사이트 검사 실행
npm run test:e2e:docker
```

테스트는 다음 경로에서 관리합니다.

```text
tests/
  sync/            # 원문 수집·단계 분리·실행 관리
  translation/     # 번역·provider·결과 검증
  e2e/             # 브라우저·빌드 산출물 테스트
```

### Docker 실행

```bash
docker build -t laravel-docs .
docker run --rm -v "$PWD/build:/app/build" laravel-docs
```

위 명령은 `build/`에 정적 파일을 생성하고 종료합니다. 로컬 미리보기는 의존성을 설치한 환경에서 `npm run serve`로 시작합니다. Compose의 `build` 서비스도 정적 파일을 생성하고 종료합니다. `translate` 서비스는 공통 콘텐츠 CLI를 실행합니다. `sync`를 지정하면 원문 스냅샷을 저장하고, `translate`를 지정하면 저장된 원문으로 번역 후보를 만듭니다.

`make init`과 `make dev`는 `build` 서비스와 npm 패키지 설치를 실행합니다. 기본 `docker compose up`도 `build` 서비스만 실행합니다. Docker 번역은 `make translate`로 실행합니다. 이 명령은 `translate` 서비스만 실행하고 종료 후 컨테이너를 제거합니다.

### 콘텐츠 갱신

```text
content-sync/
  main.py            # 동기화·번역 공통 진입점
  content_sync/      # 수집·번역·검증·후보 반영
  tools/anchors.py   # 빌드 HTML 앵커 검사
  stale-links.json   # 기존 문서의 링크 보정 자료
  pyproject.toml     # 공통 Python 환경
  uv.lock
```

`make content-test`는 `tests/sync/`와 `tests/translation/`을 모두 검사합니다. Python 의존성은 `content-sync/pyproject.toml`과 `uv.lock`에서 관리합니다.

동기화와 번역은 `content-sync/main.py`의 별도 명령으로 실행합니다. PHP·Rust·Go 문서와 홈 기사·행사·채용을 명시적으로 선택합니다. `sync`는 원문 스냅샷만 저장하고, `translate`는 저장된 원문으로 번역·검증·후보 생성을 수행합니다. 두 명령 모두 공개 파일과 번역 완료 기준을 변경하지 않습니다. 후보 반영은 별도의 `apply` 명령으로 수행합니다.

```bash
make content-test
make content-run ARGS='plan --group home'
make content-run ARGS='sync --target home.articles'
make content-run ARGS='translate --target home.articles --provider cli --model gpt-6-astra --max-calls 12'
make content-run ARGS='migrate --target docs.go --version 0.x'
make translate ARGS='sync --group docs'
make translate ARGS='translate --group docs --provider openai --model <모델> --allow-api'
```

| 명령 | 동작 |
| --- | --- |
| `plan` | 원문을 수집해 변경을 보고합니다. 번역용 스냅샷은 저장하지 않습니다. |
| `sync` | 원문을 수집해 같은 캐시의 대상별 스냅샷을 갱신합니다. 번역 호출·공개 후보는 없습니다. |
| `translate` | 저장된 스냅샷만 읽어 번역·검증·후보 생성을 수행합니다. 원문을 다시 수집하지 않습니다. |
| `run` | 수집 당시의 공개 상태가 유지된 미반영 스냅샷을 재개합니다. 이미 반영됐거나 공개 상태가 바뀌면 다시 수집한 뒤 번역합니다. |
| `migrate` | 기존 로컬 원문·번역으로 이관 후보를 만듭니다. provider를 호출하지 않습니다. |
| `apply` | 입력 해시를 확인한 후보를 깨끗한 격리 checkout에 반영합니다. |

`sync`와 `translate`에는 같은 대상·버전·`--cache`를 지정합니다. 스냅샷이 없거나 손상되면 `translate`는 실패하며 원문 수집으로 대체하지 않습니다. `sync`를 다시 실행하면 최신 원문으로 스냅샷이 교체됩니다. 이전 원문의 미완료 번역을 먼저 마치려면 재동기화 전에 `translate`를 실행하세요. 수집 실패 시 기존 스냅샷은 보존하며, 보고서의 실패 상태와 번역에 사용한 revision을 확인합니다.

스냅샷을 저장한 뒤 다른 실행이 새 원문을 반영하면, 이전 스냅샷의 `translate`는 `stale_snapshot`으로 중단합니다. 같은 스냅샷을 이미 반영한 경우에는 무변경 확인을 허용합니다. 수집 당시의 기준 정보가 없는 옛 checkpoint도 재동기화가 필요합니다. `run`은 이 경우 최신 원문을 수집하고, `translate`는 `sync`를 먼저 실행하도록 안내합니다.

`--document`는 번역할 Markdown 본문을 제한합니다. 같은 문서집의 목차·라이선스·자산은 함께 검증하고 변경 후보에 포함할 수 있습니다. 선택한 문서 밖의 다른 번역 본문에 원문 변경·삭제·번역 누락이 있으면 중단합니다.

대상이나 그룹을 생략하면 실패합니다. 단일 문서 선택은 `--target`, `--version`, `--document`를 함께 지정합니다. 같은 문서집의 다른 원문도 바뀌었다면 불완전한 묶음을 게시하지 않습니다.

로컬 기본 provider는 `cli`입니다. 설치된 `codex exec`와 기존 로그인 정보를 사용합니다. 도구·사용자 설정을 제외한 임시 환경에서 실행합니다. 임시 인증 경로는 기존 `auth.json`을 링크로 참조하므로 Codex가 갱신한 로그인 정보도 원본에 저장됩니다. 번역할 때는 모델을 명시해야 합니다. API 실행에는 `--allow-api`와 provider별 환경 변수가 필요합니다. Python을 직접 실행하면 `.env`를 읽지 않으며, Make는 uv의 `.env` 로더를 사용하고 Docker Compose도 `.env`를 읽습니다. 명시한 환경 변수는 파일 값보다 우선합니다. `$`를 포함한 값을 그대로 쓰려면 작은따옴표로 감싸세요. Docker에는 Codex를 설치하지 않으므로 실제 번역 시 API provider를 명시합니다. `sync-run`의 기본 명령은 `sync --group docs`이고, `translation-run`과 Docker용 `translate`의 기본 명령은 `translate --group docs`입니다. `ARGS`를 지정하면 명령 전체를 대체합니다.

| provider | 인증 환경 변수 |
| --- | --- |
| `openai` | `OPENAI_API_KEY` |
| `claude` | `ANTHROPIC_API_KEY` |
| `openrouter` | `OPENROUTER_API_KEY` |

OpenAI 장애 전환은 `--backup-provider claude --backup-model <모델>`로 명시합니다. 연결·timeout·일시 5xx만 전환하며, 인증·quota·정책 오류는 중단합니다. 재시도·내용 보정·전환을 합쳐 조각당 최대 3회 호출합니다. `--max-calls`, `--max-unit-calls`, `--max-tokens`, `--seconds`로 실행 한도를 조절합니다. 토큰 예약 한도는 기본 1,000,000이며 프롬프트 UTF-8 바이트와 출력 토큰을 합산합니다. provider가 보고하는 실제 사용 토큰과 다릅니다. timeout 뒤에는 provider가 이미 처리했을 가능성이 보고서에 남습니다.

로케일별 용어집과 문체는 `content-sync/prompts/ko.md`, `ja.md`에서 관리합니다. 지침과 공통 프롬프트는 번역 캐시 키에 포함하며, 지침 파일은 후보 반영의 파이프라인 해시에도 포함합니다. 지침을 바꾸면 이전 번역 캐시를 재사용하지 않습니다. 이미 공개한 번역은 자동으로 재번역하지 않습니다. 한국어의 `provider`가 `제공자`·`공급자`로 바뀌면 후보 검증에서 거부하고 `프로바이더`로 보정하도록 요청합니다. 이 검사는 전체 번역 품질 검수를 대신하지 않습니다.

홈은 같은 레코드의 변경된 필드를 묶어 번역합니다. 채용 제목의 지역 접미사는 별도 지역 표기로 옮기고, 지역이 없는 공고는 그대로 둡니다. 행사 장소는 원문의 `venue_name`을 우선 사용하며, 없으면 `event_location`을 사용합니다. 장소 고유명사는 원문 표기를 유지하고 행사 종류를 온·오프라인 여부로 바꾸지 않습니다.

후보와 보고서는 기본 `.cache/content-sync/report.json`에 저장합니다. 대상별 원문은 같은 캐시의 `snapshots/`, 성공한 번역 조각은 `translations/`에 저장합니다. `sync`는 공개 원문인 `content/sources/`와 마지막 반영 기준인 `content/state/`를 전진시키지 않습니다. 미완료 번역은 같은 스냅샷과 성공 조각으로 재개합니다. 번역 캐시가 없거나 무결성 검사를 통과하지 못하면 무호출 재개를 보장하지 않습니다. 원문과 수동 교정이 함께 바뀌면 충돌로 보고합니다. 기존 번역의 단위 대응이 불명확한 `needs_mapping` 문서는 바이트를 보존하며, 원문이 바뀐 뒤에는 대응 확인 전까지 자동 번역하지 않습니다.

문서 상태 정책 3은 제목 깊이로 문맥을 계산합니다. 정책 2의 상태는 처리 시 다시 대응시키며 기존 번역 본문과 단위 ID를 유지합니다. 원문과 번역이 이전 실행과 같으면 기존 재사용 판정도 유지합니다. 상태는 버전별 JSON으로 저장하며, 원문에서 다시 계산하는 단위 `identity` 해시는 저장하지 않습니다. 입력·출력 해시와 단위 ID·위치는 유지합니다. 원문 주석으로 대응을 확인할 수 없어 `reusable=false`인 기존 단위는 문서 갱신 때 다시 번역할 수 있습니다. 보조 provider 설정이나 번역 지침이 바뀌면 번역 응답 캐시 키도 바뀝니다. 기존 게시 번역을 즉시 다시 번역하는 동작은 아닙니다.

후보를 확인하려면 보고서의 기준 commit과 입력 파일이 같은 깨끗한 격리 checkout을 만들고 적용합니다. 적용 뒤 타입·빌드·앵커·화면을 검증한 다음 커밋 여부를 결정합니다. main에 무관한 변경이 추가됐으면 `--revalidate-base`로 적용할 수 있지만, 동기화 코드·정책과 후보 입력 해시가 모두 같아야 합니다. 적용 뒤 사이트 전체 검증을 다시 수행합니다. 내부 오류가 있는 보고서는 반영하지 않습니다.

```bash
uv run --project content-sync --locked python content-sync/main.py apply \
  --input-report .cache/content-sync/report.json --checkout /path/to/isolated-checkout
```

반환 코드는 완료 `0`, 단위 실패·미완료 `1`, 설정 오류 `2`입니다. `1`이어도 독립적으로 성공한 후보는 보고서에 남습니다. GitHub Actions는 다음 두 워크플로를 각각 예약 또는 수동 실행합니다.

| 워크플로 | 대상 | 예약 시각 (KST) |
| --- | --- | --- |
| [Sync Documents](.github/workflows/sync-documents.yml) | PHP·Rust·Go 문서 | 매월 홀수일 22:17 |
| [Sync Homepage](.github/workflows/sync-homepage.yml) | 홈 기사·행사·채용 | 매월 홀수일 22:27 |

모두 기존 `*/2` 격일 cron을 사용합니다. 월말에는 정확히 48시간 간격이 아닐 수 있습니다. 예약 실행은 번역 API를 호출하지 않는 `plan` 모드입니다. 수동 실행은 각 그룹의 대상과 처리 방식을 선택하며, 문서만 버전과 `migrate`를 지원합니다.

[공통 동기화 워크플로](.github/workflows/sync-content.yml)는 실행 로직을 공유합니다. 동시 실행 그룹·캐시 경로·checkpoint 이름은 갱신 그룹별로 구분하고 checkpoint는 7일 보관합니다. `sync`, `translate`, `run`은 같은 저장소·브랜치·그룹의 최근 유효한 checkpoint를 복원하고 실행 결과를 다시 저장합니다. `sync`는 원문을 갱신하고 `translate`는 복원한 스냅샷만 사용합니다. `checkpoint_run_id`와 `checkpoint_name`을 함께 지정하면 해당 자료를 우선합니다. 별도 동기화 실행의 원문을 번역하려면 그 실행의 checkpoint 두 값을 지정하세요. `plan`은 checkpoint를 새로 저장하지 않습니다. 수동 실행에서 `publish`를 선택하면 `translate`, `run`, `migrate`의 성공 후보만 공통 [사이트 검증·배포 작업](.github/workflows/site-release.yml)에 전달합니다. `plan`·`sync`에 `publish=true`를 지정하면 실행 전에 오류로 안내합니다. 번역 API 호출 허용과 반영 허용은 별도 옵션이며 기본값은 모두 꺼짐입니다. 보조 API는 `backup_provider`와 `backup_model`을 함께 지정합니다.

공통 writer는 입력 해시 확인, 로컬 commit, 테스트·빌드·핵심 화면 검증, Pages artifact 업로드를 마친 뒤 fast-forward로 push합니다. 원격 경합은 실패로 남기며 자동 병합하지 않습니다. 일반 main push도 같은 사이트 검증 작업을 사용합니다. 실제 배포는 공통 동시 실행 그룹 안에서 main SHA를 다시 확인하고, 더 최신 commit이 있으면 오래된 artifact를 건너뜁니다. SHA가 포함된 artifact 이름과 실행 요약으로 검증·배포 대상을 연결합니다. Pages artifact도 7일 보관합니다.

한 대상이 실패하고 다른 후보가 반영돼도 실행 전체는 실패로 표시합니다. 배포만 실패했으면 실패한 배포 job을 다시 실행해 같은 artifact를 사용합니다. artifact가 만료되면 현재 main에서 수동 배포를 실행해 번역 없이 다시 검증·빌드합니다. 이전 상태로 되돌릴 때는 원문·번역·state를 함께 되돌린 commit을 먼저 main에 반영합니다. 자동 번역·반영의 예약 활성화는 실제 API 확인 뒤 진행합니다. 옛 동기화 workflow와 이전 구현·전용 테스트는 제거했습니다.

일괄 실행 `run`에서 행사 수집에 실패하면 기존 공개 원문에서 종료일을 확인할 수 있는 만료 행사만 제외하는 후보를 만듭니다. 종료일이 불명확한 항목은 보존합니다. 이 경우에도 수집 실패와 반환 코드 `1`은 유지하며 원문·처리 기준을 전진시키지 않습니다. 원문 전용 `sync`는 수집 실패 시에도 공개 후보를 만들지 않습니다.

홈의 편집 문구는 `src/i18n/{ko,ja}/homepage.json`에, 생성 목록은 `src/generated/`에 둡니다.

### 문서 저장 경로

| 관리 자료 | 경로 |
| --- | --- |
| 공개 번역에 대응하는 원문·목차·자산 | `content/sources/docs/{framework}/{version}/` |
| 한국어·일본어 문서·자산 | `content/translations/docs/{framework}/{version}/{locale}/` |
| 동기화가 생성한 사이드바 | `content/sidebars/{framework}/{version}.json` |
| 공개 버전 목록 | `content/versions/{framework}.json` |
| 번역 단위·원문·출력 해시 | `content/state/` |
| 구 번역 도구의 영어 캐시 | `content/sources/legacy/{framework}/version-{version}/` |

`npm run build`와 `npm start`는 먼저 저장된 콘텐츠를 `.cache/docusaurus/`에 복사합니다. Docusaurus가 요구하는 `versioned_docs`, `*_versioned_docs`, `*_versioned_sidebars`, 버전 목록과 로케일 문서 디렉터리는 이 생성 사이트 안에만 둡니다. 준비 단계는 네트워크와 번역 API를 호출하지 않습니다. UI 번역은 `src/i18n/`에서 관리하며, 준비 단계가 `.cache/docusaurus/i18n/`에 복사합니다. 최종 정적 파일은 기존처럼 루트의 `build/`에 생성합니다.

수정은 관리 경로에서 수행합니다. 개발 서버는 원본 변경·추가·삭제를 생성 사이트에 반영합니다. 생성 파일은 직접 수정하거나 커밋하지 않습니다. `npm run prepare:site`로 복사 단계만 실행할 수 있습니다. 편집 링크와 Git 수정일 조회는 실제 관리 파일을 가리키며, 아직 Git에 기록되지 않은 문서는 수정일을 추정하지 않습니다.

`write-heading-ids`는 관리 문서를 수정합니다. `write-translations`의 UI 메시지는 `src/i18n/`에, 문서 목차의 로케일 메시지는 `content/sidebars/{framework}/{version}.{locale}.json`에 저장합니다. 구 영어 캐시는 새 원문과 다른 내용이 있어 별도로 보존하며, 사이트 빌드에는 포함하지 않습니다.

## 라이선스

- 문서 웹사이트 코드: MIT License
- 라라벨 문서: MIT License `(Copyright (c) Taylor Otwell)`
