import { useCallback, useRef, useState } from 'react';
import { Button, DataTable, Field, Metrics, Notice, PageHeader, Panel, Pagination, Screen, Skeleton, Unavailable } from '../components/ui';
import { DateRange, validRange } from '../components/DateRange';
import { useResource } from '../hooks/useResource';
import { retail } from '../services/retail';
import { localToday, moneyExact } from '../utils/format';

const dateLabel = value => value.split('-').reverse().join('/');
const blank = () => ({ category: '', amountVnd: '', note: '', expenseDate: localToday() });
export default function Expenses() {
  const [period, setPeriod] = useState(() => ({ from: `${localToday().slice(0, 7)}-01`, to: localToday(), page: 1, pageSize: 10 }));
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const categoryInput = useRef(null);
  const valid = validRange(period);
  const load = useCallback(signal => retail.expenses(period, signal), [period]);
  const report = useResource(load, valid);
  const { items = [], total = 0, periodTotalVnd } = report.data ?? {};

  function reset() { setEditing(null); setForm(blank()); setError(''); }
  function edit(expense) {
    setEditing(expense.id);
    setForm({ ...expense, note: expense.note || '' });
    setError('');
    categoryInput.current?.focus();
  }
  const change = field => event => setForm(current => ({ ...current, [field]: event.target.value }));
  async function save(event) {
    event.preventDefault();
    if (inFlight.current || !event.currentTarget.reportValidity()) return;
    const data = { category: form.category.trim(), amountVnd: form.amountVnd, expenseDate: form.expenseDate, note: form.note.trim() };
    if (!data.category || data.category.length > 80 || !/^(0|[1-9]\d*)$/.test(data.amountVnd) || !data.expenseDate || data.note.length > 255) {
      setError('Kiểm tra danh mục, số tiền nguyên không âm, ngày chi và độ dài ghi chú.');
      return;
    }
    inFlight.current = true;
    setSaving(true); setError(''); setMessage('');
    try {
      await (editing ? retail.updateExpense(editing, data) : retail.createExpense(data));
      reset();
      if (period.page !== 1) setPeriod(current => ({ ...current, page: 1 }));
      else report.refresh();
      setMessage('Đã lưu khoản chi.');
    } catch (failure) { setError(failure.status ? failure.message : 'Không thể kết nối máy chủ. Thông tin đang nhập được giữ lại.'); }
    finally { inFlight.current = false; setSaving(false); }
  }
  const rows = items.map(item => ({ key: item.id, cells: [
    <><strong>#{item.id}</strong><small className="muted">{dateLabel(item.expenseDate)}</small></>, <strong>{item.category}</strong>,
    <strong>{moneyExact(item.amountVnd)}</strong>, item.note || '—',
    <Button icon="edit" variant="ghost small" data-edit-expense={item.id} onClick={() => edit(item)}>Sửa</Button>
  ] }));
  return <Screen id="SCR12" title="Chi phí hoạt động" resource={report} feedback={{ message }}>
    <PageHeader title="Quản lý Chi phí hoạt động" subtitle="Theo dõi các khoản chi trong kỳ của cửa hàng." group="Tài chính & Tham khảo">
      <Button icon="download" disabled variant="secondary" title="Chưa có chức năng xuất chi phí">Xuất bảng chi phí</Button>
      <Button id="focus-expense" icon="plus" onClick={() => { reset(); categoryInput.current?.focus(); }}>Thêm khoản chi mới</Button>
    </PageHeader>
    <DateRange name="expense" period={period} setPeriod={setPeriod}/>
    <Metrics values={[
      { label: 'TỔNG CHI PHÍ TRONG KỲ', value: moneyExact(periodTotalVnd), note: `${report.data ? total : '—'} khoản chi • Tổng toàn kỳ, không phụ thuộc trang`, icon: 'receipt' },
      { label: 'CHI PHÍ CỐ ĐỊNH', note: 'Chưa có phân loại chi phí được duyệt', icon: 'store' },
      { label: 'CHI PHÍ BIẾN ĐỔI', note: 'Chưa có phân loại chi phí được duyệt' },
      { label: 'CHI PHÍ PHÁT SINH', value: report.data ? total : '—', note: 'Số khoản thuộc cửa hàng trong kỳ', icon: 'box' }
    ]}/>
    <div className="split-layout expense-layout"><div>
      <Panel title="Danh sách các khoản chi trong kỳ" subtitle="Danh sách được phân trang; tổng chi phí luôn tính trên toàn bộ kỳ.">
        {report.status === 'loading' ? <Skeleton/> : <DataTable headers={['Mã / Ngày', 'Danh mục', 'Số tiền (VNĐ)', 'Ghi chú', 'Thao tác']} rows={rows}
          emptyTitle={report.status === 'error' ? 'Không thể tải danh sách chi phí' : !valid ? 'Khoảng ngày chưa hợp lệ' : 'Chưa có khoản chi trong kỳ'}
          emptyMessage={report.status === 'error' ? 'Dùng nút thử lại phía trên để tải dữ liệu.' : !valid ? 'Chọn ngày bắt đầu trước hoặc bằng ngày kết thúc.' : 'Thêm khoản chi để ghi nhận chi phí của cửa hàng.'}/>}
        {report.data && <Pagination count={total} page={period.page} size={period.pageSize} onPage={page => setPeriod(current => ({ ...current, page }))}/>}
      </Panel>
      <Panel title="Tỷ trọng chi phí hoạt động"><div className="breakdown-placeholder"><div className="breakdown-row"><span>Phân bổ theo danh mục</span><strong>—</strong><div className="empty-bar"/></div></div><Unavailable>Chưa có dữ liệu tổng hợp tỷ trọng theo danh mục.</Unavailable></Panel>
    </div><div><Panel title={editing ? `Sửa khoản chi #${editing}` : 'Tạo khoản chi mới'}>
      <form id="expense-form" noValidate onSubmit={save}>
        <Field id="expense-category" label="Danh mục chi phí" required inputRef={categoryInput} value={form.category} onChange={change('category')} placeholder="VD: Mặt bằng, điện nước, bao bì…" maxLength={80}/>
        <Field id="expense-amount" label="Số tiền chi phí (VNĐ)" required value={form.amountVnd} onChange={change('amountVnd')} inputMode="numeric" maxLength={19} pattern="(0|[1-9][0-9]*)"/>
        <Field id="expense-date" label="Ngày ghi nhận chi" type="date" required value={form.expenseDate} onChange={change('expenseDate')}/>
        <Field id="expense-note" label="Ghi chú" type="textarea" value={form.note} onChange={change('note')} maxLength={255}/>
        <Unavailable>Chưa có tiêu đề riêng, phương thức thanh toán hoặc lưu chứng từ trong hợp đồng chi phí.</Unavailable>
        {error && <Notice title="Chưa lưu được khoản chi" variant="error">{error}</Notice>}
        <div className="form-actions"><Button id={editing ? 'cancel-expense-edit' : 'reset-expense'} variant="secondary" onClick={reset}>{editing ? 'Hủy sửa' : 'Làm lại'}</Button>
          <Button icon="receipt" type="submit" disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu khoản chi'}</Button></div>
      </form>
    </Panel></div></div>
    <Notice title="Phạm vi ghi nhận">Danh mục là văn bản tự do. Chưa có lịch sử chỉnh sửa, khóa kỳ, thời hạn lưu trữ, chứng từ đính kèm hoặc phương thức thanh toán trong hợp đồng dữ liệu.</Notice>
  </Screen>;
}
