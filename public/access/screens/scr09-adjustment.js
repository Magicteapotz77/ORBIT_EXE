import { resourceScreen } from '../screen.js';
import { retail } from '../services/retail.js';
import { esc, money, qty, pageHeader, button, panel, control, options, notice, badge, table, submit } from '../ui.js';
export function render(ctx) {
  return resourceScreen(ctx, {
    id: 'SCR09', title: 'Điều chỉnh tồn kho',
    load: async signal => { const [products, batches, movements] = await Promise.all([retail.products(signal), retail.batches(signal), retail.movements(signal)]); return { products, batches, movements }; },
    view: state => pageHeader('Tạo phiếu điều chỉnh tồn kho', 'Chọn lô hàng, ghi nhận biến động và lý do kiểm kê.', badge('OWNER ONLY'), 'Sản phẩm & Kho') +
      notice('Quy chuẩn ghi nhận biến động', 'Máy chủ xác định người thực hiện từ phiên đăng nhập và lưu biến động cùng thay đổi tồn kho. Không sử dụng điều chỉnh thay cho hoàn tiền tự động.') +
      `<div class="split-layout"><div>${panel('Thông tin điều chỉnh thực tế', `<form id="adjustment-form"><div class="form-grid">${control('productId', 'Sản phẩm kiểm kê', { required: true, options: options(state.data.products || [], p => `${p.sku} — ${p.name}`), disabled: state.status !== 'ready' })}${control('batchId', 'Lô hàng áp dụng', { required: true, options: [{ value: '', label: 'Chọn sản phẩm trước' }], disabled: state.status !== 'ready' })}</div><fieldset class="choice-group"><legend>Loại hình tác động kho</legend><label><input type="radio" name="direction" value="reduce" checked> Giảm tồn kho<small>Hư hỏng, chênh lệch kiểm kê</small></label><label><input type="radio" name="direction" value="increase"> Tăng tồn kho<small>Kiểm đếm thực tế thừa</small></label></fieldset><div class="adjustment-preview"><div><small>Tồn hệ thống</small><strong id="old-stock">—</strong></div>${control('amount', 'Số lượng biến động', { type: 'number', required: true, attrs: 'min="0.001" step="0.001"' })}<div><small>Tồn kho mới sau duyệt</small><strong id="new-stock">—</strong></div></div>${control('reason', 'Lý do điều chỉnh', { required: true, attrs: 'maxlength="255"', placeholder: 'Nhập lý do theo biên bản kiểm kê', hint: 'Không áp đặt danh sách mã lý do chưa được phê duyệt.' })}<div class="actor-strip">${esc(ctx.identity.user.email)} ${badge('OWNER')}</div><div class="form-actions">${button('Làm lại', { id: 'reset-adjustment', variant: 'secondary' })}${button('Xác nhận điều chỉnh kho', { type: 'submit', icon: 'shield', disabled: state.status !== 'ready' })}</div></form>`)}</div><div>${panel('Thông tin lô hiện tại', `<div id="batch-preview" class="review-product">Chọn sản phẩm và lô để xem thông tin.</div><dl class="details-grid"><dt>Số lượng hiện có</dt><dd id="batch-stock">—</dd><dt>Giá vốn đơn vị</dt><dd id="batch-cost">—</dd><dt>Tác động giá trị tồn</dt><dd id="cost-impact">—</dd></dl>`, { className: 'review-card' })}${panel('Phân bố tồn theo lô', '<div id="batch-distribution" class="distribution-bars">Chưa chọn sản phẩm.</div>')}${notice('Kiểm tra số lượng trước khi xác nhận', 'Kết quả tồn kho không được âm. Mỗi điều chỉnh được lưu thành một biến động kho có người thực hiện và lý do.')}</div></div>` +
      panel('Lịch sử biến động kho gần đây', (() => { const movements = state.data.movements || []; const running = new Map(); const rows = movements.map(m => { const current = running.has(m.batchId) ? running.get(m.batchId) : Number(m.batch.availableQty) - Number(m.delta); const before = current; const after = before + Number(m.delta); running.set(m.batchId, before); return [badge(`#${m.id}`), new Date(m.createdAt).toLocaleString('vi-VN'), esc(`${m.batch.product.name}${m.batch.variant ? ` / ${m.batch.variant.name}` : ''}`), `#${m.batchId}`, qty(before), `<strong class="${Number(m.delta) < 0 ? 'negative' : 'positive'}">${Number(m.delta) > 0 ? '+' : ''}${qty(m.delta)}</strong>`, qty(after), esc(m.reason || (m.type === 'RECEIPT' ? 'Nhập hàng' : m.type === 'SALE' ? `Bán hàng #${m.referenceId || ''}` : m.type)), esc(m.actor)]; }); return table(['Mã biến động', 'Ngày giờ', 'Sản phẩm', 'Lô', 'Tồn trước', 'Thay đổi', 'Tồn sau', 'Loại / Lý do', 'Người thực hiện'], rows, { emptyTitle: 'Chưa có biến động kho', emptyMessage: 'Các phiếu nhập, bán hàng và điều chỉnh sẽ xuất hiện tại đây.' }); })()),
    bind(root, state, draw, refresh) {
      const form = root.querySelector('#adjustment-form');
      const product = form.elements.productId, batch = form.elements.batchId;
      product.onchange = () => {
        const rows = (state.data.batches || []).filter(b => b.productId === Number(product.value));
        batch.innerHTML = `<option value="">Chọn lô…</option>${rows.map(b => `<option value="${b.id}">#${b.id} — Còn ${qty(b.availableQty)}</option>`).join('')}`;
        form.oninput();
        const total = rows.reduce((n, b) => n + Number(b.availableQty), 0);
        root.querySelector('#batch-distribution').innerHTML = rows.length ? rows.map(b => `<div class="distribution-row"><span>#${b.id}</span><progress max="${total || 1}" value="${Number(b.availableQty)}"></progress><strong>${qty(b.availableQty)}</strong></div>`).join('') : 'Chưa có lô hàng.';
      };
      form.oninput = () => {
        const row = state.data.batches?.find(b => b.id === Number(batch.value));
        const delta = Number(form.elements.amount.value || 0) * (form.elements.direction.value === 'reduce' ? -1 : 1);
        root.querySelector('#old-stock').textContent = row ? qty(row.availableQty) : '—';
        root.querySelector('#new-stock').textContent = row ? qty(Number(row.availableQty) + delta) : '—';
        root.querySelector('#batch-preview').textContent = row ? `${row.product.name} • Lô #${row.id}` : 'Chọn sản phẩm và lô để xem thông tin.';
        root.querySelector('#batch-stock').textContent = row ? qty(row.availableQty) : '—';
        root.querySelector('#batch-cost').textContent = row ? money(row.unitCost) : '—';
        root.querySelector('#cost-impact').textContent = row ? money(delta * row.unitCost) : '—';
      };
      form.onchange = form.oninput;
      root.querySelector('#reset-adjustment').onclick = () => draw();
      form.onsubmit = e => { e.preventDefault(); submit(form, async data => { await retail.adjust({ batchId: data.batchId, delta: Number(data.amount) * (data.direction === 'reduce' ? -1 : 1), reason: data.reason }); state.message = 'Đã ghi nhận điều chỉnh tồn kho.'; await refresh(); }); };
    }
  });
}
