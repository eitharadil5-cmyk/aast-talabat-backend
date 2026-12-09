import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import type { MenuItem } from "./types";

export interface CartLine {
  menuItemId: string;
  restaurantId: string;
  restaurantName: string;
  restaurantType: "restaurant" | "pharmacy";
  name: string;
  category: string | null;
  price: number;
  qty: number;
}

interface CartState {
  lines: CartLine[];
  count: number;
  total: number;
  add: (item: MenuItem, restaurant: { id: string; name: string; type: "restaurant" | "pharmacy" }) => void;
  setQty: (menuItemId: string, qty: number) => void;
  remove: (menuItemId: string) => void;
  clear: () => void;
  removeRestaurant: (restaurantId: string) => void;
}

const KEY = "aast_talabat_cart_v1";
const CartContext = createContext<CartState | null>(null);

function load(): CartLine[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(load);
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(lines)); }, [lines]);

  const value = useMemo<CartState>(() => ({
    lines,
    count: lines.reduce((s, l) => s + l.qty, 0),
    total: lines.reduce((s, l) => s + l.price * l.qty, 0),
    add: (item, restaurant) => setLines((prev) => {
      const existing = prev.find((l) => l.menuItemId === item.id);
      if (existing) {
        return prev.map((l) => l.menuItemId === item.id ? { ...l, qty: Math.min(50, l.qty + 1) } : l);
      }
      return [...prev, {
        menuItemId: item.id, restaurantId: restaurant.id, restaurantName: restaurant.name,
        restaurantType: restaurant.type, name: item.name, category: item.category,
        price: Number(item.price), qty: 1
      }];
    }),
    setQty: (id, qty) => setLines((prev) =>
      qty <= 0 ? prev.filter((l) => l.menuItemId !== id) : prev.map((l) => l.menuItemId === id ? { ...l, qty: Math.min(50, qty) } : l)),
    remove: (id) => setLines((prev) => prev.filter((l) => l.menuItemId !== id)),
    clear: () => setLines([]),
    removeRestaurant: (rid) => setLines((prev) => prev.filter((l) => l.restaurantId !== rid))
  }), [lines]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
