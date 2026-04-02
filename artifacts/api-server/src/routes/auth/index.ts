import { Router } from "express";
import type { IRouter } from "express";
import { db } from "@workspace/db";
import { loginLogs } from "@workspace/db";

const router: IRouter = Router();

const CREDENTIALS: Record<string, { password: string; role: string }> = {
  SENTINEL: { password: "EntryEnvoySeesAll64", role: "SENTINEL" },
  GUEST: { password: "EntryInviteAccess64", role: "GUEST" },
};

function getClientIP(req: any): string {
  return (
    req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
    req.headers["x-real-ip"] ||
    req.socket?.remoteAddress ||
    req.ip ||
    "unknown"
  );
}

router.post("/login", async (req, res) => {
  const { username, password } = req.body;
  const ip = getClientIP(req);
  const userAgent = req.headers["user-agent"] || null;

  if (!username || !password) {
    res.status(400).json({ error: "Username and password required" });
    return;
  }

  const upperUser = String(username).toUpperCase();
  const cred = CREDENTIALS[upperUser];
  const success = !!(cred && cred.password === password);
  const role = success ? cred.role : null;

  try {
    await db.insert(loginLogs).values({
      username: String(username),
      ip,
      userAgent,
      success,
      role,
    });
  } catch {}

  if (!success) {
    res.status(401).json({ error: "Invalid credentials", success: false });
    return;
  }

  res.json({ success: true, role, username: upperUser });
});

export default router;
