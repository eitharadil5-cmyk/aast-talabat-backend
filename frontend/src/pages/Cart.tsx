import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, errorMessage } from "../api";
import { useAsync } from "../hooks";
import { useAuth } from "../auth";
import { useCart } from "../cart";
import { Head, Empty, ErrorBox, Spinner } from "../components/ui";
import { money } from "../format";
import type { Order, PickupPoint } from "../types";

export default function Cart() {
  const { user } = useAuth();
  const cart = useCart();
  const navigate = useNavigate();
  const [pickup, setPickup] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const points = useAsync(() => api.get<{ pickup_points: PickupPoint[] }>("/pickup-points").then((r) => r.pickup_points), []);

  const byRestaurant = [...new Set(cart.lines.map((l) => l.restaurantId))].map((rid) => ({
    id: rid,
    lines: cart.lines.filter((l) => l.restaurantId === rid)
  }));

  async function placeOrder(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!pickup) return setError("Please select a campus pickup point.");
    setBusy(true);
    const placed: Order[] = [];
    const failures: string[] = [];

    // The API takes one restaurant per order, so each restaurant becomes its own order.
    for (const group of byRestaurant) {
      const first = group.lines[0];
      try {
        const res = await api.post<{ order: Order }>("/orders", {
          restaurant_id: group.id,
          order_type: first.restaurantType === "pharmacy" ? "pharmacy" : "food",
          pickup_point_id: pickup,
          ...(notes.trim() ? { delivery_notes: notes.trim() } : {}),
          items: group.lines.map((l) => ({ menu_item_id: l.menuItemId, quantity: l.qty }))
        });
        placed.push(res.order);
        cart.removeRestaurant(group.id); // keep failed groups in the cart so the user can fix and retry
      } catch (err) {
        failures.push(`${first.restaurantName}: ${errorMessage(err)}`);
      }
    }
    setBusy(false);

    if (failures.length) setError(failures.join(" "));
    if (placed.length === 1 && !failures.length) navigate(`/orders/${placed[0].id}`, { state: { justPlaced: true } });
    else if (placed.length && !failures.length) navigate("/profile");
  }

  if (!cart.lines.length) {
    return (
      <>
        <Head title="Your Cart" sub="Review your order and choose where you want to pick it up." />
        <ErrorBox message={error} />
        <Empty icon="🛒" title="Your cart is empty" text="Add items from the Restaurants page before checkout.">
          <Link className="btn primary" to="/restaurants">Browse restaurants</Link>
        </Empty>
      </>
    );
  }

  return (
    <>
      <Head title="Your Cart" sub="Review your order and choose where you want to pick it up." />
      {byRestaurant.map((g) => (
        <div className="card section" key={g.id}>
          <h3 className="orange">{g.lines[0].restaurantName}</h3>
          {g.lines.map((l) => (
            <div className="item" key={l.menuItemId}>
              <div style={{ flex: 1 }}>
                <strong>{l.name}</strong>
                <div className="small">{l.category}</div>
                <div className="price">{money(l.price * l.qty)}</div>
              </div>
              <div className="qty">
                <button className="btn" aria-label={`Decrease ${l.name}`} onClick={() => cart.setQty(l.menuItemId, l.qty - 1)}>−</button>
                <strong>{l.qty}</strong>
                <button className="btn" aria-label={`Increase ${l.name}`} onClick={() => cart.setQty(l.menuItemId, l.qty + 1)}>+</button>
                <button className="btn" aria-label={`Remove ${l.name}`} onClick={() => cart.remove(l.menuItemId)}>✕</button>
              </div>
            </div>
          ))}
        </div>
      ))}
      <div className="card">
        <div className="row"><strong>Subtotal</strong><span className="total">{money(cart.total)}</span></div>
        {byRestaurant.length > 1 && <p className="small">Items from {byRestaurant.length} restaurants are placed as separate orders.</p>}
      </div>

      <form className="card section" onSubmit={placeOrder}>
        <h2>Checkout details</h2>
        {user?.role === "vendor" && <div className="notice error">Vendor accounts cannot place orders.</div>}
        {!user && <div className="notice">Please <Link to="/login" state={{ from: "/cart" }} className="orange">log in or sign up</Link> to place your order. Your cart is saved.</div>}
        <label htmlFor="pickup">Campus pickup point</label>
        {points.loading ? <Spinner /> : (
          <select id="pickup" className="field" value={pickup} onChange={(e) => setPickup(e.target.value)} required>
            <option value="">Select a pickup point</option>
            {points.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        )}
        <ErrorBox message={points.error} onRetry={() => points.reload()} />
        <label htmlFor="notes">Order notes (optional)</label>
        <input id="notes" className="field" maxLength={1000} placeholder="Any special instructions" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <button className="btn primary block" disabled={busy || !user || user.role === "vendor"} type="submit">
          {busy ? "Placing order…" : "Place Order Now"}
        </button>
        <ErrorBox message={error} />
      </form>
    </>
  );
}
