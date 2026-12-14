import { useRef, useState } from 'react';
import { Badge, Button, DataTable, Field, Filters, Metrics, Modal, Notice, PageHeader, Panel, Screen, Search, Skeleton } from '../components/ui';
import { useResource } from '../hooks/useResource';
import { retail } from '../services/retail';

function RoleMatrix({ sectionRef }) {
  return <section id="rbac-matrix" ref={sectionRef}><Panel title="Ma trận phân quyền chi tiết"><div className="mini-grid">
    <article className="role-card"><h3><Badge variant="dark">OWNER</Badge></h3><p>Quản trị cửa hàng và dữ liệu tài chính trong phạm vi sở hữu.</p>
      <ul><li>Bán hàng &amp; tra cứu</li><li>Sản phẩm, khách hàng, nhập/điều chỉnh tồn kho</li><li>Cấu hình cửa hàng &amp; thành viên</li><li>Báo cáo doanh thu, chi phí, lợi nhuận và tham khảo</li></ul></article>
    <article className="role-card"><h3><Badge>STAFF</Badge></h3><p>Chỉ sử dụng chức năng bán hàng được cấp quyền.</p>
      <ul><li>POS &amp; thanh toán thủ công</li><li>Tra cứu sản phẩm, giá bán, khách hàng và tồn kho</li><li>Lịch sử bán hàng theo chính sách đã cấu hình</li><li>Không nhận giá nhập, COGS, chi phí hoặc lợi nhuận</li><li>Không chỉnh sửa danh mục, khách hàng hoặc cấu hình</li></ul></article>
  </div></Panel></section>;
}
export default function Staff() {
  const resource = useResource(retail.staff);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [pending, setPending] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(false);
  const [modalError, setModalError] = useState('');
  const matrix = useRef(null);
  const items = resource.data?.items || [];
  const filtered = items.filter(item => item.user.email.toLowerCase().includes(search.trim().toLowerCase()) && (!filter || String(item.isActive) === filter));
  async function toggle(item) {
    setPending(item.id); setError(''); setMessage('');
    try {
      await retail.setStaffActive(item.id, !item.isActive);
      setMessage(item.isActive ? 'Đã tắt truy cập STAFF.' : 'Đã bật truy cập STAFF.');
      resource.refresh();
    } catch (failure) { setError(failure.status ? failure.message : 'Không thể kết nối máy chủ. Vui lòng thử lại.'); }
    finally { setPending(null); }
  }
  async function attach(event) {
    event.preventDefault();
    if (pending === 'attach') return;
    const email = new FormData(event.currentTarget).get('staff-email').trim();
    setPending('attach'); setModalError('');
    try {
      await retail.addStaff(email);
      setDialog(false); setError(''); setMessage('Đã gắn tài khoản STAFF vào cửa hàng.');
      resource.refresh();
    } catch (failure) { setModalError(failure.status ? failure.message : 'Không thể kết nối máy chủ. Vui lòng thử lại.'); }
    finally { setPending(null); }
  }
  return <Screen id="SCR15" title="Quản lý nhân viên" resource={resource}>
    <PageHeader title="Quản lý Nhân viên & Quyền truy cập" subtitle="Quản lý các tài khoản STAFF đã có trong cửa hàng." group="Quản trị cửa hàng">
      <Button id="view-rbac" icon="shield" variant="secondary" onClick={() => matrix.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>Xem ma trận phân quyền</Button>
      <Button id="add-staff" icon="users" onClick={() => { setModalError(''); setDialog(true); }}>Thêm nhân viên</Button>
    </PageHeader>
    <Metrics values={[
      { label: 'TỔNG NHÂN VIÊN STAFF', value: resource.data ? items.length : '—', note: 'Chỉ thành viên STAFF của cửa hàng này', icon: 'users' },
      { label: 'CHỦ CỬA HÀNG OWNER', value: '1', note: 'Được xác minh từ phiên; không nằm trong danh sách STAFF', icon: 'shield' },
      { label: 'STAFF ĐANG HOẠT ĐỘNG', value: resource.data ? items.filter(item => item.isActive).length : '—', note: 'Có thể đăng nhập theo membership hiện hành', icon: 'store' },
      { label: 'STAFF ĐÃ TẮT', value: resource.data ? items.filter(item => !item.isActive).length : '—', note: 'Có thể bật lại nếu chưa hoạt động ở store khác', icon: 'clock' }
    ]}/>
    <Notice title="Cấp quyền đăng nhập (DEC06)">Chỉ gắn một User đã tồn tại bằng email đầy đủ. Màn hình này không tạo tài khoản/mật khẩu, không gửi lời mời và không đặt lại mật khẩu.</Notice>
    {error ? <Notice title="Không thể cập nhật nhân viên" variant="error">{error}</Notice> : message && <Notice title="Đã cập nhật" variant="success">{message}</Notice>}
    <Panel title="Danh sách nhân viên STAFF" subtitle="Danh sách chỉ chứa membership STAFF thuộc cửa hàng hiện tại. OWNER không thể bị vô hiệu hóa tại đây.">
      <Filters><Search placeholder="Tìm theo email tài khoản" id="staff-search" value={search} onChange={event => setSearch(event.target.value)}/>
        <Field id="staff-status-filter" label="Trạng thái" value={filter} onChange={event => setFilter(event.target.value)} options={[
          { value: '', label: 'Tất cả trạng thái' }, { value: 'true', label: 'Đang hoạt động' }, { value: 'false', label: 'Đã tắt' }
        ]}/></Filters>
      {resource.status === 'loading' ? <Skeleton/> : <DataTable headers={['Email tài khoản', 'Vai trò', 'Trạng thái', 'Thao tác']}
        rows={filtered.map(item => ({ key: item.id, cells: [
          <><strong>{item.user.email}</strong><small className="cell-note">User #{item.user.id}</small></>, <Badge>STAFF</Badge>,
          <Badge variant={item.isActive ? 'success' : 'warning'}>{item.isActive ? 'Hoạt động' : 'Đã tắt'}</Badge>,
          <Button variant="ghost small" disabled={pending === item.id} data-staff-id={item.id} data-next-active={!item.isActive}
            onClick={() => toggle(item)}>{pending === item.id ? 'Đang cập nhật…' : item.isActive ? 'Tắt truy cập' : 'Bật truy cập'}</Button>
        ] }))} emptyTitle={resource.status === 'error' ? 'Không thể tải danh sách nhân viên' : items.length && (search || filter) ? 'Không có nhân viên phù hợp' : 'Chưa có nhân viên STAFF'}
        emptyMessage={resource.status === 'error' ? 'Dùng nút Thử tải lại phía trên để lấy dữ liệu.' : items.length && (search || filter) ? 'Thử đổi từ khóa hoặc bộ lọc trạng thái.' : 'Thêm một tài khoản đã tồn tại bằng email đầy đủ để gắn STAFF vào cửa hàng này.'}/>}
    </Panel><RoleMatrix sectionRef={matrix}/>
    {dialog && <Modal title="Thêm tài khoản STAFF đã có" onClose={() => setDialog(false)} error={modalError}>
      <form id="staff-form" onSubmit={attach}><Field id="staff-email" label="Email đầy đủ của tài khoản" type="email" required maxLength={190} placeholder="nhanvien@example.com"/>
        <Field id="staff-role" label="Vai trò được gắn" defaultValue="STAFF" options={[{ value: 'STAFF', label: 'STAFF — Nhân viên' }]} disabled/>
        <Notice title="Không cấp credentials (DEC06)">Tài khoản phải tồn tại trước. Thao tác chỉ tạo membership STAFF; không tạo User/mật khẩu, gửi lời mời hoặc đặt lại mật khẩu.</Notice>
        <Button type="submit" variant="full" disabled={pending === 'attach'}>{pending === 'attach' ? 'Đang thêm…' : 'Gắn vào cửa hàng'}</Button></form></Modal>}
  </Screen>;
}
