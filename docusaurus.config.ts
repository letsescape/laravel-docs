import {existsSync, readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {docsPrismTheme} from './src/utils/docs-prism-theme';
import type {Config, PluginConfig} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';
import autoLanguagePlugin from './src/remark/auto-language-plugin';
import replacePlaceholdersPlugin, {resolveReferencesPlugin} from './src/remark/replace-placeholders';
import anchorMappingPlugin from './src/remark/anchor-mapping';
import documentTocPlugin, {documentTocExportPlugin} from './src/remark/document-toc';
import githubAdmonitionPlugin from './src/remark/github-admonition';
import styleJsxCleanupPlugin from './src/remark/style-jsx-cleanup';
import methodClassPlugin from './src/remark/method-class';
import stripPandocAttrsPlugin from './src/remark/strip-pandoc-attrs';
import validateLocalAssetsPlugin, {
  assertFrontMatterImageAllowed,
  isPathInside,
} from './src/remark/validate-local-assets.mjs';
import safeHtmlPlugin from './src/rehype/safe-html.mjs';
import {upstreamDocLink} from './src/utils/upstream-doc-link.mjs';
import {normalizeDocumentInput} from './src/utils/document-input.mjs';
import {addDocumentSeo} from './src/utils/document-seo.mjs';
import {parseDocumentFrontMatter} from './src/utils/document-front-matter.mjs';
import {groupSitemapItems, sitemapFilename, sitemapGroups} from './src/plugins/sitemap-index.mjs';
import versions from './content/versions/php.json';
import {sourceVcs} from './src/site/source-path.mjs';
import {announcement} from './src/theme/AnnouncementBar/config';
import {DISMISSAL_ATTRIBUTE, DISMISSAL_STORAGE_KEY} from './src/theme/AnnouncementBar/constants';

// This runs in Node.js.
// Do not use client-side code here (browser APIs, JSX, etc.).

const DEFAULT_LOCALE = 'ko';
const LOCALES = ['ko', 'ja'];
const SITE_DIR = path.dirname(fileURLToPath(import.meta.url));
const STATIC_DIRS = [path.join(SITE_DIR, 'static')];
const latestPhpVersion = versions.find((v) => v !== 'master') ?? versions[0];
const frameworkVersions: Record<string, string[]> = {php: versions};
for (const framework of ['rust', 'go']) {
  const versionsFile = path.join(SITE_DIR, `${framework}_versions.json`);
  if (!existsSync(versionsFile)) continue;
  const configured: string[] = JSON.parse(readFileSync(versionsFile, 'utf8'));
  const available = configured.filter((version) => existsSync(path.join(
    SITE_DIR, `${framework}_versioned_docs`, `version-${version}`, 'installation.md',
  )));
  const latest = configured.find((version) => version !== 'main');
  if (latest && available.includes(latest)) {
    frameworkVersions[framework] = available;
  }
}
const FRAMEWORKS = ['php', 'rust', 'go'];
const MARKDOWN_SOURCE_ROOTS = FRAMEWORKS.flatMap((framework) => {
  const prefix = framework === 'php' ? '' : `${framework}_`;
  const suffix = framework === 'php' ? '' : `-${framework}`;
  return [
    path.join(SITE_DIR, `${prefix}versioned_docs`),
    ...LOCALES.map((locale) => path.join(SITE_DIR, 'i18n', locale, `docusaurus-plugin-content-docs${suffix}`)),
  ];
});
const MARKDOWN_ASSET_ROOTS = [...MARKDOWN_SOURCE_ROOTS, ...STATIC_DIRS];
const SITEMAP_LASTMOD = process.env.DOCUSAURUS_SITEMAP_LASTMOD === '0' ? null : 'date';

const config: Config = {
  future: {experimental_vcs: sourceVcs(SITE_DIR)},
  title: 'Laravel',
  customFields: {buildDate: new Date().toISOString().slice(0, 10)},
  tagline: '라라벨',
  favicon: 'img/favicon.png',

  // Set the production URL of your site here.
  url: 'https://laravel.chanhyung.kim',
  // Set the /<baseUrl>/ pathname under which your site is served.
  // For GitHub Pages deployment, it is often '/<projectName>/'.
  baseUrl: '/',
  trailingSlash: true,
  headTags: [
    ...(announcement.enabled ? [{
      tagName: 'script',
      attributes: {},
      innerHTML: `
(function () {
  try {
    if (localStorage.getItem(${JSON.stringify(DISMISSAL_STORAGE_KEY)}) === 'true') {
      document.documentElement.setAttribute(${JSON.stringify(DISMISSAL_ATTRIBUTE)}, 'true');
    }
  } catch (error) {}
})();
`,
    }] : []),
  ],

  // GitHub Pages deployment config.
  // If you are not using GitHub Pages, you do not need these.
  organizationName: 'letsescape', // Usually your GitHub org/user name.
  projectName: 'laravel-docs', // Usually your repo name.

  onBrokenLinks: 'warn',
  // 실제 브라우저 앵커 동작은 별도 검증 스크립트와 E2E에서 확인
  onBrokenAnchors: 'ignore',

  // Docusaurus 확장 문법({#id}, admonitions 등)과 CommonMark 자동 감지를 위해 detect 유지
  // Blade/Livewire 특수문자는 Prism 코드 블록 내에서 토큰화되므로 실제 렌더링에 영향 없음
  markdown: {
    format: 'detect',
    parseFrontMatter: async ({filePath, fileContent, defaultParseFrontMatter}) => {
      const result = MARKDOWN_SOURCE_ROOTS.some((root) => isPathInside(root, filePath))
        ? await parseDocumentFrontMatter({filePath, fileContent, defaultParseFrontMatter})
        : await defaultParseFrontMatter({filePath, fileContent});
      await assertFrontMatterImageAllowed({
        filePath,
        image: result.frontMatter.image,
        sourceRoots: MARKDOWN_SOURCE_ROOTS,
        allowedRoots: MARKDOWN_ASSET_ROOTS,
      });
      const normalized = normalizeDocumentInput({filePath, siteDir: SITE_DIR, result});
      return addDocumentSeo({filePath, siteDir: SITE_DIR, result: normalized});
    },
    hooks: {
      onBrokenMarkdownLinks: ({sourceFilePath, url}) => {
        const upstream = upstreamDocLink({siteDir: SITE_DIR, filePath: path.resolve(sourceFilePath), url});
        if (upstream) return upstream;
        console.warn(`Unresolved Markdown link in ${sourceFilePath}: ${url}`);
        return undefined;
      },
    },
    mdx1Compat: {
      // 영어 원문 병기 주석(<!-- ... -->)은 빌드 산출물에 노출하지 않는 소스 전용 메타데이터
      // `comments: true`이면 remark 단계에서 주석 제거
      // 주석 본문의 `*/`(예: addSelect(DB::raw(/* ... */)))로 인한 MDX(JSX {/* */}) 파싱 오류 방지
      // verify.py는 원시 소스를 읽으므로 병기 검증에는 영향 없음
      comments: true,
      admonitions: false,
      headingIds: false,
    },
  },

  // Even without internationalization, you can use this field to set useful metadata such as the HTML language.
  // For example, if your site is Chinese, you may want to replace "en" with "zh-Hans".
  i18n: {
    defaultLocale: DEFAULT_LOCALE,
    locales: LOCALES,
    localeConfigs: {
      en: {
        htmlLang: 'en',
        label: 'English',
      },
      ko: {
        htmlLang: 'ko',
        label: '한국어',
      },
      ja: {
        htmlLang: 'ja',
        label: '日本語',
      },
    },
  },

  // 테마 설정
  themes: [],

  plugins: [
    ['./src/plugins/latest-doc-redirects.mjs', {frameworkVersions}],
    './src/plugins/public-markdown.mjs',
    ['./src/plugins/sitemap-index.mjs', {frameworkVersions}],
    ...sitemapGroups(frameworkVersions).map((group): PluginConfig => ['@docusaurus/plugin-sitemap', {
      id: `sitemap-${group.replaceAll('.', '_')}`,
      filename: sitemapFilename(group),
      lastmod: SITEMAP_LASTMOD,
      changefreq: null,
      priority: null,
      ignorePatterns: ['/q/', '/**/q/'],
      createSitemapItems: groupSitemapItems(group, frameworkVersions),
    }]),
    ...Object.entries(frameworkVersions).map(([framework, availableVersions]): PluginConfig => {
      const prefix = framework === 'php' ? '' : `${framework}_`;
      const latest = availableVersions.find((v) => v !== 'master' && v !== 'main') ?? availableVersions[0];
      return ['@docusaurus/plugin-content-docs', {
        id: framework === 'php' ? 'default' : framework,
        path: `${prefix}versioned_docs/version-${latest}`,
        routeBasePath: `${framework}/docs`,
        sidebarPath: `./${prefix}versioned_sidebars/version-${latest}-sidebars.json`,
        includeCurrentVersion: false,
        onlyIncludeVersions: availableVersions,
        lastVersion: latest,
        versions: Object.fromEntries(availableVersions.map((v) => [
          v, {label: v, path: v === latest ? '' : v, ...(v === 'main' && {banner: 'unreleased'})},
        ])),
        // 기타 설정
        editUrl: ({version, locale, docPath}: {version: string; locale: string; docPath: string}) =>
          `https://github.com/letsescape/laravel-docs/tree/main/content/translations/docs/${framework}/${version}/${locale}/${docPath}`,
        beforeDefaultRemarkPlugins: [
          resolveReferencesPlugin,
          [
            validateLocalAssetsPlugin,
            {
              siteDir: SITE_DIR,
              staticDirs: STATIC_DIRS,
              allowedRoots: MARKDOWN_ASSET_ROOTS,
            },
          ],
          anchorMappingPlugin,
          stripPandocAttrsPlugin,
          documentTocPlugin,
        ],
        remarkPlugins: [
          styleJsxCleanupPlugin,
          githubAdmonitionPlugin,
          methodClassPlugin,
          [replacePlaceholdersPlugin, {siteDir: SITE_DIR, latestPhpVersion}],
          documentTocExportPlugin,
          [autoLanguagePlugin, {framework}],
        ],
        rehypePlugins: [safeHtmlPlugin],
        // origin/ 하위는 Laravel 원본 보관용
        // `{{version}}` 등의 서버 측 템플릿이 남아 있어 문서로 렌더링하면 링크가 깨지므로 사이트에서 제외
        // documentation.md는 사이드바 시드이므로 문서 페이지에서 제외
        exclude: [
          '**/origin/**',
          '**/documentation.md',
          '**/readme.md',
          // Docusaurus 기본 exclude 유지
          '**/_*.{js,jsx,ts,tsx,md,mdx}',
          '**/_*/**',
          '**/*.test.{js,jsx,ts,tsx}',
          '**/__tests__/**',
        ],
      }];
    }),
  ],

  presets: [
    [
      'classic',
      {
        docs: false, // 플러그인으로 대체
        blog: false,
        sitemap: false, // 그룹별 플러그인과 sitemap-index로 대체
        gtag: {
          trackingID: 'G-P3YFWCWEBP',
          anonymizeIP: true,
        },
        googleTagManager: {
          containerId: 'GTM-MDN4L5LV',
        },
        theme: {
          customCss: ['./src/css/custom.css', './src/css/docs-blocks.css'],
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    docs: {sidebar: {autoCollapseCategories: true}},
    // 페이지에 개별 공유 이미지가 없으면 프레임워크 공통 이미지를 사용한다.
    image: 'img/laravel-home.png',

    // 다크 모드 설정
    colorMode: {
      defaultMode: 'dark',     // 기본 모드는 다크 모드
      disableSwitch: false,    // 테마 전환 스위치 활성화
      respectPrefersColorScheme: true,  // 사용자 시스템 설정 반영
    },

    // SEO 메타데이터(언어 중립 항목만 사용하고 로케일별 메타데이터는 src/theme/Root.tsx에서 처리)
    // og:image와 twitter:image의 기본값은 themeConfig.image이며 페이지별 Head에서 재정의
    metadata: [
      {property: 'og:type', content: 'website'},
      {name: 'twitter:card', content: 'summary_large_image'},
    ],

    // Algolia DocSearch 설정
    algolia: {
      // Algolia provides this application ID.
      appId: 'I09J6O9PPB',
      // The public API key is safe to commit.
      apiKey: '9490c4a274419bf3d76145ab91c89b14',
      indexName: 'laravel-chanhyung',
      // 로케일 및 버전별 검색 필터링
      contextualSearch: true,
      // 검색 결과 페이지 경로 설정
      searchPagePath: 'q',
      // 사용자 검색 분석 기능 활성화
      insights: true,
    },

    navbar: {
      logo: {
        alt: 'Laravel Logo',
        src: 'img/title_large.svg',
        srcDark: 'img/title_large.svg',
        width: 83,
        height: 20,
        className: 'navbar-logo',
      },
      items: [
        {
          to: '/php/docs/installation/',
          position: 'left',
          label: 'Docs',
        },
        {
          type: 'docsVersionDropdown',
          position: 'right',
          className: 'navbar-version-dropdown',
          dropdownItemsAfter: [],
          dropdownActiveClassDisabled: true,
        },
        {
          type: 'localeDropdown',
          position: 'right',
          className: 'navbar-locale-dropdown',
        },

      ],
    },
    footer: {
      style: 'dark',
      logo: {
        alt: 'Laravel Logo',
        src: 'img/title_large.svg',
        href: '/',
        className: 'footer-logo',
      },
      links: [
        {
          title: 'Docs',
          items: [
            {
              label: 'Getting Started',
              to: '/php/docs/installation/',
            },
            {
              label: 'Architecture Concepts',
              to: '/php/docs/container/',
            },
          ],
        },
        {
          title: 'Community',
          items: [
            {
              label: 'Laravel Korea',
              href: 'https://laravel.kr',
            },
          ],
        },
      ],
      copyright: `Copyright © 2025 kimchanhyung98. Built with Docusaurus.`,
    },
    prism: {
      theme: docsPrismTheme(false),
      darkTheme: docsPrismTheme(true),
      additionalLanguages: [
        'php',
        'rust',
        'go',
        'bash',
        'ini',
        'nginx',
        'docker',
        'apacheconf',
        'json',
        'yaml',
        'sql',
        'markup',
      ],
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
