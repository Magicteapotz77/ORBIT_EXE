const { PrismaClient } = require('@prisma/client');
const { createApp } = require('./app');

if (require.main === module) {
  const prisma = new PrismaClient();
  const app = createApp(prisma);
  const port = Number(process.env.PORT ?? 3000);
  const server = app.listen(port, process.env.HOST || '127.0.0.1', () => console.log(`Orbit Retail running on port ${server.address().port}`));
  const shutdown = () => server.close(() => prisma.$disconnect().finally(() => process.exit(0)));
  process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);
}

module.exports = { createApp };
