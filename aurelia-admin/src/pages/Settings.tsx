import { useState } from "react";
import { exportAll, resetAll } from "../api/store";
import { ADMIN } from "../api/auth";
import { Button, Card, Confirm, PageHeader } from "../components/ui";

export default function Settings() {
  const [reset, setReset] = useState(false);
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([exportAll()], { type: "application/json" }));
    a.download = "aurelia-cms-backup.json"; a.click();
  };
  return (
    <>
      <PageHeader title="Settings" subtitle="Account, backup and data tools." />
      <div className="space-y-4">
        <Card className="p-5">
          <h2 className="font-display text-2xl font-semibold">Admin account</h2>
          <p className="mt-1 text-sm text-ink/70">Signed in as {ADMIN.email}. Change the login in <code className="rounded bg-ink/5 px-1">src/api/auth.ts</code>.</p>
        </Card>
        <Card className="p-5">
          <h2 className="font-display text-2xl font-semibold">Backup</h2>
          <p className="mt-1 text-sm text-ink/70">Data is saved in this browser. Download a backup before clearing your browser or switching computers.</p>
          <Button className="mt-3" variant="outline" onClick={download}>Download backup (JSON)</Button>
        </Card>
        <Card className="p-5">
          <h2 className="font-display text-2xl font-semibold">Reset demo data</h2>
          <p className="mt-1 text-sm text-ink/70">Removes everything you added and restores the starter content.</p>
          <Button className="mt-3" variant="danger" onClick={() => setReset(true)}>Reset all data</Button>
        </Card>
      </div>
      <Confirm open={reset} title="Reset all data?" text="Every project, property, lead and setting returns to the starter content." confirmLabel="Reset"
        onCancel={() => setReset(false)} onConfirm={() => { resetAll(); setReset(false); location.reload(); }} />
    </>
  );
}
