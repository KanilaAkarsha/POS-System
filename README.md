# Shop POS System (MERN)

Full-stack point-of-sale system: inventory, billing/checkout, PDF receipts, sales history, refunds, role-based auth (admin/cashier), and reports/analytics.

## Stack
- Backend: Node.js, Express, MongoDB (Mongoose), JWT auth, PDFKit for receipts
- Frontend: React (Vite), Tailwind CSS, React Router, Recharts, Axios

## Features
- **Auth**: JWT login/register. First registered user auto-becomes `admin`, everyone else defaults to `cashier`.
- **Inventory** (admin): CRUD products, SKU, price, cost, stock, low-stock threshold.
- **POS / Billing** (all roles): product search, cart, discount/tax, cash/card payment, change calc, stock auto-deducted on sale.
- **Receipts**: PDF generated per sale (80mm thermal-receipt style), viewable/printable.
- **Sales History**: filter by date, view receipts, refund (admin, restores stock).
- **Reports** (admin): revenue/sales summary, revenue-by-day chart, top-selling products, low-stock alerts.

## Setup

### Backend
```bash
cd backend
cp .env.example .env   # edit MONGO_URI / JWT_SECRET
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
| POST | /api/sales | auth (creates sale, deducts stock) |
| GET | /api/sales/:id/receipt | auth (PDF) |
| POST | /api/sales/:id/refund | admin |
| GET | /api/reports/summary, /sales-by-day, /top-products, /low-stock | admin |

## Not included (fast follow ideas)
- Barcode scanner input (works out of the box if scanner types into search box + Enter)
- Multi-branch/warehouse stock
- Customer accounts / loyalty points
- Supplier/purchase-order tracking
