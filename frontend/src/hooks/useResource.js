import { useEffect, useState } from 'react';

export function useResource(load, enabled = true) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState({ load: null, status: 'loading', data: null, error: '' });
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    setResult({ load, revision, status: 'loading', data: null, error: '' });
    Promise.resolve().then(() => load(controller.signal)).then(data => {
      if (!controller.signal.aborted) setResult({ load, revision, status: 'ready', data, error: '' });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ load, revision, status: 'error', data: null, error: error.message, code: error.status });
    });
    return () => controller.abort();
  }, [load, revision, enabled]);
  const state = enabled && result.load === load && result.revision === revision
    ? result : { status: enabled ? 'loading' : 'ready', data: null, error: '' };
  return { ...state, refresh: () => setRevision(value => value + 1) };
}
