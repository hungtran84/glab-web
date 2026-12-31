"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

export interface ScenarioSummary {
  id: string;
  title: string;
  exam: "CKA" | "CKS" | string;
  domain: string;
  difficulty: "beginner" | "intermediate" | "advanced" | string;
  estimatedMinutes: number;
  nodes: number;
  ttlSeconds: number;
  cost?: number;
  description: string;
}

const DIFFICULTY_LABEL: Record<string, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export default function LabCatalog() {
  const [scenarios, setScenarios] = useState<ScenarioSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [examFilter, setExamFilter] = useState<string>("ALL");
  const [domainFilter, setDomainFilter] = useState<string>("ALL");
  const [difficultyFilter, setDifficultyFilter] = useState<string>("ALL");
  const [topologyFilter, setTopologyFilter] = useState<string>("ALL");
  const [query, setQuery] = useState<string>("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/v1/scenarios");
        if (!res.ok) throw new Error("Failed to load lab catalog");
        const data = (await res.json()) as { scenarios?: ScenarioSummary[] };
        if (active) setScenarios(data.scenarios ?? []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Unable to load labs");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const domains = useMemo(() => {
    const set = new Set<string>();
    for (const s of scenarios) {
      if (examFilter === "ALL" || s.exam === examFilter) set.add(s.domain);
    }
    return Array.from(set).sort();
  }, [scenarios, examFilter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scenarios.filter((s) => {
      if (examFilter !== "ALL" && s.exam !== examFilter) return false;
      if (domainFilter !== "ALL" && s.domain !== domainFilter) return false;
      if (difficultyFilter !== "ALL" && s.difficulty !== difficultyFilter) return false;
      if (topologyFilter === "SINGLE" && s.nodes > 1) return false;
      if (topologyFilter === "MULTI" && s.nodes < 2) return false;
      if (q && !(s.title.toLowerCase().includes(q) || s.description.toLowerCase().includes(q) || s.id.toLowerCase().includes(q) || s.domain.toLowerCase().includes(q))) {
        return false;
      }
      return true;
    });
  }, [scenarios, examFilter, domainFilter, difficultyFilter, topologyFilter, query]);

  const stats = useMemo(() => {
    const cka = scenarios.filter((s) => s.exam === "CKA").length;
    const cks = scenarios.filter((s) => s.exam === "CKS").length;
    const multi = scenarios.filter((s) => s.nodes >= 2).length;
    return { total: scenarios.length, cka, cks, multi };
  }, [scenarios]);

  return (
    <main className="container">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <span className="badge">CKA &amp; CKS Practice Platform</span>
          <h1 style={{ margin: "0.5rem 0 0.35rem" }}>Kubernetes Hands-On Labs</h1>
          <p style={{ color: "var(--muted)", margin: 0, maxWidth: 680 }}>
            Launch an on-demand lab environment, solve exam-style tasks in the browser terminal, and verify your work automatically.
          </p>
        </div>
        {!loading && stats.total > 0 && (
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <span className="badge badge-muted">{stats.total} Labs</span>
            <span className="badge">{stats.cka} CKA</span>
            <span className="badge badge-cks">{stats.cks} CKS</span>
            <span className="badge badge-multi">{stats.multi} Multi-Node</span>
          </div>
        )}
      </div>

      <section
        className="card"
        style={{
          marginTop: "1.25rem",
          display: "flex",
          flexWrap: "wrap",
          gap: "0.75rem",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
          {["ALL", "CKA", "CKS", "Linux", "Database"].map((exam) => (
            <button
              key={exam}
              type="button"
              className={`pill-btn ${examFilter === exam ? "active" : ""}`}
              onClick={() => {
                setExamFilter(exam);
                setDomainFilter("ALL");
              }}
            >
              {exam === "ALL" ? "All Exams" : exam}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", alignItems: "center" }}>
          <select
            aria-label="Filter by domain"
            className="filter-select"
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
          >
            <option value="ALL">All Domains</option>
            {domains.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by difficulty"
            className="filter-select"
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
          >
            <option value="ALL">All Difficulties</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>

          <select
            aria-label="Filter by cluster topology"
            className="filter-select"
            value={topologyFilter}
            onChange={(e) => setTopologyFilter(e.target.value)}
          >
            <option value="ALL">All Topologies</option>
            <option value="SINGLE">1 Node</option>
            <option value="MULTI">Multi-Node (2+)</option>
          </select>

          <input
            type="search"
            aria-label="Search labs"
            className="filter-input"
            placeholder="Search labs..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ minWidth: 180 }}
          />
        </div>
      </section>

      {loading && (
        <p style={{ color: "var(--muted)", marginTop: "1.5rem" }}>Loading lab catalog...</p>
      )}
      {error && (
        <p style={{ color: "var(--danger)", marginTop: "1.5rem" }}>{error}</p>
      )}
      {!loading && !error && filtered.length === 0 && (
        <p style={{ color: "var(--muted)", marginTop: "1.5rem" }}>
          No labs match the current filters.
        </p>
      )}

      <div className="catalog-grid">
        {filtered.map((scenario) => (
          <article
            key={scenario.id}
            className="card"
            style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "0.75rem" }}
          >
            <div>
              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", marginBottom: "0.55rem" }}>
                <span className={`badge ${scenario.exam === "CKS" ? "badge-cks" : ""}`}>{scenario.exam}</span>
                <span className="badge badge-muted">
                  {DIFFICULTY_LABEL[scenario.difficulty] ?? scenario.difficulty}
                </span>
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

              <h2 style={{ margin: "0 0 0.3rem", fontSize: "1.05rem", lineHeight: 1.35 }}>
                {scenario.title}
              </h2>
              <div style={{ fontSize: "0.8rem", color: "var(--accent)", marginBottom: "0.5rem" }}>
                {scenario.domain}
              </div>
              <p style={{ color: "var(--muted)", fontSize: "0.88rem", lineHeight: 1.5, margin: 0 }}>
                {scenario.description}
              </p>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", paddingTop: "0.5rem", borderTop: "1px solid var(--border)" }}>
              <code style={{ fontSize: "0.76rem", color: "var(--muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{scenario.id}</code>
              <Link className="btn" style={{ whiteSpace: "nowrap", flexShrink: 0 }} href={`/terminal?scenario=${encodeURIComponent(scenario.id)}`}>
                Start Lab
              </Link>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
