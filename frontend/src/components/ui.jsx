import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon';

export function Brand() {
  return <Link className="brand" to="/dashboard" aria-label="ORBIT Retail"><span className="orbit-mark" aria-hidden="true">◎</span><strong>ORBIT<small> RETAIL</small></strong></Link>;
}
export function Button({ children, icon, variant = '', to, type = 'button', ...props }) {
  const content = <>{icon && <Icon name={icon}/>}<span>{children}</span></>;
  return to ? <Link className={`ui-button ${variant}`} to={to} {...props}>{content}</Link>
    : <button className={`ui-button ${variant}`} type={type} {...props}>{content}</button>;
}
export const Badge = ({ children, variant = '' }) => <span className={`ui-badge ${variant}`}>{children}</span>;
export function PageHeader({ title, subtitle, group, children }) {
  return <><div className="breadcrumbs"><Link to="/dashboard">Tổng quan</Link>{group && <> <span>›</span> {group}</>} <span>›</span> {title}</div>
    <div className="page-heading"><div><h1>{title}</h1><p>{subtitle}</p></div><div className="page-actions">{children}</div></div></>;
}
export function Panel({ title, subtitle, actions, className = '', children }) {
  return <section className={`ui-panel ${className}`}><header className="panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{actions}</header>{children}</section>;
}
export function Metrics({ values }) {
  return <section className="metrics" aria-label="Tóm tắt">{values.map(v => <article key={v.label} className={`metric ${v.dark ? 'dark' : ''}`}><span className="metric-icon"><Icon name={v.icon || 'chart'}/></span><span className="metric-label">{v.label}</span><strong>{v.value ?? '—'}</strong><small>{v.note || 'Chưa có dữ liệu tổng hợp'}</small></article>)}</section>;
}
export function Field({ id, label, type = 'text', options, hint, inputRef, ...props }) {
  return <div className="ui-field"><label htmlFor={id}>{label}{props.required && <> <span className="required">*</span></>}</label>
    {options ? <select id={id} name={id} ref={inputRef} {...props}>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
      : type === 'textarea' ? <textarea id={id} name={id} rows={3} ref={inputRef} {...props}/>
        : <input id={id} name={id} type={type} ref={inputRef} {...props}/>}
    {hint && <small>{hint}</small>}</div>;
}
export const options = (rows, label, blank = 'Chọn…') => [{ value: '', label: blank }, ...rows.map(row => ({ value: row.id, label: label(row) }))];
export const Notice = ({ title, children, variant = '' }) => <aside className={`ui-notice ${variant}`}><Icon name={variant === 'error' ? 'warning' : 'shield'}/><div><strong>{title}</strong><p>{children}</p></div></aside>;
export const Unavailable = ({ children }) => <div className="unavailable-state"><Icon name="clock"/><span>{children || 'API cho chức năng này chưa được kết nối.'}</span></div>;
export const Empty = ({ title = 'Chưa có dữ liệu', children = 'Dữ liệu thuộc cửa hàng hiện tại sẽ xuất hiện tại đây.' }) => <div className="empty-state"><Icon name="box"/><strong>{title}</strong><p>{children}</p></div>;
export const Skeleton = ({ count = 4 }) => <div className="skeleton-rows" role="status" aria-label="Đang tải dữ liệu">{Array.from({ length: count }, (_, i) => <div key={i} className="skeleton-row"/>)}</div>;
export function DataTable({ headers, rows, caption, emptyTitle, emptyMessage }) {
  return <div className="data-table-wrap"><table className="data-table">{caption && <caption className="sr-only">{caption}</caption>}<thead><tr>{headers.map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
    <tbody>{rows.length ? rows.map((row, i) => <tr key={row.key ?? i}>{(row.cells || row).map((cell, index) => <td key={index}>{cell}</td>)}</tr>)
      : <tr><td colSpan={headers.length}><Empty title={emptyTitle}>{emptyMessage}</Empty></td></tr>}</tbody></table></div>;
}
export function Pagination({ count, page, size = 8, onPage }) {
  const pages = Math.max(1, Math.ceil(count / size));
  return <div className="pagination"><span>{count ? `${(page - 1) * size + 1}–${Math.min(page * size, count)} trên ${count}` : '0 kết quả'}</span>
    <div><Button data-page="prev" aria-label="Trang trước" disabled={page <= 1} variant="ghost" onClick={() => onPage(page - 1)}>‹</Button>
      <span>Trang {page} / {pages}</span><Button data-page="next" aria-label="Trang sau" disabled={page >= pages} variant="ghost" onClick={() => onPage(page + 1)}>›</Button></div></div>;
}
export function Search({ placeholder, id = 'screen-search', ...props }) {
  const input = useRef(null);
  useEffect(() => {
    if (id !== 'screen-search') return;
    const focus = () => input.current?.focus();
    window.addEventListener('orbit:search', focus);
    return () => window.removeEventListener('orbit:search', focus);
  }, [id]);
  return <label className="search-control"><Icon name="search"/><span className="sr-only">{placeholder}</span><input ref={input} id={id} type="search" placeholder={placeholder} autoComplete="off" {...props}/></label>;
}
export const Filters = ({ children }) => <div className="filters">{children}</div>;
export function ChartFrame({ title, label = 'Chưa có nguồn dữ liệu tổng hợp', type = 'line' }) {
  return <figure className="chart-frame" aria-label={title}><div className={`chart-grid ${type}`}><span><Icon name="chart"/>{label}</span></div><figcaption>{title}</figcaption></figure>;
}
export function Feedback({ message = '', error = false, id = 'screen-feedback', modal = false }) {
  return <p id={modal ? undefined : id} data-modal-feedback={modal ? '' : undefined} role="alert" className={`feedback ${message && !error ? 'success' : ''}`} hidden={!message}>{message}</p>;
}
export function Modal({ title, onClose, drawer = false, children, error = '' }) {
  const dialog = useRef(null);
  useEffect(() => {
    const node = dialog.current;
    const previous = document.activeElement;
    node.showModal();
    return () => {
      if (node.open) node.close();
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  return <dialog ref={dialog} id="screen-dialog" className={`ui-modal ${drawer ? 'drawer' : ''}`} aria-labelledby="dialog-title"
    onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="modal-heading"><h2 id="dialog-title">{title}</h2><Button data-close aria-label="Đóng hộp thoại" variant="ghost" onClick={onClose}>×</Button></div>
    <div className="modal-body"><Feedback message={error} error modal/>{children}</div></dialog>;
}
export function Screen({ id, title, resource, feedback, children }) {
  useEffect(() => { document.title = `${title} | ORBIT`; }, [title]);
  return <><Feedback {...feedback}/><div className="screen" data-screen={id} data-load-state={resource.status}>
    {resource.status === 'error' && <><Notice title="Không thể tải dữ liệu" variant="error">{resource.code === 403 ? resource.error : resource.errorMessage || 'Vui lòng thử lại. Dữ liệu hiện tại chưa được cập nhật.'}</Notice>
      <Button id="screen-retry" icon="clock" variant="secondary" onClick={resource.refresh}>Thử tải lại</Button></>}
    {children}</div></>;
}
