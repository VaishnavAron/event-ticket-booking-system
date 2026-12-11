import { Router } from "express";
import { validateBookingRequest } from "../bookings/bookings.controller";
import { authenticate } from "../middleware/authenticate";
import { requireAdmin } from "../middleware/authorize";
import { addSeats, create, list, remove, search, update } from "./events.controller";

export const eventsRouter = Router();

eventsRouter.post("/", authenticate, requireAdmin, create);
eventsRouter.get("/", authenticate, list);
eventsRouter.get("/search", authenticate, search);
eventsRouter.put("/:id", authenticate, requireAdmin, update);
eventsRouter.delete("/:id", authenticate, requireAdmin, remove);
eventsRouter.post("/:id/add-seats", authenticate, requireAdmin, addSeats);
eventsRouter.post("/:id/book", authenticate, validateBookingRequest);
