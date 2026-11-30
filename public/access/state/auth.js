import { api } from '../api.js';
export const authState = {
  identity: null,
  config: null,
  async initialize() {
    [this.config, this.identity] = await Promise.all([
      api('auth/config'), api('auth/me').catch(e => { if (e.status === 401) return null; throw e; })
    ]);
  },
  async refresh() { this.identity = await api('auth/me'); return this.identity; },
  async logout() { await api('auth/logout', { method: 'POST' }); this.identity = null; }
};
