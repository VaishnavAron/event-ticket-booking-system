import express from "express";
import helmet from "helmet";
import { authRouter } from "./auth/auth.routes";
import { bookingsRouter } from "./bookings/bookings.routes";
import { eventsRouter } from "./events/events.routes";
import { handleError } from "./middleware/error-handler";
import { allowFrontendOrigins } from "./middleware/frontend-cors";

export const app = express();

app.set("trust proxy", process.env.TRUST_PROXY_HOPS === "1" ? 1 : false);
app.use(helmet({ strictTransportSecurity: process.env.NODE_ENV === "production" }));
app.use("/api", allowFrontendOrigins);
app.get("/api/health", (_request, response) => {
  response.status(200).json({ status: "ok" });
});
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
