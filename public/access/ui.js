// Shared, escaped visual primitives. Screen modules own data and event handlers.
import { escape as esc } from './components.js';
export { esc };
export const money = n => n === null || n === undefined ? '—' : `${Number(n).toLocaleString('vi-VN')} VNĐ`;
export const qty = n => Number(n || 0).toLocaleString('vi-VN', { maximumFractionDigits: 3 });
export const date = n => n ? new Date(n).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false }) : '—';
export const day = n => n ? new Date(n).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';
const paths = {
  box: '<path d="M3 7l9-4 9 4-9 4-9-4zm0 0v10l9 4 9-4V7M12 11v10"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M16 16l5 5"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0112 0v3M16 5a3 3 0 010 6m1 4a6 6 0 014 6"/>',
  chart: '<path d="M3 3v18h18M7 16v-5m5 5V7m5 9v-8"/>',
  receipt: '<path d="M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2V3zm4 6h6m-6 4h6"/>',
  store: '<path d="M3 9l2-6h14l2 6M3 9h18M5 9v12h14V9M9 21v-7h6v7"/>',
  shield: '<path d="M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3zM8 12l3 3 5-6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  edit: '<path d="M14 5l5 5M4 20l5-1L21 7l-4-4L5 15l-1 5z"/>',
  download: '<path d="M12 3v12m-5-5l5 5 5-5M4 17v4h16v-4"/>',
  warning: '<path d="M12 3L2 21h20L12 3zm0 6v5m0 3v1"/>',
  arrow: '<path d="M4 12h16m-6-6l6 6-6 6"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
};
export const icon = name => `<svg class="ui-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.box}</svg>`;
export function button(label, { id = '', icon: glyph, variant = '', href, disabled = false, attrs = '', type = 'button' } = {}) {
  const content = `${glyph ? icon(glyph) : ''}<span>${label}</span>`;
  return href ? `<a class="ui-button ${variant}" href="${esc(href)}" ${attrs}>${content}</a>` : `<button type="${type}" ${id ? `id="${id}"` : ''} class="ui-button ${variant}" ${disabled ? 'disabled' : ''} ${attrs}>${content}</button>`;
}
export const badge = (label, variant = '') => `<span class="ui-badge ${variant}">${esc(label)}</span>`;
export function pageHeader(title, subtitle, actions = '', group = '') {
  return `<div class="breadcrumbs"><a href="#dashboard">Tổng quan</a>${group ? ` <span>›</span> ${esc(group)}` : ''} <span>›</span> ${esc(title)}</div><div class="page-heading"><div><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div><div class="page-actions">${actions}</div></div>`;
}
export const panel = (title, body, { subtitle = '', actions = '', className = '' } = {}) => `<section class="ui-panel ${className}"><header class="panel-heading"><div><h2>${title}</h2>${subtitle ? `<p>${subtitle}</p>` : ''}</div>${actions}</header>${body}</section>`;
export const metrics = values => `<section class="metrics" aria-label="Tóm tắt">${values.map(v => `<article class="metric ${v.dark ? 'dark' : ''}"><span class="metric-icon">${icon(v.icon || 'chart')}</span><span class="metric-label">${esc(v.label)}</span><strong>${esc(v.value ?? '—')}</strong><small>${esc(v.note || 'Chưa có dữ liệu tổng hợp')}</small></article>`).join('')}</section>`;
export function control(name, label, { type = 'text', value = '', required = false, options, disabled = false, hint = '', attrs = '', placeholder = '' } = {}) {
  const common = `id="${name}" name="${name}" ${required ? 'required' : ''} ${disabled ? 'disabled' : ''} ${attrs}`;
  let input;
  if (options) input = `<select ${common}>${options.map(o => `<option value="${esc(o.value)}" ${String(o.value) === String(value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
  else if (type === 'textarea') input = `<textarea ${common} rows="3" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`;
  else input = `<input ${common} type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}">`;
  return `<div class="ui-field"><label for="${name}">${esc(label)}${required ? ' <span class="required">*</span>' : ''}</label>${input}${hint ? `<small>${esc(hint)}</small>` : ''}</div>`;
}
export const options = (rows, label, blank = 'Chọn…') => [{ value: '', label: blank }, ...rows.map(r => ({ value: r.id, label: label(r) }))];
export const notice = (title, message, variant = '') => `<aside class="ui-notice ${variant}">${icon(variant === 'error' ? 'warning' : 'shield')}<div><strong>${esc(title)}</strong><p>${esc(message)}</p></div></aside>`;
export const unavailable = (message = 'API cho chức năng này chưa được kết nối.') => `<div class="unavailable-state">${icon('clock')}<span>${esc(message)}</span></div>`;
export const empty = (title = 'Chưa có dữ liệu', message = 'Dữ liệu thuộc cửa hàng hiện tại sẽ xuất hiện tại đây.') => `<div class="empty-state">${icon('box')}<strong>${esc(title)}</strong><p>${esc(message)}</p></div>`;
export const skeletonRows = (count = 4) => `<div class="skeleton-rows" role="status" aria-label="Đang tải dữ liệu">${'<div class="skeleton-row"></div>'.repeat(count)}</div>`;
export function table(headers, rows, { caption = '', emptyTitle, emptyMessage } = {}) {
  return `<div class="data-table-wrap"><table class="data-table">${caption ? `<caption class="sr-only">${esc(caption)}</caption>` : ''}<thead><tr>${headers.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map(row => `<tr>${row.map(c => `<td>${c}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${headers.length}">${empty(emptyTitle, emptyMessage)}</td></tr>`}</tbody></table></div>`;
}
export function paginator(count, page = 1, size = 8) {
  const pages = Math.max(1, Math.ceil(count / size));
  return `<div class="pagination"><span>${count ? `${(page - 1) * size + 1}–${Math.min(page * size, count)} trên ${count}` : '0 kết quả'}</span><div>${button('‹', { attrs: 'data-page="prev" aria-label="Trang trước"', disabled: page <= 1, variant: 'ghost' })}<span>Trang ${page} / ${pages}</span>${button('›', { attrs: 'data-page="next" aria-label="Trang sau"', disabled: page >= pages, variant: 'ghost' })}</div></div>`;
}
export const search = (placeholder, id = 'screen-search') => `<label class="search-control">${icon('search')}<span class="sr-only">${esc(placeholder)}</span><input id="${id}" type="search" placeholder="${esc(placeholder)}" autocomplete="off"></label>`;
export const filters = content => `<div class="filters">${content}</div>`;
export function chartFrame(title, label = 'Chưa có nguồn dữ liệu tổng hợp', type = 'line') {
  return `<figure class="chart-frame" aria-label="${esc(title)}"><div class="chart-grid ${type}"><span>${icon('chart')}${esc(label)}</span></div><figcaption>${esc(title)}</figcaption></figure>`;
}
export function flash(message, error = false) {
  const node = document.querySelector('dialog[open] [data-modal-feedback]') || document.querySelector('#screen-feedback') || document.querySelector('#feedback');
  if (node) { node.hidden = false; node.textContent = message; node.className = error ? 'feedback' : 'feedback success'; node.scrollIntoView({ block: 'nearest' }); }
}
export async function submit(form, operation) {
  if (!form.reportValidity()) return;
  const buttons = [...form.querySelectorAll('button[type="submit"]')];
  buttons.forEach(b => { b.disabled = true; b.dataset.label = b.innerHTML; b.textContent = 'Đang lưu…'; });
  form.setAttribute('aria-busy', 'true');
  try { await operation(Object.fromEntries(new FormData(form))); }
  catch (e) { flash(e.status ? e.message : 'Không thể kết nối máy chủ. Vui lòng thử lại.', true); }
  finally { form.removeAttribute('aria-busy'); buttons.forEach(b => { b.disabled = false; b.innerHTML = b.dataset.label; }); }
}
export function openModal(title, content, { drawer = false, onMount } = {}) {
  document.querySelector('#screen-dialog')?.close(); document.querySelector('#screen-dialog')?.remove();
  const dialog = document.createElement('dialog'); dialog.id = 'screen-dialog'; dialog.className = `ui-modal ${drawer ? 'drawer' : ''}`;
  dialog.innerHTML = `<div class="modal-heading"><h2 id="dialog-title">${esc(title)}</h2>${button('×', { attrs: 'data-close aria-label="Đóng hộp thoại"', variant: 'ghost' })}</div><div class="modal-body"><p class="feedback" data-modal-feedback role="alert" hidden></p>${content}</div>`;
  dialog.setAttribute('aria-labelledby', 'dialog-title'); document.body.append(dialog);
  const previous = document.activeElement;
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { dialog.remove(); if (previous?.isConnected) previous.focus(); }, { once: true });
  dialog.showModal(); onMount?.(dialog); return dialog;
}
export function bindPagination(root, state, draw, total, size = 8) {
  root.querySelectorAll('[data-page]').forEach(b => b.onclick = () => { state.page = Math.max(1, Math.min(Math.ceil(total / size), state.page + (b.dataset.page === 'next' ? 1 : -1))); draw(); });
}
export const feedbackRegion = () => '<p id="screen-feedback" role="alert" class="feedback" hidden></p>';
