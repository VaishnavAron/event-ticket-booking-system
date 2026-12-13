# Hosted demo deployment

The project owner confirmed that Render and Vercel are deployed, Neon migrations and demo provisioning succeeded, GitHub Actions passed, and the live frontend reaches the backend. The hosted demo is public and shares one mutable database. Use fictional data and dedicated demo login passwords. Keep database URLs, role credentials and the JWT signing secret private.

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

Keep automatic deployment disabled. Run migrations manually with the direct operator URL before the service starts. Render's separate pre-deploy command requires an eligible paid service, so this workflow works without it. Keep the direct URL and demo provisioning variables out of the Render runtime. Render Free may cold-start. Confirm current plan eligibility and quotas. [Render web services](https://render.com/docs/web-services) · [Render pre-deploy commands](https://render.com/docs/deploys) · [Render Free](https://render.com/docs/free)

Render forwards client information through its proxy chain. Only set `TRUST_PROXY_HOPS=1` after verifying every ingress path has one trusted hop and the edge replaces or safely appends the client address. If the topology differs, verify it before opening the demo and adjust the policy deliberately. With proxy trust off, requests behind a proxy may share an IP quota. Rate limits reset on restart and are independent per process, so use one service instance for this demo. [Render client IP guidance](https://render.com/articles/how-render-handles-ddos-attacks) · [Express proxy trust](https://expressjs.com/guide/behind-proxies/)

## 3. Vercel frontend and verification CI

Use a Vite project rooted at `frontend` with Node 24, install command `npm ci`, build command `npm run build`, and output `dist`. Set `VITE_API_BASE_URL` to the Render HTTPS origin without `/api`. Add the exact Vercel HTTPS origin to the backend CORS allowlist. The committed `frontend/vercel.json` supplies the SPA rewrite. [Vercel Vite setup](https://vercel.com/docs/frameworks/frontend/vite)

The verification workflow runs independent backend and frontend jobs. The backend job migrates a disposable PostgreSQL service with local test-only credentials. The workflow contains no deployment jobs or cloud secrets. Run it on GitHub after repository authorization and before releasing. [GitHub Actions PostgreSQL services](https://docs.github.com/en/actions/tutorials/use-containerized-services/create-postgresql-service-containers)

## 4. Smoke checks for future releases

1. Confirm the Neon target and GitHub Actions result. Apply existing migrations or rerun provisioning when the release requires it.
2. Start Render with the pooled URL. Check an unauthenticated `GET /api/events` returns a JSON `401`. Verify the exact deployed origin on a CORS preflight and verify per-client limits behind Render before opening public access.
3. Deploy Vercel. Verify the two demo logins, role-aware navigation, all intended discovery filters, booking and cancellation, admin event management and an SPA deep link. Run write checks with disposable fictional fixtures.
4. Verify persisted state across a deliberate backend restart by comparing previously observed event IDs and bookings. Confirm both seeded roles can still sign in. Publish the verified frontend URL and only the public application login pairs in the README after this succeeds.

## 5. Backend liveness

After B17 is deployed, `GET /api/health` can be used for a Render HTTP health check or a manual smoke check. It is public and returns HTTP `200` with `{"status":"ok"}`. The fixed response confirms the Express process can handle HTTP requests. Check Neon connectivity separately through a database-backed flow such as signing in and listing events. B17 verification was local.

## 6. Pending event description release

After authorization, use the Neon SQL editor to confirm the intended branch, `tickets_demo`, `neondb_owner` and schema `public` using the identity query in section 1. From `backend/` in PowerShell 7, run the following before deploying the new Render build. Enter the direct operator URL with `sslmode=verify-full` at the masked prompt.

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

Migration `20261213170034_add_event_description` adds a nullable text column without a default. Existing events start with a null description. The migration has been verified locally and is pending on Neon.

### Optional demo backfill

Run this prepared SQL only after separate approval, after migration, and in the verified Neon SQL editor session. The statement fills missing descriptions for the 14 listed demo codes and returns the codes it changed. It preserves current descriptions, dates, inventory and bookings. A repeat changes zero rows while those descriptions remain populated. Null also represents a deliberate clearing, so exclude any known deliberately cleared codes from the list before a later run. Normal demo provisioning continues to skip existing event rows.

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
