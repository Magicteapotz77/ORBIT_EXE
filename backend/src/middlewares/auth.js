const crypto = require('node:crypto');
const { promisify } = require('node:util');
const scrypt = promisify(crypto.scrypt);
const hashToken = token => crypto.createHash('sha256').update(token).digest('hex');
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `scrypt$${salt}$${(await scrypt(password, salt, 64)).toString('hex')}`;
}
async function verifyPassword(password, encoded) {
  const [algorithm, salt, hex] = (encoded || '').split('$');
  if (algorithm !== 'scrypt' || !salt || !/^[a-f0-9]{128}$/.test(hex || '')) return false;
  const actual = await scrypt(password, salt, 64);
  return crypto.timingSafeEqual(actual, Buffer.from(hex, 'hex'));
}
function businessTypes(value = process.env.ORBIT_BUSINESS_TYPES || '[]') {
  const rows = JSON.parse(value);
  if (!Array.isArray(rows) || rows.some(r => !r || typeof r.code !== 'string' || !/^[A-Z0-9_]{1,60}$/.test(r.code) || typeof r.label !== 'string' || !r.label.trim()) || new Set(rows.map(r => r.code)).size !== rows.length) throw new Error('Invalid ORBIT_BUSINESS_TYPES configuration');
  return rows;
}
function credentials(body) {
  body = body || {};
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190 || !password.trim() || Buffer.byteLength(password) > 1024) throw fail('Email hoặc mật khẩu không hợp lệ.');
  return { email, password };
}
function sessionToken(req) {
  const value = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('orbit_session='));
  const token = value?.slice('orbit_session='.length);
  return /^[a-f0-9]{64}$/.test(token || '') ? token : null;
}
const identity = m => ({ user: { id: m.user.id, email: m.user.email }, store: { id: m.store.id, name: m.store.name, businessType: m.store.businessType }, role: m.role });
function installAuth(app, db, options = {}) {
  const types = options.types || businessTypes();
  const ttl = Number(options.ttlHours ?? process.env.SESSION_TTL_HOURS ?? 8);
  if (!Number.isFinite(ttl) || ttl <= 0 || ttl > 24 * 365) throw new Error('Invalid SESSION_TTL_HOURS');
  const secure = process.env.NODE_ENV === 'production';
  if (secure && (!process.env.APP_ORIGIN || !/^https:\/\/[^/]+$/.test(process.env.APP_ORIGIN))) throw new Error('Production requires an exact HTTPS APP_ORIGIN');
  const cookieOptions = { httpOnly: true, secure, sameSite: 'strict', path: '/' };
  // Per-process bounded attempt window; use a shared limiter at multi-instance ingress.
  const attempts = new Map();
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const origin = process.env.APP_ORIGIN || `${req.protocol}://${req.get('host')}`;
      if (req.get('x-orbit-request') !== '1' || (req.get('origin') && req.get('origin') !== origin)) return res.status(403).json({ error: 'Yêu cầu không hợp lệ.' });
    }
    next();
  });
  app.use('/api/auth', (req, res, next) => {
    if (!['/login', '/register'].includes(req.path) || req.method !== 'POST') return next();
    const now = Date.now();
    for (const [key, value] of attempts) if (value.until < now) attempts.delete(key);
    const key = req.ip;
    const row = attempts.get(key) || { count: 0, until: now + 60000 };
    if (row.count >= 30 || (!attempts.has(key) && attempts.size >= 10000)) return res.status(429).set('Retry-After', '60').json({ error: 'Quá nhiều yêu cầu. Vui lòng thử lại sau.' });
    row.count++; attempts.set(key, row); next();
  });
  app.get('/api/auth/config', (req, res) => res.json({ businessTypes: types, passwordMaxBytes: 1024 }));
  app.post('/api/auth/register', wrap(async (req, res) => {
    const token = sessionToken(req);
    if (token) {
      const existing = await db.session.findUnique({ where: { tokenHash: hashToken(token) }, include: { membership: true } });
      if (existing?.membership.isActive && existing.expiresAt > new Date()) throw fail('Vui lòng kết thúc phiên hiện tại trước khi đăng ký.', 409);
    }
    const { email, password } = credentials(req.body);
    const name = typeof req.body.storeName === 'string' ? req.body.storeName.trim() : '';
    if (!name || name.length > 160) throw fail('Tên cửa hàng là bắt buộc (tối đa 160 ký tự).');
    if (!types.length) throw fail('Chưa cấu hình loại hình kinh doanh. Vui lòng liên hệ quản trị hệ thống.', 503);
    if (!types.some(t => t.code === req.body.businessType)) throw fail('Loại hình kinh doanh không hợp lệ.');
    const passwordHash = await hashPassword(password);
    try {
      await db.$transaction(async tx => {
        const user = await tx.user.create({ data: { email, passwordHash } });
        await tx.store.create({ data: { name, businessType: req.body.businessType, ownerId: user.id,
          settings: { create: {} }, memberships: { create: { userId: user.id, role: 'OWNER' } } } });
      });
    } catch (e) { if (e.code === 'P2002') throw fail('Email đã được sử dụng.', 409); throw e; }
    res.status(201).json({ message: 'Đăng ký thành công. Vui lòng đăng nhập.' });
  }));
  app.post('/api/auth/login', wrap(async (req, res) => {
    let data;
    const generic = () => fail('Email hoặc mật khẩu không đúng, hoặc tài khoản không có quyền truy cập.', 401);
    try { data = credentials(req.body); } catch { throw generic(); }
    const user = await db.user.findUnique({ where: { email: data.email } });
    // Fixed valid dummy encoding gives unknown emails the same KDF work.
    const valid = await verifyPassword(data.password, user?.passwordHash || `scrypt$00000000000000000000000000000000$${'0'.repeat(128)}`);
    if (!user || !valid) throw generic();
    const old = sessionToken(req);
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + ttl * 3600000);
    const membership = await db.$transaction(async tx => {
      // Membership changes lock this same User row, so login never observes a half-changed active-membership set.
      await tx.$queryRaw`SELECT id FROM \`User\` WHERE id = ${user.id} FOR UPDATE`;
      const memberships = await tx.storeUser.findMany({ where: { userId: user.id, isActive: true }, include: { user: true, store: true } });
      // Store selection for multiple memberships has no approved contract.
      const allowed = memberships.filter(m => ['OWNER', 'STAFF'].includes(m.role) && (m.role !== 'OWNER' || m.store.ownerId === user.id));
      if (allowed.length !== 1) throw generic();
      if (old) await tx.session.deleteMany({ where: { tokenHash: hashToken(old) } });
      await tx.session.create({ data: { tokenHash: hashToken(token), membershipId: allowed[0].id, expiresAt } });
      return allowed[0];
    });
    res.cookie('orbit_session', token, { ...cookieOptions, expires: expiresAt }).json(identity(membership));
  }));
  app.post('/api/auth/logout', wrap(async (req, res) => {
    const token = sessionToken(req);
    if (token) await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
    res.clearCookie('orbit_session', cookieOptions).status(204).end();
  }));
  const authenticate = wrap(async (req, res, next) => {
    const token = sessionToken(req);
    const session = token && await db.session.findUnique({ where: { tokenHash: hashToken(token) }, include: { membership: { include: { user: true, store: true } } } });
    const m = session?.membership;
    if (!m?.isActive || session.expiresAt <= new Date() || !['OWNER', 'STAFF'].includes(m.role) || (m.role === 'OWNER' && m.store.ownerId !== m.userId)) throw fail('Vui lòng đăng nhập để tiếp tục.', 401);
    req.auth = identity(m);
    next();
  });
  app.use('/api', authenticate);
  app.get('/api/auth/me', (req, res) => res.json(req.auth));
  return authenticate;
}
module.exports = { installAuth, hashPassword, verifyPassword, businessTypes, credentials, fail, wrap };
