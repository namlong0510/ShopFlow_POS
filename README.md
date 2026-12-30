<<<<<<< HEAD
# ShopFlow POS — Fullstack 3 Tầng

```text
Frontend – React (frontend/)
   ↕  REST API / HTTP JSON (cổng 5173 → proxy /api → 8080)
Backend – Node.js / Express + TypeScript (backend/)
   Routes → Middlewares → Controllers → Validators → Services → Repositories
   ↓
SQL Server – ShopFlowPOS (database/)
   Products · Categories · Inventory · Orders · Customers · Payments · Roles · Users
```

## Cách chạy nhanh

### 1. Database (SQL Server)
```powershell
sqlcmd -S ".\SQLEXPRESS" -E -C -i database\01_schema.sql
sqlcmd -S ".\SQLEXPRESS" -E -C -i database\02_seed.sql
sqlcmd -S ".\SQLEXPRESS" -E -C -i database\03_procedures.sql
```

### 2. Backend (`backend/` — cổng `8080`)
Tạo `backend\.env` (`DB_SERVER=localhost`, `DB_PORT=1433`, `DB_DATABASE=ShopFlowPOS`, `DB_USER`, `DB_PASSWORD`, `PORT=8080`), sau đó:
```powershell
cd backend
npm install
npm run dev
```

### 3. Frontend (`frontend/` — cổng `5173`)
```powershell
cd frontend
npm install
npm run dev
```
Mở `http://localhost:5173`.
=======
# ShopFlow_POS
>>>>>>> a2bf4dbaf2e24b45b7433cd54f704458e0e44c2a
