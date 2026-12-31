import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { IDENTITY_COOKIE, IDENTITY_TTL_SECONDS, signIdentityToken } from "@/lib/identity";

function publicOrigin(req: { nextUrl: URL; headers: Headers }): string {
  if (process.env.AUTH_URL) return new URL(process.env.AUTH_URL).origin;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol.replace(":", "");
  return host ? `${proto}://${host}` : req.nextUrl.origin;
}

export default auth(async (req) => {
  const { pathname, search } = req.nextUrl;
  const origin = publicOrigin(req);
  const secure = origin.startsWith("https://");
  const email = req.auth?.user?.email ?? "";

  if (pathname.startsWith("/terminal") && !email) {
    const signInUrl = new URL("/signin", origin);
    signInUrl.searchParams.set("callbackUrl", pathname + search);
    return NextResponse.redirect(signInUrl);
  }

  const res = NextResponse.next();
  const secret = process.env.AUTH_SECRET;
  if (email && secret) {
    const provider = (req.auth as { provider?: string } | null)?.provider ?? "google";
    const token = await signIdentityToken(secret, {
      email,
      name: req.auth?.user?.name,
      sub: req.auth?.user?.id ?? email,
      provider,
    });
    res.cookies.set(IDENTITY_COOKIE, token, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: IDENTITY_TTL_SECONDS,
    });
  } else if (req.cookies.has(IDENTITY_COOKIE)) {
    res.cookies.set(IDENTITY_COOKIE, "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 });
  }
  return res;
});

export const config = {
  // Page routes only. /api/auth/* is handled by Auth.js, /api/healthz stays open,
  // and /api/v1/* plus /ws/* are served by glab-api, which verifies glab_identity itself.
  matcher: ["/", "/terminal/:path*", "/signin"],
};
