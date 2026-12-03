import CrudPage, { cityCol, cityField } from "../components/CrudPage";

export default function Testimonials() {
  return (
    <CrudPage
      storeKey="testimonials" title="Testimonials" singular="Testimonial"
      subtitle="Client reviews shown on the website."
      searchKeys={["name", "text"]}
      columns={[
        { key: "photo", label: "Photo", kind: "image" },
        cityCol,
        { key: "name", label: "Client" },
        { key: "role", label: "Role / city" },
        { key: "rating", label: "Rating" },
        { key: "text", label: "Review" },
        { key: "active", label: "Visibility", kind: "bool" },
      ]}
      fields={[
        { key: "name", label: "Client name", required: true, half: true },
        cityField(true),
        { key: "role", label: "Role / city", half: true },
        { key: "rating", label: "Rating (1–5)", type: "number", default: 5, half: true },
        { key: "photo", label: "Photo", type: "image" },
        { key: "text", label: "Review", type: "textarea", required: true },
        { key: "active", label: "Visible on website", type: "toggle" },
      ]}
    />
  );
}
