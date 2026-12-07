import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { A } from '@/lib/assets';
import { useLocationContext } from '@/contexts/LocationContext';
import { useSiteContent } from '@/contexts/SiteContentContext';
import dubaitabimage from '@/assets/images/binghatti-aquarise-3.webp';
import punetabimage from '@/assets/images/casagrand-caladium-4.jpg';

export default function ParallaxBand() {
  const { market, isPune } = useLocationContext();
  const { getBanners } = useSiteContent();
  const banner = getBanners(market, 'parallax')[0];

  const defaultBg = isPune ? punetabimage : dubaitabimage;
  const bgUrl = banner?.image ? A(banner.image) || defaultBg : defaultBg;

  return (
    <section
      className="band"
      style={{
        backgroundImage: `linear-gradient(90deg,rgba(12,12,13,.9),rgba(12,12,13,.45)),url(${bgUrl})`,
      }}
    >
      <div className="w">
        <small>
          {banner?.eyebrow || (isPune ? 'Every premier Pune address' : 'Every prime Dubai address')}
        </small>
        <h2>
          {banner?.title ||
            (isPune
              ? 'From Balewadi to Kharadi, we know the Pune market inside out'
              : 'From Business Bay to Palm Jebel Ali, we know the Dubai market inside out')}
        </h2>
        <p>
          {banner?.subtitle ||
            (isPune
              ? 'Years of dedicated experience across Pune’s luxury off-plan developments and commercial corridors, ensuring verified value and high appreciation.'
              : 'Years of combined market experience across off-plan and prime developments, so every recommendation is grounded in real value and high returns.')}
        </p>
        <Link className="btn gold" to={banner?.ctaLink || `/properties?market=${market}`}>
          {banner?.ctaLabel || (isPune ? 'Explore Pune properties' : 'Explore Dubai properties')}{' '}
          <ArrowRight size={16} />
        </Link>
      </div>
    </section>
  );
}
