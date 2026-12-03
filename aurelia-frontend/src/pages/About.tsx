import React from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import InnerPageBanner from '@/components/layout/InnerPageBanner';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHead } from '@/components/ui/SectionHead';
import StatsSection from '@/components/home/StatsSection';
import { getDifferentiators, values } from '@/data/about';
import { A } from '@/lib/assets';
import { useLocationContext } from '@/contexts/LocationContext';

export default function About() {
  const { market, isPune } = useLocationContext();
  const diffs = getDifferentiators(market);

  return (
    <>
      <InnerPageBanner
        eyebrow="Who we are"
        title="Beyond Properties. Beyond Expectations."
        sub={
          isPune
            ? 'Aurelia is a premier real estate advisory firm serving Pune and Maharashtra.'
            : 'Aurelia is a premier real estate advisory firm serving Dubai and the UAE.'
        }
        img={isPune ? 'lodha-massimo-1.jpg' : '31-above-by-beyond-4.jpeg'}
        pos="center 55%"
        crumbs={[['Home', '/'], ['Who We Are']]}
      />

      <section className="w sec about">
        <Reveal>
          <img src={A(isPune ? 'office.jpg' : 'dubai3.jpg')} alt="Aurelia office" />
        </Reveal>

        <Reveal d={100}>
          <small className="eb">Our story</small>
          <h2>{isPune ? 'Pune Real Estate, Handled' : 'Dubai Real Estate, Handled'}</h2>
          <p>
            {isPune
              ? 'Aurelia was founded to bring institutional standards, complete transparency, and end-to-end guidance to Pune’s luxury residential and Grade-A commercial property market. We partner only with Pune’s top RERA-registered developers whose delivery track records we trust, guiding every client from first search to final possession and registration.'
              : 'Aurelia was founded to guide international and local buyers through Dubai’s dynamic property landscape with total clarity. We partner directly with Dubai’s leading master developers, ensuring direct developer pricing, government escrow protections, and seamless support from reservation to title deed handover.'}
          </p>
          <p>
            {isPune
              ? 'Whether you’re purchasing a home in Baner or Balewadi, investing in a commercial bare-shell office in Hinjewadi, or managing an NRI property portfolio, our promise is the same: we handle the process so you can focus on the outcome.'
              : 'Whether you’re acquiring an off-plan waterfront villa, expanding a high-yield residential portfolio, or applying for a UAE Golden Visa, our promise is the same: we handle the process so you can focus on the outcome.'}
          </p>
          <div className="vals">
            {values.map((v) => (
              <span key={v}>{v}</span>
            ))}
          </div>
          <div className="row">
            <Link className="btn" to="/team">
              Meet the team
            </Link>
            <Link className="btn-o" to="/contact-us">
              Get in touch
            </Link>
          </div>
        </Reveal>
      </section>

      <section className="w sec">
        <Reveal>
          <SectionHead
            eyebrow="What sets us apart"
            title={
              isPune
                ? 'Built to handle every stage of your Pune journey'
                : 'Built to handle every stage of your Dubai journey'
            }
          />
        </Reveal>

        <div className="sv sv4">
          {diffs.map(([t, x], k) => (
            <Reveal key={t} d={k * 60}>
              <div className="svc">
                <Check size={26} />
                <h3>{t}</h3>
                <p>{x}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <StatsSection />
    </>
  );
}