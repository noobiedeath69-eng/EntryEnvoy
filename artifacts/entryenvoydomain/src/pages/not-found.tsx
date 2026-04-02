import { Link } from "wouter";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-center">
        <div className="text-primary text-6xl font-bold terminal-glow mb-4">404</div>
        <div className="text-muted-foreground text-xs tracking-widest mb-6">SIGNAL NOT FOUND — COORDINATE DOES NOT EXIST IN THIS DOMAIN</div>
        <Link href="/" className="text-primary border border-primary/50 hover:bg-primary/10 px-4 py-2 text-xs tracking-widest uppercase transition-colors">
          RETURN TO BASE
        </Link>
      </div>
    </div>
  );
}
