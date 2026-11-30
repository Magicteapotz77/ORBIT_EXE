import { authState } from './state/auth.js';
import { workspace } from './state/workspace.js';
import { resolveRoute } from './routes.js';
import { screenRegistry } from './registry.js';
import { renderProtected } from './layouts/protected.js';
import { render as register } from './screens/scr01-register.js';
import { render as login } from './screens/scr02-login.js';
import { renderDashboard } from './screens/scr03-dashboard.js';
import { pageHeader, panel, button, notice } from './ui.js';

const root = document.querySelector('#app');
document.querySelector('.skip').onclick = e => { e.preventDefault(); const main = document.querySelector('#main'); main?.setAttribute('tabindex', '-1'); main?.focus(); };
let generation = 0, controller;
const setIdentity = value => { authState.identity = value; };
function go(route) { if (location.hash === `#${route}`) navigate(); else location.hash = route; }
function feedback(message, success = false) {
  const box = document.querySelector('#feedback') || document.querySelector('#screen-feedback');
  if (box) { box.textContent = message; box.hidden = false; box.classList.toggle('success', success); }
}
function expire() { controller?.abort(); setIdentity(null); workspace.reset(); go('login'); }
async function logout() { await authState.logout(); workspace.reset(); go('login'); }
function shell(content, route) { renderProtected(root, authState.identity, content, route, logout); }
async function navigate() {
  controller?.abort(); controller = new AbortController();
  window.scrollTo({ top: 0 });
  document.querySelector('#screen-dialog')?.close();
  const version = ++generation;
  const route = resolveRoute(location.hash, authState.identity);
  const ctx = { root, identity: authState.identity, config: authState.config, feedback, go, setIdentity, workspace,
    signal: controller.signal, isCurrent: () => generation === version, shell, expire, navigate };
  if (route === 'register') return register(ctx);
  if (route === 'login') return login(ctx);
  if (route === 'forbidden') {
    document.title = 'Không có quyền truy cập | ORBIT';
    shell(panel('Bạn không có quyền truy cập trang này', '<p>Vui lòng sử dụng các chức năng được cấp quyền trong menu.</p>' + button('← Về tổng quan', { href: '#dashboard' })), route);
    return;
  }
  try {
    if (route === 'dashboard') { await renderDashboard(ctx); return; }
    const definition = screenRegistry[route];
    shell(pageHeader(definition.title, 'Đang mở màn hình…') + '<div class="loading" role="status">Đang tải giao diện…</div>', route);
    const screen = await import(definition.module);
    if (!ctx.isCurrent()) return;
    const saleId = location.hash.match(/^#\/?SCR05\/(\d+)$/)?.[1];
    if (saleId) workspace.saleId = Number(saleId);
    await screen.render(ctx);
  } catch (error) {
    if (!ctx.isCurrent() || error.name === 'AbortError') return;
    if (error.status === 401) { expire(); return; }
    shell(panel('Không thể mở màn hình', notice('Giao diện chưa tải được', 'Vui lòng thử tải lại màn hình.', 'error') + button('Thử lại', { id: 'retry-screen' })), route);
    document.querySelector('#retry-screen').onclick = navigate;
  }
}
async function start() {
  try {
    await authState.initialize();
    window.addEventListener('hashchange', navigate);
    window.addEventListener('orbit:session-expired', expire);
    window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
    window.addEventListener('focus', async () => {
      if (!authState.identity) return;
      const previous = authState.identity;
      try { const fresh = await authState.refresh(); if (fresh.role !== previous.role || fresh.store.id !== previous.store.id || fresh.user.id !== previous.user.id) { workspace.reset(); navigate(); } }
      catch (e) { if (e.status === 401) expire(); }
    });
    window.addEventListener('keydown', e => {
      if (e.key === 'F2' && authState.identity && !document.querySelector('dialog[open]')) {
        e.preventDefault(); const input = document.querySelector('#screen-search'); if (input && !input.disabled) input.focus(); else go('SCR06');
      }
    });
    await navigate();
  } catch {
    root.innerHTML = '<main id="main" class="loading"><p role="alert">Không thể kết nối máy chủ ORBIT.</p><button id="reload" class="primary">Thử lại</button></main>';
    document.querySelector('#reload').onclick = () => location.reload();
  }
}
start();
