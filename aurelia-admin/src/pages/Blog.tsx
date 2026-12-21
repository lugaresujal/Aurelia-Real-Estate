import CrudPage, { cityCol, cityField } from "../components/CrudPage";

export default function Blog() {
  return (
    <CrudPage
      storeKey="blog" title="Blog & news" singular="Post"
      subtitle="Market updates, project launches and guides for buyers and investors."
      searchKeys={["title", "category", "author", "excerpt"]} filterKey="status"
      columns={[
        { key: "image", label: "Cover", kind: "image" },
        cityCol,
        { key: "title", label: "Title" },
        { key: "category", label: "Category" },
        { key: "author", label: "Author" },
        { key: "date", label: "Date" },
        { key: "status", label: "Status", kind: "badge", tones: { Published: "green", Draft: "gray" } },
      ]}
      fields={[
        { key: "title", label: "Title", required: true },
        cityField(true),
        { key: "category", label: "Category", type: "select", options: ["Market update", "Project launch", "Buying guide", "Investment", "Company news"], half: true },
        { key: "author", label: "Author name", placeholder: "e.g. Aurelia Research Team", half: true },
        { key: "date", label: "Publication date", type: "date", half: true },
        { key: "status", label: "Status", type: "select", options: ["Draft", "Published"], half: true },
        { key: "order", label: "Display order", type: "number", half: true },
        { key: "featured", label: "Featured post", type: "toggle", half: true },
        { key: "image", label: "Featured cover image", type: "image" },
        { key: "excerpt", label: "Short summary / description", type: "textarea" },
        { key: "content", label: "Complete article content", type: "textarea" },
        { key: "seoTitle", label: "SEO meta title", placeholder: "Optional search engine title" },
        { key: "seoDescription", label: "SEO meta description", type: "textarea" },
      ]}
    />
  );
}
