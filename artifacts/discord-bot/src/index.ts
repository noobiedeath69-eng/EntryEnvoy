import {
  Client,
  GatewayIntentBits,
  Partials,
  Events,
  Message,
  ChannelType,
  REST,
  Routes,
  SlashCommandBuilder,
} from "discord.js";
import { db } from "@workspace/db";
import { botConfig, messageActivity } from "@workspace/db";
import { eq } from "drizzle-orm";
import { getSession, startEnlistmentSession, clearSession, handleEnlistmentDM } from "./enlistment.js";
import { isInquirySession, startInquirySession, endInquirySession, handleInquiry } from "./inquiry.js";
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

const inquiryCommand = new SlashCommandBuilder()
  .setName("inquiry")
  .setDescription("Start an AI inquiry session with BEACON-2 via DM");

client.once(Events.ClientReady, async (c) => {
  console.log(`[BEACON-2] Online as ${c.user.tag} (${c.user.id})`);
  console.log(`[BEACON-2] Serving ${c.guilds.cache.size} guild(s)`);

  try {
    const rest = new REST({ version: "10" }).setToken(TOKEN!);
    await rest.put(Routes.applicationCommands(c.user.id), {
      body: [inquiryCommand.toJSON()],
    });
    console.log("[BEACON-2] Slash commands registered: /inquiry");
  } catch (err: any) {
    console.error("[BEACON-2] Failed to register slash commands:", err?.message ?? err);
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "inquiry") {
    const userId = interaction.user.id;

    if (isInquirySession(userId)) {
      await interaction.reply({
        content: "You already have an active inquiry session. Send your question via DM, or type `exit` to end the session.",
        ephemeral: true,
      });
      return;
    }

    startInquirySession(userId);

    try {
      const user = interaction.user;
      const dm = await user.createDM();
      await dm.send(
        "INQUIRY SESSION INITIATED. BEACON-2 INTELLIGENCE CORE ONLINE.\n\nYou may now ask any question. I will respond using available intelligence data.\n\nType `exit` at any time to end the session."
      );
      await interaction.reply({
        content: "Inquiry session started. Check your DMs.",
        ephemeral: true,
      });
    } catch {
      endInquirySession(userId);
      await interaction.reply({
        content: "Unable to open DM. Please make sure you have DMs enabled from server members.",
        ephemeral: true,
      });
    }
  }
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

  const content = message.content.trim();

  if (/^!(enlist|invite|recruit)\b/i.test(content)) {
    const parts = content.split(/\s+/);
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
  const text = message.content.trim();

  const session = await getSession(userId);
  if (session) {
    await handleEnlistmentDM(client, message, session);
    return;
  }

  if (isInquirySession(userId)) {
    await handleInquiry(message);
    return;
  }

  const lower = text.toLowerCase();
  if (lower === "/inquiry" || lower === "!inquiry" || lower === "inquiry") {
    startInquirySession(userId);
    await message.reply(
      "INQUIRY SESSION INITIATED. BEACON-2 INTELLIGENCE CORE ONLINE.\n\nAsk any question — I will respond using available intelligence data.\n\nType `exit` to end the session."
    );
    return;
  }

  await message.reply(
    "BEACON-2 STANDING BY.\n\n• To begin an inquiry session: type `/inquiry` or use the `/inquiry` slash command\n• To initiate enlistment: contact a staff member to run `!enlist @you`"
  );
}

client.on(Events.Error, (err) => {
  console.error("[BEACON-2] Discord client error:", err);
});

client.login(TOKEN).catch((err) => {
  console.error("[BEACON-2] Login failed:", err?.message ?? err);
  process.exit(1);
});
