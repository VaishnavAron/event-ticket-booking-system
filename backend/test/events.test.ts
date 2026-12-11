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
let adminToken: string;

beforeAll(() => {
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  adminToken = issueAccessToken(randomUUID(), "ADMIN");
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
