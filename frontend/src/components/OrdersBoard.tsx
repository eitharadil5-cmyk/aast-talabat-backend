import { useState } from "react";
import { api, errorMessage } from "../api";
import { useAsync } from "../hooks";
import { Empty, ErrorBox, Spinner, StatusPill } from "./ui";
import { NEXT_ACTION, formatDate, money, nextStatus } from "../format";
import type { Order, OrderItem } from "../types";

function OrderRow({ order, onChanged }: { order: Order; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [items, setItems] = useState<OrderItem[] | null>(null);
  const next = nextStatus(order.status);

  async function advance() {
    if (!next) return;
    setBusy(true);
    setError("");
    try {
      await api.patch(`/orders/${order.id}/status`, { status: next });
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
      onChanged(); // someone else may have changed it; refresh
    } finally {
      setBusy(false);
    }
  }

  async function toggleItems() {
    if (items) return setItems(null);
    try {
      setItems((await api.get<{ items: OrderItem[] }>(`/orders/${order.id}`)).items);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <div className="card section">
      <div className="row"><strong>{order.restaurant_name}</strong><StatusPill status={order.status} /></div>
      <p className="small">#{order.id.slice(0, 8)} · {formatDate(order.created_at)} · Pickup: {order.pickup_point_name ?? "—"}</p>
      {order.delivery_notes && <p className="small">Note: {order.delivery_notes}</p>}
      {items && items.map((i) => (
        <div className="kv" key={i.id}><span>{i.quantity} × {i.name}</span><span>{money(i.subtotal)}</span></div>
      ))}
      <div className="row" style={{ marginTop: 8 }}>
        <span className="price">{money(order.total_amount)}</span>
        <div className="stack">
          <button className="btn" onClick={toggleItems}>{items ? "Hide items" : "View items"}</button>
          {next && <button className="btn primary" disabled={busy} onClick={advance}>{busy ? "Updating…" : NEXT_ACTION[next]}</button>}
        </div>
      </div>
      <ErrorBox message={error} />
    </div>
  );
}

export function OrdersBoard() {
  const [filter, setFilter] = useState<"active" | "completed" | "all">("active");
  const { data, error, loading, reload } = useAsync(
    () => api.get<{ orders: Order[] }>("/orders").then((r) => r.orders), [], 15000);

  const list = (data ?? []).filter((o) =>
    filter === "all" ? true : filter === "completed" ? o.status === "completed" : o.status !== "completed");

  return (
    <>
      <div className="tab">
        {(["active", "completed", "all"] as const).map((f) => (
          <button key={f} className={filter === f ? "active" : ""} onClick={() => setFilter(f)}>
            {f === "active" ? "Active" : f === "completed" ? "Completed" : "All"}
          </button>
        ))}
        <button onClick={() => reload()}>↻ Refresh</button>
      </div>
      {loading && !data && <Spinner />}
      <ErrorBox message={error} onRetry={() => reload()} />
      {data && !list.length && <Empty icon="📭" title="No orders here" text="New orders appear automatically." />}
      {list.map((o) => <OrderRow key={o.id} order={o} onChanged={() => reload(true)} />)}
    </>
  );
}
