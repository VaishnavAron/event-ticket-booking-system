import request from "supertest";
import { app } from "../src/app";

test("Supertest can exercise the Express app without starting the server", async () => {
  await request(app).get("/unregistered").expect(404);
});
