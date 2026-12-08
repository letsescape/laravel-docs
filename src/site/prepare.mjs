import {existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';

export function prepareSite(root) {
  root = path.resolve(root);
  const siteDir = path.join(root, '.cache/docusaurus');
  const files = new Map();
  function collect(source, destination) {
    const stat = lstatSync(path.join(root, source));
    if (stat.isSymbolicLink()) throw new Error(`사이트 입력은 심볼릭 링크일 수 없습니다: ${source}`);
    if (stat.isDirectory()) {
      for (const name of readdirSync(path.join(root, source))) {
        collect(path.join(source, name), path.join(destination, name));
      }
    } else if (stat.isFile()) files.set(destination, source);
  }
  for (const name of ['src', 'static', 'content/versions', 'docusaurus.config.ts', 'tsconfig.json',
    'content-sync/stale-links.json']) collect(name, name);
  collect('src/i18n', 'i18n');
  for (const framework of ['php', 'rust', 'go']) {
    const prefix = framework === 'php' ? '' : `${framework}_`;
    const suffix = framework === 'php' ? '' : `-${framework}`;
    const versions = JSON.parse(readFileSync(path.join(root, `content/versions/${framework}.json`), 'utf8'));
    if (!Array.isArray(versions) || !versions.length || new Set(versions).size !== versions.length ||
        versions.some(version => typeof version !== 'string' || !/^(master|main|\d+\.x)$/.test(version))) {
      throw new Error(`문서 버전 목록이 올바르지 않습니다: ${framework}`);
    }
    collect(`content/versions/${framework}.json`, `${prefix}versions.json`);
    for (const version of versions) {
      collect(`content/translations/docs/${framework}/${version}/ko`, `${prefix}versioned_docs/version-${version}`);
      collect(`content/translations/docs/${framework}/${version}/ja`, `i18n/ja/docusaurus-plugin-content-docs${suffix}/version-${version}`);
      collect(`content/sidebars/${framework}/${version}.json`, `${prefix}versioned_sidebars/version-${version}-sidebars.json`);
      for (const locale of ['ko', 'ja']) {
        const metadata = `content/sidebars/${framework}/${version}.${locale}.json`;
        if (existsSync(path.join(root, metadata))) {
          collect(metadata, `i18n/${locale}/docusaurus-plugin-content-docs${suffix}/version-${version}.json`);
        }
      }
    }
  }
  function assertOutputPath(destination) {
    for (let file = path.join(siteDir, destination); file !== root; file = path.dirname(file)) {
      if (lstatSync(file, {throwIfNoEntry: false})?.isSymbolicLink()) {
        throw new Error(`사이트 생성 경로는 심볼릭 링크일 수 없습니다: ${file}`);
      }
    }
  }
  assertOutputPath('.prepared-files.json');
  const manifestPath = path.join(siteDir, '.prepared-files.json');
  const previous = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : [];
  if (!Array.isArray(previous) || previous.some(name => typeof name !== 'string' || path.isAbsolute(name) ||
      name.split(/[\\/]/).includes('..'))) throw new Error('생성 파일 목록에 잘못된 경로가 있습니다.');
  for (const destination of new Set([...files.keys(), ...previous])) assertOutputPath(destination);
  for (const [destination, source] of files) {
    const output = path.join(siteDir, destination);
    const data = readFileSync(path.join(root, source));
    if (existsSync(output) && readFileSync(output).equals(data)) continue;
    mkdirSync(path.dirname(output), {recursive: true});
    writeFileSync(output, data);
  }
  for (const destination of previous) {
    if (!files.has(destination)) rmSync(path.join(siteDir, destination), {force: true});
  }
  writeFileSync(manifestPath, JSON.stringify([...files.keys()]) + '\n');
  return siteDir;
}
