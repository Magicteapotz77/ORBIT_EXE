const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PrismaClient } = require('../../backend/src/config/prisma');
const { hashPassword } = require('../../backend/src/middlewares/auth');
const { uatConnection } = require('./settings');

const password = 'OrbitUAT-2026!';
const accounts = {
  ownerA: 'owner.a@orbit-uat.example.test',
  ownerB: 'owner.b@orbit-uat.example.test',
  staffA: 'staff.a@orbit-uat.example.test',
  inactiveA: 'staff.inactive.a@orbit-uat.example.test',
  staffB: 'staff.b@orbit-uat.example.test',
  attach: 'staff.attach@orbit-uat.example.test'
};
const marker = 'UAT · Bộ dữ liệu tham khảo';
const { base, databaseUrl } = uatConnection();
const evidencePath = path.resolve(__dirname, '../reports/orbit-uat/evidence/fixture-verification.json');
const db = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
const localMorning = day => new Date(`${day}T03:00:00Z`);
const dateOnly = day => new Date(`${day}T00:00:00Z`);

async function assertDedicatedDatabase() {
  const [result] = await db.$queryRaw`SELECT DATABASE() AS schemaName, @@datadir AS dataDirectory`;
  const expected = path.resolve(__dirname, '../../test-results/orbit-uat-runtime/mysql-data');
  assert.equal(result.schemaName, 'orbit_manual_uat_test');
  assert.equal(path.resolve(result.dataDirectory).toLowerCase(), expected.toLowerCase());
}

async function seed() {
  const existing = await db.taxArticle.count({ where: { title: marker } });
  if (existing === 1) return 'used existing fixtures';
  assert.equal(existing, 0);
  const collisions = await db.user.count({ where: { email: { in: Object.values(accounts) } } });
  assert.equal(collisions, 0, 'Fixture emails already exist without the completion marker.');
  const passwordHash = await hashPassword(password);
  await db.$transaction(async tx => {
    async function user(email) {
      return tx.user.create({ data: { email, passwordHash } });
    }
    async function tenant(email, name) {
      const owner = await user(email);
      return tx.store.create({ data: { ownerId: owner.id, name, businessType: 'UAT_RETAIL',
        settings: { create: { expiryWarningDays: 7 } },
        memberships: { create: { userId: owner.id, role: 'OWNER' } }
      } });
    }
    const a = await tenant(accounts.ownerA, 'ORBIT TEST MART');
    const b = await tenant(accounts.ownerB, 'ORBIT TEST STORE B');
    for (const [email, storeId, isActive] of [
      [accounts.staffA, a.id, true], [accounts.inactiveA, a.id, false], [accounts.staffB, b.id, true]
    ]) {
      const staff = await user(email);
      await tx.storeUser.create({ data: { userId: staff.id, storeId, role: 'STAFF', isActive } });
    }
    await user(accounts.attach);

    async function catalog(storeId, sku, name, price) {
      const category = await tx.category.create({ data: { storeId, name: 'Thực phẩm khô UAT' } });
      const product = await tx.product.create({ data: { storeId, categoryId: category.id, sku, name, unit: 'gói', sellPrice: price } });
      const customer = await tx.customer.create({ data: { storeId, name: sku.endsWith('A') ? 'Khách mẫu An' : 'Khách mẫu Bình' } });
      const batch = await tx.stockBatch.create({ data: { productId: product.id, receivedQty: 100, availableQty: 100, unitCost: 70000, receivedAt: localMorning('2026-11-01') } });
      await tx.stockMovement.create({ data: { batchId: batch.id, actor: 'uat-fixture', type: 'RECEIPT', delta: 100, reason: 'Lô mẫu UAT' } });
      return { product, customer, batch };
    }
    const aData = await catalog(a.id, 'UAT-RICE-A', 'Gạo túi UAT Store A', 100000);
    const bData = await catalog(b.id, 'UAT-RICE-B', 'Gạo túi UAT Store B', 150000);
    async function sale(storeId, data, day, status, quantity, unitCost) {
      const row = await tx.sale.create({ data: {
        storeId, customerId: data.customer.id, paidAt: localMorning(day), status, paymentMethod: 'CASH',
        createdBy: 'uat-fixture', netTotal: data.product.sellPrice * quantity,
        items: { create: { productId: data.product.id, quantity, sellPriceSnapshot: data.product.sellPrice,
          batches: { create: { batchId: data.batch.id, quantity, unitCostSnapshot: unitCost } }
        } }
      } });
      if (status === 'PAID') {
        await tx.stockBatch.update({ where: { id: data.batch.id }, data: { availableQty: { decrement: quantity } } });
        await tx.stockMovement.create({ data: { batchId: data.batch.id, actor: 'uat-fixture', type: 'SALE', delta: -quantity, referenceId: row.id } });
      }
    }
    await sale(a.id, aData, '2026-11-10', 'PAID', 10, 60000);
    await sale(a.id, aData, '2026-11-10', 'VOID', 4, 60000);
    await sale(a.id, aData, '2026-11-12', 'PAID', 5, 80000);
    await sale(a.id, aData, '2026-11-16', 'PAID', 2, 60000);
    await sale(b.id, bData, '2026-11-10', 'PAID', 5, 60000);

    const expenses = [
      [a.id, 'Tiền điện', '2026-11-10', 60000, 'UAT baseline A'],
      [a.id, 'Tiền nước', '2026-11-10', 40000, 'UAT baseline A'],
      [a.id, 'Tiền thuê mặt bằng', '2026-11-12', 200000, 'UAT kỳ lợi nhuận âm'],
      [a.id, 'Chi phí vận chuyển', '2026-11-16', 90000, 'UAT ngoài kỳ chuẩn'],
      [b.id, 'Tiền điện Store B', '2026-11-10', 50000, 'UAT khác cửa hàng'],
      ...Array.from({ length: 11 }, (_, index) => [a.id, 'Chi phí vận chuyển', '2026-11-18', 10000, `UAT trang ${index + 1}`])
    ];
    await tx.expense.createMany({ data: expenses.map(([storeId, category, day, amount, note]) => ({
      storeId, category, expenseDate: dateOnly(day), amountVnd: BigInt(amount), note
    })) });
    await tx.taxArticle.createMany({ data: [
      { title: marker, content: 'Dữ liệu minh họa UAT. Nội dung này dùng để kiểm tra cách hiển thị và đường dẫn tham khảo.', reviewedOn: dateOnly('2026-11-09'), sourceUrl: 'https://example.com/' },
      { title: 'UAT · Bài chưa có nguồn công bố', content: 'Nội dung mẫu có hai dòng.\nDòng thứ hai dùng để kiểm tra xuống dòng.' }
    ] });
  });
  return 'seeded';
}

async function login(email) {
  const response = await fetch(new URL('/api/auth/login', base), {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Orbit-Request': '1' },
    body: JSON.stringify({ email, password })
  });
  const cookie = response.headers.get('set-cookie')?.split(';')[0];
  return { status: response.status, cookie, body: await response.json() };
}

async function verify(baseline) {
  const [database] = await db.$queryRaw`SELECT VERSION() AS mysqlVersion, DATABASE() AS schemaName`;
  const staffStates = await db.storeUser.findMany({
    where: { user: { email: { in: Object.values(accounts) } } },
    select: { role: true, isActive: true, user: { select: { email: true } }, store: { select: { id: true, name: true } } }
  });
  const config = await fetch(new URL('/api/auth/config', base)).then(r => r.json());
  assert(config.businessTypes.some(type => type.code === 'UAT_RETAIL'));
  const logins = [];
  const apiReports = [];
  const ownerA = staffStates.find(x => x.user.email === accounts.ownerA).store.id;
  const ownerB = staffStates.find(x => x.user.email === accounts.ownerB).store.id;

  const cases = [
    ['A chuẩn', ownerA, '2026-11-10', ['1000000', '600000', '100000', '300000']],
    ['A âm', ownerA, '2026-11-12', ['500000', '400000', '200000', '-100000']],
    ['A rỗng', ownerA, '2026-11-14', ['0', '0', '0', '0']],
    ['A ngoài kỳ', ownerA, '2026-11-16', ['200000', '120000', '90000', '-10000']],
    ['A phân trang', ownerA, '2026-11-18', ['0', '0', '110000', '-110000']],
    ['B cùng ngày', ownerB, '2026-11-10', ['750000', '300000', '50000', '400000']]
  ];
  const sql = [];
  for (const [name, storeId, date, amounts] of cases) {
    const [row] = await db.$queryRaw`
      WITH paid AS (SELECT id, netTotal FROM Sale WHERE storeId=${storeId} AND status='PAID'
        AND DATE(DATE_ADD(paidAt, INTERVAL 7 HOUR))=${date})
      SELECT (SELECT COALESCE(SUM(netTotal),0) FROM paid) AS revenue,
        (SELECT COALESCE(SUM(a.quantity*a.unitCostSnapshot),0) FROM SaleItemBatch a
          JOIN SaleItem i ON i.id=a.saleItemId WHERE i.saleId IN (SELECT id FROM paid)) AS cogs,
        (SELECT COALESCE(SUM(amountVnd),0) FROM Expense WHERE storeId=${storeId} AND expenseDate=${date}) AS expenses,
        (SELECT COUNT(*) FROM paid) AS paidSales,
        (SELECT COUNT(*) FROM Expense WHERE storeId=${storeId} AND expenseDate=${date}) AS expenseCount,
        (SELECT COALESCE(SUM(netTotal),0) FROM Sale WHERE storeId=${storeId} AND status='VOID'
          AND DATE(DATE_ADD(paidAt, INTERVAL 7 HOUR))=${date}) AS excludedVoid`;
    const values = [row.revenue, row.cogs, row.expenses].map(value => String(value));
    const profit = String(BigInt(values[0]) - BigInt(values[1]) - BigInt(values[2]));
    if (baseline) assert.deepEqual([...values, profit], amounts, name);
    sql.push({ name, storeId, date, revenue: values[0], cogs: values[1], expenses: values[2], profit,
      paidSales: Number(row.paidSales), expenseCount: Number(row.expenseCount), excludedVoid: String(row.excludedVoid) });
  }
  if (baseline) assert.equal(sql[0].excludedVoid, '400000');
  if (process.argv.includes('--sql')) return { database, sql };

  for (const [key, email] of Object.entries(accounts)) {
    const attempt = await login(email);
    const state = staffStates.find(row => row.user.email === email);
    const expected = state?.isActive ? 200 : 401;
    assert.equal(attempt.status, expected, email);
    if (attempt.status === 200) {
      assert.equal(attempt.body.role, state.role);
      assert.equal(attempt.body.store.id, state.store.id);
    }
    logins.push({ email, status: attempt.status, role: state?.role || 'unassigned', store: state?.store.name });
    if (!attempt.cookie) continue;
    try {
      if (key.startsWith('owner')) {
        for (const row of sql.filter(x => x.storeId === state.store.id)) {
          const period = `from=${row.date}&to=${row.date}`;
          const endpoints = [`reports/revenue?${period}`, `expenses?${period}&pageSize=10`, `reports/profit?${period}`];
          const bodies = await Promise.all(endpoints.map(async endpoint => {
            const response = await fetch(new URL(`/api/${endpoint}`, base), { headers: { Cookie: attempt.cookie } });
            assert.equal(response.status, 200);
            return response.json();
          }));
          assert.equal(bodies[0].revenue, row.revenue);
          assert.equal(bodies[1].periodTotalVnd, row.expenses);
          assert.equal(bodies[2].cogs, `${row.cogs}.000`);
          assert.equal(bodies[2].estimatedProfit, `${row.profit}.000`);
          apiReports.push({ storeId: row.storeId, date: row.date, revenue: bodies[0].revenue, expenses: bodies[1].periodTotalVnd, profit: bodies[2] });
        }
      } else {
        const response = await fetch(new URL('/api/staff', base), { headers: { Cookie: attempt.cookie } });
        assert.equal(response.status, 403);
      }
    } finally {
      const logout = await fetch(new URL('/api/auth/logout', base), {
        method: 'POST', headers: { Cookie: attempt.cookie, 'X-Orbit-Request': '1' }
      });
      assert.equal(logout.status, 204);
    }
  }
  return { database, businessTypes: config.businessTypes, logins, sql, apiReports };
}

async function main() {
  await assertDedicatedDatabase();
  const registrationIndex = process.argv.indexOf('--registration');
  if (registrationIndex >= 0) {
    const email = process.argv[registrationIndex + 1];
    assert(email?.endsWith('@orbit-uat.example.test'));
    const user = await db.user.findUnique({ where: { email }, include: {
      ownedStore: { include: { settings: true, memberships: true } }
    } });
    const store = user?.ownedStore;
    console.log(JSON.stringify({ email, userExists: Boolean(user), usesScrypt: user?.passwordHash.startsWith('scrypt$'),
      store: store && { name: store.name, businessType: store.businessType },
      memberships: store?.memberships.map(({ role, isActive }) => ({ role, isActive })),
      settings: store?.settings }, null, 2));
    return;
  }
  const result = process.argv.includes('--sql') ? 'read only' : await seed();
  const verification = await verify(result === 'seeded');
  const output = { result, verifiedAt: new Date().toISOString(), ...verification };
  if (result === 'seeded') {
    fs.mkdirSync(path.dirname(evidencePath), { recursive: true });
    fs.writeFileSync(evidencePath, JSON.stringify(output, null, 2) + '\n', { flag: 'wx' });
  }
  console.log(JSON.stringify(output, null, 2));
}

if (require.main === module) main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => db.$disconnect());

module.exports = { accounts, password };
