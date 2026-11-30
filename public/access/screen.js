import { notice, button, flash } from './ui.js';
// One boundary for load/retry/expired session handling; each module owns its view/data.
export async function resourceScreen(ctx, { id, title, load, view, bind }) {
  const state = { status: load ? 'loading' : 'unavailable', data: {}, page: 1, search: '', error: '', message: '' };
  const current = () => ctx.isCurrent() && !ctx.signal.aborted;
  const draw = () => {
    if (!current()) return;
    const active = document.activeElement;
    const focus = active?.id, start = active?.selectionStart, end = active?.selectionEnd;
    const scroll = window.scrollY;
    const status = state.status === 'error' ? `${notice('Không thể tải dữ liệu', state.error, 'error')}${button('Thử tải lại', { id: 'screen-retry', icon: 'clock', variant: 'secondary' })}` : '';
    document.title = `${title} | ORBIT`;
    ctx.shell(`<div class="screen" data-screen="${id}" data-load-state="${state.status}">${status}${view(state)}</div>`, id);
    document.querySelector('#screen-retry')?.addEventListener('click', refresh);
    bind?.(document.querySelector('[data-screen]'), state, draw, refresh);
    if (state.message) flash(state.message);
    const next = focus && document.getElementById(focus);
    if (next && next.tagName === active?.tagName && !next.disabled) {
      next.focus({ preventScroll: true });
      if (typeof start === 'number' && ['text', 'search', 'tel', 'password'].includes(next.type)) next.setSelectionRange(start, end);
    }
    window.scrollTo({ top: scroll });
  };
  async function refresh() {
    if (!load || !current()) return;
    state.status = 'loading'; state.error = ''; draw();
    try { const data = await load(ctx.signal); if (!current()) return; state.data = data; state.status = 'ready'; }
    catch (e) {
      if (!current() || e.name === 'AbortError') return;
      if (e.status === 401) { ctx.expire(); return; }
      state.status = 'error'; state.error = e.status === 403 ? e.message : 'Vui lòng thử lại. Dữ liệu hiện tại chưa được cập nhật.';
    }
    draw();
  }
  draw(); if (load) await refresh();
}
