const createController = require('../controllers/retail');
const { h } = require('../utils/http');

module.exports = function registerRoutes(app, prisma) {
  const controller = createController(prisma);
  app.get('/api/categories', h(controller.listCategories));
  app.post('/api/categories', h(controller.createCategory));
  app.put('/api/categories/:id', h(controller.updateCategory));
  app.get('/api/products', h(controller.listProducts));
  app.post('/api/products', h(controller.createProduct));
  app.put('/api/products/:id', h(controller.updateProduct));
  app.post('/api/products/:id/variants', h(controller.createVariant));
  app.put('/api/products/:id/variants/:variantId', h(controller.updateVariant));
  app.get('/api/customers', h(controller.listCustomers));
  app.post('/api/customers', h(controller.createCustomer));
  app.put('/api/customers/:id', h(controller.updateCustomer));
  app.get('/api/customers/:id/sales', h(controller.listCustomerSales));
  app.get('/api/batches', h(controller.listBatches));
  app.post('/api/batches', h(controller.receiveBatch));
  app.get('/api/stock-movements', h(controller.listStockMovements));
  app.post('/api/adjustments', h(controller.adjustStock));
  app.post('/api/sales', h(controller.checkout));
  app.get('/api/sales', h(controller.listSales));
  app.get('/api/sales/:id', h(controller.getSale));
};
