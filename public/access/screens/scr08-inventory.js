import { resourceScreen } from '../screen.js';
import { retail } from '../services/retail.js';
import { esc, money, qty, day, pageHeader, button, metrics, panel, filters, search, table, paginator, bindPagination, control, badge, skeletonRows, openModal } from '../ui.js';

export function render(ctx) {
  const owner = ctx.identity.role === 'OWNER';
  return resourceScreen(ctx, {
    id: 'SCR08', title: 'Tồn kho',
    load: async signal => ({ batches: await retail.batches(signal) }),
    view: state => {
      const batches = state.data.batches || [];
      const selected = batches.filter(batch =>
        `${batch.id} ${batch.product.name} ${batch.product.sku}`.toLocaleLowerCase('vi').includes(state.search.toLocaleLowerCase('vi')) &&
        (!state.stock || Number(batch.availableQty) > 0)
      );
      state.total = selected.length;
      const rows = selected.slice((state.page - 1) * 8, state.page * 8).map(batch => [
        `<strong>${esc(batch.product.name)}</strong><small class="cell-note">SKU: ${esc(batch.variant?.sku || batch.product.sku)}</small>${batch.variant ? `<small class="cell-note">${esc(batch.variant.name)}</small>` : ''}`,
        badge(`#${batch.id}`),
        day(batch.receivedAt),
        `<strong>${qty(batch.availableQty)}</strong> ${esc(batch.product.unit)}`,
        ...(owner ? [money(batch.unitCost), money(Number(batch.availableQty) * batch.unitCost)] : []),
        button('Chi tiết', { variant: 'secondary small', attrs: `data-batch="${batch.id}"` })
      ]);

      return pageHeader('Quản lý tồn kho theo lô', 'Kiểm tra số lượng hàng hóa và giá trị vốn tồn trong cửa hàng.', owner ? button('Nhập lô hàng mới', { href: '#SCR07', icon: 'plus' }) : '', 'Sản phẩm & Kho') +
        metrics([
          { label: 'TỔNG SỐ LÔ TRONG KHO', value: state.status === 'ready' ? batches.length : '—', note: 'Theo dữ liệu lô hàng', icon: 'box' },
          { label: 'LÔ CÒN HÀNG', value: state.status === 'ready' ? batches.filter(batch => Number(batch.availableQty) > 0).length : '—', note: 'Có số lượng khả dụng', icon: 'store' },
          { label: 'LÔ ĐÃ HẾT TỒN', value: state.status === 'ready' ? batches.filter(batch => Number(batch.availableQty) <= 0).length : '—', note: 'Không còn số lượng', icon: 'box' },
          ...(owner ? [{ label: 'TỔNG GIÁ TRỊ VỐN TỒN KHO', value: state.status === 'ready' ? money(batches.reduce((total, batch) => total + Number(batch.availableQty) * batch.unitCost, 0)) : '—', note: 'Số lượng khả dụng × giá vốn', icon: 'chart' }] : [])
        ]) +
        filters(`${search('Tìm tên sản phẩm, SKU hoặc mã lô…')}${control('stock-filter', 'Số lượng', { value: state.stock, options: [{ value: '', label: 'Tất cả lô' }, { value: 'positive', label: 'Chỉ lô còn tồn' }] })}`) +
        panel('Danh sách tồn theo lô', state.status === 'loading' ? skeletonRows() : table(
          ['Tên sản phẩm & SKU', 'Mã lô', 'Ngày nhập', 'Số lượng tồn', ...(owner ? ['Giá vốn/ĐV', 'Giá trị tồn'] : []), 'Thao tác'],
          rows
        ) + paginator(selected.length, state.page));
    },
    bind(root, state, draw) {
      const input = root.querySelector('#screen-search');
      input.value = state.search;
      input.oninput = () => { state.search = input.value; state.page = 1; draw(); };
      root.querySelector('#stock-filter').onchange = event => { state.stock = event.target.value; state.page = 1; draw(); };
      bindPagination(root, state, draw, state.total);
      root.querySelectorAll('[data-batch]').forEach(buttonElement => {
        buttonElement.onclick = () => {
          const batch = state.data.batches.find(item => item.id === Number(buttonElement.dataset.batch));
          if (!batch) return;
          openModal(`Chi tiết lô #${batch.id}`, `<h3>${esc(batch.product.name)}</h3>
            <dl class="details-grid">
              <dt>SKU</dt><dd>${esc(batch.variant?.sku || batch.product.sku)}</dd>
              ${batch.variant ? `<dt>Biến thể</dt><dd>${esc(batch.variant.name)}</dd>` : ''}
              <dt>Ngày nhập</dt><dd>${day(batch.receivedAt)}</dd>
              <dt>Đã nhập</dt><dd>${qty(batch.receivedQty)}</dd>
              <dt>Còn tồn</dt><dd>${qty(batch.availableQty)} ${esc(batch.product.unit)}</dd>
              ${owner ? `<dt>Giá vốn</dt><dd>${money(batch.unitCost)}</dd>` : ''}
            </dl>`);
        };
      });
    }
  });
}
