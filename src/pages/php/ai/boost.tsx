import React from 'react';
import AiLanding from '@site/src/components/AiLanding';
import {BoostDemo} from '@site/src/components/AiLanding/Demos';
import {boost} from './_content/boost';

export default function Page() {
  return <AiLanding page={boost} renderDemo={(sectionId, ja) =>
    sectionId === 'boost-accurate' ? <BoostDemo ja={ja}/> : null
  } />;
}
