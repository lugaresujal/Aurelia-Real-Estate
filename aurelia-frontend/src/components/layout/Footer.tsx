import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { MapPin, Phone, Instagram, Send } from 'lucide-react';
import { A } from '@/lib/assets';
import { SITE } from '@/data/site';
import { getFooterExplore, FOOTER_COMPANY } from '@/data/navigation';
import { ApiRequestError, post } from '@/api/api';
import { useLocationContext } from '@/contexts/LocationContext';
import { useSiteContent } from '@/contexts/SiteContentContext';
import { useUserAuth } from '@/contexts/UserAuthContext';
import {
  buildAuthRequiredUrl,
  consumePendingFormContext,
  savePendingFormContext,
} from '@/lib/pendingAuthAction';
import { buildWhatsAppUrl, openWhatsApp } from '@/lib/whatsapp';
import { validateEmail } from '@/lib/validation';

const INSTAGRAM_URL = 'https://www.instagram.com/aureliarealestateind?knvt=cmYyMGRuNzFranVp';
const PTS_URL = 'https://www.pawartechnologyservices.com/';

const footerCss = `
.ft .copy{ position:relative; }
.ft .copy .made{
  position:absolute;
  left:50%;
  top:50%;
  transform:translate(-50%,-50%);
  display:inline-flex;
  align-items:center;
  gap:6px;
  font-size:14px;
  white-space:nowrap;
  opacity:.9;
}
.ft .copy .made a{
  margin:0;
  font-weight:700;
  letter-spacing:.06em;
  color:#d9b867;
  text-decoration:none;
  border-bottom:1px solid transparent;
  transition:color .3s ease, border-color .3s ease;
}
.ft .copy .made a:hover{
  color:#f0d58f;
  border-bottom-color:#f0d58f;
}
@media (max-width:1100px){
  .ft .copy{ flex-wrap:wrap; }
  .ft .copy .made{
    position:static;
    transform:none;
    order:3;
    width:100%;
    justify-content:center;
    margin-top:10px;
  }
}
`;

export default function Footer() {
  const { market, country, locationInfo } = useLocationContext();
  const { isAuthenticated } = useUserAuth();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const subFormRef = useRef<HTMLFormElement | null>(null);
  const { loaded, getOffices, getSocials, settings } = useSiteContent();
  const office = loaded.offices ? getOffices(market)[0] : undefined;
  const socials = loaded.socials ? getSocials(market) : [];
  const instagramUrl =
    socials.find((s) => String(s.platform || '').toLowerCase() === 'instagram')?.url ||
    settings?.social?.instagram ||
    INSTAGRAM_URL;
  const footerAddress = office?.address || locationInfo.address;
  const footerPhoneDisplay = office?.phone || locationInfo.phone.display;
  const footerPhoneHref = office?.phone
    ? `tel:${office.phone.replace(/[^+\d]/g, '')}`
    : locationInfo.phone.href;
  const exploreLinks = getFooterExplore(market);
  const [subState, setSubState] = useState<'idle' | 'sending' | 'error'>('idle');
  const [subMsg, setSubMsg] = useState('');

  useEffect(() => {
    if (!isAuthenticated) return;
    const pending = consumePendingFormContext('newsletter');
    if (!pending) return;

    const form = subFormRef.current;
    if (form && pending.values?.email) {
      const emailInput = form.elements.namedItem('email') as HTMLInputElement | null;
      if (emailInput) emailInput.value = pending.values.email;
    }

    if (typeof document !== 'undefined') {
      requestAnimationFrame(() => {
        subFormRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      });
    }
  }, [isAuthenticated]);

  const links = (items: [string, string][]) =>
    items.map(([t, to]) => (
      <Link key={t} to={to}>
        {t}
      </Link>
    ));

  const subscribe = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // Prevent duplicate submissions while a request is in flight.
    if (subState === 'sending') return;

    const f = e.currentTarget;
    const email = String(new FormData(f).get('email') || '').trim();

    if (!isAuthenticated) {
      const returnTo = `${pathname}${search}`;
      savePendingFormContext({
        formKey: 'newsletter',
        returnTo,
        sectionId: 'footer-subscribe',
        values: email ? { email } : undefined,
      });
      navigate(buildAuthRequiredUrl(returnTo));
      return;
    }

    const emailError = validateEmail(email);
    if (emailError) {
      setSubState('error');
      setSubMsg(emailError);
      return;
    }

    setSubState('sending');
    setSubMsg('');

    try {
      // Email notification is only confirmed after the backend accepts it.
      await post('/subscribe', { email, market, country, page: location.hash });
      setSubState('idle');
      setSubMsg('Thank you for subscribing! You will receive our latest property updates.');
      f.reset();
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        setSubState('idle');
        const returnTo = `${pathname}${search}`;
        savePendingFormContext({
          formKey: 'newsletter',
          returnTo,
          sectionId: 'footer-subscribe',
          values: email ? { email } : undefined,
        });
        navigate(buildAuthRequiredUrl(returnTo));
        return;
      }
      setSubState('error');
      setSubMsg(
        err instanceof Error && err.message
          ? err.message
          : 'We could not process your subscription right now. Please try again later.',
      );
    }

    // Existing WhatsApp action for newsletter subscribers — unchanged.
    const waUrl = buildWhatsAppUrl({
      type: 'newsletter',
      market,
      data: {
        Email: email,
        Message: `Hi, I would like to subscribe to the latest property updates and exclusive listings from Aurelia Real Estate (${market === 'Pune' ? 'Pune, India' : 'Dubai, UAE'}).`,
      },
    });
    openWhatsApp(waUrl);
  };

  return (
    <footer className="ft">
      <style>{footerCss}</style>

      <div className="ft-in">
        <div className="ft-brand">
          <img src={A('logo-new.png')} alt={SITE.name} />
          <p>{locationInfo.footerTagline}</p>
          <div className="soc">
            <a
              href={instagramUrl}
              aria-label="Instagram"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Instagram size={18} />
            </a>
          </div>
        </div>

        <div>
          <h5>Explore</h5>
          {links(exploreLinks)}
        </div>

        <div>
          <h5>Company</h5>
          {links(FOOTER_COMPANY)}
        </div>

        <div>
          <h5>Get in Touch</h5>
          <p>
            <MapPin size={14} /> {footerAddress}
          </p>
          <p>
            <Phone size={14} /> <a href={footerPhoneHref}>{footerPhoneDisplay}</a>
          </p>

          <h6>Subscribe for latest properties</h6>
          <form
            ref={subFormRef}
            id="footer-subscribe"
            onSubmit={subscribe}
            className="sub"
            noValidate
          >
            <input
              name="email"
              type="email"
              required
              placeholder="Enter your email"
              aria-label="Email"
              aria-invalid={subState === 'error' ? 'true' : undefined}
              onChange={() => {
                if (subState === 'error' || subMsg) {
                  setSubState('idle');
                  setSubMsg('');
                }
              }}
            />
            <button aria-label="Subscribe" disabled={subState === 'sending'}>
              <Send size={16} />
            </button>
          </form>
          {subMsg && (
            <p
              role={subState === 'error' ? 'alert' : 'status'}
              style={{
                margin: '8px 0 0',
                fontSize: '12.5px',
                lineHeight: 1.5,
                color: subState === 'error' ? '#a33' : '#1d5a1d',
              }}
            >
              {subMsg}
            </p>
          )}
        </div>
      </div>

      <div className="copy">
        <span>© 2026 {SITE.name}. All Rights Reserved.</span>

        <span className="made">
          Created by{' '}
          <a href={PTS_URL} target="_blank" rel="noopener noreferrer">
            PTS
          </a>
        </span>

        <span>
          <Link to="/privacy-policy">Privacy Policy</Link>
          <Link to="/careers">Careers</Link>
          <Link to="/contact-us">Contact Us</Link>
        </span>
      </div>
    </footer>
  );
}