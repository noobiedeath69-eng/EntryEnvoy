import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";

interface BotResponseConfig {
  id: number;
  key: string;
  value: string;
  label: string | null;
  updatedAt: string;
}

const CONFIG_LABELS: Record<string, string> = {
  welcome_message: "Initial Greeting",
  phase1_message: "Phase 1: Codename Request",
  phase2_message: "Phase 2: Division Options",
  phase3_message: "Phase 3: Confirmation",
  success_message: "Enlistment Success",
  ai_system_prompt: "AI System Prompt (Inquiry Responses)",
  lore_preamble: "Lore Response Preamble",
  rejection_message: "Enlistment Rejection",
};

export default function Configuration() {
  const { isSentinel } = useAuth();
  const [configs, setConfigs] = useState<BotResponseConfig[]>([]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    fetch("/api/config/responses")
      .then(r => r.json())
      .then((data: BotResponseConfig[]) => {
        setConfigs(data);
        const e: Record<string, string> = {};
        data.forEach(c => { e[c.key] = c.value; });
        setEdits(e);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function saveAll() {
    if (!isSentinel) return;
    setSaving(true);
    setFeedback("");
    try {
      const updates = Object.entries(edits).map(([key, value]) => ({ key, value }));
      const resp = await fetch("/api/config/responses", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      if (!resp.ok) throw new Error("Failed");
      setFeedback("> CONFIGURATION SAVED SUCCESSFULLY.");
    } catch {
      setFeedback("> ERROR: SAVE FAILED.");
    }
    setSaving(false);
  }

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

  return (
    <div className="p-6">
      <div className="mb-6">
        <div className="text-muted-foreground text-xs tracking-widest uppercase mb-1">SENTINEL ONLY</div>
        <h1 className="text-primary text-2xl font-bold terminal-glow tracking-widest">CONFIGURATION</h1>
        <div className="text-muted-foreground text-xs mt-1">Bot response templates and system configuration</div>
      </div>

      <div className="mb-6 matrix-border bg-card p-4 text-xs font-mono text-muted-foreground space-y-1">
        <div className="text-primary text-[10px] tracking-widest mb-2">OPTION SYNTAX REFERENCE</div>
        <div>&gt; Use <code className="text-primary bg-background px-1">!Option! OptionName</code> markers to define enlistment division options</div>
        <div>&gt; Each option must start on its own line with the marker prefix</div>
        <div>&gt; Example: <code className="text-primary bg-background px-1">!Option! Infantry Division</code></div>
        <div>&gt; The bot parses these to create role selection menus automatically</div>
      </div>

      {loading ? (
        <div className="text-muted-foreground text-xs font-mono tracking-widest">&gt; LOADING CONFIGURATION<span className="typing-dots" /></div>
      ) : (
        <div className="space-y-4">
          {configs.map(config => (
            <div key={config.key} className="matrix-border bg-card p-4">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <div className="text-primary text-xs tracking-wider">{config.label || CONFIG_LABELS[config.key] || config.key}</div>
                  <div className="text-muted-foreground text-[10px] tracking-widest font-mono">{config.key}</div>
                </div>
                <div className="text-muted-foreground text-[10px]">
                  Updated: {new Date(config.updatedAt).toLocaleDateString()}
                </div>
              </div>
              <textarea
                value={edits[config.key] ?? ""}
                onChange={e => setEdits(prev => ({ ...prev, [config.key]: e.target.value }))}
                rows={config.key.includes("prompt") || config.key.includes("message") ? 6 : 3}
                className="w-full bg-background border border-border text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none px-3 py-2 text-xs font-mono resize-y"
              />
            </div>
          ))}

          {configs.length === 0 && (
            <div className="matrix-border bg-card p-8 text-center">
              <div className="text-muted-foreground text-xs tracking-widest">NO CONFIGURATIONS FOUND</div>
              <div className="text-muted-foreground/60 text-[10px] mt-2">Configs are seeded on first bot run</div>
            </div>
          )}

          {configs.length > 0 && (
            <div className="flex items-center gap-4">
              <button
                onClick={saveAll}
                disabled={saving}
                className="bg-primary/10 border border-primary text-primary hover:bg-primary/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors px-4 py-2 text-xs font-mono tracking-widest uppercase"
              >
                {saving ? "SAVING..." : "SAVE ALL CHANGES"}
              </button>
              {feedback && (
                <span className={`text-xs font-mono ${feedback.includes("ERROR") ? "text-destructive" : "text-primary"}`}>
                  {feedback}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
