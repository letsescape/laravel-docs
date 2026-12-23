# 콘텐츠 동기화·번역

이 사이트의 PHP·Rust·Go 문서와 홈의 기사·행사 목록을 갱신합니다.
원문 수집과 번역을 분리하고, 검증한 후보만 공개 콘텐츠에 반영합니다.

## GitHub Actions 운영

| 워크플로 | 대상 | 예약 시각 (KST) |
| --- | --- | --- |
| [Sync Documents](../.github/workflows/sync-documents.yml) | PHP·Rust·Go 문서 | 매월 홀수일 04:00 |
| [Sync Homepage](../.github/workflows/sync-homepage.yml) | 홈 기사·행사 | 매월 홀수일 03:00 |

예약 실행은 `mode=run`, `allow_api=true`, `publish=true`로 원문을 동기화하고 변경분을 번역합니다.
반영할 후보가 있으면 사이트 검증을 통과한 후 `main`에 반영하고 배포합니다.
월말에는 실행 간격이 정확히 48시간이 아닐 수 있습니다.

수동 실행에서는 대상과 처리 방식을 선택합니다.
기본 모드는 `plan`입니다.
문서 버전을 지정할 때는 해당 버전을 지원하는 대상도 선택합니다.
예를 들어 PHP 13.x는 `target=docs.php`와 `version=13.x`를 함께 지정합니다.

| 모드 | 동작 |
| --- | --- |
| `plan` | 원문 변경을 확인합니다. 번역용 스냅샷은 저장하지 않습니다. |
| `sync` | 원문 스냅샷을 저장합니다. 번역하거나 공개 콘텐츠를 변경하지 않습니다. |
| `translate` | 저장된 스냅샷으로 번역·검증·후보 생성을 수행합니다. |
| `migrate` | 문서 대상에서 기존 원문·번역을 이관할 후보를 생성합니다. |
| `run` | 재개할 수 있는 스냅샷을 사용하거나 최신 원문을 수집한 뒤 번역합니다. |

API 번역에는 `allow_api=true`가 필요합니다.
후보를 반영하려면 `main` 브랜치에서 `translate`, `migrate` 또는 `run`을 선택하고 `publish=true`를 지정합니다.
수동 실행에서 두 옵션의 기본값은 모두 `false`입니다.
`publish=true`이면 사이트 검증을 통과한 후보를 반영하고 배포합니다.

`sync`와 `translate`를 나눠 실행할 때는 같은 대상·버전을 선택합니다.
같은 브랜치·그룹의 최근 유효한 checkpoint를 자동 복원합니다.
특정 실행의 원문을 번역하려면 `checkpoint_run_id`와 `checkpoint_name`을 함께 지정합니다.
checkpoint와 배포 artifact는 7일 보관합니다.

## AI 설정

Actions에서는 API 키를 저장소 Secrets에, 모델을 Variables에 등록합니다.

| 호출 순서 | API 키 Secret | 모델 Variable |
| --- | --- | --- |
| OpenAI | `OPENAI_API_KEY` | `OPENAI_MODEL` |
| Anthropic | `ANTHROPIC_API_KEY` | `ANTHROPIC_MODEL` |
| OpenRouter | `OPENROUTER_API_KEY` | `OPENROUTER_MODEL` |

키가 없는 API는 건너뜁니다. 키가 있는 API의 모델은 반드시 지정합니다.
수동 실행의 `model`은 OpenAI 모델만 덮어씁니다.
OpenRouter 모델은 `제공사/모델ID` 형식이며 추론 강도는 `low`로 실행합니다.

연결·timeout·429·5xx·인증·잔액·모델 오류는 같은 API로 1회 재시도한 뒤 다음 API로 전환합니다.
재시도 대기 시간이 60초를 초과하거나 남은 실행 시간 이상이면 사용 가능한 다음 API로 바로 전환합니다.
다음 API가 없으면 `Retry-After`가 60초를 초과해도 대기 시간을 줄이지 않습니다.
기다린 뒤 재시도할 시간이 남지 않으면 대기 전에 중단합니다.
대기 전에 API 이름, 오류 코드와 대기 시간을 표준 오류에 출력합니다.
콘텐츠 정책 거절과 그 밖의 잘못된 요청은 즉시 중단합니다.
API 자체의 응답 형식이 잘못됐거나 응답이 불완전하면 중단합니다.
번역 결과가 검증에 실패하면 같은 모델에 한 번 보정을 요청합니다.
보호 마커 개수가 다르면 해당 필드와 마커별 원문 개수, 응답 개수를 알려 줍니다.
보정 후에도 검증에 실패하면 해당 조각만 다음 API로 다시 번역합니다.
모든 API에서 실패하면 마지막 오류를 기록하고 해당 대상·버전의 처리를 중단합니다.
검증을 통과한 결과만 캐시에 저장합니다.
로컬 CLI는 같은 모델로 최대 2회 보정한 뒤에도 실패하면 중단합니다.
API 요청과 보정은 provider당 2회 한도를 공유하며, 번역 조각당 최대 6회 호출합니다.
기본적으로 실행 전체와 대상·버전별 호출 횟수, 누적 토큰 수를 제한하지 않습니다.
GitHub Actions는 60분 작업이 끝나기 전에 보고서와 checkpoint를 저장할 수 있도록 동기화·번역에 `--seconds 3000`을 지정합니다.
로컬에서는 `--max-calls`(전체 호출), `--max-unit-calls`(대상·버전별 호출), `--max-tokens`(누적 토큰), `--seconds`(실행 시간)를 지정할 때만 해당 한도를 적용합니다.
`--max-calls 0`을 지정하면 캐시를 재사용하고 새 번역 요청이 필요한 경우 해당 대상을 미완료로 표시합니다.

각 요청 전에 입력의 UTF-8 바이트 수에 여유분 128과 최대 출력 토큰 수를 더해 예약합니다.
API가 입력·출력 토큰 수를 모두 반환하면 번역 검증 결과와 관계없이 예약량을 실제 사용량으로 정산합니다.
사용량을 확인할 수 없는 호출은 예약량을 그대로 집계합니다.
보고서의 `reserved_tokens`는 누적 예약량이며 `budget_tokens`는 정산 후 누적 토큰 수입니다.

## 수동 운영 명령

명령은 저장소 루트에서 실행합니다.
로컬 설정은 루트의 `.env`에서 읽으며, 변수 이름은 [환경변수 예제](../.env.example)를 참조합니다.
실제 키는 `.env.example`에 작성하지 않습니다.

`CONTENT_SYNC_ENV=local`은 기존 Codex 로그인과 `OPENAI_MODEL`로 CLI를 실행합니다.
`production`은 API를 사용하며 `--allow-api`가 필요합니다.
이 값은 실행 방식만 선택하며 개발·운영 키를 분리하지 않습니다.
명시한 환경변수는 `.env`보다 우선합니다.

Docker 번역 이미지에는 Codex CLI와 호스트의 로그인 정보가 없습니다.
`make translate`로 API 번역을 실행하려면 `CONTENT_SYNC_ENV=production`을 설정하고 `ARGS`에 `--allow-api`를 포함합니다.

```bash
make content-run ARGS='plan --group home'
make content-run ARGS='sync --target home.events'
CONTENT_SYNC_ENV=local make content-run ARGS='translate --target home.events --max-calls 12'
CONTENT_SYNC_ENV=production make content-run ARGS='translate --target home.events --allow-api --max-calls 12'
```

`sync`와 `translate`에는 같은 대상·버전·캐시를 사용합니다.
스냅샷이 없거나 손상됐으면 `sync`를 먼저 실행합니다.
`stale_snapshot`이면 공개 상태가 바뀌었거나 기준 정보가 없으므로 원문을 다시 동기화합니다.
후보와 보고서는 기본 `.cache/content-sync/report.json`에 저장하며, 위 명령은 공개 파일을 변경하지 않습니다.

## 실패 확인과 재개

Actions 실행 요약의 **번역 호출 내역**과 checkpoint의 `report.json`에서 오류·요청 ID·재시도·전환 내역을 확인합니다.
로컬 실행은 표준 오류의 `content-sync attempt` 로그와 보고서를 확인합니다.
오류 메시지에 포함된 API 키는 가려서 기록합니다.

반환 코드는 완료 `0`, 단위 실패·미완료 `1`, 설정 오류 `2`입니다.
일부 후보가 성공해도 다른 단위가 실패하면 실행 전체는 실패로 표시합니다.
미완료 번역은 같은 스냅샷과 성공한 번역 캐시로 재개합니다.
배포만 실패했으면 실패한 배포 작업을 다시 실행합니다.
배포 artifact가 만료됐으면 현재 main에서 수동 배포해 다시 검증·빌드합니다.

번역 용어와 문체는 [한국어 지침](prompts/ko.md)과 [일본어 지침](prompts/ja.md)에서 관리합니다.
지침을 바꾸면 이전 응답 캐시를 재사용하지 않지만, 이미 공개한 문서를 자동으로 재번역하지는 않습니다.
