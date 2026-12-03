import CrudPage from "../components/CrudPage";

const STATUS = ["New", "Contacted", "Site visit", "Negotiation", "Won", "Lost"];

export default function Enquiries() {
  return (
    <CrudPage
      storeKey="enquiries" title="Enquiries" singular="Enquiry" allowDeleteAll
      subtitle="Leads from the website contact form and manual entries. Move each one through your pipeline."
      searchKeys={["name", "phone", "email", "interest"]} filterKey="status"
      columns={[
        { key: "name", label: "Name" },
        { key: "phone", label: "Phone" },
        { key: "city", label: "City", kind: "badge", tones: { Pune: "gold", Dubai: "blue" } },
        { key: "interest", label: "Interested in" },
        { key: "source", label: "Source" },
        { key: "status", label: "Stage", kind: "badge", tones: { New: "blue", Contacted: "gold", "Site visit": "teal", Negotiation: "gold", Won: "green", Lost: "red" } },
      ]}
      fields={[
        { key: "name", label: "Name", required: true, half: true },
        { key: "phone", label: "Phone", type: "tel", half: true },
        { key: "email", label: "Email", type: "email", half: true },
        { key: "city", label: "City", type: "select", options: ["Pune", "Dubai"], half: true },
        { key: "interest", label: "Interested in", type: "select", options: ["Buy", "Rent", "Invest & Grow", "Off-plan project", "Property Management", "Other"], half: true },
        { key: "source", label: "Source", type: "select", options: ["Website form", "WhatsApp", "Phone call", "Walk-in", "Referral", "Social media"], half: true },
        { key: "status", label: "Pipeline stage", type: "select", options: STATUS, half: true },
        { key: "assignedTo", label: "Assigned to", half: true },
        { key: "message", label: "Message", type: "textarea" },
        { key: "notes", label: "Internal notes", type: "textarea" },
      ]}
    />
  );
}
