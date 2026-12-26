import { lazy, Suspense, useRef } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import HomePage from './pages/HomePage';
import ProtectedLayout from './layouts/ProtectedLayout';
import { Button, Panel } from './components/ui';
import { useAuth } from './context/AuthContext';
import { resolveRoute } from './routes/policy';
import { screenRegistry } from './routes/screens';

const modules = import.meta.glob('./pages/scr*.jsx');
const pages = Object.fromEntries(Object.entries(screenRegistry).flatMap(([route, name]) => {
  const load = modules[`./pages/${name}.jsx`];
  return load ? [[route, lazy(load)]] : [];
}));
function Forbidden() {
  return <Panel title="Bạn không có quyền truy cập trang này"><p>Vui lòng sử dụng các chức năng được cấp quyền trong menu.</p><Button to="/dashboard">← Về tổng quan</Button></Panel>;
}
function AppRoutes({ mainRef }) {
  const location = useLocation();
  const { identity, status } = useAuth();
  if (status === 'loading') return <main id="main" className="loading" role="status">Đang kiểm tra phiên đăng nhập…</main>;
  if (status === 'error') return <main id="main" className="loading"><p role="alert">Không thể kết nối máy chủ ORBIT.</p><button className="primary" onClick={() => window.location.reload()}>Thử lại</button></main>;
  const route = resolveRoute(`#${location.pathname}`, identity);
  if (!identity && location.pathname === '/') return <HomePage mainRef={mainRef}/>;
  if (!identity && route !== 'register') return location.pathname === '/login'
    ? <AuthPage key="login" mainRef={mainRef}/>
    : <Navigate to="/login" replace/>;
  if (!identity) return <Routes><Route path="*" element={<AuthPage key="register" register mainRef={mainRef}/>}/></Routes>;

  const layoutKey = `${identity.user.id}:${identity.store.id}:${identity.role}`;
  return <ProtectedLayout key={layoutKey} mainRef={mainRef} route={route}>
    {route === 'forbidden' ? <Forbidden/> : route === 'dashboard' ? <Dashboard key={location.pathname}/> :
      <Suspense fallback={<div className="loading" role="status">Đang tải giao diện…</div>}>
        <Routes>{Object.entries(pages).map(([id, Page]) =>
          <Route key={id} path={`/${id}/*`} element={<Page key={location.pathname}/>}/>)}
          <Route path="*" element={<Panel title="Không thể mở màn hình"><Button to="/dashboard">← Về tổng quan</Button></Panel>}/>
        </Routes>
      </Suspense>}
  </ProtectedLayout>;
}
export default function App() {
  const mainRef = useRef(null);
  return <><a className="skip" href="#main" onClick={event => { event.preventDefault(); mainRef.current?.focus(); }}>Đến nội dung</a>
    <AppRoutes mainRef={mainRef}/></>;
}
