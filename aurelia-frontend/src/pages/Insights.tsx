import React from 'react';
import { ArrowRight } from 'lucide-react';
import InnerPageBanner from '@/components/layout/InnerPageBanner';
import { Reveal } from '@/components/ui/Reveal';
import { useLocationContext } from '@/contexts/LocationContext';
import { useSiteContent } from '@/contexts/SiteContentContext';

const CSS = `
.in-sec{position:relative}
.in-sec::before{content:'';position:absolute;top:-60px;right:-120px;width:420px;height:420px;border-radius:50%;
  background:radial-gradient(circle,rgba(176,141,60,.14),transparent 70%);pointer-events:none}
.in-sec::after{content:'';position:absolute;bottom:-80px;left:-120px;width:380px;height:380px;border-radius:50%;
  background:radial-gradient(circle,rgba(176,141,60,.1),transparent 70%);pointer-events:none}

/* grid: all cards stretch to the same height */
.in-grid{position:relative;z-index:1;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px;align-items:stretch}
.in-grid>*{display:flex;flex-direction:column;min-width:0}

.in-card{position:relative;overflow:hidden;flex:1;display:flex;flex-direction:column;border-radius:20px;background:#fff;
  border:1px solid rgba(176,141,60,.22);box-shadow:0 10px 28px rgba(0,0,0,.05);
  transition:transform .45s cubic-bezier(.2,.8,.2,1),box-shadow .45s ease,border-color .45s ease}
.in-card:hover{transform:translateY(-10px);border-color:rgba(176,141,60,.6);box-shadow:0 28px 54px rgba(176,141,60,.22)}

/* dark top band: category + watermark number */
.in-top{position:relative;overflow:hidden;min-height:112px;padding:22px 22px 18px;display:flex;align-items:flex-start;
  background:linear-gradient(150deg,#1a160d 0%,#0c0c0c 65%,#080808 100%)}
.in-top::before{content:'';position:absolute;top:-60px;right:-60px;width:180px;height:180px;border-radius:50%;
  background:radial-gradient(circle,rgba(212,180,106,.3),transparent 70%);transition:transform .6s ease}
.in-top::after{content:'';position:absolute;top:0;left:-60%;width:40%;height:100%;pointer-events:none;
  background:linear-gradient(100deg,transparent,rgba(255,255,255,.1),transparent);transform:skewX(-18deg);
  transition:left .9s ease}
.in-card:hover .in-top::before{transform:scale(1.35)}
.in-card:hover .in-top::after{left:130%}

.in-chip{position:relative;z-index:1;display:inline-block;padding:6px 13px;border-radius:99px;font-size:11px;font-weight:700;
  letter-spacing:.07em;text-transform:uppercase;color:#e6c984;background:rgba(212,180,106,.12);
  border:1px solid rgba(212,180,106,.45);transition:background .35s ease,color .35s ease}
.in-card:hover .in-chip{background:#d4b46a;color:#0b0b0b}

.in-num{position:absolute;right:16px;bottom:-14px;font-family:'Playfair Display',serif;font-size:76px;font-weight:700;
  line-height:1;color:rgba(212,180,106,.2);pointer-events:none;transition:transform .5s ease,color .4s ease}
.in-card:hover .in-num{transform:translateY(-6px) scale(1.06);color:rgba(212,180,106,.38)}

/* body */
.in-body{position:relative;flex:1;display:flex;flex-direction:column;padding:24px 22px 22px}
.in-body::before{content:'';position:absolute;left:22px;top:0;width:36px;height:3px;border-radius:0 0 3px 3px;
  background:linear-gradient(90deg,#b08d3c,#d4b46a);transition:width .45s ease}
.in-card:hover .in-body::before{width:72px}
.in-body h3{margin:6px 0 10px;font-size:19px;line-height:1.4}
.in-body p{margin:0 0 20px;color:#475569;line-height:1.7;font-size:14.5px}

/* read more always sits at the bottom */
.in-more{margin-top:auto;display:inline-flex;align-items:center;gap:8px;padding-top:16px;font-weight:700;font-size:14px;
  color:#9a7a2e;border-top:1px dashed rgba(0,0,0,.12)}
.in-more svg{transition:transform .35s ease}
.in-card:hover .in-more svg{transform:translateX(6px)}

@media (max-width:1100px){
  .in-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:600px){
  .in-grid{grid-template-columns:1fr;gap:20px}
  .in-body{padding:22px 20px 20px}
}
@media (prefers-reduced-motion:reduce){
  .in-card,.in-top::before,.in-top::after,.in-chip,.in-num,.in-body::before,.in-more svg{transition:none}
  .in-card:hover{transform:none}
}
`;

export default function Insights() {
  const { market, isPune } = useLocationContext();
  const { getArticles } = useSiteContent();
  const currentArticles = getArticles(market);

  return (
    <>
      <style>{CSS}</style>
      <InnerPageBanner
        eyebrow="Insights"
        title={isPune ? 'Pune Market Notes & Guides' : 'Dubai Market Notes & Guides'}
        sub={
          isPune
            ? 'In-depth market research and buying guides for Pune homebuyers and investors.'
            : 'In-depth market research and investment guides for Dubai freehold property buyers.'
        }
        img={isPune ? 'godrej-river-crest-1.jpg' : 'dubai-square-1.jpeg'}
        pos="center 50%"
        crumbs={[['Home', '/'], ['Insights']]}
      />

      <section className="w sec in-sec">
        <div className="in-grid">
          {currentArticles.map(([t, c, d], k) => (
            <Reveal key={t} d={k * 60}>
              <article className="in-card">
                <div className="in-top">
                  <span className="in-chip">{c}</span>
                  <span className="in-num" aria-hidden="true">
                    {String(k + 1).padStart(2, '0')}
                  </span>
                </div>
                <div className="in-body">
                  <h3>{t}</h3>
                  <p>{d}</p>
                  <span className="in-more">
                    Read more <ArrowRight size={15} />
                  </span>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}