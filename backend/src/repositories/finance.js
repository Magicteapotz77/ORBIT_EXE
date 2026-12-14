function paidRevenue(db, storeId, start, end) {
  return db.$queryRaw`SELECT CAST(COALESCE(SUM(CAST(s.netTotal AS DECIMAL(65,0))), 0) AS DECIMAL(65,0)) AS total, COUNT(*) AS rowCount
    FROM Sale AS s
    WHERE s.storeId = ${storeId} AND s.status = 'PAID' AND s.paidAt >= ${start} AND s.paidAt < ${end}`;
}

function paidCost(db, storeId, start, end) {
  return db.$queryRaw`SELECT CAST(COALESCE(SUM(CAST(sib.quantity AS DECIMAL(65,3)) * CAST(sib.unitCostSnapshot AS DECIMAL(65,0))), 0) AS DECIMAL(65,3)) AS total
    FROM SaleItemBatch AS sib
    INNER JOIN SaleItem AS si ON si.id = sib.saleItemId
    INNER JOIN Sale AS s ON s.id = si.saleId
    WHERE s.storeId = ${storeId} AND s.status = 'PAID' AND s.paidAt >= ${start} AND s.paidAt < ${end}`;
}

function expenseTotals(db, storeId, from, to) {
  return db.$queryRaw`SELECT CAST(COALESCE(SUM(CAST(e.amountVnd AS DECIMAL(65,0))), 0) AS DECIMAL(65,0)) AS total, COUNT(*) AS rowCount
    FROM Expense AS e
    WHERE e.storeId = ${storeId} AND e.expenseDate >= CAST(${from} AS DATE) AND e.expenseDate <= CAST(${to} AS DATE)`;
}

function expensePage(db, storeId, from, to, page, pageSize) {
  // Keep ID ordering explicit for offset pagination on MySQL 8.0.46.
  return db.$queryRaw`SELECT id, storeId, category, amountVnd, expenseDate, note, createdAt, updatedAt
    FROM Expense
    WHERE storeId = ${storeId} AND expenseDate >= CAST(${from} AS DATE) AND expenseDate <= CAST(${to} AS DATE)
    ORDER BY expenseDate DESC, (id + 0) DESC LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`;
}

module.exports = { paidRevenue, paidCost, expenseTotals, expensePage };
