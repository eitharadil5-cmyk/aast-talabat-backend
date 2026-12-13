import { NavLink, Route, Routes, useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import { useAuth } from "./auth";
import { useCart } from "./cart";
import { Protected } from "./components/ui";
import Home from "./pages/Home";
import Restaurants from "./pages/Restaurants";
import Directory from "./pages/Directory";
import Cart from "./pages/Cart";
import Auth from "./pages/Auth";
import Profile from "./pages/Profile";
import OrderTracking from "./pages/OrderTracking";
import Vendor from "./pages/Vendor";
import Staff from "./pages/Staff";
import NotFound from "./pages/NotFound";

interface NavItem { to: string; icon: string; label: string; end?: boolean }

function useNav(): NavItem[] {
  const { user } = useAuth();
  const { count } = useCart();
  if (user?.role === "vendor") {
    return [
      { to: "/", icon: "⌂", label: "Home", end: true },
      { to: "/vendor", icon: "🏪", label: "Dashboard" },
      { to: "/menus", icon: "▤", label: "Menus" },
      { to: "/profile", icon: "♙", label: "Profile" }
    ];
  }
  if (user?.role === "staff") {
    return [
      { to: "/", icon: "⌂", label: "Home", end: true },
      { to: "/staff", icon: "📋", label: "Orders" },
      { to: "/menus", icon: "▤", label: "Menus" },
      { to: "/cart", icon: "🛒", label: `Cart ${count}` },
      { to: "/profile", icon: "♙", label: "Profile" }
    ];
  }
  return [
    { to: "/", icon: "⌂", label: "Home", end: true },
    { to: "/restaurants", icon: "🍽", label: "How to Order" },
    { to: "/menus", icon: "▤", label: "Menus" },
    { to: "/cart", icon: "🛒", label: `Cart ${count}` },
    { to: "/profile", icon: "♙", label: "Profile" }
  ];
}

export default function App() {
  const items = useNav();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <>
      <header className="top">
        <div className="wrap">
          <div className="row top-row">
            <Link to="/" className="brand">AAST <span>Talabat</span></Link>
            <nav className="top-links" aria-label="Quick navigation">
              <NavLink to="/restaurants">How to Order</NavLink>
              <NavLink to="/menus">Menus</NavLink>
              <NavLink to="/cart">Cart</NavLink>
            </nav>
            <div className="pill">Campus food &amp; essentials</div>
          </div>
        </div>
      </header>

      <main className="wrap">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/restaurants" element={<Restaurants />} />
          <Route path="/restaurants/:id" element={<Restaurants />} />
          <Route path="/menus" element={<Directory />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/login" element={<Auth />} />
          <Route path="/profile" element={<Protected><Profile /></Protected>} />
          <Route path="/orders/:id" element={<Protected><OrderTracking /></Protected>} />
          <Route path="/vendor" element={<Protected roles={["vendor"]}><Vendor /></Protected>} />
          <Route path="/staff" element={<Protected roles={["staff"]}><Staff /></Protected>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>

      <div className="wrap footer">AAST Talabat · Campus food &amp; essentials · Order online, pick up on campus.</div>

      <nav className="bottom-nav" aria-label="Main navigation">
        <div className="bottom-inner" style={{ gridTemplateColumns: `repeat(${items.length},1fr)` }}>
          {items.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => (isActive ? "active" : "")}>
              <span className="nav-icon">{i.icon}</span><span>{i.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </>
  );
}
