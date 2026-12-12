import request from "supertest";
import { app } from "../src/app";

test("sets security headers on API errors", async () => {
  const response = await request(app).get("/api/unknown").expect(404);

  expect(response.headers["x-content-type-options"]).toBe("nosniff");
  expect(response.headers["x-powered-by"]).toBeUndefined();
});
