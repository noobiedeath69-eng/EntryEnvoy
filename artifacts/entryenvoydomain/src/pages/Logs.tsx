import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";

interface LoginLog {
  id: number;
  username: string;
  ip: string;
  userAgent: string | null;
  success: boolean;
  role: string | null;
  createdAt: string;
}

export default function Logs() {
  const { isSentinel } = useAuth();
  const [logs, setLogs] = useState<LoginLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "success" | "failed">("all");

  useEffect(() => {
    fetch("/api/logs/logins")
      .then(r => r.json())
      .then(setLogs)
      .catch(() => setLogs([]))
      .finally(() => setLoading(false));
  }, []);

  if (!isSentinel) {
    return (
      <div className="p-6">
        <div className="matrix-border bg-card p-8 text-center">
          <div className="text-destructive text-xl mb-2">⚠</div>
          <div className="text-destructive text-xs tracking-widest">ACCESS DENIED</div>
          <div className="text-muted-foreground text-[10px] mt-2">SENTINEL clearance required</div>
        </div>
      </div>
    );
  }

  const filteredLogs = logs.filter(l =>
    filter === "all" ? true : filter === "success" ? l.success : !l.success
  );

  const successCount = logs.filter(l => l.success).length;
  const failCount = logs.filter(l => !l.success).length;

  return (
    <div className="p-6">
      <div className="mb-6">
        <div className="text-muted-foreground text-xs tracking-widest uppercase mb-1">SENTINEL ONLY</div>
        <h1 className="text-primary text-2xl font-bold terminal-glow tracking-widest">ACCESS LOGS</h1>
        <div className="text-muted-foreground text-xs mt-1">Authentication audit trail</div>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-6">
        {[
          { label: "TOTAL ATTEMPTS", value: logs.length, color: "text-foreground" },
          { label: "AUTHENTICATED", value: successCount, color: "text-primary" },
          { label: "REJECTED", value: failCount, color: "text-destructive" },
        ].map(s => (
          <div key={s.label} className="matrix-border bg-card p-3 text-center">
            <div className="text-muted-foreground text-[10px] tracking-widest">{s.label}</div>
            <div className={`text-2xl font-bold font-mono ${s.color}`}>{s.value}</div>
          </div>
        ))}
      </div>

      <div className="flex gap-2 mb-4">
        {(["all", "success", "failed"] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`text-xs tracking-widest uppercase px-3 py-1 transition-colors ${
              filter === f
                ? "text-primary border border-primary/50 bg-primary/10"
                : "text-muted-foreground hover:text-primary"
            }`}
          >
            {f === "all" ? "ALL" : f === "success" ? "AUTHENTICATED" : "REJECTED"}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-muted-foreground text-xs font-mono tracking-widest">&gt; LOADING LOGS<span className="typing-dots" /></div>
      ) : (
        <div className="matrix-border bg-card overflow-hidden">
          <div className="overflow-auto max-h-[60vh]">
            {filteredLogs.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-xs">NO LOGS FOUND</div>
            ) : (
              <table className="w-full text-xs font-mono">
                <thead className="sticky top-0 bg-card">
                  <tr className="border-b border-border">
                    <th className="text-left px-3 py-2 text-muted-foreground tracking-widest">STATUS</th>
                    <th className="text-left px-3 py-2 text-muted-foreground tracking-widest">OPERATIVE</th>
                    <th className="text-left px-3 py-2 text-muted-foreground tracking-widest">IP ADDRESS</th>
                    <th className="text-left px-3 py-2 text-muted-foreground tracking-widest">CLEARANCE</th>
                    <th className="text-left px-3 py-2 text-muted-foreground tracking-widest">TIMESTAMP</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.map(log => (
                    <tr key={log.id} className="border-b border-border/30 hover:bg-primary/5 transition-colors">
                      <td className="px-3 py-2">
                        <span className={`text-[10px] tracking-wider ${log.success ? "text-primary" : "text-destructive"}`}>
                          {log.success ? "✓ AUTH" : "✗ DENY"}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-foreground">{log.username}</td>
                      <td className="px-3 py-2 text-muted-foreground">{log.ip}</td>
                      <td className="px-3 py-2 text-muted-foreground">{log.role || "—"}</td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {new Date(log.createdAt).toLocaleString("en-US", {
                          month: "2-digit", day: "2-digit",
                          hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
