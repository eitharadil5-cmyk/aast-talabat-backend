export type Role = "student" | "staff" | "vendor";

export interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  role: Role;
  created_at: string;
}

export interface Restaurant {
  id: string;
  name: string;
  type: "restaurant" | "pharmacy";
  description: string | null;
  location: string | null;
  is_active: boolean;
}

export interface MenuItem {
  id: string;
  restaurant_id: string;
  name: string;
  description: string | null;
  price: string;
  category: string | null;
  image_url: string | null;
  is_available: boolean;
}

export interface PickupPoint {
  id: string;
  name: string;
  location: string;
  description: string | null;
  is_active: boolean;
}

export type OrderStatus = "pending" | "confirmed" | "preparing" | "ready_for_pickup" | "completed";

export interface Order {
  id: string;
  user_id: string;
  restaurant_id: string;
  restaurant_name: string;
  order_type: "food" | "pharmacy";
  pickup_point_id: string | null;
  pickup_point_name: string | null;
  status: OrderStatus;
  total_amount: string;
  delivery_notes: string | null;
  created_at: string;
}

export interface OrderItem {
  id: string;
  menu_item_id: string;
  name: string;
  quantity: number;
  unit_price: string;
  subtotal: string;
}
