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
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1 style={{ margin: 0 }}>Lab Terminal</h1>
        <Link href="/">Back to Scenarios</Link>
      </div>
      <p style={{ color: "var(--muted)" }}>
        Active scenario: <code>{scenarioId}</code>
      </p>
      <TerminalView scenarioId={scenarioId} />
    </main>
  );
}
