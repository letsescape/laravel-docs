import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {useActivePlugin, useDoc} from '@docusaurus/plugin-content-docs/client';
import {documentResources} from '@site/src/utils/document-resources.mjs';

export default function useDocumentResources() {
  const {metadata} = useDoc();
  const active = useActivePlugin({failfast: true});
  const {siteConfig: {baseUrl}} = useDocusaurusContext();
  return documentResources(active!.pluginId, metadata.version, metadata.id, baseUrl);
}
