/** PHP 원문 링크의 버전·쿼리·문단을 보존해 대표 경로를 만든다. */
export function canonicalPhpDocUrl(url, latestVersion) {
  const match = /^\/docs(?:\/([^?#]*))?([?#].*)?$/.exec(url);
  if (!match) return url;
  const segments = (match[1] ?? '').split('/').filter(Boolean);
  const version = /^(?:master|\d+\.x|\d+\.\d+)$/.test(segments[0]) ? segments.shift() : latestVersion;
  const versionPath = version === latestVersion ? '' : `${version}/`;
  const slug = segments.join('/') || 'installation';
  return `/php/docs/${versionPath}${slug}/${match[2] ?? ''}`;
}
