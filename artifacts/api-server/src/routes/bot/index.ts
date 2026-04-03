import { Router } from "express";
import type { IRouter } from "express";
import { db } from "@workspace/db";
import { enlistments } from "@workspace/db";
import { desc } from "drizzle-orm";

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
    const user = (await resp.json()) as any;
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
      const err = await resp.json().catch(() => ({}));
      res.status(resp.status).json({ error: "Failed to fetch guilds", details: err });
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
      const err = await resp.json().catch(() => ({}));
      res.status(resp.status).json({ error: "Failed to fetch channels", details: err });
      return;
    }
    const channels = await resp.json();
    res.json(channels);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

router.get("/guilds/:guildId/roles", async (req, res) => {
  const token = process.env.DISCORD_BOT_TOKEN;
  const { guildId } = req.params;
  if (!token) { res.json([]); return; }
  try {
    const resp = await fetch(`https://discord.com/api/v10/guilds/${guildId}/roles`, {
      headers: { Authorization: `Bot ${token}` },
    });
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      res.status(resp.status).json({ error: "Failed to fetch roles", details: err });
      return;
    }
    const roles = (await resp.json()) as any[];
    res.json(roles.filter(r => r.name !== "@everyone").map(r => ({ id: r.id, name: r.name, color: r.color, mentionable: r.mentionable })));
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
      const err = await resp.json().catch(() => ({}));
      res.status(resp.status).json({ error: "Failed to fetch members", details: err });
      return;
    }
    const members = await resp.json();
    res.json(members);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// Read channel history (last N messages)
router.get("/guilds/:guildId/channels/:channelId/messages", async (req, res) => {
  const token = process.env.DISCORD_BOT_TOKEN;
  const { channelId } = req.params;
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 50) || 50));

  if (!token) {
    res.status(400).json({ error: "DISCORD_BOT_TOKEN not set" });
    return;
  }

  try {
    const resp = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages?limit=${limit}`, {
      headers: { Authorization: `Bot ${token}` },
    });
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      res.status(resp.status).json({
        error: "Failed to fetch messages",
        details: err,
      });
      return;
    }

    const messages = (await resp.json()) as any[];
    const normalized = messages
      .slice()
      .reverse()
      .map(m => ({
        id: m.id,
        content: m.content,
        timestamp: m.timestamp,
        author: m.author ? { id: m.author.id, username: m.author.username, avatar: m.author.avatar ?? null } : undefined,
        attachments: (m.attachments ?? []).map((a: any) => ({
          id: a.id,
          url: a.url,
          proxy_url: a.proxy_url,
          filename: a.filename,
          content_type: a.content_type ?? null,
          width: a.width ?? null,
          height: a.height ?? null,
          size: a.size ?? null,
        })),
        embeds: (m.embeds ?? []).filter((e: any) => e.image || e.thumbnail || e.url).map((e: any) => ({
          type: e.type,
          url: e.url ?? null,
          image: e.image ? { url: e.image.url, proxy_url: e.image.proxy_url } : null,
          thumbnail: e.thumbnail ? { url: e.thumbnail.url, proxy_url: e.thumbnail.proxy_url } : null,
        })),
      }));

    res.json(normalized);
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
      body: JSON.stringify({
        content,
        allowed_mentions: { parse: ["roles", "users", "everyone"] },
      }),
    });
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      res.status(resp.status).json({ error: "Failed to send message", details: err });
      return;
    }
    const msg = await resp.json();
    res.json(msg);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

router.get("/dm/:userId/messages", async (req, res) => {
  const token = process.env.DISCORD_BOT_TOKEN;
  const { userId } = req.params;
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 50) || 50));

  if (!token) {
    res.status(400).json({ error: "DISCORD_BOT_TOKEN not set" });
    return;
  }

  try {
    const dmResp = await fetch("https://discord.com/api/v10/users/@me/channels", {
      method: "POST",
      headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ recipient_id: userId }),
    });
    if (!dmResp.ok) {
      const err = await dmResp.json().catch(() => ({}));
      res.status(dmResp.status).json({ error: "Failed to open DM channel", details: err });
      return;
    }
    const dm = (await dmResp.json()) as any;

    const msgsResp = await fetch(
      `https://discord.com/api/v10/channels/${dm.id}/messages?limit=${limit}`,
      { headers: { Authorization: `Bot ${token}` } }
    );
    if (!msgsResp.ok) {
      const err = await msgsResp.json().catch(() => ({}));
      res.status(msgsResp.status).json({ error: "Failed to fetch DM history", details: err });
      return;
    }
    const messages = (await msgsResp.json()) as any[];
    const normalized = messages
      .slice()
      .reverse()
      .map(m => ({
        id: m.id,
        content: m.content,
        timestamp: m.timestamp,
        author: m.author ? { id: m.author.id, username: m.author.username, avatar: m.author.avatar ?? null } : undefined,
        attachments: (m.attachments ?? []).map((a: any) => ({
          id: a.id,
          url: a.url,
          proxy_url: a.proxy_url,
          filename: a.filename,
          content_type: a.content_type ?? null,
          width: a.width ?? null,
          height: a.height ?? null,
        })),
        embeds: (m.embeds ?? []).filter((e: any) => e.image || e.thumbnail).map((e: any) => ({
          image: e.image ? { url: e.image.url } : null,
          thumbnail: e.thumbnail ? { url: e.thumbnail.url } : null,
        })),
      }));

    res.json(normalized);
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
      const err = await dmResp.json().catch(() => ({}));
      res.status(dmResp.status).json({ error: "Failed to create DM channel", details: err });
      return;
    }
    const dm = (await dmResp.json()) as any;
    const msgResp = await fetch(`https://discord.com/api/v10/channels/${dm.id}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bot ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ content }),
    });
    if (!msgResp.ok) {
      const err = await msgResp.json().catch(() => ({}));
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
