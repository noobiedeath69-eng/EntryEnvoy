import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";

interface BotResponseConfig {
  id: number;
  key: string;
  value: string;
  label: string | null;
  updatedAt: string;
}

interface Guild {
  id: string;
  name: string;
}

interface ClassRoleMapping {
  id?: number;
  guildId: string;
  optionName: string;
  roleId: string;
  roleName: string | null;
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

function parseOptions(phase2: string): string[] {
  return phase2
    .split("\n")
    .map(l => l.trim())
    .filter(l => /^!Option!\s+/i.test(l))
    .map(l => l.replace(/^!Option!\s+/i, "").trim());
}

export default function Configuration() {
  const { isSentinel } = useAuth();
  const [configs, setConfigs] = useState<BotResponseConfig[]>([]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [guilds, setGuilds] = useState<Guild[]>([]);
  const [selectedGuild, setSelectedGuild] = useState<string>("");
  const [roleMappings, setRoleMappings] = useState<Record<string, string>>({});
  const [roleNameEdits, setRoleNameEdits] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingRoles, setSavingRoles] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [roleFeedback, setRoleFeedback] = useState("");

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

    fetch("/api/bot/guilds")
      .then(r => r.json())
      .then((data: Guild[]) => {
        setGuilds(data);
        if (data.length > 0) {
          setSelectedGuild(data[0].id);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedGuild) return;
    fetch(`/api/config/role-mappings?guildId=${selectedGuild}`)
      .then(r => r.json())
      .then((data: ClassRoleMapping[]) => {
        const rm: Record<string, string> = {};
        const rn: Record<string, string> = {};
        data.forEach(m => {
          rm[m.optionName] = m.roleId;
          rn[m.optionName] = m.roleName ?? "";
        });
        setRoleMappings(rm);
        setRoleNameEdits(rn);
      })
      .catch(() => {});
  }, [selectedGuild]);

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

  async function saveRoleMappings() {
    if (!isSentinel || !selectedGuild) return;
    setSavingRoles(true);
    setRoleFeedback("");

    const options = parseOptions(edits["phase2_message"] ?? "");
    const mappings = options.map(opt => ({
      guildId: selectedGuild,
      optionName: opt,
      roleId: roleMappings[opt] ?? "",
      roleName: roleNameEdits[opt] ?? opt,
    }));

    try {
      const resp = await fetch("/api/config/role-mappings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mappings),
      });
      if (!resp.ok) throw new Error("Failed");
      setRoleFeedback("> ROLE MAPPINGS SAVED SUCCESSFULLY.");
    } catch {
      setRoleFeedback("> ERROR: SAVE FAILED.");
    }
    setSavingRoles(false);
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

  const currentOptions = parseOptions(edits["phase2_message"] ?? "");

  return (
    <div className="p-6 space-y-8">
      <div className="mb-6">
        <div className="text-muted-foreground text-xs tracking-widest uppercase mb-1">SENTINEL ONLY</div>
        <h1 className="text-primary text-2xl font-bold terminal-glow tracking-widest">CONFIGURATION</h1>
        <div className="text-muted-foreground text-xs mt-1">Bot response templates and system configuration</div>
      </div>

      <div className="matrix-border bg-card p-4 text-xs font-mono text-muted-foreground space-y-1">
        <div className="text-primary text-[10px] tracking-widest mb-2">OPTION SYNTAX REFERENCE</div>
        <div>&gt; Use <code className="text-primary bg-background px-1">!Option! OptionName</code> markers to define enlistment division options</div>
        <div>&gt; Each option must start on its own line with the marker prefix</div>
        <div>&gt; Example: <code className="text-primary bg-background px-1">!Option! Infantry Division</code></div>
        <div>&gt; Map each option to a Discord Role ID in the Role Mappings section below</div>
      </div>

      {loading ? (
        <div className="text-muted-foreground text-xs font-mono tracking-widest">&gt; LOADING CONFIGURATION<span className="typing-dots" /></div>
      ) : (
        <>
          <div className="space-y-4">
            <div className="text-primary text-xs tracking-widest border-b border-border pb-2 uppercase">
              ◇ Response Templates
            </div>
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
              </div>
            )}

            {configs.length > 0 && (
              <div className="flex items-center gap-4">
                <button
                  onClick={saveAll}
                  disabled={saving}
                  className="bg-primary/10 border border-primary text-primary hover:bg-primary/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors px-4 py-2 text-xs font-mono tracking-widest uppercase"
                >
                  {saving ? "SAVING..." : "SAVE RESPONSE TEMPLATES"}
                </button>
                {feedback && (
                  <span className={`text-xs font-mono ${feedback.includes("ERROR") ? "text-destructive" : "text-primary"}`}>
                    {feedback}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="text-primary text-xs tracking-widest border-b border-border pb-2 uppercase">
              ◇ Division → Role Mappings
            </div>

            <div className="text-muted-foreground text-[10px] font-mono tracking-wider">
              Map each !Option! division to a Discord Role ID. When a user selects that division during enlistment, they receive the mapped role.
            </div>

            {guilds.length > 1 && (
              <div>
                <label className="block text-xs text-muted-foreground tracking-widest mb-1">SELECT SERVER</label>
                <select
                  value={selectedGuild}
                  onChange={e => setSelectedGuild(e.target.value)}
                  className="bg-background border border-border text-primary text-xs px-3 py-2 font-mono"
                >
                  {guilds.map(g => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>
            )}

            {guilds.length > 0 && (
              <div className="text-muted-foreground text-[10px] font-mono">
                Guild: <span className="text-primary">{guilds.find(g => g.id === selectedGuild)?.name ?? selectedGuild}</span>
                {" "}— To find a Role ID: right-click a role in Discord → Copy Role ID (Developer Mode must be enabled)
              </div>
            )}

            {currentOptions.length === 0 ? (
              <div className="matrix-border bg-card p-4 text-center text-muted-foreground text-xs">
                No <code className="text-primary">!Option!</code> lines found in Phase 2 — add some above and save first.
              </div>
            ) : (
              <div className="space-y-3">
                {currentOptions.map(opt => (
                  <div key={opt} className="matrix-border bg-card p-4">
                    <div className="text-primary text-xs tracking-wider mb-3 flex items-center gap-2">
                      <span className="text-muted-foreground">!Option!</span> {opt}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] text-muted-foreground tracking-widest mb-1 uppercase">
                          Discord Role ID
                        </label>
                        <input
                          type="text"
                          value={roleMappings[opt] ?? ""}
                          onChange={e => setRoleMappings(prev => ({ ...prev, [opt]: e.target.value }))}
                          className="w-full bg-background border border-border text-primary placeholder:text-muted-foreground focus:border-primary focus:outline-none px-3 py-2 text-xs font-mono"
                          placeholder="e.g. 1234567890123456789"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-muted-foreground tracking-widest mb-1 uppercase">
                          Role Name (display only)
                        </label>
                        <input
                          type="text"
                          value={roleNameEdits[opt] ?? ""}
                          onChange={e => setRoleNameEdits(prev => ({ ...prev, [opt]: e.target.value }))}
                          className="w-full bg-background border border-border text-primary placeholder:text-muted-foreground focus:border-primary focus:outline-none px-3 py-2 text-xs font-mono"
                          placeholder={opt}
                        />
                      </div>
                    </div>
                    {!roleMappings[opt] && (
                      <div className="text-muted-foreground/60 text-[10px] mt-2">
                        ⚠ No role mapped — selecting this option will not assign a role
                      </div>
                    )}
                    {roleMappings[opt] && (
                      <div className="text-primary/70 text-[10px] mt-2">
                        ✓ Will assign role ID {roleMappings[opt]}
                      </div>
                    )}
                  </div>
                ))}

                <div className="flex items-center gap-4">
                  <button
                    onClick={saveRoleMappings}
                    disabled={savingRoles || !selectedGuild}
                    className="bg-primary/10 border border-primary text-primary hover:bg-primary/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors px-4 py-2 text-xs font-mono tracking-widest uppercase"
                  >
                    {savingRoles ? "SAVING..." : "SAVE ROLE MAPPINGS"}
                  </button>
                  {roleFeedback && (
                    <span className={`text-xs font-mono ${roleFeedback.includes("ERROR") ? "text-destructive" : "text-primary"}`}>
                      {roleFeedback}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
