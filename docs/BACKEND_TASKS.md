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

## 4. TDD execution workflow

Work on one authorized feature at a time.

For each unchecked behaviour:

### RED

- Write the smallest meaningful test for the behaviour.
- Use parameterized cases for closely related invalid inputs when appropriate.
- Run the relevant test.
- Confirm failure is caused by missing functionality, not broken infrastructure or compilation.
- Report the expected and actual results.
- Create a descriptive test commit if authorized.

### GREEN

- Implement the minimum clean functionality needed.
- Do not weaken assertions or modify tests merely to make them pass.
- Run the regression suite.
- Confirm all tests pass.
- Create a descriptive implementation commit if authorized.

### REFACTOR

- Consider naming, duplication, readability, coupling and responsibility boundaries.
- Refactor only when there is a concrete improvement.
- Preserve observable behaviour.
- Run the regression suite again.
- Commit meaningful refactoring separately if authorized.

If a newly introduced test already passes, report it honestly as additional regression coverage. Do not manufacture a failure.

After completing a feature, report:

- Behaviours implemented.
- Files created or modified.
- Test results.
- Commit hashes.
- Important technical decisions.
- Refactoring performed or deferred.
- Remaining concerns.

Stop at the feature boundary for user review.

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

### Feature 4 — Create event

POST /api/events

Admin only.

- [ ] Admin creates an event and receives HTTP 201.
- [ ] Event is persisted with all required fields.
- [ ] Generate a unique event ID.
- [ ] Reject missing or invalid event fields.
- [ ] Reject negative ticket prices.
- [ ] Reject negative or fractional seat counts.
- [ ] Accept zero price and zero initial seats.
- [ ] Normalize event codes.
- [ ] Reject duplicate event codes with HTTP 409.
- [ ] Reject unauthenticated requests.
- [ ] Reject non-admin requests.

Database:

Introduce the Event model and migration when needed.

Required fields:

- id
- eventCode
- name
- venue
- category
- startsAt
- ticketPrice
- availableSeats

Use a database unique constraint for eventCode.

Use an appropriate decimal database type for monetary values. Do not rely on floating-point arithmetic for booking totals.

### Feature 5 — List upcoming events

GET /api/events

Authenticated.

- [ ] Return upcoming events.
- [ ] Exclude events that have started or passed.
- [ ] Order events by start time.
- [ ] Return an empty array when no events match.
- [ ] Include required event fields.
- [ ] Reject unauthenticated requests.

Sold-out upcoming events remain visible.

### Feature 6 — Search and filter events

GET /api/events/search

Authenticated.

- [ ] Search by event name.
- [ ] Search by venue.
- [ ] Filter by category.
- [ ] Filter by minimum start date.
- [ ] Filter by maximum start date.
- [ ] Filter by minimum ticket price.
- [ ] Filter by maximum ticket price.
- [ ] Combine supplied filters using AND.
- [ ] Name and venue support case-insensitive substring matching.
- [ ] Category supports case-insensitive exact matching.
- [ ] Date and price bounds are inclusive.
- [ ] Exclude past events.
- [ ] Order results by start time.
- [ ] Reject invalid date and price filters.
- [ ] Reject reversed date or price ranges.
- [ ] Return an empty array for no matches.
- [ ] Reject unauthenticated requests.

Use database-level filtering rather than loading every event into application memory.

### Feature 7 — Update event

PUT /api/events/:id

Admin only.

- [ ] Admin successfully updates editable event details.
- [ ] Persist updated values.
- [ ] Preserve event ID.
- [ ] Preserve seat inventory.
- [ ] Allow retaining the event's existing code.
- [ ] Reject a code belonging to another event.
- [ ] Reject invalid update data.
- [ ] Reject attempts to directly overwrite inventory.
- [ ] Return HTTP 404 for nonexistent event.
- [ ] Reject unauthenticated requests.
- [ ] Reject non-admin requests.

Follow the existing API contract for full update semantics.

### Feature 8 — Delete event

DELETE /api/events/:id

Admin only.

- [ ] Successfully delete an event without booking history.
- [ ] Return HTTP 204 without a response body.
- [ ] Confirm event is removed from the database.
- [ ] Return HTTP 404 for nonexistent event.
- [ ] Reject unauthenticated requests.
- [ ] Reject non-admin requests.
- [ ] Reject deletion of events with booking history using HTTP 409.

The booking-history restriction is an existing API contract proposal, not an explicit assessment requirement. Confirm this decision with the user.

The booking-history test may be deferred until the Booking model exists, but must be completed before final backend acceptance.

### Feature 9 — Add seats

POST /api/events/:id/add-seats

Admin only.

- [ ] Increase available seats by the requested amount.
- [ ] Return updated event.
- [ ] Persist updated inventory.
- [ ] Reject zero, negative and fractional quantities.
- [ ] Reject missing or nonnumeric quantities.
- [ ] Return HTTP 404 for nonexistent event.
- [ ] Reject unauthenticated requests.
- [ ] Reject non-admin requests.
- [ ] Invalid requests do not change inventory.
- [ ] Concurrent inventory additions do not lose updates.

Use atomic database increments.

### Feature 10 — Book tickets

POST /api/events/:id/book

Authenticated.

- [ ] Successfully book a valid quantity of tickets.
- [ ] Reduce available seats by the booked quantity.
- [ ] Create a persistent booking record.
- [ ] Associate booking with the authenticated user.
- [ ] Associate booking with the requested event.
- [ ] Calculate total using the ticket price at booking time.
- [ ] Store booking timestamp.
- [ ] Assign CONFIRMED status.
- [ ] Allow booking exactly the remaining number of seats.
- [ ] Reject zero, negative and fractional quantities.
- [ ] Reject missing or nonnumeric quantities.
- [ ] Reject quantities exceeding available seats.
- [ ] Reject sold-out events.
- [ ] Reject events that have already started.
- [ ] Return HTTP 404 for nonexistent event.
- [ ] Reject unauthenticated requests.
- [ ] Invalid requests do not change inventory or create bookings.
- [ ] Concurrent bookings cannot oversell an event.
- [ ] A failed booking transaction does not leave partial inventory changes.
- [ ] Subsequent event price updates do not change historical booking totals.

Database:

Introduce Booking model and migration when needed.

Required fields:

- id
- userId
- eventId
- tickets
- totalPrice
- bookedAt
- status

Use foreign keys and appropriate database constraints.

Booking status:

- CONFIRMED
- CANCELLED

Critical implementation requirement:

Seat reduction and booking creation must occur atomically in one database transaction.

Use a concurrency-safe inventory update or appropriate row locking. A transaction containing an unprotected read followed by a write is not sufficient to prevent overselling.

Explain the chosen concurrency strategy before implementing it.

### Feature 11 — My bookings

GET /api/bookings/me

Authenticated.

- [ ] Return bookings belonging to the authenticated user.
- [ ] Do not expose another user's bookings.
- [ ] Include confirmed and cancelled bookings.
- [ ] Include event summary.
- [ ] Include ticket quantity, historical total, timestamp and status.
- [ ] Order bookings newest first.
- [ ] Return an empty array when no bookings exist.
- [ ] Reject unauthenticated requests.

Never trust a client-supplied user ID to determine booking ownership.

### Feature 12 — Cancel booking

POST /api/bookings/:id/cancel

Authenticated booking owner only.

- [ ] Owner successfully cancels a confirmed booking before event starts.
- [ ] Change booking status to CANCELLED.
- [ ] Restore exactly the booked number of seats.
- [ ] Preserve booking history and total price.
- [ ] Reject cancellation by another user.
- [ ] Reject cancellation by a non-owner admin.
- [ ] Reject cancellation after the event starts.
- [ ] Reject an already cancelled booking.
- [ ] Return HTTP 404 for nonexistent booking.
- [ ] Reject unauthenticated requests.
- [ ] Failed cancellation does not change booking or inventory.
- [ ] Concurrent cancellation requests cannot restore seats twice.

Cancellation status update and inventory restoration must occur atomically.

Explain how the implementation prevents duplicate seat restoration.

## 6. Cross-cutting requirements

- [ ] Consistent API error responses.
- [ ] Correct HTTP status codes.
- [ ] Validate request bodies, query parameters and resource identifiers.
- [ ] Never expose stack traces or secrets to clients.
- [ ] Enforce authorization on every protected endpoint.
- [ ] Use database uniqueness and foreign-key constraints.
- [ ] Prevent negative inventory.
- [ ] Preserve monetary precision.
- [ ] Use consistent timezone-aware timestamps.
- [ ] Configure CORS for frontend integration.
- [ ] Keep development and test databases separate.
- [ ] Clean up test records safely.
- [ ] Close database connections after tests.
- [ ] Avoid flaky tests and arbitrary sleeps.
- [ ] Review meaningful indexes for actual query patterns.

## 7. Final backend acceptance

- [ ] All 11 required endpoints implemented.
- [ ] All mandatory business rules covered.
- [ ] Full regression suite passes.
- [ ] Concurrency tests pass.
- [ ] TypeScript typecheck passes.
- [ ] Production build passes.
- [ ] Prisma schema validates.
- [ ] Migrations work on a fresh database.
- [ ] Test coverage report generated.
- [ ] Important uncovered branches reviewed.
- [ ] No unexplained Jest shutdown warnings.
- [ ] API contract matches implementation.
- [ ] Environment variables documented.
- [ ] Admin setup documented.
- [ ] No credentials or secrets committed.
- [ ] Final code quality and architecture review completed.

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
