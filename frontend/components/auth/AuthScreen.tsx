"use client";

import { FormEvent, useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Moon,
  ShieldCheck,
  Sun,
  TerminalSquare,
  UserRound,
} from "lucide-react";
import { useWorkspace } from "@/lib/workspace-store";
import { Spinner } from "@/components/ui/Spinner";

function TraceDiagram() {
  return (
    <svg
      viewBox="0 0 560 300"
      className="h-full w-full"
      aria-hidden="true"
      fill="none"
    >
      <defs>
        <linearGradient id="trace-fade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="var(--accent-ink)" stopOpacity="0" />
          <stop offset="0.18" stopColor="var(--accent-ink)" stopOpacity="0.85" />
          <stop offset="0.82" stopColor="var(--accent-ink)" stopOpacity="0.85" />
          <stop offset="1" stopColor="var(--accent-ink)" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="node-glow">
          <stop offset="0" stopColor="var(--accent-ink)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--accent-ink)" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g opacity="0.55" stroke="var(--border-subtle)" strokeWidth="1">
        {Array.from({ length: 12 }).map((_, index) => (
          <line
            key={`v-${index}`}
            x1={index * 50 + 10}
            y1="0"
            x2={index * 50 + 10}
            y2="300"
          />
        ))}
        {Array.from({ length: 7 }).map((_, index) => (
          <line
            key={`h-${index}`}
            x1="0"
            y1={index * 50}
            x2="560"
            y2={index * 50}
          />
        ))}
      </g>

      <g opacity="0.75">
        <circle
          cx="280"
          cy="150"
          r="96"
          stroke="var(--border-default)"
          strokeDasharray="2 6"
        />
        <circle
          cx="280"
          cy="150"
          r="152"
          stroke="var(--border-subtle)"
          strokeDasharray="1 10"
        />
        <circle cx="280" cy="150" r="4" fill="var(--accent-ink)" />
        <circle cx="280" cy="150" r="22" fill="url(#node-glow)" />
      </g>

      <g className="auth-orbit" opacity="0.95">
        <circle cx="376" cy="150" r="3" fill="var(--accent-ink)" />
        <circle cx="184" cy="150" r="2" fill="var(--semantic-info)" />
        <circle cx="280" cy="54" r="2" fill="var(--semantic-success)" />
      </g>

      <path
        d="M18 196 L96 196 L120 132 L144 224 L168 164 L204 164 L228 186 L280 186 L304 118 L328 196 L364 196 L392 152 L420 178 L448 178 L472 108 L502 150 L542 150"
        stroke="url(#trace-fade)"
        strokeWidth="1.6"
        strokeLinejoin="round"
        className="auth-trace"
      />
      <path
        d="M18 196 L96 196 L120 132 L144 224 L168 164 L204 164 L228 186 L280 186 L304 118 L328 196 L364 196 L392 152 L420 178 L448 178 L472 108 L502 150 L542 150"
        stroke="var(--accent-ink)"
        strokeOpacity="0.1"
        strokeWidth="9"
        strokeLinejoin="round"
      />

      <g stroke="var(--border-default)" strokeWidth="1">
        <line x1="120" y1="132" x2="120" y2="124" />
        <line x1="280" y1="186" x2="280" y2="178" />
        <line x1="472" y1="108" x2="472" y2="100" />
      </g>
      <g fill="var(--accent-ink)">
        <circle cx="120" cy="132" r="2.5" />
        <circle cx="280" cy="186" r="2.5" />
        <circle cx="472" cy="108" r="2.5" />
      </g>
    </svg>
  );
}

export function AuthScreen() {
  const { login, signup, loginLocal, settings, toggleTheme, hydrated } =
    useWorkspace();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("Ada Lovelace");
  const [email, setEmail] = useState("operator@relay.dev");
  const [password, setPassword] = useState("relay-2026");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dark = settings.theme === "dark";
  const signupMode = mode === "signup";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (signupMode && name.trim().length < 2) {
      setError("Enter your name to create an operator account.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError("Enter a valid operator identifier.");
      return;
    }
    if (signupMode && password.length < 8) {
      setError("Choose a key with at least 8 characters.");
      return;
    }
    if (!signupMode && password.length < 4) {
      setError("Key must contain at least 4 characters.");
      return;
    }
    setBusy(true);
    try {
      if (signupMode) {
        await signup(name, email, password);
      } else {
        await login(email, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-hidden bg-[var(--bg-void)] text-[var(--text-primary)]">
      <div className="pointer-events-none absolute inset-0 dot-grid opacity-[0.32]" />
      <div
        className="pointer-events-none absolute -left-[18%] top-[18%] h-[560px] w-[560px] rounded-full"
        style={{
          background:
            "radial-gradient(circle, color-mix(in srgb, var(--accent) 7%, transparent), transparent 66%)",
        }}
      />
      <div
        className="pointer-events-none absolute right-[-10%] bottom-[-20%] h-[520px] w-[520px] rounded-full"
        style={{
          background:
            "radial-gradient(circle, color-mix(in srgb, var(--semantic-info) 6%, transparent), transparent 68%)",
        }}
      />

      <header className="relative z-10 flex h-[62px] shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-5 sm:px-8">
        <div className="flex items-center gap-3">
          <span className="relay-brand-mark" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <div className="flex items-center gap-2.5 leading-none">
            <span className="font-display text-[19px] font-bold tracking-[-0.065em]">
              RELAY
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="flex h-8 w-8 items-center justify-center rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] transition-colors hover:border-[var(--border-default)] hover:text-[var(--text-primary)]"
          aria-label="Toggle theme"
          data-tip={dark ? "Switch to light" : "Switch to dark"}
          data-tip-pos="bottom"
        >
          {dark ? <Sun size={14} /> : <Moon size={14} />}
        </button>
      </header>

      <main className="relative z-10 grid flex-1 items-stretch lg:grid-cols-[minmax(0,1.25fr)_minmax(440px,0.75fr)]">
        <section className="relative hidden flex-col justify-between overflow-hidden px-8 py-10 lg:flex xl:px-14 xl:py-14">
          <div className="max-w-[660px]">
            <h1 className="heading-xl text-[clamp(52px,6.2vw,88px)] text-[var(--text-primary)]">
              Every request
              <br />
              is an{" "}
              <span className="relative inline-block text-[var(--accent-ink)]">
                observation
                <span className="absolute -bottom-1 left-0 h-px w-full bg-[var(--accent)]/55" />
              </span>
              .
            </h1>
          </div>

          <div className="relative mt-10 h-[250px] w-full max-w-[720px] opacity-90">
            <TraceDiagram />
          </div>
        </section>

        <section className="relative flex items-center justify-center border-t border-[var(--border-subtle)] px-4 py-8 sm:px-8 lg:border-l lg:border-t-0 lg:px-10 xl:px-14">
          <div className="w-full max-w-[430px]">
            <div className="corner-frame border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-panel)]">
              <form onSubmit={submit} className="p-5 sm:p-6">
                <div className="mb-6">
                  <h2 className="font-display text-[26px] font-semibold leading-[1.1] tracking-[-0.035em]">
                    {signupMode ? "Create your workstation" : "Enter the workstation"}
                  </h2>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--text-muted)]">
                    {signupMode
                      ? "Accounts keep collections, environments and mock endpoints synced across sessions."
                      : "Credentials establish a seven-day operator session. Local fallback opens a demo node when the API is offline."}
                  </p>
                </div>

                <div className="space-y-4">
                  {signupMode && (
                    <label className="block">
                      <span className="mb-2 block font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                        Operator name
                      </span>
                      <div className="group flex items-center gap-2.5 rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-app)] px-3 transition-colors focus-within:border-[var(--border-accent)]">
                        <UserRound
                          size={14}
                          className="shrink-0 text-[var(--text-faint)] group-focus-within:text-[var(--accent-ink)]"
                        />
                        <input
                          type="text"
                          value={name}
                          onChange={(event) => setName(event.target.value)}
                          autoComplete="name"
                          className="h-[42px] w-full bg-transparent font-mono text-[13px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)]"
                          placeholder="Ada Lovelace"
                        />
                      </div>
                    </label>
                  )}

                  <label className="block">
                    <span className="mb-2 block font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                      Operator ID
                    </span>
                    <div className="group flex items-center gap-2.5 rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-app)] px-3 transition-colors focus-within:border-[var(--border-accent)]">
                      <TerminalSquare
                        size={14}
                        className="shrink-0 text-[var(--text-faint)] group-focus-within:text-[var(--accent-ink)]"
                      />
                      <input
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        autoComplete="email"
                        spellCheck={false}
                        className="h-[42px] w-full bg-transparent font-mono text-[13px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)]"
                        placeholder="operator@domain.dev"
                      />
                    </div>
                  </label>

                  <label className="block">
                    <span className="mb-2 block font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                      Access key
                    </span>
                    <div className="group flex items-center gap-2.5 rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-app)] px-3 transition-colors focus-within:border-[var(--border-accent)]">
                      <LockKeyhole
                        size={14}
                        className="shrink-0 text-[var(--text-faint)] group-focus-within:text-[var(--accent-ink)]"
                      />
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoComplete={signupMode ? "new-password" : "current-password"}
                        className="h-[42px] w-full bg-transparent font-mono text-[13px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)]"
                        placeholder="Enter access key"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="shrink-0 text-[var(--text-faint)] transition-colors hover:text-[var(--text-secondary)]"
                        aria-label={showPassword ? "Hide key" : "Show key"}
                      >
                        {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </label>
                </div>

                {error && (
                  <div className="mt-4 flex items-start gap-2 rounded-[4px] border border-[color-mix(in_srgb,var(--semantic-error)_30%,transparent)] bg-[color-mix(in_srgb,var(--semantic-error)_8%,transparent)] px-3 py-2 text-[11.5px] leading-relaxed text-[var(--semantic-error)]">
                    <span className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-current" />
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy || !hydrated}
                  className="mt-5 flex h-[44px] w-full items-center justify-between rounded-[5px] bg-[var(--accent)] px-4 text-[var(--accent-foreground)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  <span className="flex items-center gap-2.5 font-display text-[13px] font-semibold">
                    {busy ? <Spinner size={13} /> : <ShieldCheck size={15} />}
                    {busy
                      ? signupMode
                        ? "Creating account…"
                        : "Establishing session…"
                      : signupMode
                      ? "Create account"
                      : "Mount workspace"}
                  </span>
                  <ArrowRight size={15} />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMode(signupMode ? "login" : "signup");
                    setError("");
                  }}
                  className="mt-3 w-full text-center font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--text-muted)] transition-colors hover:text-[var(--accent-ink)]"
                >
                  {signupMode
                    ? "Already have a session? Sign in"
                    : "New here? Create an account"}
                </button>

                <div className="mt-4 flex items-center gap-3">
                  <span className="h-px flex-1 bg-[var(--border-subtle)]" />
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[var(--text-faint)]">
                    or
                  </span>
                  <span className="h-px flex-1 bg-[var(--border-subtle)]" />
                </div>

                <button
                  type="button"
                  onClick={loginLocal}
                  disabled={!hydrated}
                  className="mt-4 flex h-[38px] w-full items-center justify-center gap-2 rounded-[5px] border border-[var(--border-subtle)] bg-transparent font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-default)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-50"
                >
                  Open demo session
                  <ArrowRight size={12} />
                </button>
              </form>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
