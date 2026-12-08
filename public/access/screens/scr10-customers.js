import { resourceScreen } from '../screen.js';
import { retail } from '../services/retail.js';
import { esc, icon, day, date, money, pageHeader, button, metrics, panel, filters, search, table, paginator, bindPagination, control, badge, notice, openModal, submit, skeletonRows } from '../ui.js';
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
      return pageHeader('Quản lý khách hàng', owner ? 'Tra cứu và duy trì hồ sơ khách hàng của cửa hàng.' : 'Tìm khách hàng để chọn cho đơn bán mới.', owner ? button('Thêm khách hàng mới', { id: 'add-customer', icon: 'users' }) : '', 'Khách hàng') +
        metrics([{ label: 'TỔNG KHÁCH HÀNG', value: state.status === 'ready' ? customers.length : '—', note: 'Hồ sơ thuộc cửa hàng', icon: 'users' }]) +
        `<div class="split-layout customer-layout"><div>${filters(search('Tìm theo họ tên, số điện thoại…'))}${panel('Danh sách khách hàng', state.status === 'loading' ? skeletonRows() : table(['Khách hàng', 'Điện thoại', 'Ngày tạo', 'Thao tác'], selected.slice((state.page - 1) * 8, state.page * 8).map(c => [`<button class="row-select" data-select="${c.id}"><span class="avatar">${esc(c.name.slice(0, 1))}</span><strong>${esc(c.name)}</strong></button>`, esc(c.phone || '—'), day(c.createdAt), `${owner ? button('Sửa', { icon: 'edit', variant: 'ghost small', attrs: `data-edit="${c.id}"` }) : ''}${button('Chọn', { variant: 'secondary small', attrs: `data-pos="${c.id}"` })}`])) + paginator(selected.length, state.page))}</div><div>${panel(focus ? esc(focus.name) : 'Hồ sơ khách hàng', `${focus ? `<div class="customer-profile"><span class="avatar large">${esc(focus.name.slice(0, 1))}</span><div><h3>${esc(focus.name)}</h3><p>${esc(focus.phone || 'Chưa có số điện thoại')}</p><small>Gia nhập: ${day(focus.createdAt)}</small></div></div>` : '<p class="muted">Chọn một khách hàng trong danh sách để xem hồ sơ.</p>'}${owner ? panel('Lịch sử mua hàng gần đây', '<div id="customer-purchases" class="muted">Đang tải lịch sử mua hàng…</div>') : ''}<div class="form-actions">${button('Tạo đơn POS cho khách này', { id: 'customer-pos', icon: 'store', disabled: !focus })}</div>`, { className: 'customer-detail' })}</div></div>` + notice('Thông tin khách hàng', owner ? 'Hồ sơ gồm họ tên và số điện thoại; lịch sử mua hàng chỉ chủ cửa hàng được xem.' : 'Bạn được tra cứu và chọn khách hàng. Chỉnh sửa hồ sơ chỉ dành cho chủ cửa hàng.');
    },
    bind(root, state, draw, refresh) {
      const customers = state.data.customers || [];
      const input = root.querySelector('#screen-search'); input.value = state.search; input.oninput = () => { state.search = input.value; state.page = 1; draw(); };
      bindPagination(root, state, draw, state.total);
      async function loadPurchases(customerId) {
        if (!owner || !customerId) return;
        const target = document.querySelector('[data-screen="SCR10"] #customer-purchases');
        if (!target) return;
        target.textContent = 'Đang tải lịch sử mua hàng…';
        try {
          const rows = await retail.customerSales(customerId, ctx.signal);
          if (!ctx.isCurrent() || !target.isConnected || state.selected !== customerId) return;
          target.innerHTML = rows.length ? table(['Mã đơn', 'Thời gian', 'Thanh toán', 'Tổng tiền', 'Trạng thái'], rows.map(s => [`#${s.id}`, date(s.paidAt), esc(s.paymentMethod), money(s.netTotal), badge(s.status, s.status === 'PAID' ? 'success' : 'muted')])) : '<p class="muted">Khách hàng chưa có đơn mua.</p>';
        } catch (error) {
          if (target.isConnected) target.textContent = error.status ? error.message : 'Không thể tải lịch sử mua hàng.';
        }
      }
      root.querySelectorAll('[data-select]').forEach(b => b.onclick = () => { state.selected = Number(b.dataset.select); draw(); loadPurchases(state.selected); });
      const goPos = id => { ctx.workspace.customerId = id; ctx.go('SCR04'); };
      root.querySelectorAll('[data-pos]').forEach(b => b.onclick = () => goPos(Number(b.dataset.pos)));
      root.querySelector('#customer-pos').onclick = () => goPos(state.selected);
      if (!owner) return;
      loadPurchases(state.selected);
      function edit(customer = {}) {
        openModal(customer.id ? 'Chỉnh sửa khách hàng' : 'Thêm khách hàng mới', `<form id="customer-form">${control('name', 'Họ và tên khách hàng', { required: true, value: customer.name, attrs: 'maxlength="160"' })}${control('phone', 'Số điện thoại', { value: customer.phone, type: 'tel', attrs: 'maxlength="30"', hint: 'Số điện thoại là tùy chọn theo RDS.' })}<div class="form-actions">${button('Lưu khách hàng', { type: 'submit', icon: 'users' })}</div></form>`, { onMount(dialog) { dialog.querySelector('form').onsubmit = e => { e.preventDefault(); submit(e.target, async data => { await retail.saveCustomer(data, customer.id); dialog.close(); state.message = 'Đã lưu hồ sơ khách hàng.'; await refresh(); }); }; } });
      }
      root.querySelector('#add-customer').onclick = () => edit();
      root.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => edit(customers.find(c => c.id === Number(b.dataset.edit))));
    }
  });
}
