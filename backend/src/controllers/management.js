const { bad, storeId } = require('../utils/http');
const { Prisma } = require('@prisma/client');
const settings = require('../services/store-settings');

module.exports = function createController(prisma, configuredBusinessTypes) {
  // ---- OWNER staff memberships. Existing Users are linked; credentials are never created here.
  const requireOwnedStore = async (tx, q) => {
    if (q.auth.role !== 'OWNER') throw bad('Chỉ chủ cửa hàng được quản lý nhân viên.', 403);
    const store = await tx.store.findFirst({ where: { id: storeId(q), ownerId: q.auth.user.id }, select: { id: true } });
    if (!store) throw bad('Không tìm thấy cửa hàng thuộc quyền sở hữu hiện tại.', 403);
    const ownerMembership = await tx.storeUser.findFirst({ where: { userId: q.auth.user.id, storeId: store.id, role: 'OWNER', isActive: true }, select: { id: true } });
    if (!ownerMembership) throw bad('Phiên OWNER không còn membership hoạt động trong cửa hàng.', 401);
    return store.id;
  };

  // ---- Shared OWNER-only tax/reference articles (DEC07 read-only scope).
  const taxArticleId = value => {
    if (!/^\d+$/.test(value || '')) throw bad('Mã bài viết không hợp lệ.');
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) throw bad('Mã bài viết không hợp lệ.');
    return id;
  };
  const taxArticleSummary = row => ({
    id: row.id,
    title: row.title,
    reviewedOn: row.reviewedOn ? row.reviewedOn.toISOString().slice(0, 10) : null
  });
  const taxArticleView = row => ({
    ...taxArticleSummary(row),
    content: row.content,
    sourceUrl: row.sourceUrl
  });

  const lockMembershipUser = async (tx, userId) => {
    const rows = await tx.$queryRaw`SELECT id FROM \`User\` WHERE id = ${userId} FOR UPDATE`;
    if (!rows.length) throw bad('Không tìm thấy tài khoản người dùng.', 404);
  };
  const staffEmail = value => {
    const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190) throw bad('Nhập email đầy đủ hợp lệ của tài khoản đã tồn tại.');
    return email;
  };
  const staffId = value => {
    if (!/^\d+$/.test(value || '')) throw bad('Mã thành viên không hợp lệ.');
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) throw bad('Mã thành viên không hợp lệ.');
    return id;
  };
  const staffView = row => ({ id: row.id, user: { id: row.user.id, email: row.user.email }, role: 'STAFF', isActive: row.isActive });

  // ---- OWNER store profile and the supported operational setting fields.
  const storeSettingsView = store => ({
    id: store.id,
    name: store.name,
    businessType: store.businessType,
    timezone: 'Asia/Ho_Chi_Minh',
    expiryWarningDays: store.settings?.expiryWarningDays ?? null
  });
  const ownField = (object, field) => Object.prototype.hasOwnProperty.call(object, field);
  const configuredExpiryDays = value => {
    if (value === null) return null;
    if (typeof value !== 'number' || !Number.isSafeInteger(value)) throw bad('Số ngày cảnh báo phải là số nguyên hoặc chưa cấu hình.');
    if (value < 0) throw bad('Số ngày cảnh báo không được âm (giả định tạm thời chờ nhóm duyệt).');
    if (value > 2147483647) throw bad('Số ngày cảnh báo vượt giới hạn kiểu dữ liệu Int.');
    return value;
  };
  const storeSettingsInput = body => {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('Thông tin cấu hình cửa hàng không hợp lệ.');
    const input = {};
    if (ownField(body, 'name')) {
      if (typeof body.name !== 'string') throw bad('Tên cửa hàng là bắt buộc.');
      input.name = body.name.trim();
      if (!input.name || input.name.length > 160) throw bad('Tên cửa hàng bắt buộc và tối đa 160 ký tự.');
    }
    if (ownField(body, 'businessType')) {
      if (typeof body.businessType !== 'string' || !body.businessType) throw bad('Ngành hàng kinh doanh không hợp lệ.');
      input.businessType = body.businessType;
    }
    if (ownField(body, 'expiryWarningDays')) input.expiryWarningDays = configuredExpiryDays(body.expiryWarningDays);
    if (!Object.keys(input).length) throw bad('Không có trường cấu hình được hỗ trợ.');
    return input;
  };
  return {
    listTaxArticles: async (q, s) => {
      if (q.auth.role !== 'OWNER') throw bad('Chỉ chủ cửa hàng được xem tài liệu tham khảo.', 403);
      const rows = await prisma.$transaction(async tx => {
        await requireOwnedStore(tx, q);
        return tx.taxArticle.findMany({ orderBy: [{ title: 'asc' }, { id: 'asc' }], select: { id: true, title: true, reviewedOn: true } });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
      s.json({ items: rows.map(taxArticleSummary) });
    },

    getTaxArticle: async (q, s) => {
      if (q.auth.role !== 'OWNER') throw bad('Chỉ chủ cửa hàng được xem tài liệu tham khảo.', 403);
      const id = taxArticleId(q.params.id);
      const article = await prisma.$transaction(async tx => {
        await requireOwnedStore(tx, q);
        return tx.taxArticle.findUnique({ where: { id } });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
      if (!article) throw bad('Không tìm thấy bài viết tham khảo.', 404);
      s.json(taxArticleView(article));
    },

    listStaff: async (q, s) => {
      const items = await prisma.$transaction(async tx => {
        const ownedStoreId = await requireOwnedStore(tx, q);
        return tx.storeUser.findMany({ where: { storeId: ownedStoreId, role: 'STAFF' }, include: { user: { select: { id: true, email: true } } }, orderBy: [{ user: { email: 'asc' } }, { id: 'asc' }] });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
      s.json({ items: items.map(staffView) });
    },

    attachStaff: async (q, s) => {
      if (!q.body || typeof q.body !== 'object' || Array.isArray(q.body) || Object.keys(q.body).some(key => key !== 'email')) throw bad('Gửi riêng email của tài khoản đã tồn tại. API không tạo tài khoản hoặc mật khẩu.');
      const email = staffEmail(q.body.email);
      let member;
      try {
        member = await prisma.$transaction(async tx => {
          const ownedStoreId = await requireOwnedStore(tx, q);
          const user = await tx.user.findUnique({ where: { email }, select: { id: true, email: true, ownedStore: { select: { id: true } } } });
          if (!user) throw bad('Không tìm thấy tài khoản với email này. Tài khoản phải được tạo trước khi thêm nhân viên.', 404);
          await lockMembershipUser(tx, user.id);
          const memberships = await tx.$queryRaw`SELECT id, storeId, role, isActive FROM StoreUser WHERE userId = ${user.id} FOR UPDATE`;
          if (user.ownedStore || memberships.some(row => row.role === 'OWNER')) throw bad('Tài khoản chủ cửa hàng không thể được thêm với vai trò STAFF.', 409);
          if (memberships.some(row => Number(row.storeId) === ownedStoreId)) throw bad('Tài khoản này đã có membership trong cửa hàng. Dùng thao tác bật/tắt trạng thái hiện có.', 409);
          if (memberships.some(row => Boolean(row.isActive))) throw bad('Tài khoản đã có một membership hoạt động. Hãy tắt membership đó trước khi thêm vào cửa hàng này.', 409);
          return tx.storeUser.create({ data: { userId: user.id, storeId: ownedStoreId, role: 'STAFF', isActive: true }, include: { user: { select: { id: true, email: true } } } });
        }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
      } catch (error) {
        if (error.code === 'P2002') throw bad('Tài khoản này đã có membership trong cửa hàng.', 409);
        throw error;
      }
      s.status(201).json(staffView(member));
    },

    updateStaff: async (q, s) => {
      if (!q.body || typeof q.body !== 'object' || Array.isArray(q.body) || Object.keys(q.body).length !== 1 || typeof q.body.isActive !== 'boolean') throw bad('Chỉ được gửi isActive với giá trị true hoặc false.');
      const id = staffId(q.params.id), isActive = q.body.isActive;
      const member = await prisma.$transaction(async tx => {
        const ownedStoreId = await requireOwnedStore(tx, q);
        const candidate = await tx.storeUser.findFirst({ where: { id, storeId: ownedStoreId, role: 'STAFF' }, select: { userId: true } });
        if (!candidate) throw bad('Không tìm thấy nhân viên trong cửa hàng hiện tại.', 404);
        await lockMembershipUser(tx, candidate.userId);
        const [current] = await tx.$queryRaw`SELECT id, userId, storeId, role, isActive FROM StoreUser WHERE id = ${id} AND storeId = ${ownedStoreId} AND role = 'STAFF' FOR UPDATE`;
        if (!current) throw bad('Không tìm thấy nhân viên trong cửa hàng hiện tại.', 404);
        const memberships = await tx.$queryRaw`SELECT id, storeId, role, isActive FROM StoreUser WHERE userId = ${candidate.userId} FOR UPDATE`;
        if (isActive) {
          const user = await tx.user.findUnique({ where: { id: candidate.userId }, select: { ownedStore: { select: { id: true } } } });
          if (user?.ownedStore || memberships.some(row => row.role === 'OWNER')) throw bad('Tài khoản chủ cửa hàng không thể được bật với vai trò STAFF.', 409);
          if (memberships.some(row => Number(row.id) !== id && Boolean(row.isActive))) throw bad('Tài khoản đã có một membership hoạt động ở cửa hàng khác.', 409);
        }
        const updated = await tx.storeUser.update({ where: { id, storeId: ownedStoreId }, data: { isActive }, include: { user: { select: { id: true, email: true } } } });
        if (!isActive) await tx.session.deleteMany({ where: { membershipId: id } });
        return updated;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
      s.json(staffView(member));
    },

    getStoreSettings: async (q, s) => {
      if (q.auth.role !== 'OWNER') throw bad('Chỉ chủ cửa hàng được xem cấu hình cửa hàng.', 403);
      const store = await settings.getStore(prisma, storeId(q), q.auth.user.id);
      s.json(storeSettingsView(store));
    },

    updateStoreSettings: async (q, s) => {
      if (q.auth.role !== 'OWNER') throw bad('Chỉ chủ cửa hàng được cập nhật cấu hình cửa hàng.', 403);
      const input = storeSettingsInput(q.body);
      const saved = await settings.updateStore(prisma, storeId(q), q.auth.user.id, input, configuredBusinessTypes);
      s.json(storeSettingsView(saved));
    }
  };
};
