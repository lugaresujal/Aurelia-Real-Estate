import CrudPage from "../components/CrudPage";

export default function Properties() {
  return (
    <CrudPage
      storeKey="properties"
      title="Properties"
      singular="Property"
      subtitle="Sale listings shown on the website, including the “Featured properties” grid. Every listing is For Sale."
      searchKeys={["title", "area", "city", "dev", "category", "propertyType"]}
      filterKey="category"
      columns={[
        { key: "image", label: "Photo", kind: "image" },
        { key: "title", label: "Title" },
        {
          key: "category",
          label: "Category",
          kind: "badge",
          tones: { Residential: "teal", Commercial: "gold" },
        },
        { key: "city", label: "City", kind: "badge", tones: { Pune: "gold", Dubai: "blue" } },
        { key: "area", label: "Location" },
        {
          key: "price",
          label: "Price",
          render: (r) =>
            r.price
              ? `${r.currency === "AED" ? "AED " : "₹"}${Number(r.price).toLocaleString(
                  r.currency === "AED" ? "en-US" : "en-IN"
                )}`
              : "—",
        },
        { key: "featured", label: "Featured", kind: "bool" },
        { key: "active", label: "Visibility", kind: "bool" },
      ]}
      fields={[
        { key: "title", label: "Title", required: true },
        {
          key: "listingType",
          label: "Listing type",
          type: "select",
          options: ["For Sale"],
          half: true,
          help: "Aurelia lists sale properties only.",
        },
        {
          key: "category",
          label: "Category",
          type: "select",
          options: ["Residential", "Commercial"],
          half: true,
        },
        {
          key: "propertyType",
          label: "Property type",
          type: "select",
          options: ["Apartment", "Villa", "Townhouse", "Penthouse", "Plot", "Office", "Shop"],
          half: true,
        },
        { key: "city", label: "City", type: "select", options: ["Pune", "Dubai"], half: true },
        { key: "area", label: "Location / area", half: true },
        { key: "dev", label: "Developer", half: true },
        { key: "bhk", label: "Configurations", placeholder: "e.g. 2, 3 & 4 BHK", half: true },
        { key: "done", label: "Completion / handover", placeholder: "e.g. Dec 2027", half: true },
        { key: "price", label: "Price", type: "number", half: true },
        { key: "currency", label: "Currency", type: "select", options: ["INR", "AED"], half: true },
        { key: "beds", label: "Bedrooms", type: "number", half: true },
        { key: "baths", label: "Bathrooms", type: "number", half: true },
        { key: "sqft", label: "Area (sq ft)", type: "number", half: true },
        { key: "areaText", label: "Area range text", half: true },
        { key: "image", label: "Main photo", type: "image" },
        { key: "gallery", label: "Property photo gallery", type: "gallery" },
        {
          key: "video",
          label: "Video URL",
          type: "video",
          help: "MP4/webm link — previews in the detail view.",
        },
        { key: "description", label: "Description", type: "textarea" },
        { key: "amenities", label: "Amenities", type: "tags" },
        { key: "featured", label: "Show in featured grid", type: "toggle", half: true },
        { key: "active", label: "Visible on website", type: "toggle", half: true },
      ]}
    />
  );
}
