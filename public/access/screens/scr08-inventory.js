import { resourceScreen } from '../screen.js';
import { retail } from '../services/retail.js';
import { esc, money, qty, day, pageHeader, button, metrics, panel, filters, search, table, paginator, bindPagination, control, badge, notice, skeletonRows, openModal } from '../ui.js';
export function render(ctx) {
  const owner = ctx.identity.role === 'OWNER';
  return resourceScreen(ctx, {
    id: 'SCR08', title: 'Tồn kho & Hạn sử dụng',
    load: async signal => ({ batches: await retail.batches(signal) }),
    view: state => {
      const batches = state.data.batches || [];
      const selected = batches.filter(b => `${b.id} ${b.product.name} ${b.product.sku}`.toLocaleLowerCase('vi').includes(state.search.toLocaleLowerCase('vi')) && (!state.stock || Number(b.availableQty) > 0));
      state.total = selected.length;
      const rows = selected.slice((state.page - 1) * 8, state.page * 8).map(b => [`<strong>${esc(b.product.name)}</strong><small class="cell-note">SKU: ${esc(b.product.sku)}</small>`, badge(`#${b.id}`), day(b.receivedAt), '—', badge('Chưa có dữ liệu HSD', 'muted'), `<strong>${qty(b.availableQty)}</strong> ${esc(b.product.unit)}`, ...(owner ? [money(b.unitCost), money(Number(b.availableQty) * b.unitCost)] : []), button('Chi tiết', { variant: 'secondary small', attrs: `data-batch="${b.id}"` })]);
      return pageHeader('Quản lý Tồn kho & Theo dõi Hạn sử dụng theo Lô', 'Kiểm tra số lượng và lô hàng trong cửa hàng hiện tại.', (owner ? button('Nhập lô hàng mới', { href: '#SCR07', icon: 'plus' }) : ''), 'Sản phẩm & Kho') +
        metrics([{ label: 'TỔNG SỐ LÔ TRONG KHO', value: state.status === 'ready' ? batches.length : '—', note: 'Theo dữ liệu lô hàng', icon: 'box' }, { label: 'LÔ CẬN HẠN', note: 'Chưa có ngày hết hạn / ngưỡng cảnh báo', icon: 'calendar' }, { label: 'LÔ ĐÃ HẾT HẠN', note: 'Chưa có phân loại hạn sử dụng', icon: 'warning' }, owner ? { label: 'TỔNG GIÁ TRỊ VỐN TỒN KHO', value: state.status === 'ready' ? money(batches.reduce((n, b) => n + Number(b.availableQty) * b.unitCost, 0)) : '—', note: 'Số lượng khả dụng × giá vốn', icon: 'chart' } : { label: 'LÔ CÒN HÀNG', value: state.status === 'ready' ? batches.filter(b => Number(b.availableQty) > 0).length : '—', note: 'Lô có số lượng khả dụng', icon: 'store' }]) +
        filters(`<div class="filter-chips">${badge('Tất cả lô hàng')}<span class="muted">Còn hạn • Cận hạn • Hết hạn: chưa kết nối</span></div>${search('Tìm tên sản phẩm, SKU hoặc mã lô…')}${control('stock-filter', 'Số lượng', { value: state.stock, options: [{ value: '', label: 'Tất cả lô' }, { value: 'positive', label: 'Chỉ lô còn tồn' }] })}`) +
        panel('Danh sách tồn theo lô', state.status === 'loading' ? skeletonRows() : table(['Tên SP & SKU', 'Mã lô', 'Ngày nhập', 'Hạn dùng', 'Trạng thái HSD', 'Số lượng tồn', ...(owner ? ['Giá vốn/ĐV', 'Giá trị tồn'] : []), 'Thao tác'], rows) + paginator(selected.length, state.page)) +
        notice('Trạng thái hạn sử dụng đang chờ kết nối', 'API hiện có số lượng và ngày nhập nhưng chưa có ngày hết hạn. Không tự suy diễn lô an toàn, cận hạn hoặc hết hạn.');
    },
    bind(root, state, draw) {
      const input = root.querySelector('#screen-search'); input.value = state.search; input.oninput = () => { state.search = input.value; state.page = 1; draw(); };
      root.querySelector('#stock-filter').onchange = e => { state.stock = e.target.value; state.page = 1; draw(); };
      bindPagination(root, state, draw, state.total);
      root.querySelectorAll('[data-batch]').forEach(b => b.onclick = () => {
        const row = state.data.batches.find(r => r.id === Number(b.dataset.batch));
        openModal(`Chi tiết lô #${row.id}`, `<h3>${esc(row.product.name)}</h3><dl class="details-grid"><dt>SKU</dt><dd>${esc(row.product.sku)}</dd><dt>Ngày nhập</dt><dd>${day(row.receivedAt)}</dd><dt>Đã nhập</dt><dd>${qty(row.receivedQty)}</dd><dt>Còn tồn</dt><dd>${qty(row.availableQty)} ${esc(row.product.unit)}</dd>${owner ? `<dt>Giá vốn</dt><dd>${money(row.unitCost)}</dd>` : ''}</dl>${notice('Hạn sử dụng', 'Chưa có dữ liệu trong API hiện tại.')}`);
      });
    }
  });
}
