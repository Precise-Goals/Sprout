"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { clearApiCache } from "@/lib/apiCache";

export type AuthUser = {
  email: string;
  uid?: string;
  demo?: boolean;
  name?: string;
  farmName?: string;
  location?: { latitude?: number; longitude?: number };
};

export type AuthResponse = {
  success: boolean;
  token?: string;
  uid?: string;
  message?: string;
  demo?: boolean;
  profile?: Partial<AuthUser>;
};

type AuthContextValue = {
  user: AuthUser | null;
  isAuthenticated: boolean;
  /** true until we've read the stored session on the client */
  hydrating: boolean;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<AuthResponse>;
  signup: (
    email: string,
    password: string,
    profile: Record<string, unknown>
  ) => Promise<AuthResponse>;
  logout: () => void;
  clearError: () => void;
};

const TOKEN_KEY = "sprout_auth_token";
const USER_KEY = "sprout_auth_user";

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function friendlyAuthError(message?: string) {
  const m = (message || "").toLowerCase();
  if (m.includes("invalid-credential") || m.includes("wrong-password"))
    return "That email and password don't match. Check them and try again.";
  if (m.includes("user-not-found"))
    return "We couldn't find an account with that email. Create one instead?";
  if (m.includes("email-already-in-use"))
    return "An account with this email already exists. Sign in instead.";
  if (m.includes("weak-password"))
    return "Use a password with at least 6 characters.";
  if (m.includes("invalid-email")) return "Enter a valid email address.";
  if (m.includes("network")) return "Can't reach the server. Check your connection and retry.";
  return message || "Something went wrong. Please try again.";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [hydrating, setHydrating] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      const stored = localStorage.getItem(USER_KEY);
      if (token && stored) setUser(JSON.parse(stored));
    } catch {
      // corrupted storage — treat as signed out
    }
    setHydrating(false);
  }, []);

  const persist = useCallback((token: string, next: AuthUser) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(next));
    setUser(next);
  }, []);

  const submit = useCallback(
    async (payload: Record<string, unknown>, email: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data: AuthResponse = await res.json();
        if (data.success && data.token) {
          const extra = (payload.profile as Partial<AuthUser>) || {};
          persist(data.token, {
            email,
            uid: data.uid,
            demo: data.demo,
            ...extra,
            ...(data.profile || {}),
          });
          router.push("/dashboard");
        } else {
          const msg = friendlyAuthError(data.message);
          setError(msg);
          return { ...data, success: false, message: msg };
        }
        return data;
      } catch (e) {
        const msg = friendlyAuthError((e as Error)?.message || "network");
        setError(msg);
        return { success: false, message: msg };
      } finally {
        setLoading(false);
      }
    },
    [persist, router]
  );

  const login = useCallback(
    (email: string, password: string) =>
      submit({ mode: "login", email, password }, email),
    [submit]
  );

  const signup = useCallback(
    (email: string, password: string, profile: Record<string, unknown>) =>
      submit({ mode: "signup", email, password, profile }, email),
    [submit]
  );

  const logout = useCallback(() => {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      sessionStorage.clear();
      clearApiCache(); // also drop the in-memory copies
    } catch {}
    setUser(null);
    router.push("/");
  }, [router]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: !!user,
      hydrating,
      loading,
      error,
      login,
      signup,
      logout,
      clearError: () => setError(null),
    }),
    [user, hydrating, loading, error, login, signup, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
