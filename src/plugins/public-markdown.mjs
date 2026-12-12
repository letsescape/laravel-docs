import path from 'node:path';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {unified} from 'unified';
import remarkParse from 'remark-parse';
import {toString} from 'mdast-util-to-string';
import {visit} from 'unist-util-visit';
import {parseDocumentFrontMatter} from '../utils/document-front-matter.mjs';
import {documentResources} from '../utils/document-resources.mjs';
import {replaceDocumentVersion, resolveDocumentLink} from '../utils/document-link-policy.mjs';
import {unavailableLinkNotice} from '../utils/stale-links.mjs';
import {upstreamDocLink} from '../utils/upstream-doc-link.mjs';
import {assertPathAllowed} from '../remark/validate-local-assets.mjs';

const parser = unified().use(remarkParse);

// Edit source ranges so fenced and indented code, list formatting and raw HTML anchors stay intact.
export function publicMarkdown(content, {framework, version, latestPhp, baseUrl, locale = 'ko', linkToDocument, imageUrl, siteDir, pageUrl}) {
  const changes = [];
  const tree = parser.parse(content);
  const listParagraphs = new Set();
  const definitions = new Map();
  const imageReferences = new Set();
  visit(tree, ['paragraph', 'definition', 'imageReference'], (node, _index, parent) => {
    if (node.type === 'paragraph' && parent?.type === 'listItem') listParagraphs.add(node);
    if (node.type === 'definition' && !definitions.has(node.identifier)) definitions.set(node.identifier, node);
    if (node.type === 'imageReference') imageReferences.add(node.identifier);
  });
  visit(tree, (node, _index, parent) => {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) return;
    const raw = content.slice(start, end);
    if (node.type === 'html' && raw.includes('<!--')) {
      let value = raw;
      let previous;
      do {
        previous = value;
        value = value.replace(/<!--[\s\S]*?-->/g, '');
      } while (value !== previous);
      changes.push({start, end, value});
      return;
    }
    if (node.type === 'text' && raw.includes('{{version}}')) {
      changes.push({start, end, value: replaceDocumentVersion(raw, version)});
      return;
    }
    if (!['link', 'linkReference', 'image', 'definition'].includes(node.type)) return;

    if (node.type === 'definition' && definitions.get(node.identifier) !== node) return;
    const target = node.type === 'linkReference' ? definitions.get(node.identifier)?.url : node.url;
    if (!target) return;
    const isImage = node.type === 'image' || (node.type === 'definition' && imageReferences.has(node.identifier));
    const resolution = resolveDocumentLink(target, {framework, version, latestPhpVersion: latestPhp, siteDir});
    if (resolution.target === null) {
      if (isImage) return;
      if (node.type === 'definition') {
        if (resolution.retireMode !== 'standalone-list-label') changes.push({start, end, value: ''});
        return;
      }
      if (resolution.retireMode === 'standalone-list-label' &&
          (parent?.type !== 'paragraph' || parent.children.length !== 1 || !listParagraphs.has(parent))) return;
      const label = content.slice(start + 1, node.children.at(-1)?.position?.end.offset ?? start + 1);
      const code = node.children.length === 1 && node.children[0].type === 'inlineCode';
      const value = resolution.retireMode === 'bare-inline-code' && !code ? `\`${toString(node)}\``
        : label + (resolution.retireMode === 'unavailable-link' ? unavailableLinkNotice(locale) : '');
      changes.push({start, end, value});
      return;
    }
    if (node.type === 'linkReference') return;
    let url = resolution.target;
    if (/^\/(?:php|go|rust)\/docs(?:[/?#]|$)/.test(url) || (url !== node.url && url.startsWith('/'))) url = baseUrl + url.slice(1);
    else if (/^[^:/?#][^:?#]*\.md(?:[?#]|$)/i.test(url)) url = linkToDocument(url);
    else if (isImage) {
      const filename = url.split(/[?#]/, 1)[0];
      url = imageUrl(filename) + url.slice(filename.length);
    }
    const pageFragment = pageUrl && !isImage && url.startsWith('#');
    if (url === node.url && !pageFragment) return;
    if (node.type === 'link' && raw.startsWith('<')) {
      changes.push({start, end, value: `[${raw.slice(1, -1)}](<${url}>)`});
      return;
    }

    // Markdown destinations follow the label, and may be wrapped in angle brackets.
    const labelEnd = node.children?.at(-1)?.position?.end.offset ?? start;
    const prefix = raw.slice(labelEnd - start).match(node.type === 'definition' ? /^\s*\[[^\n]*?\]:\s*<?/ : /\]\(\s*<?/);
    if (!prefix) return;
    const index = labelEnd + prefix.index + prefix[0].length;
    if (pageFragment && url === node.url) {
      changes.push({start: index, end: index, value: '', bundleValue: pageUrl});
    } else if (content.startsWith(node.url, index)) {
      changes.push({start: index, end: index + node.url.length, value: url, bundleValue: pageFragment ? pageUrl + url : url});
    } else {
      // Keep the raw query when Markdown decoded entities such as &amp; in the URL.
      const pathname = node.url.split(/[?#]/, 1)[0];
      const suffix = node.url.slice(pathname.length);
      if (pathname && suffix && url.endsWith(suffix) && content.startsWith(pathname, index)) {
        changes.push({start: index, end: index + pathname.length, value: url.slice(0, -suffix.length)});
      }
    }
  });
  changes.sort((a, b) => a.start - b.start);
  function render(bundle) {
    let next = 0;
    const output = [];
    for (const change of changes) {
      if (change.start < next) continue;
      output.push(content.slice(next, change.start), bundle ? change.bundleValue ?? change.value : change.value);
      next = change.end;
    }
    output.push(content.slice(next));
    return output.join('').replace(/^(?:[ \t]*\r?\n)+/, '');
  }
  return {text: render(false), bundleText: pageUrl ? render(true) : undefined};
}

const versionRank = ({isLast, banner}) => (isLast ? 0 : banner === 'unreleased' ? 2 : 1);
export const llmVersionOrder = (versions) => [...versions].sort((a, b) => versionRank(a) - versionRank(b));

export function llmFiles({locale, bundleUrl, groups}) {
  const japanese = locale === 'ja';
  const title = japanese ? 'Laravel 日本語ドキュメント' : 'Laravel 한국어 문서';
  const summary = japanese ? 'フレームワークとバージョン別に整理した非公式の日本語訳です。'
    : '프레임워크와 버전별로 정리한 비공식 한국어 번역입니다.';
  const bundleTitle = japanese ? '各フレームワークの現行版の全文' : '프레임워크별 현재 버전 전문';
  const index = [`# ${title}`, `> ${summary}`, `- [${bundleTitle}](${bundleUrl})`];
  const full = [`# ${title} — ${bundleTitle}`, `> ${summary}`];

  for (const {name, isLast, documents} of groups) {
    const links = [];
    for (const {title: documentTitle, url, text} of documents) {
      const label = documentTitle.replace(/[[\]\\]/g, String.raw`\$&`).replace(/\s+/g, ' ');
      const link = `[${label}](${url})`;
      links.push(`- ${link}`);
      if (isLast) full.push(`## ${name} — ${link}\n\n${text}`);
    }
    index.push(`## ${name}\n\n${links.join('\n')}`);
  }
  return {'llms.txt': index.join('\n\n') + '\n', 'llms-full.txt': full.join('\n\n') + '\n'};
}

export default function publicMarkdownPlugin({siteDir, baseUrl, siteConfig, i18n}) {
  let collections = {};
  return {
    name: 'public-markdown',
    allContentLoaded({allContent}) {
      collections = allContent['docusaurus-plugin-content-docs'] ?? {};
    },
    configureWebpack(_config, isServer) {
      const cache = _config.cache?.type === 'filesystem'
        ? {cache: {version: `${_config.cache.version ?? ''}:${createHash('sha256')
          .update(readFileSync(path.join(siteDir, 'content-sync/stale-links.json'))).digest('hex')}`}}
        : {};
      if (isServer) return cache;
      return {...cache, plugins: [{
        apply(compiler) {
          compiler.hooks.thisCompilation.tap('public-markdown', (compilation) => {
            const {RawSource} = compiler.webpack.sources;
            compilation.hooks.processAssets.tapPromise('public-markdown', async () => {
              const versions = collections.default?.loadedVersions ?? [];
              const latestPhp = versions.find((v) => v.isLast)?.versionName;
              const groups = [];
              for (const [pluginId, {loadedVersions}] of Object.entries(collections)) {
                const product = {default: 'Laravel PHP', go: 'Laravel Go', rust: 'Laravel Rust'}[pluginId];
                for (const {versionName, isLast, docs, contentPath, contentPathLocalized} of llmVersionOrder(loadedVersions)) {
                  const documents = [];
                  groups.push({name: `${product} ${versionName}`, isLast, documents});
                  const sourceFiles = new Map(docs.map((doc) => [
                    path.resolve(siteDir, doc.source.replace(/^@site\//, '')), doc.permalink,
                  ]));
                  for (const doc of docs) {
                    const filePath = path.resolve(siteDir, doc.source.replace(/^@site\//, ''));
                    compilation.fileDependencies.add(filePath);
                    const {framework, markdown} = documentResources(pluginId, versionName, doc.id, baseUrl);
                    const {content} = await parseDocumentFrontMatter({filePath, fileContent: await readFile(filePath, 'utf8')});
                    const imageFiles = new Map();
                    const {text, bundleText} = publicMarkdown(content, {
                      framework, version: versionName, latestPhp, baseUrl, siteDir, locale: i18n.currentLocale,
                      pageUrl: isLast ? new URL(doc.permalink.replace(/\/?$/, '/'), siteConfig.url).href : undefined,
                      linkToDocument(url) {
                        const [, filename, suffix] = /^([^?#]+)(.*)$/.exec(url);
                        const target = sourceFiles.get(path.resolve(path.dirname(filePath), filename));
                        return target ? target + suffix : upstreamDocLink({siteDir, filePath, url}) ?? url;
                      },
                      imageUrl(url) {
                        // New framework docs keep their raster illustrations next to Markdown.
                        if (!/^(?:\.\/)?images\/[\w.-]+\.(?:webp|png|jpe?g|gif|avif)$/i.test(url)) return url;
                        const destination = path.posix.join(path.posix.dirname(markdown), url);
                        imageFiles.set(destination.slice(baseUrl.length), path.resolve(path.dirname(filePath), url));
                        return destination;
                      },
                    });
                    for (const [filename, asset] of imageFiles) {
                      await assertPathAllowed({candidate: asset, allowedRoots: [contentPath, contentPathLocalized].filter(Boolean), url: filename, filePath});
                      compilation.fileDependencies.add(asset);
                      compilation.emitAsset(filename, new RawSource(await readFile(asset)));
                    }
                    compilation.emitAsset(markdown.slice(baseUrl.length), new RawSource(text));
                    documents.push({title: doc.title, url: new URL(markdown, siteConfig.url).href, text: bundleText});
                  }
                }
              }
              const files = llmFiles({locale: i18n.currentLocale, bundleUrl: new URL(baseUrl + 'llms-full.txt', siteConfig.url).href, groups});
              for (const [filename, content] of Object.entries(files)) {
                compilation.emitAsset(filename, new RawSource(content));
              }
            });
          });
        },
      }]};
    },
  };
}
