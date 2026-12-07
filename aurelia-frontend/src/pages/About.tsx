import React from 'react';
import { Link } from 'react-router-dom';
import { Check, MapPin } from 'lucide-react';
import InnerPageBanner from '@/components/layout/InnerPageBanner';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHead } from '@/components/ui/SectionHead';
import StatsSection from '@/components/home/StatsSection';
import { getDifferentiators, values as defaultValues } from '@/data/about';
import { A } from '@/lib/assets';
import { useLocationContext } from '@/contexts/LocationContext';
import { useSiteContent } from '@/contexts/SiteContentContext';
import puneAboutimg from '@/assets/images/kalpataru-blossoms-1.jpg';
import dubaiAboutimg from '@/assets/images/palm-jebel-ali-1.jpeg';

const aboutMediaCss = `
.about-media{
  position:relative;
  height:100%;
  min-height:420px;
  padding:0 14px 14px 0;
}
.about-media::before{
  content:"";
  position:absolute;
  top:18px;
  left:18px;
  right:0;
  bottom:0;
  border:1.5px solid #b08d45;
  border-radius:20px;
  opacity:.7;
  z-index:0;
  transition:transform .5s ease;
}
.about-media:hover::before{ transform:translate(4px,4px); }
.about-media-inner{
  position:relative;
  z-index:1;
  height:100%;
  min-height:406px;
  border-radius:18px;
  overflow:hidden;
  box-shadow:0 24px 50px -18px rgba(0,0,0,.4);
}
.about .about-media-inner img{
  width:100% !important;
  height:100% !important;
  min-height:406px;
  object-fit:cover;
  display:block;
  border-radius:0 !important;
  box-shadow:none !important;
  transform:scale(1);
  transition:transform 1.2s cubic-bezier(.2,.7,.2,1);
  animation:aboutImgFade .8s ease both;
}
.about-media:hover .about-media-inner img{ transform:scale(1.06); }
.about-media-inner::after{
  content:"";
  position:absolute;
  inset:0;
  background:linear-gradient(to top, rgba(0,0,0,.45), rgba(0,0,0,0) 45%);
  pointer-events:none;
}
.about-badge{
  position:absolute;
  left:18px;
  bottom:18px;
  z-index:2;
  display:flex;
  align-items:center;
  gap:10px;
  padding:10px 16px;
  color:#fff;
  font-size:13px;
  letter-spacing:.06em;
  border-radius:999px;
  background:rgba(20,16,10,.45);
  border:1px solid rgba(255,255,255,.25);
  backdrop-filter:blur(8px);
  -webkit-backdrop-filter:blur(8px);
}
.about-badge svg{ color:#d9b867; flex-shrink:0; }
@keyframes aboutImgFade{
  from{ opacity:0; transform:scale(1.04); }
  to{ opacity:1; transform:scale(1); }
}
@media (max-width:768px){
  .about-media{ min-height:300px; padding:0 10px 10px 0; }
  .about-media-inner,
  .about .about-media-inner img{ min-height:290px; }
}
`;

export default function About() {
  const { market, isPune } = useLocationContext();
  const { getPageSection } = useSiteContent();
  const page = getPageSection('about', market);
  const values = page?.values && page.values.length ? page.values : defaultValues;
  const diffs: [string, string][] =
    page?.items && page.items.length
      ? page.items.map((it) => [it.title || '', it.description || ''])
      : getDifferentiators(market);
  const storyImg = page?.image ? A(page.image) : isPune ? puneAboutimg : dubaiAboutimg;
  const paragraphs = page?.body
    ? page.body.split(/\n\s*\n/).filter(Boolean)
    : isPune
    ? [
        'Aurelia was founded to bring institutional standards, complete transparency, and end-to-end guidance to Pune’s luxury residential and Grade-A commercial property market. We partner only with Pune’s top RERA-registered developers whose delivery track records we trust, guiding every client from first search to final possession and registration.',
        'Whether you’re purchasing a home in Baner or Balewadi, investing in a commercial bare-shell office in Hinjewadi, or managing an NRI property portfolio, our promise is the same: we handle the process so you can focus on the outcome.',
      ]
    : [
        'Aurelia was founded to guide international and local buyers through Dubai’s dynamic property landscape with total clarity. We partner directly with Dubai’s leading master developers, ensuring direct developer pricing, government escrow protections, and seamless support from reservation to title deed handover.',
        'Whether you’re acquiring an off-plan waterfront villa, expanding a high-yield residential portfolio, or applying for a UAE Golden Visa, our promise is the same: we handle the process so you can focus on the outcome.',
      ];

  return (
    <>
      <style>{aboutMediaCss}</style>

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
          <div className="about-media">
            <div className="about-media-inner">
              <img
                key={isPune ? 'pune' : 'dubai'}
                src={storyImg || (isPune ? puneAboutimg : dubaiAboutimg)}
                alt={isPune ? 'Aurelia Pune' : 'Aurelia Dubai'}
              />
              <div className="about-badge">
                <MapPin size={16} />
                <span>{isPune ? 'Pune, Maharashtra' : 'Dubai, UAE'}</span>
              </div>
            </div>
          </div>
        </Reveal>

        <Reveal d={100}>
          <small className="eb">{page?.eyebrow || 'Our story'}</small>
          <h2>{page?.title || (isPune ? 'Pune Real Estate, Handled' : 'Dubai Real Estate, Handled')}</h2>
          {paragraphs.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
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