import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Building2, Home, Inbox, Mail, MapPin, Users, CalendarCheck, ArrowRight, Pencil } from "lucide-react";
import { getToken } from "../api/auth";
import { cmsList } from "../api/cms";
import { fetchCustomers } from "../api/customers";
import { fetchVisitRequests } from "../api/visitRequests";
import { type Row } from "../api/store";
import { MARKETS, useMarket, Market } from "../lib/market";
import { Badge, Card, PageHeader } from "../components/ui";

const countBy = (rows: Row[], m: Market) => rows.filter((r) => (r.city ?? r.market) === m).length;

const MARKET_META: { city: Market; country: string; flag: string }[] = [
  { city: "Pune", country: "India", flag: "🇮🇳" },
  { city: "Dubai", country: "United Arab Emirates", flag: "🇦🇪" },
];

export default function Locations() {
  const { market } = useMarket();
  const [offices, setOffices] = useState<Row[]>([]);
  const [all, setAll] = useState<{
    properties: Row[];
    projects: Row[];
    enquiries: Row[];
    subscribers: Row[];
    visits: Row[];
    clients: Row[];
  }>({
    properties: [],
    projects: [],
    enquiries: [],
    subscribers: [],
    visits: [],
    clients: [],
  });

  useEffect(() => {
    if (!getToken()) return;
    let cancelled = false;
    Promise.all([
      cmsList("offices").catch(() => []),
      cmsList("properties").catch(() => []),
      cmsList("projects").catch(() => []),
      cmsList("enquiries").catch(() => []),
      cmsList("subscribers").catch(() => []),
      fetchVisitRequests({ limit: 200 }).then((r) => r.rows as unknown as Row[]).catch(() => []),
      fetchCustomers({ limit: 200 }).then((r) =>
        (r.rows || []).map((c) => ({ ...c, city: c.marketPreference || "" })) as unknown as Row[]
      ).catch(() => []),
    ]).then(([o, props, proj, enq, sub, visits, cli]) => {
      if (cancelled) return;
      setOffices(o);
      setAll({
        properties: props,
        projects: proj,
        enquiries: enq,
        subscribers: sub,
        visits,
        clients: cli,
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = (m: Market) => [
    { label: "Properties", value: countBy(all.properties, m), icon: Home, to: "/properties" },
    { label: "Projects", value: countBy(all.projects, m), icon: Building2, to: "/projects" },
    { label: "Enquiries", value: countBy(all.enquiries, m), icon: Inbox, to: "/enquiries" },
    { label: "Subscribers", value: countBy(all.subscribers, m), icon: Mail, to: "/subscribers" },
    { label: "Site visits", value: countBy(all.visits, m), icon: CalendarCheck, to: "/site-visits" },
    { label: "Customers", value: countBy(all.clients, m), icon: Users, to: "/customers" },
  ];

  return (
    <div className="rise">
      <PageHeader
        title="Locations & Markets"
        subtitle="The two markets Aurelia operates in, with live record counts and office details. Content is managed from the linked screens."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {MARKET_META.map(({ city, country, flag }) => {
          const meta = MARKETS[city];
          const cityOffices = offices.filter((o) => o.city === city);
          const isActive = market === city;
          return (
            <div
              key={city}
              className={`relative overflow-hidden rounded-3xl border bg-white p-6 shadow-card transition-all duration-300 hover:shadow-xl dark:bg-slate-900 ${isActive ? "border-gold/60 ring-2 ring-gold/25 dark:border-gold/50" : "border-slate-200/80 dark:border-slate-800"
                }`}
            >
              {/* top accent stripe + glow */}
              <span className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${city === "Pune" ? "from-gold via-gold-light to-gold-dark" : "from-lagoon via-gold-light to-lagoon"}`} />
              <span className={`pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full blur-3xl ${city === "Pune" ? "bg-gold/15" : "bg-lagoon/15"}`} />

              <div className="relative flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-gold/20 to-gold/5 text-xl shadow-sm ring-1 ring-gold/20 dark:from-gold/25 dark:to-gold/5">{flag}</span>
                  <div>
                    <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                      {city === "Pune" ? "India / Pune" : "Dubai"}
                    </h2>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {country} · {meta.currency} ({meta.symbol}) · {meta.tagline}
                    </p>
                  </div>
                </div>
                {isActive ? (
                  <Badge tone="gold">Active market</Badge>
                ) : (
                  <button
                    onClick={() => {
                      try { localStorage.setItem("aurelia_market", city); localStorage.setItem("aurelia_country", city === "Pune" ? "India" : "Dubai"); } catch { /* ignore */ }
                      location.reload();
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition-all hover:-translate-y-0.5 hover:border-gold hover:text-gold-dark dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:text-gold-light"
                  >
                    Switch to {city}
                  </button>
                )}
              </div>

              <div className="relative mt-4 grid grid-cols-3 gap-3">
                {stats(city).map(({ label, value, icon: Icon, to }) => (
                  <Link key={label} to={to} className="group rounded-2xl border border-transparent bg-slate-50 p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-gold/40 hover:bg-gold/10 hover:shadow-md dark:bg-slate-800/70 dark:hover:bg-gold/10">
                    <div className="flex items-center justify-between">
                      <span className="grid h-7 w-7 place-items-center rounded-lg bg-white text-gold-dark shadow-sm transition-transform group-hover:scale-110 dark:bg-slate-700 dark:text-gold-light">
                        <Icon size={14} />
                      </span>
                      <ArrowRight size={12} className="text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-gold dark:text-slate-500" />
                    </div>
                    <div className="mt-2 text-xl font-extrabold text-slate-800 transition-colors group-hover:text-gold-dark dark:text-slate-50 dark:group-hover:text-gold-light">{value}</div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
                  </Link>
                ))}
              </div>

              <div className="relative mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Offices ({cityOffices.length})</p>
                  <Link to="/offices" className="flex items-center gap-1 text-xs font-bold text-gold-dark hover:underline dark:text-gold-light">
                    Manage offices <Pencil size={11} />
                  </Link>
                </div>
                {cityOffices.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">No office records yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {cityOffices.map((o) => (
                      <li key={o.id} className="flex items-start gap-2 rounded-xl border border-transparent bg-slate-50 p-3 transition-all duration-300 hover:border-gold/40 hover:shadow-sm dark:bg-slate-800/50">
                        <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-gold/15 dark:bg-gold/20">
                          <MapPin size={13} className="text-gold-dark dark:text-gold-light" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{o.address}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{o.phone} · {o.email} · {o.hours}</p>
                        </div>
                        <Badge tone={o.active ? "green" : "gray"}>{o.active ? "Live" : "Hidden"}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Card className="relative mt-6 overflow-hidden p-5">
        <span className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-gold to-gold-dark" />
        <span className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gold/10 blur-3xl" />
        <h2 className="relative font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">How markets work</h2>
        <p className="relative mt-1 max-w-3xl text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          Every record carries a market (<span className="font-semibold text-slate-900 dark:text-white">Pune</span> or <span className="font-semibold text-slate-900 dark:text-white">Dubai</span>).
          The switch in the top bar filters the whole console to one market, and the website shows that market's content only.
          Records marked <span className="font-semibold text-slate-900 dark:text-white">Both</span> (FAQs, social links, stats) appear everywhere.
          Adding a third market would require website and backend changes first.
        </p>
      </Card>
    </div>
  );
}