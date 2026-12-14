const { bad, storeId } = require('../utils/http');
const n = Number;
const r3 = x => Math.round(x * 1000) / 1000;
module.exports = function createController(prisma) {
  const belongs = async (model, id, q) => {
    const row = await prisma[model].findFirst({ where: { id: +id, storeId: storeId(q) } });
    if (!row) throw bad('Không tìm thấy dữ liệu.', 404);
    return row;
  };

  // ---- Products
  const cleanAttributes = (value, { requireValues = true } = {}) => {
    if (value === undefined || value === null || value === '') return [];
    if (!Array.isArray(value) || value.length > 30) throw bad('Danh sách thuộc tính không hợp lệ (tối đa 30 thuộc tính).');
    const seen = new Set();
    return value.map(item => {
      const name = String(item?.name || '').trim();
      const attributeValue = String(item?.value || '').trim();
      const key = name.toLocaleLowerCase('vi');
      if (!name || name.length > 60 || (requireValues && !attributeValue) || attributeValue.length > 160 || seen.has(key)) throw bad('Mỗi thuộc tính cần tên riêng biệt và giá trị hợp lệ (tên tối đa 60, giá trị tối đa 160 ký tự).');
      seen.add(key);
      return { name, value: attributeValue };
    });
  };
  const variantAttributes = (productAttributes, value) => {
    const submitted = cleanAttributes(value);
    if (submitted.length !== productAttributes.length || productAttributes.some(attribute => !submitted.some(item => item.name.toLocaleLowerCase('vi') === attribute.name.toLocaleLowerCase('vi')))) {
      throw bad('Vui lòng nhập đầy đủ các thuộc tính gốc của sản phẩm cho biến thể.');
    }
    return submitted;
  };
  const pData = b => {
    const sku = String(b.sku || '').trim(), name = String(b.name || '').trim(), unit = String(b.unit || '').trim();
    if (!sku || sku.length > 60 || !name || name.length > 180 || !unit || unit.length > 20) throw bad('SKU, tên sản phẩm và đơn vị là bắt buộc; vui lòng kiểm tra độ dài.');
    const price = Number(b.sellPrice);
    const categoryId = b.categoryId ? Number(b.categoryId) : null;
    if (!Number.isSafeInteger(price) || price < 0) throw bad('Giá bán phải là số nguyên không âm.');
    if (categoryId !== null && (!Number.isInteger(categoryId) || categoryId <= 0)) throw bad('Danh mục không hợp lệ.');
    return { sku, name, unit, sellPrice: price, isActive: b.isActive !== false && b.isActive !== 'false', categoryId, attributes: cleanAttributes(b.attributes) };
  };

  // ---- Customers
  const cData = b => { const name = String(b.name || '').trim(), phone = String(b.phone || '').trim(); if (!name || name.length > 160 || phone.length > 30) throw bad('Tên khách hàng là bắt buộc; vui lòng kiểm tra độ dài tên và số điện thoại.'); return { name, phone: phone || null }; };

  // ---- Stock batches (receipt) + adjustments

  // ---- Sales (FIFO allocation, cost snapshots, one transaction)

  return {
    listCategories: async (q, s) => s.json(await prisma.category.findMany({ where: { storeId: storeId(q) }, orderBy: { name: 'asc' } })),

    createCategory: async (q, s) => {
      const name = String(q.body.name || '').trim();
      if (!name || name.length > 120) throw bad('Tên danh mục bắt buộc và tối đa 120 ký tự.');
      s.status(201).json(await prisma.category.create({ data: { name, storeId: storeId(q) } }));
    },

    updateCategory: async (q, s) => {
      await belongs('category', q.params.id, q);
      const name = String(q.body.name || '').trim();
      if (!name || name.length > 120) throw bad('Tên danh mục bắt buộc và tối đa 120 ký tự.');
      s.json(await prisma.category.update({ where: { id: +q.params.id }, data: { name } }));
    },

    listProducts: async (q, s) => {
      const ps = await prisma.product.findMany({ where: { storeId: storeId(q) }, include: { category: true, variants: { include: { batches: { select: { availableQty: true } } }, orderBy: { id: 'asc' } }, batches: { where: { variantId: null }, select: { availableQty: true } } }, orderBy: { name: 'asc' } });
      s.json(ps.map(({ batches, variants, ...p }) => ({ ...p, baseStock: r3(batches.reduce((a, b) => a + n(b.availableQty), 0)), stock: r3(batches.reduce((a, b) => a + n(b.availableQty), 0) + variants.reduce((a, v) => a + v.batches.reduce((x, b) => x + n(b.availableQty), 0), 0)), variants: variants.map(({ batches: vb, ...v }) => ({ ...v, stock: r3(vb.reduce((a, b) => a + n(b.availableQty), 0)) })) })));
    },

    createProduct: async (q, s) => {
      if (q.body.categoryId) await belongs('category', q.body.categoryId, q);
      const data = pData(q.body);
      const variants = Array.isArray(q.body.variants) ? q.body.variants : [];
      if (variants.length > 100) throw bad('Mỗi sản phẩm tối đa 100 biến thể.');
      for (const v of variants) {
        if (!String(v.sku || '').trim() || String(v.sku).length > 60 || !String(v.name || '').trim() || String(v.name).length > 120 || !Number.isSafeInteger(Number(v.sellPrice)) || Number(v.sellPrice) < 0 || (v.size && String(v.size).length > 40) || (v.color && String(v.color).length > 40)) throw bad('Biến thể cần SKU, tên, size, màu và giá bán hợp lệ.');
      }
      s.json(await prisma.product.create({ data: { ...data, storeId: storeId(q), variants: { create: variants.map(v => ({ sku: v.sku, name: v.name, size: v.size || null, color: v.color || null, sellPrice: Number(v.sellPrice) })) } }, include: { variants: true } }));
    },

    updateProduct: async (q, s) => {
      await belongs('product', q.params.id, q);
      if (q.body.categoryId) await belongs('category', q.body.categoryId, q);
      const data = pData(q.body); if (q.body.attributes === undefined) delete data.attributes; s.json(await prisma.product.update({ where: { id: +q.params.id }, data }));
    },

    createVariant: async (q, s) => {
      const product = await belongs('product', q.params.id, q), b = q.body;
      if (!b.sku || !b.name || String(b.sku).length > 60 || String(b.name).length > 120 || !Number.isSafeInteger(Number(b.sellPrice)) || Number(b.sellPrice) < 0) throw bad('Biến thể cần SKU, tên và giá bán hợp lệ');
      const attributes = variantAttributes(product.attributes || [], b.attributes);
      s.status(201).json(await prisma.productVariant.create({ data: { productId: product.id, sku: b.sku, name: b.name, size: b.size || null, color: b.color || null, attributes, sellPrice: Number(b.sellPrice) } }));
    },

    updateVariant: async (q, s) => {
      const product = await belongs('product', q.params.id, q), b = q.body;
      const variant = await prisma.productVariant.findFirst({ where: { id: +q.params.variantId, productId: product.id } });
      if (!variant) throw bad('Không tìm thấy biến thể.', 404);
      if (!b.sku || !b.name || !Number.isSafeInteger(Number(b.sellPrice)) || Number(b.sellPrice) < 0) throw bad('Biến thể cần SKU, tên và giá bán hợp lệ');
      const data = { sku: b.sku, name: b.name, size: b.size || null, color: b.color || null, sellPrice: Number(b.sellPrice), isActive: b.isActive !== false && b.isActive !== 'false' };
      if (b.attributes !== undefined) data.attributes = variantAttributes(product.attributes || [], b.attributes);
      else if ((product.attributes || []).length) throw bad('Vui lòng nhập đầy đủ các thuộc tính gốc của sản phẩm cho biến thể.');
      s.json(await prisma.productVariant.update({ where: { id: variant.id }, data }));
    },

    listCustomers: async (q, s) => s.json(await prisma.customer.findMany({ where: { storeId: storeId(q) }, orderBy: { name: 'asc' } })),

    createCustomer: async (q, s) => s.json(await prisma.customer.create({ data: { ...cData(q.body), storeId: storeId(q) } })),

    updateCustomer: async (q, s) => { await belongs('customer', q.params.id, q); s.json(await prisma.customer.update({ where: { id: +q.params.id }, data: cData(q.body) })); },

    listCustomerSales: async (q, s) => {
      if (q.auth.role !== 'OWNER') throw bad('Chỉ chủ cửa hàng được xem lịch sử mua hàng.', 403);
      await belongs('customer', q.params.id, q);
      const rows = await prisma.sale.findMany({ where: { storeId: storeId(q), customerId: +q.params.id }, select: { id: true, status: true, paymentMethod: true, netTotal: true, paidAt: true }, orderBy: { paidAt: 'desc' }, take: 50 });
      s.json(rows);
    },

    listBatches: async (q, s) => s.json(await prisma.stockBatch.findMany({ where: { product: { storeId: storeId(q) } }, select: { id: true, productId: true, receivedQty: true, availableQty: true, receivedAt: true, ...(q.auth.role === 'OWNER' ? { unitCost: true } : {}), variant: { select: { id: true, name: true, sku: true, size: true, color: true } }, product: { select: { name: true, sku: true, unit: true } } }, orderBy: { id: 'desc' } })),

    receiveBatch: async (q, s) => {
      const b = q.body, qty = n(b.quantity), cost = Number(b.unitCost);
      if (!Number.isFinite(qty) || !(qty > 0) || Math.round(qty * 1000) !== qty * 1000) throw bad('Số lượng phải lớn hơn 0 và tối đa 3 chữ số thập phân.');
      if (!Number.isSafeInteger(cost) || cost < 0) throw bad('Giá nhập phải là số nguyên không âm.');
      const pr = await belongs('product', b.productId, q);
      if (!pr.isActive) throw bad('Không thể nhập hàng cho sản phẩm đang tạm ngừng.', 409);
      let variantId = null;
      const activeVariants = await prisma.productVariant.count({ where: { productId: pr.id, isActive: true } });
      if (activeVariants && !b.variantId) throw bad('Sản phẩm này cần chọn biến thể khi nhập hàng.');
      if (b.variantId) { const v = await prisma.productVariant.findFirst({ where: { id: +b.variantId, productId: pr.id, isActive: true } }); if (!v) throw bad('Biến thể không hợp lệ.', 404); variantId = v.id; }
      s.json(await prisma.$transaction(async tx => {
        const bt = await tx.stockBatch.create({ data: { productId: pr.id, variantId, receivedQty: qty, availableQty: qty, unitCost: cost } });
        await tx.stockMovement.create({ data: { batchId: bt.id, actor: String(q.auth.user.id), type: 'RECEIPT', delta: qty } });
        return bt;
      }));
    },

    listStockMovements: async (q, s) => {
      if (q.auth.role !== 'OWNER') throw bad('Chỉ chủ cửa hàng được xem sổ biến động kho.', 403);
      const rows = await prisma.stockMovement.findMany({
        where: { batch: { product: { storeId: storeId(q) } } },
        include: { batch: { include: { product: { select: { id: true, name: true, sku: true, unit: true } }, variant: { select: { id: true, name: true, sku: true } } } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 100
      });
      s.json(rows);
    },

    adjustStock: async (q, s) => {
      const b = q.body, d = n(b.delta), id = Number(b.batchId), reason = String(b.reason || '').trim();
      if (!Number.isInteger(id) || id <= 0 || !Number.isFinite(d) || !d || Math.abs(d) > 999999999) throw bad('Số lượng điều chỉnh hoặc lô hàng không hợp lệ.');
      if (!reason || reason.length > 255) throw bad('Lý do điều chỉnh là bắt buộc và tối đa 255 ký tự.');
      s.json(await prisma.$transaction(async tx => {
        const [row] = await tx.$queryRaw`SELECT b.availableQty FROM StockBatch b JOIN Product p ON p.id=b.productId WHERE b.id=${id} AND p.storeId=${storeId(q)} FOR UPDATE`;
        if (!row) throw bad('Không tìm thấy lô hàng', 404);
        const nb = r3(n(row.availableQty) + d);
        if (nb < 0) throw bad('Tồn kho không được âm', 409);
        await tx.stockBatch.update({ where: { id }, data: { availableQty: nb } });
        return tx.stockMovement.create({ data: { batchId: id, actor: String(q.auth.user.id), type: 'ADJUSTMENT', delta: d, reason: b.reason } });
      }));
    },

    checkout: async (q, s) => {
      const b = q.body, disc = Number(b.discount || 0);
      if (!['CASH', 'TRANSFER'].includes(b.paymentMethod)) throw bad('Thanh toán phải là CASH hoặc TRANSFER');
      if (!Array.isArray(b.items) || !b.items.length || b.items.length > 100) throw bad('Giỏ hàng phải có từ 1 đến 100 dòng sản phẩm.');
      if (!Number.isSafeInteger(disc) || disc < 0) throw bad('Giảm giá phải là số nguyên không âm.');
      const merged = {};
      for (const it of b.items) {
        const productId = Number(it.productId), variantId = it.variantId ? Number(it.variantId) : null, qt = n(it.quantity);
        if (!Number.isInteger(productId) || productId <= 0 || (variantId !== null && (!Number.isInteger(variantId) || variantId <= 0))) throw bad('Sản phẩm hoặc biến thể không hợp lệ.');
        if (!Number.isFinite(qt) || !(qt > 0) || Math.round(qt * 1000) !== qt * 1000) throw bad('Số lượng phải lớn hơn 0 và tối đa 3 chữ số thập phân.');
        const key = `${productId}:${variantId || 0}`;
        merged[key] = { productId, variantId, quantity: r3((merged[key]?.quantity || 0) + qt) };
      }
      s.json(await prisma.$transaction(async tx => {
        let total = 0; const lines = [];
        if (b.customerId && (!Number.isInteger(Number(b.customerId)) || Number(b.customerId) <= 0 || !await tx.customer.findFirst({ where: { id: Number(b.customerId), storeId: storeId(q) } }))) throw bad('Không tìm thấy khách hàng.', 404);
        for (const entry of Object.values(merged)) {
          const { productId, variantId } = entry, qty = entry.quantity;
          const p = await tx.product.findFirst({ where: { id: productId, storeId: storeId(q) } });
          if (!p || !p.isActive) throw bad('Sản phẩm không khả dụng', 409);
          const activeVariants = await tx.productVariant.count({ where: { productId: p.id, isActive: true } });
          const v = variantId ? await tx.productVariant.findFirst({ where: { id: variantId, productId: p.id, isActive: true } }) : null;
          if (variantId && !v) throw bad('Cần chọn biến thể hợp lệ cho sản phẩm này', 409);
          const rows = variantId ? await tx.$queryRaw`SELECT id, availableQty, unitCost FROM StockBatch WHERE productId=${p.id} AND variantId=${variantId} AND availableQty>0 ORDER BY receivedAt, id FOR UPDATE` : await tx.$queryRaw`SELECT id, availableQty, unitCost FROM StockBatch WHERE productId=${p.id} AND variantId IS NULL AND availableQty>0 ORDER BY receivedAt, id FOR UPDATE`;
          if (activeVariants > 0 && !variantId && !rows.length) throw bad(`Vui lòng chọn biến thể cho sản phẩm "${p.name}".`, 409);
          let need = qty; const al = [];
          for (const r of rows) {
            if (need <= 0) break;
            const t = Math.min(need, n(r.availableQty));
            al.push({ id: r.id, qty: t, cost: n(r.unitCost), left: r3(n(r.availableQty) - t) });
            need = r3(need - t);
          }
          if (need > 0) throw bad(`Không đủ tồn kho cho "${p.name}${v ? ` - ${v.name}` : ''}"`, 409);
          const price = v ? v.sellPrice : p.sellPrice;
          if (!Number.isSafeInteger(price) || price < 0) throw bad('Giá bán sản phẩm không hợp lệ.', 409);
          total += Math.round(price * qty);
          if (!Number.isSafeInteger(total)) throw bad('Tổng tiền vượt giới hạn hỗ trợ.', 400);
          lines.push({ p, v, qty, price, al });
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
    },

    listSales: async (q, s) => s.json(await prisma.sale.findMany({ where: { storeId: storeId(q) }, include: { customer: true }, orderBy: { id: 'desc' }, take: 100 })),

    getSale: async (q, s) => {
      const x = await prisma.sale.findFirst({ where: { id: +q.params.id, storeId: storeId(q) }, include: { customer: true, items: { include: { product: true, variant: true, batches: true } } } });
      if (!x) throw bad('Không tìm thấy đơn', 404);
      s.json(x);
    }
  };
};
