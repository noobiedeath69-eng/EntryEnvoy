import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type AuthRole = "SENTINEL" | "GUEST" | null;

interface AuthContextType {
  role: AuthRole;
  username: string | null;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  isSentinel: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<AuthRole>(null);
  const [username, setUsername] = useState<string | null>(null);

  useEffect(() => {
    const storedRole = sessionStorage.getItem("ee_role") as AuthRole;
    const storedUser = sessionStorage.getItem("ee_user");
    if (storedRole && storedUser) {
      setRole(storedRole);
      setUsername(storedUser);
    }
  }, []);

  async function login(u: string, p: string): Promise<boolean> {
    try {
      const resp = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: u, password: p }),
      });
      if (!resp.ok) return false;
      const data = await resp.json();
      if (data.success) {
        setRole(data.role);
        setUsername(data.username);
        sessionStorage.setItem("ee_role", data.role);
        sessionStorage.setItem("ee_user", data.username);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  function logout() {
    setRole(null);
    setUsername(null);
    sessionStorage.removeItem("ee_role");
    sessionStorage.removeItem("ee_user");
  }

  return (
    <AuthContext.Provider value={{ role, username, login, logout, isSentinel: role === "SENTINEL" }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
