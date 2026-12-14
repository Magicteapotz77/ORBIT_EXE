import { useRef, useState } from 'react';
import { Button, Field, Notice, PageHeader, Panel, Screen, Skeleton, Unavailable } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useResource } from '../hooks/useResource';
import { retail } from '../services/retail';

const valuesFor = store => ({ name: store.name, businessType: store.businessType, expiryWarningDays: store.expiryWarningDays ?? '' });
export default function StoreSettings() {
  const { config, setIdentity } = useAuth();
  const resource = useResource(retail.storeSettings);
  const [saved, setSaved] = useState(null);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const pending = useRef(false);
  const store = saved || resource.data;
  const form = draft || (store && valuesFor(store));
  const types = config?.businessTypes || [];
  const legacy = store && !types.some(type => type.code === store.businessType);
  const typeOptions = [
    ...(legacy ? [{ value: store.businessType, label: `${store.businessType} (mã hiện tại, không còn trong danh sách cấu hình)` }] : []),
    ...types.map(type => ({ value: type.code, label: type.label }))
  ];
  const change = field => event => {
    const value = event.target.value;
    setDraft({ ...form, [field]: value });
  };
  async function submit(event) {
    event.preventDefault();
    if (pending.current || !event.currentTarget.reportValidity()) return;
    const name = form.name.trim();
    const days = form.expiryWarningDays === '' ? null : Number(form.expiryWarningDays);
    if (!name || name.length > 160 || days !== null && (!Number.isSafeInteger(days) || days < 0 || days > 2147483647)) {
      setError('Tên cửa hàng cần có tối đa 160 ký tự; số ngày cảnh báo phải là số nguyên không âm trong giới hạn Int.');
      return;
    }
    pending.current = true;
    setSaving(true); setError(''); setMessage('');
    try {
      const row = await retail.saveStoreSettings({ name, businessType: form.businessType, expiryWarningDays: days });
      setSaved(row); setDraft(null);
      setIdentity(current => current?.store.id === row.id ? { ...current, store: { ...current.store, name: row.name, businessType: row.businessType } } : current);
      setMessage('Đã lưu cấu hình cửa hàng.');
    } catch (failure) { setError(failure.status ? failure.message : 'Không thể kết nối máy chủ. Giá trị đang nhập vẫn được giữ.'); }
    finally { pending.current = false; setSaving(false); }
  }
  return <Screen id="SCR14" title="Cấu hình cửa hàng" resource={resource} feedback={{ message }}>
    <PageHeader title="Cấu hình cửa hàng & Tham số hệ thống" subtitle="Chỉnh sửa thông tin cửa hàng và ngưỡng cảnh báo được hỗ trợ." group="Quản trị cửa hàng">
      <Button type="submit" form="settings-form" disabled={!store || saving} variant="accent" icon="store">Lưu thay đổi cấu hình</Button></PageHeader>
    {store ? <form id="settings-form" onSubmit={submit}><div className="settings-layout"><div>
      <Panel title="Thông tin cửa hàng" subtitle="Tên và loại hình được lấy từ Store.">
        <Field id="storeName" label="Tên cửa hàng" value={form.name} onChange={change('name')} required disabled={saving} maxLength={160}/>
        <div className="form-grid"><Field id="storeCode" label="Mã cửa hàng" value={store.id} disabled/>
          <Field id="businessType" label="Ngành hàng kinh doanh" value={form.businessType} onChange={change('businessType')} options={typeOptions} required disabled={saving}/></div>
        {legacy && <Notice title="Mã ngành hàng hiện tại đã cũ">Mã {store.businessType} không còn trong danh sách cấu hình. Có thể giữ nguyên mã này và lưu các trường khác, hoặc chọn mã mới được duyệt.</Notice>}
      </Panel>
      <Panel title="Cấu hình vận hành" subtitle="Cảnh báo chỉ lưu ngưỡng ngày; không thay đổi phân loại HSD hoặc FIFO.">
        <Field id="expiryWarningDays" label="Số ngày cảnh báo sắp hết hạn" type="number" value={form.expiryWarningDays} onChange={change('expiryWarningDays')} disabled={saving}
          min={0} max={2147483647} step={1} hint="Để trống: chưa cấu hình. Giá trị 0 là đã cấu hình bằng 0 ngày."/>
        <div className="soft-card"><h3>Múi giờ nghiệp vụ</h3><p>Asia/Ho_Chi_Minh</p></div>
      </Panel>
    </div><div>
      <Panel title="Cấu hình quầy bán hàng"><p>Đơn bán hỗ trợ tiền mặt (CASH) và chuyển khoản (TRANSFER). Chọn khách hàng là tùy chọn.</p><Unavailable>Mã quầy, tài khoản ngân hàng và QR không có trường cấu hình trong RDS hiện tại.</Unavailable></Panel>
      <Panel title="Thông tin cửa hàng khác"><Unavailable>Điện thoại, mã số thuế và địa chỉ chưa có trường lưu trong RDS hiện tại.</Unavailable><Unavailable>Trạng thái sao lưu và đồng bộ chưa có nguồn dữ liệu.</Unavailable></Panel>
    </div></div>
    {error && <Notice title="Chưa lưu được cấu hình" variant="error">{error}</Notice>}
    <div className="save-bar"><div><strong>{saving ? 'Đang lưu cấu hình…' : 'Cấu hình cửa hàng'}</strong><small>Thời gian hoạt động: Asia/Ho_Chi_Minh</small></div>
      <Button id="reset-settings" variant="secondary" disabled={saving} onClick={() => { setDraft(null); setError(''); }}>Khôi phục biểu mẫu</Button>
      <Button id="save-settings" type="submit" icon="shield" variant="accent" disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu toàn bộ thay đổi'}</Button></div>
    </form> : resource.status === 'loading' && <Skeleton/>}
    <Notice title="Phạm vi cấu hình">Chỉ tên cửa hàng, ngành hàng được duyệt và expiryWarningDays được lưu. Múi giờ nghiệp vụ là Asia/Ho_Chi_Minh.</Notice>
  </Screen>;
}
