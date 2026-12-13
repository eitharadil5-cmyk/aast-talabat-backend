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

    // Keep the existing API contract: one restaurant per order.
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
        cart.removeRestaurant(group.id);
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
      <div className="cart-page">
        <Head title="Your Cart" sub="Your next campus favourite is just a few taps away." />
        <ErrorBox message={error} />
        <Empty icon="🛒" title="Your cart is empty" text="Add items from the Restaurants page before checkout.">
          <Link className="btn primary" to="/restaurants">Browse restaurants</Link>
        </Empty>
      </div>
    );
  }

  return (
    <div className="cart-page">
      <Head title="Your Cart" sub="Review your items, adjust quantities and choose your campus pickup point." />
      <div className="cart-layout">
        <div className="cart-lines-column">
          {byRestaurant.map((g) => (
            <section className="card section cart-restaurant-group" key={g.id}>
              <div className="cart-restaurant-heading"><span>🍽️</span><h3>{g.lines[0].restaurantName}</h3><small>{g.lines.length} {g.lines.length === 1 ? "item" : "items"}</small></div>
              {g.lines.map((l) => (
                <div className="item cart-line" key={l.menuItemId}>
                  <div className="cart-item-copy">
                    <strong>{l.name}</strong>
                    <div className="small">{l.category}</div>
                    <div className="price">{money(l.price * l.qty)}</div>
                    <span className="small">{money(l.price)} each</span>
                  </div>
                  <div className="qty cart-quantity">
                    <button className="btn" aria-label={`Decrease ${l.name}`} onClick={() => cart.setQty(l.menuItemId, l.qty - 1)}>−</button>
                    <strong>{l.qty}</strong>
                    <button className="btn" aria-label={`Increase ${l.name}`} onClick={() => cart.setQty(l.menuItemId, l.qty + 1)}>+</button>
                    <button className="btn cart-remove" aria-label={`Remove ${l.name}`} onClick={() => cart.remove(l.menuItemId)}>✕</button>
                  </div>
                </div>
              ))}
            </section>
          ))}
          <section className="card cart-subtotal">
            <span>Subtotal</span><strong className="total">{money(cart.total)}</strong>
            {byRestaurant.length > 1 && <p className="small">Items from {byRestaurant.length} restaurants are placed as separate orders.</p>}
          </section>
        </div>

        <form className="card section cart-checkout" onSubmit={placeOrder}>
          <span className="section-kicker">ALMOST THERE</span>
          <h2>Checkout details</h2>
          <p className="small">Choose where you would like to collect your order.</p>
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
          <div className="checkout-total"><span>Order total</span><strong>{money(cart.total)}</strong></div>
          <button className="btn primary block" disabled={busy || !user || user.role === "vendor"} type="submit">
            {busy ? "Placing order…" : "Place Order Now"}
          </button>
          <ErrorBox message={error} />
          <p className="checkout-footnote">Your order is sent securely to the selected campus restaurant.</p>
        </form>
      </div>
    </div>
  );
}
