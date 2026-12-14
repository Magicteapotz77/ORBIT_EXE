const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
test('backend entry point and independently built frontend start without exposing legacy source', async t => {
  const child = spawn(process.execPath, ['backend/src/server.js'], { env: { ...process.env, PORT: '0', NODE_ENV: 'development', ORBIT_BUSINESS_TYPES: '[]' }, stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(() => child.kill());
  const port = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Startup timed out')), 10000);
    child.once('error', reject); child.once('exit', code => reject(new Error(`Server exited: ${code}`)));
    child.stdout.on('data', data => { const match = String(data).match(/running on port (\d+)/); if (match) { clearTimeout(timer); resolve(match[1]); } });
  });
  const root = `http://127.0.0.1:${port}`;
  const page = await fetch(root); assert.equal(page.status, 404);
  assert.match(fs.readFileSync('frontend/dist/index.html', 'utf8'), /type="module"[^>]+src="\/assets\/index-[^"]+\.js"/);
  assert.match(page.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  const legacy = await fetch(`${root}/legacy.html`);
  assert.equal(legacy.status, 404);
  assert.doesNotMatch(legacy.headers.get('content-security-policy'), /unsafe-inline/);
  const config = await fetch(`${root}/api/auth/config`); assert.deepEqual((await config.json()).businessTypes, []);
  assert.equal((await fetch(`${root}/api/products`)).status, 401);
});
