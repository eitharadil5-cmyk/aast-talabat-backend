import express from "express";
import cors from "cors";
import * as helmetModule from "helmet";
import cookieParser from "cookie-parser";
import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import { isOriginAllowed } from "./config.js";
import { pool } from "./db/pool.js";
import { checkSchema } from "./db/schema-check.js";
import { errorHandler, notFoundHandler } from "./utils/errors.js";
import { serveSpa } from "./spa-handler.js";
import { requireTrustedOrigin } from "./middleware/origin.js";
import authRoutes from "./routes/auth.routes.js";
import restaurantRoutes from "./routes/restaurant.routes.js";
import menuRoutes from "./routes/menu.routes.js";
import pickupRoutes from "./routes/pickup.routes.js";
import orderRoutes from "./routes/order.routes.js";
import profileRoutes from "./routes/profile.routes.js";

// helmet's default export is typed differently depending on the TypeScript
// module mode (Vercel compiles differently from local tsc), so resolve it
// defensively. At runtime both shapes resolve to the same function.
const helmet: (options?: unknown) => express.RequestHandler =
  (helmetModule as any).default?.default ?? (helmetModule as any).default ?? (helmetModule as any);

const app = express();

// Vercel (and most hosts) sit behind a proxy. Without this every client shares
// the proxy's IP and the rate limiter below would throttle all users together.
app.set("trust proxy", 1);

app.use(helmet({
  contentSecurityPolicy: {
    // useDefaults keeps helmet's strict policy; only allow vendor-supplied https images on top.
    useDefaults: true,
    directives: { "img-src": ["'self'", "data:", "https:"] }
  }
}));
app.use(cors({
  origin: (origin, callback) => callback(null, isOriginAllowed(origin)),
  credentials: true
}));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(requireTrustedOrigin);

const limiterMessage = { error: "Too many attempts. Please try again later." };

// Keyed by IP *and* email: when the frontend proxies /api to this backend, many
// users can appear to share one IP, so an IP-only key would throttle everyone.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: limiterMessage,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    return `${ipKeyGenerator(req.ip ?? "")}|${email}`;
  }
});

const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: limiterMessage
});

app.get("/api", (_req, res) => {
  res.json({ name: "aast-talabat-backend", status: "ok" });
});

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

// Verifies the Vercel -> Supabase connection (DATABASE_URL, SSL, credentials).
app.get("/api/health/db", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch (err) {
    console.error("Database health check failed:", (err as Error).message);
    res.status(503).json({ status: "error", database: "unreachable" });
  }
});

// Lists any table/column the API needs but the database lacks (fix: run supabase-migration.sql).
app.get("/api/health/schema", async (_req, res) => {
  try {
    const report = await checkSchema();
    res.status(report.ok ? 200 : 503).json({ status: report.ok ? "ok" : "schema_mismatch", missing: report.missing });
  } catch (err) {
    console.error("Schema health check failed:", (err as Error).message);
    res.status(503).json({ status: "error", database: "unreachable" });
  }
});

app.use("/api/auth/login", loginLimiter);
app.use("/api/auth/register", registerLimiter);
app.use("/api/auth", authRoutes);
app.use("/api/restaurants", restaurantRoutes);
app.use("/api/menu-items", menuRoutes);
app.use("/api/pickup-points", pickupRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/profile", profileRoutes);

// Website: static files and client-side routes (/login, /cart, ...) for any non-API GET.
app.get(/^\/(?!api(?:\/|$)).*/, serveSpa);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
