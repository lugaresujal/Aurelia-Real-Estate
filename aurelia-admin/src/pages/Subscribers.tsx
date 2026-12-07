import CrudPage, { cityCol, cityField } from "../components/CrudPage";
import { fmtDateTime } from "../lib/utils";

const EMAIL_STATUS = ["sent", "pending", "failed", "dev", "skipped", "Delivered", "Pending", "Failed", "Not sent"];

export default function Subscribers() {
  return (
    <CrudPage
      storeKey="subscribers" title="Newsletter Subscribers" singular="Subscriber"
      subtitle="Email addresses collected by the website's footer newsletter form, plus any you add manually."
      searchKeys={["email", "city"]} filterKey="emailStatus"
      columns={[
        { key: "email", label: "Email" },
        cityCol,
        { key: "country", label: "Country", render: (r) => (r.city === "Dubai" || r.market === "Dubai" ? "United Arab Emirates" : r.city === "Pune" || r.market === "Pune" ? "India" : "—") },
        { key: "createdAt", label: "Subscribed", render: (r) => <span className="whitespace-nowrap text-xs text-ink/60">{fmtDateTime(r.createdAt || r.subscribedAt)}</span> },
        { key: "emailStatus", label: "Email status", kind: "badge", tones: { sent: "green", Delivered: "green", failed: "red", Failed: "red", pending: "gold", Pending: "gold", dev: "gold", skipped: "gray", "Not sent": "gray" } },
      ]}
      fields={[
        { key: "email", label: "Email address", type: "email", required: true },
        cityField(),
        { key: "emailStatus", label: "Email delivery status", type: "select", options: EMAIL_STATUS, half: true, help: "Delivered/Failed reflect backend SMTP results once synced." },
        { key: "source", label: "Source", type: "select", options: ["Website form", "Manual entry"], half: true },
        { key: "createdAt", label: "Subscribed", displayOnly: true },
      ]}
    />
  );
}
