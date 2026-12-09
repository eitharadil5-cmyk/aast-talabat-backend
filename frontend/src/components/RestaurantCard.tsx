import { Link } from "react-router-dom";
import { logoFor } from "../format";
import type { Restaurant } from "../types";

export function RestaurantCard({ r, active }: { r: Restaurant; active?: boolean }) {
  return (
    <Link to={`/restaurants/${r.id}`} className={`card restaurant ${active ? "active" : ""}`}>
      <div className="row" style={{ width: "100%" }}>
        <div className="logo">{logoFor(r.name, r.type)}</div>
        <span className="pill">{r.type === "pharmacy" ? "Pharmacy" : "View menu ↗"}</span>
      </div>
      <div>
        <h3>{r.name}</h3>
        <div className="small">{r.description}</div>
      </div>
    </Link>
  );
}
