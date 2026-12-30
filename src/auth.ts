import NextAuth, { type NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import GitHub from "next-auth/providers/github";

// Google is always enabled. GitHub SSO is postponed: it turns on automatically
// once AUTH_GITHUB_ID and AUTH_GITHUB_SECRET are provided (and the callback
// <AUTH_URL>/api/auth/callback/github is registered on the GitHub OAuth App).
const providers: NextAuthConfig["providers"] = [Google];
if (process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET) {
  providers.push(GitHub);
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  providers,
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  pages: { signIn: "/signin", error: "/signin" },
});

export function githubEnabled(): boolean {
  return Boolean(process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET);
}
