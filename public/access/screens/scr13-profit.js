import { resourceScreen } from '../screen.js';
import { api } from '../api.js';
import { money, pageHeader, button, metrics, panel, filters, control, table, chartFrame, notice, unavailable } from '../ui.js';
export function render(ctx) {
  return resourceScreen(ctx, {
    id: 'SCR13', title: 'Lợi nhuận ước tính', load: async signal => ({ dashboard: await api('dashboard', { signal }) }),
    view: state => {
      const revenue = state.status === 'ready' ? money(state.data.dashboard?.finance?.revenue) : '—';
      return pageHeader('Báo cáo Lợi nhuận ước tính', 'Báo cáo nội bộ: Doanh thu − Giá vốn snapshot − Chi phí hoạt động.', button('Xuất báo cáo', { icon: 'download', disabled: true, variant: 'secondary' }), 'Tài chính & Tham khảo') +
        filters(control('profit-from', 'Từ ngày', { type: 'date', disabled: true }) + control('profit-to', 'Đến ngày', { type: 'date', disabled: true }) + control('profit-period', 'Kỳ báo cáo', { disabled: true, options: [{ value: '', label: 'Chưa có API tổng hợp theo kỳ' }] })) +
        panel('Phương trình lợi nhuận ước tính', `<div class="profit-equation"><div><small>DOANH THU PAID</small><strong>${revenue}</strong><span>Toàn thời gian</span></div><b>−</b><div><small>GIÁ VỐN COGS</small><strong>—</strong><span>Chưa có tổng hợp</span></div><b>−</b><div><small>CHI PHÍ OPEX</small><strong>—</strong><span>Chưa có dữ liệu</span></div><b>=</b><div class="dark"><small>LỢI NHUẬN ƯỚC TÍNH</small><strong>—</strong><span>Chưa thể tính</span></div></div>`, { className: 'equation-panel' }) +
        metrics([{ label: 'DOANH THU THỰC NHẬN', value: revenue, note: 'Toàn thời gian • Nguồn /api/dashboard', icon: 'store' }, { label: 'GIÁ VỐN HÀNG BÁN (COGS)', note: 'Chờ tổng hợp allocation snapshot', icon: 'box' }, { label: 'CHI PHÍ VẬN HÀNH (OPEX)', note: 'Chưa có API chi phí', icon: 'receipt' }, { label: 'LỢI NHUẬN ƯỚC TÍNH', note: 'Không thay thế bằng giá vốn hiện tại', icon: 'chart', dark: true }]) +
        `<div class="split-layout report-layout">${panel('Dòng chảy phân bổ giá trị (Profit Waterfall)', chartFrame('Doanh thu → Giá vốn → Chi phí → Lợi nhuận', 'Chưa đủ thành phần để dựng biểu đồ', 'waterfall'))}${panel('Cơ cấu OPEX thực tế', `<div class="breakdown-placeholder">${['Danh mục chi phí', 'Giá trị ghi nhận', 'Tỷ trọng trên doanh thu'].map(t => `<div class="breakdown-row"><span>${t}</span><strong>—</strong><div class="empty-bar"></div></div>`).join('')}</div>${unavailable('Chưa kết nối dữ liệu chi phí.')}`)}</div>` +
        panel('Phân tích biên lợi nhuận theo danh mục ngành hàng', table(['Nhóm ngành hàng', 'Doanh thu nhóm (VNĐ)', 'Giá vốn COGS (VNĐ)', 'Lợi nhuận gộp (VNĐ)', 'Tỷ suất LN gộp (%)', 'Tỷ trọng đóng góp'], [], { emptyTitle: 'Chưa có API phân tích biên lợi nhuận' })) +
        notice('Chưa có kết quả lợi nhuận', 'Doanh thu toàn thời gian không được ghép với chi phí hoặc giá vốn từ kỳ khác. Cần API trả các thành phần nhất quán trong cùng một kỳ.') +
        notice('Báo cáo quản trị nội bộ', 'Giao diện này không thực hiện khai thuế hoặc tạo báo cáo tài chính pháp định.');
    }
  });
}
