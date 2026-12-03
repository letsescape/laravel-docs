import React from 'react';
import AiLanding from '@site/src/components/AiLanding';
import {ChannelDemo} from '@site/src/components/AiLanding/Demos';
import {overview} from './_content/overview';

export default function Page() {
  return <AiLanding page={overview} renderDemo={(sectionId, ja) =>
    sectionId === 'agent-stack-converse' ? <ChannelDemo ja={ja}/> : null
  } />;
}
