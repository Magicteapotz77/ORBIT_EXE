export const money = n => n === null || n === undefined ? '—' : `${Number(n).toLocaleString('vi-VN')} VNĐ`;
export const moneyExact = value => {
  if (value === null || value === undefined) return '—';
  const match = /^(-?)(0|[1-9]\d*)(?:\.(\d+))?$/.exec(String(value));
  if (!match) return '—';
  const whole = BigInt(match[2]).toLocaleString('vi-VN');
  const fraction = (match[3] || '').replace(/0+$/, '');
  return `${match[1] ? '-' : ''}${whole}${fraction ? `,${fraction}` : ''} VNĐ`;
};
export const qty = n => Number(n || 0).toLocaleString('vi-VN', { maximumFractionDigits: 3 });
export const date = n => n ? new Date(n).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false }) : '—';
export const day = n => n ? new Date(n).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';
export const localToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
