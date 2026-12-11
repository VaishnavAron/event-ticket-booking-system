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
const emailWithAdminRole = `registration-${randomUUID()}@example.com`;
const normalizedEmail = `registration-${randomUUID()}@example.com`;
const submittedEmail = `  ${normalizedEmail.toUpperCase()}  `;
const duplicateEmail = `registration-${randomUUID()}@example.com`;
const password = "a-test-password";
const invalidPasswordCases = [
  {
    reason: "shorter than 8 characters",
    email: `registration-${randomUUID()}@example.com`,
    password: "short7!",
  },
  {
    reason: "longer than 72 UTF-8 bytes",
    email: `registration-${randomUUID()}@example.com`,
    password: "é".repeat(37),
  },
];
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
      const passwordTestEmails = invalidPasswordCases.map((testCase) => testCase.email);
      await prisma.user.deleteMany({
        where: {
          email: {
            in: [
              email,
              emailWithoutPassword,
              invalidEmail,
              emailWithAdminRole,
              ...passwordTestEmails,
              normalizedEmail,
              submittedEmail,
              submittedEmail.trim(),
              submittedEmail.toLowerCase(),
              duplicateEmail,
            ],
          },
        },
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

test.each(invalidPasswordCases)("returns 400 for a password $reason", async ({ email, password }) => {
  await request(app).post("/api/auth/register").send({ email, password }).expect(400);
});

test("returns 400 when registration requests the ADMIN role", async () => {
  await request(app)
    .post("/api/auth/register")
    .send({ email: emailWithAdminRole, password, role: "ADMIN" })
    .expect(400);
});

test("trims and lowercases the email on successful registration", async () => {
  const response = await request(app)
    .post("/api/auth/register")
    .send({ email: submittedEmail, password })
    .expect(201);

  const user = await prisma.user.findUniqueOrThrow({ where: { email: normalizedEmail } });
  expect(response.body.user).toMatchObject({ id: user.id, email: normalizedEmail });
});

test("returns 409 for a duplicate registration and keeps one user", async () => {
  const body = { email: duplicateEmail, password };

  await request(app).post("/api/auth/register").send(body).expect(201);
  await request(app).post("/api/auth/register").send(body).expect(409);

  const userCount = await prisma.user.count({ where: { email: duplicateEmail } });
  expect(userCount).toBe(1);
});
