import CrudPage from "../components/CrudPage";

export default function Team() {
  return (
    <CrudPage
      storeKey="team"
      title="Team & Partners"
      singular="Member"
      subtitle="Leadership team and partners displayed on the Aurelia website."
      searchKeys={["name", "role", "tab", "pillar", "email"]}
      columns={[
        { key: "photo", label: "Photo", kind: "image" },
        { key: "name", label: "Name" },
        { key: "role", label: "Role" },
        {
          key: "city",
          label: "Market",
          kind: "badge",
          tones: { Pune: "gold", Dubai: "blue", Both: "gray" },
        },
        { key: "order", label: "Order" },
        { key: "active", label: "Visibility", kind: "bool" },
      ]}
      fields={[
        { key: "name", label: "Full name", required: true },
        {
          key: "kind",
          label: "Entry type",
          type: "select",
          options: ["leader", "partner"],
          default: "leader",
          half: true,
        },
        { key: "role", label: "Role / Designation", half: true },
        { key: "tab", label: "Badge tab label", half: true },
        {
          key: "city",
          label: "Market",
          type: "select",
          options: ["Both", "Pune", "Dubai"],
          default: "Both",
          half: true,
        },
        { key: "pillar", label: "Pillar", half: true },
        { key: "order", label: "Display order", type: "number", half: true },
        { key: "phone", label: "Phone", type: "tel", half: true },
        { key: "email", label: "Email", type: "email", half: true },
        { key: "focus", label: "Focus tags", type: "tags" },
        { key: "quote", label: "Leadership quote", type: "textarea" },
        { key: "story", label: "Bio / role description", type: "textarea" },
        { key: "photo", label: "Profile photo", type: "image" },
        { key: "active", label: "Show on website", type: "toggle", default: true },
      ]}
    />
  );
}
