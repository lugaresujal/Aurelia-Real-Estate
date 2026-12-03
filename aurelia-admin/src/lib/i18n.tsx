import { createContext, useContext, useState, ReactNode } from "react";

type Lang = "en" | "ar";
const dict: Record<string, { en: string; ar: string }> = {
  dashboard: { en: "Dashboard", ar: "لوحة التحكم" },
  save: { en: "Save changes", ar: "حفظ التغييرات" },
  add: { en: "Add new", ar: "إضافة جديد" },
  search: { en: "Search…", ar: "بحث…" },
  logout: { en: "Sign out", ar: "تسجيل الخروج" },
};

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: (k: string) => string }>({
  lang: "en", setLang: () => {}, t: (k) => k,
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>((localStorage.getItem("aurelia_lang") as Lang) || "en");
  const setLang = (l: Lang) => {
    localStorage.setItem("aurelia_lang", l);
    setLangState(l);
    document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
  };
  const t = (k: string) => dict[k]?.[lang] ?? k;
  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}
export const useI18n = () => useContext(Ctx);
