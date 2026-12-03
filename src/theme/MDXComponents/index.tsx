import React, {type ComponentProps} from 'react';
import MDXComponents from '@theme-original/MDXComponents';

export default {
  ...MDXComponents,
  table: (props: ComponentProps<'table'>) => (
    <div className="docs-table-scroll"><table {...props} /></div>
  ),
};
