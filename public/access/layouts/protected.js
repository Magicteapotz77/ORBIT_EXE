import { logo } from '../components.js';
import { permittedGroups } from '../routes.js';
import { esc, icon, feedbackRegion } from '../ui.js';
export function renderProtected(root, identity, content, route, onLogout) {
  root.innerHTML = `<div class="workspace"><aside class="sidebar" id="sidebar">${logo()}<span class="sidebar-role">${identity.role}</span><nav aria-label="Điều hướng chính"><p>TỔNG QUAN</p><a href="#dashboard" ${route === 'dashboard' ? 'aria-current="page"' : ''}>${icon('grid')} Tổng quan</a>${permittedGroups(identity.role).map(g => `<p>${g.title}</p>${g.items.map(([id, name]) => `<a href="#${id}" ${route === id ? 'aria-current="page"' : ''}>${icon({ SCR04: 'store', SCR05: 'receipt', SCR10: 'users', SCR11: 'chart', SCR12: 'receipt', SCR13: 'chart', SCR14: 'store', SCR15: 'users', SCR16: 'receipt' }[id] || 'box')}<span>${name}</span></a>`).join('')}`).join('')}</nav><div class="sidebar-foot"><i></i> Asia/Ho_Chi_Minh</div></aside><div class="drawer-backdrop" id="nav-backdrop" hidden></div><div class="workspace-body"><header class="topbar"><button id="menu" class="menu-toggle" aria-label="Mở điều hướng" aria-controls="sidebar" aria-expanded="false">☰</button><div class="header-logo">${logo()}</div><div class="store-heading"><strong>${esc(identity.store.name)}</strong><small>Hệ thống bán lẻ</small></div><span class="badge">${identity.role === 'OWNER' ? 'Chủ cửa hàng' : 'Nhân viên'} (${identity.role})</span><a class="global-search" href="#SCR06">${icon('search')}<span>Tìm sản phẩm, SKU…</span><kbd>F2</kbd></a><span class="user-email">${esc(identity.user.email)}</span><button id="logout" class="logout">↪ Đăng xuất</button></header><main id="main" tabindex="-1" class="dashboard">${feedbackRegion()}${content}</main></div></div>`;
  const menu = root.querySelector('#menu'), sidebar = root.querySelector('#sidebar'), backdrop = root.querySelector('#nav-backdrop');
  function closeMenu() { sidebar.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); backdrop.hidden = true; }
  menu.onclick = () => { const open = sidebar.classList.toggle('open'); menu.setAttribute('aria-expanded', String(open)); backdrop.hidden = !open; };
  backdrop.onclick = closeMenu;
  root.onkeydown = e => { if (e.key === 'Escape') { closeMenu(); menu.focus(); } };
  root.querySelector('#logout').onclick = async e => {
    const button = e.currentTarget; button.disabled = true;
    try { await onLogout(); }
    catch { const box = root.querySelector('#screen-feedback'); box.hidden = false; box.textContent = 'Chưa thể kết thúc phiên. Vui lòng thử lại.'; button.disabled = false; }
  };
}
