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
