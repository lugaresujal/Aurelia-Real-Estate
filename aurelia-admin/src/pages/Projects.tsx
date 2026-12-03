import CrudPage from "../components/CrudPage";

export default function Projects() {
  return (
    <CrudPage
      storeKey="projects" title="Projects" singular="Project"
      subtitle="Off-plan and ready projects shown on the website, with their own detail page."
      searchKeys={["name", "developer", "location"]} filterKey="status"
      columns={[
        { key: "image", label: "Photo", kind: "image" },
        { key: "name", label: "Project" },
        { key: "city", label: "City", kind: "badge", tones: { Pune: "gold", Dubai: "blue" } },
        { key: "status", label: "Status", kind: "badge", tones: { "Off-plan": "teal", "Under construction": "gold", Ready: "green" } },
        { key: "developer", label: "Developer" },
        { key: "featured", label: "Featured", kind: "bool" },
        { key: "active", label: "Visibility", kind: "bool" },
      ]}
      fields={[
        { key: "name", label: "Project name", required: true },
        { key: "city", label: "City", type: "select", options: ["Pune", "Dubai"], half: true },
        { key: "status", label: "Status", type: "select", options: ["Off-plan", "Under construction", "Ready"], half: true },
        { key: "developer", label: "Developer", half: true },
        { key: "type", label: "Property type", type: "select", options: ["Apartments", "Villas", "Townhouses", "Penthouses", "Plots", "Commercial"], half: true },
        { key: "startingPrice", label: "Starting price", type: "number", half: true },
        { key: "currency", label: "Currency", type: "select", options: ["INR", "AED"], half: true },
        { key: "handover", label: "Handover", placeholder: "e.g. Dec 2028", half: true },
        { key: "location", label: "Location / area", half: true },
        { key: "image", label: "Cover photo", type: "image" },
        { key: "description", label: "About the project", type: "textarea" },
        { key: "amenities", label: "Amenities", type: "tags" },
        { key: "paymentPlan", label: "Payment plan", type: "plan" },
        { key: "photosUrl", label: "“View photos” link", type: "url", help: "Shown on this project's page so visitors can open all photos and videos." },
        { key: "featured", label: "Show on home page", type: "toggle", half: true },
        { key: "active", label: "Visible on website", type: "toggle", half: true },
      ]}
    />
  );
}
