const path = require('node:path');
const { PrismaClient } = require('../backend/src/config/prisma');

const taxSupport = 'https://hotronnt.gdt.gov.vn/';
const electronicInvoices = 'https://hoadondientu.gdt.gov.vn/';
const demoLabel = 'Nội dung minh họa ORBIT. Quy trình duyệt nội dung theo DEC07 đang chờ xác nhận.';

const articles = [
  {
    title: 'Tổng quan về thuế hộ kinh doanh',
    body: 'Một chủ cửa hàng mới có thể chuẩn bị thông tin về mô hình hoạt động, địa điểm bán và dữ liệu doanh thu trước khi trao đổi với cơ quan thuế. Hãy dùng cổng hỗ trợ để tìm hướng dẫn dành cho hộ kinh doanh và xác nhận trường hợp áp dụng.',
    sourceUrl: taxSupport
  },
  {
    title: 'Đăng ký thuế và mã số thuế',
    body: 'Ví dụ chuẩn bị thông tin: tên hộ kinh doanh, thông tin chủ hộ và địa điểm kinh doanh. Khi tra cứu, hãy đối chiếu thông tin định danh và hỏi cơ quan thuế nếu dữ liệu trên hồ sơ chưa khớp.',
    sourceUrl: taxSupport
  },
  {
    title: 'Hóa đơn điện tử trong hoạt động bán lẻ',
    body: 'Một workflow minh họa gồm ghi nhận giao dịch, kiểm tra thông tin trước khi lập hóa đơn và đối chiếu hóa đơn với giao dịch bán. Cổng hóa đơn điện tử là điểm tra cứu hướng dẫn và các kênh hỗ trợ về hóa đơn.',
    sourceUrl: electronicInvoices
  },
  {
    title: 'Lưu trữ chứng từ và hồ sơ bán hàng',
    body: 'Ví dụ sắp xếp hồ sơ: nhóm hóa đơn, phiếu giao hàng và chứng từ thanh toán theo kỳ. Có thể đặt tên tệp theo ngày và mã giao dịch để tiện tìm lại khi đối chiếu sổ bán hàng.',
    sourceUrl: taxSupport
  },
  {
    title: 'Tham khảo nghĩa vụ kê khai và nộp thuế',
    body: 'Khi xem hướng dẫn, hãy xác nhận loại hồ sơ, kỳ thực hiện và cách nộp phù hợp với cửa hàng. Có thể chuẩn bị tổng hợp doanh thu và chứng từ để đối chiếu trước khi trao đổi với cơ quan thuế.',
    sourceUrl: taxSupport
  },
  {
    title: 'Các nguồn thông tin thuế chính thức',
    body: 'Cổng thông tin thuế hỗ trợ doanh nhân của Cục Thuế có mục dành cho hộ kinh doanh. Hãy tìm theo chủ đề, kiểm tra cơ quan ban hành và ngày hiệu lực của tài liệu được dẫn trước khi áp dụng.',
    sourceUrl: taxSupport
  }
].map(({ title, body, sourceUrl }) => ({
  title, content: `${demoLabel}\n\n${body}`, reviewedOn: null, sourceUrl
}));

async function main() {
  const address = process.env.ORBIT_DEMO_DATABASE_URL;
  if (!address) throw new Error('Set ORBIT_DEMO_DATABASE_URL to a dedicated local demo database.');
  const url = new URL(address);
  const schema = decodeURIComponent(url.pathname.slice(1));
  const currentSandbox = schema === 'orbit_migration_test';
  if (url.protocol !== 'mysql:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
      !(currentSandbox || /^[a-z0-9_]+_demo$/.test(schema))) {
    throw new Error('SCR16 demo seed requires a dedicated loopback demo schema.');
  }

  const db = new PrismaClient({ datasources: { db: { url: address } } });
  try {
    const [result] = await db.$queryRaw`SELECT DATABASE() AS dbName, @@port AS port, @@datadir AS dir`;
    const sandboxDir = path.resolve(__dirname, '../test-results/orbit-uat-runtime/mysql-data');
    if (result.dbName !== schema || (currentSandbox && (Number(result.port) !== 33418 ||
        path.resolve(result.dir).toLowerCase() !== sandboxDir.toLowerCase()))) {
      throw new Error('Demo database identity does not match the requested environment.');
    }
    const saved = await db.$transaction(async tx => {
      const matches = await tx.taxArticle.findMany({ where: { title: { in: articles.map(article => article.title) } } });
      const rows = [];
      for (const article of articles) {
        const existing = matches.filter(row => row.title === article.title);
        if (existing.length > 1 || (existing.length === 1 && (
          existing[0].content !== article.content || existing[0].sourceUrl !== article.sourceUrl || existing[0].reviewedOn !== null
        ))) throw new Error(`Existing article requires review: ${article.title}`);
        const row = existing[0] || await tx.taxArticle.create({ data: article });
        rows.push({ id: row.id, title: row.title, action: existing.length ? 'reused' : 'inserted' });
      }
      return rows;
    }, { isolationLevel: 'Serializable' });
    console.log(JSON.stringify({ schema, articles: saved }, null, 2));
  } finally {
    await db.$disconnect();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
