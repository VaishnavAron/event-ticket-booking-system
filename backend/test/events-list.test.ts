import { randomBytes, randomUUID } from "node:crypto";
import request from "supertest";
import { app } from "../src/app";
import { issueAccessToken } from "../src/auth/access-token";
import { prisma } from "../src/db/prisma";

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

function addEvent(startsAt: Date, availableSeats: number) {
  const eventCode = `LIST-${randomUUID().toUpperCase()}`;
  fixtureCodes.push(eventCode);
  return prisma.event.create({
    data: {
      eventCode,
      name: "Evening Concert",
      venue: "City Hall",
      category: "concert",
      startsAt,
      ticketPrice: "12.30",
      availableSeats,
    },
  });
}

function requestUpcomingEvents() {
  return request(app).get("/api/events").set("Authorization", `Bearer ${userToken}`);
}

test("lists upcoming events with their public fields, including sold-out events", async () => {
  const now = Date.now();
  const available = await addEvent(new Date(now + hour), 12);
  const soldOut = await addEvent(new Date(now + 2 * hour), 0);

  const response = await requestUpcomingEvents().expect(200);

  const expected = [available, soldOut].map((event) => ({
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    description: null,
    startsAt: event.startsAt.toISOString(),
    ticketPrice: "12.30",
    availableSeats: event.availableSeats,
  }));
  expect(response.body.events).toEqual(expect.arrayContaining(expected));
});

test("excludes events that have already started", async () => {
  const now = Date.now();
  const past = await addEvent(new Date(now - hour), 12);
  const upcoming = await addEvent(new Date(now + hour), 12);

  const response = await requestUpcomingEvents().expect(200);
  const eventIds = response.body.events.map((event: { id: string }) => event.id);

  expect(eventIds).toContain(upcoming.id);
  expect(eventIds).not.toContain(past.id);
});

test("orders upcoming events by start time", async () => {
  const now = Date.now();
  const later = await addEvent(new Date(now + 3 * hour), 12);
  const earlier = await addEvent(new Date(now + hour), 12);

  const response = await requestUpcomingEvents().expect(200);
  const fixtureIds = [earlier.id, later.id];
  const listedIds = response.body.events
    .map((event: { id: string }) => event.id)
    .filter((id: string) => fixtureIds.includes(id));

  expect(listedIds).toEqual([earlier.id, later.id]);
});
