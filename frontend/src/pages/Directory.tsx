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
      <Head title="Full Menus Directory" sub="Browse menu items and prices. To place an order, go to Restaurants and select a restaurant." />
      <div className="notice">VIEW ONLY — ordering controls are disabled on this page.</div>
      {loading && <Spinner />}
      <ErrorBox message={error} onRetry={() => reload()} />
      {data?.restaurants.map((r) => {
        const items = data.items.filter((i) => i.restaurant_id === r.id);
        return (
          <div className="card section" key={r.id}>
            <div className="row"><h2>{logoFor(r.name, r.type)} {r.name}</h2><span className="pill">VIEW ONLY</span></div>
            {items.length ? <MenuGroups items={items} headingClass="orange" /> : <div className="small">No items available right now.</div>}
          </div>
        );
      })}
    </>
  );
}
