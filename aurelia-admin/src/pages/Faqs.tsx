import CrudPage from "../components/CrudPage";

export default function Faqs() {
  return (
    <CrudPage
      storeKey="faqs" title="FAQs" singular="FAQ"
      subtitle="Questions buyers and tenants ask most."
      searchKeys={["question", "answer"]}
      columns={[
        { key: "question", label: "Question" },
        { key: "city", label: "Applies to", kind: "badge", tones: { Pune: "gold", Dubai: "blue", Both: "gray" } },
        { key: "active", label: "Visibility", kind: "bool" },
      ]}
      fields={[
        { key: "question", label: "Question", required: true },
        { key: "answer", label: "Answer", type: "textarea", required: true },
        { key: "city", label: "Applies to", type: "select", options: ["Both", "Pune", "Dubai"], half: true },
        { key: "active", label: "Visible on website", type: "toggle", half: true },
      ]}
    />
  );
}
