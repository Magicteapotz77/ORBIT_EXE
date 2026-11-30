import { api } from '../api.js';
import { permittedGroups } from '../routes.js';
import { escape as esc, tile } from '../components.js';
import { money, date, metrics, panel, chartFrame, table, notice, search, empty, icon } from '../ui.js';
import { retail } from '../services/retail.js';
export async function renderDashboard({ identity, config, shell, isCurrent, go, setIdentity, navigate, signal }) {
  document.title = `${identity.role === 'OWNER' ? 'Tổng quan chủ cửa hàng' : 'Bàn làm việc nhân viên'} | ORBIT`;
  const route = "dashboard";
  const owner = identity.role === 'OWNER';
  shell(`<section class="welcome ${owner ? '' : 'staff-welcome'}"><div><span class="eyebrow">${owner ? 'KHÔNG GIAN CHỦ CỬA HÀNG' : 'STAFF • KHÔNG GIAN BÁN HÀNG'}</span><h1>${owner ? 'Tổng quan hoạt động kinh doanh' : 'Bàn làm việc Nhân viên bán hàng'}</h1><p>${owner ? 'Theo dõi cửa hàng và truy cập các chức năng quản lý được cấp quyền.' : 'Chào mừng bạn! Các công cụ bán hàng và tra cứu nằm trong menu điều hướng.'}</p></div><a class="primary" href="#SCR04">＋ Bán hàng mới (POS)</a></section><div id="dashboard-data" aria-live="polite"><p class="loading" role="status">Đang tải tổng quan cửa hàng…</p></div>`, route);
  try {
    const data = await api('dashboard', { signal }); if (!isCurrent()) return;
    document.querySelector('#dashboard-data').innerHTML = `<section class="tiles" aria-label="Tóm tắt cửa hàng">${tile('MẶT HÀNG ĐANG BÁN', data.summary.products, 'Sản phẩm đang hoạt động')}${tile('LÔ HÀNG CÒN TỒN', data.summary.batches, 'Lô có số lượng khả dụng')}${tile('KHÁCH HÀNG', data.summary.customers, 'Hồ sơ trong cửa hàng')}${owner ? tile('DOANH THU THỰC NHẬN', money(data.finance.revenue), 'Toàn thời gian • Chỉ đơn PAID', true) : tile('QUYỀN TRUY CẬP', 'Bán hàng', 'Tra cứu sản phẩm, tồn kho & khách hàng', true)}</section>
    <div class="dashboard-grid"><section class="panel"><h2>${owner ? 'Giao dịch gần nhất' : 'Công cụ bán hàng & tra cứu'}</h2>${owner ? `<p class="muted">Giao dịch thuộc cửa hàng hiện tại • Toàn thời gian</p><div class="table-scroll"><table><thead><tr><th>Mã đơn</th><th>Thời gian</th><th>Thanh toán</th><th>Tổng tiền</th><th>Trạng thái</th></tr></thead><tbody>${data.recentSales.length ? data.recentSales.map(s => `<tr><td>#${s.id}</td><td>${date(s.paidAt)}</td><td>${s.paymentMethod === 'CASH' ? 'Tiền mặt' : 'Chuyển khoản'}</td><td>${money(s.netTotal)}</td><td><span class="badge">${esc(s.status)}</span></td></tr>`).join('') : '<tr><td colspan="5" class="empty">Chưa có giao dịch nào.</td></tr>'}</tbody></table></div>` : `<p class="muted">Chọn chức năng được cấp quyền để bắt đầu.</p><div class="quick-links">${permittedGroups('STAFF')[0].items.map(([id, name, icon]) => `<a href="#${id}"><span>${icon}</span><strong>${name}</strong><small>${id} →</small></a>`).join('')}</div>`}</section>
    <aside class="panel"><h2>Không gian cửa hàng</h2><div class="store-card"><span class="store-icon">▱</span><div><strong>${esc(data.store.name)}</strong><small>${esc(config?.businessTypes?.find(t => t.code === data.store.businessType)?.label || data.store.businessType)}</small></div></div><dl><dt>Vai trò hiện tại</dt><dd>${owner ? 'Chủ cửa hàng' : 'Nhân viên'}</dd><dt>Múi giờ</dt><dd>Asia/Ho_Chi_Minh</dd><dt>Trạng thái</dt><dd><span class="status-dot"></span> Đang hoạt động</dd></dl><p class="hint">${owner ? 'Quản lý cửa hàng và các mục tài chính từ menu điều hướng.' : 'Chỉ các chức năng được cấp quyền mới xuất hiện trong menu.'}</p></aside></div>
    ${owner ? '<section class="panel available"><h2>Các chỉ số bổ sung</h2><p class="muted">Chi phí, lợi nhuận, xu hướng doanh thu và cảnh báo hạn dùng sẽ được kết nối khi mô-đun tương ứng sẵn sàng.</p></section>' : ''}`;
    const host = document.querySelector('#dashboard-data');
    if (owner) {
      host.querySelector('.tiles').insertAdjacentHTML('afterend', metrics([
        { label: 'LÔ HÀNG SẮP HẾT HẠN', note: 'Chưa có nguồn dữ liệu hạn dùng', icon: 'calendar' },
        { label: 'LÔ ĐÃ QUÁ HẠN SỬ DỤNG', note: 'Chưa có phân loại hạn sử dụng', icon: 'warning' },
        { label: 'GIÁ VỐN HÀNG BÁN (COGS)', note: 'Chờ API tổng hợp giá vốn snapshot', icon: 'box' },
        { label: 'LỢI NHUẬN ƯỚC TÍNH', note: 'Chưa đủ dữ liệu để tính', icon: 'chart', dark: true }
      ]));
      const grid = host.querySelector('.dashboard-grid'), recent = grid.firstElementChild;
      recent.remove();
      grid.insertAdjacentHTML('afterbegin', panel('Xu hướng Doanh thu & Dòng tiền 7 ngày gần nhất', chartFrame('Doanh thu bán hàng / Chi phí phát sinh', 'Chưa có API xu hướng theo ngày')));
      grid.insertAdjacentElement('afterend', recent);
      recent.insertAdjacentHTML('beforeend', '<a class="ui-button secondary" href="#SCR05">Xem lịch sử bán hàng →</a>');
    } else {
      host.querySelector('.dashboard-grid').insertAdjacentHTML('beforebegin', panel('Tra cứu nhanh giá bán lẻ & Tồn kệ', `${search('Nhập SKU hoặc tên sản phẩm…', 'dashboard-search')}<div id="dashboard-products" class="dashboard-product-grid" aria-live="polite">Đang tải sản phẩm…</div>`, { subtitle: 'Chỉ giá bán và số lượng khả dụng.' }));
      host.insertAdjacentHTML('beforeend', `<div class="dashboard-grid">${panel('Lịch sử ca trực hôm nay', table(['Mã hóa đơn', 'Thời gian', 'Số món', 'Thanh toán', 'Trạng thái'], [], { emptyTitle: 'Chưa có phạm vi lịch sử được cấp quyền', emptyMessage: 'Chính sách lịch sử STAFF và dữ liệu ca trực đang chờ phê duyệt.' }))}${panel('Ưu tiên xuất bán (FEFO)', notice('Chưa có cảnh báo hạn dùng', 'Ngày hết hạn và cấu hình cảnh báo chưa có trong API. Không tự phân loại lô hàng.'))}</div>`);
      try {
        const products = await retail.products(signal); if (!isCurrent()) return;
        const input = document.querySelector('#dashboard-search'), target = document.querySelector('#dashboard-products');
        const draw = () => {
          const selected = products.filter(p => p.isActive && `${p.sku} ${p.name}`.toLocaleLowerCase('vi').includes(input.value.toLocaleLowerCase('vi'))).slice(0, 4);
          target.innerHTML = selected.length ? selected.map(p => `<a class="soft-card dashboard-product" href="#SCR06"><small>${esc(p.sku)}</small><strong>${esc(p.name)}</strong><span>${money(p.sellPrice)}</span><small>Tồn khả dụng: ${p.stock} ${esc(p.unit)}</small></a>`).join('') : empty('Không tìm thấy sản phẩm');
        };
        input.oninput = draw; draw();
      } catch (error) { if (isCurrent() && error.name !== 'AbortError') document.querySelector('#dashboard-products').innerHTML = notice('Không thể tải tra cứu', 'Vui lòng mở màn hình Sản phẩm & Danh mục để thử lại.', 'error'); }
    }
  } catch (error) {
    if (!isCurrent()) return;
    if (error.status === 401) { setIdentity(null); go('login'); return; }
    document.querySelector('#dashboard-data').innerHTML = '<div class="panel"><p role="alert">Không thể tải tổng quan cửa hàng.</p><button class="primary" id="retry">Thử lại</button></div>';
    document.querySelector('#retry').onclick = () => navigate();
  }
}
