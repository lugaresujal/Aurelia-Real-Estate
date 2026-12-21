import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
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
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import {
  Building2,
  CalendarCheck,
  Home,
  Inbox,
  Users,
  Plus,
  ArrowRight,
  Mail,
  Sparkles,
  MapPin,
  TrendingUp,
  Newspaper,
  UserCheck,
} from "lucide-react";
import { useMarket, Market } from "../lib/market";
import { getToken, session } from "../api/auth";
import { cmsCreate, cmsList, cmsListActivities, cmsUpdate } from "../api/cms";
import { fetchCustomers } from "../api/customers";
import { fetchVisitRequests, VisitRequest } from "../api/visitRequests";
import { inMarket, list, listActivities, Row } from "../api/store";
import { fmtDate, fmtDateTime, isToday, timeAgo } from "../lib/utils";
import { Badge, Card, Empty } from "../components/ui";
import dubaiheroimage from "../assets/dubai-hero.png";
import puneheroimage from "../assets/pune-hero.png";


const STATUS = ["New", "Contacted", "Qualified", "Closed"] as const;
const STATUS_TONES: Record<string, string> = { New: "blue", Contacted: "gold", Qualified: "teal", Closed: "gray" };
const CHART_COLORS = ["#6366F1", "#B8903A", "#2A8FA3", "#2F8F6B", "#D9604C", "#8A6A22"];

// ---- Shared style tokens (light + dark safe) -----------------------------
const CARD =
  "relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card transition-all duration-300 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900";
const TITLE = "text-xl font-bold text-slate-800 dark:text-slate-100";
const TITLE_SM = "text-lg font-bold text-slate-800 dark:text-slate-100";
const SUB = "text-xs text-slate-500 dark:text-slate-400";
const HEAD_ROW = "flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800";
const LINK_GOLD = "text-xs font-bold text-gold-dark hover:underline dark:text-gold-light";

const AccentBar = () => <span className="mr-2.5 inline-block h-5 w-1 rounded-full bg-gradient-to-b from-gold to-gold-dark align-middle" />;

const countBy = (rows: Row[], m: Market) => rows.filter((r) => (r.city ?? r.market) === m).length;

export default function Dashboard() {
  const { market } = useMarket();
  const [, setTick] = useState(0);
  const [visitRows, setVisitRows] = useState<VisitRequest[]>([]);
  const [totalCustomers, setTotalCustomers] = useState(0);
  const refresh = () => setTick((t) => t + 1);

  // Fetch live MongoDB collections & activities on mount, and react to CMS updates
  useEffect(() => {
    window.addEventListener("aurelia-data", refresh);
    if (getToken()) {
      Promise.all([
        cmsList("properties").catch(() => []),
        cmsList("projects").catch(() => []),
        cmsList("enquiries").catch(() => []),
        cmsList("subscribers").catch(() => []),
        cmsList("blog").catch(() => []),
        cmsList("clients").catch(() => []),
        cmsList("tasks").catch(() => []),
        cmsListActivities().catch(() => []),
        fetchVisitRequests({ limit: 100 })
          .then((res) => setVisitRows(res.rows || []))
          .catch(() => { }),
        fetchCustomers({ limit: 1 })
          .then((res) => setTotalCustomers(res.stats?.total ?? res.total ?? 0))
          .catch(() => { }),
      ]).then(() => refresh());
    }
    return () => window.removeEventListener("aurelia-data", refresh);
  }, []);

  // ---- Real MongoDB-backed data ----------------------------------------
  const allProps = list("properties");
  const allProjects = list("projects");
  const allEnq = list("enquiries");
  const allSubs = list("subscribers");
  const allBlogs = list("blog");
  const allClients = list("clients");
  const tasks = inMarket(list("tasks"), market);
  const activities = listActivities();

  const props = inMarket(allProps, market);
  const projects = inMarket(allProjects, market);
  const enq = useMemo(
    () => inMarket(allEnq, market).slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
    [allEnq, market]
  );
  const subs = inMarket(allSubs, market);
  const marketVisits = useMemo(
    () => visitRows.filter((v) => !v.market || v.market === market),
    [visitRows, market]
  );
  const publishedBlogs = useMemo(
    () =>
      inMarket(allBlogs, market).filter(
        (b) => b.status !== "Draft" && b.active !== false
      ),
    [allBlogs, market]
  );
  const newEnq = enq.filter((e) => e.status === "New");
  const visitsToday = marketVisits.filter(
    (v) => v.visitStatus !== "Cancelled" && isToday(v.visitDate)
  ).length;

  const marketStats = (m: Market) => ({
    properties: countBy(allProps, m),
    projects: countBy(allProjects, m),
    enquiries: countBy(allEnq, m),
    newEnquiries: allEnq.filter((r) => (r.city ?? r.market) === m && r.status === "New").length,
    subscribers: countBy(allSubs, m),
    visits: visitRows.filter((v) => v.market === m).length,
    clients: countBy(allClients, m),
  });
  const pune = marketStats("Pune");
  const dubai = marketStats("Dubai");

  // ---- Chart data (computed, never hardcoded) ---------------------------
  const statusData = STATUS.map((s) => ({ name: s, count: enq.filter((e) => e.status === s).length }));

  const monthData = useMemo(() => {
    const out: { month: string; count: number }[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const count = enq.filter((e) => {
        const c = new Date(e.createdAt);
        return !Number.isNaN(c.getTime()) && c.getFullYear() === d.getFullYear() && c.getMonth() === d.getMonth();
      }).length;
      out.push({ month: d.toLocaleDateString("en-GB", { month: "short" }), count });
    }
    return out;
  }, [enq]);

  const sourceData = useMemo(() => {
    const map = new Map<string, number>();
    enq.forEach((e) => {
      const s = String(e.source || "Other");
      map.set(s, (map.get(s) || 0) + 1);
    });
    return [...map.entries()].map(([name, count]) => ({ name, count }));
  }, [enq]);

  const upcomingVisits = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    return marketVisits
      .filter((v) => v.visitStatus !== "Cancelled" && (!v.visitDate || v.visitDate >= todayStr))
      .slice()
      .sort((a, b) => String(a.visitDate || "").localeCompare(String(b.visitDate || "")))
      .slice(0, 4);
  }, [marketVisits]);

  // ---- Session & greeting ----------------------------------------------
  const s = session();
  const firstName = (s?.name || "Admin").split(" ")[0];
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";

  // Hero image changes with the selected market tab
  const heroImage = market === "Dubai" ? dubaiheroimage : puneheroimage;

  // ---- Personal task list (persisted in MongoDB) ----------------------
  const [taskText, setTaskText] = useState("");
  const addTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!taskText.trim()) return;
    await cmsCreate("tasks", { city: market, title: taskText.trim(), done: false, due: "" }).catch(() => { });
    setTaskText("");
    refresh();
  };
  const toggleTask = async (t: Row) => {
    await cmsUpdate("tasks", t.id, { done: !t.done }).catch(() => { });
    refresh();
  };

  const metric = (
    to: string,
    label: string,
    value: number | string,
    icon: ReactNode,
    tone: string
  ) => (
    <Link
      to={to}
      className="group relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-gold/50 hover:shadow-xl dark:border-slate-800 dark:bg-slate-900 dark:hover:border-gold/40"
    >
      {/* top accent stripe */}
      <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-gold via-gold-light to-gold-dark opacity-70 transition-opacity group-hover:opacity-100" />
      {/* soft glow */}
      <span className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gold/10 blur-2xl transition-all duration-500 group-hover:scale-150 group-hover:bg-gold/20" />
      <div className="relative flex items-center justify-between">
        <span className={`grid h-12 w-12 place-items-center rounded-2xl shadow-md transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3 ${tone}`}>
          {icon}
        </span>
        <span className="grid h-7 w-7 place-items-center rounded-full bg-slate-100 text-slate-500 transition-all group-hover:bg-gold group-hover:text-white dark:bg-slate-800 dark:text-slate-300">
          <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
      <div className="relative mt-4">
        <div className="text-3xl font-extrabold tracking-tight text-slate-800 dark:text-slate-50">{value}</div>
        <div className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{label}</div>
      </div>
    </Link>
  );

  const chartTooltip = {
    contentStyle: {
      backgroundColor: "#10262A",
      borderRadius: "14px",
      border: "1px solid rgba(184,144,58,0.35)",
      boxShadow: "0 10px 25px -5px rgba(0,0,0,0.35)",
      color: "#EAD9A8",
      fontSize: "12px",
    },
    labelStyle: { color: "#FFFFFF", fontWeight: 700 },
    itemStyle: { color: "#EAD9A8" },
  };

  return (
    <div className="rise space-y-8 pb-12">
      {/* 1. Welcome banner */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-card transition-all duration-300 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900">
        {/* decorative glows */}
        <span className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-gold/15 blur-3xl dark:bg-gold/10" />
        <span className="pointer-events-none absolute -bottom-20 left-1/3 h-52 w-52 rounded-full bg-lagoon/10 blur-3xl" />
        <span className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-gold via-gold-light to-lagoon" />
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[150px]">
          <div className="relative z-10 flex flex-col justify-center p-5 sm:p-6 lg:col-span-8 bg-gradient-to-r from-white via-white/95 to-transparent dark:from-slate-900 dark:via-slate-900/95">
            <p className="text-xs sm:text-sm font-semibold tracking-wide text-slate-600 dark:text-slate-300">{greet},</p>
            <h1 className="mt-0.5 flex items-center gap-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink dark:text-gold-light font-sans">
              <span>{market}!</span>
              <span className="inline-block text-xl sm:text-2xl animate-bounce">👋</span>
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              You have <strong className="font-bold text-slate-900 dark:text-white">{newEnq.length} new {newEnq.length === 1 ? "enquiry" : "enquiries"}</strong> and{" "}
              <strong className="font-bold text-slate-900 dark:text-white">{visitsToday} site {visitsToday === 1 ? "visit" : "visits"}</strong> scheduled today in {market}.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <Link to="/enquiries" className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-ink to-ink-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-md transition-all hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.98] dark:from-gold dark:to-gold-light dark:text-ink">
                <Inbox size={14} /> Review enquiries
              </Link>
              <Link to="/site-visits" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 shadow-sm transition-all hover:-translate-y-0.5 hover:border-gold hover:text-gold-dark dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100 dark:hover:text-gold-light">
                <CalendarCheck size={14} className="text-gold" /> Today's visits
              </Link>
              <Link to="/properties" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 shadow-sm transition-all hover:-translate-y-0.5 hover:border-gold hover:text-gold-dark dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100 dark:hover:text-gold-light">
                <Home size={14} className="text-gold" /> Properties
              </Link>
            </div>
          </div>
          <div className="relative lg:col-span-4 hidden lg:block overflow-hidden">
            <img key={market} src={heroImage} alt={`Aurelia portfolio ${market}`} className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 hover:scale-105" />
            <div className="absolute inset-0 bg-gradient-to-r from-white via-white/20 to-transparent dark:from-slate-900 dark:via-slate-900/20" />
            <div className="absolute bottom-2.5 right-3 rounded-lg bg-black/60 px-2.5 py-0.5 text-[10px] font-semibold text-gold-light backdrop-blur-md">
              Aurelia Signature Portfolio · {market}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Core metrics */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {metric("/properties", "Total Properties", props.length, <Home size={22} />, "bg-gradient-to-br from-ink to-ink-2 text-gold-light")}
        {metric("/projects", "Total Projects", projects.length, <Building2 size={22} />, "bg-gradient-to-br from-gold to-gold-dark text-white")}
        {metric("/customers", "Total Customers", totalCustomers, <UserCheck size={22} />, "bg-gradient-to-br from-leaf to-leaf/70 text-white")}
        {metric("/enquiries", "Total Enquiries", enq.length, <Inbox size={22} />, "bg-gradient-to-br from-lagoon to-lagoon/70 text-white")}
        {metric("/site-visits", "Site Visit Requests", marketVisits.length, <CalendarCheck size={22} />, "bg-gradient-to-br from-coral to-coral/70 text-white")}
        {metric("/blog", "Published Blogs", publishedBlogs.length, <Newspaper size={22} />, "bg-gradient-to-br from-ink-2 to-ink text-gold-light")}
      </div>

      {/* 3. India / Dubai market statistics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {([["Pune", "India", pune], ["Dubai", "Dubai", dubai]] as const).map(([m, country, st]) => (
          <div
            key={m}
            className={`relative overflow-hidden rounded-3xl border bg-white p-6 shadow-card transition-all duration-300 hover:shadow-lg dark:bg-slate-900 ${market === m ? "border-gold/60 ring-2 ring-gold/25 dark:border-gold/50" : "border-slate-200/80 dark:border-slate-800"
              }`}
          >
            <span className={`pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full blur-3xl ${m === "Pune" ? "bg-gold/15" : "bg-lagoon/15"}`} />
            <div className={HEAD_ROW + " relative"}>
              <div className="flex items-center gap-2.5">
                <span className={`grid h-10 w-10 place-items-center rounded-xl shadow-md ${m === "Pune" ? "bg-gradient-to-br from-gold to-gold-dark text-white" : "bg-gradient-to-br from-lagoon to-lagoon/70 text-white"}`}>
                  <MapPin size={18} />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">{country === "India" ? "India / Pune" : "Dubai"}</h2>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{st.clients} clients · {st.visits} site visits</p>
                </div>
              </div>
              {market === m && <Badge tone="gold">Active market</Badge>}
            </div>
            <div className="relative mt-4 grid grid-cols-3 gap-3">
              {[
                ["Properties", st.properties, "/properties"],
                ["Projects", st.projects, "/projects"],
                ["Enquiries", st.enquiries, "/enquiries"],
                ["New", st.newEnquiries, "/enquiries"],
                ["Subscribers", st.subscribers, "/subscribers"],
                ["Leads", st.clients, "/clients"],
              ].map(([label, value, to]) => (
                <Link key={label as string} to={to as string} className="group rounded-2xl border border-transparent bg-slate-50 p-3 text-center transition-all duration-300 hover:-translate-y-0.5 hover:border-gold/40 hover:bg-gold/10 dark:bg-slate-800/70 dark:hover:bg-gold/10">
                  <div className="text-xl font-extrabold text-slate-800 transition-colors group-hover:text-gold-dark dark:text-slate-50 dark:group-hover:text-gold-light">{value as number}</div>
                  <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label as string}</div>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* 4. Enquiry charts */}
      {enq.length === 0 ? (
        <Card className="p-6">
          <Empty
            title="No enquiries yet"
            text={`Enquiries submitted from the website or added manually will appear here with charts once ${market} has data.`}
            action={<Link to="/enquiries" className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-ink to-ink-2 px-4 py-2 text-sm font-semibold text-white hover:shadow-lg dark:from-gold dark:to-gold-light dark:text-ink"><Plus size={15} /> Add enquiry</Link>}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className={CARD + " lg:col-span-2"}>
            <span className="pointer-events-none absolute -left-10 -top-10 h-36 w-36 rounded-full bg-gold/10 blur-3xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h2 className={TITLE}><AccentBar />Monthly Enquiry Trend</h2>
                <p className={SUB + " mt-0.5"}>Enquiries received over the last 6 months in {market}</p>
              </div>
              <span className="rounded-full bg-gold/15 px-3 py-1 text-xs font-bold text-gold-dark dark:bg-gold/20 dark:text-gold-light">{enq.length} total</span>
            </div>
            <div className="relative h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorEnq" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#B8903A" stopOpacity={0.5} />
                      <stop offset="95%" stopColor="#B8903A" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148, 163, 184, 0.25)" />
                  <XAxis dataKey="month" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip {...chartTooltip} />
                  <Area type="monotone" dataKey="count" name="Enquiries" stroke="#B8903A" strokeWidth={3} fillOpacity={1} fill="url(#colorEnq)" dot={{ r: 3, fill: "#B8903A", strokeWidth: 0 }} activeDot={{ r: 5 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className={CARD}>
            <span className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-lagoon/10 blur-3xl" />
            <h2 className={TITLE + " relative"}><AccentBar />Pipeline Status</h2>
            <p className={SUB + " relative mt-0.5 mb-4"}>Current stage of every {market} enquiry</p>
            <div className="relative h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusData} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148, 163, 184, 0.25)" />
                  <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip {...chartTooltip} cursor={{ fill: "rgba(184, 144, 58, 0.1)" }} />
                  <Bar dataKey="count" name="Enquiries" radius={[8, 8, 0, 0]}>
                    {statusData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            {sourceData.length > 1 && (
              <div className="relative mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">By source</p>
                <div className="flex flex-wrap gap-1.5">
                  {sourceData.map((s0, i) => (
                    <span key={s0.name} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                      {s0.name} · {s0.count}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. Recent enquiries + Recent activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={CARD}>
          <div className={HEAD_ROW}>
            <h2 className={TITLE}><AccentBar />Recent Enquiries</h2>
            <Link to="/enquiries" className={LINK_GOLD + " flex items-center gap-1"}>View all <ArrowRight size={13} /></Link>
          </div>
          {enq.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">No enquiries in {market} yet.</p>
          ) : (
            <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800/60">
              {enq.slice(0, 6).map((e) => (
                <div key={e.id} className="-mx-2 flex items-center justify-between gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-gold/20 to-gold/5 text-xs font-extrabold text-gold-dark dark:text-gold-light">
                      {String(e.name || "?").trim().charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{e.name}</p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {e.type || "Enquiry"}{e.property ? ` · ${e.property}` : ""} · {e.email || e.phone || "no contact"}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge tone={STATUS_TONES[e.status] ?? "gray"}>{e.status}</Badge>
                    <span className="hidden sm:inline text-[11px] text-slate-500 dark:text-slate-400">{timeAgo(e.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={CARD}>
          <div className={HEAD_ROW}>
            <h2 className={TITLE}><AccentBar />Recent Activities</h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">Audit feed</span>
          </div>
          {activities.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">Activities appear here as records are created or changed.</p>
          ) : (
            <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800/60">
              {activities.slice(0, 7).map((a) => (
                <div key={a.id} className="-mx-2 flex items-start gap-3 rounded-xl px-2 py-2.5 text-sm transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-gold/25 to-gold/5 text-[11px] font-bold text-gold-dark dark:text-gold-light">
                    {String(a.actor || "A").split(" ").map((w: string) => w[0]).slice(0, 2).join("").toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs leading-snug text-slate-600 dark:text-slate-300">
                      <strong className="font-bold text-slate-900 dark:text-white">{a.actor}</strong> {a.action}{" "}
                      <span className="font-semibold text-gold-dark dark:text-gold-light">{a.target}</span>
                    </p>
                    <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">{timeAgo(a.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 6. Upcoming visits + Quick actions + Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={CARD}>
          <div className={HEAD_ROW}>
            <h2 className={TITLE_SM}><AccentBar />Upcoming Site Visits</h2>
            <Link to="/site-visits" className={LINK_GOLD}>Calendar</Link>
          </div>
          {upcomingVisits.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">No upcoming visits scheduled.</p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {upcomingVisits.map((v) => (
                <Link
                  key={v.id}
                  to={`/site-visits?open=${encodeURIComponent(v.id)}`}
                  className="block rounded-2xl border border-slate-100 bg-slate-50/50 p-3.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-gold/40 hover:shadow-md dark:border-slate-800/80 dark:bg-slate-800/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-block rounded-md bg-ink/10 px-2 py-0.5 text-[11px] font-bold text-ink dark:bg-gold/20 dark:text-gold-light">
                        {v.visitDate ? fmtDate(v.visitDate) : "Date TBA"}{v.visitTime ? ` · ${v.visitTime}` : ""}
                      </span>
                      <h4 className="mt-1.5 truncate text-sm font-bold text-slate-800 dark:text-slate-100">{v.name || v.email}</h4>
                      <p className="truncate text-xs text-slate-600 dark:text-slate-400">{v.propertyName || v.propertyOrProject}</p>
                    </div>
                    <Badge tone={v.visitStatus === "Accepted" ? "green" : "gold"}>{v.visitStatus}</Badge>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-slate-800/60 dark:text-slate-400">
                    <span>{v.visitMode || "In-person"}</span>
                    <span>{v.phone || v.email}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className={CARD}>
          <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className={TITLE_SM}><AccentBar />Quick Actions</h2>
          </div>
          <div className="mt-3.5 grid grid-cols-2 gap-3">
            {[
              { to: "/properties", label: "Add Property", Icon: Plus },
              { to: "/projects", label: "Add Project", Icon: Building2 },
              { to: "/customers", label: "Customers", Icon: UserCheck },
              { to: "/enquiries", label: "Enquiries", Icon: Inbox },
              { to: "/blog", label: "Blog & News", Icon: Newspaper },
              { to: "/media", label: "Media Library", Icon: Sparkles },
            ].map(({ to, label, Icon }) => (
              <Link key={label} to={to} className="group flex flex-col items-center justify-center rounded-2xl border border-transparent bg-slate-50 p-3 text-center text-xs font-semibold text-slate-700 transition-all duration-300 hover:-translate-y-0.5 hover:border-gold/40 hover:bg-gold/10 hover:text-gold-dark dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-gold/10 dark:hover:text-gold-light">
                <span className="mb-1.5 grid h-8 w-8 place-items-center rounded-xl bg-white text-gold shadow-sm transition-transform group-hover:scale-110 dark:bg-slate-700">
                  <Icon size={16} />
                </span>
                <span>{label}</span>
              </Link>
            ))}
          </div>
          <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">My Tasks ({tasks.filter((t) => !t.done).length} open)</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">{tasks.filter((t) => t.done).length} done</span>
            </div>
            <form onSubmit={addTask} className="flex gap-2">
              <input
                type="text"
                placeholder="Add urgent action item…"
                value={taskText}
                onChange={(e) => setTaskText(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder-slate-500"
              />
              <button type="submit" className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-ink to-ink-2 text-white transition-transform hover:scale-105 dark:from-gold dark:to-gold-light dark:text-ink" aria-label="Add task">
                <Plus size={16} />
              </button>
            </form>
            {tasks.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {tasks.slice(0, 4).map((t) => (
                  <li key={t.id} className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => toggleTask(t)}
                      aria-label={t.done ? "Mark as open" : "Mark as done"}
                      className={`grid h-4 w-4 shrink-0 place-items-center rounded border text-[10px] ${t.done ? "border-leaf bg-leaf text-white" : "border-slate-300 bg-white dark:border-slate-500 dark:bg-slate-900"}`}
                    >
                      {t.done ? "✓" : ""}
                    </button>
                    <span className={t.done ? "text-slate-400 line-through dark:text-slate-500" : "text-slate-700 dark:text-slate-200"}>{t.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className={CARD}>
          <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className={TITLE_SM}><AccentBar />Pipeline Snapshot</h2>
            <p className={SUB + " mt-0.5"}>{market} enquiry stages</p>
          </div>
          <div className="mt-4 space-y-3.5">
            {statusData.map((step, i) => {
              const pct = enq.length ? Math.round((step.count / enq.length) * 100) : 0;
              return (
                <div key={step.name}>
                  <div className="mb-1 flex justify-between text-xs font-semibold">
                    <span className="text-slate-700 dark:text-slate-200">{step.name}</span>
                    <span className="text-slate-500 dark:text-slate-400">{step.count} ({pct}%)</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className="h-full rounded-full shadow-sm transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-5 flex items-center justify-between rounded-2xl bg-leaf/10 px-4 py-3 text-xs text-slate-600 dark:bg-leaf/15 dark:text-slate-300">
            <span>Contacted or later</span>
            <strong className="text-sm font-bold text-leaf">
              {enq.length ? Math.round((enq.filter((e) => e.status !== "New").length / enq.length) * 100) : 0}%
            </strong>
          </div>
          <div className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
            Last updated {fmtDateTime(new Date().toISOString())}
          </div>
        </div>
      </div>
    </div>
  );
}