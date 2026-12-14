import { useRef, useState } from 'react';

export function useMutation() {
  const active = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  async function run(operation) {
    if (active.current) return;
    active.current = true;
    setSaving(true);
    setError('');
    try { await operation(); }
    catch (failure) { setError(failure.status ? failure.message : 'Không thể kết nối máy chủ. Vui lòng thử lại.'); }
    finally { active.current = false; setSaving(false); }
  }
  return { run, saving, error, clear: () => setError('') };
}
