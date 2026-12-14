const { Prisma } = require('@prisma/client');
const { bad } = require('../utils/http');
const repository = require('../repositories/finance');

const timezone = 'Asia/Ho_Chi_Minh';
const repeatableRead = { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead };

function reportDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw bad('Ngày phải có định dạng YYYY-MM-DD.');
  const [year, month, day] = value.split('-').map(Number);
  const check = new Date(0);
  check.setUTCHours(0, 0, 0, 0);
  check.setUTCFullYear(year, month - 1, day);
  if (year < 1 || year > 9999 || check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) throw bad('Ngày lịch không hợp lệ.');
  // UTC+7 has no daylight saving time.
  const start = new Date(check.getTime() - 7 * 60 * 60 * 1000);
  if (start.getUTCFullYear() < 1000) throw bad('Ngày nằm ngoài khoảng thời gian cơ sở dữ liệu có thể biểu diễn.');
  return start;
}

function reportRange(from, to) {
  const start = reportDay(from), last = reportDay(to);
  if (from > to) throw bad('Ngày bắt đầu không được sau ngày kết thúc.');
  const end = new Date(last.getTime() + 24 * 60 * 60 * 1000);
  if (!Number.isFinite(end.getTime()) || end.getUTCFullYear() > 9999) throw bad('Khoảng ngày vượt giới hạn có thể biểu diễn.');
  return { start, end };
}

async function revenueReport(db, storeId, from, to) {
  const { start, end } = reportRange(from, to);
  const [row] = await repository.paidRevenue(db, storeId, start, end);
  return { period: { from, to, timezone }, revenue: String(row.total), paidSales: Number(row.rowCount) };
}

async function profitReport(db, storeId, from, to) {
  const { start, end } = reportRange(from, to);
  const result = await db.$transaction(async tx => {
    const [revenueRow] = await repository.paidRevenue(tx, storeId, start, end);
    const [costRow] = await repository.paidCost(tx, storeId, start, end);
    const [expenseRow] = await repository.expenseTotals(tx, storeId, from, to);
    const revenue = new Prisma.Decimal(String(revenueRow.total)).toFixed(0);
    const cogs = new Prisma.Decimal(String(costRow.total)).toFixed(3);
    const expenses = new Prisma.Decimal(String(expenseRow.total)).toFixed(0);
    // SQL returns COGS at scale 3. Work in thousandths of a VND.
    const profit = (BigInt(revenue) - BigInt(expenses)) * 1000n - BigInt(cogs.replace('.', ''));
    const magnitude = profit < 0n ? -profit : profit;
    const estimatedProfit = `${profit < 0n ? '-' : ''}${magnitude / 1000n}.${String(magnitude % 1000n).padStart(3, '0')}`;
    return { revenue, cogs, expenses, estimatedProfit, empty: revenueRow.rowCount.toString() === '0' && Number(expenseRow.rowCount) === 0 };
  }, repeatableRead);
  return { period: { from, to, timezone }, ...result };
}

async function listExpenses(db, storeId, from, to, page, pageSize) {
  const [items, [totals]] = await db.$transaction(async tx => Promise.all([
    repository.expensePage(tx, storeId, from, to, page, pageSize),
    repository.expenseTotals(tx, storeId, from, to)
  ]), repeatableRead);
  return {
    items, total: Number(totals.rowCount), page, pageSize,
    periodTotalVnd: new Prisma.Decimal(String(totals.total)).toFixed(0)
  };
}

module.exports = { revenueReport, profitReport, listExpenses };
