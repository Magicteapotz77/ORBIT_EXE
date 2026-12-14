const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { chromium, expect } = require('@playwright/test');
const { server, testDb, taxArticleFixtures } = require('./helpers');

test('ORBIT focused validation and consistent reporting', async t => {
  const db = testDb();
  const types = [{ code: 'TEST_ONLY', label: 'QA one' }, { code: 'TEST_SECOND', label: 'QA two' }];
  const app = await server(db, { types });
  t.after(async () => { await app.close(); await db.$disconnect(); });
  const tag = randomUUID().slice(0, 8);
  const payload = { email: `qa-edge-${tag}@example.test`, password: randomUUID(), storeName: 'QA Edge', businessType: 'TEST_ONLY' };
  const { request } = app;
  assert.equal((await request('auth/register', 'POST', payload)).status, 201);
  const { cookie, body } = await request('auth/login', 'POST', payload);
  const storeId = body.store.id;
  const day = '2047-04-05';
  const period = `from=${day}&to=${day}`;

  await t.test('EDGE-01 registration rejects required fields and storage limits', async result => {
    const inputs = [
      ['email empty', { email: '' }],
      ['email malformed', { email: 'no-domain' }],
      ['email over 190', { email: `${'x'.repeat(185)}@example.test` }],
      ['password empty', { password: '' }],
      ['password whitespace', { password: '   ' }],
      ['password over 1024 bytes', { password: 'đ'.repeat(513) }],
      ['store empty', { storeName: '' }],
      ['store whitespace', { storeName: '   ' }],
      ['store over 160', { storeName: 'x'.repeat(161) }],
      ['business type empty', { businessType: '' }],
      ['business type omitted', { businessType: undefined }]
    ];
    const before = await db.store.count();
    const outcomes = {};
    for (const [label, data] of inputs) {
      const response = await request('auth/register', 'POST', { ...payload, email: `invalid-${tag}@example.test`, ...data });
      outcomes[label] = response.status;
      assert.equal(response.status, 400, label);
    }
    assert.equal(await db.store.count(), before);
    result.diagnostic(JSON.stringify(outcomes));
  });

  await t.test('EDGE-02 missing login inputs and invalid session return 401', async result => {
    const outcomes = [];
    for (const data of [{ email: '', password: payload.password }, { email: payload.email, password: '' }, {}]) {
      outcomes.push((await request('auth/login', 'POST', data)).status);
    }
    outcomes.push((await request('auth/me', 'GET', undefined, 'orbit_session=invalid')).status);
    assert.deepEqual(outcomes, [401, 401, 401, 401]);
    result.diagnostic(JSON.stringify(outcomes));
  });

  await t.test('EDGE-03 expense required fields and nonnumeric value', async result => {
    const valid = { category: 'Edge expense', amountVnd: '15', expenseDate: day };
    const outcomes = [];
    for (const data of [{ category: '' }, { amountVnd: undefined }, { amountVnd: 'abc' }, { expenseDate: '' }, { expenseDate: undefined }]) {
      outcomes.push((await request('expenses', 'POST', { ...valid, ...data }, cookie)).status);
    }
    assert.deepEqual(outcomes, [400, 400, 400, 400, 400]);
    assert.equal(await db.expense.count({ where: { storeId } }), 0);
    result.diagnostic(JSON.stringify(outcomes));
  });

  await t.test('EDGE-04 configured business type changes and empty store name rejects', async result => {
    const empty = await request('store/settings', 'PUT', { name: '' }, cookie);
    const changed = await request('store/settings', 'PUT', { businessType: 'TEST_SECOND' }, cookie);
    assert.equal(empty.status, 400);
    assert.equal(changed.status, 200);
    assert.equal((await db.store.findUnique({ where: { id: storeId } })).businessType, 'TEST_SECOND');
    result.diagnostic(JSON.stringify({ empty: empty.status, change: changed.status, type: changed.body.businessType, timezone: changed.body.timezone }));
  });

  await t.test('EDGE-05 repeatable-read profit under concurrent expense and sale commit', async result => {
    const saved = await request('expenses', 'POST', { category: 'Snapshot', amountVnd: '100', expenseDate: day }, cookie);
    assert.equal(saved.status, 201);
    const sale = netTotal => ({
      storeId, netTotal, paidAt: new Date(`${day}T04:00:00Z`), paymentMethod: 'CASH', createdBy: 'qa'
    });
    await db.sale.create({ data: sale(1000) });
    let writerCommitted = false;
    const instrumented = new Proxy(db, { get(target, property) {
      if (property !== '$transaction') return Reflect.get(target, property);
      return (callback, options) => db.$transaction(tx => callback(new Proxy(tx, { get(transaction, name) {
        if (name !== '$queryRaw') return Reflect.get(transaction, name);
        return async (strings, ...values) => {
          const rows = await tx.$queryRaw(strings, ...values);
          if (strings.join('').includes('SUM(CAST(s.netTotal') && !writerCommitted) {
            await db.$transaction([
              db.sale.create({ data: sale(2000) }),
              db.expense.update({ where: { id: saved.body.id }, data: { amountVnd: 500n } })
            ]);
            writerCommitted = true;
          }
          return rows;
        };
      } })), options);
    } });
    const read = await server(instrumented, { types });
    try {
      const prior = await read.request(`reports/profit?${period}`, 'GET', undefined, cookie);
      const next = await request(`reports/profit?${period}`, 'GET', undefined, cookie);
      assert(writerCommitted);
      assert.deepEqual([prior.status, next.status], [200, 200]);
      const totals = response => [response.body.revenue, response.body.expenses, response.body.estimatedProfit];
      assert.deepEqual(totals(prior), ['1000', '100', '900.000']);
      assert.deepEqual(totals(next), ['3000', '500', '2500.000']);
      result.diagnostic(JSON.stringify({ inFlight: totals(prior), next: totals(next), writerCommitted }));
    } finally {
      await read.close();
    }
  });

  await t.test('EDGE-06 real empty tax table and long article in Chrome', async result => {
    const articles = taxArticleFixtures(db);
    result.after(articles.cleanup);
    const before = await request('tax-articles', 'GET', undefined, cookie);
    assert.equal(before.status, 200);
    // Use an empty, freshly migrated test schema. Shared articles from other runs are retained.
    assert.equal(await db.taxArticle.count(), 0);
    assert.deepEqual(before.body.items, []);
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    try {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await context.addCookies([{ name: 'orbit_session', value: cookie.slice('orbit_session='.length), url: app.base }]);
      const page = await context.newPage();
      await page.goto(`${app.base}/#SCR16`);
      await page.locator('[data-screen="SCR16"][data-load-state="ready"]').waitFor();
      await expect(page.getByText('Chưa có bài viết', { exact: false }).first()).toBeVisible();
      const title = `QA long article ${tag}`;
      const content = 'Nội dung đối chiếu dài cho kiểm thử Chrome.\n'.repeat(500).trim();
      await articles.create({ title, content });
      await page.reload();
      await page.getByText(title, { exact: true }).click();
      const text = await page.locator('.tax-article-content').textContent();
      assert.equal(text, content);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: 'test-results/tax-long-mobile.png' });
      result.diagnostic(JSON.stringify({ emptyCount: before.body.items.length, contentLength: text.length, viewport: 390 }));
    } finally {
      await browser.close();
    }
  });

  await t.test('EDGE-07 unknown non-domain registration and expense fields do not persist', async result => {
    const email = `qa-extra-${tag}@example.test`;
    const register = await request('auth/register', 'POST', { ...payload, email, qaComment: 'extra registration field' });
    const created = await request('expenses', 'POST', {
      category: 'QA contract', amountVnd: '30', expenseDate: day, qaComment: 'extra expense field'
    }, cookie);
    assert.equal(register.status, 201);
    assert.equal(created.status, 201);
    const user = await db.user.findUniqueOrThrow({ where: { email }, include: { ownedStore: true } });
    const row = await db.expense.findUniqueOrThrow({ where: { id: created.body.id } });
    assert(!Object.hasOwn(user, 'qaComment'));
    assert(!Object.hasOwn(user.ownedStore, 'qaComment'));
    assert(!Object.hasOwn(created.body, 'qaComment'));
    assert(!Object.hasOwn(row, 'qaComment'));
    assert.equal(row.storeId, storeId);
    result.diagnostic(JSON.stringify({ register: register.status, expense: created.status, extraPersisted: false }));
  });

  await t.test('EDGE-08 a changed session identifier is invalid while the original remains valid', async result => {
    const replacement = cookie.endsWith('0') ? '1' : '0';
    const changed = `${cookie.slice(0, -1)}${replacement}`;
    const bad = await request('auth/me', 'GET', undefined, changed);
    const original = await request('auth/me', 'GET', undefined, cookie);
    assert.deepEqual([bad.status, original.status], [401, 200]);
    result.diagnostic(JSON.stringify({ changed: bad.status, original: original.status }));
  });
});
