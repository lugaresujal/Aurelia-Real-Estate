import { FormEvent, useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";
import {
  Building2,
  CalendarCheck,
  Home,
  Inbox,
  Users,
  Plus,
  ArrowRight,
  TrendingUp,
  MapPin,
  Eye,
  MessageSquare,
  Phone,
  Sparkles,
  CheckCircle2,
  Check,
  X,
  Pencil,
  Trash2,
  Briefcase,
  Search,
  ExternalLink,
  Flame,
  Award,
} from "lucide-react";
import { useMarket } from "../lib/market";
import { session } from "../api/auth";
import { create, inMarket, list, remove, update } from "../api/store";
import { DASHBOARD_DATA, MockLead } from "../data/dashboardMock";

export default function Dashboard() {
  const { market } = useMarket();
  const navigate = useNavigate();
  const [tick, setTick] = useState(0);
  const refresh = () => setTick((t) => t + 1);

  // Real store data
  const realEnq = inMarket(list("enquiries"), market);
  const realVisits = inMarket(list("siteVisits"), market);
  const realProjects = inMarket(list("projects"), market);
  const realProps = inMarket(list("properties"), market);
  const realClients = inMarket(list("clients"), market);
  const realTasks = inMarket(list("tasks"), market);

  // Mock showcase data matching selected market
  const mock = DASHBOARD_DATA[market];

  // User session
  const s = session();
  const rawName = s?.name || "Rahul Patil";
  const firstName = rawName.split(" ")[0];

  // Greeting
  const hour = new Date().getHours();
  const greet =
    hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";

  // Task list states
  const [taskText, setTaskText] = useState("");
  const [taskDue, setTaskDue] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  const addTask = (e: FormEvent) => {
    e.preventDefault();
    if (!taskText.trim()) return;
    create("tasks", {
      city: market,
      title: taskText.trim(),
      done: false,
      due: taskDue,
    });
    setTaskText("");
    setTaskDue("");
    refresh();
  };

  const saveEdit = (id: string) => {
    if (editText.trim()) update("tasks", id, { title: editText.trim() });
    setEditId(null);
    refresh();
  };

  // Lead filter tab in recent leads
  const [leadFilter, setLeadFilter] = useState<"All" | "Hot" | "Qualified" | "New">("All");

  const displayedLeads = useMemo(() => {
    if (leadFilter === "All") return mock.recentLeads;
    return mock.recentLeads.filter((l) => l.status === leadFilter);
  }, [leadFilter, mock.recentLeads]);

  // Fallback image handler for hero villa
  const [heroImgSrc, setHeroImgSrc] = useState(mock.heroVillaImage);

  // Sync image when market changes
  useMemo(() => {
    setHeroImgSrc(mock.heroVillaImage);
  }, [mock.heroVillaImage]);

  return (
    <div className="rise space-y-8 pb-12">
      {/* =========================================================================
          1. TOP WELCOME BANNER (medium size)
          ========================================================================= */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-card transition-all duration-300 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[150px]">
          {/* Left Text & Action Buttons */}
          <div className="relative z-10 flex flex-col justify-center p-5 sm:p-6 lg:col-span-8 bg-gradient-to-r from-white via-white/95 to-transparent dark:from-slate-900 dark:via-slate-900/95">
            <div>
              <p className="text-xs sm:text-sm font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                {greet},
              </p>
              <h1 className="mt-0.5 flex items-center gap-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-indigo-600 dark:text-indigo-400 font-sans">
                <span>{firstName}!</span>
                <span className="inline-block text-xl sm:text-2xl animate-bounce">👋</span>
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                You have <strong className="font-bold text-slate-900 dark:text-white">4 new opportunities</strong> today —{" "}
                <span className="text-slate-700 dark:text-slate-300">1 fresh leads, 0 site visits and 3 hot prospects to call.</span>
              </p>
            </div>

            {/* Banner CTA Buttons */}
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <Link
                to="/properties"
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-md shadow-indigo-500/20 transition-all hover:from-indigo-700 hover:to-purple-700 hover:shadow-lg hover:shadow-indigo-500/30 active:scale-[0.98]"
              >
                <Building2 size={14} />
                <span>Find properties</span>
              </Link>

              <button
                onClick={() => setLeadFilter("Hot")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 shadow-sm transition-all hover:bg-slate-50 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Users size={14} className="text-indigo-500" />
                <span>Show hot leads</span>
              </button>

              <Link
                to="/site-visits"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 shadow-sm transition-all hover:bg-slate-50 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <CalendarCheck size={14} className="text-indigo-500" />
                <span>Today's meetings</span>
              </Link>
            </div>
          </div>

          {/* Right Villa Architecture Visual (fading into the card background) */}
          <div className="relative lg:col-span-4 hidden lg:block overflow-hidden">
            <img
              src={heroImgSrc}
              onError={() => setHeroImgSrc("/hero-fallback.jpg")}
              alt="Luxury Architecture"
              className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 hover:scale-105"
            />
            {/* Smooth gradient fade overlay from left to right */}
            <div className="absolute inset-0 bg-gradient-to-r from-white via-white/20 to-transparent dark:from-slate-900 dark:via-slate-900/20" />
            <div className="absolute bottom-2.5 right-3 rounded-lg bg-black/40 px-2.5 py-0.5 text-[10px] font-semibold text-white/90 backdrop-blur-md">
              Aurelia Signature Portfolio · {market}
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          2. CORE METRICS STRIP (Purple, Blue, Orange, Teal, Amber icon cards)
          ========================================================================= */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {/* Card 1: Total Properties (Purple) */}
        <Link
          to="/properties"
          className="group relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-purple-300 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 dark:hover:border-purple-800"
        >
          <div className="flex items-center justify-between">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-purple-100 text-purple-600 transition-transform group-hover:scale-110 dark:bg-purple-950/80 dark:text-purple-300">
              <Home size={22} />
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
              {mock.metrics.totalProperties.change}
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100">
              {realProps.length > 0 ? realProps.length : mock.metrics.totalProperties.value}
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Total Properties
            </div>
          </div>
        </Link>

        {/* Card 2: Total Projects (Blue) */}
        <Link
          to="/projects"
          className="group relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-blue-300 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-800"
        >
          <div className="flex items-center justify-between">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-100 text-blue-600 transition-transform group-hover:scale-110 dark:bg-blue-950/80 dark:text-blue-300">
              <Building2 size={22} />
            </span>
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
              {mock.metrics.totalProjects.change}
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100">
              {realProjects.length > 0 ? realProjects.length : mock.metrics.totalProjects.value}
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Total Projects
            </div>
          </div>
        </Link>

        {/* Card 3: Total Leads (Orange) */}
        <Link
          to="/enquiries"
          className="group relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-orange-300 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 dark:hover:border-orange-800"
        >
          <div className="flex items-center justify-between">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-orange-100 text-orange-600 transition-transform group-hover:scale-110 dark:bg-orange-950/80 dark:text-orange-300">
              <Inbox size={22} />
            </span>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
              {mock.metrics.totalLeads.change}
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100">
              {realEnq.length > 0 ? realEnq.length : mock.metrics.totalLeads.value}
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Total Leads
            </div>
          </div>
        </Link>

        {/* Card 4: Total Clients (Teal/Green) */}
        <Link
          to="/clients"
          className="group relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-teal-300 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-800"
        >
          <div className="flex items-center justify-between">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-teal-100 text-teal-600 transition-transform group-hover:scale-110 dark:bg-teal-950/80 dark:text-teal-300">
              <Users size={22} />
            </span>
            <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-600 dark:bg-teal-950/50 dark:text-teal-400">
              {mock.metrics.totalClients.change}
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100">
              {realClients.length > 0 ? realClients.length : mock.metrics.totalClients.value}
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Total Clients
            </div>
          </div>
        </Link>

        {/* Card 5: Inventory Value (Amber/Gold) */}
        <div className="group relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-amber-300 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 dark:hover:border-amber-800 col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-100 text-amber-600 transition-transform group-hover:scale-110 dark:bg-amber-950/80 dark:text-amber-300">
              <Briefcase size={22} />
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
              {mock.metrics.activeInventoryValue.change}
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100">
              {mock.metrics.activeInventoryValue.value}
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Active Listings Value
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          3. QUICK ACTIONS (full-width row)
          ========================================================================= */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800 text-base font-bold text-slate-800 dark:text-slate-100">
          <Sparkles size={16} className="text-amber-500" /> Quick Actions
        </div>
        <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Link
            to="/properties"
            className="flex flex-col items-center justify-center p-3 rounded-2xl bg-slate-50 text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-indigo-950 dark:hover:text-indigo-300 transition-colors text-center text-xs font-semibold"
          >
            <Plus size={16} className="mb-1" />
            <span>Add Property</span>
          </Link>
          <Link
            to="/projects"
            className="flex flex-col items-center justify-center p-3 rounded-2xl bg-slate-50 text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-indigo-950 dark:hover:text-indigo-300 transition-colors text-center text-xs font-semibold"
          >
            <Plus size={16} className="mb-1" />
            <span>Add Project</span>
          </Link>
          <Link
            to="/enquiries"
            className="flex flex-col items-center justify-center p-3 rounded-2xl bg-slate-50 text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-indigo-950 dark:hover:text-indigo-300 transition-colors text-center text-xs font-semibold"
          >
            <Inbox size={16} className="mb-1" />
            <span>View Leads</span>
          </Link>
          <Link
            to="/clients"
            className="flex flex-col items-center justify-center p-3 rounded-2xl bg-slate-50 text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-indigo-950 dark:hover:text-indigo-300 transition-colors text-center text-xs font-semibold"
          >
            <Users size={16} className="mb-1" />
            <span>Clients</span>
          </Link>
        </div>
      </div>

      {/* =========================================================================
          4. LEADS ANALYTICS & PIPELINE FUNNEL CHARTS
          ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart 1: Monthly Inquiries & Site Visits Trend */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 font-sans">
                Leads Growth & Deal Conversion
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Monthly volume of incoming inquiries, verified site visits, and completed bookings
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" /> Leads
              </span>
              <span className="flex items-center gap-1.5 text-blue-500">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-500" /> Site Visits
              </span>
              <span className="flex items-center gap-1.5 text-emerald-500">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Deals
              </span>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={mock.monthlyInquiries} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorLeads" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366F1" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#6366F1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorVisits" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148, 163, 184, 0.15)" />
                <XAxis dataKey="month" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#1E293B",
                    borderRadius: "16px",
                    border: "none",
                    boxShadow: "0 10px 25px -5px rgba(0,0,0,0.3)",
                    color: "#fff",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="leads"
                  stroke="#6366F1"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#colorLeads)"
                />
                <Area
                  type="monotone"
                  dataKey="visits"
                  stroke="#3B82F6"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorVisits)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Pipeline Funnel */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 font-sans">
                CRM Pipeline Funnel
              </h2>
              <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950 px-2 py-0.5 rounded-full">
                Active Funnel
              </span>
            </div>

            <div className="mt-5 space-y-3.5">
              {mock.pipelineFunnel.map((step) => (
                <div key={step.stage}>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="text-slate-700 dark:text-slate-200">{step.stage}</span>
                    <span className="text-slate-400">
                      {step.count} leads ({step.percentage}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${step.percentage}%`,
                        backgroundColor: step.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span>Overall Conversion Rate</span>
            <strong className="text-emerald-600 dark:text-emerald-400 font-bold text-sm">
              19.2% (High)
            </strong>
          </div>
        </div>
      </div>

      {/* =========================================================================
          5. RECENT LEADS (Interactive CRM Table with Statuses & Actions)
          ========================================================================= */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 font-sans">
                Recent High-Intent Leads
              </h2>
              <span className="rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 px-2.5 py-0.5 text-xs font-bold inline-flex items-center gap-1">
                <Flame size={12} /> {market} Opportunities
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Direct inquiries submitted from website, WhatsApp, campaigns, and referral network
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800 text-xs font-semibold">
            {(["All", "Hot", "Qualified", "New"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setLeadFilter(tab)}
                className={`rounded-xl px-3 py-1.5 transition-all ${leadFilter === tab
                    ? "bg-white text-indigo-600 shadow-sm dark:bg-slate-900 dark:text-indigo-400"
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Leads Table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800">
                <th className="pb-3 pl-2">Prospect</th>
                <th className="pb-3">Interested Property</th>
                <th className="pb-3">Budget</th>
                <th className="pb-3">Channel</th>
                <th className="pb-3">Status</th>
                <th className="pb-3">Time</th>
                <th className="pb-3 text-right pr-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
              {displayedLeads.map((lead) => (
                <tr
                  key={lead.id}
                  className="group hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  {/* Prospect Name & Contact */}
                  <td className="py-3.5 pl-2">
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 place-items-center rounded-2xl bg-indigo-50 text-xs font-bold text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400 shadow-sm">
                        {lead.avatar}
                      </span>
                      <div>
                        <div className="font-bold text-slate-800 dark:text-slate-100">
                          {lead.name}
                        </div>
                        <div className="text-xs text-slate-400">{lead.phone}</div>
                      </div>
                    </div>
                  </td>

                  {/* Property */}
                  <td className="py-3.5">
                    <div className="font-semibold text-slate-700 dark:text-slate-200">
                      {lead.property}
                    </div>
                    <div className="text-xs text-slate-400">{lead.interest}</div>
                  </td>

                  {/* Budget */}
                  <td className="py-3.5 font-bold text-slate-800 dark:text-slate-100">
                    {lead.budget}
                  </td>

                  {/* Source */}
                  <td className="py-3.5">
                    <span className="inline-flex items-center rounded-lg bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {lead.source}
                    </span>
                  </td>

                  {/* Status Badge */}
                  <td className="py-3.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${lead.status === "Hot"
                          ? "bg-red-50 text-red-600 dark:bg-red-950/80 dark:text-red-400"
                          : lead.status === "Qualified"
                            ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/80 dark:text-emerald-400"
                            : lead.status === "Warm"
                              ? "bg-amber-50 text-amber-600 dark:bg-amber-950/80 dark:text-amber-400"
                              : "bg-blue-50 text-blue-600 dark:bg-blue-950/80 dark:text-blue-400"
                        }`}
                    >
                      {lead.status === "Hot" && <Flame size={11} />}
                      {lead.status}
                    </span>
                  </td>

                  {/* Time */}
                  <td className="py-3.5 text-xs text-slate-400 whitespace-nowrap">
                    {lead.time}
                  </td>

                  {/* Action Buttons */}
                  <td className="py-3.5 pr-2 text-right">
                    <div className="flex items-center justify-end gap-1.5 opacity-90 group-hover:opacity-100">
                      <a
                        href={`tel:${lead.phone.replace(/\s+/g, "")}`}
                        className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-200 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors"
                        title="Call Prospect"
                      >
                        <Phone size={14} />
                      </a>
                      <a
                        href={`https://wa.me/${lead.phone.replace(/[^0-9]/g, "")}`}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-xl border border-slate-200 p-2 text-emerald-600 hover:bg-emerald-50 hover:border-emerald-200 dark:border-slate-700 dark:hover:bg-emerald-950/50 transition-colors"
                        title="WhatsApp"
                      >
                        <MessageSquare size={14} />
                      </a>
                      <Link
                        to="/enquiries"
                        className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-indigo-600 hover:text-white dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-indigo-600 transition-colors"
                      >
                        View
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>Showing {displayedLeads.length} high-intent leads in {market}</span>
          <Link
            to="/enquiries"
            className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
          >
            Open Full CRM Database <ArrowRight size={13} />
          </Link>
        </div>
      </div>

      {/* =========================================================================
          6. PROPERTY PERFORMANCE OVERVIEW
          ========================================================================= */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 font-sans">
              Property Performance & Market Demand
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Top tracked luxury residential & commercial listings in {market}
            </p>
          </div>
          <Link
            to="/properties"
            className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
          >
            Manage All Properties <ArrowRight size={13} />
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {mock.recentProperties.map((prop) => (
            <div
              key={prop.id}
              className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-800">
                <img
                  src={prop.image}
                  alt={prop.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <span className="absolute top-2.5 right-2.5 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-bold text-white backdrop-blur-md">
                  {prop.status}
                </span>
                <span className="absolute bottom-2.5 left-2.5 rounded-xl bg-white/95 px-2.5 py-1 text-xs font-extrabold text-slate-900 shadow-sm dark:bg-slate-900/95 dark:text-white">
                  {prop.price}
                </span>
              </div>

              <div className="p-4">
                <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm line-clamp-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  {prop.title}
                </h3>
                <p className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                  <MapPin size={12} className="text-slate-400" />
                  <span>{prop.location}</span>
                </p>

                <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1 text-slate-500">
                    <Eye size={13} /> {prop.views} views
                  </span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {prop.inquiries} inquiries
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* =========================================================================
          7. UPCOMING SITE VISITS & RECENT ACTIVITY AUDIT FEED
          ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Site Visits */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <CalendarCheck size={18} className="text-blue-500" />
                <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 font-sans">
                  Upcoming Site Visits & Meetings
                </h2>
              </div>
              <Link
                to="/site-visits"
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Calendar View
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              {mock.upcomingVisits.map((v) => (
                <div
                  key={v.id}
                  className="rounded-2xl border border-slate-100 p-4 hover:border-slate-200 hover:bg-slate-50/50 dark:border-slate-800/80 dark:hover:border-slate-700 dark:hover:bg-slate-800/40 transition-all"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-block rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
                        {v.date} · {v.time}
                      </span>
                      <h4 className="mt-1.5 font-bold text-slate-800 dark:text-slate-100 text-sm">
                        {v.clientName}
                      </h4>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {v.property}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${v.status === "Confirmed"
                          ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400"
                          : "bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400"
                        }`}
                    >
                      {v.status}
                    </span>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-xs text-slate-400">
                    <span>Advisor: <strong className="text-slate-700 dark:text-slate-300">{v.agent}</strong></span>
                    <span>{v.clientPhone}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 text-center border-t border-slate-100 dark:border-slate-800">
            <Link
              to="/site-visits"
              className="text-xs font-semibold text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              + Schedule a new client walkthrough
            </Link>
          </div>
        </div>

        {/* Recent Activity Audit Feed */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-amber-500" />
                <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 font-sans">
                  Recent Team Activities & Audit Log
                </h2>
              </div>
              <span className="text-xs font-semibold text-slate-400">Live feed</span>
            </div>

            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800/60">
              {mock.activities.map((act) => (
                <div key={act.id} className="py-3 flex items-start gap-3 text-sm">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-purple-50 text-xs font-bold text-purple-600 dark:bg-purple-950 dark:text-purple-300">
                    {act.agentAvatar}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                      <strong className="text-slate-900 dark:text-white font-bold">
                        {act.agent}
                      </strong>{" "}
                      {act.action}{" "}
                      <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                        {act.target}
                      </span>
                    </p>
                    <span className="text-[11px] text-slate-400 mt-0.5 block">{act.time}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick To-Dos Drawer Inside Card */}
          <div className="mt-4 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/50">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Personal Task Checklist ({realTasks.length})
              </span>
              <span className="text-xs text-slate-400">
                {realTasks.filter((t) => t.done).length} completed
              </span>
            </div>
            <form onSubmit={addTask} className="flex gap-2">
              <input
                type="text"
                placeholder="Add urgent action item..."
                value={taskText}
                onChange={(e) => setTaskText(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="grid h-8 w-8 place-items-center rounded-xl bg-indigo-600 text-white hover:bg-indigo-700"
              >
                <Plus size={16} />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}