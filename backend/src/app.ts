import express from "express";
import { authRouter } from "./auth/auth.routes";
import { bookingsRouter } from "./bookings/bookings.routes";
import { eventsRouter } from "./events/events.routes";
import { handleError } from "./middleware/error-handler";

export const app = express();

app.use(express.json());
app.use("/api/auth", authRouter);
app.use("/api/events", eventsRouter);
app.use("/api/bookings", bookingsRouter);
app.use("/api", (_request, response) => {
  response.status(404).json({
    error: { code: "NOT_FOUND", message: "API route not found.", details: [] },
  });
});
app.use(handleError);
