import {
  Client,
  GatewayIntentBits,
  Partials,
  Events,
  Message,
  ChannelType,
} from "discord.js";
import { db } from "@workspace/db";
import { botConfig, messageActivity } from "@workspace/db";
import { eq } from "drizzle-orm";
import { getSession, startEnlistmentSession, clearSession, handleEnlistmentDM } from "./enlistment.js";
import { handleInquiry } from "./inquiry.js";
import { getConfig } from "./config.js";

const TOKEN = process.env.DISCORD_BOT_TOKEN;
if (!TOKEN) {
  console.error("[BEACON-2] DISCORD_BOT_TOKEN not set. Bot cannot start.");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Channel, Partials.Message, Partials.User],
});

client.once(Events.ClientReady, (c) => {
  console.log(`[BEACON-2] Online as ${c.user.tag} (${c.user.id})`);
  console.log(`[BEACON-2] Serving ${c.guilds.cache.size} guild(s)`);
});

client.on(Events.MessageCreate, async (message: Message) => {
  if (message.author.bot) return;

  const isDM = message.channel.type === ChannelType.DM;

  if (!isDM) {
    await handleGuildMessage(message);
    return;
  }

  await handleDM(message);
});

async function handleGuildMessage(message: Message) {
  if (!message.guild) return;
  const guildId = message.guild.id;

  const config = await db.select().from(botConfig).where(eq(botConfig.guildId, guildId));
  const cfg = config[0];

  if (cfg?.monitoringEnabled) {
    try {
      await db.insert(messageActivity).values({
        guildId,
        userId: message.author.id,
        username: message.author.username,
        channelId: message.channelId,
        channelName: message.channel.isTextBased() ? (message.channel as any).name ?? null : null,
        content: message.content.slice(0, 2000),
      });
    } catch {}
  }

  const prefixes = ["!enlist", "!invite", "!recruit"];
  const content = message.content.toLowerCase().trim();

  if (prefixes.some(p => content.startsWith(p))) {
    const parts = message.content.trim().split(/\s+/);
    const targetMention = parts[1];

    if (!targetMention) {
      await message.reply("Usage: `!enlist @user` — mention the user to begin their enlistment.");
      return;
    }

    const userId = targetMention.replace(/[<@!>]/g, "");
    if (!/^\d+$/.test(userId)) {
      await message.reply("Invalid mention. Usage: `!enlist @user`");
      return;
    }

    try {
      const user = await client.users.fetch(userId);
      await startEnlistmentSession(userId, guildId, message.author.id, message.author.username);

      const welcomeMsg = await getConfig("welcome_message");
      const phase1Msg = await getConfig("phase1_message");

      const dm = await user.createDM();
      await dm.send(welcomeMsg || "Greetings, operative. BEACON-2 online.");
      await dm.send(phase1Msg || "Please provide your operative codename:");

      await message.reply(`✅ Enlistment sequence initiated for ${user.username}. Check their DMs.`);
    } catch (err: any) {
      console.error("[guild] enlist error:", err?.message);
      await message.reply(`Failed to initiate enlistment. Ensure the user has DMs open. Error: ${err?.message}`);
    }
    return;
  }
}

async function handleDM(message: Message) {
  const userId = message.author.id;
  const session = await getSession(userId);

  if (session) {
    await handleEnlistmentDM(client, message, session);
    return;
  }

  await handleInquiry(message);
}

client.on(Events.Error, (err) => {
  console.error("[BEACON-2] Discord client error:", err);
});

client.login(TOKEN).catch((err) => {
  console.error("[BEACON-2] Login failed:", err?.message ?? err);
  process.exit(1);
});
