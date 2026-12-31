import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { IDENTITY_COOKIE, IDENTITY_TTL_SECONDS, signIdentityToken } from "@/lib/identity";
import { auth, signIn, githubEnabled, devLoginEnabled } from "@/auth";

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
        {devLoginEnabled() && (
          <div style={{ marginTop: "1.25rem", paddingTop: "1rem", borderTop: "1px solid var(--border, #334155)" }}>
            <p style={{ margin: "0 0 0.75rem", fontSize: "0.9rem", color: "var(--muted)" }}>
              Dev login (local only)
            </p>
            <form
              action={async (formData: FormData) => {
                "use server";
                const email = String(formData.get("email") ?? "").trim();
                const name = String(formData.get("name") ?? "").trim();
                await signIn("dev", { email, name, redirect: false });
                if (process.env.AUTH_SECRET) {
                  const token = await signIdentityToken(process.env.AUTH_SECRET, {
                    email,
                    name: name || email.split("@")[0],
                    sub: email.toLowerCase(),
                    provider: "dev",
                  });
                  const jar = await cookies();
                  const secure = (process.env.AUTH_URL ?? "").startsWith("https://");
                  jar.set(IDENTITY_COOKIE, token, {
                    httpOnly: true,
                    secure,
                    sameSite: "lax",
                    path: "/",
                    maxAge: IDENTITY_TTL_SECONDS,
                  });
                }
                redirect(callbackUrl);
              }}
              style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}
            >
              <input
                type="email"
                name="email"
                required
                placeholder="dev@localhost"
                aria-label="Email"
                style={{ padding: "0.5rem 0.75rem", borderRadius: 6, border: "1px solid #475569", background: "transparent", color: "inherit" }}
              />
              <input
                type="text"
                name="name"
                placeholder="Name (optional)"
                aria-label="Name"
                style={{ padding: "0.5rem 0.75rem", borderRadius: 6, border: "1px solid #475569", background: "transparent", color: "inherit" }}
              />
              <button type="submit" className="btn" style={{ width: "100%", fontSize: "0.95rem" }}>
                Dev login
              </button>
            </form>
          </div>
        )}
      </section>
      <p style={{ marginTop: "1rem" }}>
        <Link href="/">Back to lab catalog</Link>
      </p>
    </main>
  );
}
