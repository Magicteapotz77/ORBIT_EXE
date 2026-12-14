# Chạy ORBIT với hai terminal

Yêu cầu Node.js 24+, npm, MySQL 8 và Chrome để chạy E2E. Cài root dependencies cho test, còn hai ứng dụng tự quản lý dependencies qua lockfile riêng.

## Terminal 1 · Backend

```powershell
cd backend
npm ci
Copy-Item .env.example .env
```

Điền `DATABASE_URL` với schema dev hoặc QA riêng. Backend đọc `HOST`, `PORT`, `ORBIT_BUSINESS_TYPES`, `SESSION_TTL_HOURS` và `APP_ORIGIN` nếu cần giới hạn origin rõ ràng. Đặt các loại hình đã được nhóm phê duyệt. Mảng rỗng giữ đăng ký ở trạng thái chưa cấu hình. Kiểm tra đúng database trước khi chạy migration.

```powershell
npm run build
npm run db:deploy
npm start
```

Backend mặc định ở `http://127.0.0.1:3000`. Kiểm tra bằng `Invoke-RestMethod http://127.0.0.1:3000/api/auth/config`. Nếu port đã bị chiếm, dùng `Get-NetTCPConnection -LocalPort 3000 -State Listen` để xác định tiến trình. Nếu cần chạy ở cổng khác, đặt `PORT` và cấu hình upstream tương ứng.

## Terminal 2 · Frontend

```powershell
cd frontend
npm ci
npm run dev
```

Mở [http://localhost:5173](http://localhost:5173). Vite proxy `/api` sang cổng 3000 theo mặc định. Nếu backend chạy ở 43183, đặt `$env:ORBIT_API_UPSTREAM='http://127.0.0.1:43183'` trong terminal này trước `npm run dev` hoặc đặt biến trong `frontend/.env`. Biến này thuộc cấu hình proxy Vite. Khi phát hành, host tĩnh `frontend/dist` và reverse proxy đường dẫn `/api` cùng origin về Express. Production backend yêu cầu HTTPS origin chính xác theo cơ chế cũ. Dùng Ctrl+C trong terminal tương ứng để dừng frontend hoặc backend.

## Các suite

Tại root sau khi đã cài cả hai package:

```powershell
npm ci
npm run build
npm test
$env:TEST_DATABASE_URL='mysql://<tai-khoan-qa>@127.0.0.1:<port>/<schema>_test'
npm run test:integration
npm run test:browser
npm run test:frontend
```

Áp schema bằng `npm run db:deploy` với `DATABASE_URL` trỏ đúng database QA trước khi chạy các suite cần MySQL. Test browser dùng Chrome installed. Các tài liệu và bằng chứng trước migration vẫn giữ tại thư mục QA/UAT.

Smoke test trên hai tiến trình chạy bằng `node --test tests/migration-proxy.js`. Test đăng ký một cửa hàng mới, nên chỉ chạy khi backend dev đang trỏ vào schema kiểm thử có business type `TEST_ONLY`. Có thể đổi URL kiểm thử bằng `ORBIT_MIGRATION_FRONTEND` và `ORBIT_MIGRATION_BACKEND`.

## UAT trên máy hiện tại

Runner tiếp tục dùng schema `orbit_manual_uat_test` và cổng 43182/33418. Sau khi kết thúc thao tác UAT đang mở, chạy Stop rồi Start để đổi tiến trình cũ sang bản dựng React. Runner build frontend và mount bundle tương thích với URL UAT hiện có. Sau khi cài hai package, thực thi tại root:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tests/uat/environment.ps1 Stop -AppOnly
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tests/uat/environment.ps1 Start
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tests/uat/environment.ps1 Status
```

Thao tác chỉ dừng tiến trình do runner theo dõi, MySQL và dữ liệu fixture được giữ. Dùng Stop không kèm AppOnly nếu muốn dừng cả MySQL UAT. Nếu Prisma Client cần generate lại trên Windows, dừng các tiến trình Node đang sử dụng client đó trước khi chạy build backend để tránh khóa DLL.
