import { FormEvent, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { ADMIN, login, session } from "../api/auth";
import { Button, inputCls } from "../components/ui";

export default function Login() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  if (session()) return <Navigate to="/" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      const ok = await login(email, pw);
      if (ok) nav("/");
      else setErr("Email or password is incorrect.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-ink via-ink-2 to-ink-3 p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full border border-gold/30" />
        <div className="pointer-events-none absolute -right-40 top-10 h-[34rem] w-[34rem] rounded-full border border-gold/15" />
        <div className="font-display text-4xl font-semibold tracking-wide text-gold-light">Aurelia</div>
        <div>
          <h2 className="font-display text-5xl font-semibold leading-[1.05]">Every listing, lead and page — one place.</h2>
          <p className="mt-4 max-w-md text-white/60">Manage the Aurelia website and your Pune and Dubai sales pipeline from this console.</p>
        </div>
        <div className="h-px w-24 bg-gold" />
      </div>
      <div className="grid place-items-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm">
          <h1 className="font-display text-4xl font-semibold">Sign in</h1>
          <p className="mt-1 text-sm text-ink/60">Use your admin account to continue.</p>
          <label className="mt-6 block text-sm font-semibold">Email
            <input className={`${inputCls} mt-1`} type="email" autoComplete="username" value={email} onChange={(e) => { setEmail(e.target.value); setErr(""); }} required />
          </label>
          <label className="mt-4 block text-sm font-semibold">Password
            <div className="relative mt-1">
              <input className={`${inputCls} pr-10`} type={show ? "text" : "password"} autoComplete="current-password" value={pw} onChange={(e) => { setPw(e.target.value); setErr(""); }} required />
              <button type="button" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink/50 hover:text-ink">
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>
          {err && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
          <Button type="submit" className="mt-6 w-full" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </Button>
          <p className="mt-4 text-xs text-ink/50">Demo login: {ADMIN.email} / {ADMIN.password}</p>
        </form>
      </div>
    </div>
  );
}
