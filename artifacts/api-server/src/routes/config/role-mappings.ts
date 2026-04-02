import { Router } from "express";
import type { IRouter } from "express";
import { db } from "@workspace/db";
import { classRoleMappings } from "@workspace/db";
import { eq, and } from "drizzle-orm";

const router: IRouter = Router();

router.get("/", async (req, res) => {
  const { guildId } = req.query;
  try {
    const query = guildId
      ? db.select().from(classRoleMappings).where(eq(classRoleMappings.guildId, String(guildId)))
      : db.select().from(classRoleMappings);
    const rows = await query;
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

router.put("/", async (req, res) => {
  const mappings: Array<{ guildId: string; optionName: string; roleId: string; roleName?: string }> = req.body;
  if (!Array.isArray(mappings)) {
    res.status(400).json({ error: "Array of { guildId, optionName, roleId, roleName? } required" });
    return;
  }

  try {
    for (const m of mappings) {
      if (!m.guildId || !m.optionName) continue;

      if (!m.roleId) {
        await db
          .delete(classRoleMappings)
          .where(and(eq(classRoleMappings.guildId, m.guildId), eq(classRoleMappings.optionName, m.optionName)));
        continue;
      }

      const existing = await db
        .select()
        .from(classRoleMappings)
        .where(and(eq(classRoleMappings.guildId, m.guildId), eq(classRoleMappings.optionName, m.optionName)));

      if (existing.length > 0) {
        await db
          .update(classRoleMappings)
          .set({ roleId: m.roleId, roleName: m.roleName ?? null, updatedAt: new Date() })
          .where(and(eq(classRoleMappings.guildId, m.guildId), eq(classRoleMappings.optionName, m.optionName)));
      } else {
        await db.insert(classRoleMappings).values({
          guildId: m.guildId,
          optionName: m.optionName,
          roleId: m.roleId,
          roleName: m.roleName ?? null,
        });
      }
    }

    const guildId = mappings[0]?.guildId;
    const result = guildId
      ? await db.select().from(classRoleMappings).where(eq(classRoleMappings.guildId, guildId))
      : await db.select().from(classRoleMappings);

    res.json(result);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

export default router;
