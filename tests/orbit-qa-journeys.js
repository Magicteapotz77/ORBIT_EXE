const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { chromium, expect } = require('@playwright/test');
const { server, testDb } = require('./helpers');
const { hashPassword } = require('../backend/src/middlewares/auth');
const path = require('node:path');

test('ORBIT acceptance journeys and database checks', async t => {
  const db = testDb();
  const app = await server(db);
  let browser;
  t.after(async () => { await browser?.close(); await app.close(); await db.$disconnect(); });
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const ownerContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ownerContext.newPage();
  const pageErrors = [];
  const networkStatus = new Map();
  page.on('pageerror', error => pageErrors.push(error.name));
  page.on('response', response => {
    const key = new URL(response.url()).pathname;
    if (!key.startsWith('/api/')) return;
    const item = `${response.request().method()} ${key} ${response.status()}`;
    networkStatus.set(item, (networkStatus.get(item) || 0) + 1);
  });
  t.after(() => t.diagnostic(JSON.stringify({ network: Object.fromEntries(networkStatus), pageErrors })));
  const tag = randomUUID().slice(0, 8);
  const password = randomUUID();
  const email = `journey-${tag}@example.test`;
  const emailB = `journey-b-${tag}@example.test`;
  const staffEmail = `journey-staff-${tag}@example.test`;
  const storeName = `QA Onboarding ${tag}`;
  const renamed = `QA Configuration ${tag}`;
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());
  const period = `from=${today}&to=${today}`;
  const headers = { 'X-Orbit-Request': '1' };
  const get = (context, endpoint) => context.request.get(`${app.base}/api/${endpoint}`);
  const put = (context, endpoint, data) => context.request.put(`${app.base}/api/${endpoint}`, { data, headers });
  const screenshot = (screen, id) => screen.screenshot({
    path: path.join(process.env.ORBIT_QA_EVIDENCE_DIR || 'test-results/orbit-qa-replay', `${id}.png`)
  });
  async function open(screen, id) {
    await screen.goto(`${app.base}/#${id}`);
    await screen.locator(`[data-screen="${id}"][data-load-state="ready"]`).waitFor({ timeout: 10000 });
  }
  async function login(screen, account) {
    await screen.goto(`${app.base}/#login`);
    await screen.locator('#email').fill(account);
    await screen.locator('#password').fill(password);
    await screen.locator('#submit').click();
    await screen.locator('#dashboard-data .tiles').waitFor({ timeout: 10000 });
  }
  async function logout(screen) {
    await screen.locator('#logout').click();
    await screen.waitForURL('**/#login');
  }
  let storeId;
  let productId;
  let expenseId;

  await t.test('J01 register, configure, logout, and sign back in on Chrome', async result => {
    await page.goto(`${app.base}/#register`);
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.locator('#confirmPassword').fill(password);
    await page.locator('#storeName').fill(storeName);
    await page.locator('[data-business-type="TEST_ONLY"]').click();
    const registerRequests = [];
    page.on('request', function countRegistration(request) {
      if (request.url().endsWith('/api/auth/register')) registerRequests.push(request.method());
    });
    await page.locator('#submit').dblclick();
    await page.waitForURL('**/#login');
    assert.deepEqual(registerRequests, ['POST']);
    await login(page, email);
    const auth = await (await get(ownerContext, 'auth/me')).json();
    storeId = auth.store.id;
    const owner = await db.user.findUnique({
      where: { email }, include: { ownedStore: { include: { settings: true, memberships: true } } }
    });
    assert(owner.passwordHash.startsWith('scrypt$'));
    assert.notEqual(owner.passwordHash, password);
    assert.equal(owner.ownedStore.memberships.length, 1);
    assert.equal(owner.ownedStore.memberships[0].isActive, true);
    assert.equal(owner.ownedStore.memberships[0].role, 'OWNER');
    assert.equal(owner.ownedStore.settings.timezone, 'Asia/Ho_Chi_Minh');
    await open(page, 'SCR14');
    await page.locator('#storeName').fill(renamed);
    await page.locator('#expiryWarningDays').fill('7');
    await page.locator('#save-settings').click();
    await expect(page.locator('.store-heading strong')).toHaveText(renamed);
    await logout(page);
    assert.equal((await get(ownerContext, 'auth/me')).status(), 401);
    await login(page, email);
    await open(page, 'SCR14');
    await expect(page.locator('#storeName')).toHaveValue(renamed);
    await expect(page.locator('#expiryWarningDays')).toHaveValue('7');
    const settings = await db.storeSettings.findUnique({ where: { storeId }, include: { store: true } });
    assert.equal(settings.store.name, renamed);
    assert.equal(settings.expiryWarningDays, 7);
    await screenshot(page, 'J01-settings-relogin');
    result.diagnostic(JSON.stringify({ registerRequests, role: auth.role, active: true, hashVerified: true, warningDays: 7, timezone: settings.timezone }));
  });

  await t.test('J02 attach, deactivate live STAFF, reactivate and sign in', async result => {
    await db.user.create({ data: { email: staffEmail, passwordHash: await hashPassword(password) } });
    await open(page, 'SCR15');
    await page.locator('#add-staff').click();
    await page.locator('#staff-email').fill(staffEmail);
    await page.locator('#staff-form [type=submit]').click();
    const row = page.locator('.data-table tbody tr').filter({ hasText: staffEmail });
    await expect(row.getByText('Hoạt động', { exact: true })).toBeVisible();
    const staff = await browser.newContext();
    const staffPage = await staff.newPage();
    await login(staffPage, staffEmail);
    assert.equal((await get(staff, 'dashboard')).status(), 200);
    assert.equal((await get(staff, `expenses?${period}`)).status(), 403);
    await row.locator('[data-staff-id]').click();
    await expect(row.getByText('Đã tắt', { exact: true })).toBeVisible();
    const revoked = await get(staff, 'dashboard');
    const inactive = await staff.request.post(`${app.base}/api/auth/login`, { headers, data: { email: staffEmail, password } });
    assert.equal(revoked.status(), 401);
    assert.equal(inactive.status(), 401);
    await row.locator('[data-staff-id]').click();
    await expect(row.getByText('Hoạt động', { exact: true })).toBeVisible();
    const staffStatus = await db.storeUser.findFirst({ where: { storeId, user: { email: staffEmail } } });
    assert.equal(staffStatus.isActive, true);
    await login(staffPage, staffEmail);
    await expect(staffPage.locator('#sidebar a[href="#SCR13"]')).toHaveCount(0);
    await staffPage.goto(`${app.base}/#SCR13`);
    await expect(staffPage.locator('[data-screen="SCR13"]')).toHaveCount(0);
    await logout(staffPage);
    assert.equal((await get(staff, 'dashboard')).status(), 401);
    result.diagnostic(JSON.stringify({ liveSessionAfterDeactivate: revoked.status(), inactiveLogin: inactive.status(), activeAfterReactivate: staffStatus.isActive }));
  });

  await t.test('J03 product, receipt, PAID checkout, revenue, expense and edited profit', async result => {
    await open(page, 'SCR06');
    await page.locator('#add-product').click();
    await page.locator('dialog #sku').fill(`QA-J-${tag}`);
    await page.locator('dialog #name').fill('QA finance item');
    await page.locator('dialog #unit').fill('Gói');
    await page.locator('dialog #sellPrice').fill('25000');
    await page.locator('dialog button[type=submit]').click();
    await page.locator('dialog').waitFor({ state: 'detached' });
    const product = await db.product.findFirst({ where: { storeId, sku: `QA-J-${tag}` } });
    productId = product.id;
    await open(page, 'SCR07');
    await page.locator('#productId').selectOption(String(productId));
    await page.locator('#quantity').fill('5');
    await page.locator('#unitCost').fill('10000');
    await page.locator('#receive-form button[type=submit]').click();
    await page.locator('#screen-feedback.success').waitFor();
    await open(page, 'SCR04');
    await page.locator(`[data-add="${productId}"]`).click();
    await page.locator('#customer-cash').fill('50000');
    await page.locator('#pay').click();
    await page.locator('#confirm-payment').click();
    await page.getByText('Thanh toán hoàn tất', { exact: true }).waitFor();
    const sale = await db.sale.findFirst({ where: { storeId }, include: { items: { include: { batches: true } } } });
    assert.equal(sale.status, 'PAID');
    assert.equal(sale.netTotal, 25000);
    assert.equal(sale.items[0].batches[0].unitCostSnapshot, 10000);
    await open(page, 'SCR11');
    await expect(page.getByText('25.000 VNĐ', { exact: true }).first()).toBeVisible();
    await open(page, 'SCR12');
    const category = 'QA Journey rent';
    await page.locator('#expense-category').fill(category);
    await page.locator('#expense-amount').fill('3000');
    await page.locator('#expense-form button[type=submit]').click();
    await expect(page.locator('tbody').getByText(category)).toBeVisible();
    expenseId = (await db.expense.findFirst({ where: { storeId, category } })).id;
    await open(page, 'SCR13');
    await expect(page.locator('.profit-equation .dark strong')).toHaveText('12.000 VNĐ');
    await open(page, 'SCR12');
    await page.locator('tbody tr').filter({ hasText: category }).getByRole('button').click();
    await page.locator('#expense-amount').fill('5000');
    await page.locator('#expense-form button[type=submit]').click();
    await expect(page.locator('tbody').getByText('5.000 VNĐ', { exact: true })).toBeVisible();
    await open(page, 'SCR13');
    await expect(page.locator('.profit-equation .dark strong')).toHaveText('10.000 VNĐ');
    const profit = await (await get(ownerContext, `reports/profit?${period}`)).json();
    const savedExpense = await db.expense.findUnique({ where: { id: expenseId } });
    assert.equal(savedExpense.amountVnd, 5000n);
    assert.equal(profit.estimatedProfit, '10000.000');
    await screenshot(page, 'J03-profit-edited');
    await logout(page);
    result.diagnostic(JSON.stringify({ paid: sale.status, revenue: profit.revenue, cogs: profit.cogs, expenses: profit.expenses, estimatedProfit: profit.estimatedProfit, stock: '4 expected after one sold' }));
  });

  await t.test('J04 switch OWNER in the same browser context and verify isolated data', async result => {
    const registered = await app.request('auth/register', 'POST', { email: emailB, password, storeName: `QA B ${tag}`, businessType: 'TEST_ONLY' });
    assert.equal(registered.status, 201);
    await login(page, emailB);
    const auth = await (await get(ownerContext, 'auth/me')).json();
    assert.notEqual(auth.store.id, storeId);
    await open(page, 'SCR12');
    await expect(page.getByText('QA Journey rent', { exact: true })).toHaveCount(0);
    await open(page, 'SCR14');
    await expect(page.locator('#storeName')).toHaveValue(`QA B ${tag}`);
    const foreignExpense = await put(ownerContext, `expenses/${expenseId}`, { category: 'QA tenant boundary', amountVnd: '9', expenseDate: today });
    assert.equal(foreignExpense.status(), 404);
    assert.equal((await db.expense.findUnique({ where: { id: expenseId } })).amountVnd, 5000n);
    const expenses = await (await get(ownerContext, `expenses?${period}`)).json();
    assert.equal(expenses.periodTotalVnd, '0');
    await logout(page);
    result.diagnostic(JSON.stringify({ distinctStore: true, foreignExpenseWrite: foreignExpense.status(), tenantBExpenses: expenses.periodTotalVnd }));
  });

  await t.test('J06 warning 7 to 15 persists and changes SCR08 expiry status', async result => {
    await login(page, email);
    await open(page, 'SCR14');
    await expect(page.locator('#expiryWarningDays')).toHaveValue('7');
    await open(page, 'SCR08');
    const before = await (await get(ownerContext, 'batches')).json();
    await open(page, 'SCR14');
    const update = page.waitForResponse(response => response.url().endsWith('/api/store/settings') && response.request().method() === 'PUT');
    await page.locator('#expiryWarningDays').fill('15');
    await page.locator('#save-settings').click();
    assert.equal((await update).status(), 200);
    await page.reload();
    await expect(page.locator('#expiryWarningDays')).toHaveValue('15');
    await open(page, 'SCR08');
    const after = await (await get(ownerContext, 'batches')).json();
    const [schema] = await db.$queryRaw`
      SELECT COUNT(*) AS expiryFields FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = 'stockbatch' AND COLUMN_NAME LIKE '%expir%'`;
    const warning = (await db.storeSettings.findUnique({ where: { storeId } })).expiryWarningDays;
    const rowBefore = before.find(row => row.productId === productId);
    const rowAfter = after.find(row => row.productId === productId);
    await screenshot(page, 'J06-inventory-no-expiry');
    result.diagnostic(JSON.stringify({ warning, expiryFields: String(schema.expiryFields), beforeKeys: Object.keys(rowBefore), afterKeys: Object.keys(rowAfter) }));
    assert.equal(warning, 15);
    assert(Number(schema.expiryFields) > 0, 'StockBatch cannot store the 10-day expiry fixture required by RDS');
  });

  await t.test('DB01 validate constraints and check fixture consistency', async result => {
    const checks = await db.$queryRaw`
      SELECT
        (SELECT COUNT(*) FROM Store s LEFT JOIN StoreSettings ss ON ss.storeId=s.id WHERE ss.storeId IS NULL) AS noSettings,
        (SELECT COUNT(*) FROM Store s LEFT JOIN StoreUser su ON su.storeId=s.id AND su.userId=s.ownerId AND su.role='OWNER' AND su.isActive=1 WHERE su.id IS NULL) AS noActiveOwner,
        (SELECT COUNT(*) FROM StoreUser su JOIN Store s ON s.id=su.storeId WHERE su.role='OWNER' AND su.userId<>s.ownerId) AS ownerMismatch,
        (SELECT COUNT(*) FROM Sale s JOIN Customer c ON c.id=s.customerId WHERE NOT(s.storeId <=> c.storeId)) AS saleCustomerMismatch,
        (SELECT COUNT(*) FROM SaleItem si JOIN Sale s ON s.id=si.saleId JOIN Product p ON p.id=si.productId WHERE s.storeId IS NOT NULL AND NOT(s.storeId <=> p.storeId)) AS saleProductMismatch,
        (SELECT COUNT(*) FROM SaleItemBatch a JOIN SaleItem si ON si.id=a.saleItemId JOIN StockBatch b ON b.id=a.batchId WHERE si.productId<>b.productId) AS allocationProductMismatch`;
    const row = Object.fromEntries(Object.entries(checks[0]).map(([key, value]) => [key, Number(value)]));
    result.diagnostic(JSON.stringify(row));
    assert(Object.values(row).every(count => count === 0));
    const membership = await db.storeUser.findFirstOrThrow({ where: { storeId, role: 'OWNER' } });
    await assert.rejects(db.storeUser.create({ data: { storeId, userId: membership.userId, role: 'STAFF' } }), { code: 'P2002' });
    await assert.rejects(db.storeUser.create({ data: { storeId: 2147483647, userId: membership.userId, role: 'STAFF' } }), { code: 'P2003' });
    assert.deepEqual(pageErrors, []);
  });
});
