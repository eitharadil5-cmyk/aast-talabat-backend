import { FormEvent, useState } from "react";
import { api, errorMessage } from "../api";
import { useAsync } from "../hooks";
import { Head, Spinner, ErrorBox } from "../components/ui";
import { OrdersBoard } from "../components/OrdersBoard";
import type { PickupPoint } from "../types";

function PickupPoints() {
  const { data, error, loading, reload } = useAsync(
    () => api.get<{ pickup_points: PickupPoint[] }>("/pickup-points").then((r) => r.pickup_points), []);
  const [form, setForm] = useState({ name: "", location: "", description: "" });
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api.post("/pickup-points", { name: form.name, location: form.location, ...(form.description.trim() ? { description: form.description } : {}) });
      setForm({ name: "", location: "", description: "" });
      setMsg({ kind: "success", text: "Pickup point added." });
      reload(true);
    } catch (err) {
      setMsg({ kind: "error", text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid two">
      <div className="card">
        <h2>Active pickup points</h2>
        {loading && <Spinner />}
        <ErrorBox message={error} onRetry={() => reload()} />
        {data?.map((p) => (
          <div className="item" key={p.id}>
            <div><strong>{p.name}</strong><div className="small">{p.location}{p.description ? ` · ${p.description}` : ""}</div></div>
          </div>
        ))}
      </div>
      <form className="card" onSubmit={add}>
        <h2>Add pickup point</h2>
        <label htmlFor="pp-name">Name</label>
        <input id="pp-name" className="field" required minLength={2} maxLength={150} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <label htmlFor="pp-loc">Location</label>
        <input id="pp-loc" className="field" required minLength={2} maxLength={255} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
        <label htmlFor="pp-desc">Description (optional)</label>
        <input id="pp-desc" className="field" maxLength={1000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <button className="btn primary" disabled={busy} type="submit">{busy ? "Adding…" : "Add pickup point"}</button>
        {msg && <div className={`notice ${msg.kind}`}>{msg.text}</div>}
      </form>
    </div>
  );
}

export default function Staff() {
  const [tab, setTab] = useState<"orders" | "points">("orders");
  return (
    <>
      <Head title="Staff dashboard" sub="Manage incoming orders and campus pickup points." />
      <div className="tab">
        <button className={tab === "orders" ? "active" : ""} onClick={() => setTab("orders")}>Orders</button>
        <button className={tab === "points" ? "active" : ""} onClick={() => setTab("points")}>Pickup points</button>
      </div>
      {tab === "orders" ? <OrdersBoard /> : <PickupPoints />}
    </>
  );
}
