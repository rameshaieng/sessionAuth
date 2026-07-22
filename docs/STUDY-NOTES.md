# Project Study Notes — Amazon-Style Auth & Cart

> A complete, from-the-ground-up study guide to **this** project. It teaches the concepts *and* points to the exact files where each one lives, so you can read a note and then go read the code.
>
> **Companion docs:** [`ARCHITECTURE.md`](ARCHITECTURE.md) (design decisions) · [`SESSION.md`](SESSION.md) (session mechanics in depth) · [`add-to-cart-request-flow.html`](add-to-cart-request-flow.html) (visual request flow).

---

## Table of contents
1. [The big picture](#1-the-big-picture)
2. [Foundational web concepts](#2-foundational-web-concepts)
3. [The tech stack — what each piece is and why](#3-the-tech-stack)
4. [Backend architecture (MVC + service layer)](#4-backend-architecture)
5. [The request lifecycle](#5-the-request-lifecycle)
6. [Authentication deep dive](#6-authentication-deep-dive)
7. [Sessions & cookies](#7-sessions--cookies)
8. [The cart system](#8-the-cart-system)
9. [Database design](#9-database-design)
10. [Error handling pattern](#10-error-handling-pattern)
11. [Security model](#11-security-model)
12. [Frontend architecture](#12-frontend-architecture)
13. [Glossary](#13-glossary)
14. [Self-test questions](#14-self-test-questions)

---

## 1. The big picture

**What is this project?** An Amazon-like web app with two features done properly: **authentication** (register / login / logout) and a **shopping cart** (for both guests and logged-in users). The defining constraint: authentication uses **sessions + cookies only** — no JWT, no tokens in the browser.

**Two separate programs talking over HTTP:**

```
   FRONTEND (browser)                         BACKEND (server)                  DATABASE
   React 19 SPA           ── HTTP + cookie ──▶ Node.js + Express  ── SQL ──▶     MySQL
   http://localhost:5173                       http://localhost:5000            amazon_auth
```

- **Frontend** (`frontend/`) — what the user sees. Runs in the browser. Built with React. It never touches the database; it only makes HTTP calls.
- **Backend** (`backend/`) — the API. Receives HTTP requests, runs the logic, talks to MySQL, sends JSON back.
- **Database** (MySQL) — permanent storage for users, products, carts, and **sessions**.

**Mental model:** the frontend is a waiter taking orders; the backend is the kitchen; the database is the pantry. The waiter never cooks and never enters the pantry — it just carries requests and plates back and forth.

---

## 2. Foundational web concepts

These are the ideas everything else builds on. Understand these and the code stops looking like magic.

### 2.1 Client–server & HTTP
- The **client** (browser) sends an **HTTP request**; the **server** sends an **HTTP response**. That's the entire conversation.
- A request has a **method** (`GET` read, `POST` create, `PUT` update, `DELETE` remove), a **URL/path** (`/api/cart`), **headers** (metadata, incl. cookies), and often a **body** (JSON data).
- A response has a **status code** (200 OK, 400 bad input, 401 not logged in, 404 not found, 500 server error) and usually a **body** (JSON).
- HTTP is **stateless** — the server forgets you the instant it replies. This is the core problem sessions solve (§7).

### 2.2 What is an API?
An **API** (Application Programming Interface) here means the set of URLs the backend exposes (`/api/auth/login`, `/api/products`, `/api/cart`, …). The frontend "uses the API" by calling those URLs. See the full list in [`ARCHITECTURE.md` §9](ARCHITECTURE.md).

### 2.3 JSON
The language both sides speak: `{ "success": true, "data": {...} }`. JavaScript objects turned into text for transport. Every response in this project is JSON shaped like `{ success, message, data }` (see [`utils/ApiResponse.js`](../backend/utils/ApiResponse.js)).

### 2.4 Cookies
A **cookie** is a small piece of data the server tells the browser to store, and the browser **automatically sends back on every future request to that site**. In this project there's exactly one cookie that matters: `connect.sid`, holding the session ID. See §7.

### 2.5 Synchronous vs asynchronous (async/await)
Talking to a database or network takes time. JavaScript doesn't freeze while waiting — it uses **promises**. `await` means "pause this function until the result comes back, without blocking the rest of the program." Nearly every backend function here is `async` and uses `await` (e.g. `await UserModel.findByEmail(email)`).

---

## 3. The tech stack

### 3.1 Backend libraries (and *why* each one)
| Library | What it is | Why it's here |
|---|---|---|
| **Express** | Web framework for Node | Routes requests to code; runs middleware |
| **mysql2** | MySQL driver (promise-based) | Runs SQL queries from Node; supports **parameterized queries** (SQL-injection safe) |
| **express-session** | Session middleware | Creates/loads sessions, manages the cookie |
| **express-mysql-session** | Session store | Saves sessions **in MySQL** (not memory) so they survive restarts |
| **bcrypt** | Password hashing | Turns passwords into irreversible hashes |
| **express-validator** | Input validation | Rejects bad/malicious input before it reaches logic |
| **helmet** | Security headers | Sets safe HTTP headers automatically |
| **cors** | Cross-Origin Resource Sharing | Lets the 5173 frontend call the 5000 backend *with cookies* |
| **cookie-parser** | Cookie parsing | Reads the raw cookie header |
| **morgan** | HTTP logger | Prints each request to the console |
| **express-rate-limit** | Rate limiting | Blocks brute-force login attempts |
| **dotenv** | Env loader | Reads secrets/config from `.env` |
| **multer** | File uploads | Wired for *future* product images (not used yet) |

### 3.2 Frontend libraries
| Library | What it is | Why it's here |
|---|---|---|
| **React 19** | UI library | Builds the interface from components |
| **React Router** | Client-side routing | Switches pages without full reloads |
| **Axios** | HTTP client | Calls the API; `withCredentials` sends the cookie |
| **Context API** | Built-in React state sharing | Global auth + cart state (no Redux needed) |
| **CSS Modules** | Scoped CSS | Component-local styles, no class-name clashes |
| **Vite** | Build tool / dev server | Fast dev server + production bundler |

---

## 4. Backend architecture

The backend follows **MVC + a service layer**. Each folder has one job. This separation is the single most important "clean code" idea in the project.

```
Request → Route → (Validator) → Controller → Service → Model → MySQL
                                    │           │        │
                                 HTTP glue   business   SQL
                                             logic
```

| Folder | Responsibility | Rule of thumb |
|---|---|---|
| `routes/` | Map URL + method → controller | "Which function handles this URL?" |
| `validators/` | Declare input rules | "Is this request even valid?" |
| `middlewares/` | Cross-cutting steps (auth, validation, errors) | "Runs before/around controllers" |
| `controllers/` | HTTP glue — read request, call service, send response | **Thin.** No business logic, no SQL |
| `services/` | Business logic & decisions | The "brain" — rules live here |
| `models/` | SQL only | The only place that touches the DB |
| `utils/` | Reusable helpers (`ApiError`, `ApiResponse`, `asyncHandler`) | Shared tools |
| `config/` | Setup (db pool, session, env) | Runs once at boot |
| `database/` | `schema.sql`, `seed.sql`, setup script | The DB definition |

**Why separate controller / service / model?**
- **Testable** — you can test business rules (service) without HTTP or a database.
- **Reusable** — two controllers can call the same service.
- **Readable** — you always know where to look: URL problem → routes; rule problem → services; query problem → models.

**Golden rules enforced across the codebase:**
- Controllers never write SQL.
- Only models write SQL, and always **parameterized** (`?` placeholders) — never string concatenation.
- Every async controller is wrapped in `asyncHandler` so errors can't crash the server (§10).

---

## 5. The request lifecycle

`app.js` assembles the middleware stack. **Order matters** — each runs in sequence:

```
helmet → cors → morgan → cookieParser → express.json → session → routes → 404 → errorHandler
```

| Step | File | Purpose |
|---|---|---|
| helmet | [`app.js`](../backend/app.js) | Security headers |
| cors | `app.js` | Allow the frontend origin + credentials (cookies) |
| morgan | `app.js` | Log the request |
| cookieParser | `app.js` | Parse cookie header |
| express.json | `app.js` | Parse JSON body → `req.body` |
| **session** | `app.js` + [`config/session.js`](../backend/config/session.js) | Load session from MySQL → `req.session` |
| routes | [`routes/index.js`](../backend/routes/index.js) | Dispatch to the right controller |
| notFound | [`middlewares/notFound.middleware.js`](../backend/middlewares/notFound.middleware.js) | 404 for unmatched URLs |
| errorHandler | [`middlewares/error.middleware.js`](../backend/middlewares/error.middleware.js) | Catch every error, send safe JSON |

**Key idea — middleware is a chain, not one thing.** A request flows *through* each layer. Any middleware can pass control on (`next()`) or stop the request (e.g. `validate` sending a 400, or `requireAuth` sending a 401).

> 📌 For the full worked example of this chain with "Add to Cart", see the visual doc [`add-to-cart-request-flow.html`](add-to-cart-request-flow.html).

---

## 6. Authentication deep dive

### 6.1 Register — [`auth.service.js`](../backend/services/auth.service.js) `register()`
1. **Validate** input (`registerValidator`): email format, mobile digits, and the **password policy** — ≥8 chars with uppercase, lowercase, number, special char.
2. **Reject duplicates** — if the email exists → `409 Conflict`.
3. **Hash the password** with bcrypt, then store only the hash.
4. Return the public user (never the hash). *Register does not auto-login* by design.

**What is hashing? (and why not encryption?)**
- **Hashing** is a *one-way* transformation: `"Str0ng@Pass"` → `"$2b$12$Xh...."`. You can't reverse it.
- To check a password at login, you hash the attempt and compare hashes — you never "decrypt" the stored one.
- **bcrypt** is deliberately *slow* and adds a random **salt**, so two users with the same password get different hashes, and brute-forcing is expensive. The "cost 12" means 2¹² rounds of work.
- Encryption is two-way (has a key to reverse it); passwords must **never** be reversible, so hashing is correct here.

### 6.2 Login — [`auth.controller.js`](../backend/controllers/auth.controller.js) `login()`
1. **Rate-limit** the endpoint ([`auth.routes.js`](../backend/routes/auth.routes.js)) — blocks brute force.
2. **Verify credentials** — `bcrypt.compare(password, hash)`. On any failure → generic `401` (see enumeration below).
3. **Regenerate the session** — `req.session.regenerate()` issues a brand-new session ID. *(Prevents session fixation, §6.5.)*
4. **Store the session user** — `req.session.user = { id, email, first_name, role }`. **Never the password.**
5. **Remember Me** — sets the cookie's `maxAge` to 30 days if checked; otherwise it's a *session cookie* that dies when the browser closes.
6. **Merge the guest cart** into the DB (§8), then `session.save()`.

### 6.3 Logout — `auth.controller.js` `logout()`
- `req.session.destroy()` deletes the session row from MySQL, and `res.clearCookie()` removes the browser cookie. You are now fully logged out.

### 6.4 `GET /auth/me`
- Returns `req.session.user` if a session exists, else `401`. The frontend calls this **on startup** so a page refresh keeps you logged in (§12.4).

### 6.5 Auth security concepts
- **Session fixation** — an attacker who knows your session ID before login could hijack it after. Fixed by **regenerating** the ID at login (new ID the attacker doesn't know).
- **User enumeration** — if "no such email" and "wrong password" gave different errors, an attacker could discover which emails are registered. Fixed by returning the **same generic 401** for both, and always running a bcrypt compare so timing is similar.
- **Brute force** — trying many passwords fast. Fixed by **rate limiting** the login route.

---

## 7. Sessions & cookies

> Full detail in [`SESSION.md`](SESSION.md). Essentials for study:

### 7.1 The problem
HTTP is stateless — the server forgets you after each response. But "am I logged in?" must persist across requests. **Sessions** solve this.

### 7.2 How it works here
1. At login the server creates a **session** — a row in the MySQL `sessions` table holding `{ user, cart }` as JSON.
2. The server sends the browser **one cookie**, `connect.sid`, containing only the **session ID** (signed so it can't be forged).
3. On every later request the browser **auto-sends** that cookie. `express-session` reads the ID, loads the row from MySQL, and fills `req.session`.
4. Your code reads `req.session.user` to know who you are.

**The cookie is just a claim ticket.** All real data lives server-side in MySQL. If someone steals the cookie they'd need it to be un-expired and you can't read it from JavaScript because it's `HttpOnly`.

### 7.3 Cookie flags (why each) — [`config/session.js`](../backend/config/session.js)
| Flag | Value | Protects against |
|---|---|---|
| `httpOnly` | true | XSS reading the cookie via `document.cookie` |
| `secure` | true in prod | Cookie sent over HTTPS only (no plaintext sniffing) |
| `sameSite` | `lax` | CSRF (cross-site request forgery) |
| `rolling` | true | Idle timeout — refreshes expiry on each active request |
| `maxAge` | set at login | Controls Remember-Me lifetime |

### 7.4 Why store sessions in MySQL (not memory)?
In-memory sessions vanish on restart and don't work across multiple server instances. MySQL storage makes them **durable** and **scalable**.

---

## 8. The cart system

### 8.1 Two kinds of cart — [`cart.service.js`](../backend/services/cart.service.js)
- **Guest** (not logged in): cart lives in `req.session.cart` (an array in the session).
- **User** (logged in): cart lives in the `carts` / `cart_items` MySQL tables.
- The single check `isLoggedIn(req)` decides which path every operation takes. The controller and API are identical for both — the *service* branches.

### 8.2 The merge on login (the clever part)
A guest adds items → then logs in. Those items shouldn't vanish. At login, `mergeGuestCartIntoUser()` folds the session cart into the user's DB cart:

```
for each guest item:
    if product already in user's DB cart → new qty = min(existing + guest, stock)
    else                                 → new qty = min(guest, stock)
then clear the session cart
```

Runs inside a **transaction** (all-or-nothing — if any step fails, none apply).

### 8.3 Cart invariants (rules always kept)
- **No duplicates** — the DB has `UNIQUE(cart_id, product_id)`; adding an existing product *increments quantity* instead of a second row.
- **Stock is the ceiling** — every add/increment/merge caps quantity at `product.stock`.
- **Server computes totals** — `subtotal` and `count` are calculated on the server and returned, so the UI never has to (and can't drift out of sync).

### 8.4 What is a transaction?
A group of SQL statements treated as one unit: either **all** succeed (`COMMIT`) or **all** roll back (`ROLLBACK`). Used in the merge and DB add so a half-finished cart never gets saved. See `withTransaction()` in [`cart.model.js`](../backend/models/cart.model.js).

---

## 9. Database design

### 9.1 Tables — [`database/schema.sql`](../backend/database/schema.sql)
- **users** — accounts (incl. `password_hash`, `role`).
- **products** — the catalog (seeded, read-only in v1).
- **carts** — one per user (`UNIQUE user_id`).
- **cart_items** — lines in a cart (`UNIQUE(cart_id, product_id)`).
- **sessions** — session storage (managed by express-mysql-session).

### 9.2 Relationships & keys
```
users 1──1 carts 1──N cart_items N──1 products
```
- **Primary key (PK)** — unique row id (`id`).
- **Foreign key (FK)** — a column pointing to another table's PK (e.g. `cart_items.cart_id → carts.id`). Enforces that you can't have a cart item for a non-existent cart.
- **ON DELETE CASCADE** — delete a user → their cart and items auto-delete. No orphans.
- **UNIQUE constraint** — prevents duplicates at the database level (belt-and-suspenders with the service logic).
- **Index** (`idx_products_category`, `idx_users_email`) — makes lookups on those columns fast.

### 9.3 Why InnoDB / utf8mb4?
- **InnoDB** — the MySQL engine that supports foreign keys and transactions (both needed here).
- **utf8mb4** — full Unicode incl. emoji; the safe modern default.

---

## 10. Error handling pattern

Three pieces work together so **no error ever crashes the server or leaks internals**:

1. **`ApiError`** ([`utils/ApiError.js`](../backend/utils/ApiError.js)) — a custom error carrying an HTTP status code. `ApiError.notFound('Product not found')` → a 404.
2. **`asyncHandler`** ([`utils/asyncHandler.js`](../backend/utils/asyncHandler.js)) — wraps every async controller so a rejected promise is forwarded to the error middleware instead of crashing Node.
3. **`errorHandler`** ([`middlewares/error.middleware.js`](../backend/middlewares/error.middleware.js)) — the last middleware. Turns any error into a clean JSON response. In **production** it hides stack traces and internal messages; in **development** it includes them for debugging.

**Flow:** a service throws `ApiError.conflict(...)` → `asyncHandler` catches it → `errorHandler` sends `{ success:false, message:"..." }` with the right status. Clean, centralized, safe.

---

## 11. Security model

A quick threat → control table (see [`ARCHITECTURE.md` §7](ARCHITECTURE.md) for the full version):

| Threat | Control | Where |
|---|---|---|
| Password theft | bcrypt hashing (cost 12), never stored/returned plain | `auth.service.js` |
| SQL injection | Parameterized queries only | all `models/` |
| XSS stealing the cookie | `httpOnly` cookie + React auto-escaping + helmet | `config/session.js`, `app.js` |
| CSRF | `sameSite: lax` + CORS locked to one origin | `config/session.js`, `app.js` |
| Session fixation | `session.regenerate()` on login | `auth.controller.js` |
| Brute force | rate limiting on `/auth/login` | `auth.routes.js` |
| User enumeration | identical generic 401 for all login failures | `auth.service.js` |
| Info leakage | prod error handler hides stack traces | `error.middleware.js` |

---

## 12. Frontend architecture

### 12.1 React building blocks used here
- **Component** — a function returning UI (e.g. `ProductCard`, `Header`).
- **Props** — data passed into a component (`<ProductCard product={p} />`).
- **State** (`useState`) — data a component remembers and re-renders on change.
- **Effect** (`useEffect`) — run code after render / on mount (e.g. fetch products, probe the session).
- **Hook** — a reusable function starting with `use` (`useAuth`, `useCart`).
- **Context** — share state across the whole app without passing props down every level.

### 12.2 The two contexts (global state)
- **`AuthContext`** ([`contexts/AuthContext.jsx`](../frontend/src/contexts/AuthContext.jsx)) — holds `user`, `loading`, and `login/register/logout/refresh`.
- **`CartContext`** ([`contexts/CartContext.jsx`](../frontend/src/contexts/CartContext.jsx)) — holds `items`, `subtotal`, `count`, and cart actions. Every mutation replaces state with the server's response, so the **header badge updates instantly**.

**Provider order** ([`main.jsx`](../frontend/src/main.jsx)): `ToastProvider → AuthProvider → CartProvider` — Cart depends on knowing who the user is, so it sits inside Auth.

### 12.3 Axios instance — [`services/api.js`](../frontend/src/services/api.js)
- One shared axios with `baseURL` and **`withCredentials: true`** (sends the cookie).
- A **response interceptor** catches any `401` and triggers a global "session expired → clear user / redirect to login" — except the `/auth/me` probe, which is *expected* to 401 when logged out.

### 12.4 Session restore on refresh
When the app boots, `AuthContext` calls `GET /auth/me`. If the cookie is still valid, the user stays logged in after a page refresh. A `loading` flag holds the UI until this resolves, preventing a flash of "logged out" or a wrong redirect.

### 12.5 Routing & protected routes — [`App.jsx`](../frontend/src/App.jsx)
- **Public** — Home, ProductDetail, **Cart** (guests can build a cart on purpose).
- **Public-only** — Login/Register redirect to Home if you're already logged in.
- **`ProtectedRoute`** — shows a spinner while `loading`, redirects to `/login` if not authenticated; ready for future checkout pages.

### 12.6 Why CSS Modules?
`Header.module.css` styles are **scoped** to `Header` — the class `.logo` here can't clash with `.logo` elsewhere. Vite renames them uniquely at build time. This is why the earlier fixes edited *both* the Login and Register copies of `Auth.module.css` — each component imports its own scoped file.

---

## 13. Glossary

| Term | Plain meaning |
|---|---|
| **API** | The set of URLs the backend exposes |
| **Endpoint** | One specific URL+method (e.g. `POST /api/cart`) |
| **Middleware** | A function that runs during a request, before/around the controller |
| **Session** | Server-side record of a logged-in user, keyed by a cookie |
| **Cookie** | Small data the browser stores and auto-sends back |
| **Hash** | One-way irreversible transform of a password |
| **Salt** | Random data added before hashing so equal passwords hash differently |
| **JWT** | Token-based auth — **deliberately NOT used here** |
| **CORS** | Rules letting one origin call another (needed: 5173 → 5000) |
| **XSS** | Injecting malicious JS into a page |
| **CSRF** | Tricking a logged-in browser into an unwanted request |
| **SQL injection** | Sneaking SQL through input; blocked by parameterized queries |
| **Transaction** | All-or-nothing group of SQL statements |
| **PK / FK** | Primary key (row id) / foreign key (pointer to another table) |
| **Rate limiting** | Capping how many requests an IP can make |
| **Envelope** | The `{ success, message, data }` response shape |
| **SPA** | Single-Page Application — one HTML page, JS swaps the views |
| **Idempotent** | An operation safe to repeat with the same result |

---

## 14. Self-test questions

Try to answer from memory; each maps to a section above.

**Concepts**
1. Why is HTTP being "stateless" a problem, and how do sessions fix it?
2. What's the difference between hashing and encryption, and why must passwords be hashed?
3. What exactly is stored in the `connect.sid` cookie — and what is *not*?

**Auth**
4. Walk through the 6 steps of login. Why is `session.regenerate()` called?
5. What is session fixation, and what is user enumeration? How does the code prevent each?
6. What does "Remember Me" actually change about the cookie?

**Cart**
7. Where does a guest's cart live vs. a logged-in user's cart?
8. Describe the merge-on-login algorithm. Why does it run in a transaction?
9. How does the app prevent duplicate cart items and over-ordering beyond stock?

**Architecture**
10. What belongs in a controller vs. a service vs. a model? Why separate them?
11. List the middleware in `app.js` in order. Which one turns the cookie into `req.session.user`?
12. How do `ApiError`, `asyncHandler`, and `errorHandler` cooperate?

**Frontend**
13. What does `withCredentials: true` do, and why does auth break without it?
14. How does the app keep you logged in after a page refresh?
15. Why did fixing one CSS bug require editing two `Auth.module.css` files?

**Security**
16. Name the control for each: SQL injection, XSS cookie theft, CSRF, brute force.

---

*These notes describe the project as built. When in doubt, the code is the source of truth — every section above links to the real files.*
