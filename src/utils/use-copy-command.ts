import {useEffect, useRef, useState} from 'react';

export function useCopyCommand(command: string) {
  const [status, setStatus] = useState<'idle' | 'done' | 'failed'>('idle');
  const timer = useRef<number | undefined>(undefined);
  const request = useRef(0);

  useEffect(() => () => {
    request.current += 1;
    window.clearTimeout(timer.current);
  }, []);

  async function copy() {
    const current = ++request.current;
    let result: 'done' | 'failed';
    try {
      await navigator.clipboard.writeText(command);
      result = 'done';
    } catch {
      result = 'failed';
    }
    if (current !== request.current) return;
    window.clearTimeout(timer.current);
    setStatus(result);
    timer.current = window.setTimeout(() => setStatus('idle'), 1800);
  }

  return {status, copy};
}
