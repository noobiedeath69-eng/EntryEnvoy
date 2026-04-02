import { useState } from "react";
import { useAuth } from "@/context/AuthContext";

export default function Login() {
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [bootLines, setBootLines] = useState<string[]>([]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const lines = [
      "> INITIALIZING BEACON-2 AUTHENTICATION PROTOCOL...",
      "> VERIFYING CREDENTIALS...",
    ];

    for (const line of lines) {
      await new Promise(r => setTimeout(r, 400));
      setBootLines(prev => [...prev, line]);
    }

    const ok = await login(username, password);
    if (!ok) {
      setBootLines(prev => [...prev, "> ACCESS DENIED. CREDENTIALS INVALID."]);
      setError("ACCESS DENIED");
    } else {
      setBootLines(prev => [...prev, "> IDENTITY CONFIRMED. WELCOME, OPERATIVE."]);
    }
    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center relative overflow-hidden">
      <div className="absolute inset-0 scanline pointer-events-none" />

      <div className="absolute inset-0 opacity-5 pointer-events-none select-none overflow-hidden">
        {Array.from({ length: 20 }, (_, i) => (
          <div
            key={i}
            className="text-primary text-xs leading-4 absolute"
            style={{
              left: `${(i * 5) % 100}%`,
              top: `-${Math.random() * 100}%`,
              animation: `matrix-fall ${3 + (i % 4)}s linear infinite`,
              animationDelay: `${i * 0.3}s`,
            }}
          >
            {Array.from({ length: 40 }, () =>
              String.fromCharCode(0x30A0 + Math.floor(Math.random() * 96))
            ).join("\n")}
          </div>
        ))}
      </div>

      <div className="relative z-10 w-full max-w-md px-4">
        <div className="matrix-border bg-card p-8">
          <div className="mb-8 text-center">
            <div className="text-primary text-3xl font-bold terminal-glow mb-2 tracking-widest">
              BEACON-2
            </div>
            <div className="text-muted-foreground text-xs tracking-widest uppercase">
              EntryEnvoy Command System
            </div>
            <div className="mt-4 h-px bg-border" />
          </div>

          <div className="mb-6 text-primary text-xs font-mono space-y-1 min-h-16">
            <div>{"> BEACON-2 ONLINE. AWAITING AUTHENTICATION."}</div>
            {bootLines.map((line, i) => (
              <div key={i} className={line.includes("DENIED") ? "text-destructive" : line.includes("CONFIRMED") ? "text-primary terminal-glow" : "text-muted-foreground"}>
                {line}
              </div>
            ))}
            {loading && <div className="text-muted-foreground typing-dots">&nbsp;</div>}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs text-muted-foreground mb-1 tracking-widest uppercase">
                Operative Designation
              </label>
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                className="w-full bg-background border border-border text-primary placeholder:text-muted-foreground focus:border-primary focus:outline-none px-3 py-2 text-sm font-mono tracking-wider"
                placeholder="SENTINEL / GUEST"
                disabled={loading}
                autoComplete="username"
              />
            </div>

            <div>
              <label className="block text-xs text-muted-foreground mb-1 tracking-widest uppercase">
                Access Code
              </label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full bg-background border border-border text-primary placeholder:text-muted-foreground focus:border-primary focus:outline-none px-3 py-2 text-sm font-mono tracking-wider"
                placeholder="••••••••••••••••••"
                disabled={loading}
                autoComplete="current-password"
              />
            </div>

            {error && (
              <div className="text-destructive text-xs tracking-widest font-mono text-center border border-destructive/30 p-2">
                !! {error} !!
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !username || !password}
              className="w-full bg-primary/10 border border-primary text-primary hover:bg-primary/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors px-4 py-2 text-sm font-mono tracking-widest uppercase"
            >
              {loading ? "AUTHENTICATING..." : "INITIATE AUTHENTICATION"}
            </button>
          </form>

          <div className="mt-6 text-center text-muted-foreground text-[10px] tracking-wider">
            UNAUTHORIZED ACCESS IS A FEDERAL OFFENSE
          </div>
        </div>
      </div>

      <style>{`
        @keyframes matrix-fall {
          from { transform: translateY(-100vh); }
          to { transform: translateY(200vh); }
        }
      `}</style>
    </div>
  );
}
