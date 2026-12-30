# ShopFlow POS — Fullstack 3 Tầng

Hệ thống quản lý bán hàng, kho hàng, khách hàng và báo cáo theo phân quyền **4 vai trò** (`customer`, `staff`, `manager`, `admin`), xây dựng theo kiến trúc 3 tầng:

```text
Frontend – React + Vite + TypeScript (frontend/)
   ↕  REST API / HTTP JSON (local: cổng 5173 → proxy /api → 8080)
Backend – Node.js / Express + TypeScript (backend/)
   Routes → Middlewares → Controllers → Validators → Services → Repositories
   ↓
SQL Server – ShopFlowPOS (database/)
   Products · Categories · Inventory · Orders · Customers · Payments · Roles · Permissions · Users
```

## Phân quyền & tài khoản mẫu

Backend tự động khởi tạo 4 tài khoản mẫu khi chạy lần đầu (`ensureDefaultUsers()` trong `backend/src/services/auth.service.ts`):

| Vai trò | Tài khoản | Mật khẩu | Quyền chính trên hệ thống |
| :--- | :--- | :--- | :--- |
| **Người mua** (`customer`) | `khach1` | `khach123` | Xem mặt hàng (ẩn giá vốn & tồn kho), đặt mua, thanh toán, xem & in hóa đơn đã mua, cập nhật hồ sơ cá nhân |
| **Nhân viên** (`staff`) | `staff` | `staff123` | Xem thông tin khách hàng, kiểm tra danh sách hàng hóa & tồn kho, xem & in hóa đơn |
| **Quản lý** (`manager`) | `quanly` | `quanly123` | Quản lý nhân viên (`staff`), thêm/sửa/xóa mặt hàng & danh mục, điều chỉnh kho, xem báo cáo doanh thu, xuất CSV, xem mặt hàng bán nhiều nhất / ít nhất |
| **Admin** (`admin`) | `admin` | `admin123` | Toàn quyền chỉnh sửa thông tin (cả khách hàng, mặt hàng, kho, đơn hàng, báo cáo) và tab **Hệ thống** (giám sát server & phân quyền tài khoản) |

> **Lưu ý:** Sau khi chạy tạo database, nhớ chạy `database/08_fix_permissions.sql` để SQL Server nạp đủ quyền (bao gồm `server:admin`, `customers:read`, `reports:read`, ...) cho cả 4 vai trò.

## Hướng dẫn chạy local

### 1. Database (SQL Server)
Chạy lần lượt các script trong thư mục `database/` bằng SSMS hoặc `sqlcmd` (thay `.\SQLEXPRESS` bằng tên server của bạn):

```powershell
sqlcmd -S ".\SQLEXPRESS" -E -C -i database\01_schema.sql
sqlcmd -S ".\SQLEXPRESS" -E -C -i database\02_seed.sql
sqlcmd -S ".\SQLEXPRESS" -E -C -i database\03_procedures.sql
sqlcmd -S ".\SQLEXPRESS" -E -C -i database\04_rbac_enforcement.sql
sqlcmd -S ".\SQLEXPRESS" -E -C -i database\08_fix_permissions.sql
```

### 2. Backend (`backend/` — cổng `8080`)
Tạo file `backend/.env`:

```env
DB_SERVER=localhost
DB_PORT=1433
DB_DATABASE=ShopFlowPOS
DB_USER=sa
DB_PASSWORD=your_password
PORT=8080
```

Sau đó cài thư viện và chạy:

```powershell
cd backend
npm install
npm run dev
```

Kiểm tra backend hoạt động tại: `http://localhost:8080/api/health`

### 3. Frontend (`frontend/` — cổng `5173`)

```powershell
cd frontend
npm install
npm run dev
```

Mở trình duyệt tại: `http://localhost:5173`

## Các nhóm API chính (tiền tố `/api`)

Danh sách đường dẫn và hàm gọi API tập trung tại `frontend/src/api/endpoints.ts`:

- **Health & Auth**: `/health`, `/auth/login`, `/auth/register`, `/auth/me`
- **Products & Categories**: `/products`, `/products/:id`, `/categories`
- **Customers**: `/customers`, `/customers/:id`
- **Orders & Payments**: `/orders`, `/orders/:id/invoice`, `/payments`
- **Inventory**: `/inventory/low-stock`, `/inventory/:productId/adjust`
- **Shop (Khách hàng)**: `/shop/catalog`, `/shop/my-orders`, `/shop/my-profile`, `/shop/buy`
- **Reports**: `/reports/profit`, `/reports/inventory-movements`, `/reports/product-sales`, `/reports/orders-csv`
- **Admin**: `/admin/server-status`, `/admin/users`, `/admin/users/:id/role`, `/admin/products/bulk-import`

## Deploy Frontend lên Cloudflare Pages (`.pages.dev`)

Frontend đọc URL backend qua biến môi trường `VITE_API_BASE` (mặc định `/api` khi chạy local).

```powershell
cd frontend

# Đăng nhập Cloudflare (chỉ lần đầu)
npx wrangler login

# Build & deploy trỏ tới URL backend public
$env:VITE_API_BASE="https://<ten-backend-hoac-tunnel>/api"
npm run build
npx wrangler pages deploy dist --project-name=shopflow-pos --branch=main
```

*(Backend sử dụng Express + `mssql` nên cần chạy trên Node.js server/VPS/cloud hoặc mở cổng tạm bằng `cloudflared tunnel --url http://localhost:8080` khi demo.)*
