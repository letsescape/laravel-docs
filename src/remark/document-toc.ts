import type {List, PhrasingContent, Root} from 'mdast';
import type {Transformer} from 'unified';
import type {TextDirective} from 'mdast-util-directive';
import {toString} from 'mdast-util-to-string';

function tocLabel(node: PhrasingContent | TextDirective): string {
  if (node.type === 'textDirective' && !node.data && !node.children.length && !Object.keys(node.attributes ?? {}).length) {
    return tocLabel({type: 'text', value: `:${node.name}`});
  }
  const value = 'children' in node ? node.children.map(tocLabel).join('') :
    toString(node).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const tags: Partial<Record<PhrasingContent['type'], string>> = {inlineCode: 'code', emphasis: 'em', strong: 'strong', delete: 'del'};
  const tag = tags[node.type];
  return tag ? `<${tag}>${value}</${tag}>` : value;
}

function tocItems(list: List, level = 2): {value: string; id: string; level: number}[] {
  return list.children.flatMap(item => item.children.flatMap(child => {
    if (child.type === 'list') return tocItems(child, level + 1);
    if (child.type !== 'paragraph' || child.children[0]?.type !== 'link') return [];
    const link = child.children[0];
    const value = tocLabel(link);
    return [{value, id: link.url.slice(1), level}];
  }));
}

function isDocumentToc(list: List): boolean {
  return list.children.length > 0 && list.children.every(item =>
    item.children.length > 0 && item.children.every(child => {
      if (child.type === 'list') return isDocumentToc(child);
      return child.type === 'paragraph' && child.children.length === 1 &&
        child.children[0].type === 'link' && /^#.+/.test(child.children[0].url);
    }));
}

export default function documentTocPlugin(): Transformer<Root> {
  return (tree, file) => {
    const nodes = tree.children.filter(node => node.type !== 'yaml' &&
      !(node.type === 'html' && /^\s*<!--[\s\S]*-->\s*$/.test(node.value)));
    const [heading, list] = nodes;
    if (heading?.type !== 'heading' || heading.depth !== 1 ||
        list?.type !== 'list' || !isDocumentToc(list)) return;

    tree.children[tree.children.indexOf(list)] = {
      type: 'blockquote',
      data: {
        hName: 'nav',
        hProperties: {
          role: 'navigation',
          'aria-label': /(?:^|\/)i18n\/ja\//.test(String(file.path).replaceAll('\\', '/')) ? '目次' : '목차',
        },
      },
      children: [list],
    };
  };
}

export function documentTocExportPlugin(): Transformer<Root> {
  return (tree, file) => {
    const nav = tree.children.find(node => node.type === 'blockquote' && node.data?.hName === 'nav');
    if (nav?.type !== 'blockquote' || nav.children[0]?.type !== 'list') return;
    const items = tocItems(nav.children[0]);
    const frontMatter = file.data.frontMatter as {toc_max_heading_level?: number} | undefined;
    if (frontMatter) {
      frontMatter.toc_max_heading_level ??= Math.max(3, ...items.map(item => item.level));
    }
    tree.children = tree.children.filter(node => !(node.type === 'mdxjsEsm' && node.data?.estree?.body.some(statement =>
      statement.type === 'ExportNamedDeclaration' && statement.declaration?.type === 'VariableDeclaration' &&
      statement.declaration.declarations.some(({id}) => id.type === 'Identifier' && id.name === 'toc'))));
    tree.children.push({
      type: 'mdxjsEsm', value: '',
      data: {estree: {
        type: 'Program', sourceType: 'module', body: [{
          type: 'ExportNamedDeclaration', specifiers: [], attributes: [], declaration: {
            type: 'VariableDeclaration', kind: 'const', declarations: [{
              type: 'VariableDeclarator', id: {type: 'Identifier', name: 'toc'},
              init: {type: 'ArrayExpression', elements: items.map(item => ({
                type: 'ObjectExpression', properties: Object.entries(item).map(([key, value]) => ({
                  type: 'Property', kind: 'init', method: false, shorthand: false, computed: false,
                  key: {type: 'Identifier', name: key}, value: {type: 'Literal', value},
                })),
              }))},
            }],
          },
        }],
      }},
    });
  };
}
