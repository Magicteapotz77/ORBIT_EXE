import { api } from '../api.js';
import { escape as esc, logo, field, bindPasswordButtons, validateForm } from '../components.js';
const alertBox = () => '<p id="feedback" role="alert" class="feedback" hidden></p>';

// Mỗi loại hình có bộ gợi ý riêng để người đăng ký nhìn thấy khác biệt trước khi tạo cửa hàng.
const BUSINESS_PROFILES = {
  GROCERY: { icon: '🛒', desc: 'Quản lý hàng tiêu dùng nhanh, thực phẩm đóng gói và nhiều mặt hàng bán lẻ có vòng quay cao.', categories: ['Thực phẩm', 'Đồ uống', 'Hóa mỹ phẩm', 'Đồ gia dụng nhỏ'], fields: ['Thương hiệu', 'Dung tích / Khối lượng', 'Đơn vị đóng gói', 'Mã vạch'], flow: 'Nhập hàng theo lô • Bán theo đơn vị • Theo dõi tồn kho thường xuyên' },
  FASHION: { icon: '👕', desc: 'Quản lý sản phẩm có nhiều lựa chọn về kích cỡ, màu sắc và kiểu dáng.', categories: ['Áo', 'Quần', 'Giày dép', 'Túi / Phụ kiện'], fields: ['Size', 'Màu sắc', 'Chất liệu', 'Bộ sưu tập'], flow: 'Biến thể theo size và màu • SKU riêng cho từng biến thể' },
  COSMETICS: { icon: '💄', desc: 'Quản lý mỹ phẩm, sản phẩm chăm sóc da, tóc và cơ thể theo thương hiệu, dòng sản phẩm.', categories: ['Chăm sóc da', 'Trang điểm', 'Chăm sóc tóc', 'Chăm sóc cơ thể'], fields: ['Thương hiệu', 'Dòng sản phẩm', 'Dung tích / Khối lượng', 'Loại da / Nhu cầu'], flow: 'Phân nhóm theo thương hiệu • Quản lý dung tích và phiên bản sản phẩm' },
  BOOKS_STATIONERY: { icon: '📚', desc: 'Quản lý sách, dụng cụ học tập và vật tư văn phòng theo mã, tác giả hoặc nhà xuất bản.', categories: ['Sách', 'Vở / Giấy', 'Dụng cụ học tập', 'Văn phòng phẩm'], fields: ['ISBN / Mã xuất bản', 'Tác giả', 'Nhà xuất bản', 'Quy cách'], flow: 'Tra cứu theo mã sách • Phân loại theo chủ đề và nhà xuất bản' },
  HOUSEHOLD: { icon: '🏠', desc: 'Quản lý vật dụng gia đình, đồ dùng nhà bếp và thiết bị sinh hoạt theo chất liệu, kích thước.', categories: ['Nhà bếp', 'Dọn dẹp', 'Trang trí', 'Thiết bị gia đình'], fields: ['Chất liệu', 'Kích thước', 'Màu sắc', 'Công suất / Quy cách'], flow: 'Phân loại theo công năng • Theo dõi kích thước và quy cách' },
  FOOD_BEVERAGE: { icon: '🍜', desc: 'Quản lý món ăn, đồ uống, topping và các lựa chọn thêm trong quá trình bán hàng.', categories: ['Món ăn', 'Đồ uống', 'Topping', 'Combo'], fields: ['Size / Khẩu phần', 'Topping', 'Mức đường / đá', 'Nhóm thực đơn'], flow: 'Tùy chọn món • Quản lý size và topping • Bán theo combo' },
  ELECTRONICS: { icon: '🔌', desc: 'Quản lý thiết bị, linh kiện và phụ kiện theo model, thông số kỹ thuật và bảo hành.', categories: ['Thiết bị', 'Linh kiện', 'Phụ kiện', 'Cáp / Sạc'], fields: ['Thương hiệu', 'Model', 'Thông số kỹ thuật', 'Thời hạn bảo hành'], flow: 'Tra cứu theo model • Quản lý thông số và phụ kiện tương thích' },
  OTHER: { icon: '🏪', desc: 'Tùy chỉnh danh mục và thông tin sản phẩm theo mô hình kinh doanh riêng của cửa hàng.', categories: ['Danh mục 1', 'Danh mục 2', 'Danh mục 3'], fields: ['Thuộc tính 1', 'Thuộc tính 2', 'Mã nội bộ', 'Ghi chú'], flow: 'Tự tạo danh mục • Linh hoạt tùy chỉnh thông tin sản phẩm' }
};

export function renderAuth(register, { root, config, feedback, go, setIdentity }) {
  document.title = `${register ? 'Đăng ký cửa hàng' : 'Đăng nhập'} | ORBIT`;
  const types = config?.businessTypes || [];
  const businessPicker = register ? `
    <h2 class="section-title">3. Chọn mô hình kinh doanh</h2>
    <p class="business-intro">Mỗi mô hình có cách tổ chức danh mục và thông tin sản phẩm khác nhau. Chọn mô hình gần nhất với cửa hàng của bạn; bạn có thể điều chỉnh lại sau khi đăng ký.</p>
    <input type="hidden" id="businessType" name="businessType" required>
    <div class="business-type-grid" role="group" aria-label="Chọn loại hình kinh doanh">
      ${types.map(t => { const p = BUSINESS_PROFILES[t.code] || BUSINESS_PROFILES.OTHER; return `<button type="button" class="business-type-card" data-business-type="${esc(t.code)}" aria-pressed="false"><span class="business-type-icon" aria-hidden="true">${p.icon}</span><strong>${esc(t.label)}</strong><small>${esc(p.desc)}</small><span class="business-card-action">Chọn mô hình</span></button>`; }).join('')}
    </div>
    <span class="field-error" id="businessType-error"></span>
    <section id="business-preview" class="business-preview" hidden aria-live="polite"></section>
  ` : '';
  const form = `<div class="auth-card"><div class="auth-heading">${register ? '<div class="steps"><b>1</b> Tài khoản chủ sở hữu <span></span><b>2</b> Cửa hàng</div>' : logo()}<span class="badge">${register ? 'KHỞI TẠO KHÔNG GIAN LÀM VIỆC' : 'Không gian làm việc ORBIT'}</span><h1>${register ? 'Đăng ký tài khoản & cửa hàng' : 'Đăng nhập hệ thống ORBIT'}</h1><p>${register ? 'Thiết lập không gian quản lý phù hợp với mô hình kinh doanh của bạn.' : 'Hệ thống quản lý vận hành bán lẻ'}</p></div>
  ${alertBox()}<form id="access-form" novalidate>
  ${register ? '<h2 class="section-title">1. Thông tin tài khoản chủ sở hữu</h2>' : ''}
  ${field('email', register ? 'Email đăng ký quản trị' : 'Email đăng nhập', 'email', 'autocomplete="username" maxlength="190" placeholder="ban@cuahang.vn"')}
  ${field('password', register ? 'Mật khẩu khởi tạo' : 'Mật khẩu truy cập', 'password', `autocomplete="${register ? 'new-password' : 'current-password'}"`)}
  ${register ? `${field('confirmPassword', 'Xác nhận mật khẩu', 'password', 'autocomplete="new-password"')}<h2 class="section-title">2. Thông tin cửa hàng</h2>${field('storeName', 'Tên cửa hàng bán lẻ', 'text', 'autocomplete="organization" maxlength="160" placeholder="Nhập tên cửa hàng"')}${businessPicker}<p class="hint">Tài khoản, cửa hàng, quyền chủ sở hữu và thiết lập ban đầu được khởi tạo cùng nhau.</p>` : ''}
  <button class="primary wide" id="submit" ${register && !types.length ? 'disabled' : ''}>${register ? 'Khởi tạo Cửa hàng & Đăng ký' : 'Đăng nhập vào hệ thống'} <span aria-hidden="true">→</span></button></form>
  <p class="auth-switch">${register ? 'Đã có tài khoản ORBIT?' : 'Chưa có cửa hàng trên ORBIT?'} <a href="#${register ? 'login' : 'register'}">${register ? 'Đăng nhập ngay' : 'Đăng ký tạo Cửa hàng mới →'}</a></p></div>`;
  root.innerHTML = `<main id="main" class="auth ${register ? 'registration' : 'signin'}">${register ? `<aside class="intro">${logo()}<span class="eyebrow">KHÔNG GIAN BÁN LẺ CỦA BẠN</span><h1>Bắt đầu quản lý bán lẻ thông minh cùng <em>ORBIT</em></h1><p>Khởi tạo tài khoản chủ cửa hàng và thiết lập điểm bán phù hợp với mô hình kinh doanh.</p><div class="benefits"><div><b>▣</b><section><h2>Danh mục theo ngành hàng</h2><p>Gợi ý cách phân loại và thuộc tính sản phẩm theo mô hình cửa hàng.</p></section></div><div><b>▦</b><section><h2>Quản lý hàng hóa phù hợp</h2><p>Thiết lập ban đầu phù hợp với cách bán và quản lý sản phẩm.</p></section></div><div><b>◇</b><section><h2>Điều chỉnh linh hoạt</h2><p>Có thể thay đổi loại hình và cấu hình sau khi đăng ký.</p></section></div></div><p class="intro-note">ORBIT Retail Management System<br><small>Thiết lập ban đầu • Account Access & Store Setup</small></p></aside>` : ''}<section class="form-column">${form}<footer>ORBIT Retail <span>•</span> Asia/Ho_Chi_Minh</footer></section></main>`;
  if (register && !types.length) feedback('Chưa có danh sách loại hình kinh doanh được phê duyệt. Vui lòng liên hệ quản trị hệ thống.');
  if (!register && sessionStorage.getItem('orbit-registered')) { feedback('Đăng ký thành công. Vui lòng đăng nhập.', true); sessionStorage.removeItem('orbit-registered'); }
  bindPasswordButtons(root);
  const formEl = root.querySelector('#access-form');
  if (register) {
    const hiddenType = root.querySelector('#businessType');
    const preview = root.querySelector('#business-preview');
    root.querySelectorAll('[data-business-type]').forEach(card => card.addEventListener('click', () => {
      const code = card.dataset.businessType;
      const type = types.find(item => item.code === code);
      const profile = BUSINESS_PROFILES[code] || BUSINESS_PROFILES.OTHER;
      hiddenType.value = code;
      root.querySelectorAll('[data-business-type]').forEach(item => {
        const selected = item === card;
        item.classList.toggle('selected', selected);
        item.setAttribute('aria-pressed', String(selected));
      });
      root.querySelector('#businessType-error').textContent = '';
      preview.hidden = false;
      preview.innerHTML = `<div class="business-preview-heading"><span>${profile.icon}</span><div><small>CẤU HÌNH GỢI Ý CHO</small><h3>${esc(type?.label || code)}</h3></div></div><p>${esc(profile.desc)}</p><div class="business-preview-columns"><div><strong>Danh mục gợi ý</strong><div class="business-tags">${profile.categories.map(x => `<span>${esc(x)}</span>`).join('')}</div></div><div><strong>Thông tin sản phẩm phù hợp</strong><div class="business-tags">${profile.fields.map(x => `<span>${esc(x)}</span>`).join('')}</div></div></div><div class="business-flow"><b>Quy trình gợi ý:</b> ${esc(profile.flow)}</div><small class="business-note">Đây là cấu hình gợi ý ban đầu. Bạn có thể tùy chỉnh danh mục và thông tin sản phẩm trong phần quản lý cửa hàng sau khi đăng ký.</small>`;
    }));
  }
  formEl.oninput = e => {
    const error = formEl.querySelector(`#${e.target.id}-error`);
    if (error) { error.textContent = ''; e.target.setAttribute('aria-invalid', 'false'); }
  };
  formEl.onsubmit = async e => {
    e.preventDefault(); if (!validateForm(formEl)) return;
    const button = root.querySelector('#submit'); const original = button.innerHTML;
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
