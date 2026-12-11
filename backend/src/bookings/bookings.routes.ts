import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { cancel, listMine } from "./bookings.controller";

export const bookingsRouter = Router();

bookingsRouter.get("/me", authenticate, listMine);
bookingsRouter.post("/:id/cancel", authenticate, cancel);
