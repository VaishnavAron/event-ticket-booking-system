import { randomBytes, randomUUID } from "node:crypto";
import request from "supertest";
import { app } from "../src/app";
import { issueAccessToken } from "../src/auth/access-token";
import { prisma } from "../src/db/prisma";

const eventInput = {
  eventCode: `event-${randomUUID()}`,
  name: "Jazz Evening",
  venue: "City Hall",
  category: "concert",
  startsAt: "2027-02-20T19:00:00+05:30",
  ticketPrice: "750.25",
  availableSeats: 45,
};
const freeEventInput = {
  ...eventInput,
  eventCode: `free-event-${randomUUID()}`,
  ticketPrice: "0.00",
  availableSeats: 0,
};
const duplicateCode = `duplicate-event-${randomUUID()}`;
const descriptionCode = `description-event-${randomUUID()}`;
let adminToken: string;
let testDatabaseVerified = false;

beforeAll(async () => {
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  adminToken = issueAccessToken(randomUUID(), "ADMIN");

  const identity = await prisma.$queryRaw`
    SELECT current_database() AS database, current_user AS username
  `;
  expect(identity).toEqual([{ database: "tickets_test", username: "tickets_test" }]);
  await prisma.event.count();
  testDatabaseVerified = true;
});

afterAll(async () => {
  try {
    if (testDatabaseVerified) {
      const codes = [eventInput.eventCode, freeEventInput.eventCode, duplicateCode, descriptionCode].flatMap((code) => [
        code,
        code.toUpperCase(),
        `  ${code}  `,
        `  ${code.toUpperCase()}  `,
      ]);
      await prisma.event.deleteMany({ where: { eventCode: { in: codes } } });
    }
  } finally {
    await prisma.$disconnect();
  }
});

test.each([
  { reason: "no token", role: undefined, status: 401, code: "UNAUTHENTICATED" },
  { reason: "a USER token", role: "USER" as const, status: 403, code: "FORBIDDEN" },
])("returns $status when creating an event with $reason", async ({ role, status, code }) => {
  const call = request(app).post("/api/events").send(eventInput);
  if (role) {
    call.set("Authorization", `Bearer ${issueAccessToken(randomUUID(), role)}`);
  }

  const response = await call.expect(status);

  expect(response.body.error).toMatchObject({ code, details: [] });
});

test.each([
  { reason: "missing name", field: "name", input: { name: undefined } },
  { reason: "negative price", field: "ticketPrice", input: { ticketPrice: "-1.00" } },
  { reason: "fractional seats", field: "availableSeats", input: { availableSeats: 1.5 } },
  { reason: "negative seats", field: "availableSeats", input: { availableSeats: -1 } },
])("returns 400 for $reason", async ({ field, input }) => {
  const response = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ ...eventInput, ...input })
    .expect(400);

  expect(response.body.error).toMatchObject({
    code: "VALIDATION_ERROR",
    details: expect.arrayContaining([expect.objectContaining({ field })]),
  });
});

test.each([
  { scenario: "decimal price and available seats", input: eventInput },
  { scenario: "zero price and zero available seats", input: freeEventInput },
])("an administrator creates an event with $scenario", async ({ input }) => {
  const startsAt = "2027-02-20T13:30:00.000Z";
  const eventCode = input.eventCode.toUpperCase();

  const response = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ ...input, eventCode: `  ${input.eventCode}  ` })
    .expect(201);

  const stored = await prisma.event.findUniqueOrThrow({ where: { eventCode } });
  expect(stored).toMatchObject({
    id: expect.any(String),
    eventCode,
    name: input.name,
    venue: input.venue,
    category: input.category,
    startsAt: new Date(startsAt),
    availableSeats: input.availableSeats,
  });
  expect(stored.ticketPrice.toFixed(2)).toBe(input.ticketPrice);
  expect(response.body).toEqual({ event: { ...input, id: stored.id, eventCode, startsAt, description: null } });
});

test("creates an event with a persisted plain-text description", async () => {
  const description = "A late jazz set led by local improvisers.\nDoors open at seven.";
  const response = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ ...eventInput, eventCode: descriptionCode, description: `  ${description}  ` })
    .expect(201);

  expect(response.body.event.description).toBe(description);
  const stored = await prisma.event.findUniqueOrThrow({ where: { id: response.body.event.id } });
  expect(stored).toMatchObject({ description });
});

test("rejects event text that cannot be stored safely in PostgreSQL", async () => {
  const response = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ ...eventInput, eventCode: "X".repeat(4096), name: "Jazz\u0000Evening" })
    .expect(400);

  expect(response.body.error).toMatchObject({
    code: "VALIDATION_ERROR",
    details: expect.arrayContaining([
      expect.objectContaining({ field: "eventCode" }),
      expect.objectContaining({ field: "name" }),
    ]),
  });
});

test("rejects a duplicate normalized event code and keeps one event", async () => {
  await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ ...eventInput, eventCode: duplicateCode.toUpperCase() })
    .expect(201);

  const response = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ ...eventInput, eventCode: `  ${duplicateCode}  ` })
    .expect(409);

  expect(response.body.error).toMatchObject({ code: "EVENT_CODE_EXISTS", details: [] });
  const count = await prisma.event.count({ where: { eventCode: duplicateCode.toUpperCase() } });
  expect(count).toBe(1);
});
