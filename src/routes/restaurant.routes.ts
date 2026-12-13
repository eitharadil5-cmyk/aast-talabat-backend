import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool.js";
import { validate } from "../middleware/validate.js";
import { allowRoles, requireAuth } from "../middleware/auth.js";
import { AppError } from "../utils/errors.js";
import { uuid } from "../utils/schemas.js";

const router = Router();

const restaurantSchema = z.object({
  name: z.string().trim().min(2).max(150),
  type: z.enum(["restaurant", "pharmacy"]),
  description: z.string().trim().max(2000).optional(),
  location: z.string().trim().max(255).optional(),
  is_active: z.boolean().optional()
});

async function normalizeLegacyRestaurantName() {
  // Rename only the restaurant record. Its UUID and every menu item/price remain unchanged.
  await pool.query(
    `UPDATE restaurants
     SET name = 'Kove'
     WHERE lower(trim(name)) IN ('oriental & western restaurant', 'oriental & western')`
  );
}

router.get("/", async (_req, res, next) => {
  try {
    await normalizeLegacyRestaurantName();
    const result = await pool.query(
      `SELECT id, name, type, description, location, is_active, created_at
       FROM restaurants WHERE is_active = TRUE ORDER BY name`
    );
    res.json({ restaurants: result.rows });
  } catch (err) { next(err); }
});

// Restaurants owned by the signed-in vendor, including inactive ones.
// Must be declared before "/:id" so "mine" is not parsed as an id.
router.get("/mine", requireAuth, allowRoles("vendor"), async (_req, res, next) => {
  try {
    await normalizeLegacyRestaurantName();
    const result = await pool.query(
      `SELECT id, name, type, description, location, is_active, created_at
       FROM restaurants WHERE owner_user_id = $1 ORDER BY created_at DESC`,
      [res.locals.user.id]
    );
    res.json({ restaurants: result.rows });
  } catch (err) { next(err); }
});

router.get("/:id", async (req, res, next) => {
  try {
    const id = uuid().parse(req.params.id);
    const result = await pool.query(
      `SELECT id, name, type, description, location, is_active, created_at
       FROM restaurants WHERE id = $1`,
      [id]
    );
    if (!result.rowCount) throw new AppError("Restaurant not found.", 404);
    res.json({ restaurant: result.rows[0] });
  } catch (err) { next(err); }
});

router.post("/", requireAuth, allowRoles("vendor"), validate(restaurantSchema), async (req, res, next) => {
  try {
    const { name, type, description, location, is_active = true } = req.body;
    const result = await pool.query(
      `INSERT INTO restaurants
       (name, type, description, location, is_active, owner_user_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, name, type, description, location, is_active, owner_user_id`,
      [name, type, description ?? null, location ?? null, is_active, res.locals.user.id]
    );
    res.status(201).json({ restaurant: result.rows[0] });
  } catch (err) { next(err); }
});

export default router;
