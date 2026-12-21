import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, Search, SlidersHorizontal } from 'lucide-react';
import { projects } from '@/data';
import type { Market } from '@/data/types';
import { A } from '@/lib/assets';
import { locationsFor } from '@/lib/listingFilters';
import { BUY_BANDS, PROPERTY_TYPES } from '@/lib/constants';
import { fmtAed } from '@/lib/utils';
import { useSlideshow } from '@/hooks/useSlideshow';
import { useLocationContext } from '@/contexts/LocationContext';
import { useSiteContent } from '@/contexts/SiteContentContext';

// Pune local hero video
import puneHeroupdated1 from '@/assets/images/pune-herosection-updated.mp4';

// Existing Dubai hero video slides – unchanged.
export const DUBAI_HERO_PROJECT_IDS = [
  'damac-lagoons',
  'ghaf-woods',
  'lumena-omniyat',
  'burj-binghatti-jacob-co',
];

const DUBAI_HERO_VIDEOS: Record<string, string> = {
  'damac-lagoons':
    'https://videos.ctfassets.net/zoq5l15g49wj/5lT6VSTCWBTxDrNH1bRnLp/db2c7d1ae4447797505fb35a13ade904/Damac_island_Hero_video_16X9.mp4',
  'ghaf-woods':
    'https://d4.maf.ae/videos/ghafwoodslibraries/default-video-library/261029-maf-lyra-4k-mini(1).mp4',
  'lumena-omniyat':
    'https://cdn.prod.website-files.com/64cd0df1806781d956403b26/651712fc5af65256949fa279_opus-hero-d-transcode.mp4',
  'burj-binghatti-jacob-co':
    'https://binghattiweb.imgix.net/hero-desktop-new-1.mp4',
};

// Pune hero slide – updated to just 1 project ID for the single video
export const PUNE_HERO_PROJECT_IDS = [
  'rohan-ekam',
];

const PUNE_HERO_VIDEOS: Record<string, string> = {
  'rohan-ekam': puneHeroupdated1,
};

/* ------------------------------------------------------------------ */
/* Mobile-only helpers (desktop keeps the native <select>)             */
/* ------------------------------------------------------------------ */

// True only on phones / small screens (<= 768px).
function useIsMobile() {
  const query = '(max-width: 768px)';
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(query).matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(query);
    const onChange = () => setIsMobile(mq.matches);
    onChange();
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else mq.addListener(onChange);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', onChange);
      else mq.removeListener(onChange);
    };
  }, []);

  return isMobile;
}

type MobileOption = { value: string; label: string };

// Compact dropdown: opens ABOVE the control, max 200px tall, scrolls inside,
// with an always-visible custom scrollbar on the right.
function MobileSelect({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: MobileOption[];
}) {
  const [open, setOpen] = useState(false);
  const [thumb, setThumb] = useState({ top: 0, height: 0, show: false });
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const current = options.find(o => o.value === value) ?? options[0];

  // Close when tapping outside.
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('touchstart', close);
    };
  }, [open]);

  // Position / size the custom scrollbar thumb.
  const updateThumb = () => {
    const el = listRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    if (scrollHeight <= clientHeight + 1) {
      setThumb(t => (t.show ? { top: 0, height: 0, show: false } : t));
      return;
    }
    const trackH = clientHeight - 12; // track has 6px gap top & bottom
    const height = Math.max(28, (clientHeight / scrollHeight) * trackH);
    const maxScroll = scrollHeight - clientHeight;
    const top = (scrollTop / maxScroll) * (trackH - height);
    setThumb({ top, height, show: true });
  };

  // Measure once the list is on screen.
  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(updateThumb);
    return () => cancelAnimationFrame(id);
  }, [open, options.length]);

  return (
    <div className="msel" ref={wrapRef}>
      <button
        type="button"
        className="msel-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={e => {
          e.preventDefault();
          setOpen(o => !o);
        }}
      >
        <div className="msel-val">{current?.label}</div>
        <ChevronDown size={14} className={'msel-ic' + (open ? ' open' : '')} />
      </button>

      {open && (
        <div className="msel-pop">
          <div className="msel-list" role="listbox" ref={listRef} onScroll={updateThumb}>
            {options.map(o => (
              <button
                key={o.value || '__any'}
                type="button"
                role="option"
                aria-selected={o.value === value}
                className={'msel-opt' + (o.value === value ? ' on' : '')}
                onClick={e => {
                  e.preventDefault();
                  onChange(o.value);
                  setOpen(false);
                }}
              >
                {o.label}
              </button>
            ))}
          </div>

          {thumb.show && (
            <div className="msel-track" aria-hidden="true">
              <div
                className="msel-thumb"
                style={{ height: thumb.height, transform: `translateY(${thumb.top}px)` }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const HAS_CMS_API = Boolean(
  ((import.meta.env.VITE_API_URL as string | undefined) || '').trim()
);

type HeroSlide = {
  key: string;
  market: Market;
  id: string;
  linkId: string;
  name: string;
  loc: string;
  img: string;
  video: string;
  videoSrc: string;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  ctaLink: string;
};

function resolveHeroVideoSrc(rawVideo: string): string {
  if (!rawVideo) return '';
  if (rawVideo === 'pune-herosection-updated.mp4') return puneHeroupdated1;
  if (/^https?:\/\//i.test(rawVideo)) return rawVideo;
  return A(rawVideo) || rawVideo;
}

export default function HeroSection() {
  const nav = useNavigate();
  const { market, isPune } = useLocationContext();
  const { loaded, getProjects, getBanners, getListings } = useSiteContent();
  const isMobile = useIsMobile();

  const awaitingCmsBanners = HAS_CMS_API && !loaded.banners;

  const buildSlidesForMarket = (m: Market): HeroSlide[] => {
    if (awaitingCmsBanners) return [];
    const mIsPune = m === 'Pune';
    const heroIds = mIsPune ? PUNE_HERO_PROJECT_IDS : DUBAI_HERO_PROJECT_IDS;
    const heroVideos = mIsPune ? PUNE_HERO_VIDEOS : DUBAI_HERO_VIDEOS;
    const mProjects = getProjects(m);
    const cmsHeroBanners = getBanners(m, 'hero');

    if (loaded.banners && cmsHeroBanners.length > 0) {
      return cmsHeroBanners.map((b) => {
        const linked = mProjects.find((p) => p.id === b.projectId);
        const video = b.video || '';
        return {
          key: `${m}-${b.id}`,
          market: m,
          id: b.id,
          linkId: b.projectId || linked?.id || b.id,
          name: b.ctaLabel || linked?.name || b.title || '',
          loc: linked?.loc || (mIsPune ? 'Pune, India' : 'Dubai, UAE'),
          img: b.image || linked?.img || '',
          video,
          videoSrc: resolveHeroVideoSrc(video),
          eyebrow: b.eyebrow,
          title: b.title,
          subtitle: b.subtitle,
          ctaLink:
            b.ctaLink ||
            (b.projectId ? `/exclusive-projects/${b.projectId}` : '/exclusive-projects'),
        };
      });
    }

    return heroIds
      .map((id) => mProjects.find((p) => p.id === id) || projects.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .map((p) => {
        const video = heroVideos[p.id] ?? '';
        return {
          key: `${m}-${p.id}`,
          market: m,
          id: p.id,
          linkId: p.id,
          name: p.name,
          loc: p.loc,
          img: p.img,
          video,
          videoSrc: resolveHeroVideoSrc(video),
          ctaLink: `/exclusive-projects/${p.id}`,
        };
      });
  };

  // Build slides for BOTH markets and keep their <video> elements mounted so
  // switching between Pune and Dubai is instant without remounting/rebuffering.
  const puneSlides = useMemo(
    () => buildSlidesForMarket('Pune'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [awaitingCmsBanners, loaded.banners, getProjects, getBanners]
  );
  const dubaiSlides = useMemo(
    () => buildSlidesForMarket('Dubai'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [awaitingCmsBanners, loaded.banners, getProjects, getBanners]
  );

  const slides = isPune ? puneSlides : dubaiSlides;
  const allSlides = useMemo(
    () => [...puneSlides, ...dubaiSlides],
    [puneSlides, dubaiSlides]
  );

  const [i, go] = useSlideshow(Math.max(slides.length, 1));
  const [f, setF] = useState({
    loc: '',
    type: '',
    min: '',
    max: '',
  });

  const [more, setMore] = useState(false);
  const [readyVideos, setReadyVideos] = useState<Record<string, boolean>>({});
  const [failedVideos, setFailedVideos] = useState<Record<string, boolean>>({});
  const bands = BUY_BANDS;
  const availableLocations = locationsFor(market, getListings(market));

  const prevSlideKeyRef = useRef<string>('');
  const prevMarketRef = useRef<Market>(market);

  // Reset slide and filters only when the market tab actually changes.
  useEffect(() => {
    if (prevMarketRef.current === market) return;
    prevMarketRef.current = market;
    go(0);
    setF({ loc: '', type: '', min: '', max: '' });
  }, [market, go]);

  // Clamp slide index if CMS banners shrink after delete.
  useEffect(() => {
    if (slides.length > 0 && i >= slides.length) {
      go(0);
    }
  }, [slides.length, i, go]);

  // Stable video refs keyed by slide.key so mobile/desktop resizes and market
  // switches never collide or destroy buffered video elements.
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});

  const activeSlide = slides[i] || slides[0];
  const activeKey = activeSlide?.key || '';

  // Play active video and pause inactive videos without unnecessary resets.
  useEffect(() => {
    const slideChanged = prevSlideKeyRef.current !== activeKey;
    prevSlideKeyRef.current = activeKey;

    Object.entries(videoRefs.current).forEach(([key, video]) => {
      if (!video) return;

      if (key === activeKey) {
        if (slideChanged && video.readyState >= 1 && video.ended) {
          video.currentTime = 0;
        }
        if (video.paused) {
          video.play().catch(() => { });
        }
      } else if (!video.paused) {
        video.pause();
      }
    });
  }, [activeKey, allSlides.length]);

  // Resume active video seamlessly when returning to the browser tab.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const activeVideo = activeKey ? videoRefs.current[activeKey] : null;
      if (activeVideo && activeVideo.paused) {
        activeVideo.play().catch(() => { });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [activeKey]);

  const markVideoReady = (src: string) => {
    setReadyVideos((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  const markVideoFailed = (src: string) => {
    setFailedVideos((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();

    const q = new URLSearchParams();
    q.set('market', market);

    Object.entries(f).forEach(([k, v]) => {
      if (v) q.set(k, v);
    });

    nav('/properties?' + q);
  };

  const currentSlide = slides[i] || slides[0];

  // Option lists for the mobile dropdowns (same data as the native selects).
  const locOptions: MobileOption[] = [
    { value: '', label: 'Any location' },
    ...availableLocations.map(l => ({ value: String(l), label: String(l) })),
  ];
  const typeOptions: MobileOption[] = [
    { value: '', label: 'Any type' },
    ...PROPERTY_TYPES.map(t => ({ value: String(t), label: String(t) })),
  ];
  const priceLabel = (o: number) =>
    isPune ? `₹ ${(o * 23 / 1e7).toFixed(1)} Cr` : fmtAed(o);
  const minOptions: MobileOption[] = [
    { value: '', label: 'No min' },
    ...bands.map(o => ({ value: String(o), label: priceLabel(o) })),
  ];
  const maxOptions: MobileOption[] = [
    { value: '', label: 'No max' },
    ...bands.map(o => ({ value: String(o), label: priceLabel(o) })),
  ];

  return (
    <section className="hero">
      {/* Mobile-only adjustments (desktop unaffected) */}
      <style>{`
        @media (max-width: 768px) {
          /* Dark gradient overlay so text is readable over the video */
          .hero .hs::after {
            content: '';
            position: absolute;
            inset: 0;
            background: linear-gradient(
              180deg,
              rgba(0, 0, 0, 0.55) 0%,
              rgba(0, 0, 0, 0.42) 40%,
              rgba(0, 0, 0, 0.65) 100%
            );
            pointer-events: none;
            z-index: 1;
          }

          /* Added left padding to align content properly and not touch the edges */
          .hero .hero-in {
            position: relative;
            z-index: 2;
            padding-left: 24px !important;
            padding-right: 24px !important;
          }

          /* Eyebrow */
          .hero .eyebrow {
            display: block;
            font-size: 11px;
            font-weight: 600;
            letter-spacing: 0.14em;
            line-height: 1.5;
            color: #e8c878;
            text-shadow: 0 1px 6px rgba(0, 0, 0, 0.6);
            margin-bottom: 10px;
          }

          /* Heading */
          .hero .hero-in h1 {
            font-size: clamp(28px, 8vw, 36px);
            line-height: 1.18;
            margin-bottom: 8px;
            text-shadow: 0 2px 12px rgba(0, 0, 0, 0.55);
          }

          /* Paragraph */
          .hero .hero-in > p {
            font-size: 14px;
            line-height: 1.6;
            color: rgba(255, 255, 255, 0.93);
            text-shadow: 0 1px 8px rgba(0, 0, 0, 0.6);
            margin-bottom: 14px;
          }

          /* Search card - ultra compact so the bg video stays visible */
          .hero .hsb {
            margin-top: 8px;
            border-radius: 12px;
            box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
            padding: 8px !important;
            /* Push the card lower (mobile only) */
            transform: translateY(40px);
          }

          /* 2-column grid: Location | Type, then Search | More filters */
          .hero .hsb-r {
            display: grid !important;
            grid-template-columns: 1fr 1fr !important;
            gap: 6px !important;
          }

          .hero .hsb-r label {
            margin: 0 !important;
            padding: 4px 8px !important;
            min-height: 0 !important;
            border-radius: 10px !important;
          }

          .hero .hsb-r label span {
            font-size: 10px !important;
            margin-bottom: 0 !important;
            line-height: 1.2;
          }

          .hero .hsb-r select {
            font-size: 12px !important;
            padding: 0 !important;
            height: 24px !important;
            min-height: 0 !important;
          }

          .hero .hsb-r .btn {
            grid-column: auto !important;
            width: 100% !important;
            height: 38px !important;
            padding: 0 8px !important;
            margin: 0 !important;
            font-size: 13px !important;
            border-radius: 10px !important;
          }

          .hero .hsb-r .mf {
            grid-column: auto !important;
            width: 100% !important;
            height: 38px !important;
            padding: 0 6px !important;
            margin: 0 !important;
            font-size: 12px !important;
            justify-content: center;
            white-space: nowrap;
          }

          /* More filters (Min / Max price) also side by side */
          .hero .hsb-m {
            display: grid !important;
            grid-template-columns: 1fr 1fr !important;
            gap: 6px !important;
            margin-top: 6px !important;
            padding-top: 6px !important;
          }

          .hero .hsb-m label {
            padding: 4px 8px !important;
          }

          .hero .hsb-m p {
            grid-column: 1 / -1;
            font-size: 11px !important;
            margin: 2px 0 0 !important;
          }

          /* ---------- Compact custom dropdown (mobile only) ---------- */
          .hero .hsb-r label,
          .hero .hsb-m label {
            position: relative;
          }

          .hero .msel {
            position: relative;
            width: 100%;
          }

          .hero .msel-btn {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 6px;
            width: 100%;
            height: 24px;
            padding: 0;
            margin: 0;
            border: 0;
            background: transparent;
            color: inherit;
            font: inherit;
            font-size: 12px;
            text-align: left;
            cursor: pointer;
            -webkit-tap-highlight-color: transparent;
          }

          .hero .msel-val {
            flex: 1;
            min-width: 0;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }

          .hero .msel-ic {
            flex-shrink: 0;
            transition: transform 0.2s ease;
          }

          .hero .msel-ic.open {
            transform: rotate(180deg);
          }

          /* Popup shell: opens ABOVE the control */
          .hero .msel-pop {
            position: absolute;
            left: -8px;
            right: -8px;
            bottom: calc(100% + 10px);
            background: #ffffff;
            color: #1a1a1a;
            border-radius: 12px;
            box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35);
            z-index: 60;
            overflow: hidden;
          }

          /* Scrollable list: max 200px, native scrollbar hidden (custom one is shown) */
          .hero .msel-list {
            max-height: 200px;
            overflow-y: auto;
            -webkit-overflow-scrolling: touch;
            overscroll-behavior: contain;
            padding: 4px 14px 4px 4px;
            scrollbar-width: none;
          }

          .hero .msel-list::-webkit-scrollbar {
            display: none;
          }

          /* Always-visible custom scrollbar on the right */
          .hero .msel-track {
            position: absolute;
            top: 6px;
            bottom: 6px;
            right: 3px;
            width: 5px;
            border-radius: 999px;
            background: rgba(184, 144, 58, 0.18);
            pointer-events: none;
          }

          .hero .msel-thumb {
            width: 100%;
            border-radius: 999px;
            background: linear-gradient(180deg, #d4aa55, #b8903a);
            box-shadow: 0 0 0 0.5px rgba(138, 106, 34, 0.4);
            will-change: transform;
          }

          .hero .msel-opt {
            display: block;
            width: 100%;
            padding: 9px 10px;
            border: 0;
            border-radius: 8px;
            background: transparent;
            color: inherit;
            font: inherit;
            font-size: 12.5px;
            line-height: 1.3;
            text-align: left;
            cursor: pointer;
            -webkit-tap-highlight-color: transparent;
          }

          .hero .msel-opt:active {
            background: rgba(184, 144, 58, 0.18);
          }

          .hero .msel-opt.on {
            background: rgba(184, 144, 58, 0.16);
            color: #8a6a22;
            font-weight: 700;
          }
        }
      `}</style>

      {allSlides.map((s) => {
        const isCurrent = s.key === activeKey;
        const isPrimaryForMarket =
          (s.market === 'Pune' && puneSlides[0]?.key === s.key) ||
          (s.market === 'Dubai' && dubaiSlides[0]?.key === s.key);
        const videoSrc = s.videoSrc;
        const hasActiveVideo = Boolean(videoSrc) && !failedVideos[videoSrc];
        const imgSrc = s.img ? A(s.img) : '';
        const isReady = hasActiveVideo && Boolean(readyVideos[videoSrc]);

        return (
          <div
            key={s.key}
            className={'hs' + (isCurrent ? ' on' : '')}
            style={
              !hasActiveVideo && imgSrc
                ? { backgroundImage: `url(${imgSrc})` }
                : undefined
            }
            aria-hidden="true"
          >
            {hasActiveVideo && (
              <video
                ref={el => {
                  videoRefs.current[s.key] = el;
                  if (el && el.readyState >= 2) {
                    markVideoReady(videoSrc);
                  }
                }}
                src={videoSrc}
                autoPlay={isCurrent}
                muted
                loop
                playsInline
                preload={isCurrent || isPrimaryForMarket ? 'auto' : 'metadata'}
                onLoadedData={() => markVideoReady(videoSrc)}
                onCanPlay={() => markVideoReady(videoSrc)}
                onPlaying={() => markVideoReady(videoSrc)}
                onError={() => markVideoFailed(videoSrc)}
                style={{
                  opacity: isReady ? 1 : 0,
                  transition: 'opacity 0.25s ease',
                  ...(s.market === 'Pune' ? { filter: 'none' } : undefined),
                }}
              />
            )}
          </div>
        );
      })}

      <div className="w hero-in">
        <small className="eyebrow">
          {currentSlide?.eyebrow ||
            (isPune
              ? 'Pune | India | Partner Developers'
              : 'Dubai | UAE | Partner Developers')}
        </small>

        <h1>
          {currentSlide?.title ? (
            currentSlide.title.split('\n').map((line, idx, arr) => (
              <React.Fragment key={idx}>
                {line}
                {idx < arr.length - 1 && <br />}
              </React.Fragment>
            ))
          ) : (
            <>
              Invest. Live. Grow.<br />
              {isPune ? 'Across Pune, India' : 'Across Dubai, UAE'}
            </>
          )}
        </h1>

        <p>
          {currentSlide?.subtitle ||
            (isPune
              ? 'Curated luxury properties from top builders for homebuyers and investors in Pune — managed from search to handover.'
              : 'Curated properties from top developers for homebuyers and investors in Dubai & the UAE — managed from search to handover.')}
        </p>

        <form className="hsb" onSubmit={submit}>
          <div className="hsb-r">
            <label>
              <span>Location</span>
              {isMobile ? (
                <MobileSelect
                  value={f.loc}
                  onChange={v => setF({ ...f, loc: v })}
                  options={locOptions}
                />
              ) : (
                <select
                  value={f.loc}
                  onChange={e =>
                    setF({ ...f, loc: e.target.value })
                  }
                >
                  <option value="">Any location</option>
                  {availableLocations.map(l => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              )}
            </label>

            <label>
              <span>Type</span>
              {isMobile ? (
                <MobileSelect
                  value={f.type}
                  onChange={v => setF({ ...f, type: v })}
                  options={typeOptions}
                />
              ) : (
                <select
                  value={f.type}
                  onChange={e =>
                    setF({ ...f, type: e.target.value })
                  }
                >
                  <option value="">Any type</option>
                  {PROPERTY_TYPES.map(t => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              )}
            </label>

            <button className="btn" type="submit">
              <Search size={16} /> Search
            </button>

            <button
              type="button"
              className="mf"
              onClick={() => setMore(!more)}
              aria-expanded={more}
            >
              <SlidersHorizontal size={15} /> More filters
            </button>
          </div>

          {more && (
            <div className="hsb-m">
              <label>
                <span>
                  {isPune ? 'Min price' : 'Min price (AED)'}
                </span>

                {isMobile ? (
                  <MobileSelect
                    value={f.min}
                    onChange={v => setF({ ...f, min: v })}
                    options={minOptions}
                  />
                ) : (
                  <select
                    value={f.min}
                    onChange={e =>
                      setF({ ...f, min: e.target.value })
                    }
                  >
                    <option value="">No min</option>

                    {bands.map(o => (
                      <option key={o} value={o}>
                        {isPune
                          ? `₹ ${(o * 23 / 1e7).toFixed(1)} Cr`
                          : fmtAed(o)}
                      </option>
                    ))}
                  </select>
                )}
              </label>

              <label>
                <span>
                  {isPune ? 'Max price' : 'Max price (AED)'}
                </span>

                {isMobile ? (
                  <MobileSelect
                    value={f.max}
                    onChange={v => setF({ ...f, max: v })}
                    options={maxOptions}
                  />
                ) : (
                  <select
                    value={f.max}
                    onChange={e =>
                      setF({ ...f, max: e.target.value })
                    }
                  >
                    <option value="">No max</option>

                    {bands.map(o => (
                      <option key={o} value={o}>
                        {isPune
                          ? `₹ ${(o * 23 / 1e7).toFixed(1)} Cr`
                          : fmtAed(o)}
                      </option>
                    ))}
                  </select>
                )}
              </label>

              <p>
                {isPune
                  ? 'Showing verified residential and commercial properties in Pune, India.'
                  : 'Showing verified freehold luxury properties in Dubai, UAE.'}
              </p>
            </div>
          )}
        </form>
      </div>

      {currentSlide && (
        <div className="hcap">
          <Link to={currentSlide.ctaLink || '/exclusive-projects/' + currentSlide.linkId}>
            <b>{currentSlide.name}</b>
            <span>{currentSlide.loc}</span>
          </Link>

          <div>
            {slides.map((s, k) => (
              <button
                key={s.id}
                className={k === i ? 'on' : ''}
                onClick={() => go(k)}
                aria-label={'Show ' + s.name}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}