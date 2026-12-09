import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { checkSchema } from "../src/db/schema-check.js";

const setupSql = readFileSync(new URL("../supabase-reset-and-setup.sql", import.meta.url), "utf8");
const run = (db: PGlite) => (text: string, values: unknown[]) => db.query(text, values as any[]);
const count = async (db: PGlite, table: string) =>
  ((await db.query(`SELECT COUNT(*)::int AS n FROM ${table}`)).rows[0] as { n: number }).n;

test("reset-and-setup works on an empty database and can be re-run", async () => {
  const db = await PGlite.create();
  await db.exec(setupSql);
  await db.exec(setupSql);
  assert.deepEqual(await checkSchema(run(db)), { ok: true, missing: {} });
  assert.equal(await count(db, "restaurants"), 6);
  assert.equal(await count(db, "menu_items"), 80);
  assert.equal(await count(db, "pickup_points"), 5);
  assert.equal(await count(db, "users"), 0);
  await db.close();
});

test("reset-and-setup replaces an old, mismatched schema and its data", async () => {
  const db = await PGlite.create();
  // An "original"-style database: missing columns, wrong shapes, old data, plus an unrelated table.
  await db.exec(`
    CREATE TABLE users (id SERIAL PRIMARY KEY, email TEXT, password TEXT);
    CREATE TABLE restaurants (id SERIAL PRIMARY KEY, title TEXT);
    CREATE TABLE menu_items (id SERIAL PRIMARY KEY, restaurant_id INT, label TEXT, cost NUMERIC);
    CREATE TABLE orders (id SERIAL PRIMARY KEY, user_id INT);
    CREATE TABLE order_items (id SERIAL PRIMARY KEY, order_id INT);
    INSERT INTO users (email, password) VALUES ('old@x.com', 'plain');
    INSERT INTO restaurants (title) VALUES ('Old Place');
    CREATE TABLE unrelated_keep_me (id INT);
    INSERT INTO unrelated_keep_me VALUES (1);
  `);
  const before = await checkSchema(run(db));
  assert.equal(before.ok, false); // proves the drift is detectable

  await db.exec(setupSql);

  assert.deepEqual(await checkSchema(run(db)), { ok: true, missing: {} });
  assert.equal(await count(db, "users"), 0);          // old accounts are gone
  assert.equal(await count(db, "restaurants"), 6);    // old row replaced by seed
  assert.equal(await count(db, "unrelated_keep_me"), 1); // other tables untouched

  // The queries the API runs for the public pages succeed.
  await db.query("SELECT id, name, type, description, location, is_active, created_at FROM restaurants WHERE is_active = TRUE ORDER BY name");
  await db.query("SELECT id, restaurant_id, name, description, price, category, image_url, is_available, created_at FROM menu_items WHERE is_available = TRUE ORDER BY category NULLS LAST, name");
  await db.query("SELECT id, name, location, description, is_active, created_at FROM pickup_points WHERE is_active = TRUE ORDER BY name");
  await db.close();
});

test("the migration alone repairs missing columns on existing tables", async () => {
  const db = await PGlite.create();
  await db.exec(`
    CREATE TABLE users (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name TEXT, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL);
    CREATE TABLE restaurants (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name TEXT NOT NULL);
    CREATE TABLE menu_items (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), restaurant_id UUID, name TEXT, price NUMERIC(10,2));
    CREATE TABLE orders (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID, restaurant_id UUID);
    CREATE TABLE order_items (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), order_id UUID, menu_item_id UUID, quantity INT, unit_price NUMERIC, subtotal NUMERIC);
  `);
  assert.equal((await checkSchema(run(db))).ok, false);
  await db.exec(readFileSync(new URL("../supabase-migration.sql", import.meta.url), "utf8"));
  assert.deepEqual(await checkSchema(run(db)), { ok: true, missing: {} });
  await db.close();
});
