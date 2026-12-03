import CrudPage from "../components/CrudPage";

export default function Offices() {
  return (
    <CrudPage
      storeKey="offices" title="Offices & contact" singular="Office"
      subtitle="Addresses, phone numbers and map links for the contact page and footer."
      searchKeys={["city", "address", "phone", "email"]}
      columns={[
        { key: "city", label: "City", kind: "badge", tones: { Pune: "gold", Dubai: "blue" } },
        { key: "address", label: "Address" },
        { key: "phone", label: "Phone" },
        { key: "email", label: "Email" },
        { key: "hours", label: "Hours" },
        { key: "active", label: "Visibility", kind: "bool" },
      ]}
      fields={[
        { key: "city", label: "City", type: "select", options: ["Pune", "Dubai"], half: true },
        { key: "email", label: "Email", type: "email", half: true },
        { key: "address", label: "Address", type: "textarea", required: true },
        { key: "phone", label: "Phone", type: "tel", half: true },
        { key: "whatsapp", label: "WhatsApp", type: "tel", half: true },
        { key: "hours", label: "Office hours", placeholder: "Mon–Sat, 10am–7pm" },
        { key: "mapLink", label: "Map link", type: "url", placeholder: "https://maps.google.com/…" },
        { key: "active", label: "Show on website", type: "toggle" },
      ]}
    />
  );
}
