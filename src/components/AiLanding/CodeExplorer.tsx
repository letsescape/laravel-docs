import React, {useId, useState, type KeyboardEvent} from 'react';
import {Highlight} from 'prism-react-renderer';
import {useColorMode} from '@docusaurus/theme-common';
import {docsPrismTheme} from '../../utils/docs-prism-theme';
import type {Copy, Example} from './content';
import styles from './code-explorer.module.css';

export interface CodeGroup {
  label: Copy;
  files: Example[];
}

export function CodeExplorer({groups, ja}: {groups: CodeGroup[]; ja: boolean}) {
  const {colorMode} = useColorMode();
  const codeTheme = docsPrismTheme(colorMode === 'dark');
  const id = useId();
  const [category, setCategory] = useState(0);
  const [activeFile, setActiveFile] = useState(0);
  const group = groups[category];
  const categoryName = (label: Copy) => typeof label === 'string' ? label : label[ja ? 1 : 0];
  const file = group.files[activeFile];
  const fileId = (index: number) => `${id}-file-${index}`;

  function selectCategory(index: number) {
    if (category !== index) {
      setCategory(index);
      setActiveFile(0);
    }
  }

  function changeFile(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = group.files.length - 1;
    let next;
    switch (event.key) {
      case 'ArrowLeft': next = index === 0 ? last : index - 1; break;
      case 'ArrowRight': next = index === last ? 0 : index + 1; break;
      case 'Home': next = 0; break;
      case 'End': next = last; break;
      default: return;
    }
    event.preventDefault();
    setActiveFile(next);
    document.getElementById(fileId(next))?.focus();
  }

  return <div className={styles.explorer}>
    <div className={styles.categories} role="group" aria-label={ja ? '例のカテゴリー' : '예제 분류'}>
      {groups.map(({label}, index) => <button type="button" key={index} aria-pressed={index === category}
        onClick={() => selectCategory(index)}>
        {categoryName(label)}
      </button>)}
    </div>
    <div className={styles.editor}>
      <div role="tablist" className={styles.files} aria-label={categoryName(group.label)}>
        {group.files.map(({name}, index) => <button type="button" role="tab" id={fileId(index)} key={name}
          aria-selected={index === activeFile} aria-controls={id + '-code'} tabIndex={index === activeFile ? 0 : -1}
          onClick={() => setActiveFile(index)} onKeyDown={event => changeFile(event, index)}>
          <span aria-hidden="true">‹/›</span>{name}
        </button>)}
      </div>
      <div id={id + '-code'} role="tabpanel" aria-labelledby={fileId(activeFile)} className={styles.code}
        tabIndex={0} key={category + '/' + file.name}>
        <Highlight code={file.code} language="php" theme={codeTheme}>{({tokens, getTokenProps}) =>
          <pre><code>{tokens.map((line, number) => <span className={styles.line} key={number}>
            <span aria-hidden="true" className={styles.number}>{number + 1}</span>
            {line.map((token, index) => token.empty ? null : <span key={index} {...getTokenProps({token})}/>)}
            {'\n'}
          </span>)}</code></pre>
        }</Highlight>
      </div>
    </div>
  </div>;
}
