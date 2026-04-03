import { Router } from "express";
import type { IRouter } from "express";
import { db } from "@workspace/db";
import { terminalChats, terminalMessages } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import OpenAI from "openai";
import multer from "multer";
import path from "path";
import fs from "fs";

const router: IRouter = Router();

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
});

const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({
  dest: uploadDir,
  limits: { fileSize: 50 * 1024 * 1024 },
});

const WORKSPACE = "/home/runner/workspace";
const BLOCKED_PATTERNS = [/\.env$/i, /\.env\./, /node_modules/, /\/\.git\//, /pnpm-lock\.yaml/, /\/dist\//];
const BLOCKED_SEGS = ["node_modules", ".git", "dist", ".pnpm", "attached_assets"];

function resolveSafe(relPath: string): string | null {
  const resolved = path.resolve(WORKSPACE, relPath.replace(/^\//, ""));
  if (!resolved.startsWith(WORKSPACE)) return null;
  for (const seg of resolved.split(path.sep)) {
    if (BLOCKED_SEGS.includes(seg)) return null;
  }
  for (const pat of BLOCKED_PATTERNS) {
    if (pat.test(resolved)) return null;
  }
  return resolved;
}

function buildTree(dirPath: string, depth = 0, maxDepth = 2): any[] {
  if (depth > maxDepth) return [];
  let entries: fs.Dirent[];
  try { entries = fs.readdirSync(dirPath, { withFileTypes: true }); } catch { return []; }
  const result: any[] = [];
  for (const entry of entries) {
    if (BLOCKED_SEGS.includes(entry.name) || entry.name.startsWith(".")) continue;
    const full = path.join(dirPath, entry.name);
    const rel = path.relative(WORKSPACE, full);
    if (entry.isDirectory()) {
      result.push({ name: entry.name, type: "dir", path: rel, children: buildTree(full, depth + 1, maxDepth) });
    } else {
      result.push({ name: entry.name, type: "file", path: rel });
    }
  }
  return result;
}

const TOOLS: OpenAI.Chat.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "read_file",
      description: "Read the complete contents of a file in the workspace. Use this to understand existing code before editing.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Relative path from workspace root, e.g. 'artifacts/entryenvoydomain/src/App.tsx'",
          },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "write_file",
      description: "Write complete content to a file in the workspace. ALWAYS read the file first before writing to avoid losing existing code. Write the COMPLETE file, not just a fragment.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Relative path from workspace root",
          },
          content: {
            type: "string",
            description: "The COMPLETE file content to write. Never write partial content.",
          },
        },
        required: ["path", "content"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_directory",
      description: "List files and directories at a given path. Use to explore project structure before reading or writing files.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Relative path from workspace root. Default '.' for root.",
          },
        },
        required: [],
      },
    },
  },
];

async function executeTool(name: string, args: Record<string, string>): Promise<string> {
  if (name === "list_directory") {
    const relPath = args.path || ".";
    const resolved = resolveSafe(relPath);
    if (!resolved) return JSON.stringify({ error: "Access denied to that path." });
    if (!fs.existsSync(resolved)) return JSON.stringify({ error: "Path not found." });
    const tree = buildTree(resolved, 0, 2);
    return JSON.stringify({ path: relPath, tree });
  }

  if (name === "read_file") {
    const relPath = args.path;
    if (!relPath) return JSON.stringify({ error: "path is required." });
    const resolved = resolveSafe(relPath);
    if (!resolved) return JSON.stringify({ error: "Access denied to that path." });
    if (!fs.existsSync(resolved)) return JSON.stringify({ error: `File not found: ${relPath}` });
    const stat = fs.statSync(resolved);
    if (stat.size > 300 * 1024) return JSON.stringify({ error: "File too large to read (>300KB)." });
    try {
      const content = fs.readFileSync(resolved, "utf-8");
      return JSON.stringify({ path: relPath, content });
    } catch (e) {
      return JSON.stringify({ error: (e as Error).message });
    }
  }

  if (name === "write_file") {
    const { path: relPath, content } = args;
    if (!relPath || content === undefined) return JSON.stringify({ error: "path and content are required." });
    const resolved = resolveSafe(relPath);
    if (!resolved) return JSON.stringify({ error: "Access denied to that path." });
    try {
      fs.mkdirSync(path.dirname(resolved), { recursive: true });
      fs.writeFileSync(resolved, content, "utf-8");
      return JSON.stringify({ success: true, path: relPath, message: `File written successfully. Hot-reload will apply changes automatically.` });
    } catch (e) {
      return JSON.stringify({ error: (e as Error).message });
    }
  }

  return JSON.stringify({ error: `Unknown tool: ${name}` });
}

router.get("/chats", async (_req, res) => {
  try {
    const chats = await db.select().from(terminalChats).orderBy(desc(terminalChats.updatedAt));
    res.json(chats);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

router.post("/chats", async (req, res) => {
  try {
    const [chat] = await db.insert(terminalChats).values({ title: req.body.title || "New Chat" }).returning();
    res.json(chat);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

router.delete("/chats/:id", async (req, res) => {
  const id = Number(req.params.id);
  try {
    await db.delete(terminalMessages).where(eq(terminalMessages.chatId, id));
    await db.delete(terminalChats).where(eq(terminalChats.id, id));
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

router.get("/chats/:id/messages", async (req, res) => {
  const id = Number(req.params.id);
  try {
    const messages = await db
      .select()
      .from(terminalMessages)
      .where(eq(terminalMessages.chatId, id))
      .orderBy(terminalMessages.createdAt);
    res.json(messages);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

router.post("/chats/:id/send", upload.single("attachment"), async (req, res) => {
  const chatId = Number(req.params.id);
  const content: string = req.body.content || "";
  const file = req.file;

  try {
    let attachmentUrl: string | null = null;
    let attachmentType: string | null = null;
    let attachmentName: string | null = null;

    if (file) {
      attachmentUrl = `/uploads/${file.filename}`;
      attachmentType = file.mimetype;
      attachmentName = file.originalname;
    }

    await db.insert(terminalMessages).values({
      chatId,
      role: "user",
      content: content || (attachmentName ? `[Attached: ${attachmentName}]` : ""),
      attachmentUrl,
      attachmentType,
      attachmentName,
    });

    const history = await db
      .select()
      .from(terminalMessages)
      .where(eq(terminalMessages.chatId, chatId))
      .orderBy(terminalMessages.createdAt)
      .limit(30);

    const chatMessages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      {
        role: "system",
        content: `You are BEACON-2, an AI code assistant with direct read/write access to the EntryEnvoy workspace on Replit.

WORKSPACE ROOT: /home/runner/workspace
KEY DIRECTORIES:
- artifacts/entryenvoydomain/src/ — React/Vite frontend (pages, components, context)
- artifacts/api-server/src/ — Express API server (routes, middleware)
- artifacts/discord-bot/src/ — Discord.js bot (enlistment, commands, AI)
- lib/db/src/schema/ — Drizzle ORM database schema

TOOLS AVAILABLE: You can read_file, write_file, and list_directory. Always:
1. list_directory or read_file FIRST to understand existing structure
2. Read the FULL file before writing any changes
3. Write COMPLETE files only — never partial fragments
4. Explain what you changed and why

SAFETY RULES:
- Never truncate a file — always write the complete content
- Read before write — always check existing code first
- If unsure about imports or types, read relevant files first
- After writing, confirm what was changed in your response

Format code blocks with the appropriate language tag. Be direct and precise.`,
      },
      ...history.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
    ];

    const toolCallLog: string[] = [];
    let iterations = 0;
    const MAX_ITERATIONS = 10;

    let currentMessages = [...chatMessages];

    while (iterations < MAX_ITERATIONS) {
      iterations++;

      const completion = await openai.chat.completions.create({
        model: "gpt-5.2",
        max_completion_tokens: 8192,
        messages: currentMessages,
        tools: TOOLS,
        tool_choice: "auto",
      });

      const choice = completion.choices[0];
      if (!choice) break;

      const assistantMessage = choice.message;
      currentMessages.push(assistantMessage as OpenAI.Chat.ChatCompletionMessageParam);

      if (choice.finish_reason === "stop" || !assistantMessage.tool_calls?.length) {
        const finalContent = assistantMessage.content ?? "";
        const toolSummary = toolCallLog.length > 0
          ? `\n\n---\n**Files accessed:** ${toolCallLog.join(", ")}`
          : "";

        const [assistantMsg] = await db
          .insert(terminalMessages)
          .values({ chatId, role: "assistant", content: finalContent + toolSummary })
          .returning();

        await db.update(terminalChats).set({ updatedAt: new Date() }).where(eq(terminalChats.id, chatId));

        if (history.length <= 2) {
          const words = content.split(" ").slice(0, 5).join(" ");
          await db.update(terminalChats).set({ title: words || "Code Terminal Chat" }).where(eq(terminalChats.id, chatId));
        }

        res.json(assistantMsg);
        return;
      }

      const toolResults: OpenAI.Chat.ChatCompletionMessageParam = {
        role: "tool" as const,
        content: "",
        tool_call_id: "",
      };

      const toolResultMessages: OpenAI.Chat.ChatCompletionToolMessageParam[] = [];
      for (const toolCall of assistantMessage.tool_calls) {
        const fnName = toolCall.function.name;
        let args: Record<string, string> = {};
        try { args = JSON.parse(toolCall.function.arguments); } catch {}

        const result = await executeTool(fnName, args);

        if (fnName === "write_file" && args.path) {
          toolCallLog.push(`✓ wrote ${args.path}`);
        } else if (fnName === "read_file" && args.path) {
          toolCallLog.push(`read ${args.path}`);
        } else if (fnName === "list_directory") {
          toolCallLog.push(`ls ${args.path || "."}`);
        }

        toolResultMessages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: result,
        });
      }

      currentMessages.push(...toolResultMessages);
    }

    const [assistantMsg] = await db
      .insert(terminalMessages)
      .values({ chatId, role: "assistant", content: "[Max iterations reached]" })
      .returning();
    res.json(assistantMsg);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

export default router;
