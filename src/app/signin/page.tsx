import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signIn, githubEnabled } from "@/auth";

interface SignInPageProps {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}

function safeCallback(raw: string | undefined): string {
  if (!raw) return "/";
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  try {
    const u = new URL(raw);
    if (process.env.AUTH_URL && u.origin === new URL(process.env.AUTH_URL).origin) {
      return u.pathname + u.search;
    }
  } catch {
    // ignore
  }
  return "/";
}

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = await searchParams;
  const callbackUrl = safeCallback(params.callbackUrl);
  const session = await auth();
  if (session?.user?.email) redirect(callbackUrl);

  return (
    <main className="container" style={{ maxWidth: 460 }}>
      <h1>Sign in to KubeLab</h1>
      <p style={{ color: "var(--muted)" }}>Use your Google account to launch hands-on Kubernetes practice labs.</p>
      {params.error && (
        <p style={{ color: "#f87171" }}>Sign-in failed ({params.error}). Please try again.</p>
      )}
      <section className="card" style={{ marginTop: "1rem" }}>
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: callbackUrl });
          }}
        >
          <button type="submit" className="btn" style={{ width: "100%", fontSize: "1rem" }}>
            Continue with Google
          </button>
        </form>
        {githubEnabled() && (
          <form
            action={async () => {
              "use server";
              await signIn("github", { redirectTo: callbackUrl });
            }}
            style={{ marginTop: "0.75rem" }}
          >
            <button type="submit" className="btn" style={{ width: "100%", fontSize: "1rem" }}>
              Continue with GitHub
            </button>
          </form>
        )}
      </section>
      <p style={{ marginTop: "1rem" }}>
        <Link href="/">Back to lab catalog</Link>
      </p>
    </main>
  );
}
