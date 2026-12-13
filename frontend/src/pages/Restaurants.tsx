import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useAsync } from "../hooks";
import { useAuth } from "../auth";
import { useCart } from "../cart";
import { Head, Spinner, ErrorBox, Empty } from "../components/ui";
import { RestaurantCard } from "../components/RestaurantCard";
import { MenuGroups } from "../components/MenuGroups";
import { displayRestaurantName, logoFor } from "../format";
import type { MenuItem, Restaurant } from "../types";

function MenuPanel({ restaurant }: { restaurant: Restaurant }) {
  const { user } = useAuth();
  const cart = useCart();
  const navigate = useNavigate();
  const [added, setAdded] = useState("");
  const { data, error, loading, reload } = useAsync(
    () => api.get<{ menu_items: MenuItem[] }>(`/menu-items/restaurant/${restaurant.id}`).then((r) => r.menu_items),
    [restaurant.id]);
  const canOrder = user?.role !== "vendor";
  const name = displayRestaurantName(restaurant.name);

  return (
    <section className="section card interactive-menu-panel">
      <div className="interactive-menu-top">
        <div>
          <div className="small orange">YOUR SELECTED RESTAURANT</div>
          <h2>{logoFor(name, restaurant.type)} {name}</h2>
          <p>{restaurant.description}</p>
        </div>
        <button className="btn" onClick={() => navigate("/restaurants")}>← All restaurants</button>
      </div>
      {added && <div className="notice success" role="status">{added} added to your cart. <Link to="/cart" className="orange">Open cart</Link></div>}
      {loading && <Spinner />}
      <ErrorBox message={error} onRetry={() => reload()} />
      {data && !data.length && <div className="notice">No items are available right now.</div>}
      {data && (
        <MenuGroups
          items={data}
          action={canOrder ? (it) => (
            <button className="btn primary" onClick={() => { cart.add(it, restaurant); setAdded(it.name); }}>Add +</button>
          ) : undefined}
        />
      )}
    </section>
  );
}

export default function Restaurants() {
  const { id } = useParams();
  const [filter, setFilter] = useState<"all" | "restaurant" | "pharmacy">("all");
  const { data, error, loading, reload } = useAsync(
    () => api.get<{ restaurants: Restaurant[] }>("/restaurants").then((r) => r.restaurants), []);

  const selected = data?.find((r) => r.id === id);
  const hasPharmacy = data?.some((r) => r.type === "pharmacy");
  const list = data?.filter((r) => filter === "all" || r.type === filter) ?? [];

  return (
    <div className="how-order-page">
      <Head title="How to Order" sub="Choose a campus favourite, add your meals and collect your order at your selected pickup point." />
      <section className="order-steps-strip">
        <div><span>01</span><strong>Choose a restaurant</strong><small>Explore campus favourites</small></div>
        <div><span>02</span><strong>Pick your meals</strong><small>Add dishes to your cart</small></div>
        <div><span>03</span><strong>Pick up on campus</strong><small>Track your order progress</small></div>
      </section>
      <div className="section-heading">
        <div><span className="section-kicker">YOUR CAMPUS FOOD SPOTS</span><h2>Choose where to <span>order from.</span></h2><p>Tap a restaurant to open its full interactive menu.</p></div>
        <Link className="text-link" to="/menus">Browse all menus ↗</Link>
      </div>
      {loading && <Spinner />}
      <ErrorBox message={error} onRetry={() => reload()} />
      {hasPharmacy && (
        <div className="tab">
          {(["all", "restaurant", "pharmacy"] as const).map((f) => (
            <button key={f} className={filter === f ? "active" : ""} onClick={() => setFilter(f)}>
              {f === "all" ? "All" : f === "restaurant" ? "Restaurants" : "Pharmacies"}
            </button>
          ))}
        </div>
      )}
      {data && !data.length && <Empty icon="🍽️" title="No restaurants yet" text="Check back soon." />}
      <div className="grid how-order-grid">{list.map((r) => <RestaurantCard key={r.id} r={r} active={r.id === id} />)}</div>
      {id && data && (selected
        ? <MenuPanel restaurant={selected} />
        : <div className="notice error">That restaurant was not found or is no longer available.</div>)}
    </div>
  );
}
