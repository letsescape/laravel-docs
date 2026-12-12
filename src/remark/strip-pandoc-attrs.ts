import type {Transformer} from 'unified';
import type {Heading, Root} from 'mdast';
import {parseMarkdownHeadingId} from '@docusaurus/utils';
import {visit} from 'unist-util-visit';

function stripTrailingPandocAttrs(value: string): string {
  const trimmed = value.trimEnd();
  if (!trimmed.endsWith('}')) return value;

  const attrStart = trimmed.lastIndexOf('{.');
  if (attrStart < 0) return value;

  const attrBody = trimmed.slice(attrStart + 2, -1);
  if (!attrBody || attrBody.includes('{') || attrBody.includes('}') || attrBody.includes('\n')) {
    return value;
  }

  return trimmed.slice(0, attrStart).trimEnd();
}

/**
 * Pandoc 속성 문법(`{.foo .bar}`)이 헤딩 끝에 평문으로 노출되는 현상 제거
 *
 * - 라라벨 원본은 Jigsaw + Pandoc 기반이므로 헤딩 뒤 `{.collection-method ...}`가 CSS 클래스 지시자로 처리됨
 * - Docusaurus(MDX/remark)는 이 문법을 인식하지 못해 화면에 평문으로 출력
 * - 클래스 부여는 method-class 플러그인이 `<a name="method-X">` 앵커를 보고 별도로 처리하므로 잔여 텍스트를 제거해도 안전
 */
export default function stripPandocAttrsPlugin(): Transformer<Root> {
  return (tree) => {
    visit(tree, 'heading', (node: Heading) => {
      // 기존 앵커 ID를 보존하고 Docusaurus가 목차를 수집하기 전에 제목만 정리한다.
      const last = node.children.at(-1);
      const hasIdComment = last?.type === 'html' && /^<!--\s*#/.test(last.value);
      const index = node.children.length - (hasIdComment ? 2 : 1);
      const textNode = node.children[index];
      if (textNode?.type !== 'text' || !textNode.value.includes('{.')) return;
      const {text} = parseMarkdownHeadingId(textNode.value);
      textNode.value = stripTrailingPandocAttrs(text) + textNode.value.slice(text.length);
      if (!textNode.value) node.children.splice(index, 1);
    });
  };
}
