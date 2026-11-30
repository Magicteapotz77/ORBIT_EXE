import { resourceScreen } from '../screen.js';
import { retail } from '../services/retail.js';
import { esc, icon, day, pageHeader, button, metrics, panel, filters, search, table, paginator, bindPagination, control, badge, notice, openModal, submit, skeletonRows, unavailable } from '../ui.js';
export function render(ctx) {
  const owner = ctx.identity.role === 'OWNER';
  return resourceScreen(ctx, {
    id: 'SCR10', title: 'Khách hàng', load: async signal => ({ customers: await retail.customers(signal) }),
    view: state => {
      const customers = state.data.customers || [];
      const selected = customers.filter(c => `${c.name} ${c.phone || ''}`.toLocaleLowerCase('vi').includes(state.search.toLocaleLowerCase('vi')));
      state.total = selected.length;
      if (!state.selected && customers.length) state.selected = customers[0].id;
      const focus = customers.find(c => c.id === state.selected);
      return pageHeader('Quản lý Khách hàng thân thiết', owner ? 'Tra cứu và duy trì hồ sơ khách hàng của cửa hàng.' : 'Tìm khách hàng để chọn cho đơn bán mới.', owner ? button('Thêm khách hàng mới', { id: 'add-customer', icon: 'users' }) : '', 'Khách hàng') +
        metrics([{ label: 'TỔNG KHÁCH HÀNG', value: state.status === 'ready' ? customers.length : '—', note: 'Hồ sơ thuộc cửa hàng', icon: 'users' }, { label: 'HẠNG THÀNH VIÊN', note: 'Chưa có chính sách / nguồn dữ liệu', icon: 'shield' }, { label: 'ĐIỂM THƯỞNG KHẢ DỤNG', note: 'Chưa hỗ trợ chương trình tích điểm', icon: 'chart' }, { label: 'TẦN SUẤT QUAY LẠI', note: 'Chưa có API phân tích', icon: 'clock' }]) +
        `<div class="split-layout customer-layout"><div>${filters(search('Tìm theo họ tên, số điện thoại…') + control('tier-filter', 'Hạng thành viên', { disabled: true, options: [{ value: '', label: 'Chưa kết nối' }] }))}${panel('Danh sách khách hàng', state.status === 'loading' ? skeletonRows() : table(['Khách hàng', 'Điện thoại', 'Ngày tạo', 'Hạng', 'Thao tác'], selected.slice((state.page - 1) * 8, state.page * 8).map(c => [`<button class="row-select" data-select="${c.id}"><span class="avatar">${esc(c.name.slice(0, 1))}</span><strong>${esc(c.name)}</strong></button>`, esc(c.phone || '—'), day(c.createdAt), '—', `${owner ? button('Sửa', { icon: 'edit', variant: 'ghost small', attrs: `data-edit="${c.id}"` }) : ''}${button('Chọn', { variant: 'secondary small', attrs: `data-pos="${c.id}"` })}`])) + paginator(selected.length, state.page))}</div><div>${panel(focus ? esc(focus.name) : 'Hồ sơ khách hàng', `${focus ? `<div class="customer-profile"><span class="avatar large">${esc(focus.name.slice(0, 1))}</span><div><h3>${esc(focus.name)}</h3><p>${esc(focus.phone || 'Chưa có số điện thoại')}</p><small>Gia nhập: ${day(focus.createdAt)}</small></div></div>` : '<p class="muted">Chọn một khách hàng trong danh sách để xem hồ sơ.</p>'}<div class="profile-stats"><div><small>Hạng thành viên</small><strong>—</strong></div><div><small>Điểm tích lũy</small><strong>—</strong></div></div>${panel('Ghi chú phục vụ & Sở thích', unavailable('Chưa có trường ghi chú trong API.'))}${owner ? panel('Lịch sử mua hàng gần đây', unavailable('Chưa có API lịch sử mua hàng theo khách hàng.')) : ''}<div class="form-actions">${button('Tạo đơn POS cho khách này', { id: 'customer-pos', icon: 'store', disabled: !focus })}</div>`, { className: 'customer-detail' })}</div></div>` + notice('Thông tin khách hàng', owner ? 'API hỗ trợ họ tên và số điện thoại. Hạng thành viên, điểm thưởng và ghi chú đang chờ mô-đun tương ứng.' : 'Bạn được tra cứu và chọn khách hàng. Chỉnh sửa hồ sơ chỉ dành cho chủ cửa hàng.');
    },
    bind(root, state, draw, refresh) {
      const customers = state.data.customers || [];
      const input = root.querySelector('#screen-search'); input.value = state.search; input.oninput = () => { state.search = input.value; state.page = 1; draw(); };
      bindPagination(root, state, draw, state.total);
      root.querySelectorAll('[data-select]').forEach(b => b.onclick = () => { state.selected = Number(b.dataset.select); draw(); });
      const goPos = id => { ctx.workspace.customerId = id; ctx.go('SCR04'); };
      root.querySelectorAll('[data-pos]').forEach(b => b.onclick = () => goPos(Number(b.dataset.pos)));
      root.querySelector('#customer-pos').onclick = () => goPos(state.selected);
      if (!owner) return;
      function edit(customer = {}) {
        openModal(customer.id ? 'Chỉnh sửa khách hàng' : 'Thêm khách hàng mới', `<form id="customer-form">${control('name', 'Họ và tên khách hàng', { required: true, value: customer.name, attrs: 'maxlength="160"' })}${control('phone', 'Số điện thoại', { value: customer.phone, type: 'tel', attrs: 'maxlength="30"', hint: 'Số điện thoại là tùy chọn theo RDS.' })}${control('tier', 'Hạng thành viên', { disabled: true })}${control('address', 'Địa chỉ nhận hàng / Nơi ở', { disabled: true })}${control('note', 'Ghi chú sở thích & thói quen mua sắm', { type: 'textarea', disabled: true })}<div class="form-actions">${button('Lưu khách hàng', { type: 'submit', icon: 'users' })}</div></form>`, { onMount(dialog) { dialog.querySelector('form').onsubmit = e => { e.preventDefault(); submit(e.target, async data => { await retail.saveCustomer(data, customer.id); dialog.close(); state.message = 'Đã lưu hồ sơ khách hàng.'; await refresh(); }); }; } });
      }
      root.querySelector('#add-customer').onclick = () => edit();
      root.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => edit(customers.find(c => c.id === Number(b.dataset.edit))));
    }
  });
}
