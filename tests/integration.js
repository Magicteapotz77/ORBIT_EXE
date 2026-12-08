const { test } = require('node:test');
const assert = require('node:assert/strict');
const { testDb, server } = require('./helpers');
const { hashPassword } = require('../src/auth');
test('MySQL authentication, isolation, authorization and retained retail workflows', async t => {
  const db = testDb(); const app = await server(db); const request = app.request;
  t.after(async () => { await app.close(); await db.$disconnect(); });
  const tag = `${Date.now()}-${process.pid}`;
  const owner = { email: `owner-${tag}@example.test`, password: 'test-password', storeName: 'Test store', businessType: 'TEST_ONLY' };
  let cookie, otherCookie, staffCookie, store, foreignProduct, product, customer, batch, sale, variantProduct, variantBatch, staffMembership;
  await t.test('required fields, allowed categories, CSRF and origin checks', async () => {
    assert.equal((await request('auth/register', 'POST', {})).status, 400);
    assert.equal((await request('auth/register', 'POST', { ...owner, businessType: 'NOT_APPROVED' })).status, 400);
    assert.equal((await request('auth/register', 'POST', owner, null, { 'X-Orbit-Request': '' })).status, 403);
    assert.equal((await request('auth/register', 'POST', owner, null, { Origin: 'https://attacker.invalid' })).status, 403);
    assert.equal((await request('products')).status, 401);
  });
  await t.test('atomic initialization, unique email under race, one owned store and settings', async () => {
    const results = await Promise.all([request('auth/register', 'POST', owner), request('auth/register', 'POST', { ...owner, email: owner.email.toUpperCase() })]);
    assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
    const user = await db.user.findUnique({ where: { email: owner.email }, include: { ownedStore: { include: { settings: true, memberships: true } } } });
    store = user.ownedStore; assert(store.settings); assert.equal(store.settings.expiryWarningDays, null);
    assert.equal(store.memberships.length, 1); assert.equal(store.memberships[0].role, 'OWNER');
    assert(!user.passwordHash.includes(owner.password));
    await assert.rejects(db.store.create({ data: { ownerId: user.id, name: 'Duplicate owned store', businessType: 'TEST_ONLY' } }), { code: 'P2002' });
  });
  await t.test('transaction rolls back a user if store initialization fails', async () => {
    const failingDb = new Proxy(db, { get(target, property) {
      if (property === '$transaction') return fn => db.$transaction(tx => fn(new Proxy(tx, { get(transaction, key) {
        if (key === 'store') return { create: () => { throw new Error('Injected store failure'); } };
        return Reflect.get(transaction, key);
      } })));
      return Reflect.get(target, property);
    } });
    const failing = await server(failingDb); const email = `rollback-${tag}@example.test`;
    try { assert.equal((await failing.request('auth/register', 'POST', { ...owner, email })).status, 500); assert.equal(await db.user.count({ where: { email } }), 0); }
    finally { await failing.close(); }
  });
  await t.test('generic login failures, cookie flags and identity minimization', async () => {
    const a = await request('auth/login', 'POST', { email: owner.email, password: 'wrong' });
    const b = await request('auth/login', 'POST', { email: 'missing@example.test', password: 'wrong' });
    assert.equal(a.status, 401); assert.deepEqual(a.body, b.body);
    const login = await request('auth/login', 'POST', owner); assert.equal(login.status, 200); cookie = login.cookie;
    assert.match(login.headers.get('set-cookie'), /HttpOnly/i); assert.match(login.headers.get('set-cookie'), /SameSite=Strict/i);
    assert.equal(login.body.role, 'OWNER'); assert(!JSON.stringify(login.body).includes('password'));
    assert.equal((await request('auth/me', 'GET', undefined, cookie)).status, 200);
    assert.equal((await request('auth/register', 'POST', { ...owner, email: `blocked-${tag}@example.test` }, cookie)).status, 409);
    assert.equal(login.headers.get('cache-control'), 'no-store');
  });
  await t.test('create retail fixtures through preserved endpoints', async () => {
    const cat = await request('categories', 'POST', { name: 'Food' }, cookie); assert.equal(cat.status, 201); assert.equal((await request(`categories/${cat.body.id}`, 'PUT', { name: 'Thực phẩm' }, cookie)).status, 200);
    product = (await request('products', 'POST', { sku: 'TEST-SKU', name: 'Milk', unit: 'box', sellPrice: 50000, categoryId: cat.body.id }, cookie)).body;
    customer = (await request('customers', 'POST', { name: 'Test customer' }, cookie)).body;
    batch = (await request('batches', 'POST', { productId: product.id, quantity: 10, unitCost: 25000, actor: 'forged' }, cookie)).body;
    assert.equal(batch.availableQty, '10');
    const movement = await db.stockMovement.findFirst({ where: { batchId: batch.id } }); assert.notEqual(movement.actor, 'forged');
    assert.equal((await request(`products/${product.id}`, 'PUT', { ...product, sellPrice: 60000 }, cookie)).status, 200);
    assert.equal((await request('adjustments', 'POST', { batchId: batch.id, delta: 1, reason: 'count' }, cookie)).status, 200);
    sale = (await request('sales', 'POST', { items: [{ productId: product.id, quantity: 2 }], customerId: customer.id, paymentMethod: 'CASH' }, cookie)).body;
    assert.equal(sale.netTotal, 120000);
    assert.equal((await request(`sales/${sale.id}`, 'GET', undefined, cookie)).status, 200);
    assert.equal((await request('sales', 'GET', undefined, cookie)).body.length, 1);
    const customerSales = await request(`customers/${customer.id}/sales`, 'GET', undefined, cookie);
    assert.equal(customerSales.status, 200); assert.equal(customerSales.body[0].id, sale.id);
    const movements = await request('stock-movements', 'GET', undefined, cookie);
    assert.equal(movements.status, 200); assert(movements.body.some(row => row.type === 'RECEIPT')); assert(movements.body.some(row => row.type === 'ADJUSTMENT')); assert(movements.body.some(row => row.type === 'SALE'));
  });
  await t.test('product variants receive stock and sell through FIFO batch allocation', async () => {
    variantProduct = (await request('products', 'POST', { sku: `VAR-${tag}`, name: 'T-shirt', unit: 'piece', sellPrice: 0, variants: [{ sku: `VAR-S-${tag}`, name: 'Size S', size: 'S', color: 'Black', sellPrice: 20000 }] }, cookie)).body;
    const variant = variantProduct.variants[0]; assert(variant.id);
    variantBatch = (await request('batches', 'POST', { productId: variantProduct.id, variantId: variant.id, quantity: 5, unitCost: 9000 }, cookie)).body;
    assert.equal(variantBatch.availableQty, '5');
    assert.equal((await request('sales', 'POST', { items: [{ productId: variantProduct.id, quantity: 1 }], paymentMethod: 'CASH' }, cookie)).status, 409);
    const sold = await request('sales', 'POST', { items: [{ productId: variantProduct.id, variantId: variant.id, quantity: 1 }], paymentMethod: 'TRANSFER' }, cookie);
    assert.equal(sold.status, 200); assert.equal(sold.body.netTotal, 20000);
    const detail = await request(`sales/${sold.body.id}`, 'GET', undefined, cookie);
    assert.equal(detail.body.items[0].variant.id, variant.id);
    assert.equal(detail.body.items[0].batches[0].unitCostSnapshot, 9000);
    const stock = await db.stockBatch.findUnique({ where: { id: variantBatch.id } }); assert.equal(stock.availableQty.toString(), '4');
  });
  await t.test('two stores cannot read or mutate each other or reuse foreign relations', async () => {
    const second = { ...owner, email: `other-${tag}@example.test` };
    assert.equal((await request('auth/register', 'POST', second)).status, 201);
    otherCookie = (await request('auth/login', 'POST', second)).cookie;
    assert.deepEqual((await request('products', 'GET', undefined, otherCookie)).body, []);
    assert.equal((await request(`products/${product.id}`, 'PUT', { ...product, sellPrice: 1 }, otherCookie)).status, 404);
    assert.equal((await request(`customers/${customer.id}`, 'PUT', { name: 'foreign' }, otherCookie)).status, 404);
    assert.equal((await request('batches', 'POST', { productId: product.id, quantity: 1, unitCost: 1 }, otherCookie)).status, 404);
    assert.equal((await request('adjustments', 'POST', { batchId: batch.id, delta: 1, reason: 'foreign' }, otherCookie)).status, 404);
    assert.equal((await request(`sales/${sale.id}`, 'GET', undefined, otherCookie)).status, 404);
    foreignProduct = (await request('products', 'POST', { sku: 'TEST-SKU', name: 'Other', unit: 'box', sellPrice: 1 }, otherCookie)).body;
    assert(foreignProduct.id);
    assert.equal((await request('sales', 'POST', { items: [{ productId: product.id, quantity: 1 }], paymentMethod: 'CASH' }, otherCookie)).status, 409);
    assert.equal((await request('sales', 'POST', { items: [{ productId: foreignProduct.id, quantity: 1 }], customerId: customer.id, paymentMethod: 'CASH' }, otherCookie)).status, 404);
    const foreignCategory = (await request('categories', 'POST', { name: 'Foreign' }, otherCookie)).body;
    assert.equal((await request('products', 'POST', { sku: 'BAD', name: 'Cross', unit: 'box', sellPrice: 1, categoryId: foreignCategory.id }, cookie)).status, 404);
    const legacy = await db.product.create({ data: { sku: `legacy-${tag}`, name: 'Unassigned legacy', unit: 'box', sellPrice: 1 } });
    assert(!(await request('products', 'GET', undefined, cookie)).body.some(p => p.id === legacy.id));
  });
  await t.test('staff access and server-side exclusion of all sensitive cost/finance fields', async () => {
    const user = await db.user.create({ data: { email: `staff-${tag}@example.test`, passwordHash: await hashPassword(owner.password) } });
    staffMembership = await db.storeUser.create({ data: { userId: user.id, storeId: store.id, role: 'STAFF' } });
    staffCookie = (await request('auth/login', 'POST', { email: user.email, password: owner.password, role: 'OWNER', storeId: -1 })).cookie;
    const dashboard = await request('dashboard', 'GET', undefined, staffCookie);
    assert.equal(dashboard.body.role, 'STAFF'); assert.equal(dashboard.body.finance, undefined); assert.equal(dashboard.body.recentSales, undefined);
    const batches = await request('batches', 'GET', undefined, staffCookie);
    assert.equal(batches.status, 200); assert(batches.body.length); assert(!JSON.stringify(batches.body).includes('unitCost'));
    for (const path of ['products', 'customers', 'categories']) assert.equal((await request(path, 'GET', undefined, staffCookie)).status, 200);
    for (const path of ['products', 'customers', 'categories', 'batches', 'adjustments']) assert.equal((await request(path, 'POST', {}, staffCookie)).status, 403);
    assert.equal((await request('sales', 'GET', undefined, staffCookie)).status, 403);
    assert.equal((await request('stock-movements', 'GET', undefined, staffCookie)).status, 403);
    assert.equal((await request(`customers/${customer.id}/sales`, 'GET', undefined, staffCookie)).status, 403);
    const head = await fetch(`${app.base}/api/sales/${sale.id}`, { method: 'HEAD', headers: { Cookie: staffCookie } });
    assert.equal(head.status, 403);
    assert([403, 404].includes((await request('SALES', 'GET', undefined, staffCookie)).status));
    const sold = await request('sales', 'POST', { items: [{ productId: product.id, quantity: 1 }], paymentMethod: 'TRANSFER' }, staffCookie);
    assert.equal(sold.status, 200); assert(!JSON.stringify(sold.body).includes('Cost'));
    assert.equal((await request('dashboard', 'GET', undefined, cookie)).body.finance.revenue, 200000);
  });
  await t.test('inactive membership immediately revokes existing sessions and rejects login', async () => {
    await db.storeUser.update({ where: { id: staffMembership.id }, data: { isActive: false } });
    assert.equal((await request('dashboard', 'GET', undefined, staffCookie)).status, 401);
    assert.equal((await request('auth/login', 'POST', { email: `staff-${tag}@example.test`, password: owner.password })).status, 401);
  });
  await t.test('logout invalidates server sessions, is idempotent, and expired sessions fail', async () => {
    assert.equal((await request('auth/logout', 'POST', {}, cookie)).status, 204);
    assert.equal((await request('auth/me', 'GET', undefined, cookie)).status, 401);
    assert.equal((await request('auth/logout', 'POST', {}, cookie)).status, 204);
    const hash = require('node:crypto').createHash('sha256').update(otherCookie.split('=')[1]).digest('hex');
    await db.session.update({ where: { tokenHash: hash }, data: { expiresAt: new Date(0) } });
    assert.equal((await request('auth/me', 'GET', undefined, otherCookie)).status, 401);
  });
  await t.test('missing business-type configuration fails closed without creating an account', async () => {
    const unconfigured = await server(db, { types: [] });
    try { assert.equal((await unconfigured.request('auth/register', 'POST', { ...owner, email: `no-config-${tag}@example.test` })).status, 503); }
    finally { await unconfigured.close(); }
    assert.equal(await db.user.count({ where: { email: `no-config-${tag}@example.test` } }), 0);
  });
  await t.test('auth attempt throttling and malformed JSON return safe errors', async () => {
    const limited = await server(db);
    try {
      for (let i = 0; i < 30; i++) assert.equal((await limited.request('auth/login', 'POST', {})).status, 401);
      assert.equal((await limited.request('auth/login', 'POST', {})).status, 429);
      const response = await fetch(`${limited.base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Orbit-Request': '1' }, body: '{invalid' });
      assert.equal(response.status, 400); assert.deepEqual(await response.json(), { error: 'Nội dung JSON không hợp lệ.' });
    } finally { await limited.close(); }
  });
});
