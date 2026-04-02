import { useEffect, useState } from "react";

interface LoreDoc {
  id: number;
  title: string;
  url: string;
  createdAt: string;
}

export default function LoreDatabanks() {
  const [docs, setDocs] = useState<LoreDoc[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/lore")
      .then(r => r.json())
      .then(setDocs)
      .catch(() => setDocs([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-6">
      <div className="mb-6">
        <div className="text-muted-foreground text-xs tracking-widest uppercase mb-1">KNOWLEDGE BASE</div>
        <h1 className="text-primary text-2xl font-bold terminal-glow tracking-widest">LORE DATABANKS</h1>
        <div className="text-muted-foreground text-xs mt-1">Indexed lore documents for BEACON-2 AI responses</div>
      </div>

      {loading ? (
        <div className="text-muted-foreground text-xs font-mono tracking-widest">
          &gt; SCANNING DATABANKS<span className="typing-dots" />
        </div>
      ) : docs.length === 0 ? (
        <div className="matrix-border bg-card p-8 text-center">
          <div className="text-muted-foreground text-xs tracking-widest">NO LORE DOCUMENTS INDEXED</div>
          <div className="text-muted-foreground/60 text-[10px] mt-2">
            Lore documents are loaded by the Discord bot from external sources.
          </div>
        </div>
      ) : (
        <div className="grid gap-3">
          {docs.map(doc => (
            <div key={doc.id} className="matrix-border bg-card p-4 hover:border-primary/40 transition-colors">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="text-primary text-sm font-mono tracking-wider truncate">{doc.title}</div>
                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground text-[10px] tracking-wider hover:text-primary transition-colors truncate block"
                  >
                    {doc.url}
                  </a>
                </div>
                <div className="text-muted-foreground text-[10px] flex-shrink-0">
                  {new Date(doc.createdAt).toLocaleDateString()}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-6 text-muted-foreground text-[10px] tracking-widest border-t border-border pt-4">
        &gt; {docs.length} DOCUMENTS INDEXED &nbsp;|&nbsp; USE DISCORD COMMAND TO ADD NEW LORE
      </div>
    </div>
  );
}
