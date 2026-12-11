import { randomBytes, randomUUID } from "node:crypto";
import request from "supertest";
import { app } from "../src/app";
import { issueAccessToken } from "../src/auth/access-token";

const eventInput = {
  eventCode: `event-${randomUUID()}`,
  name: "Jazz Evening",
  venue: "City Hall",
  category: "concert",
  startsAt: "2027-02-20T19:00:00+05:30",
  ticketPrice: "750.25",
  availableSeats: 45,
};

beforeAll(() => {
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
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
