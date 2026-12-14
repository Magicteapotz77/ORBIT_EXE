# Cấu trúc ORBIT

```text
ORBIT_EXE/
  backend/
    prisma/                  # Schema và 7 migration MySQL giữ nguyên byte
    src/
      app.js                 # Express, thứ tự middleware, JSON errors
      server.js              # HTTP startup và shutdown
      config/prisma.js       # Prisma client export cho test và fixture
      middlewares/auth.js    # Phiên HttpOnly, CSRF header, membership
      routes/
        retail.js            # Danh mục, sản phẩm, khách, nhập/điều chỉnh, POS
        finance.js           # Revenue, OPEX, profit
        management.js        # Staff, settings, tài liệu thuế
        dashboard.js
      controllers/           # Request, quyền và DTO cho từng nhóm route
      services/              # Transaction báo cáo và Store Configuration
      repositories/          # SQL tổng hợp, phân trang và khóa cửa hàng
      utils/http.js          # Lỗi HTTP và store từ phiên
    package.json
    package-lock.json
  frontend/
    public/orbit.svg
    src/
      assets/                # CSS và Tailwind theme/utilities
      components/            # Form, modal, bảng, phân trang, ngày, feedback
      context/AuthContext.jsx
      hooks/                 # Lifecycle request, write và filter
      layouts/ProtectedLayout.jsx
      pages/                 # AuthPage, Dashboard, JSX SCR04–SCR16
      routes/                # React Router, hash adapter, authorization policy
      services/              # Axios transport và REST calls
      utils/format.js        # Giữ precision số tiền khi format
      App.jsx
      main.jsx
    package.json
    package-lock.json
    vite.config.js
  docs/
  tests/
  README.md
```

Route backend giữ path và gắn controller. Finance và Store Configuration tách service điều phối transaction và repository chứa truy vấn. Các transaction retail và membership còn lại được chuyển cùng code xử lý hiện có để giữ phạm vi thay đổi nhỏ. Middleware auth tiếp tục sở hữu vòng đời phiên. Frontend dùng REST và Vite proxy cùng origin trong dev. Bộ Chrome/UAT có thể mount bản build frontend trên origin thử nghiệm. Hai package cài đặt và build độc lập. Root giữ lệnh điều phối và Playwright dùng cho QA.
