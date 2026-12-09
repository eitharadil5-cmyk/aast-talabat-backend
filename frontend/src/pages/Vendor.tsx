import { FormEvent, useState } from "react";
import { api, errorMessage } from "../api";
import { useAsync } from "../hooks";
import { Head, Spinner, ErrorBox, Empty } from "../components/ui";
import { OrdersBoard } from "../components/OrdersBoard";
import { groupByCategory } from "../components/MenuGroups";
import { logoFor, money } from "../format";
import type { MenuItem, Restaurant } from "../types";

type Msg = { kind: "error" | "success"; text: string } | null;
const Notice = ({ msg }: { msg: Msg }) => (msg ? <div className={`notice ${msg.kind}`}>{msg.text}</div> : null);

function Restaurants({ list, reload }: { list: Restaurant[]; reload: () => void }) {
  const [form, setForm] = useState({ name: "", type: "restaurant", description: "", location: "", is_active: true });
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  async function create(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api.post("/restaurants", {
        name: form.name, type: form.type, is_active: form.is_active,
        ...(form.description.trim() ? { description: form.description } : {}),
        ...(form.location.trim() ? { location: form.location } : {})
      });
      setForm({ name: "", type: "restaurant", description: "", location: "", is_active: true });
      setMsg({ kind: "success", text: "Created. Add menu items in the Menu tab." });
      reload();
    } catch (err) {
      setMsg({ kind: "error", text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid two">
      <div className="card">
        <h2>My restaurants</h2>
        {!list.length && <p>You have not created a restaurant yet.</p>}
        {list.map((r) => (
          <div className="item" key={r.id}>
            <div className="stack"><div className="logo" style={{ width: 44, height: 44, fontSize: 20 }}>{logoFor(r.name, r.type)}</div>
              <div><strong>{r.name}</strong><div className="small">{r.type}{r.location ? ` · ${r.location}` : ""}</div></div></div>
            <span className={`pill ${r.is_active ? "ok" : "bad"}`}>{r.is_active ? "Active" : "Inactive"}</span>
          </div>
        ))}
      </div>
      <form className="card" onSubmit={create}>
        <h2>Add a restaurant or pharmacy</h2>
        <label htmlFor="r-name">Name</label>
        <input id="r-name" className="field" required minLength={2} maxLength={150} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <label htmlFor="r-type">Type</label>
        <select id="r-type" className="field" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
          <option value="restaurant">Restaurant</option>
          <option value="pharmacy">Pharmacy</option>
        </select>
        <label htmlFor="r-desc">Description</label>
        <input id="r-desc" className="field" maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <label htmlFor="r-loc">Location</label>
        <input id="r-loc" className="field" maxLength={255} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
        <label className="check"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Visible to students</label>
        <button className="btn primary" disabled={busy} type="submit">{busy ? "Creating…" : "Create"}</button>
        <Notice msg={msg} />
      </form>
    </div>
  );
}

function ItemRow({ item, onChanged }: { item: MenuItem; onChanged: () => void }) {
  const [price, setPrice] = useState(String(Number(item.price)));
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  async function patch(body: Record<string, unknown>, ok: string) {
    setBusy(true);
    setMsg(null);
    try {
      await api.patch(`/menu-items/${item.id}`, body);
      setMsg({ kind: "success", text: ok });
      onChanged();
    } catch (e) {
      setMsg({ kind: "error", text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  const priceChanged = Number(price) !== Number(item.price);
  return (
    <div className="item" style={{ flexWrap: "wrap" }}>
      <div style={{ flex: 1, minWidth: 160 }}>
        <strong>{item.name}</strong> {!item.is_available && <span className="pill bad">Unavailable</span>}
        <div className="price">{money(item.price)}</div>
      </div>
      <div className="stack">
        <input className="field" style={{ width: 90, margin: 0 }} type="number" min="0" step="0.01" aria-label={`Price for ${item.name}`} value={price} onChange={(e) => setPrice(e.target.value)} />
        <button className="btn" disabled={busy || !priceChanged || price === "" || Number(price) < 0} onClick={() => patch({ price: Number(price) }, "Price updated.")}>Save price</button>
        <button className="btn" disabled={busy} onClick={() => patch({ is_available: !item.is_available }, item.is_available ? "Marked unavailable." : "Marked available.")}>
          {item.is_available ? "Mark unavailable" : "Mark available"}
        </button>
      </div>
      <div style={{ width: "100%" }}><Notice msg={msg} /></div>
    </div>
  );
}

function MenuManager({ restaurants }: { restaurants: Restaurant[] }) {
  const [rid, setRid] = useState(restaurants[0]?.id ?? "");
  const items = useAsync(
    () => rid ? api.get<{ menu_items: MenuItem[] }>(`/menu-items/restaurant/${rid}/manage`).then((r) => r.menu_items) : Promise.resolve([] as MenuItem[]),
    [rid]);
  const [form, setForm] = useState({ name: "", price: "", category: "", description: "", image_url: "" });
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  if (!restaurants.length) return <Empty icon="🏪" title="Create a restaurant first" text="Use the Restaurants tab, then come back to add menu items." />;

  async function add(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api.post("/menu-items", {
        restaurant_id: rid, name: form.name, price: Number(form.price),
        ...(form.category.trim() ? { category: form.category } : {}),
        ...(form.description.trim() ? { description: form.description } : {}),
        ...(form.image_url.trim() ? { image_url: form.image_url } : {})
      });
      setForm({ name: "", price: "", category: "", description: "", image_url: "" });
      setMsg({ kind: "success", text: "Item added." });
      items.reload(true);
    } catch (err) {
      setMsg({ kind: "error", text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <label htmlFor="m-rest">Restaurant</label>
      <select id="m-rest" className="field" value={rid} onChange={(e) => setRid(e.target.value)}>
        {restaurants.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
      </select>
      <div className="grid two">
        <div className="card">
          <h2>Menu items</h2>
          {items.loading && !items.data && <Spinner />}
          <ErrorBox message={items.error} onRetry={() => items.reload()} />
          {items.data && !items.data.length && <p>No items yet.</p>}
          {items.data && groupByCategory(items.data).map(([cat, list]) => (
            <div className="menu-section" key={cat}>
              <h3 className="orange">{cat}</h3>
              {list.map((it) => <ItemRow key={it.id} item={it} onChanged={() => items.reload(true)} />)}
            </div>
          ))}
        </div>
        <form className="card" onSubmit={add}>
          <h2>Add menu item</h2>
          <label htmlFor="i-name">Name</label>
          <input id="i-name" className="field" required maxLength={150} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <label htmlFor="i-price">Price (EGP)</label>
          <input id="i-price" className="field" required type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
          <label htmlFor="i-cat">Category</label>
          <input id="i-cat" className="field" maxLength={100} placeholder="e.g. Burgers" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          <label htmlFor="i-desc">Description</label>
          <input id="i-desc" className="field" maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <label htmlFor="i-img">Image URL (https://…)</label>
          <input id="i-img" className="field" type="url" maxLength={2000} value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} />
          <button className="btn primary" disabled={busy} type="submit">{busy ? "Adding…" : "Add item"}</button>
          <Notice msg={msg} />
        </form>
      </div>
    </>
  );
}

export default function Vendor() {
  const [tab, setTab] = useState<"orders" | "restaurants" | "menu">("orders");
  const mine = useAsync(() => api.get<{ restaurants: Restaurant[] }>("/restaurants/mine").then((r) => r.restaurants), []);

  return (
    <>
      <Head title="Vendor dashboard" sub="Manage your orders, restaurants and menus." />
      <div className="tab">
        {(["orders", "restaurants", "menu"] as const).map((t) => (
          <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
            {t === "orders" ? "Orders" : t === "restaurants" ? "Restaurants" : "Menu"}
          </button>
        ))}
      </div>
      {tab === "orders" && <OrdersBoard />}
      {tab !== "orders" && mine.loading && !mine.data && <Spinner />}
      {tab !== "orders" && <ErrorBox message={mine.error} onRetry={() => mine.reload()} />}
      {tab === "restaurants" && mine.data && <Restaurants list={mine.data} reload={() => mine.reload(true)} />}
      {tab === "menu" && mine.data && <MenuManager key={mine.data.map((r) => r.id).join()} restaurants={mine.data} />}
    </>
  );
}
