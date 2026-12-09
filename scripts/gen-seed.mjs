// Generates supabase-seed.sql from the prototype's menu data.
// usage: node scripts/gen-seed.mjs "<path to prototype index.html>"
import { readFileSync, writeFileSync } from "node:fs";
const html = readFileSync(process.argv[2], "utf8");
const m = html.match(/const menus=(\[[\s\S]*?\n\]);\nlet page/);
if (!m) throw new Error("menus array not found");
const menus = (0, eval)(m[1]);
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";

const out = [];
out.push("-- AAST Talabat seed data (restaurants, menus, pickup points).");
out.push("-- Run AFTER supabase-migration.sql. Idempotent: re-running adds only what is missing.\n");

const pickups = ["Main Gate", "Food Court", "Building A", "Building B", "Library"];
out.push("INSERT INTO pickup_points (name, location)");
out.push("SELECT v.name, 'AAST campus' FROM (VALUES " + pickups.map((p) => `(${q(p)})`).join(", ") + ") AS v(name)");
out.push("WHERE NOT EXISTS (SELECT 1 FROM pickup_points p WHERE p.name = v.name);\n");

for (const r of menus) {
  out.push(`-- ${r.name}`);
  out.push(`INSERT INTO restaurants (name, type, description, location)`);
  out.push(`SELECT ${q(r.name)}, 'restaurant', ${q(r.desc)}, 'AAST campus'`);
  out.push(`WHERE NOT EXISTS (SELECT 1 FROM restaurants WHERE name = ${q(r.name)});`);
  const rows = [];
  for (const [cat, items] of r.sections) {
    for (const it of items) {
      if (it.length > 2) {
        rows.push([cat, `${it[0]} (Single)`, it[1]]);
        rows.push([cat, `${it[0]} (Double)`, it[2]]);
      } else rows.push([cat, it[0], it[1]]);
    }
  }
  if (rows.length) {
    out.push(`INSERT INTO menu_items (restaurant_id, name, category, price)`);
    out.push(`SELECT r.id, v.name, v.category, v.price FROM restaurants r,`);
    out.push(`  (VALUES ${rows.map(([c, n, p]) => `(${q(c)}, ${q(n)}, ${Number(p).toFixed(2)}::numeric)`).join(",\n          ")}) AS v(category, name, price)`);
    out.push(`WHERE r.name = ${q(r.name)}`);
    out.push(`  AND NOT EXISTS (SELECT 1 FROM menu_items m WHERE m.restaurant_id = r.id AND m.name = v.name);`);
  }
  out.push("");
}
writeFileSync("supabase-seed.sql", out.join("\n"));
console.log("restaurants:", menus.length, "items:", menus.reduce((s, r) => s + r.sections.reduce((a, [, i]) => a + i.reduce((b, x) => b + (x.length > 2 ? 2 : 1), 0), 0), 0));
