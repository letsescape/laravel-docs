import {
  lstatSync,
  mkdirSync,
  writeFileSync,
} from 'node:fs';
import {dirname, join, resolve} from 'node:path';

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

export const redirectHtml = (target, canonical = target) => {
  const attributeTarget = escapeHtmlAttribute(target);
  const scriptTarget = scriptDataJson(target);

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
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

      function addAlias(relative, target) {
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
        plan.push({outputFile, html: redirectHtml(target, new URL(target, url).href)});
      }

      for (const {framework, versions, latest} of collections) {
        const prefix = `${baseUrl}${framework}/docs/`;
        for (const target of routesPaths.filter((route) => route.startsWith(prefix))) {
          if (target === prefix) continue;
          const parts = target.slice(prefix.length).replace(/\/$/, '').split('/');
          const version = versions.includes(parts[0]) ? parts.shift() : latest;
          const slug = parts.join('/');
          if (!slugPattern.test(slug)) throw new Error(`unsafe redirect slug: ${slug}`);
          for (const alias of aliasesForDocument(framework, version, latest, slug)) {
            addAlias(alias, target);
          }
        }
      }

      for (const {outputFile, html} of plan) {
        mkdirSync(dirname(outputFile), {recursive: true});
        writeFileSync(outputFile, html);
      }
      console.log(`[latest-doc-redirects] ${plan.length} redirects generated for ${baseUrl}`);
    },
  };
}
