import React from 'react';
import { Gem, Handshake, TrendingUp, Headset } from 'lucide-react';
import { getWhyUs } from '@/data/journey';
import { A } from '@/lib/assets';
import { Reveal } from '@/components/ui/Reveal';
import { useLocationContext } from '@/contexts/LocationContext';
import { useSiteContent } from '@/contexts/SiteContentContext';

const ICONS = { Gem, Handshake, TrendingUp, Headset };

export default function WhyChooseUs() {
  const { market, isPune } = useLocationContext();
  const { getPageSection } = useSiteContent();
  const page = getPageSection('why-us', market);

  const items: [keyof typeof ICONS, string][] =
    page?.items && page.items.length
      ? page.items.map((it) => [
          ((it.icon && it.icon in ICONS ? it.icon : 'Gem') as keyof typeof ICONS),
          it.title || '',
        ])
      : getWhyUs(market);

  return (
    <Reveal className="w">
      <section className="why">
        <img src={A(page?.image || (isPune ? 'interior.jpg' : 'dubai2.jpg'))} alt="" />
        <div className="why-c">
          <small>{page?.eyebrow || 'Why choose Aurelia'}</small>
          <h2>
            {page?.title ||
              (isPune
                ? 'Your trusted property partner in Pune, India'
                : 'Your trusted property partner in Dubai, UAE')}
          </h2>
          <div className="why-g">
            {items.map(([ic, t]) => {
              const C = ICONS[ic] || Gem;
              return (
                <div key={t}>
                  <C size={28} />
                  {t}
                </div>
              );
            })}
          </div>
        </div>
        <img src={A(page?.secondaryImage || (isPune ? '24k-manor-1.jpg' : 'dubai1.jpg'))} alt="" />
      </section>
    </Reveal>
  );
}
