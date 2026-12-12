.PHONY: help dev check claude init speckit translate sync-run sync-test translation-run translation-test content-run content-test site-test site-check preflight

.DEFAULT_GOAL := help

ARGS ?= plan --group docs
TRANSLATION_AI_ENV_KEYS := CONTENT_SYNC_ENV OPENAI_API_KEY OPENAI_MODEL ANTHROPIC_API_KEY ANTHROPIC_MODEL OPENROUTER_API_KEY OPENROUTER_MODEL
TRANSLATION_NETWORK_ENV_KEYS := ALL_PROXY CURL_CA_BUNDLE FTP_PROXY GIT_SSL_CAINFO GIT_SSL_CAPATH HTTPS_PROXY HTTP_PROXY NO_PROXY REQUESTS_CA_BUNDLE SSL_CERT_DIR SSL_CERT_FILE all_proxy ftp_proxy http_proxy https_proxy no_proxy
TRANSLATION_FORWARD_ENV = $(foreach key,$(1),$(if $(filter undefined,$(origin $(key))),,-e $(key)))
TRANSLATION_ENV_FILE := .env

help: ## 사용 가능한 명령어 목록 출력
	@awk 'BEGIN {FS = ":.*##"; printf "\n사용법:\n  make \033[36m<target>\033[0m\n\n명령어:\n"} /^[a-zA-Z_-]+:.*?##/ { printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2 } /^##@/ { printf "\n\033[1m%s\033[0m\n", substr($$0, 5) } ' $(MAKEFILE_LIST)

dev: ## 전체 설정 (init + claude + speckit)
	@$(MAKE) init
	@$(MAKE) claude
	@$(MAKE) speckit

check: content-test site-test ## 빠른 단위 검사 실행

content-run: ## 콘텐츠 CLI 실행 (ARGS='plan --group docs')
	@uv run $(if $(wildcard $(TRANSLATION_ENV_FILE)),--env-file $(TRANSLATION_ENV_FILE)) --project content-sync --locked python content-sync/main.py $(ARGS)

content-test: sync-test translation-test ## 동기화·번역 전체 단위 테스트 (외부 API 호출 없음)

sync-test: ## 원문 수집·실행 관리 단위 테스트
	@cd content-sync && PYTHONPATH=. uv run --locked python -m unittest discover -s ../tests/sync

translation-test: ## 번역·provider·검증 단위 테스트
	@cd content-sync && PYTHONPATH=. uv run --locked python -m unittest discover -s ../tests/translation

translate: ARGS = translate --group docs
translate: ## Docker에서 저장된 원문 번역 (ARGS로 대상·모델 지정)
	@docker compose build translate
	@docker compose run --rm --no-deps \
			--user "$$(id -u):$$(id -g)" \
			-e HOME=/tmp \
			-e UV_CACHE_DIR=/tmp/content-sync-uv-cache \
			-e UV_PROJECT_ENVIRONMENT=/tmp/content-sync-venv \
			$(call TRANSLATION_FORWARD_ENV,$(TRANSLATION_AI_ENV_KEYS)) \
			$(call TRANSLATION_FORWARD_ENV,$(TRANSLATION_NETWORK_ENV_KEYS)) \
			translate $(ARGS)

sync-run: ARGS = sync --group docs
sync-run: content-run ## 로컬 원문 동기화 (기본: 문서 전체)

translation-run: ARGS = translate --group docs
translation-run: content-run ## 로컬 저장 원문 번역 (ARGS로 모델 지정)

site-test: ## Markdown 링크와 보안 경계 단위 테스트
	@npm run test:site-layout
	@npm run test:markdown-links
	@npm run test:security

site-check: site-test ## 배포와 같은 사이트 검증
	@npm run typecheck -- --pretty false
	@npm run build
	@PLAYWRIGHT_SKIP_WEBSERVER=1 npm run test:e2e -- tests/e2e/build.spec.ts --reporter=line
	@npm run validate-anchors

preflight: content-test site-check ## 동기화 단위 테스트와 사이트 검증

claude: ## Claude Code 환경 설정
	@echo "[claude] downloading AGENTS.md..."
	@tmp_claude=$$(mktemp); \
	claude_url="https://raw.githubusercontent.com/forrestchang/andrej-karpathy-skills/main/CLAUDE.md"; \
	if ! curl -fsSL "$$claude_url" -o "$$tmp_claude"; then \
		rm -f "$$tmp_claude"; \
		echo "[claude] AGENTS.md download failed"; \
		exit 1; \
	fi; \
	if [ -f AGENTS.md ] && grep -qF "Behavioral guidelines to reduce common LLM coding mistakes" AGENTS.md; then \
		echo "[claude] AGENTS.md already up to date"; \
	elif [ -f AGENTS.md ]; then \
		printf '\n' >> AGENTS.md; \
		cat "$$tmp_claude" >> AGENTS.md; \
	else \
		mv "$$tmp_claude" AGENTS.md; \
	fi; \
	rm -f "$$tmp_claude"

init: ## 프로젝트 환경 설정
	@if [ ! -f .env ]; then \
		echo "[init] .env not found"; \
		exit 1; \
	fi
	@if ! command -v docker >/dev/null 2>&1; then \
		echo "[init] docker not found"; \
		exit 1; \
	fi
	@if ! docker compose version >/dev/null 2>&1; then \
		echo "[init] docker compose not found"; \
		exit 1; \
	fi
	@if ! docker info >/dev/null 2>&1; then \
		echo "[init] docker is not running"; \
		exit 1; \
	fi
	@if [ -f docker-compose.yml ]; then \
		echo "[init] starting docker containers..."; \
		docker compose up -d build; \
	fi
	@echo "[init] installing npm packages..."
	@docker run --rm -v "$$(pwd):/app" -w /app node:24-alpine sh -c "apk add --no-cache git && npm install"

speckit: ## speckit 설치 (AGENT=claude, 예: make speckit AGENT=copilot)
	@if ! command -v specify >/dev/null 2>&1; then \
		echo "[speckit] specify not found"; \
		echo "[speckit] run: uv tool install specify-cli --from git+https://github.com/github/spec-kit.git"; \
		exit 1; \
	fi
	@yes | specify init --here --ai "$(or $(AGENT),claude)" --script sh
