import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool.js";
import { requireAuth, allowRoles } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { AppError } from "../utils/errors.js";
import { uuid } from "../utils/schemas.js";

const router = Router();

const createOrderSchema = z.object({
  restaurant_id: uuid(),
  order_type: z.enum(["food", "pharmacy"]),
  pickup_point_id: uuid(),
  delivery_notes: z.string().trim().max(1000).optional(),
  items: z.array(z.object({
    menu_item_id: uuid(),
    quantity: z.number().int().positive().max(50)
  })).min(1).max(100)
});

const statusSchema = z.object({
  status: z.enum(["pending", "confirmed", "preparing", "ready_for_pickup", "completed"])
});

const TRANSITIONS: Record<string, string[]> = {
  pending: ["confirmed"],
  confirmed: ["preparing"],
  preparing: ["ready_for_pickup"],
  ready_for_pickup: ["completed"],
  completed: []
};

const money = (cents: number) => (cents / 100).toFixed(2);

router.post("/", requireAuth, allowRoles("student", "staff"), validate(createOrderSchema), async (req, res, next) => {
  let client;
  try {
    client = await pool.connect();
    const { restaurant_id, order_type, pickup_point_id, delivery_notes, items } = req.body;

    const ids: string[] = items.map((i: any) => i.menu_item_id);
    if (new Set(ids).size !== ids.length) {
      throw new AppError("Duplicate menu items are not allowed.");
    }

    // Everything is validated and written inside one transaction so prices and
    // availability cannot change between the check and the insert.
    await client.query("BEGIN");

    const restaurant = await client.query(
      "SELECT id, type, is_active FROM restaurants WHERE id = $1",
      [restaurant_id]
    );
    if (!restaurant.rowCount || !restaurant.rows[0].is_active) {
      throw new AppError("Restaurant/pharmacy is unavailable.", 400);
    }
    if (restaurant.rows[0].type !== (order_type === "food" ? "restaurant" : "pharmacy")) {
      throw new AppError("Order type does not match the selected provider.", 400);
    }

    const pickup = await client.query(
      "SELECT id FROM pickup_points WHERE id = $1 AND is_active = TRUE",
      [pickup_point_id]
    );
    if (!pickup.rowCount) throw new AppError("Pickup point is unavailable.", 400);

    const menu = await client.query(
      `SELECT id, name, price, is_available
       FROM menu_items
       WHERE restaurant_id = $1 AND id = ANY($2::uuid[])
       FOR SHARE`,
      [restaurant_id, ids]
    );
    if (menu.rowCount !== items.length) {
      throw new AppError("One or more selected items are invalid.", 400);
    }

    const byId = new Map(menu.rows.map((m: any) => [m.id, m]));
    let totalCents = 0;
    const itemIds: string[] = [];
    const quantities: number[] = [];
    const unitPrices: string[] = [];
    const subtotals: string[] = [];

    for (const item of items) {
      const dbItem = byId.get(item.menu_item_id);
      if (!dbItem.is_available) {
        throw new AppError(`${dbItem.name} is currently unavailable.`, 400);
      }
      // Work in integer cents to avoid floating-point drift.
      const unitCents = Math.round(Number(dbItem.price) * 100);
      const lineCents = unitCents * item.quantity;
      totalCents += lineCents;
      itemIds.push(item.menu_item_id);
      quantities.push(item.quantity);
      unitPrices.push(money(unitCents));
      subtotals.push(money(lineCents));
    }

    const orderResult = await client.query(
      `INSERT INTO orders
       (user_id, restaurant_id, order_type, pickup_point, pickup_point_id,
        status, total_amount, delivery_notes)
       VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7)
       RETURNING id, user_id, restaurant_id, order_type, pickup_point_id,
                 status, total_amount, delivery_notes, created_at`,
      [
        res.locals.user.id,
        restaurant_id,
        order_type,
        pickup_point_id,
        pickup_point_id,
        money(totalCents),
        delivery_notes ?? null
      ]
    );
    const order = orderResult.rows[0];

    await client.query(
      `INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price, subtotal)
       SELECT $1, t.menu_item_id, t.quantity, t.unit_price, t.subtotal
       FROM unnest($2::uuid[], $3::int[], $4::numeric[], $5::numeric[])
            AS t(menu_item_id, quantity, unit_price, subtotal)`,
      [order.id, itemIds, quantities, unitPrices, subtotals]
    );

    await client.query("COMMIT");
    res.status(201).json({ order });
  } catch (err) {
    try { await client?.query("ROLLBACK"); } catch { /* connection may be gone */ }
    next(err);
  } finally {
    client?.release();
  }
});

router.get("/", requireAuth, async (_req, res, next) => {
  try {
    const user = res.locals.user;
    const select = `SELECT o.id, o.user_id, o.restaurant_id, r.name AS restaurant_name,
                o.order_type, o.pickup_point_id, p.name AS pickup_point_name,
                o.status, o.total_amount, o.delivery_notes, o.created_at
         FROM orders o
         JOIN restaurants r ON r.id = o.restaurant_id
         LEFT JOIN pickup_points p ON p.id = o.pickup_point_id`;

    let result;
    if (user.role === "vendor") {
      result = await pool.query(
        `${select} WHERE r.owner_user_id = $1 ORDER BY o.created_at DESC LIMIT 200`,
        [user.id]
      );
    } else if (user.role === "staff") {
      // Staff run pickup points and may update any order's status,
      // so they need to see all orders.
      result = await pool.query(`${select} ORDER BY o.created_at DESC LIMIT 200`);
    } else {
      result = await pool.query(
        `${select} WHERE o.user_id = $1 ORDER BY o.created_at DESC LIMIT 200`,
        [user.id]
      );
    }

    res.json({ orders: result.rows });
  } catch (err) { next(err); }
});

router.get("/:id", requireAuth, async (req, res, next) => {
  try {
    const id = uuid().parse(req.params.id);
    const order = await pool.query(
      `SELECT o.*, r.name AS restaurant_name, r.owner_user_id, p.name AS pickup_point_name
       FROM orders o
       JOIN restaurants r ON r.id = o.restaurant_id
       LEFT JOIN pickup_points p ON p.id = o.pickup_point_id
       WHERE o.id = $1`,
      [id]
    );
    if (!order.rowCount) throw new AppError("Order not found.", 404);

    const { owner_user_id, ...row } = order.rows[0];
    const user = res.locals.user;

    const allowed =
      user.role === "staff" ||
      (user.role === "vendor" && owner_user_id === user.id) ||
      row.user_id === user.id;
    if (!allowed) throw new AppError("You do not have access to this order.", 403);

    const items = await pool.query(
      `SELECT oi.id, oi.menu_item_id, m.name, oi.quantity,
              oi.unit_price, oi.subtotal
       FROM order_items oi
       JOIN menu_items m ON m.id = oi.menu_item_id
       WHERE oi.order_id = $1
       ORDER BY m.name`,
      [id]
    );

    res.json({ order: row, items: items.rows });
  } catch (err) { next(err); }
});

router.patch("/:id/status", requireAuth, allowRoles("vendor", "staff"), validate(statusSchema), async (req, res, next) => {
  try {
    const id = uuid().parse(req.params.id);
    const { status } = req.body;

    const order = await pool.query(
      `SELECT o.id, o.status, r.owner_user_id
       FROM orders o JOIN restaurants r ON r.id = o.restaurant_id
       WHERE o.id = $1`,
      [id]
    );
    if (!order.rowCount) throw new AppError("Order not found.", 404);

    if (
      res.locals.user.role === "vendor" &&
      order.rows[0].owner_user_id !== res.locals.user.id
    ) {
      throw new AppError("You do not manage this order.", 403);
    }

    const current = order.rows[0].status;
    if (!TRANSITIONS[current]?.includes(status)) {
      throw new AppError(`Invalid status transition from ${current} to ${status}.`, 400);
    }

    // Guarding on the current status makes the transition atomic: two
    // concurrent requests cannot both advance the same order.
    const result = await pool.query(
      `UPDATE orders SET status = $1, updated_at = NOW()
       WHERE id = $2 AND status = $3
       RETURNING id, status, updated_at`,
      [status, id, current]
    );
    if (!result.rowCount) throw new AppError("Order status changed, please retry.", 409);
    res.json({ order: result.rows[0] });
  } catch (err) { next(err); }
});

export default router;
