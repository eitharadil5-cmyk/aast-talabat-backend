import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { pool } from "../db/pool.js";
import { validate } from "../middleware/validate.js";
import { AppError } from "../utils/errors.js";
import { createToken } from "../utils/token.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  username: z.string().trim().min(3).max(100).regex(/^[A-Za-z0-9_]+$/),
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(8).max(100)
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(100)
});

function safeUser(row: any) {
  return {
    id: row.id,
    name: row.name,
    username: row.username,
    email: row.email,
    role: row.role,
    created_at: row.created_at
  };
}

function setAuthCookie(res: any, token: string) {
  res.cookie("aast_token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: 2 * 60 * 60 * 1000
  });
}

router.post("/register", validate(registerSchema), async (req, res, next) => {
  try {
    const { name, username, email, password } = req.body;
    const existing = await pool.query(
      "SELECT id FROM users WHERE email = $1 OR username = $2 LIMIT 1",
      [email, username]
    );
    if (existing.rowCount) throw new AppError("Email or username already exists.", 409);

    const passwordHash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      `INSERT INTO users (name, username, email, password_hash, role)
       VALUES ($1, $2, $3, $4, 'student')
       RETURNING id, name, username, email, role, created_at`,
      [name, username, email, passwordHash]
    );

    const user = result.rows[0];
    setAuthCookie(res, await createToken(user.id, user.role));
    return res.status(201).json({ user: safeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.post("/login", validate(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const result = await pool.query("SELECT * FROM users WHERE email = $1 LIMIT 1", [email]);
    if (!result.rowCount) throw new AppError("Invalid email or password.", 401);

    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) throw new AppError("Invalid email or password.", 401);

    setAuthCookie(res, await createToken(user.id, user.role));
    return res.json({ user: safeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.get("/me", requireAuth, async (_req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, name, username, email, role, created_at
       FROM users WHERE id = $1`,
      [res.locals.user.id]
    );
    if (!result.rowCount) throw new AppError("User not found.", 404);
    return res.json({ user: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.post("/logout", (_req, res) => {
  res.clearCookie("aast_token");
  res.json({ message: "Logged out successfully." });
});

export default router;
