import {existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmdirSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {managedSource} from './source-path.mjs';

function assertNoSymlinks(root, file) {
  let current = root;
  for (const part of path.relative(root, file).split(path.sep)) {
    current = path.join(current, part);
    const stat = lstatSync(current, {throwIfNoEntry: false});
    if (stat?.isSymbolicLink()) throw new Error(`사이트 경로는 심볼릭 링크일 수 없습니다: ${current}`);
    if (!stat?.isDirectory()) break;
  }
}

// 파일과 경로가 겹치는 빈 디렉터리만 제거한다. 다른 파일이 남아 있으면 rmdirSync가 실패한다.
function removeEmptyDirectories(directory) {
  for (const entry of readdirSync(directory, {withFileTypes: true})) {
    if (entry.isDirectory()) removeEmptyDirectories(path.join(directory, entry.name));
  }
  rmdirSync(directory);
}

export function prepareSite(root) {
  root = path.resolve(root);
  const siteDir = path.join(root, '.cache/docusaurus');
  const files = new Map();
  function collect(source, destination) {
    assertNoSymlinks(root, path.dirname(path.join(root, source)));
    walk(source, destination);
  }
  function walk(source, destination) {
    const stat = lstatSync(path.join(root, source));
    if (stat.isSymbolicLink()) throw new Error(`사이트 입력은 심볼릭 링크일 수 없습니다: ${source}`);
    if (stat.isDirectory()) {
      for (const name of readdirSync(path.join(root, source))) {
        walk(path.join(source, name), path.join(destination, name));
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
  const manifestPath = path.join(siteDir, '.prepared-files.json');
  assertNoSymlinks(root, manifestPath);
  const previous = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : [];
  if (!Array.isArray(previous) || previous.some(name => typeof name !== 'string' || path.isAbsolute(name) ||
      name.split(/[\\/]/).includes('..'))) throw new Error('생성 파일 목록에 잘못된 경로가 있습니다.');
  for (const destination of new Set([...files.keys(), ...previous])) {
    assertNoSymlinks(root, path.join(siteDir, destination));
  }
  for (const destination of previous) {
    if (files.has(destination)) continue;
    const output = path.join(siteDir, destination);
    if (existsSync(output) && lstatSync(output).isFile()) rmSync(output);
  }
  for (const [destination, source] of files) {
    const output = path.join(siteDir, destination);
    const data = readFileSync(path.join(root, source));
    const existing = lstatSync(output, {throwIfNoEntry: false});
    if (existing?.isDirectory()) removeEmptyDirectories(output);
    else if (existing && readFileSync(output).equals(data)) continue;
    mkdirSync(path.dirname(output), {recursive: true});
    writeFileSync(output, data);
  }
  writeFileSync(manifestPath, JSON.stringify([...files.keys()]) + '\n');
  return siteDir;
}

export function applySiteEdits(root, siteDir, before, files) {
  const conflicts = [];
  for (const file of files) {
    const data = readFileSync(file);
    const original = before.get(file);
    if (original?.equals(data)) continue;
    const destination = path.join(root, managedSource(siteDir, file));
    assertNoSymlinks(root, destination);
    const current = existsSync(destination) ? readFileSync(destination) : undefined;
    if (current?.equals(data)) continue;
    if (!isDeepStrictEqual(current, original)) {
      conflicts.push(destination);
      continue;
    }
    mkdirSync(path.dirname(destination), {recursive: true});
    writeFileSync(destination, data);
  }
  if (conflicts.length) throw new Error(`명령 실행 중 파일이 변경되어 건너뛰었습니다: ${conflicts.join(', ')}`);
}
