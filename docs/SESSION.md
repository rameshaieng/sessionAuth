# Session & Cookie Authentication — Where It Lives in the Code

> Companion to [`ARCHITECTURE.md`](ARCHITECTURE.md). This document is a **map**: it tells you exactly which folders and files implement the session concept, what each one does, and how a request flows through them. Authentication in this project is **sessions + cookies only** — no JWT, no tokens in localStorage.

---

## 1. The one-paragraph concept

When a user logs in, the **server** creates a session — a small record stored as a row in the MySQL `sessions` table. The server hands the browser a single **cookie** (`connect.sid`) that contains only the session's ID (signed, `HttpOnly`). On every later request the browser automatically sends that cookie back; `express-session` reads the ID, loads the matching row from MySQL, and populates `req.session`. Your code reads `req.session.user` to know who is logged in. Nothing sensitive lives in the browser — the cookie is just a claim ticket; the real data (`session.user`, guest `session.cart`) sits server-side in MySQL.

```
Browser                         Express (backend)                   MySQL
  │  POST /auth/login  ───────▶  verify password                      │
  │                              regenerate session id                │
  │                              req.session.user = {…}  ──────────▶  INSERT sessions row
  │  ◀── Set-Cookie: connect.sid                                      │
  │                                                                   │
  │  GET /cart  (Cookie: sid) ─▶ load session by id  ◀─────────────── SELECT sessions row
  │                              read req.session.user                │
  │  ◀── cart JSON                                                    │
```

---

## 2. Folder map — everything session-related

```
Authenticationapp/
├── backend/
│   ├── config/
│   │   ├── session.js      ★ CORE: builds the MySQL session store + cookie options
│   │   └── env.js            session secret / name / max-age come from here
│   ├── app.js              ★ mounts the session middleware into the request pipeline
│   ├── controllers/
│   │   ├── auth.controller.js  ★ session LIFECYCLE: create (login), destroy (logout), read (me)
│   │   └── cart.controller.js    reads guest vs user cart (delegates to service)
│   ├── middlewares/
│   │   ├── auth.middleware.js       reads req.session.user → allow/401
│   │   └── authorize.middleware.js  reads req.session.user.role → allow/403 (future admin)
│   ├── services/
│   │   ├── auth.service.js     shapes the session payload (buildSessionUser)
│   │   └── cart.service.js   ★ guest cart lives in req.session.cart; merge-on-login logic
│   ├── database/
│   │   └── schema.sql          documents the `sessions` table (also auto-created)
│   └── .env                    SESSION_SECRET, SESSION_NAME, SESSION_MAX_AGE_DAYS (real values)
│
└── frontend/
    ├── src/services/
    │   ├── api.js           ★ axios withCredentials:true → the cookie rides every request
    │   └── auth.service.js     me() probes the session; login()/logout() drive it
    ├── src/contexts/
    │   └── AuthContext.jsx  ★ on app boot calls /auth/me to restore the session after refresh
    └── src/components/ProtectedRoute/
        └── ProtectedRoute.jsx  redirects to /login when there is no session
```

★ = the files that actually implement the mechanism; the rest consume it.

---

## 3. File-by-file — what each piece does

### 3.1 Backend — the engine

#### `backend/config/session.js` — the core configuration
This is where the session system is defined.
- Creates the **MySQL-backed store** (`express-mysql-session`) so sessions persist in the `sessions` table and survive server restarts (`session.js:16`).
- `createDatabaseTable: true` auto-creates the table; `clearExpired` + `checkExpirationInterval` purge dead sessions every 15 min.
- Exports `sessionOptions` — the cookie and session policy:
  - `httpOnly: true` — JavaScript in the browser **cannot** read the cookie (blocks XSS token theft).
  - `secure: config.isProduction` — HTTPS-only in production.
  - `sameSite: 'lax'` — CSRF mitigation.
  - `rolling: true` — every response refreshes the cookie's countdown, so active users stay logged in.
  - `resave: false`, `saveUninitialized: false` — don't write sessions for anonymous visitors.
  - `maxAge` is deliberately **left unset here** — login sets it based on "Remember Me".

#### `backend/config/env.js` — the tunables
Reads and validates the session settings from `.env`: `session.secret`, `session.name` (`connect.sid`), `session.maxAgeDays`. Everything else references these.

#### `backend/app.js` — wiring it into the pipeline
`app.use(session(sessionOptions))` installs the middleware. Its **position matters**: it runs after `cookie-parser` and the body parsers but before the routes, so `req.session` is available to every controller. (`trust proxy` is also set in production so `secure` cookies work behind a reverse proxy.)

#### `backend/controllers/auth.controller.js` — the session lifecycle
This file owns create / read / destroy:
- **Login** (`auth.controller.js:57`):
  1. Verify credentials.
  2. Snapshot the guest cart (`:64`).
  3. `req.session.regenerate()` (`:66`) — issues a **brand-new session ID** to defeat *session fixation*.
  4. Set `req.session.user = { id, email, first_name, role }` (`:70`) — **never the password**.
  5. `req.session.cookie.maxAge = rememberMe ? 30 days : null` (`:73`) — Remember Me vs. session cookie (dies on browser close).
  6. Merge the guest cart into the DB (`:76`), then `session.save()`.
- **Logout** (`:86`): `req.session.destroy()` deletes the MySQL row, then `res.clearCookie(...)` (`:88`) removes the browser cookie.
- **Me** (`:101`): returns `req.session.user` or 401 — used by the frontend to restore login after a refresh.

Helper wrappers `regenerateSession` / `saveSession` / `destroySession` (`:20`, `:31`, `:40`) promisify the callback-based session API so the controller can use `async/await`.

#### `backend/middlewares/auth.middleware.js` — the guard
`requireAuth` allows the request only if `req.session.user.id` exists, else forwards a 401 (`auth.middleware.js:13`). Attach it to any route that needs a logged-in user.

#### `backend/middlewares/authorize.middleware.js` — future roles
`requireRole('admin')` reads `req.session.user.role` and returns 403 if it doesn't match (`authorize.middleware.js:15`). Dormant in v1 but ready.

#### `backend/services/auth.service.js` — the payload shape
`buildSessionUser(user)` (`auth.service.js:64`) defines exactly what goes into the session: `{ id, email, first_name, role }`. This is the single place that decides what the session stores.

#### `backend/services/cart.service.js` — the guest session cart
For **guests** the cart is stored *in the session itself*, at `req.session.cart` (an array):
- Read guest cart (`cart.service.js:111`), add/increment (`:176`), update (`:215`), remove (`:241`), clear (`:260`).
- `isLoggedIn(req)` (`:62`) decides guest-session-cart vs. DB-cart on every operation.
- `mergeGuestCartIntoUser(req, userId)` (`:275`) — at login, folds `req.session.cart` into the user's DB cart (quantities summed, capped at stock) inside a transaction, then clears the session cart (`:306`).

#### `backend/database/schema.sql` — the storage
Documents the `sessions` table (`session_id` PK, `expires`, `data`). `express-mysql-session` also creates it automatically, but it's declared here so the schema is self-describing.

#### `backend/.env` — the secrets
`SESSION_SECRET` (signs the cookie), `SESSION_NAME` (`connect.sid`), `SESSION_MAX_AGE_DAYS` (Remember Me lifetime).

### 3.2 Frontend — the consumer

The frontend never sees the session data directly; it only relies on the cookie being sent automatically.

#### `frontend/src/services/api.js` — cookies on every request
The axios instance sets **`withCredentials: true`** (`api.js:10`). This is the single most important frontend line for sessions — without it the browser would not send or store the `connect.sid` cookie, and auth would silently fail. A response interceptor (`:26`) catches a `401` anywhere and triggers a global "session expired → redirect to login" (except on the `/auth/me` probe, which is expected to 401 when logged out).

#### `frontend/src/services/auth.service.js` — driving the session
`login()` / `logout()` call the backend endpoints; `me()` (`auth.service.js:23`) probes the current session and returns the user or `null`.

#### `frontend/src/contexts/AuthContext.jsx` — restore-on-refresh
On mount it calls `authService.me()` (`AuthContext.jsx:16`) so a page refresh keeps the user logged in (the cookie is still present, the server still has the session). A `loading` flag gates the UI until this probe resolves, preventing false redirects. It also registers the global 401 handler (`:31`).

#### `frontend/src/components/ProtectedRoute/ProtectedRoute.jsx` — gating routes
While the session probe runs it shows a spinner; if there is no user it redirects to `/login`.

---

## 4. End-to-end walkthroughs

### 4.1 Login (guest → authenticated, with cart merge)
1. `Login.jsx` → `AuthContext.login()` → `authService.login()` → `POST /api/auth/login` (cookie sent via `withCredentials`).
2. `auth.controller.login`: verify → `regenerate()` → set `session.user` → set cookie `maxAge` → `cart.service.mergeGuestCartIntoUser` → `save()`.
3. `express-session` writes the row to MySQL and sends `Set-Cookie: connect.sid=…`.
4. Browser stores the cookie; `AuthContext` sets `user`; header switches to "Hello, {name}".

### 4.2 A later request (e.g. viewing the cart)
1. `cart.service.get()` → `GET /api/cart`; browser auto-attaches `connect.sid`.
2. `express-session` loads the row from MySQL → `req.session` populated.
3. `cart.controller` / `cart.service` read `req.session.user` → return the DB cart.

### 4.3 Refresh the page (login persists)
1. React remounts → `AuthContext` calls `GET /api/auth/me`.
2. Cookie still present → server returns `session.user` → user stays logged in. No token juggling required.

### 4.4 Logout
1. `Header` → `AuthContext.logout()` → `POST /api/auth/logout`.
2. `auth.controller.logout`: `session.destroy()` (row deleted) + `clearCookie()`.
3. `AuthContext` sets `user = null`; header reverts to "Hello, Sign in".

---

## 5. Quick reference table

| Concern | File | Key line |
|---|---|---|
| Session store + cookie policy | `backend/config/session.js` | `:16`, `sessionOptions` |
| Session secret / name / max-age | `backend/config/env.js` + `backend/.env` | `session.*` |
| Mount session middleware | `backend/app.js` | `app.use(session(...))` |
| Create session (login) | `backend/controllers/auth.controller.js` | `:57` |
| Regenerate (fixation defense) | `backend/controllers/auth.controller.js` | `:66` |
| Remember Me cookie lifetime | `backend/controllers/auth.controller.js` | `:73` |
| Destroy session (logout) | `backend/controllers/auth.controller.js` | `:86` |
| Read session (me) | `backend/controllers/auth.controller.js` | `:101` |
| Auth guard | `backend/middlewares/auth.middleware.js` | `:13` |
| Role guard (future) | `backend/middlewares/authorize.middleware.js` | `:15` |
| Session payload shape | `backend/services/auth.service.js` | `:64` |
| Guest cart in session + merge | `backend/services/cart.service.js` | `:111`, `:275` |
| `sessions` table | `backend/database/schema.sql` | — |
| Cookie sent on every request | `frontend/src/services/api.js` | `:10` |
| Session probe (me) | `frontend/src/services/auth.service.js` | `:23` |
| Restore login on boot | `frontend/src/contexts/AuthContext.jsx` | `:16` |
| Route gating | `frontend/src/components/ProtectedRoute/ProtectedRoute.jsx` | — |

---

## 6. Inspecting sessions live

**In the database** (rows appear after you log in):
```sql
USE amazon_auth;
SELECT session_id, expires, data FROM sessions;
```
The `data` column is JSON containing `user` and `cart` — but **not** the password.

**In the browser** (DevTools → Application → Cookies → `localhost:5173`):
you'll see one cookie, `connect.sid`, flagged `HttpOnly`. Because it's `HttpOnly`, `document.cookie` in the console returns nothing for it — by design.
