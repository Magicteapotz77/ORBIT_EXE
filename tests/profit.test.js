const { test } = require('node:test');
const assert = require('node:assert/strict');
const { server } = require('./helpers');

test('profit HTTP response preserves exact amounts with stubbed SQL aggregates', async t => {
  const db = {
    session: {
      findUnique: async () => ({
        expiresAt: new Date(Date.now() + 60_000),
        membership: {
          role: 'OWNER', isActive: true, userId: 1,
          user: { id: 1, email: 'owner@example.test' },
          store: { id: 2, ownerId: 1, name: 'Test store', businessType: 'TEST_ONLY' }
        }
      })
    }
  };
  const app = await server(db);
  t.after(() => app.close());
  const cookie = 'orbit_session=' + 'a'.repeat(64);
  const period = { from: '2026-12-01', to: '2026-12-01', timezone: 'Asia/Ho_Chi_Minh' };
  const cases = [
    { revenue: '300000', cogs: '130000.000', expenses: '50000', estimatedProfit: '120000.000', empty: false },
    { revenue: '300000', cogs: '130000.000', expenses: '55000', estimatedProfit: '115000.000', empty: false },
    { revenue: '0', cogs: '0.000', expenses: '0', estimatedProfit: '0.000', empty: true },
    { revenue: '0', cogs: '1.001', expenses: '9223372036854775807', estimatedProfit: '-9223372036854775808.001', empty: false },
    { revenue: '0', cogs: '0.001', expenses: '0', estimatedProfit: '-0.001', empty: false }
  ];

  for (const { revenue, cogs, expenses, estimatedProfit, empty } of cases) {
    const rows = [revenue, cogs, expenses].map(total => [{ total, rowCount: empty ? 0n : 1n }]);
    db.$transaction = async (run, options) => {
      assert.equal(options.isolationLevel, 'RepeatableRead');
      return run({ $queryRaw: async () => rows.shift() });
    };
    const response = await app.request(`reports/profit?from=${period.from}&to=${period.to}`, 'GET', undefined, cookie);
    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { period, revenue, cogs, expenses, estimatedProfit, empty });
  }
});
