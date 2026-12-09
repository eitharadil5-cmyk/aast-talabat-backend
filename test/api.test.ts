import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

// Environment must be set before the app (and its lazy pool) is first used.
const PG_PORT = 54329;
process.env.NODE_ENV = "development";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
process.env.FRONTEND_URL = "https://frontend.example.com/";
process.env.DB_POOL_MAX = "1"; // PGlite socket serves one connection at a time
// sslmode=require must be tolerated (Supabase URLs usually carry it)
process.env.DATABASE_URL = `postgresql://postgres:postgres@127.0.0.1:${PG_PORT}/postgres?sslmode=require`;

let db: PGlite;
let pgServer: PGLiteSocketServer;
let http: Server;
let base: string;
let closePool: () => Promise<void>;

const ORIGIN = "https://frontend.example.com";

async function call(method: string, path: string, body?: unknown, cookie?: string, origin = ORIGIN) {
  const res = await fetch(base + path, {
    method,
    headers: {
      "content-type": "application/json",
      ...(cookie ? { cookie } : {}),
      ...(origin ? { origin } : {})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  const setCookie = res.headers.get("set-cookie");
  return { status: res.status, json, text, cookie: setCookie?.split(";")[0], headers: res.headers };
}

before(async () => {
  db = await PGlite.create();
  const sql = readFileSync(new URL("../supabase-migration.sql", import.meta.url), "utf8");
  await db.exec(sql);
  await db.exec(sql); // must be idempotent
  pgServer = new PGLiteSocketServer({ db, port: PG_PORT, host: "127.0.0.1" });
  await pgServer.start();

  const { default: app } = await import("../src/app.js");
  ({ closePool } = await import("../src/db/pool.js"));
  http = app.listen(0);
  base = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
});

after(async () => {
  http?.close();
  await closePool?.();
  await pgServer?.stop();
  await db?.close();
});

const student = { name: "Sara Ali", username: "sara_ali", email: "Sara@Example.com", password: "password123" };
let studentCookie = "";
let vendorCookie = "";
let staffCookie = "";
let restaurantId = "";
let itemId = "";
let pickupId = "";
let orderId = "";

test("health + db health", async () => {
  assert.equal((await call("GET", "/api/health")).status, 200);
  const r = await call("GET", "/api/health/db");
  assert.equal(r.status, 200);
  assert.equal(r.json.database, "connected");
});

test("schema health reports a matching database", async () => {
  const r = await call("GET", "/api/health/schema");
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, { status: "ok", missing: {} });
});

test("unknown route returns JSON 404", async () => {
  const r = await call("GET", "/api/nope");
  assert.equal(r.status, 404);
  assert.equal(r.json.error, "Route not found.");
});

test("client-side routes get the app shell, /api misses stay JSON", async () => {
  const page = await call("GET", "/login", undefined, undefined, "");
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-type") ?? "", /text\/html/);
  assert.match(page.text, /<html/i);
  const asset = await call("GET", "/assets/missing-file.js", undefined, undefined, "");
  assert.equal(asset.status, 404); // a missing script must never come back as HTML
  assert.doesNotMatch(asset.text, /<html/i);
  const miss = await call("GET", "/api/definitely-missing", undefined, undefined, "");
  assert.equal(miss.status, 404);
  assert.equal(miss.json.error, "Route not found.");
});

test("requests from the app's own origin are trusted even if FRONTEND_URL differs", async () => {
  const r = await call("POST", "/api/auth/logout", {}, undefined, base);
  assert.equal(r.status, 200);
});

test("malformed JSON returns 400, not 500", async () => {
  const res = await fetch(base + "/api/auth/login", {
    method: "POST", headers: { "content-type": "application/json", origin: ORIGIN }, body: "{bad"
  });
  assert.equal(res.status, 400);
});

test("CORS allows configured origin (trailing slash tolerated) and blocks others", async () => {
  const ok = await call("GET", "/api/health", undefined, undefined, ORIGIN);
  assert.equal(ok.headers.get("access-control-allow-origin"), ORIGIN);
  assert.equal(ok.headers.get("access-control-allow-credentials"), "true");
  const bad = await call("GET", "/api/health", undefined, undefined, "https://evil.example.com");
  assert.equal(bad.headers.get("access-control-allow-origin"), null);
});

test("state-changing request from untrusted origin is rejected", async () => {
  const r = await call("POST", "/api/auth/logout", {}, undefined, "https://evil.example.com");
  assert.equal(r.status, 403);
});

test("register validates, creates student, sets cookie, lowercases email", async () => {
  const bad = await call("POST", "/api/auth/register", { ...student, password: "short" });
  assert.equal(bad.status, 400);

  const r = await call("POST", "/api/auth/register", student);
  assert.equal(r.status, 201);
  assert.equal(r.json.user.role, "student");
  assert.equal(r.json.user.email, "sara@example.com");
  assert.equal(r.json.user.password_hash, undefined);
  assert.ok(r.cookie?.startsWith("aast_token="));
  studentCookie = r.cookie!;

  const dup = await call("POST", "/api/auth/register", student);
  assert.equal(dup.status, 409);
});

test("login works, wrong password and unknown email give same 401", async () => {
  const ok = await call("POST", "/api/auth/login", { email: "sara@example.com", password: "password123" });
  assert.equal(ok.status, 200);
  const wrong = await call("POST", "/api/auth/login", { email: "sara@example.com", password: "nope" });
  const unknown = await call("POST", "/api/auth/login", { email: "x@example.com", password: "nope" });
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.equal(wrong.json.error, unknown.json.error);
});

test("login rate limit is per email, so one locked account does not block others", async () => {
  let last = 0;
  for (let i = 0; i < 12; i++) {
    last = (await call("POST", "/api/auth/login", { email: "victim@example.com", password: "wrong-password" })).status;
  }
  assert.equal(last, 429);
  const other = await call("POST", "/api/auth/login", { email: "sara@example.com", password: "password123" });
  assert.equal(other.status, 200);
});

test("/me requires auth and returns the user", async () => {
  assert.equal((await call("GET", "/api/auth/me")).status, 401);
  const r = await call("GET", "/api/auth/me", undefined, studentCookie);
  assert.equal(r.status, 200);
  assert.equal(r.json.user.username, "sara_ali");
});

test("profile update + username conflict", async () => {
  await call("POST", "/api/auth/register", { name: "Omar", username: "omar", email: "omar@example.com", password: "password123" });
  const r = await call("PATCH", "/api/profile", { username: "omar" }, studentCookie);
  assert.equal(r.status, 409);
  const ok = await call("PATCH", "/api/profile", { name: "Sara A." }, studentCookie);
  assert.equal(ok.status, 200);
  assert.equal(ok.json.profile.name, "Sara A.");
});

test("vendor/staff setup (roles are assigned in DB) and permissions", async () => {
  for (const [u, role] of [["vendor1", "vendor"], ["staff1", "staff"]] as const) {
    await call("POST", "/api/auth/register", { name: u, username: u, email: `${u}@example.com`, password: "password123" });
    await db.query("UPDATE users SET role = $1 WHERE username = $2", [role, u]);
    const l = await call("POST", "/api/auth/login", { email: `${u}@example.com`, password: "password123" });
    if (role === "vendor") vendorCookie = l.cookie!; else staffCookie = l.cookie!;
  }
  // students cannot create restaurants / pickup points
  const r = await call("POST", "/api/restaurants", { name: "Nope", type: "restaurant" }, studentCookie);
  assert.equal(r.status, 403);
  const p = await call("POST", "/api/pickup-points", { name: "Gate", location: "Main" }, vendorCookie);
  assert.equal(p.status, 403);
});

test("vendor creates restaurant + menu item; staff creates pickup point", async () => {
  const r = await call("POST", "/api/restaurants", { name: "Burger Hub", type: "restaurant", location: "Block A" }, vendorCookie);
  assert.equal(r.status, 201);
  restaurantId = r.json.restaurant.id;

  const bad = await call("POST", "/api/menu-items", { restaurant_id: restaurantId, name: "X", price: 5, image_url: "javascript:alert(1)" }, vendorCookie);
  assert.equal(bad.status, 400);

  const m = await call("POST", "/api/menu-items", { restaurant_id: restaurantId, name: "Burger", price: 49.99, category: "Mains" }, vendorCookie);
  assert.equal(m.status, 201);
  itemId = m.json.menu_item.id;

  const pp = await call("POST", "/api/pickup-points", { name: "Gate 1", location: "Main gate" }, staffCookie);
  assert.equal(pp.status, 201);
  pickupId = pp.json.pickup_point.id;

  assert.equal((await call("GET", "/api/restaurants")).json.restaurants.length, 1);
  const mine = await call("GET", "/api/restaurants/mine", undefined, vendorCookie);
  assert.equal(mine.json.restaurants.length, 1);
  assert.equal((await call("GET", "/api/restaurants/mine", undefined, studentCookie)).status, 403);
  assert.equal((await call("GET", `/api/menu-items/restaurant/${restaurantId}`)).json.menu_items.length, 1);
  assert.equal((await call("GET", "/api/pickup-points")).json.pickup_points.length, 1);
});

test("invalid uuid in path is 400 (not 500)", async () => {
  assert.equal((await call("GET", "/api/restaurants/not-a-uuid")).status, 400);
});

test("order creation computes totals server-side", async () => {
  const r = await call("POST", "/api/orders", {
    restaurant_id: restaurantId, order_type: "food", pickup_point_id: pickupId,
    items: [{ menu_item_id: itemId, quantity: 3 }]
  }, studentCookie);
  assert.equal(r.status, 201, r.text);
  assert.equal(r.json.order.total_amount, "149.97");
  orderId = r.json.order.id;

  const mismatch = await call("POST", "/api/orders", {
    restaurant_id: restaurantId, order_type: "pharmacy", pickup_point_id: pickupId,
    items: [{ menu_item_id: itemId, quantity: 1 }]
  }, studentCookie);
  assert.equal(mismatch.status, 400);

  const dupItems = await call("POST", "/api/orders", {
    restaurant_id: restaurantId, order_type: "food", pickup_point_id: pickupId,
    items: [{ menu_item_id: itemId, quantity: 1 }, { menu_item_id: itemId, quantity: 1 }]
  }, studentCookie);
  assert.equal(dupItems.status, 400);

  // vendors cannot place orders
  const v = await call("POST", "/api/orders", {
    restaurant_id: restaurantId, order_type: "food", pickup_point_id: pickupId,
    items: [{ menu_item_id: itemId, quantity: 1 }]
  }, vendorCookie);
  assert.equal(v.status, 403);
});

test("failed order leaves no partial rows (rollback)", async () => {
  const before = (await db.query("SELECT COUNT(*)::int AS n FROM orders")).rows[0] as any;
  const r = await call("POST", "/api/orders", {
    restaurant_id: restaurantId, order_type: "food", pickup_point_id: pickupId,
    items: [{ menu_item_id: "00000000-0000-0000-0000-000000000000", quantity: 1 }]
  }, studentCookie);
  assert.equal(r.status, 400);
  const after = (await db.query("SELECT COUNT(*)::int AS n FROM orders")).rows[0] as any;
  assert.equal(after.n, before.n);
});

test("order visibility per role", async () => {
  const mine = await call("GET", "/api/orders", undefined, studentCookie);
  assert.equal(mine.json.orders.length, 1);
  const vendor = await call("GET", "/api/orders", undefined, vendorCookie);
  assert.equal(vendor.json.orders.length, 1);
  const staff = await call("GET", "/api/orders", undefined, staffCookie);
  assert.equal(staff.json.orders.length, 1);

  const detail = await call("GET", `/api/orders/${orderId}`, undefined, studentCookie);
  assert.equal(detail.status, 200);
  assert.equal(detail.json.items.length, 1);
  assert.equal(detail.json.order.owner_user_id, undefined);

  // another student cannot read it
  const other = await call("POST", "/api/auth/login", { email: "omar@example.com", password: "password123" });
  assert.equal((await call("GET", `/api/orders/${orderId}`, undefined, other.cookie)).status, 403);
});

test("status transitions are enforced and only vendor/staff may change them", async () => {
  assert.equal((await call("PATCH", `/api/orders/${orderId}/status`, { status: "confirmed" }, studentCookie)).status, 403);
  assert.equal((await call("PATCH", `/api/orders/${orderId}/status`, { status: "completed" }, vendorCookie)).status, 400);
  for (const s of ["confirmed", "preparing", "ready_for_pickup", "completed"]) {
    const r = await call("PATCH", `/api/orders/${orderId}/status`, { status: s }, vendorCookie);
    assert.equal(r.status, 200, r.text);
  }
});

test("vendor can list and re-enable unavailable items", async () => {
  await call("PATCH", `/api/menu-items/${itemId}`, { is_available: false }, vendorCookie);
  assert.equal((await call("GET", `/api/menu-items/restaurant/${restaurantId}`)).json.menu_items.length, 0);
  const all = await call("GET", `/api/menu-items/restaurant/${restaurantId}/manage`, undefined, vendorCookie);
  assert.equal(all.json.menu_items.length, 1);
  const r = await call("PATCH", `/api/menu-items/${itemId}`, { is_available: true }, vendorCookie);
  assert.equal(r.json.menu_item.is_available, true);
});

test("logout clears the cookie", async () => {
  const r = await call("POST", "/api/auth/logout", {}, studentCookie);
  assert.equal(r.status, 200);
  assert.match(r.headers.get("set-cookie") ?? "", /aast_token=;/);
});
