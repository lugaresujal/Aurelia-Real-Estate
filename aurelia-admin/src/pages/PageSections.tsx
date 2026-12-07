import CrudPage, { cityCol, cityField } from "../components/CrudPage";

export default function PageSections() {
  return (
    <CrudPage
      storeKey="pages"
      title="Website Page Copy"
      singular="Page Section"
      subtitle="Core editorial sections (About Us, Why Choose Us, Property Journey, Careers, Invest, Property Management, Privacy)."
      searchKeys={["pageKey", "title", "eyebrow", "body"]}
      filterKey="pageKey"
      columns={[
        { key: "pageKey", label: "Section", kind: "badge", tones: { about: "gold", "why-us": "teal", journey: "blue", careers: "green", invest: "gold", "property-management": "teal", privacy: "gray" } },
        cityCol,
        { key: "title", label: "Headline" },
        { key: "eyebrow", label: "Eyebrow" },
        { key: "active", label: "Visibility", kind: "bool" },
      ]}
      fields={[
        {
          key: "pageKey",
          label: "Page section",
          type: "select",
          options: ["about", "why-us", "journey", "careers", "invest", "property-management", "privacy"],
          half: true,
        },
        cityField(true),
        { key: "eyebrow", label: "Eyebrow", half: true },
        { key: "title", label: "Headline", required: true },
        { key: "image", label: "Primary image", type: "image" },
        { key: "secondaryImage", label: "Secondary image (optional)", type: "image" },
        { key: "body", label: "Main copy", type: "textarea" },
        { key: "values", label: "Core values", type: "tags" },
        { key: "order", label: "Order", type: "number", half: true },
        { key: "active", label: "Visible on website", type: "toggle", half: true },
      ]}
    />
  );
}
