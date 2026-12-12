export const landingDescriptions = {
  php: ['라라벨 PHP 웹 개발. 라우팅, Eloquent ORM, 인증, 테스트와 배포.', 'ララベル PHP によるウェブ開発。ルーティング、Eloquent ORM、認証、テスト、デプロイ。'],
  rust: ['라라벨 러스트로 비동기 웹 앱 만들기. 라우팅, 데이터베이스, 큐와 배포.', 'ララベル ラストでの非同期ウェブアプリ開発。ルーティング、データベース、キュー、デプロイ。'],
  go: ['라라벨 고로 웹 앱 만들기. 고루틴, 요청 처리, 데이터베이스와 배포.', 'ララベル ゴーでのウェブアプリ開発。ゴルーチン、リクエスト処理、データベース、デプロイ。'],
  inertia: ['이너시아로 별도 API 없이 싱글 페이지 앱 만들기. 라라벨과 React, Vue, Svelte 연동.', 'イナーシャによる専用 API 不要のシングルページアプリ開発。ララベルと React、Vue、Svelte の連携。'],
  overview: ['라라벨 AI 개발 도구. PHP 에이전트, AI SDK, MCP 서버와 코딩 도우미.', 'ララベルの AI 開発ツール。PHP エージェント、AI SDK、MCP サーバー、コーディング支援。'],
  sdk: ['라라벨 AI SDK로 PHP 에이전트 만들기. 텍스트·이미지·음성 처리와 검색 증강 생성(RAG).', 'ララベル AI SDK による PHP エージェント開発。テキスト・画像・音声の処理と検索拡張生成（RAG）。'],
  boost: ['라라벨 부스트 설치와 설정. 코딩 에이전트에 프로젝트 문서, 개발 지침과 MCP 도구 연결.', 'ララベル ブーストの導入と設定。コーディングエージェント向けのドキュメント、開発指針、MCP ツール。'],
  converse: ['라라벨 컨버스로 AI 에이전트와 대화 채널 연결. 대화 기록, 도구 실행과 승인 관리.', 'ララベル コンバースによる AI エージェントとチャットの連携。会話履歴、ツールの実行、承認の管理。'],
  'agent-kit': ['라라벨 에이전트 키트로 팀용 AI 에이전트 만들기. Slack, Telegram, GitHub 연동.', 'ララベル エージェントキットによるチーム向け AI エージェント開発。Slack、Telegram、GitHub 連携。'],
  mcp: ['라라벨 MCP 서버 개발. PHP로 도구, 리소스, 프롬프트와 인증 구성.', 'ララベル MCP サーバーの開発。PHP によるツール、リソース、プロンプト、認証の設定。'],
  'starter-kits': ['라라벨 스타터 키트 선택과 설정. React, Vue, Livewire, Svelte 기반 인증과 대시보드 구성.', 'ララベル スターターキットの選び方と設定。React、Vue、Livewire、Svelte による認証とダッシュボードの構築。'],
} as const;

const koreanNames: Record<string, string> = {
  Laravel: '라라벨',
  Rust: '러스트',
  Go: '고',
  Inertia: '이너시아',
  Cloud: '클라우드',
  Boost: '부스트',
  Converse: '컨버스',
  'Agent Kit': '에이전트 키트',
};

const japaneseNames: Record<string, string> = {
  Laravel: 'ララベル',
  Rust: 'ラスト',
  Go: 'ゴー',
  Inertia: 'イナーシャ',
  Cloud: 'クラウド',
  Boost: 'ブースト',
  Converse: 'コンバース',
  'Agent Kit': 'エージェントキット',
};

export function localizeProductMetadata(text: string, locale: string): string {
  const names = locale === 'ko' ? koreanNames : locale === 'ja' ? japaneseNames : undefined;
  return names
    ? text.replace(/\b(?:Laravel|Rust|Go|Inertia|Cloud|Boost|Converse|Agent Kit)\b/g, name => names[name])
    : text;
}
