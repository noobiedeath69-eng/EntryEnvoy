import { Router } from "express";
import type { IRouter } from "express";
import { db } from "@workspace/db";
import { botResponseConfigs } from "@workspace/db";
import { eq } from "drizzle-orm";
import roleMappingsRouter from "./role-mappings.js";

const router: IRouter = Router();

router.get("/responses", async (req, res) => {
  try {
    const configs = await db.select().from(botResponseConfigs);
    res.json(configs);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

router.put("/responses", async (req, res) => {
  const updates: Array<{ key: string; value: string }> = req.body;
  if (!Array.isArray(updates)) {
    res.status(400).json({ error: "Array of { key, value } required" });
    return;
  }

  try {
    for (const { key, value } of updates) {
      await db
        .update(botResponseConfigs)
        .set({ value, updatedAt: new Date() })
        .where(eq(botResponseConfigs.key, key));
    }
    const configs = await db.select().from(botResponseConfigs);
    res.json(configs);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

router.put("/responses/:key", async (req, res) => {
  const { key } = req.params;
  const { value } = req.body;

  if (value === undefined && value !== "") {
    res.status(400).json({ error: "value required" });
    return;
  }

  try {
    const [updated] = await db
      .update(botResponseConfigs)
      .set({ value, updatedAt: new Date() })
      .where(eq(botResponseConfigs.key, key))
      .returning();

    if (!updated) {
      const [created] = await db
        .insert(botResponseConfigs)
        .values({ key, value })
        .returning();
      res.json(created);
      return;
    }

    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

router.use("/role-mappings", roleMappingsRouter);

export default router;
