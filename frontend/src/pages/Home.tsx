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
      <Head title="Your campus, your cravings." sub="Good food, less waiting. Discover campus favourites and order your break the easy way." />
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">AAST CAMPUS FOOD, MADE EASY</span>
          <h1>Your break deserves<br /><span>something delicious.</span></h1>
          <p>Find your campus favourites, explore menus and order ahead — all in one place.</p>
          <div className="hero-actions">
            <Link className="btn primary" to="/restaurants">Explore restaurants <span aria-hidden="true">↗</span></Link>
            <Link className="hero-link" to="/menus">Browse all menus</Link>
          </div>
          <div className="hero-note"><span>✦</span> More choice. Less queue. Better breaks.</div>
        </div>
        <div className="hero-art" role="img" aria-label="Delicious burger, fries and fresh food">
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <div className="food-sticker sticker-top">FRESH<br />& TASTY</div>
          <div className="food-sticker sticker-bottom">YOUR CAMPUS<br />FAVOURITES</div>
          <div className="hero-food">🍔</div>
          <div className="food-side food-fries">🍟</div>
          <div className="food-side food-drink">🥤</div>
          <span className="sparkle sparkle-one">✦</span><span className="sparkle sparkle-two">✧</span>
        </div>
      </section>

      <section className="quick-links" aria-label="Quick links">
        <Link to="/restaurants"><span className="quick-icon">🍽️</span><span><strong>Choose a restaurant</strong><small>Find your next favourite</small></span><b>→</b></Link>
        <Link to="/menus"><span className="quick-icon">📋</span><span><strong>Explore the menus</strong><small>See meals and prices</small></span><b>→</b></Link>
        <Link to="/cart"><span className="quick-icon">🛍️</span><span><strong>Ready to order?</strong><small>Review your basket</small></span><b>→</b></Link>
      </section>

      <section className="section home-restaurants">
        <div className="section-heading">
          <div><span className="eyebrow">MADE FOR YOUR BREAK</span><h2>Find your favourites</h2><p>Campus restaurants, all in one place.</p></div>
          <Link className="text-link" to="/restaurants">View all restaurants <span>↗</span></Link>
        </div>
        {loading && <Spinner />}
        <ErrorBox message={error} onRetry={() => reload()} />
        <div className="grid">{data?.map((r) => <RestaurantCard key={r.id} r={r} />)}</div>
      </section>
    </>
  );
}
