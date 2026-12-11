import "dotenv/config";
import { credentialsSchema } from "../src/auth/auth.schema";

function isLocalDatabase(connectionString: string | undefined): boolean {
  if (!connectionString || !URL.canParse(connectionString)) {
    return false;
  }

  const url = new URL(connectionString);
  const localHosts = ["127.0.0.1", "localhost", "[::1]"];

  return (
    url.protocol === "postgresql:" &&
    localHosts.includes(url.hostname) &&
    (url.username === "tickets_dev" || url.username === "tickets_test") &&
    url.pathname === `/${url.username}` &&
    url.search === ""
  );
}

function fail(message: string): void {
  console.error(message);
  process.exitCode = 1;
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === "production" || !isLocalDatabase(process.env.DATABASE_URL)) {
    fail("Administrator provisioning requires a local development or test database.");
    return;
  }

  const credentials = credentialsSchema.safeParse({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  if (!credentials.success) {
    fail("Set a valid ADMIN_EMAIL and ADMIN_PASSWORD for this command.");
    return;
  }

  const { prisma } = await import("../src/db/prisma.js");
  const { createAdministrator } = await import("../src/auth/auth.service.js");

  try {
    const { email, password } = credentials.data;
    const administrator = await createAdministrator(email, password);

    if (!administrator) {
      fail("That email is already registered.");
      return;
    }

    console.log("Administrator created.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(() => {
  fail("Administrator provisioning failed.");
});
