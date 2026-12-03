import React, {type ReactNode} from 'react';
import Head from '@docusaurus/Head';

export default function JsonLd({data}: {data: Record<string, unknown>}): ReactNode {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return <Head><script type="application/ld+json">{json}</script></Head>;
}
