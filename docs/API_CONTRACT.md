# API contract

This is the frontend/backend integration reference for the 11 assessment endpoints. The rules below describe the current backend and the request formats clients should send.

The backend also exposes the public operational endpoint `GET /api/health`. It returns HTTP `200` with JSON `{"status":"ok"}` to indicate that the Express process can answer HTTP requests. The handler performs no database query.

## Request and response conventions

- Use the API origin as the base URL, for example `http://localhost:3000` in local development. Paths below already include `/api`. For cross-origin clients, configure exact frontend origins in `CORS_ALLOWED_ORIGINS`. HTTPS origins and HTTP loopback origins are supported. Bearer authentication does not use credentialed CORS.
- Send `Content-Type: application/json` when an endpoint takes a JSON body. Body schemas require the listed fields and reject unexpected keys. Send no body on endpoints that do not take one. Search is the only route with query filters.
- Send `Authorization: Bearer <accessToken>` on every protected request. Missing, malformed, invalid, or expired tokens return `401 UNAUTHENTICATED`. Admin-only routes return `403 FORBIDDEN` for an authenticated `USER`. Either role may use the other authenticated routes, subject to ownership.
- Returned IDs are strings. Treat them as opaque and use the returned ID unchanged in paths. The current path validators require UUIDs, so `/api/events/evt_123` returns `400 VALIDATION_ERROR`. For example, `9b826634-f526-4c26-a1f1-b080f0ac5e4a` has the correct format.
- Lists return `200` with a named array, including an empty array when there are no matches. There is no pagination. Read the list envelope before rendering. A successful `204` has no body.

## Formats shared by multiple endpoints

| Value | Accepted | Rejected |
| --- | --- | --- |
| Event price and search price bounds | INR decimal string with 1–16 digits before the decimal point and exactly two after it. Examples are `"0.00"`, `"1.50"`, and `"1000.00"`. Use exact decimal arithmetic. | JSON number `850` for an event price, `"1"`, `"1.5"`, `"-1.00"`, `"1.234"`, `"1e3"`, surrounding whitespace, or more than 16 digits before the point. |
| Timestamp | A real calendar date and time with seconds and a timezone. Fractions of a second are accepted. Examples are `2027-02-20T13:30:00Z` and `2027-02-20T19:00:00+05:30`. The API serializes timestamps in UTC, for example `2027-02-20T13:30:00.000Z`. | `2027-02-20`, `2027-02-20T19:00:00`, `2027-02-20T19:00Z`, and `2027-02-30T00:00:00Z`. |
| Ticket or seat quantity | Whole JSON number. `tickets` and `seats` are in the range 1–2,147,483,647. Initial `availableSeats` is in the range 0–2,147,483,647. | Numeric strings such as `"2"`, fractional values such as `2.5`, negatives, or a number above the limit. Zero is invalid for `tickets` and `seats`. |

Frontend price inputs such as `0`, `1`, `1.5`, and `1000` should be serialized as `0.00`, `1.00`, `1.50`, and `1000.00`. Pad the fractional digits using strings. Preserve all digits for comparisons and avoid rounding user input to make it pass validation.

## Error envelope

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Check the submitted fields.",
    "details": [
      {
        "field": "minPrice",
        "message": "Enter a nonnegative decimal price with two fractional digits."
      }
    ]
  }
}
```

Use `error.code` for application decisions and `error.details` for field-level messages. The details array is empty when there are no field errors. Unknown fields use a generic detail that omits submitted names. Malformed JSON returns `400 VALIDATION_ERROR`, an oversized JSON body returns `413 VALIDATION_ERROR`, and unsupported body encoding or charset returns `415 VALIDATION_ERROR`. An unmatched API route returns `404 NOT_FOUND`. Unexpected failures return a generic `500 INTERNAL_ERROR`.

## Authentication

Both endpoints are public and take exactly two required string fields, `email` and `password`. Email is trimmed, lowercased and checked by the backend email validator. Password requires at least eight Unicode code points and at most 72 UTF-8 bytes. The API does not trim or lowercase the password before validating it and passing it to bcrypt.

```json
{"email":"  Sam@example.com  ","password":"example-password"}
```

The stored and returned email is `sam@example.com`. Missing fields, `"sam"` or `"sam..user@example.com"` as an email, `"short"` as a password, a password containing four emoji, or 37 repetitions of `é` (74 UTF-8 bytes) are invalid. Any supplied `role` is invalid, including `"USER"`.

| Endpoint | Success | Endpoint-specific errors |
| --- | --- | --- |
| `POST /api/auth/register` | `201` with `{"user":{...}}`. The role is always `USER`. Use login to obtain a token. | `400 VALIDATION_ERROR`, `409 EMAIL_ALREADY_REGISTERED` for an email already registered after normalization. |
| `POST /api/auth/login` | `200` with `{"accessToken":"<jwt>","user":{...}}`. The HS256 token expires after one hour. | `400 VALIDATION_ERROR` for malformed credentials. `401 INVALID_CREDENTIALS` for a valid-shaped request with an unknown email or a wrong password. |

A user resource contains `id`, `email`, and `role` (`USER` or `ADMIN`). For example, `{"user":{"id":"c4b2f9b7-3e44-4d62-88fc-afd82b41b177","email":"sam@example.com","role":"USER"}}`. Passwords and hashes are excluded from both responses. Administrators are provisioned separately.

Each authentication endpoint allows 20 requests per IP over 15 minutes, with independent registration and login quotas. Exceeding a quota returns `429 RATE_LIMITED` in the standard error envelope and a `Retry-After` header in seconds. The counters are local to each backend process.

## Events

### Event resource and write fields

```json
{
  "id": "9b826634-f526-4c26-a1f1-b080f0ac5e4a",
  "eventCode": "JAZZ-2027",
  "name": "Jazz Evening",
  "venue": "City Hall, Pune",
  "category": "concert",
  "description": "A trio plays original jazz arrangements in the City Hall courtyard.",
  "startsAt": "2027-02-20T13:30:00.000Z",
  "ticketPrice": "750.00",
  "availableSeats": 45
}
```

| Field | Write validation |
| --- | --- |
| `eventCode` | Required string. Trimmed and uppercased before the uniqueness check. It must be nonempty, have no NUL character, and be at most 2,048 UTF-8 bytes after normalization. For example, `" jazz-2027 "` becomes `"JAZZ-2027"`. |
| `name`, `venue`, `category` | Required strings. Trimmed and nonempty. NUL characters are rejected. Category is free text, with no enum. City may be part of `venue`. |
| `description` | Optional string or JSON `null`. Trimmed before validation, with a maximum of 2,000 Unicode code points. Blank or whitespace-only strings become `null`. Internal whitespace and line breaks are preserved. Markup resembling HTML tags, comments or declarations, NUL characters and non-string values other than `null` are rejected. |
| `startsAt` | Required timezone-aware timestamp. Event writes allow past timestamps. Upcoming list and search exclude started events. |
| `ticketPrice` | Required two-decimal string as described above. Free events use `"0.00"`. |
| `availableSeats` | Required on create only. Whole JSON number from 0 to 2,147,483,647. Zero represents sold out. |

For create, submit the event example without `id`. Omitting `description` creates an event with `description: null`. For update, submit the six required editable fields, omitting both `id` and `availableSeats`. Omit `description` to preserve its stored value. Send `"description": null` or `"description": "   "` to clear it. A partial update, a submitted `id`, a blank trimmed name, and an inventory field on update are invalid.

For example, `"description": "  Doors open at 6 pm.  "` is stored as `"Doors open at 6 pm."`. Values such as `42`, `"<strong>Doors open</strong>"` and a trimmed string of 2,001 characters return `400 VALIDATION_ERROR` with the field `description`.

Full event resources include `description` as a string or `null`, including those returned by create, update, list, search and add-seats. Render it as text. Search filters and booking event summaries retain their existing fields.

| Endpoint | Access and input | Success | Endpoint-specific errors |
| --- | --- | --- | --- |
| `POST /api/events` | Admin. Seven fields required, with optional `description`. | `201 {"event":{...}}` with the new event. | `400 VALIDATION_ERROR`, `409 EVENT_CODE_EXISTS` for a duplicate normalized code. |
| `GET /api/events` | Authenticated. Send no query or body. | `200 {"events":[...]}` with upcoming events, including sold-out events, ordered by ascending start time. | Common auth and server errors. |
| `GET /api/events/search` | Authenticated. Optional filters below. Send no body. | `200 {"events":[...]}` with matching upcoming events in ascending start-time order. An empty match returns `{"events":[]}`. | `400 VALIDATION_ERROR` for invalid filters or reversed ranges. |
| `PUT /api/events/:id` | Admin. Event UUID and six required editable fields, with optional `description`. | `200 {"event":{...}}` with the updated event. ID and inventory are preserved. | `400 VALIDATION_ERROR`, `404 NOT_FOUND`, `409 EVENT_CODE_EXISTS` for a code belonging to a different event. |
| `DELETE /api/events/:id` | Admin. Event UUID required. Send no body. | `204` with no body. | `400 VALIDATION_ERROR` for an invalid UUID, `404 NOT_FOUND`, `409 EVENT_HAS_BOOKINGS` for any booking history, including cancelled bookings. |

### Search filters

Every filter is optional. Omit blank filters. An explicitly empty value, an unknown query key, and a repeated key each return `400`. Use `URLSearchParams` so characters such as the plus sign in a timezone offset are encoded. Combined filters use AND, and events must start strictly later than the current time.

| Parameter | Rule |
| --- | --- |
| `name`, `venue` | Case-insensitive substring. The backend preserves whitespace and treats `%` and `_` literally. Clients should trim form inputs and omit blanks. NUL characters are invalid. Send a city through `venue` because there is no separate city parameter. |
| `category` | Case-insensitive exact match. The backend preserves whitespace. NUL characters are invalid. |
| `startsFrom`, `startsTo` | Inclusive timestamp bounds. Either can appear alone. If both appear, `startsFrom` must be at or before `startsTo`. The validation detail for a reversed pair is on `startsTo`. |
| `minPrice`, `maxPrice` | Inclusive exact decimal bounds. Either can appear alone. If both appear, `minPrice` must be at or below `maxPrice`. The validation detail for a reversed pair is on `maxPrice`. Invalid price formats receive their own field error. |

- Valid combined example `GET /api/events/search?venue=Pune&category=concert&maxPrice=800.00`.
- Valid date-bound example `GET /api/events/search?startsFrom=2027-02-20T19%3A00%3A00%2B05%3A30`.
- Invalid examples include `?minPrice=1`, `?minPrice=400&maxPrice=500.00`, `?minPrice=2.00&maxPrice=x`, `?minPrice=900.00&maxPrice=500.00`, `?maxPrice=`, and `?startsFrom=2027-02-20`. All return `400 VALIDATION_ERROR`.

## Bookings and seat inventory

| Endpoint | Access and input | Success | Endpoint-specific errors |
| --- | --- | --- | --- |
| `POST /api/events/:id/book` | Authenticated. Event UUID and exactly `{"tickets":2}` with the requested positive whole-number quantity. | `201 {"booking":{...}}` with status `CONFIRMED`. Booking saves the purchase-time price and reduces inventory atomically. | `400 VALIDATION_ERROR`, `404 NOT_FOUND`, `409 EVENT_STARTED` or `409 INSUFFICIENT_SEATS`. |
| `POST /api/events/:id/add-seats` | Admin. Event UUID and exactly `{"seats":50}` with the positive whole-number increment. | `200 {"event":{...}}` with updated inventory. | `400 VALIDATION_ERROR` for invalid input or an addition that would make available seats plus confirmed tickets exceed 2,147,483,647. `404 NOT_FOUND` if the event does not exist. |
| `GET /api/bookings/me` | Authenticated. Send no query or body. The caller is taken from the token. | `200 {"bookings":[...]}` with only the caller’s confirmed and cancelled bookings, newest first. An empty history returns `{"bookings":[]}`. | Common auth and server errors. |
| `POST /api/bookings/:id/cancel` | Booking owner. Booking UUID required. Send no body. Admin accounts must also own the booking. | `200 {"booking":{...}}` with status `CANCELLED`. Restores the purchased quantity exactly once in the same transaction. | `400 VALIDATION_ERROR` for an invalid UUID, `404 NOT_FOUND`, `403 FORBIDDEN` for a different owner, `409 BOOKING_ALREADY_CANCELLED` or `409 EVENT_STARTED`. |

Invalid quantity examples include `{"tickets":0}`, `{"tickets":"2"}`, `{"tickets":2.5}`, `{"seats":-1}`, and `{"seats":2147483648}`. Do not submit a user ID, event price, total, or booking status in the request. A valid quantity can still exceed available seats. Started events cannot be booked or cancelled, including at the start time.

Booking response resource:

```json
{
  "booking": {
    "id": "b16b31a8-8081-45d4-964d-39bb9f6d9f07",
    "userId": "c4b2f9b7-3e44-4d62-88fc-afd82b41b177",
    "event": {
      "id": "9b826634-f526-4c26-a1f1-b080f0ac5e4a",
      "name": "Jazz Evening",
      "startsAt": "2027-02-20T13:30:00.000Z"
    },
    "tickets": 2,
    "totalPrice": "1500.00",
    "bookedAt": "2027-02-01T09:00:00.000Z",
    "status": "CONFIRMED"
  }
}
```

History uses the same booking resource objects inside `bookings`. The event summary reflects current event details. The total is the historical purchase total, serialized with two fractional digits, and remains unchanged after a price edit or cancellation.
