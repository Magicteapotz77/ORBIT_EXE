const bad = (m, s = 400) => { const e = new Error(m); e.status = s; return e; };
const h = f => (q, s) => f(q, s).catch(e => {
  if (e.code === 'P2002') return s.status(409).json({ error: 'Dữ liệu bị trùng (SKU/tên)' });
  s.status(e.status || 500).json({ error: e.status ? e.message : 'Không thể xử lý yêu cầu. Vui lòng thử lại.' });
});
const storeId = q => q.auth.store.id;
module.exports = { bad, h, storeId };
