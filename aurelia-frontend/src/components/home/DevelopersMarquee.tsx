import React from 'react';
import { DeveloperLogo } from '@/components/DeveloperLogo';
import { Reveal } from '@/components/ui/Reveal';
import { useLocationContext } from '@/contexts/LocationContext';
import { useSiteContent } from '@/contexts/SiteContentContext';

// Pune (India) official developer brand logos
import godrejPropertiesLogo from '@/assets/developer-partners/godrej-properties.svg';
import vtpRealtyLogo from '@/assets/developer-partners/vtp-gold.png';
import koltePatilLogo from '@/assets/developer-partners/kolte-patil.jpg';
import panchshilLogo from '@/assets/developer-partners/panchshil.png';
import ltRealtyLogo from '@/assets/developer-partners/lt-realty.png';
import rohanBuildersLogo from '@/assets/developer-partners/rohan-builders.png';
import lodhaLogo from '@/assets/developer-partners/lodha.svg';
import kalpataruLogo from '@/assets/developer-partners/kalpataru.svg';

// Dubai official developer brand logos
import sobhaLogo from '@/assets/developer-partners/sobha.svg';
import emaarLogo from '@/assets/developer-partners/emaar.svg';
import damacLogo from '@/assets/developer-partners/damac.svg';
import binghattiLogo from '@/assets/developer-partners/binghatti.svg';
import omniyatLogo from '@/assets/developer-partners/omniyat.svg';
import nakheelLogo from '@/assets/developer-partners/nakheel.svg';
import danubePropertiesLogo from '@/assets/developer-partners/danube-properties.png';
import majidAlFuttaimLogo from '@/assets/developer-partners/majid-al-futtaim.png';

export const PUNE_DEVELOPER_LOGOS: Record<string, string> = {
  'Godrej Properties': godrejPropertiesLogo,
  'VTP Realty': vtpRealtyLogo,
  'Kolte-Patil': koltePatilLogo,
  Panchshil: panchshilLogo,
  'L&T Realty': ltRealtyLogo,
  'Rohan Builders': rohanBuildersLogo,
  Lodha: lodhaLogo,
  Kalpataru: kalpataruLogo,
};

export const DUBAI_DEVELOPER_LOGOS: Record<string, string> = {
  SOBHA: sobhaLogo,
  EMAAR: emaarLogo,
  DAMAC: damacLogo,
  Binghatti: binghattiLogo,
  Omniyat: omniyatLogo,
  Nakheel: nakheelLogo,
  'Danube Properties': danubePropertiesLogo,
  'Majid Al Futtaim': majidAlFuttaimLogo,
};

/* dark border around the developer partners box + uniform small logo size */
const STYLES = `
.partners.dev-border{
  border:2px solid #1a1a1a !important;
  border-radius:16px !important;
}
/* Pune size remains as reduced previously */
.partners.dev-border .mq-t img{
  width:100px !important;
  height:34px !important;
  min-width:100px !important;
  max-width:100px !important;
  max-height:34px !important;
  object-fit:contain !important;
  object-position:center !important;
  flex-shrink:0 !important;
}
/* Dubai size specific override */
.partners.dev-border .mq-t img[alt="SOBHA"],
.partners.dev-border .mq-t img[alt="EMAAR"],
.partners.dev-border .mq-t img[alt="DAMAC"],
.partners.dev-border .mq-t img[alt="Binghatti"],
.partners.dev-border .mq-t img[alt="Omniyat"],
.partners.dev-border .mq-t img[alt="Nakheel"],
.partners.dev-border .mq-t img[alt="Danube Properties"],
.partners.dev-border .mq-t img[alt="Majid Al Futtaim"] {
  width:80px !important;
  height:28px !important;
  min-width:80px !important;
  max-width:80px !important;
  max-height:28px !important;
}
@media (max-width:640px){
  .partners.dev-border .mq-t img{
    width:80px !important;
    height:28px !important;
    min-width:80px !important;
    max-width:80px !important;
    max-height:28px !important;
  }
  .partners.dev-border .mq-t img[alt="SOBHA"],
  .partners.dev-border .mq-t img[alt="EMAAR"],
  .partners.dev-border .mq-t img[alt="DAMAC"],
  .partners.dev-border .mq-t img[alt="Binghatti"],
  .partners.dev-border .mq-t img[alt="Omniyat"],
  .partners.dev-border .mq-t img[alt="Nakheel"],
  .partners.dev-border .mq-t img[alt="Danube Properties"],
  .partners.dev-border .mq-t img[alt="Majid Al Futtaim"] {
    width:64px !important;
    height:22px !important;
    min-width:64px !important;
    max-width:64px !important;
    max-height:22px !important;
  }
}
`;

export default function DevelopersMarquee() {
  const { market, isPune } = useLocationContext();
  const { getDevelopers } = useSiteContent();
  const devs = getDevelopers(market);
  const logoMap = isPune ? PUNE_DEVELOPER_LOGOS : DUBAI_DEVELOPER_LOGOS;

  return (
    <>
      <style>{STYLES}</style>
      <Reveal className="w partners dev-border">
        <h3>{isPune ? 'Our Pune developer partners' : 'Our Dubai developer partners'}</h3>
        <div className="mq">
          <div className="mq-t">
            {[...devs, ...devs].map((d, k) => {
              const src = !d.l || d.l.startsWith('d-') ? logoMap[d.n] : '';
              return src ? (
                <img key={k} src={src} alt={d.n} title={d.n} />
              ) : (
                <DeveloperLogo key={k} d={d} />
              );
            })}
          </div>
        </div>
      </Reveal>
    </>
  );
}