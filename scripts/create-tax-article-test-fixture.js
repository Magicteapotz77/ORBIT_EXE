const { testDb } = require('../tests/helpers');
const prisma = testDb();
const tag = `${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}-${process.pid}`;
const fixtures = [
  {
    title: `[TEST] Tài liệu tham khảo ${tag} — thiếu metadata`,
    content: 'Nội dung trung tính dùng để kiểm tra giao diện.\nDòng hai có ký tự <b>được hiển thị như chữ</b>.\nDòng cuối.',
    reviewedOn: null,
    sourceUrl: null
  },
  {
    title: `[TEST] Tài liệu tham khảo ${tag} — nguồn HTTP hợp lệ`,
    content: 'Bài thử giao diện: liên kết HTTP và ngày rà soát.',
    reviewedOn: new Date('2026-12-01T00:00:00.000Z'),
    sourceUrl: 'https://example.test/reference'
  },
  {
    title: `[TEST] Tài liệu tham khảo ${tag} — URL không hợp lệ`,
    content: 'Bài thử giao diện: đường dẫn ngoài HTTP/HTTPS phải là chữ thường.',
    reviewedOn: null,
    sourceUrl: 'javascript:alert(1)'
  }
];

async function main() {
  try {
    for (const fixture of fixtures) {
      const article = await prisma.taxArticle.create({ data: fixture, select: { id: true, title: true } });
      process.stdout.write(`${article.id}\t${article.title}\n`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(error => {
  process.stderr.write('Không thể tạo fixture tham khảo. Kiểm tra migration và kết nối MySQL test.\n');
  process.exitCode = 1;
});
