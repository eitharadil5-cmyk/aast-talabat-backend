// Runs the real API against an in-memory Postgres (PGlite) with the schema and
// seed data applied, plus demo accounts. No Supabase needed. LOCAL USE ONLY.
//   npm run dev:local     -> API on http://localhost:3000
//   cd frontend && npm run dev -> UI on http://localhost:5173
import { readFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const PG_PORT = 54330;
process.env.NODE_ENV = "development";
process.env.JWT_SECRET ||= "local-dev-secret-local-dev-secret-123";
process.env.FRONTEND_URL ||= "http://localhost:5173";
process.env.DB_POOL_MAX = "1";
process.env.DATABASE_URL = `postgresql://postgres:postgres@127.0.0.1:${PG_PORT}/postgres`;

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

const db = await PGlite.create();
await db.exec(read("supabase-migration.sql"));
await db.exec(read("supabase-seed.sql"));

const demo = [
  { name: "Demo Student", username: "student", email: "student@local.test", role: "student" },
  { name: "Demo Vendor", username: "vendor", email: "vendor@local.test", role: "vendor" },
  { name: "Demo Staff", username: "staff", email: "staff@local.test", role: "staff" }
];
const hash = await bcrypt.hash("password123", 10);
for (const u of demo) {
  await db.query(
    "INSERT INTO users (name, username, email, password_hash, role) VALUES ($1,$2,$3,$4,$5)",
    [u.name, u.username, u.email, hash, u.role]
  );
}
// Give the demo vendor the first seeded restaurant so the dashboard has data.
await db.exec(`UPDATE restaurants SET owner_user_id = (SELECT id FROM users WHERE username = 'vendor')
               WHERE id = (SELECT id FROM restaurants ORDER BY name LIMIT 1)`);

await new PGLiteSocketServer({ db, port: PG_PORT, host: "127.0.0.1" }).start();

const { default: app } = await import("../src/app.js");
const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`\nLocal API on http://localhost:${port}  (in-memory database, resets on restart)`);
  console.log("Demo logins (password: password123): student@local.test, vendor@local.test, staff@local.test");
});
