import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Briefcase,
  Building2,
  FileText,
  Handshake,
  HelpCircle,
  MapPin,
  Newspaper,
  Quote,
  Search,
  Share2,
  BarChart3,
} from "lucide-react";
import { getToken } from "../api/auth";
import { cmsList } from "../api/cms";
import { PageHeader } from "../components/ui";

const SECTIONS = [
  { to: "/services", title: "What We Do", desc: "Service cards on the home page (Buy, Invest & Grow…)", icon: Briefcase, key: "services" },
  { to: "/stats", title: "Stats Strip", desc: "Count-up numbers under the hero: clients, projects, value.", icon: BarChart3, key: "stats" },
  { to: "/offices", title: "Offices & Contact", desc: "Addresses, phones and map links for contact page and footer.", icon: MapPin, key: "offices" },
  { to: "/social", title: "Social Links", desc: "Social media icons in the footer and contact page.", icon: Share2, key: "socials" },
  { to: "/seo", title: "SEO Settings", desc: "Meta title, description and keywords for each page.", icon: Search, key: "seo" },
  { to: "/testimonials", title: "Testimonials", desc: "Client reviews shown on the website.", icon: Quote, key: "testimonials" },
  { to: "/blog", title: "Blog & News", desc: "Market updates, project launches and buying guides.", icon: Newspaper, key: "blog" },
  { to: "/faqs", title: "FAQs", desc: "Questions buyers and investors ask most.", icon: HelpCircle, key: "faqs" },
  { to: "/developers", title: "Developer Partners", desc: "Partner builders in Pune and master developers in Dubai.", icon: Handshake, key: "developers" },
  { to: "/pages", title: "Website Page Copy", desc: "About Us, Why Choose Us, Journey, Careers, Invest & Management copy.", icon: FileText, key: "pages" },
];

const TILE_TONES = [
  "bg-gradient-to-br from-gold to-gold-dark text-white",
  "bg-gradient-to-br from-ink to-ink-2 text-gold-light",
  "bg-gradient-to-br from-lagoon to-lagoon/70 text-white",
  "bg-gradient-to-br from-leaf to-leaf/70 text-white",
  "bg-gradient-to-br from-coral to-coral/70 text-white",
];

export default function PagesContent() {
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!getToken()) return;
    let cancelled = false;
    Promise.all(
      SECTIONS.map(async (s) => {
        try {
          const rows = await cmsList(s.key);
          return [s.key, rows.length] as const;
        } catch {
          return [s.key, 0] as const;
        }
      })
    ).then((entries) => {
      if (!cancelled) setCounts(Object.fromEntries(entries));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="rise">
      <PageHeader
        title="Pages & Content"
        subtitle="Every editable content section of the Aurelia website backed by MongoDB. Open a card to manage its records."
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {SECTIONS.map(({ to, title, desc, icon: Icon, key }, i) => {
          const count = counts[key] ?? 0;
          return (
            <Link
              key={to}
              to={to}
              className="group relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-gold/60 hover:shadow-xl dark:border-slate-800 dark:bg-slate-900 dark:hover:border-gold/50"
            >
              <span className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-gold via-gold-light to-gold-dark opacity-70 transition-opacity group-hover:opacity-100" />
              <span className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gold/10 blur-2xl transition-all duration-500 group-hover:scale-150 group-hover:bg-gold/20" />

              <div className="relative flex items-start justify-between">
                <span
                  className={`grid h-11 w-11 place-items-center rounded-2xl shadow-md transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3 ${TILE_TONES[i % TILE_TONES.length]}`}
                >
                  <Icon size={20} />
                </span>
                <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-[11px] font-bold text-gold-dark dark:bg-gold/20 dark:text-gold-light">
                  {count} {count === 1 ? "record" : "records"}
                </span>
              </div>
              <h2 className="relative mt-4 text-base font-bold text-slate-800 transition-colors group-hover:text-gold-dark dark:text-slate-100 dark:group-hover:text-gold-light">
                {title}
              </h2>
              <p className="relative mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {desc}
              </p>
              <span className="relative mt-3 flex items-center gap-1.5 text-xs font-bold text-gold-dark dark:text-gold-light">
                Manage
                <span className="grid h-5 w-5 place-items-center rounded-full bg-gold/15 transition-all group-hover:bg-gold group-hover:text-white dark:bg-gold/20">
                  <ArrowRight size={11} className="transition-transform group-hover:translate-x-0.5" />
                </span>
              </span>
            </Link>
          );
        })}
      </div>

      <div className="relative mt-6 overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 shadow-card transition-shadow hover:shadow-lg dark:border-slate-800 dark:bg-slate-900">
        <span className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-gold to-gold-dark" />
        <span className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gold/10 blur-3xl" />
        <div className="relative flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-gold/15 dark:bg-gold/20">
            <Building2 size={15} className="text-gold-dark dark:text-gold-light" />
          </span>
          <h2 className="font-bold text-slate-800 dark:text-slate-100">Also here</h2>
        </div>
        <p className="relative mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Hero slides live under{" "}
          <Link to="/banners" className="font-semibold text-gold-dark underline dark:text-gold-light">
            Homepage &amp; Banners
          </Link>
          , the team section under{" "}
          <Link to="/team" className="font-semibold text-gold-dark underline dark:text-gold-light">
            Team &amp; Partners
          </Link>
          , and listings under{" "}
          <Link to="/properties" className="font-semibold text-gold-dark underline dark:text-gold-light">
            Properties
          </Link>{" "}
          /{" "}
          <Link to="/projects" className="font-semibold text-gold-dark underline dark:text-gold-light">
            Projects
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
