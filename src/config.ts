const isProduction = () => process.env.NODE_ENV === "production";

function normalizeOrigin(value: string): string {
  return value.trim().replace(/\/+$/, "").toLowerCase();
}

/**
 * Allowed browser origins. FRONTEND_URL may hold several comma-separated URLs
 * (e.g. production + preview). Trailing slashes are ignored so a common
 * misconfiguration (`https://app.vercel.app/`) does not silently break CORS.
 * In production nothing is allowed unless FRONTEND_URL is set (fail closed).
 */
export function getAllowedOrigins(): string[] {
  const raw = process.env.FRONTEND_URL;
  if (!raw || !raw.trim()) {
    return isProduction() ? [] : ["http://localhost:5173"];
  }
  return raw.split(",").map(normalizeOrigin).filter(Boolean);
}

export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true; // non-browser clients (curl, server-to-server)
  return getAllowedOrigins().includes(normalizeOrigin(origin));
}

export function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not configured.");
  }
  if (isProduction() && secret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters in production.");
  }
  return new TextEncoder().encode(secret);
}

export function getCookieOptions() {
  const sameSiteEnv = process.env.COOKIE_SAMESITE?.toLowerCase();
  const sameSite: "lax" | "strict" | "none" =
    sameSiteEnv === "lax" || sameSiteEnv === "strict" || sameSiteEnv === "none"
      ? sameSiteEnv
      : isProduction()
        ? "none"
        : "lax";

  return {
    httpOnly: true,
    // SameSite=None is only accepted by browsers together with Secure.
    secure: isProduction() || sameSite === "none",
    sameSite,
    path: "/",
    ...(process.env.COOKIE_DOMAIN ? { domain: process.env.COOKIE_DOMAIN } : {})
  };
}
