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

export function localizeProductMetadata(text: string, locale: string): string {
  return locale === 'ko'
    ? text.replace(/\b(?:Laravel|Rust|Go|Inertia|Cloud|Boost|Converse|Agent Kit)\b/g, name => koreanNames[name])
    : text;
}
