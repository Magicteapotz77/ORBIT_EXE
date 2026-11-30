import { api } from '../api.js';
import { escape as esc, logo, field, bindPasswordButtons, validateForm } from '../components.js';
const alertBox = () => '<p id="feedback" role="alert" class="feedback" hidden></p>';
export function renderAuth(register, { root, config, feedback, go, setIdentity }) {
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
      else { setIdentity(result); go('dashboard'); }
    } catch (error) { feedback(error.status ? error.message : 'Không thể kết nối máy chủ. Vui lòng thử lại.'); }
    finally { button.disabled = false; button.innerHTML = original; formEl.removeAttribute('aria-busy'); }
  };
}
