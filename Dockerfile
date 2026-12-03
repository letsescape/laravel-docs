# 사이트 빌드용 Node Docker (Docusaurus build/serve)
FROM node:24-alpine

RUN apk add --no-cache git python3 uv

WORKDIR /app
ENV NODE_OPTIONS=--max-old-space-size=4096
ENV DOCUSAURUS_SITEMAP_LASTMOD=0

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY docusaurus.config.ts sidebars.ts tsconfig.json versions.json ./
COPY docs ./docs
COPY i18n ./i18n
COPY src ./src
COPY static ./static
COPY translation-sync/stale-links.json ./translation-sync/stale-links.json
COPY translation-sync/sync/verification/anchors.py ./translation-sync/sync/verification/anchors.py
COPY versioned_docs ./versioned_docs
COPY versioned_sidebars ./versioned_sidebars
RUN --mount=type=bind,target=/source \
    for path in /source/rust_version* /source/go_version*; do \
        if [ -e "$path" ]; then cp -R "$path" ./; fi; \
    done

CMD ["npm", "run", "build"]
