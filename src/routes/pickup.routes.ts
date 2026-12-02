import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool.js";
import { validate } from "../middleware/validate.js";
import { allowRoles, requireAuth } from "../middleware/auth.js";

const router = Router();

const schema = z.object({
  name: z.string().trim().min(2).max(150),
  location: z.string().trim().min(2).max(255),
  description: z.string().trim().max(1000).optional(),
  is_active: z.boolean().optional()
});

router.get("/", async (_req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, name, location, description, is_active, created_at
       FROM pickup_points
       WHERE is_active = TRUE ORDER BY name`
    );
    res.json({ pickup_points: result.rows });
  } catch (err) { next(err); }
});

router.post("/", requireAuth, allowRoles("staff"), validate(schema), async (req, res, next) => {
  try {
    const { name, location, description, is_active = true } = req.body;
    const result = await pool.query(
      `INSERT INTO pickup_points (name, location, description, is_active)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [name, location, description ?? null, is_active]
    );
    res.status(201).json({ pickup_point: result.rows[0] });
  } catch (err) { next(err); }
});

export default router;
