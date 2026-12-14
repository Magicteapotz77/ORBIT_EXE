const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { chromium, expect } = require('@playwright/test');
const { hashPassword } = require('../backend/src/middlewares/auth');
const { server, testDb } = require('./helpers');

test('ORBIT STAFF journey and keyboard navigation', async t => {
  const db = testDb();
  const app = await server(db);
  let browser;
  t.after(async () => { await browser?.close(); await app.close(); await db.$disconnect(); });
  const tag = randomUUID().slice(0, 8);
  const password = randomUUID();
  const email = `qa-keyboard-${tag}@example.test`;
  const staffEmail = `qa-role-${tag}@example.test`;
  const registration = { email, password, storeName: 'QA keyboard and role', businessType: 'TEST_ONLY' };
  const headers = { 'X-Orbit-Request': '1' };
  const create = await app.request('auth/register', 'POST', registration);
  assert.equal(create.status, 201);
  browser = await chromium.launch({ channel: 'chrome', headless: true });

  await t.test('J05 STAFF navigation, owner-only HTTP denial and logout', async result => {
    const owner = await db.user.findUniqueOrThrow({ where: { email }, include: { ownedStore: true } });
    const staff = await db.user.create({ data: { email: staffEmail, passwordHash: await hashPassword(password) } });
    await db.storeUser.create({ data: { userId: staff.id, storeId: owner.ownedStore.id, role: 'STAFF' } });
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(`${app.base}/#login`);
    await page.locator('#email').fill(staffEmail);
    await page.locator('#password').fill(password);
    await page.locator('#submit').click();
    await page.locator('#dashboard-data .tiles').waitFor();
    const dashboard = await context.request.get(`${app.base}/api/dashboard`);
    assert.equal(dashboard.status(), 200);
    const forbidden = new Set(['unitCost', 'unitCostSnapshot', 'purchaseCost', 'cogs', 'finance', 'expenses', 'estimatedProfit', 'profit']);
    function checkFields(body) {
      for (const [key, value] of Object.entries(body)) {
        assert(!forbidden.has(key), key);
        if (value && typeof value === 'object') checkFields(value);
      }
    }
    checkFields(await dashboard.json());
    for (const route of ['#SCR04', '#SCR05', '#SCR06', '#SCR08', '#SCR10']) {
      await page.goto(`${app.base}/${route}`);
      await expect(page.locator(`[data-screen="${route.slice(1)}"]:not([data-load-state="loading"])`)).toBeVisible();
    }
    for (const route of ['SCR11', 'SCR12', 'SCR13', 'SCR14', 'SCR15', 'SCR16']) {
      await page.goto(`${app.base}/#${route}`);
      await expect(page.getByText('Bạn không có quyền truy cập trang này', { exact: true })).toBeVisible();
      assert.equal(await page.locator(`[data-screen="${route}"]`).count(), 0);
    }
    const period = 'from=2048-01-01&to=2048-01-01';
    const urls = [`reports/revenue?${period}`, `expenses?${period}`, `reports/profit?${period}`, 'store/settings', 'staff', 'tax-articles'];
    const ownerApis = [];
    for (const url of urls) {
      const response = await context.request.get(`${app.base}/api/${url}`);
      ownerApis.push(response.status());
      assert.equal(response.status(), 403);
    }
    await page.locator('#logout').click();
    await page.waitForURL('**/#login');
    const afterLogout = (await context.request.get(`${app.base}/api/dashboard`)).status();
    assert.equal(afterLogout, 401);
    await page.goto(`${app.base}/#SCR11`);
    await expect(page.locator('#access-form')).toBeVisible();
    result.diagnostic(JSON.stringify({ allowedScreens: 5, deniedScreens: 6, ownerApis, afterLogout }));
  });

  await t.test('KB01 keyboard controls on all nine primary screens', async result => {
    const context = await browser.newContext();
    const page = await context.newPage();
    for (const route of ['register', 'login']) {
      await page.goto(`${app.base}/#${route}`);
      await page.locator('#email').focus();
      await page.keyboard.press('Tab');
      assert.notEqual(await page.locator(':focus').getAttribute('id'), 'email');
      await page.keyboard.press('Shift+Tab');
      await expect(page.locator('#email')).toBeFocused();
    }
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.locator('#submit').focus();
    await page.keyboard.press('Enter');
    await page.locator('#dashboard-data .tiles').waitFor();
    const screens = ['SCR11', 'SCR12', 'SCR13', 'SCR14', 'SCR15', 'SCR16'];
    const focusMoves = [];
    for (const route of screens) {
      await page.locator(`#sidebar a[href="#${route}"]`).focus();
      await page.keyboard.press('Enter');
      await expect(page.locator(`[data-screen="${route}"][data-load-state="ready"]`)).toBeVisible();
      const control = page.locator('main').locator('input:not([disabled]):visible, button:not([disabled]):visible, select:not([disabled]):visible').first();
      await control.focus();
      await expect(control).toBeFocused();
      const before = await control.evaluate(node => node.id || node.tagName);
      const maxTabs = await control.getAttribute('type') === 'date' ? 8 : 1;
      let moved = false;
      let tabs = 0;
      // Chrome can advance through the month/day/year segments of a date input
      // while the same input element remains document.activeElement.
      while (!moved && tabs < maxTabs) {
        await page.keyboard.press('Tab');
        tabs += 1;
        moved = await control.evaluate(node => node !== document.activeElement);
      }
      const after = await page.evaluate(() => document.activeElement.id || document.activeElement.tagName);
      focusMoves.push({ route, before, after, tabs, moved });
    }
    await page.locator('#sidebar nav a[href="#dashboard"]').focus();
    await page.keyboard.press('Enter');
    await page.locator('#dashboard-data .tiles').waitFor();
    result.diagnostic(JSON.stringify({ screens: ['SCR01', 'SCR02', 'SCR03', ...screens], focusMoves, controls: 'Tab, Shift+Tab, Enter' }));
    assert(focusMoves.every(entry => entry.moved), 'Tab should move off the focused control in each screen');
  });

  await t.test('EXP01 ordinary double-click creates one expense', async result => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const signIn = await context.request.post(`${app.base}/api/auth/login`, { headers, data: registration });
    assert.equal(signIn.status(), 200);
    const identity = await signIn.json();
    const category = `QA double-click ${tag}`;
    await page.goto(`${app.base}/#SCR12`);
    await page.locator('[data-screen="SCR12"][data-load-state="ready"]').waitFor();
    await page.locator('#expense-category').fill(category);
    await page.locator('#expense-amount').fill('100');
    let posts = 0;
    page.on('request', request => {
      if (request.method() === 'POST' && request.url().endsWith('/api/expenses')) posts++;
    });
    await page.locator('#expense-form button[type=submit]').dblclick();
    await expect(page.locator('tbody').getByText(category, { exact: true })).toBeVisible();
    const count = await db.expense.count({ where: { category, storeId: identity.store.id } });
    result.diagnostic(JSON.stringify({ posts, count }));
    assert.equal(posts, 1);
    assert.equal(count, 1);
  });
});
