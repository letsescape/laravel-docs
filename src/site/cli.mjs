import {spawn} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, readdirSync, watch, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {prepareSite} from './prepare.mjs';
import {managedSource} from './source-path.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [command = 'build', ...args] = process.argv.slice(2);
const siteDir = prepareSite(root);
if (command !== 'prepare') {
  const watchers = [];
  let timer;
  if (command === 'start') {
    for (const source of ['content', 'src', 'static', 'docusaurus.config.ts', 'tsconfig.json', 'content-sync/stale-links.json']) {
      watchers.push(watch(path.join(root, source), {recursive: true}, () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          try { prepareSite(root); }
          catch (error) { console.error(error); }
        }, 100);
      }));
    }
  }
  const outputOption = ['build', 'deploy'].includes(command) ? '--out-dir' : command === 'serve' ? '--dir' : undefined;
  const output = outputOption && !args.some(arg => arg === outputOption || arg.startsWith(`${outputOption}=`))
    ? [outputOption, path.join(root, 'build')] : [];
  const files = command === 'write-heading-ids' && !args.some((arg, index) => !arg.startsWith('-') && args[index - 1] !== '--syntax')
    ? [path.join(root, 'content/translations/docs/**/*.{md,mdx}'), path.join(root, 'src/pages/**/*.{md,mdx}')] : [];
  const editableDirectory = {'write-translations': 'i18n', swizzle: 'src/theme'}[command];
  const editableFiles = () => editableDirectory
    ? readdirSync(path.join(siteDir, editableDirectory), {recursive: true, withFileTypes: true})
      .filter(entry => entry.isFile() && (command !== 'write-translations' || entry.name.endsWith('.json')))
      .map(entry => path.join(entry.parentPath, entry.name)) : [];
  const before = new Map(editableFiles().map(file => [file, readFileSync(file)]));
  const child = spawn(process.execPath, [path.join(root, 'node_modules/@docusaurus/core/bin/docusaurus.mjs'),
    command, ...(command === 'swizzle' ? [] : [siteDir]), ...output, ...files, ...args],
  {cwd: command === 'swizzle' ? siteDir : root, stdio: 'inherit'});
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
  child.on('exit', (code, signal) => {
    clearTimeout(timer);
    watchers.forEach(watcher => watcher.close());
    if (code === 0 && ['write-translations', 'swizzle'].includes(command)) {
      for (const file of editableFiles()) {
        const destination = path.join(root, managedSource(siteDir, file));
        const data = readFileSync(file);
        if (before.get(file)?.equals(data)) continue;
        if (existsSync(destination) && readFileSync(destination).equals(data)) continue;
        mkdirSync(path.dirname(destination), {recursive: true});
        writeFileSync(destination, data);
      }
    }
    process.exitCode = code ?? (signal ? 1 : 0);
  });
}
