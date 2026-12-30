import Link from "next/link";
import { redirect } from "next/navigation";
import TerminalView from "@/components/TerminalView";
import { auth } from "@/auth";

interface TerminalPageProps {
  searchParams: Promise<{ scenario?: string }>;
}

export default async function TerminalPage({ searchParams }: TerminalPageProps) {
  const params = await searchParams;
  const scenarioId = params.scenario ?? "k8s-crashloop-debug";

  const session = await auth();
  if (!session?.user?.email) {
    redirect("/signin?callbackUrl=" + encodeURIComponent("/terminal?scenario=" + scenarioId));
  }

  return (
    <main className="workspace-container">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.85rem", gap: "1rem", flexWrap: "wrap" }}>
        <div>
          <Link href="/" style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
            &larr; Back to Lab Catalog
          </Link>
        </div>
        <code style={{ fontSize: "0.82rem", color: "var(--muted)" }}>{scenarioId}</code>
      </div>
      <TerminalView scenarioId={scenarioId} />
    </main>
  );
}
