const express = require('express');
const { installAuth, businessTypes } = require('./middlewares/auth');
const retail = require('./routes/retail');
const finance = require('./routes/finance');
const management = require('./routes/management');
const dashboard = require('./routes/dashboard');

function createApp(prisma, options = {}) {
  const app = express();
  const configuredBusinessTypes = options.types || businessTypes();
  app.disable('x-powered-by');
  app.enable('case sensitive routing');
  app.use((q, s, next) => {
    s.set('X-Content-Type-Options', 'nosniff');
    s.set('Referrer-Policy', 'same-origin');
    s.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
    next();
  });
  app.use(express.json({ limit: '32kb' }));
  installAuth(app, prisma, { ...options, types: configuredBusinessTypes });
  app.use('/api', (q, s, next) => {
    if (q.auth.role === 'STAFF' && (!['GET', 'HEAD'].includes(q.method) && !(q.method === 'POST' && q.path === '/sales'))) return s.status(403).json({ error: 'Chỉ chủ cửa hàng được thực hiện thao tác này.' });
    // Staff history scope is unresolved; fail closed until approved.
    if (q.auth.role === 'STAFF' && q.path.toLowerCase().startsWith('/sales') && ['GET', 'HEAD'].includes(q.method)) return s.status(403).json({ error: 'Phạm vi lịch sử bán hàng chưa được cấu hình cho nhân viên.' });
    next();
  });

  retail(app, prisma);
  finance(app, prisma);
  management(app, prisma, configuredBusinessTypes);
  dashboard(app, prisma);
  app.use('/api', (q, s) => s.status(404).json({ error: 'Không tìm thấy API.' }));
  if (options.frontendDir) app.use(express.static(options.frontendDir, { index: 'index.html' }));
  app.use((q, s) => s.status(404).end());
  app.use((e, q, s, next) => {
    if (e.type === 'entity.parse.failed') return s.status(400).json({ error: 'Nội dung JSON không hợp lệ.' });
    s.status(e.status || 500).json({ error: e.status && e.status < 500 ? e.message : 'Không thể xử lý yêu cầu. Vui lòng thử lại.' });
  });
  return app;
}

module.exports = { createApp };
