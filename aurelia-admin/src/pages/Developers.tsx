import CrudPage, { cityCol, cityField } from "../components/CrudPage";

export default function Developers() {
  return (
    <CrudPage
      storeKey="developers"
      title="Developer Partners"
      singular="Developer"
      subtitle="Verified Pune builders and Dubai master developers shown in the marquee and Developers page."
      searchKeys={["name", "city", "wordmark"]}
      columns={[
        { key: "logo", label: "Logo", kind: "image" },
        cityCol,
        { key: "name", label: "Developer name" },
        { key: "wordmark", label: "Wordmark" },
        { key: "order", label: "Order" },
        { key: "active", label: "Visibility", kind: "bool" },
      ]}
      fields={[
        { key: "name", label: "Developer name", required: true },
        cityField(false),
        { key: "logo", label: "Partner logo", type: "image", help: "Upload logo or enter filename like d-godrej.png" },
        { key: "wordmark", label: "Wordmark key (optional)", half: true },
        { key: "order", label: "Display order", type: "number", half: true },
        { key: "active", label: "Visible on website", type: "toggle" },
      ]}
    />
  );
}
