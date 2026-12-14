const { PrismaClient } = require('../backend/src/config/prisma');
const { createApp } = require('../backend/src/app');
const path = require('node:path');
function testDb() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('Set TEST_DATABASE_URL to a dedicated loopback MySQL database with a name ending _test.');
  const parsed = new URL(url);
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname) || !parsed.pathname.endsWith('_test')) throw new Error('Tests refuse non-loopback or non-test databases.');
  const schema = decodeURIComponent(parsed.pathname.slice(1)).toLowerCase();
  if (['orbit_manual_uat_test', 'orbit_migration_test'].includes(schema)) {
    throw new Error('Automated fixtures require a separate schema. This schema is reserved for interactive UAT or demo.');
  }
  return new PrismaClient({ datasources: { db: { url } } });
}
function taxArticleFixtures(db) {
  const ids = [];
  return {
    async create(data) {
      const article = await db.taxArticle.create({ data });
      ids.push(article.id);
      return article;
    },
    async cleanup() {
      if (ids.length) await db.taxArticle.deleteMany({ where: { id: { in: ids } } });
    }
  };
}
function localDevelopmentDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Set DATABASE_URL to a dedicated local development database.');
  let parsed;
  try { parsed = new URL(url); } catch { throw new Error('DATABASE_URL is invalid.'); }
  const database = decodeURIComponent(parsed.pathname.slice(1));
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname) || !/(?:^|_)(?:dev|development)$/i.test(database)) {
    throw new Error('Fixture creation requires loopback MySQL with a database name ending _dev or _development.');
  }
  return new PrismaClient({ datasources: { db: { url } } });
}
async function server(db, options = {}) {
  const app = createApp(db, { types: [{ code: 'TEST_ONLY', label: 'Loại hình kiểm thử' }],
    frontendDir: path.resolve(__dirname, '../frontend/dist'), ...options });
  const http = await new Promise(resolve => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
  const base = `http://127.0.0.1:${http.address().port}`;
  return { base, close: () => new Promise(resolve => http.close(resolve)),
    request: async (path, method = 'GET', body, cookie, extra = {}) => {
      const response = await fetch(`${base}/api/${path}`, { method, headers: { 'Content-Type': 'application/json', 'X-Orbit-Request': '1', ...(cookie ? { Cookie: cookie } : {}), ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: response.status, body: response.status === 204 ? null : await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0], headers: response.headers };
    }
  };
}
function capture(page, options) {
  const prefix = process.env.ORBIT_QA_SCREENSHOT_PREFIX;
  if (!prefix || require('node:path').basename(options.path).startsWith(prefix)) return page.screenshot(options);
}
module.exports = { testDb, taxArticleFixtures, localDevelopmentDb, server, capture };
