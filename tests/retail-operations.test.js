const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const read = path => fs.readFileSync(path, 'utf8');

test('Retail Operations exposes store-scoped catalog, customers, receipt, stock, adjustment and sales endpoints', () => {
  const server = read('backend/src/routes/retail.js');
  for (const route of [
    "app.get('/api/categories'", "app.post('/api/categories'", "app.put('/api/categories/:id'",
    "app.get('/api/products'", "app.post('/api/products'", "app.put('/api/products/:id'",
    "app.get('/api/customers'", "app.post('/api/customers'", "app.put('/api/customers/:id'",
    "app.get('/api/customers/:id/sales'", "app.post('/api/batches'", "app.get('/api/batches'",
    "app.get('/api/stock-movements'", "app.post('/api/adjustments'", "app.post('/api/sales'",
    "app.get('/api/sales'", "app.get('/api/sales/:id'"
  ]) assert(server.includes(route), `Missing route ${route}`);
  const controller = read('backend/src/controllers/retail.js');
  assert.match(controller, /ORDER BY receivedAt, id FOR UPDATE/);
  assert.match(controller, /unitCostSnapshot: a\.cost/);
  assert.match(controller, /type: 'SALE'/);
  assert.match(controller, /Tồn kho không được âm/);
});

test('Retail Operations screens do not expose product expiry, expiry warnings or FEFO', () => {
  const screens = [4, 5, 6, 7, 8, 9, 10].map(n => read(`frontend/src/pages/scr${String(n).padStart(2, '0')}-${({4:'pos',5:'sales',6:'products',7:'receive',8:'inventory',9:'adjustment',10:'customers'})[n]}.jsx`)).join('\n');
  assert.doesNotMatch(screens, /expiresOn|hasExpiry|expiryWarningDays|FEFO|hạn sử dụng|hết hạn|sắp hết hạn/i);
});

test('Customer purchase history and stock movement ledger are OWNER-only', () => {
  const server = read('backend/src/routes/retail.js');
  const controller = read('backend/src/controllers/retail.js');
  for (const [route, handler] of [['/api/customers/:id/sales', 'listCustomerSales'], ['/api/stock-movements', 'listStockMovements']]) {
    assert(server.includes(`app.get('${route}', h(controller.${handler}))`));
    const body = controller.split(`${handler}: async (q, s) => {`)[1].split(/\n    \w+: async/)[0];
    assert.match(body, /q\.auth\.role !== 'OWNER'/);
  }
});
