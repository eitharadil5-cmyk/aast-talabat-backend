import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, errorMessage } from "../api";
import { useAuth } from "../auth";
import { useAsync } from "../hooks";
import { Head, Spinner, ErrorBox, Empty, StatusPill } from "../components/ui";
import { formatDate, money } from "../format";
import type { Order, User } from "../types";

export default function Profile() {
  const { user, logout, setUser } = useAuth();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: user?.name ?? "", username: user?.username ?? "" });
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const isStudentLike = user?.role === "student" || user?.role === "staff";
  const orders = useAsync(() => api.get<{ orders: Order[] }>("/orders").then((r) => r.orders), []);
  if (!user) return null;

  async function save() {
    setMsg(null);
    try {
      const r = await api.patch<{ profile: User }>("/profile", form);
      setUser(r.profile);
      setEditing(false);
      setMsg({ kind: "success", text: "Profile updated." });
    } catch (e) {
      setMsg({ kind: "error", text: errorMessage(e) });
    }
  }

  const mine = orders.data?.filter((o) => o.user_id === user.id) ?? [];

  return (
    <>
      <Head title="My Profile" sub="Your account details and previous orders." />
      <div className="grid two">
        <div className="card">
          <div className="logo">👤</div>
          {editing ? (
            <>
              <label htmlFor="pn" style={{ display: "block", marginTop: 14 }}>Name</label>
              <input id="pn" className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <label htmlFor="pu">Username</label>
              <input id="pu" className="field" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
              <div className="stack"><button className="btn primary" onClick={save}>Save</button><button className="btn" onClick={() => setEditing(false)}>Cancel</button></div>
            </>
          ) : (
            <>
              <h2 style={{ marginTop: 14 }}>{user.name}</h2>
              <p>@{user.username} · {user.email}</p>
              <div className="stack"><span className="pill info">{user.role}</span></div>
              <div className="stack" style={{ marginTop: 12 }}>
                <button className="btn" onClick={() => setEditing(true)}>Edit profile</button>
                <button className="btn danger" onClick={async () => { await logout(); navigate("/"); }}>Log out</button>
              </div>
            </>
          )}
          {msg && <div className={`notice ${msg.kind}`}>{msg.text}</div>}
        </div>
        {isStudentLike && (
          <div className="card">
            <div className="small">ORDERS PLACED</div>
            <div className="total">{mine.length}</div>
            <p>Your order history</p>
          </div>
        )}
      </div>

      {isStudentLike && (
        <div className="section">
          <h2>Order History</h2>
          {orders.loading && <Spinner />}
          <ErrorBox message={orders.error} onRetry={() => orders.reload()} />
          {orders.data && !mine.length && (
            <Empty icon="📦" title="No orders yet" text="You have no orders yet."><Link className="btn primary" to="/restaurants">Start ordering</Link></Empty>
          )}
          {mine.map((o) => (
            <div className="card section" key={o.id}>
              <div className="row"><strong>{o.restaurant_name}</strong><StatusPill status={o.status} /></div>
              <p className="small">{formatDate(o.created_at)} · Order #{o.id.slice(0, 8)}</p>
              <div className="row">
                <span className="small">Pickup: {o.pickup_point_name ?? "—"}</span>
                <span className="price">{money(o.total_amount)}</span>
              </div>
              <Link className="btn" style={{ marginTop: 10 }} to={`/orders/${o.id}`}>View tracking</Link>
            </div>
          ))}
        </div>
      )}
      {user.role === "vendor" && <Link className="btn primary" to="/vendor">Open vendor dashboard</Link>}
      {user.role === "staff" && <Link className="btn primary" to="/staff">Open staff dashboard</Link>}
    </>
  );
}
