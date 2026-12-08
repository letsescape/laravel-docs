# 사이트 빌드용 Node Docker (Docusaurus build/serve)
FROM node:24-alpine

RUN apk add --no-cache git python3 uv

WORKDIR /app
ENV NODE_OPTIONS=--max-old-space-size=4096
ENV DOCUSAURUS_SITEMAP_LASTMOD=0

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY docusaurus.config.ts tsconfig.json ./
COPY src ./src
COPY static ./static
COPY content-sync/stale-links.json ./content-sync/stale-links.json
COPY content-sync/tools/anchors.py ./content-sync/tools/anchors.py
COPY content/translations ./content/translations
COPY content/sources/docs ./content/sources/docs
COPY content/sidebars ./content/sidebars
COPY content/versions ./content/versions

CMD ["npm", "run", "build"]
