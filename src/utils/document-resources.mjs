/** Public file paths use the actual version even when HTML uses the latest-version alias. */
export function documentResources(pluginId, version, id, baseUrl) {
  const framework = pluginId === 'default' ? 'php' : pluginId;
  if (!['php', 'rust', 'go'].includes(framework) ||
      !/^(?:master|main|\d+\.x)$/.test(version) ||
      !id.split('/').every((part) => /^[\w-]+$/.test(part))) {
    throw new Error(`Invalid document identity: ${pluginId}/${version}/${id}`);
  }
  const pathname = `${framework}/docs/${version}/${id}`;
  return {
    framework,
    titlePrefix: {php: 'Laravel', rust: 'Laravel Rust', go: 'Laravel Go'}[framework],
    original: `https://laravel.com/${pathname}`,
    markdown: `${baseUrl}${pathname}.md`,
  };
}
