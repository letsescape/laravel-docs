import type {PrismTheme} from 'prism-react-renderer';

export function docsPrismTheme(dark: boolean): PrismTheme {
  return {
    plain: {
      backgroundColor: dark ? '#191918' : '#ffffff',
      color: dark ? '#bfc7d5' : '#24292e',
    },
    styles: [
      {types: ['keyword', 'atrule', 'tag'], style: {color: dark ? '#c792ea' : '#d32f2f'}},
      {types: ['operator', 'important'], style: {color: dark ? '#89ddff' : '#d32f2f'}},
      {types: ['string', 'char', 'attr-value', 'regex', 'inserted'], style: {color: dark ? '#c3e88d' : '#22863a'}},
      {types: ['function', 'function-variable', 'macro'], style: {color: dark ? '#82aaff' : '#6f42c1'}},
      {types: ['class-name', 'builtin', 'constant', 'symbol'], style: {color: dark ? '#ffcb8b' : '#1976d2'}},
      {types: ['number', 'boolean', 'deleted'], style: {color: dark ? '#f78c6c' : '#1976d2'}},
      {types: ['comment', 'prolog', 'doctype'], style: {color: dark ? '#838aae' : '#6a737d'}},
    ],
  };
}
