import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcrypt";
import request from "supertest";
import { app } from "../src/app";
import { PrismaClient } from "../src/generated/prisma/client";
import { getTestDatabaseUrl } from "./database-url";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: getTestDatabaseUrl() }),
});
const email = `registration-${randomUUID()}@example.com`;
const emailWithoutPassword = `registration-${randomUUID()}@example.com`;
const invalidEmail = `registration-${randomUUID()}.example.com`;
const password = "a-test-password";
let testDatabaseVerified = false;

beforeAll(async () => {
  const identity = await prisma.$queryRaw`
    SELECT current_database() AS database, current_user AS username
  `;
  expect(identity).toEqual([{ database: "tickets_test", username: "tickets_test" }]);

  // Confirm the migration is applied before exercising the HTTP endpoint.
  await prisma.user.findUnique({ where: { email } });
  testDatabaseVerified = true;
});

afterAll(async () => {
  try {
    if (testDatabaseVerified) {
      await prisma.user.deleteMany({
        where: { email: { in: [email, emailWithoutPassword, invalidEmail] } },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
});

test("registers a USER and stores the password as a bcrypt hash", async () => {
  const response = await request(app)
    .post("/api/auth/register")
    .send({ email, password })
    .expect(201);

  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  expect(user.role).toBe("USER");
  expect(await bcrypt.compare(password, user.passwordHash)).toBe(true);
  expect(response.body).toEqual({
    user: { id: user.id, email, role: "USER" },
  });
});

test.each([
  { field: "email", body: { password } },
  { field: "password", body: { email: emailWithoutPassword } },
])("returns 400 when $field is missing", async ({ body }) => {
  await request(app).post("/api/auth/register").send(body).expect(400);
});

test("returns 400 for an invalid email format", async () => {
  await request(app)
    .post("/api/auth/register")
    .send({ email: invalidEmail, password })
    .expect(400);
});
