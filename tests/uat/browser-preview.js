const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, expect } = require('@playwright/test');
const { uatConnection } = require('./settings');
const { accounts, password } = require('./fixtures');

async function main() {
  const { base } = uatConnection();
  const evidence = path.resolve(process.env.ORBIT_UAT_EVIDENCE_DIR ||
    `test-results/orbit-uat-preview/${new Date().toISOString().replaceAll(':', '-')}`);
  fs.mkdirSync(evidence, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const errors = [];
  const pages = [];

  try {
    const viewport = { width: 1440, height: 1000 };
    const owner = await browser.newContext({ viewport, locale: 'vi-VN' });
    const staff = await browser.newContext({ viewport, locale: 'vi-VN' });
    const guest = await browser.newContext({ viewport, locale: 'vi-VN' });
    for (const [context, email] of [[owner, accounts.ownerA], [staff, accounts.staffA]]) {
      const login = await context.request.post(new URL('/api/auth/login', base).href,
        { headers: { 'X-Orbit-Request': '1' }, data: { email, password } });
      assert.equal(login.status(), 200);
    }
    for (const [id, route, context, prefix, expected] of [
      ['SCR01', 'register', guest], ['SCR02', 'login', guest],
      ['SCR03-OWNER', 'dashboard', owner], ['SCR03-STAFF', 'dashboard', staff],
      ['SCR14', 'SCR14', owner], ['SCR15', 'SCR15', owner],
      ['SCR11', 'SCR11', owner, 'revenue', '1.000.000 VNĐ'],
      ['SCR12', 'SCR12', owner, 'expense', '100.000 VNĐ'],
      ['SCR13', 'SCR13', owner, 'profit', '300.000 VNĐ'],
      ['SCR16', 'SCR16', owner]
    ]) {
      const page = await context.newPage();
      page.on('pageerror', error => errors.push({ id, message: error.message }));
      const response = await page.goto(new URL(`/#${route}`, base).href);
      assert.equal(response.status(), 200);
      if (id.startsWith('SCR03')) {
        await page.locator('#dashboard-data .tiles').waitFor();
      } else if (context === guest) {
        await page.locator('#access-form').waitFor();
      } else {
        await page.locator(`[data-screen="${id}"][data-load-state="ready"]`).waitFor();
      }
      if (prefix) {
        const from = page.locator(`#${prefix}-from`);
        const to = page.locator(`#${prefix}-to`);
        const day = '2026-11-10';
        if ((await to.inputValue()) < day) {
          await to.fill(day);
          await from.fill(day);
        } else {
          await from.fill(day);
          await to.fill(day);
        }
        await expect(page.getByText(expected, { exact: true }).first()).toBeVisible();
      }
      if (id === 'SCR16') {
        await page.getByText('UAT · Bộ dữ liệu tham khảo', { exact: true }).click();
        await page.locator('.tax-article-content').waitFor();
      }
      await page.evaluate(() => document.fonts.ready);
      const links = await page.locator('main a:visible, #sidebar nav a:visible').allTextContents();
      const controls = await page.locator('main button:visible, #logout:visible').allTextContents();
      pages.push({ id, url: page.url(), title: await page.locator('main h1').first().textContent(),
        controls: controls.map(item => item.trim()), links: links.map(item => item.trim()) });
      await page.screenshot({ path: path.join(evidence, `${id}.png`), fullPage: true });
      await page.close();
    }
    assert.deepEqual(errors, []);
    const record = { browser: browser.version(), verifiedAt: new Date().toISOString(), errors, pages };
    fs.writeFileSync(path.join(evidence, 'browser-preview.json'), JSON.stringify(record, null, 2) + '\n', { flag: 'wx' });
    console.log(JSON.stringify(record, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
