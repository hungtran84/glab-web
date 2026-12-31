import NextAuth, { type NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import GitHub from "next-auth/providers/github";
import Credentials from "next-auth/providers/credentials";
import { isDevLoginEnabled } from "@/lib/dev-login";

// Google is always enabled. GitHub SSO is postponed: it turns on automatically
// once AUTH_GITHUB_ID and AUTH_GITHUB_SECRET are provided (and the callback
// <AUTH_URL>/api/auth/callback/github is registered on the GitHub OAuth App).
const providers: NextAuthConfig["providers"] = [Google];
if (process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET) {
  providers.push(GitHub);
}

// Opt-in local dev login: only enabled when AUTH_DEV_LOGIN=true AND AUTH_URL
// points to localhost or 127.0.0.1. Never active on non-localhost deployments.
const devLoginAllowed = isDevLoginEnabled();
if (devLoginAllowed) {
  providers.push(
    Credentials({
      id: "dev",
      name: "Dev login",
      credentials: {
        email: { label: "Email", type: "email" },
        name: { label: "Name", type: "text" },
      },
      authorize(credentials) {
        if (!isDevLoginEnabled(process.env, () => {})) {
          return null;
        }
        const rawEmail =
          typeof credentials?.email === "string"
            ? credentials.email.trim().toLowerCase()
            : "";
        if (!rawEmail || !rawEmail.includes("@")) {
          return null;
        }
        const rawName =
          typeof credentials?.name === "string" ? credentials.name.trim() : "";
        return {
          id: rawEmail,
          email: rawEmail,
          name: rawName || rawEmail.split("@")[0],
        };
      },
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  providers,
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  pages: { signIn: "/signin", error: "/signin" },
  callbacks: {
    jwt({ token, account }) {
      if (account?.provider) {
        token.provider = account.provider;
      }
      return token;
    },
    session({ session, token }) {
      if (typeof token.provider === "string") {
        (session as { provider?: string }).provider = token.provider;
      }
      return session;
    },
  },
});

export function githubEnabled(): boolean {
  return Boolean(process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET);
}

export function devLoginEnabled(): boolean {
  return devLoginAllowed;
}
