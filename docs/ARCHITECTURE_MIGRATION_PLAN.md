# Kế hoạch chuyển kiến trúc ORBIT

Baseline là working tree nhánh `feature/finance-config-reference`, HEAD `63bb737`, có 23 file tracked đã sửa và các migration, fixture, test và báo cáo chưa commit. Theo RDS V4, mục tiêu là React/Vite/Tailwind ở trình duyệt và Node/Express/Prisma/MySQL ở backend. [RDS](https://docs.google.com/document/d/1YMxEg-GsBt5V6NFCrtshLIz9-Vw7mo-5Yte9srVyuJo/edit?tab=t.6xz01h51dvh2)

| Hiện tại | Đích | Tiêu chí giữ tương thích |
|---|---|---|
| `src/server.js`, `src/auth.js` | `backend/src` với entrypoint, app, routes, controllers, services và repositories cho finance/settings, auth middleware | Giữ method, path, status, DTO, transaction, store scope và session |
| `prisma/` | `backend/prisma/` | So SHA-256 schema và từng migration; chỉ migrate schema regression mới |
| `public/index.html`, CSS, icon, font | `frontend/index.html`, `frontend/src/assets`, dependencies font của frontend | Giữ CSS, font, màu và bố cục; Tailwind không reset CSS cũ |
| `public/access/app.js`, routes, layouts và services | React Router hash navigation, auth context, layouts JSX, Axios | Giữ deep links, cookie HttpOnly, request header, lỗi và role guard |
| `public/access/screens/scr01–16` | `frontend/src/pages` | Chuyển state và events sang React; không thêm behavior cho màn thiếu chức năng |
| Root npm scripts và QA/UAT | Hai package riêng, root điều phối tests | Giữ ca và expected, ghi rõ chỉnh đường dẫn hoặc hạ tầng |

- Phần 1 SCR01 đăng ký, SCR02 đăng nhập và đăng xuất, SCR03 dashboard. Phần 2 SCR04 POS, SCR05 lịch sử, SCR06 sản phẩm, SCR07 nhập kho, SCR08 tồn, SCR09 điều chỉnh, SCR10 khách. Phần 3 SCR11 doanh thu, SCR12 chi phí, SCR13 lợi nhuận, SCR14 cài đặt, SCR15 nhân viên, SCR16 bài tham khảo.
- API gồm auth config/register/login/logout/me, dashboard, categories, products/variants, customers và lịch sử khách, batches, stock-movements, adjustments, sales, revenue/profit, expenses, staff, store settings và tax articles. Inventory chi tiết được đối chiếu khi tách routes.
- Cookies hoạt động cùng origin qua Vite proxy. Regression dùng MySQL riêng và Chrome; không dùng UAT đang có để ghi fixtures. Cổng 3000 đang có tiến trình khác, dùng port QA riêng cho thử nghiệm.
- Rủi ro chính là focus và trạng thái form khi chuyển render, race khi đổi kỳ, checkout kết quả chưa xác định, chính sách quyền STAFF, thứ tự middleware và độ chính xác số tiền. Kiểm tra N01, N03, test tài chính, quyền, Chrome desktop/mobile và ảnh QA/UAT gốc.
- Giữ DEC01–DEC09 và ba lỗi baseline. Chỉ bỏ legacy sau khi React thay thế được và test xác nhận. Khi cần rollback, dùng checkpoint file-by-file đã sao các file có thay đổi cùng nội dung chưa commit. Không dùng reset/stash, không rollback dữ liệu MySQL.
