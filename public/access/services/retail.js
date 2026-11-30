import { api } from '../api.js';
// Existing backend contract only. Unsupported RDS fields never go in write payloads.
export const retail = {
  products: signal => api('products', { signal }),
  categories: signal => api('categories', { signal }),
  customers: signal => api('customers', { signal }),
  batches: signal => api('batches', { signal }),
  sales: signal => api('sales', { signal }),
  sale: (id, signal) => api(`sales/${Number(id)}`, { signal }),
  saveProduct: (data, id) => api(id ? `products/${Number(id)}` : 'products', { method: id ? 'PUT' : 'POST', body: { sku: data.sku, name: data.name, unit: data.unit, sellPrice: Number(data.sellPrice), categoryId: data.categoryId || null, isActive: data.isActive !== false && data.isActive !== 'false' } }),
  createCategory: name => api('categories', { method: 'POST', body: { name } }),
  saveCustomer: (data, id) => api(id ? `customers/${Number(id)}` : 'customers', { method: id ? 'PUT' : 'POST', body: { name: data.name, phone: data.phone || null } }),
  receive: data => api('batches', { method: 'POST', body: { productId: Number(data.productId), quantity: Number(data.quantity), unitCost: Number(data.unitCost) } }),
  adjust: data => api('adjustments', { method: 'POST', body: { batchId: Number(data.batchId), delta: Number(data.delta), reason: data.reason } }),
  checkout: async body => {
    const sale = await api('sales', { method: 'POST', body });
    if (!Number.isInteger(sale?.id) || sale.status !== 'PAID' || !Number.isFinite(sale.netTotal)) throw Object.assign(new Error('Chưa thể xác thực kết quả giao dịch.'), { status: 502 });
    return sale;
  }
};
