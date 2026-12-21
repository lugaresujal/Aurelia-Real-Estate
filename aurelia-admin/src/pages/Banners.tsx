import CrudPage, { cityCol, cityField } from "../components/CrudPage";

const PAGE_ROUTE_OPTIONS = [
  "",
  "/",
  "/exclusive-projects",
  "/properties",
  "/property-management",
  "/about",
  "/team",
  "/list-your-property",
  "/careers",
  "/contact-us",
  "/developers",
  "/invest",
  "/insights",
  "/saved",
  "/login",
  "/register",
  "/privacy-policy",
  "/account",
  "/reset-password",
];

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
          label: "Page route (for inner banners)",
          type: "select",
          options: PAGE_ROUTE_OPTIONS,
          help: "Leave blank for homepage hero, parallax, or CTA banners.",
          half: true,
        },
        { key: "eyebrow", label: "Eyebrow text", half: true },
        { key: "projectId", label: "Linked project ID (optional hero slide)", half: true },
        { key: "subtitle", label: "Subtitle" },
        { key: "image", label: "Banner / background image", type: "image" },
        {
          key: "video",
          label: "Banner / Hero video (upload MP4/WebM or enter URL/filename)",
          type: "video",
          help: "When a video is set, the Hero section plays it directly without flashing the static image.",
        },
        { key: "ctaLabel", label: "Button text", half: true },
        { key: "ctaLink", label: "Button link", half: true },
        { key: "order", label: "Order", type: "number", half: true },
        { key: "active", label: "Visible on website", type: "toggle", half: true },
      ]}
    />
  );
}
