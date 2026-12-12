import type {Definition, Emphasis, InlineCode, Link, Paragraph, Root, Strong, Text} from 'mdast';
import type {Transformer} from 'unified';
import type {VFile} from 'vfile';
import {visit} from 'unist-util-visit';

import {documentSource} from '../utils/document-input.mjs';
import {replaceDocumentVersion, resolveDocumentLink} from '../utils/document-link-policy.mjs';
import {unavailableLinkNotice} from '../utils/stale-links.mjs';

// 로컬 파일 검증과 Docusaurus의 링크·이미지 처리 전에 참조형 문법을 인라인 노드로 변환한다.
export function resolveReferencesPlugin(): Transformer<Root> {
  return (tree) => {
    const definitions = new Map<string, Definition>();
    visit(tree, 'definition', node => {
      if (!definitions.has(node.identifier)) definitions.set(node.identifier, node);
    });
    if (!definitions.size) return;
    visit(tree, (node, index, parent) => {
      if (node.type !== 'linkReference' && node.type !== 'imageReference') return;
      const definition = definitions.get(node.identifier);
      if (!definition || index === undefined || !parent) return;
      const target = {url: definition.url, title: definition.title, position: node.position};
      parent.children[index] = node.type === 'linkReference'
        ? {type: 'link', ...target, children: node.children}
        : {type: 'image', ...target, alt: node.alt};
    });
  };
}

/**
 * 폐기할 링크의 표시 텍스트 추출
 *
 * - 일반 텍스트, 인라인 코드, 강조와 굵은 글씨 지원
 * - 이미지 등 다른 자식 노드가 있으면 안전한 변환을 위해 `null` 반환
 */
function linkLabel(node: Link | Emphasis | Strong): string | null {
  let label = '';
  for (const child of node.children) {
    if (child.type === 'emphasis' || child.type === 'strong') {
      const nested = linkLabel(child);
      if (nested === null) return null;
      label += nested;
      continue;
    }
    if (child.type !== 'text' && child.type !== 'inlineCode') return null;
    label += child.value;
  }
  return label;
}

/**
 * Laravel 공식 문서의 서버 측 템플릿과 관례적 링크 패턴을 Docusaurus 라우팅에 맞게 자동 치환하는 remark 플러그인
 *
 * 치환 규칙:
 * 1. `{{version}}` → 현재 파일이 속한 버전(예: `11.x`)
 * 2. PHP 문서 링크를 버전별 대표 경로로 변환
 * 3. 버전별 폐기 링크 → 레지스트리에 지정된 대체 링크, 일반 목차 텍스트 또는 링크 없는 인라인 코드
 *
 * - 코드 블록과 인라인 코드의 내용은 플레이스홀더 치환 대상에서 제외
 * - 사용자가 Laravel 코드 예제를 그대로 복사할 수 있도록 원형 보존
 */
export default function replacePlaceholdersPlugin({siteDir, latestPhpVersion}: {
  siteDir: string;
  latestPhpVersion: string;
}): Transformer<Root> {
  return (tree, file: VFile) => {
    if (!file.path) return;
    const source = documentSource({siteDir, filePath: file.path});
    if (!source) return;
    const {framework, version, locale} = source;

    visit(tree, 'text', (node: Text) => {
      node.value = replaceDocumentVersion(node.value, version);
    });

    const listParagraphs = new Set<Paragraph>();
    visit(tree, 'paragraph', (node, _index, parent) => {
      let inHtmlAnchor = false;
      node.children = node.children.flatMap((child) => {
        if (child.type === 'html') {
          if (/^<a(?:\s|>)/i.test(child.value)) {
            inHtmlAnchor = !/<\/a\s*>$/i.test(child.value);
          } else if (/^<\/a\s*>$/i.test(child.value)) {
            inHtmlAnchor = false;
          }
        }
        return inHtmlAnchor && child.type === 'link' ? child.children : [child];
      });
      if (parent?.type === 'listItem') listParagraphs.add(node);
    });

    visit(tree, 'link', (node: Link, index, parent) => {
      if (!node.url) return;
      const resolution = resolveDocumentLink(node.url, {framework, version, latestPhpVersion, siteDir});
      if (resolution.target !== null) {
        node.url = resolution.target;
        return;
      }
      const standaloneListLabel = resolution.retireMode === 'standalone-list-label';
      if (
        standaloneListLabel &&
        (parent?.type !== 'paragraph' ||
          parent.children.length !== 1 ||
          !listParagraphs.has(parent))
      ) {
        return;
      }
      const unavailable = resolution.retireMode === 'unavailable-link';
      if (!standaloneListLabel && !unavailable && resolution.retireMode !== 'bare-inline-code') {
        throw new Error('unsupported stale link retirement');
      }

      const label = linkLabel(node);
      if (index === undefined || parent === undefined || label === null) {
        throw new Error('stale link cannot be retired safely');
      }
      if (unavailable && node.children.some(child => child.type === 'emphasis' || child.type === 'strong')) {
        parent.children.splice(index, 1, ...node.children, {type: 'text', value: unavailableLinkNotice(locale)});
        return;
      }
      const replacement: InlineCode | Text = {
        type: standaloneListLabel || unavailable ? 'text' : 'inlineCode',
        value: label + (unavailable ? unavailableLinkNotice(locale) : ''),
      };
      parent.children[index] = replacement;
    });
  };
}
