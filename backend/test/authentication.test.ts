import { randomBytes, randomUUID } from "node:crypto";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { authenticate } from "../src/middleware/authenticate";
import { requireAdmin } from "../src/middleware/authorize";

const secret = randomBytes(32).toString("hex");
const userId = randomUUID();
const validToken = jwt.sign({ role: "USER" }, secret, {
  algorithm: "HS256",
  subject: userId,
  expiresIn: 3600,
});
const expiredToken = jwt.sign({ role: "USER" }, secret, {
  algorithm: "HS256",
  subject: userId,
  expiresIn: -60,
});
const [header, , signature] = validToken.split(".");
const alteredPayload = Buffer.from(JSON.stringify({
  sub: userId,
  role: "ADMIN",
  exp: Math.floor(Date.now() / 1000) + 3600,
})).toString("base64url");
const tamperedToken = `${header}.${alteredPayload}.${signature}`;
const app = express();

app.get("/protected", authenticate, (_request, response) => {
  response.json(response.locals.user ?? null);
});
app.get("/admin", authenticate, requireAdmin, (_request, response) => {
  response.json(response.locals.user ?? null);
});

beforeAll(() => {
  process.env.JWT_SECRET = secret;
});

test("a valid bearer token identifies the user on a protected route", async () => {
  const response = await request(app)
    .get("/protected")
    .set("Authorization", `Bearer ${validToken}`)
    .expect(200);

  expect(response.body).toEqual({ id: userId, role: "USER" });
});

test.each([
  { reason: "missing token", authorization: "" },
  { reason: "wrong scheme", authorization: `Basic ${validToken}` },
  { reason: "malformed token", authorization: "Bearer not-a-jwt" },
  { reason: "expired token", authorization: `Bearer ${expiredToken}` },
  { reason: "tampered token", authorization: `Bearer ${tamperedToken}` },
  {
    reason: "unsupported algorithm",
    authorization: `Bearer ${jwt.sign({ role: "USER" }, secret, {
      algorithm: "HS384", subject: userId, expiresIn: 3600,
    })}`,
  },
  {
    reason: "missing expiration",
    authorization: `Bearer ${jwt.sign({ role: "USER" }, secret, { subject: userId })}`,
  },
  {
    reason: "missing identity",
    authorization: `Bearer ${jwt.sign({ role: "USER" }, secret, { expiresIn: 3600 })}`,
  },
  {
    reason: "unrecognized role",
    authorization: `Bearer ${jwt.sign({ role: "OTHER" }, secret, { subject: userId, expiresIn: 3600 })}`,
  },
])("returns 401 for a $reason", async ({ authorization }) => {
  const call = request(app).get("/protected");
  if (authorization) {
    call.set("Authorization", authorization);
  }

  const response = await call.expect(401);

  expect(response.body).toEqual({
    error: {
      code: "UNAUTHENTICATED",
      message: "A valid access token is required.",
      details: [],
    },
  });
});

test("returns 403 for an authenticated USER on an admin-only route", async () => {
  const response = await request(app)
    .get("/admin")
    .set("Authorization", `Bearer ${validToken}`)
    .expect(403);

  expect(response.body).toEqual({
    error: {
      code: "FORBIDDEN",
      message: "You do not have permission to access this resource.",
      details: [],
    },
  });
});

test("allows an authenticated ADMIN on the admin-only route", async () => {
  const token = jwt.sign({ role: "ADMIN" }, secret, { subject: userId, expiresIn: 3600 });
  const response = await request(app)
    .get("/admin")
    .set("Authorization", `Bearer ${token}`)
    .expect(200);

  expect(response.body).toEqual({ id: userId, role: "ADMIN" });
});
