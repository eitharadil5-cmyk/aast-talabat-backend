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
