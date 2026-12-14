const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('@playwright/test');
const { PrismaClient } = require('../backend/src/config/prisma');
const { server } = require('./helpers');
const { uatConnection, uatTypes } = require('./uat/settings');
const { accounts, password } = require('./uat/fixtures');

test('Chrome compares legacy and React screenshots with the same UAT fixtures', async t => {
  const { base, databaseUrl } = uatConnection();
  const oldRoot = await (await fetch(base)).text();
  assert.match(oldRoot, /access\/app\.js/, 'The legacy UAT listener is required for the before captures.');
  const db = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
  t.after(() => db.$disconnect());
  const [connection] = await db.$queryRaw`SELECT DATABASE() AS schemaName, @@datadir AS dataDirectory`;
  assert.equal(connection.schemaName, 'orbit_manual_uat_test');
  assert.equal(path.resolve(connection.dataDirectory).toLowerCase(),
    path.resolve('test-results/orbit-uat-runtime/mysql-data').toLowerCase());
  const react = await server(db, { types: uatTypes });
  t.after(react.close);
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  t.after(() => browser.close());

  const screens = [
    ['SCR01', 'register', 'guest'], ['SCR02', 'login', 'guest'],
    ['SCR03-owner', 'dashboard', 'ownerA'], ['SCR03-staff', 'dashboard', 'staffA'],
    ...Array.from({ length: 13 }, (_, i) => `SCR${String(i + 4).padStart(2, '0')}`).map(id => [id, id, 'ownerA'])
  ];
  const snapshots = {};
  const errors = [];
  for (const [variant, origin] of [['before', base.origin], ['after', react.base]]) {
    const contexts = { guest: await browser.newContext({ locale: 'vi-VN' }) };
    for (const role of ['ownerA', 'staffA']) {
      const context = await browser.newContext({ locale: 'vi-VN' });
      const response = await context.request.post(`${origin}/api/auth/login`, {
        headers: { 'X-Orbit-Request': '1' }, data: { email: accounts[role], password }
      });
      assert.equal(response.status(), 200);
      contexts[role] = context;
    }
    try {
      for (const [id, route, role] of screens) {
        const page = await contexts[role].newPage();
        page.on('pageerror', error => errors.push({ variant, id, message: error.message }));
        await page.goto(`${origin}/#${route}`);
        if (role === 'guest') await page.locator('#access-form').waitFor();
        else if (route === 'dashboard') await page.locator('.tiles').waitFor();
        else await page.locator(`[data-screen="${id}"][data-load-state="ready"]`).waitFor();
        if (id === 'SCR05') await page.locator('.sale-detail-head').waitFor();
        await page.evaluate(() => document.fonts.ready);
        for (const [size, viewport] of [['desktop', { width: 1440, height: 1000 }], ['mobile', { width: 390, height: 844 }]]) {
          await page.setViewportSize(viewport);
          const key = `${id}-${size}`;
          const capture = await page.evaluate(() => {
            const main = document.querySelector('main');
            const heading = main.querySelector('h1');
            const top = document.querySelector('.topbar');
            return {
              title: heading.textContent,
              font: getComputedStyle(heading).fontFamily,
              color: getComputedStyle(heading).color,
              fontSize: getComputedStyle(heading).fontSize,
              mainX: Math.round(main.getBoundingClientRect().x),
              mainWidth: Math.round(main.getBoundingClientRect().width),
              headerHeight: Math.round(top?.getBoundingClientRect().height || 0),
              overflows: document.documentElement.scrollWidth > innerWidth
            };
          });
          snapshots[key] ??= {};
          snapshots[key][variant] = capture;
          await page.screenshot({ path: `test-results/orbit-migration-visual/${variant}/${key}.png`,
            fullPage: true, animations: 'disabled' });
        }
        await page.close();
      }
    } finally {
      for (const [role, context] of Object.entries(contexts)) {
        if (role !== 'guest') await context.request.post(`${origin}/api/auth/logout`, { headers: { 'X-Orbit-Request': '1' } });
        await context.close();
      }
    }
  }
  const properties = ['title', 'font', 'color', 'fontSize', 'mainX', 'mainWidth', 'headerHeight', 'overflows'];
  const differences = Object.entries(snapshots).flatMap(([screen, captures]) =>
    properties.filter(property => captures.before[property] !== captures.after[property]).map(property => ({
      screen, property, before: captures.before[property], after: captures.after[property]
    })));
  fs.writeFileSync('tests/reports/orbit-migration/evidence/visual-comparison.json', JSON.stringify({
    browser: browser.version(), snapshots, differences, errors
  }, null, 2) + '\n');
  assert.deepEqual(errors, []);
  assert(Object.values(snapshots).every(record => !record.after.overflows));
  t.diagnostic(JSON.stringify({ pairedScreens: Object.keys(snapshots).length, differences }));
});
