import { useEffect, useState } from "react";

interface GitCommit {
  hash: string;
  subject: string;
  date: string;
  author: string;
}

interface ChangedFile {
  file: string;
  status: string;
  error?: string;
}

interface EmergencyRevertModalProps {
  onClose: () => void;
}

export default function EmergencyRevertModal({ onClose }: EmergencyRevertModalProps) {
  const [commits, setCommits] = useState<GitCommit[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [preview, setPreview] = useState<string[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [reverting, setReverting] = useState(false);
  const [results, setResults] = useState<ChangedFile[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/filesystem/git-log")
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setCommits(data);
        else setError("Failed to load commit history.");
      })
      .catch(() => setError("Failed to connect to filesystem API."))
      .finally(() => setLoading(false));
  }, []);

  async function loadPreview(hash: string) {
    setSelected(hash);
    setPreviewLoading(true);
    setPreview([]);
    setResults(null);
    try {
      const r = await fetch(`/api/filesystem/git-diff?commit=${hash}`);
      const d = await r.json();
      setPreview(d.changedFiles ?? []);
    } catch {
      setPreview([]);
    }
    setPreviewLoading(false);
  }

  async function doRevert() {
    if (!selected) return;
    setReverting(true);
    setError("");
    try {
      const r = await fetch("/api/filesystem/revert-to-commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commit: selected }),
      });
      const d = await r.json();
      if (d.error) {
        setError(d.error);
      } else {
        setResults(d.results ?? []);
      }
    } catch (e) {
      setError("Revert failed: " + (e as Error).message);
    }
    setReverting(false);
  }

  const selectedCommit = commits.find(c => c.hash === selected);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80" onClick={onClose}>
      <div
        className="relative matrix-border bg-background w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3 border-b border-border flex-shrink-0">
          <div>
            <div className="text-destructive text-xs tracking-widest font-bold terminal-glow">⚠ EMERGENCY REVERT</div>
            <div className="text-muted-foreground text-[10px] mt-0.5">Restore workspace to a previous checkpoint</div>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-primary text-xs">✕ CLOSE</button>
        </div>

        <div className="flex flex-1 overflow-hidden">
          <div className="w-1/2 border-r border-border overflow-y-auto p-3 space-y-1">
            <div className="text-[10px] text-muted-foreground tracking-widest uppercase mb-2">Select Checkpoint</div>
            {loading && (
              <div className="text-muted-foreground text-[10px] font-mono">&gt; Loading commits...</div>
            )}
            {!loading && commits.length === 0 && (
              <div className="text-destructive text-[10px]">{error || "No commits found."}</div>
            )}
            {commits.map((c, i) => (
              <button
                key={c.hash}
                onClick={() => loadPreview(c.hash)}
                className={`w-full text-left px-3 py-2 text-[10px] font-mono border transition-colors ${
                  selected === c.hash
                    ? "border-destructive bg-destructive/10 text-destructive"
                    : "border-border hover:border-primary/50 text-muted-foreground hover:text-primary"
                }`}
              >
                <div className="flex items-center gap-2">
                  {i === 0 && <span className="text-primary text-[8px] tracking-widest">LATEST</span>}
                  <span className="text-[10px] opacity-70">{c.hash.slice(0, 8)}</span>
                </div>
                <div className="truncate mt-0.5">{c.subject}</div>
                <div className="text-[9px] opacity-50 mt-0.5">{new Date(c.date).toLocaleString()}</div>
              </button>
            ))}
          </div>

          <div className="w-1/2 overflow-y-auto p-3 flex flex-col gap-3">
            {!selected && (
              <div className="text-muted-foreground text-[10px] font-mono mt-4 text-center">
                ← Select a checkpoint to preview
              </div>
            )}

            {selected && (
              <>
                <div className="matrix-border bg-card p-3">
                  <div className="text-[10px] text-destructive tracking-widest mb-1">SELECTED CHECKPOINT</div>
                  <div className="text-primary text-[10px] font-mono">{selectedCommit?.hash.slice(0, 12)}</div>
                  <div className="text-muted-foreground text-[10px] mt-1">{selectedCommit?.subject}</div>
                  <div className="text-muted-foreground text-[9px] mt-0.5">{selectedCommit?.date ? new Date(selectedCommit.date).toLocaleString() : ""}</div>
                </div>

                <div>
                  <div className="text-[10px] text-muted-foreground tracking-widest mb-1 uppercase">Files that will be restored:</div>
                  {previewLoading && <div className="text-muted-foreground text-[10px] font-mono">&gt; Loading diff...</div>}
                  {!previewLoading && preview.length === 0 && !results && (
                    <div className="text-muted-foreground text-[10px]">No changes detected against HEAD</div>
                  )}
                  {preview.length > 0 && !results && (
                    <div className="space-y-0.5 max-h-40 overflow-y-auto">
                      {preview.map(f => (
                        <div key={f} className="text-[10px] font-mono text-yellow-400/80 px-2 py-0.5 bg-yellow-400/5">
                          ~ {f}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {results && (
                  <div>
                    <div className="text-[10px] text-primary tracking-widest mb-1">REVERT RESULTS:</div>
                    <div className="space-y-0.5 max-h-40 overflow-y-auto">
                      {results.map(r => (
                        <div key={r.file} className={`text-[10px] font-mono px-2 py-0.5 ${r.status === "restored" ? "text-primary/80 bg-primary/5" : r.status.includes("skip") ? "text-muted-foreground" : "text-destructive/80 bg-destructive/5"}`}>
                          {r.status === "restored" ? "✓" : r.status.includes("delet") ? "✕" : "⚠"} {r.file}
                          {r.error && <span className="ml-2 opacity-60">({r.error})</span>}
                        </div>
                      ))}
                    </div>
                    <div className="text-primary text-[10px] mt-2 font-mono">
                      &gt; Revert complete. The app will hot-reload automatically.
                    </div>
                  </div>
                )}

                {error && (
                  <div className="text-destructive text-[10px] font-mono matrix-border p-2 bg-destructive/5">
                    ⚠ {error}
                  </div>
                )}

                {!results && (
                  <button
                    onClick={doRevert}
                    disabled={reverting || preview.length === 0}
                    className="bg-destructive/15 border border-destructive text-destructive hover:bg-destructive/25 disabled:opacity-40 disabled:cursor-not-allowed transition-colors px-4 py-2 text-xs font-mono tracking-widest uppercase w-full"
                  >
                    {reverting ? "REVERTING..." : `⚠ RESTORE TO THIS CHECKPOINT (${preview.length} file${preview.length !== 1 ? "s" : ""})`}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
