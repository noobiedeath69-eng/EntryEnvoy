import { useEffect, useMemo, useRef, useState } from "react";

interface Guild { id: string; name: string; icon: string | null; }
interface Channel { id: string; name: string; type: number; }
interface Role { id: string; name: string; color: number; mentionable: boolean; }
interface Member { user?: { id: string; username: string; avatar: string | null }; nick?: string; }
interface Enlistment { id: number; userId: string; username: string; codename: string; division: string; enlistedAt: string; }
interface Attachment { id: string; url: string; proxy_url?: string; filename: string; content_type: string | null; width: number | null; height: number | null; }
interface Embed { image?: { url: string } | null; thumbnail?: { url: string } | null; }
interface ChannelMessage {
  id: string;
  content: string;
  timestamp: string;
  author?: { id: string; username: string; avatar: string | null };
  attachments?: Attachment[];
  embeds?: Embed[];
}

function discordError(status: number | null, body: any, fallback: string): string {
  if (status === 403) return "Missing permissions — bot needs READ MESSAGE HISTORY in this channel.";
  if (status === 401) return "Discord token rejected. Check DISCORD_BOT_TOKEN.";
  if (status === 404) return "Channel not found.";
  const code = body?.details?.code;
  if (code === 50001) return "Missing access to this channel.";
  if (code === 50013) return "Missing READ MESSAGE HISTORY permission.";
  const msg = body?.details?.message || body?.error;
  if (typeof msg === "string" && msg.trim()) return msg;
  return fallback;
}

function roleColor(c: number): string {
  if (!c) return "#00ff41";
  return `#${c.toString(16).padStart(6, "0")}`;
}

function MessageContent({ content }: { content: string }) {
  const formatted = content
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return <span dangerouslySetInnerHTML={{ __html: formatted }} />;
}

function AttachmentView({ attachment }: { attachment: Attachment }) {
  const isImage = attachment.content_type?.startsWith("image/") ||
    /\.(png|jpg|jpeg|gif|webp|svg)$/i.test(attachment.filename);
  if (isImage) {
    return (
      <a href={attachment.url} target="_blank" rel="noopener noreferrer" className="block mt-1">
        <img
          src={attachment.proxy_url || attachment.url}
          alt={attachment.filename}
          className="max-w-xs max-h-48 object-contain border border-border/40 hover:border-primary/50 transition-colors"
          loading="lazy"
          onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
        />
      </a>
    );
  }
  return (
    <a
      href={attachment.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 mt-1 text-[10px] font-mono text-primary/80 hover:text-primary border border-border/40 hover:border-primary/40 px-2 py-1 transition-colors"
    >
      📎 {attachment.filename}
    </a>
  );
}

function MessageList({
  messages,
  loading,
  error,
  onRefresh,
  emptyText = "NO MESSAGES FOUND",
}: {
  messages: ChannelMessage[];
  loading: boolean;
  error: string;
  onRefresh?: () => void;
  emptyText?: string;
}) {
  const bottomRef = useRef<HTMLDivElement>(null);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  return (
    <div className="matrix-border bg-card flex flex-col overflow-hidden" style={{ minHeight: 180, maxHeight: 420 }}>
      <div className="px-3 py-2 border-b border-border flex items-center justify-between flex-shrink-0">
        <div className="text-[10px] text-muted-foreground tracking-widest uppercase">
          {loading ? "SYNCING..." : `${messages.length} MESSAGE${messages.length !== 1 ? "S" : ""}`}
        </div>
        {onRefresh && (
          <button onClick={onRefresh} disabled={loading} className="text-[10px] text-muted-foreground hover:text-primary tracking-widest disabled:opacity-40 transition-colors">
            ↻ REFRESH
          </button>
        )}
      </div>
      <div className="flex-1 overflow-y-auto">
        {error && <div className="p-3 text-destructive text-[10px] font-mono bg-destructive/5 border-b border-border">⚠ {error}</div>}
        {!loading && !error && messages.length === 0 && (
          <div className="p-6 text-center text-muted-foreground text-xs">{emptyText}</div>
        )}
        {loading && messages.length === 0 && (
          <div className="p-6 text-center text-muted-foreground text-xs font-mono">&gt; LOADING<span className="animate-pulse">...</span></div>
        )}
        <div className="divide-y divide-border/30">
          {messages.map(m => (
            <div key={m.id} className="px-3 py-2 hover:bg-primary/5 transition-colors">
              <div className="flex items-baseline justify-between gap-3 mb-0.5">
                <span className="text-xs font-mono text-primary font-semibold">
                  {m.author?.username ?? "UNKNOWN"}
                  <span className="text-muted-foreground/60 font-normal text-[9px] ml-1">#{m.author?.id?.slice(-4) ?? "????"}</span>
                </span>
                <span className="text-[9px] font-mono text-muted-foreground flex-shrink-0">
                  {new Date(m.timestamp).toLocaleString()}
                </span>
              </div>
              {m.content && (
                <div className="text-xs font-mono text-foreground whitespace-pre-wrap break-words leading-relaxed">
                  <MessageContent content={m.content} />
                </div>
              )}
              {m.attachments?.map(a => <AttachmentView key={a.id} attachment={a} />)}
              {m.embeds?.map((e, i) => {
                const imgUrl = e.image?.url || e.thumbnail?.url;
                if (!imgUrl) return null;
                return (
                  <a key={i} href={imgUrl} target="_blank" rel="noopener noreferrer" className="block mt-1">
                    <img
                      src={imgUrl}
                      alt="embed"
                      className="max-w-xs max-h-48 object-contain border border-border/40 hover:border-primary/50 transition-colors"
                      loading="lazy"
                      onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
                    />
                  </a>
                );
              })}
            </div>
          ))}
        </div>
        <div ref={bottomRef} />
      </div>
    </div>
  );
}

function MentionPicker({
  roles,
  members,
  onInsert,
}: {
  roles: Role[];
  members: Member[];
  onInsert: (text: string) => void;
}) {
  const [tab, setTab] = useState<"roles" | "members">("roles");
  const [search, setSearch] = useState("");

  const filteredRoles = roles.filter(r => r.name.toLowerCase().includes(search.toLowerCase()));
  const filteredMembers = members
    .filter(m => m.user)
    .filter(m => {
      const name = m.nick || m.user!.username;
      return name.toLowerCase().includes(search.toLowerCase());
    })
    .sort((a, b) => {
      const na = a.nick || a.user!.username;
      const nb = b.nick || b.user!.username;
      return na < nb ? -1 : 1;
    });

  return (
    <div className="matrix-border bg-card p-3 space-y-2">
      <div className="text-[10px] text-muted-foreground tracking-widest uppercase">INSERT MENTION</div>
      <div className="flex gap-2">
        <button
          onClick={() => setTab("roles")}
          className={`text-[10px] tracking-widest px-2 py-0.5 border transition-colors ${tab === "roles" ? "border-primary text-primary bg-primary/10" : "border-border text-muted-foreground hover:text-primary"}`}
        >
          ROLES ({roles.length})
        </button>
        <button
          onClick={() => setTab("members")}
          className={`text-[10px] tracking-widest px-2 py-0.5 border transition-colors ${tab === "members" ? "border-primary text-primary bg-primary/10" : "border-border text-muted-foreground hover:text-primary"}`}
        >
          MEMBERS ({members.filter(m => m.user).length})
        </button>
        <button
          onClick={() => onInsert("@everyone")}
          className="text-[10px] tracking-widest px-2 py-0.5 border border-border text-muted-foreground hover:text-destructive hover:border-destructive transition-colors ml-auto"
        >
          @everyone
        </button>
        <button
          onClick={() => onInsert("@here")}
          className="text-[10px] tracking-widest px-2 py-0.5 border border-border text-muted-foreground hover:text-destructive hover:border-destructive transition-colors"
        >
          @here
        </button>
      </div>
      <input
        type="text"
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="Search..."
        className="w-full bg-background border border-border text-primary placeholder:text-muted-foreground focus:border-primary focus:outline-none px-2 py-1 text-[10px] font-mono"
      />
      <div className="max-h-28 overflow-y-auto space-y-0.5">
        {tab === "roles" && filteredRoles.map(r => (
          <button
            key={r.id}
            onClick={() => onInsert(`<@&${r.id}>`)}
            className="w-full text-left px-2 py-1 text-[10px] font-mono hover:bg-primary/10 transition-colors flex items-center gap-2"
          >
            <span
              className="w-2 h-2 rounded-full flex-shrink-0 inline-block"
              style={{ backgroundColor: roleColor(r.color) }}
            />
            <span style={{ color: roleColor(r.color) }}>@{r.name}</span>
            {!r.mentionable && <span className="text-muted-foreground/50 text-[9px]">(not mentionable)</span>}
          </button>
        ))}
        {tab === "members" && filteredMembers.map(m => (
          <button
            key={m.user!.id}
            onClick={() => onInsert(`<@${m.user!.id}>`)}
            className="w-full text-left px-2 py-1 text-[10px] font-mono hover:bg-primary/10 transition-colors text-muted-foreground hover:text-primary"
          >
            @{m.nick ? `${m.nick} (${m.user!.username})` : m.user!.username}
          </button>
        ))}
        {tab === "roles" && filteredRoles.length === 0 && (
          <div className="text-muted-foreground/50 text-[10px] px-2 py-2">No roles found</div>
        )}
        {tab === "members" && filteredMembers.length === 0 && (
          <div className="text-muted-foreground/50 text-[10px] px-2 py-2">No members found</div>
        )}
      </div>
    </div>
  );
}

export default function Commslink() {
  const [guilds, setGuilds] = useState<Guild[]>([]);
  const [selectedGuild, setSelectedGuild] = useState<string>("");
  const [channels, setChannels] = useState<Channel[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<string>("");
  const [roles, setRoles] = useState<Role[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [msgContent, setMsgContent] = useState("");
  const [dmUserId, setDmUserId] = useState("");
  const [dmContent, setDmContent] = useState("");
  const [enlistments, setEnlistments] = useState<Enlistment[]>([]);
  const [botStatus, setBotStatus] = useState<{ online: boolean; username?: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [activeTab, setActiveTab] = useState<"broadcast" | "dm" | "enlistments">("enlistments");
  const [showMentionPicker, setShowMentionPicker] = useState(false);
  const [showDmMentionPicker, setShowDmMentionPicker] = useState(false);

  const [channelHistory, setChannelHistory] = useState<ChannelMessage[]>([]);
  const [channelHistoryLoading, setChannelHistoryLoading] = useState(false);
  const [channelHistoryError, setChannelHistoryError] = useState("");
  const [channelLimit, setChannelLimit] = useState(50);

  const [dmHistory, setDmHistory] = useState<ChannelMessage[]>([]);
  const [dmHistoryLoading, setDmHistoryLoading] = useState(false);
  const [dmHistoryError, setDmHistoryError] = useState("");
  const [dmLimit, setDmLimit] = useState(50);

  const broadcastRef = useRef<HTMLTextAreaElement>(null);
  const dmRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    fetch("/api/bot/status").then(r => r.json()).then(setBotStatus).catch(() => {});
    fetch("/api/bot/guilds").then(r => r.json()).then((data: Guild[]) => {
      setGuilds(data);
      if (data.length === 1) setSelectedGuild(data[0].id);
    }).catch(() => {});
    fetch("/api/bot/enlistments").then(r => r.json()).then(setEnlistments).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedGuild) return;
    setChannels([]); setRoles([]); setMembers([]);
    setSelectedChannel(""); setChannelHistory([]);
    fetch(`/api/bot/guilds/${selectedGuild}/channels`).then(r => r.json()).then(setChannels).catch(() => {});
    fetch(`/api/bot/guilds/${selectedGuild}/roles`).then(r => r.json()).then((d: any) => Array.isArray(d) ? setRoles(d) : null).catch(() => {});
    fetch(`/api/bot/guilds/${selectedGuild}/members`).then(r => r.json()).then(setMembers).catch(() => {});
  }, [selectedGuild]);

  const textChannels = useMemo(() => channels.filter(c => c.type === 0), [channels]);
  const sortedMembers = useMemo(() => members.filter(m => m.user).sort((a, b) => {
    const na = a.nick || a.user!.username; const nb = b.nick || b.user!.username;
    return na < nb ? -1 : 1;
  }), [members]);

  async function loadChannelHistory(channelId?: string, limit?: number) {
    const cid = channelId ?? selectedChannel;
    const lim = limit ?? channelLimit;
    if (!selectedGuild || !cid) return;
    setChannelHistoryLoading(true); setChannelHistoryError("");
    try {
      const resp = await fetch(`/api/bot/guilds/${selectedGuild}/channels/${cid}/messages?limit=${lim}`);
      const body = await resp.json().catch(() => null);
      if (!resp.ok) throw new Error(discordError(resp.status, body, body?.error || "Failed to load history"));
      setChannelHistory((body ?? []) as ChannelMessage[]);
    } catch (e) { setChannelHistory([]); setChannelHistoryError((e as Error).message); }
    setChannelHistoryLoading(false);
  }

  async function loadDmHistory(userId?: string, limit?: number) {
    const uid = userId ?? dmUserId;
    const lim = limit ?? dmLimit;
    if (!uid.trim()) return;
    setDmHistoryLoading(true); setDmHistoryError("");
    try {
      const resp = await fetch(`/api/bot/dm/${uid}/messages?limit=${lim}`);
      const body = await resp.json().catch(() => null);
      if (!resp.ok) throw new Error(discordError(resp.status, body, body?.error || "Failed to load DM history"));
      setDmHistory((body ?? []) as ChannelMessage[]);
    } catch (e) { setDmHistory([]); setDmHistoryError((e as Error).message); }
    setDmHistoryLoading(false);
  }

  useEffect(() => {
    if (activeTab !== "broadcast" || !selectedChannel) { setChannelHistory([]); setChannelHistoryError(""); return; }
    void loadChannelHistory(selectedChannel);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, selectedChannel, selectedGuild]);

  useEffect(() => {
    if (activeTab !== "dm" || !dmUserId.trim()) { setDmHistory([]); setDmHistoryError(""); return; }
    void loadDmHistory(dmUserId);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, dmUserId]);

  function insertMention(text: string, ref: React.RefObject<HTMLTextAreaElement | null>, setter: (v: string) => void, current: string) {
    const el = ref.current;
    if (!el) { setter(current + " " + text + " "); return; }
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const next = current.slice(0, start) + text + current.slice(end);
    setter(next);
    setTimeout(() => { el.focus(); el.setSelectionRange(start + text.length, start + text.length); }, 0);
  }

  async function sendChannelMsg() {
    if (!selectedChannel || !msgContent.trim()) return;
    setSending(true); setFeedback("");
    try {
      const resp = await fetch(`/api/bot/guilds/${selectedGuild}/channels/${selectedChannel}/send`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: msgContent }),
      });
      if (!resp.ok) throw new Error("Failed");
      setFeedback("> MESSAGE TRANSMITTED SUCCESSFULLY.");
      setMsgContent("");
      void loadChannelHistory();
    } catch { setFeedback("> ERROR: TRANSMISSION FAILED."); }
    setSending(false);
  }

  async function sendDM() {
    if (!dmUserId.trim() || !dmContent.trim()) return;
    setSending(true); setFeedback("");
    try {
      const resp = await fetch(`/api/bot/dm/${dmUserId}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: dmContent }),
      });
      if (!resp.ok) throw new Error("Failed");
      setFeedback("> DIRECT COMMUNICATION TRANSMITTED.");
      setDmContent("");
      await new Promise(r => setTimeout(r, 800));
      void loadDmHistory();
    } catch { setFeedback("> ERROR: DM TRANSMISSION FAILED."); }
    setSending(false);
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <div className="text-muted-foreground text-xs tracking-widest uppercase mb-1">DISCORD INTERFACE</div>
        <h1 className="text-primary text-2xl font-bold terminal-glow tracking-widest">COMMSLINK</h1>
        <div className="mt-1 text-xs text-muted-foreground">
          BOT STATUS:{" "}
          <span className={botStatus?.online ? "text-primary" : "text-destructive/70"}>
            {botStatus === null ? "QUERYING..." : botStatus?.online ? `ONLINE (${botStatus.username})` : "OFFLINE — DISCORD_BOT_TOKEN NOT SET"}
          </span>
        </div>
      </div>

      <div className="flex gap-2 mb-6 border-b border-border pb-2">
        {(["enlistments", "broadcast", "dm"] as const).map(tab => (
          <button key={tab} onClick={() => { setActiveTab(tab); setFeedback(""); setShowMentionPicker(false); setShowDmMentionPicker(false); }}
            className={`text-xs tracking-widest uppercase px-3 py-1 transition-colors ${activeTab === tab ? "text-primary border border-primary/50 bg-primary/10" : "text-muted-foreground hover:text-primary"}`}>
            {tab === "enlistments" ? "ENLISTMENT ROSTER" : tab === "broadcast" ? "BROADCAST" : "DIRECT MESSAGE"}
          </button>
        ))}
      </div>

      {activeTab === "enlistments" && (
        <div className="matrix-border bg-card overflow-hidden">
          <div className="p-3 border-b border-border text-xs text-muted-foreground tracking-widest">ENLISTED OPERATIVES ({enlistments.length})</div>
          <div className="overflow-auto max-h-96">
            {enlistments.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-xs">NO ENLISTMENTS ON RECORD</div>
            ) : (
              <table className="w-full text-xs font-mono">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left px-3 py-2 text-muted-foreground tracking-widest">USERNAME</th>
                    <th className="text-left px-3 py-2 text-muted-foreground tracking-widest">CODENAME</th>
                    <th className="text-left px-3 py-2 text-muted-foreground tracking-widest">DIVISION</th>
                    <th className="text-left px-3 py-2 text-muted-foreground tracking-widest">DATE</th>
                  </tr>
                </thead>
                <tbody>
                  {enlistments.map(e => (
                    <tr key={e.id} className="border-b border-border/30 hover:bg-primary/5 transition-colors">
                      <td className="px-3 py-2 text-foreground">{e.username}</td>
                      <td className="px-3 py-2 text-primary">{e.codename}</td>
                      <td className="px-3 py-2 text-muted-foreground">{e.division}</td>
                      <td className="px-3 py-2 text-muted-foreground">{new Date(e.enlistedAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {activeTab === "broadcast" && (
        <div className="space-y-4 max-w-4xl">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-2xl">
            <div>
              <label className="block text-xs text-muted-foreground tracking-widest mb-1">SERVER</label>
              <select value={selectedGuild} onChange={e => setSelectedGuild(e.target.value)}
                className="w-full bg-background border border-border text-primary text-xs px-3 py-2 font-mono">
                <option value="">-- SELECT GUILD --</option>
                {guilds.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs text-muted-foreground tracking-widest">CHANNEL</label>
                {selectedChannel && (
                  <div className="flex items-center gap-2">
                    <label className="text-[10px] text-muted-foreground tracking-widest">SHOW</label>
                    <select value={channelLimit} onChange={e => { const lim = Number(e.target.value); setChannelLimit(lim); if (selectedChannel) void loadChannelHistory(selectedChannel, lim); }}
                      className="bg-background border border-border text-primary text-[10px] px-2 py-0.5 font-mono">
                      {[25, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </div>
                )}
              </div>
              <select value={selectedChannel} onChange={e => setSelectedChannel(e.target.value)}
                className="w-full bg-background border border-border text-primary text-xs px-3 py-2 font-mono" disabled={!selectedGuild}>
                <option value="">-- SELECT CHANNEL --</option>
                {textChannels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
              </select>
            </div>
          </div>

          {selectedChannel && (
            <MessageList messages={channelHistory} loading={channelHistoryLoading} error={channelHistoryError} onRefresh={() => loadChannelHistory()} />
          )}

          {selectedChannel && (
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center justify-between">
                <label className="block text-xs text-muted-foreground tracking-widest">BROADCAST MESSAGE</label>
                {selectedGuild && (
                  <button onClick={() => setShowMentionPicker(p => !p)}
                    className={`text-[10px] px-2 py-0.5 border tracking-widest transition-colors ${showMentionPicker ? "border-primary text-primary bg-primary/10" : "border-border text-muted-foreground hover:text-primary"}`}>
                    @ MENTIONS
                  </button>
                )}
              </div>
              {showMentionPicker && selectedGuild && (
                <MentionPicker roles={roles} members={members}
                  onInsert={t => insertMention(t, broadcastRef, setMsgContent, msgContent)} />
              )}
              <textarea ref={broadcastRef} value={msgContent} onChange={e => setMsgContent(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && e.ctrlKey) sendChannelMsg(); }}
                rows={3} className="w-full bg-background border border-border text-primary placeholder:text-muted-foreground focus:border-primary focus:outline-none px-3 py-2 text-xs font-mono resize-none"
                placeholder="Enter message... (Ctrl+Enter to send)" />
              <div className="flex items-center gap-3">
                <button onClick={sendChannelMsg} disabled={sending || !msgContent.trim()}
                  className="bg-primary/10 border border-primary text-primary hover:bg-primary/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors px-4 py-2 text-xs font-mono tracking-widest uppercase">
                  {sending ? "TRANSMITTING..." : "BROADCAST"}
                </button>
                {feedback && <span className={`text-xs font-mono ${feedback.includes("ERROR") ? "text-destructive" : "text-primary"}`}>{feedback}</span>}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === "dm" && (
        <div className="space-y-4 max-w-4xl">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-2xl">
            <div>
              <label className="block text-xs text-muted-foreground tracking-widest mb-1">SERVER (for member list)</label>
              <select value={selectedGuild} onChange={e => setSelectedGuild(e.target.value)}
                className="w-full bg-background border border-border text-primary text-xs px-3 py-2 font-mono">
                <option value="">-- SELECT GUILD --</option>
                {guilds.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs text-muted-foreground tracking-widest">TARGET USER</label>
                {dmUserId && (
                  <div className="flex items-center gap-2">
                    <label className="text-[10px] text-muted-foreground tracking-widest">SHOW</label>
                    <select value={dmLimit} onChange={e => { const lim = Number(e.target.value); setDmLimit(lim); if (dmUserId) void loadDmHistory(dmUserId, lim); }}
                      className="bg-background border border-border text-primary text-[10px] px-2 py-0.5 font-mono">
                      {[25, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </div>
                )}
              </div>
              {sortedMembers.length > 0 ? (
                <select value={dmUserId} onChange={e => setDmUserId(e.target.value)}
                  className="w-full bg-background border border-border text-primary text-xs px-3 py-2 font-mono">
                  <option value="">-- SELECT MEMBER --</option>
                  {sortedMembers.map(m => (
                    <option key={m.user!.id} value={m.user!.id}>
                      {m.nick ? `${m.nick} (${m.user!.username})` : m.user!.username}
                    </option>
                  ))}
                </select>
              ) : (
                <input type="text" value={dmUserId} onChange={e => setDmUserId(e.target.value)}
                  className="w-full bg-background border border-border text-primary placeholder:text-muted-foreground focus:border-primary focus:outline-none px-3 py-2 text-xs font-mono"
                  placeholder="Discord User ID" />
              )}
            </div>
          </div>

          {dmUserId && (
            <MessageList messages={dmHistory} loading={dmHistoryLoading} error={dmHistoryError} onRefresh={() => loadDmHistory()} emptyText="NO DM HISTORY WITH THIS USER" />
          )}

          {dmUserId && (
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center justify-between">
                <label className="block text-xs text-muted-foreground tracking-widest">MESSAGE</label>
                {selectedGuild && (
                  <button onClick={() => setShowDmMentionPicker(p => !p)}
                    className={`text-[10px] px-2 py-0.5 border tracking-widest transition-colors ${showDmMentionPicker ? "border-primary text-primary bg-primary/10" : "border-border text-muted-foreground hover:text-primary"}`}>
                    @ MENTIONS
                  </button>
                )}
              </div>
              {showDmMentionPicker && selectedGuild && (
                <MentionPicker roles={roles} members={members}
                  onInsert={t => insertMention(t, dmRef, setDmContent, dmContent)} />
              )}
              <textarea ref={dmRef} value={dmContent} onChange={e => setDmContent(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && e.ctrlKey) sendDM(); }}
                rows={3} className="w-full bg-background border border-border text-primary placeholder:text-muted-foreground focus:border-primary focus:outline-none px-3 py-2 text-xs font-mono resize-none"
                placeholder="Enter direct message... (Ctrl+Enter to send)" />
              <div className="flex items-center gap-3">
                <button onClick={sendDM} disabled={sending || !dmContent.trim()}
                  className="bg-primary/10 border border-primary text-primary hover:bg-primary/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors px-4 py-2 text-xs font-mono tracking-widest uppercase">
                  {sending ? "TRANSMITTING..." : "SEND DIRECT MESSAGE"}
                </button>
                {feedback && <span className={`text-xs font-mono ${feedback.includes("ERROR") ? "text-destructive" : "text-primary"}`}>{feedback}</span>}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
