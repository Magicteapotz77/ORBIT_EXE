import { resourceScreen } from '../screen.js';
import { retail } from '../services/retail.js';
import { esc, icon, money, qty, pageHeader, button, panel, filters, search, control, options, badge, notice, empty, skeletonRows, openModal, flash } from '../ui.js';
const pendingCheckouts = new Map();

export function render(ctx) {
  const work = ctx.workspace;
  const uncertainKey = `orbit-checkout-uncertain-${ctx.identity.store.id}-${ctx.identity.user.id}`;
  return resourceScreen(ctx, {
    id: 'SCR04', title: 'Bán hàng mới / POS',
    load: async signal => {
      await pendingCheckouts.get(uncertainKey)?.catch(() => {});
      const [products, categories, customers] = await Promise.all([retail.products(signal), retail.categories(signal), retail.customers(signal)]);
      return { products, categories, customers };
    },
    view: state => {
      const products = state.data.products || [], categories = state.data.categories || [];
      const selected = products.filter(p => p.isActive && `${p.name} ${p.sku} ${(p.variants || []).map(v => `${v.name} ${v.sku} ${v.size || ''} ${v.color || ''}`).join(' ')}`.toLocaleLowerCase('vi').includes(state.search.toLocaleLowerCase('vi')) && (!state.category || p.categoryId === state.category));
      const cart = work.cart.map(item => ({ ...item, product: products.find(p => p.id === item.productId), variant: products.find(p => p.id === item.productId)?.variants?.find(v => v.id === item.variantId) })).filter(item => item.product);
      const total = cart.reduce((sum, item) => sum + Math.round((item.variant?.sellPrice ?? item.product.sellPrice) * item.quantity), 0);
      const net = total - Number(work.discount || 0);
      const pending = pendingCheckouts.has(uncertainKey);
      const uncertain = !pending && Boolean(sessionStorage.getItem(uncertainKey));
      const locked = pending || uncertain;
      return pageHeader('Quầy Thu Ngân / Bán hàng mới', 'Chọn sản phẩm, kiểm tra đơn hàng và xác nhận thanh toán thủ công.', badge('CASH / TRANSFER'), 'Bán hàng') +
        (pending ? notice('Đang ghi nhận giao dịch', 'Vui lòng chờ máy chủ xác nhận kết quả.') : '') +
        (uncertain ? notice('Chưa xác định kết quả giao dịch trước', 'Không gửi lại đơn. Vui lòng đối soát lịch sử với chủ cửa hàng trước khi bắt đầu đơn khác.', 'error') + button('Đã đối soát — bắt đầu đơn mới', { id: 'reconcile-checkout', variant: 'secondary' }) : '') +
        `<div class="pos-layout"><div class="pos-catalog">${filters(search('Quét mã vạch hoặc tìm tên sản phẩm, SKU…') + `<div class="category-pills"><button type="button" class="category-pill ${!state.category ? 'active' : ''}" data-category="">Tất cả (${products.filter(p => p.isActive).length})</button>${categories.map(c => `<button type="button" class="category-pill ${state.category === c.id ? 'active' : ''}" data-category="${c.id}">${esc(c.name)}</button>`).join('')}</div>`)}<div class="product-grid">${state.status === 'loading' ? skeletonRows(6) : selected.length ? selected.flatMap(p => (p.variants?.length ? [...(Number(p.baseStock) > 0 ? [{ p, sku: p.sku, name: `${p.name} / Tồn chưa phân loại`, price: p.sellPrice, stock: p.baseStock, variantId: null }] : []), ...p.variants.filter(v => v.isActive).map(v => ({ p, v, sku: v.sku, name: `${p.name} / ${v.name}`, price: v.sellPrice, stock: v.stock, variantId: v.id }))] : [{ p, sku: p.sku, name: p.name, price: p.sellPrice, stock: p.stock, variantId: null }])).map(x => `<article class="product-card"><div class="product-card-top">${badge(x.sku)}${badge(Number(x.stock) > 0 ? 'Còn hàng' : 'Hết hàng', Number(x.stock) > 0 ? 'success' : 'error')}</div><div class="product-art" aria-hidden="true">${icon('box')}</div><h2>${esc(x.name)}</h2><p>Tồn: <strong>${qty(x.stock)}</strong> ${esc(x.p.unit)}</p><div class="product-price"><strong>${money(x.price)}</strong>${button('+', { attrs: `data-add="${x.p.id}" data-variant="${x.variantId || ''}" aria-label="Thêm ${esc(x.name)}"`, disabled: Number(x.stock) <= 0 || locked, variant: 'square' })}</div></article>`).join('') : empty('Không tìm thấy sản phẩm', 'Thử từ khóa khác hoặc bổ sung danh mục sản phẩm.')}</div></div><aside class="pos-ledger">${panel('Khách hàng thành viên', control('pos-customer', 'Khách hàng (tùy chọn)', { value: work.customerId, options: options(state.data.customers || [], c => `${c.name}${c.phone ? ` (${c.phone})` : ''}`, 'Khách vãng lai'), disabled: locked }) + `<small class="muted">Điểm thưởng / Voucher: chưa kết nối</small>`)}${panel(`Giỏ hàng thanh toán ${badge(`${cart.length} món`)}`, `<div class="cart-items">${cart.length ? cart.map(item => `<div class="cart-item"><div><strong>${esc(item.product.name)}${item.variant ? ` / ${esc(item.variant.name)}` : ''}</strong><small>${money(item.variant?.sellPrice ?? item.product.sellPrice)} × ${qty(item.quantity)}</small></div><div class="quantity-stepper">${button('−', { variant: 'ghost square', attrs: `data-quantity="${item.variantId ? `v${item.variantId}` : `p${item.productId}`}" data-delta="-1" aria-label="Giảm số lượng"`, disabled: locked })}<input type="number" min="0.001" step="0.001" value="${item.quantity}" data-cart-quantity="${item.variantId ? `v${item.variantId}` : `p${item.productId}`}" aria-label="Số lượng ${esc(item.product.name)}" ${locked ? 'disabled' : ''}>${button('+', { variant: 'ghost square', attrs: `data-quantity="${item.variantId ? `v${item.variantId}` : `p${item.productId}`}" data-delta="1" aria-label="Tăng số lượng"`, disabled: locked })}</div><strong>${money(Math.round((item.variant?.sellPrice ?? item.product.sellPrice) * item.quantity))}</strong>${button('×', { variant: 'ghost square', attrs: `data-remove="${item.variantId ? `v${item.variantId}` : `p${item.productId}`}" aria-label="Xóa ${esc(item.product.name)}"`, disabled: locked })}</div>`).join('') : empty('Giỏ hàng trống', 'Chọn sản phẩm ở danh sách bên trái.')}</div><div class="cart-totals"><div><span>Tổng tiền hàng</span><strong>${money(total)}</strong></div>${control('pos-discount', 'Giảm giá (VNĐ)', { type: 'number', value: work.discount, attrs: 'min="0" step="1"', disabled: locked })}<div class="cart-net"><span>TỔNG THANH TOÁN</span><strong>${money(net)}</strong></div></div>`, { actions: button('Xóa hết', { id: 'clear-cart', variant: 'ghost small', disabled: locked || !cart.length }) })}${panel('Phương thức thanh toán', `<div class="payment-choices">${['CASH', 'TRANSFER'].map(method => button(method === 'CASH' ? 'Tiền mặt (CASH)' : 'Chuyển khoản', { attrs: `data-payment="${method}" aria-pressed="${method === work.paymentMethod}"`, variant: method === work.paymentMethod ? '' : 'secondary', disabled: locked })).join('')}</div>${work.paymentMethod === 'CASH' ? `${control('customer-cash', 'Tiền khách đưa (VNĐ)', { type: 'number', value: work.customerCash, attrs: 'min="0" step="1"', disabled: locked })}<div class="change-preview"><span>Tiền thừa trả khách</span><strong id="change-preview">${money(Math.max(0, Number(work.customerCash || 0) - net))}</strong></div>` : notice('Xác nhận chuyển khoản thủ công', 'Kiểm tra tiền đã nhận trước khi xác nhận. Hệ thống không xác minh ngân hàng hoặc tạo mã QR.')}<div class="form-actions">${button('XÁC NHẬN ĐÃ THU TIỀN & HOÀN TẤT', { id: 'pay', icon: 'store', variant: 'accent full', disabled: locked || !cart.length || state.status !== 'ready' })}</div><small class="muted">Chỉ hiển thị hoàn tất khi máy chủ xác nhận đã lưu đơn hàng.</small>`)}</aside></div>` +
        notice('Phạm vi hệ thống hiện tại', 'Backend giữ nguyên phân bổ FIFO và giá vốn snapshot. Giữ đơn, voucher và in hóa đơn chuyên dụng đang chờ tích hợp.');
    },
    bind(root, state, draw, refresh) {
      const products = state.data.products || [];
      const input = root.querySelector('#screen-search'); input.value = state.search; input.oninput = () => { state.search = input.value; draw(); };
      root.querySelectorAll('[data-category]').forEach(b => b.onclick = () => { state.category = Number(b.dataset.category) || null; draw(); });
      root.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { const id = Number(b.dataset.add), variantId = Number(b.dataset.variant) || null, item = work.cart.find(i => i.productId === id && i.variantId === variantId); if (item) item.quantity++; else work.cart.push({ productId: id, variantId, quantity: 1 }); draw(); });
      root.querySelectorAll('[data-quantity]').forEach(b => b.onclick = () => { const key = b.dataset.quantity, item = work.cart.find(i => (i.variantId ? `v${i.variantId}` : `p${i.productId}`) === key); item.quantity = Math.max(0.001, Math.round((item.quantity + Number(b.dataset.delta)) * 1000) / 1000); draw(); });
      root.querySelectorAll('[data-cart-quantity]').forEach(i => i.onchange = () => { if (!i.reportValidity()) return; work.cart.find(c => (c.variantId ? `v${c.variantId}` : `p${c.productId}`) === i.dataset.cartQuantity).quantity = Number(i.value); draw(); });
      root.querySelectorAll('[data-remove]').forEach(b => b.onclick = () => { work.cart = work.cart.filter(i => (i.variantId ? `v${i.variantId}` : `p${i.productId}`) !== b.dataset.remove); draw(); });
      root.querySelector('#clear-cart').onclick = () => { work.cart = []; draw(); };
      root.querySelector('#pos-customer').onchange = e => { work.customerId = Number(e.target.value) || null; };
      root.querySelector('#pos-discount').onchange = e => { if (e.target.reportValidity()) { work.discount = Number(e.target.value); draw(); } };
      root.querySelectorAll('[data-payment]').forEach(b => b.onclick = () => { work.paymentMethod = b.dataset.payment; draw(); });
      const cash = root.querySelector('#customer-cash');
      if (cash) cash.oninput = () => { work.customerCash = cash.value; const total = work.cart.reduce((n, i) => n + Math.round(((products.find(p => p.id === i.productId)?.variants?.find(v => v.id === i.variantId)?.sellPrice ?? products.find(p => p.id === i.productId)?.sellPrice) || 0) * i.quantity), 0); root.querySelector('#change-preview').textContent = money(Math.max(0, Number(cash.value || 0) - total + work.discount)); };
      root.querySelector('#reconcile-checkout')?.addEventListener('click', () => {
        openModal('Xác nhận đã đối soát', `${notice('Không tự hoàn tiền hoặc tồn kho', 'Chỉ bắt đầu đơn mới sau khi đã kiểm tra kết quả với chủ cửa hàng. Thao tác này không gửi lại giao dịch cũ.')}<div class="form-actions">${button('Đã đối soát kết quả — tạo đơn mới', { id: 'confirm-reconcile' })}</div>`, { onMount(dialog) { dialog.querySelector('#confirm-reconcile').onclick = () => { work.reset(); sessionStorage.removeItem(uncertainKey); dialog.close(); refresh(); }; } });
      });
      root.querySelector('#pay').onclick = () => {
        if (pendingCheckouts.has(uncertainKey) || sessionStorage.getItem(uncertainKey)) return;
        const total = work.cart.reduce((n, i) => n + Math.round(((products.find(p => p.id === i.productId)?.variants?.find(v => v.id === i.variantId)?.sellPrice ?? products.find(p => p.id === i.productId)?.sellPrice) || 0) * i.quantity), 0), net = total - work.discount;
        if (work.discount < 0 || net < 0 || !Number.isFinite(net)) return flash('Giảm giá không hợp lệ.', true);
        if (work.paymentMethod === 'CASH' && Number(work.customerCash) < net) return flash('Tiền khách đưa chưa đủ.', true);
        openModal('Kiểm tra & xác nhận đã thu tiền', `<div class="total-banner"><span>TỔNG THANH TOÁN</span><strong>${money(net)}</strong></div><p>Phương thức: ${work.paymentMethod === 'CASH' ? 'Tiền mặt' : 'Chuyển khoản'}. Xác nhận bạn đã nhận tiền của khách trước khi hoàn tất.</p><p id="payment-error" role="alert" hidden></p><div class="form-actions">${button('Tôi đã thu tiền — hoàn tất đơn', { id: 'confirm-payment', variant: 'accent' })}</div>`, { onMount(dialog) {
          dialog.querySelector('#confirm-payment').onclick = async e => {
            if (pendingCheckouts.has(uncertainKey) || sessionStorage.getItem(uncertainKey)) return;
            const b = e.currentTarget; b.disabled = true; b.textContent = 'Đang ghi nhận…';
            const cart = work.cart;
            sessionStorage.setItem(uncertainKey, '1');
            const payment = retail.checkout({ items: cart.map(i => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity })), customerId: work.customerId, paymentMethod: work.paymentMethod, discount: work.discount });
            pendingCheckouts.set(uncertainKey, payment);
            draw();
            let sale;
            try {
              sale = await payment;
            } catch (error) {
              pendingCheckouts.delete(uncertainKey);
              if (error.status && error.status < 500) sessionStorage.removeItem(uncertainKey);
              dialog.close(); if (!ctx.isCurrent()) return; draw();
              flash(sessionStorage.getItem(uncertainKey) ? 'Chưa xác định kết quả giao dịch. Không gửi lại đơn trước khi đối soát.' : error.message, true);
              return;
            }
            pendingCheckouts.delete(uncertainKey);
            sessionStorage.removeItem(uncertainKey);
            if (work.cart === cart) { work.reset(); work.saleId = sale.id; }
            dialog.close();
            if (!ctx.isCurrent()) return;
            await refresh();
            if (!ctx.isCurrent()) return;
            openModal('Thanh toán hoàn tất', `<div class="receipt-success">${icon('shield')}<h3>Đã ghi nhận đơn #${sale.id}</h3><strong>${money(sale.netTotal)}</strong><p>${esc(sale.paymentMethod)} • PAID</p></div>${ctx.identity.role === 'OWNER' ? button('Xem chi tiết giao dịch', { id: 'open-sale', icon: 'receipt' }) : '<p>Chủ cửa hàng có thể kiểm tra giao dịch trong lịch sử bán hàng.</p>'}`, { onMount(receipt) { receipt.querySelector('#open-sale')?.addEventListener('click', () => { receipt.close(); ctx.go('SCR05'); }); } });
          };
        } });
      };
    }
  });
}
