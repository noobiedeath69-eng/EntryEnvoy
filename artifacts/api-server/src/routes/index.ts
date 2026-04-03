import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import botRouter from "./bot";
import loreRouter from "./lore";
import logsRouter from "./logs";
import configRouter from "./config";
import aiRouter from "./ai";
import terminalRouter from "./terminal";
import filesystemRouter from "./filesystem";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/bot", botRouter);
router.use("/lore", loreRouter);
router.use("/logs", logsRouter);
router.use("/config", configRouter);
router.use("/ai", aiRouter);
router.use("/terminal", terminalRouter);
router.use("/filesystem", filesystemRouter);

export default router;
