import { FormEvent, ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Download,
  ImagePlus,
  X,
  Eye,
  Copy,
  LayoutGrid,
  Rows3,
  ChevronLeft,
  ChevronRight,
  PlayCircle,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Lock,
  Globe,
  EyeOff,
  Loader2,
  FolderOpen,
} from "lucide-react";
import { inMarket, Row } from "../api/store";
import { canEdit, getToken, login, session } from "../api/auth";
import {
  CmsApiError,
  cmsCreate,
  cmsDeleteUpload,
  cmsList,
  cmsLogActivity,
  cmsRemove,
  cmsRemoveAllEnquiries,
  cmsRemoveMany,
  cmsUpdate,
  cmsUploadImage,
  resolveAssetUrl,
} from "../api/cms";
import { useMarket, MARKETS } from "../lib/market";
import { cn, fmtDate, fmtDateTime } from "../lib/utils";
import PackagesEditor from "./PackagesEditor";
import { Badge, Button, Card, Confirm, Drawer, Empty, inputCls, PageHeader, Toggle } from "./ui";

export type Field = {
  key: string;
  label: string;
  type?:
    | "text"
    | "textarea"
    | "number"
    | "select"
    | "image"
    | "gallery"
    | "tags"
    | "date"
    | "time"
    | "toggle"
    | "plan"
    | "url"
    | "email"
    | "tel"
    | "video"
    | "videos";
  options?: string[];
  required?: boolean;
  placeholder?: string;
  help?: string;
  half?: boolean;
  default?: any;
  /** Shown in the detail view only — never rendered in the edit form. */
  displayOnly?: boolean;
};

/** One entry of a `videos` field: a YouTube link or a directly uploaded/linked file. */
export type VideoEntry = { kind: "youtube" | "mp4"; url: string };

export function ytVideoId(raw: string): string | null {
  const v = String(raw || "").trim();
  const m = v.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
  if (m) return m[1];
  return /^[\w-]{11}$/.test(v) ? v : null;
}

/** Coerce any stored shape (strings, objects, legacy `video` urls) into VideoEntry[]. */
export function normalizeVideos(value: unknown): VideoEntry[] {
  if (!Array.isArray(value)) return [];
  const out: VideoEntry[] = [];
  for (const item of value) {
    const raw =
      typeof item === "string" ? item : String((item as any)?.url || (item as any)?.src || (item as any)?.id || "");
    if (!raw) continue;
    const kind: VideoEntry["kind"] =
      (item as any)?.kind === "youtube" || (item as any)?.kind === "mp4"
        ? ((item as any).kind as VideoEntry["kind"])
        : ytVideoId(raw)
        ? "youtube"
        : "mp4";
    if (!out.some((v) => v.url === raw)) out.push({ kind, url: raw });
  }
  return out;
}

export const cityField = (both = false): Field => ({
  key: "city",
  label: "Market",
  type: "select",
  options: both ? ["Both", "Pune", "Dubai"] : ["Pune", "Dubai"],
  half: true,
});
export const cityCol: Column = {
  key: "city",
  label: "Market",
  kind: "badge",
  tones: { Pune: "gold", Dubai: "blue", Both: "gray" },
};

export type Column = {
  key: string;
  label: string;
  kind?: "image" | "badge" | "bool" | "text" | "video";
  tones?: Record<string, string>;
  render?: (r: Row) => ReactNode;
};

type Props = {
  storeKey: string;
  title: string;
  subtitle?: string;
  singular: string;
  fields: Field[];
  columns: Column[];
  searchKeys: string[];
  filterKey?: string;
  allowDeleteAll?: boolean;
  publishable?: boolean;
};

const PUBLISHABLE_KEYS = new Set([
  "banners",
  "projects",
  "properties",
  "blog",
  "team",
  "testimonials",
  "services",
  "stats",
  "offices",
  "socials",
  "seo",
  "faqs",
  "developers",
  "pages",
]);

const UPLOAD_TAG_BY_STORE: Record<string, string> = {
  banners: "Hero",
  properties: "Property",
  projects: "Project",
  team: "Team",
  blog: "Blog",
  testimonials: "Testimonial",
};

const INPUT = cn(
  inputCls,
  "dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder-slate-500 focus:ring-2 focus:ring-gold/20"
);
const ICON_BTN =
  "rounded-lg p-2 text-slate-600 transition-all duration-200 hover:scale-110 hover:bg-gold/15 hover:text-gold-dark dark:text-slate-300 dark:hover:text-gold-light";
const ICON_BTN_DANGER =
  "rounded-lg p-2 text-red-600 transition-all duration-200 hover:scale-110 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10";
const MUTED = "text-slate-400 dark:text-slate-500";

function ImageField({
  value,
  onChange,
  storeKey,
  onUploadError,
}: {
  value?: string;
  onChange: (v: string) => void;
  storeKey: string;
  onUploadError?: (msg: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryItems, setLibraryItems] = useState<Row[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);

  const previewUrl = resolveAssetUrl(value, storeKey === "developers" ? "developer" : "image");

  const openLibrary = async () => {
    setLibraryOpen(true);
    setLibraryLoading(true);
    try {
      const items = await cmsList("media");
      setLibraryItems(items.filter((m) => m.image));
    } catch {
      setLibraryItems([]);
    } finally {
      setLibraryLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <div className="grid h-20 w-28 shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-gold/50 bg-white dark:border-gold/40 dark:bg-slate-800">
          {previewUrl ? (
            <img src={previewUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImagePlus className="text-gold/60" />
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:-translate-y-0.5 hover:border-gold hover:text-gold-dark dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:text-gold-light">
            {uploading ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />}
            {uploading ? "Uploading…" : "Upload image"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploading}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                setUploading(true);
                try {
                  const res = await cmsUploadImage(f, {
                    tag: UPLOAD_TAG_BY_STORE[storeKey] || "Other",
                    registerMedia: storeKey !== "media",
                  });
                  onChange(res.url);
                } catch (err) {
                  onUploadError?.(err instanceof Error ? err.message : "Image upload failed.");
                } finally {
                  setUploading(false);
                }
              }}
            />
          </label>
          {storeKey !== "media" && (
            <button
              type="button"
              onClick={openLibrary}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:border-gold hover:text-gold-dark dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <FolderOpen size={14} /> Media Library
            </button>
          )}
          {value && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400"
            >
              <X size={12} /> Remove
            </button>
          )}
        </div>
      </div>
      <input
        className={INPUT}
        placeholder="or paste an image URL / asset filename (e.g. rohan-ekam-1.jpg or /uploads/...)"
        value={value?.startsWith("data:") ? "" : value || ""}
        onChange={(e) => onChange(e.target.value)}
      />

      {libraryOpen && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span>Select from uploaded Media Library</span>
            <button type="button" onClick={() => setLibraryOpen(false)} className="text-slate-500 hover:text-slate-800">
              <X size={14} />
            </button>
          </div>
          {libraryLoading ? (
            <p className="py-4 text-center text-xs text-slate-500">Loading media…</p>
          ) : libraryItems.length === 0 ? (
            <p className="py-3 text-center text-xs text-slate-500">No uploaded media files yet.</p>
          ) : (
            <div className="grid max-h-48 grid-cols-4 gap-2 overflow-y-auto">
              {libraryItems.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onChange(m.image);
                    setLibraryOpen(false);
                  }}
                  className="group overflow-hidden rounded-lg border border-slate-200 bg-white text-left hover:border-gold dark:border-slate-700 dark:bg-slate-900"
                >
                  <img
                    src={resolveAssetUrl(m.image)}
                    alt={m.alt || m.name}
                    className="h-14 w-full object-cover"
                  />
                  <div className="truncate px-1.5 py-1 text-[10px] text-slate-600 dark:text-slate-300">
                    {m.name}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function GalleryField({
  value,
  onChange,
  storeKey,
  onUploadError,
}: {
  value?: string[];
  onChange: (v: string[]) => void;
  storeKey: string;
  onUploadError?: (msg: string) => void;
}) {
  const [urlInput, setUrlInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const imgs = Array.isArray(value) ? value.filter(Boolean) : [];
  const kind = storeKey === "developers" ? "developer" : "image";

  const addUrl = () => {
    const clean = urlInput.trim();
    if (clean && !imgs.includes(clean)) onChange([...imgs, clean]);
    setUrlInput("");
  };

  return (
    <div className="space-y-2.5">
      {imgs.length > 0 && (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {imgs.map((src, idx) => (
            <div
              key={`${src}-${idx}`}
              className="group relative overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
            >
              <img src={resolveAssetUrl(src, kind)} alt="" className="h-16 w-full object-cover" />
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => onChange(imgs.filter((_, i) => i !== idx))}
                className="absolute right-1 top-1 rounded-full bg-black/70 p-0.5 text-white opacity-90 hover:bg-red-600"
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:border-gold hover:text-gold-dark dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
          {uploading ? <Loader2 size={13} className="animate-spin" /> : <ImagePlus size={13} />}
          {uploading ? "Uploading…" : "Add photo(s)"}
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            disabled={uploading}
            onChange={async (e) => {
              const files = Array.from(e.target.files || []);
              e.target.value = "";
              if (!files.length) return;
              setUploading(true);
              try {
                const uploaded: string[] = [];
                for (const file of files) {
                  // eslint-disable-next-line no-await-in-loop
                  const res = await cmsUploadImage(file, {
                    tag: UPLOAD_TAG_BY_STORE[storeKey] || "Other",
                    registerMedia: true,
                  });
                  uploaded.push(res.url);
                }
                onChange([...imgs, ...uploaded]);
              } catch (err) {
                onUploadError?.(err instanceof Error ? err.message : "Gallery upload failed.");
              } finally {
                setUploading(false);
              }
            }}
          />
        </label>
        <div className="flex flex-1 gap-2 min-w-[200px]">
          <input
            className={INPUT}
            placeholder="or add filename / image URL"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addUrl();
              }
            }}
          />
          <Button type="button" variant="outline" onClick={addUrl}>
            Add
          </Button>
        </div>
      </div>
    </div>
  );
}

function VideosField({
  value,
  onChange,
  storeKey,
  onUploadError,
}: {
  value?: unknown;
  onChange: (v: VideoEntry[]) => void;
  storeKey: string;
  onUploadError?: (msg: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const videos = normalizeVideos(value);

  const addUrl = () => {
    const clean = urlInput.trim();
    if (clean) {
      const kind: VideoEntry["kind"] = ytVideoId(clean) ? "youtube" : "mp4";
      if (!videos.some((v) => v.url === clean)) onChange([...videos, { kind, url: clean }]);
    }
    setUrlInput("");
  };

  const removeAt = (idx: number) => onChange(videos.filter((_, i) => i !== idx));

  return (
    <div className="space-y-2.5">
      {videos.length > 0 && (
        <div className="space-y-2">
          {videos.map((v, idx) => {
            const ytId = v.kind === "youtube" ? ytVideoId(v.url) : null;
            return (
              <div
                key={`${v.url}-${idx}`}
                className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800/70"
              >
                <div className="h-16 w-28 shrink-0 overflow-hidden rounded-lg bg-black">
                  {ytId ? (
                    <img
                      src={`https://img.youtube.com/vi/${ytId}/hqdefault.jpg`}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <video
                      src={resolveAssetUrl(v.url)}
                      preload="metadata"
                      muted
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {v.kind === "youtube" ? "YouTube video" : "Video file"}
                  </p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{v.url}</p>
                  {!ytId && (
                    <video
                      src={resolveAssetUrl(v.url)}
                      controls
                      preload="metadata"
                      className="mt-1 max-h-24 w-full rounded-lg bg-black"
                    />
                  )}
                </div>
                <button
                  type="button"
                  aria-label="Remove video"
                  onClick={() => removeAt(idx)}
                  className="rounded-full p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                >
                  <X size={14} />
                </button>
              </div>
            );
          })}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:border-gold hover:text-gold-dark dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
          {uploading ? <Loader2 size={13} className="animate-spin" /> : <PlayCircle size={13} />}
          {uploading ? "Uploading…" : "Upload video"}
          <input
            type="file"
            accept="video/*"
            className="hidden"
            disabled={uploading}
            onChange={async (e) => {
              const files = Array.from(e.target.files || []);
              e.target.value = "";
              if (!files.length) return;
              setUploading(true);
              try {
                const uploaded: VideoEntry[] = [];
                for (const file of files) {
                  // eslint-disable-next-line no-await-in-loop
                  const res = await cmsUploadImage(file, {
                    tag: UPLOAD_TAG_BY_STORE[storeKey] || "Other",
                    registerMedia: true,
                  });
                  uploaded.push({ kind: "mp4", url: res.url });
                }
                onChange([...videos, ...uploaded.filter((u) => !videos.some((v) => v.url === u.url))]);
              } catch (err) {
                onUploadError?.(err instanceof Error ? err.message : "Video upload failed.");
              } finally {
                setUploading(false);
              }
            }}
          />
        </label>
        <div className="flex min-w-[220px] flex-1 gap-2">
          <input
            className={INPUT}
            placeholder="or paste a YouTube link / MP4 URL"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addUrl();
              }
            }}
          />
          <Button type="button" variant="outline" onClick={addUrl}>
            Add
          </Button>
        </div>
      </div>
    </div>
  );
}

function VideoField({
  value,
  onChange,
  storeKey,
  onUploadError,
  placeholder,
}: {
  value?: string;
  onChange: (v: string) => void;
  storeKey: string;
  onUploadError?: (msg: string) => void;
  placeholder?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const raw = String(value || "").trim();
  const previewUrl = resolveAssetUrl(raw);

  return (
    <div className="space-y-2">
      {raw && (
        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="h-20 w-36 shrink-0 overflow-hidden rounded-lg bg-black">
            <video
              key={previewUrl}
              src={previewUrl}
              controls
              muted
              playsInline
              preload="metadata"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
              Current banner video
            </p>
            <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">{raw}</p>
            <button
              type="button"
              onClick={() => onChange("")}
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400"
            >
              <X size={12} /> Remove video
            </button>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:-translate-y-0.5 hover:border-gold hover:text-gold-dark dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:text-gold-light">
          {uploading ? <Loader2 size={14} className="animate-spin" /> : <PlayCircle size={14} />}
          {uploading ? "Uploading video…" : raw ? "Replace video" : "Upload video"}
          <input
            type="file"
            accept="video/mp4,video/webm,video/ogg,video/*"
            className="hidden"
            disabled={uploading}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setUploading(true);
              try {
                const res = await cmsUploadImage(file, {
                  tag: UPLOAD_TAG_BY_STORE[storeKey] || "Other",
                  registerMedia: true,
                });
                onChange(res.url);
              } catch (err) {
                onUploadError?.(err instanceof Error ? err.message : "Video upload failed.");
              } finally {
                setUploading(false);
              }
            }}
          />
        </label>
      </div>
      <input
        type="text"
        className={INPUT}
        placeholder={
          placeholder || "or paste a video URL / filename (e.g. /uploads/... or https://...)"
        }
        value={raw}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function TagsField({ value, onChange }: { value?: string[]; onChange: (v: string[]) => void }) {
  const [t, setT] = useState("");
  const tags = value ?? [];
  const add = () => {
    const v = t.trim();
    if (v && !tags.includes(v)) onChange([...tags, v]);
    setT("");
  };
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {tags.map((x) => (
          <span
            key={x}
            className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-1 text-xs font-semibold text-gold-dark dark:bg-gold/20 dark:text-gold-light"
          >
            {x}
            <button
              type="button"
              aria-label={`Remove ${x}`}
              onClick={() => onChange(tags.filter((y) => y !== x))}
            >
              <X size={12} />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          className={INPUT}
          placeholder="Type and press Enter"
          value={t}
          onChange={(e) => setT(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <Button type="button" variant="outline" onClick={add}>
          Add
        </Button>
      </div>
    </div>
  );
}

function Control({
  f,
  v,
  set,
  storeKey,
  onUploadError,
}: {
  f: Field;
  v: any;
  set: (x: any) => void;
  storeKey: string;
  onUploadError?: (msg: string) => void;
}) {
  switch (f.type) {
    case "textarea":
      return (
        <textarea
          rows={4}
          className={INPUT}
          placeholder={f.placeholder}
          value={v ?? ""}
          onChange={(e) => set(e.target.value)}
        />
      );
    case "select":
      return (
        <select className={INPUT} value={v ?? ""} onChange={(e) => set(e.target.value)}>
          {f.options?.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      );
    case "image":
      return (
        <ImageField value={v} onChange={set} storeKey={storeKey} onUploadError={onUploadError} />
      );
    case "gallery":
      return (
        <GalleryField value={v} onChange={set} storeKey={storeKey} onUploadError={onUploadError} />
      );
    case "videos":
      return (
        <VideosField value={v} onChange={set} storeKey={storeKey} onUploadError={onUploadError} />
      );
    case "video":
      return (
        <VideoField
          value={v}
          onChange={set}
          storeKey={storeKey}
          onUploadError={onUploadError}
          placeholder={f.placeholder}
        />
      );
    case "tags":
      return <TagsField value={v} onChange={set} />;
    case "toggle":
      return <Toggle checked={!!v} onChange={set} label={v ? "Yes" : "No"} />;
    case "plan":
      return <PackagesEditor value={v ?? []} onChange={set} />;
    case "number":
      return (
        <input
          type="number"
          className={INPUT}
          placeholder={f.placeholder}
          value={v ?? ""}
          onChange={(e) => set(e.target.value === "" ? "" : Number(e.target.value))}
        />
      );
    default:
      return (
        <input
          type={f.type ?? "text"}
          className={INPUT}
          placeholder={f.placeholder}
          value={v ?? ""}
          onChange={(e) => set(e.target.value)}
        />
      );
  }
}

export default function CrudPage({
  storeKey,
  title,
  subtitle,
  singular,
  fields,
  columns,
  searchKeys,
  filterKey,
  allowDeleteAll,
  publishable: publishableProp,
}: Props) {
  const { market } = useMarket();
  const editable = canEdit();
  const isPublishable = publishableProp ?? PUBLISHABLE_KEYS.has(storeKey);

  const [hasAuth, setHasAuth] = useState<boolean>(() => Boolean(getToken()));
  const [authEmail, setAuthEmail] = useState<string>(() => session()?.email || "");
  const [authPw, setAuthPw] = useState("");
  const [authErr, setAuthErr] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const [all, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadErr, setLoadErr] = useState("");
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState<"All" | "Published" | "Draft">("All");
  const [editing, setEditing] = useState<Row | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [del, setDel] = useState<Row | null>(null);
  const [delAll, setDelAll] = useState(false);
  const [err, setErr] = useState("");
  const [viewing, setViewing] = useState<Row | null>(null);
  const [sel, setSel] = useState<string[]>([]);
  const [delSel, setDelSel] = useState(false);
  const [page, setPage] = useState(1);
  const [layout, setLayout] = useState<"table" | "cards">("table");
  const [searchParams, setSearchParams] = useSearchParams();
  const PER = 10;

  // Deep link used by bell notifications: /section?open=<record id>
  const openParam = searchParams.get("open");

  const hasImage = columns.some((c) => c.kind === "image");
  const hasExplicitPublishCol = columns.some((c) => c.key === "status" && c.tones?.Published);
  const assetKind = storeKey === "developers" ? "developer" : "image";

  const notify = useCallback((kind: "ok" | "err", text: string) => {
    setToast({ kind, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const fetchRows = useCallback(async () => {
    if (!getToken()) {
      setHasAuth(false);
      return;
    }
    setLoading(true);
    setLoadErr("");
    try {
      const data = await cmsList(storeKey);
      setRows(data);
      setHasAuth(true);
    } catch (e) {
      if (e instanceof CmsApiError && e.status === 401) {
        setHasAuth(false);
        return;
      }
      setLoadErr(e instanceof Error ? e.message : `Failed to load ${title.toLowerCase()}.`);
    } finally {
      setLoading(false);
    }
  }, [storeKey, title]);

  useEffect(() => {
    if (hasAuth) fetchRows();
  }, [hasAuth, fetchRows]);

  // Open the record a notification points at (then clear the query param).
  useEffect(() => {
    if (!openParam || !all.length) return;
    const target = all.find((r) => r.id === openParam);
    if (target) setViewing(target);
    const next = new URLSearchParams(searchParams);
    next.delete("open");
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openParam, all]);

  useEffect(() => {
    setPage(1);
    setSel([]);
    setFilter("All");
    setStatusFilter("All");
    setQ("");
  }, [market, storeKey]);

  const handleReauth = async (e: FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    setAuthBusy(true);
    setAuthErr("");
    try {
      const ok = await login(authEmail.trim(), authPw);
      if (!ok || !getToken()) {
        setAuthErr("Invalid credentials or backend unavailable.");
        return;
      }
      setAuthPw("");
      setHasAuth(true);
    } finally {
      setAuthBusy(false);
    }
  };

  const rows = useMemo(() => inMarket(all, market), [all, market]);

  const activityType: Record<string, string> = {
    properties: "property",
    projects: "project",
    enquiries: "enquiry",
    siteVisits: "visit",
    clients: "lead",
    team: "team",
    developers: "content",
    pages: "content",
    adminUsers: "system",
    subscribers: "system",
    emailLogs: "system",
    media: "content",
  };
  const labelOf = (r: Row) =>
    String(
      r.name ?? r.title ?? r.question ?? r.client ?? r.platform ?? r.page ?? r.email ?? r.id
    );
  const log = (
    action: "created" | "updated" | "deleted" | "duplicated" | "toggled" | "published" | "unpublished",
    r: Row
  ) => cmsLogActivity(action, labelOf(r), activityType[storeKey] ?? "content");

  const blank = () =>
    Object.fromEntries(
      fields.map((f) => [
        f.key,
        f.default ??
          (f.key === "city" && f.options?.includes(market)
            ? market
            : f.key === "currency"
            ? MARKETS[market].currency
            : f.type === "toggle"
            ? true
            : f.type === "tags" || f.type === "plan" || f.type === "videos"
            ? []
            : f.type === "select"
            ? f.options?.[0] ?? ""
            : ""),
      ])
    ) as Row;

  const filterOpts = useMemo(() => {
    const f = fields.find((x) => x.key === filterKey);
    return f?.options ? ["All", ...f.options] : [];
  }, [fields, filterKey]);

  const shown = rows.filter((r) => {
    if (filterKey && filter !== "All" && r[filterKey] !== filter) return false;
    if (isPublishable && statusFilter !== "All") {
      const effectiveStatus = r.status === "Draft" || r.active === false ? "Draft" : "Published";
      if (effectiveStatus !== statusFilter) return false;
    }
    if (!q.trim()) return true;
    const ql = q.toLowerCase();
    return searchKeys.some((k) => String(r[k] ?? "").toLowerCase().includes(ql));
  });

  const pages = Math.max(1, Math.ceil(shown.length / PER));
  const cur = Math.min(page, pages);
  const pageRows = shown.slice((cur - 1) * PER, cur * PER);
  const allOnPage = pageRows.length > 0 && pageRows.every((r) => sel.includes(r.id));
  const toggleAll = () =>
    setSel(
      allOnPage
        ? sel.filter((id) => !pageRows.some((r) => r.id === id))
        : [...new Set([...sel, ...pageRows.map((r) => r.id)])]
    );
  const toggleOne = (id: string) =>
    setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);

  const duplicate = async (r: Row) => {
    try {
      const { id, createdAt, updatedAt, ...d } = r;
      const k0 = columns.find((c) => c.kind !== "image")?.key || columns[0]?.key;
      const copyPayload: Omit<Row, "id"> = {
        ...d,
        ...(k0 && typeof d[k0] === "string" && d[k0] ? { [k0]: `${d[k0]} (copy)` } : {}),
      };
      if (isPublishable) {
        copyPayload.status = "Draft";
        copyPayload.active = false;
      }
      const created = await cmsCreate(storeKey, copyPayload);
      setRows((prev) => [created, ...prev]);
      log("duplicated", created);
      notify("ok", `${singular} duplicated as Draft.`);
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Could not duplicate record.");
    }
  };

  const flipBool = async (r: Row, key: string) => {
    try {
      const nextVal = !r[key];
      const patch: Partial<Row> = { [key]: nextVal };
      if (key === "active" && isPublishable) {
        patch.status = nextVal ? "Published" : "Draft";
      }
      const updated = await cmsUpdate(storeKey, r.id, patch);
      setRows((prev) => prev.map((x) => (x.id === r.id ? updated : x)));
      log("toggled", updated);
      notify("ok", `${singular} updated.`);
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Could not update status.");
    }
  };

  const togglePublish = async (r: Row) => {
    const currentlyPublished = r.status !== "Draft" && r.active !== false;
    const nextStatus = currentlyPublished ? "Draft" : "Published";
    try {
      const updated = await cmsUpdate(storeKey, r.id, {
        status: nextStatus,
        active: nextStatus === "Published",
      });
      setRows((prev) => prev.map((x) => (x.id === r.id ? updated : x)));
      log(nextStatus === "Published" ? "published" : "unpublished", updated);
      notify(
        "ok",
        nextStatus === "Published"
          ? `${singular} published to website.`
          : `${singular} unpublished (saved as Draft).`
      );
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Could not update publish status.");
    }
  };

  const openNew = () => {
    const initial = blank();
    if (isPublishable && !initial.status) {
      initial.status = "Draft";
      initial.active = false;
    }
    setEditing(initial);
    setIsNew(true);
    setErr("");
  };

  const openEdit = (r: Row) => {
    const next: Row = { ...r };
    // Forms with a `videos` list also sync the legacy single `video` url so
    // existing records keep their video when opened for editing.
    if (fields.some((f) => f.type === "videos")) {
      const seeded =
        Array.isArray(next.videos) && next.videos.length
          ? next.videos
          : typeof next.video === "string" && next.video
          ? [next.video]
          : [];
      next.videos = normalizeVideos(seeded);
    }
    setEditing(next);
    setIsNew(false);
    setErr("");
  };

  const submitWithStatus = async (overrideStatus?: "Draft" | "Published") => {
    if (!editing || saving) return;
    const missing = fields.find(
      (f) => f.required && (editing[f.key] === "" || editing[f.key] == null)
    );
    if (missing) {
      setErr(`${missing.label} is required.`);
      return;
    }

    setSaving(true);
    setErr("");
    try {
      const payload = { ...editing };
      if (isPublishable && overrideStatus) {
        payload.status = overrideStatus;
        payload.active = overrideStatus === "Published";
      } else if (isPublishable && payload.status) {
        payload.active = payload.status === "Published";
      }
      // Keep the legacy single `video` field in sync with the videos list so
      // removed videos don't reappear on the website.
      if (fields.some((f) => f.type === "videos")) {
        payload.videos = normalizeVideos(payload.videos);
        payload.video = payload.videos.find((v: VideoEntry) => v.kind === "mp4")?.url || "";
      }

      if (isNew) {
        const { id, createdAt, updatedAt, ...data } = payload;
        const created = await cmsCreate(storeKey, data);
        setRows((prev) => [created, ...prev]);
        log(overrideStatus === "Published" ? "published" : "created", created);
        notify(
          "ok",
          overrideStatus === "Published"
            ? `${singular} saved and published.`
            : overrideStatus === "Draft"
            ? `${singular} saved as Draft.`
            : `${singular} created.`
        );
      } else {
        const updated = await cmsUpdate(storeKey, editing.id, payload);
        setRows((prev) => prev.map((x) => (x.id === editing.id ? updated : x)));
        log(overrideStatus === "Published" ? "published" : "updated", updated);
        notify(
          "ok",
          overrideStatus === "Published"
            ? `${singular} updated and published.`
            : overrideStatus === "Draft"
            ? `${singular} saved as Draft.`
            : `${singular} saved.`
        );
      }
      setEditing(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not save changes to MongoDB.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOne = async () => {
    if (!del) return;
    const target = del;
    setDel(null);
    try {
      await cmsRemove(storeKey, target.id);
      if (storeKey === "media" && typeof target.image === "string" && target.image.startsWith("/uploads/")) {
        await cmsDeleteUpload(target.image).catch(() => {});
      }
      setRows((prev) => prev.filter((x) => x.id !== target.id));
      setSel((prev) => prev.filter((x) => x !== target.id));
      log("deleted", target);
      notify("ok", `${singular} deleted from database.`);
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Could not delete record.");
    }
  };

  const handleDeleteSelected = async () => {
    const ids = [...sel];
    setDelSel(false);
    if (!ids.length) return;
    try {
      const removedRows = rows.filter((r) => ids.includes(r.id));
      await cmsRemoveMany(storeKey, ids);
      if (storeKey === "media") {
        await Promise.all(
          removedRows
            .filter((r) => typeof r.image === "string" && r.image.startsWith("/uploads/"))
            .map((r) => cmsDeleteUpload(r.image).catch(() => {}))
        );
      }
      const idSet = new Set(ids);
      setRows((prev) => prev.filter((x) => !idSet.has(x.id)));
      removedRows.forEach((r) => log("deleted", r));
      setSel([]);
      notify("ok", `${ids.length} ${singular.toLowerCase()}(s) deleted.`);
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Could not delete selected records.");
    }
  };

  const handleDeleteAll = async () => {
    setDelAll(false);
    try {
      if (storeKey === "enquiries") {
        await cmsRemoveAllEnquiries(market);
        setRows((prev) => prev.filter((r) => r.city !== market && r.market !== market));
      } else {
        const ids = rows.map((r) => r.id);
        await cmsRemoveMany(storeKey, ids);
        const idSet = new Set(ids);
        setRows((prev) => prev.filter((r) => !idSet.has(r.id)));
      }
      rows.forEach((r) => log("deleted", r));
      setSel([]);
      notify("ok", `Cleared ${market} ${title.toLowerCase()}.`);
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Could not delete records.");
    }
  };

  const exportCsv = () => {
    const keys = fields
      .filter(
        (f) =>
          f.type !== "image" && f.type !== "gallery" && f.type !== "plan" && f.type !== "videos"
      )
      .map((f) => f.key);
    const esc = (x: any) =>
      `"${String(Array.isArray(x) ? x.join("; ") : x ?? "").replace(/"/g, '""')}"`;
    const csv = [keys.join(","), ...shown.map((r) => keys.map((k) => esc(r[k])).join(","))].join(
      "\n"
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `${storeKey}.csv`;
    a.click();
  };

  const cell = (c: Column, r: Row) => {
    if (c.render) return c.render(r);
    const v = r[c.key];
    if (c.kind === "image") {
      const src = resolveAssetUrl(v, assetKind);
      return src ? (
        <img
          src={src}
          alt=""
          className="h-12 w-16 rounded-lg object-cover shadow-sm ring-1 ring-slate-200 dark:ring-slate-700"
        />
      ) : (
        <div className="h-12 w-16 rounded-lg bg-slate-100 dark:bg-slate-800" />
      );
    }
    if (c.kind === "video")
      return v ? (
        <a
          href={resolveAssetUrl(v)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-lg bg-gold/10 px-2.5 py-1 text-xs font-semibold text-gold-dark transition-colors hover:bg-gold/20 dark:bg-gold/15 dark:text-gold-light"
        >
          <PlayCircle size={13} /> Watch
        </a>
      ) : (
        <span className={MUTED}>—</span>
      );
    if (c.kind === "bool")
      return editable ? (
        <button
          type="button"
          title="Click to switch"
          onClick={() => flipBool(r, c.key)}
          className="transition-transform hover:scale-105"
        >
          <Badge tone={v ? "green" : "gray"}>{v ? "Live" : "Hidden"}</Badge>
        </button>
      ) : (
        <Badge tone={v ? "green" : "gray"}>{v ? "Live" : "Hidden"}</Badge>
      );
    if (c.kind === "badge")
      return v ? <Badge tone={c.tones?.[v] ?? "gray"}>{v}</Badge> : null;
    return (
      <span
        className={cn(
          "line-clamp-2 text-slate-700 dark:text-slate-200",
          c.key === columns[0].key && "font-semibold text-slate-900 dark:text-slate-50"
        )}
      >
        {Array.isArray(v) ? v.join(", ") : v}
      </span>
    );
  };

  const firstText = columns.find((c) => c.kind !== "image") || columns[0];
  const badgeCols = columns.filter((c) => c.kind === "badge");
  const imgCol = columns.find((c) => c.kind === "image");

  if (!hasAuth) {
    return (
      <div className="rise">
        <PageHeader title={title} subtitle={subtitle} />
        <Card className="mx-auto max-w-md p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-gold/15 p-2.5 text-gold-dark dark:text-gold-light">
              <Lock size={20} />
            </div>
            <div>
              <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">
                Verify Admin Session
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Sign in with your Aurelia backend admin account to manage MongoDB {title.toLowerCase()}.
              </p>
            </div>
          </div>
          <form onSubmit={handleReauth} className="mt-5 space-y-4">
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
              Admin Email
              <input
                type="email"
                required
                className={`${inputCls} mt-1`}
                value={authEmail}
                onChange={(e) => {
                  setAuthEmail(e.target.value);
                  setAuthErr("");
                }}
              />
            </label>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
              Password
              <input
                type="password"
                required
                className={`${inputCls} mt-1`}
                value={authPw}
                onChange={(e) => {
                  setAuthPw(e.target.value);
                  setAuthErr("");
                }}
              />
            </label>
            {authErr && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/15 dark:text-red-300">
                {authErr}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={authBusy}>
              {authBusy ? "Authenticating…" : `Connect ${title}`}
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="rise">
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          <>
            <Button variant="outline" onClick={fetchRows} disabled={loading}>
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh
            </Button>
            <Button variant="outline" onClick={exportCsv}>
              <Download size={16} /> Export CSV
            </Button>
            {editable && allowDeleteAll && rows.length > 0 && (
              <Button
                variant="outline"
                className="!text-red-600 dark:!text-red-400"
                onClick={() => setDelAll(true)}
              >
                <Trash2 size={16} /> Delete all
              </Button>
            )}
            {editable && (
              <Button onClick={openNew}>
                <Plus size={16} /> Add {singular.toLowerCase()}
              </Button>
            )}
          </>
        }
      />

      {toast && (
        <div
          className={cn(
            "mb-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm shadow-sm",
            toast.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200"
              : "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-200"
          )}
        >
          <div className="flex items-center gap-2">
            {toast.kind === "ok" ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
            <span>{toast.text}</span>
          </div>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss">
            <X size={15} />
          </button>
        </div>
      )}

      {loadErr && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-200">
          <span>{loadErr}</span>
          <Button variant="outline" onClick={fetchRows}>
            Retry
          </Button>
        </div>
      )}

      <Card className="relative overflow-hidden border border-slate-200/80 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <span className="pointer-events-none absolute inset-x-0 top-0 z-10 h-1 bg-gradient-to-r from-gold via-gold-light to-lagoon" />
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-gradient-to-b from-white to-sand/60 p-4 pt-5 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900/60">
          <div className="relative min-w-[220px] flex-1">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
            />
            <input
              className={cn(INPUT, "pl-9")}
              placeholder={`Search ${title.toLowerCase()}…`}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
          </div>

          {isPublishable && filterKey !== "status" && (
            <div className="flex flex-wrap gap-1.5">
              {(["All", "Published", "Draft"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setStatusFilter(s);
                    setPage(1);
                  }}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-semibold ring-1 transition-all",
                    statusFilter === s
                      ? "bg-emerald-600 text-white ring-emerald-600 shadow-sm"
                      : "bg-white text-slate-700 ring-slate-200 hover:ring-gold dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700"
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {filterOpts.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {filterOpts.map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => {
                    setFilter(o);
                    setPage(1);
                  }}
                  className={cn(
                    "rounded-full px-3.5 py-1 text-xs font-semibold ring-1 transition-all duration-200 hover:-translate-y-0.5",
                    filter === o
                      ? "bg-ink text-white shadow-md ring-ink dark:bg-gold dark:text-ink dark:ring-gold"
                      : "bg-white text-slate-700 ring-slate-200 hover:ring-gold dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700 dark:hover:ring-gold"
                  )}
                >
                  {o}
                </button>
              ))}
            </div>
          )}

          {hasImage && (
            <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800">
              <button
                aria-label="Table view"
                type="button"
                onClick={() => setLayout("table")}
                className={cn(
                  "rounded-md p-1.5 transition-colors",
                  layout === "table"
                    ? "bg-ink text-white dark:bg-gold dark:text-ink"
                    : "text-slate-600 dark:text-slate-300"
                )}
              >
                <Rows3 size={16} />
              </button>
              <button
                aria-label="Card view"
                type="button"
                onClick={() => setLayout("cards")}
                className={cn(
                  "rounded-md p-1.5 transition-colors",
                  layout === "cards"
                    ? "bg-ink text-white dark:bg-gold dark:text-ink"
                    : "text-slate-600 dark:text-slate-300"
                )}
              >
                <LayoutGrid size={16} />
              </button>
            </div>
          )}
        </div>

        {sel.length > 0 && (
          <div className="flex items-center justify-between bg-gold/10 px-4 py-2 text-sm text-slate-800 dark:bg-gold/15 dark:text-slate-100">
            <span className="font-semibold">{sel.length} selected</span>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setSel([])}>
                Clear
              </Button>
              {editable && (
                <Button variant="danger" onClick={() => setDelSel(true)}>
                  <Trash2 size={15} /> Delete selected
                </Button>
              )}
            </div>
          </div>
        )}

        {loading && all.length === 0 ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-slate-500 dark:text-slate-400">
            <Loader2 size={18} className="animate-spin text-gold" />
            <span>Loading {title.toLowerCase()} from MongoDB…</span>
          </div>
        ) : shown.length === 0 ? (
          <Empty
            title={rows.length ? "No matches" : `No ${title.toLowerCase()} in ${market} yet`}
            text={
              rows.length
                ? "Try a different search or filter."
                : `Add your first ${singular.toLowerCase()} and it will save directly to MongoDB.`
            }
            action={
              !rows.length &&
              editable && (
                <Button onClick={openNew}>
                  <Plus size={16} /> Add {singular.toLowerCase()}
                </Button>
              )
            }
          />
        ) : layout === "cards" && hasImage ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {pageRows.map((r) => {
              const isPublished = r.status !== "Draft" && r.active !== false;
              const imgSrc = imgCol ? resolveAssetUrl(r[imgCol.key], assetKind) : "";
              return (
                <div
                  key={r.id}
                  className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-gold/50 hover:shadow-xl dark:border-slate-800 dark:bg-slate-900 dark:hover:border-gold/40"
                >
                  <div className="relative h-40 overflow-hidden bg-sand-2 dark:bg-slate-800">
                    {imgSrc ? (
                      <img
                        src={imgSrc}
                        alt=""
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                    ) : (
                      <div className="grid h-full place-items-center text-slate-300 dark:text-slate-600">
                        <ImagePlus size={32} />
                      </div>
                    )}
                    <span className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/40 to-transparent" />
                    <input
                      type="checkbox"
                      aria-label="Select"
                      checked={sel.includes(r.id)}
                      onChange={() => toggleOne(r.id)}
                      className="absolute left-3 top-3 h-4 w-4 accent-[#B8903A]"
                    />
                    {isPublishable && (
                      <span className="absolute right-3 top-3">
                        <Badge tone={isPublished ? "green" : "gray"}>
                          {isPublished ? "Published" : "Draft"}
                        </Badge>
                      </span>
                    )}
                  </div>
                  <div className="p-4">
                    <div className="font-display text-xl font-semibold leading-tight text-slate-900 dark:text-slate-50">
                      {r[firstText.key] || "Untitled"}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {badgeCols.map(
                        (c) =>
                          r[c.key] && (
                            <Badge key={c.key} tone={c.tones?.[r[c.key]] ?? "gray"}>
                              {r[c.key]}
                            </Badge>
                          )
                      )}
                    </div>
                    <div className="mt-3 flex justify-end gap-1 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <button aria-label="View" onClick={() => setViewing(r)} className={ICON_BTN}>
                        <Eye size={16} />
                      </button>
                      {editable && (
                        <>
                          {isPublishable && (
                            <button
                              aria-label={isPublished ? "Unpublish" : "Publish"}
                              title={isPublished ? "Unpublish (move to Draft)" : "Publish to website"}
                              onClick={() => togglePublish(r)}
                              className={ICON_BTN}
                            >
                              {isPublished ? <EyeOff size={16} /> : <Globe size={16} />}
                            </button>
                          )}
                          <button
                            aria-label="Edit"
                            onClick={() => openEdit(r)}
                            className={ICON_BTN}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            aria-label="Duplicate"
                            onClick={() => duplicate(r)}
                            className={ICON_BTN}
                          >
                            <Copy size={16} />
                          </button>
                          <button
                            aria-label="Delete"
                            onClick={() => setDel(r)}
                            className={ICON_BTN_DANGER}
                          >
                            <Trash2 size={16} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm text-slate-700 dark:text-slate-200">
              <thead className="bg-sand-2/60 text-xs font-bold uppercase tracking-wider text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                <tr>
                  <th className="w-10 px-4 py-3.5">
                    <input
                      type="checkbox"
                      aria-label="Select all"
                      checked={allOnPage}
                      onChange={toggleAll}
                      className="h-4 w-4 accent-[#B8903A]"
                    />
                  </th>
                  {columns.map((c) => (
                    <th key={c.key} className="px-4 py-3.5">
                      {c.label}
                    </th>
                  ))}
                  {isPublishable && !hasExplicitPublishCol && (
                    <th className="px-4 py-3.5">Publish</th>
                  )}
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {pageRows.map((r) => {
                  const isPublished = r.status !== "Draft" && r.active !== false;
                  return (
                    <tr
                      key={r.id}
                      className={cn(
                        "transition-colors hover:bg-gold/5 dark:hover:bg-gold/10",
                        sel.includes(r.id) && "bg-gold/10 dark:bg-gold/15"
                      )}
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label="Select row"
                          checked={sel.includes(r.id)}
                          onChange={() => toggleOne(r.id)}
                          className="h-4 w-4 accent-[#B8903A]"
                        />
                      </td>
                      {columns.map((c) => (
                        <td key={c.key} className="max-w-[260px] px-4 py-3 align-middle">
                          {cell(c, r)}
                        </td>
                      ))}
                      {isPublishable && !hasExplicitPublishCol && (
                        <td className="px-4 py-3 align-middle">
                          {editable ? (
                            <button
                              type="button"
                              onClick={() => togglePublish(r)}
                              title={isPublished ? "Click to unpublish" : "Click to publish"}
                              className="transition-transform hover:scale-105"
                            >
                              <Badge tone={isPublished ? "green" : "gray"}>
                                {isPublished ? "Published" : "Draft"}
                              </Badge>
                            </button>
                          ) : (
                            <Badge tone={isPublished ? "green" : "gray"}>
                              {isPublished ? "Published" : "Draft"}
                            </Badge>
                          )}
                        </td>
                      )}
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-0.5">
                          <button
                            aria-label="View"
                            title="View"
                            onClick={() => setViewing(r)}
                            className={ICON_BTN}
                          >
                            <Eye size={16} />
                          </button>
                          {editable && (
                            <>
                              {isPublishable && (
                                <button
                                  aria-label={isPublished ? "Unpublish" : "Publish"}
                                  title={
                                    isPublished ? "Unpublish (hide from website)" : "Publish to website"
                                  }
                                  onClick={() => togglePublish(r)}
                                  className={ICON_BTN}
                                >
                                  {isPublished ? <EyeOff size={16} /> : <Globe size={16} />}
                                </button>
                              )}
                              <button
                                aria-label="Edit"
                                title="Edit"
                                onClick={() => openEdit(r)}
                                className={ICON_BTN}
                              >
                                <Pencil size={16} />
                              </button>
                              <button
                                aria-label="Duplicate"
                                title="Duplicate"
                                onClick={() => duplicate(r)}
                                className={ICON_BTN}
                              >
                                <Copy size={16} />
                              </button>
                              <button
                                aria-label="Delete"
                                title="Delete"
                                onClick={() => setDel(r)}
                                className={ICON_BTN_DANGER}
                              >
                                <Trash2 size={16} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/60 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          <span>
            Showing {pageRows.length} of {shown.length}
            {shown.length !== rows.length && ` (${rows.length} total)`}
          </span>
          {pages > 1 && (
            <div className="flex items-center gap-1">
              <button
                aria-label="Previous page"
                disabled={cur === 1}
                onClick={() => setPage(cur - 1)}
                className="rounded-md p-1.5 text-slate-700 transition-colors hover:bg-gold/15 disabled:opacity-30 dark:text-slate-200"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="rounded-full bg-gold/15 px-3 py-0.5 font-bold text-gold-dark dark:bg-gold/20 dark:text-gold-light">
                {cur} / {pages}
              </span>
              <button
                aria-label="Next page"
                disabled={cur === pages}
                onClick={() => setPage(cur + 1)}
                className="rounded-md p-1.5 text-slate-700 transition-colors hover:bg-gold/15 disabled:opacity-30 dark:text-slate-200"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      </Card>

      <Drawer
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={`${singular} details`}
        footer={
          <>
            <Button variant="outline" onClick={() => setViewing(null)}>
              Close
            </Button>
            {editable && viewing && (
              <Button
                onClick={() => {
                  openEdit(viewing);
                  setViewing(null);
                }}
              >
                <Pencil size={15} /> Edit
              </Button>
            )}
          </>
        }
      >
        {viewing && (
          <dl className="space-y-4">
            {isPublishable && (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Website Status
                </span>
                <Badge
                  tone={viewing.status !== "Draft" && viewing.active !== false ? "green" : "gray"}
                >
                  {viewing.status !== "Draft" && viewing.active !== false ? "Published" : "Draft"}
                </Badge>
              </div>
            )}
            {fields.map((f) => {
              const v =
                f.type === "videos"
                  ? normalizeVideos(
                      Array.isArray(viewing.videos) && viewing.videos.length
                        ? viewing.videos
                        : viewing.video
                    )
                  : viewing[f.key];
              const isDate = f.key === "createdAt" || f.type === "date";
              return (
                <div
                  key={f.key}
                  className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition-colors hover:border-gold/40 dark:border-slate-800 dark:bg-slate-900"
                >
                  <dt className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {f.label}
                  </dt>
                  <dd className="mt-1 text-sm text-slate-800 dark:text-slate-100">
                    {f.type === "image" ? (
                      v ? (
                        <img
                          src={resolveAssetUrl(v, assetKind)}
                          alt=""
                          className="max-h-48 rounded-lg object-cover"
                        />
                      ) : (
                        <span className={MUTED}>No image</span>
                      )
                    ) : f.type === "gallery" ? (
                      Array.isArray(v) && v.length ? (
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {v.map((imgUrl: string, idx: number) => (
                            <img
                              key={`${imgUrl}-${idx}`}
                              src={resolveAssetUrl(imgUrl, assetKind)}
                              alt=""
                              className="h-20 w-full rounded-lg object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                            />
                          ))}
                        </div>
                      ) : (
                        <span className={MUTED}>No gallery photos</span>
                      )
                    ) : f.type === "video" ? (
                      v ? (
                        <video
                          src={resolveAssetUrl(v)}
                          controls
                          className="max-h-56 w-full rounded-lg bg-black"
                        />
                      ) : (
                        <span className={MUTED}>No video</span>
                      )
                    ) : f.type === "videos" ? (
                      normalizeVideos(v).length ? (
                        <div className="space-y-2">
                          {normalizeVideos(v).map((vid, idx) => {
                            const ytId = vid.kind === "youtube" ? ytVideoId(vid.url) : null;
                            return ytId ? (
                              <a
                                key={`${vid.url}-${idx}`}
                                href={vid.url}
                                target="_blank"
                                rel="noreferrer"
                                className="block overflow-hidden rounded-lg"
                              >
                                <img
                                  src={`https://img.youtube.com/vi/${ytId}/hqdefault.jpg`}
                                  alt=""
                                  className="max-h-40 w-full object-cover"
                                />
                              </a>
                            ) : (
                              <video
                                key={`${vid.url}-${idx}`}
                                src={resolveAssetUrl(vid.url)}
                                controls
                                className="max-h-56 w-full rounded-lg bg-black"
                              />
                            );
                          })}
                        </div>
                      ) : (
                        <span className={MUTED}>No videos</span>
                      )
                    ) : f.type === "toggle" ? (
                      <Badge tone={v ? "green" : "gray"}>{v ? "Yes" : "No"}</Badge>
                    ) : f.type === "tags" ? (
                      (v ?? []).length ? (
                        <div className="flex flex-wrap gap-1.5">
                          {v.map((t: string) => (
                            <Badge key={t} tone="gold">
                              {t}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className={MUTED}>None</span>
                      )
                    ) : f.type === "plan" ? (
                      (v ?? []).length ? (
                        <ul className="space-y-1">
                          {v.map((p: any, i: number) => (
                            <li key={i} className="flex justify-between gap-3">
                              <span>{p.label}</span>
                              <span className="font-semibold">
                                {p.percent}
                                {p.percent && "%"}{" "}
                                <span className="font-normal text-slate-500 dark:text-slate-400">
                                  {p.when}
                                </span>
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className={MUTED}>None</span>
                      )
                    ) : f.type === "url" && v ? (
                      <a
                        href={v}
                        target="_blank"
                        rel="noreferrer"
                        className="break-all font-semibold text-gold-dark underline dark:text-gold-light"
                      >
                        {v}
                      </a>
                    ) : v !== "" && v != null ? (
                      <span className="whitespace-pre-wrap">
                        {isDate && f.displayOnly
                          ? f.key === "createdAt"
                            ? fmtDateTime(String(v))
                            : fmtDate(String(v))
                          : String(v)}
                      </span>
                    ) : (
                      <span className={MUTED}>—</span>
                    )}
                  </dd>
                </div>
              );
            })}
            {viewing.fields &&
              typeof viewing.fields === "object" &&
              !Array.isArray(viewing.fields) &&
              Object.keys(viewing.fields).length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition-colors hover:border-gold/40 dark:border-slate-800 dark:bg-slate-900">
                  <dt className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Submitted form data
                  </dt>
                  <dd className="mt-2 space-y-1.5">
                    {Object.entries(viewing.fields as Record<string, unknown>).map(([k, v]) => (
                      <div key={k} className="flex items-start justify-between gap-3 text-sm">
                        <span className="shrink-0 font-semibold text-slate-600 dark:text-slate-300">
                          {k}
                        </span>
                        <span className="break-words text-right text-slate-800 dark:text-slate-100">
                          {String(v)}
                        </span>
                      </div>
                    ))}
                  </dd>
                </div>
              )}
          </dl>
        )}
      </Drawer>

      <Drawer
        open={!!editing}
        onClose={() => !saving && setEditing(null)}
        title={`${isNew ? "Add" : "Edit"} ${singular.toLowerCase()}`}
        footer={
          <>
            <Button variant="outline" disabled={saving} onClick={() => setEditing(null)}>
              Cancel
            </Button>
            {isPublishable ? (
              <>
                <Button
                  variant="outline"
                  disabled={saving}
                  onClick={() => submitWithStatus("Draft")}
                >
                  {saving ? "Saving…" : "Save as Draft"}
                </Button>
                <Button disabled={saving} onClick={() => submitWithStatus("Published")}>
                  <Globe size={15} />
                  {saving ? "Publishing…" : "Save & Publish"}
                </Button>
              </>
            ) : (
              <Button disabled={saving} onClick={() => submitWithStatus()}>
                {saving
                  ? "Saving…"
                  : isNew
                  ? `Add ${singular.toLowerCase()}`
                  : "Save changes"}
              </Button>
            )}
          </>
        }
      >
        {editing && (
          <div className="grid grid-cols-2 gap-x-4 gap-y-4">
            {fields
              .filter((f) => !f.displayOnly)
              .map((f) => (
                <label
                  key={f.key}
                  className={cn("block", f.half ? "col-span-1" : "col-span-2")}
                >
                  <span className="mb-1 block text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {f.label}
                    {f.required && (
                      <span className="text-red-600 dark:text-red-400"> *</span>
                    )}
                  </span>
                  <Control
                    f={f}
                    v={editing[f.key]}
                    storeKey={storeKey}
                    onUploadError={(msg) => setErr(msg)}
                    set={(x) => setEditing({ ...editing, [f.key]: x })}
                  />
                  {f.help && (
                    <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                      {f.help}
                    </span>
                  )}
                </label>
              ))}
            {err && (
              <p className="col-span-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
                {err}
              </p>
            )}
          </div>
        )}
      </Drawer>

      <Confirm
        open={!!del}
        title={`Delete this ${singular.toLowerCase()}?`}
        text="This removes it permanently from MongoDB. It cannot be undone."
        confirmLabel="Delete"
        onCancel={() => setDel(null)}
        onConfirm={handleDeleteOne}
      />
      <Confirm
        open={delSel}
        title={`Delete ${sel.length} selected?`}
        text="These records will be removed permanently from MongoDB."
        confirmLabel="Delete selected"
        onCancel={() => setDelSel(false)}
        onConfirm={handleDeleteSelected}
      />
      <Confirm
        open={delAll}
        title={`Delete all ${market} ${title.toLowerCase()}?`}
        text={`All ${rows.length} ${market} records will be removed permanently from MongoDB. The other market is not touched.`}
        confirmLabel="Delete all"
        onCancel={() => setDelAll(false)}
        onConfirm={handleDeleteAll}
      />
    </div>
  );
}
