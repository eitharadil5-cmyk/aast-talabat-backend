import { Link } from "react-router-dom";
import { api } from "../api";
import { useAsync } from "../hooks";
import { Head, Spinner, ErrorBox } from "../components/ui";
import { RestaurantCard } from "../components/RestaurantCard";
import type { Restaurant } from "../types";

export default function Home() {
  const { data, error, loading, reload } = useAsync(
    () => api.get<{ restaurants: Restaurant[] }>("/restaurants").then((r) => r.restaurants), []);

  return (
    <>
      <Head title="Your campus, your cravings." sub="Order from participating campus restaurants and browse their menus in one place." />
      <div className="grid">
        <div className="card">
          <div className="logo">🍽️</div>
          <h2 style={{ marginTop: 15 }}>Explore Restaurants</h2>
          <p>Choose a restaurant and order from its interactive menu.</p>
          <Link className="btn primary" to="/restaurants">Browse restaurants</Link>
        </div>
        <div className="card">
          <div className="logo">📖</div>
          <h2 style={{ marginTop: 15 }}>Full Menus Directory</h2>
          <p>Browse menu items and prices without ordering from this page.</p>
          <Link className="btn" to="/menus">View all menus</Link>
        </div>
        <div className="card">
          <div className="logo">🛍️</div>
          <h2 style={{ marginTop: 15 }}>Your Cart</h2>
          <p>Review your items and select a campus pickup point.</p>
          <Link className="btn" to="/cart">Open cart</Link>
        </div>
      </div>

      <div className="section">
        <h2>Participating restaurants</h2>
        {loading && <Spinner />}
        <ErrorBox message={error} onRetry={() => reload()} />
        <div className="grid">{data?.map((r) => <RestaurantCard key={r.id} r={r} />)}</div>
      </div>
    </>
  );
}
