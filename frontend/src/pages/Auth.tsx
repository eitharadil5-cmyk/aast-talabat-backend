import { FormEvent, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { errorMessage } from "../api";
import { Head, ErrorBox } from "../components/ui";

export default function Auth() {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/profile";
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [form, setForm] = useState({ name: "", username: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />;
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "login") await login(form.email, form.password);
      else await register(form);
      navigate(from, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Head title={mode === "login" ? "Welcome back" : "Create your account"} sub="Sign in or create an account to place orders and track them." />
      <div className="card" style={{ maxWidth: 480, margin: "auto" }}>
        <div className="tab">
          <button type="button" className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setError(""); }}>Login</button>
          <button type="button" className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setError(""); }}>Sign Up</button>
        </div>
        <form onSubmit={submit}>
          {mode === "signup" && (
            <>
              <label htmlFor="name">Full name</label>
              <input id="name" className="field" required minLength={2} maxLength={100} autoComplete="name" value={form.name} onChange={set("name")} />
              <label htmlFor="username">Username</label>
              <input id="username" className="field" required minLength={3} maxLength={100} pattern="[A-Za-z0-9_]+" title="Letters, numbers and underscores only" autoComplete="username" value={form.username} onChange={set("username")} />
            </>
          )}
          <label htmlFor="email">Email</label>
          <input id="email" className="field" type="email" required autoComplete="email" placeholder="name@example.com" value={form.email} onChange={set("email")} />
          <label htmlFor="password">Password</label>
          <input id="password" className="field" type="password" required minLength={mode === "signup" ? 8 : 1} maxLength={72} autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder={mode === "signup" ? "At least 8 characters" : "Password"} value={form.password} onChange={set("password")} />
          <button className="btn primary block" disabled={busy} type="submit">
            {busy ? "Please wait…" : mode === "login" ? "Login" : "Create Account"}
          </button>
        </form>
        <ErrorBox message={error} />
      </div>
    </>
  );
}
