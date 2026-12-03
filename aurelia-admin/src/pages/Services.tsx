import CrudPage, { cityCol, cityField } from "../components/CrudPage";

export default function Services() {
  return (
    <CrudPage
      storeKey="services" title="What we do" singular="Service"
      subtitle="The service cards on the home page (Buy, Rent, Invest & Grow…)."
      searchKeys={["title", "description"]}
      columns={[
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
        { key: "description", label: "Short description", type: "textarea" },
        { key: "icon", label: "Icon name", help: "A lucide-react icon, e.g. Home, Key, TrendingUp, Building.", half: true },
        { key: "link", label: "“Learn more” link", half: true },
        { key: "order", label: "Order", type: "number", half: true },
        { key: "active", label: "Visible on website", type: "toggle", half: true },
      ]}
    />
  );
}
