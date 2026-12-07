const express = require('express');
const path = require('path');
const { PrismaClient } = require('@prisma/client');
const { installAuth } = require('./auth');
function createApp(prisma, options = {}) {
const app = express();
app.disable('x-powered-by');
app.enable('case sensitive routing');
app.use((q, s, next) => {
  s.set('X-Content-Type-Options', 'nosniff');
  s.set('Referrer-Policy', 'same-origin');
  s.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
  next();
});
app.use(express.json({ limit: '32kb' }));
installAuth(app, prisma, options);
app.use('/api', (q, s, next) => {
  if (q.auth.role === 'STAFF' && (!['GET', 'HEAD'].includes(q.method) && !(q.method === 'POST' && q.path === '/sales'))) return s.status(403).json({ error: 'Chỉ chủ cửa hàng được thực hiện thao tác này.' });
  // Staff history scope is unresolved; fail closed until approved.
  if (q.auth.role === 'STAFF' && q.path.toLowerCase().startsWith('/sales') && ['GET', 'HEAD'].includes(q.method)) return s.status(403).json({ error: 'Phạm vi lịch sử bán hàng chưa được cấu hình cho nhân viên.' });
  next();
});

const bad = (m, s = 400) => { const e = new Error(m); e.status = s; return e; };
const h = f => (q, s) => f(q, s).catch(e => {
  if (e.code === 'P2002') return s.status(409).json({ error: 'Dữ liệu bị trùng (SKU/tên)' });
  s.status(e.status || 500).json({ error: e.status ? e.message : 'Không thể xử lý yêu cầu. Vui lòng thử lại.' });
});
const n = Number;
const r3 = x => Math.round(x * 1000) / 1000;

// ---- Categories
const storeId = q => q.auth.store.id;
const belongs = async (model, id, q) => {
  const row = await prisma[model].findFirst({ where: { id: +id, storeId: storeId(q) } });
  if (!row) throw bad('Không tìm thấy dữ liệu.', 404);
  return row;
};
app.get('/api/categories', h(async (q, s) => s.json(await prisma.category.findMany({ where: { storeId: storeId(q) }, orderBy: { name: 'asc' } }))));
app.post('/api/categories', h(async (q, s) => {
  if (!q.body.name) throw bad('Cần tên nhóm');
  s.json(await prisma.category.create({ data: { name: q.body.name, storeId: storeId(q) } }));
}));

// ---- Products
const pData = b => {
  if (!b.sku || !b.name || !b.unit) throw bad('Cần SKU, tên, đơn vị');
  const p = parseInt(b.sellPrice);
  if (!(p >= 0)) throw bad('Giá bán không hợp lệ');
  return { sku: b.sku, name: b.name, unit: b.unit, sellPrice: p, isActive: b.isActive !== false, categoryId: b.categoryId ? +b.categoryId : null };
};
app.get('/api/products', h(async (q, s) => {
  const ps = await prisma.product.findMany({ where: { storeId: storeId(q) }, include: { category: true, variants: { include: { batches: { select: { availableQty: true } } }, orderBy: { id: 'asc' } }, batches: { where: { variantId: null }, select: { availableQty: true } } }, orderBy: { name: 'asc' } });
  s.json(ps.map(({ batches, variants, ...p }) => ({ ...p, baseStock: r3(batches.reduce((a, b) => a + n(b.availableQty), 0)), stock: r3(batches.reduce((a, b) => a + n(b.availableQty), 0) + variants.reduce((a, v) => a + v.batches.reduce((x, b) => x + n(b.availableQty), 0), 0)), variants: variants.map(({ batches: vb, ...v }) => ({ ...v, stock: r3(vb.reduce((a, b) => a + n(b.availableQty), 0)) })) }))); 
}));
app.post('/api/products', h(async (q, s) => {
  if (q.body.categoryId) await belongs('category', q.body.categoryId, q);
  const data = pData(q.body);
  const variants = Array.isArray(q.body.variants) ? q.body.variants : [];
  for (const v of variants) if (!v.sku || !v.name || !(Number.isInteger(Number(v.sellPrice)) && Number(v.sellPrice) >= 0)) throw bad('Biến thể cần SKU, tên và giá bán hợp lệ');
  s.json(await prisma.product.create({ data: { ...data, storeId: storeId(q), variants: { create: variants.map(v => ({ sku: v.sku, name: v.name, size: v.size || null, color: v.color || null, sellPrice: Number(v.sellPrice) })) } }, include: { variants: true } }));
}));
app.put('/api/products/:id', h(async (q, s) => {
  await belongs('product', q.params.id, q);
  if (q.body.categoryId) await belongs('category', q.body.categoryId, q);
  s.json(await prisma.product.update({ where: { id: +q.params.id }, data: pData(q.body) }));
}));
app.post('/api/products/:id/variants', h(async (q, s) => {
  const product = await belongs('product', q.params.id, q), b = q.body;
  if (!b.sku || !b.name || !Number.isInteger(Number(b.sellPrice)) || Number(b.sellPrice) < 0) throw bad('Biến thể cần SKU, tên và giá bán hợp lệ');
  s.status(201).json(await prisma.productVariant.create({ data: { productId: product.id, sku: b.sku, name: b.name, size: b.size || null, color: b.color || null, sellPrice: Number(b.sellPrice) } }));
}));
app.put('/api/products/:id/variants/:variantId', h(async (q, s) => {
  const product = await belongs('product', q.params.id, q), b = q.body;
  const variant = await prisma.productVariant.findFirst({ where: { id: +q.params.variantId, productId: product.id } });
  if (!variant) throw bad('Không tìm thấy biến thể.', 404);
  if (!b.sku || !b.name || !Number.isInteger(Number(b.sellPrice)) || Number(b.sellPrice) < 0) throw bad('Biến thể cần SKU, tên và giá bán hợp lệ');
  s.json(await prisma.productVariant.update({ where: { id: variant.id }, data: { sku: b.sku, name: b.name, size: b.size || null, color: b.color || null, sellPrice: Number(b.sellPrice), isActive: b.isActive !== false && b.isActive !== 'false' } }));
}));

// ---- Customers
const cData = b => { if (!b.name) throw bad('Cần tên khách hàng'); return { name: b.name, phone: b.phone || null }; };
app.get('/api/customers', h(async (q, s) => s.json(await prisma.customer.findMany({ where: { storeId: storeId(q) }, orderBy: { name: 'asc' } }))));
app.post('/api/customers', h(async (q, s) => s.json(await prisma.customer.create({ data: { ...cData(q.body), storeId: storeId(q) } }))));
app.put('/api/customers/:id', h(async (q, s) => { await belongs('customer', q.params.id, q); s.json(await prisma.customer.update({ where: { id: +q.params.id }, data: cData(q.body) })); }));

// ---- Stock batches (receipt) + adjustments
app.get('/api/batches', h(async (q, s) => s.json(await prisma.stockBatch.findMany({ where: { product: { storeId: storeId(q) } }, select: { id: true, productId: true, receivedQty: true, availableQty: true, receivedAt: true, ...(q.auth.role === 'OWNER' ? { unitCost: true } : {}), variant: { select: { id: true, name: true, sku: true, size: true, color: true } }, product: { select: { name: true, sku: true, unit: true } } }, orderBy: { id: 'desc' } }))));
app.post('/api/batches', h(async (q, s) => {
  const b = q.body, qty = n(b.quantity), cost = parseInt(b.unitCost);
  if (!(qty > 0)) throw bad('Số lượng phải > 0');
  if (!(cost >= 0)) throw bad('Giá nhập phải >= 0');
  const pr = await belongs('product', b.productId, q);
  let variantId = null;
  const activeVariants = await prisma.productVariant.count({ where: { productId: pr.id, isActive: true } });
  if (activeVariants && !b.variantId) throw bad('Sản phẩm này cần chọn biến thể khi nhập hàng.');
  if (b.variantId) { const v = await prisma.productVariant.findFirst({ where: { id: +b.variantId, productId: pr.id, isActive: true } }); if (!v) throw bad('Biến thể không hợp lệ.', 404); variantId = v.id; }
  s.json(await prisma.$transaction(async tx => {
    const bt = await tx.stockBatch.create({ data: { productId: pr.id, variantId, receivedQty: qty, availableQty: qty, unitCost: cost } });
    await tx.stockMovement.create({ data: { batchId: bt.id, actor: String(q.auth.user.id), type: 'RECEIPT', delta: qty } });
    return bt;
  }));
}));
app.post('/api/adjustments', h(async (q, s) => {
  const b = q.body, d = n(b.delta), id = +b.batchId;
  if (!d) throw bad('Cần số lượng điều chỉnh khác 0');
  if (!b.reason) throw bad('Cần lý do điều chỉnh');
  s.json(await prisma.$transaction(async tx => {
    const [row] = await tx.$queryRaw`SELECT b.availableQty FROM StockBatch b JOIN Product p ON p.id=b.productId WHERE b.id=${id} AND p.storeId=${storeId(q)} FOR UPDATE`;
    if (!row) throw bad('Không tìm thấy lô hàng', 404);
    const nb = r3(n(row.availableQty) + d);
    if (nb < 0) throw bad('Tồn kho không được âm', 409);
    await tx.stockBatch.update({ where: { id }, data: { availableQty: nb } });
    return tx.stockMovement.create({ data: { batchId: id, actor: String(q.auth.user.id), type: 'ADJUSTMENT', delta: d, reason: b.reason } });
  }));
}));

// ---- Sales (FIFO allocation, cost snapshots, one transaction)
app.post('/api/sales', h(async (q, s) => {
  const b = q.body, disc = parseInt(b.discount || 0);
  if (!['CASH', 'TRANSFER'].includes(b.paymentMethod)) throw bad('Thanh toán phải là CASH hoặc TRANSFER');
  if (!Array.isArray(b.items) || !b.items.length) throw bad('Giỏ hàng trống');
  if (!(disc >= 0)) throw bad('Giảm giá không hợp lệ');
  const merged = {};
  for (const it of b.items) { const qt = n(it.quantity); if (!(qt > 0)) throw bad('Số lượng phải > 0'); const key = `${it.productId}:${it.variantId || 0}`; merged[key] = { productId: +it.productId, variantId: it.variantId ? +it.variantId : null, quantity: r3((merged[key]?.quantity || 0) + qt) }; }
  s.json(await prisma.$transaction(async tx => {
    let total = 0; const lines = [];
    if (b.customerId && !await tx.customer.findFirst({ where: { id: +b.customerId, storeId: storeId(q) } })) throw bad('Không tìm thấy khách hàng.', 404);
    for (const entry of Object.values(merged)) {
      const { productId, variantId } = entry, qty = entry.quantity;
      const p = await tx.product.findFirst({ where: { id: productId, storeId: storeId(q) } });
      if (!p || !p.isActive) throw bad('Sản phẩm không khả dụng', 409);
      const activeVariants = await tx.productVariant.count({ where: { productId: p.id, isActive: true } });
      const v = variantId ? await tx.productVariant.findFirst({ where: { id: variantId, productId: p.id, isActive: true } }) : null;
      if (variantId && !v) throw bad('Cần chọn biến thể hợp lệ cho sản phẩm này', 409);
      const rows = variantId ? await tx.$queryRaw`SELECT id, availableQty, unitCost FROM StockBatch WHERE productId=${p.id} AND variantId=${variantId} AND availableQty>0 ORDER BY receivedAt, id FOR UPDATE` : await tx.$queryRaw`SELECT id, availableQty, unitCost FROM StockBatch WHERE productId=${p.id} AND variantId IS NULL AND availableQty>0 ORDER BY receivedAt, id FOR UPDATE`;
      let need = qty; const al = [];
      for (const r of rows) {
        if (need <= 0) break;
        const t = Math.min(need, n(r.availableQty));
        al.push({ id: r.id, qty: t, cost: n(r.unitCost), left: r3(n(r.availableQty) - t) });
        need = r3(need - t);
      }
      if (need > 0) throw bad(`Không đủ tồn kho cho "${p.name}${v ? ` - ${v.name}` : ''}"`, 409);
      const price = v ? v.sellPrice : p.sellPrice;
      total += Math.round(price * qty); lines.push({ p, v, qty, price, al });
    }
    if (disc > total) throw bad('Giảm giá lớn hơn tổng tiền');
    const sale = await tx.sale.create({ data: { storeId: storeId(q), customerId: b.customerId ? +b.customerId : null, paymentMethod: b.paymentMethod, discount: disc, netTotal: total - disc, createdBy: String(q.auth.user.id) } });
    for (const l of lines) {
      const si = await tx.saleItem.create({ data: { saleId: sale.id, productId: l.p.id, variantId: l.v?.id || null, quantity: l.qty, sellPriceSnapshot: l.price } });
      for (const a of l.al) {
        await tx.saleItemBatch.create({ data: { saleItemId: si.id, batchId: a.id, quantity: a.qty, unitCostSnapshot: a.cost } });
        await tx.stockBatch.update({ where: { id: a.id }, data: { availableQty: a.left } });
        await tx.stockMovement.create({ data: { batchId: a.id, actor: sale.createdBy, type: 'SALE', delta: -a.qty, referenceId: sale.id } });
      }
    }
    return sale;
  }));
}));
app.get('/api/sales', h(async (q, s) => s.json(await prisma.sale.findMany({ where: { storeId: storeId(q) }, include: { customer: true }, orderBy: { id: 'desc' }, take: 100 }))));
app.get('/api/sales/:id', h(async (q, s) => {
  const x = await prisma.sale.findFirst({ where: { id: +q.params.id, storeId: storeId(q) }, include: { customer: true, items: { include: { product: true, variant: true, batches: true } } } });
  if (!x) throw bad('Không tìm thấy đơn', 404);
  s.json(x);
}));

app.get('/api/dashboard', h(async (q, s) => {
  const where = { storeId: storeId(q) };
  const [products, customers, batches] = await Promise.all([
    prisma.product.count({ where: { ...where, isActive: true } }), prisma.customer.count({ where }),
    prisma.stockBatch.count({ where: { product: where, availableQty: { gt: 0 } } })
  ]);
  const data = { ...q.auth, summary: { products, customers, batches } };
  if (q.auth.role === 'OWNER') {
    const sales = await prisma.sale.aggregate({ where: { ...where, status: 'PAID' }, _sum: { netTotal: true }, _count: true });
    data.finance = { revenue: sales._sum.netTotal || 0, paidSales: sales._count };
    data.recentSales = await prisma.sale.findMany({ where, select: { id: true, paidAt: true, paymentMethod: true, netTotal: true, status: true }, orderBy: { id: 'desc' }, take: 5 });
  }
  s.json(data);
}));
app.use('/api', (q, s) => s.status(404).json({ error: 'Không tìm thấy API.' }));
app.use(express.static(path.join(__dirname, '../public'), { index: 'index.html' }));
app.use((e, q, s, next) => {
  if (e.type === 'entity.parse.failed') return s.status(400).json({ error: 'Nội dung JSON không hợp lệ.' });
  s.status(e.status || 500).json({ error: e.status && e.status < 500 ? e.message : 'Không thể xử lý yêu cầu. Vui lòng thử lại.' });
});
return app;
}
if (require.main === module) {
  const prisma = new PrismaClient();
  const app = createApp(prisma);
  const server = app.listen(process.env.PORT || 3000, () => console.log(`Orbit Retail running on port ${server.address().port}`));
  const shutdown = () => server.close(() => prisma.$disconnect().finally(() => process.exit(0)));
  process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);
}
module.exports = { createApp };
