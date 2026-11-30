const { PrismaClient } = require('@prisma/client');
const { createApp } = require('../src/server');
function testDb() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('Set TEST_DATABASE_URL to a dedicated loopback MySQL database with a name ending _test.');
  const parsed = new URL(url);
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname) || !parsed.pathname.endsWith('_test')) throw new Error('Tests refuse non-loopback or non-test databases.');
  return new PrismaClient({ datasources: { db: { url } } });
}
async function server(db, options = {}) {
  const app = createApp(db, { types: [{ code: 'TEST_ONLY', label: 'Loại hình kiểm thử' }], ...options });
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
module.exports = { testDb, server, capture };
