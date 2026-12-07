import { api } from '../api.js';
// Existing backend contract only. Unsupported RDS fields never go in write payloads.
export const retail = {
  products: signal => api('products', { signal }),
  categories: signal => api('categories', { signal }),
  customers: signal => api('customers', { signal }),
  batches: signal => api('batches', { signal }),
  sales: signal => api('sales', { signal }),
  sale: (id, signal) => api(`sales/${Number(id)}`, { signal }),
  saveProduct: (data, id) => {
    const body = {
      sku: String(data.sku || '').trim(),
      name: String(data.name || '').trim(),
      unit: String(data.unit || '').trim(),
      sellPrice: Number(data.sellPrice),
      categoryId: data.categoryId || null,
      isActive: data.isActive !== false && data.isActive !== 'false'
    };
    if (id) return api(`products/${Number(id)}`, { method: 'PUT', body });
    const variants = String(data.variantsText || '').split('\n').map(line => line.trim()).filter(Boolean).map((line, index) => {
      const [sku, name, size, color, price, ...extra] = line.split('|').map(value => value.trim());
      if (extra.length || !sku || !name || !price || !Number.isInteger(Number(price)) || Number(price) < 0) {
        throw new Error(`Dòng biến thể ${index + 1} không hợp lệ. Nhập theo mẫu SKU | Tên | Size | Màu | Giá bán.`);
      }
      return { sku, name, size: size || null, color: color || null, sellPrice: Number(price) };
    });
    return api('products', { method: 'POST', body: { ...body, variants } });
  },
  createVariant: (productId, data) => api(`products/${Number(productId)}/variants`, {
    method: 'POST',
    body: {
      sku: String(data.sku || '').trim(),
      name: String(data.name || '').trim(),
      size: data.size || null,
      color: data.color || null,
      sellPrice: Number(data.sellPrice)
    }
  }),
  createCategory: name => api('categories', { method: 'POST', body: { name } }),
  saveVariant: (productId, variantId, data) => api(`products/${Number(productId)}/variants/${Number(variantId)}`, { method: 'PUT', body: { sku: data.sku, name: data.name, size: data.size || null, color: data.color || null, sellPrice: Number(data.sellPrice), isActive: data.isActive !== 'false' } }),
  saveCustomer: (data, id) => api(id ? `customers/${Number(id)}` : 'customers', { method: id ? 'PUT' : 'POST', body: { name: data.name, phone: data.phone || null } }),
  receive: data => api('batches', { method: 'POST', body: { productId: Number(data.productId), variantId: data.variantId ? Number(data.variantId) : null, quantity: Number(data.quantity), unitCost: Number(data.unitCost) } }),
  adjust: data => api('adjustments', { method: 'POST', body: { batchId: Number(data.batchId), delta: Number(data.delta), reason: data.reason } }),
  checkout: async body => {
    const sale = await api('sales', { method: 'POST', body });
    if (!Number.isInteger(sale?.id) || sale.status !== 'PAID' || !Number.isFinite(sale.netTotal)) throw Object.assign(new Error('Chưa thể xác thực kết quả giao dịch.'), { status: 502 });
    return sale;
  }
};
