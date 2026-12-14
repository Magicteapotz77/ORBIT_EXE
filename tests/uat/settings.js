const uatTypes = [
  { code: 'UAT_RETAIL', label: 'Bán lẻ tổng hợp (UAT)' },
  { code: 'UAT_GROCERY', label: 'Tạp hóa (UAT)' }
];

function uatConnection() {
  const appPort = process.env.ORBIT_UAT_APP_PORT || '43182';
  const dbPort = process.env.ORBIT_UAT_DB_PORT || '33418';
  for (const port of [appPort, dbPort]) {
    if (!/^\d+$/.test(port) || Number(port) < 1024 || Number(port) > 65535) throw new Error('Invalid UAT port.');
  }
  return {
    base: new URL(`http://127.0.0.1:${appPort}`),
    databaseUrl: `mysql://root@127.0.0.1:${dbPort}/orbit_manual_uat_test`
  };
}

module.exports = { uatConnection, uatTypes };
