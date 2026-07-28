# Trackly

A subscription tracker for adults who hold two or more subscriptions. Trackly shows every
recurring payment, when each renews, and what you spend monthly and yearly — with calm,
non-alarming reminders so you never get surprised by a charge or a forgotten trial.

- **Frontend:** Next.js 15 (App Router) · TypeScript · Tailwind — `client/`
- **Backend:** Express 5 · TypeScript · Mongoose — `server/`
- **Database:** MongoDB Atlas
- **Design reference:** Figma export in `images/` (visual reference only — never imported)

> Project rules: [`CLAUDE.md`](./CLAUDE.md) · Build notes: [`BUILD-NOTES.md`](./BUILD-NOTES.md)
> API reference: [`docs/API.md`](./docs/API.md) · UX rationale: [`docs/UX-DECISIONS.md`](./docs/UX-DECISIONS.md)

## Architecture

```mermaid
flowchart LR
  U[Browser] -->|httpOnly cookies| C[Next.js client :3000]
  C -->|fetch /api, credentials| A[Express API :5000]
  A --> R[routes → controller → service → model]
  R --> M[(MongoDB Atlas)]
  A --> J[node-cron jobs]
  J -->|reminders, billing roll, trials, weekly, budget| M
  J --> E[Nodemailer / dev console]
  subgraph Security
    A -.-> Z[Zod validation]
    A -.-> AU[JWT cookies + refresh rotation]
    A -.-> OW[userId ownership scoping]
  end
```

The client never touches MongoDB — everything goes through the Express API. Server flow is
always **routes → controller (thin) → service (logic) → model**.

## Prerequisites
- Node.js 20+
- A MongoDB Atlas connection string

## Setup

### 1. Backend (`server/`, runs on `:5000`)
```bash
cd server
npm install
cp .env.example .env      # fill in MONGODB_URI + JWT secrets
npm run seed              # optional: catalog, categories, demo + admin users
npm run dev
```

Required env (`server/.env`):

| Var | Description |
|-----|-------------|
| `MONGODB_URI` | Atlas connection string — **required** |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | 32+ random chars each (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`) |
| `CLIENT_URL`, `APP_URL` | default `http://localhost:3000` |
| `SMTP_*` | optional — emails log to the console when `SMTP_USER` is empty |

Env is validated at boot; the server exits with a readable message if anything required is
missing. A failed DB connection is non-fatal — `GET /api/health` still reports the state.

### 2. Frontend (`client/`, runs on `:3000`)
```bash
cd client
npm install
cp .env.local.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:5000
npm run dev
```

### Seeded logins
- **User:** `demo@trackly.app` / `Password123`
- **Admin:** `admin@trackly.app` / `Admin12345` (role: superadmin)

## Scripts

**server/**: `npm run dev` · `build` · `start` · `lint` · `typecheck` · `test` ·
`test:coverage` · `seed`
**client/**: `npm run dev` · `build` · `start` · `lint`

## Testing

Server: Vitest + Supertest + `mongodb-memory-server` (never Atlas). **70 tests**, covering auth
(refresh rotation + reuse detection), subscriptions (cross-user 404), analytics/budget
aggregations, the notification engine (dedupe ×3, timezone boundary, quiet hours), and the
admin guardrails. Coverage on `services` and `jobs` is **> 80% / 100%**.

```bash
cd server && npm test
cd server && npm run test:coverage
```

## Security posture
- Secrets only from `process.env`, validated at boot; never logged or committed.
- All request bodies validated with Zod at the route boundary (no raw `req.*` in queries).
- Every user query scoped by `userId`; cross-user access returns 404, not 403.
- Admin routes require `admin`/`superadmin` **and** write an immutable `AuditLog` entry.
- Auth uses httpOnly/sameSite cookies with refresh-token rotation + reuse detection; login and
  resend are rate-limited.

## Deploy notes
- **Server:** set env vars in the host, `npm run build` → `npm start` (compiled `dist/`). Set
  `NODE_ENV=production` so cookies are `secure`. Point `CLIENT_URL` at the deployed frontend.
- **Client:** `npm run build` → `npm start` (or a static/Node host). Set `NEXT_PUBLIC_API_URL`
  to the deployed API origin. Ensure the API's `CLIENT_URL` matches for CORS + cookies.
- The cron jobs run in the API process; run a single instance (or a dedicated worker) to avoid
  duplicate job runs — dedupe keys make reruns safe regardless.

## Project status
Built in batches 0–12: project memory, scaffold, models, auth, subscriptions, analytics/budget,
notification engine, admin API, frontend foundation, auth/onboarding UI, core app UI, admin UI,
and hardening + docs.
