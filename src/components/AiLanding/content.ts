export type Copy = string | [ko: string, ja: string];
export type Product = 'overview' | 'sdk' | 'boost' | 'converse' | 'agent-kit' | 'mcp';

export interface Example {
  name: string;
  code: string;
}

export interface Section {
  id: string;
  label: Copy;
  title: Copy;
  body?: Copy;
  examples?: Example[];
  cards?: {title: Copy; body: Copy}[];
  link?: {label: Copy; href: string};
  stats?: [string, string, string, string];
  questions?: {q: Copy; a: Copy}[];
  related?: Product[];
}

export interface ProductPage {
  id: Product;
  name: string;
  topic: string;
  title: Copy;
  description: Copy;
  doc: string;
  primaryLabel: Copy;
  secondary: {label: Copy; href: string};
  providers?: string;
  command?: string;
  sections: Section[];
  startTitle: Copy;
  startId: string;
}

export const github: Copy = ['GitHub에서 보기', 'GitHub で見る'];
export const watch: Copy = ['데모 영상 보기', 'デモ動画を見る'];
export const guide: Copy = ['문서 읽기', 'ドキュメントを読む'];
export const start: Copy = ['시작하기', '始める'];
export const faq: Copy = ['자주 묻는 질문', 'よくある質問'];
export const agentStack: Copy = ['에이전트 도구', 'エージェント開発ツール'];
export const numbers: Copy = ['프로젝트 현황', 'プロジェクトの状況'];

export const productNames: Record<Product, string> = {
  overview: 'Laravel AI',
  sdk: 'Laravel AI SDK',
  boost: 'Laravel Boost',
  converse: 'Laravel Converse',
  'agent-kit': 'Laravel Agent Kit',
  mcp: 'Laravel MCP',
};
