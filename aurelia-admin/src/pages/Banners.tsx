import CrudPage, { cityCol, cityField } from "../components/CrudPage";

export default function Banners() {
  return (
    <CrudPage
      storeKey="banners"
      title="Homepage & Banners"
      singular="Banner"
      subtitle="Hero slides, parallax bands, footer CTA banners, and inner-page banners for Pune and Dubai."
      searchKeys={["title", "subtitle", "eyebrow", "pageKey", "placement"]}
      filterKey="placement"
      columns={[
        { key: "image", label: "Image", kind: "image" },
        cityCol,
        {
          key: "placement",
          label: "Placement",
          kind: "badge",
          tones: { hero: "gold", parallax: "teal", cta: "blue", inner: "gray" },
        },
        { key: "pageKey", label: "Page" },
        { key: "title", label: "Headline" },
        { key: "order", label: "Order" },
        { key: "active", label: "Visibility", kind: "bool" },
      ]}
      fields={[
        { key: "title", label: "Headline", required: true },
        cityField(true),
        {
          key: "placement",
          label: "Placement",
          type: "select",
          options: ["hero", "parallax", "cta", "inner"],
          half: true,
        },
        {
          key: "pageKey",
          label: "Inner page route (if inner banner)",
          placeholder: "e.g. /about, /properties, /contact-us",
          half: true,
        },
        { key: "eyebrow", label: "Eyebrow text", half: true },
        { key: "subtitle", label: "Subtitle" },
        { key: "image", label: "Banner / background image", type: "image" },
        { key: "video", label: "Hero / CTA video (filename or URL)", type: "text" },
        { key: "ctaLabel", label: "Button text", half: true },
        { key: "ctaLink", label: "Button link", half: true },
        { key: "order", label: "Order", type: "number", half: true },
        { key: "active", label: "Visible on website", type: "toggle", half: true },
      ]}
    />
  );
}
