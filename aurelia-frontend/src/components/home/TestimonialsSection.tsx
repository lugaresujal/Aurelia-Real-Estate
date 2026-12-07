import React from 'react';
import { Star, Quote, MapPin } from 'lucide-react';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHead } from '@/components/ui/SectionHead';
import { useLocationContext } from '@/contexts/LocationContext';
import { useSiteContent } from '@/contexts/SiteContentContext';

const CSS = `
.home-tst{position:relative;overflow:hidden;padding:90px 0;background:#fbfbf9;
  border-top:1px solid rgba(176,141,60,.12);border-bottom:1px solid rgba(176,141,60,.12)}
.home-tst::before{content:'';position:absolute;top:-160px;right:-120px;width:460px;height:460px;border-radius:50%;
  background:radial-gradient(circle,rgba(176,141,60,.16),transparent 70%);pointer-events:none}
.home-tst::after{content:'';position:absolute;bottom:-180px;left:-120px;width:460px;height:460px;border-radius:50%;
  background:radial-gradient(circle,rgba(176,141,60,.11),transparent 70%);pointer-events:none}
.home-tst>.w{position:relative;z-index:1}

/* rating summary pill */
.home-tst-sum{display:flex;justify-content:center;margin-top:30px}
.home-tst-sum-in{display:inline-flex;align-items:center;gap:12px;padding:10px 20px;border-radius:99px;
  background:#0b0b0b;border:1px solid rgba(212,180,106,.5);box-shadow:0 10px 26px rgba(0,0,0,.12)}
.home-tst-sum-stars{display:flex;gap:3px;color:#d4b46a}
.home-tst-sum-num{font-weight:800;color:#d4b46a;font-size:17px;line-height:1}
.home-tst-sum-txt{font-size:13px;color:#d9d4c3;letter-spacing:.02em}

/* grid: every column stretches, so all cards are the same height */
.home-tst-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:26px;margin-top:40px;align-items:stretch}
.home-tst-grid>*{display:flex;flex-direction:column;min-width:0}

/* dark + gold card with gradient border */
.home-tst-card{position:relative;overflow:hidden;flex:1;display:flex;flex-direction:column;color:#fff;
  padding:30px 26px 24px;border-radius:20px;border:1px solid transparent;
  background:
    linear-gradient(160deg,#1a160d 0%,#0c0c0c 55%,#080808 100%) padding-box,
    linear-gradient(145deg,rgba(212,180,106,.95),rgba(176,141,60,.14) 45%,rgba(212,180,106,.6)) border-box;
  box-shadow:0 14px 34px rgba(0,0,0,.18);
  transition:transform .45s cubic-bezier(.2,.8,.2,1),box-shadow .45s ease}
.home-tst-card::before{content:'';position:absolute;top:-70px;right:-70px;width:200px;height:200px;border-radius:50%;
  background:radial-gradient(circle,rgba(212,180,106,.28),transparent 70%);pointer-events:none;
  transition:transform .6s ease,opacity .6s ease;opacity:.7}
.home-tst-card::after{content:'';position:absolute;top:0;left:-60%;width:40%;height:100%;pointer-events:none;
  background:linear-gradient(100deg,transparent,rgba(255,255,255,.09),transparent);transform:skewX(-18deg);
  transition:left .9s ease}
.home-tst-card:hover{transform:translateY(-10px);box-shadow:0 30px 60px rgba(176,141,60,.32),0 0 0 1px rgba(212,180,106,.35)}
.home-tst-card:hover::before{transform:scale(1.35);opacity:1}
.home-tst-card:hover::after{left:130%}

/* top row: quote badge + stars */
.home-tst-top{position:relative;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:20px}
.home-tst-qb{flex:none;width:46px;height:46px;border-radius:14px;display:grid;place-items:center;
  background:linear-gradient(135deg,#d4b46a,#b08d3c);color:#0b0b0b;
  box-shadow:0 8px 18px rgba(176,141,60,.4);transition:transform .5s cubic-bezier(.2,.8,.2,1)}
.home-tst-card:hover .home-tst-qb{transform:rotate(-10deg) scale(1.1)}
.home-tst-stars{display:flex;gap:4px;color:#d4b46a;filter:drop-shadow(0 0 6px rgba(212,180,106,.45))}
.home-tst-stars svg{transition:transform .35s ease}
.home-tst-card:hover .home-tst-stars svg{transform:translateY(-3px) scale(1.18)}
.home-tst-card:hover .home-tst-stars svg:nth-child(2){transition-delay:.05s}
.home-tst-card:hover .home-tst-stars svg:nth-child(3){transition-delay:.1s}
.home-tst-card:hover .home-tst-stars svg:nth-child(4){transition-delay:.15s}
.home-tst-card:hover .home-tst-stars svg:nth-child(5){transition-delay:.2s}

.home-tst-quote{position:relative;z-index:1;flex:1;font-size:15.5px;line-height:1.8;color:#e9e5d8;margin:0 0 26px;font-style:italic}

/* author block always sits at the bottom of the card */
.home-tst-author{position:relative;z-index:1;margin-top:auto;padding-top:20px;display:flex;flex-direction:column;gap:14px}
.home-tst-author::before{content:'';position:absolute;top:0;left:0;right:0;height:1px;
  background:linear-gradient(90deg,rgba(212,180,106,.7),rgba(212,180,106,.08))}
.home-tst-who{display:flex;align-items:center;gap:14px}
.home-tst-av{flex:none;width:52px;height:52px;border-radius:50%;display:grid;place-items:center;
  background:linear-gradient(135deg,#e6c984,#b08d3c);color:#0b0b0b;font-weight:800;font-size:16px;letter-spacing:.03em;
  box-shadow:0 0 0 3px #0c0c0c,0 0 0 4.5px #d4b46a;transition:transform .45s ease}
.home-tst-card:hover .home-tst-av{transform:scale(1.07)}
.home-tst-info{display:flex;flex-direction:column;gap:2px;min-width:0}
.home-tst-name{font-weight:700;color:#fff;font-size:16px;line-height:1.3}
.home-tst-role{font-size:13px;color:#d4b46a;line-height:1.4}
.home-tst-loc{display:flex;align-items:center;gap:5px;font-size:12.5px;color:#9a968a;line-height:1.4}
.home-tst-loc svg{flex:none;color:#d4b46a}

.home-tst-proj{align-self:flex-start;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;
  padding:6px 13px;background:rgba(212,180,106,.12);color:#e6c984;border-radius:99px;border:1px solid rgba(212,180,106,.4);
  transition:background .35s ease,color .35s ease}
.home-tst-card:hover .home-tst-proj{background:#d4b46a;color:#0b0b0b}

@media (max-width:600px){
  .home-tst{padding:64px 0}
  .home-tst-card{padding:26px 22px 22px}
  .home-tst-sum-in{padding:9px 16px;gap:10px}
}
@media (prefers-reduced-motion:reduce){
  .home-tst-card,.home-tst-card::before,.home-tst-card::after,.home-tst-qb,.home-tst-stars svg,.home-tst-av,.home-tst-proj{transition:none}
  .home-tst-card:hover{transform:none}
}
`;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

export default function TestimonialsSection() {
  const { market, isPune } = useLocationContext();
  const { getTestimonials } = useSiteContent();
  const list = getTestimonials(market);

  const avg = list.length
    ? list.reduce((sum, t) => sum + (t.rating || 0), 0) / list.length
    : 0;

  return (
    <section className="home-tst">
      <style>{CSS}</style>
      <div className="w">
        <Reveal>
          <SectionHead
            eyebrow="Client Testimonials"
            title={
              isPune
                ? 'Trusted by Pune’s Most Discerning Homebuyers'
                : 'Trusted by Global Investors & Homeowners in Dubai'
            }
            sub={
              isPune
                ? 'Read firsthand experiences from families, tech leaders, and NRI investors who secured their Pune luxury homes with Aurelia.'
                : 'Read firsthand experiences from international high-net-worth investors and families who acquired premium Dubai properties with Aurelia.'
            }
          />
        </Reveal>

        {list.length > 0 && (
          <Reveal>
            <div className="home-tst-sum">
              <div className="home-tst-sum-in">
                <span className="home-tst-sum-stars" aria-hidden="true">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} size={15} fill="#d4b46a" strokeWidth={0} />
                  ))}
                </span>
                <span className="home-tst-sum-num">{avg.toFixed(1)}</span>
                <span className="home-tst-sum-txt">
                  from {list.length} client {list.length === 1 ? 'review' : 'reviews'}
                </span>
              </div>
            </div>
          </Reveal>
        )}

        <div className="home-tst-grid">
          {list.map((item, k) => (
            <Reveal key={item.id} d={k * 80}>
              <div className="home-tst-card">
                <div className="home-tst-top">
                  <span className="home-tst-qb">
                    <Quote size={22} strokeWidth={2} fill="currentColor" />
                  </span>
                  <div className="home-tst-stars" aria-label={`${item.rating} out of 5 stars`}>
                    {Array.from({ length: item.rating }).map((_, starIdx) => (
                      <Star key={starIdx} size={16} fill="#d4b46a" strokeWidth={0} />
                    ))}
                  </div>
                </div>

                <p className="home-tst-quote">“{item.quote}”</p>

                <div className="home-tst-author">
                  <div className="home-tst-who">
                    <span className="home-tst-av">{initials(item.name)}</span>
                    <div className="home-tst-info">
                      <span className="home-tst-name">{item.name}</span>
                      <span className="home-tst-role">{item.role}</span>
                      {item.location && (
                        <span className="home-tst-loc">
                          <MapPin size={12} /> {item.location}
                        </span>
                      )}
                    </div>
                  </div>
                  {item.project && <span className="home-tst-proj">{item.project}</span>}
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}