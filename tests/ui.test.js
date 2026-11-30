const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
test('registry covers every operational screen with an independent module', async () => {
  const { screenRegistry } = await import('../public/access/registry.js');
  const { canAccess, resolveRoute } = await import('../public/access/routes.js');
  assert.equal(Object.keys(screenRegistry).length, 13);
  for (let n = 4; n <= 16; n++) {
    const id = `SCR${String(n).padStart(2, '0')}`, entry = screenRegistry[id];
    assert(entry); assert(fs.existsSync(`public/access/${entry.module.slice(2)}`)); assert(canAccess(id, 'OWNER'));
  }
  assert.equal(resolveRoute('#SCR01', null), 'register');
  assert.equal(resolveRoute('#SCR02', null), 'login');
  assert.equal(resolveRoute('#SCR03-owner', { role: 'STAFF' }), 'forbidden');
  assert.equal(resolveRoute('#SCR03-staff', { role: 'OWNER' }), 'forbidden');
  assert.equal(resolveRoute('#SCR05/123', { role: 'OWNER' }), 'SCR05');
  assert.equal(resolveRoute('#dashboard', { role: 'ADMIN' }), 'forbidden');
  assert.equal(canAccess('SCR04', 'ADMIN'), false);
});
test('shared UI escapes untrusted values and represents missing financial data as unavailable', async () => {
  const { control, money, notice, metrics } = await import('../public/access/ui.js');
  assert.equal(money(null), '—');
  assert.equal(money(0), '0 VNĐ');
  assert(!control('test', '<script>bad</script>', { value: '"><img src=x>' }).includes('<img'));
  assert(!notice('<img src=x>', '<script>').includes('<script>'));
  assert(metrics([{ label: 'Lợi nhuận' }]).includes('—'));
});
