# Amazon-Style Authentication & Cart System

Production-grade Amazon-like auth + shopping cart. **Session + cookie authentication only** (no JWT/OAuth), MySQL-backed sessions, and automatic guest→user cart merge on login.

Full design rationale: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Tech Stack
- **Frontend:** React 19, React Router, Axios (`withCredentials`), Context API, CSS Modules, Vite.
- **Backend:** Node.js, Express, MySQL, express-session + express-mysql-session, bcrypt, express-validator, helmet, cors, morgan, cookie-parser, express-rate-limit, multer (future uploads).

## Prerequisites
- Node.js ≥ 18
- MySQL 8 running locally (or reachable via env config)

---

## 1. Backend setup

```bash
cd backend
npm install
```

Configure the database. Edit `backend/.env` and set **your** MySQL credentials:

```
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password   # <-- set this
DB_NAME=amazon_auth
SESSION_SECRET=change_this_to_a_long_random_secret
```

Provision the schema + seed data (creates the `amazon_auth` database, tables, and 12 demo products):

```bash
npm run db:setup
```

Start the API:

```bash
npm run dev      # nodemon (auto-reload)   OR   npm start
# → API listening on http://localhost:5000 (development)
```

Health check: open <http://localhost:5000/api/health> → `{ "success": true, ... }`.

## 2. Frontend setup

```bash
cd frontend
npm install
npm run dev
# → http://localhost:5173
```

`frontend/.env` already points to `VITE_API_URL=http://localhost:5000/api`.

---

## 3. API reference

Base URL `http://localhost:5000/api`. All responses use `{ success, message, data }`. Auth/cart rely on the session cookie (send `withCredentials` / `-c -b cookies.txt`).

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Liveness probe |
| POST | `/auth/register` | Public | Create account |
| POST | `/auth/login` | Public | Start session (rate-limited, merges guest cart) |
| POST | `/auth/logout` | Session | Destroy session |
| GET | `/auth/me` | Public | Current user or 401 |
| GET | `/products` | Public | List (`?q=&category=&page=&limit=`) |
| GET | `/products/:id` | Public | Single product |
| GET | `/cart` | Public | Cart view (guest or user) |
| POST | `/cart` | Public | Add item `{ product_id, quantity }` |
| PUT | `/cart/:id` | Public | Set quantity (`:id` = product_id) |
| DELETE | `/cart/:id` | Public | Remove one line |
| DELETE | `/cart` | Public | Clear cart |

---

## 4. Testing instructions

### Quick curl smoke test (cookie jar keeps the session)

```bash
# Register
curl -s -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"first_name":"Ada","last_name":"Lovelace","email":"ada@example.com","mobile":"9876543210","password":"Str0ng@Pass"}'

# Add an item as a GUEST (stores in session cookie jar)
curl -s -c cookies.txt -X POST http://localhost:5000/api/cart \
  -H "Content-Type: application/json" -d '{"product_id":1,"quantity":2}'

# Login using the SAME cookie jar → guest cart merges into DB cart
curl -s -b cookies.txt -c cookies.txt -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"ada@example.com","password":"Str0ng@Pass","rememberMe":true}'

# Cart now reflects the merged item
curl -s -b cookies.txt http://localhost:5000/api/cart

# Session survives (like a refresh)
curl -s -b cookies.txt http://localhost:5000/api/auth/me

# Logout
curl -s -b cookies.txt -X POST http://localhost:5000/api/auth/logout
```

### Browser flow
1. Visit <http://localhost:5173> while logged out → header shows **"Hello, Sign in"**.
2. Add a couple of products to the cart → **cart badge updates instantly**.
3. Register → sign in → header shows **"Hello, {name}"** and the guest cart is **merged**.
4. Refresh the page → you stay logged in (session restored via `/auth/me`).
5. Adjust quantities / remove items → subtotal and badge update live.
6. Logout → back to guest state.

### Security checks
- Login cookie is `HttpOnly` (not readable via `document.cookie`).
- Rapidly repeat a wrong-password login → **429** after the configured limit.
- Passwords are bcrypt-hashed; `/auth/me` and all responses never expose the hash.
- All queries are parameterized (SQL-injection safe); session is **regenerated** on login.

---

## 5. Project structure

```
Authenticationapp/
├── docs/ARCHITECTURE.md      # design source of truth
├── backend/                  # Express API (MVC + service layer)
│   ├── config/ controllers/ middlewares/ models/
│   ├── services/ routes/ validators/ utils/ database/
│   ├── app.js  server.js
└── frontend/                 # React 19 SPA (Vite)
    └── src/
        ├── components/ pages/ layouts/ hooks/
        ├── contexts/ services/ utils/
        └── App.jsx  main.jsx
```

## Notes
- Checkout/payment and product-write APIs are intentionally out of scope (v1).
- `multer` + `uploads/` are wired for future product-image uploads but not yet exposed.
