import { useState } from "react";
import { NavLink, Navigate, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Images,
  Building2,
  Home,
  Inbox,
  CalendarCheck,
  Users,
  UserSquare2,
  Settings,
  LogOut,
  X,
  Image,
  FileText,
  UserCog,
  UserCheck,
  ScrollText,
  Map,
  Mail,
  Newspaper,
} from "lucide-react";
import Topbar from "../components/Topbar";
import { canManageUsers, logout, session } from "../api/auth";
import { cn } from "../lib/utils";
import aureliaLogo from "../assets/logo-new.png";

// ---- Sidebar colour presets ------------------------------------------------
// Change ACTIVE_THEME below to re-colour the whole sidebar in one go.

// Tokens for dark sidebars (light text)
const DARK_TOKENS = {
  base: "text-white/80",
  border: "border-white/10",
  edge: "border-white/5",
  closeBtn: "text-white/60 hover:bg-white/10 hover:text-white",
  brandLabel: "text-gold-light/90",
  groupTitle: "text-gold/80",
  groupLine: "from-gold/30",
  navIdle: "text-white/75 hover:translate-x-0.5 hover:bg-white/5 hover:text-white",
  navActive:
    "bg-gradient-to-r from-gold/25 via-gold/10 to-transparent text-gold-light shadow-lg shadow-black/20 ring-1 ring-gold/30",
  logoutIdle: "text-white/65 hover:bg-red-500/10 hover:text-red-300",
  iconIdle: "bg-white/5 text-white/70 group-hover:scale-105 group-hover:bg-gold/15 group-hover:text-gold-light",
  iconLogout: "bg-white/5 text-white/60 group-hover:bg-red-500/15 group-hover:text-red-300",
  footerBar: "border-white/5 bg-black/20",
  userCard: "border-white/5 bg-white/5 hover:border-gold/30 hover:bg-white/10",
  avatar: "from-gold/30 to-gold/10 text-gold-light ring-gold/40",
  userName: "text-white",
  userRole: "text-gold-light/70",
  line: "via-gold/30",
  // logo: dark sidebar par original (light) logo
  logoFilter: "",
};

const THEMES = {
  // Cream / light sidebar (#F2F0EB)
  cream: {
    ...DARK_TOKENS,
    bg: "bg-[#F2F0EB]",
    solidText: "text-white",
    dotRing: "ring-[#F2F0EB]",
    glow: "bg-gold/10",
    glow2: "bg-gold/5",
    base: "text-slate-700",
    border: "border-black/10",
    edge: "border-black/10",
    closeBtn: "text-slate-500 hover:bg-black/10 hover:text-slate-900",
    brandLabel: "text-gold-dark",
    groupTitle: "text-gold-dark",
    groupLine: "from-gold/40",
    navIdle: "text-slate-700 hover:translate-x-0.5 hover:bg-black/5 hover:text-slate-900",
    navActive:
      "bg-gradient-to-r from-gold/25 via-gold/10 to-transparent text-gold-dark shadow-md shadow-black/5 ring-1 ring-gold/40",
    logoutIdle: "text-slate-600 hover:bg-red-500/10 hover:text-red-600",
    iconIdle: "bg-black/5 text-slate-600 group-hover:scale-105 group-hover:bg-gold/15 group-hover:text-gold-dark",
    iconLogout: "bg-black/5 text-slate-500 group-hover:bg-red-500/15 group-hover:text-red-600",
    footerBar: "border-black/10 bg-black/[0.03]",
    userCard: "border-black/10 bg-white/60 hover:border-gold/40 hover:bg-white",
    avatar: "from-gold/30 to-gold/10 text-gold-dark ring-gold/40",
    userName: "text-slate-900",
    userRole: "text-gold-dark",
    line: "via-gold/40",
    // Logo ko dark karne ke liye (0.2 = aur dark, 0.5 = thoda halka)
    logoFilter: "brightness-[0.3] saturate-[1.4] contrast-[1.1]",
  },
  navy: {
    ...DARK_TOKENS,
    bg: "bg-gradient-to-b from-[#0B1220] via-[#101A33] to-[#070B16]",
    solidText: "text-[#0B1220]",
    dotRing: "ring-[#0B1220]",
    glow: "bg-indigo-500/15",
    glow2: "bg-sky-500/10",
  },
  plum: {
    ...DARK_TOKENS,
    bg: "bg-gradient-to-b from-[#1A1026] via-[#241238] to-[#100818]",
    solidText: "text-[#1A1026]",
    dotRing: "ring-[#1A1026]",
    glow: "bg-fuchsia-500/15",
    glow2: "bg-purple-500/10",
  },
  charcoal: {
    ...DARK_TOKENS,
    bg: "bg-gradient-to-b from-[#16181D] via-[#1D2027] to-[#0E1013]",
    solidText: "text-[#16181D]",
    dotRing: "ring-[#16181D]",
    glow: "bg-slate-400/10",
    glow2: "bg-gold/10",
  },
  forest: {
    ...DARK_TOKENS,
    bg: "bg-gradient-to-b from-[#0C1A14] via-[#10261C] to-[#07110C]",
    solidText: "text-[#0C1A14]",
    dotRing: "ring-[#0C1A14]",
    glow: "bg-emerald-500/15",
    glow2: "bg-teal-500/10",
  },
};
const ACTIVE_THEME: keyof typeof THEMES = "cream";
const T = THEMES[ACTIVE_THEME];

const groups = [
  {
    title: "Main",
    items: [{ to: "/", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    title: "Property Management",
    items: [
      { to: "/properties", label: "Properties", icon: Home },
      { to: "/projects", label: "Projects", icon: Building2 },
      { to: "/locations", label: "Locations & Markets", icon: Map },
    ],
  },
  {
    title: "Customer Management",
    items: [
      { to: "/customers", label: "Registered Customers", icon: UserCheck },
      { to: "/enquiries", label: "Enquiries", icon: Inbox },
      { to: "/clients", label: "Leads & Pipeline", icon: Users },
      { to: "/site-visits", label: "Site Visit Requests", icon: CalendarCheck },
      { to: "/subscribers", label: "Newsletter Subscribers", icon: Mail },
    ],
  },
  {
    title: "Website Management",
    items: [
      { to: "/media", label: "Media Library", icon: Image },
      { to: "/banners", label: "Homepage & Banners", icon: Images },
      { to: "/blog", label: "Blog & News", icon: Newspaper },
      { to: "/content", label: "Pages & Content", icon: FileText },
      { to: "/team", label: "Team & Partners", icon: UserSquare2 },
    ],
  },
  {
    title: "System",
    items: [
      { to: "/email-logs", label: "Email Logs", icon: ScrollText },
      ...(canManageUsers() ? [{ to: "/users", label: "Admin Users & Roles", icon: UserCog }] : []),
      { to: "/settings", label: "Settings", icon: Settings },
      { to: "/__logout", label: "Logout", icon: LogOut },
    ],
  },
];

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const s = session();
  if (!s) return <Navigate to="/login" replace />;

  const handleNav = (to: string, e: React.MouseEvent) => {
    if (to === "/__logout") {
      e.preventDefault();
      logout();
      nav("/login");
      return;
    }
    setOpen(false);
  };

  const Side = (
    <div className={cn("relative flex h-full flex-col overflow-hidden border-r", T.edge, T.base, T.bg)}>
      {/* decorative glows */}
      <span className={cn("pointer-events-none absolute -left-20 -top-20 h-56 w-56 rounded-full blur-3xl", T.glow)} />
      <span className={cn("pointer-events-none absolute -bottom-24 -right-20 h-56 w-56 rounded-full blur-3xl", T.glow2)} />
      <span className={cn("pointer-events-none absolute inset-y-0 right-0 w-px bg-gradient-to-b from-transparent to-transparent", T.line)} />

      {/* Brand Header */}
      <div className={cn("relative flex h-20 items-center justify-between border-b px-5", T.border)}>
        <NavLink to="/" onClick={() => setOpen(false)} className="flex items-center gap-3 min-w-0">
          {/* Sirf logo - koi card / border / background nahi */}
          <img
            src={aureliaLogo}
            alt="Aurelia Real Estate"
            className={cn("h-10 w-auto max-w-[150px] object-contain", T.logoFilter)}
          />
          <div className="hidden xl:block">
            <div className={cn("text-[10px] font-bold uppercase tracking-[0.2em]", T.brandLabel)}>
              Admin
            </div>
          </div>
        </NavLink>
        <button
          className={cn("rounded-lg p-1.5 transition-colors lg:hidden", T.closeBtn)}
          onClick={() => setOpen(false)}
          aria-label="Close menu"
        >
          <X size={18} />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav className="scroll-thin relative flex-1 space-y-6 overflow-y-auto px-3.5 py-5">
        {groups.map((g) => (
          <div key={g.title}>
            <div className="mb-2 flex items-center gap-2 px-3">
              <p className={cn("text-[11px] font-bold uppercase tracking-wider", T.groupTitle)}>{g.title}</p>
              <span className={cn("h-px flex-1 bg-gradient-to-r to-transparent", T.groupLine)} />
            </div>
            <div className="space-y-1">
              {g.items.map(({ to, label, icon: Icon }) => {
                const isLogout = to === "/__logout";
                return (
                  <NavLink
                    key={to}
                    to={isLogout ? "/" : to}
                    end={to === "/"}
                    onClick={(e) => handleNav(to, e)}
                    className={({ isActive }) =>
                      cn(
                        "group relative flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-semibold transition-all duration-200",
                        isLogout ? T.logoutIdle : isActive ? T.navActive : T.navIdle
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {!isLogout && isActive && (
                          <span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-gold-light to-gold shadow-[0_0_10px_rgba(184,144,58,0.8)]" />
                        )}
                        <span
                          className={cn(
                            "grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-all duration-200",
                            isLogout
                              ? T.iconLogout
                              : isActive
                                ? cn("bg-gradient-to-br from-gold to-gold-dark shadow-md shadow-gold/30", T.solidText)
                                : T.iconIdle
                          )}
                        >
                          <Icon size={17} />
                        </span>
                        <span className="truncate">{label}</span>
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Signed-in user */}
      <div className={cn("relative border-t p-4 backdrop-blur-sm", T.footerBar)}>
        <div className={cn("flex items-center gap-3 rounded-2xl border p-2.5 transition-colors", T.userCard)}>
          <span
            className={cn(
              "relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-xs font-bold ring-1",
              T.avatar
            )}
          >
            {(s.name || "A").split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
            <span className={cn("absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-400 ring-2", T.dotRing)} />
          </span>
          <div className="min-w-0">
            <p className={cn("truncate text-sm font-semibold", T.userName)}>{s.name}</p>
            <p className={cn("truncate text-[11px] font-medium", T.userRole)}>{s.role}</p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-sand text-slate-800 transition-colors duration-200 dark:bg-[#0B0F19] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <div className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">{Side}</div>

      {/* Mobile Drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-64">{Side}</div>
        </div>
      )}

      {/* Main Content Pane */}
      <div className="min-w-0 flex-1 lg:ml-64">
        <Topbar onMenu={() => setOpen(true)} />
        <main className="mx-auto max-w-7xl p-4 sm:p-6 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}