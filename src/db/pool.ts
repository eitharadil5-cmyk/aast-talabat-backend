import pg from "pg";

let instance: pg.Pool | undefined;

/** Remove sslmode from the URL: pg lets it override our explicit `ssl` option,
 *  and `sslmode=require` would then reject Supabase's certificate chain. */
function stripSslMode(url: string): string {
  return url
    .replace(/([?&])sslmode=[^&]*&?/i, "$1")
    .replace(/[?&]$/, "");
}

function buildSsl(url: string): pg.PoolConfig["ssl"] {
  if (process.env.DATABASE_SSL === "false") return false;
  if (/@(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(url)) return false;
  if (process.env.DATABASE_SSL_CA) {
    return { ca: process.env.DATABASE_SSL_CA.replace(/\\n/g, "\n"), rejectUnauthorized: true };
  }
  // Supabase poolers present a certificate chain that is not in Node's store.
  return { rejectUnauthorized: false };
}

/** Created lazily so a missing env var produces a clear per-request error
 *  instead of crashing the serverless function at import time. */
export function getPool(): pg.Pool {
  if (instance) return instance;

  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error("DATABASE_URL is not configured.");

  const onServerless = Boolean(process.env.VERCEL);
  instance = new pg.Pool({
    connectionString: stripSslMode(raw),
    ssl: buildSsl(raw),
    max: Number(process.env.DB_POOL_MAX) || (onServerless ? 3 : 10),
    idleTimeoutMillis: onServerless ? 10_000 : 30_000,
    connectionTimeoutMillis: 10_000,
    allowExitOnIdle: onServerless
  });

  // Without a listener an error on an idle client crashes the process.
  instance.on("error", (err) => {
    console.error("Unexpected PostgreSQL pool error:", err.message);
  });

  return instance;
}

export const pool = {
  query: <R extends pg.QueryResultRow = any>(text: string, values?: unknown[]) =>
    getPool().query<R>(text, values as any[]),
  connect: () => getPool().connect()
};

export async function closePool(): Promise<void> {
  if (instance) {
    await instance.end();
    instance = undefined;
  }
}
