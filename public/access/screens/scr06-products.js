import { resourceScreen } from '../screen.js';
import { retail } from '../services/retail.js';
import { esc, icon, money, qty, pageHeader, button, metrics, panel, filters, search, table, paginator, bindPagination, control, options, badge, openModal, submit, skeletonRows } from '../ui.js';

export async function render(ctx) {
  const owner = ctx.identity.role === 'OWNER';
  return resourceScreen(ctx, {
    id: 'SCR06', title: 'Danh mục & Sản phẩm',
    load: async signal => {
      const [products, categories] = await Promise.all([retail.products(signal), retail.categories(signal)]);
      return { products, categories };
    },
    view: state => {
      const products = state.data.products || [];
      const categories = state.data.categories || [];
      const selected = products.filter(product =>
        `${product.sku} ${product.name}`.toLocaleLowerCase('vi').includes(state.search.toLocaleLowerCase('vi')) &&
        (!state.category || product.categoryId === Number(state.category)) &&
        (!state.active || String(product.isActive) === state.active)
      );
      state.total = selected.length;
      const rows = selected.slice((state.page - 1) * 8, state.page * 8).map(product => [
        badge(product.sku),
        `<div class="cell-product">${icon('box')}<div><strong>${esc(product.name)}</strong><small>${esc(product.category?.name || 'Chưa phân nhóm')}</small></div></div>`,
        esc(product.category?.name || '—'),
        esc(product.unit),
        `<strong>${money(product.sellPrice)}</strong>`,
        badge(product.variants?.length ? `${product.variants.length} biến thể` : 'Sản phẩm đơn'),
        qty(product.stock),
        badge(product.isActive ? 'Đang bán' : 'Tạm ngừng', product.isActive ? 'success' : 'muted'),
        ...(owner ? [button('Sửa', { icon: 'edit', variant: 'ghost small', attrs: `data-edit="${product.id}"` })] : [])
      ]);

      return pageHeader(
        'Danh mục & Sản phẩm kinh doanh',
        owner ? 'Quản lý danh mục, thông tin sản phẩm, biến thể và giá bán.' : 'Tra cứu danh mục và giá bán trong cửa hàng.',
        owner ? button('Quản lý danh mục', { id: 'categories', icon: 'grid', variant: 'secondary' }) + button('Thêm sản phẩm mới', { id: 'add-product', icon: 'plus' }) : '',
        'Sản phẩm & Kho'
      ) +
        metrics([
          { label: 'TỔNG SỐ MẶT HÀNG', value: state.status === 'ready' ? products.length : '—', note: `${categories.length} danh mục`, icon: 'box' },
          { label: 'ĐANG KINH DOANH', value: state.status === 'ready' ? products.filter(product => product.isActive).length : '—', note: 'Có thể chọn tại POS', icon: 'store' },
          { label: 'SẢN PHẨM CÓ BIẾN THỂ', value: state.status === 'ready' ? products.filter(product => product.variants?.length).length : '—', note: 'Size, màu sắc hoặc phân loại', icon: 'grid' },
          { label: 'TẠM NGỪNG', value: state.status === 'ready' ? products.filter(product => !product.isActive).length : '—', note: 'Không chọn cho đơn bán mới', icon: 'warning' }
        ]) +
        filters(
          search('Tìm theo mã SKU, tên sản phẩm…') +
          control('category-filter', 'Danh mục', { value: state.category, options: options(categories, category => category.name, 'Tất cả danh mục') }) +
          control('active-filter', 'Trạng thái', { value: state.active, options: [{ value: '', label: 'Tất cả trạng thái' }, { value: 'true', label: 'Đang bán' }, { value: 'false', label: 'Tạm ngừng' }] })
        ) +
        panel(
          'Danh sách hàng hóa',
          state.status === 'loading' ? skeletonRows() : table(
            ['Mã SKU', 'Tên sản phẩm', 'Danh mục', 'ĐVT', 'Giá niêm yết', 'Phân loại', 'Tồn kho', 'Trạng thái', ...(owner ? ['Thao tác'] : [])],
            rows
          ) + paginator(selected.length, state.page),
          { subtitle: 'Giá bán và tồn kho lấy từ cửa hàng hiện tại.' }
        );
    },
    bind(root, state, draw, refresh) {
      const products = state.data.products || [];
      const categories = state.data.categories || [];
      const input = root.querySelector('#screen-search');
      input.value = state.search;
      input.oninput = () => { state.search = input.value; state.page = 1; draw(); };
      root.querySelector('#category-filter').onchange = event => { state.category = event.target.value; state.page = 1; draw(); };
      root.querySelector('#active-filter').onchange = event => { state.active = event.target.value; state.page = 1; draw(); };
      bindPagination(root, state, draw, state.total);

      function edit(product = {}) {
        const existingVariants = product.variants || [];
        const variantRows = product.id
          ? `<div class="variant-list"><div class="list-row"><strong>Biến thể sản phẩm</strong>${button('Thêm biến thể', { variant: 'secondary small', attrs: 'type="button" data-variant-add' })}</div>${existingVariants.map(variant => `<div class="list-row"><span>${esc(variant.sku)} — ${esc(variant.name)} · ${money(variant.sellPrice)} · Tồn ${qty(variant.stock)}</span>${button('Sửa', { variant: 'ghost small', attrs: `type="button" data-variant-edit="${variant.id}"` })}</div>`).join('') || '<small class="muted">Sản phẩm chưa có biến thể.</small>'}</div>`
          : '';

        openModal(
          product.id ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới',
          `<form id="product-form">
            ${control('sku', 'Mã SKU nhận diện', { value: product.sku, required: true, attrs: 'maxlength="60"' })}
            ${control('name', 'Tên sản phẩm kinh doanh', { value: product.name, required: true, attrs: 'maxlength="180"' })}
            <div class="form-grid">
              ${control('categoryId', 'Danh mục', { value: product.categoryId, options: options(categories, category => category.name, 'Chưa phân nhóm') })}
              ${control('unit', 'Đơn vị tính', { value: product.unit || 'Cái', required: true, attrs: 'maxlength="20"' })}
            </div>
            ${control('sellPrice', 'Giá bán niêm yết (VNĐ)', { value: product.sellPrice, type: 'number', required: true, attrs: 'min="0" step="1"' })}
            ${control('isActive', 'Trạng thái kinh doanh', { value: String(product.isActive !== false), options: [{ value: 'true', label: 'Đang bán' }, { value: 'false', label: 'Tạm ngừng' }] })}
            ${variantRows}
            ${product.id ? '' : control('variantsText', 'Biến thể (không bắt buộc)', { type: 'textarea', hint: 'Mỗi dòng theo định dạng: SKU | Tên biến thể | Size | Màu | Giá bán. Ví dụ: AO-TRANG-S | Áo trắng size S | S | Trắng | 150000.' })}
            <div class="form-actions">${button('Lưu sản phẩm', { type: 'submit', icon: 'box' })}</div>
          </form>`,
          {
            drawer: true,
            onMount(dialog) {
              dialog.querySelector('form').onsubmit = event => {
                event.preventDefault();
                submit(event.target, async data => {
                  await retail.saveProduct(data, product.id);
                  dialog.close();
                  state.message = product.id ? 'Đã cập nhật sản phẩm.' : 'Đã thêm sản phẩm mới.';
                  await refresh();
                });
              };

              dialog.querySelector('[data-variant-add]')?.addEventListener('click', () => {
                openModal('Thêm biến thể sản phẩm', `<form id="variant-form">
                  ${control('sku', 'Mã SKU biến thể', { required: true, attrs: 'maxlength="60"' })}
                  ${control('name', 'Tên biến thể', { required: true, attrs: 'maxlength="120"' })}
                  <div class="form-grid">
                    ${control('size', 'Kích thước / Size')}
                    ${control('color', 'Màu sắc')}
                  </div>
                  ${control('sellPrice', 'Giá bán (VNĐ)', { type: 'number', required: true, attrs: 'min="0" step="1"' })}
                  <div class="form-actions">${button('Lưu biến thể', { type: 'submit' })}</div>
                </form>`, {
                  onMount(variantDialog) {
                    variantDialog.querySelector('form').onsubmit = event => {
                      event.preventDefault();
                      submit(event.target, async data => {
                        await retail.createVariant(product.id, data);
                        variantDialog.close();
                        dialog.close();
                        state.message = 'Đã thêm biến thể sản phẩm.';
                        await refresh();
                      });
                    };
                  }
                });
              });

              dialog.querySelectorAll('[data-variant-edit]').forEach(editButton => {
                editButton.onclick = () => {
                  const variant = existingVariants.find(item => item.id === Number(editButton.dataset.variantEdit));
                  if (!variant) return;
                  openModal('Chỉnh sửa biến thể', `<form id="variant-form">
                    ${control('sku', 'Mã SKU biến thể', { value: variant.sku, required: true, attrs: 'maxlength="60"' })}
                    ${control('name', 'Tên biến thể', { value: variant.name, required: true, attrs: 'maxlength="120"' })}
                    <div class="form-grid">
                      ${control('size', 'Kích thước / Size', { value: variant.size })}
                      ${control('color', 'Màu sắc', { value: variant.color })}
                    </div>
                    ${control('sellPrice', 'Giá bán (VNĐ)', { value: variant.sellPrice, type: 'number', required: true, attrs: 'min="0" step="1"' })}
                    ${control('isActive', 'Trạng thái', { value: String(variant.isActive), options: [{ value: 'true', label: 'Đang bán' }, { value: 'false', label: 'Tạm ngừng' }] })}
                    <div class="form-actions">${button('Lưu biến thể', { type: 'submit' })}</div>
                  </form>`, {
                    onMount(variantDialog) {
                      variantDialog.querySelector('form').onsubmit = event => {
                        event.preventDefault();
                        submit(event.target, async data => {
                          await retail.saveVariant(product.id, variant.id, data);
                          variantDialog.close();
                          dialog.close();
                          await refresh();
                        });
                      };
                    }
                  });
                };
              });
            }
          }
        );
      }

      if (!owner) return;
      root.querySelector('#add-product').onclick = () => edit();
      root.querySelectorAll('[data-edit]').forEach(buttonElement => {
        buttonElement.onclick = () => edit(products.find(product => product.id === Number(buttonElement.dataset.edit)));
      });
      root.querySelector('#categories').onclick = () => openModal(
        'Quản lý danh mục',
        `<div id="category-list">${categories.map(category => `<div class="list-row">${icon('box')} ${esc(category.name)}</div>`).join('') || '<p>Chưa có danh mục.</p>'}</div>
        <form id="category-form">${control('categoryName', 'Tên danh mục mới', { required: true, attrs: 'maxlength="120"' })}${button('Thêm danh mục', { type: 'submit', icon: 'plus' })}</form>`,
        {
          onMount(dialog) {
            dialog.querySelector('form').onsubmit = event => {
              event.preventDefault();
              submit(event.target, async data => {
                await retail.createCategory(data.categoryName);
                dialog.close();
                state.message = 'Đã thêm danh mục.';
                await refresh();
              });
            };
          }
        }
      );
    }
  });
}
