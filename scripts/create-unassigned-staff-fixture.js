const { PrismaClient } = require('../backend/src/config/prisma');
const { credentials, hashPassword } = require('../backend/src/middlewares/auth');

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Fixture creation is disabled in production.');
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Set DATABASE_URL to a local development or test database.');
  let parsed;
  try { parsed = new URL(url); } catch { throw new Error('DATABASE_URL is invalid.'); }
  const database = decodeURIComponent(parsed.pathname.slice(1));
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname) || !/(?:^|_)(?:dev|development|test)$/i.test(database)) {
    throw new Error('Fixture creation requires loopback MySQL with a database name ending _dev, _development, or _test.');
  }
  const { email, password } = credentials({ email: process.env.ORBIT_FIXTURE_STAFF_EMAIL, password: process.env.ORBIT_FIXTURE_STAFF_PASSWORD });
  const db = new PrismaClient({ datasources: { db: { url } } });
  try {
    const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) throw new Error('That email already exists; choose a new fixture email.');
    const user = await db.user.create({ data: { email, passwordHash: await hashPassword(password) }, select: { id: true, email: true } });
    process.stdout.write(`Created unassigned test user ${user.email} (User #${user.id}); it has no store or membership.\n`);
  } finally { await db.$disconnect(); }
}

main().catch(error => {
  const known = ['Fixture creation is disabled in production.', 'Set DATABASE_URL to a local development or test database.', 'DATABASE_URL is invalid.', 'Fixture creation requires loopback MySQL with a database name ending _dev, _development, or _test.', 'That email already exists; choose a new fixture email.'];
  process.stderr.write(`${known.includes(error.message) ? error.message : 'Fixture creation failed. Check the local database and supplied fixture values.'}\n`);
  process.exitCode = 1;
});
