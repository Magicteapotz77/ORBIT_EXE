function ownedStore(db, storeId, ownerId) {
  return db.store.findFirst({ where: { id: storeId, ownerId }, include: { settings: true } });
}

function lockOwnedStore(tx, storeId, ownerId) {
  return tx.$queryRaw`SELECT id FROM \`Store\` WHERE id = ${storeId} AND ownerId = ${ownerId} FOR UPDATE`;
}

module.exports = { ownedStore, lockOwnedStore };
