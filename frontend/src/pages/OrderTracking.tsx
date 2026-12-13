import { Link, useLocation, useParams } from "react-router-dom";
import { api } from "../api";
import { useAsync } from "../hooks";
import { Head, Spinner, ErrorBox, StatusPill } from "../components/ui";
import { STATUS_FLOW, STATUS_LABEL, formatDate, money } from "../format";
import type { Order, OrderItem } from "../types";

export default function OrderTracking() {
  const { id } = useParams();
  const location = useLocation();
  const justPlaced = (location.state as { justPlaced?: boolean } | null)?.justPlaced;
  const { data, error, loading, reload } = useAsync(
    () => api.get<{ order: Order; items: OrderItem[] }>(`/orders/${id}`), [id], 8000);

  const stage = data ? STATUS_FLOW.indexOf(data.order.status) : 0;

  return (
    <div className="tracking-page">
      <Head title="Order Tracking" sub="Follow every step of your campus order. This page refreshes automatically." />
      {justPlaced && <div className="notice success" role="status">Your order has been placed successfully.</div>}
      {loading && !data && <Spinner />}
      <ErrorBox message={error} onRetry={() => reload()} />
      {data && (
        <section className="card tracking-card">
          <div className="tracking-header"><div><span className="section-kicker">ORDER STATUS</span><h2>{data.order.restaurant_name}</h2><p>Order #{data.order.id.slice(0, 8)} · {formatDate(data.order.created_at)}</p></div><StatusPill status={data.order.status} /></div>
          <div className="tracking-pickup"><span>📍</span><div><small>PICKUP LOCATION</small><strong>{data.order.pickup_point_name ?? "—"}</strong></div></div>
          <div className="tracking-progress-copy"><strong>Your order journey</strong><span>{Math.max(0, stage + 1)} of {STATUS_FLOW.length} steps</span></div>
          <div className="progress"><div style={{ width: `${stage < 0 ? 0 : (stage / (STATUS_FLOW.length - 1)) * 100}%` }} /></div>
          <div className="tracking-timeline">
            {STATUS_FLOW.map((s, i) => (
              <div key={s} className={i <= stage ? "tracking-step done" : "tracking-step"}>
                <span className="tracking-step-icon">{i <= stage ? "✓" : String(i + 1).padStart(2, "0")}</span>
                <div><strong>{STATUS_LABEL[s]}</strong><small>{i === stage ? "Current status" : i < stage ? "Completed" : "Up next"}</small></div>
              </div>
            ))}
          </div>
          <div className="section tracking-items">
            <h3>Order summary</h3>
            {data.items.map((i) => <div className="kv" key={i.id}><span>{i.quantity} × {i.name}</span><span className="price">{money(i.subtotal)}</span></div>)}
            {data.order.delivery_notes && <p className="small">Note: {data.order.delivery_notes}</p>}
            <div className="row tracking-total"><strong>Total</strong><span className="total">{money(data.order.total_amount)}</span></div>
          </div>
          <Link className="btn tracking-back" to="/profile">Back to my orders</Link>
        </section>
      )}
    </div>
  );
}
