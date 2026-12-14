const createController = require('../controllers/management');
const { h } = require('../utils/http');

module.exports = function registerRoutes(app, prisma, configuredBusinessTypes) {
  const controller = createController(prisma, configuredBusinessTypes);
  app.get('/api/tax-articles', h(controller.listTaxArticles));
  app.get('/api/tax-articles/:id', h(controller.getTaxArticle));
  app.get('/api/staff', h(controller.listStaff));
  app.post('/api/staff', h(controller.attachStaff));
  app.patch('/api/staff/:id', h(controller.updateStaff));
  app.get('/api/store/settings', h(controller.getStoreSettings));
  app.put('/api/store/settings', h(controller.updateStoreSettings));
};
