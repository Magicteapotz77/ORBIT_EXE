const { storeId } = require('../utils/http');

module.exports = function createController(prisma) {

  return {
    getDashboard: async (q, s) => {
      const where = { storeId: storeId(q) };
      const [products, customers, batches] = await Promise.all([
        prisma.product.count({ where: { ...where, isActive: true } }), prisma.customer.count({ where }),
        prisma.stockBatch.count({ where: { product: where, availableQty: { gt: 0 } } })
      ]);
      const data = { ...q.auth, summary: { products, customers, batches } };
      if (q.auth.role === 'OWNER') {
        const sales = await prisma.sale.aggregate({ where: { ...where, status: 'PAID' }, _sum: { netTotal: true }, _count: true });
        data.finance = { revenue: sales._sum.netTotal || 0, paidSales: sales._count };
        data.recentSales = await prisma.sale.findMany({ where, select: { id: true, paidAt: true, paymentMethod: true, netTotal: true, status: true }, orderBy: { id: 'desc' }, take: 5 });
      }
      s.json(data);
    }
  };
};
