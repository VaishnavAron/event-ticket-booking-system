# Proposed API contract

The assessment defines these 11 endpoints, access rules, and booking rules. JSON fields, query names, status codes, and the decisions marked as proposals below are for frontend alignment.

## Conventions

- Use `Content-Type: application/json` for bodies and `Authorization: Bearer <accessToken>` on protected routes. Both roles may use authenticated endpoints unless marked admin-only. A missing or invalid token returns `401 UNAUTHENTICATED`. Insufficient permissions return `403 FORBIDDEN`.
- Proposed formats are opaque string IDs, RFC 3339 timestamps with a timezone, and decimal strings with two fractional digits for INR amounts. Lists return a named array and `200`, including when empty. No pagination is proposed initially.
- Errors consistently include a machine-readable code, a display message, and a details array. Use an empty array when there are no field-level errors. Missing resources use `404 NOT_FOUND`. Unexpected errors use `500 INTERNAL_ERROR`.
- Unmatched API routes also use `404 NOT_FOUND`. Malformed JSON uses `400 VALIDATION_ERROR`, oversized JSON uses `413 VALIDATION_ERROR`, and unsupported JSON encoding or charset uses `415 VALIDATION_ERROR`.

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Check the submitted fields.",
    "details": [{ "field": "tickets", "message": "Enter a positive whole number." }]
  }
}
```

## Authentication

| Endpoint | Access | Request body | Status and result |
| --- | --- | --- | --- |
| `POST /api/auth/register` | Public | `{"email":"sam@example.com","password":"example-password"}` | `201` with the new user. `400 VALIDATION_ERROR` for invalid or extra fields, including `role`. `409 EMAIL_ALREADY_REGISTERED` for a duplicate email. |
| `POST /api/auth/login` | Public | `{"email":"sam@example.com","password":"example-password"}` | `200` with the JWT and user. `400 VALIDATION_ERROR` for invalid input. `401 INVALID_CREDENTIALS` for an unknown email or wrong password. |

Registration response:

```json
{"user":{"id":"usr_123","email":"sam@example.com","role":"USER"}}
```

Login response:

```json
{"accessToken":"<jwt>","user":{"id":"usr_123","email":"sam@example.com","role":"USER"}}
```

Public registration assigns `USER` only. Administrator accounts are provisioned separately. Proposed credential rules trim and lowercase email on registration and login and require a password of at least eight characters and at most 72 UTF-8 bytes. Registration is followed by login to obtain a token. Passwords and password hashes stay out of all responses.

## Events

| Endpoint | Access | Request | Status and result |
| --- | --- | --- | --- |
| `POST /api/events` | Admin | Event fields shown below, except `id` | `201 {"event":{…}}`, `400 VALIDATION_ERROR`, `409 EVENT_CODE_EXISTS`. |
| `GET /api/events` | Authenticated | No body or query | `200 {"events":[…]}` with upcoming events ordered by start time. |
| `GET /api/events/search` | Authenticated | Optional query filters listed below | `200 {"events":[…]}`, `400 VALIDATION_ERROR` for invalid filters or reversed ranges. |
| `PUT /api/events/:id` | Admin | Complete editable event fields, excluding `id` and `availableSeats` | `200 {"event":{…}}`, `400 VALIDATION_ERROR`, `404 NOT_FOUND`, `409 EVENT_CODE_EXISTS`. |
| `DELETE /api/events/:id` | Admin | No body | `204` with no body, `404 NOT_FOUND`, `409 EVENT_HAS_BOOKINGS`. |

Event resource example:

```json
{
  "id": "evt_123",
  "eventCode": "JAZZ-2027",
  "name": "Jazz Evening",
  "venue": "City Hall",
  "category": "concert",
  "startsAt": "2027-02-20T13:30:00Z",
  "ticketPrice": "750.00",
  "availableSeats": 45
}
```

Search accepts `name`, `venue`, `category`, `startsFrom`, `startsTo`, `minPrice`, and `maxPrice`. It combines supplied filters with AND across upcoming events, ordered by start time. Name and venue are case-insensitive substring matches. Category is a case-insensitive exact match. Date and price bounds are inclusive. Example query `GET /api/events/search?category=concert&maxPrice=800.00`.

Proposed event rules define upcoming as `startsAt` later than the current time. Trim and uppercase event codes before uniqueness checks. Price and initial seat count may be zero. Change seat inventory through `add-seats`. Reject deletion of events with booking history to preserve those records.

Event text and text search filters reject NUL characters. A normalized event code is limited to 2,048 UTF-8 bytes.

## Bookings and seat inventory

| Endpoint | Access | Request body | Status and result |
| --- | --- | --- | --- |
| `POST /api/events/:id/book` | Authenticated | `{"tickets":2}` | `201 {"booking":{…}}`, `400 VALIDATION_ERROR` for an invalid count, `404 NOT_FOUND`, `409 INSUFFICIENT_SEATS` or `EVENT_STARTED`. |
| `POST /api/events/:id/add-seats` | Admin | `{"seats":50}` | `200 {"event":{…}}` with updated seat count, `400 VALIDATION_ERROR` for an invalid count, `404 NOT_FOUND`. |
| `GET /api/bookings/me` | Authenticated | No body | `200 {"bookings":[…]}` with the caller’s confirmed and cancelled bookings, newest first. |
| `POST /api/bookings/:id/cancel` | Booking owner | No body | `200 {"booking":{…}}` with status `CANCELLED`, `404 NOT_FOUND`, `403 FORBIDDEN` for the wrong owner, `409 EVENT_STARTED` or `BOOKING_ALREADY_CANCELLED`. |

Booking resource example:

```json
{
  "id": "bkg_123",
  "userId": "usr_123",
  "event": {"id":"evt_123","name":"Jazz Evening","startsAt":"2027-02-20T13:30:00Z"},
  "tickets": 2,
  "totalPrice": "1500.00",
  "bookedAt": "2027-02-01T09:00:00Z",
  "status": "CONFIRMED"
}
```

Book only before the event starts. The ticket count must be a positive integer and cannot exceed available seats. Booking stores the purchase total and reduces available seats in one transaction. Cancellation is allowed only before the event starts and returns the seats exactly once. The booking total stays fixed, and the proposed event summary shows current event details. The proposal also requires a positive integer for `add-seats`.

Add Seats returns `400 VALIDATION_ERROR` if the new available seat count plus confirmed tickets would exceed PostgreSQL's integer capacity. This keeps room to restore seats on cancellation.
