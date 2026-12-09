-- ============================================================================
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

-- AAST Talabat - complete, idempotent Supabase schema.
--
-- Paste into Supabase -> SQL Editor and run. Safe to run more than once, and
-- safe on both a brand-new project and a database that already has the
-- original AAST Talabat tables (it only creates what is missing).


-- ---------------------------------------------------------------- base tables
CREATE TABLE IF NOT EXISTS users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name          VARCHAR(100) NOT NULL,
    username      VARCHAR(100),
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role          VARCHAR(20) NOT NULL DEFAULT 'student',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS restaurants (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(150) NOT NULL,
    type        VARCHAR(20) NOT NULL DEFAULT 'restaurant',
    description TEXT,
    location    VARCHAR(255),
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS menu_items (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    name          VARCHAR(150) NOT NULL,
    description   TEXT,
    price         NUMERIC(10,2) NOT NULL,
    category      VARCHAR(100),
    image_url     TEXT,
    is_available  BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pickup_points (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(150) NOT NULL,
    location    VARCHAR(255) NOT NULL,
    description TEXT,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    restaurant_id   UUID NOT NULL REFERENCES restaurants(id) ON DELETE RESTRICT,
    order_type      VARCHAR(20) NOT NULL,
    pickup_point    VARCHAR(255),
    status          VARCHAR(30) NOT NULL DEFAULT 'pending',
    total_amount    NUMERIC(10,2) NOT NULL DEFAULT 0,
    delivery_notes  TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id     UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    menu_item_id UUID NOT NULL REFERENCES menu_items(id) ON DELETE RESTRICT,
    quantity     INTEGER NOT NULL,
    unit_price   NUMERIC(10,2) NOT NULL,
    subtotal     NUMERIC(10,2) NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------- columns the backend needs (upgrade)
-- CREATE TABLE IF NOT EXISTS above skips tables that already exist, so add every column the API
-- uses. Each statement is a no-op when the column is already there.
ALTER TABLE users ADD COLUMN IF NOT EXISTS username      VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS role          VARCHAR(20) NOT NULL DEFAULT 'student';
ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS type          VARCHAR(20) NOT NULL DEFAULT 'restaurant';
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS description   TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS location      VARCHAR(255);
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS is_active     BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS owner_user_id UUID REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS description  TEXT;
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS category     VARCHAR(100);
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS image_url    TEXT;
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS is_available BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE pickup_points ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE pickup_points ADD COLUMN IF NOT EXISTS is_active   BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE pickup_points ADD COLUMN IF NOT EXISTS created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_type      VARCHAR(20) NOT NULL DEFAULT 'food';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS pickup_point    VARCHAR(255);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS pickup_point_id UUID REFERENCES pickup_points(id) ON DELETE RESTRICT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS status          VARCHAR(30) NOT NULL DEFAULT 'pending';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS total_amount    NUMERIC(10,2) NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_notes  TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE orders ADD COLUMN IF NOT EXISTS updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE order_items ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Back-fill usernames for pre-existing users (unique even for duplicate names).
WITH cleaned AS (
  SELECT id,
         LEFT(LOWER(REGEXP_REPLACE(
           COALESCE(NULLIF(name, ''), SPLIT_PART(email, '@', 1)),
           '[^a-zA-Z0-9_]', '_', 'g')), 90) AS cleaned
  FROM users WHERE username IS NULL
), base AS (
  SELECT id, CASE WHEN LENGTH(cleaned) >= 3 THEN cleaned ELSE 'user' END AS candidate
  FROM cleaned
), numbered AS (
  SELECT id, candidate,
         ROW_NUMBER() OVER (PARTITION BY candidate ORDER BY id) AS rn
  FROM base
)
UPDATE users u
SET username = CASE WHEN n.rn = 1 AND NOT EXISTS (
                        SELECT 1 FROM users x WHERE x.username = n.candidate)
                    THEN n.candidate
                    ELSE n.candidate || '_' || SUBSTR(REPLACE(u.id::text, '-', ''), 1, 6)
               END
FROM numbered n
WHERE u.id = n.id;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_unique
    ON users(username) WHERE username IS NOT NULL;

-- ----------------------------------------------------------------- constraints
-- (dropped first so re-running this file never fails)
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check
    CHECK (role IN ('student', 'staff', 'vendor'));

ALTER TABLE order_items DROP CONSTRAINT IF EXISTS chk_order_item_quantity;
ALTER TABLE order_items ADD CONSTRAINT chk_order_item_quantity CHECK (quantity > 0);

ALTER TABLE order_items DROP CONSTRAINT IF EXISTS chk_order_item_prices;
ALTER TABLE order_items ADD CONSTRAINT chk_order_item_prices
    CHECK (unit_price >= 0 AND subtotal >= 0);

ALTER TABLE menu_items DROP CONSTRAINT IF EXISTS chk_menu_item_price;
ALTER TABLE menu_items ADD CONSTRAINT chk_menu_item_price CHECK (price >= 0);

-- --------------------------------------------------------------------- indexes
CREATE INDEX IF NOT EXISTS idx_restaurants_owner     ON restaurants(owner_user_id);
CREATE INDEX IF NOT EXISTS idx_orders_pickup_point   ON orders(pickup_point_id);
CREATE INDEX IF NOT EXISTS idx_orders_user_created   ON orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_restaurant     ON orders(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_restaurant ON menu_items(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order     ON order_items(order_id);

-- ------------------------------------------------------------------- security
-- Supabase exposes every table in `public` through its REST API using the
-- public anon key. This backend connects directly as the database owner
-- (which bypasses RLS), so enabling RLS with no policies closes the REST API
-- completely - otherwise users.password_hash would be readable by anyone.
ALTER TABLE users         ENABLE ROW LEVEL SECURITY;
ALTER TABLE restaurants   ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items    ENABLE ROW LEVEL SECURITY;
ALTER TABLE pickup_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders        ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items   ENABLE ROW LEVEL SECURITY;

-- Public registration always creates students. Promote accounts manually:
--   UPDATE users SET role = 'staff'  WHERE email = 'staff@example.com';
--   UPDATE users SET role = 'vendor' WHERE email = 'vendor@example.com';

-- AAST Talabat seed data (restaurants, menus, pickup points).
-- Run AFTER supabase-migration.sql. Idempotent: re-running adds only what is missing.

INSERT INTO pickup_points (name, location)
SELECT v.name, 'AAST campus' FROM (VALUES ('Main Gate'), ('Food Court'), ('Building A'), ('Building B'), ('Library')) AS v(name)
WHERE NOT EXISTS (SELECT 1 FROM pickup_points p WHERE p.name = v.name);

-- Oriental & Western
INSERT INTO restaurants (name, type, description, location)
SELECT 'Oriental & Western', 'restaurant', 'Oriental favourites and western meals', 'AAST campus'
WHERE NOT EXISTS (SELECT 1 FROM restaurants WHERE name = 'Oriental & Western');
INSERT INTO menu_items (restaurant_id, name, category, price)
SELECT r.id, v.name, v.category, v.price FROM restaurants r,
  (VALUES ('Rolls', 'Falafel Roll', 27.00::numeric),
          ('Rolls', 'Alexandrian Taameya', 32.00::numeric),
          ('Rolls', 'Kiri Taameya', 54.00::numeric),
          ('Rolls', 'Pastrami Taameya', 54.00::numeric),
          ('Rolls', 'Fries Roll', 33.00::numeric),
          ('Sandwiches', 'Foul', 14.00::numeric),
          ('Sandwiches', 'Taameya', 14.00::numeric),
          ('Sandwiches', 'Fried Egg', 26.00::numeric),
          ('Western', 'Crispy Chicken Roll', 113.00::numeric),
          ('Western', 'Shish Tawook Roll', 113.00::numeric),
          ('Western', 'Fire Nash', 225.00::numeric),
          ('Drinks', 'Pepsi', 20.00::numeric),
          ('Drinks', '7Up', 20.00::numeric),
          ('Drinks', 'Mirinda', 20.00::numeric),
          ('Drinks', 'Water', 10.00::numeric)) AS v(category, name, price)
WHERE r.name = 'Oriental & Western'
  AND NOT EXISTS (SELECT 1 FROM menu_items m WHERE m.restaurant_id = r.id AND m.name = v.name);

-- Papa John's
INSERT INTO restaurants (name, type, description, location)
SELECT 'Papa John''s', 'restaurant', 'Pizza, papdias and sides', 'AAST campus'
WHERE NOT EXISTS (SELECT 1 FROM restaurants WHERE name = 'Papa John''s');
INSERT INTO menu_items (restaurant_id, name, category, price)
SELECT r.id, v.name, v.category, v.price FROM restaurants r,
  (VALUES ('Pizzas', 'Spicy Chicken Ranch Medium', 236.00::numeric),
          ('Pizzas', 'Pepperoni Medium', 205.00::numeric),
          ('Pizzas', 'Margherita Medium', 159.00::numeric),
          ('Papdias', 'Spicy Chicken Ranch', 160.00::numeric),
          ('Papdias', 'Smoky Chicken Ranch', 160.00::numeric),
          ('Papdias', 'Garden Special', 120.00::numeric),
          ('Sides', 'Wings 6 Pcs', 130.00::numeric),
          ('Sides', 'Wedges', 85.00::numeric),
          ('Desserts', 'Cookies N'' Cream Papdias', 110.00::numeric)) AS v(category, name, price)
WHERE r.name = 'Papa John''s'
  AND NOT EXISTS (SELECT 1 FROM menu_items m WHERE m.restaurant_id = r.id AND m.name = v.name);

-- Tricycle Burger
INSERT INTO restaurants (name, type, description, location)
SELECT 'Tricycle Burger', 'restaurant', 'Gourmet burgers and chicken sandwiches', 'AAST campus'
WHERE NOT EXISTS (SELECT 1 FROM restaurants WHERE name = 'Tricycle Burger');
INSERT INTO menu_items (restaurant_id, name, category, price)
SELECT r.id, v.name, v.category, v.price FROM restaurants r,
  (VALUES ('Gourmet Sandwiches', 'BBQ Boom Burger (Single)', 155.00::numeric),
          ('Gourmet Sandwiches', 'BBQ Boom Burger (Double)', 235.00::numeric),
          ('Gourmet Sandwiches', 'Old School (Single)', 120.00::numeric),
          ('Gourmet Sandwiches', 'Old School (Double)', 200.00::numeric),
          ('Gourmet Sandwiches', 'Fiery Burger (Single)', 140.00::numeric),
          ('Gourmet Sandwiches', 'Fiery Burger (Double)', 220.00::numeric),
          ('Smash Burger', 'Original Smash (Single)', 110.00::numeric),
          ('Smash Burger', 'Original Smash (Double)', 180.00::numeric),
          ('Smash Burger', 'Truffle Mushroom (Single)', 145.00::numeric),
          ('Smash Burger', 'Truffle Mushroom (Double)', 215.00::numeric),
          ('Smash Burger', 'Smash Bacon (Single)', 135.00::numeric),
          ('Smash Burger', 'Smash Bacon (Double)', 205.00::numeric),
          ('Chicken Sandwiches', 'The Rancher Chick (Single)', 135.00::numeric),
          ('Chicken Sandwiches', 'The Rancher Chick (Double)', 205.00::numeric),
          ('Chicken Sandwiches', 'Glass Chick (Single)', 125.00::numeric),
          ('Chicken Sandwiches', 'Glass Chick (Double)', 195.00::numeric),
          ('Chicken Sandwiches', 'Buffalo Chick (Single)', 115.00::numeric),
          ('Chicken Sandwiches', 'Buffalo Chick (Double)', 185.00::numeric),
          ('Go Combo', 'Go Combo', 65.00::numeric)) AS v(category, name, price)
WHERE r.name = 'Tricycle Burger'
  AND NOT EXISTS (SELECT 1 FROM menu_items m WHERE m.restaurant_id = r.id AND m.name = v.name);

-- Fattouh
INSERT INTO restaurants (name, type, description, location)
SELECT 'Fattouh', 'restaurant', 'Crepes, tortilla and sides', 'AAST campus'
WHERE NOT EXISTS (SELECT 1 FROM restaurants WHERE name = 'Fattouh');
INSERT INTO menu_items (restaurant_id, name, category, price)
SELECT r.id, v.name, v.category, v.price FROM restaurants r,
  (VALUES ('Crepe Potatoes', 'Mozzarella', 85.00::numeric),
          ('Crepe Potatoes', 'Mixed Cheese', 100.00::numeric),
          ('Crepe Potatoes', 'Cheddar', 90.00::numeric),
          ('Crepe Sweet', 'Nutella', 120.00::numeric),
          ('Crepe Sweet', 'Nutella Banana', 130.00::numeric),
          ('Crepe Sweet', 'Chocolate', 90.00::numeric),
          ('Tortilla', 'Super Crunchy', 145.00::numeric),
          ('Tortilla', 'Fillet Crepe', 135.00::numeric),
          ('Tortilla', 'Chicken Ranch', 145.00::numeric),
          ('Tortilla', 'Crispy', 100.00::numeric),
          ('Tortilla', 'Shish Tawook', 135.00::numeric),
          ('Tortilla', 'Hot Dog', 110.00::numeric),
          ('Tortilla', 'Potatoes', 70.00::numeric)) AS v(category, name, price)
WHERE r.name = 'Fattouh'
  AND NOT EXISTS (SELECT 1 FROM menu_items m WHERE m.restaurant_id = r.id AND m.name = v.name);

-- JACU
INSERT INTO restaurants (name, type, description, location)
SELECT 'JACU', 'restaurant', 'Appetizers, wraps and meals', 'AAST campus'
WHERE NOT EXISTS (SELECT 1 FROM restaurants WHERE name = 'JACU');
INSERT INTO menu_items (restaurant_id, name, category, price)
SELECT r.id, v.name, v.category, v.price FROM restaurants r,
  (VALUES ('Appetizers', 'Cheese Fries', 60.00::numeric),
          ('Appetizers', 'Chicken Strips', 90.00::numeric),
          ('Appetizers', 'Classic Fries', 50.00::numeric),
          ('Appetizers', 'Mozzarella Sticks', 70.00::numeric),
          ('Salads', 'Salads', 150.00::numeric),
          ('Chicken Crispy', 'Chicken Crispy (lower price)', 140.00::numeric),
          ('Chicken Crispy', 'Chicken Crispy (higher price)', 150.00::numeric),
          ('Sandwiches', 'Kebda', 25.00::numeric),
          ('Sandwiches', 'Kofta / Sausage', 30.00::numeric),
          ('Wrap Sandwiches', 'Beef Shawarma', 100.00::numeric),
          ('Wrap Sandwiches', 'Chicken Shawarma', 90.00::numeric),
          ('Rizo', 'Rizo (lower price)', 120.00::numeric),
          ('Rizo', 'Rizo (higher price)', 150.00::numeric),
          ('Burgers', 'Burgers', 160.00::numeric)) AS v(category, name, price)
WHERE r.name = 'JACU'
  AND NOT EXISTS (SELECT 1 FROM menu_items m WHERE m.restaurant_id = r.id AND m.name = v.name);

-- STACK'D
INSERT INTO restaurants (name, type, description, location)
SELECT 'STACK''D', 'restaurant', 'Smash meals, chicken and sides', 'AAST campus'
WHERE NOT EXISTS (SELECT 1 FROM restaurants WHERE name = 'STACK''D');
INSERT INTO menu_items (restaurant_id, name, category, price)
SELECT r.id, v.name, v.category, v.price FROM restaurants r,
  (VALUES ('Single Smash Meals', 'Classic', 150.00::numeric),
          ('Single Smash Meals', 'Tasty', 150.00::numeric),
          ('Single Smash Meals', 'Mushroom N'' Swiss', 150.00::numeric),
          ('Double Smash Meals', 'Double Smash Meal', 190.00::numeric),
          ('Chicken Meals', 'Chicken Meal', 150.00::numeric),
          ('Hot Dog Meals', 'Hot Dog Meal', 125.00::numeric),
          ('Sides', 'Jalapeño Cheesy Sticks', 60.00::numeric),
          ('Sides', 'Fries (lower price)', 30.00::numeric),
          ('Sides', 'Fries (higher price)', 60.00::numeric),
          ('Milkshakes', 'Milkshake', 85.00::numeric)) AS v(category, name, price)
WHERE r.name = 'STACK''D'
  AND NOT EXISTS (SELECT 1 FROM menu_items m WHERE m.restaurant_id = r.id AND m.name = v.name);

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
