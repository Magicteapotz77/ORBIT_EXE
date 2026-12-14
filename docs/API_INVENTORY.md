# API inventory

Path dưới đây tương đối với `/api`. Express vẫn dùng cùng xác thực, role, giá trị response và store scope. Route path và verb được giữ qua chuyển thư mục.

| Nhóm | Method và path | Vai trò |
|---|---|---|
| Auth | GET /auth/config, POST /auth/register, POST /auth/login, POST /auth/logout, GET /auth/me | Config/đăng ký/đăng nhập công khai theo guard, me cần phiên |
| Dashboard | GET /dashboard | OWNER và STAFF. Finance chỉ có ở OWNER |
| Catalog | GET /categories, POST /categories, PUT /categories/:id | Đọc OWNER/STAFF, ghi OWNER |
| Products | GET /products, POST /products, PUT /products/:id, POST /products/:id/variants, PUT /products/:id/variants/:variantId | Đọc OWNER/STAFF, ghi OWNER |
| Customers | GET /customers, POST /customers, PUT /customers/:id, GET /customers/:id/sales | Đọc hồ sơ OWNER/STAFF, ghi và lịch sử OWNER |
| Stock | GET /batches, POST /batches, GET /stock-movements, POST /adjustments | OWNER quản lý, STAFF đọc lô đã loại field giá vốn |
| Sales | POST /sales, GET /sales, GET /sales/:id | Tạo OWNER/STAFF, lịch sử và detail OWNER (STAFF history policy chờ duyệt) |
| Finance | GET /reports/revenue, GET /reports/profit | OWNER, from/to theo Asia/Ho_Chi_Minh |
| Expense | GET /expenses, POST /expenses, PUT /expenses/:id | OWNER, danh sách lọc kỳ/phân trang và tổng toàn kỳ |
| Staff | GET /staff, POST /staff, PATCH /staff/:id | OWNER, chỉ membership STAFF |
| Settings | GET /store/settings, PUT /store/settings | OWNER của store phiên |
| Tax reference | GET /tax-articles, GET /tax-articles/:id | OWNER đọc reference dùng chung |

Clients gửi `X-Orbit-Request: 1` ở mutation. Mã phiên opaque được giữ trong cookie HttpOnly, không chuyển sang browser token storage. Axios dùng URL `/api/` cùng origin. Số tiền report và Expense dùng chuỗi theo hợp đồng hiện tại, giao diện định dạng bằng BigInt và giữ phần thập phân mức 3 của COGS/profit.
