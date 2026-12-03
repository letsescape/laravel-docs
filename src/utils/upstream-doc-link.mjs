import {existsSync} from 'node:fs';
import path from 'node:path';
import {documentSource} from './document-input.mjs';

// 일부 문서만 번역한 상태에서, 원문 캐시에 존재하는 상대 링크를 해당 버전의 공식 문서로 보낸다.
export function upstreamDocLink({siteDir, filePath, url}) {
  if (!filePath.endsWith('.md')) return undefined;
  const source = documentSource({siteDir, filePath});
  const target = /^((?:\.\/)?[a-z0-9-]+(?:\/[a-z0-9-]+)*)\.md([?#].*)?$/.exec(url);
  if (!source || source.framework === 'php' || !target) return undefined;
  const {framework, version, id} = source;
  const slug = path.posix.join(path.posix.dirname(id), target[1]);
  const original = path.join(siteDir, 'i18n', 'en', `docusaurus-plugin-content-docs-${framework}`, `version-${version}`, slug + '.md');
  if (!existsSync(original)) return undefined;
  return `https://laravel.com/${framework}/docs/${version}/${slug}${target[2] ?? ''}`;
}
