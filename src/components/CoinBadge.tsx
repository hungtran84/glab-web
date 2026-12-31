"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

interface MeResponse {
  enabled: boolean;
  user?: {
    balance?: number;
  };
}

export default function CoinBadge() {
  const [balance, setBalance] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      let res = await fetch("/api/v1/me", { cache: "no-store" });
      if (res.status === 401) {
        await fetch("/", { cache: "no-store" }).catch(() => {});
        res = await fetch("/api/v1/me", { cache: "no-store" });
      }
      if (!res.ok) return;
      const data = (await res.json()) as MeResponse;
      if (data.enabled && typeof data.user?.balance === "number") {
        setBalance(data.user.balance);
      } else {
        setBalance(null);
      }
    } catch {
      // ignore transient errors
    }
  }, []);

  useEffect(() => {
    void load();
    const handler = () => {
      void load();
    };
    window.addEventListener("kubelab:balance-changed", handler);
    return () => window.removeEventListener("kubelab:balance-changed", handler);
  }, [load]);

  if (balance === null) return null;

  return (
    <Link
      href="/profile"
      title="View profile and coin history"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.35rem",
        padding: "0.28rem 0.65rem",
        borderRadius: "999px",
        border: "1px solid var(--border)",
        background: "rgba(56, 189, 248, 0.12)",
        color: "var(--accent)",
        fontSize: "0.82rem",
        fontWeight: 600,
        textDecoration: "none",
        whiteSpace: "nowrap",
        flexShrink: 0,
      }}
    >
      <span>{balance}</span>
      <span style={{ opacity: 0.85 }}>{balance === 1 ? "coin" : "coins"}</span>
    </Link>
  );
}
