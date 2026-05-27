# Anti-Gravity — Project State Document
> **Purpose:** This file is the single source of truth for the project architecture, tech stack, and development conventions. Paste this into the context window at the start of every new session.

---

## 1. Core Purpose

**Anti-Gravity** is a full-stack web application (monorepo) built with Next.js on the frontend and Express + MongoDB on the backend.

- **`/client`** — Next.js (React) frontend with TypeScript
- **`/server`** — Node.js + Express REST API backend with TypeScript and MongoDB

---

## 2. Tech Stack

| Layer | Technology | Version Target |
|---|---|---|
| Frontend Framework | Next.js (App Router) | 14.x |
| Frontend Language | TypeScript | 5.x |
| UI Styling | Vanilla CSS / CSS Modules | — |
| State Management | Zustand | latest |
| HTTP Client | Axios | latest |
| Backend Framework | Express.js | 4.x |
| Backend Language | TypeScript (compiled via tsc) | 5.x |
| Database | MongoDB | 7.x |
| ODM | Mongoose | 8.x |
| Authentication | JWT dual-token (jsonwebtoken) + bcryptjs | latest |
| Validation | Zod | latest |
| Environment Config | dotenv | latest |
| Cookie Parsing | cookie-parser | latest |
| CORS | cors | latest |
| Package Manager | npm | 10.x |

---

## 3. JWT Strategy (Architecture Decision — Locked)

**Dual-Token Hybrid:**

| Token | Lifetime | Transport | Storage |
|---|---|---|---|
| Access Token | 15 min | JSON response body | Zustand in-memory (XSS-safe) |
| Refresh Token | 7 days | HTTP-only SameSite=Strict cookie | Browser (XSS + CSRF-safe) |

- Access token sent via `Authorization: Bearer <token>` header by Axios.
- Refresh token sent automatically by browser on all `/api/auth/*` requests.
- On 401 with code `token_expired`, Axios interceptor calls `POST /api/auth/refresh`.
- Refresh token is **rotated** on every refresh call.
- Env vars: `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRES_IN=15m`, `JWT_REFRESH_EXPIRES_IN=7d`.

---

## 4. Full File-Tree Architecture

```
anti-gravity-app/
│
├── project_state.md                # ← THIS FILE
│
├── client/                         # ── FRONTEND (Next.js) ──────────────────
│   └── src/
│       ├── app/
│       ├── components/
│       ├── hooks/
│       ├── store/
│       ├── services/
│       ├── types/
│       └── utils/
│
└── server/                         # ── BACKEND (Express + MongoDB) ─────────
    ├── package.json
    ├── tsconfig.json
    └── src/
        ├── index.ts                # ✅ Server entry point (Module 3)
        ├── app.ts                  # ✅ Express factory + error middleware (Module 3/4)
        │
        ├── config/
        │   └── db.ts               # ✅ Mongoose connection (Module 2)
        │
        ├── routes/
        │   ├── index.ts            # ✅ Root router aggregator (Module 3)
        │   └── auth.routes.ts      # ✅ All auth routes incl. GET /me (Module 3/4)
        │
        ├── controllers/
        │   └── auth.controller.ts  # ✅ register/login/refresh/logout/getMe (Module 3/4)
        │
        ├── models/
        │   └── User.model.ts       # ✅ Mongoose User schema (Module 2)
        │
        ├── middleware/
        │   ├── validateResource.ts # ✅ Generic Zod validation (Module 3)
        │   ├── auth.middleware.ts  # ✅ requireAuth / optionalAuth / requireRole (Module 4)
        │   └── error.middleware.ts # ✅ Global error handler + AppError class (Module 4)
        │
        ├── validators/
        │   └── auth.validator.ts   # ✅ Zod schemas (Module 2)
        │
        ├── types/
        │   └── express/
        │       └── index.d.ts      # ✅ req.user type augmentation (Module 4)
        │
        └── utils/
            └── jwt.utils.ts        # ✅ Sign/verify + cookie constants (Module 3)
```

---

## 5. API Endpoints (All Implemented)

| Method | Route | Auth | Middleware | Handler |
|---|---|---|---|---|
| POST | `/api/auth/register` | Public | `validateResource(registerSchema)` | `registerHandler` |
| POST | `/api/auth/login` | Public | `validateResource(loginSchema)` | `loginHandler` |
| POST | `/api/auth/refresh` | Cookie | — | `refreshTokenHandler` |
| POST | `/api/auth/logout` | Public | — | `logoutHandler` |
| GET | `/api/auth/me` | **Protected** | `requireAuth` | `getMeHandler` |
| GET | `/health` | Public | — | Inline |

---

## 6. Standardised Response Envelope

**Success:**
```json
{ "success": true, "message": "...", "data": { ... } }
```
**Validation Error (422):**
```json
{ "success": false, "message": "Validation failed.", "errors": { "email": ["..."] } }
```
**Auth Error (401):**
```json
{ "success": false, "message": "...", "code": "token_expired | invalid_token | no_token", "errors": {} }
```
**App/Server Error (4xx/5xx):**
```json
{ "success": false, "message": "...", "errors": {} }
```

---

## 7. Environment Variables

### `server/.env`
```
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/anti-gravity
JWT_ACCESS_SECRET=your_access_secret_key_here_min_32_chars
JWT_REFRESH_SECRET=your_refresh_secret_key_here_min_32_chars
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
ALLOWED_ORIGIN=http://localhost:3000
```

### `client/.env.local`
```
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

---

## 8. Module Build Order

| # | Module | Status |
|---|---|---|
| 1 | Architecture & Project State | ✅ Done |
| 2 | Database connection + User model | ✅ Done |
| 3 | Auth API (register/login/JWT) | ✅ Done |
| 4 | Auth middleware + error handler + protected routes | ✅ Done |
| 5 | Frontend: Auth pages (Login/Register UI) | ⬜ Pending |
| 6 | Frontend: Auth store + Axios service + interceptor | ⬜ Pending |
| 7 | Dashboard layout + protected routing | ⬜ Pending |
| 8 | [Feature modules TBD] | ⬜ Pending |

---

## 9. Completed Modules Summary

### ✅ Module 1 — Architecture & Project State
Full monorepo file-tree, tech stack decisions, memory document established.

---

### ✅ Module 2 — Database Connection + User Model

**`db.ts`**: `connectDB()` — idempotent, SIGINT/SIGTERM/SIGUSR2 graceful shutdown, pool config.

**`User.model.ts`**: `email` (unique/indexed/lowercase), `password` (`select: false`), `role`, `isEmailVerified`. Pre-save bcrypt hook (`SALT_ROUNDS=12`). `comparePassword()` instance method. Exports: `IUser`, `IUserMethods`, `UserDocument`, `UserModel`.

**`auth.validator.ts`**: `registerSchema` → `RegisterInput`, `loginSchema` → `LoginInput`, `changePasswordSchema` → `ChangePasswordInput`. Shared `emailSchema` + `strongPasswordSchema` primitives. Cross-field `.refine()` on confirm password fields.

---

### ✅ Module 3 — Auth API (JWT, Controllers, Routes)

**`jwt.utils.ts`**: `signAccessToken`, `signRefreshToken`, `verifyAccessToken`, `verifyRefreshToken`. Separate secrets. `issuer`/`audience` claims. `REFRESH_COOKIE_OPTIONS` (`httpOnly`, `secure: prod-only`, `sameSite: 'strict'`, `maxAge: 7d`, `path: /api/auth`). `requireEnv()` guard.

**`validateResource.ts`**: Factory middleware. `schema.safeParse(req.body)` → 422 with `{ errors: { [field]: string[] } }`. Replaces `req.body` with Zod-transformed data on success.

**`auth.controller.ts`**: `registerHandler` (409 duplicate check → create → tokens → 201), `loginHandler` (`.select('+password')` → `comparePassword` → tokens → 200, generic 401), `refreshTokenHandler` (cookie → verify → DB check → token rotation → 200), `logoutHandler` (clearCookie → 200). `sanitizeUser()` strips password.

**`auth.routes.ts`**: POST `/register`, `/login`, `/refresh`, `/logout`. CORS `credentials: true`.

**`app.ts`**: Express factory. CORS, body limit `10kb`, cookie-parser, `/health`.

---

### ✅ Module 4 — Auth Middleware, Type Augmentation, Error Handler, Protected Routes

#### `server/src/types/express/index.d.ts`
- Augments the global `Express.Request` namespace with `user?: JwtPayload`.
- Pattern: `import type { JwtPayload }` (makes it a TS module) + `declare global { namespace Express { interface Request { user?: JwtPayload } } }` + `export {}`.
- Picked up by the compiler automatically via `"include": ["src/**/*"]` in tsconfig.
- **Result**: `req.user` is typed as `JwtPayload | undefined` everywhere with zero casting.

#### `server/src/middleware/error.middleware.ts`
- **`AppError` class**: Extends `Error`. Fields: `statusCode: number`, `isOperational: boolean`. Calls `Error.captureStackTrace` for clean traces. Use: `throw new AppError('Not found.', 404)`.
- **Mongoose error normalisation**:
  - `CastError` (invalid ObjectId) → 400 Bad Request.
  - MongoDB code `11000` (duplicate key) → 409 Conflict with field name.
  - `ValidationError` (schema checks) → 422 with joined messages.
- **JWT error normalisation**: `TokenExpiredError` → 401, `NotBeforeError` → 401, `JsonWebTokenError` (all others) → 401.
- **Dev mode**: returns `{ message, isOperational, stack }` in full.
- **Prod mode**: operational errors use their exact message; programming errors log server-side and return generic `"Something went wrong"`.
- Registered in `app.ts` as the **last** middleware via `app.use(errorHandler)`.

#### `server/src/middleware/auth.middleware.ts`
Three exported middleware functions:

| Export | Behaviour |
|---|---|
| `requireAuth` | Blocks request with 401 if no/invalid/expired token. Populates `req.user` on success. |
| `optionalAuth` | Sets `req.user` if token is valid, silently skips if missing/invalid. Never blocks. |
| `requireRole(...roles)` | RBAC check. Must chain after `requireAuth`. Returns 403 if `req.user.role` not in `roles`. |

- Token extraction priority: `Authorization: Bearer <token>` header → `accessToken` cookie (SSR fallback).
- Error codes in response: `no_token`, `token_expired`, `invalid_token`, `forbidden` — machine-readable for the Axios interceptor.
- `token_expired` specifically signals the frontend interceptor to trigger silent refresh.

#### `auth.controller.ts` — `getMeHandler` (added)
- Reads `req.user!.userId` (guaranteed by `requireAuth`).
- Fetches **fresh** user document from DB (`User.findById`) — not just the JWT payload — so stale roles/emails are never returned.
- Returns `sanitizeUser(user)` → 200 OK. Returns 404 if account was deleted post-login.

#### `auth.routes.ts` — `GET /me` (added)
```
GET /api/auth/me → requireAuth → getMeHandler
```
- Protected by `requireAuth` middleware.
- No body schema needed — authentication is via the `Authorization` header.

---

## 10. Development Commands

```bash
# From /server
npm install          # Install all dependencies (189 packages, 0 vulnerabilities)
npm run dev          # ts-node-dev hot-reload dev server on PORT 5000
npm run type-check   # tsc --noEmit — 0 errors across all 4 modules ✅
npm run build        # Compile to /dist
```

---

> **Last Updated:** Module 4 — Auth Middleware, Type Augmentation, Error Handler, Protected Routes
> **Next Module:** Module 5 — Frontend: Next.js auth pages (Login + Register UI with CSS Modules)
