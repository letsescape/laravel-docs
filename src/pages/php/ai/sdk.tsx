import React from 'react';
import AiLanding from '@site/src/components/AiLanding';
import {SdkCapabilitiesDemo, SdkFailoverDemo} from '@site/src/components/AiLanding/SdkMcpDemo';
import {SdkExamples} from '@site/src/components/AiLanding/SdkExamples';
import {sdk} from './_content/sdk';

function renderDemo(sectionId: string, ja: boolean) {
  switch (sectionId) {
    case 'sdk-capabilities': return <SdkCapabilitiesDemo ja={ja}/>;
    case 'sdk-failover': return <SdkFailoverDemo ja={ja}/>;
    case 'sdk-agents-code':
    case 'sdk-multimodal': return <SdkExamples sectionId={sectionId} ja={ja}/>;
    default: return null;
  }
}

export default function Page() {
  return <AiLanding page={sdk} renderDemo={renderDemo} />;
}
