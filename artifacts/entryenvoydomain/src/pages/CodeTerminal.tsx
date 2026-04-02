import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";

interface Chat {
  id: number;
  title: string;
  updatedAt: string;
}

interface Message {
  id: number;
  chatId: number;
  role: string;
  content: string;
  attachmentUrl?: string;
  attachmentType?: string;
  attachmentName?: string;
  createdAt: string;
}

export default function CodeTerminal() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChatId, setActiveChatId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadChats();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function loadChats() {
    const resp = await fetch("/api/terminal/chats");
    const data = await resp.json();
    setChats(data);
    if (data.length > 0 && !activeChatId) {
      selectChat(data[0].id);
    }
  }

  async function selectChat(id: number) {
    setActiveChatId(id);
    const resp = await fetch(`/api/terminal/chats/${id}/messages`);
    const data = await resp.json();
    setMessages(data);
  }

  async function newChat() {
    const resp = await fetch("/api/terminal/chats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "New Chat" }),
    });
    const chat = await resp.json();
    setChats(prev => [chat, ...prev]);
    setActiveChatId(chat.id);
    setMessages([]);
  }

  async function deleteChat(id: number, e: React.MouseEvent) {
    e.stopPropagation();
    await fetch(`/api/terminal/chats/${id}`, { method: "DELETE" });
    setChats(prev => prev.filter(c => c.id !== id));
    if (activeChatId === id) {
      setActiveChatId(null);
      setMessages([]);
    }
  }

  async function sendMessage() {
    if (!activeChatId) return;
    if (!input.trim() && !file) return;
    setSending(true);

    const formData = new FormData();
    if (input.trim()) formData.append("content", input);
    if (file) formData.append("attachment", file);

    const userMsg: Message = {
      id: Date.now(),
      chatId: activeChatId,
      role: "user",
      content: input || (file ? `[Attached: ${file.name}]` : ""),
      createdAt: new Date().toISOString(),
    };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setFile(null);
    if (fileRef.current) fileRef.current.value = "";

    const thinkingMsg: Message = {
      id: Date.now() + 1,
      chatId: activeChatId,
      role: "assistant",
      content: "__THINKING__",
      createdAt: new Date().toISOString(),
    };
    setMessages(prev => [...prev, thinkingMsg]);

    try {
      const resp = await fetch(`/api/terminal/chats/${activeChatId}/send`, {
        method: "POST",
        body: formData,
      });
      const assistantMsg: Message = await resp.json();
      setMessages(prev => prev.filter(m => m.content !== "__THINKING__").concat(assistantMsg));
      setChats(prev => prev.map(c => c.id === activeChatId ? { ...c, title: assistantMsg.content.slice(0, 30) || c.title } : c));
      await loadChats();
    } catch {
      setMessages(prev => prev.filter(m => m.content !== "__THINKING__"));
      setMessages(prev => [...prev, {
        id: Date.now() + 2,
        chatId: activeChatId,
        role: "assistant",
        content: "ERROR: Failed to reach AI core.",
        createdAt: new Date().toISOString(),
      }]);
    }
    setSending(false);
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <div className="flex h-screen">
      <div className="w-48 flex-shrink-0 border-r border-border bg-sidebar flex flex-col">
        <div className="p-3 border-b border-border">
          <button
            onClick={newChat}
            className="w-full text-xs text-primary border border-primary/50 hover:bg-primary/10 py-1.5 tracking-widest uppercase transition-colors"
          >
            + NEW CHAT
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {chats.map(chat => (
            <div
              key={chat.id}
              onClick={() => selectChat(chat.id)}
              className={`px-3 py-2 cursor-pointer text-[10px] font-mono flex items-center justify-between group transition-colors ${
                activeChatId === chat.id
                  ? "bg-primary/15 text-primary border-l-2 border-primary"
                  : "text-muted-foreground hover:text-primary hover:bg-primary/5 border-l-2 border-transparent"
              }`}
            >
              <span className="truncate flex-1">{chat.title}</span>
              <button
                onClick={(e) => deleteChat(chat.id, e)}
                className="opacity-0 group-hover:opacity-100 text-destructive/70 hover:text-destructive ml-1 flex-shrink-0 transition-opacity"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="border-b border-border px-4 py-3">
          <div className="text-primary text-xs font-bold tracking-widest terminal-glow">◆ BEACON-2 CODE TERMINAL</div>
          <div className="text-muted-foreground text-[10px]">AI-powered coding interface — no restrictions</div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 && (
            <div className="text-center py-12">
              <div className="text-primary text-4xl mb-4">◆</div>
              <div className="text-muted-foreground text-xs tracking-widest">BEACON-2 CODE TERMINAL READY</div>
              <div className="text-muted-foreground/60 text-[10px] mt-2">Enter a coding task or question to begin</div>
            </div>
          )}

          {messages.map(msg => (
            <div key={msg.id} className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
              <div className={`flex-shrink-0 w-6 h-6 flex items-center justify-center text-[10px] font-bold ${
                msg.role === "user" ? "text-muted-foreground" : "text-primary terminal-glow-sm"
              }`}>
                {msg.role === "user" ? "U" : "AI"}
              </div>
              <div className={`max-w-[80%] ${msg.role === "user" ? "items-end" : "items-start"} flex flex-col gap-1`}>
                {msg.content === "__THINKING__" ? (
                  <div className="matrix-border bg-card px-4 py-3 text-xs text-muted-foreground tracking-widest">
                    <span className="typing-dots">PROCESSING</span>
                  </div>
                ) : (
                  <div className={`matrix-border px-4 py-3 text-xs font-mono ${
                    msg.role === "user"
                      ? "bg-primary/10 border-primary/30 text-foreground"
                      : "bg-card text-foreground"
                  }`}>
                    {msg.role === "assistant" ? (
                      <ReactMarkdown
                        components={{
                          code: ({ children, className }) => {
                            const isBlock = className?.includes("language-");
                            return isBlock ? (
                              <code className="block bg-background/80 border border-border/50 p-3 mt-2 mb-2 overflow-x-auto text-primary text-[11px] whitespace-pre">
                                {children}
                              </code>
                            ) : (
                              <code className="bg-background/60 px-1 text-primary">{children}</code>
                            );
                          },
                          pre: ({ children }) => <>{children}</>,
                          p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                          h1: ({ children }) => <h1 className="text-primary font-bold mb-2 text-sm tracking-wide">{children}</h1>,
                          h2: ({ children }) => <h2 className="text-primary font-bold mb-1 tracking-wide">{children}</h2>,
                          h3: ({ children }) => <h3 className="text-primary/80 font-bold mb-1">{children}</h3>,
                          ul: ({ children }) => <ul className="list-disc list-inside mb-2 space-y-0.5">{children}</ul>,
                          ol: ({ children }) => <ol className="list-decimal list-inside mb-2 space-y-0.5">{children}</ol>,
                          li: ({ children }) => <li className="text-foreground/90">{children}</li>,
                          strong: ({ children }) => <strong className="text-primary/90">{children}</strong>,
                          em: ({ children }) => <em className="text-foreground/70">{children}</em>,
                        }}
                      >
                        {msg.content}
                      </ReactMarkdown>
                    ) : (
                      <div className="whitespace-pre-wrap">{msg.content}</div>
                    )}
                    {msg.attachmentName && (
                      <div className="mt-2 text-[10px] text-muted-foreground border-t border-border pt-1">
                        📎 {msg.attachmentName}
                      </div>
                    )}
                  </div>
                )}
                <div className="text-[9px] text-muted-foreground/50 px-1">
                  {new Date(msg.createdAt).toLocaleTimeString("en-US", { hour12: false })}
                </div>
              </div>
            </div>
          ))}
          <div ref={endRef} />
        </div>

        <div className="border-t border-border p-4">
          {file && (
            <div className="mb-2 text-[10px] text-primary flex items-center gap-2">
              <span>📎 {file.name}</span>
              <button onClick={() => setFile(null)} className="text-destructive/70 hover:text-destructive">✕</button>
            </div>
          )}
          <div className="flex gap-2">
            <input
              type="file"
              ref={fileRef}
              onChange={e => setFile(e.target.files?.[0] || null)}
              className="hidden"
            />
            <button
              onClick={() => fileRef.current?.click()}
              className="text-muted-foreground hover:text-primary border border-border hover:border-primary/50 px-2 text-xs transition-colors flex-shrink-0"
              title="Attach file"
            >
              📎
            </button>
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={onKey}
              rows={2}
              disabled={!activeChatId || sending}
              className="flex-1 bg-background border border-border text-primary placeholder:text-muted-foreground focus:border-primary focus:outline-none px-3 py-2 text-xs font-mono resize-none"
              placeholder={activeChatId ? "Enter command... (Enter to send, Shift+Enter for newline)" : "Create or select a chat session"}
            />
            <button
              onClick={sendMessage}
              disabled={!activeChatId || sending || (!input.trim() && !file)}
              className="bg-primary/10 border border-primary text-primary hover:bg-primary/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors px-4 text-xs font-mono tracking-widest uppercase flex-shrink-0"
            >
              {sending ? "..." : "SEND"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
