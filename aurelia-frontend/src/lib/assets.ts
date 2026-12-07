const BASE = (
  (import.meta.env.VITE_API_URL as string | undefined) || ''
).replace(/\/$/, '');

// Resolves image/video file names (e.g. "p1.jpg") to bundled URLs from src/assets/images.
const files = import.meta.glob('../assets/images/*.{jpg,jpeg,png,webp,svg,mp4}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const devLogoFiles = import.meta.glob('../assets/developer-partners/*.{jpg,jpeg,png,webp,svg}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

export const A = (name: string | null | undefined): string => {
  if (!name) return '';
  const raw = String(name).trim();
  if (!raw) return '';
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('data:') || raw.startsWith('blob:')) {
    return raw;
  }
  if (raw.startsWith('/uploads/') || raw.startsWith('/site-assets/')) {
    return BASE ? `${BASE}${raw}` : raw;
  }
  const bundled = files[`../assets/images/${raw}`] || devLogoFiles[`../assets/developer-partners/${raw}`];
  if (bundled) return bundled;
  if (raw.startsWith('/')) return raw;
  return BASE ? `${BASE}/site-assets/images/${encodeURIComponent(raw).replace(/%20/g, ' ')}` : '';
};

export const D = (name: string | null | undefined): string => {
  if (!name) return '';
  const raw = String(name).trim();
  if (!raw) return '';
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('data:') || raw.startsWith('blob:')) {
    return raw;
  }
  if (raw.startsWith('/uploads/') || raw.startsWith('/site-assets/')) {
    return BASE ? `${BASE}${raw}` : raw;
  }
  const bundled = devLogoFiles[`../assets/developer-partners/${raw}`] || files[`../assets/images/${raw}`];
  if (bundled) return bundled;
  if (raw.startsWith('/')) return raw;
  return BASE
    ? `${BASE}/site-assets/developer-partners/${encodeURIComponent(raw).replace(/%20/g, ' ')}`
    : '';
};
