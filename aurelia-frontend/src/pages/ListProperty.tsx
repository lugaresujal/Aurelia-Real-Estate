import React from 'react';
import { Link } from 'react-router-dom';
import { Users, Megaphone, UserCheck, FileText, Globe, ArrowRight } from 'lucide-react';
import InnerPageBanner from '@/components/layout/InnerPageBanner';
import { EnquiryForm } from '@/components/EnquiryForm';
import { LIST_PROPERTY_FIELDS } from '@/data/forms';
import { useLocationContext } from '@/contexts/LocationContext';

const BENEFITS_PUNE = [
  'Direct access to an exclusive network of qualified homebuyers and IT executives in Pune',
  'Professional architectural photography, 3D floor plans and high-reach digital marketing',
  'A dedicated local property consultant managing site viewings, buyer vetting, and price negotiations',
  'Full legal assistance through developer NOCs, agreement drafting, and sub-registrar registration',
];

const BENEFITS_DUBAI = [
  'Direct access to an exclusive network of qualified international high-net-worth investors',
  'Global multi-channel marketing across UAE, GCC, European, and Asian investment networks',
  'A dedicated Dubai consultant managing viewings, escrow compliance, and price negotiations',
  'Complete transfer facilitation through the Dubai Land Department (DLD) and Trustee offices',
];

const ICONS_PUNE = [Users, Megaphone, UserCheck, FileText];
const ICONS_DUBAI = [Users, Globe, UserCheck, FileText];

const STEPS = [
  { t: 'Submit details', d: 'Share your property information using the form.' },
  { t: 'Valuation call', d: 'Our advisory team contacts you to discuss pricing.' },
  { t: 'Marketing', d: 'Your property is presented to qualified buyers.' },
  { t: 'Closing', d: 'We support negotiations, paperwork and handover.' },
];

const CSS = `
.lp-sec{position:relative;display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:56px;align-items:start}
.lp-sec::before{content:'';position:absolute;top:-80px;left:-140px;width:420px;height:420px;border-radius:50%;
  background:radial-gradient(circle,rgba(176,141,60,.14),transparent 70%);pointer-events:none}

/* left column stays in view while the long form scrolls -> no empty gap */
.lp-left{position:sticky;top:130px;display:flex;flex-direction:column;gap:26px;animation:lpUp .7s ease both}
.lp-left h2{margin:0}
.lp-eyebrow{display:inline-flex;align-items:center;gap:10px;font-size:12.5px;font-weight:700;letter-spacing:.16em;
  text-transform:uppercase;color:#9a7a2e}
.lp-eyebrow::before{content:'';width:34px;height:2px;background:linear-gradient(90deg,#b08d3c,#d4b46a)}

.lp-benefits{list-style:none;margin:0;padding:0;display:grid;gap:14px}
.lp-benefit{display:flex;align-items:flex-start;gap:16px;padding:16px 18px;border-radius:16px;background:#fff;
  border:1px solid rgba(176,141,60,.2);box-shadow:0 8px 22px rgba(0,0,0,.04);line-height:1.55;color:#334155;
  transition:transform .35s cubic-bezier(.2,.8,.2,1),box-shadow .35s ease,border-color .35s ease}
.lp-benefit:hover{transform:translateX(6px);border-color:rgba(176,141,60,.6);box-shadow:0 16px 34px rgba(176,141,60,.16)}
.lp-ic{flex:none;width:44px;height:44px;border-radius:12px;display:grid;place-items:center;
  background:linear-gradient(135deg,#d4b46a,#b08d3c);color:#0b0b0b;box-shadow:0 8px 16px rgba(176,141,60,.3);
  transition:transform .4s ease}
.lp-benefit:hover .lp-ic{transform:rotate(-8deg) scale(1.08)}

/* how it works */
.lp-how{border-radius:18px;padding:22px 22px 8px;background:linear-gradient(160deg,#1a160d,#0b0b0b);
  border:1px solid rgba(212,180,106,.4);box-shadow:0 16px 36px rgba(0,0,0,.16)}
.lp-how-t{margin:0 0 14px;font-size:13px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#d4b46a}
.lp-steps{list-style:none;margin:0;padding:0;display:grid;gap:0}
.lp-step{position:relative;display:flex;gap:14px;padding:0 0 18px}
.lp-step:not(:last-child)::before{content:'';position:absolute;left:15px;top:34px;bottom:2px;width:1px;
  background:linear-gradient(180deg,rgba(212,180,106,.6),rgba(212,180,106,.08))}
.lp-num{flex:none;width:31px;height:31px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:800;
  color:#0b0b0b;background:linear-gradient(135deg,#e6c984,#b08d3c)}
.lp-step b{display:block;color:#fff;font-size:15px;line-height:1.3}
.lp-step span{display:block;color:#b9b4a4;font-size:13.5px;line-height:1.5;margin-top:2px}

.lp-pm{margin:0;color:#475569}
.lp-pm .lk{display:inline-flex;align-items:center;gap:6px;font-weight:700}
.lp-pm .lk svg{transition:transform .3s ease}
.lp-pm .lk:hover svg{transform:translateX(4px)}

/* form card */
.lp-right{animation:lpUp .7s .12s ease both}
.lp-sec .lp-card{position:relative;overflow:hidden;border-radius:22px;padding:34px 34px 30px;background:#fff;
  border:1px solid rgba(176,141,60,.28);box-shadow:0 24px 56px rgba(0,0,0,.09)}
.lp-sec .lp-card::before{content:'';position:absolute;left:0;top:0;width:100%;height:4px;
  background:linear-gradient(90deg,#b08d3c,#e6c984,#b08d3c)}
.lp-card-h{margin:0 0 22px;padding-bottom:18px;border-bottom:1px dashed rgba(0,0,0,.12)}
.lp-card-h h3{margin:0 0 4px;font-size:22px;line-height:1.3}
.lp-card-h p{margin:0;font-size:14px;color:#64748b}

@keyframes lpUp{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}

@media (max-width:980px){
  .lp-sec{grid-template-columns:1fr;gap:36px}
  .lp-left{position:static}
}
@media (max-width:600px){
  .lp-sec .lp-card{padding:26px 20px 24px}
  .lp-benefit{padding:14px}
}
@media (prefers-reduced-motion:reduce){
  .lp-left,.lp-right{animation:none}
  .lp-benefit,.lp-ic,.lp-pm .lk svg{transition:none}
  .lp-benefit:hover{transform:none}
}
`;

export default function ListProperty() {
  const { isPune } = useLocationContext();
  const benefits = isPune ? BENEFITS_PUNE : BENEFITS_DUBAI;
  const icons = isPune ? ICONS_PUNE : ICONS_DUBAI;

  return (
    <>
      <style>{CSS}</style>
      <InnerPageBanner
        eyebrow="Property owners & investors"
        title={isPune ? 'Sell your Pune property' : 'Sell your Dubai property'}
        sub={
          isPune
            ? 'Submit your Pune property details and our dedicated advisory team will follow up to discuss valuation, marketing and next steps.'
            : 'Submit your Dubai property details and our dedicated advisory team will follow up to discuss valuation, marketing and next steps.'
        }
        img={isPune ? 'casagrand-caladium-4.jpg' : 'palm-jebel-ali-1.jpeg'}
        pos={isPune ? 'center 45%' : 'center 55%'}
        crumbs={[['Home', '/'], ['List Your Property']]}
      />

      <section className="w sec lp-sec">
        <div className="lp-left">
          <div>
            <span className="lp-eyebrow">Why Aurelia</span>
            <h2>Why list with Aurelia in {isPune ? 'Pune' : 'Dubai'}</h2>
          </div>

          <ul className="lp-benefits">
            {benefits.map((x, i) => {
              const Icon = icons[i] || Users;
              return (
                <li className="lp-benefit" key={x}>
                  <span className="lp-ic">
                    <Icon size={20} />
                  </span>
                  <span>{x}</span>
                </li>
              );
            })}
          </ul>

          <div className="lp-how">
            <h3 className="lp-how-t">How it works</h3>
            <ol className="lp-steps">
              {STEPS.map((s, i) => (
                <li className="lp-step" key={s.t}>
                  <span className="lp-num">{i + 1}</span>
                  <div>
                    <b>{s.t}</b>
                    <span>{s.d}</span>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <p className="lp-pm">
            Looking for complete rental management? Visit{' '}
            <Link className="lk" to="/property-management">
              Property Management <ArrowRight size={15} />
            </Link>
          </p>
        </div>

        <div className="lp-right">
          <div className="card lp-card">
            <div className="lp-card-h">
              <h3>Submit your property details</h3>
              <p>Tell us about your property and our team will get in touch.</p>
            </div>
            <EnquiryForm
              type="list-property"
              btn="Submit property"
              note="Our team will contact you shortly."
              fields={LIST_PROPERTY_FIELDS}
            />
          </div>
        </div>
      </section>
    </>
  );
}