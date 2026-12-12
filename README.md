# EventManager

EventManager is an event ticket booking system with a React, TypeScript, Vite and Tailwind frontend, an Express and TypeScript backend, and PostgreSQL through Prisma. The backend is a modular monolith. Its booking and cancellation transactions preserve seat counts and historical prices under concurrent requests.

## Local setup

Use Node 24 and Docker Compose. Copy `backend/.env.example` to `backend/.env`, enter distinct local database passwords, and set `JWT_SECRET` to a generated 64-character hexadecimal value. Keep environment files private. From the repository root, start the development database.

```powershell
docker compose --env-file backend/.env up -d --wait postgres-dev
Set-Location backend
npm ci
npm run db:generate
npm run db:migrate:deploy
npm run db:seed
npm run dev
```

In a second terminal at the repository root, copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_BASE_URL` to the backend origin if it differs from `http://localhost:3000`. Keep the exact frontend origin in `CORS_ALLOWED_ORIGINS`.

```powershell
Set-Location frontend
npm ci
npm run dev
```

Create a normal account through registration. To create a separate local administrator, follow the [local admin guide](docs/LOCAL_ADMIN.md). Discover fictional events through the homepage or search. Run the isolated backend suite with the test database configured in `backend/.env`.

```powershell
docker compose --env-file backend/.env up -d --wait postgres-test
Set-Location backend
npm run db:migrate:test
npm run test:coverage -- --runInBand --detectOpenHandles
```

The [API contract](docs/API_CONTRACT.md) documents all 11 routes. The [backend test report](docs/BACKEND_TASKS.md#b15--final-backend-acceptance) and [frontend verification report](docs/FRONTEND_TASKS.md#f7--integration-and-acceptance) record the local results.

## Hosted demo

The [deployment runbook](docs/DEPLOYMENT.md) covers Neon, Render, Vercel and verification CI. The live URL and demo USER and ADMIN login pairs are pending hosted verification. The hosted demo will use fictional data shared by all reviewers. Changes made by one reviewer, including edits, bookings and cancellations, will affect the shared state.

## My AI Usage

OpenAI Codex supported backend engineering, TDD regression verification and deployment preparation. Google Antigravity supported the frontend implementation and verified its integration against the real local backend. The workflow used focused failing tests, targeted fixes and independent verification checkpoints so test output could distinguish observed behavior from planned work.

The author's individual reflection, final screenshots and original AI conversation exports or approved share links are pending inclusion in the submission.
