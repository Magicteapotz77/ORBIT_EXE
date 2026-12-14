const { bad } = require('../utils/http');
const stores = require('../repositories/stores');

async function getStore(db, storeId, ownerId) {
  const store = await stores.ownedStore(db, storeId, ownerId);
  if (!store) throw bad('Không tìm thấy cửa hàng thuộc quyền sở hữu hiện tại.', 404);
  return store;
}

function updateStore(db, storeId, ownerId, input, configuredBusinessTypes) {
  return db.$transaction(async tx => {
    // Lock the parent before reading settings, including when the settings row does not exist.
    await stores.lockOwnedStore(tx, storeId, ownerId);
    const store = await getStore(tx, storeId, ownerId);
    const storeData = {};
    if (input.name !== undefined) storeData.name = input.name;
    if (input.businessType !== undefined && input.businessType !== store.businessType) {
      if (!configuredBusinessTypes.some(type => type.code === input.businessType)) throw bad('Ngành hàng phải thuộc danh sách cấu hình được duyệt.');
      storeData.businessType = input.businessType;
    }
    if (Object.keys(storeData).length) {
      await tx.store.update({ where: { id: store.id, ownerId }, data: storeData });
    }
    if (store.settings) {
      if (input.expiryWarningDays !== undefined) {
        await tx.storeSettings.update({ where: { storeId: store.id }, data: { expiryWarningDays: input.expiryWarningDays } });
      }
    } else {
      await tx.storeSettings.create({ data: { storeId: store.id, timezone: 'Asia/Ho_Chi_Minh', expiryWarningDays: input.expiryWarningDays ?? null } });
    }
    return stores.ownedStore(tx, storeId, ownerId);
  });
}

module.exports = { getStore, updateStore };
