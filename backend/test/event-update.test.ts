import { randomBytes, randomUUID } from "node:crypto";
import request from "supertest";
import { app } from "../src/app";
import { issueAccessToken } from "../src/auth/access-token";
import { prisma } from "../src/db/prisma";

const fixtureIds: string[] = [];
const editableFields = {
  name: "Updated show",
  venue: "New hall",
  category: "theatre",
  startsAt: "2027-06-01T19:30:00+05:30",
  ticketPrice: "1250.05",
};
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

async function addEvent(description: string | null = null) {
  const id = randomUUID();
  fixtureIds.push(id);
  return prisma.event.create({
    data: {
      id,
      eventCode: `UPDATE-${randomUUID().toUpperCase()}`,
      name: "Original show",
      venue: "Original hall",
      category: "concert",
      description,
      startsAt: new Date("2027-05-01T13:00:00.000Z"),
      ticketPrice: "700.00",
      availableSeats: 23,
    },
  });
}

function updateRequest(id: string) {
  return request(app).put(`/api/events/${id}`).set("Authorization", `Bearer ${adminToken}`);
}

test("updates editable fields while retaining the event ID, code and inventory", async () => {
  const original = await addEvent();
  const response = await updateRequest(original.id)
    .send({ ...editableFields, eventCode: `  ${original.eventCode.toLowerCase()}  ` })
    .expect(200);

  const expected = {
    ...editableFields,
    id: original.id,
    eventCode: original.eventCode,
    startsAt: "2027-06-01T14:00:00.000Z",
    description: null,
    availableSeats: original.availableSeats,
  };
  expect(response.body).toEqual({ event: expected });

  const stored = await prisma.event.findUniqueOrThrow({ where: { id: original.id } });
  expect({ ...stored, startsAt: stored.startsAt.toISOString(), ticketPrice: stored.ticketPrice.toFixed(2) })
    .toEqual(expected);
});

test("replaces an existing event description in the response and database", async () => {
  const original = await addEvent("An early rehearsal.");
  const description = "The full ensemble performs in the courtyard.";

  const response = await updateRequest(original.id)
    .send({ ...editableFields, eventCode: original.eventCode, description })
    .expect(200);

  expect(response.body.event.description).toBe(description);
  const stored = await prisma.event.findUniqueOrThrow({ where: { id: original.id } });
  expect(stored.description).toBe(description);
});

test("preserves an existing description when an older update omits it", async () => {
  const original = await addEvent("Doors open half an hour before the show.");

  const response = await updateRequest(original.id)
    .send({ ...editableFields, eventCode: original.eventCode })
    .expect(200);

  expect(response.body.event.description).toBe(original.description);
  const stored = await prisma.event.findUniqueOrThrow({ where: { id: original.id } });
  expect(stored.description).toBe(original.description);
});

test("clears an event description when the update sends only whitespace", async () => {
  const original = await addEvent("An early rehearsal.");

  const response = await updateRequest(original.id)
    .send({ ...editableFields, eventCode: original.eventCode, description: " \n\t " })
    .expect(200);

  expect(response.body.event.description).toBeNull();
  const stored = await prisma.event.findUniqueOrThrow({ where: { id: original.id } });
  expect(stored.description).toBeNull();
});

test("clears a description when the update explicitly sends null", async () => {
  const original = await addEvent("An early rehearsal.");

  const response = await updateRequest(original.id)
    .send({ ...editableFields, eventCode: original.eventCode, description: null })
    .expect(200);

  expect(response.body.event.description).toBeNull();
  const stored = await prisma.event.findUniqueOrThrow({ where: { id: original.id } });
  expect(stored.description).toBeNull();
});

test("limits descriptions to 2000 Unicode code points", async () => {
  const original = await addEvent();
  const character = "\u{1F4A1}";
  const description = character.repeat(2000);
  const update = { ...editableFields, eventCode: original.eventCode };

  await updateRequest(original.id).send({ ...update, description }).expect(200);
  const rejected = await updateRequest(original.id)
    .send({ ...update, description: description + character })
    .expect(400);

  expect(rejected.body.error).toMatchObject({
    code: "VALIDATION_ERROR",
    details: expect.arrayContaining([expect.objectContaining({ field: "description" })]),
  });
  const stored = await prisma.event.findUniqueOrThrow({ where: { id: original.id } });
  expect(stored.description).toBe(description);
});

test("rejects tag-like markup in a plain-text description", async () => {
  const original = await addEvent("Doors open at seven.");

  const response = await updateRequest(original.id)
    .send({ ...editableFields, eventCode: original.eventCode, description: "<strong>Doors are open</strong>" })
    .expect(400);

  expect(response.body.error).toMatchObject({
    code: "VALIDATION_ERROR",
    details: expect.arrayContaining([expect.objectContaining({ field: "description" })]),
  });
  const stored = await prisma.event.findUniqueOrThrow({ where: { id: original.id } });
  expect(stored.description).toBe(original.description);
});

test("rejects an update to another event's normalized code without changing the event", async () => {
  const original = await addEvent();
  const occupied = await addEvent();

  const response = await updateRequest(original.id)
    .send({ ...editableFields, eventCode: `  ${occupied.eventCode.toLowerCase()}  ` })
    .expect(409);

  expect(response.body.error).toMatchObject({ code: "EVENT_CODE_EXISTS", details: [] });
  const stored = await prisma.event.findUniqueOrThrow({ where: { id: original.id } });
  expect(stored).toEqual(original);
});

test("rejects a direct inventory overwrite without changing the event", async () => {
  const original = await addEvent();

  const response = await updateRequest(original.id)
    .send({ ...editableFields, eventCode: original.eventCode, availableSeats: 0 })
    .expect(400);

  expect(response.body.error).toMatchObject({ code: "VALIDATION_ERROR" });
  const stored = await prisma.event.findUniqueOrThrow({ where: { id: original.id } });
  expect(stored).toEqual(original);
});

test("returns 404 when updating an event that does not exist", async () => {
  const missingId = randomUUID();
  fixtureIds.push(missingId);

  const response = await updateRequest(missingId)
    .send({ ...editableFields, eventCode: `UPDATE-${randomUUID()}` })
    .expect(404);

  expect(response.body.error).toMatchObject({ code: "NOT_FOUND", details: [] });
});
