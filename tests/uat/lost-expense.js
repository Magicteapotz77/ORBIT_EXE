const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, expect } = require('@playwright/test');
const { PrismaClient } = require('../../backend/src/config/prisma');
const { uatConnection } = require('./settings');
const { accounts, password } = require('./fixtures');

async function main() {
  const { base, databaseUrl } = uatConnection();
  const db = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
  let browser;
  try {
    const [database] = await db.$queryRaw`SELECT DATABASE() AS schemaName, @@datadir AS dataDirectory`;
    assert.equal(database.schemaName, 'orbit_manual_uat_test');
    assert.equal(path.resolve(database.dataDirectory).toLowerCase(),
      path.resolve(__dirname, '../../test-results/orbit-uat-runtime/mysql-data').toLowerCase());
    const category = `UAT Retry ${randomUUID().slice(0, 8)}`;
    const date = '2026-11-20';
    const out = path.resolve(__dirname, '../reports/orbit-uat/evidence', category.replaceAll(' ', '-'));
    const owner = await db.user.findUniqueOrThrow({ where: { email: accounts.ownerA }, include: { ownedStore: true } });
    const storeId = owner.ownedStore.id;
    const where = { storeId, category, expenseDate: new Date(`${date}T00:00:00Z`) };
    browser = await chromium.launch({ channel: 'chrome', headless: false });
    const context = await browser.newContext({ locale: 'vi-VN', viewport: { width: 1280, height: 900 } });
    const login = await context.request.post(new URL('/api/auth/login', base).href, {
      headers: { 'X-Orbit-Request': '1' }, data: { email: accounts.ownerA, password }
    });
    assert.equal(login.status(), 200);
    assert.equal((await login.json()).store.id, storeId);
    const page = await context.newPage();
    let firstStatus;
    let secondStatus;
    let attempts = 0;
    await page.route(new URL('/api/expenses', base).href, async route => {
      const request = route.request();
      if (request.method() !== 'POST') return route.continue();
      const data = request.postDataJSON();
      if (data.category !== category || data.amountVnd !== '100' || data.expenseDate !== date) return route.continue();
      attempts += 1;
      const response = await route.fetch();
      if (attempts === 1) {
        firstStatus = response.status();
        if (firstStatus === 201) return route.abort('failed');
        return route.fulfill({ response });
      }
      secondStatus = response.status();
      return route.fulfill({ response });
    });
    fs.mkdirSync(out, { recursive: true });
    await page.goto(new URL('/#SCR12', base).href);
    await page.locator('[data-screen="SCR12"][data-load-state="ready"]').waitFor();
    await page.locator('#expense-category').fill(category);
    await page.locator('#expense-amount').fill('100');
    await page.locator('#expense-date').fill(date);
    console.log(`UAT: ${category}, 100 VND, ${date}. Trong Chrome, bấm Luu khoan chi. Cho den khi thay loi, roi bam lai dung mot lan.`);
    await expect.poll(() => firstStatus, { timeout: 240000 }).toBe(201);
    await page.getByText('Chưa lưu được khoản chi', { exact: true }).waitFor();
    const afterFirst = await db.expense.count({ where });
    await page.screenshot({ path: path.join(out, 'first-response-lost.png') });
    console.log(`Commit 1: HTTP ${firstStatus}; SQL rows ${afterFirst}. Cho retry cua ban.`);
    await expect.poll(() => secondStatus, { timeout: 240000 }).toBeDefined();
    const rows = await db.expense.findMany({ where, orderBy: { id: 'asc' }, select: { id: true, amountVnd: true } });
    const result = { category, date, storeId, firstStatus, afterFirst, secondStatus, afterRetry: rows.length,
      rows: rows.map(row => ({ id: row.id, amountVnd: String(row.amountVnd) })),
      totalForCategory: String(rows.reduce((sum, row) => sum + row.amountVnd, 0n)) };
    fs.writeFileSync(path.join(out, 'observation.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result, null, 2));
    console.log('Chrome se dong sau 5 giay. Ket qua da duoc luu trong thu muc evidence.');
    await page.waitForTimeout(5000);
  } finally {
    await browser?.close();
    await db.$disconnect();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
