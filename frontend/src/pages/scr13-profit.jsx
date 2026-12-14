import { useCallback, useState } from 'react';
import { Button, Metrics, Notice, PageHeader, Panel, Screen } from '../components/ui';
import { DateRange, periodLabel, validRange } from '../components/DateRange';
import { useResource } from '../hooks/useResource';
import { retail } from '../services/retail';
import { localToday, moneyExact } from '../utils/format';

export default function Profit() {
  const [period, setPeriod] = useState(() => ({ from: localToday(), to: localToday() }));
  const load = useCallback(signal => retail.profitReport(period.from, period.to, signal), [period]);
  const report = useResource(load, validRange(period));
  const label = periodLabel(period);
  const amount = name => report.status === 'loading' ? 'Đang tải…' : moneyExact(report.data?.[name]);
  return <Screen id="SCR13" title="Lợi nhuận ước tính" resource={{ ...report, errorMessage: 'Không thể tải báo cáo lợi nhuận. Vui lòng thử lại.' }}>
    <PageHeader title="Báo cáo Lợi nhuận ước tính" subtitle="Cùng kỳ với báo cáo doanh thu và chi phí: Revenue − COGS snapshot − Expenses." group="Tài chính & Tham khảo">
      <Button icon="download" disabled variant="secondary">Xuất báo cáo</Button></PageHeader>
    <DateRange name="profit" period={period} setPeriod={setPeriod}/>
    <Panel title="Phương trình lợi nhuận ước tính" className="equation-panel"><div className="profit-equation">
      <div><small>DOANH THU PAID</small><strong>{amount('revenue')}</strong><span>Kỳ {label}</span></div><b>−</b>
      <div><small>GIÁ VỐN COGS</small><strong>{amount('cogs')}</strong><span>Snapshot phân bổ lúc bán</span></div><b>−</b>
      <div><small>CHI PHÍ OPEX</small><strong>{amount('expenses')}</strong><span>Theo expenseDate</span></div><b>=</b>
      <div className="dark"><small>LỢI NHUẬN ƯỚC TÍNH</small><strong>{amount('estimatedProfit')}</strong><span>Cho phép số âm</span></div>
    </div></Panel>
    <Metrics values={[
      { label: 'DOANH THU THỰC NHẬN', value: amount('revenue'), note: `PAID theo paidAt • ${label}`, icon: 'store' },
      { label: 'GIÁ VỐN HÀNG BÁN (COGS)', value: amount('cogs'), note: 'SaleItemBatch.unitCostSnapshot', icon: 'box' },
      { label: 'CHI PHÍ VẬN HÀNH (OPEX)', value: amount('expenses'), note: 'Expense.expenseDate', icon: 'receipt' },
      { label: 'LỢI NHUẬN ƯỚC TÍNH', value: amount('estimatedProfit'), note: 'Revenue − COGS − Expenses', dark: true }
    ]}/>
    {report.data?.empty && <Notice title="Kỳ này chưa có giao dịch">Doanh thu, giá vốn và chi phí đều bằng 0 trong khoảng ngày đã chọn.</Notice>}
    <Notice title="Độ chính xác tạm thời (DEC08 chưa chốt)">Số tiền trả về dưới dạng chuỗi thập phân chính xác. COGS và lợi nhuận giữ đủ 3 chữ số lẻ theo Quantity Decimal(12,3); không làm tròn từng dòng.</Notice>
  </Screen>;
}
