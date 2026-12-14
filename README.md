# ORBIT Retail

ORBIT dùng React, Vite và Tailwind cho frontend, Express, Prisma và MySQL 8 cho REST API. Yêu cầu Node 24+. Mỗi ứng dụng có package.json và lockfile riêng.

SCR01 registration, SCR02 sign-in/logout, and SCR03 OWNER/STAFF dashboards provide account access. SCR04–SCR10 provide Retail Operations: product/category catalog, customer records, stock receipt, stock review, stock adjustments, POS checkout and sales history. Product variants are supported for SKU/size/color-specific prices, receiving batches, inventory and POS checkout. Product expiry/HSD fields, alerts and FEFO rules are excluded; sales allocate FIFO stock and preserve historical unit-cost snapshots.

## Chạy local

Terminal backend dùng `cd backend`, `npm ci`, cấu hình `.env` theo `.env.example`, kiểm tra đúng schema dev, chạy `npm run db:deploy` rồi `npm start`. Terminal frontend dùng `cd frontend`, `npm ci`, `npm run dev`. Mở [http://localhost:5173](http://localhost:5173). Backend mặc định tại cổng 3000, Vite proxy `/api` tới backend.

Xem [hướng dẫn cài đặt, đổi cổng và UAT](docs/HOW_TO_RUN_PROJECT.md), [cấu trúc project](docs/PROJECT_STRUCTURE.md) và [API inventory](docs/API_INVENTORY.md).

## Checks

`npm ci` tại root cài Playwright. Chạy `npm run build` trước `npm test` và browser suites. Đặt `TEST_DATABASE_URL` trỏ schema loopback hậu tố `_test` đã migrate, chạy `npm run test:integration`, `npm run test:browser`, `npm run test:frontend`. Chrome cần được cài sẵn. Ảnh mặc định nằm trong `test-results/`. Có thể dùng `npm run audit:mockups -- <path>` cho bộ mockup của nhóm.

## Team workflow

Branch from current `main`, use separate development and test schemas, and open a pull request for review. Extend a screen through its registered module and service adapter. Keep role and store authorization on the server and document any integration that still requires an RDS decision. Run the build and the checks for your changes before requesting review.

Xem [Account Access](docs/ACCOUNT_ACCESS.md) cho quy tắc phiên và schema, [kế hoạch migration](docs/ARCHITECTURE_MIGRATION_PLAN.md) cho phạm vi chuyển đổi và [báo cáo migration](docs/ARCHITECTURE_MIGRATION_REPORT.md) cho kết quả và rollback.
