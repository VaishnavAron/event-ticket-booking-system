import { randomBytes, randomUUID } from "node:crypto";
import request from "supertest";
import { app } from "../src/app";
import { issueAccessToken } from "../src/auth/access-token";
import { bookTickets } from "../src/bookings/bookings.service";
import { prisma } from "../src/db/prisma";
import type { BookingStatus, Event, Role } from "../src/generated/prisma/client";

const eventIds: string[] = [];
const userIds: string[] = [];
let testDatabaseVerified = false;

beforeAll(async () => {
  const identity = await prisma.$queryRaw`
    SELECT current_database() AS database, current_user AS username
  `;
  expect(identity).toEqual([{ database: "tickets_test", username: "tickets_test" }]);
  await prisma.booking.count();
  testDatabaseVerified = true;
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
});

afterAll(async () => {
  try {
    if (testDatabaseVerified) {
      await prisma.booking.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.event.deleteMany({ where: { id: { in: eventIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
  } finally {
    await prisma.$disconnect();
  }
});

async function addUser(role: Role = "USER") {
  const id = randomUUID();
  userIds.push(id);
  await prisma.user.create({
    data: { id, email: `booking-${id}@example.com`, passwordHash: "unused-in-booking-fixtures", role },
  });
  return { id, token: issueAccessToken(id, role) };
}

function addEvent(availableSeats: number, startsAt = new Date(Date.now() + 3_600_000)) {
  const id = randomUUID();
  eventIds.push(id);
  return prisma.event.create({
    data: {
      id,
      eventCode: `BOOK-${id.toUpperCase()}`,
      name: "Concert",
      venue: "City Hall",
      category: "concert",
      startsAt,
      ticketPrice: "9007199254740993.01",
      availableSeats,
    },
  });
}

function bookRequest(eventId: string, token: string, tickets: number) {
  return request(app)
    .post(`/api/events/${eventId}/book`)
    .set("Authorization", `Bearer ${token}`)
    .send({ tickets });
}

test("rejects zero tickets without changing inventory or creating a booking", async () => {
  const user = await addUser();
  const event = await addEvent(5);

  const response = await bookRequest(event.id, user.token, 0).expect(400);

  expect(response.body.error).toMatchObject({
    code: "VALIDATION_ERROR",
    details: expect.arrayContaining([expect.objectContaining({ field: "tickets" })]),
  });
  const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
  expect(stored.availableSeats).toBe(5);
  expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(0);
});

test("books exactly the remaining seats and persists the historical purchase price", async () => {
  const user = await addUser();
  const event = await addEvent(5);

  const response = await bookRequest(event.id, user.token, 5).expect(201);

  const booking = await prisma.booking.findUniqueOrThrow({ where: { id: response.body.booking.id } });
  expect(booking).toMatchObject({
    userId: user.id,
    eventId: event.id,
    tickets: 5,
    status: "CONFIRMED",
    bookedAt: expect.any(Date),
  });
  expect(response.body).toEqual({
    booking: {
      id: booking.id,
      userId: user.id,
      event: { id: event.id, name: event.name, startsAt: event.startsAt.toISOString() },
      tickets: 5,
      totalPrice: "45035996273704965.05",
      bookedAt: booking.bookedAt.toISOString(),
      status: "CONFIRMED",
    },
  });

  const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
  expect(stored.availableSeats).toBe(0);
  await prisma.event.update({ where: { id: event.id }, data: { ticketPrice: "825.00" } });
  const historical = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
  expect(historical.ticketPrice.toFixed(2)).toBe("9007199254740993.01");
  expect(historical.totalPrice.toFixed(2)).toBe("45035996273704965.05");
});

test("rejects insufficient seats without changing inventory or creating a booking", async () => {
  const user = await addUser();
  const event = await addEvent(3);

  const response = await bookRequest(event.id, user.token, 4).expect(409);

  expect(response.body.error).toMatchObject({ code: "INSUFFICIENT_SEATS", details: [] });
  const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
  expect(stored.availableSeats).toBe(3);
  expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(0);
});

test("rejects a started event without changing inventory or creating a booking", async () => {
  const user = await addUser();
  const event = await addEvent(5, new Date(Date.now() - 3_600_000));

  const response = await bookRequest(event.id, user.token, 2).expect(409);

  expect(response.body.error).toMatchObject({ code: "EVENT_STARTED", details: [] });
  const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
  expect(stored.availableSeats).toBe(5);
  expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(0);
});

test("concurrent bookings cannot oversell event inventory", async () => {
  const firstUser = await addUser();
  const secondUser = await addUser();
  const event = await addEvent(5);

  const responses = await Promise.all([
    bookRequest(event.id, firstUser.token, 4),
    bookRequest(event.id, secondUser.token, 4),
  ]);

  expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
  const winning = responses.find((response) => response.status === 201);
  const rejected = responses.find((response) => response.status === 409);
  expect(rejected?.body.error.code).toBe("INSUFFICIENT_SEATS");
  const bookings = await prisma.booking.findMany({ where: { eventId: event.id } });
  expect(bookings).toEqual([
    expect.objectContaining({ id: winning?.body.booking.id, tickets: 4, status: "CONFIRMED" }),
  ]);
  const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
  expect(stored.availableSeats).toBe(1);
});

test("rolls back the seat decrement when PostgreSQL rejects the booking insert", async () => {
  const event = await addEvent(5);

  await expect(bookTickets(event.id, randomUUID(), 2)).rejects.toMatchObject({
    code: "P2003",
    meta: { driverAdapterError: { cause: { constraint: { index: "Booking_userId_fkey" } } } },
  });

  const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
  expect(stored.availableSeats).toBe(5);
  expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(0);
});

test("a real cancelled booking blocks event deletion and preserves both records", async () => {
  const admin = await addUser("ADMIN");
  const user = await addUser();
  const event = await addEvent(5);
  const booking = await prisma.booking.create({
    data: {
      userId: user.id,
      eventId: event.id,
      tickets: 1,
      ticketPrice: event.ticketPrice,
      totalPrice: event.ticketPrice,
      status: "CANCELLED",
    },
  });

  const response = await request(app)
    .delete(`/api/events/${event.id}`)
    .set("Authorization", `Bearer ${admin.token}`)
    .expect(409);

  expect(response.body.error).toMatchObject({ code: "EVENT_HAS_BOOKINGS", details: [] });
  expect(await prisma.event.findUnique({ where: { id: event.id } })).not.toBeNull();
  expect(await prisma.booking.findUnique({ where: { id: booking.id } }))
    .toMatchObject({ eventId: event.id, status: "CANCELLED" });
});

function addBooking(
  userId: string,
  event: Event,
  bookedAt: Date,
  status: BookingStatus = "CONFIRMED",
  tickets = 1,
) {
  return prisma.booking.create({
    data: {
      userId,
      eventId: event.id,
      tickets,
      ticketPrice: event.ticketPrice,
      totalPrice: event.ticketPrice.mul(tickets),
      bookedAt,
      status,
    },
  });
}

function myBookingsRequest(token: string) {
  return request(app).get("/api/bookings/me").set("Authorization", `Bearer ${token}`);
}

test("returns confirmed and cancelled bookings with current event details and historical totals", async () => {
  const user = await addUser();
  const event = await addEvent(5);
  const confirmedAt = new Date("2027-01-05T15:00:00.000Z");
  const cancelledAt = new Date("2027-01-04T15:00:00.000Z");
  const confirmed = await addBooking(user.id, event, confirmedAt, "CONFIRMED", 2);
  const cancelled = await addBooking(user.id, event, cancelledAt, "CANCELLED");
  const current = await prisma.event.update({
    where: { id: event.id },
    data: { name: "Evening Concert", startsAt: new Date(event.startsAt.getTime() + 3_600_000), ticketPrice: "825.00" },
  });

  const response = await myBookingsRequest(user.token).expect(200);

  const eventSummary = { id: current.id, name: current.name, startsAt: current.startsAt.toISOString() };
  expect(response.body).toEqual({
    bookings: expect.arrayContaining([
      {
        id: confirmed.id,
        userId: user.id,
        event: eventSummary,
        tickets: 2,
        totalPrice: "18014398509481986.02",
        bookedAt: confirmedAt.toISOString(),
        status: "CONFIRMED",
      },
      {
        id: cancelled.id,
        userId: user.id,
        event: eventSummary,
        tickets: 1,
        totalPrice: "9007199254740993.01",
        bookedAt: cancelledAt.toISOString(),
        status: "CANCELLED",
      },
    ]),
  });
  expect(response.body.bookings).toHaveLength(2);
});

test("returns no bookings if only another user owns a booking", async () => {
  const caller = await addUser();
  const otherUser = await addUser();
  const event = await addEvent(5);
  await addBooking(otherUser.id, event, new Date("2027-01-05T15:00:00.000Z"));

  const response = await myBookingsRequest(caller.token).expect(200);

  expect(response.body).toEqual({ bookings: [] });
});

test("returns the user's bookings newest first by booking date", async () => {
  const user = await addUser();
  const event = await addEvent(5);
  const older = await addBooking(user.id, event, new Date("2027-01-04T15:00:00.000Z"));
  const newer = await addBooking(user.id, event, new Date("2027-01-05T15:00:00.000Z"));

  const response = await myBookingsRequest(user.token).expect(200);

  expect(response.body.bookings.map((booking: { id: string }) => booking.id))
    .toEqual([newer.id, older.id]);
});

function cancelRequest(bookingId: string, token: string) {
  return request(app)
    .post(`/api/bookings/${bookingId}/cancel`)
    .set("Authorization", `Bearer ${token}`);
}

test("keeps enough inventory headroom to cancel a confirmed booking", async () => {
  const owner = await addUser();
  const admin = await addUser("ADMIN");
  const maximumSeats = 2_147_483_647;
  const event = await addEvent(maximumSeats);
  const purchase = await bookRequest(event.id, owner.token, 1).expect(201);

  const addition = await request(app)
    .post(`/api/events/${event.id}/add-seats`)
    .set("Authorization", `Bearer ${admin.token}`)
    .send({ seats: 1 })
    .expect(400);

  expect(addition.body.error).toMatchObject({ code: "VALIDATION_ERROR" });
  expect(await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
    .toMatchObject({ availableSeats: maximumSeats - 1 });
  await cancelRequest(purchase.body.booking.id, owner.token).expect(200);
  expect(await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
    .toMatchObject({ availableSeats: maximumSeats });
});

test("lets the owner cancel and restores the seats without changing booking history", async () => {
  const owner = await addUser();
  const event = await addEvent(2);
  const booking = await addBooking(owner.id, event, new Date(), "CONFIRMED", 3);
  await prisma.event.update({ where: { id: event.id }, data: { ticketPrice: "825.00" } });

  const response = await cancelRequest(booking.id, owner.token).expect(200);

  expect(response.body).toEqual({
    booking: {
      id: booking.id,
      userId: owner.id,
      event: { id: event.id, name: event.name, startsAt: event.startsAt.toISOString() },
      tickets: 3,
      totalPrice: "27021597764222979.03",
      bookedAt: booking.bookedAt.toISOString(),
      status: "CANCELLED",
    },
  });
  const storedBooking = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
  expect(storedBooking).toEqual({ ...booking, status: "CANCELLED" });
  const storedEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
  expect(storedEvent.availableSeats).toBe(5);
});

test("rejects cancellation by a non-owner admin without changing the booking or seats", async () => {
  const owner = await addUser();
  const admin = await addUser("ADMIN");
  const event = await addEvent(2);
  const booking = await addBooking(owner.id, event, new Date(), "CONFIRMED", 3);

  const response = await cancelRequest(booking.id, admin.token).expect(403);

  expect(response.body.error).toMatchObject({ code: "FORBIDDEN", details: [] });
  expect(await prisma.booking.findUnique({ where: { id: booking.id } })).toEqual(booking);
  const storedEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
  expect(storedEvent.availableSeats).toBe(2);
});

test("rejects cancellation after the event starts without changing the booking or seats", async () => {
  const owner = await addUser();
  const event = await addEvent(2, new Date(Date.now() - 3_600_000));
  const booking = await addBooking(owner.id, event, new Date(), "CONFIRMED", 3);

  const response = await cancelRequest(booking.id, owner.token).expect(409);

  expect(response.body.error).toMatchObject({ code: "EVENT_STARTED", details: [] });
  expect(await prisma.booking.findUnique({ where: { id: booking.id } })).toEqual(booking);
  const storedEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
  expect(storedEvent.availableSeats).toBe(2);
});

test("rejects an already cancelled booking without restoring its seats again", async () => {
  const owner = await addUser();
  const event = await addEvent(5);
  const booking = await addBooking(owner.id, event, new Date(), "CANCELLED", 3);

  const response = await cancelRequest(booking.id, owner.token).expect(409);

  expect(response.body.error).toMatchObject({ code: "BOOKING_ALREADY_CANCELLED", details: [] });
  expect(await prisma.booking.findUnique({ where: { id: booking.id } })).toEqual(booking);
  const storedEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
  expect(storedEvent.availableSeats).toBe(5);
});

test("rolls back cancellation when PostgreSQL cannot restore the seats", async () => {
  const owner = await addUser();
  const maximumSeats = 2_147_483_647;
  const event = await addEvent(maximumSeats);
  // Model a legacy over-capacity row directly, bypassing the Add Seats guard.
  const booking = await addBooking(owner.id, event, new Date());

  const response = await cancelRequest(booking.id, owner.token).expect(500);

  expect(response.body.error).toMatchObject({ code: "INTERNAL_ERROR", details: [] });
  expect(await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } })).toEqual(booking);
  expect(await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
    .toMatchObject({ availableSeats: maximumSeats });
});

test("restores seats only once when the owner cancels concurrently", async () => {
  const owner = await addUser();
  const event = await addEvent(2);
  const booking = await addBooking(owner.id, event, new Date(), "CONFIRMED", 3);

  const responses = await Promise.all([
    cancelRequest(booking.id, owner.token),
    cancelRequest(booking.id, owner.token),
  ]);
  const [success, conflict] = responses.sort((left, right) => left.status - right.status);

  expect([success.status, conflict.status]).toEqual([200, 409]);
  expect(success.body.booking).toMatchObject({
    id: booking.id,
    status: "CANCELLED",
    totalPrice: booking.totalPrice.toFixed(2),
  });
  expect(conflict.body.error).toMatchObject({ code: "BOOKING_ALREADY_CANCELLED", details: [] });
  expect(await prisma.booking.findUnique({ where: { id: booking.id } }))
    .toEqual({ ...booking, status: "CANCELLED" });
  expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(1);
  const storedEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
  expect(storedEvent.availableSeats).toBe(5);
});
