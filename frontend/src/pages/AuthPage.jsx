import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Brand, Feedback } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { BUSINESS_PROFILES } from './business-profiles';

const fields = [
  ['email', 'Email đăng ký quản trị', 'Email đăng nhập', 'email', { autoComplete: 'username', maxLength: 190, placeholder: 'ban@cuahang.vn' }],
  ['password', 'Mật khẩu khởi tạo', 'Mật khẩu truy cập', 'password'],
  ['confirmPassword', 'Xác nhận mật khẩu', '', 'password', { autoComplete: 'new-password' }],
  ['storeName', 'Tên cửa hàng bán lẻ', '', 'text', { autoComplete: 'organization', maxLength: 160, placeholder: 'Nhập tên cửa hàng' }]
];
function AuthField({ id, label, type, errors, clear, inputs, ...props }) {
  const [shown, setShown] = useState(false);
  return <div className="field"><label htmlFor={id}>{label} <span className="required">*</span></label>
    <div className="input-wrap"><input id={id} name={id} type={shown ? 'text' : type} required ref={node => { inputs.current[id] = node; }}
      aria-invalid={Boolean(errors[id])} aria-describedby={`${id}-error`} onChange={() => clear(id)} {...props}/>
    {type === 'password' && <button className="reveal" type="button" aria-label={shown ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={shown} data-reveal={id} onClick={() => setShown(value => !value)}>◉</button>}</div>
    <span className="field-error" id={`${id}-error`}>{errors[id]}</span></div>;
}
function Intro() {
  return <aside className="intro"><Brand/><span className="eyebrow">KHÔNG GIAN BÁN LẺ CỦA BẠN</span><h1>Bắt đầu quản lý bán lẻ thông minh cùng <em>ORBIT</em></h1><p>Khởi tạo tài khoản chủ cửa hàng và thiết lập điểm bán phù hợp với mô hình kinh doanh của bạn.</p>
    <div className="benefits"><div><b>▣</b><section><h2>Danh mục theo ngành hàng</h2><p>Gợi ý cách phân loại và thuộc tính sản phẩm theo mô hình cửa hàng.</p></section></div>
      <div><b>▤</b><section><h2>Quản lý hàng hóa phù hợp</h2><p>Thiết lập ban đầu phù hợp với cách bán và quản lý sản phẩm.</p></section></div>
      <div><b>◇</b><section><h2>Điều chỉnh linh hoạt</h2><p>Có thể thay đổi loại hình và cấu hình sau khi đăng ký.</p></section></div></div>
    <p className="intro-note">ORBIT Retail Management System<br/><small>Thiết lập ban đầu • Account Access &amp; Store Setup</small></p></aside>;
}
function BusinessPicker({ types, value, onChange, error }) {
  const profile = value && (BUSINESS_PROFILES[value] || BUSINESS_PROFILES.OTHER);
  return <><h2 className="section-title">3. Chọn mô hình kinh doanh</h2>
    <p className="business-intro">Mỗi mô hình có cách tổ chức danh mục và thông tin sản phẩm khác nhau. Chọn mô hình gần nhất với cửa hàng của bạn; bạn có thể điều chỉnh lại sau khi đăng ký.</p>
    <input id="businessType" name="businessType" type="hidden" value={value} aria-invalid={Boolean(error)}/>
    <div className="business-type-grid" role="group" aria-label="Chọn loại hình kinh doanh">{types.map(type => {
      const p = BUSINESS_PROFILES[type.code] || BUSINESS_PROFILES.OTHER;
      return <button key={type.code} type="button" className={`business-type-card ${value === type.code ? 'selected' : ''}`} data-business-type={type.code}
        aria-pressed={value === type.code} onClick={() => onChange(type.code)}><span className="business-type-icon" aria-hidden="true">{p.icon}</span><strong>{type.label}</strong><small>{p.desc}</small><span className="business-card-action">Chọn mô hình</span></button>;
    })}</div><span className="field-error" id="businessType-error">{error}</span>
    {profile && <section id="business-preview" className="business-preview" aria-live="polite">
      <div className="business-preview-heading"><span>{profile.icon}</span><div><small>CẤU HÌNH GỢI Ý CHO</small><h3>{types.find(type => type.code === value)?.label}</h3></div></div><p>{profile.desc}</p>
      <div className="business-preview-columns">{[['Danh mục gợi ý', profile.categories], ['Thông tin sản phẩm phù hợp', profile.fields]].map(([title, entries]) =>
        <div key={title}><strong>{title}</strong><div className="business-tags">{entries.map(entry => <span key={entry}>{entry}</span>)}</div></div>)}</div>
      <div className="business-flow"><b>Quy trình gợi ý:</b> {profile.flow}</div>
      <small className="business-note">Đây là cấu hình gợi ý ban đầu. Bạn có thể tùy chỉnh danh mục và thông tin sản phẩm trong phần quản lý cửa hàng sau khi đăng ký.</small></section>}
    <p className="hint">Tài khoản, cửa hàng, quyền chủ sở hữu và thiết lập ban đầu được khởi tạo cùng nhau.</p></>;
}
export default function AuthPage({ register, mainRef }) {
  const { config, login } = useAuth();
  const navigate = useNavigate();
  const inputs = useRef({});
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [type, setType] = useState('');
  const [feedback, setFeedback] = useState({});
  const types = config?.businessTypes || [];
  useEffect(() => {
    document.title = `${register ? 'Đăng ký cửa hàng' : 'Đăng nhập'} | ORBIT`;
    if (!register && sessionStorage.getItem('orbit-registered')) {
      sessionStorage.removeItem('orbit-registered');
      setFeedback({ message: 'Đăng ký thành công. Vui lòng đăng nhập.' });
    }
  }, [register]);
  const clear = id => setErrors(current => ({ ...current, [id]: '' }));
  function field([id, registrationLabel, loginLabel, inputType, props]) {
    return <AuthField key={id} id={id} label={register ? registrationLabel : loginLabel} type={inputType} errors={errors} clear={clear} inputs={inputs}
      {...(id === 'password' ? { autoComplete: register ? 'new-password' : 'current-password' } : props)}/>;
  }
  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    const { confirmPassword, ...body } = Object.fromEntries(new FormData(event.currentTarget));
    const validation = {};
    for (const [id] of fields.slice(0, register ? 4 : 2)) {
      const input = inputs.current[id];
      if (!input.value.trim()) validation[id] = 'Vui lòng điền trường bắt buộc.';
      else if (input.validity.typeMismatch) validation[id] = 'Vui lòng nhập email hợp lệ.';
      else if (id === 'password' && new TextEncoder().encode(input.value).length > (config?.passwordMaxBytes ?? 1024)) validation[id] = 'Mật khẩu vượt quá giới hạn cho phép.';
    }
    if (register && confirmPassword && body.password !== confirmPassword) validation.confirmPassword = 'Mật khẩu xác nhận không khớp.';
    if (register && !type) validation.businessType = 'Vui lòng chọn loại hình kinh doanh.';
    setErrors(validation);
    if (Object.keys(validation).length) {
      inputs.current[Object.keys(validation)[0]]?.focus();
      return;
    }
    pending.current = true;
    setBusy(true);
    try {
      if (register) {
        await api('auth/register', { method: 'POST', body });
        sessionStorage.setItem('orbit-registered', '1');
        navigate('/login');
      } else {
        await login(body);
        navigate('/dashboard');
      }
    } catch (error) { setFeedback({ message: error.status ? error.message : 'Không thể kết nối máy chủ. Vui lòng thử lại.', error: true }); }
    finally { pending.current = false; setBusy(false); }
  }
  return <main id="main" ref={mainRef} tabIndex={-1} className={`auth ${register ? 'registration' : 'signin'}`}>
    {register && <Intro/>}<section className="form-column"><div className="auth-card"><div className="auth-heading">
      {register ? <div className="steps"><b>1</b> Tài khoản chủ sở hữu <span/><b>2</b> Cửa hàng</div> : <Brand/>}
      <span className="badge">{register ? 'KHỞI TẠO KHÔNG GIAN LÀM VIỆC' : 'Không gian làm việc ORBIT'}</span>
      <h1>{register ? 'Đăng ký tài khoản & cửa hàng' : 'Đăng nhập hệ thống ORBIT'}</h1>
      <p>{register ? 'Thiết lập không gian quản lý phù hợp với mô hình kinh doanh của bạn.' : 'Hệ thống quản lý vận hành bán lẻ'}</p>
    </div>
    <Feedback id="feedback" {...(register && !types.length ? { message: 'Chưa có danh sách loại hình kinh doanh được phê duyệt. Vui lòng liên hệ quản trị hệ thống.', error: true } : feedback)}/>
    <form id="access-form" noValidate onSubmit={submit} aria-busy={busy || undefined}>
      {register && <h2 className="section-title">1. Thông tin tài khoản chủ sở hữu</h2>}
      {fields.slice(0, 2).map(field)}
      {register && <>{field(fields[2])}<h2 className="section-title">2. Thông tin cửa hàng</h2>{field(fields[3])}
        <BusinessPicker types={types} value={type} onChange={value => { setType(value); clear('businessType'); }} error={errors.businessType}/></>}
      <button className="primary wide" id="submit" disabled={busy || register && !types.length}>{busy ? 'Đang xử lý…' : <>{register ? 'Khởi tạo Cửa hàng & Đăng ký' : 'Đăng nhập vào hệ thống'} <span aria-hidden="true">→</span></>}</button>
    </form>
    <p className="auth-switch">{register ? 'Đã có tài khoản ORBIT?' : 'Chưa có cửa hàng trên ORBIT?'} <Link to={register ? '/login' : '/register'}>{register ? 'Đăng nhập ngay' : 'Đăng ký tạo Cửa hàng mới →'}</Link></p>
    </div><footer>ORBIT Retail <span>•</span> Asia/Ho_Chi_Minh</footer></section></main>;
}
