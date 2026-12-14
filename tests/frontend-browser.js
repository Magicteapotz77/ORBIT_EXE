const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('@playwright/test');
const { testDb, taxArticleFixtures, server, capture } = require('./helpers');
const { hashPassword } = require('../backend/src/middlewares/auth');

test('all 17 SCR variants, shared architecture and retained retail UI workflows', async t => {
  const db = testDb(), app = await server(db);
  const articles = taxArticleFixtures(db);
  let browser;
  t.after(async () => {
    try { await articles.cleanup(); }
    finally { await browser?.close(); await app.close(); await db.$disconnect(); }
  });
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const tag = `${Date.now()}-${process.pid}`, password = 'frontend-test-only';
  const ownerEmail = `frontend-${tag}@example.test`, staffEmail = `frontend-staff-${tag}@example.test`, unassignedStaffEmail = `frontend-unassigned-${tag}@example.test`;
  const registered = await app.request('auth/register', 'POST', { email: ownerEmail, password, storeName: 'ORBIT • Cửa hàng kiểm thử', businessType: 'TEST_ONLY' });
  assert.equal(registered.status, 201);
  const ownerLogin = await app.request('auth/login', 'POST', { email: ownerEmail, password });
  assert.equal(ownerLogin.status, 200);
  const cookie = ownerLogin.cookie, ownerIdentity = ownerLogin.body;
  const categories = [];
  for (const name of ['Đồ uống', 'Bánh kẹo', 'Gia vị & Đồ khô', 'Nông sản']) categories.push((await app.request('categories', 'POST', { name }, cookie)).body);
  const names = ['Sữa tươi ít đường 1L', 'Bánh quy Vani 133g', 'Nước ngọt lon 320ml', 'Nước mắm 900ml', 'Dầu ăn 1L', 'Gạo thơm túi 5kg', 'Nước ép cam 1L', 'Trà xanh 500ml', 'Mì ăn liền', 'Đường tinh luyện 1kg'];
  const products = [];
  for (let i = 0; i < names.length; i++) {
    const product = (await app.request('products', 'POST', { sku: `QA-${String(i + 1).padStart(3, '0')}`, name: names[i], unit: i === 5 ? 'Túi' : 'Hộp', sellPrice: 12000 + i * 5000, categoryId: categories[i % 4].id }, cookie)).body;
    assert(product.id); products.push(product);
    assert.equal((await app.request('batches', 'POST', { productId: product.id, quantity: 20 + i * 3, unitCost: 6000 + i * 2000 }, cookie)).status, 200);
  }
  const customer = (await app.request('customers', 'POST', { name: 'Khách hàng kiểm thử', phone: '0900000000' }, cookie)).body;
  for (let i = 0; i < 3; i++) assert.equal((await app.request('sales', 'POST', { items: [{ productId: products[i].id, quantity: 1 }], customerId: customer.id, paymentMethod: i % 2 ? 'TRANSFER' : 'CASH' }, cookie)).status, 200);
  const staff = await db.user.create({ data: { email: staffEmail, passwordHash: await hashPassword(password) } });
  await db.storeUser.create({ data: { userId: staff.id, storeId: ownerIdentity.store.id, role: 'STAFF' } });
  await db.user.create({ data: { email: unassignedStaffEmail, passwordHash: await hashPassword(password) } });
  const taxArticleNull = await articles.create({
    title: `SCR16 ${tag} metadata chưa có`, content: 'Dòng tiếng Việt một.\nDòng hai có ký tự <b>hiển thị nguyên văn</b>.\nDòng cuối.', reviewedOn: null, sourceUrl: null
  });
  const taxArticleUnsafe = await articles.create({
    title: `SCR16 ${tag} URL không hợp lệ`, content: 'Bài viết kiểm thử trung tính.', reviewedOn: null, sourceUrl: 'javascript:alert(1)'
  });
  const taxArticleValid = await articles.create({
    title: `SCR16 ${tag} nguồn hợp lệ`, content: 'Nội dung kiểm thử trung tính có nguồn.', reviewedOn: new Date('2026-12-01T00:00:00.000Z'), sourceUrl: 'https://example.test/reference'
  });

  const screenshots = 'test-results/frontend/screens'; fs.mkdirSync(screenshots, { recursive: true });
  const owner = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const staffContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const guest = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const ownerAuth = await owner.request.post(`${app.base}/api/auth/login`, { headers: { 'X-Orbit-Request': '1' }, data: { email: ownerEmail, password } }); assert.equal(ownerAuth.status(), 200);
  const staffAuth = await staffContext.request.post(`${app.base}/api/auth/login`, { headers: { 'X-Orbit-Request': '1' }, data: { email: staffEmail, password } }); assert.equal(staffAuth.status(), 200);
  const page = await owner.newPage(), staffPage = await staffContext.newPage(), guestPage = await guest.newPage();
  const pageErrors = [], consoleErrors = [], rows = [];
  const missingArticleUrl = `${app.base}/api/tax-articles/2147483647`;
  for (const p of [page, staffPage, guestPage]) {
    p.on('pageerror', e => pageErrors.push(e.message));
    p.on('console', m => {
      if (m.type() !== 'error') return;
      if (p === page && m.location().url === missingArticleUrl && /Failed to load resource.*status of 404/.test(m.text())) return;
      if (!/Failed to load resource.*(?:status of (?:401|403|503)|net::ERR_FAILED)/.test(m.text())) consoleErrors.push(m.text());
    });
  }
  async function ready(p, id) {
    if (id.startsWith('SCR03')) await p.locator('#dashboard-data .tiles').waitFor();
    else if (id === 'SCR01' || id === 'SCR02') await p.locator('#access-form').waitFor();
    else await p.locator(`[data-screen="${id}"]:not([data-load-state="loading"])`).waitFor();
    if (id === 'SCR05' && p === page) await p.locator('.sale-detail-head').waitFor();
    await p.evaluate(() => document.fonts.ready);
  }
  async function verifyLayout(p, label, mobile) {
    assert.equal(await p.locator('main').count(), 1, label);
    assert(await p.locator('#main h1').count() >= 1, `${label}: page title missing`);
    assert(!/Chức năng này chưa được kết nối trong phiên bản hiện tại|Coming Soon/i.test(await p.locator('main').textContent()), label);
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${label}: horizontal page overflow`);
    if (await p.locator('.topbar').count()) {
      const header = await p.locator('.topbar').boundingBox(), main = await p.locator('main').boundingBox();
      assert(main.y >= header.y + header.height - 1, `${label}: header overlaps page`);
      if (mobile) assert.equal(await p.locator('#menu').getAttribute('aria-expanded'), 'false');
    }
  }
  const variants = [
    { id: 'SCR01', hash: 'register', page: guestPage }, { id: 'SCR02', hash: 'login', page: guestPage },
    { id: 'SCR03-owner', hash: 'SCR03-owner', page }, { id: 'SCR03-staff', hash: 'SCR03-staff', page: staffPage },
    ...Array.from({ length: 13 }, (_, i) => ({ id: `SCR${String(i + 4).padStart(2, '0')}`, hash: `SCR${String(i + 4).padStart(2, '0')}`, page }))
  ];
  for (const variant of variants) await t.test(`${variant.id}: desktop and mobile visual coverage`, async () => {
    const p = variant.page;
    for (const mobile of [false, true]) {
      await p.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 });
      await p.goto(`${app.base}/#${variant.hash}`); await ready(p, variant.id);
      if (mobile && await p.locator('#sidebar').count()) await p.waitForFunction(() => getComputedStyle(document.querySelector('#sidebar')).transform === 'matrix(1, 0, 0, 1, -246, 0)');
      await verifyLayout(p, variant.id, mobile);
      await capture(p, { path: `${screenshots}/${variant.id}-${mobile ? 'mobile' : 'desktop'}.png`, fullPage: true, animations: 'disabled' });
    }
    rows.push({ screen: variant.id, desktop: 'PASS', mobile: 'PASS', route: `#${variant.hash}` });
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await t.test('sidebar navigation reaches every authorized module without duplicate layouts', async () => {
    await page.goto(`${app.base}/#dashboard`); await ready(page, 'SCR03-owner');
    for (let n = 4; n <= 16; n++) {
      const id = `SCR${String(n).padStart(2, '0')}`;
      await page.locator(`#sidebar a[href="#${id}"]`).click(); await ready(page, id);
      assert.equal(await page.locator('#sidebar').count(), 1); assert.equal(await page.locator('.topbar').count(), 1);
      assert.equal(await page.locator('#sidebar a[aria-current="page"]').getAttribute('href'), `#${id}`);
    }
  });
  await t.test('SCR16 loads shared articles, preserves plain text, validates links, and retries', async () => {
    await guestPage.goto(`${app.base}/#SCR16`);
    await guestPage.waitForURL('**/#login');
    await page.goto(`${app.base}/#SCR16`);
    await ready(page, 'SCR16');
    let finishList;
    const delay = new Promise(resolve => { finishList = resolve; });
    await page.route('**/api/tax-articles', async route => {
      await delay;
      await route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"Injected list failure"}' });
    }, { times: 1 });
    await page.reload();
    try { await page.locator('[data-screen="SCR16"][data-load-state="loading"]').waitFor(); }
    finally { finishList(); }
    await page.locator('[data-load-state="error"]').waitFor();
    await page.locator('#screen-retry').click();
    await page.locator(`[data-article-id="${taxArticleNull.id}"]`).waitFor();
    await page.unroute('**/api/tax-articles');

    await page.route('**/api/tax-articles', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"items":[]}' }), { times: 1 });
    await page.reload();
    await page.getByText('Chưa có bài viết tham khảo', { exact: true }).waitFor();
    await page.unroute('**/api/tax-articles');

    await page.reload(); await ready(page, 'SCR16');
    assert.equal(await page.getByRole('heading', { name: 'Thư viện tham khảo thuế', exact: true }).count(), 1);
    await page.locator('#tax-search').fill('Chủ đề không có trong thư viện');
    await page.getByText('Không tìm thấy bài phù hợp.', { exact: true }).waitFor();
    await page.locator('#tax-search').clear();
    await page.locator('#tax-search').pressSequentially('SCR16');
    assert.equal(await page.locator('#tax-search').inputValue(), 'SCR16');
    await page.locator('#tax-search').fill(taxArticleNull.title);
    await page.locator(`[data-article-id="${taxArticleNull.id}"]`).click();
    const content = page.locator('.tax-article-content');
    await content.waitFor();
    assert.equal(await content.textContent(), 'Dòng tiếng Việt một.\nDòng hai có ký tự <b>hiển thị nguyên văn</b>.\nDòng cuối.');
    assert.equal(await content.locator('b').count(), 0);
    assert.equal(await content.evaluate(node => getComputedStyle(node).whiteSpace), 'pre-wrap');
    assert.equal(await page.getByRole('button', { name: 'Tải cẩm nang PDF' }).count(), 0, 'SCR16 must omit unavailable PDF action');
    for (const label of ['Phạm vi áp dụng', 'Thời hạn & hồ sơ', 'Bảng so sánh & tài liệu liên quan']) {
      assert.equal(await page.getByRole('heading', { name: label }).count(), 0, label);
    }
    assert.equal(await page.locator('.tax-article-metadata').count(), 0, 'Omit metadata when no field has a value');
    assert.equal(await page.locator('.tax-article-metadata a').count(), 0);

    await page.locator('#tax-search').fill(taxArticleUnsafe.title);
    await page.locator(`[data-article-id="${taxArticleUnsafe.id}"]`).click();
    await page.getByText('Nguồn không khả dụng.', { exact: true }).waitFor();
    assert.equal(await page.locator('.tax-article-metadata a').count(), 0);

    let detailRequests = 0;
    const detailRoute = `**/api/tax-articles/${taxArticleValid.id}`;
    await page.route(detailRoute, async route => {
      if (++detailRequests === 1) await route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"Injected detail failure"}' });
      else await route.continue();
    });
    await page.locator('#tax-search').fill(taxArticleValid.title);
    await page.locator(`[data-article-id="${taxArticleValid.id}"]`).click();
    await page.getByText('Không thể tải bài viết', { exact: true }).waitFor();
    await page.locator('[data-detail-retry]').click();
    const sourceLink = page.locator('.tax-article-metadata a');
    await sourceLink.waitFor();
    assert.equal(await sourceLink.getAttribute('href'), 'https://example.test/reference');
    assert.equal(await sourceLink.getAttribute('target'), '_blank');
    assert.equal(await sourceLink.getAttribute('rel'), 'noopener noreferrer');
    assert.equal(await page.locator('.tax-article-metadata time').getAttribute('datetime'), '2026-12-01');
    await page.unroute(detailRoute);

    await page.route('**/api/tax-articles', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [{ id: 2147483647, title: 'Bài viết đã bị gỡ', reviewedOn: null }] }) }), { times: 1 });
    await page.route(missingArticleUrl, route => route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"Not found"}' }), { times: 1 });
    await page.reload();
    await page.locator('[data-article-id="2147483647"]').click();
    await page.getByText('Bài viết không tồn tại', { exact: true }).waitFor();
    await page.unroute('**/api/tax-articles'); await page.unroute(missingArticleUrl);
  });
  await t.test('SCR11 loads the chosen day, retries errors, and replaces the KPI when the period changes', async () => {
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    await page.route('**/api/reports/revenue?*', route => route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"Injected revenue failure"}' }), { times: 1 });
    await page.goto(`${app.base}/#SCR11`);
    await page.locator('[data-load-state="error"]').waitFor();
    await page.locator('#screen-retry').click(); await ready(page, 'SCR11');
    const actual = await app.request(`reports/revenue?from=${day}&to=${day}`, 'GET', undefined, cookie);
    assert.equal(actual.status, 200);
    const revenueKpi = page.locator('.metric').filter({ hasText: 'TỔNG DOANH THU THỰC NHẬN' }).locator('strong');
    assert.equal((await revenueKpi.textContent()).trim(), `${BigInt(actual.body.revenue).toLocaleString('vi-VN')} VNĐ`);
    assert.match(await page.locator('.metric').filter({ hasText: 'TỔNG DOANH THU THỰC NHẬN' }).textContent(), new RegExp(day));
    await page.unroute('**/api/reports/revenue?*');

    await page.locator('#revenue-from').fill('2000-01-01');
    await page.locator('#revenue-to').fill('2000-01-01');
    await page.locator('#revenue-from').dispatchEvent('change');
    await page.locator('#revenue-to').dispatchEvent('change');
    await page.getByText('0 VNĐ', { exact: true }).first().waitFor();
    const empty = await app.request('reports/revenue?from=2000-01-01&to=2000-01-01', 'GET', undefined, cookie);
    assert.equal(empty.body.revenue, '0');
    assert.match(await page.locator('.metric').filter({ hasText: 'TỔNG DOANH THU THỰC NHẬN' }).textContent(), /2000-01-01/);
  });
  await t.test('catalog/category/customer modals save through the real existing APIs', async () => {
    await page.goto(`${app.base}/#SCR06`); await ready(page, 'SCR06');
    await page.locator('#categories').click(); await page.locator('dialog #categoryName').fill('Danh mục từ giao diện');
    await capture(page, { path: `${screenshots}/SCR06-category-modal.png`, fullPage: true });
    await page.locator('dialog button[type="submit"]').click(); await page.locator('dialog').waitFor({ state: 'detached' }); await ready(page, 'SCR06');
    await page.locator('#add-product').click();
    await page.locator('dialog #sku').fill('QA-UI'); await page.locator('dialog #name').fill('Sản phẩm từ giao diện'); await page.locator('dialog #unit').fill('Gói'); await page.locator('dialog #sellPrice').fill('25000');
    await capture(page, { path: `${screenshots}/SCR06-product-drawer.png`, fullPage: true });
    await page.locator('dialog button[type="submit"]').click(); await page.locator('dialog').waitFor({ state: 'detached' }); await ready(page, 'SCR06');
    const newProducts = (await app.request('products', 'GET', undefined, cookie)).body; assert(newProducts.some(p => p.sku === 'QA-UI'));
    await page.locator('#screen-search').fill('QA-UI'); await page.getByText('Sản phẩm từ giao diện', { exact: true }).waitFor();
    assert.equal(await page.locator('.data-table tbody tr').count(), 1);
    await page.locator('[data-edit]').click(); await page.locator('dialog #sellPrice').fill('26000'); await page.locator('dialog button[type="submit"]').click(); await page.locator('dialog').waitFor({ state: 'detached' });
    await page.goto(`${app.base}/#SCR10`); await ready(page, 'SCR10'); await page.locator('#add-customer').click(); await page.locator('dialog #name').fill('Khách hàng từ giao diện');
    await capture(page, { path: `${screenshots}/SCR10-customer-modal.png`, fullPage: true });
    await page.locator('dialog button[type="submit"]').click(); await page.locator('dialog').waitFor({ state: 'detached' }); await ready(page, 'SCR10');
    assert((await app.request('customers', 'GET', undefined, cookie)).body.some(c => c.name === 'Khách hàng từ giao diện' && c.phone === null));
  });
  await t.test('stock receipt and adjustment forms preserve real inventory transactions', async () => {
    const product = products[0];
    await page.goto(`${app.base}/#SCR07`); await ready(page, 'SCR07'); await page.locator('#productId').selectOption(String(product.id)); await page.locator('#quantity').fill('5'); await page.locator('#unitCost').fill('6000');
    assert.match(await page.locator('#receipt-total').textContent(), /30.000/);
    await page.locator('#receive-form button[type="submit"]').click(); await page.locator('#screen-feedback.success').waitFor();
    const batches = (await app.request('batches', 'GET', undefined, cookie)).body, batch = batches.find(b => b.productId === product.id);
    assert.equal(batch.availableQty, '5');
    await page.goto(`${app.base}/#SCR09`); await ready(page, 'SCR09'); await page.locator('#productId').selectOption(String(product.id)); await page.locator('#batchId').selectOption(String(batch.id)); await page.locator('#amount').fill('1'); await page.locator('#reason').fill('Kiểm kê qua giao diện');
    assert.equal(await page.locator('#new-stock').textContent(), '4');
    await page.locator('#adjustment-form button[type="submit"]').click(); await page.locator('#screen-feedback.success').waitFor();
    assert.equal((await db.stockBatch.findUnique({ where: { id: batch.id } })).availableQty.toString(), '4');
  });
  await t.test('checkout shows success only after a real commit and opens real sale detail', async () => {
    await page.goto(`${app.base}/#SCR04`); await ready(page, 'SCR04'); await page.locator(`[data-add="${products[0].id}"]`).click(); await page.locator('#customer-cash').fill('50000'); await page.locator('#pay').click(); await page.locator('#confirm-payment').click();
    await page.getByText('Thanh toán hoàn tất', { exact: true }).waitFor();
    await capture(page, { path: `${screenshots}/SCR04-receipt-modal.png`, fullPage: true });
    await page.locator('#open-sale').click(); await ready(page, 'SCR05'); await page.locator('.sale-detail-head').waitFor();
    assert.match(await page.locator('.sale-detail-head').textContent(), /Hóa đơn/);
    assert.equal((await app.request('sales', 'GET', undefined, cookie)).body.length, 4);
  });
  await t.test('unknown checkout result blocks retries and persists until explicit reconciliation', async () => {
    await page.goto(`${app.base}/#SCR04`); await ready(page, 'SCR04'); await page.locator(`[data-add="${products[1].id}"]`).click(); await page.locator('#customer-cash').fill('50000');
    await page.route('**/api/sales', route => route.abort('failed'), { times: 1 });
    await page.locator('#pay').click(); await page.locator('#confirm-payment').click(); await page.getByText('Chưa xác định kết quả giao dịch trước', { exact: true }).waitFor();
    assert(await page.locator('#pay').isDisabled());
    await page.reload(); await ready(page, 'SCR04'); assert(await page.locator('#pay').isDisabled());
    await page.locator('#reconcile-checkout').click(); await page.locator('#confirm-reconcile').click(); await ready(page, 'SCR04'); assert.equal(await page.locator('#reconcile-checkout').count(), 0);
  });
  await t.test('pending checkout stays locked after dismissing the dialog and rejects a malformed success response', async () => {
    const submitted = Promise.withResolvers();
    const reply = Promise.withResolvers();
    let requests = 0;
    const respond = async route => {
      requests++;
      submitted.resolve();
      await reply.promise;
      await route.fulfill({ status: 200, json: { status: 'PAID' } });
    };
    await page.goto(`${app.base}/#SCR04`); await ready(page, 'SCR04');
    await page.locator(`[data-add="${products[1].id}"]`).click();
    await page.locator('#customer-cash').fill('50000');
    await page.route('**/api/sales', respond, { times: 1 });
    try {
      await page.locator('#pay').click(); await page.locator('#confirm-payment').click();
      await submitted.promise;
      await page.keyboard.press('Escape');
      await page.locator('dialog').waitFor({ state: 'detached' });
      assert(await page.locator('#pay').isDisabled());
      await page.locator('#sidebar a[href="#SCR06"]').click(); await ready(page, 'SCR06');
      await page.locator('#sidebar a[href="#SCR04"]').click();
      await page.getByText('Đang ghi nhận giao dịch', { exact: true }).waitFor();
      assert(await page.locator('#pay').isDisabled());
      assert.equal(await page.locator('#reconcile-checkout').count(), 0);
    } finally {
      reply.resolve();
    }
    await ready(page, 'SCR04');
    await page.getByText('Chưa xác định kết quả giao dịch trước', { exact: true }).waitFor();
    assert(await page.locator('#pay').isDisabled());
    assert.equal(await page.getByText('Thanh toán hoàn tất', { exact: true }).count(), 0);
    assert.equal(requests, 1);
    assert.equal((await app.request('sales', 'GET', undefined, cookie)).body.length, 4);
    await page.locator('#reconcile-checkout').click(); await page.locator('#confirm-reconcile').click(); await ready(page, 'SCR04');
  });
  await t.test('loading, error retry, empty search and pagination states', async () => {
    await page.route('**/api/products', async route => { await new Promise(resolve => setTimeout(resolve, 400)); await route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"Test unavailable"}' }); }, { times: 1 });
    await page.goto(`${app.base}/#SCR06`); await page.locator('.skeleton-rows').waitFor(); await page.locator('[data-load-state="error"]').waitFor();
    await capture(page, { path: `${screenshots}/SCR06-error.png`, fullPage: true });
    await page.locator('#screen-retry').click(); await ready(page, 'SCR06');
    await page.locator('[data-page="next"]').click(); assert.match(await page.locator('.pagination').textContent(), /Trang 2/);
    await page.locator('#screen-search').fill('NO-SUCH-PRODUCT'); await page.getByText('Chưa có dữ liệu', { exact: true }).waitFor();
    assert.equal(await page.locator('[data-page="next"]').isDisabled(), true);
    await capture(page, { path: `${screenshots}/SCR06-empty.png`, fullPage: true });
  });
  await t.test('SCR13 retries an API failure and ignores an older period response', async () => {
    const oldRequestStarted = Promise.withResolvers(), releaseOldRequest = Promise.withResolvers(), oldRequestFinished = Promise.withResolvers();
    let reportRequests = 0;
    await page.route('**/api/reports/profit?*', async route => {
      reportRequests++;
      const params = new URL(route.request().url()).searchParams;
      const from = params.get('from'), to = params.get('to');
      if (reportRequests === 1) {
        await route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"Injected report failure"}' });
        return;
      }
      if (to === '2030-01-01' && from !== '2030-01-01') {
        oldRequestStarted.resolve();
        await releaseOldRequest.promise;
        try { await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ revenue: '100', cogs: '0.000', expenses: '0', estimatedProfit: '100.000', empty: false }) }); }
        catch { /* The period change aborts this older request. */ }
        oldRequestFinished.resolve();
        return;
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
        period: { from, to, timezone: 'Asia/Ho_Chi_Minh' }, revenue: '200', cogs: '0.000', expenses: '0', estimatedProfit: '200.000', empty: false
      }) });
    });
    await page.goto(`${app.base}/#SCR13`);
    await page.locator('[data-load-state="error"]').waitFor();
    await page.locator('#screen-retry').click();
    await page.getByText('200 VNĐ', { exact: true }).first().waitFor();

    await page.locator('#profit-to').fill('2030-01-01');
    await oldRequestStarted.promise;
    await page.locator('#profit-from').fill('2030-01-01');
    await page.getByText('200 VNĐ', { exact: true }).first().waitFor();
    releaseOldRequest.resolve();
    await oldRequestFinished.promise;
    assert.equal(reportRequests, 4);
    assert.equal(await page.locator('.profit-equation').getByText('200 VNĐ', { exact: true }).count(), 2);
    assert.equal(await page.getByText('100 VNĐ', { exact: true }).count(), 0);
    await page.unroute('**/api/reports/profit?*');
  });
  await t.test('expense form preserves failed input and persists exact amounts through create, edit and reload', async () => {
    await page.goto(`${app.base}/#SCR12`); await ready(page, 'SCR12');
    const expenseDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    await page.locator('#expense-category').fill('UI test expense'); await page.locator('#expense-amount').fill('9007199254740993');
    await page.locator('#expense-date').fill(expenseDay); await page.locator('#expense-note').fill('created by real UI');
    const expensePattern = /\/api\/expenses(?:\?.*)?$/;
    await page.route(expensePattern, async route => {
      if (route.request().method() === 'POST') await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Injected save failure' }) });
      else await route.continue();
    }, { times: 1 });
    await page.getByRole('button', { name: 'Lưu khoản chi', exact: true }).click();
    await page.getByText('Injected save failure', { exact: true }).waitFor();
    assert.equal(await page.locator('#expense-category').inputValue(), 'UI test expense');
    assert.equal(await page.locator('#expense-amount').inputValue(), '9007199254740993');
    await page.unroute(expensePattern);
    await page.getByRole('button', { name: 'Lưu khoản chi', exact: true }).click();
    await page.getByText('UI test expense', { exact: true }).waitFor();
    let expense = (await app.request(`expenses?from=${expenseDay.slice(0, 7)}-01&to=${expenseDay}`, 'GET', undefined, cookie)).body.items.find(row => row.category === 'UI test expense');
    assert(expense); assert.equal(expense.amountVnd, '9007199254740993');
    const editExpense = page.locator(`[data-edit-expense="${expense.id}"]`);
    await editExpense.click();
    assert.equal(await page.locator('#expense-category').inputValue(), 'UI test expense');
    assert.equal(await page.locator('#expense-amount').inputValue(), '9007199254740993');
    await page.locator('#cancel-expense-edit').click();
    assert.equal(await page.locator('#expense-category').inputValue(), '');
    await editExpense.click();
    await page.locator('#expense-category').fill('UI test expense edited'); await page.locator('#expense-amount').fill('9223372036854775807');
    const expenseById = `**/api/expenses/${expense.id}`;
    await page.route(expenseById, async route => {
      assert.equal(route.request().method(), 'PUT');
      await route.fulfill({ status: 503, json: { error: 'Injected edit failure' } });
    }, { times: 1 });
    await page.getByRole('button', { name: 'Lưu khoản chi', exact: true }).click();
    await page.getByText('Injected edit failure', { exact: true }).waitFor();
    assert.equal(await page.locator('#expense-category').inputValue(), 'UI test expense edited');
    assert.equal(await page.locator('#expense-amount').inputValue(), '9223372036854775807');
    await page.getByRole('button', { name: 'Lưu khoản chi', exact: true }).click();
    await page.getByText('UI test expense edited', { exact: true }).waitFor();
    await page.reload(); await ready(page, 'SCR12');
    await page.getByText('UI test expense edited', { exact: true }).waitFor();
    expense = (await app.request(`expenses?from=${expenseDay.slice(0, 7)}-01&to=${expenseDay}`, 'GET', undefined, cookie)).body.items.find(row => row.id === expense.id);
    assert.equal(expense.amountVnd, '9223372036854775807');
  });
  await t.test('SCR14 saves supported store settings, updates the shell and survives reload', async () => {
    await page.goto(`${app.base}/#SCR14`); await ready(page, 'SCR14');
    const updatedName = `ORBIT updated ${tag}`;
    await page.locator('#storeName').fill(updatedName);
    await page.locator('#businessType').selectOption('TEST_ONLY');
    await page.locator('#expiryWarningDays').fill('0');
    await page.route('**/api/store/settings', async route => {
      if (route.request().method() === 'PUT') await route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"Injected settings save failure"}' });
      else await route.continue();
    }, { times: 1 });
    await page.locator('#save-settings').click();
    await page.getByText('Injected settings save failure', { exact: true }).waitFor();
    assert.equal(await page.locator('#storeName').inputValue(), updatedName);
    assert.equal(await page.locator('#expiryWarningDays').inputValue(), '0');
    await page.unroute('**/api/store/settings');
    await page.locator('#save-settings').click();
    await page.waitForFunction(name => document.querySelector('.store-heading strong')?.textContent === name, updatedName);
    let saved = await app.request('store/settings', 'GET', undefined, cookie);
    assert.equal(saved.body.name, updatedName); assert.equal(saved.body.expiryWarningDays, 0);

    await page.locator('#storeName').fill('Unsaved edit');
    await page.locator('#reset-settings').click();
    assert.equal(await page.locator('#storeName').inputValue(), updatedName);
    await page.reload(); await ready(page, 'SCR14');
    assert.equal(await page.locator('#storeName').inputValue(), updatedName);
    assert.equal(await page.locator('#expiryWarningDays').inputValue(), '0');
    await page.goto(`${app.base}/#dashboard`); await ready(page, 'SCR03-owner');
    assert.equal((await page.locator('.store-card strong').textContent()).trim(), updatedName);
  });
  await t.test('SCR15 lists store staff, links an existing user, and toggles membership status', async () => {
    await page.goto(`${app.base}/#SCR14`); await ready(page, 'SCR14'); assert.equal(await page.locator('#save-settings').isDisabled(), false);
    await page.goto(`${app.base}/#SCR15`); await ready(page, 'SCR15');
    assert.equal(await page.locator('.data-table tbody').getByText(ownerEmail).count(), 0);
    await page.locator('#add-staff').click();
    await page.locator('#staff-email').fill(unassignedStaffEmail);
    assert(await page.getByText('Tài khoản phải tồn tại trước', { exact: false }).count() > 0);
    await capture(page, { path: `${screenshots}/SCR15-add-existing-user.png`, fullPage: true });
    await page.locator('#staff-form [type="submit"]').click(); await page.locator('#screen-dialog').waitFor({ state: 'detached' });
    await page.getByText(unassignedStaffEmail, { exact: true }).waitFor();
    let membership = (await app.request('staff', 'GET', undefined, cookie)).body.items.find(row => row.user.email === unassignedStaffEmail);
    assert(membership); assert.equal(membership.role, 'STAFF');
    let staffRow = page.locator('.data-table tbody tr').filter({ hasText: unassignedStaffEmail });
    await staffRow.locator(`[data-staff-id="${membership.id}"]`).click();
    await staffRow.getByText('Đã tắt', { exact: true }).waitFor();
    await staffRow.locator(`[data-staff-id="${membership.id}"]`).click();
    await staffRow.getByText('Hoạt động', { exact: true }).waitFor();
  });
  await t.test('staff only receives authorized data and all owner deep links remain denied', async () => {
    for (const id of ['SCR04', 'SCR05', 'SCR06', 'SCR08', 'SCR10']) {
      await staffPage.goto(`${app.base}/#${id}`); await ready(staffPage, id);
      assert.equal(await staffPage.locator('#add-product,#add-customer,[data-edit]').count(), 0);
    }
    const batches = await staffContext.request.get(`${app.base}/api/batches`); assert(!JSON.stringify(await batches.json()).includes('unitCost'));
    const dashboard = await staffContext.request.get(`${app.base}/api/dashboard`); assert.equal((await dashboard.json()).finance, undefined);
    for (const id of ['SCR07', 'SCR09', 'SCR11', 'SCR12', 'SCR13', 'SCR14', 'SCR15', 'SCR16']) {
      await staffPage.goto(`${app.base}/#${id}`); await staffPage.getByText('Bạn không có quyền truy cập trang này', { exact: true }).waitFor();
      assert.equal(await staffPage.locator(`[data-screen="${id}"]`).count(), 0);
    }
  });
  assert.deepEqual(pageErrors, []); assert.deepEqual(consoleErrors, []);
  fs.writeFileSync('test-results/frontend/coverage.json', JSON.stringify({ rows, pageErrors, consoleErrors, viewports: ['1440×1000', '390×844'], database: 'isolated loopback _test', generatedAt: new Date().toISOString() }, null, 2));
});
