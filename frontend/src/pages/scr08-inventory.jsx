import { useState } from 'react';
import { Badge, Button, DataTable, Field, Filters, Metrics, Modal, PageHeader, Panel, Pagination, Screen, Search, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useResource } from '../hooks/useResource';
import { useTableFilters } from '../hooks/useTableFilters';
import { retail } from '../services/retail';
import { day, money, qty } from '../utils/format';

export default function Inventory() {
  const owner = useAuth().identity.role === 'OWNER';
  const resource = useResource(retail.batches);
  const filter = useTableFilters();
  const [batch, setBatch] = useState(null);
  const batches = resource.data || [];
  const selection = batches.filter(row => `${row.id} ${row.product.name} ${row.product.sku}`.toLocaleLowerCase('vi').includes(filter.query.toLocaleLowerCase('vi')) && (!filter.first || Number(row.availableQty) > 0));
  return <Screen id="SCR08" title="Tồn kho" resource={resource}>
    <PageHeader title="Quản lý tồn kho theo lô" subtitle="Kiểm tra số lượng hàng hóa và giá trị vốn tồn trong cửa hàng." group="Sản phẩm & Kho">
      {owner && <Button to="/SCR07" icon="plus">Nhập lô hàng mới</Button>}</PageHeader>
    <Metrics values={[
      { label: 'TỔNG SỐ LÔ TRONG KHO', value: resource.data?.length, note: 'Theo dữ liệu lô hàng', icon: 'box' },
      { label: 'LÔ CÒN HÀNG', value: resource.data?.filter(row => Number(row.availableQty) > 0).length, note: 'Có số lượng khả dụng', icon: 'store' },
      { label: 'LÔ ĐÃ HẾT TỒN', value: resource.data?.filter(row => Number(row.availableQty) <= 0).length, note: 'Không còn số lượng', icon: 'box' },
      ...(owner ? [{ label: 'TỔNG GIÁ TRỊ VỐN TỒN KHO', value: resource.data && money(batches.reduce((sum, row) => sum + Number(row.availableQty) * row.unitCost, 0)), note: 'Số lượng khả dụng × giá vốn' }] : [])
    ]}/>
    <Filters><Search placeholder="Tìm tên sản phẩm, SKU hoặc mã lô…" value={filter.query} onChange={filter.search}/>
      <Field id="stock-filter" label="Số lượng" value={filter.first} onChange={filter.firstChange} options={[{ value: '', label: 'Tất cả lô' }, { value: 'positive', label: 'Chỉ lô còn tồn' }]}/></Filters>
    <Panel title="Danh sách tồn theo lô">{resource.status === 'loading' ? <Skeleton/> : <>
      <DataTable headers={['Tên sản phẩm & SKU', 'Mã lô', 'Ngày nhập', 'Số lượng tồn', ...(owner ? ['Giá vốn/ĐV', 'Giá trị tồn'] : []), 'Thao tác']}
        rows={selection.slice((filter.page - 1) * 8, filter.page * 8).map(row => ({ key: row.id, cells: [
          <><strong>{row.product.name}</strong><small className="cell-note">SKU: {row.variant?.sku || row.product.sku}</small>{row.variant && <small className="cell-note">{row.variant.name}</small>}</>,
          <Badge>#{row.id}</Badge>, day(row.receivedAt), <><strong>{qty(row.availableQty)}</strong> {row.product.unit}</>,
          ...(owner ? [money(row.unitCost), money(Number(row.availableQty) * row.unitCost)] : []),
          <Button variant="secondary small" data-batch={row.id} onClick={() => setBatch(row)}>Chi tiết</Button>
        ] }))}/><Pagination count={selection.length} page={filter.page} onPage={filter.setPage}/>
    </>}</Panel>
    {batch && <Modal title={`Chi tiết lô #${batch.id}`} onClose={() => setBatch(null)}>
      <h3>{batch.product.name}</h3><dl className="details-grid"><dt>SKU</dt><dd>{batch.variant?.sku || batch.product.sku}</dd>
        {batch.variant && <><dt>Biến thể</dt><dd>{batch.variant.name}</dd></>}<dt>Ngày nhập</dt><dd>{day(batch.receivedAt)}</dd>
        <dt>Đã nhập</dt><dd>{qty(batch.receivedQty)}</dd><dt>Còn tồn</dt><dd>{qty(batch.availableQty)} {batch.product.unit}</dd>
        {owner && <><dt>Giá vốn</dt><dd>{money(batch.unitCost)}</dd></>}</dl></Modal>}
  </Screen>;
}
