# Amazon-Style Authentication & Cart System — Technical Design Document

> **Status:** Design baseline (v1.0) — authored before implementation.
> **Owner:** Lead Engineer
> **Scope:** Session + cookie authentication (no JWT/OAuth), MySQL-backed sessions, guest→user cart merge.
> **Audience:** Every subsequent build step MUST conform to this document.

---

## 1. Purpose & Non-Goals

### 1.1 Purpose
A production-grade, Amazon-like web application providing:
- Session/cookie authentication (register, login, logout, session persistence).
- A product catalog (read-only for v1).
- A shopping cart that works for **guests** (session-stored) and **authenticated users** (MySQL-stored), with automatic **merge on login**.

### 1.2 Explicit Non-Goals (v1)
- No JWT, Passport.js, Firebase, Auth0, OAuth, NextAuth. **Auth is sessions + cookies only.**
- No payment/checkout pipeline.
- No product write APIs (catalog is seeded).
- No admin UI (but the DB and middleware are designed to allow roles later).
- No image upload flow yet (`multer` is wired for future use only).

---

## 2. Technology Decisions

| Layer | Choice | Rationale |
|---|---|---|
| Frontend framework | React 19 | Requirement. Uses concurrent features + `use`-friendly patterns. |
| Routing | React Router v6+ | SPA route protection via wrapper components. |
| HTTP client | Axios (single instance, `withCredentials: true`) | Cookies must ride every request for session auth. |
| State | Context API (`AuthContext`, `CartContext`) | Requirement; avoids Redux overhead for this scope. |
| Styling | **CSS Modules** | Chosen over Tailwind: component-scoped, no build/purge config, maps cleanly to the component folder structure. |
| Backend | Node.js + Express.js | Requirement. |
| DB | MySQL 8 | Requirement. |
| Session store | `express-session` + `express-mysql-session` | Sessions persisted in MySQL so they survive server restarts and scale horizontally. |
| Password hashing | `bcrypt` (cost 12) | Industry standard adaptive hashing. |
| Validation | `express-validator` | Declarative, chainable request validation + sanitization. |
| Security | `helmet`, `cors`, `cookie-parser`, `express-rate-limit` | Headers, cross-origin cookie handling, cookie parsing, brute-force protection. |
| Logging | `morgan` | HTTP access logs (dev + prod formats). |
| Config | `dotenv` | Secrets/config out of source. |
| Future uploads | `multer` | Wired, not yet exposed. |

---

## 3. High-Level Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                        BROWSER (React 19 SPA)                  │
│                                                                │
│  Pages ── Layouts ── Components                                │
│    │                                                           │
│  Contexts: AuthContext, CartContext                            │
│    │                                                           │
│  services/ (axios instance, withCredentials:true)              │
└───────────────────────────────┬──────────────────────────────┘
                                 │  HTTP + Cookie (connect.sid)
                                 │  CORS: credentials true, single origin
┌───────────────────────────────▼──────────────────────────────┐
│                    EXPRESS APP (app.js)                        │
│                                                                │
│  helmet → cors → morgan → cookie-parser → json/urlencoded →   │
│  express-session(store: MySQLStore) →                          │
│  routes → controllers → services → models → MySQL pool        │
│                                                                │
│  Cross-cutting: rate limiter, validators, auth middleware,    │
│  404 handler, global error handler                            │
└───────────────────────────────┬──────────────────────────────┘
                                 │  mysql2/promise pool
┌───────────────────────────────▼──────────────────────────────┐
│                          MySQL 8                               │
│  users · products · carts · cart_items · sessions             │
└──────────────────────────────────────────────────────────────┘
```

**Request lifecycle (authenticated):**
1. Browser sends request with `connect.sid` cookie (httpOnly).
2. `express-session` loads session row from MySQL `sessions` table.
3. Auth middleware checks `req.session.user`.
4. Controller (thin) validates → calls service (business logic) → service calls model (SQL).
5. Response returned; `rolling: true` refreshes cookie expiry.

---

## 4. Folder Structure (authoritative)

```
Authenticationapp/
├── docs/
│   └── ARCHITECTURE.md          ← this file
├── backend/
│   ├── config/
│   │   ├── db.js                # mysql2 pool
│   │   ├── session.js           # express-session + MySQLStore config
│   │   └── env.js               # validated env loader
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── product.controller.js
│   │   └── cart.controller.js
│   ├── middlewares/
│   │   ├── auth.middleware.js       # requireAuth
│   │   ├── authorize.middleware.js  # requireRole (future admin)
│   │   ├── validate.middleware.js   # express-validator result handler
│   │   ├── notFound.middleware.js   # 404
│   │   └── error.middleware.js      # global exception handler
│   ├── models/
│   │   ├── user.model.js
│   │   ├── product.model.js
│   │   └── cart.model.js
│   ├── services/
│   │   ├── auth.service.js
│   │   ├── product.service.js
│   │   └── cart.service.js          # includes guest→user merge
│   ├── routes/
│   │   ├── index.js
│   │   ├── auth.routes.js
│   │   ├── product.routes.js
│   │   └── cart.routes.js
│   ├── validators/
│   │   ├── auth.validator.js
│   │   └── cart.validator.js
│   ├── utils/
│   │   ├── ApiError.js
│   │   ├── ApiResponse.js
│   │   └── asyncHandler.js
│   ├── database/
│   │   ├── schema.sql
│   │   └── seed.sql
│   ├── public/
│   ├── uploads/                     # multer target (future)
│   ├── app.js                       # express app assembly (no listen)
│   ├── server.js                    # http listen + graceful shutdown
│   ├── .env.example
│   └── package.json
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── Header/
    │   │   ├── ProductCard/
    │   │   ├── CartItem/
    │   │   ├── ProtectedRoute/
    │   │   └── Toast/
    │   ├── pages/
    │   │   ├── Home/
    │   │   ├── Login/
    │   │   ├── Register/
    │   │   ├── Cart/
    │   │   └── ProductDetail/
    │   ├── layouts/
    │   │   └── MainLayout/
    │   ├── hooks/
    │   │   ├── useAuth.js
    │   │   └── useCart.js
    │   ├── contexts/
    │   │   ├── AuthContext.jsx
    │   │   └── CartContext.jsx
    │   ├── services/
    │   │   ├── api.js               # axios instance
    │   │   ├── auth.service.js
    │   │   ├── product.service.js
    │   │   └── cart.service.js
    │   ├── utils/
    │   │   └── validators.js
    │   ├── assets/
    │   ├── App.jsx
    │   └── main.jsx
    ├── .env.example
    ├── index.html
    └── package.json
```

---

## 5. Database Design

### 5.1 Entity-Relationship (logical)

```
users (1) ───< (1) carts (1) ───< (N) cart_items >─── (1) products
                                                     
sessions   (standalone, managed by express-mysql-session)
```

- One user has at most one persistent cart.
- A cart has many cart_items; each cart_item references one product.
- `cart_items` has a UNIQUE(cart_id, product_id) constraint → **prevents duplicate items** (quantity is incremented instead).

### 5.2 DDL (canonical — mirrored in `backend/database/schema.sql`)

```sql
CREATE TABLE users (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  first_name    VARCHAR(50)  NOT NULL,
  last_name     VARCHAR(50)  NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  mobile        VARCHAR(20)  NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('user','admin') NOT NULL DEFAULT 'user',  -- future authorization
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                  ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE products (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title       VARCHAR(255) NOT NULL,
  description TEXT,
  brand       VARCHAR(120),
  category    VARCHAR(120),
  image       VARCHAR(500),
  price       DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  stock       INT UNSIGNED NOT NULL DEFAULT 0,
  rating      DECIMAL(2,1) NOT NULL DEFAULT 0.0,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_products_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE carts (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    BIGINT UNSIGNED NOT NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_carts_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE cart_items (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  cart_id    BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  quantity   INT UNSIGNED NOT NULL DEFAULT 1,
  CONSTRAINT fk_items_cart    FOREIGN KEY (cart_id)    REFERENCES carts(id)    ON DELETE CASCADE,
  CONSTRAINT fk_items_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  CONSTRAINT uq_cart_product  UNIQUE (cart_id, product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

### 5.3 Sessions table
Created automatically by `express-mysql-session` (schema: `session_id VARCHAR(128) PK`, `expires INT`, `data MEDIUMTEXT`). We set `createDatabaseTable: true` once, then can pin the schema. No password or PII beyond `session.user = {id, email, first_name, role}` is stored.

---

## 6. Authentication & Session Design

### 6.1 What lives in the session
```js
req.session.user = { id, email, first_name, role };   // NEVER password_hash
req.session.cart = [ { product_id, quantity } ];       // guests only, pre-login
```

### 6.2 Register flow
1. Validate (email format, password policy, mobile, required fields) — `express-validator`.
2. Reject if email already exists (409).
3. `bcrypt.hash(password, 12)` → store `password_hash`.
4. Do **not** auto-login by default (return 201); login is a separate step. *(Configurable.)*

**Password policy (enforced both sides):** ≥8 chars, ≥1 uppercase, ≥1 lowercase, ≥1 number, ≥1 special char.

### 6.3 Login flow (session-fixation-safe)
1. Rate-limit (see §7.4).
2. Validate input.
3. Look up user by email; `bcrypt.compare`. Generic error on failure (no user-enumeration).
4. **`req.session.regenerate()`** → new session id (prevents session fixation).
5. Set `req.session.user`.
6. **Merge guest cart** (`req.session.cart`) into DB cart (see §8.3), then clear `req.session.cart`.
7. **Remember Me:** if checked → `req.session.cookie.maxAge = 30 days`; else → `maxAge = null` (session cookie, dies on browser close).
8. Return `{ user }`.

### 6.4 Logout flow
1. `req.session.destroy()`.
2. `res.clearCookie('connect.sid', <sameCookieOptions>)`.
3. Return 200.

### 6.5 `GET /api/auth/me`
Returns `req.session.user` if present, else 401. Frontend calls this on app boot to restore login across refresh.

### 6.6 Cookie configuration
```js
cookie: {
  httpOnly: true,                                  // JS cannot read it → XSS token theft blocked
  secure: process.env.NODE_ENV === 'production',   // HTTPS-only in prod
  sameSite: 'lax',                                 // CSRF mitigation; 'none'+secure if cross-site
  maxAge: null | 1000*60*60*24*30,                 // set by Remember Me
  path: '/',
}
// express-session options: resave:false, saveUninitialized:false, rolling:true
```
`rolling: true` → every response resets the cookie's countdown, so active users stay logged in and idle users expire.

---

## 7. Security Model

| Threat | Control |
|---|---|
| Password theft | bcrypt cost 12; never log/return hashes. |
| XSS cookie theft | `httpOnly` cookies; React auto-escaping; Helmet CSP. |
| SQL injection | `mysql2` **parameterized queries only** — no string concatenation. |
| Session fixation | `session.regenerate()` on login. |
| CSRF | `sameSite: 'lax'` cookie + CORS locked to the single frontend origin with `credentials`. |
| Brute force | `express-rate-limit` on `/api/auth/login` (e.g. 10 / 15 min / IP). |
| Header attacks | `helmet()` defaults (HSTS, noSniff, frameguard, CSP). |
| Info leakage | Global error handler returns generic messages in prod; stack traces only in dev logs. |
| User enumeration | Identical error for "no such email" and "wrong password". |
| Over-posting | Validators whitelist fields; models select explicit columns. |

**CORS:** `origin: FRONTEND_URL` (exact, not `*`), `credentials: true`. Wildcard origin is incompatible with credentialed cookies.

---

## 8. Cart System Design

### 8.1 Guest cart (not logged in)
Stored in `req.session.cart` (array). Survives refresh via the session cookie. All cart endpoints branch on `req.session.user`.

### 8.2 User cart (logged in)
Persisted in `carts` / `cart_items`. Lazily created on first add.

### 8.3 Merge algorithm (on login)
```
for each guestItem in session.cart:
    if product exists in user's cart_items:
        new_qty = min(existing_qty + guestItem.qty, product.stock)
        UPDATE quantity
    else:
        new_qty = min(guestItem.qty, product.stock)
        INSERT (cart_id, product_id, new_qty)
clear session.cart
```
Runs in a transaction. Stock is the ceiling in every path.

### 8.4 Cart invariants
- Duplicate product → quantity increment, never a second row (UNIQUE constraint + upsert).
- Every add/increment checks `quantity <= product.stock`.
- Subtotal = Σ(price × quantity); total items = Σ(quantity) — computed server-side and returned so the UI is authoritative.

---

## 9. API Specification

Base URL: `/api`. All responses use the envelope `{ success, message, data }`. Auth endpoints and cart endpoints send/rely on the session cookie (`withCredentials`).

| Method | Path | Auth | Body / Params | Success | Notes |
|---|---|---|---|---|---|
| POST | `/auth/register` | Public | first_name, last_name, email, mobile, password | 201 | Rejects dup email (409). |
| POST | `/auth/login` | Public | email, password, rememberMe? | 200 `{user}` | Regenerates session, merges cart, rate-limited. |
| POST | `/auth/logout` | Auth | — | 200 | Destroys session, clears cookie. |
| GET | `/auth/me` | Public | — | 200 `{user}` / 401 | Boot-time session check. |
| GET | `/products` | Public | `?category,?q,?page` | 200 `[products]` | Read-only catalog. |
| GET | `/products/:id` | Public | — | 200 `{product}` / 404 | |
| GET | `/cart` | Public | — | 200 `{items, subtotal, count}` | Guest or user. |
| POST | `/cart` | Public | product_id, quantity | 200 cart | Stock-checked; upsert. |
| PUT | `/cart/:id` | Public | quantity | 200 cart | `:id` = product_id (guest) or cart_item id (user) — normalized in service. |
| DELETE | `/cart/:id` | Public | — | 200 cart | Remove one line. |
| DELETE | `/cart` | Public | — | 200 cart | Clear whole cart. |

HTTP status contract: 200 OK, 201 Created, 400 validation, 401 unauthenticated, 403 unauthorized (future roles), 404 not found, 409 conflict, 429 rate-limited, 500 unexpected.

---

## 10. Frontend Architecture

### 10.1 Contexts
- **AuthContext:** `{ user, loading, login(), register(), logout(), refresh() }`. On mount calls `GET /auth/me` → sets `user` or `null`. `loading` gates the app until the session check resolves (prevents flicker/false redirects).
- **CartContext:** `{ items, subtotal, count, addToCart(), updateQty(), removeItem(), clearCart(), refreshCart() }`. Refetches after login (to reflect merge) and after every mutation → **cart badge updates instantly**.

### 10.2 Axios instance (`services/api.js`)
```js
axios.create({ baseURL: import.meta.env.VITE_API_URL, withCredentials: true });
```
A response interceptor catches **401** → clears auth state → redirects to `/login` (satisfies "session expired → redirect to login").

### 10.3 Route protection
`<ProtectedRoute>` reads `AuthContext`. While `loading` → spinner; if no `user` → `<Navigate to="/login" replace/>`; else render children. Cart page is browsable by guests; only checkout-type routes (future) are protected. Login/Register redirect to Home if already authenticated.

### 10.4 Header (Amazon-like)
Logo · search bar · category dropdown · language selector · location · account block · Returns & Orders · Cart (with live badge). Logged-out → "Hello, Sign in". Logged-in → "Hello, {first_name}", "Account & Lists", Logout.

### 10.5 UX requirements
Frontend validation mirrors backend rules; loading states on every async action; toast notifications for success/error; disabled buttons while pending.

---

## 11. Configuration (env)

**Backend `.env`:**
```
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:5173
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=amazon_auth
SESSION_SECRET=<long-random-string>
SESSION_MAX_AGE_DAYS=30
BCRYPT_ROUNDS=12
```
**Frontend `.env`:**
```
VITE_API_URL=http://localhost:5000/api
```

---

## 12. Build Roadmap (feature-by-feature)

Each step delivers: folders → files → complete code → SQL (if any) → API notes → test steps → integration notes.

1. **Foundation:** backend scaffold, config (`db`, `session`, `env`), `app.js`/`server.js`, utils (`ApiError`, `ApiResponse`, `asyncHandler`), Helmet/CORS/morgan, 404 + error middleware, `schema.sql` + `seed.sql`. Health check.
2. **Auth backend:** validators, `user.model`, `auth.service`, `auth.controller`, `auth.routes`, auth middleware, rate limiter. Register/login/logout/me working via curl/Postman.
3. **Products backend:** model/service/controller/routes + seed data.
4. **Cart backend:** cart model/service (with merge)/controller/routes; guest + user paths.
5. **Frontend foundation:** Vite React 19 app, axios instance, router, MainLayout, contexts, ProtectedRoute, Toast.
6. **Auth frontend:** Register + Login pages, AuthContext wiring, header account states, session-restore on boot.
7. **Catalog + cart frontend:** Home/product grid, ProductDetail, Cart page, CartContext, live badge, merge-on-login verification.
8. **Hardening pass:** rate-limit tuning, error message audit, responsive polish, end-to-end test script.

---

## 13. Testing Strategy

- **Manual/API:** curl or Postman collection per endpoint (happy path + validation + auth failure + rate limit).
- **Session persistence:** login → refresh → `/auth/me` still 200; close browser (no Remember Me) → session cookie gone; with Remember Me → persists.
- **Cart merge:** add as guest → login → confirm quantities merged and stock-capped.
- **Security spot-checks:** cookie is `HttpOnly`; SQL-injection attempt on login is parameterized-safe; 401 on protected route without session.
- Automated unit tests (services) can be layered later with Jest; not required for v1 sign-off.

---

## 14. Conventions

- **MVC + service layer:** controllers thin (parse/validate/respond), services own business rules, models own SQL. No SQL in controllers.
- `async/await` everywhere; every async route wrapped in `asyncHandler`; no unhandled rejections.
- Parameterized queries only.
- Naming: files `kebab.role.js`; SQL snake_case; JS camelCase; React components PascalCase.
- No TODO placeholders, no pseudo-code, no dead files in delivered steps.
