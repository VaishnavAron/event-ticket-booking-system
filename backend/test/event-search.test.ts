import { randomBytes, randomUUID } from "node:crypto";
import request from "supertest";
import { app } from "../src/app";
import { issueAccessToken } from "../src/auth/access-token";
import { prisma } from "../src/db/prisma";
import type { Prisma } from "../src/generated/prisma/client";

const hour = 60 * 60 * 1000;
const fixtureCodes: string[] = [];
let userToken: string;
let testDatabaseVerified = false;

beforeAll(async () => {
  const identity = await prisma.$queryRaw`
    SELECT current_database() AS database, current_user AS username
  `;
  expect(identity).toEqual([{ database: "tickets_test", username: "tickets_test" }]);
  testDatabaseVerified = true;

  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  userToken = issueAccessToken(randomUUID(), "USER");
});

afterAll(async () => {
  try {
    if (testDatabaseVerified && fixtureCodes.length > 0) {
      await prisma.event.deleteMany({ where: { eventCode: { in: fixtureCodes } } });
    }
  } finally {
    await prisma.$disconnect();
  }
});

function addEvent(overrides: Partial<Prisma.EventCreateInput>) {
  const eventCode = `SEARCH-${randomUUID().toUpperCase()}`;
  fixtureCodes.push(eventCode);
  return prisma.event.create({
    data: {
      name: "Evening Concert",
      venue: "City Hall",
      category: "concert",
      startsAt: new Date(Date.now() + hour),
      ticketPrice: "12.30",
      availableSeats: 10,
      ...overrides,
      eventCode,
    },
  });
}

function search(query: Record<string, string>) {
  return request(app)
    .get("/api/events/search")
    .set("Authorization", `Bearer ${userToken}`)
    .query(query);
}

test("matches a literal name substring without regard to case", async () => {
  const tag = randomUUID();
  const matching = await addEvent({ name: `Midnight JaZZ_${tag} Encore` });
  await addEvent({ name: `Midnight JazzX${tag} Encore` });

  const response = await search({ name: `jAzZ_${tag}` }).expect(200);

  expect(response.body.events).toEqual([
    expect.objectContaining({ id: matching.id, name: matching.name }),
  ]);
});

test("matches a venue substring without regard to case", async () => {
  const tag = randomUUID();
  const matching = await addEvent({ venue: `The CiTy Hall ${tag} Annex` });
  await addEvent({ venue: `The City Theatre ${tag}` });

  const response = await search({ venue: `city HALL ${tag}` }).expect(200);

  expect(response.body.events).toEqual([expect.objectContaining({ id: matching.id })]);
});

test("matches an exact category without regard to case", async () => {
  const tag = randomUUID();
  const matching = await addEvent({ category: `Concert_${tag}` });
  await addEvent({ category: `Concert_${tag} Special` });
  await addEvent({ category: `ConcertX${tag}` });

  const response = await search({ category: `cOnCeRt_${tag}` }).expect(200);

  expect(response.body.events).toEqual([expect.objectContaining({ id: matching.id })]);
});

test("includes events at both date bounds and excludes events outside them", async () => {
  const name = `Date range ${randomUUID()}`;
  const now = Date.now();
  const startsFrom = new Date(now + 2 * hour);
  const startsTo = new Date(now + 3 * hour);
  await addEvent({ name, startsAt: new Date(now + hour) });
  const lower = await addEvent({ name, startsAt: startsFrom });
  const upper = await addEvent({ name, startsAt: startsTo });
  await addEvent({ name, startsAt: new Date(now + 4 * hour) });

  const response = await search({
    name,
    startsFrom: startsFrom.toISOString(),
    startsTo: startsTo.toISOString(),
  }).expect(200);

  expect(response.body.events).toEqual([
    expect.objectContaining({ id: lower.id }),
    expect.objectContaining({ id: upper.id }),
  ]);
});

test("includes both price bounds at exact decimal precision", async () => {
  const name = `Price range ${randomUUID()}`;
  const minPrice = "9007199254740993.01";
  const maxPrice = "9007199254740993.02";
  await addEvent({ name, ticketPrice: "9007199254740993.00" });
  const lower = await addEvent({ name, ticketPrice: minPrice });
  const upper = await addEvent({ name, ticketPrice: maxPrice });
  await addEvent({ name, ticketPrice: "9007199254740993.03" });

  const response = await search({ name, minPrice, maxPrice }).expect(200);
  const ids = response.body.events.map((event: { id: string }) => event.id).sort();

  expect(ids).toEqual([lower.id, upper.id].sort());
});

test("returns a structured 400 for an invalid minimum price with a valid maximum", async () => {
  const response = await search({ minPrice: "400", maxPrice: "500.00" }).expect(400);

  expect(response.body).toEqual({
    error: {
      code: "VALIDATION_ERROR",
      message: "Check the submitted fields.",
      details: [{
        field: "minPrice",
        message: "Enter a nonnegative decimal price with two fractional digits.",
      }],
    },
  });
});

test("returns a structured 400 for an invalid maximum price with a valid minimum", async () => {
  const response = await search({ minPrice: "2.00", maxPrice: "x" }).expect(400);

  expect(response.body).toEqual({
    error: {
      code: "VALIDATION_ERROR",
      message: "Check the submitted fields.",
      details: [{
        field: "maxPrice",
        message: "Enter a nonnegative decimal price with two fractional digits.",
      }],
    },
  });
});

test("combines filters with AND across upcoming events ordered by start time", async () => {
  const tag = randomUUID();
  const name = `Session ${tag}`;
  const venue = `Hall ${tag}`;
  const matching = { name: `Evening ${name}`, venue: `Main ${venue}` };
  const now = Date.now();
  const later = await addEvent({ ...matching, startsAt: new Date(now + 3 * hour) });
  const earlier = await addEvent({ ...matching, startsAt: new Date(now + hour) });
  await addEvent({ ...matching, startsAt: new Date(now - hour) });
  await addEvent({ ...matching, venue: "Different venue" });
  await addEvent({ ...matching, name: "Different name" });

  const response = await search({ name, venue }).expect(200);

  expect(response.body.events).toEqual([
    expect.objectContaining({ id: earlier.id }),
    expect.objectContaining({ id: later.id }),
  ]);
});
