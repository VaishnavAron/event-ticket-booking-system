# Hosted demo deployment

The project owner independently verified that commit `baa5634` went live on Render through the GitHub Actions deploy hook and confirmed that Vercel and the live application were working. GitHub records successful backend, frontend and deploy-hook jobs for that commit. Neon migrations and demo provisioning are complete. The hosted demo uses fictional data and dedicated demo logins in one shared database. [Verified CI/CD run](https://github.com/VaishnavAron/event-ticket-booking-system/actions/runs/49109716170)

## 1. Neon database and accounts

1. In the Neon console, select the dedicated assessment project and the branch containing `tickets_demo`. Check the branch, database and role in the Connect dialog before copying anything.
2. This isolated assessment demo uses `neondb_owner` for migrations, demo provisioning and the Render runtime. Use the **direct** URL for migrations and provisioning and the **pooled** URL for Render. The pooled hostname contains `-pooler`. The backend uses Prisma 7 with `@prisma/adapter-pg`. Set `sslmode=verify-full` for certificate and hostname verification. [Neon connection setup](https://neon.com/docs/connect/connect-from-any-app) · [Prisma PostgreSQL connection URLs](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/postgresql)
3. In the Neon SQL editor for the intended branch and database, verify the identity before migrating.

```sql
SELECT current_database(), current_user, current_schema();
```

4. From `backend/` in a fresh PowerShell 7 session, set the process-level `DATABASE_URL` to the verified direct `neondb_owner` URL for `tickets_demo`, then run Prisma Migrate. This is the PowerShell environment-variable workflow used for the successful hosted migration.

```powershell
try {
    $env:DATABASE_URL = Read-Host "Direct Neon DATABASE_URL for tickets_demo" -MaskInput
    npm run db:migrate:deploy
    if ($LASTEXITCODE -ne 0) { throw "Prisma migrate deploy failed." }
} finally {
    Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
}
```

5. Create an ignored `backend/.env.hosted.demo` with the following keys. Use the approved direct `neondb_owner` endpoint. For this command, set the URL query to exactly `?sslmode=verify-full`. The hostname is the bare direct host from the Neon Connect dialog.

| Key | Value |
| --- | --- |
| `DEMO_DATABASE_HOST` | Exact direct Neon hostname |
| `DEMO_DATABASE_URL` | Verified direct operator URL for `tickets_demo` |
| `DEMO_USER_EMAIL` and `DEMO_USER_PASSWORD` | Dedicated public demo USER login pair |
| `DEMO_ADMIN_EMAIL` and `DEMO_ADMIN_PASSWORD` | Dedicated public demo ADMIN login pair with a distinct email |

After confirming the target and authorizing writes, run this command from `backend/` in a fresh shell. The command also has an npm alias `npm run demo:provision -- --apply` for a shell whose six demo variables are already set.

```powershell
node --env-file=.env.hosted.demo --import tsx scripts/provision-demo.ts --apply
```

The command checks the direct Neon hostname, TLS, connected database, role and schema before writing. On an empty target expect two new accounts and 14 new events. A compatible repeat creates zero accounts and inserts zero events when all fixtures remain present. It preserves existing rows, passwords, roles and seat counts. If it reports an incompatible account, stop and confirm the intended role and password. Reuse the matching original credentials or authorize a new unique demo login and publish that pair. If a fixture was deleted, a deliberate rerun recreates the missing event with dates based on that run. Recover any other lost data through a separately approved operator action on the dedicated database.

## 2. Render backend

| Setting | Value |
| --- | --- |
| Service and root | Node Web Service, `backend`, Node 24 |
| Build | `npm ci --include=dev && npm run db:generate && npm run build` |
| Start | `npm start`. Render supplies `PORT`. |
| Private variables | `DATABASE_URL` with the pooled `neondb_owner` URL and `sslmode=verify-full`, and a unique `JWT_SECRET` of 64 hex characters generated from 32 random bytes |
| Other variables | `NODE_ENV=production`, `CORS_ALLOWED_ORIGINS` with the exact HTTPS Vercel origin or comma-separated allowlist, `TRUST_PROXY_HOPS=0` initially |

Apply pending migrations manually with the direct operator URL before pushing a release that requires them. Keep the direct URL and demo provisioning variables out of the Render runtime. Render Free may cold-start. [Render pre-deploy commands](https://render.com/docs/deploys#pre-deploy-command) · [Render Free](https://render.com/docs/free)

### Configure the Render deploy hook

1. In the Render backend service settings, set **Auto-Deploy** to **Off** before the first workflow-triggered release. Keep the linked branch on `main` and the root directory on `backend`.
2. In Render, open **Settings → Deploy → Deploy Hook**. Copy the URL directly into **GitHub repository → Settings → Secrets and variables → Actions → New repository secret** named `RENDER_DEPLOY_HOOK_URL`. Keep the URL out of logs, source and conversations. [Render deploy hooks](https://render.com/docs/deploy-hooks)
3. On a push to `main`, the workflow waits for the backend and frontend jobs, then sends the exact verified SHA as the hook's `ref` query parameter. The job reports whether Render started or queued a deployment. For each release, verify the same SHA is **Live** on Render's **Deploys** page and then check `GET /api/health`.

Render forwards client information through its proxy chain. Only set `TRUST_PROXY_HOPS=1` after verifying every ingress path has one trusted hop and the edge replaces or safely appends the client address. If the topology differs, verify it before opening the demo and adjust the policy deliberately. With proxy trust off, requests behind a proxy may share an IP quota. Rate limits reset on restart and are independent per process, so use one service instance for this demo. [Render client IP guidance](https://render.com/articles/how-render-handles-ddos-attacks) · [Express proxy trust](https://expressjs.com/guide/behind-proxies/)

## 3. Vercel frontend and verification CI

Use a Vite project rooted at `frontend` with Node 24, install command `npm ci`, build command `npm run build`, and output `dist`. Set `VITE_API_BASE_URL` to the Render HTTPS origin without `/api`. Add the exact Vercel HTTPS origin to the backend CORS allowlist. The committed `frontend/vercel.json` supplies the SPA rewrite. [Vercel Vite setup](https://vercel.com/docs/frameworks/frontend/vite)

The verification workflow runs independent backend and frontend jobs. The backend job migrates a disposable PostgreSQL service with test-only credentials. The Render deploy job runs after both jobs succeed on pushes to `main` and reads the hook URL from the GitHub Actions secret. Pull requests and manual verification runs skip the deploy job. Vercel deploys independently. [GitHub Actions PostgreSQL services](https://docs.github.com/en/actions/tutorials/use-containerized-services/create-postgresql-service-containers)

## 4. Smoke checks for future releases

1. Confirm the Neon target and GitHub Actions result. Apply existing migrations or rerun provisioning when the release requires it.
2. Start Render with the pooled URL. Check an unauthenticated `GET /api/events` returns a JSON `401`. Verify the exact deployed origin on a CORS preflight and verify per-client limits behind Render before opening public access.
3. Deploy Vercel. Verify the two demo logins, role-aware navigation, all intended discovery filters, booking and cancellation, admin event management and an SPA deep link. Run write checks with disposable fictional fixtures.
4. Verify persisted state across a deliberate backend restart by comparing previously observed event IDs and bookings. Confirm both seeded roles can still sign in. Publish the verified frontend URL and only the public application login pairs in the README after this succeeds.

## 5. Backend liveness

`GET /api/health` is public and returns HTTP `200` with `{"status":"ok"}`. It confirms HTTP liveness for Render health checks or manual smoke checks. Use sign-in or event listing to check database connectivity. The hosted health endpoint returned HTTP 200 during the earlier consolidation.

<a id="6-pending-event-description-release"></a>

## 6. Event description migration and backfill

For future releases, use the Neon SQL editor to confirm the intended branch, `tickets_demo`, `neondb_owner` and schema `public` using the identity query in section 1. From `backend/` in PowerShell 7, run the following before deploying a build that requires a new migration. Enter the direct operator URL with `sslmode=verify-full` at the masked prompt.

```powershell
try {
    $env:DATABASE_URL = Read-Host "Direct Neon DATABASE_URL for tickets_demo" -MaskInput
    npm run db:migrate:deploy
    if ($LASTEXITCODE -ne 0) { throw "Prisma migrate deploy failed." }
    npm exec -- prisma migrate status
    if ($LASTEXITCODE -ne 0) { throw "Prisma migrate status failed." }
} finally {
    Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
}
```

Migration `20261213170034_add_event_description` adds a nullable text column without a default. Prisma migration status passed on local `tickets_dev` and hosted Neon `tickets_demo`, with all four migrations applied. For Neon, the direct hostname agreed across the ignored operator environment files, and certificate, database, role and schema checks passed before the migration.

| Database | Demo descriptions filled | Existing descriptions preserved | Event rows with all other fields preserved | Booking rows preserved | Repeat updates |
| --- | ---: | ---: | ---: | ---: | ---: |
| Local `tickets_dev` | 13 | 1 | 17 | 13 | 0 |
| Hosted `tickets_demo` | 14 | 0 | 14 | 3 | 0 |

The verified backfill compared event and booking snapshots before committing. All 14 known demo codes were present on both databases. Dates, prices, inventory and bookings matched the original snapshots. The project owner verified description rendering and the shared footer locally, then confirmed the live application after the CI/CD release of `baa5634`.

### Backfill SQL for future approved use

Run this statement only after approval, after migration and after verifying the intended database identity. It fills null descriptions for the listed codes and returns the codes it changed. A repeat changes zero rows while descriptions remain populated. Null also represents a deliberate clearing, so exclude any known deliberately cleared codes before a later run. Normal demo provisioning continues to skip existing event rows.

```sql
UPDATE public."Event" AS event
SET "description" = demo.description
FROM (VALUES
    ('DEMO-BLR-01', 'See what local makers built this month, from a hand-cranked radio to a tool that maps Bengaluru’s night buses.'),
    ('DEMO-MUM-01', 'A brass quartet and a percussion trio trade sets as the harbour lights come on.'),
    ('DEMO-PUN-01', 'A touring theatre troupe gets stranded in a hill town and stages a play to earn its way home.'),
    ('DEMO-DEL-01', 'Cheer on neighbourhood five-a-side teams as they play short matches for the community cup.'),
    ('DEMO-HYD-01', 'An electronic duo builds a live set from field recordings, analogue synths and a borrowed drum machine.'),
    ('DEMO-CHE-01', 'Two siblings build a paper lighthouse and find that its beam reaches somewhere unexpected.'),
    ('DEMO-KOL-01', 'Bring a memory of your street and turn it into a short audio story with a local radio producer.'),
    ('DEMO-AHM-01', 'Watch club runners race the baton along a riverside course, with junior heats before the finals.'),
    ('DEMO-MUM-02', 'Spend the afternoon on a rooftop listening to acoustic folk sets and new songs by Mumbai writers.'),
    ('DEMO-BLR-02', 'A clockmaker’s late-night visitor asks for one impossible repair in this small-cast mystery.'),
    ('DEMO-DEL-02', 'Compare ideas for safer crossings and shaded bus stops with planners and neighbourhood groups.'),
    ('DEMO-PUN-02', 'Club cyclists tackle the final hill circuit while spectators follow the race from marked viewing points.'),
    ('DEMO-CHE-02', 'Three Chennai bands share a stage for an evening of guitar, hand percussion and stripped-back vocals.'),
    ('DEMO-HYD-02', 'Watch short films from independent crews and stay for a conversation about making them on a small budget.')
) AS demo(event_code, description)
WHERE event."eventCode" = demo.event_code
  AND event."description" IS NULL
RETURNING event."eventCode";
```
