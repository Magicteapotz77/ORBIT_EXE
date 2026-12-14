import { useCallback, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Badge, Button, DataTable, Field, Filters, Metrics, Notice, PageHeader, Panel, Pagination, Screen, Search, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useResource } from '../hooks/useResource';
import { useTableFilters } from '../hooks/useTableFilters';
import { retail } from '../services/retail';
import { date, money, qty } from '../utils/format';

function Detail({ sale, owner }) {
  return <><div className="sale-detail-head"><h3>Hóa đơn #{sale.id}</h3><Badge variant="success">{sale.status}</Badge><p>{date(sale.paidAt)}</p></div>
    <div className="customer-mini"><strong>{sale.customer?.name || 'Khách vãng lai'}</strong><small>{sale.customer?.phone || ''}</small></div><h3>Chi tiết mặt hàng đã bán</h3>
    {sale.items.map(item => <div className="sale-item" key={item.id}><strong>{item.product.name}{item.variant ? ` / ${item.variant.name}` : ''}</strong>
      <div>{money(item.sellPriceSnapshot)} × {qty(item.quantity)}<b>{money(Math.round(item.sellPriceSnapshot * Number(item.quantity)))}</b></div>
      {owner && item.batches.map(batch => <small key={batch.id}>Lô #{batch.batchId}: {qty(batch.quantity)} • Giá vốn snapshot {money(batch.unitCostSnapshot)}</small>)}</div>)}
    <div className="total-banner"><span>TỔNG CỘNG THANH TOÁN</span><strong>{money(sale.netTotal)}</strong></div>
    <dl className="details-grid"><dt>Giảm giá</dt><dd>{money(sale.discount)}</dd><dt>Phương thức</dt><dd>{sale.paymentMethod}</dd></dl>
    <Notice title="Đã ghi nhận bởi máy chủ">Tổng tiền và giá bán sử dụng thông tin đã lưu tại thời điểm giao dịch.</Notice>
    <Button disabled variant="secondary full" title="Chờ chính sách DEC02 / DEC09">Yêu cầu hủy hóa đơn</Button></>;
}
export default function Sales() {
  const { identity, work, setWork } = useAuth();
  const owner = identity.role === 'OWNER';
  const params = useParams();
  const resource = useResource(retail.sales);
  const filter = useTableFilters();
  const sales = resource.data || [];
  const candidates = sales.filter(row => `${row.id} ${row.customer?.name || ''}`.toLocaleLowerCase('vi').includes(filter.query.toLocaleLowerCase('vi')) &&
    (!filter.first || row.paymentMethod === filter.first) && (!filter.second || row.status === filter.second));
  const pathId = /^\d+$/.test(params['*']) ? Number(params['*']) : null;
  useEffect(() => {
    if (pathId) setWork(current => ({ ...current, saleId: pathId }));
  }, [pathId, setWork]);
  const selected = work.saleId || pathId || sales[0]?.id;
  const load = useCallback(signal => retail.sale(selected, signal), [selected]);
  const detail = useResource(load, owner && Boolean(selected) && resource.status === 'ready');
  const sum = method => sales.filter(row => row.status === 'PAID' && (!method || method === row.paymentMethod)).reduce((total, row) => total + row.netTotal, 0);
  return <Screen id="SCR05" title="Lịch sử bán hàng" resource={resource}>
    <Metrics values={owner ? [
      { label: 'DOANH THU GIAO DỊCH', value: resource.data && money(sum()), note: 'Trong tối đa 100 đơn đã tải', icon: 'receipt' },
      { label: 'TỔNG SỐ ĐƠN ĐÃ TẢI', value: resource.data?.length, note: 'Không phải tổng toàn cửa hàng', icon: 'store' },
      { label: 'CHUYỂN KHOẢN', value: resource.data && money(sum('TRANSFER')), note: 'Các đơn PAID đã tải' },
      { label: 'TIỀN MẶT (CASH)', value: resource.data && money(sum('CASH')), note: 'Các đơn PAID đã tải', icon: 'receipt' }
    ] : [{ label: 'LỊCH SỬ BÁN HÀNG', note: 'Phạm vi hàng dữ liệu chưa được phê duyệt', icon: 'receipt' }]}/>
    <PageHeader title="Lịch sử bán hàng & Giao dịch" subtitle="Quản lý hóa đơn và tra cứu giao dịch đã hoàn tất." group="Bán hàng">
      <Button id="reload-sales" icon="clock" variant="secondary" onClick={() => { resource.refresh(); detail.refresh(); }}>Làm mới</Button>
      <Button icon="receipt" disabled variant="ghost" title="Chức năng in chưa được tích hợp">In danh sách</Button></PageHeader>
    <Filters><Search placeholder="Tìm mã hóa đơn hoặc tên khách hàng…" value={filter.query} onChange={filter.search}/>
      <Field id="method-filter" label="Phương thức" value={filter.first} onChange={filter.firstChange} options={[
        { value: '', label: 'Tất cả phương thức' }, { value: 'CASH', label: 'Tiền mặt (CASH)' }, { value: 'TRANSFER', label: 'Chuyển khoản' }
      ]}/><Field id="sale-status" label="Trạng thái" value={filter.second} onChange={filter.secondChange} options={[
        { value: '', label: 'Tất cả trạng thái' }, { value: 'PAID', label: 'Đã thanh toán (PAID)' }, { value: 'VOID', label: 'Đã hủy (VOID)' }
      ]}/><Field id="history-period" label="Khoảng thời gian" disabled type="date" hint="API hiện trả tối đa 100 đơn gần nhất."/></Filters>
    {!owner && <Notice title="Phạm vi lịch sử nhân viên" variant="warning">Backend hiện từ chối lịch sử STAFF cho đến khi chính sách phạm vi được phê duyệt. Không tải dữ liệu hóa đơn của chủ cửa hàng.</Notice>}
    <div className="split-layout sales-layout"><div><Panel title="Sổ giao dịch gần đây">{resource.status === 'loading' ? <Skeleton/> : <>
      <DataTable headers={['Mã hóa đơn', 'Thời gian', 'Khách hàng', 'Tổng tiền', 'Phương thức', 'Trạng thái', 'Chi tiết']}
        emptyTitle={owner ? 'Chưa có giao dịch phù hợp' : 'Chưa có phạm vi lịch sử được cấp quyền'}
        rows={candidates.slice((filter.page - 1) * 8, filter.page * 8).map(row => ({ key: row.id, cells: [
          <strong>#{row.id}</strong>, date(row.paidAt), row.customer?.name || 'Khách vãng lai', money(row.netTotal), <Badge>{row.paymentMethod}</Badge>,
          <Badge variant={row.status === 'PAID' ? 'success' : 'error'}>{row.status}</Badge>,
          <Button variant="secondary small" data-sale={row.id} onClick={() => setWork(current => ({ ...current, saleId: row.id }))}>Xem</Button>
        ] }))}/><Pagination count={candidates.length} page={filter.page} onPage={filter.setPage}/></>}</Panel></div>
      <aside><Panel title="Chi tiết giao dịch" className="sale-detail"><div id="sale-detail">{detail.status === 'loading' ? <Skeleton count={3}/>
        : detail.status === 'error' ? <Notice title="Không thể tải chi tiết" variant="error">{detail.error}</Notice>
          : detail.data ? <Detail sale={detail.data} owner={owner}/> : 'Chọn một hóa đơn trong danh sách để xem sản phẩm và thanh toán.'}</div></Panel></aside></div>
    <Notice title="Chính sách hủy hóa đơn đang chờ phê duyệt">Không tự hoàn tiền, đổi trạng thái VOID hoặc hoàn tồn kho. DEC02 / DEC09 phải được xác định trước khi mở thao tác hủy.</Notice>
  </Screen>;
}
