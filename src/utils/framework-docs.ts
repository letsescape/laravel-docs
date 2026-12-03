import {useAllDocsData, type GlobalVersion} from '@docusaurus/plugin-content-docs/client';

export const frameworks = {php: 'PHP', rust: 'Rust', go: 'Go'} as const;
export type Framework = keyof typeof frameworks;

export function frameworkForPlugin(pluginId?: string): Framework {
  return pluginId === 'rust' || pluginId === 'go' ? pluginId : 'php';
}

export function pluginForFramework(framework: Framework): string {
  return framework === 'php' ? 'default' : framework;
}

export function useFrameworkDocLink() {
  const docs = useAllDocsData();
  return (framework: Framework, docId = 'installation'): string => {
    const version = docs[pluginForFramework(framework)]?.versions.find((item) => item.isLast);
    return version?.docs.find((doc) => doc.id === docId)?.path.replace(/\/?$/, '/') ??
      `https://laravel.com/${framework}/docs/${docId}`;
  };
}

export function correspondingDoc(version: GlobalVersion, docId: string): string {
  return (version.docs.find((doc) => doc.id === docId) ??
    version.docs.find((doc) => doc.id === 'installation'))!.path.replace(/\/?$/, '/');
}
