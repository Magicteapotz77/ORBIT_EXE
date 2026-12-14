const { test } = require('node:test');
const assert = require('node:assert/strict');
const { hashPassword, verifyPassword, businessTypes, credentials } = require('../backend/src/middlewares/auth');
test('passwords are salted, verified, and never stored as plaintext', async () => {
  const a = await hashPassword('test secret'); const b = await hashPassword('test secret');
  assert.notEqual(a, b); assert(!a.includes('test secret'));
  assert(await verifyPassword('test secret', a)); assert(!await verifyPassword('wrong', a));
  assert(!await verifyPassword('test secret', 'malformed'));
});
test('registration fields reject malformed input without inventing a strength policy', () => {
  assert.deepEqual(credentials({ email: ' OWNER@Example.com ', password: 'a' }), { email: 'owner@example.com', password: 'a' });
  for (const body of [{}, { email: 'bad', password: 'a' }, { email: 'a@b.vn', password: ' ' }, { email: 'a@b.vn', password: 'a'.repeat(1025) }]) assert.throws(() => credentials(body));
});
test('business types have no invented default and reject invalid config', () => {
  assert.deepEqual(businessTypes('[]'), []);
  assert.throws(() => businessTypes('[{"code":"bad value","label":"Bad"}]'));
  assert.throws(() => businessTypes('[{"code":"TEST","label":"Test"},{"code":"TEST","label":"Duplicate"}]'));
});
test('routes enforce role navigation, authenticated redirects and deep-link protection', async () => {
  const { canAccess, resolveRoute, permittedGroups } = await import('../frontend/src/routes/policy.js');
  assert.equal(resolveRoute('#SCR14', null), 'login');
  assert.equal(resolveRoute('#register', null), 'register');
  for (const role of ['OWNER', 'STAFF']) assert.equal(resolveRoute('#login', { role }), 'dashboard');
  for (const screen of ['SCR04', 'SCR05', 'SCR06', 'SCR08', 'SCR10']) assert(canAccess(screen, 'STAFF'));
  for (const screen of ['SCR07', 'SCR09', 'SCR11', 'SCR12', 'SCR13', 'SCR14', 'SCR15', 'SCR16']) {
    assert(!canAccess(screen, 'STAFF')); assert(canAccess(screen, 'OWNER'));
    assert.equal(resolveRoute(`#${screen}`, { role: 'STAFF' }), 'forbidden');
  }
  assert.equal(permittedGroups('STAFF').length, 1);
});
