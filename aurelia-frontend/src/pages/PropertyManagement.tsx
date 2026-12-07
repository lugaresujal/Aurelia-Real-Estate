import React from 'react';
import { ShieldCheck } from 'lucide-react';
import InnerPageBanner from '@/components/layout/InnerPageBanner';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHead } from '@/components/ui/SectionHead';
import { EnquiryForm } from '@/components/EnquiryForm';
import { ContactInfo } from '@/components/ContactInfo';
import { getManagementSteps } from '@/data/management';
import { NAME_FIELDS, MESSAGE_FIELD } from '@/data/forms';
import { useLocationContext } from '@/contexts/LocationContext';
import { useSiteContent } from '@/contexts/SiteContentContext';

const HANDLE_PUNE = [
  'Verified IT tenant sourcing',
  'Leave & license deeds',
  'Rent collection',
  'Routine maintenance',
];

const HANDLE_DUBAI = [
  'RERA-compliant tenant vetting',
  'Ejari registration',
  'DEWA coordination',
  'Maximum rental yields',
];

const CSS = `
/* ---------- process steps ---------- */
.pm-steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:24px;margin-top:44px;align-items:stretch}
.pm-steps>*{display:flex;flex-direction:column;min-width:0}

.pm-stp{position:relative;overflow:hidden;flex:1;display:flex;flex-direction:column;gap:10px;
  padding:30px 26px 28px;border-radius:20px;background:#fff;border:1px solid rgba(176,141,60,.22);
  box-shadow:0 10px 28px rgba(0,0,0,.05);
  transition:transform .4s cubic-bezier(.2,.8,.2,1),box-shadow .4s ease,border-color .4s ease}
.pm-stp::before{content:'';position:absolute;left:0;top:0;width:100%;height:3px;
  background:linear-gradient(90deg,#b08d3c,#d4b46a);transform:scaleX(0);transform-origin:left;
  transition:transform .5s cubic-bezier(.2,.8,.2,1)}
.pm-stp:hover{transform:translateY(-8px);border-color:rgba(176,141,60,.6);box-shadow:0 26px 50px rgba(176,141,60,.18)}
.pm-stp:hover::before{transform:scaleX(1)}

.pm-wm{position:absolute;right:16px;top:2px;font-family:'Playfair Display',serif;font-size:96px;font-weight:700;line-height:1;
  color:rgba(176,141,60,.1);pointer-events:none;transition:transform .5s ease,color .4s ease}
.pm-stp:hover .pm-wm{transform:scale(1.1) translateY(4px);color:rgba(176,141,60,.2)}

.pm-badge{position:relative;flex:none;width:48px;height:48px;border-radius:14px;display:grid;place-items:center;
  font-weight:800;font-size:18px;color:#0b0b0b;background:linear-gradient(135deg,#e6c984,#b08d3c);
  box-shadow:0 8px 18px rgba(176,141,60,.35);transition:transform .45s cubic-bezier(.2,.8,.2,1)}
.pm-stp:hover .pm-badge{transform:rotate(-8deg) scale(1.1)}
.pm-stp h3{position:relative;margin:8px 0 0;font-size:19px;line-height:1.35}
.pm-stp p{position:relative;margin:0;color:#475569;line-height:1.7;font-size:15px}

/* ---------- get started ---------- */
.pm-sec{position:relative;display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:56px;align-items:start}
.pm-sec::before{content:'';position:absolute;top:-80px;left:-140px;width:420px;height:420px;border-radius:50%;
  background:radial-gradient(circle,rgba(176,141,60,.14),transparent 70%);pointer-events:none}

.pm-left{display:flex;flex-direction:column;gap:24px;animation:pmUp .7s ease both}
.pm-left h2{margin:0 0 10px}
.pm-left p{margin:0;color:#475569;line-height:1.75}
.pm-eyebrow{display:inline-flex;align-items:center;gap:10px;margin-bottom:12px;font-size:12.5px;font-weight:700;
  letter-spacing:.16em;text-transform:uppercase;color:#9a7a2e}
.pm-eyebrow::before{content:'';width:34px;height:2px;background:linear-gradient(90deg,#b08d3c,#d4b46a)}

.pm-handle{display:flex;flex-wrap:wrap;gap:10px}
.pm-chip{display:inline-flex;align-items:center;gap:8px;padding:9px 16px;border-radius:99px;font-size:13.5px;font-weight:600;
  color:#e6c984;background:linear-gradient(160deg,#1a160d,#0b0b0b);border:1px solid rgba(212,180,106,.45);
  box-shadow:0 8px 18px rgba(0,0,0,.12);transition:transform .3s ease,background .3s ease,color .3s ease}
.pm-chip svg{color:#d4b46a;flex:none;transition:color .3s ease}
.pm-chip:hover{transform:translateY(-3px);background:#d4b46a;color:#0b0b0b}
.pm-chip:hover svg{color:#0b0b0b}

.pm-contact{position:relative;padding:24px 24px;border-radius:18px;background:#fff;border:1px solid rgba(176,141,60,.25);
  box-shadow:0 14px 32px rgba(0,0,0,.06);overflow:hidden}
.pm-contact::before{content:'';position:absolute;left:0;top:0;bottom:0;width:4px;background:linear-gradient(180deg,#d4b46a,#b08d3c)}

/* form card */
.pm-right{animation:pmUp .7s .12s ease both}
.pm-sec .pm-card{position:relative;overflow:hidden;border-radius:22px;padding:34px 34px 30px;background:#fff;
  border:1px solid rgba(176,141,60,.28);box-shadow:0 24px 56px rgba(0,0,0,.09)}
.pm-sec .pm-card::before{content:'';position:absolute;left:0;top:0;width:100%;height:4px;
  background:linear-gradient(90deg,#b08d3c,#e6c984,#b08d3c)}
.pm-card-h{margin:0 0 22px;padding-bottom:18px;border-bottom:1px dashed rgba(0,0,0,.12)}
.pm-card-h h3{margin:0 0 4px;font-size:22px;line-height:1.3}
.pm-card-h p{margin:0;font-size:14px;color:#64748b}

@keyframes pmUp{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}

@media (max-width:980px){
  .pm-sec{grid-template-columns:1fr;gap:36px}
}
@media (max-width:600px){
  .pm-sec .pm-card{padding:26px 20px 24px}
  .pm-stp{padding:26px 22px 24px}
  .pm-wm{font-size:80px}
}
@media (prefers-reduced-motion:reduce){
  .pm-left,.pm-right{animation:none}
  .pm-stp,.pm-stp::before,.pm-wm,.pm-badge,.pm-chip,.pm-chip svg{transition:none}
  .pm-stp:hover,.pm-chip:hover{transform:none}
}
`;

export default function PropertyManagement() {
  const { market, isPune } = useLocationContext();
  const { getPageSection } = useSiteContent();
  const page = getPageSection('property-management', market);
  const steps: [string, string][] =
    page?.items && page.items.length
      ? page.items.map((it) => [it.title || '', it.description || ''])
      : getManagementSteps(market);
  const handle = isPune ? HANDLE_PUNE : HANDLE_DUBAI;

  return (
    <>
      <style>{CSS}</style>
      <InnerPageBanner
        eyebrow="For landlords"
        title={isPune ? 'Peace of mind for Pune landlords' : 'Peace of mind for Dubai landlords'}
        sub={
          isPune
            ? 'We have your Pune rental property under control — verified IT tenant sourcing, leave & license deeds, rent collection, and routine maintenance.'
            : 'Turnkey property management in Dubai — RERA-compliant tenant vetting, Ejari registration, DEWA coordination, and maximum rental yields.'
        }
        img={isPune ? 'godrej-river-crest-13.webp' : 'azizi-venice-4.jpeg'}
        pos={isPune ? 'center 50%' : 'center 55%'}
        crumbs={[['Home', '/'], ['Property Management']]}
      />

      <section className="w sec">
        <Reveal>
          <SectionHead
            eyebrow="Our process"
            title={
              isPune
                ? 'How we manage your Pune property'
                : 'How we manage your Dubai investment'
            }
          />
        </Reveal>

        <div className="pm-steps">
          {steps.map(([t, d], k) => (
            <Reveal key={t} d={k * 70}>
              <div className="pm-stp">
                <span className="pm-wm" aria-hidden="true">{k + 1}</span>
                <b className="pm-badge">{k + 1}</b>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="w sec pm-sec">
        <div className="pm-left">
          <div>
            <span className="pm-eyebrow">Get started</span>
            <h2>
              {isPune
                ? 'Speak to our Pune property management team'
                : 'Speak to our Dubai property management team'}
            </h2>
            <p>
              {isPune
                ? 'Reach out for a free rental valuation for your Pune home or commercial unit, or leave your details below.'
                : 'Reach out for an expert rental yield valuation of your Dubai property, or leave your details below.'}
            </p>
          </div>

          <div className="pm-handle">
            {handle.map((x) => (
              <span className="pm-chip" key={x}>
                <ShieldCheck size={15} />
                {x}
              </span>
            ))}
          </div>

          <div className="pm-contact">
            <ContactInfo />
          </div>
        </div>

        <div className="pm-right">
          <div className="card pm-card">
            <div className="pm-card-h">
              <h3>Send us a message</h3>
              <p>Share your details and our team will get back to you.</p>
            </div>
            <EnquiryForm
              type="management"
              btn="Send message"
              fields={[...NAME_FIELDS, MESSAGE_FIELD]}
            />
          </div>
        </div>
      </section>
    </>
  );
}