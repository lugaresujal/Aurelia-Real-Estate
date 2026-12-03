import { createContext, useContext, useState, ReactNode } from "react";

export type Market = "Pune" | "Dubai";
export const MARKETS: Record<Market, { currency: "INR" | "AED"; symbol: string; tagline: string }> = {
  Pune: { currency: "INR", symbol: "₹", tagline: "Maharashtra, India" },
  Dubai: { currency: "AED", symbol: "AED", tagline: "United Arab Emirates" },
};
const KEY = "aurelia_market";

const Ctx = createContext<{ market: Market; setMarket: (m: Market) => void }>({ market: "Pune", setMarket: () => {} });

export function MarketProvider({ children }: { children: ReactNode }) {
  const [market, set] = useState<Market>(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === "Dubai" || saved === "Pune") return saved;
      const savedCountry = localStorage.getItem("aurelia_country");
      if (savedCountry === "Dubai") return "Dubai";
      if (savedCountry === "India") return "Pune";
    } catch {}
    return "Pune";
  });

  const setMarket = (m: Market) => {
    try {
      localStorage.setItem(KEY, m);
      localStorage.setItem("aurelia_country", m === "Pune" ? "India" : "Dubai");
    } catch {}
    set(m);
  };

  return <Ctx.Provider value={{ market, setMarket }}>{children}</Ctx.Provider>;
}
export const useMarket = () => useContext(Ctx);
