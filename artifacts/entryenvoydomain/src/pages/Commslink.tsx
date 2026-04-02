import { useEffect, useState } from "react";

interface Guild {
  id: string;
  name: string;
  icon: string | null;
}

interface Channel {
  id: string;
  name: string;
  type: number;
}

interface Member {
  user?: { id: string; username: string; avatar: string | null };
  nick?: string;
}

interface Enlistment {
  id: number;
  userId: string;
  username: string;
  codename: string;
  division: string;
  enlistedAt: string;
}

export default function Commslink() {
  const [guilds, setGuilds] = useState<Guild[]>([]);
  const [selectedGuild, setSelectedGuild] = useState<string>("");
  const [channels, setChannels] = useState<Channel[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<string>("");
  const [members, setMembers] = useState<Member[]>([]);
  const [msgContent, setMsgContent] = useState("");
  const [dmUserId, setDmUserId] = useState("");
  const [dmContent, setDmContent] = useState("");
  const [enlistments, setEnlistments] = useState<Enlistment[]>([]);
  const [botStatus, setBotStatus] = useState<{ online: boolean; username?: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [activeTab, setActiveTab] = useState<"broadcast" | "dm" | "enlistments">("enlistments");

  useEffect(() => {
    fetch("/api/bot/status").then(r => r.json()).then(setBotStatus).catch(() => {});
    fetch("/api/bot/guilds").then(r => r.json()).then(setGuilds).catch(() => {});
    fetch("/api/bot/enlistments").then(r => r.json()).then(setEnlistments).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedGuild) return;
    fetch(`/api/bot/guilds/${selectedGuild}/channels`).then(r => r.json()).then((data: Channel[]) => {
      setChannels(data.filter(c => c.type === 0));
      setSelectedChannel("");
    }).catch(() => {});
    fetch(`/api/bot/guilds/${selectedGuild}/members`).then(r => r.json()).then(setMembers).catch(() => {});
  }, [selectedGuild]);

  async function sendChannelMsg() {
    if (!selectedChannel || !msgContent.trim()) return;
    setSending(true);
    setFeedback("");
    try {
      const resp = await fetch(`/api/bot/guilds/${selectedGuild}/channels/${selectedChannel}/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: msgContent }),
      });
      if (!resp.ok) throw new Error("Failed");
      setFeedback("> MESSAGE TRANSMITTED SUCCESSFULLY.");
      setMsgContent("");
    } catch {
      setFeedback("> ERROR: TRANSMISSION FAILED.");
    }
    setSending(false);
  }

  async function sendDM() {
    if (!dmUserId.trim() || !dmContent.trim()) return;
    setSending(true);
    setFeedback("");
    try {
      const resp = await fetch(`/api/bot/dm/${dmUserId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: dmContent }),
      });
      if (!resp.ok) throw new Error("Failed");
      setFeedback("> DIRECT COMMUNICATION TRANSMITTED.");
      setDmContent("");
    } catch {
      setFeedback("> ERROR: DM TRANSMISSION FAILED.");
    }
    setSending(false);
  }

  const textChannels = channels.filter(c => c.type === 0);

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
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`text-xs tracking-widest uppercase px-3 py-1 transition-colors ${
              activeTab === tab
                ? "text-primary border border-primary/50 bg-primary/10"
                : "text-muted-foreground hover:text-primary"
            }`}
          >
            {tab === "enlistments" ? "ENLISTMENT ROSTER" : tab === "broadcast" ? "BROADCAST" : "DIRECT MESSAGE"}
          </button>
        ))}
      </div>

      {activeTab === "enlistments" && (
        <div className="matrix-border bg-card overflow-hidden">
          <div className="p-3 border-b border-border text-xs text-muted-foreground tracking-widest">
            ENLISTED OPERATIVES ({enlistments.length})
          </div>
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
        <div className="space-y-4 max-w-2xl">
          <div className="space-y-3">
            <div>
              <label className="block text-xs text-muted-foreground tracking-widest mb-1">SELECT SERVER</label>
              <select
                value={selectedGuild}
                onChange={e => setSelectedGuild(e.target.value)}
                className="w-full bg-background border border-border text-primary text-xs px-3 py-2 font-mono"
              >
                <option value="">-- SELECT GUILD --</option>
                {guilds.map(g => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>

            {selectedGuild && (
              <div>
                <label className="block text-xs text-muted-foreground tracking-widest mb-1">SELECT CHANNEL</label>
                <select
                  value={selectedChannel}
                  onChange={e => setSelectedChannel(e.target.value)}
                  className="w-full bg-background border border-border text-primary text-xs px-3 py-2 font-mono"
                >
                  <option value="">-- SELECT CHANNEL --</option>
                  {textChannels.map(c => (
                    <option key={c.id} value={c.id}>#{c.name}</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs text-muted-foreground tracking-widest mb-1">MESSAGE CONTENT</label>
              <textarea
                value={msgContent}
                onChange={e => setMsgContent(e.target.value)}
                rows={4}
                className="w-full bg-background border border-border text-primary placeholder:text-muted-foreground focus:border-primary focus:outline-none px-3 py-2 text-xs font-mono resize-none"
                placeholder="Enter broadcast message..."
              />
            </div>

            <button
              onClick={sendChannelMsg}
              disabled={sending || !selectedChannel || !msgContent.trim()}
              className="bg-primary/10 border border-primary text-primary hover:bg-primary/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors px-4 py-2 text-xs font-mono tracking-widest uppercase"
            >
              {sending ? "TRANSMITTING..." : "BROADCAST MESSAGE"}
            </button>
          </div>

          {feedback && (
            <div className={`text-xs font-mono tracking-wider ${feedback.includes("ERROR") ? "text-destructive" : "text-primary"}`}>
              {feedback}
            </div>
          )}
        </div>
      )}

      {activeTab === "dm" && (
        <div className="space-y-4 max-w-2xl">
          <div className="space-y-3">
            <div>
              <label className="block text-xs text-muted-foreground tracking-widest mb-1">TARGET USER ID</label>
              <input
                type="text"
                value={dmUserId}
                onChange={e => setDmUserId(e.target.value)}
                className="w-full bg-background border border-border text-primary placeholder:text-muted-foreground focus:border-primary focus:outline-none px-3 py-2 text-xs font-mono"
                placeholder="Discord User ID (e.g. 1234567890)"
              />
            </div>

            <div>
              <label className="block text-xs text-muted-foreground tracking-widest mb-1">MESSAGE CONTENT</label>
              <textarea
                value={dmContent}
                onChange={e => setDmContent(e.target.value)}
                rows={4}
                className="w-full bg-background border border-border text-primary placeholder:text-muted-foreground focus:border-primary focus:outline-none px-3 py-2 text-xs font-mono resize-none"
                placeholder="Enter direct message content..."
              />
            </div>

            <button
              onClick={sendDM}
              disabled={sending || !dmUserId.trim() || !dmContent.trim()}
              className="bg-primary/10 border border-primary text-primary hover:bg-primary/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors px-4 py-2 text-xs font-mono tracking-widest uppercase"
            >
              {sending ? "TRANSMITTING..." : "SEND DIRECT MESSAGE"}
            </button>
          </div>

          {feedback && (
            <div className={`text-xs font-mono tracking-wider ${feedback.includes("ERROR") ? "text-destructive" : "text-primary"}`}>
              {feedback}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
