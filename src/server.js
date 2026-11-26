const express = require('express');
const path = require('path');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

const bad = (m, s = 400) => { const e = new Error(m); e.status = s; return e; };
const h = f => (q, s) => f(q, s).catch(e => {
  if (e.code === 'P2002') return s.status(409).json({ error: 'Dữ liệu bị trùng (SKU/tên)' });
  s.status(e.status || 500).json({ error: e.status ? e.message : 'Lỗi server: ' + e.message });
});
const n = Number;
const r3 = x => Math.round(x * 1000) / 1000;

// ---- Categories
app.get('/api/categories', h(async (q, s) => s.json(await prisma.category.findMany({ orderBy: { name: 'asc' } }))));
app.post('/api/categories', h(async (q, s) => {
  if (!q.body.name) throw bad('Cần tên nhóm');
  s.json(await prisma.category.create({ data: { name: q.body.name } }));
}));

// ---- Products
const pData = b => {
  if (!b.sku || !b.name || !b.unit) throw bad('Cần SKU, tên, đơn vị');
  const p = parseInt(b.sellPrice);
  if (!(p >= 0)) throw bad('Giá bán không hợp lệ');
  return { sku: b.sku, name: b.name, unit: b.unit, sellPrice: p, isActive: b.isActive !== false, categoryId: b.categoryId ? +b.categoryId : null };
};
app.get('/api/products', h(async (q, s) => {
  const ps = await prisma.product.findMany({ include: { category: true, batches: { select: { availableQty: true } } }, orderBy: { name: 'asc' } });
  s.json(ps.map(({ batches, ...p }) => ({ ...p, stock: r3(batches.reduce((a, b) => a + n(b.availableQty), 0)) })));
}));
app.post('/api/products', h(async (q, s) => s.json(await prisma.product.create({ data: pData(q.body) }))));
app.put('/api/products/:id', h(async (q, s) => s.json(await prisma.product.update({ where: { id: +q.params.id }, data: pData(q.body) }))));

// ---- Customers
const cData = b => { if (!b.name) throw bad('Cần tên khách hàng'); return { name: b.name, phone: b.phone || null }; };
app.get('/api/customers', h(async (q, s) => s.json(await prisma.customer.findMany({ orderBy: { name: 'asc' } }))));
app.post('/api/customers', h(async (q, s) => s.json(await prisma.customer.create({ data: cData(q.body) }))));
app.put('/api/customers/:id', h(async (q, s) => s.json(await prisma.customer.update({ where: { id: +q.params.id }, data: cData(q.body) }))));

// ---- Stock batches (receipt) + adjustments
app.get('/api/batches', h(async (q, s) => s.json(await prisma.stockBatch.findMany({ include: { product: { select: { name: true, sku: true, unit: true } } }, orderBy: { id: 'desc' } }))));
app.post('/api/batches', h(async (q, s) => {
  const b = q.body, qty = n(b.quantity), cost = parseInt(b.unitCost);
  if (!(qty > 0)) throw bad('Số lượng phải > 0');
  if (!(cost >= 0)) throw bad('Giá nhập phải >= 0');
  const pr = await prisma.product.findUnique({ where: { id: +b.productId } });
  if (!pr) throw bad('Không tìm thấy sản phẩm', 404);
  s.json(await prisma.$transaction(async tx => {
    const bt = await tx.stockBatch.create({ data: { productId: pr.id, receivedQty: qty, availableQty: qty, unitCost: cost } });
    await tx.stockMovement.create({ data: { batchId: bt.id, actor: b.actor || 'owner', type: 'RECEIPT', delta: qty } });
    return bt;
  }));
}));
app.post('/api/adjustments', h(async (q, s) => {
  const b = q.body, d = n(b.delta), id = +b.batchId;
  if (!d) throw bad('Cần số lượng điều chỉnh khác 0');
  if (!b.reason) throw bad('Cần lý do điều chỉnh');
  s.json(await prisma.$transaction(async tx => {
    const [row] = await tx.$queryRaw`SELECT availableQty FROM StockBatch WHERE id=${id} FOR UPDATE`;
    if (!row) throw bad('Không tìm thấy lô hàng', 404);
    const nb = r3(n(row.availableQty) + d);
    if (nb < 0) throw bad('Tồn kho không được âm', 409);
    await tx.stockBatch.update({ where: { id }, data: { availableQty: nb } });
    return tx.stockMovement.create({ data: { batchId: id, actor: b.actor || 'owner', type: 'ADJUSTMENT', delta: d, reason: b.reason } });
  }));
}));

// ---- Sales (FIFO allocation, cost snapshots, one transaction)
app.post('/api/sales', h(async (q, s) => {
  const b = q.body, disc = parseInt(b.discount || 0);
  if (!['CASH', 'TRANSFER'].includes(b.paymentMethod)) throw bad('Thanh toán phải là CASH hoặc TRANSFER');
  if (!Array.isArray(b.items) || !b.items.length) throw bad('Giỏ hàng trống');
  if (!(disc >= 0)) throw bad('Giảm giá không hợp lệ');
  const merged = {};
  for (const it of b.items) { const qt = n(it.quantity); if (!(qt > 0)) throw bad('Số lượng phải > 0'); merged[it.productId] = r3((merged[it.productId] || 0) + qt); }
  s.json(await prisma.$transaction(async tx => {
    let total = 0; const lines = [];
    for (const [pid, qty] of Object.entries(merged)) {
      const p = await tx.product.findUnique({ where: { id: +pid } });
      if (!p || !p.isActive) throw bad('Sản phẩm không khả dụng', 409);
      const rows = await tx.$queryRaw`SELECT id, availableQty, unitCost FROM StockBatch WHERE productId=${p.id} AND availableQty>0 ORDER BY receivedAt, id FOR UPDATE`;
      let need = qty; const al = [];
      for (const r of rows) {
        if (need <= 0) break;
        const t = Math.min(need, n(r.availableQty));
        al.push({ id: r.id, qty: t, cost: n(r.unitCost), left: r3(n(r.availableQty) - t) });
        need = r3(need - t);
      }
      if (need > 0) throw bad(`Không đủ tồn kho cho "${p.name}"`, 409);
      total += Math.round(p.sellPrice * qty); lines.push({ p, qty, al });
    }
    if (disc > total) throw bad('Giảm giá lớn hơn tổng tiền');
    const sale = await tx.sale.create({ data: { customerId: b.customerId ? +b.customerId : null, paymentMethod: b.paymentMethod, discount: disc, netTotal: total - disc, createdBy: b.actor || 'owner' } });
    for (const l of lines) {
      const si = await tx.saleItem.create({ data: { saleId: sale.id, productId: l.p.id, quantity: l.qty, sellPriceSnapshot: l.p.sellPrice } });
      for (const a of l.al) {
        await tx.saleItemBatch.create({ data: { saleItemId: si.id, batchId: a.id, quantity: a.qty, unitCostSnapshot: a.cost } });
        await tx.stockBatch.update({ where: { id: a.id }, data: { availableQty: a.left } });
        await tx.stockMovement.create({ data: { batchId: a.id, actor: sale.createdBy, type: 'SALE', delta: -a.qty, referenceId: sale.id } });
      }
    }
    return sale;
  }));
}));
app.get('/api/sales', h(async (q, s) => s.json(await prisma.sale.findMany({ include: { customer: true }, orderBy: { id: 'desc' }, take: 100 }))));
app.get('/api/sales/:id', h(async (q, s) => {
  const x = await prisma.sale.findUnique({ where: { id: +q.params.id }, include: { customer: true, items: { include: { product: true, batches: true } } } });
  if (!x) throw bad('Không tìm thấy đơn', 404);
  s.json(x);
}));

app.listen(process.env.PORT || 3000, () => console.log('Orbit Retail running'));
