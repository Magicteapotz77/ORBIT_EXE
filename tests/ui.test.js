const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const requireFrontend = require('node:module').createRequire(require('node:path').resolve('frontend/package.json'));
test('registry covers every operational screen with an independent module', async () => {
  const { screenRegistry } = await import('../frontend/src/routes/screens.js');
  const { canAccess, resolveRoute } = await import('../frontend/src/routes/policy.js');
  assert.equal(Object.keys(screenRegistry).length, 13);
  for (let n = 4; n <= 16; n++) {
    const id = `SCR${String(n).padStart(2, '0')}`, entry = screenRegistry[id];
    assert(entry); assert(fs.existsSync(`frontend/src/pages/${entry}.jsx`)); assert(canAccess(id, 'OWNER'));
  }
  assert.equal(resolveRoute('#SCR01', null), 'register');
  assert.equal(resolveRoute('#SCR02', null), 'login');
  assert.equal(resolveRoute('#SCR03-owner', { role: 'STAFF' }), 'forbidden');
  assert.equal(resolveRoute('#SCR03-staff', { role: 'OWNER' }), 'forbidden');
  assert.equal(resolveRoute('#SCR05/123', { role: 'OWNER' }), 'SCR05');
  assert.equal(resolveRoute('#dashboard', { role: 'ADMIN' }), 'forbidden');
  assert.equal(canAccess('SCR04', 'ADMIN'), false);
});
test('shared UI escapes untrusted values and represents missing financial data as unavailable', async t => {
  const { money, moneyExact } = await import('../frontend/src/utils/format.js');
  assert.equal(money(null), '—');
  assert.equal(money(0), '0 VNĐ');
  assert.equal(moneyExact('130000.125'), '130.000,125 VNĐ');
  assert.equal(moneyExact('-5000.125'), '-5.000,125 VNĐ');
  assert.equal(moneyExact('900719925474099312345'), '900.719.925.474.099.312.345 VNĐ');
  assert.equal(moneyExact('12.000'), '12 VNĐ');
  const { createElement } = requireFrontend('react');
  const { renderToStaticMarkup } = requireFrontend('react-dom/server');
  const vite = await import('../frontend/node_modules/vite/dist/node/index.js');
  const server = await vite.createServer({ root: 'frontend', configFile: false, esbuild: { jsx: 'automatic' },
    cacheDir: '../test-results/migration-vite-unit', optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  t.after(() => server.close());
  const { Field, Notice, Metrics } = await server.ssrLoadModule('/src/components/ui.jsx');
  assert(!renderToStaticMarkup(createElement(Field, { id: 'test', label: '<script>bad</script>', defaultValue: '"><img src=x>' })).includes('<img'));
  assert(!renderToStaticMarkup(createElement(Notice, { title: '<img src=x>' }, '<script>')).includes('<script>'));
  assert(renderToStaticMarkup(createElement(Metrics, { values: [{ label: 'Lợi nhuận' }] })).includes('—'));
});
