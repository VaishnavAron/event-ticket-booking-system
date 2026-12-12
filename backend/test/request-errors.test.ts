import request from "supertest";
import { app } from "../src/app";

test("returns the JSON error contract for an unrecognized API route", async () => {
  const response = await request(app).get("/api/unrecognized").expect(404);

  expect(response.headers["content-type"]).toMatch(/json/);
  expect(response.body).toEqual({
    error: { code: "NOT_FOUND", message: "API route not found.", details: [] },
  });
});

test("rejects an oversized JSON body with a safe client error", async () => {
  const sensitiveMarker = "oversized-password-marker";
  const response = await request(app)
    .post("/api/auth/register")
    .send({ email: "size@example.com", password: sensitiveMarker.repeat(5000) })
    .expect(413);

  expect(response.body).toEqual({
    error: { code: "VALIDATION_ERROR", message: "Request body is too large.", details: [] },
  });
  expect(response.text).not.toContain(sensitiveMarker);
});

test("rejects unexpected credential fields without echoing their names or values", async () => {
  const sensitiveKey = "private-field-marker";
  const sensitiveValue = "private-value-marker";
  const response = await request(app)
    .post("/api/auth/register")
    .send({ email: "field@example.com", password: "unrelated-password", [sensitiveKey]: sensitiveValue })
    .expect(400);

  expect(response.text).not.toContain(sensitiveKey);
  expect(response.text).not.toContain(sensitiveValue);
  expect(response.text).not.toContain("unrelated-password");
  expect(response.body.error).toMatchObject({
    code: "VALIDATION_ERROR",
    details: [{ field: "body", message: "Remove unexpected fields." }],
  });
});

test.each(["register", "login"])(
  "returns a safe JSON error for malformed %s requests",
  async (route) => {
    const dummyPassword = "dummy!";
    const body = `{"email":"example@example.com","password":${dummyPassword}}`;
    const response = await request(app)
      .post(`/api/auth/${route}`)
      .set("Content-Type", "application/json")
      .send(body)
      .expect(400)
      .expect("Content-Type", /json/);

    expect(response.body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "Request body must be valid JSON.",
        details: [],
      },
    });
    expect(response.text).not.toContain(dummyPassword);
    expect(response.text).not.toContain("example@example.com");
    expect(response.text).not.toContain("SyntaxError");
  },
);
