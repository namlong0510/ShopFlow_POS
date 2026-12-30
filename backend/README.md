# ShopFlow POS — Backend TypeScript (Layered Architecture)

Luồng xử lý chuẩn:

```text
Request → routes/ → middlewares/ (auth) → controllers/ → validators/ → services/ → repositories/ → SQL Server (config/database.ts)
                                                                                                         ↓
Response ← middlewares/error.middleware.ts ←─────────────────────────────────────────────────────────────┘
```

## Cách chạy

1. Giải nén thư mục `backend/` vào dự án `shopflow-pos/`.
2. Tạo file `backend/.env` (dùng cổng `8080` và `DB_SERVER=localhost`, `DB_PORT=1433` sau khi đã bật TCP/IP trên `SQLEXPRESS`).
3. Cài đặt & chạy:
   ```powershell
   cd backend
   npm install
   npm run dev
   ```
4. Kiểm tra: `http://localhost:8080/api/health`
