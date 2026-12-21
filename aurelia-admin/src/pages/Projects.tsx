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
        { key: "status", label: "Status", kind: "badge", tones: { Published: "green", Draft: "gray" } },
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
        {
          key: "sold",
          label: "Sales progress (% sold)",
          type: "number",
          half: true,
          placeholder: "e.g. 45",
          help: "0–100. Shown as a progress bar; leave empty if not applicable.",
        },
        {
          key: "coords",
          label: "Map coordinates",
          half: true,
          placeholder: "18.5204, 73.8567",
          help: "latitude, longitude — used by the Location section map.",
        },
        {
          key: "photosUrl",
          label: "“View photos” link",
          type: "url",
          half: true,
          help: "Shown on this project's page so visitors can open all photos and videos.",
        },
        { key: "image", label: "Cover photo", type: "image" },
        { key: "gallery", label: "Project photo gallery", type: "gallery" },
        {
          key: "videos",
          label: "Project videos",
          type: "videos",
          help: "Upload MP4/WebM files from your computer or paste YouTube/MP4 links. Videos appear in the gallery's Videos tab.",
        },
        { key: "logo", label: "Developer logo", type: "image", help: "Logo shown on the project card when available." },
        { key: "description", label: "About the project", type: "textarea" },
        { key: "overview", label: "Project overview / summary", type: "textarea" },
        { key: "specifications", label: "Project specifications", type: "textarea" },
        { key: "highlights", label: "Project highlights", type: "tags" },
        {
          key: "quote",
          label: "Headline quote",
          type: "textarea",
          placeholder: "e.g. Landmark residences in the heart of the city",
          help: "Short quote shown above the description on the project page.",
        },
        { key: "amenities", label: "Amenities", type: "tags" },
        {
          key: "near",
          label: "Nearby places",
          type: "tags",
          help: "Checklist shown in the Location section (e.g. “Airport — 25 min drive”).",
        },
        {
          key: "beds",
          label: "Floor-plan bedroom tabs",
          type: "tags",
          help: "Bedroom counts used by the floor-plan tabs (e.g. 2, then 3, then 4 — press Enter for each).",
        },
        { key: "paymentPlan", label: "Payment plan", type: "plan" },
        {
          key: "status",
          label: "Publish status",
          type: "select",
          options: ["Published", "Draft"],
          half: true,
        },
        { key: "order", label: "Display order", type: "number", half: true },
        { key: "featured", label: "Show on home page", type: "toggle", half: true },
        { key: "active", label: "Visible on website", type: "toggle", half: true },
      ]}
    />
  );
}
