import CrudPage from "../components/CrudPage";

export default function Projects() {
  return (
    <CrudPage
      storeKey="projects"
      title="Projects"
      singular="Project"
      subtitle="Off-plan and ready residential & commercial projects from the Aurelia website."
      searchKeys={["name", "developer", "location", "loc", "dev", "category"]}
      filterKey="category"
      columns={[
        { key: "image", label: "Photo", kind: "image" },
        { key: "name", label: "Project" },
        { key: "city", label: "City", kind: "badge", tones: { Pune: "gold", Dubai: "blue" } },
        {
          key: "category",
          label: "Category",
          kind: "badge",
          tones: { Residential: "teal", Commercial: "gold" },
        },
        {
          key: "projectStage",
          label: "Stage",
          kind: "badge",
          tones: {
            "New Launch": "teal",
            "Off-plan": "teal",
            Premium: "gold",
            "Under Construction": "gold",
            "Under construction": "gold",
            Featured: "green",
            Ready: "green",
          },
        },
        { key: "developer", label: "Developer" },
        { key: "featured", label: "Featured", kind: "bool" },
        { key: "active", label: "Visibility", kind: "bool" },
      ]}
      fields={[
        { key: "name", label: "Project name", required: true },
        { key: "city", label: "City", type: "select", options: ["Pune", "Dubai"], half: true },
        {
          key: "category",
          label: "Category",
          type: "select",
          options: ["Residential", "Commercial"],
          half: true,
        },
        {
          key: "projectStage",
          label: "Project stage / tag",
          type: "select",
          options: ["New Launch", "Premium", "Featured", "Under Construction", "Off-plan", "Ready"],
          half: true,
        },
        { key: "developer", label: "Developer", half: true },
        {
          key: "type",
          label: "Property type",
          type: "select",
          options: ["Apartment", "Villa", "Townhouse", "Penthouse", "Plot", "Office", "Commercial"],
          half: true,
        },
        { key: "startingPrice", label: "Starting price", type: "number", half: true },
        { key: "currency", label: "Currency", type: "select", options: ["INR", "AED"], half: true },
        { key: "handover", label: "Handover", placeholder: "e.g. Dec 2028", half: true },
        { key: "location", label: "Location / area", half: true },
        { key: "bhk", label: "Configurations", placeholder: "e.g. 2, 3 & 4 BHK", half: true },
        { key: "area", label: "Area range", placeholder: "e.g. 909 – 2,158 sq.ft.", half: true },
        { key: "image", label: "Cover photo", type: "image" },
        { key: "gallery", label: "Project photo gallery", type: "gallery" },
        { key: "video", label: "Video URL", type: "video", help: "MP4/webm link — previews in the detail view." },
        { key: "description", label: "About the project", type: "textarea" },
        { key: "amenities", label: "Amenities", type: "tags" },
        { key: "paymentPlan", label: "Payment plan", type: "plan" },
        {
          key: "photosUrl",
          label: "“View photos” link",
          type: "url",
          help: "Shown on this project's page so visitors can open all photos and videos.",
        },
        { key: "featured", label: "Show on home page", type: "toggle", half: true },
        { key: "active", label: "Visible on website", type: "toggle", half: true },
      ]}
    />
  );
}
