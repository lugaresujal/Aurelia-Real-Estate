import CrudPage from "../components/CrudPage";

export default function Team() {
  return (
    <CrudPage
      storeKey="team" title="Team & Partners" singular="Member"
      subtitle="Agents, staff and partners. Shown on the website's team section and used for lead assignment."
      searchKeys={["name", "role", "email"]}
      columns={[
        { key: "photo", label: "Photo", kind: "image" },
        { key: "name", label: "Name" },
        { key: "role", label: "Role" },
        { key: "city", label: "City", kind: "badge", tones: { Pune: "gold", Dubai: "blue" } },
        { key: "phone", label: "Phone" },
        { key: "active", label: "Visibility", kind: "bool" },
      ]}
      fields={[
        { key: "name", label: "Full name", required: true },
        { key: "kind", label: "Entry type", type: "select", options: ["leader", "department"], half: true },
        { key: "role", label: "Role", half: true },
        { key: "city", label: "City", type: "select", options: ["Both", "Pune", "Dubai"], half: true },
        { key: "pillar", label: "Pillar (for leaders)", half: true },
        { key: "phone", label: "Phone", type: "tel", half: true },
        { key: "email", label: "Email", type: "email", half: true },
        { key: "quote", label: "Leadership quote", type: "textarea" },
        { key: "story", label: "Bio / role description", type: "textarea" },
        { key: "photo", label: "Photo", type: "image" },
        { key: "active", label: "Show on website", type: "toggle" },
      ]}
    />
  );
}
