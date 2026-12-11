import express from "express";
import { authRouter } from "./auth/auth.routes";
import { handleError } from "./middleware/error-handler";

export const app = express();

app.use(express.json());
app.use("/api/auth", authRouter);
app.use(handleError);
