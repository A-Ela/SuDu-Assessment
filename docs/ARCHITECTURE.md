# Production Order module: architecture review

## 1. Core functional requirements

| # | Requirement | Decision |
|---|---|---|
| F1 | List orders: ID, product, quantity, status, due date | Paginated, sorted by due date, filterable by status |
| F2 | Create an order: product, quantity, due date | Server assigns ID, status `Pending` and timestamps |
| F3 | Update an order's status | Explicit state machine (below), enforced on the server |
| F4 | `GET /api/orders`, `POST /api/orders`, `PATCH /api/orders/:id` | Implemented as specified |
| F5 | Validation and error handling | One error shape, meaningful HTTP status codes |
| F6 | Tests and documentation | Backend API and domain tests, frontend component and store tests, README |
| F7 | Priority score (optional in the brief) | Transparent rule, calculated on read; the list can also be sorted by it |
| F8 | Authentication (optional in the brief) | JWT sign-in; managers write, viewers read |

Status transitions:

```
Pending  <──>  In Progress  ──>  Completed (final)
```

The brief only gives "toggle Pending / In Progress" as an example. Making `Completed` final and
reachable only from `In Progress` is an assumption to confirm with the product owner.

## 2. Non-functional requirements

| Area | Target for this stage |
|---|---|
| Performance | Bounded page size and indexed queries, so response size does not grow with the table |
| Integrity | Rules enforced in the service and again by database constraints |
| Concurrency | Two managers cannot silently overwrite each other |
| Traceability | Every status change is recorded |
| Accessibility | Keyboard operable, labelled controls, announced feedback, visible focus |
| Responsiveness | Usable from phone (shop floor) to desktop |
| Maintainability | One responsibility per layer; dependencies point inwards |
| Testability | Database and clock are injected |
| Security | Authenticated API, role checks, hashed passwords, login rate limit, security headers, parameterised SQL, input allow-list, body size limit, no internal details in errors |
| Operability | Health check, structured logs with request IDs, fail-fast configuration, versioned schema |

## 3. Edge cases

| Case | Handling |
|---|---|
| Quantity `0`, negative, decimal, string, huge | 400; integer from 1 to 1,000,000 |
| Product name blank, whitespace only, over 120 characters | 400; value is trimmed |
| Impossible date such as `2027-02-30` | 400; checked as a real calendar date |
| Due date in the past | 400 on create. Existing orders may become overdue |
| "Today" differs between server and factory | `PLANT_TIMEZONE` defines the business day |
| Client sends `id` or `status` on create | 400, unknown field |
| Malformed JSON, non-object body, oversized body | 400, 400, 413 |
| Order does not exist, or ID is not a positive integer | 404, 400 |
| Illegal transition | 409 `INVALID_TRANSITION` |
| Someone else changed the order first | 409 `STALE_ORDER` with the current order |
| Same status sent twice (retry) | 200, nothing changes |
| Double click on Create | Button locked while the request is in flight |
| Filter changed while a request is in flight | Out-of-date response is discarded |
| New order sorts beyond the loaded pages | Not inserted out of place; it appears on "Load more" |
| API unreachable | Error message with a retry action |
| Token missing, forged, expired or unsigned | 401; the UI returns to sign-in and clears order data |
| Viewer attempts a write | 403, regardless of what the UI shows |
| Wrong password versus unknown user | Same response and comparable timing |
| Browser's date differs from the plant's | The list response carries the plant's date |

Not handled yet: a `POST` retried after a lost response can create a duplicate. The fix is an
`Idempotency-Key` header, which matters once other systems create orders.

## 4. Modular architecture

```
FRONTEND (Vue 3)
  components/    presentation: render props, emit intent
  stores/        Pinia: order state, loading and error state, concurrency handling
  views/         screens that connect stores to components
  api/           HTTP only: URLs, JSON, token header, error normalisation
  validation/    instant form feedback (convenience, not authority)
        │  REST / JSON
BACKEND (Express)
  http/          routes, authentication, error-to-status mapping, request log
  auth/          password hashing and tokens
  validation/    shape and type checks on untrusted input
  services/      use cases and business rules, transaction boundaries
  domain/        pure functions: status machine, priority, dates, cursor, roles, errors
  repositories/  the only code that contains SQL
  db/            connection and migrations
        │
      SQLite
```

Dependency rule: HTTP knows services, services know repositories and domain, domain knows nothing.

## 5. Decisions and trade-offs

| Decision | Why | Cost | Revisit when |
|---|---|---|---|
| Modular monolith | One team and one domain; a network boundary adds failure modes and no value yet | Scales as one unit | A second team or a very different load profile appears |
| SQLite in WAL mode | Required; zero administration; thousands of rows is small for it | One writer at a time; the file is tied to one host | A second API instance or sustained write contention |
| `better-sqlite3`, no ORM | Small schema; SQL stays visible; simple transactions | Synchronous calls block the event loop; hand-written mapping | Slow queries, or moving to PostgreSQL (repositories become async) |
| Keyset pagination | Stable and index-backed at any depth; no skipped rows when data is added | No "jump to page 7", no total count | Users ask for page numbers |
| Version number on each order | Stops lost updates without holding locks | `PATCH` must send `version` | Not expected |
| Status history table now | History cannot be reconstructed later | One extra insert per change | Add a read endpoint when users need it |
| Priority computed on read, in two places | It depends on today's date, so a stored value goes stale. JavaScript gives the number clients see; the same rule in SQL sorts and pages the list | Two copies of one rule (a parity test keeps them equal), and sorting by it scans every matching row on each page: about 11 ms at 50,000 orders, 118 ms at 500,000 (section 8) | Priority pages are slow in practice: store the score in an indexed column and refresh it once a day |
| Hand-written validation | Two small payloads | Grows poorly | A third or fourth payload: adopt Zod or Ajv |
| Plain JavaScript and CSS | Fewer moving parts for a 4 to 6 hour task | No compile-time types | The team grows: adopt TypeScript |
| Rules on both client and server | Fast feedback plus real enforcement | Two copies can drift | Share a schema package |
| Stateless JWT, 8 hour life | No session store; works across instances | A token cannot be revoked early; a role change applies at next sign-in | Add short-lived tokens with refresh, or SSO |
| Token in `sessionStorage` | Simple, no CSRF exposure | Readable by injected script; a strict CSP reduces the risk | Move to an `HttpOnly` cookie with CSRF protection |
| `scrypt` from Node | No native dependency to add | Parameters are Node's defaults | Delegating identity to SSO removes it |

## 6. Now versus later

**Now:** the three endpoints, validation, state machine, optimistic concurrency, pagination and
status filter, indexes, migrations, status history with author, priority score and sort, sign-in with two
roles, responsive accessible UI, tests, lint, CI definition, container definition, health check.

**Later, with the trigger for each:**

| Item | Trigger |
|---|---|
| Company SSO, user management, token revocation | Before real staff use it |
| PostgreSQL | Second API instance needed |
| Idempotency keys | External systems create orders |
| Search, more filters | Users cannot find orders with the status filter and the two sorts |
| Live updates (Server-Sent Events) | Stale screens cause real mistakes |
| Caching (Redis) | Measured read load that indexes do not solve |
| API-wide rate limiting, metrics, tracing | Production launch |
| Row virtualisation | Users routinely load many pages |

## 7. Scaling path

1. **Now (thousands of orders):** indexes and pagination are enough. Caching would add
   invalidation problems without a measured need.
2. **More users:** move to PostgreSQL, run several stateless API instances behind a load
   balancer, serve the frontend from a CDN.
3. **More domains (inventory, scheduling, quality):** extract an Order service that owns its own
   database. Other services use its API or its events, never its tables.
4. **Distributed:** publish `OrderCreated` and `OrderStatusChanged` through a transactional
   outbox (written in the same transaction as the order, then relayed to a broker). Consumers
   must be idempotent. An API gateway handles authentication and routing.

The service layer is the seam: it already owns the transaction where an outbox row would go.

Target shape once the order domain is split out (each box scales and deploys on its own):

```mermaid
flowchart LR
  UI[Vue app on a CDN] --> GW[API gateway]
  GW --> IDP[Identity provider, SSO]
  GW --> LB{{Load balancer}}
  LB --> OS1[Order service, instance 1]
  LB --> OS2[Order service, instance N]
  OS1 & OS2 --> PG[(PostgreSQL, orders only)]
  OS1 & OS2 -- outbox relay --> MB[[Message broker]]
  MB -- OrderCreated, OrderStatusChanged --> INV[Inventory service]
  MB --> SCH[Scheduling service]
  MB --> QA[Quality service]
  INV --> IDB[(own database)]
  SCH --> SDB[(own database)]
```

## 8. Measured behaviour

`npm run bench` seeds a throwaway database with random orders (fixed seed, a fifth of them
completed) and times each list query 200 times after a warm-up. It also prints SQLite's query
plan for each one. These runs used page size 50, Node 22 on a Linux x64 sandbox, a file-backed
database in WAL mode. Absolute times depend on the machine; the shape does not.

| Query | 50,000 orders: median / p95 | 500,000 orders: median / p95 |
|---|---|---|
| Due date, first page | 0.06 / 0.07 ms | 0.07 / 0.09 ms |
| Due date, page from the middle | 0.09 / 0.11 ms | 0.08 / 0.10 ms |
| Due date, one status only | 0.06 / 0.08 ms | 0.07 / 0.10 ms |
| Priority, first page | 11.05 / 12.92 ms | 117.83 / 127.99 ms |
| Priority, page from the middle | 19.95 / 23.15 ms | 215.96 / 236.05 ms |

What it shows:

- **Sorting by due date does not slow down as data grows.** The plans use `idx_orders_due` and
  `idx_orders_status_due` (a range search, not a scan), and a page from the middle costs the same
  as the first page. Offset paging would get slower the deeper the page.
- **Sorting by priority grows in proportion to the table** (ten times the rows, about ten times
  the time), because the score depends on today's date and no index can serve it: the plan is a
  full scan with a temporary sort. That is fine for thousands of orders and comfortable at tens
  of thousands. The fix, when the numbers stop being comfortable, is to store the score in a
  column, refresh it once a day (or when an order changes) and index it. That trades the
  always-correct value for a bounded read.
- The benchmark exercises the repository, not HTTP, JSON or authentication. A load test through
  the API (for example with k6) is the next step before sizing hardware.
