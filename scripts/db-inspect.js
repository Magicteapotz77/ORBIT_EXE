const { PrismaClient } = require('@prisma/client');
const db = new PrismaClient();
db.$queryRawUnsafe('SELECT TABLE_NAME, TABLE_ROWS FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()')
  .then(rows => console.log(JSON.stringify(rows, (_, v) => typeof v === 'bigint' ? String(v) : v)))
  .catch(e => { console.error('Database inspection failed:', e.code || e.name, e.message.replace(/mysql:\/\/\S+/g, '<redacted>').replace(/`[^`]*`/g, '<redacted>')); process.exitCode = 1; })
  .finally(() => db.$disconnect());
