import React from 'react';
import AiLanding from '@site/src/components/AiLanding';
import {CodeExplorer} from '@site/src/components/AiLanding/CodeExplorer';
import {McpServerDemo} from '@site/src/components/AiLanding/SdkMcpDemo';
import {mcp} from './_content/mcp';
import {mcpExamples} from './_content/mcp-examples';

function renderDemo(sectionId: string, ja: boolean) {
  switch (sectionId) {
    case 'mcp-features': return <McpServerDemo ja={ja}/>;
    case 'mcp-examples': return <CodeExplorer groups={mcpExamples} ja={ja}/>;
    default: return null;
  }
}

export default function Page() {
  return <AiLanding page={mcp} renderDemo={renderDemo} />;
}
