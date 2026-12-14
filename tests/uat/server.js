const { createApp } = require('../../backend/src/app');
const { PrismaClient } = require('../../backend/src/config/prisma');
const path = require('node:path');
const { uatConnection, uatTypes } = require('./settings');

const { base, databaseUrl } = uatConnection();
const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
process.env.NODE_ENV = 'development';
process.env.APP_ORIGIN = base.origin;
const http = createApp(prisma, { types: uatTypes, ttlHours: 8, frontendDir: path.resolve(__dirname, '../../frontend/dist') })
  .listen(Number(base.port), '127.0.0.1', () => console.log(`UAT listening on ${base.origin}`));
process.on('SIGINT', () => http.close(() => prisma.$disconnect()));
