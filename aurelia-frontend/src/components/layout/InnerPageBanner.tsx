import React from 'react';
import { A } from '@/lib/assets';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { useLocationContext } from '@/contexts/LocationContext';

interface Props {
  eyebrow?: string;
  title: string;
  sub?: string;
  img?: string;
  pos?: string;
  crumbs?: string[][];
  children?: React.ReactNode;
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
  const { isPune } = useLocationContext();
  const resolvedImg = img || (isPune ? 'godrej-river-crest-1.jpg' : 'burj-capital-1.jpeg');

  return (
    <section className="ph">
      <img
        className="ph-bg"
        src={A(resolvedImg)}
        alt=""
        aria-hidden="true"
        style={{ objectPosition: pos }}
      />
      <div className="w">
        {crumbs && <Breadcrumbs items={crumbs} />}
        {eyebrow && <small>{eyebrow}</small>}
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
        {children}
      </div>
    </section>
  );
}