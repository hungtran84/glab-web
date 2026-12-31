"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Terminal } from "@xterm/xterm";
import type { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import TurnstileWidget, { type TurnstileHandle } from "@/components/TurnstileWidget";
import { parseInlineMarkdown, isInsufficientCoins } from "@/lib/ui-helpers";

interface TerminalViewProps {
  scenarioId: string;
  /** Bot protection for Start Lab. Off unless the deployment enables it. */
  turnstile?: { enabled: boolean; siteKey: string };
}

interface ScenarioDetail {
  id: string;
  title: string;
  exam: string;
  domain: string;
  difficulty: string;
  estimatedMinutes: number;
  nodes: number;
  cost?: number;
  description: string;
  instructions: string;
}

interface LabSession {
  sessionId: string;
  scenarioId: string;
  user: string;
  status: string;
  message?: string;
  ttlSeconds: number;
  expiresAt?: string;
}

// Light, generic waiting lines shown while a lab environment is being prepared.
// Keep them neutral: no stack or lab-type details.
const PREPARING_LINE = "Preparing your lab environment...";
const WAITING_MESSAGES = [
  "Warming up the servers...",
  "Convincing the containers to cooperate...",
  "Brewing coffee for the database...",
  "Untangling YAML...",
  "Teaching the bits to march in a straight line...",
  "Politely asking the network to be nice...",
  "Feeding the hamsters that power the servers...",
  "Aligning the pixels...",
  "Double-checking that everything is plugged in...",
  "Almost there, putting on the finishing touches...",
];
const WAITING_ROTATE_MS = 3500;

function connectedHint(exam: string | undefined): string {
  switch ((exam ?? "").toLowerCase()) {
    case "database":
      return "Connected! You are in psql. Try: \l";
    case "linux":
      return "Connected! Try: ls -la";
    default:
      return "Connected! Try: kubectl get nodes";
  }
}

interface CheckItem {
  name: string;
  passed: boolean;
  detail: string;
}

interface CheckResult {
  passed: boolean;
  message: string;
  checks?: CheckItem[];
}

function renderInlineCode(text: string) {
  return parseInlineMarkdown(text).map((seg, idx) => {
    if (seg.type === "code") return <code key={idx}>{seg.value}</code>;
    if (seg.type === "bold") return <strong key={idx}>{seg.value}</strong>;
    return <span key={idx}>{seg.value}</span>;
  });
}

function InstructionsMarkdown({ markdown }: { markdown: string }) {
  const lines = markdown.split("\n");
  const elements: React.ReactNode[] = [];
  let inCode = false;
  let codeLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim().startsWith("```")) {
      if (!inCode) {
        inCode = true;
        codeLines = [];
      } else {
        inCode = false;
        elements.push(
          <pre key={"code-" + i}>
            <code>{codeLines.join("\n")}</code>
          </pre>
        );
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }
    if (line.startsWith("# ")) {
      elements.push(
        <h2 key={i} style={{ margin: "0 0 0.5rem", fontSize: "1.15rem" }}>
          {line.slice(2)}
        </h2>
      );
    } else if (line.startsWith("## ")) {
      elements.push(
        <h3 key={i} style={{ margin: "0.95rem 0 0.4rem", fontSize: "0.95rem", color: "var(--accent)" }}>
          {line.slice(3)}
        </h3>
      );
    } else if (/^\d+\.\s+/.test(line)) {
      elements.push(
        <p key={i} style={{ margin: "0.35rem 0", fontSize: "0.88rem", lineHeight: 1.55 }}>
          {renderInlineCode(line)}
        </p>
      );
    } else if (line.trim().startsWith("- ")) {
      elements.push(
        <p key={i} style={{ margin: "0.25rem 0 0.25rem 0.9rem", fontSize: "0.86rem", lineHeight: 1.5, color: "var(--muted)" }}>
          &bull; {renderInlineCode(line.trim().slice(2))}
        </p>
      );
    } else if (line.trim() !== "") {
      elements.push(
        <p key={i} style={{ margin: "0.4rem 0", fontSize: "0.88rem", lineHeight: 1.55, color: "var(--muted)" }}>
          {renderInlineCode(line)}
        </p>
      );
    }
  }
  return <div>{elements}</div>;
}

export default function TerminalView({ scenarioId, turnstile }: TerminalViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const [scenario, setScenario] = useState<ScenarioDetail | null>(null);
  const [session, setSession] = useState<LabSession | null>(null);
  const [wsState, setWsState] = useState<"disconnected" | "connecting" | "connected">("disconnected");
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<CheckResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [waitingIndex, setWaitingIndex] = useState(0);
  const scenarioRef = useRef<ScenarioDetail | null>(null);
  scenarioRef.current = scenario;
  const turnstileEnabled = !!turnstile?.enabled && !!turnstile.siteKey;
  const turnstileRef = useRef<TurnstileHandle | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [creditsEnabled, setCreditsEnabled] = useState(false);
  const [balance, setBalance] = useState<number | null>(null);
  const [confirmStart, setConfirmStart] = useState(false);

  const refreshBalance = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/me", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { enabled?: boolean; user?: { balance?: number } };
      if (data.enabled && typeof data.user?.balance === "number") {
        setCreditsEnabled(true);
        setBalance(data.user.balance);
      } else {
        setCreditsEnabled(false);
        setBalance(null);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void refreshBalance();
  }, [refreshBalance]);

  const waiting =
    !!session && session.status !== "Ready" && session.status !== "Expired" && session.status !== "Failed" && session.status !== "Interrupted";
  const startDisabled =
    busy || (session !== null && session.status !== "Expired" && session.status !== "Failed" && session.status !== "Interrupted");
  const insufficientCoins = isInsufficientCoins(creditsEnabled, balance, scenario?.cost);

  useEffect(() => {
    if (session?.status === "Interrupted" || session?.status === "Failed") {
      void refreshBalance();
      window.dispatchEvent(new Event("kubelab:balance-changed"));
    }
  }, [session?.status, refreshBalance]);

  useEffect(() => {
    if (!waiting) {
      setWaitingIndex(0);
      return;
    }
    const timer = window.setInterval(() => {
      setWaitingIndex((i) => i + 1);
    }, WAITING_ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [waiting]);

  // Mirror the rotating waiting line into the terminal.
  useEffect(() => {
    if (!waiting || waitingIndex === 0) return;
    termRef.current?.writeln(WAITING_MESSAGES[(waitingIndex - 1) % WAITING_MESSAGES.length]);
  }, [waiting, waitingIndex]);

  useEffect(() => {
    let active = true;
    async function fetchScenario() {
      try {
        const res = await fetch(`/api/v1/scenarios/${encodeURIComponent(scenarioId)}`);
        if (res.ok) {
          const data = (await res.json()) as ScenarioDetail;
          if (active) setScenario(data);
        }
      } catch {
        // fallback to minimal view
      }
    }
    void fetchScenario();
    return () => {
      active = false;
    };
  }, [scenarioId]);

  const sendResize = useCallback(() => {
    const ws = wsRef.current;
    const term = termRef.current;
    if (ws && ws.readyState === WebSocket.OPEN && term) {
      ws.send(JSON.stringify({ type: "resize", cols: term.cols, rows: term.rows }));
    }
  }, []);

  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;

    async function mount() {
      if (!containerRef.current) return;
      const [{ Terminal: XTerm }, { FitAddon: XFit }] = await Promise.all([
        import("@xterm/xterm"),
        import("@xterm/addon-fit"),
      ]);
      if (disposed || !containerRef.current) return;

      const term = new XTerm({
        cursorBlink: true,
        fontSize: 14,
        theme: {
          background: "#080c18",
          foreground: "#e6edf7",
        },
      });
      const fitAddon = new XFit();
      term.loadAddon(fitAddon);
      term.open(containerRef.current);
      fitAddon.fit();

      termRef.current = term;
      fitRef.current = fitAddon;

      term.writeln("KubeLab Interactive Terminal");
      term.writeln(`Scenario: ${scenarioId}`);
      term.writeln('Click "Start Lab" to prepare your lab environment.');

      const onData = term.onData((data) => {
        const ws = wsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(data);
        }
      });

      const handleResize = () => {
        fitAddon.fit();
        sendResize();
      };
      window.addEventListener("resize", handleResize);

      cleanup = () => {
        window.removeEventListener("resize", handleResize);
        onData.dispose();
        wsRef.current?.close();
        term.dispose();
        termRef.current = null;
        fitRef.current = null;
      };
    }

    void mount();
    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [scenarioId, sendResize]);

  useEffect(() => {
    // Keep polling a Ready session so an interruption (for example a
    // preempted Spot node) becomes visible.
    if (!session || session.status === "Expired" || session.status === "Failed" || session.status === "Interrupted") {
      return;
    }
    const timer = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/v1/labs/${encodeURIComponent(session.sessionId)}`);
        if (res.status === 404) {
          setSession((prev) => (prev ? { ...prev, status: "Expired", message: "Session ended or expired" } : null));
          return;
        }
        if (res.ok) {
          const updated = (await res.json()) as LabSession;
          setSession(updated);
        }
      } catch {
        // retry on next tick
      }
    }, 3000);

    return () => window.clearInterval(timer);
  }, [session]);

  useEffect(() => {
    if (!session || session.status !== "Ready") {
      return;
    }
    if (wsRef.current && wsRef.current.readyState <= WebSocket.OPEN) {
      return;
    }

    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${proto}//${window.location.host}/ws/labs/${encodeURIComponent(session.sessionId)}`;
    setWsState("connecting");
    termRef.current?.writeln("\r\nLab ready.");
    termRef.current?.writeln("Connecting to your lab terminal...");

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsState("connected");
      termRef.current?.writeln(`${connectedHint(scenarioRef.current?.exam)}\r\n`);
      fitRef.current?.fit();
      sendResize();
      ws.send("\n");
    };

    ws.onmessage = (event) => {
      if (typeof event.data === "string") {
        termRef.current?.write(event.data);
      }
    };

    ws.onclose = () => {
      setWsState("disconnected");
      if (wsRef.current === ws) {
        wsRef.current = null;
      }
      termRef.current?.writeln("\r\n[terminal disconnected]");
    };

    ws.onerror = () => {
      setErrorMsg("WebSocket connection error");
    };
  }, [session, sendResize]);

  async function startLab() {
    let token = "";
    if (turnstileEnabled) {
      token = turnstileRef.current?.getToken() || turnstileToken;
      if (!token) {
        setErrorMsg("Please wait for the verification to finish, then click Start Lab again.");
        return;
      }
    }
    setBusy(true);
    setErrorMsg(null);
    setCheckResult(null);
    wsRef.current?.close();
    wsRef.current = null;

    try {
      const res = await fetch("/api/v1/labs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(turnstileEnabled ? { scenarioId, turnstileToken: token } : { scenarioId }),
      });
      if (res.status === 401) {
        window.location.href = "/signin?callbackUrl=" + encodeURIComponent("/terminal?scenario=" + scenarioId);
        return;
      }
      if (res.status === 402) {
        const errBody = (await res.json().catch(() => ({}))) as { balance?: number; cost?: number; message?: string };
        if (typeof errBody.balance === "number") setBalance(errBody.balance);
        window.dispatchEvent(new Event("kubelab:balance-changed"));
        const need = errBody.cost ?? scenario?.cost;
        const have = errBody.balance ?? balance;
        setErrorMsg(
          typeof need === "number" && typeof have === "number"
            ? `Not enough coins to start this lab (need ${need} coins, you have ${have}).`
            : (errBody.message ?? "Not enough coins to start this lab.")
        );
        return;
      }
      if (res.status === 429) {
        setErrorMsg("Hết chỗ, thử lại sau");
        return;
      }
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(errBody.message ?? `HTTP ${res.status}`);
      }
      const created = (await res.json()) as LabSession;
      setSession(created);
      setConfirmStart(false);
      void refreshBalance();
      window.dispatchEvent(new Event("kubelab:balance-changed"));
      termRef.current?.clear();
      termRef.current?.writeln(PREPARING_LINE);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to start lab");
    } finally {
      // Tokens are single-use: always get a fresh one for the next attempt.
      if (turnstileEnabled) turnstileRef.current?.reset();
      setBusy(false);
    }
  }

  async function checkSolution() {
    if (!session) return;
    setChecking(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/v1/labs/${encodeURIComponent(session.sessionId)}/check`, {
        method: "POST",
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(errBody.message ?? `HTTP ${res.status}`);
      }
      const result = (await res.json()) as CheckResult;
      setCheckResult(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Check failed");
    } finally {
      setChecking(false);
    }
  }

  async function endLab() {
    if (!session) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      wsRef.current?.close();
      wsRef.current = null;
      await fetch(`/api/v1/labs/${encodeURIComponent(session.sessionId)}`, {
        method: "DELETE",
      });
      termRef.current?.writeln("\r\nLab session terminated and resources cleaned up.");
      setSession(null);
      setCheckResult(null);
      setWsState("disconnected");
      void refreshBalance();
      window.dispatchEvent(new Event("kubelab:balance-changed"));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to end lab");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="workspace-grid">
      <aside className="card" style={{ maxHeight: "76vh", overflowY: "auto" }}>
        {scenario ? (
          <>
            <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", marginBottom: "0.65rem" }}>
              <span className={`badge ${scenario.exam === "CKS" ? "badge-cks" : ""}`}>{scenario.exam}</span>
              <span className="badge badge-muted">{scenario.domain}</span>
              <span className={`badge ${scenario.nodes >= 2 ? "badge-multi" : "badge-muted"}`}>
                {scenario.nodes} {scenario.nodes === 1 ? "node" : "nodes"}
              </span>
              <span className="badge badge-muted">{scenario.estimatedMinutes}m</span>
              {typeof scenario.cost === "number" && scenario.cost > 0 && (
                <span className="badge" style={{ background: "rgba(56,189,248,0.14)", color: "var(--accent)" }}>
                  {scenario.cost} {scenario.cost === 1 ? "coin" : "coins"}
                </span>
              )}
            </div>
            <InstructionsMarkdown markdown={scenario.instructions || scenario.description} />
          </>
        ) : (
          <p style={{ color: "var(--muted)", margin: 0 }}>Loading instructions for {scenarioId}...</p>
        )}
      </aside>

      <div>
        <div className="card" style={{ marginBottom: "0.85rem" }}>
          <div style={{ display: "flex", gap: "0.65rem", alignItems: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn"
              onClick={() => {
                if (creditsEnabled && scenario?.cost && !confirmStart) {
                  setErrorMsg(null);
                  setConfirmStart(true);
                  return;
                }
                void startLab();
              }}
              disabled={startDisabled}
              style={{ opacity: startDisabled ? 0.45 : 1, cursor: startDisabled ? "not-allowed" : "pointer" }}
            >
              {busy
                ? "Working..."
                : creditsEnabled && scenario?.cost
                  ? `Start Lab (−${scenario.cost} ${scenario.cost === 1 ? "coin" : "coins"})`
                  : "Start Lab"}
            </button>

            <button
              type="button"
              className="btn"
              onClick={checkSolution}
              disabled={!session || session.status !== "Ready" || checking}
              style={{
                background: "#22c55e",
                color: "#052e16",
                opacity: !session || session.status !== "Ready" || checking ? 0.45 : 1,
              }}
            >
              {checking ? "Checking..." : "Check Solution"}
            </button>

            <button
              type="button"
              className="btn"
              onClick={endLab}
              disabled={!session || busy}
              style={{
                background: "#ef4444",
                color: "#fff",
                opacity: !session || busy ? 0.45 : 1,
              }}
            >
              End Lab
            </button>

            <span className="badge" style={{ marginLeft: "auto" }}>
              {session ? `${session.status} | Terminal: ${waiting ? "waiting" : wsState}` : "Idle"}
            </span>
          </div>

          {confirmStart && creditsEnabled && scenario?.cost && (
            <div
              style={{
                marginTop: "0.65rem",
                padding: "0.65rem 0.85rem",
                borderRadius: "6px",
                border: "1px solid var(--border)",
                background: "rgba(56, 189, 248, 0.08)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.75rem",
                flexWrap: "wrap",
                fontSize: "0.86rem",
              }}
            >
              <div>
                {insufficientCoins ? (
                  <span style={{ color: "#fbbf24" }}>
                    Not enough coins: this lab costs <strong>{scenario.cost} coins</strong>, and your balance is{" "}
                    <strong>{balance} {balance === 1 ? "coin" : "coins"}</strong>.
                  </span>
                ) : (
                  <span>
                    Start this lab for <strong>{scenario.cost} coins</strong>?
                    {balance !== null && (
                      <span style={{ color: "var(--muted)", marginLeft: "0.4rem" }}>
                        (Balance: {balance} coins)
                      </span>
                    )}
                  </span>
                )}
              </div>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button
                  type="button"
                  className="btn"
                  style={{
                    marginTop: 0,
                    padding: "0.35rem 0.75rem",
                    opacity: busy || insufficientCoins ? 0.45 : 1,
                    cursor: busy || insufficientCoins ? "not-allowed" : "pointer",
                  }}
                  disabled={busy || insufficientCoins}
                  onClick={() => void startLab()}
                >
                  Confirm (−{scenario.cost} coins)
                </button>
                <button
                  type="button"
                  style={{
                    padding: "0.35rem 0.75rem",
                    borderRadius: "6px",
                    border: "1px solid var(--border)",
                    background: "transparent",
                    color: "var(--text)",
                    cursor: "pointer",
                  }}
                  onClick={() => setConfirmStart(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {turnstileEnabled && (
            <TurnstileWidget ref={turnstileRef} siteKey={turnstile!.siteKey} onTokenChange={setTurnstileToken} />
          )}

          {session && session.status !== "Ready" && (
            <div style={{ marginTop: "0.55rem", fontSize: "0.84rem", color: "var(--muted)" }}>
              {session.status === "Failed" || session.status === "Expired" || session.status === "Interrupted"
                ? `Status: ${session.message ?? session.status}`
                : waitingIndex === 0
                  ? PREPARING_LINE
                  : WAITING_MESSAGES[(waitingIndex - 1) % WAITING_MESSAGES.length]}
            </div>
          )}

          {errorMsg && (
            <div style={{ marginTop: "0.55rem", color: "var(--danger)", fontSize: "0.86rem" }}>
              Error: {errorMsg}
            </div>
          )}

          {checkResult && (
            <div
              style={{
                marginTop: "0.65rem",
                padding: "0.65rem 0.85rem",
                borderRadius: "6px",
                border: `1px solid ${checkResult.passed ? "#22c55e" : "#f59e0b"}`,
                background: checkResult.passed ? "rgba(34,197,94,0.12)" : "rgba(245,158,11,0.12)",
                fontSize: "0.85rem",
              }}
            >
              <strong>{checkResult.passed ? "PASS" : "NOT YET"}:</strong> {checkResult.message}
              {checkResult.checks && checkResult.checks.length > 0 && (
                <ul style={{ margin: "0.35rem 0 0", paddingLeft: "1.2rem" }}>
                  {checkResult.checks.map((c) => (
                    <li key={c.name}>
                      {c.passed ? "[OK]" : "[FAIL]"} <code>{c.name}</code>: {c.detail}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div
          ref={containerRef}
          style={{
            height: "520px",
            width: "100%",
            borderRadius: "8px",
            overflow: "hidden",
            border: "1px solid var(--border)",
            background: "#080c18",
            padding: "0.5rem",
          }}
        />
      </div>
    </div>
  );
}
