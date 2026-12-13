import { api } from "../api";
import { useAsync } from "../hooks";
import { Head, Spinner, ErrorBox } from "../components/ui";
import { MenuGroups } from "../components/MenuGroups";
import { logoFor } from "../format";
import type { MenuItem, Restaurant } from "../types";

export default function Directory() {
  const { data, error, loading, reload } = useAsync(async () => {
    const [r, m] = await Promise.all([
      api.get<{ restaurants: Restaurant[] }>("/restaurants"),
      api.get<{ menu_items: MenuItem[] }>("/menu-items")
    ]);
    return { restaurants: r.restaurants, items: m.menu_items };
  }, []);

  return (
    <>
      <Head title="Explore the menus" sub="Take a look at what is cooking across campus. Browse meals and prices, then visit Restaurants to place an order." />
      <div className="directory-intro"><span className="eyebrow">A LITTLE SOMETHING FOR EVERY CRAVING</span><h2>All your favourites, <span>one menu away.</span></h2><p>Browse each restaurant's menu and find what sounds good today.</p></div>
      <div className="notice">MENU DIRECTORY · VIEW ONLY — to add items to your cart, open Restaurants and choose a restaurant.</div>
      {loading && <Spinner />}
      <ErrorBox message={error} onRetry={() => reload()} />
      <div className="directory-grid">
        {data?.restaurants.map((r) => {
          const items = data.items.filter((i) => i.restaurant_id === r.id);
          return (
            <section className="card menu-restaurant-card" key={r.id}>
              <div className="menu-restaurant-heading">
                <div className="logo">{logoFor(r.name, r.type)}</div>
                <div><span className="eyebrow">{r.type === "pharmacy" ? "CAMPUS PHARMACY" : "CAMPUS RESTAURANT"}</span><h2>{r.name}</h2></div>
                <span className="pill">VIEW ONLY</span>
              </div>
              {items.length ? <MenuGroups items={items} headingClass="orange" /> : <div className="small">No items available right now.</div>}
            </section>
          );
        })}
      </div>
    </>
  );
}
