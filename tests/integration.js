const { test } = require('node:test');
const assert = require('node:assert/strict');
const { testDb, taxArticleFixtures, server } = require('./helpers');
const { hashPassword } = require('../backend/src/middlewares/auth');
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
  await t.test('OWNER can manage only existing STAFF users, invalidates sessions, and serializes concurrent activations', async () => {
    const password = 'staff-api-test-password';
    const targetUser = await db.user.create({ data: { email: `staff-api-${tag}@example.test`, passwordHash: await hashPassword(password) } });
    const created = await request('staff', 'POST', { email: targetUser.email }, cookie);
    assert.equal(created.status, 201);
    assert.deepEqual({ user: created.body.user, role: created.body.role, isActive: created.body.isActive }, { user: { id: targetUser.id, email: targetUser.email }, role: 'STAFF', isActive: true });
    assert.equal((await request('staff', 'GET', undefined, cookie)).body.items.some(row => row.role === 'OWNER'), false);
    assert((await request('staff', 'GET', undefined, cookie)).body.items.some(row => row.id === created.body.id));
    assert.equal((await request('staff', 'POST', { email: targetUser.email }, cookie)).status, 409);
    assert.equal((await request('staff', 'POST', { email: `missing-${tag}@example.test` }, cookie)).status, 404);
    assert.equal((await request('staff', 'POST', { email: owner.email }, cookie)).status, 409);
    assert.equal((await request('staff', 'POST', { email: targetUser.email, role: 'OWNER' }, cookie)).status, 400);
    const ownerMembership = await db.storeUser.findFirst({ where: { storeId: store.id, role: 'OWNER' } });
    assert.equal((await request(`staff/${ownerMembership.id}`, 'PATCH', { isActive: false }, cookie)).status, 404);

    const login = await request('auth/login', 'POST', { email: targetUser.email, password });
    assert.equal(login.status, 200); const oldCookie = login.cookie;
    assert.equal((await request('staff', 'GET', undefined, oldCookie)).status, 403);
    assert.equal((await request('staff', 'POST', { email: `another-${tag}@example.test` }, oldCookie)).status, 403);
    assert.equal((await request(`staff/${created.body.id}`, 'PATCH', { isActive: false }, otherCookie)).status, 404);

    const disabled = await request(`staff/${created.body.id}`, 'PATCH', { isActive: false }, cookie);
    assert.equal(disabled.status, 200); assert.equal(disabled.body.isActive, false);
    assert.equal((await request('auth/me', 'GET', undefined, oldCookie)).status, 401);
    assert.equal(await db.session.count({ where: { membershipId: created.body.id } }), 0);
    assert.equal((await request('auth/login', 'POST', { email: targetUser.email, password })).status, 401);

    const enabled = await request(`staff/${created.body.id}`, 'PATCH', { isActive: true }, cookie);
    assert.equal(enabled.status, 200); assert.equal(enabled.body.isActive, true);
    assert.equal((await request('auth/me', 'GET', undefined, oldCookie)).status, 401);
    const freshLogin = await request('auth/login', 'POST', { email: targetUser.email, password });
    assert.equal(freshLogin.status, 200); assert.equal(freshLogin.body.role, 'STAFF');
    assert.equal((await request('auth/me', 'GET', undefined, freshLogin.cookie)).body.role, 'STAFF');
    const staffDashboard = await request('dashboard', 'GET', undefined, freshLogin.cookie);
    assert.equal(staffDashboard.status, 200); assert.equal(staffDashboard.body.role, 'STAFF'); assert.equal(staffDashboard.body.finance, undefined);

    const raceUser = await db.user.create({ data: { email: `staff-race-${tag}@example.test`, passwordHash: await hashPassword(password) } });
    const simultaneous = await Promise.all([
      request('staff', 'POST', { email: raceUser.email }, cookie),
      request('staff', 'POST', { email: raceUser.email }, otherCookie)
    ]);
    assert.deepEqual(simultaneous.map(result => result.status).sort(), [201, 409]);
    assert.equal(await db.storeUser.count({ where: { userId: raceUser.id, isActive: true } }), 1);
    assert.equal((await request('auth/login', 'POST', { email: raceUser.email, password })).status, 200);

    const invalidMulti = await db.user.create({ data: { email: `staff-multi-${tag}@example.test`, passwordHash: await hashPassword(password) } });
    await db.storeUser.createMany({ data: [{ userId: invalidMulti.id, storeId: store.id, role: 'STAFF' }, { userId: invalidMulti.id, storeId: (await db.user.findUnique({ where: { email: `other-${tag}@example.test` }, include: { ownedStore: true } })).ownedStore.id, role: 'STAFF' }] });
    assert.equal((await request('auth/login', 'POST', { email: invalidMulti.email, password })).status, 401);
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
  await t.test('SCR16 shared tax reference is OWNER-only and preserves neutral Vietnamese article text', async subtest => {
    const articles = taxArticleFixtures(db);
    subtest.after(articles.cleanup);
    const title = `SCR16 tài liệu kiểm thử ${tag}`;
    const content = 'Dòng tiếng Việt thứ nhất.\nDòng thứ hai có ký tự <b>văn bản</b>.\nDòng cuối.';
    const article = await articles.create({ title, content, reviewedOn: null, sourceUrl: null });
    const unsafeArticle = await articles.create({ title: `${title} URL không hợp lệ`, content: 'Nội dung kiểm thử trung tính.', reviewedOn: null, sourceUrl: 'javascript:alert(1)' });
    const datedArticle = await articles.create({ title: `${title} có nguồn`, content: 'Nội dung kiểm thử trung tính.', reviewedOn: new Date('2026-12-01T00:00:00.000Z'), sourceUrl: 'https://example.test/reference' });

    for (const ownerCookie of [cookie, otherCookie]) {
      const list = await request('tax-articles', 'GET', undefined, ownerCookie);
      assert.equal(list.status, 200);
      const summary = list.body.items.find(row => row.id === article.id);
      assert.deepEqual(summary, { id: article.id, title, reviewedOn: null });
      assert.equal(Object.hasOwn(summary, 'content'), false);
      const detail = await request(`tax-articles/${article.id}`, 'GET', undefined, ownerCookie);
      assert.equal(detail.status, 200);
      assert.deepEqual(detail.body, { id: article.id, title, reviewedOn: null, content, sourceUrl: null });
      const unsafe = await request(`tax-articles/${unsafeArticle.id}`, 'GET', undefined, ownerCookie);
      assert.equal(unsafe.body.sourceUrl, 'javascript:alert(1)');
      const withMetadata = await request(`tax-articles/${datedArticle.id}`, 'GET', undefined, ownerCookie);
      assert.equal(withMetadata.body.reviewedOn, '2026-12-01');
      assert.equal(withMetadata.body.sourceUrl, 'https://example.test/reference');
    }
    assert.equal((await request('tax-articles', 'GET')).status, 401);
    assert.equal((await request(`tax-articles/${article.id}`, 'GET')).status, 401);
    assert.equal((await request('tax-articles', 'GET', undefined, staffCookie)).status, 403);
    assert.equal((await request(`tax-articles/${article.id}`, 'GET', undefined, staffCookie)).status, 403);
    assert.equal((await request('tax-articles/2147483647', 'GET', undefined, cookie)).status, 404);
    assert.equal((await request('tax-articles/not-an-id', 'GET', undefined, cookie)).status, 400);
  });
  await t.test('OWNER store settings preserve configured types, null versus zero and legacy values', async () => {
    const originalName = store.name;
    const configured = await request('auth/config');
    assert(configured.body.businessTypes.some(type => type.code === 'TEST_ONLY'));
    const initial = await request('store/settings', 'GET', undefined, cookie);
    assert.equal(initial.status, 200); assert.equal(initial.body.id, store.id); assert.equal(initial.body.name, originalName);
    assert.equal(initial.body.businessType, 'TEST_ONLY'); assert.equal(initial.body.expiryWarningDays, null);
    assert.equal(initial.body.timezone, 'Asia/Ho_Chi_Minh');

    let saved = await request('store/settings', 'PUT', { name: '  Updated ORBIT store  ', businessType: 'TEST_ONLY', expiryWarningDays: null }, cookie);
    assert.equal(saved.status, 200); assert.equal(saved.body.name, 'Updated ORBIT store'); assert.equal(saved.body.expiryWarningDays, null);
    saved = await request('store/settings', 'PUT', { name: 'Updated ORBIT store', businessType: 'TEST_ONLY', expiryWarningDays: 0 }, cookie);
    assert.equal(saved.body.expiryWarningDays, 0); assert.equal((await db.storeSettings.findUnique({ where: { storeId: store.id } })).expiryWarningDays, 0);
    saved = await request('store/settings', 'PUT', { expiryWarningDays: 2147483647 }, cookie);
    assert.equal(saved.status, 200); assert.equal(saved.body.expiryWarningDays, 2147483647);
    await request('store/settings', 'PUT', { expiryWarningDays: null }, cookie);
    assert.equal((await request('store/settings', 'PUT', { name: 'not saved', businessType: 'NOT_APPROVED', expiryWarningDays: 0 }, cookie)).status, 400);
    assert.equal((await request('store/settings', 'PUT', { name: 'x'.repeat(161), businessType: 'TEST_ONLY', expiryWarningDays: 0 }, cookie)).status, 400);
    for (const value of [-1, 1.5, 2147483648]) assert.equal((await request('store/settings', 'PUT', { expiryWarningDays: value }, cookie)).status, 400);
    assert.equal((await request('store/settings', 'PUT', { expiryWarningDays: '0' }, cookie)).status, 400);

    await db.store.update({ where: { id: store.id }, data: { businessType: 'RETIRED_TYPE' } });
    const legacy = await request('store/settings', 'GET', undefined, cookie);
    assert.equal(legacy.body.businessType, 'RETIRED_TYPE');
    saved = await request('store/settings', 'PUT', { name: 'Legacy type preserved', expiryWarningDays: null }, cookie);
    assert.equal(saved.status, 200); assert.equal(saved.body.name, 'Legacy type preserved'); assert.equal(saved.body.businessType, 'RETIRED_TYPE');
    assert.equal((await request('store/settings', 'PUT', { businessType: 'RETIRED_TYPE' }, cookie)).body.businessType, 'RETIRED_TYPE');
    assert.equal((await request('store/settings', 'PUT', { businessType: 'TEST_ONLY' }, cookie)).body.businessType, 'TEST_ONLY');

    const secondStore = (await db.user.findUnique({ where: { email: `other-${tag}@example.test` }, include: { ownedStore: true } })).ownedStore;
    const otherName = secondStore.name;
    const targeted = await request('store/settings', 'PUT', { storeId: store.id, name: 'Attempt from owner B', businessType: secondStore.businessType, expiryWarningDays: null }, otherCookie);
    assert.equal(targeted.status, 200); assert.equal(targeted.body.id, secondStore.id);
    assert.equal((await db.store.findUnique({ where: { id: store.id } })).name, 'Legacy type preserved');
    assert.equal((await db.store.findUnique({ where: { id: secondStore.id } })).name, 'Attempt from owner B');

    await db.storeSettings.delete({ where: { storeId: store.id } });
    const withoutSettings = await request('store/settings', 'GET', undefined, cookie);
    assert.equal(withoutSettings.status, 200); assert.equal(withoutSettings.body.expiryWarningDays, null); assert.equal(withoutSettings.body.timezone, 'Asia/Ho_Chi_Minh');
    saved = await request('store/settings', 'PUT', { name: 'Updated without settings' }, cookie);
    assert.equal(saved.status, 200); assert.equal(saved.body.expiryWarningDays, null);
    assert(await db.storeSettings.findUnique({ where: { storeId: store.id } }));
    assert.equal((await request('auth/me', 'GET', undefined, cookie)).body.store.name, 'Updated without settings');
    assert.equal((await request('dashboard', 'GET', undefined, cookie)).body.store.name, 'Updated without settings');

    const failingDb = new Proxy(db, { get(target, property) {
      if (property === '$transaction') return (fn, options) => db.$transaction(tx => fn(new Proxy(tx, { get(transaction, key) {
        if (key === 'storeSettings') return new Proxy(Reflect.get(transaction, key), { get(delegate, method) {
          if (method === 'update') return () => { throw new Error('Injected settings write failure'); };
          return Reflect.get(delegate, method);
        } });
        return Reflect.get(transaction, key);
      } })), options);
      return Reflect.get(target, property);
    } });
    const failing = await server(failingDb);
    try {
      const failed = await failing.request('store/settings', 'PUT', { name: 'Must roll back', businessType: 'TEST_ONLY', expiryWarningDays: 8 }, cookie);
      assert.equal(failed.status, 500);
    } finally { await failing.close(); }
    assert.equal((await db.store.findUnique({ where: { id: store.id } })).name, 'Updated without settings');
    assert.equal((await db.storeSettings.findUnique({ where: { storeId: store.id } })).expiryWarningDays, null);

    const secondLogin = await request('auth/login', 'POST', { email: owner.email, password: owner.password });
    assert.equal(secondLogin.status, 200);
    await db.storeSettings.delete({ where: { storeId: store.id } });
    const [firstWrite, secondWrite] = await Promise.all([
      request('store/settings', 'PUT', { expiryWarningDays: 7 }, cookie),
      request('store/settings', 'PUT', { expiryWarningDays: 14 }, secondLogin.cookie)
    ]);
    assert.deepEqual([firstWrite.status, secondWrite.status], [200, 200]);
    assert.deepEqual([firstWrite.body.expiryWarningDays, secondWrite.body.expiryWarningDays], [7, 14]);
    const settingsRows = await db.storeSettings.findMany({ where: { storeId: store.id } });
    assert.equal(settingsRows.length, 1);
    assert([7, 14].includes(settingsRows[0].expiryWarningDays));

    assert.equal((await request('store/settings', 'GET', undefined, staffCookie)).status, 403);
    assert.equal((await request('store/settings', 'PUT', { name: 'Staff edit' }, staffCookie)).status, 403);
    assert.notEqual(otherName, 'Attempt from owner B');
  });
  await t.test('OWNER expenses validate exact BIGINT data, paginate period totals and enforce store scope', async () => {
    const from = '2042-06-01', to = '2042-06-30';
    const create = body => request('expenses', 'POST', body, cookie);
    const zero = await create({ category: '  Rent  ', amountVnd: '0', expenseDate: '2042-06-01', note: '  monthly  ' });
    assert.equal(zero.status, 201); assert.equal(zero.body.category, 'Rent'); assert.equal(zero.body.amountVnd, '0'); assert.equal(zero.body.note, 'monthly');
    const precise = await create({ category: 'Utilities', amountVnd: '9007199254740993', expenseDate: '2042-06-02', note: null });
    assert.equal(precise.status, 201); assert.equal(precise.body.amountVnd, '9007199254740993');
    const small = await create({ category: 'Supplies', amountVnd: '0', expenseDate: '2042-06-03' });
    assert.equal(small.status, 201);
    const pageOne = await request(`expenses?from=${from}&to=${to}&page=1&pageSize=1`, 'GET', undefined, cookie);
    const pageTwo = await request(`expenses?from=${from}&to=${to}&page=2&pageSize=1`, 'GET', undefined, cookie);
    for (const page of [pageOne, pageTwo]) { assert.equal(page.status, 200); assert.equal(page.body.total, 3); assert.equal(page.body.items.length, 1); assert.equal(page.body.periodTotalVnd, '9007199254740993'); }

    const moved = await request(`expenses/${precise.body.id}`, 'PUT', { category: ' Utilities adjusted ', amountVnd: '9007199254740993', expenseDate: '2042-07-01', note: 'moved' }, cookie);
    assert.equal(moved.status, 200); assert.equal(moved.body.category, 'Utilities adjusted'); assert.equal(moved.body.expenseDate, '2042-07-01');
    const oldPeriod = await request(`expenses?from=${from}&to=${to}`, 'GET', undefined, cookie);
    const newPeriod = await request('expenses?from=2042-07-01&to=2042-07-01', 'GET', undefined, cookie);
    assert.equal(oldPeriod.body.periodTotalVnd, '0'); assert.equal(oldPeriod.body.total, 2);
    assert.equal(newPeriod.body.periodTotalVnd, '9007199254740993'); assert.equal(newPeriod.body.total, 1);
    const maximum = await create({ category: 'Maximum', amountVnd: '9223372036854775807', expenseDate: '2042-08-01' });
    assert.equal(maximum.status, 201); assert.equal(maximum.body.amountVnd, '9223372036854775807');
    assert.equal((await request('expenses?from=2042-08-01&to=2042-08-01', 'GET', undefined, cookie)).body.periodTotalVnd, '9223372036854775807');
    const one = await create({ category: 'One VND', amountVnd: '1', expenseDate: '2042-08-01' });
    assert.equal(one.status, 201);
    const widePeriod = 'from=2042-08-01&to=2042-08-01';
    for (const [page, amount] of [[1, '1'], [2, '9223372036854775807']]) {
      const result = await request(`expenses?${widePeriod}&pageSize=1&page=${page}`, 'GET', undefined, cookie);
      assert.equal(result.status, 200);
      assert.equal(result.body.total, 2);
      assert.deepEqual(result.body.items.map(item => item.amountVnd), [amount]);
      assert.equal(result.body.periodTotalVnd, '9223372036854775808');
    }
    const wideProfit = await request(`reports/profit?${widePeriod}`, 'GET', undefined, cookie);
    assert.equal(wideProfit.status, 200);
    assert.equal(wideProfit.body.expenses, '9223372036854775808');

    for (const invalid of [
      { category: 'Negative', amountVnd: '-1', expenseDate: '2042-06-01' },
      { category: 'Too large', amountVnd: '9223372036854775808', expenseDate: '2042-06-01' },
      { category: 'Unsafe JSON number', amountVnd: 9007199254740992, expenseDate: '2042-06-01' },
      { category: 'Fraction', amountVnd: '1.5', expenseDate: '2042-06-01' },
      { category: 'Bad day', amountVnd: '1', expenseDate: '2042-02-29' },
      { category: 'Bad format', amountVnd: '1', expenseDate: '2042-6-01' },
      { category: 'x'.repeat(81), amountVnd: '1', expenseDate: '2042-06-01' },
      { category: 'Missing note bound', amountVnd: '1', expenseDate: '2042-06-01', note: 'n'.repeat(256) },
      { category: '   ', amountVnd: '1', expenseDate: '2042-06-01' }
    ]) assert.equal((await create(invalid)).status, 400);
    assert.equal((await request('expenses', 'POST', { category: 'Missing CSRF header', amountVnd: '1', expenseDate: '2042-06-01' }, cookie, { 'X-Orbit-Request': '' })).status, 403);
    assert.equal((await request(`expenses?from=${to}&to=${from}`, 'GET', undefined, cookie)).status, 400);

    assert.equal((await request(`expenses?from=${from}&to=${to}`, 'GET', undefined, staffCookie)).status, 403);
    assert.equal((await request('expenses', 'POST', { category: 'Staff', amountVnd: '1', expenseDate: from }, staffCookie)).status, 403);
    assert.equal((await request(`expenses/${zero.body.id}`, 'PUT', { category: 'Staff', amountVnd: '1', expenseDate: from }, staffCookie)).status, 403);
    assert.equal((await request(`expenses?from=${from}&to=${to}`, 'GET', undefined, otherCookie)).body.total, 0);
    assert.equal((await request(`expenses/${zero.body.id}`, 'PUT', { category: 'Cross-store', amountVnd: '9', expenseDate: from }, otherCookie)).status, 404);
    assert.equal((await db.expense.findUnique({ where: { id: zero.body.id } })).category, 'Rent');
  });
  await t.test('OWNER revenue report validates Ho Chi Minh calendar dates and aggregates the full isolated period', async () => {
    const day = '2041-12-01', start = new Date('2041-11-30T17:00:00.000Z'), end = new Date('2041-12-01T17:00:00.000Z');
    const makeSale = (storeId, status, paidAt, netTotal = 10) => ({ storeId, status, paidAt, netTotal, paymentMethod: 'CASH', createdBy: 'report-test' });
    const secondStore = (await db.user.findUnique({ where: { email: `other-${tag}@example.test` }, include: { ownedStore: true } })).ownedStore;
    await db.sale.createMany({ data: [
      makeSale(store.id, 'PAID', start, 100),
      makeSale(store.id, 'PAID', new Date(start.getTime() - 1), 1000),
      makeSale(store.id, 'PAID', new Date(end.getTime() - 1), 200),
      makeSale(store.id, 'PAID', end, 2000),
      makeSale(store.id, 'VOID', new Date(start.getTime() + 1000), 3000),
      makeSale(null, 'PAID', new Date(start.getTime() + 1000), 4000),
      makeSale(secondStore.id, 'PAID', new Date(start.getTime() + 1000), 5000)
    ] });
    await db.sale.createMany({ data: Array.from({ length: 105 }, (_, i) => makeSale(store.id, 'PAID', new Date(start.getTime() + 60_000 + i), 10)) });

    const report = await request(`reports/revenue?from=${day}&to=${day}`, 'GET', undefined, cookie);
    assert.equal(report.status, 200);
    assert.deepEqual(report.body.period, { from: day, to: day, timezone: 'Asia/Ho_Chi_Minh' });
    assert.equal(report.body.revenue, '1350');
    assert.equal(report.body.paidSales, 107);
    assert.equal((await request(`reports/revenue?from=${day}&to=${day}`, 'GET', undefined, staffCookie)).status, 403);
    const otherStoreReport = await request(`reports/revenue?from=${day}&to=${day}`, 'GET', undefined, otherCookie);
    assert.equal(otherStoreReport.status, 200); assert.equal(otherStoreReport.body.revenue, '5000'); assert.equal(otherStoreReport.body.paidSales, 1);

    const empty = await request('reports/revenue?from=2041-04-06&to=2041-04-06', 'GET', undefined, cookie);
    assert.equal(empty.status, 200); assert.equal(empty.body.revenue, '0'); assert.equal(empty.body.paidSales, 0);
    assert.equal((await request('reports/revenue?from=2041-04-06&to=2041-04-05', 'GET', undefined, cookie)).status, 400);
    assert.equal((await request('reports/revenue?from=2041-02-29&to=2041-02-29', 'GET', undefined, cookie)).status, 400);
    assert.equal((await request('reports/revenue?from=2041-04-05&to=10000-01-01', 'GET', undefined, cookie)).status, 400);
  });
  await t.test('SCR13 profit uses paid sale snapshots, exact decimals, store scope, and matches revenue and expense reports', async () => {
    const { Prisma } = require('../backend/src/config/prisma');
    const day = '2026-12-01', nextDay = '2026-12-02';
    const start = new Date('2026-11-30T17:00:00.000Z');
    const reportProduct = (await request('products', 'POST', { sku: `PNL-${tag}`, name: 'Profit test item', unit: 'piece', sellPrice: 100000 }, cookie)).body;
    const lowCost = await db.stockBatch.create({ data: { productId: reportProduct.id, receivedQty: 2, availableQty: 2, unitCost: 40000, receivedAt: new Date('2026-11-01T00:00:00.000Z') } });
    const highCost = await db.stockBatch.create({ data: { productId: reportProduct.id, receivedQty: 2, availableQty: 2, unitCost: 50000, receivedAt: new Date('2026-11-02T00:00:00.000Z') } });
    const mainSale = (await request('sales', 'POST', { items: [{ productId: reportProduct.id, quantity: 3 }], paymentMethod: 'CASH' }, cookie)).body;
    await db.sale.update({ where: { id: mainSale.id }, data: { paidAt: start } });
    await db.stockBatch.update({ where: { id: lowCost.id }, data: { unitCost: 999999 } });
    assert.deepEqual((await db.saleItemBatch.findMany({ where: { saleItem: { saleId: mainSale.id } }, orderBy: { id: 'asc' } })).map(row => [row.quantity.toString(), row.unitCostSnapshot]), [['2', 40000], ['1', 50000]]);

    const expenseA = await request('expenses', 'POST', { category: 'Rent', amountVnd: '20000', expenseDate: day }, cookie);
    const expenseB = await request('expenses', 'POST', { category: 'Utilities', amountVnd: '30000', expenseDate: day }, cookie);
    assert.equal(expenseA.status, 201); assert.equal(expenseB.status, 201);
    assert.equal((await request(`expenses?from=${day}&to=${day}&pageSize=100`, 'GET', undefined, staffCookie)).status, 403);

    const { ownedStore: secondStore } = await db.user.findUnique({ where: { email: `other-${tag}@example.test` }, include: { ownedStore: true } });
    await db.expense.create({ data: { storeId: secondStore.id, category: 'Other store', amountVnd: 900000n, expenseDate: new Date(`${day}T00:00:00.000Z`) } });
    const makeUncountedSale = (storeId, status, paidAt, netTotal, productId, batchId, quantity, unitCostSnapshot) => db.sale.create({ data: {
      storeId, status, paymentMethod: 'CASH', netTotal, createdBy: 'profit-test', paidAt,
      items: { create: { productId, quantity: new Prisma.Decimal(quantity), sellPriceSnapshot: 0,
        batches: { create: { batchId, quantity: new Prisma.Decimal(quantity), unitCostSnapshot } } } }
    } });
    await makeUncountedSale(store.id, 'VOID', start, 800000, reportProduct.id, highCost.id, '0.125', 50000);
    const foreignBatch = await db.stockBatch.create({ data: { productId: foreignProduct.id, receivedQty: 1, availableQty: 1, unitCost: 70000 } });
    await makeUncountedSale(secondStore.id, 'PAID', start, 700000, foreignProduct.id, foreignBatch.id, '1', 70000);
    await makeUncountedSale(null, 'PAID', start, 600000, reportProduct.id, highCost.id, '1', 50000);

    const [revenue, expenses, profit] = await Promise.all([
      request(`reports/revenue?from=${day}&to=${day}`, 'GET', undefined, cookie),
      request(`expenses?from=${day}&to=${day}&pageSize=100`, 'GET', undefined, cookie),
      request(`reports/profit?from=${day}&to=${day}`, 'GET', undefined, cookie)
    ]);
    assert.equal(profit.status, 200);
    assert.deepEqual(profit.body.period, { from: day, to: day, timezone: 'Asia/Ho_Chi_Minh' });
    assert.equal(profit.body.revenue, '300000');
    assert.equal(profit.body.cogs, '130000.000');
    assert.equal(profit.body.expenses, '50000');
    assert.equal(profit.body.estimatedProfit, '120000.000');
    assert.equal(profit.body.empty, false);
    assert.equal(revenue.body.revenue, profit.body.revenue);
    assert.equal(expenses.body.periodTotalVnd, profit.body.expenses);
    assert.equal((await request(`reports/profit?from=${day}&to=${day}`, 'GET', undefined, staffCookie)).status, 403);
    const otherStoreProfit = await request(`reports/profit?from=${day}&to=${day}`, 'GET', undefined, otherCookie);
    assert.equal(otherStoreProfit.status, 200);
    assert.deepEqual([otherStoreProfit.body.revenue, otherStoreProfit.body.cogs, otherStoreProfit.body.expenses, otherStoreProfit.body.estimatedProfit],
      ['700000', '70000.000', '900000', '-270000.000']);

    const editedExpense = await request(`expenses/${expenseA.body.id}`, 'PUT', { category: 'Rent adjusted', amountVnd: '25000', expenseDate: day }, cookie);
    assert.equal(editedExpense.status, 200);
    const [afterEditExpenses, afterEditProfit] = await Promise.all([
      request(`expenses?from=${day}&to=${day}&pageSize=100`, 'GET', undefined, cookie),
      request(`reports/profit?from=${day}&to=${day}`, 'GET', undefined, cookie)
    ]);
    assert.equal(afterEditExpenses.body.periodTotalVnd, '55000');
    assert.deepEqual([afterEditProfit.body.revenue, afterEditProfit.body.cogs, afterEditProfit.body.expenses, afterEditProfit.body.estimatedProfit], ['300000', '130000.000', '55000', '115000.000']);

    const fractionalSale = await makeUncountedSale(store.id, 'PAID', new Date('2026-12-01T17:00:00.000Z'), 0, reportProduct.id, highCost.id, '0.125', 40001);
    const fractional = await request(`reports/profit?from=${nextDay}&to=${nextDay}`, 'GET', undefined, cookie);
    assert.equal(fractional.status, 200);
    assert.equal(fractional.body.revenue, '0');
    assert.equal(fractional.body.cogs, '5000.125');
    assert.equal(fractional.body.expenses, '0');
    assert.equal(fractional.body.estimatedProfit, '-5000.125');
    assert(fractionalSale.id);

    const empty = await request('reports/profit?from=2042-06-09&to=2042-06-09', 'GET', undefined, cookie);
    assert.equal(empty.status, 200);
    assert.deepEqual([empty.body.revenue, empty.body.cogs, empty.body.expenses, empty.body.estimatedProfit], ['0', '0.000', '0', '0.000']);
    assert.equal(empty.body.empty, true);
  });
  await t.test('Item 3 APIs reject guest and STAFF access for financial, settings, staff and reference resources', async () => {
    const period = '2026-12-01';
    const reads = [
      `reports/revenue?from=${period}&to=${period}`, `reports/profit?from=${period}&to=${period}`,
      `expenses?from=${period}&to=${period}`, 'store/settings', 'staff', 'tax-articles'
    ];
    for (const path of reads) {
      assert.equal((await request(path, 'GET')).status, 401, `guest GET ${path}`);
      assert.equal((await request(path, 'GET', undefined, staffCookie)).status, 403, `STAFF GET ${path}`);
    }
    const writes = [
      ['expenses', 'POST', { category: 'blocked', amountVnd: '1', expenseDate: period }],
      ['expenses/1', 'PUT', { category: 'blocked', amountVnd: '1', expenseDate: period }],
      ['store/settings', 'PUT', { name: 'blocked' }], ['staff', 'POST', { email: owner.email }],
      ['staff/1', 'PATCH', { isActive: false }]
    ];
    for (const [path, method, body] of writes) {
      assert.equal((await request(path, method, body)).status, 401, `guest ${method} ${path}`);
      assert.equal((await request(path, method, body, staffCookie)).status, 403, `STAFF ${method} ${path}`);
    }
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
