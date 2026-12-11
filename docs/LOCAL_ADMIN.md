# Provision a local administrator

Start the development PostgreSQL service and apply the existing Prisma migrations. Use the development `DATABASE_URL` from `backend/.env` and confirm it points to the local `tickets_dev` database.

From the repository root:

```powershell
docker compose --env-file backend/.env up -d --wait postgres-dev
Set-Location backend
npm run db:generate
npm exec -- prisma migrate deploy
```

In PowerShell 7, enter the credentials at prompts to keep the password out of shell history. The password is masked and erased from the current process environment when the command exits.

```powershell
try {
    $env:ADMIN_EMAIL = Read-Host "Local administrator email"
    $env:ADMIN_PASSWORD = Read-Host "Local administrator password" -MaskInput
    npm run admin:provision
} finally {
    Remove-Item Env:ADMIN_EMAIL, Env:ADMIN_PASSWORD -ErrorAction SilentlyContinue
}
```

The command creates a new `ADMIN` with a bcrypt password hash. It refuses existing email addresses and accepts only loopback PostgreSQL connections to the configured development or test database outside production mode. Public registration assigns `USER` only.

Sign in through `POST /api/auth/login` using the new account. Configure `JWT_SECRET` in the ignored `backend/.env` as described in `backend/.env.example` before signing in.
