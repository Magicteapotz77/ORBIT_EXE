import { api } from './api.js';
// Existing backend contract only. Unsupported RDS fields never go in write payloads.
export const retail = {
  products: signal => api('products', { signal }),
  categories: signal => api('categories', { signal }),
  customers: signal => api('customers', { signal }),
  batches: signal => api('batches', { signal }),
  movements: signal => api('stock-movements', { signal }),
  sales: signal => api('sales', { signal }),
  sale: (id, signal) => api(`sales/${Number(id)}`, { signal }),
  saveProduct: (data, id) => {
    const body = {
      sku: String(data.sku || '').trim(),
      name: String(data.name || '').trim(),
      unit: String(data.unit || '').trim(),
      sellPrice: Number(data.sellPrice),
      categoryId: data.categoryId || null,
      isActive: data.isActive !== false && data.isActive !== 'false',
      attributes: Array.isArray(data.attributes) ? data.attributes : []
    };
    if (id) return api(`products/${Number(id)}`, { method: 'PUT', body });
    return api('products', { method: 'POST', body });
  },
  createVariant: (productId, data) => api(`products/${Number(productId)}/variants`, {
    method: 'POST',
    body: {
      sku: String(data.sku || '').trim(),
      name: String(data.name || '').trim(),
      size: data.size || null,
      color: data.color || null,
      attributes: Array.isArray(data.attributes) ? data.attributes : [],
      sellPrice: Number(data.sellPrice)
    }
  }),
  createCategory: name => api('categories', { method: 'POST', body: { name } }),
  renameCategory: (id, name) => api(`categories/${Number(id)}`, { method: 'PUT', body: { name } }),
  saveVariant: (productId, variantId, data) => api(`products/${Number(productId)}/variants/${Number(variantId)}`, { method: 'PUT', body: { sku: data.sku, name: data.name, size: data.size || null, color: data.color || null, attributes: Array.isArray(data.attributes) ? data.attributes : [], sellPrice: Number(data.sellPrice), isActive: data.isActive !== 'false' } }),
  saveCustomer: (data, id) => api(id ? `customers/${Number(id)}` : 'customers', { method: id ? 'PUT' : 'POST', body: { name: data.name, phone: data.phone || null } }),
  customerSales: (id, signal) => api(`customers/${Number(id)}/sales`, { signal }),
  revenueReport: (from, to, signal) => api(`reports/revenue?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, { signal }),
  profitReport: (from, to, signal) => api(`reports/profit?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, { signal }),
  staff: signal => api('staff', { signal }),
  addStaff: email => api('staff', { method: 'POST', body: { email } }),
  setStaffActive: (id, isActive) => api(`staff/${Number(id)}`, { method: 'PATCH', body: { isActive } }),
  expenses: ({ from, to, page = 1, pageSize = 10 }, signal) => api(`expenses?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&page=${page}&pageSize=${pageSize}`, { signal }),
  createExpense: data => api('expenses', { method: 'POST', body: { category: data.category, amountVnd: String(data.amountVnd), expenseDate: data.expenseDate, note: data.note || null } }),
  updateExpense: (id, data) => api(`expenses/${Number(id)}`, { method: 'PUT', body: { category: data.category, amountVnd: String(data.amountVnd), expenseDate: data.expenseDate, note: data.note || null } }),
  storeSettings: signal => api('store/settings', { signal }),
  taxArticles: signal => api('tax-articles', { signal }),
  taxArticle: (id, signal) => api(`tax-articles/${Number(id)}`, { signal }),
  saveStoreSettings: data => api('store/settings', { method: 'PUT', body: {
    name: data.name,
    businessType: data.businessType,
    expiryWarningDays: data.expiryWarningDays === '' || data.expiryWarningDays === null ? null : Number(data.expiryWarningDays)
  } }),
  receive: data => api('batches', { method: 'POST', body: { productId: Number(data.productId), variantId: data.variantId ? Number(data.variantId) : null, quantity: Number(data.quantity), unitCost: Number(data.unitCost) } }),
  adjust: data => api('adjustments', { method: 'POST', body: { batchId: Number(data.batchId), delta: Number(data.delta), reason: data.reason } }),
  checkout: async body => {
    const sale = await api('sales', { method: 'POST', body });
    if (!Number.isInteger(sale?.id) || sale.status !== 'PAID' || !Number.isFinite(sale.netTotal)) throw Object.assign(new Error('Chưa thể xác thực kết quả giao dịch.'), { status: 502 });
    return sale;
  }
};
