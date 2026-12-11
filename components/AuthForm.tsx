"use client";
import { useState } from "react";
import { Loader2, LocateFixed } from "lucide-react";
import { useAuth } from "@hooks/useAuth";

type Mode = "login" | "signup";

export default function AuthForm() {
  const { login, signup, loading, error, clearError } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [farmName, setFarmName] = useState("");
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [localError, setLocalError] = useState<string | null>(null);

  const emailInvalid = touched.email && !/^\S+@\S+\.\S+$/.test(email);
  const passwordInvalid = touched.password && password.length < 6;

  function switchMode(next: Mode) {
    setMode(next);
    setTouched({});
    setLocalError(null);
    clearError();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTouched({ email: true, password: true });
    if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 6) return;
    if (mode === "login") {
      await login(email, password);
    } else {
      await signup(email, password, {
        name: name.trim() || undefined,
        farmName: farmName.trim() || undefined,
        location: coords ?? undefined,
      });
    }
  }

  function useDemo() {
    setMode("login");
    setEmail("test@admin.com");
    setPassword("testadmin");
    clearError();
    login("test@admin.com", "testadmin");
  }

  function locate() {
    if (!navigator?.geolocation) {
      setLocalError("Your browser can't share location — you can set it later on the dashboard.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        setLocalError("Location access was blocked — you can set it later on the dashboard.");
        setLocating(false);
      }
    );
  }

  const shownError = localError || error;

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-4">
      <div className="segmented self-start" role="group" aria-label="Account">
        <button type="button" aria-pressed={mode === "login"} onClick={() => switchMode("login")}>
          Sign in
        </button>
        <button type="button" aria-pressed={mode === "signup"} onClick={() => switchMode("signup")}>
          Create account
        </button>
      </div>

      <div className="field">
        <label htmlFor="auth-email" className="field__label">Email</label>
        <input
          id="auth-email"
          type="email"
          autoComplete="email"
          className="input"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, email: true }))}
          aria-invalid={emailInvalid || undefined}
          aria-describedby={emailInvalid ? "auth-email-err" : undefined}
        />
        {emailInvalid && (
          <span id="auth-email-err" className="field__hint !text-clay">
            Enter an email like name@farm.com
          </span>
        )}
      </div>

      <div className="field">
        <label htmlFor="auth-password" className="field__label">Password</label>
        <input
          id="auth-password"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          className="input"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, password: true }))}
          aria-invalid={passwordInvalid || undefined}
          aria-describedby="auth-password-hint"
        />
        <span id="auth-password-hint" className={`field__hint ${passwordInvalid ? "!text-clay" : ""}`}>
          At least 6 characters
        </span>
      </div>

      {mode === "signup" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="field">
            <label htmlFor="auth-name" className="field__label">Your name</label>
            <input id="auth-name" autoComplete="name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="auth-farm" className="field__label">Farm name</label>
            <input id="auth-farm" className="input" value={farmName} onChange={(e) => setFarmName(e.target.value)} />
          </div>
          <button type="button" className="btn btn--ghost sm:col-span-2" onClick={locate} disabled={locating}>
            {locating ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <LocateFixed size={16} strokeWidth={1.75} aria-hidden />}
            {coords
              ? `Farm location saved (${coords.latitude.toFixed(3)}, ${coords.longitude.toFixed(3)})`
              : "Add my farm location"}
          </button>
        </div>
      )}

      {shownError && (
        <p className="alert" role="alert">
          {shownError}
        </p>
      )}

      <button type="submit" className="btn btn--block" disabled={loading}>
        {loading && <Loader2 size={16} className="animate-spin" aria-hidden />}
        {mode === "login" ? "Sign in" : "Create account"}
      </button>

      <button type="button" className="btn btn--ghost btn--block" onClick={useDemo} disabled={loading}>
        Explore with the demo farm
      </button>
    </form>
  );
}
