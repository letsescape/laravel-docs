import {
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {load} from 'cheerio';

const slugSegment = '[a-z0-9]+(?:-[a-z0-9]+)*';
const slugPattern = new RegExp(`^${slugSegment}(?:/${slugSegment})*$`);
const versionPattern = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;

const escapeHtmlAttribute = (value) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character],
  );

const scriptDataJson = (value) =>
  JSON.stringify(value).replace(
    /[<>&\u2028\u2029]/g,
    (character) =>
      `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );

export const redirectHtml = (target, canonical = target, documentHtml = '') => {
  const attributeTarget = escapeHtmlAttribute(target);
  const scriptTarget = scriptDataJson(target);
  const $ = load(documentHtml);
  const lang = $('html').attr('lang');
  const title = $('head > title').text();
  const preview = title ? [`<title>${escapeHtmlAttribute(title)}</title>`] : [];
  for (const meta of $('head > meta').toArray()) {
    const {property, name, content, media} = meta.attribs;
    if (content === undefined) continue;
    const isOg = property?.startsWith('og:');
    if (!isOg && !name?.startsWith('twitter:') && name !== 'description' && name !== 'theme-color') continue;
    const mediaAttribute = name === 'theme-color' && media ? ` media="${escapeHtmlAttribute(media)}"` : '';
    preview.push(`<meta ${isOg ? 'property' : 'name'}="${escapeHtmlAttribute(isOg ? property : name)}" content="${escapeHtmlAttribute(content)}"${mediaAttribute}>`);
  }

  return `<!doctype html>
<html${lang ? ` lang="${escapeHtmlAttribute(lang)}"` : ''}>
<head>
<meta charset="utf-8">
${preview.join('\n')}
<link rel="canonical" href="${escapeHtmlAttribute(canonical)}">
<meta http-equiv="refresh" content="0; url=${attributeTarget}">
<script>window.location.replace(${scriptTarget} + window.location.search + window.location.hash)</script>
</head>
<body>
<a href="${attributeTarget}">Redirecting...</a>
</body>
</html>
`;
};

// Aliases are relative to the locale root. Targets are actual emitted document routes.
function aliasesForDocument(framework, version, latest, slug) {
  const root = `${framework}/docs`;
  const stable = version === latest;
  const versionRoot = `${root}/${version}`;
  const aliases = [];
  if (stable) aliases.push(`${versionRoot}/${slug}`);
  if (slug === 'installation') {
    aliases.push(versionRoot);
    if (stable) aliases.push(root);
  }
  if (framework === 'php') {
    aliases.push(`docs/${version}/${slug}`);
    if (stable) aliases.push(`docs/${slug}`);
    if (slug === 'installation') {
      aliases.push(`docs/${version}`);
      if (stable) aliases.push('docs');
    }
  }
  return aliases;
}

export default function latestDocRedirects(_context, {frameworkVersions}) {
  const collections = Object.entries(frameworkVersions).map(([framework, versions]) => {
    if (!['php', 'rust', 'go'].includes(framework)) {
      throw new Error(`unknown documentation framework: ${framework}`);
    }
    if (!Array.isArray(versions) || !versions.length ||
        versions.some((version) => typeof version !== 'string' || !versionPattern.test(version))) {
      throw new Error(`unsafe documentation versions for ${framework}`);
    }
    const latest = versions.find((version) => version !== 'main' && version !== 'master');
    if (!latest) throw new Error(`missing default documentation version for ${framework}`);
    return {framework, versions, latest};
  });

  return {
    name: 'latest-doc-redirects',
    postBuild({outDir, routesPaths, siteConfig: {baseUrl, url}}) {
      const root = resolve(outDir);
      const occupiedRoutes = new Set(routesPaths.map((route) => route.replace(/\/$/, '')));
      const plan = [];

      function aliasOutput(relative) {
        const alias = `${baseUrl}${relative}`;
        if (occupiedRoutes.has(alias)) {
          throw new Error(`redirect conflicts with an existing route: ${alias}`);
        }
        occupiedRoutes.add(alias);
        const outputFile = join(root, relative, 'index.html');
        if (lstatSync(outputFile, {throwIfNoEntry: false})) {
          throw new Error(`redirect output already exists: ${outputFile}`);
        }
        for (let directory = dirname(outputFile);; directory = dirname(directory)) {
          const stat = lstatSync(directory, {throwIfNoEntry: false});
          if (stat && (stat.isSymbolicLink() || !stat.isDirectory())) {
            throw new Error(`redirect output is not a physical directory: ${directory}`);
          }
          if (directory === root) break;
        }
        return outputFile;
      }

      for (const {framework, versions, latest} of collections) {
        const prefix = `${baseUrl}${framework}/docs/`;
        for (const target of routesPaths.filter((route) => route.startsWith(prefix))) {
          if (target === prefix) continue;
          const parts = target.slice(prefix.length).replace(/\/$/, '').split('/');
          const version = versions.includes(parts[0]) ? parts.shift() : latest;
          const slug = parts.join('/');
          if (!slugPattern.test(slug)) throw new Error(`unsafe redirect slug: ${slug}`);
          const outputs = aliasesForDocument(framework, version, latest, slug).map(aliasOutput);
          if (outputs.length) plan.push({target, outputs});
        }
      }

      const redirects = plan.map(({target, outputs}) => {
        const file = join(realpathSync(root), target.slice(baseUrl.length), 'index.html');
        if (realpathSync(file) !== file) throw new Error(`redirect target is not a physical path: ${file}`);
        const html = redirectHtml(target, new URL(target, url).href, readFileSync(file, 'utf8'));
        return {outputs, html};
      });
      let count = 0;
      for (const {outputs, html} of redirects) {
        for (const outputFile of outputs) {
          mkdirSync(dirname(outputFile), {recursive: true});
          writeFileSync(outputFile, html);
          count++;
        }
      }
      console.log(`[latest-doc-redirects] ${count} redirects generated for ${baseUrl}`);
    },
  };
}
