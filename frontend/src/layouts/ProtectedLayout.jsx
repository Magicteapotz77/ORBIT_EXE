import { Fragment, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { permittedGroups } from '../routes/policy';
import { Brand, Feedback } from '../components/ui';
import { Icon } from '../components/Icon';

const icons = { SCR04: 'store', SCR05: 'receipt', SCR10: 'users', SCR11: 'chart', SCR12: 'receipt', SCR13: 'chart', SCR14: 'store', SCR15: 'users', SCR16: 'receipt' };
export default function ProtectedLayout({ children, mainRef, route }) {
  const { identity, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const menu = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => { setOpen(false); setError(''); window.scrollTo(0, 0); }, [location.pathname]);
  useEffect(() => {
    function shortcut(event) {
      if (event.key === 'F2' && !document.activeElement?.closest('dialog')) {
        event.preventDefault();
        window.dispatchEvent(new Event('orbit:search'));
        if (route !== 'SCR06' && route !== 'SCR04' && route !== 'SCR10' && route !== 'SCR08' && route !== 'SCR05') navigate('/SCR06');
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [navigate, route]);
  async function endSession() {
    setBusy(true);
    try { await logout(); navigate('/login'); }
    catch { setError('Chưa thể kết thúc phiên. Vui lòng thử lại.'); setBusy(false); }
  }
  return <div className="workspace isolate" onKeyDown={event => {
    if (event.key === 'Escape' && open) { setOpen(false); menu.current?.focus(); }
  }}>
    <aside className={`sidebar ${open ? 'open' : ''}`} id="sidebar"><Brand/><span className="sidebar-role">{identity.role}</span>
      <nav aria-label="Điều hướng chính"><p>TỔNG QUAN</p><Link to="/dashboard" aria-current={route === 'dashboard' ? 'page' : undefined}><Icon name="grid"/> Tổng quan</Link>
        {permittedGroups(identity.role).map(group => <Fragment key={group.title}><p>{group.title}</p>
          {group.items.map(([id, name]) => <Link key={id} to={`/${id}`} onClick={() => setOpen(false)} aria-current={route === id ? 'page' : undefined}><Icon name={icons[id] || 'box'}/><span>{name}</span></Link>)}</Fragment>)}
      </nav><div className="sidebar-foot"><i/> Asia/Ho_Chi_Minh</div></aside>
    <div className="drawer-backdrop" id="nav-backdrop" hidden={!open} onClick={() => setOpen(false)}/>
    <div className="workspace-body"><header className="topbar"><button ref={menu} id="menu" className="menu-toggle" aria-label="Mở điều hướng" aria-controls="sidebar" aria-expanded={open} onClick={() => setOpen(value => !value)}>☰</button>
      <div className="header-logo"><Brand/></div><div className="store-heading"><strong>{identity.store.name}</strong><small>Hệ thống bán lẻ</small></div>
      <span className="badge">{identity.role === 'OWNER' ? 'Chủ cửa hàng' : 'Nhân viên'} ({identity.role})</span>
      <Link className="global-search" to="/SCR06"><Icon name="search"/><span>Tìm sản phẩm, SKU…</span><kbd>F2</kbd></Link>
      <span className="user-email">{identity.user.email}</span><button id="logout" className="logout" disabled={busy} onClick={endSession}>↪ Đăng xuất</button>
    </header><main id="main" ref={mainRef} tabIndex={-1} className="dashboard">{error && <Feedback id="logout-feedback" message={error} error/>}{children}</main></div>
  </div>;
}
