# Study Notes — Controller · Service · Model

> **The three-layer backend pattern**: what each layer is, *why* we split them, and exactly how they work in this project.
>
> Companion visual: [`layered-architecture.html`](layered-architecture.html) · Related: [`STUDY-NOTES.md`](STUDY-NOTES.md), [`ARCHITECTURE.md`](ARCHITECTURE.md)

---

## Table of contents
1. [The one-line answer](#1-the-one-line-answer)
2. [The problem this solves](#2-the-problem-this-solves)
3. [The three layers defined](#3-the-three-layers-defined)
4. [Why we split them — the five reasons](#4-why-we-split-them)
5. [How data flows through the layers](#5-how-data-flows)
6. [Worked example 1 — Add to Cart](#6-worked-example-1--add-to-cart)
7. [Worked example 2 — Register](#7-worked-example-2--register)
8. [The rules (what goes where)](#8-the-rules--what-goes-where)
9. [Supporting cast (routes, validators, middleware, utils)](#9-supporting-cast)
10. [Anti-patterns to avoid](#10-anti-patterns-to-avoid)
11. [Self-test](#11-self-test)

---

## 1. The one-line answer

> **Controller** = handles the *HTTP*. **Service** = handles the *thinking*. **Model** = handles the *database*.

Each layer has exactly one job and only talks to the layer beneath it.

```
HTTP Request  →  CONTROLLER  →  SERVICE  →  MODEL  →  MySQL
                 (transport)    (rules)    (SQL)
```

---

## 2. The problem this solves

Imagine writing everything in one place — the "fat controller":

```js
// ❌ BAD — everything jammed into the controller
router.post('/cart', async (req, res) => {
  const [rows] = await pool.execute('SELECT * FROM products WHERE id = ' + req.body.product_id); // SQL injection!
  if (!rows[0]) return res.status(404).json({ msg: 'not found' });
  if (rows[0].stock <= 0) return res.status(400).json({ msg: 'no stock' });
  if (req.session.user) {
    const [cart] = await pool.execute('SELECT * FROM carts WHERE user_id = ?', [req.session.user.id]);
    // ...30 more lines of SQL + rules + response building
  }
});
```

**What's wrong with this?**
- 🔁 **Can't reuse** — the "add to cart" rules are trapped inside one HTTP route. The login-merge needs the same rules and must copy-paste them.
- 🧪 **Can't test** — to test the stock rule you must spin up a whole HTTP server and a database.
- 🔍 **Can't find anything** — is a bug in the routing, the rules, or the SQL? All three live in one blob.
- 💥 **Change ripples** — switching MySQL → PostgreSQL means rewriting your HTTP handlers.
- 🔓 **Security leaks in** — SQL built by string concatenation is an injection hole, and it's easy to miss in a 60-line function.

**The three-layer split fixes all five.** Each concern gets its own home.

---

## 3. The three layers defined

### 🟦 Controller — the *translator*
**Job:** speak HTTP. Nothing else.

Reads `req` (body, params, session), calls one service function, sends the response. It is deliberately **thin** — often 3–5 lines.

**Knows about:** `req`, `res`, status codes, the response envelope.
**Must NOT know about:** SQL, business rules, transactions.

📁 `backend/controllers/` — `auth.controller.js`, `cart.controller.js`, `product.controller.js`

### 🟨 Service — the *brain*
**Job:** the business logic. Every rule, decision, and workflow.

"Is there stock?" "Is the user logged in — session cart or DB cart?" "Merge these two carts, capped at stock, in a transaction." This is where the *application actually decides things*.

**Knows about:** rules, other services, models, `ApiError`.
**Must NOT know about:** `res`, status codes, HTTP. *(It throws `ApiError`; it never sends a response.)*

📁 `backend/services/` — `auth.service.js`, `cart.service.js`, `product.service.js`

### 🟩 Model — the *librarian*
**Job:** talk to the database. **Only** SQL lives here.

One function = one focused query. Always **parameterized** (`?` placeholders) — this is what makes SQL injection impossible.

**Knows about:** tables, columns, SQL, the connection pool.
**Must NOT know about:** business rules, `req`/`res`, why it's being called.

📁 `backend/models/` — `user.model.js`, `cart.model.js`, `product.model.js`

---

## 4. Why we split them

| # | Reason | What it buys you in *this* project |
|---|---|---|
| 1 | **Separation of concerns** | Each file has one reason to change. A UI change touches controllers; a rule change touches services; a schema change touches models. |
| 2 | **Reusability** | `CartService.addToUserCart()` is used by *both* the add-to-cart endpoint **and** the login cart-merge. Written once. |
| 3 | **Testability** | You can test "does it cap at stock?" by calling the service directly — no HTTP server, no browser. |
| 4 | **Findability** | Bug in the URL? → `routes/`. Wrong total? → `services/`. Bad query? → `models/`. You always know where to look. |
| 5 | **Swappability** | Change MySQL → PostgreSQL and *only* `models/` changes. Controllers and services never notice. |

**The deeper principle: dependencies point one way.**
```
Controller ──▶ Service ──▶ Model
```
A model never calls a service. A service never calls a controller. This one-way flow is what keeps the system from turning into spaghetti.

---

## 5. How data flows

**Request travels down. Response travels up.**

```
        ┌──────────────────────────────────────────────┐
  ①     │ ROUTE       cart.routes.js                    │  "POST /api/cart → addItem"
        └───────────────────┬──────────────────────────┘
                            ▼
        ┌──────────────────────────────────────────────┐
  ②     │ VALIDATOR   cart.validator.js + validate      │  "is product_id a positive int?"
        └───────────────────┬──────────────────────────┘   ✗ → 400, stop here
                            ▼
        ┌──────────────────────────────────────────────┐
  ③     │ CONTROLLER  cart.controller.js                │  reads req → calls service
        └───────────────────┬──────────────────────────┘
                            ▼
        ┌──────────────────────────────────────────────┐
  ④     │ SERVICE     cart.service.js                   │  RULES: stock? guest or user?
        └───────────────────┬──────────────────────────┘   ✗ → throw ApiError
                            ▼
        ┌──────────────────────────────────────────────┐
  ⑤     │ MODEL       cart.model.js / product.model.js  │  SQL with ? placeholders
        └───────────────────┬──────────────────────────┘
                            ▼
                         MySQL
                            │
                            ▼  data comes back up
        MODEL → SERVICE (shapes it) → CONTROLLER (wraps in envelope) → JSON to client
```

**Notice:** each layer *hands off* and waits. Nothing skips a level.

---

## 6. Worked example 1 — Add to Cart

Follow one real request through all three layers using the actual code.

### 🟦 Controller — [`cart.controller.js`](../backend/controllers/cart.controller.js)
```js
async addItem(req, res) {
  const productId = parseInt(req.body.product_id, 10);
  const quantity = req.body.quantity ? parseInt(req.body.quantity, 10) : 1;
  const cart = await CartService.addToCart(req, productId, quantity);
  return ApiResponse.ok(res, 'Item added to cart', cart);
}
```
**Read it:** pull two values out of the HTTP body → hand off to the service → wrap whatever comes back in the response envelope. **Four lines. Zero rules. Zero SQL.** That's a healthy controller.

### 🟨 Service — [`cart.service.js`](../backend/services/cart.service.js)
```js
async addToCart(req, productId, quantity) {
  const qty = Number(quantity) || 1;
  const product = await ProductModel.findById(productId);      // ask the model
  if (!product) throw ApiError.notFound('Product not found');   // RULE
  if (product.stock <= 0) throw ApiError.badRequest('This product is out of stock'); // RULE

  if (CartService.isLoggedIn(req)) {                            // DECISION
    await CartService.addToUserCart(req.session.user.id, product, qty);
    return CartService.getUserCart(req.session.user.id);
  }
  CartService.addToGuestCart(req, product, qty);                // guest path
  return CartService.getGuestCart(req);
}
```
**Read it:** every *decision* is here — does the product exist, is there stock, is this a guest or a logged-in user. Note it **throws** `ApiError` instead of sending a response: the service doesn't know HTTP exists. Something else turns that throw into a 404.

### 🟩 Model — [`cart.model.js`](../backend/models/cart.model.js)
```js
async insertItem(cartId, productId, quantity, conn = pool) {
  const [result] = await conn.execute(
    'INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)',
    [cartId, productId, quantity]
  );
  return result.insertId;
}
```
**Read it:** pure SQL. It has no idea *why* it's inserting or whether stock was checked — that was the service's job. The `?` placeholders are what make this injection-proof.

### 📦 Response back up
`Model` returns the row → `Service` builds `{ items, subtotal, count }` → `Controller` wraps it as `{ success, message, data }` → JSON to React.

---

## 7. Worked example 2 — Register

The same shape, a different feature — proving the pattern is consistent.

### 🟦 Controller — [`auth.controller.js`](../backend/controllers/auth.controller.js)
```js
async register(req, res) {
  const user = await AuthService.register(req.body);
  return ApiResponse.created(res, 'Registration successful. Please sign in.', { user });
}
```
Two lines. Take the body, call the service, respond `201`.

### 🟨 Service — [`auth.service.js`](../backend/services/auth.service.js)
```js
async register(input) {
  const email = input.email.toLowerCase().trim();
  if (await UserModel.existsByEmail(email)) {
    throw ApiError.conflict('An account with this email already exists');  // RULE
  }
  const passwordHash = await bcrypt.hash(input.password, config.security.bcryptRounds); // RULE
  const userId = await UserModel.create({ ...,  passwordHash });
  const user = await UserModel.findById(userId);
  return AuthService.toPublicUser(user);   // RULE: never return the hash
}
```
The rules: normalize the email, reject duplicates, hash the password, strip sensitive fields. **All business decisions, no HTTP, no SQL.**

### 🟩 Model — [`user.model.js`](../backend/models/user.model.js)
```js
async create({ firstName, lastName, email, mobile, passwordHash }) {
  const [result] = await pool.execute(
    `INSERT INTO users (first_name, last_name, email, mobile, password_hash)
     VALUES (?, ?, ?, ?, ?)`,
    [firstName, lastName, email, mobile, passwordHash]
  );
  return result.insertId;
}
```
The model just stores what it's handed. It never hashes — **it doesn't know what a password policy is.** That separation is the whole point.

---

## 8. The rules — what goes where

Use this as a decision table when you write new code:

| If the code... | It belongs in | Example |
|---|---|---|
| Reads `req.body` / `req.params` | **Controller** | `parseInt(req.body.product_id)` |
| Sends a status code or `res.json` | **Controller** | `ApiResponse.ok(res, ...)` |
| Decides *if* something is allowed | **Service** | `if (product.stock <= 0) throw ...` |
| Coordinates multiple steps | **Service** | merge cart, then clear session |
| Hashes / compares passwords | **Service** | `bcrypt.hash(...)` |
| Contains the word `SELECT`/`INSERT`/`UPDATE`/`DELETE` | **Model** | `pool.execute('SELECT ...')` |
| Opens a transaction | **Model** (mechanism) called by **Service** (decision) | `withTransaction()` |

### Quick smell test
- **Controller with an `if` about business rules?** → move it to the service.
- **Service with `res.status(...)`?** → wrong; throw an `ApiError` instead.
- **Model with a rule** ("only if stock > 0")? → wrong; that's a service decision.
- **Controller longer than ~10 lines?** → it's probably doing the service's job.

---

## 9. Supporting cast

The three layers don't work alone. In this project:

| Piece | Folder | Role |
|---|---|---|
| **Route** | `routes/` | Maps URL + method → controller. The address book. |
| **Validator** | `validators/` | Declares input rules (`product_id` must be a positive int). |
| **Middleware** | `middlewares/` | Runs *around* controllers — auth check, validation result, errors, 404. |
| **Utils** | `utils/` | Shared tools: `ApiError`, `ApiResponse`, `asyncHandler`. |
| **Config** | `config/` | Boot-time setup: DB pool, session store, env. |

### How a thrown `ApiError` becomes a 404 (the missing link)
This is what lets services stay HTTP-free:

```
Service throws ApiError.notFound('Product not found')
        ↓
asyncHandler catches the rejected promise  (utils/asyncHandler.js)
        ↓
forwards it to Express's error pipeline via next(err)
        ↓
errorHandler reads err.statusCode → sends { success:false, message } with 404
        (middlewares/error.middleware.js)
```

So the **service declares *what went wrong*; the middleware decides *how to say it over HTTP***. Clean separation, centralized error handling, no `try/catch` in every controller.

---

## 10. Anti-patterns to avoid

| ❌ Anti-pattern | Why it hurts | ✅ Do instead |
|---|---|---|
| **Fat controller** — rules + SQL in the route | Untestable, unreusable, unfindable | Push rules → service, SQL → model |
| **Anemic service** — service just forwards to model | Adds a layer with no value; rules leak into controller | Put the real decisions in the service |
| **SQL in a service** | Model layer becomes pointless; DB swap gets hard | Move the query into a model function |
| **`res.json()` inside a service** | Service now depends on HTTP; can't reuse from a job/CLI | `throw ApiError` / `return data` |
| **String-concatenated SQL** | 🚨 SQL injection | Always `?` placeholders |
| **Model calling a service** | Circular dependency, spaghetti | Keep dependencies one-way |

---

## 11. Self-test

1. In one sentence each, what is a controller, a service, and a model?
2. Why should a service never call `res.json()`? What does it do instead?
3. `CartService.addToUserCart()` is called from two different places — name them. What principle does that demonstrate?
4. A teammate puts `if (product.stock <= 0)` inside `cart.model.js`. What's wrong and where should it go?
5. Trace `POST /api/cart` through every layer, naming the file at each step.
6. Explain how a `throw ApiError.notFound()` in a service becomes a `404` JSON response.
7. Why do the `?` placeholders in models matter for security?
8. If you migrated MySQL → PostgreSQL, which layer(s) would you rewrite — and why not the others?
9. What's the "one-way dependency rule", and what breaks if you violate it?
10. Your controller is 40 lines long. What's likely wrong?

---

*The code is the source of truth — every claim above links to a real file in this project.*
