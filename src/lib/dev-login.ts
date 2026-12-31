export interface DevLoginEnv {
  AUTH_DEV_LOGIN?: string;
  AUTH_URL?: string;
  [key: string]: string | undefined;
}

export function isLocalhostUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl) return false;
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1";
  } catch {
    return false;
  }
}

export function isDevLoginEnabled(
  env: DevLoginEnv = process.env,
  warn: (msg: string) => void = console.warn,
): boolean {
  if (env.AUTH_DEV_LOGIN !== "true") {
    return false;
  }
  if (!isLocalhostUrl(env.AUTH_URL)) {
    warn(
      `[auth] AUTH_DEV_LOGIN=true is ignored because AUTH_URL (${env.AUTH_URL || "unset"}) is not localhost or 127.0.0.1.`,
    );
    return false;
  }
  return true;
}
