import { api } from './api.js';
import { permittedGroups, resolveRoute } from './routes.js';
import { escape as esc, logo, field, tile, bindPasswordButtons, validateForm } from './components.js';
const root = document.querySelector('#app');
let identity = null, config, generation = 0;
const money = n => `${Number(n).toLocaleString('vi-VN')} ₫`;
const date = n => new Date(n).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
const alertBox = () => '<p id="feedback" role="alert" class="feedback" hidden></p>';
function go(route) { if (location.hash === `#${route}`) navigate(); else location.hash = route; }
function feedback(message, success = false) {
  const box = document.querySelector('#feedback');
  if (box) { box.textContent = message; box.hidden = false; box.classList.toggle('success', success); }
}
function renderAuth(register) {
  document.title = `${register ? 'Đăng ký cửa hàng' : 'Đăng nhập'} | ORBIT`;
  const form = `<div class="auth-card"><div class="auth-heading">${register ? '<div class="steps"><b>1</b> Tài khoản chủ sở hữu <span></span><b>2</b> Cửa hàng</div>' : logo()}<span class="badge">${register ? 'KHỞI TẠO KHÔNG GIAN LÀM VIỆC' : 'Không gian làm việc ORBIT'}</span><h1>${register ? 'Đăng ký tài khoản & cửa hàng' : 'Đăng nhập hệ thống ORBIT'}</h1><p>${register ? 'Một tài khoản chủ sở hữu. Một cửa hàng.' : 'Hệ thống quản lý vận hành bán lẻ'}</p></div>
  ${alertBox()}<form id="access-form" novalidate>
  ${register ? '<h2 class="section-title">1. Thông tin tài khoản chủ sở hữu</h2>' : ''}
  ${field('email', register ? 'Email đăng ký quản trị' : 'Email đăng nhập', 'email', 'autocomplete="username" maxlength="190" placeholder="ban@cuahang.vn"')}
  ${field('password', register ? 'Mật khẩu khởi tạo' : 'Mật khẩu truy cập', 'password', `autocomplete="${register ? 'new-password' : 'current-password'}"`)}
  ${register ? `${field('confirmPassword', 'Xác nhận mật khẩu', 'password', 'autocomplete="new-password"')}<h2 class="section-title">2. Thiết lập cửa hàng ban đầu</h2>${field('storeName', 'Tên cửa hàng bán lẻ', 'text', 'autocomplete="organization" maxlength="160" placeholder="Nhập tên cửa hàng"')}<div class="field"><label for="businessType">Loại hình kinh doanh <span class="required">*</span></label><select required id="businessType" name="businessType"><option value="">Chọn loại hình kinh doanh</option>${(config?.businessTypes || []).map(t => `<option value="${esc(t.code)}">${esc(t.label)}</option>`).join('')}</select><span class="field-error" id="businessType-error"></span></div><p class="hint">Tài khoản, cửa hàng, quyền chủ sở hữu và thiết lập được khởi tạo cùng nhau.</p>` : ''}
  <button class="primary wide" id="submit" ${register && !config?.businessTypes?.length ? 'disabled' : ''}>${register ? 'Khởi tạo Cửa hàng & Đăng ký' : 'Đăng nhập vào hệ thống'} <span aria-hidden="true">→</span></button></form>
  <p class="auth-switch">${register ? 'Đã có tài khoản ORBIT?' : 'Chưa có cửa hàng trên ORBIT?'} <a href="#${register ? 'login' : 'register'}">${register ? 'Đăng nhập ngay' : 'Đăng ký tạo Cửa hàng mới →'}</a></p></div>`;
  root.innerHTML = `<main id="main" class="auth ${register ? 'registration' : 'signin'}">${register ? `<aside class="intro">${logo()}<span class="eyebrow">KHÔNG GIAN BÁN LẺ CỦA BẠN</span><h1>Bắt đầu quản lý bán lẻ thông minh cùng <em>ORBIT</em></h1><p>Khởi tạo tài khoản chủ cửa hàng và thiết lập điểm bán chỉ trong một bước duy nhất.</p><div class="benefits"><div><b>▣</b><section><h2>Bán hàng tập trung</h2><p>Kết nối danh mục, khách hàng và giao dịch trong cùng cửa hàng.</p></section></div><div><b>▦</b><section><h2>Theo dõi tồn kho</h2><p>Dữ liệu hàng hóa được phân tách theo cửa hàng.</p></section></div><div><b>◇</b><section><h2>Phân quyền rõ ràng</h2><p>Không gian riêng cho chủ cửa hàng và nhân viên bán hàng.</p></section></div></div><p class="intro-note">ORBIT Retail Management System<br><small>Thiết lập ban đầu • Account Access & Store Setup</small></p></aside>` : ''}<section class="form-column">${form}<footer>ORBIT Retail <span>•</span> Asia/Ho_Chi_Minh</footer></section></main>`;
  if (register && !config?.businessTypes?.length) feedback('Chưa có danh sách loại hình kinh doanh được phê duyệt. Vui lòng liên hệ quản trị hệ thống.');
  if (!register && sessionStorage.getItem('orbit-registered')) { feedback('Đăng ký thành công. Vui lòng đăng nhập.', true); sessionStorage.removeItem('orbit-registered'); }
  bindPasswordButtons(root);
  const formEl = document.querySelector('#access-form');
  formEl.oninput = e => {
    const error = formEl.querySelector(`#${e.target.id}-error`);
    if (error) { error.textContent = ''; e.target.setAttribute('aria-invalid', 'false'); }
  };
  formEl.onsubmit = async e => {
    e.preventDefault(); if (!validateForm(formEl)) return;
    const button = document.querySelector('#submit'); const original = button.innerHTML;
    button.disabled = true; button.textContent = 'Đang xử lý…'; formEl.setAttribute('aria-busy', 'true');
    const body = Object.fromEntries(new FormData(formEl)); delete body.confirmPassword;
    try {
      const result = await api(`auth/${register ? 'register' : 'login'}`, { method: 'POST', body });
      formEl.reset();
      if (register) { sessionStorage.setItem('orbit-registered', '1'); go('login'); }
      else { identity = result; go('dashboard'); }
    } catch (error) { feedback(error.status ? error.message : 'Không thể kết nối máy chủ. Vui lòng thử lại.'); }
    finally { button.disabled = false; button.innerHTML = original; formEl.removeAttribute('aria-busy'); }
  };
}
function shell(content, route) {
  const owner = identity.role === 'OWNER';
  root.innerHTML = `<div class="workspace"><aside class="sidebar" id="sidebar">${logo()}<span class="sidebar-role">${identity.role}</span><nav aria-label="Điều hướng chính"><p>TỔNG QUAN</p><a href="#dashboard" ${route === 'dashboard' ? 'aria-current="page"' : ''}>◫ <span>Tổng quan</span></a>${permittedGroups(identity.role).map(g => `<p>${g.title}</p>${g.items.map(([id, name, icon]) => `<a href="#${id}" ${route === id ? 'aria-current="page"' : ''}><span aria-hidden="true">${icon}</span> ${name}</a>`).join('')}`).join('')}</nav><div class="sidebar-foot"><i></i> Asia/Ho_Chi_Minh</div></aside>
  <div class="workspace-body"><header class="topbar"><button id="menu" class="menu-toggle" aria-label="Mở điều hướng" aria-controls="sidebar" aria-expanded="false">☰</button><div class="store-heading"><strong>${esc(identity.store.name)}</strong><small>Hệ thống bán lẻ</small></div><span class="badge">${owner ? 'Chủ cửa hàng' : 'Nhân viên'} (${identity.role})</span><span class="user-email">${esc(identity.user.email)}</span><button id="logout" class="logout">↪ Đăng xuất</button></header><main id="main" tabindex="-1" class="dashboard">${alertBox()}${content}</main></div></div>`;
  document.querySelector('#menu').onclick = e => { const open = document.querySelector('#sidebar').classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', String(open)); };
  document.querySelector('#logout').onclick = async e => {
    e.currentTarget.disabled = true;
    try { await api('auth/logout', { method: 'POST' }); identity = null; go('login'); }
    catch { feedback('Chưa thể kết thúc phiên. Vui lòng thử đăng xuất lại.'); e.target.disabled = false; }
  };
}
async function renderDashboard(route, version) {
  const owner = identity.role === 'OWNER';
  shell(`<section class="welcome ${owner ? '' : 'staff-welcome'}"><div><span class="eyebrow">${owner ? 'KHÔNG GIAN CHỦ CỬA HÀNG' : 'STAFF • KHÔNG GIAN BÁN HÀNG'}</span><h1>${owner ? 'Tổng quan hoạt động kinh doanh' : 'Bàn làm việc Nhân viên bán hàng'}</h1><p>${owner ? 'Theo dõi cửa hàng và truy cập các chức năng quản lý được cấp quyền.' : 'Chào mừng bạn! Các công cụ bán hàng và tra cứu nằm trong menu điều hướng.'}</p></div><a class="primary" href="#SCR04">＋ Bán hàng mới (POS)</a></section><div id="dashboard-data" aria-live="polite"><p class="loading" role="status">Đang tải tổng quan cửa hàng…</p></div>`, route);
  try {
    const data = await api('dashboard'); if (generation !== version) return;
    document.querySelector('#dashboard-data').innerHTML = `<section class="tiles" aria-label="Tóm tắt cửa hàng">${tile('MẶT HÀNG ĐANG BÁN', data.summary.products, 'Sản phẩm đang hoạt động')}${tile('LÔ HÀNG CÒN TỒN', data.summary.batches, 'Lô có số lượng khả dụng')}${tile('KHÁCH HÀNG', data.summary.customers, 'Hồ sơ trong cửa hàng')}${owner ? tile('DOANH THU THỰC NHẬN', money(data.finance.revenue), 'Toàn thời gian • Chỉ đơn PAID', true) : tile('QUYỀN TRUY CẬP', 'Bán hàng', 'Tra cứu sản phẩm, tồn kho & khách hàng', true)}</section>
    <div class="dashboard-grid"><section class="panel"><h2>${owner ? 'Giao dịch gần nhất' : 'Công cụ bán hàng & tra cứu'}</h2>${owner ? `<p class="muted">Giao dịch thuộc cửa hàng hiện tại • Toàn thời gian</p><div class="table-scroll"><table><thead><tr><th>Mã đơn</th><th>Thời gian</th><th>Thanh toán</th><th>Tổng tiền</th><th>Trạng thái</th></tr></thead><tbody>${data.recentSales.length ? data.recentSales.map(s => `<tr><td>#${s.id}</td><td>${date(s.paidAt)}</td><td>${s.paymentMethod === 'CASH' ? 'Tiền mặt' : 'Chuyển khoản'}</td><td>${money(s.netTotal)}</td><td><span class="badge">${esc(s.status)}</span></td></tr>`).join('') : '<tr><td colspan="5" class="empty">Chưa có giao dịch nào.</td></tr>'}</tbody></table></div>` : `<p class="muted">Chọn chức năng được cấp quyền để bắt đầu.</p><div class="quick-links">${permittedGroups('STAFF')[0].items.map(([id, name, icon]) => `<a href="#${id}"><span>${icon}</span><strong>${name}</strong><small>${id} →</small></a>`).join('')}</div>`}</section>
    <aside class="panel"><h2>Không gian cửa hàng</h2><div class="store-card"><span class="store-icon">▱</span><div><strong>${esc(data.store.name)}</strong><small>${esc(config?.businessTypes?.find(t => t.code === data.store.businessType)?.label || data.store.businessType)}</small></div></div><dl><dt>Vai trò hiện tại</dt><dd>${owner ? 'Chủ cửa hàng' : 'Nhân viên'}</dd><dt>Múi giờ</dt><dd>Asia/Ho_Chi_Minh</dd><dt>Trạng thái</dt><dd><span class="status-dot"></span> Đang hoạt động</dd></dl><p class="hint">${owner ? 'Quản lý cửa hàng và các mục tài chính từ menu điều hướng.' : 'Chỉ các chức năng được cấp quyền mới xuất hiện trong menu.'}</p></aside></div>
    ${owner ? '<section class="panel available"><h2>Các chỉ số bổ sung</h2><p class="muted">Chi phí, lợi nhuận, xu hướng doanh thu và cảnh báo hạn dùng sẽ được kết nối khi mô-đun tương ứng sẵn sàng.</p></section>' : ''}`;
  } catch (error) {
    if (generation !== version) return;
    if (error.status === 401) { identity = null; go('login'); return; }
    document.querySelector('#dashboard-data').innerHTML = '<div class="panel"><p role="alert">Không thể tải tổng quan cửa hàng.</p><button class="primary" id="retry">Thử lại</button></div>';
    document.querySelector('#retry').onclick = () => navigate();
  }
}
async function navigate() {
  const version = ++generation;
  const route = resolveRoute(location.hash, identity);
  if (['login', 'register'].includes(route)) { renderAuth(route === 'register'); return; }
  document.title = 'Tổng quan | ORBIT';
  if (route === 'dashboard') { await renderDashboard(route, version); return; }
  const item = permittedGroups(identity.role).flatMap(g => g.items).find(i => i[0] === route);
  shell(`<section class="panel route-boundary"><span class="eyebrow">${esc(item?.[0] || 'QUYỀN TRUY CẬP')}</span><h1>${route === 'forbidden' ? 'Bạn không có quyền truy cập trang này' : esc(item[1])}</h1><p>${route === 'forbidden' ? 'Vui lòng sử dụng các chức năng được cấp quyền trong menu.' : 'Chức năng này chưa được kết nối trong phiên bản hiện tại.'}</p><a class="primary" href="#dashboard">← Về tổng quan</a></section>`, route);
}
async function start() {
  try {
    [config, identity] = await Promise.all([api('auth/config'), api('auth/me').catch(e => { if (e.status === 401) return null; throw e; })]);
    window.addEventListener('hashchange', () => navigate());
    window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
    window.addEventListener('focus', async () => {
      if (!identity) return;
      try { const fresh = await api('auth/me'); if (fresh.role !== identity.role || fresh.store.id !== identity.store.id) { identity = fresh; await navigate(); } }
      catch (e) { if (e.status === 401) { identity = null; await navigate(); } }
    });
    await navigate();
  } catch { root.innerHTML = '<main id="main" class="loading"><p role="alert">Không thể kết nối máy chủ ORBIT.</p><button id="reload" class="primary">Thử lại</button></main>'; document.querySelector('#reload').onclick = () => location.reload(); }
}
start();
