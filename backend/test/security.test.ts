import request from "supertest";
import { app } from "../src/app";

test("sets security headers on API errors", async () => {
  const response = await request(app).get("/api/unknown").expect(404);

  expect(response.headers["x-content-type-options"]).toBe("nosniff");
  expect(response.headers["x-powered-by"]).toBeUndefined();
});

test("throttles login and registration independently by client IP", async () => {
  for (const endpoint of ["login", "register"]) {
    for (let attempt = 0; attempt < 20; attempt++) {
      await request(app).post(`/api/auth/${endpoint}`).send({}).expect(400);
    }
    const response = await request(app).post(`/api/auth/${endpoint}`).send({}).expect(429);
    expect(Number(response.headers["retry-after"])).toBeGreaterThan(0);
    expect(response.body).toEqual({
      error: { code: "RATE_LIMITED", message: "Too many attempts. Try again later.", details: [] },
    });
  }
});

test("only enables proxy trust for an explicit single verified hop", () => {
  const previous = process.env.TRUST_PROXY_HOPS;
  try {
    process.env.TRUST_PROXY_HOPS = "true";
    jest.isolateModules(() => {
      expect(require("../src/app").app.get("trust proxy")).toBe(false);
    });

    process.env.TRUST_PROXY_HOPS = "1";
    jest.isolateModules(() => {
      expect(require("../src/app").app.get("trust proxy")).toBe(1);
    });
  } finally {
    if (previous === undefined) {
      delete process.env.TRUST_PROXY_HOPS;
    } else {
      process.env.TRUST_PROXY_HOPS = previous;
    }
  }
});
