import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { requireAdmin } from "../middleware/authorize";

export const eventsRouter = Router();

eventsRouter.post("/", authenticate, requireAdmin);
