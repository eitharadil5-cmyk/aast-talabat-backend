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
