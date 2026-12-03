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
  Briefcase,
  Quote,
  Newspaper,
  HelpCircle,
  BarChart3,
  MapPin,
  Share2,
  Search,
  Settings,
  LogOut,
  X,
  Sparkles,
} from "lucide-react";
import Topbar from "../components/Topbar";
import { logout, session } from "../api/auth";
import { cn } from "../lib/utils";

const groups = [
  {
    title: "Overview",
    items: [{ to: "/", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    title: "Inventory",
    items: [
      { to: "/projects", label: "Projects", icon: Building2 },
      { to: "/properties", label: "Properties", icon: Home },
    ],
  },
  {
    title: "Sales CRM",
    items: [
      { to: "/enquiries", label: "Enquiries & Leads", icon: Inbox },
      { to: "/site-visits", label: "Site Visits", icon: CalendarCheck },
      { to: "/clients", label: "Clients", icon: Users },
      { to: "/team", label: "Team", icon: UserSquare2 },
    ],
  },
  {
    title: "Website Content",
    items: [
      { to: "/banners", label: "Hero Banners", icon: Images },
      { to: "/services", label: "What We Do", icon: Briefcase },
      { to: "/stats", label: "Stats Strip", icon: BarChart3 },
      { to: "/offices", label: "Offices & Contact", icon: MapPin },
      { to: "/social", label: "Social Links", icon: Share2 },
      { to: "/seo", label: "SEO Settings", icon: Search },
      { to: "/testimonials", label: "Testimonials", icon: Quote },
      { to: "/blog", label: "Blog & News", icon: Newspaper },
      { to: "/faqs", label: "FAQs", icon: HelpCircle },
    ],
  },
  {
    title: "System",
    items: [{ to: "/settings", label: "Settings", icon: Settings }],
  },
];

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  if (!session()) return <Navigate to="/login" replace />;

  const Side = (
    <div className="flex h-full flex-col bg-[#0F172A] text-slate-300 border-r border-slate-800">
      {/* Brand Header */}
      <div className="flex h-20 items-center justify-between border-b border-slate-800/80 px-6">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-tr from-amber-500 via-indigo-600 to-purple-600 shadow-md">
            <Sparkles size={20} className="text-white" />
          </div>
          <div>
            <div className="font-display text-2xl font-bold tracking-wide text-white">
              AURELIA
            </div>
            <div className="-mt-1 text-[11px] font-semibold uppercase tracking-wider text-amber-400/90">
              Real Estate CRM
            </div>
          </div>
        </div>
        <button
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="Close menu"
        >
          <X size={18} />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav className="scroll-thin flex-1 overflow-y-auto px-3.5 py-5 space-y-6">
        {groups.map((g) => (
          <div key={g.title}>
            <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400/70">
              {g.title}
            </p>
            <div className="space-y-0.5">
              {g.items.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === "/"}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-150",
                      isActive
                        ? "bg-gradient-to-r from-indigo-600/90 to-purple-600/90 text-white shadow-md shadow-indigo-600/20"
                        : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
                    )
                  }
                >
                  <Icon size={18} />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* User Quick Sign Out */}
      <div className="border-t border-slate-800/80 p-3">
        <button
          onClick={() => {
            logout();
            nav("/login");
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-400 hover:bg-slate-800/80 hover:text-red-400 transition-colors"
        >
          <LogOut size={18} />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8F9FD] text-slate-800 transition-colors duration-200 dark:bg-[#0B0F19] dark:text-slate-100">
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
