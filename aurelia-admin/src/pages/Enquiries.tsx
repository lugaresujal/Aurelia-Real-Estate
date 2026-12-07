import CrudPage from "../components/CrudPage";
import { fmtDateTime } from "../lib/utils";

const STATUS = ["New", "Contacted", "Qualified", "Closed"];
const TYPES = ["contact", "property", "project", "get-in-touch", "schedule-visit", "list-property", "management", "career", "newsletter", "Contact", "Property", "Project", "List Property", "Property Management", "Career", "Newsletter"];
const EMAIL_STATUS = ["pending", "sent", "failed", "dev", "skipped", "Not sent", "Delivered", "Failed", "Pending"];

export default function Enquiries() {
  return (
    <CrudPage
      storeKey="enquiries" title="Enquiries" singular="Enquiry" allowDeleteAll
      subtitle="Every contact, property, project, list-property, management and career submission. Move each through New → Contacted → Qualified → Closed."
      searchKeys={["name", "phone", "email", "property", "message"]} filterKey="status"
      columns={[
        { key: "name", label: "Customer" },
        { key: "email", label: "Email" },
        { key: "phone", label: "Phone" },
        { key: "city", label: "Market", kind: "badge", tones: { Pune: "gold", Dubai: "blue" } },
        { key: "country", label: "Country", render: (r) => (r.city === "Dubai" || r.market === "Dubai" ? "UAE" : r.city === "Pune" || r.market === "Pune" ? "India" : "—") },
        { key: "type", label: "Type", kind: "badge", tones: { Contact: "gray", contact: "gray", Property: "blue", property: "blue", Project: "teal", project: "teal", "List Property": "gold", "list-property": "gold", "Property Management": "green", management: "green", Career: "red", career: "red", Newsletter: "gray", newsletter: "gray", "get-in-touch": "gray", "schedule-visit": "teal" } },
        { key: "property", label: "Property / project" },
        { key: "status", label: "Status", kind: "badge", tones: { New: "blue", Contacted: "gold", Qualified: "teal", Closed: "gray" } },
        { key: "message", label: "Message", render: (r) => <span className="line-clamp-2 text-xs text-ink/70">{r.message || "—"}</span> },
        { key: "createdAt", label: "Submitted", render: (r) => <span className="whitespace-nowrap text-xs text-ink/60">{fmtDateTime(r.createdAt || r.submittedAt)}</span> },
        { key: "emailStatus", label: "Email", kind: "badge", tones: { sent: "green", Delivered: "green", failed: "red", Failed: "red", pending: "gold", Pending: "gold", dev: "gold", skipped: "gray", "Not sent": "gray" } },
      ]}
      fields={[
        { key: "name", label: "Customer name", required: true, half: true },
        { key: "email", label: "Email", type: "email", half: true },
        { key: "phone", label: "Phone", type: "tel", half: true },
        { key: "city", label: "Market", type: "select", options: ["Pune", "Dubai"], half: true },
        { key: "type", label: "Enquiry type", type: "select", options: TYPES, half: true },
        { key: "property", label: "Property / project", half: true, placeholder: "e.g. Rohan Ekam, Baner" },
        { key: "source", label: "Source", type: "select", options: ["Website form", "WhatsApp", "Phone call", "Walk-in", "Referral", "Social media", "Manual"], half: true },
        { key: "status", label: "Status", type: "select", options: STATUS, half: true },
        { key: "emailStatus", label: "Email status", type: "select", options: EMAIL_STATUS, half: true },
        { key: "assignedTo", label: "Assigned to", half: true },
        { key: "message", label: "Message", type: "textarea" },
        { key: "notes", label: "Internal follow-up notes", type: "textarea", help: "Private notes for your team — never shown to the customer." },
        { key: "createdAt", label: "Submitted", displayOnly: true },
      ]}
    />
  );
}
