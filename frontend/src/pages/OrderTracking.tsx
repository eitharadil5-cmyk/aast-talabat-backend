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
    <>
      <Head title="Order Tracking" sub="Follow the progress of your campus order. This page updates automatically." />
      {justPlaced && <div className="notice success" role="status">Your order has been placed successfully.</div>}
      {loading && !data && <Spinner />}
      <ErrorBox message={error} onRetry={() => reload()} />
      {data && (
        <div className="card">
          <div className="row"><h2>{data.order.restaurant_name}</h2><StatusPill status={data.order.status} /></div>
          <p>Order #{data.order.id.slice(0, 8)} · {formatDate(data.order.created_at)}</p>
          <p>Pickup point: <strong style={{ color: "#fff" }}>{data.order.pickup_point_name ?? "—"}</strong></p>
          <div className="progress"><div style={{ width: `${(stage / (STATUS_FLOW.length - 1)) * 100}%` }} /></div>
          <div className="steps">
            {STATUS_FLOW.map((s, i) => (
              <div key={s} className={i <= stage ? "done" : ""}>{i <= stage ? "✓" : "○"} {STATUS_LABEL[s]}</div>
            ))}
          </div>
          <div className="section">
            <h3>Items</h3>
            {data.items.map((i) => (
              <div className="kv" key={i.id}><span>{i.quantity} × {i.name}</span><span className="price">{money(i.subtotal)}</span></div>
            ))}
            {data.order.delivery_notes && <p className="small">Note: {data.order.delivery_notes}</p>}
            <div className="row" style={{ paddingTop: 12 }}><strong>Total</strong><span className="total">{money(data.order.total_amount)}</span></div>
          </div>
          <Link className="btn" to="/profile">Back to my orders</Link>
        </div>
      )}
    </>
  );
}
