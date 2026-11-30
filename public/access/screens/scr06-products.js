import { resourceScreen } from '../screen.js';
import { retail } from '../services/retail.js';
import { esc, icon, money, qty, pageHeader, button, metrics, panel, filters, search, table, paginator, bindPagination, control, options, badge, notice, openModal, submit, skeletonRows } from '../ui.js';

export async function render(ctx) {
  const owner = ctx.identity.role === 'OWNER';
  return resourceScreen(ctx, {
    id: 'SCR06', title: 'Danh mục & Sản phẩm',
    load: async signal => { const [products, categories] = await Promise.all([retail.products(signal), retail.categories(signal)]); return { products, categories }; },
    view: state => {
      const products = state.data.products || [], categories = state.data.categories || [];
      const selected = products.filter(p => `${p.sku} ${p.name}`.toLocaleLowerCase('vi').includes(state.search.toLocaleLowerCase('vi')) && (!state.category || p.categoryId === Number(state.category)) && (!state.active || String(p.isActive) === state.active));
      state.total = selected.length;
      const rows = selected.slice((state.page - 1) * 8, state.page * 8).map(p => [badge(p.sku), `<div class="cell-product">${icon('box')}<div><strong>${esc(p.name)}</strong><small>${esc(p.category?.name || 'Chưa phân nhóm')}</small></div></div>`, esc(p.category?.name || '—'), esc(p.unit), `<strong>${money(p.sellPrice)}</strong>`, badge('Chưa hỗ trợ HSD'), qty(p.stock), badge(p.isActive ? 'Đang bán' : 'Tạm ngừng', p.isActive ? 'success' : 'muted'), ...(owner ? [button('Sửa', { icon: 'edit', variant: 'ghost small', attrs: `data-edit="${p.id}"` })] : [])]);
      return pageHeader('Danh mục & Sản phẩm kinh doanh', owner ? 'Quản lý danh mục, đơn vị, giá bán và trạng thái kinh doanh.' : 'Tra cứu danh mục và giá bán trong cửa hàng.', owner ? button('Quản lý danh mục', { id: 'categories', icon: 'grid', variant: 'secondary' }) + button('Thêm sản phẩm mới', { id: 'add-product', icon: 'plus' }) : '', 'Sản phẩm & Kho') +
        metrics([{ label: 'TỔNG SỐ MẶT HÀNG', value: state.status === 'ready' ? products.length : '—', note: `${categories.length} danh mục`, icon: 'box' }, { label: 'ĐANG KINH DOANH', value: state.status === 'ready' ? products.filter(p => p.isActive).length : '—', note: 'Có thể chọn tại POS', icon: 'store' }, { label: 'THEO DÕI HẠN SỬ DỤNG', note: 'Chưa có trường HSD trong API', icon: 'calendar' }, { label: 'TẠM NGỪNG', value: state.status === 'ready' ? products.filter(p => !p.isActive).length : '—', note: 'Không chọn cho đơn bán mới', icon: 'warning' }]) +
        filters(search('Tìm theo mã SKU, tên sản phẩm…') + control('category-filter', 'Danh mục', { value: state.category, options: options(categories, c => c.name, 'Tất cả danh mục') }) + control('active-filter', 'Trạng thái', { value: state.active, options: [{ value: '', label: 'Tất cả trạng thái' }, { value: 'true', label: 'Đang bán' }, { value: 'false', label: 'Tạm ngừng' }] }) + control('expiry-filter', 'Theo dõi HSD', { options: [{ value: '', label: 'Chưa kết nối' }], disabled: true })) +
        panel('Danh sách hàng hóa', state.status === 'loading' ? skeletonRows() : table(['Mã SKU', 'Tên sản phẩm', 'Danh mục', 'ĐVT', 'Giá niêm yết', 'Theo dõi HSD', 'Tồn kho', 'Trạng thái', ...(owner ? ['Thao tác'] : [])], rows) + paginator(selected.length, state.page), { subtitle: 'Giá bán và tồn kho lấy từ cửa hàng hiện tại.' }) +
        notice('Thông tin lô hàng được quản lý riêng', 'Giá nhập, hạn sử dụng và tồn theo lô thuộc màn hình Nhập hàng / Tồn kho. Trường theo dõi HSD của sản phẩm đang chờ backend.');
    },
    bind(root, state, draw, refresh) {
      const products = state.data.products || [], categories = state.data.categories || [];
      const input = root.querySelector('#screen-search'); input.value = state.search;
      input.oninput = () => { state.search = input.value; state.page = 1; draw(); };
      root.querySelector('#category-filter').onchange = e => { state.category = e.target.value; state.page = 1; draw(); };
      root.querySelector('#active-filter').onchange = e => { state.active = e.target.value; state.page = 1; draw(); };
      bindPagination(root, state, draw, state.total);
      function edit(product = {}) {
        openModal(product.id ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới', `<form id="product-form">${control('sku', 'Mã SKU nhận diện', { value: product.sku, required: true, attrs: 'maxlength="60"' })}${control('name', 'Tên sản phẩm kinh doanh', { value: product.name, required: true, attrs: 'maxlength="180"' })}<div class="form-grid">${control('categoryId', 'Danh mục', { value: product.categoryId, options: options(categories, c => c.name, 'Chưa phân nhóm') })}${control('unit', 'Đơn vị tính', { value: product.unit, required: true, attrs: 'maxlength="20"' })}</div>${control('sellPrice', 'Giá bán niêm yết (VNĐ)', { value: product.sellPrice, type: 'number', required: true, attrs: 'min="0" step="1"' })}${control('isActive', 'Trạng thái kinh doanh', { value: String(product.isActive !== false), options: [{ value: 'true', label: 'Đang bán' }, { value: 'false', label: 'Tạm ngừng' }] })}${control('hasExpiry', 'Theo dõi hạn sử dụng', { disabled: true, hint: 'Chưa có trường tương ứng trong API.' })}${control('description', 'Mô tả ngắn / Vị trí kệ', { disabled: true, type: 'textarea' })}<div class="form-actions">${button('Lưu sản phẩm', { type: 'submit', icon: 'box' })}</div></form>`, { drawer: true, onMount(dialog) {
          dialog.querySelector('form').onsubmit = e => { e.preventDefault(); submit(e.target, async data => { await retail.saveProduct(data, product.id); dialog.close(); state.message = 'Đã lưu sản phẩm.'; await refresh(); }); };
        } });
      }
      if (!owner) return;
      root.querySelector('#add-product').onclick = () => edit();
      root.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => edit(products.find(p => p.id === Number(b.dataset.edit))));
      root.querySelector('#categories').onclick = () => openModal('Quản lý danh mục', `<div id="category-list">${categories.map(c => `<div class="list-row">${icon('box')} ${esc(c.name)}</div>`).join('') || '<p>Chưa có danh mục.</p>'}</div><form id="category-form">${control('categoryName', 'Tên danh mục mới', { required: true, attrs: 'maxlength="120"' })}${button('Thêm danh mục', { type: 'submit', icon: 'plus' })}</form>`, { onMount(dialog) {
        dialog.querySelector('form').onsubmit = e => { e.preventDefault(); submit(e.target, async data => { await retail.createCategory(data.categoryName); dialog.close(); state.message = 'Đã thêm danh mục.'; await refresh(); }); };
      } });
    }
  });
}
