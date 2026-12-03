import { useState, useEffect, useRef } from "react";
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
  CheckCircle2,
  Check,
  Clock,
  Sparkles,
  ArrowRight,
  Shield,
  LogOut,
  X,
  Inbox,
} from "lucide-react";
import { useMarket, Market } from "../lib/market";
import { useTheme } from "../lib/theme";
import { session, logout } from "../api/auth";
import { DASHBOARD_DATA } from "../data/dashboardMock";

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

interface NotificationItem {
  id: string;
  title: string;
  desc: string;
  time: string;
  unread: boolean;
  type: "lead" | "visit" | "deal" | "system";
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

  const locationRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // Sample notifications
  const [notifications, setNotifications] = useState<NotificationItem[]>([
    {
      id: "n1",
      title: "New High-Value Lead",
      desc: "Dr. Rajesh Deshmukh registered interest for Lodha Massimo 4.5 BHK.",
      time: "10m ago",
      unread: true,
      type: "lead",
    },
    {
      id: "n2",
      title: "Site Visit Confirmed",
      desc: "Pooja Kulkarni visit at Rohan Ekam today 06:00 PM.",
      time: "42m ago",
      unread: true,
      type: "visit",
    },
    {
      id: "n3",
      title: "Pricing Milestone Updated",
      desc: "Burj Binghatti Jacob & Co Phase 2 penthouses released.",
      time: "2h ago",
      unread: true,
      type: "deal",
    },
    {
      id: "n4",
      title: "NRI Power of Attorney",
      desc: "Sunil Shah virtual walkthrough link generated for London meeting.",
      time: "4h ago",
      unread: true,
      type: "system",
    },
  ]);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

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
      if (locationRef.current && !locationRef.current.contains(target)) {
        setLocationOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
      if (searchBoxRef.current && !searchBoxRef.current.contains(target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filtered search results across Leads, Properties, Projects
  const currentData = DASHBOARD_DATA[market];
  const q = searchQuery.trim().toLowerCase();

  const filteredLeads = q
    ? currentData.recentLeads.filter(
        (l) =>
          l.name.toLowerCase().includes(q) ||
          l.interest.toLowerCase().includes(q) ||
          l.property.toLowerCase().includes(q)
      )
    : [];

  const filteredProperties = q
    ? currentData.recentProperties.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.developer.toLowerCase().includes(q) ||
          p.location.toLowerCase().includes(q)
      )
    : [];

  const handleSelectResult = (path: string) => {
    setSearchOpen(false);
    setSearchQuery("");
    navigate(path);
  };

  const adminName = s?.name || "Rahul Patil";
  const firstName = adminName.split(" ")[0];
  const initials = adminName
    .split(" ")
    .map((w: string) => w.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase();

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
                className="h-11 w-full rounded-2xl border border-slate-200 bg-slate-50/70 pl-11 pr-14 text-sm text-slate-800 placeholder-slate-400 shadow-sm transition-all focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-indigo-500 dark:focus:bg-slate-900"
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
                  <button
                    onClick={() => setSearchOpen(false)}
                    className="hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X size={14} />
                  </button>
                </div>

                <div className="max-h-80 overflow-y-auto scroll-thin py-2 space-y-3">
                  {/* Matching Leads */}
                  {filteredLeads.length > 0 && (
                    <div>
                      <div className="text-[11px] font-bold text-indigo-500 px-2 mb-1 flex items-center gap-1.5">
                        <Users size={12} /> Matching Leads
                      </div>
                      <div className="space-y-1">
                        {filteredLeads.map((lead) => (
                          <div
                            key={lead.id}
                            onClick={() => handleSelectResult("/enquiries")}
                            className="flex items-center justify-between px-3 py-2 rounded-xl text-sm hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="grid h-7 w-7 place-items-center rounded-lg bg-indigo-50 text-xs font-bold text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                                {lead.avatar}
                              </span>
                              <div>
                                <p className="font-semibold text-slate-800 dark:text-slate-200">
                                  {lead.name}
                                </p>
                                <p className="text-xs text-slate-400">{lead.interest}</p>
                              </div>
                            </div>
                            <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                              {lead.budget}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Matching Properties */}
                  {filteredProperties.length > 0 && (
                    <div>
                      <div className="text-[11px] font-bold text-amber-500 px-2 mb-1 flex items-center gap-1.5">
                        <Home size={12} /> Matching Properties
                      </div>
                      <div className="space-y-1">
                        {filteredProperties.map((prop) => (
                          <div
                            key={prop.id}
                            onClick={() => handleSelectResult("/properties")}
                            className="flex items-center justify-between px-3 py-2 rounded-xl text-sm hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                          >
                            <div>
                              <p className="font-semibold text-slate-800 dark:text-slate-200">
                                {prop.title}
                              </p>
                              <p className="text-xs text-slate-400">
                                {prop.location} · {prop.developer}
                              </p>
                            </div>
                            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                              {prop.price}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {filteredLeads.length === 0 && filteredProperties.length === 0 && (
                    <div className="py-6 text-center text-sm text-slate-400">
                      No matching leads or properties found.
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400 px-2">
                  <span>Press Esc to close</span>
                  <Link
                    to="/enquiries"
                    onClick={() => setSearchOpen(false)}
                    className="text-indigo-600 hover:underline dark:text-indigo-400 font-semibold flex items-center gap-1"
                  >
                    View CRM <ArrowRight size={12} />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Section: Location Selector, Dark Mode, Notifications, Profile */}
        <div className="flex items-center gap-2.5 sm:gap-3.5">
          {/* Location Selector (Styled to match Aurelia website + CRM reference) */}
          <div ref={locationRef} className="relative">
            <button
              onClick={() => setLocationOpen(!locationOpen)}
              className="flex h-11 items-center gap-2 rounded-2xl border border-slate-200/90 bg-white px-3.5 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:border-indigo-400 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-700"
              aria-label="Select location"
            >
              <Globe size={16} className="text-indigo-500" />
              <span className="flex items-center gap-1.5">
                {market === "Pune" ? <IndiaFlag /> : <UaeFlag />}
                <span>{market}</span>
              </span>
              <ChevronDown
                size={14}
                className={`text-slate-400 transition-transform duration-200 ${
                  locationOpen ? "rotate-180" : ""
                }`}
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
                          ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/80 dark:text-indigo-300"
                          : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Flag />
                        <span>{opt.label}</span>
                      </span>
                      {isSel && (
                        <Check size={16} className="text-indigo-600 dark:text-indigo-400 font-bold" />
                      )}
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
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200/90 bg-white text-slate-600 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700"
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
              className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200/90 bg-white text-slate-600 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700"
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white shadow-sm ring-2 ring-white dark:ring-slate-950">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl ring-1 ring-black/5 dark:border-slate-800 dark:bg-slate-900 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-800 dark:text-slate-100">
                      Notifications
                    </h3>
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                      {unreadCount} new
                    </span>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllRead}
                      className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Mark all as read
                    </button>
                  )}
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800/60 max-h-80 overflow-y-auto scroll-thin">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`py-3 transition-colors ${
                        n.unread
                          ? "bg-indigo-50/30 dark:bg-indigo-950/20 px-2 rounded-xl"
                          : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-semibold text-sm text-slate-800 dark:text-slate-100">
                          {n.unread && (
                            <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
                          )}
                          <span>{n.title}</span>
                        </div>
                        <span className="text-[11px] text-slate-400 whitespace-nowrap">
                          {n.time}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {n.desc}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-center">
                  <Link
                    to="/enquiries"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    View all activities
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Admin Profile Section */}
          <div ref={profileRef} className="relative">
            <button
              onClick={() => setProfileOpen(!profileOpen)}
              className="flex h-11 items-center gap-2 rounded-2xl border border-slate-200/90 bg-white p-1.5 pr-3 text-sm font-semibold shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-700"
              aria-label="Admin profile"
            >
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-100 text-xs font-bold text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                {initials}
              </span>
              <span className="hidden text-sm font-semibold text-slate-700 dark:text-slate-200 sm:inline-block">
                {firstName}
              </span>
              <ChevronDown
                size={14}
                className={`text-slate-400 transition-transform duration-200 ${
                  profileOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {profileOpen && (
              <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl ring-1 ring-black/5 dark:border-slate-800 dark:bg-slate-900 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="border-b border-slate-100 p-3 dark:border-slate-800">
                  <p className="font-bold text-slate-800 dark:text-slate-100">
                    {adminName}
                  </p>
                  <p className="text-xs text-slate-400">Senior Real Estate Partner</p>
                  <div className="mt-2 inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                    <Shield size={10} /> Super Administrator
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
