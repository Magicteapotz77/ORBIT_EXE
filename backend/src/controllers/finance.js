const { bad, storeId } = require('../utils/http');
const finance = require('../services/finance');
module.exports = function createController(prisma) {
  // ---- OWNER operating expenses (the category remains free text per the current RDS proposal).
  const expenseDate = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw bad('Ngày chi phải có định dạng YYYY-MM-DD.');
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(0);
    date.setUTCHours(0, 0, 0, 0); date.setUTCFullYear(year, month - 1, day);
    if (year < 1000 || year > 9999 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) throw bad('Ngày chi không hợp lệ.');
    return date;
  };
  const expenseAmount = value => {
    let amount;
    if (typeof value === 'string' && /^-?(0|[1-9]\d*)$/.test(value)) amount = BigInt(value);
    else if (typeof value === 'number' && Number.isSafeInteger(value)) amount = BigInt(value);
    else throw bad('Số tiền phải là số nguyên VND chính xác.');
    if (amount < 0n) throw bad('Số tiền không được âm.'); // Temporary RDS assumption: expenses are non-negative.
    if (amount > 9223372036854775807n) throw bad('Số tiền vượt giới hạn BIGINT.');
    return amount;
  };
  const expensePayload = body => {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('Thông tin khoản chi không hợp lệ.');
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    if (!category || category.length > 80) throw bad('Danh mục bắt buộc và tối đa 80 ký tự.');
    const amountVnd = expenseAmount(body.amountVnd);
    const date = expenseDate(body.expenseDate);
    let note = null;
    if (body.note !== undefined && body.note !== null) {
      if (typeof body.note !== 'string') throw bad('Ghi chú phải là văn bản.');
      note = body.note.trim() || null;
      if (note && note.length > 255) throw bad('Ghi chú tối đa 255 ký tự.');
    }
    return { category, amountVnd, expenseDate: date, note };
  };
  const expenseView = row => ({ ...row, amountVnd: row.amountVnd.toString(), expenseDate: row.expenseDate.toISOString().slice(0, 10) });
  const expenseId = value => {
    if (!/^\d+$/.test(value || '')) throw bad('Mã khoản chi không hợp lệ.');
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) throw bad('Mã khoản chi không hợp lệ.');
    return id;
  };

  return {
    getRevenue: async (q, s) => {
      if (q.auth.role !== 'OWNER') throw bad('Ch? ch? c?a h?ng ???c xem b?o c?o doanh thu.', 403);
      const { from, to } = q.query;
      s.json(await finance.revenueReport(prisma, storeId(q), from, to));
    },

    getProfit: async (q, s) => {
      if (q.auth.role !== 'OWNER') throw bad('Ch? ch? c?a h?ng ???c xem b?o c?o l?i nhu?n.', 403);
      const { from, to } = q.query;
      s.json(await finance.profitReport(prisma, storeId(q), from, to));
    },

    listExpenses: async (q, s) => {
      if (q.auth.role !== 'OWNER') throw bad('Chỉ chủ cửa hàng được xem chi phí.', 403);
      const { from, to } = q.query;
      expenseDate(from); expenseDate(to);
      if (from > to) throw bad('Ngày bắt đầu không được sau ngày kết thúc.');
      const page = q.query.page === undefined ? 1 : Number(q.query.page);
      const pageSize = q.query.pageSize === undefined ? 10 : Number(q.query.pageSize);
      if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100 || !Number.isSafeInteger((page - 1) * pageSize)) throw bad('Thông tin phân trang không hợp lệ.');
      const result = await finance.listExpenses(prisma, storeId(q), from, to, page, pageSize);
      s.json({ ...result, items: result.items.map(expenseView) });
    },

    createExpense: async (q, s) => {
      if (q.auth.role !== 'OWNER') throw bad('Chỉ chủ cửa hàng được tạo chi phí.', 403);
      const row = await prisma.expense.create({ data: { ...expensePayload(q.body), storeId: storeId(q) } });
      s.status(201).json(expenseView(row));
    },

    updateExpense: async (q, s) => {
      if (q.auth.role !== 'OWNER') throw bad('Chỉ chủ cửa hàng được sửa chi phí.', 403);
      let row;
      try { row = await prisma.expense.update({ where: { id: expenseId(q.params.id), storeId: storeId(q) }, data: expensePayload(q.body) }); }
      catch (error) { if (error.code === 'P2025') throw bad('Không tìm thấy khoản chi trong cửa hàng hiện tại.', 404); throw error; }
      s.json(expenseView(row));
    }
  };
};
