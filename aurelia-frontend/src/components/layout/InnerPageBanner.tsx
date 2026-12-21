import React from 'react';
import { useLocation } from 'react-router-dom';
import { A } from '@/lib/assets';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { useLocationContext } from '@/contexts/LocationContext';
import { useSiteContent } from '@/contexts/SiteContentContext';

interface Props {
  eyebrow?: string;
  title: string;
  sub?: string;
  img?: string;
  pos?: string;
  crumbs?: string[][];
  children?: React.ReactNode;
}

function normalizeRoute(route: string | undefined): string {
  if (!route) return '';
  const trimmed = route.trim().replace(/\/+$/, '');
  return trimmed || '/';
}

export default function InnerPageBanner({
  eyebrow,
  title,
  sub,
  img,
  pos = 'center',
  crumbs,
  children,
}: Props) {
  const { market, isPune } = useLocationContext();
  const { pathname } = useLocation();
  const { loaded, getBanners } = useSiteContent();

  const currentRoute = normalizeRoute(pathname);
  const cmsBanner = loaded.banners
    ? getBanners(market, 'inner').find((b) => normalizeRoute(b.pageKey) === currentRoute)
    : undefined;

  const resolvedImg =
    cmsBanner?.image || img || (isPune ? 'godrej-river-crest-1.jpg' : 'burj-capital-1.jpeg');
  const resolvedVideo = cmsBanner?.video
    ? /^https?:\/\//i.test(cmsBanner.video)
      ? cmsBanner.video
      : A(cmsBanner.video) || cmsBanner.video
    : '';
  const resolvedEyebrow = cmsBanner?.eyebrow ?? eyebrow;
  const resolvedTitle = cmsBanner?.title ?? title;
  const resolvedSub = cmsBanner?.subtitle ?? sub;

  return (
    <section className="ph">
      {resolvedVideo ? (
        <video
          key={resolvedVideo}
          className="ph-bg"
          src={resolvedVideo}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
          style={{ objectPosition: pos }}
        />
      ) : (
        <img
          key={resolvedImg}
          className="ph-bg"
          src={A(resolvedImg)}
          alt=""
          aria-hidden="true"
          style={{ objectPosition: pos }}
        />
      )}
      <div className="w">
        {crumbs && <Breadcrumbs items={crumbs} />}
        {resolvedEyebrow && <small>{resolvedEyebrow}</small>}
        <h1>{resolvedTitle}</h1>
        {resolvedSub && <p>{resolvedSub}</p>}
        {children}
      </div>
    </section>
  );
}