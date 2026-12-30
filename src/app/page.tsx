import Link from "next/link";

const scenarios = [
  {
    id: "k8s-crashloop-debug",
    title: "Debug a CrashLoopBackOff Pod",
    difficulty: "Beginner",
    ttl: "2h",
  },
  {
    id: "k8s-netpol-isolate",
    title: "Restrict Pod Egress with NetworkPolicy",
    difficulty: "Intermediate",
    ttl: "2h",
  },
];

export default function HomePage() {
  return (
    <main className="container">
      <span className="badge">GKE Autopilot + vCluster</span>
      <h1>g-lab Simulator</h1>
      <p style={{ color: "var(--muted)" }}>
        Select a scenario to launch an isolated Kubernetes lab environment.
      </p>

      {scenarios.map((scenario) => (
        <section key={scenario.id} className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ margin: 0, fontSize: "1.1rem" }}>{scenario.title}</h2>
            <span className="badge">{scenario.difficulty}</span>
          </div>
          <p style={{ color: "var(--muted)", margin: "0.5rem 0" }}>
            ID: <code>{scenario.id}</code> | TTL: {scenario.ttl}
          </p>
          <Link className="btn" href={`/terminal?scenario=${scenario.id}`}>
            Open Terminal Workspace
          </Link>
        </section>
      ))}
    </main>
  );
}
