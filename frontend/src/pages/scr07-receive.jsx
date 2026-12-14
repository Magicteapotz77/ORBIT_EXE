import { useState } from 'react';
import { Badge, Button, DataTable, Field, Notice, options, PageHeader, Panel, Screen, Skeleton } from '../components/ui';
import { useMutation } from '../hooks/useMutation';
import { useResource } from '../hooks/useResource';
import { retail } from '../services/retail';
import { day, money, qty } from '../utils/format';

const load = signal => Promise.all([retail.products(signal), retail.batches(signal)]);
const initial = { productId: '', variantId: '', quantity: '', unitCost: '' };
export default function Receive() {
  const resource = useResource(load);
  const mutation = useMutation();
  const [form, setForm] = useState(initial);
  const [message, setMessage] = useState('');
  const [products = [], batches = []] = resource.data || [];
  const product = products.find(row => row.id === Number(form.productId));
  const variants = product?.variants?.filter(row => row.isActive) || [];
  const variant = variants.find(row => row.id === Number(form.variantId));
  const total = Number(form.quantity) * Number(form.unitCost);
  const change = field => event => {
    const value = event.target.value;
    setForm(current => ({ ...current, [field]: value, ...(field === 'productId' ? { variantId: '' } : {}) }));
  };
  function submit(event) {
    event.preventDefault();
    setMessage('');
    mutation.run(async () => {
      await retail.receive(form);
      setForm(initial); setMessage('Đã nhập lô hàng và cập nhật tồn kho.'); resource.refresh();
    });
  }
  const needsProduct = resource.status !== 'ready';
  return <Screen id="SCR07" title="Nhập hàng theo lô" resource={resource} feedback={{ message: mutation.error || message, error: Boolean(mutation.error) }}>
    <PageHeader title="Tạo phiếu nhập hàng theo lô" subtitle="Ghi nhận số lượng và giá nhập cho một lô hàng mới." group="Sản phẩm & Kho"><Badge>OWNER ONLY</Badge></PageHeader>
    <Notice title="Phiếu nhập và biến động kho được ghi cùng nhau">Mỗi lần xác nhận tạo một lô hàng độc lập. Tồn kho chỉ thay đổi sau khi máy chủ xác nhận lưu thành công.</Notice>
    <div className="split-layout receipt-layout"><div><Panel title="Thông số nhập kho lô lẻ">
      <form id="receive-form" onSubmit={submit}>
        <Field id="productId" label="1. Chọn sản phẩm nhập lô" required disabled={needsProduct} value={form.productId} onChange={change('productId')} options={options(products, row => `${row.sku} — ${row.name}`)}/>
        <Field id="variantId" label="Biến thể (nếu có)" value={form.variantId} onChange={change('variantId')} required={!!variants.length}
          options={options(variants, row => `${row.sku} — ${row.name}`, variants.length ? 'Chọn biến thể' : 'Sản phẩm không có biến thể')}/>
        <div className="form-grid">
          <Field id="quantity" label="3. Số lượng nhập" type="number" required min="0.001" step="0.001" value={form.quantity} onChange={change('quantity')}/>
          <Field id="unitCost" label="4. Đơn giá nhập vốn (VNĐ)" type="number" required min="0" step="1" value={form.unitCost} onChange={change('unitCost')}/>
        </div><div className="total-banner"><span>TỔNG GIÁ TRỊ VỐN LÔ<br/><small>Số lượng nhập × Đơn giá vốn</small></span><strong id="receipt-total">{money(total)}</strong></div>
        <div className="form-actions"><Button type="submit" icon="box" disabled={needsProduct || mutation.saving}>{mutation.saving ? 'Đang lưu…' : 'Xác nhận nhập kho & cập nhật tồn'}</Button></div>
      </form>
    </Panel></div><div>
      <Panel title="Thẻ kiểm tra lô hàng" className="review-card"><span className="eyebrow">XÁC NHẬN TRƯỚC KHI GHI SỔ</span>
        <div className="review-product" id="receipt-product">{product ? `${product.sku} — ${product.name}${variant ? ` / ${variant.sku} — ${variant.name}` : ''}` : 'Chọn sản phẩm ở biểu mẫu.'}</div>
        <dl className="details-grid"><dt>Số lượng thực nhập</dt><dd id="review-quantity">{form.quantity ? `${qty(form.quantity)} ${product?.unit || ''}` : '—'}</dd>
          <dt>Giá vốn đơn vị</dt><dd id="review-cost">{form.unitCost ? money(form.unitCost) : '—'}</dd><dt>Tổng giá trị vốn lô</dt><dd id="review-total">{form.quantity || form.unitCost ? money(total) : '—'}</dd>
          <dt>Ngày nhập</dt><dd>Do máy chủ ghi nhận</dd></dl>
        <Notice title="Phạm vi đang hỗ trợ">Ghi nhận số lượng, giá vốn và biến động nhập kho (RECEIPT).</Notice>
      </Panel>
      <Panel title="5 lô vừa nhập gần đây" actions={<Button to="/SCR08" variant="ghost small">Xem tồn kho →</Button>}>
        {resource.status === 'loading' ? <Skeleton count={3}/> : <DataTable headers={['Mã lô', 'Sản phẩm', 'Nhập', 'Ngày']}
          rows={batches.slice(0, 5).map(batch => ({ key: batch.id, cells: [<Badge>#{batch.id}</Badge>,
            `${batch.product.name}${batch.variant ? ` / ${batch.variant.name}` : ''}`, qty(batch.receivedQty), day(batch.receivedAt)] }))}/>}
      </Panel>
    </div></div>
  </Screen>;
}
