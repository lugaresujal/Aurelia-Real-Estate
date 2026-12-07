import React from 'react';
import { Clock, UserCheck, ShieldCheck, Send } from 'lucide-react';
import InnerPageBanner from '@/components/layout/InnerPageBanner';
import { EnquiryForm } from '@/components/EnquiryForm';
import { ContactInfo } from '@/components/ContactInfo';
import { NAME_FIELDS, MESSAGE_FIELD } from '@/data/forms';
import { useLocationContext } from '@/contexts/LocationContext';

const contactCss = `
.ct-hl{
  display:grid;
  grid-template-columns:repeat(3,1fr);
  gap:18px;
  margin-bottom:56px;
}
.ct-hl-card{
  position:relative;
  display:flex;
  align-items:center;
  gap:16px;
  padding:22px 22px;
  background:#fff;
  border-radius:18px;
  border:1px solid rgba(176,141,69,.25);
  overflow:hidden;
  transition:transform .4s ease, box-shadow .4s ease;
  animation:ctUp .7s ease both;
}
.ct-hl-card::before{
  content:"";
  position:absolute;
  inset:auto 0 0 0;
  height:3px;
  background:linear-gradient(90deg,#b08d45,#e6cd8a);
  transform:scaleX(0);
  transform-origin:left;
  transition:transform .5s ease;
}
.ct-hl-card:hover{ transform:translateY(-6px); box-shadow:0 22px 40px -18px rgba(0,0,0,.3); }
.ct-hl-card:hover::before{ transform:scaleX(1); }
.ct-hl-ic{
  width:50px;
  height:50px;
  flex-shrink:0;
  display:grid;
  place-items:center;
  border-radius:14px;
  color:#fff;
  background:linear-gradient(135deg,#d9b867,#a47f35);
  box-shadow:0 10px 20px -8px rgba(176,141,69,.7);
}
.ct-hl-card b{ display:block; font-size:15.5px; color:#111; margin-bottom:4px; }
.ct-hl-card span{ font-size:13px; line-height:1.5; color:#6b6b6b; }

.ct-line{
  display:block;
  width:64px;
  height:3px;
  border-radius:3px;
  margin:12px 0 22px;
  background:linear-gradient(90deg,#b08d45,#e6cd8a);
}
.ct-info{
  position:relative;
  padding:28px 26px;
  background:#fff;
  border-radius:22px;
  border:1px solid rgba(176,141,69,.28);
  border-left:4px solid #b08d45;
  box-shadow:0 30px 60px -35px rgba(0,0,0,.35);
  overflow:hidden;
  animation:ctUp .8s ease both;
}
.ct-info::after{
  content:"";
  position:absolute;
  width:220px;
  height:220px;
  right:-90px;
  bottom:-90px;
  background:radial-gradient(circle, rgba(201,162,75,.28), rgba(201,162,75,0) 70%);
  pointer-events:none;
  animation:ctPulse 5s ease-in-out infinite;
}
.ct-info a{ transition:color .3s ease; }
.ct-info a:hover{ color:#b08d45; }
.ct-info svg{ color:#b08d45; }

.ct-form{
  position:sticky;
  top:110px;
  overflow:hidden;
  border-radius:22px !important;
  border-top:4px solid #b08d45 !important;
  box-shadow:0 35px 70px -30px rgba(0,0,0,.4) !important;
  animation:ctUp .9s ease both;
}
.ct-form::before{
  content:"";
  position:absolute;
  width:220px;
  height:220px;
  top:-90px;
  right:-90px;
  background:radial-gradient(circle, rgba(201,162,75,.35), rgba(201,162,75,0) 70%);
  pointer-events:none;
}
.ct-form-head{
  position:relative;
  display:flex;
  align-items:center;
  gap:14px;
  margin-bottom:6px;
}
.ct-form-head i{
  width:44px;
  height:44px;
  display:grid;
  place-items:center;
  border-radius:50%;
  color:#fff;
  background:linear-gradient(135deg,#d9b867,#a47f35);
}
.ct-form-head h3{ margin:0; }
.ct-form-sub{ position:relative; font-size:13.5px; color:#777; margin:0 0 18px; }

@keyframes ctUp{
  from{ opacity:0; transform:translateY(24px); }
  to{ opacity:1; transform:translateY(0); }
}
@keyframes ctPulse{
  0%,100%{ opacity:.6; transform:scale(1); }
  50%{ opacity:1; transform:scale(1.1); }
}

@media (max-width:1024px){
  .ct-form{ position:relative; top:0; }
}
@media (max-width:820px){
  .ct-hl{ grid-template-columns:1fr; margin-bottom:36px; }
}
`;

const highlights = [
  { Icon: Clock, t: 'Quick Reply', d: 'We respond within one business day.' },
  { Icon: UserCheck, t: 'Expert Advisors', d: 'Talk directly to experienced property advisors.' },
  { Icon: ShieldCheck, t: 'Transparent Process', d: 'Clear guidance at every step, no surprises.' },
];

export default function Contact() {
  const { isPune } = useLocationContext();

  return (
    <>
      <style>{contactCss}</style>

      <InnerPageBanner
        eyebrow="Get in touch"
        title={isPune ? 'Contact our Pune office' : 'Contact our Dubai office'}
        sub={
          isPune
            ? 'Whether you’re buying, selling or investing in Pune, send us a message and our Pune advisory team will reply within one business day.'
            : 'Whether you’re buying, selling or investing in Dubai, send us a message and our Dubai team will reply within one business day.'
        }
        img={isPune ? 'godrej-river-crest-5.jpg' : 'burj-capital-2.jpeg'}
        pos={isPune ? 'center 40%' : 'center 45%'}
        crumbs={[['Home', '/'], ['Contact Us']]}
      />

      <section className="w sec" style={{ paddingBottom: 0 }}>
        <div className="ct-hl">
          {highlights.map(({ Icon, t, d }, i) => (
            <div className="ct-hl-card" key={t} style={{ animationDelay: `${i * 90}ms` }}>
              <div className="ct-hl-ic">
                <Icon size={22} />
              </div>
              <div>
                <b>{t}</b>
                <span>{d}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="w sec two enq">
        <div>
          <h2 style={{ marginBottom: 0 }}>{isPune ? 'Our Pune office' : 'Our Dubai office'}</h2>
          <i className="ct-line" />
          <div className="ct-info">
            <ContactInfo />
          </div>
        </div>

        <div className="card ct-form">
          <div className="ct-form-head">
            <i>
              <Send size={18} />
            </i>
            <h3>Send us a message</h3>
          </div>
          <p className="ct-form-sub">Fill in the form and our team will get back to you shortly.</p>
          <EnquiryForm
            type="contact"
            btn="Send message"
            fields={[...NAME_FIELDS, MESSAGE_FIELD]}
          />
        </div>
      </section>
    </>
  );
}