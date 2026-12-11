# Backend Implementation Roadmap

## 1. Sources of truth

Follow these documents in order:

1. Incubyte Event Ticket Booking System assessment PDF.
2. AGENTS.md.
3. docs/API_CONTRACT.md.
4. This implementation roadmap.

Do not silently change requirements or API contracts. Raise conflicting requirements and significant design decisions for user approval.

## 2. Technology stack

- Node.js and Express
- TypeScript
- PostgreSQL
- Prisma ORM
- Zod
- JWT and bcrypt
- Jest and Supertest
- Docker Compose

Build a modular monolith. Do not introduce microservices, Redis, queues, unnecessary design patterns or additional dependencies without justification.

## 3. Architecture and folder structure

Evolve the existing structure towards:

```text
backend/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── src/
│   ├── auth/
│   │   ├── auth.routes.ts
│   │   ├── auth.controller.ts
│   │   ├── auth.service.ts
│   │   └── auth.schema.ts
│   ├── events/
│   │   ├── events.routes.ts
│   │   ├── events.controller.ts
│   │   ├── events.service.ts
│   │   └── events.schema.ts
│   ├── bookings/
│   │   ├── bookings.routes.ts
│   │   ├── bookings.controller.ts
│   │   ├── bookings.service.ts
│   │   └── bookings.schema.ts
│   ├── middleware/
│   │   ├── authenticate.ts
│   │   ├── authorize.ts
│   │   └── error-handler.ts
│   ├── db/
│   │   └── prisma.ts
│   ├── generated/
│   ├── app.ts
│   └── server.ts
├── test/
│   ├── registration.test.ts
│   ├── login.test.ts
│   ├── authentication.test.ts
│   ├── events.test.ts
│   ├── event-search.test.ts
│   ├── bookings.test.ts
│   └── cancellation.test.ts
└── existing configuration files
```

This structure is a guideline, not a requirement to create every file immediately.

### Responsibility boundaries

- Routes: HTTP endpoint definitions and middleware composition.
- Controllers: Request handling and HTTP responses.
- Services: Business rules, database operations and transactions.
- Schemas: Runtime input validation.
- Middleware: Shared authentication, authorization and error handling.
- Database module: Prisma client lifecycle.
- Tests: Observable application behaviour and business invariants.

Keep business logic independent of Express request and response objects.

Do not introduce repository interfaces or additional layers unless they solve a demonstrated problem.

Keep related code together. Extract shared utilities only when there is meaningful duplication.

## 4. TDD execution workflow — deadline-focused

Work on one authorized feature at a time. Each numbered test group below is a suggested small behaviour cycle, not a requirement for one commit per assertion. Group related input variants in parameterized tests; combine response and persistence assertions in the same test. Keep distinct business behaviours separate. Reuse existing middleware and fixtures. Do not remove existing tests or weaken the API contract.

- RED: write meaningful tests first, run the focused tests, verify intended failure, and commit with actual expected/observed results and counts. If a test already passes, record it as regression coverage; never manufacture RED.
- GREEN: implement the smallest clean solution, run the full regression suite and commit with actual results.
- REFACTOR: consider after every GREEN and at the feature boundary; only change code when there is a concrete benefit, then rerun regression tests and commit separately.
- Keep reports short: completed groups, RED/GREEN hashes and actual counts, important decisions, deferred tests and blockers. Verify full commit messages locally; do not repeat all messages in the report unless requested.
- Run typecheck at feature boundaries; run build and coverage at the end of event management and final backend acceptance, or earlier if a change warrants it. Do not chase a coverage number.
- Update checklist at feature boundaries in a separate documentation commit. Stop for user review before the next feature. Raise security, data integrity or contract ambiguities before proceeding.

These are minimum meaningful automated scenarios, not an exhaustive suite. All contract behaviours still apply even when not individually tested. Do not silently mark deferred tests as completed.

## 5. Feature checklist

### Feature 1 — User registration

POST /api/auth/register

Completed according to the user's reported progress. Verify against the existing implementation before marking final acceptance.

- [x] Register a valid user.
- [x] Persist bcrypt password hash.
- [x] Assign USER role.
- [x] Reject missing required fields.
- [x] Reject invalid email format.
- [x] Reject passwords shorter than eight characters.
- [x] Reject passwords exceeding 72 UTF-8 bytes.
- [x] Reject role injection.
- [x] Normalize email.
- [x] Reject duplicate emails.
- [x] Review final implementation and test isolation.
- [x] Confirm no sensitive password information is returned.

Review evidence: all nine registration tests passed against `tickets_test`. Jest points both the application and test fixture at the guarded local test database, and cleanup targets generated fixture addresses only. Registration success returns only the user ID, email, and role. After the error-handler fix, malformed registration and login bodies returned the structured JSON validation error without the submitted password, email, or parser stack.

### Feature 2 — User login

POST /api/auth/login

- [x] Valid credentials return HTTP 200, JWT and user details.
- [x] Verify password using bcrypt.
- [x] Incorrect password returns HTTP 401.
- [x] Unknown email returns the same generic HTTP 401 response.
- [x] Reject missing or invalid input with HTTP 400.
- [x] Normalize email consistently with registration.
- [x] JWT contains the required identity and role claims.
- [x] JWT has an expiration time.
- [x] Response never exposes password or password hash.

Vaishnav personally reviewed the login tests and their TDD commit messages. Codex ran the automated tests and investigated the malformed-JSON disclosure.

Design requirements:

- Reuse credential validation where appropriate.
- Store JWT secret in environment configuration.
- Never hardcode or commit secrets.
- Document token expiration and configuration.

### Feature 3 — Authentication and authorization

Shared middleware.

- [x] Protected route rejects missing token with HTTP 401.
- [x] Reject malformed or invalid token.
- [x] Reject expired token.
- [x] Reject tampered token.
- [x] Valid token identifies the authenticated user.
- [x] USER cannot access admin-only routes.
- [x] ADMIN can access admin-only routes.
- [x] Admin provisioning is separate from public registration.
- [x] Document safe local admin provisioning.

Verification: the protected-route fixture checks access and role decisions, and the operator command creates an ADMIN in the isolated test database while refusing existing users and unsupported database targets. See [local administrator provisioning](LOCAL_ADMIN.md).

Reuse middleware across all protected endpoints.

Test middleware through an appropriate test route or the first real protected endpoint.

User verification after Feature 3: Vaishnav independently ran `npm test -- --runInBand`; 39 tests passed across 7 suites in 16.119 seconds. This records test execution, not a completed source-code review.

### Feature 4 — Create event

POST /api/events — ADMIN only.

- [x] Valid creation: 201, generated ID, all required fields persisted (including normalized unique code, decimal price and inventory).
- [x] Invalid input: parameterize representative missing field, negative price and fractional/negative seats; verify 400.
- [x] Duplicate normalized event code: 409.
- [x] Real route access: missing token 401 and USER 403; ADMIN success covered above.

Introduce Event model and migration: id, eventCode, name, venue, category, startsAt, ticketPrice, availableSeats. Database unique constraint on eventCode; decimal money; zero price and zero seats valid. Preserve contract validation.

Verification: Codex ran all 48 tests across 8 suites. Creation tests cover a decimal price with inventory and a free event with zero seats. Type checking and Prisma validation passed, with no pending migrations in `tickets_test`. Build and coverage remain scheduled for the event-management boundary.

### Feature 5 — List upcoming events

GET /api/events — authenticated.

- [ ] One fixture-based test checks upcoming only, chronological ordering, required fields and visibility of sold-out upcoming events.

Return empty array when no matches; apply authentication middleware.

### Feature 6 — Search events

GET /api/events/search — authenticated.

- [ ] Parameterized search tests cover name, venue, category, date range and price range using discriminating fixtures; verify case matching and inclusive bounds in these cases.
- [ ] Combined filters use AND, exclude past events and return ordered results.
- [ ] Representative invalid/reversed range returns 400.

Use database filtering. Preserve all query parameters, matching rules and empty-result behaviour in API_CONTRACT.md.

### Feature 7 — Update event

PUT /api/events/:id — ADMIN only.

- [ ] Successful update persists editable values while preserving ID and inventory; retaining own code is allowed.
- [ ] Duplicate code belonging to another event returns 409.
- [ ] Invalid update (including direct inventory overwrite) rejected; missing event returns 404 (may share parameterized group).

Reuse create validation and admin middleware. Follow full-update contract.

### Feature 8 — Delete event

DELETE /api/events/:id — ADMIN only.

- [ ] Delete an event without bookings: 204 and record removed; missing event returns 404.
- [ ] Once Booking exists, verify deletion with booking history returns 409 if the proposed contract restriction is approved.

The history restriction is a contract proposal, not explicit PDF wording. Obtain user approval before implementing that policy; preserve booking history and foreign-key integrity.

### Feature 9 — Add seats

POST /api/events/:id/add-seats — ADMIN only.

- [ ] Valid increment returns and persists updated inventory.
- [ ] Representative invalid quantities (zero, negative, fractional) return 400 without inventory mutation; missing event returns 404.

Use atomic database increments. Validate all contract inputs, including missing and nonnumeric values. Dedicated concurrent increment test deferred; do not use read-modify-write.

### Feature 10 — Book tickets

POST /api/events/:id/book — authenticated.

- [ ] Successful booking, including exactly remaining seats: verify inventory, persistent user/event association, quantity, decimal historical total, timestamp and CONFIRMED status.
- [ ] Invalid quantities (zero, negative, fractional) rejected without inventory or booking changes.
- [ ] Insufficient seats (including sold out) and past event rejected without mutation; missing event returns 404.
- [ ] Concurrent requests cannot oversell; assert final inventory and successful booking records.
- [ ] Simulated booking-write failure rolls back inventory change.

Introduce Booking model and migration: id, userId, eventId, tickets, totalPrice, bookedAt, status (CONFIRMED/CANCELLED). Use foreign keys, decimal money and appropriate constraints. Booking creation and inventory reduction must be atomic. Explain concurrency-safe update/locking strategy before implementation; an unprotected read then write is insufficient. Preserve historical total after price changes (verify in Feature 11). Validate missing/nonnumeric inputs too.

### Feature 11 — My bookings

GET /api/bookings/me — authenticated.

- [ ] One multi-user fixture test verifies ownership isolation, confirmed/cancelled records, event summary, quantity, historical total after price change, timestamp, status and newest-first ordering.

Return empty array for users without bookings. Never trust client-supplied user ID. If cancelled fixtures need direct database setup, use isolated test fixtures.

### Feature 12 — Cancel booking

POST /api/bookings/:id/cancel — authenticated owner only.

- [ ] Owner cancels before event starts: CANCELLED status, exact seat restoration and preserved history/total.
- [ ] Non-owner (including ADMIN), past event and already cancelled booking rejected without mutation; missing booking returns 404.
- [ ] Concurrent cancellation cannot restore seats twice; assert final status and inventory.

Status update and inventory restoration must be atomic. Explain duplicate-restoration prevention before implementation.

## 6. Cross-cutting requirements

- [ ] Reuse consistent errors, HTTP statuses and runtime validation for bodies, queries and IDs; no secrets or stack traces.
- [ ] Verify middleware is wired to every real protected route and admin route. Use a compact route access matrix or representative integration tests plus explicit route wiring review; do not repeat token parsing permutations.
- [ ] Database uniqueness, foreign keys, nonnegative inventory, decimal precision and timezone-aware timestamps.
- [ ] CORS for frontend; separate test/development databases, safe cleanup and connection lifecycle.

## 7. Final backend acceptance

- [ ] All 11 endpoints and every explicit PDF business rule implemented; contract matches implementation.
- [ ] Full regression and concurrency tests pass; typecheck, build, Prisma validation and fresh migration pass.
- [ ] Generate test coverage report; review important gaps without chasing a percentage.
- [ ] Environment and admin setup documented; no committed secrets; review architecture and unresolved test shutdown warnings.
- [ ] Record deferred tests honestly for README/interview discussion.

### Deferred additional test coverage (not missing functionality)

- Exhaustive invalid input permutations, empty-result cases and exact time/price boundary variants beyond representative tests.
- Repeated invalid JWT permutations on every endpoint; additional endpoint-level authorization combinations beyond shared middleware and route access checks.
- Dedicated concurrent add-seat test, additional transaction failure scenarios and larger concurrency stress tests.
- Query performance/index benchmarking and extensive coverage optimization.

If a deferred scenario exposes a real defect, fix it; this list is not permission to omit required functionality or ignore known security/data integrity problems.

## 8. Git and AI requirements

Preserve genuine RED-GREEN-REFACTOR history.

Never manufacture test failures, rewrite history to simulate TDD or artificially manipulate commit timestamps.

Use descriptive commits:

- test: describe expected behaviour
- feat: implement behaviour
- refactor: describe structural improvement
- fix: describe corrected defect
- chore: describe maintenance work

Every AI-assisted commit must include the required co-author trailer with exactly two empty lines before it.

For Codex:

Co-authored-by: OpenAI Codex <AI@users.noreply.github.com>

Use git commit --cleanup=verbatim to preserve the required spacing.

Never commit unrelated changes.

Preserve complete AI conversation histories in the prompts directory as required by the assessment.

Document actual AI usage and reflections in README.md.

Do not claim manual review or execution when those activities were performed only by AI.
