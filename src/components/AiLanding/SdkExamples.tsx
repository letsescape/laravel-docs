import React from 'react';
import {CodeExplorer} from './CodeExplorer';
import {agents, multimodal} from './sdk-examples';

export function SdkExamples({sectionId, ja}: {sectionId: string; ja: boolean}) {
  return <CodeExplorer groups={sectionId === 'sdk-agents-code' ? agents : multimodal} ja={ja}/>;
}
