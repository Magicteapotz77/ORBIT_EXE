import { useRef, useState } from 'react';
import { Badge, Button, DataTable, Field, Filters, Metrics, Modal, options, PageHeader, Panel, Pagination, Screen, Search, Skeleton } from '../components/ui';
import { Icon } from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import { useMutation } from '../hooks/useMutation';
import { useResource } from '../hooks/useResource';
import { useTableFilters } from '../hooks/useTableFilters';
import { retail } from '../services/retail';
import { money, qty } from '../utils/format';

const load = signal => Promise.all([retail.products(signal), retail.categories(signal)]);
const statuses = [{ value: 'true', label: 'Đang bán' }, { value: 'false', label: 'Tạm ngừng' }];
const attributesLabel = rows => (rows || []).map(row => `${row.name}: ${row.value}`).join(' · ');
function ProductEditor({ product, categories, close, save, saving, error, editVariant }) {
  const sequence = useRef(0);
  const [attributes, setAttributes] = useState(() => (product.attributes?.length ? product.attributes : [{ name: '', value: '' }])
    .map((attribute, index) => ({ ...attribute, index })));
  function add() {
    const index = product.attributes?.length + 1 || 1;
    const id = index + sequence.current++;
    setAttributes(rows => [...rows, { index: id, name: '', value: '' }]);
  }
  function change(index, key, value) {
    setAttributes(rows => rows.map(row => row.index === index ? { ...row, [key]: value } : row));
  }
  function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    data.attributes = attributes.map(row => ({ name: row.name.trim(), value: row.value.trim() })).filter(row => row.name || row.value);
    save(data);
  }
  return <Modal title={product.id ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới'} drawer onClose={close} error={error}>
    <form id="product-form" onSubmit={submit}>
      <Field id="sku" label="Mã SKU nhận diện" defaultValue={product.sku} required maxLength={60}/>
      <Field id="name" label="Tên sản phẩm kinh doanh" defaultValue={product.name} required maxLength={180}/>
      <div className="form-grid"><Field id="categoryId" label="Danh mục" defaultValue={product.categoryId ?? ''} options={options(categories, row => row.name, 'Chưa phân nhóm')}/>
        <Field id="unit" label="Đơn vị tính" defaultValue={product.unit || 'Cái'} required maxLength={20}/></div>
      <Field id="sellPrice" label="Giá bán niêm yết (VNĐ)" defaultValue={product.sellPrice} type="number" required min={0} step={1}/>
      <Field id="isActive" label="Trạng thái kinh doanh" defaultValue={String(product.isActive !== false)} options={statuses}/>
      <section className="product-attributes"><div className="list-row"><div><strong>Thuộc tính sản phẩm (không bắt buộc)</strong><small className="muted">Ví dụ: Thương hiệu, chất liệu, xuất xứ, kiểu dáng…</small></div>
        <Button variant="secondary small" data-attribute-add onClick={add}>Thêm thuộc tính</Button></div>
        <div id="product-attribute-rows">{attributes.map(({ index, name, value }) => <div key={index} className="form-grid product-attribute-row">
          <Field id={`attributeName${index}`} label="Tên thuộc tính" maxLength={60} value={name} placeholder="VD: Thương hiệu" onChange={event => change(index, 'name', event.target.value)}/>
          <Field id={`attributeValue${index}`} label="Giá trị gốc" maxLength={160} value={value} placeholder="VD: Nike" onChange={event => change(index, 'value', event.target.value)}/>
          <Button variant="ghost small" data-attribute-remove onClick={() => setAttributes(rows => rows.filter(row => row.index !== index))}>Xóa</Button>
        </div>)}</div>
      </section>
      {product.id && <div className="variant-list"><div className="list-row"><strong>Biến thể sản phẩm</strong>
        <Button variant="secondary small" data-variant-add onClick={() => editVariant({})}>Thêm biến thể</Button></div>
        {product.variants?.length ? product.variants.map(variant => <div key={variant.id} className="list-row"><span>{variant.sku} — {variant.name} · {money(variant.sellPrice)} · Tồn {qty(variant.stock)}{variant.attributes?.length ? ` · ${attributesLabel(variant.attributes)}` : ''}</span>
          <Button variant="ghost small" data-variant-edit={variant.id} onClick={() => editVariant(variant)}>Sửa</Button></div>) : <small className="muted">Sản phẩm chưa có biến thể.</small>}</div>}
      <div className="form-actions"><Button type="submit" icon="box" disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu sản phẩm'}</Button></div>
    </form>
  </Modal>;
}
function VariantEditor({ product, variant, close, save, saving, error }) {
  const attributes = product.attributes || [];
  function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    data.attributes = attributes.map((attribute, index) => ({ name: attribute.name, value: data[`attributeValue${index}`] || '' }));
    save(data);
  }
  return <Modal title={variant.id ? 'Chỉnh sửa biến thể' : 'Thêm biến thể sản phẩm'} onClose={close} error={error}>
    <form id="variant-form" onSubmit={submit}>
      <Field id="sku" label="Mã SKU biến thể" required defaultValue={variant.sku} maxLength={60}/>
      <Field id="name" label="Tên biến thể" required defaultValue={variant.name} maxLength={120}/>
      <div className="form-grid"><Field id="size" label="Kích thước / Size" defaultValue={variant.size || ''}/><Field id="color" label="Màu sắc" defaultValue={variant.color || ''}/></div>
      {attributes.length > 0 && <div className="product-attributes"><strong>{variant.id ? 'Thuộc tính gốc của sản phẩm' : 'Nhập lại các thuộc tính gốc của sản phẩm'}</strong>
        {!variant.id && <small className="muted">Các trường này bắt buộc cho từng biến thể.</small>}
        {attributes.map((attribute, index) => <Field key={attribute.name} id={`attributeValue${index}`} label={attribute.name} required
          defaultValue={variant.attributes?.find(row => row.name === attribute.name)?.value || ''} placeholder={variant.id ? '' : `Giá trị ${attribute.name}`}/>)}</div>}
      <Field id="sellPrice" label="Giá bán (VNĐ)" type="number" defaultValue={variant.sellPrice} required min={0} step={1}/>
      {variant.id && <Field id="isActive" label="Trạng thái" defaultValue={String(variant.isActive)} options={statuses}/>}
      <div className="form-actions"><Button type="submit" disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu biến thể'}</Button></div>
    </form>
  </Modal>;
}
export default function Products() {
  const owner = useAuth().identity.role === 'OWNER';
  const resource = useResource(load);
  const mutation = useMutation();
  const filter = useTableFilters();
  const [dialog, setDialog] = useState(null);
  const [message, setMessage] = useState('');
  const [products = [], categories = []] = resource.data || [];
  const eligible = products.filter(row => `${row.sku} ${row.name}`.toLocaleLowerCase('vi').includes(filter.query.toLocaleLowerCase('vi')) &&
    (!filter.first || row.categoryId === Number(filter.first)) && (!filter.second || String(row.isActive) === filter.second));
  function open(value) { mutation.clear(); setDialog(value); }
  function save(operation, feedback = '') {
    mutation.run(async () => { await operation(); setDialog(null); setMessage(feedback); resource.refresh(); });
  }
  function submitCategory(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (dialog.category) save(() => retail.renameCategory(dialog.category.id, data.get('name')), 'Đã cập nhật danh mục.');
    else save(() => retail.createCategory(data.get('categoryName')), 'Đã thêm danh mục.');
  }
  return <Screen id="SCR06" title="Danh mục & Sản phẩm" resource={resource} feedback={{ message }}>
    <PageHeader title="Danh mục & Sản phẩm kinh doanh" subtitle={owner ? 'Quản lý danh mục, thông tin sản phẩm, biến thể và giá bán.' : 'Tra cứu danh mục và giá bán trong cửa hàng.'} group="Sản phẩm & Kho">
      {owner && <><Button id="categories" icon="grid" variant="secondary" onClick={() => open({ type: 'categories' })}>Quản lý danh mục</Button>
        <Button id="add-product" icon="plus" onClick={() => open({ type: 'product', product: {} })}>Thêm sản phẩm mới</Button></>}
    </PageHeader>
    <Metrics values={[
      { label: 'TỔNG SỐ MẶT HÀNG', value: resource.data ? products.length : '—', note: `${categories.length} danh mục`, icon: 'box' },
      { label: 'ĐANG KINH DOANH', value: resource.data ? products.filter(row => row.isActive).length : '—', note: 'Có thể chọn tại POS', icon: 'store' },
      { label: 'SẢN PHẨM CÓ BIẾN THỂ', value: resource.data ? products.filter(row => row.variants?.length).length : '—', note: 'Size, màu sắc hoặc phân loại', icon: 'grid' },
      { label: 'TẠM NGỪNG', value: resource.data ? products.filter(row => !row.isActive).length : '—', note: 'Không chọn cho đơn bán mới', icon: 'warning' }
    ]}/>
    <Filters><Search placeholder="Tìm theo mã SKU, tên sản phẩm…" value={filter.query} onChange={filter.search}/>
      <Field id="category-filter" label="Danh mục" value={filter.first} onChange={filter.firstChange} options={options(categories, category => category.name, 'Tất cả danh mục')}/>
      <Field id="active-filter" label="Trạng thái" value={filter.second} onChange={filter.secondChange} options={[{ value: '', label: 'Tất cả trạng thái' }, ...statuses]}/>
    </Filters>
    <Panel title="Danh sách hàng hóa" subtitle="Giá bán và tồn kho lấy từ cửa hàng hiện tại.">
      {resource.status === 'loading' ? <Skeleton/> : <>
        <DataTable headers={['Mã SKU', 'Tên sản phẩm', 'Danh mục', 'ĐVT', 'Giá niêm yết', 'Phân loại', 'Tồn kho', 'Trạng thái', ...(owner ? ['Thao tác'] : [])]}
          rows={eligible.slice((filter.page - 1) * 8, filter.page * 8).map(product => ({ key: product.id, cells: [
            <Badge>{product.sku}</Badge>, <div className="cell-product"><Icon name="box"/><div><strong>{product.name}</strong><small>{product.category?.name || 'Chưa phân nhóm'}</small>
              {!!product.attributes?.length && <small>{attributesLabel(product.attributes)}</small>}</div></div>,
            product.category?.name || '—', product.unit, <strong>{money(product.sellPrice)}</strong>, <Badge>{product.variants?.length ? `${product.variants.length} biến thể` : 'Sản phẩm đơn'}</Badge>,
            qty(product.stock), <Badge variant={product.isActive ? 'success' : 'muted'}>{product.isActive ? 'Đang bán' : 'Tạm ngừng'}</Badge>,
            ...(owner ? [<Button icon="edit" variant="ghost small" data-edit={product.id} onClick={() => open({ type: 'product', product })}>Sửa</Button>] : [])
          ] }))}/><Pagination count={eligible.length} page={filter.page} onPage={filter.setPage}/></>}
    </Panel>
    {dialog?.type === 'product' && <ProductEditor product={dialog.product} categories={categories} close={() => setDialog(null)} saving={mutation.saving} error={mutation.error}
      save={data => save(() => retail.saveProduct(data, dialog.product.id), dialog.product.id ? 'Đã cập nhật sản phẩm.' : 'Đã thêm sản phẩm mới.')}
      editVariant={variant => open({ type: 'variant', variant, product: dialog.product })}/>}
    {dialog?.type === 'variant' && <VariantEditor product={dialog.product} variant={dialog.variant} close={() => setDialog(null)} saving={mutation.saving} error={mutation.error}
      save={data => dialog.variant.id ? save(() => retail.saveVariant(dialog.product.id, dialog.variant.id, data))
        : save(() => retail.createVariant(dialog.product.id, data), 'Đã thêm biến thể sản phẩm.')}/>}
    {dialog?.type === 'categories' && <Modal key={dialog.category ? 'rename' : 'list'} title={dialog.category ? 'Đổi tên danh mục' : 'Quản lý danh mục'} onClose={() => setDialog(null)} error={mutation.error}>
      {dialog.category ? <form id="rename-category-form" onSubmit={submitCategory}><Field id="name" label="Tên danh mục" required defaultValue={dialog.category.name} maxLength={120}/>
        <Button type="submit" disabled={mutation.saving}>Lưu thay đổi</Button></form> : <>
        <div id="category-list">{categories.length ? categories.map(category => <div key={category.id} className="list-row"><span><Icon name="box"/> {category.name}</span>
          <Button variant="ghost small" data-category-edit={category.id} onClick={() => open({ type: 'categories', category })}>Đổi tên</Button></div>) : <p>Chưa có danh mục.</p>}</div>
        <form id="category-form" onSubmit={submitCategory}><Field id="categoryName" label="Tên danh mục mới" required maxLength={120}/>
          <Button type="submit" icon="plus" disabled={mutation.saving}>Thêm danh mục</Button></form>
      </>}
    </Modal>}
  </Screen>;
}
