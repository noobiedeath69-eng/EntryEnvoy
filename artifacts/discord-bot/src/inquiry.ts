import { Message } from "discord.js";
import { db } from "@workspace/db";
import { loreDocs } from "@workspace/db";
import { openai } from "./openai.js";
import { getConfig } from "./config.js";

const INQUIRY_SESSIONS = new Set<string>();

export function isInquirySession(userId: string): boolean {
  return INQUIRY_SESSIONS.has(userId);
}

export function startInquirySession(userId: string): void {
  INQUIRY_SESSIONS.add(userId);
}

export function endInquirySession(userId: string): void {
  INQUIRY_SESSIONS.delete(userId);
}

export async function handleInquiry(message: Message): Promise<void> {
  const userId = message.author.id;
  const text = message.content.trim();

  if (!INQUIRY_SESSIONS.has(userId)) {
    return;
  }

  if (text.toLowerCase() === "exit") {
    endInquirySession(userId);
    await message.reply(
      "INQUIRY SESSION TERMINATED. RETURNING TO STANDBY.\n\nTo start a new session: `/inquiry`\nTo begin enlistment, contact a staff member to initiate the sequence."
    );
    return;
  }

  if (!text) return;

  await message.channel.sendTyping();

  const loreRows = await db.select({ title: loreDocs.title, content: loreDocs.content }).from(loreDocs);
  const loreContext = loreRows.length > 0
    ? loreRows.map(l => `[${l.title}]: ${l.content.slice(0, 800)}`).join("\n\n")
    : "No lore documents indexed.";

  const systemPrompt = await getConfig("ai_system_prompt") ||
    "You are BEACON-2, an AI embedded in the EntryEnvoy command system. Answer questions using the provided lore. Be direct and tactical.";
  const lorePreamble = await getConfig("lore_preamble") || "INTELLIGENCE RETRIEVED:";

  try {
    const resp = await openai.chat.completions.create({
      model: "gpt-5-mini",
      max_completion_tokens: 1024,
      messages: [
        {
          role: "system",
          content: `${systemPrompt}\n\n${lorePreamble}\n${loreContext}\n\n(User is in an active inquiry session. Reply "exit" to end.)`,
        },
        { role: "user", content: text },
      ],
    });

    const reply = resp.choices[0]?.message?.content ?? "No response generated.";
    const chunks = reply.match(/[\s\S]{1,1990}/g) ?? [reply];
    for (const chunk of chunks) {
      await message.reply(chunk);
    }
  } catch (err: any) {
    await message.reply("BEACON-2 AI CORE ERROR: Unable to process inquiry. Try again later.");
    console.error("[inquiry] AI error:", err?.message ?? err);
  }
}
