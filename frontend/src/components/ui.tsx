import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth";
import type { Role } from "../types";
import { STATUS_LABEL } from "../format";

export function Head({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="section">
      <div className="small orange">AAST TALABAT</div>
      <h1>{title}</h1>
      {sub && <p>{sub}</p>}
    </div>
  );
}

export const Spinner = () => <div className="spinner" role="status" aria-label="Loading" />;

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  if (!message) return null;
  return (
    <div className="notice error" role="alert">
      {message}
      {onRetry && <> <button className="btn" style={{ marginLeft: 8 }} onClick={onRetry}>Retry</button></>}
    </div>
  );
}

export function Empty({ icon, title, text, children }: { icon: string; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="card empty">
      <div style={{ fontSize: 40 }}>{icon}</div>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const cls = status === "completed" ? "ok" : status === "ready_for_pickup" ? "info" : "";
  return <span className={`pill ${cls}`}>{STATUS_LABEL[status] ?? status}</span>;
}

/** Redirects to /login when signed out, and away when the role is not allowed. */
export function Protected({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <>{children}</>;
}
