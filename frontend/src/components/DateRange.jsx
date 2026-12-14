import { Field, Filters, Notice } from './ui';

export function validRange({ from, to }) {
  return Boolean(from && to && from <= to);
}
export const periodLabel = ({ from, to }) => `${from || '—'} → ${to || '—'} • Asia/Ho_Chi_Minh`;

export function DateRange({ name, period, setPeriod }) {
  function change(event) {
    const field = event.target.id.endsWith('-from') ? 'from' : 'to';
    const value = event.target.value;
    setPeriod(current => ({ ...current, [field]: value, ...('page' in current ? { page: 1 } : {}) }));
  }
  return <><Filters><Field id={`${name}-from`} label="Từ ngày" type="date" value={period.from} onChange={change}/>
    <Field id={`${name}-to`} label="Đến ngày" type="date" value={period.to} onChange={change}/></Filters>
    {!validRange(period) && <Notice title="Khoảng ngày không hợp lệ" variant="error">Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.</Notice>}</>;
}
