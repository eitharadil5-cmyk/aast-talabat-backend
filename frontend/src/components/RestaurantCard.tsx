import { Link } from "react-router-dom";
import { displayRestaurantName, logoFor } from "../format";
import type { Restaurant } from "../types";

function restaurantStyle(name: string) {
  const n = name.toLowerCase();
  if (n.includes("fattouh")) return "cover-crepe";
  if (n.includes("jacu")) return "cover-cafe";
  if (n.includes("kove") || n.includes("oriental")) return "cover-healthy";
  if (n.includes("papa")) return "cover-pizza";
  if (n.includes("stack")) return "cover-stack";
  if (n.includes("tricycle")) return "cover-burger";
  return "cover-default";
}

export function RestaurantCard({ r, active }: { r: Restaurant; active?: boolean }) {
  const name = displayRestaurantName(r.name);
  return (
    <Link to={`/restaurants/${r.id}`} className={`restaurant-showcase ${active ? "active" : ""}`}>
      <div className={`restaurant-cover ${restaurantStyle(name)}`}>
        <span className="cover-orbit" />
        <span className="cover-icon">{logoFor(name, r.type)}</span>
        <span className="cover-label">CAMPUS FAVOURITE</span>
        <span className="cover-spark">✦</span>
      </div>
      <div className="restaurant-showcase-body">
        <div className="restaurant-meta"><span className="restaurant-rating">✦ Student pick</span><span className="restaurant-eta">◷ 15–20 min est.</span></div>
        <h3>{name}</h3>
        <p>{r.description || "A campus favourite, ready for your next break."}</p>
        <span className="view-menu-button">View menu <b>↗</b></span>
      </div>
    </Link>
  );
}
