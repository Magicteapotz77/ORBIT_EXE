# Báo cáo chuyển kiến trúc ORBIT

Working tree được chuyển trên nhánh `feature/finance-config-reference` từ HEAD `63bb737`, bao gồm các thay đổi chưa commit đã có. Backup SHA-256 lưu 173 file trước migration. Đây là thay đổi kiến trúc trên máy dev/QA.

## Ứng dụng và dữ liệu đã xác minh

| Thành phần | Kết quả thực tế |
|---|---|
| Frontend | JavaScript/JSX, React và React DOM 19.3.1, React Router DOM 7.18.7, Axios 1.22.0, Vite 7.3.8, Tailwind CSS 4.3.5. Package và lockfile riêng. |
| Backend | Node.js 24.16.0, Express 4.22.3, Prisma 5.22.0, MySQL 8.0.46. Package và lockfile riêng. Routes, controllers, service/repository của finance và cấu hình, auth middleware. |
| API và phiên | 37 cặp method/path giữ nguyên. Axios gọi `/api` qua proxy cùng origin. Cookie HttpOnly và SameSite=Strict, quyền và phạm vi cửa hàng trên server. |
| Dữ liệu | Schema, lock migration và bảy SQL migration có hash giống baseline. Lượt test dùng hai schema riêng. Schema UAT hiện có được tái sử dụng, đối soát sáu dòng dữ liệu tài chính khớp trước/sau. |
| Môi trường | React dev 5173, Express dev 3000, UAT 43182, MySQL QA 33418. Lượt thử ban đầu dùng 43183 trước khi chuyển listener ORBIT cũ ra khỏi cổng 3000. |

Kiến trúc triển khai khớp các công nghệ và đường giao tiếp frontend–backend nêu trong RDS. Các chức năng còn mở và ba lỗi QA vẫn ảnh hưởng đến nghiệm thu nghiệp vụ. [RDS](https://docs.google.com/document/d/1YMxEg-GsBt5V6NFCrtshLIz9-Vw7mo-5Yte9srVyuJo/edit?tab=t.6xz01h51dvh2) · [API](API_INVENTORY.md) · [Regression](../tests/reports/orbit-migration/REGRESSION_REPORT.md)

## Phạm vi màn hình

| Phần | Màn hình đã chuyển thành React |
|---|---|
| Account Access | SCR01 Đăng ký, SCR02 Đăng nhập và kết thúc phiên, SCR03 Dashboard OWNER/STAFF |
| Retail Operations | SCR04 Checkout, SCR05 Lịch sử bán, SCR06 Sản phẩm/danh mục, SCR07 Nhập kho, SCR08 Tồn kho, SCR09 Điều chỉnh, SCR10 Khách hàng |
| Finance, Configuration and Reference | SCR11 Doanh thu, SCR12 Chi phí, SCR13 Lợi nhuận, SCR14 Cấu hình, SCR15 Nhân viên, SCR16 Tham khảo thuế |

Toàn bộ 16 màn hình đã có trang JSX. Chức năng hạn sử dụng, FEFO và các nội dung chưa có hoặc đang chờ DEC trong baseline giữ nguyên phạm vi triển khai. So sánh giao diện dùng cùng fixture UAT với 34 cặp ảnh. [Cấu trúc](PROJECT_STRUCTURE.md) · [Độ phủ màn hình](SCREEN_COVERAGE.md) · [So sánh Chrome](../tests/reports/orbit-migration/evidence/visual-comparison.json)

## Nhóm file thay đổi

| Đường dẫn | Thay đổi |
|---|---|
| `frontend/` | Ứng dụng Vite, 15 module trang cho 16 màn hình, React Router, AuthContext, Axios, CSS và tài nguyên UI. |
| `backend/` | Express app/server, Prisma, API routes/controllers, finance và settings services/repositories, auth middleware và cấu hình. |
| `package.json`, `package-lock.json`, `.gitignore`, `README.md` | Điều phối hai package và bộ test chung, hướng dẫn mới, loại generated artifacts khỏi Git. |
| `tests/`, `scripts/create-*-fixture.js` | Đổi import, khởi tạo app và bundle cho kiến trúc mới. Giữ kỳ vọng nghiệp vụ. Thêm smoke proxy và so sánh Chrome, cập nhật UAT runner và trình chụp ảnh. |
| `docs/`, `tests/reports/orbit-migration/` | Kế hoạch, cấu trúc, API, cách chạy, báo cáo 109 ca và bằng chứng mới. Báo cáo QA và UAT cũ giữ nguyên hash. |
| `public/`, `src/`, `prisma/`, `scripts/build.js` ở root | Chuyển vào kho rollback sau khi kiểm tra React và API. 46 file thuộc manifest trong bốn đường dẫn khớp SHA-256 sau khi chuyển. |

## Rollback theo working tree

1. Dừng tiến trình dev mới bằng Ctrl+C ở terminal đã chạy. Với UAT, chạy `powershell.exe -NoProfile -ExecutionPolicy Bypass -File tests/uat/environment.ps1 Stop -AppOnly` để giữ MySQL.
2. Giữ riêng thay đổi phát sinh sau migration. Manifest của bản sao trước migration nằm tại `test-results/orbit-migration-backup/MANIFEST.json`, cùng thư mục với các file đã sao. So hash của file nguồn trước khi phục hồi. Giữ thư mục backup ngoài vòng dọn generated artifacts.
3. Phục hồi bốn đường dẫn legacy từ `test-results/orbit-migration-backup/retired/` về đúng đường dẫn root. Với file root, test, script và tài liệu khác, dùng bản sao theo đường dẫn trong manifest. Cất riêng các package và tài liệu thêm trong lượt migration nếu quay về launcher cũ. Root `.env` được giữ tại chỗ.
4. Cài dependencies theo lockfile đã phục hồi và chạy launcher tương ứng. DB schema tương thích được giữ nguyên, rollback kiến trúc không cần reset hay chạy migration đảo ngược.

[Lệnh khởi chạy từng ứng dụng](HOW_TO_RUN_PROJECT.md) · [Bảng đối chiếu 109 ca](../tests/reports/orbit-migration/CASE_COMPARISON.md) · [Checkpoint](../tests/reports/orbit-migration/PROGRESS_CHECKPOINT.md) · [Kiểm tra checksum](../tests/reports/orbit-migration/pre-retirement-integrity.json) · [Xác minh lưu trữ legacy](../tests/reports/orbit-migration/legacy-retirement.json)
