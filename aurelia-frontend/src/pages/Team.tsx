import React, { useEffect, useRef, useState } from 'react';
import InnerPageBanner from '@/components/layout/InnerPageBanner';
import { Reveal } from '@/components/ui/Reveal';
import { CtaBanner } from '@/components/CtaBanner';
import { useLocationContext } from '@/contexts/LocationContext';
import { useSiteContent } from '@/contexts/SiteContentContext';
import { A } from '@/lib/assets';
import yashpic from '@/assets/images/yashowner.png.jpeg';
import dipakpic from '@/assets/images/dipakowner.png';
import anjalipic from '@/assets/images/anjaliowner.png';

type Leader = {
  name: string;
  role: string;
  tab: string;
  pillar: string;
  quote: string;
  story: string;
  focus?: string[];
  img: string;
};

/* order: Yash (1st) -> Anjali (2nd) -> Deepak (3rd) */
const LEADERS: Leader[] = [
  {
    name: 'Yash Pandey',
    role: 'Founder & CEO',
    tab: 'Founder & CEO',
    pillar: 'Vision & Growth',
    quote: '“Buying a property should feel clear, confident and personal.”',
    story:
      'Yash leads the vision of Aurelia and drives its growth, marketing and technology, so every client enjoys a smarter journey from enquiry to handover.',
    focus: ['Growth', 'Marketing', 'Technology'],
    img: yashpic,
  },
  {
    name: 'Anjali Singh',
    role: 'Partner & Managing Director UAE',
    tab: 'Managing Director UAE',
    pillar: 'Leadership in the UAE',
    quote: '“Every client deserves trust, transparency and a personal touch.”',
    story:
      'Anjali guides Aurelia’s Dubai operations and builds lasting relationships with investors and families across the UAE.',
    img: anjalipic,
  },
  {
    name: 'Deepak Singh',
    role: 'Partner & Finance Head of UAE',
    tab: 'Finance Head UAE',
    pillar: 'Financial Strength',
    quote: '“Clear numbers give every investor complete peace of mind.”',
    story:
      'Deepak looks after financial planning, compliance and payment structures in the UAE, keeping every deal simple and secure.',
    img: dipakpic,
  },
];

/* slide-in on scroll (direction comes from CSS: .tl-row / .tl-row.rev) */
function RowReveal({ children, rev }: { children: React.ReactNode; rev?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className={`tl-row${rev ? ' rev' : ''}${seen ? ' in' : ''}`}>
      {children}
    </div>
  );
}

const CSS = `
.tp-sec{position:relative;overflow:hidden}
.tp-sec::before{content:'';position:absolute;top:-60px;right:-120px;width:420px;height:420px;border-radius:50%;
  background:radial-gradient(circle,rgba(176,141,60,.14),transparent 70%);pointer-events:none}
.tp-sec::after{content:'';position:absolute;bottom:-80px;left:-120px;width:380px;height:380px;border-radius:50%;
  background:radial-gradient(circle,rgba(176,141,60,.1),transparent 70%);pointer-events:none}

/* section heading */
.tp-head{position:relative;z-index:1;text-align:center;max-width:640px;margin:0 auto 56px}
.tp-eyebrow{display:inline-flex;align-items:center;gap:12px;font-size:12px;font-weight:700;letter-spacing:.24em;
  text-transform:uppercase;color:#b08d3c;margin-bottom:12px}
.tp-eyebrow::before,.tp-eyebrow::after{content:'';width:34px;height:1px;background:linear-gradient(90deg,transparent,#b08d3c)}
.tp-eyebrow::after{transform:scaleX(-1)}
.tp-head h2{margin:0;font-family:'Playfair Display',serif;font-size:clamp(28px,4vw,42px);line-height:1.2}
.tp-line{position:relative;display:block;width:64px;height:2px;margin:18px auto 0;border-radius:2px;
  background:linear-gradient(90deg,#b08d3c,#d4b46a)}

/* ===== leadership rows (alternating left / right) ===== */
.tl-list{position:relative;z-index:1;display:flex;flex-direction:column;gap:110px;max-width:1160px;margin:0 auto}

.tl-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:72px;align-items:center}
.tl-row.rev{grid-template-columns:minmax(0,1.05fr) minmax(0,1fr)}
.tl-row.rev .tl-media{order:2}
.tl-row.rev .tl-text{order:1}

/* slide-in animation */
.tl-media,.tl-text{opacity:0;transition:opacity .9s ease,transform 1s cubic-bezier(.2,.8,.2,1)}
.tl-media{transform:translateX(-80px)}
.tl-text{transform:translateX(80px);transition-delay:.15s}
.tl-row.rev .tl-media{transform:translateX(80px)}
.tl-row.rev .tl-text{transform:translateX(-80px)}
.tl-row.in .tl-media,.tl-row.in .tl-text{opacity:1;transform:none}

/* ---- image side ---- */
.tl-media{position:relative;padding:34px 0 34px 34px}
.tl-row.rev .tl-media{padding:34px 34px 34px 0}
.tl-frame{position:absolute;top:0;left:0;right:70px;bottom:70px;border-radius:34px;border:1.5px solid rgba(176,141,60,.45);pointer-events:none}
.tl-row.rev .tl-frame{left:70px;right:0}

.tl-photo{position:relative;border-radius:28px;overflow:hidden;aspect-ratio:4/4.7;
  background:linear-gradient(135deg,#f6ecd2,#e6c984);box-shadow:0 30px 60px rgba(176,141,60,.28)}
.tl-photo img{width:100%;height:100%;object-fit:cover;object-position:center top;display:block;
  transition:transform .9s cubic-bezier(.2,.8,.2,1)}
.tl-row:hover .tl-photo img{transform:scale(1.06)}
.tl-shine{position:absolute;z-index:2;top:0;left:-70%;width:45%;height:100%;pointer-events:none;
  background:linear-gradient(100deg,transparent,rgba(255,255,255,.4),transparent);transform:skewX(-18deg);transition:left .9s ease}
.tl-row:hover .tl-shine{left:130%}

/* gold block peeking behind the photo */
.tl-media::after{content:'';position:absolute;z-index:-1;right:-14px;bottom:10px;width:46%;height:46%;border-radius:30px;
  background:linear-gradient(135deg,#e6c984,#b08d3c)}
.tl-row.rev .tl-media::after{right:auto;left:-14px}

/* badge circle */
.tl-badge{position:absolute;z-index:3;top:6px;right:-12px;width:118px;height:118px;border-radius:50%;display:flex;flex-direction:column;
  align-items:center;justify-content:center;color:#0b0b0b;background:linear-gradient(135deg,#f4e2b0,#e6c984 45%,#b08d3c);
  box-shadow:0 18px 36px rgba(176,141,60,.45);animation:tlFloat 4s ease-in-out infinite}
.tl-row.rev .tl-badge{right:auto;left:-12px}
.tl-badge b{font-family:'Playfair Display',serif;font-size:34px;line-height:1}
.tl-badge small{margin-top:6px;font-size:10.5px;font-weight:800;letter-spacing:.16em;text-transform:uppercase}

/* bottom tab (like "Founder & Owner") */
.tl-tab{position:absolute;z-index:3;left:34px;bottom:34px;padding:12px 24px 12px 22px;border-radius:0 22px 0 26px;
  font-size:13px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#e6c984;background:#0b0b0b;
  box-shadow:0 12px 26px rgba(0,0,0,.25)}
.tl-row.rev .tl-tab{left:auto;right:0;border-radius:22px 0 26px 0}

/* ---- text side ---- */
.tl-pillar{display:inline-flex;align-items:center;gap:10px;font-size:12px;font-weight:700;letter-spacing:.22em;text-transform:uppercase;color:#b08d3c}
.tl-pillar::before{content:'';width:34px;height:2px;background:linear-gradient(90deg,#b08d3c,#e6c984)}
.tl-name{margin:12px 0 0;font-family:'Playfair Display',serif;font-size:clamp(32px,4.2vw,52px);line-height:1.1}
.tl-name-line{display:block;width:120px;height:4px;margin:16px 0 26px;border-radius:4px;
  background:linear-gradient(90deg,#b08d3c,rgba(176,141,60,0));transition:width .6s ease}
.tl-row:hover .tl-name-line{width:190px}

.tl-card{position:relative;padding:34px 30px 26px 34px;border-radius:26px;background:#fff;
  box-shadow:0 22px 50px rgba(0,0,0,.07);border:1px solid rgba(176,141,60,.18);
  transition:transform .5s cubic-bezier(.2,.8,.2,1),box-shadow .5s ease}
.tl-card::before{content:'';position:absolute;left:0;top:18px;bottom:18px;width:5px;border-radius:5px;
  background:linear-gradient(180deg,#e6c984,#b08d3c)}
.tl-row:hover .tl-card{transform:translateY(-6px);box-shadow:0 30px 60px rgba(176,141,60,.2)}

.tl-qicon{position:absolute;top:-24px;left:30px;width:58px;height:58px;border-radius:50%;display:grid;place-items:center;
  color:#0b0b0b;font-family:'Playfair Display',serif;font-size:44px;line-height:1;padding-top:14px;
  background:linear-gradient(135deg,#f4e2b0,#e6c984 45%,#b08d3c);box-shadow:0 10px 22px rgba(176,141,60,.4)}
.tl-quote{margin:18px 0 0;font-size:clamp(18px,1.9vw,23px);line-height:1.5;font-style:italic;font-weight:500;color:#0b0b0b}
.tl-story{margin:14px 0 0;font-size:15.5px;line-height:1.8;color:#64748b}

.tl-tags{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
.tl-tags span{padding:6px 14px;border-radius:999px;font-size:12.5px;font-weight:600;color:#7a5f1e;
  background:rgba(176,141,60,.1);border:1px solid rgba(176,141,60,.35);transition:background .3s ease,color .3s ease,transform .3s ease}
.tl-row:hover .tl-tags span{background:#b08d3c;color:#fff;transform:translateY(-2px)}
.tl-row:hover .tl-tags span:nth-child(2){transition-delay:.06s}
.tl-row:hover .tl-tags span:nth-child(3){transition-delay:.12s}

.tl-who{display:flex;align-items:center;gap:14px;margin-top:22px;padding-top:20px;border-top:1px solid rgba(176,141,60,.2)}
.tl-av{flex:none;width:58px;height:58px;border-radius:50%;overflow:hidden;
  box-shadow:0 0 0 3px #fff,0 0 0 5px #b08d3c}
.tl-av img{width:100%;height:100%;object-fit:cover;object-position:center top;display:block}
.tl-who b{display:block;font-size:17px;line-height:1.3}
.tl-who span{display:block;margin-top:3px;font-size:14px;color:#64748b}

@keyframes tlFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}

@media (max-width:1100px){
  .tl-row,.tl-row.rev{gap:44px}
  .tl-badge{width:98px;height:98px}
  .tl-badge b{font-size:28px}
}
@media (max-width:860px){
  .tl-list{gap:80px}
  .tl-row,.tl-row.rev{grid-template-columns:1fr;gap:34px}
  .tl-row.rev .tl-media{order:0}
  .tl-row.rev .tl-text{order:0}
  .tl-media,.tl-row.rev .tl-media{transform:translateY(50px)}
  .tl-text,.tl-row.rev .tl-text{transform:translateY(50px)}
  .tl-media{max-width:460px;margin:0 auto;width:100%}
}
@media (max-width:600px){
  .tp-head{margin-bottom:40px}
  .tl-media,.tl-row.rev .tl-media{padding:22px 16px 22px 22px}
  .tl-row.rev .tl-media{padding:22px 22px 22px 16px}
  .tl-badge{width:84px;height:84px;top:0}
  .tl-badge b{font-size:24px}
  .tl-badge small{font-size:9px}
  .tl-tab{left:22px;bottom:22px;font-size:11px;padding:10px 16px}
  .tl-row.rev .tl-tab{left:auto;right:0}
  .tl-card{padding:32px 20px 22px 26px}
}
@media (prefers-reduced-motion:reduce){
  .tl-media,.tl-text,.tl-photo img,.tl-shine,.tl-card,.tl-name-line,.tl-tags span{transition:none}
  .tl-media,.tl-text{opacity:1;transform:none!important}
  .tl-badge{animation:none}
  .tl-row:hover .tl-card{transform:none}
  .tl-row:hover .tl-photo img{transform:none}
}
`;

export default function Team() {
  const { market, isPune } = useLocationContext();
  const { loaded, getLeaders } = useSiteContent();
  const leadersList = loaded.team
    ? getLeaders(market).map((l) => ({
        ...l,
        img:
          l.img === 'yashowner.png.jpeg'
            ? yashpic
            : l.img === 'anjaliowner.png'
            ? anjalipic
            : l.img === 'dipakowner.png'
            ? dipakpic
            : A(l.img) || l.img,
      }))
    : LEADERS;

  return (
    <>
      <style>{CSS}</style>
      <InnerPageBanner
        eyebrow="Our people"
        title={isPune ? 'Meet our Pune team' : 'Meet our Dubai team'}
        sub={
          isPune
            ? 'Our Pune-based property advisors, sales consultants, commercial specialists, and legal managers.'
            : 'Our Dubai-based off-plan consultants, private wealth advisors, and client relations team.'
        }
        img={isPune ? 'godrej-river-crest-14.webp' : 'samana-business-hub-2.jpeg'}
        pos="center 55%"
        crumbs={[['Home', '/'], ['Meet the Team']]}
      />

      <section className="w sec tp-sec">
        <Reveal>
          <div className="tp-head">
            <span className="tp-eyebrow">Leadership</span>
            <h2>The people behind the vision</h2>
            <span className="tp-line" />
          </div>
        </Reveal>

        <div className="tl-list">
          {leadersList.map((l, k) => (
            <RowReveal key={l.name} rev={k % 2 === 1}>
              {/* image */}
              <div className="tl-media">
                <span className="tl-frame" aria-hidden="true" />
                <div className="tl-photo">
                  <img src={l.img} alt={l.name} loading="lazy" />
                  <span className="tl-shine" aria-hidden="true" />
                </div>
                <div className="tl-badge" aria-hidden="true">
                  <b>0{k + 1}</b>
                  <small>Leader</small>
                </div>
                <span className="tl-tab">{l.tab}</span>
              </div>

              {/* story */}
              <div className="tl-text">
                <span className="tl-pillar">{l.pillar}</span>
                <h3 className="tl-name">{l.name}</h3>
                <span className="tl-name-line" />

                <div className="tl-card">
                  <span className="tl-qicon" aria-hidden="true">“</span>
                  <p className="tl-quote">{l.quote}</p>
                  <p className="tl-story">{l.story}</p>
                  {l.focus && (
                    <div className="tl-tags">
                      {l.focus.map((f) => (
                        <span key={f}>{f}</span>
                      ))}
                    </div>
                  )}
                  <div className="tl-who">
                    <span className="tl-av">
                      <img src={l.img} alt="" loading="lazy" />
                    </span>
                    <div>
                      <b>{l.role}</b>
                      <span>Aurelia Real Estate</span>
                    </div>
                  </div>
                </div>
              </div>
            </RowReveal>
          ))}
        </div>
      </section>

      <CtaBanner title="Want to join the team?" to="/careers" label="View careers" />
    </>
  );
}