import CrudPage, { cityCol, cityField } from "../components/CrudPage";

export default function Banners() {
  return (
    <CrudPage
      storeKey="banners" title="Hero banners" singular="Banner"
      subtitle="Slides at the top of the home page. Lower order numbers show first."
      searchKeys={["title", "subtitle"]}
      columns={[
        { key: "image", label: "Image", kind: "image" },
        cityCol,
        { key: "title", label: "Headline" },
        { key: "subtitle", label: "Subtitle" },
        { key: "order", label: "Order" },
        { key: "active", label: "Visibility", kind: "bool" },
      ]}
      fields={[
        { key: "title", label: "Headline", required: true },
        cityField(true),
        { key: "subtitle", label: "Subtitle" },
        { key: "image", label: "Background image", type: "image" },
        { key: "ctaLabel", label: "Button text", half: true },
        { key: "ctaLink", label: "Button link", half: true },
        { key: "order", label: "Order", type: "number", half: true },
        { key: "active", label: "Visible on website", type: "toggle", half: true },
      ]}
    />
  );
}
