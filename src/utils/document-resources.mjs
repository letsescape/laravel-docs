export const titlePrefixes = {php: 'Laravel', rust: 'Laravel Rust', go: 'Laravel Go'};

/** Public file paths use the actual version even when HTML uses the latest-version alias. */
export function documentResources(pluginId, version, id, baseUrl) {
  const framework = pluginId === 'default' ? 'php' : pluginId;
  if (!['php', 'rust', 'go'].includes(framework) ||
      !/^(?:master|main|\d+\.x)$/.test(version) ||
      !id.split('/').every((part) => /^[\w-]+$/.test(part))) {
    throw new Error(`Invalid document identity: ${pluginId}/${version}/${id}`);
  }
  const pathname = `${framework}/docs/${version}/${id}`;
  const original = framework !== 'php' && version === '0.x' && ['license', 'upgrade'].includes(id)
    ? `https://github.com/laravel/${framework}-framework/blob/${version}/${id === 'license' ? 'LICENSE.md' : 'docs/upgrade.md'}`
    : `https://laravel.com/${pathname}`;
  return {
    framework,
    titlePrefix: titlePrefixes[framework],
    original,
    markdown: `${baseUrl}${pathname}.md`,
  };
}
