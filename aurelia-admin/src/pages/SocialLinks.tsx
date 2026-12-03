import CrudPage, { cityCol, cityField } from "../components/CrudPage";

export default function SocialLinks() {
  return (
    <CrudPage
      storeKey="socials" title="Social links" singular="Link"
      subtitle="Social media icons in the footer and contact page."
      searchKeys={["platform", "url"]}
      columns={[
        { key: "platform", label: "Platform" },
        cityCol,
        { key: "url", label: "Link" },
        { key: "active", label: "Visibility", kind: "bool" },
      ]}
      fields={[
        { key: "platform", label: "Platform", type: "select", options: ["Instagram", "Facebook", "LinkedIn", "YouTube", "X (Twitter)", "WhatsApp", "Telegram"] },
        cityField(true),
        { key: "url", label: "Profile link", type: "url", required: true, placeholder: "https://…" },
        { key: "active", label: "Show on website", type: "toggle" },
      ]}
    />
  );
}
