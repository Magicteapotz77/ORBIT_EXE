import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useResource } from '../hooks/useResource';
import { permittedGroups } from '../routes/policy';
import { api } from '../services/api';
import { retail } from '../services/retail';
import { money, date } from '../utils/format';
import { Button, DataTable, Empty, Notice, Panel, Search } from '../components/ui';

const loadDashboard = signal => api('dashboard', { signal });
function Tile({ label, value, note, dark = false }) {
  return <article className={`tile ${dark ? 'dark' : ''}`}><span>{label}</span><strong>{value}</strong><small>{note}</small></article>;
}
export default function Dashboard() {
  const { identity, config } = useAuth();
  const owner = identity.role === 'OWNER';
  const dashboard = useResource(loadDashboard);
  const loadProducts = useCallback(signal => retail.products(signal), []);
  const catalog = useResource(loadProducts, !owner && dashboard.status === 'ready');
  const [query, setQuery] = useState('');
  const data = dashboard.data;
  const selected = catalog.data?.filter(p => p.isActive && `${p.sku} ${p.name}`.toLocaleLowerCase('vi').includes(query.toLocaleLowerCase('vi'))).slice(0, 4);
  useEffect(() => { document.title = `${owner ? 'Tổng quan chủ cửa hàng' : 'Bàn làm việc nhân viên'} | ORBIT`; }, [owner]);
  return <><section className={`welcome ${owner ? '' : 'staff-welcome'}`}><div><span className="eyebrow">{owner ? 'KHÔNG GIAN CHỦ CỬA HÀNG' : 'STAFF • KHÔNG GIAN BÁN HÀNG'}</span><h1>{owner ? 'Tổng quan hoạt động kinh doanh' : 'Bàn làm việc Nhân viên bán hàng'}</h1><p>{owner ? 'Theo dõi cửa hàng và truy cập các chức năng quản lý được cấp quyền.' : 'Chào mừng bạn! Các công cụ bán hàng và tra cứu nằm trong menu điều hướng.'}</p></div><Link className="primary" to="/SCR04">＋ Bán hàng mới (POS)</Link></section>
    <div id="dashboard-data" aria-live="polite">{dashboard.status === 'loading' && <p className="loading" role="status">Đang tải tổng quan cửa hàng…</p>}
      {dashboard.status === 'error' && <div className="panel"><p role="alert">Không thể tải tổng quan cửa hàng.</p><button className="primary" id="retry" onClick={dashboard.refresh}>Thử lại</button></div>}
      {data && <><section className="tiles" aria-label="Tóm tắt cửa hàng">
        <Tile label="MẶT HÀNG ĐANG BÁN" value={data.summary.products} note="Sản phẩm đang hoạt động"/>
        <Tile label="LÔ HÀNG CÒN TỒN" value={data.summary.batches} note="Lô có số lượng khả dụng"/>
        <Tile label="KHÁCH HÀNG" value={data.summary.customers} note="Hồ sơ trong cửa hàng"/>
        {owner ? <Tile label="DOANH THU THỰC NHẬN" value={money(data.finance.revenue)} note="Toàn thời gian • Chỉ đơn PAID" dark/>
          : <Tile label="QUYỀN TRUY CẬP" value="Bán hàng" note="Tra cứu sản phẩm, tồn kho & khách hàng" dark/>}
      </section>
      {!owner && <Panel title="Tra cứu nhanh giá bán lẻ & Tồn kệ" subtitle="Chỉ giá bán và số lượng khả dụng.">
        <Search id="dashboard-search" placeholder="Nhập SKU hoặc tên sản phẩm…" value={query} onChange={e => setQuery(e.target.value)}/>
        <div id="dashboard-products" className="dashboard-product-grid" aria-live="polite">{catalog.status === 'loading' ? 'Đang tải sản phẩm…'
          : catalog.status === 'error' ? <Notice title="Không thể tải tra cứu" variant="error">Vui lòng mở màn hình Sản phẩm &amp; Danh mục để thử lại.</Notice>
            : selected?.length ? selected.map(p => <Link key={p.id} className="soft-card dashboard-product" to="/SCR06"><small>{p.sku}</small><strong>{p.name}</strong><span>{money(p.sellPrice)}</span><small>Tồn khả dụng: {p.stock} {p.unit}</small></Link>) : <Empty title="Không tìm thấy sản phẩm"/>}</div>
      </Panel>}
      <div className="dashboard-grid">{owner ? <Panel title="Chi phí và lợi nhuận theo kỳ"><p>Chọn kỳ ở từng màn để xem chi phí, giá vốn hàng bán (COGS) và lợi nhuận ước tính.</p><div className="form-actions"><Button to="/SCR12" variant="secondary">Xem chi phí hoạt động</Button><Button to="/SCR13" variant="secondary">Xem giá vốn và lợi nhuận</Button></div></Panel>
        : <section className="panel"><h2>Công cụ bán hàng &amp; tra cứu</h2><p className="muted">Chọn chức năng được cấp quyền để bắt đầu.</p><div className="quick-links">
          {permittedGroups('STAFF')[0].items.map(([id, name, icon]) => <Link key={id} to={`/${id}`}><span>{icon}</span><strong>{name}</strong><small>{id} →</small></Link>)}</div></section>}
        <aside className="panel"><h2>Không gian cửa hàng</h2><div className="store-card"><span className="store-icon">▱</span><div><strong>{data.store.name}</strong><small>{config?.businessTypes?.find(t => t.code === data.store.businessType)?.label || data.store.businessType}</small></div></div>
          <dl><dt>Vai trò hiện tại</dt><dd>{owner ? 'Chủ cửa hàng' : 'Nhân viên'}</dd><dt>Múi giờ</dt><dd>Asia/Ho_Chi_Minh</dd><dt>Trạng thái</dt><dd><span className="status-dot"/> Đang hoạt động</dd></dl>
          <p className="hint">{owner ? 'Quản lý cửa hàng và các mục tài chính từ menu điều hướng.' : 'Chỉ các chức năng được cấp quyền mới xuất hiện trong menu.'}</p></aside>
      </div>{owner ? <section className="panel"><h2>Giao dịch gần nhất</h2><p className="muted">Giao dịch thuộc cửa hàng hiện tại • Toàn thời gian</p><div className="table-scroll">
          <table><thead><tr>{['Mã đơn', 'Thời gian', 'Thanh toán', 'Tổng tiền', 'Trạng thái'].map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{data.recentSales.length ? data.recentSales.map(s => <tr key={s.id}><td>#{s.id}</td><td>{date(s.paidAt)}</td><td>{s.paymentMethod === 'CASH' ? 'Tiền mặt' : 'Chuyển khoản'}</td><td>{money(s.netTotal)}</td><td><span className="badge">{s.status}</span></td></tr>)
            : <tr><td colSpan={5} className="empty">Chưa có giao dịch nào.</td></tr>}</tbody></table>
        </div><Link className="ui-button secondary" to="/SCR05">Xem lịch sử bán hàng →</Link></section>
        : <div className="dashboard-grid"><Panel title="Lịch sử ca trực hôm nay"><DataTable headers={['Mã hóa đơn', 'Thời gian', 'Số món', 'Thanh toán', 'Trạng thái']} rows={[]} emptyTitle="Chưa có phạm vi lịch sử được cấp quyền" emptyMessage="Chính sách lịch sử STAFF và dữ liệu ca trực đang chờ phê duyệt."/></Panel>
          <Panel title="Ưu tiên xuất kho"><Notice title="Quy tắc xuất kho hiện tại">Hệ thống đang sử dụng FIFO — nhập trước, xuất trước.</Notice></Panel></div>}</>}
    </div></>;
}
