import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { requireAdmin } from "../middleware/authorize";
import { validateCreateEvent } from "./events.controller";

export const eventsRouter = Router();

eventsRouter.post("/", authenticate, requireAdmin, validateCreateEvent);
