# Shop POS System (MERN)

Full-stack point-of-sale system: inventory, billing/checkout, PDF receipts, sales history, refunds, role-based auth (admin/cashier), and reports/analytics.

## Stack
- Backend: Node.js, Express, MongoDB (Mongoose), JWT auth, PDFKit for receipts
- Frontend: React (Vite), Tailwind CSS, React Router, Recharts, Axios

## Features
- **Auth & Roles**: JWT login/register, two roles — `admin` and `cashier` — enforced on every protected route. First registered user auto-becomes `admin`; public self-registration always creates a `cashier`. Admins get a **Users** page to create accounts with a chosen role, promote/demote, and enable/disable accounts (an admin can't demote or disable themselves, to avoid lockout).
- **Inventory** (admin): CRUD products, SKU, barcode, price, cost, stock, low-stock threshold.
- **POS / Billing** (all roles): barcode scan-to-add, product search, cart, discount/tax, **split payments** (e.g. part cash + part card in one sale), change calc, stock auto-deducted on sale.
- **Customers & Loyalty**: lookup/register customers by phone at checkout, 1 point earned per Rs. 100 spent, redeem points as a discount (1 point = Rs. 1) — tracked per-customer with purchase history and reversed automatically on refund.
- **Receipts**: PDF generated per sale, itemized payment breakdown when split, shows loyalty points earned/redeemed/balance when a customer is attached.
- **Sales History**: filter by date, view receipts, refund (admin, restores stock + reverses loyalty points).
- **Reports** (admin): revenue/sales summary, revenue-by-day chart, top-selling products, low-stock alerts.

> **Security note**: earlier versions let the public `/api/auth/register` endpoint accept a `role` field directly in the request body — meaning anyone could self-register as `admin`. This has been fixed: public registration is always `cashier` (except the very first user). Only an authenticated admin can create accounts with elevated roles, via `POST /api/auth/users`.

## Setup

### Backend
```bash
cd backend
cp .env .env   # edit MONGO_URI / JWT_SECRET
npm install
npm run dev             # nodemon, http://localhost:5000
```

> Note: `createSale`/`refundSale` use MongoDB transactions (`mongoose.startSession`), which require MongoDB to run as a **replica set** (even a single-node one). If you're on a plain standalone `mongod` locally, either:
> - run `mongod --replSet rs0` and then `rs.initiate()` once in the mongo shell, or
> - use MongoDB Atlas (replica set by default), or
> - ask me to swap the transactional logic for a non-transactional version.

### Frontend
```bash
cd frontend
npm install
npm run dev              # http://localhost:5173, proxies /api to :5000
```

### First run
1. Start backend + frontend.
2. Go to `/register`, create the first account — it becomes `admin` automatically.
3. As admin, add products in **Inventory**.
4. Go to **Point of Sale** to ring up sales; **Reports** for analytics.
5. Create additional `cashier` accounts via `/register` (or admin can promote via `PATCH /api/auth/users/:id`).

## API Overview
| Method | Route | Access |
|---|---|---|
| POST | /api/auth/register | public |
| POST | /api/auth/login | public |
| GET | /api/products | auth |
| POST/PUT/DELETE | /api/products | admin |
| GET | /api/auth/users | admin |
| POST | /api/auth/users | admin (create user with chosen role) |
| PATCH | /api/auth/users/:id | admin (role/active toggle) |
| GET | /api/products/barcode/:code | auth |
| POST | /api/sales | auth (accepts `payments: [{method, amount}]` for split payments; deducts stock, applies/earns loyalty points) |
| GET | /api/sales/:id/receipt | auth (PDF) |
| POST | /api/sales/:id/refund | admin (restores stock, reverses points) |
| GET/POST/PUT/DELETE | /api/customers | auth (delete: admin) |
| GET | /api/customers/lookup?phone= | auth |
| GET | /api/customers/:id/sales | auth (purchase history) |
| GET | /api/reports/summary, /sales-by-day, /top-products, /low-stock | admin |

## Not included (fast follow ideas)
- Multi-branch/warehouse stock
- Supplier/purchase-order tracking
- Camera-based barcode scanning (current setup expects a USB/BT hardware scanner acting as a keyboard)
