import React from 'react';
import AiLanding from '@site/src/components/AiLanding';
import {ApprovalDemo} from '@site/src/components/AiLanding/Demos';
import {agentKit} from './_content/agent-kit';

export default function Page() {
  return <AiLanding page={agentKit} renderDemo={(sectionId, ja) =>
    sectionId === 'agent-kit-workspace' ? <ApprovalDemo ja={ja}/> : null
  } />;
}
