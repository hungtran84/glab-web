// Short-lived HS256 identity token that glab-api verifies with the shared AUTH_SECRET.
// It is delivered in the HttpOnly cookie "glab_identity" on the same origin, so the
// browser sends it automatically on /api/v1/* calls and on the /ws/* WebSocket upgrade.

export const IDENTITY_COOKIE = "glab_identity";
export const IDENTITY_TTL_SECONDS = 8 * 60 * 60;

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export interface IdentityInput {
  email: string;
  name?: string | null;
  sub?: string | null;
  provider?: string | null;
  image?: string | null;
}

export async function signIdentityToken(secret: string, id: IdentityInput): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "HS256", typ: "JWT" };
  const payload = {
    iss: "glab-web",
    aud: "glab-api",
    sub: id.sub ?? id.email,
    email: id.email.toLowerCase(),
    name: id.name ?? "",
    provider: id.provider ?? "google",
    image: id.image ?? "",
    iat: now,
    exp: now + IDENTITY_TTL_SECONDS,
  };
  const enc = new TextEncoder();
  const signingInput = `${b64url(enc.encode(JSON.stringify(header)))}.${b64url(enc.encode(JSON.stringify(payload)))}`;
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(signingInput));
  return `${signingInput}.${b64url(new Uint8Array(sig))}`;
}
