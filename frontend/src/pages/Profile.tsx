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
    <div className="profile-page">
      <Head title="My Profile" sub="Your account details, activity and previous orders." />
      <section className="profile-overview">
        <div className="card profile-card">
          <div className="profile-avatar">👤</div>
          <span className="section-kicker">YOUR AAST TALABAT ACCOUNT</span>
          {editing ? (
            <div className="profile-edit-form">
              <label htmlFor="pn">Name</label>
              <input id="pn" className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <label htmlFor="pu">Username</label>
              <input id="pu" className="field" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
              <div className="stack"><button className="btn primary" onClick={save}>Save changes</button><button className="btn" onClick={() => setEditing(false)}>Cancel</button></div>
            </div>
          ) : (
            <>
              <h2>{user.name}</h2>
              <p className="profile-username">@{user.username}</p>
              <p className="profile-email">{user.email}</p>
              <div className="stack"><span className="pill info">{user.role}</span></div>
              <div className="stack profile-actions">
                <button className="btn primary" onClick={() => setEditing(true)}>Edit profile</button>
                <button className="btn danger" onClick={async () => { await logout(); navigate("/"); }}>Log out</button>
              </div>
            </>
          )}
          {msg && <div className={`notice ${msg.kind}`}>{msg.text}</div>}
        </div>
        <div className="profile-stats">
          {isStudentLike && <div className="card profile-stat"><span className="section-kicker">ORDERS PLACED</span><strong>{mine.length}</strong><p>Your order history</p></div>}
          <div className="card profile-stat"><span className="section-kicker">ACCOUNT TYPE</span><strong className="profile-role">{user.role}</strong><p>AAST Talabat member</p></div>
          <div className="card profile-help"><span className="profile-help-icon">✦</span><h3>Ready for your next break?</h3><p>Discover campus favourites and place your next order.</p><Link className="btn primary" to="/restaurants">Explore restaurants</Link></div>
        </div>
      </section>

      {isStudentLike && (
        <section className="profile-history">
          <div className="section-heading"><div><span className="section-kicker">PAST & CURRENT ORDERS</span><h2>Order <span>History</span></h2></div><Link className="text-link" to="/restaurants">Order again ↗</Link></div>
          {orders.loading && <Spinner />}
          <ErrorBox message={orders.error} onRetry={() => orders.reload()} />
          {orders.data && !mine.length && <Empty icon="📦" title="No orders yet" text="Your future orders will appear here."><Link className="btn primary" to="/restaurants">Start ordering</Link></Empty>}
          {mine.map((o) => (
            <article className="card profile-order-card" key={o.id}>
              <div className="profile-order-top"><div><span className="small">ORDER #{o.id.slice(0, 8)}</span><h3>{o.restaurant_name}</h3></div><StatusPill status={o.status} /></div>
              <p className="small">{formatDate(o.created_at)}</p>
              <div className="row"><span className="small">Pickup: {o.pickup_point_name ?? "—"}</span><strong className="price">{money(o.total_amount)}</strong></div>
              <Link className="btn profile-track-link" to={`/orders/${o.id}`}>Track this order <span>→</span></Link>
            </article>
          ))}
        </section>
      )}
      {user.role === "vendor" && <Link className="btn primary" to="/vendor">Open vendor dashboard</Link>}
      {user.role === "staff" && <Link className="btn primary" to="/staff">Open staff dashboard</Link>}
    </div>
  );
}
