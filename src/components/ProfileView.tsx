"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface UserProfile {
  id?: string;
  email: string;
  name?: string;
  avatarUrl?: string;
  provider?: string;
  role?: string;
  balance?: number;
  createdAt?: string;
  lastLoginAt?: string;
}

interface LedgerEntry {
  id: string;
  delta: number;
  reason: string;
  refId: string;
  createdAt: string;
}

interface LabRun {
  id: string;
  scenarioId: string;
  labSessionName: string;
  cost: number;
  status: string;
  startedAt: string;
  readyAt?: string;
  endedAt?: string;
  endReason?: string;
  checkPassed: boolean;
}

const REASON_LABELS: Record<string, string> = {
  signup_bonus: "Welcome bonus",
  lab_start: "Lab started",
  lab_refund: "Lab refund",
  purchase: "Credit purchase",
  admin_adjust: "Admin adjustment",
};

const END_REASON_LABELS: Record<string, string> = {
  done: "Completed",
  user_stop: "Stopped by user",
  expired: "Time expired",
  idle: "Idle timeout",
  interrupted: "Interrupted (refunded)",
  failed: "System error (refunded)",
};

function fmtTime(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString();
}

export default function ProfileView() {
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [runs, setRuns] = useState<LabRun[]>([]);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadAll() {
      try {
        const [meRes, labsRes, ledgerRes] = await Promise.all([
          fetch("/api/v1/me", { cache: "no-store" }),
          fetch("/api/v1/me/labs?limit=50", { cache: "no-store" }),
          fetch("/api/v1/me/ledger?limit=50", { cache: "no-store" }),
        ]);
        if (!meRes.ok) throw new Error("Failed to load profile");
        const me = (await meRes.json()) as { enabled: boolean; user: UserProfile };
        const labs = labsRes.ok ? ((await labsRes.json()) as { runs?: LabRun[] }) : { runs: [] };
        const ledger = ledgerRes.ok ? ((await ledgerRes.json()) as { entries?: LedgerEntry[] }) : { entries: [] };
        if (active) {
          setEnabled(Boolean(me.enabled));
          setUser(me.user);
          setRuns(labs.runs ?? []);
          setEntries(ledger.entries ?? []);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Unable to load profile");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadAll();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <p style={{ color: "var(--muted)" }}>Loading profile...</p>;
  }
  if (error) {
    return <p style={{ color: "var(--danger)" }}>Error: {error}</p>;
  }
  if (!user) {
    return <p style={{ color: "var(--muted)" }}>No profile information available.</p>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <section className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.9rem" }}>
          {user.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.avatarUrl}
              alt=""
              width={52}
              height={52}
              referrerPolicy="no-referrer"
              style={{ borderRadius: "50%" }}
            />
          ) : (
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: "50%",
                background: "rgba(56, 189, 248, 0.16)",
                color: "var(--accent)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 700,
                fontSize: "1.2rem",
              }}
            >
              {(user.name || user.email).slice(0, 1).toUpperCase()}
            </div>
          )}
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <h1 style={{ margin: 0, fontSize: "1.25rem" }}>{user.name || user.email}</h1>
              {user.role === "admin" && <span className="badge badge-cks">Admin</span>}
            </div>
            <div style={{ fontSize: "0.86rem", color: "var(--muted)", marginTop: "0.15rem" }}>{user.email}</div>
          </div>
        </div>

        {enabled ? (
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: "0.78rem", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
              Available balance
            </div>
            <div style={{ fontSize: "1.75rem", fontWeight: 700, color: "var(--accent)", lineHeight: 1.2 }}>
              {user.balance ?? 0} <span style={{ fontSize: "0.95rem", fontWeight: 500 }}>coins</span>
            </div>
            <div style={{ fontSize: "0.76rem", color: "var(--muted)", marginTop: "0.2rem" }}>
              Credit top-up packages coming soon
            </div>
          </div>
        ) : (
          <div style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
            Credits and persistent history are disabled on this deployment.
          </div>
        )}
      </section>

      {enabled && (
        <>
          <section className="card">
            <h2 style={{ margin: "0 0 0.75rem", fontSize: "1.05rem" }}>Lab History</h2>
            {runs.length === 0 ? (
              <p style={{ color: "var(--muted)", margin: 0, fontSize: "0.88rem" }}>
                You have not started any labs yet.
              </p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
                  <thead>
                    <tr style={{ textAlign: "left", borderBottom: "1px solid var(--border)", color: "var(--muted)" }}>
                      <th style={{ padding: "0.5rem 0.5rem 0.5rem 0" }}>Scenario</th>
                      <th style={{ padding: "0.5rem" }}>Status</th>
                      <th style={{ padding: "0.5rem" }}>Cost</th>
                      <th style={{ padding: "0.5rem" }}>Check</th>
                      <th style={{ padding: "0.5rem" }}>Started</th>
                      <th style={{ padding: "0.5rem 0 0.5rem 0.5rem" }}>Outcome</th>
                    </tr>
                  </thead>
                  <tbody>
                    {runs.map((run) => (
                      <tr key={run.id} style={{ borderBottom: "1px solid var(--border)" }}>
                        <td style={{ padding: "0.55rem 0.5rem 0.55rem 0" }}>
                          <Link href={`/terminal?scenario=${encodeURIComponent(run.scenarioId)}`} style={{ color: "var(--accent)", textDecoration: "none" }}>
                            <code>{run.scenarioId}</code>
                          </Link>
                        </td>
                        <td style={{ padding: "0.55rem" }}>
                          <span className="badge badge-muted">{run.status}</span>
                        </td>
                        <td style={{ padding: "0.55rem" }}>{run.cost} coins</td>
                        <td style={{ padding: "0.55rem" }}>
                          {run.checkPassed ? (
                            <span style={{ color: "#22c55e", fontWeight: 600 }}>Passed</span>
                          ) : (
                            <span style={{ color: "var(--muted)" }}>-</span>
                          )}
                        </td>
                        <td style={{ padding: "0.55rem", color: "var(--muted)" }}>{fmtTime(run.startedAt)}</td>
                        <td style={{ padding: "0.55rem 0 0.55rem 0.5rem", color: "var(--muted)" }}>
                          {run.endReason ? (END_REASON_LABELS[run.endReason] ?? run.endReason) : "Active"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card">
            <h2 style={{ margin: "0 0 0.75rem", fontSize: "1.05rem" }}>Coin History</h2>
            {entries.length === 0 ? (
              <p style={{ color: "var(--muted)", margin: 0, fontSize: "0.88rem" }}>
                No coin transactions yet.
              </p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
                  <thead>
                    <tr style={{ textAlign: "left", borderBottom: "1px solid var(--border)", color: "var(--muted)" }}>
                      <th style={{ padding: "0.5rem 0.5rem 0.5rem 0" }}>Change</th>
                      <th style={{ padding: "0.5rem" }}>Reason</th>
                      <th style={{ padding: "0.5rem" }}>Reference</th>
                      <th style={{ padding: "0.5rem 0 0.5rem 0.5rem" }}>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry) => (
                      <tr key={entry.id} style={{ borderBottom: "1px solid var(--border)" }}>
                        <td
                          style={{
                            padding: "0.55rem 0.5rem 0.55rem 0",
                            fontWeight: 700,
                            color: entry.delta >= 0 ? "#22c55e" : "#f87171",
                          }}
                        >
                          {entry.delta >= 0 ? `+${entry.delta}` : entry.delta} coins
                        </td>
                        <td style={{ padding: "0.55rem" }}>{REASON_LABELS[entry.reason] ?? entry.reason}</td>
                        <td style={{ padding: "0.55rem", color: "var(--muted)" }}>
                          {entry.refId ? <code>{entry.refId.slice(0, 12)}</code> : "-"}
                        </td>
                        <td style={{ padding: "0.55rem 0 0.55rem 0.5rem", color: "var(--muted)" }}>
                          {fmtTime(entry.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
