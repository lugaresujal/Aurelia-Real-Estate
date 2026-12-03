import CrudPage, { cityCol, cityField } from "../components/CrudPage";

export default function Stats() {
  return (
    <CrudPage
      storeKey="stats" title="Stats strip" singular="Stat"
      subtitle="The count-up numbers under the hero: clients, projects, markets, property value, years."
      searchKeys={["value", "label"]}
      columns={[
        cityCol,
        { key: "value", label: "Number" },
        { key: "label", label: "Label" },
        { key: "order", label: "Order" },
        { key: "active", label: "Visibility", kind: "bool" },
      ]}
      fields={[
        { key: "value", label: "Number", required: true, placeholder: "500+", half: true },
        cityField(true),
        { key: "label", label: "Label", required: true, placeholder: "Happy clients", half: true },
        { key: "order", label: "Order", type: "number", half: true },
        { key: "active", label: "Visible on website", type: "toggle", half: true },
      ]}
    />
  );
}
