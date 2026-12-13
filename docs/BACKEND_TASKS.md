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

## 4. Strict TDD workflow — deadline-focused

Work on one authorized feature at a time. Each unchecked scenario below is one proposed test case, not a batch. Introduce exactly one new test at a time (no parameterized batches). Multiple assertions may verify one coherent outcome.

- RED: run the new test, verify exactly one intended failure, and commit the failing test. If it already passes, retain it as regression coverage without manufacturing a failure.
- GREEN: implement the minimum clean change, run the affected test suites, and commit the passing state.
- REFACTOR: consider after every GREEN. Refactor when beneficial, rerun the affected suites, and commit separately.
- Run full regression at each feature boundary and whenever a change affects shared middleware, authentication, database infrastructure, or multiple modules. Resolve regression failures before proceeding.
- Keep command output and reports concise. Record test outcomes, commit hashes, decisions and blockers. Verify commit messages and trailers locally.
- Typecheck at feature boundaries; build and coverage at event-management and final milestones. Update checklist in a separate documentation commit and stop for user review.
- Preserve every existing test and all mandatory functionality. Deferred scenarios are additional coverage, not permission to omit requirements. Align AGENTS.md with this workflow before continuing.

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

### Feature 4 — Create event (completed)

POST /api/events — ADMIN only.

- [x] Valid creation and persistence, including normalized code, decimal price and inventory.
- [x] Invalid input validation.
- [x] Duplicate normalized code returns 409.
- [x] Real route access: missing token 401, USER 403.

Codex reported 48 passing tests across 8 suites, type checking and Prisma validation passed, and no pending test migrations. Four RED/GREEN groups were used (9200f3f/96e6259, f51a2c9/837cd30, 56609ae/50aece1, 997d4d2/c41d14a), followed by refactor 538ab45 and docs 4881bec. Vaishnav independently confirmed that all 48 tests passed after Feature 4.

### Feature 5 — List upcoming events (3 tests)

GET /api/events — authenticated.

- [x] Return upcoming events with required fields, including sold-out events.
- [x] Exclude past events.
- [x] Order by start time.

Return empty array when no matches; reuse authentication.

Verification: three single-test RED/GREEN cycles completed. Codex ran 51 passing tests across 9 suites and type checking at the feature boundary.

### Feature 6 — Search events (6 tests)

GET /api/events/search — authenticated.

- [x] Name substring filter, case insensitive.
- [x] Venue substring filter, case insensitive.
- [x] Category exact filter, case insensitive.
- [x] Date range with inclusive bounds.
- [x] Price range with inclusive bounds.
- [x] Combined filters use AND, exclude past events and return ordered results.

Use database filtering; validate invalid and reversed ranges, return empty array for no matches. Preserve all contract parameters.

Verification: five single-test RED/GREEN cycles and one already-passing combined-filter regression case. The feature-boundary run passed all 57 tests across 10 suites, and type checking passed.

Vaishnav independently ran tests after Feature 6 and reported no conflicts with existing tests.

### Feature 7 — Update event (4 tests)

PUT /api/events/:id — ADMIN only.

- [x] Update editable fields, preserve ID and inventory, retain own code.
- [x] Reject another event's code with 409.
- [x] Reject direct inventory overwrite.
- [x] Missing event returns 404.

Reuse create validation and admin middleware; preserve full-update contract.

Verification: three single-test RED/GREEN cycles and one already-passing regression test for rejecting direct seat changes. The feature-boundary run passed 61 tests across 11 suites, and type checking passed.

User verification after Feature 7: Vaishnav independently ran the full regression suite. All 61 tests across 11 suites passed in 13.235 seconds.

### Feature 8 — Delete event (3 tests)

DELETE /api/events/:id — ADMIN only.

- [x] Delete event without bookings: 204 and record removed.
- [x] Missing event returns 404.
- [x] Verify a real booking blocks deletion with 409 and preserves both records.

Vaishnav approved the booking-history restriction. The Booking model uses `onDelete: Restrict` on `Booking_eventId_fkey`. During Feature 10, a real PostgreSQL integration test verified that a cancelled booking blocks event deletion with `409 EVENT_HAS_BOOKINGS` and preserves both records.

Verification: three single-test RED/GREEN cycles, including the simulated persistence failure. The feature-boundary run passed 64 tests across 12 suites, and type checking passed.

User verification after Feature 8: Vaishnav independently ran the full regression suite. All 64 tests across 12 suites passed in 20.025 seconds.

### Feature 9 — Add seats (3 tests)

POST /api/events/:id/add-seats — ADMIN only.

- [x] Valid increment returns and persists updated inventory.
- [x] Reject negative quantity without mutation.
- [x] Missing event returns 404.

Validate all positive integer requirements, including zero, fractional, missing and nonnumeric values. Use atomic database increments.

Verification: two single-test RED/GREEN cycles and one already-passing negative-quantity regression case. The full event-management run passed 67 tests across 13 suites. Type checking and build passed, and the coverage run measured 89.65% line coverage.

User verification after Feature 9: Vaishnav independently ran the full regression suite. All 67 tests across 13 suites passed in 15.156 seconds.

### Feature 10 — Book tickets (6 tests)

POST /api/events/:id/book — authenticated.

- [x] Successful booking of exactly remaining seats: verify inventory, persistent user/event association, quantity, decimal historical total, timestamp and CONFIRMED status.
- [x] Reject zero quantity without mutation.
- [x] Reject insufficient seats without mutation.
- [x] Reject past event without mutation.
- [x] Concurrent requests cannot oversell; assert final inventory and booking records.
- [x] Booking-write failure rolls back inventory change.

Introduce Booking model and migration: id, userId, eventId, tickets, totalPrice, bookedAt, status (CONFIRMED/CANCELLED). Use foreign keys, decimal money and appropriate constraints. Validate positive integer quantities (including negative, fractional, missing and nonnumeric), sold-out and missing event (404). Booking creation and inventory reduction must be atomic. Explain concurrency-safe update/locking strategy before implementation; unprotected read then write is insufficient. Preserve historical total after price changes.

Verification: four single-test RED/GREEN cycles plus passing concurrency and rollback regression cases. The PostgreSQL transaction locks the event, conditionally decrements seats, and inserts the booking with the exact purchase price and total. The deferred real-booking deletion case also passed. The feature-boundary run passed 74 tests across 14 suites, type checking and Prisma validation.

User verification after Feature 10: Vaishnav independently ran the full regression suite. All 74 tests across 14 suites passed in 22.8 seconds.

### Feature 11 — My bookings (3 tests)

GET /api/bookings/me — authenticated.

- [x] Return own confirmed/cancelled bookings with event summary, quantity, historical total after price change, timestamp and status.
- [x] Exclude other users' bookings.
- [x] Order newest first.

Return empty array for users without bookings; never trust client-supplied user ID.

Verification: two single-test RED/GREEN cycles and one already-passing ownership regression. The final regression passed 77 tests across 14 suites, and type checking passed.

User verification after Feature 11: Vaishnav independently ran full backend regression. All 77 tests across 14 suites passed in 17.012 seconds.

### Feature 12 — Cancel booking (5 tests)

POST /api/bookings/:id/cancel — authenticated owner only.

- [x] Owner cancels before start: CANCELLED, exact seat restoration, preserved history/total.
- [x] Non-owner rejected without mutation (including ADMIN by same ownership rule).
- [x] Past event rejected without mutation.
- [x] Already cancelled booking rejected without mutation.
- [x] Concurrent cancellation cannot restore seats twice.

Missing booking returns 404. The transaction locks the event before the booking, checks the start time using the database clock, and restores inventory only after a guarded CONFIRMED-to-CANCELLED transition. A write failure rolls back the transition and seat restoration together.

User verification of the repeated-cancellation RED (`e795972f`): expected 409, received 500. Vaishnav independently ran the full backend suite in 17.629 seconds with 80 passed and 1 failed across 14 suites.

Feature verification: all five scenarios passed. The concurrent case passed as written against PostgreSQL, returning 200 and 409 while retaining the booking history and restoring three seats only once. Codex ran 82 passing tests across 14 suites, type checking, and Prisma schema validation at the boundary.

User verification after Feature 12: Vaishnav independently ran full backend regression. All 82 tests across 14 suites passed in 14.097 seconds.

### B13 — Correctness

- [x] Reserve integer capacity for confirmed tickets when adding seats. The PostgreSQL test verifies rejection without inventory changes and successful cancellation afterward.
- [x] Reject NUL characters and oversized normalized event codes before PostgreSQL persistence.
- [x] Return structured, safe API errors. Three separate cases cover unmatched routes, request parser limits and redaction of unexpected credential field names because each has a different error path.
- [x] Verify cancellation rollback against PostgreSQL. A direct legacy-style fixture forces seat restoration to fail. The case passed as written and confirms that booking status, historical prices and inventory remain intact.

Boundary verification by Codex passed 88 tests across 14 suites in 20.82 seconds and type checking passed.

### B14 — Essential readiness

- [x] Reject invalid JWT configuration before listening without printing the key. The documented format is 64 hexadecimal characters generated from 32 random bytes.
- [x] Drain HTTP before disconnecting Prisma. The startup integration test opens a PostgreSQL connection before signalling shutdown. Registration fixtures reuse and disconnect the application client.
- [x] Allow only configured frontend origins. Set `CORS_ALLOWED_ORIGINS` in the backend environment with comma-separated origins and no trailing slash. HTTP is limited to loopback. Deployed origins use HTTPS. The test verifies local preflight, HTTPS origin handling, absence of CORS allow headers for an unlisted origin and preserved API authentication.

Boundary verification by Codex passed 91 tests across 15 suites in 22.066 seconds. A separate coverage run with open-handle detection passed all 91 in 27.846 seconds and reported no open handles. Coverage was 90.13% statements, 79.32% branches, 98.27% functions and 90.02% lines. Type checking, Prisma schema validation and the production build passed.

Independent B13/B14 verification: Vaishnav ran all 91 tests across 15 suites in 19.173 seconds. Vaishnav also verified that type checking and the build passed.

### Local development migration and seed verification

- Codex verified the connected database and role were both `tickets_dev` before running `prisma migrate deploy`. All three existing migrations applied successfully.
- The first `npm run db:seed` inserted 14 events. The second inserted zero and skipped all 14. Persisted event dates, prices, inventory, and booking snapshots matched between runs. The pre-commit rerun also inserted zero and skipped all 14.
- The fixture set covered four categories and eight cities, with free, sold-out and limited-seat events. Both list and search returned the 12 upcoming fixtures. Both past-event booking attempts returned `409 EVENT_STARTED` without mutation. Type checking passed.

### Search price validation follow-up

The strict two-decimal price contract is unchanged. Search now compares bounds only when both supplied values parsed as decimals. Codex verified the invalid minimum RED (expected 400, received 500), then the fix passed 21 affected tests. The separate case for an invalid maximum passed as written with the shared guard. Both requests returned field-level `400 VALIDATION_ERROR` on the running local backend, and a valid combined range returned `200`.

Full backend regression passed 93 tests across 15 suites in 21.743 seconds. Type checking and build passed. Frontend price serialization remains a separate frontend task.

### B15 — Final backend acceptance

The matrix combines route and transaction inspection, the isolated PostgreSQL regression suite, and Antigravity's reported F7 verification of all 11 routes against the real local backend. Hosted verification is pending.

| Endpoint | Accepted behavior and regression evidence |
| --- | --- |
| `POST /api/auth/register` | Public registration normalizes unique emails, rejects role injection and returns only public user fields. `registration.test.ts`, `security.test.ts`. |
| `POST /api/auth/login` | Both roles authenticate with bcrypt and receive an expiring HS256 token. Invalid credentials and throttling use sanitized errors. `login.test.ts`, `authentication.test.ts`, `security.test.ts`. |
| `POST /api/events` | Admin-only creation, validated fields, normalized unique event code and exact pricing. `events.test.ts`. |
| `GET /api/events` | Authenticated, strictly upcoming, sold-out events included, ascending start time. `events-list.test.ts`. |
| `GET /api/events/search` | Authenticated, all seven filters, inclusive exact decimal/date bounds, AND semantics, structured errors. `event-search.test.ts`. |
| `PUT /api/events/:id` | Admin-only full update preserves identity and seats, rejects duplicate codes. `event-update.test.ts`. |
| `DELETE /api/events/:id` | Admin-only deletion, empty 204 on success, restrictive foreign key protects booking history. `event-delete.test.ts`, `bookings.test.ts`. |
| `POST /api/events/:id/book` | Validates quantity and eligibility, snapshots purchase prices, and serializes inventory updates. Oversell prevention and rollback exercised against PostgreSQL. `bookings.test.ts`. |
| `POST /api/events/:id/add-seats` | Admin-only atomic addition preserves room for confirmed-ticket restoration. `event-seats.test.ts`, `bookings.test.ts`. |
| `GET /api/bookings/me` | Caller-only history, most recent first, current event summary and historical total. `bookings.test.ts`. |
| `POST /api/bookings/:id/cancel` | Owner-only before start. Restores inventory exactly once and preserves history. Repeated and concurrent attempts and write rollback verified. `bookings.test.ts`. |

The migrations retain database uniqueness, restrictive booking foreign keys, inventory and total checks, exact decimal columns, and timezone-aware timestamps. Booking and cancellation lock the event before changing inventory. Body size and parser errors use the sanitized envelope, and CORS is an exact allowlist. B15 adds Helmet, separate per-IP auth limits, opt-in single-hop proxy trust, verified TLS configuration for remote production PostgreSQL, and guarded demo provisioning without modifying B1–B14 behavior.

**B15 verification by Codex.** Full regression passed 100 tests across 17 suites in 28.491 s. The fresh PostgreSQL 17 run applied all three migrations, reported no schema diff and passed the same 100 tests with open-handle detection in 33.072 s. Coverage was 89.38% statements, 76.57% branches, 98.30% functions and 89.27% lines. No open handles were reported. Type checking, Prisma validation and build passed. On the fresh instance, the provisioning logic created two accounts and 14 events, then created zero accounts or events on repeat. The compiled service twice verified both logins, HSTS, the same 12 upcoming event IDs, and HTTP shutdown followed by Prisma disconnect.

Runtime dependency audits reported zero vulnerabilities for both packages. The targeted secret review found no sensitive filenames or secret patterns in 266 reachable revisions at scan time. B15 commit trailers were verified individually. Remaining coverage gaps include the real hosted TLS/proxy path, throttling across multiple instances, uncommon parser branches and operator recovery. Indexing, pagination and advanced concurrency scenarios remain deferred. See [deployment prerequisites](DEPLOYMENT.md).

### B17 — Minimal health endpoint and deployment documentation

- [x] Add public `GET /api/health` with the fixed JSON response `{"status":"ok"}`. It checks HTTP liveness and performs no database query.
- [x] Document the successful PowerShell `DATABASE_URL` migration workflow and the use of `neondb_owner` for the isolated assessment demo.

RED (`b83db07`): the focused Supertest case expected HTTP 200 and received 404. One test failed and two were skipped. GREEN (`00092c3`): 101 tests passed across 17 suites in 30.987 seconds. Backend type checking and the production build passed.

The project owner confirmed the existing Render and Vercel deployments, Neon integration and demo provisioning, passing GitHub Actions, and live frontend-to-backend connectivity. The B17 endpoint was verified locally and awaits deployment.

### Optional event descriptions

- [x] Add a nullable text column with additive migration `20261213170034_add_event_description`. Applied to local Docker `tickets_test` and `tickets_dev`.
- [x] Accept and return descriptions on full event resources. Verified creation, replacement, omission on older update payloads, blank and explicit null clearing, the 2,000-code-point boundary and rejection of tag-like markup.
- [x] Describe all 14 fictional demo events. Verified provisioning and preservation of existing event data on rerun against isolated PostgreSQL.
- [x] Document the [frontend API contract](API_CONTRACT.md#event-resource-and-write-fields) and [hosted migration and optional backfill](DEPLOYMENT.md#6-pending-event-description-release). Neon migration, backfill and deployment are pending authorization.

**Local verification by Codex.** The coverage run passed 108 tests across 17 suites in 40.606 s. Coverage was 89.51% statements, 76.78% branches, 98.41% functions and 89.40% lines. No open handles were reported. Type checking, Prisma validation and the production build passed in sequence after coverage.

## 6. Cross-cutting requirements

- [x] Verify consistent error envelopes, body/query/ID validation and sanitized failures for the reviewed paths.
- [x] Verify protected and admin route wiring against the acceptance matrix and representative integration tests.
- [x] Verify database uniqueness, foreign keys, nonnegative inventory, decimal precision and timezone-aware timestamps.
- [x] Environment-based frontend CORS, isolated test/development databases, safe cleanup and graceful connection shutdown. Verify the actual deployed origin as part of deployment.

## 7. Final backend acceptance

- [x] All 11 endpoints and mandatory backend business rules accepted locally.
- [x] Full regression and concurrency tests pass, including typecheck, build, Prisma validation and a fresh migration.
- [x] Generate test coverage report and review important gaps without chasing a percentage. The dedicated 415 branch and some defensive route and database error paths remain outside the reduced test scope.
- [x] Environment and admin setup documented, targeted secret review completed and shutdown checked.
- [x] Record deferred checks for README/interview discussion.
- [x] Record the project owner's confirmation of Neon integration, deployment and live frontend-to-backend connectivity.
- [ ] Publish hosted reviewer access.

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
