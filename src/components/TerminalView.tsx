"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Terminal } from "@xterm/xterm";
import type { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";

interface TerminalViewProps {
  scenarioId: string;
}

interface LabSession {
  sessionId: string;
  scenarioId: string;
  user: string;
  status: string;
  namespace?: string;
  message?: string;
  ttlSeconds: number;
  expiresAt?: string;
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

export default function TerminalView({ scenarioId }: TerminalViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const [session, setSession] = useState<LabSession | null>(null);
  const [wsState, setWsState] = useState<"disconnected" | "connecting" | "connected">("disconnected");
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<CheckResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sendResize = useCallback(() => {
    const ws = wsRef.current;
    const term = termRef.current;
    if (ws && ws.readyState === WebSocket.OPEN && term) {
      ws.send(JSON.stringify({ type: "resize", cols: term.cols, rows: term.rows }));
    }
  }, []);

  // Mount xterm.js once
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

      term.writeln("g-lab Kubernetes Lab Simulator");
      term.writeln(`Scenario: ${scenarioId}`);
      term.writeln('Click "Start Lab" to provision your isolated vCluster.');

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

  // Poll session status while Provisioning
  useEffect(() => {
    if (!session || session.status === "Ready" || session.status === "Expired" || session.status === "Failed") {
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

  // Connect WebSocket when session becomes Ready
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
    termRef.current?.writeln(`\r\nConnecting to vCluster (${session.sessionId})...`);

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsState("connected");
      termRef.current?.writeln("Connected! Try: kubectl get pods\r\n");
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
    setBusy(true);
    setErrorMsg(null);
    setCheckResult(null);
    wsRef.current?.close();
    wsRef.current = null;

    try {
      const res = await fetch("/api/v1/labs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenarioId }),
      });
      if (res.status === 401) {
        window.location.href = "/signin?callbackUrl=" + encodeURIComponent("/terminal?scenario=" + scenarioId);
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
      termRef.current?.clear();
      termRef.current?.writeln(`Provisioning isolated vCluster (${created.sessionId})... this takes ~20-40s.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to start lab");
    } finally {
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
    wsRef.current?.close();
    wsRef.current = null;
    try {
      await fetch(`/api/v1/labs/${encodeURIComponent(session.sessionId)}`, {
        method: "DELETE",
      });
      termRef.current?.writeln(`\r\nEnded lab session ${session.sessionId}. Namespace is being deleted.`);
      setSession(null);
      setCheckResult(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to end lab");
    } finally {
      setBusy(false);
    }
  }

  const statusColor =
    session?.status === "Ready"
      ? "#22c55e"
      : session?.status === "Failed" || session?.status === "Expired"
        ? "#ef4444"
        : "#f59e0b";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      <div
        style={{
          padding: "0.85rem 1rem",
          borderRadius: "8px",
          border: "1px solid var(--border)",
          background: "rgba(255,255,255,0.03)",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
            <span
              style={{
                display: "inline-block",
                padding: "0.2rem 0.6rem",
                borderRadius: "999px",
                fontSize: "0.8rem",
                fontWeight: 600,
                background: session ? statusColor : "#475569",
                color: "#0b1020",
              }}
            >
              {session ? session.status : "Idle"}
            </span>
            {session && (
              <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
                <code>{session.sessionId}</code>
                {session.expiresAt ? ` · Expires ${new Date(session.expiresAt).toLocaleTimeString()}` : ""}
                {wsState === "connected" ? " · WS connected" : ""}
              </span>
            )}
          </div>

          <div style={{ display: "flex", gap: "0.5rem" }}>
            {!session || session.status === "Expired" || session.status === "Failed" ? (
              <button
                type="button"
                onClick={startLab}
                disabled={busy}
                style={{
                  padding: "0.45rem 0.9rem",
                  borderRadius: "6px",
                  border: "none",
                  background: "#3b82f6",
                  color: "#fff",
                  fontWeight: 600,
                  cursor: busy ? "wait" : "pointer",
                }}
              >
                {busy ? "Starting..." : "Start Lab"}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={checkSolution}
                  disabled={checking || session.status !== "Ready"}
                  style={{
                    padding: "0.45rem 0.9rem",
                    borderRadius: "6px",
                    border: "none",
                    background: session.status === "Ready" ? "#22c55e" : "#334155",
                    color: session.status === "Ready" ? "#052e16" : "#94a3b8",
                    fontWeight: 600,
                    cursor: session.status === "Ready" && !checking ? "pointer" : "not-allowed",
                  }}
                >
                  {checking ? "Checking..." : "Check Solution"}
                </button>
                <button
                  type="button"
                  onClick={endLab}
                  disabled={busy}
                  style={{
                    padding: "0.45rem 0.9rem",
                    borderRadius: "6px",
                    border: "1px solid #ef4444",
                    background: "transparent",
                    color: "#f87171",
                    fontWeight: 600,
                    cursor: busy ? "wait" : "pointer",
                  }}
                >
                  End Lab
                </button>
              </>
            )}
          </div>
        </div>

        {scenarioId === "k8s-crashloop-debug" && (
          <div style={{ marginTop: "0.75rem", fontSize: "0.9rem", color: "var(--muted)", lineHeight: 1.5 }}>
            <strong style={{ color: "inherit" }}>Mission:</strong> Deployment <code>web-app</code> in{" "}
            <code>default</code> is in <code>CrashLoopBackOff</code>. Inspect with{" "}
            <code>kubectl get pods</code> and <code>kubectl logs -l app=web-app</code>, fix the env var{" "}
            (<code>kubectl set env deploy/web-app APP_MODE=production</code>), then click <strong>Check Solution</strong>.
          </div>
        )}

        {errorMsg && (
          <div style={{ marginTop: "0.5rem", color: "#f87171", fontSize: "0.85rem" }}>
            Error: {errorMsg}
          </div>
        )}

        {checkResult && (
          <div
            style={{
              marginTop: "0.65rem",
              padding: "0.6rem 0.8rem",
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
          height: "460px",
          width: "100%",
          borderRadius: "8px",
          overflow: "hidden",
          border: "1px solid var(--border)",
          background: "#080c18",
          padding: "0.5rem",
        }}
      />
    </div>
  );
}
