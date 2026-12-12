import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcrypt";
import { credentialsSchema } from "../src/auth/auth.schema";
import { PrismaClient, type Prisma, type Role } from "../src/generated/prisma/client";
import { seedDemoEvents } from "./seed";

type Credentials = { email: string; password: string };

class DemoProvisioningError extends Error {}

async function ensureAccount(transaction: Prisma.TransactionClient, credentials: Credentials, role: Role) {
  const existing = await transaction.user.findUnique({
    where: { email: credentials.email },
    select: { role: true, passwordHash: true },
  });
  if (existing) {
    if (existing.role !== role || !await bcrypt.compare(credentials.password, existing.passwordHash)) {
      throw new DemoProvisioningError(`Existing demo ${role} account has an incompatible role or password.`);
    }
    return 0;
  }

  const passwordHash = await bcrypt.hash(credentials.password, 12);
  await transaction.user.create({
    data: { email: credentials.email, passwordHash, role },
  });
  return 1;
}

export async function provisionDemo(
  transaction: Prisma.TransactionClient,
  user: Credentials,
  admin: Credentials,
  now: Date,
): Promise<{ accountsCreated: number; eventsInserted: number }> {
  if (user.email === admin.email) {
    throw new DemoProvisioningError("Demo USER and ADMIN must have different email addresses.");
  }

  const usersCreated = await ensureAccount(transaction, user, "USER");
  const adminsCreated = await ensureAccount(transaction, admin, "ADMIN");
  const { inserted } = await seedDemoEvents(transaction, now);
  return { accountsCreated: usersCreated + adminsCreated, eventsInserted: inserted };
}

function hostedDemoTarget(): URL {
  const expectedHost = process.env.DEMO_DATABASE_HOST;
  const url = URL.parse(process.env.DEMO_DATABASE_URL ?? "");
  if (
    !url || !expectedHost || url.hostname !== expectedHost ||
    url.protocol !== "postgresql:" || !url.hostname.endsWith(".neon.tech") ||
    url.hostname.split(".")[0].endsWith("-pooler") ||
    (url.port !== "" && url.port !== "5432") || url.pathname !== "/tickets_demo" ||
    !url.username || !url.password || url.hash || url.search !== "?sslmode=verify-full"
  ) {
    throw new DemoProvisioningError("Expected the dedicated Neon tickets_demo target with its exact direct hostname and sslmode=verify-full.");
  }
  return url;
}

function demoCredentials(role: Role): Credentials {
  const result = credentialsSchema.safeParse({
    email: process.env[`DEMO_${role}_EMAIL`],
    password: process.env[`DEMO_${role}_PASSWORD`],
  });
  if (!result.success) {
    throw new DemoProvisioningError(`Set valid DEMO_${role}_EMAIL and DEMO_${role}_PASSWORD values.`);
  }
  return result.data;
}

async function main(): Promise<void> {
  if (!process.argv.slice(2).includes("--apply")) {
    throw new DemoProvisioningError("Explicit --apply authorization is required.");
  }

  const target = hostedDemoTarget();
  const user = demoCredentials("USER");
  const admin = demoCredentials("ADMIN");
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: target.href, connectionTimeoutMillis: 10_000 }),
  });
  try {
    const [identity] = await prisma.$queryRaw<{ database: string; username: string; schema: string; now: Date }[]>`
      SELECT current_database() AS database, current_user AS username, current_schema() AS schema,
        clock_timestamp() AS now
    `;
    if (identity.database !== "tickets_demo" || identity.schema !== "public" ||
      identity.username !== decodeURIComponent(target.username)) {
      throw new DemoProvisioningError("Connected database, schema or role did not match the intended demo target.");
    }

    const result = await prisma.$transaction(
      (transaction) => provisionDemo(transaction, user, admin, identity.now),
      { timeout: 15_000 },
    );
    console.log(`Verified tickets_demo. Accounts created: ${result.accountsCreated}. Events inserted: ${result.eventsInserted}.`);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(error instanceof DemoProvisioningError
      ? error.message
      : "Demo provisioning failed. Check the intended target, TLS, migrations, and database permissions.");
    process.exitCode = 1;
  });
}
