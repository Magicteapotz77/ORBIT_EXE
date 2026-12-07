import { resourceScreen } from '../screen.js';
import { retail } from '../services/retail.js';
import { esc, money, qty, day, pageHeader, button, panel, control, options, notice, badge, table, skeletonRows, submit } from '../ui.js';

export function render(ctx) {
  return resourceScreen(ctx, {
    id: 'SCR07', title: 'Nhập hàng theo lô',
    load: async signal => {
      const [products, batches] = await Promise.all([retail.products(signal), retail.batches(signal)]);
      return { products, batches };
    },
    view: state => {
      const products = state.data.products || [];
      return pageHeader('Tạo phiếu nhập hàng theo lô', 'Ghi nhận số lượng và giá vốn cho một lô hàng mới.', badge('OWNER ONLY'), 'Sản phẩm & Kho') +
        notice('Phiếu nhập và biến động kho được ghi cùng nhau', 'Mỗi lần xác nhận tạo một lô hàng độc lập. Tồn kho chỉ thay đổi sau khi máy chủ xác nhận lưu thành công.') +
        `<div class="split-layout receipt-layout">
          <div>${panel('Thông số nhập kho lô lẻ', `<form id="receive-form">
            ${control('productId', '1. Chọn sản phẩm nhập lô', { required: true, options: options(products, product => `${product.sku} — ${product.name}`), disabled: state.status !== 'ready' })}
            ${control('variantId', 'Biến thể (nếu có)', { options: [{ value: '', label: 'Sản phẩm không có biến thể' }] })}
            ${control('lotCode', '2. Mã lô sản xuất / Batch No.', { disabled: true, placeholder: 'Mã lô hệ thống được tạo khi lưu', hint: 'API chưa hỗ trợ mã lô sản xuất tùy chỉnh.' })}
            <div class="form-grid">
              ${control('quantity', '3. Số lượng nhập', { type: 'number', required: true, attrs: 'min="0.001" step="0.001"' })}
              ${control('unitCost', '4. Đơn giá nhập vốn (VNĐ)', { type: 'number', required: true, attrs: 'min="0" step="1"' })}
            </div>
            <div class="total-banner"><span>TỔNG GIÁ TRỊ VỐN LÔ<br><small>Số lượng nhập × Đơn giá vốn</small></span><strong id="receipt-total">0 VNĐ</strong></div>
            <div class="form-actions">${button('Xác nhận nhập kho & cập nhật tồn', { type: 'submit', icon: 'box', disabled: state.status !== 'ready' })}</div>
          </form>`)}</div>
          <div>
            ${panel('Thẻ kiểm tra lô hàng', `<span class="eyebrow">XÁC NHẬN TRƯỚC KHI GHI SỔ</span>
              <div class="review-product" id="receipt-product">Chọn sản phẩm ở biểu mẫu.</div>
              <dl class="details-grid">
                <dt>Số lượng thực nhập</dt><dd id="review-quantity">—</dd>
                <dt>Giá vốn đơn vị</dt><dd id="review-cost">—</dd>
                <dt>Tổng giá trị vốn lô</dt><dd id="review-total">—</dd>
                <dt>Ngày nhập</dt><dd>Do máy chủ ghi nhận</dd>
              </dl>
              ${notice('Phạm vi đang hỗ trợ', 'Ghi nhận số lượng, giá vốn và biến động nhập kho (RECEIPT).')}`, { className: 'review-card' })}
            ${panel('5 lô vừa nhập gần đây', state.status === 'loading' ? skeletonRows(3) : table(['Mã lô', 'Sản phẩm', 'Nhập', 'Ngày'], (state.data.batches || []).slice(0, 5).map(batch => [badge(`#${batch.id}`), esc(`${batch.product.name}${batch.variant ? ` / ${batch.variant.name}` : ''}`), qty(batch.receivedQty), day(batch.receivedAt)])), { actions: button('Xem tồn kho →', { href: '#SCR08', variant: 'ghost small' }) })}
          </div>
        </div>`;
    },
    bind(root, state, draw, refresh) {
      const form = root.querySelector('#receive-form');
      const updatePreview = () => {
        const data = Object.fromEntries(new FormData(form));
        const product = state.data.products?.find(item => item.id === Number(data.productId));
        const variantSelect = form.querySelector('#variantId');
        const activeVariants = (product?.variants || []).filter(variant => variant.isActive);
        variantSelect.required = activeVariants.length > 0;
        if (product && variantSelect.dataset.product !== String(product.id)) {
          variantSelect.dataset.product = String(product.id);
          variantSelect.innerHTML = `<option value="">${activeVariants.length ? 'Chọn biến thể' : 'Sản phẩm không có biến thể'}</option>${activeVariants.map(variant => `<option value="${variant.id}">${esc(variant.sku)} — ${esc(variant.name)}</option>`).join('')}`;
        }
        const total = Number(data.quantity || 0) * Number(data.unitCost || 0);
        root.querySelector('#receipt-total').textContent = money(total);
        root.querySelector('#review-total').textContent = money(total);
        root.querySelector('#review-cost').textContent = data.unitCost ? money(data.unitCost) : '—';
        root.querySelector('#review-quantity').textContent = data.quantity ? `${qty(data.quantity)} ${product?.unit || ''}` : '—';
        const variant = product?.variants?.find(item => item.id === Number(data.variantId));
        root.querySelector('#receipt-product').textContent = product ? `${product.sku} — ${product.name}${variant ? ` / ${variant.sku} — ${variant.name}` : ''}` : 'Chọn sản phẩm ở biểu mẫu.';
      };
      form.oninput = updatePreview;
      form.onchange = updatePreview;
      form.onsubmit = event => {
        event.preventDefault();
        submit(form, async data => {
          await retail.receive(data);
          state.message = 'Đã nhập lô hàng và cập nhật tồn kho.';
          await refresh();
        });
      };
    }
  });
}
