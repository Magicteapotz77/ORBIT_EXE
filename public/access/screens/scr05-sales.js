import { resourceScreen } from '../screen.js';
import { retail } from '../services/retail.js';
import { esc, money, date, qty, pageHeader, button, metrics, panel, filters, search, table, paginator, bindPagination, control, badge, notice, unavailable, skeletonRows } from '../ui.js';
export function render(ctx) {
  const owner = ctx.identity.role === 'OWNER';
  return resourceScreen(ctx, {
    id: 'SCR05', title: 'Lịch sử bán hàng',
    load: async signal => ({ sales: await retail.sales(signal) }),
    view: state => {
      const sales = state.data.sales || [];
      const selected = sales.filter(s => `${s.id} ${s.customer?.name || ''}`.toLocaleLowerCase('vi').includes(state.search.toLocaleLowerCase('vi')) && (!state.method || s.paymentMethod === state.method) && (!state.saleStatus || s.status === state.saleStatus));
      state.total = selected.length;
      const sum = method => sales.filter(s => s.status === 'PAID' && (!method || s.paymentMethod === method)).reduce((n, s) => n + s.netTotal, 0);
      return metrics(owner ? [{ label: 'DOANH THU GIAO DỊCH', value: state.status === 'ready' ? money(sum()) : '—', note: 'Trong tối đa 100 đơn đã tải', icon: 'receipt' }, { label: 'TỔNG SỐ ĐƠN ĐÃ TẢI', value: state.status === 'ready' ? sales.length : '—', note: 'Không phải tổng toàn cửa hàng', icon: 'store' }, { label: 'CHUYỂN KHOẢN', value: state.status === 'ready' ? money(sum('TRANSFER')) : '—', note: 'Các đơn PAID đã tải', icon: 'chart' }, { label: 'TIỀN MẶT (CASH)', value: state.status === 'ready' ? money(sum('CASH')) : '—', note: 'Các đơn PAID đã tải', icon: 'receipt' }] : [{ label: 'LỊCH SỬ BÁN HÀNG', note: 'Phạm vi hàng dữ liệu chưa được phê duyệt', icon: 'receipt' }]) +
        pageHeader('Lịch sử bán hàng & Giao dịch', 'Quản lý hóa đơn và tra cứu giao dịch đã hoàn tất.', button('Làm mới', { id: 'reload-sales', icon: 'clock', variant: 'secondary' }) + button('In danh sách', { icon: 'receipt', disabled: true, variant: 'ghost', attrs: 'title="Chức năng in chưa được tích hợp"' }), 'Bán hàng') +
        filters(search('Tìm mã hóa đơn hoặc tên khách hàng…') + control('method-filter', 'Phương thức', { value: state.method, options: [{ value: '', label: 'Tất cả phương thức' }, { value: 'CASH', label: 'Tiền mặt (CASH)' }, { value: 'TRANSFER', label: 'Chuyển khoản' }] }) + control('sale-status', 'Trạng thái', { value: state.saleStatus, options: [{ value: '', label: 'Tất cả trạng thái' }, { value: 'PAID', label: 'Đã thanh toán (PAID)' }, { value: 'VOID', label: 'Đã hủy (VOID)' }] }) + control('history-period', 'Khoảng thời gian', { disabled: true, type: 'date', hint: 'API hiện trả tối đa 100 đơn gần nhất.' })) +
        (!owner ? notice('Phạm vi lịch sử nhân viên', 'Backend hiện từ chối lịch sử STAFF cho đến khi chính sách phạm vi được phê duyệt. Không tải dữ liệu hóa đơn của chủ cửa hàng.', 'warning') : '') +
        `<div class="split-layout sales-layout"><div>${panel('Sổ giao dịch gần đây', state.status === 'loading' ? skeletonRows() : table(['Mã hóa đơn', 'Thời gian', 'Khách hàng', 'Tổng tiền', 'Phương thức', 'Trạng thái', 'Chi tiết'], selected.slice((state.page - 1) * 8, state.page * 8).map(s => [`<strong>#${s.id}</strong>`, date(s.paidAt), esc(s.customer?.name || 'Khách vãng lai'), money(s.netTotal), badge(s.paymentMethod), badge(s.status, s.status === 'PAID' ? 'success' : 'error'), button('Xem', { variant: 'secondary small', attrs: `data-sale="${s.id}"` })]), { emptyTitle: owner ? 'Chưa có giao dịch phù hợp' : 'Chưa có phạm vi lịch sử được cấp quyền' }) + paginator(selected.length, state.page))}</div><aside>${panel('Chi tiết giao dịch', '<div id="sale-detail">Chọn một hóa đơn trong danh sách để xem sản phẩm và thanh toán.</div>', { className: 'sale-detail' })}</aside></div>` + notice('Chính sách hủy hóa đơn đang chờ phê duyệt', 'Không tự hoàn tiền, đổi trạng thái VOID hoặc hoàn tồn kho. DEC02 / DEC09 phải được xác định trước khi mở thao tác hủy.');
    },
    bind(root, state, draw, refresh) {
      const input = root.querySelector('#screen-search'); input.value = state.search; input.oninput = () => { state.search = input.value; state.page = 1; draw(); };
      root.querySelector('#method-filter').onchange = e => { state.method = e.target.value; state.page = 1; draw(); };
      root.querySelector('#sale-status').onchange = e => { state.saleStatus = e.target.value; state.page = 1; draw(); };
      root.querySelector('#reload-sales').onclick = refresh;
      bindPagination(root, state, draw, state.total);
      let detailGeneration = 0;
      async function details(id) {
        const token = ++detailGeneration, target = root.querySelector('#sale-detail');
        target.innerHTML = skeletonRows(3);
        try {
          const sale = await retail.sale(id, ctx.signal);
          if (!ctx.isCurrent() || !target.isConnected || token !== detailGeneration) return;
          target.innerHTML = `<div class="sale-detail-head"><h3>Hóa đơn #${sale.id}</h3>${badge(sale.status, 'success')}<p>${date(sale.paidAt)}</p></div><div class="customer-mini"><strong>${esc(sale.customer?.name || 'Khách vãng lai')}</strong><small>${esc(sale.customer?.phone || '')}</small></div><h3>Chi tiết mặt hàng đã bán</h3>${sale.items.map(item => `<div class="sale-item"><strong>${esc(item.product.name)}${item.variant ? ` / ${esc(item.variant.name)}` : ''}</strong><div>${money(item.sellPriceSnapshot)} × ${qty(item.quantity)}<b>${money(Math.round(item.sellPriceSnapshot * Number(item.quantity)))}</b></div>${owner ? item.batches.map(b => `<small>Lô #${b.batchId}: ${qty(b.quantity)} • Giá vốn snapshot ${money(b.unitCostSnapshot)}</small>`).join('') : ''}</div>`).join('')}<div class="total-banner"><span>TỔNG CỘNG THANH TOÁN</span><strong>${money(sale.netTotal)}</strong></div><dl class="details-grid"><dt>Giảm giá</dt><dd>${money(sale.discount)}</dd><dt>Phương thức</dt><dd>${esc(sale.paymentMethod)}</dd></dl>${notice('Đã ghi nhận bởi máy chủ', 'Tổng tiền và giá bán sử dụng thông tin đã lưu tại thời điểm giao dịch.')}${button('Yêu cầu hủy hóa đơn', { disabled: true, variant: 'secondary full', attrs: 'title="Chờ chính sách DEC02 / DEC09"' })}`;
        } catch (e) { if (e.name !== 'AbortError' && target.isConnected) target.innerHTML = notice('Không thể tải chi tiết', e.status ? e.message : 'Vui lòng thử lại.', 'error'); }
      }
      root.querySelectorAll('[data-sale]').forEach(b => b.onclick = () => { ctx.workspace.saleId = Number(b.dataset.sale); details(ctx.workspace.saleId); });
      if (owner && state.status === 'ready') {
        const id = ctx.workspace.saleId || state.data.sales?.[0]?.id;
        if (id) details(id);
      }
    }
  });
}
