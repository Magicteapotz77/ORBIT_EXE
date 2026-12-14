const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { chromium, expect } = require('@playwright/test');
const { server, testDb } = require('./helpers');
const path = require('node:path');
const evidence = process.env.ORBIT_QA_EVIDENCE_DIR || 'test-results/orbit-qa-replay';

test('ORBIT supplemental acceptance cases', async t => {
  const connection = new URL(process.env.TEST_DATABASE_URL || 'mysql://invalid');
  assert.equal(connection.hostname, '127.0.0.1');
  assert(['33317/orbit_full_qa_test', '33418/orbit_migration_test'].includes(`${connection.port}${connection.pathname}`));
  assert.equal(connection.username, 'root');
  assert.equal(connection.password, '');
  const db = testDb();
  const app = await server(db);
  const { request } = app;
  const password = randomUUID();
  const tag = randomUUID().slice(0, 8);
  const credentials = { email: `qa-${tag}@example.test`, password, storeName: `QA ${tag}`, businessType: 'TEST_ONLY' };
  t.after(async () => { await app.close(); await db.$disconnect(); });

  for (const table of ['User', 'Store', 'StoreUser', 'StoreSettings']) {
    await t.test(`RB-${table} real MySQL failure rolls back registration`, async result => {
      const name = `qa_fail_${table.toLowerCase()}_${tag}`;
      const snapshot = async () => Promise.all([db.user.count(), db.store.count(), db.storeUser.count(), db.storeSettings.count()]);
      const before = await snapshot();
      // Identifiers come from the fixed list above. The schema is dedicated to this run.
      const mysql = sql => execFileSync(process.env.ORBIT_QA_MYSQL_EXE || 'mysql', [
        '--no-defaults', '-h', connection.hostname, '-P', connection.port, '-u', connection.username,
        connection.pathname.slice(1), '-e', sql
      ], { stdio: 'pipe' });
      mysql(`CREATE TRIGGER ${name} BEFORE INSERT ON ${table} FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'QA registration fault'`);
      try {
        const response = await request('auth/register', 'POST', { ...credentials, email: `rb-${table.toLowerCase()}-${tag}@example.test` });
        const after = await snapshot();
        result.diagnostic(JSON.stringify({ status: response.status, before, after }));
        assert.equal(response.status, 500);
        assert.deepEqual(after, before);
      } finally {
        mysql(`DROP TRIGGER ${name}`);
      }
    });
  }
  if (process.env.ORBIT_QA_ROLLBACK_ONLY === '1') return;

  assert.equal((await request('auth/register', 'POST', credentials)).status, 201);
  const { status, cookie, body: identity } = await request('auth/login', 'POST', credentials);
  assert.equal(status, 200);
  const storeId = identity.store.id;
  const period = date => `from=${date}&to=${date}`;
  const get = path => request(path, 'GET', undefined, cookie);
  const expense = (day, amountVnd, category = 'QA operating cost') =>
    request('expenses', 'POST', { category, amountVnd, expenseDate: day }, cookie);
  const sale = (paidAt, netTotal) => ({
    paidAt: new Date(paidAt), netTotal, storeId, createdBy: 'qa', paymentMethod: 'CASH'
  });

  await t.test('FIN-01 N01 MySQL, API pages and Chrome display exact amount', async result => {
    const day = '2044-06-12';
    for (const amount of ['9223372036854775807', '1']) {
      assert.equal((await expense(day, amount)).status, 201);
    }
    const [sql] = await db.$queryRaw`SELECT CAST(SUM(amountVnd) AS CHAR) AS total FROM Expense WHERE storeId = ${storeId} AND expenseDate = ${day}`;
    assert.equal(sql.total, '9223372036854775808');
    const pages = [];
    for (const page of [1, 2]) {
      const response = await get(`expenses?${period(day)}&pageSize=1&page=${page}`);
      pages.push({ status: response.status, total: response.body.periodTotalVnd, item: response.body.items?.[0]?.amountVnd });
    }
    assert.deepEqual(pages, [
      { status: 200, total: sql.total, item: '1' },
      { status: 200, total: sql.total, item: '9223372036854775807' }
    ]);
    const profit = await get(`reports/profit?${period(day)}`);
    assert.equal(profit.status, 200);
    assert.equal(profit.body.expenses, sql.total);
    assert.equal(profit.body.estimatedProfit, `-${sql.total}.000`);
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    try {
      const context = await browser.newContext({ locale: 'vi-VN' });
      const login = await context.request.post(`${app.base}/api/auth/login`, {
        headers: { 'X-Orbit-Request': '1' }, data: credentials
      });
      assert.equal(login.status(), 200);
      const page = await context.newPage();
      const formats = [];
      for (const [screen, prefix, signed] of [['SCR12', 'expense', false], ['SCR13', 'profit', true]]) {
        await page.goto(`${app.base}/#${screen}`);
        await page.locator(`[data-screen="${screen}"][data-load-state="ready"]`).waitFor();
        await page.locator(`#${prefix}-to`).fill(day);
        await page.locator(`#${prefix}-from`).fill(day);
        const amount = `${signed ? '-' : ''}9.223.372.036.854.775.808 VNĐ`;
        await expect(page.getByText(amount, { exact: true }).first()).toBeVisible();
        formats.push(amount);
        await page.screenshot({ path: path.join(evidence, `N01-${screen}.png`) });
      }
      result.diagnostic(JSON.stringify({ sql: sql.total, pages, profit: profit.body, formats }));
    } finally {
      await browser.close();
    }
  });

  const product = await request('products', 'POST', { sku: `QA-${tag}`, name: 'QA High Value', unit: 'piece', sellPrice: 1_100_000_000 }, cookie);
  assert.equal(product.status, 200);
  const productId = product.body.id;
  const batch = await request('batches', 'POST', { productId, quantity: 5, unitCost: 10000 }, cookie);
  assert.equal(batch.status, 200);

  await t.test('FIN-02 checkout stores a PAID sale above signed INT', async result => {
    const before = await db.sale.count({ where: { storeId } });
    const checkout = await request('sales', 'POST', { items: [{ productId, quantity: 2 }], paymentMethod: 'CASH' }, cookie);
    const after = await db.sale.count({ where: { storeId } });
    const stock = await db.stockBatch.findFirst({ where: { productId }, select: { availableQty: true } });
    result.diagnostic(JSON.stringify({ expectedTotal: 2200000000, status: checkout.status, before, after, stock: stock.availableQty.toString() }));
    assert.equal(checkout.status, 200);
    assert.equal(String(checkout.body.netTotal), '2200000000');
  });

  await t.test('FIN-03 normal, negative, zero, expenses only, and allocation join SQL oracle', async result => {
    const { id: batchId } = await db.stockBatch.findFirst({ where: { productId } });
    const second = await db.stockBatch.create({ data: { productId, unitCost: 15000, availableQty: 0, receivedQty: 3 } });
    const lines = allocations => ({ productId, quantity: allocations.reduce((total, row) => total + row.quantity, 0),
      sellPriceSnapshot: 100000, batches: { create: allocations } });
    const allocation = (quantity, unitCostSnapshot, id = batchId) => ({ batchId: id, quantity, unitCostSnapshot });
    const cases = [
      { day: '2045-01-01', sales: [[1000000, [[allocation(1, 600000)]]]], expenses: ['100000'], expected: ['1000000', '600000', '100000', '300000'] },
      { day: '2045-01-02', sales: [[500000, [[allocation(1, 400000)]]]], expenses: ['200000'], expected: ['500000', '400000', '200000', '-100000'] },
      { day: '2045-01-03', sales: [], expenses: [], expected: ['0', '0', '0', '0'] },
      { day: '2045-01-04', sales: [], expenses: ['150000'], expected: ['0', '0', '150000', '-150000'] },
      { day: '2045-01-05', sales: [[90000, [[allocation(2, 10000), allocation(3, 15000, second.id)]]]], expenses: [], expected: ['90000', '65000', '0', '25000'] },
      { day: '2045-01-06', sales: [[90000, [[allocation(2, 10000), allocation(3, 15000, second.id)], [allocation(2, 10000)]]], [50000, [[allocation(1, 10000)]]]], expenses: ['1000', '2000'], expected: ['140000', '95000', '3000', '42000'] }
    ];
    for (const { day, sales, expenses, expected } of cases) {
      for (const [value, items] of sales) {
        await db.sale.create({ data: { ...sale(`${day}T03:00:00Z`, value), items: { create: items.map(lines) } } });
      }
      for (const amount of expenses) assert.equal((await expense(day, amount)).status, 201);
      const [row] = await db.$queryRaw`
        WITH selected AS (
          SELECT id,netTotal FROM Sale WHERE storeId=${storeId} AND status='PAID'
          AND DATE(DATE_ADD(paidAt, INTERVAL 7 HOUR))=${day}
        )
        SELECT (SELECT COALESCE(SUM(netTotal), 0) FROM selected) AS revenue,
          (SELECT COALESCE(SUM(b.quantity*b.unitCostSnapshot), 0) FROM SaleItemBatch b WHERE b.saleItemId IN
            (SELECT id FROM SaleItem WHERE saleId IN (SELECT id FROM selected))) AS cogs,
          (SELECT COALESCE(SUM(amountVnd), 0) FROM Expense WHERE storeId=${storeId} AND expenseDate=${day}) AS expenses`;
      const sql = [row.revenue, row.cogs, row.expenses].map(String);
      const profit = (BigInt(sql[0]) - BigInt(sql[1]) - BigInt(sql[2])).toString();
      const [report, revenue, costs] = await Promise.all([
        get(`reports/profit?${period(day)}`), get(`reports/revenue?${period(day)}`), get(`expenses?${period(day)}`)
      ]);
      const actual = [report.body.revenue, report.body.cogs, report.body.expenses, report.body.estimatedProfit];
      result.diagnostic(JSON.stringify({ day, sql, profit, actual }));
      assert.deepEqual([...sql, profit], expected);
      assert.deepEqual([report.status, revenue.status, costs.status], [200, 200, 200]);
      assert.deepEqual(actual, [expected[0], `${expected[1]}.000`, expected[2], `${expected[3]}.000`]);
      assert.equal(report.body.revenue, revenue.body.revenue);
      assert.equal(report.body.expenses, costs.body.periodTotalVnd);
    }
  });

  await t.test('FIN-04 income totals by week and month with 10,000 sales', async result => {
    const data = Array.from({ length: 10000 }, (_, i) => sale(i < 9000 ? '2045-02-02T03:00:00Z' : '2045-02-20T03:00:00Z', 101));
    for (let i = 0; i < data.length; i += 500) await db.sale.createMany({ data: data.slice(i, i + 500) });
    for (const [to, count] of [['2045-02-07', 9000], ['2045-02-28', 10000]]) {
      const durationsMs = [];
      let response;
      for (let i = 0; i < 5; i++) {
        const start = performance.now();
        response = await get(`reports/revenue?from=2045-02-01&to=${to}`);
        durationsMs.push(Number((performance.now() - start).toFixed(2)));
        assert.equal(response.status, 200);
        assert.equal(response.body.revenue, String(count * 101));
        assert.equal(response.body.paidSales, count);
      }
      result.diagnostic(JSON.stringify({ from: '2045-02-01', to, body: response.body, durationsMs }));
    }
  });

  await t.test('FIN-05 lost expense response and explicit browser retry post once', async result => {
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    const day = '2046-03-06';
    const category = 'QA retry after response loss';
    try {
      const context = await browser.newContext();
      assert.equal((await context.request.post(`${app.base}/api/auth/login`, {
        headers: { 'X-Orbit-Request': '1' }, data: credentials
      })).status(), 200);
      const page = await context.newPage();
      await page.goto(`${app.base}/#SCR12`);
      await page.locator('[data-screen="SCR12"][data-load-state="ready"]').waitFor();
      const form = page.locator('#expense-form');
      const submit = form.locator('button[type=submit]');
      await page.locator('#expense-category').fill(category);
      await page.locator('#expense-amount').fill('100');
      await page.locator('#expense-date').fill(day);
      let firstStatus;
      await page.route('**/api/expenses', async route => {
        const committed = await route.fetch();
        firstStatus = committed.status();
        await route.abort();
      }, { times: 1 });
      await submit.click();
      await expect(page.getByText('Chưa lưu được khoản chi', { exact: true })).toBeVisible();
      const where = { storeId, category, expenseDate: new Date(`${day}T00:00:00Z`) };
      const afterFirst = await db.expense.count({ where });
      await page.screenshot({ path: path.join(evidence, 'expense-response-lost.png') });
      const retry = page.waitForResponse(response => response.url().endsWith('/api/expenses') && response.request().method() === 'POST');
      await submit.click();
      const retryStatus = (await retry).status();
      const afterRetry = await db.expense.count({ where });
      const totals = await get(`expenses?${period(day)}`);
      result.diagnostic(JSON.stringify({ firstStatus, retryStatus, afterFirst, afterRetry, periodTotalVnd: totals.body.periodTotalVnd }));
      assert.equal(firstStatus, 201);
      assert.equal(afterFirst, 1);
      assert.equal(afterRetry, 1);
    } finally {
      await browser.close();
    }
  });
});
