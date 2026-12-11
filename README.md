# SuDu-Assessment

View, create and progress production orders. Vue 3 and Pinia, Express 5, SQLite.

**Live demo:** [sudu-assessment.onrender.com](https://sudu-assessment.onrender.com/)

| Read | For |
|---|---|
| [docs/BRIEF_REVIEW.md](docs/BRIEF_REVIEW.md) | Gaps in the brief and the decisions taken |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Requirements, edge cases, trade-offs, now versus later |
| [docs/openapi.yaml](docs/openapi.yaml) | API contract |

## Quick start for reviewers

```bash
npm install && npm run seed && npm run build && npm start   # http://localhost:3000
```

Sign in as `manager` / `demo-password`, then:

1. Create an order. Try a quantity of 0 or a past date to see validation on both client and server.
2. Press **Start**, then **Complete** (completing asks for confirmation and is final).
3. Change **Sort by** to **Priority**. Completed orders have no score and go last.
4. Sign out and sign in as `viewer`: no form, no action buttons, and the API refuses writes.
5. In a terminal: `npm run check` (lint, tests, coverage threshold, build) and `npm run bench`
   (list queries against 50,000 orders).

Where to look first:

| Concern | Files |
|---|---|
| Business rules (status machine, priority, dates) | `backend/src/domain/` |
| Lost-update protection and transactions | `backend/src/services/orderService.js` |
| Paging and the SQL behind both sorts | `backend/src/repositories/orderRepository.js` |
| Optimistic UI, stale responses, focus handling | `frontend/src/stores/orders.js`, `frontend/src/components/OrderTable.vue` |
| Measured scalability | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), section 8 |

## Setup

Requires Node.js 22.12 or later.

```bash
npm install
npm run seed       # creates users and sample orders (required: there is no sign-up)
npm run dev:api    # terminal 1: http://localhost:3000
npm run dev:web    # terminal 2: open http://localhost:5173
```

Local sign-in: `manager` / `demo-password` (read and write) or `viewer` / `demo-password`
(read only). These defaults do not exist when `NODE_ENV=production`.

| Command | Does |
|---|---|
| `npm test` | All tests |
| `npm run lint` / `npm run format` | ESLint and Prettier |
| `npm run check` | What CI runs: lint, tests with backend coverage thresholds, build |
| `npm run bench` | Times list queries and prints query plans on 50,000 orders (`-- 200000` for another size) |
| `npm run build && npm start` | UI and API from one process on port 3000 |

Configuration is read from environment variables, listed in [.env.example](.env.example).

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    V[Vue views and components] --> P[Pinia stores] --> A[API client]
  end
  A -- REST + JWT --> R
  subgraph API[Express API]
    R[Routes] --> VA[Validation] --> S[Services] --> RE[Repositories]
    S --> D[Domain rules]
  end
  RE --> DB[(SQLite, WAL)]
```

The target shape when the order domain is split into its own service is in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#7-scaling-path).

```
backend/src/    http/ auth/ validation/ services/ domain/ repositories/ db/ config/ logging/
frontend/src/   views/ components/ stores/ api/ validation/ constants/
```

`backend/src/app.js` is the composition root. The schema is in `backend/src/db/schema.js`
(append-only migrations) and seed data in `backend/src/db/seed.js`.

## API

| Method and path | Role | Body or query |
|---|---|---|
| `POST /api/auth/login` | anyone | `{username, password}` |
| `GET /api/orders` | signed in | `?status=&sort=due\|priority&limit=&cursor=` |
| `POST /api/orders` | manager | `{productName, quantity, dueDate}` |
| `PATCH /api/orders/:id` | manager | `{status, version}` |

```bash
TOKEN=$(curl -s localhost:3000/api/auth/login -H 'Content-Type: application/json' \
  -d '{"username":"manager","password":"demo-password"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).data.token')

curl -X PATCH localhost:3000/api/orders/2 -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"status":"In Progress","version":1}'
```

`version` protects against lost updates: if the order changed since you read it, the API answers
`409` with the current order.

## Technical choices

- **Vue 3 and Pinia:** small, testable state with the Composition API.
- **Express 5:** minimal, and rejected promises reach the error handler without wrappers.
- **SQLite with `better-sqlite3`:** no server to run, real transactions and constraints.
- **No ORM or UI library:** three tables and one screen do not justify them.
- **JavaScript, not TypeScript:** fewer build steps for a small module. I would adopt TypeScript
  before the team or the domain grows.
- **Vitest:** one test runner for both halves.

## Testing strategy

Effort goes where a mistake would corrupt data or expose it.

- **API tests** (Supertest, in-memory SQLite, fixed clock): validation boundaries, pagination by
  both sorts, status rules, stale updates, sign-in, forged and expired tokens, roles, safe error
  responses.
- **Unit tests:** priority score and levels, cursors, dates and time zones, configuration, seed.
- **Parity test:** the priority rule exists in JavaScript (the number users see) and in SQL (the
  sort order). One test scores about 1,800 combinations of due date, quantity and status both
  ways and fails if they ever differ.
- **Frontend tests:** form validation and payload, table by role, sign-in errors, session expiry,
  conflict recovery, out-of-order responses.
- **Thresholds:** `npm run check` fails if backend coverage drops below 90% of lines.

Not covered: automated end-to-end, accessibility and load tests. Playwright with axe is the next
addition.

## Security

Implemented: hashed passwords, signed expiring tokens with a pinned algorithm, role checks on the
server, rate-limited sign-in, security headers, input allow-lists, parameterised SQL, no secrets
in the repository (apart from the labelled local demo password) or in logs.

Not implemented: token revocation, password change, user management, API-wide rate limiting,
SSO. The sign-in is "basic authentication" in the brief's sense, not a full identity system.

## Deployment

`Dockerfile` builds one image serving both the UI and the API. `render.yaml` describes a demo on
Render: create a Blueprint from the repository and enter `SEED_PASSWORD` when asked.

- The free plan has a **temporary disk**, so data resets on restart, and idle services sleep.
- Real use needs a persistent volume for `DB_FILE`, or PostgreSQL, plus backups.

## Scalability

Today: keyset pagination and two indexes keep each request bounded as orders grow. Measured on
50,000 orders, a due-date page takes about 0.1 ms, and the same at 500,000. Sorting by priority
cannot use an index (the score depends on today's date), so it scans every row: about 11 ms at
50,000 and 118 ms at 500,000. The plans, numbers and the fix are in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#8-measured-behaviour).

Next, only when needed:

1. PostgreSQL, then several stateless API instances behind a load balancer. The login rate limit
   would move to a shared store such as Redis.
2. Frontend on a CDN; caching only for measured read load.
3. Microservices: an Order service with its own database, publishing `OrderCreated` and
   `OrderStatusChanged` through a transactional outbox, consumed idempotently by inventory and
   scheduling services, with an API gateway and a separate identity provider.

## Assumptions

- Status moves Pending ⇄ In Progress → Completed. Completed is final.
- Quantity is a whole number of units, at most 1,000,000.
- New orders cannot be due in the past, judged in the plant's time zone. One plant.
- Product is free text; there is no catalogue yet.
- The priority score is a fixed rule, not AI: 70% due-date urgency (30-day window) and 30% size
  (full weight at 1,000 units). High is 70 and above, Medium 40 and above. The list is sorted by
  due date unless the manager chooses to sort by priority.

## For business stakeholders

SuDu AI aims to automate 80% of routine operations. This dashboard is a first building block:
production orders are recorded in one place, mistakes such as an impossible date are stopped as
they are typed, overdue work is flagged, and each open order gets an urgency score, which managers
can sort by, so they see what needs attention first. Only authorised people can make changes, and each status change
records who made it. It does not yet make decisions or run the factory by itself, but the reliable
data it collects is what later automation, such as suggested schedules or early warnings of late
orders, would depend on.

## AI Usage Log

Tool: Claude (Anthropic). Claude generated the initial and revised code, tests and documents in
this repository, including this README.

The prompt below is exact and the output is the relevant part of Claude's reply.

### Prompt 1: architecture and first implementation

The task brief was attached.

> Act as a senior software architect reviewing the requirements for a production order management module within an ERP/MES platform.
> Before proposing an implementation, identify the core functional requirements, non-functional requirements, potential edge cases, and architectural considerations.
> The application must use:
>
> * Vue 3
> * Pinia
> * Node.js with Express
> * SQLite
>
> Propose a modular architecture separating frontend presentation, state management, API communication, business logic, validation, and database access.
> Consider how the system could eventually scale to thousands of production orders without introducing unnecessary complexity at this stage.
> Explain the reasoning behind your architectural decisions, identify potential trade-offs, and distinguish between what should be implemented now and what should be reserved for future development.
> then using your reasoning generate placeholder code that fullfills all needs

**Output:** `docs/ARCHITECTURE.md` (first version), the first version of the source, tests and
README, and this summary from the reply (excerpt):

> **Architecture in brief**
> - **Shape:** one modular application, not microservices. The frontend is split into components, store and API client; the backend into routes, validation, service, domain rules and repository.
> - **Scale:** indexed, cursor-based pagination is enough for thousands of orders. PostgreSQL, caching and a separate order service wait until there is a concrete need.
> - **Added beyond the brief:** protection against two managers overwriting each other, a status history log and a rule-based priority score.
> - **Main trade-off:** `PATCH` needs the order's `version` as well as the new `status`.

**How I used or modified it:** Used to get the design reasoning down before any code. I fixed the
stack from the brief and asked for the simplest structure that could still grow, so the result is
one modular application with a documented path to separate services, not services built up
front. I asked for placeholder code and received a working implementation, which became the base
for everything after. Four decisions from this round carry through the project: keyset
pagination, a version check on every update, a status history table, and `Completed` as a final
status. The last is an assumption the brief does not make, so `docs/BRIEF_REVIEW.md` lists it
as a question for the product owner.
