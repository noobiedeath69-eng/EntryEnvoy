import { Router } from "express";
import type { IRouter } from "express";
import { db } from "@workspace/db";
import { loreDocs } from "@workspace/db";

const router: IRouter = Router();

router.get("/", async (_req, res) => {
  try {
    const docs = await db.select({
      id: loreDocs.id,
      title: loreDocs.title,
      url: loreDocs.url,
      createdAt: loreDocs.createdAt,
    }).from(loreDocs);
    res.json(docs);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

export default router;
