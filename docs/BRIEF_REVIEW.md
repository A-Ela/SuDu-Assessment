# Critical review of the brief

The brief is a good test of judgement: it is small enough to build, and vague enough in places
that the choices matter. These are the points I would raise before starting, with the decision
taken so that work could continue.

## Ambiguities and gaps

| # | Observation | Why it matters | Decision taken | Question for the product owner |
|---|---|---|---|---|
| 1 | Three statuses are listed, but the only action described is toggling `Pending` and `In Progress` | No stated way to reach `Completed` | `Pending ⇄ In Progress → Completed`, completion is final and asks for confirmation | Who may reopen a completed order, if anyone? |
| 2 | No way to edit or cancel an order | A mistyped quantity stays forever | Kept to the three specified endpoints | Is `Cancelled` a status, or are orders corrected in place? |
| 3 | "Due Date is valid" is not defined | Past dates, impossible dates and time zones behave differently | Real calendar date, today or later in the plant's time zone | Do planners ever back-date orders imported from paper? |
| 4 | "Order ID" has no format | Operators read these aloud and print them | Database integer, shown as `PO-000001` | Is there an existing numbering scheme? |
| 5 | Product is a free-text name | Spelling variants break reporting and automation | Kept as specified | Where is the product catalogue (SKU, bill of materials)? |
| 6 | "Thousands of orders" has no load profile | 10,000 rows with 5 users differs from 500 writes a second | Designed for pagination and a single instance | Expected users, writes per minute and retention? |
| 7 | Authentication is optional | An ERP API without it cannot be deployed, and audit records have no author | Treated as required: login, two roles | Is there a company identity provider (SSO)? |
| 8 | Concurrent editing is not mentioned | Two managers can overwrite each other without noticing | Version check on every status change | — |
| 9 | "AI-driven" priority score is a mock | Presenting a formula as AI would mislead users | Labelled as a rule, formula documented | What outcome would a real model predict? Lateness? |
| 10 | No success measure for "automate 80% of routine operations" | Cannot show this feature contributes | Stakeholder note makes no numeric claim | Which operations are counted, and what is today's baseline? |

## Tensions in the brief

- **4 to 6 hours versus the full list.** Requirements, tests, architecture, documentation, an AI
  log and optional extras do not all fit with equal depth. Priority used here: data integrity and
  clear structure first, then tests and documentation, then optional items.
- **Free hosting versus SQLite.** Free tiers commonly have temporary disks, so a hosted demo
  loses its data on restart. Acceptable for a demo, not for production.
- **"Microservices" for one feature.** Splitting now would add network failures and deployment
  work with no benefit. The brief asks how it *could* be split, so that is documented, not built.

## What is deliberately not built

Order editing and deletion, search, live updates, a product catalogue, user management, a history
screen, PostgreSQL, caching and a message broker. Each is either outside the brief or waits for a
need that has not been shown. See [ARCHITECTURE.md](ARCHITECTURE.md) for the triggers.
