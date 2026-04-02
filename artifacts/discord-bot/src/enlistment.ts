import {
  DMChannel,
  Message,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuInteraction,
  ButtonBuilder,
  ButtonInteraction,
  ButtonStyle,
  ComponentType,
  GuildMember,
  Client,
} from "discord.js";
import { db } from "@workspace/db";
import { enlistmentSessions, enlistments, botConfig, classRoleMappings } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { getConfig } from "./config.js";

interface ParsedOption {
  label: string;
  value: string;
}

function parseOptions(configText: string): ParsedOption[] {
  const results: ParsedOption[] = [];
  for (const line of configText.split("\n")) {
    const match = line.trim().match(/^!Option!\s+(.+)$/i);
    if (match) {
      const label = match[1].trim();
      results.push({ label, value: label.toLowerCase().replace(/\s+/g, "_") });
    }
  }
  return results;
}

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\[{(\w+)}\]/g, (_, k) => vars[k] ?? `[${k}]`);
}

export async function getSession(userId: string) {
  const rows = await db.select().from(enlistmentSessions).where(eq(enlistmentSessions.userId, userId));
  return rows[0] ?? null;
}

export async function startEnlistmentSession(
  userId: string,
  guildId: string,
  authorizedBy: string,
  authorizedByUsername: string
) {
  await db
    .insert(enlistmentSessions)
    .values({ userId, guildId, authorizedBy, authorizedByUsername, phase: "codename" })
    .onConflictDoUpdate({
      target: enlistmentSessions.userId,
      set: { guildId, authorizedBy, authorizedByUsername, phase: "codename", codename: null, division: null, updatedAt: new Date() },
    });
}

export async function clearSession(userId: string) {
  await db.delete(enlistmentSessions).where(eq(enlistmentSessions.userId, userId));
}

async function assignRolesForDivision(
  client: Client,
  guildId: string,
  userId: string,
  division: string
): Promise<{ assigned: string[]; errors: string[] }> {
  const assigned: string[] = [];
  const errors: string[] = [];

  const guild = await client.guilds.fetch(guildId).catch(() => null);
  if (!guild) return { assigned, errors: ["Could not fetch guild"] };

  const member = await guild.members.fetch(userId).catch(() => null) as GuildMember | null;
  if (!member) return { assigned, errors: ["Could not fetch member"] };

  const configRow = (await db.select().from(botConfig).where(eq(botConfig.guildId, guildId)))[0];

  const mappingRow = (await db
    .select()
    .from(classRoleMappings)
    .where(and(eq(classRoleMappings.guildId, guildId), eq(classRoleMappings.optionName, division))))[0];

  if (mappingRow?.roleId) {
    try {
      await member.roles.add(mappingRow.roleId);
      assigned.push(mappingRow.roleName ?? mappingRow.roleId);
      console.log(`[enlistment] Assigned division role ${mappingRow.roleId} (${mappingRow.roleName ?? division}) to ${userId}`);
    } catch (err: any) {
      const msg = `Division role ${mappingRow.roleId}: ${err?.message ?? err}`;
      errors.push(msg);
      console.error(`[enlistment] Failed to assign division role: ${msg}`);
    }
  } else {
    console.log(`[enlistment] No class role mapping found for division "${division}" in guild ${guildId}`);
  }

  if (configRow?.defaultRoleId) {
    try {
      await member.roles.add(configRow.defaultRoleId);
      assigned.push(`default (${configRow.defaultRoleId})`);
    } catch (err: any) {
      errors.push(`Default role: ${err?.message ?? err}`);
    }
  }

  return { assigned, errors };
}

export async function handleEnlistmentDM(
  client: Client,
  message: Message,
  session: NonNullable<Awaited<ReturnType<typeof getSession>>>
) {
  const userId = message.author.id;
  const content = message.content.trim();

  if (session.phase === "codename") {
    if (!content || content.length < 2 || content.length > 32) {
      await message.reply("Invalid codename. Must be 2–32 characters. Try again, operative.");
      return;
    }

    await db
      .update(enlistmentSessions)
      .set({ codename: content, phase: "division", updatedAt: new Date() })
      .where(eq(enlistmentSessions.userId, userId));

    const phase2 = await getConfig("phase2_message");
    const options = parseOptions(phase2);

    if (options.length === 0) {
      await message.reply("Configuration error: no division options defined. Contact an administrator.");
      return;
    }

    const cleaned = phase2.replace(/^!Option!.+$/gim, "").replace(/\n{2,}/g, "\n").trim();
    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId(`division_select_${userId}`)
      .setPlaceholder("Select your division...")
      .addOptions(options.slice(0, 25).map(o => ({ label: o.label, value: o.value })));

    const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(selectMenu);

    const sent = await message.reply({
      content: cleaned || "Select your division:",
      components: [row],
    });

    const selectCollector = sent.createMessageComponentCollector({
      componentType: ComponentType.StringSelect,
      time: 5 * 60 * 1000,
      filter: (i) => i.user.id === userId,
    });

    selectCollector.on("collect", async (interaction: StringSelectMenuInteraction) => {
      await interaction.deferUpdate();
      const selected = options.find(o => o.value === interaction.values[0]);
      if (!selected) return;

      await db
        .update(enlistmentSessions)
        .set({ division: selected.label, phase: "confirm", updatedAt: new Date() })
        .where(eq(enlistmentSessions.userId, userId));

      const sess = (await db.select().from(enlistmentSessions).where(eq(enlistmentSessions.userId, userId)))[0];
      const phase3 = await getConfig("phase3_message");
      const confirmText = fillTemplate(phase3, { codename: sess?.codename ?? "", division: selected.label });

      const confirmBtn = new ButtonBuilder()
        .setCustomId(`enlist_confirm_${userId}`)
        .setLabel("CONFIRM")
        .setStyle(ButtonStyle.Success);
      const cancelBtn = new ButtonBuilder()
        .setCustomId(`enlist_cancel_${userId}`)
        .setLabel("CANCEL")
        .setStyle(ButtonStyle.Danger);
      const btnRow = new ActionRowBuilder<ButtonBuilder>().addComponents(confirmBtn, cancelBtn);

      await interaction.editReply({ content: confirmText, components: [btnRow] });
      selectCollector.stop();
    });

    const btnCollector = sent.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 5 * 60 * 1000,
      filter: (i) => i.user.id === userId,
    });

    btnCollector.on("collect", async (interaction: ButtonInteraction) => {
      await interaction.deferUpdate();

      if (interaction.customId === `enlist_cancel_${userId}`) {
        await clearSession(userId);
        const rejection = await getConfig("rejection_message");
        await interaction.editReply({ content: rejection || "Enlistment cancelled.", components: [] });
        return;
      }

      if (interaction.customId === `enlist_confirm_${userId}`) {
        const sess = (await db.select().from(enlistmentSessions).where(eq(enlistmentSessions.userId, userId)))[0];
        if (!sess?.codename || !sess?.division) {
          await interaction.editReply({ content: "Session expired. Please restart enlistment.", components: [] });
          await clearSession(userId);
          return;
        }

        await db
          .insert(enlistments)
          .values({
            guildId: sess.guildId,
            userId,
            username: message.author.username,
            codename: sess.codename,
            division: sess.division,
          })
          .onConflictDoNothing();

        await clearSession(userId);

        const { assigned, errors } = await assignRolesForDivision(client, sess.guildId, userId, sess.division);

        const successMsg = await getConfig("success_message");
        const filled = fillTemplate(successMsg, { codename: sess.codename, division: sess.division });
        await interaction.editReply({ content: filled, components: [] });

        const guild = await client.guilds.fetch(sess.guildId).catch(() => null);
        if (guild) {
          const configRow = (await db.select().from(botConfig).where(eq(botConfig.guildId, sess.guildId)))[0];
          if (configRow?.resultsChannelId) {
            const channel = await guild.channels.fetch(configRow.resultsChannelId).catch(() => null);
            if (channel?.isTextBased()) {
              const roleInfo = assigned.length > 0 ? ` | Role(s): **${assigned.join(", ")}**` : "";
              await (channel as any).send(
                `✅ **NEW ENLISTMENT** | ${message.author.username} → Codename: **${sess.codename}** | Division: **${sess.division}**${roleInfo}`
              );
            }
          }
        }

        if (errors.length > 0) {
          console.warn(`[enlistment] Role assignment errors for ${userId}:`, errors);
        }
      }
    });

    return;
  }

  if (session.phase === "confirm" || session.phase === "division") {
    const phase2 = await getConfig("phase2_message");
    const opts = parseOptions(phase2);
    const cleaned = phase2.replace(/^!Option!.+$/gim, "").replace(/\n{2,}/g, "\n").trim();
    if (opts.length > 0) {
      const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`division_select_${userId}_retry`)
          .setPlaceholder("Select your division...")
          .addOptions(opts.slice(0, 25).map(o => ({ label: o.label, value: o.value })))
      );
      await message.reply({ content: cleaned || "Please select a division:", components: [row] });
    } else {
      await message.reply("Please use the selection menu above to choose a division.");
    }
  }
}
