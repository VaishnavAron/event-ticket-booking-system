# EventManager

## Overview

EventManager is an event ticket booking application built for the Incubyte Software Craftsperson Apprenticeship assessment. Users discover upcoming events, reserve tickets and manage their bookings. Administrators manage events and seat inventory.

## Live Demo

- [Open EventManager](https://vaishnav-aron-event-manager.vercel.app)
- [Check the API](https://eventmanager-api-l6w5.onrender.com/api/health)

| Role | Email | Password |
| --- | --- | --- |
| **Demo USER** | `user@eventmanager.demo` | `DemoUser123!` |
| **Demo ADMIN** | `admin@eventmanager.demo` | `DemoAdmin123!` |

Both public demo roles were verified against the hosted API. The demo uses shared, mutable fictional data. Changes to events, inventory and bookings are visible to other reviewers.

## Features

- **User.** Register or sign in, browse and filter upcoming events, read event descriptions when provided, and book tickets. View personal booking history and cancel eligible bookings.
- **Administrator.** Create, edit or delete events and add seats. Add, edit or clear optional plain-text descriptions. Event deletion is blocked when booking history exists.
- **Shared layout.** A responsive footer provides navigation across the app, with an Admin console link for administrators.

## Screenshots

![Upcoming events homepage](docs/screenshots/01.png)

![Booking history](docs/screenshots/05.png)

![Admin dashboard](docs/screenshots/06.png)

[Search and filtering](docs/screenshots/02.png) · [Event details](docs/screenshots/03.png) · [Ticket quantity dialog](docs/screenshots/04.png) · [Event creation form](docs/screenshots/07.png) · [Mobile responsive view](docs/screenshots/08.png)

## Tech Stack

| Layer | Tools |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router, Tailwind CSS |
| Backend | Node.js 24, TypeScript, Express, Zod, JWT and bcrypt |
| Data | PostgreSQL 17 locally, Prisma and Docker Compose. Neon hosts the demo database. |
| Tests | Jest and Supertest with isolated PostgreSQL. Vitest, React Testing Library and MSW for the frontend. |

## Architecture & Design Decisions

```mermaid
flowchart TD
    frontend["React frontend · shared API client"]
    frontend -->|"REST / JSON"| middleware

    subgraph backend["Express modular monolith"]
        middleware["App middleware: Helmet, CORS, JSON parsing"]
        middleware --> auth["Auth · rate-limited login and registration"]
        middleware --> events["Events · JWT and admin checks by route"]
        middleware --> bookings["Bookings · JWT-protected routes"]
        auth --> prisma["Shared Prisma client"]
        events --> prisma
        bookings --> prisma
    end

    prisma --> database[("PostgreSQL")]
```

| Folder | Responsibility |
| --- | --- |
| `backend/src/` | Express modular monolith with auth, events and bookings modules. Routes apply middleware, controllers map HTTP input and output, schemas validate requests, and services own database operations and transactions. `app.ts` can be imported by tests independently of the server listener. |
| `backend/prisma/`, `backend/scripts/`, `backend/test/` | Persistence and migrations, operator commands and seed data, and integration tests. |
| `frontend/src/` | Feature pages own workflows. Shared layout, dialogs, API client and formatters keep HTTP handling and repeated interactions out of view components. |
| `docs/`, `.github/workflows/` | API contract, verification and deployment notes, and CI jobs. |

- **Transactions and concurrency.** Booking locks the event row, checks the database clock and available seats, then decrements inventory and writes the booking in one transaction. Cancellation locks the event before the booking, verifies ownership and eligibility, and restores seats only on a confirmed-to-cancelled transition. An unsuccessful write rolls back the transaction.
- **Capacity and prices.** Add Seats checks available seats plus confirmed tickets and the proposed increment under the same event lock. This leaves room to restore seats up to PostgreSQL’s integer limit. Booking prices are stored as exact decimals at purchase time. Restrictive foreign keys preserve booking history, and the database enforces unique event codes.
- **Authorization and session.** The backend validates signed, expiring tokens and enforces admin and ownership checks. The SPA uses `sessionStorage` to restore sessions on a same-tab reload. Logout and an unauthorized response for the current session clear storage.
- **Separation of responsibilities.** Zod handles request validation before service logic. Shared route middleware enforces access rules, and the frontend reuses its API client and dialog focus behaviour across features.

## Getting Started

Install Node.js 24, Docker with Compose and PowerShell 7. For a new local setup, create the two environment files from the examples at the repository root.

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

In `backend/.env`, set different development and test PostgreSQL passwords and match them in the corresponding URLs. Keep the database and role names `tickets_dev` and `tickets_test`. Generate a 64-character hexadecimal signing secret with the following command, then paste it into `JWT_SECRET` in `backend/.env`.

```powershell
node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))" | Set-Clipboard
```

Set `CORS_ALLOWED_ORIGINS=http://localhost:5173` for the default Vite origin. If the port changes, update the allowlist to the exact origin. Set `VITE_API_BASE_URL=http://localhost:3000` in `frontend/.env` for the default backend origin, without an `/api` suffix.

**Backend** from the repository root:

```powershell
docker compose --env-file backend/.env up -d --wait postgres-dev
Set-Location backend
npm ci
npm run db:generate
npm run db:migrate:deploy
npm run db:seed
npm run dev
```

Confirm `DATABASE_URL` points to local `tickets_dev` before migrating. The seed inserts missing fictional events and preserves existing event records on repeat. Register through the application for a normal account, or follow the [local admin guide](docs/LOCAL_ADMIN.md) to provision a separate administrator.

**Frontend** in another terminal from the repository root:

```powershell
Set-Location frontend
npm ci
npm run dev
```

Open the address printed by Vite. The setup commands were checked against the repository scripts and configuration. See the [test report](docs/TEST_REPORT.md) for the commands executed in consolidation.

## API Reference

| Access | Endpoints |
| --- | --- |
| Public | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/health` |
| Signed in | `GET /api/events`, `GET /api/events/search`, `POST /api/events/:id/book`, `GET /api/bookings/me` |
| Booking owner | `POST /api/bookings/:id/cancel` |
| Admin | `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`, `POST /api/events/:id/add-seats` |

See the [API contract](docs/API_CONTRACT.md) for request formats, authentication and error responses.

## Testing & TDD

The project owner independently passed **108 backend tests across 17 suites** and **66 frontend tests across 10 files**. Both typechecks and production builds passed, as did Prisma validation. The owner also manually verified event descriptions and the shared footer locally. See the separate agent coverage runs and reproduction commands in the [test report](docs/TEST_REPORT.md).

Behaviour changes followed focused RED–GREEN cycles. Already-passing cases were kept as regression coverage. Structural improvements received separate commits when useful.

| Example | RED | GREEN | REFACTOR |
| --- | --- | --- | --- |
| Inventory headroom | [Failing capacity case](https://github.com/VaishnavAron/event-ticket-booking-system/commit/3a49ccc4c9b12d5d42885cfea138ba3006b463a1) | [Reserve capacity](https://github.com/VaishnavAron/event-ticket-booking-system/commit/d5927e203089e25994d7de7af339eb787bdc356a) | [Share the event lock](https://github.com/VaishnavAron/event-ticket-booking-system/commit/570046957f8ec69bc0275a289fa77e56e5936054) |
| Dialog accessibility | [Failing focus and Escape case](https://github.com/VaishnavAron/event-ticket-booking-system/commit/6621ef7e0696abf7a772e9c5c2e37911e0410fbc) | [Implement dialog handling](https://github.com/VaishnavAron/event-ticket-booking-system/commit/fe869718f0cacbefe02441c44235e2849d601ddf) | [Reuse the dialog hook](https://github.com/VaishnavAron/event-ticket-booking-system/commit/26c6f8b996fe5eebba743a8a978ffce955d3696f) |

## CI/CD & Deployment

On a push to `main`, GitHub Actions verifies the backend and frontend before requesting a Render deployment of the exact commit. The [CI/CD run for `baa5634`](https://github.com/VaishnavAron/event-ticket-booking-system/actions/runs/49109716170) passed both checks and the deploy-hook job. I independently confirmed the commit went live on Render and that Vercel and the live application were working. Neon hosts the demo data, including the event description backfill. [Deployment runbook](docs/DEPLOYMENT.md)

## My AI Usage

### Personal AI Usage Reflection

#### Browser AI & Coding Agents:

- ChatGPT: Primary source for requirement analysis, architecture planning, API contract design, test scenario planning and implementation review.
- OpenAI Codex: Assisted in backend implementation, test-driven development, database integration, debugging and documentation.
- Google Antigravity: Complete frontend implementation, component development, UI & UX improvements and behavioural testing.

#### How I leverage AI:

- Practising TDD was a refreshing engineering experience for me because I discussed the requirements , had the exact idea to what to test and generating them before any implementation, which ultimately led to better feature implementation since I knew what the minimum code is required and later on refine it if needed.
- I did detailed discussion of real client needs and practical tradeoffs and then independently executed tests, reviewed implementation decisions and inspected Git commits.
- I decided on explicit agent instructions (through AGENTS.md, BACKEND_TASKS.md, FRONTEND_TASKS.md) to prevent out of scope and zero-context execution, fabricated test failures and unsafe Git operations by using appropriate guardrails.
- As I was doing frontend testing, I focused on user-visible behaviour rather than implementation details.
- For example, during manual frontend testing, I identified stale seat availability when navigating back to an event after booking. I also identified that the booking confirmation button remained enabled after an inventory conflict. I directed the coding agent to address these issues through regression tests and independently verified the fixes.
- Through backend development, I learnt that database transactions and concurrency control are essential for maintaining booking and inventory consistency.
- In a serious , decision heavy conversation, AI loses sight of the original objective, which requires constant effort to keep the original pace and objective with careful review and evaluation.
- I initially supervised individual RED–GREEN cycles to understand TDD before implementing feature-level execution with independent verification and feature design review, I kept on switching back and forth between the two approaches to understand the design choices , codebase .
- AI accelerated my productivity by implementing features and reduced repetitive work, allowing me to focus more on architecture, requirements and verification from a product & client point of view. However, AI sometimes misunderstands the requirements and introduced unnecessary complexity, which I had to manually verify and improvise.
- I also learnt that passing automated tests alone does not guarantee correct application behaviour, which reinforced the importance of manual testing and independent verification.
- I can conclude that effective AI-assisted development requires clear instructions, engineering judgment and independent verification along with Continuously steering towards the goal rather than simply accepting generated code.

Original session exports for the assessment are organized under [`prompts/`](prompts/).

## Known Limitations

- Render Free can cold-start after inactivity. The first API request may take longer. [Render Free web service limits](https://render.com/docs/free#spinning-down-on-idle)
- The admin dashboard uses the upcoming-events endpoint, so it omits past events. Auth rate limits are local to one backend process.
- The token in `sessionStorage` is available to same-origin JavaScript. Server-side authorization and token validation remain authoritative.
