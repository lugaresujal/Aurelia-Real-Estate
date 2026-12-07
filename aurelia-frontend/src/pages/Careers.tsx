import React, { useRef } from 'react';
import {
  MapPin,
  Briefcase,
  ArrowUpRight,
  TrendingUp,
  Users,
  Gem,
  Handshake,
} from 'lucide-react';
import InnerPageBanner from '@/components/layout/InnerPageBanner';
import { EnquiryForm } from '@/components/EnquiryForm';
import { getJobs } from '@/data/careers';
import { CAREER_FIELDS } from '@/data/forms';
import { useLocationContext } from '@/contexts/LocationContext';
import { useSiteContent } from '@/contexts/SiteContentContext';

const careersCss = `
.cr-perks{
  display:grid;
  grid-template-columns:repeat(4,1fr);
  gap:18px;
  margin-bottom:56px;
}
.cr-perk{
  position:relative;
  padding:26px 22px;
  background:#fff;
  border-radius:18px;
  border:1px solid rgba(176,141,69,.25);
  overflow:hidden;
  transition:transform .4s ease, box-shadow .4s ease;
  animation:crUp .7s ease both;
}
.cr-perk::before{
  content:"";
  position:absolute;
  inset:auto 0 0 0;
  height:3px;
  background:linear-gradient(90deg,#b08d45,#e6cd8a);
  transform:scaleX(0);
  transform-origin:left;
  transition:transform .5s ease;
}
.cr-perk:hover{ transform:translateY(-6px); box-shadow:0 22px 40px -18px rgba(0,0,0,.3); }
.cr-perk:hover::before{ transform:scaleX(1); }
.cr-perk-ic{
  width:48px;
  height:48px;
  display:grid;
  place-items:center;
  border-radius:14px;
  color:#fff;
  margin-bottom:16px;
  background:linear-gradient(135deg,#d9b867,#a47f35);
  box-shadow:0 10px 20px -8px rgba(176,141,69,.7);
}
.cr-perk b{ display:block; font-size:16px; color:#111; margin-bottom:6px; }
.cr-perk span{ font-size:13.5px; line-height:1.55; color:#6b6b6b; }

.cr-head{
  display:flex;
  align-items:center;
  gap:14px;
  margin-bottom:8px;
}
.cr-count{
  min-width:34px;
  height:34px;
  padding:0 10px;
  display:inline-grid;
  place-items:center;
  border-radius:999px;
  font-size:14px;
  font-weight:700;
  color:#fff;
  background:linear-gradient(135deg,#d9b867,#a47f35);
}
.cr-sub{ color:#777; font-size:14.5px; margin:0 0 24px; }
.cr-line{
  display:block;
  width:64px;
  height:3px;
  border-radius:3px;
  margin:12px 0 18px;
  background:linear-gradient(90deg,#b08d45,#e6cd8a);
}

.cr-list{ display:flex; flex-direction:column; gap:16px; }
.cr-job{
  position:relative;
  display:flex;
  align-items:center;
  gap:18px;
  padding:20px 22px 20px 26px;
  background:#fff;
  border-radius:16px;
  border:1px solid rgba(0,0,0,.07);
  overflow:hidden;
  cursor:pointer;
  transition:transform .35s ease, box-shadow .35s ease, border-color .35s ease;
  animation:crUp .7s ease both;
}
.cr-job::before{
  content:"";
  position:absolute;
  left:0;
  top:0;
  bottom:0;
  width:4px;
  background:linear-gradient(to bottom,#e6cd8a,#a47f35);
  transition:width .35s ease;
}
.cr-job:hover{
  transform:translateX(6px);
  border-color:rgba(176,141,69,.5);
  box-shadow:0 22px 40px -20px rgba(0,0,0,.35);
}
.cr-job:hover::before{ width:8px; }
.cr-job-ic{
  width:50px;
  height:50px;
  flex-shrink:0;
  display:grid;
  place-items:center;
  border-radius:14px;
  color:#b08d45;
  background:rgba(176,141,69,.12);
  transition:all .35s ease;
}
.cr-job:hover .cr-job-ic{ color:#fff; background:linear-gradient(135deg,#d9b867,#a47f35); }
.cr-job-body{ flex:1; min-width:0; }
.cr-job-body b{ display:block; font-size:17px; color:#111; margin-bottom:6px; }
.cr-job-meta{ display:flex; flex-wrap:wrap; align-items:center; gap:10px; }
.cr-job-meta span{
  display:inline-flex;
  align-items:center;
  gap:6px;
  font-size:13px;
  color:#777;
}
.cr-job-meta span svg{ color:#b08d45; }
.cr-job-meta em{
  font-style:normal;
  font-size:11.5px;
  font-weight:600;
  letter-spacing:.06em;
  text-transform:uppercase;
  padding:4px 12px;
  border-radius:999px;
  color:#8a6a28;
  background:rgba(176,141,69,.14);
  border:1px solid rgba(176,141,69,.35);
}
.cr-apply{
  display:inline-flex;
  align-items:center;
  gap:6px;
  font-size:13px;
  font-weight:600;
  color:#b08d45;
  white-space:nowrap;
  transition:gap .3s ease, color .3s ease;
}
.cr-job:hover .cr-apply{ gap:10px; color:#111; }

.cr-form-wrap{ position:relative; }
.cr-form{
  position:sticky;
  top:110px;
  border-radius:22px !important;
  border-top:4px solid #b08d45 !important;
  box-shadow:0 35px 70px -30px rgba(0,0,0,.4) !important;
  animation:crUp .8s ease both;
}
.cr-form::before{
  content:"";
  position:absolute;
  width:200px;
  height:200px;
  top:-80px;
  right:-80px;
  background:radial-gradient(circle, rgba(201,162,75,.35), rgba(201,162,75,0) 70%);
  pointer-events:none;
}
.cr-form h3{ position:relative; }

@keyframes crUp{
  from{ opacity:0; transform:translateY(24px); }
  to{ opacity:1; transform:translateY(0); }
}

@media (max-width:1024px){
  .cr-perks{ grid-template-columns:repeat(2,1fr); }
  .cr-form{ position:relative; top:0; }
}
@media (max-width:600px){
  .cr-perks{ grid-template-columns:1fr; margin-bottom:36px; }
  .cr-job{ flex-wrap:wrap; padding:18px 18px 18px 22px; }
  .cr-apply{ width:100%; padding-left:68px; }
}
`;

const perks = [
  { Icon: TrendingUp, t: 'Career Growth', d: 'Clear paths to grow your role as the team expands.' },
  { Icon: Gem, t: 'Premium Clients', d: 'Work with discerning buyers, investors and developers.' },
  { Icon: Users, t: 'Collaborative Team', d: 'Learn from experienced advisors every single day.' },
  { Icon: Handshake, t: 'Integrity First', d: 'A transparent culture built on trust and clarity.' },
];

export default function Careers() {
  const { market, isPune } = useLocationContext();
  const { getPageSection } = useSiteContent();
  const page = getPageSection('careers', market);
  const currentJobs: [string, string, string][] =
    page?.items && page.items.length
      ? page.items.map((it) => [it.title || '', it.location || '', it.type || 'Full-time'])
      : getJobs(market);
  const formRef = useRef<HTMLDivElement>(null);

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <>
      <style>{careersCss}</style>

      <InnerPageBanner
        eyebrow="Careers"
        title={isPune ? 'Build your career in Pune with Aurelia' : 'Build your career in Dubai with Aurelia'}
        sub={
          isPune
            ? 'Join a growing team serving premier clients and developers in Pune, Maharashtra.'
            : 'Join an international team serving high-net-worth investors and buyers in Dubai, UAE.'
        }
        img={isPune ? 'rohan-ekam-3.jpg' : 'lumena-omniyat-18.jpg'}
        pos={isPune ? 'center 50%' : 'center 45%'}
        crumbs={[['Home', '/'], ['Careers']]}
      />

      <section className="w sec" style={{ paddingBottom: 0 }}>
        <div className="cr-perks">
          {perks.map(({ Icon, t, d }, i) => (
            <div className="cr-perk" key={t} style={{ animationDelay: `${i * 90}ms` }}>
              <div className="cr-perk-ic">
                <Icon size={22} />
              </div>
              <b>{t}</b>
              <span>{d}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="w sec two">
        <div>
          <div className="cr-head">
            <h2 style={{ margin: 0 }}>Open positions in {isPune ? 'Pune' : 'Dubai'}</h2>
            <span className="cr-count">{currentJobs.length}</span>
          </div>
          <i className="cr-line" />
          <p className="cr-sub">Pick a role that fits you and apply using the form.</p>

          <div className="cr-list">
            {currentJobs.map(([t, l, ty], i) => (
              <div
                className="cr-job"
                key={t}
                style={{ animationDelay: `${i * 80}ms` }}
                onClick={scrollToForm}
              >
                <div className="cr-job-ic">
                  <Briefcase size={22} />
                </div>
                <div className="cr-job-body">
                  <b>{t}</b>
                  <div className="cr-job-meta">
                    <span>
                      <MapPin size={14} />
                      {l}
                    </span>
                    <em>{ty}</em>
                  </div>
                </div>
                <span className="cr-apply">
                  Apply <ArrowUpRight size={16} />
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="cr-form-wrap" ref={formRef}>
          <div className="card cr-form">
            <h3>Apply now</h3>
            <EnquiryForm
              type="career"
              btn="Submit application"
              note="We’ll review your application and get back to you."
              fields={CAREER_FIELDS}
            />
          </div>
        </div>
      </section>
    </>
  );
}