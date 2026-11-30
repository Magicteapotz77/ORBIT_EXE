export const groups = [
  { title: 'BÁN HÀNG & TRA CỨU', items: [['SCR04', 'Bán hàng mới (POS)', '▣'], ['SCR05', 'Lịch sử bán hàng', '▤'], ['SCR06', 'Sản phẩm & Danh mục', '▦'], ['SCR08', 'Tồn kho & Hạn dùng', '◷'], ['SCR10', 'Danh sách khách hàng', '♧']] },
  { title: 'QUẢN TRỊ CỬA HÀNG', owner: true, items: [['SCR07', 'Nhập hàng theo lô', '⇩'], ['SCR09', 'Điều chỉnh tồn kho', '☷'], ['SCR14', 'Cấu hình cửa hàng', '▱'], ['SCR15', 'Quản lý nhân viên', '♙']] },
  { title: 'TÀI CHÍNH & THAM KHẢO', owner: true, items: [['SCR11', 'Báo cáo doanh thu', '▥'], ['SCR12', 'Chi phí hoạt động', '▤'], ['SCR13', 'Lợi nhuận ước tính', '↗'], ['SCR16', 'Tham khảo thuế', '▧']] }
];
export function permittedGroups(role) { return groups.filter(g => !g.owner || role === 'OWNER'); }
export function canAccess(screen, role) { return permittedGroups(role).some(g => g.items.some(i => i[0] === screen)); }
export function resolveRoute(hash, identity) {
  const name = hash.replace(/^#\/?/, '') || 'dashboard';
  if (!identity) return name === 'register' ? 'register' : 'login';
  if (['login', 'register', 'dashboard'].includes(name)) return 'dashboard';
  return canAccess(name, identity.role) ? name : 'forbidden';
}
