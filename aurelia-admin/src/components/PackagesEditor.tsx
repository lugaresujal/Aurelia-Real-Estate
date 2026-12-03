import { Plus, Trash2 } from "lucide-react";
import { inputCls, Button } from "./ui";

export type PlanRow = { label: string; percent: string; when: string };

// Payment-plan editor: e.g. "On booking · 10% · Immediately"
export default function PackagesEditor({ value, onChange }: { value: PlanRow[]; onChange: (v: PlanRow[]) => void }) {
  const rows = value ?? [];
  const set = (i: number, k: keyof PlanRow, v: string) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <div className="space-y-2">
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[1.4fr_.7fr_1fr_auto] items-center gap-2">
          <input className={inputCls} placeholder="Milestone" value={r.label} onChange={(e) => set(i, "label", e.target.value)} />
          <input className={inputCls} placeholder="%" value={r.percent} onChange={(e) => set(i, "percent", e.target.value)} />
          <input className={inputCls} placeholder="When" value={r.when} onChange={(e) => set(i, "when", e.target.value)} />
          <button type="button" aria-label="Remove row" className="rounded-lg p-2 text-red-600 hover:bg-red-50" onClick={() => onChange(rows.filter((_, j) => j !== i))}><Trash2 size={16} /></button>
        </div>
      ))}
      <Button type="button" variant="outline" onClick={() => onChange([...rows, { label: "", percent: "", when: "" }])}><Plus size={16} /> Add payment step</Button>
    </div>
  );
}
