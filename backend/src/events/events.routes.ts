import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { requireAdmin } from "../middleware/authorize";
import { create, list, search } from "./events.controller";

export const eventsRouter = Router();

eventsRouter.post("/", authenticate, requireAdmin, create);
eventsRouter.get("/", authenticate, list);
eventsRouter.get("/search", authenticate, search);
