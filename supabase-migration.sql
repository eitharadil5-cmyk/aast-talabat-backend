-- Run this after the original AAST Talabat schema.
-- This migration adds the fields/tables required by the backend.

ALTER TABLE users
ADD COLUMN IF NOT EXISTS username VARCHAR(100);

UPDATE users
SET username = LOWER(REGEXP_REPLACE(
  COALESCE(NULLIF(name, ''), SPLIT_PART(email, '@', 1)),
  '[^a-zA-Z0-9_]', '_', 'g'
))
WHERE username IS NULL;

-- If duplicate usernames were generated, resolve them manually before making
-- username NOT NULL / UNIQUE.
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_unique
ON users(username)
WHERE username IS NOT NULL;

ALTER TABLE users
DROP CONSTRAINT IF EXISTS users_role_check;

ALTER TABLE users
ADD CONSTRAINT users_role_check
CHECK (role IN ('student', 'staff', 'vendor'));

ALTER TABLE restaurants
ADD COLUMN IF NOT EXISTS owner_user_id UUID
REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_restaurants_owner
ON restaurants(owner_user_id);

CREATE TABLE IF NOT EXISTS pickup_points (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    location VARCHAR(255) NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE orders
ADD COLUMN IF NOT EXISTS pickup_point_id UUID
REFERENCES pickup_points(id) ON DELETE RESTRICT;

ALTER TABLE orders
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_orders_pickup_point
ON orders(pickup_point_id);

CREATE INDEX IF NOT EXISTS idx_orders_user_created
ON orders(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_menu_items_restaurant
ON menu_items(restaurant_id);

CREATE INDEX IF NOT EXISTS idx_order_items_order
ON order_items(order_id);

ALTER TABLE order_items
ADD CONSTRAINT chk_order_item_quantity
CHECK (quantity > 0);

ALTER TABLE order_items
ADD CONSTRAINT chk_order_item_prices
CHECK (unit_price >= 0 AND subtotal >= 0);

ALTER TABLE menu_items
ADD CONSTRAINT chk_menu_item_price
CHECK (price >= 0);

-- Public registration always creates students.
-- Assign staff/vendor roles manually or through a future admin workflow.
-- Example:
-- UPDATE users SET role = 'staff' WHERE email = 'staff@example.com';
-- UPDATE users SET role = 'vendor' WHERE email = 'vendor@example.com';
