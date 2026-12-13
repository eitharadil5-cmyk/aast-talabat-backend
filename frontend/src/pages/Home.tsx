import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAsync } from "../hooks";
import { Head, Spinner, ErrorBox } from "../components/ui";
import { RestaurantCard } from "../components/RestaurantCard";
import { displayRestaurantName } from "../format";
import type { MenuItem, Restaurant } from "../types";

const CATEGORIES = [
  "All",
  "Burgers & Sandwiches",
  "Crepes & Tortillas",
  "Cafés & Coffee",
  "Pizza",
  "Healthy & Sides",
  "Drinks"
] as const;

function belongsToCategory(name: string, category: string) {
  const n = name.toLowerCase();
  switch (category) {
    case "Burgers & Sandwiches": return /tricycle|stack'd/.test(n);
    case "Crepes & Tortillas": return /fattouh/.test(n);
    case "Cafés & Coffee": return /jacu/.test(n);
    case "Pizza": return /papa john/.test(n);
    case "Healthy & Sides": return /kove/.test(n);
    case "Drinks": return /jacu|kove/.test(n);
    default: return true;
  }
}

export default function Home() {
  const [category, setCategory] = useState<string>("All");
  const [search, setSearch] = useState("");
  const { data, error, loading, reload } = useAsync(async () => {
    const [restaurants, menu] = await Promise.all([
      api.get<{ restaurants: Restaurant[] }>("/restaurants"),
      api.get<{ menu_items: MenuItem[] }>("/menu-items")
    ]);
    return { restaurants: restaurants.restaurants, items: menu.menu_items };
  }, []);

  const visibleRestaurants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.restaurants ?? []).filter((r) => {
      if (r.type !== "restaurant") return false;
      const name = displayRestaurantName(r.name);
      const categoryMatch = category === "All" || belongsToCategory(name, category);
      const menuMatch = !q || data?.items.some((item) =>
        item.restaurant_id === r.id &&
        (item.name.toLowerCase().includes(q) || (item.description ?? "").toLowerCase().includes(q))
      );
      const textMatch = !q || name.toLowerCase().includes(q) ||
        (r.description ?? "").toLowerCase().includes(q) || menuMatch;
      return categoryMatch && textMatch;
    });
  }, [data, category, search]);

  return (
    <>
      <Head title="Good food between lectures" sub="Find campus favourites, browse menus and make the most of every break with AAST Talabat." />

      <section className="home-hero">
        <div className="home-hero-glow" />
        <div className="home-hero-copy">
          <span className="hero-kicker"><span className="kicker-dot" /> AAST TALABAT · YOUR CAMPUS FOOD SPOT</span>
          <span className="delivery-badge"><span>✦</span> Campus Delivery in 15-20 Mins</span>
          <h1>Craving Something Good <em>Between Lectures?</em></h1>
          <p>Make every break delicious. Discover campus favourites, explore menus and order without the queue.</p>
          <label className="home-search" htmlFor="campus-food-search">
            <span className="search-symbol">⌕</span>
            <input id="campus-food-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search restaurants or meals..." />
            {search && <button type="button" className="clear-search" onClick={() => setSearch("")} aria-label="Clear search">×</button>}
            <button type="button" className="search-submit" onClick={() => document.getElementById("home-restaurants")?.scrollIntoView({ behavior: "smooth" })}>Search</button>
          </label>
          <div className="hero-trust"><span>✧</span> Your campus favourites, all in one place</div>
        </div>
        <div className="hero-food-scene" aria-hidden="true">
          <div className="scene-ring ring-a" /><div className="scene-ring ring-b" />
          <div className="scene-glow" />
          <span className="scene-food food-main">🍔</span>
          <span className="scene-food food-pizza">🍕</span>
          <span className="scene-food food-fries">🍟</span>
          <span className="scene-food food-drink">🥤</span>
          <span className="scene-spark spark-a">✦</span><span className="scene-spark spark-b">✧</span>
          <div className="scene-caption">GOOD FOOD<br /><b>GOOD MOOD</b></div>
        </div>
      </section>

      <section className="home-restaurant-section" id="home-restaurants">
        <div className="home-section-heading">
          <div><span className="section-kicker">WHAT ARE YOU IN THE MOOD FOR?</span><h2>Pick your <span>craving.</span></h2><p>Tap a category or search for your next favourite.</p></div>
          <Link className="all-restaurants-link" to="/restaurants">All restaurants <span>↗</span></Link>
        </div>

        <div className="category-pills" role="group" aria-label="Filter restaurants by category">
          {CATEGORIES.map((item) => (
            <button key={item} type="button" className={category === item ? "category-pill selected" : "category-pill"} onClick={() => setCategory(item)}>
              {item === "All" ? "✦" : item === "Burgers & Sandwiches" ? "🍔" : item === "Crepes & Tortillas" ? "🌯" : item === "Cafés & Coffee" ? "☕" : item === "Pizza" ? "🍕" : item === "Healthy & Sides" ? "🥗" : "🥤"}
              <span>{item}</span>
            </button>
          ))}
        </div>

        {loading && <Spinner />}
        <ErrorBox message={error} onRetry={() => reload()} />
        {!loading && data && visibleRestaurants.length === 0 && (
          <div className="home-no-results"><span>🔎</span><strong>No matches just yet</strong><p>Try another search or choose a different category.</p><button className="btn" onClick={() => { setSearch(""); setCategory("All"); }}>Clear filters</button></div>
        )}
        <div className="home-restaurant-grid">
          {visibleRestaurants.map((r) => <RestaurantCard key={r.id} r={r} />)}
        </div>
      </section>

      <section className="friends-banner">
        <div className="friends-icon">👯</div>
        <div className="friends-copy"><span className="section-kicker">BREAKS ARE BETTER TOGETHER</span><h2>Good food. Great company.</h2><p>Planning a group lunch? Pick a campus favourite and coordinate your break with friends.</p></div>
        <Link className="friends-button" to="/restaurants">Choose a spot <span>→</span></Link>
        <span className="friends-decoration">✳</span>
      </section>
    </>
  );
}
