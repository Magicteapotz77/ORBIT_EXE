const createController = require('../controllers/dashboard');
const { h } = require('../utils/http');

module.exports = function registerRoutes(app, prisma) {
  const controller = createController(prisma);
  app.get('/api/dashboard', h(controller.getDashboard));
};
