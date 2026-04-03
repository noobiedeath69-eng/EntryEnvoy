import { useAuth } from "@/context/AuthContext";
import { useLocation, Link } from "wouter";
import { useState } from "react";
import EmergencyRevertModal from "@/components/EmergencyRevertModal";

const NAV_ITEMS = [
  { path: "/", label: "DASHBOARD", icon: "◈", sentinel: false },
  { path: "/commslink", label: "COMMSLINK", icon: "◉", sentinel: false },
  { path: "/lore", label: "LORE DATABANKS", icon: "◎", sentinel: false },
  { path: "/terminal", label: "CODE TERMINAL", icon: "◆", sentinel: false },
  { path: "/config", label: "CONFIGURATION", icon: "◇", sentinel: true },
  { path: "/logs", label: "ACCESS LOGS", icon: "◈", sentinel: true },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const { role, username, logout, isSentinel } = useAuth();
  const [location] = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [showRevert, setShowRevert] = useState(false);

  const navItems = NAV_ITEMS.filter(item => !item.sentinel || isSentinel);

  return (
    <div className="min-h-screen bg-background flex">
      <aside
        className={`flex-shrink-0 border-r border-border flex flex-col transition-all duration-200 ${collapsed ? "w-12" : "w-56"} bg-sidebar`}
      >
        <div className="flex items-center justify-between px-3 py-4 border-b border-border">
          {!collapsed && (
            <span className="text-primary text-sm font-bold terminal-glow tracking-widest">BEACON-2</span>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="text-muted-foreground hover:text-primary transition-colors text-xs p-1"
          >
            {collapsed ? "▶" : "◀"}
          </button>
        </div>

        {!collapsed && (
          <div className="px-3 py-2 border-b border-border">
            <div className="text-[10px] text-muted-foreground tracking-widest">OPERATIVE</div>
            <div className="text-primary text-xs tracking-wider">{username}</div>
            <div className="text-muted-foreground text-[10px] tracking-widest">[{role}]</div>
          </div>
        )}

        <nav className="flex-1 py-2 space-y-0.5">
          {navItems.map(item => {
            const active = location === item.path;
            return (
              <Link
                key={item.path}
                href={item.path}
                className={`flex items-center gap-2 px-3 py-2 text-xs tracking-wider transition-colors ${
                  active
                    ? "bg-primary/15 text-primary border-l-2 border-primary terminal-glow-sm"
                    : "text-muted-foreground hover:text-primary hover:bg-primary/5 border-l-2 border-transparent"
                }`}
              >
                <span className={active ? "text-primary" : ""}>{item.icon}</span>
                {!collapsed && <span className="uppercase truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-3 space-y-2">
          {isSentinel && (
            <button
              onClick={() => setShowRevert(true)}
              title="Emergency Revert"
              className={`w-full text-destructive/70 hover:text-destructive border border-destructive/30 hover:border-destructive/70 hover:bg-destructive/5 transition-colors text-xs tracking-wider flex items-center gap-2 px-2 py-1.5 ${collapsed ? "justify-center" : ""}`}
            >
              <span>⚠</span>
              {!collapsed && <span className="truncate">EMERGENCY REVERT</span>}
            </button>
          )}
          <button
            onClick={logout}
            className={`w-full text-destructive/70 hover:text-destructive transition-colors text-xs tracking-wider text-left flex items-center gap-2 ${collapsed ? "justify-center" : ""}`}
          >
            <span>✕</span>
            {!collapsed && <span>DISCONNECT</span>}
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-auto relative">
        <div className="absolute inset-0 scanline pointer-events-none z-50" />
        {children}
      </main>

      {showRevert && <EmergencyRevertModal onClose={() => setShowRevert(false)} />}
    </div>
  );
}
