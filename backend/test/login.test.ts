import { randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import request from "supertest";
import { app } from "../src/app";
import { prisma } from "../src/db/prisma";
import type { Role } from "../src/generated/prisma/client";

const userEmail = `login-user-${randomUUID()}@example.com`;
const adminEmail = `login-admin-${randomUUID()}@example.com`;
const unknownEmail = `login-unknown-${randomUUID()}@example.com`;
const password = "a-valid-login-password";
const jwtSecret = randomBytes(32).toString("hex");
const accounts: { email: string; role: Role }[] = [
  { email: userEmail, role: "USER" },
  { email: adminEmail, role: "ADMIN" },
];
let testDatabaseVerified = false;

beforeAll(async () => {
  process.env.JWT_SECRET = jwtSecret;

  const identity = await prisma.$queryRaw`
    SELECT current_database() AS database, current_user AS username
  `;
  expect(identity).toEqual([{ database: "tickets_test", username: "tickets_test" }]);
  testDatabaseVerified = true;

  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.createMany({
    data: accounts.map(({ email, role }) => ({ email, role, passwordHash })),
  });
});

afterAll(async () => {
  try {
    if (testDatabaseVerified) {
      await prisma.user.deleteMany({ where: { email: { in: [userEmail, adminEmail] } } });
    }
  } finally {
    await prisma.$disconnect();
  }
});

test.each(accounts)("logs in a $role and signs a one-hour JWT", async ({ email, role }) => {
  const response = await request(app)
    .post("/api/auth/login")
    .send({ email, password })
    .expect(200);

  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  expect(response.body).toEqual({
    accessToken: expect.any(String),
    user: { id: user.id, email, role },
  });

  const claims = jwt.verify(response.body.accessToken, jwtSecret, { algorithms: ["HS256"] });
  if (typeof claims === "string" || claims.iat === undefined) {
    throw new Error("Expected JWT claims with an issued-at time.");
  }

  expect(claims).toEqual({
    sub: user.id,
    role,
    iat: claims.iat,
    exp: claims.iat + 60 * 60,
  });
});

test.each([
  { reason: "wrong password", email: userEmail, password: "a-different-password" },
  { reason: "unknown email", email: unknownEmail, password },
])("returns the same 401 for $reason", async ({ email, password }) => {
  const response = await request(app)
    .post("/api/auth/login")
    .send({ email, password })
    .expect(401);

  expect(response.body).toEqual({
    error: {
      code: "INVALID_CREDENTIALS",
      message: "Invalid email or password.",
      details: [],
    },
  });
});

test.each([
  { reason: "missing email", field: "email", body: { password } },
  { reason: "missing password", field: "password", body: { email: userEmail } },
  { reason: "invalid email format", field: "email", body: { email: "invalid-email", password } },
  { reason: "short password", field: "password", body: { email: userEmail, password: "short" } },
  {
    reason: "password over 72 UTF-8 bytes",
    field: "password",
    body: { email: userEmail, password: "é".repeat(37) },
  },
  { reason: "an unexpected field", field: "body", body: { email: userEmail, password, role: "ADMIN" } },
])("returns 400 for $reason", async ({ field, body }) => {
  const response = await request(app)
    .post("/api/auth/login")
    .send(body)
    .expect(400);

  expect(response.body.error).toMatchObject({
    code: "VALIDATION_ERROR",
    details: expect.arrayContaining([expect.objectContaining({ field })]),
  });
});

test("normalizes the email before looking up the user", async () => {
  const response = await request(app)
    .post("/api/auth/login")
    .send({ email: `  ${userEmail.toUpperCase()}  `, password })
    .expect(200);

  expect(response.body.user.email).toBe(userEmail);
});
