import { pool } from "./pool.js";

/** Every table and column the API reads or writes. Keep in sync with supabase-migration.sql. */
export const EXPECTED_SCHEMA: Record<string, readonly string[]> = {
  users: ["id", "name", "username", "email", "password_hash", "role", "created_at"],
  restaurants: ["id", "name", "type", "description", "location", "is_active", "owner_user_id", "created_at"],
  menu_items: ["id", "restaurant_id", "name", "description", "price", "category", "image_url", "is_available", "created_at"],
  pickup_points: ["id", "name", "location", "description", "is_active", "created_at"],
  orders: [
    "id", "user_id", "restaurant_id", "order_type", "pickup_point", "pickup_point_id",
    "status", "total_amount", "delivery_notes", "created_at", "updated_at"
  ],
  order_items: ["id", "order_id", "menu_item_id", "quantity", "unit_price", "subtotal", "created_at"]
};

export interface SchemaReport {
  ok: boolean;
  /** table -> missing columns; the value is ["<table missing>"] when the whole table is absent */
  missing: Record<string, string[]>;
}

type QueryFn = (text: string, values: unknown[]) => Promise<{ rows: any[] }>;

/** `query` is injectable so tests can point it at any database. */
export async function checkSchema(query: QueryFn = (t, v) => pool.query(t, v)): Promise<SchemaReport> {
  const tables = Object.keys(EXPECTED_SCHEMA);
  const result = await query(
    `SELECT table_name, column_name FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = ANY($1::text[])`,
    [tables]
  );

  const present = new Map<string, Set<string>>();
  for (const row of result.rows) {
    present.set(row.table_name, (present.get(row.table_name) ?? new Set()).add(row.column_name));
  }

  const missing: Record<string, string[]> = {};
  for (const [table, columns] of Object.entries(EXPECTED_SCHEMA)) {
    const have = present.get(table);
    if (!have) {
      missing[table] = ["<table missing>"];
      continue;
    }
    const gone = columns.filter((c) => !have.has(c));
    if (gone.length) missing[table] = gone;
  }
  return { ok: Object.keys(missing).length === 0, missing };
}
