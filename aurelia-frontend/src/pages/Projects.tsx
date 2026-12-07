import React from 'react';
import InnerPageBanner from '@/components/layout/InnerPageBanner';
import { ProjectCard } from '@/components/ProjectCard';
import { Reveal } from '@/components/ui/Reveal';
import { Seg } from '@/components/ui/Seg';
import { useLocationContext } from '@/contexts/LocationContext';
import { useSiteContent } from '@/contexts/SiteContentContext';
import godrejPropertiesLogo from '@/assets/developer-partners/godrej-properties.svg';
import vtpRealtyLogo from '@/assets/developer-partners/vtp-gold.png';
import koltePatilLogo from '@/assets/developer-partners/kolte-patil.jpg';
import panchshilLogo from '@/assets/developer-partners/panchshil.png';
import ltRealtyLogo from '@/assets/developer-partners/lt-realty.png';
import rohanBuildersLogo from '@/assets/developer-partners/rohan-builders.png';
import lodhaLogo from '@/assets/developer-partners/lodha.svg';
import kalpataruLogo from '@/assets/developer-partners/kalpataru.svg';


export default function Projects() {
  const { market, setMarket, isPune } = useLocationContext();
  const { getProjects } = useSiteContent();
  const list = getProjects(market);

  return (
    <>
      <InnerPageBanner
        eyebrow="Off-plan"
        title={isPune ? 'Exclusive Pune off-plan projects' : 'Exclusive Dubai off-plan projects'}
        sub={
          isPune
            ? 'Hand-picked off-plan and new launch developments in Pune, backed end-to-end by Aurelia.'
            : 'Hand-picked luxury off-plan developments in Dubai, backed end-to-end by Aurelia.'
        }
        img={isPune ? 'rohan-ekam-2.jpg' : 'lumena-omniyat-10.jpg'}
        pos={isPune ? 'center 45%' : 'center'}
        crumbs={[['Home', '/'], ['Off-Plan Projects']]}
      />

      <section className="w sec">
        <div className="tools">
          <Seg
            v={market}
            set={(v) => {
              const target = v === 'Dubai' ? 'Dubai' : 'Pune';
              setMarket(target);
            }}
            opts={[
              ['Pune', 'Pune Projects'],
              ['Dubai', 'Dubai Projects'],
            ]}
          />
          <span>{list.length} {isPune ? 'Pune' : 'Dubai'} projects</span>
        </div>

        <div className="grid g3">
          {list.map((p, k) => (
            <Reveal key={p.id} d={(k % 3) * 60}>
              <ProjectCard p={p} />
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}
