import { Link } from "react-router-dom";
import { Empty } from "../components/ui";

export default function NotFound() {
  return (
    <Empty icon="🧭" title="Page not found" text="The page you are looking for does not exist.">
      <Link className="btn primary" to="/">Go home</Link>
    </Empty>
  );
}
