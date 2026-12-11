import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import bcrypt from "bcrypt";
import request from "supertest";
import { app } from "../src/app";
import { prisma } from "../src/db/prisma";
import { getTestDatabaseUrl } from "./database-url";

const adminEmail = `provision-admin-${randomUUID()}@example.com`;
const userEmail = `provision-existing-${randomUUID()}@example.com`;
const adminPassword = "a-test-admin-password";
const publicPassword = "a-different-user-password";
let testDatabaseVerified = false;

beforeAll(async () => {
  const identity = await prisma.$queryRaw`
    SELECT current_database() AS database, current_user AS username
  `;
  expect(identity).toEqual([{ database: "tickets_test", username: "tickets_test" }]);
  testDatabaseVerified = true;
});

afterAll(async () => {
  try {
    if (testDatabaseVerified) {
      await prisma.user.deleteMany({ where: { email: { in: [adminEmail, userEmail] } } });
    }
  } finally {
    await prisma.$disconnect();
  }
});

function runAdminProvisioning(email: string, databaseUrl = getTestDatabaseUrl()) {
  const npm = process.env.npm_execpath;
  if (!npm) {
    throw new Error("Run the administrator provisioning integration test with npm test.");
  }

  const result = spawnSync(process.execPath, [npm, "run", "admin:provision"], {
    cwd: resolve(__dirname, ".."),
    encoding: "utf8",
    timeout: 10_000,
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      ADMIN_EMAIL: email,
      ADMIN_PASSWORD: adminPassword,
    },
  });
  if (result.error) {
    throw result.error;
  }
  return result;
}

test("a local operator can create an ADMIN without public registration", async () => {
  const result = runAdminProvisioning(adminEmail);

  expect(result.status).toBe(0);
  expect(result.stdout).not.toContain(adminPassword);
  expect(result.stderr).not.toContain(adminPassword);

  const admin = await prisma.user.findUniqueOrThrow({ where: { email: adminEmail } });
  expect(admin.role).toBe("ADMIN");
  expect(await bcrypt.compare(adminPassword, admin.passwordHash)).toBe(true);
}, 15_000);

test("local provisioning refuses to promote or overwrite an existing USER", async () => {
  await request(app)
    .post("/api/auth/register")
    .send({ email: userEmail, password: publicPassword })
    .expect(201);

  const result = runAdminProvisioning(userEmail);

  expect(result.status).toBe(1);
  expect(result.stderr).toContain("That email is already registered.");

  const user = await prisma.user.findUniqueOrThrow({ where: { email: userEmail } });
  expect(user.role).toBe("USER");
  expect(await bcrypt.compare(publicPassword, user.passwordHash)).toBe(true);
}, 15_000);

test("local provisioning refuses a database outside the configured local databases", () => {
  const unsupportedDatabase = "postgresql://tickets_test:unused@127.0.0.1:1/postgres";
  const result = runAdminProvisioning(adminEmail, unsupportedDatabase);

  expect(result.status).toBe(1);
  expect(result.stderr).toContain("Administrator provisioning requires a local development or test database.");
}, 15_000);
