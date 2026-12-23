import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {applySiteEdits, prepareSite} from './prepare.mjs';
import {managedSource, sourceVcs} from './source-path.mjs';
import {upstreamDocLink} from '../utils/upstream-doc-link.mjs';

function fixture(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'docs-layout-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  const write = (file, value) => {
    mkdirSync(path.dirname(path.join(root, file)), {recursive: true});
    writeFileSync(path.join(root, file), value);
  };
  for (const file of ['src/pages/index.tsx', 'static/img/logo.svg', 'src/i18n/ja/code.json',
    'docusaurus.config.ts', 'tsconfig.json', 'content-sync/stale-links.json']) write(file, '{}');
  for (const framework of ['php', 'rust', 'go']) {
    write(`content/versions/${framework}.json`, '["main","0.x"]');
    for (const version of ['main', '0.x']) {
      write(`content/sidebars/${framework}/${version}.json`, '{"docs":["installation"]}');
      for (const locale of ['ko', 'ja']) {
        write(`content/translations/docs/${framework}/${version}/${locale}/installation.md`, `# ${framework} ${version} ${locale}\n`);
        write(`content/translations/docs/${framework}/${version}/${locale}/images/example.png`, Buffer.from([0, 255, 13, 10]));
      }
    }
  }
  return {root, write};
}

test('missing translated Rust and Go links use managed source files from the prepared site', t => {
  const {root, write} = fixture(t);
  const siteDir = prepareSite(root);
  for (const framework of ['rust', 'go']) {
    write(`content/sources/docs/${framework}/main/missing.md`, '# Original');
    for (const relative of [`${framework}_versioned_docs/version-main/installation.md`,
      `i18n/ja/docusaurus-plugin-content-docs-${framework}/version-main/installation.md`]) {
      const filePath = path.join(siteDir, relative);
      assert.equal(upstreamDocLink({siteDir, filePath, url: 'missing.md#section'}),
        `https://laravel.com/${framework}/docs/main/missing#section`);
      assert.equal(upstreamDocLink({siteDir, filePath, url: 'unknown.md'}), undefined);
    }
  }
});

test('all locales and versions are prepared without changing managed files or creating root version directories', t => {
  const {root, write} = fixture(t);
  for (const locale of ['ko', 'ja', 'en']) for (const name of ['code.json', 'docusaurus-theme-classic/navbar.json']) {
    write(`src/i18n/${locale}/${name}`, JSON.stringify({title: {message: locale}}));
  }
  const siteDir = prepareSite(root);
  assert.equal(existsSync(path.join(root, 'i18n')), false);
  for (const locale of ['ko', 'ja', 'en']) for (const name of ['code.json', 'docusaurus-theme-classic/navbar.json']) {
    const source = `src/i18n/${locale}/${name}`;
    const generated = path.join(siteDir, `i18n/${locale}/${name}`);
    assert.deepEqual(readFileSync(generated), readFileSync(path.join(root, source)));
    assert.equal(managedSource(siteDir, generated), source);
  }
  for (const framework of ['php', 'rust', 'go']) {
    const prefix = framework === 'php' ? '' : `${framework}_`;
    const suffix = framework === 'php' ? '' : `-${framework}`;
    assert.equal(existsSync(path.join(root, `${prefix}versioned_docs`)), false);
    assert.equal(existsSync(path.join(root, `${prefix}versioned_sidebars`)), false);
    for (const version of ['main', '0.x']) for (const locale of ['ko', 'ja']) {
      const generated = locale === 'ko' ? `${prefix}versioned_docs/version-${version}`
        : `i18n/ja/docusaurus-plugin-content-docs${suffix}/version-${version}`;
      for (const name of ['installation.md', 'images/example.png']) {
        const source = `content/translations/docs/${framework}/${version}/${locale}/${name}`;
        const file = path.join(siteDir, generated, name);
        assert.deepEqual(readFileSync(file), readFileSync(path.join(root, source)));
        assert.equal(managedSource(siteDir, file), source);
      }
    }
  }
  assert.equal(existsSync(path.join(siteDir, 'content/sources')), false);
});

test('preparation updates edits and deletions, retaining unchanged files and Docusaurus state', t => {
  const {root, write} = fixture(t);
  write('content/sidebars/php/main.ja.json', '{"sidebar.tutorialSidebar.category.Basics":{"message":"基本"}}');
  const siteDir = prepareSite(root);
  const sidebar = path.join(siteDir, 'i18n/ja/docusaurus-plugin-content-docs/version-main.json');
  assert.equal(managedSource(siteDir, sidebar), 'content/sidebars/php/main.ja.json');
  assert.deepEqual(readFileSync(sidebar), readFileSync(path.join(root, 'content/sidebars/php/main.ja.json')));
  const generated = path.join(siteDir, 'versioned_docs/version-main/installation.md');
  const timestamp = statSync(generated).mtimeMs;
  write('.cache/docusaurus/.docusaurus/state.json', '{}');
  prepareSite(root);
  assert.equal(statSync(generated).mtimeMs, timestamp);
  write('content/translations/docs/php/main/ko/installation.md', '# Edited');
  write('src/i18n/ja/code.json', '{"title":{"message":"変更"}}');
  rmSync(path.join(root, 'content/translations/docs/go/main/ja/images/example.png'));
  prepareSite(root);
  assert.equal(readFileSync(generated, 'utf8'), '# Edited');
  assert.equal(readFileSync(path.join(siteDir, 'i18n/ja/code.json'), 'utf8'), '{"title":{"message":"変更"}}');
  assert.equal(existsSync(path.join(siteDir, 'i18n/ja/docusaurus-plugin-content-docs-go/version-main/images/example.png')), false);
  assert.equal(existsSync(path.join(siteDir, 'i18n/ja/docusaurus-plugin-content-docs-go/version-main/images')), true);
  assert.equal(existsSync(path.join(siteDir, '.docusaurus/state.json')), true);
});

test('invalid versions and missing translations fail before changing the generated site', t => {
  const {root, write} = fixture(t);
  const siteDir = prepareSite(root);
  const generated = path.join(siteDir, 'versioned_docs/version-main/installation.md');
  write('content/translations/docs/php/main/ko/installation.md', '# Edited');
  write('content/versions/go.json', '["../../outside"]');
  assert.throws(() => prepareSite(root), /버전 목록/);
  write('content/versions/go.json', '["main","0.x"]');
  rmSync(path.join(root, 'content/translations/docs/go/main/ja'), {recursive: true});
  assert.throws(() => prepareSite(root), /ENOENT/);
  assert.equal(readFileSync(generated, 'utf8'), '# php main ko\n');
});

test('preparation rejects symlinks in parent directories of nested inputs', t => {
  const {root} = fixture(t);
  const source = path.join(root, 'content/sidebars');
  renameSync(source, source + '-elsewhere');
  symlinkSync(source + '-elsewhere', source);
  assert.throws(() => prepareSite(root), /심볼릭 링크/);
  assert.equal(existsSync(path.join(root, '.cache/docusaurus')), false);
});

test('CLI edits preserve manual changes and deletions without losing independent new files', t => {
  const {root, write} = fixture(t);
  const siteDir = prepareSite(root);
  const existing = path.join(siteDir, 'i18n/ja/code.json');
  const added = path.join(siteDir, 'i18n/ko/code.json');
  const before = new Map([[existing, readFileSync(existing)]]);
  const apply = () => applySiteEdits(root, siteDir, before, [existing, added]);
  write('.cache/docusaurus/i18n/ko/code.json', '{"new":true}');
  writeFileSync(existing, '{"edited":true}');
  const source = path.join(root, 'src/i18n/ja/code.json');
  writeFileSync(source, '{"manual":true}');
  assert.throws(apply, /파일이 변경/);
  assert.equal(readFileSync(source, 'utf8'), '{"manual":true}');
  assert.equal(readFileSync(path.join(root, 'src/i18n/ko/code.json'), 'utf8'), '{"new":true}');
  rmSync(source);
  assert.throws(apply, /파일이 변경/);
  assert.equal(existsSync(source), false);
  writeFileSync(source, before.get(existing));
  apply();
  assert.equal(readFileSync(source, 'utf8'), '{"edited":true}');
});

test('prepared files can switch between files and directories without removing unmanaged files', t => {
  const {root, write} = fixture(t);
  const source = path.join(root, 'static/asset');
  write('static/asset', 'old');
  const siteDir = prepareSite(root);
  rmSync(source);
  write('static/asset/icons/icon.svg', 'icon');
  prepareSite(root);
  assert.equal(readFileSync(path.join(siteDir, 'static/asset/icons/icon.svg'), 'utf8'), 'icon');
  rmSync(source, {recursive: true});
  write('src/icon', 'old');
  prepareSite(root);
  rmSync(path.join(root, 'src/icon'));
  write('src/icon/logo.svg', 'logo');
  write('static/asset', 'new');
  write('.cache/docusaurus/static/asset/preserve.txt', 'preserved');
  assert.throws(() => prepareSite(root), /ENOTEMPTY/);
  const unmanaged = path.join(siteDir, 'static/asset/preserve.txt');
  assert.equal(readFileSync(unmanaged, 'utf8'), 'preserved');
  rmSync(unmanaged);
  prepareSite(root);
  assert.equal(readFileSync(path.join(siteDir, 'src/icon/logo.svg'), 'utf8'), 'logo');
  assert.equal(readFileSync(path.join(siteDir, 'static/asset'), 'utf8'), 'new');
});

test('preparation rejects generated-path symlinks and manifest traversal before writing', t => {
  const {root, write} = fixture(t);
  const siteDir = prepareSite(root);
  const generated = path.join(siteDir, 'versioned_docs/version-main/installation.md');
  write('preserved.txt', 'preserved');
  rmSync(generated);
  symlinkSync(path.join(root, 'preserved.txt'), generated);
  assert.throws(() => prepareSite(root), /심볼릭 링크/);
  assert.equal(readFileSync(path.join(root, 'preserved.txt'), 'utf8'), 'preserved');
  rmSync(generated);
  write('.cache/docusaurus/.prepared-files.json', '["../../preserved.txt"]');
  assert.throws(() => prepareSite(root), /잘못된 경로/);
  assert.equal(readFileSync(path.join(root, 'preserved.txt'), 'utf8'), 'preserved');
});

test('Git dates come from managed translations and pages, not generated copies', async t => {
  const {root} = fixture(t);
  // 임시 저장소를 만들 때와 Docusaurus가 이력을 읽을 때 같은 Git 환경을 사용한다.
  const local = execFileSync('git', ['rev-parse', '--local-env-vars'], {encoding: 'utf8'});
  for (const key of local.trim().split('\n')) {
    const value = process.env[key];
    if (value === undefined) continue;
    delete process.env[key];
    t.after(() => { process.env[key] = value; });
  }
  const env = {...process.env, GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com',
    GIT_AUTHOR_DATE: '2020-02-03T04:05:06Z', GIT_COMMITTER_DATE: '2020-02-03T04:05:06Z'};
  const git = args => execFileSync('git', args, {cwd: root, env, stdio: 'pipe'});
  git(['init']); git(['add', '.']); git(['-c', 'core.hooksPath=/dev/null', 'commit', '-m', 'fixture']);
  const siteDir = prepareSite(root);
  const original = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  t.after(() => original === undefined ? delete process.env.NODE_ENV : process.env.NODE_ENV = original);
  const vcs = sourceVcs(siteDir);
  await vcs.initialize();
  for (const file of ['versioned_docs/version-main/installation.md',
    'i18n/ja/docusaurus-plugin-content-docs-go/version-main/installation.md', 'src/pages/index.tsx', 'i18n/ja/code.json']) {
    for (const input of [file, path.join(siteDir, file)]) {
      const info = await vcs.getFileLastUpdateInfo(input);
      assert.equal(info.timestamp, Date.parse('2020-02-03T04:05:06Z'));
    }
  }
});
