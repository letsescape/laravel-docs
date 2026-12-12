import {documentSource} from './document-input.mjs';
import {titlePrefixes} from './document-resources.mjs';
import {docTopics} from './doc-topics.ts';
import {localizeProductMetadata} from './product-metadata.ts';
import {unified} from 'unified';
import remarkParse from 'remark-parse';

const parser = unified().use(remarkParse);

function plainText(node) {
  if (node.type === 'text' || node.type === 'inlineCode') return node.value;
  if (node.type === 'break') return ' ';
  if (node.type === 'html' || node.type === 'image' || node.type === 'imageReference') return '';
  return (node.children ?? []).map(plainText).join('');
}

const normalizeText = (node) => plainText(node).replace(/\s+/g, ' ').trim();

function documentDescription({source, title, isLicense, tree}) {
  const {framework, locale, version} = source;
  const topic = docTopics.get(title?.toLowerCase())?.[locale];
  if (topic) {
    const [name, summary] = topic;
    const prefix = localizeProductMetadata(titlePrefixes[framework], locale);
    const product = framework === 'php' ? prefix + ' PHP' : prefix;
    return locale === 'ja'
      ? `${product} ${version} の${name}。${summary}。`
      : `${product} ${version} ${name}. ${summary}.`;
  }
  if (isLicense) {
    return locale === 'ja'
      ? 'Laravel の MIT ライセンス。ソフトウェアの利用、複製、変更、配布に関する許諾条件と免責事項。'
      : 'Laravel의 MIT 라이선스입니다. 소프트웨어 사용, 복제, 수정, 배포의 허용 조건과 면책 조항을 안내합니다.';
  }
  return tree.children.filter((node) => node.type === 'paragraph').map(normalizeText)
    .find((text) => text && !/^(?:영향 가능성|영향도|影響の可能性|Likelihood [Oo]f [Ii]mpact)\s*[:：]/.test(text));
}

export function addDocumentSeo({filePath, siteDir, result}) {
  if (!filePath.endsWith('.md')) return result;
  const source = documentSource({siteDir, filePath});
  if (!source) return result;

  const {frontMatter, content} = result;
  if (frontMatter.title != null && frontMatter.description != null) return result;
  const isLicense = source.id === 'license';
  const tree = parser.parse(content);
  const heading = tree.children.find((node) => node.type === 'heading');
  const title = heading?.depth === 1
    ? normalizeText(heading).replace(/\s*\{#[\w-]+\}\s*$/, '')
    : isLicense ? 'License' : undefined;
  const description = documentDescription({source, title: frontMatter.title ?? title, isLicense, tree});

  return {
    ...result,
    frontMatter: {
      ...frontMatter,
      ...(frontMatter.title == null && title ? {title} : {}),
      ...(frontMatter.description == null && description ? {description} : {}),
    },
  };
}
