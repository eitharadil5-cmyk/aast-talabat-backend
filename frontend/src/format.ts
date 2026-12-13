export const money = (value: string | number) => `${Number(value).toFixed(2)} EGP`;

export const STATUS_LABEL: Record<string, string> = {
  pending: "Order placed",
  confirmed: "Confirmed",
  preparing: "Preparing",
  ready_for_pickup: "Ready for pickup",
  completed: "Completed"
};

export const STATUS_FLOW = ["pending", "confirmed", "preparing", "ready_for_pickup", "completed"] as const;

export const nextStatus = (status: string) => {
  const i = STATUS_FLOW.indexOf(status as (typeof STATUS_FLOW)[number]);
  return i >= 0 && i < STATUS_FLOW.length - 1 ? STATUS_FLOW[i + 1] : null;
};

export const NEXT_ACTION: Record<string, string> = {
  confirmed: "Confirm order",
  preparing: "Start preparing",
  ready_for_pickup: "Mark ready",
  completed: "Mark completed"
};

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

const LOGOS: Record<string, string> = {
  "oriental & western": "🥙",
  "oriental & western restaurant": "🥙",
  "kove": "🥗",
  "papa john's": "🍕",
  "tricycle burger": "🍔",
  fattouh: "🥞",
  jacu: "🍟",
  "stack'd": "🍔"
};

export function displayRestaurantName(name: string) {
  return /^oriental\s*&\s*western(?:\s+restaurant)?$/i.test(name.trim()) ? "Kove" : name;
}

export function logoFor(name: string, type?: string) {
  return LOGOS[name.toLowerCase()] ?? (type === "pharmacy" ? "💊" : "🍽️");
}
