import { FormEvent, useEffect, useId, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { AlertCircle, Eye, EyeOff, Loader2, Lock, LogIn, Mail, ShieldCheck } from "lucide-react";
import { login, session } from "../api/auth";
import loginHeroBg from "../assets/login-hero-bg.jpg";

/** Crisp architectural tower emblem matching the Aurelia luxury brand motif. */
function AureliaEmblem({ className = "h-10 w-10" }: { className?: string }) {
  const gradId = `aureliaGold-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F0D79A" />
          <stop offset="50%" stopColor="#C89B48" />
          <stop offset="100%" stopColor="#9D7226" />
        </linearGradient>
      </defs>
      {/* Center tallest spire */}
      <path
        d="M27 54V16L32 9L37 16V54"
        stroke={`url(#${gradId})`}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line x1="32" y1="15" x2="32" y2="52" stroke={`url(#${gradId})`} strokeWidth="1.5" />
      {/* Left tiered tower */}
      <path
        d="M15 54V29L22 23V54"
        stroke={`url(#${gradId})`}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line x1="18.5" y1="31" x2="18.5" y2="52" stroke={`url(#${gradId})`} strokeWidth="1.3" />
      {/* Right tiered tower */}
      <path
        d="M42 54V23L49 29V54"
        stroke={`url(#${gradId})`}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line x1="45.5" y1="31" x2="45.5" y2="52" stroke={`url(#${gradId})`} strokeWidth="1.3" />
      {/* Outer low wings */}
      <path d="M9 54V39L14 35" stroke={`url(#${gradId})`} strokeWidth="1.7" strokeLinecap="round" />
      <path d="M55 54V39L50 35" stroke={`url(#${gradId})`} strokeWidth="1.7" strokeLinecap="round" />
      <line x1="7" y1="54" x2="57" y2="54" stroke={`url(#${gradId})`} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export default function Login() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  // Keep fields completely blank on initial load, page refresh, and bfcache restore.
  useEffect(() => {
    const reset = () => {
      setEmail("");
      setPw("");
      setShow(false);
    };
    reset();
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  if (session()) return <Navigate to="/" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!email.trim() || !pw) {
      setErr("Please enter your email and password.");
      return;
    }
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
    <div className="relative flex min-h-screen w-full overflow-hidden bg-[#F7F2E8]">
      {/* Full-bleed dusk luxury villa & Dubai skyline photograph */}
      <img
        src={loginHeroBg}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[28%_center] select-none"
      />

      {/* Atmospheric dusk scrims for crisp readability on both left showcase & mobile */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0C141E]/75 via-[#0C141E]/25 to-[#0C141E]/40 lg:to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090F17]/80 via-transparent to-[#090F17]/45 lg:from-[#090F17]/65 lg:to-[#090F17]/30"
      />

      {/* Desktop sweeping ivory arch + metallic gold crescent divider (matching reference layout) */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
      >
        <defs>
          <linearGradient id="ivorySurface" x1="0.45" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FDFBF6" />
            <stop offset="55%" stopColor="#F8F2E7" />
            <stop offset="100%" stopColor="#EFE6D6" />
          </linearGradient>
          <linearGradient id="goldArcRibbon" x1="0.7" y1="0" x2="0.4" y2="1">
            <stop offset="0%" stopColor="#EBD296" />
            <stop offset="45%" stopColor="#C29342" />
            <stop offset="75%" stopColor="#E6C682" />
            <stop offset="100%" stopColor="#B68534" />
          </linearGradient>
        </defs>

        {/* Warm ivory right canvas following the concave luxury curve */}
        <path d="M1078 0 C935 235, 920 695, 622 900 L1440 900 L1440 0 Z" fill="url(#ivorySurface)" />

        {/* Metallic gold sweeping trim separating the twilight villa & ivory panel */}
        <path
          d="M1078 0 C935 235, 920 695, 622 900"
          fill="none"
          stroke="url(#goldArcRibbon)"
          strokeWidth="12"
        />
        <path
          d="M1086 0 C943 238, 928 698, 632 900"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.65"
          strokeWidth="2"
        />
        {/* Subtle secondary champagne hairline inside the ivory area */}
        <path
          d="M1190 0 C1050 265, 1040 660, 825 900"
          fill="none"
          stroke="#C89B48"
          strokeOpacity="0.16"
          strokeWidth="1.5"
        />
      </svg>

      {/* Subtle architectural skyline line-art watermark in bottom-right ivory corner */}
      <svg
        viewBox="0 0 360 150"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 hidden h-36 w-80 opacity-[0.14] lg:block"
      >
        <path
          d="M10 150V105H34V150M42 150V78L55 68L68 78V150M78 150V96H104V150M116 150V56H142V150M152 150V88H176V150M192 150V40L202 14L212 40V150M224 150V72H252V150M262 150V92H292V150M302 150V62L318 50L334 62V150"
          stroke="#9F7832"
          strokeWidth="1.4"
        />
      </svg>

      {/* Foreground Grid Content */}
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1440px] flex-col justify-center px-5 py-8 sm:px-8 lg:grid lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-10 lg:px-14 xl:px-20">
        {/* Left Editorial Brand & Headline Area (Desktop) */}
        <div className="hidden h-full max-h-[760px] flex-col justify-between py-6 lg:flex">
          {/* Top-left Aurelia Brand Emblem */}
          <div className="flex w-fit flex-col items-center">
            <AureliaEmblem className="h-14 w-14 drop-shadow-[0_4px_14px_rgba(0,0,0,0.45)]" />
            <span className="mt-2 font-display text-3xl font-medium tracking-[0.26em] text-[#EAD6A4] drop-shadow-[0_2px_10px_rgba(0,0,0,0.55)]">
              AURELIA
            </span>
            <div className="mt-1.5 flex items-center gap-2.5">
              <span className="h-px w-7 bg-[#D6B268]/70" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.34em] text-white/85">
                Premium Real Estate
              </span>
              <span className="h-px w-7 bg-[#D6B268]/70" />
            </div>
          </div>

          {/* Bottom-left Headline & CMS Admin Label */}
          <div className="pb-4">
            <h2 className="font-display text-5xl font-medium leading-[1.12] tracking-tight text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.5)] xl:text-[3.35rem]">
              Luxury Properties.
              <br />
              A Better <span className="text-[#E6C174]">Tomorrow.</span>
            </h2>
            <div className="mt-6 flex items-center gap-4">
              <span className="h-px w-10 bg-gradient-to-r from-transparent to-[#DFBA6D]" />
              <span className="text-sm font-medium tracking-[0.12em] text-white/90 drop-shadow">
                CMS Admin Panel
              </span>
              <span className="h-px w-10 bg-gradient-to-l from-transparent to-[#DFBA6D]" />
            </div>
          </div>
        </div>

        {/* Right / Centered Luxury Login Card */}
        <div className="flex w-full items-center justify-center lg:justify-end">
          <div className="w-full max-w-[420px] rounded-2xl border border-[#D4AF64]/70 bg-[#FDFBF6]/95 p-7 shadow-[0_25px_70px_-15px_rgba(18,14,8,0.34)] ring-1 ring-[#EFE2C3]/60 backdrop-blur-md sm:p-9">
            {/* Circular Gold Emblem */}
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full border border-[#CFA657]/80 bg-gradient-to-b from-white to-[#FAF3E3] shadow-sm">
              <AureliaEmblem className="h-10 w-10" />
            </div>

            {/* AURELIA CMS Heading */}
            <h1 className="mt-4 text-center font-sans text-2xl font-bold tracking-[0.06em] text-[#1D1B18] sm:text-[1.65rem]">
              AURELIA <span className="font-extrabold text-[#B08334]">CMS</span>
            </h1>

            {/* Hairline-flanked Admin Login */}
            <div className="mt-1.5 flex items-center justify-center gap-3">
              <span className="h-px w-12 bg-gradient-to-r from-transparent to-[#D6BC88]" />
              <span className="text-sm font-medium tracking-wide text-[#3D3932]">
                Admin Login
              </span>
              <span className="h-px w-12 bg-gradient-to-l from-transparent to-[#D6BC88]" />
            </div>

            <p className="mt-2.5 text-center text-xs text-[#6B645A] sm:text-[13px]">
              Sign in to manage your real estate content
            </p>

            {/* Login Form — strictly Email, Password (with Show/Hide eye toggle), and Login button */}
            <form onSubmit={submit} autoComplete="off" className="mt-6 space-y-4">
              <div>
                <label htmlFor="cms-login-email" className="sr-only">
                  Email
                </label>
                <div className="relative">
                  <Mail
                    size={17}
                    strokeWidth={1.75}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#4D473F]"
                  />
                  <input
                    id="cms-login-email"
                    name="cms_login_email"
                    type="email"
                    autoComplete="off"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setErr("");
                    }}
                    required
                    className="h-12 w-full rounded-lg border border-[#DCD6CB] bg-white pl-10 pr-4 text-sm text-[#1E1C19] placeholder:text-[#8E877D] shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] transition-colors focus:border-[#C29342] focus:outline-none focus:ring-2 focus:ring-[#C29342]/20"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cms-login-password" className="sr-only">
                  Password
                </label>
                <div className="relative">
                  <Lock
                    size={17}
                    strokeWidth={1.75}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#4D473F]"
                  />
                  <input
                    id="cms-login-password"
                    name="cms_login_password"
                    type={show ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Enter your password"
                    value={pw}
                    onChange={(e) => {
                      setPw(e.target.value);
                      setErr("");
                    }}
                    required
                    className="h-12 w-full rounded-lg border border-[#DCD6CB] bg-white pl-10 pr-11 text-sm text-[#1E1C19] placeholder:text-[#8E877D] shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] transition-colors focus:border-[#C29342] focus:outline-none focus:ring-2 focus:ring-[#C29342]/20"
                  />
                  <button
                    type="button"
                    aria-label={show ? "Hide password" : "Show password"}
                    aria-pressed={show}
                    title={show ? "Hide password" : "Show password"}
                    onClick={() => setShow((prev) => !prev)}
                    className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-md text-[#5B544B] transition-colors hover:bg-[#F5EFE2] hover:text-[#9D7226]"
                  >
                    {show ? <Eye size={17} /> : <EyeOff size={17} />}
                  </button>
                </div>
              </div>

              {err && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
                >
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  <span>{err}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#BA8D40] via-[#D8B469] to-[#B6883B] px-5 text-sm font-semibold tracking-wide text-white shadow-[0_6px_18px_-4px_rgba(182,136,59,0.55)] transition-all duration-200 hover:brightness-[1.03] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    <span>Logging in…</span>
                  </>
                ) : (
                  <>
                    <LogIn size={17} />
                    <span>Login</span>
                  </>
                )}
              </button>
            </form>

            {/* Trust Footer (non-interactive label) */}
            <div className="mt-6 flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#7A7368]">
              <ShieldCheck size={14} className="text-[#C29342]" />
              <span>Secure &amp; Protected Access</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
