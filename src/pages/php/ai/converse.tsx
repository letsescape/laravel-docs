import React from 'react';
import AiLanding from '@site/src/components/AiLanding';
import {ApprovalDemo, ChannelDemo, FrontendDemo} from '@site/src/components/AiLanding/Demos';
import {converse} from './_content/converse';

function renderDemo(sectionId: string, ja: boolean) {
  switch (sectionId) {
    case 'converse-threads': return <ApprovalDemo ja={ja} thread/>;
    case 'converse-channels': return <ChannelDemo ja={ja}/>;
    case 'converse-frontend': return <FrontendDemo ja={ja}/>;
    default: return null;
  }
}

export default function Page() {
  return <AiLanding page={converse} renderDemo={renderDemo} />;
}
