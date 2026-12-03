import CrudPage from "../components/CrudPage";

export default function Properties() {
  return (
    <CrudPage
      storeKey="properties" title="Properties" singular="Property"
      subtitle="Listings for sale and rent, including the “Recently added properties” grid."
      searchKeys={["title", "area", "city"]} filterKey="listingType"
      columns={[
        { key: "image", label: "Photo", kind: "image" },
        { key: "title", label: "Title" },
        { key: "listingType", label: "Listing", kind: "badge", tones: { "For Sale": "green", "For Rent": "teal" } },
        { key: "city", label: "City", kind: "badge", tones: { Pune: "gold", Dubai: "blue" } },
        { key: "area", label: "Area" },
        { key: "price", label: "Price", render: (r) => (r.price ? `${r.currency === "AED" ? "AED " : "₹"}${Number(r.price).toLocaleString(r.currency === "AED" ? "en-US" : "en-IN")}` : "—") },
        { key: "active", label: "Visibility", kind: "bool" },
      ]}
      fields={[
        { key: "title", label: "Title", required: true },
        { key: "listingType", label: "Listing type", type: "select", options: ["For Sale", "For Rent"], half: true },
        { key: "propertyType", label: "Property type", type: "select", options: ["Apartment", "Villa", "Townhouse", "Penthouse", "Plot", "Office", "Shop"], half: true },
        { key: "city", label: "City", type: "select", options: ["Pune", "Dubai"], half: true },
        { key: "area", label: "Area", half: true },
        { key: "price", label: "Price", type: "number", half: true },
        { key: "currency", label: "Currency", type: "select", options: ["INR", "AED"], half: true },
        { key: "beds", label: "Bedrooms", type: "number", half: true },
        { key: "baths", label: "Bathrooms", type: "number", half: true },
        { key: "sqft", label: "Area (sq ft)", type: "number", half: true },
        { key: "image", label: "Main photo", type: "image" },
        { key: "description", label: "Description", type: "textarea" },
        { key: "featured", label: "Show in featured grid", type: "toggle", half: true },
        { key: "active", label: "Visible on website", type: "toggle", half: true },
      ]}
    />
  );
}
