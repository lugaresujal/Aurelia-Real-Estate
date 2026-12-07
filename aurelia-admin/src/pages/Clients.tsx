import CrudPage from "../components/CrudPage";

export default function Clients() {
  return (
    <CrudPage
      storeKey="clients" title="Leads & Customers" singular="Client"
      subtitle="Buyers, investors, tenants and owners converted from enquiries, in one list."
      searchKeys={["name", "phone", "email"]} filterKey="type"
      columns={[
        { key: "name", label: "Name" },
        { key: "type", label: "Type", kind: "badge", tones: { Buyer: "green", Investor: "gold", Tenant: "teal", Owner: "blue" } },
        { key: "city", label: "City", kind: "badge", tones: { Pune: "gold", Dubai: "blue" } },
        { key: "phone", label: "Phone" },
        { key: "email", label: "Email" },
        { key: "budget", label: "Budget" },
      ]}
      fields={[
        { key: "name", label: "Name", required: true },
        { key: "type", label: "Client type", type: "select", options: ["Buyer", "Investor", "Tenant", "Owner"], half: true },
        { key: "city", label: "City", type: "select", options: ["Pune", "Dubai"], half: true },
        { key: "phone", label: "Phone", type: "tel", half: true },
        { key: "email", label: "Email", type: "email", half: true },
        { key: "budget", label: "Budget", half: true },
        { key: "notes", label: "Notes", type: "textarea" },
      ]}
    />
  );
}
