import { Router } from "express";
import type { IRouter } from "express";
import { db } from "@workspace/db";
import { loginLogs } from "@workspace/db";
import { desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/logins", async (req, res) => {
  try {
    const logs = await db.select().from(loginLogs).orderBy(desc(loginLogs.createdAt)).limit(200);
    res.json(logs);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

export default router;
