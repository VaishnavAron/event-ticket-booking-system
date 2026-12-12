import request from "supertest";
import { app } from "../src/app";

test("Supertest can exercise the Express app without starting the server", async () => {
  await request(app).get("/unregistered").expect(404);
});

test("returns a public JSON liveness response", async () => {
  await request(app)
    .get("/api/health")
    .expect(200)
    .expect("Content-Type", /json/)
    .expect({ status: "ok" });
});

test("allows CORS only for configured frontend origins without bypassing auth", async () => {
  const previousOrigins = process.env.CORS_ALLOWED_ORIGINS;
  const localOrigin = "http://localhost:5173";
  const deployedOrigin = "https://tickets.example";
  process.env.CORS_ALLOWED_ORIGINS = `${localOrigin}, ${deployedOrigin}`;

  try {
    const preflight = await request(app)
      .options("/api/events")
      .set("Origin", localOrigin)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "authorization, content-type")
      .expect("Access-Control-Allow-Origin", localOrigin)
      .expect(204);

    expect(preflight.headers["access-control-allow-methods"]).toContain("POST");
    expect(preflight.headers["access-control-allow-headers"]).toBe("Authorization, Content-Type");
    expect(preflight.headers["access-control-allow-credentials"]).toBeUndefined();
    expect(preflight.headers.vary).toContain("Origin");

    await request(app).get("/api/events").set("Origin", deployedOrigin)
      .expect(401).expect("Access-Control-Allow-Origin", deployedOrigin);

    const denied = await request(app).options("/api/events")
      .set("Origin", "https://tickets.example.untrusted.example")
      .set("Access-Control-Request-Method", "POST");
    expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
  } finally {
    if (previousOrigins === undefined) {
      delete process.env.CORS_ALLOWED_ORIGINS;
    } else {
      process.env.CORS_ALLOWED_ORIGINS = previousOrigins;
    }
  }
});
