import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool.js";
import { validate } from "../middleware/validate.js";
import { allowRoles, requireAuth } from "../middleware/auth.js";
import { AppError } from "../utils/errors.js";
import { uuid, httpUrl } from "../utils/schemas.js";

const router = Router();

const itemSchema = z.object({
  restaurant_id: uuid(),
  name: z.string().trim().min(1).max(150),
  description: z.string().trim().max(2000).optional(),
  price: z.number().nonnegative(),
  category: z.string().trim().max(100).optional(),
  image_url: httpUrl().optional(),
  is_available: z.boolean().optional()
});

const updateSchema = itemSchema.partial().omit({ restaurant_id: true });

async function checkOwnership(userId: string, restaurantId: string) {
  const result = await pool.query(
    "SELECT id FROM restaurants WHERE id = $1 AND owner_user_id = $2",
    [restaurantId, userId]
  );
  if (!result.rowCount) throw new AppError("You do not own this restaurant.", 403);
}

router.get("/", async (_req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, restaurant_id, name, description, price, category, image_url,
              is_available, created_at
       FROM menu_items
       WHERE is_available = TRUE
       ORDER BY category NULLS LAST, name`
    );
    res.json({ menu_items: result.rows });
  } catch (err) { next(err); }
});

router.get("/restaurant/:restaurantId", async (req, res, next) => {
  try {
    const restaurantId = uuid().parse(req.params.restaurantId);
    const result = await pool.query(
      `SELECT id, restaurant_id, name, description, price, category, image_url,
              is_available, created_at
       FROM menu_items
       WHERE restaurant_id = $1 AND is_available = TRUE
       ORDER BY category NULLS LAST, name`,
      [restaurantId]
    );
    res.json({ menu_items: result.rows });
  } catch (err) { next(err); }
});

// Vendors need to see unavailable items too, otherwise they could never
// re-enable something they switched off.
router.get("/restaurant/:restaurantId/manage", requireAuth, allowRoles("vendor"), async (req, res, next) => {
  try {
    const restaurantId = uuid().parse(req.params.restaurantId);
    await checkOwnership(res.locals.user.id, restaurantId);
    const result = await pool.query(
      `SELECT id, restaurant_id, name, description, price, category, image_url,
              is_available, created_at
       FROM menu_items
       WHERE restaurant_id = $1
       ORDER BY category NULLS LAST, name`,
      [restaurantId]
    );
    res.json({ menu_items: result.rows });
  } catch (err) { next(err); }
});

router.post("/", requireAuth, allowRoles("vendor"), validate(itemSchema), async (req, res, next) => {
  try {
    const { restaurant_id, name, description, price, category, image_url, is_available = true } = req.body;
    await checkOwnership(res.locals.user.id, restaurant_id);

    const result = await pool.query(
      `INSERT INTO menu_items
       (restaurant_id, name, description, price, category, image_url, is_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [restaurant_id, name, description ?? null, price, category ?? null, image_url ?? null, is_available]
    );
    res.status(201).json({ menu_item: result.rows[0] });
  } catch (err) { next(err); }
});

router.patch("/:id", requireAuth, allowRoles("vendor"), validate(updateSchema), async (req, res, next) => {
  try {
    const id = uuid().parse(req.params.id);
    const existing = await pool.query(
      `SELECT m.*, r.owner_user_id
       FROM menu_items m
       JOIN restaurants r ON r.id = m.restaurant_id
       WHERE m.id = $1`,
      [id]
    );
    if (!existing.rowCount) throw new AppError("Menu item not found.", 404);
    if (existing.rows[0].owner_user_id !== res.locals.user.id) {
      throw new AppError("You do not own this menu item.", 403);
    }

    const allowed = ["name", "description", "price", "category", "image_url", "is_available"];
    const fields: string[] = [];
    const values: any[] = [];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        values.push(req.body[key]);
        fields.push(`${key} = $${values.length}`);
      }
    }
    if (!fields.length) throw new AppError("No fields to update.");

    values.push(id);
    const result = await pool.query(
      `UPDATE menu_items SET ${fields.join(", ")}
       WHERE id = $${values.length}
       RETURNING id, restaurant_id, name, description, price, category, image_url, is_available, created_at`,
      values
    );
    res.json({ menu_item: result.rows[0] });
  } catch (err) { next(err); }
});

export default router;
