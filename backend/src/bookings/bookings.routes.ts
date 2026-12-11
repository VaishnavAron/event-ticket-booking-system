import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { listMine } from "./bookings.controller";

export const bookingsRouter = Router();

bookingsRouter.get("/me", authenticate, listMine);
