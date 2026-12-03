import { ReactNode, useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Trash2, Search, Download, ImagePlus, X, Eye, Copy, LayoutGrid, Rows3, ChevronLeft, ChevronRight } from "lucide-react";
import { create, inMarket, list, remove, removeMany, Row, update } from "../api/store";
import { useMarket, MARKETS } from "../lib/market";
import { cn, fileToDataUrl } from "../lib/utils";
import PackagesEditor from "./PackagesEditor";
import { Badge, Button, Card, Confirm, Drawer, Empty, inputCls, PageHeader, Toggle } from "./ui";

export type Field = {
  key: string;
  label: string;
  type?: "text" | "textarea" | "number" | "select" | "image" | "tags" | "date" | "time" | "toggle" | "plan" | "url" | "email" | "tel";
  options?: string[];
  required?: boolean;
  placeholder?: string;
  help?: string;
  half?: boolean;
  default?: any;
};
export const cityField = (both = false): Field => ({ key: "city", label: "Market", type: "select", options: both ? ["Both", "Pune", "Dubai"] : ["Pune", "Dubai"], half: true });
export const cityCol: Column = { key: "city", label: "Market", kind: "badge", tones: { Pune: "gold", Dubai: "blue", Both: "gray" } };

export type Column = {
  key: string;
  label: string;
  kind?: "image" | "badge" | "bool" | "text";
  tones?: Record<string, string>;
  render?: (r: Row) => ReactNode;
};
type Props = {
  storeKey: string;
  title: string;
  subtitle?: string;
  singular: string;
  fields: Field[];
  columns: Column[];
  searchKeys: string[];
  filterKey?: string;
  allowDeleteAll?: boolean;
};

function ImageField({ value, onChange }: { value?: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <div className="grid h-20 w-28 shrink-0 place-items-center overflow-hidden rounded-lg border border-dashed border-ink/25 bg-white">
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="text-ink/30" />}
        </div>
        <div className="flex flex-col gap-2">
          <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-ink/20 bg-white px-3 py-1.5 text-sm font-semibold hover:border-gold">
            Upload image
            <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) onChange(await fileToDataUrl(f)); }} />
          </label>
          {value && <button type="button" onClick={() => onChange("")} className="inline-flex items-center gap-1 text-xs font-semibold text-red-600"><X size={12} /> Remove</button>}
        </div>
      </div>
      <input className={inputCls} placeholder="or paste an image URL / path like /products/car.png" value={value?.startsWith("data:") ? "" : value || ""} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function TagsField({ value, onChange }: { value?: string[]; onChange: (v: string[]) => void }) {
  const [t, setT] = useState("");
  const tags = value ?? [];
  const add = () => { const v = t.trim(); if (v && !tags.includes(v)) onChange([...tags, v]); setT(""); };
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {tags.map((x) => (
          <span key={x} className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-1 text-xs font-semibold text-gold-dark">
            {x}<button type="button" aria-label={`Remove ${x}`} onClick={() => onChange(tags.filter((y) => y !== x))}><X size={12} /></button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input className={inputCls} placeholder="Type and press Enter" value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
        <Button type="button" variant="outline" onClick={add}>Add</Button>
      </div>
    </div>
  );
}

function Control({ f, v, set }: { f: Field; v: any; set: (x: any) => void }) {
  switch (f.type) {
    case "textarea": return <textarea rows={4} className={inputCls} placeholder={f.placeholder} value={v ?? ""} onChange={(e) => set(e.target.value)} />;
    case "select": return (
      <select className={inputCls} value={v ?? ""} onChange={(e) => set(e.target.value)}>
        {f.options?.map((o) => <option key={o}>{o}</option>)}
      </select>
    );
    case "image": return <ImageField value={v} onChange={set} />;
    case "tags": return <TagsField value={v} onChange={set} />;
    case "toggle": return <Toggle checked={!!v} onChange={set} label={v ? "Yes" : "No"} />;
    case "plan": return <PackagesEditor value={v ?? []} onChange={set} />;
    case "number": return <input type="number" className={inputCls} placeholder={f.placeholder} value={v ?? ""} onChange={(e) => set(e.target.value === "" ? "" : Number(e.target.value))} />;
    default: return <input type={f.type ?? "text"} className={inputCls} placeholder={f.placeholder} value={v ?? ""} onChange={(e) => set(e.target.value)} />;
  }
}

export default function CrudPage({ storeKey, title, subtitle, singular, fields, columns, searchKeys, filterKey, allowDeleteAll }: Props) {
  const { market } = useMarket();
  const [all, setRows] = useState<Row[]>(() => list(storeKey));
  const rows = useMemo(() => inMarket(all, market), [all, market]);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("All");
  const [editing, setEditing] = useState<Row | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [del, setDel] = useState<Row | null>(null);
  const [delAll, setDelAll] = useState(false);
  const [err, setErr] = useState("");
  const [viewing, setViewing] = useState<Row | null>(null);
  const [sel, setSel] = useState<string[]>([]);
  const [delSel, setDelSel] = useState(false);
  const [page, setPage] = useState(1);
  const [layout, setLayout] = useState<"table" | "cards">("table");
  const PER = 10;
  const hasImage = columns.some((c) => c.kind === "image");

  const refresh = () => setRows(list(storeKey));
  useEffect(() => { setPage(1); setSel([]); setFilter("All"); setQ(""); }, [market]);
  const blank = () => Object.fromEntries(fields.map((f) => [f.key, f.default ?? (f.key === "city" && f.options?.includes(market) ? market : f.key === "currency" ? MARKETS[market].currency : f.type === "toggle" ? true : f.type === "tags" || f.type === "plan" ? [] : f.type === "select" ? f.options?.[0] ?? "" : "")])) as Row;

  const filterOpts = useMemo(() => {
    const f = fields.find((x) => x.key === filterKey);
    return f?.options ? ["All", ...f.options] : [];
  }, [fields, filterKey]);

  const shown = rows.filter((r) => {
    if (filterKey && filter !== "All" && r[filterKey] !== filter) return false;
    if (!q.trim()) return true;
    return searchKeys.some((k) => String(r[k] ?? "").toLowerCase().includes(q.toLowerCase()));
  });

  const pages = Math.max(1, Math.ceil(shown.length / PER));
  const cur = Math.min(page, pages);
  const pageRows = shown.slice((cur - 1) * PER, cur * PER);
  const allOnPage = pageRows.length > 0 && pageRows.every((r) => sel.includes(r.id));
  const toggleAll = () => setSel(allOnPage ? sel.filter((id) => !pageRows.some((r) => r.id === id)) : [...new Set([...sel, ...pageRows.map((r) => r.id)])]);
  const toggleOne = (id: string) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  const duplicate = (r: Row) => { const { id, createdAt, ...d } = r; const k0 = columns[0]?.key; create(storeKey, { ...d, ...(k0 && typeof d[k0] === "string" && d[k0] ? { [k0]: `${d[k0]} (copy)` } : {}) }); refresh(); };
  const flip = (r: Row, key: string) => { update(storeKey, r.id, { [key]: !r[key] }); refresh(); };

  const openNew = () => { setEditing(blank()); setIsNew(true); setErr(""); };
  const openEdit = (r: Row) => { setEditing({ ...r }); setIsNew(false); setErr(""); };
  const submit = () => {
    if (!editing) return;
    const missing = fields.find((f) => f.required && (editing[f.key] === "" || editing[f.key] == null));
    if (missing) return setErr(`${missing.label} is required.`);
    if (isNew) { const { id, ...data } = editing; create(storeKey, data); } else update(storeKey, editing.id, editing);
    setEditing(null); refresh();
  };
  const exportCsv = () => {
    const keys = fields.filter((f) => f.type !== "image" && f.type !== "plan").map((f) => f.key);
    const esc = (x: any) => `"${String(Array.isArray(x) ? x.join("; ") : x ?? "").replace(/"/g, '""')}"`;
    const csv = [keys.join(","), ...shown.map((r) => keys.map((k) => esc(r[k])).join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `${storeKey}.csv`; a.click();
  };

  const cell = (c: Column, r: Row) => {
    if (c.render) return c.render(r);
    const v = r[c.key];
    if (c.kind === "image") return v ? <img src={v} alt="" className="h-12 w-16 rounded-md object-cover" /> : <div className="h-12 w-16 rounded-md bg-ink/5" />;
    if (c.kind === "bool") return <button type="button" title="Click to switch" onClick={() => flip(r, c.key)}><Badge tone={v ? "green" : "gray"}>{v ? "Live" : "Hidden"}</Badge></button>;
    if (c.kind === "badge") return v ? <Badge tone={c.tones?.[v] ?? "gray"}>{v}</Badge> : null;
    return <span className={cn("line-clamp-2", c.key === columns[0].key && "font-semibold")}>{Array.isArray(v) ? v.join(", ") : v}</span>;
  };

  const firstText = columns[0];
  const badgeCols = columns.filter((c) => c.kind === "badge");
  const imgCol = columns.find((c) => c.kind === "image");

  return (
    <div className="rise">
      <PageHeader
        title={title} subtitle={subtitle}
        actions={<>
          <Button variant="outline" onClick={exportCsv}><Download size={16} /> Export CSV</Button>
          {allowDeleteAll && rows.length > 0 && <Button variant="outline" className="!text-red-600" onClick={() => setDelAll(true)}><Trash2 size={16} /> Delete all</Button>}
          <Button onClick={openNew}><Plus size={16} /> Add {singular.toLowerCase()}</Button>
        </>}
      />
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-ink/10 bg-gradient-to-b from-white to-sand/60 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" />
            <input className={cn(inputCls, "pl-9")} placeholder={`Search ${title.toLowerCase()}…`} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          </div>
          {filterOpts.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {filterOpts.map((o) => (
                <button key={o} onClick={() => { setFilter(o); setPage(1); }} className={cn("rounded-full px-3 py-1 text-xs font-semibold ring-1 transition-colors", filter === o ? "bg-ink text-white ring-ink" : "bg-white text-ink/70 ring-ink/15 hover:ring-gold")}>{o}</button>
              ))}
            </div>
          )}
          {hasImage && (
            <div className="flex rounded-lg border border-ink/15 bg-white p-0.5">
              <button aria-label="Table view" onClick={() => setLayout("table")} className={cn("rounded-md p-1.5", layout === "table" ? "bg-ink text-white" : "text-ink/60")}><Rows3 size={16} /></button>
              <button aria-label="Card view" onClick={() => setLayout("cards")} className={cn("rounded-md p-1.5", layout === "cards" ? "bg-ink text-white" : "text-ink/60")}><LayoutGrid size={16} /></button>
            </div>
          )}
        </div>

        {sel.length > 0 && (
          <div className="flex items-center justify-between bg-gold/10 px-4 py-2 text-sm">
            <span className="font-semibold">{sel.length} selected</span>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setSel([])}>Clear</Button>
              <Button variant="danger" onClick={() => setDelSel(true)}><Trash2 size={15} /> Delete selected</Button>
            </div>
          </div>
        )}

        {shown.length === 0 ? (
          <Empty title={rows.length ? "No matches" : `No ${title.toLowerCase()} in ${market} yet`} text={rows.length ? "Try a different search or filter." : `Add your first ${singular.toLowerCase()} and it will show up here.`} action={!rows.length && <Button onClick={openNew}><Plus size={16} /> Add {singular.toLowerCase()}</Button>} />
        ) : layout === "cards" && hasImage ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {pageRows.map((r) => (
              <div key={r.id} className="group overflow-hidden rounded-xl border border-ink/10 bg-white">
                <div className="relative h-40 bg-sand-2">
                  {imgCol && r[imgCol.key] ? <img src={r[imgCol.key]} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-ink/25"><ImagePlus size={32} /></div>}
                  <input type="checkbox" aria-label="Select" checked={sel.includes(r.id)} onChange={() => toggleOne(r.id)} className="absolute left-3 top-3 h-4 w-4 accent-[#B8903A]" />
                </div>
                <div className="p-4">
                  <div className="font-display text-xl font-semibold leading-tight">{r[firstText.key] || "Untitled"}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">{badgeCols.map((c) => r[c.key] && <Badge key={c.key} tone={c.tones?.[r[c.key]] ?? "gray"}>{r[c.key]}</Badge>)}</div>
                  <div className="mt-3 flex justify-end gap-1 border-t border-ink/5 pt-3">
                    <button aria-label="View" onClick={() => setViewing(r)} className="rounded-lg p-2 hover:bg-ink/5"><Eye size={16} /></button>
                    <button aria-label="Edit" onClick={() => openEdit(r)} className="rounded-lg p-2 hover:bg-ink/5"><Pencil size={16} /></button>
                    <button aria-label="Duplicate" onClick={() => duplicate(r)} className="rounded-lg p-2 hover:bg-ink/5"><Copy size={16} /></button>
                    <button aria-label="Delete" onClick={() => setDel(r)} className="rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 size={16} /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="bg-sand-2/60 text-xs font-semibold text-ink/60">
                <tr>
                  <th className="w-10 px-4 py-3"><input type="checkbox" aria-label="Select all" checked={allOnPage} onChange={toggleAll} className="h-4 w-4 accent-[#B8903A]" /></th>
                  {columns.map((c) => <th key={c.key} className="px-4 py-3">{c.label}</th>)}
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/5">
                {pageRows.map((r) => (
                  <tr key={r.id} className={cn("transition-colors hover:bg-gold/5", sel.includes(r.id) && "bg-gold/10")}>
                    <td className="px-4 py-3"><input type="checkbox" aria-label="Select row" checked={sel.includes(r.id)} onChange={() => toggleOne(r.id)} className="h-4 w-4 accent-[#B8903A]" /></td>
                    {columns.map((c) => <td key={c.key} className="max-w-[260px] px-4 py-3 align-middle">{cell(c, r)}</td>)}
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-0.5">
                        <button aria-label="View" title="View" onClick={() => setViewing(r)} className="rounded-lg p-2 hover:bg-ink/5"><Eye size={16} /></button>
                        <button aria-label="Edit" title="Edit" onClick={() => openEdit(r)} className="rounded-lg p-2 hover:bg-ink/5"><Pencil size={16} /></button>
                        <button aria-label="Duplicate" title="Duplicate" onClick={() => duplicate(r)} className="rounded-lg p-2 hover:bg-ink/5"><Copy size={16} /></button>
                        <button aria-label="Delete" title="Delete" onClick={() => setDel(r)} className="rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-ink/10 px-4 py-2.5 text-xs text-ink/60">
          <span>Showing {pageRows.length} of {shown.length}{shown.length !== rows.length && ` (${rows.length} total)`}</span>
          {pages > 1 && (
            <div className="flex items-center gap-1">
              <button aria-label="Previous page" disabled={cur === 1} onClick={() => setPage(cur - 1)} className="rounded-md p-1.5 hover:bg-ink/5 disabled:opacity-30"><ChevronLeft size={16} /></button>
              <span className="px-2 font-semibold">{cur} / {pages}</span>
              <button aria-label="Next page" disabled={cur === pages} onClick={() => setPage(cur + 1)} className="rounded-md p-1.5 hover:bg-ink/5 disabled:opacity-30"><ChevronRight size={16} /></button>
            </div>
          )}
        </div>
      </Card>

      <Drawer open={!!viewing} onClose={() => setViewing(null)} title={`${singular} details`}
        footer={<><Button variant="outline" onClick={() => setViewing(null)}>Close</Button><Button onClick={() => { if (viewing) { openEdit(viewing); setViewing(null); } }}><Pencil size={15} /> Edit</Button></>}>
        {viewing && (
          <dl className="space-y-4">
            {fields.map((f) => {
              const v = viewing[f.key];
              return (
                <div key={f.key} className="rounded-xl border border-ink/10 bg-white p-3">
                  <dt className="text-xs font-semibold text-ink/50">{f.label}</dt>
                  <dd className="mt-1 text-sm">
                    {f.type === "image" ? (v ? <img src={v} alt="" className="max-h-48 rounded-lg object-cover" /> : <span className="text-ink/40">No image</span>)
                    : f.type === "toggle" ? <Badge tone={v ? "green" : "gray"}>{v ? "Yes" : "No"}</Badge>
                    : f.type === "tags" ? ((v ?? []).length ? <div className="flex flex-wrap gap-1.5">{v.map((t: string) => <Badge key={t} tone="gold">{t}</Badge>)}</div> : <span className="text-ink/40">None</span>)
                    : f.type === "plan" ? ((v ?? []).length ? <ul className="space-y-1">{v.map((p: any, i: number) => <li key={i} className="flex justify-between gap-3"><span>{p.label}</span><span className="font-semibold">{p.percent}{p.percent && "%"} <span className="font-normal text-ink/50">{p.when}</span></span></li>)}</ul> : <span className="text-ink/40">None</span>)
                    : f.type === "url" && v ? <a href={v} target="_blank" rel="noreferrer" className="break-all font-semibold text-gold-dark underline">{v}</a>
                    : v !== "" && v != null ? <span className="whitespace-pre-wrap">{String(v)}</span> : <span className="text-ink/40">—</span>}
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
      </Drawer>

      <Drawer open={!!editing} onClose={() => setEditing(null)} title={`${isNew ? "Add" : "Edit"} ${singular.toLowerCase()}`}
        footer={<><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={submit}>{isNew ? `Add ${singular.toLowerCase()}` : "Save changes"}</Button></>}>
        {editing && (
          <div className="grid grid-cols-2 gap-x-4 gap-y-4">
            {fields.map((f) => (
              <label key={f.key} className={cn("block", f.half ? "col-span-1" : "col-span-2")}>
                <span className="mb-1 block text-sm font-semibold">{f.label}{f.required && <span className="text-red-600"> *</span>}</span>
                <Control f={f} v={editing[f.key]} set={(x) => setEditing({ ...editing, [f.key]: x })} />
                {f.help && <span className="mt-1 block text-xs text-ink/50">{f.help}</span>}
              </label>
            ))}
            {err && <p className="col-span-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
          </div>
        )}
      </Drawer>

      <Confirm open={!!del} title={`Delete this ${singular.toLowerCase()}?`} text="This removes it permanently. It cannot be undone." confirmLabel="Delete"
        onCancel={() => setDel(null)} onConfirm={() => { if (del) remove(storeKey, del.id); setDel(null); setSel(sel.filter((x) => x !== del?.id)); refresh(); }} />
      <Confirm open={delSel} title={`Delete ${sel.length} selected?`} text="These records will be removed permanently." confirmLabel="Delete selected"
        onCancel={() => setDelSel(false)} onConfirm={() => { removeMany(storeKey, sel); setSel([]); setDelSel(false); refresh(); }} />
      <Confirm open={delAll} title={`Delete all ${market} ${title.toLowerCase()}?`} text={`All ${rows.length} ${market} records will be removed permanently. The other market is not touched.`} confirmLabel="Delete all"
        onCancel={() => setDelAll(false)} onConfirm={() => { removeMany(storeKey, rows.map((r) => r.id)); setSel([]); setDelAll(false); refresh(); }} />
    </div>
  );
}
