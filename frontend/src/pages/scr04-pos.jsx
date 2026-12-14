import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Empty, Field, Filters, Modal, Notice, options, PageHeader, Panel, Screen, Search, Skeleton } from '../components/ui';
import { Icon } from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import { useResource } from '../hooks/useResource';
import { retail } from '../services/retail';
import { money, qty } from '../utils/format';

const pendingCheckouts = new Map();
const keyFor = item => item.variantId ? `v${item.variantId}` : `p${item.productId}`;
const itemPrice = item => item.variant?.sellPrice ?? item.product.sellPrice;
const lineTotal = item => Math.round(itemPrice(item) * item.quantity);
function saleOptions(product) {
  const variants = product.variants?.filter(entry => entry.isActive) || [];
  const root = { productId: product.id, variantId: null, sku: product.sku, name: product.name, price: product.sellPrice, stock: product.stock, unit: product.unit };
  return variants.length ? [
    ...(Number(product.baseStock) > 0 ? [{ ...root, stock: product.baseStock, name: `${product.name} / Tồn chưa phân loại` }] : []),
    ...variants.map(entry => ({ ...root, variantId: entry.id, sku: entry.sku, name: `${product.name} / ${entry.name}`, stock: entry.stock, price: entry.sellPrice }))
  ] : [root];
}
function CartItem({ item, locked, changeQuantity, remove }) {
  const key = keyFor(item);
  return <div className="cart-item"><div><strong>{item.product.name}{item.variant ? ` / ${item.variant.name}` : ''}</strong>
    <small>{money(itemPrice(item))} × {qty(item.quantity)}</small></div><div className="quantity-stepper">
    <Button variant="ghost square" data-quantity={key} data-delta="-1" aria-label="Giảm số lượng" disabled={locked} onClick={() => changeQuantity(key, Math.max(0.001, Math.round((item.quantity - 1) * 1000) / 1000))}>−</Button>
    <input type="number" min="0.001" step="0.001" value={item.quantity} data-cart-quantity={key} aria-label={`Số lượng ${item.product.name}`} disabled={locked}
      onChange={event => { if (event.target.value && event.target.validity.valid) changeQuantity(key, Number(event.target.value)); }}/>
    <Button variant="ghost square" data-quantity={key} data-delta="1" aria-label="Tăng số lượng" disabled={locked} onClick={() => changeQuantity(key, Math.round((item.quantity + 1) * 1000) / 1000)}>+</Button>
    </div><strong>{money(lineTotal(item))}</strong><Button variant="ghost square" data-remove={key} aria-label={`Xóa ${item.product.name}`} disabled={locked} onClick={() => remove(key)}>×</Button></div>;
}
export default function Pos() {
  const { identity, work, setWork, resetWork } = useAuth();
  const navigate = useNavigate();
  const uncertainKey = `orbit-checkout-uncertain-${identity.store.id}-${identity.user.id}`;
  const load = useCallback(async signal => {
    await pendingCheckouts.get(uncertainKey)?.catch(() => {});
    return Promise.all([retail.products(signal), retail.categories(signal), retail.customers(signal)]);
  }, [uncertainKey]);
  const resource = useResource(load);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [dialog, setDialog] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const current = useRef(false);
  useEffect(() => { current.current = true; return () => { current.current = false; }; }, []);
  const [products = [], categories = [], customers = []] = resource.data || [];
  const selected = products.filter(product => product.isActive && (!category || product.categoryId === category) &&
    `${product.name} ${product.sku} ${(product.variants || []).map(v => `${v.name} ${v.sku} ${v.size || ''} ${v.color || ''}`).join(' ')}`.toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi')));
  const cart = work.cart.flatMap(item => {
    const product = products.find(row => row.id === item.productId);
    return product ? [{ ...item, product, variant: product.variants?.find(v => v.id === item.variantId) }] : [];
  });
  const total = cart.reduce((sum, item) => sum + lineTotal(item), 0);
  const net = total - Number(work.discount || 0);
  const pending = pendingCheckouts.has(uncertainKey);
  const uncertain = !pending && Boolean(sessionStorage.getItem(uncertainKey));
  const locked = pending || uncertain;
  const update = patch => setWork(state => ({ ...state, ...patch }));
  const changeQuantity = (key, quantity) => update({ cart: work.cart.map(item => keyFor(item) === key ? { ...item, quantity } : item) });
  function add(option) {
    const item = work.cart.find(entry => keyFor(entry) === keyFor(option));
    if (item) changeQuantity(keyFor(item), item.quantity + 1);
    else update({ cart: [...work.cart, { productId: option.productId, variantId: option.variantId, quantity: 1 }] });
  }
  function review() {
    if (locked) return;
    if (work.discount < 0 || net < 0 || !Number.isFinite(net)) return setError('Giảm giá không hợp lệ.');
    if (work.paymentMethod === 'CASH' && Number(work.customerCash) < net) return setError('Tiền khách đưa chưa đủ.');
    setError(''); setDialog('pay');
  }
  async function pay() {
    if (pendingCheckouts.has(uncertainKey) || sessionStorage.getItem(uncertainKey)) return;
    const submittedCart = work.cart;
    sessionStorage.setItem(uncertainKey, '1');
    const payment = retail.checkout({ items: submittedCart, customerId: work.customerId, paymentMethod: work.paymentMethod, discount: Number(work.discount) });
    pendingCheckouts.set(uncertainKey, payment);
    setDialog('pending');
    try {
      const sale = await payment;
      pendingCheckouts.delete(uncertainKey);
      sessionStorage.removeItem(uncertainKey);
      setWork(state => state.cart === submittedCart ? { customerId: null, cart: [], saleId: sale.id, paymentMethod: 'CASH', discount: 0, customerCash: '' } : state);
      if (current.current) { setReceipt(sale); setDialog('receipt'); resource.refresh(); }
    } catch (failure) {
      pendingCheckouts.delete(uncertainKey);
      if (failure.status && failure.status < 500) sessionStorage.removeItem(uncertainKey);
      if (current.current) { setDialog(null); setError(sessionStorage.getItem(uncertainKey) ? 'Chưa xác định kết quả giao dịch. Không gửi lại đơn trước khi đối soát.' : failure.message); }
    }
  }
  return <Screen id="SCR04" title="Bán hàng mới / POS" resource={resource} feedback={{ message: error, error: true }}>
    <PageHeader title="Quầy Thu Ngân / Bán hàng mới" subtitle="Chọn sản phẩm, kiểm tra đơn hàng và xác nhận thanh toán thủ công." group="Bán hàng"><Badge>CASH / TRANSFER</Badge></PageHeader>
    {pending && <Notice title="Đang ghi nhận giao dịch">Vui lòng chờ máy chủ xác nhận kết quả.</Notice>}
    {uncertain && <><Notice title="Chưa xác định kết quả giao dịch trước" variant="error">Không gửi lại đơn. Vui lòng đối soát lịch sử với chủ cửa hàng trước khi bắt đầu đơn khác.</Notice>
      <Button id="reconcile-checkout" variant="secondary" onClick={() => setDialog('reconcile')}>Đã đối soát — bắt đầu đơn mới</Button></>}
    <div className="pos-layout"><div className="pos-catalog">
      <Filters><Search placeholder="Quét mã vạch hoặc tìm tên sản phẩm, SKU…" value={search} onChange={event => setSearch(event.target.value)}/>
        <div className="category-pills"><button type="button" className={`category-pill ${!category ? 'active' : ''}`} data-category="" onClick={() => setCategory('')}>Tất cả ({products.filter(product => product.isActive).length})</button>
          {categories.map(entry => <button type="button" key={entry.id} className={`category-pill ${category === entry.id ? 'active' : ''}`} data-category={entry.id} onClick={() => setCategory(entry.id)}>{entry.name}</button>)}</div>
      </Filters>
      <div className="product-grid">{resource.status === 'loading' ? <Skeleton count={6}/> : selected.length ? selected.flatMap(saleOptions).map(option =>
        <article className="product-card" key={keyFor(option)}><div className="product-card-top"><Badge>{option.sku}</Badge><Badge variant={Number(option.stock) > 0 ? 'success' : 'error'}>{Number(option.stock) > 0 ? 'Còn hàng' : 'Hết hàng'}</Badge></div>
          <div className="product-art" aria-hidden="true"><Icon name="box"/></div><h2>{option.name}</h2><p>Tồn: <strong>{qty(option.stock)}</strong> {option.unit}</p>
          <div className="product-price"><strong>{money(option.price)}</strong><Button data-add={option.productId} data-variant={option.variantId || ''} aria-label={`Thêm ${option.name}`} disabled={Number(option.stock) <= 0 || locked} variant="square" onClick={() => add(option)}>+</Button></div></article>)
        : <Empty title="Không tìm thấy sản phẩm">Thử từ khóa khác hoặc bổ sung danh mục sản phẩm.</Empty>}</div>
    </div><aside className="pos-ledger"><Panel title="Khách hàng thành viên">
      <Field id="pos-customer" label="Khách hàng (tùy chọn)" disabled={locked} value={work.customerId || ''} onChange={event => update({ customerId: Number(event.target.value) || null })}
        options={options(customers, c => `${c.name}${c.phone ? ` (${c.phone})` : ''}`, 'Khách vãng lai')}/></Panel>
      <Panel title={<>Giỏ hàng thanh toán <Badge>{cart.length} món</Badge></>} actions={<Button id="clear-cart" variant="ghost small" disabled={locked || !cart.length} onClick={() => update({ cart: [] })}>Xóa hết</Button>}>
        <div className="cart-items">{cart.length ? cart.map(item => <CartItem key={keyFor(item)} item={item} locked={locked} changeQuantity={changeQuantity} remove={key => update({ cart: work.cart.filter(row => keyFor(row) !== key) })}/>)
          : <Empty title="Giỏ hàng trống">Chọn sản phẩm ở danh sách bên trái.</Empty>}</div>
        <div className="cart-totals"><div><span>Tổng tiền hàng</span><strong>{money(total)}</strong></div>
          <Field id="pos-discount" label="Giảm giá (VNĐ)" type="number" value={work.discount} disabled={locked} min={0} step={1} onChange={event => {
            if (event.target.validity.valid) update({ discount: event.target.value });
          }}/><div className="cart-net"><span>TỔNG THANH TOÁN</span><strong>{money(net)}</strong></div></div>
      </Panel><Panel title="Phương thức thanh toán"><div className="payment-choices">
        {['CASH', 'TRANSFER'].map(method => <Button key={method} data-payment={method} aria-pressed={method === work.paymentMethod} variant={method === work.paymentMethod ? '' : 'secondary'} disabled={locked} onClick={() => update({ paymentMethod: method })}>{method === 'CASH' ? 'Tiền mặt (CASH)' : 'Chuyển khoản'}</Button>)}</div>
        {work.paymentMethod === 'CASH' ? <><Field id="customer-cash" label="Tiền khách đưa (VNĐ)" type="number" value={work.customerCash} disabled={locked} min={0} step={1} onChange={event => update({ customerCash: event.target.value })}/>
          <div className="change-preview"><span>Tiền thừa trả khách</span><strong id="change-preview">{money(Math.max(0, Number(work.customerCash || 0) - net))}</strong></div></>
          : <Notice title="Xác nhận chuyển khoản thủ công">Kiểm tra tiền đã nhận trước khi xác nhận. Hệ thống không xác minh ngân hàng hoặc tạo mã QR.</Notice>}
        <div className="form-actions"><Button id="pay" icon="store" variant="accent full" disabled={locked || !cart.length || resource.status !== 'ready'} onClick={review}>XÁC NHẬN ĐÃ THU TIỀN &amp; HOÀN TẤT</Button></div>
        <small className="muted">Chỉ hiển thị hoàn tất khi máy chủ xác nhận đã lưu đơn hàng.</small>
      </Panel></aside></div>
    <Notice title="Phạm vi hệ thống hiện tại">Backend giữ nguyên phân bổ FIFO và giá vốn snapshot. Giữ đơn, voucher và in hóa đơn chuyên dụng đang chờ tích hợp.</Notice>
    {(dialog === 'pay' || dialog === 'pending') && <Modal title="Kiểm tra & xác nhận đã thu tiền" onClose={() => setDialog(null)}>
      <div className="total-banner"><span>TỔNG THANH TOÁN</span><strong>{money(net)}</strong></div>
      <p>Phương thức: {work.paymentMethod === 'CASH' ? 'Tiền mặt' : 'Chuyển khoản'}. Xác nhận bạn đã nhận tiền của khách trước khi hoàn tất.</p>
      <div className="form-actions"><Button id="confirm-payment" variant="accent" disabled={pending} onClick={pay}>{pending ? 'Đang ghi nhận…' : 'Tôi đã thu tiền — hoàn tất đơn'}</Button></div></Modal>}
    {dialog === 'reconcile' && <Modal title="Xác nhận đã đối soát" onClose={() => setDialog(null)}>
      <Notice title="Không tự hoàn tiền hoặc tồn kho">Chỉ bắt đầu đơn mới sau khi đã kiểm tra kết quả với chủ cửa hàng. Thao tác này không gửi lại giao dịch cũ.</Notice><div className="form-actions">
        <Button id="confirm-reconcile" onClick={() => { resetWork(); sessionStorage.removeItem(uncertainKey); setError(''); setDialog(null); resource.refresh(); }}>Đã đối soát kết quả — tạo đơn mới</Button></div></Modal>}
    {dialog === 'receipt' && <Modal title="Thanh toán hoàn tất" onClose={() => setDialog(null)}>
      <div className="receipt-success"><Icon name="shield"/><h3>Đã ghi nhận đơn #{receipt.id}</h3><strong>{money(receipt.netTotal)}</strong><p>{receipt.paymentMethod} • PAID</p></div>
      {identity.role === 'OWNER' ? <Button id="open-sale" icon="receipt" onClick={() => navigate('/SCR05')}>Xem chi tiết giao dịch</Button>
        : <p>Chủ cửa hàng có thể kiểm tra giao dịch trong lịch sử bán hàng.</p>}</Modal>}
  </Screen>;
}
