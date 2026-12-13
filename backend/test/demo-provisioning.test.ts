import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import { provisionDemo } from "../scripts/provision-demo";
import { prisma } from "../src/db/prisma";

const rollback = new Error("Roll back demo provisioning test fixtures.");

beforeAll(async () => {
  const identity = await prisma.$queryRaw`
    SELECT current_database() AS database, current_user AS username
  `;
  expect(identity).toEqual([{ database: "tickets_test", username: "tickets_test" }]);
});

afterAll(async () => {
  await prisma.$disconnect();
});

test("refuses hosted provisioning unless explicitly authorized for the dedicated target", () => {
  const env = {
    ...process.env,
    DEMO_DATABASE_URL: "postgresql://tickets_test:unused@127.0.0.1:1/tickets_test",
    DEMO_DATABASE_HOST: "127.0.0.1",
  };

  const unauthorized = spawnSync(process.execPath, ["--import", "tsx", "scripts/provision-demo.ts"],
    { env, encoding: "utf8", timeout: 8_000 });
  expect(unauthorized.error).toBeUndefined();
  expect(unauthorized.status).toBe(1);
  expect(unauthorized.stderr).toContain("Explicit --apply authorization is required");

  const wrongTarget = spawnSync(process.execPath, ["--import", "tsx", "scripts/provision-demo.ts", "--apply"],
    { env, encoding: "utf8", timeout: 8_000 });
  expect(wrongTarget.error).toBeUndefined();
  expect(wrongTarget.status).toBe(1);
  expect(wrongTarget.stderr).toContain("Expected the dedicated Neon tickets_demo target");
  expect(wrongTarget.stderr).not.toContain(env.DEMO_DATABASE_URL);
}, 18_000);

test("provisions both demo roles and seeds events without overwriting them on repeat", async () => {
  const user = { email: `demo-user-${randomUUID()}@example.test`, password: randomUUID() };
  const admin = { email: `demo-admin-${randomUUID()}@example.test`, password: randomUUID() };
  const now = new Date("2026-12-13T09:00:00Z");

  await expect(prisma.$transaction(async (transaction) => {
    await expect(provisionDemo(transaction, user, admin, now))
      .resolves.toEqual({ accountsCreated: 2, eventsInserted: 14 });
    await expect(transaction.event.count({
      where: { eventCode: { startsWith: "DEMO-" }, description: { not: null } },
    })).resolves.toBe(14);
    const storedUser = await transaction.user.findUniqueOrThrow({ where: { email: user.email } });
    const storedAdmin = await transaction.user.findUniqueOrThrow({ where: { email: admin.email } });
    expect(storedUser.role).toBe("USER");
    expect(storedAdmin.role).toBe("ADMIN");
    expect(await bcrypt.compare(user.password, storedUser.passwordHash)).toBe(true);
    expect(await bcrypt.compare(admin.password, storedAdmin.passwordHash)).toBe(true);

    const editedEvent = await transaction.event.update({
      where: { eventCode: "DEMO-MUM-01" },
      data: { availableSeats: 17 },
    });
    await expect(provisionDemo(transaction, user, admin, new Date(now.getTime() + 86_400_000)))
      .resolves.toEqual({ accountsCreated: 0, eventsInserted: 0 });
    expect(await transaction.event.findUnique({ where: { id: editedEvent.id } })).toEqual(editedEvent);
    expect(await transaction.user.findUnique({ where: { id: storedAdmin.id } })).toEqual(storedAdmin);
    throw rollback;
  }, { timeout: 15_000 })).rejects.toBe(rollback);
}, 18_000);

test("rejects an incompatible existing account without promoting it or changing credentials", async () => {
  const user = { email: `demo-user-${randomUUID()}@example.test`, password: randomUUID() };
  const admin = { email: `demo-admin-${randomUUID()}@example.test`, password: randomUUID() };

  await expect(prisma.$transaction(async (transaction) => {
    const existing = await transaction.user.create({
      data: { email: admin.email, role: "USER", passwordHash: await bcrypt.hash(admin.password, 4) },
    });
    // The operator runs both account checks and seeding in one transaction.
    await expect(provisionDemo(transaction, user, admin, new Date()))
      .rejects.toThrow("Existing demo ADMIN account has an incompatible role or password.");
    expect(await transaction.user.findUnique({ where: { id: existing.id } })).toEqual(existing);
    throw rollback;
  }, { timeout: 15_000 })).rejects.toBe(rollback);
  expect(await prisma.user.count({ where: { email: { in: [user.email, admin.email] } } })).toBe(0);
}, 18_000);
