import CrudPage, { cityCol, cityField } from "../components/CrudPage";

export default function Services() {
  return (
    <CrudPage
      storeKey="services"
      title="What we do"
      singular="Service"
      subtitle="The service cards on the home page (Buy, Exclusive Projects, High-Growth Investments…)."
      searchKeys={["title", "description"]}
      columns={[
        { key: "image", label: "Image", kind: "image" },
        cityCol,
        { key: "title", label: "Title" },
        { key: "description", label: "Description" },
        { key: "icon", label: "Icon" },
        { key: "order", label: "Order" },
        { key: "active", label: "Visibility", kind: "bool" },
      ]}
      fields={[
        { key: "title", label: "Title", required: true },
        cityField(true),
        { key: "image", label: "Background image", type: "image" },
        { key: "description", label: "Short description", type: "textarea" },
        {
          key: "icon",
          label: "Icon name",
          help: "Lucide icon: Home, KeyRound, Layers, Building2, UserRound, Globe.",
          half: true,
        },
        { key: "link", label: "“Learn more” link", half: true },
        { key: "order", label: "Order", type: "number", half: true },
        { key: "active", label: "Visible on website", type: "toggle", half: true },
      ]}
    />
  );
}
