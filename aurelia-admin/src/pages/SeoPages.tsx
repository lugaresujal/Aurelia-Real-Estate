import CrudPage, { cityCol, cityField } from "../components/CrudPage";

export default function SeoPages() {
  return (
    <CrudPage
      storeKey="seo" title="SEO" singular="Page"
      subtitle="Search-engine title, description and keywords for each page of the website."
      searchKeys={["page", "title", "description"]}
      columns={[
        { key: "page", label: "Page" },
        cityCol,
        { key: "title", label: "Title" },
        { key: "description", label: "Description" },
      ]}
      fields={[
        { key: "page", label: "Page", type: "select", options: ["Home", "Projects", "Properties", "About", "Services", "Blog", "Contact"] },
        cityField(true),
        { key: "title", label: "Page title", required: true },
        { key: "description", label: "Meta description", type: "textarea", help: "Around 150–160 characters works best." },
        { key: "keywords", label: "Keywords", help: "Comma separated." },
      ]}
    />
  );
}
