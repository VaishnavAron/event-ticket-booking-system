import { randomBytes, randomUUID } from "node:crypto";
import request from "supertest";
import { app } from "../src/app";
import { issueAccessToken } from "../src/auth/access-token";
import { prisma } from "../src/db/prisma";
import { Prisma } from "../src/generated/prisma/client";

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

function deleteRequest(id: string) {
  return request(app).delete(`/api/events/${id}`).set("Authorization", `Bearer ${adminToken}`);
}

test("an administrator deletes an event and receives an empty 204 response", async () => {
  const id = randomUUID();
  fixtureIds.push(id);
  await prisma.event.create({
    data: {
      id,
      eventCode: `DELETE-${randomUUID().toUpperCase()}`,
      name: "Concert",
      venue: "City Hall",
      category: "concert",
      startsAt: new Date("2027-02-20T13:30:00.000Z"),
      ticketPrice: "750.00",
      availableSeats: 30,
    },
  });

  const response = await deleteRequest(id).expect(204);

  expect(response.text).toBe("");
  expect(await prisma.event.findUnique({ where: { id } })).toBeNull();
});

test("returns 404 when deleting an event that does not exist", async () => {
  const response = await deleteRequest(randomUUID()).expect(404);

  expect(response.body.error).toMatchObject({ code: "NOT_FOUND", details: [] });
});

test("maps a simulated booking foreign-key violation to 409", async () => {
  const id = randomUUID();
  const error = new Prisma.PrismaClientKnownRequestError("Booking foreign key blocked deletion.", {
    code: "P2003",
    clientVersion: Prisma.prismaVersion.client,
    meta: {
      driverAdapterError: {
        cause: {
          kind: "ForeignKeyConstraintViolation",
          constraint: { index: "Booking_eventId_fkey" },
        },
      },
    },
  });
  const deletion = jest.spyOn(prisma.event, "delete").mockRejectedValueOnce(error);

  try {
    const response = await deleteRequest(id).expect(409);

    expect(response.body.error).toMatchObject({ code: "EVENT_HAS_BOOKINGS", details: [] });
    expect(deletion).toHaveBeenCalledWith({ where: { id } });
  } finally {
    deletion.mockRestore();
  }
});
