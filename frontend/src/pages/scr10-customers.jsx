import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, DataTable, Field, Filters, Metrics, Modal, Notice, PageHeader, Panel, Pagination, Screen, Search, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useResource } from '../hooks/useResource';
import { useTableFilters } from '../hooks/useTableFilters';
import { retail } from '../services/retail';
import { date, day, money } from '../utils/format';

export default function Customers() {
  const { identity, setWork } = useAuth();
  const owner = identity.role === 'OWNER';
  const navigate = useNavigate();
  const resource = useResource(retail.customers);
  const filter = useTableFilters();
  const [selectedId, setSelectedId] = useState(null);
  const [editor, setEditor] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const customers = resource.data || [];
  const selected = customers.find(item => item.id === selectedId) || customers[0];
  const id = selected?.id;
  const load = useCallback(signal => retail.customerSales(id, signal), [id]);
  const purchases = useResource(load, owner && !!id);
  const filtered = customers.filter(c => `${c.name} ${c.phone || ''}`.toLocaleLowerCase('vi').includes(filter.query.toLocaleLowerCase('vi')));
  function goPos(customerId) { setWork(work => ({ ...work, customerId })); navigate('/SCR04'); }
  function edit(customer = {}) { setError(''); setEditor(customer); }
  async function save(event) {
    event.preventDefault();
    if (saving) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true); setError('');
    try { await retail.saveCustomer(data, editor.id); setEditor(null); setMessage('Đã lưu hồ sơ khách hàng.'); resource.refresh(); }
    catch (failure) { setError(failure.status ? failure.message : 'Không thể kết nối máy chủ. Vui lòng thử lại.'); }
    finally { setSaving(false); }
  }
  return <Screen id="SCR10" title="Khách hàng" resource={resource} feedback={{ message }}>
    <PageHeader title="Quản lý khách hàng" subtitle={owner ? 'Tra cứu và duy trì hồ sơ khách hàng của cửa hàng.' : 'Tìm khách hàng để chọn cho đơn bán mới.'} group="Khách hàng">
      {owner && <Button id="add-customer" icon="users" onClick={() => edit()}>Thêm khách hàng mới</Button>}</PageHeader>
    <Metrics values={[{ label: 'TỔNG KHÁCH HÀNG', value: resource.data?.length, note: 'Hồ sơ thuộc cửa hàng', icon: 'users' }]}/>
    <div className="split-layout customer-layout"><div><Filters><Search placeholder="Tìm theo họ tên, số điện thoại…" value={filter.query} onChange={filter.search}/></Filters>
      <Panel title="Danh sách khách hàng">{resource.status === 'loading' ? <Skeleton/> : <>
        <DataTable headers={['Khách hàng', 'Điện thoại', 'Ngày tạo', 'Thao tác']} rows={filtered.slice((filter.page - 1) * 8, filter.page * 8).map(c => ({
          key: c.id, cells: [
            <button className="row-select" data-select={c.id} onClick={() => setSelectedId(c.id)}><span className="avatar">{c.name.slice(0, 1)}</span><strong>{c.name}</strong></button>,
            c.phone || '—', day(c.createdAt), <>{owner && <Button icon="edit" variant="ghost small" data-edit={c.id} onClick={() => edit(c)}>Sửa</Button>}
              <Button variant="secondary small" data-pos={c.id} onClick={() => goPos(c.id)}>Chọn</Button></>
          ]
        }))}/><Pagination count={filtered.length} page={filter.page} onPage={filter.setPage}/></>}</Panel>
    </div><div><Panel title={selected?.name || 'Hồ sơ khách hàng'} className="customer-detail">
      {selected ? <div className="customer-profile"><span className="avatar large">{selected.name.slice(0, 1)}</span><div><h3>{selected.name}</h3><p>{selected.phone || 'Chưa có số điện thoại'}</p><small>Gia nhập: {day(selected.createdAt)}</small></div></div>
        : <p className="muted">Chọn một khách hàng trong danh sách để xem hồ sơ.</p>}
      {owner && <Panel title="Lịch sử mua hàng gần đây"><div id="customer-purchases" className="muted">
        {purchases.status === 'loading' ? 'Đang tải lịch sử mua hàng…' : purchases.status === 'error' ? purchases.error : purchases.data?.length
          ? <DataTable headers={['Mã đơn', 'Thời gian', 'Thanh toán', 'Tổng tiền', 'Trạng thái']} rows={purchases.data.map(s => ({ key: s.id, cells: [
            `#${s.id}`, date(s.paidAt), s.paymentMethod, money(s.netTotal), <Badge variant={s.status === 'PAID' ? 'success' : 'muted'}>{s.status}</Badge>
          ] }))}/> : 'Khách hàng chưa có đơn mua.'}</div></Panel>}
      <div className="form-actions"><Button id="customer-pos" icon="store" disabled={!selected} onClick={() => goPos(id)}>Tạo đơn POS cho khách này</Button></div>
    </Panel></div></div>
    <Notice title="Thông tin khách hàng">{owner ? 'Hồ sơ gồm họ tên và số điện thoại; lịch sử mua hàng chỉ chủ cửa hàng được xem.' : 'Bạn được tra cứu và chọn khách hàng. Chỉnh sửa hồ sơ chỉ dành cho chủ cửa hàng.'}</Notice>
    {editor && <Modal title={editor.id ? 'Chỉnh sửa khách hàng' : 'Thêm khách hàng mới'} onClose={() => setEditor(null)} error={error}>
      <form id="customer-form" onSubmit={save}><Field id="name" label="Họ và tên khách hàng" required defaultValue={editor.name} maxLength={160}/>
        <Field id="phone" label="Số điện thoại" type="tel" defaultValue={editor.phone || ''} maxLength={30} hint="Số điện thoại là tùy chọn theo RDS."/>
        <div className="form-actions"><Button type="submit" icon="users" disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu khách hàng'}</Button></div></form></Modal>}
  </Screen>;
}
