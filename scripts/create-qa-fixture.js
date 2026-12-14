const { Prisma } = require('../backend/src/config/prisma');
const { hashPassword, verifyPassword, businessTypes } = require('../backend/src/middlewares/auth');
const { testDb, localDevelopmentDb } = require('../tests/helpers');

const periodDay = '2026-12-01';
const periodStart = new Date('2026-11-30T17:00:00.000Z');
const periodEnd = new Date('2026-12-01T17:00:00.000Z');

function fixtureEmails(tag) {
  return {
    ownerA: `qa-${tag}.owner-a@example.test`,
    ownerB: `qa-${tag}.owner-b@example.test`,
    staffA: `qa-${tag}.staff-a@example.test`,
    unassigned: `qa-${tag}.unassigned@example.test`
  };
}
function printFixture(tag, emails, state) {
  process.stdout.write(`QA fixture ${tag}: ${state}\n`);
  process.stdout.write(`Period: ${periodDay} (Asia/Ho_Chi_Minh)\n`);
  process.stdout.write(`OWNER A: ${emails.ownerA}\nOWNER B: ${emails.ownerB}\nSTAFF A: ${emails.staffA}\nUnassigned user: ${emails.unassigned}\n`);
  process.stdout.write('All four accounts use the fixture password supplied to this command; it is not printed.\n');
  process.stdout.write('Expected Store A totals: revenue 300000; expenses 50000; COGS 130000; estimated profit 120000.\n');
  process.stdout.write('SCR11 boundary: 2026-11-30 17:00:00 UTC included; 2026-12-01 17:00:00 UTC is the exclusive upper bound.\n');
}

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Fixture creation is disabled in production.');
  const target = process.env.ORBIT_QA_FIXTURE_TARGET || 'dev';
  const db = target === 'test' ? testDb() : target === 'dev' ? localDevelopmentDb() : null;
  if (!db) throw new Error('ORBIT_QA_FIXTURE_TARGET must be dev or test.');
  const tag = process.env.ORBIT_QA_FIXTURE_TAG || `20261210-${Date.now()}`;
  if (!/^[a-zA-Z0-9][a-zA-Z0-9-]{2,35}$/.test(tag)) throw new Error('ORBIT_QA_FIXTURE_TAG must be 3–36 letters, digits, or hyphens.');
  const password = process.env.ORBIT_QA_FIXTURE_PASSWORD;
  if (typeof password !== 'string' || !password.trim() || Buffer.byteLength(password) > 1024) throw new Error('Set ORBIT_QA_FIXTURE_PASSWORD to a local-only password for these accounts.');
  const emails = fixtureEmails(tag);
  const emailValues = Object.values(emails);
  const articleTitle = `Bài tham khảo QA ${tag}`;
  const sku = `QA-${tag.toUpperCase()}`;
  const actor = `qa-fixture:${tag}`;
  const expenseNote = `QA fixture ${tag}`;
  const businessType = process.env.ORBIT_FIXTURE_BUSINESS_TYPE || businessTypes()[0]?.code || 'QA_FIXTURE';
  if (!/^[A-Z0-9_]{1,60}$/.test(businessType)) throw new Error('ORBIT_FIXTURE_BUSINESS_TYPE must be an uppercase configured code.');

  try {
    const existingUsers = await db.user.findMany({ where: { email: { in: emailValues } }, include: { ownedStore: { include: { settings: true, memberships: true } }, memberships: true } });
    const existingArticle = await db.taxArticle.findFirst({ where: { title: articleTitle } });
    if (existingUsers.length || existingArticle) {
      const byEmail = new Map(existingUsers.map(user => [user.email, user]));
      const ownerA = byEmail.get(emails.ownerA), ownerB = byEmail.get(emails.ownerB);
      const staffA = byEmail.get(emails.staffA), unassigned = byEmail.get(emails.unassigned);
      const storeIds = [ownerA?.ownedStore?.id, ownerB?.ownedStore?.id].filter(Boolean);
      const passwordMatches = existingUsers.length === 4 && (await Promise.all(existingUsers.map(user => verifyPassword(password, user.passwordHash)))).every(Boolean);
      const complete = existingUsers.length === 4 && passwordMatches && !!existingArticle && ownerA?.ownedStore?.settings && ownerB?.ownedStore?.settings &&
        ownerA.ownedStore.memberships.some(member => member.role === 'OWNER') && ownerB.ownedStore.memberships.some(member => member.role === 'OWNER') &&
        staffA?.memberships.some(member => member.storeId === ownerA.ownedStore.id && member.role === 'STAFF') && unassigned?.memberships.length === 0 &&
        (await db.product.count({ where: { sku: { startsWith: `${sku}-` }, storeId: { in: storeIds } } })) === 2 &&
        (await db.sale.count({ where: { storeId: { in: storeIds }, createdBy: actor } })) >= 4 &&
        (await db.expense.count({ where: { storeId: { in: storeIds }, note: expenseNote } })) === 3;
      if (!complete) throw new Error('This fixture tag is already present but incomplete; choose a new tag. Existing records were left unchanged.');
      printFixture(tag, emails, 'already present; no data changed');
      return;
    }

    const passwordHashes = await Promise.all(emailValues.map(() => hashPassword(password)));
    await db.$transaction(async tx => {
      const ownerA = await tx.user.create({ data: { email: emails.ownerA, passwordHash: passwordHashes[0] } });
      const ownerB = await tx.user.create({ data: { email: emails.ownerB, passwordHash: passwordHashes[1] } });
      const staffA = await tx.user.create({ data: { email: emails.staffA, passwordHash: passwordHashes[2] } });
      await tx.user.create({ data: { email: emails.unassigned, passwordHash: passwordHashes[3] } });

      const storeA = await tx.store.create({ data: {
        ownerId: ownerA.id, name: `QA Store A ${tag}`, businessType,
        settings: { create: { timezone: 'Asia/Ho_Chi_Minh', expiryWarningDays: null } },
        memberships: { create: { userId: ownerA.id, role: 'OWNER' } }
      } });
      const storeB = await tx.store.create({ data: {
        ownerId: ownerB.id, name: `QA Store B ${tag}`, businessType,
        settings: { create: { timezone: 'Asia/Ho_Chi_Minh', expiryWarningDays: 0 } },
        memberships: { create: { userId: ownerB.id, role: 'OWNER' } }
      } });
      await tx.storeUser.create({ data: { userId: staffA.id, storeId: storeA.id, role: 'STAFF' } });

      const productA = await tx.product.create({ data: { storeId: storeA.id, sku: `${sku}-A`, name: 'QA allocated sale', unit: 'piece', sellPrice: 100000 } });
      const productB = await tx.product.create({ data: { storeId: storeB.id, sku: `${sku}-B`, name: 'QA other-store sale', unit: 'piece', sellPrice: 80000 } });
      const batchA1 = await tx.stockBatch.create({ data: { productId: productA.id, receivedQty: new Prisma.Decimal('2'), availableQty: new Prisma.Decimal('0'), unitCost: 40000, receivedAt: new Date('2026-11-01T00:00:00.000Z') } });
      const batchA2 = await tx.stockBatch.create({ data: { productId: productA.id, receivedQty: new Prisma.Decimal('1'), availableQty: new Prisma.Decimal('0'), unitCost: 50000, receivedAt: new Date('2026-11-02T00:00:00.000Z') } });
      const batchB = await tx.stockBatch.create({ data: { productId: productB.id, receivedQty: new Prisma.Decimal('1'), availableQty: new Prisma.Decimal('0'), unitCost: 35000 } });

      await tx.sale.create({ data: {
        storeId: storeA.id, status: 'PAID', paymentMethod: 'CASH', netTotal: 300000, createdBy: actor, paidAt: periodStart,
        items: { create: { productId: productA.id, quantity: new Prisma.Decimal('3'), sellPriceSnapshot: 100000,
          batches: { create: [
            { batchId: batchA1.id, quantity: new Prisma.Decimal('2'), unitCostSnapshot: 40000 },
            { batchId: batchA2.id, quantity: new Prisma.Decimal('1'), unitCostSnapshot: 50000 }
          ] }
        } }
      } });
      await tx.sale.create({ data: { storeId: storeA.id, status: 'VOID', paymentMethod: 'CASH', netTotal: 900000, createdBy: actor, paidAt: new Date('2026-12-01T12:00:00.000Z') } });
      await tx.sale.create({ data: { storeId: storeB.id, status: 'PAID', paymentMethod: 'CASH', netTotal: 80000, createdBy: actor, paidAt: periodStart } });
      await tx.sale.create({ data: { storeId: storeA.id, status: 'PAID', paymentMethod: 'CASH', netTotal: 700000, createdBy: actor, paidAt: periodEnd } });

      await tx.expense.createMany({ data: [
        { storeId: storeA.id, category: 'Chi phí QA 20k', amountVnd: 20000n, expenseDate: new Date(`${periodDay}T00:00:00.000Z`), note: expenseNote },
        { storeId: storeA.id, category: 'Chi phí QA 30k', amountVnd: 30000n, expenseDate: new Date(`${periodDay}T00:00:00.000Z`), note: expenseNote },
        { storeId: storeB.id, category: 'Chi phí Store B QA', amountVnd: 70000n, expenseDate: new Date(`${periodDay}T00:00:00.000Z`), note: expenseNote }
      ] });
      await tx.taxArticle.create({ data: {
        title: articleTitle,
        content: 'Nội dung dữ liệu QA; không phải hướng dẫn thuế hoặc tư vấn pháp lý.',
        sourceUrl: null, reviewedOn: null
      } });
    });
    printFixture(tag, emails, 'created on the selected local database');
  } finally {
    await db.$disconnect();
  }
}

main().catch(error => {
  const known = [
    'Fixture creation is disabled in production.', 'Set DATABASE_URL to a dedicated local development database.',
    'DATABASE_URL is invalid.', 'Fixture creation requires loopback MySQL with a database name ending _dev or _development.',
    'Set TEST_DATABASE_URL to a dedicated loopback MySQL database with a name ending _test.',
    'Tests refuse non-loopback or non-test databases.', 'ORBIT_QA_FIXTURE_TARGET must be dev or test.',
    'Set ORBIT_QA_FIXTURE_PASSWORD to a local-only password for these accounts.',
    'ORBIT_QA_FIXTURE_TAG must be 3–36 letters, digits, or hyphens.',
    'ORBIT_FIXTURE_BUSINESS_TYPE must be an uppercase configured code.'
  ];
  const message = known.includes(error.message) || error.message.startsWith('This fixture tag is already present')
    ? error.message
    : 'Fixture creation failed; check that the selected local database has applied migrations and the fixture tag is unused.';
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
