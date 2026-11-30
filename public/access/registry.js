// Screen entry points are lazy-loaded only after route authorization.
export const screenRegistry = {
  SCR04: { title: 'Bán hàng mới', module: './screens/scr04-pos.js', integration: 'existing-api' },
  SCR05: { title: 'Lịch sử bán hàng', module: './screens/scr05-sales.js', integration: 'owner-api-staff-policy-pending' },
  SCR06: { title: 'Sản phẩm & Danh mục', module: './screens/scr06-products.js', integration: 'existing-api' },
  SCR07: { title: 'Nhập hàng theo lô', module: './screens/scr07-receive.js', integration: 'existing-api-partial-fields' },
  SCR08: { title: 'Tồn kho & Hạn dùng', module: './screens/scr08-inventory.js', integration: 'existing-api-expiry-pending' },
  SCR09: { title: 'Điều chỉnh tồn kho', module: './screens/scr09-adjustment.js', integration: 'existing-write-history-pending' },
  SCR10: { title: 'Khách hàng', module: './screens/scr10-customers.js', integration: 'existing-api' },
  SCR11: { title: 'Báo cáo doanh thu', module: './screens/scr11-revenue.js', integration: 'all-time-summary-only' },
  SCR12: { title: 'Chi phí hoạt động', module: './screens/scr12-expenses.js', integration: 'unavailable' },
  SCR13: { title: 'Lợi nhuận ước tính', module: './screens/scr13-profit.js', integration: 'revenue-only-other-components-unavailable' },
  SCR14: { title: 'Cấu hình cửa hàng', module: './screens/scr14-settings.js', integration: 'session-identity-read-only' },
  SCR15: { title: 'Quản lý nhân viên', module: './screens/scr15-staff.js', integration: 'unavailable' },
  SCR16: { title: 'Tham khảo thuế', module: './screens/scr16-tax-reference.js', integration: 'unavailable' }
};
