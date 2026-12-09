// Generates supabase-reset-and-setup.sql = DROP old tables + schema (supabase-migration.sql)
// + seed data (supabase-seed.sql), in ONE transaction. Run after editing either source file:
//   node scripts/gen-setup.mjs
import { readFileSync, writeFileSync } from "node:fs";

const migration = readFileSync("supabase-migration.sql", "utf8");
const seed = readFileSync("supabase-seed.sql", "utf8");

const header = `-- ============================================================================
-- AAST Talabat - FULL RESET + SETUP  (DESTRUCTIVE)
--
-- Paste the whole file into Supabase -> SQL Editor and run it once.
--
-- It DELETES these tables and ALL their data, then rebuilds them to match the app
-- and loads the 6 campus restaurants, 80 menu items and 5 pickup points:
--     order_items, orders, menu_items, pickup_points, restaurants, users
-- Every existing account (including accounts you signed up with) is removed.
-- Nothing else is touched: other tables and Supabase Auth are left alone.
--
-- It runs as a single transaction: if anything fails, nothing is changed.
-- Safe to run again later (it wipes and rebuilds each time).
--
-- After running: sign up on the website, then promote accounts (see the end of this file).
-- ============================================================================

BEGIN;

DROP TABLE IF EXISTS public.order_items   CASCADE;
DROP TABLE IF EXISTS public.orders        CASCADE;
DROP TABLE IF EXISTS public.menu_items    CASCADE;
DROP TABLE IF EXISTS public.pickup_points CASCADE;
DROP TABLE IF EXISTS public.restaurants   CASCADE;
DROP TABLE IF EXISTS public.users         CASCADE;

`;

const footer = `
COMMIT;

-- ----------------------------------------------------------------------------
-- Make a staff / vendor account: sign up on the website first, then run e.g.
--   UPDATE users SET role = 'staff'  WHERE email = 'staff@example.com';
--   UPDATE users SET role = 'vendor' WHERE email = 'vendor@example.com';
-- A vendor owns restaurants they create from the Vendor dashboard. To give a vendor an
-- existing seeded restaurant instead:
--   UPDATE restaurants SET owner_user_id = (SELECT id FROM users WHERE email = 'vendor@example.com')
--   WHERE name = 'Papa John''s';
-- ----------------------------------------------------------------------------
`;

writeFileSync("supabase-reset-and-setup.sql", header + migration + "\n" + seed + footer);
console.log("wrote supabase-reset-and-setup.sql");
