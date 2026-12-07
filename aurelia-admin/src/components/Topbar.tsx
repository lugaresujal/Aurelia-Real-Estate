import { useState, useEffect, useMemo, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Menu,
  Search,
  Globe,
  Moon,
  Sun,
  Bell,
  ChevronDown,
  Building2,
  Home,
  Users,
  Check,
  Sparkles,
  ArrowRight,
  Shield,
  LogOut,
  X,
  Inbox,
  CalendarCheck,
} from "lucide-react";
import { useMarket, Market } from "../lib/market";
import { useTheme } from "../lib/theme";
import { getToken, session, logout } from "../api/auth";
import { cmsList } from "../api/cms";
import { inMarket, list } from "../api/store";
import { isToday, timeAgo } from "../lib/utils";

// High-fidelity SVG Country Flags matching Aurelia website header
const IndiaFlag = () => (
  <svg
    width="20"
    height="15"
    viewBox="0 0 640 480"
    style={{ borderRadius: "2px", boxShadow: "0 0 1px rgba(0,0,0,0.3)", flexShrink: 0 }}
  >
    <path fill="#FF9933" d="M0 0h640v160H0z" />
    <path fill="#FFFFFF" d="M0 160h640v160H0z" />
    <path fill="#128807" d="M0 320h640v160H0z" />
    <circle cx="320" cy="240" r="54" fill="none" stroke="#000088" strokeWidth="8" />
    <circle cx="320" cy="240" r="14" fill="#000088" />
    {Array.from({ length: 24 }).map((_, i) => (
      <line
        key={i}
        x1="320"
        y1="240"
        x2={320 + 50 * Math.cos((i * Math.PI) / 12)}
        y2={240 + 50 * Math.sin((i * Math.PI) / 12)}
        stroke="#000088"
        strokeWidth="4"
      />
    ))}
  </svg>
);

const UaeFlag = () => (
  <svg
    width="20"
    height="15"
    viewBox="0 0 640 480"
    style={{ borderRadius: "2px", boxShadow: "0 0 1px rgba(0,0,0,0.3)", flexShrink: 0 }}
  >
    <path fill="#00732f" d="M0 0h640v160H0z" />
    <path fill="#ffffff" d="M0 160h640v160H0z" />
    <path fill="#000000" d="M0 320h640v160H0z" />
    <path fill="#ff0000" d="M0 0h160v480H0z" />
  </svg>
);

const LOCATION_OPTIONS: { market: Market; label: string; Flag: () => JSX.Element }[] = [
  { market: "Dubai", label: "Dubai", Flag: UaeFlag },
  { market: "Pune", label: "Pune", Flag: IndiaFlag },
];

interface SearchResult {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  to: string;
}

interface NotifItem {
  id: string;
  title: string;
  desc: string;
  time: string;
  to: string;
}

export default function Topbar({ onMenu }: { onMenu: () => void }) {
  const { market, setMarket } = useMarket();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const s = session();

  // Search state & modal
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  // Dropdown states
  const [locationOpen, setLocationOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [, setDataTick] = useState(0);

  useEffect(() => {
    const bump = () => setDataTick((t) => t + 1);
    window.addEventListener("aurelia-data", bump);
    if (getToken()) {
      Promise.all([
        cmsList("enquiries").catch(() => []),
        cmsList("properties").catch(() => []),
        cmsList("projects").catch(() => []),
        cmsList("clients").catch(() => []),
        cmsList("team").catch(() => []),
        cmsList("siteVisits").catch(() => []),
      ]).then(bump);
    }
    return () => window.removeEventListener("aurelia-data", bump);
  }, []);

  const locationRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // ---- Real data for search --------------------------------------------
  const searchResults = useMemo<SearchResult[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const out: SearchResult[] = [];
    const match = (...vals: any[]) => vals.some((v) => String(v ?? "").toLowerCase().includes(q));

    inMarket(list("enquiries"), market).forEach((r) => {
      if (match(r.name, r.email, r.phone, r.property, r.message))
        out.push({ id: `e${r.id}`, group: "Enquiries", title: String(r.name), subtitle: `${r.type || "Enquiry"} · ${r.status}`, to: "/enquiries" });
    });
    inMarket(list("properties"), market).forEach((r) => {
      if (match(r.title, r.area, r.description))
        out.push({ id: `p${r.id}`, group: "Properties", title: String(r.title), subtitle: `${r.area || ""}${r.price ? ` · ${r.currency === "AED" ? "AED" : "₹"}${Number(r.price).toLocaleString()}` : ""}`, to: "/properties" });
    });
    inMarket(list("projects"), market).forEach((r) => {
      if (match(r.name, r.developer, r.location))
        out.push({ id: `pr${r.id}`, group: "Projects", title: String(r.name), subtitle: `${r.developer || ""}${r.location ? ` · ${r.location}` : ""}`, to: "/projects" });
    });
    inMarket(list("clients"), market).forEach((r) => {
      if (match(r.name, r.email, r.phone))
        out.push({ id: `c${r.id}`, group: "Leads & Customers", title: String(r.name), subtitle: `${r.type || "Client"}${r.budget ? ` · ${r.budget}` : ""}`, to: "/clients" });
    });
    inMarket(list("team"), market).forEach((r) => {
      if (match(r.name, r.role, r.email))
        out.push({ id: `t${r.id}`, group: "Team", title: String(r.name), subtitle: r.role || "Team member", to: "/team" });
    });
    return out.slice(0, 10);
  }, [searchQuery, market]);

  // ---- Real notifications (new enquiries + today's visits) --------------
  const notifications = useMemo<NotifItem[]>(() => {
    const items: NotifItem[] = [];
    inMarket(list("enquiries"), market)
      .filter((e) => e.status === "New")
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, 4)
      .forEach((e) =>
        items.push({
          id: `n-enq-${e.id}`,
          title: "New enquiry",
          desc: `${e.name} · ${e.type || "Enquiry"}${e.property ? ` · ${e.property}` : ""}`,
          time: timeAgo(e.createdAt),
          to: "/enquiries",
        })
      );
    inMarket(list("siteVisits"), market)
      .filter((v) => v.status === "Scheduled" && isToday(v.date))
      .slice(0, 3)
      .forEach((v) =>
        items.push({
          id: `n-visit-${v.id}`,
          title: "Site visit today",
          desc: `${v.client} · ${v.property} at ${v.time}`,
          time: `${v.date === new Date().toISOString().slice(0, 10) ? "Today" : v.date} · ${v.time}`,
          to: "/site-visits",
        })
      );
    return items.slice(0, 6);
  }, [market]);

  const unreadCount = notifications.filter((n) => !readIds.includes(n.id)).length;
  const markAllRead = () => setReadIds(notifications.map((n) => n.id));

  // Keyboard shortcut Ctrl+K / Cmd+K listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 50);
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
        setLocationOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Click outside listener for dropdowns
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (locationRef.current && !locationRef.current.contains(target)) setLocationOpen(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
      if (searchBoxRef.current && !searchBoxRef.current.contains(target)) setSearchOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectResult = (path: string) => {
    setSearchOpen(false);
    setSearchQuery("");
    navigate(path);
  };

  const adminName = s?.name || "Admin";
  const firstName = adminName.split(" ")[0];
  const initials = adminName
    .split(" ")
    .map((w: string) => w.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const grouped = searchResults.reduce<Record<string, SearchResult[]>>((acc, r) => {
    (acc[r.group] ||= []).push(r);
    return acc;
  }, {});

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md transition-colors duration-200 dark:border-slate-800 dark:bg-[#0B0F19]/90">
      <div className="flex h-20 items-center justify-between gap-3 px-4 md:px-8">
        {/* Left: Mobile Menu Toggle + Search Bar */}
        <div className="flex flex-1 items-center gap-3 max-w-2xl">
          <button
            onClick={onMenu}
            aria-label="Open menu"
            className="rounded-xl p-2.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
          >
            <Menu size={22} />
          </button>

          {/* Search Box */}
          <div ref={searchBoxRef} className="relative w-full max-w-lg">
            <div className="relative flex items-center">
              <Search
                size={18}
                className="pointer-events-none absolute left-4 text-slate-400 dark:text-slate-500"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search leads, properties, projects, clients..."
                className="h-11 w-full rounded-2xl border border-slate-200 bg-slate-50/70 pl-11 pr-14 text-sm text-slate-800 placeholder-slate-400 shadow-sm transition-all focus:border-gold focus:bg-white focus:outline-none focus:ring-4 focus:ring-gold/15 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-gold dark:focus:bg-slate-900"
              />
              <div className="pointer-events-none absolute right-3 hidden items-center sm:flex">
                <kbd className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-400 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                  <span className="text-xs">⌘</span>K
                </kbd>
              </div>
            </div>

            {/* Quick Live Search Results Dropdown */}
            {searchOpen && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 top-full mt-2 w-full rounded-2xl border border-slate-200 bg-white p-3 shadow-xl ring-1 ring-black/5 dark:border-slate-800 dark:bg-slate-900 dark:ring-white/10 z-50">
                <div className="flex items-center justify-between pb-2 px-2 text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                  <span>Results for "{searchQuery}"</span>
                  <button onClick={() => setSearchOpen(false)} className="hover:text-slate-600 dark:hover:text-slate-200">
                    <X size={14} />
                  </button>
                </div>

                <div className="max-h-80 overflow-y-auto scroll-thin py-2 space-y-3">
                  {Object.entries(grouped).map(([group, items]) => (
                    <div key={group}>
                      <div className="mb-1 flex items-center gap-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-gold-dark dark:text-gold-light">
                        {group === "Enquiries" ? <Inbox size={12} /> : group === "Properties" ? <Home size={12} /> : group === "Projects" ? <Building2 size={12} /> : <Users size={12} />}
                        {group}
                      </div>
                      <div className="space-y-1">
                        {items.map((r) => (
                          <div
                            key={r.id}
                            onClick={() => handleSelectResult(r.to)}
                            className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm transition-colors hover:bg-gold/10 dark:hover:bg-gold/10"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-800 dark:text-slate-200">{r.title}</p>
                              <p className="truncate text-xs text-slate-400">{r.subtitle}</p>
                            </div>
                            <ArrowRight size={13} className="shrink-0 text-gold-dark dark:text-gold-light" />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}

                  {searchResults.length === 0 && (
                    <div className="py-6 text-center text-sm text-slate-400">
                      No matching records found in {market}.
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 px-2 pt-2 text-xs text-slate-400 dark:border-slate-800">
                  <span>Press Esc to close</span>
                  <Link
                    to="/enquiries"
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center gap-1 font-semibold text-gold-dark hover:underline dark:text-gold-light"
                  >
                    View enquiries <ArrowRight size={12} />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Section: Location Selector, Dark Mode, Notifications, Profile */}
        <div className="flex items-center gap-2.5 sm:gap-3.5">
          {/* Location Selector */}
          <div ref={locationRef} className="relative">
            <button
              onClick={() => setLocationOpen(!locationOpen)}
              className="flex h-11 items-center gap-2 rounded-2xl border border-slate-200/90 bg-white px-3.5 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:border-gold hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-gold"
              aria-label="Select location"
            >
              <Globe size={16} className="text-gold-dark dark:text-gold-light" />
              <span className="flex items-center gap-1.5">
                {market === "Pune" ? <IndiaFlag /> : <UaeFlag />}
                <span>{market}</span>
              </span>
              <ChevronDown
                size={14}
                className={`text-slate-400 transition-transform duration-200 ${locationOpen ? "rotate-180" : ""}`}
              />
            </button>

            {locationOpen && (
              <div className="absolute right-0 top-full mt-2 w-48 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl ring-1 ring-black/5 dark:border-slate-800 dark:bg-slate-900 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Select Market
                </div>
                {LOCATION_OPTIONS.map((opt) => {
                  const isSel = market === opt.market;
                  const Flag = opt.Flag;
                  return (
                    <button
                      key={opt.market}
                      type="button"
                      onClick={() => {
                        setMarket(opt.market);
                        setLocationOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                        isSel
                          ? "bg-gold/10 text-gold-dark dark:bg-gold/20 dark:text-gold-light"
                          : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Flag />
                        <span>{opt.label}</span>
                      </span>
                      {isSel && <Check size={16} className="font-bold text-gold-dark dark:text-gold-light" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Theme Toggle Button */}
          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200/90 bg-white text-slate-600 shadow-sm transition-all hover:border-gold hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-gold"
          >
            {theme === "dark" ? (
              <Sun size={18} className="text-amber-400" />
            ) : (
              <Moon size={18} className="text-slate-600" />
            )}
          </button>

          {/* Notifications Button & Dropdown */}
          <div ref={notifRef} className="relative">
            <button
              onClick={() => setNotifOpen(!notifOpen)}
              aria-label="View notifications"
              className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200/90 bg-white text-slate-600 shadow-sm transition-all hover:border-gold hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-gold"
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-coral px-1 text-[11px] font-bold text-white shadow-sm ring-2 ring-white dark:ring-slate-950">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl ring-1 ring-black/5 dark:border-slate-800 dark:bg-slate-900 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-800 dark:text-slate-100">Notifications</h3>
                    <span className="rounded-full bg-gold/10 px-2 py-0.5 text-xs font-bold text-gold-dark dark:bg-gold/20 dark:text-gold-light">
                      {unreadCount} new
                    </span>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllRead}
                      className="text-xs font-semibold text-gold-dark hover:underline dark:text-gold-light"
                    >
                      Mark all as read
                    </button>
                  )}
                </div>

                <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto scroll-thin dark:divide-slate-800/60">
                  {notifications.length === 0 && (
                    <p className="py-6 text-center text-sm text-slate-400">You're all caught up.</p>
                  )}
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => { setNotifOpen(false); navigate(n.to); }}
                      className={`cursor-pointer py-3 transition-colors ${
                        !readIds.includes(n.id) ? "bg-gold/5 px-2 rounded-xl" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-100">
                          {!readIds.includes(n.id) && <span className="h-1.5 w-1.5 rounded-full bg-gold" />}
                          <span>{n.title}</span>
                        </div>
                        <span className="whitespace-nowrap text-[11px] text-slate-400">{n.time}</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{n.desc}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-3 border-t border-slate-100 pt-2.5 text-center dark:border-slate-800">
                  <Link
                    to="/enquiries"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs font-bold text-gold-dark hover:underline dark:text-gold-light"
                  >
                    View all enquiries
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Admin Profile Section */}
          <div ref={profileRef} className="relative">
            <button
              onClick={() => setProfileOpen(!profileOpen)}
              className="flex h-11 items-center gap-2 rounded-2xl border border-slate-200/90 bg-white p-1.5 pr-3 text-sm font-semibold shadow-sm transition-all hover:border-gold hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-gold"
              aria-label="Admin profile"
            >
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-ink text-[11px] font-bold text-gold-light">
                {initials}
              </span>
              <span className="hidden text-sm font-semibold text-slate-700 dark:text-slate-200 sm:inline-block">
                {firstName}
              </span>
              <ChevronDown
                size={14}
                className={`text-slate-400 transition-transform duration-200 ${profileOpen ? "rotate-180" : ""}`}
              />
            </button>

            {profileOpen && (
              <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl ring-1 ring-black/5 dark:border-slate-800 dark:bg-slate-900 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="border-b border-slate-100 p-3 dark:border-slate-800">
                  <p className="font-bold text-slate-800 dark:text-slate-100">{adminName}</p>
                  <p className="text-xs text-slate-400">{s?.email}</p>
                  <div className="mt-2 inline-flex items-center gap-1 rounded-md bg-gold/10 px-2 py-0.5 text-[11px] font-semibold text-gold-dark dark:bg-gold/20 dark:text-gold-light">
                    <Shield size={10} /> {s?.role || "Super Admin"}
                  </div>
                </div>

                <div className="py-1">
                  <Link
                    to="/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <span>System Settings</span>
                  </Link>
                  <Link
                    to="/team"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <span>Team Management</span>
                  </Link>
                </div>

                <div className="border-t border-slate-100 pt-1 dark:border-slate-800">
                  <button
                    onClick={() => {
                      logout();
                      navigate("/login");
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                  >
                    <LogOut size={15} /> Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
