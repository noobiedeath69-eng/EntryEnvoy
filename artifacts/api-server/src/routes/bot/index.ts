import { Router } from "express";
import type { IRouter } from "express";
import { db } from "@workspace/db";
import { enlistments, botConfig } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/enlistments", async (req, res) => {
  try {
    const list = await db.select().from(enlistments).orderBy(desc(enlistments.enlistedAt));
    res.json(list);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

router.get("/status", async (req, res) => {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) {
    res.json({ online: false, reason: "DISCORD_BOT_TOKEN not set" });
    return;
  }
  try {
    const resp = await fetch("https://discord.com/api/v10/users/@me", {
      headers: { Authorization: `Bot ${token}` },
    });
    if (!resp.ok) {
      res.json({ online: false, reason: "Invalid token or Discord API error" });
      return;
    }
    const user = await resp.json() as any;
    res.json({ online: true, username: user.username, id: user.id, avatar: user.avatar });
  } catch (e) {
    res.json({ online: false, reason: (e as Error).message });
  }
});

router.get("/guilds", async (req, res) => {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) {
    res.json([]);
    return;
  }
  try {
    const resp = await fetch("https://discord.com/api/v10/users/@me/guilds", {
      headers: { Authorization: `Bot ${token}` },
    });
    if (!resp.ok) {
      res.status(resp.status).json({ error: "Failed to fetch guilds" });
      return;
    }
    const guilds = await resp.json();
    res.json(guilds);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

router.get("/guilds/:guildId/channels", async (req, res) => {
  const token = process.env.DISCORD_BOT_TOKEN;
  const { guildId } = req.params;
  if (!token) {
    res.json([]);
    return;
  }
  try {
    const resp = await fetch(`https://discord.com/api/v10/guilds/${guildId}/channels`, {
      headers: { Authorization: `Bot ${token}` },
    });
    if (!resp.ok) {
      res.status(resp.status).json({ error: "Failed to fetch channels" });
      return;
    }
    const channels = await resp.json();
    res.json(channels);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

router.get("/guilds/:guildId/members", async (req, res) => {
  const token = process.env.DISCORD_BOT_TOKEN;
  const { guildId } = req.params;
  if (!token) {
    res.json([]);
    return;
  }
  try {
    const resp = await fetch(`https://discord.com/api/v10/guilds/${guildId}/members?limit=1000`, {
      headers: { Authorization: `Bot ${token}` },
    });
    if (!resp.ok) {
      res.status(resp.status).json({ error: "Failed to fetch members" });
      return;
    }
    const members = await resp.json();
    res.json(members);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

router.post("/guilds/:guildId/channels/:channelId/send", async (req, res) => {
  const token = process.env.DISCORD_BOT_TOKEN;
  const { channelId } = req.params;
  const { content } = req.body;
  if (!token) {
    res.status(400).json({ error: "DISCORD_BOT_TOKEN not set" });
    return;
  }
  if (!content) {
    res.status(400).json({ error: "content required" });
    return;
  }
  try {
    const resp = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bot ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ content }),
    });
    if (!resp.ok) {
      const err = await resp.json();
      res.status(resp.status).json({ error: "Failed to send message", details: err });
      return;
    }
    const msg = await resp.json();
    res.json(msg);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

router.post("/dm/:userId", async (req, res) => {
  const token = process.env.DISCORD_BOT_TOKEN;
  const { userId } = req.params;
  const { content } = req.body;
  if (!token) {
    res.status(400).json({ error: "DISCORD_BOT_TOKEN not set" });
    return;
  }
  if (!content) {
    res.status(400).json({ error: "content required" });
    return;
  }
  try {
    const dmResp = await fetch(`https://discord.com/api/v10/users/@me/channels`, {
      method: "POST",
      headers: {
        Authorization: `Bot ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ recipient_id: userId }),
    });
    if (!dmResp.ok) {
      res.status(dmResp.status).json({ error: "Failed to create DM channel" });
      return;
    }
    const dm = await dmResp.json() as any;
    const msgResp = await fetch(`https://discord.com/api/v10/channels/${dm.id}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bot ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ content }),
    });
    if (!msgResp.ok) {
      const err = await msgResp.json();
      res.status(msgResp.status).json({ error: "Failed to send DM", details: err });
      return;
    }
    const msg = await msgResp.json();
    res.json(msg);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

export default router;
