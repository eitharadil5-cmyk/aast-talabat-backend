import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { AppError } from "../utils/errors.js";

const router = Router();

const updateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  username: z.string().trim().min(3).max(100).regex(/^[A-Za-z0-9_]+$/).optional()
});

router.get("/", requireAuth, async (_req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, name, username, email, role, created_at
       FROM users WHERE id = $1`,
      [res.locals.user.id]
    );
    if (!result.rowCount) throw new AppError("Profile not found.", 404);
    res.json({ profile: result.rows[0] });
  } catch (err) { next(err); }
});

router.patch("/", requireAuth, validate(updateSchema), async (req, res, next) => {
  try {
    const fields: string[] = [];
    const values: any[] = [];

    for (const key of ["name", "username"]) {
      if (req.body[key] !== undefined) {
        values.push(req.body[key]);
        fields.push(`${key} = $${values.length}`);
      }
    }

    if (!fields.length) throw new AppError("No fields to update.");

    values.push(res.locals.user.id);
    const result = await pool.query(
      `UPDATE users SET ${fields.join(", ")}
       WHERE id = $${values.length}
       RETURNING id, name, username, email, role, created_at`,
      values
    );

    res.json({ profile: result.rows[0] });
  } catch (err: any) {
    if (err?.code === "23505") return next(new AppError("Username already exists.", 409));
    next(err);
  }
});

export default router;
