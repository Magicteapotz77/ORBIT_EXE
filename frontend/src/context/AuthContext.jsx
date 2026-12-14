import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';

const Context = createContext(null);
const initialWork = () => ({ customerId: null, cart: [], saleId: null, paymentMethod: 'CASH', discount: 0, customerCash: '' });

export function AuthProvider({ children }) {
  const [identity, setIdentity] = useState(null);
  const [config, setConfig] = useState(null);
  const [status, setStatus] = useState('loading');
  const [work, setWork] = useState(initialWork);
  const generation = useRef(0);
  const resetWork = useCallback(() => setWork(initialWork()), []);
  const expire = useCallback(() => {
    generation.current++;
    setIdentity(null);
    resetWork();
  }, [resetWork]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([api('auth/config', { signal: controller.signal }),
      api('auth/me', { signal: controller.signal }).catch(error => {
        if (error.status === 401) return null;
        throw error;
      })]).then(([settings, session]) => {
      if (controller.signal.aborted) return;
      setConfig(settings);
      setIdentity(session);
      setStatus('ready');
    }).catch(() => { if (!controller.signal.aborted) setStatus('error'); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    function restore(event) { if (event.persisted) window.location.reload(); }
    async function refresh() {
      if (!identity) return;
      const start = generation.current;
      try {
        const current = await api('auth/me');
        if (start !== generation.current) return;
        if (current.role !== identity.role || current.store.id !== identity.store.id || current.user.id !== identity.user.id) resetWork();
        setIdentity(current);
      } catch (error) { if (start === generation.current && error.status === 401) expire(); }
    }
    window.addEventListener('orbit:session-expired', expire);
    window.addEventListener('pageshow', restore);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('orbit:session-expired', expire);
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('focus', refresh);
    };
  }, [identity, expire, resetWork]);

  async function login(body) {
    const session = await api('auth/login', { method: 'POST', body });
    generation.current++;
    resetWork();
    setIdentity(session);
  }
  async function logout() {
    await api('auth/logout', { method: 'POST' });
    expire();
  }
  return <Context.Provider value={{ identity, setIdentity, config, status, login, logout, work, setWork, resetWork }}>{children}</Context.Provider>;
}

export const useAuth = () => useContext(Context);
