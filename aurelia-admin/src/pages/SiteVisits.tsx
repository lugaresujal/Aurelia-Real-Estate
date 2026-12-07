import CrudPage, { cityCol, cityField } from "../components/CrudPage";

export default function SiteVisits() {
  return (
    <CrudPage
      storeKey="siteVisits" title="Site Visit Requests" singular="Visit"
      subtitle="Schedule and track client visit requests for projects and properties."
      searchKeys={["client", "property", "agent"]} filterKey="status"
      columns={[
        { key: "client", label: "Client" },
        cityCol,
        { key: "phone", label: "Phone" },
        { key: "property", label: "Project / property" },
        { key: "date", label: "Date" },
        { key: "time", label: "Time" },
        { key: "agent", label: "Agent" },
        { key: "status", label: "Status", kind: "badge", tones: { Scheduled: "blue", Completed: "green", Cancelled: "red", "No show": "gold" } },
      ]}
      fields={[
        { key: "client", label: "Client name", required: true, half: true },
        cityField(),
        { key: "phone", label: "Phone", type: "tel", half: true },
        { key: "property", label: "Project / property", required: true },
        { key: "date", label: "Date", type: "date", half: true },
        { key: "time", label: "Time", type: "time", half: true },
        { key: "agent", label: "Agent", half: true },
        { key: "status", label: "Status", type: "select", options: ["Scheduled", "Completed", "Cancelled", "No show"], half: true },
        { key: "notes", label: "Notes", type: "textarea" },
      ]}
    />
  );
}
