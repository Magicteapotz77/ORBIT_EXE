const createController = require('../controllers/finance');
const { h } = require('../utils/http');

module.exports = function registerRoutes(app, prisma) {
  const controller = createController(prisma);
  app.get('/api/reports/revenue', h(controller.getRevenue));
  app.get('/api/reports/profit', h(controller.getProfit));
  app.get('/api/expenses', h(controller.listExpenses));
  app.post('/api/expenses', h(controller.createExpense));
  app.put('/api/expenses/:id', h(controller.updateExpense));
};
