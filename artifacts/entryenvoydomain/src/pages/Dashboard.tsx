import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";

interface BotStatus {
  online: boolean;
  username?: string;
  id?: string;
  reason?: string;
}

interface StatCard {
  label: string;
  value: string | number;
  sub?: string;
  glow?: boolean;
}

export default function Dashboard() {
  const { username, role } = useAuth();
  const [botStatus, setBotStatus] = useState<BotStatus | null>(null);
  const [enlistmentCount, setEnlistmentCount] = useState<number | null>(null);
  const [logCount, setLogCount] = useState<number | null>(null);
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    fetch("/api/bot/status").then(r => r.json()).then(setBotStatus).catch(() => setBotStatus({ online: false }));
    fetch("/api/bot/enlistments").then(r => r.json()).then((d: any[]) => setEnlistmentCount(d.length)).catch(() => setEnlistmentCount(0));
    fetch("/api/logs/logins").then(r => r.json()).then((d: any[]) => setLogCount(d.length)).catch(() => setLogCount(0));
  }, []);

  const stats: StatCard[] = [
    {
      label: "BOT STATUS",
      value: botStatus === null ? "QUERYING..." : botStatus.online ? "ONLINE" : "OFFLINE",
      sub: botStatus?.username || botStatus?.reason || "",
      glow: botStatus?.online,
    },
    {
      label: "ENLISTMENTS",
      value: enlistmentCount === null ? "..." : enlistmentCount.toString(),
      sub: "Total recruits processed",
    },
    {
      label: "ACCESS LOGS",
      value: logCount === null ? "..." : logCount.toString(),
      sub: "Authentication attempts",
    },
    {
      label: "SYSTEM CLOCK",
      value: time.toLocaleTimeString("en-US", { hour12: false }),
      sub: time.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
      glow: true,
    },
  ];

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-8">
        <div className="text-muted-foreground text-xs tracking-widest uppercase mb-1">BEACON-2 COMMAND INTERFACE</div>
        <h1 className="text-primary text-2xl font-bold terminal-glow tracking-widest">OPERATIONAL OVERVIEW</h1>
        <div className="text-muted-foreground text-xs mt-1">
          Operative: <span className="text-primary">{username}</span> &nbsp;|&nbsp; Clearance: <span className="text-primary">[{role}]</span>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((s) => (
          <div key={s.label} className="matrix-border bg-card p-4">
            <div className="text-muted-foreground text-[10px] tracking-widest mb-1 uppercase">{s.label}</div>
            <div className={`text-xl font-bold font-mono mb-1 ${s.glow ? "text-primary terminal-glow" : "text-foreground"}`}>
              {s.value}
            </div>
            {s.sub && <div className="text-muted-foreground text-[10px] truncate">{s.sub}</div>}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="matrix-border bg-card p-4">
          <div className="text-primary text-xs tracking-widest uppercase mb-4 border-b border-border pb-2">
            SYSTEM STATUS
          </div>
          <div className="space-y-2 text-xs font-mono">
            {[
              ["BEACON-2 AI CORE", botStatus?.online ? "OPERATIONAL" : "STANDBY", botStatus?.online],
              ["DATABASE LINK", "ACTIVE", true],
              ["API SERVER", "RUNNING", true],
              ["ENLISTMENT ENGINE", "READY", true],
              ["LORE DATABANK", "INDEXED", true],
            ].map(([label, status, ok]) => (
              <div key={String(label)} className="flex justify-between items-center">
                <span className="text-muted-foreground">{label}</span>
                <span className={String(ok) === "true" ? "text-primary" : "text-destructive/70"}>
                  [{status}]
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="matrix-border bg-card p-4">
          <div className="text-primary text-xs tracking-widest uppercase mb-4 border-b border-border pb-2">
            QUICK LINKS
          </div>
          <div className="space-y-2">
            {[
              ["◉ COMMSLINK", "/commslink", "Discord bot interface"],
              ["◎ LORE DATABANKS", "/lore", "Indexed knowledge base"],
              ["◆ CODE TERMINAL", "/terminal", "AI coding interface"],
            ].map(([label, href, desc]) => (
              <a
                key={String(href)}
                href={String(href)}
                className="flex flex-col border border-border/50 hover:border-primary/50 bg-background/50 hover:bg-primary/5 p-3 transition-colors block"
              >
                <span className="text-primary text-xs tracking-wider">{label}</span>
                <span className="text-muted-foreground text-[10px]">{desc}</span>
              </a>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-8 text-center text-muted-foreground text-[10px] tracking-widest">
        BEACON-2 / ENTRYENVOY COMMAND SYSTEM — ALL ACTIVITY MONITORED
      </div>
    </div>
  );
}
