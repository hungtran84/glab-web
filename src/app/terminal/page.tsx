import Link from "next/link";
import TerminalView from "@/components/TerminalView";

interface TerminalPageProps {
  searchParams: Promise<{ scenario?: string }>;
}

export default async function TerminalPage({ searchParams }: TerminalPageProps) {
  const params = await searchParams;
  const scenarioId = params.scenario ?? "k8s-crashloop-debug";

  return (
    <main className="container">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
        <div>
          <h1 style={{ margin: 0 }}>Lab Terminal</h1>
          <p style={{ color: "var(--muted)", margin: "0.25rem 0 0" }}>
            Scenario: <code>{scenarioId}</code>
          </p>
        </div>
        <Link href="/">Back to Scenarios</Link>
      </div>
      <TerminalView scenarioId={scenarioId} />
    </main>
  );
}
