import { Router } from "express";
import type { IRouter } from "express";
import fs from "fs";
import path from "path";
import { exec } from "child_process";
import { promisify } from "util";

const router: IRouter = Router();
const execAsync = promisify(exec);

const WORKSPACE = "/home/runner/workspace";

const BLOCKED = [
  "node_modules",
  ".git",
  "attached_assets",
  "dist",
  ".pnpm",
  "pnpm-lock.yaml",
];

const BLOCKED_PATTERNS = [
  /\.env$/i,
  /\.env\./i,
  /node_modules/,
  /\/\.git\//,
  /pnpm-lock\.yaml/,
  /\/dist\//,
];

function resolveSafe(relPath: string): string | null {
  const resolved = path.resolve(WORKSPACE, relPath.replace(/^\//, ""));
  if (!resolved.startsWith(WORKSPACE)) return null;
  for (const seg of resolved.split(path.sep)) {
    if (BLOCKED.includes(seg)) return null;
  }
  for (const pat of BLOCKED_PATTERNS) {
    if (pat.test(resolved)) return null;
  }
  return resolved;
}

function buildTree(dirPath: string, depth = 0, maxDepth = 3): any[] {
  if (depth > maxDepth) return [];
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }
  const result: any[] = [];
  for (const entry of entries) {
    if (BLOCKED.includes(entry.name) || entry.name.startsWith(".")) continue;
    const full = path.join(dirPath, entry.name);
    const rel = path.relative(WORKSPACE, full);
    if (entry.isDirectory()) {
      result.push({ name: entry.name, type: "dir", path: rel, children: buildTree(full, depth + 1, maxDepth) });
    } else {
      const stat = fs.statSync(full);
      result.push({ name: entry.name, type: "file", path: rel, size: stat.size });
    }
  }
  return result;
}

router.get("/tree", (req, res) => {
  const relPath = String(req.query.path || ".");
  const resolved = resolveSafe(relPath);
  if (!resolved) {
    res.status(400).json({ error: "Access denied to that path." });
    return;
  }
  if (!fs.existsSync(resolved)) {
    res.status(404).json({ error: "Path not found." });
    return;
  }
  const tree = buildTree(resolved, 0, Number(req.query.depth) || 3);
  res.json({ path: relPath, tree });
});

router.get("/file", (req, res) => {
  const relPath = String(req.query.path || "");
  if (!relPath) {
    res.status(400).json({ error: "path query parameter required." });
    return;
  }
  const resolved = resolveSafe(relPath);
  if (!resolved) {
    res.status(400).json({ error: "Access denied to that path." });
    return;
  }
  if (!fs.existsSync(resolved)) {
    res.status(404).json({ error: "File not found." });
    return;
  }
  const stat = fs.statSync(resolved);
  if (stat.size > 500 * 1024) {
    res.status(400).json({ error: "File too large to read (>500KB)." });
    return;
  }
  try {
    const content = fs.readFileSync(resolved, "utf-8");
    res.json({ path: relPath, content });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

router.post("/file", (req, res) => {
  const { path: relPath, content } = req.body;
  if (!relPath || content === undefined) {
    res.status(400).json({ error: "path and content are required." });
    return;
  }
  const resolved = resolveSafe(relPath);
  if (!resolved) {
    res.status(400).json({ error: "Access denied to that path." });
    return;
  }
  try {
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    fs.writeFileSync(resolved, content, "utf-8");
    res.json({ success: true, path: relPath });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

router.get("/git-log", async (_req, res) => {
  try {
    const { stdout } = await execAsync(
      `git -C ${WORKSPACE} log --oneline --format="%H|%s|%ai|%an" -20`,
      { timeout: 8000 }
    );
    const commits = stdout.trim().split("\n").filter(Boolean).map(line => {
      const [hash, subject, date, author] = line.split("|");
      return { hash, subject, date, author };
    });
    res.json(commits);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

router.get("/git-diff", async (req, res) => {
  const { commit } = req.query;
  if (!commit || typeof commit !== "string" || !/^[a-f0-9]+$/.test(commit)) {
    res.status(400).json({ error: "Valid commit hash required." });
    return;
  }
  try {
    const { stdout } = await execAsync(
      `git -C ${WORKSPACE} diff --name-only ${commit} HEAD`,
      { timeout: 8000 }
    );
    const files = stdout.trim().split("\n").filter(Boolean);
    res.json({ commit, changedFiles: files });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

router.post("/revert-to-commit", async (req, res) => {
  const { commit, dryRun } = req.body;
  if (!commit || typeof commit !== "string" || !/^[a-f0-9]+$/.test(commit)) {
    res.status(400).json({ error: "Valid commit hash required." });
    return;
  }

  try {
    const { stdout: diffOut } = await execAsync(
      `git -C ${WORKSPACE} diff --name-only ${commit} HEAD`,
      { timeout: 8000 }
    );
    const changedFiles = diffOut.trim().split("\n").filter(Boolean);

    if (dryRun) {
      res.json({ commit, changedFiles, dryRun: true });
      return;
    }

    const results: Array<{ file: string; status: string; error?: string }> = [];
    for (const file of changedFiles) {
      const resolved = resolveSafe(file);
      if (!resolved) {
        results.push({ file, status: "skipped", error: "Access denied" });
        continue;
      }
      try {
        let content: string;
        try {
          const { stdout: fileContent } = await execAsync(
            `git -C ${WORKSPACE} show ${commit}:${file}`,
            { timeout: 5000, maxBuffer: 5 * 1024 * 1024 }
          );
          content = fileContent;
        } catch {
          fs.unlinkSync(resolved);
          results.push({ file, status: "deleted (did not exist in target commit)" });
          continue;
        }
        fs.mkdirSync(path.dirname(resolved), { recursive: true });
        fs.writeFileSync(resolved, content, "utf-8");
        results.push({ file, status: "restored" });
      } catch (fileErr) {
        results.push({ file, status: "error", error: (fileErr as Error).message });
      }
    }

    res.json({ commit, results });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

export default router;
