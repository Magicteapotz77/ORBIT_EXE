import { useState } from 'react';
import { Badge, Button, DataTable, Field, Notice, options, PageHeader, Panel, Screen } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useMutation } from '../hooks/useMutation';
import { useResource } from '../hooks/useResource';
import { retail } from '../services/retail';
import { money, qty } from '../utils/format';

const load = signal => Promise.all([retail.products(signal), retail.batches(signal), retail.movements(signal)]);
const initial = { productId: '', batchId: '', amount: '', reason: '', direction: 'reduce' };
function movementRows(movements) {
  const running = new Map();
  return movements.map(movement => {
    const delta = Number(movement.delta);
    const before = running.has(movement.batchId) ? running.get(movement.batchId) : Number(movement.batch.availableQty) - delta;
    running.set(movement.batchId, before);
    return { key: movement.id, cells: [
      <Badge>#{movement.id}</Badge>, new Date(movement.createdAt).toLocaleString('vi-VN'),
      `${movement.batch.product.name}${movement.batch.variant ? ` / ${movement.batch.variant.name}` : ''}`, `#${movement.batchId}`, qty(before),
      <strong className={delta < 0 ? 'negative' : 'positive'}>{delta > 0 ? '+' : ''}{qty(delta)}</strong>, qty(before + delta),
      movement.reason || (movement.type === 'RECEIPT' ? 'Nhập hàng' : movement.type === 'SALE' ? `Bán hàng #${movement.referenceId || ''}` : movement.type), movement.actor
    ] };
  });
}
export default function Adjustment() {
  const { identity } = useAuth();
  const resource = useResource(load);
  const mutation = useMutation();
  const [form, setForm] = useState(initial);
  const [message, setMessage] = useState('');
  const [products = [], batches = [], movements = []] = resource.data || [];
  const selection = batches.filter(row => row.productId === Number(form.productId));
  const batch = selection.find(row => row.id === Number(form.batchId));
  const total = selection.reduce((sum, row) => sum + Number(row.availableQty), 0);
  const delta = Number(form.amount) * (form.direction === 'reduce' ? -1 : 1);
  const change = field => event => {
    const value = event.target.value;
    setForm(current => ({ ...current, [field]: value, ...(field === 'productId' ? { batchId: '' } : {}) }));
  };
  function submit(event) {
    event.preventDefault();
    setMessage('');
    mutation.run(async () => {
      await retail.adjust({ batchId: form.batchId, delta, reason: form.reason });
      setForm(initial); setMessage('Đã ghi nhận điều chỉnh tồn kho.'); resource.refresh();
    });
  }
  const ready = resource.status === 'ready';
  return <Screen id="SCR09" title="Điều chỉnh tồn kho" resource={resource} feedback={{ message: mutation.error || message, error: Boolean(mutation.error) }}>
    <PageHeader title="Tạo phiếu điều chỉnh tồn kho" subtitle="Chọn lô hàng, ghi nhận biến động và lý do kiểm kê." group="Sản phẩm & Kho"><Badge>OWNER ONLY</Badge></PageHeader>
    <Notice title="Quy chuẩn ghi nhận biến động">Máy chủ xác định người thực hiện từ phiên đăng nhập và lưu biến động cùng thay đổi tồn kho. Không sử dụng điều chỉnh thay cho hoàn tiền tự động.</Notice>
    <div className="split-layout"><div><Panel title="Thông tin điều chỉnh thực tế"><form id="adjustment-form" onSubmit={submit}>
      <div className="form-grid">
        <Field id="productId" label="Sản phẩm kiểm kê" required disabled={!ready} value={form.productId} onChange={change('productId')} options={options(products, row => `${row.sku} — ${row.name}`)}/>
        <Field id="batchId" label="Lô hàng áp dụng" required disabled={!ready} value={form.batchId} onChange={change('batchId')} options={options(selection, row => `#${row.id} — Còn ${qty(row.availableQty)}`, form.productId ? 'Chọn lô…' : 'Chọn sản phẩm trước')}/>
      </div><fieldset className="choice-group"><legend>Loại hình tác động kho</legend>
        <label><input type="radio" name="direction" value="reduce" checked={form.direction === 'reduce'} onChange={change('direction')}/> Giảm tồn kho<small>Hư hỏng, chênh lệch kiểm kê</small></label>
        <label><input type="radio" name="direction" value="increase" checked={form.direction === 'increase'} onChange={change('direction')}/> Tăng tồn kho<small>Kiểm đếm thực tế thừa</small></label>
      </fieldset><div className="adjustment-preview"><div><small>Tồn hệ thống</small><strong id="old-stock">{batch ? qty(batch.availableQty) : '—'}</strong></div>
        <Field id="amount" label="Số lượng biến động" type="number" required min="0.001" step="0.001" value={form.amount} onChange={change('amount')}/>
        <div><small>Tồn kho mới sau duyệt</small><strong id="new-stock">{batch ? qty(Number(batch.availableQty) + delta) : '—'}</strong></div>
      </div><Field id="reason" label="Lý do điều chỉnh" required maxLength={255} placeholder="Nhập lý do theo biên bản kiểm kê" hint="Không áp đặt danh sách mã lý do chưa được phê duyệt." value={form.reason} onChange={change('reason')}/>
      <div className="actor-strip">{identity.user.email} <Badge>OWNER</Badge></div>
      <div className="form-actions"><Button id="reset-adjustment" variant="secondary" onClick={() => { setForm(initial); mutation.clear(); }}>Làm lại</Button>
        <Button type="submit" icon="shield" disabled={!ready || mutation.saving}>{mutation.saving ? 'Đang lưu…' : 'Xác nhận điều chỉnh kho'}</Button></div>
    </form></Panel></div><div>
      <Panel title="Thông tin lô hiện tại" className="review-card"><div id="batch-preview" className="review-product">{batch ? `${batch.product.name} • Lô #${batch.id}` : 'Chọn sản phẩm và lô để xem thông tin.'}</div>
        <dl className="details-grid"><dt>Số lượng hiện có</dt><dd id="batch-stock">{batch ? qty(batch.availableQty) : '—'}</dd><dt>Giá vốn đơn vị</dt><dd id="batch-cost">{batch ? money(batch.unitCost) : '—'}</dd><dt>Tác động giá trị tồn</dt><dd id="cost-impact">{batch ? money(delta * batch.unitCost) : '—'}</dd></dl></Panel>
      <Panel title="Phân bố tồn theo lô"><div id="batch-distribution" className="distribution-bars">{selection.length
        ? selection.map(row => <div className="distribution-row" key={row.id}><span>#{row.id}</span><progress max={total || 1} value={Number(row.availableQty)}/><strong>{qty(row.availableQty)}</strong></div>)
        : form.productId ? 'Chưa có lô hàng.' : 'Chưa chọn sản phẩm.'}</div></Panel>
      <Notice title="Kiểm tra số lượng trước khi xác nhận">Kết quả tồn kho không được âm. Mỗi điều chỉnh được lưu thành một biến động kho có người thực hiện và lý do.</Notice>
    </div></div>
    <Panel title="Lịch sử biến động kho gần đây"><DataTable headers={['Mã biến động', 'Ngày giờ', 'Sản phẩm', 'Lô', 'Tồn trước', 'Thay đổi', 'Tồn sau', 'Loại / Lý do', 'Người thực hiện']}
      rows={movementRows(movements)} emptyTitle="Chưa có biến động kho" emptyMessage="Các phiếu nhập, bán hàng và điều chỉnh sẽ xuất hiện tại đây."/></Panel>
  </Screen>;
}
