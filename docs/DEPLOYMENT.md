# Hosted demo deployment

Deployment is pending approval of the actual Neon database configuration. B15 verified the same code and migrations with disposable local PostgreSQL. The hosted demo is public and shares one mutable database. Use fictional data and dedicated demo login passwords. Keep database URLs, role credentials and the JWT signing secret private.

## 1. Neon database and accounts

1. In the Neon console, create a project dedicated to the assessment. Select a region near the planned Render service. Create a database named `tickets_demo` on the intended branch. Check the branch, database and role in the Connect dialog before copying anything.
2. Copy a **direct** connection URL for the owner/operator. Copy a **pooled** runtime URL for a dedicated application role. The pooled hostname contains `-pooler`. The backend already uses Prisma 7 with `@prisma/adapter-pg`, so Render can connect over PostgreSQL without a separate Neon adapter. Use certificate and hostname verification with `sslmode=verify-full`. [Neon connection setup](https://neon.com/docs/connect/connect-from-any-app) · [Prisma PostgreSQL connection URLs](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/postgresql)
3. In the Neon SQL editor for the intended branch and database, verify the identity before migrating.

```sql
SELECT current_database(), current_user, current_schema();
```

4. In `backend/`, create an ignored `.env.hosted.migrate` holding just `DATABASE_URL` with the direct operator URL. Use a fresh shell with no inherited `DATABASE_URL` override. After approval, run the existing migrations with Node 24.

```powershell
node --env-file=.env.hosted.migrate --run db:migrate:deploy
```

5. Grant the runtime role the privileges the application uses. For example, with a runtime role named `tickets_demo_app`, run the following as the operator while connected to `tickets_demo`. Use the role actually provisioned in Neon.

```sql
GRANT CONNECT ON DATABASE tickets_demo TO tickets_demo_app;
GRANT USAGE ON SCHEMA public TO tickets_demo_app;
GRANT SELECT, INSERT ON TABLE "User" TO tickets_demo_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "Event" TO tickets_demo_app;
GRANT SELECT, INSERT, UPDATE ON TABLE "Booking" TO tickets_demo_app;
```

6. Create an ignored `backend/.env.hosted.demo` with the following keys. Use the approved direct operator endpoint, without `-pooler`. For this command, set the URL query to exactly `?sslmode=verify-full`. The hostname is the bare direct host from the Neon Connect dialog.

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
| Private variables | `DATABASE_URL` with the pooled runtime role URL and `sslmode=verify-full`, and a unique `JWT_SECRET` of 64 hex characters generated from 32 random bytes |
| Other variables | `NODE_ENV=production`, `CORS_ALLOWED_ORIGINS` with the exact HTTPS Vercel origin or comma-separated allowlist, `TRUST_PROXY_HOPS=0` initially |

Keep automatic deployment disabled. Run migrations manually with the direct operator URL before the service starts. Render's separate pre-deploy command requires an eligible paid service, so this workflow works without it. Keep the direct URL and demo provisioning variables out of the Render runtime. Render Free may cold-start. Confirm current plan eligibility and quotas. [Render web services](https://render.com/docs/web-services) · [Render pre-deploy commands](https://render.com/docs/deploys) · [Render Free](https://render.com/docs/free)

Render forwards client information through its proxy chain. Only set `TRUST_PROXY_HOPS=1` after verifying every ingress path has one trusted hop and the edge replaces or safely appends the client address. If the topology differs, verify it before opening the demo and adjust the policy deliberately. With proxy trust off, requests behind a proxy may share an IP quota. Rate limits reset on restart and are independent per process, so use one service instance for this demo. [Render client IP guidance](https://render.com/articles/how-render-handles-ddos-attacks) · [Express proxy trust](https://expressjs.com/guide/behind-proxies/)

## 3. Vercel frontend and verification CI

Use a Vite project rooted at `frontend` with Node 24, install command `npm ci`, build command `npm run build`, and output `dist`. Set `VITE_API_BASE_URL` to the Render HTTPS origin without `/api`. Add the exact Vercel HTTPS origin to the backend CORS allowlist. The committed `frontend/vercel.json` supplies the SPA rewrite. [Vercel Vite setup](https://vercel.com/docs/frameworks/frontend/vite)

The verification workflow runs independent backend and frontend jobs. The backend job migrates a disposable PostgreSQL service with local test-only credentials. The workflow contains no deployment jobs or cloud secrets. Run it on GitHub after repository authorization and before releasing. [GitHub Actions PostgreSQL services](https://docs.github.com/en/actions/tutorials/use-containerized-services/create-postgresql-service-containers)

## 4. Release order and smoke checks

1. Approve the actual Neon identity, verify the workflow on GitHub, and apply migrations and provision the demo.
2. Start Render with the pooled URL. Check an unauthenticated `GET /api/events` returns a JSON `401`. Verify the exact deployed origin on a CORS preflight and verify per-client limits behind Render before opening public access.
3. Deploy Vercel. Verify the two demo logins, role-aware navigation, all intended discovery filters, booking and cancellation, admin event management and an SPA deep link. Run write checks with disposable fictional fixtures.
4. Verify persisted state across a deliberate backend restart by comparing previously observed event IDs and bookings. Confirm both seeded roles can still sign in. Publish the verified frontend URL and only the public application login pairs in the README after this succeeds.
