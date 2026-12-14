import { useCallback, useState } from 'react';
import { Button, ChartFrame, DataTable, Metrics, Notice, PageHeader, Panel, Screen, Unavailable } from '../components/ui';
import { DateRange, periodLabel, validRange } from '../components/DateRange';
import { useResource } from '../hooks/useResource';
import { retail } from '../services/retail';
import { localToday, moneyExact } from '../utils/format';

export default function Revenue() {
  const [period, setPeriod] = useState(() => ({ from: localToday(), to: localToday() }));
  const load = useCallback(signal => retail.revenueReport(period.from, period.to, signal), [period]);
  const report = useResource(load, validRange(period));
  const label = periodLabel(period);
  return <Screen id="SCR11" title="Báo cáo doanh thu" resource={{ ...report, errorMessage: 'Không thể tải báo cáo doanh thu. Vui lòng thử lại.' }}>
    <PageHeader title="Báo cáo doanh thu bán hàng" subtitle="Doanh thu PAID theo ngày thanh toán trong kỳ đã chọn." group="Tài chính & Tham khảo">
      <Button icon="download" disabled variant="secondary">Xuất báo cáo Excel</Button>
    </PageHeader>
    <DateRange name="revenue" period={period} setPeriod={setPeriod}/>
    <Metrics values={[
      { label: 'TỔNG DOANH THU THỰC NHẬN', value: moneyExact(report.data?.revenue), note: `Kỳ ${label} • Chỉ PAID` },
      { label: 'DOANH THU TIỀN MẶT', note: 'Chưa có dữ liệu tổng hợp theo phương thức', icon: 'store' },
      { label: 'DOANH THU CHUYỂN KHOẢN', note: 'Chưa có dữ liệu tổng hợp theo phương thức' },
      { label: 'ĐƠN HÀNG HOÀN TẤT', value: report.data?.paidSales, note: `Kỳ ${label} • Chỉ PAID`, icon: 'receipt' },
      { label: 'ĐƠN HỦY (VOID)', note: 'Chưa có dữ liệu tổng hợp đơn VOID theo kỳ', icon: 'warning' }
    ]}/>
    <div className="split-layout report-layout">
      <Panel title="Xu hướng doanh thu theo ngày & tuần" subtitle={`Kỳ ${label}`}><ChartFrame title="Xu hướng doanh thu theo kỳ" label="Chưa có dữ liệu chuỗi doanh thu theo ngày."/></Panel>
      <Panel title="Cơ cấu ngành hàng"><div className="breakdown-placeholder">{['Doanh thu theo danh mục', 'Tỷ trọng đóng góp', 'Phương thức thanh toán'].map(text =>
        <div key={text} className="breakdown-row"><span>{text}</span><strong>—</strong><div className="empty-bar"/></div>)}</div><Unavailable>Chưa có dữ liệu tổng hợp ngành hàng.</Unavailable></Panel>
    </div>
    <Panel title="Bảng phân tích doanh thu chi tiết theo ngày"><DataTable headers={['Ngày ghi nhận', 'Đơn hoàn tất', 'Tiền mặt (CASH)', 'Chuyển khoản', 'Tổng doanh thu ngày', 'Đơn hủy (VOID)', 'Thao tác']}
      rows={[]} emptyTitle="Chưa có dữ liệu chi tiết theo ngày" emptyMessage="API hiện chỉ cung cấp tổng doanh thu và số đơn PAID của cả kỳ."/></Panel>
    <Notice title="Nguyên tắc ghi nhận doanh thu">Tổng kỳ được máy chủ tính từ Sale.netTotal của đơn PAID thuộc cửa hàng, theo paidAt và múi giờ Asia/Ho_Chi_Minh.</Notice>
  </Screen>;
}
