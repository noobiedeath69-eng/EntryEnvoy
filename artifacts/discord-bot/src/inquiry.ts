import { Message } from "discord.js";
import { db } from "@workspace/db";
import { loreDocs } from "@workspace/db";
import { openai } from "./openai.js";
import { getConfig } from "./config.js";

export async function handleInquiry(message: Message): Promise<void> {
  const question = message.content.trim();
  if (!question) return;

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
          content: `${systemPrompt}\n\n${lorePreamble}\n${loreContext}`,
        },
        { role: "user", content: question },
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
