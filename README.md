# Arunijone — Admin Panel

A full-stack, database-backed admin panel for Arunijone (online grocery & general merchandise). This project contains **only the admin panel** — no customer storefront, cart or checkout.

- **Frontend:** React 19, Vite 6, Tailwind CSS 4, React Router 7, Axios, Lucide React
- **Backend:** Node.js, Express 4, REST API, JWT, bcrypt, Multer, Helmet, CORS, rate limiting, express-validator
- **Database:** MySQL 8, mysql2/promise, relational schema with foreign keys, indexes, unique constraints and DECIMAL money columns

---

## 1. Architecture

```
Arunijone_Admin_Panel/
├── frontend/                    # React SPA (Vite)
│   └── src/
│       ├── components/          # UI kit, image picker
│       ├── layouts/             # AdminLayout (sidebar, topbar, breadcrumbs)
│       ├── pages/               # Login, Dashboard, Products, ProductForm,
│       │                        # ProductView, Categories, Inventory, ImportProducts
│       ├── services/            # Axios client + API modules
│       ├── hooks/               # Shared hooks
│       ├── context/             # AuthContext, ToastContext
│       ├── routes/              # ProtectedRoute
│       ├── assets/
│       └── utils/               # Formatting helpers
├── backend/
│   └── src/
│       ├── config/              # env, mysql2 connection pool
│       ├── controllers/         # auth, dashboard, products, categories, inventory, import
│       ├── routes/              # REST route definitions
│       ├── middleware/          # auth, validation, uploads, rate limit, errors
│       ├── validators/          # express-validator rules
│       ├── utils/               # responses, errors, files, slug helpers
│       ├── scripts/             # migrate, seed, seedAdmin
│       └── uploads/             # Local image storage (gitignored)
├── database/
│   ├── schema.sql               # 8 tables, FKs, indexes, constraints
│   └── seed.sql                 # Demo admin, category tree, products, inventory, history
├── .env.example
└── README.md
```

**Data flow:** React pages call Axios services → JWT-protected Express routes → validated controllers → parameterized mysql2 queries/transactions → MySQL. Every KPI and table is computed from database rows; there is no mock API or localStorage catalogue.

---

## 2. Database schema

| Table | Purpose | Key constraints |
| --- | --- | --- |
| `admins` | Admin accounts and roles | unique email, bcrypt hash, active flag |
| `categories` | Nested category tree | self-referencing `parent_id` FK, unique slug |
| `suppliers` | Dropshipping supplier records | indexed active flag |
| `store_locations` | Physical store/aisle locations | unique name and code |
| `products` | Catalogue, pricing, channels, status, soft delete | unique SKU/barcode/slug, indexed category/status/visibility, DECIMAL money, CHECK constraints |
| `product_images` | Multiple images per product | FK to products, primary-image flag, no comma-separated paths |
| `inventory` | One stock row per product | unique product FK, CHECK for non-negative values |
| `inventory_transactions` | Immutable stock history | FKs to inventory/product/admin, indexed by date |

Deletion policy: products use **soft deletion** (`deleted_at` + status change) so historical inventory transactions remain valid. Categories containing products or subcategories cannot be deleted; deactivate or reassign them instead.

---

## 3. Setup

### Prerequisites

- Node.js 20+ and npm
- MySQL 8.0 running locally (or a remote MySQL 8 instance)

### Step 1 — Install dependencies

```bash
npm install --prefix backend
npm install --prefix frontend
```

### Step 2 — Configure environment

```bash
npm run setup --prefix backend
```

This creates `backend/.env` with a generated `JWT_SECRET`. Edit `backend/.env`:

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=your_mysql_user
DB_PASSWORD=your_mysql_password
DB_NAME=arunijone_admin
JWT_SECRET=<long random string>
CORS_ORIGIN=http://localhost:5173
```

Generate a JWT secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Never commit `.env` files. They are excluded in `.gitignore`.

### Step 3 — Create schema and load demo data

```bash
npm run migrate --prefix backend
npm run seed --prefix backend
```

The MySQL user in `.env` needs `CREATE DATABASE` permission for the migration. `seed.sql` loads the demo admin, category tree, suppliers, locations, products, inventory and stock history.

If you created the first admin from the UI, load only the demo catalogue so your admin account is preserved:

```bash
npm run seed:data --prefix backend
```

**Demo login:** `admin@arunijone.in` / `Admin@123`

### Creating admin accounts from the UI

The sign-in page offers **Create admin account** when registration is available:

- If the `admins` table is empty (for example, after `npm run migrate` without `npm run seed`), the first account created from `/register` becomes the `super_admin`.
- Once an admin exists, registration closes automatically. To allow invite-based registration for more admins, set `ADMIN_REGISTRATION_KEY` in `backend/.env`. The registration form then asks for that key; created accounts receive the `admin` role.
- After successful creation, the user is returned to the sign-in page with the email pre-filled.

To create or reset an admin without the demo seed:

```bash
npm run seed:admin --prefix backend -- "Admin Name" "admin@example.com" "new-password"
```

### Step 4 — Run both servers

Terminal 1:

```bash
npm run dev --prefix backend       # http://localhost:4000/api
```

Terminal 2:

```bash
npm run dev --prefix frontend      # http://localhost:5173
```

Vite proxies `/api` and `/uploads` to the backend, so no CORS changes are needed for local development. Set `VITE_BACKEND_URL` before starting Vite if the API runs elsewhere.

### Production build

```bash
npm run build --prefix frontend
npm run start --prefix backend
```

Serve `frontend/dist` with nginx (or any static host) and proxy `/api` and `/uploads` to the Node process. Terminate TLS at the proxy, set `NODE_ENV=production`, use a strong `JWT_SECRET`, restrict `CORS_ORIGIN` to your admin domain, and back up MySQL regularly. Uploaded images live in `backend/src/uploads`; in a multi-instance deployment, replace this with object storage and point `image_url` at the public URL.

---

## 4. API endpoints

All endpoints except `/api/auth/login` and `/api/health` require `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/auth/login` | Sign in (rate limited), returns JWT + admin profile |
| GET | `/api/auth/registration-status` | Whether admin registration is available |
| POST | `/api/auth/register` | Create first admin, or later admins with `ADMIN_REGISTRATION_KEY` |
| POST | `/api/auth/logout` | Sign out (client discards token) |
| GET | `/api/auth/me` | Current admin profile |
| GET | `/api/dashboard/summary` | KPI cards calculated from MySQL |
| GET | `/api/dashboard/inventory-stats` | Category/type/month statistics |
| GET | `/api/dashboard/recent-activity` | Recent products, stock alerts, transactions |
| GET | `/api/products` | Paginated search/filter/sort |
| GET | `/api/products/options` | Suppliers + store locations for forms |
| GET | `/api/products/:id` | Product with images and computed margins |
| POST | `/api/products` | Create product (multipart/form-data) |
| PUT | `/api/products/:id` | Update product (multipart/form-data) |
| DELETE | `/api/products/:id` | Soft-delete product |
| POST | `/api/products/:id/images` | Upload additional images |
| DELETE | `/api/products/:id/images/:imageId` | Delete one image |
| GET | `/api/products/import/template` | Download sample CSV |
| POST | `/api/products/import` | Preview (`confirm=false`) or commit (`confirm=true`) CSV |
| GET | `/api/categories` | Category list/tree with product counts |
| GET/POST/PUT/DELETE | `/api/categories[/:id]` | Category CRUD with image upload |
| GET | `/api/inventory` | Stock list with pagination/filters |
| GET | `/api/inventory/low-stock` | Low-stock products |
| GET | `/api/inventory/out-of-stock` | Out-of-stock products |
| GET | `/api/inventory/:id/history` | Adjustment history |
| PUT | `/api/inventory/:id/adjust` | Transactional stock adjustment with history |

**Product list query parameters:** `search` (name/SKU/barcode), `category_id`, `stock_type`, `status`, `stock_status` (`low`/`out`/`in`), `website`, `pos`, `featured`, `sort` (`name`/`price`/`stock`/`created`/`updated`), `order`, `page`, `perPage`.

All responses use a consistent envelope:

```json
{ "success": true, "data": {}, "message": "...", "meta": { "pagination": {} } }
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [] } }
```

---

## 5. Functional notes

- **Images:** JPG/PNG/WebP only, 5 MB per file, up to 10 images. Files are validated before being written to `backend/src/uploads` and stored as rows in `product_images`.
- **Pricing:** Gross margin, margin %, discount and discount % are computed from MySQL DECIMAL values and shown in the UI. MRP must be at least the selling price.
- **Inventory:** Physical stock changes (create, edit, adjust, import) always write an `inventory_transactions` row inside a database transaction. Dropshipping products never deduct physical stock.
- **Sales channels:** Website and Flutter POS flags are persisted independently. The UI explicitly states that no live synchronisation is connected.
- **Import:** CSV is parsed and validated server-side (duplicates, unknown categories, numeric fields, MRP rule). A preview is returned first; only an explicit confirmation commits rows in a transaction.
- **Security:** bcrypt password hashes, JWT with expiry, protected routes, role checks for write operations, rate-limited login, Helmet headers, CORS allowlist, parameterized queries, Multer file-type/size limits, centralized error handling.

---

## 6. Current local development instance

The running development setup uses a **separate local MySQL 8 instance** on port `3307` (data directory under `C:\Users\acer\AppData\Local\Temp\opencode\mysql-arunijone`) because the machine's main MySQL on `3306` did not have known credentials. `backend/.env` points to that port.

- Admin created through the UI: `dhanapal@gmail.com` / `Dhanapal@123` (`super_admin`).
- Demo catalogue loaded with `npm run seed:data --prefix backend` (21 categories, 12 products, 12 inventory rows).
- To move back to the main MySQL server, set `DB_PORT=3306` and the correct `DB_USER` / `DB_PASSWORD` in `backend/.env`, then re-run `npm run migrate` and either `npm run seed` or `npm run seed:data`.

## 7. Testing checklist

1. Sign in with the seeded admin; confirm invalid credentials are rejected.
2. Create a product with images; verify the row appears in the list and image files exist on disk.
3. Edit prices and stock; verify margins update and a stock transaction is recorded.
4. Toggle Website/POS visibility, reload, and confirm values persist.
5. Filter/search by name, SKU, barcode, category, stock type, status and stock level.
6. Adjust stock from Inventory and open history to confirm previous/new stock, reason, user and time.
7. Create nested categories, upload a category image, and try deleting a category in use.
8. Download the CSV template, upload it with a duplicate SKU, confirm the preview error, then import a corrected file.
9. Delete a product and confirm it disappears from the list while history remains in MySQL.
