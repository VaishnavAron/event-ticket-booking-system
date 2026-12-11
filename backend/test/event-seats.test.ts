import { randomBytes, randomUUID } from "node:crypto";
import request from "supertest";
import { app } from "../src/app";
import { issueAccessToken } from "../src/auth/access-token";
import { prisma } from "../src/db/prisma";

const fixtureIds: string[] = [];
let adminToken: string;
let testDatabaseVerified = false;

beforeAll(async () => {
  const identity = await prisma.$queryRaw`
    SELECT current_database() AS database, current_user AS username
  `;
  expect(identity).toEqual([{ database: "tickets_test", username: "tickets_test" }]);
  testDatabaseVerified = true;

  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  adminToken = issueAccessToken(randomUUID(), "ADMIN");
});

afterAll(async () => {
  try {
    if (testDatabaseVerified && fixtureIds.length > 0) {
      await prisma.event.deleteMany({ where: { id: { in: fixtureIds } } });
    }
  } finally {
    await prisma.$disconnect();
  }
});

function addEvent() {
  const id = randomUUID();
  fixtureIds.push(id);
  return prisma.event.create({
    data: {
      id,
      eventCode: `ADD-SEATS-${randomUUID().toUpperCase()}`,
      name: "Concert",
      venue: "City Hall",
      category: "concert",
      startsAt: new Date("2027-08-01T13:30:00.000Z"),
      ticketPrice: "750.25",
      availableSeats: 3,
    },
  });
}

function addSeatsRequest(id: string, seats: number) {
  return request(app)
    .post(`/api/events/${id}/add-seats`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ seats });
}

test("an administrator adds seats and receives the persisted inventory", async () => {
  const original = await addEvent();
  const response = await addSeatsRequest(original.id, 50).expect(200);

  expect(response.body).toEqual({
    event: {
      ...original,
      startsAt: original.startsAt.toISOString(),
      ticketPrice: "750.25",
      availableSeats: 53,
    },
  });
  const stored = await prisma.event.findUniqueOrThrow({ where: { id: original.id } });
  expect(stored.availableSeats).toBe(53);
});

test("rejects a negative seat addition without changing inventory", async () => {
  const original = await addEvent();
  const response = await addSeatsRequest(original.id, -1).expect(400);

  expect(response.body.error).toMatchObject({
    code: "VALIDATION_ERROR",
    details: expect.arrayContaining([expect.objectContaining({ field: "seats" })]),
  });
  const stored = await prisma.event.findUniqueOrThrow({ where: { id: original.id } });
  expect(stored.availableSeats).toBe(original.availableSeats);
});

test("returns 404 when adding seats to a missing event", async () => {
  const response = await addSeatsRequest(randomUUID(), 1).expect(404);

  expect(response.body.error).toMatchObject({ code: "NOT_FOUND", details: [] });
});
