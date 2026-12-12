import React from 'react';
import Heading from '@theme/Heading';
import type {Props} from '@theme/MDXComponents/Heading';

export default function MDXHeading({className, ...props}: Props) {
  // 읽기 모드가 community 등의 원문 앵커를 탐색 메뉴로 오인하지 않도록 본문 제목을 구분한다.
  return <Heading {...props} className={className ? `doc-content-heading ${className}` : 'doc-content-heading'} />;
}
