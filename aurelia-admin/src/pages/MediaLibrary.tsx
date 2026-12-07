import CrudPage from "../components/CrudPage";
import { fmtDate } from "../lib/utils";

const TAGS = [
  "Hero",
  "Banner",
  "Property",
  "Project",
  "Team",
  "Developer",
  "Service",
  "Blog",
  "Brand",
  "Other",
];

export default function MediaLibrary() {
  return (
    <CrudPage
      storeKey="media"
      title="Media Library"
      singular="Image"
      subtitle="Genuine website photography, banners, team portraits, developer partner logos, and CMS uploads stored permanently."
      searchKeys={["name", "alt", "tag", "image"]}
      filterKey="tag"
      columns={[
        { key: "image", label: "Preview", kind: "image" },
        { key: "name", label: "Name" },
        { key: "alt", label: "Alt text" },
        {
          key: "tag",
          label: "Category",
          kind: "badge",
          tones: {
            Hero: "gold",
            Banner: "gold",
            Property: "blue",
            Project: "teal",
            Team: "green",
            Developer: "teal",
            Service: "blue",
            Blog: "gray",
            Brand: "gold",
            Other: "gray",
          },
        },
        {
          key: "createdAt",
          label: "Added",
          render: (r) => (
            <span className="whitespace-nowrap text-xs text-ink/60">{fmtDate(r.createdAt)}</span>
          ),
        },
        { key: "active", label: "In use", kind: "bool" },
      ]}
      fields={[
        {
          key: "name",
          label: "File name",
          required: true,
          half: true,
          placeholder: "e.g. rohan-ekam-exterior.jpg",
        },
        { key: "tag", label: "Category", type: "select", options: TAGS, half: true },
        {
          key: "image",
          label: "Image",
          type: "image",
          help: "Upload a file or paste an existing image URL/path.",
        },
        { key: "alt", label: "Alt text", placeholder: "Describes the image for accessibility and SEO" },
        { key: "active", label: "Ready to use", type: "toggle", half: true },
        { key: "createdAt", label: "Added", displayOnly: true },
      ]}
    />
  );
}
