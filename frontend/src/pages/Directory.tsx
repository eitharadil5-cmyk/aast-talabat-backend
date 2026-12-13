import { Link } from "react-router-dom";
import { api } from "../api";
import { useAsync } from "../hooks";
import { Head, Spinner, ErrorBox, Empty } from "../components/ui";
import { MenuGroups } from "../components/MenuGroups";
import { displayRestaurantName, logoFor } from "../format";
import type { MenuItem, Restaurant } from "../types";

export default function Directory() {
  const { data, error, loading, reload } = useAsync(async () => {
    const [r, m] = await Promise.all([
      api.get<{ restaurants: Restaurant[] }>("/restaurants"),
      api.get<{ menu_items: MenuItem[] }>("/menu-items")
    ]);
    return { restaurants: r.restaurants, items: m.menu_items };
  }, []);

  const restaurants = data?.restaurants ?? [];

  return (
    <div className="menus-page">
      <Head title="Explore the menus" sub="Every campus favourite, with its menu and prices in one place." />
      <section className="directory-intro">
        <span className="eyebrow">A LITTLE SOMETHING FOR EVERY CRAVING</span>
        <h2>All your favourites, <span>one menu away.</span></h2>
        <p>Browse each restaurant's menu, compare dishes and find what sounds good today.</p>
        <div className="directory-stats"><span>✦ Campus favourites</span><span>▤ Menus in one place</span><span>₤ Prices in EGP</span></div>
      </section>
      <div className="notice menu-readonly-note">MENU DIRECTORY · VIEW ONLY — open a restaurant to add meals to your cart.</div>
      {loading && <Spinner />}
      <ErrorBox message={error} onRetry={() => reload()} />
      {data && restaurants.length === 0 && <Empty icon="🍽️" title="Menus are coming soon" text="There are no campus restaurant menus available right now." />}
      <div className="directory-grid">
        {restaurants.map((r) => {
          const items = data!.items.filter((i) => i.restaurant_id === r.id);
          const name = displayRestaurantName(r.name);
          return (
            <section className="card menu-restaurant-card" key={r.id}>
              <div className="menu-restaurant-heading">
                <div className="logo">{logoFor(name, r.type)}</div>
                <div className="menu-title-copy">
                  <span className="eyebrow">{r.type === "pharmacy" ? "CAMPUS PHARMACY" : "CAMPUS RESTAURANT"}</span>
                  <h2>{name}</h2>
                  <span className="small">{items.length} menu items</span>
                </div>
                <span className="pill">MENU</span>
              </div>
              {items.length ? <MenuGroups items={items} headingClass="orange" /> : <div className="small">No items available right now.</div>}
              <Link className="btn primary block menu-order-link" to={`/restaurants/${r.id}`}>Open {name} menu to order <span>→</span></Link>
            </section>
          );
        })}
      </div>
    </div>
  );
}
